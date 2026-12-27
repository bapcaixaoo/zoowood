import {
  getValidApproaches,
  ZOO_CARD_MAP,
  type ApproachType,
  type EventEffectId,
  type GameStateSnapshot,
  type MatchEvent,
} from '@zoowood/shared';
import { create } from 'zustand';
import { fx2D } from '../fx/KenneyFx2DOverlay';
import { audio } from '../lib/audio';
import { getSavedAvatarId, getSavedName, getSessionId, getSocket, saveAvatarId, saveName } from '../lib/socket';
import type { CameraPreset, GraphicsQuality, HoveredGearInfo, ZooParkEngine } from '../scene/ZooParkEngine';

export interface EventBannerState {
  cardId: string;
  effect: EventEffectId;
  title: string;
  description: string;
  shielded: boolean;
}

interface GameStoreState {
  snapshot: GameStateSnapshot | null;
  connected: boolean;
  errorToast: string | null;
  sessionId: string;
  playerName: string;
  avatarId: string;
  roomInput: string;
  selectedHandIds: string[];
  selectedTargetSlot: number | null;
  selectedApproach: ApproachType | null;
  handSortMode: 'suit' | 'value';
  cameraMode: CameraPreset;
  graphicsQuality: GraphicsQuality;
  isAnimating: boolean;
  activeEventBanner: EventBannerState | null;
  hoveredGear: HoveredGearInfo | null;
  thumbnails: Record<string, string>;
  openModal: 'none' | 'rules' | 'chat' | 'bgm' | 'emotes';

  // Bridge
  engineRef: ZooParkEngine | null;
  setEngineRef: (e: ZooParkEngine | null) => void;
  setThumbnails: (m: Record<string, string>) => void;
  setHoveredGear: (info: HoveredGearInfo | null) => void;

  // Profile / Lobby
  setPlayerName: (name: string) => void;
  setAvatarId: (id: string) => void;
  setRoomInput: (code: string) => void;
  clearError: () => void;
  showError: (msg: string) => void;
  setOpenModal: (m: GameStoreState['openModal']) => void;

  // Selection & Controls
  toggleHandCard: (cardId: string) => void;
  clearSelection: () => void;
  selectTargetSlot: (slotIndex: number | null) => void;
  selectApproach: (a: ApproachType) => void;
  toggleSortMode: () => void;
  cycleCamera: () => void;
  setCameraMode: (c: CameraPreset) => void;
  toggleQuality: () => void;

  // Socket Actions
  initSocket: () => void;
  createRoom: () => void;
  joinRoom: (roomId: string) => void;
  updateLobbyProfile: (name?: string, avatarId?: string) => void;
  toggleReady: () => void;
  startGame: () => void;
  drawCard: (discardCardId?: string) => void;
  attemptCapture: () => void;
  useFreeGear: (gearCardId: string) => void;
  resolveRollGear: (action: 'reroll' | 'boost' | 'confirm', diceIndices?: number[]) => void;
  resolveFailChoice: (useRescue: boolean, discardCardId?: string) => void;
  resolveEventChoice: (cardId: string) => void;
  sendEmote: (emoteId: string) => void;
  sendChat: (text: string) => void;
  requestRematch: () => void;
  leaveToHome: () => void;
}

const QUALITY_KEY = 'zoowood_quality';

function loadQuality(): GraphicsQuality {
  try {
    return localStorage.getItem(QUALITY_KEY) === 'light' ? 'light' : 'high';
  } catch {
    return 'high';
  }
}

let lastProcessedSeq = 0;
let pacingQueue: MatchEvent[] = [];
let pacingRunning = false;
let initializedSocket = false;
let errorTimer: number | null = null;

function wait(ms: number): Promise<void> {
  return new Promise((r) => window.setTimeout(r, ms));
}

function gearEffectLabel(effect: string): string {
  if (effect === 'boost_plus2') return '+2 Điểm!';
  if (effect === 'reroll_2') return 'Tung Lại!';
  if (effect === 'draw_2_free') return '+2 Lá!';
  if (effect === 'rescue_boat') return 'Cứu Hộ!';
  return 'Kích Hoạt!';
}

