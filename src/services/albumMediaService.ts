import { AlbumMediaItem, AlbumMediaType, PersonaId } from '../types/app';
import { compressImageFile } from './imageCompressor';
import { requestAlbumUploadUrlDb, SignedAlbumUploadResponse } from './supabaseRepository';

export const MAX_ALBUM_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB (Cloudinary Free 25 GB tier)
export const MAX_ALBUM_IMAGE_INPUT_BYTES = 25 * 1024 * 1024;
export const CLOUDINARY_FREE_QUOTA_BYTES = 25 * 1024 * 1024 * 1024; // 25 GB Cloudinary Free tier

export interface AlbumCloudinaryUsageInfo {
  totalBytes: number;
  imageBytes: number;
  videoBytes: number;
  itemCount: number;
  imageCount: number;
  videoCount: number;
  limitBytes: number;
  percent: number;
  barPercent: number;
}

export function formatStorageSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function getAlbumCloudinaryUsage(
  items: readonly AlbumMediaItem[],
  limitBytes: number = CLOUDINARY_FREE_QUOTA_BYTES,
): AlbumCloudinaryUsageInfo {
  let imageBytes = 0;
  let videoBytes = 0;
  let imageCount = 0;
  let videoCount = 0;

  for (const item of items) {
    const size =
      typeof item.sizeBytes === 'number' && Number.isFinite(item.sizeBytes) && item.sizeBytes > 0
        ? item.sizeBytes
        : 0;
    if (item.mediaType === 'video') {
      videoCount += 1;
      videoBytes += size;
    } else {
      imageCount += 1;
      imageBytes += size;
    }
  }

  const totalBytes = imageBytes + videoBytes;
  const safeLimit = limitBytes > 0 ? limitBytes : CLOUDINARY_FREE_QUOTA_BYTES;
  const rawPercent = (totalBytes / safeLimit) * 100;
  const percent = Math.min(100, Number(rawPercent.toFixed(2)));
  const barPercent = totalBytes > 0 ? Math.max(1, Math.min(100, rawPercent)) : 0;

  return {
    totalBytes,
    imageBytes,
    videoBytes,
    itemCount: items.length,
    imageCount,
    videoCount,
    limitBytes: safeLimit,
    percent,
    barPercent,
  };
}
export const DEFAULT_ALBUM_CATEGORIES = [
  'Kỷ niệm chung',
  'Hẹn hò',
  'Du lịch',
  'Đời thường',
] as const;

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'm4v']);

export type ValidateAlbumFileResult =
  | { ok: true; mediaType: AlbumMediaType; ext: string }
  | { ok: false; error: string };

function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1].replace(/[^a-z0-9]/g, '') : '';
}

export function validateAlbumFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
): ValidateAlbumFileResult {
  const ext = getFileExtension(file.name);
  const mime = (file.type || '').toLowerCase();

  const isVideo = mime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext);
  const isImage = !isVideo && (mime.startsWith('image/') || IMAGE_EXTENSIONS.has(ext));

  if (!isImage && !isVideo) {
    return {
      ok: false,
      error: `Định dạng "${file.name}" chưa hỗ trợ. Vui lòng chọn ảnh (JPG, PNG, WebP) hoặc video ngắn (MP4, MOV, WebM).`,
    };
  }

  if (file.size <= 0) {
    return {
      ok: false,
      error: `Tệp "${file.name}" rỗng hoặc không đọc được.`,
    };
  }

  if (isVideo) {
    if (file.size > MAX_ALBUM_VIDEO_BYTES) {
      return {
        ok: false,
        error: `Video "${file.name}" (${formatFileSizeMb(file.size)}) vượt quá giới hạn 50 MB.`,
      };
    }
    return {
      ok: true,
      mediaType: 'video',
      ext: ext === 'm4v' || !ext ? 'mp4' : ext,
    };
  }

  if (file.size > MAX_ALBUM_IMAGE_INPUT_BYTES) {
    return {
      ok: false,
      error: `Ảnh "${file.name}" vượt quá 25 MB.`,
    };
  }

  return {
    ok: true,
    mediaType: 'image',
    ext: ext || 'jpg',
  };
}

export function formatMediaDuration(seconds?: number): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSizeMb(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64Data = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

/**
 * Derives a fast JPG frame thumbnail URL directly from a Cloudinary video URL.
 */
export function buildCloudinaryVideoThumbUrl(secureUrl: string): string | undefined {
  if (!secureUrl || !secureUrl.includes('/video/upload/')) {
    return undefined;
  }
  const [baseUrl] = secureUrl.split('?');
  return baseUrl
    .replace('/video/upload/', '/video/upload/so_0,w_640,q_auto,f_jpg/')
    .replace(/\.[a-zA-Z0-9]+$/, '.jpg');
}

export async function extractVideoDurationSeconds(file: File): Promise<number | undefined> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return undefined;
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'metadata';

  try {
    return await new Promise<number | undefined>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          resolve(undefined);
        }
      }, 5000);

      video.onloadedmetadata = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const dur =
          Number.isFinite(video.duration) && video.duration > 0
            ? Math.round(video.duration)
            : undefined;
        resolve(dur);
      };
      video.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve(undefined);
      };
      video.src = objectUrl;
    });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

interface CloudinaryUploadResult {
  secure_url: string;
  public_id: string;
  bytes?: number;
  duration?: number;
}

