const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  offer: {
    findFirst: async () => null,
    findUnique: async () => null,
    findMany: async () => [],
    create: async () => null,
    update: async () => null,
  },
  offerDetail: { deleteMany: async () => {} },
  invoiceOffer: { count: async () => 0, findMany: async () => [] },
  subscriptionPlan: { findUnique: async () => null },
  booking: { count: async () => 0, findMany: async () => [] },
  turf: { count: async () => 0 },
  $transaction: async (fn) => fn(prisma),
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = {
  id: prismaPath, filename: prismaPath, loaded: true,
  exports: { __esModule: true, default: prisma },
};

const { Prisma } = require('../dist/generated/prisma/client');
const { OfferService, calculateMonthlyBookingProgress } = require('../dist/app/modules/offer/offer.service');
const admin = { userId: 'admin', role: 'SUPER_ADMIN', email: 'admin@example.test' };
const input = () => ({
  name: 'Discount', code: 'SAVE', description: 'A discount',
  audience: 'OWNER', offerOn: 'SUBSCRIPTION',
  startsAt: '2026-01-01', eligibility: { type: 'FIRST_SUBSCRIPTION' },
  benefitType: 'DISCOUNT', discountType: 'PERCENTAGE', discountValue: 20, subscriptionPriceId: 'price',
});

function storedOffer() {
  return {
    id: 'offer', name: 'Discount', code: 'SAVE', description: 'A discount',
    declaredBy: 'SUPER_ADMIN', declaredById: 'admin', audience: 'OWNER',
    offerOn: 'SUBSCRIPTION', startsAt: new Date('2026-01-01'),
    expiresAt: null, couponApplicableDateFrom: null, couponApplicableDateTo: null,
    usageLimit: null, usageLimitPerUser: 1, usedCount: 0, status: 'INACTIVE',
    cardImage: null, termsAndCondition: null, eligibilityType: 'FIRST_SUBSCRIPTION',
    minimumBookings: null, minimumFixedPeriod: null, invoiceApplications: [],
    benefitType: 'DISCOUNT',
    giftName: null, giftQuantity: null,
    freeSlotQuantity: null, freeSubscriptionMonths: null,
    details: [{ id: 'detail', offerId: 'offer', turfId: null, discountType: 'PERCENTAGE', discountValue: new Prisma.Decimal(20), subscriptionPriceId: 'price' }],
  };
}

test('create stores required eligibility and discount target in offer details', async (t) => {
  let written;
  t.mock.method(prisma.offer, 'create', async ({ data }) => {
    written = data;
    return {
      ...data, id: 'offer',
      details: data.details.create.map((detail) => ({ id: 'detail', offerId: 'offer', ...detail })),
    };
  });
  const result = await new OfferService().create(admin, input());
  assert.equal(written.eligibilityType, 'FIRST_SUBSCRIPTION');
  assert.equal(written.details.create[0].discountValue.toFixed(2), '20.00');
  assert.equal(written.details.create[0].subscriptionPriceId, 'price');
  assert.equal(written.benefitType, 'DISCOUNT');
  assert.equal('discountValue' in written, false);
  assert.equal('discountType' in written, false);
  assert.equal('subscriptionPriceId' in written, false);
  assert.equal('benefits' in written, false);
  assert.equal(result.eligibility.type, 'FIRST_SUBSCRIPTION');
  assert.equal(result.details[0].discountType, 'PERCENTAGE');
  assert.equal(result.details[0].discountValue, '20.00');
});

test('discount details retain distinct values and types for different prices', async (t) => {
  let written;
  t.mock.method(prisma.offer, 'create', async ({ data }) => {
    written = data;
    return { ...data, id: 'offer', details: data.details.create };
  });
  const service = new OfferService();
  const details = [
    { subscriptionPriceId: 'price', discountType: 'PERCENTAGE', discountValue: 20 },
    { subscriptionPriceId: 'other', discountType: 'FIXED', discountValue: 75 },
  ];
  const result = await service.create(admin, { ...input(), details });
  assert.deepEqual(written.details.create.map((detail) => detail.discountValue.toFixed(2)), ['20.00', '75.00']);
  assert.deepEqual(result.details.map((detail) => detail.discountValue), ['20.00', '75.00']);
  await assert.rejects(service.create(admin, { ...input(), details: [details[0], details[0]] }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...input(), details: [{ ...details[0], discountValue: 0 }] }), { statusCode: 400 });
});

