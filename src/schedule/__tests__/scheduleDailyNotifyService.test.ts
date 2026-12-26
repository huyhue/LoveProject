import { afterEach, describe, expect, it, vi } from 'vitest';
import { triggerDailyScheduleNotify } from '../services/scheduleDailyNotifyService';

describe('scheduleDailyNotifyService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls daily-schedule-notify Edge Function and returns Telegram + Email counts', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        date: '2027-01-01',
        summary: 'Spa ONDA · Ca Vàng (17:30–23:30 · 6h)',
        telegramSent: 1,
        emailSent: 2,
        pushSent: 1,
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await triggerDailyScheduleNotify('2027-01-01');
    expect(res).toEqual({
      ok: true,
      date: '2027-01-01',
      summary: 'Spa ONDA · Ca Vàng (17:30–23:30 · 6h)',
      telegramSent: 1,
      emailSent: 2,
      pushSent: 1,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/functions/v1/daily-schedule-notify');
    expect(JSON.parse(String(init.body))).toEqual({
      scheduleKey: 'default-2027',
      targetDate: '2027-01-01',
    });
  });
});
