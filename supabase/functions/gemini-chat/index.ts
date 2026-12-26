import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL_CANDIDATES = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
] as const;

const FALLBACKABLE_STATUSES = new Set([404, 410, 429, 500, 502, 503, 504]);
const TRANSIENT_STATUSES = new Set([429, 500, 502, 503, 504]);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-passcode-hash",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface HistoryTurn {
  role: "user" | "model";
  author?: string;
  text: string;
}

interface InlineImageInput {
  mimeType: string;
  dataBase64: string;
}

interface GeminiChatRequest {
  spaceId?: string;
  scheduleKey?: string;
  prompt: string;
  senderName?: string;
  partnerAName?: string;
  partnerBName?: string;
  history?: HistoryTurn[];
  images?: InlineImageInput[];
  responseMimeType?: "application/json" | "text/plain";
  responseSchema?: Record<string, unknown>;
  systemInstructionOverride?: string;
}

type GeminiPart =
  | { text: string }
  | { inline_data: { mime_type: string; data: string } };

function getServiceKey(): string {
  const direct = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (direct) return direct;
  const rawSecretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (rawSecretKeys) {
    try {
      const parsed = JSON.parse(rawSecretKeys) as Record<string, string>;
      return parsed.default ?? Object.values(parsed)[0] ?? "";
    } catch {
      return "";
    }
  }
  return "";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatGeminiError(status: number, rawMessage?: string): string {
  const msg = rawMessage?.trim() ?? "";
  const lower = msg.toLowerCase();
  if (
    status === 503 ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("unavailable")
  ) {
    return "Gemini AI đang quá tải tạm thời. Bạn đợi vài giây rồi thử nhắn lại nhé.";
  }
  if (status === 429 || lower.includes("quota") || lower.includes("rate limit")) {
    return "Gemini AI đang chạm giới hạn lượt gọi tạm thời. Bạn đợi một lát rồi thử lại nhé.";
  }
  return msg || `Gemini API trả về lỗi (${status}).`;
}

function extractReplyText(data: {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
}): string {
  return (
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? ""
  );
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<Response> {
  return await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(22000),
    },
  );
}

type CandidateOutcome =
  | { ok: true; model: string; reply: string }
  | { ok: false; status: number; message: string; fallbackable: boolean; transient: boolean };

