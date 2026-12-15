(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
    toggleMemoryHeartDb: vi.fn(async () => {}),
    deleteMemoryDb: vi.fn(async () => {}),
    insertLoveJarSlipDb: vi.fn(async () => {}),
    deleteLoveJarSlipDb: vi.fn(async () => {}),
    updateCoupleSpaceDb: vi.fn(async () => {}),
    updateThemeFieldsDb: vi.fn(async () => {}),
    updateMusicFieldsDb: vi.fn(async () => {}),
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
    fetchCloudinaryUsageDb: vi.fn(async () => null),
    insertAlbumMediaDb: vi.fn(async () => {}),
    deleteAlbumMediaDb: vi.fn(async () => {}),
    fetchChatMessagesDb: vi.fn(async () => []),
    insertChatMessageDb: vi.fn(async () => {}),
    updateChatMessageReactionsDb: vi.fn(async () => {}),
    updateChatMessageContentDb: vi.fn(async () => {}),
    askGeminiChatDb: vi.fn(
      async (_sid: string, _hash: string, params: { prompt: string }) => ({
        reply: params.prompt.includes('Daily Deep Talk')
          ? 'Hôm nay điều nhỏ nào của người thương làm bạn thấy ấm lòng nhất?'
          : params.prompt.includes('Couple Quiz')
            ? JSON.stringify([
                { question: 'Ai dậy trễ hơn vào cuối tuần?', options: ['Gia Huy', 'Thanh Yên', 'Bằng nhau'] },
                { question: 'Tối nay ăn gì hợp lý?', options: ['Lẩu Thái', 'Bún bò', 'Pizza'] },
                { question: 'Đi chơi hay thích làm gì?', options: ['Chụp ảnh', 'Ăn vặt', 'Xem phim'] },
              ])
            : `Gợi ý từ Gemini cho "${params.prompt}": Ăn lẩu Thái ấm bụng nhé!`,
        model: 'gemini-3.8-flash',
      }),
    ),
    saveDeepTalkEntryDb: vi.fn(async () => {}),
    saveDeepTalkReminderConfigDb: vi.fn(async () => {}),
    saveDatePlansDb: vi.fn(async () => {}),
    markChatMessagesReadDb: vi.fn(async () => {}),
    deleteChatMessageDb: vi.fn(async () => {}),
    subscribeChatRealtime: vi.fn(() => ({
      updatePresence: vi.fn(async () => {}),
      sendTyping: vi.fn(async () => {}),
      sendNudge: vi.fn(async () => {}),
      sendMessageSync: vi.fn(async () => {}),
      unsubscribe: vi.fn(),
    })),
    subscribeAndBroadcastShortFeed: vi.fn(() => ({
      broadcast: vi.fn(async () => {}),
      unsubscribe: vi.fn(),
    })),
    resolveTikTokUrlDb: vi.fn(async () => ({
      videoId: '7106594312292453675',
      resolvedUrl: 'https://www.tiktok.com/@tiktok/video/7106594312292453675',
      title: 'Clip TikTok mẫu',
    })),
  };
});

