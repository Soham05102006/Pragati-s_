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
export const migrationFiles = [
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
  "062_add_college_social_links.sql",
  "063_link_student_departments.sql",
  "064_fix_student_department_tenant_scoping.sql",
  "065_create_support_tickets.sql"
];


export async function runMigrationsFresh(options = {}) {
  const targetClient = options.client || null;
  const targetPool = options.pool || pool;
  const schema = options.schema || 'public';
  const queryRunner = targetClient || targetPool;

  try {
    console.log(`Dropping existing tables and types in schema '${schema}' to start fresh...`);

    const { rows: tables } = await queryRunner.query(`
      SELECT tablename FROM pg_tables WHERE schemaname = $1;
    `, [schema]);

    if (tables.length > 0) {
      const tableNames = tables.map((t) => `\"${schema}\".\"${t.tablename}\"`).join(", ");
      await queryRunner.query(`DROP TABLE IF EXISTS ${tableNames} CASCADE;`);
      console.log(`✔ Dropped ${tables.length} existing tables.`);
    }

    const { rows: types } = await queryRunner.query(`
      SELECT t.typname
      FROM pg_type t
      JOIN pg_namespace n ON t.typnamespace = n.oid
      WHERE n.nspname = $1 AND t.typtype = 'e';
    `, [schema]);

    if (types.length > 0) {
      const typeNames = types.map((t) => `\"${schema}\".\"${t.typname}\"`).join(", ");
      await queryRunner.query(`DROP TYPE IF EXISTS ${typeNames} CASCADE;`);
      console.log(`✔ Dropped ${types.length} existing custom types.`);
    }

    console.log("Database clean slate ready.");
  } catch (error) {
    console.error("❌ Failed to drop existing database objects:", error);
    throw error;
  }
}

export async function verifyMigrationPostconditions(client, file, schema = 'public') {
  const currentSchema = schema || 'public';
  if (file === '063_link_student_departments.sql') {
    const res = await client.query(`
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'students' AND column_name = 'department_id'
    `);
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: students.department_id column missing`);
    }
  } else if (file === '064_fix_student_department_tenant_scoping.sql') {
    const colRes = await client.query(`
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'students' AND column_name = 'department_id'
    `);
    if (colRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: students.department_id column missing`);
    }
    const mismatchRes = await client.query(`
      SELECT COUNT(*)::int as count 
      FROM students s 
      JOIN departments d ON s.department_id = d.id 
      WHERE s.college_id IS NOT NULL AND d.college_id IS NOT NULL AND s.college_id != d.college_id
    `);
    if (mismatchRes.rows[0].count > 0) {
      throw new Error(`Postcondition failed for ${file}: ${mismatchRes.rows[0].count} cross-tenant department links detected`);
    }
  } else if (file === '062_add_college_social_links.sql') {
    const res = await client.query(`
      SELECT 1 FROM information_schema.columns 
      WHERE table_name = 'colleges' AND column_name = 'social_links'
    `);
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: colleges.social_links column missing`);
    }
  }
}

export function splitSqlStatements(sql) {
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

export async function runMigrations(options = {}) {
  const targetClient = options.client || null;
  const targetPool = options.pool || pool;
  const targetFiles = options.files || migrationFiles;
  const schema = options.schema || null;

  console.log("\n==============================");
  console.log("Running SQL migrations in strict order...");
  console.log("==============================\n");

  const queryRunner = targetClient || targetPool;

  if (schema && targetClient) {
    await targetClient.query(`SET search_path TO "${schema}", public;`);
  }

  // Ensure schema_migrations table exists for migration tracking
  await queryRunner.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) PRIMARY KEY,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const { rows: executedRows } = await queryRunner.query(
    "SELECT name FROM schema_migrations ORDER BY executed_at ASC"
  );
  const executedSet = new Set(executedRows.map((r) => r.name));

  let completed = 0;
  let skipped = 0;

  for (const file of targetFiles) {
    if (executedSet.has(file)) {
      console.log(`⏩ Skipped (already executed): ${file}`);
      skipped += 1;
      continue;
    }

    const hasVirtual = Boolean(options.virtualMigrations && options.virtualMigrations[file]);
    const filePath = path.join(migrationsDir, file);
    if (!hasVirtual && !fs.existsSync(filePath)) {
      console.warn(`⚠️ File not found: ${filePath}`);
      continue;
    }

    console.log(`▶ Running: ${file}`);
    const sql = hasVirtual ? options.virtualMigrations[file] : fs.readFileSync(filePath, "utf8");
    const statements = splitSqlStatements(sql);

    const client = targetClient || (await targetPool.connect());
    const shouldRelease = !targetClient;
    try {
      if (schema) {
        await client.query(`SET search_path TO "${schema}", public;`);
      }
      await client.query("BEGIN");
      for (const statement of statements) {
        await client.query(statement);
      }
      // Strictly verify schema postconditions before committing and recording
      await verifyMigrationPostconditions(client, file, schema);

      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
      await client.query("COMMIT");
      console.log(`✔ Completed: ${file}`);
      completed += 1;
    } catch (error) {
      await client.query("ROLLBACK");

      // Check for legacy already-applied objects when tracking is introduced on an existing database
      const benignCodes = ["42P07", "42701", "42710", "23505"];
      const isDuplicateError = benignCodes.includes(error.code) || 
                               (error.message && (error.message.includes("already exists") || error.message.includes("duplicate key")));

      if (isDuplicateError) {
        // Distinguish existing verified objects from failed migrations:
        // Do NOT silently retry statements individually! Strictly verify required schema postconditions.
        try {
          if (schema) {
            await client.query(`SET search_path TO "${schema}", public;`);
          }
          await verifyMigrationPostconditions(client, file, schema);
          // Postconditions verified -> safely record that this migration is already satisfied in existing schema
          await queryRunner.query("INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [file]);
          console.log(`✔ Recorded already-applied migration with verified postconditions: ${file}`);
          completed += 1;
        } catch (verifyErr) {
          console.error(`❌ Migration ${file} failed postcondition verification after duplicate error: ${verifyErr.message}`);
          throw verifyErr;
        }
      } else {
        console.error(`❌ Fatal migration error in ${file}:`, error);
        throw error; // Stop deployment immediately!
      }
    } finally {
      if (shouldRelease) {
        client.release();
      }
    }
  }

  console.log("\n==============================");
  console.log(`✅ Migrations finished. Completed: ${completed}, Skipped (already recorded): ${skipped}`);
  console.log("==============================\n");

  return { completed, skipped };
}

const isMainModule = Boolean(
  process.argv[1] &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1])
);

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