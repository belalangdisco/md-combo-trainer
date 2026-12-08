import { describe, it, expect } from 'vitest';
import type { CardInfo, Deck } from '../src/types/card';
import { COMBO_LIBRARY } from '../src/data/comboLibrary';
import { PRESET_DECKS } from '../src/data/presetDecks';
import { computeBoardAtStep } from '../src/engine/comboSimulator';
import { generateDynamicCombosForDeck, resolveCombosForDeck } from '../src/engine/dynamicComboGenerator';

function makeCard(partial: Partial<CardInfo> & { id: number; name: string; type: string }): CardInfo {
  return {
    desc: '',
    imageUrl: '',
    imageUrlSmall: '',
    ...partial,
  };
}

describe('dynamicComboGenerator', () => {
  it('generates 1-Card, 2-Card, Anti-Handtrap, and Max Combo for newly imported Extra Deck decks', () => {
    const importedDeck: Deck = {
      id: 'imported-cyberse',
      name: 'Cyberse Custom',
      source: 'ydk',
      createdAt: 1,
      main: [
        { id: 1001, qty: 3 }, // starter monster
        { id: 1002, qty: 3 }, // extender monster
        { id: 1003, qty: 3 }, // search spell
        { id: 1004, qty: 2 }, // trap
        { id: 14558127, qty: 3 }, // Ash Blossom
      ],
      extra: [
        { id: 2001, qty: 1 }, // Link boss
        { id: 2002, qty: 1 }, // Xyz boss
      ],
      side: [],
    };

    const cardMap = new Map<number, CardInfo>([
      [1001, makeCard({ id: 1001, name: 'Cyberse Starter', type: 'Effect Monster', level: 4, desc: 'If this card is Normal or Special Summoned: You can add 1 Cyberse monster.' })],
      [1002, makeCard({ id: 1002, name: 'Cyberse Extender', type: 'Effect Monster', level: 4, desc: 'You can Special Summon this card from your hand.' })],
      [1003, makeCard({ id: 1003, name: 'Cynet Mining', type: 'Spell Card', desc: 'Add 1 Level 4 or lower Cyberse monster.' })],
      [1004, makeCard({ id: 1004, name: 'Cynetic Trap', type: 'Trap Card', desc: 'Negate an effect.' })],
      [14558127, makeCard({ id: 14558127, name: 'Ash Blossom', type: 'Tuner Monster', level: 3, desc: 'Quick Effect: Discard this card.' })],
      [2001, makeCard({ id: 2001, name: 'Accesscode Link Boss', type: 'Link Monster', atk: 2300 })],
      [2002, makeCard({ id: 2002, name: 'Firewall Xyz Boss', type: 'XYZ Monster', atk: 2500 })],
    ]);

    const generated = generateDynamicCombosForDeck(importedDeck, cardMap);
    expect(generated.length).toBe(4);
    expect(generated.every((c) => c.isDynamic === true)).toBe(true);
    expect(generated.map((c) => c.tag)).toEqual(['1-Card', '2-Card', 'Anti-Handtrap', 'Max Combo']);

    for (const combo of generated) {
      const start = computeBoardAtStep(combo, 0);
      expect(start.board.hand).toHaveLength(5);
      expect(start.board.emz.every((s) => s === null)).toBe(true);
      expect(start.board.mmz.every((s) => s === null)).toBe(true);
      expect(start.board.st.every((s) => s === null)).toBe(true);
      expect(combo.starterGroups.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('works cleanly for Main-Deck-only imports even with empty offline cardMap', () => {
    const mainOnlyDeck: Deck = {
      id: 'imported-main-only',
      name: 'Main Deck Control',
      source: 'ydke',
      createdAt: 2,
      main: [
        { id: 3001, qty: 3 },
        { id: 3002, qty: 3 },
        { id: 3003, qty: 3 },
      ],
      extra: [],
      side: [],
    };

    const generated = generateDynamicCombosForDeck(mainOnlyDeck, new Map());
    expect(generated.length).toBeGreaterThanOrEqual(3);
    for (const combo of generated) {
      const start = computeBoardAtStep(combo, 0);
      expect(start.board.hand).toHaveLength(5);
    }

    const emptyDeck: Deck = { id: 'empty', name: 'Empty', source: 'ydk', createdAt: 3, main: [], extra: [], side: [] };
    expect(generateDynamicCombosForDeck(emptyDeck, new Map())).toEqual([]);
  });

  it('resolveCombosForDeck prefers curated combos for preset decks and dynamic for unknown decks', () => {
    const triLyrilusc = PRESET_DECKS.find((d) => d.id === 'mdm-tri-brigade-lyrilusc-dec-2026-')!;
    const presetCombos = resolveCombosForDeck(triLyrilusc, COMBO_LIBRARY, [], new Map());
    expect(presetCombos.some((c) => c.isDynamic)).toBe(false);
    expect(presetCombos.length).toBeGreaterThanOrEqual(10);

    const unknownDeck: Deck = {
      id: 'custom-unknown',
      name: 'Unknown Import',
      source: 'ydk',
      createdAt: 4,
      main: [{ id: 9001, qty: 3 }, { id: 9002, qty: 2 }],
      extra: [{ id: 9101, qty: 1 }],
      side: [],
    };
    const resolved = resolveCombosForDeck(unknownDeck, COMBO_LIBRARY, [], new Map());
    expect(resolved.length).toBeGreaterThanOrEqual(3);
    expect(resolved.every((c) => c.isDynamic)).toBe(true);
  });
});
