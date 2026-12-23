import { computeExpenseMonthlySummary, sortAndPruneExpenses } from '../../../../src/services/expenseService';
import { CoupleExpenseEntry } from '../../../../src/types/app';
import { HttpError, RouteContext, sendJson } from '../lib/httpRouter';
import { getSupabaseAdminClient } from '../lib/supabaseAdmin';
import { recordAdminAuditLog } from '../services/auditService';
import { callGeminiAdmin } from '../services/geminiAdmin';
import { notifyAdminAiTelegramSafe, sendAdminAiTelegram } from '../services/telegramAdmin';

const COPILOT_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    answer: {
      type: 'STRING',
      description: 'Câu trả lời rõ ràng, ngắn gọn bằng tiếng Việt dành cho quản trị viên hệ thống Yêu Mỗi Ngày.',
    },
    suggestedActions: {
      type: 'ARRAY',
      description: 'Danh sách tối đa 3 hành động điều hướng gợi ý trong Admin Portal.',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          section: {
            type: 'STRING',
            enum: ['overview', 'spaces', 'content', 'expenses', 'notifications', 'audit'],
          },
        },
        required: ['label', 'section'],
      },
    },
  },
  required: ['answer', 'suggestedActions'],
};

async function safeCount(table: string): Promise<number> {
  try {
    const admin = getSupabaseAdminClient();
    const { count, error } = await admin.from(table).select('id', { count: 'exact', head: true });
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}

export async function handleAiCopilot(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as { question?: unknown; activeSection?: unknown };
  const question = String(body.question ?? '').trim();
  if (!question) {
    throw new HttpError(400, 'Vui lòng nhập câu hỏi cho AI Copilot.');
  }
  if (question.length > 1500) {
    throw new HttpError(400, 'Câu hỏi tối đa 1500 ký tự.');
  }

  const activeSection = String(body.activeSection ?? 'overview').trim();
  const admin = getSupabaseAdminClient();

  const [spacesCount, memoriesCount, albumMediaCount, chatCount, remindersCount, auditRes] =
    await Promise.all([
      safeCount('couple_spaces'),
      safeCount('memories'),
      safeCount('album_media'),
      safeCount('love_chat_messages'),
      safeCount('love_reminders'),
      admin
        .from('admin_audit_logs')
        .select('action, admin_email, created_at')
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

  const contextSnapshot = {
    activeSection,
    stats: {
      spacesCount,
      memoriesCount,
      albumMediaCount,
      chatCount,
      remindersCount,
    },
    recentAuditLogs: auditRes.data ?? [],
  };

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là AI Copilot nội bộ của cổng quản trị CRM "Yêu Mỗi Ngày Admin Portal". Trả lời bằng tiếng Việt súc tích, chính xác dựa trên số liệu thực tế được cung cấp, không bịa đặt dữ liệu.',
    userPrompt: `Ngữ cảnh hệ thống hiện tại:\n${JSON.stringify(contextSnapshot, null, 2)}\n\nCâu hỏi của Admin (${ctx.adminUser?.email ?? 'admin'}): ${question}`,
    responseSchema: COPILOT_RESPONSE_SCHEMA,
    temperature: 0.3,
  });

  let parsed: {
    answer: string;
    suggestedActions: Array<{ label: string; section: string }>;
  };

  try {
    parsed = JSON.parse(result.text) as {
      answer: string;
      suggestedActions: Array<{ label: string; section: string }>;
    };
  } catch {
    parsed = { answer: result.text, suggestedActions: [] };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_COPILOT_QUERY',
      targetResource: `ai:copilot:${activeSection}`,
      details: {
        questionPreview: question.slice(0, 120),
        model: result.model,
      },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: `AI Copilot (${activeSection})`,
    bodyText: `Câu hỏi: ${question}\n\nTrả lời:\n${parsed.answer}`,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    answer: parsed.answer,
    suggestedActions: Array.isArray(parsed.suggestedActions)
      ? parsed.suggestedActions.slice(0, 3)
      : [],
    model: result.model,
  });
}

const INSIGHTS_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    highlights: { type: 'ARRAY', items: { type: 'STRING' } },
    anomalies: { type: 'ARRAY', items: { type: 'STRING' } },
    recommendations: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'highlights', 'anomalies', 'recommendations'],
};

