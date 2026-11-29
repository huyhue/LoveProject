import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTimeOfDay } from '../hooks/useTimeOfDay';
import { useYouTubePlayer, UseYouTubePlayerResult } from '../hooks/useYouTubePlayer';
import { hashPasscode } from '../services/cryptoService';
import { ensureTodayRecord } from '../services/rolloverService';
import { createSeedState } from '../services/seedData';
import { getStorageUsage, loadAppState, saveAppState, StorageUsageInfo } from '../services/storageService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  changePasscodeOnSupabase,
  deleteChecklistItemDb,
  deleteCustomMilestoneDb,
  deleteDailyNoteDb,
  deleteLoveJarSlipDb,
  deleteMemoryDb,
  fetchLoveSpaceFromSupabase,
  importBackupToSupabaseDb,
  insertAdHocChecklistItemDb,
  insertCustomMilestoneDb,
  insertDailyNoteDb,
  insertLoveJarSlipDb,
  insertMemoryDb,
  subscribeToSpaceChanges,
  syncCareTemplatesDb,
  togglePinDailyNoteDb,
  updateChecklistCompletedByDb,
  updateCoupleSpaceDb,
} from '../services/supabaseRepository';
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

export type SyncStatus = 'syncing' | 'synced' | 'offline';

interface LoveAppContextValue {
  state: LoveAppState;
  spaceId: string | null;
  syncStatus: SyncStatus;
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

  // Music
  activeTrack: YouTubeTrack | undefined;
  youtubePlayer: UseYouTubePlayerResult;
  selectTrack: (trackId: string, autoPlay?: boolean) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  addAndPlayYouTubeTrack: (title: string, youtubeId: string, url: string, saveToList: boolean) => void;
  removeCustomTrack: (trackId: string) => void;
  setYoutubeVolume: (vol: number) => void;
  toggleLoop: () => void;

