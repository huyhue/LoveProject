import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabaseClient';
import { ScheduleWorkspaceState } from '../types/schedule';
import { parseWorkspaceJson } from './scheduleStorage';

const SCHEDULE_ROW_KEY = 'default-2027';

export type ScheduleSyncStatus = 'synced' | 'pending' | 'syncing' | 'offline' | 'error';

export function isOnlineNow(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export async function pushScheduleToCloud(
  state: ScheduleWorkspaceState,
): Promise<{ ok: boolean; updatedAt: string }> {
  if (!isOnlineNow()) {
    throw new Error('Đang ngoại tuyến (Offline).');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Chưa cấu hình Supabase.');
  }

  const updatedAt = state.lastModifiedAt || new Date().toISOString();
  const payload: ScheduleWorkspaceState = {
    anchor: state.anchor,
    overridesByDate: state.overridesByDate,
    debts: state.debts,
    lastModifiedAt: updatedAt,
    pendingSync: false,
  };

  const client = getSupabaseClient();
  const { error } = await client.from('work_schedules_2027').upsert(
    {
      schedule_key: SCHEDULE_ROW_KEY,
      payload,
      updated_at: updatedAt,
    },
    { onConflict: 'schedule_key' },
  );

  if (error) {
    throw new Error(error.message);
  }

  return { ok: true, updatedAt };
}

export async function pullScheduleFromCloud(): Promise<{
  state: ScheduleWorkspaceState | null;
  updatedAt: string | null;
}> {
  if (!isOnlineNow() || !isSupabaseConfigured()) {
    return { state: null, updatedAt: null };
  }

  const client = getSupabaseClient();
  const { data, error } = await client
    .from('work_schedules_2027')
    .select('payload, updated_at')
    .eq('schedule_key', SCHEDULE_ROW_KEY)
    .maybeSingle();

  if (error || !data?.payload) {
    return { state: null, updatedAt: null };
  }

  const normalized = parseWorkspaceJson(JSON.stringify(data.payload));
  return {
    state: {
      ...normalized,
      lastModifiedAt: normalized.lastModifiedAt || String(data.updated_at || ''),
      pendingSync: false,
    },
    updatedAt: String(data.updated_at || ''),
  };
}