test('creation rejects missing or array eligibility and invalid benefit types', async () => {
  const service = new OfferService();
  for (const eligibility of [undefined, [], [{ type: 'FIRST_SUBSCRIPTION' }, { type: 'ALL_USERS' }]]) {
    await assert.rejects(service.create(admin, { ...input(), eligibility }), { statusCode: 400 });
  }
  await assert.rejects(service.create(admin, { ...input(), benefitType: undefined }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...input(), benefitType: ['DISCOUNT', 'GIFT'] }), { statusCode: 400 });
});

test('create and update reject removed gift fields', async () => {
  const service = new OfferService();
  for (const field of ['giftDescription', 'giftImage']) {
    await assert.rejects(service.create(admin, { ...input(), [field]: 'old value' }), { statusCode: 400 });
    await assert.rejects(service.update(admin, 'offer', { [field]: null }), { statusCode: 400 });
  }
});

test('discount targets and booking thresholds are required and match the offer type', async () => {
  const service = new OfferService();
  await assert.rejects(service.create(admin, { ...input(), subscriptionPriceId: null }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...input(), turfIds: ['turf'] }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...input(), details: [{ discountType: 'FIXED', discountValue: 5 }] }), { statusCode: 400 });
  const booking = {
    ...input(), audience: 'USER', offerOn: 'BOOKING', subscriptionPriceId: null,
    eligibility: { type: 'MINIMUM_BOOKINGS', minimumBookings: 2 }, turfIds: ['turf'],
  };
  await assert.rejects(service.create(admin, { ...booking, turfIds: [] }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...booking, subscriptionPriceId: 'price' }), { statusCode: 400 });
  for (const minimumBookings of [undefined, 0, 1.5]) {
    await assert.rejects(service.create(admin, { ...booking, eligibility: { type: 'MINIMUM_BOOKINGS', minimumBookings } }), { statusCode: 400 });
  }
  await assert.rejects(service.create(admin, { ...booking, eligibility: { type: 'ALL_USERS', minimumBookings: 2 } }), { statusCode: 400 });
  await assert.rejects(service.create(admin, {
    ...booking, benefitType: 'FREE_SUBSCRIPTION', discountType: null, discountValue: null,
    turfIds: [], freeSubscriptionMonths: 1, eligibility: { type: 'ALL_USERS' },
  }), { statusCode: 400 });
});

test('benefit-specific fields and turf details are stored only for the selected type', async (t) => {
  let written;
  t.mock.method(prisma.offer, 'create', async ({ data }) => {
    written = data;
    return { ...data, id: 'offer', details: data.details.create };
  });
  const service = new OfferService();
  const common = {
    name: 'Offer', code: 'OFFER', description: 'Offer', startsAt: '2026-01-01',
  };
  const cases = [
    { type: 'GIFT', data: { audience: 'USER', offerOn: 'BOOKING', eligibility: { type: 'ALL_USERS' }, giftName: 'Ball', giftQuantity: 2 }, field: 'giftName', value: 'Ball' },
    { type: 'FREE_BOOKING', data: { audience: 'USER', offerOn: 'BOOKING', eligibility: { type: 'MINIMUM_BOOKINGS', minimumBookings: 3 }, freeSlotQuantity: 2, turfIds: ['turf'] }, field: 'freeSlotQuantity', value: 2 },
    { type: 'FREE_SUBSCRIPTION', data: { audience: 'OWNER', offerOn: 'SUBSCRIPTION', eligibility: { type: 'MINIMUM_MONTHS_SUBSCRIPTION', minimumFixedPeriod: 'QUARTERLY' }, freeSubscriptionMonths: 1 }, field: 'freeSubscriptionMonths', value: 1 },
  ];
  for (const item of cases) {
    await service.create(admin, { ...common, ...item.data, benefitType: item.type });
    assert.equal(written[item.field], item.value);
    assert.equal('discountValue' in written, false);
    assert.equal('benefitValue' in written, false);
    assert.deepEqual(written.details.create, item.type === 'FREE_BOOKING' ? [{ turfId: 'turf' }] : []);
  }
  await assert.rejects(
    service.create(admin, { ...common, ...cases[0].data, benefitType: 'GIFT', discountValue: 5 }),
    { statusCode: 400 },
  );
});

