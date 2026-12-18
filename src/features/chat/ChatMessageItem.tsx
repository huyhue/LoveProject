import { memo } from 'react';
import {
  AlarmClock,
  ArrowUpRight,
  CalendarHeart,
  CheckCheck,
  Dices,
  Film,
  HeartHandshake,
  Pin,
  Reply,
  Smartphone,
  Sparkles,
  Swords,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  CHAT_REACTION_EMOJIS,
  ChatCardKind,
  ChatCardPayload,
  formatChatDayDivider,
  formatChatTime,
  getChatMessagePreview,
} from '../../services/chatService';
import { ChatMessage, PersonaId } from '../../types/app';
import { GeminiCardBubble } from './GeminiCardBubble';
import { MiniGameCardBubble } from './MiniGameCardBubble';
import { ExpenseCardBubble } from './ExpenseCardBubble';
import { MonthlyRecapCardBubble } from './MonthlyRecapCardBubble';

export function getCardVisualMeta(kind: ChatCardKind) {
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
    case 'expense':
      return {
        badge: 'Chi tiêu 2 người',
        cta: 'Mở Sổ chi tiêu',
        icon: Wallet,
        accentClass: 'border-primary/45 bg-primary/15 text-tertiary',
      };
    case 'minigame':
      return {
        badge: 'Mini-game',
        cta: 'Chơi ngay',
        icon: Swords,
        accentClass: 'border-sky-400/45 bg-sky-500/15 text-sky-200',
      };
    case 'ai_gemini':
      return {
        badge: 'Gemini AI',
        cta: 'Xem',
        icon: Sparkles,
        accentClass: 'border-violet-400/45 bg-violet-500/15 text-violet-200',
      };
    case 'monthly_recap':
      return {
        badge: 'Recap Tháng',
        cta: 'Xem',
        icon: CalendarHeart,
        accentClass: 'border-amber-300/45 bg-amber-400/15 text-amber-100',
      };
  }
}

export interface ChatMessageItemProps {
  readonly msg: ChatMessage;
  readonly showDayDivider: boolean;
  readonly isMine: boolean;
  readonly isLastMineSeen: boolean;
  readonly isHighlighted: boolean;
  readonly isReactionOpen: boolean;
  readonly compact: boolean;
  readonly mineBubbleClass: string;
  readonly cardPayload: ChatCardPayload | null;
  readonly quoted: ChatMessage | undefined;
  readonly senderLabel: string;
  readonly quotedSenderLabel: string | null;
  readonly partnerLabel: string;
  readonly partnerAName: string;
  readonly partnerBName: string;
  readonly onToggleReactionMenu: (messageId: string) => void;
  readonly onSelectReaction: (messageId: string, emoji: string) => void;
  readonly onReply: (msg: ChatMessage) => void;
  readonly onPinDailyNote: (content: string) => void;
  readonly onSuggestReminder: (content: string) => void;
  readonly onDeleteMessage: (messageId: string) => void;
  readonly onNavigateCard: (card: ChatCardPayload) => void;
  readonly onJumpToMessage: (messageId: string) => void;
}

