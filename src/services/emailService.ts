import {
  CoupleExpenseEntry,
  EmailNotificationConfig,
  PersonaId,
} from '../types/app';
import {
  ExpenseMonthlySummary,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from './expenseService';
import { MonthlyRecapStats } from './recapService';

export type CoupleEmailEventType =
  | 'monthly_recap'
  | 'expense_added'
  | 'expense_settled_item'
  | 'expense_settled_month'
  | 'test';

export interface CoupleEmailPayload {
  eventType: CoupleEmailEventType;
  subject: string;
  htmlContent: string;
  textContent: string;
}

export const DEFAULT_EMAIL_NOTIFICATION_CONFIG: EmailNotificationConfig = {
  enabled: false,
  emails: {},
  sendOnRecap: true,
  autoMonthEndRecap: true,
  sendOnExpenseAdded: true,
  sendOnExpenseSettled: true,
  timezoneOffsetMinutes: 420,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function normalizeEmailAddress(raw: string | undefined | null): string {
  return (raw ?? '').trim().toLowerCase();
}

export function isValidEmailAddress(raw: string | undefined | null): boolean {
  const clean = normalizeEmailAddress(raw);
  return clean.length > 3 && clean.length <= 254 && EMAIL_REGEX.test(clean);
}

export function mergeEmailNotificationConfig(
  current?: Partial<EmailNotificationConfig>,
  patch?: Partial<EmailNotificationConfig>,
): EmailNotificationConfig {
  const baseEmails = current?.emails ?? {};
  const nextEmails = patch?.emails
    ? {
        gia_huy:
          patch.emails.gia_huy !== undefined
            ? normalizeEmailAddress(patch.emails.gia_huy)
            : normalizeEmailAddress(baseEmails.gia_huy),
        thanh_yen:
          patch.emails.thanh_yen !== undefined
            ? normalizeEmailAddress(patch.emails.thanh_yen)
            : normalizeEmailAddress(baseEmails.thanh_yen),
      }
    : {
        gia_huy: normalizeEmailAddress(baseEmails.gia_huy),
        thanh_yen: normalizeEmailAddress(baseEmails.thanh_yen),
      };

  return {
    ...DEFAULT_EMAIL_NOTIFICATION_CONFIG,
    ...current,
    ...patch,
    emails: nextEmails,
  };
}

export function getConfiguredRecipientEmails(
  config: EmailNotificationConfig | undefined,
  names: { partnerAName: string; partnerBName: string },
): Array<{ persona: PersonaId; name: string; email: string }> {
  if (!config) return [];
  const candidates: Array<{ persona: PersonaId; name: string; email: string }> = [
    {
      persona: 'gia_huy',
      name: names.partnerAName,
      email: normalizeEmailAddress(config.emails?.gia_huy),
    },
    {
      persona: 'thanh_yen',
      name: names.partnerBName,
      email: normalizeEmailAddress(config.emails?.thanh_yen),
    },
  ];
  const seen = new Set<string>();
  return candidates.filter((c) => {
    if (!isValidEmailAddress(c.email) || seen.has(c.email)) return false;
    seen.add(c.email);
    return true;
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapCoupleEmailHtml(params: {
  badge: string;
  heading: string;
  subtitle: string;
  bodyHtml: string;
}): string {
  return `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#160c12;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#fceef2;">
  <div style="max-width:560px;margin:0 auto;background:#24131c;border:1px solid rgba(244,162,158,0.28);border-radius:20px;padding:24px;">
    <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(244,162,158,0.16);color:#f9b8b4;font-size:12px;font-weight:600;">
      ${escapeHtml(params.badge)}
    </div>
    <h1 style="margin:14px 0 6px;font-size:20px;line-height:1.35;color:#ffffff;">
      ${escapeHtml(params.heading)}
    </h1>
    <p style="margin:0 0 18px;font-size:13px;color:#d6b8c4;">
      ${escapeHtml(params.subtitle)}
    </p>
    ${params.bodyHtml}
    <p style="margin:22px 0 0;padding-top:14px;border-top:1px solid rgba(255,255,255,0.1);font-size:11px;color:#9f8590;">
      Email tự động từ không gian riêng <strong>Yêu Mỗi Ngày</strong>.
    </p>
  </div>
</body>
</html>`;
}

function formatBalanceText(
  summary: ExpenseMonthlySummary,
  names: { partnerAName: string; partnerBName: string },
): string {
  if (summary.debtor && summary.creditor && summary.netOwedAmount > 0) {
    const debtorName = summary.debtor === 'gia_huy' ? names.partnerAName : names.partnerBName;
    const creditorName = summary.creditor === 'gia_huy' ? names.partnerAName : names.partnerBName;
    return `${debtorName} cần bù ${creditorName}: ${formatVnd(summary.netOwedAmount)}`;
  }
  return 'Hai bạn đang cân bằng ✨';
}

export function buildMonthlyRecapEmailPayload(params: {
  stats: MonthlyRecapStats;
  summaryText: string;
  expenseSummary?: ExpenseMonthlySummary;
  names: { partnerAName: string; partnerBName: string };
}): CoupleEmailPayload {
  const { stats, summaryText, expenseSummary, names } = params;
  const subject = `💌 Recap ${stats.monthLabel} · ${names.partnerAName} & ${names.partnerBName}`;

  const balanceLine = expenseSummary
    ? formatBalanceText(expenseSummary, names)
    : `Tổng chi tiêu chung: ${formatVnd(stats.expenseTotalAmount)}`;

  const htmlContent = wrapCoupleEmailHtml({
    badge: `Recap ${stats.monthLabel}`,
    heading: `Nhìn lại ${stats.monthLabel} cùng nhau`,
    subtitle: `${names.partnerAName} & ${names.partnerBName} · Ngày thứ ${stats.daysTogether} bên nhau`,
    bodyHtml: `
      <div style="background:rgba(0,0,0,0.28);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:14px;margin-bottom:16px;font-size:14px;line-height:1.6;color:#f8e8ee;">
        ${escapeHtml(summaryText)}
      </div>
      <table style="width:100%;border-collapse:separate;border-spacing:8px;margin:0 -8px;">
        <tr>
          <td style="background:rgba(255,255,255,0.05);border-radius:12px;padding:12px;text-align:center;">
            <div style="font-size:18px;font-weight:700;color:#ffffff;">${stats.totalMessages}</div>
            <div style="font-size:11px;color:#cfb4bf;">Tin nhắn (${escapeHtml(names.partnerAName)}: ${stats.messagesByPersona.gia_huy}, ${escapeHtml(names.partnerBName)}: ${stats.messagesByPersona.thanh_yen})</div>
          </td>
          <td style="background:rgba(255,255,255,0.05);border-radius:12px;padding:12px;text-align:center;">
            <div style="font-size:18px;font-weight:700;color:#ffffff;">${stats.newAlbumTotal}</div>
            <div style="font-size:11px;color:#cfb4bf;">Album mới (${stats.newAlbumPhotos} ảnh · ${stats.newAlbumVideos} video)</div>
          </td>
        </tr>
        <tr>
          <td style="background:rgba(255,255,255,0.05);border-radius:12px;padding:12px;text-align:center;">
            <div style="font-size:18px;font-weight:700;color:#f4a29e;">${escapeHtml(formatVnd(stats.expenseTotalAmount))}</div>
            <div style="font-size:11px;color:#cfb4bf;">Chi tiêu chung (${stats.expenseCount} khoản)</div>
          </td>
          <td style="background:rgba(255,255,255,0.05);border-radius:12px;padding:12px;text-align:center;">
            <div style="font-size:18px;font-weight:700;color:#ffffff;">${stats.memoriesCount}</div>
            <div style="font-size:11px;color:#cfb4bf;">Kỷ niệm & ${stats.dailyNotesCount} lời nhắn</div>
          </td>
        </tr>
      </table>
      <div style="margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(167,243,208,0.1);border:1px solid rgba(167,243,208,0.28);font-size:13px;color:#d1fae5;">
        <strong>Cân đối chi tiêu ${escapeHtml(stats.monthLabel)}:</strong> ${escapeHtml(balanceLine)}
        <br />
        <span style="font-size:12px;color:#a7f3d0;">${escapeHtml(names.partnerAName)} đã trả: ${escapeHtml(formatVnd(stats.expenseByPersona.gia_huy))} · ${escapeHtml(names.partnerBName)} đã trả: ${escapeHtml(formatVnd(stats.expenseByPersona.thanh_yen))}</span>
      </div>
    `,
  });

  const textContent = [
    `Recap ${stats.monthLabel} — ${names.partnerAName} & ${names.partnerBName} (Ngày ${stats.daysTogether})`,
    '',
    summaryText,
    '',
    `- Tin nhắn: ${stats.totalMessages} (${names.partnerAName}: ${stats.messagesByPersona.gia_huy}, ${names.partnerBName}: ${stats.messagesByPersona.thanh_yen})`,
    `- Album mới: ${stats.newAlbumTotal} (${stats.newAlbumPhotos} ảnh, ${stats.newAlbumVideos} video)`,
    `- Chi tiêu chung: ${formatVnd(stats.expenseTotalAmount)} (${stats.expenseCount} khoản)`,
    `- Cân đối chi tiêu: ${balanceLine}`,
  ].join('\n');

  return {
    eventType: 'monthly_recap',
    subject,
    htmlContent,
    textContent,
  };
}

export function buildExpenseEventEmailPayload(params: {
  eventType: 'expense_added' | 'expense_settled_item' | 'expense_settled_month';
  actorPersona: PersonaId;
  expense?: CoupleExpenseEntry;
  monthLabel: string;
  monthlySummary: ExpenseMonthlySummary;
  names: { partnerAName: string; partnerBName: string };
}): CoupleEmailPayload {
  const { eventType, actorPersona, expense, monthLabel, monthlySummary, names } = params;
  const actorName = actorPersona === 'gia_huy' ? names.partnerAName : names.partnerBName;
  const balanceLine = formatBalanceText(monthlySummary, names);

  let badge = 'Sổ chi tiêu hai người';
  let subject = '';
  let heading = '';
  let subtitle = '';
  let detailHtml = '';
  let detailText = '';

  if (eventType === 'expense_settled_month') {
    badge = `Chốt sổ ${monthLabel}`;
    subject = `✅ Đã chốt sổ chi tiêu ${monthLabel} · Tổng ${formatVnd(monthlySummary.totalSpent)}`;
    heading = `${actorName} vừa chốt sổ chi tiêu ${monthLabel}`;
    subtitle = `Toàn bộ ${monthlySummary.count} khoản chi tiêu trong tháng đã được đánh dấu hoàn tất`;
    detailText = `Tổng chi ${monthLabel}: ${formatVnd(monthlySummary.totalSpent)}`;
  } else if (expense) {
    const cat = getExpenseCategoryMeta(expense.category);
    const paidByName = expense.paidBy === 'gia_huy' ? names.partnerAName : names.partnerBName;
    const splitLabel = getExpenseSplitLabel(expense.splitMode);
    const amountText = formatVnd(expense.amount);

    if (eventType === 'expense_settled_item') {
      badge = 'Đã chốt khoản chi';
      subject = `✅ Đã chốt khoản "${expense.title}" (${amountText})`;
      heading = `${actorName} đã đánh dấu đã chốt khoản chi`;
    } else {
      badge = `${cat.emoji} Khoản chi mới`;
      subject = `🧾 Chi tiêu mới: ${expense.title} (${amountText})`;
      heading = `${actorName} vừa ghi khoản chi tiêu mới`;
    }
    subtitle = `${cat.emoji} ${cat.label} · Ngày ${expense.date}`;

    const itemsLine =
      expense.itemsSummary && expense.itemsSummary.length > 0
        ? `<p style="margin:6px 0 0;font-size:12px;color:#cfb4bf;">Món/mục từ hóa đơn: ${escapeHtml(expense.itemsSummary.join(', '))}</p>`
        : '';

    detailHtml = `
      <div style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.1);border-radius:14px;padding:14px;margin-bottom:14px;">
        <div style="font-size:16px;font-weight:700;color:#ffffff;">${escapeHtml(expense.title)}</div>
        <div style="margin-top:4px;font-size:20px;font-weight:700;color:#f4a29e;">${escapeHtml(amountText)}</div>
        <p style="margin:8px 0 0;font-size:13px;color:#e5ced7;">
          Người trả: <strong>${escapeHtml(paidByName)}</strong> · ${escapeHtml(splitLabel)}
        </p>
        ${expense.merchantName ? `<p style="margin:4px 0 0;font-size:12px;color:#cfb4bf;">Địa điểm: ${escapeHtml(expense.merchantName)}</p>` : ''}
        ${itemsLine}
      </div>
    `;
    detailText = `${expense.title} — ${amountText} (${paidByName} trả · ${splitLabel})`;
  }

  const htmlContent = wrapCoupleEmailHtml({
    badge,
    heading,
    subtitle,
    bodyHtml: `
      ${detailHtml}
      <div style="background:rgba(255,255,255,0.05);border-radius:14px;padding:14px;font-size:13px;line-height:1.6;">
        <div style="font-weight:600;color:#ffffff;margin-bottom:6px;">Tổng kết ${escapeHtml(monthLabel)} (${monthlySummary.count} khoản)</div>
        <div>Tổng đã chi: <strong style="color:#f4a29e;">${escapeHtml(formatVnd(monthlySummary.totalSpent))}</strong></div>
        <div>${escapeHtml(names.partnerAName)} trả: <strong>${escapeHtml(formatVnd(monthlySummary.paidByPersona.gia_huy))}</strong> · ${escapeHtml(names.partnerBName)} trả: <strong>${escapeHtml(formatVnd(monthlySummary.paidByPersona.thanh_yen))}</strong></div>
        <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(167,243,208,0.12);color:#d1fae5;">
          Cân đối hiện tại: <strong>${escapeHtml(balanceLine)}</strong>
        </div>
      </div>
    `,
  });

  const textContent = [
    heading,
    detailText,
    `Tổng chi ${monthLabel}: ${formatVnd(monthlySummary.totalSpent)} (${monthlySummary.count} khoản)`,
    `${names.partnerAName}: ${formatVnd(monthlySummary.paidByPersona.gia_huy)} | ${names.partnerBName}: ${formatVnd(monthlySummary.paidByPersona.thanh_yen)}`,
    `Cân đối: ${balanceLine}`,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    eventType,
    subject,
    htmlContent,
    textContent,
  };
}

export function buildTestEmailPayload(names: {
  partnerAName: string;
  partnerBName: string;
}): CoupleEmailPayload {
  const subject = `💌 Kiểm tra kết nối Email · ${names.partnerAName} & ${names.partnerBName}`;
  const htmlContent = wrapCoupleEmailHtml({
    badge: 'Email tự động đã sẵn sàng',
    heading: 'Kết nối gửi Email cho hai bạn thành công!',
    subtitle: `${names.partnerAName} & ${names.partnerBName} · Yêu Mỗi Ngày`,
    bodyHtml: `
      <p style="margin:0;font-size:14px;line-height:1.6;color:#f8e8ee;">
        Từ giờ, mỗi khi có <strong>Recap cuối tháng</strong> hoặc thay đổi trong <strong>Quản lý chi tiêu</strong> (thêm khoản chi mới, chốt sổ), hệ thống sẽ tự động gửi thông báo chi tiết về email của cả hai bạn.
      </p>
    `,
  });
  const textContent =
    'Kết nối gửi Email cho hai bạn thành công! Hệ thống sẽ tự động gửi email khi có Recap cuối tháng hoặc cập nhật trong Quản lý chi tiêu.';

  return {
    eventType: 'test',
    subject,
    htmlContent,
    textContent,
  };
}