test('minimum fixed period is validated, saved, and returned for every benefit', async (t) => {
  let written;
  t.mock.method(prisma.offer, 'create', async ({ data }) => {
    written = data;
    return { ...data, id: 'offer', details: data.details.create };
  });
  const service = new OfferService();
  const eligibility = { type: 'MINIMUM_MONTHS_SUBSCRIPTION', minimumFixedPeriod: 'QUARTERLY' };
  const result = await service.create(admin, { ...input(), eligibility });
  assert.equal(written.minimumFixedPeriod, 'QUARTERLY');
  assert.equal(result.eligibility.minimumFixedPeriod, 'QUARTERLY');
  for (const invalid of [undefined, 'WEEKLY', 3]) {
    await assert.rejects(service.create(admin, { ...input(), eligibility: { ...eligibility, minimumFixedPeriod: invalid } }), { statusCode: 400 });
  }
  await assert.rejects(service.create(admin, { ...input(), eligibility: { ...eligibility, minimumSubscriptionMonths: 3 } }), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...input(), eligibility: { type: 'FIRST_SUBSCRIPTION', minimumFixedPeriod: 'MONTHLY' } }), { statusCode: 400 });
});

test('updating eligibility replaces and clears the minimum fixed period', async (t) => {
  const old = storedOffer();
  old.eligibilityType = 'MINIMUM_MONTHS_SUBSCRIPTION';
  old.minimumFixedPeriod = 'QUARTERLY';
  t.mock.method(prisma.offer, 'findUnique', async () => old);
  t.mock.method(prisma.offer, 'update', async ({ data }) => ({ ...old, ...data, details: old.details }));
  const service = new OfferService();
  const updated = await service.update(admin, 'offer', { eligibility: { type: 'MINIMUM_MONTHS_SUBSCRIPTION', minimumFixedPeriod: 'YEARLY' } });
  assert.equal(updated.eligibility.minimumFixedPeriod, 'YEARLY');
  const cleared = await service.update(admin, 'offer', { eligibility: { type: 'FIRST_SUBSCRIPTION' } });
  assert.equal(cleared.eligibility.minimumFixedPeriod, null);
});

test('updating turfs preserves the existing discount target and eligibility', async (t) => {
  const old = storedOffer();
  old.audience = 'USER';
  old.offerOn = 'BOOKING';
  old.eligibilityType = 'ALL_USERS';
  old.details = [{ id: 'detail', offerId: 'offer', turfId: 'old', turf: { id: 'old' }, discountType: 'PERCENTAGE', discountValue: new Prisma.Decimal(20), subscriptionPriceId: null }];
  t.mock.method(prisma.offer, 'findUnique', async () => old);
  let deleted = 0;
  t.mock.method(prisma.offerDetail, 'deleteMany', async () => { deleted++; });
  let written;
  t.mock.method(prisma.offer, 'update', async ({ data }) => {
    written = data;
    return { ...old, ...data, details: data.details.create.map((d) => ({ ...d, id: 'new', offerId: 'offer' })) };
  });
  const result = await new OfferService().update(admin, 'offer', { turfIds: ['new-turf'] });
  assert.equal(deleted, 1);
  assert.equal(written.eligibilityType, 'ALL_USERS');
  assert.equal(written.details.create[0].turfId, 'new-turf');
  assert.equal(written.details.create[0].discountValue.toFixed(2), '20.00');
  assert.equal(result.turfs[0].turfId, 'new-turf');
});

