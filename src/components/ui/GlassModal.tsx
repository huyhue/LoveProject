import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export interface GlassModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly headerExtra?: React.ReactNode;
  readonly maxWidthClass?: string;
  readonly children: React.ReactNode;
}

export function GlassModal({
  isOpen,
  onClose,
  title,
  subtitle,
  headerExtra,
  maxWidthClass = 'max-w-5xl',
  children,
}: GlassModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0d0609]/65 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`glass-panel animate-fade-in-scale flex max-h-[92dvh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-3xl sm:rounded-modal`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/25 sm:hidden" aria-hidden="true" />
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-7 sm:py-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-tertiary sm:text-2xl">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-on-surface-variant sm:text-sm">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {headerExtra}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface transition hover:bg-white/15 active:scale-95"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="warm-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">{children}</div>
      </div>
    </div>
  );
}
