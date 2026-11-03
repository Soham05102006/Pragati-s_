ALTER TABLE training_courses
  ADD COLUMN IF NOT EXISTS source_mentor_course_id INTEGER UNIQUE
    REFERENCES courses(id) ON DELETE CASCADE;

ALTER TABLE course_modules
  ADD COLUMN IF NOT EXISTS source_mentor_module_id INTEGER UNIQUE
    REFERENCES modules(id) ON DELETE CASCADE;

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS mentor_module_id INTEGER REFERENCES modules(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS hls_url TEXT,
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS duration_sec INTEGER,
  ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS prerequisites TEXT[],
  ADD COLUMN IF NOT EXISTS archived_video_urls TEXT[],
  ADD COLUMN IF NOT EXISTS order_index INTEGER NOT NULL DEFAULT 0;

INSERT INTO training_courses (
  source_mentor_course_id,
  title,
  category,
  level,
  duration,
  description,
  status
)
SELECT
  c.id,
  c.title,
  COALESCE(NULLIF(c.category, ''), 'General'),
  COALESCE(NULLIF(c.level, ''), 'Beginner'),
  c.estimated_duration,
  COALESCE(NULLIF(c.short_description, ''), c.description),
  c.status
FROM courses c
WHERE c.status IN ('draft', 'published', 'archived')
ON CONFLICT (source_mentor_course_id) DO UPDATE
SET title = EXCLUDED.title,
    category = EXCLUDED.category,
    level = EXCLUDED.level,
    duration = EXCLUDED.duration,
    description = EXCLUDED.description,
    status = EXCLUDED.status,
    updated_at = NOW();

INSERT INTO course_modules (
  source_mentor_module_id,
  course_id,
  title,
  module_order
)
SELECT
  m.id,
  tc.id,
  m.title,
  m.order_index
FROM modules m
JOIN training_courses tc ON tc.source_mentor_course_id = m.course_id
ON CONFLICT (source_mentor_module_id) DO UPDATE
SET course_id = EXCLUDED.course_id,
    title = EXCLUDED.title,
    module_order = EXCLUDED.module_order,
    updated_at = NOW();

UPDATE course_modules current_module
SET prerequisite_module_id = (
  SELECT previous_module.id
  FROM course_modules previous_module
  WHERE previous_module.course_id = current_module.course_id
    AND previous_module.module_order < current_module.module_order
  ORDER BY previous_module.module_order DESC, previous_module.id DESC
  LIMIT 1
)
WHERE current_module.source_mentor_module_id IS NOT NULL;

CREATE OR REPLACE FUNCTION sync_mentor_course_to_student_learning()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO training_courses (
    source_mentor_course_id,
    title,
    category,
    level,
    duration,
    description,
    status
  )
  VALUES (
    NEW.id,
    NEW.title,
    COALESCE(NULLIF(NEW.category, ''), 'General'),
    COALESCE(NULLIF(NEW.level, ''), 'Beginner'),
    NEW.estimated_duration,
    COALESCE(NULLIF(NEW.short_description, ''), NEW.description),
    NEW.status
  )
  ON CONFLICT (source_mentor_course_id) DO UPDATE
  SET title = EXCLUDED.title,
      category = EXCLUDED.category,
      level = EXCLUDED.level,
      duration = EXCLUDED.duration,
      description = EXCLUDED.description,
      status = EXCLUDED.status,
      updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_mentor_module_to_student_learning()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO course_modules (
    source_mentor_module_id,
    course_id,
    title,
    module_order
  )
  SELECT
    NEW.id,
    tc.id,
    NEW.title,
    NEW.order_index
  FROM training_courses tc
  WHERE tc.source_mentor_course_id = NEW.course_id
  ON CONFLICT (source_mentor_module_id) DO UPDATE
  SET course_id = EXCLUDED.course_id,
      title = EXCLUDED.title,
      module_order = EXCLUDED.module_order,
      updated_at = NOW();

  UPDATE course_modules current_module
  SET prerequisite_module_id = (
    SELECT previous_module.id
    FROM course_modules previous_module
    WHERE previous_module.course_id = current_module.course_id
      AND previous_module.module_order < current_module.module_order
    ORDER BY previous_module.module_order DESC, previous_module.id DESC
    LIMIT 1
  )
  WHERE current_module.course_id = (
    SELECT tc.id FROM training_courses tc
    WHERE tc.source_mentor_course_id = NEW.course_id
  )
    AND current_module.source_mentor_module_id IS NOT NULL;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_mentor_course_to_student_learning ON courses;
CREATE TRIGGER trg_sync_mentor_course_to_student_learning
  AFTER INSERT OR UPDATE OF title, description, short_description, category, level,
    estimated_duration, status
  ON courses
  FOR EACH ROW EXECUTE FUNCTION sync_mentor_course_to_student_learning();

DROP TRIGGER IF EXISTS trg_sync_mentor_module_to_student_learning ON modules;
CREATE TRIGGER trg_sync_mentor_module_to_student_learning
  AFTER INSERT OR UPDATE OF course_id, title, order_index
  ON modules
  FOR EACH ROW EXECUTE FUNCTION sync_mentor_module_to_student_learning();

CREATE TABLE IF NOT EXISTS student_course_enrollments (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES training_courses(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active', 'rejected')),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS mentor_course_student_access (
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (course_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_course_enrollments_course_status
  ON student_course_enrollments(course_id, status);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_student_status
  ON student_course_enrollments(student_id, status);

CREATE TABLE IF NOT EXISTS student_course_discussions (
  id BIGSERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES training_courses(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id BIGINT REFERENCES student_course_discussions(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS student_course_reviews (
  id BIGSERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES training_courses(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (course_id, student_id)
);

ALTER TABLE certificates
  ADD COLUMN IF NOT EXISTS course_name VARCHAR(500) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'Issued',
  ADD COLUMN IF NOT EXISTS eligibility_status VARCHAR(50) NOT NULL DEFAULT 'Eligible',
  ADD COLUMN IF NOT EXISTS course_completion BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS assessment_completion BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS project_completion BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reissued BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reissued_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source_mentor_course_id INTEGER
    REFERENCES courses(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_certificates_student_mentor_course
  ON certificates(student_id, source_mentor_course_id)
  WHERE source_mentor_course_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_student_course_discussions_course
  ON student_course_discussions(course_id, created_at);
CREATE INDEX IF NOT EXISTS idx_student_course_reviews_course
  ON student_course_reviews(course_id, created_at);
