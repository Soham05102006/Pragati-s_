import http from 'http';

const BASE_URL = 'http://localhost:5001';

async function request(path, options = {}) {
  const url = new URL(path, BASE_URL);
  return new Promise((resolve) => {
    const reqOptions = {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    };

    const req = http.request(url, reqOptions, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        let parsed = null;
        try { parsed = JSON.parse(body); } catch (e) { parsed = body; }
        resolve({ status: res.statusCode, data: parsed, raw: body });
      });
    });

    req.on('error', (err) => {
      resolve({ status: 'ERR', error: err.message });
    });

    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function login(email, password, role) {
  // Test both /api/auth/login and role-specific auth
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password, role }
  });
  if (res.status === 200 && res.data?.token) {
    return res.data.token;
  }
  // Try student login if role is student
  if (role === 'student') {
    const studentRes = await request('/api/auth/student/login', {
      method: 'POST',
      body: { email, password }
    });
    if (studentRes.status === 200 && (studentRes.data?.token || studentRes.data?.accessToken)) {
      return studentRes.data?.token || studentRes.data?.accessToken;
    }
  }
  return null;
}

async function runE2ETests() {
  console.log('====================================');
  console.log('🚀 Running Comprehensive E2E Tests');
  console.log('====================================\n');

  const results = [];
  const record = (role, testName, passed, details) => {
    results.push({ role, testName, passed, details });
    const mark = passed ? '✅' : '❌';
    console.log(`${mark} [${role}] ${testName}: ${details}`);
  };

  // 1. Health check
  const health = await request('/');
  record('System', 'Health Check', health.status === 200, `Status: ${health.status}`);

  // 2. Student Tests
  console.log('\n--- Testing Student Module ---');
  const studentToken = await login('student@demo.edu', 'Pragati123', 'student');
  record('Student', 'Authentication', Boolean(studentToken), studentToken ? 'Token received' : 'Failed to obtain token');

  if (studentToken) {
    const studentHeaders = { Authorization: `Bearer ${studentToken}` };
    const endpoints = [
      ['/api/student/profile', 'Profile'],
      ['/api/student/dashboard', 'Dashboard'],
      ['/api/student/projects', 'Projects'],
      ['/api/student/coding', 'Coding Challenges'],
      ['/api/student/sessions', 'Live Sessions'],
      ['/api/student/assignments', 'Assignments'],
      ['/api/student/assessments', 'Assessments'],
      ['/api/student/interviews', 'Interviews'],
      ['/api/student/notifications', 'Notifications'],
      ['/api/placement-drives', 'Placement Drives']
    ];

    for (const [ep, label] of endpoints) {
      const res = await request(ep, { headers: studentHeaders });
      const ok = res.status >= 200 && res.status < 300;
      record('Student', `GET ${label} (${ep})`, ok, `Status ${res.status}${!ok ? ` - ${JSON.stringify(res.data).slice(0, 80)}` : ''}`);
    }
  }

  // 3. College Tests
  console.log('\n--- Testing College Module ---');
  const collegeToken = await login('college@demo.edu', 'Pragati123', 'college');
  record('College', 'Authentication', Boolean(collegeToken), collegeToken ? 'Token received' : 'Failed to obtain token');

  if (collegeToken) {
    const collegeHeaders = { Authorization: `Bearer ${collegeToken}` };
    const endpoints = [
      ['/api/college/profile', 'College Profile'],
      ['/api/college/dashboard', 'College Dashboard'],
      ['/api/departments', 'Departments List'],
      ['/api/departments/statistics', 'Department Statistics'],
      ['/api/courses', 'College Courses'],
      ['/api/analytics/dashboard', 'College Analytics Dashboard'],
      ['/api/analytics/overview', 'College Analytics Overview'],
      ['/api/college/nominations', 'Student Nominations'],
      ['/api/reports', 'College Reports List'],
      ['/api/reports/history', 'College Reports History']
    ];

    for (const [ep, label] of endpoints) {
      const res = await request(ep, { headers: collegeHeaders });
      const ok = res.status >= 200 && res.status < 300;
      record('College', `GET ${label} (${ep})`, ok, `Status ${res.status}${!ok ? ` - ${JSON.stringify(res.data).slice(0, 80)}` : ''}`);
    }
  }

  // 4. Company Tests
  console.log('\n--- Testing Company / Recruiter Module ---');
  const companyToken = await login('recruiter@techcorp.com', 'Pragati123', 'company');
  record('Company', 'Authentication', Boolean(companyToken), companyToken ? 'Token received' : 'Failed to obtain token');

  if (companyToken) {
    const companyHeaders = { Authorization: `Bearer ${companyToken}` };
    const endpoints = [
      ['/api/v1/company/profile', 'Company Profile'],
      ['/api/v1/company/dashboard/stats', 'Dashboard Stats'],
      ['/api/v1/company/dashboard/funnel', 'Dashboard Funnel'],
      ['/api/v1/company/dashboard/college-stats', 'College Stats'],
      ['/api/v1/company/dashboard/activity', 'Recent Activity'],
      ['/api/v1/company/drives', 'Recruitment Drives'],
      ['/api/v1/company/candidates', 'Candidate Pipeline'],
      ['/api/v1/company/assessments', 'Assessment Tests'],
      ['/api/v1/company/interviews', 'Scheduled Interviews'],
      ['/api/v1/company/offers', 'Offers Pipeline']
    ];

    for (const [ep, label] of endpoints) {
      const res = await request(ep, { headers: companyHeaders });
      const ok = res.status >= 200 && res.status < 300;
      record('Company', `GET ${label} (${ep})`, ok, `Status ${res.status}${!ok ? ` - ${JSON.stringify(res.data).slice(0, 80)}` : ''}`);
    }
  }

  // 5. Mentor Tests
  console.log('\n--- Testing Mentor Module ---');
  const mentorToken = await login('mentor@demo.edu', 'Pragati123', 'mentor');
  record('Mentor', 'Authentication', Boolean(mentorToken), mentorToken ? 'Token received' : 'Failed to obtain token');

  if (mentorToken) {
    const mentorHeaders = { Authorization: `Bearer ${mentorToken}` };
    const endpoints = [
      ['/api/mentor/profile', 'Mentor Profile'],
      ['/api/mentor/dashboard', 'Mentor Dashboard'],
      ['/api/mentor/courses', 'Mentor Courses'],
      ['/api/v1/mentor/students/shortlisted', 'Shortlisted Students']
    ];

    for (const [ep, label] of endpoints) {
      const res = await request(ep, { headers: mentorHeaders });
      const ok = res.status >= 200 && res.status < 300;
      record('Mentor', `GET ${label} (${ep})`, ok, `Status ${res.status}${!ok ? ` - ${JSON.stringify(res.data).slice(0, 80)}` : ''}`);
    }
  }

  // 6. Admin Tests
  console.log('\n--- Testing Admin Module ---');
  const adminToken = await login('admin@pragati.edu', 'Pragati123', 'admin');
  record('Admin', 'Authentication', Boolean(adminToken), adminToken ? 'Token received' : 'Failed to obtain token');

  if (adminToken) {
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    const endpoints = [
      ['/api/reports', 'Admin Global Reports'],
      ['/api/departments', 'Admin Departments'],
      ['/api/courses', 'Admin Courses'],
      ['/api/mentor/courses', 'Admin Mentor Curriculum']
    ];

    for (const [ep, label] of endpoints) {
      const res = await request(ep, { headers: adminHeaders });
      const ok = res.status >= 200 && res.status < 300;
      record('Admin', `GET ${label} (${ep})`, ok, `Status ${res.status}${!ok ? ` - ${JSON.stringify(res.data).slice(0, 80)}` : ''}`);
    }
  }

  console.log('\n====================================');
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;
  console.log(`Summary: Total: ${total} | Passed: ${passed} | Failed: ${failed}`);
  console.log('====================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runE2ETests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
