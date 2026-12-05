const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-flash-latest';

let fetchImpl = (...args) => fetch(...args);

/**
 * Test hook to override fetch implementation for Gemini API calls.
 */
export function setGeminiFetch(fn) {
  fetchImpl = typeof fn === 'function' ? fn : (...args) => fetch(...args);
}

/**
 * 10 built-in reusable email templates for Admin and Company workflows.
 */
export const EMAIL_TEMPLATES = [
  {
    id: 'interview-invitation',
    name: 'Interview Invitation',
    category: 'recruitment',
    roles: ['company', 'admin'],
    subject: 'Interview Invitation: {{job_title}} at {{company_name}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>Congratulations! You have been shortlisted for the <strong>{{job_title}}</strong> role at <strong>{{company_name}}</strong>.</p>' +
      '<p><strong>Interview Details:</strong><br/>Date: {{interview_date}}<br/>Time: {{interview_time}}<br/>Mode / Link: {{interview_link}}</p>' +
      '<p>Please reply or confirm your availability at your earliest convenience.</p>' +
      '<p>Best regards,<br/>{{sender_name}}</p>',
  },
  {
    id: 'shortlist-notification',
    name: 'Shortlist Notification',
    category: 'recruitment',
    roles: ['company', 'admin'],
    subject: 'Shortlisted for Next Round – {{job_title}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>We are pleased to inform you that your application for <strong>{{job_title}}</strong> has progressed to the next round.</p>' +
      '<p>Our team will share the upcoming assessment or interview schedule shortly.</p>' +
      '<p>Warm regards,<br/>{{sender_name}}</p>',
  },
  {
    id: 'offer-update',
    name: 'Offer Letter & Onboarding Update',
    category: 'recruitment',
    roles: ['company', 'admin'],
    subject: 'Offer Update: {{job_title}} at {{company_name}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>We are excited to extend an update regarding your offer for the position of <strong>{{job_title}}</strong> at <strong>{{company_name}}</strong>.</p>' +
      '<p>Please log in to your UpToSkills portal to review the next steps and onboarding documents.</p>' +
      '<p>Congratulations and welcome!<br/>{{sender_name}}</p>',
  },
  {
    id: 'rejection-update',
    name: 'Application Status Update (Respectful Decline)',
    category: 'recruitment',
    roles: ['company', 'admin'],
    subject: 'Update on Your Application for {{job_title}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>Thank you for taking the time to apply for <strong>{{job_title}}</strong> at <strong>{{company_name}}</strong>.</p>' +
      '<p>After careful review, we will not be moving forward with your candidacy for this opening. We truly appreciate your effort and encourage you to apply for future opportunities on UpToSkills.</p>' +
      '<p>Wishing you the very best,<br/>{{sender_name}}</p>',
  },
  {
    id: 'drive-announcement',
    name: 'Placement Drive Announcement',
    category: 'drive',
    roles: ['admin', 'company'],
    subject: 'Upcoming Placement Drive: {{drive_title}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>A new placement drive <strong>{{drive_title}}</strong> is now open on UpToSkills.</p>' +
      '<p><strong>Key Dates:</strong><br/>Registration Deadline: {{deadline}}<br/>Eligibility: {{eligibility}}</p>' +
      '<p>Log in to your dashboard to review complete details and submit your application.</p>' +
      '<p>Regards,<br/>{{sender_name}}</p>',
  },
  {
    id: 'assessment-reminder',
    name: 'Assessment Reminder',
    category: 'assessment',
    roles: ['admin', 'company'],
    subject: 'Reminder: Upcoming Assessment for {{job_title}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>This is a friendly reminder that your assessment for <strong>{{job_title}}</strong> is scheduled for <strong>{{assessment_date}}</strong>.</p>' +
      '<p>Please ensure a stable internet connection and join at least 10 minutes before the start time.</p>' +
      '<p>Best of luck,<br/>{{sender_name}}</p>',
  },
  {
    id: 'college-partnership-notice',
    name: 'College Partnership & Drive Coordination',
    category: 'college',
    roles: ['admin'],
    subject: 'Campus Collaboration Update – UpToSkills',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>We are reaching out to coordinate upcoming campus placement drives and student readiness programs with your institution.</p>' +
      '<p>Kindly review the active drive schedule in your College Portal and share student nominations before the deadline.</p>' +
      '<p>Warm regards,<br/>UpToSkills Administration</p>',
  },
  {
    id: 'mentor-session-notice',
    name: 'Mentor Program & Session Update',
    category: 'mentor',
    roles: ['admin'],
    subject: 'Important Mentorship Program Update – UpToSkills',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>Thank you for guiding students on UpToSkills. Please check your Mentor Dashboard for updated batch assignments and upcoming session schedules.</p>' +
      '<p>Reach out via Request &amp; Communication if you need any assistance.</p>' +
      '<p>Best regards,<br/>UpToSkills Administration</p>',
  },
  {
    id: 'platform-announcement',
    name: 'Platform Announcement',
    category: 'announcement',
    roles: ['admin'],
    subject: 'Important Announcement from UpToSkills',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>We are sharing an important platform update regarding upcoming features, placement timelines, and support resources on UpToSkills.</p>' +
      '<p>{{custom_details}}</p>' +
      '<p>Thank you for being part of UpToSkills.<br/>UpToSkills Team</p>',
  },
  {
    id: 'company-follow-up',
    name: 'Candidate Follow-Up',
    category: 'recruitment',
    roles: ['company', 'admin'],
    subject: 'Follow-Up Regarding {{job_title}}',
    bodyHtml:
      '<p>Dear {{recipient_name}},</p>' +
      '<p>We are following up regarding your application for <strong>{{job_title}}</strong>. Kindly share any pending documents or confirm your availability at your earliest convenience.</p>' +
      '<p>Best regards,<br/>{{sender_name}}</p>',
  },
];

