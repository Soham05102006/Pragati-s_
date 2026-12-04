import { sendTemplatedEmail } from './emailService.js';
import { renderAccountStatusEmail } from '../templates/accountStatusEmail.js';

const sendApprovalEmail = async (collegeEmail, collegeName) =>
  sendTemplatedEmail({
    to: collegeEmail,
    template: renderAccountStatusEmail({
      recipientName: collegeName,
      organizationType: 'College',
      status: 'approved',
      actionUrl: '/login',
    }),
    module: 'admin',
    eventType: 'college_approved',
  });

const sendRejectionEmail = async (collegeEmail, collegeName, reason) =>
  sendTemplatedEmail({
    to: collegeEmail,
    template: renderAccountStatusEmail({
      recipientName: collegeName,
      organizationType: 'College',
      status: 'rejected',
      reason,
    }),
    module: 'admin',
    eventType: 'college_rejected',
  });

const sendSuspensionEmail = async (collegeEmail, collegeName, reason) =>
  sendTemplatedEmail({
    to: collegeEmail,
    template: renderAccountStatusEmail({
      recipientName: collegeName,
      organizationType: 'College',
      status: 'suspended',
      reason,
    }),
    module: 'admin',
    eventType: 'college_suspended',
  });

export { sendApprovalEmail, sendRejectionEmail, sendSuspensionEmail };
