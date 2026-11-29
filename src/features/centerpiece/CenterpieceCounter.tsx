import { CalendarHeart, Cake, Clock, Flag, Pin, Sparkles } from 'lucide-react';
import {
  calculateDaysTogether,
  calculateDurationBreakdown,
  formatDisplayDate,
  getTimeOfDayGreeting,
  getUpcomingMilestones,
} from '../../services/dateCalculator';
import { CustomMilestone, DailyLoveNote, PersonaId } from '../../types/app';

export interface CenterpieceCounterProps {
  readonly startDate: string;
  readonly customMilestones: CustomMilestone[];
  readonly todayNotes: DailyLoveNote[];
  readonly now: Date;
  readonly getPartnerName: (id: PersonaId) => string;
  readonly onOpenDailyCare: () => void;
}

export function CenterpieceCounter({
  startDate,
  customMilestones,
  todayNotes,
  now,
  getPartnerName,
  onOpenDailyCare,
}: CenterpieceCounterProps) {
  const daysTogether = calculateDaysTogether(startDate, now);
  const breakdown = calculateDurationBreakdown(startDate, now);
  const greeting = getTimeOfDayGreeting(now);
  const pinnedNote = todayNotes.find((n) => n.pinnedToCenter);
  const upcoming = getUpcomingMilestones(startDate, customMilestones, now, 3);

  return (
    <section className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-6 text-center sm:px-6">
      {/* Start Date Pill */}
      <div className="glass-pill mb-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium tracking-wide text-on-surface">
        <CalendarHeart className="h-3.5 w-3.5 text-primary" />
        <span>Hành trình của chúng mình · Từ {formatDisplayDate(startDate)}</span>
      </div>

      {/* Hero Counter */}
      <h1 className="tabular-nums font-display text-5xl font-semibold tracking-tight text-primary-bright drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)] sm:text-7xl">
        {daysTogether} Ngày
      </h1>
      <p className="tabular-nums mt-2 text-sm font-medium text-on-surface/90 sm:text-base">
        {breakdown.years} năm · {breakdown.months} tháng · {breakdown.days} ngày trọn vẹn
      </p>

      {/* Centerpiece Pinned Note OR Time-of-Day Greeting */}
      <button
        type="button"
        onClick={onOpenDailyCare}
        className="glass-card group mt-6 w-full max-w-xl rounded-card p-5 text-left transition hover:border-white/30 sm:p-6"
      >
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
            {pinnedNote ? <Pin className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>
              {pinnedNote
                ? `Lời nhắn ghim hôm nay · ${greeting.slotLabel}`
                : `Lời nhắc nhẹ · ${greeting.slotLabel}`}
            </span>
          </span>
          <span className="text-[11px] font-medium uppercase tracking-wider text-secondary opacity-85 group-hover:opacity-100">
            {pinnedNote ? 'Đặc biệt' : 'Chạm để viết'}
          </span>
        </div>

        <p className="font-display text-lg italic leading-relaxed text-tertiary sm:text-xl">
          “{pinnedNote ? pinnedNote.content : greeting.message}”
        </p>

        <div className="mt-3 flex items-center justify-between text-xs text-on-surface-variant">
          <span className="font-medium text-secondary">
            {pinnedNote ? `Từ ${getPartnerName(pinnedNote.author)}` : 'Yêu Mỗi Ngày'}
          </span>
          <span className="tabular-nums inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </button>

      {/* Upcoming Milestones */}
      {upcoming.length > 0 && (
        <div className="mt-5 grid w-full max-w-3xl grid-cols-1 gap-2.5 sm:grid-cols-3">
          {upcoming.map((ms) => (
            <div
              key={ms.id}
              className="glass-card flex items-center gap-3 rounded-2xl px-4 py-3 text-left"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/15 text-secondary">
                {ms.type === 'custom' ? (
                  <Cake className="h-4 w-4" />
                ) : (
                  <Flag className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-on-surface-variant">
                  {ms.daysRemaining === 0 ? 'Hôm nay!' : `Còn ${ms.daysRemaining} ngày`}
                </p>
                <p className="text-xs font-semibold leading-snug text-tertiary">{ms.title}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
