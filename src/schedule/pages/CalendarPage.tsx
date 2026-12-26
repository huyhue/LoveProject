import { CalendarCheck2, Clock3 } from 'lucide-react';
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

      <CalendarMonthGrid days={monthDays} onSelectDay={onSelectDay} />
    </div>
  );
}
