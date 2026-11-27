import {
  createSupportTicket,
  getSupportTicketsByCollege,
  getSupportTicketById,
} from '../models/collegeSupportTickets.model.js';
import { pool } from '../config/db.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const resolveCollegeId = async (user) => {
  if (!user) return null;
  try {
    const rawId = user.id ?? user.userId ?? user.uid;
    const numericId = parseInt(rawId, 10);

    if (Number.isSafeInteger(numericId) && numericId > 0) {
      // Direct college_id if already present on token
      if (user.collegeId && Number.isSafeInteger(Number(user.collegeId))) {
        return Number(user.collegeId);
      }

      // Check if user is linked via users table -> auth_user_id (prevents asymmetric ID collisions)
      const resViaUser = await pool.query(
        `SELECT c.id FROM colleges c
         JOIN users u ON u.auth_user_id::text = c.user_id::text
         WHERE u.id = $1 LIMIT 1`,
        [numericId]
      );
      if (resViaUser.rows[0]) return resViaUser.rows[0].id;

      // Fallback: check colleges by direct user_id (for tokens carrying auth_users.id directly)
      const resByUser = await pool.query('SELECT id FROM colleges WHERE user_id = $1 LIMIT 1', [numericId]);
      if (resByUser.rows[0]) return resByUser.rows[0].id;
    }

    if (user.email) {
      const resByEmail = await pool.query(
        'SELECT id FROM colleges WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [user.email]
      );
      if (resByEmail.rows[0]) return resByEmail.rows[0].id;
    }
  } catch (err) {
    console.error('resolveCollegeId error:', err.message);
  }
  return null;
};

export const submitTicket = async (req, res) => {
  try {
    const { name, email, category, message } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim() || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name is required and must be at least 2 characters',
      });
    }

    if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required',
      });
    }

    if (!message || typeof message !== 'string' || !message.trim() || message.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'Message is required and must be at least 5 characters',
      });
    }

    const collegeId = await resolveCollegeId(req.user);
    const userId = req.user?.id ? parseInt(req.user.id, 10) : null;

    const ticket = await createSupportTicket({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      category: category ? String(category).trim() : 'Technical Issue',
      message: message.trim(),
      collegeId,
      userId: Number.isSafeInteger(userId) ? userId : null,
    });

    return res.status(201).json({
      success: true,
      message: 'Support ticket submitted successfully',
      data: ticket,
    });
  } catch (error) {
    console.error('submitTicket error:', error.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit support ticket',
    });
  }
};

export const getTickets = async (req, res) => {
  try {
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({
        success: false,
        message: 'Access restricted to authenticated colleges',
      });
    }

    const { page, limit } = req.query;
    const result = await getSupportTicketsByCollege(collegeId, { page, limit });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('getTickets error:', error.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve support tickets',
    });
  }
};

export const getTicketDetails = async (req, res) => {
  try {
    const ticketId = parseInt(req.params.id, 10);
    if (!Number.isSafeInteger(ticketId) || ticketId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ticket ID',
      });
    }

    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
      return res.status(403).json({
        success: false,
        message: 'Access restricted to authenticated colleges',
      });
    }
    const ticket = await getSupportTicketById(ticketId, collegeId);

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: 'Support ticket not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    console.error('getTicketDetails error:', error.message || error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve ticket details',
    });
  }
};

export default {
  submitTicket,
  getTickets,
  getTicketDetails,
};
