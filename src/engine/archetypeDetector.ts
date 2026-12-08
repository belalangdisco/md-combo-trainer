import type { Deck } from '../types/card';
import type { ComboGuide } from '../types/combo';

const ARCHETYPE_SIGNATURES: Array<{ archetype: string; ids: number[] }> = [
  { archetype: 'Live☆Twin Fiendsmith Spright', ids: [36326160, 73810864, 6636319, 60764609, 76145933] },
  { archetype: 'Branded Chaos Ritual', ids: [98684220, 24461358, 33599853, 97462632, 73819701] },
  { archetype: 'Tri-Brigade Lyrilusc', ids: [97949165, 34550857, 8491961, 87209160] },
  { archetype: 'Swordsoul Tenyi', ids: [20001443, 69248256, 87052196, 56465981] },
  { archetype: 'Floowandereeze', ids: [18940725, 54334420, 80611581, 41215808] },
  { archetype: 'Gladiator Beast Tri-Brigade', ids: [66863374, 30864377, 33652635, 14878871] },
  { archetype: 'Number 59 Crooked Cook', ids: [82697249, 11845050, 7150545, 33396948] },
  { archetype: 'Burn / Stall', ids: [24068492, 29843091, 62279055, 36468556] },
  { archetype: 'Chain Energy Burn', ids: [79323590, 91740879, 85742772, 3510565] },
];

export function detectDeckArchetype(deck: Deck): string {
  const allIds = new Set([
    ...deck.main.map((c) => c.id),
    ...deck.extra.map((c) => c.id),
  ]);

  let bestArchetype = deck.archetypeHint ?? 'Custom / General';
  let bestScore = 0;

  for (const sig of ARCHETYPE_SIGNATURES) {
    const score = sig.ids.reduce((acc, id) => acc + (allIds.has(id) ? 1 : 0), 0);
    if (score >= 2 && score > bestScore) {
      bestScore = score;
      bestArchetype = sig.archetype;
    }
  }
  return bestArchetype;
}

export function getCombosForDeck(deck: Deck, allCombos: ComboGuide[]): ComboGuide[] {
  const detected = detectDeckArchetype(deck);
  const matching = allCombos.filter(
    (c) => c.archetype.toLowerCase() === detected.toLowerCase() || c.archetype === deck.id
  );
  return matching;
}
