import { WatchPartyState } from '../types/app';

export const WATCH_PARTY_DRIFT_THRESHOLD_SECONDS = 1.8;

/**
 * Stable per-tab session identifier so broadcast/Postgres echoes from this same
 * browser tab are ignored instead of causing seek loops.
 */
export const CLIENT_WATCH_SESSION_ID =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `wp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Computes the expected playback position (in seconds) at `nowMs` given a
 * synced WatchPartyState snapshot.
 */
export function computeExpectedWatchPosition(
  watchParty: Pick<WatchPartyState, 'isPlaying' | 'baseTimeSeconds' | 'updatedAtMs'>,
  nowMs: number = Date.now(),
): number {
  const base = Math.max(0, Number.isFinite(watchParty.baseTimeSeconds) ? watchParty.baseTimeSeconds : 0);
  if (!watchParty.isPlaying) {
    return base;
  }
  const elapsedSeconds = Math.max(0, (nowMs - watchParty.updatedAtMs) / 1000);
  return base + elapsedSeconds;
}

/**
 * Checks whether local playback drifted far enough from the shared clock to
 * warrant seeking, preventing micro-stutters from minor network jitter.
 */
export function shouldSeekToTarget(
  localSeconds: number,
  targetSeconds: number,
  thresholdSeconds: number = WATCH_PARTY_DRIFT_THRESHOLD_SECONDS,
): boolean {
  if (!Number.isFinite(localSeconds) || !Number.isFinite(targetSeconds)) return false;
  return Math.abs(localSeconds - targetSeconds) > thresholdSeconds;
}

/**
 * Formats seconds as `mm:ss` (or `h:mm:ss` when >= 1 hour).
 */
export function formatWatchTimestamp(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return '0:00';
  }
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Parses an optional YouTube start timestamp (`?t=90`, `?t=1m30s`, `&start=45`)
 * from a pasted YouTube URL.
 */
export function extractYouTubeTimestampSeconds(input: string): number {
  const trimmed = input.trim();
  if (!trimmed) return 0;

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const raw = url.searchParams.get('t') ?? url.searchParams.get('start');
    if (!raw) return 0;

    if (/^\d+$/.test(raw)) {
      return Math.max(0, Number(raw));
    }

    const match = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!match) return 0;
    const hours = Number(match[1] ?? 0);
    const minutes = Number(match[2] ?? 0);
    const seconds = Number(match[3] ?? 0);
    return Math.max(0, hours * 3600 + minutes * 60 + seconds);
  } catch {
    return 0;
  }
}
