import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CLIENT_WATCH_SESSION_ID,
  computeExpectedWatchPosition,
  shouldSeekToTarget,
} from '../services/watchPartyService';
import { WatchPartyState } from '../types/app';
import { loadYouTubeIframeApi, YTPlayerInstance } from './youtubeIframeApi';

export interface UseWatchPartyPlayerOptions {
  watchParty: WatchPartyState | undefined;
  volume: number;
  onLocalPlaybackChange: (isPlaying: boolean, currentTimeSeconds: number) => void;
}

export interface UseWatchPartyPlayerResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isReady: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  errorMessage: string | null;
  needsInteraction: boolean;
  playLocalAt: (seconds: number) => void;
  pauseLocalAt: (seconds: number) => void;
  seekLocalTo: (seconds: number) => void;
  resyncToWatchParty: () => void;
}

export function useWatchPartyPlayer({
  watchParty,
  volume,
  onLocalPlaybackChange,
}: UseWatchPartyPlayerOptions): UseWatchPartyPlayerResult {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastAppliedStampRef = useRef<number>(0);
  const suppressRemoteEmitUntilRef = useRef<number>(0);
  const watchPartyRef = useRef(watchParty);
  const volumeRef = useRef(volume);
  const onLocalPlaybackRef = useRef(onLocalPlaybackChange);

  watchPartyRef.current = watchParty;
  volumeRef.current = volume;
  onLocalPlaybackRef.current = onLocalPlaybackChange;

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsInteraction, setNeedsInteraction] = useState(false);

  const applyWatchPartyState = useCallback((wp: WatchPartyState) => {
    const player = playerRef.current;
    if (!player) return;

    const targetSeconds = computeExpectedWatchPosition(wp);
    const isVideoChanged = loadedVideoIdRef.current !== wp.videoId;
    suppressRemoteEmitUntilRef.current = Date.now() + (isVideoChanged ? 2200 : 1200);
    lastAppliedStampRef.current = wp.updatedAtMs;
    setErrorMessage(null);
    setCurrentTime(targetSeconds);

    if (isVideoChanged) {
      loadedVideoIdRef.current = wp.videoId;
      if (wp.isPlaying) {
        player.loadVideoById(wp.videoId, targetSeconds);
      } else {
        player.cueVideoById(wp.videoId, targetSeconds);
      }
      return;
    }

    const localPos = player.getCurrentTime?.() ?? 0;
    if (shouldSeekToTarget(localPos, targetSeconds)) {
      player.seekTo(targetSeconds, true);
    }

    if (wp.isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
      setNeedsInteraction(false);
    }
  }, []);

  // Initialize visible YouTube player only when a video exists
  useEffect(() => {
    const activeVideoId = watchParty?.videoId;
    if (!activeVideoId) return;

    let cancelled = false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMessage('Đang ngoại tuyến — cần kết nối mạng để xem video YouTube.');
      return;
    }

    loadYouTubeIframeApi()
      .then(() => {
        if (cancelled || !containerRef.current || !window.YT?.Player || playerRef.current) {
          return;
        }
        const initialWp = watchPartyRef.current;
        const initialId = initialWp?.videoId ?? activeVideoId;
        const initialStart = initialWp ? Math.floor(computeExpectedWatchPosition(initialWp)) : 0;
        loadedVideoIdRef.current = initialId;
        suppressRemoteEmitUntilRef.current = Date.now() + 2200;

        playerRef.current = new window.YT.Player(containerRef.current, {
          height: '100%',
          width: '100%',
          videoId: initialId,
          playerVars: {
            autoplay: initialWp?.isPlaying ? 1 : 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            start: initialStart,
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              setIsReady(true);
              playerRef.current?.setVolume(volumeRef.current);
              const latest = watchPartyRef.current;
              if (latest) {
                applyWatchPartyState(latest);
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
              const dur = playerRef.current?.getDuration?.() ?? 0;
              if (dur > 0) setDuration(dur);

              if (event.data === 1) {
                setIsPlaying(true);
                setNeedsInteraction(false);
                setErrorMessage(null);
                if (
                  Date.now() > suppressRemoteEmitUntilRef.current &&
                  watchPartyRef.current &&
                  !watchPartyRef.current.isPlaying
                ) {
                  const pos = playerRef.current?.getCurrentTime?.() ?? 0;
                  onLocalPlaybackRef.current(true, pos);
                }
              } else if (event.data === 2) {
                setIsPlaying(false);
                if (
                  Date.now() > suppressRemoteEmitUntilRef.current &&
                  watchPartyRef.current &&
                  watchPartyRef.current.isPlaying
                ) {
                  const pos = playerRef.current?.getCurrentTime?.() ?? 0;
                  onLocalPlaybackRef.current(false, pos);
                }
              } else if (event.data === 0) {
                setIsPlaying(false);
              }
            },
            onError: (event) => {
              if (cancelled) return;
              setIsPlaying(false);
              if (event.data === 101 || event.data === 150) {
                setErrorMessage(
                  'Video YouTube này không cho phép phát nhúng. Hãy thử link phim/video khác nhé!',
                );
              } else if (event.data === 100) {
                setErrorMessage('Video YouTube không tồn tại hoặc đang ở chế độ riêng tư.');
              } else {
                setErrorMessage('Không thể tải video YouTube lúc này.');
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage('Không thể kết nối YouTube IFrame API.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [applyWatchPartyState, watchParty?.videoId]);

  // Destroy player when watchParty is cleared or hook unmounts
  useEffect(() => {
    if (!watchParty?.videoId && playerRef.current) {
      playerRef.current.destroy();
      playerRef.current = null;
      loadedVideoIdRef.current = null;
      setIsReady(false);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setNeedsInteraction(false);
    }
  }, [watchParty?.videoId]);

  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  // Volume sync
  useEffect(() => {
    if (playerRef.current && isReady) {
      playerRef.current.setVolume(volume);
    }
  }, [isReady, volume]);

  // React to remote watchParty updates
  useEffect(() => {
    if (!watchParty || !isReady) return;
    if (watchParty.updatedAtMs === lastAppliedStampRef.current) return;
    if (watchParty.clientSessionId === CLIENT_WATCH_SESSION_ID && loadedVideoIdRef.current === watchParty.videoId) {
      lastAppliedStampRef.current = watchParty.updatedAtMs;
      return;
    }

    applyWatchPartyState(watchParty);
  }, [applyWatchPartyState, isReady, watchParty]);

  // Detect browser autoplay block when remote expects playing
  useEffect(() => {
    if (!isReady || !watchParty?.isPlaying || isPlaying) {
      setNeedsInteraction(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const state = playerRef.current?.getPlayerState?.();
      if (watchPartyRef.current?.isPlaying && state !== 1 && state !== 3) {
        setNeedsInteraction(true);
      }
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [isPlaying, isReady, watchParty?.isPlaying, watchParty?.updatedAtMs]);

  // Periodic UI time & duration ticker
  useEffect(() => {
    if (!isReady || !watchParty) return;
    const interval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      const pos = player.getCurrentTime?.() ?? 0;
      const dur = player.getDuration?.() ?? 0;
      setCurrentTime(pos);
      if (dur > 0) setDuration(dur);
    }, 500);
    return () => window.clearInterval(interval);
  }, [isReady, watchParty]);

  const playLocalAt = useCallback((seconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    suppressRemoteEmitUntilRef.current = Date.now() + 1200;
    const pos = player.getCurrentTime?.() ?? 0;
    if (shouldSeekToTarget(pos, seconds, 0.8)) {
      player.seekTo(seconds, true);
    }
    player.playVideo();
    setIsPlaying(true);
    setNeedsInteraction(false);
  }, []);

  const pauseLocalAt = useCallback((seconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    suppressRemoteEmitUntilRef.current = Date.now() + 1200;
    const pos = player.getCurrentTime?.() ?? 0;
    if (shouldSeekToTarget(pos, seconds, 0.8)) {
      player.seekTo(seconds, true);
    }
    player.pauseVideo();
    setIsPlaying(false);
  }, []);

  const seekLocalTo = useCallback((seconds: number) => {
    const player = playerRef.current;
    if (!player) return;
    suppressRemoteEmitUntilRef.current = Date.now() + 1200;
    player.seekTo(seconds, true);
    setCurrentTime(seconds);
  }, []);

  const resyncToWatchParty = useCallback(() => {
    const wp = watchPartyRef.current;
    if (!wp || !playerRef.current) return;
    applyWatchPartyState(wp);
  }, [applyWatchPartyState]);

  return {
    containerRef,
    isReady,
    isPlaying,
    currentTime,
    duration,
    errorMessage,
    needsInteraction,
    playLocalAt,
    pauseLocalAt,
    seekLocalTo,
    resyncToWatchParty,
  };
}
