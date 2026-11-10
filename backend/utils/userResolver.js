import { pool } from '../config/db.js';

const resolveUserIntId = async (uuid) => {
  if (!uuid) return null;
  // If it's already an integer (e.g. for mock tests or manual inserts), return it directly
  if (Number.isInteger(Number(uuid))) return Number(uuid);
  
  try {
    const result = await pool.query(
      `SELECT users.id
       FROM users
       JOIN auth_users ON auth_users.id = users.auth_user_id
       WHERE auth_users.uuid_id = $1`,
      [uuid]
    );
    return result.rows[0]?.id ?? null;
  } catch (err) {
    console.error("userResolver error:", err.message);
    return null;
  }
};

const getCollegeId = async (user) => {
  if (!user) return null;
  if (user.collegeId) return Number(user.collegeId);
  if (user.college_id) return Number(user.college_id);
  if (user.role !== 'college') return null;

  try {
    const intId = await resolveUserIntId(user.userId || user.id || user.uid);
    if (!intId) return null;
    const res = await pool.query(
      `SELECT id FROM colleges 
       WHERE user_id = $1 OR user_id IN (SELECT auth_user_id FROM users WHERE id = $1)
       LIMIT 1`,
      [intId]
    );
    return res.rows[0]?.id ?? null;
  } catch (err) {
    console.error("getCollegeId error:", err.message);
    return null;
  }
};

const requireCollegeId = async (user) => {
  const collegeId = await getCollegeId(user);
  if (!collegeId) {
    const error = new Error('College tenant context is required or unresolvable');
    error.statusCode = 403;
    throw error;
  }
  return collegeId;
};

export { resolveUserIntId, getCollegeId, requireCollegeId };
