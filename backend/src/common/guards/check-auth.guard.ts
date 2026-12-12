/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request, Response } from 'express';
import status from 'http-status';
import { SubscriptionStatus, UserRole, UserStatus } from '../../generated/prisma/enums';
import { cookieUtils } from '../../app/utils/cookie';
import prisma from '../../shared/prisma';
import AppError from '../../config/errorHelpers/AppError';
import { jwtUtils } from '../../app/utils/jwt';
import config from '../../config/index';
import { AUTH_ROLES_KEY } from '../decorators/auth-roles.decorator';
import { activateDueSubscription } from '../../app/modules/subscription/scheduled-subscription';

const EXPIRED_OWNER_ALLOWED_REQUESTS = new Set([
  `GET:/${config.apiPrefix}/auth/me`,
  `POST:/${config.apiPrefix}/auth/logout`,
  `GET:/${config.apiPrefix}/my-subscription`,
  `GET:/${config.apiPrefix}/subscription/history`,
  `GET:/${config.apiPrefix}/owner-profile`,
  `POST:/${config.apiPrefix}/sslcommerz/subscription/initiate`,
]);

const isSubscriptionInvoicePreview = (req: Request): boolean => {
  const prefix = `/${config.apiPrefix}/subscription-invoices/`;
  const suffix = '/download';
  if (req.method !== 'GET' || !req.path.startsWith(prefix) || !req.path.endsWith(suffix)) {
    return false;
  }
  const id = req.path.slice(prefix.length, -suffix.length);
  return id.length > 0 && !id.includes('/');
};

@Injectable()
export class CheckAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const authRoles =
      this.reflector.getAllAndOverride<UserRole[]>(AUTH_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    try {
      // Session Token Verification (same logic as Express checkAuth middleware)
      const sessionToken = cookieUtils.getCookie(req, 'better-auth.session_token');

      if (!sessionToken) {
        throw new AppError(
          status.UNAUTHORIZED,
          'Unauthorized access! No session token provided.',
        );
      }

      if (sessionToken) {
        const sessionTokenCandidates = [
          sessionToken,
          sessionToken.split('.')[0],
        ];
        const sessionExists = await prisma.session.findFirst({
          where: {
            token: {
              in: sessionTokenCandidates,
            },
            expiresAt: {
              gt: new Date(),
            },
          },
          include: {
            user: true,
          },
        });

        if (!sessionExists || !sessionExists.user) {
          throw new AppError(
            status.UNAUTHORIZED,
            'Unauthorized access! Invalid or expired session.',
          );
        }

        if (sessionExists && sessionExists.user) {
          const user = sessionExists.user;

          const now = new Date();
          const expiresAt = new Date(sessionExists.expiresAt);
          const createdAt = new Date(sessionExists.createdAt);

          const sessionLifeTime = expiresAt.getTime() - createdAt.getTime();
          const timeRemaining = expiresAt.getTime() - now.getTime();
          const percentRemaining = (timeRemaining / sessionLifeTime) * 100;

          if (percentRemaining < 20) {
            res.setHeader('X-Session-Refresh', 'true');
            res.setHeader('X-Session-Expires-At', expiresAt.toISOString());
            res.setHeader('X-Time-Remaining', timeRemaining.toString());

            console.log('Session Expiring Soon!!');
          }

          if (
            user.status === UserStatus.INACTIVE ||
            user.status === UserStatus.SUSPENDED ||
            user.status === UserStatus.BLOCKED
          ) {
            throw new AppError(
              status.UNAUTHORIZED,
              'Unauthorized access! User is not active.',
            );
          }

          if (user.isDeleted) {
            throw new AppError(
              status.UNAUTHORIZED,
              'Unauthorized access! User is deleted.',
            );
          }

          if (authRoles.length > 0 && !authRoles.includes(user.role)) {
            throw new AppError(
              status.FORBIDDEN,
              'Forbidden access! You do not have permission to access this resource.',
            );
          }

          if (user.role === UserRole.ADMIN) {
            await activateDueSubscription(user.id);
          }

          if (
            user.role === UserRole.ADMIN &&
            !EXPIRED_OWNER_ALLOWED_REQUESTS.has(`${req.method}:${req.path}`) &&
            !isSubscriptionInvoicePreview(req)
          ) {
            const subscription = await prisma.subscription.findUnique({
              where: { userId: user.id },
              select: { status: true },
            });

            if (subscription?.status === SubscriptionStatus.EXPIRED) {
              throw new AppError(
                status.FORBIDDEN,
                'Your subscription has expired. Renew your subscription to continue.',
              );
            }
          }

          req.user = {
            userId: user.id,
            role: user.role,
            email: user.email,
          };
        }

        const accessToken = cookieUtils.getCookie(req, 'accessToken');

        if (!accessToken) {
          throw new AppError(
            status.UNAUTHORIZED,
            'Unauthorized access! No access token provided.',
          );
        }
      }

      // Access Token Verification
      const accessToken = cookieUtils.getCookie(req, 'accessToken');

      if (!accessToken) {
        throw new AppError(
          status.UNAUTHORIZED,
          'Unauthorized access! No access token provided.',
        );
      }

      const verifiedToken = jwtUtils.verifyToken(
        accessToken,
        config.accessTokenSecret as string,
      );

      if (!verifiedToken.success) {
        throw new AppError(
          status.UNAUTHORIZED,
          'Unauthorized access! Invalid access token.',
        );
      }

      if (!req.user || req.user.userId !== verifiedToken.data!.userId) {
        throw new AppError(
          status.UNAUTHORIZED,
          'Unauthorized access! Authentication state is invalid.',
        );
      }

      if (
        authRoles.length > 0 &&
        !authRoles.includes(verifiedToken.data!.role as UserRole)
      ) {
        throw new AppError(
          status.FORBIDDEN,
          'Forbidden access! You do not have permission to access this resource.',
        );
      }

      return true;
    } catch (error: any) {
      throw error;
    }
  }
}
