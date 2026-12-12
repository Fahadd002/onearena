import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PaymentStatus, InvoiceFor, UserRole, InvoiceStatus, OfferBenefitType, OfferDiscountType, ChargeMode } from '../../../generated/prisma/enums';
import AppError from '../../../config/errorHelpers/AppError';
import prisma from '../../../shared/prisma';
import { isDateToday, startOfDayInTimezone, getCalendarDate, getStartOfDayInTimezone } from '../../utils/dateTimeUtils';
import { IRequestUser } from '../../interfaces/requestUser.interface';

export interface LedgerTransaction {
  id: string;
  date: Date;
  transactionType: 'Sales' | 'Collection' | 'Adjustment' | 'Opening' | 'Discount' | 'Gateway';
  particular: string;
  companyName: string;
  transactionNo: string;
  dr: Prisma.Decimal;
  cr: Prisma.Decimal;
  balance: Prisma.Decimal;
  drCr: 'Dr' | 'Cr' | '-';
  type: 'invoice' | 'payment' | 'adjustment';
  referenceId: string;
  timezone: string;
}

type InvoiceInfo = Map<string, { timezone: string; companyName: string | null; planName: string | null }>;

export interface InvoiceGroup {
  invoice: LedgerTransaction;
  offers: LedgerTransaction[];
  gatewayCharge?: LedgerTransaction | null;
  payments: LedgerTransaction[];
}

export interface AdminLedgerReport {
  user: {
    id: string;
    name: string;
    email: string | null;
    phoneNumber: string | null;
    companyName: string | null;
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
export class SuperAdminLedgerService {
  async getAdminLedger(
    superAdminUser: IRequestUser,
    targetUserId: string,
    options?: {
      startDate?: Date | string;
      endDate?: Date | string;
      page?: number;
      limit?: number;
      includeAllTransactions?: boolean;
    },
  ): Promise<AdminLedgerReport> {
    if (superAdminUser.role !== UserRole.SUPER_ADMIN) {
      throw new AppError(403, 'Only super admins can view this ledger');
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId, isDeleted: false, role: UserRole.ADMIN },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        ownerProfile: { select: { companyName: true } },
      },
    });

