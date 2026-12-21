import { CoupleExpenseEntry } from '../../types/app';
import { ExpenseMonthlySummary } from '../../services/expenseService';

const API_BASE = (import.meta.env.VITE_ADMIN_API_URL || '').replace(/\/$/, '');

export interface AdminOverviewStats {
  spacesCount: number;
  memoriesCount: number;
  albumMediaCount: number;
  chatMessagesCount: number;
  pushSubscriptionsCount: number;
  remindersCount: number;
  totalExpensesCount: number;
  totalExpensesAmount: number;
}

export interface AdminHealthResponse {
  backendOk: boolean;
  checkedAt: string;
  postgresOk: boolean;
  postgresError?: string;
  cloudinary: {
    configured: boolean;
    usedBytes: number;
    limitBytes: number;
    resourceCount: number;
    error?: string;
  };
  secretsConfigured: {
    supabaseServiceRole: boolean;
    cloudinary: boolean;
    vapidConfiguredInSpaces: boolean;
    cronConfiguredInSpaces: boolean;
  };
}

export interface AdminSpaceSummary {
  id: string;
  slug: string;
  partner_a_name: string;
  partner_b_name: string;
  start_date: string;
  is_default_passcode: boolean;
  updated_at: string;
}

export interface AdminSpaceDetail extends AdminSpaceSummary {
  theme_config: Record<string, unknown>;
  music_config: Record<string, unknown>;
}

export type AdminContentResource =
  | 'memories'
  | 'memory_pins'
  | 'album_media'
  | 'love_chat_messages'
  | 'love_reminders'
  | 'love_wheel_options'
  | 'love_jar_slips';

export interface AdminAuditLogRow {
  id: string;
  admin_user_id: string;
  admin_email: string;
  action: string;
  target_space_id: string | null;
  target_resource: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminMonthlyPoint {
  monthKey: string;
  label: string;
  messages: number;
  memories: number;
  mediaCount: number;
  mediaBytes: number;
  expensesAmount: number;
}

export interface AdminDailyActivityPoint {
  date: string;
  messages: number;
  memories: number;
}

export interface AdminAnalyticsResponse {
  monthlySeries: AdminMonthlyPoint[];
  dailyActivity30d: AdminDailyActivityPoint[];
  expenseCategories: Array<{ category: string; amount: number }>;
  recentActivity: Array<{
    id: string;
    admin_email: string;
    action: string;
    target_resource: string | null;
    created_at: string;
  }>;
}

async function requestJson<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init.headers ?? {}),
    },
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Admin API lỗi (${response.status})`);
  }
  return data;
}

export function createAdminApiClient(accessToken: string) {
  return {
    getHealth: () => requestJson<{ ok: boolean; health: AdminHealthResponse }>(accessToken, '/api/admin/health'),
    getOverview: () =>
      requestJson<{ ok: boolean; overview: AdminOverviewStats }>(accessToken, '/api/admin/overview'),
    getAnalytics: () =>
      requestJson<{ ok: boolean; analytics: AdminAnalyticsResponse }>(
        accessToken,
        '/api/admin/analytics',
      ),
    listSpaces: () =>
      requestJson<{ ok: boolean; spaces: AdminSpaceSummary[] }>(accessToken, '/api/admin/spaces'),
    getSpaceDetail: (spaceId: string) =>
      requestJson<{ ok: boolean; space: AdminSpaceDetail }>(accessToken, `/api/admin/spaces/${spaceId}`),
    updateSpace: (
      spaceId: string,
      patch: {
        partner_a_name?: string;
        partner_b_name?: string;
        start_date?: string;
        theme_config?: Record<string, unknown>;
        music_config?: Record<string, unknown>;
      },
    ) =>
      requestJson<{ ok: boolean; space: AdminSpaceSummary }>(
        accessToken,
        `/api/admin/spaces/${spaceId}`,
        { method: 'PATCH', body: JSON.stringify(patch) },
      ),
    resetSpacePasscode: (spaceId: string, newPasscode: string, markAsDefault = false) =>
      requestJson<{ ok: boolean; isDefaultPasscode: boolean }>(
        accessToken,
        `/api/admin/spaces/${spaceId}/reset-passcode`,
        { method: 'POST', body: JSON.stringify({ newPasscode, markAsDefault }) },
      ),
    listContent: (
      resource: AdminContentResource,
      params: { spaceId?: string; page?: number; limit?: number } = {},
    ) => {
      const qs = new URLSearchParams();
      if (params.spaceId) qs.set('spaceId', params.spaceId);
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return requestJson<{
        ok: boolean;
        resource: AdminContentResource;
        page: number;
        limit: number;
        total: number;
        items: Array<Record<string, unknown>>;
      }>(accessToken, `/api/admin/content/${resource}${suffix}`);
    },
    deleteContentItem: (resource: AdminContentResource, id: string) =>
      requestJson<{ ok: boolean; deletedId: string }>(
        accessToken,
        `/api/admin/content/${resource}/${id}`,
        { method: 'DELETE' },
      ),
    bulkDeleteContentItems: (resource: AdminContentResource, ids: string[]) =>
      requestJson<{ ok: boolean; deletedCount: number; deletedIds: string[] }>(
        accessToken,
        `/api/admin/content/${resource}/bulk-delete`,
        { method: 'POST', body: JSON.stringify({ ids }) },
      ),
    getExpenseSummary: (spaceId: string, month?: string) => {
      const qs = new URLSearchParams({ spaceId });
      if (month) qs.set('month', month);
      return requestJson<{
        ok: boolean;
        space: { id: string; slug: string; partnerAName: string; partnerBName: string };
        summary: ExpenseMonthlySummary;
        items: CoupleExpenseEntry[];
      }>(accessToken, `/api/admin/expenses/summary?${qs.toString()}`);
    },
    downloadExpensesExport: async (
      spaceId: string,
      month: string,
      format: 'csv' | 'json' = 'csv',
    ): Promise<Blob> => {
      const qs = new URLSearchParams({ spaceId, format });
      if (month) qs.set('month', month);
      const response = await fetch(`${API_BASE}/api/admin/expenses/export?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        const err = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `Không thể xuất dữ liệu (${response.status})`);
      }
      return await response.blob();
    },
    testNotification: (spaceId: string, channel: 'email' | 'telegram' | 'push') =>
      requestJson<{ ok: boolean; channel: string; result: unknown }>(
        accessToken,
        '/api/admin/notify/test',
        { method: 'POST', body: JSON.stringify({ spaceId, channel }) },
      ),
    triggerCron: () =>
      requestJson<{ ok: boolean; result: unknown }>(accessToken, '/api/admin/cron/run', {
        method: 'POST',
      }),
    listAuditLogs: (params: { page?: number; limit?: number; action?: string } = {}) => {
      const qs = new URLSearchParams();
      if (params.page) qs.set('page', String(params.page));
      if (params.limit) qs.set('limit', String(params.limit));
      if (params.action) qs.set('action', params.action);
      const suffix = qs.toString() ? `?${qs.toString()}` : '';
      return requestJson<{
        ok: boolean;
        page: number;
        limit: number;
        total: number;
        logs: AdminAuditLogRow[];
      }>(accessToken, `/api/admin/audit-logs${suffix}`);
    },
  };
}
