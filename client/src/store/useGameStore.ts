import { create } from 'zustand';
import type {
  Approach,
  EmotePayload,
  PlayerProfile,
  SanitizedGameState,
} from '@zoowood/shared';
import { audio } from '../lib/audio';

const STORAGE_PROFILE = 'zoowood_profile_v1';
const STORAGE_GFX = 'zoowood_gfx_mode';
const STORAGE_SESSION = 'zoowood_session_token';

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed.name && parsed.colorId && parsed.avatar) {
        return {
          name: parsed.name.slice(0, 20),
          colorId: parsed.colorId,
          avatar: parsed.avatar,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    name: `Khách ${Math.floor(100 + Math.random() * 899)}`,
    colorId: 'coral',
    avatar: 'animal-fox',
  };
}

function loadSessionToken(): string | undefined {
  try {
    return sessionStorage.getItem(STORAGE_SESSION) || undefined;
  } catch {
    return undefined;
  }
}

function loadGraphicsMode(): 'pretty' | 'lite' {
  try {
    const v = localStorage.getItem(STORAGE_GFX);
    return v === 'lite' ? 'lite' : 'pretty';
  } catch {
    return 'pretty';
  }
}

function loadSfxConfig(): { enabled: boolean; volume: number } {
  try {
    const en = localStorage.getItem('zoowood_sfx_enabled');
    const vol = localStorage.getItem('zoowood_sfx_vol');
    return {
      enabled: en !== null ? en === '1' : true,
      volume: vol !== null ? Math.max(0, Math.min(100, Number(vol))) : 70,
    };
  } catch {
    return { enabled: true, volume: 70 };
  }
}

export interface FloatingEmote extends EmotePayload {
  expiresAt: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'error' | 'success';
}

interface GameStoreState {
  connected: boolean;
  playerId: string | null;
  sessionToken: string | undefined;
  profile: PlayerProfile;
  gameState: SanitizedGameState | null;

  // UI selection & controls
  selectedCardIds: string[];
  selectedTargetSlot: number | null;
  approachOverride: Approach | null;
  sortMode: 'color' | 'number';
  actionLocked: boolean;
  graphicsMode: 'pretty' | 'lite';
  sfxEnabled: boolean;
  sfxVolume: number;

  // Modals / Drawers / Popovers
  rulesOpen: boolean;
  chatOpen: boolean;
  bgmPopoverOpen: boolean;
  unreadChatCount: number;

  // Ephemeral feedback
  floatingEmotes: FloatingEmote[];
  toast: ToastMessage | null;

  // Actions
  setConnected: (v: boolean) => void;
  setIdentity: (playerId: string, sessionToken: string) => void;
  setProfile: (partial: Partial<PlayerProfile>) => void;
  setGameState: (state: SanitizedGameState | null) => void;

  toggleSelectCard: (cardId: string) => void;
  clearSelection: () => void;
  setTargetSlot: (slot: number | null) => void;
  setApproachOverride: (a: Approach | null) => void;
  toggleSortMode: () => void;
  setActionLocked: (locked: boolean) => void;
  setGraphicsMode: (mode: 'pretty' | 'lite') => void;
  setSfx: (enabled: boolean, volume: number) => void;

  setRulesOpen: (open: boolean) => void;
  setChatOpen: (open: boolean) => void;
  setBgmPopoverOpen: (open: boolean) => void;
  closeAllOverlays: () => boolean;

  pushEmote: (emote: EmotePayload) => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  clearToast: () => void;
}

let toastTimer: number | null = null;
const sfxInit = loadSfxConfig();

