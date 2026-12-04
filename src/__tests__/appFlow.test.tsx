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
    updateMemoryDb: vi.fn(async () => {}),
    deleteMemoryDb: vi.fn(async () => {}),
    insertLoveJarSlipDb: vi.fn(async () => {}),
    deleteLoveJarSlipDb: vi.fn(async () => {}),
    updateCoupleSpaceDb: vi.fn(async () => {}),
    insertCustomMilestoneDb: vi.fn(async () => {}),
    deleteCustomMilestoneDb: vi.fn(async () => {}),
    importBackupToSupabaseDb: vi.fn(async () => {}),
    subscribeToSpaceChanges: vi.fn(() => () => {}),
    subscribeAndBroadcastWatchParty: vi.fn(() => ({
      broadcast: vi.fn(async () => {}),
      unsubscribe: vi.fn(),
    })),
    getVapidPublicKeyDb: vi.fn(async () => null),
    upsertPushSubscriptionDb: vi.fn(async () => {}),
    removePushSubscriptionDb: vi.fn(async () => {}),
    invokeSendPushDb: vi.fn(async () => ({ ok: true, totalTargets: 0, sent: 0, cleaned: 0 })),
    insertReminderDb: vi.fn(async () => {}),
    updateReminderDb: vi.fn(async () => {}),
    deleteReminderDb: vi.fn(async () => {}),
    insertWheelOptionDb: vi.fn(async () => {}),
    updateWheelOptionDb: vi.fn(async () => {}),
    deleteWheelOptionDb: vi.fn(async () => {}),
    insertMemoryPinDb: vi.fn(async () => {}),
    deleteMemoryPinDb: vi.fn(async () => {}),
    requestAlbumUploadUrlDb: vi.fn(async () => ({
      provider: 'cloudinary',
      cloudName: 'eorsidad',
      apiKey: 'mock-key',
      timestamp: 1700000000,
      signature: 'mock-signature',
      folder: 'love-space/test-space/images',
      publicId: 'mock-id',
      fullPublicId: 'love-space/test-space/images/mock-id',
      resourceType: 'image',
      uploadUrl: 'https://api.cloudinary.com/v1_1/eorsidad/image/upload',
    })),
    deleteAlbumStorageFilesDb: vi.fn(async () => {}),
    insertAlbumMediaDb: vi.fn(async () => {}),
    deleteAlbumMediaDb: vi.fn(async () => {}),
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

    // Toggle Zen Mode ("Ngắm ảnh") hides secondary cards cleanly and toggles back
    const zenBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ngắm ảnh'),
    );
    expect(zenBtn).toBeTruthy();
    await act(async () => {
      zenBtn!.click();
    });
    expect(container.textContent).toContain('Hiện thẻ');
    await act(async () => {
      zenBtn!.click();
    });
    expect(container.textContent).toContain('Ngắm ảnh');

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
    expect(container.textContent).toContain('Đồi chè Cầu Đất, Đà Lạt');
    expect(container.textContent).toContain('Bản đồ (2)');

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

  it('opens Reminders panel, adds a scheduled reminder, and toggles repeat', async () => {
    await act(async () => {
      root.render(<App />);
    });

    // Unlock via passcode 0122
    const unlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở khóa viết'),
    );
    await act(async () => {
      unlockBtn!.click();
    });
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
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    // Open Reminders panel
    const remindersDockBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Nhắc nhở',
    );
    await act(async () => {
      remindersDockBtn!.click();
    });

    expect(container.textContent).toContain('Nhắc nhở công việc & Hẹn giờ');
    expect(container.textContent).toContain('Chúc nhau mỗi sáng 7h');
    expect(container.textContent).toContain('Nhắn chúc nhau ngủ ngon trước 24h');

    // Toggle repeat switch in composer to 1-time
    const repeatSwitch = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lặp lại hằng ngày: Đang mở'),
    );
    expect(repeatSwitch).toBeTruthy();
    await act(async () => {
      repeatSwitch!.click();
    });
    expect(container.textContent).toContain('Lặp lại: Đang tắt (1 lần)');

    // Fill task title and submit
    const titleInput = container.querySelector(
      'input[placeholder*="Uống nước ấm"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(titleInput, 'Nhớ mang áo mưa');
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const addReminderBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Thêm nhắc nhở'),
    );
    await act(async () => {
      addReminderBtn!.click();
    });

    expect(container.textContent).toContain('Nhớ mang áo mưa');
  });

  it('opens Decision Wheel from centerpiece pill and shows seeded options', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const wheelPill = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hôm nay ăn gì?'),
    );
    expect(wheelPill).toBeTruthy();

    await act(async () => {
      wheelPill!.click();
    });

    expect(container.textContent).toContain('Vòng quay Hôm nay ăn gì / Đi đâu?');
    expect(container.textContent).toContain('Lẩu bò / Lẩu Thái nóng');
    expect(container.textContent).toContain('Bún đậu mắm tôm');
  });

  it('opens Không gian modal and switches to Album tab for photos and short videos', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const spaceBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Không gian'),
    );
    expect(spaceBtn).toBeTruthy();

    await act(async () => {
      spaceBtn!.click();
    });

    const albumTabBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Album',
    );
    expect(albumTabBtn).toBeTruthy();

    await act(async () => {
      albumTabBtn!.click();
    });

    expect(container.textContent).toContain('Album Ảnh & Video Ngắn của hai bạn');
    expect(container.textContent).toContain('Tải ảnh / video');
    expect(container.textContent).toContain('Tất cả album (0)');
  });

  it('opens Giải trí -> Xem phim, starts a watch party, and renders live centerpiece banner', async () => {
    await act(async () => {
      root.render(<App />);
    });

    // Unlock via passcode 0122
    const unlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở khóa viết'),
    );
    await act(async () => {
      unlockBtn!.click();
    });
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
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const musicWatchBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Giải trí'),
    );
    expect(musicWatchBtn).toBeTruthy();
    await act(async () => {
      musicWatchBtn!.click();
    });

    const movieTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Xem phim'),
    );
    expect(movieTabBtn).toBeTruthy();
    await act(async () => {
      movieTabBtn!.click();
    });

    expect(container.textContent).toContain('Rạp phim chung YouTube (Đồng bộ 2 máy)');

    const urlInput = container.querySelector(
      'input[placeholder*="Dán link phim/video YouTube"]',
    ) as HTMLInputElement;
    expect(urlInput).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(urlInput, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90');
      urlInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const startPartyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Phát đồng bộ 2 máy'),
    );
    await act(async () => {
      startPartyBtn!.click();
    });

    expect(container.textContent).toContain('Đang kết nối cùng thời điểm');
    expect(container.textContent).toContain('Bắt kịp ngay');
    expect(container.textContent).toContain('Phim YouTube (dQw4w9WgXcQ)');
    expect(container.textContent).toContain('đang mở xem phim · Xem cùng');
  });
});
