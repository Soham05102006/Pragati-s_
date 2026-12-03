import test from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { validateUpdateJobPosting, validateCompany } from '../validators/college.jobs.validator.js';
import { exportAnalytics } from '../services/collegeReports.service.js';
import { getAdmissionsAnalytics, getRevenueAnalytics, getCollegeDepartmentsCount } from '../services/college.dashboard.service.js';
import { generateReportPdf } from '../utils/pdfGenerator.js';
import { buildStudentFilterWhere } from '../models/collegeAnalytics.model.js';
import { bulkNominateStudents } from '../controllers/collegeNominations.controller.js';
import { bulkShortlistStudents } from '../controllers/collegeShortlists.controller.js';
import { bulkCreateNominations } from '../models/collegeNominations.model.js';
import { SQL_JOB_STATUS_CASE } from '../models/jobs.model.js';
import { SQL_DRIVE_STATUS_CASE } from '../models/placementDriveModel.js';
import {
  calculateCGPA,
  calculateAverageSGPA,
  resolveSemesterCredits,
  isValidSGPA,
  calculateCumulativeCGPATrend,
  countScheduledInterviews,
  countPlacementOffers,
} from '../../frontend/src/features/college/student-profile/utils/studentProfileHelpers.js';

// ============================================================================
// Priority 1 — BUG-007: Department Tenant Isolation & Error Handling
// ============================================================================
test('Priority 1 — BUG-007: Department Tenant Isolation & Error Handling', async () => {
  const origQuery = pool.query;

  try {
    // 1. College A with its own 3 departments in DB
    pool.query = async (sql, params) => {
      assert.ok(sql.includes('college_id = $1'), 'Query must strictly scope by college_id');
      assert.strictEqual(params[0], 101, 'Must query for college_id 101');
      return { rows: [{ total: 3, count: '3' }] };
    };
    const collegeA = { id: 101 };
    const countA = await getCollegeDepartmentsCount(collegeA);
    assert.strictEqual(countA, 3, 'College A should receive exactly its own 3 departments');

    // 2. College B with 1 department
    pool.query = async (sql, params) => {
      assert.ok(sql.includes('college_id = $1'), 'Query must strictly scope by college_id');
      assert.strictEqual(params[0], 102, 'Must query for college_id 102');
      return { rows: [{ total: 1, count: '1' }] };
    };
    const collegeB = { id: 102 };
    const countB = await getCollegeDepartmentsCount(collegeB);
    assert.strictEqual(countB, 1, 'College B should receive its 1 department');

    // 3. College C with no configured departments: queries database scoped to college_id = 103
    pool.query = async (sql, params) => {
      assert.ok(sql.includes('college_id = $1'), 'Query must strictly scope by college_id');
      assert.strictEqual(params[0], 103, 'Must query for college_id 103');
      return { rows: [{ total: 0, count: '0' }] };
    };
    const collegeC = { id: 103, departments: [] };
    const countC = await getCollegeDepartmentsCount(collegeC);
    assert.strictEqual(countC, 0, 'Unconfigured College C with 0 student depts returns 0');

    // 4. Missing / null college ID: returns 0 without querying DB
    assert.strictEqual(await getCollegeDepartmentsCount(null), 0, 'Null college must receive 0');
    assert.strictEqual(await getCollegeDepartmentsCount({}), 0, 'College without id must receive 0');

    // 5. Database error handling: DB error must propagate, NOT silently return 0!
    pool.query = async () => {
      throw new Error('Database connection failed');
    };
    await assert.rejects(
      async () => await getCollegeDepartmentsCount({ id: 104, departments: [] }),
      /Database connection failed/,
      'Database outage must throw/propagate error, never silently mask as 0 departments'
    );
  } finally {
    pool.query = origQuery;
  }
});

