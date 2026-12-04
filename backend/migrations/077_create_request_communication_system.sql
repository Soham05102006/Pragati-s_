-- 077_create_request_communication_system.sql
-- Request & Communication Management System across all 5 Pragati roles
-- Supports threaded conversations, strict recipient read receipts, optional attachments,
-- group/targeted notices, and links in-app notifications directly to requests.

CREATE TABLE IF NOT EXISTS requests (
  id                  SERIAL PRIMARY KEY,
  request_code        VARCHAR(32) UNIQUE,
  sender_user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role         VARCHAR(20) NOT NULL CHECK (sender_role IN ('student', 'mentor', 'college', 'company', 'admin')),
  receiver_user_id    INTEGER REFERENCES users(id) ON DELETE CASCADE,
  receiver_role       VARCHAR(20) NOT NULL CHECK (receiver_role IN ('student', 'mentor', 'college', 'company', 'admin', 'multiple')),
  is_group_notice     BOOLEAN NOT NULL DEFAULT FALSE,
  title               VARCHAR(255) NOT NULL,
  category            VARCHAR(100) NOT NULL,
  subject             VARCHAR(255) NOT NULL,
  description         TEXT NOT NULL,
  priority            VARCHAR(20) NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
  status              VARCHAR(30) NOT NULL DEFAULT 'Submitted' CHECK (status IN ('Submitted', 'Seen', 'In Progress', 'Responded', 'Resolved', 'Closed')),
  attachment_path     TEXT,
  attachment_name     VARCHAR(255),
  attachment_mime     VARCHAR(120),
  attachment_size     INTEGER,
  college_id          INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
  company_id          INTEGER REFERENCES companies(id) ON DELETE SET NULL,
  delivered_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  seen_at             TIMESTAMPTZ,
  responded_at        TIMESTAMPTZ,
  resolved_at         TIMESTAMPTZ,
  closed_at           TIMESTAMPTZ,
  sender_last_read_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_message_by     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  last_message_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS request_recipients (
  id                  SERIAL PRIMARY KEY,
  request_id          INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  recipient_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_role      VARCHAR(20) NOT NULL CHECK (recipient_role IN ('student', 'mentor', 'college', 'company', 'admin')),
  delivered_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (request_id, recipient_user_id)
);

CREATE TABLE IF NOT EXISTS request_messages (
  id                  SERIAL PRIMARY KEY,
  request_id          INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  sender_user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role         VARCHAR(20) NOT NULL CHECK (sender_role IN ('student', 'mentor', 'college', 'company', 'admin')),
  message             TEXT NOT NULL,
  attachment_path     TEXT,
  attachment_name     VARCHAR(255),
  attachment_mime     VARCHAR(120),
  attachment_size     INTEGER,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS related_request_id INTEGER REFERENCES requests(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_requests_sender_user_id ON requests(sender_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_receiver_user_id ON requests(receiver_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_status_priority ON requests(status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_last_message_at ON requests(last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_request_recipients_user_read ON request_recipients(recipient_user_id, read_at, request_id);
CREATE INDEX IF NOT EXISTS idx_request_messages_request_id ON request_messages(request_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_notifications_related_request_id ON notifications(related_request_id);

