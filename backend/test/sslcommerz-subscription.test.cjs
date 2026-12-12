const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
require('reflect-metadata');

process.env.API_PREFIX = 'api/v1';
process.env.FRONTEND_URL = 'https://frontend.example.test';
process.env.SSLCOMMERZ_STORE_ID = 'test-store';
process.env.SSLCOMMERZ_STORE_PASSWORD = 'test-password';
process.env.SSLCOMMERZ_CALLBACK_BASE_URL = 'https://api.example.test/api/v1';
process.env.SSLCOMMERZ_CONVENIENCE_FEE_PERCENTAGE = '5';

const prisma = {
  subscriptionPlan: { findUnique() {} },
  subscription: { findUnique() {} },
  subscriptionLog: { findFirst() {}, findMany() {}, count() {} },
  user: { findUnique() {} },
  payment: { create() {}, findFirst() {}, findMany() {}, findUnique() {}, updateMany() {} },
  sSLCommerzTransaction: { upsert() {}, async findUnique() { return null; } },
  numberingCounter: { upsert() {} },
  $transaction() {},
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };
const { Prisma } = require('../dist/generated/prisma/client');
const { FixedPeriod, PaymentStatus, SubscriptionStatus } = require('../dist/generated/prisma/enums');
const { SSLCommerzPaymentService } = require('../dist/app/modules/payment/sslcommerz-payment.service');
const { SSLCommerzError } = require('../dist/core/sslcommerz.client');
const { SSLCommerzPaymentController } = require('../dist/app/modules/payment/sslcommerz-payment.controller');
const { PaymentController } = require('../dist/app/modules/payment/payment.controller');
const { BookingPaymentService } = require('../dist/app/modules/payment/booking-payment.service');
const { activateDueSubscription, assertNoPendingSubscriptionPurchase } = require('../dist/app/modules/subscription/scheduled-subscription');

test('checkout snapshots the selected offer detail and rejects a missing detail', async (t) => {
  const amount = new Prisma.Decimal(1000);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', name: 'Premium', active: true,
    prices: [{ id: 'price', period: FixedPeriod.MONTHLY, price: amount, allowGatewayCharge: false }],
  }));
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  prisma.gatewayCharge = { findFirst: async () => null };
  t.after(() => { delete prisma.gatewayCharge; });

  let detail = { id: 'detail', discountType: 'FIXED', discountValue: new Prisma.Decimal(100), subscriptionPriceId: 'price' };
  let minimumFixedPeriod = null;
  const benefit = { benefitType: 'DISCOUNT', discountType: 'FIXED', discountValue: new Prisma.Decimal(100) };
  const tx = {
    $queryRaw: async () => [],
    subscription: { findUnique: async () => null, create: async () => ({ id: 'sub' }) },
    subscriptionLog: { create: async () => ({ id: 'log' }) },
    numberingCounter: prisma.numberingCounter,
    payment: { findUnique: async () => null, create: async ({ data }) => ({ id: 'payment', ...data }) },
    offer: { findUnique: async () => ({ id: 'offer', ...benefit, eligibilityType: 'FIRST_SUBSCRIPTION', minimumFixedPeriod, details: detail ? [detail] : [] }) },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  let snapshot;
  const offerService = {
    resolveSubscriptionOffer: async () => ({
      offerId: 'offer', detailId: 'detail', subtotal: amount, discount: new Prisma.Decimal(100), benefit,
      eligibilityType: 'FIRST_SUBSCRIPTION', minimumFixedPeriod: null,
    }),
    assertOfferCapacity: async () => {},
    createInvoiceSnapshot: async (_tx, data) => { snapshot = data; },
  };
  const service = new SSLCommerzPaymentService({
    createInvoice: async () => ({ id: 'invoice' }),
  }, offerService);
  t.mock.method(service.client, 'initiatePayment', async () => ({ GatewayPageURL: 'https://gateway.example.test' }));
  t.mock.method(service, 'storeTransaction', async () => {});

  await service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'owner-profile', 'SAVE');
  assert.equal(snapshot.benefit.discountType, 'FIXED');
  assert.equal(snapshot.benefit.subscriptionPriceId, 'price');
  assert.equal(snapshot.benefit.discountValue.toFixed(2), '100.00');
  assert.equal(snapshot.discountAmount.toFixed(2), '100.00');

  minimumFixedPeriod = 'YEARLY';
  await assert.rejects(
    service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'owner-profile', 'SAVE'),
    { statusCode: 409, message: 'Offer changed while processing payment' },
  );
  minimumFixedPeriod = null;
  detail.discountValue = new Prisma.Decimal(200);
  await assert.rejects(
    service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'owner-profile', 'SAVE'),
    { statusCode: 409, message: 'Offer changed while processing payment' },
  );
  detail = null;
  await assert.rejects(
    service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'owner-profile', 'SAVE'),
    { statusCode: 409, message: 'Offer changed while processing payment' },
  );
});

