import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Film,
  Link2,
  MessageCircleHeart,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Tv,
  Volume2,
  X,
} from 'lucide-react';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { useWatchPartyPlayer } from '../../hooks/useWatchPartyPlayer';
import {
  computeExpectedWatchPosition,
  extractYouTubeTimestampSeconds,
  formatWatchTimestamp,
} from '../../services/watchPartyService';
import { extractYouTubeId } from '../../services/youtubeParser';
import { ChatMessage } from '../../types/app';
import { ChatThreadView } from '../chat/ChatThreadView';

const MOVIE_QUICK_REACTIONS = [
  '🍿 Bắt đầu coi nha',
  '😂 Cười xỉu',
  '😭 Cảm động quá',
  '😍 Hay đỉnh',
  '❤️ Yêu bạn',
] as const;

export function WatchPartyTab() {
  const { isUnlocked, requireWriteAccess } = useAuthGate();
  const {
    state,
    watchParty,
    syncWatchPartyState,
    clearWatchParty,
    setYoutubeVolume,
    chatMessages,
    sendChatMessage,
    setChatViewportOpen,
    unreadChatCount,
    getPartnerName,
    showToast,
  } = useLoveApp();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [seekDraft, setSeekDraft] = useState<number | null>(null);
  const [showWatchChat, setShowWatchChat] = useState(true);
  const [liveOverlayMsg, setLiveOverlayMsg] = useState<ChatMessage | null>(null);
  const seenMsgIdRef = useRef<string | null>(
    chatMessages.length > 0 ? chatMessages[chatMessages.length - 1].id : null,
  );

  useEffect(() => {
    setChatViewportOpen(Boolean(watchParty) && showWatchChat);
    return () => {
      setChatViewportOpen(false);
    };
  }, [setChatViewportOpen, showWatchChat, watchParty]);

  useEffect(() => {
    if (!watchParty || !isUnlocked || chatMessages.length === 0) return;
    const latest = chatMessages[chatMessages.length - 1];
    if (seenMsgIdRef.current && latest.id !== seenMsgIdRef.current) {
      setLiveOverlayMsg(latest);
      seenMsgIdRef.current = latest.id;
      const timer = window.setTimeout(() => {
        setLiveOverlayMsg((curr) => (curr?.id === latest.id ? null : curr));
      }, 3200);
      return () => window.clearTimeout(timer);
    }
    seenMsgIdRef.current = latest.id;
    return undefined;
  }, [chatMessages, isUnlocked, watchParty]);

  const player = useWatchPartyPlayer({
    watchParty,
    volume: state.music.youtubeVolume,
    onLocalPlaybackChange: (nextPlaying, posSeconds) => {
      if (!watchParty) return;
      syncWatchPartyState({
        videoId: watchParty.videoId,
        title: watchParty.title,
        url: watchParty.url,
        isPlaying: nextPlaying,
        baseTimeSeconds: posSeconds,
      });
    },
  });

  useEffect(() => {
    setSeekDraft(null);
  }, [watchParty?.videoId]);

  const handleLoadMovie = (e: React.FormEvent) => {
    e.preventDefault();
    const videoId = extractYouTubeId(urlInput);
    if (!videoId) {
      showToast(
        'Link YouTube chưa hợp lệ. Hãy dán link `watch?v=...`, `youtu.be/...` hoặc `live/...`.',
        'error',
      );
      return;
    }

    const startSeconds = extractYouTubeTimestampSeconds(urlInput);
    requireWriteAccess(() => {
      syncWatchPartyState(
        {
          videoId,
          title: titleInput.trim() || `Phim YouTube (${videoId})`,
          url: urlInput.trim(),
          isPlaying: true,
          baseTimeSeconds: startSeconds,
        },
        {
          notifyPartner: true,
          toastMessage: 'Đã mở phòng xem phim — hai máy sẽ phát cùng thời điểm!',
        },
      );
      setUrlInput('');
      setTitleInput('');
    });
  };

  const handleTogglePlay = () => {
    if (!watchParty) return;
    requireWriteAccess(() => {
      const nextPlaying = !player.isPlaying;
      const anchorTime = player.currentTime || computeExpectedWatchPosition(watchParty);
      if (nextPlaying) {
        player.playLocalAt(anchorTime);
      } else {
        player.pauseLocalAt(anchorTime);
      }
      syncWatchPartyState({
        videoId: watchParty.videoId,
        title: watchParty.title,
        url: watchParty.url,
        isPlaying: nextPlaying,
        baseTimeSeconds: anchorTime,
      });
    });
  };

  const handleJumpBy = (deltaSeconds: number) => {
    if (!watchParty) return;
    requireWriteAccess(() => {
      const base = player.currentTime || computeExpectedWatchPosition(watchParty);
      const maxDur = player.duration > 0 ? player.duration : base + Math.max(0, deltaSeconds);
      const target = Math.max(0, Math.min(maxDur, base + deltaSeconds));
      player.seekLocalTo(target);
      syncWatchPartyState({
        videoId: watchParty.videoId,
        title: watchParty.title,
        url: watchParty.url,
        isPlaying: player.isPlaying || watchParty.isPlaying,
        baseTimeSeconds: target,
      });
    });
  };

  const handleSeekCommit = (targetSeconds: number) => {
    setSeekDraft(null);
    if (!watchParty) return;
    requireWriteAccess(() => {
      player.seekLocalTo(targetSeconds);
      syncWatchPartyState({
        videoId: watchParty.videoId,
        title: watchParty.title,
        url: watchParty.url,
        isPlaying: player.isPlaying || watchParty.isPlaying,
        baseTimeSeconds: targetSeconds,
      });
    });
  };

  const effectiveCurrent = seekDraft ?? player.currentTime;
  const maxRange = player.duration > 0 ? Math.floor(player.duration) : Math.max(100, Math.ceil(effectiveCurrent + 10));

  return (
    <div className="space-y-5">
      {/* Start / Change Watch Party Form */}
      <form
        onSubmit={handleLoadMovie}
        className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Tv className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold text-tertiary">
              Rạp phim chung YouTube (Đồng bộ 2 máy)
            </h3>
          </div>
          {watchParty && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
              <Radio className="h-3 w-3 animate-pulse" />
              Đang kết nối cùng thời điểm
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
              placeholder="Dán link phim/video YouTube (watch?v=..., youtu.be/...)..."
              className="min-h-[42px] w-full rounded-xl border border-white/15 bg-black/35 pl-9 pr-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Phát đồng bộ 2 máy</span>
          </button>
        </div>

        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Tên phim / tập phim (tùy chọn)..."
          maxLength={80}
          className="min-h-[36px] w-full rounded-xl border border-white/10 bg-black/25 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/50 focus:border-primary focus:outline-none"
        />
      </form>

      {/* Active Synchronized Video Stage */}
      {watchParty ? (
        <div className="glass-card space-y-4 rounded-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-display text-base font-semibold text-tertiary">
                {watchParty.title}
              </p>
              <p className="mt-0.5 text-xs text-on-surface-variant">
                {watchParty.isPlaying ? 'Đang phát' : 'Đang tạm dừng'} · Cập nhật bởi{' '}
                <span className="text-secondary">{getPartnerName(watchParty.updatedBy)}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowWatchChat((prev) => !prev)}
                className={`relative inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                  showWatchChat
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-white/15 bg-white/5 text-tertiary hover:bg-white/15'
                }`}
              >
                <MessageCircleHeart className="h-3.5 w-3.5" />
                <span>{showWatchChat ? 'Ẩn chat' : 'Chat trực tiếp'}</span>
                {!showWatchChat && unreadChatCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={player.resyncToWatchParty}
                title="Đồng bộ lại đúng thời điểm máy kia đang phát"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-medium text-primary transition hover:bg-primary/25"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Bắt kịp ngay</span>
              </button>
              <button
                type="button"
                onClick={() => requireWriteAccess(clearWatchParty)}
                aria-label="Đóng phòng xem phim"
                title="Đóng phòng xem phim"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-on-surface-variant transition hover:border-rose-400/40 hover:text-rose-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {player.errorMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-error/40 bg-error-container/30 p-3 text-xs text-on-error-container">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
              <span>{player.errorMessage}</span>
            </div>
          )}

          <div className={`grid grid-cols-1 gap-4 ${showWatchChat ? 'lg:grid-cols-12' : ''}`}>
            <div className={`space-y-4 ${showWatchChat ? 'lg:col-span-7' : ''}`}>
              {/* 16:9 Video Frame */}
              <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-black">
                <div ref={player.containerRef} className="h-full w-full" />

                {liveOverlayMsg && !player.needsInteraction && (
                  <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[85%] rounded-full border border-white/20 bg-black/75 px-3 py-1.5 text-xs text-tertiary shadow-lg backdrop-blur-md">
                    <span className="font-semibold text-primary">
                      {getPartnerName(liveOverlayMsg.sender)}:
                    </span>{' '}
                    <span>
                      {liveOverlayMsg.mediaUrl && !liveOverlayMsg.content
                        ? '[Đã gửi một ảnh]'
                        : liveOverlayMsg.content}
                    </span>
                  </div>
                )}

                {player.needsInteraction && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/75 p-4 text-center backdrop-blur-sm">
                    <p className="max-w-xs text-xs text-tertiary">
                      Trình duyệt chặn tự phát có tiếng. Nhấn nút dưới để phát đúng giây{' '}
                      <strong>{formatWatchTimestamp(computeExpectedWatchPosition(watchParty))}</strong> cùng người thương!
                    </p>
                    <button
                      type="button"
                      onClick={player.resyncToWatchParty}
                      className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-on-primary shadow-glow transition hover:brightness-105"
                    >
                      <Play className="h-4 w-4" />
                      <span>Xem cùng lúc ngay</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Synchronized Timeline & Controls */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="tabular-nums w-12 text-xs text-on-surface-variant">
                    {formatWatchTimestamp(effectiveCurrent)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={maxRange}
                    value={Math.min(maxRange, Math.floor(effectiveCurrent))}
                    onChange={(e) => setSeekDraft(Number(e.target.value))}
                    onMouseUp={(e) => handleSeekCommit(Number((e.target as HTMLInputElement).value))}
                    onTouchEnd={(e) => handleSeekCommit(Number((e.target as HTMLInputElement).value))}
                    onKeyUp={(e) => handleSeekCommit(Number((e.target as HTMLInputElement).value))}
                    aria-label="Thanh tua thời gian video"
                    className="warm-slider flex-1"
                  />
                  <span className="tabular-nums w-12 text-right text-xs text-on-surface-variant">
                    {player.duration > 0 ? formatWatchTimestamp(player.duration) : '--:--'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleJumpBy(-10)}
                      aria-label="Tua lùi 10 giây"
                      title="Lùi 10 giây"
                      className="inline-flex h-10 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-tertiary transition hover:bg-white/15"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>10s</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      aria-label={player.isPlaying ? 'Tạm dừng cả 2 máy' : 'Phát cùng lúc 2 máy'}
                      className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg transition hover:brightness-105 active:scale-95"
                    >
                      {player.isPlaying ? (
                        <Pause className="h-5 w-5" />
                      ) : (
                        <Play className="ml-0.5 h-5 w-5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleJumpBy(10)}
                      aria-label="Tua tới 10 giây"
                      title="Tới 10 giây"
                      className="inline-flex h-10 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-xs text-tertiary transition hover:bg-white/15"
                    >
                      <span>10s</span>
                      <RotateCw className="h-3.5 w-3.5" />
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
                      aria-label="Âm lượng xem phim"
                      className="warm-slider w-full"
                    />
                    <span className="tabular-nums w-8 text-right text-xs text-on-surface-variant">
                      {state.music.youtubeVolume}%
                    </span>
                  </div>
                </div>

                {/* Movie Live Quick Reactions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {MOVIE_QUICK_REACTIONS.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() =>
                        requireWriteAccess(() => {
                          void sendChatMessage({ content: phrase });
                        })
                      }
                      className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-tertiary transition hover:border-primary/50 hover:bg-primary/15 active:scale-95"
                    >
                      {phrase}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {showWatchChat && (
              <div className="flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-black/30 lg:col-span-5">
                <ChatThreadView compact quickPhrases={MOVIE_QUICK_REACTIONS} />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-black/20 px-6 py-12 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-primary">
            <Film className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-tertiary">Chưa có phim/video nào đang chiếu</p>
          <p className="mt-1 max-w-md text-xs text-on-surface-variant">
            Dán một link YouTube ở phía trên để mở phòng xem chung — khi bấm Play, Pause hay tua thời gian, cả hai máy sẽ đồng bộ theo đúng từng giây.
          </p>
        </div>
      )}
    </div>
  );
}
