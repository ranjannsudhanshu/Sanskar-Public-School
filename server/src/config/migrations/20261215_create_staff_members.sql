CREATE TABLE IF NOT EXISTS staff_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    designation VARCHAR(120) NOT NULL,
    category VARCHAR(30) NOT NULL CHECK (category IN ('leadership','teaching','administrative','support','management')),
    qualification VARCHAR(200),
    subject VARCHAR(150),
    experience_years NUMERIC(5,1) NOT NULL DEFAULT 0,
    bio TEXT,
    email VARCHAR(255),
    phone VARCHAR(30),
    photo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_staff_members_public ON staff_members(is_active, category, display_order);
