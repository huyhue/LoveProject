import { getAdminEnv } from '../config/env';
import { HttpError } from '../lib/httpRouter';
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from '../lib/supabaseAdmin';

function escapeTelegramHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendAdminAiTelegram(params: {
  title: string;
  bodyText: string;
  chatId?: string;
  spaceId?: string;
}): Promise<{ ok: boolean; chatId: string; result?: unknown }> {
  if (!isSupabaseAdminConfigured()) {
    throw new HttpError(503, 'Chưa cấu hình SUPABASE_SERVICE_ROLE_KEY cho Admin API.');
  }

  const env = getAdminEnv();
  const targetChatId = (params.chatId || env.adminTelegramChatId || '8723839660').trim();
  if (!targetChatId) {
    throw new HttpError(400, 'Thiếu Telegram Chat ID.');
  }

  const admin = getSupabaseAdminClient();
  let query = admin.from('space_secrets').select('space_id, passcode_hash').limit(1);
  if (params.spaceId) {
    query = admin
      .from('space_secrets')
      .select('space_id, passcode_hash')
      .eq('space_id', params.spaceId)
      .limit(1);
  }

  const { data: secrets, error } = await query;
  const secret = secrets?.[0];
  if (error || !secret?.passcode_hash || !secret?.space_id) {
    throw new HttpError(404, 'Không tìm thấy khóa bảo mật không gian để gửi Telegram.');
  }

  const safeTitle = escapeTelegramHtml(params.title.trim());
  const safeBody = escapeTelegramHtml(params.bodyText.trim()).slice(0, 3400);
  const text = `🤖 <b>${safeTitle}</b>\n\n${safeBody}`;

  const endpoint = `${env.supabaseUrl}/functions/v1/send-telegram`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-passcode-hash': secret.passcode_hash,
    },
    body: JSON.stringify({
      action: 'send',
      spaceId: secret.space_id,
      eventType: 'admin_ai',
      chatIds: [targetChatId],
      text,
    }),
  });

  const result = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new HttpError(
      res.status >= 400 ? res.status : 502,
      result.error || `Gửi Telegram thất bại (${res.status}).`,
    );
  }

  return { ok: true, chatId: targetChatId, result };
}

export async function notifyAdminAiTelegramSafe(params: {
  title: string;
  bodyText: string;
  spaceId?: string;
}): Promise<void> {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
    return;
  }
  try {
    await sendAdminAiTelegram(params);
  } catch (err) {
    console.warn('[admin-api] Telegram AI notification skipped:', err instanceof Error ? err.message : err);
  }
}
