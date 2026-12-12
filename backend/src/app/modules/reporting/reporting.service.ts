import { Injectable } from '@nestjs/common';
import {
  BookingStatus,
  PaymentStatus,
  UserRole,
  ManagerPermission,
  TurfStatus,
  SubscriptionStatus,
} from '../../../generated/prisma/enums';
import prisma from '../../../shared/prisma';
import { IRequestUser } from '../../interfaces/requestUser.interface';

@Injectable()
export class ReportingService {
  async ownerOverview(user: IRequestUser) {
    const turfScope = { turf: { ownerId: user.userId } };
    const bookingScope = { bookingSlots: { some: { slot: { turf: { ownerId: user.userId } } } } };

    const [turfs, bookings, revenue, managers, reviews, packages, pendingRefunds] = await Promise.all([
      prisma.turf.count({
        where: { ownerId: user.userId },
      }),
      prisma.booking.count({
        where: bookingScope,
      }),
      prisma.invoice.aggregate({
        where: {
          booking: bookingScope,
          status: {
            in: [PaymentStatus.PARTIALLY_PAID, PaymentStatus.PAID],
          },
        },
        _sum: {
          totalAmount: true,
        },
      }),
      prisma.turfManager.count({
        where: turfScope,
      }),
      prisma.review.count({
        where: turfScope,
      }),
      prisma.package.count({
        where: turfScope,
      }),
      prisma.refund.count({
        where: {
          status: 'REQUESTED',
          booking: bookingScope,
        },
      }),
    ]);

    const grossRevenue = revenue._sum?.totalAmount?.toNumber() ?? 0;
    const netRevenue = grossRevenue;

    return {
      turfs,
      bookings,
      grossRevenue,
      netRevenue,
      managers,
      reviews,
      packages,
      pendingRefunds,
    };
  }

  async ownerAnalytics(user: IRequestUser) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const turfScope = { bookingSlots: { some: { slot: { turf: { ownerId: user.userId } } } } };

