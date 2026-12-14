import { CoupleQuizData, CoupleQuizQuestion } from './chatGameService';

export type CoupleQuizTopic = 'random' | 'funny' | 'habits' | 'romance';

export const COUPLE_QUIZ_TOPICS: readonly {
  id: CoupleQuizTopic;
  label: string;
  hint: string;
}[] = [
  { id: 'random', label: 'Ngẫu nhiên', hint: 'pha trộn hài hước & tình cảm' },
  { id: 'funny', label: 'Hỏi xoáy vui', hint: 'tình huống lầy lội dễ thương' },
  { id: 'habits', label: 'Thói quen', hint: 'ăn uống, giờ giấc, sở thích hằng ngày' },
  { id: 'romance', label: 'Tâm đầu ý hợp', hint: 'cảm xúc, hẹn hò & kỷ niệm' },
] as const;

export function getCoupleQuizTopicLabel(topic: CoupleQuizTopic): string {
  return COUPLE_QUIZ_TOPICS.find((t) => t.id === topic)?.label ?? 'Ngẫu nhiên';
}

export function buildCoupleQuizGeminiPrompt(params: {
  partnerAName: string;
  partnerBName: string;
  topic: CoupleQuizTopic;
}): string {
  const topicMeta =
    COUPLE_QUIZ_TOPICS.find((t) => t.id === params.topic) ?? COUPLE_QUIZ_TOPICS[0];

  return [
    `Hãy tạo ĐÚNG 5 câu hỏi trắc nghiệm "Đoán ý nhau (Couple Quiz)" vui nhộn bằng tiếng Việt cho cặp đôi ${params.partnerAName} và ${params.partnerBName} theo chủ đề "${topicMeta.label}" (${topicMeta.hint}).`,
    'Hai bạn sẽ cùng trả lời độc lập xem có chọn trùng nhau không.',
    'Mỗi câu có 3 đến 4 lựa chọn ngắn gọn (dưới 40 ký tự mỗi lựa chọn).',
    'Chỉ trả về DUY NHẤT một JSON array hợp lệ, không thêm lời giải thích hay markdown ngoài JSON, theo đúng format:',
    '[{"question":"...","options":["...","...","..."]}]',
  ].join('\n');
}

export function parseCoupleQuizGeminiResponse(rawText: string): CoupleQuizQuestion[] | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end <= start) return null;

  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!Array.isArray(parsed)) return null;

    const valid: CoupleQuizQuestion[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as { question?: unknown; options?: unknown };
      if (typeof obj.question !== 'string' || !Array.isArray(obj.options)) continue;
      const q = obj.question.trim();
      const opts = obj.options
        .filter((o): o is string => typeof o === 'string')
        .map((o) => o.trim())
        .filter(Boolean)
        .slice(0, 4);

      if (q && opts.length >= 2) {
        valid.push({ question: q, options: opts });
      }
    }

    return valid.length >= 3 ? valid.slice(0, 5) : null;
  } catch {
    return null;
  }
}

