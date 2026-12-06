import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ExternalLink,
  Heart,
  Link2,
  Loader2,
  Plus,
  Radio,
  Trash2,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import {
  buildShortVideoEmbedUrl,
  pickAdjacentShortClip,
  SHORT_CLIP_REACTIONS,
} from '../../services/shortFeedService';
import { ChatThreadView } from '../chat/ChatThreadView';

export function ShortFeedTab() {
  const { activePersona, requireWriteAccess } = useAuthGate();
  const {
    shortClips,
    shortFeedSync,
    addShortClip,
    selectShortClip,
    toggleShortClipHeart,
    deleteShortClip,
    setChatViewportOpen,
    getPartnerName,
    showToast,
  } = useLoveApp();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [onlyLiked, setOnlyLiked] = useState(false);

  const visibleClips = useMemo(
    () => (onlyLiked ? shortClips.filter((c) => (c.likedBy?.length ?? 0) > 0) : shortClips),
    [onlyLiked, shortClips],
  );

  const activeClip = useMemo(() => {
    if (visibleClips.length === 0) return null;
    const matched = visibleClips.find((c) => c.id === shortFeedSync?.activeClipId);
    return matched ?? visibleClips[0];
  }, [shortFeedSync?.activeClipId, visibleClips]);

  const activeIndex = useMemo(
    () => (activeClip ? visibleClips.findIndex((c) => c.id === activeClip.id) : -1),
    [activeClip, visibleClips],
  );

  useEffect(() => {
    setChatViewportOpen(Boolean(activeClip));
    return () => setChatViewportOpen(false);
  }, [activeClip, setChatViewportOpen]);

  const handleAddClip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim() || isAdding) return;

    requireWriteAccess(async () => {
      setIsAdding(true);
      try {
        await addShortClip({ url: urlInput, title: titleInput });
        setUrlInput('');
        setTitleInput('');
        setOnlyLiked(false);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thể thêm clip vào danh sách.',
          'error',
        );
      } finally {
        setIsAdding(false);
      }
    });
  };

  const handleStepClip = (direction: 'next' | 'prev') => {
    const next = pickAdjacentShortClip(visibleClips, activeClip?.id, direction);
    if (next) {
      selectShortClip(next.id);
    }
  };

  return (
    <div className="space-y-5">
      {/* Add TikTok or YouTube Shorts Bar */}
      <form
        onSubmit={handleAddClip}
        className="space-y-2.5 rounded-2xl border border-white/15 bg-black/25 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-tertiary">
              Cùng lướt TikTok &amp; YouTube Shorts
            </h3>
          </div>
          {shortFeedSync && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
              <Radio className="h-3 w-3 animate-pulse" />
              Đang đồng bộ 2 máy
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Dán link TikTok (tiktok.com, vt.tiktok.com) hoặc YouTube Shorts..."
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isAdding || !urlInput.trim()}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105 disabled:opacity-50"
          >
            {isAdding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{isAdding ? 'Đang lấy clip...' : 'Thêm & Lướt ngay'}</span>
          </button>
        </div>

        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Ghi chú tên clip (tùy chọn)..."
          maxLength={80}
          className="min-h-[34px] w-full rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
        />
      </form>

      {/* Main 9:16 Feed + Queue & Live Chat */}
      {activeClip ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Vertical 9:16 Player + Next/Prev Swipe Buttons */}
          <div className="glass-card flex flex-col items-center gap-3 rounded-card p-4 lg:col-span-5">
            <div className="flex w-full items-center justify-between gap-2 text-xs">
              <span className="rounded-full bg-primary/20 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                {activeClip.provider === 'tiktok' ? 'TikTok' : 'YT Shorts'}
              </span>
              <span className="truncate text-on-surface-variant">
                Từ {getPartnerName(activeClip.addedBy)}
              </span>
              <span className="tabular-nums text-[11px] text-on-surface-variant">
                {activeIndex + 1}/{visibleClips.length}
              </span>
            </div>

            <div className="flex w-full items-center justify-center gap-2.5">
              <div className="relative aspect-[9/16] w-full max-w-[270px] overflow-hidden rounded-2xl border border-white/15 bg-black shadow-2xl">
                <iframe
                  key={`${activeClip.id}-${activeClip.videoId}`}
                  src={buildShortVideoEmbedUrl(activeClip)}
                  title={activeClip.title}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>

              {/* Vertical Navigation Controls */}
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStepClip('prev')}
                  disabled={visibleClips.length <= 1}
                  aria-label="Clip trước"
                  title="Clip trước"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/10 text-tertiary transition hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronUp className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepClip('next')}
                  disabled={visibleClips.length <= 1}
                  aria-label="Clip tiếp theo"
                  title="Clip tiếp theo"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-on-primary shadow-glow transition hover:brightness-105 disabled:opacity-40"
                >
                  <ChevronDown className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex w-full items-center justify-between gap-2 pt-1">
              <p className="min-w-0 flex-1 truncate text-xs font-medium text-tertiary">
                {activeClip.title}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => requireWriteAccess(() => toggleShortClipHeart(activeClip.id))}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    (activeClip.likedBy ?? []).includes(activePersona)
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                      : 'border-white/15 bg-white/5 text-on-surface-variant hover:text-rose-200'
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${
                      (activeClip.likedBy?.length ?? 0) > 0
                        ? 'fill-rose-400 text-rose-400'
                        : 'text-on-surface-variant'
                    }`}
                  />
                  <span>{activeClip.likedBy?.length || 'Tim'}</span>
                </button>
                <a
                  href={activeClip.url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Mở trên ứng dụng gốc"
                  title="Mở link gốc"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Right: Shared Queue + Live Chat */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* Queue List */}
            <div className="glass-card rounded-card p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                  Danh sách lướt chung ({visibleClips.length})
                </span>
                <button
                  type="button"
                  onClick={() => setOnlyLiked((prev) => !prev)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                    onlyLiked
                      ? 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50'
                      : 'border border-white/15 bg-white/5 text-on-surface-variant hover:text-tertiary'
                  }`}
                >
                  <Heart className={`h-3 w-3 ${onlyLiked ? 'fill-rose-400 text-rose-400' : ''}`} />
                  <span>Đã tim</span>
                </button>
              </div>

              <div className="max-h-36 space-y-1.5 overflow-y-auto warm-scroll pr-1">
                {visibleClips.map((clip, idx) => {
                  const isActive = clip.id === activeClip.id;
                  return (
                    <div
                      key={clip.id}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs transition ${
                        isActive
                          ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                          : 'bg-black/25 text-on-surface hover:bg-white/10'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectShortClip(clip.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span className="tabular-nums text-[11px] text-on-surface-variant">
                          {idx + 1}.
                        </span>
                        <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
                          {clip.provider === 'tiktok' ? 'TikTok' : 'Shorts'}
                        </span>
                        <span className="truncate font-medium">{clip.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => requireWriteAccess(() => deleteShortClip(clip.id))}
                        aria-label="Xóa clip"
                        className="p-1 text-on-surface-variant hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Embedded Live Chat */}
            <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-white/15 bg-black/30">
              <ChatThreadView compact quickPhrases={SHORT_CLIP_REACTIONS} />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/20 px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-primary">
            <Clapperboard className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-tertiary">
            {onlyLiked ? 'Chưa có clip nào được thả tim' : 'Kho clip lướt chung đang trống'}
          </p>
          <p className="mt-1 max-w-md text-xs text-on-surface-variant">
            Copy link clip TikTok (kể cả link rút gọn `vt.tiktok.com`) hoặc YouTube Shorts dán vào ô phía trên để hai bạn cùng lướt và trò chuyện nhé!
          </p>
        </div>
      )}
    </div>
  );
}
