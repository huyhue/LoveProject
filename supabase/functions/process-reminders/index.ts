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

interface DeepTalkReminderCfg {
  enabled?: boolean;
  time?: string;
  onlyIfUnanswered?: boolean;
  timezoneOffsetMinutes?: number;
  lastSentDate?: string;
}

interface EmailNotificationCfg {
  enabled?: boolean;
  emails?: {
    gia_huy?: string;
    thanh_yen?: string;
  };
  sendOnRecap?: boolean;
  autoMonthEndRecap?: boolean;
  sendOnExpenseAdded?: boolean;
  sendOnExpenseSettled?: boolean;
  lastAutoRecapMonth?: string;
  timezoneOffsetMinutes?: number;
}

interface TelegramNotificationCfg {
  enabled?: boolean;
  chatIds?: string[];
  sendOnRecap?: boolean;
  autoMonthEndRecap?: boolean;
  sendOnExpenseAdded?: boolean;
  sendOnExpenseSettled?: boolean;
  lastAutoRecapMonth?: string;
  timezoneOffsetMinutes?: number;
}

interface ExpenseRow {
  title?: string;
  amount?: number;
  paidBy?: string;
  splitMode?: string;
  date?: string;
  settled?: boolean;
}

interface CoupleSpaceThemeRow {
  id: string;
  partner_a_name?: string | null;
  partner_b_name?: string | null;
  theme_config?: {
    deepTalkReminder?: DeepTalkReminderCfg;
    emailNotifications?: EmailNotificationCfg;
    telegramNotifications?: TelegramNotificationCfg;
    expenses?: ExpenseRow[];
    deepTalkByDate?: Record<
      string,
      {
        question?: string;
        answers?: Record<string, { text?: string } | undefined>;
      }
    >;
    [key: string]: unknown;
  } | null;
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

async function sendWebPushToSpaceSubscriptions(params: {
  admin: ReturnType<typeof createClient>;
  spaceId: string;
  sec?: SecretRow;
  payload: { title: string; body: string; url: string; tag: string };
}): Promise<number> {
  const { admin, spaceId, sec, payload } = params;
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY") || sec?.vapid_public_key;
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY") || sec?.vapid_private_key;
  if (!vapidPublic || !vapidPrivate) return 0;

  webpush.setVapidDetails("mailto:love@yeumoingay.app", vapidPublic, vapidPrivate);

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("id, space_id, endpoint, p256dh, auth")
    .eq("space_id", spaceId);

  const payloadJson = JSON.stringify({
    ...payload,
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
  });
  const staleIds: string[] = [];
  let sent = 0;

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

  return sent;
}

function hasConfiguredEmailProvider(): boolean {
  return Boolean(
    (Deno.env.get("EMAIL_WEBHOOK_URL") ?? "").trim() ||
      (Deno.env.get("RESEND_API_KEY") ?? "").trim() ||
      ((Deno.env.get("BREVO_API_KEY") ?? "").trim() && (Deno.env.get("BREVO_SENDER_EMAIL") ?? "").trim()),
  );
}

async function sendSpaceEmailViaProvider(params: {
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  htmlContent: string;
  textContent: string;
}): Promise<boolean> {
  const { recipients, subject, htmlContent, textContent } = params;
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
        to: recipients.map((r) => r.email),
        subject,
        htmlContent,
        textContent,
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
    return res.ok && body.ok !== false;
  }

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
        text: textContent,
      }),
    });
    return res.ok;
  }

  const brevoApiKey = (Deno.env.get("BREVO_API_KEY") ?? "").trim();
  const brevoSenderEmail = (Deno.env.get("BREVO_SENDER_EMAIL") ?? "").trim();
  if (brevoApiKey && brevoSenderEmail) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "api-key": brevoApiKey,
      },
      body: JSON.stringify({
        sender: { name: senderName, email: brevoSenderEmail },
        to: recipients,
        subject,
        htmlContent,
        textContent,
      }),
    });
    return res.ok;
  }

  return false;
}

function summarizeMonthExpensesForCron(
  allExpenses: ExpenseRow[] | undefined,
  monthKey: string,
  partnerA: string,
  partnerB: string,
) {
  const expenses = (allExpenses ?? []).filter((e) => (e.date ?? "").startsWith(monthKey));
  let totalSpent = 0;
  let netTowardsA = 0;
  for (const item of expenses) {
    const amt = Number.isFinite(item.amount) && Number(item.amount) > 0 ? Math.round(Number(item.amount)) : 0;
    if (amt <= 0) continue;
    totalSpent += amt;
    if (!item.settled && item.splitMode !== "personal") {
      const owed = item.splitMode === "paid_for_partner" ? amt : Math.round(amt / 2);
      netTowardsA += item.paidBy === "gia_huy" ? owed : -owed;
    }
  }
  const balanceLine =
    netTowardsA > 0
      ? `${partnerB} cần bù ${partnerA}: ${Math.abs(netTowardsA).toLocaleString("vi-VN")}đ`
      : netTowardsA < 0
        ? `${partnerA} cần bù ${partnerB}: ${Math.abs(netTowardsA).toLocaleString("vi-VN")}đ`
        : "Hai bạn đang cân bằng ✨";

  return { count: expenses.length, totalSpent, balanceLine };
}

