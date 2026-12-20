import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getAdminEnv } from '../config/env';

let cachedAdminClient: SupabaseClient | null = null;

export function isSupabaseAdminConfigured(): boolean {
  const env = getAdminEnv();
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

export function getSupabaseAdminClient(): SupabaseClient {
  if (cachedAdminClient) return cachedAdminClient;
  const env = getAdminEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error('SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY chưa được cấu hình ở Admin API.');
  }
  cachedAdminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedAdminClient;
}
