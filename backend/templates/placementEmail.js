import {
  escapeHtml,
  formatMultilineHtml,
  renderDetailBox,
  renderEmailLayout,
} from './baseLayout.js';

export const renderDriveAnnouncementEmail = ({
  recipientName = 'Placement Team',
  collegeName = '',
  companyName = 'Recruiting Partner',
  driveTitle = 'Recruitment Drive',
  role = '',
  packageVal = '',
  location = '',
  deadline = '',
  actionUrl = '/college/placement-drives',
}) => {
  const greetingName = collegeName ? `${collegeName} Placement Team` : recipientName;
  const subject = `New Placement Drive: ${driveTitle} — ${companyName}`;

  const details = [
    { label: 'Company', value: companyName },
    { label: 'Drive', value: driveTitle },
    { label: 'Role', value: role },
    { label: 'Package', value: packageVal },
    { label: 'Location', value: location },
    { label: 'Deadline', value: deadline },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `${companyName} opened ${driveTitle} on Pragati.`,
    eyebrow: 'Placement Drive Notification',
    heading: 'New Placement Drive Announcement',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(greetingName)}</strong>,</p>
      <p style="margin:0 0 14px 0;"><strong>${escapeHtml(companyName)}</strong> has published a recruitment drive on <strong>Pragati</strong>.</p>
      ${renderDetailBox(details)}
      <p style="margin:0;">Sign in to review eligibility criteria and manage nominations before the deadline.</p>
    `,
    ctaLabel: 'Review Placement Drive',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

export const renderApplicationConfirmationEmail = ({
  studentName = 'Student',
  companyName = 'Company',
  jobTitle = 'Position',
  appliedDate = '',
  actionUrl = '/student/placement',
}) => {
  const subject = `Application Submitted: ${jobTitle} at ${companyName} — Pragati`;
  const details = [
    { label: 'Company', value: companyName },
    { label: 'Role', value: jobTitle },
    { label: 'Status', value: 'APPLIED' },
    { label: 'Submitted On', value: appliedDate || new Date().toLocaleDateString('en-IN') },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `Your application to ${companyName} for ${jobTitle} has been recorded.`,
    eyebrow: 'Placement Application',
    heading: 'Application Confirmation',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(studentName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">Your application for <strong>${escapeHtml(jobTitle)}</strong> at <strong>${escapeHtml(companyName)}</strong> has been submitted successfully.</p>
      ${renderDetailBox(details)}
      <p style="margin:0;">You can track stage updates and interview invitations directly in your Pragati Placement dashboard.</p>
    `,
    ctaLabel: 'Track Application Status',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

export const renderPlacementStatusEmail = ({
  studentName = 'Student',
  companyName = 'Company',
  driveTitle = '',
  status = 'Updated',
  notes = '',
  actionUrl = '/student/placement',
}) => {
  const normalizedStatus = String(status || 'Updated').trim();
  const lower = normalizedStatus.toLowerCase();
  const isPositive = ['shortlisted', 'selected', 'offered', 'hired', 'passed'].some((k) =>
    lower.includes(k)
  );
  const subject = `Placement Status Update (${normalizedStatus}): ${companyName} — Pragati`;

  const details = [
    { label: 'Company', value: companyName },
    { label: 'Drive / Role', value: driveTitle },
    { label: 'Application Status', value: normalizedStatus },
  ];

  let summaryMessage = `Your placement application status with ${companyName} has been updated to ${normalizedStatus}.`;
  if (lower.includes('shortlist')) {
    summaryMessage = `Congratulations! You have been shortlisted by ${companyName}${driveTitle ? ` for ${driveTitle}` : ''}.`;
  } else if (lower.includes('offer') || lower.includes('select')) {
    summaryMessage = `Congratulations! You have been selected${lower.includes('offer') ? ' and issued an offer' : ''} by ${companyName}${driveTitle ? ` for ${driveTitle}` : ''}.`;
  } else if (lower.includes('reject')) {
    summaryMessage = `Thank you for participating in the ${companyName} placement process. Unfortunately, your application was not advanced further at this stage.`;
  }

  const html = renderEmailLayout({
    title: subject,
    preheader: summaryMessage,
    eyebrow: 'Placement Update',
    heading: isPositive ? 'Congratulations on your progress' : 'Placement Status Update',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(studentName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">${escapeHtml(summaryMessage)}</p>
      ${renderDetailBox(details)}
      ${
        notes
          ? `<p style="margin:0 0 14px 0;"><strong>Notes:</strong><br/>${formatMultilineHtml(notes)}</p>`
          : ''
      }
      <p style="margin:0;">Log in to your Pragati dashboard for full details and next steps.</p>
    `,
    ctaLabel: 'View Placement Dashboard',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

