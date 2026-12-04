import {
  escapeHtml,
  renderDetailBox,
  renderEmailLayout,
  sanitizeUrl,
} from './baseLayout.js';

export const renderInterviewInviteEmail = ({
  candidateName = 'Candidate',
  companyName = '',
  round = 'Interview',
  date = '',
  meetingLink = '',
  isRescheduled = false,
  actionUrl = '/student/interviews',
}) => {
  const subject = isRescheduled
    ? `Interview Rescheduled — ${round}${companyName ? ` (${companyName})` : ''}`
    : `Interview Scheduled — ${round}${companyName ? ` (${companyName})` : ''}`;

  const safeMeetingUrl = sanitizeUrl(meetingLink);
  const details = [
    { label: 'Company', value: companyName },
    { label: 'Round', value: round },
    { label: 'Date & Time', value: date },
    { label: 'Meeting Link', value: safeMeetingUrl },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `${isRescheduled ? 'Updated' : 'Scheduled'} interview for ${round}`,
    eyebrow: 'Interview Coordination',
    heading: isRescheduled ? 'Interview Schedule Updated' : 'Interview Invitation',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(candidateName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">${
        isRescheduled
          ? 'Your interview schedule has been updated. Please review the revised details below:'
          : 'An interview has been scheduled for you on Pragati. Please review the details below:'
      }</p>
      ${renderDetailBox(details)}
      <p style="margin:0;">Please join 10 minutes before your scheduled slot and ensure a stable connection.</p>
    `,
    ctaLabel: safeMeetingUrl ? 'Join Interview Meeting' : 'View Interview Details',
    ctaUrl: safeMeetingUrl || actionUrl,
  });

  return { subject, html };
};

export const renderInterviewResultEmail = ({
  candidateName = 'Candidate',
  companyName = '',
  round = 'Interview',
  result = 'UPDATED',
  actionUrl = '/student/interviews',
}) => {
  const normalizedResult = String(result || 'UPDATED').toUpperCase();
  const isPass = normalizedResult === 'PASS' || normalizedResult === 'SELECTED';
  const subject = `Interview Result Update — ${round}${companyName ? ` (${companyName})` : ''}`;

  const details = [
    { label: 'Company', value: companyName },
    { label: 'Round', value: round },
    { label: 'Result', value: normalizedResult },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `Your ${round} interview result is ${normalizedResult}.`,
    eyebrow: 'Interview Result',
    heading: 'Interview Result Update',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(candidateName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">Your evaluation for the <strong>${escapeHtml(round)}</strong> round has been recorded.</p>
      ${renderDetailBox(details)}
      <p style="margin:0;">${
        isPass
          ? 'Congratulations on clearing this round. Our team will share details on the next stage shortly.'
          : 'Thank you for your participation. Please continue exploring upcoming opportunities on Pragati.'
      }</p>
    `,
    ctaLabel: 'Open Pragati Portal',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};
