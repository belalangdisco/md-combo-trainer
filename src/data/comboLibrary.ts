import type { ComboGuide } from '../types/combo';
import { LIVE_TWIN_FIENDSMITH_SPRIGHT_COMBOS } from './combos/liveTwinFiendsmithSpright';
import { BRANDED_CHAOS_RITUAL_COMBOS } from './combos/brandedChaosRitual';
import { TRI_LYRILUSC_COMBOS } from './combos/triLyrilusc';
import { SWORDSOUL_COMBOS } from './combos/swordsoul';
import { FLOOWANDEREEZE_COMBOS } from './combos/floowandereeze';
import { GLADIATOR_TRI_COMBOS } from './combos/gladiatorTri';
import { CROOKED_COOK_COMBOS } from './combos/crookedCook';
import { BURN_STALL_COMBOS } from './combos/burnStall';
import { CHAIN_ENERGY_COMBOS } from './combos/chainEnergy';

export const COMBO_LIBRARY: ComboGuide[] = [
  ...LIVE_TWIN_FIENDSMITH_SPRIGHT_COMBOS,
  ...BRANDED_CHAOS_RITUAL_COMBOS,
  ...TRI_LYRILUSC_COMBOS,
  ...SWORDSOUL_COMBOS,
  ...FLOOWANDEREEZE_COMBOS,
  ...GLADIATOR_TRI_COMBOS,
  ...CROOKED_COOK_COMBOS,
  ...BURN_STALL_COMBOS,
  ...CHAIN_ENERGY_COMBOS,
];