export const useGameStore = create<GameStoreState>((set, get) => ({
  connected: false,
  playerId: null,
  sessionToken: loadSessionToken(),
  profile: loadProfile(),
  gameState: null,

  selectedCardIds: [],
  selectedTargetSlot: null,
  approachOverride: null,
  sortMode: 'color',
  actionLocked: false,
  graphicsMode: loadGraphicsMode(),
  sfxEnabled: sfxInit.enabled,
  sfxVolume: sfxInit.volume,

  rulesOpen: false,
  chatOpen: false,
  bgmPopoverOpen: false,
  unreadChatCount: 0,

  floatingEmotes: [],
  toast: null,

  setConnected: (v) => set({ connected: v }),

  setIdentity: (playerId, sessionToken) => {
    try {
      sessionStorage.setItem(STORAGE_SESSION, sessionToken);
    } catch {
      // ignore
    }
    set({ playerId, sessionToken });
  },

  setProfile: (partial) => {
    const next = { ...get().profile, ...partial };
    try {
      localStorage.setItem(STORAGE_PROFILE, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ profile: next });
  },

  setGameState: (next) => {
    const prev = get().gameState;
    let unread = get().unreadChatCount;
    if (next && !get().chatOpen && prev) {
      const prevIds = new Set(prev.logs.map((l) => l.id));
      const newChats = next.logs.filter((l) => l.kind === 'chat' && !prevIds.has(l.id));
      unread += newChats.length;
    }

    // Clear stale card selections that are no longer in player's hand
    const pid = get().playerId;
    const me = next?.players.find((p) => p.id === pid);
    let selectedCardIds = get().selectedCardIds;
    if (me?.hand) {
      const handSet = new Set(me.hand.map((c) => c.id));
      selectedCardIds = selectedCardIds.filter((id) => handSet.has(id));
    } else if (!next) {
      selectedCardIds = [];
    }

    // Clear invalid target slot
    let selectedTargetSlot = get().selectedTargetSlot;
    if (
      selectedTargetSlot !== null &&
      (!next || !next.landscape[selectedTargetSlot])
    ) {
      selectedTargetSlot = null;
    }

    // Unlock action lock automatically when phase transitions or turn advances
    const unlocked =
      !prev ||
      !next ||
      prev.phase !== next.phase ||
      prev.turnNumber !== next.turnNumber ||
      prev.activeCapture?.total !== next.activeCapture?.total;

    set({
      gameState: next,
      unreadChatCount: unread,
      selectedCardIds,
      selectedTargetSlot,
      actionLocked: unlocked ? false : get().actionLocked,
      ...(next?.phase !== 'playing' ? { approachOverride: null } : {}),
    });
  },

  toggleSelectCard: (cardId) => {
    const curr = get().selectedCardIds;
    if (curr.includes(cardId)) {
      set({
        selectedCardIds: curr.filter((id) => id !== cardId),
        approachOverride: null,
      });
    } else if (curr.length < 6) {
      set({
        selectedCardIds: [...curr, cardId],
        approachOverride: null,
      });
    }
  },

  clearSelection: () =>
    set({ selectedCardIds: [], selectedTargetSlot: null, approachOverride: null }),

  setTargetSlot: (slot) => set({ selectedTargetSlot: slot, approachOverride: null }),

  setApproachOverride: (a) => set({ approachOverride: a }),

  toggleSortMode: () =>
    set((s) => ({ sortMode: s.sortMode === 'color' ? 'number' : 'color' })),

  setActionLocked: (locked) => set({ actionLocked: locked }),

  setGraphicsMode: (mode) => {
    try {
      localStorage.setItem(STORAGE_GFX, mode);
    } catch {
      // ignore
    }
    set({ graphicsMode: mode });
  },

  setSfx: (enabled, volume) => {
    audio.setConfig(enabled, volume);
    set({ sfxEnabled: enabled, sfxVolume: volume });
  },

  setRulesOpen: (open) => set({ rulesOpen: open, ...(open ? { bgmPopoverOpen: false } : {}) }),

  setChatOpen: (open) =>
    set({
      chatOpen: open,
      ...(open ? { unreadChatCount: 0, bgmPopoverOpen: false } : {}),
    }),

  setBgmPopoverOpen: (open) => set({ bgmPopoverOpen: open }),

  closeAllOverlays: () => {
    const s = get();
    if (s.rulesOpen || s.chatOpen || s.bgmPopoverOpen) {
      set({ rulesOpen: false, chatOpen: false, bgmPopoverOpen: false });
      return true;
    }
    return false;
  },

  pushEmote: (emote) => {
    const item: FloatingEmote = { ...emote, expiresAt: Date.now() + 2400 };
    set((s) => ({
      floatingEmotes: [...s.floatingEmotes.filter((e) => e.expiresAt > Date.now()), item],
    }));
    window.setTimeout(() => {
      set((s) => ({
        floatingEmotes: s.floatingEmotes.filter((e) => e.id !== emote.id),
      }));
    }, 2500);
  },

  showToast: (text, tone = 'info') => {
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    set({ toast: { id: `${Date.now()}`, text, tone } });
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      set({ toast: null });
    }, 2800);
  },

  clearToast: () => set({ toast: null }),
}));
