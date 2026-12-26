import { ColleagueDebtEntry } from '../types/schedule';

export const DEFAULT_HOURLY_DEBT_RATE = 40_000;

export interface ColleagueDebtPersonSummary {
  colleagueName: string;
  owedToMeHours: number;
  iOweHours: number;
  /** > 0: họ nợ mình; < 0: mình nợ họ */
  netHours: number;
  netAmountVnd: number;
  unsettledCount: number;
}

export interface ColleagueDebtTotals {
  totalOwedToMeHours: number;
  totalOwedToMeVnd: number;
  totalIOweHours: number;
  totalIOweVnd: number;
  netBalanceHours: number;
  netBalanceVnd: number;
  byColleague: ColleagueDebtPersonSummary[];
}

export function formatScheduleVnd(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString('vi-VN')}đ`;
}

export function computeColleagueDebtTotals(
  entries: readonly ColleagueDebtEntry[],
): ColleagueDebtTotals {
  const map = new Map<string, ColleagueDebtPersonSummary & { netVndRaw: number }>();
  let totalOwedToMeHours = 0;
  let totalOwedToMeVnd = 0;
  let totalIOweHours = 0;
  let totalIOweVnd = 0;

  for (const entry of entries) {
    const name = entry.colleagueName.trim() || 'Đồng nghiệp';
    const key = name.toLowerCase();
    const hours = Number.isFinite(entry.hours) && entry.hours > 0 ? entry.hours : 0;
    const rate =
      Number.isFinite(entry.ratePerHour) && entry.ratePerHour > 0
        ? entry.ratePerHour
        : DEFAULT_HOURLY_DEBT_RATE;

    if (!map.has(key)) {
      map.set(key, {
        colleagueName: name,
        owedToMeHours: 0,
        iOweHours: 0,
        netHours: 0,
        netAmountVnd: 0,
        unsettledCount: 0,
        netVndRaw: 0,
      });
    }

    if (entry.settled) continue;

    const bucket = map.get(key)!;
    bucket.unsettledCount += 1;
    const vnd = Math.round(hours * rate);

    if (entry.direction === 'owed_to_me') {
      bucket.owedToMeHours += hours;
      bucket.netHours += hours;
      bucket.netVndRaw += vnd;
      totalOwedToMeHours += hours;
      totalOwedToMeVnd += vnd;
    } else {
      bucket.iOweHours += hours;
      bucket.netHours -= hours;
      bucket.netVndRaw -= vnd;
      totalIOweHours += hours;
      totalIOweVnd += vnd;
    }
  }

  const byColleague = Array.from(map.values())
    .map((item) => ({
      colleagueName: item.colleagueName,
      owedToMeHours: Math.round(item.owedToMeHours * 100) / 100,
      iOweHours: Math.round(item.iOweHours * 100) / 100,
      netHours: Math.round(item.netHours * 100) / 100,
      netAmountVnd: Math.round(item.netVndRaw),
      unsettledCount: item.unsettledCount,
    }))
    .sort((a, b) => Math.abs(b.netAmountVnd) - Math.abs(a.netAmountVnd));

  return {
    totalOwedToMeHours: Math.round(totalOwedToMeHours * 100) / 100,
    totalOwedToMeVnd: Math.round(totalOwedToMeVnd),
    totalIOweHours: Math.round(totalIOweHours * 100) / 100,
    totalIOweVnd: Math.round(totalIOweVnd),
    netBalanceHours: Math.round((totalOwedToMeHours - totalIOweHours) * 100) / 100,
    netBalanceVnd: Math.round(totalOwedToMeVnd - totalIOweVnd),
    byColleague,
  };
}
