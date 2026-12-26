import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SCHEDULE_STORAGE_KEY } from '../services/scheduleStorage';
import WorkScheduleApp from '../WorkScheduleApp';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('WorkScheduleApp UI Integration Flow', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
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
  });
});
