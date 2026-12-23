import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RouteContext } from '../lib/httpRouter';
import { HttpError } from '../lib/httpRouter';

const mockState = vi.hoisted(() => ({
  configured: true,
  authUser: { id: 'admin-1', email: 'admin@love.vn' } as { id: string; email: string } | null,
  authError: null as { message: string } | null,
  adminRow: {
    user_id: 'admin-1',
    email: 'admin@love.vn',
    role: 'super_admin',
    is_active: true,
  } as Record<string, unknown> | null,
  adminRowError: null as { message: string } | null,
  spacesList: [
    {
      id: 'space-1',
      slug: 'gia-huy-thanh-yen',
      partner_a_name: 'Gia Huy',
      partner_b_name: 'Thanh Yên',
      start_date: '2026-05-18',
      is_default_passcode: false,
      updated_at: '2026-12-20T00:00:00Z',
    },
  ],
  spaceDetail: {
    id: 'space-1',
    slug: 'gia-huy-thanh-yen',
    partner_a_name: 'Gia Huy',
    partner_b_name: 'Thanh Yên',
    start_date: '2026-05-18',
    is_default_passcode: false,
    theme_config: {
      expenses: [
        {
          id: 'exp-1',
          date: '2026-12-10',
          title: 'Bún bò, cà phê',
          amount: 120000,
          category: 'food',
          paidBy: 'gia_huy',
          splitMode: 'equal',
          settled: false,
          merchantName: 'Quán "Hương"',
          createdAt: '2026-12-10T10:00:00Z',
        },
      ],
    },
    music_config: { playlist: [] },
    updated_at: '2026-12-20T00:00:00Z',
  } as Record<string, unknown> | null,
  auditInserts: [] as Record<string, unknown>[],
  auditInsertError: null as { message: string } | null,
  spaceUpdates: [] as Record<string, unknown>[],
  secretUpdates: [] as Record<string, unknown>[],
}));

vi.mock('../services/cloudinaryAdmin', () => ({
  destroyCloudinaryAssetAdmin: vi.fn(async () => ({ ok: true })),
}));

vi.mock('../lib/supabaseAdmin', () => ({
  isSupabaseAdminConfigured: () => mockState.configured,
  getSupabaseAdminClient: () => ({
    auth: {
      getUser: vi.fn(async (token: string) => {
        if (!token || mockState.authError || !mockState.authUser) {
          return { data: { user: null }, error: mockState.authError ?? { message: 'Invalid' } };
        }
        return { data: { user: mockState.authUser }, error: null };
      }),
    },
    from: (table: string) => {
      if (table === 'admin_users') {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: mockState.adminRow,
                error: mockState.adminRowError,
              }),
            }),
          }),
        };
      }
      if (table === 'admin_audit_logs') {
        return {
          insert: async (payload: Record<string, unknown>) => {
            mockState.auditInserts.push(payload);
            return { error: mockState.auditInsertError };
          },
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [
                  {
                    id: 'log-1',
                    admin_email: 'admin@love.vn',
                    action: 'UPDATE_SPACE',
                    target_resource: 'couple_spaces:space-1',
                    created_at: new Date().toISOString(),
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'love_chat_messages' || table === 'memories') {
        const nowIso = new Date().toISOString();
        return {
          select: () => ({
            gte: async () => ({ data: [{ created_at: nowIso }], error: null }),
            in: async (_col: string, ids: string[]) => ({
              data: ids.map((id) => ({ id, space_id: 'space-1' })),
              error: null,
            }),
          }),
          delete: () => ({
            in: async () => ({ error: null }),
          }),
        };
      }
      if (table === 'album_media') {
        const nowIso = new Date().toISOString();
        return {
          select: () => ({
            gte: async () => ({
              data: [{ created_at: nowIso, file_size_bytes: 1024 }],
              error: null,
            }),
            in: async (_col: string, ids: string[]) => ({
              data: ids.map((id) => ({
                id,
                space_id: 'space-1',
                storage_path: `love/pic-${id}`,
                media_type: 'image',
              })),
              error: null,
            }),
          }),
          delete: () => ({
            in: async () => ({ error: null }),
          }),
        };
      }
      if (table === 'couple_spaces') {
        return {
          select: () => ({
            order: async () => ({ data: mockState.spacesList, error: null }),
            eq: () => ({
              single: async () => ({
                data: mockState.spaceDetail,
                error: mockState.spaceDetail ? null : { message: 'Not found' },
              }),
            }),
            then: (resolve: (val: { data: unknown[]; error: null }) => void) =>
              resolve({ data: mockState.spaceDetail ? [mockState.spaceDetail] : [], error: null }),
          }),
          update: (patch: Record<string, unknown>) => {
            mockState.spaceUpdates.push(patch);
            return {
              eq: () => ({
                select: () => ({
                  single: async () => ({
                    data: { ...(mockState.spaceDetail ?? {}), ...patch },
                    error: null,
                  }),
                }),
                then: (resolve: (val: { error: null }) => void) => resolve({ error: null }),
              }),
            };
          },
        };
      }
      if (table === 'space_secrets') {
        return {
          update: (patch: Record<string, unknown>) => {
            mockState.secretUpdates.push(patch);
            return {
              eq: async () => ({ error: null }),
            };
          },
        };
      }
      throw new Error(`Unexpected table mock: ${table}`);
    },
  }),
}));

