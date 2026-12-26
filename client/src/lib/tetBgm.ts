import { TET_BGM_TRACKS, YOUTUBE_TET_VIDEO_ID } from '@zoowood/shared';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (vol: number) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          height: string | number;
          width: string | number;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface BgmSnapshot {
  enabled: boolean;
  volume: number;
  currentTrackIndex: number;
  isPlaying: boolean;
  isReady: boolean;
  userInteracted: boolean;
}

type Listener = (snap: BgmSnapshot) => void;

const STORAGE_ENABLED = 'zoowood_bgm_enabled';
const STORAGE_VOLUME = 'zoowood_bgm_vol';

function pickRandomOther(currentIdx: number): number {
  if (TET_BGM_TRACKS.length <= 1) return 0;
  let next = Math.floor(Math.random() * TET_BGM_TRACKS.length);
  if (next === currentIdx) {
    next = (next + 1 + Math.floor(Math.random() * (TET_BGM_TRACKS.length - 1))) % TET_BGM_TRACKS.length;
  }
  return next;
}

class TetBgmController {
  private player: YTPlayer | null = null;
  private loadingScript = false;
  private boundaryTimer: number | null = null;
  private duckTimer: number | null = null;
  private listeners = new Set<Listener>();

  private state: BgmSnapshot = {
    enabled: true,
    volume: 42,
    currentTrackIndex: Math.floor(Math.random() * TET_BGM_TRACKS.length),
    isPlaying: false,
    isReady: false,
    userInteracted: false,
  };

  constructor() {
    try {
      const savedEnabled = localStorage.getItem(STORAGE_ENABLED);
      const savedVol = localStorage.getItem(STORAGE_VOLUME);
      if (savedEnabled !== null) this.state.enabled = savedEnabled === '1';
      if (savedVol !== null) {
        this.state.volume = Math.max(0, Math.min(100, Number(savedVol)));
      }
    } catch {
      // ignore
    }
  }

  getSnapshot(): BgmSnapshot {
    return { ...this.state };
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) fn(snap);
  }

  private persist() {
    try {
      localStorage.setItem(STORAGE_ENABLED, this.state.enabled ? '1' : '0');
      localStorage.setItem(STORAGE_VOLUME, String(Math.round(this.state.volume)));
    } catch {
      // ignore
    }
  }

  /** Must be called on user's first click/tap so browser autoplay allows playback */
  unlockAndMaybeStart() {
    if (this.state.userInteracted) return;
    this.state.userInteracted = true;
    this.emit();
    if (this.state.enabled) {
      this.ensurePlayer(() => {
        this.playTrack(this.state.currentTrackIndex);
      });
    }
  }

  private ensurePlayer(onReadyCallback?: () => void) {
    if (this.state.isReady && this.player) {
      onReadyCallback?.();
      return;
    }

    if (typeof document === 'undefined') return;
    let host = document.getElementById('zoowood-yt-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'zoowood-yt-host';
      host.style.position = 'fixed';
      host.style.left = '-9999px';
      host.style.top = '-9999px';
      host.style.width = '1px';
      host.style.height = '1px';
      host.style.pointerEvents = 'none';
      host.style.opacity = '0';
      document.body.appendChild(host);
    }

    const create = () => {
      if (this.player || !window.YT?.Player) return;
      const mount = document.createElement('div');
      mount.id = 'zoowood-yt-player';
      host!.innerHTML = '';
      host!.appendChild(mount);

      this.player = new window.YT.Player(mount, {
        height: 1,
        width: 1,
        videoId: YOUTUBE_TET_VIDEO_ID,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          start: TET_BGM_TRACKS[this.state.currentTrackIndex]?.startSeconds ?? 0,
        },
        events: {
          onReady: () => {
            this.state.isReady = true;
            this.player?.setVolume(this.state.volume);
            this.startBoundaryCheck();
            this.emit();
            onReadyCallback?.();
          },
          onStateChange: (e) => {
            // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
            if (e.data === 1) {
              this.state.isPlaying = true;
              this.emit();
            } else if (e.data === 2) {
              this.state.isPlaying = false;
              this.emit();
            } else if (e.data === 0) {
              this.shuffleNext();
            }
          },
          onError: () => {
            this.state.isPlaying = false;
            this.emit();
          },
        },
      });
    };

    if (window.YT?.Player) {
      create();
      return;
    }

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      create();
    };

    if (!this.loadingScript) {
      this.loadingScript = true;
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  }

  private startBoundaryCheck() {
    if (this.boundaryTimer !== null) return;
    // Lightweight 4s poll — never runs on render loop
    this.boundaryTimer = window.setInterval(() => {
      if (!this.player || !this.state.isPlaying || !this.state.enabled) return;
      try {
        const cur = this.player.getCurrentTime();
        const idx = this.state.currentTrackIndex;
        const nextTrack = TET_BGM_TRACKS[idx + 1];
        const endSec = nextTrack ? nextTrack.startSeconds : 3260;
        if (cur >= endSec - 1.5) {
          this.shuffleNext();
        }
      } catch {
        // ignore transient iframe state
      }
    }, 4000);
  }

  private playTrack(index: number) {
    const safeIdx = ((index % TET_BGM_TRACKS.length) + TET_BGM_TRACKS.length) % TET_BGM_TRACKS.length;
    this.state.currentTrackIndex = safeIdx;
    const startSec = TET_BGM_TRACKS[safeIdx].startSeconds;
    this.emit();

    if (!this.player || !this.state.isReady) {
      this.ensurePlayer(() => this.playTrack(safeIdx));
      return;
    }
    try {
      this.player.setVolume(this.state.volume);
      this.player.seekTo(startSec, true);
      this.player.playVideo();
      this.state.isPlaying = true;
      this.emit();
    } catch {
      // ignore
    }
  }

  toggleMute() {
    this.state.userInteracted = true;
    this.state.enabled = !this.state.enabled;
    this.persist();

    if (this.state.enabled) {
      this.ensurePlayer(() => {
        this.playTrack(this.state.currentTrackIndex);
      });
    } else {
      try {
        this.player?.pauseVideo();
      } catch {
        // ignore
      }
      this.state.isPlaying = false;
    }
    this.emit();
  }

  shuffleNext() {
    this.state.userInteracted = true;
    const nextIdx = pickRandomOther(this.state.currentTrackIndex);
    if (!this.state.enabled) {
      this.state.enabled = true;
      this.persist();
    }
    this.playTrack(nextIdx);
  }

  setVolume(vol0to100: number) {
    const clamped = Math.max(0, Math.min(100, Math.round(vol0to100)));
    this.state.volume = clamped;
    this.persist();
    try {
      this.player?.setVolume(clamped);
    } catch {
      // ignore
    }
    this.emit();
  }

  /** Temporarily lower BGM during Legendary capture or Victory celebration */
  duck(durationMs = 3500) {
    if (!this.player || !this.state.isPlaying || !this.state.enabled) return;
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    try {
      this.player.setVolume(Math.round(this.state.volume * 0.25));
    } catch {
      // ignore
    }
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      try {
        this.player?.setVolume(this.state.volume);
      } catch {
        // ignore
      }
    }, durationMs);
  }
}

export const tetBgm = new TetBgmController();
