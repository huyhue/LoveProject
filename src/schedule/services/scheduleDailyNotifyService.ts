import {
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../../services/supabaseClient';
import { isOnlineNow } from './scheduleSyncService';

export interface DailyScheduleNotifyResult {
  ok: boolean;
  date: string;
  summary: string;
  telegramSent: number;
  emailSent: number;
  pushSent?: number;
}

export async function triggerDailyScheduleNotify(
  targetDate?: string,
): Promise<DailyScheduleNotifyResult> {
  if (!isOnlineNow()) {
    throw new Error('Đang ngoại tuyến (Offline). Cần kết nối mạng để gửi thông báo.');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Chưa cấu hình Supabase.');
  }

  const response = await fetch(`${SUPABASE_URL}/functions/v1/daily-schedule-notify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      scheduleKey: 'default-2027',
      ...(targetDate ? { targetDate } : {}),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<DailyScheduleNotifyResult> & {
    error?: string;
  };

  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Không thể gửi thông báo (${response.status}).`);
  }

  return {
    ok: true,
    date: data.date ?? '',
    summary: data.summary ?? '',
    telegramSent: data.telegramSent ?? 0,
    emailSent: data.emailSent ?? 0,
    pushSent: data.pushSent ?? 0,
  };
}
