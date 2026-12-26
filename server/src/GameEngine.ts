import {
  APPROACH_META,
  CARE_COLOR_ORDER,
  DICE_FACES,
  ZOO_CARDS,
  calculateFinalScores,
  getHandLimit,
  getPermanentBonus,
  getValidApproaches,
  hasEventImmunity,
  isNormalCard,
  type ActionResult,
  type ActiveCaptureState,
  type ActiveEventState,
  type Approach,
  type CareCard,
  type ChatLogEntry,
  type FxCue,
  type GamePhase,
  type PlayerPublicView,
  type SanitizedGameState,
  type ScoreSummary,
  type ZooCardDef,
} from '@zoowood/shared';

const TURN_DURATION_MS = 60_000;
const ROLL_ANIMATION_MS = 1_100;
const SUCCESS_PAUSE_MS = 950;
const LEGENDARY_CELEBRATION_MS = 2_000;
const DECISION_DURATION_MS = 25_000;
const FAIL_DISCARD_DURATION_MS = 20_000;
const EVENT_PROMPT_DURATION_MS = 25_000;
const EVENT_BANNER_MS = 1_700;
const MAX_LOGS = 60;

export interface InternalPlayer {
  id: string;
  sessionToken: string;
  socketId: string | null;
  name: string;
  colorId: string;
  avatar: string;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  hand: CareCard[];
  capturedAnimals: ZooCardDef[];
  gears: ZooCardDef[];
}

