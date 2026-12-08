# STAV — šablona cenové nabídky OCK CN v20 (CZ/EN/DE/FR) na test, 8. 12. 2026

- **Sezení:** TESTOVÁNÍ 6 (session_018mwHQJbuYmmEXB7zq2KAmo), větev `claude/testovani-6`. Úkol J. V. 8. 12., návod `podklady/NAVOD_SABLONA_CN_NZ.md` (NZ #869).
- **Stav:** ZASTAVENO na pokyn staré koordinace (13:23: úkol převzal projekt v Claude Code Projects, vlákno #880 „Dokončit šablonu CN v20 na testu“). Šablony **jsou na testu zveřejněné** (13:0x, před pokynem); body 4 částečně, bod 5 (Disk) neproveden.
- **Souhlas se zápisy na test:** J. V. přímo v sezení 8. 12. („Souhlasím“: zveřejnit CN v20 CZ/EN/DE/FR, zakázka TEST, Word CZ/EN, záruka v KL, dotisk).
- Test `/api/zdravi` = 7.12.2. Režim šablon: přísný.

## 1. Vstup (jen GET z testu)

| typ | verze v aplikaci | soubor | otisk |
|---|---|---|---|
| nabidka | 9 | Sablona_NABIDKA_CN_v19.docx | 5c506bfcbc98c18e |
| nabidka_en | 8 | Sablona_NABIDKA_CN_v19_EN.docx | 7aa6300ac706a20c (z 5c506bfc…) |
| nabidka_de | 8 | Sablona_NABIDKA_CN_v19_DE.docx | 273a0cd029abffde (z 5c506bfc…) |
| nabidka_fr | 8 | Sablona_NABIDKA_CN_v19_FR.docx | 16af05f01026e776 (z 5c506bfc…) |

## 2. Úprava (skript nad XML, scratchpad `nastroje/v20.py`)

- Za odstavec `{{NAB_ZARUKA_KON}}`, před `{{KAP_VI_ZAC}}`: `{{KAP_ZARUKA_ZAC}}`, nadpis (kopie formátu nadpisu kap. V.), tabulka (kopie rámečku kap. V. se `{{NAB_ZARUKA_KAP}}`), `{{KAP_ZARUKA_KON}}`. Značky mají formát stávajících značek (šedé 7 pt).
- Nadpisy: CZ „VI. ZÁRUKA:“, EN „VI. WARRANTY“, DE „VI. GEWÄHRLEISTUNG“, FR „VI. GARANTIE“ (EN/DE/FR bez dvojtečky jako ostatní nadpisy kapitol v téže šabloně).
- Předání díla: jen „VI. “ → `{{NAB_CISLO_PREDANI}} ` (zbytek nadpisu a formát beze změny). Blok v19 `{{NAB_ZARUKA_ZAC}}…{{NAB_ZARUKA_KON}}` ponechán.
- Zip: stejné položky a pořadí, bez komprese jako v19.

## 3. Kontrola před nahráním (lokálně)

- Symboly v19 → v20 ve všech 4 jazycích: **přibylo 4** (KAP_ZARUKA_KON, KAP_ZARUKA_ZAC, NAB_CISLO_PREDANI, NAB_ZARUKA_KAP), **ubylo 0**; žádný symbol rozdělený do víc runů; XML platné; duplicitní paraId stejné jako v19 (7, nové žádné).
- Vyplnění jádrem aplikace (`docxVyplnSablonu`, `nabidkaData`) CZ/EN/DE/FR: „VI. ZÁRUKA…“ + věta záruky + „VII. PŘEDÁNÍ…“, žádné „Záruka: 60 měsíců“, žádný zbylý `{{`. Prázdná záruka (`zarukaMesicu: ' '`): kapitola zmizí, „VI. PŘEDÁNÍ…“.

## 4. Nahrání na test (průvodce v UI, účet Administrátor)

- Nastavení → Smlouvy / Šablony → Šablona cenové nabídky OCK → „Nahrát novou českou verzi…“ → `Sablona_NABIDKA_CN_v20.docx`.
- Průvodce: jazyk česky 100 %, 134 symbolů, **přibylo KAP_ZARUKA_KON, KAP_ZARUKA_ZAC, NAB_CISLO_PREDANI, NAB_ZARUKA_KAP; ubylo 0; žádná chyba ani varování**. EN/DE/FR jako přeložené soubory bez varování.
- „Zveřejnit najednou: čeština + EN + DE + FR“ → **Hotovo: čeština v10 · EN v9 · DE v9 · FR v9**. Tabulka: CN v10 (soubor v20), EN/DE/FR „✓ z v10“. Poznámka verze: „CN v20: kapitola VI. ZÁRUKA a číslo Předání díla (NZ #869) — TESTOVÁNÍ 6“.
- Kontrola: soubory stažené zpět ze serveru jsou bajtově shodné s nahranými. Otisky: CZ 7801366f57d4b9cf, EN 974268196094aa05, DE 709f3b06680c3cdc, FR d6acace91ecd8061.
- Vrácení (kdyby bylo potřeba): v historii CN „Vrátit“ u v9 (v19).

## 5. Zkouška §3 bod 4

| bod | výsledek | poznámka |
|---|---|---|
| nová nabídka OCK, Word CZ | **OK** | zakázka **TEST - 2026 - OPR - CN - 9997** (nová, admin, bez dealu → O5 „Zakázka deal mít nebude“), var. 1: „V. TERMÍNY…“ → **„VI. ZÁRUKA:“** + „Záruka na dílo: 60 měsíců od předání a převzetí díla.“ → **„VII. PŘEDÁNÍ DÍLA:“**; žádné „Záruka: 60 měsíců“, žádný zbylý `{{` |
| Word EN | **OK** | var. 2 (9997.2): „VI. WARRANTY“ + „Warranty on the work: 60 months from the handover and acceptance of the work.“ → „VII. HANDOVER OF COMPLETE INSTALLATION“ |
| prázdná záruka v KL → kapitola zmizí, „VI. PŘEDÁNÍ“ | **NEOVĚŘENO naživo** (lokálně OK) | var. 3 (9997.3): smazání pole záruky v KL hodnotu jen odstraní a dosadí se předvyplněných 60 z Firmy → Word stejný jako var. 1 (viz K-SV20-I1). Druhý pokus (var. 4, mezera v poli) přerušen pokynem koordinace — nic se neuložilo (na serveru jen var. 1–3). Lokálně jádrem aplikace s `zarukaMesicu: ' '`: kapitola zmizí, „VI. PŘEDÁNÍ…“ (CZ/EN/DE/FR). |
| dotisk nabídky odeslané před NZ | **NEPROVEDENO** (zastaveno) | kandidát: TEST - 2026 - OPR - CN - 9974 (zámek 2. 12., bez `nzTisk`) |

### K-SV20-I1 (INFO) — „prázdná záruka“ v krycím listu nejde udělat smazáním pole

- `klSet('zarukaMesicu', '')` hodnotu smaže a krycí list ji předvyplní z Firmy (60). Prázdnou záruku dá jen mezera (tak to dělá i `src/test_nz_nabidka.js`).
- Pro uživatele to znamená: kapitolu VI. ZÁRUKA z nabídky nejde vypustit vymazáním pole. Jestli to tak má být (záruka vždy), rozhodne J. V.; návod §3 bod 4 by pak měl říkat „mezera“ nebo jiný postup.

## 6. Data TEST ke smazání / co zůstalo

- Zakázka **TEST-2026-OPR-CN-9997.json** (3 varianty, všechny zamčené tiskem 8. 12.; bez dealu, volba „deal mít nebude“).
- Šablony CN v10 (+EN/DE/FR v9) zůstávají zveřejněné na testu — o dalším rozhoduje projekt / J. V.
- Soubory v20 a vytištěné Wordy jsou jen ve scratchpadu sezení; na Disk („_Vystupni dokumenty aktualni“) **nenahrány** (čeká na pokyn). Ze serveru testu jdou kdykoli stáhnout (Nastavení → Šablony → Stáhnout).
