ALTER TABLE assessment_question_bank
  ADD COLUMN IF NOT EXISTS marks INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'assessment_question_bank'::regclass
      AND conname = 'chk_assessment_question_bank_marks'
  ) THEN
    ALTER TABLE assessment_question_bank
      ADD CONSTRAINT chk_assessment_question_bank_marks CHECK (marks > 0);
  END IF;
END $$;
