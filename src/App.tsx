import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Heart } from 'lucide-react';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { FloatingDock } from './components/layout/FloatingDock';
import { TopBar } from './components/layout/TopBar';
import { ToastBanner } from './components/ui/ToastBanner';
import { AuthGateProvider, useAuthGate } from './context/AuthGateContext';
import { LoveAppProvider, useLoveApp } from './context/LoveAppContext';
import { CenterpieceCounter } from './features/centerpiece/CenterpieceCounter';
import { PasscodeModal } from './features/settings/PasscodeModal';
import { resolveCoupleAtmosphere } from './services/moodAtmosphereService';
import { ActivePanel } from './types/app';

const DailyCarePanel = lazy(() =>
  import('./features/daily-care/DailyCarePanel').then((m) => ({ default: m.DailyCarePanel })),
);
const DecisionWheelModal = lazy(() =>
  import('./features/wheel/DecisionWheelModal').then((m) => ({ default: m.DecisionWheelModal })),
);
const MusicThemePanel = lazy(() =>
  import('./features/music-player/MusicThemePanel').then((m) => ({ default: m.MusicThemePanel })),
);
const SpaceAlbumModal = lazy(() =>
  import('./features/music-player/SpaceAlbumModal').then((m) => ({ default: m.SpaceAlbumModal })),
);
const MemoryJarPanel = lazy(() =>
  import('./features/memory-jar/MemoryJarPanel').then((m) => ({ default: m.MemoryJarPanel })),
);
const SettingsModal = lazy(() =>
  import('./features/settings/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const ChatDrawer = lazy(() =>
  import('./features/chat/ChatDrawer').then((m) => ({ default: m.ChatDrawer })),
);
const ShareTargetModal = lazy(() =>
  import('./features/share/ShareTargetModal').then((m) => ({ default: m.ShareTargetModal })),
);

function LoveSpaceShell() {
  const { isUnlocked, activePersona, openPasscodeModal, lock } = useAuthGate();
  const {
    state,
    syncStatus,
    now,
    todayKey,
    activePanel,
    activeSubTab,
    setActivePanel,
    openFeaturePanel,
    effectiveTheme,
    activeTrack,
    youtubePlayer,
    watchParty,
    shortFeedSync,
    unreadChatCount,
    onlinePersonas,
    myChatMood,
    partnerChatMood,
    todayDeepTalk,
    nextDatePlan,
    nudgePulseAt,
    nextTrack,
    incomingShare,
    toast,
    dismissToast,
    getPartnerName,
  } = useLoveApp();

  const [showNudgeBurst, setShowNudgeBurst] = useState(false);
  const todayNotes = state.dailyLogs[todayKey]?.notes ?? [];
  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const isPartnerOnline = onlinePersonas.includes(partnerPersona);

  const coupleAtmosphere = useMemo(
    () =>
      resolveCoupleAtmosphere({
        myMood: myChatMood,
        partnerMood: partnerChatMood,
      }),
    [myChatMood, partnerChatMood],
  );

  useEffect(() => {
    if (!nudgePulseAt) return;
    setShowNudgeBurst(true);
    const timer = window.setTimeout(() => setShowNudgeBurst(false), 2600);
    return () => window.clearTimeout(timer);
  }, [nudgePulseAt]);

  // Warm up secondary chunks gently during browser idle time so opening panels feels instant
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void import('./features/chat/ChatDrawer');
      void import('./features/daily-care/DailyCarePanel');
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 1800);
    return () => window.clearTimeout(timer);
  }, []);

  const handleClosePanel = useCallback(() => setActivePanel('none'), [setActivePanel]);
  const handleToggleChat = useCallback(
    () => setActivePanel(activePanel === 'chat' ? 'none' : 'chat'),
    [activePanel, setActivePanel],
  );
  const handleOpenSettings = useCallback(() => setActivePanel('settings'), [setActivePanel]);
  const handleOpenDailyCare = useCallback(
    () => openFeaturePanel('daily_care', 'today'),
    [openFeaturePanel],
  );
  const handleOpenDeepTalk = useCallback(
    () => openFeaturePanel('daily_care', 'deep_talk'),
    [openFeaturePanel],
  );
  const handleOpenReminders = useCallback(
    () => openFeaturePanel('daily_care', 'reminders'),
    [openFeaturePanel],
  );
  const handleOpenDatePlanner = useCallback(
    () => openFeaturePanel('daily_care', 'date_plan'),
    [openFeaturePanel],
  );
  const handleOpenWheel = useCallback(() => openFeaturePanel('wheel'), [openFeaturePanel]);
  const handleOpenWatchParty = useCallback(
    () => openFeaturePanel('music_watch', 'movie'),
    [openFeaturePanel],
  );
  const handleOpenChat = useCallback(() => setActivePanel('chat'), [setActivePanel]);

  const handleSelectDockPanel = useCallback(
    (panel: ActivePanel) => {
      if (activePanel === panel) {
        setActivePanel('none');
        return;
      }
      if (panel === 'daily_care') {
        openFeaturePanel('daily_care', 'today');
      } else if (panel === 'music_watch') {
        openFeaturePanel('music_watch', 'music');
      } else if (panel === 'memory_jar') {
        openFeaturePanel('memory_jar', 'memories');
      } else {
        openFeaturePanel(panel);
      }
    },
    [activePanel, openFeaturePanel, setActivePanel],
  );

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-hidden">
      <AmbientBackground theme={effectiveTheme} moodPreset={coupleAtmosphere.preset} />

      <ToastBanner toast={toast} onDismiss={dismissToast} />

      <TopBar
        partnerAName={state.profile.partnerAName}
        partnerBName={state.profile.partnerBName}
        isUnlocked={isUnlocked}
        syncStatus={syncStatus}
        activePersona={activePersona}
        unreadChatCount={unreadChatCount}
        isPartnerOnline={isPartnerOnline}
        onOpenUnlock={openPasscodeModal}
        onLock={lock}
        onOpenChat={handleToggleChat}
        onOpenSettings={handleOpenSettings}
      />

      <main className="relative z-10 flex flex-1 flex-col">
        <CenterpieceCounter
          startDate={state.profile.startDate}
          customMilestones={state.customMilestones}
          todayNotes={todayNotes}
          reminders={state.reminders}
          watchParty={watchParty}
          todayDeepTalk={todayDeepTalk}
          nextDatePlan={nextDatePlan}
          myChatMood={myChatMood}
          partnerChatMood={partnerChatMood}
          activePersona={activePersona}
          now={now}
          getPartnerName={getPartnerName}
          onOpenDailyCare={handleOpenDailyCare}
          onOpenDeepTalk={handleOpenDeepTalk}
          onOpenReminders={handleOpenReminders}
          onOpenDatePlanner={handleOpenDatePlanner}
          onOpenWheel={handleOpenWheel}
          onOpenWatchParty={handleOpenWatchParty}
          onOpenChat={handleOpenChat}
        />
      </main>

      <FloatingDock
        activePanel={activePanel}
        onSelectPanel={handleSelectDockPanel}
        trackTitle={activeTrack?.title ?? 'Hơn Cả Yêu – Đức Phúc'}
        isYouTubePlaying={youtubePlayer.isPlaying}
        hasActiveWatchParty={Boolean(watchParty || shortFeedSync)}
        onToggleYouTubePlay={youtubePlayer.togglePlay}
        onNextTrack={nextTrack}
      />

      <Suspense fallback={null}>
        {activePanel === 'daily_care' && (
          <DailyCarePanel
            isOpen
            initialTab={
              activeSubTab === 'reminders' ||
              activeSubTab === 'date_plan' ||
              activeSubTab === 'expenses' ||
              activeSubTab === 'history' ||
              activeSubTab === 'deep_talk'
                ? activeSubTab
                : 'today'
            }
            onClose={handleClosePanel}
          />
        )}
        {activePanel === 'wheel' && <DecisionWheelModal isOpen onClose={handleClosePanel} />}
        {activePanel === 'music_watch' && (
          <MusicThemePanel
            isOpen
            initialTab={
              activeSubTab === 'movie' || activeSubTab === 'shorts' ? activeSubTab : 'music'
            }
            onClose={handleClosePanel}
          />
        )}
        {activePanel === 'space_album' && <SpaceAlbumModal isOpen onClose={handleClosePanel} />}
        {activePanel === 'memory_jar' && (
          <MemoryJarPanel
            isOpen
            initialTab={activeSubTab === 'love_jar' ? 'love_jar' : 'memories'}
            onClose={handleClosePanel}
          />
        )}
        {activePanel === 'settings' && <SettingsModal isOpen onClose={handleClosePanel} />}
        {activePanel === 'chat' && <ChatDrawer isOpen onClose={handleClosePanel} />}
        {incomingShare !== null && <ShareTargetModal />}
      </Suspense>

      <PasscodeModal />

      {showNudgeBurst && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center"
        >
          <div className="animate-bounce rounded-full border border-primary/40 bg-primary/20 p-5 text-primary shadow-[0_0_40px_rgba(244,162,158,0.5)] backdrop-blur-md">
            <Heart className="h-10 w-10 fill-primary text-primary" />
          </div>
        </div>
      )}
    </div>
  );
}

export function App() {
  return (
    <AuthGateProvider>
      <LoveAppProvider>
        <LoveSpaceShell />
      </LoveAppProvider>
    </AuthGateProvider>
  );
}

export default App;
