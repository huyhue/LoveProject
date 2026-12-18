import { CoupleExpenseEntry, ExpenseCategory, ExpenseSplitMode, PersonaId } from '../types/app';

export const EXPENSE_QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000] as const;

export const EXPENSE_CATEGORIES: ReadonlyArray<{
  id: ExpenseCategory;
  label: string;
  emoji: string;
}> = [
  { id: 'food', label: 'Ăn uống', emoji: '🍜' },
  { id: 'date', label: 'Hẹn hò', emoji: '💑' },
  { id: 'travel', label: 'Di chuyển / Du lịch', emoji: '✈️' },
  { id: 'shopping', label: 'Mua sắm', emoji: '🛍️' },
  { id: 'bills', label: 'Hóa đơn & Sinh hoạt', emoji: '🏠' },
  { id: 'other', label: 'Khác', emoji: '✨' },
];

export const EXPENSE_SPLIT_OPTIONS: ReadonlyArray<{
  id: ExpenseSplitMode;
  label: string;
  description: string;
}> = [
  { id: 'split_50_50', label: 'Chia đôi 50/50', description: 'Mỗi người góp một nửa' },
  { id: 'paid_for_partner', label: 'Trả hộ người kia', description: 'Người kia bù 100%' },
  { id: 'personal', label: 'Chỉ ghi sổ chung', description: 'Thống kê chung, không tính bù' },
];

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '0đ';
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function computeSplitBillShare(totalBill: number): number {
  if (!Number.isFinite(totalBill) || totalBill <= 0) return 0;
  return Math.round(totalBill / 2);
}

export function getExpenseCategoryMeta(category: ExpenseCategory): {
  id: ExpenseCategory;
  label: string;
  emoji: string;
} {
  return EXPENSE_CATEGORIES.find((c) => c.id === category) ?? EXPENSE_CATEGORIES[0];
}

export function getExpenseSplitLabel(mode: ExpenseSplitMode): string {
  return EXPENSE_SPLIT_OPTIONS.find((s) => s.id === mode)?.label ?? 'Chia đôi 50/50';
}

export interface ExpenseChatCardData {
  expenseId: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string;
  paidBy: PersonaId;
  splitMode: ExpenseSplitMode;
  merchantName?: string;
  itemsSummary?: string[];
  settled?: boolean;
}

export interface ExpenseMonthlySummary {
  monthKey: string;
  totalSpent: number;
  count: number;
  unsettledCount: number;
  paidByPersona: Record<PersonaId, number>;
  byCategory: Partial<Record<ExpenseCategory, number>>;
  debtor: PersonaId | null;
  creditor: PersonaId | null;
  netOwedAmount: number;
}

export function sortAndPruneExpenses(list: readonly CoupleExpenseEntry[]): CoupleExpenseEntry[] {
  return [...list]
    .filter((item) => Number.isFinite(item.amount) && item.amount > 0 && item.title.trim())
    .sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 400);
}

export function computeExpenseMonthlySummary(
  expenses: readonly CoupleExpenseEntry[],
  monthKey: string,
): ExpenseMonthlySummary {
  let totalSpent = 0;
  let count = 0;
  let unsettledCount = 0;
  const paidByPersona: Record<PersonaId, number> = {
    gia_huy: 0,
    thanh_yen: 0,
  };
  const byCategory: Partial<Record<ExpenseCategory, number>> = {};

  // Positive => thanh_yen owes gia_huy; Negative => gia_huy owes thanh_yen
  let netTowardsGiaHuy = 0;

  for (const item of expenses) {
    if (!item.date.startsWith(monthKey)) continue;
    const amt = Number.isFinite(item.amount) && item.amount > 0 ? Math.round(item.amount) : 0;
    if (amt <= 0) continue;

    count += 1;
    totalSpent += amt;
    paidByPersona[item.paidBy] = (paidByPersona[item.paidBy] ?? 0) + amt;
    byCategory[item.category] = (byCategory[item.category] ?? 0) + amt;

    if (!item.settled && item.splitMode !== 'personal') {
      unsettledCount += 1;
      const owedShare = item.splitMode === 'split_50_50' ? computeSplitBillShare(amt) : amt;
      if (item.paidBy === 'gia_huy') {
        netTowardsGiaHuy += owedShare;
      } else {
        netTowardsGiaHuy -= owedShare;
      }
    }
  }

  let debtor: PersonaId | null = null;
  let creditor: PersonaId | null = null;
  const netOwedAmount = Math.abs(netTowardsGiaHuy);
  if (netTowardsGiaHuy > 0) {
    debtor = 'thanh_yen';
    creditor = 'gia_huy';
  } else if (netTowardsGiaHuy < 0) {
    debtor = 'gia_huy';
    creditor = 'thanh_yen';
  }

  return {
    monthKey,
    totalSpent,
    count,
    unsettledCount,
    paidByPersona,
    byCategory,
    debtor,
    creditor,
    netOwedAmount,
  };
}
