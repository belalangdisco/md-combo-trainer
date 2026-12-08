import type { CardInfo, Deck, DeckCardEntry } from '../types/card';

export type DeckCardBucket = 'monster' | 'spell' | 'trap' | 'extra';

export type CardSubtype =
  | 'monster'
  | 'spell'
  | 'trap'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'link'
  | 'unknown';

export interface DeckComposition {
  totalMain: number;
  totalExtra: number;
  monsterCount: number;
  spellCount: number;
  trapCount: number;
  fusionCount: number;
  synchroCount: number;
  xyzCount: number;
  linkCount: number;
  groupedMain: {
    monster: DeckCardEntry[];
    spell: DeckCardEntry[];
    trap: DeckCardEntry[];
  };
  sortedExtra: DeckCardEntry[];
}

export interface DeckUsageRef {
  deckId: string;
  deckName: string;
  qty: number;
  section: 'main' | 'extra';
}

export interface CollectionCardEntry {
  id: number;
  info?: CardInfo;
  totalCopies: number;
  usedInDecks: DeckUsageRef[];
}

export function classifyCardType(type?: string): CardSubtype {
  if (!type) return 'unknown';
  const t = type.toLowerCase();
  if (t.includes('link')) return 'link';
  if (t.includes('xyz')) return 'xyz';
  if (t.includes('synchro')) return 'synchro';
  if (t.includes('fusion')) return 'fusion';
  if (t.includes('spell')) return 'spell';
  if (t.includes('trap')) return 'trap';
  if (t.includes('monster') || t.includes('tuner') || t.includes('ritual') || t.includes('pendulum')) {
    return 'monster';
  }
  return 'unknown';
}

const EXTRA_ORDER: Record<CardSubtype, number> = {
  fusion: 0,
  synchro: 1,
  xyz: 2,
  link: 3,
  monster: 4,
  spell: 5,
  trap: 6,
  unknown: 7,
};

function compareByName(aId: number, bId: number, cardMap: Map<number, CardInfo>): number {
  const nameA = cardMap.get(aId)?.name ?? `#${aId}`;
  const nameB = cardMap.get(bId)?.name ?? `#${bId}`;
  return nameA.localeCompare(nameB);
}

/**
 * Group and summarize a deck's Main and Extra cards by card type (Monster / Spell / Trap and Fusion / Synchro / Xyz / Link).
 */
export function getDeckComposition(deck: Deck, cardMap: Map<number, CardInfo>): DeckComposition {
  const monster: DeckCardEntry[] = [];
  const spell: DeckCardEntry[] = [];
  const trap: DeckCardEntry[] = [];

  let totalMain = 0;
  let monsterCount = 0;
  let spellCount = 0;
  let trapCount = 0;

  for (const entry of deck.main) {
    totalMain += entry.qty;
    const subtype = classifyCardType(cardMap.get(entry.id)?.type);
    if (subtype === 'spell') {
      spellCount += entry.qty;
      spell.push(entry);
    } else if (subtype === 'trap') {
      trapCount += entry.qty;
      trap.push(entry);
    } else {
      // Unloaded metadata defaults into monster bucket so no card is hidden before metadata finishes loading
      monsterCount += entry.qty;
      monster.push(entry);
    }
  }

  let totalExtra = 0;
  let fusionCount = 0;
  let synchroCount = 0;
  let xyzCount = 0;
  let linkCount = 0;

  for (const entry of deck.extra) {
    totalExtra += entry.qty;
    const subtype = classifyCardType(cardMap.get(entry.id)?.type);
    if (subtype === 'fusion') fusionCount += entry.qty;
    else if (subtype === 'synchro') synchroCount += entry.qty;
    else if (subtype === 'xyz') xyzCount += entry.qty;
    else if (subtype === 'link') linkCount += entry.qty;
  }

  monster.sort((a, b) => compareByName(a.id, b.id, cardMap));
  spell.sort((a, b) => compareByName(a.id, b.id, cardMap));
  trap.sort((a, b) => compareByName(a.id, b.id, cardMap));

  const sortedExtra = [...deck.extra].sort((a, b) => {
    const subA = classifyCardType(cardMap.get(a.id)?.type);
    const subB = classifyCardType(cardMap.get(b.id)?.type);
    const diff = EXTRA_ORDER[subA] - EXTRA_ORDER[subB];
    return diff !== 0 ? diff : compareByName(a.id, b.id, cardMap);
  });

  return {
    totalMain,
    totalExtra,
    monsterCount,
    spellCount,
    trapCount,
    fusionCount,
    synchroCount,
    xyzCount,
    linkCount,
    groupedMain: { monster, spell, trap },
    sortedExtra,
  };
}

