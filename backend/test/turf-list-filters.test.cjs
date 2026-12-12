const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  subscription: { findMany() {} },
  turf: { findMany() {}, count() {} },
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };
const { TurfService } = require('../dist/app/modules/turf/turf.service');

test('location and availability filters apply before pagination and counting', async (t) => {
  t.mock.method(prisma.subscription, 'findMany', async () => [{ userId: 'owner' }]);
  const find = t.mock.method(prisma.turf, 'findMany', async () => []);
  const count = t.mock.method(prisma.turf, 'count', async () => 0);
  await new TurfService().list(null, {
    date: '2030-01-02', page: 2, limit: 10, available: true,
    divisionId: 'division', districtId: 'district', thanaId: 'thana', areaId: 'area',
  });
  const { where, skip } = find.mock.calls[0].arguments[0];
  assert.equal(skip, 10);
  assert.deepEqual(where.area, { is: {
    id: 'area', thanaId: 'thana',
    thana: { is: { districtId: 'district', district: { is: { divisionId: 'division' } } } },
  } });
  assert.equal(where.slots.some.slotStatus, 'AVAILABLE');
  assert.equal(where.slots.some.active, true);
  assert.equal(where.slots.some.slotDate.equals.toISOString(), '2030-01-02T00:00:00.000Z');
  assert.deepEqual(count.mock.calls[0].arguments[0].where, where);
});
