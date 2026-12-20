import {
  CoupleExpenseEntry,
  PersonaId,
  TelegramNotificationConfig,
} from '../types/app';
import {
  ExpenseMonthlySummary,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from './expenseService';
import { MonthlyRecapStats } from './recapService';

export type CoupleTelegramEventType =
  | 'monthly_recap'
  | 'expense_added'
  | 'expense_settled_item'
  | 'expense_settled_month'
  | 'test';

export const DEFAULT_TELEGRAM_NOTIFICATION_CONFIG: TelegramNotificationConfig = {
  enabled: false,
  chatIds: [],
  sendOnRecap: true,
  autoMonthEndRecap: true,
  sendOnExpenseAdded: true,
  sendOnExpenseSettled: true,
  timezoneOffsetMinutes: 420,
};

const TELEGRAM_CHAT_ID_REGEX = /^-?\d{5,20}$/;

export function isValidTelegramChatId(raw: string): boolean {
  return TELEGRAM_CHAT_ID_REGEX.test(raw.trim());
}

export function parseTelegramChatIds(raw: string | readonly string[] | undefined): string[] {
  const parts = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[\s,;]+/)
      : [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const part of parts) {
    const id = String(part).trim();
    if (!id || !isValidTelegramChatId(id) || seen.has(id)) continue;
    seen.add(id);
    clean.push(id);
    if (clean.length >= 6) break;
  }
  return clean;
}

export function mergeTelegramNotificationConfig(
  current?: Partial<TelegramNotificationConfig>,
  patch?: Partial<TelegramNotificationConfig>,
): TelegramNotificationConfig {
  const nextChatIds =
    patch?.chatIds !== undefined
      ? parseTelegramChatIds(patch.chatIds)
      : parseTelegramChatIds(current?.chatIds);

  return {
    ...DEFAULT_TELEGRAM_NOTIFICATION_CONFIG,
    ...current,
    ...patch,
    chatIds: nextChatIds,
  };
}

export function escapeTelegramHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatTelegramBalanceLine(
  summary: ExpenseMonthlySummary,
  names: { partnerAName: string; partnerBName: string },
): string {
  if (summary.debtor && summary.creditor && summary.netOwedAmount > 0) {
    const debtorName = summary.debtor === 'gia_huy' ? names.partnerAName : names.partnerBName;
    const creditorName = summary.creditor === 'gia_huy' ? names.partnerAName : names.partnerBName;
    return `${escapeTelegramHtml(debtorName)} cần bù ${escapeTelegramHtml(creditorName)}: <b>${escapeTelegramHtml(formatVnd(summary.netOwedAmount))}</b>`;
  }
  return 'Hai bạn đang cân bằng ✨';
}

export function buildMonthlyRecapTelegramMessage(params: {
  stats: MonthlyRecapStats;
  summaryText: string;
  expenseSummary?: ExpenseMonthlySummary;
  names: { partnerAName: string; partnerBName: string };
}): string {
  const { stats, summaryText, expenseSummary, names } = params;
  const lines = [
    `💌 <b>Recap ${escapeTelegramHtml(stats.monthLabel)} · ${escapeTelegramHtml(names.partnerAName)} &amp; ${escapeTelegramHtml(names.partnerBName)}</b>`,
    `<i>Ngày thứ ${stats.daysTogether} bên nhau</i>`,
    '',
    escapeTelegramHtml(summaryText),
    '',
    `💬 Tin nhắn: <b>${stats.totalMessages}</b> (${escapeTelegramHtml(names.partnerAName)}: ${stats.messagesByPersona.gia_huy} · ${escapeTelegramHtml(names.partnerBName)}: ${stats.messagesByPersona.thanh_yen})`,
    `📸 Album mới: <b>${stats.newAlbumTotal}</b> (${stats.newAlbumPhotos} ảnh · ${stats.newAlbumVideos} video)`,
    `🧾 Chi tiêu chung: <b>${escapeTelegramHtml(formatVnd(stats.expenseTotalAmount))}</b> (${stats.expenseCount} khoản)`,
    `   • ${escapeTelegramHtml(names.partnerAName)} trả: ${escapeTelegramHtml(formatVnd(stats.expenseByPersona.gia_huy))} | ${escapeTelegramHtml(names.partnerBName)} trả: ${escapeTelegramHtml(formatVnd(stats.expenseByPersona.thanh_yen))}`,
  ];

  if (expenseSummary) {
    lines.push(`⚖️ Cân đối: ${formatTelegramBalanceLine(expenseSummary, names)}`);
  }

  return lines.join('\n');
}