    if (!targetUser) {
      throw new AppError(404, 'Admin not found');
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

    const invoiceGroups = await this.getInvoiceGroups(targetUserId, invoiceDateFilter);

    const allTransactions = invoiceGroups
      .flatMap((group: InvoiceGroup) => [
        group.invoice,
        ...group.offers,
        ...(group.gatewayCharge ? [group.gatewayCharge] : []),
        ...group.payments,
      ])
      .sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id));

    const transactionsBeforeStart = startDateKey
      ? allTransactions.filter(
          (tx) =>
            !isDateToday(startDateKey, tx.date, tx.timezone) &&
            tx.date < getStartOfDayInTimezone(startDateKey, tx.timezone),
        )
      : [];
    const reportTransactions = allTransactions.filter(
      (tx) =>
        (!startDateKey ||
          isDateToday(startDateKey, tx.date, tx.timezone) ||
          tx.date >= getStartOfDayInTimezone(startDateKey, tx.timezone)) &&
        (!endDateKey ||
          isDateToday(endDateKey, tx.date, tx.timezone) ||
          tx.date < getStartOfDayInTimezone(endDateKey, tx.timezone)),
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
    const openingDateKey =
      startDateKey ??
      (firstReportTransaction
        ? startOfDayInTimezone(firstReportTransaction.date, openingTimezone).toISOString().slice(0, 10)
        : undefined);

    return {
      user: {
        id: targetUser.id,
        name: targetUser.name,
        email: targetUser.email,
        phoneNumber: targetUser.phoneNumber,
        companyName: targetUser.ownerProfile?.companyName ?? null,
      },
      transactions: [
        {
          id: 'opening-balance',
          date: openingDateKey
            ? getStartOfDayInTimezone(openingDateKey, openingTimezone)
            : allTransactions[0]?.date ?? new Date(),
          transactionType: 'Opening',
          particular: 'Opening Balance',
          companyName: '',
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

  private async getInvoiceGroups(
    userId: string,
    dateFilter: Prisma.DateTimeFilter,
  ): Promise<InvoiceGroup[]> {
    const where: Prisma.InvoiceWhereInput = {
      userId,
      invoiceFor: InvoiceFor.O,
      status: { in: [InvoiceStatus.PAID, InvoiceStatus.PARTIALLY_PAID, InvoiceStatus.UNPAID] },
    };

    if (Object.keys(dateFilter).length > 0) {
      where.invoiceDate = dateFilter;
    }

    const invoices = await prisma.invoice.findMany({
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
        offerApplications: {
          select: {
            id: true,
            benefitType: true,
            discountType: true,
            discountValue: true,
            discountAmount: true,
            offer: { select: { freeSubscriptionMonths: true } },
          },
        },
      },
      orderBy: [{ invoiceDate: 'asc' }, { createdAt: 'asc' }],
    });

    const invoiceIds = invoices.map((inv) => inv.id);

    const invoiceInfo: InvoiceInfo = new Map(
      invoices.map((inv) => [
        inv.id,
        {
          timezone: 'Asia/Dhaka',
          companyName: null,
          planName: inv.subscriptionLog?.subscription?.plan?.name ?? null,
        },
      ]),
    );

    const payments = await this.getPaymentsByInvoiceIds(invoiceIds, invoiceInfo);

    const paymentsByInvoice = new Map<string, LedgerTransaction[]>();
    payments.forEach((payment) => {
      const invoiceId = payment.referenceId;
      if (!paymentsByInvoice.has(invoiceId)) {
        paymentsByInvoice.set(invoiceId, []);
      }
      paymentsByInvoice.get(invoiceId)!.push(payment);
    });

    return invoices.map((inv) => {
      const invoice = this.mapInvoiceToTransaction(inv);

      // One Offer row per applied subscription coupon (DISCOUNT / FREE_SUBSCRIPTION).
      // The Cr amount is the money discount; free-duration offers carry a ৳0 Cr but still
      // appear so the ledger shows the benefit (e.g. "Offer (Free 3 months)").
      const offers: LedgerTransaction[] = (inv.offerApplications ?? [])
        .filter(
          (application) =>
            application.benefitType === OfferBenefitType.DISCOUNT ||
            application.benefitType === OfferBenefitType.FREE_SUBSCRIPTION,
        )
        .map((application) => ({
          id: `inv-${inv.id}-offer-${application.id}`,
          date: inv.invoiceDate,
          transactionType: 'Discount',
          particular: this.formatOfferLabel(application),
          companyName: invoice.companyName,
          transactionNo: '—',
          dr: new Prisma.Decimal(0),
          cr: new Prisma.Decimal(application.discountAmount ?? 0),
          balance: new Prisma.Decimal(0),
          drCr: '-' as const,
          type: 'invoice' as const,
          referenceId: inv.id,
          timezone: invoice.timezone,
        }));

      let gatewayCharge: LedgerTransaction | null = null;
      if (Number(inv.gatewayCharge ?? 0) > 0) {
        const chargeLabel =
          inv.chargeMode === ChargeMode.P && Number(inv.chargeValue ?? 0) > 0
            ? `Gateway Charge (${Number(inv.chargeValue)}%)`
            : 'Gateway Charge';
        gatewayCharge = {
          id: `inv-${inv.id}-gateway`,
          date: inv.invoiceDate,
          transactionType: 'Gateway',
          particular: chargeLabel,
          companyName: invoice.companyName,
          transactionNo: '—',
          dr: inv.gatewayCharge,
          cr: new Prisma.Decimal(0),
          balance: new Prisma.Decimal(0),
          drCr: '-' as const,
          type: 'invoice' as const,
          referenceId: inv.id,
          timezone: invoice.timezone,
        };
      }
      return {
        invoice,
        offers,
        gatewayCharge,
        payments: paymentsByInvoice.get(inv.id) ?? [],
      };
    });
  }

  // Build a human label for an applied subscription offer, e.g. "Offer (10%)",
  // "Offer (৳100)", "Offer (Free 3 months)".
  private formatOfferLabel(application: {
    benefitType: OfferBenefitType;
    discountType: OfferDiscountType | null;
    discountValue: Prisma.Decimal | null;
    offer: { freeSubscriptionMonths: number | null } | null;
  }): string {
    if (application.benefitType === OfferBenefitType.FREE_SUBSCRIPTION) {
      const months = application.offer?.freeSubscriptionMonths ?? 0;
      return months > 0 ? `Offer (Free ${months} month${months > 1 ? 's' : ''})` : 'Offer (Free subscription)';
    }
    if (application.discountType === OfferDiscountType.PERCENTAGE && application.discountValue != null) {
      return `Offer (${Number(application.discountValue)}%)`;
    }
    if (application.discountValue != null) {
      return `Offer (৳${Number(application.discountValue).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;
    }
    return 'Offer';
  }

  private mapInvoiceToTransaction(invoice: any): LedgerTransaction {
    const planName = invoice.subscriptionLog?.subscription?.plan?.name ?? 'Subscription';
    return {
      id: `inv-${invoice.id}`,
      date: invoice.invoiceDate,
      transactionType: 'Sales',
      particular: 'Subscription',
      companyName: planName,
      transactionNo: invoice.invoiceNumber,
      dr: invoice.subtotal,
      cr: new Prisma.Decimal(0),
      balance: new Prisma.Decimal(0),
      drCr: '-' as const,
      type: 'invoice' as const,
      referenceId: invoice.id,
      timezone: 'Asia/Dhaka',
    };
  }

  private async getPaymentsByInvoiceIds(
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

      const methodLabel =
        payment.method === 'CASH'
          ? 'Cash'
          : payment.method === 'BKASH'
            ? 'bKash'
            : payment.method === 'NAGAD'
              ? 'Nagad'
              : payment.method === 'ROKET'
                ? 'Rocket'
                : payment.method;
      const typeLabel =
        payment.type === 'ADVANCE' ? 'Advance' : payment.type === 'REMAINING' ? 'Partial' : payment.type === 'FULL' ? 'Full' : payment.type;
      const particular = `${typeLabel} Payment (${methodLabel})`;

      return {
        id: payment.id,
        date,
        transactionType: 'Collection',
        particular,
        companyName: invoiceInfo.get(payment.invoiceId)?.planName ?? 'Subscription',
        transactionNo: payment.paymentNumber,
        dr: new Prisma.Decimal(0),
        cr: payment.totalPayableAmount.gt(0) ? payment.totalPayableAmount : payment.amount,
        balance: new Prisma.Decimal(0),
        drCr: '-' as const,
        type: 'payment' as const,
        referenceId: payment.invoiceId,
        timezone: 'Asia/Dhaka',
      };
    });
  }

  async getAdminDropdownForLedger(
    superAdminUser: IRequestUser,
    search?: string,
  ): Promise<{ id: string; label: string }[]> {
    if (superAdminUser.role !== UserRole.SUPER_ADMIN) {
      throw new AppError(403, 'Only super admins can view this ledger');
    }

    const searchTerm = search?.trim();
    if (searchTerm && searchTerm.length < 2) {
      throw new AppError(400, 'Search term must be at least 2 characters');
    }

    const users = await prisma.user.findMany({
      where: {
        isDeleted: false,
        role: UserRole.ADMIN,
        ...(searchTerm
          ? {
              OR: [
                { name: { contains: searchTerm, mode: 'insensitive' } },
                { email: { contains: searchTerm, mode: 'insensitive' } },
                { phoneNumber: { contains: searchTerm } },
                { ownerProfile: { companyName: { contains: searchTerm, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phoneNumber: true,
        ownerProfile: { select: { companyName: true } },
      },
      orderBy: { name: 'asc' },
      take: 25,
    });

    return users.map((u) => {
      const companyName = u.ownerProfile?.companyName?.trim();
      const label = companyName
        ? `${companyName} (${[u.name, u.email, u.phoneNumber].filter(Boolean).join(', ') || 'No contact'})`
        : `${u.name} (${[u.email, u.phoneNumber].filter(Boolean).join(', ') || 'No contact'})`;
      return { id: u.id, label };
    });
  }
}