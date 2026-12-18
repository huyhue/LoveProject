import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowDown,
  CalendarHeart,
  Dices,
  Film,
  HeartHandshake,
  ImagePlus,
  Loader2,
  LockOpen,
  Palette,
  Plus,
  Search,
  Send,
  Smartphone,
  Smile,
  Sparkles,
  Swords,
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
  ChatCardKind,
  ChatCardPayload,
  COUPLE_CHAT_MOODS,
  extractSuggestedReminderFromText,
  formatChatDayDivider,
  getChatMessagePreview,
  getCoupleMoodOption,
  parseChatCardContent,
  QUICK_LOVE_NUDGES,
  SuggestedReminderDraft,
} from '../../services/chatService';
import {
  computeExpenseMonthlySummary,
  formatVnd,
} from '../../services/expenseService';
import { getLocalMonthKey } from '../../services/recapService';
import { ChatMessage } from '../../types/app';
import { ChatCustomizePanel } from './ChatCustomizePanel';
import { ChatMessageItem } from './ChatMessageItem';
import { ExpenseChatPanel } from './ExpenseChatPanel';
import { MiniGameLauncherPanel } from './MiniGameLauncherPanel';
import { RecapChatPanel } from './RecapChatPanel';

const INITIAL_VISIBLE_MESSAGES = 60;
const LOAD_MORE_STEP = 60;
const NEAR_BOTTOM_PX = 100;

export interface ChatThreadViewProps {
  readonly compact?: boolean;
  readonly quickPhrases?: readonly string[];
}

function matchesSearchQuery(
  msg: ChatMessage,
  card: ChatCardPayload | null,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) return true;
  if (msg.content.toLowerCase().includes(normalizedQuery)) return true;
  if (!card) return false;
  const haystacks = [
    card.title,
    card.subtitle,
    card.ai?.prompt,
    card.ai?.reply,
    card.recap?.summaryText,
    card.recap?.monthLabel,
    card.expense?.title,
    card.expense?.merchantName,
    card.expense?.amount ? String(card.expense.amount) : undefined,
  ];
  return haystacks.some((val) => val?.toLowerCase().includes(normalizedQuery));
}