export function buildExpenseEventTelegramMessage(params: {
  eventType: 'expense_added' | 'expense_settled_item' | 'expense_settled_month';
  actorPersona: PersonaId;
  expense?: CoupleExpenseEntry;
  monthLabel: string;
  monthlySummary: ExpenseMonthlySummary;
  names: { partnerAName: string; partnerBName: string };
}): string {
  const { eventType, actorPersona, expense, monthLabel, monthlySummary, names } = params;
  const actorName = actorPersona === 'gia_huy' ? names.partnerAName : names.partnerBName;
  const balanceLine = formatTelegramBalanceLine(monthlySummary, names);

  const lines: string[] = [];
  if (eventType === 'expense_settled_month') {
    lines.push(`✅ <b>${escapeTelegramHtml(actorName)} vừa chốt sổ chi tiêu ${escapeTelegramHtml(monthLabel)}</b>`);
  } else if (expense) {
    const cat = getExpenseCategoryMeta(expense.category);
    const paidByName = expense.paidBy === 'gia_huy' ? names.partnerAName : names.partnerBName;
    const splitLabel = getExpenseSplitLabel(expense.splitMode);
    const header =
      eventType === 'expense_settled_item'
        ? `✅ <b>${escapeTelegramHtml(actorName)} đã chốt khoản chi</b>`
        : `${cat.emoji} <b>Chi tiêu mới từ ${escapeTelegramHtml(actorName)}</b>`;

    lines.push(header);
    lines.push(`• Khoản chi: <b>${escapeTelegramHtml(expense.title)}</b>`);
    lines.push(`• Số tiền: <b>${escapeTelegramHtml(formatVnd(expense.amount))}</b> (${escapeTelegramHtml(paidByName)} trả · ${escapeTelegramHtml(splitLabel)})`);
    lines.push(`• Ngày: ${escapeTelegramHtml(expense.date)} · ${escapeTelegramHtml(cat.label)}`);
    if (expense.merchantName) {
      lines.push(`• Địa điểm: ${escapeTelegramHtml(expense.merchantName)}`);
    }
    if (expense.itemsSummary && expense.itemsSummary.length > 0) {
      lines.push(`• Món trên bill: ${escapeTelegramHtml(expense.itemsSummary.join(', '))}`);
    }
  }

  lines.push('');
  lines.push(`📊 <b>Tổng kết ${escapeTelegramHtml(monthLabel)}</b> (${monthlySummary.count} khoản): <b>${escapeTelegramHtml(formatVnd(monthlySummary.totalSpent))}</b>`);
  lines.push(`⚖️ Cân đối: ${balanceLine}`);

  return lines.join('\n');
}

export function buildTestTelegramMessage(names: {
  partnerAName: string;
  partnerBName: string;
}): string {
  return [
    `🤖 <b>Kết nối Telegram Bot thành công!</b>`,
    `Không gian: <b>${escapeTelegramHtml(names.partnerAName)} &amp; ${escapeTelegramHtml(names.partnerBName)}</b>`,
    '',
    'Từ giờ, hệ thống sẽ tự động nhắn về Telegram cho bạn ngay khi có <b>Recap cuối tháng</b> hoặc thay đổi trong <b>Quản lý chi tiêu</b> (thêm khoản chi, chốt sổ).',
  ].join('\n');
}