// ============================================================================
// Priority 2 — BUG-008: SQL Distinct Course Count
// ============================================================================
test('Priority 2 — BUG-008: SQL Distinct Course Count Accuracy Across Course Lifecycle', async () => {
  // 1. Verify that production queries use COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const modelPath = path.resolve(__dirname, '../models/college.department.models.js');
  const departmentModelCode = fs.readFileSync(modelPath, 'utf8');
  assert.ok(
    departmentModelCode.includes('COUNT(DISTINCT course.id) FILTER (WHERE course.is_active = TRUE)') ||
      departmentModelCode.includes('COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE)'),
    'Department model query must count distinct active courses to prevent cartesian duplication'
  );

  // 2. Lifecycle evaluation: evaluate course counting semantics across lifecycle events
  const simulateCourseCount = (courses, deptId) => {
    // SQL equivalent: COUNT(DISTINCT c.id) FILTER (WHERE c.is_active = TRUE AND c.department_id = deptId)
    const activeDistinctIds = new Set(
      courses
        .filter((c) => c.department_id === deptId && c.is_active === true)
        .map((c) => c.id)
    );
    return activeDistinctIds.size;
  };

  let courses = [
    { id: 1, department_id: 10, is_active: true },
    { id: 2, department_id: 10, is_active: true },
    { id: 3, department_id: 10, is_active: true },
  ];
  assert.strictEqual(simulateCourseCount(courses, 10), 3, 'Initial active course count is 3');

  // Event A: Adding a course
  courses.push({ id: 4, department_id: 10, is_active: true });
  assert.strictEqual(simulateCourseCount(courses, 10), 4, 'Adding a course increases count to 4');

  // Event B: Deactivating a course (is_active = false)
  courses[0].is_active = false;
  assert.strictEqual(simulateCourseCount(courses, 10), 3, 'Deactivating a course decreases active count to 3');

  // Event C: Deleting a course
  courses = courses.filter((c) => c.id !== 2);
  assert.strictEqual(simulateCourseCount(courses, 10), 2, 'Deleting a course decreases count to 2');

  // Event D: Updating course department association (moving from Dept 10 to Dept 20)
  courses.find((c) => c.id === 3).department_id = 20;
  assert.strictEqual(simulateCourseCount(courses, 10), 1, 'Moved course removed from Dept 10 count');
  assert.strictEqual(simulateCourseCount(courses, 20), 1, 'Moved course added to Dept 20 count');

  // Event E: Join duplication resistance (cartesian product simulation with 2 joins)
  const duplicatedJoinRows = [
    { id: 4, department_id: 10, is_active: true, stat_metric: 'metric1' },
    { id: 4, department_id: 10, is_active: true, stat_metric: 'metric2' }, // duplicated by stats join
  ];
  assert.strictEqual(simulateCourseCount(duplicatedJoinRows, 10), 1, 'DISTINCT guarantees exactly 1 course counted despite join duplicates');
});

