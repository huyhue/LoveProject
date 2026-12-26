import {
  isSupabaseConfigured,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../../services/supabaseClient';
import {
  ColleagueDebtEntry,
  DayShiftOverride,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
  ShiftStatus,
  SpaId,
} from '../types/schedule';
import { computeColleagueDebtTotals, formatScheduleVnd } from './colleagueDebtService';
import { computeYear2027MonthlySummaries } from './monthlyStatsService';
import { isOnlineNow } from './scheduleSyncService';

const SCHEDULE_KEY = 'default-2027';

export interface ScheduleAiAction {
  type: 'none' | 'update_day' | 'add_debt';
  date?: string;
  spa?: SpaId;
  status?: ShiftStatus;
  startTime?: string;
  endTime?: string;
  hours?: number;
  payMultiplier?: number;
  colleagueName?: string;
  note?: string;
  debtDirection?: 'owed_to_me' | 'i_owe';
  debtHours?: number;
}

export interface ScheduleAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  model?: string;
  actionSummary?: string;
  createdAt: string;
}

export interface ScheduleAiContextInput {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly selectedMonth: number;
  readonly anchor: ScheduleAnchorConfig;
  readonly debts: readonly ColleagueDebtEntry[];
}

export const SCHEDULE_AI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    action: {
      type: 'OBJECT',
      properties: {
        type: { type: 'STRING', enum: ['none', 'update_day', 'add_debt'] },
        date: { type: 'STRING' },
        spa: { type: 'STRING', enum: ['ONDA', 'ROHA'] },
        status: {
          type: 'STRING',
          enum: ['scheduled', 'off', 'overtime', 'swapped', 'covered_for', 'covered_by'],
        },
        startTime: { type: 'STRING' },
        endTime: { type: 'STRING' },
        hours: { type: 'NUMBER' },
        payMultiplier: { type: 'NUMBER' },
        colleagueName: { type: 'STRING' },
        note: { type: 'STRING' },
        debtDirection: { type: 'STRING', enum: ['owed_to_me', 'i_owe'] },
        debtHours: { type: 'NUMBER' },
      },
      required: ['type'],
    },
  },
  required: ['reply', 'action'],
};

export function parseScheduleAiResponse(rawReply: string): {
  reply: string;
  action: ScheduleAiAction;
} {
  const trimmed = rawReply.trim();
  const cleaned = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned) as {
      reply?: unknown;
      action?: Partial<ScheduleAiAction>;
    };
    if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
      const actionType =
        parsed.action?.type === 'update_day' || parsed.action?.type === 'add_debt'
          ? parsed.action.type
          : 'none';
      return {
        reply: parsed.reply.trim(),
        action: {
          ...parsed.action,
          type: actionType,
        },
      };
    }
  } catch {
    // Fallback to plain text reply when model returns natural prose
  }

  return {
    reply: trimmed,
    action: { type: 'none' },
  };
}

export function buildDayOverrideFromAiAction(
  action: ScheduleAiAction,
): { date: string; override: DayShiftOverride } | null {
  if (action.type !== 'update_day' || !action.date || !/^\d{4}-\d{2}-\d{2}$/.test(action.date)) {
    return null;
  }
  return {
    date: action.date,
    override: {
      date: action.date,
      ...(action.spa ? { spa: action.spa } : {}),
      ...(action.status ? { status: action.status } : {}),
      ...(action.startTime ? { startTime: action.startTime } : {}),
      ...(action.endTime ? { endTime: action.endTime } : {}),
      ...(typeof action.hours === 'number' && action.hours >= 0 ? { hours: action.hours } : {}),
      ...(typeof action.payMultiplier === 'number' && action.payMultiplier > 0
        ? { payMultiplier: action.payMultiplier }
        : {}),
      ...(action.colleagueName ? { colleagueName: action.colleagueName } : {}),
      ...(action.note ? { note: action.note } : {}),
      updatedAt: new Date().toISOString(),
    },
  };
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
    'Hãy trả về JSON đúng schema gồm "reply" (câu trả lời tiếng Việt ngắn gọn, rõ ràng) và "action".',
    'Nếu người dùng chỉ hỏi thông tin: đặt action.type = "none".',
    'Nếu người dùng yêu cầu sửa/đổi ca/thêm tăng ca/bật nhân lương/đổi spa cho một ngày cụ thể (ví dụ "đổi ngày 15/1 sang ROHA", "ngày 20/1 nghỉ", "ngày 8/1 làm giúp chị Lan 6h nhân lương x1.5"): đặt action.type = "update_day", date định dạng YYYY-MM-DD (mặc định năm ' +
      yearLabel +
      ' nếu người dùng không nêu năm), điền các trường thay đổi; nếu có nhắc làm giúp/đổi ca với đồng nghiệp thì điền thêm colleagueName, debtDirection ("owed_to_me" nếu mình làm giúp họ, "i_owe" nếu họ làm giúp mình) và debtHours.',
    'Nếu người dùng chỉ yêu cầu ghi vào sổ nợ đồng nghiệp: đặt action.type = "add_debt" kèm date, colleagueName, debtDirection, debtHours, note.',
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
}): Promise<{ reply: string; action: ScheduleAiAction; model?: string }> {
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
      responseMimeType: 'application/json',
      responseSchema: SCHEDULE_AI_RESPONSE_SCHEMA,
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

  const parsed = parseScheduleAiResponse(data.reply);

  return {
    reply: parsed.reply,
    action: parsed.action,
    model: data.model,
  };
}