export async function uploadToCloudinarySigned(
  signed: SignedAlbumUploadResponse,
  fileBlob: Blob,
  fileName: string,
  onProgress?: (pct: number) => void,
): Promise<CloudinaryUploadResult> {
  const formData = new FormData();
  formData.append('file', fileBlob, fileName);
  formData.append('api_key', signed.apiKey);
  formData.append('timestamp', String(signed.timestamp));
  formData.append('signature', signed.signature);
  formData.append('folder', signed.folder);
  formData.append('public_id', signed.publicId);

  if (typeof XMLHttpRequest === 'undefined') {
    const res = await fetch(signed.uploadUrl, {
      method: 'POST',
      body: formData,
    });
    const data = (await res.json().catch(() => ({}))) as Partial<CloudinaryUploadResult> & {
      error?: { message?: string };
    };
    if (!res.ok || !data.secure_url || !data.public_id) {
      throw new Error(data.error?.message || `Tải lên Cloudinary thất bại (mã ${res.status}).`);
    }
    onProgress?.(100);
    return {
      secure_url: data.secure_url,
      public_id: data.public_id,
      bytes: data.bytes,
      duration: data.duration,
    };
  }

  return new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as Partial<CloudinaryUploadResult> & {
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.secure_url && parsed.public_id) {
          onProgress?.(100);
          resolve({
            secure_url: parsed.secure_url,
            public_id: parsed.public_id,
            bytes: parsed.bytes,
            duration: parsed.duration,
          });
          return;
        }
        reject(
          new Error(parsed.error?.message || `Lỗi tải lên Cloudinary (mã ${xhr.status}).`),
        );
      } catch {
        reject(new Error(`Lỗi tải lên Cloudinary (mã ${xhr.status}).`));
      }
    };

    xhr.onerror = () => reject(new Error('Kết nối bị gián đoạn khi tải lên Cloudinary.'));
    xhr.onabort = () => reject(new Error('Đã hủy tải tệp lên.'));
    xhr.send(formData);
  });
}

export interface UploadAlbumMediaParams {
  spaceId: string;
  passcodeHash: string;
  file: File;
  albumName: string;
  caption?: string;
  author: PersonaId;
  onProgress?: (pct: number) => void;
}

export async function uploadSingleAlbumMedia({
  spaceId,
  passcodeHash,
  file,
  albumName,
  caption,
  author,
  onProgress,
}: UploadAlbumMediaParams): Promise<AlbumMediaItem> {
  const validation = validateAlbumFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const nowIso = new Date().toISOString();
  const id = `alb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  if (validation.mediaType === 'image') {
    onProgress?.(10);
    const compressedDataUrl = await compressImageFile(file, {
      maxDimension: 1600,
      maxBytes: 480 * 1024,
    });
    const imageBlob = dataUrlToBlob(compressedDataUrl);
    const mimeType = imageBlob.type || 'image/jpeg';
    const ext = mimeType.includes('webp') ? 'webp' : 'jpg';

    onProgress?.(25);
    const signed = await requestAlbumUploadUrlDb(spaceId, passcodeHash, {
      fileExt: ext,
      folder: 'images',
      mediaType: 'image',
      sizeBytes: imageBlob.size,
    });

    const uploaded = await uploadToCloudinarySigned(
      signed,
      imageBlob,
      `${signed.publicId}.${ext}`,
      (pct) => onProgress?.(Math.max(25, Math.round(25 + pct * 0.75))),
    );

    return {
      id,
      albumName: albumName.trim() || 'Kỷ niệm chung',
      mediaType: 'image',
      storagePath: uploaded.public_id,
      publicUrl: uploaded.secure_url,
      caption: caption?.trim() || undefined,
      sizeBytes: uploaded.bytes ?? imageBlob.size,
      author,
      createdAt: nowIso,
    };
  }

  // Video upload flow + automatic Cloudinary frame thumbnail
  onProgress?.(5);
  const localDuration = await extractVideoDurationSeconds(file);

  const signedVideo = await requestAlbumUploadUrlDb(spaceId, passcodeHash, {
    fileExt: validation.ext,
    folder: 'videos',
    mediaType: 'video',
    sizeBytes: file.size,
  });

  const uploaded = await uploadToCloudinarySigned(
    signedVideo,
    file,
    file.name || `${signedVideo.publicId}.${validation.ext}`,
    (pct) => onProgress?.(Math.max(10, Math.round(10 + pct * 0.9))),
  );

  const durationSeconds =
    typeof uploaded.duration === 'number' && uploaded.duration > 0
      ? Math.round(uploaded.duration)
      : localDuration;

  onProgress?.(100);

  return {
    id,
    albumName: albumName.trim() || 'Kỷ niệm chung',
    mediaType: 'video',
    storagePath: uploaded.public_id,
    publicUrl: uploaded.secure_url,
    thumbnailUrl: buildCloudinaryVideoThumbUrl(uploaded.secure_url),
    caption: caption?.trim() || undefined,
    durationSeconds,
    sizeBytes: uploaded.bytes ?? file.size,
    author,
    createdAt: nowIso,
  };
}

export function buildAlbumDownloadFilename(
  item: Pick<
    AlbumMediaItem,
    'id' | 'albumName' | 'mediaType' | 'storagePath' | 'createdAt'
  > & { publicUrl?: string },
): string {
  const pathExtMatch = item.storagePath.match(/\.([a-zA-Z0-9]+)$/);
  const urlExtMatch = item.publicUrl?.split('?')[0]?.match(/\.([a-zA-Z0-9]+)$/);
  const ext =
    pathExtMatch?.[1]?.toLowerCase() ||
    urlExtMatch?.[1]?.toLowerCase() ||
    (item.mediaType === 'video' ? 'mp4' : 'jpg');

  const safeAlbum =
    (item.albumName || 'ky-niem')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'album';

  const datePart = item.createdAt ? item.createdAt.slice(0, 10) : 'media';
  const suffix = item.id.slice(-4);
  return `${safeAlbum}-${datePart}-${suffix}.${ext}`;
}

export async function downloadAlbumMediaFile(url: string, filename: string): Promise<void> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
