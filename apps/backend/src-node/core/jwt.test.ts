import test from 'node:test';
import assert from 'node:assert/strict';
import { signJwt, verifyJwt } from './jwt';

const SECRET = 'test_secret_at_least_32_characters_long';

test('signs and verifies a JWT payload', () => {
  const token = signJwt({ sub: 'user-1', role: 'ADMIN' }, SECRET, '15m');
  const payload = verifyJwt<{ sub: string; role: string; exp: number }>(token, SECRET);
  assert.equal(payload.sub, 'user-1');
  assert.equal(payload.role, 'ADMIN');
  assert.ok(payload.exp > Math.floor(Date.now() / 1000));
});

test('rejects a tampered JWT', () => {
  const token = signJwt({ sub: 'user-1' }, SECRET, '15m');
  const parts = token.split('.');
  assert.throws(() => verifyJwt(`${parts[0]}.${parts[1]}.invalid`, SECRET), /Invalid signature/);
});

test('rejects an expired JWT', () => {
  const token = signJwt({ sub: 'user-1' }, SECRET, -1);
  assert.throws(() => verifyJwt(token, SECRET), /Token expired/);
});
