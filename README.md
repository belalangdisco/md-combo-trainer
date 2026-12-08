# MD Combo Trainer

Aplikasi latihan combo interaktif Yu-Gi-Oh! Master Duel berbasis **React + TypeScript + Tailwind CSS + Capacitor Android**, terintegrasi langsung dengan API **Master Duel Meta (`www.masterduelmeta.com`)**.

## Fitur Utama
- **10 Preset Deck Siap Pakai (40+ Main / 15 Extra)** termasuk *Live☆Twin Fiendsmith Spright (Anti-Brick)*, *Branded Chaos Ritual (Meta Dec 2026)*, *Tri-Brigade Lyrilusc*, *Swordsoul Tenyi*, *Floowandereeze*, *Gladiator Beast Tri-Brigade*, dan lainnya.
- **61 Tutorial Combo Kurasi + Generator Combo Dinamis:** Langkah-langkah terstruktur dari `1-Card` hingga `Max Combo` serta skenario `Anti-Handtrap`, dimulai dari 5 kartu di tangan di arena kosong dengan tampilan Master Duel portrait.
- **Tab `Top Decks` Live (Master Duel Meta):** Menjelajah deck meta legal terbaru dari Master Duel Meta lengkap dengan filter rank/archetype, preview kartu, tautan resmi MDM, serta tombol 1-klik **Pelajari Tutorial** & **Susunan**.
- **Tab `Cards` (Susunan Deck & Library Kartu MDM):**
  - **Susunan Deck:** Pengelompokan Monster / Spell / Trap / Extra Deck dalam tampilan Grid & Daftar, lengkap dengan ringkasan komposisi dan ekspor `.ydk`.
  - **Library Kartu:** Pencarian live **15.161 kartu** di Master Duel Meta lengkap dengan badge Rarity (`UR`/`SR`/`R`/`N`), status Banlist (`Forbidden`/`Limited 1`/`Limited 2`), filter Atribut & Tipe, ranking popularitas, informasi Pack, dan daftar deck pemakai.
- **Test Hand Simulator:** Uji draw 5 kartu awal secara acak dan cek combo apa saja yang langsung hidup dari hand tersebut.
- **Import Deck Fleksibel:** Mendukung import `.ydk`, `ydke://`, dan deck publik Master Duel Meta.

## Pengembangan Lokal & Pengujian
```bash
npm install
npm run dev       # Jalankan dev server (http://localhost:5178)
npm test          # Jalankan Vitest unit tests
npm run build     # Type-check & build production ke dist/
```

## Build APK Android (Capacitor)
```bash
npm run cap:sync
cd android
./gradlew assembleDebug
```
Hasil build APK tersedia di `android/app/build/outputs/apk/debug/app-debug.apk`.
