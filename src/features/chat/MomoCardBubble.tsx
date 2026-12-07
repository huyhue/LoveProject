import { useState } from 'react';
import { Check, CheckCheck, Copy, ExternalLink, Heart, QrCode, Wallet } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  buildVietQrUrl,
  formatVnd,
  getMomoModeMeta,
  MomoCardData,
} from '../../services/momoService';

export interface MomoCardBubbleProps {
  readonly messageId: string;
  readonly momo: MomoCardData;
  readonly isMine: boolean;
}

export function MomoCardBubble({ messageId, momo, isMine }: MomoCardBubbleProps) {
  const { activePersona } = useAuthGate();
  const { state, getPartnerName, updateMomoCardStatus, showToast } = useLoveApp();
  const [showQr, setShowQr] = useState(false);

  const modeMeta = getMomoModeMeta(momo.mode);
  const recipientProfile = state.theme.paymentProfiles?.[momo.recipient];
  const vietQrUrl = buildVietQrUrl(recipientProfile, momo.amount, momo.note);
  const momoQrUrl = recipientProfile?.qrImageUrl;
  const activeQrUrl = vietQrUrl || momoQrUrl || null;
  const [qrSource, setQrSource] = useState<'vietqr' | 'momo'>(vietQrUrl ? 'vietqr' : 'momo');

  const displayedQrUrl =
    qrSource === 'vietqr' && vietQrUrl ? vietQrUrl : momoQrUrl || vietQrUrl || null;

  const isRecipient = activePersona === momo.recipient;
  const recipientName = getPartnerName(momo.recipient);

  const handleCopyDetails = async () => {
    const parts = [
      `Số tiền: ${formatVnd(momo.amount)}`,
      momo.note ? `Lời nhắn: ${momo.note}` : '',
      recipientProfile?.bankAccount ? `STK: ${recipientProfile.bankAccount}` : '',
      recipientProfile?.momoLink ? `MoMo: ${recipientProfile.momoLink}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard?.writeText(parts.join(' | '));
      showToast('Đã copy thông tin chuyển khoản!', 'success');
    } catch {
      showToast('Không thể copy tự động trên trình duyệt này.', 'info');
    }
  };

  return (
    <div
      data-testid={`momo-card-${messageId}`}
      className={`min-w-[230px] rounded-xl border p-3 ${
        isMine
          ? 'border-on-primary/25 bg-black/20 text-on-primary'
          : 'border-[#d82d8b]/45 bg-[#d82d8b]/15 text-tertiary'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-90">
          <Wallet className="h-3.5 w-3.5" />
          <span>
            {modeMeta.emoji} {modeMeta.label}
          </span>
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
            momo.status === 'received'
              ? 'bg-emerald-500/25 text-emerald-200'
              : momo.status === 'sent'
                ? 'bg-amber-400/25 text-amber-100'
                : isMine
                  ? 'bg-black/25 text-on-primary'
                  : 'bg-white/15 text-tertiary'
          }`}
        >
          {momo.status === 'received'
            ? 'Đã nhận ❤️'
            : momo.status === 'sent'
              ? 'Đã chuyển ✓'
              : 'Chờ chuyển'}
        </span>
      </div>

      <p className="tabular-nums mt-1.5 font-display text-xl font-bold tracking-tight">
        {formatVnd(momo.amount)}
      </p>

      {momo.mode === 'split_bill' && typeof momo.totalBillAmount === 'number' && (
        <p className="text-[10px] opacity-85">
          Tổng hóa đơn {formatVnd(momo.totalBillAmount)} · Chia đôi 50%
        </p>
      )}

      <p className="mt-1 text-[11px] font-medium opacity-95">Nhận bởi: {recipientName}</p>
      {momo.note && <p className="mt-0.5 text-[11px] opacity-90">“{momo.note}”</p>}

      {/* Action Controls */}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {recipientProfile?.momoLink && (
          <a
            href={recipientProfile.momoLink}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:brightness-110 ${
              isMine ? 'bg-black/30 text-on-primary' : 'bg-[#d82d8b] text-white'
            }`}
          >
            <span>Mở MoMo</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        )}

        {activeQrUrl && (
          <button
            type="button"
            onClick={() => setShowQr((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              isMine ? 'bg-black/25 text-on-primary' : 'bg-white/15 text-tertiary hover:bg-white/25'
            }`}
          >
            <QrCode className="h-3 w-3" />
            <span>{showQr ? 'Ẩn QR' : 'Xem mã QR'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleCopyDetails()}
          aria-label="Copy số tiền và thông tin"
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
            isMine ? 'bg-black/20 text-on-primary' : 'bg-white/10 text-tertiary hover:bg-white/20'
          }`}
        >
          <Copy className="h-3 w-3" />
          <span>Copy</span>
        </button>

        {momo.status === 'pending' && !isRecipient && (
          <button
            type="button"
            onClick={() => updateMomoCardStatus(messageId, 'sent')}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            <Check className="h-3 w-3" />
            <span>Đã chuyển ✓</span>
          </button>
        )}

        {momo.status === 'sent' && isRecipient && (
          <button
            type="button"
            onClick={() => updateMomoCardStatus(messageId, 'received')}
            className="inline-flex items-center gap-1 rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm transition hover:brightness-105"
          >
            <Heart className="h-3 w-3 fill-white" />
            <span>Đã nhận ❤️</span>
          </button>
        )}

        {momo.status === 'received' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-medium text-emerald-200">
            <CheckCheck className="h-3 w-3" />
            <span>Hoàn tất</span>
          </span>
        )}
      </div>

      {/* Expandable QR Preview */}
      {showQr && displayedQrUrl && (
        <div className="mt-2.5 space-y-2 rounded-xl border border-white/20 bg-white p-2.5 text-center text-slate-800">
          {vietQrUrl && momoQrUrl && (
            <div className="flex justify-center gap-1">
              <button
                type="button"
                onClick={() => setQrSource('vietqr')}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  qrSource === 'vietqr'
                    ? 'bg-[#d82d8b] text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                VietQR tự điền tiền
              </button>
              <button
                type="button"
                onClick={() => setQrSource('momo')}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                  qrSource === 'momo' ? 'bg-[#d82d8b] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                QR MoMo cá nhân
              </button>
            </div>
          )}
          <img
            src={displayedQrUrl}
            alt={`Mã QR nhận ${formatVnd(momo.amount)} của ${recipientName}`}
            className="mx-auto max-h-52 w-auto rounded-lg object-contain"
          />
          <p className="text-[10px] font-medium text-slate-600">
            {qrSource === 'vietqr' && vietQrUrl
              ? `Mở MoMo quét QR · Tự điền ${formatVnd(momo.amount)}`
              : `Mã QR MoMo của ${recipientName}`}
          </p>
        </div>
      )}
    </div>
  );
}
