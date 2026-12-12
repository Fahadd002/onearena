import { Injectable } from '@nestjs/common';
import httpStatus from 'http-status';
import { Prisma } from '../../../generated/prisma/client';
import {
  BookingStatus,
  ChargeMode,
  InvoiceFor,
  InvoiceStatus,
  ManagerPermission,
  PaymentStatus,
  SubscriptionStatus,
  UserRole,
} from '../../../generated/prisma/enums';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';
import { nextDocumentNumber } from '../../utils/document-number';
import { sendEmail } from '../../utils/email';
import {
  generateBookingInvoicePdfFromHtml,
  getAssetDataUri,
  getJsBarcodeScript,
  getUploadDataUri,
  renderBookingInvoiceHtml,
  renderPaymentReceiptHtml,
  renderPaymentReceiptThermalHtml,
  renderSubscriptionInvoiceHtml,
} from '../../utils/bookingInvoicePdf';
import config from '../../../config/index';
import {
  computeInvoiceTotals,
  filterSuccessfulPayments,
  InvoiceTotals,
} from '../../helpers/invoice-payment.helper';

export interface InvoiceListPaymentDto {
  id: string;
  paymentNumber: string;
  amount: string;
  gatewayCharge: string | null;
  method: string;
  type: string;
  status: string;
  paidAt: Date | null;
  reference: string | null;
  note: string | null;
  payerMobileNumber: string | null;
  providerTransactionId: string | null;
  paymentIntentId: string | null;
  checkoutSessionId: string | null;
  receivedBy: { id: string; name: string } | null;
  createdAt: Date;
}

export interface InvoiceListBookingSlotDto {
  id: string;
  slotDate: Date;
  startMinute: number;
  endMinute: number;
  turf: { id: string; name: string };
}

export interface InvoiceListBookingDto {
  id: string;
  bookingNumber: string;
  status: string;
  slot: InvoiceListBookingSlotDto | null;
  slots: InvoiceListBookingSlotDto[];
  user: { id: string; name: string; email: string; phoneNumber: string | null } | null;
}

export interface InvoiceListDto {
  id: string;
  invoiceNumber: string;
  invoiceDate: Date;
  invoiceFor: string;
  status: string;
  subtotal: string;
  discount: string;
  totalAmount: string;
  paidAmount: string;
  gatewayCharge: string | null;
  isFullPaid: boolean;
  remainingAmount: number;
  booking: InvoiceListBookingDto | null;
  payments: InvoiceListPaymentDto[];
}

