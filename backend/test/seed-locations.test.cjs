const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const prisma = {
  area: { deleteMany() {} },
  thana: { deleteMany() {} },
  district: { deleteMany() {} },
  division: { deleteMany() {}, create() {} },
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };
const { seedLocations } = require('../dist/app/helpers/seed');

test('missing location dataset warns and preserves existing records', async (t) => {
  t.mock.method(fs, 'readFileSync', () => { throw Object.assign(new Error('missing'), { code: 'ENOENT' }); });
  const warn = t.mock.method(console, 'warn', () => {});
  const deletes = ['area', 'thana', 'district', 'division'].map((model) =>
    t.mock.method(prisma[model], 'deleteMany', async () => assert.fail('locations must not be deleted')));
  await seedLocations();
  assert.match(warn.mock.calls[0].arguments[0], /skipping locations and preserving existing records/);
  assert.ok(deletes.every((method) => method.mock.callCount() === 0));
});

test('other dataset read failures still fail the seed', async (t) => {
  t.mock.method(fs, 'readFileSync', () => { throw Object.assign(new Error('permission denied'), { code: 'EACCES' }); });
  t.mock.method(console, 'error', () => {});
  await assert.rejects(seedLocations(), { code: 'EACCES' });
});
