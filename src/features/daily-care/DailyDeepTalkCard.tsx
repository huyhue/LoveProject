import { useEffect, useState } from 'react';
import {
  Check,
  Loader2,
  Lock,
  MessageCircleHeart,
  PencilLine,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { canSeePartnerDeepTalkAnswer } from '../../services/deepTalkService';
import { formatDisplayDate } from '../../services/dateCalculator';
import { PersonaId } from '../../types/app';
import { DeepTalkReminderBar } from './DeepTalkReminderBar';

export function DailyDeepTalkCard() {
  const { isUnlocked, activePersona, requireWriteAccess } = useAuthGate();
  const {
    todayKey,
    todayDeepTalk,
    isRefreshingDeepTalk,
    refreshDailyDeepTalkQuestion,
    submitDeepTalkAnswer,
    shareDeepTalkToChat,
    getPartnerName,
  } = useLoveApp();

  const partnerPersona: PersonaId = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const myName = getPartnerName(activePersona);
  const partnerName = getPartnerName(partnerPersona);

  const myAnswer = todayDeepTalk.answers?.[activePersona];
  const partnerAnswer = todayDeepTalk.answers?.[partnerPersona];
  const hasAnyAnswer = Boolean(myAnswer?.text || partnerAnswer?.text);
  const partnerRevealed = canSeePartnerDeepTalkAnswer(todayDeepTalk, activePersona);

  const [draftAnswer, setDraftAnswer] = useState(myAnswer?.text ?? '');
  const [isEditingMyAnswer, setIsEditingMyAnswer] = useState(!myAnswer?.text);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDraftAnswer(myAnswer?.text ?? '');
    if (!myAnswer?.text) {
      setIsEditingMyAnswer(true);
    } else {
      setIsEditingMyAnswer(false);
    }
  }, [myAnswer?.text, todayKey]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftAnswer.trim() || isSaving) return;
    requireWriteAccess(async () => {
      setIsSaving(true);
      try {
        const saved = await submitDeepTalkAnswer(draftAnswer);
        if (saved) {
          setIsEditingMyAnswer(false);
        }
      } finally {
        setIsSaving(false);
      }
    });
  };

  const handleRefreshQuestion = () => {
    requireWriteAccess(() => {
      void refreshDailyDeepTalkQuestion(true);
    });
  };

  return (
    <div
      data-testid="daily-deep-talk-card"
      className="glass-card rounded-card border border-violet-300/30 bg-gradient-to-br from-violet-950/50 via-[#241321]/75 to-rose-950/45 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-400/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-200">
            <Sparkles className="h-3.5 w-3.5 text-violet-300" />
            <span>Câu hỏi mỗi ngày · Deep Talk</span>
          </span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-on-surface-variant">
            {todayDeepTalk.source === 'gemini'
              ? `Gemini gợi ý (${todayDeepTalk.model ?? 'flash'})`
              : `Gợi ý ngày ${formatDisplayDate(todayKey)}`}
          </span>
        </div>

        <button
          type="button"
          disabled={isRefreshingDeepTalk || hasAnyAnswer}
          onClick={handleRefreshQuestion}
          title={
            hasAnyAnswer
              ? 'Đã có người trả lời hôm nay nên giữ nguyên câu hỏi'
              : 'Nhờ Gemini gợi ý câu hỏi mới khác cho hôm nay'
          }
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-tertiary transition hover:border-violet-300/45 hover:bg-violet-500/15 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isRefreshingDeepTalk ? (
            <Loader2 className="h-3 w-3 animate-spin text-violet-300" />
          ) : (
            <RefreshCw className="h-3 w-3 text-violet-300" />
          )}
          <span>{isRefreshingDeepTalk ? 'Đang hỏi Gemini...' : 'Đổi câu Gemini'}</span>
        </button>
      </div>

      <p className="mt-3 font-display text-base italic leading-relaxed text-tertiary sm:text-lg">
        &ldquo;{todayDeepTalk.question}&rdquo;
      </p>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {/* My Answer Box */}
        <div className="rounded-2xl border border-white/12 bg-black/30 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-primary">
              Câu trả lời của {isUnlocked ? myName : 'bạn'}
            </span>
            {myAnswer?.text && !isEditingMyAnswer && (
              <button
                type="button"
                onClick={() => requireWriteAccess(() => setIsEditingMyAnswer(true))}
                className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant hover:text-tertiary"
              >
                <PencilLine className="h-3 w-3" />
                <span>Sửa</span>
              </button>
            )}
          </div>

          {!myAnswer?.text || isEditingMyAnswer ? (
            <form onSubmit={(e) => void handleSave(e)} className="space-y-2">
              <textarea
                rows={2}
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Viết suy nghĩ thật lòng của bạn cho hôm nay..."
                aria-label="Câu trả lời Deep Talk của bạn"
                className="w-full resize-none rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-violet-300/60 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                {myAnswer?.text && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftAnswer(myAnswer.text);
                      setIsEditingMyAnswer(false);
                    }}
                    className="rounded-full px-3 py-1 text-[11px] text-on-surface-variant hover:text-tertiary"
                  >
                    Hủy
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSaving || !draftAnswer.trim()}
                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-primary px-3.5 py-1 text-[11px] font-semibold text-on-primary transition hover:brightness-105 disabled:opacity-45"
                >
                  {isSaving ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Send className="h-3 w-3" />
                  )}
                  <span>Gửi câu trả lời</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-1.5">
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-tertiary">
                {myAnswer.text}
              </p>
              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300">
                <Check className="h-3 w-3" />
                <span>Đã lưu câu trả lời hôm nay</span>
              </span>
            </div>
          )}
        </div>

        {/* Partner Answer Box (Surprise Lock until you answer!) */}
        <div className="rounded-2xl border border-white/12 bg-black/30 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-secondary">
              Câu trả lời của {partnerName}
            </span>
            {partnerRevealed && isUnlocked && (
              <button
                type="button"
                onClick={() => void shareDeepTalkToChat()}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-tertiary transition hover:border-primary/45 hover:bg-primary/15"
              >
                <MessageCircleHeart className="h-3 w-3 text-primary" />
                <span>Gửi vào Chat</span>
              </button>
            )}
          </div>

          {!partnerAnswer?.text ? (
            <p className="py-2 text-xs italic text-on-surface-variant">
              {partnerName} chưa trả lời câu hỏi hôm nay.
            </p>
          ) : partnerRevealed ? (
            <p
              data-testid="partner-deep-talk-answer"
              className="whitespace-pre-wrap break-words text-xs leading-relaxed text-tertiary"
            >
              {partnerAnswer.text}
            </p>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300/30 bg-amber-400/10 p-2.5 text-xs text-amber-100">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-200" />
              <span>
                {partnerName} đã trả lời rồi! Bạn gửi câu trả lời của mình xong sẽ xem được ngay nha.
              </span>
            </div>
          )}
        </div>
      </div>

      <DeepTalkReminderBar compact />
    </div>
  );
}
