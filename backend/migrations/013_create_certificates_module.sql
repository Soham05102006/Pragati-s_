-- TABLE 1: certificate templates
CREATE TABLE IF NOT EXISTS certificate_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  template_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLE 2: certificates
CREATE TABLE IF NOT EXISTS certificates (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL,
  template_id INTEGER REFERENCES certificate_templates(id) ON DELETE SET NULL,
  certificate_number VARCHAR(255) UNIQUE NOT NULL,
  course_name VARCHAR(500) NOT NULL,
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status VARCHAR(50) NOT NULL DEFAULT 'Issued',
  eligibility_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  course_completion BOOLEAN NOT NULL DEFAULT false,
  assessment_completion BOOLEAN NOT NULL DEFAULT false,
  project_completion BOOLEAN NOT NULL DEFAULT false,
  reissued BOOLEAN NOT NULL DEFAULT false,
  reissued_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLE 3: certificate downloads
CREATE TABLE IF NOT EXISTS certificate_downloads (
  id SERIAL PRIMARY KEY,
  certificate_id INTEGER NOT NULL UNIQUE REFERENCES certificates(id) ON DELETE CASCADE,
  download_count INTEGER NOT NULL DEFAULT 0,
  last_downloaded_at TIMESTAMPTZ,
  download_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLE 4: certificate verifications
CREATE TABLE IF NOT EXISTS certificate_verifications (
  id SERIAL PRIMARY KEY,
  certificate_id INTEGER NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
  certificate_number VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  verifier_details TEXT,
  notes TEXT,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TABLE 5: certificate eligibility
CREATE TABLE IF NOT EXISTS certificate_eligibility (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL,
  course_completion BOOLEAN NOT NULL DEFAULT false,
  assessment_completion BOOLEAN NOT NULL DEFAULT false,
  project_completion BOOLEAN NOT NULL DEFAULT false,
  eligible BOOLEAN NOT NULL DEFAULT false,
  eligibility_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
  details JSONB,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_certificate_student_id ON certificates(student_id);
CREATE INDEX IF NOT EXISTS idx_certificate_number ON certificates(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificate_verification_certificate_number ON certificate_verifications(certificate_number);
CREATE INDEX IF NOT EXISTS idx_certificate_eligibility_student_id ON certificate_eligibility(student_id);
