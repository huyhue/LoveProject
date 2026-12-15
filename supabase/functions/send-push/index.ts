import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-passcode-hash",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SendPushPayload {
  spaceId: string;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  senderPersona?: "gia_huy" | "thanh_yen";
  senderEndpoint?: string;
}

interface SubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  persona: string;
}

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

    const payload = (await req.json()) as SendPushPayload;
    if (!payload.spaceId || !payload.title || !payload.body) {
      return new Response(JSON.stringify({ error: "Missing spaceId, title, or body" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Verify passcode hash and load VAPID keys from locked-down space_secrets
    const { data: secretRow, error: secretErr } = await admin
      .from("space_secrets")
      .select("passcode_hash, vapid_public_key, vapid_private_key")
      .eq("space_id", payload.spaceId)
      .single();

    if (secretErr || !secretRow || secretRow.passcode_hash !== passcodeHash) {
      return new Response(JSON.stringify({ error: "Unauthorized passcode" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY") || secretRow.vapid_public_key;
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY") || secretRow.vapid_private_key;

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(JSON.stringify({ error: "VAPID keys not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    webpush.setVapidDetails("mailto:love@yeumoingay.app", vapidPublicKey, vapidPrivateKey);

    const { data: subs, error: subErr } = await admin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, persona")
      .eq("space_id", payload.spaceId);

    if (subErr) {
      return new Response(JSON.stringify({ error: subErr.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const targets = ((subs ?? []) as SubscriptionRow[]).filter(
      (s) => !payload.senderEndpoint || s.endpoint !== payload.senderEndpoint,
    );

    const notificationJson = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url ?? "/",
      tag: payload.tag ?? "yeu-moi-ngay",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
    });

    let sent = 0;
    const staleIds: string[] = [];

    await Promise.all(
      targets.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            notificationJson,
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await admin.from("push_subscriptions").delete().in("id", staleIds);
    }

    return new Response(
      JSON.stringify({ ok: true, totalTargets: targets.length, sent, cleaned: staleIds.length }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
