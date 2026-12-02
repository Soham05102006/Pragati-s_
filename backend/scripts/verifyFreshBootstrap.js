/**
 * Guarded Fresh Disposable Database Bootstrap Verification (Task 3)
 * Strictly validates that POSTGRESQL_URI targets local disposable DB
 * `pragati_bootstrap_test` on 127.0.0.1:5001 (never Supabase or pragati_test).
 */
import { pool } from "../config/db.js";
import { verifyLocalPgTarget } from "../utils/localDbGuard.js";
import {
  assertSafeFreshTarget,
  migrationFiles,
  runMigrations,
  runMigrationsFresh,
} from "./migrate.js";
import { discoverHistoricalDemoData } from "../services/demoDataCleanup.service.js";

const EXPECTED_FRESH_DB = "pragati_bootstrap_test";
const EXPECTED_HOST = "127.0.0.1";
const EXPECTED_PORT = 5001;

async function verifyFreshBootstrap() {
  const connectionString = process.env.POSTGRESQL_URI || "";
  if (!connectionString) {
    throw new Error("POSTGRESQL_URI is required and must point to 127.0.0.1:5001/pragati_bootstrap_test");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing disposable fresh bootstrap verification under NODE_ENV=production");
  }

  assertSafeFreshTarget({
    dbName: EXPECTED_FRESH_DB,
    serverHost: EXPECTED_HOST,
    serverPort: EXPECTED_PORT,
    connectionString,
    confirmFresh: true,
    allowFreshEnv: process.env.ALLOW_FRESH_DB === "true",
    nodeEnv: process.env.NODE_ENV,
    allowedDatabases: [EXPECTED_FRESH_DB],
  });

  const target = await verifyLocalPgTarget(pool, {
    expectedDatabase: EXPECTED_FRESH_DB,
    expectedPort: EXPECTED_PORT,
  });

  console.log(`✅ Verified disposable local target: ${target.database} @ ${target.host}:${target.port}`);

  // 1. Wipe disposable pragati_bootstrap_test, then execute all migrations from empty DB
  //    with verified fresh-bootstrap demo seed stripping.
  await runMigrationsFresh({
    dbPool: pool,
    confirmFresh: true,
  });
  const firstRun = await runMigrations({
    dbPool: pool,
    stripDemoSeeds: true,
    stripDemoSeedsTargetDb: EXPECTED_FRESH_DB,
    isVerifiedFreshBootstrap: true,
  });

  // 2. Verify ledger completeness
  const ledgerRes = await pool.query(`SELECT COUNT(*)::int AS count FROM schema_migrations`);
  const recordedCount = Number(ledgerRes.rows[0]?.count || 0);
  if (recordedCount !== migrationFiles.length) {
    throw new Error(`Ledger count mismatch: recorded=${recordedCount}, expected=${migrationFiles.length}`);
  }

  // 3. Verify critical columns, constraints, indexes, and triggers
  const colCheck = await pool.query(
    `SELECT table_name, column_name
     FROM information_schema.columns
     WHERE table_schema = 'public'
       AND (
         (table_name = 'departments' AND column_name = 'college_id')
         OR (table_name = 'placement_drives' AND column_name = 'college_id')
         OR (table_name = 'interviews' AND column_name IN ('student_id', 'drive_id', 'title'))
         OR (table_name = 'student_nominations' AND column_name IN ('college_id', 'drive_id'))
       )`
  );
  if (colCheck.rows.length < 7) {
    throw new Error(`Missing required schema columns on fresh bootstrap: found ${colCheck.rows.length}/7`);
  }

  const trigCheck = await pool.query(
    `SELECT tgname FROM pg_trigger t
     JOIN pg_class c ON c.oid = t.tgrelid
     WHERE NOT t.tgisinternal
       AND tgname IN ('trg_students_department_ownership', 'trg_departments_college_change_guard')`
  );
  if (trigCheck.rows.length < 2) {
    throw new Error(`Missing required integrity triggers on fresh bootstrap: found ${trigCheck.rows.length}/2`);
  }

  // 4. Verify zero prohibited historical demo records remain
  const remainingDemo = await discoverHistoricalDemoData(pool);
  const demoRemainingTotal =
    remainingDemo.students.length +
    remainingDemo.colleges.length +
    remainingDemo.companies.length +
    remainingDemo.placementDrives.length +
    remainingDemo.departments.length +
    remainingDemo.assessments.length +
    remainingDemo.trainingCourses.length +
    remainingDemo.generatedReports.length;

  if (demoRemainingTotal !== 0) {
    throw new Error(
      `Prohibited demo data remained after clean bootstrap: ${JSON.stringify(remainingDemo)}`
    );
  }

  // 5. Verify required operational reference data remains preserved
  if (remainingDemo.protectedReferenceCounts.notificationTemplates < 5) {
    throw new Error(
      `Expected >= 5 notification_templates operational records, got ${remainingDemo.protectedReferenceCounts.notificationTemplates}`
    );
  }

  // 6. Verify migration replay idempotency
  const replay = await runMigrations({ dbPool: pool });
  if (replay.completed !== 0 || replay.skipped !== migrationFiles.length || replay.warnings !== 0) {
    throw new Error(`Replay invariant failed: ${JSON.stringify(replay)}`);
  }

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        database: target.dbName,
        registeredMigrations: migrationFiles.length,
        recordedMigrations: recordedCount,
        firstRun,
        demoStripped: firstRun.demoCleanup?.deletedCounts || null,
        protectedNotificationTemplates: remainingDemo.protectedReferenceCounts.notificationTemplates,
        replay,
      },
      null,
      2
    )
  );
}

verifyFreshBootstrap()
  .catch((err) => {
    console.error("❌ verifyFreshBootstrap failed:", err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end().catch(() => {});
  });
