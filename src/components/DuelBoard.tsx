import { useEffect, useState } from 'react';
import type { BoardCard, BoardState, StepActionType, StepPhase } from '../types/combo';
import { getCardImageCropped, getCardImageSmall } from '../services/cardCache';

export type SummonStyle = 'normal' | 'xyz' | 'link' | 'synchro' | 'effect';

interface DuelBoardProps {
  board: BoardState;
  stepKey: string;
  actionType?: StepActionType;
  summonStyle?: SummonStyle;
  phase?: StepPhase;
  turn?: 'player' | 'opponent';
  chainLink?: number;
  promptLabel?: string;
  playerLp?: number;
  oppLp?: number;
  bannerText?: string;
  actorCardId?: number;
  interactiveNext?: boolean;
  onInteractiveAdvance?: () => void;
  onCardClick: (cardId: number, name: string) => void;
}

const PHASES: StepPhase[] = ['DP', 'SP', 'M1', 'BP', 'M2', 'EP'];

function resolveActionType(actionType?: StepActionType, summonStyle?: SummonStyle): StepActionType {
  if (actionType) return actionType;
  if (summonStyle === 'xyz' || summonStyle === 'link' || summonStyle === 'synchro') return summonStyle;
  if (summonStyle === 'effect') return 'activate';
  return 'normal';
}

function getCardAnimClass(action: StepActionType, isHighlight?: boolean): string {
  if (!isHighlight) return '';
  switch (action) {
    case 'xyz':
      return 'anim-xyz-summon';
    case 'link':
      return 'anim-link-summon';
    case 'synchro':
      return 'anim-synchro-summon';
    case 'set':
      return 'anim-card-set';
    case 'flip':
      return 'anim-card-flip';
    default:
      return 'anim-card-slam';
  }
}

function getBannerTheme(action: StepActionType, chainLink?: number): {
  bg: string;
  border: string;
  text: string;
  ring: string;
  pillBg: string;
  label: string;
} {
  switch (action) {
    case 'xyz':
      return {
        bg: 'from-slate-950/95 via-amber-950/90 to-slate-950/95',
        border: 'border-amber-400',
        text: 'text-amber-300',
        ring: 'border-amber-400 shadow-amber-500/35',
        pillBg: 'bg-amber-400 text-slate-950',
        label: 'XYZ SUMMON',
      };
    case 'link':
      return {
        bg: 'from-slate-950/95 via-sky-950/90 to-slate-950/95',
        border: 'border-sky-400',
        text: 'text-sky-300',
        ring: 'border-sky-400 shadow-sky-500/35',
        pillBg: 'bg-sky-400 text-slate-950',
        label: 'LINK SUMMON',
      };
    case 'synchro':
      return {
        bg: 'from-slate-950/95 via-emerald-950/90 to-slate-950/95',
        border: 'border-emerald-400',
        text: 'text-emerald-300',
        ring: 'border-emerald-400 shadow-emerald-500/35',
        pillBg: 'bg-emerald-400 text-slate-950',
        label: 'SYNCHRO SUMMON',
      };
    case 'set':
      return {
        bg: 'from-slate-950/95 via-cyan-950/90 to-slate-950/95',
        border: 'border-cyan-400',
        text: 'text-cyan-300',
        ring: 'border-cyan-400 shadow-cyan-500/35',
        pillBg: 'bg-cyan-400 text-slate-950',
        label: 'SET CARD',
      };
    case 'flip':
      return {
        bg: 'from-slate-950/95 via-fuchsia-950/90 to-slate-950/95',
        border: 'border-fuchsia-400',
        text: 'text-fuchsia-300',
        ring: 'border-fuchsia-400 shadow-fuchsia-500/35',
        pillBg: 'bg-fuchsia-400 text-slate-950',
        label: chainLink ? `FLIP • CL${chainLink}` : 'FLIP & ACTIVATE',
      };
    case 'chain':
      return {
        bg: 'from-slate-950/95 via-amber-950/90 to-slate-950/95',
        border: 'border-amber-400',
        text: 'text-amber-300',
        ring: 'border-amber-400 shadow-amber-500/40',
        pillBg: 'bg-amber-400 text-slate-950',
        label: chainLink ? `CHAIN LINK ${chainLink}` : 'CHAIN ACTIVATE',
      };
    case 'activate':
      return {
        bg: 'from-slate-950/95 via-fuchsia-950/85 to-slate-950/95',
        border: 'border-amber-400/90',
        text: 'text-amber-200',
        ring: 'border-amber-400 shadow-amber-500/30',
        pillBg: 'bg-amber-400 text-slate-950',
        label: chainLink ? `ACTIVATE • CL${chainLink}` : 'ACTIVATE EFFECT',
      };
    case 'search':
      return {
        bg: 'from-slate-950/95 via-emerald-950/85 to-slate-950/95',
        border: 'border-teal-400',
        text: 'text-teal-300',
        ring: 'border-teal-400 shadow-teal-500/30',
        pillBg: 'bg-teal-400 text-slate-950',
        label: 'SEARCH TO HAND',
      };
    case 'special':
      return {
        bg: 'from-slate-950/95 via-indigo-950/90 to-slate-950/95',
        border: 'border-sky-400',
        text: 'text-sky-200',
        ring: 'border-sky-400 shadow-sky-500/30',
        pillBg: 'bg-sky-400 text-slate-950',
        label: 'SPECIAL SUMMON',
      };
    case 'end':
      return {
        bg: 'from-slate-950/95 via-slate-900/90 to-slate-950/95',
        border: 'border-rose-400/80',
        text: 'text-rose-300',
        ring: 'border-rose-400 shadow-rose-500/25',
        pillBg: 'bg-rose-400 text-slate-950',
        label: 'PASS TURN',
      };
    default:
      return {
        bg: 'from-slate-950/95 via-indigo-950/90 to-slate-950/95',
        border: 'border-indigo-400',
        text: 'text-indigo-200',
        ring: 'border-amber-400 shadow-amber-500/25',
        pillBg: 'bg-amber-400 text-slate-950',
        label: 'NORMAL SUMMON',
      };
  }
}

