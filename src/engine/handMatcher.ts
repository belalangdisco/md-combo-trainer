import type { Deck } from '../types/card';
import type { ComboGuide } from '../types/combo';

export function expandDeckMain(deck: Deck): number[] {
  const pool: number[] = [];
  for (const entry of deck.main) {
    for (let i = 0; i < entry.qty; i++) {
      pool.push(entry.id);
    }
  }
  return pool;
}

export function drawRandomHand(deck: Deck, handSize = 5, rng: () => number = Math.random): number[] {
  const pool = expandDeckMain(deck);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(handSize, pool.length));
}

/**
 * Checks whether a 5-card hand satisfies all starterGroups of a ComboGuide.
 * Uses distinct card slots in the hand so a single card cannot satisfy two different starter slots.
 */
export function isComboPlayableWithHand(handIds: number[], combo: ComboGuide): boolean {
  if (combo.starterGroups.length === 0) return false;

  const used = new Array<boolean>(handIds.length).fill(false);

  function backtrack(groupIdx: number): boolean {
    if (groupIdx >= combo.starterGroups.length) return true;
    const allowedIds = combo.starterGroups[groupIdx];
    for (let i = 0; i < handIds.length; i++) {
      if (!used[i] && allowedIds.includes(handIds[i])) {
        used[i] = true;
        if (backtrack(groupIdx + 1)) return true;
        used[i] = false;
      }
    }
    return false;
  }

  return backtrack(0);
}

export function matchCombosForHand(handIds: number[], combos: ComboGuide[]): ComboGuide[] {
  return combos.filter((combo) => isComboPlayableWithHand(handIds, combo));
}
