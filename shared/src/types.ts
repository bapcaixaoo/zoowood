export type CardSuit = 'red' | 'blue' | 'green' | 'orange' | 'purple';

export type ApproachType = 'feed' | 'play' | 'train';

export type CareCard =
  | { id: string; kind: 'number'; suit: CardSuit; value: number }
  | { id: string; kind: 'lucky_treat' };

export type ZooCardKind = 'animal' | 'legendary' | 'gear' | 'event';

export type GearEffectId =
  | 'feed_plus2'
  | 'play_plus2'
  | 'train_plus2'
  | 'all_plus1'
  | 'hand_limit_11'
  | 'event_shield'
  | 'reroll_2'
  | 'boost_plus2'
  | 'draw_2_free'
  | 'rescue_boat';

export type EventEffectId =
  | 'golden_hour'
  | 'tropical_rain'
  | 'gift_exchange'
  | 'renewal_festival';

export type KenneyFxPreset =
  | 'spark_burst'
  | 'heart_bloom'
  | 'leaf_swirl'
  | 'water_splash'
  | 'feather_gold'
  | 'frost_ring'
  | 'fire_ring'
  | 'holy_aura'
  | 'legendary_unicorn'
  | 'legendary_dragon'
  | 'gear_glow'
  | 'event_sun'
  | 'event_rain'
  | 'event_swap'
  | 'event_breeze';

export interface ZooCardDef {
  id: string;
  order: number;
  name: string;
  kind: ZooCardKind;
  vp: number;
  thresholds?: Record<ApproachType, number>;
  modelFile?: string;
  itemImage?: string;
  gearMode?: 'permanent' | 'one_time';
  gearEffect?: GearEffectId;
  eventEffect?: EventEffectId;
  description?: string;
  fxPreset: KenneyFxPreset;
}

export interface AvatarDef {
  id: string;
  name: string;
  role: string;
  modelFile: string;
}

export interface EmoteDef {
  id: string;
  label: string;
  imageFile: string;
}

export interface TetTrack {
  title: string;
  startSeconds: number;
}

export type GamePhase = 'lobby' | 'playing' | 'finished';

export interface PlayerPublicState {
  sessionId: string;
  seat: 0 | 1;
  name: string;
  avatarId: string;
  connected: boolean;
  ready: boolean;
  handCount: number;
  capturedAnimals: string[];
  permanentGear: string[];
  oneTimeGear: string[];
  vp: number;
  animalCount: number;
}

export interface PendingRerollOrBoost {
  phase: 'reroll_or_boost';
  actorSessionId: string;
  slotIndex: number;
  targetCardId: string;
  approach: ApproachType;
  playedCardIds: string[];
  dice: number[];
  permanentBonus: number;
  tempBonus: number;
  threshold: number;
  rerollUsed: boolean;
  boostUsed: boolean;
  canReroll: boolean;
  canBoost: boolean;
}

export interface PendingDiscardOnFail {
  phase: 'discard_on_fail';
  actorSessionId: string;
  slotIndex: number;
  targetCardId: string;
  approach: ApproachType;
  playedCardIds: string[];
  dice: number[];
  total: number;
  threshold: number;
  canRescue: boolean;
}

export interface PendingEventChoice {
  phase: 'event_discard' | 'event_gift';
  eventCardId: string;
  eventEffect: EventEffectId;
  pendingSessionIds: string[];
  submittedSessionIds: string[];
}

export type PendingInteraction =
  | PendingRerollOrBoost
  | PendingDiscardOnFail
  | PendingEventChoice;

export type MatchEvent =
  | {
      seq: number;
      type: 'game_started';
      firstTurnSeat: 0 | 1;
    }
  | {
      seq: number;
      type: 'cards_drawn';
      seat: 0 | 1;
      count: number;
      luckyTreats: number;
      reshuffled: boolean;
      source: 'reload' | 'gear' | 'event' | 'rescue';
    }
  | {
      seq: number;
      type: 'capture_attempt';
      seat: 0 | 1;
      slotIndex: number;
      targetCardId: string;
      approach: ApproachType;
      cardCount: number;
      dice: number[];
      bonus: number;
      total: number;
      threshold: number;
      isReroll?: boolean;
      rerolledIndices?: number[];
    }
  | {
      seq: number;
      type: 'gear_used';
      seat: 0 | 1;
      cardId: string;
      effect: GearEffectId;
      detail: string;
    }
  | {
      seq: number;
      type: 'capture_success';
      seat: 0 | 1;
      slotIndex: number;
      cardId: string;
      isLegendary: boolean;
      isGear: boolean;
      total: number;
      threshold: number;
    }
  | {
      seq: number;
      type: 'capture_fail';
      seat: 0 | 1;
      slotIndex: number;
      cardId: string;
      rescued: boolean;
      total: number;
      threshold: number;
    }
  | {
      seq: number;
      type: 'event_triggered';
      cardId: string;
      effect: EventEffectId;
      title: string;
      description: string;
      shieldedSeats: (0 | 1)[];
      replacedCardId?: string;
    }
  | {
      seq: number;
      type: 'deck_reshuffled';
      reshuffleCount: number;
      endAfterCurrentTurn: boolean;
    }
  | {
      seq: number;
      type: 'emote';
      seat: 0 | 1;
      emoteId: string;
    }
  | {
      seq: number;
      type: 'game_over';
      summary: GameOverSummary;
    };

export interface LogEntry {
  id: number;
  time: number;
  text: string;
  tone: 'info' | 'success' | 'fail' | 'event' | 'gear' | 'legendary';
}

export interface ChatMessage {
  id: number;
  seat: 0 | 1;
  name: string;
  text: string;
  time: number;
}

export interface PlayerScoreBreakdown {
  seat: 0 | 1;
  sessionId: string;
  name: string;
  avatarId: string;
  baseVp: number;
  bestKeeperBonus: number;
  totalVp: number;
  animalCount: number;
  capturedAnimals: string[];
}

export interface GameOverSummary {
  reason: 'both_legendaries' | 'deck_depleted';
  winnerSeat: 0 | 1 | null;
  players: PlayerScoreBreakdown[];
}

export interface GameStateSnapshot {
  roomId: string;
  phase: GamePhase;
  players: PlayerPublicState[];
  mySeat: 0 | 1 | null;
  myHand: CareCard[];
  turnSeat: 0 | 1;
  turnNumber: number;
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  board: (string | null)[];
  zooDeckCount: number;
  careDeckCount: number;
  careDiscardCount: number;
  careReshuffleCount: number;
  endAfterCurrentTurn: boolean;
  pending: PendingInteraction | null;
  events: MatchEvent[];
  eventSeq: number;
  logs: LogEntry[];
  chat: ChatMessage[];
  gameOver: GameOverSummary | null;
}
