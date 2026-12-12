const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  booking: { findMany() {}, groupBy() {} },
  payment: { findMany() {} },
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: prisma,
};

const { ReportingService } = require('../dist/app/modules/reporting/reporting.service');
const { BookingStatus, ManagerPermission, PaymentStatus, UserRole } = require('../dist/generated/prisma/enums');

test('manager analytics scopes every booking and payment query to booking-permitted turfs', async (t) => {
  const bookingQueries = [];
  let paymentQuery;
  t.mock.method(prisma.booking, 'findMany', async (query) => {
    bookingQueries.push(query);
    return [];
  });
  t.mock.method(prisma.booking, 'groupBy', async (query) => {
    bookingQueries.push(query);
    return [];
  });
  t.mock.method(prisma.payment, 'findMany', async (query) => {
    paymentQuery = query;
    return [];
  });

  await new ReportingService().managerAnalytics({ userId: 'manager-1', role: UserRole.MANAGER });

  for (const where of [...bookingQueries.map((query) => query.where), paymentQuery.where.invoice.booking]) {
    assert.deepEqual(where.bookingSlots.some.slot.turf.managers.some, {
      managerId: 'manager-1',
      permissions: { some: { permission: ManagerPermission.BOOKING_MANAGE } },
    });
  }
});

test('collections use payment dates and include refunded successful payments before refunds', async (t) => {
  const now = new Date();
  const earlier = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  let paymentQuery;
  t.mock.method(prisma.booking, 'findMany', async (query) =>
    query.select ? [{ createdAt: earlier }, { createdAt: now }] : [],
  );
  t.mock.method(prisma.booking, 'groupBy', async () => [
    { status: BookingStatus.CONFIRMED, _count: { _all: 2 } },
    { status: BookingStatus.CANCELLED, _count: { _all: 1 } },
  ]);
  t.mock.method(prisma.payment, 'findMany', async (query) => {
    paymentQuery = query;
    return [{ paidAt: earlier, amount: 125 }, { paidAt: now, amount: 75 }];
  });

  const result = await new ReportingService().platformAnalytics();
  assert.deepEqual(result.bookings.slice(-2), [1, 1]);
  assert.deepEqual(result.revenue.slice(-2), [125, 75]);
  assert.deepEqual(result.bookingStatus, { confirmed: 2, prebooked: 0, cancelled: 1 });
  assert.ok(paymentQuery.where.paidAt.gte instanceof Date);
  assert.deepEqual(paymentQuery.where.status.in, [
    PaymentStatus.PAID,
    PaymentStatus.SUCCEEDED,
    PaymentStatus.PARTIALLY_REFUNDED,
    PaymentStatus.REFUNDED,
  ]);
});

test('user analytics counts only the current user’s bookings', async (t) => {
  const queries = [];
  t.mock.method(prisma.booking, 'findMany', async (query) => {
    queries.push(query);
    return [{ createdAt: new Date() }];
  });
  t.mock.method(prisma.booking, 'groupBy', async (query) => {
    queries.push(query);
    return [{ status: BookingStatus.PREBOOKED, _count: { _all: 1 } }];
  });
  t.mock.method(prisma.payment, 'findMany', () => {
    throw new Error('User booking analytics must not fetch payments');
  });

  const result = await new ReportingService().userAnalytics({ userId: 'user-1', role: UserRole.USER });
  assert.ok(queries.every((query) => query.where.userId === 'user-1'));
  assert.equal(result.bookings.at(-1), 1);
  assert.equal(result.bookingStatus.prebooked, 1);
});
