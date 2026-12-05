-- 081_gmail_email_system.sql
-- Production Gmail API + Gemini AI Email Management schema:
--   1. Extend email_logs for Gmail message/thread IDs, sender attribution, HTML/text content, company/job scoping, and retry scheduling
--   2. Create gmail_connections for secure server-side OAuth 2.0 token storage
--   3. Create email_drafts for Admin & Company draft persistence
--   4. Create email_audit_logs for security & action auditing

ALTER TABLE email_logs
  ADD COLUMN IF NOT EXISTS provider VARCHAR(30) NOT NULL DEFAULT 'gmail',
  ADD COLUMN IF NOT EXISTS sender_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sender_role VARCHAR(32),
  ADD COLUMN IF NOT EXISTS recipient_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS body_html TEXT,
  ADD COLUMN IF NOT EXISTS body_text TEXT,
  ADD COLUMN IF NOT EXISTS gmail_message_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS gmail_thread_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS job_id INTEGER,
  ADD COLUMN IF NOT EXISTS campaign_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_email_logs_sender_user
  ON email_logs (sender_user_id, created_at DESC)
  WHERE sender_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_company_id
  ON email_logs (company_id, created_at DESC)
  WHERE company_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_gmail_msg_id
  ON email_logs (gmail_message_id)
  WHERE gmail_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_campaign_id
  ON email_logs (campaign_id, created_at DESC)
  WHERE campaign_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS gmail_connections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(32) NOT NULL,
  company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
  gmail_email VARCHAR(320) NOT NULL,
  access_token TEXT,
  refresh_token_encrypted TEXT NOT NULL,
  token_expiry TIMESTAMPTZ,
  scope TEXT NOT NULL DEFAULT 'https://www.googleapis.com/auth/gmail.send',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_error TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gmail_connections_user_active
  ON gmail_connections (user_id)
  WHERE user_id IS NOT NULL AND is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_gmail_connections_company_active
  ON gmail_connections (company_id, is_active)
  WHERE company_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS email_drafts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(32) NOT NULL,
  company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
  job_id INTEGER,
  subject VARCHAR(500) NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  recipients_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tone VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_drafts_user_updated
  ON email_drafts (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS email_audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_role VARCHAR(32) NOT NULL,
  company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_audit_logs_actor_created
  ON email_audit_logs (actor_user_id, created_at DESC);

