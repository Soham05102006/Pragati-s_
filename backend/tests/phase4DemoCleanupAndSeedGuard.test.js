import test from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import { shouldStripDemoSeedsAfterMigrate } from '../scripts/migrate.js';
import {
  discoverHistoricalDemoData,
  cleanupHistoricalDemoSeeds,
  inspectReferencingForeignKeys,
  DEMO_STUDENT_EMAILS,
} from '../services/demoDataCleanup.service.js';
import {
  getDashboardOverview,
  getDashboardStats,
  getCollegeCompaniesCount,
} from '../services/college.dashboard.service.js';
import { getDashboardAnalytics } from '../models/collegeAnalytics.model.js';

const withMockPool = async (handler, fn) => {
  const origQuery = pool.query.bind(pool);
  pool.query = handler;
  try {
    return await fn();
  } finally {
    pool.query = origQuery;
  }
};

test('Phase 4 Seed Prevention: ordinary production migration upgrades NEVER strip demo seeds and STRIP_DEMO_SEEDS cannot bypass guards', () => {
  // Ordinary production upgrade (NODE_ENV=production, completed > 0, no opt-in) -> MUST NOT strip!
  assert.strictEqual(
    shouldStripDemoSeedsAfterMigrate({
      env: { NODE_ENV: 'production' },
      completed: 1,
      initialExecutedCount: 105,
      totalFiles: 106,
      targetDbName: 'postgres',
      isLocal: false,
    }),
    false
  );

  // Even starting from 0 in production WITHOUT explicit stripDemoSeeds/target proof -> MUST NOT strip!
  assert.strictEqual(
    shouldStripDemoSeedsAfterMigrate({
      env: { NODE_ENV: 'production' },
      completed: 106,
      initialExecutedCount: 0,
      totalFiles: 106,
      targetDbName: 'pragati_bootstrap_test',
      isVerifiedFreshBootstrap: true,
      isLocal: true,
    }),
    false
  );

  // STRIP_DEMO_SEEDS=true without matching STRIP_DEMO_SEEDS_TARGET_DB -> throws & refuses bypass!
  assert.throws(
    () =>
      shouldStripDemoSeedsAfterMigrate({
        env: { NODE_ENV: 'test', STRIP_DEMO_SEEDS: 'true' },
        completed: 106,
        initialExecutedCount: 0,
        totalFiles: 106,
        targetDbName: 'pragati_bootstrap_test',
        isVerifiedFreshBootstrap: true,
        isLocal: true,
      }),
    /target database confirmation/
  );

  // STRIP_DEMO_SEEDS=true on remote/shared database -> throws & refuses bypass!
  assert.throws(
    () =>
      shouldStripDemoSeedsAfterMigrate({
        env: {
          NODE_ENV: 'production',
          STRIP_DEMO_SEEDS: 'true',
          STRIP_DEMO_SEEDS_TARGET_DB: 'postgres',
        },
        completed: 106,
        initialExecutedCount: 0,
        totalFiles: 106,
        targetDbName: 'postgres',
        isVerifiedFreshBootstrap: true,
        isLocal: false,
      }),
    /non-local\/shared database/
  );

  // STRIP_DEMO_SEEDS=true on an existing database (initialExecutedCount > 0) -> throws & refuses!
  assert.throws(
    () =>
      shouldStripDemoSeedsAfterMigrate({
        env: {
          NODE_ENV: 'production',
          STRIP_DEMO_SEEDS: 'true',
          STRIP_DEMO_SEEDS_TARGET_DB: 'pragati_test',
        },
        completed: 1,
        initialExecutedCount: 105,
        totalFiles: 106,
        targetDbName: 'pragati_test',
        isVerifiedFreshBootstrap: false,
        isLocal: true,
      }),
    /empty-database fresh bootstrap/
  );

  // Verified local empty-DB bootstrap with exact matching target DB -> allowed!
  assert.strictEqual(
    shouldStripDemoSeedsAfterMigrate({
      env: {
        NODE_ENV: 'test',
        STRIP_DEMO_SEEDS: 'true',
        STRIP_DEMO_SEEDS_TARGET_DB: 'pragati_bootstrap_test',
      },
      completed: 106,
      initialExecutedCount: 0,
      totalFiles: 106,
      targetDbName: 'pragati_bootstrap_test',
      isVerifiedFreshBootstrap: true,
      isLocal: true,
    }),
    true
  );
});

