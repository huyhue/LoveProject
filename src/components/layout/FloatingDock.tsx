import {
  AlarmClock,
  BookHeart,
  HeartHandshake,
  Music2,
  Palette,
  Pause,
  Play,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { ActivePanel } from '../../types/app';

export interface FloatingDockProps {
  readonly activePanel: ActivePanel;
  readonly onSelectPanel: (panel: ActivePanel) => void;
  readonly trackTitle: string;
  readonly isYouTubePlaying: boolean;
  readonly onToggleYouTubePlay: () => void;
  readonly onNextTrack?: () => void;
}

const DESKTOP_NAV_ITEMS: {
  id: Exclude<ActivePanel, 'none' | 'settings'>;
  label: string;
  icon: typeof HeartHandshake;
}[] = [
  { id: 'daily_care', label: 'Lời nhắn & Checklist', icon: HeartHandshake },
  { id: 'reminders', label: 'Nhắc nhở', icon: AlarmClock },
  { id: 'music_theme', label: 'Âm nhạc', icon: Music2 },
  { id: 'memory_jar', label: 'Kỷ niệm & Love Jar', icon: BookHeart },
];

const MOBILE_NAV_ITEMS: {
  id: Exclude<ActivePanel, 'none' | 'settings'>;
  shortLabel: string;
  icon: typeof HeartHandshake;
}[] = [
  { id: 'daily_care', shortLabel: 'Lời nhắn', icon: HeartHandshake },
  { id: 'reminders', shortLabel: 'Nhắc nhở', icon: AlarmClock },
  { id: 'music_theme', shortLabel: 'Nhạc & Nền', icon: Music2 },
  { id: 'memory_jar', shortLabel: 'Love Jar', icon: BookHeart },
];

export function FloatingDock({
  activePanel,
  onSelectPanel,
  trackTitle,
  isYouTubePlaying,
  onToggleYouTubePlay,
  onNextTrack,
}: FloatingDockProps) {
  return (
    <div
      className="relative z-20 mx-auto w-full max-w-5xl px-3 pb-3 sm:px-6 sm:pb-6"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      {/* Desktop Floating Pill Dock */}
      <div className="hidden justify-center md:flex">
        <nav
          aria-label="Thanh điều hướng nhanh"
          className="glass-panel flex items-center gap-2 rounded-full px-4 py-2"
        >
          {/* Mini-player */}
          <div className="flex items-center gap-2 pr-2">
            <button
              type="button"
              onClick={onToggleYouTubePlay}
              aria-label={isYouTubePlaying ? 'Tạm dừng nhạc' : 'Phát nhạc'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow-md transition hover:brightness-105 active:scale-95"
            >
              {isYouTubePlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
            </button>
            <div className="max-w-[165px]">
              <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-secondary">
                <Sparkles className="h-2.5 w-2.5" />
                <span>{isYouTubePlaying ? 'Đang phát' : 'Sẵn sàng'}</span>
              </div>
              <p className="truncate text-xs font-medium text-tertiary">{trackTitle}</p>
            </div>
            {onNextTrack && (
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Chuyển bài tiếp theo"
                title="Bài tiếp theo"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition hover:bg-white/10 hover:text-tertiary active:scale-95"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="h-7 w-px bg-white/15" />

          {/* Navigation Triggers */}
          <div className="flex items-center gap-1">
            {DESKTOP_NAV_ITEMS.map((item) => {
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

      {/* Mobile Slim Mini-Player + 4-column Bottom Bar */}
      <div className="flex flex-col gap-2 md:hidden">
        <div className="glass-card flex items-center justify-between gap-2.5 rounded-full px-2.5 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleYouTubePlay}
              aria-label={isYouTubePlaying ? 'Tạm dừng' : 'Phát nhạc'}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow"
            >
              {isYouTubePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-tertiary">{trackTitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {onNextTrack && (
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Bài tiếp theo"
                className="flex h-8 w-8 items-center justify-center rounded-full text-on-surface-variant hover:bg-white/10"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectPanel('music_theme')}
              aria-label="Mở trình phát & không gian"
              className="flex h-8 w-8 items-center justify-center rounded-full text-secondary hover:bg-white/10"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <nav
          aria-label="Điều hướng di động"
          className="glass-panel grid grid-cols-4 gap-1 rounded-2xl p-1"
        >
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPanel(item.id)}
                className={`flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-medium transition ${
                  isActive ? 'bg-primary/25 text-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
