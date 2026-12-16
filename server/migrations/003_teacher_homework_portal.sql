-- Teacher portal and homework workflow.
-- Run once against the Sanskar Public School Neon database before deploying this feature.
-- Existing users.role already permits 'teacher'; existing teachers table stores teacher profiles.

CREATE TABLE IF NOT EXISTS teacher_class_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  section_id UUID REFERENCES sections(id) ON DELETE CASCADE,
  subject VARCHAR(100) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT teacher_assignment_subject_nonempty CHECK (length(trim(subject)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS teacher_assignment_class_section_subject_unique
  ON teacher_class_assignments (teacher_id, class_id, section_id, lower(subject))
  WHERE section_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS teacher_assignment_class_subject_unique
  ON teacher_class_assignments (teacher_id, class_id, lower(subject))
  WHERE section_id IS NULL;

CREATE INDEX IF NOT EXISTS teacher_assignment_teacher_active_idx
  ON teacher_class_assignments (teacher_id, is_active, class_id, section_id);

CREATE TABLE IF NOT EXISTS homework (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE RESTRICT,
  assignment_id UUID REFERENCES teacher_class_assignments(id) ON DELETE SET NULL,
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  section_id UUID REFERENCES sections(id) ON DELETE RESTRICT,
  subject VARCHAR(100) NOT NULL,
  title VARCHAR(180) NOT NULL,
  instructions TEXT,
  due_date TIMESTAMPTZ NOT NULL,
  attachment_key TEXT,
  attachment_name VARCHAR(255),
  attachment_mime VARCHAR(120),
  attachment_size BIGINT CHECK (attachment_size IS NULL OR attachment_size BETWEEN 1 AND 15728640),
  status VARCHAR(20) NOT NULL DEFAULT 'published'
    CHECK (status IN ('draft', 'published', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT homework_title_nonempty CHECK (length(trim(title)) > 0),
  CONSTRAINT homework_subject_nonempty CHECK (length(trim(subject)) > 0)
);

CREATE INDEX IF NOT EXISTS homework_class_due_idx
  ON homework (class_id, section_id, status, due_date DESC);

CREATE INDEX IF NOT EXISTS homework_teacher_created_idx
  ON homework (teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS homework_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  homework_id UUID NOT NULL REFERENCES homework(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  file_key TEXT NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_mime VARCHAR(120) NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size BETWEEN 1 AND 15728640),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted', 'late', 'reviewed')),
  feedback TEXT,
  marks NUMERIC(6,2) CHECK (marks IS NULL OR marks >= 0),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  UNIQUE (homework_id, student_id)
);

CREATE INDEX IF NOT EXISTS homework_submission_student_idx
  ON homework_submissions (student_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS homework_submission_homework_idx
  ON homework_submissions (homework_id, submitted_at DESC);