async function runPacingQueue(get: () => GameStoreState, set: (partial: Partial<GameStoreState>) => void): Promise<void> {
  if (pacingRunning) return;
  pacingRunning = true;
  set({ isAnimating: true });

  try {
    while (pacingQueue.length > 0) {
      const ev = pacingQueue.shift()!;
      const st = get();
      const eng = st.engineRef;
      const mySeat = st.snapshot?.mySeat ?? 0;
      const sideOf = (seat: 0 | 1): 'my' | 'opp' => (seat === mySeat ? 'my' : 'opp');

      if (ev.type === 'game_started') {
        eng?.resetVictory();
        eng?.applyMode('match');
        audio.play('voReady', 0.85);
        await wait(350);
        audio.play('voGo', 0.85);
      } else if (ev.type === 'cards_drawn') {
        audio.playRandomCardSlide();
        fx2D.drawCardTrail();
        if (ev.luckyTreats > 0) {
          audio.play('coins', 0.85);
          eng?.playGearUsed(sideOf(ev.seat), 'Bánh Thưởng +2!');
        }
        await wait(240);
      } else if (ev.type === 'capture_attempt') {
        audio.playRandomCardPlace();
        const side = sideOf(ev.seat);
        if (eng) {
          await eng.showCenterTarget(ev.targetCardId);
          if (!ev.isReroll) {
            eng.playApproach(side, ev.approach);
            await wait(320);
          }
          eng.playDiceRoll(ev.dice, ev.rerolledIndices, ev.bonus > 0);
        }
        audio.playDiceRoll();
        await wait(950);
        const success = ev.total >= ev.threshold;
        eng?.triggerThresholdResult(success);
        await wait(220);
      } else if (ev.type === 'gear_used') {
        audio.play('voPowerUp', 0.9);
        audio.play('magic1', 0.8);
        eng?.playGearActivateAtRack(sideOf(ev.seat), ev.cardId, gearEffectLabel(ev.effect));
        await wait(440);
      } else if (ev.type === 'capture_success') {
        const side = sideOf(ev.seat);
        const def = ZOO_CARD_MAP[ev.cardId];
        if (ev.isGear) {
          audio.play('voPowerUp', 0.85);
          audio.play('magic1', 0.75);
          fx2D.burstCenter(false);
          if (eng) {
            await eng.playGearFlyToRack(side, ev.cardId);
            eng.hideDiceSoon(1100);
          }
          await wait(900);
        } else {
          if (ev.isLegendary) {
            audio.playLegendaryCapture();
            fx2D.burstCenter(true);
            fx2D.fireworks(3);
          } else {
            audio.play('voCorrect', 0.85);
            audio.play('confirm', 0.8);
            fx2D.burstCenter(false);
          }
          if (eng) {
            await eng.playCaptureArcToPen(side, ev.cardId, def?.vp ?? 0);
            eng.hideDiceSoon(1200);
          }
          await wait(ev.isLegendary ? 1300 : 980);
        }
      } else if (ev.type === 'capture_fail') {
        audio.play('voWrong', 0.8);
        audio.play('error', 0.7);
        if (eng) {
          eng.playCaptureFail(sideOf(ev.seat));
          eng.hideDiceSoon(1200);
        }
        await wait(650);
      } else if (ev.type === 'event_triggered') {
        audio.play('portal', 0.85);
        eng?.playEvent(ev.effect, 2800);
        fx2D.eventRain(ev.effect);
        const shielded = mySeat !== null && ev.shieldedSeats.includes(mySeat);
        set({
          activeEventBanner: {
            cardId: ev.cardId,
            effect: ev.effect,
            title: ev.title,
            description: ev.description,
            shielded,
          },
        });
        await wait(2650);
        set({ activeEventBanner: null });
      } else if (ev.type === 'emote') {
        audio.play('select', 0.65);
        eng?.showEmote(sideOf(ev.seat), ev.emoteId);
      } else if (ev.type === 'game_over') {
        const winnerSeat = ev.summary.winnerSeat;
        const winnerSide = winnerSeat === null ? null : sideOf(winnerSeat);
        eng?.triggerVictory(winnerSide);
        fx2D.fireworks(5);
        if (winnerSeat === null) audio.playVictory('tie');
        else if (winnerSeat === mySeat) audio.playVictory('win');
        else audio.playVictory('lose');
      }
    }
  } finally {
    pacingRunning = false;
    set({ isAnimating: false });
    const latest = get().snapshot;
    const eng = get().engineRef;
    if (latest && eng && latest.phase !== 'lobby') {
      const mySeat = latest.mySeat ?? 0;
      const myP = latest.players.find((p) => p.seat === mySeat);
      const oppP = latest.players.find((p) => p.seat !== mySeat);
      if (myP) {
        void eng.syncPenAnimals('my', myP.capturedAnimals);
        void eng.syncPenGear('my', myP.permanentGear, myP.oneTimeGear);
      }
      if (oppP) {
        void eng.syncPenAnimals('opp', oppP.capturedAnimals);
        void eng.syncPenGear('opp', oppP.permanentGear, oppP.oneTimeGear);
      }
    }
  }
}