test('free subscription activation writes a paid zero invoice and redeemed offer atomically', async (t) => {
  let subscriptionData, logData, invoiceData, snapshot;
  const resolved = {
    offerId: 'offer', eligibilityType: 'FIRST_SUBSCRIPTION',
    benefit: { benefitType: 'FREE_SUBSCRIPTION', freeSubscriptionMonths: 2 },
  };
  const tx = {
    $queryRaw: async () => [],
    payment: { findUnique: async () => null },
    subscription: {
      findUnique: async () => null,
      create: async ({ data }) => { subscriptionData = data; return { id: 'sub' }; },
    },
    subscriptionLog: { create: async ({ data }) => { logData = data; return { id: 'log' }; } },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  const service = new SSLCommerzPaymentService({
    createInvoice: async (_tx, data) => { invoiceData = data; return { id: 'invoice' }; },
    sendSubscriptionInvoiceEmail: async () => {},
  }, {
    resolveSubscriptionOffer: async () => resolved,
    assertOfferCapacity: async () => {},
    consumeOfferUsage: async () => {},
    createInvoiceSnapshot: async (_tx, data) => { snapshot = data; },
  });
  await service.activateFreeSubscriptionOffer({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'FREE');
  assert.equal(subscriptionData.status, 'ACTIVE');
  assert.equal(logData.status, 'ACTIVE');
  assert.equal(invoiceData.totalAmount, 0);
  assert.equal(invoiceData.isFullPaid, true);
  assert.equal(snapshot.redeemed, true);
  assert.equal(snapshot.benefit.freeSubscriptionMonths, 2);
  assert.equal(subscriptionData.endDate.getUTCMonth(), (subscriptionData.startDate.getUTCMonth() + 2) % 12);
  resolved.eligibilityType = 'MINIMUM_MONTHS_SUBSCRIPTION';
  await assert.rejects(
    service.activateFreeSubscriptionOffer({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'FREE'),
    { statusCode: 400 },
  );
});

test('paid free-subscription offer extends the subscription after verified settlement', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2027-01-31T12:00:00Z') });
  const payment = {
    id: 'payment', invoiceId: 'invoice', amount: new Prisma.Decimal(1000),
    totalPayableAmount: new Prisma.Decimal(1000), reference: 'sslcommerz:plan',
    invoice: { userId: 'owner', subscriptionLogId: 'log' },
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({ name: 'Premium' }));
  let subscriptionData, logData, redeemed = 0;
  const application = { id: 'application', offerId: 'offer', benefitType: 'FREE_SUBSCRIPTION', freeSubscriptionMonths: 2 };
  const tx = {
    $queryRaw: async () => [],
    payment: { updateMany: async () => ({ count: 1 }) },
    invoice: { update: async () => {} },
    invoiceOffer: { update: async () => { redeemed++; } },
    subscription: {
      findUniqueOrThrow: async () => ({ id: 'sub', status: 'EXPIRED', endDate: new Date('2020-01-01') }),
      update: async ({ data }) => { subscriptionData = data; },
    },
    subscriptionLog: {
      findUniqueOrThrow: async () => ({ id: 'log', subscriptionId: 'sub', period: 'MONTHLY' }),
      update: async ({ data }) => { logData = data; },
    },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  const service = new SSLCommerzPaymentService({
    getInvoiceWithPayments: async () => ({
      id: 'invoice', userId: 'owner', subscriptionLogId: 'log', totalAmount: payment.amount, isFullPaid: false,
      payments: [{ ...payment, status: 'PAID' }], offerApplications: [application],
    }),
    sendSubscriptionInvoiceEmail: async () => {},
  }, { assertOfferCapacity: async () => {}, consumeOfferUsage: async () => {} });
  t.mock.method(service, 'validatePayment', async () => ({
    tran_id: 'transaction', amount: '1000.00', currency: 'BDT',
    currency_type: 'BDT', currency_amount: '1000.00',
    value_a: 'invoice', value_b: 'owner', risk_level: 0,
  }));
  t.mock.method(service, 'storeTransaction', async () => {});
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.equal(redeemed, 1);
  assert.equal(logData.startDate.toISOString(), '2027-01-31T00:00:00.000Z');
  assert.equal(logData.endDate.toISOString(), '2027-04-30T00:00:00.000Z');
  assert.equal(subscriptionData.endDate.getTime(), logData.endDate.getTime());
});

test('checkout uses the invoice amount, a short transaction ID, and server-configured callbacks', async (t) => {
  const amount = new Prisma.Decimal('1200.00');
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', name: 'Premium', active: true,
    prices: [{ period: FixedPeriod.MONTHLY, price: amount, allowGatewayCharge: true }],
  }));
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: ' Owner ', email: ' owner@example.test ', phoneNumber: ' 01712345678 ', address: null, ownerProfile: null,
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => null);
  let createdPayment;
  t.mock.method(prisma.payment, 'findUnique', async ({ where }) =>
    where.idempotencyKey ? null : createdPayment,
  );
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  const create = t.mock.method(prisma.payment, 'create', async ({ data }) =>
    (createdPayment = { id: 'payment', ...data }),
  );
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    subscription: { create: async () => ({ id: 'sub', startDate: new Date(), endDate: new Date() }) },
    subscriptionLog: { create: async () => ({ id: 'log' }) },
    numberingCounter: prisma.numberingCounter,
    payment: prisma.payment,
  }));
  let invoiceInput;
  const service = new SSLCommerzPaymentService({
    createInvoice: async (_tx, data) => {
      invoiceInput = data;
      return { id: 'invoice', totalAmount: amount };
    },
    sendSubscriptionInvoiceEmail: async () => {},
  });
  let request;
  t.mock.method(service.client, 'initiatePayment', async (data) => {
    request = data;
    return { GatewayPageURL: 'https://gateway.example.test/checkout' };
  });
  const result = await service.initiateSubscriptionCheckout(
    { userId: 'owner' }, 'plan', FixedPeriod.MONTHLY,
    { address: 'Example address', city: 'Dhaka', postcode: '1000' },
  );
  assert.equal(result.gatewayPageURL, 'https://gateway.example.test/checkout');
  assert.equal(create.mock.calls.length, 1);
  assert.equal(invoiceInput.paymentCharge.toFixed(2), '60.00');
  assert.equal(request.cus_name, 'Owner');
  assert.equal(request.cus_email, 'owner@example.test');
  assert.equal(request.cus_phone, '01712345678');
  assert.equal(request.product_amount, '1200.00');
  assert.equal(request.total_amount, '1260.00');
  assert.equal(request.convenience_fee, '60.00');
  assert.ok(request.tran_id.length <= 30);
  assert.equal(request.ipn_url, 'https://api.example.test/api/v1/sslcommerz/subscription/ipn');
  assert.equal(request.success_url, 'https://api.example.test/api/v1/sslcommerz/subscription/return/success');
  assert.equal(create.mock.calls[0].arguments[0].data.reference, 'sslcommerz:plan');
  assert.equal(create.mock.calls[0].arguments[0].data.providerTransactionId, request.tran_id);
});

