import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Cloud,
  Fingerprint,
  Flag,
  HardDrive,
  Heart,
  Plus,
  QrCode,
  RefreshCw,
  Share,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { formatStorageSize, getAlbumCloudinaryUsage } from '../../services/albumMediaService';
import {
  clearStoredBiometricCredential,
  getBiometricLabel,
  getStoredBiometricCredential,
  isPlatformBiometricAvailable,
  registerBiometricPasskey,
  StoredBiometricCredential,
} from '../../services/biometricAuthService';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import { compressImageFile } from '../../services/imageCompressor';
import {
  hasAnyPaymentMethod,
  normalizeMomoLink,
  VIETQR_BANKS,
} from '../../services/momoService';
import { CloudinaryUsageStats, fetchCloudinaryUsageDb } from '../../services/supabaseRepository';

export interface SettingsModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { isUnlocked, activePersona, passcodeHash, requireWriteAccess } = useAuthGate();
  const {
    state,
    spaceId,
    syncStatus,
    storageUsage,
    getPartnerName,
    addCustomMilestone,
    deleteCustomMilestone,
    updatePaymentProfile,
    showToast,
  } = useLoveApp();

  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState(() => getLocalDateKey());
  const [msRepeat, setMsRepeat] = useState(true);
  const [cloudUsage, setCloudUsage] = useState<CloudinaryUsageStats | null>(null);
  const [loadingCloudUsage, setLoadingCloudUsage] = useState(false);

  // Payment profile state for activePersona
  const myPaymentProfile = state.theme.paymentProfiles?.[activePersona];
  const [momoLinkDraft, setMomoLinkDraft] = useState('');
  const [qrImageDraft, setQrImageDraft] = useState('');
  const [bankBinDraft, setBankBinDraft] = useState('');
  const [bankAccountDraft, setBankAccountDraft] = useState('');
  const [bankAccountNameDraft, setBankAccountNameDraft] = useState('');
  const qrUploadRef = useRef<HTMLInputElement | null>(null);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricCred, setBiometricCred] = useState<StoredBiometricCredential | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setBiometricCred(getStoredBiometricCredential(spaceId));
    let active = true;
    void isPlatformBiometricAvailable().then((avail) => {
      if (active) setBiometricSupported(avail);
    });
    return () => {
      active = false;
    };
  }, [isOpen, spaceId]);

  useEffect(() => {
    if (!isOpen) return;
    setMomoLinkDraft(myPaymentProfile?.momoLink ?? '');
    setQrImageDraft(myPaymentProfile?.qrImageUrl ?? '');
    setBankBinDraft(myPaymentProfile?.bankBin ?? '');
    setBankAccountDraft(myPaymentProfile?.bankAccount ?? '');
    setBankAccountNameDraft(myPaymentProfile?.bankAccountName ?? '');
  }, [isOpen, myPaymentProfile]);

  const albumUsage = useMemo(
    () => getAlbumCloudinaryUsage(state.albumMedia ?? [], cloudUsage?.storageLimitBytes),
    [cloudUsage?.storageLimitBytes, state.albumMedia],
  );

  useEffect(() => {
    if (!isOpen || !spaceId) return;
    let cancelled = false;
    setLoadingCloudUsage(true);
    void fetchCloudinaryUsageDb(spaceId)
      .then((res) => {
        if (!cancelled) {
          setCloudUsage(res);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingCloudUsage(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, spaceId]);

  const refreshCloudUsage = async () => {
    if (!spaceId || loadingCloudUsage) return;
    setLoadingCloudUsage(true);
    try {
      const res = await fetchCloudinaryUsageDb(spaceId);
      setCloudUsage(res);
    } finally {
      setLoadingCloudUsage(false);
    }
  };

  const { isStandalone, isIos, canNativePrompt, triggerInstall } = usePwaInstall();
  const {
    supported: pushSupported,
    permission: pushPermission,
    isSubscribed: pushSubscribed,
    isBusy: pushBusy,
    needsIosHomeScreen,
    enableNotifications,
  } = usePushNotifications();

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    requireWriteAccess(() => {
      addCustomMilestone({
        title: msTitle.trim(),
        date: msDate,
        yearlyRepeat: msRepeat,
      });
      setMsTitle('');
    });
  };

  const handleSelectQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 600,
        maxBytes: 120 * 1024,
      });
      setQrImageDraft(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không đọc được ảnh QR.', 'error');
    }
  };

  const handleSavePaymentProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeMomoLink(momoLinkDraft);
    if (momoLinkDraft.trim() && !normalized) {
      showToast('Link MoMo chưa hợp lệ (vd: https://me.momo.vn/...).', 'error');
      return;
    }
    requireWriteAccess(() => {
      updatePaymentProfile(activePersona, {
        momoLink: normalized || undefined,
        qrImageUrl: qrImageDraft || undefined,
        bankBin: bankBinDraft || undefined,
        bankAccount: bankAccountDraft.trim() || undefined,
        bankAccountName: bankAccountNameDraft.trim() || undefined,
      });
    });
  };

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title="Cài đặt không gian"
    >
      <div className="space-y-6">
        {!isUnlocked && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-xs text-secondary">
            <span>Bạn đang ở Chế độ xem. Bấm lưu hoặc thay đổi sẽ yêu cầu nhập mã bí mật.</span>
          </div>
        )}

        {/* 1. Couple Profile (Fixed) */}
        <div className="glass-card space-y-4 rounded-card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Heart className="h-4 w-4" />
            Thông tin cặp đôi
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wider text-on-surface-variant">
                Tên bạn thứ nhất
              </p>
              <div className="flex min-h-[42px] items-center rounded-xl border border-white/10 bg-black/25 px-3 text-sm font-medium text-tertiary">
                {state.profile.partnerAName}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[11px] uppercase tracking-wider text-on-surface-variant">
                Tên bạn thứ hai
              </p>
              <div className="flex min-h-[42px] items-center rounded-xl border border-white/10 bg-black/25 px-3 text-sm font-medium text-tertiary">
                {state.profile.partnerBName}
              </div>
            </div>
            <div>
              <p className="mb-1 flex items-center gap-1 text-[11px] uppercase tracking-wider text-on-surface-variant">
                <Calendar className="h-3 w-3" />
                Ngày bắt đầu yêu
              </p>
              <div className="tabular-nums flex min-h-[42px] items-center rounded-xl border border-white/10 bg-black/25 px-3 text-sm font-medium text-tertiary">
                {formatDisplayDate(state.profile.startDate)}
              </div>
            </div>
          </div>
        </div>

        {/* 1.5 Couple MoMo & VietQR Receiving Profiles */}
        <div className="glass-card space-y-4 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-pink-300">
              <Wallet className="h-4 w-4 text-[#d82d8b]" />
              Ví MoMo &amp; VietQR nhận tiền trong Chat
            </h3>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {(['gia_huy', 'thanh_yen'] as const).map((p) => {
                const ready = hasAnyPaymentMethod(state.theme.paymentProfiles?.[p]);
                return (
                  <span
                    key={p}
                    className={`rounded-full px-2.5 py-0.5 font-medium ${
                      ready
                        ? 'bg-emerald-500/15 text-emerald-200'
                        : 'bg-white/10 text-on-surface-variant'
                    }`}
                  >
                    {getPartnerName(p)}: {ready ? 'Đã cài' : 'Chưa cài'}
                  </span>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSavePaymentProfile} className="space-y-3">
            <p className="text-xs text-on-surface-variant">
              Cấu hình cho tài khoản đang mở khóa:{' '}
              <strong className="text-tertiary">{getPartnerName(activePersona)}</strong>
            </p>

            <input
              type="text"
              value={momoLinkDraft}
              onChange={(e) => setMomoLinkDraft(e.target.value)}
              placeholder="Link nhận tiền MoMo cá nhân (vd: https://me.momo.vn/...)"
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={bankBinDraft}
                onChange={(e) => setBankBinDraft(e.target.value)}
                className="min-h-[40px] rounded-xl border border-white/15 bg-black/45 px-2.5 text-xs text-tertiary focus:border-[#d82d8b] focus:outline-none"
              >
                <option value="">-- Ngân hàng VietQR --</option>
                {VIETQR_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.code} · {b.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={bankAccountDraft}
                onChange={(e) => setBankAccountDraft(e.target.value)}
                placeholder="Số tài khoản nhận"
                className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
              />
              <input
                type="text"
                value={bankAccountNameDraft}
                onChange={(e) => setBankAccountNameDraft(e.target.value)}
                placeholder="Tên chủ tài khoản"
                className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-[#d82d8b] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <input
                  ref={qrUploadRef}
                  type="file"
                  accept="image/*"
                  onChange={handleSelectQrFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => qrUploadRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-xs font-medium text-tertiary transition hover:bg-white/15"
                >
                  <QrCode className="h-3.5 w-3.5 text-pink-300" />
                  <span>{qrImageDraft ? 'Đổi ảnh QR MoMo' : 'Tải ảnh QR MoMo'}</span>
                </button>
                {qrImageDraft && (
                  <img
                    src={qrImageDraft}
                    alt="QR MoMo xem trước"
                    className="h-10 w-10 rounded-lg border border-white/15 bg-white object-contain"
                  />
                )}
              </div>

              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#d82d8b] px-4 text-xs font-semibold text-white shadow transition hover:brightness-110"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Lưu thông tin MoMo</span>
              </button>
            </div>
          </form>
        </div>

        {/* 2. Custom Milestones */}
        <div className="glass-card space-y-4 rounded-card p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-secondary">
              <Flag className="h-4 w-4" />
              Mốc kỷ niệm tùy chỉnh
            </h3>
            <span className="tabular-nums text-xs text-on-surface-variant">
              {state.customMilestones.length} mốc đang theo dõi
            </span>
          </div>

          <div className="space-y-2">
            {state.customMilestones.map((ms) => (
              <div
                key={ms.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5"
              >
                <div>
                  <p className="text-sm font-medium text-tertiary">{ms.title}</p>
                  <p className="text-xs text-on-surface-variant">
                    {formatDisplayDate(ms.date)} · {ms.yearlyRepeat ? 'Lặp lại hằng năm' : 'Một lần'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => deleteCustomMilestone(ms.id))}
                  aria-label="Xóa mốc kỷ niệm"
                  className="p-1.5 text-on-surface-variant hover:text-error"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddMilestone} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              type="text"
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="Tên mốc (vd: Sinh nhật Gia Huy)..."
              className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary sm:col-span-5"
            />
            <input
              type="date"
              value={msDate}
              onChange={(e) => setMsDate(e.target.value)}
              className="min-h-[40px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary sm:col-span-3"
            />
            <label className="flex items-center justify-center gap-1.5 text-xs text-on-surface-variant sm:col-span-2">
              <input
                type="checkbox"
                checked={msRepeat}
                onChange={(e) => setMsRepeat(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#f4a29e]"
              />
              <span>Hằng năm</span>
            </label>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-white/15 px-3 text-xs font-semibold text-tertiary hover:bg-white/25 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm</span>
            </button>
          </form>
        </div>

        {/* 3. Supabase Cloud Sync & Storage Quota */}
        <div className="glass-card space-y-4 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <HardDrive className="h-4 w-4 text-secondary" />
              Đồng bộ Supabase &amp; Dung lượng
            </h3>
            <span className="rounded-full bg-mint-soft/15 px-2.5 py-0.5 text-[11px] font-medium text-mint-soft">
              {syncStatus === 'synced'
                ? 'Supabase Realtime đang bật'
                : syncStatus === 'syncing'
                  ? 'Đang đồng bộ Supabase...'
                  : 'Đang dùng bộ nhớ đệm cục bộ'}
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="text-on-surface-variant">Dung lượng trình duyệt đã dùng</span>
              <span className="tabular-nums font-semibold text-tertiary">
                {storageUsage.mbFormatted} MB / {storageUsage.limitMb} MB ({storageUsage.percent}%)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${
                  storageUsage.isWarning ? 'bg-error' : 'bg-gradient-to-r from-primary to-secondary'
                }`}
                style={{ width: `${storageUsage.percent}%` }}
              />
            </div>
            {storageUsage.isWarning && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-error">
                <AlertTriangle className="h-3.5 w-3.5" />
                Dung lượng sắp đầy (&ge; 80%). Hãy xóa bớt ảnh cũ để giải phóng bộ nhớ.
              </p>
            )}
          </div>

          {/* Album & Cloudinary Cloud Storage Quota */}
          <div className="space-y-2.5 border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
                <Cloud className="h-3.5 w-3.5 text-primary" />
                <span>Lưu lượng Album trên Cloudinary</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="tabular-nums font-semibold text-tertiary">
                  {formatStorageSize(albumUsage.totalBytes)} / {formatStorageSize(albumUsage.limitBytes)}{' '}
                  ({albumUsage.percent}%)
                </span>
                {spaceId && (
                  <button
                    type="button"
                    onClick={() => void refreshCloudUsage()}
                    disabled={loadingCloudUsage}
                    title="Cập nhật dung lượng Cloudinary"
                    aria-label="Cập nhật dung lượng Cloudinary"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface-variant transition hover:text-tertiary disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingCloudUsage ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all ${
                  albumUsage.percent >= 80
                    ? 'bg-error'
                    : 'bg-gradient-to-r from-primary to-secondary'
                }`}
                style={{ width: `${albumUsage.barPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-0.5 text-tertiary">
                  {albumUsage.imageCount} ảnh · {formatStorageSize(albumUsage.imageBytes)}
                </span>
                <span className="rounded-full border border-white/10 bg-black/25 px-2.5 py-0.5 text-tertiary">
                  {albumUsage.videoCount} video · {formatStorageSize(albumUsage.videoBytes)}
                </span>
              </div>
              <span className="tabular-nums text-secondary">
                Còn trống {formatStorageSize(Math.max(0, albumUsage.limitBytes - albumUsage.totalBytes))}
              </span>
            </div>

            <p className="text-[11px] leading-relaxed text-on-surface-variant">
              {cloudUsage ? (
                <>
                  Tổng Cloudinary toàn tài khoản ({cloudUsage.plan}):{' '}
                  <strong className="text-tertiary">
                    {formatStorageSize(cloudUsage.storageUsageBytes)}
                  </strong>{' '}
                  / {formatStorageSize(cloudUsage.storageLimitBytes)} · Băng thông:{' '}
                  {formatStorageSize(cloudUsage.bandwidthUsageBytes)} · Credits:{' '}
                  {cloudUsage.creditsUsage.toFixed(2)}/{cloudUsage.creditsLimit}
                </>
              ) : (
                <>
                  Tổng dung lượng gói Cloudinary cho Album &amp; media:{' '}
                  <strong className="text-tertiary">
                    {formatStorageSize(albumUsage.limitBytes)}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>
        </div>

        {/* 4. Install as Mobile App (PWA for Android & iPhone) */}
        <div className="glass-card space-y-3 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <Smartphone className="h-4 w-4 text-primary" />
              Cài thành App trên điện thoại (PWA)
            </h3>
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {isStandalone ? 'Đang chạy dạng App' : 'Android & iPhone'}
            </span>
          </div>

          {isStandalone ? (
            <p className="text-xs text-mint-soft">
              Ứng dụng đang chạy toàn màn hình trên màn hình chính của bạn!
            </p>
          ) : (
            <div className="space-y-3">
              {canNativePrompt && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await triggerInstall();
                    if (res === 'accepted') {
                      showToast('Đã thêm Yêu Mỗi Ngày ra màn hình chính!', 'success');
                    }
                  }}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow-md transition hover:brightness-105"
                >
                  <Smartphone className="h-4 w-4" />
                  <span>Cài đặt App lên màn hình chính ngay</span>
                </button>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    isIos ? 'border-primary/40 bg-primary/10' : 'border-white/10 bg-black/25'
                  }`}
                >
                  <p className="mb-1 font-semibold text-tertiary">Trên iPhone / iPad (Safari)</p>
                  <ol className="list-inside list-decimal space-y-1 text-[11px] leading-relaxed text-on-surface-variant">
                    <li>Mở web bằng trình duyệt <strong>Safari</strong>.</li>
                    <li>
                      Bấm nút <Share className="mx-0.5 inline h-3 w-3 text-primary" />{' '}
                      <strong>Chia sẻ</strong> ở thanh dưới.
                    </li>
                    <li>
                      Chọn <strong>Thêm vào MH chính</strong> → bấm <strong>Thêm</strong>.
                    </li>
                  </ol>
                </div>

                <div
                  className={`rounded-xl border p-3 text-xs ${
                    !isIos ? 'border-secondary/35 bg-secondary/10' : 'border-white/10 bg-black/25'
                  }`}
                >
                  <p className="mb-1 font-semibold text-tertiary">Trên Android (Chrome)</p>
                  <ol className="list-inside list-decimal space-y-1 text-[11px] leading-relaxed text-on-surface-variant">
                    <li>Mở web bằng trình duyệt <strong>Chrome</strong>.</li>
                    <li>Bấm biểu tượng <strong>⋮</strong> ở góc trên bên phải.</li>
                    <li>
                      Chọn <strong>Thêm vào màn hình chính</strong> (hoặc <strong>Cài đặt ứng dụng</strong>).
                    </li>
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 5. Web Push Notifications */}
        <div className="glass-card space-y-3 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <Bell className="h-4 w-4 text-primary" />
              Thông báo đẩy trên thiết bị (Web Push)
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                pushSubscribed
                  ? 'bg-mint-soft/15 text-mint-soft'
                  : 'bg-white/10 text-on-surface-variant'
              }`}
            >
              {needsIosHomeScreen
                ? 'Cần mở từ Màn hình chính'
                : !pushSupported
                  ? 'Chưa hỗ trợ'
                  : pushPermission === 'denied'
                    ? 'Đang bị chặn'
                    : pushSubscribed
                      ? 'Đã bật'
                      : 'Chưa bật'}
            </span>
          </div>

          {needsIosHomeScreen ? (
            <div className="rounded-xl border border-primary/35 bg-primary/10 px-3.5 py-2.5 text-xs leading-relaxed text-on-surface">
              Trên iPhone/iPad (iOS 16.4+), hãy thực hiện bước{' '}
              <strong>Thêm vào MH chính</strong> ở trên rồi mở app từ biểu tượng ngoài màn hình
              chính để bật Web Push.
            </div>
          ) : !pushSupported ? (
            <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs text-on-surface-variant">
              Trình duyệt hiện tại không hỗ trợ Web Push. Hãy thử bằng Chrome, Edge hoặc Safari PWA.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pushPermission === 'denied' && (
                <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  Quyền thông báo đang bị chặn trong cài đặt trình duyệt. Hãy bật lại quyền Thông
                  báo cho trang này rồi bấm đăng ký lại.
                </div>
              )}

              {pushSubscribed ? (
                <p className="text-xs text-mint-soft">
                  Thiết bị này đã bật thông báo đẩy và luôn sẵn sàng nhận tin từ người thương.
                </p>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={() => void enableNotifications()}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow-md transition hover:brightness-105 disabled:opacity-60"
                >
                  <Bell className="h-4 w-4" />
                  <span>{pushBusy ? 'Đang đăng ký...' : 'Bật thông báo trên thiết bị này'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* 6. Biometric Passkey (WebAuthn: Face ID / Fingerprint) */}
        <div className="glass-card space-y-3 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <Fingerprint className="h-4 w-4 text-primary" />
              Mở khóa sinh trắc học ({getBiometricLabel()})
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                biometricCred
                  ? 'bg-mint-soft/15 text-mint-soft'
                  : 'bg-white/10 text-on-surface-variant'
              }`}
            >
              {!biometricSupported
                ? 'Chưa hỗ trợ'
                : biometricCred
                  ? `Đã bật (${getPartnerName(biometricCred.persona)})`
                  : 'Chưa bật'}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-on-surface-variant">
            Mở khóa nhanh bằng Face ID / Touch ID trên iPhone hoặc Vân tay / Khuôn mặt trên Android thay cho nhập mã PIN 4–6 số. Dữ liệu sinh trắc học được bảo vệ trực tiếp trong phần cứng điện thoại.
          </p>

          {!biometricSupported ? (
            <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs text-on-surface-variant">
              Thiết bị/trình duyệt hiện tại chưa hỗ trợ WebAuthn sinh trắc học hoặc chưa chạy qua HTTPS.
            </div>
          ) : !isUnlocked ? (
            <button
              type="button"
              onClick={() => requireWriteAccess(() => {})}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20"
            >
              <Fingerprint className="h-4 w-4 text-primary" />
              <span>Mở khóa bằng PIN trước để thiết lập {getBiometricLabel()}</span>
            </button>
          ) : (
            <div className="space-y-2.5">
              {biometricCred && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-soft/25 bg-mint-soft/10 px-3.5 py-2 text-xs text-tertiary">
                  <span>
                    Đang gắn với <strong>{getPartnerName(biometricCred.persona)}</strong> ({biometricCred.deviceLabel})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearStoredBiometricCredential(spaceId);
                      setBiometricCred(null);
                      showToast(`Đã tắt mở khóa ${getBiometricLabel()} trên thiết bị này.`, 'info');
                    }}
                    className="rounded-full border border-white/15 bg-black/30 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20"
                  >
                    Tắt trên máy này
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={biometricBusy}
                onClick={async () => {
                  if (!passcodeHash || biometricBusy) return;
                  setBiometricBusy(true);
                  try {
                    const created = await registerBiometricPasskey({
                      spaceId,
                      persona: activePersona,
                      personaName: getPartnerName(activePersona),
                      passcodeHash,
                    });
                    setBiometricCred(created);
                    showToast(
                      `Đã bật mở khóa ${getBiometricLabel()} cho ${getPartnerName(activePersona)}!`,
                      'success',
                    );
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : 'Không thể đăng ký sinh trắc học.',
                      'error',
                    );
                  } finally {
                    setBiometricBusy(false);
                  }
                }}
                data-testid="enroll-biometric-button"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow-md transition hover:brightness-105 disabled:opacity-60"
              >
                <Fingerprint className="h-4 w-4" />
                <span>
                  {biometricBusy
                    ? 'Đang chờ xác thực thiết bị...'
                    : biometricCred
                      ? `Đăng ký lại ${getBiometricLabel()} cho ${getPartnerName(activePersona)}`
                      : `Bật mở khóa ${getBiometricLabel()} cho ${getPartnerName(activePersona)}`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </GlassModal>
  );
}
