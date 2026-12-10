import { useMemo, useState } from 'react';
import {
  AlarmClock,
  CalendarHeart,
  Cake,
  ChevronDown,
  ChevronUp,
  Clock,
  Dices,
  Eye,
  EyeOff,
  Flag,
  MessageCircleHeart,
  Pin,
  Sparkles,
  Tv,
} from 'lucide-react';
import { CoupleMoodId } from '../../services/chatService';
import {
  calculateDaysTogether,
  calculateDurationBreakdown,
  formatDisplayDate,
  getLocalDateKey,
  getTimeOfDayGreeting,
  getUpcomingMilestones,
} from '../../services/dateCalculator';
import { resolveCoupleAtmosphere } from '../../services/moodAtmosphereService';
import { describeReminderSchedule, getCurrentTimeHHmm } from '../../services/reminderService';
import {
  CustomMilestone,
  DailyDeepTalkEntry,
  DailyLoveNote,
  LoveReminder,
  PersonaId,
  WatchPartyState,
} from '../../types/app';

export interface CenterpieceCounterProps {
  readonly startDate: string;
  readonly customMilestones: CustomMilestone[];
  readonly todayNotes: DailyLoveNote[];
  readonly reminders?: LoveReminder[];
  readonly watchParty?: WatchPartyState;
  readonly todayDeepTalk?: DailyDeepTalkEntry;
  readonly myChatMood?: CoupleMoodId | null;
  readonly partnerChatMood?: CoupleMoodId | null;
  readonly activePersona?: PersonaId;
  readonly now: Date;
  readonly getPartnerName: (id: PersonaId) => string;
  readonly onOpenDailyCare: () => void;
  readonly onOpenReminders?: () => void;
  readonly onOpenWheel?: () => void;
  readonly onOpenWatchParty?: () => void;
  readonly onOpenChat?: () => void;
}

