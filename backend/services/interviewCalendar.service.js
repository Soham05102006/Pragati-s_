import { sendTemplatedEmail } from './emailService.js';
import { renderInterviewInviteEmail } from '../templates/interviewEmail.js';

const escapeIcs = (value) =>
  String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');

const formatIcsDate = (value) =>
  new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

export const buildInterviewIcs = ({
  id,
  title,
  scheduledAt,
  meetingLink,
  durationMinutes = 60,
}) => {
  const start = new Date(scheduledAt);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pragati//Student Interviews//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:pragati-interview-${id}@pragati`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeIcs(title || 'Pragati Interview')}`,
    `DESCRIPTION:${escapeIcs(`Pragati interview${meetingLink ? `\nJoin: ${meetingLink}` : ''}`)}`,
    meetingLink ? `URL:${meetingLink}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
};

export const sendInterviewCalendarInvite = async ({
  to,
  candidateName,
  title,
  scheduledAt,
  meetingLink,
  interviewId,
  isRescheduled = false,
}) => {
  const ics = buildInterviewIcs({
    id: interviewId,
    title,
    scheduledAt,
    meetingLink,
  });

  const template = renderInterviewInviteEmail({
    candidateName: candidateName || 'Student',
    round: title || 'Pragati Interview',
    date: new Date(scheduledAt).toLocaleString(),
    meetingLink,
    isRescheduled,
  });

  return sendTemplatedEmail({
    to,
    template: {
      subject: `Calendar invite — ${title || 'Pragati Interview'}`,
      html: template.html,
    },
    attachments: [
      {
        filename: 'pragati-interview.ics',
        content: Buffer.from(ics).toString('base64'),
      },
    ],
    module: 'company',
    eventType: 'interview_calendar_invite',
    idempotencyKey: interviewId
      ? `interview-ics:${interviewId}:${new Date(scheduledAt).getTime()}`
      : null,
  });
};
