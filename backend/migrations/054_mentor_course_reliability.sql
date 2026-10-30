CREATE TABLE IF NOT EXISTS mentor_student_notes (
  author_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (author_user_id, student_id)
);

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS lesson_type VARCHAR(20) NOT NULL DEFAULT 'Lesson';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'lessons'::regclass
      AND conname = 'lessons_lesson_type_check'
  ) THEN
    ALTER TABLE lessons
      ADD CONSTRAINT lessons_lesson_type_check
      CHECK (lesson_type IN ('Lesson', 'Video', 'Article', 'Quiz'));
  END IF;
END $$;
