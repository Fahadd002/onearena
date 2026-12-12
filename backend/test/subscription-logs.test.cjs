const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  subscriptionLog: {
    findMany() {},
    count() {},
  },
  subscription: { findUnique() {} },
  subscriptionPlan: { findMany() {} },
  $transaction() {},
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };
const { SubscriptionService } = require('../dist/app/modules/subscription/subscription.service');
const { SubscriptionController } = require('../dist/app/modules/subscription/subscription.controller');
const { InvoiceController } = require('../dist/app/modules/invoice/invoice.controller');
const { AUTH_ROLES_KEY } = require('../dist/common/decorators/auth-roles.decorator');
const { GUARDS_METADATA } = require('@nestjs/common/constants');
const { CheckAuthGuard } = require('../dist/common/guards/check-auth.guard');
const { UserRole } = require('../dist/generated/prisma/enums');

test('subscription logs are searchable, paginated, and include owner and optional invoice data', async (t) => {
  let query;
  let countQuery;
  const rows = [{ id: 'log', subscription: { user: { name: 'Owner', email: 'owner@example.test', phoneNumber: null, ownerProfile: { companyName: 'Company', bussinessEmail: 'business@example.test', contactNumber: '01700000000' } }, plan: { name: 'Current plan' } }, invoice: null }];
  t.mock.method(prisma.subscriptionLog, 'findMany', (args) => { query = args; return Promise.resolve(rows); });
  t.mock.method(prisma.subscriptionLog, 'count', (args) => { countQuery = args; return Promise.resolve(21); });
  t.mock.method(prisma, '$transaction', (queries) => Promise.all(queries));
  const service = new SubscriptionService({});
  const result = await service.getAllSubscriptionLogs({ page: 2, limit: 10, search: ' owner ' });
  assert.equal(query.skip, 10);
  assert.equal(query.take, 10);
  assert.equal(query.where.OR[0].subscription.user.name.contains, 'owner');
  assert.deepEqual(countQuery.where, query.where);
  assert.equal(query.select.invoice.select.id, true);
  assert.equal(query.select.subscription.select.user.select.ownerProfile.select.companyName, true);
  assert.equal(query.select.subscription.select.user.select.ownerProfile.select.bussinessEmail, true);
  assert.equal(query.select.subscription.select.user.select.ownerProfile.select.contactNumber, true);
  assert.ok(query.where.OR.some((condition) => condition.subscription?.user?.ownerProfile?.contactNumber?.contains === 'owner'));
  assert.ok(query.where.OR.some((condition) => condition.subscription?.user?.ownerProfile?.bussinessEmail?.contains === 'owner'));
  assert.ok(query.where.OR.some((condition) => condition.subscription?.user?.phoneNumber?.contains === 'owner'));
  assert.equal(result.data[0].subscription.user.ownerProfile.contactNumber, '01700000000');
  assert.equal(result.data[0].subscription.user.ownerProfile.bussinessEmail, 'business@example.test');
  assert.equal(result.data[0].subscription.user.email, 'owner@example.test');
  assert.deepEqual(result, { data: rows, meta: { page: 2, limit: 10, total: 21, totalPages: 3 } });
  await service.getAllSubscriptionLogs({ page: -1, limit: 500 });
  assert.equal(query.skip, 0);
  assert.equal(query.take, 100);
});

test('owner history returns every log for the authenticated owner', async (t) => {
  const logs = [
    { id: 'one', startDate: new Date('2026-01-01'), endDate: new Date('2026-02-01'), invoice: { id: 'one' } },
    { id: 'two', startDate: new Date('2026-01-01'), endDate: new Date('2026-02-01'), invoice: { id: 'two' } },
  ];
  let subscriptionQuery;
  let logQuery;
  t.mock.method(prisma.subscription, 'findUnique', async (args) => { subscriptionQuery = args; return { id: 'sub' }; });
  t.mock.method(prisma.subscriptionLog, 'findMany', async (args) => { logQuery = args; return logs; });
  const service = new SubscriptionService({});
  const history = await service.getSubscriptionHistory({ userId: 'owner' });
  assert.deepEqual(history, logs.map((log) => ({ ...log, purchasedPlan: null })));
  assert.deepEqual(subscriptionQuery.where, { userId: 'owner' });
  assert.deepEqual(logQuery.where, { subscriptionId: 'sub' });
  assert.deepEqual(logQuery.include.invoice.include.payments.where, { method: 'SSL_COMMERZ' });
  assert.deepEqual(logQuery.include.subscription, { select: { plan: { select: { id: true, name: true } } } });
  prisma.subscription.findUnique.mock.mockImplementation(async () => null);
  assert.deepEqual(await service.getSubscriptionHistory({ userId: 'unknown' }), []);
});

test('owner history resolves legacy plan from its SSLCommerz payment reference', async (t) => {
  const log = {
    id: 'legacy',
    purchasedPlanId: null,
    purchasedPlan: null,
    action: 'SUBSCRIBED',
    invoice: { payments: [{ reference: 'sslcommerz:plan-id' }] },
    subscription: { plan: { id: 'current-plan', name: 'Current plan' } },
  };
  t.mock.method(prisma.subscription, 'findUnique', async () => ({ id: 'sub' }));
  t.mock.method(prisma.subscriptionLog, 'findMany', async () => [log]);
  const plans = t.mock.method(prisma.subscriptionPlan, 'findMany', async () => [
    { id: 'plan-id', name: 'Original plan' },
  ]);
  const history = await new SubscriptionService({}).getSubscriptionHistory({ userId: 'owner' });
  assert.equal(plans.mock.calls[0].arguments[0].where.id.in[0], 'plan-id');
  assert.deepEqual(history[0].purchasedPlan, { id: 'plan-id', name: 'Original plan' });
});

test('log and invoice routes require appropriate authentication', () => {
  for (const [handler, roles] of [
    [SubscriptionController.prototype.getAllSubscriptionLogs, [UserRole.SUPER_ADMIN]],
    [InvoiceController.prototype.downloadSubscriptionInvoice, [UserRole.SUPER_ADMIN, UserRole.ADMIN]],
    [SubscriptionController.prototype.getHistory, [UserRole.ADMIN]],
  ]) {
    assert.deepEqual(Reflect.getMetadata(AUTH_ROLES_KEY, handler), roles);
    assert.ok(Reflect.getMetadata(GUARDS_METADATA, handler).includes(CheckAuthGuard));
  }
});
