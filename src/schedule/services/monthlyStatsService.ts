import { GeneratedWorkDay } from '../types/schedule';

export interface MonthlyWorkSummary {
  month: number;
  totalShifts: number;
  totalHours: number;
  effectiveHours: number;
  ondaShifts: number;
  ondaHours: number;
  rohaShifts: number;
  rohaHours: number;
  multiplierShiftsCount: number;
}

export function computeMonthlySummary(
  days: readonly GeneratedWorkDay[],
  month: number,
): MonthlyWorkSummary {
  const monthDays = days.filter((d) => d.month === month);
  let totalShifts = 0;
  let totalHours = 0;
  let effectiveHours = 0;
  let ondaShifts = 0;
  let ondaHours = 0;
  let rohaShifts = 0;
  let rohaHours = 0;
  let multiplierShiftsCount = 0;

  for (const day of monthDays) {
    if (day.status === 'off' || day.hours <= 0) continue;
    totalShifts += 1;
    totalHours += day.hours;
    effectiveHours += day.effectiveHours;
    if (day.payMultiplier > 1) {
      multiplierShiftsCount += 1;
    }
    if (day.spa === 'ONDA') {
      ondaShifts += 1;
      ondaHours += day.hours;
    } else {
      rohaShifts += 1;
      rohaHours += day.hours;
    }
  }

  return {
    month,
    totalShifts,
    totalHours: Math.round(totalHours * 100) / 100,
    effectiveHours: Math.round(effectiveHours * 100) / 100,
    ondaShifts,
    ondaHours: Math.round(ondaHours * 100) / 100,
    rohaShifts,
    rohaHours: Math.round(rohaHours * 100) / 100,
    multiplierShiftsCount,
  };
}

export function computeYear2027MonthlySummaries(
  days: readonly GeneratedWorkDay[],
): MonthlyWorkSummary[] {
  const list: MonthlyWorkSummary[] = [];
  for (let month = 1; month <= 12; month += 1) {
    list.push(computeMonthlySummary(days, month));
  }
  return list;
}

function escapeCsv(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function exportScheduleCsv(
  days: readonly GeneratedWorkDay[],
  monthFilter?: number,
): string {
  const filtered = monthFilter ? days.filter((d) => d.month === monthFilter) : days;
  const header = [
    'Ngay',
    'Thu',
    'Spa',
    'Trang_thai',
    'Gio_bat_dau',
    'Gio_ket_thuc',
    'So_gio',
    'He_so_luong',
    'Gio_quy_doi',
    'Dong_nghiep',
    'Ghi_chu',
  ];

  const rows = filtered.map((d) =>
    [
      escapeCsv(d.date),
      escapeCsv(DAY_LABELS[d.dayOfWeek] ?? ''),
      escapeCsv(d.spa),
      escapeCsv(d.status),
      escapeCsv(d.startTime),
      escapeCsv(d.endTime),
      escapeCsv(d.hours),
      escapeCsv(d.payMultiplier),
      escapeCsv(d.effectiveHours),
      escapeCsv(d.colleagueName),
      escapeCsv(d.note),
    ].join(','),
  );

  return `\uFEFF${header.join(',')}\n${rows.join('\n')}`;
}
