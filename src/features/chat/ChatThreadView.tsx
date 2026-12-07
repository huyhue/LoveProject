import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowUpRight,
  CheckCheck,
  Dices,
  Film,
  HeartHandshake,
  ImagePlus,
  Loader2,
  LockOpen,
  Palette,
  Pin,
  Plus,
  Reply,
  Send,
  Smartphone,
  Smile,
  Sparkles,
  Swords,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  getChatBubbleTheme,
  getChatWallpaper,
  resolveChatDisplayName,
} from '../../services/chatGameService';
import {
  CHAT_REACTION_EMOJIS,
  ChatCardKind,
  ChatCardPayload,
  COUPLE_CHAT_MOODS,
  extractSuggestedReminderFromText,
  formatChatDayDivider,
  formatChatTime,
  getChatMessagePreview,
  getCoupleMoodOption,
  parseChatCardContent,
  QUICK_LOVE_NUDGES,
  SuggestedReminderDraft,
} from '../../services/chatService';
import { formatVnd, summarizeMomoCards } from '../../services/momoService';
import { ChatMessage } from '../../types/app';
import { ChatCustomizePanel } from './ChatCustomizePanel';
import { MiniGameCardBubble } from './MiniGameCardBubble';
import { MiniGameLauncherPanel } from './MiniGameLauncherPanel';
import { MomoCardBubble } from './MomoCardBubble';
import { MomoChatPanel } from './MomoChatPanel';

export interface ChatThreadViewProps {
  readonly compact?: boolean;
  readonly quickPhrases?: readonly string[];
}

function getCardVisualMeta(kind: ChatCardKind) {
  switch (kind) {
    case 'watch_party':
      return {
        badge: 'Xem phim cùng',
        cta: 'Vào Xem phim',
        icon: Film,
        accentClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
      };
    case 'short_feed':
      return {
        badge: 'TikTok & Shorts',
        cta: 'Vào lướt ngay',
        icon: Smartphone,
        accentClass: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
      };
    case 'love_jar':
      return {
        badge: 'Chiếc Lọ Love Jar',
        cta: 'Mở Love Jar',
        icon: HeartHandshake,
        accentClass: 'border-primary/45 bg-primary/15 text-primary',
      };
    case 'wheel':
      return {
        badge: 'Hôm nay ăn gì?',
        cta: 'Mở Vòng quay',
        icon: Dices,
        accentClass: 'border-secondary/45 bg-secondary/15 text-secondary',
      };
    case 'momo':
      return {
        badge: 'MoMo Couple',
        cta: 'Mở MoMo',
        icon: Wallet,
        accentClass: 'border-[#d82d8b]/45 bg-[#d82d8b]/15 text-tertiary',
      };
    case 'minigame':
      return {
        badge: 'Mini-game',
        cta: 'Chơi ngay',
        icon: Swords,
        accentClass: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
      };
  }
}

