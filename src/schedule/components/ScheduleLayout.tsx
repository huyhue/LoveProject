import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Menu,
  SlidersHorizontal,
  Upload,
  Wallet,
  X,
} from 'lucide-react';

export type ScheduleSectionId = 'calendar' | 'summary' | 'debts';

export const SCHEDULE_NAV_ITEMS: ReadonlyArray<{
  id: ScheduleSectionId;
  label: string;
  icon: typeof CalendarDays;
}> = [
  { id: 'calendar', label: 'Lịch làm việc 2027', icon: CalendarDays },
  { id: 'summary', label: 'Thống kê giờ làm', icon: BarChart3 },
  { id: 'debts', label: 'Sổ nợ đồng nghiệp', icon: Wallet },
];

export interface ScheduleLayoutProps {
  readonly activeSection: ScheduleSectionId;
  readonly onSelectSection: (section: ScheduleSectionId) => void;
  readonly selectedMonth: number;
  readonly onSelectMonth: (month: number) => void;
  readonly onOpenAnchorSettings?: () => void;
  readonly onExportJson: () => void;
  readonly onImportJson: (file: File) => void;
  readonly children: React.ReactNode;
}

export function ScheduleLayout({
  activeSection,
  onSelectSection,
  selectedMonth,
  onSelectMonth,
  onOpenAnchorSettings,
  onExportJson,
  onImportJson,
  children,
}: ScheduleLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onExportJson}
          className="flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 text-[11px] font-medium text-tertiary hover:bg-white/10"
        >
          <Download className="h-3 w-3" />
          <span>Xuất JSON</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-[34px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2 text-[11px] font-medium text-tertiary hover:bg-white/10"
        >
          <Upload className="h-3 w-3" />
          <span>Nhập JSON</span>
        </button>
      </div>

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
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportJson(file);
          e.target.value = '';
        }}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-white/10 bg-[#1a0d12] p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-tertiary">
                Lịch Làm Việc 2027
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
                Workspace 2027 · React Offline
              </p>
              <h1 className="font-display text-base font-semibold text-tertiary">
                {activeNav?.label ?? 'Lịch làm việc 2027'}
              </h1>
            </div>
          </div>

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
                aria-label="Chọn tháng 2027"
                className="min-h-[34px] rounded-xl border border-white/15 bg-black/40 px-3 text-xs font-medium text-tertiary focus:border-primary focus:outline-none"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={m}>
                    Tháng {m} / 2027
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
