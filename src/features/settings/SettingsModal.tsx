import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Flag,
  HardDrive,
  Heart,
  KeyRound,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import { exportBackupJson, parseBackupJson } from '../../services/storageService';

export interface SettingsModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { isUnlocked, requireWriteAccess } = useAuthGate();
  const {
    state,
    storageUsage,
    updateProfile,
    addCustomMilestone,
    deleteCustomMilestone,
    changePasscode,
    importBackupState,
    resetToDemoState,
    showToast,
  } = useLoveApp();

  const [partnerA, setPartnerA] = useState(state.profile.partnerAName);
  const [partnerB, setPartnerB] = useState(state.profile.partnerBName);
  const [startDate, setStartDate] = useState(state.profile.startDate);

  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState(() => getLocalDateKey());
  const [msRepeat, setMsRepeat] = useState(true);

  const [newPin, setNewPin] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    requireWriteAccess(() => {
      updateProfile({
        partnerAName: partnerA,
        partnerBName: partnerB,
        startDate,
      });
    });
  };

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

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(newPin)) {
      showToast('Mã bí mật mới phải gồm 4 đến 6 chữ số.', 'error');
      return;
    }
    requireWriteAccess(async () => {
      await changePasscode(newPin);
      setNewPin('');
    });
  };

  const handleExport = () => {
    const json = exportBackupJson(state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yeu-moi-ngay-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã tải xuống file sao lưu JSON.', 'success');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      importBackupState(parsed);
      setPartnerA(parsed.profile.partnerAName);
      setPartnerB(parsed.profile.partnerBName);
      setStartDate(parsed.profile.startDate);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'File JSON không hợp lệ.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title="Cài đặt không gian"
      subtitle="Tùy biến ngày kỷ niệm, bảo mật mã bí mật và sao lưu dữ liệu cục bộ"
    >
      <div className="space-y-6">
        {!isUnlocked && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-xs text-secondary">
            <span>Bạn đang ở Chế độ xem. Bấm lưu hoặc thay đổi sẽ yêu cầu nhập mã bí mật.</span>
          </div>
        )}

        {/* 1. Couple Profile */}
        <form onSubmit={handleSaveProfile} className="glass-card space-y-4 rounded-card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Heart className="h-4 w-4" />
            Thông tin cặp đôi
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-on-surface-variant">
                Tên bạn thứ nhất
              </label>
              <input
                type="text"
                value={partnerA}
                onChange={(e) => setPartnerA(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-on-surface-variant">
                Tên bạn thứ hai
              </label>
              <input
                type="text"
                value={partnerB}
                onChange={(e) => setPartnerB(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] uppercase tracking-wider text-on-surface-variant">
                <Calendar className="h-3 w-3" />
                Ngày bắt đầu yêu
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-on-surface-variant">
              Quy ước: Ngày bắt đầu được tính là Ngày 1 bên nhau.
            </span>
            <button
              type="submit"
              className="min-h-[38px] rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105"
            >
              Lưu thông tin
            </button>
          </div>
        </form>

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

        {/* 3. Passcode Security */}
        <form onSubmit={handleChangePin} className="glass-card space-y-3 rounded-card p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
            <KeyRound className="h-4 w-4 text-primary" />
            Đổi mã bí mật chung
          </h3>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Nhập mã mới (4–6 chữ số)..."
              className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[42px] rounded-full bg-white/15 px-5 text-xs font-semibold text-tertiary transition hover:bg-white/25"
            >
              Cập nhật mã
            </button>
          </div>
        </form>

        {/* 4. Local Storage Quota & Backup */}
        <div className="glass-card space-y-4 rounded-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-tertiary">
              <HardDrive className="h-4 w-4 text-secondary" />
              Bộ nhớ cục bộ &amp; Sao lưu JSON
            </h3>
            <span className="rounded-full bg-mint-soft/15 px-2.5 py-0.5 text-[11px] font-medium text-mint-soft">
              100% riêng tư trên trình duyệt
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
                Dung lượng sắp đầy (&ge; 80%). Hãy xuất file sao lưu JSON hoặc xóa bớt ảnh cũ.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20"
            >
              <Download className="h-4 w-4 text-secondary" />
              <span>Xuất bản sao lưu (.json)</span>
            </button>

            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => requireWriteAccess(() => importRef.current?.click())}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20"
            >
              <Upload className="h-4 w-4 text-primary" />
              <span>Nhập dữ liệu (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => requireWriteAccess(resetToDemoState)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-3.5 text-xs text-on-surface-variant transition hover:text-error"
              title="Khôi phục dữ liệu mẫu"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Dữ liệu mẫu</span>
            </button>
          </div>
        </div>
      </div>
    </GlassModal>
  );
}
