import { Copy, Pin, Sparkles } from 'lucide-react';
import { useLoveApp } from '../../context/LoveAppContext';
import { GeminiCardData } from '../../services/chatService';

export interface GeminiCardBubbleProps {
  readonly messageId: string;
  readonly ai: GeminiCardData;
  readonly compact?: boolean;
}

export function GeminiCardBubble({
  messageId,
  ai,
  compact = false,
}: GeminiCardBubbleProps) {
  const { addDailyNote, showToast } = useLoveApp();

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(ai.reply);
      showToast('Đã copy câu trả lời của Gemini!', 'success');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt này.', 'info');
    }
  };

  return (
    <div
      data-testid={`gemini-card-${messageId}`}
      className="min-w-[220px] rounded-xl border border-violet-300/35 bg-gradient-to-br from-violet-950/75 via-indigo-950/65 to-black/60 p-3 text-tertiary shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-violet-200">
          <Sparkles className="h-3.5 w-3.5 text-violet-300" />
          <span>Gemini AI</span>
        </span>
        {ai.model && (
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] text-violet-200/80">
            {ai.model}
          </span>
        )}
      </div>

      {ai.prompt && (
        <p className="mt-1 truncate text-[11px] italic text-violet-200/85">
          Hỏi: &ldquo;{ai.prompt}&rdquo;
        </p>
      )}

      <p className="mt-1.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-tertiary">
        {ai.reply}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-violet-100 transition hover:bg-white/20"
        >
          <Copy className="h-3 w-3" />
          <span>Copy</span>
        </button>

        {!compact && (
          <button
            type="button"
            onClick={() => addDailyNote(ai.reply.slice(0, 280), 'happy', true)}
            className="inline-flex items-center gap-1 rounded-full bg-violet-500/25 px-2.5 py-1 text-[10px] font-medium text-violet-100 transition hover:bg-violet-500/40"
          >
            <Pin className="h-3 w-3" />
            <span>Ghim màn hình chính</span>
          </button>
        )}
      </div>
    </div>
  );
}
