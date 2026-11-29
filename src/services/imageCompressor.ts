export interface CompressOptions {
  maxDimension?: number;
  maxBytes?: number;
}

function estimateBase64Bytes(dataUrl: string): number {
  const base64Part = dataUrl.split(',')[1] ?? '';
  return Math.ceil((base64Part.length * 3) / 4);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không đọc được dữ liệu ảnh.'));
      }
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể giải mã hình ảnh.'));
    img.src = src;
  });
}

/**
 * Resizes and compresses an uploaded image into a compact Base64 WebP/JPEG data URL
 * so multiple memory photos fit safely within the ~5MB localStorage quota.
 */
export async function compressImageFile(
  file: File,
  options: CompressOptions = {},
): Promise<string> {
  const maxDimension = options.maxDimension ?? 800;
  const maxBytes = options.maxBytes ?? 180 * 1024;

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ Canvas nén ảnh.');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const tryEncode = (mime: string, quality: number): string => {
    const encoded = canvas.toDataURL(mime, quality);
    // Some browsers silently fall back to PNG if WebP encoding isn't supported
    if (mime === 'image/webp' && !encoded.startsWith('data:image/webp')) {
      return canvas.toDataURL('image/jpeg', quality);
    }
    return encoded;
  };

  for (const quality of [0.78, 0.65, 0.52, 0.4]) {
    const result = tryEncode('image/webp', quality);
    if (estimateBase64Bytes(result) <= maxBytes) {
      return result;
    }
  }

  return tryEncode('image/jpeg', 0.4);
}
