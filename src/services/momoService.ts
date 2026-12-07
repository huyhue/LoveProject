import { CouplePaymentProfile, PersonaId } from '../types/app';

export const MOMO_QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000] as const;

export const VIETQR_BANKS = [
  { bin: '970422', code: 'MB', name: 'MB Bank (Quân Đội)' },
  { bin: '970436', code: 'VCB', name: 'Vietcombank' },
  { bin: '970407', code: 'TCB', name: 'Techcombank' },
  { bin: '970416', code: 'ACB', name: 'ACB' },
  { bin: '970423', code: 'TPB', name: 'TPBank' },
  { bin: '970418', code: 'BIDV', name: 'BIDV' },
  { bin: '970415', code: 'ICB', name: 'VietinBank' },
  { bin: '970432', code: 'VPB', name: 'VPBank' },
  { bin: '970426', code: 'MSB', name: 'MSB' },
  { bin: '970441', code: 'VIB', name: 'VIB' },
  { bin: '970403', code: 'STB', name: 'Sacombank' },
  { bin: '970448', code: 'OCB', name: 'OCB' },
] as const;

export type MomoRequestMode = 'transfer' | 'lixi' | 'split_bill' | 'couple_fund';
export type MomoTransferStatus = 'pending' | 'sent' | 'received';

export interface MomoCardData {
  mode: MomoRequestMode;
  amount: number;
  totalBillAmount?: number;
  recipient: PersonaId;
  note: string;
  status: MomoTransferStatus;
  updatedBy?: PersonaId;
  updatedAt?: string;
}

export function formatVnd(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '0đ';
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function computeSplitBillShare(totalBill: number): number {
  if (!Number.isFinite(totalBill) || totalBill <= 0) return 0;
  return Math.round(totalBill / 2);
}

export function normalizeMomoLink(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.toString();
      }
    } catch {
      return '';
    }
    return '';
  }
  if (/^me\.momo\.vn\/[^\s]+/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  if (/^[a-zA-Z0-9._-]{3,40}$/.test(trimmed)) {
    return `https://me.momo.vn/${trimmed}`;
  }
  return '';
}

export function buildVietQrUrl(
  profile: CouplePaymentProfile | undefined,
  amount: number,
  note: string,
): string | null {
  const bankBin = profile?.bankBin?.trim();
  const bankAccount = profile?.bankAccount?.replace(/\s+/g, '').trim();
  if (!bankBin || !bankAccount) return null;

  const cleanAmount = Math.max(0, Math.round(amount));
  const cleanNote = note.trim().slice(0, 50);
  const params = new URLSearchParams();
  if (cleanAmount > 0) {
    params.set('amount', String(cleanAmount));
  }
  if (cleanNote) {
    params.set('addInfo', cleanNote);
  }
  if (profile?.bankAccountName?.trim()) {
    params.set('accountName', profile.bankAccountName.trim().slice(0, 60));
  }
  const qs = params.toString();
  return `https://img.vietqr.io/image/${encodeURIComponent(bankBin)}-${encodeURIComponent(bankAccount)}-compact2.png${qs ? `?${qs}` : ''}`;
}

export function hasAnyPaymentMethod(profile?: CouplePaymentProfile): boolean {
  if (!profile) return false;
  return Boolean(
    profile.momoLink?.trim() ||
      profile.qrImageUrl?.trim() ||
      (profile.bankBin?.trim() && profile.bankAccount?.trim()),
  );
}

export function getMomoModeMeta(mode: MomoRequestMode): {
  label: string;
  emoji: string;
  defaultNote: string;
} {
  switch (mode) {
    case 'lixi':
      return { label: 'Lì xì bất ngờ', emoji: '🧧', defaultNote: 'Lì xì lấy may cho người thương' };
    case 'split_bill':
      return { label: 'Chia bill 50/50', emoji: '🍜', defaultNote: 'Chia đôi tiền đi ăn hôm nay' };
    case 'couple_fund':
      return { label: 'Quỹ hẹn hò', emoji: '💑', defaultNote: 'Góp quỹ đi chơi cuối tuần' };
    default:
      return { label: 'Chuyển MoMo', emoji: '💸', defaultNote: 'Chuyển khoản MoMo nhé' };
  }
}

export interface MomoHistorySummary {
  totalCount: number;
  receivedAmount: number;
  pendingOrSentAmount: number;
  receivedByPersona: Record<PersonaId, number>;
}

export function summarizeMomoCards(cards: readonly MomoCardData[]): MomoHistorySummary {
  let receivedAmount = 0;
  let pendingOrSentAmount = 0;
  const receivedByPersona: Record<PersonaId, number> = {
    gia_huy: 0,
    thanh_yen: 0,
  };

  for (const card of cards) {
    const amt = Number.isFinite(card.amount) && card.amount > 0 ? Math.round(card.amount) : 0;
    if (card.status === 'received') {
      receivedAmount += amt;
      receivedByPersona[card.recipient] += amt;
    } else {
      pendingOrSentAmount += amt;
    }
  }

  return {
    totalCount: cards.length,
    receivedAmount,
    pendingOrSentAmount,
    receivedByPersona,
  };
}