export function listEmailTemplates(role) {
  const normalizedRole = String(role || '').toLowerCase();
  if (!normalizedRole) return EMAIL_TEMPLATES;
  return EMAIL_TEMPLATES.filter((t) => t.roles.includes(normalizedRole));
}

/**
 * Strip obvious PII (emails, phone numbers, long numeric IDs) before sending context to Gemini.
 */
export function stripPiiForAi(text) {
  if (!text) return '';
  return String(text)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(?:\+?\d[\d\s\-()]{7,}\d)\b/g, '[phone]')
    .replace(/\b\d{8,}\b/g, '[id]');
}

function buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }) {
  const cleanPrompt = stripPiiForAi(prompt || '').trim();
  const cleanSubject = stripPiiForAi(subject || '').trim();
  const cleanBody = stripPiiForAi(bodyHtml || '').trim();
  const desiredTone = tone || 'professional';

  if (action === 'subject') {
    const suggestions = [
      cleanSubject ? `Update: ${cleanSubject}` : 'Important Update from UpToSkills',
      cleanPrompt ? `${cleanPrompt.slice(0, 60)}` : 'Action Required: Upcoming Schedule & Details',
      'Next Steps & Key Information – UpToSkills',
    ];
    return {
      aiUsed: false,
      fallback: true,
      subjectSuggestions: suggestions,
      subject: suggestions[0],
      bodyHtml: bodyHtml || '',
      message: 'AI service unavailable; generated standard subject suggestions.',
    };
  }

  if (action === 'improve' || action === 'tone') {
    const baseText = cleanBody || `<p>${cleanPrompt || 'We are writing to share an important update.'}</p>`;
    return {
      aiUsed: false,
      fallback: true,
      subject: cleanSubject || 'Important Update from UpToSkills',
      bodyHtml: baseText,
      message: `AI service unavailable (requested ${desiredTone} tone); preserved your draft safely.`,
    };
  }

  const generatedBody =
    `<p>Dear {{recipient_name}},</p>` +
    `<p>${cleanPrompt || 'We are pleased to share an important update with you regarding your upcoming activity on UpToSkills.'}</p>` +
    `<p>Please log in to your portal for complete details.</p>` +
    `<p>Best regards,<br/>{{sender_name}}</p>`;

  return {
    aiUsed: false,
    fallback: true,
    subject: cleanSubject || 'Update from UpToSkills',
    bodyHtml: generatedBody,
    message: 'AI service unavailable; created a structured template draft.',
  };
}

