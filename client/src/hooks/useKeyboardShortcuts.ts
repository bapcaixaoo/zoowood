import { useEffect } from 'react';
import { tetBgm } from '../lib/tetBgm';
import { useGameStore } from '../store/useGameStore';

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      if (isInput) return;

      const st = useGameStore.getState();
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (st.openModal !== 'none') st.setOpenModal('none');
        else st.clearSelection();
        return;
      }

      if (key === 'm') {
        tetBgm.toggleMute();
        return;
      }

      if (key === 'n') {
        tetBgm.shuffleNext();
        return;
      }

      if (key === 's') {
        st.toggleSortMode();
        return;
      }

      if (key === 'c') {
        st.cycleCamera();
        return;
      }

      if (key === 'f') {
        if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.();
        else void document.exitFullscreen?.();
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (st.snapshot?.phase !== 'playing') return;
        if (st.snapshot.mySeat !== st.snapshot.turnSeat) return;
        if (st.snapshot.pending || st.isAnimating) return;

        if (st.selectedTargetSlot !== null && st.selectedHandIds.length > 0 && st.selectedApproach) {
          st.attemptCapture();
        } else {
          st.drawCard();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
