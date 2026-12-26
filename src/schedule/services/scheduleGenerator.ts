import {
  DayShiftOverride,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
  ShiftColor,
  ShiftSegment,
  ShiftStatus,
  SpaId,
} from '../types/schedule';

export const DEFAULT_ANCHOR_CONFIG_2027: ScheduleAnchorConfig = {
  year: 2027,
  firstWeekSpa: 'ONDA',
  /** Tuần 1 (05/01) & Tuần 2 (12/01) nghỉ; Tuần 3 (19/01) & Tuần 4 (26/01) làm */
  tuesdayCycleOffset: 1,
  hourlyDebtRateVnd: 40_000,
};

const WEEK_0_MONDAY_UTC = Date.UTC(2026, 11, 28); // Thứ 2 28/12/2026
const MS_PER_DAY = 86_400_000;

/** 4 ngày ngoại lệ mặc định trong Tháng 1/2027 theo bảng Excel mẫu */
const JANUARY_2027_EXCEL_EXCEPTIONS: Record<
  string,
  { shiftColor: ShiftColor; startTime: string; endTime: string; hours: number }
> = {
  '2027-01-02': { shiftColor: 'red', startTime: '07:00', endTime: '17:00', hours: 10 },
  '2027-01-03': { shiftColor: 'yellow', startTime: '17:30', endTime: '23:30', hours: 6 },
  '2027-01-23': { shiftColor: 'red', startTime: '07:00', endTime: '17:00', hours: 10 },
  '2027-01-24': { shiftColor: 'yellow', startTime: '17:30', endTime: '23:30', hours: 6 },
};

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getWeekIndex2027(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((utc - WEEK_0_MONDAY_UTC) / MS_PER_DAY);
  return Math.floor(diffDays / 7);
}

export function getSpaForWeek(weekIndex: number, firstWeekSpa: SpaId): SpaId {
  const other: SpaId = firstWeekSpa === 'ONDA' ? 'ROHA' : 'ONDA';
  return weekIndex % 2 === 0 ? firstWeekSpa : other;
}

export function isTuesdayWorkingWeek(weekIndex: number, offset: 0 | 1 | 2 | 3): boolean {
  const cyclePos = (weekIndex + offset) % 4;
  return cyclePos < 2;
}

export function inferShiftColorFromHours(hours: number, status: ShiftStatus): ShiftColor {
  if (status === 'off' || hours <= 0) return 'none';
  if (hours >= 9) return 'red';
  return 'yellow';
}

export function computeHoursBetweenTimes(startTime: string, endTime: string): number {
  const startMatch = /^(\d{1,2}):(\d{2})$/.exec(startTime.trim());
  const endMatch = /^(\d{1,2}):(\d{2})$/.exec(endTime.trim());
  if (!startMatch || !endMatch) return 0;

  const startMin = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  let endMin = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  if (endMin <= startMin) {
    endMin += 24 * 60;
  }
  return Math.round(((endMin - startMin) / 60) * 100) / 100;
}

