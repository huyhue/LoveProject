import { BookHeart, CloudRain, HeartHandshake, Music2, Palette, Pause, Play, Sparkles } from 'lucide-react';
import { ActivePanel } from '../../types/app';

export interface FloatingDockProps {
  readonly activePanel: ActivePanel;
  readonly onSelectPanel: (panel: ActivePanel) => void;
  readonly trackTitle: string;
  readonly isYouTubePlaying: boolean;
  readonly onToggleYouTubePlay: () => void;
  readonly isRainActive: boolean;
  readonly onToggleRainQuick: () => void;
}

const NAV_ITEMS: { id: Exclude<ActivePanel, 'none' | 'settings'>; label: string; shortLabel: string; icon: typeof HeartHandshake }[] = [
  { id: 'daily_care', label: 'Lời nhắn & Checklist', shortLabel: 'Lời nhắn', icon: HeartHandshake },
  { id: 'music_theme', label: 'Nhạc & Âm thanh', shortLabel: 'Âm nhạc', icon: Music2 },
  { id: 'memory_jar', label: 'Kỷ niệm & Love Jar', shortLabel: 'Love Jar', icon: BookHeart },
];

export function FloatingDock({
  activePanel,
  onSelectPanel,
  trackTitle,
  isYouTubePlaying,
  onToggleYouTubePlay,
  isRainActive,
  onToggleRainQuick,
}: FloatingDockProps) {
  return (
    <div className="relative z-20 mx-auto w-full max-w-5xl px-4 pb-4 sm:px-6 sm:pb-6">
      {/* Desktop Floating Pill Dock */}
      <div className="hidden justify-center md:flex">
        <nav
          aria-label="Thanh điều hướng nhanh"
          className="glass-panel flex items-center gap-2 rounded-full px-4 py-2"
        >
          {/* Mini-player */}
          <div className="flex items-center gap-2.5 pr-2">
            <button
              type="button"
              onClick={onToggleYouTubePlay}
              aria-label={isYouTubePlaying ? 'Tạm dừng nhạc' : 'Phát nhạc'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-md transition hover:brightness-105 active:scale-95"
            >
              {isYouTubePlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
            </button>
            <div className="max-w-[155px]">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                <Sparkles className="h-2.5 w-2.5" />
                <span>{isYouTubePlaying ? 'Đang phát' : 'Sẵn sàng'}</span>
              </div>
              <p className="truncate text-xs font-medium text-tertiary">{trackTitle}</p>
            </div>
            <button
              type="button"
              onClick={onToggleRainQuick}
              title={isRainActive ? 'Tắt tiếng mưa rơi' : 'Bật tiếng mưa rơi thư giãn'}
              aria-label="Bật tắt tiếng mưa rơi"
              className={`flex h-9 w-9 items-center justify-center rounded-full border transition active:scale-95 ${
                isRainActive
                  ? 'border-secondary/60 bg-secondary/20 text-secondary'
                  : 'border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <CloudRain className="h-4 w-4" />
            </button>
          </div>

          <div className="h-7 w-px bg-white/15" />

          {/* Navigation Triggers */}
          <div className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePanel === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPanel(item.id)}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 ${
                    isActive
                      ? 'bg-primary/25 text-primary ring-1 ring-primary/40'
                      : 'text-on-surface hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onSelectPanel('music_theme')}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-on-surface transition hover:bg-white/10 active:scale-95"
            >
              <Palette className="h-4 w-4 shrink-0 text-secondary" />
              <span>Không gian</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Mobile Mini-Player + Bottom Bar */}
      <div className="flex flex-col gap-2.5 md:hidden">
        <div className="glass-card flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleRainQuick}
              aria-label="Bật tắt tiếng mưa"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                isRainActive
                  ? 'border-secondary/60 bg-secondary/20 text-secondary'
                  : 'border-white/10 bg-white/5 text-on-surface-variant'
              }`}
            >
              <CloudRain className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-tertiary">{trackTitle}</p>
              <p className="text-[11px] text-on-surface-variant">
                {isYouTubePlaying ? 'Đang phát từ YouTube' : 'Bấm Play để nghe nhạc'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleYouTubePlay}
            aria-label={isYouTubePlaying ? 'Tạm dừng' : 'Phát nhạc'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow"
          >
            {isYouTubePlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
          </button>
        </div>

        <nav
          aria-label="Điều hướng di động"
          className="glass-panel grid grid-cols-4 gap-1 rounded-2xl p-1.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPanel(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-medium transition ${
                  isActive ? 'bg-primary/25 text-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onSelectPanel('music_theme')}
            className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-medium text-on-surface-variant transition hover:text-tertiary"
          >
            <Palette className="h-4 w-4" />
            <span>Không gian</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
