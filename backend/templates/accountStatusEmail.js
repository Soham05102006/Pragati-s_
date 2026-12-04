import {
  escapeHtml,
  formatMultilineHtml,
  renderDetailBox,
  renderEmailLayout,
} from './baseLayout.js';

export const renderTwoFactorCodeEmail = ({ code }) => {
  const subject = 'Your Pragati sign-in verification code';
  const html = renderEmailLayout({
    title: subject,
    preheader: `Your Pragati verification code is ${code}`,
    eyebrow: 'Two-Factor Authentication',
    heading: 'Sign-In Verification Code',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Use the verification code below to complete your sign-in. This code expires in 10 minutes.</p>
      <div style="margin:24px 0;padding:18px;text-align:center;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
        <span style="font-size:30px;font-weight:700;letter-spacing:8px;color:#1d4ed8;">${escapeHtml(code)}</span>
      </div>
      <p style="margin:0;font-size:13px;color:#64748b;">If you did not attempt to sign in, ignore this email and consider changing your password.</p>
    `,
  });
  return { subject, html };
};

export const renderAccountStatusEmail = ({
  recipientName = 'Partner',
  organizationType = 'Account',
  status = 'approved',
  reason = '',
  actionUrl = '/login',
}) => {
  const normalized = String(status || 'updated').toLowerCase();
  const statusTitles = {
    approved: `${organizationType} Registration Approved`,
    rejected: `${organizationType} Registration Update`,
    suspended: `${organizationType} Account Suspended`,
    reinstated: `${organizationType} Account Reinstated`,
    unblocked: 'Account Reinstated',
  };
  const heading = statusTitles[normalized] || `${organizationType} Status Update`;
  const subject = `${heading} — Pragati`;

  let bodyMessage = `Your ${organizationType.toLowerCase()} status on Pragati has been updated to ${normalized}.`;
  if (normalized === 'approved') {
    bodyMessage = `Your ${organizationType.toLowerCase()} registration on Pragati has been approved. You can now sign in and access your portal.`;
  } else if (normalized === 'rejected') {
    bodyMessage = `After review, we were unable to approve your ${organizationType.toLowerCase()} registration at this time.`;
  } else if (normalized === 'suspended') {
    bodyMessage = `Your ${organizationType.toLowerCase()} account on Pragati has been suspended.`;
  } else if (normalized === 'reinstated' || normalized === 'unblocked') {
    bodyMessage = `Your ${organizationType.toLowerCase()} account on Pragati has been reinstated. Full platform access has been restored.`;
  }

  const html = renderEmailLayout({
    title: subject,
    preheader: bodyMessage,
    eyebrow: 'Account Administration',
    heading,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(recipientName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">${escapeHtml(bodyMessage)}</p>
      ${
        reason
          ? `<div style="margin:16px 0;padding:14px 16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #b91c1c;border-radius:6px;">
              <p style="margin:0 0 4px 0;font-size:12px;font-weight:700;color:#7f1d1d;">Reason</p>
              <div style="font-size:14px;color:#1e293b;">${formatMultilineHtml(reason)}</div>
            </div>`
          : ''
      }
      <p style="margin:0;">If you need assistance, please contact the Pragati support team.</p>
    `,
    ctaLabel: normalized === 'approved' || normalized === 'reinstated' || normalized === 'unblocked' ? 'Sign In to Pragati' : '',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

export const renderWeeklyCompanyReportEmail = ({
  companyName = 'Partner',
  stats = {},
  rank = '-',
  actionUrl = '/company/dashboard',
}) => {
  const subject = `Weekly Performance Summary — ${companyName} | Pragati`;
  const html = renderEmailLayout({
    title: subject,
    preheader: `Weekly recruitment performance summary for ${companyName}`,
    eyebrow: 'Weekly Analytics',
    heading: `Weekly Summary — ${companyName}`,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(companyName)}</strong> Team,</p>
      <p style="margin:0 0 14px 0;">Here is your recruitment performance summary for this week on Pragati:</p>
      ${renderDetailBox([
        { label: 'Platform Ranking', value: `#${rank}` },
        { label: 'Engagement Score', value: stats.engagementScore ?? 'N/A' },
        { label: 'Total Hires', value: stats.totalHires ?? 0 },
        { label: 'Offer Acceptance Rate', value: `${stats.offerAcceptanceRate ?? 0}%` },
        { label: 'Interview-to-Hire Rate', value: `${stats.interviewToHireRate ?? 0}%` },
      ])}
    `,
    ctaLabel: 'Open Analytics Dashboard',
    ctaUrl: actionUrl,
  });
  return { subject, html };
};

export const renderCertificateEmail = ({
  studentName = 'Student',
  driveName = 'Placement Program',
  verifyUrl = '',
}) => {
  const subject = `Certificate of Completion — ${driveName} | Pragati`;
  const html = renderEmailLayout({
    title: subject,
    preheader: `Your completion certificate for ${driveName} is ready.`,
    eyebrow: 'Certification',
    heading: `Congratulations, ${studentName}`,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">You have successfully completed <strong>${escapeHtml(driveName)}</strong> on the Pragati Placement Portal.</p>
      <p style="margin:0 0 14px 0;">Your official Certificate of Completion is attached to this email and can be verified online using the button below.</p>
    `,
    ctaLabel: verifyUrl ? 'Verify Certificate' : '',
    ctaUrl: verifyUrl,
  });
  return { subject, html };
};