export interface PaginatedInvoiceListDto {
  data: InvoiceListDto[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

const formatMinute = (minute: number) => {
  const hour = Math.floor(minute / 60);
  return `${hour % 12 || 12}:${String(minute % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

const formatCalendarDate = (value: Date | null | undefined) => {
  if (!value) return '-';
  const day = String(value.getUTCDate()).padStart(2, '0');
  const month = value.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
  const year = value.getUTCFullYear();
  return `${day}-${month}-${year}`;
};

const formatDateTime = (value: Date | null | undefined, timeZone: string) => {
  if (!value) return '-';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(value);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')} ${get('hour')}:${get('minute')}:${get('second')}`;
};

const money = (value: Prisma.Decimal | number | string | null | undefined) =>
  Number(value ?? 0).toFixed(2);

const humanize = (value: string | null | undefined) => {
  if (!value) return '-';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const subscriptionInvoiceInclude = {
  user: { select: { name: true, email: true, phoneNumber: true, ownerProfile: { select: { companyName: true, bussinessEmail: true, contactNumber: true } } } },
  subscriptionLog: {
    include: {
      purchasedPlan: true,
      subscription: { include: { plan: true } },
    },
  },
  payments: { orderBy: { createdAt: 'asc' as const } },
  offerApplications: true,
};

type SubscriptionInvoice = Prisma.InvoiceGetPayload<{ include: typeof subscriptionInvoiceInclude }>;

const subscriptionInvoiceTemplateData = (
  invoice: SubscriptionInvoice & { subscriptionLog: NonNullable<SubscriptionInvoice['subscriptionLog']> },
  planName: string,
) => {
  const scheduled = invoice.isFullPaid && invoice.subscriptionLog.status === SubscriptionStatus.ACTIVE &&
    Boolean(invoice.subscriptionLog.purchasedPlanId) &&
    invoice.subscriptionLog.startDate > invoice.subscriptionLog.subscription.startDate;
  const { paidAmount, totalPaid } = computeInvoiceTotals(
    [
      ...filterSuccessfulPayments(invoice.payments),
      ...invoice.payments.filter((payment) => payment.status === PaymentStatus.PAID),
    ],
    invoice.totalAmount,
  );
  return {
    companyName: invoice.user.ownerProfile?.companyName || '',
    companyEmail: invoice.user.ownerProfile?.bussinessEmail || '',
    companyPhone: invoice.user.ownerProfile?.contactNumber || '',
    customerName: invoice.user.name,
    customerEmail: invoice.user.email || '-',
    customerPhone: invoice.user.phoneNumber || '-',
    invoiceNumber: invoice.invoiceNumber,
    invoiceDate: formatDateTime(invoice.invoiceDate, config.timezone || 'Asia/Dhaka'),
    invoiceStatus: humanize(invoice.status),
    brandLogoUrl: getAssetDataUri('brand.png'),
    paidStampUrl: getAssetDataUri('paid-stamp.png'),
    planName,
    action: humanize(invoice.subscriptionLog.action),
    billingPeriod: humanize(invoice.subscriptionLog.period),
    subscriptionActive: invoice.isFullPaid && invoice.subscriptionLog.status === SubscriptionStatus.ACTIVE && !scheduled,
    subscriptionScheduled: scheduled,
    startDate: formatCalendarDate(invoice.subscriptionLog.startDate),
    endDate: formatCalendarDate(invoice.subscriptionLog.endDate),
    subtotal: money(invoice.subtotal),
    discount: money(invoice.discount),
    total: money(invoice.totalAmount),
    gatewayCharge: money(invoice.gatewayCharge),
    totalPayable: money(Number(invoice.totalAmount) + Number(invoice.gatewayCharge ?? 0)),
    paid: money(paidAmount),
    totalPaid: money(totalPaid),
    due: money(Math.max(Number(invoice.totalAmount) - Number(paidAmount), 0)),
    payments: invoice.payments.map((payment) => ({
      number: payment.paymentNumber,
      method: humanize(payment.method),
      status: humanize(payment.status),
      amount: money(payment.amount),
      gatewayCharge: money(payment.gatewayCharge),
      totalPayable: money(payment.totalPayableAmount ?? payment.amount),
      totalPaid: money(
        payment.totalPaid !== null && Number(payment.totalPaid) > 0
          ? payment.totalPaid
          : Number(payment.amount) + Number(payment.gatewayCharge ?? 0),
      ),
      paidAt: payment.paidAt ? formatDateTime(payment.paidAt, config.timezone || 'Asia/Dhaka') : '-',
    })),
    offers: invoice.offerApplications.map((application) => ({
      name: application.offerName,
      code: application.offerCode || '-',
      benefitType: humanize(application.benefitType),
      benefitTypeRaw: application.benefitType,
      status: humanize(application.status),
      declaredBy: humanize(application.declaredBy),
      discountType: application.discountType ? humanize(application.discountType) : null,
      discountValue: application.discountValue != null ? money(application.discountValue) : null,
      discountAmount: money(application.discountAmount),
      redeemedAt: application.redeemedAt
        ? formatDateTime(application.redeemedAt, config.timezone || 'Asia/Dhaka')
        : '-',
    })),
  };
};

@Injectable()
export class InvoiceService {

  async downloadSubscriptionInvoicePdf(user: IRequestUser, invoiceId: string) {
    if (user.role !== UserRole.SUPER_ADMIN && user.role !== UserRole.ADMIN) {
      throw new AppError(httpStatus.FORBIDDEN, 'Forbidden access');
    }
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: subscriptionInvoiceInclude,
    });
    if (!invoice || invoice.invoiceFor !== InvoiceFor.O || !invoice.subscriptionLog) {
      throw new AppError(httpStatus.NOT_FOUND, 'Subscription invoice not found');
    }
    if (user.role === UserRole.ADMIN && invoice.userId !== user.userId) {
      throw new AppError(httpStatus.FORBIDDEN, 'Forbidden access');
    }
    const planName = invoice.subscriptionLog.purchasedPlan?.name || invoice.subscriptionLog.subscription?.plan?.name || '-';
    const templateData = subscriptionInvoiceTemplateData(
      { ...invoice, subscriptionLog: invoice.subscriptionLog },
      planName,
    );
    const html = await renderSubscriptionInvoiceHtml(templateData);
    const pdf = await generateBookingInvoicePdfFromHtml(html);
    return { pdf, invoiceNumber: invoice.invoiceNumber };
  }

  async sendSubscriptionInvoiceEmail(invoiceId: string, planName: string): Promise<void> {
    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: subscriptionInvoiceInclude,
      });

