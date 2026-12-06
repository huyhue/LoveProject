import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  FolderHeart,
  Image as ImageIcon,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  buildAlbumDownloadFilename,
  DEFAULT_ALBUM_CATEGORIES,
  downloadAlbumMediaFile,
  formatFileSizeMb,
  formatMediaDuration,
  validateAlbumFile,
} from '../../services/albumMediaService';
import { AlbumMediaItem, AlbumMediaType } from '../../types/app';

export function SpaceAlbumTab() {
  const { requireWriteAccess } = useAuthGate();
  const {
    state,
    getPartnerName,
    uploadAlbumFiles,
    deleteAlbumMedia,
    setCustomBackground,
    showToast,
  } = useLoveApp();

  const items = useMemo(() => state.albumMedia ?? [], [state.albumMedia]);

  const [selectedAlbum, setSelectedAlbum] = useState<string>('ALL');
  const [mediaFilter, setMediaFilter] = useState<'all' | AlbumMediaType>('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [albumInput, setAlbumInput] = useState<string>(DEFAULT_ALBUM_CATEGORIES[0]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const wasLightboxOpenRef = useRef(false);

  const albumNames = useMemo(() => {
    const unique = new Set<string>();
    items.forEach((item) => {
      if (item.albumName.trim()) unique.add(item.albumName.trim());
    });
    return Array.from(unique);
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedAlbum !== 'ALL' && item.albumName !== selectedAlbum) return false;
      if (mediaFilter !== 'all' && item.mediaType !== mediaFilter) return false;
      return true;
    });
  }, [items, mediaFilter, selectedAlbum]);

  const counts = useMemo(() => {
    const albumScoped =
      selectedAlbum === 'ALL' ? items : items.filter((i) => i.albumName === selectedAlbum);
    return {
      all: albumScoped.length,
      image: albumScoped.filter((i) => i.mediaType === 'image').length,
      video: albumScoped.filter((i) => i.mediaType === 'video').length,
    };
  }, [items, selectedAlbum]);

  const activeItem: AlbumMediaItem | null =
    lightboxIndex !== null && filteredItems[lightboxIndex] ? filteredItems[lightboxIndex] : null;

  useEffect(() => {
    if (lightboxIndex === null) return;
    if (lightboxIndex >= filteredItems.length) {
      setLightboxIndex(filteredItems.length > 0 ? filteredItems.length - 1 : null);
    }
  }, [filteredItems.length, lightboxIndex]);

  const scrollToSlide = (targetIdx: number, behavior: ScrollBehavior = 'smooth') => {
    if (filteredItems.length === 0) return;
    const clamped = (targetIdx + filteredItems.length) % filteredItems.length;
    setLightboxIndex(clamped);
    const slideEl = slideRefs.current[clamped];
    const container = scrollContainerRef.current;
    if (slideEl && container) {
      if (behavior === 'auto') {
        container.scrollTop = slideEl.offsetTop;
      } else if (typeof slideEl.scrollIntoView === 'function') {
        slideEl.scrollIntoView({ behavior, block: 'center' });
      }
    }
  };

  useEffect(() => {
    if (lightboxIndex === null) {
      wasLightboxOpenRef.current = false;
      return;
    }
    if (!wasLightboxOpenRef.current) {
      wasLightboxOpenRef.current = true;
      const slideEl = slideRefs.current[lightboxIndex];
      const container = scrollContainerRef.current;
      if (slideEl && container) {
        container.scrollTop = slideEl.offsetTop;
      }
    }
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    Object.entries(videoRefs.current).forEach(([id, videoEl]) => {
      if (!videoEl) return;
      if (activeItem?.id !== id && !videoEl.paused) {
        videoEl.pause();
      }
    });
  }, [activeItem?.id, lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToSlide(lightboxIndex - 1);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToSlide(lightboxIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [filteredItems.length, lightboxIndex]);

  const handleLightboxScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || container.clientHeight === 0 || filteredItems.length === 0) return;
    const viewportMid = container.scrollTop + container.clientHeight / 2;
    let closestIdx = 0;
    let minDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < filteredItems.length; i += 1) {
      const el = slideRefs.current[i];
      if (!el) continue;
      const elMid = el.offsetTop + el.offsetHeight / 2;
      const dist = Math.abs(elMid - viewportMid);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    if (closestIdx !== lightboxIndex) {
      setLightboxIndex(closestIdx);
    }
  };

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (fileList.length === 0) return;

    for (const file of fileList) {
      const check = validateAlbumFile(file);
      if (!check.ok) {
        showToast(check.error, 'error');
        return;
      }
    }

    setIsUploading(true);
    setUploadProgress(5);
    try {
      await uploadAlbumFiles(fileList, albumInput, '', (pct) => {
        setUploadProgress(pct);
      });
      setIsUploadOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể tải tệp lên Album.', 'error');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleDelete = (item: AlbumMediaItem) => {
    deleteAlbumMedia(item);
    if (filteredItems.length <= 1) {
      setLightboxIndex(null);
    }
  };

  const handleDownload = async (item: AlbumMediaItem) => {
    setDownloadingId(item.id);
    try {
      const filename = buildAlbumDownloadFilename(item);
      await downloadAlbumMediaFile(item.publicUrl, filename);
      showToast(
        item.mediaType === 'video' ? 'Đang tải video về máy...' : 'Đang tải ảnh về máy...',
        'success',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-black/25 p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FolderHeart className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-tertiary">
              Album Ảnh &amp; Video Ngắn của hai bạn
            </h3>
          </div>
          <p className="mt-1 text-xs text-on-surface-variant">
            Lưu trữ đám mây đồng bộ giữa hai thiết bị · Chạm vào ảnh để phóng to hoặc đặt làm hình nền
          </p>
        </div>

        <button
          type="button"
          onClick={() => requireWriteAccess(() => setIsUploadOpen((prev) => !prev))}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105"
        >
          {isUploadOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{isUploadOpen ? 'Đóng khung tải lên' : 'Tải ảnh / video'}</span>
        </button>
      </div>

      {/* Collapsible Upload Panel */}
      {isUploadOpen && (
        <div className="space-y-3 rounded-2xl border border-primary/35 bg-black/35 p-4">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
              Chọn Album
            </p>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_ALBUM_CATEGORIES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAlbumInput(preset)}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    albumInput === preset
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/quicktime,video/webm"
            onChange={handleSelectFiles}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {isUploading ? (
              <div className="flex flex-1 items-center gap-3">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <div className="flex-1">
                  <div className="mb-1 flex justify-between text-[11px] text-tertiary">
                    <span>Đang tải lên Album...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-primary/50 bg-primary/20 px-4 py-2 text-xs font-semibold text-primary transition hover:bg-primary/30"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Chọn nhiều ảnh hoặc video ngắn</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedAlbum('ALL')}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedAlbum === 'ALL'
                ? 'bg-primary text-on-primary'
                : 'border border-white/15 bg-black/25 text-on-surface-variant hover:text-tertiary'
            }`}
          >
            Tất cả album ({items.length})
          </button>
          {albumNames.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedAlbum(name)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedAlbum === name
                  ? 'bg-primary text-on-primary'
                  : 'border border-white/15 bg-black/25 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
          {(
            [
              { id: 'all', label: `Tất cả (${counts.all})` },
              { id: 'image', label: `Ảnh (${counts.image})` },
              { id: 'video', label: `Video (${counts.video})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setMediaFilter(f.id)}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                mediaFilter === f.id
                  ? 'bg-white/20 text-tertiary'
                  : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Media Grid or Empty State */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/20 px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-primary">
            {mediaFilter === 'video' ? (
              <Film className="h-5 w-5" />
            ) : (
              <ImageIcon className="h-5 w-5" />
            )}
          </div>
          <p className="text-sm font-semibold text-tertiary">Chưa có ảnh hoặc video nào trong mục này</p>
          <p className="mt-1 max-w-md text-xs text-on-surface-variant">
            Nhấn &ldquo;Tải ảnh / video&rdquo; để cùng lưu lại những thước phim ngắn và bức ảnh đáng nhớ của hai bạn.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filteredItems.map((item, idx) => {
            const previewSrc = item.mediaType === 'video' ? item.thumbnailUrl : item.publicUrl;
            const durationText = formatMediaDuration(item.durationSeconds);

            return (
              <div
                key={item.id}
                className="group relative aspect-square overflow-hidden rounded-2xl border border-white/15 bg-black/35 transition hover:border-primary/60"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`Xem ${item.mediaType === 'video' ? 'video' : 'ảnh'} trong album ${item.albumName}`}
                  className="relative h-full w-full text-left"
                >
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt={item.albumName}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-rose-950/60 via-black/60 to-amber-950/40 p-3 text-center">
                      <Film className="mb-1.5 h-7 w-7 text-primary/80" />
                      <span className="line-clamp-2 text-[11px] text-on-surface-variant">
                        {item.albumName}
                      </span>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />

                  {item.mediaType === 'video' && (
                    <>
                      <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-tertiary backdrop-blur-sm">
                        <Film className="h-2.5 w-2.5 text-primary" />
                        {durationText || 'Video'}
                      </span>
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-black/55 text-tertiary backdrop-blur-sm transition group-hover:scale-110 group-hover:bg-primary group-hover:text-on-primary">
                          <Play className="ml-0.5 h-4 w-4" />
                        </span>
                      </div>
                    </>
                  )}

                  <div className="absolute inset-x-2.5 bottom-2 flex items-end justify-between gap-2">
                    <span className="inline-block max-w-full truncate rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-tertiary/95 backdrop-blur-sm">
                      {item.albumName}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => void handleDownload(item)}
                  disabled={downloadingId === item.id}
                  aria-label="Tải về máy"
                  title="Tải về máy"
                  className="absolute left-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/60 text-tertiary backdrop-blur-sm transition hover:border-primary/60 hover:bg-primary hover:text-on-primary sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                >
                  {downloadingId === item.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox Portal */}
      {activeItem &&
        lightboxIndex !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex flex-col bg-black/92 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label="Xem ảnh và video trong Album"
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-semibold text-tertiary">{activeItem.albumName}</p>
                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-secondary">
                    {lightboxIndex + 1} / {filteredItems.length}
                  </span>
                </div>
                <p className="truncate text-xs text-on-surface-variant">
                  Đăng bởi {getPartnerName(activeItem.author)} ·{' '}
                  {new Date(activeItem.createdAt).toLocaleDateString('vi-VN')}
                  {activeItem.sizeBytes ? ` · ${formatFileSizeMb(activeItem.sizeBytes)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="Đóng trình xem"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-tertiary transition hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Vertical Scrollable Media Viewport (click outside media closes) */}
            <div className="relative flex flex-1 overflow-hidden">
              <div
                ref={scrollContainerRef}
                onScroll={handleLightboxScroll}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    setLightboxIndex(null);
                  }
                }}
                className="warm-scroll h-full w-full snap-y snap-mandatory overflow-y-auto px-4 py-2 sm:px-14"
              >
                {filteredItems.map((item, idx) => (
                  <div
                    key={item.id}
                    ref={(el) => {
                      slideRefs.current[idx] = el;
                    }}
                    data-testid={`album-lightbox-slide-${idx}`}
                    onClick={(e) => {
                      if (e.target === e.currentTarget) {
                        setLightboxIndex(null);
                      }
                    }}
                    className="flex h-full min-h-full w-full snap-center items-center justify-center py-3"
                  >
                    {item.mediaType === 'video' ? (
                      <video
                        ref={(el) => {
                          videoRefs.current[item.id] = el;
                        }}
                        src={item.publicUrl}
                        poster={item.thumbnailUrl}
                        controls
                        autoPlay={idx === lightboxIndex}
                        playsInline
                        preload="metadata"
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[72vh] max-w-full rounded-2xl border border-white/15 bg-black shadow-2xl"
                      />
                    ) : (
                      <img
                        src={item.publicUrl}
                        alt={item.albumName}
                        onClick={(e) => e.stopPropagation()}
                        className="max-h-[72vh] max-w-full select-none rounded-2xl object-contain shadow-2xl"
                      />
                    )}
                  </div>
                ))}
              </div>

              {filteredItems.length > 1 && (
                <div className="pointer-events-none absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
                  <button
                    type="button"
                    aria-label="Mục trước"
                    onClick={() => scrollToSlide(lightboxIndex - 1)}
                    className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-tertiary transition hover:bg-white/20"
                  >
                    <ChevronUp className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Mục tiếp theo"
                    onClick={() => scrollToSlide(lightboxIndex + 1)}
                    className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/55 text-tertiary transition hover:bg-white/20"
                  >
                    <ChevronDown className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/50 px-4 py-3 sm:px-6">
              <p className="text-[11px] text-on-surface-variant">
                Lướt xuống để xem ảnh tiếp · Chạm ngoài ảnh để đóng
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownload(activeItem)}
                  disabled={downloadingId === activeItem.id}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-tertiary transition hover:bg-white/20 disabled:opacity-60"
                >
                  {downloadingId === activeItem.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  <span>Tải về</span>
                </button>

                {activeItem.mediaType === 'image' && (
                  <button
                    type="button"
                    onClick={() =>
                      requireWriteAccess(() => {
                        setCustomBackground(activeItem.publicUrl);
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-primary/45 bg-primary/20 px-3.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/30"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Đặt làm nền</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => handleDelete(activeItem))}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-rose-400/35 bg-rose-500/15 px-3.5 py-1.5 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xoá</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
