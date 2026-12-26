import { DICE_FACES, MAX_DICE } from './rules.js';

// Exact DP distribution table for dice with faces [1, 2, 2, 3, 3, 4]
const DICE_SUM_COUNTS: number[][] = (() => {
  const table: number[][] = [[1]];
  for (let d = 1; d <= MAX_DICE; d++) {
    const prev = table[d - 1];
    const maxSum = d * 4;
    const curr = new Array<number>(maxSum + 1).fill(0);
    for (let s = 0; s < prev.length; s++) {
      if (prev[s] === 0) continue;
      for (const face of DICE_FACES) {
        curr[s + face] += prev[s];
      }
    }
    table.push(curr);
  }
  return table;
})();

/**
 * Exact probability (0..100, rounded to 1 decimal place) that rolling
 * `numDice` dice ([1,2,2,3,3,4]) plus `bonus` meets or exceeds `threshold`.
 */
export function calcWinProbability(numDice: number, bonus: number, threshold: number): number {
  const d = Math.max(0, Math.min(MAX_DICE, Math.floor(numDice)));
  if (d === 0) return bonus >= threshold ? 100 : 0;

  const needed = threshold - bonus;
  if (needed <= d) return 100;
  if (needed > d * 4) return 0;

  const dist = DICE_SUM_COUNTS[d];
  let wins = 0;
  let total = 0;
  for (let s = d; s < dist.length; s++) {
    total += dist[s];
    if (s >= needed) wins += dist[s];
  }
  return total === 0 ? 0 : Math.round((wins / total) * 1000) / 10;
}

export function calcWinProbabilityInt(numDice: number, bonus: number, threshold: number): number {
  return Math.round(calcWinProbability(numDice, bonus, threshold));
}
