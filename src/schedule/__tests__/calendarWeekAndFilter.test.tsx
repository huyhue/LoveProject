import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CalendarPage, matchesCalendarFilter } from '../pages/CalendarPage';
import { generateYear2027Schedule } from '../services/scheduleGenerator';
import { createDefaultScheduleState } from '../services/scheduleStorage';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('CalendarPage Week View & Quick Filters', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('filters days by ONDA, ROHA, pay multiplier, and noted overrides', () => {
    const state = createDefaultScheduleState();
    const janDays = generateYear2027Schedule(state.anchor, {
      '2027-01-01': {
        date: '2027-01-01',
        payMultiplier: 2,
        note: 'Tết Dương lịch',
        updatedAt: '2026-12-26T00:00:00Z',
      },
    }).filter((d) => d.month === 1);

    const ondaWorking = janDays.filter((d) => matchesCalendarFilter(d, 'onda'));
    const rohaWorking = janDays.filter((d) => matchesCalendarFilter(d, 'roha'));
    const multiplied = janDays.filter((d) => matchesCalendarFilter(d, 'multiplier'));
    const noted = janDays.filter((d) => matchesCalendarFilter(d, 'noted'));

    expect(ondaWorking.every((d) => d.spa === 'ONDA' && d.hours > 0)).toBe(true);
    expect(rohaWorking.every((d) => d.spa === 'ROHA' && d.hours > 0)).toBe(true);
    expect(multiplied).toHaveLength(1);
    expect(multiplied[0].date).toBe('2027-01-01');
    expect(noted.some((d) => d.date === '2027-01-01')).toBe(true);
  });

  it('switches between Month Grid and Week View and applies quick filter counts', async () => {
    const state = createDefaultScheduleState();
    const janDays = generateYear2027Schedule(state.anchor, {
      '2027-01-01': {
        date: '2027-01-01',
        payMultiplier: 2,
        note: 'Tết Dương lịch',
        updatedAt: '2026-12-26T00:00:00Z',
      },
    }).filter((d) => d.month === 1);

    await act(async () => {
      root.render(<CalendarPage month={1} monthDays={janDays} onSelectDay={() => {}} />);
    });

    const weekBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Xem tuần'),
    ) as HTMLButtonElement;
    expect(weekBtn).toBeTruthy();

    await act(async () => {
      weekBtn.click();
    });

    expect(container.querySelector('[data-testid="schedule-week-view"]')).toBeTruthy();
    expect(container.textContent).toContain('Tuần 1/');

    const multFilterBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Nhân lương',
    ) as HTMLButtonElement;
    await act(async () => {
      multFilterBtn.click();
    });

    expect(container.textContent).toContain('(1 ngày)');
    expect(container.textContent).toContain('Tết Dương lịch');
  });
});
