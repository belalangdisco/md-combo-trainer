import { describe, it, expect } from 'vitest';
import {
  buildMdmTopDeckUrl,
  filterMdmTopDecks,
  normalizeMdmTopDeck,
  type RawMdmTopDeck,
} from '../src/services/mdmTopDecks';

const RAW_MASTER1: RawMdmTopDeck = {
  _id: 'td-1',
  deckType: { _id: 'dt-1', name: 'Mitsurugi Chaos Ritual' },
  rankedType: { name: 'Master I' },
  author: { username: 'teecom' },
  created: '2026-12-08T17:46:22.313Z',
  urPrice: 1260,
  srPrice: 450,
  url: '/top-decks/mitsurugi',
  main: [
    { amount: 3, card: { _id: 'c1', name: 'Ash Blossom & Joyous Spring', rarity: 'UR' } },
    { amount: 2, card: { _id: 'c2', name: 'Black Chaos', rarity: 'SR' } },
  ],
  extra: [{ amount: 1, card: { _id: 'c3', name: 'S:P Little Knight', rarity: 'UR' } }],
};

const RAW_RATING: RawMdmTopDeck = {
  _id: 'td-2',
  deckType: { _id: 'dt-2', name: 'Melffy' },
  rankedType: { name: 'Rating Duels' },
  author: { username: 'tasuku' },
  created: '2026-12-08T20:53:46.849Z',
  urPrice: 690,
  srPrice: 510,
  main: [{ amount: 3, card: { _id: 'c4', name: 'Melffy Wally', rarity: 'SR' } }],
  extra: [],
};

describe('mdmTopDecks', () => {
  it('normalizes raw MDM Top Deck payloads cleanly', () => {
    const m1 = normalizeMdmTopDeck(RAW_MASTER1);
    expect(m1.deckTypeName).toBe('Mitsurugi Chaos Ritual');
    expect(m1.rankCategory).toBe('master1');
    expect(m1.rankLabel).toBe('Master I');
    expect(m1.author).toBe('teecom');
    expect(m1.mainCount).toBe(5);
    expect(m1.extraCount).toBe(1);
    expect(m1.url).toBe('https://www.masterduelmeta.com/top-decks/mitsurugi');

    expect(buildMdmTopDeckUrl('/rating-duels/december-2026/melffy/user/abc/')).toBe(
      'https://www.masterduelmeta.com/top-decks/rating-duels/december-2026/melffy/user/abc/'
    );
    expect(buildMdmTopDeckUrl('/top-decks/master-1/foo')).toBe(
      'https://www.masterduelmeta.com/top-decks/master-1/foo'
    );

    const rt = normalizeMdmTopDeck(RAW_RATING);
    expect(rt.rankCategory).toBe('rating');
  });

  it('filters Top Decks by rankCategory, archetypeFilter, and card/author search query', () => {
    const items = [normalizeMdmTopDeck(RAW_MASTER1), normalizeMdmTopDeck(RAW_RATING)];

    expect(filterMdmTopDecks(items, { query: '', rankFilter: 'master1', archetypeFilter: 'ALL' })).toHaveLength(1);
    expect(filterMdmTopDecks(items, { query: 'little knight', rankFilter: 'all', archetypeFilter: 'ALL' })).toHaveLength(1);
    expect(filterMdmTopDecks(items, { query: '', rankFilter: 'all', archetypeFilter: 'Melffy' })).toHaveLength(1);
    expect(filterMdmTopDecks(items, { query: 'nonexistent', rankFilter: 'all', archetypeFilter: 'ALL' })).toHaveLength(0);
  });
});
