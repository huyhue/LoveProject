import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { FloatingDock } from './components/layout/FloatingDock';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { TopBar } from './components/layout/TopBar';
import { ToastBanner } from './components/ui/ToastBanner';
import { AuthGateProvider, useAuthGate } from './context/AuthGateContext';
import { LoveAppProvider, useLoveApp } from './context/LoveAppContext';
import { CenterpieceCounter } from './features/centerpiece/CenterpieceCounter';
import { ChatDrawer } from './features/chat/ChatDrawer';
import { DailyCarePanel } from './features/daily-care/DailyCarePanel';
import { MemoryJarPanel } from './features/memory-jar/MemoryJarPanel';
import { MusicThemePanel } from './features/music-player/MusicThemePanel';
import { SpaceAlbumModal } from './features/music-player/SpaceAlbumModal';
import { PasscodeModal } from './features/settings/PasscodeModal';
import { SettingsModal } from './features/settings/SettingsModal';
import { ShareTargetModal } from './features/share/ShareTargetModal';
import { DecisionWheelModal } from './features/wheel/DecisionWheelModal';
import { resolveCoupleAtmosphere } from './services/moodAtmosphereService';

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
    toast,
    dismissToast,
    getPartnerName,
  } = useLoveApp();

  const [showNudgeBurst, setShowNudgeBurst] = useState(false);
  const todayNotes = state.dailyLogs[todayKey]?.notes ?? [];
  const partnerPersona = activePersona === 'gia_huy' ? 'thanh_yen' : 'gia_huy';
  const isPartnerOnline = onlinePersonas.includes(partnerPersona);
  const coupleAtmosphere = resolveCoupleAtmosphere({
    myMood: myChatMood,
    partnerMood: partnerChatMood,
  });

  useEffect(() => {
    if (!nudgePulseAt) return;
    setShowNudgeBurst(true);
    const timer = window.setTimeout(() => setShowNudgeBurst(false), 2600);
    return () => window.clearTimeout(timer);
  }, [nudgePulseAt]);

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
        onOpenChat={() => setActivePanel(activePanel === 'chat' ? 'none' : 'chat')}
        onOpenSettings={() => setActivePanel('settings')}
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
          onOpenDailyCare={() => openFeaturePanel('daily_care', 'today')}
          onOpenDeepTalk={() => openFeaturePanel('daily_care', 'deep_talk')}
          onOpenReminders={() => openFeaturePanel('daily_care', 'reminders')}
          onOpenDatePlanner={() => openFeaturePanel('daily_care', 'date_plan')}
          onOpenWheel={() => openFeaturePanel('wheel')}
          onOpenWatchParty={() => openFeaturePanel('music_watch', 'movie')}
          onOpenChat={() => setActivePanel('chat')}
        />
      </main>

      <FloatingDock
        activePanel={activePanel}
        onSelectPanel={(panel) => {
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
        }}
        trackTitle={activeTrack?.title ?? 'Hơn Cả Yêu – Đức Phúc'}
        isYouTubePlaying={youtubePlayer.isPlaying}
        hasActiveWatchParty={Boolean(watchParty || shortFeedSync)}
        onToggleYouTubePlay={youtubePlayer.togglePlay}
        onNextTrack={nextTrack}
      />

      <DailyCarePanel
        isOpen={activePanel === 'daily_care'}
        initialTab={
          activeSubTab === 'reminders' ||
          activeSubTab === 'date_plan' ||
          activeSubTab === 'expenses' ||
          activeSubTab === 'history' ||
          activeSubTab === 'deep_talk'
            ? activeSubTab
            : 'today'
        }
        onClose={() => setActivePanel('none')}
      />
      <DecisionWheelModal
        isOpen={activePanel === 'wheel'}
        onClose={() => setActivePanel('none')}
      />
      <MusicThemePanel
        isOpen={activePanel === 'music_watch'}
        initialTab={
          activeSubTab === 'movie' || activeSubTab === 'shorts' ? activeSubTab : 'music'
        }
        onClose={() => setActivePanel('none')}
      />
      <SpaceAlbumModal
        isOpen={activePanel === 'space_album'}
        onClose={() => setActivePanel('none')}
      />
      <MemoryJarPanel
        isOpen={activePanel === 'memory_jar'}
        initialTab={activeSubTab === 'love_jar' ? 'love_jar' : 'memories'}
        onClose={() => setActivePanel('none')}
      />
      <SettingsModal
        isOpen={activePanel === 'settings'}
        onClose={() => setActivePanel('none')}
      />
      <ChatDrawer
        isOpen={activePanel === 'chat'}
        onClose={() => setActivePanel('none')}
      />
      <ShareTargetModal />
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
