import { createHash } from 'node:crypto';
import { getAdminEnv } from '../config/env';

export interface CloudinaryUsageSnapshot {
  configured: boolean;
  usedBytes: number;
  limitBytes: number;
  resourceCount: number;
  error?: string;
}

export function isCloudinaryConfigured(): boolean {
  const env = getAdminEnv();
  return Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);
}

export async function fetchCloudinaryUsageAdmin(): Promise<CloudinaryUsageSnapshot> {
  const env = getAdminEnv();
  if (!isCloudinaryConfigured()) {
    return {
      configured: false,
      usedBytes: 0,
      limitBytes: 25 * 1024 * 1024 * 1024,
      resourceCount: 0,
    };
  }

  try {
    const basicAuth = Buffer.from(`${env.cloudinaryApiKey}:${env.cloudinaryApiSecret}`).toString('base64');
    const res = await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/usage`, {
      headers: { Authorization: `Basic ${basicAuth}` },
    });
    const data = (await res.json().catch(() => ({}))) as {
      storage?: { usage?: number; limit?: number };
      resources?: number;
      error?: { message?: string };
    };
    if (!res.ok) {
      return {
        configured: true,
        usedBytes: 0,
        limitBytes: 25 * 1024 * 1024 * 1024,
        resourceCount: 0,
        error: data.error?.message || `Cloudinary HTTP ${res.status}`,
      };
    }
    return {
      configured: true,
      usedBytes: Number(data.storage?.usage ?? 0),
      limitBytes: Number(data.storage?.limit ?? 25 * 1024 * 1024 * 1024),
      resourceCount: Number(data.resources ?? 0),
    };
  } catch (err) {
    return {
      configured: true,
      usedBytes: 0,
      limitBytes: 25 * 1024 * 1024 * 1024,
      resourceCount: 0,
      error: err instanceof Error ? err.message : 'Cloudinary request failed',
    };
  }
}

export async function destroyCloudinaryAssetAdmin(
  publicId: string,
  resourceType: 'image' | 'video' = 'image',
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const cleanId = publicId.trim();
  if (!cleanId || !isCloudinaryConfigured()) {
    return { ok: true, skipped: true };
  }

  const env = getAdminEnv();
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `public_id=${cleanId}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
  const signature = createHash('sha1').update(toSign).digest('hex');

  const form = new URLSearchParams({
    public_id: cleanId,
    timestamp: String(timestamp),
    api_key: env.cloudinaryApiKey,
    signature,
  });

  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/${resourceType}/destroy`,
      {
        method: 'POST',
        body: form,
      },
    );
    const data = (await res.json().catch(() => ({}))) as {
      result?: string;
      error?: { message?: string };
    };
    if (!res.ok) {
      return { ok: false, error: data.error?.message || `Cloudinary destroy HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Cloudinary destroy failed' };
  }
}
