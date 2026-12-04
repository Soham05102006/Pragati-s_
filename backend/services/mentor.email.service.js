import { sendTemplatedEmail } from './emailService.js';
import { renderMentorNotificationEmail } from '../templates/mentorNotificationEmail.js';
import { renderAccountStatusEmail } from '../templates/accountStatusEmail.js';

export const sendMentorVerificationEmail = async (email, name, verificationUrl = '/login') =>
  sendTemplatedEmail({
    to: email,
    template: renderMentorNotificationEmail({
      recipientName: name || 'Mentor',
      mentorName: 'Pragati Administration',
      title: 'Mentor Account Verification',
      message: 'Your mentor profile is under verification on Pragati. You can sign in to review your profile status.',
      actionUrl: verificationUrl,
    }),
    module: 'mentor',
    eventType: 'mentor_verification',
  });

export const sendMentorWelcomeEmail = async (email, name) =>
  sendTemplatedEmail({
    to: email,
    template: renderAccountStatusEmail({
      recipientName: name || 'Mentor',
      organizationType: 'Mentor',
      status: 'approved',
      actionUrl: '/login',
    }),
    module: 'mentor',
    eventType: 'mentor_welcome',
  });

export const sendMentorRejectionEmail = async (email, name, reason) =>
  sendTemplatedEmail({
    to: email,
    template: renderAccountStatusEmail({
      recipientName: name || 'Mentor',
      organizationType: 'Mentor',
      status: 'rejected',
      reason,
    }),
    module: 'mentor',
    eventType: 'mentor_rejection',
  });

export const sendBatchAssignmentEmail = async (email, mentorName, batchInfo = '') => {
  if (!email) return { success: false, skipped: true, reason: 'No mentor email provided' };
  return sendTemplatedEmail({
    to: email,
    template: renderMentorNotificationEmail({
      recipientName: mentorName || 'Mentor',
      mentorName: 'Pragati Administration',
      title: 'New Batch Assigned',
      message: batchInfo
        ? `You have been assigned to mentor batch: ${batchInfo}.`
        : 'A new student batch has been assigned to you on Pragati.',
      actionUrl: '/mentor/mentees',
    }),
    module: 'mentor',
    eventType: 'batch_assigned',
  });
};

export const sendReplacementNotificationEmail = async (email, mentorName, details = '') => {
  if (!email) return { success: false, skipped: true, reason: 'No mentor email provided' };
  return sendTemplatedEmail({
    to: email,
    template: renderMentorNotificationEmail({
      recipientName: mentorName || 'Mentor',
      mentorName: 'Pragati Administration',
      title: 'Mentor Batch Assignment Update',
      message: details || 'Your batch mentoring assignment has been updated on Pragati.',
      actionUrl: '/mentor/mentees',
    }),
    module: 'mentor',
    eventType: 'batch_replacement',
  });
};
