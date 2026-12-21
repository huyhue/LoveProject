import { RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';
import { getAdminSystemHealth } from '../services/healthService';

async function countTable(table: string): Promise<number> {
  const admin = getSupabaseAdminClient();
  const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true });
  if (error) return 0;
  return count ?? 0;
}

export async function handleGetOverview(ctx: RouteContext): Promise<void> {
  const admin = getSupabaseAdminClient();
  const [
    spacesCount,
    memoriesCount,
    albumMediaCount,
    chatMessagesCount,
    pushSubscriptionsCount,
    remindersCount,
    spacesRes,
  ] = await Promise.all([
    countTable('couple_spaces'),
    countTable('memories'),
    countTable('album_media'),
    countTable('love_chat_messages'),
    countTable('push_subscriptions'),
    countTable('love_reminders'),
    admin.from('couple_spaces').select('id, theme_config'),
  ]);

  let totalExpensesCount = 0;
  let totalExpensesAmount = 0;
  for (const row of spacesRes.data ?? []) {
    const expenses = (row.theme_config as { expenses?: Array<{ amount?: number }> } | null)?.expenses ?? [];
    for (const exp of expenses) {
      const amt = Number(exp.amount ?? 0);
      if (Number.isFinite(amt) && amt > 0) {
        totalExpensesCount += 1;
        totalExpensesAmount += Math.round(amt);
      }
    }
  }

  sendJson(ctx.res, 200, {
    ok: true,
    overview: {
      spacesCount,
      memoriesCount,
      albumMediaCount,
      chatMessagesCount,
      pushSubscriptionsCount,
      remindersCount,
      totalExpensesCount,
      totalExpensesAmount,
    },
  });
}

export async function handleGetHealth(ctx: RouteContext): Promise<void> {
  const health = await getAdminSystemHealth();
  sendJson(ctx.res, 200, { ok: true, health });
}

function buildRecentMonths(count: number): string[] {
  const now = new Date();
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return list;
}

function buildRecentDays(count: number): string[] {
  const now = new Date();
  const list: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 86400000);
    list.push(d.toISOString().slice(0, 10));
  }
  return list;
}

export async function handleGetAnalytics(ctx: RouteContext): Promise<void> {
  const admin = getSupabaseAdminClient();
  const months = buildRecentMonths(6);
  const days = buildRecentDays(30);
  const earliestMonthIso = `${months[0]}-01T00:00:00.000Z`;

  const [chatRes, memRes, mediaRes, spacesRes, auditRes] = await Promise.all([
    admin.from('love_chat_messages').select('created_at').gte('created_at', earliestMonthIso),
    admin.from('memories').select('created_at').gte('created_at', earliestMonthIso),
    admin
      .from('album_media')
      .select('created_at, file_size_bytes')
      .gte('created_at', earliestMonthIso),
    admin.from('couple_spaces').select('id, theme_config'),
    admin
      .from('admin_audit_logs')
      .select('id, admin_email, action, target_resource, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  const monthMap = new Map(
    months.map((m) => [
      m,
      {
        monthKey: m,
        label: `${m.slice(5)}/${m.slice(2, 4)}`,
        messages: 0,
        memories: 0,
        mediaCount: 0,
        mediaBytes: 0,
        expensesAmount: 0,
      },
    ]),
  );

  const dayMap = new Map(
    days.map((d) => [d, { date: d, messages: 0, memories: 0 }]),
  );

  for (const row of chatRes.data ?? []) {
    const iso = String((row as { created_at?: string }).created_at ?? '');
    const mKey = iso.slice(0, 7);
    const dKey = iso.slice(0, 10);
    const mEntry = monthMap.get(mKey);
    if (mEntry) mEntry.messages += 1;
    const dEntry = dayMap.get(dKey);
    if (dEntry) dEntry.messages += 1;
  }

  for (const row of memRes.data ?? []) {
    const iso = String((row as { created_at?: string }).created_at ?? '');
    const mKey = iso.slice(0, 7);
    const dKey = iso.slice(0, 10);
    const mEntry = monthMap.get(mKey);
    if (mEntry) mEntry.memories += 1;
    const dEntry = dayMap.get(dKey);
    if (dEntry) dEntry.memories += 1;
  }

  for (const row of mediaRes.data ?? []) {
    const typed = row as { created_at?: string; file_size_bytes?: number };
    const mKey = String(typed.created_at ?? '').slice(0, 7);
    const mEntry = monthMap.get(mKey);
    if (mEntry) {
      mEntry.mediaCount += 1;
      mEntry.mediaBytes += Number(typed.file_size_bytes ?? 0) || 0;
    }
  }

  const categoryMap = new Map<string, number>();
  for (const row of spacesRes.data ?? []) {
    const expenses =
      (row.theme_config as {
        expenses?: Array<{ date?: string; amount?: number; category?: string }>;
      } | null)?.expenses ?? [];
    for (const exp of expenses) {
      const amt = Number(exp.amount ?? 0);
      if (!Number.isFinite(amt) || amt <= 0) continue;
      const mKey = String(exp.date ?? '').slice(0, 7);
      const mEntry = monthMap.get(mKey);
      if (mEntry) mEntry.expensesAmount += Math.round(amt);
      const cat = String(exp.category || 'other');
      categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + Math.round(amt));
    }
  }

  const expenseCategories = Array.from(categoryMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  sendJson(ctx.res, 200, {
    ok: true,
    analytics: {
      monthlySeries: Array.from(monthMap.values()),
      dailyActivity30d: Array.from(dayMap.values()),
      expenseCategories,
      recentActivity: auditRes.data ?? [],
    },
  });
}