test('Phase 4 Cleanup FK & Cascade Safety: pg_constraint analyzer blocks parent deletion when non-demo FK or CASCADE child exists', async () => {
  const fkFindings = await inspectReferencingForeignKeys(
    {
      async query(sql, params = []) {
        const text = String(sql);
        if (text.includes('FROM pg_constraint c')) {
          return {
            rows: [
              { child_table: 'departments', fk_column: 'college_id', delete_type: 'c' },
              { child_table: 'college_stats', fk_column: 'college_id', delete_type: 'c' },
            ],
          };
        }
        if (text.includes('FROM "departments"')) {
          return { rows: [{ count: 2 }] }; // 2 real departments with ON DELETE CASCADE
        }
        if (text.includes('FROM "college_stats"')) {
          return { rows: [{ count: 1 }] };
        }
        if (text.includes('FROM college_stats WHERE college_id = ANY')) {
          return { rows: [{ count: 1 }] };
        }
        if (text.includes('information_schema.columns')) {
          return { rows: [] };
        }
        return { rows: [{ count: 0 }] };
      },
    },
    'colleges',
    [20],
    { demoCollegeIds: [20] }
  );

  assert.strictEqual(fkFindings.length, 1);
  assert.strictEqual(fkFindings[0].childTable, 'departments');
  assert.strictEqual(fkFindings[0].deleteAction, 'CASCADE');
  assert.strictEqual(fkFindings[0].cascadeRisk, true);
  assert.strictEqual(fkFindings[0].nonDemoReferencingRows, 2);
});

test('Phase 4 Cleanup Safety: skips entities with non-demo FK dependents and rolls back transaction on error', async () => {
  const calls = [];
  const fakeClient = {
    async query(sql, params = []) {
      const text = String(sql).replace(/\s+/g, ' ').trim();
      calls.push({ text, params });
      if (text.includes('information_schema.tables') || text.includes('information_schema.columns')) {
        return { rows: [{ '?column?': 1 }] };
      }
      if (text.includes('FROM pg_constraint c')) {
        if (params[0] === 'colleges') {
          return { rows: [{ child_table: 'students', fk_column: 'college_id', delete_type: 'c' }] };
        }
        return { rows: [] };
      }
      if (text.includes('FROM "students"')) {
        return { rows: [{ count: 2 }] }; // 1 demo student + 1 non-demo student
      }
      if (text.includes('AND student_id = ANY')) {
        return { rows: [{ count: 1 }] };
      }
      if (text.includes('FROM students s')) {
        return { rows: [{ id: 10, user_id: 110, name: 'Rahul Sharma', email: 'rahul@test.com' }] };
      }
      if (text.includes('FROM colleges c')) {
        return { rows: [{ id: 20, user_id: 120, name: 'Pragati Institute of Technology', email: 'college@demo.edu' }] };
      }
      if (text.includes('FROM companies c')) {
        return { rows: [{ id: 30, user_id: 130, name: 'TechCorp India', email: 'hr@techcorp.com' }] };
      }
      if (text.includes('FROM notification_templates')) {
        return { rows: [{ count: 5 }] };
      }
      return { rows: [], rowCount: 0 };
    },
  };

  const result = await cleanupHistoricalDemoSeeds(fakeClient, { manageTransaction: true });
  assert.ok(calls.some((c) => c.text === 'BEGIN'));
  assert.ok(calls.some((c) => c.text === 'COMMIT'));
  assert.ok(result.skippedDueToDependencies.some((x) => x.entity === 'colleges(college@demo.edu)'));
  assert.strictEqual(result.deletedCounts.colleges, 0);
  assert.strictEqual(result.protectedReferenceCounts.notificationTemplates, 5);
  assert.ok(!calls.some((c) => c.text.includes('DELETE FROM notification_templates')));

  // Rollback verification on failure
  const rollbackCalls = [];
  const failingClient = {
    async query(sql) {
      const text = String(sql).replace(/\s+/g, ' ').trim();
      rollbackCalls.push(text);
      if (text.startsWith('DELETE FROM')) throw new Error('Simulated delete constraint failure');
      if (text.includes('FROM students s')) {
        return { rows: [{ id: 10, user_id: 110, name: 'Rahul Sharma', email: 'rahul@test.com' }] };
      }
      if (text.includes('information_schema')) return { rows: [{ '?column?': 1 }] };
      if (text.includes('FROM pg_constraint c')) return { rows: [] };
      return { rows: [], rowCount: 0 };
    },
  };
  await assert.rejects(
    cleanupHistoricalDemoSeeds(failingClient, { manageTransaction: true }),
    /Simulated delete constraint failure/
  );
  assert.ok(rollbackCalls.includes('ROLLBACK'));
  assert.ok(!rollbackCalls.includes('COMMIT'));
  assert.ok(DEMO_STUDENT_EMAILS.includes('student@demo.edu'));
});

