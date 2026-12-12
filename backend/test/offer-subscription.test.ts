import { test } from 'node:test';
import assert from 'node:assert/strict';

// config/index.ts validates API_PREFIX on import, so provide it before any
// dynamic import of application modules (no .env is required for these tests).
process.env.API_PREFIX = process.env.API_PREFIX ?? 'api/v1';
process.env.NODE_ENV = process.env.NODE_ENV ?? 'test';

type Loaded = {
  OfferService: new () => any;
  enums: Record<string, Record<string, string>>;
  Prisma: { Decimal: any };
};

let cache: Loaded | null = null;
async function load(): Promise<Loaded> {
  if (cache) return cache;
  const offerMod = await import('../src/app/modules/offer/offer.service');
  const enums = await import('../src/generated/prisma/enums');
  const client = await import('../src/generated/prisma/client');
  cache = {
    OfferService: offerMod.OfferService as unknown as Loaded['OfferService'],
    enums: enums as unknown as Loaded['enums'],
    Prisma: client.Prisma as unknown as Loaded['Prisma'],
  };
  return cache;
}

const user = { userId: 'u1', role: 'USER', email: 'u@example.com' } as any;

function makeDb(opts: {
  plan?: any;
  offer?: any;
  usedByUser?: number;
  subscriptionCount?: number;
  bookingCount?: number;
}) {
  return {
    subscriptionPlan: { findUnique: async () => opts.plan ?? null },
    offer: { findFirst: async () => opts.offer ?? null },
    invoiceOffer: { count: async () => opts.usedByUser ?? 0 },
    subscription: { count: async () => opts.subscriptionCount ?? 0 },
    booking: { count: async () => opts.bookingCount ?? 0 },
  } as any;
}

function freeSubscriptionOffer(overrides: Record<string, any> = {}) {
  return {
    id: 'offer-1',
    code: 'FREESUB',
    benefitType: 'FREE_SUBSCRIPTION',
    eligibilityType: 'FIRST_SUBSCRIPTION',
    minimumFixedPeriod: null,
    freeSubscriptionMonths: 3,
    usageLimit: null,
    usageLimitPerUser: 1,
    usedCount: 0,
    details: [],
    ...overrides,
  };
}

const paidPlan = {
  active: true,
  prices: [{ id: 'price-1', period: 'MONTHLY', price: 500 }],
};

test('free-subscription offer resolves free months with zero discount', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  const resolved = await service.resolveSubscriptionOffer(
    user,
    'FREESUB',
    'plan-1',
    'MONTHLY',
    makeDb({ plan: paidPlan, offer: freeSubscriptionOffer() }),
  );
  assert.equal(resolved.benefit.benefitType, 'FREE_SUBSCRIPTION');
  assert.equal(resolved.benefit.freeSubscriptionMonths, 3);
  assert.equal(resolved.discount.toFixed(2), '0.00');
  assert.equal(resolved.subtotal.toFixed(2), '500.00');
});

test('free-subscription first-time eligibility rejects users with prior bookings', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(
        user,
        'FREESUB',
        'plan-1',
        'MONTHLY',
        makeDb({ plan: paidPlan, offer: freeSubscriptionOffer(), bookingCount: 1 }),
      ),
    /first-time/,
  );
});

test('free-subscription first-time eligibility rejects users with prior subscriptions', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(
        user,
        'FREESUB',
        'plan-1',
        'MONTHLY',
        makeDb({ plan: paidPlan, offer: freeSubscriptionOffer(), subscriptionCount: 1 }),
      ),
    /first-time/,
  );
});

test('minimum-months free subscription rejects too-short billing period', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  const offer = freeSubscriptionOffer({
    eligibilityType: 'MINIMUM_MONTHS_SUBSCRIPTION',
    minimumFixedPeriod: 'YEARLY',
  });
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(
        user,
        'FREESUB',
        'plan-1',
        'MONTHLY',
        makeDb({ plan: paidPlan, offer }),
      ),
    /minimum/,
  );
});

