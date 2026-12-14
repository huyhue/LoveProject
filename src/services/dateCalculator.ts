import { CustomMilestone } from '../types/app';

const MS_PER_DAY = 86_400_000;

export interface DurationBreakdown {
  years: number;
  months: number;
  days: number;
}

export interface CountdownBreakdown extends DurationBreakdown {
  hours: number;
  minutes: number;
  seconds: number;
  isToday: boolean;
}

export interface UpcomingMilestone {
  id: string;
  title: string;
  dateKey: string;
  daysRemaining: number;
  type: 'day_count' | 'anniversary' | 'custom';
}

export interface TimeOfDayMessage {
  slot: 'morning' | 'noon' | 'afternoon' | 'night';
  slotLabel: string;
  message: string;
}

/** Format a local Date as YYYY-MM-DD without UTC offset drift. */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKeyParts(dateKey: string): { year: number; month: number; day: number } {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }
  return { year, month, day };
}

export function formatDisplayDate(dateKey: string): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function toUtcDayStamp(year: number, month1Based: number, day: number): number {
  return Date.UTC(year, month1Based - 1, day);
}

/**
 * Counts days together inclusively starting from Day 1 on startDate,
 * matching standard Vietnamese couple counter conventions.
 */
export function calculateDaysTogether(startDateKey: string, now: Date = new Date()): number {
  const start = parseDateKeyParts(startDateKey);
  const startStamp = toUtcDayStamp(start.year, start.month, start.day);
  const todayStamp = toUtcDayStamp(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const diffDays = Math.floor((todayStamp - startStamp) / MS_PER_DAY);
  return Math.max(1, diffDays + 1);
}

export function calculateDurationBreakdown(
  startDateKey: string,
  now: Date = new Date(),
): DurationBreakdown {
  const start = parseDateKeyParts(startDateKey);
  const endY = now.getFullYear();
  const endM = now.getMonth() + 1;
  const endD = now.getDate();

  const startStamp = toUtcDayStamp(start.year, start.month, start.day);
  const endStamp = toUtcDayStamp(endY, endM, endD);
  if (endStamp <= startStamp) {
    return { years: 0, months: 0, days: 0 };
  }

  let totalMonths = (endY - start.year) * 12 + (endM - start.month);

  const anchorForMonthOffset = (offsetMonths: number) => {
    const rawMonthZero = start.month - 1 + offsetMonths;
    const y = start.year + Math.floor(rawMonthZero / 12);
    const m = (rawMonthZero % 12) + 1;
    const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const d = Math.min(start.day, maxDay);
    return toUtcDayStamp(y, m, d);
  };

  if (anchorForMonthOffset(totalMonths) > endStamp) {
    totalMonths -= 1;
  }

  const anchorStamp = anchorForMonthOffset(totalMonths);
  const days = Math.max(0, Math.round((endStamp - anchorStamp) / MS_PER_DAY));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  return { years, months, days };
}

export function getTimeOfDayGreeting(now: Date = new Date()): TimeOfDayMessage {
  const minutes = now.getHours() * 60 + now.getMinutes();

  if (minutes >= 5 * 60 && minutes < 11 * 60 + 30) {
    return {
      slot: 'morning',
      slotLabel: 'Buổi sáng dịu dàng',
      message: 'Chào buổi sáng nhé! Nhớ ăn sáng đầy đủ và uống một ly nước ấm trước khi bắt đầu ngày mới.',
    };
  }
  if (minutes >= 11 * 60 + 30 && minutes < 14 * 60 + 30) {
    return {
      slot: 'noon',
      slotLabel: 'Giờ nghỉ trưa',
      message: 'Đến giờ nghỉ trưa rồi, nhớ ăn cơm đúng bữa và chợp mắt một chút cho đỡ mệt nhé.',
    };
  }
  if (minutes >= 14 * 60 + 30 && minutes < 18 * 60) {
    return {
      slot: 'afternoon',
      slotLabel: 'Buổi chiều bình yên',
      message: 'Chiều nay cố gắng nhẹ nhàng thôi nha, sắp hết ngày rồi — luôn có một người đợi bạn về.',
    };
  }
  return {
    slot: 'night',
    slotLabel: 'Tối ấm áp',
    message: 'Hôm nay đã vất vả rồi. Nhớ uống thêm chút nước ấm, thư giãn và đi ngủ trước 23h nhé!',
  };
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const { year, month, day } = parseDateKeyParts(dateKey);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getUpcomingMilestones(
  startDateKey: string,
  customMilestones: CustomMilestone[],
  now: Date = new Date(),
  limit = 3,
): UpcomingMilestone[] {
  const todayKey = getLocalDateKey(now);
  const todayParts = parseDateKeyParts(todayKey);
  const todayStamp = toUtcDayStamp(todayParts.year, todayParts.month, todayParts.day);
  const startParts = parseDateKeyParts(startDateKey);
  const startStamp = toUtcDayStamp(startParts.year, startParts.month, startParts.day);

  const candidates: UpcomingMilestone[] = [];

  // 1. Fixed day-count milestones (100, 200, 300, 365, 400, 500, 730, 1000, ...)
  const dayTargets = [100, 200, 300, 365, 400, 500, 600, 730, 800, 900, 1000, 1500, 2000, 2500, 3000];
  for (const targetDays of dayTargets) {
    const milestoneDateKey = addDaysToDateKey(startDateKey, targetDays - 1);
    const mParts = parseDateKeyParts(milestoneDateKey);
    const mStamp = toUtcDayStamp(mParts.year, mParts.month, mParts.day);
    const daysRemaining = Math.round((mStamp - todayStamp) / MS_PER_DAY);
    if (daysRemaining >= 0) {
      candidates.push({
        id: `day-${targetDays}`,
        title: `${targetDays} ngày yêu`,
        dateKey: milestoneDateKey,
        daysRemaining,
        type: 'day_count',
      });
    }
  }

  // 2. Yearly love anniversaries (1 năm, 2 năm, ...)
  const currentYearDiff = Math.max(1, todayParts.year - startParts.year);
  for (let yr = currentYearDiff; yr <= currentYearDiff + 2; yr++) {
    const annivYear = startParts.year + yr;
    const maxDayInMonth = new Date(Date.UTC(annivYear, startParts.month, 0)).getUTCDate();
    const annivDay = Math.min(startParts.day, maxDayInMonth);
    const annivStamp = toUtcDayStamp(annivYear, startParts.month, annivDay);
    if (annivStamp < startStamp) continue;
    const daysRemaining = Math.round((annivStamp - todayStamp) / MS_PER_DAY);
    if (daysRemaining >= 0) {
      candidates.push({
        id: `anniv-${yr}`,
        title: `Kỷ niệm ${yr} năm`,
        dateKey: `${annivYear}-${String(startParts.month).padStart(2, '0')}-${String(annivDay).padStart(2, '0')}`,
        daysRemaining,
        type: 'anniversary',
      });
    }
  }

  // 3. Custom milestones (supports yearlyRepeat)
  for (const cm of customMilestones) {
    const cmParts = parseDateKeyParts(cm.date);
    let targetYear = cmParts.year;
    if (cm.yearlyRepeat) {
      targetYear = todayParts.year;
      const maxD = new Date(Date.UTC(targetYear, cmParts.month, 0)).getUTCDate();
      const thisYearStamp = toUtcDayStamp(targetYear, cmParts.month, Math.min(cmParts.day, maxD));
      if (thisYearStamp < todayStamp) {
        targetYear += 1;
      }
    }
    const maxD = new Date(Date.UTC(targetYear, cmParts.month, 0)).getUTCDate();
    const finalDay = Math.min(cmParts.day, maxD);
    const targetStamp = toUtcDayStamp(targetYear, cmParts.month, finalDay);
    const daysRemaining = Math.round((targetStamp - todayStamp) / MS_PER_DAY);
    if (daysRemaining >= 0) {
      candidates.push({
        id: `custom-${cm.id}`,
        title: cm.title,
        dateKey: `${targetYear}-${String(cmParts.month).padStart(2, '0')}-${String(finalDay).padStart(2, '0')}`,
        daysRemaining,
        type: 'custom',
      });
    }
  }

  // Deduplicate identical date+title and sort ascending
  return candidates
    .sort((a, b) => a.daysRemaining - b.daysRemaining || a.title.localeCompare(b.title))
    .slice(0, limit);
}

/**
 * Computes exact remaining calendar breakdown (years, months, days, hours, minutes, seconds)
 * from `now` until midnight starting `targetDateKey`.
 */
export function calculateCountdownBreakdown(
  targetDateKey: string,
  now: Date = new Date(),
): CountdownBreakdown {
  const { year, month, day } = parseDateKeyParts(targetDateKey);
  const targetStart = new Date(year, month - 1, day, 0, 0, 0, 0);

  if (now.getTime() >= targetStart.getTime()) {
    return {
      years: 0,
      months: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isToday: true,
    };
  }

  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  const msUntilMidnight = endOfToday.getTime() - now.getTime();
  const isExactMidnight = msUntilMidnight >= 86_400_000;

  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  let calendarBaseDate = now;

  if (!isExactMidnight) {
    const totalSec = Math.max(0, Math.floor(msUntilMidnight / 1000));
    hours = Math.floor(totalSec / 3600);
    minutes = Math.floor((totalSec % 3600) / 60);
    seconds = totalSec % 60;
    calendarBaseDate = endOfToday;
  }

  const calendarBaseKey = getLocalDateKey(calendarBaseDate);
  const dateDiff =
    targetStart.getTime() > calendarBaseDate.getTime()
      ? calculateDurationBreakdown(calendarBaseKey, targetStart)
      : { years: 0, months: 0, days: 0 };

  return {
    years: dateDiff.years,
    months: dateDiff.months,
    days: dateDiff.days,
    hours,
    minutes,
    seconds,
    isToday: false,
  };
}
