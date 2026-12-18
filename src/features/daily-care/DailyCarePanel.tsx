import { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  Calendar,
  CalendarHeart,
  Check,
  Heart,
  History,
  Pin,
  Plus,
  Send,
  Settings2,
  Smile,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate } from '../../services/dateCalculator';
import { CareTemplateItem, MoodTag } from '../../types/app';
import { ExpenseManagerTab } from '../expenses/ExpenseManagerTab';
import { RemindersTabContent } from '../reminders/RemindersPanel';
import { DailyDeepTalkCard } from './DailyDeepTalkCard';
import { DatePlannerTab } from './DatePlannerTab';

export interface DailyCarePanelProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialTab?: 'today' | 'reminders' | 'date_plan' | 'expenses' | 'history' | 'deep_talk';
}

const MOOD_OPTIONS: { id: MoodTag; label: string }[] = [
  { id: 'miss_you', label: 'Nhớ nhung' },
  { id: 'happy', label: 'Vui vẻ' },
  { id: 'hug', label: 'Cần ôm' },
  { id: 'grateful', label: 'Biết ơn' },
  { id: 'apology', label: 'Xin lỗi' },
];

export function DailyCarePanel({ isOpen, onClose, initialTab }: DailyCarePanelProps) {
  const { isUnlocked, activePersona, requireWriteAccess } = useAuthGate();
  const {
    state,
    todayKey,
    datePlans,
    expenses,
    getPartnerName,
    addDailyNote,
    pinDailyNote,
    deleteDailyNote,
    toggleChecklistItem,
    addAdHocTask,
    deleteAdHocTask,
    updateCareTemplates,
  } = useLoveApp();

  const [mode, setMode] = useState<'today' | 'reminders' | 'date_plan' | 'expenses' | 'history'>(
    initialTab === 'deep_talk' ? 'today' : (initialTab ?? 'today'),
  );
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string>('');
  const [noteContent, setNoteContent] = useState('');
  const [noteMood, setNoteMood] = useState<MoodTag>('happy');
  const [pinToCenter, setPinToCenter] = useState(true);
  const [adHocLabel, setAdHocLabel] = useState('');

  // Recurring templates editor
  const [editingTemplates, setEditingTemplates] = useState(false);
  const [draftTemplates, setDraftTemplates] = useState<CareTemplateItem[]>(state.careTemplates);
  const [newTemplateLabel, setNewTemplateLabel] = useState('');

  useEffect(() => {
    if (!isOpen || !initialTab) return;
    if (initialTab === 'deep_talk') {
      setMode('today');
      const timer = window.setTimeout(() => {
        const el = document.querySelector('[data-testid="daily-deep-talk-card"]');
        el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    setMode(initialTab);
  }, [initialTab, isOpen]);

  const todayRecord = state.dailyLogs[todayKey];

  const sortedHistoryDates = useMemo(() => {
    return Object.keys(state.dailyLogs)
      .sort((a, b) => b.localeCompare(a));
  }, [state.dailyLogs]);

  const activeHistoryKey =
    selectedHistoryDate && state.dailyLogs[selectedHistoryDate]
      ? selectedHistoryDate
      : sortedHistoryDates.find((d) => d !== todayKey) ?? sortedHistoryDates[0] ?? todayKey;

  const historyRecord = state.dailyLogs[activeHistoryKey];
  const historyDeepTalk = state.theme.deepTalkByDate?.[activeHistoryKey];

  const handleSendNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    requireWriteAccess(() => {
      if (addDailyNote(noteContent, noteMood, pinToCenter)) {
        setNoteContent('');
      }
    });
  };

  const handleAddAdHoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adHocLabel.trim()) return;
    requireWriteAccess(() => {
      if (addAdHocTask(adHocLabel)) {
        setAdHocLabel('');
      }
    });
  };

  const openTemplateEditor = () => {
    requireWriteAccess(() => {
      setDraftTemplates(state.careTemplates);
      setEditingTemplates(true);
    });
  };

  const handleSaveTemplates = () => {
    updateCareTemplates(draftTemplates);
    setEditingTemplates(false);
  };

  const completedCount = todayRecord
    ? todayRecord.checklist.filter((c) => c.completedBy.length > 0).length
    : 0;
  const totalCount = todayRecord ? todayRecord.checklist.length : 0;
  const activeReminderCount = (state.reminders ?? []).filter((r) => r.enabled).length;
  const upcomingDateCount = datePlans.filter((p) => p.status === 'upcoming').length;

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Lời nhắn, Checklist & Nhắc nhở"
      subtitle="Chăm sóc nhau mỗi ngày và đặt lịch nhắc việc chung cho hai bạn"
      headerExtra={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
            <button
              type="button"
              onClick={() => setMode('today')}
              className={`min-h-[34px] whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:px-3.5 sm:text-xs ${
                mode === 'today' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              Hôm nay
            </button>
            <button
              type="button"
              onClick={() => setMode('reminders')}
              className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                mode === 'reminders'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <AlarmClock className="h-3.5 w-3.5" />
              <span>Nhắc nhở ({activeReminderCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('date_plan')}
              className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                mode === 'date_plan'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <CalendarHeart className="h-3.5 w-3.5" />
              <span>Hẹn hò ({upcomingDateCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('expenses')}
              className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                mode === 'expenses'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Chi tiêu{expenses.length > 0 ? ` (${expenses.length})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('history')}
              className={`inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium transition sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                mode === 'history' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Lịch sử</span>
            </button>
          </div>
          {isUnlocked && (
            <span className="hidden rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-secondary sm:inline-flex">
              Đang viết: {getPartnerName(activePersona)}
            </span>
          )}
        </div>
      }
    >
      {mode === 'reminders' ? (
        <RemindersTabContent />
      ) : mode === 'date_plan' ? (
        <DatePlannerTab />
      ) : mode === 'expenses' ? (
        <ExpenseManagerTab />
      ) : mode === 'today' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Daily Love Note Composer & Feed */}
          <div className="space-y-5 lg:col-span-6">
            <form onSubmit={handleSendNote} className="glass-card rounded-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                  <Heart className="h-3.5 w-3.5" />
                  Gửi lời nhắn yêu thương hôm nay
                </span>
                <span className="text-xs text-on-surface-variant">{formatDisplayDate(todayKey)}</span>
              </div>

              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Viết lời nhắn gửi cho hôm nay... (ví dụ: Nhớ mặc áo ấm khi ra ngoài nhé!)"
                className="w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />

              <div className="mt-3">
                <p className="mb-2 flex items-center gap-1.5 text-xs text-on-surface-variant">
                  <Smile className="h-3.5 w-3.5 text-secondary" />
                  <span>Tâm trạng lúc này:</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNoteMood(m.id)}
                      className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                        noteMood === m.id
                          ? 'bg-primary/25 text-primary ring-1 ring-primary/60'
                          : 'border border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-on-surface">
                  <input
                    type="checkbox"
                    checked={pinToCenter}
                    onChange={(e) => setPinToCenter(e.target.checked)}
                    className="h-4 w-4 rounded border-white/30 bg-black/40 text-primary accent-[#f4a29e]"
                  />
                  <Pin className="h-3.5 w-3.5 text-secondary" />
                  <span>Ghim ra màn hình chính</span>
                </label>

                <button
                  type="submit"
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-md transition hover:brightness-105 active:scale-95"
                >
                  <span>Gửi lời nhắn</span>
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </form>

            {/* Today's notes */}
            <div className="space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                <span>Lời nhắn hôm nay</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-tertiary">
                  {todayRecord?.notes.length ?? 0}
                </span>
              </h3>

              {!todayRecord || todayRecord.notes.length === 0 ? (
                <div className="glass-card rounded-2xl p-6 text-center text-sm text-on-surface-variant">
                  Hôm nay chưa có lời nhắn nào. Hãy viết vài dòng dịu dàng đầu tiên nhé!
                </div>
              ) : (
                todayRecord.notes.map((note) => {
                  const moodLabel = MOOD_OPTIONS.find((m) => m.id === note.mood)?.label ?? 'Nhớ nhung';
                  return (
                    <div
                      key={note.id}
                      className={`glass-card rounded-2xl p-4 transition ${
                        note.pinnedToCenter ? 'ring-1 ring-secondary/50' : ''
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-primary">
                            {getPartnerName(note.author)}
                          </span>
                          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-on-surface">
                            {moodLabel}
                          </span>
                          {note.pinnedToCenter && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-2.5 py-0.5 text-[11px] font-medium text-secondary">
                              <Pin className="h-3 w-3" />
                              Đang ghim
                            </span>
                          )}
                        </div>
                        <span className="tabular-nums text-[11px] text-on-surface-variant">
                          {new Date(note.createdAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="font-display text-base italic leading-relaxed text-tertiary">
                        “{note.content}”
                      </p>

                      <div className="mt-3 flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => requireWriteAccess(() => pinDailyNote(todayKey, note.id))}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-on-surface transition hover:bg-white/15"
                        >
                          <Pin className="h-3 w-3 text-secondary" />
                          <span>{note.pinnedToCenter ? 'Bỏ ghim' : 'Ghim lên đầu'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => requireWriteAccess(() => deleteDailyNote(todayKey, note.id))}
                          aria-label="Xóa lời nhắn"
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-on-surface-variant transition hover:border-error/40 hover:text-error"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Care Checklist & Quick History */}
          <div className="space-y-5 lg:col-span-6">
            <div className="glass-card rounded-card p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-tertiary">Care Checklist hôm nay</h3>
                  <p className="tabular-nums text-xs text-primary">
                    {completedCount}/{totalCount} mục đã quan tâm
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openTemplateEditor}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-on-surface transition hover:bg-white/15"
                >
                  <Settings2 className="h-3.5 w-3.5 text-secondary" />
                  <span>Sửa mẫu hằng ngày</span>
                </button>
              </div>

              {/* Progress bar */}
              <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-secondary transition-all duration-300"
                  style={{ width: `${totalCount ? Math.round((completedCount / totalCount) * 100) : 0}%` }}
                />
              </div>

              {editingTemplates ? (
                <div className="space-y-3 rounded-2xl border border-secondary/30 bg-black/30 p-3.5">
                  <p className="text-xs font-semibold text-secondary">
                    Chỉnh sửa danh sách lặp lại lúc 00:00 mỗi ngày
                  </p>
                  <div className="space-y-2">
                    {draftTemplates.map((tpl) => (
                      <div key={tpl.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={tpl.enabled}
                          onChange={(e) =>
                            setDraftTemplates((prev) =>
                              prev.map((item) =>
                                item.id === tpl.id ? { ...item, enabled: e.target.checked } : item,
                              ),
                            )
                          }
                          className="h-4 w-4 accent-[#f4a29e]"
                        />
                        <input
                          type="text"
                          value={tpl.label}
                          onChange={(e) =>
                            setDraftTemplates((prev) =>
                              prev.map((item) =>
                                item.id === tpl.id ? { ...item, label: e.target.value } : item,
                              ),
                            )
                          }
                          className="flex-1 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs text-tertiary"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTemplates((prev) => prev.filter((item) => item.id !== tpl.id))
                          }
                          className="p-1.5 text-on-surface-variant hover:text-error"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newTemplateLabel}
                      onChange={(e) => setNewTemplateLabel(e.target.value)}
                      placeholder="Thêm thói quen mới..."
                      className="flex-1 rounded-lg border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs text-tertiary"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTemplateLabel.trim()) return;
                        setDraftTemplates((prev) => [
                          ...prev,
                          { id: `tpl-${Date.now()}`, label: newTemplateLabel.trim(), enabled: true },
                        ]);
                        setNewTemplateLabel('');
                      }}
                      className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-medium text-tertiary"
                    >
                      + Thêm
                    </button>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingTemplates(false)}
                      className="rounded-full px-3 py-1.5 text-xs text-on-surface-variant"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveTemplates}
                      className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
                    >
                      Lưu mẫu
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {todayRecord?.checklist.map((item) => {
                    const huyDone = item.completedBy.includes('gia_huy');
                    const yenDone = item.completedBy.includes('thanh_yen');
                    const isSelfDone = item.completedBy.includes(activePersona);

                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/25 px-3.5 py-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            requireWriteAccess(() => toggleChecklistItem(todayKey, item.id))
                          }
                          className="flex min-h-[36px] flex-1 items-center gap-2.5 text-left"
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                              isSelfDone && isUnlocked
                                ? 'border-primary bg-primary text-on-primary'
                                : item.completedBy.length > 0
                                  ? 'border-mint-soft/70 bg-mint-soft/20 text-mint-soft'
                                  : 'border-white/25 bg-black/30 text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                          <div>
                            <p className="text-sm font-medium text-tertiary">{item.label}</p>
                            {item.isAdHoc && (
                              <span className="mt-0.5 inline-block rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                                Việc riêng hôm nay
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                              huyDone
                                ? 'bg-mint-soft/20 text-mint-soft ring-1 ring-mint-soft/40'
                                : 'bg-white/5 text-on-surface-variant'
                            }`}
                          >
                            {state.profile.partnerAName} {huyDone ? '✓' : '·'}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                              yenDone
                                ? 'bg-secondary/20 text-secondary ring-1 ring-secondary/40'
                                : 'bg-white/5 text-on-surface-variant'
                            }`}
                          >
                            {state.profile.partnerBName} {yenDone ? '✓' : '·'}
                          </span>
                          {item.isAdHoc && (
                            <button
                              type="button"
                              onClick={() =>
                                requireWriteAccess(() => deleteAdHocTask(todayKey, item.id))
                              }
                              aria-label="Xóa việc riêng"
                              className="p-1 text-on-surface-variant hover:text-error"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Quick Add Ad-hoc */}
              <form onSubmit={handleAddAdHoc} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={adHocLabel}
                  onChange={(e) => setAdHocLabel(e.target.value)}
                  placeholder="Thêm việc riêng cho hôm nay..."
                  className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-1 rounded-xl bg-white/15 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/25 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>Thêm</span>
                </button>
              </form>
            </div>

            {/* Quick History Strip */}
            <div className="glass-card rounded-card p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Xem nhanh lịch sử gần đây
                </span>
                <button
                  type="button"
                  onClick={() => setMode('history')}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Xem tất cả →
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {sortedHistoryDates.slice(0, 4).map((dKey) => {
                  const rec = state.dailyLogs[dKey];
                  const done = rec.checklist.filter((c) => c.completedBy.length > 0).length;
                  return (
                    <button
                      key={dKey}
                      type="button"
                      onClick={() => {
                        setSelectedHistoryDate(dKey);
                        setMode('history');
                      }}
                      className="rounded-xl border border-white/10 bg-black/25 p-2.5 text-center transition hover:border-primary/40 hover:bg-white/5"
                    >
                      <p className="tabular-nums text-xs font-semibold text-tertiary">
                        {formatDisplayDate(dKey).slice(0, 5)}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[11px] text-mint-soft">
                        {done}/{rec.checklist.length} việc
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <DailyDeepTalkCard />
        </div>
      ) : (
        /* History Tab */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="space-y-2 md:col-span-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              <Calendar className="h-3.5 w-3.5 text-secondary" />
              Các ngày đã lưu ({sortedHistoryDates.length})
            </p>
            <div className="warm-scroll max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {sortedHistoryDates.map((dKey) => {
                const rec = state.dailyLogs[dKey];
                const done = rec.checklist.filter((c) => c.completedBy.length > 0).length;
                const isSelected = dKey === activeHistoryKey;
                return (
                  <button
                    key={dKey}
                    type="button"
                    onClick={() => setSelectedHistoryDate(dKey)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition ${
                      isSelected
                        ? 'border-primary/60 bg-primary/15 text-tertiary'
                        : 'border-white/10 bg-black/25 text-on-surface hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <p className="tabular-nums text-sm font-semibold">
                        {formatDisplayDate(dKey)}
                        {dKey === todayKey && (
                          <span className="ml-2 rounded-full bg-secondary/20 px-2 py-0.5 text-[10px] text-secondary">
                            Hôm nay
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-on-surface-variant">
                        {rec.notes.length} lời nhắn · {done}/{rec.checklist.length} checklist
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 md:col-span-8">
            {historyRecord ? (
              <>
                <div className="glass-card rounded-card p-5">
                  <h3 className="font-display text-lg font-semibold text-tertiary">
                    Nhật ký ngày {formatDisplayDate(historyRecord.date)}
                  </h3>
                  <div className="mt-4 space-y-3">
                    {historyRecord.notes.length === 0 ? (
                      <p className="text-sm text-on-surface-variant">Không có lời nhắn trong ngày này.</p>
                    ) : (
                      historyRecord.notes.map((n) => (
                        <div key={n.id} className="rounded-xl border border-white/10 bg-black/25 p-3.5">
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-semibold text-primary">{getPartnerName(n.author)}</span>
                            <span className="text-on-surface-variant">
                              {MOOD_OPTIONS.find((m) => m.id === n.mood)?.label}
                            </span>
                          </div>
                          <p className="font-display text-base italic text-tertiary">“{n.content}”</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {historyDeepTalk && (
                  <div className="glass-card rounded-card border border-violet-300/25 p-5">
                    <h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
                      <Sparkles className="h-3.5 w-3.5" />
                      Câu hỏi Deep Talk ngày {formatDisplayDate(historyRecord.date)}
                    </h4>
                    <p className="font-display text-sm italic text-tertiary">
                      &ldquo;{historyDeepTalk.question}&rdquo;
                    </p>
                    <div className="mt-3 space-y-1.5 text-xs">
                      {(['gia_huy', 'thanh_yen'] as const).map((pid) => {
                        const ans = historyDeepTalk.answers?.[pid];
                        if (!ans?.text) return null;
                        return (
                          <div key={pid} className="rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                            <span className="font-semibold text-primary">{getPartnerName(pid)}: </span>
                            <span className="text-tertiary">{ans.text}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="glass-card rounded-card p-5">
                  <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
                    <Sparkles className="h-3.5 w-3.5" />
                    Care Checklist ngày {formatDisplayDate(historyRecord.date)}
                  </h4>
                  <div className="space-y-2">
                    {historyRecord.checklist.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm"
                      >
                        <span className="text-tertiary">{item.label}</span>
                        <div className="flex gap-1.5 text-[11px]">
                          {item.completedBy.length === 0 ? (
                            <span className="text-on-surface-variant">Chưa tick</span>
                          ) : (
                            item.completedBy.map((p) => (
                              <span key={p} className="rounded-md bg-mint-soft/20 px-2 py-0.5 text-mint-soft">
                                {getPartnerName(p)} ✓
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="glass-card rounded-card p-8 text-center text-sm text-on-surface-variant">
                Chưa có dữ liệu lịch sử.
              </div>
            )}
          </div>
        </div>
      )}
    </GlassModal>
  );
}
