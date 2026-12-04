import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import errorMiddleware from '../middleware/errorMiddleware.js';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:5000';

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(body)}`);
  const token = body.token || body.data?.token;
  assert.ok(token, `Missing token for ${email}`);
  return token;
}

after(async () => {
  await pool.end();
});

test('errorMiddleware maps PostgreSQL 23514 check_violation to 409 Conflict', () => {
  let statusCode = null;
  let jsonBody = null;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      jsonBody = payload;
      return this;
    },
  };

  errorMiddleware(
    {
      code: '23514',
      message: 'Cross-college department assignment rejected: student college_id=3 cannot reference department 120 (college_id=2)',
    },
    {},
    res,
    () => {},
  );

  assert.equal(statusCode, 409);
  assert.equal(jsonBody.success, false);
  assert.match(jsonBody.message, /Cross-college department assignment rejected/);
});

test('Company PATCH /api/v1/company/candidates/:id enforces academic identity protection & allows valid score edits', async () => {
  const companyToken = await login('recruiter@techcorp.com', 'Pragati123');
  const studentToken = await login('student@pragati.com', 'Pragati123');

  // Ensure TechCorp has an active drive and student@pragati.com has a candidate row
  const driveRes = await fetch(`${BASE_URL}/api/v1/company/drives`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${companyToken}`,
    },
    body: JSON.stringify({
      title: 'API Guard Test Drive',
      role: 'Backend Engineer',
      package: '10 LPA',
      location: 'Remote',
      workMode: 'Remote',
      deadline: '2026-12-31',
      department: 'Engineering',
      skills: 'Node.js, PostgreSQL',
      description: 'API verification drive',
    }),
  });
  const driveBody = await driveRes.json();
  assert.equal(driveRes.status, 201, `Create drive failed: ${JSON.stringify(driveBody)}`);
  const driveId = driveBody.data?.driveId || driveBody.data?.id || driveBody.drive?.id || driveBody.id;
  assert.ok(driveId, `Missing driveId in ${JSON.stringify(driveBody)}`);

  let sdpId = null;
  try {
    const applyRes = await fetch(`${BASE_URL}/api/student/placement/drives/${driveId}/apply`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const applyBody = await applyRes.json();
    assert.equal(applyRes.status, 201, `Apply failed: ${JSON.stringify(applyBody)}`);
    sdpId = applyBody.application?.id || applyBody.data?.id;
    if (!sdpId) {
      const sdpLookup = await pool.query(
        'SELECT id FROM student_drive_progress WHERE drive_id = $1 ORDER BY id DESC LIMIT 1',
        [driveId],
      );
      sdpId = sdpLookup.rows[0]?.id;
    }
    assert.ok(sdpId, 'Expected student_drive_progress row to exist');

    const beforeStudent = await pool.query(
      "SELECT id, name, college_id, department_id FROM students WHERE email = 'student@pragati.com'",
    );
    const stu = beforeStudent.rows[0];

    // 1. Valid candidate score edit succeeds with 200
    const validRes = await fetch(`${BASE_URL}/api/v1/company/candidates/${sdpId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${companyToken}`,
      },
      body: JSON.stringify({ score: 88 }),
    });
    const validBody = await validRes.json();
    assert.equal(validRes.status, 200, `Expected 200 on valid score edit, got ${validRes.status}: ${JSON.stringify(validBody)}`);
    assert.equal(Number(validBody.candidate.score), 88);

    // 2. Explicit college_id / department_id mutation is rejected with 403
    const crossIdRes = await fetch(`${BASE_URL}/api/v1/company/candidates/${sdpId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${companyToken}`,
      },
      body: JSON.stringify({ college_id: 3, department_id: 120, score: 90 }),
    });
    assert.equal(crossIdRes.status, 403);

    // 3. Name or college tampering is rejected with 403
    const tamperRes = await fetch(`${BASE_URL}/api/v1/company/candidates/${sdpId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${companyToken}`,
      },
      body: JSON.stringify({ name: 'Tampered Name', college: 'Other College', score: 90 }),
    });
    assert.equal(tamperRes.status, 403);

    // 4. Student academic identity in DB remained untouched
    const afterStudent = await pool.query(
      'SELECT id, name, college_id, department_id FROM students WHERE id = $1',
      [stu.id],
    );
    assert.deepEqual(afterStudent.rows[0], stu);

    // 5. DB integrity trigger trg_students_department_ownership still blocks cross-college assignment with 23514
    await assert.rejects(
      () => pool.query('UPDATE students SET college_id = 3 WHERE id = $1', [stu.id]),
      (err) => err.code === '23514' && /Cross-college department assignment rejected/.test(err.message),
    );
  } finally {
    if (sdpId) {
      await pool.query('DELETE FROM student_drive_progress WHERE id = $1', [sdpId]);
    }
    await pool.query('DELETE FROM recruitment_drives WHERE id = $1', [driveId]);
  }
});

