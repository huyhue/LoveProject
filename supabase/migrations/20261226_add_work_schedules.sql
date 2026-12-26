CREATE TABLE IF NOT EXISTS public.work_schedules_2027 (
  schedule_key TEXT PRIMARY KEY,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.work_schedules_2027 ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow schedule sync" ON public.work_schedules_2027;
CREATE POLICY "Allow schedule sync"
  ON public.work_schedules_2027
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON public.work_schedules_2027 TO anon, authenticated;
GRANT ALL ON public.work_schedules_2027 TO service_role;
