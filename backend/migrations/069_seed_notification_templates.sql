-- 069_seed_notification_templates.sql
-- Idempotent seed of default operational notification templates.
-- Uses WHERE NOT EXISTS to avoid duplicates even if no UNIQUE constraint on name.

INSERT INTO notification_templates (name, subject, body)
SELECT
  'Placement Drive Announcement',
  'Upcoming Campus Placement Drive – {{company_name}} on {{drive_date}}',
  E'Dear {{recipient_name}},\n\nWe are pleased to announce that {{company_name}} will be conducting a campus placement drive on {{drive_date}}.\n\nEligibility:\n- Branch: {{eligible_branches}}\n- Min. CGPA: {{min_cgpa}}\n- Backlog Policy: {{backlog_policy}}\n\nPlease report to {{venue}} by {{reporting_time}}. Carry all original documents.\n\nBest regards,\nPlacement Team'
WHERE NOT EXISTS (
  SELECT 1 FROM notification_templates WHERE name = 'Placement Drive Announcement'
);

INSERT INTO notification_templates (name, subject, body)
SELECT
  'Assessment Reminder',
  'Reminder: Online Assessment on {{assessment_date}} at {{assessment_time}}',
  E'Dear {{recipient_name}},\n\nThis is a reminder that your online assessment is scheduled on {{assessment_date}} at {{assessment_time}} (Duration: {{duration}}).\n\nLogin at: {{assessment_link}}\nUse your registered email and college ID.\n\nEnsure a stable internet connection. The assessment window closes after {{duration}}.\n\nGood luck!\nPragati Platform'
WHERE NOT EXISTS (
  SELECT 1 FROM notification_templates WHERE name = 'Assessment Reminder'
);

INSERT INTO notification_templates (name, subject, body)
SELECT
  'Document Verification Alert',
  'Action Required: Upload/Verify Your Documents by {{deadline}}',
  E'Dear {{recipient_name}},\n\nYour document submission is pending or requires verification. Please upload the following by {{deadline}}:\n\n- 10th & 12th Marksheets\n- Degree Certificate / Provisional Certificate\n- Government ID Proof (Aadhaar/PAN)\n- Passport-size Photograph\n\nLog in to your profile to upload: {{portal_link}}\n\nDelays may affect your placement eligibility.\n\nRegards,\nVerification Team'
WHERE NOT EXISTS (
  SELECT 1 FROM notification_templates WHERE name = 'Document Verification Alert'
);

INSERT INTO notification_templates (name, subject, body)
SELECT
  'Interview Shortlist Notification',
  'Congratulations! You are Shortlisted for Interview – {{company_name}}',
  E'Dear {{recipient_name}},\n\nCongratulations! You have been shortlisted for the interview round with {{company_name}}.\n\nInterview Details:\n- Date: {{interview_date}}\n- Time: {{interview_time}}\n- Venue/Link: {{interview_venue}}\n- Mode: {{interview_mode}}\n\nPlease confirm your slot at: {{confirmation_link}} by {{confirmation_deadline}}.\n\nBest of luck!\nPlacement Cell'
WHERE NOT EXISTS (
  SELECT 1 FROM notification_templates WHERE name = 'Interview Shortlist Notification'
);

INSERT INTO notification_templates (name, subject, body)
SELECT
  'Platform Maintenance Notice',
  'Scheduled Maintenance: Pragati Platform Downtime on {{maintenance_date}}',
  E'Dear {{recipient_name}},\n\nPlease note that the Pragati platform will be undergoing scheduled maintenance:\n\n- Date: {{maintenance_date}}\n- Time: {{start_time}} to {{end_time}} IST\n\nAll services including assessments, portal access, and notifications will be unavailable during this window.\n\nFor urgent queries, contact: {{support_email}}\n\nWe apologize for the inconvenience.\n\nPragati Team'
WHERE NOT EXISTS (
  SELECT 1 FROM notification_templates WHERE name = 'Platform Maintenance Notice'
);
