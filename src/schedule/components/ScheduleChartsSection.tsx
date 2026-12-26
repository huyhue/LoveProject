import { useState } from 'react';
import { AlertTriangle, CheckCircle2, TrendingUp } from 'lucide-react';
import { formatScheduleVnd } from '../services/colleagueDebtService';
import { MonthlyWorkSummary } from '../services/monthlyStatsService';
import { MonthlySalaryEstimate } from '../services/salaryEstimatorService';
import {
  DEFAULT_WEEKLY_OVERLOAD_HOURS,
  WeeklyWorkloadSummary,
} from '../services/scheduleAnalyticsService';

export interface ScheduleChartsSectionProps {
  readonly yearLabel: string;
  readonly summaries: readonly MonthlyWorkSummary[];
  readonly salaryMonths: readonly MonthlySalaryEstimate[];
  readonly overloadedWeeks: readonly WeeklyWorkloadSummary[];
}

function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function ScheduleChartsSection({
  yearLabel,
  summaries,
  salaryMonths,
  overloadedWeeks,
}: ScheduleChartsSectionProps) {
  const [hoveredHoursMonth, setHoveredHoursMonth] = useState<number | null>(null);
  const [hoveredSalaryMonth, setHoveredSalaryMonth] = useState<number | null>(null);

  const maxSpaHours = Math.max(
    10,
    ...summaries.map((m) => Math.max(m.ondaHours, m.rohaHours)),
  );
  const maxSalaryVnd = Math.max(
    1_000_000,
    ...salaryMonths.map((s) => s.totalEstimatedVnd),
  );

  const activeHoursSummary =
    hoveredHoursMonth !== null
      ? summaries.find((s) => s.month === hoveredHoursMonth) ?? null
      : null;

  const activeSalarySummary =
    hoveredSalaryMonth !== null
      ? salaryMonths.find((s) => s.month === hoveredSalaryMonth) ?? null
      : null;

  // SVG dimensions for salary trend chart
  const chartW = 560;
  const chartH = 160;
  const padX = 24;
  const padY = 18;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const salaryPoints = salaryMonths.map((item, idx) => {
    const x = padX + (idx / Math.max(1, salaryMonths.length - 1)) * innerW;
    const ratio = maxSalaryVnd > 0 ? item.totalEstimatedVnd / maxSalaryVnd : 0;
    const y = padY + innerH - ratio * innerH;
    return { ...item, x, y };
  });

  const linePointsAttr = salaryPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPathAttr =
    salaryPoints.length > 0
      ? `M ${salaryPoints[0].x},${padY + innerH} ` +
        salaryPoints.map((p) => `L ${p.x},${p.y}`).join(' ') +
        ` L ${salaryPoints[salaryPoints.length - 1].x},${padY + innerH} Z`
      : '';

  return (
    <div className="space-y-4" data-testid="schedule-charts-section">
      {/* Overload Warning Card */}
      <div
        className={`glass-card flex flex-col gap-2 rounded-card border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
          overloadedWeeks.length > 0
            ? 'border-amber-400/35 bg-amber-500/10'
            : 'border-emerald-400/25 bg-emerald-500/10'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {overloadedWeeks.length > 0 ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          )}
          <div className="text-xs">
            <p className="font-semibold text-tertiary">
              {overloadedWeeks.length > 0
                ? `Cảnh báo: Có ${overloadedWeeks.length} tuần vượt ngưỡng ${DEFAULT_WEEKLY_OVERLOAD_HOURS} giờ/tuần`
                : `Nhịp làm việc cân bằng (không có tuần nào vượt ${DEFAULT_WEEKLY_OVERLOAD_HOURS}h)`}
            </p>
            {overloadedWeeks.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {overloadedWeeks.slice(0, 6).map((w) => (
                  <span
                    key={w.weekIndex}
                    className="rounded-full border border-amber-400/35 bg-black/30 px-2.5 py-0.5 text-[11px] text-amber-200"
                  >
                    Tuần {formatShortDate(w.startDate)}–{formatShortDate(w.endDate)}:{' '}
                    <strong>{w.totalHours}h</strong> ({w.workShifts} ca)
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Two Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Chart 1: ONDA vs ROHA 12 months */}
        <div className="glass-card rounded-card border border-white/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-tertiary">
                So sánh giờ ONDA vs ROHA · {yearLabel}
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                {activeHoursSummary
                  ? `Tháng ${activeHoursSummary.month}: ONDA ${activeHoursSummary.ondaHours}h · ROHA ${activeHoursSummary.rohaHours}h (Tổng ${activeHoursSummary.totalHours}h)`
                  : 'Di chuột hoặc chạm vào cột để xem chi tiết tháng'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="inline-flex items-center gap-1 text-pink-200">
                <span className="h-2.5 w-2.5 rounded-sm bg-pink-400" />
                ONDA
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-200">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                ROHA
              </span>
            </div>
          </div>

          <div className="mt-4 flex h-44 items-end gap-1.5 sm:gap-2">
            {summaries.map((m) => {
              const ondaPct = Math.round((m.ondaHours / maxSpaHours) * 100);
              const rohaPct = Math.round((m.rohaHours / maxSpaHours) * 100);
              const isActive = hoveredHoursMonth === m.month;
              return (
                <button
                  key={m.month}
                  type="button"
                  onMouseEnter={() => setHoveredHoursMonth(m.month)}
                  onMouseLeave={() => setHoveredHoursMonth(null)}
                  onClick={() => setHoveredHoursMonth(m.month)}
                  className={`group flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-lg px-0.5 py-1 transition ${
                    isActive ? 'bg-white/10' : 'hover:bg-white/5'
                  }`}
                  aria-label={`Tháng ${m.month}: ONDA ${m.ondaHours}h, ROHA ${m.rohaHours}h`}
                >
                  <div className="flex h-32 w-full items-end justify-center gap-0.5">
                    <div
                      className="w-2 rounded-t bg-pink-400/85 transition-all group-hover:bg-pink-300 sm:w-2.5"
                      style={{ height: `${Math.max(4, ondaPct)}%` }}
                    />
                    <div
                      className="w-2 rounded-t bg-emerald-400/85 transition-all group-hover:bg-emerald-300 sm:w-2.5"
                      style={{ height: `${Math.max(4, rohaPct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-on-surface-variant">
                    T{m.month}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Salary Trend 12 months */}
        <div className="glass-card rounded-card border border-white/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-tertiary">
                <TrendingUp className="h-3.5 w-3.5 text-primary" />
                <span>Xu hướng Thu nhập dự kiến · {yearLabel}</span>
              </h3>
              <p className="text-[11px] text-on-surface-variant">
                {activeSalarySummary
                  ? `Tháng ${activeSalarySummary.month}/${yearLabel}: ${formatScheduleVnd(activeSalarySummary.totalEstimatedVnd)}`
                  : 'Di chuột hoặc chạm vào điểm tháng để xem mức lương'}
              </p>
            </div>
          </div>

          <div className="mt-3">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="h-44 w-full overflow-visible"
              role="img"
              aria-label={`Biểu đồ thu nhập dự kiến năm ${yearLabel}`}
            >
              <defs>
                <linearGradient id="scheduleSalaryGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f472b6" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#f472b6" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {[0.25, 0.5, 0.75, 1].map((g) => {
                const y = padY + innerH * (1 - g);
                return (
                  <line
                    key={g}
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="3 3"
                  />
                );
              })}

              {areaPathAttr && <path d={areaPathAttr} fill="url(#scheduleSalaryGrad)" />}
              {linePointsAttr && (
                <polyline
                  fill="none"
                  stroke="#f472b6"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={linePointsAttr}
                />
              )}

              {salaryPoints.map((pt) => {
                const isActive = hoveredSalaryMonth === pt.month;
                return (
                  <g
                    key={pt.month}
                    onMouseEnter={() => setHoveredSalaryMonth(pt.month)}
                    onMouseLeave={() => setHoveredSalaryMonth(null)}
                    onClick={() => setHoveredSalaryMonth(pt.month)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 6 : 4}
                      fill={isActive ? '#fbcfe8' : '#f472b6'}
                      stroke="#1a0d12"
                      strokeWidth="2"
                    />
                    <text
                      x={pt.x}
                      y={chartH - 2}
                      textAnchor="middle"
                      fontSize="10"
                      fill="rgba(255,255,255,0.55)"
                    >
                      T{pt.month}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