const EXPENSE_ADVICE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    budgetAnalysis: { type: 'STRING' },
    savingTips: { type: 'ARRAY', items: { type: 'STRING' } },
    monthlyRecapDraft: { type: 'STRING' },
  },
  required: ['budgetAnalysis', 'savingTips', 'monthlyRecapDraft'],
};

export async function handleAiInsights(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as {
    monthlySeries?: unknown[];
    expenseCategories?: unknown[];
  };

  let snapshot: Record<string, unknown> = {
    monthlySeries: Array.isArray(body.monthlySeries) ? body.monthlySeries : [],
    expenseCategories: Array.isArray(body.expenseCategories) ? body.expenseCategories : [],
  };

  if (snapshot.monthlySeries && (snapshot.monthlySeries as unknown[]).length === 0) {
    const [spacesCount, memoriesCount, mediaCount, chatCount] = await Promise.all([
      safeCount('couple_spaces'),
      safeCount('memories'),
      safeCount('album_media'),
      safeCount('love_chat_messages'),
    ]);
    snapshot = { ...snapshot, totals: { spacesCount, memoriesCount, mediaCount, chatCount } };
  }

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là chuyên gia phân tích dữ liệu CRM cho ứng dụng cặp đôi "Yêu Mỗi Ngày". Hãy phân tích số liệu, nêu điểm nổi bật, cảnh báo bất thường (nếu có) và đề xuất hành động ngắn gọn bằng tiếng Việt.',
    userPrompt: `Dữ liệu phân tích:\n${JSON.stringify(snapshot, null, 2)}`,
    responseSchema: INSIGHTS_RESPONSE_SCHEMA,
    temperature: 0.35,
  });

  let parsed: {
    summary: string;
    highlights: string[];
    anomalies: string[];
    recommendations: string[];
  };
  try {
    parsed = JSON.parse(result.text) as typeof parsed;
  } catch {
    parsed = {
      summary: result.text,
      highlights: [],
      anomalies: [],
      recommendations: [],
    };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_INSIGHTS',
      targetResource: 'ai:insights',
      details: { model: result.model },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: 'AI Executive Insights (Dashboard)',
    bodyText: `${parsed.summary}\n\nĐề xuất:\n- ${(parsed.recommendations ?? []).join('\n- ')}`,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    insights: {
      summary: parsed.summary || '',
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
      anomalies: Array.isArray(parsed.anomalies) ? parsed.anomalies : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    },
    model: result.model,
  });
}

export async function handleAiExpenseAdvice(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as { spaceId?: string; month?: string };
  const spaceId = String(body.spaceId ?? '').trim();
  if (!spaceId) {
    throw new HttpError(400, 'Thiếu spaceId để phân tích chi tiêu.');
  }

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthKey = String(body.month ?? '').trim() || defaultMonth;

  const admin = getSupabaseAdminClient();
  const { data: space, error } = await admin
    .from('couple_spaces')
    .select('id, slug, partner_a_name, partner_b_name, theme_config')
    .eq('id', spaceId)
    .single();

  if (error || !space) {
    throw new HttpError(404, 'Không tìm thấy không gian cặp đôi.');
  }

  const rawExpenses =
    ((space.theme_config as { expenses?: CoupleExpenseEntry[] } | null)?.expenses ?? []);
  const expenses = sortAndPruneExpenses(rawExpenses);
  const summary = computeExpenseMonthlySummary(expenses, monthKey);
  const monthItems = expenses
    .filter((item) => item.date.startsWith(monthKey))
    .slice(0, 30)
    .map((item) => ({
      date: item.date,
      title: item.title,
      amount: item.amount,
      category: item.category,
      paidBy: item.paidBy,
    }));

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là cố vấn tài chính cặp đôi & người viết Recap ấm áp cho ứng dụng "Yêu Mỗi Ngày". Hãy phân tích chi tiêu tháng, đưa ra 2-3 mẹo tiết kiệm/cân đối ngân sách và viết một đoạn Monthly Recap tình cảm gửi cho 2 người.',
    userPrompt: JSON.stringify(
      {
        couple: `${space.partner_a_name} & ${space.partner_b_name}`,
        monthKey,
        summary,
        recentItems: monthItems,
      },
      null,
      2,
    ),
    responseSchema: EXPENSE_ADVICE_SCHEMA,
    temperature: 0.5,
  });

  let parsed: {
    budgetAnalysis: string;
    savingTips: string[];
    monthlyRecapDraft: string;
  };
  try {
    parsed = JSON.parse(result.text) as typeof parsed;
  } catch {
    parsed = {
      budgetAnalysis: result.text,
      savingTips: [],
      monthlyRecapDraft: '',
    };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_EXPENSE_ADVICE',
      targetSpaceId: spaceId,
      targetResource: `ai:expense-advice:${monthKey}`,
      details: { model: result.model },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: `AI Chi tiêu & Recap (${monthKey})`,
    bodyText: `${parsed.budgetAnalysis}\n\nMonthly Recap:\n${parsed.monthlyRecapDraft}`,
    spaceId,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    advice: {
      budgetAnalysis: parsed.budgetAnalysis || '',
      savingTips: Array.isArray(parsed.savingTips) ? parsed.savingTips : [],
      monthlyRecapDraft: parsed.monthlyRecapDraft || '',
    },
    model: result.model,
  });
}

