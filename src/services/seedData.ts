import { LoveAppState, ThemeId } from '../types/app';
import { sha256Sync } from './cryptoService';
import { getLocalDateKey } from './dateCalculator';

export interface CuratedThemeMeta {
  id: Exclude<ThemeId, 'custom'>;
  name: string;
  subtitle: string;
  imageUrl: string;
  accentHint: string;
}

export const CURATED_THEMES: CuratedThemeMeta[] = [
  {
    id: 'sunset',
    name: 'Hoàng hôn',
    subtitle: 'Bờ biển ấm áp',
    imageUrl: '/images/backgrounds/sunset.jpg',
    accentHint: 'from-[#3b1c24]/70 via-[#241118]/45 to-[#150b0f]/85',
  },
  {
    id: 'evening_sea',
    name: 'Biển chiều',
    subtitle: 'Sóng vỗ êm đềm',
    imageUrl: '/images/backgrounds/evening-sea.jpg',
    accentHint: 'from-[#101c2d]/70 via-[#151e2b]/45 to-[#0f131b]/85',
  },
  {
    id: 'pine_forest',
    name: 'Rừng thông',
    subtitle: 'Sương mờ thanh tịnh',
    imageUrl: '/images/backgrounds/pine-forest.jpg',
    accentHint: 'from-[#16221c]/70 via-[#18211d]/45 to-[#0f1512]/85',
  },
  {
    id: 'warm_room',
    name: 'Phòng ấm áp',
    subtitle: 'Ánh nến dịu êm',
    imageUrl: '/images/backgrounds/warm-room.jpg',
    accentHint: 'from-[#291a14]/70 via-[#1f1310]/45 to-[#150b0f]/85',
  },
];

