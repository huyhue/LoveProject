import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPasscode, sha256Sync, verifyPasscode } from '../cryptoService';
import {
  AUTH_SESSION_TTL_MS,
  clearAuthSession,
  readValidAuthSession,
  writeAuthSession,
} from '../../context/AuthGateContext';
import {
  buildMomentPushPayload,
  buildMusicPushPayload,
  buildPushSnippet,
  urlBase64ToUint8Array,
} from '../pushNotificationService';
import {
  buildReminderPushPayload,
  describeReminderSchedule,
  isReminderDueAt,
  resolveInitialTargetDate,
} from '../reminderService';
import { buildGoogleMapsDirectionsUrl, formatCoordinates } from '../mapService';
import {
  buildAlbumDownloadFilename,
  buildCloudinaryVideoThumbUrl,
  formatFileSizeMb,
  formatMediaDuration,
  MAX_ALBUM_VIDEO_BYTES,
  validateAlbumFile,
} from '../albumMediaService';
import { computeWheelTargetRotation, describeWheelSliceArc } from '../wheelService';
import {
  computeExpectedWatchPosition,
  extractYouTubeTimestampSeconds,
  formatWatchTimestamp,
  shouldSeekToTarget,
} from '../watchPartyService';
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

  it('converts VAPID base64url public key and builds clean push snippets', () => {
    const bytes = urlBase64ToUint8Array(
      'BPJrbyT1m746iJbN34cmQOUEC7ySqatVXkGd7qBH6AUmMddJhqKbwPi6LxW7bNDNIJQNSt1rEJIfUX4R8LI4agQ',
    );
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(0x04);

    expect(buildPushSnippet('  Hôm nay\n  nhớ ăn tối   nhé  ')).toBe('Hôm nay nhớ ăn tối nhé');
    expect(buildPushSnippet('a'.repeat(100), 20)).toBe(`${'a'.repeat(17)}...`);

    expect(buildMusicPushPayload('Gia Huy', 'Hơn Cả Yêu – Đức Phúc')).toEqual({
      title: 'Gia Huy đang nghe nhạc',
      body: 'Đang phát: Hơn Cả Yêu – Đức Phúc',
      tag: 'music-playing',
    });

    expect(buildMomentPushPayload('Thanh Yên', 'Đà Lạt chiều mưa', 'Cùng uống trà ấm', true)).toEqual({
      title: 'Thanh Yên vừa đăng khoảnh khắc mới',
      body: '[Ảnh mới] Đà Lạt chiều mưa — Cùng uống trà ấm',
      tag: 'memory-added',
    });
  });

  it('evaluates scheduled reminders exact-time firing and daily repeat toggle', () => {
    const now = new Date(2026, 10, 30, 22, 30, 0); // 2026-11-30 22:30
    expect(resolveInitialTargetDate('22:45', now)).toBe('2026-11-30');
    expect(resolveInitialTargetDate('08:00', now)).toBe('2026-12-01');

    const repeatingReminder = {
      id: 'rem-1',
      title: 'Uống nước ấm',
      time: '22:30',
      repeatDaily: true,
      targetDate: '2026-11-29',
      enabled: true,
      timezoneOffsetMinutes: 420,
      createdBy: 'gia_huy' as const,
      createdAt: now.toISOString(),
    };
    expect(isReminderDueAt(repeatingReminder, now)).toBe(true);
    expect(
      isReminderDueAt({ ...repeatingReminder, lastTriggeredDate: '2026-11-30' }, now),
    ).toBe(false);
    expect(describeReminderSchedule(repeatingReminder, now)).toBe('Hôm nay · 22:30');

    const oneTimeOtherDay = {
      ...repeatingReminder,
      repeatDaily: false,
      targetDate: '2026-12-01',
    };
    expect(isReminderDueAt(oneTimeOtherDay, now)).toBe(false);
    expect(describeReminderSchedule(oneTimeOtherDay, now)).toBe('Ngày mai · 22:30');
    expect(buildReminderPushPayload(repeatingReminder, '2026-11-30')).toEqual({
      title: 'Nhắc nhở lúc 22:30',
      body: 'Uống nước ấm',
      tag: 'reminder-rem-1-2026-11-30',
    });
  });

  it('persists unlock session for 7 days and expires after 1 week', () => {
    localStorage.clear();
    const baseMs = 1_700_000_000_000;
    expect(AUTH_SESSION_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);

    writeAuthSession({
      unlocked: true,
      passcodeHash: 'abc123',
      persona: 'thanh_yen',
      expiresAt: baseMs + AUTH_SESSION_TTL_MS,
    });

    // Valid right before 7 days
    expect(readValidAuthSession(baseMs + AUTH_SESSION_TTL_MS - 1_000)).toEqual({
      unlocked: true,
      passcodeHash: 'abc123',
      persona: 'thanh_yen',
      expiresAt: baseMs + AUTH_SESSION_TTL_MS,
    });

    // Expired right at 7 days
    expect(readValidAuthSession(baseMs + AUTH_SESSION_TTL_MS)).toBeNull();
    clearAuthSession();
  });

  it('computes SVG decision wheel rotations and map helper links cleanly', () => {
    // 4 slices -> slice 0 center is at 45 deg, so to align with 0 deg pointer target mod is 315
    const rot = computeWheelTargetRotation(0, 0, 4, 5);
    expect(rot).toBe(5 * 360 + 315);
    expect(describeWheelSliceArc(160, 160, 152, 0, 90)).toContain('A 152 152 0 0 0');

    expect(buildGoogleMapsDirectionsUrl(11.8322, 108.5324)).toBe(
      'https://www.google.com/maps/search/?api=1&query=11.832200,108.532400',
    );
    expect(formatCoordinates(10.776912, 106.700945)).toBe('10.7769, 106.7009');
  });

  it('validates album image/video files and formats duration and file sizes cleanly', () => {
    expect(
      validateAlbumFile({ name: 'beach.jpg', type: 'image/jpeg', size: 512_000 }),
    ).toEqual({ ok: true, mediaType: 'image', ext: 'jpg' });

    expect(
      validateAlbumFile({ name: 'clip.mp4', type: 'video/mp4', size: 12 * 1024 * 1024 }),
    ).toEqual({ ok: true, mediaType: 'video', ext: 'mp4' });

    const tooLargeVideo = validateAlbumFile({
      name: 'long-vlog.mov',
      type: 'video/quicktime',
      size: MAX_ALBUM_VIDEO_BYTES + 1,
    });
    expect(tooLargeVideo.ok).toBe(false);

    const unsupported = validateAlbumFile({
      name: 'doc.pdf',
      type: 'application/pdf',
      size: 1024,
    });
    expect(unsupported.ok).toBe(false);

    expect(formatMediaDuration(75)).toBe('1:15');
    expect(formatMediaDuration(0)).toBe('');
    expect(formatFileSizeMb(512 * 1024)).toBe('512 KB');
    expect(formatFileSizeMb(2.5 * 1024 * 1024)).toBe('2.5 MB');

    expect(
      buildAlbumDownloadFilename({
        id: 'alb-1234',
        albumName: 'Đà Lạt 2026',
        mediaType: 'video',
        storagePath: 'love-space/space/videos/123456',
        publicUrl: 'https://res.cloudinary.com/eorsidad/video/upload/v1/love-space/space/videos/123456.mp4',
        createdAt: '2026-12-04T15:00:00Z',
      }),
    ).toBe('da-lat-2026-2026-12-04-1234.mp4');

    expect(
      buildCloudinaryVideoThumbUrl(
        'https://res.cloudinary.com/eorsidad/video/upload/v123/love-space/sp/videos/clip.mp4',
      ),
    ).toBe(
      'https://res.cloudinary.com/eorsidad/video/upload/so_0,w_640,q_auto,f_jpg/v123/love-space/sp/videos/clip.jpg',
    );
  });

  it('computes synchronized watch-party playback timestamps, drift thresholds, and URL start times', () => {
    const baseTimeMs = 1_700_000_000_000;
    expect(
      computeExpectedWatchPosition(
        { isPlaying: true, baseTimeSeconds: 120, updatedAtMs: baseTimeMs },
        baseTimeMs + 15_500,
      ),
    ).toBeCloseTo(135.5, 2);

    expect(
      computeExpectedWatchPosition(
        { isPlaying: false, baseTimeSeconds: 120, updatedAtMs: baseTimeMs },
        baseTimeMs + 15_500,
      ),
    ).toBe(120);

    expect(shouldSeekToTarget(100, 101.2)).toBe(false);
    expect(shouldSeekToTarget(100, 103.0)).toBe(true);

    expect(formatWatchTimestamp(95)).toBe('1:35');
    expect(formatWatchTimestamp(3665)).toBe('1:01:05');
    expect(extractYouTubeTimestampSeconds('https://www.youtube.com/watch?v=abc12345678&t=90')).toBe(90);
    expect(extractYouTubeTimestampSeconds('https://youtu.be/abc12345678?t=1h2m5s')).toBe(3725);
  });
});
