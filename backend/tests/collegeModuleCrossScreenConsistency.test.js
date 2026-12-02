import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { pool } from '../config/db.js';
import * as dashboardService from '../services/college.dashboard.service.js';
import * as departmentModel from '../models/college.department.models.js';
import * as analyticsModel from '../models/collegeAnalytics.model.js';
import * as nominationStatsModel from '../models/collegeNominationStatistics.model.js';

describe('College Module Cross-Screen Consistency Verification', () => {
  const testSuffix = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;
  const deptCodeA = `AERO${Math.floor(100000 + Math.random() * 900000)}`;
  const deptCodeB = `BIOT${Math.floor(100000 + Math.random() * 900000)}`;
  const deptNameA = `Aerospace Engineering ${testSuffix}`;
  const deptNameB = `Biotechnology ${testSuffix}`;

  let authUserAId;
  let userAId;
  let collegeAId;
  let deptAId;
  let course1Id;
  let course2Id;
  let studentA1Id;
  let studentA2Id;
  let drive1Id;
  let drive2Id;

  let authUserBId;
  let userBId;
  let collegeBId;
  let deptBId;
  let studentB1Id;
  let studentB2Id;
  let studentB3Id;
  let drive3Id;
  let drive4Id;

  let dbTotal;
  let dbPlaced;
  let dbRate;
  let dbEligible;

  before(async () => {
    try {
      // Setup College A (2 students, 1 placed, 2 active drives, 1 dept with 2 courses and HOD)
      const emailA = `college_cons_a_${testSuffix}@pragati.edu`;
      const auARes = await pool.query(
        `INSERT INTO auth_users (email, role, password_hash)
         VALUES ($1, 'college', 'hash123') RETURNING id;`,
        [emailA]
      );
      authUserAId = auARes.rows[0].id;

      const uARes = await pool.query(
        `INSERT INTO users (email, role, auth_user_id, full_name)
         VALUES ($1, 'college', $2, 'Consistency College Admin A') RETURNING id;`,
        [emailA, authUserAId]
      );
      userAId = uARes.rows[0].id;

      const cARes = await pool.query(
        `INSERT INTO colleges (name, user_id, email, status, departments)
         VALUES ($1, $2, $3, 'approved', ARRAY[$4])
         RETURNING id, name;`,
        [`Consistency College Alpha ${testSuffix}`, authUserAId, emailA, deptNameA]
      );
      collegeAId = cARes.rows[0].id;
      const collegeAName = cARes.rows[0].name;

      const deptRes = await pool.query(
        `INSERT INTO departments (name, code, hod, is_active, college_id)
         VALUES ($1, $2, 'Dr. Alpha HOD', TRUE, $3)
         RETURNING id;`,
        [deptNameA, deptCodeA, collegeAId]
      );
      deptAId = deptRes.rows[0].id;

      const c1Res = await pool.query(
        `INSERT INTO college_courses (department_id, course_name, course_code, semester, credits, is_active)
         VALUES ($1, 'Web Technologies', $2, 6, 4, TRUE) RETURNING id;`,
        [deptAId, `WT${Math.floor(1000 + Math.random() * 9000)}`]
      );
      course1Id = c1Res.rows[0].id;

      const c2Res = await pool.query(
        `INSERT INTO college_courses (department_id, course_name, course_code, semester, credits, is_active)
         VALUES ($1, 'Database Systems', $2, 6, 4, TRUE) RETURNING id;`,
        [deptAId, `DB${Math.floor(1000 + Math.random() * 9000)}`]
      );
      course2Id = c2Res.rows[0].id;

      // Student A1: Prajwal Tulaskar (Placed, 50 LPA at LALA COMPANY)
      const sA1Res = await pool.query(
        `INSERT INTO students (
           name, email, college_id, college, enrollment_no, department, department_id,
           batch, semester, cgpa, placement_status, placed_at, package, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, '2024', 8, 9.0, 'Placed', 'LALA COMPANY', '50 LPA', 'verified')
         RETURNING id;`,
        ['Prajwal Tulaskar', `prajwal_${testSuffix}@test.edu`, collegeAId, collegeAName, `ENR_P_${testSuffix}`, deptNameA, deptAId]
      );
      studentA1Id = sA1Res.rows[0].id;

      // Student A2: Soham Krishna Ghatole (Eligible)
      const sA2Res = await pool.query(
        `INSERT INTO students (
           name, email, college_id, college, enrollment_no, department, department_id,
           batch, semester, cgpa, placement_status, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, '2025', 6, 8.5, 'Eligible', 'verified')
         RETURNING id;`,
        ['Soham Krishna Ghatole', `soham_${testSuffix}@test.edu`, collegeAId, collegeAName, `ENR_S_${testSuffix}`, deptNameA, deptAId]
      );
      studentA2Id = sA2Res.rows[0].id;

      // 2 Active placement drives eligible for Information Technology test department
      const d1Res = await pool.query(
        `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
         VALUES ('Google', 'Software Engineer', '12 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Bengaluru')
         RETURNING id;`
      );
      drive1Id = d1Res.rows[0].id;

      const d2Res = await pool.query(
        `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
         VALUES ('Microsoft', 'Cloud Architect', '15 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Hyderabad')
         RETURNING id;`
      );
      drive2Id = d2Res.rows[0].id;

      await pool.query(
        `INSERT INTO drive_eligibility (drive_id, cgpa_cutoff, allowed_branches)
         VALUES ($1, 7.0, ARRAY[$3]), ($2, 7.0, ARRAY[$3]);`,
        [drive1Id, drive2Id, deptNameA]
      );

      // Setup College B for Tenant Isolation verification (3 students, 2 placed, 2 drives)
      const emailB = `college_cons_b_${testSuffix}@pragati.edu`;
      const auBRes = await pool.query(
        `INSERT INTO auth_users (email, role, password_hash)
         VALUES ($1, 'college', 'hash123') RETURNING id;`,
        [emailB]
      );
      authUserBId = auBRes.rows[0].id;

      const uBRes = await pool.query(
        `INSERT INTO users (email, role, auth_user_id, full_name)
         VALUES ($1, 'college', $2, 'Consistency College Admin B') RETURNING id;`,
        [emailB, authUserBId]
      );
      userBId = uBRes.rows[0].id;

      const cBRes = await pool.query(
        `INSERT INTO colleges (name, user_id, email, status, departments)
         VALUES ($1, $2, $3, 'approved', ARRAY[$4])
         RETURNING id, name;`,
        [`Consistency College Beta ${testSuffix}`, authUserBId, emailB, deptNameB]
      );
      collegeBId = cBRes.rows[0].id;
      const collegeBName = cBRes.rows[0].name;

      const deptBRes = await pool.query(
        `INSERT INTO departments (name, code, hod, is_active, college_id)
         VALUES ($1, $2, 'Dr. Beta HOD', TRUE, $3)
         RETURNING id;`,
        [deptNameB, deptCodeB, collegeBId]
      );
      deptBId = deptBRes.rows[0].id;

      const sB1 = await pool.query(
        `INSERT INTO students (name, email, college_id, college, enrollment_no, department, department_id, batch, semester, cgpa, placement_status, placed_at, status)
         VALUES ('Beta Student 1', $1, $2, $3, $4, $5, $6, '2024', 8, 8.0, 'Placed', 'Amazon', 'verified') RETURNING id;`,
        [`beta1_${testSuffix}@test.edu`, collegeBId, collegeBName, `ENR_B1_${testSuffix}`, deptNameB, deptBId]
      );
      studentB1Id = sB1.rows[0].id;

      const sB2 = await pool.query(
        `INSERT INTO students (name, email, college_id, college, enrollment_no, department, department_id, batch, semester, cgpa, placement_status, placed_at, status)
         VALUES ('Beta Student 2', $1, $2, $3, $4, $5, $6, '2024', 8, 8.5, 'Placed', 'Apple', 'verified') RETURNING id;`,
        [`beta2_${testSuffix}@test.edu`, collegeBId, collegeBName, `ENR_B2_${testSuffix}`, deptNameB, deptBId]
      );
      studentB2Id = sB2.rows[0].id;

      const sB3 = await pool.query(
        `INSERT INTO students (name, email, college_id, college, enrollment_no, department, department_id, batch, semester, cgpa, placement_status, status)
         VALUES ('Beta Student 3', $1, $2, $3, $4, $5, $6, '2025', 6, 8.0, 'Eligible', 'verified') RETURNING id;`,
        [`beta3_${testSuffix}@test.edu`, collegeBId, collegeBName, `ENR_B3_${testSuffix}`, deptNameB, deptBId]
      );
      studentB3Id = sB3.rows[0].id;

      const d3Res = await pool.query(
        `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
         VALUES ('Netflix', 'Engineer', '20 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Bengaluru') RETURNING id;`
      );
      drive3Id = d3Res.rows[0].id;

      const d4Res = await pool.query(
        `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
         VALUES ('Meta', 'Engineer', '22 LPA', CURRENT_DATE + INTERVAL '10 days', CURRENT_DATE + INTERVAL '5 days', 'Open', 'Hyderabad') RETURNING id;`
      );
      drive4Id = d4Res.rows[0].id;

      await pool.query(
        `INSERT INTO drive_eligibility (drive_id, cgpa_cutoff, allowed_branches)
         VALUES ($1, 7.0, ARRAY[$3]), ($2, 7.0, ARRAY[$3]);`,
        [drive3Id, drive4Id, deptNameB]
      );
    } catch (err) {
      console.error('Cross-screen consistency setup error:', err);
      throw err;
    }
  });

  after(async () => {
    try {
      if (drive1Id) await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [drive1Id]);
      if (drive2Id) await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [drive2Id]);
      if (drive3Id) await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [drive3Id]);
      if (drive4Id) await pool.query('DELETE FROM drive_eligibility WHERE drive_id = $1', [drive4Id]);
      if (drive1Id) await pool.query('DELETE FROM placement_drives WHERE id = $1', [drive1Id]);
      if (drive2Id) await pool.query('DELETE FROM placement_drives WHERE id = $1', [drive2Id]);
      if (drive3Id) await pool.query('DELETE FROM placement_drives WHERE id = $1', [drive3Id]);
      if (drive4Id) await pool.query('DELETE FROM placement_drives WHERE id = $1', [drive4Id]);

      if (studentA1Id) await pool.query('DELETE FROM students WHERE id = $1', [studentA1Id]);
      if (studentA2Id) await pool.query('DELETE FROM students WHERE id = $1', [studentA2Id]);
      if (studentB1Id) await pool.query('DELETE FROM students WHERE id = $1', [studentB1Id]);
      if (studentB2Id) await pool.query('DELETE FROM students WHERE id = $1', [studentB2Id]);
      if (studentB3Id) await pool.query('DELETE FROM students WHERE id = $1', [studentB3Id]);

      if (course1Id) await pool.query('DELETE FROM college_courses WHERE id = $1', [course1Id]);
      if (course2Id) await pool.query('DELETE FROM college_courses WHERE id = $1', [course2Id]);
      if (deptAId) await pool.query('DELETE FROM departments WHERE id = $1', [deptAId]);
      if (deptBId) await pool.query('DELETE FROM departments WHERE id = $1', [deptBId]);

      if (collegeAId) await pool.query('DELETE FROM colleges WHERE id = $1', [collegeAId]);
      if (collegeBId) await pool.query('DELETE FROM colleges WHERE id = $1', [collegeBId]);

      if (userAId) await pool.query('DELETE FROM users WHERE id = $1', [userAId]);
      if (userBId) await pool.query('DELETE FROM users WHERE id = $1', [userBId]);

      if (authUserAId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserAId]);
      if (authUserBId) await pool.query('DELETE FROM auth_users WHERE id = $1', [authUserBId]);
    } catch (cleanErr) {
      console.error('Cross-screen consistency teardown error:', cleanErr.message);
    } finally {
      await pool.end().catch(() => {});
    }
  });

  it('1. Database Golden Record: College A ground truth has 2 students, 1 placed, 50% rate', async () => {
    const res = await pool.query(`
      SELECT 
        COUNT(*)::int as total,
        COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as placed,
        COUNT(*) FILTER (WHERE placement_status = 'Eligible')::int as eligible
      FROM students
      WHERE college_id = $1
    `, [collegeAId]);

    dbTotal = res.rows[0].total;
    dbPlaced = res.rows[0].placed;
    dbEligible = res.rows[0].eligible;
    dbRate = dbTotal > 0 ? `${Math.round((dbPlaced / dbTotal) * 100)}%` : '0%';

    assert.strictEqual(dbTotal, 2, 'Total students in DB must be 2');
    assert.strictEqual(dbPlaced, 1, 'Placed students in DB must be 1');
    assert.strictEqual(dbEligible, 1, 'Eligible candidates in DB must be 1');
    assert.strictEqual(dbRate, '50%', 'Placement rate must be 50%');
  });

  it('2. Dashboard Overview: matches database records exactly', async () => {
    const overview = await dashboardService.getDashboardOverview(userAId);
    assert.strictEqual(overview.success, true);
    assert.strictEqual(overview.data.totalStudents, dbTotal, 'Dashboard totalStudents must match DB ground truth');
    assert.strictEqual(overview.data.placementRate, dbRate, 'Dashboard placementRate must match DB ground truth');
    assert.strictEqual(overview.data.activeDrives, 2, 'Dashboard activeDrives must be 2');
  });

  it('3. Dashboard Stats: matches Dashboard Overview and DB without fake numbers', async () => {
    const overview = await dashboardService.getDashboardOverview(userAId);
    const statsRes = await dashboardService.getDashboardStats(userAId);
    assert.strictEqual(statsRes.success, true);
    const statsMap = Object.fromEntries(statsRes.data.map(s => [s.title, s.value]));

    assert.strictEqual(statsMap['Total Students'], String(overview.data.totalStudents));
    assert.strictEqual(statsMap['Placements'], String(dbPlaced));
    assert.strictEqual(statsMap['Placement Rate'], overview.data.placementRate);
    assert.strictEqual(statsMap['Active Drives'], String(overview.data.activeDrives));
    assert.strictEqual(statsMap['Companies'], '3', 'Scoped companies for College A must be 3 (LALA COMPANY, Google, Microsoft)');
    assert.strictEqual(statsMap['Faculty'], '1', 'Faculty must be 1 (HOD of active dept)');
    const internshipsCard = statsRes.data.find((s) => s.title === 'Internships');
    assert.ok(internshipsCard, 'Internships metric entry must exist');
    assert.strictEqual(internshipsCard.value, 'N/A', 'Internships must report N/A when no internships table exists');
    assert.strictEqual(internshipsCard.unavailable, true, 'Internships must declare unavailable: true without fabricated numeric count');
  });

  it('4. Departments Page: sum of students across departments matches 2, courses matches 2', async () => {
    const depts = await departmentModel.getAllDepartments({ collegeId: collegeAId });
    assert.ok(depts.length > 0, 'Departments should be returned');

    const aeroDept = depts.find(d => d.id === deptAId);
    assert.ok(aeroDept, 'College A department must exist');
    assert.strictEqual(Number(aeroDept.total_students), dbTotal, 'College A department student count must match DB ground truth');
    assert.strictEqual(Number(aeroDept.total_courses), 2, 'College A department must have 2 courses');
  });

  it('5. Analytics Page: dynamically computes 2 students, 1 placed, 50% rate, matching Dashboard', async () => {
    const overview = await dashboardService.getDashboardOverview(userAId);
    const analytics = await analyticsModel.getDashboardAnalytics(collegeAId, { batch: 'All' });
    assert.strictEqual(analytics.total_students, overview.data.totalStudents, 'Analytics total_students must match Dashboard');
    assert.strictEqual(analytics.total_placed, dbPlaced, 'Analytics total_placed must match DB');
    assert.strictEqual(Number(analytics.placement_rate), 50.00, 'Analytics placement_rate must be 50.00');
    assert.strictEqual(analytics.top_recruiter, 'LALA COMPANY', 'Analytics top_recruiter must be LALA COMPANY');
    assert.strictEqual(analytics.active_drives, overview.data.activeDrives, 'Analytics active_drives must match Dashboard Overview');
    assert.strictEqual(analytics.total_companies, 3, 'Analytics total_companies must be 3 (scoped to College A)');
  });

  it('6. Student Nomination Statistics: scoped to college, exactly matches DB eligible count', async () => {
    const stats = await nominationStatsModel.getNominationStatistics(collegeAId);
    const eligible = stats.total_eligible ?? stats.eligible_count;
    assert.strictEqual(eligible, dbEligible, 'Eligible candidates in active pool must match DB ground truth');
  });

  it('7. Tenant Isolation: College A and College B data do not bleed into each other', async () => {
    const collegeAStats = await analyticsModel.getDashboardAnalytics(collegeAId, { batch: 'All' });
    const collegeBStats = await analyticsModel.getDashboardAnalytics(collegeBId, { batch: 'All' });

    // College A has 2 students, College B has 3 students; College A has 3 companies, College B has 4 companies
    assert.notStrictEqual(collegeAStats.total_students, collegeBStats.total_students, 'College A and B must have distinct student counts');
    assert.strictEqual(collegeAStats.total_students, 2, 'College A must remain strictly 2 students');
    assert.strictEqual(collegeBStats.total_students, 3, 'College B has 3 scoped students');
    assert.strictEqual(collegeAStats.total_companies, 3, 'College A has 3 scoped companies');
    assert.strictEqual(collegeBStats.total_companies, 4, 'College B has 4 scoped companies');
    assert.notStrictEqual(collegeAStats.total_companies, collegeBStats.total_companies, 'College A and B must have distinct company counts');
  });
});
