-- Decision Wheel ("Hôm nay ăn gì / Đi đâu?") + Memory Map ("Bản đồ hành trình")
CREATE TABLE IF NOT EXISTS public.love_wheel_options (
  id text PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('food', 'place', 'home')),
  label text NOT NULL,
  note text,
  is_active boolean NOT NULL DEFAULT true,
  created_by text NOT NULL CHECK (created_by IN ('gia_huy', 'thanh_yen')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_love_wheel_options_space
  ON public.love_wheel_options (space_id, category);

ALTER TABLE public.love_wheel_options ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read love_wheel_options" ON public.love_wheel_options;
CREATE POLICY "Public read love_wheel_options"
  ON public.love_wheel_options FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Unlocked insert love_wheel_options" ON public.love_wheel_options;
CREATE POLICY "Unlocked insert love_wheel_options"
  ON public.love_wheel_options FOR INSERT
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked update love_wheel_options" ON public.love_wheel_options;
CREATE POLICY "Unlocked update love_wheel_options"
  ON public.love_wheel_options FOR UPDATE
  USING (public.is_space_unlocked(space_id))
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked delete love_wheel_options" ON public.love_wheel_options;
CREATE POLICY "Unlocked delete love_wheel_options"
  ON public.love_wheel_options FOR DELETE
  USING (public.is_space_unlocked(space_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.love_wheel_options TO anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.memory_pins (
  id text PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  place_name text NOT NULL,
  visit_date text NOT NULL,
  note text NOT NULL DEFAULT '',
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  author text NOT NULL CHECK (author IN ('gia_huy', 'thanh_yen')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_memory_pins_space
  ON public.memory_pins (space_id, visit_date DESC);

ALTER TABLE public.memory_pins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read memory_pins" ON public.memory_pins;
CREATE POLICY "Public read memory_pins"
  ON public.memory_pins FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Unlocked insert memory_pins" ON public.memory_pins;
CREATE POLICY "Unlocked insert memory_pins"
  ON public.memory_pins FOR INSERT
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked update memory_pins" ON public.memory_pins;
CREATE POLICY "Unlocked update memory_pins"
  ON public.memory_pins FOR UPDATE
  USING (public.is_space_unlocked(space_id))
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked delete memory_pins" ON public.memory_pins;
CREATE POLICY "Unlocked delete memory_pins"
  ON public.memory_pins FOR DELETE
  USING (public.is_space_unlocked(space_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.memory_pins TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'love_wheel_options'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.love_wheel_options;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'memory_pins'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.memory_pins;
  END IF;
END $$;

INSERT INTO public.love_wheel_options (id, space_id, category, label, note, is_active, created_by)
SELECT v.id, cs.id, v.category, v.label, v.note, true, v.created_by
FROM public.couple_spaces cs
CROSS JOIN (
  VALUES
    ('wheel-1', 'food', 'Lẩu bò / Lẩu Thái nóng', 'Hợp những tối trời mát', 'gia_huy'),
    ('wheel-2', 'food', 'Bún đậu mắm tôm', 'Quán ruột cuối tuần', 'thanh_yen'),
    ('wheel-3', 'food', 'Pizza & Mỳ Ý phô mai', NULL, 'thanh_yen'),
    ('wheel-4', 'food', 'Ốc đêm & Trà chanh', NULL, 'gia_huy'),
    ('wheel-5', 'place', 'Đi xem phim rạp buổi tối', 'Đặt 2 ghế đôi hàng giữa', 'gia_huy'),
    ('wheel-6', 'place', 'Cà phê acoustic ngắm phố', NULL, 'thanh_yen'),
    ('wheel-7', 'home', 'Tự nấu món mới & xem phim', NULL, 'thanh_yen'),
    ('wheel-8', 'place', 'Dạo bộ công viên & ăn kem', NULL, 'gia_huy')
) AS v(id, category, label, note, created_by)
WHERE cs.slug = 'gia-huy-thanh-yen'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.memory_pins (id, space_id, title, place_name, visit_date, note, lat, lng, photos, author)
SELECT v.id, cs.id, v.title, v.place_name, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'), v.note, v.lat, v.lng, v.photos::jsonb, v.author
FROM public.couple_spaces cs
CROSS JOIN (
  VALUES
    ('pin-dalat', 'Chuyến đi Đà Lạt đầu tiên', 'Đồi chè Cầu Đất, Đà Lạt', 'Sáng sớm sương mù giăng kín lối, hai đứa chia nhau ly sữa đậu nành nóng.', 11.8322, 108.5324, '["/images/memories/dalat-tea-hill.jpg"]', 'gia_huy'),
    ('pin-cafe', 'Góc quán quen cuối tuần', 'Quán cà phê nhỏ trung tâm', 'Ngồi đọc sách bên cửa sổ nghe tiếng mưa rơi, bình yên lạ thường.', 10.7769, 106.7009, '["/images/memories/rainy-cafe.jpg"]', 'thanh_yen')
) AS v(id, title, place_name, note, lat, lng, photos, author)
WHERE cs.slug = 'gia-huy-thanh-yen'
ON CONFLICT (id) DO NOTHING;