import { requireAdmin, requireSuperAdmin } from '../middleware/requireAdmin';
import { recordAdminAuditLog } from '../services/auditService';
import {
  handleGetSpaceDetail,
  handleListSpaces,
  handleResetSpacePasscode,
  handleUpdateSpace,
} from '../routes/spaces';
import { handleExportExpenses, handleGetExpenseSummary } from '../routes/expenses';
import { handleGetAnalytics } from '../routes/overview';
import { handleBulkDeleteContent } from '../routes/content';
import { handleAiCopilot, handleAiExpenseAdvice, handleAiInsights } from '../routes/ai';
import * as geminiAdmin from '../services/geminiAdmin';

function createMockCtx(overrides: Partial<RouteContext> = {}): {
  ctx: RouteContext;
  getStatus: () => number;
  getHeaders: () => Record<string, string>;
  getBodyText: () => string;
  getBodyJson: <T = unknown>() => T;
} {
  let statusCode = 200;
  const headers: Record<string, string> = {};
  let bodyText = '';

  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(code: number) {
      statusCode = code;
    },
    setHeader(name: string, value: string) {
      headers[name.toLowerCase()] = value;
    },
    end(chunk?: string | Buffer) {
      if (chunk !== undefined) {
        bodyText += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
      }
    },
  } as unknown as ServerResponse;

  const req = {
    headers: {},
    method: 'GET',
    url: '/api/admin/test',
  } as unknown as IncomingMessage;

  const ctx: RouteContext = {
    req,
    res,
    method: 'GET',
    pathname: '/api/admin/test',
    params: {},
    query: new URLSearchParams(),
    body: undefined,
    ...overrides,
  };

  return {
    ctx,
    getStatus: () => statusCode,
    getHeaders: () => headers,
    getBodyText: () => bodyText,
    getBodyJson: <T = unknown>() => JSON.parse(bodyText) as T,
  };
}