const MODERATE_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    flaggedIds: { type: 'ARRAY', items: { type: 'STRING' } },
    results: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          status: { type: 'STRING', enum: ['safe', 'review', 'sensitive'] },
          reason: { type: 'STRING' },
        },
        required: ['id', 'status', 'reason'],
      },
    },
  },
  required: ['summary', 'flaggedIds', 'results'],
};

const AUDIT_SUMMARY_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    highRiskAlerts: { type: 'ARRAY', items: { type: 'STRING' } },
    recommendations: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['summary', 'highRiskAlerts', 'recommendations'],
};

const COMPOSE_NOTIFICATION_SCHEMA: Record<string, unknown> = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    message: { type: 'STRING' },
    ctaHint: { type: 'STRING' },
  },
  required: ['title', 'message', 'ctaHint'],
};

export async function handleAiModerate(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as {
    resource?: string;
    items?: Array<{ id?: string; text?: string }>;
  };
  const resource = String(body.resource ?? 'memories').trim();
  const items = (Array.isArray(body.items) ? body.items : [])
    .slice(0, 15)
    .map((it) => ({
      id: String(it.id ?? '').trim(),
      text: String(it.text ?? '').slice(0, 400),
    }))
    .filter((it) => it.id);

  if (items.length === 0) {
    throw new HttpError(400, 'Không có bản ghi nào để kiểm duyệt AI.');
  }

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là AI Content Moderator cho ứng dụng cặp đôi "Yêu Mỗi Ngày". Hãy rà soát nhanh nội dung, phân loại safe (bình thường/tình cảm), review (cần xem lại), hoặc sensitive (nhạy cảm/spam) bằng tiếng Việt ngắn gọn.',
    userPrompt: `Tài nguyên: ${resource}\nDanh sách:\n${JSON.stringify(items, null, 2)}`,
    responseSchema: MODERATE_SCHEMA,
    temperature: 0.2,
  });

  let parsed: {
    summary: string;
    flaggedIds: string[];
    results: Array<{ id: string; status: 'safe' | 'review' | 'sensitive'; reason: string }>;
  };
  try {
    parsed = JSON.parse(result.text) as typeof parsed;
  } catch {
    parsed = { summary: result.text, flaggedIds: [], results: [] };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_MODERATE',
      targetResource: `ai:moderate:${resource}`,
      details: { count: items.length, flaggedCount: parsed.flaggedIds?.length ?? 0 },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: `AI Kiểm duyệt Nội dung (${resource})`,
    bodyText: `${parsed.summary}\nCảnh báo: ${parsed.flaggedIds?.length ?? 0} mục.`,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    moderation: {
      summary: parsed.summary || '',
      flaggedIds: Array.isArray(parsed.flaggedIds) ? parsed.flaggedIds : [],
      results: Array.isArray(parsed.results) ? parsed.results : [],
    },
    model: result.model,
  });
}