function ChainLinkOverlay({ chainLink }: { chainLink: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <svg
        viewBox="0 0 64 64"
        className="anim-chain-spin h-12 w-12 drop-shadow-[0_0_8px_rgba(251,191,36,0.95)]"
        aria-hidden="true"
      >
        <circle
          cx="32"
          cy="32"
          r="25"
          fill="rgba(15, 23, 42, 0.55)"
          stroke="#fbbf24"
          strokeWidth="2.5"
          strokeDasharray="10 5"
        />
        <circle cx="32" cy="32" r="19" fill="none" stroke="#fde68a" strokeWidth="1.2" opacity="0.7" />
      </svg>
      <span className="absolute rounded-full border border-amber-200 bg-gradient-to-b from-amber-300 to-amber-500 px-1.5 py-0.5 text-[9px] font-black tracking-tight text-slate-950 shadow-md">
        CL{chainLink}
      </span>
    </div>
  );
}

function CardSlot({
  card,
  placeholder,
  onCardClick,
  actionType,
  stepKey,
  chainLink,
  promptLabel,
  interactiveNext,
  onInteractiveAdvance,
  compactRow = false,
  isFieldSlot = false,
}: {
  card: BoardCard | null;
  placeholder: string;
  onCardClick: (cardId: number, name: string) => void;
  actionType: StepActionType;
  stepKey: string;
  chainLink?: number;
  promptLabel?: string;
  interactiveNext?: boolean;
  onInteractiveAdvance?: () => void;
  compactRow?: boolean;
  isFieldSlot?: boolean;
}) {
  const heightCls = compactRow ? 'h-[54px]' : 'h-[66px]';

  if (!card) {
    return (
      <div
        className={`flex ${heightCls} w-full items-center justify-center rounded-md border ${
          isFieldSlot ? 'border-amber-500/25 bg-amber-950/15' : 'border-sky-500/20 bg-slate-950/55'
        } text-[8px] font-semibold tracking-wider text-slate-600 shadow-inner`}
      >
        {placeholder}
      </div>
    );
  }

  const theme = getBannerTheme(actionType, chainLink);
  const animClass = getCardAnimClass(actionType, card.highlight);
  const isSet = card.position === 'set';
  const isDef = card.position === 'def';
  const canAdvance = Boolean(card.highlight && interactiveNext && onInteractiveAdvance);

  const handleClick = () => {
    if (canAdvance && onInteractiveAdvance) {
      onInteractiveAdvance();
    } else {
      onCardClick(card.cardId, card.name);
    }
  };

  return (
    <div className="relative">
      {card.materials !== undefined && card.materials > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-0.5 -right-0.5 inset-0 translate-x-[2px] translate-y-[2px] rounded-md border border-amber-400/50 bg-slate-800"
        />
      )}

      <button
        key={`${stepKey}-${card.uid}`}
        type="button"
        onClick={handleClick}
        className={`group relative ${heightCls} w-full overflow-hidden rounded-md border bg-slate-900 text-left transition active:scale-95 ${animClass} ${
          card.highlight
            ? `${theme.ring} ring-2 shadow-lg`
            : 'border-slate-600/80 hover:border-sky-400/60'
        }`}
      >
        {isSet ? (
          <div className={`md-card-back relative h-full w-full ${isFieldSlot ? 'opacity-95' : ''}`}>
            <span className="absolute top-0.5 left-0.5 rounded bg-cyan-400/90 px-1 text-[7px] font-black tracking-wider text-slate-950 shadow">
              SET
            </span>
          </div>
        ) : (
          <img
            src={getCardImageSmall(card.cardId)}
            alt={card.name}
            className={`h-full w-full object-cover ${isDef ? 'rotate-90 scale-125' : ''}`}
            loading="lazy"
          />
        )}

        {/* Master Duel activation / summon pulse ring */}
        {card.highlight && (
          <span
            className={`pointer-events-none absolute inset-0.5 rounded-sm border-2 ${theme.border} anim-effect-ring`}
          />
        )}

        {/* Chain Link Spinning Ring on active highlighted card */}
        {card.highlight && chainLink !== undefined && chainLink > 0 && (
          <ChainLinkOverlay chainLink={chainLink} />
        )}

        {isDef && !isSet && (
          <span className="absolute top-0.5 left-0.5 rounded bg-sky-500/90 px-1 text-[7px] font-black text-slate-950 shadow">
            DEF
          </span>
        )}

        {card.materials !== undefined && card.materials > 0 && (
          <span className="absolute top-0.5 right-0.5 rounded bg-amber-400 px-1 text-[8px] font-black text-slate-950 shadow">
            {card.materials}M
          </span>
        )}

        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-0.5 pt-1.5 pb-0.5">
          <p className="truncate text-[7.5px] font-semibold leading-tight text-white">{card.name}</p>
        </div>
      </button>

      {canAdvance && promptLabel && (
        <span
          className={`anim-prompt-bounce pointer-events-none absolute -top-2 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/40 px-1.5 py-[1px] text-[7px] font-black tracking-wide shadow-md ${theme.pillBg}`}
        >
          {promptLabel}
        </span>
      )}
    </div>
  );
}