export const ChatMessageItem = memo(function ChatMessageItem({
  msg,
  showDayDivider,
  isMine,
  isLastMineSeen,
  isHighlighted,
  isReactionOpen,
  compact,
  mineBubbleClass,
  cardPayload,
  quoted,
  senderLabel,
  quotedSenderLabel,
  partnerLabel,
  partnerAName,
  partnerBName,
  onToggleReactionMenu,
  onSelectReaction,
  onReply,
  onPinDailyNote,
  onSuggestReminder,
  onDeleteMessage,
  onNavigateCard,
  onJumpToMessage,
}: ChatMessageItemProps) {
  const reactionList = Object.entries(msg.reactions ?? {}).filter(([, v]) => Boolean(v));
  const isAiCard = Boolean(cardPayload?.kind === 'ai_gemini' && cardPayload.ai);
  const isRecapCard = Boolean(cardPayload?.kind === 'monthly_recap' && cardPayload.recap);
  const isShowcaseCard = isAiCard || isRecapCard;
  const cardMeta = cardPayload ? getCardVisualMeta(cardPayload.kind) : null;
  const CardIcon = cardMeta?.icon;

  return (
    <div
      data-message-id={msg.id}
      className={`space-y-1.5 rounded-2xl transition-colors duration-500 ${
        isHighlighted ? 'bg-primary/15 ring-1 ring-primary/45' : ''
      }`}
    >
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
              {senderLabel}: {msg.content}
            </span>
            <span className="text-[10px] text-on-surface-variant">
              {formatChatTime(msg.createdAt)}
            </span>
          </div>
        </div>
      ) : (
        <div
          className={`group flex flex-col ${
            isShowcaseCard ? 'items-start' : isMine ? 'items-end' : 'items-start'
          }`}
        >
          <div
            className={`relative max-w-[84%] rounded-2xl text-xs leading-relaxed ${
              isShowcaseCard
                ? 'p-0'
                : isMine
                  ? `rounded-br-sm px-3.5 py-2 ${mineBubbleClass}`
                  : 'rounded-bl-sm border border-white/15 bg-black/40 px-3.5 py-2 text-tertiary'
            }`}
          >
            {quoted && !isShowcaseCard && (
              <button
                type="button"
                onClick={() => onJumpToMessage(quoted.id)}
                className={`mb-1.5 block w-full rounded-lg border-l-2 px-2 py-1 text-left text-[11px] transition hover:brightness-110 ${
                  isMine
                    ? 'border-on-primary/50 bg-black/15 text-on-primary/85'
                    : 'border-primary/60 bg-white/5 text-on-surface-variant'
                }`}
              >
                <p className="font-semibold">{quotedSenderLabel}</p>
                <p className="truncate">{getChatMessagePreview(quoted)}</p>
              </button>
            )}

            {cardPayload?.kind === 'ai_gemini' && cardPayload.ai ? (
              <GeminiCardBubble
                messageId={msg.id}
                ai={cardPayload.ai}
                compact={compact}
              />
            ) : cardPayload?.kind === 'monthly_recap' && cardPayload.recap ? (
              <MonthlyRecapCardBubble
                messageId={msg.id}
                recap={cardPayload.recap}
                compact={compact}
              />
            ) : cardPayload?.kind === 'expense' && cardPayload.expense ? (
              <ExpenseCardBubble
                messageId={msg.id}
                expense={cardPayload.expense}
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
                  onClick={() => onNavigateCard(cardPayload)}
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
                      decoding="async"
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
                  <span
                    key={p}
                    title={(p as PersonaId) === 'gia_huy' ? partnerAName : partnerBName}
                  >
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
              onClick={() => onToggleReactionMenu(msg.id)}
              aria-label="Thả cảm xúc"
              className="rounded-full px-1.5 py-0.5 text-[11px] text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
            >
              ❤️
            </button>
            <button
              type="button"
              onClick={() => onReply(msg)}
              aria-label="Trả lời tin nhắn"
              title="Trả lời"
              className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
            >
              <Reply className="h-3 w-3" />
            </button>
            {msg.content && !cardPayload && !compact && (
              <button
                type="button"
                onClick={() => onPinDailyNote(msg.content)}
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
                onClick={() => onSuggestReminder(msg.content)}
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
                onClick={() => onDeleteMessage(msg.id)}
                aria-label="Thu hồi tin nhắn"
                title="Thu hồi"
                className="rounded-full p-1 text-on-surface-variant hover:bg-white/10 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>

          {isReactionOpen && (
            <div className="mt-1 flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-2 py-1 backdrop-blur-md">
              {CHAT_REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onSelectReaction(msg.id, emoji)}
                  className="rounded-full px-1 text-sm transition hover:scale-125"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {isLastMineSeen && (
            <span className="mt-0.5 text-[10px] text-on-surface-variant">
              {partnerLabel} đã xem
            </span>
          )}
        </div>
      )}
    </div>
  );
});