function buildGeminiInstruction({ action, prompt, subject, bodyHtml, tone, recipientContext, actorRole }) {
  const safePrompt = stripPiiForAi(prompt || '');
  const safeSubject = stripPiiForAi(subject || '');
  const safeBody = stripPiiForAi(bodyHtml || '');
  const safeContext = stripPiiForAi(recipientContext || '');
  const roleLabel = actorRole === 'company' ? 'Hiring / Company Recruiter' : 'UpToSkills Platform Admin';

  if (action === 'subject') {
    return (
      `You are an email copywriting assistant for a ${roleLabel}. ` +
      `Return strictly valid JSON with shape {"subjectSuggestions": ["...", "...", "..."]}. ` +
      `Generate 3 concise, clear, non-spammy subject lines (under 75 chars each). ` +
      `Context: ${safeContext || 'Platform communication'}. Prompt: ${safePrompt}. Draft subject: ${safeSubject}. Draft body: ${safeBody}`
    );
  }

  if (action === 'improve') {
    return (
      `You are an email copywriting assistant for a ${roleLabel}. ` +
      `Improve clarity, grammar, and professionalism of the email below while keeping placeholders like {{recipient_name}} intact. ` +
      `Return strictly valid JSON with shape {"subject": "...", "bodyHtml": "<p>...</p>"}. ` +
      `Use simple HTML (<p>, <br/>, <strong>, <ul>, <li>) with no scripts or inline styles. ` +
      `Subject: ${safeSubject}\nBody: ${safeBody}\nAdditional instructions: ${safePrompt}`
    );
  }

  if (action === 'tone') {
    return (
      `You are an email copywriting assistant for a ${roleLabel}. ` +
      `Rewrite the email below in a ${tone || 'professional'} tone while preserving all key details and placeholders like {{recipient_name}}. ` +
      `Return strictly valid JSON with shape {"subject": "...", "bodyHtml": "<p>...</p>"}. ` +
      `Use simple HTML (<p>, <br/>, <strong>, <ul>, <li>) with no scripts. ` +
      `Subject: ${safeSubject}\nBody: ${safeBody}`
    );
  }

  // Default: generate
  return (
    `You are an email copywriting assistant for a ${roleLabel}. ` +
    `Draft a concise, ${tone || 'professional'} email for: ${safePrompt || safeContext || 'platform announcement'}. ` +
    `Recipient audience: ${safeContext || 'UpToSkills users'}. ` +
    `Use {{recipient_name}} as greeting placeholder and {{sender_name}} for sign-off. ` +
    `Return strictly valid JSON with shape {"subject": "...", "bodyHtml": "<p>...</p>"} using clean HTML tags (<p>, <br/>, <strong>, <ul>, <li>) only.`
  );
}

function parseJsonFromGeminiText(rawText) {
  if (!rawText) return null;
  const trimmed = String(rawText).trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    return null;
  }
}

export async function assistEmailWithGemini({
  action = 'generate',
  prompt = '',
  subject = '',
  bodyHtml = '',
  tone = 'professional',
  recipientContext = '',
  actorRole = 'admin',
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !String(apiKey).trim()) {
    return {
      ...buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }),
      reason: 'GEMINI_API_KEY not configured',
    };
  }

  const instruction = buildGeminiInstruction({
    action,
    prompt,
    subject,
    bodyHtml,
    tone,
    recipientContext,
    actorRole,
  });

  const url = `${GEMINI_API_BASE}/${encodeURIComponent(DEFAULT_GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: instruction }] }],
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });

    if (response.status === 429) {
      return {
        ...buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }),
        reason: 'Gemini free-tier quota exceeded (HTTP 429)',
        quotaExceeded: true,
      };
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        ...buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }),
        reason: `Gemini API error (${response.status}): ${errText.slice(0, 140)}`,
      };
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = parseJsonFromGeminiText(rawText);

    if (!parsed) {
      return {
        ...buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }),
        reason: 'Could not parse structured AI response',
      };
    }

    if (action === 'subject') {
      const suggestions = Array.isArray(parsed.subjectSuggestions)
        ? parsed.subjectSuggestions.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 5)
        : [];
      if (!suggestions.length) {
        return buildFallbackResponse({ action, prompt, subject, bodyHtml, tone });
      }
      return {
        aiUsed: true,
        fallback: false,
        subjectSuggestions: suggestions,
        subject: suggestions[0],
      };
    }

    return {
      aiUsed: true,
      fallback: false,
      subject: String(parsed.subject || subject || 'Update from UpToSkills').trim(),
      bodyHtml: String(parsed.bodyHtml || bodyHtml || '').trim(),
    };
  } catch (err) {
    return {
      ...buildFallbackResponse({ action, prompt, subject, bodyHtml, tone }),
      reason: err.message || 'Network failure contacting Gemini API',
    };
  }
}

