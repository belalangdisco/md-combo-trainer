import type { CardInfo, CardRarity, Deck, DeckCardEntry } from '../types/card';
import { ensureMdmCardsByIds, getAllCachedCards } from './cardCache';
import { getMdmBaseUrl } from './mdmImporter';

export interface MdmTopDeckCardRef {
  mdmId: string;
  name: string;
  rarity?: CardRarity;
  qty: number;
}

export type TopDeckRankCategory = 'master1' | 'master' | 'rating' | 'tournament' | 'other';

export interface MdmTopDeckSummary {
  id: string;
  deckTypeName: string;
  deckTypeId?: string;
  rankLabel: string;
  rankCategory: TopDeckRankCategory;
  author: string;
  created: string;
  urPrice: number;
  srPrice: number;
  url?: string;
  notes?: string;
  main: MdmTopDeckCardRef[];
  extra: MdmTopDeckCardRef[];
  mainCount: number;
  extraCount: number;
}

interface RawMdmCardEntry {
  amount?: number;
  card?: {
    _id?: string;
    name?: string;
    rarity?: CardRarity;
  };
}

export interface RawMdmTopDeck {
  _id?: string;
  deckType?: { _id?: string; name?: string } | string;
  rankedType?: { name?: string; shortName?: string } | string | null;
  tournamentType?: { name?: string } | string | null;
  tournamentPlacement?: string | number | null;
  author?: { username?: string } | string | null;
  created?: string;
  urPrice?: number;
  srPrice?: number;
  url?: string;
  notes?: string | null;
  main?: RawMdmCardEntry[];
  extra?: RawMdmCardEntry[];
}

function readLabel(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val.trim() || undefined;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if (typeof obj.name === 'string' && obj.name.trim()) return obj.name.trim();
    if (typeof obj.username === 'string' && obj.username.trim()) return obj.username.trim();
  }
  return undefined;
}

function classifyRank(rankedName?: string, tournamentName?: string): {
  rankLabel: string;
  rankCategory: TopDeckRankCategory;
} {
  if (tournamentName) {
    return { rankLabel: tournamentName, rankCategory: 'tournament' };
  }
  if (!rankedName) {
    return { rankLabel: 'Top Deck', rankCategory: 'other' };
  }
  const lower = rankedName.toLowerCase();
  if (lower === 'master i' || lower.endsWith(' master i')) {
    return { rankLabel: rankedName, rankCategory: 'master1' };
  }
  if (lower.includes('master')) {
    return { rankLabel: rankedName, rankCategory: 'master' };
  }
  if (lower.includes('rating')) {
    return { rankLabel: rankedName, rankCategory: 'rating' };
  }
  return { rankLabel: rankedName, rankCategory: 'other' };
}

function mapRawDeckSection(entries?: RawMdmCardEntry[]): {
  cards: MdmTopDeckCardRef[];
  totalCount: number;
} {
  if (!Array.isArray(entries)) return { cards: [], totalCount: 0 };
  const cards: MdmTopDeckCardRef[] = [];
  let totalCount = 0;

  for (const entry of entries) {
    const mdmId = entry.card?._id?.trim();
    const name = entry.card?.name?.trim();
    const qty = Number(entry.amount ?? 1);
    if (!mdmId || !name || qty <= 0) continue;
    totalCount += qty;
    cards.push({
      mdmId,
      name,
      rarity: entry.card?.rarity,
      qty,
    });
  }
  return { cards, totalCount };
}

export function buildMdmTopDeckUrl(rawUrl?: string): string | undefined {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const fullPath = withSlash.startsWith('/top-decks/') ? withSlash : `/top-decks${withSlash}`;
  return `https://www.masterduelmeta.com${fullPath}`;
}

export function normalizeMdmTopDeck(raw: RawMdmTopDeck): MdmTopDeckSummary {
  const deckTypeName = readLabel(raw.deckType) ?? 'Custom Deck';
  const deckTypeId =
    raw.deckType && typeof raw.deckType === 'object' ? raw.deckType._id : undefined;
  const rankedName = readLabel(raw.rankedType);
  const tournamentName = readLabel(raw.tournamentType);
  const { rankLabel, rankCategory } = classifyRank(rankedName, tournamentName);
  const author = readLabel(raw.author) ?? 'Anonymous';

  const mainSection = mapRawDeckSection(raw.main);
  const extraSection = mapRawDeckSection(raw.extra);

  return {
    id: raw._id ?? `${deckTypeName}-${raw.created ?? Date.now()}`,
    deckTypeName,
    deckTypeId,
    rankLabel,
    rankCategory,
    author,
    created: raw.created ?? '',
    urPrice: Number(raw.urPrice ?? 0),
    srPrice: Number(raw.srPrice ?? 0),
    url: buildMdmTopDeckUrl(typeof raw.url === 'string' ? raw.url : undefined),
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    main: mainSection.cards,
    extra: extraSection.cards,
    mainCount: mainSection.totalCount,
    extraCount: extraSection.totalCount,
  };
}

