import { useRef, useState } from 'react';
import { Loader2, ReceiptText, Sparkles, Wallet, X } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { getLocalDateKey } from '../../services/dateCalculator';
import {
  computeSplitBillShare,
  EXPENSE_CATEGORIES,
  EXPENSE_QUICK_AMOUNTS,
  EXPENSE_SPLIT_OPTIONS,
  formatVnd,
} from '../../services/expenseService';
import { ReceiptScanResult, scanReceiptWithGemini } from '../../services/geminiVisionService';
import { compressImageFile } from '../../services/imageCompressor';
import { CoupleExpenseEntry, ExpenseCategory, ExpenseSplitMode, PersonaId } from '../../types/app';

export interface ExpenseComposerFormProps {
  readonly compact?: boolean;
  readonly defaultSendToChat?: boolean;
  readonly hideSendToChatToggle?: boolean;
  readonly submitLabel?: string;
  readonly onSaved?: (created: CoupleExpenseEntry) => void;
}

export function ExpenseComposerForm({
  compact = false,
  defaultSendToChat = false,
  hideSendToChatToggle = false,
  submitLabel,
  onSaved,
}: ExpenseComposerFormProps) {
  const { activePersona, passcodeHash, requireWriteAccess } = useAuthGate();
  const {
    state,
    spaceId,
    syncStatus,
    getPartnerName,
    addExpense,
    sendExpenseToChat,
    showToast,
  } = useLoveApp();

  const partnerPersona: PersonaId = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';

  const [titleInput, setTitleInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [dateInput, setDateInput] = useState(() => getLocalDateKey());
  const [paidBy, setPaidBy] = useState<PersonaId>(activePersona);
  const [splitMode, setSplitMode] = useState<ExpenseSplitMode>('split_50_50');
  const [alsoSendToChat, setAlsoSendToChat] = useState(defaultSendToChat);
  const [submitting, setSubmitting] = useState(false);

  const [scanningBill, setScanningBill] = useState(false);
  const [billScanResult, setBillScanResult] = useState<
    (ReceiptScanResult & { previewUrl: string }) | null
  >(null);
  const billFileRef = useRef<HTMLInputElement | null>(null);

  const parsedAmount = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const splitShare = computeSplitBillShare(parsedAmount);

  const handleScanReceiptImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || scanningBill) return;

    if (
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      syncStatus === 'offline' ||
      !spaceId ||
      !passcodeHash
    ) {
      showToast('Cần kết nối Internet và mở khóa mã bí mật để AI đọc hóa đơn.', 'error');
      return;
    }

    setScanningBill(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1280,
        maxBytes: 420 * 1024,
      });
      const scanned = await scanReceiptWithGemini({
        spaceId,
        passcodeHash,
        imageDataUrl: compressed,
        senderName: getPartnerName(activePersona),
        partnerAName: state.profile.partnerAName,
        partnerBName: state.profile.partnerBName,
      });

      setAmountInput(String(scanned.totalAmount));
      setTitleInput(scanned.summaryNote);
      setCategory(scanned.category);
      setSplitMode('split_50_50');
      setBillScanResult({ ...scanned, previewUrl: compressed });
      showToast(
        `Gemini đã đọc hóa đơn ${formatVnd(scanned.totalAmount)} (${scanned.merchantName}) — kiểm tra rồi lưu nhé!`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Chưa đọc được hóa đơn từ ảnh, bạn thử ảnh rõ hơn nhé.',
        'error',
      );
    } finally {
      setScanningBill(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (parsedAmount <= 0) {
      showToast('Hãy nhập số tiền hợp lệ lớn hơn 0đ.', 'error');
      return;
    }
    const resolvedTitle = titleInput.trim() || billScanResult?.merchantName || 'Khoản chi tiêu chung';

    requireWriteAccess(async () => {
      setSubmitting(true);
      try {
        const created = addExpense({
          title: resolvedTitle,
          amount: parsedAmount,
          category,
          date: dateInput || getLocalDateKey(),
          paidBy,
          splitMode,
          merchantName: billScanResult?.merchantName,
          itemsSummary: billScanResult?.itemsSummary,
        });
        if (!created) return;

        if (alsoSendToChat || defaultSendToChat) {
          await sendExpenseToChat(created);
        }

        setTitleInput('');
        setAmountInput('');
        setBillScanResult(null);
        onSaved?.(created);
      } finally {
        setSubmitting(false);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5 text-xs">
      {/* AI Receipt Scanner (Gemini Vision + JSON Schema) */}
      <div className="rounded-xl border border-violet-300/30 bg-violet-500/10 p-2.5">
        <input
          ref={billFileRef}
          type="file"
          accept="image/*"
          onChange={handleScanReceiptImage}
          aria-label="Chọn ảnh hóa đơn để Gemini AI đọc"
          className="hidden"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <ReceiptText className="h-4 w-4 shrink-0 text-violet-200" />
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-violet-100">
                Quét hóa đơn bằng Gemini AI
              </p>
              <p className="truncate text-[10px] text-violet-200/75">
                Tự đọc tổng tiền, tên quán &amp; danh mục để lưu sổ chi tiêu
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={scanningBill}
            onClick={() => billFileRef.current?.click()}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-full bg-violet-500/30 px-3 text-[11px] font-semibold text-violet-50 ring-1 ring-violet-300/40 transition hover:bg-violet-500/45 disabled:opacity-60"
          >
            {scanningBill ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Đang đọc bill...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-3 w-3" />
                <span>Quét hóa đơn</span>
              </>
            )}
          </button>
        </div>

        {billScanResult && (
          <div
            data-testid="ai-receipt-scan-preview"
            className="mt-2 flex items-start gap-2 rounded-lg border border-white/10 bg-black/35 p-2"
          >
            <img
              src={billScanResult.previewUrl}
              alt="Ảnh hóa đơn vừa quét"
              className="h-12 w-10 shrink-0 rounded object-cover"
            />
            <div className="min-w-0 flex-1 space-y-0.5 text-[10px]">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-semibold text-tertiary">
                  {billScanResult.merchantName} · {formatVnd(billScanResult.totalAmount)}
                </span>
                <button
                  type="button"
                  onClick={() => setBillScanResult(null)}
                  aria-label="Ẩn chi tiết hóa đơn AI"
                  className="text-on-surface-variant hover:text-tertiary"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
              {billScanResult.itemsSummary.length > 0 && (
                <p className="truncate text-on-surface-variant">
                  Món: {billScanResult.itemsSummary.join(', ')}
                </p>
              )}
              <p className="text-violet-200/80">
                Độ tin cậy:{' '}
                {billScanResult.confidence === 'high'
                  ? 'Cao'
                  : billScanResult.confidence === 'medium'
                    ? 'Trung bình'
                    : 'Thấp (nên kiểm tra lại)'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Title & Date */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Tên khoản chi (vd: Ăn lẩu, Xem phim, Siêu thị)..."
          aria-label="Tên khoản chi"
          maxLength={120}
          className={`${compact ? '' : 'sm:col-span-2'} min-h-[38px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none`}
        />
        {!compact && (
          <input
            type="date"
            value={dateInput}
            onChange={(e) => setDateInput(e.target.value)}
            aria-label="Ngày chi tiêu"
            className="min-h-[38px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
          />
        )}
      </div>

      {/* Amount & Presets */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <label htmlFor="expense-amount-input" className="text-on-surface-variant">
            Số tiền (VNĐ)
          </label>
          {splitMode === 'split_50_50' && parsedAmount > 0 && (
            <span className="font-semibold text-secondary">
              Chia đôi 50%: {formatVnd(splitShare)} / người
            </span>
          )}
        </div>
        <input
          id="expense-amount-input"
          type="text"
          inputMode="numeric"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
          placeholder="Nhập số tiền..."
          className="tabular-nums min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm font-semibold text-tertiary focus:border-primary focus:outline-none"
        />
        <div className="mt-1.5 flex flex-wrap gap-1">
          {EXPENSE_QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => setAmountInput(String(amt))}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-tertiary hover:border-primary/60 hover:bg-primary/20"
            >
              {formatVnd(amt)}
            </button>
          ))}
        </div>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-1">
        {EXPENSE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
              category === cat.id
                ? 'border-primary/60 bg-primary/25 text-primary'
                : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            <span>{cat.emoji}</span>
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* PaidBy + SplitMode */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-2.5 py-1.5">
          <span className="text-[11px] text-on-surface-variant">Ai thanh toán:</span>
          <div className="flex gap-1">
            {[activePersona, partnerPersona].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPaidBy(p)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  paidBy === p
                    ? 'bg-primary text-on-primary'
                    : 'bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {getPartnerName(p)}
              </button>
            ))}
          </div>
        </div>

        <select
          value={splitMode}
          onChange={(e) => setSplitMode(e.target.value as ExpenseSplitMode)}
          aria-label="Cách chia chi tiêu"
          className="min-h-[36px] rounded-xl border border-white/15 bg-black/45 px-2.5 text-xs text-tertiary focus:border-primary focus:outline-none"
        >
          {EXPENSE_SPLIT_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label} · {opt.description}
            </option>
          ))}
        </select>
      </div>

      {!hideSendToChatToggle && (
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-on-surface-variant">
          <input
            type="checkbox"
            checked={alsoSendToChat}
            onChange={(e) => setAlsoSendToChat(e.target.checked)}
            className="h-3.5 w-3.5 accent-[#f4a29e]"
          />
          <span>Gửi thẻ chi tiêu vào phòng chat để người thương xem ngay</span>
        </label>
      )}

      <button
        type="submit"
        disabled={submitting || parsedAmount <= 0}
        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow transition hover:brightness-105 disabled:opacity-50"
      >
        <Wallet className="h-3.5 w-3.5" />
        <span>
          {submitLabel ||
            `Lưu khoản chi${parsedAmount > 0 ? ` (${formatVnd(parsedAmount)})` : ''}`}
        </span>
      </button>
    </form>
  );
}
