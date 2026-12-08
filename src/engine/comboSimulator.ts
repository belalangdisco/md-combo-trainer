import type { BoardState, ComboGuide, ComboStep } from '../types/combo';

export function computeBoardAtStep(combo: ComboGuide, stepIndex: number): {
  step: ComboStep;
  board: BoardState;
  clampedIndex: number;
  totalSteps: number;
} {
  const totalSteps = combo.steps.length;
  const clampedIndex = Math.max(0, Math.min(stepIndex, Math.max(0, totalSteps - 1)));
  const step = combo.steps[clampedIndex];

  const padSlots = <T,>(arr: (T | null)[], size: number): (T | null)[] => {
    const out: (T | null)[] = [];
    for (let i = 0; i < size; i++) out.push(arr[i] ?? null);
    return out;
  };

  const board: BoardState = {
    hand: step.board.hand.map((c, i) => ({
      uid: `hand-${i}-${c.id}`,
      cardId: c.id,
      name: c.name,
      highlight: c.highlight,
    })),
    emz: padSlots(step.board.emz, 2).map((c, i) =>
      c
        ? {
            uid: `emz-${i}-${c.id}`,
            cardId: c.id,
            name: c.name,
            position: c.pos ?? 'atk',
            materials: c.mat,
            highlight: c.highlight,
          }
        : null
    ),
    mmz: padSlots(step.board.mmz, 5).map((c, i) =>
      c
        ? {
            uid: `mmz-${i}-${c.id}`,
            cardId: c.id,
            name: c.name,
            position: c.pos ?? 'atk',
            materials: c.mat,
            highlight: c.highlight,
          }
        : null
    ),
    st: padSlots(step.board.st, 5).map((c, i) =>
      c
        ? {
            uid: `st-${i}-${c.id}`,
            cardId: c.id,
            name: c.name,
            position: c.pos ?? 'atk',
            highlight: c.highlight,
          }
        : null
    ),
    gy: step.board.gy.map((c, i) => ({
      uid: `gy-${i}-${c.id}`,
      cardId: c.id,
      name: c.name,
      highlight: c.highlight,
    })),
    banish: step.board.banish.map((c, i) => ({
      uid: `banish-${i}-${c.id}`,
      cardId: c.id,
      name: c.name,
      highlight: c.highlight,
    })),
  };

  return { step, board, clampedIndex, totalSteps };
}
