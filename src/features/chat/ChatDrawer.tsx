import { useEffect, useState } from 'react';
import { MessageCircleHeart, X } from 'lucide-react';
import { ChatThreadView } from './ChatThreadView';

export interface ChatDrawerProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function ChatDrawer({ isOpen, onClose }: ChatDrawerProps) {
  const [viewportHeight, setViewportHeight] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const syncViewport = () => {
      if (window.visualViewport) {
        setViewportHeight(Math.round(window.visualViewport.height));
      }
    };
    syncViewport();

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    window.visualViewport?.addEventListener('resize', syncViewport);
    return () => {
      document.body.style.overflow = prevOverflow;
      setViewportHeight(null);
      window.removeEventListener('keydown', handleEsc);
      window.visualViewport?.removeEventListener('resize', syncViewport);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Trò chuyện riêng tư"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="glass-panel flex h-[100dvh] max-h-[100dvh] w-full flex-col border-l border-white/15 sm:max-w-md"
        style={{
          ...(viewportHeight ? { height: `${viewportHeight}px`, maxHeight: `${viewportHeight}px` } : {}),
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 pb-3"
          style={{ paddingTop: 'max(0.875rem, env(safe-area-inset-top))' }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary">
              <MessageCircleHeart className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-tertiary">
                Góc Nhắn Nhủ Riêng
              </h2>
              <p className="truncate text-[11px] text-on-surface-variant">
                Trò chuyện thời gian thực giữa hai bạn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung chat"
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-tertiary transition hover:bg-white/20 active:scale-95 sm:w-10 sm:justify-center sm:px-0"
          >
            <X className="h-4 w-4" />
            <span className="sm:hidden">Đóng</span>
          </button>
        </div>

        <ChatThreadView />
      </div>
    </div>
  );
}
