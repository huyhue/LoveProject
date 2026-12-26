import { useEffect, useState } from 'react';
import { Save, SlidersHorizontal, X } from 'lucide-react';
import { ScheduleAnchorConfig, SpaId } from '../types/schedule';

export interface AnchorSettingsModalProps {
  readonly open: boolean;
  readonly anchor: ScheduleAnchorConfig;
  readonly onClose: () => void;
  readonly onSave: (next: ScheduleAnchorConfig) => void;
}

export function AnchorSettingsModal({
  open,
  anchor,
  onClose,
  onSave,
}: AnchorSettingsModalProps) {
  const [firstWeekSpa, setFirstWeekSpa] = useState<SpaId>(anchor.firstWeekSpa);
  const [tuesdayCycleOffset, setTuesdayCycleOffset] = useState<0 | 1 | 2 | 3>(
    anchor.tuesdayCycleOffset,
  );
  const [hourlyDebtRateVnd, setHourlyDebtRateVnd] = useState(String(anchor.hourlyDebtRateVnd));

  useEffect(() => {
    if (!open) return;
    setFirstWeekSpa(anchor.firstWeekSpa);
    setTuesdayCycleOffset(anchor.tuesdayCycleOffset);
    setHourlyDebtRateVnd(String(anchor.hourlyDebtRateVnd));
  }, [open, anchor]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      year: 2027,
      firstWeekSpa,
      tuesdayCycleOffset,
      hourlyDebtRateVnd: Math.max(1000, Number(hourlyDebtRateVnd) || 40_000),
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt mốc lịch 2027"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="glass-card w-full max-w-md space-y-4 rounded-card border border-white/15 bg-[#1b0e13]/95 p-5 text-xs shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <h3 className="font-display text-base font-semibold text-tertiary">
              Cài đặt Mốc Lịch 2027
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt mốc"
            className="rounded-lg p-1 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-on-surface-variant">Tuần đầu năm 2027 (01–03/01) làm ở Spa:</span>
          <select
            value={firstWeekSpa}
            onChange={(e) => setFirstWeekSpa(e.target.value as SpaId)}
            className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
          >
            <option value="ONDA">ONDA (mặc định theo Excel)</option>
            <option value="ROHA">ROHA</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-on-surface-variant">Chu kỳ Thứ 3 (2 tuần làm / 2 tuần nghỉ):</span>
          <select
            value={tuesdayCycleOffset}
            onChange={(e) => setTuesdayCycleOffset(Number(e.target.value) as 0 | 1 | 2 | 3)}
            className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
          >
            <option value={1}>Mặc định Excel: Nghỉ 05/01 &amp; 12/01 → Làm 19/01 &amp; 26/01</option>
            <option value={3}>Đảo ngược: Làm 05/01 &amp; 12/01 → Nghỉ 19/01 &amp; 26/01</option>
            <option value={0}>Làm 05/01 → Nghỉ 12/01 &amp; 19/01 → Làm 26/01</option>
            <option value={2}>Nghỉ 05/01 → Làm 12/01 &amp; 19/01 → Nghỉ 26/01</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-on-surface-variant">Đơn giá nợ đồng nghiệp (VNĐ/giờ):</span>
          <input
            type="number"
            step="1000"
            min="1000"
            value={hourlyDebtRateVnd}
            onChange={(e) => setHourlyDebtRateVnd(e.target.value)}
            className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary"
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-full border border-white/15 bg-white/5 px-4 text-xs text-on-surface-variant"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Áp dụng</span>
          </button>
        </div>
      </form>
    </div>
  );
}
