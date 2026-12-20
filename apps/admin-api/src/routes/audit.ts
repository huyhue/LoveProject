import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';

export async function handleListAuditLogs(ctx: RouteContext): Promise<void> {
  const page = Math.max(1, Number(ctx.query.get('page') ?? '1') || 1);
  const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') ?? '30') || 30));
  const actionFilter = ctx.query.get('action')?.trim() || '';
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const admin = getSupabaseAdminClient();
  let query = admin
    .from('admin_audit_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (actionFilter) {
    query = query.eq('action', actionFilter);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new HttpError(500, error.message);
  }

  sendJson(ctx.res, 200, {
    ok: true,
    page,
    limit,
    total: count ?? 0,
    logs: data ?? [],
  });
}
