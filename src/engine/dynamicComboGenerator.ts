import type { CardInfo, Deck } from '../types/card';
import type { ComboGuide, ComboStep, StepActionType } from '../types/combo';
import { getCombosForDeck } from './archetypeDetector';

interface ClassifiedCard {
  id: number;
  name: string;
  info?: CardInfo;
}

const KNOWN_HANDTRAP_IDS = new Set([
  14558127, // Ash Blossom
  23434538, // Maxx "C"
  10045474, // Infinite Impermanence
  27204311, // Nibiru
  97268402, // Effect Veiler
  24508238, // D.D. Crow
  59438930, // Ghost Ogre
  94145021, // Dimension Shifter
  65681983, // Crossout Designator
  24224830, // Called by the Grave
]);

function getCardName(id: number, cardMap: Map<number, CardInfo>): string {
  return cardMap.get(id)?.name ?? `Kartu #${id}`;
}

function getExtraActionType(info?: CardInfo): {
  actionType: StepActionType;
  label: string;
} {
  const t = (info?.type ?? '').toLowerCase();
  if (t.includes('xyz')) return { actionType: 'xyz', label: 'Xyz Summon' };
  if (t.includes('link')) return { actionType: 'link', label: 'Link Summon' };
  if (t.includes('synchro')) return { actionType: 'synchro', label: 'Synchro Summon' };
  return { actionType: 'special', label: 'Fusion / ED Summon' };
}

function buildOpeningHand(
  deck: Deck,
  preferredIds: number[],
  cardMap: Map<number, CardInfo>
): Array<{ id: number; name: string; highlight?: boolean }> {
  const pool: number[] = [];
  for (const entry of deck.main) {
    for (let i = 0; i < Math.max(1, entry.qty); i++) {
      pool.push(entry.id);
    }
  }

  if (pool.length === 0) return [];

  const chosen: Array<{ id: number; name: string; highlight?: boolean }> = [];
  const usedCounts = new Map<number, number>();

  const maxAllowed = (id: number) => deck.main.find((e) => e.id === id)?.qty ?? 1;

  for (const id of preferredIds) {
    if (chosen.length >= 5) break;
    const count = usedCounts.get(id) ?? 0;
    if (count < maxAllowed(id) && pool.includes(id)) {
      chosen.push({ id, name: getCardName(id, cardMap), highlight: true });
      usedCounts.set(id, count + 1);
    }
  }

  for (const id of pool) {
    if (chosen.length >= 5) break;
    const count = usedCounts.get(id) ?? 0;
    if (count < maxAllowed(id)) {
      chosen.push({ id, name: getCardName(id, cardMap) });
      usedCounts.set(id, count + 1);
    }
  }

  // Fallback if deck has fewer than 5 total cards
  let idx = 0;
  while (chosen.length < 5) {
    const id = pool[idx % pool.length];
    chosen.push({ id, name: getCardName(id, cardMap) });
    idx += 1;
  }

  return chosen;
}

function removeCardsOnce(
  hand: Array<{ id: number; name: string; highlight?: boolean }>,
  idsToRemove: number[]
): Array<{ id: number; name: string }> {
  const remaining = hand.map((c) => ({ id: c.id, name: c.name }));
  for (const targetId of idsToRemove) {
    const idx = remaining.findIndex((c) => c.id === targetId);
    if (idx !== -1) remaining.splice(idx, 1);
  }
  return remaining;
}

