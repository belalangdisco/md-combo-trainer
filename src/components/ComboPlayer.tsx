import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShieldAlert,
  Trophy,
  Lightbulb,
  Play,
  Pause,
  Plus,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
  ListOrdered,
  Hand,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import type { ComboGuide, StepActionType } from '../types/combo';
import { computeBoardAtStep } from '../engine/comboSimulator';
import { DuelBoard } from './DuelBoard';
import { playStepSfx } from '../services/soundFx';

const TAG_ORDER: Record<ComboGuide['tag'], number> = {
  '1-Card': 0,
  '1.5-Card': 1,
  '2-Card': 2,
  '3-Card': 3,
  'Anti-Handtrap': 4,
  'Max Combo': 5,
  Custom: 6,
};

function getComboTagStyle(tag: ComboGuide['tag']): string {
  switch (tag) {
    case '1-Card':
      return 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300';
    case '1.5-Card':
      return 'border-teal-500/40 bg-teal-500/20 text-teal-300';
    case 'Anti-Handtrap':
      return 'border-rose-500/45 bg-rose-500/20 text-rose-300';
    case 'Max Combo':
      return 'border-amber-400/50 bg-amber-500/25 text-amber-200';
    case 'Custom':
      return 'border-slate-600 bg-slate-800 text-slate-200';
    default:
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300';
  }
}

function detectActionType(title: string, action: string): StepActionType {
  const txt = `${title} ${action}`.toLowerCase();
  if (txt.includes('tangan awal') || txt.includes('siapkan')) return 'setup';
  if (txt.includes('xyz') || txt.includes('overlay') || txt.includes('tumpuk')) return 'xyz';
  if (txt.includes('link') || txt.includes('simorgh') || txt.includes('s:p') || txt.includes('double dragon')) {
    return 'link';
  }
  if (txt.includes('synchro') || txt.includes('baronne') || txt.includes('chixiao')) return 'synchro';
  if (txt.includes('flip')) return 'flip';
  if (txt.includes('set ') || txt.includes('face-down')) return 'set';
  if (txt.includes('chain')) return 'chain';
  if (txt.includes('search')) return 'search';
  if (txt.includes('special summon') || txt.includes('ss ')) return 'special';
  if (txt.includes('aktifkan') || txt.includes('efek') || txt.includes('buang')) return 'activate';
  if (txt.includes('end phase') || txt.includes('akhiri giliran')) return 'end';
  return 'normal';
}

