export type CareColor = 'red' | 'blue' | 'green' | 'amber' | 'purple';

export type CareCard =
  | {
      id: string;
      kind: 'normal';
      color: CareColor;
      value: number;
    }
  | {
      id: string;
      kind: 'lucky_treat';
    };

export type Approach = 'feed' | 'play' | 'train';

export type ZooCardKind =
  | 'animal'
  | 'legendary'
  | 'gear_permanent'
  | 'gear_oneshot'
  | 'event';

export type GearEffectId =
  | 'feed_plus2'
  | 'play_plus2'
  | 'train_plus2'
  | 'all_plus1'
  | 'hand_limit_11'
  | 'event_immune'
  | 'reroll_2'
  | 'roll_plus2'
  | 'draw_2_free'
  | 'fail_rescue';

export type EventEffectId =
  | 'golden_hour'
  | 'rainstorm'
  | 'gift_exchange'
  | 'renovation';

export interface ZooThresholds {
  feed: number;
  play: number;
  train: number;
}

export interface ZooCardDef {
  id: number;
  key: string;
  name: string;
  kind: ZooCardKind;
  vp: number;
  thresholds?: ZooThresholds;
  assetType: 'pet' | 'item';
  assetFile: string;
  fx: string[];
  description?: string;
  gearEffect?: GearEffectId;
  eventEffect?: EventEffectId;
}

export type GamePhase =
  | 'lobby'
  | 'playing'
  | 'rolling'
  | 'capture_decision'
  | 'fail_discard'
  | 'event_prompt'
  | 'finished';

export interface ActiveCaptureState {
  playerId: string;
  targetSlotIndex: number;
  targetCard: ZooCardDef;
  approach: Approach;
  playedCards: CareCard[];
  dice: number[];
  rerolledIndices: number[];
  permanentBonus: number;
  nectarBonus: number;
  threshold: number;
  total: number;
  success: boolean;
  pumpkinUsed: boolean;
  nectarUsed: boolean;
  canUsePumpkin: boolean;
  canUseNectar: boolean;
  canUseCanoe: boolean;
  decisionDeadline: number | null;
  lastActionLabel?: string;
}

export interface ActiveEventState {
  card: ZooCardDef;
  pendingPlayerIds: string[];
  submittedPlayerIds: string[];
  immunePlayerIds: string[];
  summaryText: string;
  deadline: number | null;
}

export interface PlayerProfile {
  name: string;
  colorId: string;
  avatar: string;
}

export interface PlayerPublicView {
  id: string;
  name: string;
  colorId: string;
  avatar: string;
  connected: boolean;
  ready: boolean;
  isHost: boolean;
  handCount: number;
  /** Only populated for the viewing player themselves! Never sent for opponent. */
  hand?: CareCard[];
  capturedAnimals: ZooCardDef[];
  gears: ZooCardDef[];
  vpFromAnimals: number;
  animalCount: number;
  handLimit: number;
}

export interface ChatLogEntry {
  id: string;
  kind: 'system' | 'chat';
  senderId?: string;
  senderName?: string;
  senderColorId?: string;
  text: string;
  ts: number;
}

export interface EmotePayload {
  id: string;
  playerId: string;
  emoteKey: string;
  ts: number;
}

export interface PlayerScoreBreakdown {
  playerId: string;
  name: string;
  colorId: string;
  avatar: string;
  animalVp: number;
  bestKeeperBonus: number;
  totalVp: number;
  animalCount: number;
  legendaryCount: number;
}

export interface ScoreSummary {
  winnerId: string | 'tie';
  reason: 'both_legendaries' | 'care_deck_exhausted' | 'forfeit';
  tieBreak: boolean;
  players: [PlayerScoreBreakdown, PlayerScoreBreakdown];
}

export interface FxCue {
  id: string;
  effects: string[];
  target: 'center' | 'slot' | 'player' | 'opponent' | 'fullscreen';
  slotIndex?: number;
  playerId?: string;
  isLegendary?: boolean;
  sound?: string;
  voice?: string;
}

export interface SanitizedGameState {
  roomId: string;
  phase: GamePhase;
  players: PlayerPublicView[];
  currentTurnPlayerId: string | null;
  turnNumber: number;
  turnDeadline: number | null;
  pausedRemainingMs: number | null;
  landscape: (ZooCardDef | null)[];
  zooDeckCount: number;
  careDeckCount: number;
  careDiscardCount: number;
  careDeckReshuffles: number;
  finalTurnTriggered: boolean;
  activeCapture: ActiveCaptureState | null;
  activeEvent: ActiveEventState | null;
  scoreSummary: ScoreSummary | null;
  logs: ChatLogEntry[];
  lastLuckyTreatPlayerId: string | null;
  serverTime: number;
}

export interface CaptureOdds {
  probability: number;
  percent: number;
  minTotal: number;
  maxTotal: number;
  expectedTotal: number;
  guaranteed: boolean;
  impossible: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}
