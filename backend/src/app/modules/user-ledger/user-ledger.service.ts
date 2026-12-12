import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PaymentStatus, InvoiceFor, RefundStatus, UserRole, ManagerPermission, InvoiceStatus, TurfStatus, BookingStatus, OfferBenefitType } from '../../../generated/prisma/enums';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { isDateToday, startOfDayInTimezone, getCalendarDate, getStartOfDayInTimezone } from '../../utils/dateTimeUtils';
import { IRequestUser } from '../../interfaces/requestUser.interface';

export interface LedgerTransaction {
  id: string;
  date: Date;
  transactionType: 'Sales' | 'Collection' | 'Refund' | 'Adjustment' | 'Opening' | 'Discount' | 'Free';
  particular: string;
  turfName: string;
  transactionNo: string;
  dr: Prisma.Decimal;
  cr: Prisma.Decimal;
  balance: Prisma.Decimal;
  drCr: 'Dr' | 'Cr' | '-';
  type: 'invoice' | 'payment' | 'refund' | 'adjustment';
  referenceId: string;
  timezone: string;
}

type InvoiceInfo = Map<
  string,
  { timezone: string; turfName: string | null; planName: string | null; bookingNumber: string }
>;

export interface InvoiceGroup {
  invoice: LedgerTransaction;
  discount?: LedgerTransaction | null;
  payments: LedgerTransaction[];
  refunds: LedgerTransaction[];
}

export interface UserLedgerReport {
  user: {
    id: string;
    name: string;
    email: string | null;
    phoneNumber: string | null;
  };
  transactions: LedgerTransaction[];
  summary: {
    totalDr: Prisma.Decimal;
    totalCr: Prisma.Decimal;
    openingBalance: Prisma.Decimal;
    closingBalance: Prisma.Decimal;
  };
}

