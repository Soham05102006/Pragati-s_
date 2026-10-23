import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { verifyPassword } from '../utils/authPassword.js';

test('verifies correct password against bcrypt hash', async () => {
  const hash = await bcrypt.hash('Password123', 10);
  assert.equal(await verifyPassword('Password123', hash), true);
});

test('rejects case changes and wrong passwords against bcrypt hash', async () => {
  const hash = await bcrypt.hash('Password123', 10);
  assert.equal(await verifyPassword('password123', hash), false);
  assert.equal(await verifyPassword('PASSWORD123', hash), false);
  assert.equal(await verifyPassword('WrongPassword', hash), false);
  assert.equal(await verifyPassword('admin123', hash), false);
});

test('accepts exact plain-text legacy hashes and rejects mismatches', async () => {
  assert.equal(await verifyPassword('password', 'password'), true);
  assert.equal(await verifyPassword('Password123', 'Password123'), true);
  assert.equal(await verifyPassword('password123', 'Password123'), false);
  assert.equal(await verifyPassword('wrong', 'password'), false);
});

test('rejects non-string and missing inputs', async () => {
  assert.equal(await verifyPassword(null, '$2b$10$xyz'), false);
  assert.equal(await verifyPassword('test', null), false);
  assert.equal(await verifyPassword(12345, '$2b$10$xyz'), false);
});
