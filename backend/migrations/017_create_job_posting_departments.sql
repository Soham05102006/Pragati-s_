-- Migration: Create junction table for many-to-many relationship between job_postings and departments
-- Filename: 017_create_job_posting_departments.sql
-- This migration adds a new table `job_posting_departments` to associate job postings with multiple departments.

CREATE TABLE IF NOT EXISTS job_posting_departments (
    job_posting_id INTEGER NOT NULL,
    department_id INTEGER NOT NULL,
    PRIMARY KEY (job_posting_id, department_id),
    CONSTRAINT fk_job_posting
        FOREIGN KEY (job_posting_id)
        REFERENCES job_postings(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_department
        FOREIGN KEY (department_id)
        REFERENCES departments(id)
        ON DELETE CASCADE
);

-- Optional: Indexes for faster look‑ups
CREATE INDEX IF NOT EXISTS idx_jp_dept_department_id ON job_posting_departments (department_id);

UPDATE job_postings
SET status = CASE
    WHEN LOWER(status) = 'closed' THEN 'Closed'
    ELSE 'Open'
END
WHERE status IS NULL OR LOWER(status) NOT IN ('open', 'closed')
   OR status NOT IN ('Open', 'Closed');

-- Preserve existing single-department postings when departments are present.
INSERT INTO job_posting_departments (job_posting_id, department_id)
SELECT jp.id, d.id
FROM job_postings jp
JOIN LATERAL (
    SELECT id
    FROM departments
    WHERE LOWER(TRIM(jp.department)) = LOWER(TRIM(name))
       OR LOWER(TRIM(jp.department)) = LOWER(TRIM(code))
    ORDER BY CASE
        WHEN LOWER(TRIM(jp.department)) = LOWER(TRIM(name)) THEN 0
        ELSE 1
    END, id
    LIMIT 1
) d ON TRUE
WHERE jp.department IS NOT NULL AND TRIM(jp.department) <> ''
ON CONFLICT (job_posting_id, department_id) DO NOTHING;
