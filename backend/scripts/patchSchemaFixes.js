import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');
import { pool } from '../config/db.js';

async function patchSchemaFixes() {
  console.log('🔧 Applying schema fixes and compatibility updates...');

  // 1. student_drive_progress updated_at, is_shortlisted, mentor_recommendation
  await pool.query(`
    ALTER TABLE student_drive_progress 
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ADD COLUMN IF NOT EXISTS is_shortlisted BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS mentor_recommendation TEXT;
  `);
  console.log('✅ student_drive_progress columns ensured');

  // 2. assessments questions and description
  await pool.query(`
    ALTER TABLE assessments 
    ADD COLUMN IF NOT EXISTS questions JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS description TEXT;
  `);
  console.log('✅ assessments questions & description columns ensured');

  // 3. offers columns
  await pool.query(`
    ALTER TABLE offers 
    ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS job_title VARCHAR(255),
    ADD COLUMN IF NOT EXISTS salary VARCHAR(100),
    ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'PENDING',
    ADD COLUMN IF NOT EXISTS offer_letter_url TEXT;
  `);
  console.log('✅ offers columns ensured');

  // 4. colleges user_id, email, status, name, etc.
  const collegeUsers = await pool.query(`SELECT id, email, full_name FROM users WHERE role = 'college'`);
  for (const cu of collegeUsers.rows) {
    const existing = await pool.query(`SELECT id FROM colleges WHERE user_id = $1 OR LOWER(email) = LOWER($2)`, [cu.id, cu.email]);
    let collegeId;
    if (!existing.rows.length) {
      const ins = await pool.query(`
        INSERT INTO colleges (name, email, user_id, status, location, established, website)
        VALUES ($1, $2, $3, 'approved', 'Bangalore, India', 2010, 'https://pragati.edu')
        RETURNING id
      `, [cu.full_name || 'Pragati Engineering College', cu.email, cu.id]);
      collegeId = ins.rows[0].id;
    } else {
      collegeId = existing.rows[0].id;
      await pool.query(`UPDATE colleges SET user_id = $1, status = 'approved' WHERE id = $2`, [cu.id, collegeId]);
    }

    // college_stats
    const cs = await pool.query(`SELECT id FROM college_stats WHERE college_id = $1`, [collegeId]);
    if (!cs.rows.length) {
      await pool.query(`
        INSERT INTO college_stats (college_id, total_students_enrolled, total_selected, active_drive_count, participation_rate, selection_rate)
        VALUES ($1, 250, 45, 5, 85.50, 68.20)
      `, [collegeId]);
    }
  }
  console.log('✅ colleges and college_stats profiles linked and verified');

  // 5. Link company users to companies table
  const companyUsers = await pool.query(`SELECT id, email, full_name FROM users WHERE role = 'company'`);
  for (const com of companyUsers.rows) {
    const existing = await pool.query(`SELECT id FROM companies WHERE user_id = $1 OR LOWER(email) = LOWER($2)`, [com.id, com.email]);
    if (!existing.rows.length) {
      await pool.query(`
        INSERT INTO companies (name, email, user_id, status)
        VALUES ($1, $2, $3, 'approved')
      `, [com.full_name || 'TechCorp Recruiter', com.email, com.id]);
    } else {
      await pool.query(`UPDATE companies SET user_id = $1, status = 'approved' WHERE id = $2`, [com.id, existing.rows[0].id]);
    }
  }
  console.log('✅ companies user links verified');

  console.log('🎉 All schema and entity patches applied successfully!');
  process.exit(0);
}

patchSchemaFixes().catch((err) => {
  console.error('❌ Patch error:', err);
  process.exit(1);
});
