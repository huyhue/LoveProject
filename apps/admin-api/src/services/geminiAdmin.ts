import { getAdminEnv } from '../config/env';
import { HttpError } from '../lib/httpRouter';

export interface GeminiAdminRequest {
  systemPrompt: string;
  userPrompt: string;
  responseSchema?: Record<string, unknown>;
  temperature?: number;
}

export interface GeminiAdminResponse {
  text: string;
  model: string;
}

export function isGeminiAdminConfigured(): boolean {
  return Boolean(getAdminEnv().geminiApiKey);
}

function isRetryableGeminiError(status: number, message: string): boolean {
  if (status === 429 || status === 503 || status === 500 || status === 502) {
    return true;
  }
  const lower = message.toLowerCase();
  return (
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('no longer available')
  );
}

export async function callGeminiAdmin(req: GeminiAdminRequest): Promise<GeminiAdminResponse> {
  const env = getAdminEnv();
  if (!env.geminiApiKey) {
    throw new HttpError(503, 'Chưa cấu hình GEMINI_API_KEY cho Admin API.');
  }

  const primary = env.geminiModel || 'gemini-3.5-flash-lite';
  const candidates = Array.from(
    new Set([primary, 'gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash']),
  );

  const generationConfig: Record<string, unknown> = {
    temperature: req.temperature ?? 0.4,
  };
  if (req.responseSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = req.responseSchema;
  }

  let lastStatus = 502;
  let lastMessage = 'Gemini không trả về nội dung phản hồi.';

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: req.systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: req.userPrompt }],
          },
        ],
        generationConfig,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    if (!response.ok) {
      lastStatus = response.status >= 500 ? 502 : response.status;
      lastMessage = payload.error?.message || `Gemini API lỗi (${response.status}).`;
      if (isRetryableGeminiError(response.status, lastMessage)) {
        continue;
      }
      throw new HttpError(lastStatus, lastMessage);
    }

    const text = (payload.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? '')
      .join('')
      .trim();

    if (text) {
      return { text, model };
    }
  }

  throw new HttpError(lastStatus, lastMessage);
}
