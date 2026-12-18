import { LoveAppState, PersonaId } from '../types/app';
import { calculateDaysTogether, getLocalDateKey, parseDateKeyParts } from './dateCalculator';
import { computeExpenseMonthlySummary, formatVnd } from './expenseService';

export interface MonthlyRecapStats {
  readonly monthKey: string; // YYYY-MM
  readonly monthLabel: string; // Tháng 12/2026
  readonly totalMessages: number;
  readonly messagesByPersona: Record<PersonaId, number>;
  readonly nudgeCount: number;
  readonly chatImageCount: number;
  readonly newAlbumTotal: number;
  readonly newAlbumPhotos: number;
  readonly newAlbumVideos: number;
  readonly expenseCount: number;
  readonly expenseTotalAmount: number;
  readonly expenseByPersona: Record<PersonaId, number>;
  readonly memoriesCount: number;
  readonly memoryTitles: readonly string[];
  readonly dailyNotesCount: number;
  readonly daysTogether: number;
}

const CARD_PREFIX = '[[LOVE_CARD]]';

export function getLocalMonthKey(date: Date = new Date()): string {
  return getLocalDateKey(date).slice(0, 7);
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const m = Number(mStr);
  const y = Number(yStr);
  if (!Number.isFinite(m) || !Number.isFinite(y)) return monthKey;
  return `Tháng ${String(m).padStart(2, '0')}/${y}`;
}

function toMonthKeySafe(isoOrDate?: string): string | null {
  if (!isoOrDate) return null;
  if (/^\d{4}-\d{2}/.test(isoOrDate) && isoOrDate.length <= 10) {
    return isoOrDate.slice(0, 7);
  }
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return getLocalMonthKey(parsed);
}

/**
 * Computes couple activity statistics for a given YYYY-MM month.
 */
export function computeMonthlyRecap(
  state: LoveAppState,
  monthKey: string,
  now: Date = new Date(),
): MonthlyRecapStats {
  let totalMessages = 0;
  let nudgeCount = 0;
  let chatImageCount = 0;
  const messagesByPersona: Record<PersonaId, number> = {
    gia_huy: 0,
    thanh_yen: 0,
  };

  for (const msg of state.chatMessages ?? []) {
    if (toMonthKeySafe(msg.createdAt) !== monthKey) continue;

    let cardKind: string | null = null;

    if (msg.messageType === 'text' && msg.content.startsWith(CARD_PREFIX)) {
      try {
        const parsed = JSON.parse(msg.content.slice(CARD_PREFIX.length)) as {
          kind?: string;
        };
        cardKind = parsed.kind ?? null;
      } catch {
        cardKind = null;
      }
    }

    // Count human couple messages (exclude generated AI/recap system cards)
    if (cardKind !== 'ai_gemini' && cardKind !== 'monthly_recap') {
      totalMessages += 1;
      messagesByPersona[msg.sender] = (messagesByPersona[msg.sender] ?? 0) + 1;
      if (msg.messageType === 'nudge') nudgeCount += 1;
      if (msg.messageType === 'image' || msg.mediaUrl) chatImageCount += 1;
    }
  }

  let newAlbumPhotos = 0;
  let newAlbumVideos = 0;
  for (const item of state.albumMedia ?? []) {
    if (toMonthKeySafe(item.createdAt) !== monthKey) continue;
    if (item.mediaType === 'video') {
      newAlbumVideos += 1;
    } else {
      newAlbumPhotos += 1;
    }
  }

  const memoryTitles: string[] = [];
  for (const mem of state.memories ?? []) {
    if (mem.date.startsWith(monthKey)) {
      memoryTitles.push(mem.title);
    }
  }

  let dailyNotesCount = 0;
  for (const [dateKey, record] of Object.entries(state.dailyLogs ?? {})) {
    if (dateKey.startsWith(monthKey)) {
      dailyNotesCount += record.notes?.length ?? 0;
    }
  }

  const expenseSummary = computeExpenseMonthlySummary(state.theme.expenses ?? [], monthKey);

  return {
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    totalMessages,
    messagesByPersona,
    nudgeCount,
    chatImageCount,
    newAlbumTotal: newAlbumPhotos + newAlbumVideos,
    newAlbumPhotos,
    newAlbumVideos,
    expenseCount: expenseSummary.count,
    expenseTotalAmount: expenseSummary.totalSpent,
    expenseByPersona: expenseSummary.paidByPersona,
    memoriesCount: memoryTitles.length,
    memoryTitles,
    dailyNotesCount,
    daysTogether: calculateDaysTogether(state.profile.startDate, now),
  };
}

/**
 * Returns selectable YYYY-MM months sorted newest first (always includes current & previous month).
 */
