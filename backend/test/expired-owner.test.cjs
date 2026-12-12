const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  session: { findFirst() {} },
  subscription: { findUnique() {} },
  subscriptionPlan: { findUnique() {} },
  $transaction() {},
};
const prismaPath = require.resolve('../dist/shared/prisma');
require.cache[prismaPath] = { id: prismaPath, filename: prismaPath, loaded: true, exports: prisma };
const { jwtUtils } = require('../dist/app/utils/jwt');
const { CheckAuthGuard } = require('../dist/common/guards/check-auth.guard');
const { SubscriptionStatus, UserRole, UserStatus } = require('../dist/generated/prisma/enums');
const { apiPrefix } = require('../dist/config').default;

test('expired owners can authenticate and renew but cannot access protected operations', async (t) => {
  const user = { id: 'owner', role: UserRole.ADMIN, status: UserStatus.ACTIVE, isDeleted: false, email: 'owner@example.test' };
  t.mock.method(prisma.session, 'findFirst', async () => ({
    user,
    createdAt: new Date(Date.now() - 1000),
    expiresAt: new Date(Date.now() + 60000),
  }));
  t.mock.method(prisma.subscription, 'findUnique', async () => ({ status: SubscriptionStatus.EXPIRED }));
  t.mock.method(jwtUtils, 'verifyToken', () => ({ success: true, data: { userId: user.id, role: user.role } }));

  const guard = new CheckAuthGuard({ getAllAndOverride: () => [] });
  const request = (method, path) => {
    const req = { method, path, cookies: { 'better-auth.session_token': 'session', accessToken: 'access' } };
    return {
      req,
      context: {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({ setHeader() {} }) }),
      },
    };
  };

  for (const [method, path] of [
    ['GET', `/${apiPrefix}/auth/me`],
    ['POST', `/${apiPrefix}/auth/logout`],
    ['GET', `/${apiPrefix}/owner-profile`],
    ['GET', `/${apiPrefix}/my-subscription`],
    ['GET', `/${apiPrefix}/subscription/history`],
    ['GET', `/${apiPrefix}/subscription-invoices/invoice-id/download`],
    ['POST', `/${apiPrefix}/sslcommerz/subscription/initiate`],
  ]) {
    const { context, req } = request(method, path);
    assert.equal(await guard.canActivate(context), true, `${method} ${path}`);
    assert.equal(req.user.userId, user.id);
  }

  await assert.rejects(
    guard.canActivate(request('POST', `/${apiPrefix}/bookings`).context),
    { statusCode: 403, message: 'Your subscription has expired. Renew your subscription to continue.' },
  );
  await assert.rejects(
    guard.canActivate(request('POST', `/${apiPrefix}/auth/me`).context),
    { statusCode: 403 },
  );
  for (const [method, path] of [
    ['POST', `/${apiPrefix}/subscription-invoices/invoice-id/download`],
    ['GET', `/${apiPrefix}/subscription-invoices/invoice-id/other/download`],
    ['GET', `/${apiPrefix}/subscription-invoices/invoice-id`],
  ]) {
    await assert.rejects(guard.canActivate(request(method, path).context), { statusCode: 403 });
  }

  prisma.subscription.findUnique.mock.mockImplementation(async () => ({ status: SubscriptionStatus.ACTIVE }));
  assert.equal(await guard.canActivate(request('POST', `/${apiPrefix}/bookings`).context), true);

  jwtUtils.verifyToken.mock.mockImplementation(() => ({ success: false }));
  await assert.rejects(guard.canActivate(request('GET', `/${apiPrefix}/auth/me`).context), { statusCode: 401 });
});

