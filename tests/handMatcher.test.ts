import { describe, it, expect } from 'vitest';
import { PRESET_DECKS } from '../src/data/presetDecks';
import { COMBO_LIBRARY } from '../src/data/comboLibrary';
import { detectDeckArchetype, getCombosForDeck } from '../src/engine/archetypeDetector';
import { drawRandomHand, matchCombosForHand } from '../src/engine/handMatcher';

describe('handMatcher & archetypeDetector', () => {
  it('detects Tri-Brigade Lyrilusc preset and matches 2-card starter hand', () => {
    const deck = PRESET_DECKS.find((d) => d.id === 'mdm-tri-brigade-lyrilusc-dec-2026-')!;
    expect(detectDeckArchetype(deck)).toBe('Tri-Brigade Lyrilusc');
    const combos = getCombosForDeck(deck, COMBO_LIBRARY);
    expect(combos.length).toBeGreaterThanOrEqual(3);

    // Hand: Turquoise Warbler (97949165) + Cobalt Sparrow (34550857) + 3 Ash
    const matched = matchCombosForHand([97949165, 34550857, 14558127, 14558127, 14558127], combos);
    expect(matched.some((c) => c.id === 'tri-lyrilusc-2card-standard')).toBe(true);
  });

  it('does not let a single Bird Call satisfy two starter slots by itself', () => {
    const deck = PRESET_DECKS.find((d) => d.id === 'mdm-tri-brigade-lyrilusc-dec-2026-')!;
    const combos = getCombosForDeck(deck, COMBO_LIBRARY);
    // Only 1 Bird Call (45354718) + 4 Ash -> should NOT satisfy 2-card Warbler+Sparrow combo
    const matched = matchCombosForHand([45354718, 14558127, 14558127, 14558127, 10045474], combos);
    expect(matched.some((c) => c.id === 'tri-lyrilusc-2card-standard')).toBe(false);
  });

  it('draws 5 cards from a 40-card deck', () => {
    const hand = drawRandomHand(PRESET_DECKS[0], 5);
    expect(hand).toHaveLength(5);
  });
});
