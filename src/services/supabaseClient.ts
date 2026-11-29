import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://uyrtqqjujmflenjydgbh.supabase.co';

export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_dq6xJJVbxa5lTV4_uFy2gQ_I1RTVbmX';

let cachedHash: string | null = null;
let cachedClient: SupabaseClient | null = null;
let realtimeClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Returns a Supabase client configured with the current `x-passcode-hash` header
 * so Postgres RLS `is_space_unlocked(space_id)` authorizes write operations.
 */
export function getSupabaseClient(passcodeHash: string | null = null): SupabaseClient {
  const normalized = passcodeHash?.trim() || null;
  if (cachedClient && cachedHash === normalized) {
    return cachedClient;
  }

  cachedHash = normalized;
  cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: normalized ? { 'x-passcode-hash': normalized } : {},
    },
  });

  return cachedClient;
}

export function getRealtimeClient(): SupabaseClient {
  if (!realtimeClient) {
    realtimeClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return realtimeClient;
}
