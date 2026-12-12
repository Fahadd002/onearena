const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('reflect-metadata');

const prisma = {
  offer: {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    count: async () => 0,
    create: async (args) => ({ id: 'offer-1', ...args.data }),
    update: async (args) => ({ id: args.where.id, ...args.data }),
    updateMany: async () => ({ count: 1 }),
  },
  offerBenefit: { deleteMany: async () => {}, createMany: async () => {} },
  offerEligibility: { deleteMany: async () => {}, create: async () => {} },
  offerSpecificUser: { deleteMany: async () => {} },
  offerTurf: { deleteMany: async () => {} },
  offerRedemption: {
    count: async () => 0,
    findFirst: async () => null,
    create: async (args) => ({ id: 'redemption-1', ...args.data }),
    update: async (args) => args.data,
  },
  invoiceOffer: { count: async () => 0, create: async (args) => args.data },
  turf: { count: async () => 0 },
  subscriptionPlan: { findUnique: async () => null },
  subscription: { count: async () => 0 },
  booking: { count: async () => 0 },
  $transaction: async (value) => Array.isArray(value) ? Promise.all(value) : value(prisma),
  $executeRaw: async () => 1,
};

const resolved = require.resolve('../dist/shared/prisma');
require.cache[resolved] = {
  id: resolved,
  filename: resolved,
  loaded: true,
  exports: { __esModule: true, default: prisma },
};

const { OfferService } = require('../dist/app/modules/offer/offer.service');

const superAdmin = { userId: 'sa', role: 'SUPER_ADMIN', email: 'sa@test.local' };
const owner = { userId: 'owner', role: 'ADMIN', email: 'owner@test.local' };

const baseDiscountOffer = () => ({
  code: 'SAVE20',
  name: 'Subscription discount',
  description: 'Test offer',
  audience: 'OWNER',
  scope: 'SUBSCRIPTION',
  startsAt: new Date('2026-01-01T00:00:00Z'),
  expiresAt: new Date('2026-12-31T23:59:59Z'),
  usageLimit: 100,
  usageLimitPerUser: 2,
  isAutomatic: false,
  status: 'DRAFT',
  benefits: [{
    benefitType: 'DISCOUNT',
    discountType: 'PERCENTAGE',
    discountValue: 20,
  }],
  eligibility: [{ type: 'ALL_USERS' }],
});

test('SUPER_ADMIN owner subscription declaration is accepted', async () => {
  prisma.offer.create = async (args) => ({ id: 'offer-1', ...args.data });
  const result = await new OfferService().create(superAdmin, baseDiscountOffer());
  assert.equal(result.id, 'offer-1');
  assert.equal(result.scope, 'SUBSCRIPTION');
});

