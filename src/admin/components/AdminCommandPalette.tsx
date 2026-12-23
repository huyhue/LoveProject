import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  FolderHeart,
  HeartHandshake,
  ScrollText,
  Search,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { AdminSpaceSummary } from '../services/adminApiClient';
import { AdminSectionId } from './AdminLayout';

interface CommandItem {
  id: string;
  group: 'Điều hướng' | 'Tác vụ nhanh' | 'Không gian cặp đôi';
  title: string;
  subtitle: string;
  keywords: string;
  icon: typeof Activity;
  onSelect: () => void;
}

export interface AdminCommandPaletteProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSelectSection: (section: AdminSectionId) => void;
  readonly onOpenAiCopilot?: () => void;
  readonly spaces?: readonly AdminSpaceSummary[];
  readonly onSelectSpace?: (spaceId: string) => void;
}

export function AdminCommandPalette({
  open,
  onClose,
  onSelectSection,
  onOpenAiCopilot,
  spaces = [],
  onSelectSpace,
}: AdminCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'nav-overview',
        group: 'Điều hướng',
        title: 'Tổng quan & Health',
        subtitle: 'KPI hệ thống và trạng thái Postgres, Cloudinary, Cron',
        keywords: 'overview dashboard kpi health tong quan',
        icon: Activity,
        onSelect: () => {
          onSelectSection('overview');
          onClose();
        },
      },
      {
        id: 'nav-spaces',
        group: 'Điều hướng',
        title: 'Không gian cặp đôi',
        subtitle: 'Quản lý thông tin, Reset PIN & JSON config',
        keywords: 'spaces couple pin reset khong gian',
        icon: Users,
        onSelect: () => {
          onSelectSection('spaces');
          onClose();
        },
      },
      {
        id: 'nav-content',
        group: 'Điều hướng',
        title: 'Nội dung & Media',
        subtitle: 'Kiểm duyệt memories, album Cloudinary, chat & reminders',
        keywords: 'content media cloudinary memories chat noi dung',
        icon: FolderHeart,
        onSelect: () => {
          onSelectSection('content');
          onClose();
        },
      },
      {
        id: 'nav-expenses',
        group: 'Điều hướng',
        title: 'Chi tiêu & Recap',
        subtitle: 'Cân đối chi tiêu tháng và xuất CSV / JSON',
        keywords: 'expenses recap csv json chi tieu',
        icon: Wallet,
        onSelect: () => {
          onSelectSection('expenses');
          onClose();
        },
      },
      {
        id: 'nav-notifications',
        group: 'Điều hướng',
        title: 'Thông báo & Cron',
        subtitle: 'Test Email / Telegram / Web Push và chạy Cron ngay',
        keywords: 'notifications cron telegram email push thong bao',
        icon: Bell,
        onSelect: () => {
          onSelectSection('notifications');
          onClose();
        },
      },
      {
        id: 'nav-audit',
        group: 'Điều hướng',
        title: 'Nhật ký Audit',
        subtitle: 'Tra cứu lịch sử thao tác quản trị viên',
        keywords: 'audit logs history nhat ky',
        icon: ScrollText,
        onSelect: () => {
          onSelectSection('audit');
          onClose();
        },
      },
      {
        id: 'act-csv',
        group: 'Tác vụ nhanh',
        title: 'Xuất báo cáo chi tiêu CSV / JSON',
        subtitle: 'Đi tới module Chi tiêu & Recap',
        keywords: 'export csv json bao cao',
        icon: Zap,
        onSelect: () => {
          onSelectSection('expenses');
          onClose();
        },
      },
      {
        id: 'act-cron',
        group: 'Tác vụ nhanh',
        title: 'Chạy Cron nhắc nhở ngay',
        subtitle: 'Đi tới module Thông báo & Cron',
        keywords: 'run cron trigger',
        icon: Zap,
        onSelect: () => {
          onSelectSection('notifications');
          onClose();
        },
      },
      ...(onOpenAiCopilot
        ? [
            {
              id: 'act-ai-copilot',
              group: 'Tác vụ nhanh' as const,
              title: 'Mở Gemini AI Copilot (Ctrl+J)',
              subtitle: 'Hỏi đáp trợ lý AI với dữ liệu hệ thống trực tiếp',
              keywords: 'ai gemini copilot assistant hoi dap',
              icon: Zap,
              onSelect: () => {
                onClose();
                onOpenAiCopilot();
              },
            },
          ]
        : []),
    ];

    const spaceItems: CommandItem[] = spaces.map((sp) => ({
      id: `space-${sp.id}`,
      group: 'Không gian cặp đôi',
      title: `${sp.partner_a_name} & ${sp.partner_b_name}`,
      subtitle: `Slug: ${sp.slug} · Bắt đầu: ${sp.start_date}`,
      keywords: `${sp.partner_a_name} ${sp.partner_b_name} ${sp.slug}`.toLowerCase(),
      icon: HeartHandshake,
      onSelect: () => {
        onSelectSpace?.(sp.id);
        onSelectSection('spaces');
        onClose();
      },
    }));

    return [...base, ...spaceItems];
  }, [spaces, onSelectSection, onSelectSpace, onOpenAiCopilot, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bảng lệnh nhanh Admin"
      className="fixed inset-0 z-[75] flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#1a0d12]/95 shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-primary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm trang, không gian cặp đôi hoặc tác vụ nhanh..."
            className="w-full bg-transparent text-xs text-tertiary placeholder:text-on-surface-variant focus:outline-none"
          />
          <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] text-on-surface-variant sm:inline-block">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Command Palette"
            className="rounded-lg p-1 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-on-surface-variant">
              Không tìm thấy kết quả phù hợp cho “{query}”.
            </p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((item, idx) => {
                const Icon = item.icon;
                const active = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={item.onSelect}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active ? 'bg-primary/20 text-tertiary' : 'text-on-surface-variant hover:bg-white/5'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          active ? 'bg-primary/25 text-primary' : 'bg-white/5 text-on-surface-variant'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-tertiary">{item.title}</p>
                        <p className="truncate text-[11px] text-on-surface-variant">
                          {item.subtitle}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/10 bg-black/25 px-2 py-0.5 text-[10px] text-on-surface-variant">
                        {item.group}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
