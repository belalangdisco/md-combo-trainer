import type { Deck } from '../types/card';
import type { ComboGuide } from '../types/combo';

const LEGACY_DECKS_KEYS = ['mdct_decks_v4', 'mdct_decks_v3'];
const DECKS_KEY = 'mdct_decks_v5';
const CUSTOM_COMBOS_KEY = 'mdct_custom_combos_v1';

export function loadSavedDecks(presets: Deck[]): Deck[] {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) {
      let merged = presets;
      const legacyRaw = LEGACY_DECKS_KEYS.map((key) => localStorage.getItem(key)).find(Boolean);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw) as Deck[];
        if (Array.isArray(legacyParsed)) {
          const presetIds = new Set(presets.map((p) => p.id));
          const userCustomDecks = legacyParsed.filter((d) => !presetIds.has(d.id));
          if (userCustomDecks.length > 0) {
            merged = [...userCustomDecks, ...presets];
          }
        }
      }
      localStorage.setItem(DECKS_KEY, JSON.stringify(merged));
      return merged;
    }
    const parsed = JSON.parse(raw) as Deck[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : presets;
  } catch {
    return presets;
  }
}

export function saveDecks(decks: Deck[]): void {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch {
    // ignore
  }
}

export function loadCustomCombos(): ComboGuide[] {
  try {
    const raw = localStorage.getItem(CUSTOM_COMBOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ComboGuide[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomCombos(combos: ComboGuide[]): void {
  try {
    localStorage.setItem(CUSTOM_COMBOS_KEY, JSON.stringify(combos));
  } catch {
    // ignore
  }
}
