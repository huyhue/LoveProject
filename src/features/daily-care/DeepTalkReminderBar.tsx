import { Bell, BellOff, MessageCircleHeart } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';

export interface DeepTalkReminderBarProps {
  readonly compact?: boolean;
}

export function DeepTalkReminderBar({ compact = false }: DeepTalkReminderBarProps) {
  const { requireWriteAccess } = useAuthGate();
  const { deepTalkReminder, updateDeepTalkReminder } = useLoveApp();
  const { supported, isSubscribed, isBusy, needsIosHomeScreen, enableNotifications } =
    usePushNotifications();

  const handleToggle = () => {
    requireWriteAccess(() => {
      updateDeepTalkReminder({ enabled: !deepTalkReminder.enabled });
    });
  };

  return (
    <div
      data-testid={compact ? 'deep-talk-reminder-bar-compact' : 'deep-talk-reminder-bar'}
      className={
        compact
          ? 'mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-3 text-xs'
          : 'glass-card space-y-2.5 rounded-card border border-violet-300/25 p-4 text-xs'
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleToggle}
          aria-label="Bật tắt nhắc Deep Talk buổi tối"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-medium transition active:scale-95 ${
            deepTalkReminder.enabled
              ? 'border-violet-300/50 bg-violet-500/25 text-violet-100'
              : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
          }`}
        >
          {deepTalkReminder.enabled ? (
            <Bell className="h-3.5 w-3.5 text-violet-300" />
          ) : (
            <BellOff className="h-3.5 w-3.5" />
          )}
          <span>
            {compact ? 'Nhắc Deep Talk tối' : 'Nhắc Câu hỏi mỗi ngày (Deep Talk)'}:{' '}
            {deepTalkReminder.enabled ? 'Đang bật' : 'Đang tắt'}
          </span>
        </button>

        {!compact && (
          <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant">
            <MessageCircleHeart className="h-3 w-3 text-violet-300" />
            <span>Tự gửi Web Push cố định giờ tối</span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant">
          <span>Giờ nhắc:</span>
          <input
            type="time"
            value={deepTalkReminder.time}
            aria-label="Giờ nhắc Deep Talk cố định"
            onChange={(e) => {
              const nextTime = e.target.value;
              if (!nextTime) return;
              requireWriteAccess(() => updateDeepTalkReminder({ time: nextTime }));
            }}
            className="min-h-[30px] rounded-lg border border-white/15 bg-black/35 px-2 text-xs text-tertiary focus:border-violet-300/60 focus:outline-none"
          />
        </label>

        <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-on-surface-variant">
          <input
            type="checkbox"
            checked={deepTalkReminder.onlyIfUnanswered}
            aria-label="Chỉ nhắc nếu hôm đó chưa ai trả lời Deep Talk"
            onChange={(e) => {
              const checked = e.target.checked;
              requireWriteAccess(() => updateDeepTalkReminder({ onlyIfUnanswered: checked }));
            }}
            className="h-3.5 w-3.5 accent-violet-400"
          />
          <span>Chỉ nhắc nếu chưa ai trả lời</span>
        </label>

        {deepTalkReminder.enabled && supported && !isSubscribed && !needsIosHomeScreen && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void enableNotifications()}
            className="rounded-full border border-primary/45 bg-primary/15 px-2.5 py-1 text-[10px] font-semibold text-primary hover:bg-primary/25 disabled:opacity-50"
          >
            {isBusy ? 'Đang bật...' : 'Bật Web Push'}
          </button>
        )}
      </div>
    </div>
  );
}
