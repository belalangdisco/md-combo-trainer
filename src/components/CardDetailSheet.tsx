import { ExternalLink, X } from 'lucide-react';
import type { CardInfo } from '../types/card';
import type { DeckUsageRef } from '../engine/deckCatalog';
import { getCardImageFull } from '../services/cardCache';
import { getBanShortLabel, RARITY_CLASSES } from './CardBrowserItem';

interface CardDetailSheetProps {
  cardId: number | null;
  cardInfo?: CardInfo;
  fallbackName?: string;
  usedInDecks?: DeckUsageRef[];
  onJumpToDeck?: (deckId: string) => void;
  onClose: () => void;
}

export function CardDetailSheet({
  cardId,
  cardInfo,
  fallbackName,
  usedInDecks,
  onJumpToDeck,
  onClose,
}: CardDetailSheetProps) {
  if (!cardId) return null;

  const displayName = cardInfo?.name ?? fallbackName ?? `Card #${cardId}`;
  const banBadge = getBanShortLabel(cardInfo?.banStatus);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-slate-700 bg-slate-900 p-4 pb-8 shadow-2xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-bold text-amber-300 pr-2">{displayName}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-3.5">
          <img
            src={cardInfo?.imageUrl ?? getCardImageFull(cardId)}
            alt={displayName}
            className="h-40 w-28 shrink-0 rounded-lg border border-slate-700 object-cover bg-slate-800"
          />
          <div className="flex-1 space-y-1.5 text-xs text-slate-300">
            <div className="flex flex-wrap gap-1.5">
              {cardInfo?.rarity && (
                <div
                  className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${RARITY_CLASSES[cardInfo.rarity]}`}
                >
                  {cardInfo.rarity}
                </div>
              )}
              {banBadge && (
                <div className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-extrabold ${banBadge.cls}`}>
                  {cardInfo?.banStatus}
                </div>
              )}
              {cardInfo?.type && (
                <div className="inline-block rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                  {cardInfo.type}
                </div>
              )}
              {cardInfo?.popRank !== undefined && (
                <div className="inline-block rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  #{cardInfo.popRank} Populer MDM
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
              {cardInfo?.attribute && <span>Attr: <b className="text-slate-200">{cardInfo.attribute}</b></span>}
              {cardInfo?.race && <span>Type: <b className="text-slate-200">{cardInfo.race}</b></span>}
              {cardInfo?.linkval !== undefined ? (
                <span>Link: <b className="text-sky-300">LINK-{cardInfo.linkval}</b></span>
              ) : (
                cardInfo?.level !== undefined && <span>Lv/Rank: <b className="text-amber-300">{cardInfo.level}</b></span>
              )}
            </div>
            {(cardInfo?.atk !== undefined || cardInfo?.def !== undefined) && (
              <div className="text-xs font-semibold text-emerald-300">
                ATK {cardInfo.atk ?? '?'}{cardInfo.def !== undefined ? ` / DEF ${cardInfo.def}` : ''}
              </div>
            )}
            <div className="text-[10px] text-slate-500">
              ID: {cardId} • {cardInfo?.source === 'mdm' ? 'Master Duel Meta' : 'Cache'}
            </div>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-200 whitespace-pre-line">
          {cardInfo?.desc ?? 'Efek kartu akan otomatis dimuat dari Master Duel Meta saat terhubung ke internet.'}
        </div>

        {cardInfo?.obtain && cardInfo.obtain.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Pack / Sumber di Master Duel
            </p>
            <div className="flex flex-wrap gap-1.5">
              {cardInfo.obtain.map((pack) => (
                <span
                  key={pack}
                  className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] text-sky-300"
                >
                  {pack}
                </span>
              ))}
            </div>
          </div>
        )}

        {cardInfo?.deckTypes && cardInfo.deckTypes.length > 0 && (
          <div className="mt-3">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Deck Populer di MDM
            </p>
            <div className="flex flex-wrap gap-1.5">
              {cardInfo.deckTypes.map((dt) => (
                <span
                  key={dt}
                  className="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {dt}
                </span>
              ))}
            </div>
          </div>
        )}

        {usedInDecks && usedInDecks.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Dipakai di Deck Kamu ({usedInDecks.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {usedInDecks.map((usage) => (
                <button
                  key={`${usage.deckId}-${usage.section}`}
                  type="button"
                  onClick={() => {
                    onJumpToDeck?.(usage.deckId);
                    onClose();
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300"
                >
                  {usage.deckName} • ×{usage.qty} ({usage.section === 'extra' ? 'Extra' : 'Main'})
                </button>
              ))}
            </div>
          </div>
        )}

        {cardInfo?.name && (
          <a
            href={`https://www.masterduelmeta.com/cards/${encodeURIComponent(cardInfo.name)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Lihat halaman lengkap di masterduelmeta.com
          </a>
        )}
      </div>
    </div>
  );
}
