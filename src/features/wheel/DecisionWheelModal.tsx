import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Dices, Plus, RotateCcw, Sparkles, Trash2, Volume2, VolumeX } from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  computeWheelTargetRotation,
  describeWheelSliceArc,
  playWheelTickSound,
  playWheelWinChime,
  polarToCartesian,
  WHEEL_SLICE_COLORS,
} from '../../services/wheelService';
import { WheelCategory, WheelOption } from '../../types/app';

export interface DecisionWheelModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const CATEGORIES: { id: WheelCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'food', label: 'Ăn gì?' },
  { id: 'place', label: 'Đi đâu?' },
  { id: 'home', label: 'Ở nhà' },
];

const CATEGORY_BADGES: Record<WheelCategory, string> = {
  food: 'Ăn uống',
  place: 'Đi chơi',
  home: 'Ở nhà',
};

function truncateSliceLabel(text: string, max = 16): string {
  const clean = text.trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1)}…`;
}

export function DecisionWheelModal({ isOpen, onClose }: DecisionWheelModalProps) {
  const { requireWriteAccess } = useAuthGate();
  const {
    state,
    addWheelOption,
    toggleWheelOptionActive,
    deleteWheelOption,
    announceWheelDecision,
  } = useLoveApp();

  const [categoryFilter, setCategoryFilter] = useState<WheelCategory | 'all'>('all');
  const [rotationDeg, setRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelOption | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [newCategory, setNewCategory] = useState<WheelCategory>('food');
  const [newLabel, setNewLabel] = useState('');
  const [newNote, setNewNote] = useState('');

  const spinTimersRef = useRef<number[]>([]);

  const clearSpinTimers = () => {
    for (const t of spinTimersRef.current) {
      window.clearTimeout(t);
    }
    spinTimersRef.current = [];
  };

  useEffect(() => {
    return () => clearSpinTimers();
  }, []);

  const allOptions = state.wheelOptions ?? [];
  const filteredOptions = useMemo(() => {
    return categoryFilter === 'all'
      ? allOptions
      : allOptions.filter((o) => o.category === categoryFilter);
  }, [allOptions, categoryFilter]);

  const activeSlices = useMemo(
    () => filteredOptions.filter((o) => o.isActive),
    [filteredOptions],
  );

  const handleSpin = () => {
    if (isSpinning || activeSlices.length === 0) return;
    clearSpinTimers();

    const winnerIdx = Math.floor(Math.random() * activeSlices.length);
    const chosen = activeSlices[winnerIdx];
    const nextAngle = computeWheelTargetRotation(rotationDeg, winnerIdx, activeSlices.length, 6);

    setWinner(null);
    setIsSpinning(true);
    setRotationDeg(nextAngle);

    if (soundEnabled) {
      const tickOffsets = [150, 320, 510, 730, 990, 1290, 1640, 2050, 2520, 3050, 3600];
      for (const ms of tickOffsets) {
        spinTimersRef.current.push(window.setTimeout(() => playWheelTickSound(), ms));
      }
    }

    const doneTimer = window.setTimeout(() => {
      setIsSpinning(false);
      setWinner(chosen);
      if (soundEnabled) {
        playWheelWinChime();
      }
    }, 4150);
    spinTimersRef.current.push(doneTimer);
  };

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    requireWriteAccess(() => {
      addWheelOption({
        category: newCategory,
        label: newLabel,
        note: newNote,
      });
      setNewLabel('');
      setNewNote('');
    });
  };

  const sliceAngle = activeSlices.length > 0 ? 360 / activeSlices.length : 360;

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Vòng quay Hôm nay ăn gì / Đi đâu?"
      subtitle="Hết cảnh “ăn gì cũng được” — quay một vòng là chốt kèo ngay"
      headerExtra={
        <button
          type="button"
          onClick={() => setSoundEnabled((prev) => !prev)}
          title={soundEnabled ? 'Tắt âm thanh vòng quay' : 'Bật âm thanh vòng quay'}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-tertiary transition hover:bg-white/20"
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5 text-secondary" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-on-surface-variant" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? 'Có âm' : 'Im lặng'}</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Interactive SVG Wheel */}
        <div className="flex flex-col items-center space-y-4 lg:col-span-6">
          <div className="flex flex-wrap justify-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                disabled={isSpinning}
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setWinner(null);
                }}
                className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  categoryFilter === cat.id
                    ? 'bg-primary text-on-primary'
                    : 'border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Wheel Container */}
          <div className="relative flex w-full max-w-[310px] items-center justify-center pt-3">
            {/* Top 12-o'clock pointer */}
            <div
              className="pointer-events-none absolute top-0 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
              aria-hidden="true"
            >
              <svg width="28" height="24" viewBox="0 0 28 24">
                <polygon
                  points="14,22 2,2 26,2"
                  fill="#f6c28b"
                  stroke="#fff8f2"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="relative aspect-square w-full rounded-full border-4 border-white/20 bg-[#1c1015] p-1 shadow-[0_18px_45px_rgba(10,4,8,0.65)]">
              {activeSlices.length === 0 ? (
                <div className="flex h-full w-full flex-col items-center justify-center rounded-full px-6 text-center text-xs text-on-surface-variant">
                  <Dices className="mb-2 h-8 w-8 text-primary/70" />
                  Chưa có lựa chọn nào đang bật trong nhóm này. Hãy bật hoặc thêm món mới ở bên cạnh!
                </div>
              ) : (
                <svg
                  viewBox="0 0 320 320"
                  className="h-full w-full"
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                    transition: isSpinning
                      ? 'transform 4.1s cubic-bezier(0.17, 0.67, 0.12, 0.99)'
                      : 'none',
                  }}
                >
                  {activeSlices.length === 1 ? (
                    <circle cx="160" cy="160" r="152" fill={WHEEL_SLICE_COLORS[0]} />
                  ) : (
                    activeSlices.map((opt, idx) => {
                      const startAngle = idx * sliceAngle;
                      const endAngle = startAngle + sliceAngle;
                      const midAngle = startAngle + sliceAngle / 2;
                      const labelPoint = polarToCartesian(160, 160, 100, midAngle);
                      const fill = WHEEL_SLICE_COLORS[idx % WHEEL_SLICE_COLORS.length];

                      return (
                        <g key={opt.id}>
                          <path
                            d={describeWheelSliceArc(160, 160, 152, startAngle, endAngle)}
                            fill={fill}
                            stroke="rgba(255,248,242,0.22)"
                            strokeWidth="1.5"
                          />
                          <text
                            x={labelPoint.x}
                            y={labelPoint.y}
                            fill="#fff8f2"
                            fontSize={activeSlices.length > 8 ? '9.5' : '11'}
                            fontWeight="600"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${midAngle - 90} ${labelPoint.x} ${labelPoint.y})`}
                          >
                            {truncateSliceLabel(opt.label, activeSlices.length > 8 ? 13 : 16)}
                          </text>
                        </g>
                      );
                    })
                  )}
                  {activeSlices.length === 1 && (
                    <text
                      x="160"
                      y="108"
                      fill="#fff8f2"
                      fontSize="13"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {truncateSliceLabel(activeSlices[0].label, 22)}
                    </text>
                  )}
                </svg>
              )}

              {/* Center Spin Hub */}
              <button
                type="button"
                disabled={isSpinning || activeSlices.length === 0}
                onClick={handleSpin}
                className="absolute left-1/2 top-1/2 z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#fff8f2]/80 bg-gradient-to-br from-primary to-secondary text-xs font-bold tracking-wide text-on-primary shadow-[0_6px_20px_rgba(0,0,0,0.55)] transition hover:scale-105 active:scale-95 disabled:opacity-60"
              >
                {isSpinning ? '...' : 'QUAY!'}
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={isSpinning || activeSlices.length === 0}
            onClick={handleSpin}
            className="inline-flex min-h-[44px] w-full max-w-[310px] items-center justify-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-6 text-sm font-semibold text-on-primary shadow-lg transition hover:brightness-105 active:scale-95 disabled:opacity-55"
          >
            <Dices className="h-4 w-4" />
            <span>{isSpinning ? 'Đang quay chọn kèo...' : 'Quay chọn hôm nay!'}</span>
          </button>

          {/* Winning Result Banner */}
          {winner && !isSpinning && (
            <div className="glass-card animate-fade-in-scale w-full max-w-[360px] rounded-2xl border border-secondary/50 bg-secondary/10 p-4 text-center">
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-secondary/20 px-3 py-0.5 text-[11px] font-semibold text-secondary">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Chốt đơn {CATEGORY_BADGES[winner.category]}</span>
              </div>
              <p className="mt-1 font-display text-xl font-semibold text-tertiary">{winner.label}</p>
              {winner.note && (
                <p className="mt-1 text-xs text-on-surface-variant">{winner.note}</p>
              )}
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => announceWheelDecision(winner)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary shadow transition hover:brightness-105"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Chốt đơn &amp; báo người thương</span>
                </button>
                <button
                  type="button"
                  onClick={handleSpin}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-on-surface-variant hover:text-tertiary"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Quay lại</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Manage Favorites & Activities */}
        <div className="space-y-4 lg:col-span-6">
          <form onSubmit={handleAddOption} className="glass-card space-y-3 rounded-card p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Thêm quán ruột / hoạt động mới
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {(['food', 'place', 'home'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setNewCategory(cat)}
                  className={`min-h-[32px] rounded-full px-3 py-1 text-xs font-medium transition ${
                    newCategory === cat
                      ? 'bg-secondary/25 text-secondary ring-1 ring-secondary/50'
                      : 'border border-white/10 bg-white/5 text-on-surface-variant'
                  }`}
                >
                  {CATEGORY_BADGES[cat]}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Tên món ăn, quán quen hoặc hoạt động..."
              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Ghi chú ngắn (không bắt buộc)..."
                className="min-h-[38px] flex-1 rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm</span>
              </button>
            </div>
          </form>

          <div className="glass-card rounded-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                Danh sách trên vòng quay ({activeSlices.length}/{filteredOptions.length} đang bật)
              </h3>
            </div>

            <div className="warm-scroll max-h-[320px] space-y-2 overflow-y-auto pr-1">
              {filteredOptions.map((opt) => (
                <div
                  key={opt.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 transition ${
                    opt.isActive
                      ? 'border-white/15 bg-white/5'
                      : 'border-white/5 bg-black/25 opacity-60'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-secondary">
                        {CATEGORY_BADGES[opt.category]}
                      </span>
                      <p className="truncate text-xs font-medium text-tertiary">{opt.label}</p>
                    </div>
                    {opt.note && (
                      <p className="mt-0.5 truncate text-[11px] text-on-surface-variant">
                        {opt.note}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => toggleWheelOptionActive(opt.id))}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        opt.isActive
                          ? 'bg-mint-soft/20 text-mint-soft'
                          : 'bg-white/10 text-on-surface-variant'
                      }`}
                    >
                      {opt.isActive ? 'Đang bật' : 'Tạm ẩn'}
                    </button>
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => deleteWheelOption(opt.id))}
                      aria-label="Xóa lựa chọn"
                      className="rounded-full p-1.5 text-on-surface-variant transition hover:text-error"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </GlassModal>
  );
}