test('SUPER_ADMIN cannot declare subscription offers for users', async () => {
  const data = { ...baseDiscountOffer(), audience: 'USER' };
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('SUPER_ADMIN cannot declare booking offers for owners', async () => {
  const data = { ...baseDiscountOffer(), audience: 'OWNER', scope: 'BOOKING' };
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('OWNER cannot declare subscription offers', async () => {
  await assert.rejects(
    new OfferService().create(owner, baseDiscountOffer()),
    (error) => error.statusCode === 403,
  );
});

test('OWNER booking offer requires at least one turf', async () => {
  const data = {
    ...baseDiscountOffer(),
    audience: 'USER',
    scope: 'BOOKING',
  };
  await assert.rejects(
    new OfferService().create(owner, data),
    (error) => error.statusCode === 400,
  );
});

test('OWNER cannot select turfs outside ownership', async () => {
  const data = {
    ...baseDiscountOffer(),
    audience: 'USER',
    scope: 'BOOKING',
    turfIds: ['turf-owned', 'turf-other'],
  };
  prisma.turf.count = async () => 1;
  await assert.rejects(
    new OfferService().create(owner, data),
    (error) => error.statusCode === 403,
  );
  prisma.turf.count = async () => 0;
});

test('OWNER can declare an offer for owned turf', async () => {
  const data = {
    ...baseDiscountOffer(),
    audience: 'USER',
    scope: 'BOOKING',
    turfIds: ['turf-owned'],
  };
  prisma.turf.count = async () => 1;
  const result = await new OfferService().create(owner, data);
  assert.equal(result.declaredById, 'owner');
  prisma.turf.count = async () => 0;
});

test('percentage discounts are capped at 100', async () => {
  const data = baseDiscountOffer();
  data.benefits[0].discountValue = 101;
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('discount values must be positive', async () => {
  const data = baseDiscountOffer();
  data.benefits[0].discountType = 'FIXED';
  data.benefits[0].discountValue = 0;
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('gift requires name and positive quantity', async () => {
  const data = baseDiscountOffer();
  data.benefits = [{
    benefitType: 'GIFT',
    giftName: '',
    giftQuantity: 0,
  }];
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('free booking requires positive count', async () => {
  const data = baseDiscountOffer();
  data.benefits = [{
    benefitType: 'FREE_BOOKING',
    freeBookingCount: 0,
  }];
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('free subscription requires positive duration', async () => {
  const data = baseDiscountOffer();
  data.benefits = [{
    benefitType: 'FREE_SUBSCRIPTION',
    freeSubscriptionMonths: 0,
  }];
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('expiry before start is rejected', async () => {
  const data = baseDiscountOffer();
  data.expiresAt = new Date('2025-01-01T00:00:00Z');
  await assert.rejects(
    new OfferService().create(superAdmin, data),
    (error) => error.statusCode === 400,
  );
});

test('public code lookup normalizes uppercase codes', async () => {
  let received;
  prisma.offer.findFirst = async (args) => {
    received = args;
    return null;
  };
  const result = await new OfferService().publicByCode(' welcome20 ');
  assert.equal(result, null);
  assert.equal(received.where.code, 'WELCOME20');
  prisma.offer.findFirst = async () => null;
});

test('subscription offer validation applies percentage discount', async () => {
  prisma.subscriptionPlan.findUnique = async () => ({
    id: 'plan',
    active: true,
    prices: [{ id: 'price', period: 'MONTHLY', price: '1000.00' }],
  });
  prisma.offer.findFirst = async () => ({
    id: 'offer',
    code: 'SAVE20',
    name: 'Save',
    description: '20 percent',
    scope: 'SUBSCRIPTION',
    audience: 'OWNER',
    status: 'ACTIVE',
    startsAt: new Date(),
    expiresAt: null,
    usageLimit: 10,
    usedCount: 0,
    usageLimitPerUser: 1,
    benefitType: 'DISCOUNT',
    discountValue: '20.00',
    details: [{
      id: 'detail',
      discountType: 'PERCENTAGE',
      subscriptionPriceId: 'price',
    }],
    eligibilityType: 'MINIMUM_MONTHS_SUBSCRIPTION',
    specificUsers: [],
  });
  prisma.offerRedemption.count = async () => 0;
  const result = await new OfferService().resolveSubscriptionOffer(
    superAdmin,
    'SAVE20',
    'plan',
    'MONTHLY',
  );
  assert.equal(result.discount.toFixed(2), '200.00');
  prisma.offer.findFirst = async () => null;
  prisma.subscriptionPlan.findUnique = async () => null;
});

test('subscription offer validation rejects total usage limit', async () => {
  prisma.subscriptionPlan.findUnique = async () => ({
    id: 'plan',
    active: true,
    prices: [{ id: 'price', period: 'MONTHLY', price: '1000.00' }],
  });
  prisma.offer.findFirst = async () => ({
    id: 'offer',
    code: 'LIMIT',
    usageLimit: 1,
    usedCount: 1,
    usageLimitPerUser: 1,
    benefits: [],
    eligibility: [],
    specificUsers: [],
  });
  await assert.rejects(
    new OfferService().resolveSubscriptionOffer(superAdmin, 'LIMIT', 'plan', 'MONTHLY'),
    (error) => error.statusCode === 400,
  );
  prisma.offer.findFirst = async () => null;
  prisma.subscriptionPlan.findUnique = async () => null;
});

test('reservation rejects existing active redemption', async () => {
  const tx = {
    offer: { findUnique: async () => ({ id: 'offer', status: 'ACTIVE', usageLimit: 10, usedCount: 0, benefits: [] }) },
    offerRedemption: {
      findFirst: async () => ({ id: 'existing', status: 'APPLIED', reservedUntil: null }),
      update: async () => {},
    },
  };
  await assert.rejects(
    new OfferService().reserveOffer(tx, 'offer', 'user'),
    (error) => error.statusCode === 409,
  );
});

test('expired reservation is expired and can be recreated', async () => {
  let updated;
  const tx = {
    offer: { findUnique: async () => ({ id: 'offer', status: 'ACTIVE', usageLimit: null, usedCount: 0, benefits: [] }) },
    offerRedemption: {
      findFirst: async () => ({
        id: 'expired',
        status: 'RESERVED',
        reservedUntil: new Date(Date.now() - 60_000),
      }),
      update: async (args) => { updated = args.data; },
      create: async (args) => ({ id: 'new', ...args.data }),
    },
  };
  const result = await new OfferService().reserveOffer(tx, 'offer', 'user');
  assert.equal(updated.status, 'EXPIRED');
  assert.equal(result.id, 'new');
});

test('invoice snapshot stores immutable typed values', async () => {
  const tx = {
    offer: { findUnique: async () => ({
      id: 'offer',
      name: 'Immutable name',
      code: 'SAVE',
      declaredBy: 'SUPER_ADMIN',
      declaredById: 'sa',
      audience: 'OWNER',
      scope: 'SUBSCRIPTION',
      startsAt: new Date('2026-01-01'),
      expiresAt: new Date('2026-12-31'),
    }) },
    invoiceOffer: { create: async (args) => args.data },
  };
  const { Prisma } = require('../dist/generated/prisma/client');
  const snapshot = await new OfferService().createInvoiceSnapshot(tx, {
    invoiceId: 'invoice',
    offerId: 'offer',
    redemptionId: 'redemption',
    benefit: {
      benefitType: 'DISCOUNT',
      discountType: 'FIXED',
      discountValue: '400.00',
    },
    subtotal: new Prisma.Decimal('1000.00'),
    discountAmount: new Prisma.Decimal('400.00'),
  });
  assert.equal(snapshot.offerName, 'Immutable name');
  assert.equal(snapshot.discountAmount.toFixed(2), '400.00');
  assert.equal(snapshot.snapshot.discountAmount, '400.00');
  assert.equal(snapshot.snapshot.offer.name, 'Immutable name');
});

test('migration is additive and preserves legacy coupon and invoice tables', () => {
  const migrationsRoot = 'prisma/migrations';
  const migrationFiles = fs.readdirSync(migrationsRoot, { recursive: true })
    .filter((path) => typeof path === 'string' && path.endsWith('migration.sql'))
    .map((path) => fs.readFileSync(`${migrationsRoot}/${path}`, 'utf8'))
    .join('\n');
  assert.doesNotMatch(migrationFiles, /DROP TABLE "coupon"/);
  assert.doesNotMatch(migrationFiles, /DROP TABLE "coupon_detail"/);
  assert.doesNotMatch(migrationFiles, /DROP COLUMN "couponDetailId"/);
  assert.match(migrationFiles, /ALTER TABLE "offer" DROP COLUMN IF EXISTS "isAutomatic"/);
});

test('migration uses deterministic duplicate-safe insert guards', () => {
  const cleanupMigration = 'prisma/migrations/20261201153000_remove_automatic_offer/migration.sql';
  assert.equal(fs.existsSync(cleanupMigration), true);
  const sql = fs.readFileSync(cleanupMigration, 'utf8');
  assert.match(sql, /ALTER TABLE "offer" DROP COLUMN IF EXISTS "isAutomatic"/);
  assert.match(sql, /OfferStatusSimple/);
});
