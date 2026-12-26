import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type SpaId = "ONDA" | "ROHA";
type ShiftColor = "yellow" | "red" | "none";
type ShiftStatus = "scheduled" | "off" | "overtime" | "swapped" | "covered_for" | "covered_by";

interface ShiftSegment {
  id: string;
  startTime: string;
  endTime: string;
  hours: number;
  spa?: SpaId;
}

interface DayShiftOverride {
  spa?: SpaId;
  status?: ShiftStatus;
  shiftColor?: ShiftColor;
  startTime?: string;
  endTime?: string;
  hours?: number;
  payMultiplier?: number;
  segments?: ShiftSegment[];
  colleagueName?: string;
  note?: string;
}

interface ScheduleAnchorConfig {
  year: 2027;
  firstWeekSpa: SpaId;
  tuesdayCycleOffset: 0 | 1 | 2 | 3;
  hourlyDebtRateVnd: number;
}

interface SchedulePayload {
  anchor?: Partial<ScheduleAnchorConfig>;
  overridesByDate?: Record<string, DayShiftOverride>;
}

interface ComputedDay {
  date: string;
  dayOfWeek: number;
  spa: SpaId;
  status: ShiftStatus;
  shiftColor: ShiftColor;
  startTime: string;
  endTime: string;
  hours: number;
  payMultiplier: number;
  segments: ShiftSegment[];
  colleagueName: string;
  note: string;
}

const DEFAULT_ANCHOR: ScheduleAnchorConfig = {
  year: 2027,
  firstWeekSpa: "ONDA",
  tuesdayCycleOffset: 1,
  hourlyDebtRateVnd: 40_000,
};

const JANUARY_2027_EXCEL_EXCEPTIONS: Record<
  string,
  { shiftColor: ShiftColor; startTime: string; endTime: string; hours: number }
> = {
  "2027-01-02": { shiftColor: "red", startTime: "07:00", endTime: "17:00", hours: 10 },
  "2027-01-03": { shiftColor: "yellow", startTime: "17:30", endTime: "23:30", hours: 6 },
  "2027-01-23": { shiftColor: "red", startTime: "07:00", endTime: "17:00", hours: 10 },
  "2027-01-24": { shiftColor: "yellow", startTime: "17:30", endTime: "23:30", hours: 6 },
};