test('updating unrelated fields preserves multiple distinct discount details', async (t) => {
  const old = storedOffer();
  old.details.push({ id: 'detail-2', offerId: 'offer', turfId: null, discountType: 'FIXED', discountValue: new Prisma.Decimal(75), subscriptionPriceId: 'other' });
  t.mock.method(prisma.offer, 'findUnique', async () => old);
  t.mock.method(prisma.offer, 'update', async ({ data }) => ({ ...old, ...data, details: old.details }));
  const result = await new OfferService().update(admin, 'offer', { name: 'Updated' });
  assert.deepEqual(result.details.map((detail) => detail.discountValue), ['20.00', '75.00']);
});

test('owner cannot use an unowned turf through discount details', async (t) => {
  t.mock.method(prisma.turf, 'count', async () => 0);
  const owner = { ...admin, role: 'ADMIN' };
  await assert.rejects(new OfferService().create(owner, {
    ...input(), audience: 'USER', offerOn: 'BOOKING', eligibility: { type: 'ALL_USERS' },
    subscriptionPriceId: null, details: [{ turfId: 'unowned', discountType: 'FIXED', discountValue: 5 }],
  }), { statusCode: 403 });
});

test('free booking targets are required for super admins and restricted to owned turfs', async (t) => {
  const service = new OfferService();
  const free = {
    name: 'Free slot', code: 'FREE', description: 'Free slot', startsAt: '2026-01-01',
    audience: 'USER', offerOn: 'BOOKING', benefitType: 'FREE_BOOKING',
    eligibility: { type: 'MINIMUM_BOOKINGS', minimumBookings: 3 }, freeSlotQuantity: 1,
  };
  await assert.rejects(service.create(admin, free), { statusCode: 400 });
  await assert.rejects(service.create(admin, { ...free, turfIds: ['turf', 'turf'] }), { statusCode: 400 });
  t.mock.method(prisma.turf, 'count', async () => 0);
  await assert.rejects(service.create({ ...admin, role: 'ADMIN' }, { ...free, turfIds: ['other'] }), { statusCode: 403 });
});

test('updating an offer persists the changed audience and offer target', async (t) => {
  const old = storedOffer();
  t.mock.method(prisma.offer, 'findUnique', async () => old);
  let written;
  t.mock.method(prisma.offer, 'update', async ({ data }) => {
    written = data;
    return { ...old, ...data, details: data.details.create };
  });
  await new OfferService().update(admin, 'offer', {
    audience: 'USER', offerOn: 'BOOKING',
    eligibility: { type: 'MINIMUM_BOOKINGS', minimumBookings: 3 },
    benefitType: 'DISCOUNT', discountType: 'PERCENTAGE', discountValue: 20,
    subscriptionPriceId: null, turfIds: ['turf'],
  });
  assert.equal(written.audience, 'USER');
  assert.equal(written.offerOn, 'BOOKING');
  assert.equal(written.eligibilityType, 'MINIMUM_BOOKINGS');
  assert.equal(written.details.create[0].turfId, 'turf');
  assert.equal(written.details.create[0].discountValue.toFixed(2), '20.00');
});

test('changing benefit type removes discount details and turf targeting', async (t) => {
  const old = storedOffer();
  old.audience = 'USER';
  old.offerOn = 'BOOKING';
  old.eligibilityType = 'ALL_USERS';
  old.details = [{ id: 'detail', offerId: 'offer', turfId: 'turf', discountType: 'PERCENTAGE', discountValue: new Prisma.Decimal(20), subscriptionPriceId: null }];
  t.mock.method(prisma.offer, 'findUnique', async () => old);
  let written;
  t.mock.method(prisma.offer, 'update', async ({ data }) => {
    written = data;
    return { ...old, ...data, details: data.details.create };
  });
  await new OfferService().update(admin, 'offer', { benefitType: 'GIFT', giftName: 'Ball', giftQuantity: 1 });
  assert.equal(written.benefitType, 'GIFT');
  assert.equal('discountValue' in written, false);
  assert.equal(written.giftName, 'Ball');
  assert.deepEqual(written.details.create, []);
});

