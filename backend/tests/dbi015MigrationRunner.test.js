import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/db.js';
import { migrationFiles, runMigrations } from '../scripts/migrate.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../migrations');

after(async () => {
  await pool.end();
});

test('DBI-015: Migration runner registration and deterministic ordering', () => {
  const targetMigrations = [
    '003_create_lesson_resource_tables.sql',
    '014_create_certificates.sql',
    '016_add_college_id_to_announcements.sql',
    '021_create_student_certifications.sql',
    '022_add_interviewer_name.sql',
  ];

  // 1. All 5 reconciled migrations must be present in migrationFiles
  for (const file of targetMigrations) {
    assert.ok(
      migrationFiles.includes(file),
      `Migration ${file} must be registered in migrationFiles`
    );
  }

  // 2. No duplicate filenames registered
  const uniqueFiles = new Set(migrationFiles);
  assert.strictEqual(
    uniqueFiles.size,
    migrationFiles.length,
    'migrationFiles array must not contain duplicate migration files'
  );

  // 3. Deterministic dependency order checks
  const idx002 = migrationFiles.indexOf('002_create_content_tables.sql');
  const idx028 = migrationFiles.indexOf('028_create_student_learning_engine.sql');
  const idx051 = migrationFiles.indexOf('051_bridge_mentor_courses_to_student_learning.sql');
  const idx003 = migrationFiles.indexOf('003_create_lesson_resource_tables.sql');
  assert.ok(idx003 > idx002, '003_create_lesson_resource_tables must execute after 002_create_content_tables');
  assert.ok(idx003 > idx028, '003_create_lesson_resource_tables must execute after 028_create_student_learning_engine to resolve lessons schema dependency');
  assert.ok(idx003 > idx051, '003_create_lesson_resource_tables must execute after 051_bridge_mentor_courses_to_student_learning to ensure prerequisites and status columns exist before index creation');

  const idx013Placement = migrationFiles.indexOf('013_create_placement_drives.sql');
  const idx014Cert = migrationFiles.indexOf('014_create_certificates.sql');
  const idx043Cert = migrationFiles.indexOf('043_complete_certificate_prd.sql');
  assert.ok(idx014Cert > idx013Placement, '014_create_certificates must execute after 013_create_placement_drives');
  assert.ok(idx014Cert < idx043Cert, '014_create_certificates must execute before 043_complete_certificate_prd');

  const idx015Announce = migrationFiles.indexOf('015_upgrade_announcements_saas_fields.sql');
  const idx016Announce = migrationFiles.indexOf('016_add_college_id_to_announcements.sql');
  assert.ok(idx016Announce > idx015Announce, '016_add_college_id_to_announcements must execute after 015_upgrade_announcements_saas_fields');

  const idx020Progress = migrationFiles.indexOf('020_update_student_drive_progress.sql');
  const idx021Cert = migrationFiles.indexOf('021_create_student_certifications.sql');
  const idx024Profile = migrationFiles.indexOf('024_create_student_profile_foundation.sql');
  assert.ok(idx021Cert > idx020Progress, '021_create_student_certifications must execute after 020_update_student_drive_progress');
  assert.ok(idx021Cert < idx024Profile, '021_create_student_certifications must execute before 024_create_student_profile_foundation');

  const idx021Interview = migrationFiles.indexOf('021_update_interviews_table.sql');
  const idx022Interview = migrationFiles.indexOf('022_add_interviewer_name.sql');
  const idx030Interview = migrationFiles.indexOf('030_student_interview_foundation.sql');
  assert.ok(idx022Interview > idx021Interview, '022_add_interviewer_name must execute after 021_update_interviews_table');
  assert.ok(idx022Interview < idx030Interview, '022_add_interviewer_name must execute before 030_student_interview_foundation');
});

