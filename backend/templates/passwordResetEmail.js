import { escapeHtml, renderEmailLayout } from './baseLayout.js';

export const renderPasswordResetEmail = ({
  name = 'User',
  resetUrl,
  expiresMinutes = 60,
}) => {
  const safeName = escapeHtml(name);
  const subject = 'Reset your password — Pragati';
  const html = renderEmailLayout({
    title: subject,
    preheader: 'Use this link to reset your Pragati password.',
    eyebrow: 'Account Security',
    heading: 'Password reset request',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${safeName}</strong>,</p>
      <p style="margin:0 0 14px 0;">We received a request to reset the password for your <strong>Pragati</strong> account.</p>
      <p style="margin:0 0 14px 0;">Use the button below to choose a new password. For your security, this link can only be used once and will expire in <strong>${escapeHtml(expiresMinutes)} minutes</strong>.</p>
      <p style="margin:0;font-size:13px;color:#64748b;">If you did not request a password reset, no action is required and your current password remains unchanged.</p>
    `,
    ctaLabel: 'Reset Password',
    ctaUrl: resetUrl,
    footerNote: 'Never forward this email or share your password reset link with anyone.',
  });

  return { subject, html };
};

export const renderPasswordResetConfirmationEmail = ({
  name = 'User',
  actionType = 'reset',
  loginUrl = '/login',
}) => {
  const safeName = escapeHtml(name);
  const isChange = actionType === 'changed';
  const subject = isChange
    ? 'Your password was changed — Pragati'
    : 'Your password has been reset — Pragati';
  const heading = isChange ? 'Password changed' : 'Password reset successful';
  const description = isChange
    ? 'Your Pragati account password was recently changed.'
    : 'Your Pragati account password has been successfully reset.';

  const html = renderEmailLayout({
    title: subject,
    preheader: description,
    eyebrow: 'Account Security',
    heading,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${safeName}</strong>,</p>
      <p style="margin:0 0 14px 0;">${escapeHtml(description)}</p>
      <p style="margin:0;font-size:13px;color:#64748b;">If you did not perform this action, please contact your administrator immediately and secure your account.</p>
    `,
    ctaLabel: 'Sign In to Pragati',
    ctaUrl: loginUrl,
  });

  return { subject, html };
};