export function listAvailableRecapMonths(
  state: LoveAppState,
  now: Date = new Date(),
): string[] {
  const currentMonth = getLocalMonthKey(now);
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = getLocalMonthKey(prevDate);

  const months = new Set<string>([currentMonth, prevMonth]);

  for (const msg of state.chatMessages ?? []) {
    const mk = toMonthKeySafe(msg.createdAt);
    if (mk && mk <= currentMonth) months.add(mk);
  }
  for (const media of state.albumMedia ?? []) {
    const mk = toMonthKeySafe(media.createdAt);
    if (mk && mk <= currentMonth) months.add(mk);
  }
  for (const mem of state.memories ?? []) {
    const mk = toMonthKeySafe(mem.date);
    if (mk && mk <= currentMonth) months.add(mk);
  }
  for (const exp of state.theme.expenses ?? []) {
    const mk = toMonthKeySafe(exp.date);
    if (mk && mk <= currentMonth) months.add(mk);
  }

  return Array.from(months).sort((a, b) => b.localeCompare(a)).slice(0, 12);
}

/**
 * Checks if today is either an anniversary day-of-month or in the last 3 days of the month.
 */
export function isRecapHighlightWindow(startDate: string, now: Date = new Date()): boolean {
  const start = parseDateKeyParts(startDate);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const isEndOfMonth = now.getDate() >= daysInMonth - 2;
  const isMonthlyAnniversary = now.getDate() === start.day;
  return isEndOfMonth || isMonthlyAnniversary;
}

export function buildMonthlyRecapGeminiPrompt(
  stats: MonthlyRecapStats,
  names: { partnerAName: string; partnerBName: string },
): string {
  const expenseDisplay =
    stats.expenseCount > 0
      ? `${formatVnd(stats.expenseTotalAmount)} (${stats.expenseCount} khoản chi chung — ${names.partnerAName}: ${formatVnd(stats.expenseByPersona.gia_huy)}, ${names.partnerBName}: ${formatVnd(stats.expenseByPersona.thanh_yen)})`
      : '0đ (chưa ghi khoản chi tiêu nào trong tháng)';

  const memoriesText =
    stats.memoryTitles.length > 0
      ? stats.memoryTitles.slice(0, 4).join(', ')
      : 'chưa ghi kỷ niệm mới trong mục Kỷ niệm';

  return [
    `Hãy viết đúng 1 đoạn văn tổng kết kỷ niệm ${stats.monthLabel} thật ấm áp, tự nhiên, tình cảm (khoảng 3-4 câu tiếng Việt, không dùng markdown phức tạp) cho cặp đôi ${names.partnerAName} và ${names.partnerBName}.`,
    `Số liệu thực tế trong ${stats.monthLabel} (hiện đã bên nhau ${stats.daysTogether} ngày):`,
    `- Tổng tin nhắn hai bạn đã gửi: ${stats.totalMessages} tin (${names.partnerAName}: ${stats.messagesByPersona.gia_huy}, ${names.partnerBName}: ${stats.messagesByPersona.thanh_yen}; có ${stats.nudgeCount} lần Ping nhớ bạn).`,
    `- Album mới: ${stats.newAlbumTotal} mục (${stats.newAlbumPhotos} ảnh, ${stats.newAlbumVideos} video ngắn).`,
    `- Chi tiêu chung trong tháng: ${expenseDisplay}.`,
    `- Kỷ niệm & lời nhắn: ${stats.memoriesCount} kỷ niệm (${memoriesText}) và ${stats.dailyNotesCount} lời nhắn hằng ngày.`,
    'Hãy nhắc khéo các con số nổi bật một cách đáng yêu và gửi lời chúc cho tháng mới bên nhau.',
  ].join('\n');
}

export function buildMonthlyRecapFallbackSummary(
  stats: MonthlyRecapStats,
  names: { partnerAName: string; partnerBName: string },
): string {
  const expensePhrase =
    stats.expenseCount > 0
      ? `cùng ${stats.expenseCount} khoản chi chung (${formatVnd(stats.expenseTotalAmount)})`
      : 'nhiều khoảnh khắc giản dị';
  const albumPhrase =
    stats.newAlbumTotal > 0
      ? `${stats.newAlbumTotal} khoảnh khắc mới trong Album`
      : 'thêm nhiều kỷ niệm đáng nhớ';

  return `${stats.monthLabel} đánh dấu chặng đường ${stats.daysTogether} ngày của ${names.partnerAName} và ${names.partnerBName} với ${stats.totalMessages} tin nhắn gửi trao nhau, ${albumPhrase} và ${expensePhrase}. Mong tháng mới hai bạn sẽ luôn dịu dàng, lắng nghe và giữ trọn vẹn những điều ngọt ngào mỗi ngày nhé!`;
}
