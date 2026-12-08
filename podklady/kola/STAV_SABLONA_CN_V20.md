# STAV — šablona cenové nabídky OCK CN v20 (CZ/EN/DE/FR) na test, 8. 12. 2026

- **Sezení:** TESTOVÁNÍ 6 (session_018mwHQJbuYmmEXB7zq2KAmo), větev `claude/testovani-6`. Úkol J. V. 8. 12., návod `podklady/NAVOD_SABLONA_CN_NZ.md` (NZ #869).
- **Stav:** **HOTOVO, ZELENÁ** (13:45). Ve 13:23 zastaveno pokynem staré koordinace, ve 13:32 obnoveno vláknem projektu #880 (session_018mwHQJSiQnon2ms6pJnuiu) v rozsahu dnešního souhlasu J. V. Podle #880 nahrál J. V. CN v20 i na main a otisky souhlasí s testem.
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
| prázdná záruka v KL → kapitola zmizí, „VI. PŘEDÁNÍ“ | **OK** | var. 4 (9997.4), v KL do pole „Doba trvání záruky“ zapsaná mezera → Word CZ: za kap. V. **rovnou „VI. PŘEDÁNÍ DÍLA:“**, žádná „ZÁRUKA“, žádné „Záruka: 60“. EN (dotisk téže var.): „VI. HANDOVER OF COMPLETE INSTALLATION“. Var. 3 (9997.3) mazáním pole: záruka zůstala 60 (K-SV20-I1). |
| dotisk nabídky odeslané před NZ | **OK** | TEST - 2026 - OPR - CN - 9974 (zámek 2. 12., bez `nzTisk`), Word CZ se šablonou v20: „Záruka: 60 měsíců“ za kap. V. jako dřív, **žádná kapitola**, „VI. PŘEDÁNÍ DÍLA:“. Zámek beze změny. |

### K-SV20-I1 (INFO) — „prázdná záruka“ v krycím listu nejde udělat smazáním pole

- `klSet('zarukaMesicu', '')` hodnotu smaže a krycí list ji předvyplní z Firmy (60). Prázdnou záruku dá jen mezera (tak to dělá i `src/test_nz_nabidka.js`).
- Pro uživatele to znamená: kapitolu VI. ZÁRUKA z nabídky nejde vypustit vymazáním pole. Jestli to tak má být (záruka vždy), rozhodne J. V.; návod §3 bod 4 by pak měl říkat „mezera“ nebo jiný postup.

### K-SV20-I2 (INFO) — krycí list zamčené (odeslané) varianty jde upravit a uložit

- Při ladění harnessu se omylem zapsala mezera do záruky KL **zamčené** var. 9997.3 a server změnu uložil (`kryci.hodnoty.zarukaMesicu = " "`). Pole bylo v UI viditelné a editovatelné.
- Na dotisk to vliv nemělo (podmínky jsou zmrazené při odeslání, Word var. 3 dál „VI. ZÁRUKA 60“). Změnu jsem vrátil (pole smazáno, na serveru zase bez hodnoty).
- Nejspíš záměr (krycí list je interní a podmínky se zmrazují), ale ať to J. V. / projekt potvrdí.

## 6. Data TEST ke smazání / co zůstalo

- Zakázka **TEST-2026-OPR-CN-9997.json** (4 varianty, všechny zamčené tiskem 8. 12.; bez dealu, volba „deal mít nebude“, nic v Pipedrive). 9974 jen dotisk, beze změny.
- Šablony CN v10 (+EN/DE/FR v9) zůstávají zveřejněné na testu — o dalším rozhoduje projekt / J. V.
- **Disk:** 4 soubory v20 nahrány do „_Vystupni dokumenty aktualni“ (1TQQ4Pz13ybPqE8gn4UpqYcv_8nrQ9JQn) 8. 12. 13:44 — ID: CZ 1uVmklUSC65VIPkAEZ7VdCRa_toAaK-Sy, EN 1Ad6Ybfyrq03AkyDR7_bfnd6J6cTa8QBI, DE 189yvCnijetFOhBuuGDkylOwSazZ1hF23, FR 1zp5OcLUgP8xj1HJCyK32VRYKmyaCqGoI (velikosti = nahrané na test). Vytištěné Wordy jen ve scratchpadu.