test('College POST /api/college/nominations succeeds for namespaced rec_<id> recruitment drive', async () => {
  const companyToken = await login('recruiter@techcorp.com', 'Pragati123');
  const collegeToken = await login('college@demo.edu', 'Pragati123');

  const driveRes = await fetch(`${BASE_URL}/api/v1/company/drives`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${companyToken}`,
    },
    body: JSON.stringify({
      title: 'College Nomination Rec Drive',
      role: 'QA Engineer',
      package: '8 LPA',
      location: 'Pune',
      workMode: 'Hybrid',
      deadline: '2026-12-31',
      department: 'Engineering',
      skills: 'Playwright, SQL',
      description: 'Nomination sync verification drive',
    }),
  });
  const driveBody = await driveRes.json();
  assert.equal(driveRes.status, 201);
  const driveId = driveBody.data?.driveId || driveBody.data?.id || driveBody.drive?.id || driveBody.id;
  assert.ok(driveId, `Missing driveId in ${JSON.stringify(driveBody)}`);

  const rdInfo = await pool.query(
    `SELECT rd.company_id, COALESCE(c.name, 'TechCorp India') AS company_name
     FROM recruitment_drives rd
     LEFT JOIN companies c ON c.id = rd.company_id
     WHERE rd.id = $1`,
    [driveId],
  );
  const { company_id: companyId, company_name: companyName } = rdInfo.rows[0];

  // Find a student belonging to college@demo.edu's college
  const stuRes = await pool.query(
    `SELECT s.id, s.college_id
     FROM students s
     JOIN colleges c ON c.id = s.college_id
     JOIN users u ON u.auth_user_id = c.user_id
     WHERE LOWER(u.email) = 'college@demo.edu'
     ORDER BY s.id ASC
     LIMIT 1`,
  );
  assert.ok(stuRes.rows.length > 0, 'Expected at least one student for college@demo.edu');
  const studentId = stuRes.rows[0].id;

  let nominationId = null;
  try {
    const nomRes = await fetch(`${BASE_URL}/api/college/nominations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${collegeToken}`,
      },
      body: JSON.stringify({
        student_id: studentId,
        drive_id: `rec_${driveId}`,
        company_id: companyId,
        company_name: companyName,
        role: 'QA Engineer',
        notes: 'Verified namespaced recruitment drive nomination',
      }),
    });
    const nomBody = await nomRes.json();
    assert.equal(nomRes.status, 201, `Nomination failed: ${JSON.stringify(nomBody)}`);
    nominationId = nomBody.data?.id || nomBody.nomination?.id;

    const dbCheck = await pool.query(
      'SELECT id, drive_id, student_id, company_id FROM student_nominations WHERE student_id = $1 AND company_id = $2',
      [studentId, companyId],
    );
    assert.equal(dbCheck.rows.length, 1);
    assert.equal(dbCheck.rows[0].drive_id, null);
    nominationId = dbCheck.rows[0].id;

    const sdpCheck = await pool.query(
      'SELECT id, drive_id, student_id FROM student_drive_progress WHERE student_id = $1 AND drive_id = $2',
      [studentId, driveId],
    );
    assert.equal(sdpCheck.rows.length, 1);
  } finally {
    if (nominationId) {
      await pool.query('DELETE FROM student_nominations WHERE id = $1', [nominationId]);
    }
    await pool.query('DELETE FROM student_drive_progress WHERE drive_id = $1 AND student_id = $2', [driveId, studentId]);
    await pool.query('DELETE FROM recruitment_drives WHERE id = $1', [driveId]);
  }
});