export function ChatThreadView({
  compact = false,
  quickPhrases = QUICK_LOVE_NUDGES,
}: ChatThreadViewProps) {
  const { isUnlocked, activePersona, openPasscodeModal } = useAuthGate();
  const {
    state,
    now,
    expenses,
    watchParty,
    shortClips,
    shortFeedSync,
    chatMessages,
    onlinePersonas,
    partnerTyping,
    myChatMood,
    partnerChatMood,
    isAskingGemini,
    isGeneratingRecap,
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
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [showCardMenu, setShowCardMenu] = useState(false);
  const [showExpenseComposer, setShowExpenseComposer] = useState(false);
  const [showGameLauncher, setShowGameLauncher] = useState(false);
  const [showRecapPanel, setShowRecapPanel] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [showExpenseSummary, setShowExpenseSummary] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_MESSAGES);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [unreadBelowCount, setUnreadBelowCount] = useState(0);
  const [reminderDraft, setReminderDraft] = useState<SuggestedReminderDraft | null>(null);

  const chatCustomization = state.theme.chatCustomization;
  const bubbleTheme = getChatBubbleTheme(chatCustomization?.bubbleTheme);
  const wallpaper = getChatWallpaper(chatCustomization?.wallpaper);
  const partnerAName = getPartnerName('gia_huy');
  const partnerBName = getPartnerName('thanh_yen');
  const displayNameFor = useCallback(
    (persona: 'gia_huy' | 'thanh_yen') =>
      resolveChatDisplayName(persona, getPartnerName(persona), chatCustomization),
    [chatCustomization, getPartnerName],
  );

  // Parse card payloads once per chatMessages snapshot
  const parsedCardById = useMemo(() => {
    const map = new Map<string, ChatCardPayload | null>();
    for (const m of chatMessages) {
      map.set(m.id, m.messageType === 'text' ? parseChatCardContent(m.content) : null);
    }
    return map;
  }, [chatMessages]);

  const expenseSummary = useMemo(
    () => computeExpenseMonthlySummary(expenses, getLocalMonthKey(now)),
    [expenses, now],
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const typingStopTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const isNearBottomRef = useRef(true);
  const didInitialScrollRef = useRef(false);
  const prevMessageCountRef = useRef(chatMessages.length);

  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const partnerDisplayName = displayNameFor(partnerPersona);
  const partnerLabel = getPartnerName(partnerPersona);
  const isPartnerOnline = onlinePersonas.includes(partnerPersona);
  const myMoodOption = getCoupleMoodOption(myChatMood);
  const partnerMoodOption = getCoupleMoodOption(partnerChatMood);

  const messageById = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of chatMessages) {
      map.set(m.id, m);
    }
    return map;
  }, [chatMessages]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredMessages = useMemo(() => {
    if (!normalizedSearch) return chatMessages;
    return chatMessages.filter((msg) =>
      matchesSearchQuery(msg, parsedCardById.get(msg.id) ?? null, normalizedSearch),
    );
  }, [chatMessages, normalizedSearch, parsedCardById]);

  const hiddenOlderCount = Math.max(0, filteredMessages.length - visibleCount);
  const visibleMessages = useMemo(
    () => (hiddenOlderCount > 0 ? filteredMessages.slice(hiddenOlderCount) : filteredMessages),
    [filteredMessages, hiddenOlderCount],
  );

  const lastMyMessageId = useMemo(() => {
    for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
      if (chatMessages[i].sender === activePersona) {
        return chatMessages[i].id;
      }
    }
    return null;
  }, [activePersona, chatMessages]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const container = scrollContainerRef.current;
    if (container && behavior === 'auto') {
      container.scrollTop = container.scrollHeight;
    }
    bottomAnchorRef.current?.scrollIntoView?.({ behavior, block: 'end' });
    isNearBottomRef.current = true;
    setShowScrollDown(false);
    setUnreadBelowCount(0);
  }, []);

  const handleStreamScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= NEAR_BOTTOM_PX;
    isNearBottomRef.current = nearBottom;
    setShowScrollDown(!nearBottom);
    if (nearBottom) {
      setUnreadBelowCount(0);
    }
  }, []);

  useEffect(() => {
    if (!isUnlocked) {
      didInitialScrollRef.current = false;
      return;
    }

    if (!didInitialScrollRef.current) {
      didInitialScrollRef.current = true;
      prevMessageCountRef.current = chatMessages.length;
      scrollToBottom('auto');
      return;
    }

    const prevCount = prevMessageCountRef.current;
    const delta = chatMessages.length - prevCount;
    prevMessageCountRef.current = chatMessages.length;

    if (delta > 0) {
      const latestMsg = chatMessages[chatMessages.length - 1];
      if (latestMsg?.sender === activePersona || isNearBottomRef.current) {
        scrollToBottom('smooth');
      } else {
        setUnreadBelowCount((c) => c + delta);
        setShowScrollDown(true);
      }
    }
  }, [activePersona, chatMessages, isUnlocked, scrollToBottom]);

  useEffect(() => {
    if (!isUnlocked) return;
    if (
      (partnerTyping === partnerPersona || isAskingGemini || isGeneratingRecap) &&
      isNearBottomRef.current
    ) {
      scrollToBottom('smooth');
    }
  }, [isAskingGemini, isGeneratingRecap, isUnlocked, partnerPersona, partnerTyping, scrollToBottom]);

  useEffect(() => {
    return () => {
      if (pendingImagePreview) {
        URL.revokeObjectURL(pendingImagePreview);
      }
    };
  }, [pendingImagePreview]);

  useEffect(() => {
    return () => {
      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
      }
      if (highlightTimerRef.current) {
        window.clearTimeout(highlightTimerRef.current);
      }
      notifyChatTyping(false);
    };
  }, [notifyChatTyping]);

  const attachImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        showToast('Vui lòng chọn tệp hình ảnh hợp lệ.', 'error');
        return;
      }
      setPendingImagePreview((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });
      setPendingImageFile(file);
    },
    [showToast],
  );

  const clearPendingImage = useCallback(() => {
    setPendingImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPendingImageFile(null);
  }, []);

  const handleToggleReactionMenu = useCallback((messageId: string) => {
    setOpenReactionForId((cur) => (cur === messageId ? null : messageId));
  }, []);

  const handleSelectReaction = useCallback(
    (messageId: string, emoji: string) => {
      toggleMessageReaction(messageId, emoji);
      setOpenReactionForId(null);
    },
    [toggleMessageReaction],
  );

  const handleReplyMessage = useCallback((msg: ChatMessage) => {
    setReplyTo(msg);
    setOpenReactionForId(null);
    textInputRef.current?.focus();
  }, []);

  const handlePinDailyNote = useCallback(
    (content: string) => {
      addDailyNote(content, 'miss_you', true);
    },
    [addDailyNote],
  );

  const handleSuggestReminder = useCallback((content: string) => {
    setReminderDraft(extractSuggestedReminderFromText(content));
  }, []);

  const handleNavigateCard = useCallback(
    (card: ChatCardPayload) => {
      if (card.kind === 'watch_party') {
        openFeaturePanel('music_watch', 'movie');
      } else if (card.kind === 'short_feed') {
        openFeaturePanel('music_watch', 'shorts');
      } else if (card.kind === 'love_jar') {
        openFeaturePanel('memory_jar', 'love_jar');
      } else {
        openFeaturePanel('wheel');
      }
    },
    [openFeaturePanel],
  );

  const handleJumpToMessage = useCallback(
    (messageId: string) => {
      const idx = filteredMessages.findIndex((m) => m.id === messageId);
      if (idx >= 0) {
        const neededVisible = filteredMessages.length - idx + 2;
        if (neededVisible > visibleCount) {
          setVisibleCount(neededVisible);
        }
      }

      const highlightTarget = () => {
        const container = scrollContainerRef.current;
        const target = container?.querySelector(`[data-message-id="${messageId}"]`);
        if (target && 'scrollIntoView' in target) {
          (target as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setHighlightedMessageId(messageId);
        if (highlightTimerRef.current) {
          window.clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedMessageId(null);
        }, 1400);
      };

      window.requestAnimationFrame(highlightTarget);
    },
    [filteredMessages, visibleCount],
  );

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

  const handlePickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) attachImageFile(file);
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;
    const file = imageItem.getAsFile();
    if (!file) return;
    e.preventDefault();
    attachImageFile(file);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (replyTo) {
        setReplyTo(null);
      } else if (openReactionForId) {
        setOpenReactionForId(null);
      }
    }
  };

  const handleLoadOlderMessages = () => {
    const container = scrollContainerRef.current;
    const prevScrollHeight = container?.scrollHeight ?? 0;
    const prevScrollTop = container?.scrollTop ?? 0;

    setVisibleCount((prev) => prev + LOAD_MORE_STEP);

    if (container) {
      window.requestAnimationFrame(() => {
        const addedHeight = container.scrollHeight - prevScrollHeight;
        container.scrollTop = prevScrollTop + Math.max(0, addedHeight);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!textInput.trim() && !pendingImageFile) || isSending) return;

    const draftText = textInput;
    const draftReply = replyTo;
    const imageToSend = pendingImageFile;

    if (!imageToSend) {
      // Optimistically clear text-only composer immediately for zero input lag
      setTextInput('');
      setReplyTo(null);
      notifyChatTyping(false);
    }

    setIsSending(true);
    try {
      const sent = await sendChatMessage({
        content: draftText,
        replyToId: draftReply?.id,
        imageFile: imageToSend ?? undefined,
      });
      if (!sent) {
        if (!imageToSend) {
          setTextInput((current) => current || draftText);
          if (draftReply) {
            setReplyTo((current) => current ?? draftReply);
          }
        }
        return;
      }
      if (imageToSend) {
        setTextInput('');
        setReplyTo(null);
        clearPendingImage();
        notifyChatTyping(false);
      }
    } catch (err) {
      if (!imageToSend) {
        setTextInput((current) => current || draftText);
        if (draftReply) {
          setReplyTo((current) => current ?? draftReply);
        }
      }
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
            <span className="font-medium text-tertiary">{partnerDisplayName}</span>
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
            {expenseSummary.count > 0 && (
              <button
                type="button"
                onClick={() => setShowExpenseSummary((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-full border border-primary/45 bg-primary/15 px-2.5 py-1 text-[11px] font-medium text-tertiary transition hover:bg-primary/25"
              >
                <Wallet className="h-3 w-3 text-primary" />
                <span>Chi tiêu ({expenseSummary.count})</span>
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
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowSearch((prev) => {
                      const next = !prev;
                      if (next) {
                        window.requestAnimationFrame(() => searchInputRef.current?.focus());
                      } else {
                        setSearchQuery('');
                      }
                      return next;
                    });
                  }}
                  aria-label="Tìm tin nhắn"
                  title="Tìm kiếm tin nhắn"
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full border transition ${
                    showSearch || searchQuery
                      ? 'border-primary/60 bg-primary/20 text-primary'
                      : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>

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
              </>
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

        {showSearch && !compact && (
          <div className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-2.5 py-1">
            <Search className="h-3.5 w-3.5 shrink-0 text-on-surface-variant" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Tìm trong ${chatMessages.length} tin nhắn...`}
              aria-label="Từ khóa tìm tin nhắn"
              className="min-h-[26px] flex-1 bg-transparent text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:outline-none"
            />
            {normalizedSearch && (
              <span className="text-[10px] text-on-surface-variant">
                {filteredMessages.length} kết quả
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setShowSearch(false);
              }}
              aria-label="Đóng tìm kiếm tin nhắn"
              className="rounded-full p-0.5 text-on-surface-variant hover:text-tertiary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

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

        {showExpenseSummary && expenseSummary.count > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/35 bg-primary/10 px-3 py-2 text-[11px]">
            <div>
              <span className="font-semibold text-primary">Chi tiêu tháng này:</span>{' '}
              <span className="font-semibold text-tertiary">
                {formatVnd(expenseSummary.totalSpent)}
              </span>
              {expenseSummary.debtor && expenseSummary.creditor && expenseSummary.netOwedAmount > 0 ? (
                <span className="text-on-surface-variant">
                  {' '}
                  · {displayNameFor(expenseSummary.debtor)} bù{' '}
                  {displayNameFor(expenseSummary.creditor)}{' '}
                  {formatVnd(expenseSummary.netOwedAmount)}
                </span>
              ) : (
                <span className="text-mint-soft"> · Đang cân bằng ✨</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[10px] text-on-surface-variant">
              <span>
                {displayNameFor('gia_huy')}: {formatVnd(expenseSummary.paidByPersona.gia_huy)} ·{' '}
                {displayNameFor('thanh_yen')}: {formatVnd(expenseSummary.paidByPersona.thanh_yen)}
              </span>
              <button
                type="button"
                onClick={() => openFeaturePanel('daily_care', 'expenses')}
                className="rounded-full bg-white/15 px-2 py-0.5 font-semibold text-tertiary hover:bg-white/25"
              >
                Mở sổ
              </button>
            </div>
          </div>
        )}
      </div>

      {showCustomize && <ChatCustomizePanel onClose={() => setShowCustomize(false)} />}

      {/* Messages Stream */}
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollContainerRef}
          onScroll={handleStreamScroll}
          className={`flex-1 space-y-2.5 overflow-y-auto px-3 py-3 warm-scroll ${wallpaper.containerClass} ${
            compact ? 'max-h-[280px] lg:h-[300px] lg:max-h-none' : ''
          }`}
        >
          {hiddenOlderCount > 0 && (
            <div className="flex justify-center pb-1">
              <button
                type="button"
                onClick={handleLoadOlderMessages}
                className="rounded-full border border-white/15 bg-black/45 px-3 py-1 text-[11px] font-medium text-tertiary transition hover:border-primary/45 hover:bg-black/65"
              >
                Xem thêm {Math.min(LOAD_MORE_STEP, hiddenOlderCount)}/{hiddenOlderCount} tin nhắn cũ hơn
              </button>
            </div>
          )}

          {visibleMessages.length === 0 ? (
            normalizedSearch ? (
              <div className="flex h-full min-h-[140px] flex-col items-center justify-center text-center">
                <Search className="mb-2 h-6 w-6 text-on-surface-variant/70" />
                <p className="text-xs font-medium text-tertiary">
                  Không tìm thấy tin nhắn khớp &ldquo;{searchQuery.trim()}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-primary hover:bg-white/10"
                >
                  Xóa bộ lọc
                </button>
              </div>
            ) : (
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
            )
          ) : (
            visibleMessages.map((msg, idx) => {
              const prevMsg = idx > 0 ? visibleMessages[idx - 1] : null;
              const showDayDivider =
                !prevMsg ||
                formatChatDayDivider(prevMsg.createdAt) !== formatChatDayDivider(msg.createdAt);
              const quoted = msg.replyToId ? messageById.get(msg.replyToId) : undefined;
              const cardPayload = parsedCardById.get(msg.id) ?? null;

              return (
                <ChatMessageItem
                  key={msg.id}
                  msg={msg}
                  showDayDivider={showDayDivider}
                  isMine={msg.sender === activePersona}
                  isLastMineSeen={msg.id === lastMyMessageId && Boolean(msg.readAt)}
                  isHighlighted={highlightedMessageId === msg.id}
                  isReactionOpen={openReactionForId === msg.id}
                  compact={compact}
                  mineBubbleClass={bubbleTheme.mineBubbleClass}
                  cardPayload={cardPayload}
                  quoted={quoted}
                  senderLabel={displayNameFor(msg.sender)}
                  quotedSenderLabel={quoted ? displayNameFor(quoted.sender) : null}
                  partnerLabel={partnerLabel}
                  partnerAName={partnerAName}
                  partnerBName={partnerBName}
                  onToggleReactionMenu={handleToggleReactionMenu}
                  onSelectReaction={handleSelectReaction}
                  onReply={handleReplyMessage}
                  onPinDailyNote={handlePinDailyNote}
                  onSuggestReminder={handleSuggestReminder}
                  onDeleteMessage={deleteChatMessage}
                  onNavigateCard={handleNavigateCard}
                  onJumpToMessage={handleJumpToMessage}
                />
              );
            })
          )}

          {partnerTyping === partnerPersona && (
            <div className="flex justify-start">
              <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1 text-[11px] italic text-on-surface-variant">
                {partnerDisplayName} đang nhập...
              </span>
            </div>
          )}
          {(isAskingGemini || isGeneratingRecap) && (
            <div className="flex justify-start">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-3 py-1 text-[11px] text-violet-200">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>
                  {isGeneratingRecap
                    ? 'Gemini đang viết Recap kỷ niệm tháng...'
                    : 'Gemini đang suy nghĩ...'}
                </span>
              </span>
            </div>
          )}
          <div ref={bottomAnchorRef} />
        </div>

        {(showScrollDown || unreadBelowCount > 0) && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            aria-label="Cuộn xuống tin nhắn mới nhất"
            className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1 rounded-full border border-primary/45 bg-black/80 px-3 py-1.5 text-[11px] font-semibold text-primary shadow-lg backdrop-blur-md transition hover:bg-black/95 active:scale-95"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            <span>
              {unreadBelowCount > 0 ? `${unreadBelowCount} tin nhắn mới` : 'Xuống cuối'}
            </span>
          </button>
        )}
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
        {showExpenseComposer && <ExpenseChatPanel onClose={() => setShowExpenseComposer(false)} />}
        {showGameLauncher && <MiniGameLauncherPanel onClose={() => setShowGameLauncher(false)} />}
        {showRecapPanel && <RecapChatPanel onClose={() => setShowRecapPanel(false)} />}

        {showCardMenu && (
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-black/45 p-2">
            <button
              type="button"
              onClick={() => {
                setShowCardMenu(false);
                setShowExpenseComposer(false);
                setShowGameLauncher(false);
                setShowRecapPanel(true);
              }}
              className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/45 bg-gradient-to-r from-amber-400/20 to-rose-400/20 px-2.5 py-2 text-[11px] font-semibold text-amber-100 transition hover:brightness-110"
            >
              <CalendarHeart className="h-3.5 w-3.5 shrink-0 text-amber-200" />
              <span>Recap cuối tháng / Kỷ niệm (Gemini viết)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCardMenu(false);
                setShowGameLauncher(false);
                setShowRecapPanel(false);
                setShowExpenseComposer(true);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-primary/50 bg-primary/20 px-2.5 py-2 text-left text-[11px] font-semibold text-tertiary transition hover:bg-primary/30"
            >
              <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">Ghi chi tiêu / Quét bill</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCardMenu(false);
                setShowExpenseComposer(false);
                setShowRecapPanel(false);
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
              ref={textInputRef}
              type="text"
              value={textInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onPaste={handleInputPaste}
              onKeyDown={handleInputKeyDown}
              placeholder="Nhắn gì đó cho người thương (hoặc @@gemini)..."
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