export function CenterpieceCounter({
  startDate,
  customMilestones,
  todayNotes,
  reminders = [],
  watchParty,
  todayDeepTalk,
  myChatMood = null,
  partnerChatMood = null,
  activePersona = 'gia_huy',
  now,
  getPartnerName,
  onOpenDailyCare,
  onOpenReminders,
  onOpenWheel,
  onOpenWatchParty,
  onOpenChat,
}: CenterpieceCounterProps) {
  const [zenMode, setZenMode] = useState(false);
  const [showAllMilestones, setShowAllMilestones] = useState(false);

  const partnerPersona: PersonaId = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const coupleAtmosphere = useMemo(
    () => resolveCoupleAtmosphere({ myMood: myChatMood, partnerMood: partnerChatMood }),
    [myChatMood, partnerChatMood],
  );

  const daysTogether = calculateDaysTogether(startDate, now);
  const breakdown = calculateDurationBreakdown(startDate, now);
  const greeting = getTimeOfDayGreeting(now);
  const pinnedNote = todayNotes.find((n) => n.pinnedToCenter);
  const upcoming = getUpcomingMilestones(startDate, customMilestones, now, 3);

  const nextReminder = useMemo(() => {
    const active = reminders.filter((r) => r.enabled);
    if (active.length === 0) return null;

    const todayKey = getLocalDateKey(now);
    const currentHHmm = getCurrentTimeHHmm(now);
    const todayUpcoming = active
      .filter((r) => {
        const ranToday = r.lastTriggeredDate === todayKey;
        if (ranToday) return false;
        if (r.repeatDaily) return r.time >= currentHHmm;
        return r.targetDate === todayKey && r.time >= currentHHmm;
      })
      .sort((a, b) => a.time.localeCompare(b.time));

    if (todayUpcoming.length > 0) return todayUpcoming[0];

    const repeatingNext = active
      .filter((r) => r.repeatDaily)
      .sort((a, b) => a.time.localeCompare(b.time));
    return repeatingNext[0] ?? active[0];
  }, [now, reminders]);

  return (
    <section
      className={`relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center px-4 text-center transition-all duration-300 sm:px-6 ${
        zenMode ? 'justify-end pb-8 sm:pb-12' : 'justify-end pb-4 sm:justify-center sm:py-6'
      }`}
    >
      {/* Top Pill + Zen Mode Toggle */}
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2 sm:mb-4">
        <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-wide text-on-surface sm:px-4">
          <CalendarHeart className="h-3.5 w-3.5 text-primary" />
          <span>Hành trình của chúng mình · Từ {formatDisplayDate(startDate)}</span>
        </div>
        <button
          type="button"
          onClick={() => setZenMode((prev) => !prev)}
          title={zenMode ? 'Hiện lại lời nhắn & mốc kỷ niệm' : 'Ẩn thẻ để ngắm ảnh nền rõ hơn'}
          className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-on-surface-variant transition hover:text-tertiary active:scale-95"
        >
          {zenMode ? <Eye className="h-3.5 w-3.5 text-primary" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span>{zenMode ? 'Hiện thẻ' : 'Ngắm ảnh'}</span>
        </button>
      </div>

      {/* Hero Counter */}
      <h1 className="tabular-nums hero-text-shadow font-display text-5xl font-semibold tracking-tight text-primary-bright sm:text-7xl">
        {daysTogether} Ngày
      </h1>
      <p className="tabular-nums hero-text-shadow mt-1.5 text-sm font-medium text-on-surface/95 sm:mt-2 sm:text-base">
        {breakdown.years} năm · {breakdown.months} tháng · {breakdown.days} ngày trọn vẹn
      </p>

      {!zenMode && (
        <>
          {/* Centerpiece Pinned Note OR Time-of-Day Greeting */}
          <button
            type="button"
            onClick={onOpenDailyCare}
            className="glass-card group mt-5 w-full max-w-xl rounded-card p-4 text-left transition hover:border-white/30 sm:mt-6 sm:p-6"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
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

            <p className="font-display text-base italic leading-relaxed text-tertiary sm:text-xl">
              “{pinnedNote ? pinnedNote.content : greeting.message}”
            </p>

            <div className="mt-2.5 flex items-center justify-between text-xs text-on-surface-variant">
              <span className="font-medium text-secondary">
                {pinnedNote ? `Từ ${getPartnerName(pinnedNote.author)}` : 'Yêu Mỗi Ngày'}
              </span>
              <span className="tabular-nums inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </button>

          {/* Quick Action Pills: Live Mood Atmosphere + Upcoming Reminder + Wheel + Live Watch Party */}
          {(coupleAtmosphere.preset || todayDeepTalk || nextReminder || onOpenWheel || (watchParty && onOpenWatchParty)) && (
            <div className="mt-3 flex max-w-full flex-wrap items-center justify-center gap-2">
              {todayDeepTalk && (
                <button
                  type="button"
                  onClick={onOpenDailyCare}
                  data-testid="home-deep-talk-pill"
                  title={todayDeepTalk.question}
                  className="glass-pill inline-flex max-w-full items-center gap-1.5 rounded-full border border-violet-300/40 bg-violet-500/15 px-3.5 py-1.5 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25 active:scale-95"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                  <span className="truncate">
                    {todayDeepTalk.answers?.[partnerPersona]?.text && !todayDeepTalk.answers?.[activePersona]?.text
                      ? `Deep Talk · ${getPartnerName(partnerPersona)} đang chờ bạn 🔒`
                      : todayDeepTalk.answers?.[partnerPersona]?.text && todayDeepTalk.answers?.[activePersona]?.text
                        ? 'Deep Talk · Đã trả lời cùng nhau ✨'
                        : 'Câu hỏi mỗi ngày · Deep Talk'}
                  </span>
                </button>
              )}

              {coupleAtmosphere.preset && (
                <button
                  type="button"
                  onClick={onOpenChat}
                  title={coupleAtmosphere.preset.atmosphereHint}
                  data-testid="home-mood-pill"
                  className={`glass-pill inline-flex max-w-full items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition active:scale-95 ${coupleAtmosphere.preset.pillClass}`}
                >
                  {coupleAtmosphere.source === 'both' &&
                  coupleAtmosphere.myMoodOption &&
                  coupleAtmosphere.partnerMoodOption ? (
                    <span className="truncate">
                      {coupleAtmosphere.myMoodOption.emoji} {coupleAtmosphere.myMoodOption.label} ·{' '}
                      {getPartnerName(partnerPersona)}: {coupleAtmosphere.partnerMoodOption.emoji}{' '}
                      {coupleAtmosphere.partnerMoodOption.label}
                    </span>
                  ) : coupleAtmosphere.partnerMoodOption ? (
                    <span className="truncate">
                      {getPartnerName(partnerPersona)} đang {coupleAtmosphere.partnerMoodOption.emoji}{' '}
                      {coupleAtmosphere.partnerMoodOption.label}
                    </span>
                  ) : (
                    coupleAtmosphere.myMoodOption && (
                      <span className="truncate">
                        Tâm trạng: {coupleAtmosphere.myMoodOption.emoji}{' '}
                        {coupleAtmosphere.myMoodOption.label}
                      </span>
                    )
                  )}
                </button>
              )}

              {watchParty && onOpenWatchParty && (
                <button
                  type="button"
                  onClick={onOpenWatchParty}
                  className="glass-pill inline-flex max-w-full items-center gap-1.5 rounded-full border border-emerald-400/45 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-medium text-emerald-100 transition hover:bg-emerald-500/25 active:scale-95"
                >
                  <Tv className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span className="truncate">
                    {getPartnerName(watchParty.updatedBy)} đang mở xem phim · Xem cùng
                  </span>
                </button>
              )}

              {nextReminder && onOpenReminders && (
                <button
                  type="button"
                  onClick={onOpenReminders}
                  className="glass-pill inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-on-surface transition hover:border-primary/45 active:scale-95"
                >
                  <AlarmClock className="h-3.5 w-3.5 shrink-0 text-primary" />
                  <span className="truncate">
                    <strong className="font-medium text-secondary">
                      {describeReminderSchedule(nextReminder, now)}
                    </strong>{' '}
                    · {nextReminder.title}
                  </span>
                </button>
              )}

              {onOpenWheel && (
                <button
                  type="button"
                  onClick={onOpenWheel}
                  className="glass-pill inline-flex items-center gap-1.5 rounded-full border border-secondary/35 px-3.5 py-1.5 text-xs font-medium text-secondary transition hover:border-secondary/65 hover:bg-secondary/15 active:scale-95"
                >
                  <Dices className="h-3.5 w-3.5 shrink-0" />
                  <span>Hôm nay ăn gì?</span>
                </button>
              )}
            </div>
          )}

          {/* Compact Upcoming Milestones (1 nearest pill by default, expandable) */}
          {upcoming.length > 0 && (
            <div className="mt-3.5 w-full max-w-3xl sm:mt-4">
              {showAllMilestones ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-2.5">
                    {upcoming.map((ms) => (
                      <div
                        key={ms.id}
                        className="glass-card flex items-center gap-3 rounded-2xl px-4 py-2.5 text-left sm:py-3"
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
                  <button
                    type="button"
                    onClick={() => setShowAllMilestones(false)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] text-on-surface-variant hover:text-tertiary"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Thu gọn mốc kỷ niệm</span>
                  </button>
                </div>
              ) : (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => upcoming.length > 1 && setShowAllMilestones(true)}
                    className="glass-pill inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-1.5 text-xs text-tertiary transition hover:border-secondary/45"
                  >
                    {upcoming[0].type === 'custom' ? (
                      <Cake className="h-3.5 w-3.5 shrink-0 text-secondary" />
                    ) : (
                      <Flag className="h-3.5 w-3.5 shrink-0 text-secondary" />
                    )}
                    <span className="truncate">
                      <strong className="font-medium text-secondary">
                        {upcoming[0].daysRemaining === 0
                          ? 'Hôm nay!'
                          : `Còn ${upcoming[0].daysRemaining} ngày`}
                      </strong>{' '}
                      · {upcoming[0].title}
                    </span>
                    {upcoming.length > 1 && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-on-surface-variant">
                        +{upcoming.length - 1}
                        <ChevronDown className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
