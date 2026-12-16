-- Preserve the teacher responsible for each subject result.
-- Additive and safe for existing result rows; historical/admin-entered rows remain NULL.
ALTER TABLE results
  ADD COLUMN IF NOT EXISTS teacher_id UUID REFERENCES teachers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_results_teacher_id
  ON results(teacher_id)
  WHERE teacher_id IS NOT NULL;