test('checkout does not add a payment charge when disabled for the selected billing period', async (t) => {
  const amount = new Prisma.Decimal('1200.00');
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', name: 'Premium', active: true,
    prices: [{ period: FixedPeriod.YEARLY, price: amount, allowGatewayCharge: false }],
  }));
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'create', async ({ data }) => data);
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    subscription: { create: async () => ({ id: 'sub', startDate: new Date(), endDate: new Date() }) },
    subscriptionLog: { create: async () => ({ id: 'log' }) },
    numberingCounter: prisma.numberingCounter,
    payment: prisma.payment,
  }));
  let invoiceInput;
  const service = new SSLCommerzPaymentService({
    createInvoice: async (_tx, data) => {
      invoiceInput = data;
      return { id: 'invoice', totalAmount: amount };
    },
    sendSubscriptionInvoiceEmail: async () => {},
  });
  let request;
  t.mock.method(service.client, 'initiatePayment', async (data) => {
    request = data;
    return { GatewayPageURL: 'https://gateway.example.test/checkout' };
  });
  t.mock.method(service, 'storeTransaction', async () => {});
  await service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.YEARLY);
  assert.equal(invoiceInput.paymentCharge.toFixed(2), '0.00');
  assert.equal(request.total_amount, '1200.00');
  assert.equal(request.convenience_fee, '0.00');
});

test('settlement checks gateway details and applies a payment only once', async (t) => {
  const amount = new Prisma.Decimal('1200');
  const totalPayableAmount = new Prisma.Decimal('1230');
  const payment = {
    id: 'payment', invoiceId: 'invoice', amount, totalPayableAmount, reference: 'sslcommerz:plan',
    status: PaymentStatus.PROCESSING,
    invoice: { id: 'invoice', userId: 'owner', subscriptionLogId: 'log' },
  };
  const validation = {
    tran_id: 'transaction', amount: '1230.00', currency: 'BDT',
    currency_type: 'BDT', currency_amount: '1230.00',
    value_a: 'invoice', value_b: 'owner', risk_level: 0,
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  const invoiceUpdates = [];
  const subscriptionUpdates = [];
  const tx = {
    $queryRaw: async () => [],
    payment: {
      updateMany: async () => {
        if (payment.status === PaymentStatus.PAID) return { count: 0 };
        payment.status = PaymentStatus.PAID;
        return { count: 1 };
      },
      findUniqueOrThrow: async () => payment,
    },
    invoice: { update: async (args) => invoiceUpdates.push(args) },
    subscriptionLog: {
      findUniqueOrThrow: async () => ({ id: 'log', subscriptionId: 'sub', period: FixedPeriod.QUARTERLY }),
      update: async () => {},
    },
    subscription: {
      findUniqueOrThrow: async () => ({ id: 'sub', status: SubscriptionStatus.EXPIRED, endDate: new Date('2020-01-01') }),
      update: async (args) => subscriptionUpdates.push(args),
    },
  };
  t.mock.method(prisma, '$transaction', async (fn) => fn(tx));
  const service = new SSLCommerzPaymentService({
    getInvoiceWithPayments: async () => ({
      id: 'invoice', subscriptionLogId: 'log', totalAmount: amount,
      isFullPaid: false, payments: [payment],
    }),
  }, {});
  t.mock.method(service, 'validatePayment', async () => validation);

  validation.amount = '1229.99';
  await assert.rejects(service.settleSubscriptionPayment('val', 'transaction'), { statusCode: 400 });
  validation.amount = '1230.00';
  validation.tran_id = 'different';
  await assert.rejects(service.settleSubscriptionPayment('val', 'transaction'), { statusCode: 400 });
  validation.tran_id = 'transaction';
  validation.risk_level = 1;
  await assert.rejects(service.settleSubscriptionPayment('val', 'transaction'), { statusCode: 409 });
  validation.risk_level = 0;
  await service.settleSubscriptionPayment('val', 'transaction');
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.equal(invoiceUpdates.length, 1);
  assert.equal(invoiceUpdates[0].data.paidAmount.toString(), '1200');
  assert.equal(subscriptionUpdates.length, 1);
  assert.equal(subscriptionUpdates[0].data.planId, 'plan');
  assert.equal(subscriptionUpdates[0].data.status, SubscriptionStatus.ACTIVE);
});

test('paid upgrades extend paid-through date while keeping the current plan until the next day', async (t) => {
  const payment = {
    id: 'payment', invoiceId: 'invoice', amount: new Prisma.Decimal('1000'),
    totalPayableAmount: new Prisma.Decimal('1000'), reference: 'sslcommerz:upgrade',
    status: PaymentStatus.PROCESSING,
    invoice: { id: 'invoice', userId: 'owner', subscriptionLogId: 'log' },
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  let logUpdate;
  let subscriptionUpdate;
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    payment: { updateMany: async () => { payment.status = PaymentStatus.PAID; return { count: 1 }; } },
    invoice: { update: async () => {} },
    subscription: {
      findUniqueOrThrow: async () => ({ id: 'sub', status: SubscriptionStatus.EXPIRING, endDate: new Date('2100-02-16T00:00:00Z') }),
      update: async ({ data }) => { subscriptionUpdate = data; },
    },
    subscriptionLog: {
      findUniqueOrThrow: async () => ({ id: 'log', subscriptionId: 'sub', period: FixedPeriod.MONTHLY }),
      findFirst: async () => null,
      count: async () => 1,
      update: async ({ data }) => { logUpdate = data; },
    },
  }));
  const service = new SSLCommerzPaymentService({
    getInvoiceWithPayments: async () => ({
      id: 'invoice', subscriptionLogId: 'log', totalAmount: payment.amount, isFullPaid: false, payments: [payment],
    }),
  });
  t.mock.method(service, 'storeTransaction', async () => {});
  t.mock.method(service, 'validatePayment', async () => ({
    tran_id: 'transaction', amount: '1000.00', currency: 'BDT', currency_type: 'BDT',
    currency_amount: '1000.00', value_a: 'invoice', value_b: 'owner', risk_level: 0,
  }));
  await service.settleSubscriptionPayment('val', 'transaction');
  assert.equal(subscriptionUpdate.planId, undefined);
  assert.equal(subscriptionUpdate.status, SubscriptionStatus.ACTIVE);
  assert.equal(subscriptionUpdate.endDate.toISOString(), '2100-03-17T00:00:00.000Z');
  assert.equal(logUpdate.status, SubscriptionStatus.ACTIVE);
  assert.equal(logUpdate.startDate.toISOString(), '2100-02-17T00:00:00.000Z');
  assert.equal(logUpdate.endDate.toISOString(), '2100-03-17T00:00:00.000Z');
});

