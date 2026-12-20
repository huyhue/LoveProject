export type PersonaId = 'gia_huy' | 'thanh_yen';

export type ThemeId = 'main' | 'sunset' | 'evening_sea' | 'pine_forest' | 'warm_room' | 'custom';

export type AmbientEffectType = 'none' | 'snow' | 'petals' | 'fireflies' | 'rain_stars';

export type MoodTag = 'miss_you' | 'happy' | 'hug' | 'grateful' | 'apology';

export type LoveJarCategory = 'reason' | 'soothe' | 'promise';

export type MemoryTag = 'date' | 'milestone' | 'daily' | 'surprise';

export type ActivePanel =
  | 'none'
  | 'daily_care'
  | 'wheel'
  | 'music_watch'
  | 'space_album'
  | 'memory_jar'
  | 'chat'
  | 'settings';

export type WheelCategory = 'food' | 'place' | 'home';

export interface WheelOption {
  id: string;
  category: WheelCategory;
  label: string;
  note?: string;
  isActive: boolean;
  createdBy: PersonaId;
  createdAt: string;
}

export interface MemoryPin {
  id: string;
  title: string;
  placeName: string;
  date: string; // YYYY-MM-DD
  note: string;
  lat: number;
  lng: number;
  photos: string[]; // up to 2 photos
  author: PersonaId;
  createdAt: string;
}

export interface LoveReminder {
  id: string;
  title: string;
  time: string; // HH:mm
  repeatDaily: boolean;
  targetDate: string; // YYYY-MM-DD (used when repeatDaily is false)
  enabled: boolean;
  timezoneOffsetMinutes: number;
  lastTriggeredDate?: string; // YYYY-MM-DD
  createdBy: PersonaId;
  createdAt: string;
}

export interface CoupleProfile {
  partnerAName: string;
  partnerBName: string;
  startDate: string; // YYYY-MM-DD
  passcodeHash: string;
  isDefaultPasscode: boolean;
}

export interface CustomMilestone {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  yearlyRepeat: boolean;
}

export interface CareTemplateItem {
  id: string;
  label: string;
  icon?: string;
  enabled: boolean;
}

export interface DailyChecklistItem {
  id: string;
  templateId?: string;
  label: string;
  completedBy: PersonaId[];
  isAdHoc: boolean;
  createdBy?: PersonaId;
}

export interface DailyLoveNote {
  id: string;
  author: PersonaId;
  content: string;
  mood: MoodTag;
  pinnedToCenter: boolean;
  createdAt: string;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD
  checklist: DailyChecklistItem[];
  notes: DailyLoveNote[];
}

export interface MemoryItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  story: string;
  tag: MemoryTag;
  author: PersonaId;
  imageBase64?: string;
  extraImageBase64?: string;
  placeName?: string;
  lat?: number;
  lng?: number;
  likedBy?: PersonaId[];
  createdAt: string;
}

export interface LoveJarSlip {
  id: string;
  category: LoveJarCategory;
  content: string;
  author: PersonaId;
  createdAt: string;
}

export interface YouTubeTrack {
  id: string;
  title: string;
  youtubeId: string;
  url: string;
  isPreset?: boolean;
}

export interface WatchPartyState {
  videoId: string;
  title: string;
  url: string;
  isPlaying: boolean;
  baseTimeSeconds: number;
  updatedAtMs: number;
  updatedBy: PersonaId;
  clientSessionId: string;
}

export type ShortVideoProvider = 'tiktok' | 'youtube_short';

export interface SharedShortClip {
  id: string;
  provider: ShortVideoProvider;
  videoId: string;
  url: string;
  title: string;
  addedBy: PersonaId;
  likedBy?: PersonaId[];
  createdAt: string;
}

export interface ShortFeedSyncState {
  activeClipId: string;
  updatedAtMs: number;
  updatedBy: PersonaId;
  clientSessionId: string;
}

export interface MusicConfig {
  activeTrackId: string;
  customTracks: YouTubeTrack[];
  youtubeVolume: number;
  isLooping: boolean;
  watchParty?: WatchPartyState;
  shortClips?: SharedShortClip[];
  shortFeedSync?: ShortFeedSyncState;
  ambientVolumes?: {
    rain: number;
    ocean: number;
    fireplace: number;
  };
}

export type ExpenseCategory = 'food' | 'date' | 'travel' | 'shopping' | 'bills' | 'other';
export type ExpenseSplitMode = 'split_50_50' | 'paid_for_partner' | 'personal';