test('DBI-015: Migration files on disk validity and compatibility', () => {
  const targetMigrations = [
    '003_create_lesson_resource_tables.sql',
    '014_create_certificates.sql',
    '016_add_college_id_to_announcements.sql',
    '021_create_student_certifications.sql',
    '022_add_interviewer_name.sql',
  ];

  for (const file of targetMigrations) {
    const fullPath = path.join(migrationsDir, file);
    assert.ok(fs.existsSync(fullPath), `Migration file ${file} must exist on disk`);

    const sqlContent = fs.readFileSync(fullPath, 'utf8');

    // Runner manages transactions; migrations must not contain manual BEGIN/COMMIT blocks
    assert.ok(
      !/^\s*BEGIN\s*;/im.test(sqlContent),
      `${file} must not contain top-level BEGIN transaction statements`
    );
    assert.ok(
      !/^\s*COMMIT\s*;/im.test(sqlContent),
      `${file} must not contain top-level COMMIT transaction statements`
    );
  }

  // Check 021 uses name column for student_certifications
  const sql021 = fs.readFileSync(path.join(migrationsDir, '021_create_student_certifications.sql'), 'utf8');
  assert.ok(
    /name\s+VARCHAR/i.test(sql021),
    '021_create_student_certifications.sql must define column name VARCHAR, aligned with studentProfileModel'
  );

  // Check 014 uses IF NOT EXISTS for indexes
  const sql014 = fs.readFileSync(path.join(migrationsDir, '014_create_certificates.sql'), 'utf8');
  assert.ok(
    /CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS/i.test(sql014),
    '014_create_certificates.sql must use IF NOT EXISTS for index creation'
  );
});

test('DBI-015: Database ledger records and live schema postconditions', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks for DBI-015 (no database access)');
    return;
  }

  const targetMigrations = [
    '003_create_lesson_resource_tables.sql',
    '014_create_certificates.sql',
    '016_add_college_id_to_announcements.sql',
    '021_create_student_certifications.sql',
    '022_add_interviewer_name.sql',
  ];

  // 1. Verify all 5 migrations are recorded in schema_migrations
  const ledgerRes = await pool.query(
    'SELECT name FROM schema_migrations WHERE name = ANY($1::text[])',
    [targetMigrations]
  );
  const recorded = ledgerRes.rows.map(r => r.name);
  for (const file of targetMigrations) {
    assert.ok(
      recorded.includes(file),
      `Migration ${file} must be recorded in schema_migrations ledger`
    );
  }

  // 2. Verify 003 postconditions: lessons and resources tables exist
  const res003 = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('lessons', 'resources')
  `);
  const tables003 = res003.rows.map(r => r.table_name);
  assert.ok(tables003.includes('lessons'), 'lessons table must exist');
  assert.ok(tables003.includes('resources'), 'resources table must exist');

  // 3. Verify 014 postconditions: certificates table exists
  const res014 = await pool.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'certificates'
  `);
  assert.strictEqual(res014.rows.length, 1, 'certificates table must exist');

  // 4. Verify 016 postconditions: announcements.college_id column exists
  const res016 = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcements' AND column_name = 'college_id'
  `);
  assert.strictEqual(res016.rows.length, 1, 'announcements.college_id column must exist');

  // 5. Verify 021 postconditions: student_certifications table exists with name column
  const res021 = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'student_certifications' AND column_name = 'name'
  `);
  assert.strictEqual(res021.rows.length, 1, 'student_certifications.name column must exist');

  // 6. Verify 022 postconditions: interviews.interviewer_name column exists
  const res022 = await pool.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'interviews' AND column_name = 'interviewer_name'
  `);
  assert.strictEqual(res022.rows.length, 1, 'interviews.interviewer_name column must exist');
});

test('DBI-015: Idempotent re-execution safety of migration runner', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB idempotent run checks for DBI-015 (no database access)');
    return;
  }

  // Running runMigrations again on the already-applied schema should succeed without errors and skip all already applied migrations
  const result = await runMigrations();
  assert.strictEqual(result.completed, 0, 'No migrations should need to run on an already synchronized database');
  assert.ok(result.skipped >= 5, 'Reconciled migrations must be skipped cleanly as already applied');
});
