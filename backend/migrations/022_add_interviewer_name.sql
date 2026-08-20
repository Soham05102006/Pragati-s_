-- Migration: 022_add_interviewer_name.sql
-- The "Interviewer" field in the Schedule/Edit Interview UI is a free-text
-- name (not a picker over real system users), and company_team_members
-- entries are not reliably linked to a users.id account. Store the
-- interviewer's name directly instead of relying only on the interviewer_id
-- FK, so the name always displays correctly regardless of whether a real
-- user account is linked.

ALTER TABLE interviews
ADD COLUMN IF NOT EXISTS interviewer_name VARCHAR(255);