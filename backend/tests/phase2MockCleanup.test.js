import test from "node:test";
import assert from "node:assert/strict";

import { pool } from "../config/db.js";
import {
  isDemoSeedAllowed,
  assertSafeDemoSeedExecution,
} from "../utils/demoSeedGuard.js";
import { isStage2MockEnabled } from "../config/testMockConfig.js";
import {
  getDashboardStats,
  getCollegeStats,
  getRecentActivities,
} from "../modules/company/services/companyDashboard.service.js";
import TrainingController from "../controllers/trainingController.js";
import TrainingService from "../services/trainingService.js";
import { getAcademicDetails } from "../services/student.service.js";
import { getDashboard as getMentorDashboard, getProfile as getMentorProfile } from "../controllers/mentor.controller.js";

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  return res;
};

test("Phase 2 Demo Seed Guard: blocks production, unflagged execution, and remote hosts", () => {
  assert.equal(isDemoSeedAllowed({ NODE_ENV: "production", ALLOW_DEV_DEMO_SEEDS: "true" }), false);
  assert.equal(isDemoSeedAllowed({ NODE_ENV: "development" }), false);
  assert.equal(isDemoSeedAllowed({ NODE_ENV: "development", ALLOW_DEV_DEMO_SEEDS: "true" }), true);

  assert.throws(
    () =>
      assertSafeDemoSeedExecution("test.js", {
        env: { NODE_ENV: "production", ALLOW_DEV_DEMO_SEEDS: "true" },
        connectionString: "postgresql://u:p@127.0.0.1:5001/pragati_test",
      }),
    /NODE_ENV=production/
  );

  assert.throws(
    () =>
      assertSafeDemoSeedExecution("test.js", {
        env: { NODE_ENV: "development" },
        connectionString: "postgresql://u:p@127.0.0.1:5001/pragati_test",
      }),
    /ALLOW_DEV_DEMO_SEEDS=true/
  );

  assert.throws(
    () =>
      assertSafeDemoSeedExecution("test.js", {
        env: { NODE_ENV: "development", ALLOW_DEV_DEMO_SEEDS: "true" },
        connectionString: "postgresql://u:p@db.example.supabase.co:5432/postgres",
      }),
    /refuses remote host/
  );

  assert.doesNotThrow(() =>
    assertSafeDemoSeedExecution("test.js", {
      env: { NODE_ENV: "development", ALLOW_DEV_DEMO_SEEDS: "true" },
      connectionString: "postgresql://u:p@127.0.0.1:5001/pragati_test",
    })
  );
});

test("Phase 2 Mock Switch: isStage2MockEnabled stays disabled in prod and unflagged dev", () => {
  const origEnv = process.env.NODE_ENV;
  const origFlag = process.env.ENABLE_STAGE2_TEST_MOCKS;
  try {
    process.env.NODE_ENV = "production";
    process.env.ENABLE_STAGE2_TEST_MOCKS = "true";
    assert.equal(isStage2MockEnabled(), false);

    process.env.NODE_ENV = "development";
    delete process.env.ENABLE_STAGE2_TEST_MOCKS;
    assert.equal(isStage2MockEnabled(), false);
  } finally {
    process.env.NODE_ENV = origEnv;
    if (origFlag === undefined) delete process.env.ENABLE_STAGE2_TEST_MOCKS;
    else process.env.ENABLE_STAGE2_TEST_MOCKS = origFlag;
  }
});

test("Phase 2 Company Dashboard: returns empty/zero results instead of mock defaults and scopes interviews by company", async () => {
  const originalQuery = pool.query;
  const queries = [];
  pool.query = async (sql, params) => {
    queries.push({ sql: String(sql), params });
    return { rows: [{ count: 0 }] };
  };

  try {
    const stats = await getDashboardStats(42);
    assert.deepStrictEqual(stats, {
      activeDrives: 0,
      totalApplications: 0,
      interviewsScheduled: 0,
      offersReleased: 0,
      hiringSuccessRate: 0,
    });
    const interviewQuery = queries.find((q) => /FROM interviews/i.test(q.sql));
    assert.ok(interviewQuery && /company_id\s*=\s*\$1/i.test(interviewQuery.sql), "interviews count must scope to company_id");
    assert.deepStrictEqual(interviewQuery.params, [42]);

    pool.query = async () => ({ rows: [] });
    assert.deepStrictEqual(await getCollegeStats(42), []);
    assert.deepStrictEqual(await getRecentActivities(42), []);
  } finally {
    pool.query = originalQuery;
  }
});