const WEEK_0_MONDAY_UTC = Date.UTC(2026, 11, 28);
const MS_PER_DAY = 86_400_000;
const WEEKDAYS = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function getVietnamNow(offsetDays = 0): { dateStr: string; minutesOfDay: number } {
  const vnMs = Date.now() + 7 * 60 * 60 * 1000 + offsetDays * MS_PER_DAY;
  const d = new Date(vnMs);
  return {
    dateStr: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`,
    minutesOfDay: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

function parseMinutesOfDay(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function computeDaySchedule(
  dateStr: string,
  anchor: ScheduleAnchorConfig,
  overridesByDate: Record<string, DayShiftOverride>,
): ComputedDay | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);

  const utc = Date.UTC(y, m - 1, d);
  const dayOfWeek = new Date(utc).getUTCDay();
  const weekIndex = Math.floor(Math.floor((utc - WEEK_0_MONDAY_UTC) / MS_PER_DAY) / 7);
  const otherSpa: SpaId = anchor.firstWeekSpa === "ONDA" ? "ROHA" : "ONDA";
  const defaultSpa: SpaId = weekIndex % 2 === 0 ? anchor.firstWeekSpa : otherSpa;

  let status: ShiftStatus = "off";
  let shiftColor: ShiftColor = "none";
  let startTime = "";
  let endTime = "";
  let hours = 0;

  if (y === 2027 && JANUARY_2027_EXCEL_EXCEPTIONS[dateStr]) {
    const ex = JANUARY_2027_EXCEL_EXCEPTIONS[dateStr];
    status = "scheduled";
    shiftColor = ex.shiftColor;
    startTime = ex.startTime;
    endTime = ex.endTime;
    hours = ex.hours;
  } else if (dayOfWeek === 0) {
    status = "scheduled";
    shiftColor = "red";
    startTime = "07:00";
    endTime = "17:00";
    hours = 10;
  } else if (dayOfWeek === 3 || dayOfWeek === 5 || dayOfWeek === 6) {
    status = "scheduled";
    shiftColor = "yellow";
    startTime = "17:30";
    endTime = "23:30";
    hours = 6;
  } else if (dayOfWeek === 2 && ((weekIndex + anchor.tuesdayCycleOffset) % 4) < 2) {
    status = "scheduled";
    shiftColor = "yellow";
    startTime = "17:30";
    endTime = "23:30";
    hours = 6;
  }

  const ov = overridesByDate[dateStr];
  const spa = ov?.spa ?? defaultSpa;
  if (ov?.status !== undefined) status = ov.status;
  const segments = Array.isArray(ov?.segments) ? ov.segments : [];
  if (segments.length > 0) {
    hours = segments.reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
    startTime = segments[0].startTime;
    endTime = segments[segments.length - 1].endTime;
    if (ov?.status === undefined && hours > 0) status = "scheduled";
  } else if (ov) {
    if (ov.startTime !== undefined) startTime = ov.startTime;
    if (ov.endTime !== undefined) endTime = ov.endTime;
    if (ov.hours !== undefined) hours = ov.hours;
    if (ov.shiftColor !== undefined) shiftColor = ov.shiftColor;
  }

  if (status === "off") {
    hours = 0;
    shiftColor = "none";
  } else if (shiftColor === "none" && hours > 0) {
    shiftColor = hours >= 9 ? "red" : "yellow";
  }

  return {
    date: dateStr,
    dayOfWeek,
    spa,
    status,
    shiftColor,
    startTime,
    endTime,
    hours: Math.round(hours * 100) / 100,
    payMultiplier: ov?.payMultiplier ?? 1,
    segments,
    colleagueName: ov?.colleagueName?.trim() ?? "",
    note: ov?.note?.trim() ?? "",
  };
}

function formatDateVi(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function formatShiftSummaryLine(day: ComputedDay): string {
  if (day.status === "off" || day.hours <= 0) {
    return `Nghỉ (0h)${day.note ? ` · Ghi chú: ${day.note}` : ""}`;
  }
  const colorLabel = day.shiftColor === "red" ? "Ca Đỏ" : "Ca Vàng";
  const timeText =
    day.segments.length > 1
      ? day.segments.map((s) => `${s.spa ?? day.spa} ${s.startTime}–${s.endTime} (${s.hours}h)`).join(" + ")
      : `${day.startTime}–${day.endTime}`;
  const mult = day.payMultiplier !== 1 ? ` · Hệ số x${day.payMultiplier}` : "";
  const col = day.colleagueName ? ` · Đồng nghiệp: ${day.colleagueName}` : "";
  const note = day.note ? ` · Ghi chú: ${day.note}` : "";
  return `Spa ${day.spa} · ${colorLabel} (${timeText} · ${day.hours}h)${mult}${col}${note}`;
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

async function sendTelegram(chatIds: string[], text: string): Promise<{ sent: number; error?: string }> {
  const botToken = (Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim();
  if (!botToken || chatIds.length === 0) {
    return { sent: 0, error: "Missing TELEGRAM_BOT_TOKEN or chatIds" };
  }
  let sent = 0;
  for (const chatId of chatIds) {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
    if (res.ok && body.ok) sent += 1;
  }
  return { sent };
}

async function sendEmail(recipients: string[], subject: string, htmlContent: string, textContent: string): Promise<{ sent: number; error?: string }> {
  const senderName = (Deno.env.get("EMAIL_SENDER_NAME") ?? "Yêu Mỗi Ngày").trim() || "Yêu Mỗi Ngày";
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
        to: recipients,
        subject,
        htmlContent,
        textContent,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.ok && body.ok !== false) {
      return { sent: recipients.length };
    }
    return { sent: 0, error: body.error || `Webhook error (${res.status})` };
  }

  const resendKey = (Deno.env.get("RESEND_API_KEY") ?? "").trim();
  if (resendKey) {
    const fromEmail = (Deno.env.get("RESEND_FROM_EMAIL") ?? "").trim() || `${senderName} <onboarding@resend.dev>`;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: fromEmail,
        to: recipients,
        subject,
        html: htmlContent,
        text: textContent,
      }),
    });
    if (res.ok) return { sent: recipients.length };
    return { sent: 0, error: `Resend error (${res.status})` };
  }

  return { sent: 0, error: "No email provider configured" };
}

async function sendWebPushToDevices(params: {
  admin: ReturnType<typeof createClient>;
  title: string;
  body: string;
  tag: string;
  url?: string;
}): Promise<{ sent: number; error?: string }> {
  const { admin, title, body, tag, url = "/schedule" } = params;
  const { data: secretRow } = await admin
    .from("space_secrets")
    .select("space_id, vapid_public_key, vapid_private_key")
    .limit(1)
    .maybeSingle();

  if (!secretRow?.vapid_public_key || !secretRow?.vapid_private_key) {
    return { sent: 0, error: "Missing VAPID keys" };
  }

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("space_id", secretRow.space_id)
    .limit(20);

  if (!subs || subs.length === 0) {
    return { sent: 0, error: "No subscribed devices" };
  }

  const vapidSubject = (Deno.env.get("VAPID_SUBJECT") ?? "mailto:tpgiahuy5@gmail.com").trim();
  webpush.setVapidDetails(vapidSubject, secretRow.vapid_public_key, secretRow.vapid_private_key);

  let sent = 0;
  const expiredIds: string[] = [];
  const pushPayload = JSON.stringify({ title, body, url, tag });

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        pushPayload,
      );
      sent += 1;
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        expiredIds.push(sub.id);
      }
    }
  }

  if (expiredIds.length > 0) {
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  }

  return { sent };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      scheduleKey?: string;
      targetDate?: string;
      mode?: "daily_7am" | "pre_shift_check";
    };
    const scheduleKey = body.scheduleKey?.trim() || "default-2027";
    const mode = body.mode ?? "daily_7am";
    const cronSecretHeader = req.headers.get("x-cron-secret")?.trim() ?? "";

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = getServiceKey();
    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (cronSecretHeader) {
      const { data: secretRow } = await admin
        .from("space_secrets")
        .select("cron_secret")
        .limit(1)
        .maybeSingle();
      if (!secretRow || secretRow.cron_secret !== cronSecretHeader) {
        return new Response(JSON.stringify({ error: "Unauthorized cron secret" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { data: scheduleRow } = await admin
      .from("work_schedules_2027")
      .select("payload")
      .eq("schedule_key", scheduleKey)
      .maybeSingle();

    if (!scheduleRow) {
      return new Response(JSON.stringify({ error: "Schedule not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const payload = (scheduleRow.payload ?? {}) as SchedulePayload;
    const anchor: ScheduleAnchorConfig = {
      ...DEFAULT_ANCHOR,
      ...(payload.anchor ?? {}),
      year: 2027,
    };
    const overridesByDate = payload.overridesByDate ?? {};

    const vnNow = getVietnamNow(0);
    const todayStr = body.targetDate?.trim() || vnNow.dateStr;
    const todaySchedule = computeDaySchedule(todayStr, anchor, overridesByDate);

    // Collect Telegram + Email recipients from couple_spaces + defaults
    const chatIds = new Set<string>(["8723839660"]);
    const emails = new Set<string>(["tpgiahuy5@gmail.com", "tranthithanhyen2208@gmail.com"]);

    const { data: spaces } = await admin.from("couple_spaces").select("theme_config").limit(5);
    for (const row of spaces ?? []) {
      const tc = (row as {
        theme_config?: {
          telegramNotifications?: { chatIds?: string[] };
          emailNotifications?: { emails?: Record<string, string> };
        };
      })?.theme_config;
      for (const cid of tc?.telegramNotifications?.chatIds ?? []) {
        if (typeof cid === "string" && cid.trim()) chatIds.add(cid.trim());
      }
      for (const em of Object.values(tc?.emailNotifications?.emails ?? {})) {
        if (typeof em === "string" && em.trim()) emails.add(em.trim().toLowerCase());
      }
    }

    if (mode === "pre_shift_check") {
      if (!todaySchedule || todaySchedule.status === "off" || todaySchedule.hours <= 0) {
        return new Response(
          JSON.stringify({ ok: true, mode, skipped: true, reason: "No shift today" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const slots =
        todaySchedule.segments.length > 0
          ? todaySchedule.segments.map((seg) => ({
              spa: seg.spa ?? todaySchedule.spa,
              startTime: seg.startTime,
              endTime: seg.endTime,
              hours: seg.hours,
            }))
          : [
              {
                spa: todaySchedule.spa,
                startTime: todaySchedule.startTime,
                endTime: todaySchedule.endTime,
                hours: todaySchedule.hours,
              },
            ];

      const upcoming = slots.find((slot) => {
        const startMin = parseMinutesOfDay(slot.startTime);
        if (startMin === null) return false;
        const diff = startMin - vnNow.minutesOfDay;
        return diff >= 38 && diff < 53;
      });

      if (!upcoming) {
        return new Response(
          JSON.stringify({ ok: true, mode, skipped: true, reason: "No shift starting in ~45m" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const pushTitle = `⏰ Sắp vào ca Spa ${upcoming.spa} (${upcoming.startTime})`;
      const pushBody = `Còn ~45 phút nữa là ca ${upcoming.startTime}–${upcoming.endTime} (${upcoming.hours}h)${
        todaySchedule.note ? ` · ${todaySchedule.note}` : ""
      }`;

      const [pushRes, tgRes] = await Promise.all([
        sendWebPushToDevices({
          admin,
          title: pushTitle,
          body: pushBody,
          tag: `pre-shift-${todayStr}-${upcoming.startTime}`,
          url: "/schedule",
        }),
        sendTelegram([...chatIds], `${pushTitle}\n${pushBody}`),
      ]);

      return new Response(
        JSON.stringify({
          ok: true,
          mode,
          date: todayStr,
          pushSent: pushRes.sent,
          telegramSent: tgRes.sent,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Default mode: daily_7am
    const tomorrowStr = (() => {
      const [y, m, d] = todayStr.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1, d) + MS_PER_DAY);
      return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
    })();
    const tomorrowSchedule = computeDaySchedule(tomorrowStr, anchor, overridesByDate);

    const todayLabel = todaySchedule
      ? `${WEEKDAYS[todaySchedule.dayOfWeek]}, ${formatDateVi(todayStr)}`
      : formatDateVi(todayStr);

    const todaySummary = todaySchedule
      ? formatShiftSummaryLine(todaySchedule)
      : "Chưa đến lịch năm 2027";
    const tomorrowSummary = tomorrowSchedule
      ? `${WEEKDAYS[tomorrowSchedule.dayOfWeek]} (${formatDateVi(tomorrowStr)}): ${formatShiftSummaryLine(tomorrowSchedule)}`
      : "";

    const telegramText = [
      `📅 LỊCH LÀM VIỆC 07:00 SÁNG`,
      `Hôm nay: ${todayLabel}`,
      `👉 ${todaySummary}`,
      tomorrowSummary ? `\nNgày mai: ${tomorrowSummary}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const emailSubject = `📅 Lịch làm việc hôm nay (${formatDateVi(todayStr)})`;
    const emailHtml = `
      <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:0 auto;padding:20px;border:1px solid #f0dbe3;border-radius:14px;background:#fff;">
        <h2 style="margin:0 0 8px;color:#831843;">📅 Lịch làm việc 07:00 sáng</h2>
        <p style="margin:0 0 14px;color:#6b5660;font-size:13px;">${todayLabel}</p>
        <div style="padding:14px;border-radius:10px;background:#fdf2f8;border:1px solid #fbcfe8;margin-bottom:14px;">
          <div style="font-size:12px;color:#9d174d;font-weight:700;text-transform:uppercase;">Ca hôm nay</div>
          <div style="font-size:15px;font-weight:700;color:#1f1720;margin-top:4px;">${todaySummary}</div>
        </div>
        ${
          tomorrowSummary
            ? `<p style="margin:0;font-size:13px;color:#4b5563;"><strong>Ngày mai:</strong> ${tomorrowSummary}</p>`
            : ""
        }
      </div>
    `;

    const [tgRes, emailRes, pushRes] = await Promise.all([
      sendTelegram([...chatIds], telegramText),
      sendEmail([...emails], emailSubject, emailHtml, telegramText),
      sendWebPushToDevices({
        admin,
        title: `📅 Lịch hôm nay (${formatDateVi(todayStr)})`,
        body: todaySummary,
        tag: `daily-schedule-${todayStr}`,
        url: "/schedule",
      }),
    ]);

    return new Response(
      JSON.stringify({
        ok: true,
        mode,
        date: todayStr,
        summary: todaySummary,
        telegramSent: tgRes.sent,
        emailSent: emailRes.sent,
        pushSent: pushRes.sent,
        telegramError: tgRes.error,
        emailError: emailRes.error,
        pushError: pushRes.error,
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