/**
 * Aggregate every unique card used across all saved decks with usage counts and deck backlinks.
 */
export function buildCollectionLibrary(decks: Deck[], cardMap: Map<number, CardInfo>): CollectionCardEntry[] {
  const byId = new Map<number, CollectionCardEntry>();

  const addEntry = (deck: Deck, id: number, qty: number, section: 'main' | 'extra') => {
    const existing = byId.get(id);
    if (existing) {
      existing.totalCopies += qty;
      const sameUsage = existing.usedInDecks.find((u) => u.deckId === deck.id && u.section === section);
      if (sameUsage) {
        sameUsage.qty += qty;
      } else {
        existing.usedInDecks.push({ deckId: deck.id, deckName: deck.name, qty, section });
      }
      return;
    }

    byId.set(id, {
      id,
      info: cardMap.get(id),
      totalCopies: qty,
      usedInDecks: [{ deckId: deck.id, deckName: deck.name, qty, section }],
    });
  };

  for (const deck of decks) {
    for (const entry of deck.main) addEntry(deck, entry.id, entry.qty, 'main');
    for (const entry of deck.extra) addEntry(deck, entry.id, entry.qty, 'extra');
  }

  return Array.from(byId.values()).sort((a, b) => {
    const deckDiff = b.usedInDecks.length - a.usedInDecks.length;
    if (deckDiff !== 0) return deckDiff;
    return compareByName(a.id, b.id, cardMap);
  });
}

export function getCardUsageAcrossDecks(decks: Deck[], cardId: number): DeckUsageRef[] {
  const refs: DeckUsageRef[] = [];
  for (const deck of decks) {
    const inMain = deck.main.find((e) => e.id === cardId);
    if (inMain) refs.push({ deckId: deck.id, deckName: deck.name, qty: inMain.qty, section: 'main' });
    const inExtra = deck.extra.find((e) => e.id === cardId);
    if (inExtra) refs.push({ deckId: deck.id, deckName: deck.name, qty: inExtra.qty, section: 'extra' });
  }
  return refs;
}

export function matchesCardFilters(
  info: CardInfo | undefined,
  id: number,
  opts: {
    query: string;
    category: string;
    attribute: string;
    rarity?: string;
    banStatus?: string;
    isExtra?: boolean;
  }
): boolean {
  const q = opts.query.trim().toLowerCase();
  if (q) {
    const haystack = [
      info?.name,
      info?.type,
      info?.race,
      info?.archetype,
      info?.desc,
      String(id),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  if (opts.attribute && opts.attribute !== 'ALL') {
    if ((info?.attribute ?? '').toUpperCase() !== opts.attribute.toUpperCase()) return false;
  }

  if (opts.rarity && opts.rarity !== 'ALL') {
    if ((info?.rarity ?? '').toUpperCase() !== opts.rarity.toUpperCase()) return false;
  }

  if (opts.banStatus && opts.banStatus !== 'ALL') {
    if ((info?.banStatus ?? 'Unlimited') !== opts.banStatus) return false;
  }

  if (opts.category && opts.category !== 'all') {
    if (opts.category === 'ritual') {
      return (info?.type ?? '').toLowerCase().includes('ritual');
    }
    const subtype = classifyCardType(info?.type);
    if (opts.category === 'extra') {
      return Boolean(opts.isExtra) || subtype === 'fusion' || subtype === 'synchro' || subtype === 'xyz' || subtype === 'link';
    }
    if (opts.category === 'monster') {
      return !opts.isExtra && (subtype === 'monster' || subtype === 'unknown');
    }
    return subtype === opts.category;
  }

  return true;
}
