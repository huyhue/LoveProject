import { GeneratedWorkDay } from '../types/schedule';

export const DEFAULT_WEEKLY_OVERLOAD_HOURS = 44;

export interface WeeklyWorkloadSummary {
  weekIndex: number;
  startDate: string;
  endDate: string;
  workShifts: number;
  totalHours: number;
  ondaHours: number;
  rohaHours: number;
  isOverloaded: boolean;
}

export function computeWeeklyWorkloads(
  days: readonly GeneratedWorkDay[],
  overloadThresholdHours = DEFAULT_WEEKLY_OVERLOAD_HOURS,
): WeeklyWorkloadSummary[] {
  const map = new Map<number, WeeklyWorkloadSummary>();

  for (const day of days) {
    let bucket = map.get(day.weekIndex);
    if (!bucket) {
      bucket = {
        weekIndex: day.weekIndex,
        startDate: day.date,
        endDate: day.date,
        workShifts: 0,
        totalHours: 0,
        ondaHours: 0,
        rohaHours: 0,
        isOverloaded: false,
      };
      map.set(day.weekIndex, bucket);
    }

    if (day.date < bucket.startDate) bucket.startDate = day.date;
    if (day.date > bucket.endDate) bucket.endDate = day.date;

    if (day.status === 'off' || day.hours <= 0) continue;

    bucket.workShifts += 1;
    bucket.totalHours += day.hours;

    if (day.segments.length > 0) {
      for (const seg of day.segments) {
        const spa = seg.spa ?? day.spa;
        if (spa === 'ONDA') {
          bucket.ondaHours += seg.hours;
        } else {
          bucket.rohaHours += seg.hours;
        }
      }
    } else if (day.spa === 'ONDA') {
      bucket.ondaHours += day.hours;
    } else {
      bucket.rohaHours += day.hours;
    }
  }

  return Array.from(map.values())
    .sort((a, b) => a.weekIndex - b.weekIndex)
    .map((w) => {
      const totalHours = Math.round(w.totalHours * 100) / 100;
      return {
        ...w,
        totalHours,
        ondaHours: Math.round(w.ondaHours * 100) / 100,
        rohaHours: Math.round(w.rohaHours * 100) / 100,
        isOverloaded: totalHours > overloadThresholdHours,
      };
    });
}

export function computeOverloadedWeeks(
  days: readonly GeneratedWorkDay[],
  overloadThresholdHours = DEFAULT_WEEKLY_OVERLOAD_HOURS,
): WeeklyWorkloadSummary[] {
  return computeWeeklyWorkloads(days, overloadThresholdHours).filter((w) => w.isOverloaded);
}
