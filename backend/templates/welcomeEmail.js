import { escapeHtml, renderDetailBox, renderEmailLayout } from './baseLayout.js';

export const renderWelcomeEmail = ({
  name = 'User',
  role = 'student',
  collegeName = '',
  loginUrl = '/login',
  verificationUrl = '',
}) => {
  const safeName = escapeHtml(name);
  const normalizedRole = String(role || 'student').toLowerCase();
  const roleLabel =
    normalizedRole === 'college'
      ? 'College Administrator'
      : normalizedRole === 'company'
        ? 'Company Recruiter'
        : normalizedRole === 'mentor'
          ? 'Mentor'
          : 'Student';

  const details = [{ label: 'Account Role', value: roleLabel }];
  if (collegeName) details.push({ label: 'Institution', value: collegeName });

  const bodyHtml = `
    <p style="margin:0 0 14px 0;">Hello <strong>${safeName}</strong>,</p>
    <p style="margin:0 0 14px 0;">Welcome to <strong>Pragati</strong>. Your account has been created and is ready to use.</p>
    ${renderDetailBox(details)}
    ${
      verificationUrl
        ? `<p style="margin:14px 0 0 0;">Please verify your email address using the button below to secure your account.</p>`
        : `<p style="margin:14px 0 0 0;">You can sign in to your dashboard at any time to manage your profile and activities.</p>`
    }
  `;

  const subject = 'Welcome to Pragati';
  const html = renderEmailLayout({
    title: subject,
    preheader: `Welcome to Pragati, ${name}. Your ${roleLabel} account is ready.`,
    eyebrow: 'Account Onboarding',
    heading: `Welcome to Pragati, ${name}`,
    bodyHtml,
    ctaLabel: verificationUrl ? 'Verify Email Address' : 'Open Pragati Dashboard',
    ctaUrl: verificationUrl || loginUrl,
  });

  return { subject, html };
};

