import { useEffect, useState } from 'react';
import {
  BarChart3,
  BellRing,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  ExternalLink,
  Menu,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { ScheduleSyncStatus } from '../services/scheduleSyncService';

export type ScheduleSectionId = 'calendar' | 'summary' | 'debts' | 'assistant';

export const SCHEDULE_NAV_ITEMS: ReadonlyArray<{
  id: ScheduleSectionId;
  label: string;
  icon: typeof CalendarDays;
}> = [
  { id: 'calendar', label: 'Lịch làm việc', icon: CalendarDays },
  { id: 'summary', label: 'Thống kê giờ làm', icon: BarChart3 },
  { id: 'debts', label: 'Sổ nợ đồng nghiệp', icon: Wallet },
  { id: 'assistant', label: 'Hỏi đáp Gemini AI', icon: Sparkles },
];

export interface ScheduleLayoutProps {
  readonly activeSection: ScheduleSectionId;
  readonly onSelectSection: (section: ScheduleSectionId) => void;
  readonly selectedYear?: number;
  readonly onSelectYear?: (year: number) => void;
  readonly selectedMonth: number;
  readonly onSelectMonth: (month: number) => void;
  readonly onOpenAnchorSettings?: () => void;
  readonly onExportJson: () => void;
  readonly onImportJson: (file: File) => void;
  readonly syncStatus?: ScheduleSyncStatus;
  readonly onSyncNow?: () => void;
  readonly onTestDailyNotify?: () => void;
  readonly testingDailyNotify?: boolean;
  readonly pushEnabled?: boolean;
  readonly pushBusy?: boolean;
  readonly onEnablePush?: () => void;
  readonly children: React.ReactNode;
}

export function ScheduleLayout({
  activeSection,
  onSelectSection,
  selectedYear = 2027,
  onSelectYear,
  selectedMonth,
  onSelectMonth,
  onOpenAnchorSettings,
  syncStatus = 'synced',
  onSyncNow,
  onTestDailyNotify,
  testingDailyNotify = false,
  pushEnabled = false,
  pushBusy = false,
  onEnablePush,
  children,
}: ScheduleLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeNav = SCHEDULE_NAV_ITEMS.find((i) => i.id === activeSection);

  const navButtons = (
    <nav aria-label="Điều hướng Lịch 2027" className="space-y-1">
      {SCHEDULE_NAV_ITEMS.map((item) => {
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

  const sidebarFooter = (
    <div className="space-y-2 border-t border-white/10 pt-3">
      {onTestDailyNotify && (
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-2.5 text-[11px]">
          <div className="flex items-center gap-1.5 font-semibold text-emerald-200">
            <BellRing className="h-3.5 w-3.5 shrink-0" />
            <span>Tự động báo 07:00 sáng</span>
          </div>
          <div className="mt-2 space-y-1.5">
            {onEnablePush && (
              <button
                type="button"
                disabled={pushBusy || pushEnabled}
                onClick={() => {
                  onEnablePush();
                  setMobileMenuOpen(false);
                }}
                className={`flex min-h-[30px] w-full items-center justify-center rounded-lg border px-2 text-[11px] font-medium transition disabled:opacity-75 ${
                  pushEnabled
                    ? 'border-emerald-400/40 bg-emerald-500/25 text-emerald-100'
                    : 'border-primary/40 bg-primary/20 text-tertiary hover:bg-primary/30'
                }`}
              >
                {pushBusy
                  ? 'Đang bật Web Push...'
                  : pushEnabled
                    ? 'Đã bật Web Push trên máy này'
                    : 'Bật Web Push nhắc trước ca'}
              </button>
            )}
            <button
              type="button"
              disabled={testingDailyNotify}
              onClick={() => {
                onTestDailyNotify();
                setMobileMenuOpen(false);
              }}
              className="flex min-h-[30px] w-full items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-500/20 px-2 text-[11px] font-medium text-emerald-100 transition hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {testingDailyNotify ? 'Đang gửi thử...' : 'Gửi thử thông báo'}
            </button>
          </div>
        </div>
      )}

      {onOpenAnchorSettings && (
        <button
          type="button"
          onClick={() => {
            onOpenAnchorSettings();
            setMobileMenuOpen(false);
          }}
          className="flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary/15 px-3 text-xs font-medium text-primary transition hover:bg-primary/25"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Cài đặt mốc 2027</span>
        </button>
      )}

      <a
        href="/"
        className="flex min-h-[34px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/25 px-3 text-[11px] text-on-surface-variant hover:text-tertiary"
      >
        <ExternalLink className="h-3 w-3" />
        <span>Về Yêu Mỗi Ngày</span>
      </a>
    </div>
  );

  return (
    <div className="flex min-h-[100dvh] bg-[#13090d] text-on-surface">

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#1a0d12] p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-tertiary">
                Lịch Làm Việc {selectedYear}
              </p>
              <p className="text-[11px] text-secondary">ONDA &amp; ROHA Spa</p>
            </div>
          </div>
          {navButtons}
        </div>
        {sidebarFooter}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#1a0d12]/85 px-4 py-3 backdrop-blur-md lg:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu Lịch 2027"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-tertiary lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <p className="hidden text-[11px] text-on-surface-variant sm:block">
                Workspace Vợ GiaHuy
              </p>
              <h1 className="font-display text-base font-semibold text-tertiary">
                {activeSection === 'calendar'
                  ? `Lịch làm việc ${selectedYear}`
                  : (activeNav?.label ?? `Lịch làm việc ${selectedYear}`)}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onSyncNow && (
              <button
                type="button"
                onClick={onSyncNow}
                title="Đồng bộ dữ liệu lịch lên Cloud"
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 text-[11px] font-medium transition ${
                  syncStatus === 'offline'
                    ? 'border-amber-400/35 bg-amber-400/15 text-amber-200'
                    : syncStatus === 'pending'
                      ? 'border-primary/40 bg-primary/15 text-primary'
                      : syncStatus === 'error'
                        ? 'border-rose-400/35 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                }`}
              >
                {syncStatus === 'offline' ? (
                  <CloudOff className="h-3.5 w-3.5" />
                ) : syncStatus === 'syncing' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Cloud className="h-3.5 w-3.5" />
                )}
                <span>
                  {syncStatus === 'offline'
                    ? 'Offline · Lưu cục bộ'
                    : syncStatus === 'syncing'
                      ? 'Đang đồng bộ...'
                      : syncStatus === 'pending'
                        ? 'Chờ đồng bộ'
                        : syncStatus === 'error'
                          ? 'Lỗi đồng bộ · Thử lại'
                          : 'Đã đồng bộ'}
                </span>
              </button>
            )}

            {onSelectYear && (
              <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-black/40 px-1.5 py-0.5">
                <button
                  type="button"
                  disabled={selectedYear <= 2027}
                  onClick={() => onSelectYear(Math.max(2027, selectedYear - 1))}
                  aria-label="Năm trước"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary hover:bg-white/10 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[44px] text-center text-xs font-bold tabular-nums text-primary">
                  {selectedYear}
                </span>
                <button
                  type="button"
                  onClick={() => onSelectYear(selectedYear + 1)}
                  aria-label="Năm sau"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-tertiary hover:bg-white/10"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {activeSection === 'calendar' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={selectedMonth <= 1}
                onClick={() => onSelectMonth(Math.max(1, selectedMonth - 1))}
                aria-label="Tháng trước"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/30 text-tertiary hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <select
                value={selectedMonth}
                onChange={(e) => onSelectMonth(Number(e.target.value))}
                aria-label={`Chọn tháng ${selectedYear}`}
                className="min-h-[34px] rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-tertiary focus:border-primary focus:outline-none"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m} / {selectedYear}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={selectedMonth >= 12}
                onClick={() => onSelectMonth(Math.min(12, selectedMonth + 1))}
                aria-label="Tháng sau"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/30 text-tertiary hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>

      {/* Mobile Drawer */}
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
                  Lịch 2027
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Đóng menu Lịch 2027"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-tertiary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {navButtons}
            </div>
            {sidebarFooter}
          </div>
        </div>
      )}
    </div>
  );
}
