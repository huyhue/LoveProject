import { parseShortVideoUrl } from './shortFeedService';
import { extractYouTubeId } from './youtubeParser';

export const SHARE_TARGET_CACHE_NAME = 'ymn-share-target-v1';
export const SHARE_META_CACHE_URL = '/__shared_meta__';

export type SharedLinkKind = 'tiktok_short' | 'youtube_short' | 'youtube_video' | 'web_link';

export interface IncomingSharePayload {
  title: string;
  text: string;
  url: string;
  extractedUrl: string | null;
  linkKind: SharedLinkKind | null;
  files: File[];
}

interface StoredShareMeta {
  title?: string;
  text?: string;
  url?: string;
  fileKeys?: string[];
}

export function extractUrlFromShareText(urlInput?: string | null, textInput?: string | null): string | null {
  const candidates = [urlInput ?? '', textInput ?? ''];
  const urlRegex = /https?:\/\/[^\s<>"')\]}]+/i;

  for (const candidate of candidates) {
    const match = urlRegex.exec(candidate.trim());
    if (match?.[0]) {
      return match[0].replace(/[.,!?;:]+$/, '');
    }
  }
  return null;
}

export function classifySharedLink(rawUrl: string): SharedLinkKind {
  const shortParsed = parseShortVideoUrl(rawUrl);
  if (shortParsed?.provider === 'tiktok') {
    return 'tiktok_short';
  }

  try {
    const parsed = new URL(rawUrl);
    if (parsed.pathname.toLowerCase().includes('/shorts/')) {
      return 'youtube_short';
    }
  } catch {
    // Fallback below
  }

  if (extractYouTubeId(rawUrl)) {
    return 'youtube_video';
  }
  return 'web_link';
}

export function buildIncomingSharePayload(params: {
  title?: string | null;
  text?: string | null;
  url?: string | null;
  files?: File[];
}): IncomingSharePayload | null {
  const title = (params.title ?? '').trim();
  const text = (params.text ?? '').trim();
  const url = (params.url ?? '').trim();
  const files = Array.isArray(params.files) ? params.files : [];
  const extractedUrl = extractUrlFromShareText(url, text);

  if (!title && !text && !extractedUrl && files.length === 0) {
    return null;
  }

  return {
    title,
    text,
    url,
    extractedUrl,
    linkKind: extractedUrl ? classifySharedLink(extractedUrl) : null,
    files,
  };
}

export function buildShareFromSearchParams(search: string): IncomingSharePayload | null {
  const params = new URLSearchParams(search);
  if (!params.has('share-target') && !params.has('url') && !params.has('text') && !params.has('title')) {
    return null;
  }
  return buildIncomingSharePayload({
    title: params.get('title'),
    text: params.get('text'),
    url: params.get('url'),
  });
}

export async function consumePendingShareFromCache(): Promise<IncomingSharePayload | null> {
  if (typeof caches === 'undefined') return null;

  try {
    const cache = await caches.open(SHARE_TARGET_CACHE_NAME);
    const metaResponse = await cache.match(SHARE_META_CACHE_URL);
    if (!metaResponse) return null;

    const meta = (await metaResponse.json().catch(() => ({}))) as StoredShareMeta;
    const files: File[] = [];

    for (const key of meta.fileKeys ?? []) {
      const fileRes = await cache.match(key);
      if (!fileRes) continue;
      const blob = await fileRes.blob();
      const rawHeaderName = fileRes.headers.get('X-File-Name') ?? 'shared-media';
      let decodedName = 'shared-media';
      try {
        decodedName = decodeURIComponent(rawHeaderName);
      } catch {
        decodedName = rawHeaderName;
      }
      files.push(new File([blob], decodedName, { type: blob.type || 'image/jpeg' }));
      await cache.delete(key);
    }

    await cache.delete(SHARE_META_CACHE_URL);
    return buildIncomingSharePayload({
      title: meta.title,
      text: meta.text,
      url: meta.url,
      files,
    });
  } catch {
    return null;
  }
}

export type NavigatorWithBadge = Omit<Navigator, 'setAppBadge' | 'clearAppBadge'> & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export async function syncAppBadge(unreadCount: number): Promise<boolean> {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithBadge;
  const safeCount = Math.max(0, Math.floor(unreadCount));

  try {
    if (safeCount > 0 && typeof nav.setAppBadge === 'function') {
      await nav.setAppBadge(safeCount);
      return true;
    }
    if (safeCount === 0 && typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge();
      return true;
    }
  } catch {
    // Best-effort browser/OS app badging; ignore unsupported runtime contexts
  }
  return false;
}
