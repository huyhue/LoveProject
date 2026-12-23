import { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  ChevronRight,
  ExternalLink,
  FolderHeart,
  Heart,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Sparkles,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { AdminUserProfile } from '../context/AdminAuthContext';
import { AdminSpaceSummary } from '../services/adminApiClient';
import { AdminAiCopilotDrawer } from './AdminAiCopilotDrawer';
import { AdminCommandPalette } from './AdminCommandPalette';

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

const SIDEBAR_STORAGE_KEY = 'ymn_admin_sidebar_collapsed';
const THEME_STORAGE_KEY = 'ymn_admin_theme';

export interface AdminLayoutProps {
  readonly activeSection: AdminSectionId;
  readonly onSelectSection: (section: AdminSectionId) => void;
  readonly adminUser: AdminUserProfile;
  readonly accessToken?: string;
  readonly onSignOut: () => void;
  readonly spaces?: readonly AdminSpaceSummary[];
  readonly onSelectSpace?: (spaceId: string) => void;
  readonly breadcrumbDetail?: string;
  readonly children: React.ReactNode;
}

export function AdminLayout({
  activeSection,
  onSelectSection,
  adminUser,
  accessToken = '',
  onSignOut,
  spaces = [],
  onSelectSpace,
  breadcrumbDetail,
  children,
}: AdminLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const toggleTheme = () => {
    setThemeMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setCopilotOpen((prev) => !prev);
      } else if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeNav = ADMIN_NAV_ITEMS.find((i) => i.id === activeSection);

  const renderNavButtons = (isCollapsed: boolean) => (
    <nav aria-label="Điều hướng Admin" className="space-y-1">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            title={isCollapsed ? item.label : undefined}
            onClick={() => {
              onSelectSection(item.id);
              setMobileMenuOpen(false);
            }}
            className={`flex min-h-[40px] w-full items-center rounded-xl text-left text-xs font-medium transition ${
              isCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3.5'
            } ${
              active
                ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                : 'text-on-surface-variant hover:bg-white/5 hover:text-tertiary'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!isCollapsed && <span className="truncate">{item.label}</span>}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div
      className={`flex min-h-[100dvh] bg-[#13090d] text-on-surface ${
        themeMode === 'light' ? 'admin-theme-light' : ''
      }`}
    >
      {/* Desktop Collapsible CRM Sidebar */}
      <aside
        className={`hidden shrink-0 flex-col justify-between border-r border-white/10 bg-[#1a0d12] p-3 transition-all duration-200 lg:flex ${
          collapsed ? 'w-[74px]' : 'w-64 p-4'
        }`}
      >
        <div className="space-y-5">
          <div
            className={`flex items-center ${
              collapsed ? 'justify-center' : 'justify-between px-1'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/20 text-primary">
                <Heart className="h-4 w-4 fill-primary" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-tertiary">
                    Yêu Mỗi Ngày
                  </p>
                  <p className="text-[11px] text-secondary">Admin Portal</p>
                </div>
              )}
            </div>

            {!collapsed && (
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label="Thu gọn Sidebar"
                title="Thu gọn Sidebar"
                className="rounded-lg p-1.5 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            )}
          </div>

          {collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label="Mở rộng Sidebar"
              title="Mở rộng Sidebar"
              className="flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/5 py-2 text-on-surface-variant hover:text-tertiary"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          {renderNavButtons(collapsed)}
        </div>

        <div className="space-y-2.5 border-t border-white/10 pt-3">
          {!collapsed && (
            <div className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-xs">
              <p className="truncate font-medium text-tertiary">{adminUser.email}</p>
              <span className="mt-1 inline-block rounded-full bg-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {adminUser.role === 'super_admin' ? 'Super Admin' : 'Operator'}
              </span>
            </div>
          )}

          <a
            href="/"
            title={collapsed ? 'Mở trang chính' : undefined}
            className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-on-surface-variant transition hover:text-tertiary`}
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Mở trang chính</span>}
          </a>

          <button
            type="button"
            onClick={onSignOut}
            title={collapsed ? 'Đăng xuất' : undefined}
            className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-[#1a0d12]/85 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu Admin"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-tertiary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <div className="hidden items-center gap-1 text-[11px] text-on-surface-variant sm:flex">
                <span>CRM</span>
                <ChevronRight className="h-3 w-3 opacity-60" />
                <span className="text-tertiary/90">{activeNav?.label ?? 'Admin'}</span>
                {breadcrumbDetail && (
                  <>
                    <ChevronRight className="h-3 w-3 opacity-60" />
                    <span className="truncate font-medium text-primary">{breadcrumbDetail}</span>
                  </>
                )}
              </div>
              <h2 className="truncate font-display text-base font-semibold text-tertiary">
                {activeNav?.label ?? 'Admin'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              aria-label="Mở AI Copilot"
              title="Mở Gemini AI Copilot (Ctrl+J)"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-primary/35 bg-primary/15 px-3 text-xs font-medium text-primary transition hover:bg-primary/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">AI Copilot</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Mở tìm kiếm nhanh"
              className="inline-flex min-h-[36px] items-center gap-2 rounded-xl border border-white/15 bg-black/30 px-3 text-xs text-on-surface-variant transition hover:border-primary/40 hover:text-tertiary"
            >
              <Search className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Tìm nhanh...</span>
              <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-on-surface-variant md:inline-block">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Chuyển giao diện Sáng/Tối"
              title={themeMode === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-black/30 text-on-surface-variant transition hover:border-primary/40 hover:text-tertiary"
            >
              {themeMode === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-primary" />
              )}
            </button>

            <div className="flex items-center gap-2 lg:hidden">
              <span className="hidden max-w-[120px] truncate text-xs text-on-surface-variant sm:inline">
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
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-tertiary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderNavButtons(false)}
            </div>

            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="truncate text-xs text-on-surface-variant">{adminUser.email}</p>
              <a
                href="/"
                className="flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-tertiary"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Mở trang chính</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <AdminCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectSection={onSelectSection}
        onOpenAiCopilot={() => setCopilotOpen(true)}
        spaces={spaces}
        onSelectSpace={onSelectSpace}
      />

      {accessToken && (
        <AdminAiCopilotDrawer
          open={copilotOpen}
          accessToken={accessToken}
          activeSection={activeSection}
          onClose={() => setCopilotOpen(false)}
          onSelectSection={onSelectSection}
        />
      )}
    </div>
  );
}
