import {
  DailyDeepTalkAnswer,
  DailyDeepTalkEntry,
  DeepTalkReminderConfig,
  PersonaId,
} from '../types/app';
import { getLocalDateKey } from './dateCalculator';
import { buildPushSnippet } from './pushNotificationService';
import { getCurrentTimeHHmm } from './reminderService';

export const DEFAULT_DEEP_TALK_REMINDER_TIME = '20:30';

export const DEFAULT_DEEP_TALK_REMINDER: DeepTalkReminderConfig = {
  enabled: false,
  time: DEFAULT_DEEP_TALK_REMINDER_TIME,
  onlyIfUnanswered: true,
  timezoneOffsetMinutes: 420,
};

export const CURATED_DEEP_TALK_QUESTIONS: readonly string[] = [
  'Khoảnh khắc nhỏ nào trong tuần này khiến bạn bỗng thấy nhớ hoặc thương người kia hơn bình thường?',
  'Nếu ngày mai hai đứa có trọn vẹn một ngày không vướng bận công việc, bạn muốn mình cùng làm gì từ sáng đến tối?',
  'Điều gì ở người kia khiến bạn cảm thấy an toàn nhất mỗi khi mệt mỏi?',
  'Có một thói quen đáng yêu nào của đối phương mà bạn chưa từng nói ra nhưng luôn để ý không?',
  'Kỷ niệm hẹn hò nào của hai bạn mà nếu được tua lại thêm một lần nữa, bạn sẽ chọn ngay?',
  'Gần đây có điều gì khiến bạn bận lòng mà muốn được nghe một câu an ủi thật dịu dàng từ người thương?',
  'Nếu được tặng nhau một lời hứa cho tháng tới, bạn muốn tụi mình cùng giữ lời hứa nào?',
  'Món ăn nào bạn nghĩ chỉ cần ăn cùng người kia là tự nhiên thấy ngon hơn hẳn?',
  'Khi hai đứa giận nhau hoặc im lặng, điều nhỏ nào giúp bạn dễ mở lòng làm hòa nhất?',
  'Một địa điểm mới mà bạn thầm mong tụi mình sẽ cùng check-in trong năm nay là ở đâu?',
  'Lần gần nhất bạn bật cười thật thoải mái vì người kia là khi nào?',
  'Nếu mô tả cảm giác khi ở cạnh đối phương bằng một từ hoặc một màu sắc, bạn sẽ chọn gì và vì sao?',
  'Có kỹ năng hay sở thích nào bạn muốn cả hai cùng rủ nhau học thử trong thời gian tới không?',
  'Sau một ngày dài, kiểu quan tâm nào từ đối phương làm bạn thấy được nạp lại năng lượng nhanh nhất?',
  'Có điều gì từ hồi mới quen đến giờ của người kia mà bạn thấy vẫn vẹn nguyên như ngày đầu?',
  'Nếu sau này nhìn lại quãng thời gian hiện tại, bạn mong tụi mình sẽ nhớ nhất điều gì?',
] as const;

export function pickCuratedDeepTalkQuestion(dateKey: string): string {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return CURATED_DEEP_TALK_QUESTIONS[hash % CURATED_DEEP_TALK_QUESTIONS.length];
}

export function createDefaultDeepTalkEntry(dateKey: string): DailyDeepTalkEntry {
  return {
    date: dateKey,
    question: pickCuratedDeepTalkQuestion(dateKey),
    source: 'curated',
    answers: {},
    updatedAt: new Date().toISOString(),
  };
}

export function resolveTodayDeepTalkEntry(
  deepTalkByDate: Record<string, DailyDeepTalkEntry> | undefined,
  dateKey: string,
): DailyDeepTalkEntry {
  const existing = deepTalkByDate?.[dateKey];
  if (existing && existing.question?.trim()) {
    return {
      ...existing,
      answers: existing.answers ?? {},
    };
  }
  return createDefaultDeepTalkEntry(dateKey);
}

export function buildDeepTalkGeminiPrompt(params: {
  partnerAName: string;
  partnerBName: string;
  dateKey: string;
  recentQuestions?: readonly string[];
}): string {
  const recent = (params.recentQuestions ?? []).filter(Boolean).slice(0, 10);
  const avoidBlock =
    recent.length > 0
      ? `Không trùng ý với các câu hỏi gần đây: ${recent.map((q) => `"${q}"`).join('; ')}.`
      : '';

  return [
    `Hãy gợi ý ĐÚNG 1 câu hỏi trò chuyện sâu sắc, gần gũi và ấm áp (Daily Deep Talk) cho cặp đôi ${params.partnerAName} và ${params.partnerBName} trong ngày ${params.dateKey}.`,
    'Câu hỏi bằng tiếng Việt tự nhiên, dài 1-2 câu, khuyến khích cả hai chia sẻ cảm xúc thật, kỷ niệm hoặc mong muốn nhỏ dành cho nhau.',
    'Chỉ trả về DUY NHẤT nội dung câu hỏi, không thêm lời mở đầu, không đánh số, không bọc dấu ngoặc kép.',
    avoidBlock,
  ]
    .filter(Boolean)
    .join(' ');
}

export function cleanDeepTalkQuestionOutput(rawReply: string): string {
  return rawReply
    .trim()
    .replace(/^(?:câu hỏi(?: hôm nay)?|gợi ý)\s*[:\-–]\s*/i, '')
    .replace(/^[-*•\d.)]+\s*/, '')
    .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
    .trim();
}

