-- Class-wise and section-wise student timetable.
-- Run this migration once in the Sanskar School Neon database before deploying timetable routes.

CREATE TABLE IF NOT EXISTS class_timetable (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  section_id UUID REFERENCES sections(id) ON DELETE CASCADE,
  day_of_week VARCHAR(12) NOT NULL CHECK (day_of_week IN ('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday')),
  period_number SMALLINT NOT NULL CHECK (period_number BETWEEN 1 AND 12),
  subject VARCHAR(100) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  teacher_name VARCHAR(150),
  room VARCHAR(80),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT class_timetable_valid_time CHECK (start_time < end_time)
);

CREATE UNIQUE INDEX IF NOT EXISTS class_timetable_class_day_period_unique
  ON class_timetable (class_id, day_of_week, period_number)
  WHERE section_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS class_timetable_section_day_period_unique
  ON class_timetable (class_id, section_id, day_of_week, period_number)
  WHERE section_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS class_timetable_class_section_day_idx
  ON class_timetable (class_id, section_id, day_of_week, period_number);
