import { tetBgm } from './tetBgm';

const STORAGE_SFX_VOL = 'zoowood_sfx_vol';
const STORAGE_SFX_MUTE = 'zoowood_sfx_mute';

const SFX_FILES = {
  click: '/assets/audio/click1.ogg',
  hover: '/assets/audio/rollover1.ogg',
  select: '/assets/audio/select_004.ogg',
  confirm: '/assets/audio/confirmation_002.ogg',
  error: '/assets/audio/error_004.ogg',
  open: '/assets/audio/maximize_006.ogg',
  close: '/assets/audio/minimize_004.ogg',
  question: '/assets/audio/question_002.ogg',
  tick: '/assets/audio/tick_002.ogg',
  cardSlide1: '/assets/audio/cardSlide1.ogg',
  cardSlide2: '/assets/audio/cardSlide2.ogg',
  cardSlide3: '/assets/audio/cardSlide3.ogg',
  cardPlace1: '/assets/audio/cardPlace1.ogg',
  cardPlace2: '/assets/audio/cardPlace2.ogg',
  cardPlace3: '/assets/audio/cardPlace3.ogg',
  dieShuffle: '/assets/audio/dieShuffle1.ogg',
  dieThrow1: '/assets/audio/dieThrow1.ogg',
  dieThrow2: '/assets/audio/dieThrow2.ogg',
  chips: '/assets/audio/chipsCollide1.ogg',
  bookFlip1: '/assets/audio/bookFlip1.ogg',
  bookFlip2: '/assets/audio/bookFlip2.ogg',
  coins: '/assets/audio/handleCoins.ogg',
  bell: '/assets/audio/impactBell_heavy_001.ogg',
  magic1: '/assets/audio/forceField_000.ogg',
  magic2: '/assets/audio/forceField_002.ogg',
  laser: '/assets/audio/laserRetro_001.ogg',
  portal: '/assets/audio/doorOpen_000.ogg',
  voReady: '/assets/audio/ready.ogg',
  voGo: '/assets/audio/go.ogg',
  voPowerUp: '/assets/audio/power_up.ogg',
  voLevelUp: '/assets/audio/level_up.ogg',
  voHurry: '/assets/audio/hurry_up.ogg',
  voCorrect: '/assets/audio/correct.ogg',
  voWrong: '/assets/audio/wrong.ogg',
  voCongrats: '/assets/audio/congratulations.ogg',
  voWin: '/assets/audio/you_win.ogg',
  voLose: '/assets/audio/you_lose.ogg',
  voTie: '/assets/audio/its_a_tie.ogg',
} as const;

export type SfxKey = keyof typeof SFX_FILES;

class AudioManager {
  private pools: Map<string, HTMLAudioElement[]> = new Map();
  private lastPlayed: Map<string, number> = new Map();
  private audioCtx: AudioContext | null = null;
  private volume = 0.7;
  private muted = false;

  constructor() {
    try {
      const v = localStorage.getItem(STORAGE_SFX_VOL);
      if (v !== null) this.volume = Math.max(0, Math.min(1, Number(v)));
      this.muted = localStorage.getItem(STORAGE_SFX_MUTE) === '1';
    } catch {
      // ignore storage errors
    }
  }

  getVolume(): number {
    return this.volume;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(STORAGE_SFX_VOL, String(this.volume));
    } catch {
      // ignore
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    try {
      localStorage.setItem(STORAGE_SFX_MUTE, m ? '1' : '0');
    } catch {
      // ignore
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getOrCreatePool(src: string): HTMLAudioElement[] {
    let pool = this.pools.get(src);
    if (!pool) {
      pool = [];
      for (let i = 0; i < 3; i++) {
        const el = new Audio(src);
        el.preload = 'auto';
        pool.push(el);
      }
      this.pools.set(src, pool);
    }
    return pool;
  }

  private playFallbackTone(freq = 520, duration = 0.08): void {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      if (this.audioCtx.state === 'suspended') void this.audioCtx.resume();
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = this.volume * 0.14;
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.stop(this.audioCtx.currentTime + duration);
    } catch {
      // ignore
    }
  }

  play(key: SfxKey, volumeScale = 1): void {
    if (this.muted || this.volume <= 0.01) return;
    const now = performance.now();
    const prev = this.lastPlayed.get(key) ?? 0;
    if (now - prev < 50) return; // 50ms throttle
    this.lastPlayed.set(key, now);

    const src = SFX_FILES[key];
    try {
      const pool = this.getOrCreatePool(src);
      const free = pool.find((a) => a.paused || a.ended) ?? pool[0];
      free.currentTime = 0;
      free.volume = Math.max(0, Math.min(1, this.volume * volumeScale));
      const p = free.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          this.playFallbackTone(key.startsWith('vo') ? 660 : 480, 0.07);
        });
      }
    } catch {
      this.playFallbackTone(480, 0.07);
    }
  }

  playRandomCardSlide(): void {
    const pick: SfxKey[] = ['cardSlide1', 'cardSlide2', 'cardSlide3'];
    this.play(pick[Math.floor(Math.random() * pick.length)], 0.75);
  }

  playRandomCardPlace(): void {
    const pick: SfxKey[] = ['cardPlace1', 'cardPlace2', 'cardPlace3'];
    this.play(pick[Math.floor(Math.random() * pick.length)], 0.8);
  }

  playDiceRoll(): void {
    this.play('dieShuffle', 0.75);
    window.setTimeout(() => {
      this.play(Math.random() < 0.5 ? 'dieThrow1' : 'dieThrow2', 0.9);
    }, 120);
  }

  playLegendaryCapture(): void {
    tetBgm.duck(3200);
    this.play('bell', 0.95);
    this.play('magic2', 0.8);
    window.setTimeout(() => this.play('voLevelUp', 0.95), 260);
  }

  playVictory(outcome: 'win' | 'lose' | 'tie'): void {
    tetBgm.duck(4500);
    if (outcome === 'win') {
      this.play('voWin', 0.95);
      window.setTimeout(() => this.play('voCongrats', 0.9), 1100);
    } else if (outcome === 'lose') {
      this.play('voLose', 0.95);
    } else {
      this.play('voTie', 0.95);
    }
  }
}

export const audio = new AudioManager();
