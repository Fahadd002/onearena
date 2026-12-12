import { PaymentMethod, PaymentStatus, SubscriptionStatus, TurfStatus } from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';
import httpStatus from 'http-status';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import config from '../../../config';
import { startOfDayInTimezone } from '../../utils/dateTimeUtils';

export async function reactivateOwnerTurfs(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.turf.updateMany({
    where: { ownerId: userId, status: TurfStatus.INACTIVE },
    data: { status: TurfStatus.ACTIVE },
  });
}

export async function assertNoPendingSubscriptionPurchase(
  tx: Prisma.TransactionClient,
  subscriptionId: string,
): Promise<void> {
  const subscription = await tx.subscription.findUniqueOrThrow({
    where: { id: subscriptionId },
    select: { startDate: true },
  });
  const purchase = await tx.subscriptionLog.findFirst({
    where: {
      subscriptionId,
      OR: [
        {
          status: SubscriptionStatus.INACTIVE,
          invoice: {
            payments: {
              some: {
                method: PaymentMethod.SSL_COMMERZ,
                status: PaymentStatus.PROCESSING,
                reference: { startsWith: 'sslcommerz:' },
              },
            },
          },
        },
        {
          status: SubscriptionStatus.ACTIVE,
          startDate: { gt: subscription.startDate },
          invoice: {
            isFullPaid: true,
            payments: {
              some: {
                method: PaymentMethod.SSL_COMMERZ,
                status: PaymentStatus.PAID,
                reference: { startsWith: 'sslcommerz:' },
              },
            },
          },
        },
      ],
    },
  });
  if (purchase) {
    throw new AppError(httpStatus.CONFLICT, 'Subscription cannot be changed while a payment or advance subscription is pending');
  }
}

export async function activateDueSubscription(userId: string): Promise<void> {
  const today = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');
  await prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.findUnique({ where: { userId } });
    if (!subscription) return;
    await tx.$queryRaw`SELECT id FROM "subscription" WHERE id = ${subscription.id} FOR UPDATE`;
    const current = await tx.subscription.findUniqueOrThrow({ where: { id: subscription.id } });
    const log = await tx.subscriptionLog.findFirst({
      where: {
        subscriptionId: current.id,
        status: SubscriptionStatus.ACTIVE,
        startDate: { gt: current.startDate, lte: today },
        purchasedPlanId: { not: null },
        invoice: {
          isFullPaid: true,
          payments: { some: { method: PaymentMethod.SSL_COMMERZ, status: PaymentStatus.PAID, reference: { startsWith: 'sslcommerz:' } } },
        },
      },
      include: {
        invoice: {
          include: {
            payments: {
              where: { method: PaymentMethod.SSL_COMMERZ, status: PaymentStatus.PAID, reference: { startsWith: 'sslcommerz:' } },
            },
          },
        },
      },
      orderBy: { startDate: 'desc' },
    });
    if (!log) return;

    const planId = log.purchasedPlanId;
    if (!planId || !log.invoice?.payments.some((payment) => payment.reference === `sslcommerz:${planId}`)) {
      throw new Error(`Invalid plan reference for scheduled subscription ${log.id}`);
    }
    if (current.endDate < log.endDate) {
      throw new Error(`Subscription dates changed before scheduled activation ${log.id}`);
    }
    const updated = await tx.subscription.updateMany({
      where: { id: log.subscriptionId, startDate: current.startDate, endDate: current.endDate, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRING, SubscriptionStatus.FREE_TRIAL, SubscriptionStatus.EXPIRED] } },
      data: {
        planId,
        startDate: log.startDate,
        status: today <= current.endDate ? SubscriptionStatus.ACTIVE : SubscriptionStatus.EXPIRED,
        isFreeActive: false,
      },
    });
    if (!updated.count) throw new Error(`Subscription changed before scheduled activation ${log.id}`);
    if (today <= current.endDate) await reactivateOwnerTurfs(tx, userId);
  });
}

export async function activateDueSubscriptions(): Promise<void> {
  const today = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');
  const logs = await prisma.subscriptionLog.findMany({
    where: {
      status: SubscriptionStatus.ACTIVE,
      startDate: { lte: today },
      endDate: { gte: today },
      purchasedPlanId: { not: null },
      invoice: {
        isFullPaid: true,
        payments: { some: { method: PaymentMethod.SSL_COMMERZ, status: PaymentStatus.PAID, reference: { startsWith: 'sslcommerz:' } } },
      },
    },
    select: { startDate: true, subscription: { select: { userId: true, startDate: true } } },
  });
  for (const userId of new Set(logs.filter((log) => log.startDate > log.subscription.startDate).map((log) => log.subscription.userId))) {
    try {
      await activateDueSubscription(userId);
    } catch (error) {
      console.error(`Scheduled subscription activation failed for owner ${userId}:`, error);
    }
  }
}
