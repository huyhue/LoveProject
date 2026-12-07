-- Migration: Grant PostgREST role privileges on love_chat_messages
-- Fixes HTTP 401 / SQLSTATE 42501 ("permission denied for table love_chat_messages")
-- Apply in Supabase Dashboard -> SQL Editor

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.love_chat_messages TO anon, authenticated, service_role;
