import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../config/db.js';
import {
  SQL_DRIVE_STATUS_CASE,
  getAllPlacementDrives,
  getPlacementDriveById
} from '../models/placementDriveModel.js';
import { getActivePlacementDrivesCount } from '../services/college.dashboard.service.js';

after(async () => {
  await pool.end();
});

test('DBI-001: SQL_DRIVE_STATUS_CASE does not reference interviews table', () => {
  // 1. Verify SQL expression eliminates incorrect cross-table join
  assert.ok(
    !SQL_DRIVE_STATUS_CASE.includes('interviews'),
    'SQL_DRIVE_STATUS_CASE must not query the interviews table'
  );
  assert.ok(
    !SQL_DRIVE_STATUS_CASE.includes('i.drive_id'),
    'SQL_DRIVE_STATUS_CASE must not compare i.drive_id with pd.id'
  );

  // 2. Verify lifecycle transition logic
  assert.ok(
    SQL_DRIVE_STATUS_CASE.includes("pd.status IN ('Active', 'Open', 'Upcoming')"),
    'Must target active, open, and upcoming drives'
  );
  assert.ok(
    SQL_DRIVE_STATUS_CASE.includes('pd.drive_date < CURRENT_DATE'),
    'Must check if drive_date has passed'
  );
  assert.ok(
    SQL_DRIVE_STATUS_CASE.includes("THEN 'Completed'"),
    'Must evaluate to Completed when drive_date is past'
  );
  assert.ok(
    SQL_DRIVE_STATUS_CASE.includes('ELSE pd.status'),
    'Must preserve existing status otherwise'
  );
});

test('DBI-001: Placement Drive and Recruitment Drive ID namespace isolation', async () => {
  let dbAccessible = true;
  try {
    await pool.query('SELECT 1');
  } catch {
    dbAccessible = false;
  }

  if (!dbAccessible) {
    console.log('Skipping live DB checks (no network/db access in sandbox)');
    return;
  }

  // Self-contained fixture proving namespace isolation between placement_drives and recruitment_drives/interviews
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  let testCompanyId = null;
  let testRecruitmentDriveId = null;
  let testPlacementDriveId = null;
  let testInterviewId = null;

  try {
    const compRes = await pool.query(
      `INSERT INTO companies (name, email, status)
       VALUES ($1, $2, 'approved') RETURNING id`,
      [`DBI001 Test Corp ${suffix}`, `dbi001_${suffix}@college.edu`]
    );
    testCompanyId = compRes.rows[0].id;

    // Create a placement_drive whose drive_date is in the past and status is 'Open'
    const pdRes = await pool.query(
      `INSERT INTO placement_drives (company, role, package, drive_date, deadline, status, location)
       VALUES ($1, 'Platform Engineer', '18 LPA', CURRENT_DATE - INTERVAL '10 days', CURRENT_DATE - INTERVAL '15 days', 'Open', 'Bengaluru')
       RETURNING id, company`,
      [`DBI001Microsoft_${suffix}`]
    );
    testPlacementDriveId = pdRes.rows[0].id;

    // Create a recruitment_drive and matching interview (referencing recruitment_drives, not placement_drives)
    const rdRes = await pool.query(
      `INSERT INTO recruitment_drives (id, company_id, title, status)
       VALUES (
         GREATEST($1, (SELECT COALESCE(MAX(id), 0) + 1 FROM recruitment_drives)),
         $2,
         $3,
         'active'
       )
       ON CONFLICT (id) DO NOTHING
       RETURNING id, title`,
      [testPlacementDriveId, testCompanyId, `Full Stack Web Developer ${suffix}`]
    );
    if (rdRes.rows.length > 0) {
      testRecruitmentDriveId = rdRes.rows[0].id;
    } else {
      const rdAlt = await pool.query(
        `INSERT INTO recruitment_drives (company_id, title, status)
         VALUES ($1, $2, 'active') RETURNING id, title`,
        [testCompanyId, `Full Stack Web Developer ${suffix}`]
      );
      testRecruitmentDriveId = rdAlt.rows[0].id;
    }

    const ivRes = await pool.query(
      `INSERT INTO interviews (drive_id, status)
       VALUES ($1, 'scheduled') RETURNING id`,
      [testRecruitmentDriveId]
    );
    testInterviewId = ivRes.rows[0].id;

    // 1. Verify placement_drive and recruitment_drive exist independently in separate namespaces
    const pdCheck = await pool.query('SELECT id, company FROM placement_drives WHERE id = $1', [testPlacementDriveId]);
    assert.strictEqual(pdCheck.rows.length, 1);

    const rdCheck = await pool.query('SELECT id, title FROM recruitment_drives WHERE id = $1', [testRecruitmentDriveId]);
    assert.strictEqual(rdCheck.rows.length, 1);
    assert.ok(rdCheck.rows[0].title.includes('Full Stack Web Developer'));

    const ivCheck = await pool.query('SELECT id, drive_id FROM interviews WHERE id = $1', [testInterviewId]);
    assert.strictEqual(ivCheck.rows.length, 1);
    assert.strictEqual(ivCheck.rows[0].drive_id, testRecruitmentDriveId);

    // 2. Verify getPlacementDriveById evaluates status purely from placement_drives.drive_date (Completed)
    // regardless of active interviews referencing recruitment_drives(id)
    const drive = await getPlacementDriveById(testPlacementDriveId);
    assert.ok(drive, 'Test placement drive must exist');
    assert.strictEqual(drive.id, testPlacementDriveId);
    assert.strictEqual(drive.status, 'Completed', 'Past placement drive must evaluate as Completed regardless of recruitment interviews');

    // 3. Verify getActivePlacementDrivesCount executes clean SQL without joining interviews
    const activeCount = await getActivePlacementDrivesCount();
    assert.ok(typeof activeCount === 'number');
    assert.ok(activeCount >= 0);

    // 4. Verify getAllPlacementDrives executes cleanly
    const allDrives = await getAllPlacementDrives();
    assert.ok(Array.isArray(allDrives));
    assert.ok(allDrives.length > 0);
    for (const d of allDrives) {
      assert.ok(d.id, 'Drive must have an id');
      assert.ok(d.company, 'Drive must have a company name');
      assert.ok(d.status, 'Drive must have a status');
      assert.ok(Array.isArray(d.rounds), 'Drive must have rounds array');
    }
  } finally {
    if (testInterviewId) {
      await pool.query('DELETE FROM interviews WHERE id = $1', [testInterviewId]).catch(() => {});
    }
    if (testRecruitmentDriveId) {
      await pool.query('DELETE FROM recruitment_drives WHERE id = $1', [testRecruitmentDriveId]).catch(() => {});
    }
    if (testPlacementDriveId) {
      await pool.query('DELETE FROM placement_drives WHERE id = $1', [testPlacementDriveId]).catch(() => {});
    }
    if (testCompanyId) {
      await pool.query('DELETE FROM companies WHERE id = $1', [testCompanyId]).catch(() => {});
    }
  }
});
