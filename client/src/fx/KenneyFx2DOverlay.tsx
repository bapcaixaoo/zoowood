import { useEffect, useRef } from 'react';

interface Particle2D {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rot: number;
  vrot: number;
  gravity: number;
  tint: string;
  imgKey: string;
}

const IMG_MAP: Record<string, string> = {
  star1: '/assets/particles/star_01.png',
  star4: '/assets/particles/star_04.png',
  star7: '/assets/particles/star_07.png',
  spark1: '/assets/particles/spark_01.png',
  spark4: '/assets/particles/spark_04.png',
  flare1: '/assets/particles/flare_01.png',
  circle1: '/assets/particles/circle_01.png',
  circle3: '/assets/particles/circle_03.png',
  magic2: '/assets/particles/magic_02.png',
  magic4: '/assets/particles/magic_04.png',
  light1: '/assets/particles/light_01.png',
  fire1: '/assets/particles/fire_01.png',
  twirl2: '/assets/particles/twirl_02.png',
  heart: '/assets/emotes/emote_heart.png',
  starEmote: '/assets/emotes/emote_star.png',
};

const POOL_SIZE = 120;

class Fx2DController {
  private pool: Particle2D[] = [];
  private images = new Map<string, HTMLImageElement>();
  private wakeFn: (() => void) | null = null;
  private width = 1366;
  private height = 768;

  constructor() {
    for (let i = 0; i < POOL_SIZE; i++) {
      this.pool.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, size: 32,
        life: 0, maxLife: 1, rot: 0, vrot: 0, gravity: 0, tint: '#ffffff', imgKey: 'star1',
      });
    }
  }

  preload(): void {
    for (const [k, url] of Object.entries(IMG_MAP)) {
      if (this.images.has(k)) continue;
      const img = new Image();
      img.src = url;
      this.images.set(k, img);
    }
  }

  setSize(w: number, h: number): void {
    this.width = w;
    this.height = h;
  }

  bindWake(fn: () => void): void {
    this.wakeFn = fn;
  }

  private spawn(cfg: Partial<Particle2D>): void {
    const slot = this.pool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = cfg.x ?? this.width * 0.5;
    slot.y = cfg.y ?? this.height * 0.5;
    slot.vx = cfg.vx ?? 0;
    slot.vy = cfg.vy ?? 0;
    slot.size = cfg.size ?? 36;
    slot.life = 0;
    slot.maxLife = cfg.maxLife ?? 0.9;
    slot.rot = cfg.rot ?? Math.random() * Math.PI * 2;
    slot.vrot = cfg.vrot ?? (Math.random() - 0.5) * 3;
    slot.gravity = cfg.gravity ?? 0;
    slot.tint = cfg.tint ?? '#ffffff';
    slot.imgKey = cfg.imgKey ?? 'star1';
    this.wakeFn?.();
  }

  burstCenter(isLegendary = false): void {
    const count = isLegendary ? 34 : 18;
    const keys = isLegendary ? ['star4', 'star7', 'flare1', 'spark4', 'magic4'] : ['star1', 'spark1', 'circle1', 'heart'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.3;
      const spd = 90 + Math.random() * (isLegendary ? 280 : 180);
      this.spawn({
        x: this.width * 0.5 + (Math.random() - 0.5) * 40,
        y: this.height * 0.45 + (Math.random() - 0.5) * 30,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: isLegendary ? 34 + Math.random() * 28 : 26 + Math.random() * 18,
        maxLife: 0.75 + Math.random() * 0.55,
        gravity: 220,
        imgKey: keys[i % keys.length],
      });
    }
  }

  eventRain(kind: 'golden_hour' | 'tropical_rain' | 'gift_exchange' | 'renewal_festival'): void {
    const imgKey =
      kind === 'tropical_rain' ? 'circle3' :
      kind === 'gift_exchange' ? 'starEmote' :
      kind === 'renewal_festival' ? 'twirl2' : 'star4';
    for (let i = 0; i < 28; i++) {
      this.spawn({
        x: Math.random() * this.width,
        y: -20 - Math.random() * 180,
        vx: (Math.random() - 0.5) * 45 + (kind === 'renewal_festival' ? 90 : 0),
        vy: 140 + Math.random() * 180,
        size: kind === 'tropical_rain' ? 20 + Math.random() * 16 : 28 + Math.random() * 20,
        maxLife: 1.6 + Math.random() * 0.9,
        gravity: 25,
        imgKey,
      });
    }
  }

  fireworks(waves = 3): void {
    for (let w = 0; w < waves; w++) {
      window.setTimeout(() => {
        const cx = this.width * (0.2 + Math.random() * 0.6);
        const cy = this.height * (0.18 + Math.random() * 0.35);
        const keys = ['star4', 'star7', 'flare1', 'spark4', 'fire1'];
        for (let i = 0; i < 22; i++) {
          const ang = (Math.PI * 2 * i) / 22;
          const spd = 80 + Math.random() * 210;
          this.spawn({
            x: cx,
            y: cy,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 30,
            size: 30 + Math.random() * 24,
            maxLife: 0.9 + Math.random() * 0.5,
            gravity: 170,
            imgKey: keys[i % keys.length],
          });
        }
      }, w * 420);
    }
  }

  drawCardTrail(): void {
    const startX = this.width * 0.5;
    const startY = 48;
    const targetY = this.height - 86;
    const keys = ['star1', 'star4', 'spark1'];
    for (let i = 0; i < 10; i++) {
      window.setTimeout(() => {
        const progress = i / 9;
        this.spawn({
          x: startX + (Math.random() - 0.5) * 90 * progress,
          y: startY + (targetY - startY) * progress,
          vx: (Math.random() - 0.5) * 40,
          vy: 45 + Math.random() * 55,
          size: 18 + Math.random() * 14,
          maxLife: 0.45 + Math.random() * 0.2,
          gravity: 30,
          imgKey: keys[i % keys.length],
        });
      }, i * 24);
    }
  }

  comboReadySparkle(): void {
    const cx = this.width * 0.5;
    const cy = this.height - 122;
    const keys = ['star4', 'spark4', 'light1'];
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      this.spawn({
        x: cx + (Math.random() - 0.5) * 260,
        y: cy + (Math.random() - 0.5) * 24,
        vx: Math.cos(ang) * 45,
        vy: -40 - Math.random() * 45,
        size: 18 + Math.random() * 12,
        maxLife: 0.5 + Math.random() * 0.2,
        gravity: 20,
        imgKey: keys[i % keys.length],
      });
    }
  }

  tick(ctx: CanvasRenderingContext2D, dt: number): boolean {
    ctx.clearRect(0, 0, this.width, this.height);
    let anyActive = false;
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      anyActive = true;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;

      const t = p.life / p.maxLife;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const img = this.images.get(p.imgKey);
      if (!img || !img.complete) continue;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      const s = p.size * (0.75 + Math.sin(t * Math.PI) * 0.35);
      ctx.drawImage(img, -s * 0.5, -s * 0.5, s, s);
      ctx.restore();
    }
    return anyActive;
  }
}

export const fx2D = new Fx2DController();

export function KenneyFx2DOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    fx2D.preload();

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx2D.setSize(w, h);
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let last = performance.now();
    let running = false;

    const loop = (now: number) => {
      if (document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const active = fx2D.tick(ctx, dt);
      if (active) {
        rafId = requestAnimationFrame(loop);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (running || document.hidden) return;
      running = true;
      last = performance.now();
      rafId = requestAnimationFrame(loop);
    };
    fx2D.bindWake(wake);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-30"
      aria-hidden="true"
    />
  );
}
