import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

interface ReminderRow {
  id: string;
  space_id: string;
  title: string;
  remind_time: string;
  repeat_daily: boolean;
  target_date: string;
  enabled: boolean;
  timezone_offset_minutes: number;
  last_triggered_date: string | null;
}

interface SecretRow {
  space_id: string;
  vapid_public_key: string | null;
  vapid_private_key: string | null;
  cron_secret: string | null;
}

interface SubscriptionRow {
  id: string;
  space_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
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

function toLocalDateAndTime(utcMs: number, offsetMinutes: number) {
  const local = new Date(utcMs + offsetMinutes * 60_000);
  const year = local.getUTCFullYear();
  const month = String(local.getUTCMonth() + 1).padStart(2, "0");
  const day = String(local.getUTCDate()).padStart(2, "0");
  const hour = String(local.getUTCHours()).padStart(2, "0");
  const minute = String(local.getUTCMinutes()).padStart(2, "0");
  return {
    dateKey: `${year}-${month}-${day}`,
    timeHHmm: `${hour}:${minute}`,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const cronSecret = req.headers.get("x-cron-secret")?.trim() ?? "";
    if (!cronSecret) {
      return new Response(JSON.stringify({ error: "Missing x-cron-secret" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: secrets, error: secErr } = await admin
      .from("space_secrets")
      .select("space_id, vapid_public_key, vapid_private_key, cron_secret");

    if (secErr || !secrets || secrets.length === 0) {
      return new Response(JSON.stringify({ error: "Space secrets unavailable" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const validSecret = (secrets as SecretRow[]).some((s) => s.cron_secret === cronSecret);
    if (!validSecret) {
      return new Response(JSON.stringify({ error: "Unauthorized cron secret" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const { data: reminders, error: remErr } = await admin
      .from("love_reminders")
      .select(
        "id, space_id, title, remind_time, repeat_daily, target_date, enabled, timezone_offset_minutes, last_triggered_date",
      )
      .eq("enabled", true);

    if (remErr) {
      return new Response(JSON.stringify({ error: remErr.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    const nowMs = Date.now();
    const secretBySpace = new Map((secrets as SecretRow[]).map((s) => [s.space_id, s]));
    let triggeredCount = 0;
    let sentCount = 0;

    for (const rem of (reminders ?? []) as ReminderRow[]) {
      const offset = Number.isFinite(rem.timezone_offset_minutes) ? rem.timezone_offset_minutes : 420;
      const { dateKey, timeHHmm } = toLocalDateAndTime(nowMs, offset);

      if (rem.last_triggered_date === dateKey) continue;
      if (rem.remind_time !== timeHHmm) continue;
      if (!rem.repeat_daily && rem.target_date !== dateKey) continue;

      // Atomically mark triggered so overlapping runs cannot double-send
      const updatePatch = rem.repeat_daily
        ? { last_triggered_date: dateKey }
        : { last_triggered_date: dateKey, enabled: false };

      const { data: updatedRows } = await admin
        .from("love_reminders")
        .update(updatePatch)
        .eq("id", rem.id)
        .neq("last_triggered_date", dateKey)
        .select("id");

      // Handle NULL last_triggered_date on first fire
      let claimed = (updatedRows?.length ?? 0) > 0;
      if (!claimed && rem.last_triggered_date === null) {
        const { data: firstRows } = await admin
          .from("love_reminders")
          .update(updatePatch)
          .eq("id", rem.id)
          .is("last_triggered_date", null)
          .select("id");
        claimed = (firstRows?.length ?? 0) > 0;
      }

      if (!claimed) continue;
      triggeredCount += 1;

      const sec = secretBySpace.get(rem.space_id);
      const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY") || sec?.vapid_public_key;
      const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY") || sec?.vapid_private_key;
      if (!vapidPublic || !vapidPrivate) continue;

      webpush.setVapidDetails("mailto:love@yeumoingay.app", vapidPublic, vapidPrivate);

      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("id, space_id, endpoint, p256dh, auth")
        .eq("space_id", rem.space_id);

      const payloadJson = JSON.stringify({
        title: `Nhắc nhở lúc ${rem.remind_time}`,
        body: rem.title,
        url: "/",
        tag: `reminder-${rem.id}-${dateKey}`,
      });

      const staleIds: string[] = [];
      await Promise.all(
        ((subs ?? []) as SubscriptionRow[]).map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payloadJson,
            );
            sentCount += 1;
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
    }

    return new Response(
      JSON.stringify({ ok: true, triggeredCount, sentCount }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