export interface CoupleExpenseEntry {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  paidBy: PersonaId;
  splitMode: ExpenseSplitMode;
  merchantName?: string;
  itemsSummary?: string[];
  note?: string;
  settled?: boolean;
  createdBy: PersonaId;
  createdAt: string;
}

export type ChatBubbleThemeId = 'rose' | 'lavender' | 'ocean' | 'magenta' | 'amber';
export type ChatWallpaperId = 'default' | 'starry' | 'sunset' | 'ocean_night' | 'blossom';

export interface ChatCustomizationConfig {
  nicknames?: Partial<Record<PersonaId, string>>;
  bubbleTheme?: ChatBubbleThemeId;
  wallpaper?: ChatWallpaperId;
}

export interface DailyDeepTalkAnswer {
  text: string;
  answeredAt: string;
}

export interface DailyDeepTalkEntry {
  date: string; // YYYY-MM-DD
  question: string;
  source: 'gemini' | 'curated';
  model?: string;
  answers: Partial<Record<PersonaId, DailyDeepTalkAnswer>>;
  updatedAt: string;
}

export interface DeepTalkReminderConfig {
  enabled: boolean;
  time: string; // HH:mm
  onlyIfUnanswered: boolean;
  timezoneOffsetMinutes: number;
  lastSentDate?: string; // YYYY-MM-DD
}

export interface DatePlanChecklistItem {
  id: string;
  label: string;
  checkedBy: PersonaId[];
}

export interface DatePlanItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  placeName?: string;
  lat?: number;
  lng?: number;
  budgetVnd?: number;
  note?: string;
  checklist: DatePlanChecklistItem[];
  status: 'upcoming' | 'completed';
  createdBy: PersonaId;
  createdAt: string;
  updatedAt: string;
}

export interface EmailNotificationConfig {
  enabled: boolean;
  emails: Partial<Record<PersonaId, string>>;
  sendOnRecap: boolean;
  autoMonthEndRecap?: boolean;
  sendOnExpenseAdded: boolean;
  sendOnExpenseSettled: boolean;
  lastAutoRecapMonth?: string; // YYYY-MM
  timezoneOffsetMinutes?: number;
}

export interface TelegramNotificationConfig {
  enabled: boolean;
  chatIds: string[];
  sendOnRecap: boolean;
  autoMonthEndRecap?: boolean;
  sendOnExpenseAdded: boolean;
  sendOnExpenseSettled: boolean;
  lastAutoRecapMonth?: string; // YYYY-MM
  timezoneOffsetMinutes?: number;
}

export interface ThemeConfig {
  activeTheme: ThemeId;
  customBackgroundBase64?: string;
  backgroundPosition?: 'top' | 'center' | 'bottom';
  dimmerOpacity: number;
  blurAmount: number;
  enableParticles: boolean;
  particleEffect?: AmbientEffectType;
  expenses?: CoupleExpenseEntry[];
  emailNotifications?: EmailNotificationConfig;
  telegramNotifications?: TelegramNotificationConfig;
  chatCustomization?: ChatCustomizationConfig;
  deepTalkByDate?: Record<string, DailyDeepTalkEntry>;
  deepTalkReminder?: DeepTalkReminderConfig;
  datePlans?: DatePlanItem[];
}

export type AlbumMediaType = 'image' | 'video';

export interface AlbumMediaItem {
  id: string;
  albumName: string;
  mediaType: AlbumMediaType;
  storagePath: string;
  publicUrl: string;
  thumbnailPath?: string;
  thumbnailUrl?: string;
  caption?: string;
  durationSeconds?: number;
  sizeBytes?: number;
  author: PersonaId;
  createdAt: string;
}

export type ChatMessageType = 'text' | 'image' | 'nudge';

export type ChatReactions = Partial<Record<PersonaId, string>>;

export interface ChatMessage {
  id: string;
  sender: PersonaId;
  messageType: ChatMessageType;
  content: string;
  mediaUrl?: string;
  mediaPublicId?: string;
  replyToId?: string;
  reactions?: ChatReactions;
  readAt?: string;
  createdAt: string;
}

export interface LoveAppState {
  schemaVersion: 1;
  profile: CoupleProfile;
  customMilestones: CustomMilestone[];
  careTemplates: CareTemplateItem[];
  dailyLogs: Record<string, DailyRecord>;
  memories: MemoryItem[];
  loveJar: LoveJarSlip[];
  reminders?: LoveReminder[];
  wheelOptions?: WheelOption[];
  memoryPins?: MemoryPin[];
  albumMedia?: AlbumMediaItem[];
  chatMessages?: ChatMessage[];
  music: MusicConfig;
  theme: ThemeConfig;
}
