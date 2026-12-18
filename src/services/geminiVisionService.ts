import { ExpenseCategory, MemoryTag } from '../types/app';
import { askGeminiChatDb, GeminiInlineImageInput } from './supabaseRepository';

export interface ReceiptScanResult {
  totalAmount: number;
  merchantName: string;
  summaryNote: string;
  category: ExpenseCategory;
  itemsSummary: string[];
  confidence: 'high' | 'medium' | 'low';
  model: string;
}

export interface MemoryVisionSuggestion {
  title: string;
  tag: MemoryTag;
  moodLabel: string;
  story: string;
  model: string;
}

export const RECEIPT_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    totalAmount: {
      type: 'INTEGER',
      description: 'Tổng số tiền thanh toán cuối cùng trên hóa đơn tính bằng VNĐ (chỉ số nguyên, không có dấu chấm/phẩy). Trả về 0 nếu không đọc được.',
    },
    merchantName: {
      type: 'STRING',
      description: 'Tên quán ăn, quán cà phê hoặc cửa hàng trên hóa đơn (ngắn gọn).',
    },
    summaryNote: {
      type: 'STRING',
      description: 'Tên khoản chi hoặc ghi chú ngắn gọn bằng tiếng Việt (tối đa 90 ký tự), ví dụ: "Ăn lẩu Kichi-Kichi" hoặc "Cà phê Highlands".',
    },
    category: {
      type: 'STRING',
      enum: ['food', 'date', 'travel', 'shopping', 'bills', 'other'],
      description: 'Phân loại chi tiêu phù hợp nhất: food (ăn uống/cà phê/siêu thị thực phẩm), date (xem phim/hẹn hò/giải trí), travel (xe/xăng/du lịch/khách sạn), shopping (quần áo/mỹ phẩm/mua sắm), bills (điện nước/internet/hóa đơn sinh hoạt), other (khác).',
    },
    itemsSummary: {
      type: 'ARRAY',
      items: { type: 'STRING' },
      description: 'Danh sách tối đa 5 món chính trên hóa đơn.',
    },
    confidence: {
      type: 'STRING',
      enum: ['high', 'medium', 'low'],
      description: 'Độ rõ nét và tin cậy khi đọc tổng tiền.',
    },
  },
  required: ['totalAmount', 'merchantName', 'summaryNote', 'category', 'itemsSummary', 'confidence'],
};

export const MEMORY_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    title: {
      type: 'STRING',
      description: 'Tiêu đề kỷ niệm ngắn gọn, lãng mạn, giàu cảm xúc bằng tiếng Việt (3 đến 9 từ).',
    },
    tag: {
      type: 'STRING',
      enum: ['date', 'milestone', 'daily', 'surprise'],
      description: 'Nhóm phù hợp nhất: date (đi chơi/hẹn hò/ăn uống), milestone (dịp đặc biệt/du lịch/kỷ niệm), daily (khoảnh khắc đời thường), surprise (bất ngờ/quà tặng).',
    },
    moodLabel: {
      type: 'STRING',
      description: 'Cụm từ 2-5 từ mô tả cảm xúc bức ảnh (ví dụ: "Ấm áp & Ngọt ngào", "Rạng rỡ vui vẻ", "Bình yên bên nhau").',
    },
    story: {
      type: 'STRING',
      description: 'Đoạn kể chuyện 2-4 câu bằng tiếng Việt tự nhiên, chân thành, không sến quá mức, mô tả khoảnh khắc từ ảnh để lưu vào nhật ký cặp đôi.',
    },
  },
  required: ['title', 'tag', 'moodLabel', 'story'],
};

export function dataUrlToGeminiInlineImage(dataUrl: string): GeminiInlineImageInput | null {
  const trimmed = dataUrl.trim();
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(trimmed);
  if (!match) return null;
  const mimeType = match[1];
  const dataBase64 = match[2].replace(/\s+/g, '');
  if (!mimeType || !dataBase64) return null;
  return { mimeType, dataBase64 };
}

function stripJsonCodeFence(raw: string): string {
  const cleaned = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(cleaned);
  return fenced ? fenced[1].trim() : cleaned;
}

export function parseReceiptScanJson(rawReply: string, model: string): ReceiptScanResult {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripJsonCodeFence(rawReply)) as Record<string, unknown>;
  } catch {
    throw new Error('AI không đọc được định dạng hóa đơn. Hãy chọn ảnh rõ nét hơn hoặc nhập số tiền thủ công.');
  }

  const rawAmount = parsed.totalAmount;
  const numericAmount =
    typeof rawAmount === 'number'
      ? Math.round(rawAmount)
      : Number(String(rawAmount ?? '').replace(/[^\d]/g, '')) || 0;

  const merchantName = String(parsed.merchantName ?? '').trim();
  const rawSummary = String(parsed.summaryNote ?? '').trim();
  const summaryNote = (rawSummary || (merchantName ? `Chi tiêu tại ${merchantName}` : 'Khoản chi tiêu chung')).slice(
    0,
    120,
  );
  const rawCategory = String(parsed.category ?? '').trim();
  const category: ExpenseCategory =
    rawCategory === 'food' ||
    rawCategory === 'date' ||
    rawCategory === 'travel' ||
    rawCategory === 'shopping' ||
    rawCategory === 'bills' ||
    rawCategory === 'other'
      ? rawCategory
      : 'food';
  const itemsSummary = Array.isArray(parsed.itemsSummary)
    ? parsed.itemsSummary
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const confRaw = String(parsed.confidence ?? 'medium').toLowerCase();
  const confidence: ReceiptScanResult['confidence'] =
    confRaw === 'high' || confRaw === 'low' ? confRaw : 'medium';

  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error('Không tìm thấy tổng số tiền hợp lệ trên ảnh hóa đơn. Bạn hãy thử ảnh rõ phần Tổng cộng nhé.');
  }

  return {
    totalAmount: numericAmount,
    merchantName: merchantName || 'Quán ăn / Hóa đơn',
    summaryNote,
    category,
    itemsSummary,
    confidence,
    model,
  };
}