function shiftDateKey(base: Date, deltaDays: number): string {
  const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function createSeedState(now: Date = new Date()): LoveAppState {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = shiftDateKey(now, -1);
  const twoDaysAgoKey = shiftDateKey(now, -2);
  // Start date 364 days ago so inclusive count starts at a heartwarming 365 Ngày
  const startDateKey = shiftDateKey(now, -364);

  const templates = [
    { id: 'tpl-water', label: 'Uống đủ 2L nước', enabled: true },
    { id: 'tpl-lunch', label: 'Ăn trưa đúng giờ', enabled: true },
    { id: 'tpl-call', label: 'Nhắn tin / Gọi điện cho nhau', enabled: true },
    { id: 'tpl-sleep', label: 'Đi ngủ trước 23h', enabled: true },
  ];

  return {
    schemaVersion: 1,
    profile: {
      partnerAName: 'Gia Huy',
      partnerBName: 'Thanh Yên',
      startDate: startDateKey,
      passcodeHash: sha256Sync('1402'),
      isDefaultPasscode: true,
    },
    customMilestones: [
      {
        id: 'ms-yen-bday',
        title: 'Sinh nhật Thanh Yên',
        date: '2003-03-15',
        yearlyRepeat: true,
      },
      {
        id: 'ms-first-hand',
        title: 'Ngày đầu nắm tay',
        date: '2025-12-10',
        yearlyRepeat: true,
      },
    ],
    careTemplates: templates,
    dailyLogs: {
      [todayKey]: {
        date: todayKey,
        checklist: [
          {
            id: 'chk-tpl-water',
            templateId: 'tpl-water',
            label: 'Uống đủ 2L nước',
            completedBy: ['gia_huy', 'thanh_yen'],
            isAdHoc: false,
          },
          {
            id: 'chk-tpl-lunch',
            templateId: 'tpl-lunch',
            label: 'Ăn trưa đúng giờ',
            completedBy: ['thanh_yen'],
            isAdHoc: false,
          },
          {
            id: 'chk-tpl-call',
            templateId: 'tpl-call',
            label: 'Nhắn tin / Gọi điện cho nhau',
            completedBy: ['gia_huy', 'thanh_yen'],
            isAdHoc: false,
          },
          {
            id: 'chk-tpl-sleep',
            templateId: 'tpl-sleep',
            label: 'Đi ngủ trước 23h',
            completedBy: [],
            isAdHoc: false,
          },
          {
            id: 'chk-adhoc-rain',
            label: 'Nhớ mang áo mưa chiều nay',
            completedBy: ['gia_huy'],
            isAdHoc: true,
            createdBy: 'thanh_yen',
          },
        ],
        notes: [
          {
            id: 'note-welcome-1',
            author: 'thanh_yen',
            content: 'Hôm nay trời se lạnh, nhớ mặc áo ấm và ngủ sớm trước 23h nhé. Thương anh nhiều!',
            mood: 'happy',
            pinnedToCenter: true,
            createdAt: `${todayKey}T08:30:00.000Z`,
          },
          {
            id: 'note-welcome-2',
            author: 'gia_huy',
            content: 'Trưa nay nhớ ăn cơm đầy đủ nha em, lát chiều tan làm anh ghé mua trà sữa cho bé.',
            mood: 'miss_you',
            pinnedToCenter: false,
            createdAt: `${todayKey}T12:15:00.000Z`,
          },
        ],
      },
      [yesterdayKey]: {
        date: yesterdayKey,
        checklist: templates.map((t, idx) => ({
          id: `chk-${t.id}`,
          templateId: t.id,
          label: t.label,
          completedBy: idx < 3 ? ['gia_huy', 'thanh_yen'] : ['thanh_yen'],
          isAdHoc: false,
        })),
        notes: [
          {
            id: 'note-yest-1',
            author: 'gia_huy',
            content: 'Cảm ơn em vì buổi tối đi dạo thật bình yên hôm qua.',
            mood: 'grateful',
            pinnedToCenter: true,
            createdAt: `${yesterdayKey}T21:10:00.000Z`,
          },
        ],
      },
      [twoDaysAgoKey]: {
        date: twoDaysAgoKey,
        checklist: templates.map((t) => ({
          id: `chk-${t.id}`,
          templateId: t.id,
          label: t.label,
          completedBy: ['gia_huy', 'thanh_yen'],
          isAdHoc: false,
        })),
        notes: [
          {
            id: 'note-2d-1',
            author: 'thanh_yen',
            content: 'Ôm anh một cái thật chặt để sạc lại năng lượng nhé.',
            mood: 'hug',
            pinnedToCenter: true,
            createdAt: `${twoDaysAgoKey}T19:45:00.000Z`,
          },
        ],
      },
    },
    memories: [
      {
        id: 'mem-dalat',
        title: 'Chuyến đi Đà Lạt đầu tiên',
        date: shiftDateKey(now, -45),
        story:
          'Buổi sáng sương mù ở đồi chè Cầu Đất, hai đứa chia nhau ly sữa đậu nành nóng và ngắm mặt trời lên sau rặng thông.',
        tag: 'milestone',
        author: 'gia_huy',
        imageBase64: '/images/memories/dalat-tea-hill.jpg',
        createdAt: new Date(now.getTime() - 45 * 86_400_000).toISOString(),
      },
      {
        id: 'mem-cafe',
        title: 'Góc quán quen cuối tuần',
        date: shiftDateKey(now, -18),
        story:
          'Ngồi đọc sách bên cửa sổ nghe tiếng mưa rơi tí tách, chẳng cần nói gì nhiều mà lòng vẫn thấy dịu êm lạ thường.',
        tag: 'daily',
        author: 'thanh_yen',
        imageBase64: '/images/memories/rainy-cafe.jpg',
        createdAt: new Date(now.getTime() - 18 * 86_400_000).toISOString(),
      },
    ],
    loveJar: [
      {
        id: 'jar-1',
        category: 'reason',
        content: 'Thích nhất cách em luôn mỉm cười và nắm tay anh thật chặt mỗi khi trời trở gió.',
        author: 'gia_huy',
        createdAt: new Date(now.getTime() - 10 * 86_400_000).toISOString(),
      },
      {
        id: 'jar-2',
        category: 'reason',
        content: 'Yêu sự kiên nhẫn và giọng nói dịu dàng của anh mỗi lúc em kể chuyện linh tinh cả buổi tối.',
        author: 'thanh_yen',
        createdAt: new Date(now.getTime() - 9 * 86_400_000).toISOString(),
      },
      {
        id: 'jar-3',
        category: 'soothe',
        content: 'Nếu hôm nay có chuyện làm em buồn, cho phép em giận anh 5 phút thôi rồi để anh ôm và mua đồ ăn ngon dỗ dành nhé.',
        author: 'gia_huy',
        createdAt: new Date(now.getTime() - 8 * 86_400_000).toISOString(),
      },
      {
        id: 'jar-4',
        category: 'soothe',
        content: 'Đừng ôm hết mệt mỏi một mình nha, có chuyện gì cứ kể cho Thanh Yên nghe — em luôn ở phe anh.',
        author: 'thanh_yen',
        createdAt: new Date(now.getTime() - 7 * 86_400_000).toISOString(),
      },
      {
        id: 'jar-5',
        category: 'promise',
        content: 'Cuối tuần này hai đứa sẽ cùng nấu một bữa tối thật ngon và xem trọn một bộ phim mà không nhìn điện thoại.',
        author: 'gia_huy',
        createdAt: new Date(now.getTime() - 5 * 86_400_000).toISOString(),
      },
      {
        id: 'jar-6',
        category: 'promise',
        content: 'Mùa thu năm sau mình lại đi Đà Lạt thêm một lần nữa, mang theo chiếc máy ảnh nhỏ để chụp thật nhiều ảnh đôi.',
        author: 'thanh_yen',
        createdAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      },
    ],
    music: {
      activeTrackId: 'track-lofi-rain',
      customTracks: [
        {
          id: 'track-lofi-rain',
          title: 'Lofi Đêm Mưa — Chill Beats',
          youtubeId: 'jfKfPfyJRdk',
          url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
          isPreset: true,
        },
        {
          id: 'track-sunset-jazz',
          title: 'Acoustic Hoàng Hôn — Warm Guitar',
          youtubeId: '5qap5aO4i9A',
          url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
          isPreset: true,
        },
        {
          id: 'track-piano-night',
          title: 'Piano Thư Giãn Tối Muộn',
          youtubeId: '4oStw0r33so',
          url: 'https://www.youtube.com/watch?v=4oStw0r33so',
          isPreset: true,
        },
        {
          id: 'track-cozy-cafe',
          title: 'Quán Cà Phê Ấm Áp — Jazz Chill',
          youtubeId: 'Dx5qFachd3A',
          url: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
          isPreset: true,
        },
      ],
      youtubeVolume: 70,
      isLooping: true,
      ambientVolumes: {
        rain: 0,
        ocean: 0,
        fireplace: 0,
      },
    },
    theme: {
      activeTheme: 'sunset',
      dimmerOpacity: 0.42,
      blurAmount: 2,
      enableParticles: true,
    },
  };
}
