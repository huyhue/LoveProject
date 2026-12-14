import { DatePlanChecklistItem, DatePlanItem } from '../types/app';
import { formatDisplayDate, getLocalDateKey, parseDateKeyParts } from './dateCalculator';

export const DEFAULT_DATE_PACKING_SUGGESTIONS: readonly string[] = [
  'Sạc dự phòng 🔋',
  'Áo khoác mỏng 🧥',
  'Nước uống / Khăn giấy 💧',
  'Son / Nước hoa ✨',
  'Vé / Ví tiền 💳',
] as const;

export const DATE_BUDGET_PRESETS = [200_000, 500_000, 1_000_000] as const;

export function toDatePlanTimestamp(dateKey: string, timeHHmm: string): number {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const [hStr, mStr] = (timeHHmm || '19:00').split(':');
  const hours = Number(hStr);
  const minutes = Number(mStr);
  return new Date(
    year,
    month - 1,
    day,
    Number.isFinite(hours) ? hours : 19,
    Number.isFinite(minutes) ? minutes : 0,
    0,
    0,
  ).getTime();
}

export function createDatePlanChecklist(labels: readonly string[]): DatePlanChecklistItem[] {
  const seen = new Set<string>();
  const items: DatePlanChecklistItem[] = [];

  for (const raw of labels) {
    const clean = raw.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      id: `dp-chk-${Date.now()}-${items.length}-${Math.random().toString(36).slice(2, 6)}`,
      label: clean,
      checkedBy: [],
    });
  }

  return items;
}

export function findNextUpcomingDatePlan(
  plans: readonly DatePlanItem[] | undefined,
  now: Date = new Date(),
): DatePlanItem | null {
  if (!plans || plans.length === 0) return null;

  const graceCutoffMs = now.getTime() - 2 * 60 * 60_000; // keep ongoing outing visible for 2h
  const upcoming = plans
    .filter((p) => p.status === 'upcoming')
    .map((p) => ({ plan: p, ts: toDatePlanTimestamp(p.date, p.time) }))
    .filter((entry) => entry.ts >= graceCutoffMs)
    .sort((a, b) => a.ts - b.ts);

  return upcoming[0]?.plan ?? null;
}

export interface DatePlanCountdownInfo {
  readonly label: string;
  readonly isSoon: boolean;
  readonly totalMinutesRemaining: number;
}

export function describeDatePlanCountdown(
  plan: Pick<DatePlanItem, 'date' | 'time'>,
  now: Date = new Date(),
): DatePlanCountdownInfo {
  const targetMs = toDatePlanTimestamp(plan.date, plan.time);
  const diffMs = targetMs - now.getTime();
  const totalMinutesRemaining = Math.round(diffMs / 60_000);
  const todayKey = getLocalDateKey(now);
  const tomorrowKey = getLocalDateKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1),
  );

  if (diffMs <= 0) {
    return {
      label: `Đang diễn ra · ${plan.time}`,
      isSoon: true,
      totalMinutesRemaining: 0,
    };
  }

  if (totalMinutesRemaining < 60) {
    const mins = Math.max(1, totalMinutesRemaining);
    return {
      label: `Còn ${mins} phút · ${plan.time}`,
      isSoon: true,
      totalMinutesRemaining,
    };
  }

  if (plan.date === todayKey) {
    const hrs = Math.floor(totalMinutesRemaining / 60);
    const remMins = totalMinutesRemaining % 60;
    return {
      label: remMins > 0 ? `Hôm nay · Còn ${hrs}g${remMins}p` : `Hôm nay · Còn ${hrs} giờ`,
      isSoon: true,
      totalMinutesRemaining,
    };
  }

  if (plan.date === tomorrowKey) {
    return {
      label: `Ngày mai · ${plan.time}`,
      isSoon: true,
      totalMinutesRemaining,
    };
  }

  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetDayParts = parseDateKeyParts(plan.date);
  const targetDayStart = new Date(
    targetDayParts.year,
    targetDayParts.month - 1,
    targetDayParts.day,
  ).getTime();
  const diffDays = Math.max(1, Math.round((targetDayStart - startToday) / 86_400_000));

  return {
    label: `Còn ${diffDays} ngày (${formatDisplayDate(plan.date).slice(0, 5)} · ${plan.time})`,
    isSoon: false,
    totalMinutesRemaining,
  };
}

export function pruneAndSortDatePlans(
  plans: readonly DatePlanItem[],
  maxItems = 25,
): DatePlanItem[] {
  const upcoming = plans
    .filter((p) => p.status === 'upcoming')
    .sort((a, b) => toDatePlanTimestamp(a.date, a.time) - toDatePlanTimestamp(b.date, b.time));

  const completed = plans
    .filter((p) => p.status === 'completed')
    .sort((a, b) => toDatePlanTimestamp(b.date, b.time) - toDatePlanTimestamp(a.date, a.time));

  return [...upcoming, ...completed].slice(0, maxItems);
}
