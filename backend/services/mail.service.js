import fs from 'node:fs';
import { sendTemplatedEmail } from './emailService.js';
import {
  renderCertificateEmail,
  renderTwoFactorCodeEmail,
} from '../templates/accountStatusEmail.js';

export const sendCertificateEmail = async ({
  toEmail,
  studentName = 'Student',
  driveName = 'Placement Drive',
  verifyUrl = '',
  pdfPath = '',
}) => {
  const attachments = [];
  if (pdfPath && fs.existsSync(pdfPath)) {
    const fileBuffer = fs.readFileSync(pdfPath);
    attachments.push({
      filename: `Certificate_${String(studentName).replace(/\s+/g, '_')}.pdf`,
      content: fileBuffer.toString('base64'),
    });
  }

  const result = await sendTemplatedEmail({
    to: toEmail,
    template: renderCertificateEmail({
      studentName,
      driveName,
      verifyUrl,
    }),
    attachments,
    module: 'student',
    eventType: 'certificate_issued',
  });

  if (!result.accepted) {
    throw new Error(result.error || 'Failed to send certificate email');
  }

  return {
    ...result,
    messageId: result.id || null,
  };
};

export const sendTwoFactorCodeEmail = async ({ toEmail, code }) => {
  const result = await sendTemplatedEmail({
    to: toEmail,
    template: renderTwoFactorCodeEmail({ code }),
    module: 'auth',
    eventType: 'two_factor_otp',
  });

  if (!result.accepted) {
    throw new Error(result.error || 'Failed to send two-factor verification code');
  }

  return {
    ...result,
    messageId: result.id || null,
  };
};