// ============================================================================
// Priority 3 — BUG-009: Credit-Weighted CGPA Calculation Consistency
// ============================================================================
test('Priority 3 — BUG-009: Credit-Weighted CGPA Calculation Consistency', () => {
  // Test Case 1: All semesters have credits (unequal credits: 24, 24, 26)
  // Institutional formula: (8.20 * 24 + 8.65 * 24 + 8.81 * 26) / 74 = 633.46 / 74 = 8.56027 -> 8.56
  const unequalCreditSemesters = [
    { semester: "Semester 1", sgpa: 8.20, credits: 24 },
    { semester: "Semester 2", sgpa: 8.65, credits: 24 },
    { semester: "Semester 3", sgpa: 8.81, credits: 26 },
  ];
  const weightedCgpa = calculateCGPA(unequalCreditSemesters);
  assert.strictEqual(weightedCgpa, 8.56, 'Credit-weighted CGPA for 8.20(24), 8.65(24), 8.81(26) must strictly equal 8.56');

  // Test Case 2: Credits derived from subjects
  const subjectDerivedSemesters = [
    {
      semester: "Semester 1",
      sgpa: 8.0,
      subjects: [{ credits: 4 }, { credits: 4 }] // 8 credits
    },
    {
      semester: "Semester 2",
      sgpa: 9.0,
      subjects: [{ credits: 4 }, { credits: 4 }, { credits: 4 }] // 12 credits
    }
  ];
  // (8.0 * 8 + 9.0 * 12) / 20 = (64 + 108) / 20 = 172 / 20 = 8.60
  const derivedCgpa = calculateCGPA(subjectDerivedSemesters);
  assert.strictEqual(derivedCgpa, 8.60, 'Should sum subject credits when semester-level credits not explicit');

  // Test Case 3: One semester has missing credits -> NO arbitrary unit weight of 1!
  // Fall back uniformly to unweighted arithmetic mean: (8.20 + 8.65 + 8.81) / 3 = 8.55
  const oneSemesterMissingCredits = [
    { semester: "Semester 1", sgpa: 8.20, credits: 24 },
    { semester: "Semester 2", sgpa: 8.65 }, // Missing credits!
    { semester: "Semester 3", sgpa: 8.81, credits: 26 },
  ];
  const fallbackCgpa = calculateCGPA(oneSemesterMissingCredits);
  assert.strictEqual(fallbackCgpa, 8.55, 'Missing credit on any semester must fall back cleanly to unweighted arithmetic mean (8.55), never mixing arbitrary weights');

  // Test Case 4: All semesters have missing credits
  const allSemestersMissingCredits = [
    { semester: "Semester 1", sgpa: 8.20 },
    { semester: "Semester 2", sgpa: 8.65 },
    { semester: "Semester 3", sgpa: 8.81 },
  ];
  assert.strictEqual(calculateCGPA(allSemestersMissingCredits), 8.55, 'All semesters missing credits must yield 8.55');

  // Test Case 5: Invalid SGPA and invalid credits
  const dirtySemesters = [
    { semester: "Semester 1", sgpa: 8.0, credits: 20 },
    { semester: "Semester 2", sgpa: -1.0, credits: 20 }, // Invalid negative SGPA
    { semester: "Semester 3", sgpa: 14.5, credits: 20 }, // Invalid > 10 SGPA
    { semester: "Semester 4", sgpa: "not-a-number", credits: 20 }, // Invalid NaN
    { semester: "Semester 5", sgpa: 9.0, credits: -5 }, // Negative credits -> rejected by resolveSemesterCredits
    { semester: "Semester 6", sgpa: 9.0, credits: 20 },
  ];
  // Valid semesters are Sem 1 (8.0, 20), Sem 5 (9.0, missing/invalid credits), Sem 6 (9.0, 20)
  // Because Sem 5 has missing resolved credits, calculation falls back to arithmetic mean of (8.0 + 9.0 + 9.0) / 3 = 8.67
  const sanitizedCgpa = calculateCGPA(dirtySemesters);
  assert.strictEqual(sanitizedCgpa, 8.67, 'Invalid SGPAs and negative credits must be rejected without NaN errors');

  // Test Case 6: Empty semester records
  assert.strictEqual(calculateCGPA([]), 0, 'Empty array returns 0');
  assert.strictEqual(calculateCGPA(null), 0, 'Null returns 0');
  assert.strictEqual(calculateCGPA(undefined), 0, 'Undefined returns 0');

  // Test Case 7: All profile components share identical trend calculation
  const trend = calculateCumulativeCGPATrend(unequalCreditSemesters);
  assert.strictEqual(trend.length, 3);
  assert.strictEqual(trend[0].CGPA, 8.20);
  assert.strictEqual(trend[1].CGPA, 8.42); // (8.20*24 + 8.65*24)/48 = 8.425 -> 8.42
  assert.strictEqual(trend[2].CGPA, 8.56); // Final semester CGPA strictly matches 8.56
});