describe('Admin API Backend', () => {
  beforeEach(() => {
    mockState.configured = true;
    mockState.authUser = { id: 'admin-1', email: 'admin@love.vn' };
    mockState.authError = null;
    mockState.adminRow = {
      user_id: 'admin-1',
      email: 'admin@love.vn',
      role: 'super_admin',
      is_active: true,
    };
    mockState.adminRowError = null;
    mockState.auditInserts = [];
    mockState.auditInsertError = null;
    mockState.spaceUpdates = [];
    mockState.secretUpdates = [];
    mockState.spaceDetail = {
      id: 'space-1',
      slug: 'gia-huy-thanh-yen',
      partner_a_name: 'Gia Huy',
      partner_b_name: 'Thanh Yên',
      start_date: '2026-05-18',
      is_default_passcode: false,
      theme_config: {
        expenses: [
          {
            id: 'exp-1',
            date: '2026-12-10',
            title: 'Bún bò, cà phê',
            amount: 120000,
            category: 'food',
            paidBy: 'gia_huy',
            splitMode: 'equal',
            settled: false,
            merchantName: 'Quán "Hương"',
            createdAt: '2026-12-10T10:00:00Z',
          },
        ],
      },
      music_config: { playlist: [] },
      updated_at: '2026-12-20T00:00:00Z',
    };
  });

  describe('requireAdmin & requireSuperAdmin', () => {
    it('returns 503 when service role is not configured', async () => {
      mockState.configured = false;
      const { ctx } = createMockCtx();
      await expect(requireAdmin(ctx)).rejects.toMatchObject({ status: 503 });
    });

    it('returns 401 when Authorization Bearer token is missing or invalid', async () => {
      const { ctx: noAuthCtx } = createMockCtx();
      await expect(requireAdmin(noAuthCtx)).rejects.toMatchObject({ status: 401 });

      mockState.authError = { message: 'JWT expired' };
      const { ctx: badTokenCtx } = createMockCtx({
        req: { headers: { authorization: 'Bearer expired-jwt' } } as IncomingMessage,
      });
      await expect(requireAdmin(badTokenCtx)).rejects.toMatchObject({ status: 401 });
    });

    it('returns 403 when user is not in active admin_users', async () => {
      mockState.adminRow = {
        user_id: 'admin-1',
        email: 'admin@love.vn',
        role: 'operator',
        is_active: false,
      };
      const { ctx } = createMockCtx({
        req: { headers: { authorization: 'Bearer valid-jwt' } } as IncomingMessage,
      });
      await expect(requireAdmin(ctx)).rejects.toMatchObject({ status: 403 });
    });

    it('attaches adminUser on success and enforces super_admin role', async () => {
      mockState.adminRow = {
        user_id: 'op-1',
        email: 'op@love.vn',
        role: 'operator',
        is_active: true,
      };
      const { ctx } = createMockCtx({
        req: { headers: { authorization: 'Bearer valid-jwt' } } as IncomingMessage,
      });
      await requireAdmin(ctx);
      expect(ctx.adminUser).toEqual({
        userId: 'op-1',
        email: 'op@love.vn',
        role: 'operator',
      });
      expect(() => requireSuperAdmin(ctx)).toThrow(HttpError);
      try {
        requireSuperAdmin(ctx);
      } catch (err) {
        expect((err as HttpError).status).toBe(403);
      }
    });
  });

  describe('auditService', () => {
    it('writes audit record and swallows insert errors gracefully', async () => {
      await recordAdminAuditLog({
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        action: 'UPDATE_SPACE',
        targetSpaceId: 'space-1',
        targetResource: 'couple_spaces:space-1',
        details: { field: 'start_date' },
      });
      expect(mockState.auditInserts).toHaveLength(1);
      expect(mockState.auditInserts[0]).toMatchObject({
        admin_user_id: 'admin-1',
        action: 'UPDATE_SPACE',
        target_space_id: 'space-1',
      });

      mockState.auditInsertError = { message: 'db down' };
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      await expect(
        recordAdminAuditLog({
          adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
          action: 'TEST_FAIL',
        }),
      ).resolves.toBeUndefined();
      warnSpy.mockRestore();
    });
  });

  describe('spaces routes', () => {
    it('lists spaces and fetches space detail or 404', async () => {
      const listCall = createMockCtx();
      await handleListSpaces(listCall.ctx);
      expect(listCall.getStatus()).toBe(200);
      expect(listCall.getBodyJson<{ ok: boolean; spaces: unknown[] }>().spaces).toHaveLength(1);

      const detailCall = createMockCtx({ params: { id: 'space-1' } });
      await handleGetSpaceDetail(detailCall.ctx);
      expect(detailCall.getBodyJson<{ space: { slug: string } }>().space.slug).toBe('gia-huy-thanh-yen');

      mockState.spaceDetail = null;
      const missingCall = createMockCtx({ params: { id: 'unknown' } });
      await expect(handleGetSpaceDetail(missingCall.ctx)).rejects.toMatchObject({ status: 404 });
    });

    it('updates space metadata and records audit log', async () => {
      const call = createMockCtx({
        params: { id: 'space-1' },
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { partner_a_name: 'Huy Mới', start_date: '2026-05-20' },
      });
      await handleUpdateSpace(call.ctx);
      expect(call.getStatus()).toBe(200);
      expect(mockState.spaceUpdates[0]).toMatchObject({
        partner_a_name: 'Huy Mới',
        start_date: '2026-05-20',
      });
      expect(mockState.auditInserts[0]).toMatchObject({
        action: 'UPDATE_SPACE',
        target_space_id: 'space-1',
      });
    });

    it('validates PIN format, hashes passcode, and resets space passcode', async () => {
      const badPinCall = createMockCtx({
        params: { id: 'space-1' },
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { newPasscode: 'abc' },
      });
      await expect(handleResetSpacePasscode(badPinCall.ctx)).rejects.toMatchObject({ status: 400 });

      const goodPinCall = createMockCtx({
        params: { id: 'space-1' },
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { newPasscode: '0122' },
      });
      await handleResetSpacePasscode(goodPinCall.ctx);
      expect(goodPinCall.getStatus()).toBe(200);
      expect(goodPinCall.getBodyJson()).toEqual({ ok: true, isDefaultPasscode: true });
      const expectedHash = createHash('sha256').update('0122').digest('hex');
      expect(mockState.secretUpdates[0]).toEqual({ passcode_hash: expectedHash });
      expect(mockState.auditInserts[0]).toMatchObject({
        action: 'RESET_PASSCODE',
        target_space_id: 'space-1',
      });
    });
  });

  describe('expenses routes', () => {
    it('computes monthly summary and exports CSV & JSON', async () => {
      const summaryCall = createMockCtx({
        query: new URLSearchParams({ spaceId: 'space-1', month: '2026-12' }),
      });
      await handleGetExpenseSummary(summaryCall.ctx);
      const summaryJson = summaryCall.getBodyJson<{
        ok: boolean;
        summary: { totalSpent: number };
        items: unknown[];
      }>();
      expect(summaryJson.ok).toBe(true);
      expect(summaryJson.summary.totalSpent).toBe(120000);
      expect(summaryJson.items).toHaveLength(1);

      const csvCall = createMockCtx({
        query: new URLSearchParams({ spaceId: 'space-1', month: '2026-12', format: 'csv' }),
      });
      await handleExportExpenses(csvCall.ctx);
      expect(csvCall.getHeaders()['content-type']).toContain('text/csv');
      expect(csvCall.getHeaders()['content-disposition']).toContain('expenses-gia-huy-thanh-yen-2026-12.csv');
      expect(csvCall.getBodyText()).toContain('"Bún bò, cà phê"');
      expect(csvCall.getBodyText()).toContain('"Quán ""Hương"""');
      expect(csvCall.getBodyText()).toContain('Gia Huy');

      const jsonCall = createMockCtx({
        query: new URLSearchParams({ spaceId: 'space-1', month: '2026-12', format: 'json' }),
      });
      await handleExportExpenses(jsonCall.ctx);
      expect(jsonCall.getHeaders()['content-type']).toContain('application/json');
      expect(jsonCall.getBodyJson<{ items: unknown[] }>().items).toHaveLength(1);
    });
  });

  describe('analytics & bulk-delete routes', () => {
    it('computes 6-month analytics, 30-day series, categories, and recent activity', async () => {
      const call = createMockCtx();
      await handleGetAnalytics(call.ctx);
      expect(call.getStatus()).toBe(200);
      const body = call.getBodyJson<{
        ok: boolean;
        analytics: {
          monthlySeries: unknown[];
          dailyActivity30d: unknown[];
          expenseCategories: Array<{ category: string; amount: number }>;
          recentActivity: unknown[];
        };
      }>();
      expect(body.ok).toBe(true);
      expect(body.analytics.monthlySeries).toHaveLength(6);
      expect(body.analytics.dailyActivity30d).toHaveLength(30);
      expect(body.analytics.expenseCategories[0]).toEqual({ category: 'food', amount: 120000 });
      expect(body.analytics.recentActivity).toHaveLength(1);
    });

    it('validates bulk-delete ids, enforces super_admin, deletes media, and logs audit', async () => {
      const emptyCall = createMockCtx({
        params: { resource: 'album_media' },
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { ids: [] },
      });
      await expect(handleBulkDeleteContent(emptyCall.ctx)).rejects.toMatchObject({ status: 400 });

      const bulkCall = createMockCtx({
        params: { resource: 'album_media' },
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { ids: ['m-1', 'm-2'] },
      });
      await handleBulkDeleteContent(bulkCall.ctx);
      expect(bulkCall.getStatus()).toBe(200);
      expect(bulkCall.getBodyJson()).toEqual({
        ok: true,
        deletedCount: 2,
        deletedIds: ['m-1', 'm-2'],
      });
      expect(mockState.auditInserts[0]).toMatchObject({
        action: 'BULK_DELETE_MEDIA',
        target_resource: 'album_media:bulk(2)',
      });
    });

    it('runs AI Copilot query with context snapshot and logs AI_COPILOT_QUERY', async () => {
      const spy = vi.spyOn(geminiAdmin, 'callGeminiAdmin').mockResolvedValueOnce({
        text: JSON.stringify({
          answer: 'Hệ thống đang có 1 không gian hoạt động ổn định.',
          suggestedActions: [{ label: 'Xem Tổng quan', section: 'overview' }],
        }),
        model: 'gemini-2.5-flash',
      });

      const call = createMockCtx({
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { question: 'Tóm tắt hệ thống', activeSection: 'overview' },
      });
      await handleAiCopilot(call.ctx);
      expect(call.getStatus()).toBe(200);
      expect(call.getBodyJson()).toMatchObject({
        ok: true,
        answer: 'Hệ thống đang có 1 không gian hoạt động ổn định.',
        model: 'gemini-2.5-flash',
      });
      expect(mockState.auditInserts[0]).toMatchObject({
        action: 'AI_COPILOT_QUERY',
      });
      spy.mockRestore();
    });

    it('runs AI insights and AI expense advice routes and logs audit', async () => {
      const spy = vi
        .spyOn(geminiAdmin, 'callGeminiAdmin')
        .mockResolvedValueOnce({
          text: JSON.stringify({
            summary: 'Hoạt động tăng trưởng ổn định.',
            highlights: ['Tin nhắn tăng 20%'],
            anomalies: [],
            recommendations: ['Bật thêm nhắc nhở tối'],
          }),
          model: 'gemini-2.5-flash',
        })
        .mockResolvedValueOnce({
          text: JSON.stringify({
            budgetAnalysis: 'Chi tiêu ăn uống hợp lý.',
            savingTips: ['Nấu ăn cuối tuần'],
            monthlyRecapDraft: 'Tháng 12 thật ấm áp bên nhau!',
          }),
          model: 'gemini-2.5-flash',
        });

      const insightsCall = createMockCtx({
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { monthlySeries: [{ monthKey: '2026-12', messages: 10 }] },
      });
      await handleAiInsights(insightsCall.ctx);
      expect(insightsCall.getStatus()).toBe(200);
      expect(insightsCall.getBodyJson<{ insights: { summary: string } }>().insights.summary).toBe(
        'Hoạt động tăng trưởng ổn định.',
      );

      const adviceCall = createMockCtx({
        adminUser: { userId: 'admin-1', email: 'admin@love.vn', role: 'super_admin' },
        body: { spaceId: 'space-1', month: '2026-12' },
      });
      await handleAiExpenseAdvice(adviceCall.ctx);
      expect(adviceCall.getStatus()).toBe(200);
      expect(
        adviceCall.getBodyJson<{ advice: { monthlyRecapDraft: string } }>().advice
          .monthlyRecapDraft,
      ).toContain('Tháng 12');

      expect(mockState.auditInserts.map((a) => a.action)).toEqual([
        'AI_INSIGHTS',
        'AI_EXPENSE_ADVICE',
      ]);
      spy.mockRestore();
    });
  });
});
