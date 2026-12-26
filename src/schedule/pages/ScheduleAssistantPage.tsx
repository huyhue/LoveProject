import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  askScheduleGemini,
  buildDayOverrideFromAiAction,
  ScheduleAiMessage,
} from '../services/scheduleAiService';
import {
  isSpeechRecognitionSupported,
  startVietnameseVoiceRecognition,
} from '../services/voiceInputService';
import {
  ColleagueDebtEntry,
  DayShiftOverride,
  GeneratedWorkDay,
  ScheduleAnchorConfig,
} from '../types/schedule';

export interface ScheduleAssistantPageProps {
  readonly allDays: readonly GeneratedWorkDay[];
  readonly selectedMonth: number;
  readonly anchor: ScheduleAnchorConfig;
  readonly debts: readonly ColleagueDebtEntry[];
  readonly onApplyDayOverride?: (date: string, override: DayShiftOverride) => void;
  readonly onAddDebt?: (entry: ColleagueDebtEntry) => void;
}

const QUICK_PROMPTS = [
  'Tháng này tôi làm bao nhiêu giờ ở ONDA và ROHA?',
  'Tổng hợp giờ làm 12 tháng giúp tôi',
  'Ai đang nợ tôi hoặc tôi đang nợ ai trong sổ nợ 40k/h?',
  'Ngày 15/1 đổi sang ROHA, làm giúp chị Lan 6h, nhân lương x1.5',
];

export function ScheduleAssistantPage({
  allDays,
  selectedMonth,
  anchor,
  debts,
  onApplyDayOverride,
  onAddDebt,
}: ScheduleAssistantPageProps) {
  const yearLabel = allDays[0]?.date.slice(0, 4) || '2027';
  const [messages, setMessages] = useState<ScheduleAiMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Chào bạn! Mình là Gemini AI trợ lý Lịch làm việc ${yearLabel}. Bạn có thể hỏi thông tin, nói bằng Micro hoặc ra lệnh trực tiếp (VD: "Ngày 15/1 đổi sang ROHA, làm giúp chị Lan 6h, nhân lương x1.5").`,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voiceSupported = isSpeechRecognitionSupported();
  const voiceSessionRef = useRef<{ stop: () => void } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      voiceSessionRef.current?.stop();
    };
  }, []);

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

      const actionLogs: string[] = [];

      if (result.action.type === 'update_day') {
        const built = buildDayOverrideFromAiAction(result.action);
        if (built && onApplyDayOverride) {
          onApplyDayOverride(built.date, built.override);
          actionLogs.push(`Đã cập nhật lịch ${built.date}`);
        }
        if (
          onAddDebt &&
          result.action.colleagueName &&
          typeof result.action.debtHours === 'number' &&
          result.action.debtHours > 0
        ) {
          onAddDebt({
            id: `ai-debt-${Date.now()}`,
            date: result.action.date || `${yearLabel}-${String(selectedMonth).padStart(2, '0')}-01`,
            colleagueName: result.action.colleagueName,
            direction: result.action.debtDirection ?? 'owed_to_me',
            hours: result.action.debtHours,
            ratePerHour: anchor.hourlyDebtRateVnd,
            note: result.action.note || 'Tạo từ Gemini AI',
            settled: false,
          });
          actionLogs.push(`Đã ghi sổ nợ ${result.action.colleagueName} (${result.action.debtHours}h)`);
        }
      } else if (
        result.action.type === 'add_debt' &&
        onAddDebt &&
        result.action.colleagueName &&
        typeof result.action.debtHours === 'number' &&
        result.action.debtHours > 0
      ) {
        onAddDebt({
          id: `ai-debt-${Date.now()}`,
          date: result.action.date || `${yearLabel}-${String(selectedMonth).padStart(2, '0')}-01`,
          colleagueName: result.action.colleagueName,
          direction: result.action.debtDirection ?? 'owed_to_me',
          hours: result.action.debtHours,
          ratePerHour: anchor.hourlyDebtRateVnd,
          note: result.action.note || 'Tạo từ Gemini AI',
          settled: false,
        });
        actionLogs.push(`Đã ghi sổ nợ ${result.action.colleagueName} (${result.action.debtHours}h)`);
      }

      const aiMsg: ScheduleAiMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: result.reply,
        model: result.model,
        actionSummary: actionLogs.length > 0 ? actionLogs.join(' · ') : undefined,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối Gemini AI.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleVoice = () => {
    if (listening) {
      voiceSessionRef.current?.stop();
      setListening(false);
      return;
    }
    setError(null);
    try {
      setListening(true);
      voiceSessionRef.current = startVietnameseVoiceRecognition({
        onTranscript: (text, isFinal) => {
          setInput(text);
          if (isFinal) {
            setListening(false);
          }
        },
        onError: (msg) => {
          setError(msg);
          setListening(false);
        },
        onEnd: () => {
          setListening(false);
        },
      });
    } catch (err) {
      setListening(false);
      setError(err instanceof Error ? err.message : 'Không thể bật Micro.');
    }
  };

  const handleClear = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: `Đã làm mới hội thoại. Bạn muốn hỏi hoặc điều chỉnh gì cho lịch tháng ${selectedMonth}/${yearLabel}?`,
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
            Hỏi đáp &amp; Ra lệnh Gemini AI · Lịch {yearLabel}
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
                  {msg.actionSummary && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                      <Zap className="h-3 w-3" />
                      <span>{msg.actionSummary}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs text-on-surface-variant">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>Gemini đang xử lý yêu cầu...</span>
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
          {voiceSupported && (
            <button
              type="button"
              disabled={loading}
              onClick={handleToggleVoice}
              title={listening ? 'Dừng ghi âm' : 'Nói bằng giọng nói (Tiếng Việt)'}
              aria-label={listening ? 'Dừng ghi âm' : 'Nhập bằng giọng nói'}
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
                listening
                  ? 'animate-pulse border-rose-400 bg-rose-500/30 text-rose-100'
                  : 'border-white/15 bg-white/5 text-tertiary hover:border-primary/40 hover:bg-primary/15'
              }`}
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
          )}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              listening
                ? 'Đang nghe giọng nói tiếng Việt...'
                : 'Hỏi hoặc ra lệnh sửa lịch (VD: Ngày 15/1 đổi sang ROHA)...'
            }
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
