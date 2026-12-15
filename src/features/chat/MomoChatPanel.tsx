import { useRef, useState } from 'react';
import { Loader2, QrCode, ReceiptText, Sparkles, Upload, Wallet, X } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { ReceiptScanResult, scanReceiptWithGemini } from '../../services/geminiVisionService';
import { compressImageFile } from '../../services/imageCompressor';
import {
  computeSplitBillShare,
  formatVnd,
  getMomoModeMeta,
  hasAnyPaymentMethod,
  MOMO_QUICK_AMOUNTS,
  MomoRequestMode,
  normalizeMomoLink,
  VIETQR_BANKS,
} from '../../services/momoService';
import { PersonaId } from '../../types/app';

export interface MomoChatPanelProps {
  readonly onClose: () => void;
}

export function MomoChatPanel({ onClose }: MomoChatPanelProps) {
  const { activePersona, passcodeHash } = useAuthGate();
  const { state, spaceId, syncStatus, getPartnerName, sendChatCard, updatePaymentProfile, showToast } =
    useLoveApp();

  const partnerPersona: PersonaId = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const [subTab, setSubTab] = useState<'compose' | 'setup'>('compose');

  // Composer state
  const [mode, setMode] = useState<MomoRequestMode>('transfer');
  const [recipient, setRecipient] = useState<PersonaId>(partnerPersona);
  const [amountInput, setAmountInput] = useState('100000');
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [scanningBill, setScanningBill] = useState(false);
  const [billScanResult, setBillScanResult] = useState<
    (ReceiptScanResult & { previewUrl: string }) | null
  >(null);
  const billFileRef = useRef<HTMLInputElement | null>(null);

  // My payment profile setup state
  const existingMine = state.theme.paymentProfiles?.[activePersona];
  const [momoLinkInput, setMomoLinkInput] = useState(existingMine?.momoLink ?? '');
  const [qrImageUrl, setQrImageUrl] = useState(existingMine?.qrImageUrl ?? '');
  const [bankBin, setBankBin] = useState(existingMine?.bankBin ?? '');
  const [bankAccount, setBankAccount] = useState(existingMine?.bankAccount ?? '');
  const qrFileRef = useRef<HTMLInputElement | null>(null);

  const parsedInputNumber = Number(amountInput.replace(/[^\d]/g, '')) || 0;
  const finalAmount =
    mode === 'split_bill' ? computeSplitBillShare(parsedInputNumber) : parsedInputNumber;

  const recipientProfile = state.theme.paymentProfiles?.[recipient];
  const recipientReady = hasAnyPaymentMethod(recipientProfile);

  const handleModeChange = (nextMode: MomoRequestMode) => {
    setMode(nextMode);
    if (nextMode === 'split_bill') {
      setRecipient(activePersona);
    } else {
      setRecipient(partnerPersona);
    }
  };

  const handlePickQrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 600,
        maxBytes: 120 * 1024,
      });
      setQrImageUrl(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không đọc được ảnh QR.', 'error');
    }
  };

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

      setMode('split_bill');
      setRecipient(activePersona);
      setAmountInput(String(scanned.totalAmount));
      setNoteInput(scanned.summaryNote);
      setBillScanResult({ ...scanned, previewUrl: compressed });
      showToast(
        `Gemini đã đọc hóa đơn ${formatVnd(scanned.totalAmount)} (chia đôi ${formatVnd(computeSplitBillShare(scanned.totalAmount))})!`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Chưa đọc được hóa đơn từ ảnh, bạn thử ảnh rõ hơn nhé.',
        'error',
      );
    } finally {
      setScanningBill(false);
    }
  };

  const handleSaveSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeMomoLink(momoLinkInput);
    if (momoLinkInput.trim() && !normalized) {
      showToast('Link MoMo chưa hợp lệ (ví dụ: https://me.momo.vn/...).', 'error');
      return;
    }
    updatePaymentProfile(activePersona, {
      momoLink: normalized || undefined,
      qrImageUrl: qrImageUrl || undefined,
      bankBin: bankBin || undefined,
      bankAccount: bankAccount.trim() || undefined,
      bankAccountName: existingMine?.bankAccountName?.trim() || undefined,
    });
    setSubTab('compose');
  };

  const handleSendMomo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (finalAmount <= 0 || submitting) {
      showToast('Hãy nhập số tiền hợp lệ lớn hơn 0đ.', 'error');
      return;
    }

    const meta = getMomoModeMeta(mode);
    const resolvedNote = noteInput.trim() || meta.defaultNote;
    setSubmitting(true);
    try {
      const sent = await sendChatCard({
        kind: 'momo',
        title: `${meta.label} · ${formatVnd(finalAmount)}`,
        subtitle: resolvedNote,
        momo: {
          mode,
          amount: finalAmount,
          ...(mode === 'split_bill' ? { totalBillAmount: parsedInputNumber } : {}),
          recipient,
          note: resolvedNote,
          status: 'pending',
        },
      });
      if (sent) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-2.5 rounded-2xl border border-[#d82d8b]/40 bg-[#22101a]/95 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('compose')}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              subTab === 'compose'
                ? 'bg-[#d82d8b] text-white'
                : 'bg-white/5 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            <Wallet className="h-3 w-3" />
            <span>Tạo thẻ MoMo</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('setup')}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              subTab === 'setup'
                ? 'bg-[#d82d8b] text-white'
                : 'bg-white/5 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            <QrCode className="h-3 w-3" />
            <span>Ví của {getPartnerName(activePersona)}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng MoMo"
          className="text-on-surface-variant hover:text-tertiary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {subTab === 'setup' ? (
        <form onSubmit={handleSaveSetup} className="space-y-2">
          <p className="text-[11px] text-on-surface-variant">
            Cài đặt thông tin nhận tiền của <strong className="text-tertiary">{getPartnerName(activePersona)}</strong>:
          </p>
          <input
            type="text"
            value={momoLinkInput}
            onChange={(e) => setMomoLinkInput(e.target.value)}
            placeholder="Link MoMo cá nhân (vd: https://me.momo.vn/...)"
            aria-label="Link nhận MoMo cá nhân"
            className="min-h-[36px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
          />

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={bankBin}
              onChange={(e) => setBankBin(e.target.value)}
              aria-label="Ngân hàng VietQR"
              className="min-h-[36px] rounded-xl border border-white/15 bg-black/45 px-2 text-xs text-tertiary focus:border-[#d82d8b] focus:outline-none"
            >
              <option value="">-- Ngân hàng (tùy chọn) --</option>
              {VIETQR_BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="Số tài khoản VietQR"
              aria-label="Số tài khoản VietQR"
              className="min-h-[36px] rounded-xl border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              ref={qrFileRef}
              type="file"
              accept="image/*"
              onChange={handlePickQrImage}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => qrFileRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-medium text-tertiary hover:bg-white/15"
            >
              <Upload className="h-3 w-3" />
              <span>{qrImageUrl ? 'Đổi ảnh QR MoMo' : 'Tải ảnh QR MoMo'}</span>
            </button>

            <button
              type="submit"
              className="min-h-[34px] rounded-full bg-[#d82d8b] px-4 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Lưu ví MoMo
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSendMomo} className="space-y-2.5">
          {/* Mode selector */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(
              [
                { id: 'transfer', label: '💸 Chuyển tiền' },
                { id: 'lixi', label: '🧧 Lì xì' },
                { id: 'split_bill', label: '🍜 Chia bill' },
                { id: 'couple_fund', label: '💑 Quỹ hẹn hò' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeChange(opt.id)}
                className={`rounded-xl border px-2 py-1.5 text-[11px] font-medium transition ${
                  mode === opt.id
                    ? 'border-[#d82d8b] bg-[#d82d8b]/25 text-white'
                    : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* AI Receipt Scanner (Gemini Vision + JSON Schema) */}
          <div className="rounded-xl border border-violet-300/30 bg-violet-500/10 p-2">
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
                    Quét ảnh hóa đơn đi ăn (AI)
                  </p>
                  <p className="truncate text-[10px] text-violet-200/75">
                    Gemini tự đọc tổng tiền &amp; điền thẻ Chia bill 50/50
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
                    <span>Quét bill</span>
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
                    Độ tin cậy: {billScanResult.confidence === 'high' ? 'Cao' : billScanResult.confidence === 'medium' ? 'Trung bình' : 'Thấp (nên kiểm tra lại)'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Recipient */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 px-2.5 py-1.5">
            <span className="text-[11px] text-on-surface-variant">Người nhận tiền:</span>
            <div className="flex gap-1">
              {[partnerPersona, activePersona].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setRecipient(p)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    recipient === p
                      ? 'bg-[#d82d8b] text-white'
                      : 'bg-white/5 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  {getPartnerName(p)}
                </button>
              ))}
            </div>
          </div>

          {/* Amount input & presets */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <label htmlFor="momo-amount-input" className="text-on-surface-variant">
                {mode === 'split_bill' ? 'Tổng hóa đơn (VNĐ)' : 'Số tiền (VNĐ)'}
              </label>
              {mode === 'split_bill' && (
                <span className="font-semibold text-secondary">
                  Chia đôi 50%: {formatVnd(finalAmount)}
                </span>
              )}
            </div>
            <input
              id="momo-amount-input"
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/[^\d]/g, ''))}
              placeholder="Nhập số tiền..."
              className="tabular-nums min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm font-semibold text-tertiary focus:border-[#d82d8b] focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap gap-1">
              {MOMO_QUICK_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountInput(String(amt))}
                  className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-medium text-tertiary hover:border-[#d82d8b]/60 hover:bg-[#d82d8b]/20"
                >
                  {formatVnd(amt)}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder={getMomoModeMeta(mode).defaultNote}
            maxLength={120}
            className="min-h-[36px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
          />

          {!recipientReady && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-100">
              <span>{getPartnerName(recipient)} chưa cài link/QR MoMo.</span>
              {recipient === activePersona && (
                <button
                  type="button"
                  onClick={() => setSubTab('setup')}
                  className="shrink-0 font-semibold underline"
                >
                  Cài ngay
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || finalAmount <= 0}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-[#d82d8b] px-4 text-xs font-semibold text-white shadow transition hover:brightness-110 disabled:opacity-50"
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>
              Gửi thẻ {getMomoModeMeta(mode).label} ({formatVnd(finalAmount)})
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
