import type { DeckCardEntry } from '../types/card';

export interface ParsedDeckResult {
  main: DeckCardEntry[];
  extra: DeckCardEntry[];
  side: DeckCardEntry[];
}

function groupIds(ids: number[]): DeckCardEntry[] {
  const map = new Map<number, number>();
  for (const id of ids) {
    if (!Number.isInteger(id) || id <= 0) continue;
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([id, qty]) => ({ id, qty }));
}

function decodeBase64ToUint32Array(b64: string): number[] {
  const clean = b64.trim();
  if (!clean) return [];
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const ids: number[] = [];
  for (let offset = 0; offset + 4 <= bytes.byteLength; offset += 4) {
    ids.push(view.getUint32(offset, true));
  }
  return ids;
}

export function parseYdke(input: string): ParsedDeckResult {
  const trimmed = input.trim();
  if (!trimmed.startsWith('ydke://')) {
    throw new Error('Format YDKE harus diawali dengan ydke://');
  }
  const body = trimmed.slice('ydke://'.length);
  const parts = body.split('!');
  if (parts.length < 3) {
    throw new Error('Format YDKE tidak lengkap (butuh bagian main!extra!side!)');
  }
  return {
    main: groupIds(decodeBase64ToUint32Array(parts[0])),
    extra: groupIds(decodeBase64ToUint32Array(parts[1])),
    side: groupIds(decodeBase64ToUint32Array(parts[2])),
  };
}

export function parseYdk(input: string): ParsedDeckResult {
  const trimmed = input.trim();
  if (trimmed.startsWith('ydke://')) {
    return parseYdke(trimmed);
  }
  const mainIds: number[] = [];
  const extraIds: number[] = [];
  const sideIds: number[] = [];

  let section: 'main' | 'extra' | 'side' = 'main';
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#main')) {
      section = 'main';
      continue;
    }
    if (line.startsWith('#extra')) {
      section = 'extra';
      continue;
    }
    if (line.startsWith('!side')) {
      section = 'side';
      continue;
    }
    if (line.startsWith('#')) continue;
    const id = Number.parseInt(line, 10);
    if (!Number.isNaN(id) && id > 0) {
      if (section === 'main') mainIds.push(id);
      else if (section === 'extra') extraIds.push(id);
      else sideIds.push(id);
    }
  }

  if (mainIds.length === 0 && extraIds.length === 0) {
    throw new Error('Tidak ditemukan ID kartu valid di teks/file .ydk');
  }

  return {
    main: groupIds(mainIds),
    extra: groupIds(extraIds),
    side: groupIds(sideIds),
  };
}

export function exportToYdk(deck: ParsedDeckResult, title = 'MD Combo Trainer'): string {
  const lines: string[] = [`#created by ${title}`, '#main'];
  for (const c of deck.main) {
    for (let i = 0; i < c.qty; i++) lines.push(String(c.id));
  }
  lines.push('#extra');
  for (const c of deck.extra) {
    for (let i = 0; i < c.qty; i++) lines.push(String(c.id));
  }
  lines.push('!side');
  for (const c of deck.side) {
    for (let i = 0; i < c.qty; i++) lines.push(String(c.id));
  }
  return lines.join('\n') + '\n';
}

export function countCards(entries: DeckCardEntry[]): number {
  return entries.reduce((sum, e) => sum + e.qty, 0);
}
