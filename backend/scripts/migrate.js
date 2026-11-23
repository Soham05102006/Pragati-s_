import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../config/db.js";

import dotenv from "dotenv";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationsDir = path.join(__dirname, "../migrations");

// Hardcoded execution order based on the repository's current dependency graph.
// New migrations must be appended only after their prerequisites exist.
const migrationFiles = [
  "001_create_users_mentors.sql",
  "002_create_content_tables.sql",
  "005_create_company_management.sql",
  "004_create_college_management.sql",
  "005_create_student_management.sql",
  "005_create_recruitment_drives.sql",
  "005_create_company_tables.sql",
  "003_create_admin_dashboard.sql",
  "004_create_notifications.sql",
  "006_create_assessments.sql",
  "006_create_college_profiles.sql",
  "006_create_dashboard_support.sql",
  "006_create_training_coordination.sql",
  "006_create_mentor_management.sql",
  "006_create_question_bank.sql",
  "007_create_dashboard_tables.sql",
  "007_offers_hiring_tables.sql",
  "008_create_notifications.sql",
  "010_create_disputes.sql",
  "011_create_live_sessions_module.sql",
  "Students.sql",
  "006_update_interviews_table.sql",
  "008_create_coding_challenges.sql",
  "009_create_college_department_courses.sql",
  "009_create_reports_analytics_tables.sql",
  "011_create_job_posting_tables.sql",
  "012_create_jobs_table.sql",
  "013_create_reports_management_tables.sql",
  "013_create_placement_drives.sql",
  "014_create_college_communication_announcements.sql",
  "019_create_notifications.sql",
  "college.department.course.seeddata.sql",
  "collegeStudentNominations.sql",
  "collegeAnalyticsDashboard.sql",
  "student_module.sql",
  "020_drive_student_nominations.sql",
  "020_update_student_drive_progress.sql",
  "021_fix_drive_data_redundancy.sql",
  "021_update_interviews_table.sql",
  "022_seed_college_modules.sql",
  "015_upgrade_announcements_saas_fields.sql",
  "024_create_student_profile_foundation.sql",
  "025_create_student_assessment_engine.sql",
  "026_seed_student_assessment_demo.sql",
  "027_normalize_student_account_links.sql",
  "028_create_student_learning_engine.sql",
  "029_complete_student_capabilities.sql",
  "030_student_interview_foundation.sql",
  "031_complete_interview_timestamps.sql",
  "032_create_student_notification_delivery.sql",
  "033_create_student_placement_intelligence.sql",
  "034_complete_student_learning_experience.sql",
  "035_student_auth_onboarding.sql",
  "036_complete_student_live_sessions.sql",
  "037_complete_student_assignments.sql",
  "038_fix_assignment_resubmissions.sql",
  "039_complete_student_assessments.sql",
  "040_complete_student_coding_projects.sql",
  "041_ensure_assessment_description.sql",
  "042_fix_activity_submissions_legacy_schema.sql",
  "043_complete_certificate_prd.sql",
  "044_complete_student_interviews.sql",
  "045_fix_activity_submission_student_identity.sql",
  "046_create_mentor_direct_messages.sql",
  "047_add_assignment_mentor_owner.sql",
  "048_backfill_assignment_mentor_owners.sql",
  "049_add_course_metadata.sql",
  "050_add_course_settings.sql",
  "051_bridge_mentor_courses_to_student_learning.sql",
  "052_persist_mentor_activity_details.sql",
  "047_create_mentor_projects.sql",
  "053_activity_configuration.sql",
  "054_mentor_course_reliability.sql",
  "055_persist_mentor_session_slots.sql",
  "056_mark_mentor_course_demo_access.sql",
  "057_persist_mentor_forum.sql",
  "058_persist_mentor_learning_submission_feedback.sql",
  "059_add_quiz_question_marks.sql",
  "060_backfill_course_assignment_mentor_owners.sql",
  "061_add_mentor_settings_json.sql",
  "062_fix_mentor_admin_module.sql",
  "063_fix_disputes_admin_module.sql",
  "064_add_admin_profile_and_settings.sql"
];


async function runMigrationsFresh() {
  try {
    console.log("Dropping existing tables and types to start fresh...");

    const { rows: tables } = await pool.query(`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public';
    `);

    if (tables.length > 0) {
      const tableNames = tables.map((t) => `\"${t.tablename}\"`).join(", ");
      await pool.query(`DROP TABLE IF EXISTS ${tableNames} CASCADE;`);
      console.log(`✔ Dropped ${tables.length} existing tables.`);
    }

    const { rows: types } = await pool.query(`
      SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON t.typnamespace = n.oid
      WHERE n.nspname = 'public' AND t.typtype = 'e';
    `);

    if (types.length > 0) {
      const typeNames = types.map((t) => `\"${t.typname}\"`).join(", ");
      await pool.query(`DROP TYPE IF EXISTS ${typeNames} CASCADE;`);
      console.log(`✔ Dropped ${types.length} existing custom types.`);
    }

    console.log("Database clean slate ready.");
  } catch (error) {
    console.error("❌ Failed to drop existing database objects:", error);
    throw error;
  }
}

