import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { CardInfo, Deck } from '../types/card';
import {
  fetchMdmTopDecks,
  filterMdmTopDecks,
  resolveTopDeckToAppDeck,
  type MdmTopDeckSummary,
} from '../services/mdmTopDecks';

interface TopDecksViewProps {
  savedDeckIds: Set<string>;
  onOpenTopDeck: (deck: Deck, cardMap: Map<number, CardInfo>, target: 'combo' | 'cards') => void;
}

const RANK_FILTERS = [
  { id: 'all', label: 'Semua Rank' },
  { id: 'master1', label: 'Master I' },
  { id: 'master', label: 'Master' },
  { id: 'rating', label: 'Rating Duels' },
  { id: 'tournament', label: 'Tournament' },
] as const;

const RANK_BADGE_STYLES: Record<MdmTopDeckSummary['rankCategory'], string> = {
  master1: 'bg-amber-400/20 text-amber-300 border-amber-400/50',
  master: 'bg-purple-500/20 text-purple-300 border-purple-400/40',
  rating: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  tournament: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  other: 'bg-slate-800 text-slate-300 border-slate-700',
};

function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function TopDecksView({ savedDeckIds, onOpenTopDeck }: TopDecksViewProps) {
  const [topDecks, setTopDecks] = useState<MdmTopDeckSummary[]>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [rankFilter, setRankFilter] = useState<string>('all');
  const [archetypeFilter, setArchetypeFilter] = useState<string>('ALL');
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchMdmTopDecks({ page: 1, limit: 30, signal: controller.signal })
      .then((res) => {
        setTopDecks(res.decks);
        setTotalRows(res.totalRows);
        setPage(1);
        setHasMore(res.hasMore);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Gagal mengambil Top Decks dari Master Duel Meta. Periksa koneksi internetmu.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reloadTick]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    try {
      const res = await fetchMdmTopDecks({ page: nextPage, limit: 30 });
      setTopDecks((prev) => {
        const seen = new Set(prev.map((d) => d.id));
        const merged = [...prev];
        for (const item of res.decks) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setPage(nextPage);
      setHasMore(res.hasMore);
    } catch {
      setError('Gagal memuat halaman Top Decks berikutnya.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleSelectAction = async (summary: MdmTopDeckSummary, target: 'combo' | 'cards') => {
    if (resolvingId) return;
    setResolvingId(summary.id);
    try {
      const { deck, cardMap } = await resolveTopDeckToAppDeck(summary);
      onOpenTopDeck(deck, cardMap, target);
    } catch {
      setError('Gagal memuat detail kartu Top Deck tersebut.');
    } finally {
      setResolvingId(null);
    }
  };

  const topArchetypes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of topDecks) {
      counts.set(d.deckTypeName, (counts.get(d.deckTypeName) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([name]) => name);
  }, [topDecks]);

  const filteredDecks = useMemo(
    () => filterMdmTopDecks(topDecks, { query, rankFilter, archetypeFilter }),
    [topDecks, query, rankFilter, archetypeFilter]
  );

  return (
    <div className="space-y-3">
      {/* Live Header */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Top Decks Terkini
              </h2>
              <p className="text-[11px] text-sky-400/90">
                Live: masterduelmeta.com ({totalRows > 0 ? `${totalRows.toLocaleString('id-ID')} legal` : '...'})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loading}
            aria-label="Refresh Top Decks"
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/60 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari archetype, pemain, atau kartu (mis. Mitsurugi, Tearlaments)..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        {/* Rank Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {RANK_FILTERS.map((rf) => (
            <button
              key={rf.id}
              type="button"
              onClick={() => setRankFilter(rf.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                rankFilter === rf.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              {rf.label}
            </button>
          ))}
        </div>

        {/* Dynamic Top Archetypes Quick Filter */}
        {topArchetypes.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setArchetypeFilter('ALL')}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                archetypeFilter === 'ALL'
                  ? 'bg-sky-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-300'
              }`}
            >
              Semua Archetype
            </button>
            {topArchetypes.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setArchetypeFilter(name)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-bold transition ${
                  archetypeFilter === name
                    ? 'bg-sky-500 text-slate-950'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results List */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-xs text-slate-300">
          <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
          Memuat Top Decks terkini dari Master Duel Meta...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-4 text-center text-xs text-rose-200">
          {error}
        </div>
      ) : filteredDecks.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
          Tidak ada Top Deck yang cocok dengan pencarian/filter ini.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredDecks.map((summary) => {
            const appId = `mdm-top-${summary.id}`;
            const isSaved = savedDeckIds.has(appId);
            const isResolving = resolvingId === summary.id;
            const previewCards = [...summary.extra.slice(0, 3), ...summary.main.slice(0, 3)].slice(0, 6);

            return (
              <div
                key={summary.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/85 p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${RANK_BADGE_STYLES[summary.rankCategory]}`}
                      >
                        {summary.rankLabel}
                      </span>
                      {isSaved && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Di Koleksi
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 truncate text-sm font-extrabold text-white">
                      {summary.deckTypeName}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      by <span className="text-slate-200">{summary.author}</span>
                      {summary.created ? ` • ${formatShortDate(summary.created)}` : ''}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1 text-[10px] font-bold">
                    <span className="text-slate-300">
                      {summary.mainCount}M / {summary.extraCount}E
                    </span>
                    <div className="flex gap-1">
                      {summary.urPrice > 0 && (
                        <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-amber-300">
                          {summary.urPrice} UR
                        </span>
                      )}
                      {summary.srPrice > 0 && (
                        <span className="rounded bg-sky-400/15 px-1.5 py-0.5 text-sky-300">
                          {summary.srPrice} SR
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Key Card Art Strip */}
                {previewCards.length > 0 && (
                  <div className="grid grid-cols-6 gap-1">
                    {previewCards.map((c, idx) => (
                      <div
                        key={`${summary.id}-${c.mdmId}-${idx}`}
                        title={c.name}
                        className="relative aspect-[59/86] overflow-hidden rounded border border-slate-800 bg-slate-950"
                      >
                        <img
                          src={`https://s3.duellinksmeta.com/cards/${c.mdmId}_w200.webp`}
                          alt={c.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                        {c.qty > 1 && (
                          <span className="absolute right-0.5 bottom-0.5 rounded bg-black/85 px-1 text-[9px] font-bold text-amber-300">
                            ×{c.qty}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Action Row */}
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={Boolean(resolvingId)}
                    onClick={() => handleSelectAction(summary, 'combo')}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                  >
                    {isResolving ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Memuat Deck...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" />
                        Pelajari Tutorial
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(resolvingId)}
                    onClick={() => handleSelectAction(summary, 'cards')}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400/60 disabled:opacity-60"
                  >
                    <LayoutGrid className="h-3.5 w-3.5 text-sky-300" />
                    Susunan
                  </button>
                  {summary.url && (
                    <a
                      href={summary.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Buka ${summary.deckTypeName} di Master Duel Meta`}
                      className="rounded-xl border border-slate-800 bg-slate-950 p-2 text-slate-400 hover:border-sky-400/60 hover:text-sky-300"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}

          {hasMore && (
            <button
              type="button"
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:opacity-60"
            >
              {loadingMore ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Memuat Top Decks...
                </>
              ) : (
                'Muat Lebih Banyak (+30)'
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
