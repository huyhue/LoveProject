import { CalendarCheck2, Clock3, Sparkles } from 'lucide-react';
import { CalendarMonthGrid } from '../components/CalendarMonthGrid';
import { computeMonthlySummary } from '../services/monthlyStatsService';
import { GeneratedWorkDay } from '../types/schedule';

export interface CalendarPageProps {
  readonly month: number;
  readonly monthDays: readonly GeneratedWorkDay[];
  readonly onSelectDay: (day: GeneratedWorkDay) => void;
}

export function CalendarPage({ month, monthDays, onSelectDay }: CalendarPageProps) {
  const summary = computeMonthlySummary(monthDays, month);

  return (
    <div className="space-y-4" data-testid="schedule-calendar-page">
      {/* Month Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-card rounded-card p-3.5">
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>Tổng ca tháng {month}</span>
            <CalendarCheck2 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {summary.totalShifts} ca
          </p>
        </div>

        <div className="glass-card rounded-card p-3.5">
          <div className="flex items-center justify-between text-[11px] text-on-surface-variant">
            <span>Tổng giờ làm</span>
            <Clock3 className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {summary.totalHours} giờ
          </p>
          {summary.effectiveHours !== summary.totalHours && (
            <p className="text-[10px] text-primary">
              Quy đổi hệ số: {summary.effectiveHours}h
            </p>
          )}
        </div>

        <div className="glass-card rounded-card p-3.5">
          <div className="flex items-center justify-between text-[11px] text-pink-200">
            <span>Spa ONDA</span>
            <span className="rounded-full bg-pink-500/20 px-2 py-0.5 text-[10px] font-bold">
              ONDA
            </span>
          </div>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {summary.ondaHours} giờ
          </p>
          <p className="text-[10px] text-on-surface-variant">{summary.ondaShifts} ca</p>
        </div>

        <div className="glass-card rounded-card p-3.5">
          <div className="flex items-center justify-between text-[11px] text-emerald-200">
            <span>Spa ROHA</span>
            <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold">
              ROHA
            </span>
          </div>
          <p className="mt-1.5 tabular-nums text-xl font-bold text-tertiary">
            {summary.rohaHours} giờ
          </p>
          <p className="text-[10px] text-on-surface-variant">{summary.rohaShifts} ca</p>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-amber-400/50 ring-1 ring-amber-300/60" />
            <span>Ca Vàng 6h (17:30–23:30)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-rose-500/50 ring-1 ring-rose-400/60" />
            <span>Ca Đỏ 10h (07:00–17:00)</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-primary">
          <Sparkles className="h-3 w-3" />
          <span>Bấm vào từng ngày để chỉnh ca, nhân lương hoặc ghi chú</span>
        </span>
      </div>

      <CalendarMonthGrid days={monthDays} onSelectDay={onSelectDay} />
    </div>
  );
}
