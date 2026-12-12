const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { registerRateLimiters } = require('../dist/app/middlewares/rateLimiter');

async function withServer(run) {
  const app = express();
  registerRateLimiters(app, 'api/v1');
  app.post('/api/v1/auth/login', (req, res) => res.sendStatus(req.headers['x-test-success'] ? 200 : 401));
  app.post('/api/v1/sslcommerz/subscription/initiate', (_req, res) => res.sendStatus(200));
  app.post('/api/v1/sslcommerz/subscription/ipn', (_req, res) => res.sendStatus(200));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test('login limits failed attempts, not successful logins', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 6; i++) {
      const response = await fetch(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'x-test-success': '1' } });
      assert.equal(response.status, 200);
    }
    for (let i = 0; i < 5; i++) {
      const response = await fetch(`${base}/api/v1/auth/login`, { method: 'POST' });
      assert.equal(response.status, 401);
    }
    const blocked = await fetch(`${base}/api/v1/auth/login`, { method: 'POST' });
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    assert.deepEqual(await blocked.json(), {
      success: false,
      message: 'Too many login attempts. Please try again later.',
      meta: null,
      data: null,
    });
  });
});

test('checkout is limited separately without consuming the IPN payment quota', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 10; i++) {
      const response = await fetch(`${base}/api/v1/sslcommerz/subscription/initiate`, { method: 'POST' });
      assert.equal(response.status, 200);
    }
    const blocked = await fetch(`${base}/api/v1/sslcommerz/subscription/initiate`, { method: 'POST' });
    assert.equal(blocked.status, 429);
    const ipn = await fetch(`${base}/api/v1/sslcommerz/subscription/ipn`, { method: 'POST' });
    assert.equal(ipn.status, 200);
  });
});

test('in-memory counters are independent for each backend instance', async () => {
  await withServer(async (first) => {
    await withServer(async (second) => {
      for (let i = 0; i < 5; i++) {
        assert.equal((await fetch(`${first}/api/v1/auth/login`, { method: 'POST' })).status, 401);
      }
      assert.equal((await fetch(`${first}/api/v1/auth/login`, { method: 'POST' })).status, 429);
      assert.equal((await fetch(`${second}/api/v1/auth/login`, { method: 'POST' })).status, 401);
    });
  });
});
