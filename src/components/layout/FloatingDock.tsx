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
  readonly hasActiveWatchParty?: boolean;
  readonly onToggleYouTubePlay: () => void;
  readonly onNextTrack?: () => void;
}

const DESKTOP_NAV_ITEMS: {
  id: Exclude<ActivePanel, 'none' | 'settings' | 'wheel'>;
  label: string;
  icon: typeof HeartHandshake;
}[] = [
  { id: 'daily_care', label: 'Lời nhắn & Checklist', icon: HeartHandshake },
  { id: 'reminders', label: 'Nhắc nhở', icon: AlarmClock },
  { id: 'memory_jar', label: 'Kỷ niệm & Love Jar', icon: BookHeart },
  { id: 'space_album', label: 'Không gian', icon: Palette },
  { id: 'music_watch', label: 'Giải trí', icon: Music2 },
];

const MOBILE_NAV_ITEMS: {
  id: Exclude<ActivePanel, 'none' | 'settings' | 'wheel'>;
  shortLabel: string;
  icon: typeof HeartHandshake;
}[] = [
  { id: 'daily_care', shortLabel: 'Lời nhắn', icon: HeartHandshake },
  { id: 'reminders', shortLabel: 'Nhắc nhở', icon: AlarmClock },
  { id: 'memory_jar', shortLabel: 'Kỷ niệm', icon: BookHeart },
  { id: 'space_album', shortLabel: 'Không gian', icon: Palette },
  { id: 'music_watch', shortLabel: 'Giải trí', icon: Music2 },
];

export function FloatingDock({
  activePanel,
  onSelectPanel,
  trackTitle,
  isYouTubePlaying,
  hasActiveWatchParty = false,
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
            <div className="max-w-[155px]">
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
                  className={`relative inline-flex min-h-[40px] items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 ${
                    isActive
                      ? 'bg-primary/25 text-primary ring-1 ring-primary/40'
                      : 'text-on-surface hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'music_watch' && hasActiveWatchParty && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Mobile Compact Dock (Mini-player only shown when playing) */}
      <div className="flex flex-col gap-2 md:hidden">
        {isYouTubePlaying && (
          <div className="glass-card flex items-center justify-between gap-2.5 rounded-full px-2.5 py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={onToggleYouTubePlay}
                aria-label="Tạm dừng nhạc"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary shadow"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-tertiary">{trackTitle}</p>
              </div>
            </div>

            {onNextTrack && (
              <button
                type="button"
                onClick={onNextTrack}
                aria-label="Bài tiếp theo"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-on-surface-variant hover:bg-white/10"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <nav
          aria-label="Điều hướng di động"
          className="glass-panel grid grid-cols-5 gap-1 rounded-2xl p-1"
        >
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePanel === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPanel(item.id)}
                className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-medium transition ${
                  isActive ? 'bg-primary/25 text-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="max-w-full truncate">{item.shortLabel}</span>
                {item.id === 'music_watch' && hasActiveWatchParty && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 top-2 h-1.5 w-1.5 rounded-full bg-emerald-400"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