test('Phase 4 Discovery Provenance: requires multi-attribute corroborating predicates rather than name/email alone', async () => {
  const capturedSql = [];
  const mockClient = {
    async query(sql) {
      const text = String(sql);
      capturedSql.push(text);
      if (text.includes('information_schema')) return { rows: [{ '?column?': 1 }] };
      if (text.includes('FROM notification_templates')) return { rows: [{ count: 5 }] };
      return { rows: [] };
    },
  };
  const found = await discoverHistoricalDemoData(mockClient);
  assert.strictEqual(found.protectedReferenceCounts.notificationTemplates, 5);
  assert.ok(!capturedSql.some((s) => s.includes("ILIKE '%demo%'") || s.includes("ILIKE '%test%'")));
  assert.ok(capturedSql.some((s) => s.includes("s.name = 'Rahul Sharma'") && s.includes("s.enrollment_year")));
  assert.ok(capturedSql.some((s) => s.includes("c.name = 'Pragati Institute of Technology'") && s.includes("c.website = 'https://pragati.edu'")));
  assert.ok(capturedSql.some((s) => s.includes("pd.package = '32 LPA'") && s.includes("pd.drive_date = DATE '2026-10-15'")));
});

test('Phase 4 Task 1 & 2 Dashboard Consistency: overview, stats, analytics scope by collegeId and Internships reports unavailable without table', async () => {
  const queries = [];
  let hasInternshipsTable = false;

  await withMockPool(async (sql, params = []) => {
    const text = String(sql).replace(/\s+/g, ' ').trim();
    queries.push({ text, params });
    if (text.includes("to_regclass('public.internships')")) {
      return { rows: [{ tbl: hasInternshipsTable ? 'public.internships' : null }] };
    }
    if (text.includes('FROM internships WHERE college_id = $1')) {
      return { rows: [{ count: 4 }] };
    }
    if (text.includes('COUNT(DISTINCT company_name)::int AS count')) {
      assert.strictEqual(params[0], 101, 'companies count must be scoped to collegeId 101');
      return { rows: [{ count: 3 }] };
    }
    if (text.includes('COUNT(DISTINCT pd.id)::int AS count') && text.includes('placement_drives pd')) {
      assert.strictEqual(params[0], 101, 'activeDrives must be scoped to collegeId 101');
      return { rows: [{ count: 2 }] };
    }
    if (text.includes('SUM(ds.total_faculty)')) {
      assert.strictEqual(params[0], 101, 'faculty count must be scoped to collegeId 101');
      return { rows: [{ count: 1 }] };
    }
    if (text.includes('FROM colleges c') && text.includes("u.role = 'college'")) {
      return { rows: [{ id: 101, name: 'College Alpha', departments: ['CS'] }] };
    }
    if (text.includes('FROM students') && text.includes('total_placed')) {
      return { rows: [{ total_students: 2, total_placed: 1, average_package: 12 }] };
    }
    if (text.includes('FROM students WHERE college_id = $1') && text.includes("placement_status = 'Placed'")) {
      return { rows: [{ count: '1' }] };
    }
    if (text.includes('FROM students WHERE college_id = $1')) {
      return { rows: [{ count: '2' }] };
    }
    return { rows: [{ count: 0, total_nominated: 0, total_shortlisted: 0 }] };
  }, async () => {
    const overview = await getDashboardOverview(1);
    assert.strictEqual(overview.data.activeDrives, 2);

    const statsRes = await getDashboardStats(1);
    const statsMap = Object.fromEntries(statsRes.data.map((s) => [s.title, s.value]));
    assert.strictEqual(statsMap['Active Drives'], '2');
    assert.strictEqual(statsMap['Companies'], '3');
    assert.strictEqual(statsMap['Faculty'], '1');
    const internshipsNoTable = statsRes.data.find((s) => s.title === 'Internships');
    assert.strictEqual(internshipsNoTable.value, 'N/A');
    assert.strictEqual(internshipsNoTable.unavailable, true);

    hasInternshipsTable = true;
    const statsWithTable = await getDashboardStats(1);
    const internshipsWithTable = statsWithTable.data.find((s) => s.title === 'Internships');
    assert.strictEqual(internshipsWithTable.value, '4');
    assert.strictEqual(internshipsWithTable.unavailable, undefined);

    const analytics = await getDashboardAnalytics(101, { batch: 'All' });
    assert.strictEqual(analytics.active_drives, 2);
    assert.strictEqual(analytics.total_companies, 3);

    // Ensure getCollegeCompaniesCount evaluates pd.status directly (preserves historical drive associations)
    await getCollegeCompaniesCount(101);
    const companyUnionSql = queries.find((q) => q.text.includes('COUNT(DISTINCT company_name)::int AS count'));
    assert.ok(companyUnionSql, 'Expected getCollegeCompaniesCount union query');
    assert.ok(companyUnionSql.text.includes("WHERE pd.status IN ('Active', 'Open', 'Upcoming')"));
    assert.ok(!companyUnionSql.text.includes('WHEN pd.status IN'));
  });

  assert.ok(!queries.some((q) => q.text === 'SELECT COUNT(*)::int AS count FROM companies'));
});