describe('App UI Integration Flow', { timeout: 15000 }, () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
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
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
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
      b.textContent?.includes('Kỷ niệm yêu'),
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
    expect(container.textContent).toContain('Lưu lượng Album trên Cloudinary');
    expect(container.textContent).toContain('/ 25.0 GB');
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

    // Open merged Lời nhắn & Nhắc nhở panel and switch to Nhắc nhở tab
    const standaloneRemindersBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Nhắc nhở',
    );
    expect(standaloneRemindersBtn).toBeUndefined();

    const dailyCareDockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
    );
    expect(dailyCareDockBtn).toBeTruthy();
    await act(async () => {
      dailyCareDockBtn!.click();
    });

    const remindersSubTab = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhắc nhở ('),
    );
    expect(remindersSubTab).toBeTruthy();
    await act(async () => {
      remindersSubTab!.click();
    });

    expect(container.textContent).toContain('Nhắc nhở công việc & Hẹn giờ');
    expect(container.textContent).toContain('Chúc nhau mỗi sáng 7h');
    expect(container.textContent).toContain('Nhắn chúc nhau ngủ ngon trước 24h');

    // Date picker is visible immediately; toggle repeat switch works and picking a specific day/month/year sets 1-time mode
    const dateInput = container.querySelector('#reminder-target-date') as HTMLInputElement;
    expect(dateInput).toBeTruthy();

    const repeatSwitch = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lặp lại hằng ngày: Đang mở'),
    );
    expect(repeatSwitch).toBeTruthy();
    await act(async () => {
      repeatSwitch!.click();
    });
    expect(container.textContent).toContain('Lặp lại: Đang tắt (1 lần)');

    // Choose a specific future date (YYYY-MM-DD) and adjust time without losing chosen date
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(dateInput, '2027-01-15');
      dateInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const timeInput = container.querySelector('#reminder-time') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(timeInput, '20:30');
      timeInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(dateInput.value).toBe('2027-01-15');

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
    expect(container.textContent).toContain('15/01/2027');

    // Edit date inline on the newly created reminder
    const inlineDateInput = container.querySelector(
      'input[aria-label="Đổi ngày nhắc cho Nhớ mang áo mưa"]',
    ) as HTMLInputElement;
    expect(inlineDateInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(inlineDateInput, '2027-02-14');
      inlineDateInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('14/02/2027');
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
    expect(container.textContent).toContain('Ẩn chat');
    expect(container.textContent).toContain('Ping nhớ bạn');

    const movieReactionBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('😂 Cười xỉu'),
    );
    expect(movieReactionBtn).toBeTruthy();
    await act(async () => {
      movieReactionBtn!.click();
    });

    expect(container.textContent).toContain('😂 Cười xỉu');
  });

  it('requires unlock for private Chat Drawer and sends a realtime chat message after unlocking', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    expect(chatBtn).toBeTruthy();
    await act(async () => {
      chatBtn.click();
    });
    expect(container.textContent).toContain('Trò chuyện riêng tư của hai bạn');

    // Unlock via button inside Chat Drawer
    const drawerUnlockBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Mở khóa ngay',
    );
    expect(drawerUnlockBtn).toBeTruthy();
    await act(async () => {
      drawerUnlockBtn!.click();
    });
    for (const digit of ['0', '1', '2', '2']) {
      const keyBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === digit,
      );
      await act(async () => {
        keyBtn!.click();
      });
    }
    const submitBtns = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Mở khóa ngay'),
    );
    await act(async () => {
      submitBtns[submitBtns.length - 1]!.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const chatInput = container.querySelector(
      'input[placeholder*="Nhắn gì đó cho người thương"]',
    ) as HTMLInputElement;
    expect(chatInput).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(chatInput, 'Chiều nay đi trà sữa nha em');
      chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendBtn = container.querySelector('button[aria-label="Gửi tin nhắn"]') as HTMLButtonElement;
    await act(async () => {
      sendBtn.click();
    });

    expect(container.textContent).toContain('Chiều nay đi trà sữa nha em');

    // 1) Set live couple mood in Chat header
    const moodBtn = container.querySelector('button[aria-label="Chọn tâm trạng của bạn"]') as HTMLButtonElement;
    expect(moodBtn).toBeTruthy();
    await act(async () => {
      moodBtn.click();
    });
    const missMoodChip = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhớ bạn'),
    );
    expect(missMoodChip).toBeTruthy();
    await act(async () => {
      missMoodChip!.click();
    });
    expect(moodBtn.textContent).toContain('Nhớ bạn');

    // 2) Create quick reminder directly from the chat message
    const remindFromMsgBtn = container.querySelector(
      'button[aria-label="Tạo nhắc nhở từ tin nhắn"]',
    ) as HTMLButtonElement;
    expect(remindFromMsgBtn).toBeTruthy();
    await act(async () => {
      remindFromMsgBtn.click();
    });
    expect(container.textContent).toContain('Đặt nhắc nhở nhanh từ tin nhắn');
    const saveQuickReminderBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Lưu nhắc nhở',
    );
    await act(async () => {
      saveQuickReminderBtn!.click();
    });
    expect(container.textContent).toContain('Đã đặt nhắc nhở');

    // 3) Open "+" card menu -> send Love Jar card -> navigate straight to Chiếc Lọ Love Jar
    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    expect(cardMenuBtn).toBeTruthy();
    await act(async () => {
      cardMenuBtn.click();
    });
    const sendJarCardBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi Love Jar'),
    );
    await act(async () => {
      sendJarCardBtn!.click();
    });
    expect(container.textContent).toContain('Mở Love Jar');

    const openJarCtaBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở Love Jar'),
    );
    await act(async () => {
      openJarCtaBtn!.click();
    });
    expect(container.textContent).toContain('Kỷ niệm & Chiếc Lọ Yêu Thương');
    expect(container.textContent).toContain('Rút ngẫu nhiên 1 mảnh giấy');
  });

  it('opens Kỷ niệm yêu and lets unlocked user heart and filter a memory', async () => {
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

    const memoriesBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Kỷ niệm yêu'),
    );
    expect(memoriesBtn).toBeTruthy();
    await act(async () => {
      memoriesBtn!.click();
    });

    expect(container.textContent).toContain('Đã tim (0)');

    const heartBtn = container.querySelector('button[aria-label="Thả tim kỷ niệm"]') as HTMLButtonElement;
    expect(heartBtn).toBeTruthy();
    await act(async () => {
      heartBtn.click();
    });

    expect(container.textContent).toContain('Đã tim (1)');
    expect(container.textContent).toContain('· Gia Huy');

    const filterLikedBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đã tim (1)'),
    );
    await act(async () => {
      filterLikedBtn!.click();
    });
    expect(container.textContent).toContain('Danh sách (1)');
  });

  it('opens Giải trí -> TikTok & Shorts, adds a TikTok clip and renders 9:16 feed with live chat', async () => {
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

    const entertainBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Giải trí'),
    );
    await act(async () => {
      entertainBtn!.click();
    });

    const shortsTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('TikTok & Shorts'),
    );
    expect(shortsTabBtn).toBeTruthy();
    await act(async () => {
      shortsTabBtn!.click();
    });

    expect(container.textContent).toContain('Cùng lướt TikTok & YouTube Shorts');

    const urlInput = container.querySelector(
      'input[placeholder*="Dán link TikTok"]',
    ) as HTMLInputElement;
    expect(urlInput).toBeTruthy();

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(urlInput, 'https://vt.tiktok.com/ZSjTestShort/');
      urlInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const addClipBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Thêm & Lướt ngay'),
    );
    await act(async () => {
      addClipBtn!.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(container.textContent).toContain('Danh sách lướt chung (1)');
    expect(container.textContent).toContain('Clip TikTok mẫu');
    expect(container.textContent).toContain('Ping nhớ bạn');
  });

  it('locks login session to a single chosen role without post-login role switching', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const unlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mở khóa viết'),
    );
    await act(async () => {
      unlockBtn!.click();
    });

    const huyRadio = Array.from(container.querySelectorAll<HTMLButtonElement>('button[role="radio"]')).find(
      (b) => b.textContent?.includes('Tôi là Gia Huy'),
    );
    const yenRadio = Array.from(container.querySelectorAll<HTMLButtonElement>('button[role="radio"]')).find(
      (b) => b.textContent?.includes('Tôi là Thanh Yên'),
    );
    expect(huyRadio?.getAttribute('aria-checked')).toBe('true');
    expect(yenRadio?.getAttribute('aria-checked')).toBe('false');

    await act(async () => {
      yenRadio!.click();
    });
    expect(huyRadio?.getAttribute('aria-checked')).toBe('false');
    expect(yenRadio?.getAttribute('aria-checked')).toBe('true');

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

    // TopBar shows only the single logged-in role badge and no post-login role switcher
    const activeRoleBadge = container.querySelector('span[aria-label="Đang đăng nhập: Thanh Yên"]');
    expect(activeRoleBadge).toBeTruthy();
    expect(container.querySelector('[aria-label="Chọn người đang viết"]')).toBeNull();

    // DailyCarePanel shows non-clickable writing role label
    const dailyCareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
    );
    await act(async () => {
      dailyCareBtn!.click();
    });
    const switchRoleBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đang viết:'),
    );
    expect(switchRoleBtn).toBeUndefined();
    expect(container.textContent).toContain('Đang viết: Thanh Yên');
  });

  it('opens Album vertical lightbox, scrolls down between photos, and closes when clicking outside photo', async () => {
    const { fetchLoveSpaceFromSupabase } = await import('../services/supabaseRepository');
    const { createSeedState } = await import('../services/seedData');
    const seed = createSeedState(new Date());
    seed.albumMedia = [
      {
        id: 'alb-1',
        albumName: 'Kỷ niệm hẹn hò',
        mediaType: 'image',
        storagePath: 'p/1.jpg',
        publicUrl: 'https://example.com/photo-1.jpg',
        author: 'gia_huy',
        createdAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 'alb-2',
        albumName: 'Đi chơi xa',
        mediaType: 'image',
        storagePath: 'p/2.jpg',
        publicUrl: 'https://example.com/photo-2.jpg',
        author: 'thanh_yen',
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ];
    vi.mocked(fetchLoveSpaceFromSupabase).mockResolvedValueOnce({
      spaceId: 'test-space-uuid',
      appState: seed,
    });

    await act(async () => {
      root.render(<App />);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const spaceBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Không gian'),
    );
    await act(async () => {
      spaceBtn!.click();
    });

    const albumTabBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Album',
    );
    await act(async () => {
      albumTabBtn!.click();
    });

    const firstThumbBtn = container.querySelector(
      'button[aria-label="Xem ảnh trong album Kỷ niệm hẹn hò"]',
    ) as HTMLButtonElement;
    expect(firstThumbBtn).toBeTruthy();

    await act(async () => {
      firstThumbBtn.click();
    });

    const lightbox = document.body.querySelector(
      '[role="dialog"][aria-label="Xem ảnh và video trong Album"]',
    );
    expect(lightbox).toBeTruthy();
    expect(lightbox?.textContent).toContain('1 / 2');

    // Step down to next photo
    const nextBtn = lightbox!.querySelector('button[aria-label="Mục tiếp theo"]') as HTMLButtonElement;
    await act(async () => {
      nextBtn.click();
    });
    expect(lightbox?.textContent).toContain('2 / 2');

    // Clicking inside the image itself keeps lightbox open
    const slide1 = lightbox!.querySelector('[data-testid="album-lightbox-slide-1"]') as HTMLDivElement;
    const imgInSlide1 = slide1.querySelector('img') as HTMLImageElement;
    await act(async () => {
      imgInSlide1.click();
    });
    expect(
      document.body.querySelector('[role="dialog"][aria-label="Xem ảnh và video trong Album"]'),
    ).toBeTruthy();

    // Clicking outside the image on the slide backdrop closes lightbox
    await act(async () => {
      slide1.click();
    });
    expect(
      document.body.querySelector('[role="dialog"][aria-label="Xem ảnh và video trong Album"]'),
    ).toBeNull();
  });

  it('configures MoMo/VietQR wallet in Chat, sends a 50/50 split-bill MoMo card, and toggles QR preview', async () => {
    await act(async () => {
      root.render(<App />);
    });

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

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    await act(async () => {
      cardMenuBtn.click();
    });

    const momoMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('MoMo / Chia bill'),
    );
    expect(momoMenuBtn).toBeTruthy();
    await act(async () => {
      momoMenuBtn!.click();
    });

    // Setup Gia Huy wallet (MoMo link + VietQR bank)
    const setupTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Ví của Gia Huy'),
    );
    await act(async () => {
      setupTabBtn!.click();
    });

    const linkInput = container.querySelector('input[aria-label="Link nhận MoMo cá nhân"]') as HTMLInputElement;
    const bankSelect = container.querySelector('select[aria-label="Ngân hàng VietQR"]') as HTMLSelectElement;
    const acctInput = container.querySelector('input[aria-label="Số tài khoản VietQR"]') as HTMLInputElement;
    await act(async () => {
      const inputSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      const selectSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
      inputSetter?.call(linkInput, 'me.momo.vn/giahuy');
      linkInput.dispatchEvent(new Event('input', { bubbles: true }));
      selectSetter?.call(bankSelect, '970422');
      bankSelect.dispatchEvent(new Event('change', { bubbles: true }));
      inputSetter?.call(acctInput, '0123456789');
      acctInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveWalletBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Lưu ví MoMo',
    );
    await act(async () => {
      saveWalletBtn!.click();
    });

    // Select Chia bill and enter 420000 -> splits to 210.000đ
    const splitBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Chia bill'),
    );
    await act(async () => {
      splitBtn!.click();
    });

    const amountInput = container.querySelector('#momo-amount-input') as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(amountInput, '420000');
      amountInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('Chia đôi 50%: 210.000đ');

    const sendMomoBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi thẻ Chia bill 50/50'),
    );
    await act(async () => {
      sendMomoBtn!.click();
    });

    expect(container.textContent).toContain('210.000đ');
    expect(container.textContent).toContain('Tổng hóa đơn 420.000đ · Chia đôi 50%');
    expect(container.textContent).toContain('Mở MoMo');
    expect(container.textContent).toContain('MoMo (1)');

    const viewQrBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Xem mã QR'),
    );
    expect(viewQrBtn).toBeTruthy();
    await act(async () => {
      viewQrBtn!.click();
    });
    const qrImg = container.querySelector('img[alt*="Mã QR nhận 210.000đ"]') as HTMLImageElement;
    expect(qrImg).toBeTruthy();
    expect(qrImg.src).toContain('amount=210000');
  });

  it('launches couple RPS mini-game and customizes chat nicknames & bubble theme', async () => {
    await act(async () => {
      root.render(<App />);
    });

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

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    // Customize chat nickname & bubble theme
    const customizeBtn = container.querySelector(
      'button[aria-label="Tùy chỉnh khung chat"]',
    ) as HTMLButtonElement;
    expect(customizeBtn).toBeTruthy();
    await act(async () => {
      customizeBtn.click();
    });

    const yenNickInput = container.querySelector(
      'input[aria-label="Biệt danh Thanh Yên"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(yenNickInput, 'Em bé');
      yenNickInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const lavenderBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tím mộng mơ'),
    );
    await act(async () => {
      lavenderBtn!.click();
    });

    const saveThemeBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Lưu giao diện',
    );
    await act(async () => {
      saveThemeBtn!.click();
    });
    expect(container.textContent).toContain('Em bé');

    // Launch Oẳn tù tì mini-game card
    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    await act(async () => {
      cardMenuBtn.click();
    });

    const gameMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mini-game couple'),
    );
    expect(gameMenuBtn).toBeTruthy();
    await act(async () => {
      gameMenuBtn!.click();
    });

    const sendRpsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi lời thách đấu Oẳn tù tì'),
    );
    await act(async () => {
      sendRpsBtn!.click();
    });

    expect(container.textContent).toContain('Oẳn tù tì');
    expect(container.textContent).toContain('Đang chờ Em bé ra chiêu');
  });

  it('asks Gemini AI anything via @gemini in Chat and renders Gemini response card', async () => {
    await act(async () => {
      root.render(<App />);
    });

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

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    await act(async () => {
      cardMenuBtn.click();
    });

    const askGeminiMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hỏi Gemini AI bất cứ điều gì'),
    );
    expect(askGeminiMenuBtn).toBeFalsy();

    const chatInput = container.querySelector(
      'input[placeholder*="Nhắn gì đó cho người thương"]',
    ) as HTMLInputElement;

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(chatInput, '@@gemini Tối nay trời mưa ăn gì?');
      chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendBtn = container.querySelector('button[aria-label="Gửi tin nhắn"]') as HTMLButtonElement;
    await act(async () => {
      sendBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(container.textContent).toContain('@@gemini Tối nay trời mưa ăn gì?');
    expect(container.textContent).toContain('Gemini AI');
    expect(container.textContent).toContain(
      'Gợi ý từ Gemini cho "Tối nay trời mưa ăn gì?": Ăn lẩu Thái ấm bụng nhé!',
    );

    const searchBtn = container.querySelector('button[aria-label="Tìm tin nhắn"]') as HTMLButtonElement;
    expect(searchBtn).toBeTruthy();
    await act(async () => {
      searchBtn.click();
    });

    const searchInput = container.querySelector('input[aria-label="Từ khóa tìm tin nhắn"]') as HTMLInputElement;
    expect(searchInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'lẩu Thái');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('1 kết quả');

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(searchInput, 'không-tồn-tại');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('Không tìm thấy tin nhắn khớp');
  });

  it('updates home screen ambient atmosphere tint and particles from Chat mood', async () => {
    await act(async () => {
      root.render(<App />);
    });

    const ambientBefore = container.querySelector('[data-testid="ambient-background"]');
    expect(ambientBefore?.getAttribute('data-mood')).toBe('default');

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

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    const moodBtn = container.querySelector('button[aria-label="Chọn tâm trạng của bạn"]') as HTMLButtonElement;
    await act(async () => {
      moodBtn.click();
    });

    const missYouMoodBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhớ bạn'),
    );
    expect(missYouMoodBtn).toBeTruthy();
    await act(async () => {
      missYouMoodBtn!.click();
    });

    const closeChatBtn = container.querySelector('button[aria-label="Đóng khung chat"]') as HTMLButtonElement;
    await act(async () => {
      closeChatBtn.click();
    });

    const ambientAfter = container.querySelector('[data-testid="ambient-background"]');
    expect(ambientAfter?.getAttribute('data-mood')).toBe('miss_you');
    expect(ambientAfter?.getAttribute('data-effect')).toBe('petals');

    const homeMoodPill = container.querySelector('[data-testid="home-mood-pill"]');
    expect(homeMoodPill?.textContent).toContain('Nhớ bạn');
  });

  it('generates and sends a Monthly Recap card via Gemini into Chat', async () => {
    await act(async () => {
      root.render(<App />);
    });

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

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    const chatInput = container.querySelector(
      'input[placeholder*="Nhắn gì đó cho người thương"]',
    ) as HTMLInputElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(chatInput, 'Chúc em ngủ ngon!');
      chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const sendBtn = container.querySelector('button[aria-label="Gửi tin nhắn"]') as HTMLButtonElement;
    await act(async () => {
      sendBtn.click();
    });

    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    await act(async () => {
      cardMenuBtn.click();
    });

    const recapMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Recap cuối tháng / Kỷ niệm'),
    );
    expect(recapMenuBtn).toBeTruthy();
    await act(async () => {
      recapMenuBtn!.click();
    });

    const sendRecapBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhờ Gemini viết & gửi Recap'),
    );
    expect(sendRecapBtn).toBeTruthy();
    await act(async () => {
      sendRecapBtn!.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    const recapCard = container.querySelector('[data-testid^="recap-card-"]');
    expect(recapCard).toBeTruthy();
    expect(recapCard?.textContent).toContain('Tin nhắn');
    expect(recapCard?.textContent).toContain('Album mới');
    expect(recapCard?.textContent).toContain('MoMo');
    expect(recapCard?.textContent).toContain('Gợi ý từ Gemini cho');
  });

  it('auto-fetches a Gemini Daily Deep Talk question on unlock and saves couple answer', async () => {
    await act(async () => {
      root.render(<App />);
    });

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
      await new Promise((r) => setTimeout(r, 40));
    });

    const deepTalkPill = container.querySelector('[data-testid="home-deep-talk-pill"]') as HTMLButtonElement;
    expect(deepTalkPill).toBeTruthy();
    await act(async () => {
      deepTalkPill.click();
    });

    const deepTalkCard = container.querySelector('[data-testid="daily-deep-talk-card"]');
    expect(deepTalkCard).toBeTruthy();
    expect(deepTalkCard?.textContent).toContain(
      'Hôm nay điều nhỏ nào của người thương làm bạn thấy ấm lòng nhất?',
    );

    const answerInput = container.querySelector(
      'textarea[aria-label="Câu trả lời Deep Talk của bạn"]',
    ) as HTMLTextAreaElement;
    expect(answerInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(answerInput, 'Lúc em nhắn chúc anh đi làm vui vẻ sáng nay!');
      answerInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const saveAnswerBtn = Array.from(deepTalkCard!.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi câu trả lời'),
    );
    expect(saveAnswerBtn).toBeTruthy();
    await act(async () => {
      saveAnswerBtn!.click();
    });

    expect(deepTalkCard?.textContent).toContain('Lúc em nhắn chúc anh đi làm vui vẻ sáng nay!');
    expect(deepTalkCard?.textContent).toContain('Đã lưu câu trả lời hôm nay');

    const toggleEveningBtn = container.querySelector(
      'button[aria-label="Bật tắt nhắc Deep Talk buổi tối"]',
    ) as HTMLButtonElement;
    expect(toggleEveningBtn).toBeTruthy();
    expect(toggleEveningBtn.textContent).toContain('Đang tắt');

    await act(async () => {
      toggleEveningBtn.click();
    });
    expect(toggleEveningBtn.textContent).toContain('Đang bật');

    const timeInput = container.querySelector(
      'input[aria-label="Giờ nhắc Deep Talk cố định"]',
    ) as HTMLInputElement;
    expect(timeInput.value).toBe('20:30');
  });

  it('launches Gemini Couple Quiz (Đoán ý nhau) in Chat and submits answers step by step', async () => {
    await act(async () => {
      root.render(<App />);
    });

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
      await new Promise((r) => setTimeout(r, 30));
    });

    const chatBtn = container.querySelector('button[aria-label="Mở trò chuyện riêng"]') as HTMLButtonElement;
    await act(async () => {
      chatBtn.click();
    });

    const cardMenuBtn = container.querySelector('button[aria-label="Mở thẻ kết nối couple"]') as HTMLButtonElement;
    await act(async () => {
      cardMenuBtn.click();
    });

    const miniGameMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mini-game couple'),
    );
    await act(async () => {
      miniGameMenuBtn!.click();
    });

    const quizTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Đoán ý nhau'),
    );
    expect(quizTabBtn).toBeTruthy();
    await act(async () => {
      quizTabBtn!.click();
    });

    const createQuizBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nhờ Gemini tạo Quiz Đoán ý nhau'),
    );
    expect(createQuizBtn).toBeTruthy();
    await act(async () => {
      createQuizBtn!.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    const quizCard = container.querySelector('[data-testid^="quiz-card-"]');
    expect(quizCard).toBeTruthy();
    expect(quizCard?.textContent).toContain('Ai dậy trễ hơn vào cuối tuần?');

    // Pick option for Q1 -> Q2 -> Q3
    for (const optionLabel of ['Gia Huy', 'Lẩu Thái', 'Xem phim']) {
      const optBtn = Array.from(quizCard!.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === optionLabel,
      );
      expect(optBtn).toBeTruthy();
      await act(async () => {
        optBtn!.click();
      });
    }

    expect(quizCard?.textContent).toContain('Gia Huy đã xong 3/3 câu!');
    expect(quizCard?.textContent).toContain('Đang chờ Thanh Yên trả lời');
  });

  it('creates a Date Plan with budget & packing checklist and displays countdown pill on Home', async () => {
    await act(async () => {
      root.render(<App />);
    });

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
      await new Promise((r) => setTimeout(r, 30));
    });

    const dailyCareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
    );
    await act(async () => {
      dailyCareBtn!.click();
    });

    const datePlanTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Hẹn hò ('),
    );
    expect(datePlanTabBtn).toBeTruthy();
    await act(async () => {
      datePlanTabBtn!.click();
    });

    const titleInput = container.querySelector('input[aria-label="Tên buổi hẹn"]') as HTMLInputElement;
    const budgetInput = container.querySelector('input[aria-label="Dự chi hẹn hò"]') as HTMLInputElement;
    const placeInput = container.querySelector('input[aria-label="Tên địa điểm hẹn hò"]') as HTMLInputElement;
    const itemInput = container.querySelector('input[aria-label="Thêm đồ cần mang"]') as HTMLInputElement;

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(titleInput, 'Cà phê ngắm hoàng hôn');
      titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter?.call(budgetInput, '500000');
      budgetInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter?.call(placeInput, 'Hồ Con Rùa');
      placeInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter?.call(itemInput, 'Máy ảnh film');
      itemInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const addItemBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Thêm đồ',
    );
    await act(async () => {
      addItemBtn!.click();
    });

    const savePlanBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lưu kế hoạch hẹn hò'),
    );
    await act(async () => {
      savePlanBtn!.click();
    });

    const planCard = container.querySelector('[data-testid^="date-plan-card-"]');
    expect(planCard).toBeTruthy();
    expect(planCard?.textContent).toContain('Cà phê ngắm hoàng hôn');
    expect(planCard?.textContent).toContain('500.000đ');
    expect(planCard?.textContent).toContain('Hồ Con Rùa');
    expect(planCard?.textContent).toContain('Máy ảnh film');

    const closeBtn = container.querySelector('button[aria-label="Đóng cửa sổ"]') as HTMLButtonElement;
    await act(async () => {
      closeBtn.click();
    });

    const countdownPill = container.querySelector('[data-testid="home-date-countdown-pill"]');
    expect(countdownPill).toBeTruthy();
    expect(countdownPill?.textContent).toContain('Cà phê ngắm hoàng hôn');

    // Expand upcoming milestones to verify digital clock format (Năm/Tháng/Ngày/Giờ/Phút/Giây)
    const milestoneToggle = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('ngày yêu') && b.textContent?.includes('+'),
    );
    expect(milestoneToggle).toBeTruthy();
    await act(async () => {
      milestoneToggle!.click();
    });
    const clockGrid = container.querySelector('[data-testid="milestone-digital-clock-grid"]');
    expect(clockGrid).toBeTruthy();
    for (const unit of ['Năm', 'Tháng', 'Ngày', 'Giờ', 'Phút', 'Giây']) {
      expect(clockGrid?.textContent).toContain(unit);
    }
  });

  it('blocks posting Daily Love Note and Chat message when offline and preserves drafts', async () => {
    const repo = await import('../services/supabaseRepository');
    const insertNoteMock = vi.mocked(repo.insertDailyNoteDb);
    const insertChatMock = vi.mocked(repo.insertChatMessageDb);

    await act(async () => {
      root.render(<App />);
    });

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

    // Simulate losing Internet connection
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(container.textContent).toContain('Offline');

    // Attempt to post a Daily Love Note while offline
    const dailyCareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
    );
    await act(async () => {
      dailyCareBtn!.click();
    });

    const noteTextarea = container.querySelector('textarea') as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      )?.set;
      setter?.call(noteTextarea, 'Lời nhắn khi mất mạng');
      noteTextarea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendNoteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi lời nhắn'),
    );
    await act(async () => {
      sendNoteBtn!.click();
    });

    expect(insertNoteMock).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Không có kết nối Internet');
    expect(noteTextarea.value).toBe('Lời nhắn khi mất mạng');

    const closeModalBtn = container.querySelector(
      'button[aria-label="Đóng cửa sổ"]',
    ) as HTMLButtonElement;
    await act(async () => {
      closeModalBtn.click();
    });
    expect(container.textContent).not.toContain('Lời nhắn khi mất mạng');

    // Attempt to send a Chat message while offline
    const chatBtn = container.querySelector(
      'button[aria-label="Mở trò chuyện riêng"]',
    ) as HTMLButtonElement;
    expect(chatBtn).toBeTruthy();
    await act(async () => {
      chatBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    const chatInput = container.querySelector(
      'input[placeholder*="Nhắn gì đó cho người thương"]',
    ) as HTMLInputElement;
    expect(chatInput).toBeTruthy();
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(chatInput, 'Tin nhắn offline không được gửi');
      chatInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendChatBtn = container.querySelector(
      'button[aria-label="Gửi tin nhắn"]',
    ) as HTMLButtonElement;
    await act(async () => {
      sendChatBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(insertChatMock).not.toHaveBeenCalled();
    expect(chatInput.value).toBe('Tin nhắn offline không được gửi');
  });

  it('rolls back optimistic Daily Love Note if Supabase mutation rejects mid-flight', async () => {
    const repo = await import('../services/supabaseRepository');
    const insertNoteMock = vi.mocked(repo.insertDailyNoteDb);
    insertNoteMock.mockRejectedValueOnce(new Error('Failed to fetch'));

    await act(async () => {
      root.render(<App />);
    });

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

    const dailyCareBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lời nhắn & Nhắc nhở'),
    );
    await act(async () => {
      dailyCareBtn!.click();
    });

    const noteTextarea = container.querySelector('textarea') as HTMLTextAreaElement;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value',
      )?.set;
      setter?.call(noteTextarea, 'Lời nhắn bị rớt mạng giữa chừng');
      noteTextarea.dispatchEvent(new Event('input', { bubbles: true }));
    });

    const sendNoteBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Gửi lời nhắn'),
    );
    await act(async () => {
      sendNoteBtn!.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(insertNoteMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Không đồng bộ được lên Supabase');
    expect(container.textContent).toContain('Offline');
    expect(container.textContent).not.toContain('Lời nhắn bị rớt mạng giữa chừng');
  });

  it('scans a dining receipt image with Gemini Vision JSON Schema and populates 50/50 split-bill MoMo card', async () => {
    const repo = await import('../services/supabaseRepository');
    const compressor = await import('../services/imageCompressor');
    const compressSpy = vi
      .spyOn(compressor, 'compressImageFile')
      .mockResolvedValue('data:image/jpeg;base64,ZmFrZVJlY2VpcHQ=');
    const geminiMock = vi.mocked(repo.askGeminiChatDb);

    try {
      await act(async () => {
        root.render(<App />);
      });

      const chatBtn = container.querySelector(
        'button[aria-label="Mở trò chuyện riêng"]',
      ) as HTMLButtonElement;
      await act(async () => {
        chatBtn.click();
      });
      const drawerUnlockBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Mở khóa ngay',
      );
      expect(drawerUnlockBtn).toBeTruthy();
      await act(async () => {
        drawerUnlockBtn!.click();
      });
      for (const digit of ['0', '1', '2', '2']) {
        const keyBtn = Array.from(container.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === digit,
        );
        await act(async () => {
          keyBtn!.click();
        });
      }
      const submitBtns = Array.from(container.querySelectorAll('button')).filter((b) =>
        b.textContent?.includes('Mở khóa ngay'),
      );
      await act(async () => {
        submitBtns[submitBtns.length - 1]!.click();
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 25));
      });

      const cardMenuBtn = container.querySelector(
        'button[aria-label="Mở thẻ kết nối couple"]',
      ) as HTMLButtonElement;
      await act(async () => {
        cardMenuBtn.click();
      });

      const momoMenuBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('MoMo / Chia bill'),
      );
      await act(async () => {
        momoMenuBtn!.click();
      });

      geminiMock.mockImplementationOnce(async () => ({
        reply: JSON.stringify({
          totalAmount: 640000,
          merchantName: 'Kichi-Kichi',
          summaryNote: 'Ăn lẩu Kichi-Kichi tối thứ 7',
          itemsSummary: ['Lẩu Tomyum', 'Bò Mỹ', 'Nước ngọt'],
          confidence: 'high',
        }),
        model: 'gemini-3.8-flash',
      }));

      const billInput = container.querySelector(
        'input[aria-label="Chọn ảnh hóa đơn để Gemini AI đọc"]',
      ) as HTMLInputElement;
      expect(billInput).toBeTruthy();

      const fakeReceipt = new File(['bill-bytes'], 'bill.jpg', { type: 'image/jpeg' });
      Object.defineProperty(billInput, 'files', { configurable: true, value: [fakeReceipt] });
      await act(async () => {
        billInput.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 30));
      });

      expect(container.querySelector('[data-testid="ai-receipt-scan-preview"]')).toBeTruthy();
      expect(container.textContent).toContain('Kichi-Kichi');
      expect(container.textContent).toContain('Chia đôi 50%: 320.000đ');

      const amountInput = container.querySelector('#momo-amount-input') as HTMLInputElement;
      expect(amountInput.value).toBe('640000');

      const sendMomoBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Gửi thẻ Chia bill 50/50') && b.textContent?.includes('320.000đ'),
      );
      expect(sendMomoBtn).toBeTruthy();
      await act(async () => {
        sendMomoBtn!.click();
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 20));
      });

      expect(container.textContent).toContain('Ăn lẩu Kichi-Kichi tối thứ 7');
      expect(container.textContent).toContain('320.000đ');
    } finally {
      compressSpy.mockRestore();
    }
  });

  it('analyzes an attached memory photo with Gemini Vision to suggest title, emotion badge, tag and story', async () => {
    const repo = await import('../services/supabaseRepository');
    const compressor = await import('../services/imageCompressor');
    const compressSpy = vi
      .spyOn(compressor, 'compressImageFile')
      .mockResolvedValue('data:image/jpeg;base64,ZmFrZU1lbW9yeQ==');
    const geminiMock = vi.mocked(repo.askGeminiChatDb);

    try {
      await act(async () => {
        root.render(<App />);
      });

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
        await new Promise((r) => setTimeout(r, 25));
      });

      const memNavBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Kỷ niệm yêu'),
      );
      await act(async () => {
        memNavBtn!.click();
      });

      const addMemBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Thêm khoảnh khắc'),
      );
      expect(addMemBtn).toBeTruthy();
      await act(async () => {
        addMemBtn!.click();
      });

      const memFileInput = container.querySelector('input[type="file"][multiple]') as HTMLInputElement;
      expect(memFileInput).toBeTruthy();

      const fakePhoto = new File(['photo-bytes'], 'memory.jpg', { type: 'image/jpeg' });
      Object.defineProperty(memFileInput, 'files', { configurable: true, value: [fakePhoto] });
      await act(async () => {
        memFileInput.dispatchEvent(new Event('change', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 20));
      });

      geminiMock.mockImplementationOnce(async () => ({
        reply: JSON.stringify({
          title: 'Hoàng hôn bên tách trà nóng',
          tag: 'surprise',
          moodLabel: 'Ấm áp & Bình yên',
          story: 'Khoảnh khắc bình yên khi cả hai cùng ngắm nắng tắt cuối ngày.',
        }),
        model: 'gemini-3.8-flash',
      }));

      const aiSuggestBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Gemini gợi ý từ ảnh'),
      );
      expect(aiSuggestBtn).toBeTruthy();
      await act(async () => {
        aiSuggestBtn!.click();
        await new Promise((r) => setTimeout(r, 30));
      });

      expect(container.querySelector('[data-testid="ai-memory-mood-badge"]')?.textContent).toContain(
        'Ấm áp & Bình yên',
      );
      const titleInput = container.querySelector(
        'input[placeholder="Tiêu đề kỷ niệm..."]',
      ) as HTMLInputElement;
      const storyInput = container.querySelector(
        'textarea[placeholder="Kể lại câu chuyện hôm ấy..."]',
      ) as HTMLTextAreaElement;
      expect(titleInput.value).toBe('Hoàng hôn bên tách trà nóng');
      expect(storyInput.value).toBe('Khoảnh khắc bình yên khi cả hai cùng ngắm nắng tắt cuối ngày.');

      const saveMemBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Lưu kỷ niệm',
      );
      await act(async () => {
        saveMemBtn!.click();
      });

      expect(container.textContent).toContain('Hoàng hôn bên tách trà nóng');
    } finally {
      compressSpy.mockRestore();
    }
  });

  it('syncs App Badge with unread chat count and saves shared TikTok clip via PWA Share Target modal', async () => {
    const repo = await import('../services/supabaseRepository');
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    const origSet = nav.setAppBadge;
    const origClear = nav.clearAppBadge;
    const setBadgeMock = vi.fn(async () => {});
    const clearBadgeMock = vi.fn(async () => {});
    nav.setAppBadge = setBadgeMock;
    nav.clearAppBadge = clearBadgeMock;

    const fetchChatSpy = vi.mocked(repo.fetchChatMessagesDb);
    fetchChatSpy.mockResolvedValue([
      {
        id: 'unread-1',
        sender: 'thanh_yen',
        messageType: 'text',
        content: 'Anh ơi ăn cơm chưa?',
        createdAt: new Date(Date.now() - 10_000).toISOString(),
      },
      {
        id: 'unread-2',
        sender: 'thanh_yen',
        messageType: 'text',
        content: 'Lát đi dạo nha',
        createdAt: new Date(Date.now() - 5_000).toISOString(),
      },
    ]);

    window.history.replaceState(
      {},
      '',
      '/?share-target=1&title=Clip+TikTok+hay&text=Xem+nha+https%3A%2F%2Fvt.tiktok.com%2FZSr999888%2F',
    );

    try {
      await act(async () => {
        root.render(<App />);
      });

      const shareModal = container.querySelector('[data-testid="share-target-modal"]');
      expect(shareModal).toBeTruthy();
      expect(shareModal?.textContent).toContain('TikTok Clip');
      expect(shareModal?.textContent).toContain('https://vt.tiktok.com/ZSr999888/');

      // Temporarily close Share modal, unlock on Home to verify App Badge = 2, then open Chat to clear badge
      const closeShareBtn = container.querySelector(
        'button[aria-label="Đóng cửa sổ"]',
      ) as HTMLButtonElement;
      await act(async () => {
        closeShareBtn.click();
      });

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

      await vi.waitFor(
        () => {
          expect(container.textContent).toContain('Khóa lại');
          expect(setBadgeMock).toHaveBeenCalledWith(2);
        },
        { timeout: 3000 },
      );

      // Open Chat Drawer -> marks partner messages read -> clears App Badge
      const chatBtn = container.querySelector(
        'button[aria-label="Mở trò chuyện riêng"]',
      ) as HTMLButtonElement;
      await act(async () => {
        chatBtn.click();
      });

      await vi.waitFor(
        () => {
          expect(clearBadgeMock).toHaveBeenCalled();
        },
        { timeout: 3000 },
      );

      // Verify Share Target action works end-to-end when launching from share-target query
      act(() => {
        root.unmount();
      });
      window.history.replaceState(
        {},
        '',
        '/?share-target=1&title=Clip+TikTok+hay&text=Xem+nha+https%3A%2F%2Fvt.tiktok.com%2FZSr999888%2F',
      );
      root = createRoot(container);
      await act(async () => {
        root.render(<App />);
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });

      const saveShortBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Thêm vào TikTok & Shorts'),
      );
      expect(saveShortBtn).toBeTruthy();
      await act(async () => {
        saveShortBtn!.click();
      });

      await vi.waitFor(
        () => {
          expect(container.textContent).toContain('Clip TikTok hay');
        },
        { timeout: 3000 },
      );
    } finally {
      fetchChatSpy.mockResolvedValue([]);
      window.history.replaceState({}, '', '/');
      nav.setAppBadge = origSet;
      nav.clearAppBadge = origClear;
    }
  });

  it('enrolls WebAuthn biometric passkey in Settings and unlocks with 1 tap without typing PIN', async () => {
    const { base64UrlEncode } = await import('../services/biometricAuthService');
    const origPKC = (window as { PublicKeyCredential?: unknown }).PublicKeyCredential;
    const origCreds = navigator.credentials;
    const origSecure = window.isSecureContext;

    const fakeRawId = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]).buffer;
    const createMock = vi.fn(async () => ({ id: 'bio-1', rawId: fakeRawId }));
    const getMock = vi.fn(async (opts: CredentialRequestOptions) => {
      const challengeBuf = (opts.publicKey?.challenge ?? new ArrayBuffer(0)) as ArrayBuffer;
      const clientData = new TextEncoder().encode(
        JSON.stringify({
          type: 'webauthn.get',
          challenge: base64UrlEncode(challengeBuf),
          origin: window.location.origin,
        }),
      ).buffer;
      const authBytes = new Uint8Array(37);
      authBytes[32] = 0x05;
      return {
        id: 'bio-1',
        rawId: fakeRawId,
        response: {
          clientDataJSON: clientData,
          authenticatorData: authBytes.buffer,
        },
      };
    });

    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
    Object.defineProperty(window, 'PublicKeyCredential', {
      configurable: true,
      value: { isUserVerifyingPlatformAuthenticatorAvailable: vi.fn(async () => true) },
    });
    Object.defineProperty(navigator, 'credentials', {
      configurable: true,
      value: { create: createMock, get: getMock },
    });

    try {
      await act(async () => {
        root.render(<App />);
      });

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
      await vi.waitFor(() => {
        expect(container.textContent).toContain('Khóa lại');
      });

      // Open Settings and enroll biometric passkey
      const settingsBtn = container.querySelector(
        'button[aria-label="Cài đặt không gian"]',
      ) as HTMLButtonElement;
      await act(async () => {
        settingsBtn.click();
      });

      await vi.waitFor(() => {
        expect(container.querySelector('[data-testid="enroll-biometric-button"]')).toBeTruthy();
      });

      const enrollBtn = container.querySelector(
        '[data-testid="enroll-biometric-button"]',
      ) as HTMLButtonElement;
      await act(async () => {
        enrollBtn.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain('Đã bật (Gia Huy)');
      });

      const closeSettingsBtn = container.querySelector(
        'button[aria-label="Đóng cửa sổ"]',
      ) as HTMLButtonElement;
      await act(async () => {
        closeSettingsBtn.click();
      });

      // Lock session, reopen PasscodeModal, and unlock with 1 biometric tap
      const lockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Khóa lại'),
      );
      await act(async () => {
        lockBtn!.click();
      });
      expect(container.textContent).toContain('Mở khóa viết');

      const reopenUnlockBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Mở khóa viết'),
      );
      await act(async () => {
        reopenUnlockBtn!.click();
      });

      await vi.waitFor(() => {
        expect(container.querySelector('[data-testid="biometric-unlock-button"]')).toBeTruthy();
      });

      const bioUnlockBtn = container.querySelector(
        '[data-testid="biometric-unlock-button"]',
      ) as HTMLButtonElement;
      await act(async () => {
        bioUnlockBtn.click();
      });

      await vi.waitFor(() => {
        expect(container.textContent).toContain('Khóa lại');
      });
      expect(getMock).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(window, 'isSecureContext', { configurable: true, value: origSecure });
      Object.defineProperty(window, 'PublicKeyCredential', {
        configurable: true,
        value: origPKC,
      });
      Object.defineProperty(navigator, 'credentials', { configurable: true, value: origCreds });
    }
  });
});
