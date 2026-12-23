import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const authMock = vi.hoisted(() => ({
  session: null as { access_token: string; user: { id: string; email: string } } | null,
  adminRow: {
    user_id: 'admin-1',
    email: 'admin@love.vn',
    role: 'super_admin',
    is_active: true,
  },
  listeners: new Set<(event: string, session: unknown) => void>(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      getSession: vi.fn(async () => ({ data: { session: authMock.session }, error: null })),
      onAuthStateChange: vi.fn((cb: (event: string, session: unknown) => void) => {
        authMock.listeners.add(cb);
        return {
          data: {
            subscription: {
              unsubscribe: () => authMock.listeners.delete(cb),
            },
          },
        };
      }),
      signInWithPassword: vi.fn(async ({ email }: { email: string; password: string }) => {
        authMock.session = {
          access_token: 'mock-admin-jwt',
          user: { id: 'admin-1', email },
        };
        authMock.listeners.forEach((cb) => cb('SIGNED_IN', authMock.session));
        return { data: { session: authMock.session }, error: null };
      }),
      signOut: vi.fn(async () => {
        authMock.session = null;
        authMock.listeners.forEach((cb) => cb('SIGNED_OUT', null));
        return { error: null };
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: authMock.adminRow, error: null }),
        }),
      }),
    }),
  }),
}));

import AdminApp from '../AdminApp';

