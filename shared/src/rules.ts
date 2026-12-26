import { ZOO_CARD_MAP } from './cards.js';
import type {
  ApproachType,
  CareCard,
  CardSuit,
  GameOverSummary,
  PlayerPublicState,
  PlayerScoreBreakdown,
} from './types.js';

export const DICE_FACES = [1, 2, 2, 3, 3, 4] as const;
export const MAX_DICE = 6;
export const DEFAULT_HAND_LIMIT = 9;
export const EXPLORER_HAND_LIMIT = 11;

export const CARD_SUITS: CardSuit[] = ['red', 'blue', 'green', 'orange', 'purple'];

export const APPROACH_LABELS: Record<ApproachType, string> = {
  feed: 'Cho Ăn',
  play: 'Chơi Đùa',
  train: 'Huấn Luyện',
};

export const APPROACH_RULE_HINTS: Record<ApproachType, string> = {
  feed: 'Sảnh số liên tiếp',
  play: 'Bộ cùng số',
  train: 'Đồng chất cùng màu',
};

export function validateApproach(cards: CareCard[], approach: ApproachType): boolean {
  if (cards.length < 1 || cards.length > MAX_DICE) return false;
  const nums: Array<{ suit: CardSuit; value: number }> = [];
  for (const c of cards) {
    if (c.kind !== 'number') return false;
    nums.push({ suit: c.suit, value: c.value });
  }
  if (nums.length === 1) return true;

  if (approach === 'feed') {
    const sorted = nums.map((n) => n.value).sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] !== sorted[i - 1] + 1) return false;
    }
    return true;
  }

  if (approach === 'play') {
    const first = nums[0].value;
    return nums.every((n) => n.value === first);
  }

  if (approach === 'train') {
    const first = nums[0].suit;
    return nums.every((n) => n.suit === first);
  }

  return false;
}

export function getValidApproaches(cards: CareCard[]): ApproachType[] {
  const list: ApproachType[] = [];
  if (validateApproach(cards, 'feed')) list.push('feed');
  if (validateApproach(cards, 'play')) list.push('play');
  if (validateApproach(cards, 'train')) list.push('train');
  return list;
}

export function getPermanentBonus(permanentGearIds: string[], approach: ApproachType): number {
  let bonus = 0;
  for (const id of permanentGearIds) {
    const def = ZOO_CARD_MAP[id];
    if (!def?.gearEffect) continue;
    if (def.gearEffect === 'all_plus1') bonus += 1;
    if (def.gearEffect === 'feed_plus2' && approach === 'feed') bonus += 2;
    if (def.gearEffect === 'play_plus2' && approach === 'play') bonus += 2;
    if (def.gearEffect === 'train_plus2' && approach === 'train') bonus += 2;
  }
  return bonus;
}

export function getHandLimit(permanentGearIds: string[]): number {
  const hasTent = permanentGearIds.some((id) => ZOO_CARD_MAP[id]?.gearEffect === 'hand_limit_11');
  return hasTent ? EXPLORER_HAND_LIMIT : DEFAULT_HAND_LIMIT;
}

export function hasEventShield(permanentGearIds: string[]): boolean {
  return permanentGearIds.some((id) => ZOO_CARD_MAP[id]?.gearEffect === 'event_shield');
}

export function calcAnimalsVp(capturedAnimalIds: string[]): number {
  let total = 0;
  for (const id of capturedAnimalIds) {
    const def = ZOO_CARD_MAP[id];
    if (def && (def.kind === 'animal' || def.kind === 'legendary')) {
      total += def.vp;
    }
  }
  return total;
}

export function calculateFinalScores(
  players: PlayerPublicState[],
  reason: GameOverSummary['reason'],
): GameOverSummary {
  const count0 = players[0]?.capturedAnimals.length ?? 0;
  const count1 = players[1]?.capturedAnimals.length ?? 0;

  let bonus0 = 0;
  let bonus1 = 0;
  if (count0 > count1) {
    bonus0 = 3;
  } else if (count1 > count0) {
    bonus1 = 3;
  } else if (players.length === 2) {
    bonus0 = 2;
    bonus1 = 2;
  }

  const breakdowns: PlayerScoreBreakdown[] = players.map((p, idx) => {
    const baseVp = calcAnimalsVp(p.capturedAnimals);
    const bestKeeperBonus = idx === 0 ? bonus0 : bonus1;
    return {
      seat: p.seat,
      sessionId: p.sessionId,
      name: p.name,
      avatarId: p.avatarId,
      baseVp,
      bestKeeperBonus,
      totalVp: baseVp + bestKeeperBonus,
      animalCount: p.capturedAnimals.length,
      capturedAnimals: [...p.capturedAnimals],
    };
  });

  let winnerSeat: 0 | 1 | null = null;
  if (breakdowns.length === 2) {
    const [a, b] = breakdowns;
    if (a.totalVp > b.totalVp) winnerSeat = a.seat;
    else if (b.totalVp > a.totalVp) winnerSeat = b.seat;
    else if (a.animalCount > b.animalCount) winnerSeat = a.seat;
    else if (b.animalCount > a.animalCount) winnerSeat = b.seat;
    else winnerSeat = null;
  }

  return {
    reason,
    winnerSeat,
    players: breakdowns,
  };
}
