import { useEffect, useMemo, useState } from 'react';
import { Globe, Layers, LayoutGrid, List, Loader2, Search } from 'lucide-react';
import type { CardInfo, Deck } from '../types/card';
import {
  ensureCardsLoaded,
  searchMdmCards,
  type MdmCardCategory,
  type MdmCardSort,
} from '../services/cardCache';
import { buildCollectionLibrary, matchesCardFilters } from '../engine/deckCatalog';
import { CardBrowserItem, type BrowserViewMode } from './CardBrowserItem';

type LibraryScope = 'collection' | 'global';

interface CardLibraryViewProps {
  decks: Deck[];
  cardMap: Map<number, CardInfo>;
  onCardsLoaded: (updated: Map<number, CardInfo>) => void;
  onCardClick: (cardId: number, name: string, info?: CardInfo) => void;
}

const CATEGORY_CHIPS: Array<{ id: MdmCardCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'monster', label: 'Monster' },
  { id: 'spell', label: 'Spell' },
  { id: 'trap', label: 'Trap' },
  { id: 'fusion', label: 'Fusion' },
  { id: 'synchro', label: 'Synchro' },
  { id: 'xyz', label: 'Xyz' },
  { id: 'link', label: 'Link' },
  { id: 'ritual', label: 'Ritual' },
];

const ATTRIBUTES = ['ALL', 'LIGHT', 'DARK', 'FIRE', 'WATER', 'WIND', 'EARTH', 'DIVINE'] as const;
const RARITIES = ['ALL', 'UR', 'SR', 'R', 'N'] as const;
const BAN_STATUSES = ['ALL', 'Forbidden', 'Limited 1', 'Limited 2'] as const;

const SORT_OPTIONS: Array<{ id: MdmCardSort; label: string }> = [
  { id: 'popRank', label: 'Populer MDM' },
  { id: '-release', label: 'Terbaru MDM' },
  { id: 'name', label: 'Nama A-Z' },
  { id: '-atk', label: 'ATK Tertinggi' },
  { id: '-level', label: 'Level / Rank' },
];

