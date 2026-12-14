import { useEffect, useState } from 'react';
import { Cake, ChevronUp, Flag, Sparkles } from 'lucide-react';
import {
  calculateCountdownBreakdown,
  formatDisplayDate,
  UpcomingMilestone,
} from '../../services/dateCalculator';

export interface MilestoneDigitalClockGridProps {
  readonly upcoming: readonly UpcomingMilestone[];
  readonly onCollapse: () => void;
}

function pad2(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0');
}

export function MilestoneDigitalClockGrid({
  upcoming,
  onCollapse,
}: MilestoneDigitalClockGridProps) {
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-2.5" data-testid="milestone-digital-clock-grid">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {upcoming.map((ms, index) => {
          const cd = calculateCountdownBreakdown(ms.dateKey, liveNow);
          const segments = [
            { label: 'Năm', value: cd.years, accent: false },
            { label: 'Tháng', value: cd.months, accent: false },
            { label: 'Ngày', value: cd.days, accent: true },
            { label: 'Giờ', value: cd.hours, accent: false },
            { label: 'Phút', value: cd.minutes, accent: false },
            { label: 'Giây', value: cd.seconds, accent: true },
          ];

          return (
            <div
              key={ms.id}
              data-testid={`milestone-clock-card-${ms.id}`}
              className={`glass-card flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition ${
                index === 0
                  ? 'border-primary/40 bg-gradient-to-br from-[#2b141e]/85 via-[#1c0d14]/90 to-[#140a0f]/90 shadow-[0_8px_28px_rgba(244,162,158,0.14)]'
                  : 'border-white/15 bg-black/35'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                      index === 0
                        ? 'bg-primary/20 text-primary'
                        : 'bg-secondary/15 text-secondary'
                    }`}
                  >
                    {ms.type === 'custom' ? (
                      <Cake className="h-3.5 w-3.5" />
                    ) : (
                      <Flag className="h-3.5 w-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-tertiary">{ms.title}</p>
                    <p className="tabular-nums text-[10px] text-on-surface-variant">
                      {formatDisplayDate(ms.dateKey)}
                    </p>
                  </div>
                </div>

                {index === 0 && (
                  <span className="shrink-0 rounded-full border border-primary/35 bg-primary/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
                    Gần nhất
                  </span>
                )}
              </div>

              {cd.isToday ? (
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 py-2.5 text-xs font-semibold text-amber-100">
                  <Sparkles className="h-3.5 w-3.5 text-amber-200" />
                  <span>Chúc mừng kỷ niệm hôm nay!</span>
                </div>
              ) : (
                <div className="grid grid-cols-6 gap-1">
                  {segments.map((seg) => (
                    <div
                      key={seg.label}
                      className="flex flex-col items-center rounded-xl border border-white/10 bg-black/50 px-1 py-1.5 shadow-inner"
                    >
                      <span
                        className={`tabular-nums font-mono text-sm font-bold leading-none sm:text-[15px] ${
                          seg.accent ? 'text-primary-bright' : 'text-tertiary'
                        }`}
                      >
                        {pad2(seg.value)}
                      </span>
                      <span className="mt-1 text-[8px] font-medium uppercase tracking-wider text-on-surface-variant">
                        {seg.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onCollapse}
        className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] text-on-surface-variant transition hover:text-tertiary"
      >
        <ChevronUp className="h-3.5 w-3.5" />
        <span>Thu gọn mốc kỷ niệm</span>
      </button>
    </div>
  );
}
