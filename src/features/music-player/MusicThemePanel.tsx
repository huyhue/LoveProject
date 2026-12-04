import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Link2,
  Music2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { extractYouTubeId } from '../../services/youtubeParser';
import { WatchPartyTab } from './WatchPartyTab';

export interface MusicThemePanelProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly initialTab?: 'music' | 'movie';
}

export function MusicThemePanel({ isOpen, onClose, initialTab }: MusicThemePanelProps) {
  const { isUnlocked, requireWriteAccess } = useAuthGate();
  const {
    state,
    activeTrack,
    youtubePlayer,
    selectTrack,
    nextTrack,
    prevTrack,
    addAndPlayYouTubeTrack,
    removeCustomTrack,
    setYoutubeVolume,
    toggleLoop,
    watchParty,
    showToast,
  } = useLoveApp();

  const [tab, setTab] = useState<'music' | 'movie'>(initialTab ?? 'music');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [saveToList, setSaveToList] = useState(true);

  useEffect(() => {
    if (isOpen && initialTab) {
      setTab(initialTab);
    }
  }, [initialTab, isOpen]);

  const handlePlayUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const videoId = extractYouTubeId(urlInput);
    if (!videoId) {
      showToast('Link YouTube chưa hợp lệ. Hãy thử dán link watch?v=..., youtu.be/... hoặc shorts/...', 'error');
      return;
    }

    if (saveToList && !isUnlocked) {
      addAndPlayYouTubeTrack(titleInput || 'Bài hát YouTube', videoId, urlInput.trim(), false);
      setUrlInput('');
      setTitleInput('');
      return;
    }

    addAndPlayYouTubeTrack(titleInput || `Nhạc yêu thích (${videoId})`, videoId, urlInput.trim(), saveToList);
    setUrlInput('');
    setTitleInput('');
  };

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Âm nhạc & Rạp phim"
      subtitle="Nghe nhạc YouTube yêu thích hoặc xem phim đồng bộ cùng thời điểm"
      headerExtra={
        <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
          {(
            [
              { id: 'music', label: 'Nghe nhạc' },
              { id: 'movie', label: 'Xem phim' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-medium transition ${
                tab === item.id ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {item.label}
              {item.id === 'movie' && watchParty && (
                <span
                  aria-hidden="true"
                  className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle"
                />
              )}
            </button>
          ))}
        </div>
      }
    >
      {tab === 'movie' ? (
        <WatchPartyTab />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* YouTube Player Card */}
          <div className="glass-card rounded-card p-4 sm:p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                <Music2 className="h-3.5 w-3.5" />
                Trình phát YouTube
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-secondary">
                {youtubePlayer.isPlaying ? 'Đang phát' : 'Tạm dừng'}
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <img
                src={`https://i.ytimg.com/vi/${activeTrack?.youtubeId ?? '__kGJZ-kPno'}/mqdefault.jpg`}
                alt={activeTrack?.title ?? 'Thumbnail'}
                className="h-16 w-24 shrink-0 rounded-xl border border-white/15 object-cover"
              />
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-display text-base font-semibold text-tertiary">
                  {activeTrack?.title ?? 'Chưa chọn bài hát'}
                </h3>
                <p className="mt-0.5 text-xs text-on-surface-variant">
                  Phát trực tiếp qua YouTube IFrame API
                </p>
              </div>
            </div>

            {youtubePlayer.errorMessage && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/30 p-3 text-xs text-on-error-container">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                <span>{youtubePlayer.errorMessage}</span>
              </div>
            )}

            {/* Playback Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Bài trước"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-tertiary transition hover:bg-white/15"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={youtubePlayer.togglePlay}
                  aria-label={youtubePlayer.isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg transition hover:brightness-105 active:scale-95"
                >
                  {youtubePlayer.isPlaying ? (
                    <Pause className="h-5 w-5" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Bài tiếp theo"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/5 text-tertiary transition hover:bg-white/15"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={toggleLoop}
                  title={state.music.isLooping ? 'Đang lặp lại bài hiện tại' : 'Chuyển bài tự động'}
                  className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
                    state.music.isLooping
                      ? 'border-secondary/60 bg-secondary/20 text-secondary'
                      : 'border-white/10 bg-white/5 text-on-surface-variant'
                  }`}
                >
                  <Repeat className="h-4 w-4" />
                </button>
              </div>

              <div className="flex min-w-[140px] flex-1 items-center gap-2 sm:max-w-[180px]">
                <Volume2 className="h-4 w-4 shrink-0 text-on-surface-variant" />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={state.music.youtubeVolume}
                  onChange={(e) => setYoutubeVolume(Number(e.target.value))}
                  aria-label="Âm lượng YouTube"
                  className="warm-slider w-full"
                />
                <span className="tabular-nums w-8 text-right text-xs text-on-surface-variant">
                  {state.music.youtubeVolume}%
                </span>
              </div>
            </div>

            {/* Paste YouTube URL */}
            <form onSubmit={handlePlayUrl} className="mt-4 space-y-2 border-t border-white/10 pt-4">
              <label className="block text-xs text-on-surface-variant">
                Dán link YouTube bất kỳ (`watch?v=...`, `youtu.be/...`, `shorts/...`)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Phát ngay</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Tên bài hát (tùy chọn)..."
                  className="min-h-[34px] flex-1 rounded-lg border border-white/10 bg-black/25 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-on-surface-variant">
                  <input
                    type="checkbox"
                    checked={saveToList}
                    onChange={(e) => setSaveToList(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#f4a29e]"
                  />
                  <span>Lưu vào playlist</span>
                </label>
              </div>
            </form>
          </div>

          {/* Playlist Column */}
          <div className="glass-card rounded-card p-4 sm:p-5 lg:col-span-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Danh sách phát ({state.music.customTracks.length})
            </p>
            <div className="max-h-80 space-y-1.5 overflow-y-auto warm-scroll pr-1">
              {state.music.customTracks.map((track, idx) => {
                const isActive = track.id === activeTrack?.id;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs transition ${
                      isActive
                        ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                        : 'bg-black/20 text-on-surface hover:bg-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectTrack(track.id, true)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      <span className="tabular-nums text-on-surface-variant">{idx + 1}.</span>
                      <span className="truncate font-medium">{track.title}</span>
                    </button>
                    {!track.isPreset && (
                      <button
                        type="button"
                        onClick={() => requireWriteAccess(() => removeCustomTrack(track.id))}
                        aria-label="Xóa khỏi playlist"
                        className="p-1 text-on-surface-variant hover:text-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </GlassModal>
  );
}
