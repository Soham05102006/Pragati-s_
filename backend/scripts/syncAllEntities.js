import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');
import { pool } from '../config/db.js';
import bcrypt from 'bcryptjs';

async function syncAllEntities() {
  console.log('🔄 Syncing all 5 role accounts and profiles in database...');
  const hash = await bcrypt.hash('Pragati123', 10);

  const accounts = [
    { email: 'student@demo.edu', role: 'student', name: 'Demo Student' },
    { email: 'student@pragati.com', role: 'student', name: 'Demo Student' },
    { email: 'student@example.com', role: 'student', name: 'Demo Student' },
    { email: 'college@demo.edu', role: 'college', name: 'Pragati Engineering College' },
    { email: 'college@pragati.com', role: 'college', name: 'Demo College Admin' },
    { email: 'college@example.com', role: 'college', name: 'Demo College Admin' },
    { email: 'recruiter@techcorp.com', role: 'company', name: 'TechCorp Recruiter' },
    { email: 'company@pragati.com', role: 'company', name: 'Demo Company Recruiter' },
    { email: 'company@gmail.com', role: 'company', name: 'Demo Company Recruiter' },
    { email: 'mentor@demo.edu', role: 'mentor', name: 'Dr. Ramesh Sharma' },
    { email: 'mentor@pragati.com', role: 'mentor', name: 'Demo Mentor' },
    { email: 'mentor@example.com', role: 'mentor', name: 'Demo Mentor' },
    { email: 'admin@pragati.edu', role: 'admin', name: 'Master System Admin' },
    { email: 'admin@pragati.com', role: 'admin', name: 'Demo Administrator' },
    { email: 'admin@example.com', role: 'admin', name: 'Demo Administrator' }
  ];

  for (const acc of accounts) {
    // 1. auth_users
    let aRes = await pool.query('SELECT id FROM auth_users WHERE LOWER(email) = LOWER($1)', [acc.email]);
    let authId;
    if (!aRes.rows.length) {
      const ins = await pool.query(
        'INSERT INTO auth_users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [acc.email.toLowerCase(), hash, acc.role]
      );
      authId = ins.rows[0].id;
    } else {
      authId = aRes.rows[0].id;
      await pool.query('UPDATE auth_users SET password_hash = $1 WHERE id = $2', [hash, authId]);
    }

    // 2. users
    let uRes = await pool.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [acc.email]);
    let userId;
    if (!uRes.rows.length) {
      const ins = await pool.query(
        'INSERT INTO users (full_name, auth_user_id, email, role) VALUES ($1, $2, $3, $4) RETURNING id',
        [acc.name, authId, acc.email.toLowerCase(), acc.role]
      );
      userId = ins.rows[0].id;
    } else {
      userId = uRes.rows[0].id;
      await pool.query('UPDATE users SET auth_user_id = $1 WHERE id = $2', [authId, userId]);
    }

    // 3. Role specific table links
    if (acc.role === 'student') {
      let sRes = await pool.query('SELECT id FROM students WHERE LOWER(email) = LOWER($1)', [acc.email]);
      if (!sRes.rows.length) {
        await pool.query(
          "INSERT INTO students (user_id, name, full_name, email, branch, gpa, status, profile_verified) VALUES ($1, $2, $2, $3, 'Computer Science', 8.8, 'verified', true)",
          [userId, acc.name, acc.email.toLowerCase()]
        );
      } else {
        await pool.query("UPDATE students SET user_id = $1, status = 'verified', profile_verified = true WHERE id = $2", [userId, sRes.rows[0].id]);
      }
    } else if (acc.role === 'mentor') {
      let mRes = await pool.query('SELECT id FROM mentors WHERE user_id = $1', [userId]);
      if (!mRes.rows.length) {
        await pool.query(
          "INSERT INTO mentors (user_id, bio, expertise_tags, verified, status) VALUES ($1, 'Senior Technical Mentor & Placement Advisor', ARRAY['React', 'Node.js', 'PostgreSQL', 'Cloud'], true, 'active')",
          [userId]
        );
      }
    } else if (acc.role === 'company') {
      let cRes = await pool.query('SELECT id FROM companies WHERE LOWER(email) = LOWER($1) OR user_id = $2', [acc.email, userId]);
      if (!cRes.rows.length) {
        await pool.query(
          "INSERT INTO companies (name, email, user_id, status) VALUES ($1, $2, $3, 'approved')",
          [acc.name, acc.email.toLowerCase(), userId]
        );
      } else {
        await pool.query('UPDATE companies SET user_id = $1, status = $2 WHERE id = $3', [userId, 'approved', cRes.rows[0].id]);
      }
    }
  }

  console.log('✅ All entity accounts and profile links synchronized successfully in database!');
  process.exit(0);
}

syncAllEntities().catch((err) => {
  console.error('❌ Sync error:', err);
  process.exit(1);
});
