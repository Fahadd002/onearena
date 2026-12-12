const { test } = require('node:test');
const assert = require('node:assert/strict');

const prisma = { user: { findUnique() {} } };
const email = { sendEmail() {} };
function mockModule(path, exports) {
  const resolved = require.resolve(path);
  require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports };
}
mockModule('../dist/shared/prisma', prisma);
mockModule('../dist/app/utils/email', email);
mockModule('../dist/config/index', {
  betterAuthUrl: 'http://localhost:4000',
  betterAuthtSecret: 'test-secret-with-at-least-32-characters',
  frontendOrigins: ['http://localhost:3000'],
});

const { auth } = require('../dist/app/lib/auth');
const otpPlugin = auth.options.plugins.find((plugin) => plugin.id === 'email-otp');

test('verification email is sent for an unverified user', async (t) => {
  t.mock.method(prisma.user, 'findUnique', async () => ({ name: 'Test', emailVerified: false }));
  const send = t.mock.method(email, 'sendEmail', async () => {});
  await otpPlugin.options.sendVerificationOTP({ email: 'test@example.test', otp: '123456', type: 'email-verification' });
  assert.equal(send.mock.callCount(), 1);
  assert.equal(send.mock.calls[0].arguments[0].to, 'test@example.test');
  assert.equal(send.mock.calls[0].arguments[0].templateData.otp, '123456');
});

test('verified or missing users do not receive verification email', async (t) => {
  const lookup = t.mock.method(prisma.user, 'findUnique', async () => ({ emailVerified: true }));
  const send = t.mock.method(email, 'sendEmail', async () => {});
  await otpPlugin.options.sendVerificationOTP({ email: 'test@example.test', otp: '123456', type: 'email-verification' });
  lookup.mock.mockImplementation(async () => null);
  await otpPlugin.options.sendVerificationOTP({ email: 'test@example.test', otp: '123456', type: 'email-verification' });
  assert.equal(send.mock.callCount(), 0);
});

test('email delivery failures are propagated', async (t) => {
  t.mock.method(prisma.user, 'findUnique', async () => ({ name: 'Test', emailVerified: false }));
  t.mock.method(email, 'sendEmail', async () => { throw new Error('mail failed'); });
  await assert.rejects(
    otpPlugin.options.sendVerificationOTP({ email: 'test@example.test', otp: '123456', type: 'email-verification' }),
    /mail failed/,
  );
});

test('password reset OTP is emailed to an existing user', async (t) => {
  t.mock.method(prisma.user, 'findUnique', async () => ({ name: 'Test' }));
  const send = t.mock.method(email, 'sendEmail', async () => {});
  await otpPlugin.options.sendVerificationOTP({ email: 'test@example.test', otp: '123456', type: 'forget-password' });
  assert.equal(send.mock.calls[0].arguments[0].templateName, 'forgetPassword');
});
