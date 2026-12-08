export type BanStatus = 'Unlimited' | 'Limited 2' | 'Limited 1' | 'Forbidden';
export type CardRarity = 'UR' | 'SR' | 'R' | 'N';

export interface CardInfo {
  id: number;
  name: string;
  type: string;
  desc: string;
  atk?: number;
  def?: number;
  level?: number;
  linkval?: number;
  race?: string;
  attribute?: string;
  archetype?: string;
  rarity?: CardRarity;
  banStatus?: BanStatus;
  popRank?: number;
  obtain?: string[];
  deckTypes?: string[];
  mdmId?: string;
  source?: 'mdm' | 'ygoprodeck';
  imageUrl: string;
  imageUrlSmall: string;
}

export interface DeckCardEntry {
  id: number;
  qty: number;
}

export interface Deck {
  id: string;
  name: string;
  archetypeHint?: string;
  source: 'preset' | 'ydk' | 'ydke' | 'mdm';
  createdAt: number;
  main: DeckCardEntry[];
  extra: DeckCardEntry[];
  side: DeckCardEntry[];
}
