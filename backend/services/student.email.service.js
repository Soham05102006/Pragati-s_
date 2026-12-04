import { sendTemplatedEmail } from './emailService.js';
import { renderPasswordResetEmail } from '../templates/passwordResetEmail.js';
import { renderAccountStatusEmail } from '../templates/accountStatusEmail.js';

const sendPasswordResetEmail = async (studentEmail, studentName, resetLink) =>
  sendTemplatedEmail({
    to: studentEmail,
    template: renderPasswordResetEmail({
      name: studentName,
      resetUrl: resetLink,
      expiresMinutes: 60,
    }),
    module: 'auth',
    eventType: 'password_reset',
  });

const sendUnblockEmail = async (studentEmail, studentName) =>
  sendTemplatedEmail({
    to: studentEmail,
    template: renderAccountStatusEmail({
      recipientName: studentName,
      organizationType: 'Student',
      status: 'unblocked',
      actionUrl: '/student/login',
    }),
    module: 'admin',
    eventType: 'student_unblocked',
  });

export default { sendPasswordResetEmail, sendUnblockEmail };
