import { CURATED_THEMES } from '../../services/seedData';
import { ThemeConfig } from '../../types/app';

export interface AmbientBackgroundProps {
  readonly theme: ThemeConfig;
}

const PARTICLES = [
  { left: '12%', top: '26%', size: 6, delay: '0s', duration: '7s', warm: true },
  { left: '28%', top: '70%', size: 4, delay: '1.2s', duration: '8.5s', warm: false },
  { left: '46%', top: '18%', size: 5, delay: '2.1s', duration: '6.5s', warm: true },
  { left: '64%', top: '82%', size: 5, delay: '0.6s', duration: '9s', warm: false },
  { left: '76%', top: '24%', size: 6, delay: '1.8s', duration: '7.4s', warm: true },
  { left: '86%', top: '62%', size: 4, delay: '2.9s', duration: '8.2s', warm: false },
  { left: '19%', top: '52%', size: 3, delay: '3.4s', duration: '7.8s', warm: true },
  { left: '55%', top: '44%', size: 4, delay: '1.5s', duration: '9.5s', warm: false },
];

export function AmbientBackground({ theme }: AmbientBackgroundProps) {
  const curated = CURATED_THEMES.find((t) => t.id === theme.activeTheme) ?? CURATED_THEMES[0];
  const bgUrl =
    theme.activeTheme === 'custom' && theme.customBackgroundBase64
      ? theme.customBackgroundBase64
      : curated.imageUrl;

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-background" aria-hidden="true">
      <div
        className="absolute inset-0 scale-105 bg-cover bg-center transition-all duration-700"
        style={{
          backgroundImage: `url(${bgUrl})`,
          filter: `blur(${theme.blurAmount}px) saturate(1.1)`,
        }}
      />

      {/* Atmospheric gradient scrim + user-adjustable dimmer */}
      <div className={`absolute inset-0 bg-gradient-to-b ${curated.accentHint}`} />
      <div
        className="absolute inset-0 bg-[#150b0f] transition-opacity duration-300"
        style={{ opacity: theme.dimmerOpacity }}
      />

      {/* Floating warm fireflies */}
      {theme.enableParticles && (
        <div className="absolute inset-0">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="animate-float-slow absolute rounded-full"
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
                boxShadow: p.warm
                  ? '0 0 12px rgba(246, 194, 139, 0.55)'
                  : '0 0 12px rgba(244, 162, 158, 0.45)',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
