const { test } = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');

const prisma = {
  user: { findUnique() {}, update() {}, deleteMany() {} },
  ownerProfile: { create() {} },
};
const auth = { api: { signUpEmail() {}, sendVerificationOTP() {} } };
const tokenUtils = { getAccessToken: () => 'access', getRefreshToken: () => 'refresh' };

function mockModule(path, exports) {
  const resolved = require.resolve(path);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
mockModule('../dist/shared/prisma', prisma);
mockModule('../dist/app/lib/auth', { auth });
mockModule('../dist/app/utils/token', { tokenUtils });
mockModule('../dist/config/index', {});

const { AuthService } = require('../dist/app/modules/auth/auth.service');
const payload = { name: 'Test', email: 'test@example.test', password: 'password', role: 'owner' };
const signup = { token: null, user: { id: 'new-user', name: 'Test', email: payload.email, emailVerified: false } };

test('registration saves the owner profile before sending a verification OTP', async (t) => {
  const events = [];
  t.mock.method(auth.api, 'signUpEmail', async () => signup);
  t.mock.method(prisma.user, 'findUnique', async () => ({ id: signup.user.id }));
  t.mock.method(prisma.user, 'update', async (args) => { events.push(['update', args.data.role]); });
  t.mock.method(prisma.ownerProfile, 'create', async () => {
    events.push(['profile']);
    return { verificationStatus: 'CREATED' };
  });
  t.mock.method(auth.api, 'sendVerificationOTP', async (args) => { events.push(['otp', args.body]); });
  const result = await new AuthService().registerUser(payload);
  assert.equal(result.user.role, 'ADMIN');
  assert.deepEqual(events, [
    ['update', 'ADMIN'],
    ['profile'],
    ['otp', { email: payload.email, type: 'email-verification' }],
  ]);
});

test('duplicate signup never changes or authenticates an existing user', async (t) => {
  t.mock.method(auth.api, 'signUpEmail', async () => signup);
  t.mock.method(prisma.user, 'findUnique', async () => null);
  const update = t.mock.method(prisma.user, 'update', async () => {});
  const remove = t.mock.method(prisma.user, 'deleteMany', async () => {});
  const send = t.mock.method(auth.api, 'sendVerificationOTP', async () => {});
  await assert.rejects(new AuthService().registerUser(payload), { statusCode: 409 });
  assert.equal(update.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
  assert.deepEqual(send.mock.calls[0].arguments[0].body, { email: payload.email, type: 'email-verification' });
});

test('OTP delivery failure is surfaced without deleting the newly created user', async (t) => {
  t.mock.method(auth.api, 'signUpEmail', async () => signup);
  t.mock.method(prisma.user, 'findUnique', async () => ({ id: signup.user.id }));
  t.mock.method(prisma.user, 'update', async () => {});
  const remove = t.mock.method(prisma.user, 'deleteMany', async () => {});
  t.mock.method(auth.api, 'sendVerificationOTP', async () => { throw new Error('mail failed'); });
  await assert.rejects(new AuthService().registerUser({ ...payload, role: 'user' }), /mail failed/);
  assert.equal(remove.mock.callCount(), 0);
});

test('owner profile failure cleans up the new user and does not send an OTP', async (t) => {
  t.mock.method(auth.api, 'signUpEmail', async () => signup);
  t.mock.method(prisma.user, 'findUnique', async () => ({ id: signup.user.id }));
  t.mock.method(prisma.user, 'update', async () => {});
  t.mock.method(prisma.ownerProfile, 'create', async () => { throw new Error('profile failed'); });
  const remove = t.mock.method(prisma.user, 'deleteMany', async () => {});
  const send = t.mock.method(auth.api, 'sendVerificationOTP', async () => {});
  await assert.rejects(new AuthService().registerUser(payload), /profile failed/);
  assert.deepEqual(remove.mock.calls[0].arguments[0], { where: { id: signup.user.id } });
  assert.equal(send.mock.callCount(), 0);
});
