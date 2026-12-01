import { useMemo, useRef, useState } from 'react';
import {
  BookHeart,
  Expand,
  Heart,
  Image,
  ImagePlus,
  List,
  Pencil,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { formatDisplayDate, getLocalDateKey } from '../../services/dateCalculator';
import { compressImageFile } from '../../services/imageCompressor';
import { LoveJarCategory, LoveJarSlip, MemoryTag } from '../../types/app';
import { MemoryMapTab } from './MemoryMapTab';

export interface MemoryJarPanelProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

const MEMORY_TAGS: { id: MemoryTag; label: string }[] = [
  { id: 'date', label: 'Đi chơi' },
  { id: 'milestone', label: 'Kỷ niệm' },
  { id: 'daily', label: 'Đời thường' },
  { id: 'surprise', label: 'Bất ngờ' },
];

const JAR_CATEGORIES: { id: LoveJarCategory; label: string; badgeClass: string }[] = [
  { id: 'reason', label: 'Lý do yêu', badgeClass: 'bg-primary/20 text-primary ring-1 ring-primary/40' },
  { id: 'soothe', label: 'Dỗ dành & Xin lỗi', badgeClass: 'bg-secondary/20 text-secondary ring-1 ring-secondary/40' },
  { id: 'promise', label: 'Lời hứa nhỏ', badgeClass: 'bg-mint-soft/20 text-mint-soft ring-1 ring-mint-soft/40' },
];

export function MemoryJarPanel({ isOpen, onClose }: MemoryJarPanelProps) {
  const { requireWriteAccess } = useAuthGate();
  const {
    state,
    getPartnerName,
    addMemory,
    updateMemory,
    deleteMemory,
    addLoveJarSlip,
    deleteLoveJarSlip,
    setCustomBackground,
    showToast,
  } = useLoveApp();

  const [tab, setTab] = useState<'memories' | 'map' | 'love_jar'>('memories');
  const [tagFilter, setTagFilter] = useState<MemoryTag | 'all'>('all');
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [showPinForm, setShowPinForm] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTag, setEditTag] = useState<MemoryTag>('date');
  const [editStory, setEditStory] = useState('');
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState(() => getLocalDateKey());
  const [memTag, setMemTag] = useState<MemoryTag>('date');
  const [memStory, setMemStory] = useState('');
  const [memImage, setMemImage] = useState<string | undefined>(undefined);
  const [compressingImg, setCompressingImg] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const memFileRef = useRef<HTMLInputElement | null>(null);

  // Love Jar states
  const [jarFilter, setJarFilter] = useState<LoveJarCategory | 'all'>('all');
  const [drawnSlip, setDrawnSlip] = useState<LoveJarSlip | null>(() => state.loveJar[0] ?? null);
  const [showAllSlips, setShowAllSlips] = useState(false);
  const [showSlipForm, setShowSlipForm] = useState(false);
  const [newSlipCategory, setNewSlipCategory] = useState<LoveJarCategory>('reason');
  const [newSlipContent, setNewSlipContent] = useState('');

  const filteredMemories = useMemo(() => {
    const sorted = [...state.memories].sort((a, b) => b.date.localeCompare(a.date));
    return tagFilter === 'all' ? sorted : sorted.filter((m) => m.tag === tagFilter);
  }, [state.memories, tagFilter]);

  const filteredSlips = useMemo(() => {
    return jarFilter === 'all'
      ? state.loveJar
      : state.loveJar.filter((s) => s.category === jarFilter);
  }, [state.loveJar, jarFilter]);

  const handleSelectMemoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressingImg(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 800,
        maxBytes: 180 * 1024,
      });
      setMemImage(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể nén ảnh.', 'error');
    } finally {
      setCompressingImg(false);
      e.target.value = '';
    }
  };

  const handleCreateMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memStory.trim()) {
      showToast('Hãy nhập tiêu đề và câu chuyện kỷ niệm nhé.', 'error');
      return;
    }
    addMemory({
      title: memTitle,
      date: memDate,
      story: memStory,
      tag: memTag,
      imageBase64: memImage,
    });
    setMemTitle('');
    setMemStory('');
    setMemImage(undefined);
    setShowMemoryForm(false);
  };

  const drawRandomSlip = () => {
    const pool = filteredSlips.length > 0 ? filteredSlips : state.loveJar;
    if (pool.length === 0) {
      setDrawnSlip(null);
      return;
    }
    if (pool.length === 1) {
      setDrawnSlip(pool[0]);
      return;
    }
    const candidates = pool.filter((s) => s.id !== drawnSlip?.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
    setDrawnSlip(pick);
  };

  const handleCreateSlip = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSlipContent.trim()) return;
    addLoveJarSlip(newSlipCategory, newSlipContent);
    setNewSlipContent('');
    setShowSlipForm(false);
  };

  return (
    <>
      <GlassModal
        isOpen={isOpen}
        onClose={onClose}
        title="Kỷ niệm & Chiếc Lọ Yêu Thương"
        subtitle="Nơi cất giữ ký ức và những lời động viên ngọt ngào"
        headerExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
              <button
                type="button"
                onClick={() => setTab('memories')}
                className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                  tab === 'memories' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                Khoảnh khắc
              </button>
              <button
                type="button"
                onClick={() => setTab('map')}
                className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                  tab === 'map' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                Bản đồ
              </button>
              <button
                type="button"
                onClick={() => setTab('love_jar')}
                className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                  tab === 'love_jar' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                Chiếc Lọ Love Jar
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                requireWriteAccess(() => {
                  if (tab === 'memories') setShowMemoryForm((v) => !v);
                  else if (tab === 'map') setShowPinForm((v) => !v);
                  else setShowSlipForm((v) => !v);
                })
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary transition hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {tab === 'memories'
                  ? 'Thêm khoảnh khắc'
                  : tab === 'map'
                    ? 'Ghim điểm mới'
                    : 'Thả mảnh giấy'}
              </span>
            </button>
          </div>
        }
      >
        {tab === 'memories' ? (
          <div className="space-y-5">
            {/* Add Memory Form */}
            {showMemoryForm && (
              <form
                onSubmit={handleCreateMemory}
                className="glass-card animate-fade-in-scale space-y-3 rounded-card p-4 sm:p-5"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-primary">Lưu một khoảnh khắc mới</h3>
                  <button
                    type="button"
                    onClick={() => setShowMemoryForm(false)}
                    className="text-xs text-on-surface-variant hover:text-tertiary"
                  >
                    Đóng
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={memTitle}
                    onChange={(e) => setMemTitle(e.target.value)}
                    placeholder="Tiêu đề kỷ niệm..."
                    className="sm:col-span-2 min-h-[42px] rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary focus:border-primary focus:outline-none"
                  />
                  <input
                    type="date"
                    value={memDate}
                    onChange={(e) => setMemDate(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-white/15 bg-black/35 px-3.5 text-sm text-tertiary focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {MEMORY_TAGS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setMemTag(t.id)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        memTag === t.id
                          ? 'bg-secondary/25 text-secondary ring-1 ring-secondary/50'
                          : 'border border-white/10 bg-white/5 text-on-surface-variant'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={memStory}
                  onChange={(e) => setMemStory(e.target.value)}
                  placeholder="Kể lại câu chuyện hôm ấy..."
                  className="w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-tertiary focus:border-primary focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <input
                      ref={memFileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleSelectMemoryImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={compressingImg}
                      onClick={() => memFileRef.current?.click()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-tertiary hover:bg-white/20"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-secondary" />
                      <span>{compressingImg ? 'Đang nén ảnh...' : 'Đính kèm ảnh (≤180KB)'}</span>
                    </button>
                    {memImage && (
                      <img
                        src={memImage}
                        alt="Xem trước"
                        className="h-10 w-14 rounded-lg border border-white/20 object-cover"
                      />
                    )}
                  </div>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-full bg-primary px-5 text-xs font-semibold text-on-primary transition hover:brightness-105"
                  >
                    Lưu kỷ niệm
                  </button>
                </div>
              </form>
            )}

            {/* Tag Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setTagFilter('all')}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    tagFilter === 'all'
                      ? 'bg-primary/25 text-primary ring-1 ring-primary/50'
                      : 'border border-white/10 bg-white/5 text-on-surface-variant'
                  }`}
                >
                  Tất cả
                </button>
                {MEMORY_TAGS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTagFilter(t.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      tagFilter === t.id
                        ? 'bg-primary/25 text-primary ring-1 ring-primary/50'
                        : 'border border-white/10 bg-white/5 text-on-surface-variant'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="tabular-nums text-xs text-on-surface-variant">
                {filteredMemories.length} khoảnh khắc
              </span>
            </div>

            {/* Timeline Cards */}
            {filteredMemories.length === 0 ? (
              <div className="glass-card rounded-card p-8 text-center text-sm text-on-surface-variant">
                Chưa có khoảnh khắc nào trong mục này.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMemories.map((mem) => {
                  const tagText = MEMORY_TAGS.find((t) => t.id === mem.tag)?.label ?? 'Kỷ niệm';
                  return (
                    <article
                      key={mem.id}
                      className="glass-card flex flex-col gap-4 rounded-card p-4 sm:flex-row sm:p-5"
                    >
                      {mem.imageBase64 && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({ src: mem.imageBase64!, title: mem.title })
                          }
                          className="group relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-2xl border border-white/15 sm:w-52"
                        >
                          <img
                            src={mem.imageBase64}
                            alt={mem.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                          <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-tertiary backdrop-blur-sm">
                            <Expand className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      )}

                      <div className="flex flex-1 flex-col justify-between">
                        {editingMemoryId === mem.id ? (
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="min-h-[38px] rounded-xl border border-white/15 bg-black/35 px-3 text-sm text-tertiary focus:border-primary focus:outline-none"
                              />
                              <input
                                type="date"
                                value={editDate}
                                onChange={(e) => setEditDate(e.target.value)}
                                className="min-h-[38px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {MEMORY_TAGS.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() => setEditTag(t.id)}
                                  className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                                    editTag === t.id
                                      ? 'bg-primary text-on-primary'
                                      : 'border border-white/10 bg-white/5 text-on-surface-variant'
                                  }`}
                                >
                                  {t.label}
                                </button>
                              ))}
                            </div>
                            <textarea
                              rows={3}
                              value={editStory}
                              onChange={(e) => setEditStory(e.target.value)}
                              className="w-full resize-none rounded-xl border border-white/15 bg-black/35 p-3 text-xs text-tertiary focus:border-primary focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMemoryId(null)}
                                className="rounded-full px-3 py-1.5 text-xs text-on-surface-variant hover:text-tertiary"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (!editTitle.trim() || !editStory.trim()) {
                                    showToast('Hãy nhập đủ tiêu đề và câu chuyện nhé.', 'error');
                                    return;
                                  }
                                  updateMemory(mem.id, {
                                    title: editTitle,
                                    date: editDate,
                                    tag: editTag,
                                    story: editStory,
                                  });
                                  setEditingMemoryId(null);
                                }}
                                className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
                              >
                                Lưu thay đổi
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="tabular-nums rounded-full bg-secondary/15 px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                                    {formatDisplayDate(mem.date)}
                                  </span>
                                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-medium text-primary">
                                    {tagText}
                                  </span>
                                </div>
                                <span className="text-xs text-on-surface-variant">
                                  Từ {getPartnerName(mem.author)}
                                </span>
                              </div>
                              <h3 className="font-display text-lg font-semibold text-tertiary">
                                {mem.title}
                              </h3>
                              <p className="mt-1.5 text-sm leading-relaxed text-on-surface/90">
                                {mem.story}
                              </p>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-end gap-1.5">
                              {mem.imageBase64 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requireWriteAccess(() => setCustomBackground(mem.imageBase64!))
                                  }
                                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-secondary transition hover:bg-secondary/10"
                                >
                                  <Image className="h-3.5 w-3.5" />
                                  <span>Đặt làm nền</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  requireWriteAccess(() => {
                                    setEditingMemoryId(mem.id);
                                    setEditTitle(mem.title);
                                    setEditDate(mem.date);
                                    setEditTag(mem.tag);
                                    setEditStory(mem.story);
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-on-surface-variant transition hover:text-tertiary"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                <span>Sửa</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => requireWriteAccess(() => deleteMemory(mem.id))}
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-on-surface-variant transition hover:text-error"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Xóa</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : tab === 'map' ? (
          <MemoryMapTab
            showPinForm={showPinForm}
            onClosePinForm={() => setShowPinForm(false)}
            onOpenLightbox={setLightboxImage}
          />
        ) : (
          /* Love Jar Tab */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Jar Illustration & Random Draw */}
            <div className="flex flex-col items-center space-y-5 lg:col-span-6">
              <div className="flex flex-wrap justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setJarFilter('all')}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    jarFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'border border-white/10 bg-white/5 text-on-surface-variant'
                  }`}
                >
                  Tất cả ({state.loveJar.length})
                </button>
                {JAR_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setJarFilter(cat.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      jarFilter === cat.id
                        ? 'bg-primary text-on-primary'
                        : 'border border-white/10 bg-white/5 text-on-surface-variant'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Artistic Glass Jar SVG */}
              <div className="relative flex h-56 w-52 items-center justify-center">
                <div className="absolute inset-4 rounded-full bg-primary/15 blur-2xl" />
                <svg viewBox="0 0 180 210" className="relative h-full w-full drop-shadow-2xl" aria-hidden="true">
                  {/* Cork / Lid */}
                  <rect x="52" y="14" width="76" height="18" rx="6" fill="#c9935b" />
                  <rect x="46" y="28" width="88" height="10" rx="5" fill="#e1af7a" />
                  {/* Jar Body */}
                  <path
                    d="M46 42 C34 52 28 70 28 96 L28 172 C28 188 40 198 56 198 L124 198 C140 198 152 188 152 172 L152 96 C152 70 146 52 134 42 Z"
                    fill="rgba(255, 248, 242, 0.1)"
                    stroke="rgba(255, 248, 242, 0.35)"
                    strokeWidth="2.5"
                  />
                  {/* Folded colorful paper slips inside */}
                  <rect x="50" y="138" width="38" height="16" rx="4" transform="rotate(-12 50 138)" fill="#f4a29e" opacity="0.9" />
                  <rect x="86" y="144" width="40" height="16" rx="4" transform="rotate(14 86 144)" fill="#f6c28b" opacity="0.9" />
                  <rect x="64" y="118" width="38" height="15" rx="4" transform="rotate(8 64 118)" fill="#a7d7c5" opacity="0.88" />
                  <rect x="92" y="106" width="34" height="15" rx="4" transform="rotate(-18 92 106)" fill="#f4a29e" opacity="0.85" />
                  <rect x="48" y="102" width="36" height="15" rx="4" transform="rotate(19 48 102)" fill="#f6c28b" opacity="0.85" />
                  <rect x="70" y="160" width="42" height="16" rx="4" transform="rotate(-4 70 160)" fill="#fff8f2" opacity="0.85" />
                  {/* Glass highlight */}
                  <path d="M44 68 L44 166" stroke="rgba(255,255,255,0.28)" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </div>

              <button
                type="button"
                onClick={drawRandomSlip}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-6 py-2.5 text-sm font-semibold text-on-primary shadow-[0_8px_28px_rgba(244,162,158,0.35)] transition hover:brightness-105 active:scale-95"
              >
                <Sparkles className="h-4 w-4" />
                <span>Rút ngẫu nhiên 1 mảnh giấy</span>
              </button>
            </div>

            {/* Right: Opened Slip & Add/List */}
            <div className="space-y-4 lg:col-span-6">
              {showSlipForm && (
                <form onSubmit={handleCreateSlip} className="glass-card space-y-3 rounded-card p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-primary">Viết mảnh giấy bỏ vào lọ</span>
                    <button
                      type="button"
                      onClick={() => setShowSlipForm(false)}
                      className="text-xs text-on-surface-variant"
                    >
                      Đóng
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {JAR_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setNewSlipCategory(cat.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          newSlipCategory === cat.id
                            ? cat.badgeClass
                            : 'border border-white/10 bg-white/5 text-on-surface-variant'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={3}
                    value={newSlipContent}
                    onChange={(e) => setNewSlipContent(e.target.value)}
                    placeholder="Viết một lý do yêu, lời dỗ dành hoặc lời hứa nhỏ..."
                    className="w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-tertiary focus:border-primary focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="min-h-[38px] rounded-full bg-primary px-4 text-xs font-semibold text-on-primary"
                    >
                      Thả vào lọ
                    </button>
                  </div>
                </form>
              )}

              {/* Opened Slip Showcase */}
              {drawnSlip ? (
                <div className="glass-card rounded-card p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        JAR_CATEGORIES.find((c) => c.id === drawnSlip.category)?.badgeClass ?? ''
                      }`}
                    >
                      {JAR_CATEGORIES.find((c) => c.id === drawnSlip.category)?.label}
                    </span>
                    <Heart className="h-4 w-4 text-primary" />
                  </div>
                  <p className="font-display text-xl italic leading-relaxed text-tertiary">
                    “{drawnSlip.content}”
                  </p>
                  <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-on-surface-variant">
                    <span>
                      Từ {getPartnerName(drawnSlip.author)} · {formatDisplayDate(drawnSlip.createdAt.slice(0, 10))}
                    </span>
                    <button
                      type="button"
                      onClick={drawRandomSlip}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-tertiary transition hover:bg-white/20"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-secondary" />
                      <span>Rút mảnh khác</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="glass-card rounded-card p-6 text-center text-sm text-on-surface-variant">
                  Chiếc lọ đang trống, hãy thả mảnh giấy đầu tiên nhé!
                </div>
              )}

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowAllSlips((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:underline"
                >
                  <List className="h-3.5 w-3.5" />
                  <span>
                    {showAllSlips
                      ? 'Thu gọn danh sách mảnh giấy'
                      : `Xem tất cả ${filteredSlips.length} mảnh giấy`}
                  </span>
                </button>
              </div>

              {showAllSlips && (
                <div className="warm-scroll max-h-60 space-y-2 overflow-y-auto pr-1">
                  {filteredSlips.map((slip) => {
                    const cat = JAR_CATEGORIES.find((c) => c.id === slip.category);
                    return (
                      <div
                        key={slip.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3.5"
                      >
                        <div className="min-w-0">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${cat?.badgeClass ?? ''}`}>
                            {cat?.label}
                          </span>
                          <p className="mt-1.5 text-sm text-tertiary">{slip.content}</p>
                          <p className="mt-1 text-[11px] text-on-surface-variant">
                            Từ {getPartnerName(slip.author)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => requireWriteAccess(() => deleteLoveJarSlip(slip.id))}
                          aria-label="Xóa mảnh giấy"
                          className="p-1 text-on-surface-variant hover:text-error"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </GlassModal>

      {/* Photo Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-h-[90dvh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Đóng ảnh phóng to"
              className="absolute -right-2 -top-12 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-tertiary hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="max-h-[82dvh] rounded-2xl object-contain shadow-2xl"
            />
            <p className="mt-3 text-center font-display text-base text-tertiary">
              <BookHeart className="mr-1.5 inline h-4 w-4 text-primary" />
              {lightboxImage.title}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
