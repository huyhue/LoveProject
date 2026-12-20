import { memo, useMemo } from 'react';
import { MoodAtmospherePreset } from '../../services/moodAtmosphereService';
import { CURATED_THEMES } from '../../services/seedData';
import { AmbientEffectType, ThemeConfig } from '../../types/app';

export interface AmbientBackgroundProps {
  readonly theme: ThemeConfig;
  readonly moodPreset?: MoodAtmospherePreset | null;
}

const FIREFLIES = [
  { left: '12%', top: '26%', size: 6, delay: '0s', duration: '7s', warm: true },
  { left: '28%', top: '70%', size: 4, delay: '1.2s', duration: '8.5s', warm: false },
  { left: '46%', top: '18%', size: 5, delay: '2.1s', duration: '6.5s', warm: true },
  { left: '64%', top: '82%', size: 5, delay: '0.6s', duration: '9s', warm: false },
  { left: '76%', top: '24%', size: 6, delay: '1.8s', duration: '7.4s', warm: true },
  { left: '86%', top: '62%', size: 4, delay: '2.9s', duration: '8.2s', warm: false },
  { left: '19%', top: '52%', size: 3, delay: '3.4s', duration: '7.8s', warm: true },
  { left: '55%', top: '44%', size: 4, delay: '1.5s', duration: '9.5s', warm: false },
];

const SNOWFLAKES = Array.from({ length: 34 }, (_, idx) => ({
  left: `${(idx * 29 + 5) % 98}%`,
  size: 4 + (idx % 4) * 2.2,
  duration: `${8 + (idx % 7) * 1.6}s`,
  delay: `${-((idx * 1.7) % 14)}s`,
  opacity: 0.42 + (idx % 4) * 0.14,
  hideMobile: idx >= 18,
}));

const PETALS = Array.from({ length: 20 }, (_, idx) => ({
  left: `${(idx * 37 + 7) % 96}%`,
  width: 8 + (idx % 3) * 3,
  height: 12 + (idx % 3) * 4,
  duration: `${9 + (idx % 6) * 1.8}s`,
  delay: `${-((idx * 2.1) % 15)}s`,
  rose: idx % 2 === 0,
  hideMobile: idx >= 12,
}));

const RAIN_STARS = Array.from({ length: 16 }, (_, idx) => ({
  left: `${(idx * 31 + 12) % 100}%`,
  length: 34 + (idx % 4) * 18,
  duration: `${3.8 + (idx % 5) * 1.1}s`,
  delay: `${-((idx * 1.4) % 9)}s`,
}));

export function resolveAmbientEffect(
  theme: ThemeConfig,
  moodPreset?: MoodAtmospherePreset | null,
): AmbientEffectType {
  const baseEffect: AmbientEffectType = theme.particleEffect
    ? theme.particleEffect
    : theme.enableParticles
      ? 'fireflies'
      : 'none';
  if (baseEffect === 'none') return 'none';
  return moodPreset?.particleEffect ?? baseEffect;
}

