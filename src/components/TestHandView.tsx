import { useState, useEffect } from 'react';
import { Dices, Sparkles, ArrowRight, AlertTriangle } from 'lucide-react';
import type { CardInfo, Deck } from '../types/card';
import type { ComboGuide } from '../types/combo';
import { drawRandomHand, matchCombosForHand } from '../engine/handMatcher';
import { getCardImageSmall } from '../services/cardCache';

interface TestHandViewProps {
  deck: Deck;
  combos: ComboGuide[];
  cardMap: Map<number, CardInfo>;
  onCardClick: (cardId: number, name: string) => void;
  onLaunchCombo: (comboId: string) => void;
}

export function TestHandView({
  deck,
  combos,
  cardMap,
  onCardClick,
  onLaunchCombo,
}: TestHandViewProps) {
  const [hand, setHand] = useState<number[]>(() => drawRandomHand(deck, 5));

  useEffect(() => {
    setHand(drawRandomHand(deck, 5));
  }, [deck.id]);

  const playableCombos = matchCombosForHand(hand, combos);

  const handleDrawNew = () => {
    setHand(drawRandomHand(deck, 5));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white">Simulasi 5 Kartu Tangan Awal</h2>
            <p className="text-[11px] text-slate-400">Tarik 5 kartu acak dari {deck.name}</p>
          </div>
          <button
            type="button"
            onClick={handleDrawNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 active:scale-95 transition"
          >
            <Dices className="h-4 w-4" />
            Draw 5
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {hand.map((cardId, idx) => {
            const info = cardMap.get(cardId);
            const name = info?.name ?? `#${cardId}`;
            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                onClick={() => onCardClick(cardId, name)}
                className="group relative aspect-[59/86] overflow-hidden rounded-lg border border-slate-700 bg-slate-950 hover:border-amber-400"
              >
                <img
                  src={info?.imageUrlSmall ?? getCardImageSmall(cardId)}
                  alt={name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 to-transparent px-0.5 pt-3 pb-0.5">
                  <p className="truncate text-[8px] font-medium text-white">{name}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Playable Combos Analysis */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Sparkles className="h-4 w-4" />
          Combo yang Bisa Jalan ({playableCombos.length})
        </div>

        {playableCombos.length === 0 ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold text-white">Tangan ini belum membuka starter combo utama.</p>
              <p className="mt-1 text-slate-400">
                Coba tekan <b>Draw 5</b> lagi untuk melatih skenario lain, atau cek apakah ada handtrap / board breaker yang bisa menunda giliran lawan.
              </p>
            </div>
          </div>
        ) : (
          playableCombos.map((combo) => (
            <button
              key={combo.id}
              type="button"
              onClick={() => onLaunchCombo(combo.id)}
              className="flex w-full items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-left hover:border-emerald-400 transition"
            >
              <div className="pr-3">
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {combo.tag}
                  </span>
                  <span className="text-xs font-bold text-white">{combo.title}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-300">{combo.summary}</p>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-emerald-400" />
            </button>
          ))
        )}
      </div>
    </div>
  );
}