test('subscription discount ignores legacy caps, uses the matching detail, and rejects other prices', async (t) => {
  const offer = storedOffer();
  offer.maxDiscountAmount = new Prisma.Decimal(150);
  offer.eligibilityType = 'ALL_USERS';
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    active: true, prices: [{ id: 'price', period: 'MONTHLY', price: '1000' }, { id: 'other', period: 'YEARLY', price: '1000' }],
  }));
  const service = new OfferService();
  const result = await service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'MONTHLY');
  assert.equal(result.detailId, 'detail');
  assert.equal(result.benefit.discountType, 'PERCENTAGE');
  assert.equal(result.discount.toFixed(2), '200.00');
  await assert.rejects(service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'YEARLY'), { statusCode: 400 });
});

test('subscription discount uses the value for the selected price', async (t) => {
  const offer = storedOffer();
  offer.eligibilityType = 'ALL_USERS';
  offer.details.push({ id: 'year-detail', offerId: 'offer', turfId: null, discountType: 'FIXED', discountValue: new Prisma.Decimal(75), subscriptionPriceId: 'year' });
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    active: true, prices: [{ id: 'price', period: 'MONTHLY', price: '1000' }, { id: 'year', period: 'YEARLY', price: '1000' }],
  }));
  const service = new OfferService();
  assert.equal((await service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'MONTHLY')).discount.toFixed(2), '200.00');
  const yearly = await service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'YEARLY');
  assert.equal(yearly.detailId, 'year-detail');
  assert.equal(yearly.discount.toFixed(2), '75.00');
  assert.equal(yearly.benefit.discountValue.toFixed(2), '75.00');
});

test('subscription discount enforces the minimum purchase period', async (t) => {
  const offer = storedOffer();
  offer.eligibilityType = 'MINIMUM_MONTHS_SUBSCRIPTION';
  offer.minimumFixedPeriod = 'QUARTERLY';
  offer.details[0].subscriptionPriceId = null;
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    active: true, prices: [
      { id: 'month', period: 'MONTHLY', price: '1000' },
      { id: 'quarter', period: 'QUARTERLY', price: '1000' },
      { id: 'half', period: 'HALF_YEARLY', price: '1000' },
      { id: 'year', period: 'YEARLY', price: '1000' },
    ],
  }));
  const service = new OfferService();
  await assert.rejects(service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'MONTHLY'), { statusCode: 400 });
  for (const period of ['QUARTERLY', 'HALF_YEARLY', 'YEARLY']) {
    const result = await service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', period);
    assert.equal(result.minimumFixedPeriod, 'QUARTERLY');
    assert.equal(result.discount.toFixed(2), '200.00');
  }
  offer.minimumFixedPeriod = null;
  await assert.rejects(service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'YEARLY'), { statusCode: 400 });
});

test('free subscription offers resolve their months without a discount detail', async (t) => {
  const offer = storedOffer();
  offer.eligibilityType = 'MINIMUM_MONTHS_SUBSCRIPTION';
  offer.minimumFixedPeriod = 'QUARTERLY';
  offer.benefitType = 'FREE_SUBSCRIPTION';
  offer.freeSubscriptionMonths = 2;
  offer.details = [];
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  t.mock.method(prisma.offer, 'findUnique', async () => offer);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    active: true, prices: [
      { id: 'monthly', period: 'MONTHLY', price: '1000' },
      { id: 'quarterly', period: 'QUARTERLY', price: '3000' },
    ],
  }));
  const service = new OfferService();
  await assert.rejects(service.resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'MONTHLY'), { statusCode: 400 });
  const result = await service.validateSubscriptionOffer(admin, 'SAVE', 'plan', 'QUARTERLY');
  assert.equal(result.offer.freeSubscriptionMonths, 2);
  assert.equal(result.offer.freeOnlyAvailable, false);
  assert.equal(result.discountAmount, '0.00');
  assert.equal(result.netAmount, '3000.00');
});

test('subscription capacity includes pending checkouts and excludes the settling invoice', async () => {
  const service = new OfferService();
  let queries = [];
  let counts = [1, 0];
  const tx = {
    offer: { findUnique: async () => ({ usedCount: 1, usageLimit: 2, usageLimitPerUser: 1 }) },
    invoiceOffer: { count: async (args) => { queries.push(args); return counts.shift(); } },
  };
  await assert.rejects(service.assertOfferCapacity(tx, 'offer', 'user'), { statusCode: 409 });
  counts = [0, 0];
  queries = [];
  await service.assertOfferCapacity(tx, 'offer', 'user', 'current-invoice');
  assert.equal(queries[0].where.invoiceId.not, 'current-invoice');
  assert.equal(queries[1].where.OR[1].invoiceId.not, 'current-invoice');
  counts = [0, 1];
  await assert.rejects(service.assertOfferCapacity(tx, 'offer', 'user'), { statusCode: 409 });
});

