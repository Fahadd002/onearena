import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import httpStatus from 'http-status';
import {
  PaymentStatus,
  PaymentType,
  PaymentMethod,
  InvoiceStatus,
  InvoiceFor,
  FixedPeriod,
  SubscriptionAction,
  SubscriptionStatus,
  IpnStatus,
  UserRole,
  OfferBenefitType,
  OfferEligibilityType,
} from '../../../generated/prisma/enums';
import { Prisma } from '../../../generated/prisma/client';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { nextDocumentNumber } from '../../utils/document-number';
import { InvoiceService } from '../invoice/invoice.service';
import { addCalendarDays, startOfDayInTimezone } from '../../utils/dateTimeUtils';
import { computeInvoiceTotals } from '../../helpers/invoice-payment.helper';
import { getGatewayChargeConfig, computeGatewayCharge } from '../../helpers/gateway-charge.helper';
import config from '../../../config/index';
import {
  InitiatePaymentRequest,
  ValidatePaymentResponse,
  IpnPayload,
} from '../../../types/sslCommerz';
import { SSLCommerzClient, SSLCommerzError } from '../../../core/sslcommerz.client';
import { verifyIpnHash, isValidIpnStatus } from './ipn-validator';
import { OfferBenefitInput, OfferService } from '../offer/offer.service';
import {
  validateSslCommerzConfig,
  getSslCommerzCallbackBase,
  createSslCommerzClient,
} from '../../utils/sslcommerz.util';
import { addSubscriptionMonths, subscriptionEndDate } from '../../utils/subscription-date.util';
import { reactivateOwnerTurfs } from '../subscription/scheduled-subscription';

async function hasAdvanceSubscription(db: Prisma.TransactionClient, subscriptionId: string, today: Date, excludeLogId?: string): Promise<boolean> {
  const [scheduled, unexpiredCount] = await Promise.all([

    db.subscriptionLog.findFirst({
      where: {
        subscriptionId,
        id: excludeLogId ? { not: excludeLogId } : undefined,
        status: SubscriptionStatus.ACTIVE,
        startDate: { gt: today },
        invoice: {
          isFullPaid: true,
          payments: { some: { method: PaymentMethod.SSL_COMMERZ, status: PaymentStatus.PAID } },
        },
      },
    }),

    db.subscriptionLog.count({
      where: {
        subscriptionId,
        id: excludeLogId ? { not: excludeLogId } : undefined,
        action: { in: [SubscriptionAction.SUBSCRIBED, SubscriptionAction.RENEWED, SubscriptionAction.UPGRADED, SubscriptionAction.TRIAL_STARTED] },
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRING, SubscriptionStatus.FREE_TRIAL] },
        endDate: { gte: today },
      },
    }),
  ]);

  return Boolean(scheduled) || unexpiredCount >= 2;
}

