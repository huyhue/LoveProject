import {
  ChatBubbleThemeId,
  ChatCustomizationConfig,
  ChatWallpaperId,
  PersonaId,
} from '../types/app';

export type RpsChoice = 'rock' | 'paper' | 'scissors';
export type MiniGameKind = 'rps' | 'coin' | 'dice' | 'quiz';

export interface CoupleQuizQuestion {
  question: string;
  options: string[];
}

export interface CoupleQuizData {
  topic?: string;
  aiGenerated?: boolean;
  questions: CoupleQuizQuestion[];
  answers?: Partial<Record<PersonaId, number[]>>;
}

export interface MiniGameCardData {
  game: MiniGameKind;
  stake?: string;
  choices?: Partial<Record<PersonaId, RpsChoice>>;
  coinResult?: 'heads' | 'tails';
  diceRoll?: number;
  quiz?: CoupleQuizData;
  playedBy?: PersonaId;
}

export const RPS_OPTIONS: readonly { id: RpsChoice; label: string; emoji: string }[] = [
  { id: 'scissors', label: 'Kéo', emoji: '✌️' },
  { id: 'rock', label: 'Búa', emoji: '✊' },
  { id: 'paper', label: 'Bao', emoji: '🖐️' },
] as const;

export function getRpsOptionMeta(choice?: RpsChoice) {
  return RPS_OPTIONS.find((o) => o.id === choice) ?? null;
}

export function resolveRpsOutcome(
  choices: Partial<Record<PersonaId, RpsChoice>> | undefined,
): { state: 'waiting' | 'draw' | 'winner'; winner?: PersonaId } {
  const huy = choices?.gia_huy;
  const yen = choices?.thanh_yen;
  if (!huy || !yen) {
    return { state: 'waiting' };
  }
  if (huy === yen) {
    return { state: 'draw' };
  }
  const huyWins =
    (huy === 'rock' && yen === 'scissors') ||
    (huy === 'scissors' && yen === 'paper') ||
    (huy === 'paper' && yen === 'rock');

  return {
    state: 'winner',
    winner: huyWins ? 'gia_huy' : 'thanh_yen',
  };
}

export function tossCoin(): 'heads' | 'tails' {
  return Math.random() < 0.5 ? 'heads' : 'tails';
}

export function rollDice(): number {
  return Math.floor(Math.random() * 6) + 1;
}

export const CHAT_BUBBLE_THEMES: readonly {
  id: ChatBubbleThemeId;
  label: string;
  swatchClass: string;
  mineBubbleClass: string;
}[] = [
  {
    id: 'rose',
    label: 'Hồng đào',
    swatchClass: 'bg-primary',
    mineBubbleClass: 'bg-primary text-on-primary',
  },
  {
    id: 'lavender',
    label: 'Tím mộng mơ',
    swatchClass: 'bg-violet-400',
    mineBubbleClass: 'bg-violet-400 text-slate-950',
  },
  {
    id: 'ocean',
    label: 'Xanh biển',
    swatchClass: 'bg-sky-400',
    mineBubbleClass: 'bg-sky-400 text-slate-950',
  },
  {
    id: 'magenta',
    label: 'Hồng MoMo',
    swatchClass: 'bg-[#e14d9c]',
    mineBubbleClass: 'bg-[#e14d9c] text-white',
  },
  {
    id: 'amber',
    label: 'Vàng ấm',
    swatchClass: 'bg-amber-300',
    mineBubbleClass: 'bg-amber-300 text-slate-950',
  },
] as const;

export const CHAT_WALLPAPERS: readonly {
  id: ChatWallpaperId;
  label: string;
  previewClass: string;
  containerClass: string;
}[] = [
  {
    id: 'default',
    label: 'Mặc định',
    previewClass: 'bg-[#1a0d13]',
    containerClass: '',
  },
  {
    id: 'starry',
    label: 'Đêm sao tím',
    previewClass: 'bg-gradient-to-br from-[#1b1035] via-[#160b24] to-[#0c0717]',
    containerClass: 'bg-gradient-to-b from-[#1b1035]/65 via-[#160b24]/55 to-[#0c0717]/65',
  },
  {
    id: 'sunset',
    label: 'Hoàng hôn',
    previewClass: 'bg-gradient-to-br from-[#3a1622] via-[#281219] to-[#170b10]',
    containerClass: 'bg-gradient-to-b from-[#3a1622]/55 via-[#281219]/45 to-[#170b10]/55',
  },
  {
    id: 'ocean_night',
    label: 'Biển đêm',
    previewClass: 'bg-gradient-to-br from-[#0e2238] via-[#0c1828] to-[#080f1a]',
    containerClass: 'bg-gradient-to-b from-[#0e2238]/60 via-[#0c1828]/50 to-[#080f1a]/60',
  },
  {
    id: 'blossom',
    label: 'Hoa đào',
    previewClass: 'bg-gradient-to-br from-[#3b1529] via-[#27101f] to-[#160913]',
    containerClass: 'bg-gradient-to-b from-[#3b1529]/55 via-[#27101f]/45 to-[#160913]/55',
  },
] as const;

export function getChatBubbleTheme(id?: ChatBubbleThemeId) {
  return CHAT_BUBBLE_THEMES.find((t) => t.id === id) ?? CHAT_BUBBLE_THEMES[0];
}

export function getChatWallpaper(id?: ChatWallpaperId) {
  return CHAT_WALLPAPERS.find((w) => w.id === id) ?? CHAT_WALLPAPERS[0];
}

export function resolveChatDisplayName(
  persona: PersonaId,
  baseName: string,
  customization?: ChatCustomizationConfig,
): string {
  const custom = customization?.nicknames?.[persona]?.trim();
  return custom || baseName;
}
