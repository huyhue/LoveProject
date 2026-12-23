import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// When bundled to dist/index.mjs, __dirname is apps/admin-api/dist; in source it is apps/admin-api/src/config
const appRoot =
  __dirname.endsWith('/dist') || __dirname.endsWith('\\dist') || __dirname === 'dist'
    ? resolve(__dirname, '..')
    : resolve(__dirname, '../..');
const repoRoot = resolve(appRoot, '../..');

function loadEnvCandidates() {
  const loader = process.loadEnvFile;
  if (typeof loader !== 'function') return;

  const candidates = [
    resolve(repoRoot, '.env'),
    resolve(repoRoot, '.env.local'),
    resolve(appRoot, '.env'),
    resolve(appRoot, '.env.local'),
  ];
  for (const filePath of candidates) {
    if (existsSync(filePath)) {
      try {
        loader(filePath);
      } catch {
        // Ignore malformed optional env file
      }
    }
  }
}

loadEnvCandidates();

export interface AdminEnvConfig {
  port: number;
  allowedOrigins: string[];
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  cloudinaryCloudName: string;
  cloudinaryApiKey: string;
  cloudinaryApiSecret: string;
  geminiApiKey: string;
  geminiModel: string;
  adminTelegramChatId: string;
}

export function getAdminEnv(): AdminEnvConfig {
  const parsedPort = Number(process.env.PORT ?? '4000');
  const rawOrigins = process.env.ADMIN_ALLOWED_ORIGINS ?? 'http://localhost:5173';
  return {
    port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 4000,
    allowedOrigins: rawOrigins
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    supabaseUrl: (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://uyrtqqjujmflenjydgbh.supabase.co').trim(),
    supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    cloudinaryCloudName: (process.env.CLOUDINARY_CLOUD_NAME || '').trim(),
    cloudinaryApiKey: (process.env.CLOUDINARY_API_KEY || '').trim(),
    cloudinaryApiSecret: (process.env.CLOUDINARY_API_SECRET || '').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    adminTelegramChatId: (process.env.ADMIN_TELEGRAM_CHAT_ID || '8723839660').trim(),
  };
}
