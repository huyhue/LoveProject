import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAmbientAudio } from '../hooks/useAmbientAudio';
import { useTimeOfDay } from '../hooks/useTimeOfDay';
import { useYouTubePlayer, UseYouTubePlayerResult } from '../hooks/useYouTubePlayer';
import { hashPasscode } from '../services/cryptoService';
import { ensureTodayRecord } from '../services/rolloverService';
import { createSeedState } from '../services/seedData';
import { getStorageUsage, loadAppState, saveAppState, StorageUsageInfo } from '../services/storageService';
import {
  ActivePanel,
  CareTemplateItem,
  CustomMilestone,
  LoveAppState,
  LoveJarCategory,
  MemoryTag,
  MoodTag,
  PersonaId,
  ThemeConfig,
  ThemeId,
  YouTubeTrack,
} from '../types/app';
import { useAuthGate } from './AuthGateContext';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface LoveAppContextValue {
  state: LoveAppState;
  now: Date;
  todayKey: string;
  activePanel: ActivePanel;
  setActivePanel: (panel: ActivePanel) => void;
  storageUsage: StorageUsageInfo;
  toast: ToastMessage | null;
  showToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: () => void;
  getPartnerName: (id: PersonaId) => string;

  // Daily Care
  addDailyNote: (content: string, mood: MoodTag, pinned: boolean) => void;
  pinDailyNote: (dateKey: string, noteId: string) => void;
  deleteDailyNote: (dateKey: string, noteId: string) => void;
  toggleChecklistItem: (dateKey: string, itemId: string) => void;
  addAdHocTask: (label: string) => void;
  deleteAdHocTask: (dateKey: string, itemId: string) => void;
  updateCareTemplates: (templates: CareTemplateItem[]) => void;

  // Memories & Love Jar
  addMemory: (payload: {
    title: string;
    date: string;
    story: string;
    tag: MemoryTag;
    imageBase64?: string;
  }) => void;
  deleteMemory: (id: string) => void;
  addLoveJarSlip: (category: LoveJarCategory, content: string) => void;
  deleteLoveJarSlip: (id: string) => void;

  // Music & Ambient
  activeTrack: YouTubeTrack | undefined;
  youtubePlayer: UseYouTubePlayerResult;
  isAmbientPlaying: boolean;
  selectTrack: (trackId: string, autoPlay?: boolean) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  addAndPlayYouTubeTrack: (title: string, youtubeId: string, url: string, saveToList: boolean) => void;
  removeCustomTrack: (trackId: string) => void;
  setYoutubeVolume: (vol: number) => void;
  toggleLoop: () => void;
  setAmbientVolume: (channel: 'rain' | 'ocean' | 'fireplace', vol: number) => void;

  // Theme Customizer (Read-only preview allowed; persist when unlocked)
  effectiveTheme: ThemeConfig;
  selectTheme: (themeId: ThemeId) => void;
  setCustomBackground: (imageBase64: string) => void;
  updateThemeVisuals: (patch: Partial<Pick<ThemeConfig, 'dimmerOpacity' | 'blurAmount' | 'enableParticles'>>) => void;

  // Settings & Backup
  updateProfile: (patch: { partnerAName: string; partnerBName: string; startDate: string }) => void;
  addCustomMilestone: (milestone: Omit<CustomMilestone, 'id'>) => void;
  deleteCustomMilestone: (id: string) => void;
  changePasscode: (newPasscode: string) => Promise<void>;
  importBackupState: (nextState: LoveAppState) => void;
  resetToDemoState: () => void;
}

const LoveAppContext = createContext<LoveAppContextValue | null>(null);

export interface LoveAppProviderProps {
  readonly children: React.ReactNode;
}