function classifyDeck(deck: Deck, cardMap: Map<number, CardInfo>) {
  const mainUnique = Array.from(new Set(deck.main.map((c) => c.id))).map((id) => ({
    id,
    name: getCardName(id, cardMap),
    info: cardMap.get(id),
  }));

  const extraUnique = Array.from(new Set(deck.extra.map((c) => c.id)))
    .map((id) => ({
      id,
      name: getCardName(id, cardMap),
      info: cardMap.get(id),
    }))
    .sort((a, b) => (b.info?.atk ?? 0) - (a.info?.atk ?? 0));

  const handtraps: ClassifiedCard[] = [];
  const starterSpells: ClassifiedCard[] = [];
  const starterMonsters: ClassifiedCard[] = [];
  const extenders: ClassifiedCard[] = [];
  const traps: ClassifiedCard[] = [];
  const otherMonsters: ClassifiedCard[] = [];

  for (const card of mainUnique) {
    const t = (card.info?.type ?? '').toLowerCase();
    const d = (card.info?.desc ?? '').toLowerCase();
    const isTrap = t.includes('trap');
    const isSpell = t.includes('spell');

    if (KNOWN_HANDTRAP_IDS.has(card.id) || (d.includes('discard this card') && d.includes('quick effect'))) {
      handtraps.push(card);
      continue;
    }

    if (isTrap) {
      traps.push(card);
      continue;
    }

    if (isSpell) {
      if (
        d.includes('add 1') ||
        d.includes('special summon') ||
        d.includes('send 1') ||
        d.includes('draw')
      ) {
        starterSpells.push(card);
      } else {
        extenders.push(card);
      }
      continue;
    }

    // Monster card (or unloaded metadata fallback)
    const lv = card.info?.level ?? 4;
    const isTuner = t.includes('tuner');
    const isSearcherOrStarter =
      d.includes('normal or special summoned') ||
      d.includes('if this card is normal summoned') ||
      d.includes('add 1');
    const isSelfSS = d.includes('special summon this card');

    if (isSearcherOrStarter && lv <= 4) {
      starterMonsters.push(card);
    } else if (isSelfSS || isTuner) {
      extenders.push(card);
    } else if (lv <= 4 || !card.info) {
      otherMonsters.push(card);
    } else {
      extenders.push(card);
    }
  }

  const primaryStarter =
    starterMonsters[0] ?? starterSpells[0] ?? otherMonsters[0] ?? mainUnique[0];
  const secondaryStarter =
    starterSpells[0] && starterSpells[0].id !== primaryStarter?.id
      ? starterSpells[0]
      : starterMonsters[1] ?? otherMonsters[1] ?? extenders[0] ?? primaryStarter;
  const primaryExtender =
    extenders.find((c) => c.id !== primaryStarter?.id) ??
    starterMonsters.find((c) => c.id !== primaryStarter?.id) ??
    otherMonsters.find((c) => c.id !== primaryStarter?.id) ??
    secondaryStarter;
  const primaryTrap = traps[0] ?? handtraps.find((h) => h.id === 10045474);
  const secondaryTrap = traps[1];

  return {
    mainUnique,
    extraUnique,
    handtraps,
    starterSpells,
    starterMonsters,
    extenders,
    traps,
    primaryStarter,
    secondaryStarter,
    primaryExtender,
    primaryTrap,
    secondaryTrap,
  };
}

/**
 * Generates dynamic step-by-step combo tutorials (1-Card -> 2-Card -> Anti-Handtrap -> Max Combo)
 * for any imported or custom deck outside the 7 curated preset archetypes.
 */