@Injectable()
export class UserLedgerService {
  async getUserLedger(
    adminUser: IRequestUser,
    targetUserId: string,
    options?: {
      startDate?: Date | string;
      endDate?: Date | string;
      page?: number;
      limit?: number;
      includeAllTransactions?: boolean;
    },
  ): Promise<UserLedgerReport> {
    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId, isDeleted: false },
      select: { id: true, name: true, email: true, phoneNumber: true },
    });

    if (!targetUser) {
      throw new AppError(404, 'User not found');
    }

    const {
      startDate,
      endDate,
      page = 1,
      limit = 50,
      includeAllTransactions = false,
    } = options ?? {};

    const startDateKey = getCalendarDate(startDate);
    const endDateKey = getCalendarDate(endDate);
    const invoiceDateFilter: Prisma.DateTimeFilter = {};
    if (endDateKey) {
      const lastPossibleUtcDay = new Date(`${endDateKey}T23:59:59.999Z`);
      lastPossibleUtcDay.setUTCDate(lastPossibleUtcDay.getUTCDate() + 2);
      invoiceDateFilter.lte = lastPossibleUtcDay;
    }

    const accessCheck =
      adminUser.role === UserRole.ADMIN
        ? this.checkAdminAccessToUser(adminUser.userId, targetUserId)
        : adminUser.role === UserRole.MANAGER
          ? this.checkManagerAccessToUser(adminUser.userId, targetUserId)
          : Promise.resolve(true);
    const [hasAccess, invoiceGroups] = await Promise.all([
      accessCheck,
      this.getInvoiceGroups(targetUserId, invoiceDateFilter),
    ]);
    if (!hasAccess) {
      throw new AppError(403, 'Access denied to this user\'s ledger');
    }

    const allTransactions = invoiceGroups.flatMap((group: InvoiceGroup) => [
      group.invoice,
      ...(group.discount ? [group.discount] : []),
      ...group.payments,
      ...group.refunds,
    ]).sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id));

    const transactionsBeforeStart = startDateKey
      ? allTransactions.filter((tx) => !isDateToday(startDateKey, tx.date, tx.timezone) && tx.date < getStartOfDayInTimezone(startDateKey, tx.timezone))
      : [];
    const reportTransactions = allTransactions.filter(
      (tx) =>
        (!startDateKey || isDateToday(startDateKey, tx.date, tx.timezone) || tx.date >= getStartOfDayInTimezone(startDateKey, tx.timezone)) &&
        (!endDateKey || isDateToday(endDateKey, tx.date, tx.timezone) || tx.date < getStartOfDayInTimezone(endDateKey, tx.timezone)),
    );
    const openingBalance = transactionsBeforeStart.reduce(
      (balance, tx) => balance.add(tx.cr).minus(tx.dr),
      new Prisma.Decimal(0),
    );

    // Display transactions chronologically, with each row showing its resulting balance.
    let runningBalance = openingBalance;
    const transactionsWithBalance: LedgerTransaction[] = reportTransactions.map((tx: LedgerTransaction) => {
      runningBalance = runningBalance.add(tx.cr).minus(tx.dr);
      const drCr: 'Dr' | 'Cr' | '-' = runningBalance.gt(0) ? 'Cr' : runningBalance.lt(0) ? 'Dr' : '-';
      return {
        ...tx,
        balance: runningBalance,
        drCr,
      };
    });
    const skip = (page - 1) * limit;
    const paginatedTransactions = includeAllTransactions
      ? transactionsWithBalance
      : transactionsWithBalance.slice(skip, skip + limit);

    const totalDr = reportTransactions.reduce(
      (sum: Prisma.Decimal, tx: LedgerTransaction) => sum.add(tx.dr),
      new Prisma.Decimal(0),
    );
    const totalCr = reportTransactions.reduce(
      (sum: Prisma.Decimal, tx: LedgerTransaction) => sum.add(tx.cr),
      new Prisma.Decimal(0),
    );

    const closingBalance = openingBalance.add(totalCr).minus(totalDr);
    const firstReportTransaction = reportTransactions[0];
    const openingTimezone =
      firstReportTransaction?.timezone ??
      transactionsBeforeStart[transactionsBeforeStart.length - 1]?.timezone ??
      allTransactions[0]?.timezone ??
      'Asia/Dhaka';
    const openingDateKey = startDateKey ??
      (firstReportTransaction
        ? startOfDayInTimezone(firstReportTransaction.date, openingTimezone).toISOString().slice(0, 10)
        : undefined);

    return {
      user: targetUser,
      transactions: [
        {
          id: 'opening-balance',
          date: openingDateKey ? getStartOfDayInTimezone(openingDateKey, openingTimezone)
            : allTransactions[0]?.date ?? new Date(),
          transactionType: 'Opening',
          particular: 'Opening Balance',
          turfName: '',
          transactionNo: '',
          dr: new Prisma.Decimal(0),
          cr: new Prisma.Decimal(0),
          balance: openingBalance,
          drCr: openingBalance.gt(0) ? 'Cr' : openingBalance.lt(0) ? 'Dr' : '-',
          type: 'adjustment' as const,
          referenceId: '',
          timezone: openingTimezone,
        },
        ...paginatedTransactions,
      ],
      summary: {
        totalDr,
        totalCr,
        openingBalance,
        closingBalance,
      },
    };
  }

  private async checkAdminAccessToUser(adminId: string, targetUserId: string): Promise<boolean> {
    const invoices = await prisma.invoice.findFirst({
      where: {
        userId: targetUserId,
        invoiceFor: InvoiceFor.U,
        booking: {
          bookingSlots: {
            some: {
              slot: {
                turf: { ownerId: adminId },
              },
            },
          },
        },
      },
      select: { id: true },
    });

    if (invoices) return true;

    const subInvoices = await prisma.invoice.findFirst({
      where: {
        userId: targetUserId,
        invoiceFor: InvoiceFor.O,
        subscriptionLog: {
          subscription: {
            userId: targetUserId,
          },
        },
      },
      select: { id: true },
    });

    return !!subInvoices;
  }

  private async checkManagerAccessToUser(managerId: string, targetUserId: string): Promise<boolean> {
    const managedTurfIds = await prisma.turfManager.findMany({
      where: {
        managerId,
        permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
      },
      select: { turfId: true },
    });

    const turfIds = managedTurfIds.map((m) => m.turfId);

    if (turfIds.length === 0) {
      return false;
    }

    const invoices = await prisma.invoice.findFirst({
      where: {
        userId: targetUserId,
        invoiceFor: InvoiceFor.U,
        booking: {
          bookingSlots: {
            some: {
              slot: {
                turfId: { in: turfIds },
              },
            },
          },
        },
      },
      select: { id: true },
    });

    return !!invoices;
  }

  private async getInvoiceGroups(
    userId: string,
    dateFilter: Prisma.DateTimeFilter,
  ): Promise<InvoiceGroup[]> {
    const [bookingInvoices, subscriptionInvoices] = await Promise.all([
      this.getBookingInvoicesWithDetails(userId, dateFilter),
      this.getSubscriptionInvoicesWithDetails(userId, dateFilter),
    ]);

    const allInvoices = [...bookingInvoices, ...subscriptionInvoices].sort(
      (a, b) => a.invoiceDate.getTime() - b.invoiceDate.getTime(),
    );

    const invoiceIds = allInvoices.map((inv) => inv.id);

    const invoiceInfo: InvoiceInfo = new Map(
      allInvoices.map((inv: any) => {
        const turf = inv.booking?.bookingSlots?.[0]?.slot?.turf;
        return [
          inv.id,
          {
            timezone: turf?.timezone ?? 'Asia/Dhaka',
            turfName: turf?.name ?? null,
            planName: inv.subscriptionLog?.subscription?.plan?.name ?? null,
            bookingNumber: inv.booking?.bookingNumber ?? 'N/A',
          },
        ];
      }),
    );

    const [bookingPayments, subscriptionPayments, refunds] = await Promise.all([
      this.getPaymentsByInvoiceIds(invoiceIds, invoiceInfo),
      this.getSubscriptionPaymentsByInvoiceIds(invoiceIds, invoiceInfo),
      this.getRefundsByInvoiceIds(invoiceIds, invoiceInfo),
    ]);

    const paymentsByInvoice = new Map<string, LedgerTransaction[]>();
    [...bookingPayments, ...subscriptionPayments].forEach((payment) => {
      const invoiceId = payment.referenceId;
      if (!paymentsByInvoice.has(invoiceId)) {
        paymentsByInvoice.set(invoiceId, []);
      }
      paymentsByInvoice.get(invoiceId)!.push(payment);
    });

    const refundsByInvoice = new Map<string, LedgerTransaction[]>();
    refunds.forEach((refund) => {
      const invoiceId = refund.referenceId;
      if (!refundsByInvoice.has(invoiceId)) {
        refundsByInvoice.set(invoiceId, []);
      }
      refundsByInvoice.get(invoiceId)!.push(refund);
    });

    return allInvoices.map((inv) => {
      const invoice = this.mapInvoiceToTransaction(inv);
      let discount: LedgerTransaction | null = null;
      if (inv.invoiceFor === InvoiceFor.U && Number(inv.discount ?? 0) > 0) {
        const bookingInvoice = inv as any;
        const turf = bookingInvoice.booking?.bookingSlots?.[0]?.slot?.turf;
        const offer = bookingInvoice.offerApplications?.[0];
        const benefitLabel = offer?.benefitType === OfferBenefitType.DISCOUNT ? 'Discount' : 'Free';
        discount = {
          id: `inv-${inv.id}-discount`,
          date: inv.invoiceDate,
          transactionType: benefitLabel,
          particular: 'System Administrator offer',
          turfName: turf?.name ?? invoice.turfName,
          transactionNo: '—',
          dr: new Prisma.Decimal(0),
          cr: inv.discount,
          balance: new Prisma.Decimal(0),
          drCr: '-' as const,
          type: 'invoice' as const,
          referenceId: inv.id,
          timezone: invoice.timezone,
        };
      }
      return {
        invoice,
        discount,
        payments: paymentsByInvoice.get(inv.id) ?? [],
        refunds: refundsByInvoice.get(inv.id) ?? [],
      };
    });
  }

  private async getBookingInvoicesWithDetails(
    userId: string,
    dateFilter: Prisma.DateTimeFilter,
  ) {
    const where: Prisma.InvoiceWhereInput = {
      userId,
      invoiceFor: InvoiceFor.U,
      status: { in: [InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.UNPAID] },
    };

    if (Object.keys(dateFilter).length > 0) {
      where.invoiceDate = dateFilter;
    }

    return prisma.invoice.findMany({
      where,
      include: {
        booking: {
          select: {
            bookingNumber: true,
            bookingSlots: {
              take: 1,
              select: {
                slot: {
                  select: {
                    turf: { select: { id: true, name: true, timezone: true } },
                  },
                },
              },
            },
          },
        },
        offerApplications: {
          select: { offerName: true, offerCode: true, benefitType: true, discountAmount: true, status: true },
        },
      },
      orderBy: [{ invoiceDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private async getSubscriptionInvoicesWithDetails(
    userId: string,
    dateFilter: Prisma.DateTimeFilter,
  ) {
    const where: Prisma.InvoiceWhereInput = {
      userId,
      invoiceFor: InvoiceFor.O,
      status: { in: [InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.UNPAID] },
    };

    if (Object.keys(dateFilter).length > 0) {
      where.invoiceDate = dateFilter;
    }

    return prisma.invoice.findMany({
      where,
      include: {
        subscriptionLog: {
          include: {
            subscription: {
              include: {
                plan: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: [{ invoiceDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  private mapInvoiceToTransaction(invoice: any): LedgerTransaction {
    const isBooking = invoice.invoiceFor === InvoiceFor.U;
    const turf = invoice.booking?.bookingSlots?.[0]?.slot?.turf;
    const timezone = turf?.timezone ?? 'Asia/Dhaka';
    const turfName = turf?.name ?? 'Unknown Turf';
    const date = invoice.invoiceDate;

    if (isBooking) {
      const hasDiscount = Number(invoice.discount ?? 0) > 0;
      return {
        id: `inv-${invoice.id}`,
        date,
        transactionType: 'Sales',
        particular: 'Booking',
        turfName,
        transactionNo: invoice.invoiceNumber,
        dr: hasDiscount ? invoice.subtotal : invoice.totalAmount,
        cr: new Prisma.Decimal(0),
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'invoice' as const,
        referenceId: invoice.id,
        timezone,
      };
    } else {
      const planName = invoice.subscriptionLog?.subscription?.plan?.name ?? 'Subscription';
      return {
        id: `inv-${invoice.id}`,
        date,
        transactionType: 'Sales',
        particular: 'Subscription',
        turfName: planName,
        transactionNo: invoice.invoiceNumber,
        dr: invoice.totalAmount,
        cr: new Prisma.Decimal(0),
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'invoice' as const,
        referenceId: invoice.id,
        timezone: 'Asia/Dhaka',
      };
    }
  }

  private async getPaymentsByInvoiceIds(
    invoiceIds: string[],
    invoiceInfo: InvoiceInfo,
  ): Promise<LedgerTransaction[]> {
    if (invoiceIds.length === 0) return [];

    const payments = await prisma.payment.findMany({
      where: {
        invoiceId: { in: invoiceIds },
        invoice: { invoiceFor: InvoiceFor.U },
        status: { in: [PaymentStatus.PAID, PaymentStatus.SUCCEEDED] },
      },
      orderBy: [{ paidAt: 'asc' }, { createdAt: 'asc' }],
    });

    return payments.map((payment) => {
      const timezone = invoiceInfo.get(payment.invoiceId)?.timezone ?? 'Asia/Dhaka';
      const date = payment.paidAt ?? payment.createdAt;

      const methodLabel = payment.method === 'CASH' ? 'Cash' :
        payment.method === 'BKASH' ? 'bKash' :
        payment.method === 'NAGAD' ? 'Nagad' :
        payment.method === 'ROKET' ? 'Rocket' : payment.method;
      const typeLabel = payment.type === 'ADVANCE' ? 'Advance' :
        payment.type === 'REMAINING' ? 'Partial' :
        payment.type === 'FULL' ? 'Full' : payment.type;
      const particular = `${typeLabel} Payment (${methodLabel})`;

      return {
        id: payment.id,
        date,
        transactionType: 'Collection',
        particular,
        turfName: invoiceInfo.get(payment.invoiceId)?.turfName ?? 'Unknown Turf',
        transactionNo: payment.paymentNumber,
        dr: new Prisma.Decimal(0),
        cr: payment.amount,
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'payment' as const,
        referenceId: payment.invoiceId,
        timezone,
      };
    });
  }

  private async getSubscriptionPaymentsByInvoiceIds(
    invoiceIds: string[],
    invoiceInfo: InvoiceInfo,
  ): Promise<LedgerTransaction[]> {
    if (invoiceIds.length === 0) return [];

    const payments = await prisma.payment.findMany({
      where: {
        invoiceId: { in: invoiceIds },
        invoice: { invoiceFor: InvoiceFor.O },
        status: { in: [PaymentStatus.PAID, PaymentStatus.SUCCEEDED] },
      },
      orderBy: [{ paidAt: 'asc' }, { createdAt: 'asc' }],
    });

    return payments.map((payment) => {
      const date = payment.paidAt ?? payment.createdAt;

      const methodLabel = payment.method === 'CASH' ? 'Cash' :
        payment.method === 'BKASH' ? 'bKash' :
        payment.method === 'NAGAD' ? 'Nagad' :
        payment.method === 'ROKET' ? 'Rocket' : payment.method;
      const typeLabel = payment.type === 'ADVANCE' ? 'Advance' :
        payment.type === 'REMAINING' ? 'Partial' :
        payment.type === 'FULL' ? 'Full' : payment.type;
      const particular = `${typeLabel} Payment (${methodLabel})`;

      return {
        id: payment.id,
        date,
        transactionType: 'Collection',
        particular,
        turfName: invoiceInfo.get(payment.invoiceId)?.planName ?? 'Subscription',
        transactionNo: payment.paymentNumber,
        dr: new Prisma.Decimal(0),
        cr: payment.amount,
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'payment' as const,
        referenceId: payment.invoiceId,
        timezone: 'Asia/Dhaka',
      };
    });
  }

  private async getRefundsByInvoiceIds(
    invoiceIds: string[],
    invoiceInfo: InvoiceInfo,
  ): Promise<LedgerTransaction[]> {
    if (invoiceIds.length === 0) return [];

    const refunds = await prisma.refund.findMany({
      where: {
        payment: {
          invoiceId: { in: invoiceIds },
        },
        status: RefundStatus.PROCESSED,
      },
      include: { payment: { select: { invoiceId: true } } },
      orderBy: [{ processedAt: 'asc' }, { createdAt: 'asc' }],
    });

    return refunds.map((refund) => {
      const info = invoiceInfo.get(refund.payment?.invoiceId ?? '');
      const timezone = info?.timezone ?? 'Asia/Dhaka';
      const turfName = info?.turfName ?? info?.planName ?? 'Unknown Turf';
      const date = refund.processedAt ?? refund.createdAt;

      const particular = 'Refund';
      const transactionNo = `REF-${refund.id.slice(0, 8).toUpperCase()}`;

      return {
        id: refund.id,
        date,
        transactionType: 'Refund',
        particular,
        turfName,
        transactionNo,
        dr: refund.amount,
        cr: new Prisma.Decimal(0),
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'refund' as const,
        referenceId: refund.payment?.invoiceId ?? '',
        timezone,
      };
    });
  }

  async getUserDropdownForLedger(
    adminUser: IRequestUser,
    search?: string,
  ): Promise<{ id: string; label: string }[]> {
    const searchTerm = search?.trim();
    if (searchTerm && searchTerm.length < 2) {
      throw new AppError(400, 'Search term must be at least 2 characters');
    }

    let bookingAccessWhere: Prisma.BookingWhereInput;

    if (adminUser.role === UserRole.ADMIN) {
      bookingAccessWhere = {
        status: { not: BookingStatus.CANCELLED },
        bookingSlots: {
          some: {
            slot: {
              turf: {
                ownerId: adminUser.userId,
                status: TurfStatus.ACTIVE,
              },
            },
          },
        },
      };
    } else if (adminUser.role === UserRole.MANAGER) {
      const managedTurfs = await prisma.turfManager.findMany({
        where: {
          managerId: adminUser.userId,
          permissions: { some: { permission: ManagerPermission.SHOW_LEDGER } },
        },
        select: { turfId: true },
      });
      const turfIds = managedTurfs.map((m) => m.turfId);
      if (turfIds.length === 0) {
        return [];
      }

      bookingAccessWhere = {
        status: { not: BookingStatus.CANCELLED },
        bookingSlots: {
          some: {
            slot: {
              turfId: { in: turfIds },
            },
          },
        },
      };
    } else {
      return [];
    }

    const users = await prisma.user.findMany({
      where: {
        isDeleted: false,
        role: UserRole.USER,
        bookings: { some: bookingAccessWhere },
        ...(searchTerm
          ? {
              OR: [
                { name: { contains: searchTerm, mode: 'insensitive' } },
                { phoneNumber: { contains: searchTerm } },
                { bookings: { some: { bookingPhone: { contains: searchTerm } } } },
                { bookings: { some: { bookingName: { contains: searchTerm } } } },
                { email: { contains: searchTerm, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: { id: true, name: true, email: true, phoneNumber: true },
      orderBy: { name: 'asc' },
      take: 25,
    });

    return users.map((u) => ({
      id: u.id,
      label: `${u.name} (${[u.email, u.phoneNumber].filter(Boolean).join(', ') || 'No contact'})`,
    }));
  }
}