import {
  createSupportTicket,
  getSupportTicketsByCollege,
  getSupportTicketById,
} from '../models/collegeSupportTickets.model.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';
import { sendTemplatedEmail } from '../services/emailService.js';
import { renderAnnouncementEmail } from '../templates/announcementEmail.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export { resolveCollegeId };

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

    const emailNotification = await sendTemplatedEmail({
      to: ticket.email,
      template: renderAnnouncementEmail({
        recipientName: ticket.name,
        organizationName: 'Pragati Support Desk',
        title: `Support Ticket #${ticket.id} Received (${ticket.category})`,
        message: `Thank you for contacting Pragati Support.\n\nTicket ID: #${ticket.id}\nCategory: ${ticket.category}\nIssue Summary: ${ticket.message}`,
        category: ticket.category,
        actionUrl: '/college/help',
        eyebrow: 'Help & Support',
      }),
      module: 'college',
      eventType: 'support_ticket_submitted',
      userId: ticket.user_id || null,
      idempotencyKey: `support-ticket:${ticket.id}`,
      metadata: { ticketId: ticket.id, collegeId: ticket.college_id || null },
    });

    return res.status(201).json({
      success: true,
      message: 'Support ticket submitted successfully',
      data: ticket,
      emailNotification: {
        accepted: Boolean(emailNotification?.accepted),
        status: emailNotification?.status || 'failed',
        resendEmailId: emailNotification?.id || null,
        error: emailNotification?.error || null,
        testingRestricted: Boolean(emailNotification?.testingRestricted),
      },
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
