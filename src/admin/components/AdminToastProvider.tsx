import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type AdminToastType = 'success' | 'error' | 'info';

export interface AdminToastInput {
  type: AdminToastType;
  title: string;
  description?: string;
}

interface AdminToastItem extends AdminToastInput {
  id: string;
}

interface AdminToastContextValue {
  showToast: (toast: AdminToastInput) => void;
}

const AdminToastContext = createContext<AdminToastContextValue | null>(null);

export function AdminToastProvider({ children }: { readonly children: React.ReactNode }) {
  const [toasts, setToasts] = useState<AdminToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: AdminToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => {
        dismiss(id);
      }, 4200);
    },
    [dismiss],
  );

  return (
    <AdminToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Thông báo hệ thống Admin"
        className="pointer-events-none fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const isSuccess = item.type === 'success';
          const isError = item.type === 'error';
          return (
            <div
              key={item.id}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-xl transition ${
                isSuccess
                  ? 'border-emerald-400/35 bg-[#0f241d]/95 text-emerald-100'
                  : isError
                    ? 'border-rose-400/35 bg-[#2a1118]/95 text-rose-100'
                    : 'border-white/15 bg-[#1e1015]/95 text-tertiary'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
              ) : isError ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-semibold">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-[11px] opacity-85">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Đóng thông báo"
                className="rounded-lg p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </AdminToastContext.Provider>
  );
}

export function useAdminToast(): AdminToastContextValue {
  const ctx = useContext(AdminToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
    };
  }
  return ctx;
}
