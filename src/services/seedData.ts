import { LoveAppState, ThemeId, YouTubeTrack } from '../types/app';
import { sha256Sync } from './cryptoService';
import { getLocalDateKey } from './dateCalculator';

export const PRESET_MUSIC_TRACKS: YouTubeTrack[] = [
  {
    id: 'track-hon-ca-yeu',
    title: 'Hơn Cả Yêu – Đức Phúc',
    youtubeId: '__kGJZ-kPno',
    url: 'https://www.youtube.com/watch?v=__kGJZ-kPno',
    isPreset: true,
  },
  {
    id: 'track-noi-nay-co-anh',
    title: 'Nơi Này Có Anh – Sơn Tùng M-TP',
    youtubeId: 'FN7ALfpGxiI',
    url: 'https://www.youtube.com/watch?v=FN7ALfpGxiI',
    isPreset: true,
  },
  {
    id: 'track-mot-nha',
    title: 'Một Nhà – Da LAB',
    youtubeId: 'TKlXc3iywoM',
    url: 'https://www.youtube.com/watch?v=TKlXc3iywoM',
    isPreset: true,
  },
  {
    id: 'track-yeu-5',
    title: 'Yêu 5 – Rhymastic',
    youtubeId: 'fRAr0pj0gGE',
    url: 'https://www.youtube.com/watch?v=fRAr0pj0gGE',
    isPreset: true,
  },
  {
    id: 'track-phai-chang-em-da-yeu',
    title: 'Phải Chăng Em Đã Yêu – Juky San x RedT',
    youtubeId: 'O81_4VAson4',
    url: 'https://www.youtube.com/watch?v=O81_4VAson4',
    isPreset: true,
  },
  {
    id: 'track-muon-ruou-to-tinh',
    title: 'Mượn Rượu Tỏ Tình – BigDaddy x Emily',
    youtubeId: 'aGUQsb31TEw',
    url: 'https://www.youtube.com/watch?v=aGUQsb31TEw',
    isPreset: true,
  },
  {
    id: 'track-minh-yeu-nhau-di',
    title: 'Mình Yêu Nhau Đi – Bích Phương',
    youtubeId: 'X8mhF6HgzVA',
    url: 'https://www.youtube.com/watch?v=X8mhF6HgzVA',
    isPreset: true,
  },
  {
    id: 'track-tinh-yeu-lon',
    title: 'Tình Yêu Lớn – Emcee L ft. Muộii',
    youtubeId: 'JfL4y-ZfHGI',
    url: 'https://www.youtube.com/watch?v=JfL4y-ZfHGI',
    isPreset: true,
  },
  {
    id: 'track-tu-thich-thich-thanh-thuong-thuong',
    title: 'Từ Thích Thích Thành Thương Thương – AMEE & Hoàng Dũng',
    youtubeId: 'OWQMcEa6fr4',
    url: 'https://www.youtube.com/watch?v=OWQMcEa6fr4',
    isPreset: true,
  },
  {
    id: 'track-ngay-doi-ta-la-cua-nhau',
    title: 'Ngày Đôi Ta Là Của Nhau – Đông Nhi & Ông Cao Thắng',
    youtubeId: '8tvbr1bYmJM',
    url: 'https://www.youtube.com/watch?v=8tvbr1bYmJM',
    isPreset: true,
  },
];

export interface CuratedThemeMeta {
  id: Exclude<ThemeId, 'custom'>;
  name: string;
  subtitle: string;
  imageUrl: string;
  accentHint: string;
}