@Injectable()
export class SubscriptionPaymentService {
  private readonly client: SSLCommerzClient;

  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly offerService: OfferService,
  ) {
    this.client = createSslCommerzClient();
  }

  private validateConfig() {
    validateSslCommerzConfig();
  }

  private async checkSubscription(
    db: Prisma.TransactionClient,
    current: Prisma.SubscriptionGetPayload<{ include: { plan: true } }> | null,
    planId: string,
    plan: { tierLevel: number },
  ): Promise<void> {

    if (!current) return;

    if (current.planId !== planId && plan.tierLevel <= current.plan.tierLevel && current.status !== SubscriptionStatus.INACTIVE) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Subscription downgrades are not allowed');
    }
    if (current.status !== SubscriptionStatus.ACTIVE && current.status !== SubscriptionStatus.EXPIRING && current.status !== SubscriptionStatus.FREE_TRIAL) return;

    const today = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');

    if (await hasAdvanceSubscription(db, current.id, today)) {
      throw new AppError(httpStatus.CONFLICT, 'An advance subscription is already scheduled');
    }
  }

  async activateFreeSubscriptionOffer(user: IRequestUser, planId: string, period: FixedPeriod, code: string) {
    if (!Object.values(FixedPeriod).includes(period) || typeof planId !== 'string' || !planId) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid plan or billing period');
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${user.userId} FOR UPDATE`;
      if (await tx.payment.findUnique({ where: { idempotencyKey: `sslcommerz_pending_${user.userId}` } })) {
        throw new AppError(httpStatus.CONFLICT, 'A subscription payment is already being processed');
      }

      const initial = await this.offerService.resolveSubscriptionOffer(user, code, planId, period, tx);
      const current = await tx.subscription.findUnique({ where: { userId: user.userId } });
      if (current) {
        await tx.$queryRaw`SELECT id FROM "subscription" WHERE id = ${current.id} FOR UPDATE`;
      }
      await tx.$queryRaw`SELECT id FROM "offer" WHERE id = ${initial.offerId} FOR UPDATE`;
      const resolved = await this.offerService.resolveSubscriptionOffer(user, code, planId, period, tx);
      if (resolved.offerId !== initial.offerId ||
        resolved.benefit.benefitType !== OfferBenefitType.FREE_SUBSCRIPTION ||
        resolved.eligibilityType !== OfferEligibilityType.FIRST_SUBSCRIPTION) {
        throw new AppError(httpStatus.BAD_REQUEST, 'This offer requires a paid subscription');
      }
      await this.offerService.assertOfferCapacity(tx, resolved.offerId, user.userId);
      if (current && await tx.subscriptionLog.count({
        where: { subscriptionId: current.id, invoice: { isFullPaid: true } },
      })) {
        throw new AppError(httpStatus.BAD_REQUEST, 'This offer is only valid for first-time subscribers');
      }
      const today = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');
      const endDate = addSubscriptionMonths(today, resolved.benefit.freeSubscriptionMonths);
      const subscription = current
        ? await tx.subscription.update({
          where: { id: current.id },
          data: { planId, status: SubscriptionStatus.ACTIVE, startDate: today, endDate, isFreeActive: false },
        })
        : await tx.subscription.create({
          data: { userId: user.userId, planId, status: SubscriptionStatus.ACTIVE, startDate: today, endDate },
        });
      if (current) await reactivateOwnerTurfs(tx, user.userId);
      const log = await tx.subscriptionLog.create({
        data: {
          subscriptionId: subscription.id, purchasedPlanId: planId,
          action: SubscriptionAction.SUBSCRIBED, status: SubscriptionStatus.ACTIVE,
          period, startDate: today, endDate,
        },
      });
      const invoice = await this.invoiceService.createInvoice(tx, {
        subscriptionLogId: log.id, userId: user.userId, invoiceFor: InvoiceFor.O,
        subtotal: 0, discount: 0, totalAmount: 0, paidAmount: 0,
        status: InvoiceStatus.PAID, isFullPaid: true,
      });
      await this.offerService.consumeOfferUsage(tx, resolved.offerId);
      await this.offerService.createInvoiceSnapshot(tx, {
        invoiceId: invoice.id, offerId: resolved.offerId, userId: user.userId,
        benefit: resolved.benefit, subtotal: new Prisma.Decimal(0),
        discountAmount: new Prisma.Decimal(0), redeemed: true,
      });
      const giftReward = await this.offerService.awardSubscriptionGiftReward(
        tx,
        user.userId,
        log.id,
        period,
      );
      return {
        invoiceId: invoice.id,
        endDate,
        rewardMessage: giftReward?.message ?? null,
        reward: giftReward
          ? {
            benefitType: 'GIFT',
            giftName: giftReward.reward.giftName,
            giftQuantity: giftReward.reward.giftQuantity,
          }
          : null,
      };
    });
    void this.invoiceService.sendSubscriptionInvoiceEmail(result.invoiceId, 'Subscription');
    return result;
  }

  async initiateSubscriptionCheckout(
    user: IRequestUser,
    planId: string,
    period: FixedPeriod,
    returnTo: 'owner-profile' | 'dashboard' = 'owner-profile',
    couponCode?: string,
  ) {
    this.validateConfig();
    const defaultCurrency = config.defaultCurrency!;
    const defaultCountry = config.defaultCountry!;
    const base = getSslCommerzCallbackBase();
    if (!Object.values(FixedPeriod).includes(period) || typeof planId !== 'string' || !planId) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid plan or billing period');
    }

    const pendingKey = `sslcommerz_pending_${user.userId}`;

    const [plan, customer, existing, pending] = await Promise.all([
      prisma.subscriptionPlan.findUnique({ where: { id: planId }, include: { prices: true } }),
      prisma.user.findUnique({ where: { id: user.userId }, include: { ownerProfile: true } }),
      prisma.subscription.findUnique({ where: { userId: user.userId }, include: { plan: true } }),
      prisma.payment.findUnique({ where: { idempotencyKey: pendingKey } }),
    ]);

    if (pending) {
      throw new AppError(httpStatus.CONFLICT, 'A subscription payment is already being processed');
    }

    const price = plan?.prices.find((item) => item.period === period);
    if (!plan?.active || !price || price.price.lte(0)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid subscription plan or price');
    }

    await this.checkSubscription(prisma, existing, planId, plan);

    const name = customer?.name?.trim();
    const email = customer?.email?.trim() || customer?.ownerProfile?.bussinessEmail?.trim();
    const phone = customer?.phoneNumber?.trim() || customer?.ownerProfile?.contactNumber?.trim();

    if (!customer || !name || !email || !phone) {
      throw new AppError(httpStatus.BAD_REQUEST, 'A name, email address, and phone number are required for online payment');
    }

    const tranId = `SUB_${randomBytes(12).toString('hex')}`;
    const productAmount = new Prisma.Decimal(price.price);

    let discount = new Prisma.Decimal(0);
    let offerId: string | null = null;
    let offerDetailId: string | null = null;
    let resolvedBenefit: OfferBenefitInput | null = null;
    let resolvedEligibility: { type: OfferEligibilityType; minimumFixedPeriod: FixedPeriod | null } | null = null;
    if (couponCode && couponCode.trim()) {
      const resolved = await this.offerService.resolveSubscriptionOffer(
        user,
        couponCode,
        planId,
        period,
      );
      discount = resolved.discount;
      offerId = resolved.offerId;
      offerDetailId = resolved.detailId;
      resolvedBenefit = resolved.benefit;
      resolvedEligibility = { type: resolved.eligibilityType, minimumFixedPeriod: resolved.minimumFixedPeriod };
    }

    const netAmount = productAmount.sub(discount);

    const gatewayChargeConfig = await getGatewayChargeConfig(PaymentMethod.SSL_COMMERZ);
    const paymentCharge = price.allowGatewayCharge
      ? computeGatewayCharge(gatewayChargeConfig, netAmount)
      : new Prisma.Decimal(0);
    const totalPayableAmount = netAmount.add(paymentCharge);

    let checkout: { invoice: Prisma.InvoiceGetPayload<object>; payment: Prisma.PaymentGetPayload<object> };

    try {
      checkout = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${user.userId} FOR UPDATE`;
        const now = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');
        let current = await tx.subscription.findUnique({ where: { userId: user.userId }, include: { plan: true } });
        if (await tx.payment.findUnique({ where: { idempotencyKey: pendingKey } })) {
          throw new AppError(httpStatus.CONFLICT, 'A subscription payment is already being processed');
        }

        if (current) {
          await tx.$queryRaw`SELECT id FROM "subscription" WHERE id = ${current.id} FOR UPDATE`;
          current = await tx.subscription.findUniqueOrThrow({ where: { id: current.id }, include: { plan: true } });

          await this.checkSubscription(tx, current, planId, plan);
        }

        if (offerId && resolvedBenefit && resolvedEligibility) {
          await tx.$queryRaw`SELECT id FROM "offer" WHERE id = ${offerId} FOR UPDATE`;
          const currentOffer = await this.offerService.resolveSubscriptionOffer(user, couponCode!, planId, period, tx);
          if (currentOffer.offerId !== offerId || currentOffer.detailId !== offerDetailId ||
            currentOffer.eligibilityType !== resolvedEligibility.type ||
            currentOffer.minimumFixedPeriod !== resolvedEligibility.minimumFixedPeriod ||
            currentOffer.benefit.benefitType !== resolvedBenefit.benefitType ||
            !currentOffer.discount.equals(discount) || !currentOffer.subtotal.equals(productAmount) ||
            (currentOffer.benefit.benefitType === OfferBenefitType.FREE_SUBSCRIPTION &&
              currentOffer.benefit.freeSubscriptionMonths !== resolvedBenefit.freeSubscriptionMonths)) {
            throw new AppError(httpStatus.CONFLICT, 'Offer changed while processing payment');
          }
          await this.offerService.assertOfferCapacity(tx, offerId, user.userId);
        }

        const subscription = current ?? await tx.subscription.create({
          data: {
            userId: user.userId,
            planId,
            status: SubscriptionStatus.INACTIVE,
            startDate: now,
            endDate: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
            freeStart: now,
            freeEnd: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
            isFreeUsed: true,
          },
        });

        const today = now;
        const logStartDate = current
          && (current.status === SubscriptionStatus.ACTIVE || current.status === SubscriptionStatus.EXPIRING || current.status === SubscriptionStatus.FREE_TRIAL)
          && current.endDate >= today ? addCalendarDays(current.endDate, 1) : today;

        const log = await tx.subscriptionLog.create({
          data: {
            subscriptionId: subscription.id,
            purchasedPlanId: planId,
            action: !current ? SubscriptionAction.SUBSCRIBED : current.planId !== planId ? SubscriptionAction.UPGRADED : SubscriptionAction.RENEWED,
            status: SubscriptionStatus.INACTIVE,
            period,
            startDate: logStartDate,
            endDate: subscriptionEndDate(logStartDate, period),
          },
        });

        const invoice = await this.invoiceService.createInvoice(tx, {
          subscriptionLogId: log.id,
          userId: user.userId,
          invoiceFor: InvoiceFor.O,
          subtotal: productAmount,
          discount,
          totalAmount: netAmount,
          gatewayCharge: paymentCharge,
          gatewayChargeConfigId: gatewayChargeConfig?.id ?? null,
          chargeMode: gatewayChargeConfig?.chargeMode ?? null,
          chargeValue: gatewayChargeConfig?.chargeValue ?? 0,
          paidAmount: new Prisma.Decimal(0),
          status: InvoiceStatus.DRAFT,
          isFullPaid: false,
        });

        const paymentNumber = await nextDocumentNumber(tx, 'PAY');
        const payment = await tx.payment.create({
          data: {
            paymentNumber,
            invoiceId: invoice.id,
            type: PaymentType.FULL,
            method: PaymentMethod.SSL_COMMERZ,
            amount: netAmount,
            gatewayCharge: paymentCharge,
            gatewayChargeConfigId: gatewayChargeConfig?.id ?? null,
            chargeMode: gatewayChargeConfig?.chargeMode ?? null,
            chargeValue: gatewayChargeConfig?.chargeValue ?? 0,
            totalPayableAmount,
            status: PaymentStatus.PROCESSING,
            providerTransactionId: tranId,
            idempotencyKey: pendingKey,
            reference: `sslcommerz:${planId}`,
            payerMobileNumber: phone,
          },
        });

        if (offerId) {
          const offer = await tx.offer.findUnique({
            where: { id: offerId },
            include: { details: true },
          });
          const detail = offer?.details.find((item) => item.id === offerDetailId);
          if (!offer || !resolvedBenefit || !resolvedEligibility ||
            offer.benefitType !== resolvedBenefit.benefitType ||
            offer.eligibilityType !== resolvedEligibility.type || offer.minimumFixedPeriod !== resolvedEligibility.minimumFixedPeriod ||
            (offer.benefitType === OfferBenefitType.DISCOUNT &&
              (!detail?.discountType || !detail.discountValue || !resolvedBenefit.discountValue ||
                detail.discountType !== resolvedBenefit.discountType ||
                !detail.discountValue.equals(resolvedBenefit.discountValue) ||
                (detail.subscriptionPriceId && detail.subscriptionPriceId !== price.id))) ||
            (offer.benefitType === OfferBenefitType.FREE_SUBSCRIPTION &&
              offer.freeSubscriptionMonths !== resolvedBenefit.freeSubscriptionMonths)) {
            throw new AppError(httpStatus.CONFLICT, 'Offer changed while processing payment');
          }
          await this.offerService.createInvoiceSnapshot(tx, {
            invoiceId: invoice.id,
            offerId: offer.id,
            userId: user.userId,
            benefit: { ...resolvedBenefit, subscriptionPriceId: detail?.subscriptionPriceId },
            subtotal: productAmount,
            discountAmount: discount,
          });
        }

        return { invoice, payment };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' &&
        await prisma.payment.findUnique({ where: { idempotencyKey: pendingKey } })) {
        throw new AppError(httpStatus.CONFLICT, 'A subscription payment is already being processed');
      }
      throw error;
    }

    const { invoice, payment } = checkout;

    const data: InitiatePaymentRequest = {
      total_amount: totalPayableAmount.toFixed(2),
      currency: defaultCurrency,
      tran_id: tranId,
      product_category: 'Subscription',
      success_url: `${base}/subscription/return/success${returnTo === 'dashboard' ? '?returnTo=dashboard' : ''}`,
      fail_url: `${base}/subscription/return/fail${returnTo === 'dashboard' ? '?returnTo=dashboard' : ''}`,
      cancel_url: `${base}/subscription/return/cancel${returnTo === 'dashboard' ? '?returnTo=dashboard' : ''}`,
      ipn_url: `${base}/subscription/ipn`,
      product_name: plan.name,
      product_profile: 'non-physical-goods',
      product_amount: netAmount.toFixed(2),
      convenience_fee: paymentCharge.toFixed(2),
      cus_name: name,
      cus_email: email,
      cus_phone: phone,
      cus_add1: '',
      cus_city: '',
      cus_postcode: '',
      cus_country: defaultCountry,
      shipping_method: 'NO',
      value_a: invoice.id,
      value_b: user.userId,
    };

    try {
      const response = await this.client.initiatePayment(data);

      if (!response.GatewayPageURL || new URL(response.GatewayPageURL).protocol !== 'https:') {
        throw new AppError(httpStatus.BAD_GATEWAY, 'Invalid SSLCommerz checkout URL');
      }

      await this.storeTransaction(prisma, payment.id, tranId, response);

      return { gatewayPageURL: response.GatewayPageURL };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      await prisma.payment.updateMany({
        where: { providerTransactionId: tranId, status: PaymentStatus.PROCESSING },
        data: { status: PaymentStatus.FAILED, idempotencyKey: `sslcommerz_${tranId}` },
      });

      if (error instanceof SSLCommerzError) {
        console.error(`SSLCommerz payment initiation failed for payment ${payment.id}:`, error.message);
        throw new AppError(httpStatus.BAD_GATEWAY, error.message);
      }

      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      console.error(`SSLCommerz subscription initiation failed for payment ${payment.id}:`, errorMessage);
      throw new AppError(
        httpStatus.BAD_GATEWAY,
        `Payment initiation failed: ${errorMessage}`,
      );
    }
  }

  async settleSubscriptionPayment(valId: string, tranId: string) {
    if (typeof valId !== 'string' || !valId || typeof tranId !== 'string' || !tranId) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Missing payment validation reference');
    }
    this.validateConfig();
    const defaultCurrency = config.defaultCurrency!;
    const validation = await this.validatePayment(valId);
    const payment = await prisma.payment.findUnique({
      where: { providerTransactionId: tranId },
      include: { invoice: true },
    });
    if (!payment || !payment.reference?.startsWith('sslcommerz:') ||
      !payment.invoice.subscriptionLogId) {
      throw new AppError(httpStatus.NOT_FOUND, 'Subscription payment not found');
    }
    const subscriptionLogId = payment.invoice.subscriptionLogId;

    if (validation.tran_id !== tranId || validation.currency !== defaultCurrency || validation.currency_type !== defaultCurrency ||
      typeof validation.amount !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(validation.amount) ||
      !new Prisma.Decimal(validation.amount).equals(payment.totalPayableAmount ?? payment.amount) ||
      typeof validation.currency_amount !== 'string' || !/^\d+(?:\.\d{1,2})?$/.test(validation.currency_amount) ||
      !new Prisma.Decimal(validation.currency_amount).equals(payment.totalPayableAmount ?? payment.amount) ||
      validation.value_a !== payment.invoiceId || validation.value_b !== payment.invoice.userId) {
      throw new AppError(httpStatus.BAD_REQUEST, 'SSLCommerz payment details do not match');
    }

    if (String(validation.risk_level) !== '0') {
      throw new AppError(httpStatus.CONFLICT, 'SSLCommerz payment requires risk review');
    }

    await this.storeTransaction(prisma, payment.id, tranId, validation as unknown as Record<string, any>);

    const planId = payment.reference.slice('sslcommerz:'.length);
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId }, select: { name: true } });
    const planName = plan?.name || 'Subscription';
    const settlementResult = await prisma.$transaction(async (tx) => {
      let giftReward: {
        reward: { giftName: string | null; giftQuantity: number | null };
        message: string;
      } | null = null;
      const log = await tx.subscriptionLog.findUniqueOrThrow({ where: { id: subscriptionLogId } });
      if (log.purchasedPlanId && log.purchasedPlanId !== planId) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Subscription plan does not match the payment');
      }
      await tx.$queryRaw`SELECT id FROM "subscription" WHERE id = ${log.subscriptionId} FOR UPDATE`;
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: [PaymentStatus.PROCESSING, PaymentStatus.FAILED, PaymentStatus.CANCELLED] } },
        data: {
          status: PaymentStatus.PAID,
          paidAt: new Date(),
          idempotencyKey: `sslcommerz_${tranId}`,
          totalPaid: payment.totalPayableAmount ?? payment.amount,
        },
      });
      if (claimed.count === 0) {
        const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });
        if (current.status !== PaymentStatus.PAID) {
          throw new AppError(httpStatus.CONFLICT, 'Payment cannot be settled');
        }
        return null;
      }
      const invoice = await this.invoiceService.getInvoiceWithPayments(tx, payment.invoiceId);
      if (!invoice || !invoice.subscriptionLogId) {
        throw new AppError(httpStatus.NOT_FOUND, 'Subscription invoice not found');
      }
      const paid = invoice.payments.filter((item) =>
        item.status === PaymentStatus.PAID || item.status === PaymentStatus.SUCCEEDED,
      );
      const totals = computeInvoiceTotals(paid, invoice.totalAmount);
      await tx.invoice.update({
        where: { id: invoice.id },
        data: { paidAmount: totals.paidAmount, totalPaid: totals.totalPaid, status: totals.status, isFullPaid: totals.isFullPaid },
      });
      if (totals.isFullPaid) {
        giftReward = await this.offerService.awardSubscriptionGiftReward(
          tx,
          invoice.userId,
          log.id,
          log.period,
        );
        if (invoice.offerApplications.length > 0) {
          for (const application of invoice.offerApplications) {
            if (application.offerId) {
              await tx.$queryRaw`SELECT id FROM "offer" WHERE id = ${application.offerId} FOR UPDATE`;
              await this.offerService.assertOfferCapacity(tx, application.offerId, invoice.userId, invoice.id);
            }
            await tx.invoiceOffer.update({
              where: { id: application.id },
              data: { status: 'REDEEMED', redeemedAt: new Date() },
            });
            if (application.offerId) {
              await this.offerService.consumeOfferUsage(tx, application.offerId, true);
            }
          }
        }
      }
      if (totals.isFullPaid && !invoice.isFullPaid) {
        const now = startOfDayInTimezone(new Date(), config.timezone || 'Asia/Dhaka');
        const subscription = await tx.subscription.findUniqueOrThrow({ where: { id: log.subscriptionId } });
        const isCurrent = (subscription.status === SubscriptionStatus.ACTIVE ||
          subscription.status === SubscriptionStatus.EXPIRING ||
          subscription.status === SubscriptionStatus.FREE_TRIAL) && subscription.endDate >= now;
        if (isCurrent && await hasAdvanceSubscription(tx, subscription.id, now, log.id)) {
          throw new AppError(httpStatus.CONFLICT, 'An advance subscription is already scheduled; payment requires review');
        }
        const startDate = isCurrent ? addCalendarDays(subscription.endDate, 1) : now;
        const bonusMonths = invoice.offerApplications
          .filter((application) => application.benefitType === OfferBenefitType.FREE_SUBSCRIPTION)
          .reduce((sum, application) => sum + (application.offer?.freeSubscriptionMonths ?? 0), 0);
        const endDate = subscriptionEndDate(startDate, log.period, bonusMonths);
        await tx.subscription.update({
          where: { id: log.subscriptionId },
          data: isCurrent
            ? {
              endDate,
              ...(subscription.status === SubscriptionStatus.EXPIRING
                ? { status: SubscriptionStatus.ACTIVE }
                : {}),
            }
            : { planId, status: SubscriptionStatus.ACTIVE, startDate, endDate, isFreeActive: false },
        });
        await tx.subscriptionLog.update({
          where: { id: log.id },
          data: { purchasedPlanId: planId, status: SubscriptionStatus.ACTIVE, startDate, endDate },
        });
        await reactivateOwnerTurfs(tx, subscription.userId);
      }
      return giftReward;
    });
    void this.invoiceService.sendSubscriptionInvoiceEmail(payment.invoiceId, planName);
    return settlementResult
      ? {
        rewardMessage: settlementResult.message,
        reward: {
          benefitType: 'GIFT',
          giftName: settlementResult.reward.giftName,
          giftQuantity: settlementResult.reward.giftQuantity,
        },
      }
      : null;
  }

  async handleSubscriptionIPN(data: IpnPayload) {
    const payload = data as unknown as Record<string, string>;
    const signedFields = (data.verify_key || '').split(',').map((field) => field.trim());
    if (!signedFields.includes('status') || !signedFields.includes('tran_id') ||
      !verifyIpnHash(payload, config.sslcommerzStorePassword!)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid SSLCommerz notification signature');
    }

    const payment = await prisma.payment.findUnique({ where: { providerTransactionId: data.tran_id } });
    if (payment) {
      await this.storeTransaction(prisma, payment.id, data.tran_id, payload);
    }

    if (data.status === IpnStatus.VALID) {
      await this.settleSubscriptionPayment(data.val_id, data.tran_id);
      return;
    }
    if (!isValidIpnStatus(data.status)) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Invalid SSLCommerz notification status');
    }
    if (!payment?.reference?.startsWith('sslcommerz:')) {
      throw new AppError(httpStatus.NOT_FOUND, 'Subscription payment not found');
    }
    await prisma.payment.updateMany({
      where: { id: payment.id, status: PaymentStatus.PROCESSING },
      data: {
        status: data.status === IpnStatus.FAILED ? PaymentStatus.FAILED : PaymentStatus.CANCELLED,
        idempotencyKey: `sslcommerz_${data.tran_id}`,
      },
    });
  }

  async validatePayment(valId: string): Promise<ValidatePaymentResponse> {
    this.validateConfig();

    try {
      return await this.client.validatePayment(valId);
    } catch (error) {
      if (error instanceof SSLCommerzError) {
        throw new AppError(httpStatus.BAD_GATEWAY, error.message);
      }
      throw new AppError(httpStatus.BAD_GATEWAY, 'Failed to validate payment with SSLCommerz');
    }
  }

  async validateSubscriptionPaymentForUser(user: IRequestUser, valId: string): Promise<ValidatePaymentResponse> {
    if (user.role !== UserRole.SUPER_ADMIN) {
      const payment = await prisma.payment.findFirst({
        where: {
          method: PaymentMethod.SSL_COMMERZ,
          sslcommerzTransaction: { is: { valId } },
        },
        include: {
          invoice: {
            include: {
              subscriptionLog: {
                include: { subscription: { select: { userId: true } } },
              },
            },
          },
        },
      });
      if (payment?.invoice.subscriptionLog?.subscription.userId !== user.userId) {
        throw new AppError(httpStatus.NOT_FOUND, 'Subscription payment not found');
      }
    }
    return this.validatePayment(valId);
  }

  async reconcilePendingSubscriptionPayments(): Promise<void> {
    this.validateConfig();
    const retryBefore = new Date(Date.now() - 5 * 60 * 1000);
    const initiatedBefore = new Date(Date.now() - 2 * 60 * 1000);
    const payments = await prisma.payment.findMany({
      where: {
        method: PaymentMethod.SSL_COMMERZ,
        status: PaymentStatus.PROCESSING,
        providerTransactionId: { not: null },
        reference: { startsWith: 'sslcommerz:' },
        createdAt: { lt: initiatedBefore },
        updatedAt: { lt: retryBefore },
        invoice: { subscriptionLogId: { not: null } },
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
      select: { id: true, providerTransactionId: true },
    });

    for (const payment of payments) {
      const tranId = payment.providerTransactionId;
      if (!tranId) continue;

      let result: { element?: Array<{ tran_id: string; status: string; val_id?: string }> };
      try {
        result = await this.client.queryByTranId(tranId);
      } catch (error) {
        console.error(
          `SSLCommerz reconciliation query failed for payment ${payment.id}:`,
          error instanceof SSLCommerzError ? error.apiStatus : error instanceof Error ? error.name : 'Unknown error',
        );
        await this.deferSubscriptionPaymentRetry(payment.id);
        continue;
      }

      const transactions = result.element ?? [];
      const matching = transactions.filter((item) => item.tran_id === tranId);
      if (matching.length !== 1 || transactions.length !== 1) {
        await this.deferSubscriptionPaymentRetry(payment.id);
        continue;
      }

      const transaction = matching[0];
      if (transaction.status === 'VALID' || transaction.status === 'VALIDATED') {
        if (!transaction.val_id) {
          await this.deferSubscriptionPaymentRetry(payment.id);
          continue;
        }
        try {
          await this.settleSubscriptionPayment(transaction.val_id, tranId);
        } catch (error) {
          console.error(
            `SSLCommerz reconciliation settlement failed for payment ${payment.id}:`,
            error instanceof SSLCommerzError ? error.apiStatus : error instanceof Error ? error.name : 'Unknown error',
          );
          await this.deferSubscriptionPaymentRetry(payment.id);
        }
      } else if (transaction.status === 'FAILED') {
        await this.storeTransaction(prisma, payment.id, tranId, transaction);
        await prisma.payment.updateMany({
          where: { id: payment.id, status: PaymentStatus.PROCESSING },
          data: { status: PaymentStatus.FAILED, idempotencyKey: `sslcommerz_${tranId}` },
        });
      } else {
        await this.deferSubscriptionPaymentRetry(payment.id);
      }
    }
  }

  private async deferSubscriptionPaymentRetry(paymentId: string): Promise<void> {
    await prisma.payment.updateMany({
      where: { id: paymentId, status: PaymentStatus.PROCESSING },
      data: { updatedAt: new Date() },
    });
  }

  private async storeTransaction(
    tx: Prisma.TransactionClient,
    paymentId: string,
    tranId: string,
    data: Record<string, any>,
  ) {
    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      select: { amount: true, totalPayableAmount: true },
    });
    if (!payment) {
      throw new AppError(httpStatus.NOT_FOUND, 'Payment not found for SSLCommerz transaction');
    }

    const transactionId = data.tran_id || tranId;
    const existing = await tx.sSLCommerzTransaction.findUnique({
      where: { tranId: transactionId },
      select: { rawResponse: true },
    });
    const previous = existing?.rawResponse;
    const archived = previous && typeof previous === 'object' && !Array.isArray(previous)
      && 'legacyFields' in previous && 'previousResponse' in previous
      ? previous
      : null;
    const mapped = {
      paymentId,
      tranId: transactionId,
      valId: data.val_id || undefined,
      currency: data.currency || config.defaultCurrency,
      status: data.status || data.payment_status,
      cardType: data.card_type || undefined,
      bankTranId: data.bank_tran_id || undefined,
      rawResponse: archived
        ? { legacyFields: archived.legacyFields, previousResponse: archived.previousResponse, latestResponse: data }
        : data,
      amount: data.amount
        ? new Prisma.Decimal(data.amount)
        : payment.totalPayableAmount ?? payment.amount,
      storeAmount: data.store_amount && /^\d+(?:\.\d{1,2})?$/.test(String(data.store_amount))
        ? new Prisma.Decimal(data.store_amount)
        : undefined,
    };

    await tx.sSLCommerzTransaction.upsert({
      where: { tranId: mapped.tranId },
      create: mapped as Prisma.SSLCommerzTransactionUncheckedCreateInput,
      update: mapped as Prisma.SSLCommerzTransactionUncheckedUpdateInput,
    });
  }
}
