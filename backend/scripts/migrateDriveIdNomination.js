import { pool } from '../config/db.js';

async function migrate() {
  console.log('Running migration: add drive_id to student_nominations...');
  await pool.query(`
    ALTER TABLE student_nominations
      ADD COLUMN IF NOT EXISTS drive_id INTEGER REFERENCES placement_drives(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_student_nominations_drive_id ON student_nominations(drive_id);
  `);
  console.log('Schema migration complete.');

  // Check placement drives
  const drivesRes = await pool.query('SELECT id, company, role FROM placement_drives');
  console.log('Placement drives in DB:', drivesRes.rows);

  // Link existing Google drive nominations (drive_id = 1) for students 10 and 13
  await pool.query(`
    UPDATE student_nominations
    SET drive_id = 1
    WHERE student_id IN (10, 13) AND LOWER(company_name) = 'google'
  `);

  // Row 80 has company_name: 'Netflix'. Find Netflix drive:
  const netflixDrive = drivesRes.rows.find(d => d.company.toLowerCase() === 'netflix');
  if (netflixDrive) {
    console.log('Linking Netflix nomination to drive ID:', netflixDrive.id);
    await pool.query(`
      UPDATE student_nominations
      SET drive_id = $1
      WHERE id = 80 AND LOWER(company_name) = 'netflix'
    `, [netflixDrive.id]);

    // Also update drive_nominations row 22 if present
    await pool.query(`
      UPDATE drive_nominations
      SET drive_id = $1
      WHERE student_id = 15 AND drive_id = 2
    `, [netflixDrive.id]);
  }

  // Check student_nominations after migration
  const snRes = await pool.query('SELECT id, student_id, company_name, drive_id, college_id FROM student_nominations');
  console.log('Current student_nominations:', snRes.rows);

  await pool.end();
  console.log('Migration and initial data alignment complete.');
}

migrate().catch(err => {
  console.error('Migration error:', err);
  process.exit(1);
});
