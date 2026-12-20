import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Cloud,
  Fingerprint,
  Flag,
  HardDrive,
  Heart,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Share,
  Smartphone,
  Trash2,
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
import {
  getConfiguredRecipientEmails,
  isValidEmailAddress,
  normalizeEmailAddress,
} from '../../services/emailService';
import { CloudinaryUsageStats, fetchCloudinaryUsageDb } from '../../services/supabaseRepository';
import { parseTelegramChatIds } from '../../services/telegramService';

const CLOUD_USAGE_CACHE_TTL_MS = 60_000;
const cloudUsageCache = new Map<string, { stats: CloudinaryUsageStats | null; fetchedAt: number }>();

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
    emailConfig,
    updateEmailConfig,
    sendTestEmail,
    telegramConfig,
    updateTelegramConfig,
    sendTestTelegram,
    discoverTelegramChats,
    showToast,
  } = useLoveApp();

  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState(() => getLocalDateKey());
  const [msRepeat, setMsRepeat] = useState(true);
  const [cloudUsage, setCloudUsage] = useState<CloudinaryUsageStats | null>(null);
  const [loadingCloudUsage, setLoadingCloudUsage] = useState(false);

  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricCred, setBiometricCred] = useState<StoredBiometricCredential | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);

  const [emailA, setEmailA] = useState(emailConfig.emails?.gia_huy ?? '');
  const [emailB, setEmailB] = useState(emailConfig.emails?.thanh_yen ?? '');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  const [tgChatIdsInput, setTgChatIdsInput] = useState(() => telegramConfig.chatIds.join(', '));
  const [tgDiscovering, setTgDiscovering] = useState(false);
  const [tgTesting, setTgTesting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmailA(emailConfig.emails?.gia_huy ?? '');
    setEmailB(emailConfig.emails?.thanh_yen ?? '');

    setTgChatIdsInput(telegramConfig.chatIds.join(', '));
  }, [emailConfig, isOpen, telegramConfig]);

  const savedRecipients = useMemo(
    () =>
      getConfiguredRecipientEmails(emailConfig, {
        partnerAName: getPartnerName('gia_huy'),
        partnerBName: getPartnerName('thanh_yen'),
      }),
    [emailConfig, getPartnerName],
  );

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

  const albumUsage = useMemo(
    () => getAlbumCloudinaryUsage(state.albumMedia ?? [], cloudUsage?.storageLimitBytes),
    [cloudUsage?.storageLimitBytes, state.albumMedia],
  );

  useEffect(() => {
    if (!isOpen || !spaceId) return;
    const cached = cloudUsageCache.get(spaceId);
    if (cached && Date.now() - cached.fetchedAt < CLOUD_USAGE_CACHE_TTL_MS) {
      setCloudUsage(cached.stats);
      return;
    }
    let cancelled = false;
    setLoadingCloudUsage(true);
    void fetchCloudinaryUsageDb(spaceId)
      .then((res) => {
        cloudUsageCache.set(spaceId, { stats: res, fetchedAt: Date.now() });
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
      cloudUsageCache.set(spaceId, { stats: res, fetchedAt: Date.now() });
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

        {/* 7. Automated Couple Emails (Recap & Expense Manager via Gmail Apps Script / Resend) */}
        <div className="glass-card space-y-3 rounded-card p-5" data-testid="email-settings-section">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <Mail className="h-4 w-4 text-primary" />
              Email tự động
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                emailConfig.enabled && savedRecipients.length > 0
                  ? 'bg-mint-soft/15 text-mint-soft'
                  : 'bg-white/10 text-on-surface-variant'
              }`}
            >
              {emailConfig.enabled && savedRecipients.length > 0
                ? `Đang bật (${savedRecipients.length} email)`
                : 'Chưa bật'}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const cleanA = normalizeEmailAddress(emailA);
              const cleanB = normalizeEmailAddress(emailB);
              if (cleanA && !isValidEmailAddress(cleanA)) {
                showToast(`Email của ${getPartnerName('gia_huy')} chưa đúng định dạng.`, 'error');
                return;
              }
              if (cleanB && !isValidEmailAddress(cleanB)) {
                showToast(`Email của ${getPartnerName('thanh_yen')} chưa đúng định dạng.`, 'error');
                return;
              }
              const hasAnyEmail = Boolean(cleanA || cleanB);
              requireWriteAccess(() => {
                updateEmailConfig({
                  enabled: hasAnyEmail,
                  emails: { gia_huy: cleanA, thanh_yen: cleanB },
                  sendOnRecap: true,
                  autoMonthEndRecap: true,
                  sendOnExpenseAdded: true,
                  sendOnExpenseSettled: true,
                  timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
                });
              });
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-[11px] text-on-surface-variant">
                  Email của {getPartnerName('gia_huy')}
                </span>
                <input
                  type="email"
                  value={emailA}
                  onChange={(e) => setEmailA(e.target.value)}
                  placeholder="giahuy@gmail.com"
                  aria-label="Email của Gia Huy"
                  className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-[11px] text-on-surface-variant">
                  Email của {getPartnerName('thanh_yen')}
                </span>
                <input
                  type="email"
                  value={emailB}
                  onChange={(e) => setEmailB(e.target.value)}
                  placeholder="thanhyen@gmail.com"
                  aria-label="Email của Thanh Yên"
                  className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow transition hover:brightness-105"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>Lưu cài đặt Email</span>
              </button>

              <button
                type="button"
                disabled={sendingTestEmail || savedRecipients.length === 0}
                onClick={() =>
                  requireWriteAccess(async () => {
                    setSendingTestEmail(true);
                    try {
                      await sendTestEmail();
                    } finally {
                      setSendingTestEmail(false);
                    }
                  })
                }
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sendingTestEmail ? 'Đang gửi thử...' : 'Gửi thử ngay'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* 8. Automated Telegram Bot Notifications (Recap & Expense Manager) */}
        <div className="glass-card space-y-3 rounded-card p-5" data-testid="telegram-settings-section">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <Send className="h-4 w-4 text-primary" />
              Telegram tự động
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                telegramConfig.enabled && telegramConfig.chatIds.length > 0
                  ? 'bg-mint-soft/15 text-mint-soft'
                  : 'bg-white/10 text-on-surface-variant'
              }`}
            >
              {telegramConfig.enabled && telegramConfig.chatIds.length > 0
                ? `Đang bật (${telegramConfig.chatIds.length} chat)`
                : 'Chưa bật'}
            </span>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsedIds = parseTelegramChatIds(tgChatIdsInput);
              if (tgChatIdsInput.trim() && parsedIds.length === 0) {
                showToast('Chat ID Telegram chưa hợp lệ (phải là dãy số, vd: 123456789).', 'error');
                return;
              }
              requireWriteAccess(() => {
                updateTelegramConfig({
                  enabled: parsedIds.length > 0,
                  chatIds: parsedIds,
                  sendOnRecap: true,
                  autoMonthEndRecap: true,
                  sendOnExpenseAdded: true,
                  sendOnExpenseSettled: true,
                  timezoneOffsetMinutes: -new Date().getTimezoneOffset(),
                });
              });
            }}
            className="space-y-3"
          >
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-on-surface-variant">
                  Telegram Chat ID (nhập nhiều ID cách nhau dấu phẩy)
                </span>
                <button
                  type="button"
                  disabled={tgDiscovering}
                  onClick={() =>
                    requireWriteAccess(async () => {
                      setTgDiscovering(true);
                      try {
                        const found = await discoverTelegramChats();
                        if (found.length > 0) {
                          const merged = parseTelegramChatIds([
                            ...parseTelegramChatIds(tgChatIdsInput),
                            ...found.map((c) => c.chatId),
                          ]);
                          setTgChatIdsInput(merged.join(', '));
                        }
                      } finally {
                        setTgDiscovering(false);
                      }
                    })
                  }
                  className="inline-flex min-h-[26px] items-center gap-1 rounded-full border border-primary/40 bg-primary/15 px-2.5 text-[10px] font-semibold text-primary transition hover:bg-primary/25 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${tgDiscovering ? 'animate-spin' : ''}`} />
                  <span>{tgDiscovering ? 'Đang tìm...' : 'Tự lấy Chat ID'}</span>
                </button>
              </div>
              <input
                type="text"
                value={tgChatIdsInput}
                onChange={(e) => setTgChatIdsInput(e.target.value)}
                placeholder="VD: 123456789 (hoặc nhắn /start cho Bot rồi bấm Tự lấy Chat ID)"
                aria-label="Telegram Chat ID"
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-secondary px-4 text-xs font-semibold text-on-primary shadow transition hover:brightness-105"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Lưu cài đặt Telegram</span>
              </button>

              <button
                type="button"
                disabled={tgTesting || telegramConfig.chatIds.length === 0}
                onClick={() =>
                  requireWriteAccess(async () => {
                    setTgTesting(true);
                    try {
                      await sendTestTelegram();
                    } finally {
                      setTgTesting(false);
                    }
                  })
                }
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{tgTesting ? 'Đang gửi thử...' : 'Gửi thử Telegram'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </GlassModal>
  );
}
