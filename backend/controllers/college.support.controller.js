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
    // If role is explicitly provided and not college/admin, fail closed immediately
    if (user.role && user.role !== 'college' && user.role !== 'admin') {
      return null;
    }

    const rawId = user.id ?? user.userId ?? user.uid;
    const numericId = parseInt(rawId, 10);

    if (Number.isSafeInteger(numericId) && numericId > 0) {
      // Direct college_id if already present on token
      if (user.collegeId && Number.isSafeInteger(Number(user.collegeId))) {
        return Number(user.collegeId);
      }
      if (user.college_id && Number.isSafeInteger(Number(user.college_id))) {
        return Number(user.college_id);
      }

      // Step 1: Prioritize matching authenticated user's auth_user_id against colleges.user_id
      const resViaAuth = await pool.query(
        `SELECT c.id FROM colleges c
         JOIN users u ON c.user_id::text = u.auth_user_id::text
         WHERE u.id = $1
           AND u.role = 'college'`,
        [numericId]
      );

      // Ambiguous multiple colleges: fail closed
      if (resViaAuth.rows.length > 1) {
        console.error(
          `[SECURITY] Ambiguous college identity in resolveCollegeId: User ${numericId} matched ${resViaAuth.rows.length} colleges. Failing closed.`
        );
        return null;
      }

      if (resViaAuth.rows.length === 1) {
        return resViaAuth.rows[0].id;
      }

      // Step 2: Fallback to direct c.user_id = u.id with role enforcement
      const resViaDirect = await pool.query(
        `SELECT c.id FROM colleges c
         JOIN users u ON c.user_id = u.id
         WHERE u.id = $1
           AND u.role = 'college'`,
        [numericId]
      );

      if (resViaDirect.rows.length > 1) {
        console.error(
          `[SECURITY] Ambiguous college identity in resolveCollegeId direct match: User ${numericId} matched ${resViaDirect.rows.length} colleges. Failing closed.`
        );
        return null;
      }

      if (resViaDirect.rows.length === 1) {
        return resViaDirect.rows[0].id;
      }

      // Non-college role or zero matches: fail closed (unsafe fallback eliminated)
      return null;
    }

    if (user.email) {
      const resByEmail = await pool.query(
        `SELECT c.id FROM colleges c
         JOIN users u ON LOWER(u.email) = LOWER(c.email) OR u.auth_user_id::text = c.user_id::text
         WHERE LOWER(c.email) = LOWER($1)
           AND u.role = 'college'`,
        [user.email]
      );
      if (resByEmail.rows.length === 1) return resByEmail.rows[0].id;
      if (resByEmail.rows.length > 1) {
        console.error(`[SECURITY] Ambiguous college identity by email: ${user.email}. Failing closed.`);
        return null;
      }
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