async function sendSpaceTelegramMessage(chatIds: string[], text: string): Promise<number> {
  const botToken = (Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim();
  if (!botToken || chatIds.length === 0) return 0;
  let sent = 0;
  for (const chatId of chatIds) {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });
    if (res.ok) sent += 1;
  }
  return sent;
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

      sentCount += await sendWebPushToSpaceSubscriptions({
        admin,
        spaceId: rem.space_id,
        sec: secretBySpace.get(rem.space_id),
        payload: {
          title: `Nhắc nhở lúc ${rem.remind_time}`,
          body: rem.title,
          url: "/",
          tag: `reminder-${rem.id}-${dateKey}`,
        },
      });
    }

    // Scheduled nightly Deep Talk reminders & month-end Recap/Expense email summary
    const { data: spaces } = await admin
      .from("couple_spaces")
      .select("id, partner_a_name, partner_b_name, theme_config");

    let deepTalkTriggeredCount = 0;
    let monthEndEmailSentCount = 0;
    let monthEndTelegramSentCount = 0;
    const emailProviderReady = hasConfiguredEmailProvider();
    const hasTelegramBot = Boolean((Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim());

    for (const sp of (spaces ?? []) as CoupleSpaceThemeRow[]) {
      let mutableThemeCfg = sp.theme_config ?? {};
      const dtCfg = mutableThemeCfg.deepTalkReminder;
      if (dtCfg?.enabled) {
        const offset = Number.isFinite(dtCfg.timezoneOffsetMinutes)
          ? Number(dtCfg.timezoneOffsetMinutes)
          : 420;
        const { dateKey, timeHHmm } = toLocalDateAndTime(nowMs, offset);

        if (dtCfg.lastSentDate !== dateKey && (dtCfg.time || "20:30") === timeHHmm) {
          const todayEntry = mutableThemeCfg.deepTalkByDate?.[dateKey];
          const answers = todayEntry?.answers;
          const hasAnyAnswer = Boolean(
            answers?.gia_huy?.text?.trim() || answers?.thanh_yen?.text?.trim(),
          );
          if (dtCfg.onlyIfUnanswered === false || !hasAnyAnswer) {
            const nextThemeCfg = {
              ...mutableThemeCfg,
              deepTalkReminder: {
                ...dtCfg,
                lastSentDate: dateKey,
              },
            };

            const { error: updErr } = await admin
              .from("couple_spaces")
              .update({ theme_config: nextThemeCfg, updated_at: new Date().toISOString() })
              .eq("id", sp.id);

            if (!updErr) {
              mutableThemeCfg = nextThemeCfg;
              deepTalkTriggeredCount += 1;
              const questionPreview = todayEntry?.question?.trim()
                ? `“${todayEntry.question.trim().slice(0, 85)}”`
                : "Vào trả lời câu hỏi Deep Talk tối nay cùng nhau nhé!";

              sentCount += await sendWebPushToSpaceSubscriptions({
                admin,
                spaceId: sp.id,
                sec: secretBySpace.get(sp.id),
                payload: {
                  title: `💬 Deep Talk lúc ${dtCfg.time || "20:30"}`,
                  body: questionPreview,
                  url: "/",
                  tag: `deep-talk-reminder-${dateKey}`,
                },
              });
            }
          }
        }
      }

      const partnerA = sp.partner_a_name || "Gia Huy";
      const partnerB = sp.partner_b_name || "Thanh Yên";

      // Month-end automatic Recap + Expense summary email at 21:00 on the last day of month
      const emailCfg = mutableThemeCfg.emailNotifications;
      if (
        emailCfg?.enabled &&
        emailCfg.autoMonthEndRecap !== false &&
        emailProviderReady
      ) {
        const offset = Number.isFinite(emailCfg.timezoneOffsetMinutes)
          ? Number(emailCfg.timezoneOffsetMinutes)
          : 420;
        const localDate = new Date(nowMs + offset * 60_000);
        const year = localDate.getUTCFullYear();
        const month = localDate.getUTCMonth() + 1;
        const day = localDate.getUTCDate();
        const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const monthKey = `${year}-${String(month).padStart(2, "0")}`;
        const { timeHHmm } = toLocalDateAndTime(nowMs, offset);

        const recipients = [
          {
            name: partnerA,
            email: (emailCfg.emails?.gia_huy ?? "").trim().toLowerCase(),
          },
          {
            name: partnerB,
            email: (emailCfg.emails?.thanh_yen ?? "").trim().toLowerCase(),
          },
        ].filter((r, idx, arr) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(r.email) && arr.findIndex((x) => x.email === r.email) === idx);

        if (
          day === lastDayOfMonth &&
          timeHHmm === "21:00" &&
          emailCfg.lastAutoRecapMonth !== monthKey &&
          recipients.length > 0
        ) {
          const nextThemeCfg = {
            ...mutableThemeCfg,
            emailNotifications: {
              ...emailCfg,
              lastAutoRecapMonth: monthKey,
            },
          };
          const { error: markErr } = await admin
            .from("couple_spaces")
            .update({
              theme_config: nextThemeCfg,
              updated_at: new Date().toISOString(),
            })
            .eq("id", sp.id);

          if (!markErr) {
            mutableThemeCfg = nextThemeCfg;
            const monthLabel = `Tháng ${String(month).padStart(2, "0")}/${year}`;
            const expSummary = summarizeMonthExpensesForCron(mutableThemeCfg.expenses, monthKey, partnerA, partnerB);

            const sentOk = await sendSpaceEmailViaProvider({
              recipients,
              subject: `💌 Tổng kết tự động ${monthLabel} · ${partnerA} & ${partnerB}`,
              htmlContent: `<h2>💌 Tổng kết ${monthLabel}</h2><p>${partnerA} & ${partnerB} đã khép lại ${monthLabel} với <strong>${expSummary.count} khoản chi tiêu</strong>, tổng chi: <strong>${expSummary.totalSpent.toLocaleString("vi-VN")}đ</strong>.</p><p><strong>Cân đối hiện tại:</strong> ${expSummary.balanceLine}</p><p>Mở ứng dụng <em>Yêu Mỗi Ngày</em> để nhờ Gemini viết Recap chi tiết vào phòng chat nhé!</p>`,
              textContent: `Tổng kết ${monthLabel}: ${expSummary.count} khoản chi (${expSummary.totalSpent.toLocaleString("vi-VN")}đ). Cân đối: ${expSummary.balanceLine}.`,
            });
            if (sentOk) {
              monthEndEmailSentCount += recipients.length;
            }
          }
        }
      }

      // Month-end automatic Recap + Expense summary via Telegram at 21:00 on the last day of month
      const tgCfg = mutableThemeCfg.telegramNotifications;
      if (tgCfg?.enabled && tgCfg.autoMonthEndRecap !== false && hasTelegramBot) {
        const offset = Number.isFinite(tgCfg.timezoneOffsetMinutes)
          ? Number(tgCfg.timezoneOffsetMinutes)
          : 420;
        const localDate = new Date(nowMs + offset * 60_000);
        const year = localDate.getUTCFullYear();
        const month = localDate.getUTCMonth() + 1;
        const day = localDate.getUTCDate();
        const lastDayOfMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
        const monthKey = `${year}-${String(month).padStart(2, "0")}`;
        const { timeHHmm } = toLocalDateAndTime(nowMs, offset);
        const chatIds = (tgCfg.chatIds ?? []).filter((id) => /^-?\d{5,20}$/.test(String(id).trim()));

        if (
          day === lastDayOfMonth &&
          timeHHmm === "21:00" &&
          tgCfg.lastAutoRecapMonth !== monthKey &&
          chatIds.length > 0
        ) {
          const nextThemeCfg = {
            ...mutableThemeCfg,
            telegramNotifications: {
              ...tgCfg,
              lastAutoRecapMonth: monthKey,
            },
          };
          const { error: markTgErr } = await admin
            .from("couple_spaces")
            .update({
              theme_config: nextThemeCfg,
              updated_at: new Date().toISOString(),
            })
            .eq("id", sp.id);

          if (!markTgErr) {
            mutableThemeCfg = nextThemeCfg;
            const monthLabel = `Tháng ${String(month).padStart(2, "0")}/${year}`;
            const expSummary = summarizeMonthExpensesForCron(mutableThemeCfg.expenses, monthKey, partnerA, partnerB);
            const tgText = [
              `💌 <b>Tổng kết tự động ${monthLabel} · ${partnerA} &amp; ${partnerB}</b>`,
              `🧾 Chi tiêu tháng: <b>${expSummary.totalSpent.toLocaleString("vi-VN")}đ</b> (${expSummary.count} khoản)`,
              `⚖️ Cân đối: <b>${expSummary.balanceLine}</b>`,
              '',
              'Mở ứng dụng <i>Yêu Mỗi Ngày</i> để tạo Recap Gemini gửi vào phòng chat nhé!',
            ].join('\n');
            monthEndTelegramSentCount += await sendSpaceTelegramMessage(chatIds, tgText);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        triggeredCount,
        deepTalkTriggeredCount,
        sentCount,
        monthEndEmailSentCount,
        monthEndTelegramSentCount,
      }),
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
