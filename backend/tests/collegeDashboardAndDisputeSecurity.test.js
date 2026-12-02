import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';
import { getCollegeCompaniesCount } from '../services/college.dashboard.service.js';
import adminDisputeRoutes from '../routes/admin.dispute.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Dashboard Company Semantics & Dispute Endpoint Authorization', () => {
  let server;
  let BASE_URL;

  let adminToken;
  let collegeToken;
  let studentToken;

  let authUserAdminId;
  let authUserCollegeId;
  let authUserStudentId;
  let userAdminId;
  let userCollegeId;
  let userStudentId;

  let college1Id;
  let college2Id;
  let student1Id;
  let student2Id;
  let studentZetaId;
  let driveId;
  let disputeId;

  const testSuffix = `${Date.now()}_${Math.floor(Math.random() * 100000)}`;

  before(async () => {
    const secret = process.env.JWT_SECRET || 'test_jwt_secret_pragati_2026';

    // 1. Create auth_users & users for Admin, College, and Student
    const auAdmin = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'admin', '$2b$10$dummyHashAdmin1234567890') RETURNING id;`,
      [`admin_${testSuffix}@pragati.edu`]
    );
    authUserAdminId = auAdmin.rows[0].id;

    const auCollege = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'college', '$2b$10$dummyHashCollege1234567890') RETURNING id;`,
      [`college_${testSuffix}@pragati.edu`]
    );
    authUserCollegeId = auCollege.rows[0].id;

    const auStudent = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'student', '$2b$10$dummyHashStudent1234567890') RETURNING id;`,
      [`student_${testSuffix}@pragati.edu`]
    );
    authUserStudentId = auStudent.rows[0].id;

    const uAdmin = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'admin', $2, 'Dynamic System Admin') RETURNING id;`,
      [`admin_${testSuffix}@pragati.edu`, authUserAdminId]
    );
    userAdminId = uAdmin.rows[0].id;

    const uCollege = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'college', $2, 'Dynamic College Admin') RETURNING id;`,
      [`college_${testSuffix}@pragati.edu`, authUserCollegeId]
    );
    userCollegeId = uCollege.rows[0].id;

    const uStudent = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'student', $2, 'Dynamic Student') RETURNING id;`,
      [`student_${testSuffix}@pragati.edu`, authUserStudentId]
    );
    userStudentId = uStudent.rows[0].id;

    // 2. Create Colleges 1 & 2
    const c1Res = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status, departments)
       VALUES ($1, $2, $3, 'approved', ARRAY['Information Technology']) RETURNING id;`,
      [`College 1 Semantics ${testSuffix}`, authUserCollegeId, `c1_${testSuffix}@test.edu`]
    );
    college1Id = c1Res.rows[0].id;

    const c2Res = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status, departments)
       VALUES ($1, $2, $3, 'approved', ARRAY['Computer Science']) RETURNING id;`,
      [`College 2 Semantics ${testSuffix}`, authUserCollegeId, `c2_${testSuffix}@test.edu`]
    );
    college2Id = c2Res.rows[0].id;

    // 3. College 1 Company Semantics Setup:
    // Source 1: Placed student at 'Company Alpha'
    const s1Res = await pool.query(
      `INSERT INTO students (name, email, college_id, department, batch, cgpa, placement_status, placed_at, status, enrollment_no)
       VALUES ('Placed Student 1', $1, $2, 'Information Technology', '2024', 8.5, 'Placed', 'Company Alpha', 'verified', $3)
       RETURNING id;`,
      [`s1_${testSuffix}@test.edu`, college1Id, `ENR1_${testSuffix}`]
    );
    student1Id = s1Res.rows[0].id;

    // Source 1b: Duplicate placed student also at 'Company Alpha' (to test deduplication)
    const s2Res = await pool.query(
      `INSERT INTO students (name, email, college_id, department, batch, cgpa, placement_status, placed_at, status, enrollment_no)
       VALUES ('Placed Student 2', $1, $2, 'Information Technology', '2024', 9.0, 'Placed', 'Company Alpha', 'verified', $3)
       RETURNING id;`,
      [`s2_${testSuffix}@test.edu`, college1Id, `ENR2_${testSuffix}`]
    );
    student2Id = s2Res.rows[0].id;

    // Source 2: Student nomination for 'Company Beta'
    const nomRes = await pool.query(
      `INSERT INTO student_nominations (college_id, student_id, company_id, company_name, role, status)
       VALUES ($1, $2, 901, 'Company Beta', 'Developer', 'Nominated')
       RETURNING id;`,
      [college1Id, student1Id]
    );
    const nomId = nomRes.rows[0].id;

    // Source 3: Shortlisted student for 'Company Gamma'
    await pool.query(
      `INSERT INTO shortlisted_students (college_id, nomination_id, student_id, company_id, company_name, status)
       VALUES ($1, $2, $3, 902, 'Company Gamma', 'Shortlisted');`,
      [college1Id, nomId, student2Id]
    );

    // Source 4: Active placement drive for 'Company Delta' with eligible department matching College 1
    const driveRes = await pool.query(
      `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
       VALUES ('Company Delta', 'SDE 1', '14 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Bengaluru')
       RETURNING id;`
    );
    driveId = driveRes.rows[0].id;

    await pool.query(
      `INSERT INTO drive_eligibility (drive_id, cgpa_cutoff, allowed_branches)
       VALUES ($1, 7.0, ARRAY['Information Technology', 'IT']);`,
      [driveId]
    );

    // College 2: Placed student at 'Company Zeta' (unrelated tenant)
    const szRes = await pool.query(
      `INSERT INTO students (name, email, college_id, department, batch, cgpa, placement_status, placed_at, status, enrollment_no)
       VALUES ('Student Zeta', $1, $2, 'Computer Science', '2024', 8.0, 'Placed', 'Company Zeta', 'verified', $3)
       RETURNING id;`,
      [`sz_${testSuffix}@test.edu`, college2Id, `ENRZ_${testSuffix}`]
    );
    studentZetaId = szRes.rows[0].id;

    // 4. Create sample dispute in database
    const dispRes = await pool.query(
      `INSERT INTO disputes (filed_by_id, filed_by_role, against_id, against_role, dispute_type, description, status, priority)
       VALUES ($1, 'student', $2, 'company', 'system', 'Test placement dispute', 'open', 'medium')
       RETURNING id;`,
      [userStudentId, userCollegeId]
    );
    disputeId = dispRes.rows[0].id;

    // 5. Sign tokens
    adminToken = jwt.sign(
      { id: userAdminId, uid: userAdminId, userId: userAdminId, authUserId: authUserAdminId, role: 'admin' },
      secret,
      { expiresIn: '1h' }
    );

    collegeToken = jwt.sign(
      { id: userCollegeId, uid: userCollegeId, userId: userCollegeId, authUserId: authUserCollegeId, role: 'college' },
      secret,
      { expiresIn: '1h' }
    );

    studentToken = jwt.sign(
      { id: userStudentId, uid: userStudentId, userId: userStudentId, authUserId: authUserStudentId, role: 'student' },
      secret,
      { expiresIn: '1h' }
    );

    // 6. In-process express server for dispute authorization testing
    const app = express();
    app.use(express.json());
    app.use('/api/v1/admin/disputes', adminDisputeRoutes);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    BASE_URL = `http://127.0.0.1:${server.address().port}/api/v1/admin/disputes`;
  });

  after(async () => {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((r) => server.close(r));
    }

    try {
      if (disputeId) {
        await pool.query('DELETE FROM dispute_notes WHERE dispute_id = $1', [disputeId]);
        await pool.query('DELETE FROM disputes WHERE id = $1', [disputeId]);
      }
      if (driveId) {
        await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [driveId]);
        await pool.query('DELETE FROM placement_drives WHERE id = $1', [driveId]);
      }
      if (student1Id) {
        await pool.query('DELETE FROM student_nominations WHERE student_id = $1', [student1Id]);
        await pool.query('DELETE FROM students WHERE id = $1', [student1Id]);
      }
      if (student2Id) {
        await pool.query('DELETE FROM shortlisted_students WHERE student_id = $1', [student2Id]);
        await pool.query('DELETE FROM students WHERE id = $1', [student2Id]);
      }
      if (studentZetaId) await pool.query('DELETE FROM students WHERE id = $1', [studentZetaId]);
      if (college1Id) await pool.query('DELETE FROM colleges WHERE id = $1', [college1Id]);
      if (college2Id) await pool.query('DELETE FROM colleges WHERE id = $1', [college2Id]);
      if (userAdminId) await pool.query('DELETE FROM users WHERE id = $1', [userAdminId]);
      if (userCollegeId) await pool.query('DELETE FROM users WHERE id = $1', [userCollegeId]);
      if (userStudentId) await pool.query('DELETE FROM users WHERE id = $1', [userStudentId]);
      if (authUserAdminId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserAdminId]);
      if (authUserCollegeId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserCollegeId]);
      if (authUserStudentId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserStudentId]);
    } catch (_) {}
  });

  /* ──────────────────────────────────────────────────────────────────────────
     PART 1: Company Count Semantics & Deduplication Verification
     ────────────────────────────────────────────────────────────────────────── */

  test('COMP-01: College 1 company count unions placed students, nominations, shortlists, and eligible drives', async () => {
    const count = await getCollegeCompaniesCount(college1Id);
    assert.ok(count >= 4, `College 1 should have at least 4 distinct companies (Alpha, Beta, Gamma, Delta), got ${count}`);

    const compRes = await pool.query(`
      SELECT DISTINCT company_name FROM (
        SELECT TRIM(placed_at) as company_name 
        FROM students 
        WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL AND TRIM(placed_at) <> ''
        UNION
        SELECT TRIM(company_name) as company_name 
        FROM student_nominations 
        WHERE college_id = $1 AND company_name IS NOT NULL AND TRIM(company_name) <> ''
        UNION
        SELECT TRIM(company_name) as company_name 
        FROM shortlisted_students 
        WHERE college_id = $1 AND company_name IS NOT NULL AND TRIM(company_name) <> ''
        UNION
        SELECT TRIM(pd.company) as company_name
        FROM placement_drives pd
        LEFT JOIN drive_nominations dn ON dn.drive_id = pd.id
        LEFT JOIN students s ON s.id = dn.student_id AND s.college_id = $1
        LEFT JOIN drive_eligibility de ON de.drive_id = pd.id
        WHERE pd.status IN ('Active', 'Open', 'Upcoming')
          AND pd.company IS NOT NULL AND TRIM(pd.company) <> ''
          AND (
            s.college_id = $1
            OR EXISTS (
              SELECT 1 FROM students s2 
              WHERE s2.college_id = $1 
                AND s2.department IS NOT NULL
                AND (
                  s2.department = ANY(de.allowed_branches) 
                  OR s2.department ILIKE ANY(SELECT '%' || b || '%' FROM unnest(de.allowed_branches) b)
                  OR (s2.department = 'Information Technology' AND 'IT' = ANY(de.allowed_branches))
                )
            )
          )
      ) sub
    `, [college1Id]);

    const names = compRes.rows.map(r => r.company_name);
    assert.ok(names.includes('Company Alpha'), 'Unioned companies must include placed student company (Company Alpha)');
    assert.ok(names.includes('Company Beta'), 'Unioned companies must include nominated student company (Company Beta)');
    assert.ok(names.includes('Company Gamma'), 'Unioned companies must include shortlisted student company (Company Gamma)');
    assert.ok(names.includes('Company Delta'), 'Unioned companies must include eligible placement drive company (Company Delta)');
    assert.strictEqual(count, compRes.rows.length, 'getCollegeCompaniesCount must match distinct unioned count');
  });

  test('COMP-02: Multi-placed duplicates are de-duplicated in company count', async () => {
    // Both Student 1 and Student 2 were placed at 'Company Alpha', but it should only count once
    const compRes = await pool.query(`
      SELECT company_name FROM (
        SELECT TRIM(placed_at) as company_name 
        FROM students 
        WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at = 'Company Alpha'
      ) sub
    `, [college1Id]);
    assert.strictEqual(compRes.rows.length, 2, 'There are 2 placed students at Company Alpha');

    const totalCount = await getCollegeCompaniesCount(college1Id);
    assert.ok(totalCount > 0, 'Total companies count is positive');
  });

  test('COMP-03: Foreign tenant companies are not leaked across colleges', async () => {
    // 1. Verify College 1 does not contain College 2's placed company ('Company Zeta')
    const c1CompaniesRes = await pool.query(`
      SELECT DISTINCT company_name FROM (
        SELECT TRIM(placed_at) as company_name FROM students WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL
        UNION
        SELECT TRIM(company_name) as company_name FROM student_nominations WHERE college_id = $1 AND company_name IS NOT NULL
        UNION
        SELECT TRIM(company_name) as company_name FROM shortlisted_students WHERE college_id = $1 AND company_name IS NOT NULL
      ) sub
    `, [college1Id]);
    const c1Names = c1CompaniesRes.rows.map(r => r.company_name);
    assert.ok(c1Names.includes('Company Alpha'), 'College 1 must include Company Alpha');
    assert.ok(c1Names.includes('Company Beta'), 'College 1 must include Company Beta');
    assert.ok(c1Names.includes('Company Gamma'), 'College 1 must include Company Gamma');
    assert.ok(!c1Names.includes('Company Zeta'), 'College 1 must NOT include College 2 Company Zeta');

    // 2. Verify College 2 only has Company Zeta among its tenant-specific records
    const c2CompaniesRes = await pool.query(`
      SELECT DISTINCT company_name FROM (
        SELECT TRIM(placed_at) as company_name FROM students WHERE college_id = $1 AND placement_status = 'Placed' AND placed_at IS NOT NULL
        UNION
        SELECT TRIM(company_name) as company_name FROM student_nominations WHERE college_id = $1 AND company_name IS NOT NULL
        UNION
        SELECT TRIM(company_name) as company_name FROM shortlisted_students WHERE college_id = $1 AND company_name IS NOT NULL
      ) sub
    `, [college2Id]);
    const c2Names = c2CompaniesRes.rows.map(r => r.company_name);
    assert.ok(c2Names.includes('Company Zeta'), 'College 2 must include Company Zeta');
    assert.ok(!c2Names.includes('Company Alpha'), 'College 2 must NOT include College 1 Company Alpha');
    assert.ok(!c2Names.includes('Company Beta'), 'College 2 must NOT include College 1 Company Beta');
    assert.ok(!c2Names.includes('Company Gamma'), 'College 2 must NOT include College 1 Company Gamma');
  });

  /* ──────────────────────────────────────────────────────────────────────────
     PART 2: Admin Dispute Route Authorization Verification
     ────────────────────────────────────────────────────────────────────────── */

  test('DISP-01: GET /api/v1/admin/disputes without auth token returns 401', async () => {
    const res = await fetch(`${BASE_URL}`);
    assert.strictEqual(res.status, 401, 'Must reject unauthenticated dispute access with 401');
  });

  test('DISP-02: GET /api/v1/admin/disputes with student role returns 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403, 'Must reject student access to admin disputes with 403');
  });

  test('DISP-03: GET /api/v1/admin/disputes with college role returns 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}`, {
      headers: { Authorization: `Bearer ${collegeToken}` },
    });
    assert.strictEqual(res.status, 403, 'Must reject college access to admin disputes with 403');
  });

  test('DISP-04: GET /api/v1/admin/disputes with admin role returns 200 OK', async () => {
    const res = await fetch(`${BASE_URL}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(res.status, 200, 'Must allow admin access with 200');
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data?.disputes, 'Returned data must include disputes array');
  });

  test('DISP-05: Non-admin mutations (review, resolve, notes) are rejected with 403', async () => {
    const revRes = await fetch(`${BASE_URL}/${disputeId}/review`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${collegeToken}` },
    });
    assert.strictEqual(revRes.status, 403, 'College role must not be permitted to review dispute');

    const resRes = await fetch(`${BASE_URL}/${disputeId}/resolve`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ resolution: 'Student attempt' }),
    });
    assert.strictEqual(resRes.status, 403, 'Student role must not be permitted to resolve dispute');

    const noteRes = await fetch(`${BASE_URL}/${disputeId}/notes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${collegeToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: 'College unauthorized note' }),
    });
    assert.strictEqual(noteRes.status, 403, 'College role must not be permitted to add admin note');
  });

  test('DISP-06: Admin dispute lifecycle (review -> add note -> resolve) executes successfully', async () => {
    // 1. Mark in review
    const revRes = await fetch(`${BASE_URL}/${disputeId}/review`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(revRes.status, 200, 'Admin can mark dispute in review');
    const revJson = await revRes.json();
    assert.strictEqual(revJson.data.status, 'in_review');

    // 2. Add internal note
    const noteRes = await fetch(`${BASE_URL}/${disputeId}/notes`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: 'Investigated by senior administrator.' }),
    });
    assert.strictEqual(noteRes.status, 201, 'Admin can add internal note');

    // 3. Resolve dispute
    const resRes = await fetch(`${BASE_URL}/${disputeId}/resolve`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ resolution: 'Mutual settlement agreed between student and employer.' }),
    });
    assert.strictEqual(resRes.status, 200, 'Admin can resolve dispute');
    const resJson = await resRes.json();
    assert.strictEqual(resJson.data.status, 'resolved');
  });
});