function pickNewerAnswer(
  a?: DailyDeepTalkAnswer,
  b?: DailyDeepTalkAnswer,
): DailyDeepTalkAnswer | undefined {
  if (!a) return b;
  if (!b) return a;
  return b.answeredAt >= a.answeredAt ? b : a;
}

/**
 * Merges two Deep Talk records for the same date without losing either partner's answer.
 */
export function mergeDeepTalkEntry(
  existing: DailyDeepTalkEntry | undefined,
  incoming: DailyDeepTalkEntry,
): DailyDeepTalkEntry {
  if (!existing) return incoming;

  const mergedAnswers: Partial<Record<PersonaId, DailyDeepTalkAnswer>> = {
    gia_huy: pickNewerAnswer(existing.answers?.gia_huy, incoming.answers?.gia_huy),
    thanh_yen: pickNewerAnswer(existing.answers?.thanh_yen, incoming.answers?.thanh_yen),
  };

  // Remove undefined keys cleanly
  if (!mergedAnswers.gia_huy) delete mergedAnswers.gia_huy;
  if (!mergedAnswers.thanh_yen) delete mergedAnswers.thanh_yen;

  const existingHasAnswers = Object.keys(existing.answers ?? {}).length > 0;
  const incomingIsExplicitNewQuestion =
    incoming.question !== existing.question &&
    Object.keys(incoming.answers ?? {}).length === 0 &&
    !existingHasAnswers;

  const chosenQuestion = incomingIsExplicitNewQuestion
    ? incoming.question
    : existingHasAnswers
      ? existing.question
      : incoming.source === 'gemini' || existing.source !== 'gemini'
        ? incoming.question
        : existing.question;

  const chosenSource =
    chosenQuestion === incoming.question ? incoming.source : existing.source;
  const chosenModel =
    chosenQuestion === incoming.question ? incoming.model : existing.model;

  return {
    date: incoming.date,
    question: chosenQuestion,
    source: chosenSource,
    model: chosenModel,
    answers: mergedAnswers,
    updatedAt:
      incoming.updatedAt >= existing.updatedAt ? incoming.updatedAt : existing.updatedAt,
  };
}

export function pruneDeepTalkByDate(
  map: Record<string, DailyDeepTalkEntry> | undefined,
  maxDays = 21,
): Record<string, DailyDeepTalkEntry> {
  if (!map) return {};
  const entries = Object.entries(map)
    .filter(([, v]) => Boolean(v?.date && v?.question?.trim()))
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, maxDays);
  return Object.fromEntries(entries);
}

/**
 * Surprise lock: you can read your partner's answer once you have answered today's question.
 */
export function canSeePartnerDeepTalkAnswer(
  entry: DailyDeepTalkEntry | undefined,
  viewer: PersonaId,
): boolean {
  if (!entry) return false;
  const partner: PersonaId = viewer === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  return Boolean(entry.answers?.[viewer]?.text?.trim() && entry.answers?.[partner]?.text?.trim());
}

export function normalizeDeepTalkReminderConfig(
  raw?: Partial<DeepTalkReminderConfig> | null,
): DeepTalkReminderConfig {
  const timeValid = raw?.time && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : DEFAULT_DEEP_TALK_REMINDER_TIME;
  return {
    enabled: Boolean(raw?.enabled),
    time: timeValid,
    onlyIfUnanswered: raw?.onlyIfUnanswered ?? true,
    timezoneOffsetMinutes:
      typeof raw?.timezoneOffsetMinutes === 'number' && Number.isFinite(raw.timezoneOffsetMinutes)
        ? raw.timezoneOffsetMinutes
        : 420,
    lastSentDate: raw?.lastSentDate,
  };
}

export function hasAnyDeepTalkAnswer(entry?: DailyDeepTalkEntry): boolean {
  if (!entry?.answers) return false;
  return Boolean(entry.answers.gia_huy?.text?.trim() || entry.answers.thanh_yen?.text?.trim());
}

export function isDeepTalkReminderDueAt(params: {
  config?: DeepTalkReminderConfig | null;
  deepTalkByDate?: Record<string, DailyDeepTalkEntry>;
  now?: Date;
}): boolean {
  const cfg = normalizeDeepTalkReminderConfig(params.config);
  if (!cfg.enabled) return false;

  const now = params.now ?? new Date();
  const dateKey = getLocalDateKey(now);
  if (cfg.lastSentDate === dateKey) return false;
  if (cfg.time !== getCurrentTimeHHmm(now)) return false;

  if (cfg.onlyIfUnanswered && hasAnyDeepTalkAnswer(params.deepTalkByDate?.[dateKey])) {
    return false;
  }

  return true;
}

export function buildDeepTalkReminderPushPayload(
  entry: DailyDeepTalkEntry | undefined,
  dateKey: string,
  timeHHmm: string,
) {
  const snippet = entry?.question?.trim()
    ? `“${buildPushSnippet(entry.question, 85)}”`
    : 'Vào trả lời câu hỏi Deep Talk tối nay cùng nhau nhé!';
  return {
    title: `💬 Deep Talk lúc ${timeHHmm}`,
    body: snippet,
    tag: `deep-talk-reminder-${dateKey}`,
  };
}