test('a late successful payment cannot add a third unexpired subscription', async (t) => {
  const payment = {
    id: 'payment', invoiceId: 'invoice', amount: new Prisma.Decimal('1000'),
    totalPayableAmount: new Prisma.Decimal('1000'), reference: 'sslcommerz:plan',
    status: PaymentStatus.PROCESSING,
    invoice: { id: 'invoice', userId: 'owner', subscriptionLogId: 'log' },
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  let subscriptionUpdated = false;
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    payment: { updateMany: async () => ({ count: 1 }) },
    invoice: { update: async () => {} },
    subscription: {
      findUniqueOrThrow: async () => ({ id: 'sub', status: SubscriptionStatus.ACTIVE, endDate: new Date('2100-02-16') }),
      update: async () => { subscriptionUpdated = true; },
    },
    subscriptionLog: {
      findUniqueOrThrow: async () => ({ id: 'log', subscriptionId: 'sub', period: FixedPeriod.MONTHLY }),
      findFirst: async () => null,
      count: async () => 2,
    },
  }));
  const service = new SSLCommerzPaymentService({
    getInvoiceWithPayments: async () => ({
      id: 'invoice', subscriptionLogId: 'log', totalAmount: payment.amount, isFullPaid: false,
      payments: [{ ...payment, status: PaymentStatus.PAID }],
    }),
  });
  t.mock.method(service, 'storeTransaction', async () => {});
  t.mock.method(service, 'validatePayment', async () => ({
    tran_id: 'transaction', amount: '1000.00', currency: 'BDT', currency_type: 'BDT',
    currency_amount: '1000.00', value_a: 'invoice', value_b: 'owner', risk_level: 0,
  }));
  await assert.rejects(service.settleSubscriptionPayment('val', 'transaction'), {
    statusCode: 409,
    message: 'An advance subscription is already scheduled; payment requires review',
  });
  assert.equal(subscriptionUpdated, false);
});

test('active owners cannot downgrade or start another scheduled purchase', async (t) => {
  const plan = {
    id: 'target', name: 'Target', active: true, tierLevel: 1,
    prices: [{ period: FixedPeriod.MONTHLY, price: new Prisma.Decimal('1000'), allowGatewayCharge: false }],
  };
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => plan);
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => ({
    id: 'sub', planId: 'current', status: SubscriptionStatus.ACTIVE, plan: { tierLevel: 2 },
  }));
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  const service = new SSLCommerzPaymentService({});
  await assert.rejects(service.initiateSubscriptionCheckout({ userId: 'owner' }, 'target', FixedPeriod.MONTHLY),
    { statusCode: 400, message: 'Subscription downgrades are not allowed' });
  plan.tierLevel = 3;
  t.mock.method(prisma.subscriptionLog, 'findFirst', async () => ({ id: 'scheduled' }));
  t.mock.method(prisma.subscriptionLog, 'count', async () => 1);
  await assert.rejects(service.initiateSubscriptionCheckout({ userId: 'owner' }, 'target', FixedPeriod.MONTHLY),
    { statusCode: 409, message: 'An advance subscription is already scheduled' });
});

