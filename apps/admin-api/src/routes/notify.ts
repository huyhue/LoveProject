import { getAdminEnv } from '../config/env';
import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';
import { requireSuperAdmin } from '../middleware/requireAdmin';
import { recordAdminAuditLog } from '../services/auditService';

export async function handleTestNotification(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const body = (ctx.body ?? {}) as {
    spaceId?: string;
    channel?: 'email' | 'telegram' | 'push';
  };
  const spaceId = body.spaceId?.trim();
  const channel = body.channel;
  if (!spaceId || (channel !== 'email' && channel !== 'telegram' && channel !== 'push')) {
    throw new HttpError(400, 'Thiếu spaceId hoặc channel hợp lệ (email | telegram | push).');
  }

  const admin = getSupabaseAdminClient();
  const [{ data: space, error: spErr }, { data: secret, error: secErr }] = await Promise.all([
    admin.from('couple_spaces').select('id, partner_a_name, partner_b_name, theme_config').eq('id', spaceId).single(),
    admin.from('space_secrets').select('passcode_hash').eq('space_id', spaceId).single(),
  ]);

  if (spErr || !space || secErr || !secret?.passcode_hash) {
    throw new HttpError(404, 'Không tìm thấy không gian hoặc khóa bảo mật.');
  }

  const env = getAdminEnv();
  const themeCfg = (space.theme_config ?? {}) as {
    emailNotifications?: { emails?: { gia_huy?: string; thanh_yen?: string } };
    telegramNotifications?: { chatIds?: string[] };
  };

  let endpoint = '';
  let fnPayload: Record<string, unknown> = {};

  if (channel === 'push') {
    endpoint = `${env.supabaseUrl}/functions/v1/send-push`;
    fnPayload = {
      spaceId,
      title: '🔔 Kiểm tra Web Push từ Admin',
      body: 'Kết nối Web Push hoạt động bình thường!',
      url: '/',
      tag: `admin-test-${Date.now()}`,
    };
  } else if (channel === 'telegram') {
    const chatIds = themeCfg.telegramNotifications?.chatIds ?? [];
    if (chatIds.length === 0) {
      throw new HttpError(400, 'Không gian này chưa cấu hình Telegram Chat ID.');
    }
    endpoint = `${env.supabaseUrl}/functions/v1/send-telegram`;
    fnPayload = {
      action: 'send',
      spaceId,
      eventType: 'test',
      chatIds,
      text: `🛠️ <b>Kiểm tra Telegram từ Admin</b>\nKhông gian: ${space.partner_a_name} &amp; ${space.partner_b_name}`,
    };
  } else {
    const emails = [
      themeCfg.emailNotifications?.emails?.gia_huy,
      themeCfg.emailNotifications?.emails?.thanh_yen,
    ]
      .map((e) => (e ?? '').trim().toLowerCase())
      .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e));
    if (emails.length === 0) {
      throw new HttpError(400, 'Không gian này chưa cấu hình Email nhận thông báo.');
    }
    endpoint = `${env.supabaseUrl}/functions/v1/send-email`;
    fnPayload = {
      spaceId,
      eventType: 'test',
      recipients: emails.map((email) => ({ email })),
      subject: `🛠️ Kiểm tra Email từ Admin · ${space.partner_a_name} & ${space.partner_b_name}`,
      htmlContent: `<p>Hệ thống Admin vừa gửi email kiểm tra cho không gian <strong>${space.partner_a_name} &amp; ${space.partner_b_name}</strong>.</p>`,
      textContent: 'Hệ thống Admin vừa gửi email kiểm tra thành công.',
    };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-passcode-hash': secret.passcode_hash,
    },
    body: JSON.stringify(fnPayload),
  });
  const result = (await res.json().catch(() => ({}))) as { error?: string };

  if (!res.ok) {
    throw new HttpError(res.status >= 400 ? res.status : 502, result.error || 'Gửi thử thất bại.');
  }

  await recordAdminAuditLog({
    adminUser,
    action: 'TEST_NOTIFICATION',
    targetSpaceId: spaceId,
    targetResource: `notify:${channel}`,
    details: result as Record<string, unknown>,
  });

  sendJson(ctx.res, 200, { ok: true, channel, result });
}

export async function handleTriggerCron(ctx: RouteContext): Promise<void> {
  const adminUser = requireSuperAdmin(ctx);
  const admin = getSupabaseAdminClient();
  const { data: secrets, error } = await admin
    .from('space_secrets')
    .select('space_id, cron_secret')
    .not('cron_secret', 'is', null)
    .limit(1);

  const cronSecret = secrets?.[0]?.cron_secret?.trim() ?? '';
  if (error || !cronSecret) {
    throw new HttpError(500, 'Không tìm thấy cron_secret trong space_secrets.');
  }

  const env = getAdminEnv();
  const res = await fetch(`${env.supabaseUrl}/functions/v1/process-reminders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-cron-secret': cronSecret,
    },
    body: JSON.stringify({ triggeredBy: 'admin-api' }),
  });
  const result = (await res.json().catch(() => ({}))) as { error?: string };

  if (!res.ok) {
    throw new HttpError(res.status >= 400 ? res.status : 502, result.error || 'Chạy Cron thất bại.');
  }

  await recordAdminAuditLog({
    adminUser,
    action: 'TRIGGER_CRON',
    targetResource: 'edge:process-reminders',
    details: result as Record<string, unknown>,
  });

  sendJson(ctx.res, 200, { ok: true, result });
}
