CREATE TABLE IF NOT EXISTS mentor_session_slots (
  id SERIAL PRIMARY KEY,
  mentor_id INTEGER NOT NULL REFERENCES mentors(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  start_time TIME WITHOUT TIME ZONE NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duration_minutes > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'Available'
    CHECK (status IN ('Available', 'Booked')),
  student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
  student_name VARCHAR(255),
  student_email VARCHAR(255),
  booking_notes TEXT,
  meeting_url TEXT,
  booking_id UUID UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_mentor_session_slots_mentor_date_time
    UNIQUE (mentor_id, slot_date, start_time)
);

CREATE INDEX IF NOT EXISTS idx_mentor_session_slots_date
  ON mentor_session_slots(mentor_id, slot_date);
