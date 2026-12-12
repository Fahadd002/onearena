// Load env before any module that reads process.env (Prisma pool, better-auth, etc.)
import config from './config/index';

import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { toNodeHandler } from 'better-auth/node';
import cookieParser from 'cookie-parser';
import cron from 'node-cron';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import qs from 'qs';
import { AppModule } from './app.module';
import { auth } from './app/lib/auth';
import { BookingService } from './app/modules/booking/booking.service';
import { SubscriptionService } from './app/modules/subscription/subscription.service';
import { activateDueSubscriptions } from './app/modules/subscription/scheduled-subscription';
import { TurfService } from './app/modules/turf/turf.service';
import { TurfSlotService } from './app/modules/turf-slots/turf-slot.service';
import { SubscriptionPaymentService } from './app/modules/payment/subscription-payment.service';
import { GlobalExceptionFilter } from './common/filters/global-exception.filter';
import { registerRateLimiters } from './app/middlewares/rateLimiter';
import logger from './app/utils/logger';

// Every scheduled job in the app is registered here
function registerCronJobs(app: NestExpressApplication) {
  const bookingService = app.get(BookingService, { strict: false });
  const subscriptionService = app.get(SubscriptionService, { strict: false });
  const turfService = app.get(TurfService, { strict: false });
  const turfSlotService = app.get(TurfSlotService, { strict: false });
  const sslCommerzPaymentService = app.get(SubscriptionPaymentService, { strict: false });
  const cronTimezone = config.timezone || 'Asia/Dhaka';

  // Every 15 minutes: expire unpaid bookings (hold = 15 minutes)
  cron.schedule('*/15 * * * *', async () => {
    await bookingService.deleteExpireBooking().catch(() => undefined);
    try {
      await activateDueSubscriptions();
    } catch (error) {
      logger.error('Failed to activate scheduled subscriptions', error, 'Cron');
    }
  });

  cron.schedule('*/5 * * * *', async () => {
    try {
      await sslCommerzPaymentService.reconcilePendingSubscriptionPayments();
    } catch (error) {
      logger.error(
        'Failed to reconcile pending SSLCommerz subscription payments',
        error,
        'Cron',
      );
    }
  });

  // Expire subscriptions and deactivate their turfs at 6:00 a.m. after their end date.
  cron.schedule(
    '0 6 * * *',
    async () => {
      try {
        await activateDueSubscriptions();
        await subscriptionService.expireEndedSubscriptions(cronTimezone);
        await turfService.deactivateTurfsForInactiveSubscriptions(cronTimezone);

      } catch (error) {
        logger.error(
          'Failed to expire subscriptions and deactivate their turfs',
          error,
          'Cron',
        );
      }
    },
    { timezone: cronTimezone },
  );

  // Hourly: expire AVAILABLE slots whose end time has passed (per turf timezone)
  cron.schedule('0 * * * *', () => turfSlotService.UpdateExpireSlots().catch(() => undefined));
  // Daily rolling slot generation; each turf's calendar date is resolved in its timezone.
  cron.schedule('0 0 * * *', () => turfSlotService.generateRollingSlots().catch(() => undefined));
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  app.set('trust proxy', 1);

  const expressApp = app.getHttpAdapter().getInstance();

  expressApp.set('query parser', (str: string) => qs.parse(str));
  app.setViewEngine('ejs');

  const templatePath = config.env == 'production' ? 'dist/app/templates' : 'src/app/templates';
  app.setBaseViewsDir(path.resolve(process.cwd(), templatePath));
  const betterAuthOrigin = new URL(config.betterAuthUrl).origin;
  app.enableCors({
    origin: [...new Set([...config.frontendOrigins, betterAuthOrigin])],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
    exposedHeaders: ['Retry-After'],
  });

  // cookieParser must run before the rate limiters so they can key by the
  // access-token userId claim. It is harmless for the better-auth mount below.
  expressApp.use(cookieParser());

  // Rate limiters run after cookieParser (so the limiter can key by the
  // access-token userId claim) but before NestJS routes/guards, so they
  // shed abusive traffic cheaply.
  registerRateLimiters(expressApp, config.apiPrefix);

  // better-auth must be mounted before JSON body parsing (same as Express app.ts)
  expressApp.use('/api/auth', (req: Request, res: Response, next: NextFunction) => {
    if (
      req.method === 'POST' &&
      (req.path === '/sign-in/email' || req.path === '/sign-up/email')
    ) {
      res.status(403).json({
        success: false,
        message: 'Use the CAPTCHA-protected authentication endpoint',
        meta: null,
        data: null,
      });
      return;
    }

    next();
  });
  expressApp.use('/api/auth', toNodeHandler(auth));

  expressApp.use(express.urlencoded({ extended: true }));
  expressApp.use(express.json());
  expressApp.use(express.urlencoded({ extended: true }));

  // Serve uploaded files
  expressApp.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  app.useGlobalFilters(new GlobalExceptionFilter());

  // Health check at GET /  same response as Express
  expressApp.get('/', async (_req: Request, res: Response) => {
    res.status(201).json({
      success: true,
      message: 'API is working',
    });
  });

  const port = Number(config.port) || 4000;
  await app.listen(port);
  registerCronJobs(app);
  console.log(`🚀 Server is running on http://localhost:${port}`);

  const exitHandler = () => {
    app
      .close()
      .then(() => {
        console.log('Server closed gracefully.');
        process.exit(1);
      })
      .catch((error) => {
        logger.error('Failed to close the server gracefully', error, 'Shutdown');
        process.exit(1);
      });
  };

  process.on('SIGTERM', exitHandler);
  process.on('SIGINT', exitHandler);

  process.on('unhandledRejection', (error) => {
    logger.error('Unhandled Rejection is detected, closing the server...', error, 'UnhandledRejection');
    app
      .close()
      .then(() => process.exit(1))
      .catch((closeError) => {
        logger.error('Failed to close the server after an unhandled rejection', closeError, 'UnhandledRejection');
        process.exit(1);
      });
  });

  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception is detected, closing the server...', error, 'UncaughtException');
    app
      .close()
      .then(() => process.exit(1))
      .catch((closeError) => {
        logger.error('Failed to close the server after an uncaught exception', closeError, 'UncaughtException');
        process.exit(1);
      });
  });
}

bootstrap().catch((error) => {
  logger.error('Error during server startup', error, 'Bootstrap');
  process.exit(1);
});
