import { CalendarHeart, Copy, Image, MessageCircle, Pin, Sparkles, Wallet } from 'lucide-react';
import { useLoveApp } from '../../context/LoveAppContext';
import { RecapCardData } from '../../services/chatService';
import { formatVnd } from '../../services/expenseService';

export interface MonthlyRecapCardBubbleProps {
  readonly messageId: string;
  readonly recap: RecapCardData;
  readonly compact?: boolean;
}

export function MonthlyRecapCardBubble({
  messageId,
  recap,
  compact = false,
}: MonthlyRecapCardBubbleProps) {
  const { addDailyNote, getPartnerName, showToast } = useLoveApp();

  const partnerAName = getPartnerName('gia_huy');
  const partnerBName = getPartnerName('thanh_yen');
  const totalAlbum = recap.newAlbumPhotos + recap.newAlbumVideos;
  const legacyRecap = recap as RecapCardData & {
    momoTotalAmount?: number;
    momoSplitAmount?: number;
    momoCount?: number;
  };
  const expenseDisplayAmount =
    recap.expenseTotalAmount ??
    (legacyRecap.momoSplitAmount && legacyRecap.momoSplitAmount > 0
      ? legacyRecap.momoSplitAmount
      : legacyRecap.momoTotalAmount ?? 0);
  const expenseCount = recap.expenseCount ?? legacyRecap.momoCount ?? 0;

  const handleCopy = async () => {
    const fullText = [
      `📊 Recap ${recap.monthLabel} (${recap.daysTogether} ngày yêu)`,
      `💬 Tin nhắn: ${recap.totalMessages} (${partnerAName}: ${recap.messagesByPersona.gia_huy}, ${partnerBName}: ${recap.messagesByPersona.thanh_yen})`,
      `📸 Album mới: ${totalAlbum} (${recap.newAlbumPhotos} ảnh, ${recap.newAlbumVideos} video)`,
      `💳 Tổng chi tiêu: ${formatVnd(expenseDisplayAmount)} (${expenseCount} khoản chi)`,
      '',
      recap.summaryText,
    ].join('\n');

    try {
      await navigator.clipboard?.writeText(fullText);
      showToast(`Đã copy Recap ${recap.monthLabel}!`, 'success');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt này.', 'info');
    }
  };

  return (
    <div
      data-testid={`recap-card-${messageId}`}
      className="min-w-[250px] max-w-[330px] rounded-2xl border border-amber-300/40 bg-gradient-to-br from-rose-950/80 via-[#2a121d]/90 to-amber-950/65 p-3.5 text-tertiary shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-200">
          <CalendarHeart className="h-3.5 w-3.5 text-rose-300" />
          <span>Recap {recap.monthLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-amber-100">
          {recap.aiGenerated && <Sparkles className="h-2.5 w-2.5 text-violet-300" />}
          <span>{recap.daysTogether} ngày yêu</span>
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-xl border border-white/10 bg-black/30 p-2">
          <MessageCircle className="mx-auto h-3.5 w-3.5 text-primary" />
          <p className="mt-1 text-sm font-bold tabular-nums text-tertiary">
            {recap.totalMessages}
          </p>
          <p className="text-[10px] text-on-surface-variant">Tin nhắn</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/30 p-2">
          <Image className="mx-auto h-3.5 w-3.5 text-emerald-300" />
          <p className="mt-1 text-sm font-bold tabular-nums text-tertiary">{totalAlbum}</p>
          <p className="text-[10px] text-on-surface-variant">Album mới</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/30 p-2">
          <Wallet className="mx-auto h-3.5 w-3.5 text-pink-300" />
          <p className="mt-1 truncate text-xs font-bold tabular-nums text-tertiary">
            {formatVnd(expenseDisplayAmount)}
          </p>
          <p className="text-[10px] text-on-surface-variant">Chi tiêu ({expenseCount})</p>
        </div>
      </div>

      <p className="mt-2 text-[10px] text-on-surface-variant">
        {partnerAName}: {recap.messagesByPersona.gia_huy} tin · {partnerBName}:{' '}
        {recap.messagesByPersona.thanh_yen} tin · {recap.newAlbumPhotos} ảnh/{recap.newAlbumVideos}{' '}
        video
      </p>

      <div className="mt-2 rounded-xl border border-white/10 bg-black/25 p-2.5">
        <p className="whitespace-pre-wrap break-words text-xs italic leading-relaxed text-tertiary">
          &ldquo;{recap.summaryText}&rdquo;
        </p>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-tertiary transition hover:bg-white/20"
        >
          <Copy className="h-3 w-3" />
          <span>Copy Recap</span>
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => addDailyNote(recap.summaryText.slice(0, 280), 'grateful', true)}
            className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[10px] font-medium text-amber-100 transition hover:bg-amber-400/35"
          >
            <Pin className="h-3 w-3" />
            <span>Ghim màn hình chính</span>
          </button>
        )}
      </div>
    </div>
  );
}
