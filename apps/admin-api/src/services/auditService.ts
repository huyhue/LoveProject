import { AdminUserContext } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';

export interface RecordAuditParams {
  adminUser: AdminUserContext;
  action: string;
  targetSpaceId?: string | null;
  targetResource?: string | null;
  details?: Record<string, unknown>;
}

export async function recordAdminAuditLog(params: RecordAuditParams): Promise<void> {
  try {
    const admin = getSupabaseAdminClient();
    const { error } = await admin.from('admin_audit_logs').insert({
      admin_user_id: params.adminUser.userId,
      admin_email: params.adminUser.email,
      action: params.action,
      target_space_id: params.targetSpaceId ?? null,
      target_resource: params.targetResource ?? null,
      details: params.details ?? {},
    });
    if (error) {
      console.warn('[admin-api] Failed to write admin_audit_logs:', error.message);
    }
  } catch (err) {
    console.warn('[admin-api] Unexpected audit log error:', err);
  }
}
