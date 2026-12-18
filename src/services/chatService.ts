import { ChatMessage, ChatReactions, LoveJarCategory, PersonaId } from '../types/app';
import { dataUrlToBlob, uploadToCloudinarySigned } from './albumMediaService';
import { getLocalDateKey } from './dateCalculator';
import { compressImageFile } from './imageCompressor';
import { MiniGameCardData } from './chatGameService';
import { ExpenseChatCardData, formatVnd } from './expenseService';
import { getCurrentTimeHHmm, resolveInitialTargetDate } from './reminderService';
import { requestAlbumUploadUrlDb } from './supabaseRepository';

export const CHAT_REACTION_EMOJIS = ['❤️', '🥰', '😂', '🤗', '😘'] as const;

export const QUICK_LOVE_NUDGES = [
  'Nhớ bạn quá 💕',
  'Đang làm gì đó? 🥺',
  'Uống nước chưa nè? 🥤',
  'Tối nay coi phim nha 🎬',
] as const;

export type CoupleMoodId = 'miss_you' | 'happy' | 'hug' | 'hungry' | 'busy' | 'tired';

export interface CoupleMoodOption {
  id: CoupleMoodId;
  label: string;
  emoji: string;
}

export const COUPLE_CHAT_MOODS: readonly CoupleMoodOption[] = [
  { id: 'miss_you', label: 'Nhớ bạn', emoji: '💕' },
  { id: 'happy', label: 'Vui vẻ', emoji: '😊' },
  { id: 'hug', label: 'Cần ôm', emoji: '🤗' },
  { id: 'hungry', label: 'Thèm ăn', emoji: '🍜' },
  { id: 'busy', label: 'Đang bận', emoji: '💼' },
  { id: 'tired', label: 'Hơi mệt', emoji: '🥺' },
] as const;

export function getCoupleMoodOption(moodId?: CoupleMoodId | null): CoupleMoodOption | null {
  if (!moodId) return null;
  return COUPLE_CHAT_MOODS.find((m) => m.id === moodId) ?? null;
}

export type ChatCardKind =
  | 'watch_party'
  | 'short_feed'
  | 'love_jar'
  | 'wheel'
  | 'expense'
  | 'minigame'
  | 'ai_gemini'
  | 'monthly_recap';

export interface GeminiCardData {
  prompt: string;
  reply: string;
  model?: string;
  requestedBy?: PersonaId;
}

export interface RecapCardData {
  monthKey: string;
  monthLabel: string;
  totalMessages: number;
  messagesByPersona: Record<PersonaId, number>;
  newAlbumPhotos: number;
  newAlbumVideos: number;
  expenseCount: number;
  expenseTotalAmount: number;
  memoriesCount: number;
  daysTogether: number;
  summaryText: string;
  aiGenerated?: boolean;
  model?: string;
  createdBy?: PersonaId;
}

export interface ChatCardPayload {
  kind: ChatCardKind;
  title: string;
  subtitle: string;
  slipCategory?: LoveJarCategory;
  slipId?: string;
  expense?: ExpenseChatCardData;
  minigame?: MiniGameCardData;
  ai?: GeminiCardData;
  recap?: RecapCardData;
}

const VALID_CARD_KINDS = new Set<ChatCardKind>([
  'watch_party',
  'short_feed',
  'love_jar',
  'wheel',
  'expense',
  'minigame',
  'ai_gemini',
  'monthly_recap',
]);

const CARD_PREVIEW_ICONS: Record<ChatCardKind, string> = {
  watch_party: '🎬',
  short_feed: '📱',
  love_jar: '💌',
  wheel: '🎡',
  expense: '🧾',
  minigame: '🎮',
  ai_gemini: '✨',
  monthly_recap: '📊',
};

const CHAT_CARD_PREFIX = '[[LOVE_CARD]]';

export function parseGeminiPrompt(rawText: string): string | null {
  const trimmed = rawText.trim();
  const match = trimmed.match(/^(?:@{1,2}gemini|\/gemini)\b[\s:,-]*(.*)$/i);
  if (!match) return null;
  return match[1]?.trim() ?? '';
}

export function encodeChatCardContent(card: ChatCardPayload): string {
  return `${CHAT_CARD_PREFIX}${JSON.stringify(card)}`;
}

export function parseChatCardContent(content: string): ChatCardPayload | null {
  if (!content || !content.startsWith(CHAT_CARD_PREFIX)) return null;
  try {
    const raw = content.slice(CHAT_CARD_PREFIX.length);
    const parsed = JSON.parse(raw) as Partial<ChatCardPayload>;
    if (
      !parsed ||
      !parsed.kind ||
      !VALID_CARD_KINDS.has(parsed.kind) ||
      typeof parsed.title !== 'string' ||
      typeof parsed.subtitle !== 'string'
    ) {
      return null;
    }
    return {
      kind: parsed.kind,
      title: parsed.title,
      subtitle: parsed.subtitle,
      slipCategory: parsed.slipCategory,
      slipId: parsed.slipId,
      expense: parsed.expense,
      minigame: parsed.minigame,
      ai: parsed.ai,
      recap: parsed.recap,
    };
  } catch {
    return null;
  }
}

