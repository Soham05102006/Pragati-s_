-- Reconciles auth/email verification & reset token tables already present in shared ledger.
-- Idempotent across empty bootstrap databases, local dev/test databases, and shared databases.

ALTER TABLE auth_users
  ADD COLUMN IF NOT EXISTS uuid_id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'auth_users'::regclass
      AND conname = 'auth_users_uuid_id_key'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_indexes
    WHERE schemaname = current_schema()
      AND tablename = 'auth_users'
      AND indexname = 'auth_users_uuid_id_key'
  ) THEN
    ALTER TABLE auth_users ADD CONSTRAINT auth_users_uuid_id_key UNIQUE (uuid_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS email_logs (
  id SERIAL PRIMARY KEY,
  resend_email_id VARCHAR(255),
  recipient_email VARCHAR(320) NOT NULL,
  sender_email VARCHAR(320) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  module VARCHAR(100) NOT NULL DEFAULT 'general',
  event_type VARCHAR(100) NOT NULL DEFAULT 'transactional',
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  error_message TEXT,
  attempts INTEGER NOT NULL DEFAULT 1,
  idempotency_key VARCHAR(255),
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_idempotency
  ON email_logs (idempotency_key, created_at DESC)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_recipient
  ON email_logs (LOWER(recipient_email::text), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_email_logs_resend_id
  ON email_logs (resend_email_id)
  WHERE resend_email_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_email_logs_status_created
  ON email_logs (status, created_at DESC);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id SERIAL PRIMARY KEY,
  auth_user_id INTEGER NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user
  ON email_verification_tokens (auth_user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  auth_user_id INTEGER NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user
  ON password_reset_tokens (auth_user_id, expires_at DESC);
