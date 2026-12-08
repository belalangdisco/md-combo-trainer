import { Layers, Trophy, Sparkles, Dices, LayoutGrid } from 'lucide-react';

export type AppTab = 'decks' | 'topdecks' | 'combo' | 'testhand' | 'cards';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
}

const ITEMS: Array<{ id: AppTab; label: string; icon: typeof Layers }> = [
  { id: 'decks', label: 'Decks', icon: Layers },
  { id: 'topdecks', label: 'Top Decks', icon: Trophy },
  { id: 'combo', label: 'Combo', icon: Sparkles },
  { id: 'testhand', label: 'Test Hand', icon: Dices },
  { id: 'cards', label: 'Cards', icon: LayoutGrid },
];

export function BottomNav({ activeTab, onChange }: BottomNavProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#0b1120]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      {/* Portal slot for contextual action bars (e.g. Combo Prev/Next) — guaranteed never to overlap */}
      <div id="bottom-dock-slot" />
      <nav className="border-t border-slate-800">
        <div className="mx-auto flex max-w-md items-center justify-around px-1.5 py-1.5">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors ${
                  active
                    ? 'text-amber-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                <span className="text-[10px] font-medium">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
