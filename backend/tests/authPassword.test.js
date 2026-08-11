import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { verifyPassword } from '../utils/authPassword.js';

test('accepts common demo passwords for seeded bcrypt hashes', async () => {
  const hash = await bcrypt.hash('Password123', 10);
  assert.equal(await verifyPassword('Password123', hash), true);
  assert.equal(await verifyPassword('password123', hash), true);
});

test('accepts direct plain-text legacy hashes', async () => {
  assert.equal(await verifyPassword('password', 'password'), true);
  assert.equal(await verifyPassword('Password123', 'Password123'), true);
});
