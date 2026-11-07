import { test, describe, before } from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('Student Performance - Multi-Tenant Security & Consistency', () => {
  let college2Token;
  let college3Token;
  const BASE_URL = 'http://localhost:5001/api';

  before(() => {
    const secret = process.env.JWT_SECRET;
    assert.ok(secret, 'JWT_SECRET must be present');
    // College 2 user_id is 5
    college2Token = jwt.sign(
      { id: 5, userId: 5, role: 'college', email: 'college@pragati.com' },
      secret,
      { expiresIn: '1h' }
    );
    // College 3 user_id is 3
    college3Token = jwt.sign(
      { id: 3, userId: 3, role: 'college', email: 'student@pragati.com' },
      secret,
      { expiresIn: '1h' }
    );
  });

  test('1. Scoped student list: College 2 caller receives ONLY its own students', async () => {
    const res = await fetch(`${BASE_URL}/students`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'data must be an array');
    
    // Exactly 2 students belong to College 2
    assert.strictEqual(json.data.length, 2, 'College 2 must have exactly 2 students');
    const names = json.data.map(s => s.name);
    assert.ok(names.includes('Soham Krishna Ghatole'), 'Must contain Soham');
    assert.ok(names.includes('Prajwal Tulaskar'), 'Must contain Prajwal');
  });

  test('2. Search query: filter by student name returns specific match', async () => {
    const res = await fetch(`${BASE_URL}/students?search=Prajwal`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.data.length, 1);
    assert.strictEqual(json.data[0].name, 'Prajwal Tulaskar');
    assert.strictEqual(json.data[0].enrollmentNo, 'K24UFIT046');
  });

  test('3. Batch filter: correctly differentiates cohorts', async () => {
    const res2022 = await fetch(`${BASE_URL}/students?batch=2022`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    const json2022 = await res2022.json();
    assert.strictEqual(json2022.data.length, 1);
    assert.strictEqual(json2022.data[0].name, 'Prajwal Tulaskar');
    assert.strictEqual(json2022.data[0].batch, '2022');

    const res2024 = await fetch(`${BASE_URL}/students?batch=2024`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    const json2024 = await res2024.json();
    assert.strictEqual(json2024.data.length, 1);
    assert.strictEqual(json2024.data[0].name, 'Soham Krishna Ghatole');
    assert.strictEqual(json2024.data[0].batch, '2024');
  });

  test('4. Placement status filter: Placed vs Eligible candidates', async () => {
    const resPlaced = await fetch(`${BASE_URL}/students?placementStatus=Placed`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    const jsonPlaced = await resPlaced.json();
    assert.strictEqual(jsonPlaced.data.length, 1);
    assert.strictEqual(jsonPlaced.data[0].name, 'Prajwal Tulaskar');
    assert.strictEqual(jsonPlaced.data[0].placementStatus, 'Placed');

    const resEligible = await fetch(`${BASE_URL}/students?placementStatus=Eligible`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    const jsonEligible = await resEligible.json();
    assert.strictEqual(jsonEligible.data.length, 1);
    assert.strictEqual(jsonEligible.data[0].name, 'Soham Krishna Ghatole');
    assert.strictEqual(jsonEligible.data[0].placementStatus, 'Eligible');
  });

  test('5. Detail endpoint GET /api/students/:id returns valid profile for authorized college', async () => {
    const res = await fetch(`${BASE_URL}/students/74`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.id, 74);
    assert.strictEqual(json.data.name, 'Prajwal Tulaskar');
    assert.strictEqual(json.data.placedAt, 'LALA COMPANY');
    assert.strictEqual(json.data.package, '50 LPA');
    assert.strictEqual(parseFloat(json.data.cgpa), 9.00);
  });

  test('6. Security Tenant Isolation: College 2 caller requesting College 3 student gets 403 Forbidden', async () => {
    // Student 5 belongs to College 3
    const res = await fetch(`${BASE_URL}/students/5`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(res.status, 403, 'Must reject foreign student access with 403 Forbidden');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.match(json.message, /Forbidden/i);
  });

  test('7. Security Sub-endpoints Isolation: Skills and Academic sub-routes enforce 403 on foreign student', async () => {
    const resSkills = await fetch(`${BASE_URL}/students/5/skills`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(resSkills.status, 403, 'Foreign student skills must return 403');

    const resAcad = await fetch(`${BASE_URL}/students/5/academic`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(resAcad.status, 403, 'Foreign student academic must return 403');
  });

  test('8. Non-existent student request returns 404 Not Found', async () => {
    const res = await fetch(`${BASE_URL}/students/999999`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    assert.strictEqual(res.status, 404);
  });

  test('9. Single Source of Truth: List and Detail return identical data for student 15', async () => {
    const listRes = await fetch(`${BASE_URL}/students?search=Soham`, {
      headers: { Authorization: `Bearer ${college2Token}` }
    });
    const listJson = await listRes.json();
    const listStudent = listJson.data[0];

    const detailRes = await fetch(`${BASE_URL}/students/15`, {
      headers: { Authorization: `Bearer ${college2Token}` }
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

