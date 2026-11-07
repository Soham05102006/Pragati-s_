import { test, describe, before } from 'node:test';
import assert from 'node:assert';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

describe('College Module Full Comprehensive E2E & Security Testing', () => {
  let college2Token;
  let college3Token;
  let studentToken;
  const BASE_URL = 'http://localhost:5001/api';

  before(async () => {
    const secret = process.env.JWT_SECRET;
    assert.ok(secret, 'JWT_SECRET must be present');

    // College 2 user_id is 5 (college@pragati.com, college_id = 2)
    college2Token = jwt.sign(
      { id: 5, userId: 5, role: 'college', email: 'college@pragati.com' },
      secret,
      { expiresIn: '1h' }
    );

    // College 3 user_id is 6 (college@example.com, college_id = 3)
    college3Token = jwt.sign(
      { id: 6, userId: 6, role: 'college', email: 'college@example.com' },
      secret,
      { expiresIn: '1h' }
    );

    // Student user_id is 4 (student@example.com, role = 'student')
    studentToken = jwt.sign(
      { id: 4, userId: 4, role: 'student', email: 'student@example.com' },
      secret,
      { expiresIn: '1h' }
    );

    // Warm-up ping to ensure server is ready
    let attempts = 0;
    while (attempts < 10) {
      try {
        const ping = await fetch(`${BASE_URL}/students`, {
          headers: { Authorization: `Bearer ${college2Token}` },
        });
        if (ping.status === 200) break;
      } catch (_) {}
      attempts++;
      await new Promise((r) => setTimeout(r, 500));
    }
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 1: Security, Authentication & Tenant Boundary Enforcement
     ══════════════════════════════════════════════════════════════════════════ */

  test('SEC-01: Unauthorized access without token is rejected with 401', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`);
    assert.strictEqual(res.status, 401, 'Endpoint must reject missing Authorization header with 401');
  });

  test('SEC-02: Tampered/invalid JWT signature is rejected with 401/403', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer invalid.tampered.token` },
    });
    assert.ok([401, 403].includes(res.status), `Tampered token must return 401 or 403, got ${res.status}`);
  });

  test('SEC-03: Student role accessing College Dashboard is rejected with 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.strictEqual(res.status, 403, 'Role boundary must forbid student role with 403');
  });

  test('SEC-04: IDOR Protection: College 2 attempting to view College 3 student detail returns 403 Forbidden', async () => {
    const res = await fetch(`${BASE_URL}/students/5`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant student detail access must be forbidden with 403');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.ok(json.message.includes('Forbidden') || json.message.includes('another college'));
  });

  test('SEC-05: IDOR Protection: College 2 attempting to view College 3 student academic records returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/5/academic`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant academic records access must be forbidden with 403');
  });

  test('SEC-06: IDOR Protection: College 2 attempting to view College 3 student skills returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/5/skills`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant skills access must be forbidden with 403');
  });

  test('SEC-07: IDOR Protection: College 2 attempting to update College 3 student returns 403', async () => {
    const res = await fetch(`${BASE_URL}/students/5`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${college2Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Malicious Update' }),
    });
    assert.strictEqual(res.status, 403, 'Cross-tenant student update must be forbidden with 403');
  });

  test('SEC-08: Non-existent student ID returns 404 Not Found', async () => {
    const res = await fetch(`${BASE_URL}/students/999999`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 404, 'Non-existent student must return 404');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 2: College Profile & Social Links API
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-01: GET /api/college/profile returns authorized college profile with social links', async () => {
    const res = await fetch(`${BASE_URL}/college/profile`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data, 'profile data must exist');
    assert.strictEqual(json.data.email, 'college@pragati.com');
    assert.ok(typeof (json.data.social_links || json.data.socialLinks) === 'object', 'social_links must be an object');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 3: Dashboard Overview & Stats
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-02: GET /api/college/dashboard returns overview matching College 2 golden records', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data?.overview, 'overview must exist');
    assert.strictEqual(json.data.overview.totalStudents, 2, 'Total students must be 2');
    assert.strictEqual(json.data.overview.placementRate, '50%', 'Placement rate must be 50%');
    assert.strictEqual(json.data.overview.activeDrives, 2, 'Active drives must be 2');
  });

  test('API-03: GET /api/college/dashboard stats returns computed metrics without dummy numbers', async () => {
    const res = await fetch(`${BASE_URL}/college/dashboard`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data?.stats), 'stats must be an array');
    const statsMap = Object.fromEntries(json.data.stats.map((s) => [s.title, s.value]));
    assert.strictEqual(statsMap['Total Students'], '2');
    assert.strictEqual(statsMap['Placements'], '1');
    assert.strictEqual(statsMap['Placement Rate'], '50%');
    assert.strictEqual(statsMap['Faculty'], '1', 'Faculty must match active HOD count');
    assert.strictEqual(statsMap['Internships'], '0', 'Internships must match real DB count');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 4: Departments & Courses API
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-04: GET /api/departments returns departments with accurate dynamically counted students', async () => {
    const res = await fetch(`${BASE_URL}/departments`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'departments must be an array');
    assert.strictEqual(json.data.length, 5, 'Must have 5 departments');

    const totalStudentsSum = json.data.reduce(
      (sum, d) => sum + Number(d.totalStudents ?? d.total_students ?? 0),
      0
    );
    assert.strictEqual(totalStudentsSum, 2, 'Sum of students across departments must equal 2 (IT=2, others=0)');
  });

  test('API-05: GET /api/courses returns course catalog', async () => {
    const res = await fetch(`${BASE_URL}/courses`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'courses must be an array');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 5: Student Database & Student Performance Details
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-06: GET /api/students returns only College 2 students (2 total)', async () => {
    const res = await fetch(`${BASE_URL}/students`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 2);
    const names = json.data.map((s) => s.name);
    assert.ok(names.includes('Soham Krishna Ghatole'));
    assert.ok(names.includes('Prajwal Tulaskar'));
  });

  test('API-07: GET /api/students?search=Prajwal filters correctly', async () => {
    const res = await fetch(`${BASE_URL}/students?search=Prajwal`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 1);
    assert.strictEqual(json.data[0].name, 'Prajwal Tulaskar');
  });

  test('API-08: GET /api/students/74 returns Prajwal Tulaskar full profile with real placement offer', async () => {
    const res = await fetch(`${BASE_URL}/students/74`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.name, 'Prajwal Tulaskar');
    assert.strictEqual(Number(json.data.cgpa), 9.0);
    assert.strictEqual(json.data.placementStatus, 'Placed');
    assert.strictEqual(json.data.placedAt, 'LALA COMPANY');
    assert.strictEqual(json.data.package, '50 LPA');
  });

  test('API-09: GET /api/students/74/skills returns skills array', async () => {
    const res = await fetch(`${BASE_URL}/students/74/skills`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'skills must be an array');
  });

  test('API-10: GET /api/students/74/academic returns academic records with honest empty state', async () => {
    const res = await fetch(`${BASE_URL}/students/74/academic`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(json.data === null || typeof json.data === 'object', 'academic details must be null or object');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 6: Placement Drives & Company Jobs
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-11: GET /api/placement-drives returns active placement drives', async () => {
    const res = await fetch(`${BASE_URL}/placement-drives`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json) || Array.isArray(json.data), 'placement drives must be an array');
  });

  test('API-12: GET /api/college/companies returns company listings', async () => {
    const res = await fetch(`${BASE_URL}/college/companies`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(Array.isArray(json) || Array.isArray(json.data), 'companies must return an array');
  });

  test('API-13: POST /api/college/companies validates company email strictly', async () => {
    const res = await fetch(`${BASE_URL}/college/companies`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${college2Token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Test Corp', email: 'invalid-email', location: 'Pune' }),
    });
    assert.strictEqual(res.status, 400, 'Invalid company email must return 400');
    const json = await res.json();
    assert.strictEqual(json.success, false);
    assert.strictEqual(json.message, 'A valid company email address is required');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 7: Student Nominations & Shortlists
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-14: GET /api/college/nominations/statistics returns accurate scoped numbers', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations/statistics`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(Number(json.data.total_eligible || json.data.eligible_count), 1, 'College 2 eligible must be 1');
    assert.strictEqual(Number(json.data.total_nominated || json.data.nominated_count), 0, 'College 2 nominated must be 0');
  });

  test('API-15: GET /api/college/nominations/eligible returns exactly 1 candidate (Soham)', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations/eligible`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 1);
    assert.strictEqual(json.data[0].name, 'Soham Krishna Ghatole');
  });

  test('API-16: GET /api/college/nominations returns 0 nominations for College 2', async () => {
    const res = await fetch(`${BASE_URL}/college/nominations`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.length, 0);
  });

  test('API-17: GET /api/college/shortlists returns shortlists array', async () => {
    const res = await fetch(`${BASE_URL}/college/shortlists`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data), 'shortlists must be an array');
  });

  /* ══════════════════════════════════════════════════════════════════════════
     GROUP 8: Analytics & Reports
     ══════════════════════════════════════════════════════════════════════════ */

  test('API-18: GET /api/analytics/overview returns real dynamically computed statistics', async () => {
    const res = await fetch(`${BASE_URL}/analytics/overview`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(Number(json.data.total_students || json.data.totalStudents), 2);
    assert.strictEqual(Number(json.data.total_placed ?? json.data.placed_students ?? 0), 1);
  });

  test('API-19: GET /api/reports returns reports generation list', async () => {
    const res = await fetch(`${BASE_URL}/reports`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.ok(json.success === true || Array.isArray(json.data) || Array.isArray(json));
  });

  test('API-20: GET /api/college/communication/announcements returns announcements list', async () => {
    const res = await fetch(`${BASE_URL}/college/communication/announcements`, {
      headers: { Authorization: `Bearer ${college2Token}` },
    });
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.ok(Array.isArray(json.data?.data || json.data), 'announcements must be an array');
  });
});
