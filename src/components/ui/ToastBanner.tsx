import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastMessage } from '../../context/LoveAppContext';

export interface ToastBannerProps {
  readonly toast: ToastMessage | null;
  readonly onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const icon =
    toast.type === 'success' ? (
      <CheckCircle2 className="h-4 w-4 shrink-0 text-mint-soft" />
    ) : toast.type === 'error' ? (
      <AlertCircle className="h-4 w-4 shrink-0 text-error" />
    ) : (
      <Info className="h-4 w-4 shrink-0 text-secondary" />
    );

  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[60] w-[calc(100%-2rem)] max-w-md -translate-x-1/2">
      <div
        role="status"
        className="glass-panel pointer-events-auto flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm text-tertiary shadow-2xl"
      >
        <div className="flex items-center gap-2.5">
          {icon}
          <span>{toast.text}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="rounded-full p-1 text-on-surface-variant transition hover:bg-white/10 hover:text-tertiary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
