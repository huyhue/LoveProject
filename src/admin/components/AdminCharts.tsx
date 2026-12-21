import { formatVnd } from '../../services/expenseService';
import { AdminMonthlyPoint } from '../services/adminApiClient';

export function AdminSparkline({
  values,
  color = '#f48fb1',
}: {
  readonly values: readonly number[];
  readonly color?: string;
}) {
  const safe = values.length >= 2 ? values : [0, values[0] ?? 0];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const span = Math.max(1, max - min);
  const width = 96;
  const height = 28;

  const points = safe
    .map((val, idx) => {
      const x = (idx / (safe.length - 1)) * width;
      const y = height - 3 - ((val - min) / span) * (height - 6);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-7 w-24 overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export function AdminActivityBarChart({
  series,
}: {
  readonly series: readonly AdminMonthlyPoint[];
}) {
  if (series.length === 0) {
    return (
      <p className="py-8 text-center text-xs text-on-surface-variant">
        Chưa có dữ liệu chuỗi thời gian.
      </p>
    );
  }

  const maxMessages = Math.max(...series.map((s) => s.messages), 1);
  const maxMemories = Math.max(...series.map((s) => s.memories), 1);
  const maxActivity = Math.max(maxMessages, maxMemories, 1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
        <span>Xu hướng 6 tháng gần nhất</span>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-primary" />
            Tin nhắn
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-mint-soft" />
            Kỷ niệm
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 items-end gap-2.5 pt-2">
        {series.map((item) => {
          const msgHeight = Math.max(6, Math.round((item.messages / maxActivity) * 110));
          const memHeight = Math.max(6, Math.round((item.memories / maxActivity) * 110));
          return (
            <div key={item.monthKey} className="flex flex-col items-center gap-1.5">
              <div className="flex h-[116px] w-full items-end justify-center gap-1">
                <div
                  title={`${item.label}: ${item.messages} tin nhắn`}
                  style={{ height: `${msgHeight}px` }}
                  className="w-3 rounded-t-md bg-primary/80 transition-all hover:bg-primary"
                />
                <div
                  title={`${item.label}: ${item.memories} kỷ niệm`}
                  style={{ height: `${memHeight}px` }}
                  className="w-3 rounded-t-md bg-mint-soft/80 transition-all hover:bg-mint-soft"
                />
              </div>
              <span className="text-[10px] font-medium text-on-surface-variant">{item.label}</span>
              <span className="tabular-nums text-[9px] text-secondary">
                {item.expensesAmount > 0 ? formatVnd(item.expensesAmount) : '0đ'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const CATEGORY_LABELS: Record<string, string> = {
  food: 'Ăn uống',
  date: 'Hẹn hò',
  travel: 'Du lịch',
  home: 'Nhà cửa',
  gift: 'Quà tặng',
  other: 'Khác',
};

const CATEGORY_COLORS = ['#f48fb1', '#9bf0c9', '#ffd180', '#90caf9', '#ce93d8', '#bcaaa4'];

export function AdminCategoryDonut({
  categories,
}: {
  readonly categories: ReadonlyArray<{ category: string; amount: number }>;
}) {
  const total = categories.reduce((acc, c) => acc + c.amount, 0);

  if (categories.length === 0 || total === 0) {
    return (
      <p className="py-8 text-center text-xs text-on-surface-variant">
        Chưa có dữ liệu chi tiêu theo danh mục.
      </p>
    );
  }

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 100 100" className="h-28 w-28 shrink-0 -rotate-90">
        {categories.map((cat, idx) => {
          const ratio = cat.amount / total;
          const strokeLength = ratio * circumference;
          const dashOffset = -offset;
          offset += strokeLength;
          return (
            <circle
              key={cat.category}
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
              strokeWidth="12"
              strokeDasharray={`${strokeLength} ${circumference}`}
              strokeDashoffset={dashOffset}
            />
          );
        })}
      </svg>

      <div className="w-full space-y-1.5 text-xs">
        {categories.slice(0, 6).map((cat, idx) => {
          const pct = Math.round((cat.amount / total) * 100);
          return (
            <div key={cat.category} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CATEGORY_COLORS[idx % CATEGORY_COLORS.length] }}
                />
                <span>{CATEGORY_LABELS[cat.category] ?? cat.category}</span>
              </span>
              <span className="tabular-nums font-medium text-tertiary">
                {formatVnd(cat.amount)} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
