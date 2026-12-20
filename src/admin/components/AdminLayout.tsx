import { useState } from 'react';
import {
  Activity,
  Bell,
  ExternalLink,
  FolderHeart,
  Heart,
  LogOut,
  Menu,
  ScrollText,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AdminUserProfile } from '../context/AdminAuthContext';

export type AdminSectionId =
  | 'overview'
  | 'spaces'
  | 'content'
  | 'expenses'
  | 'notifications'
  | 'audit';

export const ADMIN_NAV_ITEMS: ReadonlyArray<{
  id: AdminSectionId;
  label: string;
  icon: typeof Activity;
}> = [
  { id: 'overview', label: 'Tổng quan & Health', icon: Activity },
  { id: 'spaces', label: 'Không gian cặp đôi', icon: Users },
  { id: 'content', label: 'Nội dung & Media', icon: FolderHeart },
  { id: 'expenses', label: 'Chi tiêu & Recap', icon: Wallet },
  { id: 'notifications', label: 'Thông báo & Cron', icon: Bell },
  { id: 'audit', label: 'Nhật ký Audit', icon: ScrollText },
];

export interface AdminLayoutProps {
  readonly activeSection: AdminSectionId;
  readonly onSelectSection: (section: AdminSectionId) => void;
  readonly adminUser: AdminUserProfile;
  readonly onSignOut: () => void;
  readonly children: React.ReactNode;
}

export function AdminLayout({
  activeSection,
  onSelectSection,
  adminUser,
  onSignOut,
  children,
}: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navButtons = (
    <nav aria-label="Điều hướng Admin" className="space-y-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection(item.id);
              setMobileMenuOpen(false);
            }}
            className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3.5 text-left text-xs font-medium transition ${
              active
                ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                : 'text-on-surface-variant hover:bg-white/5 hover:text-tertiary'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#13090d] text-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#1a0d12] p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <Heart className="h-4 w-4 fill-primary" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-tertiary">
                Yêu Mỗi Ngày
              </p>
              <p className="text-[11px] text-secondary">Admin Portal</p>
            </div>
          </div>
          {navButtons}
        </div>

        <div className="space-y-3 border-t border-white/10 pt-4">
          <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-xs">
            <p className="truncate font-medium text-tertiary">{adminUser.email}</p>
            <span className="mt-1 inline-block rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary">
              {adminUser.role === 'super_admin' ? 'Super Admin' : 'Operator'}
            </span>
          </div>

          <a
            href="/"
            className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-on-surface-variant transition hover:text-tertiary"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Mở trang chính</span>
          </a>

          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#1a0d12]/80 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu Admin"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-tertiary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h2 className="font-display text-base font-semibold text-tertiary">
              {ADMIN_NAV_ITEMS.find((i) => i.id === activeSection)?.label ?? 'Admin'}
            </h2>
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <span className="max-w-[140px] truncate text-xs text-on-surface-variant">
              {adminUser.email}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Đăng xuất Admin"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/25 bg-rose-500/10 text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="flex w-72 flex-col justify-between border-r border-white/15 bg-[#1a0d12] p-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-semibold text-tertiary">
                  Admin Menu
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu Admin"
                  className="rounded-lg p-1.5 text-on-surface-variant hover:text-tertiary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {navButtons}
            </div>

            <a
              href="/"
              className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-tertiary"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Mở trang chính</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
