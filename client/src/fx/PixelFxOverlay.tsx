import { useEffect, useRef } from 'react';
import { createFrame, clearFrame, createFx, composite } from './pixelfx/core/index.js';
import { useGameStore } from '../store/useGameStore';

// Vite bundles all copied PixelFX effects as lazy chunks
const effectModules = import.meta.glob('./pixelfx/fx/*/*.js');

interface ActiveInstance {
  inst: {
    update: (dt: number) => void;
    draw: (frame: ReturnType<typeof createFrame>, layer?: string) => void;
    done: () => boolean;
    meta: { size?: [number, number]; origin?: [number, number] };
  };
  frame: ReturnType<typeof createFrame>;
  rgba: Uint8ClampedArray;
  imgData: ImageData;
  offCanvas: HTMLCanvasElement;
  offCtx: CanvasRenderingContext2D;
  screenX: number;
  screenY: number;
  scale: number;
}

export interface FxRequest {
  effects: string[];
  x?: number; // 0..1 normalized viewport
  y?: number; // 0..1 normalized viewport
  scale?: number;
}

const activeInstances: ActiveInstance[] = [];
let wakeLoop: (() => void) | null = null;

export function triggerPixelFx(req: FxRequest) {
  const mode = useGameStore.getState().graphicsMode;
  const maxActive = mode === 'lite' ? 3 : 8;

  for (const rawKey of req.effects) {
    if (activeInstances.length >= maxActive) break;
    // Skip ambient fireflies in lite mode
    if (mode === 'lite' && rawKey.includes('fireflies')) continue;

    const cleanKey = rawKey.replace(/^\/+/, '');
    const globKey = `./pixelfx/fx/${cleanKey}`;
    const loader = effectModules[globKey];
    if (!loader) continue;

    loader()
      .then((mod: unknown) => {
        const m = mod as { meta?: { size?: [number, number]; origin?: [number, number] } };
        const [fw, fh] = m.meta?.size ?? [112, 108];
        const [ox, oy] = m.meta?.origin ?? [fw / 2, fh / 2];

        const frame = createFrame(fw, fh, -ox, -oy);
        const inst = createFx(m, { x: 0, y: 0, seed: Math.floor(Math.random() * 9999) });
        const rgba = new Uint8ClampedArray(fw * fh * 4);
        const imgData = new ImageData(rgba, fw, fh);

        const offCanvas = document.createElement('canvas');
        offCanvas.width = fw;
        offCanvas.height = fh;
        const offCtx = offCanvas.getContext('2d');
        if (!offCtx) return;

        activeInstances.push({
          inst,
          frame,
          rgba,
          imgData,
          offCanvas,
          offCtx,
          screenX: req.x ?? 0.5,
          screenY: req.y ?? 0.45,
          scale: req.scale ?? (mode === 'lite' ? 2.1 : 2.6),
        });
        wakeLoop?.();
      })
      .catch(() => {
        // ignore missing/failed effect chunk
      });
  }
}

export function PixelFxOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const resize = () => {
      // Strictly cap DPR <= 1.25 for weak laptops
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId: number | null = null;
    let lastTs = 0;

    const tick = (ts: number) => {
      rafId = null;
      if (document.hidden || activeInstances.length === 0) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        return;
      }

      const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 1 / 60);
      lastTs = ts;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      ctx.clearRect(0, 0, vw, vh);
      // Zero ctx.shadowBlur for silky 60 FPS!

      for (let i = activeInstances.length - 1; i >= 0; i--) {
        const a = activeInstances[i];
        a.inst.update(dt);
        if (a.inst.done()) {
          activeInstances.splice(i, 1);
          continue;
        }
        clearFrame(a.frame);
        a.inst.draw(a.frame);
        composite(a.frame, a.rgba, null, 1);
        a.offCtx.putImageData(a.imgData, 0, 0);

        const dw = a.frame.w * a.scale;
        const dh = a.frame.h * a.scale;
        const dx = Math.round(a.screenX * vw + a.frame.ox * a.scale);
        const dy = Math.round(a.screenY * vh + a.frame.oy * a.scale);
        ctx.drawImage(a.offCanvas, dx, dy, dw, dh);
      }

      if (activeInstances.length > 0 && !document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTs = 0;
        ctx.clearRect(0, 0, vw, vh);
      }
    };

    wakeLoop = () => {
      if (rafId === null && !document.hidden && activeInstances.length > 0) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVis = () => {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && activeInstances.length > 0) {
        wakeLoop?.();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      wakeLoop = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-40"
      aria-hidden="true"
    />
  );
}
