import { useEffect, useRef } from 'react';
import { ZOO_CARD_MAP } from '@zoowood/shared';
import { ZooParkEngine } from '../scene/ZooParkEngine';
import { useGameStore } from '../store/useGameStore';

export function ZooParkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const setEngineRef = useGameStore((s) => s.setEngineRef);
  const setThumbnails = useGameStore((s) => s.setThumbnails);
  const setHoveredGear = useGameStore((s) => s.setHoveredGear);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ZooParkEngine(canvas, {
      onThumbsReady: (thumbs) => setThumbnails(thumbs),
      onHoverGear: (info) => setHoveredGear(info),
      onClickOwnGear: (cardId) => {
        const st = useGameStore.getState();
        const def = ZOO_CARD_MAP[cardId];
        if (!def || def.gearEffect !== 'draw_2_free') return;
        const snap = st.snapshot;
        if (!snap || snap.phase !== 'playing' || snap.mySeat !== snap.turnSeat || snap.pending || st.isAnimating) {
          return;
        }
        st.useFreeGear(cardId);
      },
    });
    setEngineRef(engine);
    return () => {
      setEngineRef(null);
      setHoveredGear(null);
      engine.dispose();
    };
  }, [setEngineRef, setThumbnails, setHoveredGear]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 h-full w-full block"
      aria-label="ZOOWOOD 3D Zoo Park"
    />
  );
}