export function generateYearSchedule(
  year: number,
  anchor: ScheduleAnchorConfig = DEFAULT_ANCHOR_CONFIG_2027,
  overridesByDate: Record<string, DayShiftOverride> = {},
): GeneratedWorkDay[] {
  const days: GeneratedWorkDay[] = [];

  for (let month = 1; month <= 12; month += 1) {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    for (let dayOfMonth = 1; dayOfMonth <= daysInMonth; dayOfMonth += 1) {
      const date = `${year}-${pad2(month)}-${pad2(dayOfMonth)}`;
      const dayOfWeek = new Date(Date.UTC(year, month - 1, dayOfMonth)).getUTCDay();
      const weekIndex = getWeekIndex2027(date);
      const defaultSpa = getSpaForWeek(weekIndex, anchor.firstWeekSpa);

      let status: ShiftStatus = 'off';
      let shiftColor: ShiftColor = 'none';
      let startTime = '';
      let endTime = '';
      let hours = 0;
      let isExceptionSeed = false;

      const excelException = year === 2027 ? JANUARY_2027_EXCEL_EXCEPTIONS[date] : undefined;
      if (excelException) {
        status = 'scheduled';
        shiftColor = excelException.shiftColor;
        startTime = excelException.startTime;
        endTime = excelException.endTime;
        hours = excelException.hours;
        isExceptionSeed = true;
      } else if (dayOfWeek === 0) {
        // Chủ nhật: Ca Đỏ 10h (07:00 - 17:00)
        status = 'scheduled';
        shiftColor = 'red';
        startTime = '07:00';
        endTime = '17:00';
        hours = 10;
      } else if (dayOfWeek === 3 || dayOfWeek === 5 || dayOfWeek === 6) {
        // Thứ 4, Thứ 6, Thứ 7: Ca Vàng 6h (17:30 - 23:30)
        status = 'scheduled';
        shiftColor = 'yellow';
        startTime = '17:30';
        endTime = '23:30';
        hours = 6;
      } else if (dayOfWeek === 2 && isTuesdayWorkingWeek(weekIndex, anchor.tuesdayCycleOffset)) {
        // Thứ 3 tuần làm: Ca Vàng 6h (17:30 - 23:30)
        status = 'scheduled';
        shiftColor = 'yellow';
        startTime = '17:30';
        endTime = '23:30';
        hours = 6;
      }

      const override = overridesByDate[date];
      const finalSpa = override?.spa ?? defaultSpa;
      const finalStatus = override?.status ?? status;
      const payMultiplier =
        typeof override?.payMultiplier === 'number' && override.payMultiplier > 0
          ? override.payMultiplier
          : 1;

      const overrideSegments =
        finalStatus !== 'off' && Array.isArray(override?.segments) && override.segments.length > 0
          ? override.segments.map((seg, idx) => ({
              id: seg.id || `seg-${idx + 1}`,
              startTime: seg.startTime || '07:00',
              endTime: seg.endTime || '11:00',
              hours:
                typeof seg.hours === 'number' && Number.isFinite(seg.hours)
                  ? Math.max(0, seg.hours)
                  : computeHoursBetweenTimes(seg.startTime || '07:00', seg.endTime || '11:00'),
              spa: seg.spa ?? finalSpa,
              payMultiplier:
                typeof seg.payMultiplier === 'number' && seg.payMultiplier > 0
                  ? seg.payMultiplier
                  : payMultiplier,
            }))
          : null;

      let finalHours =
        finalStatus === 'off'
          ? 0
          : typeof override?.hours === 'number' && Number.isFinite(override.hours)
            ? Math.max(0, override.hours)
            : hours;
      let finalStartTime =
        finalStatus === 'off' ? '' : (override?.startTime ?? (startTime || '17:30'));
      let finalEndTime =
        finalStatus === 'off' ? '' : (override?.endTime ?? (endTime || '23:30'));

      let segments: ShiftSegment[] = [];
      let effectiveHours = Math.round(finalHours * payMultiplier * 100) / 100;

      if (overrideSegments) {
        segments = overrideSegments;
        finalHours =
          Math.round(segments.reduce((sum, s) => sum + s.hours, 0) * 100) / 100;
        effectiveHours =
          Math.round(
            segments.reduce(
              (sum, s) => sum + s.hours * (s.payMultiplier ?? payMultiplier),
              0,
            ) * 100,
          ) / 100;
        finalStartTime = segments[0]?.startTime ?? '';
        finalEndTime = segments[segments.length - 1]?.endTime ?? '';
      } else if (finalStatus !== 'off' && finalHours > 0) {
        segments = [
          {
            id: 'seg-1',
            startTime: finalStartTime,
            endTime: finalEndTime,
            hours: finalHours,
            spa: finalSpa,
            payMultiplier,
          },
        ];
      }

      const finalColor =
        override?.shiftColor ??
        (override ? inferShiftColorFromHours(finalHours, finalStatus) : shiftColor);

      days.push({
        date,
        month,
        dayOfMonth,
        dayOfWeek,
        weekIndex,
        spa: finalSpa,
        defaultSpa,
        status: finalStatus,
        shiftColor: finalColor,
        startTime: finalStartTime,
        endTime: finalEndTime,
        hours: finalHours,
        payMultiplier,
        effectiveHours,
        segments,
        isSplitShift: segments.length >= 2,
        colleagueName: override?.colleagueName?.trim() ?? '',
        note: override?.note?.trim() ?? '',
        isOverridden: Boolean(override),
        isExceptionSeed,
      });
    }
  }

  return days;
}

export function generateYear2027Schedule(
  anchor: ScheduleAnchorConfig = DEFAULT_ANCHOR_CONFIG_2027,
  overridesByDate: Record<string, DayShiftOverride> = {},
): GeneratedWorkDay[] {
  return generateYearSchedule(2027, anchor, overridesByDate);
}
