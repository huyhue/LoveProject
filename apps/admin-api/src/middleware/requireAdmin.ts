import { AdminUserContext, HttpError, RouteContext } from '../lib/httpRouter';
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from '../lib/supabaseAdmin';

export async function requireAdmin(ctx: RouteContext): Promise<void> {
  if (!isSupabaseAdminConfigured()) {
    throw new HttpError(503, 'Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY cho Admin API.');
  }

  const authHeader = ctx.req.headers.authorization?.trim() ?? '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!token) {
    throw new HttpError(401, 'Thiếu token xác thực Admin (Bearer JWT).');
  }

  const admin = getSupabaseAdminClient();
  const { data: userData, error: authErr } = await admin.auth.getUser(token);
  if (authErr || !userData?.user) {
    throw new HttpError(401, 'Phiên đăng nhập Admin không hợp lệ hoặc đã hết hạn.');
  }

  const { data: adminRow, error: roleErr } = await admin
    .from('admin_users')
    .select('user_id, email, role, is_active')
    .eq('user_id', userData.user.id)
    .single();

  if (roleErr || !adminRow || !adminRow.is_active) {
    throw new HttpError(403, 'Tài khoản này chưa được cấp quyền truy cập Admin.');
  }

  ctx.adminUser = {
    userId: adminRow.user_id,
    email: adminRow.email,
    role: adminRow.role === 'operator' ? 'operator' : 'super_admin',
  };
}

export function requireSuperAdmin(ctx: RouteContext): AdminUserContext {
  if (!ctx.adminUser) {
    throw new HttpError(401, 'Chưa xác thực Admin.');
  }
  if (ctx.adminUser.role !== 'super_admin') {
    throw new HttpError(403, 'Chỉ Super Admin mới có quyền thực hiện thao tác này.');
  }
  return ctx.adminUser;
}
