-- Migration 079: Reconcile assessments.questions / assessments.archived columns on fresh & local DBs
-- Matches shared Supabase schema where admin.assessment.js expects JSONB questions and archived flag.

ALTER TABLE assessments
  ADD COLUMN IF NOT EXISTS archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS questions JSONB DEFAULT '[]'::jsonb;
