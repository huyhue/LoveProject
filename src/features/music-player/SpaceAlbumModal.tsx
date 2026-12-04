import { useRef, useState } from 'react';
import {
  Ban,
  Check,
  Flower2,
  ImagePlus,
  Snowflake,
  Sparkles,
  Stars,
} from 'lucide-react';
import { resolveAmbientEffect } from '../../components/layout/AmbientBackground';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { compressImageFile } from '../../services/imageCompressor';
import { CURATED_THEMES } from '../../services/seedData';
import { AmbientEffectType } from '../../types/app';
import { SpaceAlbumTab } from './SpaceAlbumTab';

export interface SpaceAlbumModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

export function SpaceAlbumModal({ isOpen, onClose }: SpaceAlbumModalProps) {
  const { isUnlocked, requireWriteAccess } = useAuthGate();
  const {
    effectiveTheme,
    selectTheme,
    setCustomBackground,
    updateThemeVisuals,
    showToast,
  } = useLoveApp();

  const [tab, setTab] = useState<'theme' | 'album'>('theme');
  const [isUploadingBg, setIsUploadingBg] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <GlassModal
      isOpen={isOpen}
      onClose={onClose}
      title="Không gian & Album kỷ niệm"
      subtitle="Tùy chỉnh hình nền, hiệu ứng không khí và lưu giữ album ảnh / video ngắn"
      headerExtra={
        <div className="flex rounded-full border border-white/15 bg-black/25 p-1">
          {(
            [
              { id: 'theme', label: 'Giao diện nền' },
              { id: 'album', label: 'Album' },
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
            </button>
          ))}
        </div>
      }
    >
      {tab === 'album' ? (
        <SpaceAlbumTab />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Curated Themes + Custom Background */}
          <div className="glass-card rounded-card p-4 sm:p-5 lg:col-span-6">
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
          <div className="glass-card space-y-4 rounded-card p-4 sm:p-5 lg:col-span-6">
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
    </GlassModal>
  );
}