export const AmbientBackground = memo(function AmbientBackground({
  theme,
  moodPreset = null,
}: AmbientBackgroundProps) {
  const curated = useMemo(
    () => CURATED_THEMES.find((t) => t.id === theme.activeTheme) ?? CURATED_THEMES[0],
    [theme.activeTheme],
  );
  const bgUrl =
    theme.activeTheme === 'custom' && theme.customBackgroundBase64
      ? theme.customBackgroundBase64
      : curated.imageUrl;

  const positionClass =
    theme.backgroundPosition === 'top'
      ? 'bg-top'
      : theme.backgroundPosition === 'bottom'
        ? 'bg-bottom'
        : 'bg-center';
  const effectiveDimmer =
    theme.activeTheme === 'custom' ? Math.max(0.28, theme.dimmerOpacity) : theme.dimmerOpacity;
  const activeEffect = resolveAmbientEffect(theme, moodPreset);

  return (
    <div
      data-testid="ambient-background"
      data-mood={moodPreset?.moodId ?? 'default'}
      data-effect={activeEffect}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-background"
      aria-hidden="true"
    >
      <div
        className={`absolute inset-0 scale-105 bg-cover ${positionClass} transition-all duration-700`}
        style={{
          backgroundImage: `url(${bgUrl})`,
          filter: `blur(${theme.blurAmount}px) saturate(1.1)`,
        }}
      />

      {/* Atmospheric gradient scrim + user-adjustable dimmer */}
      <div className={`absolute inset-0 bg-gradient-to-b ${curated.accentHint}`} />
      <div
        className="absolute inset-0 bg-[#150b0f] transition-opacity duration-300"
        style={{ opacity: effectiveDimmer }}
      />

      {/* Dynamic Couple Mood Tint & Soft Center Halo */}
      {moodPreset && (
        <>
          <div
            className={`absolute inset-0 bg-gradient-to-b ${moodPreset.gradientTintClass} transition-all duration-700`}
          />
          <div
            className="absolute inset-0 transition-all duration-700"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${moodPreset.radialGlowColor} 0%, rgba(21,11,15,0) 68%)`,
            }}
          />
        </>
      )}

      {/* Effect 1: Snowfall */}
      {activeEffect === 'snow' && (
        <div className="absolute inset-0 overflow-hidden">
          {SNOWFLAKES.map((flake, idx) => (
            <span
              key={idx}
              className={`particle-gpu absolute -top-4 rounded-full ${
                flake.hideMobile ? 'hidden sm:block' : ''
              }`}
              style={{
                left: flake.left,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                opacity: flake.opacity,
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,248,242,0.2) 70%, rgba(255,248,242,0) 100%)',
                animation: `snowFall ${flake.duration} linear infinite`,
                animationDelay: flake.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Effect 2: Cherry Blossom Petals */}
      {activeEffect === 'petals' && (
        <div className="absolute inset-0 overflow-hidden">
          {PETALS.map((petal, idx) => (
            <span
              key={idx}
              className={`particle-gpu absolute -top-6 rounded-[60%_40%_70%_30%/50%_60%_40%_50%] ${
                petal.hideMobile ? 'hidden sm:block' : ''
              }`}
              style={{
                left: petal.left,
                width: `${petal.width}px`,
                height: `${petal.height}px`,
                background: petal.rose
                  ? 'linear-gradient(135deg, rgba(255,196,194,0.9), rgba(244,162,158,0.6))'
                  : 'linear-gradient(135deg, rgba(255,232,226,0.9), rgba(246,194,139,0.55))',
                animation: `petalFall ${petal.duration} ease-in-out infinite`,
                animationDelay: petal.delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Effect 3: Floating Warm Fireflies */}
      {activeEffect === 'fireflies' && (
        <div className="absolute inset-0">
          {FIREFLIES.map((p, idx) => (
            <span
              key={idx}
              className="particle-gpu animate-float-slow absolute rounded-full"
              style={{
                left: p.left,
                top: p.top,
                width: `${p.size}px`,
                height: `${p.size}px`,
                animationDelay: p.delay,
                animationDuration: p.duration,
                background: p.warm
                  ? 'radial-gradient(circle, rgba(246,194,139,0.95) 0%, rgba(246,194,139,0) 75%)'
                  : 'radial-gradient(circle, rgba(244,162,158,0.9) 0%, rgba(244,162,158,0) 75%)',
              }}
            />
          ))}
        </div>
      )}

      {/* Effect 4: Shimmering Star Rain */}
      {activeEffect === 'rain_stars' && (
        <div className="absolute inset-0 overflow-hidden">
          {RAIN_STARS.map((star, idx) => (
            <span
              key={idx}
              className="particle-gpu absolute -top-10 w-[1.5px] rounded-full"
              style={{
                left: star.left,
                height: `${star.length}px`,
                background: 'linear-gradient(to bottom, rgba(255,248,242,0), rgba(246,194,139,0.85))',
                animation: `starDrift ${star.duration} linear infinite`,
                animationDelay: star.delay,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
});
