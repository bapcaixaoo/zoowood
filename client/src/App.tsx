import { useEffect } from 'react';
import { EventBannerOverlay } from './components/EventBannerOverlay';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { HomeLobby } from './components/HomeLobby';
import { PendingActionModal } from './components/PendingActionModal';
import { ZooParkCanvas } from './components/ZooParkCanvas';
import { KenneyFx2DOverlay } from './fx/KenneyFx2DOverlay';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { tetBgm } from './lib/tetBgm';
import { useGameStore } from './store/useGameStore';

export function App() {
  const initSocket = useGameStore((s) => s.initSocket);
  const phase = useGameStore((s) => s.snapshot?.phase ?? 'lobby');
  const errorToast = useGameStore((s) => s.errorToast);
  const clearError = useGameStore((s) => s.clearError);

  useKeyboardShortcuts();

  useEffect(() => {
    initSocket();
    const unlock = () => {
      tetBgm.unlockAndStart();
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [initSocket]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-sky-200">
      <ZooParkCanvas />
      <KenneyFx2DOverlay />

      {phase === 'lobby' ? (
        <HomeLobby />
      ) : (
        <>
          <GameHUD />
          <EventBannerOverlay />
          <PendingActionModal />
          <GameOverModal />
        </>
      )}

      {errorToast && (
        <button
          onClick={clearError}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] rounded-xl bg-rose-600 text-white px-4 py-2 text-xs font-black shadow-xl"
        >
          {errorToast}
        </button>
      )}
    </main>
  );
}

export default App;
