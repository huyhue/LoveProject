import { useCallback, useEffect, useState } from 'react';
import { Bell, Copy, Mail, Play, RefreshCw, Send, Sparkles } from 'lucide-react';
import { useAdminToast } from '../components/AdminToastProvider';
import {
  AdminSpaceDetail,
  AdminSpaceSummary,
  createAdminApiClient,
} from '../services/adminApiClient';

export interface NotificationsCronPageProps {
  readonly accessToken: string;
  readonly isSuperAdmin: boolean;
}

export function NotificationsCronPage({
  accessToken,
  isSuperAdmin,
}: NotificationsCronPageProps) {
  const [spaces, setSpaces] = useState<AdminSpaceSummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<AdminSpaceDetail | null>(null);
  const [remindersCount, setRemindersCount] = useState(0);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [aiTopic, setAiTopic] = useState('Lời nhắc Deep Talk buổi tối 20:30');
  const [aiChannel, setAiChannel] = useState<'push' | 'telegram' | 'email'>('push');
  const [aiComposing, setAiComposing] = useState(false);
  const [aiDraft, setAiDraft] = useState<{
    title: string;
    message: string;
    ctaHint: string;
    model: string;
  } | null>(null);
  const { showToast } = useAdminToast();

  const loadSpaceData = useCallback(
    async (spaceId: string) => {
      if (!spaceId) return;
      try {
        const api = createAdminApiClient(accessToken);
        const [detailRes, remRes] = await Promise.all([
          api.getSpaceDetail(spaceId),
          api.listContent('love_reminders', { spaceId, page: 1, limit: 1 }),
        ]);
        setDetail(detailRes.space);
        setRemindersCount(remRes.total);
      } catch (err) {
        setNotice({
          type: 'error',
          text: err instanceof Error ? err.message : 'Không tải được cấu hình thông báo.',
        });
      }
    },
    [accessToken],
  );

  useEffect(() => {
    let active = true;
    const api = createAdminApiClient(accessToken);
    void api
      .listSpaces()
      .then((res) => {
        if (!active) return;
        setSpaces(res.spaces);
        if (res.spaces.length > 0) {
          setSelectedId((prev) => prev || res.spaces[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [accessToken]);

  useEffect(() => {
    if (selectedId) {
      void loadSpaceData(selectedId);
    }
  }, [loadSpaceData, selectedId]);

  const handleTest = async (channel: 'email' | 'telegram' | 'push') => {
    if (!selectedId || !isSuperAdmin) return;
    setBusyAction(channel);
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      await api.testNotification(selectedId, channel);
      setNotice({
        type: 'success',
        text: `Đã gửi thông báo thử qua kênh ${channel.toUpperCase()} thành công!`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : `Gửi thử ${channel} thất bại.`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleComposeAi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (aiComposing) return;
    setAiComposing(true);
    try {
      const api = createAdminApiClient(accessToken);
      const coupleNames = detail
        ? `${detail.partner_a_name} & ${detail.partner_b_name}`
        : undefined;
      const res = await api.composeNotificationWithAi({
        topic: aiTopic,
        channel: aiChannel,
        coupleNames,
      });
      setAiDraft({ ...res.draft, model: res.model });
      showToast({ type: 'success', title: 'Gemini đã soạn xong thông báo' });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Soạn thông báo AI thất bại',
        description: err instanceof Error ? err.message : 'Lỗi gọi Gemini API.',
      });
    } finally {
      setAiComposing(false);
    }
  };

  const handleRunCron = async () => {
    if (!isSuperAdmin) return;
    setBusyAction('cron');
    setNotice(null);
    try {
      const api = createAdminApiClient(accessToken);
      const res = await api.triggerCron();
      setNotice({
        type: 'success',
        text: `Đã chạy Cron process-reminders: ${JSON.stringify(res.result)}`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Chạy Cron thất bại.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const themeCfg = (detail?.theme_config ?? {}) as {
    emailNotifications?: { enabled?: boolean; emails?: { gia_huy?: string; thanh_yen?: string } };
    telegramNotifications?: { enabled?: boolean; chatIds?: string[] };
    deepTalkReminder?: { enabled?: boolean; time?: string };
  };

  return (
    <div className="space-y-5" data-testid="admin-notifications-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-primary" />
          <h3 className="font-display text-lg font-semibold text-tertiary">
            Thông báo &amp; Cron tự động
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {spaces.length > 0 && (
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Chọn không gian quản lý thông báo"
              className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
            >
              {spaces.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.partner_a_name} &amp; {sp.partner_b_name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => selectedId && void loadSpaceData(selectedId)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-3 text-xs text-tertiary"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            disabled={!isSuperAdmin || busyAction === 'cron'}
            onClick={() => void handleRunCron()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-3.5 text-xs font-semibold text-on-primary disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{busyAction === 'cron' ? 'Đang chạy Cron...' : 'Chạy Cron ngay'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-2.5 text-xs ${
            notice.type === 'success'
              ? 'border-mint-soft/35 bg-mint-soft/10 text-mint-soft'
              : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {detail && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-card space-y-3 rounded-card p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-tertiary">
                <Mail className="h-4 w-4 text-primary" />
                <span>Email tự động</span>
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {themeCfg.emailNotifications?.enabled ? 'Đang bật' : 'Chưa bật'}
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant">
              {detail.partner_a_name}:{' '}
              {themeCfg.emailNotifications?.emails?.gia_huy || 'Chưa nhập'}
              <br />
              {detail.partner_b_name}:{' '}
              {themeCfg.emailNotifications?.emails?.thanh_yen || 'Chưa nhập'}
            </p>
            <button
              type="button"
              disabled={!isSuperAdmin || busyAction === 'email'}
              onClick={() => void handleTest('email')}
              className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-tertiary hover:bg-white/20 disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{busyAction === 'email' ? 'Đang gửi...' : 'Test Email'}</span>
            </button>
          </div>

          <div className="glass-card space-y-3 rounded-card p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-tertiary">
                <Send className="h-4 w-4 text-primary" />
                <span>Telegram tự động</span>
              </span>
              <span className="text-[11px] text-on-surface-variant">
                {themeCfg.telegramNotifications?.enabled ? 'Đang bật' : 'Chưa bật'}
              </span>
            </div>
            <p className="truncate text-[11px] text-on-surface-variant">
              Chat IDs:{' '}
              {themeCfg.telegramNotifications?.chatIds?.join(', ') || 'Chưa cấu hình'}
            </p>
            <button
              type="button"
              disabled={!isSuperAdmin || busyAction === 'telegram'}
              onClick={() => void handleTest('telegram')}
              className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-tertiary hover:bg-white/20 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{busyAction === 'telegram' ? 'Đang gửi...' : 'Test Telegram'}</span>
            </button>
          </div>

          <div className="glass-card space-y-3 rounded-card p-4 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-tertiary">
                <Bell className="h-4 w-4 text-primary" />
                <span>Web Push &amp; Nhắc nhở</span>
              </span>
              <span className="text-[11px] text-on-surface-variant">{remindersCount} lịch</span>
            </div>
            <p className="text-[11px] text-on-surface-variant">
              Deep Talk tối:{' '}
              {themeCfg.deepTalkReminder?.enabled
                ? `Bật (${themeCfg.deepTalkReminder.time || '20:30'})`
                : 'Đang tắt'}
            </p>
            <button
              type="button"
              disabled={!isSuperAdmin || busyAction === 'push'}
              onClick={() => void handleTest('push')}
              className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 text-xs font-medium text-tertiary hover:bg-white/20 disabled:opacity-50"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>{busyAction === 'push' ? 'Đang gửi...' : 'Test Web Push'}</span>
            </button>
          </div>
        </div>
      )}

      {/* AI Notification Composer */}
      <form
        onSubmit={handleComposeAi}
        className="glass-card space-y-3 rounded-card border border-primary/25 p-5 text-xs"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-tertiary">
          <Sparkles className="h-4 w-4 text-primary" />
          <span>AI Notification Composer (Gemini)</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="Nhập chủ đề thông báo (vd: Kỷ niệm 300 ngày yêu)..."
            aria-label="Chủ đề thông báo AI"
            className="min-h-[36px] min-w-[220px] flex-1 rounded-full border border-white/15 bg-black/35 px-3.5 text-xs text-tertiary focus:border-primary focus:outline-none"
          />
          <select
            value={aiChannel}
            onChange={(e) => setAiChannel(e.target.value as 'push' | 'telegram' | 'email')}
            aria-label="Kênh thông báo AI"
            className="min-h-[36px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
          >
            <option value="push">Web Push</option>
            <option value="telegram">Telegram</option>
            <option value="email">Email</option>
          </select>
          <button
            type="submit"
            disabled={aiComposing}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className={`h-3.5 w-3.5 ${aiComposing ? 'animate-pulse' : ''}`} />
            <span>{aiComposing ? 'Đang soạn...' : 'Soạn bằng Gemini'}</span>
          </button>
        </div>

        {aiDraft && (
          <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold text-tertiary">{aiDraft.title}</p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void createAdminApiClient(accessToken)
                      .sendAiToTelegram({
                        title: aiDraft.title,
                        message: aiDraft.message,
                        spaceId: selectedId || undefined,
                      })
                      .then((res) =>
                        showToast({
                          type: 'success',
                          title: `Đã gửi Telegram (${res.chatId})`,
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
                  className="inline-flex items-center gap-1 rounded-full border border-primary/35 bg-primary/15 px-2.5 py-1 text-[11px] text-primary hover:bg-primary/25"
                >
                  <Send className="h-3 w-3" />
                  <span>Gửi Telegram</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(`${aiDraft.title}\n${aiDraft.message}`);
                    showToast({ type: 'success', title: 'Đã copy nội dung thông báo' });
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:bg-white/15"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </button>
              </div>
            </div>
            <p className="whitespace-pre-wrap text-on-surface-variant">{aiDraft.message}</p>
            {aiDraft.ctaHint && (
              <p className="text-[11px] text-primary">
                CTA: {aiDraft.ctaHint} · {aiDraft.model}
              </p>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
