const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  subscription: { findUnique() {} },
  turf: { count() {}, create() {}, findFirst() {} },
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };

const { TurfService } = require('../dist/app/modules/turf/turf.service');
const { UserRole, SubscriptionStatus } = require('../dist/generated/prisma/enums');
const owner = { userId: 'owner', role: UserRole.ADMIN };
const payload = {
  name: 'Example turf',
  categoryId: 'sport',
  address: 'Example area',
  playingFormat: '5-a-side',
  establishedSince: '2020-01-01',
  latitude: 23.8,
  longitude: 90.4,
  areaId: 'area',
  defaultSlotPrice: 100,
  openingTime: 480,
  closingTime: 1200,
};

test('create requires an area and passes the selected area to Prisma', async (t) => {
  t.mock.method(prisma.subscription, 'findUnique', async () => ({
    status: SubscriptionStatus.ACTIVE,
    endDate: new Date(Date.now() + 60000),
    plan: { active: true, maxTurfs: 5 },
  }));
  t.mock.method(prisma.turf, 'count', async () => 0);
  const create = t.mock.method(prisma.turf, 'create', async ({ data }) => data);
  const service = new TurfService();

  await assert.rejects(service.create(owner, { ...payload, areaId: undefined }), {
    statusCode: 400,
    message: 'Area is required',
  });
  assert.equal(create.mock.callCount(), 0);
  const result = await service.create(owner, payload);
  assert.equal(result.areaId, 'area');
});

test('owner turf details include the area hierarchy for editing', async (t) => {
  const findFirst = t.mock.method(prisma.turf, 'findFirst', async () => ({ id: 'turf' }));
  await new TurfService().findMineById(owner, 'turf');
  assert.deepEqual(findFirst.mock.calls[0].arguments[0].include.area, {
    include: { thana: { include: { district: { include: { division: true } } } } },
  });
});
