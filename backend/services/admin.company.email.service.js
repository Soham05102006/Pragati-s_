import { sendTemplatedEmail } from './emailService.js';
import {
  renderAccountStatusEmail,
  renderWeeklyCompanyReportEmail,
} from '../templates/accountStatusEmail.js';
import { renderDriveAnnouncementEmail } from '../templates/placementEmail.js';

const sendApprovalEmail = async (to, companyName) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: companyName,
      organizationType: 'Company',
      status: 'approved',
      actionUrl: '/login',
    }),
    module: 'admin',
    eventType: 'company_approved',
  });

const sendRejectionEmail = async (to, companyName, reason) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: companyName,
      organizationType: 'Company',
      status: 'rejected',
      reason,
    }),
    module: 'admin',
    eventType: 'company_rejected',
  });

const sendSuspensionEmail = async (to, companyName, reason) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: companyName,
      organizationType: 'Company',
      status: 'suspended',
      reason,
    }),
    module: 'admin',
    eventType: 'company_suspended',
  });

const sendReinstatementEmail = async (to, companyName) =>
  sendTemplatedEmail({
    to,
    template: renderAccountStatusEmail({
      recipientName: companyName,
      organizationType: 'Company',
      status: 'reinstated',
      actionUrl: '/login',
    }),
    module: 'admin',
    eventType: 'company_reinstated',
  });

const sendDriveInviteEmail = async (to, companyName, driveName, deadline) =>
  sendTemplatedEmail({
    to,
    template: renderDriveAnnouncementEmail({
      recipientName: companyName,
      companyName,
      driveTitle: driveName,
      deadline,
      actionUrl: '/company/drives',
    }),
    module: 'admin',
    eventType: 'company_drive_invite',
  });

const sendWeeklyReportEmail = async (to, companyName, stats, rank) =>
  sendTemplatedEmail({
    to,
    template: renderWeeklyCompanyReportEmail({
      companyName,
      stats,
      rank,
    }),
    module: 'admin',
    eventType: 'company_weekly_report',
  });

export {
  sendApprovalEmail,
  sendRejectionEmail,
  sendSuspensionEmail,
  sendReinstatementEmail,
  sendDriveInviteEmail,
  sendWeeklyReportEmail,
};
