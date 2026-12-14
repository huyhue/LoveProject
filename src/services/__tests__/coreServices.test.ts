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
  CLOUDINARY_FREE_QUOTA_BYTES,
  formatFileSizeMb,
  formatMediaDuration,
  formatStorageSize,
  getAlbumCloudinaryUsage,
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
  getChatBubbleTheme,
  getChatWallpaper,
  resolveChatDisplayName,
  resolveRpsOutcome,
} from '../chatGameService';
import {
  buildVietQrUrl,
  computeSplitBillShare,
  formatVnd,
  normalizeMomoLink,
  summarizeMomoCards,
} from '../momoService';
import {
  countUnreadChatMessages,
  encodeChatCardContent,
  extractSuggestedReminderFromText,
  getChatMessagePreview,
  mergeChatMessage,
  parseChatCardContent,
  parseGeminiPrompt,
  toggleChatReaction,
} from '../chatService';
import {
  MOOD_ATMOSPHERE_MAP,
  resolveCoupleAtmosphere,
} from '../moodAtmosphereService';
import {
  createDatePlanChecklist,
  describeDatePlanCountdown,
  findNextUpcomingDatePlan,
} from '../datePlannerService';
import {
  buildCoupleQuizGeminiPrompt,
  buildFallbackCoupleQuizQuestions,
  evaluateCoupleQuizResult,
  parseCoupleQuizGeminiResponse,
} from '../coupleQuizService';
import {
  buildDeepTalkGeminiPrompt,
  buildDeepTalkReminderPushPayload,
  canSeePartnerDeepTalkAnswer,
  cleanDeepTalkQuestionOutput,
  isDeepTalkReminderDueAt,
  mergeDeepTalkEntry,
  normalizeDeepTalkReminderConfig,
  pickCuratedDeepTalkQuestion,
} from '../deepTalkService';
import {
  buildMonthlyRecapFallbackSummary,
  buildMonthlyRecapGeminiPrompt,
  computeMonthlyRecap,
  listAvailableRecapMonths,
} from '../recapService';
import {
  buildShortVideoEmbedUrl,
  parseShortVideoUrl,
  pickAdjacentShortClip,
} from '../shortFeedService';
import {
  calculateCountdownBreakdown,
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

    const futureYearReminder = {
      ...repeatingReminder,
      repeatDaily: false,
      targetDate: '2027-01-15',
    };
    expect(describeReminderSchedule(futureYearReminder, now)).toBe('15/01/2027 · 22:30');
    expect(isReminderDueAt(futureYearReminder, new Date(2027, 0, 15, 22, 30, 0))).toBe(true);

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

    const albumStats = getAlbumCloudinaryUsage([
      {
        id: 'a1',
        albumName: 'Hẹn hò',
        mediaType: 'image',
        storagePath: 'p/1',
        publicUrl: 'https://example.com/1.jpg',
        sizeBytes: 512 * 1024,
        author: 'gia_huy',
        createdAt: '2026-12-06T00:00:00Z',
      },
      {
        id: 'a2',
        albumName: 'Du lịch',
        mediaType: 'video',
        storagePath: 'p/2',
        publicUrl: 'https://example.com/2.mp4',
        sizeBytes: 10 * 1024 * 1024,
        author: 'thanh_yen',
        createdAt: '2026-12-06T00:00:00Z',
      },
    ]);
    expect(albumStats.imageCount).toBe(1);
    expect(albumStats.videoCount).toBe(1);
    expect(albumStats.imageBytes).toBe(512 * 1024);
    expect(albumStats.videoBytes).toBe(10 * 1024 * 1024);
    expect(albumStats.limitBytes).toBe(CLOUDINARY_FREE_QUOTA_BYTES);
    expect(formatStorageSize(albumStats.totalBytes)).toBe('10.50 MB');
    expect(formatStorageSize(CLOUDINARY_FREE_QUOTA_BYTES)).toBe('25.0 GB');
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

  it('manages chat reactions, unread counts, and message merging without duplicates', () => {
    const r1 = toggleChatReaction(undefined, 'gia_huy', '❤️');
    expect(r1).toEqual({ gia_huy: '❤️' });
    const r2 = toggleChatReaction(r1, 'gia_huy', '❤️');
    expect(r2).toEqual({});
    const r3 = toggleChatReaction(r1, 'thanh_yen', '🥰');
    expect(r3).toEqual({ gia_huy: '❤️', thanh_yen: '🥰' });

    const messages = [
      {
        id: 'm1',
        sender: 'thanh_yen' as const,
        messageType: 'text' as const,
        content: 'Ngủ ngon nha',
        createdAt: '2026-12-06T10:00:00.000Z',
      },
      {
        id: 'm2',
        sender: 'gia_huy' as const,
        messageType: 'text' as const,
        content: 'Anh nhớ em',
        createdAt: '2026-12-06T10:01:00.000Z',
      },
    ];
    expect(countUnreadChatMessages(messages, 'gia_huy')).toBe(1);
    expect(countUnreadChatMessages(messages, 'thanh_yen')).toBe(1);

    const updated = mergeChatMessage(messages, {
      ...messages[0],
      content: 'Ngủ ngon nha ❤️',
    });
    expect(updated).toHaveLength(2);
    expect(updated[0].content).toBe('Ngủ ngon nha ❤️');
  });

  it('parses TikTok and YouTube Shorts URLs and navigates adjacent feed clips', () => {
    expect(
      parseShortVideoUrl('https://www.tiktok.com/@love/video/7106594312292453675'),
    ).toEqual({
      provider: 'tiktok',
      videoId: '7106594312292453675',
      needsRemoteResolve: false,
      normalizedUrl: 'https://www.tiktok.com/@love/video/7106594312292453675',
    });

    expect(parseShortVideoUrl('https://vt.tiktok.com/ZSjShort12/')).toEqual({
      provider: 'tiktok',
      needsRemoteResolve: true,
      normalizedUrl: 'https://vt.tiktok.com/ZSjShort12/',
    });

    expect(parseShortVideoUrl('https://youtube.com/shorts/dQw4w9WgXcQ')).toEqual({
      provider: 'youtube_short',
      videoId: 'dQw4w9WgXcQ',
      needsRemoteResolve: false,
      normalizedUrl: 'https://youtube.com/shorts/dQw4w9WgXcQ',
    });

    expect(parseShortVideoUrl('https://example.com/random')).toBeNull();

    expect(
      buildShortVideoEmbedUrl({ provider: 'tiktok', videoId: '7106594312292453675' }),
    ).toBe('https://www.tiktok.com/embed/v2/7106594312292453675?lang=vi-VN');

    const clips = [
      {
        id: 'c1',
        provider: 'tiktok' as const,
        videoId: '1',
        url: 'u1',
        title: 'Clip 1',
        addedBy: 'gia_huy' as const,
        createdAt: '2026-12-06T10:00:00Z',
      },
      {
        id: 'c2',
        provider: 'youtube_short' as const,
        videoId: 'dQw4w9WgXcQ',
        url: 'u2',
        title: 'Clip 2',
        addedBy: 'thanh_yen' as const,
        createdAt: '2026-12-06T10:01:00Z',
      },
    ];
    expect(pickAdjacentShortClip(clips, 'c1', 'next')?.id).toBe('c2');
    expect(pickAdjacentShortClip(clips, 'c2', 'next')?.id).toBe('c1');
    expect(pickAdjacentShortClip(clips, 'c1', 'prev')?.id).toBe('c2');
  });

  it('encodes/parses couple chat interactive cards and extracts reminder suggestions from text', () => {
    const encoded = encodeChatCardContent({
      kind: 'watch_party',
      title: 'Rủ nhau xem phim cùng nhé!',
      subtitle: 'Mở rạp YouTube đồng bộ 2 máy',
    });
    expect(parseChatCardContent(encoded)).toEqual({
      kind: 'watch_party',
      title: 'Rủ nhau xem phim cùng nhé!',
      subtitle: 'Mở rạp YouTube đồng bộ 2 máy',
      slipCategory: undefined,
      slipId: undefined,
    });
    expect(parseChatCardContent('Tin nhắn bình thường')).toBeNull();
    expect(getChatMessagePreview({ content: encoded })).toBe('🎬 Rủ nhau xem phim cùng nhé!');

    const baseNow = new Date(2026, 11, 6, 14, 0, 0);
    const eveningDraft = extractSuggestedReminderFromText('Tối 9h30 nhớ uống thuốc nha', baseNow);
    expect(eveningDraft.time).toBe('21:30');
    expect(eveningDraft.targetDate).toBe('2026-12-06');

    const tomorrowDraft = extractSuggestedReminderFromText('Ngày mai 7:15 gọi anh dậy', baseNow);
    expect(tomorrowDraft.time).toBe('07:15');
    expect(tomorrowDraft.targetDate).toBe('2026-12-07');
  });

  it('normalizes MoMo links, computes 50/50 split bills, builds dynamic VietQR URLs, and summarizes transfers', () => {
    expect(normalizeMomoLink('me.momo.vn/giahuy')).toBe('https://me.momo.vn/giahuy');
    expect(normalizeMomoLink('https://me.momo.vn/thanhyen')).toBe('https://me.momo.vn/thanhyen');
    expect(normalizeMomoLink('javascript:alert(1)')).toBe('');

    expect(computeSplitBillShare(420_000)).toBe(210_000);
    expect(formatVnd(210_000)).toBe('210.000đ');

    const qr = buildVietQrUrl(
      { bankBin: '970422', bankAccount: '0123456789', bankAccountName: 'GIA HUY' },
      210_000,
      'An lau',
    );
    expect(qr).toContain('https://img.vietqr.io/image/970422-0123456789-compact2.png');
    expect(qr).toContain('amount=210000');
    expect(qr).toContain('addInfo=An+lau');

    const summary = summarizeMomoCards([
      {
        mode: 'split_bill',
        amount: 210_000,
        totalBillAmount: 420_000,
        recipient: 'gia_huy',
        note: 'Ăn lẩu',
        status: 'received',
      },
      {
        mode: 'lixi',
        amount: 100_000,
        recipient: 'thanh_yen',
        note: 'Lì xì',
        status: 'pending',
      },
    ]);
    expect(summary.totalCount).toBe(2);
    expect(summary.receivedAmount).toBe(210_000);
    expect(summary.pendingOrSentAmount).toBe(100_000);
    expect(summary.receivedByPersona.gia_huy).toBe(210_000);
  });

  it('resolves RPS mini-game winners and chat nicknames/themes cleanly', () => {
    expect(resolveRpsOutcome({ gia_huy: 'rock' })).toEqual({ state: 'waiting' });
    expect(resolveRpsOutcome({ gia_huy: 'paper', thanh_yen: 'paper' })).toEqual({ state: 'draw' });
    expect(resolveRpsOutcome({ gia_huy: 'rock', thanh_yen: 'scissors' })).toEqual({
      state: 'winner',
      winner: 'gia_huy',
    });
    expect(resolveRpsOutcome({ gia_huy: 'scissors', thanh_yen: 'rock' })).toEqual({
      state: 'winner',
      winner: 'thanh_yen',
    });

    expect(
      resolveChatDisplayName('thanh_yen', 'Thanh Yên', { nicknames: { thanh_yen: 'Em bé' } }),
    ).toBe('Em bé');
    expect(resolveChatDisplayName('gia_huy', 'Gia Huy', { nicknames: { gia_huy: '  ' } })).toBe(
      'Gia Huy',
    );
    expect(getChatBubbleTheme('lavender').mineBubbleClass).toContain('bg-violet-400');
    expect(getChatWallpaper('starry').label).toBe('Đêm sao tím');

    expect(parseGeminiPrompt('@gemini tối nay ăn gì?')).toBe('tối nay ăn gì?');
    expect(parseGeminiPrompt('@@gemini thời tiết hôm nay?')).toBe('thời tiết hôm nay?');
    expect(parseGeminiPrompt('/GEMINI   viết thơ tình')).toBe('viết thơ tình');
    expect(parseGeminiPrompt('Tin nhắn bình thường')).toBeNull();
  });

  it('resolves couple mood atmosphere colors and particle effects cleanly', () => {
    const empty = resolveCoupleAtmosphere({});
    expect(empty.dominantMood).toBeNull();
    expect(empty.preset).toBeNull();

    const mineOnly = resolveCoupleAtmosphere({ myMood: 'miss_you' });
    expect(mineOnly.dominantMood).toBe('miss_you');
    expect(mineOnly.source).toBe('mine');
    expect(mineOnly.preset?.particleEffect).toBe('petals');
    expect(mineOnly.preset?.gradientTintClass).toContain('rose');

    const both = resolveCoupleAtmosphere({ myMood: 'happy', partnerMood: 'hug' });
    expect(both.dominantMood).toBe('hug');
    expect(both.source).toBe('both');
    expect(both.preset?.particleEffect).toBe(MOOD_ATMOSPHERE_MAP.hug.particleEffect);
  });

  it('computes monthly recap stats for messages, album media, MoMo split bills, and Gemini prompt', () => {
    const state = createSeedState();
    const momoCardContent = encodeChatCardContent({
      kind: 'momo',
      title: 'Chia bill 50/50',
      subtitle: 'Ăn lẩu tối',
      momo: {
        mode: 'split_bill',
        amount: 220_000,
        totalBillAmount: 440_000,
        recipient: 'thanh_yen',
        note: 'Ăn lẩu tối',
        status: 'received',
      },
    });
    const aiCardContent = encodeChatCardContent({
      kind: 'ai_gemini',
      title: 'Gemini AI · test',
      subtitle: 'Trả lời test',
      ai: { prompt: 'test', reply: 'Trả lời test' },
    });

    state.chatMessages = [
      {
        id: 'm1',
        sender: 'gia_huy',
        messageType: 'text',
        content: 'Nhớ em',
        createdAt: '2026-12-05T10:00:00',
      },
      {
        id: 'm2',
        sender: 'thanh_yen',
        messageType: 'text',
        content: momoCardContent,
        createdAt: '2026-12-06T19:00:00',
      },
      {
        id: 'm3',
        sender: 'gia_huy',
        messageType: 'text',
        content: aiCardContent,
        createdAt: '2026-12-06T19:05:00',
      },
      {
        id: 'm-old',
        sender: 'gia_huy',
        messageType: 'text',
        content: 'Tháng trước',
        createdAt: '2026-11-20T09:00:00',
      },
    ];

    state.albumMedia = [
      {
        id: 'a1',
        albumName: 'Chung',
        mediaType: 'image',
        storagePath: 'p1',
        publicUrl: 'https://example.com/1.jpg',
        author: 'gia_huy',
        createdAt: '2026-12-04T08:00:00',
      },
      {
        id: 'a2',
        albumName: 'Chung',
        mediaType: 'video',
        storagePath: 'v1',
        publicUrl: 'https://example.com/2.mp4',
        author: 'thanh_yen',
        createdAt: '2026-12-08T20:00:00',
      },
    ];

    const stats = computeMonthlyRecap(state, '2026-12', new Date(2026, 11, 10));
    expect(stats.monthLabel).toBe('Tháng 12/2026');
    expect(stats.totalMessages).toBe(2); // m1 + m2 (excludes AI card & Nov message)
    expect(stats.messagesByPersona).toEqual({ gia_huy: 1, thanh_yen: 1 });
    expect(stats.newAlbumPhotos).toBe(1);
    expect(stats.newAlbumVideos).toBe(1);
    expect(stats.momoCount).toBe(1);
    expect(stats.momoSplitAmount).toBe(440_000);
    expect(stats.momoReceivedAmount).toBe(220_000);

    const prompt = buildMonthlyRecapGeminiPrompt(stats, {
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
    });
    expect(prompt).toContain('Tháng 12/2026');
    expect(prompt).toContain('2 tin');
    expect(prompt).toContain('440.000đ');

    const fallback = buildMonthlyRecapFallbackSummary(stats, {
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
    });
    expect(fallback).toContain('Tháng 12/2026');
    expect(fallback).toContain('2 tin nhắn');

    const months = listAvailableRecapMonths(state, new Date(2026, 11, 10));
    expect(months).toContain('2026-12');
    expect(months).toContain('2026-11');
  });

  it('manages Daily Deep Talk question cleaning, merging, and surprise reveal lock', () => {
    const q1 = pickCuratedDeepTalkQuestion('2026-12-10');
    const q2 = pickCuratedDeepTalkQuestion('2026-12-10');
    expect(q1.length).toBeGreaterThan(10);
    expect(q1).toBe(q2);

    const prompt = buildDeepTalkGeminiPrompt({
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
      dateKey: '2026-12-10',
      recentQuestions: [q1],
    });
    expect(prompt).toContain('Daily Deep Talk');
    expect(prompt).toContain(q1);

    expect(cleanDeepTalkQuestionOutput('Câu hỏi hôm nay: "Em thích đi đâu nhất?"')).toBe(
      'Em thích đi đâu nhất?',
    );

    const withPartnerOnly = mergeDeepTalkEntry(undefined, {
      date: '2026-12-10',
      question: 'Câu hỏi Gemini?',
      source: 'gemini',
      answers: {
        thanh_yen: { text: 'Đi Đà Lạt nha', answeredAt: '2026-12-10T10:00:00Z' },
      },
      updatedAt: '2026-12-10T10:00:00Z',
    });
    expect(canSeePartnerDeepTalkAnswer(withPartnerOnly, 'gia_huy')).toBe(false);

    const withBoth = mergeDeepTalkEntry(withPartnerOnly, {
      date: '2026-12-10',
      question: 'Câu khác?',
      source: 'curated',
      answers: {
        gia_huy: { text: 'Anh cũng thích Đà Lạt', answeredAt: '2026-12-10T10:05:00Z' },
      },
      updatedAt: '2026-12-10T10:05:00Z',
    });
    expect(withBoth.question).toBe('Câu hỏi Gemini?');
    expect(canSeePartnerDeepTalkAnswer(withBoth, 'gia_huy')).toBe(true);
    expect(withBoth.answers.thanh_yen?.text).toBe('Đi Đà Lạt nha');
  });

  it('schedules nightly Deep Talk reminder only when enabled, due, and unanswered', () => {
    const eveningDue = new Date(2026, 11, 14, 20, 30);
    const cfg = normalizeDeepTalkReminderConfig({
      enabled: true,
      time: '20:30',
      onlyIfUnanswered: true,
    });

    expect(
      isDeepTalkReminderDueAt({
        config: cfg,
        deepTalkByDate: {},
        now: eveningDue,
      }),
    ).toBe(true);

    expect(
      isDeepTalkReminderDueAt({
        config: cfg,
        deepTalkByDate: {
          '2026-12-14': {
            date: '2026-12-14',
            question: 'Tối nay vui không?',
            source: 'gemini',
            answers: {
              gia_huy: { text: 'Vui lắm!', answeredAt: '2026-12-14T19:00:00Z' },
            },
            updatedAt: '2026-12-14T19:00:00Z',
          },
        },
        now: eveningDue,
      }),
    ).toBe(false);

    expect(
      isDeepTalkReminderDueAt({
        config: { ...cfg, onlyIfUnanswered: false },
        deepTalkByDate: {
          '2026-12-14': {
            date: '2026-12-14',
            question: 'Tối nay vui không?',
            source: 'gemini',
            answers: {
              gia_huy: { text: 'Vui lắm!', answeredAt: '2026-12-14T19:00:00Z' },
            },
            updatedAt: '2026-12-14T19:00:00Z',
          },
        },
        now: eveningDue,
      }),
    ).toBe(true);

    expect(
      isDeepTalkReminderDueAt({
        config: { ...cfg, lastSentDate: '2026-12-14' },
        deepTalkByDate: {},
        now: eveningDue,
      }),
    ).toBe(false);

    const push = buildDeepTalkReminderPushPayload(
      {
        date: '2026-12-14',
        question: 'Tối nay muốn ôm một cái không?',
        source: 'gemini',
        answers: {},
        updatedAt: '2026-12-14T10:00:00Z',
      },
      '2026-12-14',
      '20:30',
    );
    expect(push.title).toContain('20:30');
    expect(push.body).toContain('Tối nay muốn ôm một cái không?');
  });

  it('generates, parses, and scores Couple Quiz (Đoán ý nhau) cards cleanly', () => {
    const prompt = buildCoupleQuizGeminiPrompt({
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
      topic: 'funny',
    });
    expect(prompt).toContain('Couple Quiz');
    expect(prompt).toContain('Hỏi xoáy vui');

    const rawAiJson =
      '```json\n' +
      JSON.stringify([
        { question: 'Ai hay dỗi hơn?', options: ['Gia Huy', 'Thanh Yên', 'Cả hai'] },
        { question: 'Món khoái khẩu?', options: ['Lẩu', 'Nướng', 'Sushi'] },
        { question: 'Phim thích xem?', options: ['Hài', 'Tình cảm', 'Hành động'] },
      ]) +
      '\n```';
    const parsed = parseCoupleQuizGeminiResponse(rawAiJson);
    expect(parsed).toHaveLength(3);
    expect(parseCoupleQuizGeminiResponse('not valid json')).toBeNull();

    const fallback = buildFallbackCoupleQuizQuestions({
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
      topic: 'habits',
    });
    expect(fallback).toHaveLength(5);

    const waiting = evaluateCoupleQuizResult({
      questions: parsed!,
      answers: { gia_huy: [0, 1, 2] },
    });
    expect(waiting.state).toBe('waiting');

    const scored = evaluateCoupleQuizResult({
      questions: parsed!,
      answers: {
        gia_huy: [0, 1, 2],
        thanh_yen: [0, 1, 0],
      },
    });
    expect(scored.state).toBe('completed');
    expect(scored.matchCount).toBe(2);
    expect(scored.compatibilityPercent).toBe(67);
    expect(scored.details[0].matched).toBe(true);
    expect(scored.details[2].matched).toBe(false);
  });

  it('picks next upcoming date plan, deduplicates packing checklist, and formats countdown', () => {
    const checklist = createDatePlanChecklist(['Sạc dự phòng', 'sạc dự phòng', 'Áo khoác']);
    expect(checklist.map((i) => i.label)).toEqual(['Sạc dự phòng', 'Áo khoác']);

    const now = new Date(2026, 11, 14, 18, 0);
    const next = findNextUpcomingDatePlan(
      [
        {
          id: 'done-1',
          title: 'Đi ăn cũ',
          date: '2026-12-10',
          time: '19:00',
          checklist: [],
          status: 'completed',
          createdBy: 'gia_huy',
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'later',
          title: 'Đi Đà Lạt',
          date: '2026-12-20',
          time: '08:00',
          checklist: [],
          status: 'upcoming',
          createdBy: 'gia_huy',
          createdAt: '',
          updatedAt: '',
        },
        {
          id: 'soon',
          title: 'Xem phim tối nay',
          date: '2026-12-14',
          time: '19:30',
          checklist: [],
          status: 'upcoming',
          createdBy: 'thanh_yen',
          createdAt: '',
          updatedAt: '',
        },
      ],
      now,
    );

    expect(next?.id).toBe('soon');
    const soonCountdown = describeDatePlanCountdown(next!, now);
    expect(soonCountdown.isSoon).toBe(true);
    expect(soonCountdown.label).toContain('Hôm nay · Còn 1g30p');

    const laterCountdown = describeDatePlanCountdown({ date: '2026-12-20', time: '08:00' }, now);
    expect(laterCountdown.isSoon).toBe(false);
    expect(laterCountdown.label).toContain('Còn 6 ngày');
  });

  it('computes exact calendar digital clock countdown (Y/M/D/H/M/S) until milestone', () => {
    const tomorrow = calculateCountdownBreakdown(
      '2026-12-15',
      new Date(2026, 11, 14, 23, 0, 50),
    );
    expect(tomorrow).toEqual({
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 59,
      seconds: 10,
      isToday: false,
    });

    const anniv = calculateCountdownBreakdown(
      '2027-05-18',
      new Date(2026, 11, 14, 23, 0, 50),
    );
    expect(anniv).toEqual({
      years: 0,
      months: 5,
      days: 3,
      hours: 0,
      minutes: 59,
      seconds: 10,
      isToday: false,
    });

    const sameDay = calculateCountdownBreakdown('2026-12-14', new Date(2026, 11, 14, 9, 0, 0));
    expect(sameDay.isToday).toBe(true);
  });
});