describe('AdminApp Integration Flow', () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchCalls: Array<{ url: string; method: string; body?: string }> = [];

  beforeEach(() => {
    authMock.session = null;
    authMock.listeners.clear();
    fetchCalls.length = 0;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    // Mock URL.createObjectURL & revokeObjectURL for CSV download test
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-csv');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-csv');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = (init?.method || 'GET').toUpperCase();
        const body = typeof init?.body === 'string' ? init.body : undefined;
        fetchCalls.push({ url, method, body });

        if (url.endsWith('/api/admin/overview')) {
          return new Response(
            JSON.stringify({
              ok: true,
              overview: {
                spacesCount: 3,
                memoriesCount: 42,
                albumMediaCount: 18,
                chatMessagesCount: 150,
                pushSubscriptionsCount: 2,
                remindersCount: 5,
                totalExpensesCount: 12,
                totalExpensesAmount: 2450000,
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/analytics')) {
          return new Response(
            JSON.stringify({
              ok: true,
              analytics: {
                monthlySeries: [
                  {
                    monthKey: '2026-11',
                    label: '11/26',
                    messages: 30,
                    memories: 5,
                    mediaCount: 4,
                    mediaBytes: 204800,
                    expensesAmount: 800000,
                  },
                  {
                    monthKey: '2026-12',
                    label: '12/26',
                    messages: 45,
                    memories: 8,
                    mediaCount: 6,
                    mediaBytes: 307200,
                    expensesAmount: 1200000,
                  },
                ],
                dailyActivity30d: [],
                expenseCategories: [
                  { category: 'food', amount: 1500000 },
                  { category: 'date', amount: 500000 },
                ],
                recentActivity: [
                  {
                    id: 'act-1',
                    admin_email: 'admin@love.vn',
                    action: 'UPDATE_SPACE',
                    target_resource: 'couple_spaces:space-1',
                    created_at: '2026-12-20T09:00:00Z',
                  },
                ],
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/health')) {
          return new Response(
            JSON.stringify({
              ok: true,
              health: {
                backendOk: true,
                checkedAt: '2026-12-20T09:00:00Z',
                postgresOk: true,
                cloudinary: {
                  configured: true,
                  usedBytes: 512000,
                  limitBytes: 104857600,
                  resourceCount: 18,
                },
                secretsConfigured: {
                  supabaseServiceRole: true,
                  cloudinary: true,
                  vapidConfiguredInSpaces: true,
                  cronConfiguredInSpaces: true,
                },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/spaces')) {
          return new Response(
            JSON.stringify({
              ok: true,
              spaces: [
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
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/spaces/space-1')) {
          return new Response(
            JSON.stringify({
              ok: true,
              space: {
                id: 'space-1',
                slug: 'gia-huy-thanh-yen',
                partner_a_name: 'Gia Huy',
                partner_b_name: 'Thanh Yên',
                start_date: '2026-05-18',
                is_default_passcode: false,
                updated_at: '2026-12-20T00:00:00Z',
                theme_config: { accent: 'rose' },
                music_config: { autoplay: false },
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/spaces/space-1/reset-passcode') && method === 'POST') {
          return new Response(JSON.stringify({ ok: true, isDefaultPasscode: false }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        if (url.includes('/api/admin/expenses/summary')) {
          return new Response(
            JSON.stringify({
              ok: true,
              space: {
                id: 'space-1',
                slug: 'gia-huy-thanh-yen',
                partnerAName: 'Gia Huy',
                partnerBName: 'Thanh Yên',
              },
              summary: {
                monthKey: '2026-12',
                totalSpent: 500000,
                unsettledTotal: 500000,
                count: 1,
                unsettledCount: 1,
                paidByPersona: { gia_huy: 500000, thanh_yen: 0 },
                owedByPersona: { gia_huy: 250000, thanh_yen: 250000 },
                netOwedAmount: 250000,
                debtor: 'thanh_yen',
                creditor: 'gia_huy',
                byCategory: { food: 500000, date: 0, travel: 0, home: 0, gift: 0, other: 0 },
              },
              items: [
                {
                  id: 'exp-1',
                  date: '2026-12-10',
                  title: 'Lẩu bò',
                  amount: 500000,
                  category: 'food',
                  paidBy: 'gia_huy',
                  splitMode: 'equal',
                  settled: false,
                  createdAt: '2026-12-10T10:00:00Z',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.includes('/api/admin/expenses/export')) {
          return new Response('\uFEFFid,title\nexp-1,Lẩu bò', {
            status: 200,
            headers: { 'Content-Type': 'text/csv; charset=utf-8' },
          });
        }

        if (url.includes('/api/admin/audit-logs')) {
          return new Response(
            JSON.stringify({
              ok: true,
              page: 1,
              limit: 20,
              total: 1,
              logs: [
                {
                  id: 'log-1',
                  admin_user_id: 'admin-1',
                  admin_email: 'admin@love.vn',
                  action: 'RESET_PASSCODE',
                  target_space_id: 'space-1',
                  target_resource: 'space_secrets:space-1',
                  details: { isDefaultPasscode: false },
                  created_at: '2026-12-20T09:05:00Z',
                },
              ],
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        if (url.endsWith('/api/admin/ai/copilot') && method === 'POST') {
          return new Response(
            JSON.stringify({
              ok: true,
              answer: 'Hệ thống đang hoạt động tốt với 3 không gian.',
              suggestedActions: [{ label: 'Mở Tổng quan', section: 'overview' }],
              model: 'gemini-2.5-flash',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }

        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }),
    );
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('logs in, renders Dashboard KPI, resets PIN in Spaces, exports CSV, and views Audit Logs', async () => {
    await act(async () => {
      root.render(<AdminApp />);
    });

    // 1. Login flow
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Yêu Mỗi Ngày · Admin');
    });

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    )!.set!;

    await act(async () => {
      nativeInputValueSetter.call(emailInput, 'admin@love.vn');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      nativeInputValueSetter.call(passInput, 'secret123');
      passInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      submitBtn.click();
    });

    // 2. Dashboard KPI & Analytics
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Tổng quan hệ thống');
      expect(container.textContent).toContain('42');
      expect(container.textContent).toContain('Postgres');
      expect(container.textContent).toContain('Hoạt động & Chi tiêu 6 tháng');
      expect(container.textContent).toContain('Hoạt động Admin gần nhất');
    });

    // 3. Navigate to Spaces & Reset PIN
    const spacesNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Không gian cặp đôi'),
    );
    expect(spacesNavBtn).toBeTruthy();
    await act(async () => {
      spacesNavBtn!.click();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Đặt lại mã PIN mở khóa');
    });

    const pinInput = container.querySelector(
      'input[aria-label="Mã PIN mới"]',
    ) as HTMLInputElement;
    expect(pinInput).toBeTruthy();
    await act(async () => {
      nativeInputValueSetter.call(pinInput, '5678');
      pinInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const resetPinBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset mã PIN'),
    );
    expect(resetPinBtn).toBeTruthy();
    await act(async () => {
      resetPinBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        fetchCalls.some(
          (c) =>
            c.url.endsWith('/api/admin/spaces/space-1/reset-passcode') &&
            c.method === 'POST' &&
            c.body?.includes('5678'),
        ),
      ).toBe(true);
    });

    // 4. Navigate to Expenses & Export CSV
    const expensesNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Chi tiêu & Recap'),
    );
    expect(expensesNavBtn).toBeTruthy();
    await act(async () => {
      expensesNavBtn!.click();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('Lẩu bò');
    });

    const csvBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Xuất CSV'),
    );
    expect(csvBtn).toBeTruthy();
    await act(async () => {
      csvBtn!.click();
    });

    await vi.waitFor(() => {
      expect(
        fetchCalls.some((c) => c.url.includes('/api/admin/expenses/export') && c.url.includes('format=csv')),
      ).toBe(true);
    });

    // 5. Navigate to Audit Logs
    const auditNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhật ký Audit'),
    );
    expect(auditNavBtn).toBeTruthy();
    await act(async () => {
      auditNavBtn!.click();
    });

    await vi.waitFor(() => {
      expect(container.textContent).toContain('RESET_PASSCODE');
      expect(container.textContent).toContain('admin@love.vn');
    });

    // 6. Open Audit Log Slide-over JSON Inspector
    const auditRow = Array.from(container.querySelectorAll('tbody tr')).find((tr) =>
      tr.textContent?.includes('RESET_PASSCODE'),
    ) as HTMLTableRowElement | undefined;
    expect(auditRow).toBeTruthy();
    await act(async () => {
      auditRow!.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Chi tiết JSON (details)');
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await vi.waitFor(() => {
      expect(container.textContent).not.toContain('Chi tiết JSON (details)');
    });

    // 7. Toggle Dark/Light CRM theme & open Command Palette via Ctrl+K
    const themeBtn = container.querySelector(
      'button[aria-label="Chuyển giao diện Sáng/Tối"]',
    ) as HTMLButtonElement;
    expect(themeBtn).toBeTruthy();
    await act(async () => {
      themeBtn.click();
    });
    expect(container.querySelector('.admin-theme-light')).toBeTruthy();

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    });
    await vi.waitFor(() => {
      expect(container.querySelector('div[aria-label="Bảng lệnh nhanh Admin"]')).toBeTruthy();
    });
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await vi.waitFor(() => {
      expect(container.querySelector('div[aria-label="Bảng lệnh nhanh Admin"]')).toBeNull();
    });

    // 8. Open Gemini AI Copilot via Ctrl+J and send a question
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', ctrlKey: true }));
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Gemini AI Copilot');
    });
    const copilotInput = container.querySelector(
      'input[aria-label="Câu hỏi cho AI Copilot"]',
    ) as HTMLInputElement;
    expect(copilotInput).toBeTruthy();
    await act(async () => {
      nativeInputValueSetter.call(copilotInput, 'Tóm tắt hệ thống');
      copilotInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const sendAiBtn = container.querySelector(
      'button[aria-label="Gửi câu hỏi AI"]',
    ) as HTMLButtonElement;
    await act(async () => {
      sendAiBtn.click();
    });
    await vi.waitFor(() => {
      expect(container.textContent).toContain('Hệ thống đang hoạt động tốt với 3 không gian.');
    });
  });
});
