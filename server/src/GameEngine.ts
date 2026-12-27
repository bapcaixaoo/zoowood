import {
  AVATAR_MAP,
  AVATARS,
  CARD_SUITS,
  DICE_FACES,
  EMOTE_MAP,
  ZOO_CARD_MAP,
  ZOO_CARDS,
  calcAnimalsVp,
  calculateFinalScores,
  getHandLimit,
  getPermanentBonus,
  hasEventShield,
  validateApproach,
  type ApproachType,
  type CareCard,
  type ChatMessage,
  type EventEffectId,
  type GameOverSummary,
  type GamePhase,
  type GameStateSnapshot,
  type LogEntry,
  type MatchEvent,
  type PendingInteraction,
  type PlayerPublicState,
} from '@zoowood/shared';

export const TURN_DURATION_MS = 60_000;
const MAX_LOG_ENTRIES = 60;
const MAX_EVENT_BUFFER = 40;
const MAX_NAME_LENGTH = 20;
const MAX_CHAT_LENGTH = 160;

interface ServerPlayer {
  sessionId: string;
  socketId: string | null;
  seat: 0 | 1;
  name: string;
  avatarId: string;
  connected: boolean;
  ready: boolean;
  hand: CareCard[];
  capturedAnimals: string[];
  permanentGear: string[];
  oneTimeGear: string[];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function rollDie(): number {
  return DICE_FACES[Math.floor(Math.random() * DICE_FACES.length)];
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
  return cleaned || 'Người Chơi';
}

function pickAvailableAvatar(preferred: string | undefined, taken: Set<string>): string {
  if (preferred && AVATAR_MAP[preferred] && !taken.has(preferred)) {
    return preferred;
  }
  const free = AVATARS.find((a) => !taken.has(a.id));
  return free ? free.id : AVATARS[0].id;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export class GameEngine {
  readonly roomId: string;
  readonly createdAt: number = Date.now();
  lastActivityAt: number = Date.now();
  finishedAt: number | null = null;
  allDisconnectedAt: number | null = null;

  private phase: GamePhase = 'lobby';
  private players: ServerPlayer[] = [];
  private zooDeck: string[] = [];
  private board: (string | null)[] = [null, null, null, null, null];
  private careDeck: CareCard[] = [];
  private careDiscard: CareCard[] = [];
  private careReshuffleCount = 0;
  private endAfterCurrentTurn = false;

  private turnSeat: 0 | 1 = 0;
  private turnNumber = 1;
  private turnDeadline: number | null = null;
  private pausedRemainingMs: number | null = null;
  private turnTimer: ReturnType<typeof setTimeout> | null = null;

  private pending: PendingInteraction | null = null;
  private giftSelections: Map<string, string> = new Map();

  private events: MatchEvent[] = [];
  private eventSeq = 0;
  private logs: LogEntry[] = [];
  private logSeq = 0;
  private chat: ChatMessage[] = [];
  private chatSeq = 0;
  private gameOver: GameOverSummary | null = null;

  private onChange: () => void;

  constructor(roomId: string, onChange: () => void) {
    this.roomId = roomId;
    this.onChange = onChange;
  }

  private touch(): void {
    this.lastActivityAt = Date.now();
  }

  private clearTurnTimer(): void {
    if (this.turnTimer) {
      clearTimeout(this.turnTimer);
      this.turnTimer = null;
    }
  }

  private scheduleTurnTimer(ms: number): void {
    this.clearTurnTimer();
    const duration = Math.max(2_000, ms);
    this.turnDeadline = Date.now() + duration;
    this.pausedRemainingMs = null;
    this.turnTimer = setTimeout(() => {
      this.handleTurnTimeout();
    }, duration);
  }

  private pauseTurnTimer(): void {
    if (this.turnDeadline !== null) {
      this.pausedRemainingMs = Math.max(3_000, this.turnDeadline - Date.now());
      this.turnDeadline = null;
    }
    this.clearTurnTimer();
  }

  private resumeTurnTimer(): void {
    if (this.phase !== 'playing') return;
    if (this.pausedRemainingMs !== null) {
      this.scheduleTurnTimer(this.pausedRemainingMs);
    } else if (this.turnDeadline === null) {
      this.scheduleTurnTimer(TURN_DURATION_MS);
    }
  }

  destroy(): void {
    this.clearTurnTimer();
  }

  getConnectedCount(): number {
    return this.players.filter((p) => p.connected).length;
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  hasSession(sessionId: string): boolean {
    return this.players.some((p) => p.sessionId === sessionId);
  }

  getPlayerSessions(): string[] {
    return this.players.map((p) => p.sessionId);
  }

  private getPlayer(sessionId: string): ServerPlayer | undefined {
    return this.players.find((p) => p.sessionId === sessionId);
  }

  private getOpponent(seat: 0 | 1): ServerPlayer | undefined {
    return this.players.find((p) => p.seat !== seat);
  }

  private pushEvent(ev: { type: MatchEvent['type']; [key: string]: unknown }): void {
    this.eventSeq += 1;
    const full = { ...ev, seq: this.eventSeq } as MatchEvent;
    this.events.push(full);
    if (this.events.length > MAX_EVENT_BUFFER) {
      this.events = this.events.slice(-MAX_EVENT_BUFFER);
    }
  }

  private pushLog(text: string, tone: LogEntry['tone'] = 'info'): void {
    this.logSeq += 1;
    this.logs.push({ id: this.logSeq, time: Date.now(), text, tone });
    if (this.logs.length > MAX_LOG_ENTRIES) {
      this.logs = this.logs.slice(-MAX_LOG_ENTRIES);
    }
  }

  join(sessionId: string, socketId: string, name?: string, avatarId?: string): ActionResult {
    this.touch();
    const existing = this.getPlayer(sessionId);
    if (existing) {
      existing.socketId = socketId;
      existing.connected = true;
      if (this.phase === 'lobby') {
        if (name) existing.name = sanitizeName(name);
        if (avatarId && AVATAR_MAP[avatarId]) {
          const taken = new Set(
            this.players.filter((p) => p.sessionId !== sessionId).map((p) => p.avatarId),
          );
          if (!taken.has(avatarId)) existing.avatarId = avatarId;
        }
      }
      this.allDisconnectedAt = null;
      this.onChange();
      return { ok: true };
    }

    if (this.players.length >= 2) {
      return { ok: false, error: 'Phòng đã đủ 2 người chơi.' };
    }
    if (this.phase !== 'lobby') {
      return { ok: false, error: 'Ván đấu đã bắt đầu.' };
    }

    const usedSeats = new Set(this.players.map((p) => p.seat));
    const seat: 0 | 1 = usedSeats.has(0) ? 1 : 0;
    const takenAvatars = new Set(this.players.map((p) => p.avatarId));
    const chosenAvatar = pickAvailableAvatar(avatarId, takenAvatars);

    this.players.push({
      sessionId,
      socketId,
      seat,
      name: sanitizeName(name || `Người Chơi ${seat + 1}`),
      avatarId: chosenAvatar,
      connected: true,
      ready: false,
      hand: [],
      capturedAnimals: [],
      permanentGear: [],
      oneTimeGear: [],
    });
    this.players.sort((a, b) => a.seat - b.seat);
    this.allDisconnectedAt = null;
    this.pushLog(`${sanitizeName(name || `Người Chơi ${seat + 1}`)} đã vào phòng.`, 'info');
    this.onChange();
    return { ok: true };
  }

  disconnect(socketId: string): void {
    const p = this.players.find((pl) => pl.socketId === socketId);
    if (!p) return;
    p.connected = false;
    p.socketId = null;
    if (this.getConnectedCount() === 0) {
      this.allDisconnectedAt = Date.now();
    }
    this.touch();
    this.onChange();
  }

  updateProfile(sessionId: string, name?: string, avatarId?: string): ActionResult {
    this.touch();
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'Không thể đổi thông tin khi đang chơi.' };

    if (typeof name === 'string') {
      p.name = sanitizeName(name);
    }
    if (typeof avatarId === 'string') {
      if (!AVATAR_MAP[avatarId]) {
        return { ok: false, error: 'Nhân vật Avatar không hợp lệ.' };
      }
      const conflict = this.players.some((other) => other.sessionId !== sessionId && other.avatarId === avatarId);
      if (conflict) {
        return { ok: false, error: 'Nhân vật này đã được đối thủ chọn. Hãy chọn nhân vật khác.' };
      }
      p.avatarId = avatarId;
    }
    this.onChange();
    return { ok: true };
  }

  setReady(sessionId: string, ready: boolean): ActionResult {
    this.touch();
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'Trận đấu đã bắt đầu.' };
    p.ready = ready;
    this.onChange();
    return { ok: true };
  }

  startGame(sessionId: string): ActionResult {
    this.touch();
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (this.phase !== 'lobby') return { ok: false, error: 'Trận đấu đã bắt đầu.' };
    if (this.players.length !== 2) return { ok: false, error: 'Cần đủ 2 người chơi để bắt đầu.' };
    if (!this.players.every((pl) => pl.ready)) {
      return { ok: false, error: 'Cả 2 người chơi cần nhấn Sẵn Sàng trước khi bắt đầu.' };
    }

    this.setupMatch();
    this.onChange();
    return { ok: true };
  }

  private setupMatch(): void {
    this.phase = 'playing';
    this.finishedAt = null;
    this.gameOver = null;
    this.pending = null;
    this.giftSelections.clear();
    this.events = [];
    this.logs = [];
    this.careDiscard = [];
    this.careReshuffleCount = 0;
    this.endAfterCurrentTurn = false;
    this.turnNumber = 1;
    this.turnSeat = Math.random() < 0.5 ? 0 : 1;

    for (const pl of this.players) {
      pl.hand = [];
      pl.capturedAnimals = [];
      pl.permanentGear = [];
      pl.oneTimeGear = [];
    }

    // Build Zoo Deck per rule.md §2
    const legendaries = ZOO_CARDS.filter((c) => c.kind === 'legendary').map((c) => c.id);
    const others = shuffle(ZOO_CARDS.filter((c) => c.kind !== 'legendary').map((c) => c.id));
    const active28 = others.slice(0, 28); // Remove 12 secretly
    const top14 = active28.slice(0, 14);
    const bottom14 = shuffle([...active28.slice(14, 28), ...legendaries]);
    this.zooDeck = [...top14, ...bottom14];

    // Flip 5 non-Event cards to open board; reshuffle opening Events into top half
    this.board = [null, null, null, null, null];
    const deferredEvents: string[] = [];
    for (let slot = 0; slot < 5; slot++) {
      while (this.zooDeck.length > 0) {
        const nextId = this.zooDeck.shift()!;
        const def = ZOO_CARD_MAP[nextId];
        if (def.kind === 'event') {
          deferredEvents.push(nextId);
        } else {
          this.board[slot] = nextId;
          break;
        }
      }
    }
    if (deferredEvents.length > 0) {
      const topLimit = Math.min(this.zooDeck.length, 14 - deferredEvents.length + 5);
      const topSlice = shuffle([...this.zooDeck.slice(0, topLimit), ...deferredEvents]);
      this.zooDeck = [...topSlice, ...this.zooDeck.slice(topLimit)];
    }

    // Build Care Deck: 60 numbered (5 suits x 1..12) + 4 Lucky Treat
    const deck: CareCard[] = [];
    let cid = 1;
    for (const suit of CARD_SUITS) {
      for (let v = 1; v <= 12; v++) {
        deck.push({ id: `c_${cid++}`, kind: 'number', suit, value: v });
      }
    }
    for (let i = 0; i < 4; i++) {
      deck.push({ id: `lt_${i + 1}`, kind: 'lucky_treat' });
    }
    this.careDeck = shuffle(deck);

    // Deal 5 numbered cards each; replace opening Lucky Treats
    const returnedTreats: CareCard[] = [];
    for (const pl of this.players) {
      while (pl.hand.length < 5 && this.careDeck.length > 0) {
        const card = this.careDeck.shift()!;
        if (card.kind === 'lucky_treat') {
          returnedTreats.push(card);
        } else {
          pl.hand.push(card);
        }
      }
    }
    if (returnedTreats.length > 0) {
      this.careDeck = shuffle([...this.careDeck, ...returnedTreats]);
    }

    this.pushEvent({ type: 'game_started', firstTurnSeat: this.turnSeat });
    this.pushLog(
      `Ván đấu bắt đầu! ${this.players[this.turnSeat].name} đi trước.`,
      'legendary',
    );
    this.scheduleTurnTimer(TURN_DURATION_MS);
  }

  private drawCareCards(
    player: ServerPlayer,
    requestedCount: number,
    source: 'reload' | 'gear' | 'event' | 'rescue',
  ): { drawnNumbered: number; luckyTreats: number; reshuffled: boolean } {
    let remaining = requestedCount;
    let drawnNumbered = 0;
    let luckyTreats = 0;
    let reshuffled = false;

    while (remaining > 0) {
      if (this.careDeck.length === 0) {
        if (this.careDiscard.length === 0) break;
        if (this.careReshuffleCount >= 1) {
          this.endAfterCurrentTurn = true;
          this.pushLog('Bộ bài Chăm Sóc cạn lần thứ 2! Kết thúc sau lượt này.', 'event');
          break;
        }
        this.careDeck = shuffle(this.careDiscard);
        this.careDiscard = [];
        this.careReshuffleCount += 1;
        reshuffled = true;
        this.pushEvent({
          type: 'deck_reshuffled',
          reshuffleCount: this.careReshuffleCount,
          endAfterCurrentTurn: this.endAfterCurrentTurn,
        });
        this.pushLog('Đã xáo lại chồng bài bỏ vào Bộ bài Chăm Sóc.', 'info');
      }

      const card = this.careDeck.shift()!;
      remaining -= 1;
      if (card.kind === 'lucky_treat') {
        luckyTreats += 1;
        this.careDiscard.push(card);
        remaining += 2; // Rule: discard Lucky Treat & draw 2 immediately
        this.pushLog(`${player.name} rút trúng Bánh Thưởng May Mắn (+2 lá)!`, 'gear');
      } else {
        player.hand.push(card);
        drawnNumbered += 1;
      }
    }

    if (this.careDeck.length === 0 && this.careDiscard.length > 0 && this.careReshuffleCount >= 1) {
      this.endAfterCurrentTurn = true;
    }

    if (drawnNumbered > 0 || luckyTreats > 0) {
      this.pushEvent({
        type: 'cards_drawn',
        seat: player.seat,
        count: drawnNumbered,
        luckyTreats,
        reshuffled,
        source,
      });
    }

    return { drawnNumbered, luckyTreats, reshuffled };
  }

  private assertActiveTurn(sessionId: string): { ok: true; player: ServerPlayer } | { ok: false; error: string } {
    if (this.phase !== 'playing') return { ok: false, error: 'Ván đấu chưa diễn ra.' };
    if (this.pending) return { ok: false, error: 'Đang chờ xử lý lựa chọn hiện tại.' };
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (p.seat !== this.turnSeat) return { ok: false, error: 'Chưa đến lượt của bạn.' };
    return { ok: true, player: p };
  }

  drawAction(sessionId: string, discardCardId?: string): ActionResult {
    this.touch();
    const check = this.assertActiveTurn(sessionId);
    if (!check.ok) return check;
    const player = check.player;

    const limit = getHandLimit(player.permanentGear);
    if (player.hand.length >= limit) {
      if (!discardCardId) {
        return { ok: false, error: `Tay bài đã đạt giới hạn ${limit} lá. Hãy chọn bỏ 1 lá hoặc tương tác Sở Thú.` };
      }
      const idx = player.hand.findIndex((c) => c.id === discardCardId);
      if (idx === -1) return { ok: false, error: 'Lá bài muốn bỏ không có trên tay.' };
      const [removed] = player.hand.splice(idx, 1);
      this.careDiscard.push(removed);
      this.pushLog(`${player.name} bỏ 1 lá để rút bài mới.`, 'info');
    }

    const res = this.drawCareCards(player, 1, 'reload');
    this.pushLog(
      `${player.name} rút bài Chăm Sóc (+${res.drawnNumbered} lá${res.luckyTreats > 0 ? `, ${res.luckyTreats} Bánh Thưởng` : ''}).`,
      'info',
    );
    this.endTurn();
    this.onChange();
    return { ok: true };
  }

  useFreeGear(sessionId: string, gearCardId: string): ActionResult {
    this.touch();
    const check = this.assertActiveTurn(sessionId);
    if (!check.ok) return check;
    const player = check.player;

    const idx = player.oneTimeGear.indexOf(gearCardId);
    if (idx === -1) return { ok: false, error: 'Bạn không sở hữu trang bị này.' };
    const def = ZOO_CARD_MAP[gearCardId];
    if (!def || def.gearEffect !== 'draw_2_free') {
      return { ok: false, error: 'Trang bị này không thể dùng trực tiếp.' };
    }

    player.oneTimeGear.splice(idx, 1);
    const res = this.drawCareCards(player, 2, 'gear');
    this.pushEvent({
      type: 'gear_used',
      seat: player.seat,
      cardId: gearCardId,
      effect: 'draw_2_free',
      detail: `Rút ${res.drawnNumbered} lá Chăm Sóc`,
    });
    this.pushLog(`${player.name} dùng ${def.name}: rút ngay ${res.drawnNumbered} lá!`, 'gear');
    this.onChange();
    return { ok: true };
  }

  attemptCapture(
    sessionId: string,
    slotIndex: number,
    approach: ApproachType,
    cardIds: string[],
  ): ActionResult {
    this.touch();
    const check = this.assertActiveTurn(sessionId);
    if (!check.ok) return check;
    const player = check.player;

    if (slotIndex < 0 || slotIndex >= 5) return { ok: false, error: 'Ô mục tiêu không hợp lệ.' };
    const targetId = this.board[slotIndex];
    if (!targetId) return { ok: false, error: 'Ô này đang trống.' };
    const targetDef = ZOO_CARD_MAP[targetId];
    if (!targetDef?.thresholds) return { ok: false, error: 'Lá mục tiêu không thể tương tác.' };

    const uniqueIds = Array.from(new Set(cardIds));
    if (uniqueIds.length < 1 || uniqueIds.length > 6) {
      return { ok: false, error: 'Chọn từ 1 đến 6 lá Chăm Sóc.' };
    }

    const playedCards: CareCard[] = [];
    for (const id of uniqueIds) {
      const found = player.hand.find((c) => c.id === id);
      if (!found) return { ok: false, error: 'Có lá bài không nằm trên tay bạn.' };
      playedCards.push(found);
    }

    if (!validateApproach(playedCards, approach)) {
      return { ok: false, error: 'Tổ hợp bài không hợp lệ cho cách tiếp cận này.' };
    }

    const dice = playedCards.map(() => rollDie());
    const permBonus = getPermanentBonus(player.permanentGear, approach);
    const threshold = targetDef.thresholds[approach];
    const total = dice.reduce((a, b) => a + b, 0) + permBonus;

    this.pushEvent({
      type: 'capture_attempt',
      seat: player.seat,
      slotIndex,
      targetCardId: targetId,
      approach,
      cardCount: playedCards.length,
      dice,
      bonus: permBonus,
      total,
      threshold,
    });

    if (total >= threshold) {
      this.finalizeCaptureSuccess(player, slotIndex, targetId, uniqueIds, total, threshold);
      this.onChange();
      return { ok: true };
    }

    const canReroll = player.oneTimeGear.some((id) => ZOO_CARD_MAP[id]?.gearEffect === 'reroll_2');
    const canBoost = player.oneTimeGear.some((id) => ZOO_CARD_MAP[id]?.gearEffect === 'boost_plus2');

    if (canReroll || canBoost) {
      this.pauseTurnTimer();
      this.pending = {
        phase: 'reroll_or_boost',
        actorSessionId: player.sessionId,
        slotIndex,
        targetCardId: targetId,
        approach,
        playedCardIds: uniqueIds,
        dice,
        permanentBonus: permBonus,
        tempBonus: 0,
        threshold,
        rerollUsed: false,
        boostUsed: false,
        canReroll,
        canBoost,
      };
      this.onChange();
      return { ok: true };
    }

    this.enterFailOrAutoDiscard(player, slotIndex, targetId, approach, uniqueIds, dice, total, threshold);
    this.onChange();
    return { ok: true };
  }

  resolveRollGear(
    sessionId: string,
    action: 'reroll' | 'boost' | 'confirm',
    diceIndices?: number[],
  ): ActionResult {
    this.touch();
    if (!this.pending || this.pending.phase !== 'reroll_or_boost') {
      return { ok: false, error: 'Không có lượt tung chờ dùng Trang Bị.' };
    }
    if (this.pending.actorSessionId !== sessionId) {
      return { ok: false, error: 'Không phải lượt xử lý của bạn.' };
    }
    const player = this.getPlayer(sessionId);
    if (!player) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const p = this.pending;
    if (action === 'reroll') {
      const gearIdx = player.oneTimeGear.findIndex((id) => ZOO_CARD_MAP[id]?.gearEffect === 'reroll_2');
      if (gearIdx === -1 || p.rerollUsed) return { ok: false, error: 'Không thể dùng Bí Ngô May Mắn.' };
      const chosen = Array.from(new Set(diceIndices || []))
        .filter((i) => Number.isInteger(i) && i >= 0 && i < p.dice.length)
        .slice(0, 2);
      if (chosen.length === 0) return { ok: false, error: 'Chọn 1 hoặc 2 viên xúc xắc để tung lại.' };

      const gearId = player.oneTimeGear.splice(gearIdx, 1)[0];
      for (const di of chosen) p.dice[di] = rollDie();
      p.rerollUsed = true;
      p.canReroll = false;

      const total = p.dice.reduce((a, b) => a + b, 0) + p.permanentBonus + p.tempBonus;
      this.pushEvent({
        type: 'gear_used',
        seat: player.seat,
        cardId: gearId,
        effect: 'reroll_2',
        detail: `Tung lại ${chosen.length} xúc xắc`,
      });
      this.pushEvent({
        type: 'capture_attempt',
        seat: player.seat,
        slotIndex: p.slotIndex,
        targetCardId: p.targetCardId,
        approach: p.approach,
        cardCount: p.playedCardIds.length,
        dice: [...p.dice],
        bonus: p.permanentBonus + p.tempBonus,
        total,
        threshold: p.threshold,
        isReroll: true,
        rerolledIndices: chosen,
      });

      if (total >= p.threshold) {
        this.pending = null;
        this.finalizeCaptureSuccess(player, p.slotIndex, p.targetCardId, p.playedCardIds, total, p.threshold);
        this.onChange();
        return { ok: true };
      }
      if (!p.canBoost) {
        this.pending = null;
        this.enterFailOrAutoDiscard(
          player,
          p.slotIndex,
          p.targetCardId,
          p.approach,
          p.playedCardIds,
          p.dice,
          total,
          p.threshold,
        );
      }
      this.onChange();
      return { ok: true };
    }

    if (action === 'boost') {
      const gearIdx = player.oneTimeGear.findIndex((id) => ZOO_CARD_MAP[id]?.gearEffect === 'boost_plus2');
      if (gearIdx === -1 || p.boostUsed) return { ok: false, error: 'Không thể dùng Chậu Mật Hoa.' };
      const gearId = player.oneTimeGear.splice(gearIdx, 1)[0];
      p.tempBonus += 2;
      p.boostUsed = true;
      p.canBoost = false;

      const total = p.dice.reduce((a, b) => a + b, 0) + p.permanentBonus + p.tempBonus;
      this.pushEvent({
        type: 'gear_used',
        seat: player.seat,
        cardId: gearId,
        effect: 'boost_plus2',
        detail: '+2 điểm cho lượt tung',
      });
      this.pushEvent({
        type: 'capture_attempt',
        seat: player.seat,
        slotIndex: p.slotIndex,
        targetCardId: p.targetCardId,
        approach: p.approach,
        cardCount: p.playedCardIds.length,
        dice: [...p.dice],
        bonus: p.permanentBonus + p.tempBonus,
        total,
        threshold: p.threshold,
        isReroll: true,
      });

      if (total >= p.threshold) {
        this.pending = null;
        this.finalizeCaptureSuccess(player, p.slotIndex, p.targetCardId, p.playedCardIds, total, p.threshold);
        this.onChange();
        return { ok: true };
      }
      if (!p.canReroll) {
        this.pending = null;
        this.enterFailOrAutoDiscard(
          player,
          p.slotIndex,
          p.targetCardId,
          p.approach,
          p.playedCardIds,
          p.dice,
          total,
          p.threshold,
        );
      }
      this.onChange();
      return { ok: true };
    }

    // confirm
    const total = p.dice.reduce((a, b) => a + b, 0) + p.permanentBonus + p.tempBonus;
    this.pending = null;
    if (total >= p.threshold) {
      this.finalizeCaptureSuccess(player, p.slotIndex, p.targetCardId, p.playedCardIds, total, p.threshold);
    } else {
      this.enterFailOrAutoDiscard(
        player,
        p.slotIndex,
        p.targetCardId,
        p.approach,
        p.playedCardIds,
        p.dice,
        total,
        p.threshold,
      );
    }
    this.onChange();
    return { ok: true };
  }

  private enterFailOrAutoDiscard(
    player: ServerPlayer,
    slotIndex: number,
    targetId: string,
    approach: ApproachType,
    playedCardIds: string[],
    dice: number[],
    total: number,
    threshold: number,
  ): void {
    const canRescue = player.oneTimeGear.some((id) => ZOO_CARD_MAP[id]?.gearEffect === 'rescue_boat');
    if (canRescue || playedCardIds.length > 1) {
      this.pauseTurnTimer();
      this.pending = {
        phase: 'discard_on_fail',
        actorSessionId: player.sessionId,
        slotIndex,
        targetCardId: targetId,
        approach,
        playedCardIds,
        dice,
        total,
        threshold,
        canRescue,
      };
      return;
    }

    // Auto discard the single card played
    const idx = player.hand.findIndex((c) => c.id === playedCardIds[0]);
    if (idx !== -1) {
      const [removed] = player.hand.splice(idx, 1);
      this.careDiscard.push(removed);
    }
    const targetName = ZOO_CARD_MAP[targetId]?.name || targetId;
    this.pushEvent({
      type: 'capture_fail',
      seat: player.seat,
      slotIndex,
      cardId: targetId,
      rescued: false,
      total,
      threshold,
    });
    this.pushLog(`${player.name} trượt ${targetName} (${total}/${threshold}), bỏ 1 lá.`, 'fail');
    this.endTurn();
  }

  resolveFailChoice(sessionId: string, useRescue: boolean, discardCardId?: string): ActionResult {
    this.touch();
    if (!this.pending || this.pending.phase !== 'discard_on_fail') {
      return { ok: false, error: 'Không có lựa chọn xử lý trượt.' };
    }
    if (this.pending.actorSessionId !== sessionId) {
      return { ok: false, error: 'Không phải lượt xử lý của bạn.' };
    }
    const player = this.getPlayer(sessionId);
    if (!player) return { ok: false, error: 'Không tìm thấy người chơi.' };

    const p = this.pending;
    const targetName = ZOO_CARD_MAP[p.targetCardId]?.name || p.targetCardId;

    if (useRescue) {
      const rIdx = player.oneTimeGear.findIndex((id) => ZOO_CARD_MAP[id]?.gearEffect === 'rescue_boat');
      if (rIdx === -1) return { ok: false, error: 'Bạn không có Xuồng Cứu Hộ.' };
      const gearId = player.oneTimeGear.splice(rIdx, 1)[0];
      this.pending = null;
      this.drawCareCards(player, 1, 'rescue');
      this.pushEvent({
        type: 'gear_used',
        seat: player.seat,
        cardId: gearId,
        effect: 'rescue_boat',
        detail: 'Không mất bài & rút bù 1 lá',
      });
      this.pushEvent({
        type: 'capture_fail',
        seat: player.seat,
        slotIndex: p.slotIndex,
        cardId: p.targetCardId,
        rescued: true,
        total: p.total,
        threshold: p.threshold,
      });
      this.pushLog(`${player.name} trượt ${targetName} nhưng được Xuồng Cứu Hộ bảo vệ (+1 lá)!`, 'gear');
      this.endTurn();
      this.onChange();
      return { ok: true };
    }

    const chosenId =
      discardCardId && p.playedCardIds.includes(discardCardId)
        ? discardCardId
        : p.playedCardIds[0];
    const hIdx = player.hand.findIndex((c) => c.id === chosenId);
    if (hIdx !== -1) {
      const [removed] = player.hand.splice(hIdx, 1);
      this.careDiscard.push(removed);
    }
    this.pending = null;
    this.pushEvent({
      type: 'capture_fail',
      seat: player.seat,
      slotIndex: p.slotIndex,
      cardId: p.targetCardId,
      rescued: false,
      total: p.total,
      threshold: p.threshold,
    });
    this.pushLog(`${player.name} trượt ${targetName} (${p.total}/${p.threshold}), bỏ 1 lá.`, 'fail');
    this.endTurn();
    this.onChange();
    return { ok: true };
  }

  private finalizeCaptureSuccess(
    player: ServerPlayer,
    slotIndex: number,
    targetId: string,
    playedCardIds: string[],
    total: number,
    threshold: number,
  ): void {
    // Discard all played Care cards
    const set = new Set(playedCardIds);
    const kept: CareCard[] = [];
    for (const c of player.hand) {
      if (set.has(c.id)) this.careDiscard.push(c);
      else kept.push(c);
    }
    player.hand = kept;

    const def = ZOO_CARD_MAP[targetId];
    this.board[slotIndex] = null;
    if (def.kind === 'gear') {
      if (def.gearMode === 'permanent') player.permanentGear.push(targetId);
      else player.oneTimeGear.push(targetId);
    } else {
      if (!player.capturedAnimals.includes(targetId)) {
        player.capturedAnimals.push(targetId);
      }
    }

    this.pushEvent({
      type: 'capture_success',
      seat: player.seat,
      slotIndex,
      cardId: targetId,
      isLegendary: def.kind === 'legendary',
      isGear: def.kind === 'gear',
      total,
      threshold,
    });

    this.pushLog(
      `${player.name} thu phục thành công ${def.name}${def.vp > 0 ? ` (+${def.vp} VP)` : ' (Trang bị)'} [${total}/${threshold}]!`,
      def.kind === 'legendary' ? 'legendary' : 'success',
    );

    // Check immediate win: both legendaries captured
    const totalLegendaries = this.players.reduce(
      (sum, pl) =>
        sum + pl.capturedAnimals.filter((id) => ZOO_CARD_MAP[id]?.kind === 'legendary').length,
      0,
    );
    if (totalLegendaries >= 2) {
      this.finishGame('both_legendaries');
      return;
    }

    // Refill empty slot (resolving any Event cards drawn)
    const waitingForEvent = this.refillBoardSlot(slotIndex);
    if (!waitingForEvent) {
      this.endTurn();
    }
  }

  private refillBoardSlot(slotIndex: number): boolean {
    while (this.zooDeck.length > 0 && this.board[slotIndex] === null) {
      const nextId = this.zooDeck.shift()!;
      const def = ZOO_CARD_MAP[nextId];
      if (def.kind !== 'event' || !def.eventEffect) {
        this.board[slotIndex] = nextId;
        return false;
      }

      const needsChoice = this.triggerEvent(nextId, def.eventEffect);
      if (needsChoice) {
        // Fill the slot after event? Better: fill slot immediately underneath event so board always shows 5 cards
        this.fillSlotNonEventSilent(slotIndex);
        return true;
      }
    }
    return false;
  }

  private fillSlotNonEventSilent(slotIndex: number): void {
    const deferred: string[] = [];
    while (this.zooDeck.length > 0 && this.board[slotIndex] === null) {
      const id = this.zooDeck.shift()!;
      if (ZOO_CARD_MAP[id]?.kind === 'event') deferred.push(id);
      else this.board[slotIndex] = id;
    }
    if (deferred.length > 0) {
      this.zooDeck.unshift(...deferred);
    }
  }

  private triggerEvent(cardId: string, effect: EventEffectId): boolean {
    const def = ZOO_CARD_MAP[cardId];
    const shieldedSeats: (0 | 1)[] = this.players
      .filter((p) => hasEventShield(p.permanentGear))
      .map((p) => p.seat);

    if (effect === 'golden_hour') {
      for (const pl of this.players) {
        this.drawCareCards(pl, 2, 'event');
      }
      this.pushEvent({
        type: 'event_triggered',
        cardId,
        effect,
        title: def.name,
        description: def.description || '',
        shieldedSeats: [],
      });
      this.pushLog(`Sự kiện: ${def.name} — Cả 2 cùng rút 2 lá!`, 'event');
      return false;
    }

    if (effect === 'renewal_festival') {
      // Find lowest-VP animal on board and replace it
      let targetSlot = -1;
      let lowestVp = Infinity;
      for (let i = 0; i < 5; i++) {
        const bid = this.board[i];
        if (!bid) continue;
        const bdef = ZOO_CARD_MAP[bid];
        if (bdef && bdef.kind === 'animal' && bdef.vp < lowestVp) {
          lowestVp = bdef.vp;
          targetSlot = i;
        }
      }
      let replacedCardId: string | undefined;
      if (targetSlot !== -1) {
        replacedCardId = this.board[targetSlot]!;
        this.board[targetSlot] = null;
        this.fillSlotNonEventSilent(targetSlot);
      }
      for (const pl of this.players) {
        this.drawCareCards(pl, 1, 'event');
      }
      this.pushEvent({
        type: 'event_triggered',
        cardId,
        effect,
        title: def.name,
        description: def.description || '',
        shieldedSeats: [],
        replacedCardId,
      });
      this.pushLog(`Sự kiện: ${def.name} — Thay thú ít điểm nhất & cả 2 rút 1 lá!`, 'event');
      return false;
    }

    // tropical_rain or gift_exchange (respects Guardian Statue event_shield)
    const eligible = this.players.filter(
      (p) => !hasEventShield(p.permanentGear) && p.hand.length > 0,
    );

    this.pushEvent({
      type: 'event_triggered',
      cardId,
      effect,
      title: def.name,
      description: def.description || '',
      shieldedSeats,
    });
    this.pushLog(`Sự kiện: ${def.name}!`, 'event');

    if (eligible.length === 0) {
      return false;
    }

    this.pauseTurnTimer();
    this.giftSelections.clear();
    this.pending = {
      phase: effect === 'tropical_rain' ? 'event_discard' : 'event_gift',
      eventCardId: cardId,
      eventEffect: effect,
      pendingSessionIds: eligible.map((p) => p.sessionId),
      submittedSessionIds: [],
    };
    return true;
  }

  resolveEventChoice(sessionId: string, cardId: string): ActionResult {
    this.touch();
    if (
      !this.pending ||
      (this.pending.phase !== 'event_discard' && this.pending.phase !== 'event_gift')
    ) {
      return { ok: false, error: 'Không có sự kiện đang chờ lựa chọn.' };
    }
    const p = this.pending;
    if (!p.pendingSessionIds.includes(sessionId)) {
      return { ok: false, error: 'Bạn không cần chọn lá cho sự kiện này.' };
    }
    if (p.submittedSessionIds.includes(sessionId)) {
      return { ok: false, error: 'Bạn đã chọn xong.' };
    }
    const player = this.getPlayer(sessionId);
    if (!player) return { ok: false, error: 'Không tìm thấy người chơi.' };
    const cIdx = player.hand.findIndex((c) => c.id === cardId);
    if (cIdx === -1) return { ok: false, error: 'Lá bài không nằm trên tay bạn.' };

    if (p.phase === 'event_discard') {
      const [removed] = player.hand.splice(cIdx, 1);
      this.careDiscard.push(removed);
      p.submittedSessionIds.push(sessionId);
      this.pushLog(`${player.name} đã bỏ 1 lá do Cơn Mưa Rừng Nhiệt Đới.`, 'event');
    } else {
      this.giftSelections.set(sessionId, cardId);
      p.submittedSessionIds.push(sessionId);
      this.pushLog(`${player.name} đã bí mật chọn quà tặng.`, 'event');
    }

    const allDone = p.pendingSessionIds.every((sid) => p.submittedSessionIds.includes(sid));
    if (allDone) {
      if (p.phase === 'event_gift') {
        const gifts: Array<{ from: ServerPlayer; to: ServerPlayer; card: CareCard }> = [];
        for (const sid of p.pendingSessionIds) {
          const from = this.getPlayer(sid);
          const giftCardId = this.giftSelections.get(sid);
          if (!from || !giftCardId) continue;
          const to = this.getOpponent(from.seat);
          if (!to) continue;
          const idx = from.hand.findIndex((c) => c.id === giftCardId);
          if (idx === -1) continue;
          const [card] = from.hand.splice(idx, 1);
          gifts.push({ from, to, card });
        }
        for (const g of gifts) {
          g.to.hand.push(g.card);
        }
        this.pushLog('Đã hoàn tất Trao Đổi Quà Tặng!', 'event');
      }
      this.giftSelections.clear();
      this.pending = null;
      this.endTurn();
    }

    this.onChange();
    return { ok: true };
  }

  private endTurn(): void {
    if (this.phase !== 'playing') return;
    if (this.endAfterCurrentTurn) {
      this.finishGame('deck_depleted');
      return;
    }
    this.turnSeat = this.turnSeat === 0 ? 1 : 0;
    this.turnNumber += 1;
    this.scheduleTurnTimer(TURN_DURATION_MS);
  }

  private handleTurnTimeout(): void {
    if (this.phase !== 'playing' || this.pending) return;
    const player = this.players.find((p) => p.seat === this.turnSeat);
    if (!player) return;

    const limit = getHandLimit(player.permanentGear);
    if (player.hand.length >= limit && player.hand.length > 0) {
      const [removed] = player.hand.splice(0, 1);
      this.careDiscard.push(removed);
    }
    this.drawCareCards(player, 1, 'reload');
    this.pushLog(`${player.name} hết giờ, hệ thống tự rút 1 lá.`, 'info');
    this.endTurn();
    this.onChange();
  }

  private finishGame(reason: GameOverSummary['reason']): void {
    this.clearTurnTimer();
    this.turnDeadline = null;
    this.pausedRemainingMs = null;
    this.pending = null;
    this.phase = 'finished';
    this.finishedAt = Date.now();

    const summary = calculateFinalScores(this.getPublicPlayers(), reason);
    this.gameOver = summary;
    this.pushEvent({ type: 'game_over', summary });

    if (summary.winnerSeat === null) {
      this.pushLog('Trận đấu kết thúc với tỷ số HÒA!', 'legendary');
    } else {
      const winner = summary.players.find((p) => p.seat === summary.winnerSeat);
      this.pushLog(`${winner?.name ?? 'Người chơi'} chiến thắng với ${winner?.totalVp ?? 0} VP!`, 'legendary');
    }
  }

  sendEmote(sessionId: string, emoteId: string): ActionResult {
    this.touch();
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (!EMOTE_MAP[emoteId]) return { ok: false, error: 'Emote không hợp lệ.' };
    this.pushEvent({ type: 'emote', seat: p.seat, emoteId });
    this.onChange();
    return { ok: true };
  }

  sendChat(sessionId: string, text: string): ActionResult {
    this.touch();
    const p = this.getPlayer(sessionId);
    if (!p) return { ok: false, error: 'Không tìm thấy người chơi.' };
    const clean = text.trim().slice(0, MAX_CHAT_LENGTH);
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };
    this.chatSeq += 1;
    this.chat.push({
      id: this.chatSeq,
      seat: p.seat,
      name: p.name,
      text: clean,
      time: Date.now(),
    });
    if (this.chat.length > MAX_LOG_ENTRIES) {
      this.chat = this.chat.slice(-MAX_LOG_ENTRIES);
    }
    this.onChange();
    return { ok: true };
  }