test('checkout rejects two unexpired logs even when neither is scheduled', async (t) => {
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', active: true, tierLevel: 1,
    prices: [{ period: FixedPeriod.MONTHLY, price: new Prisma.Decimal(1000) }],
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => ({
    id: 'sub', planId: 'plan', status: SubscriptionStatus.ACTIVE, plan: { tierLevel: 1 },
  }));
  t.mock.method(prisma.user, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.subscriptionLog, 'findFirst', async () => null);
  const count = t.mock.method(prisma.subscriptionLog, 'count', async () => 2);
  await assert.rejects(new SSLCommerzPaymentService({}).initiateSubscriptionCheckout(
    { userId: 'owner' }, 'plan', FixedPeriod.MONTHLY,
  ), { statusCode: 409, message: 'An advance subscription is already scheduled' });
  assert.equal(count.mock.calls[0].arguments[0].where.startDate, undefined);
  assert.ok(count.mock.calls[0].arguments[0].where.endDate.gte instanceof Date);
});

test('active renewal checkout creates one payment and returns to the dashboard', async (t) => {
  const endDate = new Date('2100-01-30T00:00:00Z');
  const price = new Prisma.Decimal('1000');
  const subscription = {
    id: 'sub', planId: 'plan', status: SubscriptionStatus.ACTIVE,
    startDate: new Date('2099-12-31T00:00:00Z'), endDate, plan: { tierLevel: 1 },
  };
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', name: 'Current', active: true, tierLevel: 1,
    prices: [{ period: FixedPeriod.MONTHLY, price, allowGatewayCharge: true }],
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => subscription);
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.subscriptionLog, 'findFirst', async () => null);
  t.mock.method(prisma.subscriptionLog, 'count', async () => 1);
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  const createPayment = t.mock.method(prisma.payment, 'create', async ({ data }) => ({ id: 'payment', ...data }));
  let log;
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    subscription: {
      findUniqueOrThrow: async () => subscription,
      update: async () => { throw new Error('Current subscription must not change before payment'); },
    },
    subscriptionLog: {
      findFirst: prisma.subscriptionLog.findFirst,
      count: prisma.subscriptionLog.count,
      create: async ({ data }) => { log = data; return { id: 'log' }; },
    },
    numberingCounter: prisma.numberingCounter,
    payment: prisma.payment,
  }));
  const service = new SSLCommerzPaymentService({
    createInvoice: async () => ({ id: 'invoice', totalAmount: price }),
    sendSubscriptionInvoiceEmail: async () => {},
  });
  let request;
  t.mock.method(service.client, 'initiatePayment', async (data) => {
    request = data;
    return { GatewayPageURL: 'https://gateway.example.test/checkout' };
  });
  t.mock.method(service, 'storeTransaction', async () => {});

  await service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY, 'dashboard');
  assert.equal(createPayment.mock.calls.length, 1);
  assert.equal(log.startDate.toISOString(), '2100-01-31T00:00:00.000Z');
  assert.equal(log.endDate.toISOString(), '2100-02-28T00:00:00.000Z');
  assert.equal(log.action, 'RENEWED');
  assert.equal(log.purchasedPlanId, 'plan');
  assert.equal(request.total_amount, '1050.00');
  assert.equal(request.success_url, 'https://api.example.test/api/v1/sslcommerz/subscription/return/success?returnTo=dashboard');
});

test('checkout rechecks the advance limit after locking the subscription', async (t) => {
  const subscription = {
    id: 'sub', planId: 'plan', status: SubscriptionStatus.ACTIVE,
    endDate: new Date('2100-01-31T00:00:00Z'), plan: { tierLevel: 1 },
  };
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', active: true, tierLevel: 1,
    prices: [{ period: FixedPeriod.MONTHLY, price: new Prisma.Decimal(1000), allowGatewayCharge: false }],
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => subscription);
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.subscriptionLog, 'findFirst', async () => null);
  t.mock.method(prisma.subscriptionLog, 'count', async () => 1);
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    subscription: { findUniqueOrThrow: async () => subscription },
    subscriptionLog: { findFirst: async () => ({ id: 'scheduled' }), count: async () => 1 },
  }));
  const service = new SSLCommerzPaymentService({});
  await assert.rejects(service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY),
    { statusCode: 409, message: 'An advance subscription is already scheduled' });
});

test('a due paid subscription activates its scheduled plan once', async (t) => {
  const startDate = new Date('2020-01-31T00:00:00Z');
  const endDate = new Date('2100-02-28T00:00:00Z');
  const current = { id: 'sub', startDate: new Date('2020-01-01'), endDate };
  const updates = [];
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    subscriptionLog: {
      findFirst: async () => current.startDate < startDate ? ({
        id: 'log', subscriptionId: 'sub', purchasedPlanId: 'upgrade', startDate, endDate,
        invoice: { payments: [{ reference: 'sslcommerz:upgrade' }] },
      }) : null,
    },
    subscription: {
      findUnique: async () => current,
      findUniqueOrThrow: async () => current,
      updateMany: async (args) => { updates.push(args); current.startDate = args.data.startDate; return { count: 1 }; },
    },
  }));
  await activateDueSubscription('owner');
  await activateDueSubscription('owner');
  assert.equal(updates.length, 1);
  assert.equal(updates[0].data.planId, 'upgrade');
  assert.equal(updates[0].data.status, SubscriptionStatus.ACTIVE);
  assert.equal(updates[0].data.startDate, startDate);
  assert.equal(updates[0].data.endDate, undefined);
});

