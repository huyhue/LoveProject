import { LoveAppState } from '../types/app';
import { ensureTodayRecord } from './rolloverService';
import { createSeedState } from './seedData';

export const STORAGE_KEY = 'ymn_app_state_v1';
export const SAFE_QUOTA_BYTES = 4.5 * 1024 * 1024; // 4.5 MB safe ceiling

export interface StorageSaveResult {
  ok: boolean;
  bytes: number;
  error?: 'QUOTA_EXCEEDED' | 'UNKNOWN';
}

export interface StorageUsageInfo {
  bytes: number;
  mbFormatted: string;
  limitMb: string;
  percent: number;
  isWarning: boolean;
}

export function measureByteSize(text: string): number {
  if (typeof Blob !== 'undefined') {
    return new Blob([text]).size;
  }
  return new TextEncoder().encode(text).length;
}

export function isValidAppState(candidate: unknown): candidate is LoveAppState {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<LoveAppState>;
  return (
    obj.schemaVersion === 1 &&
    Boolean(obj.profile && typeof obj.profile.startDate === 'string') &&
    Array.isArray(obj.careTemplates) &&
    Boolean(obj.dailyLogs && typeof obj.dailyLogs === 'object') &&
    Array.isArray(obj.memories) &&
    Array.isArray(obj.loveJar) &&
    Boolean(obj.music && obj.theme)
  );
}

export function loadAppState(now: Date = new Date()): LoveAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedState(now);
      saveAppState(seeded);
      return seeded;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isValidAppState(parsed)) {
      const seeded = createSeedState(now);
      saveAppState(seeded);
      return seeded;
    }

    const { state: rolled, didRollover } = ensureTodayRecord(parsed, now);
    let normalized = rolled;
    let migratedSeed = false;

    if (rolled.reminders) {
      const hasOldSleepSeed = rolled.reminders.some(
        (r) => r.id === 'rem-sleep-seed' && r.title === 'Nhắn chúc nhau ngủ ngon trước 23h',
      );
      if (hasOldSleepSeed) {
        const seedDefaults = createSeedState(now).reminders ?? [];
        const updated = rolled.reminders.map((r) =>
          r.id === 'rem-sleep-seed'
            ? { ...r, title: 'Nhắn chúc nhau ngủ ngon trước 24h', time: '23:45' }
            : r,
        );
        const morningSeed = seedDefaults.find((r) => r.id === 'rem-morning-seed');
        const hasMorning = updated.some((r) => r.id === 'rem-morning-seed');
        normalized = {
          ...rolled,
          reminders: morningSeed && !hasMorning ? [morningSeed, ...updated] : updated,
        };
        migratedSeed = true;
      }
    }

    if (rolled.wheelOptions === undefined) {
      const defaults = createSeedState(now);
      normalized = {
        ...normalized,
        wheelOptions: defaults.wheelOptions,
      };
      migratedSeed = true;
    }

    // Merge legacy separate memoryPins & seed locations into unified memories
    const seedLocs = new Map(
      createSeedState(now)
        .memories.filter((m) => m.lat !== undefined && m.lng !== undefined)
        .map((m) => [m.id, { placeName: m.placeName, lat: m.lat, lng: m.lng }]),
    );
    let memoriesChanged = false;
    let nextMemories = normalized.memories.map((m) => {
      const seedLoc = seedLocs.get(m.id);
      if (seedLoc && (m.lat === undefined || m.lng === undefined)) {
        memoriesChanged = true;
        return { ...m, ...seedLoc };
      }
      return m;
    });

    if (rolled.memoryPins && rolled.memoryPins.length > 0) {
      const existingTitles = new Set(nextMemories.map((m) => `${m.title}|${m.date}`));
      const extraFromPins = rolled.memoryPins
        .filter(
          (p) =>
            p.id !== 'pin-dalat' &&
            p.id !== 'pin-cafe' &&
            !existingTitles.has(`${p.title}|${p.date}`),
        )
        .map((p) => ({
          id: p.id,
          title: p.title,
          date: p.date,
          story: p.note || p.placeName,
          tag: 'date' as const,
          author: p.author,
          imageBase64: p.photos[0],
          extraImageBase64: p.photos[1],
          placeName: p.placeName,
          lat: p.lat,
          lng: p.lng,
          createdAt: p.createdAt,
        }));
      if (extraFromPins.length > 0) {
        nextMemories = [...extraFromPins, ...nextMemories];
      }
      memoriesChanged = true;
    }

    if (memoriesChanged || rolled.memoryPins !== undefined) {
      normalized = {
        ...normalized,
        memories: nextMemories,
        memoryPins: undefined,
      };
      migratedSeed = true;
    }

    if (didRollover || migratedSeed) {
      saveAppState(normalized);
    }
    return normalized;
  } catch {
    return createSeedState(now);
  }
}

export function saveAppState(state: LoveAppState): StorageSaveResult {
  try {
    const serialized = JSON.stringify(state);
    const bytes = measureByteSize(serialized);
    localStorage.setItem(STORAGE_KEY, serialized);
    return { ok: true, bytes };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014);
    return {
      ok: false,
      bytes: 0,
      error: isQuota ? 'QUOTA_EXCEEDED' : 'UNKNOWN',
    };
  }
}

export function getStorageUsage(state?: LoveAppState): StorageUsageInfo {
  let bytes = 0;
  try {
    const raw = state ? JSON.stringify(state) : localStorage.getItem(STORAGE_KEY) ?? '';
    bytes = measureByteSize(raw);
  } catch {
    bytes = 0;
  }
  const mb = bytes / (1024 * 1024);
  const limitMbNum = SAFE_QUOTA_BYTES / (1024 * 1024);
  const percent = Math.min(100, Math.round((bytes / SAFE_QUOTA_BYTES) * 100));
  return {
    bytes,
    mbFormatted: mb.toFixed(2),
    limitMb: limitMbNum.toFixed(1),
    percent,
    isWarning: percent >= 80,
  };
}

export function exportBackupJson(state: LoveAppState): string {
  return JSON.stringify(state, null, 2);
}

export function parseBackupJson(jsonText: string): LoveAppState {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isValidAppState(parsed)) {
    throw new Error('File sao lưu không đúng định dạng dữ liệu của Yêu Mỗi Ngày.');
  }
  return parsed;
}