test('create and update reject the removed maximum discount field', async () => {
  const service = new OfferService();
  await assert.rejects(service.create(admin, { ...input(), maxDiscountAmount: 100 }), {
    statusCode: 400, message: 'Maximum discount amount is no longer supported',
  });
  await assert.rejects(service.update(admin, 'offer', { maxDiscountAmount: null }), {
    statusCode: 400, message: 'Maximum discount amount is no longer supported',
  });
});

test('free slot quantity is updated and retained in invoice snapshots', async (t) => {
  const offer = storedOffer();
  offer.benefitType = 'FREE_BOOKING';
  offer.audience = 'USER';
  offer.offerOn = 'BOOKING';
  offer.eligibilityType = 'MINIMUM_BOOKINGS';
  offer.minimumBookings = 3;
  offer.freeSlotQuantity = 2;
  offer.details = [{ id: 'target', offerId: 'offer', turfId: 'turf', discountType: null, discountValue: null, subscriptionPriceId: null }];
  t.mock.method(prisma.offer, 'findUnique', async () => offer);
  let written;
  t.mock.method(prisma.offer, 'update', async ({ data }) => {
    written = data;
    return { ...offer, ...data, details: [] };
  });
  const service = new OfferService();
  const result = await service.update(admin, 'offer', { freeSlotQuantity: 4 });
  assert.equal(written.freeSlotQuantity, 4);
  assert.equal(result.freeSlotQuantity, 4);
  let snapshot;
  await service.createInvoiceSnapshot({
    offer: { findUnique: async () => offer },
    invoiceOffer: { create: async ({ data }) => { snapshot = data; return data; } },
  }, {
    invoiceId: 'invoice', offerId: 'offer', userId: 'user',
    benefit: { benefitType: 'FREE_BOOKING', freeSlotQuantity: 4 },
    subtotal: new Prisma.Decimal(100), discountAmount: new Prisma.Decimal(0),
  });
  assert.equal(snapshot.freeSlotQuantity, 4);
  assert.equal('freeSlotBooking' in snapshot, false);
  await assert.rejects(service.update(admin, 'offer', { freeSlotBooking: 3 }), {
    statusCode: 400, message: 'Use freeSlotQuantity instead of freeSlotBooking',
  });
});

test('subscription offers honor a general detail when no price is specified', async (t) => {
  const offer = storedOffer();
  offer.eligibilityType = 'ALL_USERS';
  offer.details[0].subscriptionPriceId = null;
  offer.details[0].discountType = 'FIXED';
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  t.mock.method(prisma.subscriptionPlan, 'findUnique', async () => ({
    active: true, prices: [{ id: 'other', period: 'YEARLY', price: '1000' }],
  }));
  const result = await new OfferService().resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'YEARLY');
  assert.equal(result.discount.toFixed(2), '20.00');
  offer.details[0].discountValue = new Prisma.Decimal(1200);
  const capped = await new OfferService().resolveSubscriptionOffer(admin, 'SAVE', 'plan', 'YEARLY');
  assert.equal(capped.discount.toFixed(2), '1000.00');
});

test('public offer response exposes one eligibility object and fixed discount details', async (t) => {
  const offer = storedOffer();
  offer.details[0].discountType = 'FIXED';
  t.mock.method(prisma.offer, 'findFirst', async () => offer);
  const result = await new OfferService().publicByCode('SAVE');
  assert.equal(result.eligibility.type, 'FIRST_SUBSCRIPTION');
  assert.equal(Array.isArray(result.eligibility), false);
  assert.equal(result.details[0].discountType, 'FIXED');
  assert.equal(result.details[0].subscriptionPriceId, 'price');
});

