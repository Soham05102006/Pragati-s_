import { escapeHtml, renderEmailLayout } from './baseLayout.js';

export const renderVerificationEmail = ({
  name = 'User',
  verificationUrl,
  expiresHours = 24,
}) => {
  const safeName = escapeHtml(name);
  const subject = 'Verify your email address — Pragati';
  const html = renderEmailLayout({
    title: subject,
    preheader: 'Confirm your email address to verify your Pragati account.',
    eyebrow: 'Email Verification',
    heading: 'Verify your email address',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${safeName}</strong>,</p>
      <p style="margin:0 0 14px 0;">Please confirm that this email address belongs to your <strong>Pragati</strong> account by clicking the button below.</p>
      <p style="margin:0;font-size:13px;color:#64748b;">This verification link is single-use and expires in ${escapeHtml(expiresHours)} hours.</p>
    `,
    ctaLabel: 'Verify Email Address',
    ctaUrl: verificationUrl,
    footerNote: 'If you did not create a Pragati account, you can safely ignore this message.',
  });

  return { subject, html };
};

