import { describe, expect, it } from 'vitest';
import {
  computeOverloadedWeeks,
  computeWeeklyWorkloads,
  DEFAULT_WEEKLY_OVERLOAD_HOURS,
} from '../services/scheduleAnalyticsService';
import { generateYear2027Schedule } from '../services/scheduleGenerator';
import { createDefaultScheduleState } from '../services/scheduleStorage';

describe('scheduleAnalyticsService', () => {
  it('computes weekly workloads and detects no overloaded weeks on default 2027 schedule', () => {
    const state = createDefaultScheduleState();
    const days = generateYear2027Schedule(state.anchor, state.overridesByDate);

    const weeks = computeWeeklyWorkloads(days);
    expect(weeks.length).toBeGreaterThan(50);

    const overloaded = computeOverloadedWeeks(days, DEFAULT_WEEKLY_OVERLOAD_HOURS);
    expect(overloaded).toHaveLength(0);
  });

  it('flags weeks exceeding the weekly hour threshold when overtime is added', () => {
    const state = createDefaultScheduleState();
    // Week of 2027-01-04..2027-01-10 normally has 6 + 6 + 6 + 10 = 28h;
    // adding 20h of overtime pushes it to 48h (> 44h).
    const days = generateYear2027Schedule(state.anchor, {
      '2027-01-04': {
        date: '2027-01-04',
        status: 'overtime',
        startTime: '07:00',
        endTime: '17:00',
        hours: 10,
        updatedAt: '2026-12-26T00:00:00Z',
      },
      '2027-01-05': {
        date: '2027-01-05',
        status: 'overtime',
        startTime: '07:00',
        endTime: '17:00',
        hours: 10,
        updatedAt: '2026-12-26T00:00:00Z',
      },
    });

    const overloaded = computeOverloadedWeeks(days, 44);
    expect(overloaded).toHaveLength(1);
    expect(overloaded[0].totalHours).toBe(48);
    expect(overloaded[0].isOverloaded).toBe(true);
  });
});