export const CURATED_THEMES: CuratedThemeMeta[] = [
  {
    id: 'main',
    name: 'Khoảnh khắc chính',
    subtitle: 'Ảnh nền của hai bạn',
    imageUrl: '/images/backgrounds/main.jpg',
    accentHint: 'from-[#28151d]/65 via-[#1d0f15]/40 to-[#150b0f]/80',
  },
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
  const startDateKey = '2026-05-18';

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
      passcodeHash: sha256Sync('0122'),
      isDefaultPasscode: true,
    },
    customMilestones: [
      {
        id: 'ms-yen-bday',
        title: 'Sinh nhật Thanh Yên',
        date: '2001-08-22',
        yearlyRepeat: true,
      },
      {
        id: 'ms-huy-bday',
        title: 'Sinh nhật Gia Huy',
        date: '2000-07-01',
        yearlyRepeat: true,
      },
      {
        id: 'ms-first-hand',
        title: 'Ngày đầu nắm tay',
        date: '2025-05-22',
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
    reminders: [
      {
        id: 'rem-morning-seed',
        title: 'Chúc nhau mỗi sáng 7h',
        time: '07:00',
        repeatDaily: true,
        targetDate: todayKey,
        enabled: true,
        timezoneOffsetMinutes: 420,
        createdBy: 'gia_huy',
        createdAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      },
      {
        id: 'rem-sleep-seed',
        title: 'Nhắn chúc nhau ngủ ngon trước 24h',
        time: '23:45',
        repeatDaily: true,
        targetDate: todayKey,
        enabled: true,
        timezoneOffsetMinutes: 420,
        createdBy: 'thanh_yen',
        createdAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      },
    ],
    wheelOptions: [
      {
        id: 'wheel-1',
        category: 'food',
        label: 'Lẩu bò / Lẩu Thái nóng',
        note: 'Hợp những tối trời mát',
        isActive: true,
        createdBy: 'gia_huy',
        createdAt: new Date(now.getTime() - 6 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-2',
        category: 'food',
        label: 'Bún đậu mắm tôm',
        note: 'Quán ruột cuối tuần',
        isActive: true,
        createdBy: 'thanh_yen',
        createdAt: new Date(now.getTime() - 5 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-3',
        category: 'food',
        label: 'Pizza & Mỳ Ý phô mai',
        isActive: true,
        createdBy: 'thanh_yen',
        createdAt: new Date(now.getTime() - 4 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-4',
        category: 'food',
        label: 'Ốc đêm & Trà chanh',
        isActive: true,
        createdBy: 'gia_huy',
        createdAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-5',
        category: 'place',
        label: 'Đi xem phim rạp buổi tối',
        note: 'Đặt 2 ghế đôi hàng giữa',
        isActive: true,
        createdBy: 'gia_huy',
        createdAt: new Date(now.getTime() - 3 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-6',
        category: 'place',
        label: 'Cà phê acoustic ngắm phố',
        isActive: true,
        createdBy: 'thanh_yen',
        createdAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-7',
        category: 'home',
        label: 'Tự nấu món mới & xem phim',
        isActive: true,
        createdBy: 'thanh_yen',
        createdAt: new Date(now.getTime() - 2 * 86_400_000).toISOString(),
      },
      {
        id: 'wheel-8',
        category: 'place',
        label: 'Dạo bộ công viên & ăn kem',
        isActive: true,
        createdBy: 'gia_huy',
        createdAt: new Date(now.getTime() - 1 * 86_400_000).toISOString(),
      },
    ],
    memoryPins: [
      {
        id: 'pin-dalat',
        title: 'Chuyến đi Đà Lạt đầu tiên',
        placeName: 'Đồi chè Cầu Đất, Đà Lạt',
        date: shiftDateKey(now, -45),
        note: 'Sáng sớm sương mù giăng kín lối, hai đứa chia nhau ly sữa đậu nành nóng.',
        lat: 11.8322,
        lng: 108.5324,
        photos: ['/images/memories/dalat-tea-hill.jpg'],
        author: 'gia_huy',
        createdAt: new Date(now.getTime() - 45 * 86_400_000).toISOString(),
      },
      {
        id: 'pin-cafe',
        title: 'Góc quán quen cuối tuần',
        placeName: 'Quán cà phê nhỏ trung tâm',
        date: shiftDateKey(now, -18),
        note: 'Ngồi đọc sách bên cửa sổ nghe tiếng mưa rơi, bình yên lạ thường.',
        lat: 10.7769,
        lng: 106.7009,
        photos: ['/images/memories/rainy-cafe.jpg'],
        author: 'thanh_yen',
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
      activeTrackId: PRESET_MUSIC_TRACKS[0].id,
      customTracks: PRESET_MUSIC_TRACKS,
      youtubeVolume: 70,
      isLooping: true,
      ambientVolumes: {
        rain: 0,
        ocean: 0,
        fireplace: 0,
      },
    },
    theme: {
      activeTheme: 'main',
      dimmerOpacity: 0.42,
      blurAmount: 2,
      enableParticles: true,
      particleEffect: 'snow',
    },
  };
}
