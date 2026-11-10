import { test, describe, before } from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('College Module - Strict Tenant Isolation & Mutation Security', () => {
  let college1Token;
  let college2Token;
  let nonCollegeToken;
  const BASE_URL = 'http://localhost:5001/api/college';

  before(() => {
    const secret = process.env.JWT_SECRET;
    assert.ok(secret, 'JWT_SECRET must be present in .env');

    // College 1: user_id = 1, college_id = 1 (Pragati Institute of Technology)
    college1Token = jwt.sign(
      { id: 1, userId: 1, role: 'college', email: 'college@demo.edu', collegeId: 1 },
      secret,
      { expiresIn: '1h' }
    );

    // College 2: user_id = 5, college_id = 2 (Demo College Admin)
    college2Token = jwt.sign(
      { id: 5, userId: 5, role: 'college', email: 'college@pragati.com', collegeId: 2 },
      secret,
      { expiresIn: '1h' }
    );

    // Non-college token (student or unresolvable)
    nonCollegeToken = jwt.sign(
      { id: 999, userId: 999, role: 'student', email: 'unauthorized@test.com' },
      secret,
      { expiresIn: '1h' }
    );
  });

  test('1. Fail Closed: Unresolvable college tenant token fails with 403 on statistics', async () => {
    const res = await fetch(`${BASE_URL}/nominations/statistics`, {
      headers: { Authorization: `Bearer ${nonCollegeToken}` },
    });
    assert.strictEqual(res.status, 403, 'Must return 403 Forbidden for non-college caller');
  });

  test('2. Fail Closed: Unresolvable college tenant token fails with 403 on eligible students', async () => {
    const res = await fetch(`${BASE_URL}/nominations/eligible`, {
      headers: { Authorization: `Bearer ${nonCollegeToken}` },
    });
    assert.strictEqual(res.status, 403, 'Must return 403 Forbidden for non-college caller');
  });

  test('3. Zero Cross-Tenant Leakage: College 1 and College 2 receive disjoint eligible pools', async () => {
    const [res1, res2] = await Promise.all([
      fetch(`${BASE_URL}/nominations/eligible`, {
        headers: { Authorization: `Bearer ${college1Token}` },
      }),
      fetch(`${BASE_URL}/nominations/eligible`, {
        headers: { Authorization: `Bearer ${college2Token}` },
      }),
    ]);

    assert.strictEqual(res1.status, 200);
    assert.strictEqual(res2.status, 200);

    const json1 = await res1.json();
    const json2 = await res2.json();

    const ids1 = (json1.data || []).map((s) => s.id);
    const ids2 = (json2.data || []).map((s) => s.id);

    // Verify disjoint sets: no student ID in College 1 is present in College 2
    const overlap = ids1.filter((id) => ids2.includes(id));
    assert.strictEqual(overlap.length, 0, 'No student IDs can leak across college boundaries');

    // College 1 must only have students with college_id = 1
    for (const student of json1.data || []) {
      assert.strictEqual(Number(student.college_id), 1);
    }

    // College 2 must only have students with college_id = 2
    for (const student of json2.data || []) {
      assert.strictEqual(Number(student.college_id), 2);
    }
  });

  test('4. IDOR Protection: College 2 checking eligibility of College 1 student fails', async () => {
    // Student 1 (Rahul Sharma) belongs to College 1
    const res = await fetch(`${BASE_URL}/nominations/eligible/1`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    // Must fail closed with 400 or 403
    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected 400 or 403, got ${res.status}`
    );
  });

  test('5. Mutation Ownership: College 2 nominating a College 1 student is strictly rejected', async () => {
    // College 2 attempts to nominate Student 1 (belongs to College 1)
    const res = await fetch(`${BASE_URL}/nominations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${college2Token}`,
      },
      body: JSON.stringify({
        student_id: 1,
        company_id: 1,
        company_name: 'Test Corp',
        role: 'Software Engineer',
        package: 10,
        remarks: 'Attempt cross-college nomination',
      }),
    });

    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected 400 or 403 when nominating a foreign college student, got ${res.status}`
    );
  });

  test('6. Bulk Mutation Ownership: College 2 bulk nominate containing foreign student ID is rejected', async () => {
    const res = await fetch(`${BASE_URL}/nominations/bulk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${college2Token}`,
      },
      body: JSON.stringify({
        student_ids: [1, 15], // 1 belongs to College 1, 15 belongs to College 2
        company_id: 1,
        company_name: 'Test Corp',
        role: 'Intern',
      }),
    });

    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected bulk nomination with foreign student ID to be rejected, got ${res.status}`
    );
  });

  test('7. Shortlist Multi-Tenant Isolation: College 2 shortlists only return College 2 records', async () => {
    const res = await fetch(`${BASE_URL}/shortlists`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);

    for (const item of json.data || []) {
      assert.strictEqual(
        Number(item.college_id),
        2,
        'Shortlisted student record must belong to College 2'
      );
    }
  });

  test('8. Bulk Shortlist Ownership: College 2 bulk shortlist with foreign student ID is rejected', async () => {
    const res = await fetch(`${BASE_URL}/shortlists/bulk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${college2Token}`,
      },
      body: JSON.stringify({
        student_ids: [1], // Belongs to College 1
        company_id: 1,
        company_name: 'Test Corp',
        round: 'Round 1',
      }),
    });

    assert.ok(
      res.status === 400 || res.status === 403,
      `Expected bulk shortlist with foreign student ID to be rejected, got ${res.status}`
    );
  });
});