export function filterMdmTopDecks(
  decks: MdmTopDeckSummary[],
  opts: { query: string; rankFilter: string; archetypeFilter: string }
): MdmTopDeckSummary[] {
  const q = opts.query.trim().toLowerCase();

  return decks.filter((deck) => {
    if (opts.rankFilter && opts.rankFilter !== 'all') {
      if (deck.rankCategory !== opts.rankFilter) return false;
    }

    if (opts.archetypeFilter && opts.archetypeFilter !== 'ALL') {
      if (deck.deckTypeName !== opts.archetypeFilter) return false;
    }

    if (q) {
      const cardMatch =
        deck.main.some((c) => c.name.toLowerCase().includes(q)) ||
        deck.extra.some((c) => c.name.toLowerCase().includes(q));
      const metaMatch =
        deck.deckTypeName.toLowerCase().includes(q) ||
        deck.author.toLowerCase().includes(q) ||
        deck.rankLabel.toLowerCase().includes(q);
      if (!cardMatch && !metaMatch) return false;
    }

    return true;
  });
}

export async function fetchMdmTopDecks(params?: {
  page?: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<{ decks: MdmTopDeckSummary[]; totalRows: number; hasMore: boolean }> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 30;
  const base = getMdmBaseUrl();

  const listPromise = fetch(
    `${base}/api/v1/top-decks?limit=${limit}&page=${page}&sort=-created&illegal=false`,
    { signal: params?.signal }
  );

  const countPromise =
    page === 1
      ? fetch(`${base}/api/v1/top-decks?count=true&illegal=false`, { signal: params?.signal })
      : null;

  const [listRes, countRes] = await Promise.all([listPromise, countPromise]);
  if (!listRes.ok) {
    throw new Error(`Master Duel Meta Top Decks HTTP ${listRes.status}`);
  }

  const rawList = (await listRes.json()) as RawMdmTopDeck[];
  const decks = rawList.map(normalizeMdmTopDeck).filter((d) => d.mainCount > 0);

  let totalRows = decks.length;
  if (countRes?.ok) {
    const val = (await countRes.json()) as number;
    if (typeof val === 'number' && Number.isFinite(val)) totalRows = val;
  } else if (page > 1) {
    totalRows = (page - 1) * limit + decks.length;
  }

  const hasMore = page === 1 ? totalRows > rawList.length : rawList.length >= limit;
  return { decks, totalRows, hasMore };
}

function mergeEntriesById(
  refs: MdmTopDeckCardRef[],
  resolvedByMdmId: Map<string, CardInfo>
): DeckCardEntry[] {
  const counts = new Map<number, number>();
  for (const ref of refs) {
    const info = resolvedByMdmId.get(ref.mdmId);
    if (!info) continue;
    counts.set(info.id, (counts.get(info.id) ?? 0) + ref.qty);
  }
  return Array.from(counts.entries()).map(([id, qty]) => ({ id, qty }));
}

/**
 * Resolve all MDM card _ids in a live Top Deck to full CardInfo metadata and convert
 * it into an app-native Deck ready for combo training and deck inspection.
 */
export async function resolveTopDeckToAppDeck(summary: MdmTopDeckSummary): Promise<{
  deck: Deck;
  cardMap: Map<number, CardInfo>;
}> {
  const mdmIds = [
    ...summary.main.map((c) => c.mdmId),
    ...summary.extra.map((c) => c.mdmId),
  ];

  const resolvedMap = await ensureMdmCardsByIds(mdmIds);
  const deck: Deck = {
    id: `mdm-top-${summary.id}`,
    name: `${summary.deckTypeName} (${summary.rankLabel})`,
    archetypeHint: summary.deckTypeName,
    source: 'mdm',
    createdAt: summary.created ? Date.parse(summary.created) || Date.now() : Date.now(),
    main: mergeEntriesById(summary.main, resolvedMap),
    extra: mergeEntriesById(summary.extra, resolvedMap),
    side: [],
  };

  return {
    deck,
    cardMap: getAllCachedCards(),
  };
}
