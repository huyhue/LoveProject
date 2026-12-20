import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookHeart,
  Expand,
  ExternalLink,
  Heart,
  Image,
  ImagePlus,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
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
import { analyzeMemoryPhotosWithGemini } from '../../services/geminiVisionService';
import { compressImageFile } from '../../services/imageCompressor';
import { buildGoogleMapsDirectionsUrl } from '../../services/mapService';
import { LoveJarCategory, LoveJarSlip, MemoryItem, MemoryTag } from '../../types/app';
import { LocationPickerField, LocationValue } from './LocationPickerField';

const LazyMemoryMapTab = lazy(() =>
  import('./MemoryMapTab').then((m) => ({ default: m.MemoryMapTab })),
);

export interface MemoryJarPanelProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialTab?: 'memories' | 'love_jar';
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

const DEFAULT_LOCATION: LocationValue = {
  enabled: false,
  placeName: '',
  lat: 10.7769,
  lng: 106.7009,
};

export function MemoryJarPanel({ isOpen, onClose, initialTab }: MemoryJarPanelProps) {
  const { activePersona, passcodeHash, requireWriteAccess } = useAuthGate();
  const {
    state,
    spaceId,
    syncStatus,
    getPartnerName,
    addMemory,
    updateMemory,
    toggleMemoryHeart,
    deleteMemory,
    addLoveJarSlip,
    deleteLoveJarSlip,
    setCustomBackground,
    showToast,
  } = useLoveApp();

  const [tab, setTab] = useState<'memories' | 'love_jar'>(initialTab ?? 'memories');

  useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [initialTab, isOpen]);
  const [memoryView, setMemoryView] = useState<'list' | 'map'>('list');
  const [focusedMapMemoryId, setFocusedMapMemoryId] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<MemoryTag | 'all'>('all');
  const [onlyLiked, setOnlyLiked] = useState(false);

  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [memTitle, setMemTitle] = useState('');
  const [memDate, setMemDate] = useState(() => getLocalDateKey());
  const [memTag, setMemTag] = useState<MemoryTag>('date');
  const [memStory, setMemStory] = useState('');
  const [memPhotos, setMemPhotos] = useState<string[]>([]);
  const [memLocation, setMemLocation] = useState<LocationValue>(DEFAULT_LOCATION);
  const [compressingImg, setCompressingImg] = useState(false);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [aiMoodBadge, setAiMoodBadge] = useState<string | null>(null);

  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTag, setEditTag] = useState<MemoryTag>('date');
  const [editStory, setEditStory] = useState('');
  const [editLocation, setEditLocation] = useState<LocationValue>(DEFAULT_LOCATION);

  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);
  const memFileRef = useRef<HTMLInputElement | null>(null);

  // Love Jar states
  const [jarFilter, setJarFilter] = useState<LoveJarCategory | 'all'>('all');
  const [drawnSlip, setDrawnSlip] = useState<LoveJarSlip | null>(() => state.loveJar[0] ?? null);
  const [showAllSlips, setShowAllSlips] = useState(false);
  const [showSlipForm, setShowSlipForm] = useState(false);
  const [newSlipCategory, setNewSlipCategory] = useState<LoveJarCategory>('reason');
  const [newSlipContent, setNewSlipContent] = useState('');

  const likedCount = useMemo(
    () => state.memories.filter((m) => (m.likedBy?.length ?? 0) > 0).length,
    [state.memories],
  );

  const filteredMemories = useMemo(() => {
    const sorted = [...state.memories].sort((a, b) => b.date.localeCompare(a.date));
    return sorted.filter((m) => {
      if (tagFilter !== 'all' && m.tag !== tagFilter) return false;
      if (onlyLiked && (m.likedBy?.length ?? 0) === 0) return false;
      return true;
    });
  }, [onlyLiked, state.memories, tagFilter]);

  const mappedCount = useMemo(
    () => filteredMemories.filter((m) => typeof m.lat === 'number' && typeof m.lng === 'number').length,
    [filteredMemories],
  );

  const filteredSlips = useMemo(() => {
    return jarFilter === 'all'
      ? state.loveJar
      : state.loveJar.filter((s) => s.category === jarFilter);
  }, [state.loveJar, jarFilter]);

  const handleSelectMemoryImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, 2 - memPhotos.length));
    if (files.length === 0) return;
    setCompressingImg(true);
    try {
      const compressedList: string[] = [];
      for (const file of files) {
        const compressed = await compressImageFile(file, {
          maxDimension: 800,
          maxBytes: 180 * 1024,
        });
        compressedList.push(compressed);
      }
      setMemPhotos((prev) => [...prev, ...compressedList].slice(0, 2));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể nén ảnh.', 'error');
    } finally {
      setCompressingImg(false);
      e.target.value = '';
    }
  };

  const handleAnalyzeMemoryPhotos = async () => {
    if (analyzingPhoto) return;
    if (memPhotos.length === 0) {
      showToast('Hãy đính kèm 1–2 ảnh kỷ niệm để Gemini phân tích nhé.', 'info');
      memFileRef.current?.click();
      return;
    }
    if (
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      syncStatus === 'offline' ||
      !spaceId ||
      !passcodeHash
    ) {
      showToast('Cần kết nối Internet và mở khóa mã bí mật để nhờ Gemini gợi ý từ ảnh.', 'error');
      return;
    }

    setAnalyzingPhoto(true);
    try {
      const suggestion = await analyzeMemoryPhotosWithGemini({
        spaceId,
        passcodeHash,
        photoDataUrls: memPhotos,
        senderName: getPartnerName(activePersona),
        partnerAName: state.profile.partnerAName,
        partnerBName: state.profile.partnerBName,
        date: memDate,
        placeName: memLocation.enabled ? memLocation.placeName : undefined,
      });
      setMemTitle(suggestion.title);
      setMemTag(suggestion.tag);
      setMemStory(suggestion.story);
      setAiMoodBadge(suggestion.moodLabel);
      showToast(`Gemini đã gợi ý tiêu đề, cảm xúc "${suggestion.moodLabel}" & câu chuyện!`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Chưa phân tích được ảnh lúc này, thử lại nhé.',
        'error',
      );
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const handleCreateMemory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memStory.trim()) {
      showToast('Hãy nhập tiêu đề và câu chuyện kỷ niệm nhé.', 'error');
      return;
    }
    if (memLocation.enabled && !memLocation.placeName.trim()) {
      showToast('Hãy nhập tên địa điểm hoặc tắt tùy chọn ghim bản đồ.', 'error');
      return;
    }

    if (
      !addMemory({
        title: memTitle,
        date: memDate,
        story: memStory,
        tag: memTag,
        imageBase64: memPhotos[0],
        extraImageBase64: memPhotos[1],
        ...(memLocation.enabled
          ? {
              placeName: memLocation.placeName,
              lat: memLocation.lat,
              lng: memLocation.lng,
            }
          : {}),
      })
    ) {
      return;
    }

    setMemTitle('');
    setMemStory('');
    setMemPhotos([]);
    setAiMoodBadge(null);
    setMemLocation(DEFAULT_LOCATION);
    setShowMemoryForm(false);
  };

  const startEditingMemory = (mem: MemoryItem) => {
    setMemoryView('list');
    setEditingMemoryId(mem.id);
    setEditTitle(mem.title);
    setEditDate(mem.date);
    setEditTag(mem.tag);
    setEditStory(mem.story);
    setEditLocation(
      typeof mem.lat === 'number' && typeof mem.lng === 'number'
        ? {
            enabled: true,
            placeName: mem.placeName ?? '',
            lat: mem.lat,
            lng: mem.lng,
          }
        : DEFAULT_LOCATION,
    );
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
    if (!addLoveJarSlip(newSlipCategory, newSlipContent)) return;
    setNewSlipContent('');
    setShowSlipForm(false);
  };

  return (
    <>
      <GlassModal
        isOpen={isOpen}
        onClose={onClose}
        title="Kỷ niệm & Chiếc Lọ Yêu Thương"
        subtitle="Nơi cất giữ khoảnh khắc, bản đồ hành trình và lời động viên ngọt ngào"
        headerExtra={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
              <button
                type="button"
                onClick={() => setTab('memories')}
                className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  tab === 'memories' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
                }`}
              >
                Khoảnh khắc
              </button>
              <button
                type="button"
                onClick={() => setTab('love_jar')}
                className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition ${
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
                  else setShowSlipForm((v) => !v);
                })
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-on-primary transition hover:brightness-105"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{tab === 'memories' ? 'Thêm khoảnh khắc' : 'Thả mảnh giấy'}</span>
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

                {aiMoodBadge && (
                  <div
                    data-testid="ai-memory-mood-badge"
                    className="inline-flex items-center gap-1.5 rounded-full border border-violet-300/35 bg-violet-500/15 px-3 py-1 text-[11px] font-medium text-violet-100"
                  >
                    <Sparkles className="h-3 w-3 text-violet-300" />
                    <span>Cảm xúc ảnh (AI): {aiMoodBadge}</span>
                  </div>
                )}

                <textarea
                  rows={3}
                  value={memStory}
                  onChange={(e) => setMemStory(e.target.value)}
                  placeholder="Kể lại câu chuyện hôm ấy..."
                  className="w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-tertiary focus:border-primary focus:outline-none"
                />

                {/* Optional Map Pin */}
                <LocationPickerField
                  value={memLocation}
                  onChange={setMemLocation}
                  onNotify={showToast}
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      ref={memFileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleSelectMemoryImage}
                      className="hidden"
                    />
                    {memPhotos.length < 2 && (
                      <button
                        type="button"
                        disabled={compressingImg}
                        onClick={() => memFileRef.current?.click()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-tertiary hover:bg-white/20"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-secondary" />
                        <span>
                          {compressingImg
                            ? 'Đang nén ảnh...'
                            : `Đính kèm ảnh (${memPhotos.length}/2)`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={analyzingPhoto || compressingImg}
                      onClick={() => void handleAnalyzeMemoryPhotos()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-violet-300/40 bg-violet-500/20 px-3.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/30 disabled:opacity-60"
                    >
                      {analyzingPhoto ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Gemini đang cảm nhận ảnh...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-violet-300" />
                          <span>Gemini gợi ý từ ảnh</span>
                        </>
                      )}
                    </button>
                    {memPhotos.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative h-10 w-14 overflow-hidden rounded-lg border border-white/20"
                      >
                        <img src={src} alt="Xem trước" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setMemPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Bỏ ảnh"
                          className="absolute right-0 top-0 rounded-bl bg-black/70 p-0.5 text-white"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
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

            {/* Tag Filter + List/Map View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                <button
                  type="button"
                  onClick={() => setOnlyLiked((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    onlyLiked
                      ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50'
                      : 'border border-white/10 bg-white/5 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${onlyLiked ? 'fill-rose-400 text-rose-400' : 'text-rose-300'}`}
                  />
                  <span>Đã tim ({likedCount})</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex rounded-full border border-white/15 bg-black/25 p-0.5">
                  <button
                    type="button"
                    onClick={() => setMemoryView('list')}
                    className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      memoryView === 'list'
                        ? 'bg-white/15 text-tertiary'
                        : 'text-on-surface-variant hover:text-tertiary'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>Danh sách ({filteredMemories.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedMapMemoryId(null);
                      setMemoryView('map');
                    }}
                    className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition ${
                      memoryView === 'map'
                        ? 'bg-secondary/25 text-secondary'
                        : 'text-on-surface-variant hover:text-tertiary'
                    }`}
                  >
                    <MapIcon className="h-3.5 w-3.5" />
                    <span>Bản đồ ({mappedCount})</span>
                  </button>
                </div>
              </div>
            </div>

            {memoryView === 'map' ? (
              <Suspense
                fallback={
                  <div className="glass-card rounded-card p-8 text-center text-xs text-on-surface-variant">
                    Đang tải bản đồ kỷ niệm...
                  </div>
                }
              >
                <LazyMemoryMapTab
                  memories={filteredMemories}
                  initialSelectedId={focusedMapMemoryId}
                  onOpenLightbox={setLightboxImage}
                  onRequestEdit={startEditingMemory}
                  onRequestAddWithMap={() => {
                    setMemLocation({ ...DEFAULT_LOCATION, enabled: true });
                    setShowMemoryForm(true);
                  }}
                />
              </Suspense>
            ) : filteredMemories.length === 0 ? (
              <div className="glass-card rounded-card p-8 text-center text-sm text-on-surface-variant">
                Chưa có khoảnh khắc nào trong mục này.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredMemories.map((mem) => {
                  const tagText = MEMORY_TAGS.find((t) => t.id === mem.tag)?.label ?? 'Kỷ niệm';
                  const photos = [mem.imageBase64, mem.extraImageBase64].filter(
                    (s): s is string => Boolean(s),
                  );
                  const hasLocation =
                    typeof mem.lat === 'number' && typeof mem.lng === 'number';

                  return (
                    <article
                      key={mem.id}
                      className="glass-card flex flex-col gap-4 rounded-card p-4 sm:flex-row sm:p-5"
                    >
                      {photos.length > 0 && (
                        <div
                          data-testid={`memory-photos-${mem.id}`}
                          className={`grid shrink-0 gap-2 ${
                            photos.length === 2
                              ? 'w-full grid-cols-2 sm:w-64'
                              : 'w-full grid-cols-1 sm:w-52'
                          }`}
                        >
                          {photos.map((photoSrc, photoIdx) => (
                            <button
                              key={`${mem.id}-photo-${photoIdx}`}
                              type="button"
                              onClick={() => setLightboxImage({ src: photoSrc, title: mem.title })}
                              className={`group relative w-full overflow-hidden rounded-2xl border border-white/15 ${
                                photos.length === 2 ? 'aspect-square' : 'aspect-[16/10]'
                              }`}
                            >
                              <img
                                src={photoSrc}
                                alt={photoIdx === 0 ? mem.title : `${mem.title} ${photoIdx + 1}`}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                              />
                              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-tertiary backdrop-blur-sm">
                                <Expand className="h-3 w-3" />
                              </span>
                            </button>
                          ))}
                        </div>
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
                            <LocationPickerField
                              value={editLocation}
                              onChange={setEditLocation}
                              onNotify={showToast}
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
                                  if (editLocation.enabled && !editLocation.placeName.trim()) {
                                    showToast(
                                      'Hãy nhập tên địa điểm hoặc tắt tùy chọn ghim bản đồ.',
                                      'error',
                                    );
                                    return;
                                  }
                                  updateMemory(mem.id, {
                                    title: editTitle,
                                    date: editDate,
                                    tag: editTag,
                                    story: editStory,
                                    placeName: editLocation.enabled
                                      ? editLocation.placeName
                                      : null,
                                    lat: editLocation.enabled ? editLocation.lat : null,
                                    lng: editLocation.enabled ? editLocation.lng : null,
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
                                <div className="flex flex-wrap items-center gap-2">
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
                              {hasLocation && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setFocusedMapMemoryId(mem.id);
                                      setMemoryView('map');
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-secondary transition hover:bg-white/15"
                                  >
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    <span>{mem.placeName || 'Xem trên bản đồ'}</span>
                                  </button>
                                  <a
                                    href={buildGoogleMapsDirectionsUrl(mem.lat!, mem.lng!)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-on-surface-variant hover:text-secondary"
                                  >
                                    <Navigation className="h-3 w-3" />
                                    <span>Chỉ đường</span>
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                </div>
                              )}
                              <p className="mt-1.5 text-sm leading-relaxed text-on-surface/90">
                                {mem.story}
                              </p>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                {(() => {
                                  const likedBy = mem.likedBy ?? [];
                                  const isLikedByMe = likedBy.includes(activePersona);
                                  const likedNames =
                                    likedBy.length >= 2
                                      ? 'Cả hai đã tim'
                                      : likedBy.length === 1
                                        ? getPartnerName(likedBy[0])
                                        : '';
                                  return (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        requireWriteAccess(() => toggleMemoryHeart(mem.id))
                                      }
                                      aria-label={
                                        isLikedByMe ? 'Bỏ tim kỷ niệm' : 'Thả tim kỷ niệm'
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition active:scale-95 ${
                                        isLikedByMe
                                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                                          : 'border-white/15 bg-white/5 text-on-surface-variant hover:border-rose-400/40 hover:text-rose-200'
                                      }`}
                                    >
                                      <Heart
                                        className={`h-3.5 w-3.5 transition ${
                                          likedBy.length > 0
                                            ? 'fill-rose-400 text-rose-400'
                                            : 'text-on-surface-variant'
                                        }`}
                                      />
                                      <span className="tabular-nums">
                                        {likedBy.length > 0 ? likedBy.length : 'Thả tim'}
                                      </span>
                                      {likedNames && (
                                        <span className="hidden text-[11px] opacity-80 sm:inline">
                                          · {likedNames}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })()}
                              </div>

                              <div className="flex flex-wrap items-center justify-end gap-1.5">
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
                                  onClick={() => requireWriteAccess(() => startEditingMemory(mem))}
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

              {/* Stylized Frosted Glass Jar */}
              <div className="relative flex h-56 w-48 flex-col items-center justify-end rounded-b-[2.5rem] rounded-t-2xl border-2 border-white/25 bg-gradient-to-b from-white/10 to-[#f4a29e]/15 p-4 shadow-[0_18px_50px_rgba(244,162,158,0.2)] backdrop-blur-md">
                <div className="absolute -top-3 h-4 w-28 rounded-full border border-white/30 bg-[#f6c28b]/30" />
                <div className="mb-3 flex flex-wrap justify-center gap-1.5">
                  {filteredSlips.slice(0, 12).map((s, idx) => (
                    <span
                      key={s.id}
                      className="h-4 w-7 rounded-md border border-white/25 bg-gradient-to-br from-[#f4a29e]/65 to-[#f6c28b]/55 shadow-sm"
                      style={{ transform: `rotate(${((idx % 5) - 2) * 8}deg)` }}
                    />
                  ))}
                </div>
                <BookHeart className="h-8 w-8 text-primary" />
                <p className="mt-1 text-xs font-medium text-tertiary">
                  {filteredSlips.length} mảnh giấy trong lọ
                </p>
              </div>

              <button
                type="button"
                onClick={drawRandomSlip}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-gradient-to-r from-primary to-secondary px-6 text-sm font-semibold text-on-primary shadow-lg transition hover:brightness-105 active:scale-95"
              >
                <Shuffle className="h-4 w-4" />
                <span>Rút ngẫu nhiên 1 mảnh giấy</span>
              </button>
            </div>

            {/* Right: Drawn Slip Display & Add/List */}
            <div className="space-y-4 lg:col-span-6">
              {showSlipForm && (
                <form
                  onSubmit={handleCreateSlip}
                  className="glass-card animate-fade-in-scale space-y-3 rounded-card p-4"
                >
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                    Thả một mảnh giấy mới vào Chiếc Lọ
                  </p>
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
                    placeholder="Viết một lý do yêu, câu dỗ dành hoặc lời hứa nhỏ..."
                    className="w-full resize-none rounded-xl border border-white/15 bg-black/35 p-3 text-sm text-tertiary focus:border-primary focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSlipForm(false)}
                      className="rounded-full px-3 py-1.5 text-xs text-on-surface-variant"
                    >
                      Đóng
                    </button>
                    <button
                      type="submit"
                      className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary"
                    >
                      Thả vào lọ
                    </button>
                  </div>
                </form>
              )}

              {drawnSlip ? (
                <div className="glass-card animate-fade-in-scale rounded-card border border-primary/35 p-5 sm:p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {JAR_CATEGORIES.find((c) => c.id === drawnSlip.category)?.label ?? 'Yêu thương'}
                      </span>
                    </span>
                    <span className="text-xs text-secondary">
                      Từ {getPartnerName(drawnSlip.author)}
                    </span>
                  </div>
                  <p className="font-display text-lg italic leading-relaxed text-tertiary sm:text-xl">
                    “{drawnSlip.content}”
                  </p>
                  <div className="mt-4 flex items-center justify-between text-xs text-on-surface-variant">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5 text-primary" />
                      Dành riêng cho hai đứa
                    </span>
                    <button
                      type="button"
                      onClick={() => requireWriteAccess(() => deleteLoveJarSlip(drawnSlip.id))}
                      className="text-on-surface-variant hover:text-error"
                    >
                      Xóa mảnh giấy
                    </button>
                  </div>
                </div>
              ) : (
                <div className="glass-card rounded-card p-6 text-center text-sm text-on-surface-variant">
                  Hãy bấm “Rút ngẫu nhiên 1 mảnh giấy” hoặc thả thêm giấy mới nhé!
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAllSlips((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-tertiary"
                >
                  <List className="h-3.5 w-3.5" />
                  <span>{showAllSlips ? 'Ẩn danh sách mảnh giấy' : 'Xem toàn bộ mảnh giấy'}</span>
                </button>
              </div>

              {showAllSlips && (
                <div className="space-y-2">
                  {filteredSlips.map((slip) => {
                    const meta = JAR_CATEGORIES.find((c) => c.id === slip.category);
                    return (
                      <div
                        key={slip.id}
                        className="glass-card flex items-start justify-between gap-3 rounded-2xl p-3.5 text-xs"
                      >
                        <div>
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] ${meta?.badgeClass ?? ''}`}>
                            {meta?.label} · {getPartnerName(slip.author)}
                          </span>
                          <p className="mt-1.5 text-on-surface">{slip.content}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => requireWriteAccess(() => deleteLoveJarSlip(slip.id))}
                          className="shrink-0 p-1 text-on-surface-variant hover:text-error"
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

      {/* Lightbox Image Zoom */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Đóng ảnh"
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="max-h-[88dvh] max-w-4xl overflow-hidden rounded-2xl border border-white/20">
            <img
              src={lightboxImage.src}
              alt={lightboxImage.title}
              className="max-h-[82dvh] w-auto object-contain"
            />
            <p className="bg-black/70 px-4 py-2 text-center text-sm text-tertiary">
              {lightboxImage.title}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