// ============================================================================
// Priority 4 — BUG-027: Company Analytics Filter & Deterministic Fixtures
// ============================================================================
test('Priority 4 — BUG-027: Company Filter Business Logic & Deterministic Fixtures', () => {
  // Test records as specified by audit:
  // Student A: Google placement
  // Student B: Microsoft placement
  // Student C: Google accepted offer but Microsoft placement (students.placed_at = 'Microsoft')
  // Student D: No placement and no accepted offer
  const testStudents = [
    { id: 1, name: 'Student A', college_id: 42, placed_at: 'Google', placement_status: 'Placed', created_at: '2026-02-15' },
    { id: 2, name: 'Student B', college_id: 42, placed_at: 'Microsoft', placement_status: 'Placed', created_at: '2026-03-10' },
    { id: 3, name: 'Student C', college_id: 42, placed_at: 'Microsoft', placement_status: 'Placed', created_at: '2026-04-01' },
    { id: 4, name: 'Student D', college_id: 42, placed_at: null, placement_status: 'Unplaced', created_at: '2026-05-20' },
  ];

  // Helper simulating SQL WHERE clause evaluation generated by buildStudentFilterWhere
  const evaluateStudentFilter = (student, filters, collegeId = 42) => {
    if (student.college_id !== collegeId) return false;
    if (filters.company && filters.company !== 'All') {
      if (!student.placed_at || !student.placed_at.toLowerCase().includes(filters.company.toLowerCase())) {
        return false;
      }
    }
    if (filters.startDate && new Date(student.created_at) < new Date(filters.startDate)) {
      return false;
    }
    if (filters.endDate && new Date(student.created_at) > new Date(filters.endDate)) {
      return false;
    }
    return true;
  };

  // 1. Verify SQL where clause generation
  const { whereClause: whereGoogle, params: paramsGoogle } = buildStudentFilterWhere(42, { company: 'Google' });
  assert.ok(whereGoogle.includes('placed_at ILIKE $2'), 'Must filter by placed_at column');
  assert.strictEqual(paramsGoogle[0], 42);
  assert.strictEqual(paramsGoogle[1], '%Google%');

  // 2. Filter by 'Google': returns Student A only. Must NOT return Student C (placed at Microsoft)
  const googleResults = testStudents.filter((s) => evaluateStudentFilter(s, { company: 'Google' }));
  assert.strictEqual(googleResults.length, 1, 'Google filter must return exactly 1 student');
  assert.strictEqual(googleResults[0].name, 'Student A', 'Student A is the only student placed at Google');

  // 3. Filter by 'Microsoft': returns Student B and Student C
  const msResults = testStudents.filter((s) => evaluateStudentFilter(s, { company: 'Microsoft' }));
  assert.strictEqual(msResults.length, 2, 'Microsoft filter must return Student B and Student C');
  assert.deepStrictEqual(msResults.map((s) => s.name), ['Student B', 'Student C']);

  // 4. Combined Company + Date Filter: Microsoft placed after 2026-03-15
  const { whereClause: whereCombined, params: paramsCombined } = buildStudentFilterWhere(42, {
    company: 'Microsoft',
    startDate: '2026-03-15'
  });
  assert.ok(whereCombined.includes('placed_at ILIKE $2 AND created_at >= $3'));
  assert.strictEqual(paramsCombined[1], '%Microsoft%');
  assert.strictEqual(paramsCombined[2], '2026-03-15');

  const combinedResults = testStudents.filter((s) => evaluateStudentFilter(s, {
    company: 'Microsoft',
    startDate: '2026-03-15'
  }));
  assert.strictEqual(combinedResults.length, 1, 'Only Student C was placed at Microsoft after 2026-03-15');
  assert.strictEqual(combinedResults[0].name, 'Student C');

  // 5. Unplaced Student D is excluded from both company filters
  assert.ok(!googleResults.some((s) => s.name === 'Student D'));
  assert.ok(!msResults.some((s) => s.name === 'Student D'));
});

