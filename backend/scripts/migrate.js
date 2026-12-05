import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";
import {
  pool,
  assertSafeDbTargetForExecution,
  getPostgresUriMetadata,
} from "../config/db.js";
import { verifyLocalPgTarget } from "../utils/localDbGuard.js";
import { cleanupHistoricalDemoSeeds } from "../services/demoDataCleanup.service.js";

export function shouldStripDemoSeedsAfterMigrate({
  env = process.env,
  stripDemoSeeds = false,
  isVerifiedFreshBootstrap = false,
  initialExecutedCount = null,
  completed = 0,
  totalFiles = 0,
  targetDbName = "",
  expectedTargetDb = null,
  isLocal = false,
} = {}) {
  const requested = stripDemoSeeds === true || env.STRIP_DEMO_SEEDS === "true";
  if (!requested) {
    return false;
  }

  const requiredTargetDb = expectedTargetDb || env.STRIP_DEMO_SEEDS_TARGET_DB || "";
  if (!requiredTargetDb || !targetDbName || targetDbName !== requiredTargetDb) {
    throw new Error(
      `Refusing STRIP_DEMO_SEEDS without matching target database confirmation (expected="${requiredTargetDb || "unset"}", actual="${targetDbName || "unknown"}").`
    );
  }

  if (!isLocal) {
    throw new Error(
      "Refusing automatic demo seed cleanup inside migrate.js on a non-local/shared database. Use cleanupDemoData.js with explicit approval instead."
    );
  }

  if (
    isVerifiedFreshBootstrap !== true ||
    Number(initialExecutedCount) !== 0 ||
    Number(totalFiles) <= 0 ||
    Number(completed) !== Number(totalFiles)
  ) {
    throw new Error(
      `Refusing automatic demo seed cleanup outside a verified empty-database fresh bootstrap (isVerifiedFreshBootstrap=${isVerifiedFreshBootstrap}, initialExecutedCount=${initialExecutedCount}, completed=${completed}, totalFiles=${totalFiles}).`
    );
  }

  return true;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.join(__dirname, "../migrations");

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
  "014_create_certificates.sql",
  "014_create_college_communication_announcements.sql",
  "019_create_notifications.sql",
  "college.department.course.seeddata.sql",
  "collegeStudentNominations.sql",
  "collegeAnalyticsDashboard.sql",
  "student_module.sql",
  "020_drive_student_nominations.sql",
  "020_update_student_drive_progress.sql",
  "021_create_student_certifications.sql",
  "021_fix_drive_data_redundancy.sql",
  "021_update_interviews_table.sql",
  "022_add_interviewer_name.sql",
  "022_seed_college_modules.sql",
  "015_upgrade_announcements_saas_fields.sql",
  "016_add_college_id_to_announcements.sql",
  "016_upgrade_companies_job_postings.sql",
  "017_create_job_posting_departments.sql",
  "018_add_job_postings_updated_at.sql",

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
  "003_create_lesson_resource_tables.sql",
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
  "062_fix_mentor_admin_module.sql",
  "063_fix_disputes_admin_module.sql",
  "062_ensure_departments_college_id.sql",
  "063_link_student_departments.sql",
  "064_fix_student_department_tenant_scoping.sql",
  "065_create_support_tickets.sql",
  "066_persist_placement_drive_form_fields.sql",
  "067_preserve_legacy_placement_drive_locations.sql",
  "064_add_admin_profile_and_settings.sql",
  "068_backfill_configured_departments.sql",
  "069_seed_notification_templates.sql",
  "069_sync_selected_nominations_with_shortlists.sql",
  "069_remediate_batch1_database_integrity.sql",
  "070_remediate_batch2_data_models.sql",
  "071_remediate_phase1_department_integrity.sql",
  "072_ensure_nomination_shortlist_tenant_columns.sql",
  "073_add_placement_drives_college_id.sql",
  "074_reconcile_phase4_runtime_schema.sql",
  "075_reconcile_college_reports_schema.sql",
  "076_create_email_and_auth_token_tables.sql",
  "076_reconcile_department_indexes_and_report_attribution.sql",
  "077_reconcile_post_075_report_attribution.sql",
  "078_harden_access_control_and_rls.sql",
  "079_reconcile_assessments_and_runtime_schema.sql",
  "080_certificates_nullable_drive_id.sql",
  "077_create_request_communication_system.sql",
  "078_optimize_request_communication_indexes.sql",
  "079_college_student_mentor_registration_and_views.sql",
  "081_gmail_email_system.sql"
];