export function LoveAppProvider({ children }: LoveAppProviderProps) {
  const { isUnlocked, activePersona } = useAuthGate();
  const { now, todayKey } = useTimeOfDay();
  const [state, setState] = useState<LoveAppState>(() => loadAppState(new Date()));
  const [previewTheme, setPreviewTheme] = useState<ThemeConfig | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Auto rollover when midnight passes while app is open
  useEffect(() => {
    setState((prev) => {
      const { state: rolled, didRollover } = ensureTodayRecord(prev, now);
      if (didRollover) {
        saveAppState(rolled);
      }
      return didRollover ? rolled : prev;
    });
  }, [todayKey, now]);

  // Clear temporary preview theme when unlocking
  useEffect(() => {
    if (isUnlocked) {
      setPreviewTheme(null);
    }
  }, [isUnlocked]);

  const persistUpdate = useCallback(
    (updater: (prev: LoveAppState) => LoveAppState, successMessage?: string): boolean => {
      let nextStateRef: LoveAppState | null = null;
      let saveFailed = false;

      setState((prev) => {
        const next = updater(prev);
        const result = saveAppState(next);
        if (!result.ok) {
          saveFailed = true;
          return prev;
        }
        nextStateRef = next;
        return next;
      });

      if (saveFailed) {
        showToast(
          'Bộ nhớ trình duyệt đã đầy (~5MB). Hãy xuất bản sao lưu JSON hoặc xóa bớt ảnh cũ trong Kỷ niệm.',
          'error',
        );
        return false;
      }

      if (nextStateRef && successMessage) {
        showToast(successMessage, 'success');
      }
      return true;
    },
    [showToast],
  );

  const getPartnerName = useCallback(
    (id: PersonaId) => (id === 'gia_huy' ? state.profile.partnerAName : state.profile.partnerBName),
    [state.profile.partnerAName, state.profile.partnerBName],
  );

  // Daily Care Actions
  const addDailyNote = useCallback(
    (content: string, mood: MoodTag, pinned: boolean) => {
      const trimmed = content.trim();
      if (!trimmed) return;

      persistUpdate((prev) => {
        const ensured = ensureTodayRecord(prev, new Date()).state;
        const record = ensured.dailyLogs[todayKey];
        const existingNotes = pinned
          ? record.notes.map((n) => ({ ...n, pinnedToCenter: false }))
          : record.notes;

        const newNote = {
          id: `note-${Date.now()}`,
          author: activePersona,
          content: trimmed,
          mood,
          pinnedToCenter: pinned,
          createdAt: new Date().toISOString(),
        };

        return {
          ...ensured,
          dailyLogs: {
            ...ensured.dailyLogs,
            [todayKey]: {
              ...record,
              notes: [newNote, ...existingNotes],
            },
          },
        };
      }, 'Đã gửi lời nhắn yêu thương!');
    },
    [activePersona, persistUpdate, todayKey],
  );

  const pinDailyNote = useCallback(
    (dateKey: string, noteId: string) => {
      persistUpdate((prev) => {
        const record = prev.dailyLogs[dateKey];
        if (!record) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...record,
              notes: record.notes.map((n) => ({
                ...n,
                pinnedToCenter: n.id === noteId ? !n.pinnedToCenter : false,
              })),
            },
          },
        };
      });
    },
    [persistUpdate],
  );

  const deleteDailyNote = useCallback(
    (dateKey: string, noteId: string) => {
      persistUpdate((prev) => {
        const record = prev.dailyLogs[dateKey];
        if (!record) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...record,
              notes: record.notes.filter((n) => n.id !== noteId),
            },
          },
        };
      }, 'Đã xóa lời nhắn.');
    },
    [persistUpdate],
  );

  const toggleChecklistItem = useCallback(
    (dateKey: string, itemId: string) => {
      persistUpdate((prev) => {
        const record = prev.dailyLogs[dateKey];
        if (!record) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...record,
              checklist: record.checklist.map((item) => {
                if (item.id !== itemId) return item;
                const already = item.completedBy.includes(activePersona);
                return {
                  ...item,
                  completedBy: already
                    ? item.completedBy.filter((p) => p !== activePersona)
                    : [...item.completedBy, activePersona],
                };
              }),
            },
          },
        };
      });
    },
    [activePersona, persistUpdate],
  );

  const addAdHocTask = useCallback(
    (label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      persistUpdate((prev) => {
        const ensured = ensureTodayRecord(prev, new Date()).state;
        const record = ensured.dailyLogs[todayKey];
        return {
          ...ensured,
          dailyLogs: {
            ...ensured.dailyLogs,
            [todayKey]: {
              ...record,
              checklist: [
                ...record.checklist,
                {
                  id: `adhoc-${Date.now()}`,
                  label: trimmed,
                  completedBy: [],
                  isAdHoc: true,
                  createdBy: activePersona,
                },
              ],
            },
          },
        };
      }, 'Đã thêm nhắc nhở cho hôm nay.');
    },
    [activePersona, persistUpdate, todayKey],
  );

  const deleteAdHocTask = useCallback(
    (dateKey: string, itemId: string) => {
      persistUpdate((prev) => {
        const record = prev.dailyLogs[dateKey];
        if (!record) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...record,
              checklist: record.checklist.filter((item) => item.id !== itemId),
            },
          },
        };
      });
    },
    [persistUpdate],
  );

  const updateCareTemplates = useCallback(
    (templates: CareTemplateItem[]) => {
      persistUpdate((prev) => {
        const currentToday = prev.dailyLogs[todayKey];
        let nextLogs = prev.dailyLogs;
        if (currentToday) {
          const adHocItems = currentToday.checklist.filter((i) => i.isAdHoc);
          const existingByTpl = new Map(
            currentToday.checklist.filter((i) => i.templateId).map((i) => [i.templateId!, i]),
          );
          const syncedTemplates = templates
            .filter((t) => t.enabled)
            .map((t) => {
              const old = existingByTpl.get(t.id);
              return old
                ? { ...old, label: t.label }
                : {
                    id: `chk-${t.id}`,
                    templateId: t.id,
                    label: t.label,
                    completedBy: [],
                    isAdHoc: false,
                  };
            });
          nextLogs = {
            ...prev.dailyLogs,
            [todayKey]: {
              ...currentToday,
              checklist: [...syncedTemplates, ...adHocItems],
            },
          };
        }
        return {
          ...prev,
          careTemplates: templates,
          dailyLogs: nextLogs,
        };
      }, 'Đã cập nhật mẫu Care Checklist hằng ngày.');
    },
    [persistUpdate, todayKey],
  );

  // Memories & Love Jar
  const addMemory = useCallback(
    (payload: { title: string; date: string; story: string; tag: MemoryTag; imageBase64?: string }) => {
      persistUpdate((prev) => ({
        ...prev,
        memories: [
          {
            id: `mem-${Date.now()}`,
            title: payload.title.trim(),
            date: payload.date,
            story: payload.story.trim(),
            tag: payload.tag,
            author: activePersona,
            imageBase64: payload.imageBase64,
            createdAt: new Date().toISOString(),
          },
          ...prev.memories,
        ],
      }), 'Đã lưu kỷ niệm mới!');
    },
    [activePersona, persistUpdate],
  );

  const deleteMemory = useCallback(
    (id: string) => {
      persistUpdate((prev) => ({
        ...prev,
        memories: prev.memories.filter((m) => m.id !== id),
      }), 'Đã xóa kỷ niệm.');
    },
    [persistUpdate],
  );

  const addLoveJarSlip = useCallback(
    (category: LoveJarCategory, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      persistUpdate((prev) => ({
        ...prev,
        loveJar: [
          {
            id: `jar-${Date.now()}`,
            category,
            content: trimmed,
            author: activePersona,
            createdAt: new Date().toISOString(),
          },
          ...prev.loveJar,
        ],
      }), 'Đã thả thêm một mảnh giấy vào Chiếc Lọ!');
    },
    [activePersona, persistUpdate],
  );

  const deleteLoveJarSlip = useCallback(
    (id: string) => {
      persistUpdate((prev) => ({
        ...prev,
        loveJar: prev.loveJar.filter((s) => s.id !== id),
      }), 'Đã lấy mảnh giấy ra khỏi lọ.');
    },
    [persistUpdate],
  );

  // Music & Offline Ambient Audio
  const activeTrack = useMemo(
    () =>
      state.music.customTracks.find((t) => t.id === state.music.activeTrackId) ??
      state.music.customTracks[0],
    [state.music.activeTrackId, state.music.customTracks],
  );

  const nextTrack = useCallback(() => {
    const tracks = state.music.customTracks;
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === state.music.activeTrackId);
    const next = tracks[(idx + 1) % tracks.length];
    persistUpdate((prev) => ({
      ...prev,
      music: { ...prev.music, activeTrackId: next.id },
    }));
  }, [state.music.customTracks, state.music.activeTrackId, persistUpdate]);

  const prevTrack = useCallback(() => {
    const tracks = state.music.customTracks;
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === state.music.activeTrackId);
    const prevIdx = idx <= 0 ? tracks.length - 1 : idx - 1;
    persistUpdate((prev) => ({
      ...prev,
      music: { ...prev.music, activeTrackId: tracks[prevIdx].id },
    }));
  }, [state.music.customTracks, state.music.activeTrackId, persistUpdate]);

  const youtubePlayer = useYouTubePlayer({
    activeTrack,
    volume: state.music.youtubeVolume,
    isLooping: state.music.isLooping,
    onNextTrack: nextTrack,
  });

  const { isAnyPlaying: isAmbientPlaying } = useAmbientAudio(state.music.ambientVolumes);

  const selectTrack = useCallback(
    (trackId: string, autoPlay = true) => {
      const target = state.music.customTracks.find((t) => t.id === trackId);
      if (!target) return;
      persistUpdate((prev) => ({
        ...prev,
        music: { ...prev.music, activeTrackId: trackId },
      }));
      if (autoPlay) {
        youtubePlayer.playTrackNow(target.youtubeId);
      }
    },
    [state.music.customTracks, persistUpdate, youtubePlayer],
  );

  const addAndPlayYouTubeTrack = useCallback(
    (title: string, youtubeId: string, url: string, saveToList: boolean) => {
      const newTrack: YouTubeTrack = {
        id: `track-${Date.now()}`,
        title: title.trim() || `Nhạc YouTube (${youtubeId})`,
        youtubeId,
        url,
        isPreset: false,
      };

      persistUpdate((prev) => {
        const existing = prev.music.customTracks.find((t) => t.youtubeId === youtubeId);
        if (existing) {
          return {
            ...prev,
            music: { ...prev.music, activeTrackId: existing.id },
          };
        }
        const filtered = saveToList
          ? prev.music.customTracks
          : prev.music.customTracks.filter((t) => t.isPreset || t.id === prev.music.activeTrackId);
        return {
          ...prev,
          music: {
            ...prev.music,
            activeTrackId: newTrack.id,
            customTracks: [...filtered, newTrack],
          },
        };
      }, saveToList ? 'Đã thêm bài hát vào danh sách yêu thích!' : undefined);

      youtubePlayer.playTrackNow(youtubeId);
    },
    [persistUpdate, youtubePlayer],
  );

  const removeCustomTrack = useCallback(
    (trackId: string) => {
      persistUpdate((prev) => {
        const remaining = prev.music.customTracks.filter((t) => t.id !== trackId);
        const nextActive =
          prev.music.activeTrackId === trackId ? remaining[0]?.id ?? '' : prev.music.activeTrackId;
        return {
          ...prev,
          music: { ...prev.music, activeTrackId: nextActive, customTracks: remaining },
        };
      });
    },
    [persistUpdate],
  );

  const setYoutubeVolume = useCallback(
    (vol: number) => {
      setState((prev) => {
        const next = {
          ...prev,
          music: { ...prev.music, youtubeVolume: Math.max(0, Math.min(100, vol)) },
        };
        saveAppState(next);
        return next;
      });
    },
    [],
  );

  const toggleLoop = useCallback(() => {
    persistUpdate((prev) => ({
      ...prev,
      music: { ...prev.music, isLooping: !prev.music.isLooping },
    }));
  }, [persistUpdate]);

  const setAmbientVolume = useCallback((channel: 'rain' | 'ocean' | 'fireplace', vol: number) => {
    setState((prev) => {
      const next = {
        ...prev,
        music: {
          ...prev.music,
          ambientVolumes: {
            ...prev.music.ambientVolumes,
            [channel]: Math.max(0, Math.min(100, vol)),
          },
        },
      };
      saveAppState(next);
      return next;
    });
  }, []);

  // Theme Customizer
  const effectiveTheme = previewTheme ?? state.theme;

  const selectTheme = useCallback(
    (themeId: ThemeId) => {
      if (isUnlocked) {
        persistUpdate((prev) => ({
          ...prev,
          theme: { ...prev.theme, activeTheme: themeId },
        }));
      } else {
        setPreviewTheme((prev) => ({
          ...(prev ?? state.theme),
          activeTheme: themeId,
        }));
        showToast('Đang xem thử chủ đề (mở khóa để lưu làm mặc định).', 'info');
      }
    },
    [isUnlocked, persistUpdate, showToast, state.theme],
  );

  const setCustomBackground = useCallback(
    (imageBase64: string) => {
      persistUpdate(
        (prev) => ({
          ...prev,
          theme: {
            ...prev.theme,
            activeTheme: 'custom',
            customBackgroundBase64: imageBase64,
          },
        }),
        'Đã cập nhật ảnh nền kỷ niệm!',
      );
    },
    [persistUpdate],
  );

  const updateThemeVisuals = useCallback(
    (patch: Partial<Pick<ThemeConfig, 'dimmerOpacity' | 'blurAmount' | 'enableParticles'>>) => {
      if (isUnlocked) {
        setState((prev) => {
          const next = { ...prev, theme: { ...prev.theme, ...patch } };
          saveAppState(next);
          return next;
        });
      } else {
        setPreviewTheme((prev) => ({ ...(prev ?? state.theme), ...patch }));
      }
    },
    [isUnlocked, state.theme],
  );

  // Settings & Backup
  const updateProfile = useCallback(
    (patch: { partnerAName: string; partnerBName: string; startDate: string }) => {
      persistUpdate(
        (prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            partnerAName: patch.partnerAName.trim() || 'Gia Huy',
            partnerBName: patch.partnerBName.trim() || 'Thanh Yên',
            startDate: patch.startDate,
          },
        }),
        'Đã lưu thông tin cặp đôi!',
      );
    },
    [persistUpdate],
  );

  const addCustomMilestone = useCallback(
    (milestone: Omit<CustomMilestone, 'id'>) => {
      persistUpdate(
        (prev) => ({
          ...prev,
          customMilestones: [
            ...prev.customMilestones,
            { ...milestone, id: `ms-${Date.now()}` },
          ],
        }),
        'Đã thêm mốc kỷ niệm mới!',
      );
    },
    [persistUpdate],
  );

  const deleteCustomMilestone = useCallback(
    (id: string) => {
      persistUpdate((prev) => ({
        ...prev,
        customMilestones: prev.customMilestones.filter((m) => m.id !== id),
      }), 'Đã xóa mốc kỷ niệm.');
    },
    [persistUpdate],
  );

  const changePasscode = useCallback(
    async (newPasscode: string) => {
      const nextHash = await hashPasscode(newPasscode);
      persistUpdate(
        (prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            passcodeHash: nextHash,
            isDefaultPasscode: false,
          },
        }),
        'Đã đổi mã bí mật mới thành công!',
      );
    },
    [persistUpdate],
  );

  const importBackupState = useCallback(
    (nextState: LoveAppState) => {
      const rolled = ensureTodayRecord(nextState, new Date()).state;
      const result = saveAppState(rolled);
      if (!result.ok) {
        showToast('Dữ liệu sao lưu vượt quá giới hạn bộ nhớ trình duyệt.', 'error');
        return;
      }
      setState(rolled);
      showToast('Đã khôi phục dữ liệu từ bản sao lưu!', 'success');
    },
    [showToast],
  );

  const resetToDemoState = useCallback(() => {
    const fresh = createSeedState(new Date());
    saveAppState(fresh);
    setState(fresh);
    showToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'info');
  }, [showToast]);

  const storageUsage = useMemo(() => getStorageUsage(state), [state]);

  return (
    <LoveAppContext.Provider
      value={{
        state,
        now,
        todayKey,
        activePanel,
        setActivePanel,
        storageUsage,
        toast,
        showToast,
        dismissToast,
        getPartnerName,
        addDailyNote,
        pinDailyNote,
        deleteDailyNote,
        toggleChecklistItem,
        addAdHocTask,
        deleteAdHocTask,
        updateCareTemplates,
        addMemory,
        deleteMemory,
        addLoveJarSlip,
        deleteLoveJarSlip,
        activeTrack,
        youtubePlayer,
        isAmbientPlaying,
        selectTrack,
        nextTrack,
        prevTrack,
        addAndPlayYouTubeTrack,
        removeCustomTrack,
        setYoutubeVolume,
        toggleLoop,
        setAmbientVolume,
        effectiveTheme,
        selectTheme,
        setCustomBackground,
        updateThemeVisuals,
        updateProfile,
        addCustomMilestone,
        deleteCustomMilestone,
        changePasscode,
        importBackupState,
        resetToDemoState,
      }}
    >
      {children}
      {/* Hidden YouTube IFrame host */}
      <div className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-1 w-1 overflow-hidden opacity-0" aria-hidden="true">
        <div ref={youtubePlayer.containerRef} />
      </div>
    </LoveAppContext.Provider>
  );
}

export function useLoveApp(): LoveAppContextValue {
  const ctx = useContext(LoveAppContext);
  if (!ctx) {
    throw new Error('useLoveApp must be used inside LoveAppProvider');
  }
  return ctx;
}