    const [bookings, payments, recentBookings, bookingStatusCounts] = await Promise.all([
      prisma.booking.findMany({
        where: { createdAt: { gte: start }, ...turfScope },
        select: { createdAt: true },
      }),
      prisma.payment.findMany({
        where: {
          paidAt: { gte: start },
          status: { in: [PaymentStatus.PAID, PaymentStatus.SUCCEEDED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] },
          invoice: { booking: turfScope },
        },
        select: { paidAt: true, amount: true },
      }),
      prisma.booking.findMany({
        where: turfScope,
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          user: { select: { name: true, email: true } },
          bookingSlots: {
            include: { slot: { include: { turf: { select: { name: true } } } } },
            take: 1,
          },
          invoice: { select: { totalAmount: true, status: true } },
        },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        where: turfScope,
        _count: { _all: true },
      }),
    ]);

    return this.buildMonthlyAnalytics(now, bookings, payments, recentBookings, bookingStatusCounts);
  }

  async managerAnalytics(user: IRequestUser) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const turfScope = {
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

    const [bookings, payments, recentBookings, bookingStatusCounts] = await Promise.all([
      prisma.booking.findMany({
        where: { createdAt: { gte: start }, ...turfScope },
        select: { createdAt: true },
      }),
      prisma.payment.findMany({
        where: {
          paidAt: { gte: start },
          status: { in: [PaymentStatus.PAID, PaymentStatus.SUCCEEDED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] },
          invoice: { booking: turfScope },
        },
        select: { paidAt: true, amount: true },
      }),
      prisma.booking.findMany({
        where: turfScope,
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          user: { select: { name: true, email: true } },
          bookingSlots: {
            include: { slot: { include: { turf: { select: { name: true } } } } },
            take: 1,
          },
          invoice: { select: { totalAmount: true, status: true } },
        },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        where: turfScope,
        _count: { _all: true },
      }),
    ]);

    return this.buildMonthlyAnalytics(now, bookings, payments, recentBookings, bookingStatusCounts);
  }

  private buildMonthlyAnalytics(
    now: Date,
    bookings: { createdAt: Date }[],
    payments: { paidAt: Date | null; amount: { toString(): string } | number }[],
    recentBookings: any[],
    bookingStatusCounts: { status: BookingStatus; _count: { _all: number } }[],
  ) {
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1);
      return {
        label: date.toLocaleString('en-US', { month: 'short' }),
        year: date.getFullYear(),
        month: date.getMonth(),
      };
    });

    const bookingsSeries = months.map(
      ({ year, month }) =>
        bookings.filter((booking) => {
          const createdAt = new Date(booking.createdAt);
          return createdAt.getFullYear() === year && createdAt.getMonth() === month;
        }).length,
    );

    const revenueSeries = months.map(({ year, month }) =>
      payments
        .filter((payment) => {
          if (!payment.paidAt) return false;
          return payment.paidAt.getFullYear() === year && payment.paidAt.getMonth() === month;
        })
        .reduce((sum, payment) => sum + Number(payment.amount ?? 0), 0),
    );

    const statusMap = bookingStatusCounts.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {});

    return {
      months: months.map((month) => month.label),
      bookings: bookingsSeries,
      revenue: revenueSeries,
      bookingStatus: {
        confirmed: statusMap[BookingStatus.CONFIRMED] ?? 0,
        prebooked: statusMap[BookingStatus.PREBOOKED] ?? 0,
        cancelled: statusMap[BookingStatus.CANCELLED] ?? 0,
      },
      recentBookings: recentBookings.map((booking) => ({
        id: booking.id,
        bookingNumber: booking.bookingNumber,
        customerName: booking.bookingName || booking.user?.name || '-',
        turfName: booking.bookingSlots[0]?.slot?.turf?.name || '-',
        amount: Number(booking.invoice?.totalAmount ?? 0),
        status: booking.status,
        createdAt: booking.createdAt,
      })),
    };
  }

  async platformAnalytics() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);

    const [bookings, payments, recentBookings, bookingStatusCounts] = await Promise.all([
      prisma.booking.findMany({
        where: { createdAt: { gte: start } },
        select: { createdAt: true },
      }),
      prisma.payment.findMany({
        where: {
          paidAt: { gte: start },
          status: { in: [PaymentStatus.PAID, PaymentStatus.SUCCEEDED, PaymentStatus.PARTIALLY_REFUNDED, PaymentStatus.REFUNDED] },
        },
        select: { paidAt: true, amount: true },
      }),
      prisma.booking.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        include: {
          user: { select: { name: true, email: true } },
          bookingSlots: {
            include: { slot: { include: { turf: { select: { name: true } } } } },
            take: 1,
          },
          invoice: { select: { totalAmount: true, status: true } },
        },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    return this.buildMonthlyAnalytics(now, bookings, payments, recentBookings, bookingStatusCounts);
  }

  async platformOverview() {
    const [
      users,
      owners,
      managers,
      turfs,
      activeTurfs,
      inactiveTurfs,
      bookings,
      pendingOwners,
      revenue,
      pendingPayments,
      reviews,
      categories,
      facilities,
      collected,
      activeSubscriptions,
      inactiveSubscriptions,
      freeTrialSubscriptions,
      expiredSubscriptions,
      cancelledSubscriptions,
      expiringSubscriptions,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: UserRole.ADMIN } }),
      prisma.user.count({ where: { role: UserRole.MANAGER } }),
      prisma.turf.count(),
      prisma.turf.count({ where: { status: TurfStatus.ACTIVE } }),
      prisma.turf.count({ where: { status: TurfStatus.INACTIVE } }),
      prisma.booking.count(),
      prisma.ownerProfile.count({
        where: {
          verificationStatus: 'PENDING',
        },
      }),
      prisma.invoice.aggregate({
        where: { payments: { some: { status: PaymentStatus.UNPAID } } },
        _sum: {
          totalAmount: true,
        },
      }),
      prisma.invoice.count({
        where: { payments: { some: { status: PaymentStatus.UNPAID } } },
      }),
      prisma.review.count(),
      prisma.turfCategory.count(),
      prisma.facility.count(),
      prisma.payment.aggregate({
        where: {
          status: {
            in: [
              PaymentStatus.PAID,
              PaymentStatus.SUCCEEDED,
              PaymentStatus.PARTIALLY_REFUNDED,
              PaymentStatus.REFUNDED,
            ],
          },
        },
        _sum: { amount: true },
      }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.ACTIVE } }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.INACTIVE } }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.FREE_TRIAL } }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.EXPIRED } }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.CANCELLED } }),
      prisma.subscription.count({ where: { status: SubscriptionStatus.EXPIRING } }),
    ]);

    const totalRevenue = revenue._sum?.totalAmount?.toNumber() ?? 0;
    const collectedRevenue = collected._sum?.amount?.toNumber() ?? 0;

    return {
      users,
      owners,
      managers,
      turfs,
      activeTurfs,
      inactiveTurfs,
      bookings,
      pendingOwners,
      totalRevenue,
      pendingPayments,
      reviews,
      categories,
      facilities,
      collectedRevenue,
      activeSubscriptions,
      inactiveSubscriptions,
      freeTrialSubscriptions,
      expiredSubscriptions,
      cancelledSubscriptions,
      expiringSubscriptions,
    };
  }

  async userOverview(user: IRequestUser) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [upcoming, recent, totalBookings, confirmedBookings, nextUpcoming] = await Promise.all([
      prisma.booking.count({
        where: {
          userId: user.userId,
          bookingSlots: { some: { slot: { slotDate: { gte: today } } } },
          invoice: {
            status: {
              in: [PaymentStatus.PARTIALLY_PAID, PaymentStatus.PAID],
            },
          },
        },
      }),
      prisma.booking.findMany({
        where: { userId: user.userId },
        include: {
          bookingSlots: { include: { slot: { include: { turf: { select: { name: true } } } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.booking.count({
        where: { userId: user.userId },
      }),
      prisma.booking.count({
        where: { userId: user.userId, status: BookingStatus.CONFIRMED },
      }),
      prisma.booking.findMany({
        where: {
          userId: user.userId,
          status: { in: [BookingStatus.PREBOOKED, BookingStatus.CONFIRMED] },
          bookingSlots: { some: { slot: { slotDate: { gte: today } } } },
          invoice: {
            status: {
              in: [PaymentStatus.PARTIALLY_PAID, PaymentStatus.PAID],
            },
          },
        },
        include: {
          bookingSlots: {
            include: { slot: { include: { turf: { select: { name: true } } } } },
            where: { slot: { slotDate: { gte: today } } },
            orderBy: { slot: { slotDate: 'asc' } },
            take: 1,
          },
        },
        take: 20,
      }),
    ]);

    const ownerProfile = await prisma.ownerProfile.findUnique({
      where: { userId: user.userId },
      select: {
        verificationStatus: true,
      },
    });

    const nextUpcomingBooking = [...nextUpcoming]
      .map((booking) => ({
        ...booking,
        slot: booking.bookingSlots[0]?.slot ?? null,
      }))
      .filter((booking) => booking.slot?.slotDate)
      .sort((a, b) => {
        const dateDiff = new Date(a.slot.slotDate).getTime() - new Date(b.slot.slotDate).getTime();
        if (dateDiff !== 0) return dateDiff;
        return (a.slot.startMinute ?? 0) - (b.slot.startMinute ?? 0);
      })[0] ?? null;

    return {
      upcomingBookings: upcoming,
      totalBookings,
      confirmedBookings,
      nextUpcomingBooking,
      recentBookings: recent.map((booking) => ({
        ...booking,
        slot: booking.bookingSlots[0]?.slot ?? null,
        slots: booking.bookingSlots.map((bookingSlot) => bookingSlot.slot),
      })),
      ownerOnboarding: ownerProfile,
    };
  }

  async userAnalytics(user: IRequestUser) {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
    const where = { userId: user.userId };
    const [bookings, bookingStatusCounts] = await Promise.all([
      prisma.booking.findMany({
        where: { ...where, createdAt: { gte: start } },
        select: { createdAt: true },
      }),
      prisma.booking.groupBy({
        by: ['status'],
        where,
        _count: { _all: true },
      }),
    ]);

    return this.buildMonthlyAnalytics(now, bookings, [], [], bookingStatusCounts);
  }

  async managerOverview(user: IRequestUser) {
    const assignments = await prisma.turfManager.findMany({
      where: { managerId: user.userId },
      include: {
        permissions: true,
        turf: {
          select: { id: true, name: true },
        },
      },
    });

    const managedBookingScope = {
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

    const assignedTurfIds = assignments.map((assignment) => assignment.turfId);

    const [bookings, totalBookings, reviews] = await Promise.all([
      prisma.booking.count({
        where: {
          ...managedBookingScope,
          invoice: {
            status: {
              in: [PaymentStatus.PARTIALLY_PAID, PaymentStatus.PAID],
            },
          },
        },
      }),
      prisma.booking.count({
        where: managedBookingScope,
      }),
      assignedTurfIds.length
        ? prisma.review.count({ where: { turfId: { in: assignedTurfIds } } })
        : Promise.resolve(0),
    ]);

    return {
      assignedTurfs: assignments.map((assignment) => ({
        ...assignment.turf,
        permissions: assignment.permissions.map((item) => item.permission),
      })),
      activeBookings: bookings,
      totalBookings,
      reviews,
    };
  }
}
