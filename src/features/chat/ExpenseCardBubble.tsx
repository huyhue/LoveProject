import { ArrowUpRight, CheckCircle2, ReceiptText } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate } from '../../services/dateCalculator';
import {
  computeSplitBillShare,
  ExpenseChatCardData,
  formatVnd,
  getExpenseCategoryMeta,
  getExpenseSplitLabel,
} from '../../services/expenseService';

export interface ExpenseCardBubbleProps {
  readonly messageId: string;
  readonly expense: ExpenseChatCardData;
  readonly isMine: boolean;
}

export function ExpenseCardBubble({ messageId, expense, isMine }: ExpenseCardBubbleProps) {
  const { requireWriteAccess } = useAuthGate();
  const { expenses, getPartnerName, toggleExpenseSettled, openFeaturePanel } = useLoveApp();

  const liveRecord = expenses.find((e) => e.id === expense.expenseId);
  const isSettled = liveRecord?.settled ?? Boolean(expense.settled);
  const catMeta = getExpenseCategoryMeta(expense.category);
  const shareAmount =
    expense.splitMode === 'split_50_50' ? computeSplitBillShare(expense.amount) : expense.amount;

  return (
    <div
      data-testid={`expense-card-${messageId}`}
      className={`space-y-2 rounded-xl border p-2.5 ${
        isMine
          ? 'border-on-primary/20 bg-black/20 text-on-primary'
          : 'border-primary/40 bg-primary/10 text-tertiary'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-90">
          <ReceiptText className="h-3 w-3" />
          <span>
            {catMeta.emoji} {catMeta.label}
          </span>
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            isSettled
              ? 'bg-emerald-400/25 text-emerald-100'
              : 'bg-amber-300/20 text-amber-100'
          }`}
        >
          {isSettled ? 'Đã chốt ✓' : 'Chưa chốt'}
        </span>
      </div>

      <div>
        <p className="text-xs font-semibold leading-snug">{expense.title}</p>
        <p className="mt-0.5 tabular-nums text-base font-bold">{formatVnd(expense.amount)}</p>
        <p className="text-[11px] opacity-85">
          {formatDisplayDate(expense.date)} · {getPartnerName(expense.paidBy)} trả ·{' '}
          {getExpenseSplitLabel(expense.splitMode)}
          {expense.splitMode === 'split_50_50' ? ` (${formatVnd(shareAmount)}/người)` : ''}
        </p>
      </div>

      {expense.itemsSummary && expense.itemsSummary.length > 0 && (
        <p className="rounded-lg bg-black/20 px-2 py-1 text-[10px] opacity-90">
          Món: {expense.itemsSummary.join(', ')}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {liveRecord && expense.splitMode !== 'personal' && !isSettled && (
          <button
            type="button"
            onClick={() => requireWriteAccess(() => toggleExpenseSettled(expense.expenseId))}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/30 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-emerald-500/45"
          >
            <CheckCircle2 className="h-3 w-3" />
            <span>Đánh dấu đã chốt</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => openFeaturePanel('daily_care', 'expenses')}
          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-white/25"
        >
          <span>Mở Sổ chi tiêu</span>
          <ArrowUpRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
