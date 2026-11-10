import { describe, it } from 'node:test';
import assert from 'node:assert';
import { pool } from '../config/db.js';
import * as dashboardService from '../services/college.dashboard.service.js';
import * as departmentModel from '../models/college.department.models.js';
import * as analyticsModel from '../models/collegeAnalytics.model.js';
import * as nominationStatsModel from '../models/collegeNominationStatistics.model.js';

describe('College Module Cross-Screen Consistency Verification', () => {
  const COLLEGE_ID = 2; // Demo College Admin (user_id = 5)
  const USER_ID = 5;

  it('1. Database Golden Record: College 2 has exactly 2 students, 1 placed, 50% rate', async () => {
    const res = await pool.query(`
      SELECT 
        COUNT(*)::int as total,
        COUNT(*) FILTER (WHERE placement_status = 'Placed')::int as placed
      FROM students
      WHERE college_id = $1
    `, [COLLEGE_ID]);

    assert.strictEqual(res.rows[0].total, 2, 'Total students in DB must be 2');
    assert.strictEqual(res.rows[0].placed, 1, 'Placed students in DB must be 1');
  });

  it('2. Dashboard Overview: matches database records exactly', async () => {
    const overview = await dashboardService.getDashboardOverview(USER_ID);
    assert.strictEqual(overview.success, true);
    assert.strictEqual(overview.data.totalStudents, 2, 'Dashboard totalStudents must be 2');
    assert.strictEqual(overview.data.placementRate, '50%', 'Dashboard placementRate must be 50%');
    assert.strictEqual(overview.data.activeDrives, 2, 'Dashboard activeDrives must be 2');
  });

  it('3. Dashboard Stats: no hardcoded fake numbers for faculty or internships', async () => {
    const statsRes = await dashboardService.getDashboardStats(USER_ID);
    assert.strictEqual(statsRes.success, true);
    const statsMap = Object.fromEntries(statsRes.data.map(s => [s.title, s.value]));

    assert.strictEqual(statsMap['Total Students'], '2');
    assert.strictEqual(statsMap['Placements'], '1');
    assert.strictEqual(statsMap['Placement Rate'], '50%');
    assert.strictEqual(statsMap['Active Drives'], '2');
    assert.strictEqual(statsMap['Companies'], '3', 'Scoped companies for College 2 must be 3 (LALA COMPANY, Google, Microsoft)');
    assert.strictEqual(statsMap['Faculty'], '1', 'Faculty must be 1 (HOD of active dept)');
    assert.strictEqual(statsMap['Internships'], '0', 'Internships must be 0 (no fake 56)');
  });

  it('4. Departments Page: sum of students across departments matches 2, courses matches 2', async () => {
    const depts = await departmentModel.getAllDepartments({ collegeId: COLLEGE_ID });
    assert.ok(depts.length > 0, 'Departments should be returned');

    const totalStudents = depts.reduce((sum, d) => sum + Number(d.total_students), 0);
    const totalCourses = depts.reduce((sum, d) => sum + Number(d.total_courses), 0);

    assert.strictEqual(totalStudents, 2, `Sum of students across departments must be 2 (was ${totalStudents})`);
    assert.strictEqual(totalCourses, 2, `Sum of courses across departments must be 2 (was ${totalCourses})`);

    // Information Technology must have the 2 students
    const itDept = depts.find(d => d.name === 'Information Technology');
    assert.ok(itDept, 'IT department must exist');
    assert.strictEqual(Number(itDept.total_students), 2, 'IT department must have 2 students');
  });

  it('5. Analytics Page: dynamically computes 2 students, 1 placed, 50% rate, matching Dashboard', async () => {
    const analytics = await analyticsModel.getDashboardAnalytics(COLLEGE_ID, { batch: 'All' });
    assert.strictEqual(analytics.total_students, 2, 'Analytics total_students must be 2');
    assert.strictEqual(analytics.total_placed, 1, 'Analytics total_placed must be 1');
    assert.strictEqual(analytics.placement_rate, 50.00, 'Analytics placement_rate must be 50.00');
    assert.strictEqual(analytics.top_recruiter, 'LALA COMPANY', 'Analytics top_recruiter must be LALA COMPANY');
    assert.strictEqual(analytics.active_drives, 2, 'Analytics active_drives must be 2');
    assert.strictEqual(analytics.total_companies, 3, 'Analytics total_companies must be 3 (scoped to College 2)');
  });

  it('6. Student Nomination Statistics: scoped to college, 1 eligible candidate', async () => {
    const stats = await nominationStatsModel.getNominationStatistics(COLLEGE_ID);
    const eligible = stats.total_eligible ?? stats.eligible_count;
    assert.strictEqual(eligible, 1, 'Eligible candidates in active pool must be 1 (Soham)');
  });

  it('7. Tenant Isolation: College 1 and College 2 data do not bleed into each other', async () => {
    const college1Stats = await analyticsModel.getDashboardAnalytics(1, { batch: 'All' });
    const college2Stats = await analyticsModel.getDashboardAnalytics(2, { batch: 'All' });

    // College 1 has 3 students, College 2 has 2 students; College 1 has 4 companies, College 2 has 3
    assert.notStrictEqual(college1Stats.total_students, college2Stats.total_students, 'College 1 and 2 must have distinct student counts');
    assert.strictEqual(college2Stats.total_students, 2, 'College 2 must remain strictly 2 students');
    assert.strictEqual(college1Stats.total_companies, 4, 'College 1 has 4 scoped companies');
    assert.strictEqual(college2Stats.total_companies, 3, 'College 2 has 3 scoped companies');
    assert.notStrictEqual(college1Stats.total_companies, college2Stats.total_companies, 'College 1 and 2 must have distinct company counts');
  });
});
