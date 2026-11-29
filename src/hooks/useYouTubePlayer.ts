import { useCallback, useEffect, useRef, useState } from 'react';
import { YouTubeTrack } from '../types/app';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (id: string) => void;
  cueVideoById: (id: string) => void;
  setVolume: (vol: number) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: (event: { data: number }) => void;
          };
        },
      ) => YTPlayer;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface UseYouTubePlayerOptions {
  activeTrack: YouTubeTrack | undefined;
  volume: number;
  isLooping: boolean;
  onNextTrack: () => void;
}

export interface UseYouTubePlayerResult {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isReady: boolean;
  isPlaying: boolean;
  errorMessage: string | null;
  togglePlay: () => void;
  playTrackNow: (youtubeId: string) => void;
  clearError: () => void;
}

let apiLoadingPromise: Promise<void> | null = null;

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiLoadingPromise) return apiLoadingPromise;

  apiLoadingPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const prevCallback = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      resolve();
    };

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => reject(new Error('Không thể kết nối YouTube IFrame API.'));
      document.head.appendChild(script);
    }
  });

  return apiLoadingPromise;
}

export function useYouTubePlayer({
  activeTrack,
  volume,
  isLooping,
  onNextTrack,
}: UseYouTubePlayerOptions): UseYouTubePlayerResult {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const isLoopingRef = useRef(isLooping);
  const onNextRef = useRef(onNextTrack);
  const currentVideoIdRef = useRef<string | undefined>(activeTrack?.youtubeId);
  const wantAutoPlayRef = useRef(false);

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  isLoopingRef.current = isLooping;
  onNextRef.current = onNextTrack;

  useEffect(() => {
    let cancelled = false;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMessage('Đang ngoại tuyến — bạn vẫn có thể nghe 3 kênh âm thanh môi trường bên dưới nhé.');
      return;
    }

    loadYouTubeIframeApi()
      .then(() => {
        if (cancelled || !containerRef.current || !window.YT?.Player || playerRef.current) {
          return;
        }
        const initialId = activeTrack?.youtubeId ?? 'jfKfPfyJRdk';
        currentVideoIdRef.current = initialId;

        playerRef.current = new window.YT.Player(containerRef.current, {
          height: '1',
          width: '1',
          videoId: initialId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            rel: 0,
            playsinline: 1,
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              setIsReady(true);
              playerRef.current?.setVolume(volume);
              if (wantAutoPlayRef.current) {
                wantAutoPlayRef.current = false;
                playerRef.current?.playVideo();
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              // YT.PlayerState: 0 = ENDED, 1 = PLAYING, 2 = PAUSED
              if (event.data === 1) {
                setIsPlaying(true);
                setErrorMessage(null);
              } else if (event.data === 2) {
                setIsPlaying(false);
              } else if (event.data === 0) {
                setIsPlaying(false);
                if (isLoopingRef.current) {
                  playerRef.current?.playVideo();
                } else {
                  onNextRef.current();
                }
              }
            },
            onError: (event) => {
              if (cancelled) return;
              setIsPlaying(false);
              if (event.data === 101 || event.data === 150) {
                setErrorMessage(
                  'Video YouTube này không cho phép phát nhúng. Hãy chọn bài khác trong danh sách hoặc bật âm thanh môi trường nhé!',
                );
              } else if (event.data === 100) {
                setErrorMessage('Video YouTube không tồn tại hoặc đã bị đặt ở chế độ riêng tư.');
              } else {
                setErrorMessage('Không thể phát video YouTube lúc này. Bạn có thể bật âm thanh môi trường offline.');
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage('Không thể tải trình phát YouTube (kiểm tra kết nối mạng). Bạn vẫn nghe được âm thanh môi trường offline.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (playerRef.current && isReady) {
      playerRef.current.setVolume(volume);
    }
  }, [volume, isReady]);

  useEffect(() => {
    const nextId = activeTrack?.youtubeId;
    if (!nextId || nextId === currentVideoIdRef.current) return;
    currentVideoIdRef.current = nextId;
    setErrorMessage(null);

    if (playerRef.current && isReady) {
      if (isPlaying || wantAutoPlayRef.current) {
        wantAutoPlayRef.current = false;
        playerRef.current.loadVideoById(nextId);
      } else {
        playerRef.current.cueVideoById(nextId);
      }
    }
  }, [activeTrack?.youtubeId, isReady, isPlaying]);

  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, []);

  const togglePlay = useCallback(() => {
    setErrorMessage(null);
    if (!playerRef.current || !isReady) {
      wantAutoPlayRef.current = true;
      return;
    }
    if (isPlaying) {
      playerRef.current.pauseVideo();
    } else {
      playerRef.current.playVideo();
    }
  }, [isPlaying, isReady]);

  const playTrackNow = useCallback(
    (youtubeId: string) => {
      setErrorMessage(null);
      currentVideoIdRef.current = youtubeId;
      if (playerRef.current && isReady) {
        playerRef.current.loadVideoById(youtubeId);
      } else {
        wantAutoPlayRef.current = true;
      }
    },
    [isReady],
  );

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    containerRef,
    isReady,
    isPlaying,
    errorMessage,
    togglePlay,
    playTrackNow,
    clearError,
  };
}