test('a scheduled subscription does not overwrite changed subscription dates', async (t) => {
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    subscription: {
      findUnique: async () => ({ id: 'sub' }),
      findUniqueOrThrow: async () => ({ id: 'sub', startDate: new Date('2019-01-01'), endDate: new Date('2020-01-15') }),
    },
    subscriptionLog: {
      findFirst: async () => ({
        id: 'log', subscriptionId: 'sub', purchasedPlanId: 'upgrade', startDate: new Date('2020-01-01'),
        endDate: new Date('2020-02-01'),
        invoice: { payments: [{ reference: 'sslcommerz:upgrade' }] },
      }),
    },
  }));
  await assert.rejects(activateDueSubscription('owner'), /Subscription dates changed/);
});

test('subscription changes are blocked while a checkout or advance purchase exists', async () => {
  const tx = {
    subscription: { findUniqueOrThrow: async () => ({ startDate: new Date('2026-01-01') }) },
    subscriptionLog: { findFirst: async () => ({ id: 'log' }) },
  };
  await assert.rejects(assertNoPendingSubscriptionPurchase(tx, 'sub'), {
    statusCode: 409,
    message: 'Subscription cannot be changed while a payment or advance subscription is pending',
  });
  tx.subscriptionLog.findFirst = async () => null;
  await assert.doesNotReject(assertNoPendingSubscriptionPurchase(tx, 'sub'));
});

test('SSLCommerz transaction records retain the actual store amount and gateway total', async (t) => {
  const payment = {
    amount: new Prisma.Decimal('2000.00'),
    totalPayableAmount: new Prisma.Decimal('2050.00'),
  };
  t.mock.method(prisma.payment, 'findUnique', async () => payment);
  const upsert = t.mock.method(prisma.sSLCommerzTransaction, 'upsert', async () => ({}));
  const service = new SSLCommerzPaymentService({}, {});
  await service.storeTransaction(prisma, 'payment', 'transaction', {
    status: 'VALID',
    currency: 'BDT',
    amount: '2050.00',
    currency_amount: '2050.00',
    store_amount: '1984.50',
  });
  const record = upsert.mock.calls[0].arguments[0].create;
  assert.equal(record.amount.toFixed(2), '2050.00');
  assert.equal(record.storeAmount.toFixed(2), '1984.50');
});

test('gateway updates preserve archived transaction data and omitted identifiers', async (t) => {
  t.mock.method(prisma.payment, 'findUnique', async () => ({
    amount: new Prisma.Decimal('1000'),
    totalPayableAmount: new Prisma.Decimal('1025'),
  }));
  const archive = {
    legacyFields: { currency_amount: 1025, cus_name: 'Owner' },
    previousResponse: { status: 'VALID' },
  };
  t.mock.method(prisma.sSLCommerzTransaction, 'findUnique', async () => ({ rawResponse: archive }));
  const upsert = t.mock.method(prisma.sSLCommerzTransaction, 'upsert', async () => ({}));
  const service = new SSLCommerzPaymentService({});
  await service.storeTransaction(prisma, 'payment', 'transaction', { status: 'FAILED' });
  const update = upsert.mock.calls[0].arguments[0].update;
  assert.deepEqual(update.rawResponse, { ...archive, latestResponse: { status: 'FAILED' } });
  assert.equal(update.valId, undefined);
  assert.equal(update.bankTranId, undefined);
  assert.equal(update.cardType, undefined);
  assert.equal(update.storeAmount, undefined);
  assert.equal(update.amount.toFixed(2), '1025.00');
});

test('legacy subscription payment endpoints are not exposed', () => {
  assert.equal(PaymentController.prototype.initiateSubscriptionPayment, undefined);
  assert.equal(PaymentController.prototype.verifySubscriptionPayment, undefined);
  assert.equal(PaymentController.prototype.takeCashPaymentForSubscription, undefined);
  assert.equal(PaymentController.prototype.confirmOnlinePaymentForSubscription, undefined);
});

test('SSLCommerz booking checkout is not exposed', () => {
  assert.equal(SSLCommerzPaymentController.prototype.initiatePayment, undefined);
  assert.equal(SSLCommerzPaymentService.prototype.initiatePayment, undefined);
});

test('subscription transaction validation is restricted to the owning admin', async (t) => {
  t.mock.method(prisma.payment, 'findFirst', async () => ({
    invoice: { subscriptionLog: { subscription: { userId: 'other-owner' } } },
  }));
  const service = new SSLCommerzPaymentService({});
  const validate = t.mock.method(service, 'validatePayment', async () => {
    throw new Error('Must not call the gateway for another owner');
  });
  await assert.rejects(
    service.validateSubscriptionPaymentForUser({ userId: 'owner', role: 'ADMIN' }, 'val-id'),
    { statusCode: 404 },
  );
  assert.equal(validate.mock.calls.length, 0);
});

