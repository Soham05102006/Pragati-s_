-- 046_create_mentor_projects.sql
-- Create mentor_projects table for persisting mentor projects, templates, deliverables, and issues.

CREATE TABLE IF NOT EXISTS mentor_projects (
  id VARCHAR(100) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'active',
  progress INTEGER NOT NULL DEFAULT 0,
  students INTEGER NOT NULL DEFAULT 0,
  tasks INTEGER NOT NULL DEFAULT 0,
  deadline VARCHAR(100),
  category VARCHAR(100),
  skills JSONB DEFAULT '[]'::jsonb,
  type VARCHAR(50) DEFAULT 'individual',
  description TEXT,
  problem_statement TEXT,
  deliverables JSONB DEFAULT '[]'::jsonb,
  rubrics JSONB DEFAULT '[]'::jsonb,
  settings JSONB DEFAULT '{}'::jsonb,
  issues JSONB DEFAULT '[]'::jsonb,
  milestones JSONB DEFAULT '[]'::jsonb,
  student_list JSONB DEFAULT '[]'::jsonb,
  avatars JSONB DEFAULT '[]'::jsonb,
  show_issues_button BOOLEAN DEFAULT FALSE,
  updated_at VARCHAR(100),
  created_by VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mentor_projects_status ON mentor_projects(status);
CREATE INDEX IF NOT EXISTS idx_mentor_projects_created_by ON mentor_projects(created_by);
