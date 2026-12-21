import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';
import { requireSuperAdmin } from '../middleware/requireAdmin';
import { recordAdminAuditLog } from '../services/auditService';
import { destroyCloudinaryAssetAdmin } from '../services/cloudinaryAdmin';

const ALLOWED_RESOURCES = new Set([
  'memories',
  'memory_pins',
  'album_media',
  'love_chat_messages',
  'love_reminders',
  'love_wheel_options',
  'love_jar_slips',
]);

function assertAllowedResource(resource: string | undefined): string {
  if (!resource || !ALLOWED_RESOURCES.has(resource)) {
    throw new HttpError(400, 'Loại nội dung không được hỗ trợ.');
  }
  return resource;
}

export async function handleListContent(ctx: RouteContext): Promise<void> {
  const resource = assertAllowedResource(ctx.params.resource);
  const spaceId = ctx.query.get('spaceId')?.trim() || '';
  const page = Math.max(1, Number(ctx.query.get('page') ?? '1') || 1);
  const limit = Math.min(100, Math.max(1, Number(ctx.query.get('limit') ?? '25') || 25));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const admin = getSupabaseAdminClient();
  let query = admin
    .from(resource)
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (spaceId) {
    query = query.eq('space_id', spaceId);
  }

  const { data, count, error } = await query;
  if (error) {
    throw new HttpError(500, error.message);
  }

  sendJson(ctx.res, 200, {
    ok: true,
    resource,
    page,
    limit,
    total: count ?? 0,
    items: data ?? [],
  });
}

export async function handleDeleteContentItem(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const resource = assertAllowedResource(ctx.params.resource);
  const id = ctx.params.id?.trim();
  if (!id) throw new HttpError(400, 'Thiếu id bản ghi cần xóa.');

  const admin = getSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from(resource)
    .select('*')
    .eq('id', id)
    .single();

  if (fetchErr || !existing) {
    throw new HttpError(404, 'Không tìm thấy bản ghi cần xóa.');
  }

  let cloudinaryDestroy: { ok: boolean; skipped?: boolean; error?: string } | undefined;
  if (resource === 'album_media') {
    const publicId = String((existing as { storage_path?: string }).storage_path ?? '');
    const mediaType = (existing as { media_type?: string }).media_type === 'video' ? 'video' : 'image';
    if (publicId) {
      cloudinaryDestroy = await destroyCloudinaryAssetAdmin(publicId, mediaType);
    }
  }

  const { error: delErr } = await admin.from(resource).delete().eq('id', id);
  if (delErr) {
    throw new HttpError(500, delErr.message);
  }

  await recordAdminAuditLog({
    adminUser,
    action: resource === 'album_media' ? 'DELETE_MEDIA' : 'DELETE_CONTENT',
    targetSpaceId: (existing as { space_id?: string }).space_id ?? null,
    targetResource: `${resource}:${id}`,
    details: {
      ...(cloudinaryDestroy ? { cloudinaryDestroy } : {}),
    },
  });

  sendJson(ctx.res, 200, {
    ok: true,
    deletedId: id,
    ...(cloudinaryDestroy ? { cloudinaryDestroy } : {}),
  });
}

export async function handleBulkDeleteContent(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const resource = assertAllowedResource(ctx.params.resource);
  const body = (ctx.body ?? {}) as { ids?: unknown };
  const rawIds = Array.isArray(body.ids) ? body.ids : [];
  const ids = Array.from(
    new Set(rawIds.map((item) => String(item ?? '').trim()).filter(Boolean)),
  ).slice(0, 50);

  if (ids.length === 0) {
    throw new HttpError(400, 'Danh sách ids cần xóa không được trống.');
  }

  const admin = getSupabaseAdminClient();
  const { data: existingRows, error: fetchErr } = await admin
    .from(resource)
    .select('*')
    .in('id', ids);

  if (fetchErr) {
    throw new HttpError(500, fetchErr.message);
  }

  const rows = existingRows ?? [];
  if (resource === 'album_media') {
    await Promise.all(
      rows.map(async (row) => {
        const publicId = String((row as { storage_path?: string }).storage_path ?? '');
        const mediaType =
          (row as { media_type?: string }).media_type === 'video' ? 'video' : 'image';
        if (publicId) {
          await destroyCloudinaryAssetAdmin(publicId, mediaType);
        }
      }),
    );
  }

  const { error: delErr } = await admin.from(resource).delete().in('id', ids);
  if (delErr) {
    throw new HttpError(500, delErr.message);
  }

  await recordAdminAuditLog({
    adminUser,
    action: resource === 'album_media' ? 'BULK_DELETE_MEDIA' : 'BULK_DELETE_CONTENT',
    targetResource: `${resource}:bulk(${ids.length})`,
    details: { ids, deletedCount: rows.length },
  });

  sendJson(ctx.res, 200, {
    ok: true,
    deletedCount: rows.length,
    deletedIds: ids,
  });
}