      if (!invoice || !invoice.subscriptionLog) {
        console.error(`Cannot send subscription invoice ${invoiceId}: invoice or subscription details not found`);
        return;
      }
      if (!invoice.user.email) {
        console.error(`Cannot send subscription invoice ${invoiceId}: owner has no email address`);
        return;
      }

      const templateData = subscriptionInvoiceTemplateData(
        { ...invoice, subscriptionLog: invoice.subscriptionLog },
        planName,
      );

      let pdf: Buffer | undefined;
      try {
        const html = await renderSubscriptionInvoiceHtml(templateData);
        pdf = await generateBookingInvoicePdfFromHtml(html);
      } catch (error) {
        console.error(`Failed to generate subscription invoice PDF for ${invoiceId}:`, error);
      }

      await sendEmail({
        to: invoice.user.email,
        subject: `Subscription invoice ${invoice.invoiceNumber}`,
        templateName: 'subscription-invoice',
        templateData,
        attachments: pdf
          ? [{ filename: `${invoice.invoiceNumber}.pdf`, content: pdf, contentType: 'application/pdf' }]
          : undefined,
      });
    } catch (error) {
      console.error(`Failed to send subscription invoice email for ${invoiceId}:`, error);
    }
  }

  async sendBookingInvoiceEmail(invoiceId: string): Promise<void> {
    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: invoiceId },
        include: {
          user: { select: { name: true, email: true, phoneNumber: true } },
          booking: {
            select: {
              bookingNumber: true,
              status: true,
              bookingName: true,
              bookingPhone: true,
              numberOfSlot: true,
              baseAmount: true,
              packageAmount: true,
              discountAmount: true,
              subtotal: true,
              totalAmount: true,
              createdAt: true,
              bookingSlots: {
                include: {
                  slot: {
                    include: {
                      turf: {
                        select: {
                          name: true,
                          timezone: true,
                          ownerId: true,
                          owner: {
                            select: {
                              ownerProfile: {
                                select: {
                                  companyName: true,
                                  businessLogo: true,
                                  bussinessEmail: true,
                                  contactNumber: true,
                                  address: true,
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
                orderBy: [{ slot: { slotDate: 'asc' } }, { slot: { startMinute: 'asc' } }],
              },
              offerRewards: {
                include: { offer: true },
                orderBy: { createdAt: 'asc' },
              },
            },
          },
          payments: {
            orderBy: { createdAt: 'asc' },
            include: { receivedBy: { select: { name: true } } },
          },
          offerApplications: true,
        },
      });
      if (!invoice?.user.email || !invoice.booking) return;

      const { templateData } = this.buildInvoiceTemplateData(invoice);
      if (
        !templateData.companyName ||
        !templateData.companyEmail ||
        !templateData.companyPhone ||
        !templateData.companyAddress
      ) {
        console.error(`Skipping booking invoice email for ${invoiceId}: owner company profile incomplete`);
        return;
      }

      let pdf: Buffer | undefined;
      let html: string | undefined;
      try {
        html = await renderBookingInvoiceHtml(templateData);
        pdf = await generateBookingInvoicePdfFromHtml(html);
      } catch (error) {
        console.error(`Failed to generate booking invoice PDF for ${invoiceId}:`, error);
      }

      await sendEmail({
        to: invoice.user.email,
        subject: `Invoice ${invoice.invoiceNumber}`,
        templateName: 'booking-invoice',
        templateData,
        attachments: pdf
          ? [
            {
              filename: `${invoice.invoiceNumber}.pdf`,
              content: pdf,
              contentType: 'application/pdf',
            },
          ]
          : undefined,
      });
    } catch (error) {
      console.error(`Failed to send booking invoice email for ${invoiceId}:`, error);
    }
  }

  private buildInvoiceTemplateData(invoice: any) {
    const primarySlot = invoice.booking.bookingSlots[0]?.slot;
    const ownerProfile = primarySlot?.turf.owner?.ownerProfile;
    const companyName = ownerProfile?.companyName ?? null;
    const companyEmail = ownerProfile?.bussinessEmail ?? null;
    const companyPhone = ownerProfile?.contactNumber ?? null;
    const companyAddress = ownerProfile?.address ?? null;
    const companyLogoUrl = getUploadDataUri(ownerProfile?.businessLogo);

    const successfulPayments = filterSuccessfulPayments(invoice.payments);
    const { paidAmount, status } = computeInvoiceTotals(successfulPayments, invoice.totalAmount);
    const due = Math.max(Number(invoice.totalAmount) - Number(paidAmount), 0);
    const timeZone = primarySlot?.turf.timezone || 'Asia/Dhaka';
    const slots = invoice.booking.bookingSlots.map(({ slot }: any) => ({
      turfName: slot.turf.name,
      date: formatCalendarDate(slot.slotDate),
      time: `${formatMinute(slot.startMinute)} - ${formatMinute(slot.endMinute)}`,
    }));

    return {
      companyName,
      companyEmail,
      companyPhone,
      companyAddress,
      templateData: {
        companyName,
        companyEmail,
        companyPhone,
        companyAddress,
        companyLogoUrl,
        customerName: invoice.booking.bookingName || invoice.user.name,
        customerEmail: invoice.user.email,
        customerPhone: invoice.booking.bookingPhone || invoice.user.phoneNumber || '-',
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: formatDateTime(invoice.invoiceDate, timeZone),
        invoiceCreatedAt: formatDateTime(invoice.invoiceDate, timeZone),
        invoiceStatus: humanize(status),
        bookingNumber: invoice.booking.bookingNumber,
        bookingStatus: humanize(invoice.booking.status),
        bookingCreatedAt: formatDateTime(invoice.booking.createdAt, timeZone),
        numberOfSlots: invoice.booking.numberOfSlot || slots.length,
        timeZone,
        slots,
        baseAmount: money(invoice.booking.baseAmount),
        packageAmount: money(invoice.booking.packageAmount),
        discount: money(invoice.booking.discountAmount ?? invoice.discount),
        subtotal: money(invoice.booking.subtotal ?? invoice.subtotal),
        total: money(invoice.totalAmount),
        paid: money(paidAmount),
        due: money(due),
        payments: invoice.payments.map((payment: any) => ({
          number: payment.paymentNumber,
          method: humanize(payment.method),
          status: humanize(payment.status),
          amount: money(payment.amount),
          paidAt: payment.paidAt ? formatDateTime(payment.paidAt, timeZone) : '-',
          payerMobile: payment.payerMobileNumber || '-',
        })),
        hasPayments: invoice.payments.length > 0,
        offers: (invoice.offerApplications ?? []).map((application: any) => ({
          name: application.offerName,
          code: application.offerCode || '-',
          benefitType: humanize(application.benefitType),
          benefitTypeRaw: application.benefitType,
          status: humanize(application.status),
          declaredBy: humanize(application.declaredBy),
          discountType: application.discountType ? humanize(application.discountType) : null,
          discountValue: application.discountValue != null ? money(application.discountValue) : null,
          discountAmount: money(application.discountAmount),
          redeemedAt: application.redeemedAt
            ? formatDateTime(application.redeemedAt, timeZone)
            : '-',
        })).concat(
          ((invoice.booking as any).offerRewards ?? []).map((reward: any) => ({
            name: reward.offer?.name ?? (reward.benefitType === 'FREE_BOOKING' ? 'Free Slot Reward' : 'Gift Reward'),
            code: '-',
            benefitType: humanize(reward.benefitType),
            benefitTypeRaw: reward.benefitType,
            status: humanize(reward.status),
            declaredBy: reward.offer?.declaredBy ? humanize(reward.offer.declaredBy) : '-',
            discountType: null,
            discountValue: null,
            discountAmount: '0.00',
            giftName: reward.giftName,
            giftQuantity: reward.giftQuantity,
            freeSlotQuantity: reward.benefitType === 'FREE_BOOKING' ? reward.quantity : null,
            redeemedAt:
              reward.claimedAt
                ? formatDateTime(reward.claimedAt, timeZone)
                : reward.earnedAt
                  ? formatDateTime(reward.earnedAt, timeZone)
                  : '-',
          })),
        ),
      },
      paidAmount,
      due,
      status,
      timeZone,
    };
  }

  async downloadInvoicePdf(user: IRequestUser, invoiceId: string): Promise<{ pdf: Buffer; invoiceNumber: string }> {
    const where: Record<string, unknown> = { id: invoiceId };

    if (user.role === UserRole.ADMIN) {
      where.booking = { bookingSlots: { some: { slot: { turf: { ownerId: user.userId } } } } };
    } else if (user.role === UserRole.MANAGER) {
      where.booking = {
        bookingSlots: {
          some: {
            slot: {
              turf: {
                managers: {
                  some: {
                    managerId: user.userId,
                    permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
                  },
                },
              },
            },
          },
        },
      };
    } else if (user.role === UserRole.USER) {
      where.booking = { userId: user.userId };
    }

    const invoice = await prisma.invoice.findFirst({
      where,
      include: {
        user: { select: { name: true, email: true, phoneNumber: true } },
        booking: {
          include: {
            bookingSlots: {
              include: {
                slot: {
                  include: {
                    turf: {
                      select: {
                        name: true,
                        timezone: true,
                        ownerId: true,
                        owner: {
                          select: {
                            ownerProfile: {
                              select: {
                                companyName: true,
                                businessLogo: true,
                                bussinessEmail: true,
                                contactNumber: true,
                                address: true,
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
              orderBy: [{ slot: { slotDate: 'asc' } }, { slot: { startMinute: 'asc' } }],
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'asc' },
          include: { receivedBy: { select: { name: true } } },
        },
        offerApplications: true,
      },
    });

    if (!invoice) throw new AppError(httpStatus.NOT_FOUND, 'Invoice not found');
    if (!invoice.booking) throw new AppError(httpStatus.BAD_REQUEST, 'Invoice has no associated booking');
    if (invoice.booking.status !== BookingStatus.CONFIRMED) {
      throw new AppError(
        httpStatus.FORBIDDEN,
        'Invoice can be downloaded only after the booking is confirmed',
      );
    }

    const { templateData } = this.buildInvoiceTemplateData(invoice);
    const html = await renderBookingInvoiceHtml(templateData);
    const pdf = await generateBookingInvoicePdfFromHtml(html);
    return { pdf, invoiceNumber: invoice.invoiceNumber };
  }

  async generatePaymentReceiptPdf(
    user: IRequestUser,
    paymentId: string,
    format: 'A4' | 'A5' | '80mm' | '58mm' | '76mm' = 'A4',
  ): Promise<Buffer> {
    const payment = await prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: {
          include: {
            booking: {
              include: {
                bookingSlots: {
                  include: {
                    slot: {
                      include: {
                        turf: {
                          select: {
                            name: true,
                            timezone: true,
                            ownerId: true,
                            owner: {
                              select: {
                                ownerProfile: {
                                  select: {
                                    companyName: true,
                                    bussinessEmail: true,
                                    contactNumber: true,
                                    address: true,
                                  },
                                },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                  orderBy: [{ slot: { slotDate: 'asc' } }, { slot: { startMinute: 'asc' } }],
                },
              },
            },
            user: { select: { name: true, email: true, phoneNumber: true } },
          },
        },
        receivedBy: { select: { name: true, email: true } },
      },
    });

    if (!payment) throw new AppError(httpStatus.NOT_FOUND, 'Payment not found');
    if (!payment.invoice) throw new AppError(httpStatus.BAD_REQUEST, 'Payment has no associated invoice');
    if (!payment.invoice.booking) throw new AppError(httpStatus.BAD_REQUEST, 'Invoice has no associated booking');

    const booking = payment.invoice.booking;
    const primarySlot = booking.bookingSlots[0]?.slot ?? null;
    const ownerProfile = primarySlot?.turf.owner?.ownerProfile;
    const timeZone = primarySlot?.turf.timezone || 'Asia/Dhaka';

    if (user.role === UserRole.ADMIN) {
      if (primarySlot?.turf.ownerId !== user.userId) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
      }
    } else if (user.role === UserRole.MANAGER) {
      const hasPermission = await prisma.turfManager.findFirst({
        where: {
          turfId: primarySlot?.turfId,
          managerId: user.userId,
          permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
        },
      });
      if (!hasPermission) throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
    } else if (user.role === UserRole.USER) {
      if (booking.userId !== user.userId) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed');
      }
    }

    const templateData = {
      companyName: ownerProfile?.companyName ?? '',
      companyEmail: ownerProfile?.bussinessEmail ?? '',
      companyPhone: ownerProfile?.contactNumber ?? '',
      companyAddress: ownerProfile?.address ?? '',
      timeZone,
      customerName: payment.invoice.user.name,
      customerEmail: payment.invoice.user.email,
      customerPhone: payment.invoice.user.phoneNumber ?? '-',
      receiptNumber: payment.paymentNumber,
      invoiceNumber: payment.invoice.invoiceNumber,
      receiptDate: formatDateTime(payment.createdAt ?? new Date(), timeZone),
      paymentStatus: humanize(payment.status),
      bookingNumber: booking.bookingNumber,
      bookingStatus: humanize(booking.status),
      bookingCreatedAt: formatDateTime(booking.createdAt, timeZone),
      numberOfSlots: booking.numberOfSlot || booking.bookingSlots.length,
      slots: booking.bookingSlots.map(({ slot }) => ({
        turfName: slot.turf.name,
        date: formatCalendarDate(slot.slotDate),
        time: `${formatMinute(slot.startMinute)} - ${formatMinute(slot.endMinute)}`,
      })),
      totalAmount: money(payment.invoice.totalAmount),
      paidAmount: money(payment.amount),
      method: humanize(payment.method),
      type: humanize(payment.type),
      reference: payment.reference ?? null,
      receivedByName: payment.receivedBy?.name ?? '-',
      paidAt: payment.paidAt ? formatDateTime(payment.paidAt, timeZone) : '-',
      payerMobileNumber: payment.payerMobileNumber ?? null,
      note: payment.note ?? null,
    };

    const isThermal = format !== 'A4' && format !== 'A5';
    const html = isThermal
      ? await renderPaymentReceiptThermalHtml({ ...templateData, jsBarcodeScript: getJsBarcodeScript() })
      : await renderPaymentReceiptHtml({ ...templateData, pageSize: format });
    return generateBookingInvoicePdfFromHtml(html, format);
  }

  async createInvoice(
    tx: Prisma.TransactionClient,
    data: {
      bookingId?: string;
      subscriptionLogId?: string;
      userId: string;
      invoiceFor: InvoiceFor;
      subtotal: Prisma.Decimal | number;
      discount?: Prisma.Decimal | number;
      totalAmount: Prisma.Decimal | number;
      gatewayCharge?: Prisma.Decimal | number;
      gatewayChargeConfigId?: string | null;
      chargeMode?: ChargeMode | null;
      chargeValue?: Prisma.Decimal | number;
      paidAmount?: Prisma.Decimal | number;
      totalPaid?: Prisma.Decimal | number;
      status?: InvoiceStatus;
      isFullPaid?: boolean;
    },
  ) {
    const bookingSlot = data.bookingId
      ? await tx.bookingSlot.findFirst({
          where: { bookingId: data.bookingId },
          select: { slot: { select: { turfId: true } } },
        })
      : null;

    return tx.invoice.create({
      data: {
        ...data,
        invoiceNumber: await nextDocumentNumber(tx, 'INV', bookingSlot?.slot.turfId),
        discount: data.discount ?? new Prisma.Decimal(0),
        gatewayCharge: data.gatewayCharge ?? new Prisma.Decimal(0),
        paidAmount: data.paidAmount ?? new Prisma.Decimal(0),
        totalPaid: data.totalPaid ?? new Prisma.Decimal(0),
        status: data.status ?? InvoiceStatus.UNPAID,
        isFullPaid: data.isFullPaid ?? false,
      },
    });
  }

  async recalculateInvoice(tx: Prisma.TransactionClient, invoiceId: string): Promise<InvoiceTotals> {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: { payments: true },
    });

    if (!invoice) {
      throw new AppError(httpStatus.NOT_FOUND, 'Invoice not found');
    }

    const successfulPayments = filterSuccessfulPayments(invoice.payments);
    const totals = computeInvoiceTotals(successfulPayments, invoice.totalAmount);

    await tx.invoice.update({
      where: { id: invoiceId },
      data: {
        paidAmount: totals.paidAmount,
        totalPaid: totals.totalPaid,
        status: totals.status,
        isFullPaid: totals.isFullPaid,
      },
    });

    return totals;
  }

  async getInvoiceWithPayments(tx: Prisma.TransactionClient, invoiceId: string) {
    return tx.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        payments: true,
        offerApplications: { include: { offer: true } },
      },
    });
  }

  async byBooking(user: IRequestUser, bookingId: string) {
    const where: Record<string, unknown> = { bookingId };

    if (user.role === UserRole.ADMIN) {
      where.booking = { bookingSlots: { some: { slot: { turf: { ownerId: user.userId } } } } };
    } else if (user.role === UserRole.MANAGER) {
      where.booking = {
        bookingSlots: {
          some: {
            slot: {
              turf: {
                managers: {
                  some: {
                    managerId: user.userId,
                    permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
                  },
                },
              },
            },
          },
        },
      };
    } else if (user.role === UserRole.USER) {
      where.booking = { userId: user.userId };
    }

    const invoice = await prisma.invoice.findFirst({
      where,
      include: {
        booking: {
          include: {
            bookingSlots: {
              include: {
                slot: {
                  include: {
                    turf: {
                      select: {
                        id: true,
                        name: true,
                        address: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        payments: true,
        offerApplications: true,
      },
    });

    if (!invoice) throw new AppError(httpStatus.NOT_FOUND, 'Invoice not found');

    const successfulPayments = filterSuccessfulPayments(invoice.payments);
    const totals = computeInvoiceTotals(successfulPayments, invoice.totalAmount);

    const primarySlot = invoice.booking?.bookingSlots[0]?.slot ?? null;

    return {
      ...invoice,
      booking: invoice.booking
        ? {
          ...invoice.booking,
          slot: primarySlot,
          slots: invoice.booking.bookingSlots.map((bs) => bs.slot),
        }
        : invoice.booking,
      paidAmount: totals.paidAmount,
      remainingAmount: Number(invoice.totalAmount) - Number(totals.paidAmount),
      status: totals.status,
      payments: successfulPayments,
    };
  }

  async list(
    user: IRequestUser,
    page = 1,
    limit = 10,
    filters?: {
      status?: string;
      paymentStatus?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      sortBy?: string;
      sortOrder?: string;
    },
  ): Promise<PaginatedInvoiceListDto> {
    const allowedSortFields = ['invoiceDate', 'totalAmount', 'paidAmount', 'createdAt'] as const;
    const sortBy =
      filters?.sortBy && allowedSortFields.includes(filters.sortBy as any)
        ? filters.sortBy
        : 'invoiceDate';
    const sortOrder = filters?.sortOrder === 'asc' ? 'asc' : 'desc';

    const where: Prisma.InvoiceWhereInput = { invoiceFor: InvoiceFor.U };

    if (user.role === UserRole.ADMIN) {
      where.booking = { bookingSlots: { some: { slot: { turf: { ownerId: user.userId } } } } };
    } else if (user.role === UserRole.MANAGER) {
      where.booking = {
        bookingSlots: {
          some: {
            slot: {
              turf: {
                managers: {
                  some: {
                    managerId: user.userId,
                    permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
                  },
                },
              },
            },
          },
        },
      };
    } else if (user.role === UserRole.USER) {
      where.booking = { userId: user.userId };
    }

    if (filters?.status) {
      const statusValue = filters.status as InvoiceStatus;
      if (Object.values(InvoiceStatus).includes(statusValue)) {
        where.status = statusValue;
      }
    }

    if (filters?.paymentStatus && filters.paymentStatus !== 'ALL') {
      const ps = filters.paymentStatus as PaymentStatus;
      const invoiceLevel = [InvoiceStatus.UNPAID, InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID];
      if (invoiceLevel.some((s) => s === ps)) {
        where.status = ps as unknown as InvoiceStatus;
      } else if (Object.values(PaymentStatus).includes(ps)) {
        where.payments = { some: { status: ps } };
      }
    }

    if (filters?.startDate || filters?.endDate) {
      where.invoiceDate = {};
      if (filters.startDate) {
        const start = new Date(filters.startDate);
        start.setHours(0, 0, 0, 0);
        (where.invoiceDate as Prisma.DateTimeFilter).gte = start;
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        end.setHours(23, 59, 59, 999);
        (where.invoiceDate as Prisma.DateTimeFilter).lte = end;
      }
    }

    if (filters?.search) {
      const searchTerm = filters.search.trim();
      where.OR = [
        { invoiceNumber: { contains: searchTerm, mode: 'insensitive' } },
        { booking: { bookingNumber: { contains: searchTerm, mode: 'insensitive' } } },
        {
          booking: {
            bookingSlots: {
              some: { slot: { turf: { name: { contains: searchTerm, mode: 'insensitive' } } } },
            },
          },
        },
        { booking: { user: { name: { contains: searchTerm, mode: 'insensitive' } } } },
        { booking: { user: { email: { contains: searchTerm, mode: 'insensitive' } } } },
      ];
    }

    const skip = (page - 1) * limit;
    const [data, total] = await prisma.$transaction([
      prisma.invoice.findMany({
        where,
        select: {
          id: true,
          invoiceNumber: true,
          invoiceDate: true,
          invoiceFor: true,
          status: true,
          subtotal: true,
          discount: true,
          totalAmount: true,
          paidAmount: true,
          gatewayCharge: true,
          isFullPaid: true,
          booking: {
            select: {
              id: true,
              bookingNumber: true,
              status: true,
              user: { select: { id: true, name: true, email: true, phoneNumber: true } },
              bookingSlots: {
                select: {
                  slot: {
                    select: {
                      id: true,
                      slotDate: true,
                      startMinute: true,
                      endMinute: true,
                      turf: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
          payments: {
            select: {
              id: true,
              paymentNumber: true,
              amount: true,
              gatewayCharge: true,
              method: true,
              type: true,
              status: true,
              paidAt: true,
              reference: true,
              note: true,
              payerMobileNumber: true,
              providerTransactionId: true,
              paymentIntentId: true,
              checkoutSessionId: true,
              createdAt: true,
              receivedBy: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      prisma.invoice.count({ where }),
    ]);

    const toPaymentDto = (p: any): InvoiceListPaymentDto => ({
      id: p.id,
      paymentNumber: p.paymentNumber,
      amount: p.amount.toString(),
      gatewayCharge: p.gatewayCharge?.toString() ?? null,
      method: p.method,
      type: p.type,
      status: p.status,
      paidAt: p.paidAt,
      reference: p.reference,
      note: p.note,
      payerMobileNumber: p.payerMobileNumber,
      providerTransactionId: p.providerTransactionId,
      paymentIntentId: p.paymentIntentId,
      checkoutSessionId: p.checkoutSessionId,
      receivedBy: p.receivedBy,
      createdAt: p.createdAt,
    });

    const toBookingDto = (booking: any): InvoiceListBookingDto | null => {
      if (!booking) return null;
      const slots: InvoiceListBookingSlotDto[] = booking.bookingSlots.map((bs: any) => ({
        id: bs.slot.id,
        slotDate: bs.slot.slotDate,
        startMinute: bs.slot.startMinute,
        endMinute: bs.slot.endMinute,
        turf: { id: bs.slot.turf.id, name: bs.slot.turf.name },
      }));
      return {
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        slot: slots[0] ?? null,
        slots,
        user: booking.user
          ? {
            id: booking.user.id,
            name: booking.user.name,
            email: booking.user.email,
            phoneNumber: booking.user.phoneNumber ?? null,
          }
          : null,
      };
    };

    return {
      data: data.map((invoice) => {
        const successfulPayments = filterSuccessfulPayments(invoice.payments);
        const totals = computeInvoiceTotals(successfulPayments, invoice.totalAmount);
        const remainingAmount = Number(invoice.totalAmount) - Number(totals.paidAmount);

        return {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          invoiceDate: invoice.invoiceDate,
          invoiceFor: invoice.invoiceFor,
          status: totals.status,
          subtotal: invoice.subtotal.toString(),
          discount: invoice.discount.toString(),
          totalAmount: invoice.totalAmount.toString(),
          gatewayCharge: invoice.gatewayCharge?.toString() ?? null,
          paidAmount: totals.paidAmount.toString(),
          isFullPaid: totals.isFullPaid,
          remainingAmount,
          booking: toBookingDto(invoice.booking),
          payments: invoice.payments.map(toPaymentDto),
        };
      }),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
