import { sendTemplatedEmail } from '../../../../services/emailService.js';
import { renderAccountStatusEmail } from '../../../../templates/accountStatusEmail.js';
import { renderDriveAnnouncementEmail } from '../../../../templates/placementEmail.js';
import {
  renderInterviewInviteEmail,
  renderInterviewResultEmail,
} from '../../../../templates/interviewEmail.js';

export const sendApprovalEmail = async (to, collegeName, companyName) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: `${collegeName} Placement Team`,
      organizationType: `Partnership with ${companyName}`,
      status: 'approved',
      actionUrl: '/college/dashboard',
    }),
    module: 'company',
    eventType: 'college_partnership_approved',
  });

export const sendRejectionEmail = async (to, collegeName, companyName, reason) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: `${collegeName} Placement Team`,
      organizationType: `Partnership with ${companyName}`,
      status: 'rejected',
      reason,
    }),
    module: 'company',
    eventType: 'college_partnership_rejected',
  });

export const sendSuspensionEmail = async (to, collegeName, companyName, reason) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: `${collegeName} Placement Team`,
      organizationType: `Partnership with ${companyName}`,
      status: 'suspended',
      reason,
    }),
    module: 'company',
    eventType: 'college_partnership_suspended',
  });

export const sendDriveInviteEmail = async (
  to,
  collegeName,
  companyName,
  driveTitle,
  deadline
) =>
  sendTemplatedEmail({
    to,
    template: renderDriveAnnouncementEmail({
      collegeName,
      companyName,
      driveTitle,
      deadline,
    }),
    module: 'company',
    eventType: 'drive_invite',
  });

export const sendInterviewScheduledEmail = async (
  to,
  candidateName,
  round,
  date,
  meetingLink,
  { companyName = '', isRescheduled = false } = {}
) =>
  sendTemplatedEmail({
    to,
    template: renderInterviewInviteEmail({
      candidateName,
      companyName,
      round,
      date,
      meetingLink,
      isRescheduled,
    }),
    module: 'company',
    eventType: isRescheduled ? 'interview_rescheduled' : 'interview_scheduled',
  });

export const sendInterviewResultEmail = async (
  to,
  candidateName,
  round,
  result,
  { companyName = '' } = {}
) =>
  sendTemplatedEmail({
    to,
    template: renderInterviewResultEmail({
      candidateName,
      companyName,
      round,
      result,
    }),
    module: 'company',
    eventType: 'interview_result',
  });
