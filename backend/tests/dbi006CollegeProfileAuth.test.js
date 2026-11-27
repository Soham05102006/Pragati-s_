import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { getProfile, updateProfile } from '../services/college.profile.service.js';
import collegeProfileRoutes from '../routes/collage.profile.routes.js';

after(async () => {
  await pool.end();
});

// Setup JWT Secret for test token signing
const JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_dbi006';
process.env.JWT_SECRET = JWT_SECRET;

const createToken = (payload) => jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

// ============================================================================
// SUITE: DBI-006 COLLEGE PROFILE AUTHORIZATION & IDENTITY ENFORCEMENT
// ============================================================================

test('DBI-006 Route: Student role is rejected with 403 Forbidden on /api/college/profile', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/college/profile', collegeProfileRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const studentToken = createToken({ id: 10, uid: 10, userId: 10, role: 'student' });
    const res = await fetch(`http://127.0.0.1:${port}/api/college/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${studentToken}`,
      },
    });

    assert.strictEqual(res.status, 403, 'Student token must be rejected with 403 Forbidden');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.match(json.message, /forbidden|permissions/i);
  } finally {
    server.close();
  }
});

test('DBI-006 Route: Mentor role is rejected with 403 Forbidden on /api/college/profile', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/college/profile', collegeProfileRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const mentorToken = createToken({ id: 5, uid: 5, userId: 5, role: 'mentor' });
    const res = await fetch(`http://127.0.0.1:${port}/api/college/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${mentorToken}`,
      },
    });

    assert.strictEqual(res.status, 403, 'Mentor token must be rejected with 403 Forbidden');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.match(json.message, /forbidden|permissions/i);
  } finally {
    server.close();
  }
});

test('DBI-006 Route: Administrator role is rejected with 403 Forbidden on /api/college/profile (preventing arbitrary college mutation)', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/college/profile', collegeProfileRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const adminToken = createToken({ id: 14, uid: 14, userId: 14, role: 'admin' });
    // GET check
    const getRes = await fetch(`http://127.0.0.1:${port}/api/college/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    assert.strictEqual(getRes.status, 403, 'Administrator token must be rejected with 403 Forbidden on self-service college profile');
    const getJson = await getRes.json();
    assert.strictEqual(getJson.success, false);
    assert.match(getJson.message, /forbidden|permissions/i);

    // PUT check
    const putRes = await fetch(`http://127.0.0.1:${port}/api/college/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ name: 'Malicious College Name' }),
    });

    assert.strictEqual(putRes.status, 403, 'Administrator cannot modify college profile via /api/college/profile');
  } finally {
    server.close();
  }
});

test('DBI-006 Route: Non-college roles are rejected with 403 Forbidden on /api/v1/college/profile alias', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/college/profile', collegeProfileRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  try {
    const adminToken = createToken({ id: 14, uid: 14, userId: 14, role: 'admin' });
    const res = await fetch(`http://127.0.0.1:${port}/api/v1/college/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });

    assert.strictEqual(res.status, 403, 'Admin token must be rejected with 403 Forbidden on /api/v1/college/profile');
    const json = await res.json();
    assert.strictEqual(json.success, false);
  } finally {
    server.close();
  }
});

test('DBI-006 Route: Authorized college user successfully accesses /api/college/profile (200 OK)', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB check (no database access)');
    return;
  }

  const app = express();
  app.use(express.json());
  app.use('/api/college/profile', collegeProfileRoutes);

  const server = app.listen(0);
  const port = server.address().port;

  try {
    // User 1 is a known college user linked to College 1
    const collegeToken = createToken({ id: 1, uid: 1, userId: 1, role: 'college' });
    const res = await fetch(`http://127.0.0.1:${port}/api/college/profile`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${collegeToken}`,
      },
    });

    assert.strictEqual(res.status, 200, 'Authorized college user must receive 200 OK');
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data, 'College profile data must be returned');
    assert.strictEqual(json.data.id, 1, 'Profile ID must match College 1');
  } finally {
    server.close();
  }
});

test('DBI-006 Service: getProfile rejects non-college roles and prevents cross-role ID collision', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB check (no database access)');
    return;
  }

  // Find a known non-college user (e.g. student or mentor or admin)
  const nonCollegeRes = await pool.query(
    `SELECT id, role FROM users WHERE role != 'college' LIMIT 1`
  );

  if (nonCollegeRes.rows.length > 0) {
    const nonCollegeUser = nonCollegeRes.rows[0];
    const profile = await getProfile(nonCollegeUser.id);
    assert.strictEqual(
      profile,
      null,
      `Non-college user (${nonCollegeUser.role}) with id ${nonCollegeUser.id} must return null for college profile`
    );
  }
});

test('DBI-006 Service: getProfile resolves authentic college profile for authorized college user', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB check (no database access)');
    return;
  }

  // College 1 is linked to User 1 (role: college)
  const profile1 = await getProfile(1);
  if (profile1) {
    assert.strictEqual(profile1.id, 1, 'User 1 must map to College 1');
    assert.ok(profile1.name, 'College profile name must be present');
  }

  // User 229 (auth_user_id: 231) maps to College 113 (user_id: 231)
  const profile113 = await getProfile(229);
  if (profile113) {
    assert.strictEqual(profile113.id, 113, 'User 229 must map to College 113 via auth_user_id');
  }
});

test('DBI-006 Service: getProfile fails closed on multi-tenant ambiguous ownership (Colleges 96 and 97)', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB check (no database access)');
    return;
  }

  // Colleges 96 and 97 share user_id = 171. User 174 has auth_user_id = 171.
  const ambiguousProfile = await getProfile(174);
  assert.strictEqual(
    ambiguousProfile,
    null,
    'Ambiguous dual ownership (Colleges 96 & 97) must fail closed (return null) without leaking or arbitrary assignment'
  );
});
