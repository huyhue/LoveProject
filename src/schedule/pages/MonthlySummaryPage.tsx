import { BarChart3, CalendarCheck2, Clock3, Download } from 'lucide-react';
import {
  computeYear2027MonthlySummaries,
  exportScheduleCsv,
} from '../services/monthlyStatsService';
import { GeneratedWorkDay } from '../types/schedule';

export interface MonthlySummaryPageProps {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly onOpenMonth: (month: number) => void;
}

export function MonthlySummaryPage({ allDays, onOpenMonth }: MonthlySummaryPageProps) {
  const summaries = computeYear2027MonthlySummaries(allDays);

  const yearTotals = summaries.reduce(
    (acc, m) => ({
      shifts: acc.shifts + m.totalShifts,
      hours: acc.hours + m.totalHours,
      effectiveHours: acc.effectiveHours + m.effectiveHours,
      ondaHours: acc.ondaHours + m.ondaHours,
      rohaHours: acc.rohaHours + m.rohaHours,
    }),
    { shifts: 0, hours: 0, effectiveHours: 0, ondaHours: 0, rohaHours: 0 },
  );

  const downloadCsv = (month?: number) => {
    const csv = exportScheduleCsv(allDays, month);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = month ? `lich-lam-viec-2027-thang-${month}.csv` : 'lich-lam-viec-2027-ca-nam.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5" data-testid="schedule-summary-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold text-tertiary">
            Tổng hợp Giờ làm 12 Tháng · 2027
          </h2>
        </div>

        <button
          type="button"
          onClick={() => downloadCsv()}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Xuất CSV cả năm</span>
        </button>
      </div>

      {/* Year KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-card rounded-card p-4">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Tổng ca năm 2027</span>
            <CalendarCheck2 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {yearTotals.shifts} ca
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>Tổng giờ thực tế</span>
            <Clock3 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.hours * 100) / 100}h
          </p>
          <p className="text-[11px] text-primary">
            Quy đổi hệ số: {Math.round(yearTotals.effectiveHours * 100) / 100}h
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <span className="text-xs text-pink-200">Tổng giờ ONDA</span>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.ondaHours * 100) / 100}h
          </p>
        </div>
        <div className="glass-card rounded-card p-4">
          <span className="text-xs text-emerald-200">Tổng giờ ROHA</span>
          <p className="mt-2 tabular-nums text-xl font-bold text-tertiary">
            {Math.round(yearTotals.rohaHours * 100) / 100}h
          </p>
        </div>
      </div>

      {/* 12 Months Table */}
      <div className="glass-card overflow-hidden rounded-card border border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="border-b border-white/10 bg-[#221218]/90 text-[11px] uppercase tracking-wider text-on-surface-variant">
              <tr>
                <th className="px-4 py-3">Tháng</th>
                <th className="px-4 py-3 text-right">Số ca</th>
                <th className="px-4 py-3 text-right">Tổng giờ</th>
                <th className="px-4 py-3 text-right">Giờ ONDA</th>
                <th className="px-4 py-3 text-right">Giờ ROHA</th>
                <th className="px-4 py-3 text-right">Giờ hệ số</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {summaries.map((m) => (
                <tr key={m.month} className="hover:bg-white/[0.03]">
                  <td className="px-4 py-3 font-semibold text-tertiary">
                    <button
                      type="button"
                      onClick={() => onOpenMonth(m.month)}
                      className="hover:text-primary hover:underline"
                    >
                      Tháng {m.month} / 2027
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{m.totalShifts}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-bold text-tertiary">
                    {m.totalHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-pink-200">
                    {m.ondaHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-200">
                    {m.rohaHours}h
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-primary">
                    {m.effectiveHours}h
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => downloadCsv(m.month)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:bg-white/15"
                    >
                      <Download className="h-3 w-3" />
                      <span>CSV</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
