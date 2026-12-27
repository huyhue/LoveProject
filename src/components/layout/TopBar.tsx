import { memo } from 'react';
import {
  CalendarDays,
  CloudOff,
  Eye,
  Heart,
  Lock,
  LockOpen,
  MessageCircleHeart,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { SyncStatus } from '../../context/LoveAppContext';
import { PersonaId } from '../../types/app';

export interface TopBarProps {
  readonly partnerAName: string;
  readonly partnerBName: string;
  readonly isUnlocked: boolean;
  readonly syncStatus?: SyncStatus;
  readonly activePersona: PersonaId;
  readonly unreadChatCount?: number;
  readonly isPartnerOnline?: boolean;
  readonly onOpenUnlock: () => void;
  readonly onLock: () => void;
  readonly onOpenChat?: () => void;
  readonly onOpenSettings: () => void;
}

export const TopBar = memo(function TopBar({
  partnerAName,
  partnerBName,
  isUnlocked,
  syncStatus = 'synced',
  activePersona,
  unreadChatCount = 0,
  isPartnerOnline = false,
  onOpenUnlock,
  onLock,
  onOpenChat,
  onOpenSettings,
}: TopBarProps) {
  return (
    <header
      className="relative z-20 mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 sm:pt-6"
      style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
    >
      <div className="glass-card flex items-center justify-between gap-2 rounded-full px-3 py-2 sm:px-5 sm:py-2.5">
        {/* Brand */}
        <div className="flex min-w-0 items-center gap-2">
          <a
            href="/schedule"
            title="Mở Lịch làm việc"
            aria-label="Mở Lịch làm việc"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-on-surface-variant transition hover:border-primary/40 hover:bg-primary/15 hover:text-primary"
          >
            <CalendarDays className="h-4 w-4" />
          </a>
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary shadow-[0_0_18px_rgba(244,162,158,0.3)]">
            <Heart className="h-4 w-4 fill-primary/80 text-primary" />
            <span
              aria-hidden="true"
              title={
                syncStatus === 'synced'
                  ? 'Đã đồng bộ Supabase'
                  : syncStatus === 'syncing'
                    ? 'Đang đồng bộ'
                    : 'Ngoại tuyến'
              }
              className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-[#24151b] lg:hidden ${
                syncStatus === 'synced'
                  ? 'bg-mint-soft'
                  : syncStatus === 'syncing'
                    ? 'animate-pulse bg-secondary'
                    : 'bg-white/40'
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 truncate font-display text-sm font-semibold text-tertiary sm:text-base">
              <span className="truncate">Yêu Mỗi Ngày</span>
              <span className="hidden text-secondary sm:inline">·</span>
              <span className="hidden truncate font-sans text-xs font-normal text-on-surface-variant sm:inline">
                {partnerAName} &amp; {partnerBName}
              </span>
            </div>
            <p className="truncate text-[10px] text-on-surface-variant sm:hidden">
              {partnerAName} &amp; {partnerBName}
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <span
            title={
              syncStatus === 'synced'
                ? 'Đã đồng bộ Supabase Realtime'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ với Supabase...'
                  : 'Đang dùng bộ nhớ đệm ngoại tuyến'
            }
            className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-on-surface-variant lg:inline-flex"
          >
            {syncStatus === 'synced' ? (
              <>
                <span className="h-2 w-2 rounded-full bg-mint-soft" aria-hidden="true" />
                <span className="text-tertiary">Đã đồng bộ</span>
              </>
            ) : syncStatus === 'syncing' ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-secondary" />
                <span>Đang đồng bộ</span>
              </>
            ) : (
              <>
                <CloudOff className="h-3.5 w-3.5 text-on-surface-variant" />
                <span>Offline</span>
              </>
            )}
          </span>
          {!isUnlocked ? (
            <>
              <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-on-surface-variant md:inline-flex">
                <Eye className="h-3.5 w-3.5" />
                Chế độ xem
              </span>
              <button
                type="button"
                onClick={onOpenUnlock}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-3.5 py-1.5 text-xs font-semibold text-on-primary shadow-[0_4px_20px_rgba(244,162,158,0.35)] transition hover:brightness-105 active:scale-95 sm:px-4"
              >
                <LockOpen className="h-3.5 w-3.5" />
                <span>Mở khóa viết</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onLock}
              aria-label={`Đang đăng nhập: ${activePersona === 'gia_huy' ? partnerAName : partnerBName}. Bấm để khóa lại`}
              title="Bấm để khóa lại hoặc đổi người"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold shadow-sm transition hover:brightness-105 active:scale-95 sm:min-h-[40px] sm:px-3.5 sm:text-xs ${
                activePersona === 'gia_huy'
                  ? 'bg-primary text-on-primary'
                  : 'bg-secondary text-on-secondary'
              }`}
            >
              <Heart className="h-3 w-3 fill-current" />
              <span>{activePersona === 'gia_huy' ? partnerAName : partnerBName}</span>
              <span aria-hidden="true" className="mx-0.5 h-3 w-px bg-current/25" />
              <Lock className="h-3 w-3 opacity-85" />
            </button>
          )}

          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              aria-label="Mở trò chuyện riêng"
              title="Trò chuyện riêng"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-on-surface transition hover:bg-white/20 active:scale-95"
            >
              <MessageCircleHeart className="h-4 w-4 text-primary" />
              {unreadChatCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              ) : (
                isPartnerOnline && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 right-1 h-2 w-2 rounded-full border border-[#24151b] bg-emerald-400"
                  />
                )
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Cài đặt không gian"
            title="Cài đặt"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-on-surface transition hover:bg-white/20 active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
});
