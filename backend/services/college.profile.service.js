import { pool } from '../config/db.js';

const ALLOWED_COLUMNS = new Set([
  'name',
  'email',
  'phone',
  'profile_code',
  'established',
  'category',
  'contact_person',
  'designation',
  'contact_lead',
  'address',
  'website',
  'learners_guided',
  'about',
  'location',
  'departments',
  'student_strength',
  'status',
  'rejection_reason',
  'suspension_reason',
  'verified_at',
  'social_links',
]);

const parseRowSocialLinks = (row) => {
  if (!row) return null;
  let parsedSocialLinks = {};
  if (row.social_links) {
    parsedSocialLinks = typeof row.social_links === 'string'
      ? JSON.parse(row.social_links)
      : row.social_links;
  }
  return {
    ...row,
    social_links: parsedSocialLinks,
    socialLinks: parsedSocialLinks,
  };
};

export const getProfile = async (id) => {
  // Step 1: Prioritize matching auth_user_id for college role
  let result = await pool.query(
    `SELECT c.* FROM colleges c
     JOIN users u ON u.auth_user_id::text = c.user_id::text
     WHERE u.id = $1 AND u.role = 'college'`,
    [id]
  );
  if (result.rows.length === 1) {
    return parseRowSocialLinks(result.rows[0]);
  }
  if (result.rows.length > 1) {
    console.error(`[CollegeProfile] Multi-tenant ambiguity: User ${id} matches multiple colleges.`);
    return null; // Fail closed to preserve data integrity (e.g. Colleges 96 and 97)
  }

  // Step 2: Fallback to direct user_id match for college role
  result = await pool.query(
    `SELECT c.* FROM colleges c
     JOIN users u ON u.id = c.user_id
     WHERE u.id = $1 AND u.role = 'college'`,
    [id]
  );
  if (result.rows.length === 1) {
    return parseRowSocialLinks(result.rows[0]);
  }
  if (result.rows.length > 1) {
    console.error(`[CollegeProfile] Multi-tenant ambiguity: User ${id} matches multiple colleges.`);
    return null; // Fail closed
  }

  return null;
};

export const updateProfile = async (id, data) => {
  const existing = await getProfile(id);
  if (!existing) {
    return null;
  }

  const preparedData = { ...data };
  if (preparedData.socialLinks && !preparedData.social_links) {
    preparedData.social_links = preparedData.socialLinks;
  }
  if (preparedData.social_links && typeof preparedData.social_links === 'object') {
    preparedData.social_links = JSON.stringify(preparedData.social_links);
  }

  // Filter allowed columns and sanitize empty strings to null
  const sanitizedData = {};
  for (const key in preparedData) {
    if (!ALLOWED_COLUMNS.has(key)) continue;
    sanitizedData[key] = preparedData[key] === "" ? null : preparedData[key];
  }

  const fields = Object.keys(sanitizedData);
  if (fields.length === 0) {
    return existing;
  }

  const values = Object.values(sanitizedData);

  const setClause = fields
    .map((field, index) => `${field} = $${index + 1}`)
    .join(", ");

  const query = `
    UPDATE colleges
    SET ${setClause}
    WHERE id = $${fields.length + 1}
    RETURNING *;
  `;
  const result = await pool.query(query, [...values, existing.id]);
  return parseRowSocialLinks(result.rows[0]);
};

export const createProfile = async (data) => {
  const preparedData = { ...data };
  if (preparedData.socialLinks && !preparedData.social_links) {
    preparedData.social_links = preparedData.socialLinks;
  }
  if (preparedData.social_links && typeof preparedData.social_links === 'object') {
    preparedData.social_links = JSON.stringify(preparedData.social_links);
  }

  // Filter allowed columns and sanitize empty strings to null
  const sanitizedData = {};
  for (const key in preparedData) {
    if (!ALLOWED_COLUMNS.has(key)) continue;
    sanitizedData[key] = preparedData[key] === "" ? null : preparedData[key];
  }

  const fields = Object.keys(sanitizedData);
  const values = Object.values(sanitizedData);

  const placeholders = values.map((_, index) => `$${index + 1}`);

  const query = `
    INSERT INTO colleges (${fields.join(", ")})
    VALUES (${placeholders.join(", ")})
    RETURNING *;
  `;
  const result = await pool.query(query, values);
  return parseRowSocialLinks(result.rows[0]);
};