export function buildFallbackCoupleQuizQuestions(params: {
  partnerAName: string;
  partnerBName: string;
  topic: CoupleQuizTopic;
}): CoupleQuizQuestion[] {
  const { partnerAName: a, partnerBName: b, topic } = params;

  const banks: Record<Exclude<CoupleQuizTopic, 'random'>, CoupleQuizQuestion[]> = {
    funny: [
      {
        question: 'Khi cả hai cùng đói bụng mà lười nghĩ món, ai sẽ là người quyết định cuối cùng?',
        options: [a, b, 'Mở Vòng quay Hôm nay ăn gì?', 'Thôi úp mì trứng cho lẹ'],
      },
      {
        question: 'Nếu lỡ dỗi nhau một chút, ai thường là người mở lời làm hòa trước?',
        options: [a, b, 'Cùng nhắn ping nhớ bạn cùng lúc', 'Ôm một cái là tự hết giận'],
      },
      {
        question: 'Ai là người có khả năng "ngủ quên" trước khi kịp chúc ngủ ngon hơn?',
        options: [a, b, 'Cả hai đều tỉnh tới khuya', 'Tùy hôm nào mệt hơn'],
      },
      {
        question: 'Đi xem phim cùng nhau, hai đứa giống kiểu nào nhất?',
        options: ['Tập trung xem không nói câu nào', 'Vừa xem vừa bình luận rôm rả', 'Mua bắp nhiều hơn xem phim'],
      },
      {
        question: 'Nếu trúng vé du lịch bất ngờ vào cuối tuần này, tụi mình sẽ chốt điểm đến nào?',
        options: ['Đà Lạt se lạnh', 'Biển xanh nắng vàng', 'Staycation chill ở thành phố'],
      },
    ],
    habits: [
      {
        question: 'Buổi tối rảnh rỗi của hai bạn lý tưởng nhất sẽ là?',
        options: ['Đi ăn lẩu/nướng ấm bụng', 'Nằm xem phim YouTube đồng bộ', 'Đi dạo hóng gió uống trà sữa'],
      },
      {
        question: 'Đồ uống chân ái khi hẹn hò quán xá của tụi mình thường là?',
        options: ['Trà sữa / Trà trái cây', 'Cà phê muối / Bạc xỉu', 'Matcha / Sữa tươi', 'Nước ép lành mạnh'],
      },
      {
        question: 'Ai là người chụp ảnh đẹp và có tâm hơn khi đi chơi?',
        options: [a, b, 'Cả hai chụp dìm nhau là chính', 'Cần luyện thêm góc chụp!'],
      },
      {
        question: 'Tần suất nhắn tin hỏi thăm giữa ngày của hai bạn hợp kiểu nào nhất?',
        options: ['Nhắn liên tục có gì kể nấy', 'Rảnh là nhắn, bận thì báo trước', 'Tối về gọi/chat kể hết một lượt'],
      },
      {
        question: 'Khi mua đồ ăn khuya, hai đứa dễ đồng lòng chọn món gì nhất?',
        options: ['Mì cay / Tokbokki', 'Bánh tráng / Đồ chiên', 'Hủ tiếu / Bún nóng', 'Không ăn khuya, uống nước ngủ'],
      },
    ],
    romance: [
      {
        question: 'Hành động nhỏ nào từ đối phương làm bạn thấy được yêu nhất?',
        options: ['Nhớ mấy chi tiết nhỏ mình kể', 'Ôm nhẹ hoặc nắm tay khi đi cạnh', 'Nhắn tin hỏi thăm lúc bận/mệt'],
      },
      {
        question: 'Buổi hẹn hò đầu tiên hoặc kỷ niệm đáng nhớ nhất có vibe gì?',
        options: ['Ngại ngùng mà đáng yêu', 'Nói chuyện hợp rơ quên giờ', 'Hài hước vì sự cố nhỏ'],
      },
      {
        question: 'Cuối tuần không bận gì, món quà tinh thần nào khiến cả hai vui nhất?',
        options: ['Một bữa tự tay nấu cùng nhau', 'Lái xe đi đâu đó mới mới', 'Nằm nghe nhạc và tâm sự cả chiều'],
      },
      {
        question: 'Mùa thời tiết nào hợp với vibe tình yêu của hai bạn nhất?',
        options: ['Trời mưa se lạnh ôm nhau', 'Nắng thu nhẹ đi dạo phố', 'Đêm Giáng sinh rực rỡ đèn'],
      },
      {
        question: 'Điều tụi mình mong làm cùng nhau nhất trong 6 tháng tới là?',
        options: ['Một chuyến du lịch xa', 'Chụp thêm thật nhiều ảnh Album', 'Cùng nhau giữ thói quen tốt mỗi ngày'],
      },
    ],
  };

  if (topic === 'random') {
    return [
      banks.funny[0],
      banks.habits[0],
      banks.romance[0],
      banks.funny[1],
      banks.romance[2],
    ];
  }
  return banks[topic];
}

export interface EvaluatedCoupleQuizResult {
  state: 'waiting' | 'completed';
  matchCount: number;
  total: number;
  compatibilityPercent: number;
  rankLabel: string;
  details: Array<{
    question: string;
    optionA?: string;
    optionB?: string;
    matched: boolean;
  }>;
}

export function evaluateCoupleQuizResult(quiz: CoupleQuizData): EvaluatedCoupleQuizResult {
  const total = quiz.questions.length;
  const ansA = quiz.answers?.gia_huy;
  const ansB = quiz.answers?.thanh_yen;

  if (!ansA || !ansB || ansA.length < total || ansB.length < total || total === 0) {
    return {
      state: 'waiting',
      matchCount: 0,
      total,
      compatibilityPercent: 0,
      rankLabel: 'Đang chờ cả hai hoàn thành',
      details: [],
    };
  }

  let matchCount = 0;
  const details = quiz.questions.map((q, idx) => {
    const idxA = ansA[idx];
    const idxB = ansB[idx];
    const matched = idxA !== undefined && idxA === idxB;
    if (matched) matchCount += 1;
    return {
      question: q.question,
      optionA: idxA !== undefined ? q.options[idxA] : undefined,
      optionB: idxB !== undefined ? q.options[idxB] : undefined,
      matched,
    };
  });

  const compatibilityPercent = Math.round((matchCount / total) * 100);
  const rankLabel =
    compatibilityPercent === 100
      ? '💖 Tâm linh tương thông!'
      : compatibilityPercent >= 80
        ? '🥰 Hiểu nhau quá trời!'
        : compatibilityPercent >= 60
          ? '😊 Hợp cạ đáng yêu!'
          : '😜 Cần hẹn hò tìm hiểu thêm nha!';

  return {
    state: 'completed',
    matchCount,
    total,
    compatibilityPercent,
    rankLabel,
    details,
  };
}
