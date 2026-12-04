import {
  escapeHtml,
  formatMultilineHtml,
  renderDetailBox,
  renderEmailLayout,
} from './baseLayout.js';

export const renderAnnouncementEmail = ({
  recipientName = 'Member',
  organizationName = 'Pragati',
  title = 'Announcement',
  message = '',
  category = 'General',
  priority = '',
  actionUrl = '',
  eyebrow = 'Platform Announcement',
}) => {
  const safeRecipient = escapeHtml(recipientName);
  const safeOrg = escapeHtml(organizationName);
  const safeTitle = escapeHtml(title);

  const details = [
    { label: 'Published By', value: organizationName },
    { label: 'Category', value: category },
  ];
  if (priority) details.push({ label: 'Priority', value: priority });

  const subject = `${title} — ${organizationName}`;
  const html = renderEmailLayout({
    title: subject,
    preheader: `${title} from ${organizationName}`,
    eyebrow,
    heading: title,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${safeRecipient}</strong>,</p>
      <p style="margin:0 0 14px 0;"><strong>${safeOrg}</strong> has published the following announcement on Pragati:</p>
      ${renderDetailBox(details)}
      <div style="margin:16px 0;padding:16px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:6px;">
        <p style="margin:0 0 6px 0;font-size:13px;font-weight:600;color:#475569;">${safeTitle}</p>
        <div style="font-size:14px;line-height:1.65;color:#1e293b;">${formatMultilineHtml(message)}</div>
      </div>
    `,
    ctaLabel: actionUrl ? 'View on Pragati' : '',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

