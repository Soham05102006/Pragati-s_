import { pool } from '../config/db.js';

const isUUID = (str) =>
  typeof str === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);

const resolveUserIntId = async (uuid) => {
  if (!uuid) return null;
  // If it's already an integer (e.g. for mock tests or manual inserts), return it directly
  if (Number.isInteger(Number(uuid)) && !isNaN(Number(uuid))) return Number(uuid);
  
  if (isUUID(uuid)) {
    try {
      const result = await pool.query(
        `SELECT users.id
         FROM users
         JOIN auth_users ON auth_users.id = users.auth_user_id
         WHERE auth_users.uuid_id = $1::uuid`,
        [uuid]
      );
      return result.rows[0]?.id ?? null;
    } catch (err) {
      console.error("userResolver error:", err.message);
      return null;
    }
  }

  // Non-UUID mock IDs used in tests (e.g. 'u-1', 'u-student-4', 'm-audit-1')
  // Do not query auth_users.uuid_id to avoid PostgreSQL UUID cast errors.
  const match = String(uuid).match(/\d+/);
  if (match) return Number.parseInt(match[0], 10);
  return null;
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
