import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  askScheduleGemini,
  ScheduleAiMessage,
} from '../services/scheduleAiService';
import {
  ColleagueDebtEntry,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
} from '../types/schedule';

export interface ScheduleAssistantPageProps {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly selectedMonth: number;
  readonly anchor: ScheduleAnchorConfig;
  readonly debts: readonly ColleagueDebtEntry[];
}

const QUICK_PROMPTS = [
  'Tháng này tôi làm bao nhiêu giờ ở ONDA và ROHA?',
  'Tổng hợp giờ làm 12 tháng năm 2027 giúp tôi',
  'Ai đang nợ tôi hoặc tôi đang nợ ai trong sổ nợ 40k/h?',
  'Liệt kê những ngày có nhân hệ số lương hoặc ghi chú đặc biệt',
];

export function ScheduleAssistantPage({
  allDays,
  selectedMonth,
  anchor,
  debts,
}: ScheduleAssistantPageProps) {
  const yearLabel = allDays[0]?.date.slice(0, 4) || '2027';
  const [messages, setMessages] = useState<ScheduleAiMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Chào bạn! Mình là Gemini AI trợ lý Lịch làm việc ${yearLabel}. Bạn có thể hỏi mình về số giờ làm ở ONDA/ROHA, lịch từng ngày trong tháng ${selectedMonth}/${yearLabel}, các ngày nhân lương hay sổ nợ đồng nghiệp (40.000đ/h).`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendQuestion = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean || loading) return;

    const userMsg: ScheduleAiMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: clean,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const result = await askScheduleGemini({
        question: clean,
        history: messages.filter((m) => m.id !== 'welcome'),
        context: {
          allDays,
          selectedMonth,
          anchor,
          debts,
        },
      });

      const aiMsg: ScheduleAiMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: result.reply,
        model: result.model,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối Gemini AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: `Đã làm mới hội thoại. Bạn muốn hỏi gì về lịch làm việc tháng ${selectedMonth}/2027 hoặc cả năm 2027?`,
        createdAt: new Date().toISOString(),
      },
    ]);
    setError(null);
  };

  return (
    <div className="space-y-4" data-testid="schedule-assistant-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold text-tertiary">
            Hỏi đáp Gemini AI · Lịch {yearLabel}
          </h2>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
            Ngữ cảnh: Tháng {selectedMonth}/{yearLabel} &amp; Cả năm
          </span>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-on-surface-variant transition hover:bg-white/10 hover:text-tertiary"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(q)}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-tertiary transition hover:border-primary/40 hover:bg-primary/15 disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Thread */}
      <div className="glass-card flex h-[440px] flex-col overflow-hidden rounded-card border border-white/10">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    isUser
                      ? 'bg-primary text-on-primary'
                      : 'border border-white/10 bg-black/30 text-tertiary'
                  }`}
                >
                  {!isUser && (
                    <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold text-primary">
                      <Sparkles className="h-3 w-3" />
                      <span>Gemini AI</span>
                      {msg.model && (
                        <span className="font-normal text-on-surface-variant">
                          · {msg.model}
                        </span>
                      )}
                    </div>
                  )}
                  <div>{msg.text}</div>
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs text-on-surface-variant">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>Gemini đang tra cứu lịch 2027...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="flex items-center gap-2 border-t border-white/10 bg-black/25 p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi Gemini về lịch làm việc, giờ ONDA/ROHA, sổ nợ..."
            disabled={loading}
            className="flex-1 rounded-full border border-white/15 bg-black/30 px-4 py-2 text-xs text-tertiary placeholder:text-on-surface-variant/70 outline-none focus:border-primary disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Gửi</span>
          </button>
        </form>
      </div>
    </div>
  );
}