export interface EngineCallbacks {
  onStateChange: () => void;
  onFxCue: (cue: FxCue) => void;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function rollDie(): number {
  return DICE_FACES[Math.floor(Math.random() * DICE_FACES.length)];
}

function createCareDeck(): CareCard[] {
  const deck: CareCard[] = [];
  for (const color of CARE_COLOR_ORDER) {
    for (let value = 1; value <= 12; value++) {
      deck.push({
        id: `care_${color}_${value}`,
        kind: 'normal',
        color,
        value,
      });
    }
  }
  for (let i = 1; i <= 4; i++) {
    deck.push({
      id: `care_lucky_${i}`,
      kind: 'lucky_treat',
    });
  }
  return shuffle(deck);
}

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export class GameEngine {
  readonly roomId: string;
  phase: GamePhase = 'lobby';
  players: InternalPlayer[] = [];
  currentTurnIndex = 0;
  turnNumber = 1;
  turnDeadline: number | null = null;
  pausedRemainingMs: number | null = null;

  landscape: (ZooCardDef | null)[] = [null, null, null, null, null];
  zooDeck: ZooCardDef[] = [];
  zooDiscard: ZooCardDef[] = [];
  careDeck: CareCard[] = [];
  careDiscard: CareCard[] = [];
  careDeckReshuffles = 0;
  finalTurnTriggered = false;

  activeCapture: ActiveCaptureState | null = null;
  activeEvent: ActiveEventState | null = null;
  eventChoices: Map<string, string> = new Map();
  pendingRefillSlots: number[] = [];
  scoreSummary: ScoreSummary | null = null;
  logs: ChatLogEntry[] = [];
  lastLuckyTreatPlayerId: string | null = null;
  finishedAt: number | null = null;

  private timers = new Set<NodeJS.Timeout>();
  private turnTimer: NodeJS.Timeout | null = null;
  private callbacks: EngineCallbacks;

  constructor(roomId: string, callbacks: EngineCallbacks) {
    this.roomId = roomId;
    this.callbacks = callbacks;
  }

  private schedule(fn: () => void, ms: number): NodeJS.Timeout {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
    return t;
  }

  private cancelTimer(t: NodeJS.Timeout | null) {
    if (!t) return;
    clearTimeout(t);
    this.timers.delete(t);
  }

  clearAllTimers() {
    for (const t of this.timers) {
      clearTimeout(t);
    }
    this.timers.clear();
    this.turnTimer = null;
  }

  addLog(entry: Omit<ChatLogEntry, 'id' | 'ts'>) {
    this.logs.push({
      ...entry,
      id: nextUid('log'),
      ts: Date.now(),
    });
    if (this.logs.length > MAX_LOGS) {
      this.logs.splice(0, this.logs.length - MAX_LOGS);
    }
  }

  private emitState() {
    this.callbacks.onStateChange();
  }

  private emitFx(cue: Omit<FxCue, 'id'>) {
    this.callbacks.onFxCue({ ...cue, id: nextUid('fx') });
  }

  private getCurrentPlayer(): InternalPlayer | null {
    return this.players[this.currentTurnIndex] ?? null;
  }

  private getPlayerById(id: string): InternalPlayer | null {
    return this.players.find((p) => p.id === id) ?? null;
  }

  private getOpponentOf(id: string): InternalPlayer | null {
    return this.players.find((p) => p.id !== id) ?? null;
  }

  private startTurnTimer(durationMs = TURN_DURATION_MS) {
    this.cancelTimer(this.turnTimer);
    this.pausedRemainingMs = null;
    this.turnDeadline = Date.now() + durationMs;
    this.turnTimer = this.schedule(() => {
      this.handleTurnTimeout();
    }, durationMs);
  }

  private pauseTurnTimer() {
    if (this.turnDeadline !== null) {
      this.pausedRemainingMs = Math.max(1_000, this.turnDeadline - Date.now());
      this.turnDeadline = null;
    }
    this.cancelTimer(this.turnTimer);
    this.turnTimer = null;
  }

  private handleTurnTimeout() {
    if (this.phase !== 'playing') return;
    const p = this.getCurrentPlayer();
    if (!p) return;
    const limit = getHandLimit(p.gears);
    if (p.hand.length >= limit) {
      // Discard lowest normal card then draw 1 so turn can advance cleanly
      const sorted = [...p.hand].sort((a, b) => {
        const va = isNormalCard(a) ? a.value : 0;
        const vb = isNormalCard(b) ? b.value : 0;
        return va - vb;
      });
      const discardId = sorted[0]?.id;
      this.reload(p.id, discardId, true);
    } else {
      this.reload(p.id, undefined, true);
    }
  }

  startGame(): ActionResult {
    if (this.players.length !== 2) {
      return { ok: false, error: 'Cần đủ 2 người chơi để bắt đầu.' };
    }
    this.clearAllTimers();

    // Reset player states
    for (const p of this.players) {
      p.hand = [];
      p.capturedAnimals = [];
      p.gears = [];
      p.ready = false;
    }

    // 1. Separate 2 Legendaries
    const legendaries = ZOO_CARDS.filter((c) => c.kind === 'legendary');
    const rest = ZOO_CARDS.filter((c) => c.kind !== 'legendary');

    // 2. Shuffle 40, remove 12 unseen -> 28 remaining
    const shuffled40 = shuffle(rest).slice(0, 28);

    // 3. Split 28 into 14 top + 14 bottom
    const topHalf = shuffled40.slice(0, 14);
    const bottomHalf = shuffle([...shuffled40.slice(14, 28), ...legendaries]);

    // 4. Stack topHalf above bottomHalf (pop() draws from end of array -> topHalf is at the end)
    this.zooDeck = [...bottomHalf, ...topHalf];
    this.zooDiscard = [];

    // 5. Flip 5 non-Event opening cards; reshuffle any opening Event back into top half
    this.landscape = [null, null, null, null, null];
    const deferredEvents: ZooCardDef[] = [];
    for (let i = 0; i < 5; i++) {
      while (this.zooDeck.length > 0) {
        const card = this.zooDeck.pop()!;
        if (card.kind === 'event') {
          deferredEvents.push(card);
        } else {
          this.landscape[i] = card;
          break;
        }
      }
    }
    if (deferredEvents.length > 0) {
      // Mix deferred events back into top portion (last ~12 cards)
      const insertIdx = Math.max(0, this.zooDeck.length - 12);
      const bottom = this.zooDeck.slice(0, insertIdx);
      const top = shuffle([...this.zooDeck.slice(insertIdx), ...deferredEvents]);
      this.zooDeck = [...bottom, ...top];
    }

    // 6. Shuffle 64 Care Cards, deal 5 normal cards each (swap out opening Lucky Treats)
    this.careDeck = createCareDeck();
    this.careDiscard = [];
    this.careDeckReshuffles = 0;
    this.finalTurnTriggered = false;
    const returnedLucky: CareCard[] = [];

    for (const p of this.players) {
      while (p.hand.length < 5 && this.careDeck.length > 0) {
        const card = this.careDeck.pop()!;
        if (card.kind === 'lucky_treat') {
          returnedLucky.push(card);
        } else {
          p.hand.push(card);
        }
      }
    }
    if (returnedLucky.length > 0) {
      this.careDeck = shuffle([...this.careDeck, ...returnedLucky]);
    }

    // Randomize starting player
    this.currentTurnIndex = Math.floor(Math.random() * 2);
    this.turnNumber = 1;
    this.activeCapture = null;
    this.activeEvent = null;
    this.eventChoices.clear();
    this.pendingRefillSlots = [];
    this.scoreSummary = null;
    this.finishedAt = null;
    this.lastLuckyTreatPlayerId = null;
    this.phase = 'playing';

    const starter = this.getCurrentPlayer()!;
    this.addLog({
      kind: 'system',
      text: `Ván đấu bắt đầu! ${starter.name} đi trước.`,
    });
    this.startTurnTimer();
    this.emitFx({
      effects: ['transitions/star-iris.js'],
      target: 'fullscreen',
      voice: 'go',
    });
    this.emitState();
    return { ok: true };
  }

  private drawOneCareCard(player: InternalPlayer, triggerLucky = true): boolean {
    if (this.careDeck.length === 0) {
      if (this.careDeckReshuffles === 0) {
        if (this.careDiscard.length === 0) {
          this.finalTurnTriggered = true;
          return false;
        }
        this.careDeck = shuffle(this.careDiscard);
        this.careDiscard = [];
        this.careDeckReshuffles = 1;
        this.addLog({
          kind: 'system',
          text: 'Bộ bài Chăm Sóc hết lần 1 — đã xáo lại chồng bài bỏ để dùng tiếp!',
        });
        this.emitFx({
          effects: ['spawn/poof.js'],
          target: 'center',
          sound: 'dieShuffle1',
        });
      } else {
        this.careDeckReshuffles = 2;
        if (!this.finalTurnTriggered) {
          this.finalTurnTriggered = true;
          this.addLog({
            kind: 'system',
            text: 'Bộ bài Chăm Sóc cạn lần 2! Chơi hết lượt hiện tại rồi tổng kết điểm.',
          });
          this.emitFx({
            effects: ['ui/quest-complete.js'],
            target: 'center',
            voice: 'hurry_up',
          });
        }
        return false;
      }
    }

    const drawn = this.careDeck.pop()!;
    if (drawn.kind === 'lucky_treat' && triggerLucky) {
      this.careDiscard.push(drawn);
      this.lastLuckyTreatPlayerId = player.id;
      this.addLog({
        kind: 'system',
        text: `🍀 ${player.name} rút trúng Bánh Thưởng May Mắn! Bỏ lá và rút thêm 2 lá mới.`,
      });
      this.emitFx({
        effects: ['pickups/heart-pickup.js', 'pickups/power-star.js'],
        target: 'player',
        playerId: player.id,
        sound: 'handleCoins',
      });
      // Immediately draw 2 cards (can chain!)
      this.drawOneCareCard(player, true);
      this.drawOneCareCard(player, true);
      return true;
    }

    player.hand.push(drawn);
    return true;
  }

  reload(playerId: string, discardCardId?: string, fromTimeout = false): ActionResult {
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Chưa thể rút bài lúc này.' };
    }
    const p = this.getCurrentPlayer();
    if (!p || p.id !== playerId) {
      return { ok: false, error: 'Chưa đến lượt của bạn.' };
    }

    const limit = getHandLimit(p.gears);
    if (p.hand.length >= limit) {
      if (!discardCardId) {
        return {
          ok: false,
          error: `Tay đã đủ ${limit} lá. Chọn 1 lá để bỏ trước khi rút, hoặc Tương Tác Sở Thú.`,
        };
      }
      const idx = p.hand.findIndex((c) => c.id === discardCardId);
      if (idx === -1) {
        return { ok: false, error: 'Không tìm thấy lá bài cần bỏ.' };
      }
      const [removed] = p.hand.splice(idx, 1);
      this.careDiscard.push(removed);
      this.addLog({
        kind: 'system',
        text: fromTimeout
          ? `${p.name} hết giờ nên tự bỏ 1 lá và rút 1 lá mới.`
          : `${p.name} bỏ 1 lá (đầy tay ${limit}) để rút 1 lá mới.`,
      });
    } else {
      this.addLog({
        kind: 'system',
        text: fromTimeout
          ? `${p.name} hết giờ — tự động rút 1 lá Chăm Sóc.`
          : `${p.name} rút 1 lá Chăm Sóc.`,
      });
    }

    this.lastLuckyTreatPlayerId = null;
    this.drawOneCareCard(p, true);
    this.emitFx({
      effects: ['spawn/poof.js'],
      target: 'player',
      playerId: p.id,
      sound: 'cardSlide1',
    });

    this.endTurn();
    return { ok: true };
  }

