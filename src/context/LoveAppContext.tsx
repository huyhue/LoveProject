import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTimeOfDay } from '../hooks/useTimeOfDay';
import { useYouTubePlayer, UseYouTubePlayerResult } from '../hooks/useYouTubePlayer';
import { uploadSingleAlbumMedia } from '../services/albumMediaService';
import { hashPasscode } from '../services/cryptoService';
import {
  buildMomentPushPayload,
  buildMusicPushPayload,
  buildPushSnippet,
  notifyPartnerDevices,
} from '../services/pushNotificationService';
import { getLocalDateKey } from '../services/dateCalculator';
import {
  buildReminderPushPayload,
  getCurrentTimeHHmm,
  isReminderDueAt,
  resolveInitialTargetDate,
  showLocalReminderNotification,
} from '../services/reminderService';
import { ensureTodayRecord } from '../services/rolloverService';
import { createSeedState } from '../services/seedData';
import { getStorageUsage, loadAppState, saveAppState, StorageUsageInfo } from '../services/storageService';
import { isSupabaseConfigured } from '../services/supabaseClient';
import {
  changePasscodeOnSupabase,
  deleteAlbumMediaDb,
  deleteAlbumStorageFilesDb,
  deleteChecklistItemDb,
  deleteCustomMilestoneDb,
  deleteDailyNoteDb,
  deleteLoveJarSlipDb,
  deleteMemoryDb,
  deleteMemoryPinDb,
  deleteReminderDb,
  deleteWheelOptionDb,
  fetchLoveSpaceFromSupabase,
  importBackupToSupabaseDb,
  insertAdHocChecklistItemDb,
  insertAlbumMediaDb,
  insertCustomMilestoneDb,
  insertDailyNoteDb,
  insertLoveJarSlipDb,
  insertMemoryDb,
  insertMemoryPinDb,
  insertReminderDb,
  insertWheelOptionDb,
  subscribeAndBroadcastWatchParty,
  subscribeToSpaceChanges,
  syncCareTemplatesDb,
  togglePinDailyNoteDb,
  updateChecklistCompletedByDb,
  updateCoupleSpaceDb,
  updateMemoryDb,
  updateReminderDb,
  updateWheelOptionDb,
  WatchPartyChannelController,
} from '../services/supabaseRepository';
import { CLIENT_WATCH_SESSION_ID } from '../services/watchPartyService';
import {
  ActivePanel,
  AlbumMediaItem,
  CareTemplateItem,
  CustomMilestone,
  LoveAppState,
  LoveJarCategory,
  LoveReminder,
  MemoryPin,
  MemoryTag,
  MoodTag,
  PersonaId,
  ThemeConfig,
  ThemeId,
  WatchPartyState,
  WheelCategory,
  WheelOption,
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
    extraImageBase64?: string;
    placeName?: string;
    lat?: number;
    lng?: number;
  }) => void;
  updateMemory: (
    id: string,
    patch: {
      title: string;
      date: string;
      story: string;
      tag: MemoryTag;
      placeName?: string | null;
      lat?: number | null;
      lng?: number | null;
    },
  ) => void;
  deleteMemory: (id: string) => void;
  addLoveJarSlip: (category: LoveJarCategory, content: string) => void;
  deleteLoveJarSlip: (id: string) => void;

  // Scheduled Reminders
  addReminder: (payload: {
    title: string;
    time: string;
    repeatDaily: boolean;
    targetDate?: string;
  }) => void;
  toggleReminderEnabled: (id: string) => void;
  toggleReminderRepeat: (id: string) => void;
  deleteReminder: (id: string) => void;

  // Decision Wheel ("Hôm nay ăn gì / Đi đâu?")
  addWheelOption: (payload: { category: WheelCategory; label: string; note?: string }) => void;
  toggleWheelOptionActive: (id: string) => void;
  deleteWheelOption: (id: string) => void;
  announceWheelDecision: (option: WheelOption) => void;

  // Memory Map ("Bản đồ hành trình")
  addMemoryPin: (payload: {
    title: string;
    placeName: string;
    date: string;
    note: string;
    lat: number;
    lng: number;
    photos: string[];
  }) => void;
  deleteMemoryPin: (id: string) => void;

  // Space Media Album (Photos & Short Videos)
  uploadAlbumFiles: (
    files: File[],
    albumName: string,
    caption: string,
    onProgress?: (pct: number) => void,
  ) => Promise<AlbumMediaItem[]>;
  deleteAlbumMedia: (item: AlbumMediaItem) => void;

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

  // Watch Party ("Xem phim cùng nhau")
  watchParty: WatchPartyState | undefined;
  syncWatchPartyState: (
    payload: {
      videoId: string;
      title: string;
      url: string;
      isPlaying: boolean;
      baseTimeSeconds: number;
    },
    options?: { notifyPartner?: boolean; toastMessage?: string },
  ) => void;
  clearWatchParty: () => void;

  // Theme Customizer
  effectiveTheme: ThemeConfig;
  selectTheme: (themeId: ThemeId) => void;
  setCustomBackground: (imageBase64: string) => void;
  updateThemeVisuals: (
    patch: Partial<
      Pick<
        ThemeConfig,
        'dimmerOpacity' | 'blurAmount' | 'enableParticles' | 'particleEffect' | 'backgroundPosition'
      >
    >,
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
  const remoteUpdatedTrackIdRef = useRef<string | null>(null);
  const lastNotifiedMusicRef = useRef<{ trackId: string; sentAt: number } | null>(null);
  const watchPartyChannelRef = useRef<WatchPartyChannelController | null>(null);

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
      if (stateRef.current.music.activeTrackId !== appState.music.activeTrackId) {
        remoteUpdatedTrackIdRef.current = appState.music.activeTrackId;
      }
      const localWp = stateRef.current.music.watchParty;
      const remoteWp = appState.music.watchParty;
      const resolvedWatchParty =
        localWp && (!remoteWp || localWp.updatedAtMs > remoteWp.updatedAtMs) ? localWp : remoteWp;
      const mergedAppState: LoveAppState = {
        ...appState,
        music: {
          ...appState.music,
          watchParty: resolvedWatchParty,
        },
      };
      setSpaceId(remoteSpaceId);
      setState(mergedAppState);
      saveAppState(mergedAppState);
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

  useEffect(() => {
    if (!spaceId || !isSupabaseConfigured()) return;
    const controller = subscribeAndBroadcastWatchParty(spaceId, (remoteWp) => {
      if (remoteWp.clientSessionId === CLIENT_WATCH_SESSION_ID) return;
      setState((prev) => {
        const currentWp = prev.music.watchParty;
        if (currentWp && currentWp.updatedAtMs > remoteWp.updatedAtMs) {
          return prev;
        }
        const next: LoveAppState = {
          ...prev,
          music: {
            ...prev.music,
            watchParty: remoteWp,
          },
        };
        saveAppState(next);
        return next;
      });
    });
    watchPartyChannelRef.current = controller;
    return () => {
      watchPartyChannelRef.current = null;
      controller.unsubscribe();
    };
  }, [spaceId]);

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

  const pushToPartner = useCallback(
    (payload: { title: string; body: string; url?: string; tag?: string }) => {
      if (!spaceId || !passcodeHash) return;
      notifyPartnerDevices({
        spaceId,
        passcodeHash,
        senderPersona: activePersona,
        ...payload,
      }).catch(() => {
        // Best-effort Web Push notification; never interrupt data sync
      });
    },
    [activePersona, passcodeHash, spaceId],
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
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa gửi lời nhắn mới`,
        body: buildPushSnippet(trimmed),
        tag: 'daily-note',
      });
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation, todayKey],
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
      if (!already) {
        pushToPartner({
          title: `${getPartnerName(activePersona)} vừa hoàn thành chăm sóc hôm nay`,
          body: buildPushSnippet(target.label),
          tag: 'daily-checklist',
        });
      }
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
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
    (payload: {
      title: string;
      date: string;
      story: string;
      tag: MemoryTag;
      imageBase64?: string;
      extraImageBase64?: string;
      placeName?: string;
      lat?: number;
      lng?: number;
    }) => {
      const memory = {
        id: `mem-${Date.now()}`,
        title: payload.title.trim(),
        date: payload.date,
        story: payload.story.trim(),
        tag: payload.tag,
        author: activePersona,
        imageBase64: payload.imageBase64,
        extraImageBase64: payload.extraImageBase64,
        placeName: payload.placeName?.trim() || undefined,
        lat: payload.lat,
        lng: payload.lng,
        createdAt: new Date().toISOString(),
      };

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memories: [memory, ...prev.memories],
        }),
        memory.placeName
          ? 'Đã lưu khoảnh khắc & ghim lên bản đồ!'
          : 'Đã lưu khoảnh khắc mới!',
      );

      runRemoteMutation((sid, hash) => insertMemoryDb(sid, hash, memory));
      pushToPartner(
        buildMomentPushPayload(
          getPartnerName(activePersona),
          memory.placeName ? `${memory.title} (${memory.placeName})` : memory.title,
          memory.story,
          Boolean(memory.imageBase64),
        ),
      );
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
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

  const updateMemory = useCallback(
    (
      id: string,
      patch: {
        title: string;
        date: string;
        story: string;
        tag: MemoryTag;
        placeName?: string | null;
        lat?: number | null;
        lng?: number | null;
      },
    ) => {
      const cleaned = {
        title: patch.title.trim(),
        date: patch.date,
        story: patch.story.trim(),
        tag: patch.tag,
        placeName: patch.placeName === null ? undefined : patch.placeName?.trim() || undefined,
        lat: patch.lat === null ? undefined : patch.lat,
        lng: patch.lng === null ? undefined : patch.lng,
      };
      if (!cleaned.title || !cleaned.story) return;

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memories: prev.memories.map((m) => (m.id === id ? { ...m, ...cleaned } : m)),
        }),
        'Đã cập nhật khoảnh khắc!',
      );

      runRemoteMutation((sid, hash) =>
        updateMemoryDb(sid, hash, id, {
          title: cleaned.title,
          date: cleaned.date,
          story: cleaned.story,
          tag: cleaned.tag,
          placeName: patch.placeName === null ? null : cleaned.placeName,
          lat: patch.lat === null ? null : cleaned.lat,
          lng: patch.lng === null ? null : cleaned.lng,
        }),
      );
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
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa thả mảnh giấy vào Chiếc Lọ`,
        body: buildPushSnippet(trimmed),
        tag: 'love-jar',
      });
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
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

  // Scheduled Reminders & Exact-Time Notification Scheduler
  const addReminder = useCallback(
    (payload: { title: string; time: string; repeatDaily: boolean; targetDate?: string }) => {
      const trimmed = payload.title.trim();
      if (!trimmed || !payload.time) return;

      const current = new Date();
      const reminder: LoveReminder = {
        id: `rem-${Date.now()}`,
        title: trimmed,
        time: payload.time,
        repeatDaily: payload.repeatDaily,
        targetDate: payload.targetDate || resolveInitialTargetDate(payload.time, current),
        enabled: true,
        timezoneOffsetMinutes: -current.getTimezoneOffset(),
        createdBy: activePersona,
        createdAt: current.toISOString(),
      };

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          reminders: [...(prev.reminders ?? []), reminder].sort((a, b) =>
            a.time.localeCompare(b.time),
          ),
        }),
        `Đã đặt nhắc nhở lúc ${reminder.time}!`,
      );

      runRemoteMutation((sid, hash) => insertReminderDb(sid, hash, reminder));
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa đặt nhắc nhở lúc ${reminder.time}`,
        body: buildPushSnippet(
          `${reminder.title}${reminder.repeatDaily ? ' (Lặp lại hằng ngày)' : ''}`,
        ),
        tag: 'reminder-created',
      });
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
  );

  const toggleReminderEnabled = useCallback(
    (id: string) => {
      const target = (stateRef.current.reminders ?? []).find((r) => r.id === id);
      if (!target) return;

      const current = new Date();
      const nextEnabled = !target.enabled;
      const nextTargetDate =
        nextEnabled && !target.repeatDaily
          ? resolveInitialTargetDate(target.time, current)
          : target.targetDate;
      const todayLocal = getLocalDateKey(current);
      const shouldResetTriggered =
        nextEnabled &&
        target.lastTriggeredDate === todayLocal &&
        target.time > getCurrentTimeHHmm(current);

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          reminders: (prev.reminders ?? []).map((r) =>
            r.id === id
              ? {
                  ...r,
                  enabled: nextEnabled,
                  targetDate: nextTargetDate,
                  lastTriggeredDate: shouldResetTriggered ? undefined : r.lastTriggeredDate,
                }
              : r,
          ),
        }),
        nextEnabled ? `Đã bật nhắc nhở lúc ${target.time}.` : 'Đã tạm tắt nhắc nhở.',
      );

      runRemoteMutation((sid, hash) =>
        updateReminderDb(sid, hash, id, {
          enabled: nextEnabled,
          targetDate: nextTargetDate,
          ...(shouldResetTriggered ? { lastTriggeredDate: null } : {}),
        }),
      );
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const toggleReminderRepeat = useCallback(
    (id: string) => {
      const target = (stateRef.current.reminders ?? []).find((r) => r.id === id);
      if (!target) return;

      const current = new Date();
      const nextRepeat = !target.repeatDaily;
      const nextTargetDate = nextRepeat
        ? target.targetDate
        : resolveInitialTargetDate(target.time, current);
      const todayLocal = getLocalDateKey(current);
      const shouldResetTriggered =
        nextRepeat &&
        target.lastTriggeredDate === todayLocal &&
        target.time > getCurrentTimeHHmm(current);

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          reminders: (prev.reminders ?? []).map((r) =>
            r.id === id
              ? {
                  ...r,
                  repeatDaily: nextRepeat,
                  targetDate: nextTargetDate,
                  lastTriggeredDate: shouldResetTriggered ? undefined : r.lastTriggeredDate,
                }
              : r,
          ),
        }),
        nextRepeat ? 'Đã mở lặp lại hằng ngày.' : 'Đã tắt lặp lại (chỉ nhắc 1 lần).',
      );

      runRemoteMutation((sid, hash) =>
        updateReminderDb(sid, hash, id, {
          repeatDaily: nextRepeat,
          targetDate: nextTargetDate,
          ...(shouldResetTriggered ? { lastTriggeredDate: null } : {}),
        }),
      );
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const deleteReminder = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          reminders: (prev.reminders ?? []).filter((r) => r.id !== id),
        }),
        'Đã xóa nhắc nhở.',
      );

      runRemoteMutation((sid, hash) => deleteReminderDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  useEffect(() => {
    const checkDueReminders = () => {
      const current = new Date();
      const dateKey = getLocalDateKey(current);
      const currentReminders = stateRef.current.reminders ?? [];
      const dueList = currentReminders.filter((rem) => isReminderDueAt(rem, current));
      if (dueList.length === 0) return;

      const dueMap = new Map(dueList.map((d) => [d.id, d]));

      persistLocalUpdate((prev) => ({
        ...prev,
        reminders: (prev.reminders ?? []).map((rem) =>
          dueMap.has(rem.id)
            ? {
                ...rem,
                lastTriggeredDate: dateKey,
                enabled: rem.repeatDaily ? rem.enabled : false,
              }
            : rem,
        ),
      }));

      for (const rem of dueList) {
        showToast(`Đến giờ (${rem.time}): ${rem.title}`, 'info');
        void showLocalReminderNotification(rem, dateKey);

        if (spaceId && passcodeHash) {
          runRemoteMutation((sid, hash) =>
            updateReminderDb(sid, hash, rem.id, {
              lastTriggeredDate: dateKey,
              ...(rem.repeatDaily ? {} : { enabled: false }),
            }),
          );
          notifyPartnerDevices({
            spaceId,
            passcodeHash,
            senderPersona: activePersona,
            ...buildReminderPushPayload(rem, dateKey),
          }).catch(() => {});
        }
      }
    };

    let alignedTimeout: number | undefined;
    const scheduleAlignedMinuteTick = () => {
      const msUntilNextMinute = 60_000 - (Date.now() % 60_000) + 120;
      alignedTimeout = window.setTimeout(() => {
        checkDueReminders();
        scheduleAlignedMinuteTick();
      }, msUntilNextMinute);
    };

    checkDueReminders();
    scheduleAlignedMinuteTick();
    const fallbackInterval = window.setInterval(checkDueReminders, 10_000);

    return () => {
      if (alignedTimeout) window.clearTimeout(alignedTimeout);
      window.clearInterval(fallbackInterval);
    };
  }, [activePersona, passcodeHash, persistLocalUpdate, runRemoteMutation, showToast, spaceId]);

  // Decision Wheel Actions
  const addWheelOption = useCallback(
    (payload: { category: WheelCategory; label: string; note?: string }) => {
      const trimmed = payload.label.trim();
      if (!trimmed) return;
      const option: WheelOption = {
        id: `wheel-${Date.now()}`,
        category: payload.category,
        label: trimmed,
        note: payload.note?.trim() || undefined,
        isActive: true,
        createdBy: activePersona,
        createdAt: new Date().toISOString(),
      };
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          wheelOptions: [...(prev.wheelOptions ?? []), option],
        }),
        `Đã thêm "${trimmed}" vào vòng quay!`,
      );
      runRemoteMutation((sid, hash) => insertWheelOptionDb(sid, hash, option));
    },
    [activePersona, persistLocalUpdate, runRemoteMutation],
  );

  const toggleWheelOptionActive = useCallback(
    (id: string) => {
      const target = (stateRef.current.wheelOptions ?? []).find((o) => o.id === id);
      if (!target) return;
      const nextActive = !target.isActive;
      persistLocalUpdate((prev) => ({
        ...prev,
        wheelOptions: (prev.wheelOptions ?? []).map((o) =>
          o.id === id ? { ...o, isActive: nextActive } : o,
        ),
      }));
      runRemoteMutation((sid, hash) => updateWheelOptionDb(sid, hash, id, nextActive));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const deleteWheelOption = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          wheelOptions: (prev.wheelOptions ?? []).filter((o) => o.id !== id),
        }),
        'Đã xóa lựa chọn khỏi vòng quay.',
      );
      runRemoteMutation((sid, hash) => deleteWheelOptionDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  const announceWheelDecision = useCallback(
    (option: WheelOption) => {
      showToast(`Chốt đơn hôm nay: ${option.label}!`, 'success');
      if (spaceId && passcodeHash) {
        pushToPartner({
          title: `${getPartnerName(activePersona)} vừa chốt đơn kèo hôm nay`,
          body: buildPushSnippet(
            option.note ? `${option.label} — ${option.note}` : option.label,
          ),
          tag: 'wheel-decision',
        });
      }
    },
    [activePersona, getPartnerName, passcodeHash, pushToPartner, showToast, spaceId],
  );

  // Memory Map Actions
  const addMemoryPin = useCallback(
    (payload: {
      title: string;
      placeName: string;
      date: string;
      note: string;
      lat: number;
      lng: number;
      photos: string[];
    }) => {
      const pin: MemoryPin = {
        id: `pin-${Date.now()}`,
        title: payload.title.trim(),
        placeName: payload.placeName.trim(),
        date: payload.date,
        note: payload.note.trim(),
        lat: payload.lat,
        lng: payload.lng,
        photos: payload.photos.slice(0, 2),
        author: activePersona,
        createdAt: new Date().toISOString(),
      };

      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memoryPins: [pin, ...(prev.memoryPins ?? [])],
        }),
        'Đã ghim địa điểm mới lên Bản đồ hành trình!',
      );
      runRemoteMutation((sid, hash) => insertMemoryPinDb(sid, hash, pin));
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa ghim địa điểm mới`,
        body: buildPushSnippet(`${pin.title} · ${pin.placeName}`),
        tag: 'memory-pin-added',
      });
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
  );

  const deleteMemoryPin = useCallback(
    (id: string) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          memoryPins: (prev.memoryPins ?? []).filter((p) => p.id !== id),
        }),
        'Đã gỡ điểm ghim khỏi bản đồ.',
      );
      runRemoteMutation((sid, hash) => deleteMemoryPinDb(sid, hash, id));
    },
    [persistLocalUpdate, runRemoteMutation],
  );

  // Space Media Album Actions
  const uploadAlbumFiles = useCallback(
    async (
      files: File[],
      albumName: string,
      caption: string,
      onProgress?: (pct: number) => void,
    ): Promise<AlbumMediaItem[]> => {
      if (!spaceId || !passcodeHash) {
        const msg = 'Vui lòng mở khóa không gian với mã bí mật và kết nối mạng để tải ảnh/video lên Album.';
        showToast(msg, 'error');
        throw new Error(msg);
      }
      if (files.length === 0) return [];

      const uploadedItems: AlbumMediaItem[] = [];
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        const item = await uploadSingleAlbumMedia({
          spaceId,
          passcodeHash,
          file,
          albumName,
          caption,
          author: activePersona,
          onProgress: (filePct) => {
            const overall = Math.round(((i + filePct / 100) / files.length) * 100);
            onProgress?.(overall);
          },
        });
        await insertAlbumMediaDb(spaceId, passcodeHash, item);
        uploadedItems.push(item);
        persistLocalUpdate((prev) => ({
          ...prev,
          albumMedia: [item, ...(prev.albumMedia ?? [])],
        }));
      }

      const imageCount = uploadedItems.filter((x) => x.mediaType === 'image').length;
      const videoCount = uploadedItems.filter((x) => x.mediaType === 'video').length;
      const summaryLabel =
        imageCount > 0 && videoCount > 0
          ? `${imageCount} ảnh và ${videoCount} video`
          : videoCount > 0
            ? `${videoCount} video ngắn`
            : `${imageCount} ảnh`;

      showToast(`Đã tải lên ${summaryLabel} vào Album "${albumName.trim() || 'Kỷ niệm chung'}"!`, 'success');
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa thêm ${summaryLabel} vào Album`,
        body: buildPushSnippet(
          caption.trim()
            ? `${albumName.trim() || 'Kỷ niệm chung'} · ${caption.trim()}`
            : albumName.trim() || 'Kỷ niệm chung',
        ),
        tag: 'album-media-added',
      });

      return uploadedItems;
    },
    [activePersona, getPartnerName, passcodeHash, persistLocalUpdate, pushToPartner, showToast, spaceId],
  );

  const deleteAlbumMedia = useCallback(
    (item: AlbumMediaItem) => {
      persistLocalUpdate(
        (prev) => ({
          ...prev,
          albumMedia: (prev.albumMedia ?? []).filter((entry) => entry.id !== item.id),
        }),
        item.mediaType === 'video' ? 'Đã xoá video khỏi Album.' : 'Đã xoá ảnh khỏi Album.',
      );
      const storagePaths = item.storagePath
        ? [`${item.mediaType}:${item.storagePath}`]
        : [];
      runRemoteMutation(async (sid, hash) => {
        await deleteAlbumMediaDb(sid, hash, item.id);
        await deleteAlbumStorageFilesDb(sid, hash, storagePaths);
      });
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
    remoteUpdatedTrackIdRef.current = null;
    const nextMusic = { ...stateRef.current.music, activeTrackId: next.id };
    persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }));
    syncMusicToCloudIfUnlocked(nextMusic);
  }, [persistLocalUpdate, syncMusicToCloudIfUnlocked]);

  const prevTrack = useCallback(() => {
    const tracks = stateRef.current.music.customTracks;
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === stateRef.current.music.activeTrackId);
    const prevIdx = idx <= 0 ? tracks.length - 1 : idx - 1;
    remoteUpdatedTrackIdRef.current = null;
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

  useEffect(() => {
    if (!isUnlocked || !youtubePlayer.isPlaying || !activeTrack) return;

    if (remoteUpdatedTrackIdRef.current === activeTrack.id) {
      remoteUpdatedTrackIdRef.current = null;
      return;
    }

    const nowMs = Date.now();
    const last = lastNotifiedMusicRef.current;
    if (last && last.trackId === activeTrack.id && nowMs - last.sentAt < 5 * 60 * 1000) {
      return;
    }

    lastNotifiedMusicRef.current = { trackId: activeTrack.id, sentAt: nowMs };
    pushToPartner(buildMusicPushPayload(getPartnerName(activePersona), activeTrack.title));
  }, [activePersona, activeTrack, getPartnerName, isUnlocked, pushToPartner, youtubePlayer.isPlaying]);

  const selectTrack = useCallback(
    (trackId: string, autoPlay = true) => {
      const target = stateRef.current.music.customTracks.find((t) => t.id === trackId);
      if (!target) return;
      remoteUpdatedTrackIdRef.current = null;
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

      remoteUpdatedTrackIdRef.current = null;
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

  // Watch Party Actions
  const syncWatchPartyState = useCallback(
    (
      payload: {
        videoId: string;
        title: string;
        url: string;
        isPlaying: boolean;
        baseTimeSeconds: number;
      },
      options?: { notifyPartner?: boolean; toastMessage?: string },
    ) => {
      if (payload.isPlaying && youtubePlayer.isPlaying) {
        youtubePlayer.pause();
      }

      const nextWatchParty: WatchPartyState = {
        videoId: payload.videoId,
        title: payload.title.trim() || 'Phim / Video YouTube',
        url: payload.url.trim(),
        isPlaying: payload.isPlaying,
        baseTimeSeconds: Math.max(0, payload.baseTimeSeconds),
        updatedAtMs: Date.now(),
        updatedBy: activePersona,
        clientSessionId: CLIENT_WATCH_SESSION_ID,
      };

      const nextMusic: LoveAppState['music'] = {
        ...stateRef.current.music,
        watchParty: nextWatchParty,
      };

      persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }), options?.toastMessage);
      syncMusicToCloudIfUnlocked(nextMusic);

      watchPartyChannelRef.current?.broadcast(nextWatchParty).catch(() => {
        // Best-effort Realtime broadcast; DB sync backs it up
      });

      if (options?.notifyPartner) {
        pushToPartner({
          title: `${getPartnerName(activePersona)} vừa bật phòng xem phim`,
          body: buildPushSnippet(`Cùng xem: ${nextWatchParty.title}`),
          tag: 'watch-party-started',
        });
      }
    },
    [
      activePersona,
      getPartnerName,
      persistLocalUpdate,
      pushToPartner,
      syncMusicToCloudIfUnlocked,
      youtubePlayer,
    ],
  );

  const clearWatchParty = useCallback(() => {
    const nextMusic: LoveAppState['music'] = {
      ...stateRef.current.music,
      watchParty: undefined,
    };
    persistLocalUpdate((prev) => ({ ...prev, music: nextMusic }), 'Đã đóng phòng xem phim.');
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
      pushToPartner({
        title: `${getPartnerName(activePersona)} vừa đổi ảnh nền khoảnh khắc`,
        body: 'Mở Yêu Mỗi Ngày để ngắm bức ảnh nền mới của hai bạn nhé!',
        tag: 'background-updated',
      });
    },
    [activePersona, getPartnerName, persistLocalUpdate, pushToPartner, runRemoteMutation],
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
        updateMemory,
        deleteMemory,
        addLoveJarSlip,
        deleteLoveJarSlip,
        addReminder,
        toggleReminderEnabled,
        toggleReminderRepeat,
        deleteReminder,
        addWheelOption,
        toggleWheelOptionActive,
        deleteWheelOption,
        announceWheelDecision,
        addMemoryPin,
        deleteMemoryPin,
        uploadAlbumFiles,
        deleteAlbumMedia,
        activeTrack,
        youtubePlayer,
        selectTrack,
        nextTrack,
        prevTrack,
        addAndPlayYouTubeTrack,
        removeCustomTrack,
        setYoutubeVolume,
        toggleLoop,
        watchParty: state.music.watchParty,
        syncWatchPartyState,
        clearWatchParty,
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