export function assertSafeCliMigrationTarget({
  connectionString = process.env.POSTGRESQL_URI || "",
  databaseUrl = process.env.DATABASE_URL || "",
  cameFromEnvFile = getPostgresUriMetadata().postgresUriCameFromEnvFile,
  confirmRemote = false,
  confirmRemoteEnv = process.env.CONFIRM_REMOTE_MIGRATE,
  env = process.env,
  argv = process.argv,
  execArgv = process.execArgv,
} = {}) {
  assertSafeDbTargetForExecution({
    uri: connectionString,
    databaseUrl,
    cameFromEnvFile,
    env,
    argv,
    execArgv,
  });

  if (!connectionString) {
    throw new Error("POSTGRESQL_URI must be explicitly configured before running migrate.js CLI.");
  }

  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error("Invalid POSTGRESQL_URI provided to migrate.js CLI.");
  }

  const host = parsed.hostname;
  const port = parsed.port ? Number(parsed.port) : 5432;
  const database = parsed.pathname.replace(/^\//, "");
  const isRemote = REMOTE_CLOUD_HOST_PATTERN.test(connectionString) || !LOOPBACK_HOSTS.has(host);

  if (isRemote && !(confirmRemote === true && confirmRemoteEnv === "true")) {
    throw new Error(
      `Refusing CLI migration against non-local PostgreSQL host '${host}'${cameFromEnvFile ? " (loaded from backend/.env)" : ""}. Set POSTGRESQL_URI explicitly for local PostgreSQL (e.g. 127.0.0.1:5001/pragati_test), or pass --confirm-remote with CONFIRM_REMOTE_MIGRATE=true.`
    );
  }

  return { expectedHost: host, expectedPort: port, expectedDatabase: database, isRemote };
}

const DISPOSABLE_FRESH_DB_PATTERN =
  /^pragati_(?:bootstrap|clean|disposable|fresh|ephemeral)(?:_[a-z0-9_]+)?$/i;
const REMOTE_CLOUD_HOST_PATTERN =
  /(supabase\.(?:co|com)|neon\.tech|rds\.amazonaws\.com|database\.azure\.com|cloudsql|render\.com|railway\.app|herokuapp\.com)/i;
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function assertSafeFreshTarget({
  dbName,
  serverHost = null,
  serverPort = null,
  schema = "public",
  connectionString = "",
  confirmFresh = false,
  allowFreshEnv = false,
  nodeEnv = process.env.NODE_ENV,
  allowedDatabases = null,
} = {}) {
  if (nodeEnv === "production") {
    throw new Error("Refusing runMigrationsFresh in production environment (NODE_ENV=production).");
  }
  if (!confirmFresh || !allowFreshEnv) {
    throw new Error(
      "Refusing runMigrationsFresh without explicit confirmation: pass { confirmFresh: true } (or CLI --confirm-fresh) AND set ALLOW_FRESH_DB=true."
    );
  }

  let parsedHost = null;
  if (connectionString) {
    try {
      const parsed = new URL(connectionString);
      parsedHost = parsed.hostname;
    } catch {
      throw new Error("Refusing runMigrationsFresh: invalid connection string.");
    }
  }

  if (connectionString && REMOTE_CLOUD_HOST_PATTERN.test(connectionString)) {
    throw new Error(`Refusing runMigrationsFresh against remote/managed host (${parsedHost || "cloud"}).`);
  }
  if (parsedHost && !LOOPBACK_HOSTS.has(parsedHost)) {
    throw new Error(`Refusing runMigrationsFresh against non-local host '${parsedHost}'.`);
  }
  if (serverHost !== null && serverHost !== undefined && !LOOPBACK_HOSTS.has(String(serverHost))) {
    throw new Error(`Refusing runMigrationsFresh against non-loopback PostgreSQL server address '${serverHost}'.`);
  }

  const normalizedDb = String(dbName || "").trim();
  if (!normalizedDb || normalizedDb === "postgres") {
    throw new Error(`Refusing runMigrationsFresh against protected database '${normalizedDb || "<unknown>"}'.`);
  }
  if (normalizedDb.toLowerCase() === "pragati_test" && String(schema || "public") === "public") {
    throw new Error(
      "Refusing runMigrationsFresh on public schema of 'pragati_test': use a separate disposable local database (e.g. pragati_bootstrap_test) or an isolated test schema."
    );
  }

  const customAllowed = Array.isArray(allowedDatabases)
    ? new Set(allowedDatabases.map((d) => String(d).trim().toLowerCase()))
    : null;
  const isApprovedDisposableDb = customAllowed
    ? customAllowed.has(normalizedDb.toLowerCase())
    : DISPOSABLE_FRESH_DB_PATTERN.test(normalizedDb);

  if (String(schema || "public") === "public" && !isApprovedDisposableDb) {
    throw new Error(
      `Refusing runMigrationsFresh on unapproved database '${normalizedDb}' (server port ${serverPort ?? "unknown"}). Approved pattern: ${DISPOSABLE_FRESH_DB_PATTERN}`
    );
  }
}

