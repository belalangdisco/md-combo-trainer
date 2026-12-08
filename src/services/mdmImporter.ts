import { Capacitor } from '@capacitor/core';
import type { DeckCardEntry } from '../types/card';

export interface MdmImportedDeck {
  name: string;
  deckType?: string;
  main: DeckCardEntry[];
  extra: DeckCardEntry[];
  side: DeckCardEntry[];
}

export function getMdmBaseUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return 'https://www.masterduelmeta.com';
  }
  return import.meta.env.DEV ? '/mdm-api' : 'https://www.masterduelmeta.com';
}

export function extractUserIdFromInput(input: string): string {
  const trimmed = input.trim();
  const urlMatch = trimmed.match(/\/user\/([a-f0-9]{24})/i);
  if (urlMatch) return urlMatch[1];
  if (/^[a-f0-9]{24}$/i.test(trimmed)) return trimmed;
  throw new Error('Masukkan User ID (24 karakter hex) atau URL profil Master Duel Meta yang valid.');
}

interface RawMdmCardEntry {
  amount?: number;
  card?: {
    konamiID?: string | number;
    name?: string;
  };
}

interface RawMdmTopDeck {
  _id?: string;
  deckType?: { name?: string };
  notes?: string;
  main?: RawMdmCardEntry[];
  extra?: RawMdmCardEntry[];
  side?: RawMdmCardEntry[];
}

function mapMdmSection(entries?: RawMdmCardEntry[]): DeckCardEntry[] {
  if (!Array.isArray(entries)) return [];
  const out: DeckCardEntry[] = [];
  for (const e of entries) {
    const rawId = e.card?.konamiID;
    const id = typeof rawId === 'string' ? Number.parseInt(rawId, 10) : Number(rawId);
    const qty = Number(e.amount ?? 1);
    if (Number.isInteger(id) && id > 0 && qty > 0) {
      out.push({ id, qty });
    }
  }
  return out;
}

export async function fetchMdmPublishedDecks(userInput: string): Promise<MdmImportedDeck[]> {
  const userId = extractUserIdFromInput(userInput);
  const base = getMdmBaseUrl();
  const url = `${base}/api/v1/top-decks?author=${encodeURIComponent(userId)}&limit=20`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Master Duel Meta mengembalikan HTTP ${res.status}`);
  }
  const data = (await res.json()) as RawMdmTopDeck[];
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error(
      'Tidak ditemukan deck publik (Top Decks) di profil ini. Untuk Saved Decks privat, gunakan Share → Copy YDK/E di Master Duel Meta lalu paste di tab YDK/YDKE.'
    );
  }

  return data.map((d, idx) => ({
    name: d.deckType?.name ? `${d.deckType.name} (MDM #${idx + 1})` : `MDM Deck #${idx + 1}`,
    deckType: d.deckType?.name,
    main: mapMdmSection(d.main),
    extra: mapMdmSection(d.extra),
    side: mapMdmSection(d.side),
  }));
}
