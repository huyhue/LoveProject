import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-passcode-hash",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface EmailRecipient {
  email: string;
  name?: string;
}

interface SendEmailRequest {
  spaceId: string;
  eventType?: string;
  recipients: EmailRecipient[];
  subject: string;
  htmlContent: string;
  textContent?: string;
}

type EmailProvider = "webhook" | "resend" | "brevo";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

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

function sanitizeRecipients(raw: unknown): Array<{ email: string; name?: string }> {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: Array<{ email: string; name?: string }> = [];
  for (const item of raw) {
    const email = typeof item?.email === "string" ? item.email.trim().toLowerCase() : "";
    if (!email || !EMAIL_REGEX.test(email) || seen.has(email)) continue;
    seen.add(email);
    const name = typeof item?.name === "string" && item.name.trim() ? item.name.trim() : undefined;
    valid.push(name ? { email, name } : { email });
    if (valid.length >= 5) break;
  }
  return valid;
}

async function sendViaConfiguredProvider(params: {
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  htmlContent: string;
  textContent?: string;
}): Promise<{ ok: true; provider: EmailProvider; messageId?: string } | { ok: false; status: number; error: string }> {
  const { recipients, subject, htmlContent, textContent } = params;
  const senderName = (Deno.env.get("EMAIL_SENDER_NAME") ?? "Yêu Mỗi Ngày").trim() || "Yêu Mỗi Ngày";

  // 1. Free Google Apps Script Webhook (recommended: uses your Gmail directly, no domain needed)
  const webhookUrl = (Deno.env.get("EMAIL_WEBHOOK_URL") ?? "").trim();
  if (webhookUrl) {
    const webhookSecret = (Deno.env.get("EMAIL_WEBHOOK_SECRET") ?? "").trim();
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "follow",
      body: JSON.stringify({
        secret: webhookSecret || undefined,
        senderName,
        to: recipients.map((r) => r.email),
        subject,
        htmlContent,
        textContent: textContent ?? "",
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok || body.ok === false) {
      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        error: body.error || `Google Apps Script trả về lỗi (${res.status}).`,
      };
    }
    return { ok: true, provider: "webhook" };
  }

  // 2. Resend API (free 3,000 emails/month)
  const resendKey = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  if (resendKey) {
    const fromEmail =
      (Deno.env.get("RESEND_FROM_EMAIL") ?? "").trim() || `${senderName} <onboarding@resend.dev>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients.map((r) => r.email),
        subject,
        html: htmlContent,
        ...(textContent ? { text: textContent } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        error: body.message || `Resend từ chối gửi email (${res.status}).`,
      };
    }
    return { ok: true, provider: "resend", messageId: body.id };
  }

  // 3. Brevo fallback
  const brevoKey = (Deno.env.get("BREVO_API_KEY") ?? "").trim();
  const brevoSender = (Deno.env.get("BREVO_SENDER_EMAIL") ?? "").trim();
  if (brevoKey && brevoSender) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": brevoKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: brevoSender },
        to: recipients,
        subject,
        htmlContent,
        ...(textContent ? { textContent } : {}),
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { messageId?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        status: res.status >= 400 ? res.status : 502,
        error: body.message || `Brevo từ chối gửi email (${res.status}).`,
      };
    }
    return { ok: true, provider: "brevo", messageId: body.messageId };
  }

  return {
    ok: false,
    status: 503,
    error:
      "Chưa cấu hình cổng gửi Email (EMAIL_WEBHOOK_URL cho Google Apps Script miễn phí hoặc RESEND_API_KEY) trong Supabase Secrets.",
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
    if (!passcodeHash) {
      return new Response(JSON.stringify({ error: "Missing x-passcode-hash" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = (await req.json()) as SendEmailRequest;
    const recipients = sanitizeRecipients(payload.recipients);
    if (!payload.spaceId || !payload.subject?.trim() || !payload.htmlContent?.trim() || recipients.length === 0) {
      return new Response(
        JSON.stringify({ error: "Thiếu spaceId, subject, nội dung hoặc email người nhận hợp lệ." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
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

    const result = await sendViaConfiguredProvider({
      recipients,
      subject: payload.subject.trim(),
      htmlContent: payload.htmlContent,
      textContent: payload.textContent?.trim(),
    });

    if (!result.ok) {
      return new Response(JSON.stringify({ error: result.error }), {
        status: result.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        sentCount: recipients.length,
        provider: result.provider,
        messageId: result.messageId,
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
