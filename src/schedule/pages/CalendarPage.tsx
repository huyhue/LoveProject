import { useEffect, useState } from 'react';
import {
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  Clock3,
  Filter,
} from 'lucide-react';
import { CalendarMonthGrid } from '../components/CalendarMonthGrid';
import { CalendarWeekView } from '../components/CalendarWeekView';
import { computeMonthlySummary } from '../services/monthlyStatsService';
import { GeneratedWorkDay } from '../types/schedule';

export type CalendarViewMode = 'month' | 'week';
export type CalendarQuickFilter = 'all' | 'onda' | 'roha' | 'multiplier' | 'noted';

export function matchesCalendarFilter(
  day: GeneratedWorkDay,
  filter: CalendarQuickFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'onda') return day.status !== 'off' && day.hours > 0 && day.spa === 'ONDA';
  if (filter === 'roha') return day.status !== 'off' && day.hours > 0 && day.spa === 'ROHA';
  if (filter === 'multiplier') return day.payMultiplier > 1;
  if (filter === 'noted') {
    return Boolean(day.note.trim()) || Boolean(day.colleagueName.trim()) || day.isOverridden;
  }
  return true;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: CalendarQuickFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'onda', label: 'ONDA' },
  { id: 'roha', label: 'ROHA' },
  { id: 'multiplier', label: 'Nhân lương' },
  { id: 'noted', label: 'Ghi chú / Đổi ca' },
];

export interface CalendarPageProps {
  readonly month: number;
  readonly monthDays: readonly GeneratedWorkDay[];
  readonly onSelectDay: (day: GeneratedWorkDay) => void;
}

export function CalendarPage({ month, monthDays, onSelectDay }: CalendarPageProps) {
  const summary = computeMonthlySummary(monthDays, month);
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [quickFilter, setQuickFilter] = useState<CalendarQuickFilter>('all');
  const [activeWeekIndex, setActiveWeekIndex] = useState<number>(
    () => monthDays[0]?.weekIndex ?? 0,
  );

  useEffect(() => {
    const hasWeek = monthDays.some((d) => d.weekIndex === activeWeekIndex);
    if (!hasWeek && monthDays[0]) {
      setActiveWeekIndex(monthDays[0].weekIndex);
    }
  }, [monthDays, activeWeekIndex]);

  const filterPredicate =
    quickFilter === 'all'
      ? undefined
      : (day: GeneratedWorkDay) => matchesCalendarFilter(day, quickFilter);

  const matchCount = filterPredicate
    ? monthDays.filter(filterPredicate).length
    : monthDays.length;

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

      {/* View Mode & Quick Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant">
            <Filter className="h-3.5 w-3.5 text-primary" />
          </span>
          {FILTER_OPTIONS.map((opt) => {
            const active = quickFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setQuickFilter(opt.id)}
                className={`min-h-[30px] rounded-full border px-3 text-[11px] font-medium transition ${
                  active
                    ? 'border-primary/50 bg-primary/20 text-primary'
                    : 'border-white/15 bg-white/5 text-on-surface-variant hover:bg-white/10 hover:text-tertiary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
          {quickFilter !== 'all' && (
            <span className="text-[11px] font-medium text-primary">
              ({matchCount} ngày)
            </span>
          )}
        </div>

        <div className="inline-flex items-center rounded-full border border-white/15 bg-black/30 p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('month')}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition ${
              viewMode === 'month'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-tertiary'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Theo tháng</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('week')}
            className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 text-[11px] font-medium transition ${
              viewMode === 'week'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-tertiary'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            <span>Xem tuần</span>
          </button>
        </div>
      </div>

      {viewMode === 'month' ? (
        <CalendarMonthGrid
          days={monthDays}
          onSelectDay={onSelectDay}
          filterPredicate={filterPredicate}
        />
      ) : (
        <CalendarWeekView
          monthDays={monthDays}
          activeWeekIndex={activeWeekIndex}
          onChangeWeek={setActiveWeekIndex}
          onSelectDay={onSelectDay}
          filterPredicate={filterPredicate}
        />
      )}
    </div>
  );
}