export async function runMigrationsFresh(options = {}) {
  const targetClient = options.client || null;
  const targetPool = options.pool || options.dbPool || pool;
  const schema = options.schema || "public";
  const queryRunner = targetClient || targetPool;

  try {
    const { rows: idRows } = await queryRunner.query(
      `SELECT current_database() AS db_name, host(inet_server_addr()) AS server_host, inet_server_port() AS server_port`
    );
    const identity = idRows[0] || {};
    assertSafeFreshTarget({
      dbName: identity.db_name,
      serverHost: identity.server_host,
      serverPort: identity.server_port,
      schema,
      connectionString: options.connectionString ?? process.env.POSTGRESQL_URI ?? "",
      confirmFresh: options.confirmFresh === true,
      allowFreshEnv:
        options.allowFreshEnv === true || process.env.ALLOW_FRESH_DB === "true",
      nodeEnv: options.nodeEnv ?? process.env.NODE_ENV,
      allowedDatabases: options.allowedDatabases,
    });

    console.log(
      `Dropping existing tables and types in schema '${schema}' on local database '${identity.db_name}' (${identity.server_host || "local"}:${identity.server_port || "?"}) to start fresh...`
    );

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
    console.error("❌ Failed to drop existing database objects:", error.message || error);
    throw error;
  }
}