export function generateDynamicCombosForDeck(
  deck: Deck,
  cardMap: Map<number, CardInfo>
): ComboGuide[] {
  if (deck.main.length === 0) return [];

  const cls = classifyDeck(deck, cardMap);
  const s1 = cls.primaryStarter;
  const s2 = cls.secondaryStarter;
  const ext = cls.primaryExtender;
  if (!s1) return [];

  const boss1 = cls.extraUnique[0];
  const boss2 = cls.extraUnique[1] ?? cls.extraUnique[0];
  const trap1 = cls.primaryTrap;
  const trap2 = cls.secondaryTrap;

  const starterGroup1 = Array.from(
    new Set([s1.id, ...cls.starterMonsters.slice(0, 3).map((c) => c.id), ...cls.starterSpells.slice(0, 2).map((c) => c.id)])
  );
  const starterGroup2 = Array.from(
    new Set(
      [s2?.id, ext?.id, ...cls.extenders.slice(0, 2).map((c) => c.id)].filter(
        (id): id is number => Boolean(id)
      )
    )
  );

  const combos: ComboGuide[] = [];

  // === 1. 1-Card Combo ===
  {
    const hand0 = buildOpeningHand(deck, [s1.id], cardMap);
    const handAfterS1 = removeCardsOnce(hand0, [s1.id]);
    const isSpellStarter = (s1.info?.type ?? '').toLowerCase().includes('spell');
    const bossMeta = getExtraActionType(boss1?.info);

    const steps: ComboStep[] = [
      {
        title: `Draw 5 Kartu Awal: ${s1.name}`,
        action: `Kamu membuka 5 kartu di tangan dari ${deck.name} dengan ${s1.name} sebagai starter utama.`,
        detail: 'Field masih kosong. Mulai dengan mengaktifkan/summon starter untuk membangun jalur kombo awal.',
        actorCardId: s1.id,
        phase: 'DP',
        turn: 'player',
        actionType: 'setup',
        promptLabel: 'Mulai Main',
        board: {
          hand: hand0,
          emz: [null, null],
          mmz: [null, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: isSpellStarter
          ? `Aktifkan ${s1.name} → Panggil Starter`
          : `Normal Summon ${s1.name} → Aktifkan Efek`,
        action: isSpellStarter
          ? `Aktifkan ${s1.name} dari tangan untuk mencari/memanggil monster starter deck ke field.`
          : `Normal Summon ${s1.name} di MMZ 1 dan aktifkan efeknya (CL1) untuk menghasilkan body/search tambahan.`,
        detail: 'Jalur 1 kartu ini menjadi fondasi sebelum melanjutkan ke Extra Deck atau memasang backrow.',
        actorCardId: s1.id,
        phase: 'M1',
        turn: 'player',
        actionType: isSpellStarter ? 'activate' : 'normal',
        chainLink: 1,
        promptLabel: isSpellStarter ? 'Aktifkan Spell' : 'Normal Summon',
        board: {
          hand: handAfterS1,
          emz: [null, null],
          mmz: isSpellStarter
            ? [
                ext
                  ? { id: ext.id, name: ext.name, pos: 'atk', highlight: true }
                  : { id: s1.id, name: s1.name, pos: 'atk', highlight: true },
                null,
                null,
                null,
                null,
              ]
            : [{ id: s1.id, name: s1.name, pos: 'atk', highlight: true }, null, null, null, null],
          st: isSpellStarter ? [{ id: s1.id, name: s1.name, pos: 'atk', highlight: true }, null, null, null, null] : [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
    ];

    if (boss1) {
      const handEnd = trap1 ? removeCardsOnce(handAfterS1, [trap1.id]) : handAfterS1;
      steps.push({
        title: `${bossMeta.label}: ${boss1.name}`,
        action: `Gunakan material di field untuk memanggil ${boss1.name} di Extra Monster Zone.`,
        detail: trap1
          ? `Set ${trap1.name} di S/T 1 bila ada di tangan untuk melengkapi interupsi.`
          : 'Pertahankan sisa kartu di tangan (handtrap/extender) untuk menghadapi giliran lawan.',
        actorCardId: boss1.id,
        phase: 'M1',
        turn: 'player',
        actionType: bossMeta.actionType,
        promptLabel: bossMeta.label,
        board: {
          hand: handEnd,
          emz: [{ id: boss1.id, name: boss1.name, pos: 'atk', mat: bossMeta.actionType === 'xyz' ? 2 : undefined, highlight: true }, null],
          mmz: [null, null, null, null, null],
          st: trap1 && handAfterS1.some((c) => c.id === trap1.id)
            ? [{ id: trap1.id, name: trap1.name, pos: 'set', highlight: true }, null, null, null, null]
            : [null, null, null, null, null],
          gy: [{ id: s1.id, name: s1.name }],
          banish: [],
        },
      });
    } else if (trap1) {
      const handEnd = removeCardsOnce(handAfterS1, [trap1.id]);
      steps.push({
        title: `Set ${trap1.name} → Siap Interupsi`,
        action: `Set ${trap1.name} face-down di S/T 1 sambil menjaga ${s1.name} di field.`,
        detail: 'Di giliran lawan, Flip & aktifkan Trap Set untuk mengganggu kombo lawan.',
        actorCardId: trap1.id,
        phase: 'M1',
        turn: 'player',
        actionType: 'set',
        promptLabel: 'Set Trap',
        board: {
          hand: handEnd,
          emz: [null, null],
          mmz: [{ id: s1.id, name: s1.name, pos: 'atk' }, null, null, null, null],
          st: [{ id: trap1.id, name: trap1.name, pos: 'set', highlight: true }, null, null, null, null],
          gy: [],
          banish: [],
        },
      });
    }

    combos.push({
      id: `dyn-${deck.id}-1card`,
      archetype: deck.id,
      title: `1-Card ${s1.name} → ${boss1 ? boss1.name : trap1 ? trap1.name : 'Setup Awal'}`,
      tag: '1-Card',
      difficulty: 'Mudah',
      isDynamic: true,
      summary: `Tutorial otomatis 1 kartu untuk deck ${deck.name} dimulai dari ${s1.name} menuju ${boss1?.name ?? trap1?.name ?? 'papan awal'}.`,
      endboard: [
        boss1 ? `${boss1.name} (Extra Deck Boss)` : `${s1.name} di field`,
        ...(trap1 ? [`${trap1.name} (Set Interupsi)`] : []),
      ],
      starterGroups: [starterGroup1],
      tips: [
        `Combo ini digenerate otomatis dari komposisi kartu di ${deck.name}. Kamu juga bisa membuat catatan khusus lewat "Buat Custom Combo".`,
      ],
      steps,
    });
  }

  // === 2. 2-Card Combo ===
  if (s2 && ext) {
    const hand0 = buildOpeningHand(deck, [s1.id, ext.id, ...(trap1 ? [trap1.id] : [])], cardMap);
    const handAfter1 = removeCardsOnce(hand0, [s1.id]);
    const handAfter2 = removeCardsOnce(handAfter1, [ext.id]);
    const bossMeta1 = getExtraActionType(boss1?.info);
    const bossMeta2 = getExtraActionType(boss2?.info);

    const steps: ComboStep[] = [
      {
        title: `Draw 5 Kartu Awal: ${s1.name} + ${ext.name}`,
        action: `Kamu membuka ${s1.name} bersama extender ${ext.name}.`,
        detail: 'Field masih kosong. Kombinasi 2 kartu ini menggandakan material summon untuk papan yang lebih kuat.',
        actorCardId: s1.id,
        phase: 'DP',
        turn: 'player',
        actionType: 'setup',
        promptLabel: 'Mulai Main',
        board: {
          hand: hand0,
          emz: [null, null],
          mmz: [null, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: `Mainkan ${s1.name} → Panggil / Search Bahan`,
        action: `Normal Summon / aktifkan ${s1.name} untuk menyiapkan body pertama di field.`,
        detail: 'Setelah efek starter berjalan, langsung sambung dengan extender di tangan.',
        actorCardId: s1.id,
        phase: 'M1',
        turn: 'player',
        actionType: (s1.info?.type ?? '').toLowerCase().includes('spell') ? 'activate' : 'normal',
        chainLink: 1,
        promptLabel: 'Starter #1',
        board: {
          hand: handAfter1,
          emz: [null, null],
          mmz: [{ id: s1.id, name: s1.name, pos: 'atk', highlight: true }, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: `Sambung Extender: ${ext.name}`,
        action: `Special Summon atau aktifkan ${ext.name} ke MMZ 2 untuk menambah jumlah monster di field.`,
        detail: 'Dua atau lebih material sudah siap masuk ke summon Extra Deck.',
        actorCardId: ext.id,
        phase: 'M1',
        turn: 'player',
        actionType: 'special',
        promptLabel: 'Extender SS',
        board: {
          hand: handAfter2,
          emz: [null, null],
          mmz: [
            { id: s1.id, name: s1.name, pos: 'atk' },
            { id: ext.id, name: ext.name, pos: 'atk', highlight: true },
            null,
            null,
            null,
          ],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: boss1
          ? `${bossMeta1.label} ${boss1.name}${boss2 && boss2.id !== boss1.id ? ` + ${boss2.name}` : ''}`
          : `Set Backrow & Kunci Papan`,
        action: boss1
          ? `Gunakan material untuk memanggil ${boss1.name}${boss2 && boss2.id !== boss1.id ? ` dan ${boss2.name}` : ''}${trap1 ? ` lalu Set ${trap1.name}` : ''}.`
          : `Set ${trap1?.name ?? 'Trap'} secara tertutup untuk mempertahankan papan di giliran lawan.`,
        detail: 'Endboard 2-kartu selesai dengan tetap menyisakan kartu interupsi di tangan/backrow.',
        actorCardId: boss1?.id ?? trap1?.id ?? ext.id,
        phase: 'M1',
        turn: 'player',
        actionType: boss1 ? bossMeta1.actionType : 'set',
        promptLabel: boss1 ? bossMeta1.label : 'Set Backrow',
        board: {
          hand: trap1 ? removeCardsOnce(handAfter2, [trap1.id]) : handAfter2,
          emz: boss1
            ? [
                {
                  id: boss1.id,
                  name: boss1.name,
                  pos: 'atk',
                  mat: bossMeta1.actionType === 'xyz' ? 2 : undefined,
                  highlight: true,
                },
                null,
              ]
            : [null, null],
          mmz: boss1
            ? [
                boss2 && boss2.id !== boss1.id
                  ? {
                      id: boss2.id,
                      name: boss2.name,
                      pos: 'atk',
                      mat: bossMeta2.actionType === 'xyz' ? 2 : undefined,
                      highlight: true,
                    }
                  : null,
                null,
                null,
                null,
                null,
              ]
            : [
                { id: s1.id, name: s1.name, pos: 'atk' },
                { id: ext.id, name: ext.name, pos: 'atk' },
                null,
                null,
                null,
              ],
          st:
            trap1 && handAfter2.some((c) => c.id === trap1.id)
              ? [{ id: trap1.id, name: trap1.name, pos: 'set', highlight: true }, null, null, null, null]
              : [null, null, null, null, null],
          gy: boss1 ? [{ id: s1.id, name: s1.name }, { id: ext.id, name: ext.name }] : [],
          banish: [],
        },
      },
    ];

    combos.push({
      id: `dyn-${deck.id}-2card`,
      archetype: deck.id,
      title: `2-Card ${s1.name} + ${ext.name} → ${boss1 ? boss1.name : 'Full Setup'}`,
      tag: '2-Card',
      difficulty: 'Menengah',
      isDynamic: true,
      summary: `Kombinasi standar 2 kartu di ${deck.name} menggunakan ${s1.name} + ${ext.name}.`,
      endboard: [
        ...(boss1 ? [boss1.name] : [`${s1.name} + ${ext.name}`]),
        ...(boss2 && boss2.id !== boss1?.id ? [boss2.name] : []),
        ...(trap1 ? [`${trap1.name} (Set)`] : []),
      ],
      starterGroups: starterGroup2.length > 0 ? [starterGroup1, starterGroup2] : [starterGroup1],
      tips: ['Aktifkan starter pancingan sebelum mengunci efek extender agar lebih tahan terhadap interupsi.'],
      steps,
    });
  }

  // === 3. Play-Through Handtrap (Anti-Handtrap) ===
  {
    const hand0 = buildOpeningHand(deck, [s1.id, ext?.id ?? s1.id, ...(trap1 ? [trap1.id] : [])], cardMap);
    const handAfterBait = removeCardsOnce(hand0, [s1.id]);
    const handAfterPivot = ext ? removeCardsOnce(handAfterBait, [ext.id]) : handAfterBait;
    const pivotBoss = boss2 ?? boss1;
    const pivotMeta = getExtraActionType(pivotBoss?.info);

    const steps: ComboStep[] = [
      {
        title: `Draw 5 Kartu Awal: ${s1.name} + Backup`,
        action: `Kamu membuka ${s1.name} bersama kartu cadangan (${ext?.name ?? trap1?.name ?? 'interupsi'}) di tangan.`,
        detail: 'Field masih kosong. Gunakan starter pertama untuk memancing Ash Blossom / Imperm lawan.',
        actorCardId: s1.id,
        phase: 'DP',
        turn: 'player',
        actionType: 'setup',
        promptLabel: 'Mulai Main',
        board: {
          hand: hand0,
          emz: [null, null],
          mmz: [null, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: `${s1.name} Kena Ash Blossom / Imperm`,
        action: `Efek ${s1.name} di-negate lawan (CL2), tetapi kamu masih memiliki extender/backrow di tangan.`,
        detail: 'Jangan langsung menyerah — manfaatkan kartu cadangan untuk tetap menghasilkan interupsi.',
        actorCardId: 14558127,
        chokepoint: 'Pancing handtrap lawan di langkah ini sebelum menghabiskan extender utama.',
        phase: 'M1',
        turn: 'player',
        actionType: 'chain',
        chainLink: 2,
        promptLabel: 'Kena Handtrap!',
        board: {
          hand: handAfterBait,
          emz: [null, null],
          mmz: (s1.info?.type ?? '').toLowerCase().includes('spell')
            ? [null, null, null, null, null]
            : [{ id: s1.id, name: s1.name, pos: 'atk' }, null, null, null, null],
          st: [null, null, null, null, null],
          gy: (s1.info?.type ?? '').toLowerCase().includes('spell') ? [{ id: s1.id, name: s1.name }] : [],
          banish: [],
        },
      },
      {
        title: `Pivot ke ${ext?.name ?? trap1?.name ?? 'Backup Plan'}`,
        action: ext && pivotBoss
          ? `Sambung ${ext.name} ke field untuk tetap turun ke ${pivotBoss.name}${trap1 ? ` dan Set ${trap1.name}` : ''}!`
          : `Set kartu pertahanan (${trap1?.name ?? 'backrow'}) untuk memperlambat giliran lawan dan menjaga sumber daya.`,
        detail: 'Recovery selesai: lawan sudah kehilangan 1 handtrap sementara papanmu tetap punya interupsi.',
        actorCardId: pivotBoss?.id ?? trap1?.id ?? ext?.id ?? s1.id,
        phase: 'M1',
        turn: 'player',
        actionType: pivotBoss && ext ? pivotMeta.actionType : 'set',
        promptLabel: 'Recovery Board',
        board: {
          hand: trap1 ? removeCardsOnce(handAfterPivot, [trap1.id]) : handAfterPivot,
          emz:
            pivotBoss && ext
              ? [{ id: pivotBoss.id, name: pivotBoss.name, pos: 'atk', highlight: true }, null]
              : [null, null],
          mmz:
            pivotBoss && ext
              ? [null, null, null, null, null]
              : [{ id: s1.id, name: s1.name, pos: 'atk' }, null, null, null, null],
          st:
            trap1 && handAfterPivot.some((c) => c.id === trap1.id)
              ? [{ id: trap1.id, name: trap1.name, pos: 'set', highlight: true }, null, null, null, null]
              : [null, null, null, null, null],
          gy: [{ id: s1.id, name: s1.name }],
          banish: [],
        },
      },
    ];

    combos.push({
      id: `dyn-${deck.id}-antihandtrap`,
      archetype: deck.id,
      title: `Play-Through Handtrap: ${s1.name} Di-Negate → Recovery`,
      tag: 'Anti-Handtrap',
      difficulty: 'Menengah',
      isDynamic: true,
      summary: `Jalur darurat untuk ${deck.name} ketika starter ${s1.name} dihentikan oleh Ash Blossom atau Imperm.`,
      endboard: [
        pivotBoss && ext ? `${pivotBoss.name} (Recovery Boss)` : 'Pertahanan berlapis dengan backrow',
        ...(trap1 ? [`${trap1.name} (Set)`] : []),
      ],
      starterGroups: [starterGroup1],
      tips: ['Selalu urutkan efek pancingan terlebih dahulu sebelum menurunkan extender terkuat di tangan.'],
      steps,
    });
  }

  // === 4. Max Combo (Full Ceiling) ===
  {
    const req = [s1.id, s2?.id, ext?.id, trap1?.id, trap2?.id].filter(
      (id): id is number => Boolean(id)
    );
    const hand0 = buildOpeningHand(deck, req, cardMap);
    const step1Rem = removeCardsOnce(hand0, [s1.id]);
    const step2Rem = ext ? removeCardsOnce(step1Rem, [ext.id]) : step1Rem;
    const bossMeta1 = getExtraActionType(boss1?.info);
    const bossMeta2 = getExtraActionType(boss2?.info);
    const boss3 = cls.extraUnique[2];

    const setTraps = [trap1, trap2].filter(
      (t): t is ClassifiedCard => Boolean(t && step2Rem.some((c) => c.id === t.id))
    );
    const handAfterTraps = removeCardsOnce(
      step2Rem,
      setTraps.map((t) => t.id)
    );

    const steps: ComboStep[] = [
      {
        title: `Draw 5 Kartu Awal: Tangan Maksimal ${deck.name}`,
        action: `Kamu membuka kombinasi kartu terkuat di ${deck.name} (${hand0.slice(0, 3).map((c) => c.name).join(' + ')}).`,
        detail: 'Field masih kosong. Seluruh starter, extender, Extra Deck, dan backrow akan disusun menjadi papan maksimal.',
        actorCardId: boss1?.id ?? s1.id,
        phase: 'DP',
        turn: 'player',
        actionType: 'setup',
        promptLabel: 'Mulai Max Combo',
        board: {
          hand: hand0,
          emz: [null, null],
          mmz: [null, null, null, null, null],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: `Buka Jalur: ${s1.name} + ${ext?.name ?? s2?.name ?? 'Extender'}`,
        action: `Aktifkan/Summon ${s1.name} lalu sambung dengan ${ext?.name ?? s2?.name ?? 'monster tambahan'} untuk memenuhi field.`,
        detail: 'Pastikan efek search atau kirim GY diselesaikan terlebih dahulu sebelum mengunci Extra Deck.',
        actorCardId: s1.id,
        phase: 'M1',
        turn: 'player',
        actionType: 'special',
        chainLink: 1,
        promptLabel: 'Banjiri Field',
        board: {
          hand: step2Rem,
          emz: [null, null],
          mmz: [
            { id: s1.id, name: s1.name, pos: 'atk', highlight: true },
            ext ? { id: ext.id, name: ext.name, pos: 'atk', highlight: true } : null,
            null,
            null,
            null,
          ],
          st: [null, null, null, null, null],
          gy: [],
          banish: [],
        },
      },
      {
        title: boss1
          ? `Summon Boss Extra Deck: ${boss1.name}${boss2 && boss2.id !== boss1.id ? ` & ${boss2.name}` : ''}`
          : `Bangun Papan Monster Penuh`,
        action: boss1
          ? `Ubah material menjadi ${boss1.name}${boss2 && boss2.id !== boss1.id ? ` lalu lanjut ke ${boss2.name}` : ''}${boss3 ? ` / ${boss3.name}` : ''}!`
          : `Tempatkan monster kunci di Main Monster Zone untuk mengontrol arena.`,
        detail: 'Boss monster utama sudah berdiri untuk mengamankan interupsi atau tekanan ATK tinggi.',
        actorCardId: boss1?.id ?? s1.id,
        phase: 'M1',
        turn: 'player',
        actionType: boss1 ? bossMeta1.actionType : 'normal',
        promptLabel: boss1 ? bossMeta1.label : 'Full Board',
        board: {
          hand: step2Rem,
          emz: boss1
            ? [
                {
                  id: boss1.id,
                  name: boss1.name,
                  pos: 'atk',
                  mat: bossMeta1.actionType === 'xyz' ? 2 : undefined,
                  highlight: true,
                },
                null,
              ]
            : [null, null],
          mmz: boss1
            ? [
                boss2 && boss2.id !== boss1.id
                  ? {
                      id: boss2.id,
                      name: boss2.name,
                      pos: 'atk',
                      mat: bossMeta2.actionType === 'xyz' ? 2 : undefined,
                      highlight: true,
                    }
                  : null,
                boss3 ? { id: boss3.id, name: boss3.name, pos: 'atk', highlight: true } : null,
                null,
                null,
                null,
              ]
            : [
                { id: s1.id, name: s1.name, pos: 'atk', highlight: true },
                ext ? { id: ext.id, name: ext.name, pos: 'atk', highlight: true } : null,
                null,
                null,
                null,
              ],
          st: [null, null, null, null, null],
          gy: boss1 ? [{ id: s1.id, name: s1.name }] : [],
          banish: [],
        },
      },
      {
        title: setTraps.length > 0
          ? `Set Backrow (${setTraps.map((t) => t.name).join(' + ')}) → Endboard Maksimal`
          : `Kunci Endboard Maksimal & Simpan Handtrap`,
        action: setTraps.length > 0
          ? `Set ${setTraps.map((t) => t.name).join(' dan ')} di S/T Zone untuk melengkapi papan boss monster.`
          : `Masuk End Phase dengan formasi monster maksimal plus interupsi tangan.`,
        detail: 'Ceiling maksimal deck siap menahan dan mematahkan giliran lawan!',
        actorCardId: setTraps[0]?.id ?? boss2?.id ?? boss1?.id ?? s1.id,
        phase: setTraps.length > 0 ? 'M1' : 'EP',
        turn: 'player',
        actionType: setTraps.length > 0 ? 'set' : 'end',
        promptLabel: setTraps.length > 0 ? 'Set Backrow' : 'Selesai',
        board: {
          hand: handAfterTraps,
          emz: boss1
            ? [
                {
                  id: boss1.id,
                  name: boss1.name,
                  pos: 'atk',
                  mat: bossMeta1.actionType === 'xyz' ? 2 : undefined,
                  highlight: true,
                },
                null,
              ]
            : [null, null],
          mmz: boss1
            ? [
                boss2 && boss2.id !== boss1.id
                  ? {
                      id: boss2.id,
                      name: boss2.name,
                      pos: 'atk',
                      mat: bossMeta2.actionType === 'xyz' ? 2 : undefined,
                    }
                  : null,
                boss3 ? { id: boss3.id, name: boss3.name, pos: 'atk' } : null,
                null,
                null,
                null,
              ]
            : [
                { id: s1.id, name: s1.name, pos: 'atk' },
                ext ? { id: ext.id, name: ext.name, pos: 'atk' } : null,
                null,
                null,
                null,
              ],
          st: [
            setTraps[0] ? { id: setTraps[0].id, name: setTraps[0].name, pos: 'set', highlight: true } : null,
            setTraps[1] ? { id: setTraps[1].id, name: setTraps[1].name, pos: 'set', highlight: true } : null,
            null,
            null,
            null,
          ],
          gy: boss1 ? [{ id: s1.id, name: s1.name }] : [],
          banish: [],
        },
      },
    ];

    combos.push({
      id: `dyn-${deck.id}-max`,
      archetype: deck.id,
      title: `Max Combo: ${deck.name} Full Board`,
      tag: 'Max Combo',
      difficulty: 'Lanjutan',
      isDynamic: true,
      summary: `Papan maksimal otomatis untuk ${deck.name} menggabungkan starter, extender, Extra Deck boss, dan backrow.`,
      endboard: [
        ...(boss1 ? [boss1.name] : [`${s1.name}`]),
        ...(boss2 && boss2.id !== boss1?.id ? [boss2.name] : []),
        ...(boss3 ? [boss3.name] : []),
        ...(setTraps.length > 0 ? [`Set: ${setTraps.map((t) => t.name).join(', ')}`] : []),
      ],
      starterGroups: starterGroup2.length > 0 ? [starterGroup1, starterGroup2] : [starterGroup1],
      tips: ['Gunakan generator otomatis ini sebagai titik awal, lalu sesuaikan urutan spesifik lewat "Buat Custom Combo" bila diperlukan.'],
      steps,
    });
  }

  return combos;
}

/**
 * Resolves curated combos for known archetypes, or dynamically generates combos
 * for newly imported/custom decks when no curated archetype combos exist.
 */
export function resolveCombosForDeck(
  deck: Deck,
  curatedLibrary: ComboGuide[],
  customCombos: ComboGuide[],
  cardMap: Map<number, CardInfo>
): ComboGuide[] {
  const curated = getCombosForDeck(deck, curatedLibrary);
  const deckCustom = customCombos.filter((c) => c.archetype === deck.id);
  if (curated.length > 0) {
    return [...curated, ...deckCustom];
  }
  const dynamic = generateDynamicCombosForDeck(deck, cardMap);
  return [...dynamic, ...deckCustom];
}
