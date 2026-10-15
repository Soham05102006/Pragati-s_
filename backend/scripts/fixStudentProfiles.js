import { pool } from '../config/db.js';

async function fixStudentProfiles() {
  console.log('Fixing student_profiles table schema...');
  await pool.query(`
    ALTER TABLE student_profiles
      ALTER COLUMN "userId" DROP NOT NULL,
      ALTER COLUMN "college" DROP NOT NULL,
      ALTER COLUMN "createdAt" DROP NOT NULL,
      ALTER COLUMN "updatedAt" DROP NOT NULL,
      ALTER COLUMN "createdAt" SET DEFAULT NOW(),
      ALTER COLUMN "updatedAt" SET DEFAULT NOW();
  `);

  await pool.query(`
    ALTER TABLE student_profiles
      ADD COLUMN IF NOT EXISTS student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
      ADD COLUMN IF NOT EXISTS bio TEXT,
      ADD COLUMN IF NOT EXISTS gender VARCHAR(30),
      ADD COLUMN IF NOT EXISTS date_of_birth DATE,
      ADD COLUMN IF NOT EXISTS avatar_url TEXT,
      ADD COLUMN IF NOT EXISTS address_line1 VARCHAR(255),
      ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255),
      ADD COLUMN IF NOT EXISTS city VARCHAR(100),
      ADD COLUMN IF NOT EXISTS state VARCHAR(100),
      ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India',
      ADD COLUMN IF NOT EXISTS pincode VARCHAR(10),
      ADD COLUMN IF NOT EXISTS alternate_phone VARCHAR(20),
      ADD COLUMN IF NOT EXISTS alternate_email VARCHAR(255),
      ADD COLUMN IF NOT EXISTS profile_completeness INTEGER NOT NULL DEFAULT 0;
  `);

  await pool.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_student_profiles_student_id
      ON student_profiles(student_id)
      WHERE student_id IS NOT NULL;
  `);

  // Backfill student_id where possible
  await pool.query(`
    INSERT INTO student_profiles (student_id)
    SELECT s.id FROM students s
    WHERE NOT EXISTS (
      SELECT 1 FROM student_profiles sp WHERE sp.student_id = s.id
    );
  `);

  console.log('✅ student_profiles schema synced successfully!');
  process.exit(0);
}

fixStudentProfiles().catch(err => {
  console.error('❌ Error fixing student_profiles:', err);
  process.exit(1);
});
