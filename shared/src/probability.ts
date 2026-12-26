import type { CaptureOdds } from './types.js';

export const DICE_FACES = [1, 2, 2, 3, 3, 4] as const;
export const MAX_DICE = 6;
export const DICE_SIDES = DICE_FACES.length; // 6

/**
 * Exact DP table: DICE_SUM_COUNTS[k][sum] = number of outcomes out of 6^k
 * where the sum of k dice from {1, 2, 2, 3, 3, 4} equals `sum`.
 */
export const DICE_SUM_COUNTS: number[][] = (() => {
  const table: number[][] = [];
  table[0] = [1];
  for (let k = 1; k <= MAX_DICE; k++) {
    const prev = table[k - 1];
    const curr = new Array<number>(k * 4 + 1).fill(0);
    for (let s = 0; s < prev.length; s++) {
      if (prev[s] === 0) continue;
      for (const face of DICE_FACES) {
        curr[s + face] += prev[s];
      }
    }
    table[k] = curr;
  }
  return table;
})();

export function calculateCaptureOdds(
  diceCount: number,
  threshold: number,
  bonus = 0
): CaptureOdds {
  const n = Math.max(0, Math.min(MAX_DICE, Math.floor(diceCount)));
  if (n === 0) {
    const ok = bonus >= threshold;
    return {
      probability: ok ? 1 : 0,
      percent: ok ? 100 : 0,
      minTotal: bonus,
      maxTotal: bonus,
      expectedTotal: bonus,
      guaranteed: ok,
      impossible: !ok,
    };
  }

  const counts = DICE_SUM_COUNTS[n];
  const totalOutcomes = Math.pow(DICE_SIDES, n);
  const neededFromDice = threshold - bonus;

  let winning = 0;
  for (let s = Math.max(n, neededFromDice); s < counts.length; s++) {
    winning += counts[s] ?? 0;
  }

  const probability = winning / totalOutcomes;
  const percent = Math.round(probability * 1000) / 10;

  return {
    probability,
    percent,
    minTotal: n * 1 + bonus,
    maxTotal: n * 4 + bonus,
    expectedTotal: Math.round((n * 2.5 + bonus) * 10) / 10,
    guaranteed: winning === totalOutcomes,
    impossible: winning === 0,
  };
}
