import { useState, type ChangeEvent } from 'react';
import { X, Upload, ClipboardPaste, Globe, AlertCircle, CheckCircle2 } from 'lucide-react';
import { parseYdk } from '../services/ydkParser';
import { fetchMdmPublishedDecks } from '../services/mdmImporter';
import type { Deck } from '../types/card';

interface DeckImportModalProps {
  open: boolean;
  onClose: () => void;
  onImportDecks: (decks: Deck[]) => void;
}

type ImportMode = 'file' | 'paste' | 'mdm';

export function DeckImportModal({ open, onClose, onImportDecks }: DeckImportModalProps) {
  const [mode, setMode] = useState<ImportMode>('paste');
  const [deckName, setDeckName] = useState('');
  const [ydkText, setYdkText] = useState('');
  const [mdmInput, setMdmInput] = useState('62160ccf981426dbc66791a6');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const parsed = parseYdk(content);
      const name = deckName.trim() || file.name.replace(/\.ydk$/i, '');
      onImportDecks([
        {
          id: `deck-${Date.now()}`,
          name,
          source: 'ydk',
          createdAt: Date.now(),
          ...parsed,
        },
      ]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file .ydk');
    }
  };

  const handlePasteImport = () => {
    setError(null);
    try {
      const parsed = parseYdk(ydkText);
      const isYdke = ydkText.trim().startsWith('ydke://');
      onImportDecks([
        {
          id: `deck-${Date.now()}`,
          name: deckName.trim() || 'Imported Deck',
          source: isYdke ? 'ydke' : 'ydk',
          createdAt: Date.now(),
          ...parsed,
        },
      ]);
      setYdkText('');
      setDeckName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Format YDK/YDKE tidak valid');
    }
  };

  const handleMdmImport = async () => {
    setError(null);
    setLoading(true);
    try {
      const imported = await fetchMdmPublishedDecks(mdmInput);
      const now = Date.now();
      onImportDecks(
        imported.map((d, i) => ({
          id: `mdm-${now}-${i}`,
          name: d.name,
          archetypeHint: d.deckType,
          source: 'mdm',
          createdAt: now + i,
          main: d.main,
          extra: d.extra,
          side: d.side,
        }))
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal import dari Master Duel Meta');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl border-t border-slate-700 bg-slate-900 p-4 pb-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Import Deck</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-slate-800 p-1.5 text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-950 p-1">
          {(
            [
              { id: 'paste', label: 'YDK / YDKE', icon: ClipboardPaste },
              { id: 'file', label: 'File .ydk', icon: Upload },
              { id: 'mdm', label: 'MDM Profile', icon: Globe },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                  mode === m.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.label}
              </button>
            );
          })}
        </div>

        {mode !== 'mdm' && (
          <div className="mb-3">
            <label className="mb-1 block text-xs font-medium text-slate-400">Nama Deck (opsional)</label>
            <input
              type="text"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              placeholder="Mis. Tri-Brigade Lyrilusc Ranked"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
        )}

        {mode === 'paste' && (
          <div className="space-y-3">
            <textarea
              rows={6}
              value={ydkText}
              onChange={(e) => setYdkText(e.target.value)}
              placeholder={'Paste isi file .ydk (#main ... #extra ...) atau link ydke://... dari Master Duel Meta (Share → Copy YDK/E)'}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-amber-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handlePasteImport}
              disabled={!ydkText.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
            >
              <CheckCircle2 className="h-4 w-4" />
              Import Deck
            </button>
          </div>
        )}

        {mode === 'file' && (
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-8 text-center hover:border-amber-500/70">
            <Upload className="h-8 w-8 text-amber-400" />
            <span className="text-sm font-semibold text-slate-200">Pilih File .ydk dari Perangkat</span>
            <span className="text-xs text-slate-400">Mendukung format standar #main / #extra / !side</span>
            <input type="file" accept=".ydk,.txt" onChange={handleFileChange} className="hidden" />
          </label>
        )}

        {mode === 'mdm' && (
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                User ID atau URL Profil Master Duel Meta
              </label>
              <input
                type="text"
                value={mdmInput}
                onChange={(e) => setMdmInput(e.target.value)}
                placeholder="https://www.masterduelmeta.com/user/..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Mengambil deck publik (*Published Top Decks*) dari profil Master Duel Meta. Untuk *Saved Decks* privat,
              gunakan <b className="text-slate-200">Share → Copy YDK/E</b> di web lalu paste di tab <b className="text-amber-300">YDK / YDKE</b>.
            </p>
            <button
              type="button"
              onClick={handleMdmImport}
              disabled={loading || !mdmInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
            >
              <Globe className="h-4 w-4" />
              {loading ? 'Mengambil dari Master Duel Meta...' : 'Ambil Deck Publik'}
            </button>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
