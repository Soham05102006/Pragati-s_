import {
  escapeHtml,
  formatMultilineHtml,
  renderDetailBox,
  renderEmailLayout,
} from './baseLayout.js';

export const renderAssignmentNotificationEmail = ({
  studentName = 'Student',
  mentorName = 'Your Mentor',
  assignmentTitle = 'New Assignment',
  subjectName = 'Coursework',
  dueDate = '',
  description = '',
  actionUrl = '/student/assignments',
}) => {
  const subject = `New Assignment: ${assignmentTitle} — Pragati`;
  const details = [
    { label: 'Assignment', value: assignmentTitle },
    { label: 'Subject / Track', value: subjectName },
    { label: 'Assigned By', value: mentorName },
    { label: 'Due Date', value: dueDate || 'See assignment portal' },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `${mentorName} assigned "${assignmentTitle}"`,
    eyebrow: 'Mentor Assignment',
    heading: 'New Assignment Published',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(studentName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">A new assignment has been published for you on Pragati.</p>
      ${renderDetailBox(details)}
      ${
        description
          ? `<p style="margin:0 0 14px 0;">${formatMultilineHtml(description)}</p>`
          : ''
      }
      <p style="margin:0;">Review the instructions and submit your work before the deadline.</p>
    `,
    ctaLabel: 'View Assignment',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

export const renderSessionReminderEmail = ({
  recipientName = 'Student',
  mentorName = 'Mentor',
  sessionTopic = 'Mentoring Session',
  scheduledAt = '',
  meetingUrl = '',
  notes = '',
  actionUrl = '/student/sessions',
}) => {
  const subject = `Mentoring Session Scheduled: ${sessionTopic} — Pragati`;
  const details = [
    { label: 'Session', value: sessionTopic },
    { label: 'Mentor', value: mentorName },
    { label: 'Date & Time', value: scheduledAt },
    { label: 'Meeting Link', value: meetingUrl },
  ];

  const html = renderEmailLayout({
    title: subject,
    preheader: `Upcoming mentoring session with ${mentorName}`,
    eyebrow: 'Mentor Session',
    heading: 'Mentoring Session Confirmation & Reminder',
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(recipientName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">Your mentoring session details are confirmed below:</p>
      ${renderDetailBox(details)}
      ${notes ? `<p style="margin:0 0 14px 0;"><strong>Notes:</strong> ${formatMultilineHtml(notes)}</p>` : ''}
      <p style="margin:0;">Please join on time from your Pragati dashboard.</p>
    `,
    ctaLabel: meetingUrl ? 'Join Session' : 'View Sessions',
    ctaUrl: meetingUrl || actionUrl,
  });

  return { subject, html };
};

export const renderMentorNotificationEmail = ({
  recipientName = 'Student',
  mentorName = 'Mentor',
  title = 'Notification from Mentor',
  message = '',
  actionUrl = '/student/notifications',
}) => {
  const subject = `${title} — Pragati`;
  const html = renderEmailLayout({
    title: subject,
    preheader: `${title} from ${mentorName}`,
    eyebrow: 'Mentor Notification',
    heading: title,
    bodyHtml: `
      <p style="margin:0 0 14px 0;">Hello <strong>${escapeHtml(recipientName)}</strong>,</p>
      <p style="margin:0 0 14px 0;">You have received a notification from <strong>${escapeHtml(mentorName)}</strong>:</p>
      <div style="margin:16px 0;padding:16px;background-color:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #1d4ed8;border-radius:6px;font-size:14px;line-height:1.65;color:#1e293b;">
        ${formatMultilineHtml(message)}
      </div>
    `,
    ctaLabel: actionUrl ? 'Open Pragati' : '',
    ctaUrl: actionUrl,
  });

  return { subject, html };
};

