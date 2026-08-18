-- Students.sql
-- Merges student schema expectations across modules

CREATE TABLE IF NOT EXISTS students (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Safely append missing fields expected by other modules
ALTER TABLE students ADD COLUMN IF NOT EXISTS full_name VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20);
ALTER TABLE students ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE students ADD COLUMN IF NOT EXISTS college VARCHAR(255);
ALTER TABLE students ADD COLUMN IF NOT EXISTS branch VARCHAR(100);
ALTER TABLE students ADD COLUMN IF NOT EXISTS graduation_year INT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS skills TEXT[];
ALTER TABLE students ADD COLUMN IF NOT EXISTS linkedin_url TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS github_url TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS resume_url TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_image TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_completeness INT DEFAULT 0;

-- ============================================
-- Student Profile Tables
-- ============================================

CREATE TABLE IF NOT EXISTS student_resumes (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    resume_url TEXT NOT NULL,
    file_name VARCHAR(255),
    file_size BIGINT,
    mime_type VARCHAR(100),
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_resumes_student
        FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_student_resumes_student_id
    ON student_resumes(student_id);
CREATE TABLE IF NOT EXISTS student_portfolios (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    headline VARCHAR(150),
    bio TEXT,
    website_url TEXT,
    github_url TEXT,
    linkedin_url TEXT,
    portfolio_url TEXT,
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_portfolios_student
        FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_student_portfolios_student_id
    ON student_portfolios(student_id);
CREATE TABLE IF NOT EXISTS student_projects (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL,
    project_title VARCHAR(150) NOT NULL,
    project_description TEXT,
    project_url TEXT,
    github_url TEXT,
    technologies TEXT[] DEFAULT '{}',
    start_date DATE,
    end_date DATE,
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_projects_student
        FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_student_projects_student_id
    ON student_projects(student_id);
CREATE INDEX IF NOT EXISTS idx_student_projects_featured
    ON student_projects(student_id, is_featured);


CREATE TABLE IF NOT EXISTS student_skills (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL,
    skill_name VARCHAR(120) NOT NULL,
    skill_level VARCHAR(50),
    category VARCHAR(100),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_skills_student
        FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE CASCADE,

    CONSTRAINT uq_student_skill
        UNIQUE (student_id, skill_name)
);

CREATE INDEX IF NOT EXISTS idx_student_skills_student_id
    ON student_skills(student_id);
CREATE TABLE IF NOT EXISTS student_social_links (
    id SERIAL PRIMARY KEY,
    student_id INT NOT NULL UNIQUE,
    linkedin_url TEXT,
    github_url TEXT,
    portfolio_url TEXT,
    twitter_url TEXT,
    website_url TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_social_links_student
        FOREIGN KEY (student_id)
        REFERENCES students(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_student_social_links_student_id
    ON student_social_links(student_id);
