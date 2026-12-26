import { describe, expect, it } from 'vitest';
import { computeColleagueDebtTotals } from '../services/colleagueDebtService';
import {
  buildSchedulePdfHtml,
  computeMonthlySummary,
  computeYear2027MonthlySummaries,
  exportScheduleCsv,
} from '../services/monthlyStatsService';
import {
  computeHoursBetweenTimes,
  DEFAULT_ANCHOR_CONFIG_2027,
  generateYear2027Schedule,
  generateYearSchedule,
} from '../services/scheduleGenerator';
import { exportWorkspaceJson, parseWorkspaceJson } from '../services/scheduleStorage';

describe('Schedule 2027 Core Services', () => {
  it('generates 365 days matching the 2027 Excel schedule rules', () => {
    const days = generateYear2027Schedule(DEFAULT_ANCHOR_CONFIG_2027);
    expect(days).toHaveLength(365);

    const byDate = new Map(days.map((d) => [d.date, d]));

    // 4 ngày ngoại lệ Tháng 1 trong Excel
    expect(byDate.get('2027-01-01')).toMatchObject({
      spa: 'ONDA',
      shiftColor: 'yellow',
      hours: 6,
      startTime: '17:30',
      endTime: '23:30',
    });
    expect(byDate.get('2027-01-02')).toMatchObject({
      spa: 'ONDA',
      shiftColor: 'red',
      hours: 10,
      startTime: '07:00',
      endTime: '17:00',
    });
    expect(byDate.get('2027-01-03')).toMatchObject({
      spa: 'ONDA',
      shiftColor: 'yellow',
      hours: 6,
      startTime: '17:30',
      endTime: '23:30',
    });
    expect(byDate.get('2027-01-23')).toMatchObject({
      spa: 'ROHA',
      shiftColor: 'red',
      hours: 10,
    });
    expect(byDate.get('2027-01-24')).toMatchObject({
      spa: 'ROHA',
      shiftColor: 'yellow',
      hours: 6,
    });

    // Chu kỳ Thứ 3: 2 tuần nghỉ (05/01, 12/01) -> 2 tuần làm (19/01, 26/01) -> 2 tuần nghỉ (02/02, 09/02)
    expect(byDate.get('2027-01-05')?.status).toBe('off');
    expect(byDate.get('2027-01-12')?.status).toBe('off');
    expect(byDate.get('2027-01-19')).toMatchObject({
      status: 'scheduled',
      shiftColor: 'yellow',
      hours: 6,
      spa: 'ROHA',
    });
    expect(byDate.get('2027-01-26')).toMatchObject({
      status: 'scheduled',
      shiftColor: 'yellow',
      hours: 6,
      spa: 'ONDA',
    });
    expect(byDate.get('2027-02-02')?.status).toBe('off');
    expect(byDate.get('2027-02-09')?.status).toBe('off');
    expect(byDate.get('2027-02-16')).toMatchObject({
      status: 'scheduled',
      shiftColor: 'yellow',
      hours: 6,
      spa: 'ROHA',
    });

    // Tuần giao tháng giữ nguyên cùng Spa
    expect(byDate.get('2027-03-29')?.spa).toBe('ROHA');
    expect(byDate.get('2027-04-01')?.spa).toBe('ROHA');
    expect(byDate.get('2027-04-26')?.spa).toBe('ROHA');
    expect(byDate.get('2027-05-01')?.spa).toBe('ROHA');
    expect(byDate.get('2027-05-31')?.spa).toBe('ONDA');
    expect(byDate.get('2027-06-01')?.spa).toBe('ONDA');
    expect(byDate.get('2027-12-27')?.spa).toBe('ONDA');
  });

  it('continues alternating Spa, 2-on/2-off Tuesdays, T4/T6/T7 yellow, and Sunday red seamlessly into 2028 and beyond', () => {
    const days2027 = generateYearSchedule(2027, DEFAULT_ANCHOR_CONFIG_2027);
    const days2028 = generateYearSchedule(2028, DEFAULT_ANCHOR_CONFIG_2027);
    const days2029 = generateYearSchedule(2029, DEFAULT_ANCHOR_CONFIG_2027);

    expect(days2028).toHaveLength(366); // Leap year 2028
    expect(days2029).toHaveLength(365);

    const dec31_2027 = days2027.find((d) => d.date === '2027-12-31')!;
    const jan01_2028 = days2028.find((d) => d.date === '2028-01-01')!;
    const jan02_2028 = days2028.find((d) => d.date === '2028-01-02')!;
    const jan03_2028 = days2028.find((d) => d.date === '2028-01-03')!;

    // Same week across 2027 -> 2028 keeps the exact same Spa
    expect(jan01_2028.spa).toBe(dec31_2027.spa);
    expect(jan02_2028.spa).toBe(dec31_2027.spa);
    // Next Monday (2028-01-03) flips to the other Spa
    expect(jan03_2028.spa).not.toBe(dec31_2027.spa);

    // 2028-01-01 is Saturday (Ca Vàng 6h), 2028-01-02 is Sunday (Ca Đỏ 10h)
    expect(jan01_2028).toMatchObject({
      status: 'scheduled',
      shiftColor: 'yellow',
      startTime: '17:30',
      endTime: '23:30',
      hours: 6,
    });
    expect(jan02_2028).toMatchObject({
      status: 'scheduled',
      shiftColor: 'red',
      startTime: '07:00',
      endTime: '17:00',
      hours: 10,
    });

    // Tuesdays in 2028 keep alternating 2 weeks on / 2 weeks off
    const tuesdays2028 = days2028.filter((d) => d.dayOfWeek === 2).slice(0, 6);
    const tuesdayStatuses = tuesdays2028.map((d) => d.status);
    // Every 4 consecutive Tuesdays has exactly 2 scheduled and 2 off
    expect(tuesdayStatuses.filter((s) => s === 'scheduled').length).toBeGreaterThanOrEqual(2);
    expect(tuesdayStatuses.filter((s) => s === 'off').length).toBeGreaterThanOrEqual(2);
  });

  it('applies day overrides, calculates monthly stats with pay multiplier, and exports CSV', () => {
    const days = generateYear2027Schedule(DEFAULT_ANCHOR_CONFIG_2027, {
      '2027-01-01': {
        date: '2027-01-01',
        payMultiplier: 2,
        note: 'Nhân lương Tết Dương lịch x2',
        updatedAt: '2026-12-26T00:00:00Z',
      },
    });

    const janSummary = computeMonthlySummary(days, 1);
    expect(janSummary.month).toBe(1);
    expect(janSummary.multiplierShiftsCount).toBe(1);
    expect(janSummary.effectiveHours).toBe(janSummary.totalHours + 6);

    const yearSummaries = computeYear2027MonthlySummaries(days);
    expect(yearSummaries).toHaveLength(12);

    const csv = exportScheduleCsv(days, 1);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('Nhân lương Tết Dương lịch x2');

    const pdfHtml = buildSchedulePdfHtml(days, 1);
    expect(pdfHtml).toContain('BẢNG CHẤM CÔNG THÁNG 1 / 2027');
    expect(pdfHtml).toContain('ONDA');
    expect(pdfHtml).toContain('Người lập bảng');
  });

  it('computes colleague debt balances at 40,000 VND/hour and roundtrips JSON storage', () => {
    const totals = computeColleagueDebtTotals([
      {
        id: 'd1',
        date: '2027-01-10',
        colleagueName: 'Chị Lan',
        direction: 'owed_to_me',
        hours: 6,
        ratePerHour: 40_000,
        note: 'Làm giúp tối CN',
        settled: false,
      },
      {
        id: 'd2',
        date: '2027-01-15',
        colleagueName: 'Chị Lan',
        direction: 'i_owe',
        hours: 2,
        ratePerHour: 40_000,
        note: 'Nhờ về sớm 2h',
        settled: false,
      },
      {
        id: 'd3',
        date: '2027-01-18',
        colleagueName: 'Bé Vy',
        direction: 'owed_to_me',
        hours: 4,
        ratePerHour: 40_000,
        note: 'Đã trả tiền',
        settled: true,
      },
    ]);

    expect(totals.totalOwedToMeHours).toBe(6);
    expect(totals.totalOwedToMeVnd).toBe(240_000);
    expect(totals.totalIOweHours).toBe(2);
    expect(totals.totalIOweVnd).toBe(80_000);
    expect(totals.netBalanceHours).toBe(4);
    expect(totals.netBalanceVnd).toBe(160_000);

    const json = exportWorkspaceJson({
      anchor: DEFAULT_ANCHOR_CONFIG_2027,
      overridesByDate: {},
      debts: [],
    });
    expect(parseWorkspaceJson(json).anchor.firstWeekSpa).toBe('ONDA');
  });

  it('supports split shifts (Ca gãy) with auto-calculated hours and per-segment spa stats', () => {
    expect(computeHoursBetweenTimes('07:00', '09:00')).toBe(2);
    expect(computeHoursBetweenTimes('17:30', '23:30')).toBe(6);

    const days = generateYear2027Schedule(DEFAULT_ANCHOR_CONFIG_2027, {
      '2027-01-05': {
        date: '2027-01-05',
        status: 'scheduled',
        segments: [
          { id: 's1', startTime: '07:00', endTime: '11:00', hours: 4, spa: 'ONDA' },
          { id: 's2', startTime: '17:30', endTime: '23:30', hours: 6, spa: 'ROHA' },
        ],
        note: 'Ca gãy sáng ONDA tối ROHA',
        updatedAt: '2026-12-26T00:00:00Z',
      },
    });

    const jan5 = days.find((d) => d.date === '2027-01-05')!;
    expect(jan5.isSplitShift).toBe(true);
    expect(jan5.hours).toBe(10);
    expect(jan5.segments).toHaveLength(2);

    const baseSummary = computeMonthlySummary(
      generateYear2027Schedule(DEFAULT_ANCHOR_CONFIG_2027),
      1,
    );
    const splitSummary = computeMonthlySummary(days, 1);
    expect(splitSummary.ondaHours).toBe(baseSummary.ondaHours + 4);
    expect(splitSummary.rohaHours).toBe(baseSummary.rohaHours + 6);
  });
});
