import {
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../../services/supabaseClient';
import { GeneratedWorkDay } from '../types/schedule';
import {
  buildSchedulePdfHtml,
  computeMonthlySummary,
  computeYear2027MonthlySummaries,
} from './monthlyStatsService';
import { isOnlineNow } from './scheduleSyncService';

export const DEFAULT_SCHEDULE_EMAIL_RECIPIENTS = [
  'tpgiahuy5@gmail.com',
  'tranthithanhyen2208@gmail.com',
] as const;

const SCHEDULE_KEY = 'default-2027';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export interface ScheduleEmailPayload {
  subject: string;
  htmlContent: string;
  textContent: string;
}

export interface SendScheduleEmailParams {
  days: readonly GeneratedWorkDay[];
  monthFilter?: number;
  recipients?: readonly string[] | string;
}

export interface SendScheduleEmailResult {
  ok: boolean;
  sentCount: number;
  recipients: string[];
  provider?: string;
}

export function parseScheduleRecipients(raw: readonly string[] | string | undefined): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[\s,;]+/)
      : [...DEFAULT_SCHEDULE_EMAIL_RECIPIENTS];

  const seen = new Set<string>();
  const valid: string[] = [];
  for (const item of list) {
    const clean = item.trim().toLowerCase();
    if (!clean || !EMAIL_REGEX.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    valid.push(clean);
  }
  return valid;
}

export function buildScheduleEmailPayload(
  days: readonly GeneratedWorkDay[],
  monthFilter?: number,
): ScheduleEmailPayload {
  const yearLabel = days[0]?.date.slice(0, 4) || '2027';
  const isSingleMonth = typeof monthFilter === 'number' && monthFilter >= 1 && monthFilter <= 12;
  const subject = isSingleMonth
    ? `Lịch làm việc Tháng ${monthFilter}/${yearLabel} — ONDA & ROHA Spa`
    : `Tổng hợp Lịch làm việc Cả năm ${yearLabel} — ONDA & ROHA Spa`;

  const htmlContent = buildSchedulePdfHtml(days, monthFilter);

  if (isSingleMonth) {
    const summary = computeMonthlySummary(days, monthFilter);
    const textContent = [
      subject,
      `Số ca: ${summary.totalShifts} ca`,
      `Tổng giờ thực tế: ${summary.totalHours}h`,
      `Giờ quy đổi hệ số: ${summary.effectiveHours}h`,
      `ONDA Spa: ${summary.ondaHours}h | ROHA Spa: ${summary.rohaHours}h`,
    ].join('\n');
    return { subject, htmlContent, textContent };
  }

  const summaries = computeYear2027MonthlySummaries(days);
  const totalShifts = summaries.reduce((acc, item) => acc + item.totalShifts, 0);
  const totalHours = Number(summaries.reduce((acc, item) => acc + item.totalHours, 0).toFixed(2));
  const totalWeighted = Number(summaries.reduce((acc, item) => acc + item.effectiveHours, 0).toFixed(2));
  const ondaHours = Number(summaries.reduce((acc, item) => acc + item.ondaHours, 0).toFixed(2));
  const rohaHours = Number(summaries.reduce((acc, item) => acc + item.rohaHours, 0).toFixed(2));

  const lines = [
    subject,
    `Tổng ca: ${totalShifts} ca | Tổng giờ thực tế: ${totalHours}h | Quy đổi hệ số: ${totalWeighted}h`,
    `ONDA Spa: ${ondaHours}h | ROHA Spa: ${rohaHours}h`,
    '',
    ...summaries.map(
      (s) =>
        `Tháng ${s.month}/${yearLabel}: ${s.totalShifts} ca | ${s.totalHours}h (ONDA ${s.ondaHours}h · ROHA ${s.rohaHours}h) | Hệ số ${s.effectiveHours}h`,
    ),
  ];

  return {
    subject,
    htmlContent,
    textContent: lines.join('\n'),
  };
}

export async function sendScheduleReportEmail(
  params: SendScheduleEmailParams,
): Promise<SendScheduleEmailResult> {
  if (!isOnlineNow()) {
    throw new Error('Đang ngoại tuyến (Offline). Vui lòng kết nối mạng để gửi email.');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Chưa cấu hình Supabase để gửi email.');
  }

  const recipients = parseScheduleRecipients(params.recipients);
  if (recipients.length === 0) {
    throw new Error('Vui lòng nhập ít nhất 1 địa chỉ email hợp lệ.');
  }

  const payload = buildScheduleEmailPayload(params.days, params.monthFilter);

  const response = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      scheduleKey: SCHEDULE_KEY,
      eventType: 'schedule_report',
      recipients: recipients.map((email) => ({ email })),
      subject: payload.subject,
      htmlContent: payload.htmlContent,
      textContent: payload.textContent,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    sentCount?: number;
    provider?: string;
    error?: string;
  };

  if (!response.ok || !data.ok) {
    throw new Error(data.error || `Không thể gửi email (${response.status}).`);
  }

  return {
    ok: true,
    sentCount: data.sentCount ?? recipients.length,
    recipients,
    provider: data.provider,
  };
}