export async function handleAiAuditSummary(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as { logs?: unknown[] };
  let logs = Array.isArray(body.logs) ? body.logs.slice(0, 25) : [];

  if (logs.length === 0) {
    const admin = getSupabaseAdminClient();
    const { data } = await admin
      .from('admin_audit_logs')
      .select('id, admin_email, action, target_resource, details, created_at')
      .order('created_at', { ascending: false })
      .limit(25);
    logs = data ?? [];
  }

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là chuyên gia bảo mật hệ thống Admin CRM. Hãy rà soát nhật ký thao tác (Audit Logs), phát hiện các hành động rủi ro cao (RESET_PASSCODE, BULK_DELETE, xóa media/nội dung) và tóm tắt báo cáo bảo mật ngắn gọn bằng tiếng Việt.',
    userPrompt: `Nhật ký gần đây:\n${JSON.stringify(logs, null, 2)}`,
    responseSchema: AUDIT_SUMMARY_SCHEMA,
    temperature: 0.25,
  });

  let parsed: {
    summary: string;
    highRiskAlerts: string[];
    recommendations: string[];
  };
  try {
    parsed = JSON.parse(result.text) as typeof parsed;
  } catch {
    parsed = { summary: result.text, highRiskAlerts: [], recommendations: [] };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_AUDIT_SUMMARY',
      targetResource: 'ai:audit-summary',
      details: { reviewedCount: logs.length, model: result.model },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: 'AI Security Audit Reviewer',
    bodyText: `${parsed.summary}\n\nCảnh báo rủi ro:\n${
      parsed.highRiskAlerts?.length ? `- ${parsed.highRiskAlerts.join('\n- ')}` : 'Không có'
    }`,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    review: {
      summary: parsed.summary || '',
      highRiskAlerts: Array.isArray(parsed.highRiskAlerts) ? parsed.highRiskAlerts : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    },
    model: result.model,
  });
}

export async function handleAiComposeNotification(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as {
    topic?: string;
    channel?: 'email' | 'telegram' | 'push';
    coupleNames?: string;
  };
  const topic = String(body.topic ?? '').trim() || 'Lời nhắc Deep Talk buổi tối';
  const channel = body.channel === 'email' || body.channel === 'telegram' ? body.channel : 'push';
  const coupleNames = String(body.coupleNames ?? '').trim() || 'hai bạn';

  const result = await callGeminiAdmin({
    systemPrompt:
      'Bạn là trợ lý sáng tạo nội dung cho ứng dụng cặp đôi "Yêu Mỗi Ngày". Hãy viết thông báo ngắn gọn, ấm áp, tinh tế bằng tiếng Việt phù hợp với kênh gửi (Email / Telegram / Web Push).',
    userPrompt: `Kênh: ${channel}\nCặp đôi: ${coupleNames}\nChủ đề: ${topic}`,
    responseSchema: COMPOSE_NOTIFICATION_SCHEMA,
    temperature: 0.65,
  });

  let parsed: { title: string; message: string; ctaHint: string };
  try {
    parsed = JSON.parse(result.text) as typeof parsed;
  } catch {
    parsed = { title: topic, message: result.text, ctaHint: 'Mở Yêu Mỗi Ngày' };
  }

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_COMPOSE_NOTIFICATION',
      targetResource: `ai:compose:${channel}`,
      details: { topic: topic.slice(0, 80), model: result.model },
    });
  }

  void notifyAdminAiTelegramSafe({
    title: `AI Soạn Thông báo (${channel})`,
    bodyText: `${parsed.title}\n\n${parsed.message}`,
  });

  sendJson(ctx.res, 200, {
    ok: true,
    draft: {
      title: parsed.title || topic,
      message: parsed.message || '',
      ctaHint: parsed.ctaHint || '',
    },
    model: result.model,
  });
}

export async function handleAiSendTelegram(ctx: RouteContext): Promise<void> {
  const body = (ctx.body ?? {}) as {
    title?: string;
    message?: string;
    chatId?: string;
    spaceId?: string;
  };
  const title = String(body.title ?? '').trim() || 'Thông báo từ Gemini AI Admin';
  const message = String(body.message ?? '').trim();
  if (!message) {
    throw new HttpError(400, 'Thiếu nội dung tin nhắn để gửi Telegram.');
  }

  const res = await sendAdminAiTelegram({
    title,
    bodyText: message,
    chatId: body.chatId?.trim(),
    spaceId: body.spaceId?.trim(),
  });

  if (ctx.adminUser) {
    await recordAdminAuditLog({
      adminUser: ctx.adminUser,
      action: 'AI_SEND_TELEGRAM',
      targetSpaceId: body.spaceId?.trim() || null,
      targetResource: `telegram:${res.chatId}`,
      details: { title: title.slice(0, 100) },
    });
  }

  sendJson(ctx.res, 200, res);
}
