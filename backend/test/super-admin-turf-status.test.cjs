const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = { turf: { findUnique() {}, update() {} } };
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };

const { RequestMethod } = require('@nestjs/common');
const { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } = require('@nestjs/common/constants');
const { TurfController } = require('../dist/app/modules/turf/turf.controller');
const { TurfService } = require('../dist/app/modules/turf/turf.service');
const { CheckAuthGuard } = require('../dist/common/guards/check-auth.guard');
const { AUTH_ROLES_KEY } = require('../dist/common/decorators/auth-roles.decorator');
const { UserRole } = require('../dist/generated/prisma/enums');

test('super-admin status endpoint is guarded and delegates the request', async () => {
  const handler = TurfController.prototype.updateStatusForAdmin;
  assert.equal(Reflect.getMetadata(PATH_METADATA, handler), 'super-admin/turfs/:id/status');
  assert.equal(Reflect.getMetadata(METHOD_METADATA, handler), RequestMethod.PATCH);
  assert.deepEqual(Reflect.getMetadata(AUTH_ROLES_KEY, handler), [UserRole.SUPER_ADMIN]);
  assert.ok(Reflect.getMetadata(GUARDS_METADATA, handler).includes(CheckAuthGuard));

  let received;
  const controller = new TurfController({
    updateStatus: async (...args) => { received = args; return { id: args[0], status: args[1] }; },
  });
  let statusCode, response;
  const res = {
    status(code) { statusCode = code; return this; },
    json(body) { response = body; return this; },
  };
  await controller.updateStatusForAdmin('turf', 'ACTIVE', res);
  assert.deepEqual(received, ['turf', 'ACTIVE']);
  assert.equal(statusCode, 200);
  assert.equal(response.success, true);
  assert.deepEqual(response.data, { id: 'turf', status: 'ACTIVE' });
});

test('turf status accepts active and inactive and rejects invalid or missing turfs', async (t) => {
  let exists = true;
  t.mock.method(prisma.turf, 'findUnique', async () => exists ? { id: 'turf' } : null);
  const update = t.mock.method(prisma.turf, 'update', async ({ where, data }) => ({ id: where.id, ...data }));
  const service = new TurfService();
  for (const status of ['ACTIVE', 'INACTIVE']) {
    assert.deepEqual(await service.updateStatus('turf', status), { id: 'turf', status });
  }
  await assert.rejects(service.updateStatus('turf', 'REJECTED'), { statusCode: 400 });
  await assert.rejects(service.updateStatus('turf', undefined), { statusCode: 400 });
  exists = false;
  await assert.rejects(service.updateStatus('missing', 'ACTIVE'), { statusCode: 404 });
  assert.equal(update.mock.callCount(), 2);
});
