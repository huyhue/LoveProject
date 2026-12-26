import { StickyNote, Users } from 'lucide-react';
import { GeneratedWorkDay, SpaId } from '../types/schedule';

const WEEKDAY_HEADERS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN'];

interface CalendarWeekRow {
  weekIndex: number;
  spa: SpaId;
  cells: Array<GeneratedWorkDay | null>;
}

function buildMonthWeekRows(days: readonly GeneratedWorkDay[]): CalendarWeekRow[] {
  if (days.length === 0) return [];
  const rows: CalendarWeekRow[] = [];
  let currentCells: Array<GeneratedWorkDay | null> = Array(7).fill(null);
  let currentWeekIndex = days[0].weekIndex;
  let currentSpa = days[0].defaultSpa;

  for (const day of days) {
    if (day.weekIndex !== currentWeekIndex) {
      rows.push({ weekIndex: currentWeekIndex, spa: currentSpa, cells: currentCells });
      currentCells = Array(7).fill(null);
      currentWeekIndex = day.weekIndex;
      currentSpa = day.defaultSpa;
    }
    // Convert Sunday (0) -> 6, Mon (1) -> 0 .. Sat (6) -> 5
    const colIndex = day.dayOfWeek === 0 ? 6 : day.dayOfWeek - 1;
    currentCells[colIndex] = day;
  }
  rows.push({ weekIndex: currentWeekIndex, spa: currentSpa, cells: currentCells });
  return rows;
}

export interface CalendarMonthGridProps {
  readonly days: readonly GeneratedWorkDay[];
  readonly onSelectDay?: (day: GeneratedWorkDay) => void;
}

export function CalendarMonthGrid({ days, onSelectDay }: CalendarMonthGridProps) {
  const weekRows = buildMonthWeekRows(days);

  return (
    <div className="glass-card overflow-hidden rounded-card border border-white/10">
      <div className="overflow-x-auto">
        <div className="min-w-[780px]">
          {/* Header Row */}
          <div className="grid grid-cols-[100px_repeat(7,minmax(0,1fr))] border-b border-white/10 bg-[#221218]/90 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            <div className="px-3 py-3 text-center">Spa tuần</div>
            {WEEKDAY_HEADERS.map((label) => (
              <div key={label} className="border-l border-white/10 px-2.5 py-3 text-center">
                {label}
              </div>
            ))}
          </div>

          {/* Week Rows */}
          <div className="divide-y divide-white/10">
            {weekRows.map((week) => {
              const isOnda = week.spa === 'ONDA';
              return (
                <div
                  key={week.weekIndex}
                  className="grid grid-cols-[100px_repeat(7,minmax(0,1fr))]"
                >
                  {/* Week Spa Badge Column */}
                  <div className="flex flex-col items-center justify-center gap-1 bg-black/20 p-2 text-center">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide ${
                        isOnda
                          ? 'bg-pink-500/20 text-pink-200 ring-1 ring-pink-400/40'
                          : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                      }`}
                    >
                      {week.spa}
                    </span>
                    <span className="text-[10px] text-on-surface-variant">
                      Tuần {week.weekIndex + 1}
                    </span>
                  </div>

                  {/* 7 Day Cells */}
                  {week.cells.map((day, idx) => {
                    if (!day) {
                      return (
                        <div
                          key={`empty-${week.weekIndex}-${idx}`}
                          className="min-h-[96px] border-l border-white/10 bg-black/15"
                        />
                      );
                    }

                    const isYellow = day.shiftColor === 'yellow' && day.status !== 'off';
                    const isRed = day.shiftColor === 'red' && day.status !== 'off';

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => onSelectDay?.(day)}
                        className={`group flex min-h-[96px] flex-col justify-between border-l border-white/10 p-2 text-left transition hover:brightness-110 ${
                          isRed
                            ? 'bg-rose-500/18 hover:bg-rose-500/25'
                            : isYellow
                              ? 'bg-amber-400/15 hover:bg-amber-400/22'
                              : 'bg-transparent hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`tabular-nums text-xs font-bold ${
                              isRed
                                ? 'text-rose-200'
                                : isYellow
                                  ? 'text-amber-200'
                                  : 'text-on-surface-variant'
                            }`}
                          >
                            {day.dayOfMonth}
                          </span>

                          <div className="flex items-center gap-1">
                            {day.payMultiplier > 1 && (
                              <span className="rounded bg-primary/25 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                                x{day.payMultiplier}
                              </span>
                            )}
                            {day.spa !== day.defaultSpa && (
                              <span className="rounded bg-white/15 px-1 py-0.5 text-[9px] font-semibold text-tertiary">
                                {day.spa}
                              </span>
                            )}
                          </div>
                        </div>

                        {day.status !== 'off' && day.hours > 0 ? (
                          <div className="space-y-0.5">
                            <span
                              className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                isRed
                                  ? 'bg-rose-500/30 text-rose-100'
                                  : 'bg-amber-400/25 text-amber-100'
                              }`}
                            >
                              {day.hours}h
                            </span>
                            <p className="tabular-nums text-[10px] text-tertiary/90">
                              {day.startTime}–{day.endTime}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[10px] text-on-surface-variant/60">Nghỉ</span>
                        )}

                        {(day.note || day.colleagueName) && (
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-primary">
                            {day.colleagueName ? (
                              <Users className="h-3 w-3 shrink-0" />
                            ) : (
                              <StickyNote className="h-3 w-3 shrink-0" />
                            )}
                            <span className="truncate">
                              {day.note || day.colleagueName}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
