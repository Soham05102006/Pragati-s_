import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import { pool } from '../config/db.js';
import { resolveUserIntId } from '../utils/userResolver.js';
import mentorRoutes from '../routes/mentor.routes.js';
import contentRoutes from '../routes/content.routes.js';
import collegeDashboardRoutes from '../routes/college.dashboard.routes.js';
import errorMiddleware from '../middleware/errorMiddleware.js';

describe('Live Frontend Integration Bug Fixes Regression Suite', () => {
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const secret = process.env.JWT_SECRET || 'test_jwt_secret_pragati_2026';

  let server;
  let baseUrl;
  let adminIds = {};
  let mentorIds = {};
  let emptyCollegeIds = {};
  let populatedCollegeIds = {};
  let createdStudentIds = [];

  async function createUserFixture({ role, name }) {
    const email = `livefix_${role}_${suffix}_${Math.random().toString(36).slice(2, 6)}@pragati.test`;
    const au = await pool.query(
      `INSERT INTO auth_users (email, password_hash, role)
       VALUES ($1, '$2b$10$dummyHashForTestOnly1234567890', $2)
       RETURNING id, uuid_id`,
      [email, role]
    );
    const u = await pool.query(
      `INSERT INTO users (auth_user_id, email, role, full_name, username)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [au.rows[0].id, email, role, name, email.split('@')[0]]
    );
    return {
      authUserId: au.rows[0].id,
      uuidId: au.rows[0].uuid_id,
      userId: u.rows[0].id,
      email,
    };
  }

  before(async () => {
    adminIds = await createUserFixture({ role: 'admin', name: 'LiveFix Admin' });
    mentorIds = await createUserFixture({ role: 'mentor', name: 'LiveFix Mentor' });
    await pool.query(
      `INSERT INTO mentors (user_id, bio, expertise_tags, status, verified, is_active)
       VALUES ($1, 'Bio', ARRAY['Node.js'], 'active', true, true)`,
      [mentorIds.userId]
    );

    emptyCollegeIds = await createUserFixture({ role: 'college', name: 'Empty College' });
    const cEmpty = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status, departments)
       VALUES ($1, $2, $3, 'approved', ARRAY['Computer Science'])
       RETURNING id`,
      [`Empty College ${suffix}`, emptyCollegeIds.authUserId, emptyCollegeIds.email]
    );
    emptyCollegeIds.collegeId = cEmpty.rows[0].id;

    populatedCollegeIds = await createUserFixture({ role: 'college', name: 'Populated College' });
    const cPop = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status, departments)
       VALUES ($1, $2, $3, 'approved', ARRAY['Computer Science'])
       RETURNING id, name`,
      [`Populated College ${suffix}`, populatedCollegeIds.authUserId, populatedCollegeIds.email]
    );
    populatedCollegeIds.collegeId = cPop.rows[0].id;

    // Insert placed students with mixed/non-numeric package strings that previously crashed ::numeric
    for (const [idx, pkg] of ['5.5 - 7.5 LPA', 'Rs. 6.0 L.P.A.', '.', 'N.A.', '12 LPA'].entries()) {
      const s = await pool.query(
        `INSERT INTO students (name, email, college_id, college, enrollment_no, department, batch, cgpa, placement_status, placed_at, package, status)
         VALUES ($1, $2, $3, $4, $5, 'Computer Science', '2026', 8.5, 'Placed', 'Acme Corp', $6, 'verified')
         RETURNING id`,
        [
          `Pkg Student ${idx} ${suffix}`,
          `pkg_${idx}_${suffix}@pragati.test`,
          populatedCollegeIds.collegeId,
          cPop.rows[0].name,
          `ENR_PKG_${idx}_${suffix}`,
          pkg,
        ]
      );
      createdStudentIds.push(s.rows[0].id);
    }

    const app = express();
    app.use(express.json());
    app.use('/api/mentor/content', contentRoutes);
    app.use('/api/mentor', mentorRoutes);
    app.use('/api/mentor', contentRoutes);
    app.use('/api/college/dashboard', collegeDashboardRoutes);
    app.use(errorMiddleware);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    try {
      if (createdStudentIds.length) {
        await pool.query(`DELETE FROM students WHERE id = ANY($1::int[])`, [createdStudentIds]);
      }
      const cIds = [emptyCollegeIds.collegeId, populatedCollegeIds.collegeId].filter(Boolean);
      if (cIds.length) {
        await pool.query(`DELETE FROM colleges WHERE id = ANY($1::int[])`, [cIds]);
      }
      if (mentorIds.userId) {
        await pool.query(`DELETE FROM mentors WHERE user_id = $1`, [mentorIds.userId]);
      }
      const uIds = [adminIds.userId, mentorIds.userId, emptyCollegeIds.userId, populatedCollegeIds.userId].filter(Boolean);
      if (uIds.length) {
        await pool.query(`DELETE FROM users WHERE id = ANY($1::int[])`, [uIds]);
      }
      const aIds = [adminIds.authUserId, mentorIds.authUserId, emptyCollegeIds.authUserId, populatedCollegeIds.authUserId].filter(Boolean);
      if (aIds.length) {
        await pool.query(`DELETE FROM auth_users WHERE id = ANY($1::int[])`, [aIds]);
      }
    } catch (err) {
      console.warn('Cleanup warning in liveIntegrationBugFixes test:', err.message);
    }
  });

  test('1. userResolver resolves UUID auth_users.uuid_id to internal users.id cleanly', async () => {
    const resolved = await resolveUserIntId(mentorIds.uuidId);
    assert.strictEqual(resolved, mentorIds.userId);
  });

  test('2. GET /api/mentor/dashboard allows active mentor with UUID userId claim and blocks admin/college with 403', async () => {
    const mentorToken = jwt.sign(
      { id: mentorIds.userId, uid: mentorIds.userId, userId: mentorIds.uuidId, role: 'mentor', email: mentorIds.email },
      secret,
      { expiresIn: '1h' }
    );
    const adminToken = jwt.sign(
      { id: adminIds.userId, uid: adminIds.userId, userId: adminIds.uuidId, role: 'admin', email: adminIds.email },
      secret,
      { expiresIn: '1h' }
    );
    const collegeToken = jwt.sign(
      { id: emptyCollegeIds.userId, uid: emptyCollegeIds.userId, userId: emptyCollegeIds.uuidId, role: 'college', email: emptyCollegeIds.email },
      secret,
      { expiresIn: '1h' }
    );

    const mRes = await fetch(`${baseUrl}/mentor/dashboard`, {
      headers: { Authorization: `Bearer ${mentorToken}` },
    });
    assert.strictEqual(mRes.status, 200);
    const mJson = await mRes.json();
    assert.strictEqual(mJson.success, true);

    const aRes = await fetch(`${baseUrl}/mentor/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(aRes.status, 403);

    const cRes = await fetch(`${baseUrl}/mentor/dashboard`, {
      headers: { Authorization: `Bearer ${collegeToken}` },
    });
    assert.strictEqual(cRes.status, 403);
  });

  test('3. GET /api/college/dashboard succeeds for empty state and non-numeric student package formats', async () => {
    const emptyToken = jwt.sign(
      { id: emptyCollegeIds.userId, uid: emptyCollegeIds.userId, userId: emptyCollegeIds.uuidId, role: 'college', email: emptyCollegeIds.email },
      secret,
      { expiresIn: '1h' }
    );
    const popToken = jwt.sign(
      { id: populatedCollegeIds.userId, uid: populatedCollegeIds.userId, userId: populatedCollegeIds.uuidId, role: 'college', email: populatedCollegeIds.email },
      secret,
      { expiresIn: '1h' }
    );

    const emptyRes = await fetch(`${baseUrl}/college/dashboard`, {
      headers: { Authorization: `Bearer ${emptyToken}` },
    });
    assert.strictEqual(emptyRes.status, 200);
    const emptyJson = await emptyRes.json();
    assert.strictEqual(emptyJson.success, true);
    assert.strictEqual(emptyJson.data.overview.totalStudents, 0);

    const popRes = await fetch(`${baseUrl}/college/dashboard`, {
      headers: { Authorization: `Bearer ${popToken}` },
    });
    assert.strictEqual(popRes.status, 200);
    const popJson = await popRes.json();
    assert.strictEqual(popJson.success, true);
    assert.strictEqual(popJson.data.overview.totalStudents, 5);
    assert.strictEqual(popJson.data.placementAnalytics.totalPlacements, 5);
    // Average across valid leading numbers (5.5, 6.0, 12) = 7.83
    assert.ok(Math.abs(popJson.data.placementAnalytics.averagePackage - 7.83) < 0.05);
  });

  test('4. Frontend fixes: ToastContainer removed from App.jsx, companyService debug logs removed, SafeResponsiveContainer wired', () => {
    const appSrc = fs.readFileSync(path.join(__dirname, '../../frontend/src/App.jsx'), 'utf8');
    assert.ok(!appSrc.includes('ToastContainer'), 'App.jsx must not mount mentor ToastContainer globally');

    const mentorLayoutSrc = fs.readFileSync(
      path.join(__dirname, '../../frontend/src/features/mentor/components/layout/MentorLayout.jsx'),
      'utf8'
    );
    assert.ok(mentorLayoutSrc.includes('<ToastContainer />'), 'MentorLayout must render ToastContainer');

    const companySvcSrc = fs.readFileSync(
      path.join(__dirname, '../../frontend/src/features/admin/services/companyService.js'),
      'utf8'
    );
    assert.ok(!companySvcSrc.includes('Admin API Response:'), 'companyService must not log raw Admin API responses');
    assert.ok(companySvcSrc.includes('coalesceCompanyGet'), 'companyService must coalesce overlapping GET calls');

    const safeChartSrc = fs.readFileSync(
      path.join(__dirname, '../../frontend/src/components/common/SafeResponsiveContainer.jsx'),
      'utf8'
    );
    assert.ok(safeChartSrc.includes('ResizeObserver') && safeChartSrc.includes('ResponsiveContainer'));
  });
});