function splitSqlStatements(sql) {
  const statements = [];
  let current = "";
  let singleQuote = false;
  let doubleQuote = false;
  let lineComment = false;
  let blockComment = false;
  let dollarQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    const next = sql[i + 1];
    if (lineComment) { current += char; if (char === "\n") lineComment = false; continue; }
    if (blockComment) { current += char; if (char === "*" && next === "/") { current += next; i += 1; blockComment = false; } continue; }
    if (dollarQuote) { current += char; if (char === "$" && next === "$") { current += next; i += 1; dollarQuote = false; } continue; }
    if (singleQuote) { current += char; if (char === "'" && next === "'") { current += next; i += 1; } else if (char === "'") singleQuote = false; continue; }
    if (doubleQuote) { current += char; if (char === '"' && next === '"') { current += next; i += 1; } else if (char === '"') doubleQuote = false; continue; }
    if (char === "$" && next === "$") { dollarQuote = true; current += "$$"; i += 1; continue; }
    if (char === "-" && next === "-") { lineComment = true; current += "--"; i += 1; continue; }
    if (char === "/" && next === "*") { blockComment = true; current += "/*"; i += 1; continue; }
    if (char === "'") { singleQuote = true; current += char; continue; }
    if (char === '"') { doubleQuote = true; current += char; continue; }
    if (char === ";") { const statement = current.trim(); if (statement) statements.push(statement); current = ""; continue; }
    current += char;
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

import dns from "dns";
dns.setDefaultResultOrder("ipv4first");

const MIGRATION_LOCK_SQL =
  "SELECT pg_advisory_xact_lock(hashtext('pragati_schema_migrations'))";

export async function ensureSchemaMigrationsTable(db = pool) {
  const hasConnect = typeof db.connect === "function";
  const client = hasConnect ? await db.connect() : db;
  let releaseError;

  try {
    await client.query("BEGIN");
    await client.query(MIGRATION_LOCK_SQL);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name VARCHAR(255) PRIMARY KEY,
        executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackErr) {
      releaseError = rollbackErr;
    }
    throw error;
  } finally {
    if (hasConnect) {
      client.release(releaseError);
    }
  }
}

export async function runMigrations({
  dbPool = pool,
  files = migrationFiles,
  dir = migrationsDir,
} = {}) {
  console.log("\n==============================");
  console.log("Running SQL migrations in strict order...");
  console.log("==============================\n");

  await ensureSchemaMigrationsTable(dbPool);

  let completed = 0;
  let skipped = 0;
  let warnings = 0;

  for (const file of files) {
    const filePath = path.join(dir, file);
    if (!fs.existsSync(filePath)) {
      console.warn(`⚠️ File not found: ${filePath}`);
      continue;
    }

    const client = await dbPool.connect();
    let releaseError;

    try {
      await client.query("BEGIN");
      // Transaction-scoped advisory lock works with direct connections and PgBouncer transaction pooling.
      await client.query(MIGRATION_LOCK_SQL);

      const appliedRes = await client.query(
        "SELECT 1 FROM schema_migrations WHERE name = $1 LIMIT 1",
        [file]
      );
      if (appliedRes.rowCount > 0) {
        await client.query("COMMIT");
        console.log(`⏭️ Skipping already applied: ${file}`);
        skipped += 1;
        continue;
      }

      console.log(`▶ Running: ${file}`);
      const sql = fs.readFileSync(filePath, "utf8");
      const statements = splitSqlStatements(sql);

      for (const statement of statements) {
        await client.query(statement);
      }
      // Record migration only after every statement succeeds within the locked transaction.
      await client.query(
        "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [file]
      );
      await client.query("COMMIT");
      console.log(`✔ Completed: ${file}`);
      completed += 1;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackErr) {
        releaseError = rollbackErr;
      }
      console.warn(`⚠️ Warning in ${file}: ${error.message}`);
      warnings += 1;
    } finally {
      client.release(releaseError);
    }
  }

  console.log("\n==============================");
  console.log(
    `✅ Migrations finished. Completed: ${completed}, Already applied (skipped): ${skipped}, Handled with warnings: ${warnings}`
  );
  console.log("==============================\n");

  return { completed, skipped, warnings };
}

export { splitSqlStatements, migrationFiles };

const isMainModule =
  Boolean(process.argv[1]) &&
  (process.platform === "win32"
    ? path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase()
    : path.resolve(process.argv[1]) === path.resolve(__filename));

if (isMainModule) {
  (async () => {
    try {
      if (process.argv.includes("--fresh")) {
        await runMigrationsFresh();
      }
      await runMigrations();
      process.exit(0);
    } catch (error) {
      console.error("\n💥 Fatal error during migration process:", error);
      process.exit(1);
    }
  })();
}