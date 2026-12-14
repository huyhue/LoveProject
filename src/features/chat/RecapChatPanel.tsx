import { useMemo, useState } from 'react';
import { CalendarHeart, Loader2, Sparkles, X } from 'lucide-react';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatVnd } from '../../services/momoService';
import {
  computeMonthlyRecap,
  formatMonthLabel,
  getLocalMonthKey,
  listAvailableRecapMonths,
} from '../../services/recapService';

export interface RecapChatPanelProps {
  readonly onClose: () => void;
}

export function RecapChatPanel({ onClose }: RecapChatPanelProps) {
  const { state, now, isGeneratingRecap, sendMonthlyRecapToChat } = useLoveApp();

  const availableMonths = useMemo(() => listAvailableRecapMonths(state, now), [state, now]);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    () => availableMonths[0] ?? getLocalMonthKey(now),
  );

  const previewStats = useMemo(
    () => computeMonthlyRecap(state, selectedMonth, now),
    [now, selectedMonth, state],
  );

  const momoAmount =
    previewStats.momoSplitAmount > 0
      ? previewStats.momoSplitAmount
      : previewStats.momoTotalAmount;

  const handleGenerate = async () => {
    const sent = await sendMonthlyRecapToChat(selectedMonth);
    if (sent) {
      onClose();
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-amber-300/35 bg-gradient-to-br from-rose-950/60 to-amber-950/45 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
          <CalendarHeart className="h-3.5 w-3.5 text-rose-300" />
          <span>Recap cuối tháng / Kỷ niệm</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng Recap tháng"
          className="rounded-full p-1 text-on-surface-variant hover:text-tertiary"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="recap-month-select" className="shrink-0 text-[11px] text-on-surface-variant">
          Chọn tháng:
        </label>
        <select
          id="recap-month-select"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="min-h-[32px] flex-1 rounded-xl border border-white/15 bg-black/40 px-2.5 text-xs text-tertiary focus:border-amber-300/60 focus:outline-none"
        >
          {availableMonths.map((mk) => (
            <option key={mk} value={mk}>
              {formatMonthLabel(mk)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-black/30 p-2 text-center">
        <div>
          <p className="text-sm font-bold tabular-nums text-tertiary">
            {previewStats.totalMessages}
          </p>
          <p className="text-[10px] text-on-surface-variant">Tin nhắn</p>
        </div>
        <div>
          <p className="text-sm font-bold tabular-nums text-tertiary">
            {previewStats.newAlbumTotal}
          </p>
          <p className="text-[10px] text-on-surface-variant">Ảnh/Video mới</p>
        </div>
        <div>
          <p className="truncate text-xs font-bold tabular-nums text-tertiary">
            {formatVnd(momoAmount)}
          </p>
          <p className="text-[10px] text-on-surface-variant">MoMo đã chia</p>
        </div>
      </div>

      <button
        type="button"
        disabled={isGeneratingRecap}
        onClick={() => void handleGenerate()}
        className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-amber-300 to-rose-300 px-3 py-1.5 text-xs font-semibold text-[#231018] shadow transition hover:brightness-105 disabled:opacity-60"
      >
        {isGeneratingRecap ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Đang tổng kết & nhờ Gemini viết...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-3.5 w-3.5" />
            <span>Nhờ Gemini viết & gửi Recap {previewStats.monthLabel}</span>
          </>
        )}
      </button>
    </div>
  );
}
