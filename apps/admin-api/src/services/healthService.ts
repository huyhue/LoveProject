import { getSupabaseAdminClient, isSupabaseAdminConfigured } from '../lib/supabaseAdmin';
import { fetchCloudinaryUsageAdmin, isCloudinaryConfigured } from './cloudinaryAdmin';
import { isGeminiAdminConfigured } from './geminiAdmin';

export interface AdminHealthStatus {
  backendOk: boolean;
  checkedAt: string;
  postgresOk: boolean;
  postgresError?: string;
  cloudinary: Awaited<ReturnType<typeof fetchCloudinaryUsageAdmin>>;
  secretsConfigured: {
    supabaseServiceRole: boolean;
    cloudinary: boolean;
    vapidConfiguredInSpaces: boolean;
    cronConfiguredInSpaces: boolean;
    geminiConfigured: boolean;
  };
}

export async function getAdminSystemHealth(): Promise<AdminHealthStatus> {
  let postgresOk = false;
  let postgresError: string | undefined;
  let vapidConfiguredInSpaces = false;
  let cronConfiguredInSpaces = false;

  if (isSupabaseAdminConfigured()) {
    try {
      const admin = getSupabaseAdminClient();
      const { error } = await admin
        .from('couple_spaces')
        .select('id', { count: 'exact', head: true });
      if (error) {
        postgresError = error.message;
      } else {
        postgresOk = true;
      }

      const { data: secrets } = await admin
        .from('space_secrets')
        .select('vapid_public_key, cron_secret');
      vapidConfiguredInSpaces = Boolean(secrets?.some((s) => Boolean(s.vapid_public_key)));
      cronConfiguredInSpaces = Boolean(secrets?.some((s) => Boolean(s.cron_secret)));
    } catch (err) {
      postgresError = err instanceof Error ? err.message : 'Database check failed';
    }
  } else {
    postgresError = 'SUPABASE_SERVICE_ROLE_KEY chưa cấu hình.';
  }

  const cloudinary = await fetchCloudinaryUsageAdmin();

  return {
    backendOk: true,
    checkedAt: new Date().toISOString(),
    postgresOk,
    ...(postgresError ? { postgresError } : {}),
    cloudinary,
    secretsConfigured: {
      supabaseServiceRole: isSupabaseAdminConfigured(),
      cloudinary: isCloudinaryConfigured(),
      vapidConfiguredInSpaces,
      cronConfiguredInSpaces,
      geminiConfigured: isGeminiAdminConfigured(),
    },
  };
}
