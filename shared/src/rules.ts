import { calculateCaptureOdds } from './probability.js';
import type {
  Approach,
  CaptureOdds,
  CareCard,
  PlayerScoreBreakdown,
  ScoreSummary,
  ZooCardDef,
} from './types.js';

export function isNormalCard(
  card: CareCard
): card is Extract<CareCard, { kind: 'normal' }> {
  return card.kind === 'normal';
}

export function getValidApproaches(cards: CareCard[]): Approach[] {
  if (cards.length < 1 || cards.length > 6) return [];
  const normal = cards.filter(isNormalCard);
  if (normal.length !== cards.length) return [];

  if (normal.length === 1) {
    return ['feed', 'play', 'train'];
  }

  const approaches: Approach[] = [];

  // Feed (Cho Ăn - Sảnh / Straight): strictly consecutive values, any colors
  const sortedVals = normal.map((c) => c.value).sort((a, b) => a - b);
  let isStraight = true;
  for (let i = 1; i < sortedVals.length; i++) {
    if (sortedVals[i] !== sortedVals[i - 1] + 1) {
      isStraight = false;
      break;
    }
  }
  if (isStraight) approaches.push('feed');

  // Play (Chơi Đùa - Bộ cùng số / Set): all same value
  const firstVal = normal[0].value;
  if (normal.every((c) => c.value === firstVal)) {
    approaches.push('play');
  }

  // Train (Huấn Luyện - Đồng chất / Flush): all same color
  const firstColor = normal[0].color;
  if (normal.every((c) => c.color === firstColor)) {
    approaches.push('train');
  }

  return approaches;
}

export function getHandLimit(gears: ZooCardDef[]): number {
  return gears.some((g) => g.gearEffect === 'hand_limit_11') ? 11 : 9;
}

export function hasEventImmunity(gears: ZooCardDef[]): boolean {
  return gears.some((g) => g.gearEffect === 'event_immune');
}

export function getPermanentBonus(gears: ZooCardDef[], approach: Approach): number {
  let bonus = 0;
  for (const g of gears) {
    if (g.gearEffect === 'all_plus1') bonus += 1;
    if (approach === 'feed' && g.gearEffect === 'feed_plus2') bonus += 2;
    if (approach === 'play' && g.gearEffect === 'play_plus2') bonus += 2;
    if (approach === 'train' && g.gearEffect === 'train_plus2') bonus += 2;
  }
  return bonus;
}

export function getBestApproach(
  cards: CareCard[],
  target: ZooCardDef,
  gears: ZooCardDef[],
  override?: Approach
): {
  approach: Approach;
  threshold: number;
  bonus: number;
  odds: CaptureOdds;
  validApproaches: Approach[];
} | null {
  if (!target.thresholds) return null;
  const validApproaches = getValidApproaches(cards);
  if (validApproaches.length === 0) return null;

  if (override && validApproaches.includes(override)) {
    const threshold = target.thresholds[override];
    const bonus = getPermanentBonus(gears, override);
    const odds = calculateCaptureOdds(cards.length, threshold, bonus);
    return { approach: override, threshold, bonus, odds, validApproaches };
  }

  let best: {
    approach: Approach;
    threshold: number;
    bonus: number;
    odds: CaptureOdds;
  } | null = null;

  for (const approach of validApproaches) {
    const threshold = target.thresholds[approach];
    const bonus = getPermanentBonus(gears, approach);
    const odds = calculateCaptureOdds(cards.length, threshold, bonus);
    if (
      !best ||
      odds.probability > best.odds.probability + 1e-9 ||
      (Math.abs(odds.probability - best.odds.probability) <= 1e-9 &&
        threshold - bonus < best.threshold - best.bonus)
    ) {
      best = { approach, threshold, bonus, odds };
    }
  }

  return best ? { ...best, validApproaches } : null;
}

export interface ScoreInputPlayer {
  id: string;
  name: string;
  colorId: string;
  avatar: string;
  capturedAnimals: ZooCardDef[];
}

export function calculateFinalScores(
  p1: ScoreInputPlayer,
  p2: ScoreInputPlayer,
  reason: ScoreSummary['reason']
): ScoreSummary {
  const c1 = p1.capturedAnimals.length;
  const c2 = p2.capturedAnimals.length;

  let b1 = 0;
  let b2 = 0;
  if (c1 > c2) {
    b1 = 3;
  } else if (c2 > c1) {
    b2 = 3;
  } else {
    b1 = 2;
    b2 = 2;
  }

  const vp1 = p1.capturedAnimals.reduce((s, c) => s + c.vp, 0);
  const vp2 = p2.capturedAnimals.reduce((s, c) => s + c.vp, 0);

  const leg1 = p1.capturedAnimals.filter((c) => c.kind === 'legendary').length;
  const leg2 = p2.capturedAnimals.filter((c) => c.kind === 'legendary').length;

  const s1: PlayerScoreBreakdown = {
    playerId: p1.id,
    name: p1.name,
    colorId: p1.colorId,
    avatar: p1.avatar,
    animalVp: vp1,
    bestKeeperBonus: b1,
    totalVp: vp1 + b1,
    animalCount: c1,
    legendaryCount: leg1,
  };

  const s2: PlayerScoreBreakdown = {
    playerId: p2.id,
    name: p2.name,
    colorId: p2.colorId,
    avatar: p2.avatar,
    animalVp: vp2,
    bestKeeperBonus: b2,
    totalVp: vp2 + b2,
    animalCount: c2,
    legendaryCount: leg2,
  };

  let winnerId: string | 'tie' = 'tie';
  let tieBreak = false;

  if (s1.totalVp > s2.totalVp) {
    winnerId = s1.playerId;
  } else if (s2.totalVp > s1.totalVp) {
    winnerId = s2.playerId;
  } else if (s1.animalCount > s2.animalCount) {
    winnerId = s1.playerId;
    tieBreak = true;
  } else if (s2.animalCount > s1.animalCount) {
    winnerId = s2.playerId;
    tieBreak = true;
  } else {
    winnerId = 'tie';
  }

  return {
    winnerId,
    reason,
    tieBreak,
    players: [s1, s2],
  };
}
