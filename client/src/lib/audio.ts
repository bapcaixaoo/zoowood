const AUDIO_FILES: Record<string, string> = {
  cardSlide1: 'cardSlide1.ogg',
  cardSlide2: 'cardSlide2.ogg',
  cardSlide3: 'cardSlide3.ogg',
  cardPlace1: 'cardPlace1.ogg',
  cardPlace2: 'cardPlace2.ogg',
  cardPlace3: 'cardPlace3.ogg',
  dieShuffle1: 'dieShuffle1.ogg',
  dieThrow1: 'dieThrow1.ogg',
  dieThrow2: 'dieThrow2.ogg',
  chipsCollide1: 'chipsCollide1.ogg',
  click1: 'click1.ogg',
  rollover1: 'rollover1.ogg',
  select_004: 'select_004.ogg',
  confirmation_002: 'confirmation_002.ogg',
  error_004: 'error_004.ogg',
  maximize_006: 'maximize_006.ogg',
  minimize_004: 'minimize_004.ogg',
  question_002: 'question_002.ogg',
  bookFlip1: 'bookFlip1.ogg',
  bookFlip2: 'bookFlip2.ogg',
  handleCoins: 'handleCoins.ogg',
  impactBell_heavy_001: 'impactBell_heavy_001.ogg',
  ready: 'ready.ogg',
  go: 'go.ogg',
  power_up: 'power_up.ogg',
  level_up: 'level_up.ogg',
  hurry_up: 'hurry_up.ogg',
  you_win: 'you_win.ogg',
  you_lose: 'you_lose.ogg',
  its_a_tie: 'its_a_tie.ogg',
};

export type SoundKey = keyof typeof AUDIO_FILES;

const POOL_SIZE = 3;
const THROTTLE_MS = 50;

class AudioManager {
  private pools = new Map<string, HTMLAudioElement[]>();
  private poolIdx = new Map<string, number>();
  private lastPlayed = new Map<string, number>();
  private canPlayOgg: boolean;
  private webAudioCtx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.7;

  constructor() {
    if (typeof document !== 'undefined') {
      const test = document.createElement('audio');
      this.canPlayOgg = Boolean(test.canPlayType && test.canPlayType('audio/ogg; codecs="vorbis"'));
    } else {
      this.canPlayOgg = false;
    }

    try {
      const savedEnabled = localStorage.getItem('zoowood_sfx_enabled');
      const savedVol = localStorage.getItem('zoowood_sfx_vol');
      if (savedEnabled !== null) this.enabled = savedEnabled === '1';
      if (savedVol !== null) this.volume = Math.max(0, Math.min(1, Number(savedVol) / 100));
    } catch {
      // ignore storage errors
    }
  }

  private ensurePool(key: string): HTMLAudioElement[] {
    let pool = this.pools.get(key);
    if (!pool) {
      const file = AUDIO_FILES[key];
      pool = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        const el = new Audio(`/assets/audio/${file}`);
        el.preload = 'none';
        pool.push(el);
      }
      this.pools.set(key, pool);
      this.poolIdx.set(key, 0);
    }
    return pool;
  }

  setConfig(enabled: boolean, volume0to100: number) {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume0to100 / 100));
    try {
      localStorage.setItem('zoowood_sfx_enabled', enabled ? '1' : '0');
      localStorage.setItem('zoowood_sfx_vol', String(Math.round(this.volume * 100)));
    } catch {
      // ignore
    }
  }

  play(key: string) {
    if (!this.enabled || this.volume <= 0.01) return;
    if (!(key in AUDIO_FILES)) return;

    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < THROTTLE_MS) return;
    this.lastPlayed.set(key, now);

    if (!this.canPlayOgg) {
      this.playFallbackTone(key);
      return;
    }

    try {
      const pool = this.ensurePool(key);
      const idx = this.poolIdx.get(key) ?? 0;
      const el = pool[idx];
      this.poolIdx.set(key, (idx + 1) % pool.length);
      el.volume = this.volume;
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => this.playFallbackTone(key));
      }
    } catch {
      this.playFallbackTone(key);
    }
  }

  playRandomCardSlide() {
    const n = 1 + Math.floor(Math.random() * 3);
    this.play(`cardSlide${n}`);
  }

  playRandomCardPlace() {
    const n = 1 + Math.floor(Math.random() * 3);
    this.play(`cardPlace${n}`);
  }

  /** Lightweight WebAudio fallback for Safari or blocked OGG playback */
  private playFallbackTone(key: string) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.webAudioCtx) this.webAudioCtx = new Ctx();
      const ctx = this.webAudioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => undefined);
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      let freq = 440;
      let dur = 0.08;
      let type: OscillatorType = 'triangle';

      if (key.includes('error')) {
        freq = 190; dur = 0.16; type = 'sawtooth';
      } else if (key.includes('win') || key.includes('level') || key.includes('Bell')) {
        freq = 660; dur = 0.24; type = 'sine';
      } else if (key.includes('power') || key.includes('confirm') || key.includes('Coins')) {
        freq = 560; dur = 0.14; type = 'triangle';
      } else if (key.includes('die')) {
        freq = 320; dur = 0.07; type = 'square';
      } else if (key.includes('select') || key.includes('click')) {
        freq = 520; dur = 0.05; type = 'sine';
      }

      const t0 = ctx.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t0 + dur * 0.5);
      gain.gain.setValueAtTime(this.volume * 0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.start(t0);
      osc.stop(t0 + dur + 0.01);
    } catch {
      // ignore WebAudio failures
    }
  }
}

export const audio = new AudioManager();