  rematch(sessionId: string): ActionResult {
    this.touch();
    if (!this.getPlayer(sessionId)) return { ok: false, error: 'Không tìm thấy người chơi.' };
    if (this.phase !== 'finished') return { ok: false, error: 'Trận đấu chưa kết thúc.' };
    if (this.players.length < 2) return { ok: false, error: 'Chờ đủ 2 người chơi.' };

    this.phase = 'lobby';
    this.finishedAt = null;
    this.gameOver = null;
    this.pending = null;
    this.clearTurnTimer();
    this.turnDeadline = null;
    this.pausedRemainingMs = null;
    for (const pl of this.players) {
      pl.ready = false;
      pl.hand = [];
      pl.capturedAnimals = [];
      pl.permanentGear = [];
      pl.oneTimeGear = [];
    }
    this.board = [null, null, null, null, null];
    this.events = [];
    this.pushLog('Đã quay lại phòng chờ để đấu lại!', 'info');
    this.onChange();
    return { ok: true };
  }

  private getPublicPlayers(): PlayerPublicState[] {
    return this.players.map((p) => ({
      sessionId: p.sessionId,
      seat: p.seat,
      name: p.name,
      avatarId: p.avatarId,
      connected: p.connected,
      ready: p.ready,
      handCount: p.hand.length,
      capturedAnimals: [...p.capturedAnimals],
      permanentGear: [...p.permanentGear],
      oneTimeGear: [...p.oneTimeGear],
      vp: calcAnimalsVp(p.capturedAnimals),
      animalCount: p.capturedAnimals.length,
    }));
  }

  getSnapshotFor(sessionId: string): GameStateSnapshot {
    const me = this.getPlayer(sessionId);
    return {
      roomId: this.roomId,
      phase: this.phase,
      players: this.getPublicPlayers(),
      mySeat: me ? me.seat : null,
      myHand: me ? [...me.hand] : [],
      turnSeat: this.turnSeat,
      turnNumber: this.turnNumber,
      turnDeadline: this.turnDeadline,
      pausedRemainingMs: this.pausedRemainingMs,
      board: [...this.board],
      zooDeckCount: this.zooDeck.length,
      careDeckCount: this.careDeck.length,
      careDiscardCount: this.careDiscard.length,
      careReshuffleCount: this.careReshuffleCount,
      endAfterCurrentTurn: this.endAfterCurrentTurn,
      pending: this.pending ? { ...this.pending } : null,
      events: [...this.events],
      eventSeq: this.eventSeq,
      logs: [...this.logs],
      chat: [...this.chat],
      gameOver: this.gameOver,
    };
  }
}