function syncSceneFromSnapshot(eng: ZooParkEngine | null, snap: GameStateSnapshot, playerAvatarFallback: string): void {
  if (!eng) return;
  if (snap.phase === 'lobby') {
    eng.applyMode('lobby');
    const me = snap.mySeat !== null ? snap.players.find((p) => p.seat === snap.mySeat) : null;
    void eng.setLobbyAvatar(me?.avatarId || playerAvatarFallback);
    return;
  }

  eng.applyMode('match');
  const mySeat = snap.mySeat ?? 0;
  const myP = snap.players.find((p) => p.seat === mySeat) ?? null;
  const oppP = snap.players.find((p) => p.seat !== mySeat) ?? null;
  void eng.syncPlayerAvatars(
    myP ? { avatarId: myP.avatarId, name: myP.name } : null,
    oppP ? { avatarId: oppP.avatarId, name: oppP.name } : null,
  );
  if (!pacingRunning && pacingQueue.length === 0) {
    if (myP) {
      void eng.syncPenAnimals('my', myP.capturedAnimals);
      void eng.syncPenGear('my', myP.permanentGear, myP.oneTimeGear);
    }
    if (oppP) {
      void eng.syncPenAnimals('opp', oppP.capturedAnimals);
      void eng.syncPenGear('opp', oppP.permanentGear, oppP.oneTimeGear);
    }
  }
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  snapshot: null,
  connected: false,
  errorToast: null,
  sessionId: getSessionId(),
  playerName: getSavedName() || 'Khách Sở Thú',
  avatarId: getSavedAvatarId(),
  roomInput: '',
  selectedHandIds: [],
  selectedTargetSlot: null,
  selectedApproach: null,
  handSortMode: 'suit',
  cameraMode: 'overview',
  graphicsQuality: loadQuality(),
  isAnimating: false,
  activeEventBanner: null,
  hoveredGear: null,
  thumbnails: {},
  openModal: 'none',
  engineRef: null,

  setEngineRef: (e) => {
    set({ engineRef: e });
    if (e) {
      e.setQuality(get().graphicsQuality);
      const snap = get().snapshot;
      if (snap) syncSceneFromSnapshot(e, snap, get().avatarId);
      else void e.setLobbyAvatar(get().avatarId);
    }
  },

  setThumbnails: (m) => set((s) => ({ thumbnails: { ...s.thumbnails, ...m } })),
  setHoveredGear: (info) => set({ hoveredGear: info }),

  setPlayerName: (name) => {
    saveName(name);
    set({ playerName: name });
  },

  setAvatarId: (id) => {
    saveAvatarId(id);
    set({ avatarId: id });
    get().engineRef?.setLobbyAvatar(id);
  },

  setRoomInput: (code) => set({ roomInput: code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) }),

  clearError: () => set({ errorToast: null }),

  showError: (msg) => {
    audio.play('error', 0.65);
    set({ errorToast: msg });
    if (errorTimer !== null) window.clearTimeout(errorTimer);
    errorTimer = window.setTimeout(() => set({ errorToast: null }), 3400);
  },

  setOpenModal: (m) => {
    audio.play(m === 'none' ? 'close' : 'open', 0.6);
    set({ openModal: m });
  },

  toggleHandCard: (cardId) => {
    const { snapshot, selectedHandIds, selectedApproach } = get();
    if (!snapshot) return;
    audio.play('select', 0.55);
    const exists = selectedHandIds.includes(cardId);
    let next = exists
      ? selectedHandIds.filter((id) => id !== cardId)
      : selectedHandIds.length < 6
        ? [...selectedHandIds, cardId]
        : selectedHandIds;

    const cards = snapshot.myHand.filter((c) => next.includes(c.id));
    const valid = getValidApproaches(cards);
    const nextApproach =
      selectedApproach && valid.includes(selectedApproach)
        ? selectedApproach
        : valid[0] ?? null;

    if (!exists && valid.length > 0 && next.length >= 2) {
      fx2D.comboReadySparkle();
    }

    set({ selectedHandIds: next, selectedApproach: nextApproach });
  },

  clearSelection: () => set({ selectedHandIds: [], selectedApproach: null, selectedTargetSlot: null }),

  selectTargetSlot: (slotIndex) => {
    audio.play('click', 0.55);
    const cur = get().selectedTargetSlot;
    set({ selectedTargetSlot: cur === slotIndex ? null : slotIndex });
  },

  selectApproach: (a) => {
    audio.play('click', 0.55);
    set({ selectedApproach: a });
  },

  toggleSortMode: () => {
    audio.play('cardSlide1', 0.55);
    set((s) => ({ handSortMode: s.handSortMode === 'suit' ? 'value' : 'suit' }));
  },

  cycleCamera: () => {
    const order: CameraPreset[] = ['overview', 'my_pen', 'opp_pen'];
    const cur = get().cameraMode;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    get().setCameraMode(next);
  },

  setCameraMode: (c) => {
    audio.play('click', 0.5);
    set({ cameraMode: c });
    get().engineRef?.setCameraPreset(c);
  },

  toggleQuality: () => {
    const next: GraphicsQuality = get().graphicsQuality === 'high' ? 'light' : 'high';
    try {
      localStorage.setItem(QUALITY_KEY, next);
    } catch {
      // ignore
    }
    set({ graphicsQuality: next });
    get().engineRef?.setQuality(next);
  },

  initSocket: () => {
    if (initializedSocket) return;
    initializedSocket = true;
    const socket = getSocket();

    socket.off('connect');
    socket.off('disconnect');
    socket.off('game:state');

    socket.on('connect', () => {
      set({ connected: true });
      const match = window.location.pathname.match(/^\/r\/([A-Za-z0-9]{4,8})$/);
      if (match) {
        get().joinRoom(match[1].toUpperCase());
      }
    });

    socket.on('disconnect', () => set({ connected: false }));

    socket.on('game:state', (snap: GameStateSnapshot) => {
      const prevSnap = get().snapshot;
      const roomChanged = prevSnap?.roomId !== snap.roomId;
      if (roomChanged) {
        lastProcessedSeq = 0;
        pacingQueue = [];
        set({ selectedHandIds: [], selectedTargetSlot: null, selectedApproach: null, activeEventBanner: null, hoveredGear: null });
        if (window.location.pathname !== `/r/${snap.roomId}`) {
          window.history.replaceState({}, '', `/r/${snap.roomId}`);
        }
      }

      const handSet = new Set(snap.myHand.map((c) => c.id));
      const keptSelected = get().selectedHandIds.filter((id) => handSet.has(id));
      const validSlot =
        get().selectedTargetSlot !== null && snap.board[get().selectedTargetSlot!] !== null
          ? get().selectedTargetSlot
          : null;

      set({
        snapshot: snap,
        selectedHandIds: keptSelected,
        selectedTargetSlot: validSlot,
      });

      const eng = get().engineRef;
      const mySeat = snap.mySeat ?? 0;
      const sideOf = (seat: 0 | 1): 'my' | 'opp' => (seat === mySeat ? 'my' : 'opp');

      // 1. Identify & enqueue fresh events BEFORE syncing pens (prevents static+flying duplicate!)
      const fresh = snap.events.filter((e) => e.seq > lastProcessedSeq);
      const shouldSkipBacklog = roomChanged && snap.phase === 'playing' && fresh.length > 3;

      if (fresh.length > 0) {
        if (shouldSkipBacklog) {
          lastProcessedSeq = snap.eventSeq;
        } else {
          lastProcessedSeq = fresh[fresh.length - 1].seq;
          for (const ev of fresh) {
            if (ev.type === 'capture_success' && !ev.isGear) {
              eng?.markFlyingCard(sideOf(ev.seat), ev.cardId);
            }
          }
          pacingQueue.push(...fresh);
        }
      }

      // 2. Sync scene (avatars always exact; pens/gears only when idle or excluding flying card)
      syncSceneFromSnapshot(eng, snap, get().avatarId);

      // 3. Kick off pacing queue
      if (fresh.length > 0 && !shouldSkipBacklog) {
        void runPacingQueue(get, set);
      }
    });
  },

  createRoom: () => {
    const { sessionId, playerName, avatarId } = get();
    saveName(playerName);
    saveAvatarId(avatarId);
    audio.play('click', 0.7);
    getSocket().emit(
      'room:create',
      { sessionId, name: playerName.trim() || 'Khách Sở Thú', avatarId },
      (res: { ok: boolean; error?: string; roomId?: string }) => {
        if (!res.ok) get().showError(res.error || 'Không tạo được phòng.');
        else if (res.roomId) window.history.replaceState({}, '', `/r/${res.roomId}`);
      },
    );
  },

  joinRoom: (roomId) => {
    const code = roomId.trim().toUpperCase();
    if (!code) return get().showError('Vui lòng nhập mã phòng.');
    const { sessionId, playerName, avatarId } = get();
    saveName(playerName);
    saveAvatarId(avatarId);
    audio.play('click', 0.7);
    getSocket().emit(
      'room:join',
      { roomId: code, sessionId, name: playerName.trim() || 'Khách Sở Thú', avatarId },
      (res: { ok: boolean; error?: string; roomId?: string }) => {
        if (!res.ok) get().showError(res.error || 'Không thể vào phòng.');
        else if (res.roomId) window.history.replaceState({}, '', `/r/${res.roomId}`);
      },
    );
  },

  updateLobbyProfile: (name, avatarId) => {
    if (name !== undefined) get().setPlayerName(name);
    if (avatarId !== undefined) get().setAvatarId(avatarId);
    const snap = get().snapshot;
    if (!snap || snap.phase !== 'lobby') return;
    getSocket().emit('room:profile', { name, avatarId }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không cập nhật được.');
    });
  },

  toggleReady: () => {
    const snap = get().snapshot;
    if (!snap || snap.mySeat === null) return;
    const me = snap.players.find((p) => p.seat === snap.mySeat);
    if (!me) return;
    audio.play('select', 0.7);
    getSocket().emit('room:ready', { ready: !me.ready }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không thể đổi trạng thái.');
    });
  },

  startGame: () => {
    audio.play('confirm', 0.8);
    getSocket().emit('room:start', {}, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Chưa thể bắt đầu trận đấu.');
    });
  },

  drawCard: (discardCardId) => {
    if (get().isAnimating) return;
    audio.playRandomCardSlide();
    getSocket().emit('game:draw', { discardCardId }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không thể rút bài.');
      else get().clearSelection();
    });
  },

  attemptCapture: () => {
    const { isAnimating, snapshot, selectedHandIds, selectedTargetSlot, selectedApproach } = get();
    if (isAnimating || !snapshot) return;
    if (selectedTargetSlot === null) return get().showError('Hãy chọn 1 lá Sở Thú mục tiêu.');
    if (selectedHandIds.length === 0) return get().showError('Hãy chọn ít nhất 1 lá bài Chăm Sóc.');
    const cards = snapshot.myHand.filter((c) => selectedHandIds.includes(c.id));
    const valid = getValidApproaches(cards);
    const approach = selectedApproach && valid.includes(selectedApproach) ? selectedApproach : valid[0];
    if (!approach) return get().showError('Tổ hợp bài chưa hợp lệ (Sảnh / Cùng số / Đồng chất).');

    const targetId = snapshot.board[selectedTargetSlot];
    if (!targetId || !ZOO_CARD_MAP[targetId]?.thresholds) {
      return get().showError('Mục tiêu không hợp lệ.');
    }

    getSocket().emit(
      'game:capture',
      { slotIndex: selectedTargetSlot, approach, cardIds: selectedHandIds },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) get().showError(res.error || 'Không thể tương tác.');
        else get().clearSelection();
      },
    );
  },

  useFreeGear: (gearCardId) => {
    if (get().isAnimating) return;
    getSocket().emit('game:free_gear', { gearCardId }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không dùng được trang bị.');
    });
  },

  resolveRollGear: (action, diceIndices) => {
    getSocket().emit(
      'game:roll_gear',
      { action, diceIndices },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) get().showError(res.error || 'Không xử lý được trang bị.');
      },
    );
  },

  resolveFailChoice: (useRescue, discardCardId) => {
    getSocket().emit(
      'game:fail_choice',
      { useRescue, discardCardId },
      (res: { ok: boolean; error?: string }) => {
        if (!res.ok) get().showError(res.error || 'Không xử lý được lựa chọn.');
      },
    );
  },

  resolveEventChoice: (cardId) => {
    getSocket().emit('game:event_choice', { cardId }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không gửi được lựa chọn sự kiện.');
    });
  },

  sendEmote: (emoteId) => {
    getSocket().emit('game:emote', { emoteId }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không gửi được biểu cảm.');
    });
    set({ openModal: 'none' });
  },

  sendChat: (text) => {
    if (!text.trim()) return;
    getSocket().emit('game:chat', { text }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không gửi được tin nhắn.');
    });
  },

  requestRematch: () => {
    audio.play('confirm', 0.8);
    getSocket().emit('game:rematch', {}, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) get().showError(res.error || 'Không thể đấu lại.');
    });
  },

  leaveToHome: () => {
    window.history.replaceState({}, '', '/');
    window.location.href = '/';
  },
}));
