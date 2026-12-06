import { SharedShortClip, ShortVideoProvider } from '../types/app';
import { extractYouTubeId } from './youtubeParser';

export interface ParsedShortVideoUrl {
  provider: ShortVideoProvider;
  videoId?: string;
  needsRemoteResolve: boolean;
  normalizedUrl: string;
}

export const SHORT_CLIP_REACTIONS = [
  '😂 Cười xỉu',
  '😍 Quá đáng yêu',
  '🎬 Clip hay ghê',
  '🔥 Đỉnh quá',
  '💕 Nhớ bạn',
] as const;

/**
 * Parses either a YouTube Shorts / watch URL or a TikTok full/short URL.
 */
export function parseShortVideoUrl(input: string): ParsedShortVideoUrl | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const ytId = extractYouTubeId(trimmed);
  if (ytId) {
    return {
      provider: 'youtube_short',
      videoId: ytId,
      needsRemoteResolve: false,
      normalizedUrl: trimmed.startsWith('http') ? trimmed : `https://youtube.com/shorts/${ytId}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) {
    return null;
  }

  const normalizedUrl = parsed.toString();
  const idMatch = parsed.pathname.match(/\/(?:video|embed\/v2)\/(\d{10,25})/);
  if (idMatch?.[1]) {
    return {
      provider: 'tiktok',
      videoId: idMatch[1],
      needsRemoteResolve: false,
      normalizedUrl,
    };
  }

  return {
    provider: 'tiktok',
    needsRemoteResolve: true,
    normalizedUrl,
  };
}

/**
 * Builds an embeddable player URL for either TikTok embed v2 or YouTube Shorts loop playback.
 */
export function buildShortVideoEmbedUrl(
  clip: Pick<SharedShortClip, 'provider' | 'videoId'>,
): string {
  if (clip.provider === 'tiktok') {
    return `https://www.tiktok.com/embed/v2/${clip.videoId}?lang=vi-VN`;
  }
  return `https://www.youtube.com/embed/${clip.videoId}?autoplay=1&loop=1&playlist=${clip.videoId}&playsinline=1&rel=0`;
}

/**
 * Resolves the next/previous clip ID cleanly with wrap-around navigation.
 */
export function pickAdjacentShortClip(
  clips: SharedShortClip[],
  currentClipId: string | undefined,
  direction: 'next' | 'prev',
): SharedShortClip | null {
  if (clips.length === 0) return null;
  const idx = clips.findIndex((c) => c.id === currentClipId);
  if (idx < 0) return clips[0];
  if (direction === 'next') {
    return clips[(idx + 1) % clips.length];
  }
  return clips[(idx - 1 + clips.length) % clips.length];
}
