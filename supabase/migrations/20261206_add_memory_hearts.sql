-- Migration: Add heart reactions (liked_by) on memories
-- Apply in Supabase Dashboard -> SQL Editor

ALTER TABLE public.memories
  ADD COLUMN IF NOT EXISTS liked_by TEXT[] NOT NULL DEFAULT '{}';
