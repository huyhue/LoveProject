-- Scheduled Love Reminders + Background Cron Push
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

ALTER TABLE public.space_secrets
  ADD COLUMN IF NOT EXISTS cron_secret text;

UPDATE public.space_secrets
SET cron_secret = encode(extensions.gen_random_bytes(24), 'hex')
WHERE cron_secret IS NULL;

CREATE TABLE IF NOT EXISTS public.love_reminders (
  id text PRIMARY KEY,
  space_id uuid NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  title text NOT NULL,
  remind_time text NOT NULL CHECK (remind_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  repeat_daily boolean NOT NULL DEFAULT false,
  target_date text NOT NULL CHECK (target_date ~ '^\d{4}-\d{2}-\d{2}$'),
  enabled boolean NOT NULL DEFAULT true,
  timezone_offset_minutes integer NOT NULL DEFAULT 420,
  last_triggered_date text,
  created_by text NOT NULL CHECK (created_by IN ('gia_huy', 'thanh_yen')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_love_reminders_space_enabled
  ON public.love_reminders (space_id, enabled);

ALTER TABLE public.love_reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read love_reminders" ON public.love_reminders;
CREATE POLICY "Public read love_reminders"
  ON public.love_reminders FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Unlocked insert love_reminders" ON public.love_reminders;
CREATE POLICY "Unlocked insert love_reminders"
  ON public.love_reminders FOR INSERT
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked update love_reminders" ON public.love_reminders;
CREATE POLICY "Unlocked update love_reminders"
  ON public.love_reminders FOR UPDATE
  USING (public.is_space_unlocked(space_id))
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked delete love_reminders" ON public.love_reminders;
CREATE POLICY "Unlocked delete love_reminders"
  ON public.love_reminders FOR DELETE
  USING (public.is_space_unlocked(space_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.love_reminders TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'love_reminders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.love_reminders;
  END IF;
END $$;

INSERT INTO public.love_reminders (
  id, space_id, title, remind_time, repeat_daily, target_date, enabled, timezone_offset_minutes, created_by
)
SELECT
  v.id, cs.id, v.title, v.remind_time, true, to_char(now() AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD'), true, 420, v.created_by
FROM public.couple_spaces cs
CROSS JOIN (
  VALUES
    ('rem-morning-seed', 'Chúc nhau mỗi sáng 7h', '07:00', 'gia_huy'),
    ('rem-sleep-seed', 'Nhắn chúc nhau ngủ ngon trước 24h', '23:45', 'thanh_yen')
) AS v(id, title, remind_time, created_by)
WHERE cs.slug = 'gia-huy-thanh-yen'
ON CONFLICT (id) DO NOTHING;

-- Schedule every-minute check calling the process-reminders Edge Function
SELECT cron.unschedule('process-love-reminders')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-love-reminders');

SELECT cron.schedule(
  'process-love-reminders',
  '* * * * *',
  $$
  SELECT net.http_post(
    url := 'https://uyrtqqjujmflenjydgbh.supabase.co/functions/v1/process-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', coalesce((SELECT cron_secret FROM public.space_secrets LIMIT 1), '')
    ),
    body := '{}'::jsonb
  );
  $$
);
