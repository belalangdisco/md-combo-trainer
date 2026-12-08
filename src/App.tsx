import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Sparkles, CheckCircle2, Swords, LayoutGrid } from 'lucide-react';
import type { CardInfo, Deck } from './types/card';
import type { ComboGuide } from './types/combo';
import { PRESET_DECKS } from './data/presetDecks';
import { COMBO_LIBRARY } from './data/comboLibrary';
import { loadCustomCombos, loadSavedDecks, saveCustomCombos, saveDecks } from './services/deckStorage';
import { ensureCardsLoaded } from './services/cardCache';
import { countCards } from './services/ydkParser';
import { detectDeckArchetype } from './engine/archetypeDetector';
import { getCardUsageAcrossDecks } from './engine/deckCatalog';
import { resolveCombosForDeck } from './engine/dynamicComboGenerator';
import { BottomNav, type AppTab } from './components/BottomNav';
import { DeckImportModal } from './components/DeckImportModal';
import { ComboPlayer } from './components/ComboPlayer';
import { TestHandView } from './components/TestHandView';
import { TopDecksView } from './components/TopDecksView';
import { CardsHub, type CardsHubMode } from './components/CardsHub';
import { CardDetailSheet } from './components/CardDetailSheet';

export function App() {
  const [decks, setDecks] = useState<Deck[]>(() => loadSavedDecks(PRESET_DECKS));
  const [activeDeckId, setActiveDeckId] = useState<string>(() => loadSavedDecks(PRESET_DECKS)[0]?.id ?? '');
  const [customCombos, setCustomCombos] = useState<ComboGuide[]>(() => loadCustomCombos());
  const [activeTab, setActiveTab] = useState<AppTab>('decks');
  const [cardsSubTab, setCardsSubTab] = useState<CardsHubMode>('deck');
  const [importOpen, setImportOpen] = useState(false);
  const [selectedComboId, setSelectedComboId] = useState<string | null>(null);
  const [cardMap, setCardMap] = useState<Map<number, CardInfo>>(new Map());
  const [inspectCard, setInspectCard] = useState<{ id: number; name?: string; info?: CardInfo } | null>(null);

  const activeDeck = useMemo(
    () => decks.find((d) => d.id === activeDeckId) ?? decks[0],
    [decks, activeDeckId]
  );

  const deckCombos = useMemo(
    () => (activeDeck ? resolveCombosForDeck(activeDeck, COMBO_LIBRARY, customCombos, cardMap) : []),
    [activeDeck, customCombos, cardMap]
  );

  useEffect(() => {
    if (!activeDeck) return;
    const ids = [
      ...activeDeck.main.map((c) => c.id),
      ...activeDeck.extra.map((c) => c.id),
    ];
    ensureCardsLoaded(ids).then((loaded) => {
      setCardMap(new Map(loaded));
    });
  }, [activeDeck]);

  const handleImportDecks = (imported: Deck[]) => {
    const next = [...imported, ...decks];
    setDecks(next);
    saveDecks(next);
    if (imported[0]) {
      setActiveDeckId(imported[0].id);
      setSelectedComboId(null);
      setActiveTab('combo');
    }
  };

  const handleOpenTopDeck = (
    topDeck: Deck,
    loadedCards: Map<number, CardInfo>,
    target: 'combo' | 'cards'
  ) => {
    setCardMap((prev) => {
      const merged = new Map(prev);
      for (const [k, v] of loadedCards.entries()) {
        merged.set(k, v);
      }
      return merged;
    });

    const filtered = decks.filter((d) => d.id !== topDeck.id);
    const next = [topDeck, ...filtered];
    setDecks(next);
    saveDecks(next);
    setActiveDeckId(topDeck.id);
    setSelectedComboId(null);
    if (target === 'cards') {
      setCardsSubTab('deck');
      setActiveTab('cards');
    } else {
      setActiveTab('combo');
    }
  };

  const handleDeleteDeck = (id: string) => {
    if (decks.length <= 1) return;
    const next = decks.filter((d) => d.id !== id);
    setDecks(next);
    saveDecks(next);
    if (activeDeckId === id) {
      setActiveDeckId(next[0].id);
      setSelectedComboId(null);
    }
  };

  const handleAddCustomCombo = (title: string, stepsText: string, endboardText: string) => {
    if (!activeDeck) return;
    const lines = stepsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const newCombo: ComboGuide = {
      id: `custom-${Date.now()}`,
      archetype: activeDeck.id,
      title,
      tag: 'Custom',
      difficulty: 'Menengah',
      summary: `Catatan combo kustom untuk ${activeDeck.name}`,
      endboard: endboardText
        ? endboardText.split(',').map((s) => s.trim()).filter(Boolean)
        : ['Endboard sesuai catatan'],
      starterGroups: [],
      tips: [],
      isCustom: true,
      steps: lines.map((line, i) => ({
        title: `Langkah ${i + 1}`,
        action: line,
        detail: `Catatan langkah ke-${i + 1} pada deck ${activeDeck.name}.`,
        board: {
          hand: [],
          emz: [null, null],
          mmz: [null, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      })),
    };
    const next = [newCombo, ...customCombos];
    setCustomCombos(next);
    saveCustomCombos(next);
    setSelectedComboId(newCombo.id);
  };

  return (
    <div className="min-h-dvh bg-[#0b1120] text-slate-100 pb-16">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0b1120]/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-md items-center justify-between px-3.5 py-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 text-slate-950 shadow-lg shadow-amber-500/20">
              <Swords className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-xs font-extrabold tracking-tight text-white">MD Combo Trainer</h1>
              <p className="text-[10px] text-amber-300/90 truncate max-w-[190px]">
                {activeDeck?.name ?? 'Pilih Deck'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 shadow active:scale-95 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Import
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-md px-3 pt-2">
        {activeTab === 'decks' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Koleksi Deck ({decks.length})
              </h2>
              <span className="text-[11px] text-emerald-400">Banlist Des 2026</span>
            </div>

            {decks.map((deck) => {
              const isSelected = deck.id === activeDeck?.id;
              const archetype = detectDeckArchetype(deck);
              const comboCount = resolveCombosForDeck(deck, COMBO_LIBRARY, customCombos, cardMap).length;
              return (
                <div
                  key={deck.id}
                  onClick={() => {
                    setActiveDeckId(deck.id);
                    setSelectedComboId(null);
                  }}
                  className={`cursor-pointer rounded-2xl border p-3.5 transition ${
                    isSelected
                      ? 'border-amber-400/80 bg-slate-900 shadow-lg shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        {isSelected && <CheckCircle2 className="h-4 w-4 text-amber-400" />}
                        <h3 className="text-sm font-bold text-white">{deck.name}</h3>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-300">{archetype}</span>
                        <span>
                          {countCards(deck.main)}M / {countCards(deck.extra)}E
                        </span>
                        <span className="text-amber-300">• {comboCount} Combo</span>
                      </div>
                    </div>

                    {decks.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteDeck(deck.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                        aria-label={`Hapus ${deck.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {isSelected && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedComboId(null);
                          setActiveTab('combo');
                        }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Latih Combo
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveTab('testhand');
                        }}
                        className="flex-1 rounded-xl border border-slate-700 bg-slate-950 py-2 text-xs font-semibold text-slate-200"
                      >
                        Test Hand
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCardsSubTab('deck');
                          setActiveTab('cards');
                        }}
                        className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-950 py-2 text-xs font-semibold text-sky-300"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Susunan
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'topdecks' && (
          <TopDecksView
            savedDeckIds={new Set(decks.map((d) => d.id))}
            onOpenTopDeck={handleOpenTopDeck}
          />
        )}

        {activeTab === 'combo' && (
          <ComboPlayer
            deckName={activeDeck?.name}
            combos={deckCombos}
            selectedComboId={selectedComboId}
            onSelectCombo={setSelectedComboId}
            onBackToList={() => setSelectedComboId(null)}
            onChangeDeck={() => setActiveTab('decks')}
            onCardClick={(id, name) => setInspectCard({ id, name })}
            onAddCustomCombo={handleAddCustomCombo}
          />
        )}

        {activeTab === 'testhand' && activeDeck && (
          <TestHandView
            deck={activeDeck}
            combos={deckCombos}
            cardMap={cardMap}
            onCardClick={(id, name) => setInspectCard({ id, name })}
            onLaunchCombo={(comboId) => {
              setSelectedComboId(comboId);
              setActiveTab('combo');
            }}
          />
        )}

        {activeTab === 'cards' && activeDeck && (
          <CardsHub
            mode={cardsSubTab}
            onModeChange={setCardsSubTab}
            activeDeck={activeDeck}
            decks={decks}
            onSelectDeck={(deckId) => {
              setActiveDeckId(deckId);
              setSelectedComboId(null);
            }}
            cardMap={cardMap}
            onCardsLoaded={setCardMap}
            onCardClick={(id, name, info) => setInspectCard({ id, name, info })}
          />
        )}
      </main>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />

      <DeckImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImportDecks={handleImportDecks}
      />

      <CardDetailSheet
        cardId={inspectCard?.id ?? null}
        cardInfo={inspectCard ? (inspectCard.info ?? cardMap.get(inspectCard.id)) : undefined}
        fallbackName={inspectCard?.name}
        usedInDecks={inspectCard ? getCardUsageAcrossDecks(decks, inspectCard.id) : undefined}
        onJumpToDeck={(deckId) => {
          setActiveDeckId(deckId);
          setSelectedComboId(null);
          setCardsSubTab('deck');
          setActiveTab('cards');
        }}
        onClose={() => setInspectCard(null)}
      />
    </div>
  );
}
export default App;
