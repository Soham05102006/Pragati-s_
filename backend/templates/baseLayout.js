/**
 * Shared responsive HTML email layout and XSS/HTML-injection escaping utilities
 * for all Pragati transactional and notification emails.
 */

export const escapeHtml = (value) => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;');
};

export const formatMultilineHtml = (value) =>
  escapeHtml(value).replace(/\r?\n/g, '<br/>');

export const sanitizeUrl = (url, frontendBaseUrl = '') => {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/')) {
    const base = String(frontendBaseUrl || process.env.FRONTEND_URL || process.env.CLIENT_URL || 'http://localhost:5173')
      .trim()
      .replace(/\/$/, '');
    return `${base}${raw}`;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
};

export const renderEmailLayout = ({
  title = 'Pragati Notification',
  preheader = '',
  eyebrow = 'Pragati Placement Portal',
  heading = '',
  bodyHtml = '',
  ctaLabel = '',
  ctaUrl = '',
  footerNote = 'This is an automated message from Pragati. Please do not share sensitive credentials or verification links with anyone.',
}) => {
  const safeTitle = escapeHtml(title);
  const safePreheader = escapeHtml(preheader);
  const safeEyebrow = escapeHtml(eyebrow);
  const safeHeading = escapeHtml(heading);
  const safeCtaLabel = escapeHtml(ctaLabel);
  const safeCtaUrl = sanitizeUrl(ctaUrl);
  const safeFooterNote = escapeHtml(footerNote);
  const year = new Date().getUTCFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  ${safePreheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>` : ''}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#0f172a;padding:24px 32px;border-bottom:3px solid #1d4ed8;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="display:inline-block;font-size:20px;font-weight:700;letter-spacing:0.3px;color:#ffffff;">Pragati</span>
                    <span style="display:block;font-size:12px;color:#94a3b8;margin-top:4px;">${safeEyebrow}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${safeHeading ? `<h1 style="margin:0 0 16px 0;font-size:22px;line-height:1.35;font-weight:700;color:#0f172a;">${safeHeading}</h1>` : ''}
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${bodyHtml}
              </div>
              ${
                safeCtaUrl && safeCtaLabel
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:28px 0 12px 0;">
                      <tr>
                        <td style="border-radius:6px;background-color:#1d4ed8;">
                          <a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${safeCtaLabel}</a>
                        </td>
                      </tr>
                    </table>
                    <p style="margin:12px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
                      If the button above does not work, copy and paste this URL into your browser:<br />
                      <a href="${escapeHtml(safeCtaUrl)}" style="color:#1d4ed8;text-decoration:underline;">${escapeHtml(safeCtaUrl)}</a>
                    </p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;">
              <p style="margin:0 0 6px 0;font-size:12px;line-height:1.5;color:#64748b;">${safeFooterNote}</p>
              <p style="margin:0;font-size:12px;color:#94a3b8;">&copy; ${year} Pragati Placement &amp; Campus Management Platform.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export const renderDetailBox = (rows = []) => {
  const validRows = rows.filter((row) => row && row.label && row.value !== undefined && row.value !== null && String(row.value).trim() !== '');
  if (!validRows.length) return '';
  const items = validRows
    .map(
      ({ label, value }) =>
        `<tr>
          <td style="padding:6px 0;font-size:13px;font-weight:600;color:#475569;width:150px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:6px 0;font-size:14px;color:#0f172a;vertical-align:top;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join('');

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0;padding:16px 18px;background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #1d4ed8;border-radius:6px;">
    ${items}
  </table>`;
};

