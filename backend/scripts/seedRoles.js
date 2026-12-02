import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { assertSafeDemoSeedExecution } from '../utils/demoSeedGuard.js';

assertSafeDemoSeedExecution('seedRoles.js');

async function seedAllRoles() {
  console.log('🌱 Seeding verified logins for all roles into database...');
  const hash = await bcrypt.hash('Pragati123', 10);

  const roles = [
    { email: 'admin@pragati.edu', role: 'admin', name: 'Master System Admin' },
    { email: 'college@demo.edu', role: 'college', name: 'Pragati Engineering College' },
    { email: 'recruiter@techcorp.com', role: 'company', name: 'TechCorp Recruiter' },
    { email: 'mentor@demo.edu', role: 'mentor', name: 'Dr. Ramesh Sharma (Senior Mentor)' },
    { email: 'student@demo.edu', role: 'student', name: 'Demo Student' },
  ];

  for (const r of roles) {
    let authRes = await pool.query('SELECT id FROM auth_users WHERE email = $1', [r.email]);
    let authId;
    if (!authRes.rows.length) {
      const ins = await pool.query(
        'INSERT INTO auth_users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [r.email, hash, r.role]
      );
      authId = ins.rows[0].id;
    } else {
      authId = authRes.rows[0].id;
      await pool.query('UPDATE auth_users SET password_hash = $1 WHERE id = $2', [hash, authId]);
    }

    let userRes = await pool.query('SELECT id FROM users WHERE email = $1', [r.email]);
    let userId;
    if (!userRes.rows.length) {
      const ins = await pool.query(
        'INSERT INTO users (full_name, auth_user_id, email, role, username) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [r.name, authId, r.email, r.role, r.email.split('@')[0]]
      );
      userId = ins.rows[0].id;
    } else {
      userId = userRes.rows[0].id;
    }

    if (r.role === 'mentor') {
      const mRes = await pool.query('SELECT id FROM mentors WHERE user_id = $1', [userId]);
      let mentorId;
      if (!mRes.rows.length) {
        const ins = await pool.query(
          "INSERT INTO mentors (user_id, bio, expertise_tags, verified, status) VALUES ($1, $2, ARRAY['React', 'Node.js', 'PostgreSQL', 'AI'], true, 'active') RETURNING id",
          [userId, 'Senior Technology Architect & Corporate Trainer']
        );
        mentorId = ins.rows[0].id;
      } else {
        mentorId = mRes.rows[0].id;
      }

      const dRes = await pool.query('SELECT id FROM recruitment_drives WHERE mentor_id = $1', [mentorId]);
      if (!dRes.rows.length) {
        await pool.query(
          "INSERT INTO recruitment_drives (mentor_id, company_id, title, status) VALUES ($1, 1, 'Annual Placement & Hiring Drive 2025', 'active')",
          [mentorId]
        );
      }
    }
  }

  console.log('✅ All 5 roles (Admin, College, Company, Mentor, Student) are now active in Supabase!');
  process.exit(0);
}

seedAllRoles().catch((err) => {
  console.error('❌ Error seeding roles:', err);
  process.exit(1);
});
