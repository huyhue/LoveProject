-- Space Album Media (Photos & Short Videos backed by Supabase Storage bucket 'space-media')
CREATE TABLE IF NOT EXISTS public.album_media (
  id text PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  album_name text NOT NULL DEFAULT 'Kỷ niệm chung',
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  storage_path text NOT NULL,
  public_url text NOT NULL,
  thumbnail_path text,
  thumbnail_url text,
  caption text,
  duration_seconds integer,
  size_bytes bigint,
  author text NOT NULL CHECK (author IN ('gia_huy', 'thanh_yen')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_album_media_space_created
  ON public.album_media (space_id, created_at DESC);

ALTER TABLE public.album_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read album_media" ON public.album_media;
CREATE POLICY "Public read album_media"
  ON public.album_media FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Unlocked insert album_media" ON public.album_media;
CREATE POLICY "Unlocked insert album_media"
  ON public.album_media FOR INSERT
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked update album_media" ON public.album_media;
CREATE POLICY "Unlocked update album_media"
  ON public.album_media FOR UPDATE
  USING (public.is_space_unlocked(space_id))
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked delete album_media" ON public.album_media;
CREATE POLICY "Unlocked delete album_media"
  ON public.album_media FOR DELETE
  USING (public.is_space_unlocked(space_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.album_media TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'album_media'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.album_media;
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'space-media',
  'space-media',
  true,
  31457280,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']
)
ON CONFLICT (id) DO NOTHING;
