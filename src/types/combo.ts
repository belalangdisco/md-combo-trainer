export type ZoneName = 'hand' | 'emz' | 'mmz' | 'st' | 'gy' | 'banish' | 'deck' | 'extra';

export type StepPhase = 'DP' | 'SP' | 'M1' | 'BP' | 'M2' | 'EP';

export type StepActionType =
  | 'setup'
  | 'normal'
  | 'special'
  | 'set'
  | 'flip'
  | 'activate'
  | 'chain'
  | 'xyz'
  | 'link'
  | 'synchro'
  | 'search'
  | 'end';

export interface BoardCard {
  uid: string;
  cardId: number;
  name: string;
  position?: 'atk' | 'def' | 'set';
  materials?: number;
  highlight?: boolean;
}

export interface BoardState {
  hand: BoardCard[];
  emz: (BoardCard | null)[];
  mmz: (BoardCard | null)[];
  st: (BoardCard | null)[];
  gy: BoardCard[];
  banish: BoardCard[];
}

export interface ComboStep {
  title: string;
  action: string;
  detail: string;
  actorCardId?: number;
  chokepoint?: string;
  phase?: StepPhase;
  turn?: 'player' | 'opponent';
  actionType?: StepActionType;
  chainLink?: number;
  promptLabel?: string;
  playerLp?: number;
  oppLp?: number;
  board: {
    hand: { id: number; name: string; highlight?: boolean }[];
    emz: ({ id: number; name: string; pos?: 'atk' | 'def'; mat?: number; highlight?: boolean } | null)[];
    mmz: ({ id: number; name: string; pos?: 'atk' | 'def' | 'set'; mat?: number; highlight?: boolean } | null)[];
    st: ({ id: number; name: string; pos?: 'atk' | 'set'; highlight?: boolean } | null)[];
    gy: { id: number; name: string; highlight?: boolean }[];
    banish: { id: number; name: string; highlight?: boolean }[];
  };
}

export interface ComboGuide {
  id: string;
  archetype: string;
  title: string;
  tag: '1-Card' | '1.5-Card' | '2-Card' | '3-Card' | 'Anti-Handtrap' | 'Max Combo' | 'Custom';
  difficulty: 'Mudah' | 'Menengah' | 'Lanjutan';
  summary: string;
  endboard: string[];
  /** Each group is an OR-list of card IDs that satisfy one starter slot */
  starterGroups: number[][];
  tips: string[];
  steps: ComboStep[];
  isCustom?: boolean;
  isDynamic?: boolean;
}
