import { useState } from 'react';
import { ArrowLeft, Loader2, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export function AdminLoginView() {
  const { status, session, authError, signIn, signOut } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || submitting) return;
    setSubmitting(true);
    try {
      await signIn(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#150b0f] text-tertiary">
        <div className="flex items-center gap-2 text-sm text-on-surface-variant">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <span>Đang kiểm tra phiên đăng nhập Admin...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#150b0f] px-4 py-8 text-on-surface">
      <div className="glass-panel w-full max-w-md space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/20 text-primary">
            {status === 'unauthorized' ? (
              <ShieldAlert className="h-5 w-5 text-rose-300" />
            ) : (
              <ShieldCheck className="h-5 w-5" />
            )}
          </div>
          <div>
            <h1 className="font-display text-xl font-semibold text-tertiary">
              Yêu Mỗi Ngày · Admin
            </h1>
            <p className="text-xs text-on-surface-variant">
              Cổng quản trị hệ thống, dữ liệu &amp; thông báo tự động
            </p>
          </div>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {authError}
          </div>
        )}

        {status === 'unauthorized' && session?.user ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3.5 text-xs text-on-surface-variant">
              Đang đăng nhập với: <strong className="text-tertiary">{session.user.email}</strong>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất &amp; thử tài khoản khác</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="block space-y-1 text-xs">
              <span className="text-on-surface-variant">Email Admin</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                aria-label="Email Admin"
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-on-surface-variant">Mật khẩu</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                aria-label="Mật khẩu Admin"
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-sm font-semibold text-on-primary shadow-md transition hover:brightness-105 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Đăng nhập Admin</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="border-t border-white/10 pt-4 text-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant transition hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Quay lại trang Yêu Mỗi Ngày</span>
          </a>
        </div>
      </div>
    </div>
  );
}
