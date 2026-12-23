import { useState } from 'react';
import { ArrowUpRight, Bot, Send, Sparkles } from 'lucide-react';
import { createAdminApiClient } from '../services/adminApiClient';
import { AdminSectionId } from './AdminLayout';
import { AdminSlideOverDrawer } from './AdminSlideOverDrawer';
import { useAdminToast } from './AdminToastProvider';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  model?: string;
  suggestedActions?: Array<{ label: string; section: AdminSectionId }>;
}

const QUICK_PROMPTS = [
  'Tóm tắt tình hình hệ thống hiện tại',
  'Gần đây có thao tác Admin nào đáng chú ý?',
  'Tôi nên kiểm tra mục nào để tối ưu vận hành?',
];

export interface AdminAiCopilotDrawerProps {
  readonly open: boolean;
  readonly accessToken: string;
  readonly activeSection: AdminSectionId;
  readonly onClose: () => void;
  readonly onSelectSection: (section: AdminSectionId) => void;
}

export function AdminAiCopilotDrawer({
  open,
  accessToken,
  activeSection,
  onClose,
  onSelectSection,
}: AdminAiCopilotDrawerProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const { showToast } = useAdminToast();
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Xin chào! Tôi là Gemini AI Copilot của Yêu Mỗi Ngày Admin. Bạn có thể hỏi về số liệu hệ thống, nhật ký Audit hoặc nhờ gợi ý thao tác quản trị.',
    },
  ]);

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || sending) return;

    setInput('');
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: question },
    ]);
    setSending(true);

    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.askAiCopilot(question, activeSection);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          model: res.model,
          suggestedActions: res.suggestedActions,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err instanceof Error ? err.message : 'Không thể kết nối Gemini AI Copilot.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <AdminSlideOverDrawer
      open={open}
      title="Gemini AI Copilot"
      subtitle={`Trợ lý vận hành CRM · Đang ở mục: ${activeSection}`}
      onClose={onClose}
    >
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending}
                onClick={() => void sendQuestion(prompt)}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-on-surface-variant transition hover:border-primary/40 hover:text-tertiary disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 text-primary" />
                <span>{prompt}</span>
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-8 border-primary/35 bg-primary/15 text-tertiary'
                    : msg.role === 'error'
                      ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                      : 'mr-4 border-white/10 bg-black/30 text-tertiary'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    <Bot className="h-3.5 w-3.5" />
                    <span>Gemini {msg.model ? `· ${msg.model}` : 'Copilot'}</span>
                  </div>
                )}

                <p className="whitespace-pre-wrap">{msg.text}</p>

                {msg.role === 'assistant' && msg.id !== 'welcome' && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {msg.suggestedActions?.map((act) => (
                      <button
                        key={`${act.section}-${act.label}`}
                        type="button"
                        onClick={() => {
                          onSelectSection(act.section);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/15 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/25"
                      >
                        <span>{act.label}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        void createAdminApiClient(accessToken)
                          .sendAiToTelegram({
                            title: `AI Copilot (${activeSection})`,
                            message: msg.text,
                          })
                          .then((res) =>
                            showToast({
                              type: 'success',
                              title: `Đã gửi qua Telegram (${res.chatId})`,
                            }),
                          )
                          .catch((err) =>
                            showToast({
                              type: 'error',
                              title: 'Gửi Telegram thất bại',
                              description: err instanceof Error ? err.message : 'Lỗi kết nối',
                            }),
                          );
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:bg-white/15"
                    >
                      <Send className="h-3 w-3 text-primary" />
                      <span>Gửi Telegram</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <p className="px-2 text-[11px] italic text-on-surface-variant">
                Gemini đang phân tích dữ liệu hệ thống...
              </p>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="sticky bottom-0 flex items-center gap-2 border-t border-white/10 bg-[#180c11] pt-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi Gemini về số liệu, lỗi hoặc gợi ý quản trị..."
            aria-label="Câu hỏi cho AI Copilot"
            className="min-h-[40px] flex-1 rounded-full border border-white/15 bg-black/40 px-4 text-xs text-tertiary placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Gửi câu hỏi AI"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </AdminSlideOverDrawer>
  );
}
