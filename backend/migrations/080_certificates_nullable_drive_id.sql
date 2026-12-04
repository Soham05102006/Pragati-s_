-- 080_certificates_nullable_drive_id.sql
-- Allow standalone mentor course certificates (where source_mentor_course_id is set and drive_id is NULL)

ALTER TABLE IF EXISTS certificates
  ALTER COLUMN drive_id DROP NOT NULL;
