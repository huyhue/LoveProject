import { describe, expect, it } from 'vitest';
import { computeColleagueDebtTotals } from '../services/colleagueDebtService';
import {
  computeMonthlySummary,
  computeYear2027MonthlySummaries,
  exportScheduleCsv,
} from '../services/monthlyStatsService';
import {
  DEFAULT_ANCHOR_CONFIG_2027,
  generateYear2027Schedule,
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
});
