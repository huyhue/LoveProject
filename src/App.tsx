import { useState } from 'react';
import { FloatingDock } from './components/layout/FloatingDock';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { TopBar } from './components/layout/TopBar';
import { ToastBanner } from './components/ui/ToastBanner';
import { AuthGateProvider, useAuthGate } from './context/AuthGateContext';
import { LoveAppProvider, useLoveApp } from './context/LoveAppContext';
import { CenterpieceCounter } from './features/centerpiece/CenterpieceCounter';
import { DailyCarePanel } from './features/daily-care/DailyCarePanel';
import { MemoryJarPanel } from './features/memory-jar/MemoryJarPanel';
import { MusicThemePanel } from './features/music-player/MusicThemePanel';
import { SpaceAlbumModal } from './features/music-player/SpaceAlbumModal';
import { RemindersPanel } from './features/reminders/RemindersPanel';
import { PasscodeModal } from './features/settings/PasscodeModal';
import { SettingsModal } from './features/settings/SettingsModal';
import { DecisionWheelModal } from './features/wheel/DecisionWheelModal';

function LoveSpaceShell() {
  const { isUnlocked, activePersona, switchPersona, openPasscodeModal, lock } = useAuthGate();
  const {
    state,
    syncStatus,
    now,
    todayKey,
    activePanel,
    setActivePanel,
    effectiveTheme,
    activeTrack,
    youtubePlayer,
    watchParty,
    nextTrack,
    toast,
    dismissToast,
    getPartnerName,
  } = useLoveApp();

  const [musicInitialTab, setMusicInitialTab] = useState<'music' | 'movie'>('music');
  const todayNotes = state.dailyLogs[todayKey]?.notes ?? [];

  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-hidden">
      <AmbientBackground theme={effectiveTheme} />

      <ToastBanner toast={toast} onDismiss={dismissToast} />

      <TopBar
        partnerAName={state.profile.partnerAName}
        partnerBName={state.profile.partnerBName}
        isUnlocked={isUnlocked}
        syncStatus={syncStatus}
        activePersona={activePersona}
        onSwitchPersona={switchPersona}
        onOpenUnlock={openPasscodeModal}
        onLock={lock}
        onOpenSettings={() => setActivePanel('settings')}
      />

      <main className="relative z-10 flex flex-1 flex-col">
        <CenterpieceCounter
          startDate={state.profile.startDate}
          customMilestones={state.customMilestones}
          todayNotes={todayNotes}
          reminders={state.reminders}
          watchParty={watchParty}
          now={now}
          getPartnerName={getPartnerName}
          onOpenDailyCare={() => setActivePanel('daily_care')}
          onOpenReminders={() => setActivePanel('reminders')}
          onOpenWheel={() => setActivePanel('wheel')}
          onOpenWatchParty={() => {
            setMusicInitialTab('movie');
            setActivePanel('music_watch');
          }}
        />
      </main>

      <FloatingDock
        activePanel={activePanel}
        onSelectPanel={(panel) => {
          if (panel === 'music_watch') {
            setMusicInitialTab('music');
          }
          setActivePanel(activePanel === panel ? 'none' : panel);
        }}
        trackTitle={activeTrack?.title ?? 'Hơn Cả Yêu – Đức Phúc'}
        isYouTubePlaying={youtubePlayer.isPlaying}
        hasActiveWatchParty={Boolean(watchParty)}
        onToggleYouTubePlay={youtubePlayer.togglePlay}
        onNextTrack={nextTrack}
      />

      <DailyCarePanel
        isOpen={activePanel === 'daily_care'}
        onClose={() => setActivePanel('none')}
      />
      <RemindersPanel
        isOpen={activePanel === 'reminders'}
        onClose={() => setActivePanel('none')}
      />
      <DecisionWheelModal
        isOpen={activePanel === 'wheel'}
        onClose={() => setActivePanel('none')}
      />
      <MusicThemePanel
        isOpen={activePanel === 'music_watch'}
        initialTab={musicInitialTab}
        onClose={() => setActivePanel('none')}
      />
      <SpaceAlbumModal
        isOpen={activePanel === 'space_album'}
        onClose={() => setActivePanel('none')}
      />
      <MemoryJarPanel
        isOpen={activePanel === 'memory_jar'}
        onClose={() => setActivePanel('none')}
      />
      <SettingsModal
        isOpen={activePanel === 'settings'}
        onClose={() => setActivePanel('none')}
      />
      <PasscodeModal />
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
