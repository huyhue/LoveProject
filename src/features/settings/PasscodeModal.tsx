import { useEffect, useState } from 'react';
import { ArrowRight, Delete, Eye, Fingerprint, Heart, Loader2, Lock } from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  getBiometricLabel,
  getStoredBiometricCredential,
  isPlatformBiometricAvailable,
  StoredBiometricCredential,
} from '../../services/biometricAuthService';
import { PersonaId } from '../../types/app';

export function PasscodeModal() {
  const {
    isPasscodeModalOpen,
    closePasscodeModal,
    activePersona,
    unlockWithPasscode,
    unlockWithBiometric,
  } = useAuthGate();
  const { state, spaceId, getPartnerName, showToast } = useLoveApp();

  const [selectedPersona, setSelectedPersona] = useState<PersonaId>(activePersona);
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricCred, setBiometricCred] = useState<StoredBiometricCredential | null>(null);

  useEffect(() => {
    if (!isPasscodeModalOpen) {
      setPin('');
      setErrorMsg('');
      setBiometricBusy(false);
      return;
    }
    setSelectedPersona(activePersona);
    setBiometricCred(getStoredBiometricCredential(spaceId));

    let active = true;
    void isPlatformBiometricAvailable().then((avail) => {
      if (active) {
        setBiometricAvailable(avail);
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePasscodeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
    };
  }, [isPasscodeModalOpen, activePersona, closePasscodeModal, spaceId]);

  if (!isPasscodeModalOpen) return null;

  const biometricLabel = getBiometricLabel();

  const handleBiometricUnlock = async () => {
    if (biometricBusy || submitting) return;
    setBiometricBusy(true);
    setErrorMsg('');
    try {
      const result = await unlockWithBiometric(spaceId, state.profile.passcodeHash);
      if (!result.ok) {
        setErrorMsg(result.error);
        setBiometricCred(getStoredBiometricCredential(spaceId));
        return;
      }
      showToast(
        `Đã mở khóa bằng ${biometricLabel} (${getPartnerName(result.persona)})!`,
        'success',
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pin.length < 4) {
      setErrorMsg('Mã bí mật cần từ 4 đến 6 chữ số.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    const ok = await unlockWithPasscode(pin, state.profile.passcodeHash, selectedPersona, spaceId);
    setSubmitting(false);

    if (!ok) {
      setErrorMsg('Mã bí mật chưa đúng, thử lại nhé!');
      return;
    }

    const name =
      selectedPersona === 'gia_huy' ? state.profile.partnerAName : state.profile.partnerBName;
    showToast(`Đã mở khóa với tư cách ${name}!`, 'success');
  };

  const appendDigit = (digit: string) => {
    if (pin.length >= 6) return;
    setErrorMsg('');
    setPin((prev) => prev + digit);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0d0609]/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Mở khóa không gian riêng"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePasscodeModal();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="glass-panel animate-fade-in-scale w-full max-w-md rounded-modal p-6 text-center sm:p-7"
      >
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary shadow-[0_0_24px_rgba(244,162,158,0.25)]">
          <Lock className="h-5 w-5" />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-widest text-secondary">
          Bảo vệ quyền chỉnh sửa
        </p>
        <h2 className="mt-1 font-display text-2xl font-semibold text-tertiary">
          Mở khóa không gian riêng
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-on-surface-variant">
          Nhập mã bí mật chung để thêm lời nhắn, tick checklist, tải ảnh kỷ niệm hoặc chỉnh sửa cài đặt.
          Mỗi lần mở khóa sẽ giữ đăng nhập trong 7 ngày.
        </p>

        {/* Biometric quick-unlock when enrolled on this phone/browser */}
        {biometricAvailable && biometricCred && (
          <div className="mt-4">
            <button
              type="button"
              disabled={biometricBusy || submitting}
              onClick={() => void handleBiometricUnlock()}
              data-testid="biometric-unlock-button"
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-primary/45 bg-gradient-to-r from-primary/25 to-secondary/20 px-4 text-xs font-semibold text-tertiary shadow-[0_6px_22px_rgba(244,162,158,0.2)] transition hover:border-primary/70 hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {biometricBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Đang xác thực {biometricLabel}...</span>
                </>
              ) : (
                <>
                  <Fingerprint className="h-4 w-4 text-primary" />
                  <span>
                    Mở nhanh bằng {biometricLabel} ({getPartnerName(biometricCred.persona)})
                  </span>
                </>
              )}
            </button>
            <div className="mt-3 flex items-center gap-2 text-[10px] uppercase tracking-wider text-on-surface-variant/70">
              <span className="h-px flex-1 bg-white/10" />
              <span>hoặc nhập mã PIN</span>
              <span className="h-px flex-1 bg-white/10" />
            </div>
          </div>
        )}

        {/* Single-role selection for the login session */}
        <div className="mt-4">
          <p className="mb-2 text-xs text-on-surface-variant">
            Chọn 1 vai trò đăng nhập (cố định trong phiên này):
          </p>
          <div
            className="grid grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Chọn vai trò đăng nhập"
          >
            {(
              [
                { id: 'gia_huy', name: state.profile.partnerAName },
                { id: 'thanh_yen', name: state.profile.partnerBName },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={selectedPersona === p.id}
                onClick={() => setSelectedPersona(p.id)}
                className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                  selectedPersona === p.id
                    ? 'border-primary/60 bg-primary/25 text-primary'
                    : 'border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                <Heart className="h-3.5 w-3.5" />
                <span>Tôi là {p.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Masked PIN input */}
        <div className="mt-5">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => {
              setErrorMsg('');
              setPin(e.target.value.replace(/\D/g, '').slice(0, 6));
            }}
            placeholder="Nhập mã 4–6 số..."
            autoFocus
            className="tabular-nums min-h-[48px] w-full rounded-2xl border border-white/20 bg-black/40 px-4 text-center text-xl tracking-[0.4em] text-tertiary placeholder:text-xs placeholder:tracking-normal placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
          />
        </div>

        {/* Compact Keypad 0-9 */}
        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="tabular-nums flex min-h-[40px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm font-medium text-tertiary transition hover:bg-white/15 active:scale-95"
            >
              {d}
            </button>
          ))}
        </div>

        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => setPin((prev) => prev.slice(0, -1))}
            className="inline-flex items-center gap-1 text-xs text-on-surface-variant hover:text-tertiary"
          >
            <Delete className="h-3.5 w-3.5" />
            <span>Xóa 1 số</span>
          </button>
        </div>

        {errorMsg && (
          <p className="mt-2 rounded-xl bg-error-container/40 px-3 py-2 text-xs text-on-error-container">
            {errorMsg}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary text-sm font-semibold text-on-primary shadow-lg transition hover:brightness-105 active:scale-95"
          >
            <span>{submitting ? 'Đang kiểm tra...' : 'Mở khóa ngay'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={closePasscodeModal}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full text-xs text-on-surface-variant transition hover:text-tertiary"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Tiếp tục ở chế độ chỉ xem</span>
          </button>
        </div>
      </form>
    </div>
  );
}
