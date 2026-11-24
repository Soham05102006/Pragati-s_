import { pool } from '../config/db.js';

export const createSupportTicket = async ({
  name,
  email,
  category = 'Technical Issue',
  message,
  collegeId = null,
  userId = null,
}) => {
  const query = `
    INSERT INTO support_tickets (
      name,
      email,
      category,
      message,
      college_id,
      user_id,
      status,
      created_at,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, 'open', NOW(), NOW())
    RETURNING id, name, email, category, message, status, college_id, user_id, created_at, updated_at;
  `;

  const values = [
    String(name).trim(),
    String(email).trim().toLowerCase(),
    String(category || 'Technical Issue').trim(),
    String(message).trim(),
    collegeId,
    userId,
  ];

  const result = await pool.query(query, values);
  return result.rows[0];
};

export const getSupportTicketsByCollege = async (collegeId, { page = 1, limit = 20 } = {}) => {
  if (!collegeId) return { tickets: [], total: 0, page, limit };

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (parsedPage - 1) * parsedLimit;

  const countRes = await pool.query(
    'SELECT COUNT(*)::int as total FROM support_tickets WHERE college_id = $1',
    [collegeId]
  );
  const total = countRes.rows[0]?.total || 0;

  const ticketsRes = await pool.query(
    `SELECT id, name, email, category, message, status, college_id, created_at, updated_at
     FROM support_tickets
     WHERE college_id = $1
     ORDER BY created_at DESC
     LIMIT $2 OFFSET $3`,
    [collegeId, parsedLimit, offset]
  );

  return {
    tickets: ticketsRes.rows,
    total,
    page: parsedPage,
    limit: parsedLimit,
  };
};

export const getSupportTicketById = async (ticketId, collegeId = null) => {
  let query = 'SELECT * FROM support_tickets WHERE id = $1';
  const values = [ticketId];

  if (collegeId) {
    query += ' AND college_id = $2';
    values.push(collegeId);
  }

  const result = await pool.query(query, values);
  return result.rows[0] || null;
};

export default {
  createSupportTicket,
  getSupportTicketsByCollege,
  getSupportTicketById,
};
