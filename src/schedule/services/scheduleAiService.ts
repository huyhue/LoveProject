import {
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../../services/supabaseClient';
import {
  ColleagueDebtEntry,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
} from '../types/schedule';
import {
  computeColleagueDebtTotals,
  formatScheduleVnd,
} from './colleagueDebtService';
import { computeYear2027MonthlySummaries } from './monthlyStatsService';
import { isOnlineNow } from './scheduleSyncService';

const SCHEDULE_KEY = 'default-2027';

export interface ScheduleAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
  createdAt: string;
}

export interface ScheduleAiContextInput {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly selectedMonth: number;
  readonly anchor: ScheduleAnchorConfig;
  readonly debts: readonly ColleagueDebtEntry[];
}

export function buildScheduleAiContext(input: ScheduleAiContextInput): string {
  const { allDays, selectedMonth, anchor, debts } = input;
  const yearLabel = allDays[0]?.date.slice(0, 4) || '2027';
  const summaries = computeYear2027MonthlySummaries(allDays);
  const yearShifts = summaries.reduce((acc, s) => acc + s.totalShifts, 0);
  const yearHours = Number(summaries.reduce((acc, s) => acc + s.totalHours, 0).toFixed(2));
  const yearEffective = Number(
    summaries.reduce((acc, s) => acc + s.effectiveHours, 0).toFixed(2),
  );
  const yearOnda = Number(summaries.reduce((acc, s) => acc + s.ondaHours, 0).toFixed(2));
  const yearRoha = Number(summaries.reduce((acc, s) => acc + s.rohaHours, 0).toFixed(2));

  const monthLines = summaries.map(
    (s) =>
      `- Tháng ${s.month}/${yearLabel}: ${s.totalShifts} ca, ${s.totalHours}h thực tế (ONDA ${s.ondaHours}h, ROHA ${s.rohaHours}h), quy đổi hệ số ${s.effectiveHours}h`,
  );

  const selectedMonthDays = allDays
    .filter((d) => d.month === selectedMonth && d.status !== 'off' && d.hours > 0)
    .map((d) => {
      const segInfo =
        d.segments.length > 0
          ? d.segments
              .map((seg) => `${seg.spa ?? d.spa} ${seg.startTime}-${seg.endTime} (${seg.hours}h)`)
              .join(' + ')
          : `${d.spa} ${d.startTime}-${d.endTime} (${d.hours}h)`;
      const mult = d.payMultiplier !== 1 ? `, hệ số x${d.payMultiplier}` : '';
      const colleague = d.colleagueName ? `, đồng nghiệp: ${d.colleagueName}` : '';
      const note = d.note ? `, ghi chú: ${d.note}` : '';
      const weekdayLabel = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.dayOfWeek] ?? '';
      return `  * ${d.date} (${weekdayLabel}): ${segInfo}${mult}${colleague}${note}`;
    });

  const specialDays = allDays
    .filter(
      (d) =>
        d.isOverridden ||
        d.payMultiplier > 1 ||
        Boolean(d.note) ||
        Boolean(d.colleagueName) ||
        d.segments.length > 1,
    )
    .slice(0, 60)
    .map((d) => {
      const status = d.status === 'off' ? 'Nghỉ' : `${d.spa} ${d.hours}h`;
      const mult = d.payMultiplier !== 1 ? ` x${d.payMultiplier}` : '';
      const colleague = d.colleagueName ? ` [${d.colleagueName}]` : '';
      const note = d.note ? ` (${d.note})` : '';
      return `  * ${d.date}: ${status}${mult}${colleague}${note}`;
    });

  const debtTotals = computeColleagueDebtTotals(debts);
  const debtLines =
    debtTotals.byColleague.length === 0
      ? ['- Chưa có khoản nợ đồng nghiệp nào.']
      : debtTotals.byColleague.map((b) => {
          const status =
            b.netAmountVnd > 0
              ? `Đồng nghiệp nợ bạn ${b.netHours}h (${formatScheduleVnd(b.netAmountVnd)})`
              : b.netAmountVnd < 0
                ? `Bạn nợ đồng nghiệp ${Math.abs(b.netHours)}h (${formatScheduleVnd(Math.abs(b.netAmountVnd))})`
                : 'Đã cân bằng (0đ)';
          return `- ${b.colleagueName}: ${status}`;
        });

  return [
    `Bạn là Trợ lý Gemini AI chuyên trách về Lịch làm việc năm ${yearLabel} (ONDA & ROHA Spa).`,
    'Hãy trả lời ngắn gọn, chính xác, thân thiện bằng tiếng Việt dựa trên dữ liệu thực tế dưới đây. Nếu người dùng hỏi ngoài lịch làm việc, vẫn hỗ trợ bình thường.',
    '',
    'QUY TẮC MẶC ĐỊNH:',
    `- Tuần 1 bắt đầu tại: ${anchor.firstWeekSpa}, các tuần sau luân phiên ONDA ↔ ROHA.`,
    `- Ca Vàng: 6h (17:30–23:30), Ca Đỏ: 10h (07:00–17:00). Đơn giá nợ đồng nghiệp: ${anchor.hourlyDebtRateVnd.toLocaleString('vi-VN')}đ/giờ.`,
    '',
    `TỔNG QUAN CẢ NĂM ${yearLabel}: ${yearShifts} ca | ${yearHours}h thực tế | Hệ số ${yearEffective}h | ONDA ${yearOnda}h | ROHA ${yearRoha}h`,
    ...monthLines,
    '',
    `CHI TIẾT THÁNG ĐANG XEM (Tháng ${selectedMonth}/${yearLabel}):`,
    ...(selectedMonthDays.length > 0 ? selectedMonthDays : ['  * Không có ca làm nào.']),
    '',
    'CÁC NGÀY CÓ GHI CHÚ / NHÂN LƯƠNG / CHỈNH SỬA / CA GÃY:',
    ...(specialDays.length > 0 ? specialDays : ['  * Chưa có ngày chỉnh sửa đặc biệt.']),
    '',
    'SỔ NỢ ĐỒNG NGHIỆP (40.000đ/giờ):',
    ...debtLines,
  ].join('\n');
}

export async function askScheduleGemini(params: {
  question: string;
  history: readonly ScheduleAiMessage[];
  context: ScheduleAiContextInput;
}): Promise<{ reply: string; model?: string }> {
  const question = params.question.trim();
  if (!question) {
    throw new Error('Vui lòng nhập câu hỏi.');
  }
  if (!isOnlineNow()) {
    throw new Error('Đang ngoại tuyến (Offline). Cần kết nối mạng để hỏi Gemini AI.');
  }
  if (!isSupabaseConfigured()) {
    throw new Error('Chưa cấu hình Supabase cho Gemini AI.');
  }

  const systemInstructionOverride = buildScheduleAiContext(params.context);
  const history = params.history.slice(-10).map((m) => ({
    role: m.role,
    text: m.text,
  }));

  const response = await fetch(`${SUPABASE_URL}/functions/v1/gemini-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      scheduleKey: SCHEDULE_KEY,
      prompt: question,
      senderName: 'Bạn',
      history,
      systemInstructionOverride,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    ok?: boolean;
    reply?: string;
    model?: string;
    error?: string;
  };

  if (!response.ok || !data.reply) {
    throw new Error(data.error || `Gemini AI trả về lỗi (${response.status}).`);
  }

  return {
    reply: data.reply,
    model: data.model,
  };
}
