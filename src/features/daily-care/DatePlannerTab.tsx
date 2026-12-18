import { useState } from 'react';
import {
  CalendarHeart,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Luggage,
  MapPin,
  MessageCircleHeart,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import {
  DATE_BUDGET_PRESETS,
  DEFAULT_DATE_PACKING_SUGGESTIONS,
  describeDatePlanCountdown,
} from '../../services/datePlannerService';
import { buildGoogleMapsDirectionsUrl } from '../../services/mapService';
import { formatVnd } from '../../services/expenseService';
import { LocationPickerField, LocationValue } from '../memory-jar/LocationPickerField';

const DEFAULT_LOCATION: LocationValue = {
  enabled: false,
  placeName: '',
  lat: 10.7769,
  lng: 106.7009,
};

function addDaysDateKey(daysAhead: number, base: Date = new Date()): string {
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + daysAhead);
  return getLocalDateKey(target);
}

export function DatePlannerTab() {
  const { requireWriteAccess } = useAuthGate();
  const {
    now,
    datePlans,
    getPartnerName,
    addDatePlan,
    toggleDatePlanChecklist,
    addDatePlanChecklistItem,
    toggleDatePlanStatus,
    deleteDatePlan,
    shareDatePlanToChat,
    showToast,
  } = useLoveApp();

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => addDaysDateKey(1));
  const [time, setTime] = useState('19:30');
  const [budgetRaw, setBudgetRaw] = useState('');
  const [note, setNote] = useState('');
  const [location, setLocation] = useState<LocationValue>(DEFAULT_LOCATION);
  const [packingItems, setPackingItems] = useState<string[]>([
    'Sạc dự phòng 🔋',
    'Áo khoác mỏng 🧥',
  ]);
  const [newPackingInput, setNewPackingInput] = useState('');
  const [inlineItemInputs, setInlineItemInputs] = useState<Record<string, string>>({});

  const handleAddDraftPacking = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    if (packingItems.some((item) => item.toLowerCase() === clean.toLowerCase())) return;
    setPackingItems((prev) => [...prev, clean]);
    setNewPackingInput('');
  };

  const handleRemoveDraftPacking = (label: string) => {
    setPackingItems((prev) => prev.filter((item) => item !== label));
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date || !time) return;

    const parsedBudget = Number(budgetRaw.replace(/[^\d]/g, ''));
    requireWriteAccess(() => {
      if (
        !addDatePlan({
          title,
          date,
          time,
          placeName: location.placeName.trim() || undefined,
          lat: location.enabled ? location.lat : undefined,
          lng: location.enabled ? location.lng : undefined,
          budgetVnd: Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : undefined,
          note: note.trim() || undefined,
          checklistLabels: packingItems,
        })
      ) {
        return;
      }

      setTitle('');
      setBudgetRaw('');
      setNote('');
      setLocation(DEFAULT_LOCATION);
      setPackingItems(['Sạc dự phòng 🔋', 'Áo khoác mỏng 🧥']);
    });
  };

  const upcomingPlans = datePlans.filter((p) => p.status === 'upcoming');
  const completedPlans = datePlans.filter((p) => p.status === 'completed');
  const totalUpcomingBudget = upcomingPlans.reduce((sum, p) => sum + (p.budgetVnd ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-tertiary">
            Kế hoạch hẹn hò &amp; Đếm ngược buổi đi chơi
          </h3>
          <p className="text-xs text-on-surface-variant">
            Lên lịch giờ hẹn, ghim điểm trên bản đồ, danh sách đồ cần mang và dự chi cho hai bạn
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 font-medium text-secondary">
            {upcomingPlans.length} buổi sắp tới
          </span>
          {totalUpcomingBudget > 0 && (
            <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 font-medium text-amber-100">
              Dự chi: {formatVnd(totalUpcomingBudget)}
            </span>
          )}
        </div>
      </div>

      {/* Create Date Plan Composer */}
      <form
        onSubmit={handleCreatePlan}
        data-testid="date-planner-form"
        className="glass-card space-y-4 rounded-card p-4 sm:p-5"
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
          <CalendarHeart className="h-4 w-4" />
          <span>Lên lịch buổi đi chơi sắp tới</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6">
            <label className="mb-1 block text-xs text-on-surface-variant">Tên buổi hẹn</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-label="Tên buổi hẹn"
              placeholder="Ví dụ: Đi cà phê rooftop & xem phim tối"
              maxLength={100}
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs text-on-surface-variant">Ngày đi chơi</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Ngày hẹn"
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="mb-1 block text-xs text-on-surface-variant">Giờ hẹn</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="Giờ hẹn"
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-5">
            <label className="mb-1 block text-xs text-on-surface-variant">
              Dự chi buổi hẹn (VNĐ)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={budgetRaw}
              onChange={(e) => setBudgetRaw(e.target.value)}
              aria-label="Dự chi hẹn hò"
              placeholder="Ví dụ: 500000"
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DATE_BUDGET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBudgetRaw(String(amt))}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] text-on-surface-variant hover:border-amber-300/45 hover:text-amber-100"
                >
                  {formatVnd(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="sm:col-span-7">
            <label className="mb-1 block text-xs text-on-surface-variant">
              Tên quán / Địa điểm nhanh (hoặc chọn trên bản đồ bên dưới)
            </label>
            <input
              type="text"
              value={location.placeName}
              onChange={(e) =>
                setLocation((prev) => ({ ...prev, placeName: e.target.value }))
              }
              aria-label="Tên địa điểm hẹn hò"
              placeholder="Ví dụ: Highlands Hồ Con Rùa, CGV Landmark 81..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú nhỏ (trang phục, đặt bàn trước, vé...)"
              className="mt-2 min-h-[36px] w-full rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* Reusable Leaflet Map Location Picker */}
        <LocationPickerField value={location} onChange={setLocation} onNotify={showToast} />

        {/* Packing Checklist Draft */}
        <div className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
              <Luggage className="h-3.5 w-3.5" />
              <span>Checklist đồ cần mang ({packingItems.length})</span>
            </span>
          </div>

          {packingItems.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {packingItems.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center gap-1 rounded-full border border-secondary/35 bg-secondary/15 px-2.5 py-1 text-xs text-tertiary"
                >
                  <span>{item}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDraftPacking(item)}
                    aria-label={`Bỏ ${item}`}
                    className="rounded-full p-0.5 text-on-surface-variant hover:text-error"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_DATE_PACKING_SUGGESTIONS.filter(
              (s) => !packingItems.some((p) => p.toLowerCase() === s.toLowerCase()),
            ).map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => handleAddDraftPacking(suggestion)}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-on-surface-variant hover:border-secondary/45 hover:text-tertiary"
              >
                + {suggestion}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newPackingInput}
              onChange={(e) => setNewPackingInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddDraftPacking(newPackingInput);
                }
              }}
              aria-label="Thêm đồ cần mang"
              placeholder="Thêm món khác (vd: Máy ảnh film, Ô che mưa...)"
              className="min-h-[36px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => handleAddDraftPacking(newPackingInput)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-medium text-tertiary hover:bg-white/20"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Thêm đồ</span>
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-5 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105 disabled:opacity-50"
          >
            <CalendarHeart className="h-4 w-4" />
            <span>Lưu kế hoạch hẹn hò</span>
          </button>
        </div>
      </form>

      {/* Scheduled Dates List */}
      <div className="space-y-3">
        {datePlans.length === 0 ? (
          <div className="glass-card rounded-card p-6 text-center text-sm text-on-surface-variant">
            Chưa có lịch hẹn nào — hãy lên kế hoạch buổi đi chơi tiếp theo cho hai bạn nhé!
          </div>
        ) : (
          [...upcomingPlans, ...completedPlans].map((plan) => {
            const isCompleted = plan.status === 'completed';
            const countdown = describeDatePlanCountdown(plan, now);
            const hasCoords = typeof plan.lat === 'number' && typeof plan.lng === 'number';
            const inlineVal = inlineItemInputs[plan.id] ?? '';

            return (
              <div
                key={plan.id}
                data-testid={`date-plan-card-${plan.id}`}
                className={`glass-card space-y-3 rounded-card p-4 sm:p-5 ${
                  isCompleted ? 'opacity-70' : 'border border-primary/25'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-display text-base font-semibold text-tertiary">
                        {plan.title}
                      </h4>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isCompleted
                            ? 'bg-mint-soft/15 text-mint-soft'
                            : countdown.isSoon
                              ? 'bg-rose-500/20 text-rose-200'
                              : 'bg-primary/15 text-primary'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{isCompleted ? 'Đã đi cùng nhau' : countdown.label}</span>
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-on-surface-variant">
                      <span>
                        📅 {formatDisplayDate(plan.date)} · {plan.time}
                      </span>
                      {plan.placeName && (
                        <span className="inline-flex items-center gap-1 text-tertiary">
                          <MapPin className="h-3.5 w-3.5 text-primary" />
                          <span>{plan.placeName}</span>
                        </span>
                      )}
                      {plan.budgetVnd && plan.budgetVnd > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-amber-200">
                          <Wallet className="h-3.5 w-3.5" />
                          <span>Dự chi: {formatVnd(plan.budgetVnd)}</span>
                        </span>
                      )}
                    </div>

                    {plan.note && (
                      <p className="mt-1 text-xs italic text-on-surface-variant">{plan.note}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {hasCoords && (
                      <a
                        href={buildGoogleMapsDirectionsUrl(plan.lat!, plan.lng!)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:border-primary/45"
                      >
                        <ExternalLink className="h-3 w-3 text-primary" />
                        <span>Chỉ đường</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void shareDatePlanToChat(plan)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:border-primary/45"
                    >
                      <MessageCircleHeart className="h-3 w-3 text-primary" />
                      <span>Gửi vào Chat</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => toggleDatePlanStatus(plan.id))}
                      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary hover:border-mint-soft/50"
                    >
                      <CheckCircle2 className="h-3 w-3 text-mint-soft" />
                      <span>{isCompleted ? 'Mở lại' : 'Đã đi xong'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => deleteDatePlan(plan.id))}
                      aria-label={`Xóa kế hoạch ${plan.title}`}
                      className="rounded-full p-1.5 text-on-surface-variant hover:bg-white/10 hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Checklist đồ cần mang */}
                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
                    Checklist chuẩn bị ({plan.checklist.filter((i) => i.checkedBy.length > 0).length}/
                    {plan.checklist.length})
                  </p>
                  {plan.checklist.length > 0 && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {plan.checklist.map((item) => {
                        const checked = item.checkedBy.length > 0;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              requireWriteAccess(() => toggleDatePlanChecklist(plan.id, item.id))
                            }
                            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                              checked
                                ? 'border-mint-soft/40 bg-mint-soft/10 text-tertiary'
                                : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2">
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                  checked
                                    ? 'border-mint-soft bg-mint-soft text-[#13201b]'
                                    : 'border-white/25'
                                }`}
                              >
                                {checked && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                              <span className={checked ? 'line-through opacity-80' : ''}>
                                {item.label}
                              </span>
                            </span>
                            {checked && (
                              <span className="shrink-0 text-[10px] text-mint-soft">
                                {item.checkedBy.map((p) => getPartnerName(p)).join(', ')}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={inlineVal}
                      onChange={(e) =>
                        setInlineItemInputs((prev) => ({ ...prev, [plan.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          requireWriteAccess(() => {
                            addDatePlanChecklistItem(plan.id, inlineVal);
                            setInlineItemInputs((prev) => ({ ...prev, [plan.id]: '' }));
                          });
                        }
                      }}
                      placeholder="Thêm đồ cần mang cho buổi này..."
                      className="min-h-[32px] flex-1 rounded-lg border border-white/10 bg-black/30 px-2.5 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        requireWriteAccess(() => {
                          addDatePlanChecklistItem(plan.id, inlineVal);
                          setInlineItemInputs((prev) => ({ ...prev, [plan.id]: '' }));
                        })
                      }
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-medium text-tertiary hover:bg-white/20"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Thêm</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
