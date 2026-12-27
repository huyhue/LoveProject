import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Save, Sparkles, Trash2, X } from 'lucide-react';
import { computeHoursBetweenTimes } from '../services/scheduleGenerator';
import { getVietnamHoliday } from '../services/vietnamHolidaysService';
import {
  ColleagueDebtEntry,
  DayShiftOverride,
  GeneratedWorkDay,
  ShiftSegment,
  ShiftStatus,
  SpaId,
} from '../types/schedule';

export interface DayShiftDrawerProps {
  readonly day: GeneratedWorkDay | null;
  readonly hourlyDebtRateVnd: number;
  readonly onClose: () => void;
  readonly onSaveOverride: (override: DayShiftOverride, newDebt?: ColleagueDebtEntry) => void;
  readonly onResetDay: (date: string) => void;
}

const STATUS_OPTIONS: ReadonlyArray<{ id: ShiftStatus; label: string }> = [
  { id: 'scheduled', label: 'Ca cố định' },
  { id: 'off', label: 'Ngày nghỉ' },
  { id: 'overtime', label: 'Tăng ca / Nhân lương' },
  { id: 'swapped', label: 'Đổi ca' },
  { id: 'covered_for', label: 'Làm giúp đồng nghiệp (+)' },
  { id: 'covered_by', label: 'Nhờ đồng nghiệp làm giúp (-)' },
];

const HOUR_OPTIONS_24 = Array.from({ length: 24 }, (_, idx) =>
  String(idx + 1).padStart(2, '0'),
);
const MINUTE_OPTIONS_15 = ['00', '15', '30', '45'] as const;

