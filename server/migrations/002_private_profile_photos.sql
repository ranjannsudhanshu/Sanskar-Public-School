ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS profile_photo_key text,
  ADD COLUMN IF NOT EXISTS profile_photo_type varchar(40);

CREATE INDEX IF NOT EXISTS idx_users_profile_photo_key
  ON public.users (id)
  WHERE profile_photo_key IS NOT NULL;