test('transaction queries are scoped to the owning admin', async (t) => {
  t.mock.method(prisma.payment, 'findFirst', async () => ({
    invoice: { subscriptionLog: { subscription: { userId: 'other-owner' } } },
  }));
  const service = new SSLCommerzPaymentService({});
  const query = t.mock.method(service.client, 'queryByTranId', async () => {
    throw new Error('Must not call the gateway for another owner');
  });
  await assert.rejects(
    service.queryTransactionByTransactionId({ userId: 'owner', role: 'ADMIN' }, 'SUB_other'),
    { statusCode: 404 },
  );
  assert.equal(query.mock.calls.length, 0);
});

test('booking payment status updates cannot alter subscription payments', async (t) => {
  t.mock.method(prisma.payment, 'findUnique', async () => ({
    invoice: { invoiceFor: 'O', subscriptionLogId: 'log', booking: null },
  }));
  const service = new BookingPaymentService({});
  await assert.rejects(service.updatePaymentStatus(
    { userId: 'manager', role: 'MANAGER' }, 'payment', { status: PaymentStatus.PAID },
  ), { statusCode: 400, message: 'Subscription payments must be verified by SSLCommerz' });
});

test('subscription checkout preserves the existing subscription and creates exactly one payment', async (t) => {
  const now = new Date();
  const amount = new Prisma.Decimal('1000');
  const plan = {
    id: 'plan', name: 'Premium', active: true,
    prices: [{ period: FixedPeriod.MONTHLY, price: amount, allowGatewayCharge: true }],
  };
  const subscription = {
    id: 'sub', userId: 'owner', planId: 'old-plan', status: SubscriptionStatus.FREE_TRIAL,
    startDate: now, endDate: now, freeStart: now, freeEnd: now, isFreeUsed: true,
    isFreeActive: true, createdAt: now, updatedAt: now, plan, subscriptionLogs: [],
  };
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => plan);
  t.mock.method(prisma.subscription, 'findUnique', async () => subscription);
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  const create = t.mock.method(prisma.payment, 'create', async ({ data }) => ({ id: 'payment', ...data }));
  let log;
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    $queryRaw: async () => [],
    subscription: {
      findUniqueOrThrow: async () => subscription,
      update: async () => { throw new Error('Subscription changed before payment'); },
    },
    subscriptionLog: {
      findFirst: prisma.subscriptionLog.findFirst,
      count: prisma.subscriptionLog.count,
      create: async ({ data }) => { log = data; return { id: 'log' }; },
    },
    numberingCounter: prisma.numberingCounter,
    payment: prisma.payment,
  }));
  const invoiceService = {
    createInvoice: async () => ({ id: 'invoice', totalAmount: amount }),
    sendSubscriptionInvoiceEmail: async () => {},
  };
  const service = new SSLCommerzPaymentService(invoiceService);
  t.mock.method(service.client, 'initiatePayment', async () => ({
    GatewayPageURL: 'https://gateway.example.test/checkout',
  }));
  t.mock.method(service, 'storeTransaction', async () => {});

  await service.initiateSubscriptionCheckout({ userId: 'owner' }, 'plan', FixedPeriod.MONTHLY);

  assert.equal(create.mock.calls.length, 1);
  assert.equal(subscription.planId, 'old-plan');
  assert.equal(subscription.status, SubscriptionStatus.FREE_TRIAL);
  assert.equal(log.status, SubscriptionStatus.INACTIVE);
  const payment = create.mock.calls[0].arguments[0].data;
  assert.equal(payment.invoiceId, 'invoice');
  assert.equal(payment.method, 'SSL_COMMERZ');
  assert.equal(payment.amount.toFixed(2), '1000.00');
  assert.equal(payment.paymentCharge.toFixed(2), '50.00');
  assert.equal(payment.totalPayableAmount.toFixed(2), '1050.00');
});

test('subscription IPN requires a signed transaction and status', async (t) => {
    const service = new SSLCommerzPaymentService({}, {});
    const settle = t.mock.method(service, 'settleSubscriptionPayment', async () => {});
    const payload = { status: 'VALID', tran_id: 'transaction', val_id: 'validation', verify_key: 'status,tran_id,val_id' };
    const passwordHash = createHash('md5').update('test-password').digest('hex');
    payload.verify_sign = createHash('md5')
      .update(`status=VALID&store_passwd=${passwordHash}&tran_id=transaction&val_id=validation`)
      .digest('hex');
    await service.handleSubscriptionIPN(payload);
    assert.equal(settle.mock.calls.length, 1);
    payload.status = 'FAILED';
    await assert.rejects(service.handleSubscriptionIPN(payload), { statusCode: 400 });
});

test('network recovery settles a verified subscription payment', async (t) => {
  t.mock.method(prisma.payment, 'findMany', async () => [
    { id: 'payment', providerTransactionId: 'SUB_123' },
  ]);
  const service = new SSLCommerzPaymentService({});
  t.mock.method(service.client, 'queryByTranId', async () => ({
    APIConnect: 'DONE',
    no_of_trans_found: 1,
    element: [{ tran_id: 'SUB_123', val_id: 'validation', status: 'VALID' }],
  }));
  const settle = t.mock.method(service, 'settleSubscriptionPayment', async () => {});

  await service.reconcilePendingSubscriptionPayments();

  assert.deepEqual(settle.mock.calls[0].arguments, ['validation', 'SUB_123']);
});

