import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const syncMock = vi.hoisted(() => ({
  online: true,
  pushedCount: 0,
}));

vi.mock('../services/scheduleSyncService', () => ({
  isOnlineNow: () => syncMock.online,
  pullScheduleFromCloud: vi.fn(async () => ({ state: null, updatedAt: null })),
  pushScheduleToCloud: vi.fn(async () => {
    syncMock.pushedCount += 1;
    return { ok: true, updatedAt: new Date().toISOString() };
  }),
}));

import { SCHEDULE_STORAGE_KEY } from '../services/scheduleStorage';
import WorkScheduleApp from '../WorkScheduleApp';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('WorkScheduleApp UI Integration Flow', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    syncMock.online = true;
    syncMock.pushedCount = 0;
    localStorage.removeItem(SCHEDULE_STORAGE_KEY);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    localStorage.removeItem(SCHEDULE_STORAGE_KEY);
  });

  it('renders 2027 calendar, edits day note & multiplier, shows monthly stats, and tracks 40k/h debts', async () => {
    await act(async () => {
      root.render(<WorkScheduleApp />);
    });

    expect(container.textContent).toContain('Lịch làm việc 2027');
    expect(container.textContent).toContain('ONDA');
    expect(container.textContent).toContain('ROHA');

    // Click day 1 in January 2027
    const day1Btn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('17:30–23:30') && b.textContent?.startsWith('1'),
    ) as HTMLButtonElement;
    expect(day1Btn).toBeTruthy();

    await act(async () => {
      day1Btn.click();
    });

    expect(container.textContent).toContain('Chi tiết ngày 2027-01-01');

    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value',
    )!.set!;
    const nativeTextAreaSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    )!.set!;

    const multBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'x2',
    ) as HTMLButtonElement;
    const noteBox = container.querySelector(
      'textarea[aria-label="Ghi chú ca làm"]',
    ) as HTMLTextAreaElement;
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;

    await act(async () => {
      multBtn.click();
      nativeTextAreaSetter.call(noteBox, 'Nhân lương Tết x2');
      noteBox.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      saveBtn.click();
    });

    expect(container.textContent).toContain('Nhân lương Tết x2');
    expect(localStorage.getItem(SCHEDULE_STORAGE_KEY)).toContain('Nhân lương Tết x2');

    // Switch to Monthly Summary
    const summaryNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Thống kê giờ làm'),
    ) as HTMLButtonElement;
    await act(async () => {
      summaryNavBtn.click();
    });
    expect(container.textContent).toContain('Tổng hợp Giờ làm 12 Tháng · 2027');
    expect(container.textContent).toContain('Tháng 12 / 2027');

    // Switch to Colleague Debt Page
    const debtNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Sổ nợ đồng nghiệp'),
    ) as HTMLButtonElement;
    await act(async () => {
      debtNavBtn.click();
    });
    expect(container.textContent).toContain('40.000đ/giờ');

    const nameInput = container.querySelector(
      'input[aria-label="Tên đồng nghiệp"]',
    ) as HTMLInputElement;
    const hoursInput = container.querySelector(
      'input[aria-label="Số giờ nợ"]',
    ) as HTMLInputElement;

    await act(async () => {
      nativeSetter.call(nameInput, 'Chị Lan');
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
      nativeSetter.call(hoursInput, '5');
      hoursInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const addDebtBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Thêm (200.000đ)'),
    ) as HTMLButtonElement;
    expect(addDebtBtn).toBeTruthy();

    await act(async () => {
      addDebtBtn.click();
    });

    expect(container.textContent).toContain('Chị Lan');
    expect(container.textContent).toContain('200.000đ');

    // Switch back to Calendar and test Ca gãy preset on day 5
    const calendarNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lịch làm việc'),
    ) as HTMLButtonElement;
    await act(async () => {
      calendarNavBtn.click();
    });

    const day5Btn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.startsWith('5') && b.textContent?.includes('Nghỉ'),
    ) as HTMLButtonElement;
    expect(day5Btn).toBeTruthy();
    await act(async () => {
      day5Btn.click();
    });

    const splitPresetBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ca gãy Sáng+Tối (10h)'),
    ) as HTMLButtonElement;
    expect(splitPresetBtn).toBeTruthy();
    await act(async () => {
      splitPresetBtn.click();
    });

    const saveSplitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;
    await act(async () => {
      saveSplitBtn.click();
    });

    expect(container.textContent).toContain('07:00–11:00');
  });

  it('allows editing offline and auto-syncs to cloud when internet returns', async () => {
    syncMock.online = false;
    await act(async () => {
      root.render(<WorkScheduleApp />);
    });

    expect(container.textContent).toContain('Offline · Lưu cục bộ');

    // Edit day 1 while offline
    const day1Btn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('17:30–23:30') && b.textContent?.startsWith('1'),
    ) as HTMLButtonElement;
    await act(async () => {
      day1Btn.click();
    });

    const nativeTextAreaSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    )!.set!;
    const noteBox = container.querySelector(
      'textarea[aria-label="Ghi chú ca làm"]',
    ) as HTMLTextAreaElement;
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu thay đổi'),
    ) as HTMLButtonElement;

    await act(async () => {
      nativeTextAreaSetter.call(noteBox, 'Sửa khi mất mạng');
      noteBox.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      saveBtn.click();
    });

    expect(container.textContent).toContain('Sửa khi mất mạng');
    expect(syncMock.pushedCount).toBe(0);

    // Internet comes back online
    syncMock.online = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    await vi.waitFor(() => {
      expect(syncMock.pushedCount).toBeGreaterThan(0);
      expect(container.textContent).toContain('Đã đồng bộ');
    });
  });
});