  useWatermelon(playerId: string): ActionResult {
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Chỉ dùng Dưa Hấu Giải Nhiệt trong lượt chính.' };
    }
    const p = this.getCurrentPlayer();
    if (!p || p.id !== playerId) {
      return { ok: false, error: 'Chưa đến lượt của bạn.' };
    }
    const gearIdx = p.gears.findIndex((g) => g.gearEffect === 'draw_2_free');
    if (gearIdx === -1) {
      return { ok: false, error: 'Bạn không có Dưa Hấu Giải Nhiệt.' };
    }
    const [gear] = p.gears.splice(gearIdx, 1);
    this.zooDiscard.push(gear);
    this.lastLuckyTreatPlayerId = null;
    this.drawOneCareCard(p, true);
    this.drawOneCareCard(p, true);
    this.addLog({
      kind: 'system',
      text: `🍉 ${p.name} dùng Dưa Hấu Giải Nhiệt: rút ngay 2 lá không mất lượt!`,
    });
    this.emitFx({
      effects: gear.fx,
      target: 'player',
      playerId: p.id,
      sound: 'confirmation_002',
      voice: 'power_up',
    });
    this.emitState();
    return { ok: true };
  }

  capture(
    playerId: string,
    cardIds: string[],
    targetSlotIndex: number,
    requestedApproach?: Approach
  ): ActionResult {
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Không thể tương tác lúc này.' };
    }
    const p = this.getCurrentPlayer();
    if (!p || p.id !== playerId) {
      return { ok: false, error: 'Chưa đến lượt của bạn.' };
    }
    if (!Array.isArray(cardIds) || cardIds.length < 1 || cardIds.length > 6) {
      return { ok: false, error: 'Chọn từ 1 đến 6 lá bài hợp lệ.' };
    }
    const uniqueIds = new Set(cardIds);
    if (uniqueIds.size !== cardIds.length) {
      return { ok: false, error: 'Danh sách lá bài bị trùng.' };
    }
    if (targetSlotIndex < 0 || targetSlotIndex >= 5) {
      return { ok: false, error: 'Ô mục tiêu không hợp lệ.' };
    }
    const targetCard = this.landscape[targetSlotIndex];
    if (!targetCard || !targetCard.thresholds) {
      return { ok: false, error: 'Mục tiêu không tồn tại.' };
    }

    const playedCards: CareCard[] = [];
    for (const id of cardIds) {
      const card = p.hand.find((c) => c.id === id);
      if (!card) return { ok: false, error: 'Bạn không sở hữu đủ lá bài đã chọn.' };
      playedCards.push(card);
    }

    const valid = getValidApproaches(playedCards);
    if (valid.length === 0) {
      return { ok: false, error: 'Tổ hợp bài không hợp lệ (Sảnh / Bộ cùng số / Đồng chất).' };
    }

    let approach: Approach;
    if (requestedApproach && valid.includes(requestedApproach)) {
      approach = requestedApproach;
    } else {
      // Pick best threshold
      approach = valid.reduce((best, cur) => {
        const bEff = targetCard.thresholds![best] - getPermanentBonus(p.gears, best);
        const cEff = targetCard.thresholds![cur] - getPermanentBonus(p.gears, cur);
        return cEff < bEff ? cur : best;
      }, valid[0]);
    }

    // Remove played cards from hand temporarily
    p.hand = p.hand.filter((c) => !uniqueIds.has(c.id));

    const dice = playedCards.map(() => rollDie());
    const permanentBonus = getPermanentBonus(p.gears, approach);
    const threshold = targetCard.thresholds[approach];
    const sum = dice.reduce((a, b) => a + b, 0);
    const total = sum + permanentBonus;
    const success = total >= threshold;

    const hasPumpkin = p.gears.some((g) => g.gearEffect === 'reroll_2');
    const hasNectar = p.gears.some((g) => g.gearEffect === 'roll_plus2');
    const hasCanoe = p.gears.some((g) => g.gearEffect === 'fail_rescue');

    this.activeCapture = {
      playerId: p.id,
      targetSlotIndex,
      targetCard,
      approach,
      playedCards,
      dice,
      rerolledIndices: [],
      permanentBonus,
      nectarBonus: 0,
      threshold,
      total,
      success,
      pumpkinUsed: false,
      nectarUsed: false,
      canUsePumpkin: hasPumpkin,
      canUseNectar: hasNectar,
      canUseCanoe: hasCanoe && !success,
      decisionDeadline: null,
      lastActionLabel: `Tung ${dice.length} xúc xắc (${APPROACH_META[approach].label})`,
    };

    this.pauseTurnTimer();
    this.phase = 'rolling';
    this.addLog({
      kind: 'system',
      text: `${p.name} dùng ${playedCards.length} lá (${APPROACH_META[approach].label}) tương tác ${targetCard.name} [cần ${threshold}].`,
    });
    this.emitFx({
      effects: ['impacts/hit-spark.js'],
      target: 'center',
      sound: 'dieThrow1',
    });
    this.emitState();

    this.schedule(() => {
      this.afterRollReveal();
    }, ROLL_ANIMATION_MS);

    return { ok: true };
  }

  private refreshCaptureFlags(player: InternalPlayer) {
    if (!this.activeCapture) return;
    const cap = this.activeCapture;
    const diceSum = cap.dice.reduce((a, b) => a + b, 0);
    cap.total = diceSum + cap.permanentBonus + cap.nectarBonus;
    cap.success = cap.total >= cap.threshold;
    cap.canUsePumpkin =
      !cap.pumpkinUsed && player.gears.some((g) => g.gearEffect === 'reroll_2');
    cap.canUseNectar =
      !cap.nectarUsed && player.gears.some((g) => g.gearEffect === 'roll_plus2');
    cap.canUseCanoe =
      !cap.success && player.gears.some((g) => g.gearEffect === 'fail_rescue');
  }

  private afterRollReveal() {
    if (!this.activeCapture) return;
    const cap = this.activeCapture;
    const p = this.getPlayerById(cap.playerId);
    if (!p) return;

    this.refreshCaptureFlags(p);

    if (cap.success) {
      this.phase = 'rolling';
      cap.decisionDeadline = null;
      this.emitState();
      this.schedule(() => {
        this.resolveCaptureSuccess();
      }, SUCCESS_PAUSE_MS);
      return;
    }

    // Failed — check if player has any usable one-shot gear
    if (cap.canUsePumpkin || cap.canUseNectar || cap.canUseCanoe) {
      this.phase = 'capture_decision';
      cap.decisionDeadline = Date.now() + DECISION_DURATION_MS;
      this.emitState();
      const capturedRef = cap;
      this.schedule(() => {
        if (this.phase === 'capture_decision' && this.activeCapture === capturedRef) {
          this.confirmCapture(p.id);
        }
      }, DECISION_DURATION_MS);
      return;
    }

    this.proceedToFailure(p);
  }

  usePumpkin(playerId: string, diceIndices: number[]): ActionResult {
    if (this.phase !== 'capture_decision' || !this.activeCapture) {
      return { ok: false, error: 'Không thể dùng Bí Ngô May Mắn lúc này.' };
    }
    const cap = this.activeCapture;
    if (cap.playerId !== playerId || !cap.canUsePumpkin) {
      return { ok: false, error: 'Không thể dùng Bí Ngô May Mắn.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const unique = [...new Set(diceIndices)].filter(
      (i) => Number.isInteger(i) && i >= 0 && i < cap.dice.length
    );
    if (unique.length < 1 || unique.length > 2) {
      return { ok: false, error: 'Chọn từ 1 đến 2 viên xúc xắc để tung lại.' };
    }

    const gearIdx = p.gears.findIndex((g) => g.gearEffect === 'reroll_2');
    if (gearIdx === -1) return { ok: false, error: 'Không có Bí Ngô May Mắn.' };
    const [gear] = p.gears.splice(gearIdx, 1);
    this.zooDiscard.push(gear);

    const oldVals = unique.map((i) => cap.dice[i]);
    for (const i of unique) {
      cap.dice[i] = rollDie();
    }
    cap.rerolledIndices = unique;
    cap.pumpkinUsed = true;
    const newVals = unique.map((i) => cap.dice[i]);
    cap.lastActionLabel = `Bí Ngô tung lại: [${oldVals.join(', ')}] → [${newVals.join(', ')}]`;
    this.refreshCaptureFlags(p);

    this.addLog({
      kind: 'system',
      text: `🎃 ${p.name} dùng Bí Ngô May Mắn tung lại ${unique.length} viên: [${oldVals.join(', ')}] → [${newVals.join(', ')}].`,
    });
    this.emitFx({
      effects: gear.fx,
      target: 'center',
      sound: 'dieThrow2',
    });

    if (cap.success) {
      this.phase = 'rolling';
      cap.decisionDeadline = null;
      this.emitState();
      this.schedule(() => {
        this.resolveCaptureSuccess();
      }, SUCCESS_PAUSE_MS);
    } else if (!cap.canUseNectar && !cap.canUseCanoe) {
      this.emitState();
      this.schedule(() => {
        if (this.activeCapture === cap) this.proceedToFailure(p);
      }, 650);
    } else {
      cap.decisionDeadline = Date.now() + DECISION_DURATION_MS;
      this.emitState();
    }
    return { ok: true };
  }

  useNectar(playerId: string): ActionResult {
    if (this.phase !== 'capture_decision' || !this.activeCapture) {
      return { ok: false, error: 'Không thể dùng Chậu Mật Hoa lúc này.' };
    }
    const cap = this.activeCapture;
    if (cap.playerId !== playerId || !cap.canUseNectar) {
      return { ok: false, error: 'Không thể dùng Chậu Mật Hoa.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const gearIdx = p.gears.findIndex((g) => g.gearEffect === 'roll_plus2');
    if (gearIdx === -1) return { ok: false, error: 'Không có Chậu Mật Hoa.' };
    const [gear] = p.gears.splice(gearIdx, 1);
    this.zooDiscard.push(gear);

    cap.nectarBonus += 2;
    cap.nectarUsed = true;
    cap.lastActionLabel = 'Chậu Mật Hoa: +2 điểm!';
    this.refreshCaptureFlags(p);

    this.addLog({
      kind: 'system',
      text: `🍯 ${p.name} dùng Chậu Mật Hoa (+2 điểm) → Tổng ${cap.total}.`,
    });
    this.emitFx({
      effects: gear.fx,
      target: 'center',
      sound: 'power_up',
    });

    if (cap.success) {
      this.phase = 'rolling';
      cap.decisionDeadline = null;
      this.emitState();
      this.schedule(() => {
        this.resolveCaptureSuccess();
      }, SUCCESS_PAUSE_MS);
    } else if (!cap.canUsePumpkin && !cap.canUseCanoe) {
      this.emitState();
      this.schedule(() => {
        if (this.activeCapture === cap) this.proceedToFailure(p);
      }, 650);
    } else {
      cap.decisionDeadline = Date.now() + DECISION_DURATION_MS;
      this.emitState();
    }
    return { ok: true };
  }

  useCanoe(playerId: string): ActionResult {
    if (this.phase !== 'capture_decision' || !this.activeCapture) {
      return { ok: false, error: 'Không thể dùng Xuồng Cứu Hộ lúc này.' };
    }
    const cap = this.activeCapture;
    if (cap.playerId !== playerId || !cap.canUseCanoe) {
      return { ok: false, error: 'Không thể dùng Xuồng Cứu Hộ.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const gearIdx = p.gears.findIndex((g) => g.gearEffect === 'fail_rescue');
    if (gearIdx === -1) return { ok: false, error: 'Không có Xuồng Cứu Hộ.' };
    const [gear] = p.gears.splice(gearIdx, 1);
    this.zooDiscard.push(gear);

    // Return all played cards and draw 1 bonus card
    p.hand.push(...cap.playedCards);
    this.drawOneCareCard(p, true);

    this.addLog({
      kind: 'system',
      text: `🛶 ${p.name} dùng Xuồng Cứu Hộ: giữ lại toàn bộ bài và rút bù 1 lá!`,
    });
    this.emitFx({
      effects: gear.fx,
      target: 'player',
      playerId: p.id,
      sound: 'confirmation_002',
    });

    this.activeCapture = null;
    this.endTurn();
    return { ok: true };
  }

  confirmCapture(playerId: string): ActionResult {
    if (this.phase !== 'capture_decision' || !this.activeCapture) {
      return { ok: false, error: 'Không có lượt tung đang chờ xác nhận.' };
    }
    if (this.activeCapture.playerId !== playerId) {
      return { ok: false, error: 'Chưa đến lượt của bạn.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

    if (this.activeCapture.success) {
      this.resolveCaptureSuccess();
    } else {
      this.proceedToFailure(p);
    }
    return { ok: true };
  }

  private proceedToFailure(p: InternalPlayer) {
    if (!this.activeCapture) return;
    const cap = this.activeCapture;

    if (cap.playedCards.length === 1) {
      this.careDiscard.push(cap.playedCards[0]);
      this.addLog({
        kind: 'system',
        text: `${p.name} tung được ${cap.total}/${cap.threshold} (trượt ${cap.targetCard.name}) — bỏ lá duy nhất đã đánh.`,
      });
      this.emitFx({
        effects: ['ui/heart-lost.js'],
        target: 'center',
        sound: 'error_004',
      });
      this.activeCapture = null;
      this.endTurn();
      return;
    }

    // Multiple cards played: player selects 1 card to discard, keeps the rest
    this.phase = 'fail_discard';
    cap.decisionDeadline = Date.now() + FAIL_DISCARD_DURATION_MS;
    this.addLog({
      kind: 'system',
      text: `${p.name} tung trượt (${cap.total}/${cap.threshold}) — hãy chọn 1 lá để bỏ, giữ lại ${cap.playedCards.length - 1} lá.`,
    });
    this.emitFx({
      effects: ['status/stunned.js'],
      target: 'center',
      sound: 'error_004',
    });
    this.emitState();

    const capturedRef = cap;
    this.schedule(() => {
      if (this.phase === 'fail_discard' && this.activeCapture === capturedRef) {
        const sorted = [...cap.playedCards].sort((a, b) => {
          const va = isNormalCard(a) ? a.value : 0;
          const vb = isNormalCard(b) ? b.value : 0;
          return va - vb;
        });
        this.failDiscard(p.id, sorted[0].id);
      }
    }, FAIL_DISCARD_DURATION_MS);
  }

  failDiscard(playerId: string, discardCardId: string): ActionResult {
    if (this.phase !== 'fail_discard' || !this.activeCapture) {
      return { ok: false, error: 'Không cần chọn lá bỏ lúc này.' };
    }
    const cap = this.activeCapture;
    if (cap.playerId !== playerId) {
      return { ok: false, error: 'Chưa đến lượt của bạn.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const idx = cap.playedCards.findIndex((c) => c.id === discardCardId);
    if (idx === -1) {
      return { ok: false, error: 'Lá bài cần bỏ không nằm trong số lá đã đánh.' };
    }

    const [discarded] = cap.playedCards.splice(idx, 1);
    this.careDiscard.push(discarded);
    p.hand.push(...cap.playedCards);

    this.addLog({
      kind: 'system',
      text: `${p.name} đã bỏ 1 lá và thu hồi ${cap.playedCards.length} lá về tay.`,
    });
    this.activeCapture = null;
    this.endTurn();
    return { ok: true };
  }

  private resolveCaptureSuccess() {
    if (!this.activeCapture) return;
    const cap = this.activeCapture;
    const p = this.getPlayerById(cap.playerId);
    if (!p) return;

    this.careDiscard.push(...cap.playedCards);
    const target = cap.targetCard;
    const slotIdx = cap.targetSlotIndex;
    this.landscape[slotIdx] = null;

    if (target.kind === 'animal' || target.kind === 'legendary') {
      p.capturedAnimals.push(target);
      this.addLog({
        kind: 'system',
        text: `🎉 ${p.name} thu phục thành công ${target.name} (+${target.vp} VP) với ${cap.total}/${cap.threshold}!`,
      });
    } else {
      p.gears.push(target);
      this.addLog({
        kind: 'system',
        text: `🛠️ ${p.name} nhận Trang Bị ${target.name} (${cap.total}/${cap.threshold})!`,
      });
    }

    const isLegendary = target.kind === 'legendary';
    this.emitFx({
      effects: target.fx,
      target: 'slot',
      slotIndex: slotIdx,
      playerId: p.id,
      isLegendary,
      sound: isLegendary ? 'impactBell_heavy_001' : 'level_up',
      voice: isLegendary ? 'level_up' : undefined,
    });

    this.activeCapture = null;

    // Check if BOTH legendaries have been captured -> immediate win condition!
    const allLegendaries = this.players.flatMap((pl) =>
      pl.capturedAnimals.filter((c) => c.kind === 'legendary')
    );
    if (allLegendaries.length >= 2) {
      this.addLog({
        kind: 'system',
        text: '👑 Cả 2 Linh Vật Huyền Thoại đã được thu phục! Kết thúc ván đấu ngay lập tức!',
      });
      this.emitState();
      this.schedule(() => {
        this.finishGame('both_legendaries');
      }, LEGENDARY_CELEBRATION_MS);
      return;
    }

    // Refill empty slot sequentially (handling Events if flipped)
    this.pendingRefillSlots = [slotIdx];
    this.emitState();
    this.processNextRefill();
  }

  private processNextRefill() {
    while (this.pendingRefillSlots.length > 0) {
      const slotIdx = this.pendingRefillSlots.shift()!;
      if (this.landscape[slotIdx] !== null) continue;
      if (this.zooDeck.length === 0) {
        continue;
      }

      const drawn = this.zooDeck.pop()!;
      if (drawn.kind === 'event') {
        this.triggerEvent(drawn, slotIdx);
        return;
      }
      this.landscape[slotIdx] = drawn;
      this.emitFx({
        effects: ['spawn/poof.js'],
        target: 'slot',
        slotIndex: slotIdx,
        sound: 'cardPlace2',
      });
    }

    this.activeEvent = null;
    this.endTurn();
  }

  private triggerEvent(eventCard: ZooCardDef, originSlotIdx: number) {
    // Re-queue the slot that revealed this event so it gets refilled afterwards
    this.pendingRefillSlots.unshift(originSlotIdx);
    this.zooDiscard.push(eventCard);

    this.emitFx({
      effects: eventCard.fx,
      target: 'center',
      sound: 'bookFlip1',
    });

    if (eventCard.eventEffect === 'golden_hour') {
      for (const p of this.players) {
        this.drawOneCareCard(p, true);
        this.drawOneCareCard(p, true);
      }
      this.activeEvent = {
        card: eventCard,
        pendingPlayerIds: [],
        submittedPlayerIds: [],
        immunePlayerIds: [],
        summaryText: 'Cả 2 người chơi cùng rút ngay 2 lá Chăm Sóc!',
        deadline: null,
      };
      this.addLog({
        kind: 'system',
        text: `✨ Sự kiện: ${eventCard.name} — cả 2 người chơi rút thêm 2 lá Chăm Sóc!`,
      });
      this.phase = 'event_prompt';
      this.emitState();
      this.schedule(() => {
        this.activeEvent = null;
        this.processNextRefill();
      }, EVENT_BANNER_MS);
      return;
    }

    if (eventCard.eventEffect === 'renovation') {
      // Find lowest-VP animal/legendary on landscape (leftmost tie-break)
      let lowestIdx = -1;
      let lowestVp = Infinity;
      for (let i = 0; i < this.landscape.length; i++) {
        const c = this.landscape[i];
        if (c && (c.kind === 'animal' || c.kind === 'legendary')) {
          if (c.vp < lowestVp) {
            lowestVp = c.vp;
            lowestIdx = i;
          }
        }
      }
      let summary = 'Cả 2 người chơi rút thêm 1 lá Chăm Sóc!';
      if (lowestIdx !== -1 && this.landscape[lowestIdx]) {
        const removed = this.landscape[lowestIdx]!;
        this.zooDiscard.push(removed);
        this.landscape[lowestIdx] = null;
        this.pendingRefillSlots.push(lowestIdx);
        summary = `Thay ${removed.name} (${removed.vp} VP) bằng lá mới; cả 2 rút thêm 1 lá!`;
      }
      for (const p of this.players) {
        this.drawOneCareCard(p, true);
      }
      this.activeEvent = {
        card: eventCard,
        pendingPlayerIds: [],
        submittedPlayerIds: [],
        immunePlayerIds: [],
        summaryText: summary,
        deadline: null,
      };
      this.addLog({
        kind: 'system',
        text: `🌴 Sự kiện: ${eventCard.name} — ${summary}`,
      });
      this.phase = 'event_prompt';
      this.emitState();
      this.schedule(() => {
        this.activeEvent = null;
        this.processNextRefill();
      }, EVENT_BANNER_MS);
      return;
    }

    // rainstorm or gift_exchange (negative events — Tượng Hộ Mệnh grants immunity)
    const immunePlayerIds: string[] = [];
    const pendingPlayerIds: string[] = [];

    for (const p of this.players) {
      if (hasEventImmunity(p.gears)) {
        immunePlayerIds.push(p.id);
      } else if (p.hand.length > 0) {
        pendingPlayerIds.push(p.id);
      }
    }

    const actionText =
      eventCard.eventEffect === 'rainstorm'
        ? 'chọn bỏ 1 lá trên tay'
        : 'bí mật chọn 1 lá trên tay tặng đối thủ';

    this.addLog({
      kind: 'system',
      text: `⚡ Sự kiện: ${eventCard.name} — mỗi người chơi ${actionText}${
        immunePlayerIds.length > 0 ? ' (ai có Tượng Hộ Mệnh được miễn)' : ''
      }.`,
    });

    this.eventChoices.clear();
    if (pendingPlayerIds.length === 0) {
      this.activeEvent = {
        card: eventCard,
        pendingPlayerIds: [],
        submittedPlayerIds: [],
        immunePlayerIds,
        summaryText: 'Không có ai bị ảnh hưởng bởi sự kiện này!',
        deadline: null,
      };
      this.phase = 'event_prompt';
      this.emitState();
      this.schedule(() => {
        this.activeEvent = null;
        this.processNextRefill();
      }, EVENT_BANNER_MS);
      return;
    }

    const eventRef: ActiveEventState = {
      card: eventCard,
      pendingPlayerIds,
      submittedPlayerIds: [],
      immunePlayerIds,
      summaryText: `Hãy ${actionText}!`,
      deadline: Date.now() + EVENT_PROMPT_DURATION_MS,
    };
    this.activeEvent = eventRef;
    this.phase = 'event_prompt';
    this.emitState();

    this.schedule(() => {
      if (this.phase === 'event_prompt' && this.activeEvent === eventRef) {
        for (const pid of eventRef.pendingPlayerIds) {
          if (!this.eventChoices.has(pid)) {
            const pl = this.getPlayerById(pid);
            if (pl && pl.hand.length > 0) {
              const sorted = [...pl.hand].sort((a, b) => {
                const va = isNormalCard(a) ? a.value : 0;
                const vb = isNormalCard(b) ? b.value : 0;
                return va - vb;
              });
              this.eventChoices.set(pid, sorted[0].id);
            }
          }
        }
        this.resolvePendingEvent();
      }
    }, EVENT_PROMPT_DURATION_MS);
  }

  submitEventChoice(playerId: string, cardId: string): ActionResult {
    if (this.phase !== 'event_prompt' || !this.activeEvent) {
      return { ok: false, error: 'Không có sự kiện đang chờ chọn bài.' };
    }
    const ev = this.activeEvent;
    if (!ev.pendingPlayerIds.includes(playerId)) {
      return { ok: false, error: 'Bạn không cần chọn bài cho sự kiện này.' };
    }
    if (this.eventChoices.has(playerId)) {
      return { ok: false, error: 'Bạn đã gửi lựa chọn rồi.' };
    }
    const p = this.getPlayerById(playerId);
    if (!p || !p.hand.some((c) => c.id === cardId)) {
      return { ok: false, error: 'Lá bài đã chọn không hợp lệ.' };
    }

    this.eventChoices.set(playerId, cardId);
    ev.submittedPlayerIds = [...this.eventChoices.keys()];

    if (ev.submittedPlayerIds.length >= ev.pendingPlayerIds.length) {
      this.resolvePendingEvent();
    } else {
      this.emitState();
    }
    return { ok: true };
  }

  private resolvePendingEvent() {
    if (!this.activeEvent) return;
    const ev = this.activeEvent;

    if (ev.card.eventEffect === 'rainstorm') {
      for (const pid of ev.pendingPlayerIds) {
        const cid = this.eventChoices.get(pid);
        const p = this.getPlayerById(pid);
        if (!p || !cid) continue;
        const idx = p.hand.findIndex((c) => c.id === cid);
        if (idx !== -1) {
          const [removed] = p.hand.splice(idx, 1);
          this.careDiscard.push(removed);
        }
      }
      this.addLog({
        kind: 'system',
        text: '🌧️ Đã hoàn tất bỏ bài cho Cơn Mưa Rừng Nhiệt Đới.',
      });
    } else if (ev.card.eventEffect === 'gift_exchange') {
      // Remove chosen cards first so exchange is truly simultaneous
      const transfers: { to: InternalPlayer; card: CareCard }[] = [];
      for (const pid of ev.pendingPlayerIds) {
        const cid = this.eventChoices.get(pid);
        const p = this.getPlayerById(pid);
        const opp = this.getOpponentOf(pid);
        if (!p || !opp || !cid) continue;
        const idx = p.hand.findIndex((c) => c.id === cid);
        if (idx !== -1) {
          const [gift] = p.hand.splice(idx, 1);
          transfers.push({ to: opp, card: gift });
        }
      }
      for (const t of transfers) {
        t.to.hand.push(t.card);
      }
      this.addLog({
        kind: 'system',
        text: '🎁 Đã trao đổi quà tặng bí mật giữa 2 người chơi!',
      });
    }

    this.eventChoices.clear();
    this.activeEvent = null;
    this.processNextRefill();
  }

  private endTurn() {
    if (this.phase === 'finished') return;

    if (this.finalTurnTriggered) {
      this.finishGame('care_deck_exhausted');
      return;
    }

    this.currentTurnIndex = (this.currentTurnIndex + 1) % this.players.length;
    this.turnNumber += 1;
    this.phase = 'playing';
    this.startTurnTimer();
    this.emitState();
  }

  private finishGame(reason: ScoreSummary['reason']) {
    if (this.phase === 'finished') return;
    this.clearAllTimers();
    this.phase = 'finished';
    this.finishedAt = Date.now();
    this.turnDeadline = null;
    this.pausedRemainingMs = null;
    this.activeCapture = null;
    this.activeEvent = null;

    if (this.players.length === 2) {
      this.scoreSummary = calculateFinalScores(this.players[0], this.players[1], reason);
      const winner =
        this.scoreSummary.winnerId === 'tie'
          ? null
          : this.getPlayerById(this.scoreSummary.winnerId);
      this.addLog({
        kind: 'system',
        text: winner
          ? `🏆 Ván đấu kết thúc! ${winner.name} chiến thắng!`
          : '🤝 Ván đấu kết thúc với kết quả Hòa!',
      });
    }

    this.emitFx({
      effects: ['explosions/firework-rocket.js', 'ui/confetti.js'],
      target: 'fullscreen',
      isLegendary: true,
      sound: 'impactBell_heavy_001',
    });
    this.emitState();
  }

  getStateForPlayer(viewerId: string): SanitizedGameState {
    const publicPlayers: PlayerPublicView[] = this.players.map((p) => {
      const view: PlayerPublicView = {
        id: p.id,
        name: p.name,
        colorId: p.colorId,
        avatar: p.avatar,
        connected: p.connected,
        ready: p.ready,
        isHost: p.isHost,
        handCount: p.hand.length,
        capturedAnimals: p.capturedAnimals,
        gears: p.gears,
        vpFromAnimals: p.capturedAnimals.reduce((s, c) => s + c.vp, 0),
        animalCount: p.capturedAnimals.length,
        handLimit: getHandLimit(p.gears),
      };
      // Strictly ONLY send viewer's own hand!
      if (p.id === viewerId) {
        view.hand = p.hand;
      }
      return view;
    });

    const curr = this.getCurrentPlayer();

    return {
      roomId: this.roomId,
      phase: this.phase,
      players: publicPlayers,
      currentTurnPlayerId: this.phase === 'lobby' || this.phase === 'finished' ? null : curr?.id ?? null,
      turnNumber: this.turnNumber,
      turnDeadline: this.turnDeadline,
      pausedRemainingMs: this.pausedRemainingMs,
      landscape: this.landscape,
      zooDeckCount: this.zooDeck.length,
      careDeckCount: this.careDeck.length,
      careDiscardCount: this.careDiscard.length,
      careDeckReshuffles: this.careDeckReshuffles,
      finalTurnTriggered: this.finalTurnTriggered,
      activeCapture: this.activeCapture,
      activeEvent: this.activeEvent,
      scoreSummary: this.scoreSummary,
      logs: this.logs,
      lastLuckyTreatPlayerId: this.lastLuckyTreatPlayerId,
      serverTime: Date.now(),
    };
  }
}
