import { pool } from '../config/db.js';

/** Resolves the college profile owned by an internal users.id value. */
export const findCollegeIdByUserId = async (userId) => {
  // Step 1: Prioritize matching auth_user_id
  const authRes = await pool.query(
    `SELECT c.id FROM colleges c
     JOIN users u ON c.user_id::text = u.auth_user_id::text
     WHERE u.id = $1
       AND u.role = 'college'`,
    [userId]
  );
  if (authRes.rows.length === 1) return authRes.rows[0].id;
  if (authRes.rows.length > 1) {
    console.error(`[SECURITY] Ambiguous college identity for userId ${userId}: matched ${authRes.rows.length} colleges. Failing closed.`);
    return null;
  }

  // Step 2: Fallback to direct c.user_id = u.id with role enforcement
  const directRes = await pool.query(
    `SELECT c.id FROM colleges c
     JOIN users u ON c.user_id = u.id
     WHERE u.id = $1
       AND u.role = 'college'`,
    [userId]
  );
  if (directRes.rows.length === 1) return directRes.rows[0].id;
  if (directRes.rows.length > 1) {
    console.error(`[SECURITY] Ambiguous college identity in direct match for userId ${userId}: matched ${directRes.rows.length} colleges. Failing closed.`);
    return null;
  }

  return null;
};

/** Resolves the college profile by email when user-id linkage is inconsistent. */
export const findCollegeIdByEmail = async (email) => {
  if (!email) return null;

  const { rows } = await pool.query('SELECT id FROM colleges WHERE email = $1', [email]);
  return rows[0]?.id ?? null;
};

/** Resolves the default/primary college profile when user context is not explicitly linked. */
export const findSingleCollegeId = async () => {
  const { rows } = await pool.query('SELECT id FROM colleges ORDER BY id ASC LIMIT 1');
  return rows[0]?.id ?? null;
};
