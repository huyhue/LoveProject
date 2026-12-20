import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-passcode-hash",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SendTelegramRequest {
  spaceId: string;
  action?: "send" | "discover_chats";
  eventType?: string;
  chatIds?: string[];
  text?: string;
}

const CHAT_ID_REGEX = /^-?\d{5,20}$/;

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

function sanitizeChatIds(raw: unknown): string[] {
  const parts = Array.isArray(raw) ? raw : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of parts) {
    const id = typeof item === "string" || typeof item === "number" ? String(item).trim() : "";
    if (!id || !CHAT_ID_REGEX.test(id) || seen.has(id)) continue;
    seen.add(id);
    clean.push(id);
    if (clean.length >= 6) break;
  }
  return clean;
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
    if (!passcodeHash) {
      return new Response(JSON.stringify({ error: "Missing x-passcode-hash" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = (await req.json()) as SendTelegramRequest;
    if (!payload.spaceId) {
      return new Response(JSON.stringify({ error: "Missing spaceId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: secretRow, error: secretErr } = await admin
      .from("space_secrets")
      .select("passcode_hash")
      .eq("space_id", payload.spaceId)
      .single();

    if (secretErr || !secretRow || secretRow.passcode_hash !== passcodeHash) {
      return new Response(JSON.stringify({ error: "Unauthorized passcode" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const botToken = (Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim();
    if (!botToken) {
      return new Response(
        JSON.stringify({
          error:
            "Chưa cấu hình TELEGRAM_BOT_TOKEN trong Supabase Edge Function Secrets.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (payload.action === "discover_chats") {
      const updatesRes = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates?limit=20`);
      const updatesData = (await updatesRes.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
        result?: Array<{
          message?: {
            chat?: { id?: number; type?: string; title?: string; first_name?: string; username?: string };
          };
          my_chat_member?: {
            chat?: { id?: number; type?: string; title?: string; first_name?: string; username?: string };
          };
        }>;
      };

      if (!updatesRes.ok || !updatesData.ok) {
        return new Response(
          JSON.stringify({
            error: updatesData.description || `Không đọc được danh sách Chat từ Telegram (${updatesRes.status}).`,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const foundMap = new Map<string, { chatId: string; label: string; type: string }>();
      for (const upd of updatesData.result ?? []) {
        const chat = upd.message?.chat ?? upd.my_chat_member?.chat;
        if (!chat?.id) continue;
        const chatId = String(chat.id);
        const label =
          chat.title ||
          [chat.first_name, chat.username ? `@${chat.username}` : ""].filter(Boolean).join(" ") ||
          chatId;
        foundMap.set(chatId, { chatId, label, type: chat.type ?? "private" });
      }

      return new Response(
        JSON.stringify({ ok: true, chats: Array.from(foundMap.values()) }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const fallbackEnvChatIds = (Deno.env.get("TELEGRAM_CHAT_ID") ?? "")
      .split(/[\s,;]+/)
      .filter(Boolean);
    const chatIds = sanitizeChatIds(
      payload.chatIds && payload.chatIds.length > 0 ? payload.chatIds : fallbackEnvChatIds,
    );
    const text = payload.text?.trim() ?? "";

    if (chatIds.length === 0 || !text) {
      return new Response(
        JSON.stringify({ error: "Thiếu Telegram Chat ID hợp lệ hoặc nội dung tin nhắn." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let sentCount = 0;
    let lastError = "";
    for (const chatId of chatIds) {
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      const tgBody = (await tgRes.json().catch(() => ({}))) as {
        ok?: boolean;
        description?: string;
      };
      if (tgRes.ok && tgBody.ok) {
        sentCount += 1;
      } else {
        lastError = tgBody.description || `Telegram lỗi (${tgRes.status})`;
      }
    }

    if (sentCount === 0) {
      return new Response(
        JSON.stringify({ error: lastError || "Không gửi được tin nhắn tới Telegram." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ ok: true, sentCount }),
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
