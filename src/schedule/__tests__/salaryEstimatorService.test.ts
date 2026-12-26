import { describe, expect, it } from 'vitest';
import {
  computeMonthlySalaryEstimate,
  computeYear2027SalaryEstimates,
} from '../services/salaryEstimatorService';
import { generateYear2027Schedule } from '../services/scheduleGenerator';
import { createDefaultScheduleState } from '../services/scheduleStorage';

describe('salaryEstimatorService', () => {
  it('computes monthly salary using ONDA/ROHA rates, allowance, and unsettled debts', () => {
    const state = createDefaultScheduleState();
    const anchor = {
      ...state.anchor,
      ondaHourlyRateVnd: 60_000,
      rohaHourlyRateVnd: 55_000,
      monthlyAllowanceVnd: 500_000,
    };
    const days = generateYear2027Schedule(anchor, state.overridesByDate);

    const jan = computeMonthlySalaryEstimate(
      days,
      anchor,
      [
        {
          id: 'd1',
          date: '2027-01-08',
          colleagueName: 'Chị Lan',
          direction: 'owed_to_me',
          hours: 6,
          ratePerHour: 40_000,
          note: '',
          settled: false,
        },
      ],
      1,
    );

    expect(jan.ondaEffectiveHours).toBe(84);
    expect(jan.rohaEffectiveHours).toBe(62);
    expect(jan.ondaPayVnd).toBe(84 * 60_000);
    expect(jan.rohaPayVnd).toBe(62 * 55_000);
    expect(jan.allowanceVnd).toBe(500_000);
    expect(jan.debtNetVnd).toBe(240_000);
    expect(jan.totalEstimatedVnd).toBe(84 * 60_000 + 62 * 55_000 + 500_000 + 240_000);
  });

  it('computes full-year 2027 salary totals across 12 months', () => {
    const state = createDefaultScheduleState();
    const days = generateYear2027Schedule(state.anchor, state.overridesByDate);
    const year = computeYear2027SalaryEstimates(days, state.anchor, []);

    expect(year.months).toHaveLength(12);
    expect(year.grandTotalVnd).toBe(year.totalOndaPayVnd + year.totalRohaPayVnd);
    expect(year.grandTotalVnd).toBeGreaterThan(0);
  });
});
