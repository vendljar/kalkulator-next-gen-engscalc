# STAV — šablona cenové nabídky OCK CN v20 (CZ/EN/DE/FR) na test, 8. 12. 2026

- **Sezení:** TESTOVÁNÍ 6 (session_018mwHQJbuYmmEXB7zq2KAmo), větev `claude/testovani-6`. Úkol J. V. 8. 12., návod `podklady/NAVOD_SABLONA_CN_NZ.md` (NZ #869).
- **Stav:** ROZPRACOVÁNO — v20 vyrobené a ověřené lokálně; nahrání na test čeká na souhlas J. V. v sezení.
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
