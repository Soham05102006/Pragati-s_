import dotenv from 'dotenv';
dotenv.config();

import { pool } from '../config/db.js';
import bcrypt from 'bcrypt';
import { assertSafeDemoSeedExecution } from '../utils/demoSeedGuard.js';

assertSafeDemoSeedExecution('create-demo-user.js');

const email = 'demo@pragati.com';
const password = 'Pragati123!';

const run = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const hash = await bcrypt.hash(password, 10);
    const existingAuth = await client.query(
      'SELECT id FROM auth_users WHERE LOWER(email) = $1',
      [email.toLowerCase()]
    );

    let authUserId;
    if (existingAuth.rows.length > 0) {
      authUserId = existingAuth.rows[0].id;
      await client.query(
        'UPDATE auth_users SET password_hash = $1, role = $2 WHERE id = $3',
        [hash, 'admin', authUserId]
      );
    } else {
      const authResult = await client.query(
        'INSERT INTO auth_users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [email.toLowerCase(), hash, 'admin']
      );
      authUserId = authResult.rows[0].id;
    }

    const existingUser = await client.query(
      'SELECT id FROM users WHERE auth_user_id = $1',
      [authUserId]
    );

    if (existingUser.rows.length > 0) {
      await client.query(
        'UPDATE users SET email = $1, role = $2, username = $3 WHERE id = $4',
        [email.toLowerCase(), 'admin', email.split('@')[0], existingUser.rows[0].id]
      );
    } else {
      await client.query(
        'INSERT INTO users (auth_user_id, email, role, created_at, phone, username) VALUES ($1, $2, $3, NOW(), $4, $5)',
        [authUserId, email.toLowerCase(), 'admin', null, email.split('@')[0]]
      );
    }

    await client.query('COMMIT');
    console.log(JSON.stringify({ email, password, role: 'admin' }));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
};

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