test("Phase 2 Company Training: fails closed on unlinked user and returns real empty DB results", async () => {
  const originalQuery = pool.query;
  pool.query = async (sql) => {
    if (/FROM companies WHERE user_id/i.test(sql)) return { rows: [] };
    if (/COUNT\(\*\)::int AS total/i.test(sql)) return { rows: [{ total: 0 }] };
    if (/AS "programCount"/i.test(sql)) {
      return { rows: [{ programCount: 0, completionRate: 0, attendanceRate: 0, engagementScore: "0.0", jobReadiness: 0 }] };
    }
    return { rows: [] };
  };

  try {
    const reqUnlinked = { user: { id: 99, role: "company" }, query: {} };
    const resUnlinked = createMockRes();
    await TrainingController.getTrainingPrograms(reqUnlinked, resUnlinked);
    assert.equal(resUnlinked.statusCode, 403);
    assert.equal(resUnlinked.body.success, false);

    const reqCompany = { user: { id: 99, companyId: 77, role: "company" }, query: {} };
    const resList = createMockRes();
    await TrainingController.getTrainingPrograms(reqCompany, resList);
    assert.equal(resList.statusCode, 200);
    assert.deepStrictEqual(resList.body.data, []);

    const stats = await TrainingService.getTrainingStats(77);
    assert.equal(stats.programCount, 0);
    assert.equal(stats.completionRate, 0);
    assert.equal(stats.attendanceRate, 0);
  } finally {
    pool.query = originalQuery;
  }
});

test("Phase 2 Student Academic Details: never invents synthetic semester grades", async () => {
  const originalQuery = pool.query;
  pool.query = async (sql) => {
    if (/FROM students/i.test(sql)) {
      return {
        rows: [{
          id: 15,
          name: "Real Student",
          cgpa: 8.4,
          semester: 6,
          course: "B.Tech",
          department: "Computer Science",
          batch: "2026",
        }],
      };
    }
    if (/FROM student_academic_details/i.test(sql)) {
      return { rows: [{ tenth_percentage: 91, twelfth_percentage: 89, backlogs: 0, active_backlogs: 0 }] };
    }
    return { rows: [] };
  };

  try {
    const res = await getAcademicDetails(15);
    assert.equal(res.success, true);
    assert.deepStrictEqual(res.data.semesters, []);
    assert.deepStrictEqual(res.data.academicPerformance, []);
    assert.equal(res.data.tenth_percentage, 91);
  } finally {
    pool.query = originalQuery;
  }
});

test("Phase 2 Mentor Controller: returns empty/zero dashboard and rejects unlinked profile instead of Demo Mentor fallback", async () => {
  const originalQuery = pool.query;
  pool.query = async () => ({ rows: [] });

  try {
    const reqNoUser = { user: {} };
    const resProfile = createMockRes();
    await getMentorProfile(reqNoUser, resProfile);
    assert.equal(resProfile.statusCode, 401);

    const reqMentor = { user: { id: 55, role: "mentor" } };
    const resDash = createMockRes();
    await getMentorDashboard(reqMentor, resDash);
    assert.equal(resDash.statusCode, 200);
    assert.equal(resDash.body.success, true);
    assert.equal(resDash.body.data.totalMentees, 0);
    assert.deepStrictEqual(resDash.body.data.upcomingSessions, []);
    assert.deepStrictEqual(resDash.body.data.topStudents, []);
    assert.deepStrictEqual(resDash.body.data.menteesProgress, []);
  } finally {
    pool.query = originalQuery;
  }
});