export function ChatThreadView({
  compact = false,
  quickPhrases = QUICK_LOVE_NUDGES,
}: ChatThreadViewProps) {
  const { isUnlocked, activePersona, openPasscodeModal } = useAuthGate();
  const {
    state,
    watchParty,
    shortClips,
    shortFeedSync,
    chatMessages,
    onlinePersonas,
    partnerTyping,
    myChatMood,
    partnerChatMood,
    setMyChatMood,
    sendChatMessage,
    sendChatCard,
    sendChatNudge,
    toggleMessageReaction,
    deleteChatMessage,
    addDailyNote,
    addReminder,
    openFeaturePanel,
    notifyChatTyping,
    getPartnerName,
    showToast,
  } = useLoveApp();

  const [textInput, setTextInput] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingImagePreview, setPendingImagePreview] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [openReactionForId, setOpenReactionForId] = useState<string | null>(null);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showCardMenu, setShowCardMenu] = useState(false);
  const [showMomoComposer, setShowMomoComposer] = useState(false);
  const [showGameLauncher, setShowGameLauncher] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showMomoSummary, setShowMomoSummary] = useState(false);
  const [reminderDraft, setReminderDraft] = useState<SuggestedReminderDraft | null>(null);

  const chatCustomization = state.theme.chatCustomization;
  const bubbleTheme = getChatBubbleTheme(chatCustomization?.bubbleTheme);
  const wallpaper = getChatWallpaper(chatCustomization?.wallpaper);
  const displayNameFor = (persona: 'gia_huy' | 'thanh_yen') =>
    resolveChatDisplayName(persona, getPartnerName(persona), chatCustomization);

  const momoSummary = useMemo(() => {
    const cards = chatMessages
      .map((m) => parseChatCardContent(m.content))
      .filter((c): c is ChatCardPayload => Boolean(c && c.kind === 'momo' && c.momo))
      .map((c) => c.momo!);
    return summarizeMomoCards(cards);
  }, [chatMessages]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const typingStopTimerRef = useRef<number | null>(null);

  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const isPartnerOnline = onlinePersonas.includes(partnerPersona);
  const myMoodOption = getCoupleMoodOption(myChatMood);
  const partnerMoodOption = getCoupleMoodOption(partnerChatMood);

  const messageById = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    chatMessages.forEach((m) => map.set(m.id, m));
    return map;
  }, [chatMessages]);

  const lastMyMessageId = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
      if (chatMessages[i].sender === activePersona) {
        return chatMessages[i].id;
      }
    }
    return null;
  }, [activePersona, chatMessages]);

  useEffect(() => {
    bottomAnchorRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [chatMessages.length, partnerTyping]);

  useEffect(() => {
    return () => {
      if (pendingImagePreview) {
        URL.revokeObjectURL(pendingImagePreview);
      }
      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
      }
    };
  }, [pendingImagePreview]);

  if (!isUnlocked) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-primary/35 bg-primary/15 text-primary">
          <LockOpen className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-tertiary">Trò chuyện riêng tư của hai bạn</h3>
        <p className="mt-1.5 max-w-xs text-xs text-on-surface-variant">
          Nhập mã bí mật để đọc lịch sử tin nhắn và trò chuyện trực tiếp theo thời gian thực.
        </p>
        <button
          type="button"
          onClick={openPasscodeModal}
          className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105"
        >
          <LockOpen className="h-3.5 w-3.5" />
          <span>Mở khóa ngay</span>
        </button>
      </div>
    );
  }

  const handleInputChange = (val: string) => {
    setTextInput(val);
    notifyChatTyping(val.trim().length > 0);
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
    }
    if (val.trim().length > 0) {
      typingStopTimerRef.current = window.setTimeout(() => {
        notifyChatTyping(false);
      }, 2200);
    }
  };

  const clearPendingImage = () => {
    if (pendingImagePreview) {
      URL.revokeObjectURL(pendingImagePreview);
    }
    setPendingImageFile(null);
    setPendingImagePreview(null);
  };

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
      return;
    }
    clearPendingImage();
    setPendingImageFile(file);
    setPendingImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!textInput.trim() && !pendingImageFile) || isSending) return;

    setIsSending(true);
    try {
      await sendChatMessage({
        content: textInput,
        replyToId: replyTo?.id,
        imageFile: pendingImageFile ?? undefined,
      });
      setTextInput('');
      setReplyTo(null);
      clearPendingImage();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không gửi được tin nhắn.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendInteractiveCard = async (kind: ChatCardKind) => {
    setShowCardMenu(false);
    let payload: ChatCardPayload;

    if (kind === 'watch_party') {
      payload = watchParty
        ? {
            kind: 'watch_party',
            title: `Đang mở: ${watchParty.title}`,
            subtitle: 'Bấm để vào xem phim đồng bộ cùng mình nhé!',
          }
        : {
            kind: 'watch_party',
            title: 'Rủ nhau xem phim cùng nhé!',
            subtitle: 'Mở rạp YouTube đồng bộ 2 máy',
          };
    } else if (kind === 'short_feed') {
      const activeClip = shortClips.find((c) => c.id === shortFeedSync?.activeClipId) ?? shortClips[0];
      payload = activeClip
        ? {
            kind: 'short_feed',
            title: `Cùng lướt: ${activeClip.title}`,
            subtitle: 'Vào xem TikTok & Shorts chung với mình nha!',
          }
        : {
            kind: 'short_feed',
            title: 'Cùng lướt TikTok & Shorts!',
            subtitle: 'Dán clip và lướt chung giữa 2 máy',
          };
    } else if (kind === 'love_jar') {
      const slips = state.loveJar ?? [];
      if (slips.length === 0) {
        payload = {
          kind: 'love_jar',
          title: 'Ghé Chiếc Lọ Love Jar nhé!',
          subtitle: 'Thả một mảnh giấy yêu thương mới cho tụi mình nha',
        };
      } else {
        const picked = slips[Math.floor(Math.random() * slips.length)];
        const catLabel =
          picked.category === 'reason'
            ? 'Lý do yêu'
            : picked.category === 'soothe'
              ? 'Dỗ dành & Xin lỗi'
              : 'Lời hứa nhỏ';
        payload = {
          kind: 'love_jar',
          title: `Mảnh giấy · ${catLabel}`,
          subtitle: `“${picked.content}”`,
          slipCategory: picked.category,
          slipId: picked.id,
        };
      }
    } else {
      const activeOpts = (state.wheelOptions ?? []).filter((o) => o.isActive);
      const sample =
        activeOpts.length > 0
          ? activeOpts[Math.floor(Math.random() * activeOpts.length)].label
          : 'Hôm nay ăn gì / Đi đâu?';
      payload = {
        kind: 'wheel',
        title: 'Quay vòng Hôm nay ăn gì?',
        subtitle: `Gợi ý nhanh: ${sample}`,
      };
    }

    await sendChatCard(payload);
  };

  const handleNavigateCard = (card: ChatCardPayload) => {
    if (card.kind === 'watch_party') {
      openFeaturePanel('music_watch', 'movie');
    } else if (card.kind === 'short_feed') {
      openFeaturePanel('music_watch', 'shorts');
    } else if (card.kind === 'love_jar') {
      openFeaturePanel('memory_jar', 'love_jar');
    } else {
      openFeaturePanel('wheel');
    }
  };

  const handleSaveQuickReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderDraft || !reminderDraft.title.trim() || !reminderDraft.time) return;
    addReminder({
      title: reminderDraft.title,
      time: reminderDraft.time,
      repeatDaily: false,
      targetDate: reminderDraft.targetDate,
    });
    setReminderDraft(null);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Compact Header / Live Mood & Quick Nudge Strip */}
      <div className="space-y-1.5 border-b border-white/10 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isPartnerOnline
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                  : 'bg-white/30'
              }`}
            />
            <span className="font-medium text-tertiary">{displayNameFor(partnerPersona)}</span>
            <span className="text-[11px] text-on-surface-variant">
              {partnerTyping === partnerPersona
                ? 'đang nhập...'
                : isPartnerOnline
                  ? 'Đang online'
                  : 'Ngoại tuyến'}
            </span>
            {partnerMoodOption && (
              <span className="inline-flex items-center gap-1 rounded-full border border-secondary/35 bg-secondary/15 px-2 py-0.5 text-[10px] font-medium text-secondary">
                <span>{partnerMoodOption.emoji}</span>
                <span>{partnerMoodOption.label}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {momoSummary.totalCount > 0 && (
              <button
                type="button"
                onClick={() => setShowMomoSummary((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-[#d82d8b]/45 bg-[#d82d8b]/15 px-2.5 py-1 text-[11px] font-medium text-pink-200 transition hover:bg-[#d82d8b]/25"
              >
                <Wallet className="h-3 w-3" />
                <span>MoMo ({momoSummary.totalCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowMoodPicker((prev) => !prev)}
              aria-label="Chọn tâm trạng của bạn"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                myMoodOption
                  ? 'border-secondary/45 bg-secondary/15 text-secondary'
                  : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {myMoodOption ? (
                <>
                  <span>{myMoodOption.emoji}</span>
                  <span>{myMoodOption.label}</span>
                </>
              ) : (
                <>
                  <Smile className="h-3 w-3" />
                  <span>Tâm trạng</span>
                </>
              )}
            </button>

            {!compact && (
              <button
                type="button"
                onClick={() => setShowCustomize((prev) => !prev)}
                aria-label="Tùy chỉnh khung chat"
                title="Biệt danh & Giao diện Chat"
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                  showCustomize
                    ? 'border-primary/60 bg-primary/20 text-primary'
                    : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => sendChatNudge('Nhớ bạn quá 💕')}
              className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 py-1 text-[11px] font-medium text-primary transition hover:bg-primary/25 active:scale-95"
            >
              <Sparkles className="h-3 w-3" />
              <span>Ping nhớ bạn</span>
            </button>
          </div>
        </div>

        {showMoodPicker && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {COUPLE_CHAT_MOODS.map((m) => {
              const isSelected = myChatMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMyChatMood(isSelected ? null : m.id);
                    setShowMoodPicker(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${
                    isSelected
                      ? 'border-primary/60 bg-primary/25 text-primary'
                      : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  <span>{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {showMomoSummary && momoSummary.totalCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d82d8b]/35 bg-[#d82d8b]/10 px-3 py-2 text-[11px]">
            <div>
              <span className="font-semibold text-pink-200">Tổng hợp MoMo trong chat:</span>{' '}
              <span className="text-tertiary">
                Đã nhận {formatVnd(momoSummary.receivedAmount)}
              </span>
              {momoSummary.pendingOrSentAmount > 0 && (
                <span className="text-on-surface-variant">
                  {' '}
                  · Chờ xác nhận {formatVnd(momoSummary.pendingOrSentAmount)}
                </span>
              )}
            </div>
            <div className="text-[10px] text-on-surface-variant">
              {displayNameFor('gia_huy')}: {formatVnd(momoSummary.receivedByPersona.gia_huy)} ·{' '}
              {displayNameFor('thanh_yen')}: {formatVnd(momoSummary.receivedByPersona.thanh_yen)}
            </div>
          </div>
        )}
      </div>

      {showCustomize && <ChatCustomizePanel onClose={() => setShowCustomize(false)} />}

      {/* Messages Stream */}
      <div
        className={`flex-1 space-y-2.5 overflow-y-auto px-3 py-3 warm-scroll ${wallpaper.containerClass} ${
          compact ? 'max-h-[280px] lg:h-[300px] lg:max-h-none' : ''
        }`}
      >
        {chatMessages.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center text-center">
            <HeartHandshake className="mb-2 h-7 w-7 text-primary/70" />
            <p className="text-xs font-medium text-tertiary">Chưa có tin nhắn nào hôm nay</p>
            <p className="mt-1 text-[11px] text-on-surface-variant">
              Gửi một câu chào hoặc bấm &ldquo;Ping nhớ bạn&rdquo; bên dưới nhé!
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {quickPhrases.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => void sendChatMessage({ content: phrase })}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary transition hover:border-primary/50 hover:bg-primary/15"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>
        ) : (
          chatMessages.map((msg, idx) => {
            const isMine = msg.sender === activePersona;
            const prevMsg = idx > 0 ? chatMessages[idx - 1] : null;
            const showDayDivider =
              !prevMsg ||
              formatChatDayDivider(prevMsg.createdAt) !== formatChatDayDivider(msg.createdAt);
            const quoted = msg.replyToId ? messageById.get(msg.replyToId) : undefined;
            const reactionList = Object.entries(msg.reactions ?? {}).filter(([, v]) => Boolean(v));
            const isLastMineSeen = msg.id === lastMyMessageId && Boolean(msg.readAt);
            const cardPayload = msg.messageType === 'text' ? parseChatCardContent(msg.content) : null;
            const cardMeta = cardPayload ? getCardVisualMeta(cardPayload.kind) : null;
            const CardIcon = cardMeta?.icon;

            return (
              <div key={msg.id} className="space-y-1.5">
                {showDayDivider && (
                  <div className="flex justify-center py-1">
                    <span className="rounded-full bg-black/35 px-2.5 py-0.5 text-[10px] text-on-surface-variant">
                      {formatChatDayDivider(msg.createdAt)}
                    </span>
                  </div>
                )}

                {msg.messageType === 'nudge' ? (
                  <div className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/45 bg-gradient-to-r from-primary/25 to-secondary/20 px-3.5 py-1.5 text-xs font-medium text-tertiary shadow-sm">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      <span>
                        {displayNameFor(msg.sender)}: {msg.content}
                      </span>
                      <span className="text-[10px] text-on-surface-variant">
                        {formatChatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`relative max-w-[84%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        isMine
                          ? `rounded-br-sm ${bubbleTheme.mineBubbleClass}`
                          : 'rounded-bl-sm border border-white/15 bg-black/40 text-tertiary'
                      }`}
                    >
                      {quoted && (
                        <div
                          className={`mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[11px] ${
                            isMine
                              ? 'border-on-primary/50 bg-black/15 text-on-primary/85'
                              : 'border-primary/60 bg-white/5 text-on-surface-variant'
                          }`}
                        >
                          <p className="font-semibold">{displayNameFor(quoted.sender)}</p>
                          <p className="truncate">{getChatMessagePreview(quoted)}</p>
                        </div>
                      )}

                      {cardPayload?.kind === 'momo' && cardPayload.momo ? (
                        <MomoCardBubble
                          messageId={msg.id}
                          momo={cardPayload.momo}
                          isMine={isMine}
                        />
                      ) : cardPayload?.kind === 'minigame' && cardPayload.minigame ? (
                        <MiniGameCardBubble
                          messageId={msg.id}
                          minigame={cardPayload.minigame}
                          isMine={isMine}
                        />
                      ) : cardPayload && cardMeta && CardIcon ? (
                        <div
                          className={`rounded-xl border p-2.5 ${
                            isMine
                              ? 'border-on-primary/20 bg-black/15 text-on-primary'
                              : cardMeta.accentClass
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-90">
                            <CardIcon className="h-3.5 w-3.5" />
                            <span>{cardMeta.badge}</span>
                          </div>
                          <p className="mt-1 text-xs font-semibold leading-snug">
                            {cardPayload.title}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-90">{cardPayload.subtitle}</p>
                          <button
                            type="button"
                            onClick={() => handleNavigateCard(cardPayload)}
                            className={`mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110 ${
                              isMine
                                ? 'bg-black/25 text-on-primary'
                                : 'bg-white/15 text-tertiary'
                            }`}
                          >
                            <span>{cardMeta.cta}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          {msg.mediaUrl && (
                            <a
                              href={msg.mediaUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="mb-1.5 block overflow-hidden rounded-xl"
                            >
                              <img
                                src={msg.mediaUrl}
                                alt="Ảnh trong trò chuyện"
                                loading="lazy"
                                className="max-h-52 w-full object-cover"
                              />
                            </a>
                          )}

                          {msg.content && (
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          )}
                        </>
                      )}

                      <div
                        className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                          isMine ? 'text-on-primary/75' : 'text-on-surface-variant'
                        }`}
                      >
                        <span>{formatChatTime(msg.createdAt)}</span>
                        {isLastMineSeen && <CheckCheck className="h-3 w-3" />}
                      </div>

                      {reactionList.length > 0 && (
                        <div
                          className={`mt-1 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] ${
                            isMine
                              ? 'border-on-primary/25 bg-black/20 text-tertiary'
                              : 'border-white/15 bg-black/50 text-tertiary'
                          }`}
                        >
                          {reactionList.map(([p, emoji]) => (
                            <span key={p} title={getPartnerName(p as 'gia_huy' | 'thanh_yen')}>
                              {emoji}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Hover / Tap Action Bar */}
                    <div className="mt-0.5 flex items-center gap-1 opacity-80 transition sm:opacity-0 sm:group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenReactionForId((cur) => (cur === msg.id ? null : msg.id))
                        }
                        aria-label="Thả cảm xúc"
                        className="rounded-full px-1.5 py-0.5 text-[11px] text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
                      >
                        ❤️
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplyTo(msg)}
                        aria-label="Trả lời tin nhắn"
                        title="Trả lời"
                        className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
                      >
                        <Reply className="h-3 w-3" />
                      </button>
                      {msg.content && !cardPayload && !compact && (
                        <button
                          type="button"
                          onClick={() => addDailyNote(msg.content, 'miss_you', true)}
                          aria-label="Ghim lên màn hình chính"
                          title="Ghim làm lời nhắn hôm nay"
                          className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-primary"
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                      )}
                      {msg.content && !cardPayload && (
                        <button
                          type="button"
                          onClick={() =>
                            setReminderDraft(extractSuggestedReminderFromText(msg.content))
                          }
                          aria-label="Tạo nhắc nhở từ tin nhắn"
                          title="Đặt nhắc nhở từ tin nhắn"
                          className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-secondary"
                        >
                          <AlarmClock className="h-3 w-3" />
                        </button>
                      )}
                      {isMine && (
                        <button
                          type="button"
                          onClick={() => deleteChatMessage(msg.id)}
                          aria-label="Thu hồi tin nhắn"
                          title="Thu hồi"
                          className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>

                    {openReactionForId === msg.id && (
                      <div className="mt-1 flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-2 py-1 backdrop-blur-md">
                        {CHAT_REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              toggleMessageReaction(msg.id, emoji);
                              setOpenReactionForId(null);
                            }}
                            className="rounded-full px-1 text-sm transition hover:scale-125"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}

                    {isLastMineSeen && (
                      <span className="mt-0.5 text-[10px] text-on-surface-variant">
                        {getPartnerName(partnerPersona)} đã xem
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {partnerTyping === partnerPersona && (
          <div className="flex justify-start">
            <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] italic text-on-surface-variant">
              {getPartnerName(partnerPersona)} đang nhập...
            </span>
          </div>
        )}
        <div ref={bottomAnchorRef} />
      </div>

      {/* Quick Reminder Mini-Bar from Chat Message */}
      {reminderDraft && (
        <form
          onSubmit={handleSaveQuickReminder}
          className="space-y-2 border-t border-secondary/30 bg-secondary/10 px-3 py-2.5 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
              <AlarmClock className="h-3.5 w-3.5" />
              <span>Đặt nhắc nhở nhanh từ tin nhắn</span>
            </span>
            <button
              type="button"
              onClick={() => setReminderDraft(null)}
              aria-label="Đóng tạo nhắc nhở"
              className="text-on-surface-variant hover:text-tertiary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="text"
            value={reminderDraft.title}
            onChange={(e) =>
              setReminderDraft((prev) => (prev ? { ...prev, title: e.target.value } : prev))
            }
            aria-label="Nội dung nhắc nhở"
            className="min-h-[34px] w-full rounded-lg border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary focus:border-primary focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={reminderDraft.targetDate}
              onChange={(e) =>
                setReminderDraft((prev) =>
                  prev ? { ...prev, targetDate: e.target.value } : prev,
                )
              }
              aria-label="Ngày nhắc nhở"
              className="min-h-[34px] flex-1 rounded-lg border border-white/15 bg-black/35 px-2 text-xs text-tertiary focus:border-primary focus:outline-none"
            />
            <input
              type="time"
              value={reminderDraft.time}
              onChange={(e) =>
                setReminderDraft((prev) => (prev ? { ...prev, time: e.target.value } : prev))
              }
              aria-label="Giờ nhắc nhở"
              className="min-h-[34px] rounded-lg border border-white/15 bg-black/35 px-2 text-xs text-tertiary focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[34px] rounded-full bg-secondary px-3 text-xs font-semibold text-on-secondary transition hover:brightness-105"
            >
              Lưu nhắc nhở
            </button>
          </div>
        </form>
      )}

      {/* Bottom Panels & Composer */}
      <div className="space-y-2 border-t border-white/10 bg-black/25 p-2.5">
        {showMomoComposer && <MomoChatPanel onClose={() => setShowMomoComposer(false)} />}
        {showGameLauncher && <MiniGameLauncherPanel onClose={() => setShowGameLauncher(false)} />}

        {showCardMenu && (
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-black/45 p-2">
            <button
              type="button"
              onClick={() => {
                setShowCardMenu(false);
                setShowGameLauncher(false);
                setShowMomoComposer(true);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#d82d8b]/50 bg-[#d82d8b]/20 px-2.5 py-2 text-left text-[11px] font-semibold text-pink-100 transition hover:bg-[#d82d8b]/30"
            >
              <Wallet className="h-3.5 w-3.5 shrink-0 text-pink-300" />
              <span className="truncate">MoMo / Chia bill</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCardMenu(false);
                setShowMomoComposer(false);
                setShowGameLauncher(true);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/20 px-2.5 py-2 text-left text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/30"
            >
              <Swords className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span className="truncate">Mini-game couple</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSendInteractiveCard('watch_party')}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-tertiary transition hover:border-emerald-400/45 hover:bg-emerald-500/15"
            >
              <Film className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              <span className="truncate">Rủ xem phim</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSendInteractiveCard('short_feed')}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-tertiary transition hover:border-sky-400/45 hover:bg-sky-500/15"
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span className="truncate">Lướt TikTok</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSendInteractiveCard('love_jar')}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-tertiary transition hover:border-primary/45 hover:bg-primary/15"
            >
              <HeartHandshake className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">Gửi Love Jar</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSendInteractiveCard('wheel')}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-left text-[11px] font-medium text-tertiary transition hover:border-secondary/45 hover:bg-secondary/15"
            >
              <Dices className="h-3.5 w-3.5 shrink-0 text-secondary" />
              <span className="truncate">Quay ăn gì?</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2">
        {replyTo && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-[11px]">
            <div className="min-w-0">
              <span className="font-semibold text-primary">
                Đang trả lời {getPartnerName(replyTo.sender)}:
              </span>{' '}
              <span className="truncate text-tertiary">{getChatMessagePreview(replyTo)}</span>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              aria-label="Hủy trả lời"
              className="text-on-surface-variant hover:text-tertiary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {pendingImagePreview && (
          <div className="relative inline-block">
            <img
              src={pendingImagePreview}
              alt="Ảnh chuẩn bị gửi"
              className="h-16 w-16 rounded-xl border border-white/20 object-cover"
            />
            <button
              type="button"
              onClick={clearPendingImage}
              aria-label="Bỏ ảnh"
              className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-tertiary"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handlePickImage}
          className="hidden"
        />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCardMenu((prev) => !prev)}
            aria-label="Mở thẻ kết nối couple"
            title="Gửi thẻ kết nối (Xem phim, TikTok, Love Jar, Vòng quay)"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition ${
              showCardMenu
                ? 'border-primary/60 bg-primary/20 text-primary'
                : 'border-white/15 bg-white/5 text-on-surface-variant hover:bg-white/15 hover:text-tertiary'
            }`}
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Gửi ảnh trong chat"
            title="Gửi ảnh"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface-variant transition hover:bg-white/15 hover:text-tertiary"
          >
            <ImagePlus className="h-4 w-4" />
          </button>

          <input
            type="text"
            value={textInput}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder="Nhắn gì đó cho người thương..."
            maxLength={1000}
            className="min-h-[38px] flex-1 rounded-full border border-white/15 bg-black/35 px-3.5 text-base text-tertiary placeholder:text-xs placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none sm:text-xs"
          />

          <button
            type="submit"
            disabled={isSending || (!textInput.trim() && !pendingImageFile)}
            aria-label="Gửi tin nhắn"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow transition hover:brightness-105 disabled:opacity-45"
          >
            {isSending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>
        </form>
      </div>
    </div>
  );
}
