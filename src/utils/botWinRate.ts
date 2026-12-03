import { GameControlSettings, GameId, MULTIPLAYER_GAME_CAPS } from '../types';

export function clampBotWinRate(rate?: number | null): number {
  if (typeof rate !== 'number' || !Number.isFinite(rate)) return 50;
  return Math.max(0, Math.min(100, Math.round(rate)));
}

export function resolveEffectiveBotWinRate(
  gameSettings: GameControlSettings | undefined,
  gameId: GameId
): number {
  if (!gameSettings) return 50;
  const globalRate = clampBotWinRate(gameSettings.globalBotWinRatePercent ?? 50);
  const perGameRate = gameSettings.games?.[gameId]?.botWinRatePercent;
  if (typeof perGameRate === 'number' && Number.isFinite(perGameRate) && perGameRate >= 0 && perGameRate <= 100) {
    return clampBotWinRate(perGameRate);
  }
  return globalRate;
}

export function isBotCapableGame(gameId: GameId): boolean {
  return Boolean(MULTIPLAYER_GAME_CAPS[gameId]?.supportsFriends);
}

/**
 * Returns true when this match/round is steered in the human player's favor,
 * false when steered in the bot's favor, calibrated accurately to winRatePercent (0..100).
 */
export function decideUserFavor(winRatePercent: number): boolean {
  const rate = clampBotWinRate(winRatePercent);
  if (rate <= 0) return false;
  if (rate >= 100) return true;
  return Math.random() * 100 < rate;
}

/**
 * Computes normalized bias in [-1, +1] where -1 = max bot advantage, 0 = neutral, +1 = max user advantage.
 */
export function getWinRateBias(winRatePercent: number): number {
  const rate = clampBotWinRate(winRatePercent);
  return (rate - 50) / 50;
}

/**
 * Rolls a weighted 6-sided die given optional per-face weight multipliers [w1..w6].
 */
export function rollWeightedDie(weights: [number, number, number, number, number, number]): number {
  const total = weights.reduce((acc, w) => acc + Math.max(0.01, w), 0);
  let r = Math.random() * total;
  for (let i = 0; i < 6; i++) {
    r -= Math.max(0.01, weights[i]);
    if (r <= 0) return i + 1;
  }
  return 6;
}

/**
 * Picks a dice roll (1..6) for either the human user or a bot opponent
 * using the configured winRatePercent (0..100).
 * Useful for Ludo & Snakes/Ladders where higher or tactical rolls shift win likelihood.
 */
export function rollBiasedBoardDie(
  winRatePercent: number,
  actor: 'user' | 'bot',
  preferredFaces: number[] = [6]
): number {
  const bias = getWinRateBias(winRatePercent); // -1..+1
  // For user: positive bias boosts high/preferred faces; negative bias reduces them.
  // For bot: inverted sign.
  const directional = actor === 'user' ? bias : -bias;
  if (Math.abs(directional) < 0.04) {
    return Math.floor(Math.random() * 6) + 1;
  }

  const weights: [number, number, number, number, number, number] = [1, 1, 1, 1, 1, 1];
  for (let face = 1; face <= 6; face++) {
    const isPreferred = preferredFaces.includes(face);
    const highFactor = (face - 3.5) / 2.5; // -1 for 1, +1 for 6
    const prefBoost = isPreferred ? 1.45 : 0;
    const score = directional * (highFactor * 0.9 + prefBoost);
    // Exponential weight bounded cleanly so gameplay stays natural unless extreme 0% or 100%
    const strength = Math.abs(directional) > 0.92 ? 2.4 : 1.35;
    weights[face - 1] = Math.max(0.08, Math.exp(score * strength));
  }
  return rollWeightedDie(weights);
}

/**
 * Evaluates a pool of candidate shuffled decks/deals and selects either a user-favorable
 * or bot-favorable deal calibrated to winRatePercent (0..100).
 * Keeps 100% authentic decks with zero duplicate cards.
 */
export function pickCalibratedDeal<T>(
  winRatePercent: number,
  generateCandidate: () => { deal: T; userEdgeScore: number }
): T {
  const rate = clampBotWinRate(winRatePercent);
  const absDiff = Math.abs(rate - 50);
  if (absDiff < 3) {
    return generateCandidate().deal;
  }

  const favorUser = decideUserFavor(rate);
  // Stronger win-rate skew searches more candidate deals to guarantee clear statistical control
  const sampleCount = absDiff >= 45 ? 16 : absDiff >= 25 ? 8 : 4;
  const candidates = Array.from({ length: sampleCount }, () => generateCandidate());
  candidates.sort((a, b) => a.userEdgeScore - b.userEdgeScore);

  if (favorUser) {
    // Pick from top quantile when user should win
    const topIdx = Math.max(0, candidates.length - 1 - Math.floor(Math.random() * (absDiff >= 40 ? 1 : 2)));
    return candidates[topIdx].deal;
  }
  // Pick from bottom quantile when bot should win
  const lowIdx = Math.min(candidates.length - 1, Math.floor(Math.random() * (absDiff >= 40 ? 1 : 2)));
  return candidates[lowIdx].deal;
}
