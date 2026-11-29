import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

vi.mock('../services/supabaseRepository', async () => {
  const { createSeedState } = await import('../services/seedData');
  const { sha256Sync } = await import('../services/cryptoService');
  return {
    fetchLoveSpaceFromSupabase: vi.fn(async () => ({
      spaceId: 'test-space-uuid',
      appState: createSeedState(new Date()),
    })),
    verifyPasscodeOnSupabase: vi.fn(async (_id: string, hash: string) => hash === sha256Sync('0122')),
    changePasscodeOnSupabase: vi.fn(async () => true),
    insertDailyNoteDb: vi.fn(async () => {}),
    togglePinDailyNoteDb: vi.fn(async () => {}),
    deleteDailyNoteDb: vi.fn(async () => {}),
    updateChecklistCompletedByDb: vi.fn(async () => {}),
    insertAdHocChecklistItemDb: vi.fn(async () => {}),
    deleteChecklistItemDb: vi.fn(async () => {}),
    syncCareTemplatesDb: vi.fn(async () => {}),
    insertMemoryDb: vi.fn(async () => {}),
    deleteMemoryDb: vi.fn(async () => {}),
    insertLoveJarSlipDb: vi.fn(async () => {}),
    deleteLoveJarSlipDb: vi.fn(async () => {}),
    updateCoupleSpaceDb: vi.fn(async () => {}),
    insertCustomMilestoneDb: vi.fn(async () => {}),
    deleteCustomMilestoneDb: vi.fn(async () => {}),
    importBackupToSupabaseDb: vi.fn(async () => {}),
    subscribeToSpaceChanges: vi.fn(() => () => {}),
  };
});

describe('App UI Integration Flow', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('renders seed centerpiece in Read-only mode, unlocks via passcode 0122, and pins a new Daily Love Note', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const { calculateDaysTogether } = await import('../services/dateCalculator');
    const expectedDays = calculateDaysTogether('2026-05-18', new Date());
    expect(container.textContent).toContain(`${expectedDays} Ngày`);
    expect(container.textContent).toContain('18/05/2026');
    expect(container.textContent).toContain('Gia Huy');
    expect(container.textContent).toContain('Thanh Yên');
    expect(container.textContent).toContain('Chế độ xem');

    // Open PasscodeModal from TopBar button
    const unlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở khóa viết'),
    );
    expect(unlockBtn).toBeTruthy();

    await act(async () => {
      unlockBtn!.click();
    });

    expect(container.textContent).toContain('Mở khóa không gian riêng');

    const pinInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    expect(pinInput).toBeTruthy();

    // Simulate entering default passcode 0122 via keypad buttons
    for (const digit of ['0', '1', '2', '2']) {
      const keyBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === digit,
      );
      await act(async () => {
        keyBtn!.click();
      });
    }

    const submitUnlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở khóa ngay'),
    );
    await act(async () => {
      submitUnlockBtn!.click();
    });
    // Allow async SHA-256 verification promise to settle
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(container.textContent).toContain('Khóa lại');

    // Open Daily Care Panel and send a pinned note
    const dailyCareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Checklist'),
    );
    await act(async () => {
      dailyCareBtn!.click();
    });

    const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
    expect(textarea).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      )?.set;
      setter?.call(textarea, 'Chúc em ngủ thật ngon tối nay!');
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi lời nhắn'),
    );
    await act(async () => {
      sendBtn!.click();
    });

    // Close modal and verify pinned centerpiece updated
    const closeBtn = container.querySelector('button[aria-label="Đóng cửa sổ"]') as HTMLButtonElement;
    await act(async () => {
      closeBtn.click();
    });

    expect(container.textContent).toContain('Chúc em ngủ thật ngon tối nay!');
  });

  it('opens Love Jar and Settings quota meter without errors', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const jarDockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Kỷ niệm & Love Jar'),
    );
    await act(async () => {
      jarDockBtn!.click();
    });

    expect(container.textContent).toContain('Chuyến đi Đà Lạt đầu tiên');

    const jarTabBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Chiếc Lọ Love Jar',
    );
    await act(async () => {
      jarTabBtn!.click();
    });

    const drawBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Rút ngẫu nhiên 1 mảnh giấy'),
    );
    expect(drawBtn).toBeTruthy();
    await act(async () => {
      drawBtn!.click();
    });

    // Open Settings Modal
    const settingsBtn = container.querySelector('button[aria-label="Cài đặt không gian"]') as HTMLButtonElement;
    await act(async () => {
      settingsBtn.click();
    });

    expect(container.textContent).toContain('Dung lượng trình duyệt đã dùng');
    expect(container.textContent).toContain('/ 4.5 MB');
  });
});
