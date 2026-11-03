CREATE TABLE IF NOT EXISTS mentor_direct_messages (
  id              TEXT PRIMARY KEY,
  mentor_id       INTEGER REFERENCES mentors(id) ON DELETE CASCADE,
  student_id      INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  sender_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  sender_role     VARCHAR(20) NOT NULL CHECK (sender_role IN ('mentor', 'student', 'admin')),
  sender_name     VARCHAR(255) NOT NULL,
  content         TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  read_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_mentor_direct_messages_conversation
  ON mentor_direct_messages (mentor_id, student_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_mentor_direct_messages_unread
  ON mentor_direct_messages (mentor_id, student_id, created_at)
  WHERE sender_role = 'student' AND is_read = FALSE;