export function DuelBoard({
  board,
  stepKey,
  actionType,
  summonStyle,
  phase = 'M1',
  turn = 'player',
  chainLink,
  promptLabel,
  playerLp = 8000,
  oppLp = 8000,
  bannerText,
  actorCardId,
  interactiveNext = false,
  onInteractiveAdvance,
  onCardClick,
}: DuelBoardProps) {
  const resolvedAction = resolveActionType(actionType, summonStyle);
  const hasStCards = board.st.some(Boolean);
  const [showCutIn, setShowCutIn] = useState(false);
  const [useCroppedFallback, setUseCroppedFallback] = useState(false);

  useEffect(() => {
    setUseCroppedFallback(false);
  }, [actorCardId, stepKey]);

  useEffect(() => {
    if (!bannerText) {
      setShowCutIn(false);
      return;
    }
    setShowCutIn(true);
    const t = window.setTimeout(() => setShowCutIn(false), 1120);
    return () => window.clearTimeout(t);
  }, [stepKey, bannerText]);

  const bannerTheme = getBannerTheme(resolvedAction, chainLink);
  const isBossSummon =
    resolvedAction === 'xyz' || resolvedAction === 'link' || resolvedAction === 'synchro';
  const isEffectVfx =
    resolvedAction === 'activate' || resolvedAction === 'flip' || resolvedAction === 'chain';

  return (
    <div className="md-perspective relative overflow-hidden rounded-2xl border border-sky-800/70 bg-gradient-to-b from-[#0a1329] via-[#060c1b] to-[#040711] p-2 shadow-2xl shadow-black/70">
      {/* Top Master Duel HUD: OPP LP - Phase Bar - YOU LP */}
      <div className="mb-1.5 flex items-center justify-between gap-1 rounded-xl border border-slate-800/90 bg-slate-950/90 px-2 py-1 shadow-inner">
        <div className="flex items-center gap-1.5">
          <div className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[8px] font-black tracking-wider text-rose-300 border border-rose-500/30">
            OPP
          </div>
          <span className="font-mono text-[11px] font-black tracking-tight text-rose-200">
            {oppLp.toLocaleString('en-US')}
          </span>
        </div>

        {/* Phase Indicator Strip */}
        <div className="flex items-center gap-0.5 rounded-lg bg-slate-900/90 px-1 py-0.5 border border-slate-800">
          {PHASES.map((p) => {
            const active = p === phase;
            return (
              <span
                key={p}
                className={`rounded px-1 py-[1px] text-[7.5px] font-bold transition ${
                  active
                    ? turn === 'opponent'
                      ? 'bg-rose-500 text-white shadow-sm shadow-rose-500/50'
                      : 'bg-cyan-400 text-slate-950 shadow-sm shadow-cyan-400/50'
                    : 'text-slate-500'
                }`}
              >
                {p}
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[11px] font-black tracking-tight text-cyan-200">
            {playerLp.toLocaleString('en-US')}
          </span>
          <div className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[8px] font-black tracking-wider text-cyan-300 border border-cyan-500/30">
            YOU
          </div>
        </div>
      </div>

      {/* Summon / Activation VFX Backdrops */}
      {showCutIn && resolvedAction === 'xyz' && (
        <div
          key={`vfx-xyz-${stepKey}`}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <div className="anim-vortex h-40 w-40 rounded-full border-4 border-dashed border-amber-400/90 bg-radial from-amber-500/30 via-indigo-950/60 to-transparent shadow-[0_0_45px_rgba(250,204,21,0.75)]" />
        </div>
      )}
      {showCutIn && resolvedAction === 'synchro' && (
        <div
          key={`vfx-syn-${stepKey}`}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <div className="anim-synchro-ring h-40 w-40 rounded-full border-[5px] border-emerald-400 shadow-[0_0_38px_rgba(52,211,153,0.9)]" />
        </div>
      )}
      {showCutIn && resolvedAction === 'link' && (
        <div
          key={`vfx-lnk-${stepKey}`}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <svg viewBox="0 0 120 120" className="anim-synchro-ring h-40 w-40 drop-shadow-[0_0_14px_rgba(56,189,248,0.9)]">
            <polygon
              points="60,8 104,34 104,86 60,112 16,86 16,34"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="3.5"
            />
            <polygon
              points="60,22 92,41 92,79 60,98 28,79 28,41"
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
          </svg>
        </div>
      )}
      {showCutIn && isEffectVfx && (
        <div
          key={`vfx-eff-${stepKey}`}
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
        >
          <div
            className={`anim-synchro-ring h-32 w-32 rounded-full border-4 ${
              resolvedAction === 'flip' ? 'border-fuchsia-400' : 'border-amber-400'
            } shadow-[0_0_35px_rgba(251,191,36,0.75)]`}
          />
        </div>
      )}

      {/* Master Duel Cut-In Overlay with Cropped Artwork */}
      {showCutIn && bannerText && (
        <div
          key={`cutin-${stepKey}`}
          className="pointer-events-none absolute inset-x-2 top-[41%] z-30 -translate-y-1/2 flex justify-center"
        >
          <div
            className={`anim-cut-in relative flex items-center gap-2.5 overflow-hidden rounded-xl border-y-2 ${bannerTheme.border} bg-gradient-to-r ${bannerTheme.bg} px-3 py-1.5 shadow-2xl backdrop-blur-md`}
          >
            <span
              aria-hidden="true"
              className="anim-slash-sweep pointer-events-none absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/35 to-transparent"
            />
            {actorCardId && (
              <img
                src={
                  useCroppedFallback
                    ? getCardImageSmall(actorCardId)
                    : getCardImageCropped(actorCardId)
                }
                onError={() => setUseCroppedFallback(true)}
                alt=""
                className="h-12 w-12 rounded-lg border border-white/40 object-cover shadow-lg"
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`text-[9px] font-black tracking-[0.18em] ${bannerTheme.text}`}>
                  {bannerTheme.label}
                </span>
                {chainLink !== undefined && chainLink > 0 && (
                  <span className="rounded bg-amber-400 px-1 text-[8px] font-black text-slate-950">
                    CL{chainLink}
                  </span>
                )}
              </div>
              <div className="max-w-[190px] truncate text-xs font-extrabold text-white">
                {bannerText}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D Tilted Master Duel Playmat */}
      <div
        key={`mat-${isBossSummon ? stepKey : 'static'}`}
        className={`md-mat-3d rounded-xl border border-sky-400/25 p-1.5 ${
          isBossSummon && showCutIn ? 'anim-board-shake' : ''
        }`}
      >
        {/* Opponent Horizon Strip (gives 2-sided duel arena depth) */}
        <div className="mb-1 grid grid-cols-5 gap-1 opacity-55">
          {[0, 1, 2, 3, 4].map((slot) => (
            <div
              key={`opp-${slot}`}
              className={`h-3 rounded border ${
                turn === 'opponent'
                  ? 'border-rose-500/45 bg-rose-950/30'
                  : 'border-slate-800 bg-slate-950/50'
              } flex items-center justify-center text-[6px] font-bold tracking-widest text-slate-600`}
            >
              {slot === 2 && turn === 'opponent' ? 'OPP ACTIVE' : ''}
            </div>
          ))}
        </div>

        {/* EMZ Row */}
        <div className="mb-1 grid grid-cols-5 gap-1">
          <div className="flex items-center justify-center rounded-md border border-slate-800/60 bg-slate-950/40 text-[7px] font-bold text-slate-600">
            FIELD
          </div>
          <CardSlot
            card={board.emz[0]}
            placeholder="EMZ"
            onCardClick={onCardClick}
            actionType={resolvedAction}
            stepKey={stepKey}
            chainLink={chainLink}
            promptLabel={promptLabel}
            interactiveNext={interactiveNext}
            onInteractiveAdvance={onInteractiveAdvance}
          />
          <div className="flex flex-col items-center justify-center text-center">
            <span className="text-[7.5px] font-black tracking-widest text-cyan-300/75">ARENA</span>
            <span className="text-[6.5px] text-slate-500">
              {interactiveNext ? 'Tap sorot = lanjut' : 'Tap = efek'}
            </span>
          </div>
          <CardSlot
            card={board.emz[1]}
            placeholder="EMZ"
            onCardClick={onCardClick}
            actionType={resolvedAction}
            stepKey={stepKey}
            chainLink={chainLink}
            promptLabel={promptLabel}
            interactiveNext={interactiveNext}
            onInteractiveAdvance={onInteractiveAdvance}
          />
          <div className="flex items-center justify-center rounded-md border border-indigo-900/40 bg-indigo-950/20 text-[7px] font-bold text-indigo-400/70">
            EXTRA
          </div>
        </div>

        {/* Main Monster Zones */}
        <div className="mb-1 grid grid-cols-5 gap-1">
          {board.mmz.map((card, i) => (
            <CardSlot
              key={`mmz-${i}`}
              card={card}
              placeholder={`M${i + 1}`}
              onCardClick={onCardClick}
              actionType={resolvedAction}
              stepKey={stepKey}
              chainLink={chainLink}
              promptLabel={promptLabel}
              interactiveNext={interactiveNext}
              onInteractiveAdvance={onInteractiveAdvance}
            />
          ))}
        </div>

        {/* Spell / Trap Zones */}
        <div className="grid grid-cols-5 gap-1">
          {board.st.map((card, i) => (
            <CardSlot
              key={`st-${i}`}
              card={card}
              placeholder="S/T"
              onCardClick={onCardClick}
              actionType={resolvedAction}
              stepKey={stepKey}
              chainLink={chainLink}
              promptLabel={promptLabel}
              interactiveNext={interactiveNext}
              onInteractiveAdvance={onInteractiveAdvance}
              compactRow={!hasStCards}
            />
          ))}
        </div>
      </div>

      {/* Bottom Strip: Hand Fan + GY 3D Pile + Banish 3D Pile */}
      <div className="mt-2 grid grid-cols-12 gap-1.5">
        <div className="col-span-6 rounded-xl border border-slate-800/90 bg-slate-950/85 p-1.5">
          <div className="mb-1 flex items-center justify-between text-[9px] font-bold text-amber-300/90">
            <span>HAND</span>
            <span className="rounded bg-slate-800 px-1 text-[8px] text-amber-200">{board.hand.length}</span>
          </div>
          {board.hand.length === 0 ? (
            <div className="py-2.5 text-center text-[9px] text-slate-600">—</div>
          ) : (
            <div className="flex items-end gap-0.5 overflow-x-auto px-0.5 pt-1 pb-0.5 no-scrollbar">
              {board.hand.map((c, idx) => {
                const canHandAdvance = Boolean(c.highlight && interactiveNext && onInteractiveAdvance);
                const fanAngle = (idx - (board.hand.length - 1) / 2) * 3;
                const isDrawSetup = resolvedAction === 'setup';
                return (
                  <button
                    key={`${stepKey}-${c.uid}`}
                    type="button"
                    onClick={() => {
                      if (canHandAdvance && onInteractiveAdvance) {
                        onInteractiveAdvance();
                      } else {
                        onCardClick(c.cardId, c.name);
                      }
                    }}
                    style={{
                      transform: c.highlight
                        ? `translateY(-4px) rotate(${fanAngle}deg)`
                        : `rotate(${fanAngle}deg)`,
                      animationDelay: isDrawSetup ? `${idx * 75}ms` : undefined,
                    }}
                    className={`relative h-12 w-8 shrink-0 overflow-hidden rounded border transition ${
                      c.highlight
                        ? 'z-10 border-amber-400 ring-2 ring-amber-400/60 shadow-md shadow-amber-500/30 anim-hand-draw'
                        : isDrawSetup
                          ? 'border-slate-700 anim-hand-draw hover:-translate-y-1'
                          : 'border-slate-700 hover:-translate-y-1'
                    }`}
                    title={c.name}
                  >
                    <img src={getCardImageSmall(c.cardId)} alt={c.name} className="h-full w-full object-cover" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div
          key={`gy-${stepKey}-${board.gy.length}`}
          className={`col-span-3 rounded-xl border border-slate-800/90 bg-slate-950/75 p-1.5 ${
            board.gy.length > 0 ? 'anim-zone-pulse' : ''
          }`}
        >
          <div className="mb-1 flex items-center justify-between text-[9px] font-bold text-slate-400">
            <span>GY</span>
            <span className="rounded bg-slate-800 px-1 text-[8px] text-slate-200">{board.gy.length}</span>
          </div>
          {board.gy.length === 0 ? (
            <div className="py-2.5 text-center text-[9px] text-slate-600">—</div>
          ) : (
            <div className="flex gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              {board.gy.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  onClick={() => onCardClick(c.cardId, c.name)}
                  className="md-pile-stack h-11 w-7 shrink-0 overflow-hidden rounded border border-slate-600"
                  title={c.name}
                >
                  <img src={getCardImageSmall(c.cardId)} alt={c.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div
          key={`ban-${stepKey}-${board.banish.length}`}
          className={`col-span-3 rounded-xl border border-slate-800/90 bg-slate-950/75 p-1.5 ${
            board.banish.length > 0 ? 'anim-zone-pulse' : ''
          }`}
        >
          <div className="mb-1 flex items-center justify-between text-[9px] font-bold text-purple-300/85">
            <span>BAN</span>
            <span className="rounded bg-purple-950/70 px-1 text-[8px] text-purple-200">
              {board.banish.length}
            </span>
          </div>
          {board.banish.length === 0 ? (
            <div className="py-2.5 text-center text-[9px] text-slate-600">—</div>
          ) : (
            <div className="flex gap-1 overflow-x-auto pb-0.5 no-scrollbar">
              {board.banish.map((c) => (
                <button
                  key={c.uid}
                  type="button"
                  onClick={() => onCardClick(c.cardId, c.name)}
                  className="md-pile-stack h-11 w-7 shrink-0 overflow-hidden rounded border border-purple-700/75"
                  title={c.name}
                >
                  <img src={getCardImageSmall(c.cardId)} alt={c.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
