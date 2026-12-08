import { useMemo, useState } from 'react';
import { Copy, Check, Download, LayoutGrid, List, Search } from 'lucide-react';
import type { CardInfo, Deck, DeckCardEntry } from '../types/card';
import { countCards, exportToYdk } from '../services/ydkParser';
import { getDeckComposition, matchesCardFilters } from '../engine/deckCatalog';
import { CardBrowserItem, type BrowserViewMode } from './CardBrowserItem';

type DeckFilterCategory = 'all' | 'monster' | 'spell' | 'trap' | 'extra';

interface DeckViewerProps {
  deck: Deck;
  decks: Deck[];
  onSelectDeck: (deckId: string) => void;
  cardMap: Map<number, CardInfo>;
  onCardClick: (cardId: number, name: string, info?: CardInfo) => void;
}

const CATEGORY_OPTIONS: Array<{ id: DeckFilterCategory; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'monster', label: 'Monster' },
  { id: 'spell', label: 'Spell' },
  { id: 'trap', label: 'Trap' },
  { id: 'extra', label: 'Extra' },
];

export function DeckViewer({
  deck,
  decks,
  onSelectDeck,
  cardMap,
  onCardClick,
}: DeckViewerProps) {
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<DeckFilterCategory>('all');
  const [viewMode, setViewMode] = useState<BrowserViewMode>('grid');

  const composition = useMemo(() => getDeckComposition(deck, cardMap), [deck, cardMap]);

  const filterEntry = (entry: DeckCardEntry, isExtra: boolean) =>
    matchesCardFilters(cardMap.get(entry.id), entry.id, {
      query,
      category,
      attribute: 'ALL',
      isExtra,
    });

  const filteredMonsters = useMemo(
    () => composition.groupedMain.monster.filter((e) => filterEntry(e, false)),
    [composition, query, category, cardMap]
  );
  const filteredSpells = useMemo(
    () => composition.groupedMain.spell.filter((e) => filterEntry(e, false)),
    [composition, query, category, cardMap]
  );
  const filteredTraps = useMemo(
    () => composition.groupedMain.trap.filter((e) => filterEntry(e, false)),
    [composition, query, category, cardMap]
  );
  const filteredExtra = useMemo(
    () => composition.sortedExtra.filter((e) => filterEntry(e, true)),
    [composition, query, category, cardMap]
  );

  const hasAnyMatches =
    filteredMonsters.length > 0 ||
    filteredSpells.length > 0 ||
    filteredTraps.length > 0 ||
    filteredExtra.length > 0;

  const handleCopyYdk = async () => {
    const ydk = exportToYdk(deck, deck.name);
    try {
      await navigator.clipboard.writeText(ydk);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadYdk = () => {
    const ydk = exportToYdk(deck, deck.name);
    const blob = new Blob([ydk], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ydk`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderGroup = (
    title: string,
    entries: DeckCardEntry[],
    accentClass: string,
    badgeTone: 'amber' | 'sky' | 'emerald'
  ) => {
    if (entries.length === 0) return null;
    return (
      <div>
        <h3 className={`mb-2 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
          {title} ({countCards(entries)})
        </h3>
        <div className={viewMode === 'grid' ? 'grid grid-cols-5 gap-1.5' : 'space-y-1.5'}>
          {entries.map((entry) => {
            const info = cardMap.get(entry.id);
            const name = info?.name ?? `#${entry.id}`;
            return (
              <CardBrowserItem
                key={`${title}-${entry.id}`}
                cardId={entry.id}
                info={info}
                badgeText={`×${entry.qty}`}
                badgeTone={badgeTone}
                mode={viewMode}
                onClick={() => onCardClick(entry.id, name, info)}
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header + Deck Selector */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="deck-viewer-select" className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Deck Aktif ({countCards(deck.main)}M / {countCards(deck.extra)}E)
            </label>
            <select
              id="deck-viewer-select"
              value={deck.id}
              onChange={(e) => onSelectDeck(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({countCards(d.main)}M / {countCards(d.extra)}E)
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 gap-1.5 self-end">
            <button
              type="button"
              onClick={handleCopyYdk}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'YDK'}
            </button>
            <button
              type="button"
              onClick={handleDownloadYdk}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950"
            >
              <Download className="h-3.5 w-3.5" />
              .ydk
            </button>
          </div>
        </div>

        {/* Composition Breakdown Badges */}
        <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-amber-300">
            Monster {composition.monsterCount}
          </span>
          <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
            Spell {composition.spellCount}
          </span>
          <span className="rounded-lg bg-rose-500/15 px-2 py-0.5 text-rose-300">
            Trap {composition.trapCount}
          </span>
          {composition.totalExtra > 0 && (
            <span className="rounded-lg bg-sky-500/15 px-2 py-0.5 text-sky-300">
              Extra {composition.totalExtra} (F:{composition.fusionCount} S:{composition.synchroCount} X:{composition.xyzCount} L:{composition.linkCount})
            </span>
          )}
        </div>
      </div>

      {/* Search + View Toggle + Category Chips */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama atau efek kartu di deck ini..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Tampilan Grid"
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'grid' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="Tampilan Daftar"
              className={`rounded-lg p-1.5 transition ${
                viewMode === 'list' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                category === opt.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Sections */}
      {!hasAnyMatches ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
          Tidak ada kartu di deck ini yang cocok dengan pencarian/filter.
        </div>
      ) : (
        <div className="space-y-4">
          {renderGroup('Monster', filteredMonsters, 'text-amber-400', 'amber')}
          {renderGroup('Spell', filteredSpells, 'text-emerald-400', 'emerald')}
          {renderGroup('Trap', filteredTraps, 'text-rose-400', 'amber')}
          {renderGroup('Extra Deck', filteredExtra, 'text-sky-400', 'sky')}
        </div>
      )}
    </div>
  );
}
