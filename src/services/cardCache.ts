import type { BanStatus, CardInfo, CardRarity } from '../types/card';
import { getMdmBaseUrl } from './mdmImporter';

const CACHE_KEY = 'mdct_card_cache_v2_mdm';

let memoryCache: Map<number, CardInfo> | null = null;
const mdmIdToKonamiCache = new Map<string, number>();

function indexMdmMapping(info: CardInfo): void {
  if (info.mdmId) {
    mdmIdToKonamiCache.set(info.mdmId, info.id);
  }
}

function loadCache(): Map<number, CardInfo> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map<number, CardInfo>();
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, CardInfo>;
      for (const [k, v] of Object.entries(parsed)) {
        memoryCache.set(Number(k), v);
        indexMdmMapping(v);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return memoryCache;
}

export function getAllCachedCards(): Map<number, CardInfo> {
  return new Map(loadCache());
}

function persistCache(map: Map<number, CardInfo>): void {
  try {
    const obj: Record<string, CardInfo> = {};
    for (const [k, v] of map.entries()) {
      obj[String(k)] = v;
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch {
    // Quota exceeded or unavailable
  }
}

export function getCachedCard(id: number): CardInfo | undefined {
  return loadCache().get(id);
}

export function getCardImageSmall(id: number): string {
  const cached = getCachedCard(id);
  return cached?.imageUrlSmall ?? `https://images.ygoprodeck.com/images/cards_small/${id}.jpg`;
}

export function getCardImageCropped(id: number): string {
  return `https://images.ygoprodeck.com/images/cards_cropped/${id}.jpg`;
}

export function getCardImageFull(id: number): string {
  const cached = getCachedCard(id);
  return cached?.imageUrl ?? `https://images.ygoprodeck.com/images/cards/${id}.jpg`;
}

interface MdmObtainEntry {
  source?: {
    name?: string;
  };
}

interface MdmRawCard {
  _id: string;
  konamiID?: string | number;
  name: string;
  type: string;
  monsterType?: string[];
  race?: string;
  attribute?: string;
  level?: number;
  linkRating?: number;
  atk?: number;
  def?: number;
  description?: string;
  rarity?: CardRarity;
  banStatus?: BanStatus;
  popRank?: number;
  alternateArt?: boolean;
  obtain?: MdmObtainEntry[];
  deckTypes?: string[];
}

function hashMdmId(mdmId: string): number {
  let h = 0;
  for (let i = 0; i < mdmId.length; i += 1) {
    h = (h * 31 + mdmId.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(h) || 1;
  return -abs;
}

function formatMdmType(raw: MdmRawCard): string {
  if (raw.type === 'Spell') return 'Spell Card';
  if (raw.type === 'Trap') return 'Trap Card';
  if (raw.type === 'Monster') {
    const mt = raw.monsterType ?? [];
    if (mt.includes('Link')) return 'Link Monster';
    if (mt.includes('Xyz')) return 'XYZ Monster';
    if (mt.includes('Synchro')) return 'Synchro Monster';
    if (mt.includes('Fusion')) return 'Fusion Monster';
    if (mt.includes('Ritual')) return 'Ritual Monster';
    if (mt.includes('Tuner')) return 'Tuner Monster';
    if (mt.includes('Normal')) return 'Normal Monster';
    return 'Effect Monster';
  }
  return raw.type;
}

export function mapMdmCard(raw: MdmRawCard): CardInfo {
  const parsedKonami =
    typeof raw.konamiID === 'number'
      ? raw.konamiID
      : raw.konamiID
        ? Number.parseInt(raw.konamiID, 10)
        : Number.NaN;
  const id = Number.isInteger(parsedKonami) && parsedKonami > 0 ? parsedKonami : hashMdmId(raw._id);

  const obtainSet = new Set<string>();
  for (const item of raw.obtain ?? []) {
    const n = item.source?.name?.trim();
    if (n) obtainSet.add(n);
    if (obtainSet.size >= 6) break;
  }

  return {
    id,
    name: raw.name,
    type: formatMdmType(raw),
    desc: raw.description ?? '',
    atk: raw.atk ?? undefined,
    def: raw.def ?? undefined,
    level: raw.level ?? undefined,
    linkval: raw.linkRating ?? undefined,
    race: raw.race ?? undefined,
    attribute: raw.attribute ?? undefined,
    rarity: raw.rarity ?? undefined,
    banStatus: raw.banStatus ?? undefined,
    popRank: typeof raw.popRank === 'number' && raw.popRank < 1_000_000 ? raw.popRank : undefined,
    obtain: obtainSet.size > 0 ? Array.from(obtainSet) : undefined,
    deckTypes: Array.isArray(raw.deckTypes) && raw.deckTypes.length > 0 ? raw.deckTypes.slice(0, 8) : undefined,
    mdmId: raw._id,
    source: 'mdm',
    imageUrl: `https://s3.duellinksmeta.com/cards/${raw._id}_w420.webp`,
    imageUrlSmall: `https://s3.duellinksmeta.com/cards/${raw._id}_w200.webp`,
  };
}

interface YgoProCardRaw {
  id: number;
  name: string;
  type: string;
  desc: string;
  atk?: number;
  def?: number;
  level?: number;
  linkval?: number;
  race?: string;
  attribute?: string;
  archetype?: string;
  card_images?: Array<{ image_url: string; image_url_small: string }>;
}

interface YgoProCardResponse {
  data?: YgoProCardRaw[];
}

function mapYgoProCard(c: YgoProCardRaw): CardInfo {
  return {
    id: c.id,
    name: c.name,
    type: c.type,
    desc: c.desc,
    atk: c.atk,
    def: c.def,
    level: c.level,
    linkval: c.linkval,
    race: c.race,
    attribute: c.attribute,
    archetype: c.archetype,
    source: 'ygoprodeck',
    imageUrl: c.card_images?.[0]?.image_url ?? `https://images.ygoprodeck.com/images/cards/${c.id}.jpg`,
    imageUrlSmall:
      c.card_images?.[0]?.image_url_small ?? `https://images.ygoprodeck.com/images/cards_small/${c.id}.jpg`,
  };
}

const inFlightIds = new Map<number, Promise<void>>();

/**
 * Load metadata for specific Konami card IDs primarily from Master Duel Meta (/api/v1/cards),
 * falling back to YGOPRODeck only for any remaining missing IDs.
 * MDM caps konamiID[] array queries at 2 items per request, so we batch in pairs with capped concurrency.
 */
export async function ensureCardsLoaded(ids: number[]): Promise<Map<number, CardInfo>> {
  const cache = loadCache();
  const uniqueMissing = Array.from(new Set(ids)).filter((id) => {
    if (id <= 0) return false;
    const existing = cache.get(id);
    return !existing || existing.source !== 'mdm';
  });

  if (uniqueMissing.length === 0) return cache;

  const base = getMdmBaseUrl();
  const toFetch: number[] = [];
  const pendingPromises: Promise<void>[] = [];

  for (const id of uniqueMissing) {
    const existingPromise = inFlightIds.get(id);
    if (existingPromise) {
      pendingPromises.push(existingPromise);
    } else {
      toFetch.push(id);
    }
  }

  if (toFetch.length > 0) {
    const fetchSingle = async (id: number) => {
      try {
        const res = await fetch(`${base}/api/v1/cards?konamiID=${id}&limit=5`);
        if (!res.ok) return;
        const list = (await res.json()) as MdmRawCard[];
        if (!Array.isArray(list) || list.length === 0) return;

        // Prefer canonical non-alternateArt print with rarity defined over alt-art duplicates
        const canonical =
          list.find((c) => !c.alternateArt && Boolean(c.rarity)) ??
          list.find((c) => !c.alternateArt) ??
          list[0];
        cache.set(id, mapMdmCard(canonical));
      } catch {
        // Fall through to YGOPRODeck fallback below if still missing
      }
    };

    const batchWork = (async () => {
      const concurrency = 8;
      for (let i = 0; i < toFetch.length; i += concurrency) {
        await Promise.all(toFetch.slice(i, i + concurrency).map(fetchSingle));
      }
    })();

    for (const id of toFetch) {
      const tracked = batchWork.finally(() => {
        if (inFlightIds.get(id) === tracked) {
          inFlightIds.delete(id);
        }
      });
      inFlightIds.set(id, tracked);
      pendingPromises.push(tracked);
    }
  }

  await Promise.all(pendingPromises);

  // Fallback for any IDs not returned by MDM
  const stillMissing = uniqueMissing.filter((id) => !cache.has(id));
  for (let i = 0; i < stillMissing.length; i += 40) {
    const chunk = stillMissing.slice(i, i + 40);
    try {
      const res = await fetch(`https://db.ygoprodeck.com/api/v7/cardinfo.php?id=${chunk.join(',')}`);
      if (!res.ok) continue;
      const json = (await res.json()) as YgoProCardResponse;
      for (const c of json.data ?? []) {
        cache.set(c.id, mapYgoProCard(c));
      }
    } catch {
      // Offline fallback: leave missing cards to render with ID & image URL
    }
  }

  persistCache(cache);
  return cache;
}

export type MdmCardCategory =
  | 'all'
  | 'monster'
  | 'spell'
  | 'trap'
  | 'fusion'
  | 'synchro'
  | 'xyz'
  | 'link'
  | 'ritual';

export type MdmCardSort = 'popRank' | '-release' | 'name' | '-atk' | '-level';

export interface MdmCardSearchParams {
  query?: string;
  category?: MdmCardCategory;
  attribute?: string;
  rarity?: string;
  banStatus?: string;
  sort?: MdmCardSort;
  limit?: number;
  page?: number;
  signal?: AbortSignal;
}

export interface MdmCardSearchResult {
  cards: CardInfo[];
  totalRows: number;
  hasMore: boolean;
}

const MDM_MONSTER_SUBTYPES: Partial<Record<MdmCardCategory, string>> = {
  fusion: 'Fusion',
  synchro: 'Synchro',
  xyz: 'Xyz',
  link: 'Link',
  ritual: 'Ritual',
};

function buildMdmFilterParams(params: MdmCardSearchParams): URLSearchParams {
  const qs = new URLSearchParams();
  const trimmed = params.query?.trim();
  if (trimmed) qs.set('search', trimmed);

  if (params.category === 'monster') qs.set('type', 'Monster');
  else if (params.category === 'spell') qs.set('type', 'Spell');
  else if (params.category === 'trap') qs.set('type', 'Trap');
  else if (params.category && MDM_MONSTER_SUBTYPES[params.category]) {
    qs.set('monsterType', MDM_MONSTER_SUBTYPES[params.category]!);
  }

  if (params.attribute && params.attribute !== 'ALL') {
    qs.set('attribute', params.attribute);
  }
  if (params.rarity && params.rarity !== 'ALL') {
    qs.set('rarity', params.rarity);
  }
  if (params.banStatus && params.banStatus !== 'ALL') {
    qs.set('banStatus', params.banStatus);
  }
  return qs;
}

/**
 * Search and browse the full Master Duel Meta card catalog via /api/v1/cards.
 */
export async function searchMdmCards(params: MdmCardSearchParams): Promise<MdmCardSearchResult> {
  const limit = params.limit ?? 40;
  const page = params.page ?? 1;
  const sort = params.sort ?? 'popRank';
  const base = getMdmBaseUrl();

  const filterQs = buildMdmFilterParams(params);
  const listQs = new URLSearchParams(filterQs);
  listQs.set('limit', String(limit));
  listQs.set('page', String(page));
  listQs.set('sort', sort);

  const listPromise = fetch(`${base}/api/v1/cards?${listQs.toString()}`, { signal: params.signal });

  let countPromise: Promise<Response> | null = null;
  if (page === 1) {
    const countQs = new URLSearchParams(filterQs);
    countQs.set('count', 'true');
    countPromise = fetch(`${base}/api/v1/cards?${countQs.toString()}`, { signal: params.signal });
  }

  const [listRes, countRes] = await Promise.all([listPromise, countPromise]);
  if (!listRes.ok) {
    throw new Error(`Master Duel Meta HTTP ${listRes.status}`);
  }

  const rawList = (await listRes.json()) as MdmRawCard[];
  const cache = loadCache();
  const seenKeys = new Set<string>();
  const cards: CardInfo[] = [];

  for (const raw of rawList) {
    const info = mapMdmCard(raw);
    const dedupeKey = `${info.id}:${raw.alternateArt ? 'alt' : 'std'}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);
    if (!raw.alternateArt || !cache.has(info.id)) {
      cache.set(info.id, info);
      indexMdmMapping(info);
    }
    cards.push(info);
  }

  let totalRows = cards.length;
  if (countRes?.ok) {
    const countVal = (await countRes.json()) as number;
    if (typeof countVal === 'number' && Number.isFinite(countVal)) {
      totalRows = countVal;
    }
  } else if (page > 1) {
    totalRows = (page - 1) * limit + cards.length;
  }

  const hasMore = page === 1 ? totalRows > rawList.length : rawList.length >= limit;
  return { cards, totalRows, hasMore };
}

/**
 * Resolve MDM card Mongo _id strings (used inside /api/v1/top-decks payloads) to full CardInfo objects.
 */
export async function ensureMdmCardsByIds(mdmIds: string[]): Promise<Map<string, CardInfo>> {
  const cache = loadCache();
  const result = new Map<string, CardInfo>();
  const uniqueIds = Array.from(new Set(mdmIds.filter(Boolean)));
  const missing: string[] = [];

  for (const mdmId of uniqueIds) {
    const konamiId = mdmIdToKonamiCache.get(mdmId);
    const cached = konamiId !== undefined ? cache.get(konamiId) : undefined;
    if (cached && cached.source === 'mdm') {
      result.set(mdmId, cached);
    } else {
      missing.push(mdmId);
    }
  }

  if (missing.length > 0) {
    const base = getMdmBaseUrl();
    const fetchOne = async (mdmId: string) => {
      try {
        const res = await fetch(`${base}/api/v1/cards?_id=${encodeURIComponent(mdmId)}`);
        if (!res.ok) return;
        const list = (await res.json()) as MdmRawCard[];
        if (!Array.isArray(list) || list.length === 0) return;
        const info = mapMdmCard(list[0]);
        cache.set(info.id, info);
        indexMdmMapping(info);
        result.set(mdmId, info);
      } catch {
        // Skip unresolved card cleanly
      }
    };

    const concurrency = 8;
    for (let i = 0; i < missing.length; i += concurrency) {
      await Promise.all(missing.slice(i, i + concurrency).map(fetchOne));
    }
    persistCache(cache);
  }

  return result;
}
