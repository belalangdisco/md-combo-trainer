import { describe, it, expect } from 'vitest';
import { COMBO_LIBRARY } from '../src/data/comboLibrary';
import { PRESET_DECKS } from '../src/data/presetDecks';
import { getCombosForDeck } from '../src/engine/archetypeDetector';
import { computeBoardAtStep } from '../src/engine/comboSimulator';

describe('comboSimulator', () => {
  it('always returns normalized board slots (2 EMZ, 5 MMZ, 5 ST) and clamps indices', () => {
    expect(COMBO_LIBRARY.length).toBeGreaterThanOrEqual(61);
    for (const combo of COMBO_LIBRARY) {
      expect(combo.steps.length).toBeGreaterThanOrEqual(3);
      const first = computeBoardAtStep(combo, -5);
      expect(first.clampedIndex).toBe(0);
      expect(first.board.emz).toHaveLength(2);
      expect(first.board.mmz).toHaveLength(5);
      expect(first.board.st).toHaveLength(5);

      const last = computeBoardAtStep(combo, 999);
      expect(last.clampedIndex).toBe(combo.steps.length - 1);
    }
  });

  it('includes granular set -> flip/activate/chain steps for trap and stall decks', () => {
    const burn = COMBO_LIBRARY.find((c) => c.id === 'burn-funny-deck-lock');
    expect(burn).toBeDefined();
    const burnActions = burn!.steps.map((s) => s.actionType);
    expect(burnActions).toContain('set');
    expect(burnActions).toContain('flip');
    expect(burnActions).toContain('chain');

    const stall = COMBO_LIBRARY.find((c) => c.id === 'chain-energy-stall-burn');
    expect(stall).toBeDefined();
    const stallActions = stall!.steps.map((s) => s.actionType);
    expect(stallActions).toContain('set');
    expect(stallActions).toContain('activate');
    expect(stallActions).toContain('flip');

    const marshmallonSet = computeBoardAtStep(stall!, 1);
    expect(marshmallonSet.board.mmz[0]?.position).toBe('set');

    const gravitySet = computeBoardAtStep(stall!, 2);
    expect(gravitySet.board.st[0]?.position).toBe('set');
  });

  it('always starts every combo with 5 drawn cards in hand and an empty duel field', () => {
    for (const combo of COMBO_LIBRARY) {
      const start = computeBoardAtStep(combo, 0);
      expect(start.board.hand).toHaveLength(5);
      expect(start.board.emz.every((s) => s === null)).toBe(true);
      expect(start.board.mmz.every((s) => s === null)).toBe(true);
      expect(start.board.st.every((s) => s === null)).toBe(true);
      expect(start.board.gy).toHaveLength(0);
      expect(start.board.banish).toHaveLength(0);
    }
  });

  it('provides full progression including Anti-Handtrap and Max Combo for every preset deck', () => {
    expect(PRESET_DECKS).toHaveLength(10);
    for (const deck of PRESET_DECKS) {
      const mainCount = deck.main.reduce((sum, c) => sum + c.qty, 0);
      const extraCount = deck.extra.reduce((sum, c) => sum + c.qty, 0);
      expect(mainCount, `Deck ${deck.name} should have at least 40 Main cards`).toBeGreaterThanOrEqual(40);
      expect(extraCount, `Deck ${deck.name} should have 15 Extra cards`).toBe(15);
      const combos = getCombosForDeck(deck, COMBO_LIBRARY);
      expect(combos.length, `Deck ${deck.name} should have at least 5 combos`).toBeGreaterThanOrEqual(5);
      const tags = combos.map((c) => c.tag);
      expect(tags, `Deck ${deck.name} should have 1-Card`).toContain('1-Card');
      expect(tags, `Deck ${deck.name} should have 1.5-Card`).toContain('1.5-Card');
      expect(tags, `Deck ${deck.name} should have 2-Card`).toContain('2-Card');
      expect(tags, `Deck ${deck.name} should have Anti-Handtrap`).toContain('Anti-Handtrap');
      expect(tags, `Deck ${deck.name} should have Max Combo`).toContain('Max Combo');
    }
  });
});