function getActionBadge(actionType: StepActionType, chainLink?: number): { label: string; cls: string } {
  switch (actionType) {
    case 'set':
      return { label: 'SET CARD', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' };
    case 'flip':
      return {
        label: chainLink ? `FLIP • CL${chainLink}` : 'FLIP TRAP',
        cls: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
      };
    case 'chain':
      return {
        label: chainLink ? `CHAIN LINK ${chainLink}` : 'CHAIN',
        cls: 'bg-amber-500/25 text-amber-300 border-amber-400/50',
      };
    case 'activate':
      return {
        label: chainLink ? `ACTIVATE • CL${chainLink}` : 'ACTIVATE',
        cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40',
      };
    case 'xyz':
      return { label: 'XYZ SUMMON', cls: 'bg-amber-500/25 text-amber-300 border-amber-400/50' };
    case 'link':
      return { label: 'LINK SUMMON', cls: 'bg-sky-500/25 text-sky-300 border-sky-400/50' };
    case 'synchro':
      return { label: 'SYNCHRO', cls: 'bg-emerald-500/25 text-emerald-300 border-emerald-400/50' };
    case 'search':
      return { label: 'SEARCH', cls: 'bg-teal-500/25 text-teal-300 border-teal-400/50' };
    case 'special':
      return { label: 'SPECIAL SUMMON', cls: 'bg-indigo-500/25 text-indigo-300 border-indigo-400/50' };
    case 'end':
      return { label: 'PASS TURN', cls: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
    case 'setup':
      return { label: 'SETUP', cls: 'bg-slate-700/60 text-slate-200 border-slate-600' };
    default:
      return { label: 'NORMAL SUMMON', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
  }
}

interface ComboPlayerProps {
  deckName?: string;
  combos: ComboGuide[];
  selectedComboId: string | null;
  onSelectCombo: (id: string) => void;
  onBackToList: () => void;
  onChangeDeck: () => void;
  onCardClick: (cardId: number, name: string) => void;
  onAddCustomCombo: (title: string, stepsText: string, endboardText: string) => void;
}

export function ComboPlayer({
  deckName,
  combos,
  selectedComboId,
  onSelectCombo,
  onBackToList,
  onChangeDeck,
  onCardClick,
  onAddCustomCombo,
}: ComboPlayerProps) {
  const sortedCombos = useMemo(
    () => [...combos].sort((a, b) => TAG_ORDER[a.tag] - TAG_ORDER[b.tag]),
    [combos]
  );

  const activeCombo = selectedComboId
    ? sortedCombos.find((c) => c.id === selectedComboId) ?? null
    : null;

  const [stepIndex, setStepIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [interactiveMode, setInteractiveMode] = useState(true);
  const [showTips, setShowTips] = useState(false);
  const [showStepList, setShowStepList] = useState(false);
  const [dockEl, setDockEl] = useState<HTMLElement | null>(null);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customSteps, setCustomSteps] = useState('');
  const [customEndboard, setCustomEndboard] = useState('');

  useEffect(() => {
    setDockEl(document.getElementById('bottom-dock-slot'));
  }, []);

  useEffect(() => {
    setStepIndex(0);
    setAutoPlay(false);
    setShowTips(false);
    setShowStepList(false);
  }, [activeCombo?.id]);

  useEffect(() => {
    if (!autoPlay || !activeCombo) return;
    if (stepIndex >= activeCombo.steps.length - 1) {
      setAutoPlay(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, activeCombo.steps.length - 1));
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [autoPlay, stepIndex, activeCombo]);

  useEffect(() => {
    if (!activeCombo || stepIndex <= 0) return;
    const clamped = Math.min(stepIndex, activeCombo.steps.length - 1);
    const s = activeCombo.steps[clamped];
    if (s) {
      playStepSfx(s.actionType ?? detectActionType(s.title, s.action), sfxEnabled);
    }
  }, [activeCombo, stepIndex, sfxEnabled]);

  const handleSaveCustom = () => {
    if (!customTitle.trim() || !customSteps.trim()) return;
    onAddCustomCombo(customTitle.trim(), customSteps.trim(), customEndboard.trim());
    setCustomTitle('');
    setCustomSteps('');
    setCustomEndboard('');
    setShowCustomForm(false);
  };

  // === Screen 2: Combo Selection List for Selected Deck (1-Card -> Max Combo) ===
  if (!activeCombo) {
    return (
      <div className="space-y-3 pb-6">
        {/* Top Deck Context Bar */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-3">
          <button
            type="button"
            onClick={onChangeDeck}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-amber-400 active:scale-95 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ganti Deck
          </button>
          <div className="min-w-0 text-right">
            <h2 className="truncate text-xs font-extrabold text-white">{deckName ?? 'Deck Aktif'}</h2>
            <p className="text-[10px] font-medium text-amber-300">
              {sortedCombos.length} Combo: 1-Card → Max Combo
            </p>
          </div>
        </div>

        {sortedCombos.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-center">
            <p className="text-sm font-semibold text-slate-200">Belum ada tutorial combo bawaan untuk deck ini.</p>
            <p className="text-xs text-slate-400">
              Kamu tetap bisa mencatat panduan combo sendiri agar tersimpan permanen di perangkat.
            </p>
            <button
              type="button"
              onClick={() => setShowCustomForm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950"
            >
              <Plus className="h-4 w-4" />
              Buat Custom Combo
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedCombos.map((c) => {
              const previewEndboard = c.endboard.slice(0, 2);
              const extraCount = Math.max(0, c.endboard.length - 2);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCombo(c.id)}
                  className="group w-full rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 text-left transition hover:border-amber-400/70 hover:bg-slate-900 active:scale-[0.99]"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-black ${getComboTagStyle(c.tag)}`}
                      >
                        {c.tag}
                      </span>
                      {c.isDynamic && (
                        <span className="rounded-md border border-cyan-500/35 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-bold text-cyan-300">
                          Auto-Deck
                        </span>
                      )}
                      <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-300">
                        {c.difficulty}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        • {c.steps.length} Step
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-300 group-hover:translate-x-0.5 transition">
                      Pelajari
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  <h3 className="text-[13px] font-extrabold leading-snug text-white">{c.title}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-300">{c.summary}</p>

                  {previewEndboard.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1">
                      {previewEndboard.map((item, idx) => (
                        <span
                          key={idx}
                          className="max-w-full truncate rounded-md border border-emerald-500/25 bg-emerald-950/35 px-1.5 py-0.5 text-[9.5px] font-medium text-emerald-300"
                        >
                          {item}
                        </span>
                      ))}
                      {extraCount > 0 && (
                        <span className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-300">
                          +{extraCount} lagi
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Custom Combo Creator */}
        {!showCustomForm ? (
          <button
            type="button"
            onClick={() => setShowCustomForm(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 py-2.5 text-xs font-semibold text-slate-300 hover:border-amber-400 hover:text-amber-300 transition"
          >
            <Plus className="h-4 w-4" />
            Buat Custom Combo Sendiri
          </button>
        ) : (
          <div className="space-y-2 rounded-2xl border border-slate-700 bg-slate-900 p-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Tambah Catatan Combo Sendiri
            </div>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Judul combo (mis. 1-Card Starter)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <textarea
              rows={3}
              value={customSteps}
              onChange={(e) => setCustomSteps(e.target.value)}
              placeholder={'Tulis 1 baris = 1 langkah combo\nNormal Summon ...\nLink Summon ...'}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2 text-xs text-white"
            />
            <input
              type="text"
              value={customEndboard}
              onChange={(e) => setCustomEndboard(e.target.value)}
              placeholder="Endboard (pisahkan dengan koma)"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSaveCustom}
                className="flex-1 rounded-xl bg-amber-500 py-1.5 text-xs font-bold text-slate-950"
              >
                Simpan
              </button>
              <button
                type="button"
                onClick={() => setShowCustomForm(false)}
                className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs text-slate-300"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // === Screen 3: Step-by-Step Interactive Combo Player ===
  const { step, board, clampedIndex, totalSteps } = computeBoardAtStep(activeCombo, stepIndex);
  const resolvedAction = step.actionType ?? detectActionType(step.title, step.action);
  const actionBadge = getActionBadge(resolvedAction, step.chainLink);
  const phase = step.phase ?? 'M1';
  const turn = step.turn ?? 'player';
  const canInteractiveAdvance = interactiveMode && clampedIndex < totalSteps - 1;

  return (
    <div className="space-y-2 pb-16">
      {/* Back to Combo List Header */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-2.5 py-1.5">
        <button
          type="button"
          onClick={() => {
            setAutoPlay(false);
            onBackToList();
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-bold text-amber-300 hover:border-amber-400 active:scale-95 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Daftar Combo
        </button>
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-black ${getComboTagStyle(
              activeCombo.tag
            )}`}
          >
            {activeCombo.tag}
          </span>
          {activeCombo.isDynamic && (
            <span className="shrink-0 rounded border border-cyan-500/35 bg-cyan-500/15 px-1 py-0.5 text-[8.5px] font-bold text-cyan-300">
              Auto-Deck
            </span>
          )}
          <span className="truncate text-[11px] font-bold text-white">{activeCombo.title}</span>
        </div>
      </div>

      {/* Portrait Master Duel Arena */}
      <DuelBoard
        board={board}
        stepKey={`${activeCombo.id}-${clampedIndex}`}
        actionType={resolvedAction}
        phase={phase}
        turn={turn}
        chainLink={step.chainLink}
        promptLabel={step.promptLabel}
        playerLp={step.playerLp}
        oppLp={step.oppLp}
        bannerText={clampedIndex > 0 ? step.title : undefined}
        actorCardId={step.actorCardId}
        interactiveNext={canInteractiveAdvance}
        onInteractiveAdvance={() => {
          setAutoPlay(false);
          setStepIndex((s) => Math.min(totalSteps - 1, s + 1));
        }}
        onCardClick={onCardClick}
      />

      {/* Step Instruction Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-2.5 shadow">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            <span className="shrink-0 rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              {clampedIndex + 1}/{totalSteps}
            </span>
            <span
              className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-black tracking-wide ${actionBadge.cls}`}
            >
              {actionBadge.label}
            </span>
            <span
              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold ${
                turn === 'opponent'
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-cyan-500/15 text-cyan-300'
              }`}
            >
              {turn === 'opponent' ? `OPP ${phase}` : phase}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setInteractiveMode((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold transition ${
                interactiveMode
                  ? 'border-cyan-500/50 bg-cyan-950/40 text-cyan-300'
                  : 'border-slate-700 bg-slate-950 text-slate-400'
              }`}
              title="Ubah aksi tap pada kartu yang bersinar"
            >
              <Hand className="h-2.5 w-2.5" />
              {interactiveMode ? 'Tap: Lanjut' : 'Tap: Detail'}
            </button>
            <button
              type="button"
              onClick={() => setShowStepList((v) => !v)}
              className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                showStepList
                  ? 'border-amber-400/60 bg-amber-950/40 text-amber-300'
                  : 'border-slate-700 bg-slate-950 text-slate-300'
              }`}
            >
              <ListOrdered className="h-3 w-3" />
              Langkah
            </button>
            <button
              type="button"
              onClick={() => setShowTips((v) => !v)}
              className="inline-flex items-center gap-0.5 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-300"
            >
              <Trophy className="h-3 w-3" />
              Info
              {showTips ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>
        </div>

        <h3 className="mb-1 text-xs font-extrabold text-white">{step.title}</h3>

        {/* Thin Progress Bar */}
        <div className="mb-2 h-1 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-sky-400 transition-all duration-300"
            style={{ width: `${((clampedIndex + 1) / totalSteps) * 100}%` }}
          />
        </div>

        <p className="text-[11.5px] font-semibold leading-snug text-sky-300">{step.action}</p>
        <p className="mt-1 text-[11px] leading-snug text-slate-300">{step.detail}</p>

        {step.chokepoint && (
          <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-amber-500/30 bg-amber-950/30 px-2 py-1.5 text-[10.5px] leading-snug text-amber-200">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{step.chokepoint}</span>
          </div>
        )}
      </div>

      {/* Collapsible Step-by-Step Timeline */}
      {showStepList && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
            <ListOrdered className="h-3.5 w-3.5" />
            Daftar Langkah ({totalSteps} Step)
          </div>
          <div className="space-y-1 max-h-48 overflow-y-auto pr-0.5">
            {activeCombo.steps.map((s, idx) => {
              const isCurrent = idx === clampedIndex;
              const badge = getActionBadge(s.actionType ?? detectActionType(s.title, s.action), s.chainLink);
              return (
                <button
                  key={`${activeCombo.id}-step-${idx}`}
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    setStepIndex(idx);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition ${
                    isCurrent
                      ? 'border-amber-400/70 bg-amber-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="w-4 shrink-0 text-[10px] font-bold text-amber-300">{idx + 1}.</span>
                  <span className={`shrink-0 rounded border px-1 py-[1px] text-[8px] font-bold ${badge.cls}`}>
                    {badge.label}
                  </span>
                  <span className="truncate text-[10.5px] font-medium">{s.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Endboard & Tips */}
      {showTips && (
        <div className="grid gap-2">
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
              <Trophy className="h-3.5 w-3.5" />
              Target Endboard
            </div>
            <ul className="space-y-0.5 text-[11px] text-slate-300">
              {activeCombo.endboard.map((item, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {activeCombo.tips.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-sky-300">
                <Lightbulb className="h-3.5 w-3.5" />
                Tips & Handtrap
              </div>
              <ul className="space-y-0.5 text-[11px] text-slate-300">
                {activeCombo.tips.map((tip, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Always-Visible Control Bar docked directly above BottomNav via Portal */}
      {dockEl &&
        createPortal(
          <div className="border-t border-slate-800/90 bg-[#0b1120]/98">
            <div className="mx-auto flex max-w-md items-center gap-1.5 px-3 py-2">
              <button
                type="button"
                onClick={() => {
                  setAutoPlay(false);
                  setStepIndex(0);
                }}
                className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white active:scale-95 transition"
                aria-label="Reset combo"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={clampedIndex === 0}
                onClick={() => {
                  setAutoPlay(false);
                  setStepIndex((s) => Math.max(0, s - 1));
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-white disabled:opacity-35 active:scale-95 transition"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <button
                type="button"
                onClick={() => setSfxEnabled((v) => !v)}
                className={`rounded-xl border p-2 active:scale-95 transition ${
                  sfxEnabled
                    ? 'border-sky-500/50 bg-sky-950/40 text-sky-300'
                    : 'border-slate-700 bg-slate-900 text-slate-500'
                }`}
                aria-label="Toggle sound effects"
                title={sfxEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
              >
                {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setAutoPlay((p) => !p)}
                className={`rounded-xl border px-3 py-2 text-xs font-bold active:scale-95 transition ${
                  autoPlay
                    ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
                aria-label="Auto play"
              >
                {autoPlay ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                type="button"
                disabled={clampedIndex >= totalSteps - 1}
                onClick={() => {
                  setAutoPlay(false);
                  setStepIndex((s) => Math.min(totalSteps - 1, s + 1));
                }}
                className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-500 py-2 text-xs font-bold text-slate-950 disabled:opacity-35 active:scale-95 transition"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>,
          dockEl
        )}
    </div>
  );
}
