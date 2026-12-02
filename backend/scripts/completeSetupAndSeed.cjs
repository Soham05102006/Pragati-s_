require('dotenv').config();
if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEV_DEMO_SEEDS !== 'true') {
  throw new Error('[SEED BLOCKED] completeSetupAndSeed.cjs requires ALLOW_DEV_DEMO_SEEDS=true and NODE_ENV !== "production".');
}
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.POSTGRESQL_URI,
});

async function run() {
  const client = await pool.connect();
  try {
    console.log('--- Step 1: Extensions & Base Tables ---');
    await client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto";');
    await client.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp";');

    // Make sure users table has all required columns
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_user_id BIGINT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(255);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(255);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
    `);

    // Create auth_users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS auth_users (
        id SERIAL PRIMARY KEY,
        uuid_id UUID DEFAULT gen_random_uuid() UNIQUE,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Create mentors table
    await client.query(`
      CREATE TABLE IF NOT EXISTS mentors (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        bio TEXT,
        expertise_tags TEXT[],
        avatar_url VARCHAR(500),
        availability_json JSONB,
        verified BOOLEAN NOT NULL DEFAULT true,
        status VARCHAR(50) NOT NULL DEFAULT 'active'
      );
    `);

    // Create drives table (simple)
    await client.query(`
      CREATE TABLE IF NOT EXISTS drives (
        id SERIAL PRIMARY KEY,
        mentor_id INTEGER REFERENCES mentors(id) ON DELETE SET NULL,
        title VARCHAR(500) NOT NULL
      );
    `);

    // Create companies table
    await client.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE,
        industry VARCHAR(100) DEFAULT 'Technology',
        size VARCHAR(50) DEFAULT '500-1000',
        location VARCHAR(255) DEFAULT 'Bangalore, India',
        website VARCHAR(255) DEFAULT 'https://metatech.example.com',
        description TEXT DEFAULT 'Leading software engineering solutions provider',
        logo_url TEXT,
        default_work_mode VARCHAR(50) DEFAULT 'Hybrid',
        probation_period INTEGER DEFAULT 3,
        notice_period INTEGER DEFAULT 30,
        currency VARCHAR(10) DEFAULT 'INR',
        notifications JSONB DEFAULT '{"emailNotifications": true, "interviewReminders": true, "weeklyAnalyticsReport": false, "offerNotifications": true}',
        status VARCHAR(50) NOT NULL DEFAULT 'approved',
        verification_status VARCHAR(50) DEFAULT 'verified',
        rejection_reason TEXT,
        suspension_reason TEXT,
        verified_at TIMESTAMPTZ DEFAULT NOW(),
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Create colleges table
    await client.query(`
      CREATE TABLE IF NOT EXISTS colleges (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        location VARCHAR(255) DEFAULT 'Mumbai, India',
        email VARCHAR(255),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Create recruitment_drives table
    await client.query(`
      CREATE TABLE IF NOT EXISTS recruitment_drives (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        mentor_id INTEGER REFERENCES mentors(id) ON DELETE SET NULL,
        status VARCHAR(50) NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Create students table
    await client.query(`
      CREATE TABLE IF NOT EXISTS students (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        full_name VARCHAR(100),
        name VARCHAR(255),
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(20),
        gender VARCHAR(20) DEFAULT 'Male',
        date_of_birth DATE,
        college VARCHAR(255) DEFAULT 'Pragati Engineering College',
        college_id INTEGER REFERENCES colleges(id) ON DELETE SET NULL,
        branch VARCHAR(100) DEFAULT 'Computer Science',
        course VARCHAR(100) DEFAULT 'B.Tech',
        graduation_year INT DEFAULT 2026,
        cgpa NUMERIC(4, 2) DEFAULT 8.5,
        placement_status VARCHAR(50) DEFAULT 'Placed',
        skills TEXT[] DEFAULT '{"React", "Node.js", "PostgreSQL", "Python"}',
        status VARCHAR(50) DEFAULT 'verified',
        linkedin_url TEXT DEFAULT 'https://linkedin.com/in/student',
        github_url TEXT DEFAULT 'https://github.com/student',
        resume_url TEXT,
        profile_image TEXT,
        bio TEXT DEFAULT 'Passionate full-stack developer eager to learn.',
        profile_completeness INT DEFAULT 90,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create student_drive_progress table
    await client.query(`
      CREATE TABLE IF NOT EXISTS student_drive_progress (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL,
        drive_id INTEGER NOT NULL REFERENCES recruitment_drives(id) ON DELETE CASCADE,
        college_id INTEGER,
        company_id INTEGER,
        stage VARCHAR(50) NOT NULL DEFAULT 'applied',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(student_id, drive_id)
      );
    `);

    // Create admin_audit_log
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_log (
        id SERIAL PRIMARY KEY,
        admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action VARCHAR(100) NOT NULL,
        target_type VARCHAR(50) NOT NULL,
        target_id INTEGER,
        metadata JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Create student resume, portfolio, projects, skills, social links
    await client.query(`
      CREATE TABLE IF NOT EXISTS student_resumes (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
        resume_url TEXT NOT NULL,
        file_name VARCHAR(255),
        file_size BIGINT,
        mime_type VARCHAR(100),
        uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS student_portfolios (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
        headline VARCHAR(150),
        bio TEXT,
        website_url TEXT,
        github_url TEXT,
        linkedin_url TEXT,
        portfolio_url TEXT,
        is_public BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS student_projects (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        project_title VARCHAR(150) NOT NULL,
        project_description TEXT,
        project_url TEXT,
        github_url TEXT,
        technologies TEXT[] DEFAULT '{}',
        start_date DATE,
        end_date DATE,
        is_featured BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS student_skills (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        skill_name VARCHAR(120) NOT NULL,
        skill_level VARCHAR(50),
        category VARCHAR(100),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_student_skill UNIQUE (student_id, skill_name)
      );

      CREATE TABLE IF NOT EXISTS student_social_links (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL UNIQUE REFERENCES students(id) ON DELETE CASCADE,
        linkedin_url TEXT,
        github_url TEXT,
        portfolio_url TEXT,
        twitter_url TEXT,
        website_url TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create departments, college_courses, department_courses, department_statistics
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id SERIAL PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        code VARCHAR(20) UNIQUE,
        hod VARCHAR(150),
        courses TEXT[],
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS college_courses (
        id SERIAL PRIMARY KEY,
        course_name VARCHAR(150) NOT NULL,
        course_code VARCHAR(20) UNIQUE,
        semester SMALLINT NOT NULL DEFAULT 1,
        credits SMALLINT NOT NULL DEFAULT 4,
        department_id INTEGER REFERENCES departments(id) ON DELETE CASCADE,
        description TEXT,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS department_statistics (
        id SERIAL PRIMARY KEY,
        department_id INTEGER NOT NULL UNIQUE REFERENCES departments(id) ON DELETE CASCADE,
        total_courses INTEGER NOT NULL DEFAULT 0,
        total_students INTEGER NOT NULL DEFAULT 0,
        total_faculty INTEGER NOT NULL DEFAULT 0,
        average_credits NUMERIC(4,2) NOT NULL DEFAULT 0,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Create live_sessions & related
    await client.query(`
      CREATE TABLE IF NOT EXISTS live_sessions (
        id SERIAL PRIMARY KEY,
        mentor_id INT REFERENCES mentors(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        session_type VARCHAR(50) DEFAULT 'webinar',
        scheduled_at TIMESTAMPTZ NOT NULL,
        trainer VARCHAR(255),
        date VARCHAR(50),
        time VARCHAR(50),
        duration VARCHAR(50),
        status VARCHAR(50) DEFAULT 'Upcoming',
        meeting_link TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS session_attendance (
        id SERIAL PRIMARY KEY,
        student_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        session_id INT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
        attended BOOLEAN DEFAULT false,
        attended_at TIMESTAMPTZ,
        status VARCHAR(50) DEFAULT 'Absent',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE (student_id, session_id)
      );
    `);

    // Create coding_challenges
    await client.query(`
      CREATE TABLE IF NOT EXISTS coding_challenges (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        difficulty VARCHAR(50) DEFAULT 'Medium',
        tags TEXT[] DEFAULT '{"JavaScript", "Arrays"}',
        time_limit INT DEFAULT 2,
        memory_limit INT DEFAULT 256,
        problem_statement TEXT,
        constraints TEXT,
        sample_testcases JSONB,
        hidden_testcases JSONB,
        starter_code TEXT,
        solution_code TEXT,
        created_by INT REFERENCES users(id),
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Create notifications
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        recipient_id INT,
        recipient_role VARCHAR(50),
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) DEFAULT 'info',
        is_read BOOLEAN DEFAULT FALSE,
        link TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Create jobs
    await client.query(`
      CREATE TABLE IF NOT EXISTS jobs (
        id SERIAL PRIMARY KEY,
        company_id INT REFERENCES companies(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        location VARCHAR(255),
        job_type VARCHAR(50) DEFAULT 'Full-Time',
        salary_range VARCHAR(100),
        requirements TEXT[],
        status VARCHAR(50) DEFAULT 'Active',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    // Create offers
    await client.query(`
      CREATE TABLE IF NOT EXISTS offers (
        id SERIAL PRIMARY KEY,
        company_id INT REFERENCES companies(id) ON DELETE CASCADE,
        student_id INT,
        drive_id INT REFERENCES recruitment_drives(id) ON DELETE CASCADE,
        job_title VARCHAR(255) NOT NULL,
        salary VARCHAR(100),
        status VARCHAR(50) DEFAULT 'sent',
        offer_letter_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    console.log('--- Step 2: Seed Core Users & Entity Profiles ---');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Password123', salt);

    const userRows = [
      { id: 1, name: 'Pragati Engineering College', email: 'college@example.com', role: 'college' },
      { id: 2, name: 'John Student', email: 'student@example.com', role: 'student' },
      { id: 3, name: 'MetaTech Corporates', email: 'company@gmail.com', role: 'company' },
      { id: 4, name: 'Dr. Sarah Mentor', email: 'mentor@example.com', role: 'mentor' },
      { id: 5, name: 'System Admin', email: 'admin@pragati.com', role: 'admin' },
    ];

    for (const u of userRows) {
      // Upsert into users
      await client.query(`
        INSERT INTO users (id, name, email, password, role, "isApproved", full_name, auth_user_id, "createdAt", "updatedAt")
        VALUES ($1::integer, $2, $3, $4, $5, true, $2, $1::bigint, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE 
        SET name = EXCLUDED.name,
            email = EXCLUDED.email,
            password = EXCLUDED.password,
            role = EXCLUDED.role,
            "isApproved" = true,
            full_name = EXCLUDED.name,
            auth_user_id = EXCLUDED.id,
            "updatedAt" = NOW();
      `, [u.id, u.name, u.email, hashedPassword, u.role]);

      // Upsert into auth_users
      await client.query(`
        INSERT INTO auth_users (id, email, password_hash, role, created_at)
        VALUES ($1::integer, $2, $3, $4, NOW())
        ON CONFLICT (id) DO UPDATE
        SET email = EXCLUDED.email,
            password_hash = EXCLUDED.password_hash,
            role = EXCLUDED.role;
      `, [u.id, u.email, hashedPassword, u.role]);
    }

    // Advance users_id_seq and auth_users_id_seq past 10
    await client.query("SELECT setval('users_id_seq', (SELECT GREATEST(10, MAX(id)) FROM users));");
    await client.query("SELECT setval('auth_users_id_seq', (SELECT GREATEST(10, MAX(id)) FROM auth_users));");

    console.log('--- Step 3: Seed College & Profile ---');
    await client.query(`
      INSERT INTO colleges (id, user_id, name, location, email, created_at)
      VALUES (1, 1, 'Pragati Engineering College', 'Mumbai, India', 'college@example.com', NOW())
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, user_id = EXCLUDED.user_id;
    `);

    console.log('--- Step 4: Seed Company & Profile ---');
    await client.query(`
      INSERT INTO companies (id, user_id, name, email, industry, size, location, website, description, status, verification_status, verified_at)
      VALUES (1, 3, 'MetaTech Corporates', 'company@gmail.com', 'Technology', '500-1000', 'Bangalore, India', 'https://metatech.example.com', 'Global cloud computing and AI software enterprise', 'approved', 'verified', NOW())
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, user_id = EXCLUDED.user_id, status = 'approved', verification_status = 'verified';
    `);

    console.log('--- Step 5: Seed Mentor & Profile ---');
    await client.query(`
      INSERT INTO mentors (id, user_id, bio, expertise_tags, avatar_url, availability_json, verified, status)
      VALUES (1, 4, 'Senior Engineering Lead & Mentor with 10+ years experience in Full-Stack and AI Systems', ARRAY['React', 'Node.js', 'System Design', 'PostgreSQL'], 'https://images.unsplash.com/photo-1534528741775-53994a69daeb', '{"monday": ["10:00-12:00", "14:00-16:00"], "wednesday": ["11:00-13:00"]}', true, 'active')
      ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, bio = EXCLUDED.bio, verified = true;
    `);

    console.log('--- Step 6: Seed Student & Profile ---');
    await client.query(`
      INSERT INTO students (id, user_id, full_name, name, email, phone, gender, college, college_id, branch, course, graduation_year, cgpa, placement_status, skills, status, profile_completeness)
      VALUES (1, 2, 'John Student', 'John Student', 'student@example.com', '+91 9876543210', 'Male', 'Pragati Engineering College', 1, 'Computer Science', 'B.Tech', 2026, 8.8, 'Placed', ARRAY['React', 'Node.js', 'PostgreSQL', 'Python'], 'verified', 95)
      ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, full_name = EXCLUDED.full_name, email = EXCLUDED.email;
    `);

    // Student resume & details
    await client.query(`
      INSERT INTO student_resumes (id, student_id, resume_url, file_name, file_size, mime_type)
      VALUES (1, 1, 'https://example.com/resumes/john_student_resume.pdf', 'john_student_resume.pdf', 1048576, 'application/pdf')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO student_portfolios (id, student_id, headline, bio, website_url, github_url, linkedin_url, portfolio_url)
      VALUES (1, 1, 'Full-Stack Developer & Aspiring Cloud Architect', 'Computer science student building scalable applications.', 'https://johnstudent.dev', 'https://github.com/johnstudent', 'https://linkedin.com/in/johnstudent', 'https://johnstudent.dev')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO student_skills (id, student_id, skill_name, skill_level, category)
      VALUES 
        (1, 1, 'React', 'Advanced', 'Frontend'),
        (2, 1, 'Node.js', 'Advanced', 'Backend'),
        (3, 1, 'PostgreSQL', 'Intermediate', 'Database')
      ON CONFLICT DO NOTHING;
    `);

    console.log('--- Step 7: Seed Recruitment Drives & Student Progress ---');
    await client.query(`
      INSERT INTO recruitment_drives (id, title, company_id, mentor_id, status)
      VALUES 
        (1, 'Associate Software Engineer - 2026 Batch', 1, 1, 'active'),
        (2, 'Full-Stack Web Developer Drive', 1, 1, 'active')
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, company_id = EXCLUDED.company_id, mentor_id = EXCLUDED.mentor_id;

      INSERT INTO drives (id, mentor_id, title)
      VALUES 
        (1, 1, 'Associate Software Engineer - 2026 Batch'),
        (2, 1, 'Full-Stack Web Developer Drive')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO student_drive_progress (id, student_id, drive_id, college_id, company_id, stage, updated_at)
      VALUES 
        (1, 2, 1, 1, 1, 'selected', NOW()),
        (2, 2, 2, 1, 1, 'tested', NOW())
      ON CONFLICT (id) DO UPDATE SET stage = EXCLUDED.stage;
    `);

    console.log('--- Step 8: Seed Departments & College Courses ---');
    await client.query(`
      INSERT INTO departments (id, name, code, hod, courses, description, is_active)
      VALUES 
        (1, 'Computer Science and Engineering', 'CSE', 'Dr. Ramesh Kumar', '{"DSA", "DBMS", "Computer Networks", "Web Development"}', 'Department of Computer Science', true),
        (2, 'Information Technology', 'IT', 'Dr. Priya Sharma', '{"Software Engineering", "Cloud Computing", "AI/ML"}', 'Department of IT', true)
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, code = EXCLUDED.code;

      INSERT INTO college_courses (id, course_name, course_code, semester, credits, department_id, description, is_active)
      VALUES 
        (1, 'Data Structures & Algorithms', 'CS201', 3, 4, 1, 'Core DSA curriculum in Java and C++', true),
        (2, 'Database Management Systems', 'CS202', 4, 4, 1, 'Relational databases, SQL, and indexing', true),
        (3, 'Full-Stack Web Engineering', 'IT301', 5, 4, 2, 'Modern web apps with React, Express, and PostgreSQL', true)
      ON CONFLICT (id) DO UPDATE SET course_name = EXCLUDED.course_name;

      INSERT INTO department_statistics (id, department_id, total_courses, total_students, total_faculty, average_credits)
      VALUES 
        (1, 1, 8, 240, 14, 4.0),
        (2, 2, 6, 180, 10, 3.8)
      ON CONFLICT (id) DO UPDATE SET total_courses = EXCLUDED.total_courses;
    `);

    console.log('--- Step 9: Seed Live Sessions & Notifications ---');
    await client.query(`
      INSERT INTO live_sessions (id, mentor_id, title, session_type, scheduled_at, trainer, date, time, duration, status, meeting_link)
      VALUES 
        (1, 1, 'Mastering System Design & High Scalability', 'Masterclass', NOW() + INTERVAL '1 day', 'Dr. Sarah Mentor', 'Tomorrow', '10:00 AM', '90 mins', 'Upcoming', 'https://meet.google.com/abc-defg-hij'),
        (2, 1, 'Cracking Technical Interviews & Live Coding', 'Workshop', NOW() + INTERVAL '3 days', 'Dr. Sarah Mentor', 'In 3 Days', '02:00 PM', '120 mins', 'Upcoming', 'https://meet.google.com/xyz-uvwx-rst')
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;

      INSERT INTO notifications (id, user_id, recipient_id, recipient_role, title, message, type, is_read)
      VALUES 
        (1, 2, 2, 'student', 'Interview Scheduled', 'Your technical interview with MetaTech Corporates is scheduled for tomorrow at 10:00 AM.', 'interview', false),
        (2, 2, 2, 'student', 'Offer Letter Released', 'MetaTech Corporates has extended an official offer letter!', 'offer', false),
        (3, 1, 1, 'college', 'Drive Complete', 'MetaTech Corporates drive completed with 1 selected student.', 'system', false)
      ON CONFLICT (id) DO NOTHING;
    `);

    console.log('--- Step 10: Seed Jobs, Offers & Coding Challenges ---');
    await client.query(`
      INSERT INTO jobs (id, company_id, title, description, location, job_type, salary_range, requirements, status)
      VALUES 
        (1, 1, 'Associate Software Engineer', 'Develop and maintain scalable React & Node.js web services.', 'Bangalore (Hybrid)', 'Full-Time', '₹12 - ₹15 LPA', '{"React", "Node.js", "SQL"}', 'Active')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO offers (id, company_id, student_id, drive_id, job_title, salary, status)
      VALUES 
        (1, 1, 2, 1, 'Associate Software Engineer', '₹14,00,000 / year', 'accepted')
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO coding_challenges (id, title, description, difficulty, tags, time_limit, memory_limit, problem_statement, starter_code)
      VALUES 
        (1, 'Two Sum', 'Find two numbers in array that add up to target', 'Easy', '{"Arrays", "Hash Table"}', 2, 256, 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.', 'function twoSum(nums, target) {\n  // write code here\n}')
      ON CONFLICT (id) DO NOTHING;
    `);

    console.log('✅ Complete database tables and test records successfully initialized!');
  } catch (err) {
    console.error('❌ Setup error:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

run();
