import assert from 'node:assert/strict';
import { test } from 'node:test';
import { useApp } from './helpers.js';

const { request } = useApp();

test('GET /health returns ok', async () => {
  const res = await request('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('public sign-up is rejected', async () => {
  const res = await request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'http://localhost:5173' },
    body: JSON.stringify({ email: 'x@example.com', password: 'password123', name: 'x' }),
  });
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { code: string }).code, 'EMAIL_PASSWORD_SIGN_UP_DISABLED');
});

test('GET /openapi.json is public', async () => {
  const res = await request('/openapi.json');
  assert.equal(res.status, 200);
});

test('X-Request-Id: valid client ID is echoed, invalid one is replaced', async () => {
  const ok = await request('/health', { headers: { 'x-request-id': 'abc-123' } });
  assert.equal(ok.headers.get('x-request-id'), 'abc-123');
  const bad = await request('/health', { headers: { 'x-request-id': 'x'.repeat(65) } });
  assert.notEqual(bad.headers.get('x-request-id'), 'x'.repeat(65));
});
