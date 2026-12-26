import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  askScheduleGemini,
  buildDayOverrideFromAiAction,
  buildScheduleAiContext,
  parseScheduleAiResponse,
} from '../services/scheduleAiService';
import { generateYear2027Schedule } from '../services/scheduleGenerator';
import { createDefaultScheduleState } from '../services/scheduleStorage';

describe('scheduleAiService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds schedule context containing monthly stats, active month shifts, and debt summary', () => {
    const state = createDefaultScheduleState();
    const allDays = generateYear2027Schedule(state.anchor, state.overridesByDate);

    const context = buildScheduleAiContext({
      allDays,
      selectedMonth: 1,
      anchor: state.anchor,
      debts: [
        {
          id: 'd1',
          date: '2027-01-08',
          colleagueName: 'Chị Lan',
          direction: 'owed_to_me',
          hours: 6,
          ratePerHour: 40000,
          note: 'Làm giúp ca tối',
          settled: false,
        },
      ],
    });

    expect(context).toContain('TỔNG QUAN CẢ NĂM 2027');
    expect(context).toContain('Tháng 1/2027');
    expect(context).toContain('CHI TIẾT THÁNG ĐANG XEM (Tháng 1/2027)');
    expect(context).toContain('Chị Lan');
    expect(context).toContain('240.000đ');
  });

  it('parses Gemini JSON action and builds DayShiftOverride', () => {
    const parsed = parseScheduleAiResponse(
      JSON.stringify({
        reply: 'Đã đổi ngày 15/1 sang ROHA và bật nhân lương x1.5.',
        action: {
          type: 'update_day',
          date: '2027-01-15',
          spa: 'ROHA',
          payMultiplier: 1.5,
          colleagueName: 'Chị Lan',
          debtDirection: 'owed_to_me',
          debtHours: 6,
          note: 'Làm giúp chị Lan',
        },
      }),
    );

    expect(parsed.reply).toContain('ROHA');
    expect(parsed.action.type).toBe('update_day');

    const built = buildDayOverrideFromAiAction(parsed.action);
    expect(built).not.toBeNull();
    expect(built?.date).toBe('2027-01-15');
    expect(built?.override).toMatchObject({
      date: '2027-01-15',
      spa: 'ROHA',
      payMultiplier: 1.5,
      colleagueName: 'Chị Lan',
      note: 'Làm giúp chị Lan',
    });
  });

  it('sends question and schedule context to gemini-chat Edge Function', async () => {
    const state = createDefaultScheduleState();
    const allDays = generateYear2027Schedule(state.anchor, state.overridesByDate);

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        reply: JSON.stringify({
          reply: 'Tháng 1/2027 bạn làm tổng cộng 146 giờ.',
          action: { type: 'none' },
        }),
        model: 'gemini-2.5-flash',
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await askScheduleGemini({
      question: 'Tháng 1 tôi làm mấy giờ?',
      history: [],
      context: {
        allDays,
        selectedMonth: 1,
        anchor: state.anchor,
        debts: state.debts,
      },
    });

    expect(res).toEqual({
      reply: 'Tháng 1/2027 bạn làm tổng cộng 146 giờ.',
      action: { type: 'none' },
      model: 'gemini-2.5-flash',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/functions/v1/gemini-chat');
    const body = JSON.parse(String(init.body)) as {
      scheduleKey: string;
      prompt: string;
      responseMimeType: string;
      systemInstructionOverride: string;
    };
    expect(body.scheduleKey).toBe('default-2027');
    expect(body.prompt).toBe('Tháng 1 tôi làm mấy giờ?');
    expect(body.responseMimeType).toBe('application/json');
    expect(body.systemInstructionOverride).toContain('TỔNG QUAN CẢ NĂM 2027');
  });
});
