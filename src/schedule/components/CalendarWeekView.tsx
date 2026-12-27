import { ChevronLeft, ChevronRight, StickyNote, Users } from 'lucide-react';
import { getVietnamHoliday } from '../services/vietnamHolidaysService';
import { GeneratedWorkDay } from '../types/schedule';

const FULL_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export interface CalendarWeekViewProps {
  readonly monthDays: readonly GeneratedWorkDay[];
  readonly activeWeekIndex: number;
  readonly onChangeWeek: (weekIndex: number) => void;
  readonly onSelectDay?: (day: GeneratedWorkDay) => void;
  readonly filterPredicate?: (day: GeneratedWorkDay) => boolean;
}

export function CalendarWeekView({
  monthDays,
  activeWeekIndex,
  onChangeWeek,
  onSelectDay,
  filterPredicate,
}: CalendarWeekViewProps) {
  const weekIndices = Array.from(new Set(monthDays.map((d) => d.weekIndex))).sort(
    (a, b) => a - b,
  );
  const resolvedIndex = weekIndices.includes(activeWeekIndex)
    ? activeWeekIndex
    : (weekIndices[0] ?? 0);

  const pos = weekIndices.indexOf(resolvedIndex);
  const weekDays = monthDays.filter((d) => d.weekIndex === resolvedIndex);
  const weekSpa = weekDays[0]?.defaultSpa ?? 'ONDA';

  const visibleDays = filterPredicate ? weekDays.filter(filterPredicate) : weekDays;

  return (
    <div className="space-y-3" data-testid="schedule-week-view">
      {/* Week Switcher */}
      <div className="glass-card flex items-center justify-between rounded-card border border-white/10 px-3 py-2.5">
        <button
          type="button"
          disabled={pos <= 0}
          onClick={() => pos > 0 && onChangeWeek(weekIndices[pos - 1])}
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/30 px-3 text-xs font-medium text-tertiary hover:bg-white/10 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Tuần trước</span>
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-tertiary">
          <span>
            Tuần {pos + 1}/{weekIndices.length}
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              weekSpa === 'ONDA'
                ? 'bg-pink-500/20 text-pink-200 ring-1 ring-pink-400/40'
                : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
            }`}
          >
            {weekSpa}
          </span>
        </div>

        <button
          type="button"
          disabled={pos < 0 || pos >= weekIndices.length - 1}
          onClick={() =>
            pos >= 0 && pos < weekIndices.length - 1 && onChangeWeek(weekIndices[pos + 1])
          }
          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-white/15 bg-black/30 px-3 text-xs font-medium text-tertiary hover:bg-white/10 disabled:opacity-40"
        >
          <span>Tuần sau</span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 7-Day Card List */}
      {visibleDays.length === 0 ? (
        <div className="glass-card rounded-card border border-white/10 p-6 text-center text-xs text-on-surface-variant">
          Không có ngày nào khớp bộ lọc trong tuần này.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {visibleDays.map((day) => {
            const isWorking = day.status !== 'off' && day.hours > 0;
            const isOnda = day.spa === 'ONDA';
            const isSplit = day.isSplitShift && isWorking;
            const isRed = !isSplit && day.shiftColor === 'red' && isWorking;
            const holiday = getVietnamHoliday(day.date);

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => onSelectDay?.(day)}
                className={`flex flex-col justify-between rounded-card border border-white/10 p-3.5 text-left transition hover:brightness-110 ${
                  isWorking
                    ? isOnda
                      ? 'bg-pink-500/25 hover:bg-pink-500/35'
                      : 'bg-emerald-500/25 hover:bg-emerald-500/35'
                    : isOnda
                      ? 'bg-pink-500/10 hover:bg-pink-500/15'
                      : 'bg-emerald-500/10 hover:bg-emerald-500/15'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-on-surface-variant">
                      {FULL_WEEKDAYS[day.dayOfWeek]}
                    </p>
                    <p className="text-base font-bold tabular-nums text-tertiary">
                      {day.dayOfMonth}/{day.month}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {holiday && (
                      <span
                        title={`${holiday.name} · Gợi ý x${holiday.suggestedMultiplier}`}
                        className="rounded bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-amber-300/40"
                      >
                        {holiday.shortLabel}
                      </span>
                    )}
                    {day.payMultiplier > 1 && (
                      <span className="rounded bg-primary/30 px-1.5 py-0.5 text-[10px] font-bold text-primary">
                        x{day.payMultiplier}
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isOnda
                          ? 'bg-pink-500/25 text-pink-100'
                          : 'bg-emerald-500/25 text-emerald-100'
                      }`}
                    >
                      {day.spa}
                    </span>
                  </div>
                </div>

                <div className="mt-3 space-y-1">
                  {isWorking ? (
                    <>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${
                          isSplit
                            ? 'bg-violet-500/35 text-violet-100'
                            : isRed
                              ? 'bg-rose-500/30 text-rose-100'
                              : 'bg-amber-400/25 text-amber-100'
                        }`}
                      >
                        {isSplit ? `Ca gãy · ${day.hours}h` : `${day.hours}h`}
                      </span>
                      <p className="text-xs text-tertiary">
                        {day.isSplitShift && day.segments.length > 0
                          ? day.segments
                              .map((s) => `${s.startTime}–${s.endTime}`)
                              .join(' & ')
                          : `${day.startTime}–${day.endTime}`}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs italic text-on-surface-variant">Nghỉ</p>
                  )}

                  {(day.colleagueName || day.note) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-primary">
                      {day.colleagueName && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          <span>{day.colleagueName}</span>
                        </span>
                      )}
                      {day.note && (
                        <span className="inline-flex items-center gap-1 text-tertiary/90">
                          <StickyNote className="h-3 w-3" />
                          <span className="truncate">{day.note}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
