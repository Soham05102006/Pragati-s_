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

/**
 * Resolves and verifies the college profile ID strictly from the authenticated user's
 * authoritative database identity (`users` + `auth_users` -> `colleges`).
 * Never falls back to default/first college, email claims, or unverified token claims.
 */
export const resolveVerifiedCollegeId = async (user, resolveUserIntIdFn) => {
  if (!user || typeof user !== 'object') return null;

  // Reject explicit non-college roles immediately
  if (user.role !== undefined && user.role !== null && String(user.role).trim() !== '') {
    if (String(user.role).trim().toLowerCase() !== 'college') {
      return null;
    }
  }

  // Resolve internal users.id without conflating authUserId with users.id
  let internalUserId = null;
  const directCandidate = user.id ?? user.uid;
  if (directCandidate !== undefined && directCandidate !== null) {
    const parsed = Number(directCandidate);
    if (Number.isSafeInteger(parsed) && parsed > 0) {
      internalUserId = parsed;
    }
  }

  if (!internalUserId && user.userId !== undefined && user.userId !== null && typeof resolveUserIntIdFn === 'function') {
    const resolved = await resolveUserIntIdFn(user.userId);
    if (Number.isSafeInteger(resolved) && resolved > 0) {
      internalUserId = resolved;
    }
  }

  if (!internalUserId) return null;

  const resolvedCollegeId = await findCollegeIdByUserId(internalUserId);
  if (!resolvedCollegeId) return null;

  // Validate any collegeId / college_id token claim against the DB-verified college
  for (const claim of [user.collegeId, user.college_id]) {
    if (claim !== undefined && claim !== null && String(claim).trim() !== '') {
      const parsedClaim = Number(claim);
      if (!Number.isSafeInteger(parsedClaim) || parsedClaim !== Number(resolvedCollegeId)) {
        console.error(
          `[SECURITY] Conflicting collegeId claim (${claim}) for user ${internalUserId} (verified ${resolvedCollegeId}). Failing closed.`
        );
        return null;
      }
    }
  }

  return Number(resolvedCollegeId);
};
