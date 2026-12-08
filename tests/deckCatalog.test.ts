import { describe, it, expect } from 'vitest';
import type { CardInfo, Deck } from '../src/types/card';
import {
  buildCollectionLibrary,
  classifyCardType,
  getCardUsageAcrossDecks,
  getDeckComposition,
  matchesCardFilters,
} from '../src/engine/deckCatalog';

const SAMPLE_CARDS = new Map<number, CardInfo>([
  [
    36326160,
    {
      id: 36326160,
      name: 'Live☆Twin Ki-sikil',
      type: 'Effect Monster',
      desc: 'Cyberse starter',
      level: 2,
      attribute: 'LIGHT',
      race: 'Cyberse',
      archetype: 'Live☆Twin',
      imageUrl: '',
      imageUrlSmall: '',
    },
  ],
  [
    37582948,
    {
      id: 37582948,
      name: "Live☆Twin Sunny's Snitch",
      type: 'Spell Card',
      desc: 'Search a Live☆Twin monster',
      race: 'Continuous',
      archetype: 'Live☆Twin',
      imageUrl: '',
      imageUrlSmall: '',
    },
  ],
  [
    10045474,
    {
      id: 10045474,
      name: 'Infinite Impermanence',
      type: 'Trap Card',
      desc: 'Negate 1 face-up monster',
      race: 'Normal',
      imageUrl: '',
      imageUrlSmall: '',
    },
  ],
  [
    49867899,
    {
      id: 49867899,
      name: "Fiendsmith's Sequence",
      type: 'Link Monster',
      desc: 'Fusion Summon Fiend',
      linkval: 2,
      attribute: 'LIGHT',
      race: 'Fiend',
      archetype: 'Fiendsmith',
      imageUrl: '',
      imageUrlSmall: '',
    },
  ],
  [
    82135803,
    {
      id: 82135803,
      name: "Fiendsmith's Desirae",
      type: 'Fusion Monster',
      desc: 'Omni negate',
      level: 9,
      attribute: 'LIGHT',
      race: 'Fiend',
      archetype: 'Fiendsmith',
      rarity: 'UR',
      banStatus: 'Limited 1',
      imageUrl: '',
      imageUrlSmall: '',
    },
  ],
]);

const RITUAL_SAMPLE: CardInfo = {
  id: 98684220,
  name: 'Black Chaos',
  type: 'Ritual Monster',
  desc: 'Ritual',
  rarity: 'SR',
  attribute: 'DARK',
  imageUrl: '',
  imageUrlSmall: '',
};

const DECK_A: Deck = {
  id: 'deck-a',
  name: 'Deck A',
  source: 'preset',
  createdAt: 1,
  main: [
    { id: 36326160, qty: 3 },
    { id: 37582948, qty: 3 },
    { id: 10045474, qty: 2 },
  ],
  extra: [
    { id: 49867899, qty: 1 },
    { id: 82135803, qty: 1 },
  ],
  side: [],
};

const DECK_B: Deck = {
  id: 'deck-b',
  name: 'Deck B',
  source: 'preset',
  createdAt: 2,
  main: [{ id: 10045474, qty: 3 }],
  extra: [],
  side: [],
};

describe('deckCatalog', () => {
  it('classifies card types accurately across Main and Extra buckets', () => {
    expect(classifyCardType('Effect Monster')).toBe('monster');
    expect(classifyCardType('Spell Card')).toBe('spell');
    expect(classifyCardType('Trap Card')).toBe('trap');
    expect(classifyCardType('Fusion Monster')).toBe('fusion');
    expect(classifyCardType('XYZ Monster')).toBe('xyz');
    expect(classifyCardType('Synchro Tuner Monster')).toBe('synchro');
    expect(classifyCardType('Link Monster')).toBe('link');
  });

  it('computes deck composition breakdown and sorts Extra Deck by subtype', () => {
    const comp = getDeckComposition(DECK_A, SAMPLE_CARDS);
    expect(comp.totalMain).toBe(8);
    expect(comp.totalExtra).toBe(2);
    expect(comp.monsterCount).toBe(3);
    expect(comp.spellCount).toBe(3);
    expect(comp.trapCount).toBe(2);
    expect(comp.fusionCount).toBe(1);
    expect(comp.linkCount).toBe(1);
    expect(comp.sortedExtra.map((e) => e.id)).toEqual([82135803, 49867899]);
  });

  it('aggregates collection library across decks and filters by query/category/attribute', () => {
    const collection = buildCollectionLibrary([DECK_A, DECK_B], SAMPLE_CARDS);
    const imperm = collection.find((c) => c.id === 10045474);
    expect(imperm?.totalCopies).toBe(5);
    expect(imperm?.usedInDecks).toHaveLength(2);
    expect(collection[0].id).toBe(10045474);

    expect(getCardUsageAcrossDecks([DECK_A, DECK_B], 36326160)).toHaveLength(1);

    expect(
      matchesCardFilters(SAMPLE_CARDS.get(49867899), 49867899, {
        query: 'fiendsmith',
        category: 'link',
        attribute: 'LIGHT',
        isExtra: true,
      })
    ).toBe(true);

    expect(
      matchesCardFilters(SAMPLE_CARDS.get(37582948), 37582948, {
        query: 'snitch',
        category: 'trap',
        attribute: 'ALL',
      })
    ).toBe(false);

    expect(
      matchesCardFilters(SAMPLE_CARDS.get(82135803), 82135803, {
        query: '',
        category: 'all',
        attribute: 'ALL',
        rarity: 'UR',
        banStatus: 'Limited 1',
      })
    ).toBe(true);

    expect(
      matchesCardFilters(RITUAL_SAMPLE, 98684220, {
        query: '',
        category: 'ritual',
        attribute: 'DARK',
        rarity: 'SR',
      })
    ).toBe(true);
  });
});