test('minimum-months free subscription accepts a sufficient billing period', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  const offer = freeSubscriptionOffer({
    eligibilityType: 'MINIMUM_MONTHS_SUBSCRIPTION',
    minimumFixedPeriod: 'MONTHLY',
  });
  const plan = { active: true, prices: [{ id: 'price-1', period: 'YEARLY', price: 5000 }] };
  const resolved = await service.resolveSubscriptionOffer(
    user,
    'FREESUB',
    'plan-1',
    'YEARLY',
    makeDb({ plan, offer }),
  );
  assert.equal(resolved.benefit.freeSubscriptionMonths, 3);
});

test('free-subscription offer enforces the usage limit', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  const offer = freeSubscriptionOffer({ usageLimit: 5, usedCount: 5 });
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(
        user,
        'FREESUB',
        'plan-1',
        'MONTHLY',
        makeDb({ plan: paidPlan, offer }),
      ),
    /usage limit/,
  );
});

test('free-subscription offer enforces the per-user limit', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(
        user,
        'FREESUB',
        'plan-1',
        'MONTHLY',
        makeDb({ plan: paidPlan, offer: freeSubscriptionOffer(), usedByUser: 1 }),
      ),
    /already used/,
  );
});

test('unknown offer code is rejected', async () => {
  const { OfferService } = await load();
  const service = new OfferService();
  await assert.rejects(
    () =>
      service.resolveSubscriptionOffer(user, 'NOPE', 'plan-1', 'MONTHLY', makeDb({ plan: paidPlan })),
    /Invalid offer code/,
  );
});

test('subscription discount percentage is applied and capped at subtotal', async () => {
  const { OfferService, Prisma } = await load();
  const service = new OfferService();
  const offer = freeSubscriptionOffer({
    benefitType: 'DISCOUNT',
    freeSubscriptionMonths: null,
    details: [
      { subscriptionPriceId: 'price-1', discountType: 'PERCENTAGE', discountValue: new Prisma.Decimal(10) },
    ],
  });
  const resolved = await service.resolveSubscriptionOffer(
    user,
    'FREESUB',
    'plan-1',
    'MONTHLY',
    makeDb({ plan: paidPlan, offer }),
  );
  assert.equal(resolved.benefit.benefitType, 'DISCOUNT');
  assert.equal(resolved.discount.toFixed(2), '50.00');
});

test('fixed subscription discount above subtotal is capped', async () => {
  const { OfferService, Prisma } = await load();
  const service = new OfferService();
  const offer = freeSubscriptionOffer({
    benefitType: 'DISCOUNT',
    freeSubscriptionMonths: null,
    details: [
      { subscriptionPriceId: 'price-1', discountType: 'FIXED', discountValue: new Prisma.Decimal(900) },
    ],
  });
  const resolved = await service.resolveSubscriptionOffer(
    user,
    'FREESUB',
    'plan-1',
    'MONTHLY',
    makeDb({ plan: paidPlan, offer }),
  );
  assert.equal(resolved.discount.toFixed(2), '500.00');
});

test('subscription duration math adds free bonus months and clamps month ends', async () => {
  const { enums } = await load();
  const { addSubscriptionMonths, subscriptionEndDate } = await import(
    '../src/app/utils/subscription-date.util'
  );

  // Jan 31 + 1 month clamps to Feb 28 (2026 is not a leap year).
  const clamped = addSubscriptionMonths(new Date(Date.UTC(2026, 0, 31)), 1);
  assert.equal(clamped.toISOString().slice(0, 10), '2026-02-28');

  // Monthly period (1) + 2 bonus months = 3 months from start.
  const extended = subscriptionEndDate(new Date(Date.UTC(2026, 0, 15)), enums.FixedPeriod.MONTHLY, 2);
  assert.equal(extended.toISOString().slice(0, 10), '2026-04-15');

  // Yearly period is 12 months.
  const yearly = subscriptionEndDate(new Date(Date.UTC(2026, 0, 15)), enums.FixedPeriod.YEARLY, 0);
  assert.equal(yearly.toISOString().slice(0, 10), '2027-01-15');
});