export function CardLibraryView({
  decks,
  cardMap,
  onCardsLoaded,
  onCardClick,
}: CardLibraryViewProps) {
  const [scope, setScope] = useState<LibraryScope>('collection');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MdmCardCategory>('all');
  const [attribute, setAttribute] = useState<string>('ALL');
  const [rarity, setRarity] = useState<string>('ALL');
  const [banStatus, setBanStatus] = useState<string>('ALL');
  const [sort, setSort] = useState<MdmCardSort>('popRank');
  const [viewMode, setViewMode] = useState<BrowserViewMode>('list');
  const [collectionLoading, setCollectionLoading] = useState(false);

  // Live Master Duel Meta database state
  const [mdmCards, setMdmCards] = useState<CardInfo[]>([]);
  const [mdmTotal, setMdmTotal] = useState(0);
  const [mdmPage, setMdmPage] = useState(1);
  const [mdmHasMore, setMdmHasMore] = useState(false);
  const [mdmLoading, setMdmLoading] = useState(false);
  const [mdmLoadingMore, setMdmLoadingMore] = useState(false);
  const [mdmError, setMdmError] = useState<string | null>(null);

  // Load Master Duel Meta metadata for ALL unique cards across saved decks
  useEffect(() => {
    if (scope !== 'collection') return;
    const allIds = Array.from(
      new Set(decks.flatMap((d) => [...d.main.map((c) => c.id), ...d.extra.map((c) => c.id)]))
    );
    const hasMissing = allIds.some((id) => {
      const existing = cardMap.get(id);
      return !existing || existing.source !== 'mdm';
    });
    if (!hasMissing) return;

    let cancelled = false;
    setCollectionLoading(true);
    ensureCardsLoaded(allIds)
      .then((loaded) => {
        if (!cancelled) onCardsLoaded(new Map(loaded));
      })
      .finally(() => {
        if (!cancelled) setCollectionLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, decks, cardMap, onCardsLoaded]);

  // Live query www.masterduelmeta.com/api/v1/cards
  useEffect(() => {
    if (scope !== 'global') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setMdmLoading(true);
      setMdmError(null);
      try {
        const res = await searchMdmCards({
          query,
          category,
          attribute,
          rarity,
          banStatus,
          sort,
          limit: 40,
          page: 1,
          signal: controller.signal,
        });
        setMdmCards(res.cards);
        setMdmTotal(res.totalRows);
        setMdmPage(1);
        setMdmHasMore(res.hasMore);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setMdmError('Gagal mengambil data kartu dari Master Duel Meta. Periksa koneksi internetmu.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setMdmLoading(false);
        }
      }
    }, 320);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [scope, query, category, attribute, rarity, banStatus, sort]);

  const handleLoadMoreMdm = async () => {
    if (mdmLoadingMore || !mdmHasMore) return;
    const nextPage = mdmPage + 1;
    setMdmLoadingMore(true);
    try {
      const res = await searchMdmCards({
        query,
        category,
        attribute,
        rarity,
        banStatus,
        sort,
        limit: 40,
        page: nextPage,
      });
      setMdmCards((prev) => {
        const seen = new Set(prev.map((c) => c.mdmId ?? String(c.id)));
        const merged = [...prev];
        for (const item of res.cards) {
          const k = item.mdmId ?? String(item.id);
          if (!seen.has(k)) merged.push(item);
        }
        return merged;
      });
      setMdmPage(nextPage);
      setMdmHasMore(res.hasMore);
    } catch {
      setMdmError('Gagal memuat halaman berikutnya dari Master Duel Meta.');
    } finally {
      setMdmLoadingMore(false);
    }
  };

  const collectionEntries = useMemo(() => buildCollectionLibrary(decks, cardMap), [decks, cardMap]);

  const filteredCollection = useMemo(() => {
    return collectionEntries.filter((item) =>
      matchesCardFilters(item.info, item.id, { query, category, attribute, rarity, banStatus })
    );
  }, [collectionEntries, query, category, attribute, rarity, banStatus]);

  return (
    <div className="space-y-3">
      {/* Scope Switcher: Koleksi Semua Deck vs Live Master Duel Meta */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setScope('collection')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            scope === 'collection'
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Semua Deck ({collectionEntries.length})
        </button>
        <button
          type="button"
          onClick={() => setScope('global')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
            scope === 'global'
              ? 'bg-sky-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Master Duel Meta
        </button>
      </div>

      {/* Search + Filters + Sort + View Toggle */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                scope === 'collection'
                  ? 'Cari kartu di koleksi semua deck...'
                  : 'Cari kartu di Master Duel Meta (mis. Fiendsmith, Ryzeal)...'
              }
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Library Grid"
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'grid' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Library Daftar"
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'list' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Filter Row 1: Rarity & Banlist MDM */}
        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value)}
            aria-label="Filter Rarity"
            className="rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            {RARITIES.map((r) => (
              <option key={r} value={r}>
                {r === 'ALL' ? 'Semua Rarity' : `Rarity: ${r}`}
              </option>
            ))}
          </select>

          <select
            value={banStatus}
            onChange={(e) => setBanStatus(e.target.value)}
            aria-label="Filter Banlist"
            className="rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            {BAN_STATUSES.map((b) => (
              <option key={b} value={b}>
                {b === 'ALL' ? 'Semua Banlist' : b}
              </option>
            ))}
          </select>
        </div>

        {/* Filter Row 2: Attribute & Sort */}
        <div className="flex items-center gap-1.5">
          <select
            value={attribute}
            onChange={(e) => setAttribute(e.target.value)}
            aria-label="Filter Atribut"
            className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            {ATTRIBUTES.map((attr) => (
              <option key={attr} value={attr}>
                {attr === 'ALL' ? 'Semua Atribut' : `Attr: ${attr}`}
              </option>
            ))}
          </select>

          {scope === 'global' && (
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as MdmCardSort)}
              aria-label="Urutkan Kartu MDM"
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 focus:border-sky-400 focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  Urut: {opt.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORY_CHIPS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                category === opt.id
                  ? scope === 'global'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-amber-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {scope === 'collection' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              <b className="text-slate-200">{filteredCollection.length}</b> kartu unik dari {decks.length} deck
            </span>
            {collectionLoading ? (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Sinkron MDM...
              </span>
            ) : (
              <span className="text-[10px] text-sky-400/90">Sumber: masterduelmeta.com</span>
            )}
          </div>

          {filteredCollection.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Tidak ada kartu di koleksi yang cocok dengan filter ini.
            </div>
          ) : (
            <div className={viewMode === 'grid' ? 'grid grid-cols-4 gap-2' : 'space-y-1.5'}>
              {filteredCollection.map((entry) => {
                const name = entry.info?.name ?? `#${entry.id}`;
                const deckNames = entry.usedInDecks.map((u) => `${u.deckName} (×${u.qty})`).join(', ');
                return (
                  <CardBrowserItem
                    key={`col-${entry.id}`}
                    cardId={entry.id}
                    info={entry.info}
                    badgeText={`${entry.usedInDecks.length} deck`}
                    badgeTone="emerald"
                    subtitleExtra={`Dipakai di: ${deckNames}`}
                    mode={viewMode}
                    showGridName
                    onClick={() => onCardClick(entry.id, name, entry.info)}
                  />
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>
              Ditemukan <b className="text-sky-300">{mdmTotal.toLocaleString('id-ID')}</b> kartu
              {mdmCards.length > 0 ? ` (dimuat ${mdmCards.length})` : ''}
            </span>
            {mdmLoading ? (
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Mengambil MDM...
              </span>
            ) : (
              <span className="text-[10px] text-sky-400/90">Live: masterduelmeta.com</span>
            )}
          </div>

          {mdmError ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-4 text-center text-xs text-rose-200">
              {mdmError}
            </div>
          ) : !mdmLoading && mdmCards.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
              Tidak ditemukan kartu di Master Duel Meta untuk filter/pencarian ini.
            </div>
          ) : (
            <>
              <div className={viewMode === 'grid' ? 'grid grid-cols-4 gap-2' : 'space-y-1.5'}>
                {mdmCards.map((card, idx) => (
                  <CardBrowserItem
                    key={`mdm-${card.mdmId ?? card.id}-${idx}`}
                    cardId={card.id}
                    info={card}
                    badgeText={
                      card.popRank !== undefined && sort === 'popRank'
                        ? `#${card.popRank}`
                        : card.linkval !== undefined
                          ? `L${card.linkval}`
                          : card.level !== undefined
                            ? `Lv${card.level}`
                            : undefined
                    }
                    badgeTone="sky"
                    mode={viewMode}
                    showGridName
                    onClick={() => onCardClick(card.id, card.name, card)}
                  />
                ))}
              </div>

              {mdmHasMore && (
                <button
                  type="button"
                  onClick={handleLoadMoreMdm}
                  disabled={mdmLoadingMore}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-60"
                >
                  {mdmLoadingMore ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Memuat dari MDM...
                    </>
                  ) : (
                    `Muat Lebih Banyak (+40 • tersisa ${Math.max(0, mdmTotal - mdmCards.length).toLocaleString('id-ID')})`
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
