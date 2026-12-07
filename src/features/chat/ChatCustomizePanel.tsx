import { useState } from 'react';
import { Palette, RotateCcw, X } from 'lucide-react';
import { useLoveApp } from '../../context/LoveAppContext';
import { CHAT_BUBBLE_THEMES, CHAT_WALLPAPERS } from '../../services/chatGameService';
import { ChatBubbleThemeId, ChatWallpaperId } from '../../types/app';

export interface ChatCustomizePanelProps {
  readonly onClose: () => void;
}

export function ChatCustomizePanel({ onClose }: ChatCustomizePanelProps) {
  const { state, updateChatCustomization } = useLoveApp();
  const current = state.theme.chatCustomization;

  const [nickA, setNickA] = useState(current?.nicknames?.gia_huy ?? '');
  const [nickB, setNickB] = useState(current?.nicknames?.thanh_yen ?? '');
  const [bubbleTheme, setBubbleTheme] = useState<ChatBubbleThemeId>(
    current?.bubbleTheme ?? 'rose',
  );
  const [wallpaper, setWallpaper] = useState<ChatWallpaperId>(current?.wallpaper ?? 'default');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateChatCustomization({
      nicknames: {
        gia_huy: nickA.trim(),
        thanh_yen: nickB.trim(),
      },
      bubbleTheme,
      wallpaper,
    });
    onClose();
  };

  const handleReset = () => {
    setNickA('');
    setNickB('');
    setBubbleTheme('rose');
    setWallpaper('default');
    updateChatCustomization({
      nicknames: { gia_huy: '', thanh_yen: '' },
      bubbleTheme: 'rose',
      wallpaper: 'default',
    });
    onClose();
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-3 border-b border-white/10 bg-black/45 px-3 py-3 text-xs backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
          <Palette className="h-3.5 w-3.5" />
          <span>Biệt danh &amp; Giao diện Chat riêng</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng tùy chỉnh chat"
          className="text-on-surface-variant hover:text-tertiary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="mb-1 block text-[10px] text-on-surface-variant">
            Biệt danh {state.profile.partnerAName}
          </label>
          <input
            type="text"
            value={nickA}
            onChange={(e) => setNickA(e.target.value)}
            placeholder={state.profile.partnerAName}
            maxLength={24}
            aria-label={`Biệt danh ${state.profile.partnerAName}`}
            className="min-h-[34px] w-full rounded-xl border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[10px] text-on-surface-variant">
            Biệt danh {state.profile.partnerBName}
          </label>
          <input
            type="text"
            value={nickB}
            onChange={(e) => setNickB(e.target.value)}
            placeholder={state.profile.partnerBName}
            maxLength={24}
            aria-label={`Biệt danh ${state.profile.partnerBName}`}
            className="min-h-[34px] w-full rounded-xl border border-white/15 bg-black/35 px-2.5 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
          />
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[10px] text-on-surface-variant">Màu bong bóng tin nhắn:</p>
        <div className="flex flex-wrap gap-1.5">
          {CHAT_BUBBLE_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setBubbleTheme(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                bubbleTheme === t.id
                  ? 'border-white/60 bg-white/15 font-semibold text-tertiary'
                  : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${t.swatchClass}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[10px] text-on-surface-variant">Hình nền khung chat:</p>
        <div className="flex flex-wrap gap-1.5">
          {CHAT_WALLPAPERS.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={() => setWallpaper(w.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition ${
                wallpaper === w.id
                  ? 'border-primary/60 bg-primary/20 font-semibold text-primary'
                  : 'border-white/10 bg-black/25 text-on-surface-variant hover:text-tertiary'
              }`}
            >
              <span className={`h-3 w-3 rounded-full border border-white/25 ${w.previewClass}`} />
              <span>{w.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] text-on-surface-variant hover:text-tertiary"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Mặc định</span>
        </button>
        <button
          type="submit"
          className="min-h-[34px] rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105"
        >
          Lưu giao diện
        </button>
      </div>
    </form>
  );
}