  // Theme Customizer
  effectiveTheme: ThemeConfig;
  selectTheme: (themeId: ThemeId) => void;
  setCustomBackground: (imageBase64: string) => void;
  updateThemeVisuals: (
    patch: Partial<Pick<ThemeConfig, 'dimmerOpacity' | 'blurAmount' | 'enableParticles' | 'particleEffect'>>,
  ) => void;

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
  const { isUnlocked, activePersona, passcodeHash, updateSessionPasscodeHash } = useAuthGate();
  const { now, todayKey } = useTimeOfDay();
  const [state, setState] = useState<LoveAppState>(() => loadAppState(new Date()));
  const [spaceId, setSpaceId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('syncing');
  const [previewTheme, setPreviewTheme] = useState<ThemeConfig | null>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info') => {
    setToast({ id: Date.now(), type, text });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshFromSupabase = useCallback(async (currentDayKey: string) => {
    if (!isSupabaseConfigured()) {
      setSyncStatus('offline');
      return;
    }
    try {
      const { spaceId: remoteSpaceId, appState } = await fetchLoveSpaceFromSupabase(currentDayKey);
      setSpaceId(remoteSpaceId);
      setState(appState);
      saveAppState(appState);
      setSyncStatus('synced');
    } catch {
      setSyncStatus('offline');
    }
  }, []);

  // Initial load from Supabase & Realtime subscription
  useEffect(() => {
    let active = true;
    refreshFromSupabase(todayKey);

    return () => {
      active = false;
      void active;
    };
  }, [refreshFromSupabase, todayKey]);

  useEffect(() => {
    if (!spaceId) return;
    return subscribeToSpaceChanges(spaceId, () => {
      refreshFromSupabase(todayKey);
    });
  }, [spaceId, refreshFromSupabase, todayKey]);

  // Local midnight rollover fallback
  useEffect(() => {
    setState((prev) => {
      const { state: rolled, didRollover } = ensureTodayRecord(prev, now);
      if (didRollover) {
        saveAppState(rolled);
      }
      return didRollover ? rolled : prev;
    });
  }, [todayKey, now]);

  useEffect(() => {
    if (isUnlocked) {
      setPreviewTheme(null);
    }
  }, [isUnlocked]);

  const persistLocalUpdate = useCallback(
    (updater: (prev: LoveAppState) => LoveAppState, successMessage?: string): LoveAppState | null => {
      let updated: LoveAppState | null = null;
      let saveFailed = false;

      setState((prev) => {
        const next = updater(prev);
        updated = next;
        const result = saveAppState(next);
        if (!result.ok && result.error === 'QUOTA_EXCEEDED') {
          saveFailed = true;
        }
        return next;
      });

      if (saveFailed) {
        showToast(
          'Bộ nhớ đệm cục bộ sắp đầy, dữ liệu vẫn đang được đồng bộ lên Supabase.',
          'info',
        );
      } else if (successMessage) {
        showToast(successMessage, 'success');
      }
      return updated;
    },
    [showToast],
  );

  const runRemoteMutation = useCallback(
    (task: (sid: string, hash: string) => Promise<void>) => {
      if (!spaceId || !passcodeHash) return;
      setSyncStatus('syncing');
      task(spaceId, passcodeHash)
        .then(() => setSyncStatus('synced'))
        .catch((err) => {
          setSyncStatus('offline');
          showToast(
            `Không đồng bộ được lên Supabase: ${err instanceof Error ? err.message : 'Lỗi kết nối'}`,
            'error',
          );
        });
    },
    [spaceId, passcodeHash, showToast],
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

      const newNote = {
        id: `note-${Date.now()}`,
        author: activePersona,
        content: trimmed,
        mood,
        pinnedToCenter: pinned,
        createdAt: new Date().toISOString(),
      };

      persistLocalUpdate((prev) => {
        const ensured = ensureTodayRecord(prev, new Date()).state;
        const record = ensured.dailyLogs[todayKey];
        const existingNotes = pinned
          ? record.notes.map((n) => ({ ...n, pinnedToCenter: false }))
          : record.notes;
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

      runRemoteMutation((sid, hash) => insertDailyNoteDb(sid, hash, todayKey, newNote, pinned));
    },
    [activePersona, persistLocalUpdate, runRemoteMutation, todayKey],
  );

  const pinDailyNote = useCallback(
    (dateKey: string, noteId: string) => {
      const current = stateRef.current.dailyLogs[dateKey]?.notes.find((n) => n.id === noteId);
      const nextPinned = !(current?.pinnedToCenter ?? false);

      persistLocalUpdate((prev) => {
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
                pinnedToCenter: n.id === noteId ? nextPinned : false,
              })),
            },
          },
        };
      });

      runRemoteMutation((sid, hash) => togglePinDailyNoteDb(sid, hash, dateKey, noteId, nextPinned));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const deleteDailyNote = useCallback(
    (dateKey: string, noteId: string) => {
      persistLocalUpdate((prev) => {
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

      runRemoteMutation((sid, hash) => deleteDailyNoteDb(sid, hash, noteId));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const toggleChecklistItem = useCallback(
    (dateKey: string, itemId: string) => {
      const target = stateRef.current.dailyLogs[dateKey]?.checklist.find((i) => i.id === itemId);
      if (!target) return;
      const already = target.completedBy.includes(activePersona);
      const nextCompletedBy = already
        ? target.completedBy.filter((p) => p !== activePersona)
        : [...target.completedBy, activePersona];

      persistLocalUpdate((prev) => {
        const record = prev.dailyLogs[dateKey];
        if (!record) return prev;
        return {
          ...prev,
          dailyLogs: {
            ...prev.dailyLogs,
            [dateKey]: {
              ...record,
              checklist: record.checklist.map((item) =>
                item.id === itemId ? { ...item, completedBy: nextCompletedBy } : item,
              ),
            },
          },
        };
      });

      runRemoteMutation((sid, hash) =>
        updateChecklistCompletedByDb(sid, hash, itemId, nextCompletedBy),
      );
    },
    [activePersona, persistLocalUpdate, runRemoteMutation],
  );

  const addAdHocTask = useCallback(
    (label: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const item = {
        id: `adhoc-${Date.now()}`,
        label: trimmed,
        completedBy: [] as PersonaId[],
        isAdHoc: true,
        createdBy: activePersona,
      };

      persistLocalUpdate((prev) => {
        const ensured = ensureTodayRecord(prev, new Date()).state;
        const record = ensured.dailyLogs[todayKey];
        return {
          ...ensured,
          dailyLogs: {
            ...ensured.dailyLogs,
            [todayKey]: {
              ...record,
              checklist: [...record.checklist, item],
            },
          },
        };
      }, 'Đã thêm nhắc nhở cho hôm nay.');

      runRemoteMutation((sid, hash) => insertAdHocChecklistItemDb(sid, hash, todayKey, item));
    },
    [activePersona, persistLocalUpdate, runRemoteMutation, todayKey],
  );

  const deleteAdHocTask = useCallback(
    (dateKey: string, itemId: string) => {
      persistLocalUpdate((prev) => {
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

      runRemoteMutation((sid, hash) => deleteChecklistItemDb(sid, hash, itemId));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const updateCareTemplates = useCallback(
    (templates: CareTemplateItem[]) => {
      const currentToday = stateRef.current.dailyLogs[todayKey];
      const adHocItems = currentToday ? currentToday.checklist.filter((i) => i.isAdHoc) : [];
      const existingByTpl = new Map(
        (currentToday?.checklist ?? []).filter((i) => i.templateId).map((i) => [i.templateId!, i]),
      );
      const compactDate = todayKey.replace(/-/g, '');
      const syncedTemplates = templates
        .filter((t) => t.enabled)
        .map((t) => {
          const old = existingByTpl.get(t.id);
          return old
            ? { ...old, label: t.label }
            : {
                id: `chk-${compactDate}-${t.id}`,
                templateId: t.id,
                label: t.label,
                completedBy: [] as PersonaId[],
                isAdHoc: false,
              };
        });
      const nextChecklist = [...syncedTemplates, ...adHocItems];

      persistLocalUpdate((prev) => {
        if (!currentToday) return { ...prev, careTemplates: templates };
        return {
          ...prev,
          careTemplates: templates,
          dailyLogs: {
            ...prev.dailyLogs,
            [todayKey]: {
              ...currentToday,
              checklist: nextChecklist,
            },
          },
        };
      }, 'Đã cập nhật mẫu Care Checklist hằng ngày.');

      runRemoteMutation((sid, hash) =>
        syncCareTemplatesDb(sid, hash, todayKey, templates, nextChecklist),
      );
    },
    [persistLocalUpdate, runRemoteMutation, todayKey],
  );

  // Memories & Love Jar
  const addMemory = useCallback(
    (payload: { title: string; date: string; story: string; tag: MemoryTag; imageBase64?: string }) => {
      const memory = {
        id: `mem-${Date.now()}`,
        title: payload.title.trim(),
        date: payload.date,
        story: payload.story.trim(),
        tag: payload.tag,
        author: activePersona,
        imageBase64: payload.imageBase64,
        createdAt: new Date().toISOString(),
      };

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memories: [memory, ...prev.memories],
        }),
        'Đã lưu kỷ niệm mới!',
      );

      runRemoteMutation((sid, hash) => insertMemoryDb(sid, hash, memory));
    },
    [activePersona, persistLocalUpdate, runRemoteMutation],
  );

  const deleteMemory = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memories: prev.memories.filter((m) => m.id !== id),
        }),
        'Đã xóa kỷ niệm.',
      );

      runRemoteMutation((sid, hash) => deleteMemoryDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const addLoveJarSlip = useCallback(
    (category: LoveJarCategory, content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      const slip = {
        id: `jar-${Date.now()}`,
        category,
        content: trimmed,
        author: activePersona,
        createdAt: new Date().toISOString(),
      };

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          loveJar: [slip, ...prev.loveJar],
        }),
        'Đã thả thêm một mảnh giấy vào Chiếc Lọ!',
      );

      runRemoteMutation((sid, hash) => insertLoveJarSlipDb(sid, hash, slip));
    },
    [activePersona, persistLocalUpdate, runRemoteMutation],
  );

  const deleteLoveJarSlip = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          loveJar: prev.loveJar.filter((s) => s.id !== id),
        }),
        'Đã lấy mảnh giấy ra khỏi lọ.',
      );

      runRemoteMutation((sid, hash) => deleteLoveJarSlipDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  // Music & Offline Ambient Audio
  const activeTrack = useMemo(
    () =>
      state.music.customTracks.find((t) => t.id === state.music.activeTrackId) ??
      state.music.customTracks[0],
    [state.music.activeTrackId, state.music.customTracks],
  );

  const syncMusicToCloudIfUnlocked = useCallback(
    (nextMusic: LoveAppState['music']) => {
      if (isUnlocked) {
        runRemoteMutation((sid, hash) => updateCoupleSpaceDb(sid, hash, { music_config: nextMusic }));
      }
    },
    [isUnlocked, runRemoteMutation],
  );

  const nextTrack = useCallback(() => {
    const tracks = stateRef.current.music.customTracks;
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === stateRef.current.music.activeTrackId);
    const next = tracks[(idx + 1) % tracks.length];
    const nextMusic = { ...stateRef.current.music, activeTrackId: next.id };
    persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
    syncMusicToCloudIfUnlocked(nextMusic);
  }, [persistLocalUpdate, syncMusicToCloudIfUnlocked]);

  const prevTrack = useCallback(() => {
    const tracks = stateRef.current.music.customTracks;
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === stateRef.current.music.activeTrackId);
    const prevIdx = idx <= 0 ? tracks.length - 1 : idx - 1;
    const nextMusic = { ...stateRef.current.music, activeTrackId: tracks[prevIdx].id };
    persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
    syncMusicToCloudIfUnlocked(nextMusic);
  }, [persistLocalUpdate, syncMusicToCloudIfUnlocked]);

  const youtubePlayer = useYouTubePlayer({
    activeTrack,
    volume: state.music.youtubeVolume,
    isLooping: state.music.isLooping,
    onNextTrack: nextTrack,
  });

  const selectTrack = useCallback(
    (trackId: string, autoPlay = true) => {
      const target = stateRef.current.music.customTracks.find((t) => t.id === trackId);
      if (!target) return;
      const nextMusic = { ...stateRef.current.music, activeTrackId: trackId };
      persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
      syncMusicToCloudIfUnlocked(nextMusic);
      if (autoPlay) {
        youtubePlayer.playTrackNow(target.youtubeId);
      }
    },
    [persistLocalUpdate, syncMusicToCloudIfUnlocked, youtubePlayer],
  );

  const addAndPlayYouTubeTrack = useCallback(
    (title: string, youtubeId: string, url: string, saveToList: boolean) => {
      const prevMusic = stateRef.current.music;
      const existing = prevMusic.customTracks.find((t) => t.youtubeId === youtubeId);
      let nextMusic: LoveAppState['music'];

      if (existing) {
        nextMusic = { ...prevMusic, activeTrackId: existing.id };
      } else {
        const newTrack: YouTubeTrack = {
          id: `track-${Date.now()}`,
          title: title.trim() || `Nhạc YouTube (${youtubeId})`,
          youtubeId,
          url,
          isPreset: false,
        };
        const filtered = saveToList
          ? prevMusic.customTracks
          : prevMusic.customTracks.filter((t) => t.isPreset || t.id === prevMusic.activeTrackId);
        nextMusic = {
          ...prevMusic,
          activeTrackId: newTrack.id,
          customTracks: [...filtered, newTrack],
        };
      }

      persistLocalUpdate(
        (prev) => ({ ...prev, music: nextMusic }),
        saveToList ? 'Đã thêm bài hát vào danh sách yêu thích!' : undefined,
      );
      if (saveToList) {
        syncMusicToCloudIfUnlocked(nextMusic);
      }

      youtubePlayer.playTrackNow(youtubeId);
    },
    [persistLocalUpdate, syncMusicToCloudIfUnlocked, youtubePlayer],
  );

  const removeCustomTrack = useCallback(
    (trackId: string) => {
      const prevMusic = stateRef.current.music;
      const remaining = prevMusic.customTracks.filter((t) => t.id !== trackId);
      const nextActive =
        prevMusic.activeTrackId === trackId ? remaining[0]?.id ?? '' : prevMusic.activeTrackId;
      const nextMusic = { ...prevMusic, activeTrackId: nextActive, customTracks: remaining };

      persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
      syncMusicToCloudIfUnlocked(nextMusic);
    },
    [persistLocalUpdate, syncMusicToCloudIfUnlocked],
  );

  const setYoutubeVolume = useCallback((vol: number) => {
    setState((prev) => {
      const next = {
        ...prev,
        music: { ...prev.music, youtubeVolume: Math.max(0, Math.min(100, vol)) },
      };
      saveAppState(next);
      return next;
    });
  }, []);

  const toggleLoop = useCallback(() => {
    const nextMusic = { ...stateRef.current.music, isLooping: !stateRef.current.music.isLooping };
    persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
    syncMusicToCloudIfUnlocked(nextMusic);
  }, [persistLocalUpdate, syncMusicToCloudIfUnlocked]);

  // Theme Customizer
  const effectiveTheme = previewTheme ?? state.theme;

  const selectTheme = useCallback(
    (themeId: ThemeId) => {
      if (isUnlocked) {
        const nextTheme = { ...stateRef.current.theme, activeTheme: themeId };
        persistLocalUpdate((prev) => ({ ...prev, theme: nextTheme }));
        runRemoteMutation((sid, hash) => updateCoupleSpaceDb(sid, hash, { theme_config: nextTheme }));
      } else {
        setPreviewTheme((prev) => ({
          ...(prev ?? stateRef.current.theme),
          activeTheme: themeId,
        }));
        showToast('Đang xem thử chủ đề (mở khóa để lưu làm mặc định).', 'info');
      }
    },
    [isUnlocked, persistLocalUpdate, runRemoteMutation, showToast],
  );

  const setCustomBackground = useCallback(
    (imageBase64: string) => {
      const nextTheme: ThemeConfig = {
        ...stateRef.current.theme,
        activeTheme: 'custom',
        customBackgroundBase64: imageBase64,
      };
      persistLocalUpdate((prev) => ({ ...prev, theme: nextTheme }), 'Đã cập nhật ảnh nền kỷ niệm!');
      runRemoteMutation((sid, hash) => updateCoupleSpaceDb(sid, hash, { theme_config: nextTheme }));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const updateThemeVisuals = useCallback(
    (patch: Partial<Pick<ThemeConfig, 'dimmerOpacity' | 'blurAmount' | 'enableParticles' | 'particleEffect'>>) => {
      if (isUnlocked) {
        const nextTheme = { ...stateRef.current.theme, ...patch };
        persistLocalUpdate((prev) => ({ ...prev, theme: nextTheme }));
        runRemoteMutation((sid, hash) => updateCoupleSpaceDb(sid, hash, { theme_config: nextTheme }));
      } else {
        setPreviewTheme((prev) => ({ ...(prev ?? stateRef.current.theme), ...patch }));
      }
    },
    [isUnlocked, persistLocalUpdate, runRemoteMutation],
  );

  // Settings & Backup
  const updateProfile = useCallback(
    (patch: { partnerAName: string; partnerBName: string; startDate: string }) => {
      const partnerAName = patch.partnerAName.trim() || 'Gia Huy';
      const partnerBName = patch.partnerBName.trim() || 'Thanh Yên';

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            partnerAName,
            partnerBName,
            startDate: patch.startDate,
          },
        }),
        'Đã lưu thông tin cặp đôi!',
      );

      runRemoteMutation((sid, hash) =>
        updateCoupleSpaceDb(sid, hash, {
          partner_a_name: partnerAName,
          partner_b_name: partnerBName,
          start_date: patch.startDate,
        }),
      );
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const addCustomMilestone = useCallback(
    (milestone: Omit<CustomMilestone, 'id'>) => {
      const item: CustomMilestone = { ...milestone, id: `ms-${Date.now()}` };
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          customMilestones: [...prev.customMilestones, item],
        }),
        'Đã thêm mốc kỷ niệm mới!',
      );
      runRemoteMutation((sid, hash) => insertCustomMilestoneDb(sid, hash, item));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const deleteCustomMilestone = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          customMilestones: prev.customMilestones.filter((m) => m.id !== id),
        }),
        'Đã xóa mốc kỷ niệm.',
      );
      runRemoteMutation((sid, hash) => deleteCustomMilestoneDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const changePasscode = useCallback(
    async (newPasscode: string) => {
      const nextHash = await hashPasscode(newPasscode);

      if (spaceId && passcodeHash) {
        const ok = await changePasscodeOnSupabase(spaceId, passcodeHash, nextHash);
        if (!ok) {
          showToast('Không thể đổi mã bí mật (phiên xác thực không khớp).', 'error');
          return;
        }
        updateSessionPasscodeHash(nextHash);
      } else {
        updateSessionPasscodeHash(nextHash);
      }

      persistLocalUpdate(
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
    [spaceId, passcodeHash, updateSessionPasscodeHash, persistLocalUpdate, showToast],
  );

  const importBackupState = useCallback(
    (nextState: LoveAppState) => {
      const rolled = ensureTodayRecord(nextState, new Date()).state;
      saveAppState(rolled);
      setState(rolled);
      showToast('Đã khôi phục dữ liệu từ bản sao lưu!', 'success');

      runRemoteMutation((sid, hash) => importBackupToSupabaseDb(sid, hash, rolled));
    },
    [runRemoteMutation, showToast],
  );

  const resetToDemoState = useCallback(() => {
    const fresh = createSeedState(new Date());
    saveAppState(fresh);
    setState(fresh);
    showToast('Đã khôi phục dữ liệu mẫu ban đầu.', 'info');

    runRemoteMutation((sid, hash) => importBackupToSupabaseDb(sid, hash, fresh));
  }, [runRemoteMutation, showToast]);

  const storageUsage = useMemo(() => getStorageUsage(state), [state]);

  return (
    <LoveAppContext.Provider
      value={{
        state,
        spaceId,
        syncStatus,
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
        updateProfile,
        addCustomMilestone,
        deleteCustomMilestone,
        changePasscode,
        importBackupState,
        resetToDemoState,
      }}
    >
      {children}
      <div
        className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-1 w-1 overflow-hidden opacity-0"
        aria-hidden="true"
      >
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
