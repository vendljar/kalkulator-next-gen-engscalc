# STAV kola 74 — plné kolo cenových nabídek (stupeň 3) před sloučením test → main (2. 12. 2026)

- **Sezení:** TESTOVÁNÍ 4 (`kalkulator-testovani`, session_018mwHQHn8gkmk4ksTXk6caP), Playwright (Chromium headless). Účty: tester na testu (Administrátor), na main jen čtení.
- **Verze:**
  - test `/api/zdravi` **2.12.5** = `origin/test` **b044a326**;
  - main `/api/zdravi` **30.11.1** = `origin/main` **44638b53**.
- **Souhlas se zápisy na test:** J. V. přímo v tomto sezení 25. 11. — „se zápisy na testu souhlasím vždy a v jakémkoliv rozsahu; ve jméně cenové nabídky vždy uváděj slovo TEST“.
- **Hranice kola:**
  - Ostrý web jsem nezapisoval. Pipedrive jsem nepoužil.
  - Dealů 444–447 a zakázek 9981–9984 (kolo 73) jsem se nedotkl.
  - Mutace jsem nespouštěl (běží v Actions).
- **Bez cen a osobních údajů.** Exporty dat a šablon jsou jen ve scratchpadu sezení.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| automat `testovaci_kolo.sh --bez-mutaci` nad b044a326 | **VŠE ZELENÉ**, rc 0 | sady **601 ✓ / 0 ✗ / 6 přeskočeno**; hodiny +400 dní **494 ✓ / 0 ✗ / 1**; statické **13/13**. Přeskočeno: `test.js` (Excel není v exportu), `overit_manual`, `overit_nabidka_proj_word`, `overit_prirucka_admin`, `overit_sablona`, `overit_sablony_online` (chybí KNG_PODKLADY). |
| porovnání sestavení main 44638b53 × b044a326 (pevná sada) | **SHODA** | 401 kalkulací, 401 shodných, 0 rozdílů; kontroly neprázdnosti 8 + 8 |
| kalkulace main × kandidát nad daty testu | **0 rozdílů** | Čerstvý export testu 2. 12.: 535 zakázek, **575 variant**. Odeslané: 163 starých + 20 nových (kalkVerze 2). Otevřené: 378 + 14. Souhrn i všechny řádky (množství, cena s marží, příplatky) shodné. |
| dokumenty main × kandidát (skutečné šablony z testu = main, stejné otisky) | **0 rozdílů z 8 625** | Pokrytí: CN CZ/EN/DE/FR, SoD CZ/EN/DE/FR, plná moc, nabídka PROJ CZ/EN/DE/FR, SoD PROJ, objednávka PROJ. Zahrnuje dotisky všech odeslaných variant, 9 zakázek s víc šachtami, 9 s víc zákazníky (tiskový pohled VZ) a 92 PROJ. Nové zakázky 9974 a 9975 z tohoto kola: 30/30 shodných. |
| šablony test × main | shodné | CN v19 (`5c506bfc…`, EN `7aa6300a…`, DE `273a0cd0…`, FR `16af05f0…`), PROJ (`25adbd5f…` + EN/DE/FR), SoD, SoD PROJ, plná moc — otisky jako na main (kolo 70A, 30. 11.) |
| nová CN OCK, **víc šachet**, Word CZ/EN/DE/FR (TEST - 2026 - OPR - CN - 9974) | OK | Dvě šachty („Šachta 1“, „Šachta 1 (kopie)“) ve specifikaci i v ceně. Ve všech 4 jazycích: 0 značek `{{…}}`; záruka jednou, samostatně za kap. V; bez fotky ani nadpis „Pohled na objekt“. |
| online tisk CN 9974 (Kompletní náhled) | OK | obě šachty, 0 značek, žádné „undefined/NaN“ |
| nová nabídka PROJ (TEST - 2026 - OVP - CN - 9975), Word CZ + EN, online náhled | OK | 0 značek, „STUDII PROVEDITELNOSTI“ (žádné „PROVDITELNOSTI“), online bez chyb |
| dotisk staré odeslané CN 9961 CZ/EN/DE/FR | OK | text **znak po znaku shodný** s dotiskem z kola 70 (v27.11.2); dialog slovníku se neukázal |
| dotisk staré odeslané PROJ 9962 CZ | OK | 0 značek; s kódem main shodné (renderer) |
| **(a) #854 filtr porovnání variant** (4 varianty jen v prohlížeči, neukládáno) | OK | Výchozí jsou 2 nejnověji vytvořené (W3 základ, W4): „Zobrazeno 2 z 4 variant · rozdíl vůči W3 nižší“, tlačítka „(2 z 4)“. Tisk porovnání jen W3 + W4. Tisk detailu položek: sloupce jen vybraných; W1 je jen v hlavičce jako „řídící varianta“. Po přidání W1: 3 z 4, tisk W1 + W3 + W4, W2 nikde. 0 značek. |
| **(b) #855 kontrola výšek** | OK | zdvih 4 m, 3 nástupiště: „Světlá výška podlaží vychází 1,80 m, méně než dveřní otvor 2,30 m. Jde o výtah přes roh? V takovém případě šachta postavit lze. Před vytištěním zkontrolujte zdvih a počet nástupišť.“ (Než nabídku odešlete); po vrácení hodnot hláška zmizí |
| **(c) #841 hlavička kalkulace** | OK | OCK i PROJ: název akce 18 px, číslo 16 px, obojí tučně. Pole CN v kartě se vejde (260 = 260 px). Stránka vodorovně nepřetéká. |
| víc zákazníků naživo | NEOVĚŘENO naživo | Pokryto rendererem (9 zakázek VZ, 0 rozdílů main × kandidát) a sadami automatu `overit_vz_*`, `test_vz_*` (zelené). Mezi verzemi se tok VZ v tisku nemění (CHANGELOG). |

## Nálezy

Žádné. Žádná cena ani text dokumentu se proti main v30.11.1 nemění; vědomé změny z CHANGELOG (v30.11.2–v2.12.5) jsou jen
obrazovka (#841), kontroly (#855), tisk porovnání (#854), Pipedrive, zálohy a nástroje kola.

## Úkoly a úklid

- Na testu přibyly odeslané zakázky **TEST - 2026 - OPR - CN - 9974** (2 šachty, Word 4 jazyky) a **TEST - 2026 - OVP - CN - 9975** (PROJ, Word CZ + EN).
  Dotisky 9961 a 9962 přidaly záznamy tisku. Zakázka 9976 (#854) se neukládala.
- Nastavení, šablony ani vypínače jsem neměnil.

**Verdikt: ZELENÁ.**
