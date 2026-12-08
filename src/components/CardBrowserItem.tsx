import type { BanStatus, CardInfo, CardRarity } from '../types/card';
import { getCardImageSmall } from '../services/cardCache';
import { classifyCardType } from '../engine/deckCatalog';

export type BrowserViewMode = 'grid' | 'list';

interface CardBrowserItemProps {
  cardId: number;
  info?: CardInfo;
  badgeText?: string;
  badgeTone?: 'amber' | 'sky' | 'emerald';
  subtitleExtra?: string;
  mode: BrowserViewMode;
  showGridName?: boolean;
  onClick: () => void;
}

const BADGE_CLASSES = {
  amber: 'text-amber-300 border-amber-500/30',
  sky: 'text-sky-300 border-sky-500/30',
  emerald: 'text-emerald-300 border-emerald-500/30',
} as const;

export const RARITY_CLASSES: Record<CardRarity, string> = {
  UR: 'bg-amber-400/20 text-amber-300 border-amber-400/50',
  SR: 'bg-sky-400/20 text-sky-300 border-sky-400/50',
  R: 'bg-slate-400/20 text-slate-200 border-slate-400/40',
  N: 'bg-zinc-600/25 text-zinc-300 border-zinc-500/40',
};

export function getBanShortLabel(banStatus?: BanStatus): { label: string; cls: string } | null {
  if (banStatus === 'Forbidden') {
    return { label: 'FORB', cls: 'bg-rose-600 text-white' };
  }
  if (banStatus === 'Limited 1') {
    return { label: 'LIM 1', cls: 'bg-amber-600 text-slate-950' };
  }
  if (banStatus === 'Limited 2') {
    return { label: 'LIM 2', cls: 'bg-yellow-400 text-slate-950' };
  }
  return null;
}

export function formatCardMeta(info?: CardInfo): string {
  if (!info) return 'Memuat metadata...';
  const parts: string[] = [info.type];
  if (info.attribute) parts.push(info.attribute);
  if (info.linkval !== undefined) parts.push(`LINK-${info.linkval}`);
  else if (info.level !== undefined) {
    parts.push(classifyCardType(info.type) === 'xyz' ? `Rank ${info.level}` : `Lv ${info.level}`);
  }
  if (info.atk !== undefined) {
    parts.push(info.def !== undefined ? `${info.atk}/${info.def}` : `ATK ${info.atk}`);
  }
  return parts.join(' • ');
}

/**
 * Shared card renderer supporting both compact Master Duel grid tiles and detailed list rows,
 * including MDM rarity and banlist badges.
 */
export function CardBrowserItem({
  cardId,
  info,
  badgeText,
  badgeTone = 'amber',
  subtitleExtra,
  mode,
  showGridName = false,
  onClick,
}: CardBrowserItemProps) {
  const name = info?.name ?? `#${cardId}`;
  const imgSrc = info?.imageUrlSmall ?? getCardImageSmall(cardId);
  const badgeClass = BADGE_CLASSES[badgeTone];
  const banBadge = getBanShortLabel(info?.banStatus);

  if (mode === 'grid') {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-slate-900/90 text-left transition hover:border-amber-400/70 active:scale-[0.98]"
      >
        <div className="relative aspect-[59/86] w-full overflow-hidden bg-slate-950">
          <img
            src={imgSrc}
            alt={name}
            className="h-full w-full object-cover transition group-hover:scale-[1.03]"
            loading="lazy"
          />
          {info?.rarity && (
            <span
              className={`absolute top-0.5 left-0.5 rounded border px-1 text-[9px] font-extrabold backdrop-blur-xs ${RARITY_CLASSES[info.rarity]}`}
            >
              {info.rarity}
            </span>
          )}
          {badgeText && (
            <span
              className={`absolute top-0.5 right-0.5 rounded border bg-black/85 px-1 text-[10px] font-bold ${badgeClass}`}
            >
              {badgeText}
            </span>
          )}
          {banBadge && (
            <span
              className={`absolute bottom-0.5 left-0.5 rounded px-1 text-[9px] font-extrabold shadow ${banBadge.cls}`}
            >
              {banBadge.label}
            </span>
          )}
        </div>
        {showGridName && (
          <div className="w-full px-1 py-1">
            <p className="truncate text-[10px] font-medium text-slate-200">{name}</p>
          </div>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800/90 bg-slate-900/75 p-2 text-left transition hover:border-slate-700 hover:bg-slate-900 active:scale-[0.99]"
    >
      <img
        src={imgSrc}
        alt={name}
        className="h-12 w-8 shrink-0 rounded border border-slate-700/80 bg-slate-950 object-cover"
        loading="lazy"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          {info?.rarity && (
            <span
              className={`shrink-0 rounded border px-1 py-0 text-[9px] font-extrabold ${RARITY_CLASSES[info.rarity]}`}
            >
              {info.rarity}
            </span>
          )}
          {banBadge && (
            <span className={`shrink-0 rounded px-1 py-0 text-[9px] font-extrabold ${banBadge.cls}`}>
              {banBadge.label}
            </span>
          )}
          <p className="truncate text-xs font-bold text-slate-100">{name}</p>
        </div>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">{formatCardMeta(info)}</p>
        {subtitleExtra && (
          <p className="mt-0.5 truncate text-[10px] text-emerald-300/90">{subtitleExtra}</p>
        )}
      </div>
      {badgeText && (
        <span
          className={`shrink-0 rounded-lg border bg-slate-950 px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
}
