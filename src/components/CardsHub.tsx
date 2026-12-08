import { BookOpen, Layers } from 'lucide-react';
import type { CardInfo, Deck } from '../types/card';
import { DeckViewer } from './DeckViewer';
import { CardLibraryView } from './CardLibraryView';

export type CardsHubMode = 'deck' | 'library';

interface CardsHubProps {
  mode: CardsHubMode;
  onModeChange: (mode: CardsHubMode) => void;
  activeDeck: Deck;
  decks: Deck[];
  onSelectDeck: (deckId: string) => void;
  cardMap: Map<number, CardInfo>;
  onCardsLoaded: (updated: Map<number, CardInfo>) => void;
  onCardClick: (cardId: number, name: string, info?: CardInfo) => void;
}

export function CardsHub({
  mode,
  onModeChange,
  activeDeck,
  decks,
  onSelectDeck,
  cardMap,
  onCardsLoaded,
  onCardClick,
}: CardsHubProps) {
  return (
    <div className="space-y-3">
      {/* Top Segmented Mode Toggle */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/90 p-1">
        <button
          type="button"
          onClick={() => onModeChange('deck')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            mode === 'deck'
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="h-3.5 w-3.5" />
          Susunan Deck
        </button>
        <button
          type="button"
          onClick={() => onModeChange('library')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            mode === 'library'
              ? 'bg-amber-500 text-slate-950 shadow'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Library Kartu
        </button>
      </div>

      {mode === 'deck' ? (
        <DeckViewer
          deck={activeDeck}
          decks={decks}
          onSelectDeck={onSelectDeck}
          cardMap={cardMap}
          onCardClick={onCardClick}
        />
      ) : (
        <CardLibraryView
          decks={decks}
          cardMap={cardMap}
          onCardsLoaded={onCardsLoaded}
          onCardClick={onCardClick}
        />
      )}
    </div>
  );
}
