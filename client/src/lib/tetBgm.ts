import { TET_PLAYLIST, TET_VIDEO_ID, type TetTrack } from '@zoowood/shared';

const STORAGE_BGM_VOL = 'zoowood_bgm_vol';
const STORAGE_BGM_MUTE = 'zoowood_bgm_mute';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  mute: () => void;
  unMute: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          height: string;
          width: string;
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
          };
        },
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface BgmState {
  enabled: boolean;
  muted: boolean;
  volume: number;
  trackIndex: number;
  trackTitle: string;
  playing: boolean;
}

type Listener = (s: BgmState) => void;

class TetBgmManager {
  private player: YTPlayer | null = null;
  private ready = false;
  private initialized = false;
  private trackIndex = 0;
  private volume = 0.35;
  private muted = false;
  private playing = false;
  private ducked = false;
  private duckTimer: number | null = null;
  private checkTimer: number | null = null;
  private listeners: Set<Listener> = new Set();

  constructor() {
    this.trackIndex = Math.floor(Math.random() * TET_PLAYLIST.length);
    try {
      const v = localStorage.getItem(STORAGE_BGM_VOL);
      if (v !== null) this.volume = Math.max(0, Math.min(1, Number(v)));
      this.muted = localStorage.getItem(STORAGE_BGM_MUTE) === '1';
    } catch {
      // ignore
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    const state = this.getState();
    for (const fn of this.listeners) fn(state);
  }

  getCurrentTrack(): TetTrack {
    return TET_PLAYLIST[this.trackIndex] ?? TET_PLAYLIST[0];
  }

  getState(): BgmState {
    return {
      enabled: this.initialized,
      muted: this.muted,
      volume: this.volume,
      trackIndex: this.trackIndex,
      trackTitle: this.getCurrentTrack().title,
      playing: this.playing && !this.muted,
    };
  }

  unlockAndStart(): void {
    if (this.initialized) {
      if (this.ready && !this.muted && !this.playing) {
        this.playCurrent();
      }
      return;
    }
    this.initialized = true;
    this.loadApi();
  }

  private loadApi(): void {
    const mount = () => {
      let host = document.getElementById('zoowood-yt-bgm');
      if (!host) {
        host = document.createElement('div');
        host.id = 'zoowood-yt-bgm';
        host.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;pointer-events:none;opacity:0;';
        document.body.appendChild(host);
      }
      if (!window.YT?.Player) return;
      this.player = new window.YT.Player(host, {
        height: '1',
        width: '1',
        videoId: TET_VIDEO_ID,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          rel: 0,
          start: this.getCurrentTrack().startSeconds,
        },
        events: {
          onReady: () => {
            this.ready = true;
            this.applyVolume();
            if (!this.muted) this.playCurrent();
            this.startTrackWatcher();
          },
          onStateChange: (e) => {
            if (e.data === 0) this.shuffleNext();
            this.playing = e.data === 1;
            this.emit();
          },
        },
      });
    };

    if (window.YT?.Player) {
      mount();
      return;
    }

    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      mount();
    };

    if (!document.getElementById('zoowood-yt-script')) {
      const s = document.createElement('script');
      s.id = 'zoowood-yt-script';
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    }
  }

  private startTrackWatcher(): void {
    if (this.checkTimer !== null) window.clearInterval(this.checkTimer);
    this.checkTimer = window.setInterval(() => {
      if (!this.ready || !this.player || !this.playing || this.muted) return;
      const next = TET_PLAYLIST[this.trackIndex + 1];
      if (!next) return;
      try {
        const cur = this.player.getCurrentTime();
        if (cur >= next.startSeconds - 1) {
          this.shuffleNext();
        }
      } catch {
        // ignore
      }
    }, 1500);
  }

  private applyVolume(): void {
    if (!this.player || !this.ready) return;
    try {
      const effective = this.muted ? 0 : Math.round(this.volume * (this.ducked ? 28 : 100));
      if (this.muted) {
        this.player.mute();
      } else {
        this.player.unMute();
        this.player.setVolume(effective);
      }
    } catch {
      // ignore
    }
  }

  private playCurrent(): void {
    if (!this.player || !this.ready) return;
    try {
      this.player.seekTo(this.getCurrentTrack().startSeconds, true);
      this.player.playVideo();
      this.playing = true;
      this.applyVolume();
      this.emit();
    } catch {
      // ignore
    }
  }

  toggleMute(): void {
    this.unlockAndStart();
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_BGM_MUTE, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      try {
        this.player?.pauseVideo();
      } catch {
        // ignore
      }
      this.playing = false;
    } else if (this.ready) {
      this.playCurrent();
    }
    this.applyVolume();
    this.emit();
  }

  setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    try {
      localStorage.setItem(STORAGE_BGM_VOL, String(this.volume));
    } catch {
      // ignore
    }
    this.applyVolume();
    this.emit();
  }

  shuffleNext(): void {
    this.unlockAndStart();
    let next = this.trackIndex;
    if (TET_PLAYLIST.length > 1) {
      while (next === this.trackIndex) {
        next = Math.floor(Math.random() * TET_PLAYLIST.length);
      }
    }
    this.trackIndex = next;
    if (this.muted) {
      this.muted = false;
      try {
        localStorage.setItem(STORAGE_BGM_MUTE, '0');
      } catch {
        // ignore
      }
    }
    if (this.ready) {
      this.playCurrent();
    } else {
      this.emit();
    }
  }

  duck(durationMs = 2500): void {
    this.ducked = true;
    this.applyVolume();
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => {
      this.ducked = false;
      this.applyVolume();
    }, durationMs);
  }
}

export const tetBgm = new TetBgmManager();
