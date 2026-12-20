import { computeExpenseMonthlySummary, sortAndPruneExpenses } from '../../../../src/services/expenseService';
import { CoupleExpenseEntry } from '../../../../src/types/app';
import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function loadSpaceExpenses(spaceId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from('couple_spaces')
    .select('id, slug, partner_a_name, partner_b_name, theme_config')
    .eq('id', spaceId)
    .single();

  if (error || !data) {
    throw new HttpError(404, 'Không tìm thấy không gian cặp đôi.');
  }

  const rawExpenses =
    ((data.theme_config as { expenses?: CoupleExpenseEntry[] } | null)?.expenses ?? []);
  const expenses = sortAndPruneExpenses(rawExpenses);
  return {
    space: data,
    expenses,
  };
}

export async function handleGetExpenseSummary(ctx: RouteContext): Promise<void> {
  const spaceId = ctx.query.get('spaceId')?.trim();
  if (!spaceId) throw new HttpError(400, 'Thiếu query param spaceId.');

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKey = ctx.query.get('month')?.trim() || defaultMonth;

  const { space, expenses } = await loadSpaceExpenses(spaceId);
  const summary = computeExpenseMonthlySummary(expenses, monthKey);
  const items = expenses.filter((item) => item.date.startsWith(monthKey));

  sendJson(ctx.res, 200, {
    ok: true,
    space: {
      id: space.id,
      slug: space.slug,
      partnerAName: space.partner_a_name,
      partnerBName: space.partner_b_name,
    },
    summary,
    items,
  });
}

export async function handleExportExpenses(ctx: RouteContext): Promise<void> {
  const spaceId = ctx.query.get('spaceId')?.trim();
  if (!spaceId) throw new HttpError(400, 'Thiếu query param spaceId.');

  const monthKey = ctx.query.get('month')?.trim() || '';
  const format = (ctx.query.get('format')?.trim() || 'csv').toLowerCase();

  const { space, expenses } = await loadSpaceExpenses(spaceId);
  const filtered = monthKey ? expenses.filter((item) => item.date.startsWith(monthKey)) : expenses;
  const filenameBase = `expenses-${space.slug}-${monthKey || 'all'}`;

  if (format === 'json') {
    ctx.res.statusCode = 200;
    ctx.res.setHeader('Content-Type', 'application/json; charset=utf-8');
    ctx.res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.json"`);
    ctx.res.end(JSON.stringify({ spaceId: space.id, monthKey: monthKey || 'all', items: filtered }, null, 2));
    return;
  }

  const header = ['id', 'date', 'title', 'amount_vnd', 'category', 'paid_by', 'split_mode', 'settled', 'merchant_name'];
  const rows = filtered.map((item) =>
    [
      escapeCsvCell(item.id),
      escapeCsvCell(item.date),
      escapeCsvCell(item.title),
      escapeCsvCell(item.amount),
      escapeCsvCell(item.category),
      escapeCsvCell(item.paidBy === 'gia_huy' ? space.partner_a_name : space.partner_b_name),
      escapeCsvCell(item.splitMode),
      escapeCsvCell(item.settled ? 'settled' : 'unsettled'),
      escapeCsvCell(item.merchantName),
    ].join(','),
  );

  const csvBody = `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
  ctx.res.statusCode = 200;
  ctx.res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  ctx.res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
  ctx.res.end(csvBody);
}
