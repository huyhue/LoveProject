import { useEffect } from 'react';
import { MessageCircleHeart, X } from 'lucide-react';
import { ChatThreadView } from './ChatThreadView';

export interface ChatDrawerProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function ChatDrawer({ isOpen, onClose }: ChatDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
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
      <div className="glass-panel flex h-full w-full flex-col border-l border-white/15 sm:max-w-md">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-primary">
              <MessageCircleHeart className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-tertiary">
                Góc Nhắn Nhủ Riêng
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                Trò chuyện thời gian thực giữa hai bạn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung chat"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface-variant transition hover:bg-white/15 hover:text-tertiary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ChatThreadView />
      </div>
    </div>
  );
}
