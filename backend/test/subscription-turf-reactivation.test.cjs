const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

process.env.API_PREFIX = 'api/v1';
process.env.FRONTEND_URL = 'https://frontend.example.test';
process.env.SSLCOMMERZ_STORE_ID = 'test-store';
process.env.SSLCOMMERZ_STORE_PASSWORD = 'test-password';
process.env.SSLCOMMERZ_CALLBACK_BASE_URL = 'https://api.example.test/api/v1';

const prisma = {
  payment: { findUnique() {} },
  subscriptionPlan: { findUnique() {} },
  $transaction() {},
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };

const { Prisma } = require('../dist/generated/prisma/client');
const { SubscriptionPaymentService } = require('../dist/app/modules/payment/subscription-payment.service');
const { activateDueSubscription } = require('../dist/app/modules/subscription/scheduled-subscription');
const { SubscriptionService } = require('../dist/app/modules/subscription/subscription.service');
const { TurfService } = require('../dist/app/modules/turf/turf.service');

test('confirmed renewal reactivates only that owner’s inactive turfs, once', async (t) => {
  const payment = {
    id: 'payment', invoiceId: 'invoice', amount: new Prisma.Decimal(100),
    totalPayableAmount: new Prisma.Decimal(100), reference: 'sslcommerz:plan',
    invoice: { userId: 'owner', subscriptionLogId: 'log' }, status: 'PROCESSING',
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({ name: 'Plan' }));
  const turfUpdates = [];
  let subscription = { id: 'sub', userId: 'owner', status: 'EXPIRED', endDate: new Date('2020-01-01') };
  let invoiceTotal = payment.amount;
  const tx = {
    $queryRaw: async () => [],
    payment: {
      updateMany: async () => {
        if (payment.status === 'PAID') return { count: 0 };
        payment.status = 'PAID';
        return { count: 1 };
      },
      findUniqueOrThrow: async () => payment,
    },
    invoice: { update: async () => {} },
    subscription: {
      findUniqueOrThrow: async () => subscription,
      update: async () => {},
    },
    subscriptionLog: {
      findUniqueOrThrow: async () => ({ id: 'log', subscriptionId: 'sub', period: 'MONTHLY' }),
      findFirst: async () => null,
      count: async () => 1,
      update: async () => {},
    },
    turf: { updateMany: async (args) => { turfUpdates.push(args); } },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  const service = new SubscriptionPaymentService({
    getInvoiceWithPayments: async () => ({
      id: 'invoice', userId: 'owner', subscriptionLogId: 'log', totalAmount: invoiceTotal,
      isFullPaid: false, payments: [payment], offerApplications: [],
    }),
    sendSubscriptionInvoiceEmail: async () => {},
  }, { awardSubscriptionGiftReward: async () => null });
  t.mock.method(service, 'storeTransaction', async () => {});
  const validation = {
    tran_id: 'transaction', amount: '100.00', currency: 'BDT', currency_type: 'BDT',
    currency_amount: '100.00', value_a: 'invoice', value_b: 'owner', risk_level: 0,
  };
  t.mock.method(service, 'validatePayment', async () => validation);
  validation.risk_level = 1;
  await assert.rejects(service.settleSubscriptionPayment('val', 'transaction'), { statusCode: 409 });
  assert.equal(turfUpdates.length, 0);
  validation.risk_level = 0;
  await service.settleSubscriptionPayment('val', 'transaction');
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.deepEqual(turfUpdates, [{
    where: { ownerId: 'owner', status: 'INACTIVE' }, data: { status: 'ACTIVE' },
  }]);
  payment.status = 'PROCESSING';
  subscription = { id: 'sub', userId: 'owner', status: 'ACTIVE', endDate: new Date('2100-01-01') };
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.equal(turfUpdates.length, 2);
  assert.deepEqual(turfUpdates[1], turfUpdates[0]);
  payment.status = 'PROCESSING';
  invoiceTotal = new Prisma.Decimal(200);
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.equal(turfUpdates.length, 2);
});

test('a free offer activating an existing subscription restores its owner’s turfs', async (t) => {
  const turfUpdates = [];
  const resolved = {
    offerId: 'offer', eligibilityType: 'FIRST_SUBSCRIPTION',
    benefit: { benefitType: 'FREE_SUBSCRIPTION', freeSubscriptionMonths: 2 },
  };
  const tx = {
    $queryRaw: async () => [],
    payment: { findUnique: async () => null },
    subscription: {
      findUnique: async () => ({ id: 'sub' }),
      update: async () => ({ id: 'sub' }),
    },
    subscriptionLog: {
      count: async () => 0,
      create: async () => ({ id: 'log' }),
    },
    turf: { updateMany: async (args) => turfUpdates.push(args) },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  const service = new SubscriptionPaymentService({
    createInvoice: async () => ({ id: 'invoice' }),
    sendSubscriptionInvoiceEmail: async () => {},
  }, {
    resolveSubscriptionOffer: async () => resolved,
    assertOfferCapacity: async () => {},
    consumeOfferUsage: async () => {},
    createInvoiceSnapshot: async () => {},
    awardSubscriptionGiftReward: async () => null,
  });
  await service.activateFreeSubscriptionOffer({ userId: 'owner' }, 'plan', 'MONTHLY', 'FREE');
  assert.deepEqual(turfUpdates, [{
    where: { ownerId: 'owner', status: 'INACTIVE' }, data: { status: 'ACTIVE' },
  }]);
});

test('scheduled activation restores turfs only when the paid period is current', async (t) => {
  const current = { id: 'sub', startDate: new Date('2020-01-01'), endDate: new Date('2100-01-01') };
  const turfUpdates = [];
  const tx = {
    $queryRaw: async () => [],
    subscription: {
      findUnique: async () => current,
      findUniqueOrThrow: async () => current,
      updateMany: async () => ({ count: 1 }),
    },
    subscriptionLog: { findFirst: async () => ({
      id: 'log', subscriptionId: 'sub', purchasedPlanId: 'plan',
      startDate: new Date('2020-01-02'), endDate: new Date('2020-02-01'),
      invoice: { payments: [{ reference: 'sslcommerz:plan' }] },
    }) },
    turf: { updateMany: async (args) => turfUpdates.push(args) },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  await activateDueSubscription('owner');
  assert.deepEqual(turfUpdates, [{
    where: { ownerId: 'owner', status: 'INACTIVE' }, data: { status: 'ACTIVE' },
  }]);
  current.endDate = new Date('2020-02-01');
  await activateDueSubscription('owner');
  assert.equal(turfUpdates.length, 1);
});

test('expiry update checks the end date again before expiring a renewed subscription', async (t) => {
  let updateWhere;
  const tx = {
    subscription: {
      findMany: async () => [{
        id: 'sub', status: 'ACTIVE', startDate: new Date('2020-01-01'),
        endDate: new Date('2020-02-01'), subscriptionLogs: [],
      }],
      updateMany: async ({ where }) => { updateWhere = where; return { count: 0 }; },
    },
    subscriptionLog: { create: async () => assert.fail('must not log a renewed subscription as expired') },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  assert.deepEqual(await new SubscriptionService().expireEndedSubscriptions('Asia/Dhaka'), { count: 0 });
  assert.ok(updateWhere.endDate.lt instanceof Date);
});

test('deactivation rechecks subscription under its lock before touching turfs', async (t) => {
  prisma.subscription = { findMany: async () => [{ id: 'renewed' }, { id: 'expired' }] };
  t.after(() => { delete prisma.subscription; });
  const turfUpdates = [];
  const locked = [];
  let subscriptionId;
  const tx = {
    $queryRaw: async (_query, id) => { subscriptionId = id; locked.push(id); },
    subscription: { findUnique: async () => subscriptionId === 'renewed'
      ? { userId: 'renewed-owner', status: 'ACTIVE', endDate: new Date('2100-01-01') }
      : { userId: 'expired-owner', status: 'EXPIRED', endDate: new Date('2020-01-01') } },
    turf: { updateMany: async (args) => { turfUpdates.push(args); return { count: 2 }; } },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  assert.deepEqual(await new TurfService().deactivateTurfsForInactiveSubscriptions('Asia/Dhaka'), { count: 2 });
  assert.deepEqual(locked, ['renewed', 'expired']);
  assert.deepEqual(turfUpdates, [{
    where: { ownerId: 'expired-owner', status: 'ACTIVE' }, data: { status: 'INACTIVE' },
  }]);
});
