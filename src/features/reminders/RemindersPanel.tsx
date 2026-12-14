import { useMemo, useState } from 'react';
import { AlarmClock, Bell, Calendar, Plus, Repeat, Trash2 } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import {
  describeReminderSchedule,
  getCurrentTimeHHmm,
  resolveInitialTargetDate,
} from '../../services/reminderService';
import { DeepTalkReminderBar } from '../daily-care/DeepTalkReminderBar';

function getDefaultTimePlusMinutes(minutesAhead = 5): string {
  const future = new Date(Date.now() + minutesAhead * 60_000);
  return getCurrentTimeHHmm(future);
}

function addDaysToDateKey(days: number, base: Date = new Date()): string {
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return getLocalDateKey(target);
}

/**
 * Shared Reminders tab content embedded inside DailyCarePanel.
 */
export function RemindersTabContent() {
  const { requireWriteAccess } = useAuthGate();
  const {
    state,
    now,
    getPartnerName,
    addReminder,
    toggleReminderEnabled,
    toggleReminderRepeat,
    updateReminderDate,
    deleteReminder,
    showToast,
  } = useLoveApp();
  const {
    supported: pushSupported,
    isSubscribed: pushSubscribed,
    isBusy: pushBusy,
    needsIosHomeScreen,
    enableNotifications,
  } = usePushNotifications();

  const [title, setTitle] = useState('');
  const [time, setTime] = useState(() => getDefaultTimePlusMinutes(5));
  const [repeatDaily, setRepeatDaily] = useState(true);
  const [targetDate, setTargetDate] = useState(() =>
    resolveInitialTargetDate(getDefaultTimePlusMinutes(5)),
  );
  const [hasCustomDate, setHasCustomDate] = useState(false);

  const todayKey = getLocalDateKey(now);
  const tomorrowKey = addDaysToDateKey(1, now);
  const nextWeekKey = addDaysToDateKey(7, now);

  const reminders = useMemo(
    () =>
      [...(state.reminders ?? [])].sort((a, b) => {
        if (!a.repeatDaily && !b.repeatDaily && a.targetDate !== b.targetDate) {
          return a.targetDate.localeCompare(b.targetDate);
        }
        return a.time.localeCompare(b.time);
      }),
    [state.reminders],
  );

  const handleTimeChange = (nextTime: string) => {
    setTime(nextTime);
    if (nextTime && !hasCustomDate) {
      setTargetDate(resolveInitialTargetDate(nextTime, new Date()));
    }
  };

  const handleSelectDate = (nextDate: string) => {
    if (!nextDate) return;
    setTargetDate(nextDate);
    setHasCustomDate(true);
    setRepeatDaily(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !time) return;
    if (!repeatDaily && targetDate < todayKey) {
      showToast('Ngày tháng năm nhắc nhở không thể ở trong quá khứ.', 'error');
      return;
    }
    requireWriteAccess(() => {
      if (
        !addReminder({
          title,
          time,
          repeatDaily,
          targetDate: repeatDaily ? undefined : targetDate,
        })
      ) {
        return;
      }
      setTitle('');
      setHasCustomDate(false);
    });
  };

  const activeCount = reminders.filter((r) => r.enabled).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-tertiary">
            Nhắc nhở công việc &amp; Hẹn giờ
          </h3>
          <p className="text-xs text-on-surface-variant">
            Chọn ngày tháng năm cụ thể hoặc lặp lại hằng ngày cho hai bạn
          </p>
        </div>
        <span className="whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-secondary">
          {activeCount} lịch đang bật
        </span>
      </div>

      {pushSupported && !pushSubscribed && !needsIosHomeScreen && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/35 bg-primary/10 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-tertiary">
            <Bell className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Bật thông báo thiết bị để nhận nhắc nhở đúng giờ ngay cả khi không mở trang web.
            </span>
          </div>
          <button
            type="button"
            disabled={pushBusy}
            onClick={() => void enableNotifications()}
            className="rounded-full bg-gradient-to-r from-primary to-secondary px-3.5 py-1.5 text-xs font-semibold text-on-primary shadow transition hover:brightness-105 disabled:opacity-60"
          >
            {pushBusy ? 'Đang bật...' : 'Bật thông báo'}
          </button>
        </div>
      )}

      {/* Nightly Deep Talk Push Reminder */}
      <DeepTalkReminderBar />

      {/* Composer */}
      <form onSubmit={handleSubmit} className="glass-card space-y-4 rounded-card p-4 sm:p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <AlarmClock className="h-4 w-4" />
          <span>Tạo nhắc nhở mới</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs text-on-surface-variant">Công việc cần nhắc</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Uống nước ấm, Kỷ niệm tháng..."
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <label htmlFor="reminder-target-date" className="text-xs text-on-surface-variant">
                Ngày tháng năm
              </label>
              <span className="text-[11px] font-medium text-secondary">
                {repeatDaily ? 'Mỗi ngày' : formatDisplayDate(targetDate)}
              </span>
            </div>
            <div className="relative">
              <input
                id="reminder-target-date"
                type="date"
                aria-label="Chọn ngày tháng năm"
                min={todayKey}
                value={targetDate}
                onChange={(e) => handleSelectDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:col-span-3">
            <label htmlFor="reminder-time" className="mb-1 block text-xs text-on-surface-variant">
              Giờ thông báo
            </label>
            <input
              id="reminder-time"
              type="time"
              value={time}
              onChange={(e) => handleTimeChange(e.target.value)}
              required
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Quick date presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 text-on-surface-variant">
            <Calendar className="h-3.5 w-3.5 text-secondary" />
            <span>Chọn nhanh ngày:</span>
          </span>
          {(
            [
              { label: 'Hôm nay', key: todayKey },
              { label: 'Ngày mai', key: tomorrowKey },
              { label: '+7 ngày', key: nextWeekKey },
            ] as const
          ).map((preset) => {
            const isSelected = !repeatDaily && targetDate === preset.key;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleSelectDate(preset.key)}
                className={`rounded-full border px-2.5 py-1 font-medium transition ${
                  isSelected
                    ? 'border-secondary/60 bg-secondary/20 text-secondary'
                    : 'border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {preset.label} ({formatDisplayDate(preset.key)})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <button
            type="button"
            role="switch"
            aria-checked={repeatDaily}
            onClick={() => setRepeatDaily((prev) => !prev)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              repeatDaily
                ? 'border-primary/50 bg-primary/20 text-primary'
                : 'border-white/15 bg-white/5 text-on-surface-variant'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>{repeatDaily ? 'Lặp lại hằng ngày: Đang mở' : 'Lặp lại: Đang tắt (1 lần)'}</span>
          </button>

          <button
            type="submit"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-5 text-xs font-semibold text-on-primary shadow-md transition hover:brightness-105 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm nhắc nhở</span>
          </button>
        </div>
      </form>

      {/* Reminder List */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
          Danh sách nhắc nhở ({reminders.length})
        </h3>

        {reminders.length === 0 ? (
          <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
            Chưa có lịch nhắc nhở nào. Hãy tạo một công việc và giờ hẹn ở trên nhé!
          </div>
        ) : (
          <div className="space-y-2.5">
            {reminders.map((rem) => (
              <div
                key={rem.id}
                className={`glass-card flex flex-col gap-3 rounded-2xl p-3.5 transition sm:flex-row sm:items-center sm:justify-between sm:p-4 ${
                  rem.enabled ? 'border-white/15' : 'opacity-65'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
                  <div className="min-w-[82px] shrink-0 rounded-xl border border-white/10 bg-black/30 px-2.5 py-2 text-center">
                    <p className="tabular-nums font-serif text-xl font-semibold leading-none text-primary">
                      {rem.time}
                    </p>
                    <p className="mt-1 whitespace-nowrap text-[10px] text-on-surface-variant">
                      {rem.repeatDaily ? 'Hằng ngày' : formatDisplayDate(rem.targetDate)}
                    </p>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium leading-snug text-tertiary">
                      {rem.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">
                      {describeReminderSchedule(rem, now)} · Đặt bởi {getPartnerName(rem.createdBy)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 pt-2.5 sm:shrink-0 sm:border-t-0 sm:pt-0">
                  {!rem.repeatDaily && (
                    <input
                      type="date"
                      aria-label={`Đổi ngày nhắc cho ${rem.title}`}
                      min={todayKey}
                      value={rem.targetDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        if (!nextDate) return;
                        if (nextDate < todayKey) {
                          showToast('Ngày tháng năm nhắc nhở không thể ở trong quá khứ.', 'error');
                          return;
                        }
                        requireWriteAccess(() => updateReminderDate(rem.id, nextDate));
                      }}
                      className="min-h-[34px] rounded-full border border-white/15 bg-black/30 px-2.5 text-[11px] text-tertiary focus:border-primary focus:outline-none"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => requireWriteAccess(() => toggleReminderRepeat(rem.id))}
                    title="Tắt / Mở lặp lại hằng ngày"
                    className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition ${
                      rem.repeatDaily
                        ? 'border-secondary/45 bg-secondary/15 text-secondary'
                        : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5 shrink-0" />
                    <span>{rem.repeatDaily ? 'Lặp: Bật' : 'Lặp: Tắt'}</span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={rem.enabled}
                    onClick={() => requireWriteAccess(() => toggleReminderEnabled(rem.id))}
                    className={`inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                      rem.enabled
                        ? 'bg-mint-soft/20 text-mint-soft ring-1 ring-mint-soft/40'
                        : 'bg-white/10 text-on-surface-variant hover:text-tertiary'
                    }`}
                  >
                    {rem.enabled ? 'Đang bật' : 'Đã tắt'}
                  </button>

                  <button
                    type="button"
                    onClick={() => requireWriteAccess(() => deleteReminder(rem.id))}
                    aria-label="Xóa nhắc nhở"
                    className="shrink-0 rounded-full p-2 text-on-surface-variant transition hover:bg-white/10 hover:text-error"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