export async function verifyMigrationPostconditions(client, file, schema = 'public') {
  const currentSchema = schema || 'public';

  if (file === '062_ensure_departments_college_id.sql') {
    const res = await client.query(
      `SELECT udt_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'departments' AND column_name = 'college_id'`,
      [currentSchema]
    );
    if (res.rows.length === 0 || !['int2', 'int4', 'int8'].includes(res.rows[0].udt_name)) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.departments.college_id integer column missing`);
    }
    return true;
  } else if (file === '063_link_student_departments.sql') {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'students' AND column_name = 'department_id'`,
      [currentSchema]
    );
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.students.department_id column missing`);
    }
    return true;
  } else if (file === '064_fix_student_department_tenant_scoping.sql') {
    const colRes = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'students' AND column_name = 'department_id'`,
      [currentSchema]
    );
    if (colRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.students.department_id column missing`);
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
    return true;
  } else if (file === '062_add_college_social_links.sql') {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'colleges' AND column_name = 'social_links'`,
      [currentSchema]
    );
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.colleges.social_links column missing`);
    }
    return true;
  } else if (file === '003_create_lesson_resource_tables.sql') {
    const resLessons = await client.query(`SELECT to_regclass($1) AS tbl`, [`"${currentSchema}"."lessons"`]);
    const resResources = await client.query(`SELECT to_regclass($1) AS tbl`, [`"${currentSchema}"."resources"`]);
    if (!resLessons.rows[0]?.tbl || !resResources.rows[0]?.tbl) {
      throw new Error(`Postcondition failed for ${file}: lessons or resources table missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '014_create_certificates.sql') {
    const res = await client.query(`SELECT to_regclass($1) AS tbl`, [`"${currentSchema}"."certificates"`]);
    if (!res.rows[0]?.tbl) {
      throw new Error(`Postcondition failed for ${file}: certificates table missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '016_add_college_id_to_announcements.sql') {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'announcements' AND column_name = 'college_id'`,
      [currentSchema]
    );
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.announcements.college_id column missing`);
    }
    return true;
  } else if (file === '021_create_student_certifications.sql') {
    const res = await client.query(`SELECT to_regclass($1) AS tbl`, [`"${currentSchema}"."student_certifications"`]);
    if (!res.rows[0]?.tbl) {
      throw new Error(`Postcondition failed for ${file}: student_certifications table missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '022_add_interviewer_name.sql') {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'interviews' AND column_name = 'interviewer_name'`,
      [currentSchema]
    );
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.interviews.interviewer_name column missing`);
    }
    return true;
  } else if (file === '068_backfill_configured_departments.sql') {
    const colRes = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'departments' AND column_name = 'college_id'`,
      [currentSchema]
    );
    if (colRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.departments.college_id column missing`);
    }
    return true;
  } else if (file === '070_remediate_batch2_data_models.sql') {
    const res = await client.query(
      `SELECT 1 FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'mentor_projects' AND column_name = 'mentor_user_id'`,
      [currentSchema]
    );
    if (res.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: ${currentSchema}.mentor_projects.mentor_user_id column missing`);
    }
    return true;
  } else if (file === '071_remediate_phase1_department_integrity.sql') {
    const mismatchRes = await client.query(`
      SELECT COUNT(*)::int AS count
      FROM students s
      JOIN departments d ON s.department_id = d.id
      WHERE d.college_id IS NOT NULL
        AND (s.college_id IS NULL OR s.college_id != d.college_id)
    `);
    if (mismatchRes.rows[0].count > 0) {
      throw new Error(`Postcondition failed for ${file}: ${mismatchRes.rows[0].count} invalid student-department link(s) remain`);
    }
    const trigRes = await client.query(
      `SELECT 1 FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relname = 'students' AND t.tgname = 'trg_students_department_ownership' AND NOT t.tgisinternal`,
      [currentSchema]
    );
    if (trigRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: trg_students_department_ownership trigger missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '072_ensure_nomination_shortlist_tenant_columns.sql') {
    const nomRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'student_nominations' AND column_name IN ('college_id', 'drive_id')`,
      [currentSchema]
    );
    const shortRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'shortlisted_students' AND column_name = 'college_id'`,
      [currentSchema]
    );
    if (nomRes.rows.length < 2 || shortRes.rows.length < 1) {
      throw new Error(`Postcondition failed for ${file}: student_nominations(college_id, drive_id) or shortlisted_students.college_id missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '081_gmail_email_system.sql') {
    const tblRes = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_name IN ('email_logs', 'gmail_connections', 'email_drafts', 'email_audit_logs')`,
      [currentSchema]
    );
    if (tblRes.rows.length < 4) {
      throw new Error(`Postcondition failed for ${file}: expected Gmail email tables in ${currentSchema}`);
    }
    return true;
  } else if (file === '079_college_student_mentor_registration_and_views.sql') {
    const colRes = await client.query(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE table_schema = $1
         AND (
           (table_name = 'colleges' AND column_name = 'profile_code')
           OR (table_name = 'students' AND column_name IN ('student_code', 'registration_status'))
           OR (table_name = 'mentors' AND column_name IN ('college_id', 'mentor_code', 'creation_source', 'association_type', 'registration_status'))
         )`,
      [currentSchema]
    );
    const tblRes = await client.query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = 'request_views'`,
      [currentSchema]
    );
    if (colRes.rows.length < 8 || tblRes.rowCount === 0) {
      throw new Error(`Postcondition failed for ${file}: expected registration columns and request_views in ${currentSchema}`);
    }
    return true;
  } else if (file === '078_optimize_request_communication_indexes.sql') {
    const idxRes = await client.query(
      `SELECT indexname FROM pg_indexes
       WHERE schemaname = $1 AND indexname IN (
         'idx_colleges_user_id',
         'idx_companies_user_id',
         'idx_mentors_user_id',
         'idx_requests_created_at_id',
         'idx_requests_receiver_status_created',
         'idx_requests_sender_status_created',
         'idx_request_recipients_unread_partial'
       )`,
      [currentSchema]
    );
    if (idxRes.rows.length < 7) {
      throw new Error(`Postcondition failed for ${file}: expected Request & Communication performance indexes in ${currentSchema}`);
    }
    return true;
  } else if (file === '077_create_request_communication_system.sql') {
    const tblRes = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_name IN ('requests', 'request_recipients', 'request_messages')`,
      [currentSchema]
    );
    if (tblRes.rows.length < 3) {
      throw new Error(`Postcondition failed for ${file}: expected requests, request_recipients, request_messages in ${currentSchema}`);
    }
    const colRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'notifications' AND column_name = 'related_request_id'`,
      [currentSchema]
    );
    if (colRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: expected notifications.related_request_id column in ${currentSchema}`);
    }
    return true;
  } else if (file === '076_create_email_and_auth_token_tables.sql') {
    const tblRes = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = $1 AND table_name IN ('email_logs', 'password_reset_tokens', 'email_verification_tokens')`,
      [currentSchema]
    );
    if (tblRes.rows.length < 3) {
      throw new Error(`Postcondition failed for ${file}: expected email_logs, password_reset_tokens, email_verification_tokens in ${currentSchema}`);
    }
    return true;
  } else if (file === '073_add_placement_drives_college_id.sql') {
    const colRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'placement_drives' AND column_name = 'college_id'`,
      [currentSchema]
    );
    if (colRes.rows.length === 0) {
      throw new Error(`Postcondition failed for ${file}: placement_drives.college_id missing in ${currentSchema}`);
    }
    return true;
  } else if (file === '074_reconcile_phase4_runtime_schema.sql') {
    const notifCols = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'notifications' AND column_name IN ('sender_id', 'batch_id', 'recipient_name', 'recipient_email')`,
      [currentSchema]
    );
    const sdpCols = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'student_drive_progress' AND column_name IN ('updated_at', 'mentor_recommendation', 'is_shortlisted')`,
      [currentSchema]
    );
    const offerCols = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = $1 AND table_name = 'offers' AND column_name IN ('company_id', 'job_title', 'salary', 'status', 'offer_letter_url')`,
      [currentSchema]
    );
    if (notifCols.rows.length < 4 || sdpCols.rows.length < 3 || offerCols.rows.length < 5) {
      throw new Error(
        `Postcondition failed for ${file}: expected notifications(4), student_drive_progress(3), offers(5) columns in ${currentSchema}, got ${notifCols.rows.length}/${sdpCols.rows.length}/${offerCols.rows.length}`
      );
    }
    return true;
  }

  return false;
}

export function splitSqlStatements(sql) {
  const statements = [];
  let current = "";
  let singleQuote = false;
  let doubleQuote = false;
  let lineComment = false;
  let blockComment = false;
  let dollarTag = null;

  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    const next = sql[i + 1];
    if (lineComment) { current += char; if (char === "\n") lineComment = false; continue; }
    if (blockComment) { current += char; if (char === "*" && next === "/") { current += next; i += 1; blockComment = false; } continue; }
    if (dollarTag !== null) {
      if (sql.startsWith(dollarTag, i)) {
        current += dollarTag;
        i += dollarTag.length - 1;
        dollarTag = null;
      } else {
        current += char;
      }
      continue;
    }
    if (singleQuote) { current += char; if (char === "'" && next === "'") { current += next; i += 1; } else if (char === "'") singleQuote = false; continue; }
    if (doubleQuote) { current += char; if (char === '"' && next === '"') { current += next; i += 1; } else if (char === '"') doubleQuote = false; continue; }
    if (char === "$") {
      const match = /^(\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$)/.exec(sql.slice(i));
      if (match) {
        dollarTag = match[1];
        current += dollarTag;
        i += dollarTag.length - 1;
        continue;
      }
    }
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

export function isPoolRunner(db) {
  return Boolean(
    db &&
    typeof db.connect === "function" &&
    !(db instanceof pg.Client) &&
    typeof db.release !== "function"
  );
}

export async function ensureSchemaMigrationsTable(db = pool, schema = null) {
  const shouldCheckoutClient = isPoolRunner(db);
  const client = shouldCheckoutClient ? await db.connect() : db;
  let releaseError;

  try {
    if (schema) {
      await client.query(`SET search_path TO "${schema}", public;`);
    }
    await client.query("BEGIN");
    if (!schema) {
      await client.query(MIGRATION_LOCK_SQL);
    }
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
    if (shouldCheckoutClient) {
      client.release(releaseError);
    }
  }
}

export async function runMigrations(options = {}) {
  const targetClient = options.client || null;
  const targetPool = options.dbPool || options.pool || pool;
  const targetFiles = options.files || migrationFiles;
  const targetDir = options.dir || migrationsDir;
  const schema = options.schema || null;

  console.log("\n==============================");
  console.log("Running SQL migrations in strict order...");
  console.log("==============================\n");

  // Pre-flight check: duplicate registrations and missing migration files must fail BEFORE execution
  const seenFiles = new Set();
  const duplicateFiles = [];
  const missingFiles = [];

  for (const file of targetFiles) {
    if (seenFiles.has(file)) {
      duplicateFiles.push(file);
    }
    seenFiles.add(file);

    const hasVirtual = Boolean(options.virtualMigrations && options.virtualMigrations[file]);
    const filePath = path.join(targetDir, file);
    if (!hasVirtual && !fs.existsSync(filePath)) {
      missingFiles.push(file);
    }
  }

  if (duplicateFiles.length > 0) {
    throw new Error(`Duplicate registered migration file(s): ${duplicateFiles.join(", ")}`);
  }
  if (missingFiles.length > 0) {
    throw new Error(`Missing registered migration file(s): ${missingFiles.join(", ")}`);
  }

  const queryRunner = targetClient || targetPool;
  await ensureSchemaMigrationsTable(queryRunner, schema);

  if (schema && typeof queryRunner.query === "function") {
    await queryRunner.query(`SET search_path TO "${schema}", public;`);
  }

  const { rows: executedRows } = await queryRunner.query(
    "SELECT name FROM schema_migrations ORDER BY executed_at ASC"
  );
  const executedSet = new Set(executedRows.map((r) => r.name));
  const initialExecutedCount = executedSet.size;

  let completed = 0;
  let skipped = 0;
  let warnings = 0;

  for (const file of targetFiles) {
    const hasVirtual = Boolean(options.virtualMigrations && options.virtualMigrations[file]);
    const filePath = path.join(targetDir, file);

    if (executedSet.has(file)) {
      console.log(`⏩ Skipped (already executed): ${file}`);
      skipped += 1;
      continue;
    }

    console.log(`▶ Running: ${file}`);
    const sql = hasVirtual ? options.virtualMigrations[file] : fs.readFileSync(filePath, "utf8");
    const statements = splitSqlStatements(sql);

    const client = targetClient || (await targetPool.connect());
    const shouldRelease = !targetClient;
    let releaseError;

    try {
      if (schema) {
        await client.query(`SET search_path TO "${schema}", public;`);
      }
      await client.query("BEGIN");
      await client.query(MIGRATION_LOCK_SQL);

      const appliedRes = await client.query(
        "SELECT 1 FROM schema_migrations WHERE name = $1 LIMIT 1",
        [file]
      );

      if (appliedRes.rowCount > 0) {
        await client.query("COMMIT");
        console.log(`⏭ Skipping already applied: ${file}`);
        skipped += 1;
        continue;
      }

      for (const statement of statements) {
        await client.query(statement);
      }

      // Strictly verify schema postconditions before committing and recording
      await verifyMigrationPostconditions(client, file, schema || "public");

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

      // Never record a rolled-back migration as applied by default.
      // Legacy adoption requires explicit opt-in AND an implemented postcondition verifier that passes.
      const benignCodes = ["42P07", "42701", "42710", "23505"];
      const isDuplicateError = benignCodes.includes(error.code) ||
        (error.message && (error.message.includes("already exists") || error.message.includes("duplicate key")));

      if (options.allowLegacyAdoption === true && isDuplicateError) {
        try {
          if (schema) {
            await client.query(`SET search_path TO "${schema}", public;`);
          }
          const verified = await verifyMigrationPostconditions(client, file, schema || "public");
          if (!verified) {
            throw new Error(
              `No comprehensive postcondition verifier exists for ${file}; refusing to mark rolled-back migration as completed`
            );
          }
          await queryRunner.query(
            "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
            [file]
          );
          console.log(`✔ Recorded already-applied legacy migration with verified postconditions: ${file}`);
          completed += 1;
        } catch (verifyErr) {
          console.error(`❌ Migration ${file} failed legacy verification after duplicate error: ${verifyErr.message}`);
          throw verifyErr;
        }
      } else {
        console.error(`❌ Fatal migration error in ${file}:`, error.message || error);
        throw error;
      }
    } finally {
      if (shouldRelease) {
        client.release(releaseError);
      }
    }
  }

  let demoCleanup = null;
  const stripRequested = options.stripDemoSeeds === true || process.env.STRIP_DEMO_SEEDS === "true";
  if (!options.virtualMigrations && stripRequested) {
    const cleanupClient = targetClient || (await targetPool.connect());
    const releaseCleanupClient = !targetClient;
    try {
      if (schema) {
        await cleanupClient.query(`SET search_path TO "${schema}", public;`);
      }
      const targetMeta = await cleanupClient.query(
        `SELECT current_database() AS db_name, COALESCE(inet_server_addr()::text, 'local-socket') AS host`
      );
      const targetDbName = targetMeta.rows[0]?.db_name || "";
      const hostStr = String(targetMeta.rows[0]?.host || "").split("/")[0].toLowerCase();
      const uriHost = (() => {
        try {
          return new URL(process.env.POSTGRESQL_URI || "").hostname.toLowerCase();
        } catch {
          return "";
        }
      })();
      const isLocalTarget = LOOPBACK_HOSTS.has(hostStr) || LOOPBACK_HOSTS.has(uriHost);

      if (
        shouldStripDemoSeedsAfterMigrate({
          stripDemoSeeds: options.stripDemoSeeds === true,
          isVerifiedFreshBootstrap: options.isVerifiedFreshBootstrap === true,
          initialExecutedCount,
          completed,
          totalFiles: targetFiles.length,
          targetDbName,
          expectedTargetDb: options.stripDemoSeedsTargetDb || null,
          isLocal: isLocalTarget,
        })
      ) {
        demoCleanup = await cleanupHistoricalDemoSeeds(cleanupClient, {
          manageTransaction: !targetClient,
        });
        console.log(
          "🧹 Verified fresh-bootstrap guard stripped historical demo seed rows:",
          JSON.stringify(demoCleanup.deletedCounts)
        );
      }
    } finally {
      if (releaseCleanupClient) {
        cleanupClient.release();
      }
    }
  }

  console.log("\n==============================");
  console.log(`✅ Migrations finished. Completed: ${completed}, Skipped (already recorded): ${skipped}`);
  console.log("==============================\n");

  return { completed, skipped, warnings, demoCleanup };
}

export { migrationFiles as defaultMigrationFiles };

const isMainModule = Boolean(
  process.argv[1] &&
  (process.platform === "win32"
    ? path.resolve(process.argv[1]).toLowerCase() === path.resolve(__filename).toLowerCase()
    : path.resolve(process.argv[1]) === path.resolve(__filename))
);

if (isMainModule) {
  (async () => {
    try {
      const cliTarget = assertSafeCliMigrationTarget({
        confirmRemote: process.argv.includes("--confirm-remote"),
      });
      if (!cliTarget.isRemote) {
        const verified = await verifyLocalPgTarget(pool, {
          expectedDatabase: cliTarget.expectedDatabase,
          expectedHost: cliTarget.expectedHost,
          expectedPort: cliTarget.expectedPort,
        });
        console.log(
          `🔒 Verified local migration target: ${verified.host}:${verified.port}/${verified.database}`
        );
      }

      const stripDemoSeeds = process.argv.includes("--strip-demo-seeds");
      const targetArg = process.argv.find((arg) => arg.startsWith("--target-db="));
      const stripDemoSeedsTargetDb = targetArg ? targetArg.slice("--target-db=".length).trim() : null;
      const didFreshReset = process.argv.includes("--fresh");
      if (didFreshReset) {
        await runMigrationsFresh({
          confirmFresh: process.argv.includes("--confirm-fresh"),
        });
      }
      await runMigrations({
        stripDemoSeeds,
        stripDemoSeedsTargetDb,
        isVerifiedFreshBootstrap: didFreshReset && process.argv.includes("--confirm-fresh"),
      });
      process.exit(0);
    } catch (error) {
      console.error("\n💥 Fatal error during migration process:", error.message || error);
      process.exit(1);
    }
  })();
}
