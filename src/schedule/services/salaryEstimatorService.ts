import {
  ColleagueDebtEntry,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
} from '../types/schedule';
import { computeColleagueDebtTotals } from './colleagueDebtService';

export const DEFAULT_ONDA_HOURLY_RATE_VND = 50_000;
export const DEFAULT_ROHA_HOURLY_RATE_VND = 50_000;
export const DEFAULT_MONTHLY_ALLOWANCE_VND = 0;

export interface MonthlySalaryEstimate {
  month: number;
  workShifts: number;
  ondaEffectiveHours: number;
  rohaEffectiveHours: number;
  ondaPayVnd: number;
  rohaPayVnd: number;
  allowanceVnd: number;
  debtNetVnd: number;
  totalEstimatedVnd: number;
}

export interface YearSalaryEstimate {
  months: MonthlySalaryEstimate[];
  totalOndaPayVnd: number;
  totalRohaPayVnd: number;
  totalAllowanceVnd: number;
  totalDebtNetVnd: number;
  grandTotalVnd: number;
}

export function resolveSalaryRates(anchor: ScheduleAnchorConfig) {
  return {
    ondaHourlyRateVnd:
      typeof anchor.ondaHourlyRateVnd === 'number' && anchor.ondaHourlyRateVnd >= 0
        ? anchor.ondaHourlyRateVnd
        : DEFAULT_ONDA_HOURLY_RATE_VND,
    rohaHourlyRateVnd:
      typeof anchor.rohaHourlyRateVnd === 'number' && anchor.rohaHourlyRateVnd >= 0
        ? anchor.rohaHourlyRateVnd
        : DEFAULT_ROHA_HOURLY_RATE_VND,
    monthlyAllowanceVnd:
      typeof anchor.monthlyAllowanceVnd === 'number' && anchor.monthlyAllowanceVnd >= 0
        ? anchor.monthlyAllowanceVnd
        : DEFAULT_MONTHLY_ALLOWANCE_VND,
  };
}

export function computeMonthlySalaryEstimate(
  days: readonly GeneratedWorkDay[],
  anchor: ScheduleAnchorConfig,
  debts: readonly ColleagueDebtEntry[],
  month: number,
): MonthlySalaryEstimate {
  const rates = resolveSalaryRates(anchor);
  const monthDays = days.filter((d) => d.month === month);

  let workShifts = 0;
  let ondaEffectiveHours = 0;
  let rohaEffectiveHours = 0;

  for (const day of monthDays) {
    if (day.status === 'off' || day.hours <= 0) continue;
    workShifts += 1;
    const mult = day.payMultiplier > 0 ? day.payMultiplier : 1;

    if (day.segments.length > 0) {
      for (const seg of day.segments) {
        const spa = seg.spa ?? day.spa;
        const eff = seg.hours * mult;
        if (spa === 'ONDA') {
          ondaEffectiveHours += eff;
        } else {
          rohaEffectiveHours += eff;
        }
      }
    } else if (day.spa === 'ONDA') {
      ondaEffectiveHours += day.effectiveHours;
    } else {
      rohaEffectiveHours += day.effectiveHours;
    }
  }

  ondaEffectiveHours = Math.round(ondaEffectiveHours * 100) / 100;
  rohaEffectiveHours = Math.round(rohaEffectiveHours * 100) / 100;

  const ondaPayVnd = Math.round(ondaEffectiveHours * rates.ondaHourlyRateVnd);
  const rohaPayVnd = Math.round(rohaEffectiveHours * rates.rohaHourlyRateVnd);
  const allowanceVnd = workShifts > 0 ? Math.round(rates.monthlyAllowanceVnd) : 0;

  const yearPrefix = days[0]?.date.slice(0, 4) || '2027';
  const monthPrefix = `${yearPrefix}-${String(month).padStart(2, '0')}-`;
  const monthDebts = debts.filter((d) => !d.settled && d.date.startsWith(monthPrefix));
  const debtNetVnd = Math.round(computeColleagueDebtTotals(monthDebts).netBalanceVnd);

  const totalEstimatedVnd = ondaPayVnd + rohaPayVnd + allowanceVnd + debtNetVnd;

  return {
    month,
    workShifts,
    ondaEffectiveHours,
    rohaEffectiveHours,
    ondaPayVnd,
    rohaPayVnd,
    allowanceVnd,
    debtNetVnd,
    totalEstimatedVnd,
  };
}

export function computeYear2027SalaryEstimates(
  days: readonly GeneratedWorkDay[],
  anchor: ScheduleAnchorConfig,
  debts: readonly ColleagueDebtEntry[],
): YearSalaryEstimate {
  const months: MonthlySalaryEstimate[] = [];
  let totalOndaPayVnd = 0;
  let totalRohaPayVnd = 0;
  let totalAllowanceVnd = 0;
  let totalDebtNetVnd = 0;
  let grandTotalVnd = 0;

  for (let m = 1; m <= 12; m += 1) {
    const item = computeMonthlySalaryEstimate(days, anchor, debts, m);
    months.push(item);
    totalOndaPayVnd += item.ondaPayVnd;
    totalRohaPayVnd += item.rohaPayVnd;
    totalAllowanceVnd += item.allowanceVnd;
    totalDebtNetVnd += item.debtNetVnd;
    grandTotalVnd += item.totalEstimatedVnd;
  }

  return {
    months,
    totalOndaPayVnd,
    totalRohaPayVnd,
    totalAllowanceVnd,
    totalDebtNetVnd,
    grandTotalVnd,
  };
}
