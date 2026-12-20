import { createHash } from 'node:crypto';
import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';
import { requireSuperAdmin } from '../middleware/requireAdmin';
import { recordAdminAuditLog } from '../services/auditService';

export async function handleListSpaces(ctx: RouteContext): Promise<void> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('couple_spaces')
    .select('id, slug, partner_a_name, partner_b_name, start_date, is_default_passcode, updated_at')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new HttpError(500, error.message);
  }

  sendJson(ctx.res, 200, { ok: true, spaces: data ?? [] });
}

export async function handleGetSpaceDetail(ctx: RouteContext): Promise<void> {
  const spaceId = ctx.params.id;
  if (!spaceId) throw new HttpError(400, 'Thiếu space id.');

  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('couple_spaces')
    .select('id, slug, partner_a_name, partner_b_name, start_date, is_default_passcode, theme_config, music_config, updated_at')
    .eq('id', spaceId)
    .single();

  if (error || !data) {
    throw new HttpError(404, 'Không tìm thấy không gian cặp đôi.');
  }

  sendJson(ctx.res, 200, { ok: true, space: data });
}

export async function handleUpdateSpace(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const spaceId = ctx.params.id;
  if (!spaceId) throw new HttpError(400, 'Thiếu space id.');

  const body = (ctx.body ?? {}) as {
    partner_a_name?: string;
    partner_b_name?: string;
    start_date?: string;
    theme_config?: Record<string, unknown>;
    music_config?: Record<string, unknown>;
  };

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.partner_a_name === 'string' && body.partner_a_name.trim()) {
    patch.partner_a_name = body.partner_a_name.trim();
  }
  if (typeof body.partner_b_name === 'string' && body.partner_b_name.trim()) {
    patch.partner_b_name = body.partner_b_name.trim();
  }
  if (typeof body.start_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.start_date.trim())) {
    patch.start_date = body.start_date.trim();
  }
  if (body.theme_config && typeof body.theme_config === 'object' && !Array.isArray(body.theme_config)) {
    patch.theme_config = body.theme_config;
  }
  if (body.music_config && typeof body.music_config === 'object' && !Array.isArray(body.music_config)) {
    patch.music_config = body.music_config;
  }

  if (Object.keys(patch).length === 1) {
    throw new HttpError(400, 'Không có trường hợp lệ để cập nhật.');
  }

  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('couple_spaces')
    .update(patch)
    .eq('id', spaceId)
    .select('id, slug, partner_a_name, partner_b_name, start_date, is_default_passcode, updated_at')
    .single();

  if (error || !data) {
    throw new HttpError(500, error?.message || 'Cập nhật không gian thất bại.');
  }

  await recordAdminAuditLog({
    adminUser,
    action: 'UPDATE_SPACE',
    targetSpaceId: spaceId,
    targetResource: `couple_spaces:${spaceId}`,
    details: { updatedFields: Object.keys(patch).filter((k) => k !== 'updated_at') },
  });

  sendJson(ctx.res, 200, { ok: true, space: data });
}

export async function handleResetSpacePasscode(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const spaceId = ctx.params.id;
  if (!spaceId) throw new HttpError(400, 'Thiếu space id.');

  const body = (ctx.body ?? {}) as { newPasscode?: string; markAsDefault?: boolean };
  const newPasscode = (body.newPasscode ?? '').trim();
  if (!/^\d{4,6}$/.test(newPasscode)) {
    throw new HttpError(400, 'Mã PIN mới phải gồm 4 đến 6 chữ số.');
  }

  const passcodeHash = createHash('sha256').update(newPasscode).digest('hex');
  const admin = getSupabaseAdminClient();

  const { error: secErr } = await admin
    .from('space_secrets')
    .update({ passcode_hash: passcodeHash })
    .eq('space_id', spaceId);
  if (secErr) {
    throw new HttpError(500, secErr.message);
  }

  const isDefaultPasscode = Boolean(body.markAsDefault ?? newPasscode === '0122');
  const { error: spaceErr } = await admin
    .from('couple_spaces')
    .update({
      is_default_passcode: isDefaultPasscode,
      updated_at: new Date().toISOString(),
    })
    .eq('id', spaceId);
  if (spaceErr) {
    throw new HttpError(500, spaceErr.message);
  }

  await recordAdminAuditLog({
    adminUser,
    action: 'RESET_PASSCODE',
    targetSpaceId: spaceId,
    targetResource: `space_secrets:${spaceId}`,
    details: { isDefaultPasscode },
  });

  sendJson(ctx.res, 200, { ok: true, isDefaultPasscode });
}