export function parseMemoryVisionJson(rawReply: string, model: string): MemoryVisionSuggestion {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripJsonCodeFence(rawReply)) as Record<string, unknown>;
  } catch {
    throw new Error('AI chưa phân tích được ảnh kỷ niệm này, bạn thử lại hoặc tự viết nhé.');
  }

  const title = String(parsed.title ?? '').trim().slice(0, 120);
  const story = String(parsed.story ?? '').trim().slice(0, 1200);
  const moodLabel = String(parsed.moodLabel ?? '').trim().slice(0, 60) || 'Ngọt ngào bên nhau';
  const rawTag = String(parsed.tag ?? '').trim();
  const tag: MemoryTag =
    rawTag === 'date' || rawTag === 'milestone' || rawTag === 'daily' || rawTag === 'surprise'
      ? rawTag
      : 'date';

  if (!title || !story) {
    throw new Error('Gemini chưa tạo đủ tiêu đề và câu chuyện từ ảnh.');
  }

  return {
    title,
    tag,
    moodLabel,
    story,
    model,
  };
}

export async function scanReceiptWithGemini(params: {
  spaceId: string;
  passcodeHash: string;
  imageDataUrl: string;
  senderName: string;
  partnerAName: string;
  partnerBName: string;
}): Promise<ReceiptScanResult> {
  const inlineImage = dataUrlToGeminiInlineImage(params.imageDataUrl);
  if (!inlineImage) {
    throw new Error('Định dạng ảnh hóa đơn chưa hợp lệ.');
  }

  const res = await askGeminiChatDb(params.spaceId, params.passcodeHash, {
    prompt: [
      'Hãy đọc ảnh hóa đơn/bill thanh toán đi ăn hoặc mua sắm này và trích xuất chính xác JSON theo schema.',
      'Chú ý tìm đúng dòng Tổng thanh toán / Tổng cộng / Thành tiền cuối cùng (bằng VNĐ, nếu bill ghi 450k hoặc 450.000đ thì trả totalAmount = 450000).',
      'Nếu là hóa đơn tiếng Việt không có 3 số 0 cuối nhưng đơn vị rõ ràng là nghìn đồng thì quy đổi đúng ra VNĐ.',
    ].join(' '),
    senderName: params.senderName,
    partnerAName: params.partnerAName,
    partnerBName: params.partnerBName,
    images: [inlineImage],
    responseMimeType: 'application/json',
    responseSchema: RECEIPT_RESPONSE_SCHEMA,
    systemInstructionOverride:
      'Bạn là hệ thống OCR phân tích hóa đơn thanh toán Việt Nam. Luôn trả về duy nhất JSON hợp lệ theo schema được cấp.',
  });

  return parseReceiptScanJson(res.reply, res.model);
}

export async function analyzeMemoryPhotosWithGemini(params: {
  spaceId: string;
  passcodeHash: string;
  photoDataUrls: string[];
  senderName: string;
  partnerAName: string;
  partnerBName: string;
  date?: string;
  placeName?: string;
}): Promise<MemoryVisionSuggestion> {
  const images = params.photoDataUrls
    .slice(0, 2)
    .map(dataUrlToGeminiInlineImage)
    .filter((img): img is GeminiInlineImageInput => img !== null);

  if (images.length === 0) {
    throw new Error('Hãy đính kèm ít nhất 1 ảnh kỷ niệm để Gemini phân tích.');
  }

  const contextLines = [
    `Ảnh kỷ niệm của cặp đôi ${params.partnerAName} và ${params.partnerBName} (người đăng: ${params.senderName}).`,
  ];
  if (params.date) contextLines.push(`Ngày chụp/lưu: ${params.date}.`);
  if (params.placeName?.trim()) contextLines.push(`Địa điểm: ${params.placeName.trim()}.`);
  contextLines.push(
    'Quan sát chi tiết khung cảnh, món ăn, biểu cảm, ánh sáng hoặc hoạt động trong ảnh để gợi ý tiêu đề ngắn gọn, phân loại tag phù hợp, nhãn cảm xúc, và viết 2-4 câu chuyện tự nhiên, ấm áp.',
  );

  const res = await askGeminiChatDb(params.spaceId, params.passcodeHash, {
    prompt: contextLines.join(' '),
    senderName: params.senderName,
    partnerAName: params.partnerAName,
    partnerBName: params.partnerBName,
    images,
    responseMimeType: 'application/json',
    responseSchema: MEMORY_RESPONSE_SCHEMA,
    systemInstructionOverride:
      'Bạn là trợ lý nhật ký kỷ niệm của cặp đôi Việt Nam. Hãy phân tích ảnh thật tinh tế và trả về duy nhất JSON theo schema.',
  });

  return parseMemoryVisionJson(res.reply, res.model);
}
