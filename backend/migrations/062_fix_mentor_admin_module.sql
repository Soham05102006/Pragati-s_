-- Migration: 062_fix_mentor_admin_module.sql
-- Description: Hardens mentor admin schema, adds audit logging, fixes indexes, and synchronizes mentor user records.

BEGIN;

-- 1. Create table for mentor admin audit logs
CREATE TABLE IF NOT EXISTS mentor_admin_audit_logs (
    id SERIAL PRIMARY KEY,
    action VARCHAR(50) NOT NULL,
    mentor_id INTEGER NOT NULL,
    actor_id INTEGER NOT NULL,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mentor_audit_mentor_id ON mentor_admin_audit_logs(mentor_id);
CREATE INDEX IF NOT EXISTS idx_mentor_audit_created_at ON mentor_admin_audit_logs(created_at DESC);

-- 2. Add columns to mentor_batch_assignments for replacement tracking
ALTER TABLE mentor_batch_assignments 
    ADD COLUMN IF NOT EXISTS replacement_reason TEXT,
    ADD COLUMN IF NOT EXISTS replaced_by_mentor_id INTEGER REFERENCES mentors(id) ON DELETE SET NULL;

-- 3. Fix missing/conflicting indexes
-- Ensure GIN index exists for expertise tags and expertise
CREATE INDEX IF NOT EXISTS idx_mentors_expertise_tags_gin ON mentors USING GIN(expertise_tags);
CREATE INDEX IF NOT EXISTS idx_mentors_expertise_gin ON mentors USING GIN(expertise);

-- Drop mispointed idx_mba_drive on recruitment_drives if it exists, and create on mentor_batch_assignments
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE tablename = 'recruitment_drives' AND indexname = 'idx_mba_drive'
    ) THEN
        DROP INDEX idx_mba_drive;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_mba_drive_id ON mentor_batch_assignments(drive_id);
CREATE INDEX IF NOT EXISTS idx_mba_mentor_batch_status ON mentor_batch_assignments(mentor_id, batch_id, status);

-- 4. Backfill existing mentors data from users table
UPDATE mentors m
SET 
    name = COALESCE(m.name, u.full_name),
    email = COALESCE(m.email, u.email),
    phone = COALESCE(m.phone, u.phone),
    expertise = COALESCE(m.expertise, m.expertise_tags)
FROM users u
WHERE m.user_id = u.id 
  AND (m.name IS NULL OR m.email IS NULL OR m.expertise IS NULL);

COMMIT;