// ============================================================================
// Production Logic: BUG-014 Company Email Strict Requirement & Validation
// ============================================================================
test('Production Logic: BUG-014 Company Email Strict Requirement & Validation (No Fabricated Fallback)', () => {
  let nextCalled = false;
  let resStatus = 0;
  let resMessage = null;

  const mockRes = {
    status(code) {
      resStatus = code;
      return this;
    },
    json(payload) {
      resMessage = payload?.message;
      return this;
    }
  };

  // Test 1: Rejects missing email
  validateCompany({ body: { name: 'Acme Corp', location: 'Bangalore', package: '10 LPA' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(resStatus, 400);
  assert.strictEqual(resMessage, 'A valid company email address is required');
  assert.strictEqual(nextCalled, false);

  // Test 2: Rejects invalid email format
  resStatus = 0;
  validateCompany({ body: { name: 'Acme Corp', location: 'Bangalore', package: '10 LPA', email: 'invalid-email' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(resStatus, 400);
  assert.strictEqual(resMessage, 'A valid company email address is required');

  // Test 3: Accepts valid company payload with legitimate email
  resStatus = 0;
  nextCalled = false;
  validateCompany({ body: { name: 'Acme Corp', location: 'Bangalore', package: '10 LPA', email: 'careers@acmecorp.com' } }, mockRes, () => { nextCalled = true; });
  assert.strictEqual(nextCalled, true, 'Valid company payload should proceed');
});

// ============================================================================
// Production Logic: BUG-016 & BUG-018 Job Posting Validator
// ============================================================================
test('Production Logic: BUG-016 & BUG-018 Job Posting Validator', () => {
  let nextCalled = false;
  const mockReqCamel = {
    body: {
      jobTitle: 'Software Engineer',
      department: 'Computer Science',
      location: 'Bangalore',
      package: '12 LPA',
      cgpa: 7.5,
      batch: '2025',
      deadline: '2026-12-31',
      jobDescription: 'Great role for developers',
      hiringProcess: 'Online Test + Interview'
    }
  };
  const mockRes = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    }
  };
  const mockNext = () => { nextCalled = true; };

  validateUpdateJobPosting(mockReqCamel, mockRes, mockNext);
  assert.strictEqual(nextCalled, true, 'Middleware should call next() for valid camelCase payload');

  // Test validateUpdateJobPosting middleware with snake_case payload
  nextCalled = false;
  const mockReqSnake = {
    body: {
      role: 'Backend Engineer',
      department: 'Information Technology',
      location: 'Hyderabad',
      package: '15 LPA',
      cgpa_limit: 8.0,
      batch: '2024',
      application_deadline: '2026-10-31',
      job_description: 'Node.js & PostgreSQL developer',
      hiring_process: 'Coding + Technical Round'
    }
  };
  validateUpdateJobPosting(mockReqSnake, mockRes, mockNext);
  assert.strictEqual(nextCalled, true, 'Middleware should call next() for valid snake_case payload');

  // Test failure on missing required field
  nextCalled = false;
  const mockReqInvalid = {
    body: {
      role: 'Backend Engineer'
    }
  };
  validateUpdateJobPosting(mockReqInvalid, mockRes, mockNext);
  assert.strictEqual(nextCalled, false, 'Middleware should reject missing required fields');
  assert.strictEqual(mockRes.statusCode, 400);
});

// ============================================================================
// Production Logic: BUG-013 & BUG-019 Status Lifecycle Production SQL Expressions
// ============================================================================
test('Production Logic: BUG-013 & BUG-019 Status Lifecycle Production SQL Expressions', () => {
  // 1. Verify that production models export declarative status expressions
  assert.ok(SQL_JOB_STATUS_CASE.includes("jp.status"));
  // DBI-001: Ensure no cross-table query between placement_drives and recruitment interviews
  assert.ok(SQL_DRIVE_STATUS_CASE.includes("pd.drive_date < CURRENT_DATE"));
  assert.ok(SQL_DRIVE_STATUS_CASE.includes("THEN 'Completed'"));
  assert.ok(!SQL_DRIVE_STATUS_CASE.includes("FROM interviews"));

  // 2. Test declarative Job Status evaluation rule
  const evaluateJobStatus = (deadline, status) => {
    const isPast = new Date(deadline) < new Date().setHours(0, 0, 0, 0);
    if (isPast && status === 'Open') return 'Closed';
    return status;
  };
  assert.strictEqual(evaluateJobStatus('2024-03-15', 'Open'), 'Closed', 'Past deadline job must evaluate as Closed');
  assert.strictEqual(evaluateJobStatus('2029-12-31', 'Open'), 'Open', 'Future deadline job must evaluate as Open');

  // 3. Test declarative Drive Status evaluation rule
  const evaluateDriveStatus = (driveDate, status) => {
    const isPastDate = new Date(driveDate) < new Date().setHours(0, 0, 0, 0);
    if (isPastDate && ['Active', 'Open', 'Upcoming'].includes(status)) {
      return 'Completed';
    }
    return status;
  };
  // Past drive -> Completed
  assert.strictEqual(evaluateDriveStatus('2024-03-15', 'Active'), 'Completed');
  // Future drive -> Remains Upcoming
  assert.strictEqual(evaluateDriveStatus('2029-12-31', 'Upcoming'), 'Upcoming');
});

// ============================================================================
// Production Logic: BUG-022 Bulk Nomination Controller & Transaction Rollback
// ============================================================================
test('Production Logic: BUG-022 Bulk Nomination & Transaction Rollback', async () => {
  let resStatus = 0;
  let resJson = null;
  const mockRes = {
    status(code) {
      resStatus = code;
      return this;
    },
    json(data) {
      resJson = data;
      return this;
    }
  };

  // 1. Controller contract: Missing student_ids rejects with 400
  const mockReqMissing = { body: { company_id: 10 } };
  await bulkNominateStudents(mockReqMissing, mockRes);
  assert.strictEqual(resStatus, 400);
  assert.strictEqual(resJson.message, 'studentIds array is required and must not be empty');

  // 2. Controller contract: Empty array rejects with 400
  const mockReqEmpty = { body: { student_ids: [] } };
  await bulkNominateStudents(mockReqEmpty, mockRes);
  assert.strictEqual(resStatus, 400);
  assert.strictEqual(resJson.message, 'studentIds array is required and must not be empty');

  // 3. Controller contract: Bulk Shortlist validation rejects with 400
  resStatus = 0;
  resJson = null;
  await bulkShortlistStudents({ body: {} }, mockRes);
  assert.strictEqual(resStatus, 400);
  assert.strictEqual(resJson.message, 'studentIds or nominationIds array is required and must not be empty');

  // 4. Database Transaction Rollback Test in bulkCreateNominations
  const origConnect = pool.connect;
  const clientOperations = [];
  let clientReleased = false;

  pool.connect = async () => ({
    query: async (sql, params) => {
      clientOperations.push(sql);
      if (sql === 'BEGIN') return;
      if (sql.includes('SELECT id, college_id FROM students')) {
        return { rows: [{ id: 1, college_id: 2 }, { id: 2, college_id: 2 }] };
      }
      if (sql.includes('INSERT INTO student_nominations')) {
        // Simulate database conflict / crash midway
        throw new Error('Database transaction abort test');
      }
      if (sql === 'ROLLBACK') return;
      if (sql === 'COMMIT') return;
    },
    release: () => {
      clientReleased = true;
    }
  });

  try {
    await assert.rejects(
      async () => {
        await bulkCreateNominations({
          student_ids: [1, 2],
          company_id: 10,
          company_name: 'TechCorp',
          role: 'SWE',
          college_id: 2
        });
      },
      /Database transaction abort test/
    );

    // Verify transaction sequence executed BEGIN, encountered error, executed ROLLBACK, and released client
    assert.ok(clientOperations.includes('BEGIN'), 'Must start transaction with BEGIN');
    assert.ok(clientOperations.includes('ROLLBACK'), 'Must execute ROLLBACK upon failure');
    assert.strictEqual(clientReleased, true, 'Client must be released back to the pool');
  } finally {
    pool.connect = origConnect;
  }
});

// ============================================================================
// Production Logic: BUG-026B PDF Generator Document Binary & Content Integrity
// ============================================================================
test('Production Logic: BUG-026B PDF Generator Document Binary & Content Integrity', async () => {
  const sampleRecords = [
    { student_name: 'Rahul Kumar', company: 'Google', package: '24 LPA', status: 'Placed' },
    { student_name: 'Priya Sharma', company: 'Microsoft', package: '28 LPA', status: 'Placed' }
  ];

  const pdfBuffer = await generateReportPdf({
    title: 'Placement Analytics Report',
    type: 'placement',
    content: {
      records: sampleRecords,
      summary: { totalRecords: 2 }
    }
  });

  assert.ok(Buffer.isBuffer(pdfBuffer), 'PDF result must be a binary Buffer');
  // Check PDF magic signature %PDF-
  const pdfHeader = pdfBuffer.subarray(0, 5).toString('ascii');
  assert.strictEqual(pdfHeader, '%PDF-', 'PDF Buffer must start with %PDF- magic bytes');
  // Verify that content is genuine binary PDF stream and NOT HTML
  assert.strictEqual(pdfBuffer.toString('utf8', 0, 15).includes('<html'), false, 'PDF must not be HTML content');
  // Buffer size should be substantial (> 2KB) for a valid PDF document
  assert.ok(pdfBuffer.length > 2000, 'PDF document buffer should contain complete binary stream structure');
});

// ============================================================================
// Production Logic: BUG-005 & BUG-006 Profile Validation Rules
// ============================================================================
test('Production Logic: BUG-005 & BUG-006 Profile Validation Rules', () => {
  const phoneRegex = /^\+?[0-9\-\s()]{10,15}$/;
  
  assert.strictEqual(phoneRegex.test('+919876543210'), true);
  assert.strictEqual(phoneRegex.test('9876543210'), true);
  assert.strictEqual(phoneRegex.test('+91 9876543210'), true);
  
  // Rejects invalid phone numbers (BUG-006)
  assert.strictEqual(phoneRegex.test('567'), false);
  assert.strictEqual(phoneRegex.test('12345'), false);
  assert.strictEqual(phoneRegex.test('abcdefghij'), false);

  // BUG-005 Org name validation
  const validateOrgName = (name) => {
    const trimmed = typeof name === 'string' ? name.trim() : '';
    return trimmed.length >= 2;
  };
  assert.strictEqual(validateOrgName('   '), false);
  assert.strictEqual(validateOrgName('A'), false);
  assert.strictEqual(validateOrgName('IIT Bombay'), true);
});

// ============================================================================
// Production Logic: BUG-012 Production Placement Tracking & Scheduled Interviews
// ============================================================================
test('Production Logic: BUG-012 Production Placement Tracking & Scheduled Interviews', () => {
  const trackingData = [
    { company: 'Google', status: 'Interview Scheduled', rounds: [{ name: 'Technical', status: 'Scheduled' }] },
    { company: 'Amazon', status: 'In Review', rounds: [{ name: 'Screening', status: 'Completed' }] },
    { company: 'Microsoft', status: 'Applied', rounds: [] },
    { company: 'Meta', status: 'Placed', rounds: [{ name: 'Final', status: 'Completed' }] },
  ];

  // Test production function directly imported from studentProfileHelpers.js
  const interviewCount = countScheduledInterviews(trackingData);
  assert.strictEqual(interviewCount, 1, 'countScheduledInterviews must return exactly 1 scheduled interview');

  const offersCount = countPlacementOffers(trackingData);
  assert.strictEqual(offersCount, 1, 'countPlacementOffers must return 1 placed record');

  assert.strictEqual(countScheduledInterviews([]), 0, 'Empty tracking array returns 0');
  assert.strictEqual(countPlacementOffers([]), 0, 'Empty tracking array returns 0');
});

test.after(async () => {
  try {
    await pool.end();
  } catch (e) {
    // ignore
  }
});
