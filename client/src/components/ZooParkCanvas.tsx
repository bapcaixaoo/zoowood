import { useEffect, useRef } from 'react';
import { ZooParkEngine } from '../scene/ZooParkEngine';
import { useGameStore } from '../store/useGameStore';

export function ZooParkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const setEngineRef = useGameStore((s) => s.setEngineRef);
  const setThumbnails = useGameStore((s) => s.setThumbnails);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ZooParkEngine(canvas, (thumbs) => {
      setThumbnails(thumbs);
    });
    setEngineRef(engine);
    return () => {
      setEngineRef(null);
      engine.dispose();
    };
  }, [setEngineRef, setThumbnails]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 h-full w-full block"
      aria-label="ZOOWOOD 3D Zoo Park"
    />
  );
}