function Time24Picker15m({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
}) {
  const [rawH = '07', rawM = '00'] = value.split(':');
  const hourVal = rawH === '00' ? '24' : rawH.padStart(2, '0');
  const minVal = MINUTE_OPTIONS_15.includes(rawM as (typeof MINUTE_OPTIONS_15)[number])
    ? rawM
    : '00';

  return (
    <div className="space-y-1">
      <span className="text-[10px] text-on-surface-variant">{label}</span>
      <div className="flex items-center gap-1">
        <select
          aria-label={`${label} (giờ)`}
          value={hourVal}
          onChange={(e) => onChange(`${e.target.value}:${minVal}`)}
          className="min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-1.5 text-xs text-tertiary"
        >
          {HOUR_OPTIONS_24.map((h) => (
            <option key={h} value={h}>
              {h}h
            </option>
          ))}
        </select>
        <span className="text-on-surface-variant">:</span>
        <select
          aria-label={`${label} (phút)`}
          value={minVal}
          onChange={(e) => onChange(`${hourVal}:${e.target.value}`)}
          className="min-h-[34px] w-full rounded-lg border border-white/15 bg-black/40 px-1.5 text-xs text-tertiary"
        >
          {MINUTE_OPTIONS_15.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function DayShiftDrawer({
  day,
  hourlyDebtRateVnd,
  onClose,
  onSaveOverride,
  onResetDay,
}: DayShiftDrawerProps) {
  const [spa, setSpa] = useState<SpaId>('ONDA');
  const [status, setStatus] = useState<ShiftStatus>('scheduled');
  const [segments, setSegments] = useState<ShiftSegment[]>([
    { id: 'seg-1', startTime: '17:30', endTime: '23:30', hours: 6, spa: 'ONDA' },
  ]);
  const [payMultiplier, setPayMultiplier] = useState('1');
  const [colleagueName, setColleagueName] = useState('');
  const [note, setNote] = useState('');
  const [createDebtEntry, setCreateDebtEntry] = useState(true);

  useEffect(() => {
    if (!day) return;
    setSpa(day.spa);
    setStatus(day.status);
    if (day.segments.length > 0) {
      setSegments(
        day.segments.map((s) => ({
          ...s,
          spa: s.spa ?? day.spa,
        })),
      );
    } else {
      setSegments([
        {
          id: 'seg-1',
          startTime: day.startTime || '17:30',
          endTime: day.endTime || '23:30',
          hours: day.hours > 0 ? day.hours : 6,
          spa: day.spa,
        },
      ]);
    }
    setPayMultiplier(String(day.payMultiplier || 1));
    setColleagueName(day.colleagueName);
    setNote(day.note);
    setCreateDebtEntry(true);
  }, [day]);

  useEffect(() => {
    if (!day) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [day, onClose]);

  if (!day) return null;

  const isDebtEligible = status === 'covered_for' || status === 'covered_by';
  const totalSegmentHours =
    status === 'off'
      ? 0
      : Math.round(segments.reduce((sum, s) => sum + (Number(s.hours) || 0), 0) * 100) / 100;
  const parsedMultiplier = Math.max(0.5, Number(payMultiplier) || 1);

  const updateSegment = (index: number, patch: Partial<ShiftSegment>) => {
    setSegments((prev) =>
      prev.map((seg, i) => {
        if (i !== index) return seg;
        const next = { ...seg, ...patch };
        if (patch.startTime !== undefined || patch.endTime !== undefined) {
          const autoHours = computeHoursBetweenTimes(next.startTime, next.endTime);
          if (autoHours > 0) {
            next.hours = autoHours;
          }
        }
        return next;
      }),
    );
  };

  const addSplitSegment = () => {
    setStatus((prev) => (prev === 'off' ? 'scheduled' : prev));
    setSegments((prev) => [
      ...prev,
      {
        id: `seg-${Date.now()}-${prev.length + 1}`,
        startTime: '17:30',
        endTime: '23:30',
        hours: 6,
        spa,
      },
    ]);
  };

  const removeSegment = (index: number) => {
    setSegments((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const isSplit = status !== 'off' && segments.length >= 2;
    const primary = segments[0];

    const override: DayShiftOverride = {
      date: day.date,
      spa,
      status,
      startTime: status === 'off' ? '' : (primary?.startTime ?? '17:30'),
      endTime: status === 'off' ? '' : (primary?.endTime ?? '23:30'),
      hours: status === 'off' ? 0 : totalSegmentHours,
      segments: isSplit
        ? segments.map((s) => ({ ...s, spa: s.spa ?? spa }))
        : undefined,
      payMultiplier: parsedMultiplier,
      colleagueName: colleagueName.trim() || undefined,
      note: note.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    let newDebt: ColleagueDebtEntry | undefined;
    if (isDebtEligible && createDebtEntry && colleagueName.trim() && totalSegmentHours > 0) {
      newDebt = {
        id: `debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: day.date,
        colleagueName: colleagueName.trim(),
        direction: status === 'covered_for' ? 'owed_to_me' : 'i_owe',
        hours: totalSegmentHours,
        ratePerHour: hourlyDebtRateVnd,
        note:
          note.trim() ||
          `${status === 'covered_for' ? 'Làm giúp' : 'Nhờ giúp'} ngày ${day.date}`,
        settled: false,
      };
    }

    onSaveOverride(override, newDebt);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chỉnh sửa ngày ${day.date}`}
      className="fixed inset-0 z-[60] flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#180c11] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-tertiary">
              Chi tiết ngày {day.date}
            </h3>
            <p className="text-xs text-on-surface-variant">
              Mặc định tuần {day.weekIndex + 1} · Spa {day.defaultSpa}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chỉnh sửa ngày"
            className="rounded-lg p-1.5 text-on-surface-variant hover:bg-white/10 hover:text-tertiary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {(() => {
            const holiday = getVietnamHoliday(day.date);
            if (!holiday) return null;
            return (
              <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 p-3">
                <div className="flex items-center gap-1.5 font-semibold text-amber-200">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>Ngày lễ: {holiday.name}</span>
                </div>
                <p className="mt-0.5 text-[11px] text-amber-100/80">
                  Gợi ý bật hệ số lương ngày lễ (x2 hoặc x3).
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStatus((prev) => (prev === 'off' ? 'overtime' : prev));
                      setPayMultiplier('3');
                      setNote((prev) => (prev.trim() ? prev : `${holiday.name} (x3)`));
                    }}
                    className="rounded-full border border-amber-300/50 bg-amber-400/25 px-3 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/35"
                  >
                    Áp dụng x3 ngày lễ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStatus((prev) => (prev === 'off' ? 'overtime' : prev));
                      setPayMultiplier('2');
                      setNote((prev) => (prev.trim() ? prev : `${holiday.name} (x2)`));
                    }}
                    className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-tertiary hover:bg-white/20"
                  >
                    Áp dụng x2
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Quick Presets */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-on-surface-variant">Chọn nhanh ca</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setStatus('scheduled');
                  setSegments([
                    { id: 'seg-1', startTime: '17:30', endTime: '23:30', hours: 6, spa },
                  ]);
                }}
                className="rounded-full border border-amber-300/40 bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-400/25"
              >
                Ca Vàng 6h (17:30–23:30)
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('scheduled');
                  setSegments([
                    { id: 'seg-1', startTime: '07:00', endTime: '17:00', hours: 10, spa },
                  ]);
                }}
                className="rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/25"
              >
                Ca Đỏ 10h (07:00–17:00)
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('scheduled');
                  setSegments([
                    { id: 'seg-1', startTime: '07:00', endTime: '11:00', hours: 4, spa },
                    { id: 'seg-2', startTime: '17:30', endTime: '23:30', hours: 6, spa },
                  ]);
                }}
                className="rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
              >
                Ca gãy Sáng+Tối (10h)
              </button>
              <button
                type="button"
                onClick={() => setStatus('off')}
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-on-surface-variant hover:text-tertiary"
              >
                Nghỉ (0h)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-on-surface-variant">Spa mặc định ngày</span>
              <select
                value={spa}
                onChange={(e) => {
                  const nextSpa = e.target.value as SpaId;
                  setSpa(nextSpa);
                  setSegments((prev) => prev.map((s) => ({ ...s, spa: nextSpa })));
                }}
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
              >
                <option value="ONDA">ONDA</option>
                <option value="ROHA">ROHA</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-on-surface-variant">Trạng thái</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ShiftStatus)}
                className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-xs text-tertiary"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {status !== 'off' && (
            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/25 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-tertiary">
                  Khung giờ làm ({segments.length >= 2 ? `Ca gãy · ${segments.length} ca` : '1 ca'} ·{' '}
                  {totalSegmentHours}h)
                </span>
                <button
                  type="button"
                  onClick={addSplitSegment}
                  className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
                >
                  <Plus className="h-3 w-3" />
                  <span>Thêm ca</span>
                </button>
              </div>

              {segments.map((seg, idx) => (
                <div
                  key={seg.id}
                  className="space-y-2 rounded-xl border border-white/10 bg-black/30 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-primary">Ca {idx + 1}</span>
                    <div className="flex items-center gap-2">
                      {segments.length >= 2 && (
                        <select
                          value={seg.spa ?? spa}
                          onChange={(e) =>
                            updateSegment(idx, { spa: e.target.value as SpaId })
                          }
                          aria-label={`Spa ca ${idx + 1}`}
                          className="rounded-lg border border-white/15 bg-black/40 px-2 py-0.5 text-[11px] text-tertiary"
                        >
                          <option value="ONDA">ONDA</option>
                          <option value="ROHA">ROHA</option>
                        </select>
                      )}
                      {segments.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSegment(idx)}
                          aria-label={`Xóa ca ${idx + 1}`}
                          className="rounded p-1 text-rose-300 hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_78px]">
                    <Time24Picker15m
                      label="Giờ vào"
                      value={seg.startTime}
                      onChange={(next) => updateSegment(idx, { startTime: next })}
                    />
                    <Time24Picker15m
                      label="Giờ ra"
                      value={seg.endTime}
                      onChange={(next) => updateSegment(idx, { endTime: next })}
                    />
                    <label className="space-y-1">
                      <span className="text-[10px] text-on-surface-variant">Số giờ</span>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max="24"
                        value={seg.hours}
                        onChange={(e) =>
                          updateSegment(idx, { hours: Math.max(0, Number(e.target.value) || 0) })
                        }
                        aria-label={`Số giờ ca ${idx + 1}`}
                        className="min-h-[34px] w-full rounded-lg border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-on-surface-variant">Hệ số nhân lương</span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[1, 1.5, 2, 3].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPayMultiplier(String(m))}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                    Number(payMultiplier) === m
                      ? 'bg-primary text-on-primary'
                      : 'border border-white/15 bg-white/5 text-on-surface-variant'
                  }`}
                >
                  x{m}
                </button>
              ))}
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="5"
                value={payMultiplier}
                onChange={(e) => setPayMultiplier(e.target.value)}
                aria-label="Hệ số lương"
                className="min-h-[32px] w-20 rounded-xl border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary"
              />
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-on-surface-variant">Đồng nghiệp (nếu đổi ca / làm giúp)</span>
            <input
              type="text"
              value={colleagueName}
              onChange={(e) => setColleagueName(e.target.value)}
              placeholder="VD: Chị Lan, Bé Vy..."
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
            />
          </label>

          {isDebtEligible && (
            <label className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 text-[11px] text-tertiary">
              <input
                type="checkbox"
                checked={createDebtEntry}
                onChange={(e) => setCreateDebtEntry(e.target.checked)}
                className="h-3.5 w-3.5 accent-primary"
              />
              <span>
                Tự động ghi vào Sổ nợ đồng nghiệp ({totalSegmentHours}h ×{' '}
                {hourlyDebtRateVnd.toLocaleString('vi-VN')}đ ={' '}
                {(totalSegmentHours * hourlyDebtRateVnd).toLocaleString('vi-VN')}đ)
              </span>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-on-surface-variant">Ghi chú ca làm</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Nhân lương x2 lễ, làm giúp ca tối..."
              aria-label="Ghi chú ca làm"
              className="w-full rounded-xl border border-white/15 bg-black/35 p-3 text-xs text-tertiary focus:border-primary focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {day.isOverridden ? (
              <button
                type="button"
                onClick={() => {
                  onResetDay(day.date);
                  onClose();
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 text-xs text-on-surface-variant hover:text-tertiary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Khôi phục mặc định</span>
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-5 text-xs font-semibold text-on-primary transition hover:opacity-90"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
