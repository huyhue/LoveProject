import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  MessageCircleHeart,
  Scale,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate } from '../../services/dateCalculator';
import {
  computeExpenseMonthlySummary,
  computeSplitBillShare,
  EXPENSE_CATEGORIES,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from '../../services/expenseService';
import { formatMonthLabel, getLocalMonthKey } from '../../services/recapService';
import { ExpenseCategory } from '../../types/app';
import { ExpenseComposerForm } from './ExpenseComposerForm';

export function ExpenseManagerTab() {
  const { requireWriteAccess } = useAuthGate();
  const {
    expenses,
    now,
    getPartnerName,
    toggleExpenseSettled,
    settleMonthlyExpenses,
    deleteExpense,
    sendExpenseToChat,
    setActivePanel,
  } = useLoveApp();

  const currentMonth = getLocalMonthKey(now);
  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const item of expenses) {
      if (item.date.length >= 7) set.add(item.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [currentMonth, expenses]);

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [categoryFilter, setCategoryFilter] = useState<ExpenseCategory | 'all'>('all');
  const [onlyUnsettled, setOnlyUnsettled] = useState(false);

  const summary = useMemo(
    () => computeExpenseMonthlySummary(expenses, selectedMonth),
    [expenses, selectedMonth],
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      if (!item.date.startsWith(selectedMonth)) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (onlyUnsettled && item.settled) return false;
      return true;
    });
  }, [categoryFilter, expenses, onlyUnsettled, selectedMonth]);

  const partnerAName = getPartnerName('gia_huy');
  const partnerBName = getPartnerName('thanh_yen');

  return (
    <div className="space-y-5" data-testid="expense-manager-tab">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-tertiary">
            Quản lý chi tiêu hai người
          </h3>
          <p className="text-xs text-on-surface-variant">
            Ghi chép khoản chi, quét hóa đơn AI và cân đối chia tiền tự động theo tháng
          </p>
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          aria-label="Chọn tháng xem chi tiêu"
          className="min-h-[34px] rounded-full border border-white/15 bg-black/40 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
        >
          {availableMonths.map((mk) => (
            <option key={mk} value={mk}>
              {formatMonthLabel(mk)}
            </option>
          ))}
        </select>
      </div>

      {/* Summary & Balance Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="glass-card rounded-card p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-on-surface-variant">
            <Wallet className="h-3.5 w-3.5 text-primary" />
            <span>Tổng chi {formatMonthLabel(selectedMonth)}</span>
          </div>
          <p className="mt-1 tabular-nums text-lg font-bold text-tertiary">
            {formatVnd(summary.totalSpent)}
          </p>
          <p className="text-[11px] text-on-surface-variant">{summary.count} khoản chi tiêu</p>
        </div>

        <div className="glass-card rounded-card p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-on-surface-variant">
            Đã thanh toán
          </p>
          <div className="mt-1.5 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-on-surface-variant">{partnerAName}</span>
              <span className="tabular-nums font-semibold text-primary">
                {formatVnd(summary.paidByPersona.gia_huy)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-surface-variant">{partnerBName}</span>
              <span className="tabular-nums font-semibold text-secondary">
                {formatVnd(summary.paidByPersona.thanh_yen)}
              </span>
            </div>
          </div>
        </div>

        <div className="glass-card flex flex-col justify-between rounded-card p-3.5">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-on-surface-variant">
              <Scale className="h-3.5 w-3.5 text-mint-soft" />
              <span>Cân đối 2 người</span>
            </div>
            {summary.debtor && summary.creditor && summary.netOwedAmount > 0 ? (
              <p className="mt-1 text-xs font-medium text-tertiary">
                <strong className="text-secondary">{getPartnerName(summary.debtor)}</strong> cần bù{' '}
                <strong className="text-primary">{getPartnerName(summary.creditor)}</strong>{' '}
                <span className="tabular-nums font-bold text-mint-soft">
                  {formatVnd(summary.netOwedAmount)}
                </span>
              </p>
            ) : (
              <p className="mt-1 text-xs font-medium text-mint-soft">
                Hai bạn đang cân bằng ✨
              </p>
            )}
          </div>

          {summary.unsettledCount > 0 && (
            <button
              type="button"
              onClick={() => requireWriteAccess(() => settleMonthlyExpenses(selectedMonth))}
              className="mt-2 inline-flex min-h-[30px] items-center justify-center gap-1 rounded-full border border-mint-soft/35 bg-mint-soft/15 px-3 text-[11px] font-semibold text-mint-soft transition hover:bg-mint-soft/25"
            >
              <CheckCircle2 className="h-3 w-3" />
              <span>Chốt sổ tháng này ({summary.unsettledCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Scan Receipt Form */}
      <div className="glass-card rounded-card p-4">
        <ExpenseComposerForm />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
              categoryFilter === 'all'
                ? 'bg-primary text-on-primary'
                : 'border border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            Tất cả
          </button>
          {EXPENSE_CATEGORIES.map((cat) => {
            const catAmt = summary.byCategory[cat.id] ?? 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  categoryFilter === cat.id
                    ? 'bg-primary/25 text-primary ring-1 ring-primary/50'
                    : 'border border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
                {catAmt > 0 && <span className="opacity-75">({formatVnd(catAmt)})</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOnlyUnsettled((v) => !v)}
          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
            onlyUnsettled
              ? 'border-amber-300/45 bg-amber-400/15 text-amber-100'
              : 'border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
          }`}
        >
          {onlyUnsettled ? 'Đang lọc: Chưa chốt' : 'Chỉ xem chưa chốt'}
        </button>
      </div>

      {/* Expense List */}
      {filteredExpenses.length === 0 ? (
        <div className="glass-card rounded-card p-6 text-center text-xs text-on-surface-variant">
          Chưa có khoản chi nào trong mục này. Bạn có thể nhập nhanh hoặc dùng nút Quét hóa đơn AI phía trên!
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredExpenses.map((item) => {
            const meta = getExpenseCategoryMeta(item.category);
            return (
              <div
                key={item.id}
                data-testid={`expense-item-${item.id}`}
                className={`glass-card flex flex-wrap items-start justify-between gap-3 rounded-card p-3.5 transition ${
                  item.settled ? 'opacity-75' : ''
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm">{meta.emoji}</span>
                    <span className="text-sm font-semibold text-tertiary">{item.title}</span>
                    {item.settled ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-mint-soft/20 px-2 py-0.5 text-[10px] font-medium text-mint-soft">
                        <Check className="h-2.5 w-2.5" />
                        Đã chốt
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                        Chưa chốt
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-on-surface-variant">
                    {formatDisplayDate(item.date)} ·{' '}
                    <strong className="text-tertiary">{getPartnerName(item.paidBy)}</strong> trả ·{' '}
                    {getExpenseSplitLabel(item.splitMode)}
                    {item.splitMode === 'split_50_50'
                      ? ` (${formatVnd(computeSplitBillShare(item.amount))}/người)`
                      : ''}
                  </p>

                  {item.itemsSummary && item.itemsSummary.length > 0 && (
                    <p className="text-[10px] text-violet-200/80">
                      Món từ hóa đơn: {item.itemsSummary.join(', ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span className="tabular-nums text-sm font-bold text-primary">
                    {formatVnd(item.amount)}
                  </span>
                  <div className="flex items-center gap-1">
                    {item.splitMode !== 'personal' && (
                      <button
                        type="button"
                        onClick={() => requireWriteAccess(() => toggleExpenseSettled(item.id))}
                        className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-tertiary transition hover:border-mint-soft/45 hover:bg-mint-soft/15"
                      >
                        {item.settled ? 'Mở lại' : 'Đánh dấu đã bù'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        requireWriteAccess(async () => {
                          const ok = await sendExpenseToChat(item);
                          if (ok) setActivePanel('chat');
                        })
                      }
                      aria-label="Gửi khoản chi vào Chat"
                      title="Gửi thẻ vào Chat"
                      className="rounded-full border border-white/15 bg-white/5 p-1.5 text-on-surface-variant transition hover:border-primary/45 hover:text-primary"
                    >
                      <MessageCircleHeart className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => deleteExpense(item.id))}
                      aria-label="Xóa khoản chi"
                      className="rounded-full border border-white/15 bg-white/5 p-1.5 text-on-surface-variant transition hover:border-error/50 hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
