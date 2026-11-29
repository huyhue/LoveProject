import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPasscode, sha256Sync, verifyPasscode } from '../cryptoService';
import {
  calculateDaysTogether,
  calculateDurationBreakdown,
  getLocalDateKey,
  getTimeOfDayGreeting,
  getUpcomingMilestones,
} from '../dateCalculator';
import { ensureTodayRecord } from '../rolloverService';
import { createSeedState } from '../seedData';
import {
  exportBackupJson,
  getStorageUsage,
  loadAppState,
  parseBackupJson,
  saveAppState,
  STORAGE_KEY,
} from '../storageService';
import { extractYouTubeId } from '../youtubeParser';

describe('dateCalculator', () => {
  it('calculates inclusive daysTogether across leap years and timezones cleanly', () => {
    const start = '2025-11-29';
    expect(calculateDaysTogether(start, new Date(2025, 10, 29, 23, 59))).toBe(1);
    expect(calculateDaysTogether(start, new Date(2025, 10, 30, 0, 1))).toBe(2);
    expect(calculateDaysTogether(start, new Date(2026, 10, 29, 12, 0))).toBe(366);
  });

  it('calculates exact calendar year/month/day breakdown including Feb month lengths', () => {
    expect(calculateDurationBreakdown('2025-01-31', new Date(2025, 2, 1))).toEqual({
      years: 0,
      months: 1,
      days: 1,
    });
    expect(calculateDurationBreakdown('2025-11-29', new Date(2026, 10, 29))).toEqual({
      years: 1,
      months: 0,
      days: 0,
    });
  });

  it('maps 4 time-of-day slots accurately', () => {
    expect(getTimeOfDayGreeting(new Date(2026, 10, 29, 8, 0)).slot).toBe('morning');
    expect(getTimeOfDayGreeting(new Date(2026, 10, 29, 12, 30)).slot).toBe('noon');
    expect(getTimeOfDayGreeting(new Date(2026, 10, 29, 16, 0)).slot).toBe('afternoon');
    expect(getTimeOfDayGreeting(new Date(2026, 10, 29, 22, 15)).slot).toBe('night');
    expect(getTimeOfDayGreeting(new Date(2026, 10, 29, 2, 0)).slot).toBe('night');
  });

  it('computes and sorts upcoming fixed, anniversary, and yearly-repeating custom milestones', () => {
    const now = new Date(2026, 10, 29); // 2026-11-29
    const upcoming = getUpcomingMilestones(
      '2025-11-30',
      [
        {
          id: 'bday',
          title: 'Sinh nhật Thanh Yên',
          date: '2003-12-05',
          yearlyRepeat: true,
        },
      ],
      now,
      4,
    );
    expect(upcoming.length).toBeGreaterThanOrEqual(2);
    expect(upcoming[0].daysRemaining).toBeLessThanOrEqual(upcoming[1].daysRemaining);
    expect(upcoming.some((m) => m.title === 'Sinh nhật Thanh Yên' && m.daysRemaining === 6)).toBe(true);
    expect(upcoming.some((m) => m.title === '365 ngày yêu' && m.daysRemaining === 0)).toBe(true);
  });
});

describe('rolloverService', () => {
  it('creates a new unchecked today record from enabled templates while preserving past history', () => {
    const day1 = new Date(2026, 10, 28, 22, 0);
    const seed = createSeedState(day1);
    const day1Key = getLocalDateKey(day1);
    seed.dailyLogs[day1Key].checklist[0].completedBy = ['gia_huy', 'thanh_yen'];

    const day2 = new Date(2026, 10, 29, 0, 5);
    const { state: rolled, didRollover, todayKey } = ensureTodayRecord(seed, day2);

    expect(didRollover).toBe(true);
    expect(todayKey).toBe('2026-11-29');
    expect(rolled.dailyLogs[day1Key].checklist[0].completedBy).toEqual(['gia_huy', 'thanh_yen']);
    expect(rolled.dailyLogs[todayKey].checklist.length).toBe(
      seed.careTemplates.filter((t) => t.enabled).length,
    );
    expect(rolled.dailyLogs[todayKey].checklist.every((c) => c.completedBy.length === 0)).toBe(true);
  });

  it('does not rollover twice on the same day', () => {
    const now = new Date(2026, 10, 29, 10, 0);
    const seed = createSeedState(now);
    const { didRollover } = ensureTodayRecord(seed, now);
    expect(didRollover).toBe(false);
  });
});

describe('extractYouTubeId', () => {
  it('parses watch, short, shorts, embed, live, and raw 11-char IDs', () => {
    expect(extractYouTubeId('https://www.youtube.com/watch?v=jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://youtu.be/5qap5aO4i9A?t=12')).toBe('5qap5aO4i9A');
    expect(extractYouTubeId('https://youtube.com/shorts/Dx5qFachd3A')).toBe('Dx5qFachd3A');
    expect(extractYouTubeId('https://www.youtube.com/embed/4oStw0r33so')).toBe('4oStw0r33so');
    expect(extractYouTubeId('jfKfPfyJRdk')).toBe('jfKfPfyJRdk');
    expect(extractYouTubeId('https://example.com/not-youtube')).toBeNull();
    expect(extractYouTubeId('')).toBeNull();
  });
});

describe('storageService & cryptoService', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds initial state on clean browser and measures usage safely', () => {
    const state = loadAppState(new Date(2026, 10, 29));
    expect(state.profile.partnerAName).toBe('Gia Huy');
    expect(state.profile.partnerBName).toBe('Thanh Yên');
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    const usage = getStorageUsage(state);
    expect(usage.bytes).toBeGreaterThan(0);
    expect(usage.percent).toBeLessThan(80);
  });

  it('handles QuotaExceededError gracefully without throwing', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    const seed = createSeedState();
    const res = saveAppState(seed);
    expect(res.ok).toBe(false);
    expect(res.error).toBe('QUOTA_EXCEEDED');
    spy.mockRestore();
  });

  it('exports and imports valid backup JSON and rejects invalid payloads', () => {
    const seed = createSeedState();
    const json = exportBackupJson(seed);
    const parsed = parseBackupJson(json);
    expect(parsed.profile.partnerAName).toBe('Gia Huy');

    expect(() => parseBackupJson('{"schemaVersion":999}')).toThrow();
  });

  it('hashes and verifies passcodes consistently across SubtleCrypto and sync fallback', async () => {
    const syncHash = sha256Sync('0122');
    const asyncHash = await hashPasscode('0122');
    expect(asyncHash).toBe(syncHash);
    expect(await verifyPasscode('0122', asyncHash)).toBe(true);
    expect(await verifyPasscode('9999', asyncHash)).toBe(false);
  });
});
