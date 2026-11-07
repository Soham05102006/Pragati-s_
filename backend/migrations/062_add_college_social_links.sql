-- Migration 062: Add social_links JSONB column to colleges table
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb;

