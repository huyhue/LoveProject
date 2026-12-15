import { useEffect, useMemo, useState } from 'react';
import {
  Clapperboard,
  Film,
  FolderHeart,
  Link2,
  Loader2,
  MessageCircleHeart,
  Music2,
  Share2,
} from 'lucide-react';
import { GlassModal } from '../../components/ui/GlassModal';
import { useAuthGate } from '../../context/AuthGateContext';
import { useLoveApp } from '../../context/LoveAppContext';
import { DEFAULT_ALBUM_CATEGORIES, validateAlbumFile } from '../../services/albumMediaService';
import { extractYouTubeId } from '../../services/youtubeParser';

export function ShareTargetModal() {
  const { requireWriteAccess } = useAuthGate();
  const {
    incomingShare,
    dismissIncomingShare,
    addShortClip,
    addAndPlayYouTubeTrack,
    syncWatchPartyState,
    uploadAlbumFiles,
    sendChatMessage,
    openFeaturePanel,
    setActivePanel,
    showToast,
  } = useLoveApp();

  const [titleInput, setTitleInput] = useState('');
  const [albumInput, setAlbumInput] = useState<string>(DEFAULT_ALBUM_CATEGORIES[0]);
  const [chatCaption, setChatCaption] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (!incomingShare) return;
    setTitleInput(incomingShare.title || '');
    setChatCaption(
      incomingShare.text && incomingShare.text !== incomingShare.extractedUrl
        ? incomingShare.text
        : '',
    );
  }, [incomingShare]);

  const filePreviews = useMemo(() => {
    if (!incomingShare?.files?.length || typeof URL.createObjectURL !== 'function') {
      return [];
    }
    return incomingShare.files.map((file) => ({
      file,
      url: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
    }));
  }, [incomingShare]);

  useEffect(() => {
    return () => {
      for (const preview of filePreviews) {
        if (preview.url && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(preview.url);
        }
      }
    };
  }, [filePreviews]);

  if (!incomingShare) return null;

  const hasFiles = incomingShare.files.length > 0;
  const firstImageFile = incomingShare.files.find((f) => f.type.startsWith('image/'));
  const sharedUrl = incomingShare.extractedUrl;
  const linkKind = incomingShare.linkKind;
  const isShortVideo = linkKind === 'tiktok_short' || linkKind === 'youtube_short';
  const isYoutube = linkKind === 'youtube_short' || linkKind === 'youtube_video';

  const handleSaveToShorts = () => {
    if (!sharedUrl || isProcessing) return;
    requireWriteAccess(async () => {
      setIsProcessing(true);
      try {
        await addShortClip({ url: sharedUrl, title: titleInput.trim() || undefined });
        dismissIncomingShare();
        openFeaturePanel('music_watch', 'shorts');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không thêm được clip vào TikTok & Shorts.',
          'error',
        );
      } finally {
        setIsProcessing(false);
      }
    });
  };

  const handleOpenWatchParty = () => {
    if (!sharedUrl || isProcessing) return;
    const ytId = extractYouTubeId(sharedUrl);
    if (!ytId) return;
    requireWriteAccess(() => {
      syncWatchPartyState(
        {
          videoId: ytId,
          title: titleInput.trim() || `Video YouTube (${ytId})`,
          url: sharedUrl,
          isPlaying: true,
          baseTimeSeconds: 0,
        },
        { notifyPartner: true, toastMessage: 'Đã mở Xem phim đồng bộ từ link chia sẻ!' },
      );
      dismissIncomingShare();
      openFeaturePanel('music_watch', 'movie');
    });
  };

  const handleAddYouTubeMusic = () => {
    if (!sharedUrl || isProcessing) return;
    const ytId = extractYouTubeId(sharedUrl);
    if (!ytId) return;
    requireWriteAccess(() => {
      addAndPlayYouTubeTrack(titleInput.trim() || `Nhạc chia sẻ (${ytId})`, ytId, sharedUrl, true);
      dismissIncomingShare();
      openFeaturePanel('music_watch', 'music');
    });
  };

  const handleUploadFilesToAlbum = () => {
    if (!hasFiles || isProcessing) return;
    for (const file of incomingShare.files) {
      const check = validateAlbumFile(file);
      if (!check.ok) {
        showToast(check.error, 'error');
        return;
      }
    }

    requireWriteAccess(async () => {
      setIsProcessing(true);
      try {
        await uploadAlbumFiles(incomingShare.files, albumInput, chatCaption.trim());
        dismissIncomingShare();
        openFeaturePanel('space_album');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Không tải được tệp chia sẻ lên Album.',
          'error',
        );
      } finally {
        setIsProcessing(false);
      }
    });
  };

  const handleSendToChat = () => {
    if (isProcessing) return;
    const fallbackText = [titleInput.trim(), chatCaption.trim(), sharedUrl ?? '']
      .filter(Boolean)
      .join(' · ');
    if (!firstImageFile && !fallbackText) return;

    requireWriteAccess(async () => {
      setIsProcessing(true);
      try {
        const sent = await sendChatMessage({
          content: firstImageFile ? chatCaption.trim() || titleInput.trim() : fallbackText,
          imageFile: firstImageFile,
        });
        if (sent) {
          dismissIncomingShare();
          setActivePanel('chat');
        }
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Không gửi được nội dung chia sẻ.', 'error');
      } finally {
        setIsProcessing(false);
      }
    });
  };

  return (
    <GlassModal
      isOpen={Boolean(incomingShare)}
      onClose={dismissIncomingShare}
      title="Nhận chia sẻ từ ứng dụng khác"
      subtitle="Chọn nơi lưu nhanh ảnh hoặc link TikTok / YouTube vào không gian chung"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4" data-testid="share-target-modal">
        {hasFiles && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {filePreviews.map((item, idx) => (
                <div
                  key={`${item.file.name}-${idx}`}
                  className="relative h-20 w-20 overflow-hidden rounded-xl border border-white/15 bg-black/35"
                >
                  {item.url ? (
                    <img
                      src={item.url}
                      alt={item.file.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-1 text-center text-[10px] text-on-surface-variant">
                      <Film className="mb-1 h-4 w-4 text-secondary" />
                      <span className="line-clamp-2">{item.file.name}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={albumInput}
                onChange={(e) => setAlbumInput(e.target.value)}
                aria-label="Chọn Album lưu ảnh chia sẻ"
                className="min-h-[38px] rounded-xl border border-white/15 bg-black/45 px-3 text-xs text-tertiary focus:border-primary focus:outline-none"
              >
                {DEFAULT_ALBUM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={chatCaption}
                onChange={(e) => setChatCaption(e.target.value)}
                placeholder="Lời nhắn kèm (tùy chọn)..."
                className="min-h-[38px] rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleUploadFilesToAlbum}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105 disabled:opacity-60"
              >
                {isProcessing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderHeart className="h-3.5 w-3.5" />
                )}
                <span>Lưu vào Album chung ({incomingShare.files.length})</span>
              </button>
              {firstImageFile && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleSendToChat}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-tertiary transition hover:bg-white/20 disabled:opacity-60"
                >
                  <MessageCircleHeart className="h-3.5 w-3.5 text-primary" />
                  <span>Gửi vào Chat</span>
                </button>
              )}
            </div>
          </div>
        )}

        {sharedUrl && (
          <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-3.5">
            <div className="flex items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-secondary/20 px-2.5 py-0.5 font-semibold text-secondary">
                <Share2 className="h-3 w-3" />
                <span>
                  {linkKind === 'tiktok_short'
                    ? 'TikTok Clip'
                    : linkKind === 'youtube_short'
                      ? 'YouTube Shorts'
                      : linkKind === 'youtube_video'
                        ? 'YouTube Video'
                        : 'Đường dẫn chia sẻ'}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-on-surface-variant">
              <Link2 className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{sharedUrl}</span>
            </div>

            <input
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              placeholder="Đặt tiêu đề hoặc lời nhắn (tùy chọn)..."
              aria-label="Tiêu đề nội dung chia sẻ"
              className="min-h-[38px] w-full rounded-xl border border-white/15 bg-black/35 px-3 text-xs text-tertiary placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              {(isShortVideo || isYoutube) && (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleSaveToShorts}
                  className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105 disabled:opacity-60"
                >
                  {isProcessing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Clapperboard className="h-3.5 w-3.5" />
                  )}
                  <span>Thêm vào TikTok &amp; Shorts</span>
                </button>
              )}

              {linkKind === 'youtube_video' && (
                <>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleOpenWatchParty}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-secondary/40 bg-secondary/20 px-3.5 text-xs font-semibold text-secondary transition hover:bg-secondary/30"
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Xem phim cùng nhau</span>
                  </button>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={handleAddYouTubeMusic}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-medium text-tertiary transition hover:bg-white/20"
                  >
                    <Music2 className="h-3.5 w-3.5 text-secondary" />
                    <span>Nghe nhạc</span>
                  </button>
                </>
              )}

              <button
                type="button"
                disabled={isProcessing}
                onClick={handleSendToChat}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-tertiary transition hover:bg-white/20"
              >
                <MessageCircleHeart className="h-3.5 w-3.5 text-primary" />
                <span>Gửi vào Chat</span>
              </button>
            </div>
          </div>
        )}

        {!hasFiles && !sharedUrl && incomingShare.text && (
          <div className="space-y-3 rounded-2xl border border-white/15 bg-black/25 p-3.5">
            <p className="text-xs leading-relaxed text-tertiary">{incomingShare.text}</p>
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSendToChat}
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-on-primary transition hover:brightness-105"
            >
              <MessageCircleHeart className="h-3.5 w-3.5" />
              <span>Gửi lời nhắn này vào Phòng Chat</span>
            </button>
          </div>
        )}
      </div>
    </GlassModal>
  );
}
