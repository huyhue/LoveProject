import { AmbientEffectType } from '../types/app';
import { CoupleMoodId, CoupleMoodOption, getCoupleMoodOption } from './chatService';

export interface MoodAtmospherePreset {
  readonly moodId: CoupleMoodId;
  readonly particleEffect: AmbientEffectType;
  readonly gradientTintClass: string;
  readonly radialGlowColor: string;
  readonly pillClass: string;
  readonly atmosphereHint: string;
}

export const MOOD_ATMOSPHERE_MAP: Record<CoupleMoodId, MoodAtmospherePreset> = {
  miss_you: {
    moodId: 'miss_you',
    particleEffect: 'petals',
    gradientTintClass: 'from-rose-500/22 via-pink-500/12 to-transparent',
    radialGlowColor: 'rgba(244, 114, 182, 0.24)',
    pillClass: 'border-rose-300/45 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25',
    atmosphereHint: 'Cánh hoa hồng bay nhẹ theo nỗi nhớ',
  },
  happy: {
    moodId: 'happy',
    particleEffect: 'fireflies',
    gradientTintClass: 'from-amber-400/22 via-yellow-300/10 to-transparent',
    radialGlowColor: 'rgba(251, 191, 36, 0.24)',
    pillClass: 'border-amber-300/45 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25',
    atmosphereHint: 'Ánh vàng rạng rỡ cùng niềm vui',
  },
  hug: {
    moodId: 'hug',
    particleEffect: 'fireflies',
    gradientTintClass: 'from-pink-400/24 via-purple-400/14 to-transparent',
    radialGlowColor: 'rgba(244, 162, 158, 0.28)',
    pillClass: 'border-pink-300/45 bg-pink-500/20 text-pink-100 hover:bg-pink-500/30',
    atmosphereHint: 'Sắc ấm dịu dàng như một cái ôm',
  },
  hungry: {
    moodId: 'hungry',
    particleEffect: 'fireflies',
    gradientTintClass: 'from-orange-400/22 via-amber-400/10 to-transparent',
    radialGlowColor: 'rgba(251, 146, 60, 0.24)',
    pillClass: 'border-orange-300/45 bg-orange-500/15 text-orange-100 hover:bg-orange-500/25',
    atmosphereHint: 'Ánh đèn ấm áp gợi ý đi ăn ngon',
  },
  busy: {
    moodId: 'busy',
    particleEffect: 'rain_stars',
    gradientTintClass: 'from-sky-500/20 via-indigo-500/12 to-transparent',
    radialGlowColor: 'rgba(96, 165, 250, 0.22)',
    pillClass: 'border-sky-300/45 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25',
    atmosphereHint: 'Sao băng nhẹ nhàng tiếp sức tập trung',
  },
  tired: {
    moodId: 'tired',
    particleEffect: 'snow',
    gradientTintClass: 'from-violet-500/22 via-indigo-900/18 to-transparent',
    radialGlowColor: 'rgba(167, 139, 250, 0.24)',
    pillClass: 'border-violet-300/45 bg-violet-500/15 text-violet-100 hover:bg-violet-500/25',
    atmosphereHint: 'Tím êm dịu xoa dịu mệt mỏi cuối ngày',
  },
};

export interface ResolvedCoupleAtmosphere {
  readonly dominantMood: CoupleMoodId | null;
  readonly source: 'both' | 'partner' | 'mine' | null;
  readonly preset: MoodAtmospherePreset | null;
  readonly myMoodOption: CoupleMoodOption | null;
  readonly partnerMoodOption: CoupleMoodOption | null;
}

/**
 * Resolves the active home-screen mood atmosphere from both partners' chat moods.
 * Partner's mood takes priority when both are set so you notice their state immediately.
 */
export function resolveCoupleAtmosphere(params: {
  myMood?: CoupleMoodId | null;
  partnerMood?: CoupleMoodId | null;
}): ResolvedCoupleAtmosphere {
  const myMoodOption = getCoupleMoodOption(params.myMood);
  const partnerMoodOption = getCoupleMoodOption(params.partnerMood);

  const dominantMood = partnerMoodOption?.id ?? myMoodOption?.id ?? null;
  const source: ResolvedCoupleAtmosphere['source'] =
    partnerMoodOption && myMoodOption
      ? 'both'
      : partnerMoodOption
        ? 'partner'
        : myMoodOption
          ? 'mine'
          : null;

  return {
    dominantMood,
    source,
    preset: dominantMood ? MOOD_ATMOSPHERE_MAP[dominantMood] : null,
    myMoodOption,
    partnerMoodOption,
  };
}
