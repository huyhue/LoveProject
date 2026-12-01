import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Flower2,
  ImagePlus,
  Link2,
  Music2,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Snowflake,
  Sparkles,
  Stars,
  Trash2,
  Volume2,
} from 'lucide-react';
import { resolveAmbientEffect } from '../../components/layout/AmbientBackground';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { compressImageFile } from '../../services/imageCompressor';
import { CURATED_THEMES } from '../../services/seedData';
import { extractYouTubeId } from '../../services/youtubeParser';
import { AmbientEffectType } from '../../types/app';

export interface MusicThemePanelProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function MusicThemePanel({ isOpen, onClose }: MusicThemePanelProps) {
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
    effectiveTheme,
    selectTheme,
    setCustomBackground,
    updateThemeVisuals,
    showToast,
  } = useLoveApp();

  const [tab, setTab] = useState<'all' | 'music' | 'theme'>('all');
  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [saveToList, setSaveToList] = useState(true);
  const [isUploadingBg, setIsUploadingBg] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handlePlayUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const videoId = extractYouTubeId(urlInput);
    if (!videoId) {
      showToast('Link YouTube chưa hợp lệ. Hãy thử dán link watch?v=..., youtu.be/... hoặc shorts/...', 'error');
      return;
    }

    if (saveToList && !isUnlocked) {
      // Allow immediate playback without saving to list, or unlock to save
      addAndPlayYouTubeTrack(titleInput || `Bài hát YouTube`, videoId, urlInput.trim(), false);
      setUrlInput('');
      setTitleInput('');
      return;
    }

    addAndPlayYouTubeTrack(titleInput || `Nhạc yêu thích (${videoId})`, videoId, urlInput.trim(), saveToList);
    setUrlInput('');
    setTitleInput('');
  };

  const handleUploadBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBg(true);
    try {
      const compressed = await compressImageFile(file, {
        maxDimension: 1280,
        maxBytes: 180 * 1024,
      });
      setCustomBackground(compressed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể xử lý ảnh nền.', 'error');
    } finally {
      setIsUploadingBg(false);
      e.target.value = '';
    }
  };

  const showMusic = tab === 'all' || tab === 'music';
  const showTheme = tab === 'all' || tab === 'theme';

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Âm nhạc & Không gian cảm xúc"
      subtitle="Nghe nhạc YouTube yêu thích và tùy chỉnh không gian cảm xúc"
      headerExtra={
        <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'music', label: 'Âm nhạc' },
              { id: 'theme', label: 'Không gian' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[34px] rounded-full px-3 py-1 text-xs font-medium transition ${
                tab === item.id ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-tertiary'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      <div className={`grid grid-cols-1 gap-6 ${tab === 'all' ? 'lg:grid-cols-12' : ''}`}>
        {/* Music & Ambient Section */}
        {showMusic && (
          <div className={`space-y-5 ${tab === 'all' ? 'lg:col-span-6' : ''}`}>
            {/* YouTube Player Card */}
            <div className="glass-card rounded-card p-4 sm:p-5">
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

              {/* Preset & Custom Playlist */}
              <div className="mt-4 space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Danh sách phát
                </p>
                <div className="max-h-64 space-y-1.5 overflow-y-auto warm-scroll pr-1">
                  {state.music.customTracks.map((track, idx) => {
                    const isActive = track.id === activeTrack?.id;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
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
          </div>
        )}

        {/* Theme & Mood Customizer */}
        {showTheme && (
          <div className={`space-y-5 ${tab === 'all' ? 'lg:col-span-6' : ''}`}>
            <div className="glass-card rounded-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-tertiary">Chủ đề không gian</h3>
                <span className="text-xs text-on-surface-variant">
                  {isUnlocked ? 'Tự động lưu' : 'Xem thử (mở khóa để lưu)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {CURATED_THEMES.map((themeItem, idx) => {
                  const active = effectiveTheme.activeTheme === themeItem.id;
                  const isFeatured = idx === 0 && CURATED_THEMES.length % 2 === 1;
                  return (
                    <button
                      key={themeItem.id}
                      type="button"
                      onClick={() => selectTheme(themeItem.id)}
                      className={`group relative overflow-hidden rounded-2xl border text-left transition ${
                        isFeatured ? 'col-span-2 aspect-[16/7]' : 'aspect-[4/3]'
                      } ${
                        active
                          ? 'border-primary ring-2 ring-primary/60'
                          : 'border-white/15 hover:border-white/35'
                      }`}
                    >
                      <img
                        src={themeItem.imageUrl}
                        alt={themeItem.name}
                        className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      {active && (
                        <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-on-primary">
                          <Check className="h-3 w-3" />
                          Đang chọn
                        </span>
                      )}
                      <div className="relative z-10 flex h-full flex-col justify-end p-3">
                        <span className="text-sm font-semibold text-tertiary">{themeItem.name}</span>
                        <span className="text-[11px] text-on-surface-variant">{themeItem.subtitle}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Custom Background Upload */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-white/20 bg-black/25 p-3.5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-tertiary">Ảnh kỷ niệm riêng làm hình nền</p>
                  <p className="text-[11px] text-on-surface-variant">
                    Tự động nén WebP an toàn (&le; 180KB) vào bộ nhớ trình duyệt
                  </p>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadBg}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  {effectiveTheme.customBackgroundBase64 && effectiveTheme.activeTheme !== 'custom' && (
                    <button
                      type="button"
                      onClick={() => selectTheme('custom')}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-tertiary"
                    >
                      Dùng ảnh đã lưu
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isUploadingBg}
                    onClick={() => requireWriteAccess(() => fileRef.current?.click())}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-tertiary transition hover:bg-white/25"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-secondary" />
                    <span>{isUploadingBg ? 'Đang nén...' : 'Tải ảnh lên'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Atmosphere Fine-Tuning */}
            <div className="glass-card rounded-card space-y-4 p-4 sm:p-5">
              <h3 className="text-sm font-semibold text-tertiary">Hiệu ứng &amp; Độ tương phản chữ</h3>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-on-surface">Độ tối làm dịu nền</span>
                  <span className="tabular-nums text-secondary">
                    {Math.round(effectiveTheme.dimmerOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={75}
                  value={Math.round(effectiveTheme.dimmerOpacity * 100)}
                  onChange={(e) => updateThemeVisuals({ dimmerOpacity: Number(e.target.value) / 100 })}
                  aria-label="Độ tối làm dịu nền"
                  className="warm-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-on-surface">Độ mờ hậu cảnh (Background Blur)</span>
                  <span className="tabular-nums text-secondary">{effectiveTheme.blurAmount}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={effectiveTheme.blurAmount}
                  onChange={(e) => updateThemeVisuals({ blurAmount: Number(e.target.value) })}
                  aria-label="Độ mờ hậu cảnh"
                  className="warm-slider w-full"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-tertiary">Canh góc ảnh nền (giữ rõ mặt)</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'top', label: 'Phần trên' },
                      { id: 'center', label: 'Chính giữa' },
                      { id: 'bottom', label: 'Phần dưới' },
                    ] as const
                  ).map((pos) => {
                    const activePos = effectiveTheme.backgroundPosition ?? 'center';
                    const isSelected = activePos === pos.id;
                    return (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => updateThemeVisuals({ backgroundPosition: pos.id })}
                        className={`min-h-[38px] rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                          isSelected
                            ? 'border-primary/70 bg-primary/20 text-primary'
                            : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
                        }`}
                      >
                        {pos.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-xs font-semibold text-tertiary">Hiệu ứng không gian web</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { id: 'snow', label: 'Tuyết rơi', icon: Snowflake },
                      { id: 'petals', label: 'Hoa đào rơi', icon: Flower2 },
                      { id: 'fireflies', label: 'Hạt sáng', icon: Sparkles },
                      { id: 'rain_stars', label: 'Mưa sao nhẹ', icon: Stars },
                      { id: 'none', label: 'Tắt hiệu ứng', icon: Ban },
                    ] as { id: AmbientEffectType; label: string; icon: typeof Snowflake }[]
                  ).map(({ id, label, icon: Icon }) => {
                    const currentEffect = resolveAmbientEffect(effectiveTheme);
                    const isSelected = currentEffect === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          updateThemeVisuals({
                            particleEffect: id,
                            enableParticles: id !== 'none',
                          })
                        }
                        className={`flex min-h-[42px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          isSelected
                            ? 'border-primary/70 bg-primary/20 text-primary'
                            : 'border-white/10 bg-black/25 text-on-surface-variant hover:border-white/25 hover:text-tertiary'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </GlassModal>
  );
}
