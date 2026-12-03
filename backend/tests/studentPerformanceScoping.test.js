import { test, describe, before, after } from 'node:test';
import assert from 'node:assert';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';
import studentRoutes from '../routes/student.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Student Performance - Multi-Tenant Security & Dynamic Scoping', () => {
  let server;
  let BASE_URL;
  let collegeAToken;
  let collegeBToken;

  let authUserAId;
  let authUserBId;
  let userAId;
  let userBId;
  let collegeAId;
  let collegeBId;
  let studentA1Id;
  let studentA2Id;
  let studentB1Id;

  const testSuffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const emailA = `college_a_${testSuffix}@pragati.edu`;
  const emailB = `college_b_${testSuffix}@pragati.edu`;
  const studentA1Name = `Dyn Student Placed ${testSuffix}`;
  const studentA2Name = `Dyn Student Eligible ${testSuffix}`;
  const studentB1Name = `Dyn Student Foreign ${testSuffix}`;
  const studentA1Enrollment = `ENR_A1_${testSuffix}`;
  const studentA2Enrollment = `ENR_A2_${testSuffix}`;

  before(async () => {
    const secret = process.env.JWT_SECRET || 'test_jwt_secret_pragati_2026';
    assert.ok(secret, 'JWT_SECRET must be available');

    // 1. Create dynamic auth_users and users
    const auARes = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'college', '$2b$10$dummyHashForTestOnly1234567890')
       RETURNING id;`,
      [emailA]
    );
    authUserAId = auARes.rows[0].id;

    const auBRes = await pool.query(
      `INSERT INTO auth_users (email, role, password_hash)
       VALUES ($1, 'college', '$2b$10$dummyHashForTestOnly1234567890')
       RETURNING id;`,
      [emailB]
    );
    authUserBId = auBRes.rows[0].id;

    const uARes = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'college', $2, 'Dynamic College Admin A')
       RETURNING id, email;`,
      [emailA, authUserAId]
    );
    userAId = uARes.rows[0].id;

    const uBRes = await pool.query(
      `INSERT INTO users (email, role, auth_user_id, full_name)
       VALUES ($1, 'college', $2, 'Dynamic College Admin B')
       RETURNING id, email;`,
      [emailB, authUserBId]
    );
    userBId = uBRes.rows[0].id;

    const cARes = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id, name;`,
      [`Dyn College Alpha ${testSuffix}`, authUserAId, emailA]
    );
    collegeAId = cARes.rows[0].id;
    const collegeAName = cARes.rows[0].name;

    const cBRes = await pool.query(
      `INSERT INTO colleges (name, user_id, email, status)
       VALUES ($1, $2, $3, 'approved')
       RETURNING id, name;`,
      [`Dyn College Beta ${testSuffix}`, authUserBId, emailB]
    );
    collegeBId = cBRes.rows[0].id;
    const collegeBName = cBRes.rows[0].name;

    // 2. Create dynamic student records
    // Student A1: College A, Placed, Batch 2024
    const sA1Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department,
         batch, semester, cgpa, placement_status, placed_at, package, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Information Technology', '2024', 8, 9.10, 'Placed', 'LALA COMPANY', '50 LPA', 'verified')
       RETURNING id;`,
      [studentA1Name, `student_a1_${testSuffix}@test.edu`, collegeAId, collegeAName, studentA1Enrollment]
    );
    studentA1Id = sA1Res.rows[0].id;

    // Student A2: College A, Eligible, Batch 2026
    const sA2Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department,
         batch, semester, cgpa, placement_status, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Information Technology', '2026', 6, 8.50, 'Eligible', 'verified')
       RETURNING id;`,
      [studentA2Name, `student_a2_${testSuffix}@test.edu`, collegeAId, collegeAName, studentA2Enrollment]
    );
    studentA2Id = sA2Res.rows[0].id;

    // Student B1: College B, Foreign
    const sB1Res = await pool.query(
      `INSERT INTO students (
         name, email, college_id, college, enrollment_no, department,
         batch, semester, cgpa, placement_status, status
       )
       VALUES ($1, $2, $3, $4, $5, 'Computer Science', '2024', 8, 8.80, 'Eligible', 'verified')
       RETURNING id;`,
      [studentB1Name, `student_b1_${testSuffix}@test.edu`, collegeBId, collegeBName, `ENR_B1_${testSuffix}`]
    );
    studentB1Id = sB1Res.rows[0].id;

    // 3. Issue signed JWT tokens (id/userId must be internal users.id; authUserId carries auth_users.id)
    collegeAToken = jwt.sign(
      { id: userAId, userId: userAId, authUserId: authUserAId, role: 'college', email: emailA },
      secret,
      { expiresIn: '1h' }
    );
    collegeBToken = jwt.sign(
      { id: userBId, userId: userBId, authUserId: authUserBId, role: 'college', email: emailB },
      secret,
      { expiresIn: '1h' }
    );

    // 4. Spin up ephemeral in-process Express server
    const app = express();
    app.use(express.json());
    app.use('/api/students', studentRoutes);

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    BASE_URL = `http://127.0.0.1:${address.port}/api`;
  });

  after(async () => {
    // Shutdown server and terminate idle keep-alive connections
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }

    // Clean up created test fixtures
    try {
      if (studentA1Id || studentA2Id || studentB1Id) {
        await pool.query('DELETE FROM students WHERE id = ANY($1::int[])', [
          [studentA1Id, studentA2Id, studentB1Id].filter(Boolean),
        ]);
      }
      if (collegeAId || collegeBId) {
        await pool.query('DELETE FROM colleges WHERE id = ANY($1::int[])', [
          [collegeAId, collegeBId].filter(Boolean),
        ]);
      }
      if (userAId || userBId) {
        await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [
          [userAId, userBId].filter(Boolean),
        ]);
      }
      if (authUserAId || authUserBId) {
        await pool.query('DELETE FROM auth_users WHERE id = ANY($1::int[])', [
          [authUserAId, authUserBId].filter(Boolean),
        ]);
      }
    } catch (cleanupErr) {
      console.warn('Cleanup error in studentPerformanceScoping test:', cleanupErr.message);
    }
  });

  test('1. Scoped student list: College caller receives ONLY its own students', async () => {
    const res = await fetch(`${BASE_URL}/students`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'data must be an array');

    const names = json.data.map((s) => s.name);
    assert.ok(names.includes(studentA1Name), 'Must contain Student A1');
    assert.ok(names.includes(studentA2Name), 'Must contain Student A2');
    assert.ok(!names.includes(studentB1Name), 'Must NOT contain College B student');
  });

  test('2. Search query: filter by student name returns specific match', async () => {
    const res = await fetch(`${BASE_URL}/students?search=${encodeURIComponent(studentA1Name)}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.data.length, 1);
    assert.strictEqual(json.data[0].name, studentA1Name);
    assert.strictEqual(json.data[0].enrollmentNo, studentA1Enrollment);
  });

  test('3. Batch filter: correctly differentiates cohorts', async () => {
    const res2024 = await fetch(`${BASE_URL}/students?batch=2024`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const json2024 = await res2024.json();
    const names2024 = json2024.data.map((s) => s.name);
    assert.ok(names2024.includes(studentA1Name));
    assert.ok(!names2024.includes(studentA2Name));

    const res2026 = await fetch(`${BASE_URL}/students?batch=2026`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const json2026 = await res2026.json();
    const names2026 = json2026.data.map((s) => s.name);
    assert.ok(names2026.includes(studentA2Name));
    assert.ok(!names2026.includes(studentA1Name));
  });

  test('4. Placement status filter: Placed vs Eligible candidates', async () => {
    const resPlaced = await fetch(`${BASE_URL}/students?placementStatus=Placed`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const jsonPlaced = await resPlaced.json();
    const namesPlaced = jsonPlaced.data.map((s) => s.name);
    assert.ok(namesPlaced.includes(studentA1Name));
    assert.ok(!namesPlaced.includes(studentA2Name));

    const resEligible = await fetch(`${BASE_URL}/students?placementStatus=Eligible`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const jsonEligible = await resEligible.json();
    const namesEligible = jsonEligible.data.map((s) => s.name);
    assert.ok(namesEligible.includes(studentA2Name));
    assert.ok(!namesEligible.includes(studentA1Name));
  });

  test('5. Detail endpoint GET /api/students/:id returns valid profile for authorized college', async () => {
    const res = await fetch(`${BASE_URL}/students/${studentA1Id}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.id, studentA1Id);
    assert.strictEqual(json.data.name, studentA1Name);
    assert.strictEqual(json.data.placedAt, 'LALA COMPANY');
    assert.strictEqual(json.data.package, '50 LPA');
    assert.strictEqual(parseFloat(json.data.cgpa), 9.10);
  });

  test('6. Security Tenant Isolation: College caller requesting foreign college student gets 403 Forbidden', async () => {
    // College A requests College B student
    const res = await fetch(`${BASE_URL}/students/${studentB1Id}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 403, 'Must reject foreign student access with 403 Forbidden');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.match(json.message, /Forbidden/i);
  });

  test('7. Security Sub-endpoints Isolation: Skills and Academic sub-routes enforce 403 on foreign student', async () => {
    const resSkills = await fetch(`${BASE_URL}/students/${studentB1Id}/skills`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(resSkills.status, 403, 'Foreign student skills must return 403');

    const resAcad = await fetch(`${BASE_URL}/students/${studentB1Id}/academic`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(resAcad.status, 403, 'Foreign student academic must return 403');
  });

  test('8. Non-existent student request returns 404 Not Found', async () => {
    const res = await fetch(`${BASE_URL}/students/99999999`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    assert.strictEqual(res.status, 404);
  });

  test('9. Single Source of Truth: List and Detail return identical data for dynamic student', async () => {
    const listRes = await fetch(`${BASE_URL}/students?search=${encodeURIComponent(studentA2Name)}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const listJson = await listRes.json();
    const listStudent = listJson.data.find((s) => s.id === studentA2Id);
    assert.ok(listStudent, 'Student A2 must be found in list query');

    const detailRes = await fetch(`${BASE_URL}/students/${studentA2Id}`, {
      headers: { Authorization: `Bearer ${collegeAToken}` },
    });
    const detailJson = await detailRes.json();
    const detailStudent = detailJson.data;

    assert.strictEqual(listStudent.name, detailStudent.name);
    assert.strictEqual(listStudent.enrollmentNo, detailStudent.enrollmentNo);
    assert.strictEqual(listStudent.batch, detailStudent.batch);
    assert.strictEqual(listStudent.semester, detailStudent.semester);
    assert.strictEqual(listStudent.placementStatus, detailStudent.placementStatus);
    assert.strictEqual(parseFloat(listStudent.cgpa), parseFloat(detailStudent.cgpa));
  });
});