export function getChatMessagePreview(msg: Pick<ChatMessage, 'content' | 'mediaUrl'>): string {
  const card = parseChatCardContent(msg.content);
  if (card) {
    if (card.kind === 'expense' && card.expense) {
      return `🧾 ${card.title} (${formatVnd(card.expense.amount)})`;
    }
    if (card.kind === 'minigame' && card.minigame) {
      const gIcon =
        card.minigame.game === 'coin'
          ? '🪙'
          : card.minigame.game === 'dice'
            ? '🎲'
            : card.minigame.game === 'quiz'
              ? '🧠'
              : '✌️';
      return `${gIcon} ${card.title}`;
    }
    if (card.kind === 'ai_gemini' && card.ai) {
      return `✨ Gemini: ${card.ai.reply.slice(0, 70)}`;
    }
    if (card.kind === 'monthly_recap' && card.recap) {
      return `📊 Recap ${card.recap.monthLabel}: ${card.recap.totalMessages} tin · ${card.recap.newAlbumPhotos + card.recap.newAlbumVideos} ảnh/video`;
    }
    const icon = CARD_PREVIEW_ICONS[card.kind] ?? '🎡';
    return `${icon} ${card.title}`;
  }
  if (msg.mediaUrl && !msg.content) return '[Hình ảnh]';
  return msg.content;
}

export interface SuggestedReminderDraft {
  title: string;
  time: string;
  targetDate: string;
}

/**
 * Extracts a reminder title, HH:mm time, and YYYY-MM-DD date from a Vietnamese chat message.
 */
export function extractSuggestedReminderFromText(
  rawText: string,
  now: Date = new Date(),
): SuggestedReminderDraft {
  const cleanedTitle = rawText.trim().slice(0, 120) || 'Nhắc nhở từ tin nhắn';
  const lower = rawText.toLowerCase();

  let hhmm: string | null = null;
  const timeMatch = lower.match(/\b(\d{1,2})\s*(?::|h|g|giờ)\s*(\d{1,2})?\b/);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const minute = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const hasEveningHint =
      lower.includes('tối') || lower.includes('đêm') || lower.includes('chiều') || lower.includes('pm');
    if (hasEveningHint && hour >= 1 && hour <= 11) {
      hour += 12;
    }
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      hhmm = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
  }

  if (!hhmm) {
    const fallback = new Date(now.getTime() + 30 * 60_000);
    hhmm = getCurrentTimeHHmm(fallback);
  }

  const mentionsTomorrow = lower.includes('ngày mai') || /\bmai\b/.test(lower);
  const targetDate = mentionsTomorrow
    ? getLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1))
    : resolveInitialTargetDate(hhmm, now);

  return {
    title: cleanedTitle,
    time: hhmm,
    targetDate,
  };
}

/**
 * Toggles a single reaction emoji for `persona` on a chat message.
 */
export function toggleChatReaction(
  current: ChatReactions | undefined,
  persona: PersonaId,
  emoji: string,
): ChatReactions {
  const next: ChatReactions = { ...(current ?? {}) };
  if (next[persona] === emoji) {
    delete next[persona];
  } else {
    next[persona] = emoji;
  }
  return next;
}

/**
 * Counts unread chat messages sent by the partner (messages not authored by `viewerPersona`
 * whose `readAt` timestamp is still unset).
 */
export function countUnreadChatMessages(
  messages: ChatMessage[],
  viewerPersona: PersonaId,
): number {
  return messages.filter((m) => m.sender !== viewerPersona && !m.readAt).length;
}

/**
 * Merges a newly received message into an ordered timeline without duplicates.
 */
export function mergeChatMessage(messages: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  const existingIdx = messages.findIndex((m) => m.id === incoming.id);
  if (existingIdx >= 0) {
    const copy = [...messages];
    copy[existingIdx] = incoming;
    return copy;
  }
  return [...messages, incoming].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function formatChatTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export function formatChatDayDivider(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });
}

/**
 * Compresses and uploads a chat photo to Cloudinary using the existing signed `album-media` endpoint.
 */
export async function uploadChatImageToCloudinary(
  spaceId: string,
  passcodeHash: string,
  file: File,
): Promise<{ publicUrl: string; publicId: string }> {
  const compressedDataUrl = await compressImageFile(file, {
    maxDimension: 1280,
    maxBytes: 360 * 1024,
  });
  const imageBlob = dataUrlToBlob(compressedDataUrl);
  const ext = imageBlob.type.includes('webp') ? 'webp' : 'jpg';

  const signed = await requestAlbumUploadUrlDb(spaceId, passcodeHash, {
    fileExt: ext,
    folder: 'images',
    mediaType: 'image',
    sizeBytes: imageBlob.size,
  });

  const uploaded = await uploadToCloudinarySigned(
    signed,
    imageBlob,
    `chat-${signed.publicId}.${ext}`,
  );

  return {
    publicUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
  };
}
