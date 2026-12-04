import { pool } from '../config/db.js';

export const checkAccountAccessStatus = async ({ role, userId, authUserId = null }) => {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const resolvedUserId = Number(userId);

  if (!normalizedRole) return { allowed: true };

  if (normalizedRole === 'company' && Number.isInteger(resolvedUserId) && resolvedUserId > 0) {
    const res = await pool.query(
      `SELECT status FROM companies WHERE user_id = $1 LIMIT 1`,
      [resolvedUserId],
    );
    const status = res.rows[0]?.status ? String(res.rows[0].status).trim().toLowerCase() : null;
    if (status === 'suspended') {
      return { allowed: false, statusCode: 403, message: 'Your company account has been suspended. Please contact an administrator.' };
    }
    if (status === 'rejected') {
      return { allowed: false, statusCode: 403, message: 'Your company account registration was rejected.' };
    }
    if (status === 'pending') {
      return { allowed: false, statusCode: 403, message: 'Your company account is pending administrator approval.' };
    }
  }

  if (normalizedRole === 'college') {
    const candidates = [authUserId, resolvedUserId].map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (candidates.length > 0) {
      const res = await pool.query(
        `SELECT status FROM colleges WHERE user_id = ANY($1::int[]) LIMIT 1`,
        [candidates],
      );
      const status = res.rows[0]?.status ? String(res.rows[0].status).trim().toLowerCase() : null;
      if (status === 'suspended') {
        return { allowed: false, statusCode: 403, message: 'Your college account has been suspended. Please contact an administrator.' };
      }
      if (status === 'rejected') {
        return { allowed: false, statusCode: 403, message: 'Your college account registration was rejected.' };
      }
      if (status === 'pending') {
        return { allowed: false, statusCode: 403, message: 'Your college account is pending administrator approval.' };
      }
    }
  }

  if (normalizedRole === 'mentor' && Number.isInteger(resolvedUserId) && resolvedUserId > 0) {
    const res = await pool.query(
      `SELECT is_active FROM mentors WHERE user_id = $1 LIMIT 1`,
      [resolvedUserId],
    );
    if (res.rows[0] && res.rows[0].is_active === false) {
      return { allowed: false, statusCode: 403, message: 'Your mentor account has been deactivated. Please contact an administrator.' };
    }
  }

  return { allowed: true };
};