async function tryGeminiCandidate(
  model: string,
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<CandidateOutcome> {
  try {
    const res = await callGeminiModel(model, apiKey, payload);
    const data = (await res.json().catch(() => ({}))) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    if (res.ok) {
      const reply = extractReplyText(data);
      if (reply) {
        return { ok: true, model, reply };
      }
      return {
        ok: false,
        status: 502,
        message: "Gemini chưa trả về nội dung, bạn thử hỏi lại nhé.",
        fallbackable: true,
        transient: true,
      };
    }

    return {
      ok: false,
      status: res.status,
      message: data.error?.message ?? "",
      fallbackable: FALLBACKABLE_STATUSES.has(res.status),
      transient: TRANSIENT_STATUSES.has(res.status),
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 504,
      message: err instanceof Error ? err.message : "Network error",
      fallbackable: true,
      transient: true,
    };
  }
}

async function callGeminiWithFallback(
  apiKey: string,
  payload: Record<string, unknown>,
): Promise<
  | { ok: true; model: string; reply: string }
  | { ok: false; status: number; message: string }
> {
  let lastStatus = 502;
  let lastMessage = "";
  const transientCandidates: string[] = [];

  for (const candidate of MODEL_CANDIDATES) {
    const outcome = await tryGeminiCandidate(candidate, apiKey, payload);
    if (outcome.ok) {
      return outcome;
    }

    lastStatus = outcome.status;
    lastMessage = outcome.message || lastMessage;

    if (!outcome.fallbackable) {
      return {
        ok: false,
        status: outcome.status,
        message: formatGeminiError(outcome.status, outcome.message),
      };
    }

    if (outcome.transient) {
      transientCandidates.push(candidate);
    }
  }

  // One quick retry pass on transient failures in case of a brief spike across models
  if (transientCandidates.length > 0) {
    await sleep(700);
    for (const candidate of transientCandidates.slice(0, 2)) {
      const outcome = await tryGeminiCandidate(candidate, apiKey, payload);
      if (outcome.ok) {
        return outcome;
      }
      lastStatus = outcome.status;
      lastMessage = outcome.message || lastMessage;
    }
  }

  return {
    ok: false,
    status: lastStatus >= 400 ? lastStatus : 502,
    message: formatGeminiError(lastStatus, lastMessage),
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const passcodeHash = req.headers.get("x-passcode-hash")?.trim() ?? "";
    const body = (await req.json()) as GeminiChatRequest;
    const prompt = body?.prompt?.trim() ?? "";
    const scheduleKey = body?.scheduleKey?.trim() ?? "";

    if (!prompt || (!body?.spaceId && !scheduleKey)) {
      return new Response(JSON.stringify({ error: "Missing spaceId/scheduleKey or prompt" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!passcodeHash && !scheduleKey) {
      return new Response(JSON.stringify({ error: "Missing x-passcode-hash" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (passcodeHash && body.spaceId) {
      const { data: secretRow, error: secretErr } = await admin
        .from("space_secrets")
        .select("passcode_hash")
        .eq("space_id", body.spaceId)
        .single();

      if (secretErr || !secretRow || secretRow.passcode_hash !== passcodeHash) {
        return new Response(JSON.stringify({ error: "Unauthorized passcode" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    } else if (scheduleKey) {
      const { data: scheduleRow, error: scheduleErr } = await admin
        .from("work_schedules_2027")
        .select("schedule_key")
        .eq("schedule_key", scheduleKey)
        .maybeSingle();

      if (scheduleErr || !scheduleRow) {
        return new Response(JSON.stringify({ error: "Unauthorized scheduleKey" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const geminiApiKey = Deno.env.get("GEMINI_API_KEY")?.trim() ?? "";
    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          error: "Chưa cấu hình GEMINI_API_KEY trong Supabase Edge Function Secrets.",
        }),
        {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const partnerA = body.partnerAName?.trim() || "Gia Huy";
    const partnerB = body.partnerBName?.trim() || "Thanh Yên";
    const sender = body.senderName?.trim() || partnerA;

    const systemText =
      body.systemInstructionOverride?.trim() ||
      [
        `Bạn là trợ lý Gemini AI thân thiện bên trong phòng chat riêng của cặp đôi ${partnerA} và ${partnerB}.`,
        `Người vừa hỏi bạn là ${sender}.`,
        "Bạn có thể trả lời bất kỳ chủ đề nào (kiến thức chung, lập trình, du lịch, nấu ăn, phim ảnh, dịch thuật, lời khuyên, viết lời chúc, tâm sự...).",
        "Trả lời bằng tiếng Việt tự nhiên (hoặc đúng ngôn ngữ người dùng hỏi), rõ ràng, súc tích và dễ đọc trên điện thoại.",
      ].join(" ");

    const contents: Array<{ role: "user" | "model"; parts: GeminiPart[] }> = [];
    const safeHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    for (const turn of safeHistory) {
      if (!turn?.text?.trim()) continue;
      const prefix = turn.role === "user" && turn.author ? `${turn.author}: ` : "";
      contents.push({
        role: turn.role === "model" ? "model" : "user",
        parts: [{ text: `${prefix}${turn.text.trim()}` }],
      });
    }

    const validImages: InlineImageInput[] = [];
    if (Array.isArray(body.images)) {
      for (const img of body.images.slice(0, 2)) {
        const rawMime = typeof img?.mimeType === "string" ? img.mimeType.trim() : "";
        const rawB64 = typeof img?.dataBase64 === "string" ? img.dataBase64.trim() : "";
        const cleanB64 = rawB64.replace(/^data:[^;]+;base64,/i, "");
        if (!rawMime.startsWith("image/") || !cleanB64) continue;
        // ~2.5MB base64 guard per image
        if (cleanB64.length > 3_500_000) continue;
        validImages.push({ mimeType: rawMime, dataBase64: cleanB64 });
      }
    }

    const userText =
      validImages.length > 0 && body.responseMimeType === "application/json"
        ? prompt
        : `${sender} hỏi Gemini: ${prompt}`;

    const currentParts: GeminiPart[] = [
      { text: userText },
      ...validImages.map((img) => ({
        inline_data: {
          mime_type: img.mimeType,
          data: img.dataBase64,
        },
      })),
    ];

    contents.push({
      role: "user",
      parts: currentParts,
    });

    const generationConfig: Record<string, unknown> = {
      maxOutputTokens: 1600,
    };
    if (body.responseMimeType === "application/json") {
      generationConfig.responseMimeType = "application/json";
      if (body.responseSchema && typeof body.responseSchema === "object") {
        generationConfig.responseSchema = body.responseSchema;
      }
    }

    const geminiPayload = {
      systemInstruction: {
        parts: [{ text: systemText }],
      },
      contents,
      generationConfig,
    };

    const result = await callGeminiWithFallback(geminiApiKey, geminiPayload);
    if (!result.ok) {
      return new Response(JSON.stringify({ error: result.message }), {
        status: result.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        reply: result.reply,
        model: result.model,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