test('network recovery leaves unknown gateway outcomes processing', async (t) => {
  t.mock.method(prisma.payment, 'findMany', async () => [
    { id: 'payment', providerTransactionId: 'SUB_456' },
  ]);
  const service = new SSLCommerzPaymentService({});
  t.mock.method(service.client, 'queryByTranId', async () => ({
    APIConnect: 'DONE',
    no_of_trans_found: 0,
    element: [],
  }));
  const update = t.mock.method(prisma.payment, 'updateMany', async () => ({ count: 1 }));

  await service.reconcilePendingSubscriptionPayments();

  assert.equal(update.mock.calls.length, 1);
  assert.equal(update.mock.calls[0].arguments[0].where.status, PaymentStatus.PROCESSING);
  assert.ok(update.mock.calls[0].arguments[0].data.updatedAt instanceof Date);
});

test('network recovery marks only a confirmed failed gateway transaction failed', async (t) => {
  t.mock.method(prisma.payment, 'findMany', async () => [
    { id: 'payment', providerTransactionId: 'SUB_789' },
  ]);
  const service = new SSLCommerzPaymentService({});
  t.mock.method(service.client, 'queryByTranId', async () => ({
    APIConnect: 'DONE',
    no_of_trans_found: 1,
    element: [{ tran_id: 'SUB_789', status: 'FAILED' }],
  }));
  t.mock.method(service, 'storeTransaction', async () => {});
  const update = t.mock.method(prisma.payment, 'updateMany', async () => ({ count: 1 }));

  await service.reconcilePendingSubscriptionPayments();

  assert.deepEqual(update.mock.calls[0].arguments[0], {
    where: { id: 'payment', status: PaymentStatus.PROCESSING },
    data: { status: PaymentStatus.FAILED, idempotencyKey: 'sslcommerz_SUB_789' },
  });
});

test('uncertain checkout outcomes keep their payments pending for reconciliation', async (t) => {
  const amount = new Prisma.Decimal('1000');
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    id: 'plan', name: 'Basic', active: true,
    prices: [{ period: FixedPeriod.MONTHLY, price: amount, allowGatewayCharge: false }],
  }));
  t.mock.method(prisma.user, 'findUnique', async () => ({
    name: 'Owner', email: 'owner@example.test', phoneNumber: '01712345678', ownerProfile: null,
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'findUnique', async () => null);
  t.mock.method(prisma.numberingCounter, 'upsert', async () => ({ currentValue: 1 }));
  t.mock.method(prisma.payment, 'create', async ({ data }) => ({ id: 'payment', ...data }));
  const updatePayment = t.mock.method(prisma.payment, 'updateMany', async () => ({ count: 1 }));
  t.mock.method(prisma, '$transaction', async (fn) => fn({
    subscription: { create: async () => ({ id: 'subscription' }) },
    subscriptionLog: { create: async () => ({ id: 'log' }) },
    numberingCounter: prisma.numberingCounter,
    payment: prisma.payment,
  }));
  const service = new SSLCommerzPaymentService({
    createInvoice: async () => ({ id: 'invoice', totalAmount: amount }),
    sendSubscriptionInvoiceEmail: async () => {},
  });
  const initiate = t.mock.method(service.client, 'initiatePayment', async () => {
    throw new Error('network timeout');
  });

  for (const error of [new Error('network timeout'), new SSLCommerzError('Missing checkout URL', 'SUCCESS')]) {
    initiate.mock.mockImplementation(async () => { throw error; });
    await assert.rejects(service.initiateSubscriptionCheckout(
      { userId: 'owner' }, 'plan', FixedPeriod.MONTHLY,
    ), {
      statusCode: 502,
      message: 'Payment status is being checked. Please wait before trying again.',
    });
  }
  assert.equal(updatePayment.mock.calls.length, 0);
});

test('a pending checkout prevents starting another gateway payment', async (t) => {
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => null);
  t.mock.method(prisma.user, 'findUnique', async () => null);
  t.mock.method(prisma.subscription, 'findUnique', async () => null);
  t.mock.method(prisma.payment, 'findUnique', async () => ({ id: 'existing' }));
  const service = new SSLCommerzPaymentService({}, {
    initiateSubscriptionPayment: async () => { throw new Error('Duplicate invoice created'); },
  });
  await assert.rejects(service.initiateSubscriptionCheckout(
    { userId: 'owner' }, 'plan', FixedPeriod.MONTHLY,
    { address: 'Example address', city: 'Dhaka', postcode: '1000' },
  ), { statusCode: 409 });
});

test('a signed cancellation releases the pending checkout', async (t) => {
  const service = new SSLCommerzPaymentService({}, {});
  t.mock.method(prisma.payment, 'findUnique', async () => ({ id: 'payment', reference: 'sslcommerz:plan' }));
  const update = t.mock.method(prisma.payment, 'updateMany', async () => ({ count: 1 }));
  const payload = {
    status: 'CANCELLED', tran_id: 'transaction', verify_key: 'status,tran_id',
  };
  const passwordHash = createHash('md5').update('test-password').digest('hex');
  payload.verify_sign = createHash('md5')
    .update(`status=CANCELLED&store_passwd=${passwordHash}&tran_id=transaction`)
    .digest('hex');
  await service.handleSubscriptionIPN(payload);
  assert.equal(update.mock.calls[0].arguments[0].data.status, PaymentStatus.CANCELLED);
  assert.equal(update.mock.calls[0].arguments[0].data.idempotencyKey, 'sslcommerz_transaction');
});
