import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildScheduleEmailPayload,
  DEFAULT_SCHEDULE_EMAIL_RECIPIENTS,
  parseScheduleRecipients,
  sendScheduleReportEmail,
} from '../services/scheduleEmailService';
import { generateYear2027Schedule } from '../services/scheduleGenerator';
import { createDefaultScheduleState } from '../services/scheduleStorage';

describe('scheduleEmailService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses and deduplicates recipient emails with couple defaults', () => {
    expect(parseScheduleRecipients(undefined)).toEqual([
      'tpgiahuy5@gmail.com',
      'tranthithanhyen2208@gmail.com',
    ]);

    expect(
      parseScheduleRecipients(
        'TPGiaHuy5@gmail.com, invalid-email; tranthithanhyen2208@gmail.com, tpgiahuy5@gmail.com',
      ),
    ).toEqual(['tpgiahuy5@gmail.com', 'tranthithanhyen2208@gmail.com']);
  });

  it('builds yearly and monthly HTML + text email payloads', () => {
    const state = createDefaultScheduleState();
    const days = generateYear2027Schedule(state.anchor, state.overridesByDate);

    const yearPayload = buildScheduleEmailPayload(days);
    expect(yearPayload.subject).toContain('Cả năm 2027');
    expect(yearPayload.htmlContent).toContain('<table');
    expect(yearPayload.textContent).toContain('Tháng 1/2027:');

    const janPayload = buildScheduleEmailPayload(days, 1);
    expect(janPayload.subject).toContain('Tháng 1/2027');
    expect(janPayload.htmlContent).toContain('THÁNG 1 / 2027');
    expect(janPayload.textContent).toContain('Số ca:');
  });

  it('posts schedule report to send-email Edge Function for both couple emails', async () => {
    const state = createDefaultScheduleState();
    const days = generateYear2027Schedule(state.anchor, state.overridesByDate);

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, sentCount: 2, provider: 'webhook' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await sendScheduleReportEmail({ days, monthFilter: 1 });

    expect(result).toEqual({
      ok: true,
      sentCount: 2,
      recipients: [...DEFAULT_SCHEDULE_EMAIL_RECIPIENTS],
      provider: 'webhook',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/functions/v1/send-email');
    const body = JSON.parse(String(init.body)) as {
      scheduleKey: string;
      eventType: string;
      recipients: Array<{ email: string }>;
      subject: string;
    };
    expect(body.scheduleKey).toBe('default-2027');
    expect(body.eventType).toBe('schedule_report');
    expect(body.recipients.map((r) => r.email)).toEqual([
      'tpgiahuy5@gmail.com',
      'tranthithanhyen2208@gmail.com',
    ]);
    expect(body.subject).toContain('Tháng 1/2027');
  });
});
