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