test('booking milestone progress counts monthly bookings and carries earned slots forward', () => {
  const booking = (date, timezone = 'Asia/Dhaka') => ({
    bookingSlots: [{ slot: { slotDate: new Date(`${date}T00:00:00Z`), turf: { timezone } } }],
  });
  const progress = calculateMonthlyBookingProgress([
    booking('2026-10-01'), booking('2026-10-03'), booking('2026-10-05'),
    booking('2026-11-01'), booking('2026-11-03'), booking('2026-11-05'),
    booking('2026-11-06'), booking('2026-11-07'), booking('2026-12-01'),
  ], 3, 2, new Date('2026-11-10T12:00:00Z'));
  assert.equal(progress.qualifyingBookings, 5);
  assert.equal(progress.remainingBookings, 1);
  assert.equal(progress.freeBookingsEarned, 4);
});

test('booking milestone progress counts every slot across one or multiple bookings', () => {
  const booking = (slotCount, date, timezone = 'Asia/Dhaka') => ({
    bookingSlots: Array.from({ length: slotCount }, () => ({
      slot: { slotDate: new Date(`${date}T00:00:00Z`), turf: { timezone } },
    })),
  });
  const progress = calculateMonthlyBookingProgress([
    booking(10, '2026-11-01'),
  ], 10, 1, new Date('2026-11-10T12:00:00Z'));
  assert.equal(progress.qualifyingBookings, 10);
  assert.equal(progress.remainingBookings, 10);
  assert.equal(progress.freeBookingsEarned, 1);

  const spreadProgress = calculateMonthlyBookingProgress([
    booking(6, '2026-11-01'),
    booking(4, '2026-11-02'),
  ], 10, 1, new Date('2026-11-10T12:00:00Z'));
  assert.equal(spreadProgress.qualifyingBookings, 10);
  assert.equal(spreadProgress.freeBookingsEarned, 1);
});

test('booking milestone uses turf-local calendar months and counts future dates in the current month', () => {
  const booking = (date, timezone) => ({
    bookingSlots: [{ slot: { slotDate: new Date(`${date}T00:00:00Z`), turf: { timezone } } }],
  });
  const progress = calculateMonthlyBookingProgress([
    booking('2026-12-20', 'Asia/Dhaka'),
    booking('2026-12-01', 'America/New_York'),
  ], 1, 1, new Date('2026-11-30T20:00:00Z'));
  assert.equal(progress.qualifyingBookings, 1);
  assert.equal(progress.freeBookingsEarned, 1);
});

test('booking milestone progress excludes approved and processed refunds', async (t) => {
  const offer = storedOffer();
  offer.eligibilityType = 'MINIMUM_BOOKINGS';
  offer.minimumBookings = 3;
  offer.details = [];
  offer.benefitType = 'FREE_BOOKING';
  offer.freeSlotQuantity = 1;
  t.mock.method(prisma.offer, 'findMany', async () => [offer]);
  let bookingQuery;
  t.mock.method(prisma.booking, 'findMany', async (args) => { bookingQuery = args; return []; });
  const result = await new OfferService().me(admin);
  assert.equal(bookingQuery.where.bookingSlots, undefined);
  assert.equal(bookingQuery.where.invoice.isFullPaid, true);
  assert.deepEqual(bookingQuery.where.refunds.none.status.in, ['APPROVED', 'PROCESSED']);
  assert.equal(result.progress[0].target, 3);
  assert.equal(result.progress[0].remainingBookings, 3);
  assert.equal(result.progress[0].freeBookingsEarned, 0);
});

test('owner-declared milestones count only bookings at their own turfs', async (t) => {
  const offer = storedOffer();
  offer.declaredBy = 'OWNER';
  offer.declaredById = 'owner';
  offer.eligibilityType = 'MINIMUM_BOOKINGS';
  offer.minimumBookings = 3;
  offer.benefitType = 'FREE_BOOKING';
  offer.details = [];
  t.mock.method(prisma.offer, 'findMany', async () => [offer]);
  let bookingQuery;
  t.mock.method(prisma.booking, 'findMany', async (args) => { bookingQuery = args; return []; });
  await new OfferService().me(admin);
  assert.equal(bookingQuery.where.bookingSlots.some.slot.turf.ownerId, 'owner');
});
