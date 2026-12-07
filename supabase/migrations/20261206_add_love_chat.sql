-- Migration: Add private realtime 2-person chat messages
-- Apply in Supabase Dashboard -> SQL Editor

CREATE TABLE IF NOT EXISTS public.love_chat_messages (
  id TEXT PRIMARY KEY,
  space_id UUID NOT NULL REFERENCES public.couple_spaces(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('gia_huy', 'thanh_yen')),
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'nudge')),
  content TEXT NOT NULL DEFAULT '',
  media_url TEXT,
  media_public_id TEXT,
  reply_to_id TEXT,
  reactions JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS love_chat_messages_space_created_idx
  ON public.love_chat_messages (space_id, created_at DESC);

ALTER TABLE public.love_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Unlocked read chat messages" ON public.love_chat_messages;
CREATE POLICY "Unlocked read chat messages"
  ON public.love_chat_messages FOR SELECT
  USING (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked insert chat messages" ON public.love_chat_messages;
CREATE POLICY "Unlocked insert chat messages"
  ON public.love_chat_messages FOR INSERT
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked update chat messages" ON public.love_chat_messages;
CREATE POLICY "Unlocked update chat messages"
  ON public.love_chat_messages FOR UPDATE
  USING (public.is_space_unlocked(space_id))
  WITH CHECK (public.is_space_unlocked(space_id));

DROP POLICY IF EXISTS "Unlocked delete chat messages" ON public.love_chat_messages;
CREATE POLICY "Unlocked delete chat messages"
  ON public.love_chat_messages FOR DELETE
  USING (public.is_space_unlocked(space_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.love_chat_messages TO anon, authenticated, service_role;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'love_chat_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.love_chat_messages;
  END IF;
END $$;
