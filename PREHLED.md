# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v7.12.2** (`6dd182f5`, 7. 12. 2026) |
| testovací web (`test`) | **v7.12.2** (`6dd182f5`, 7. 12. 2026) |

Test je proti main napřed o 0 commitů.

## V testu, ještě ne v main

Nic — test a main nesou stejné položky evidence.

## Otevřené vady s dopadem na cenu

| # | co | kolo | stav | čeká na |
|---|---|---|---|---|
| #878 (dřív K77-N1) | Zakázka otevřená odkazem ?zakazka= se přepočte vestavěným ceníkem dřív, než se nasadí platný (souběh) — dialog „Ceník se změnil… cena sníže… | 77 | otevřená | koordinace: rychlá cesta (claude/rychla-K77-N1) → revize poradce → integrace → test; do main jen na pokyn J. V. |

## Čeká na J. V.

| # | typ | co | čeká na |
|---|---|---|---|
| #16 | úkol | CRM-12 — Pipedrive (zastřešující) | spuštění na main podle PIPEDRIVE_SPUSTENI C3–C9 (#730); na testu vše ověřeno 25. 11. |
| #19 | úkol | Notifikace a schvalování slev přes mobil | zadání a priorita (notifikace přes mobil zatím nezařazeny do dávky) |
| #28 | úkol | Napojit kalkulačku přes MCP na Claude | zadání a priorita (MCP napojení zatím nezařazeno do dávky) |
| #113 | úkol | CRM-14 — Výběr zakázky z Pipedrive v hlavičce kalkulace | API token a doména v proměnných Netlify (odsunuto 10. 8. 2026) |
| #117 | úkol | CRM-18 — Souběžný zápis a synchronizace změn z CRM | rozhodnutí o nedopsaných polích v CRM (odsunuto 10. 8. 2026) |
| #172 | úkol | Dokončení auditu mimo cloud: zámek závislostí, etag, brzda v Netlify | lokální `npm install --package-lock-only` a pár kliknutí v administraci Netlify |
| #222 | otázka | Nálezy čekající na rozhodnutí J. V.: V8, N1, N5, V9, V10, V11, V13, V17, V24 | rozhodnutí J. V. — sloupec „Rozhodnutí J. V.“ na listu Nálezy (sešit VYHODNOCENI_TESTU_KALKULACE); testem se do té doby jen potvrzuje, že se chování nezměnilo |
| #625 (dřív K44-I1, B7, B0.8) | úkol | Sazby skladebných můstků v ceníku testu, pak samostatné kolo na můstky | sazby doplní v testu (odložit s datem; sekce Můstky je prázdná, cena se nekazí) |
| #627 (dřív DP-D1–D8, DP-T1) | otázka | DP #573 termín DPZ a dotazy obchodu D1–D8, T1 | rozhodnout (obsah v artefaktu dotazů) |
| #629 | rozhodnutí | Jmenovat kolegu s rolí administrátora (jen test) | jmenuje v druhé polovině týdne 7.–11. 12. 2026 (J. V. 2. 12.) |
| #630 | úkol | Nahrát skill testovaci-procedura-kng podle osnovy; zkrátit skill kalkulator-next-gen do 25 kB | nahrát skilly (mimo repo) |
| #633 (dřív N46) | otázka | Nástupiště A ↔ C u zrcadlové šachty — opravit? | pokyn (bez něj se neopravuje, fuzz hlásí jen INFO) |
| #643 | úkol | Skill roadmapa-kng: typy položek, aliasy a pravidlo jedné řady čísel (S6) | nahrát upravený skill (mimo repo) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | před zapnutím schválit mez PN2 (BEZPECNOST_MEZE, PN2 + D1/D2), deal TEST 464 „Vygenerovat nabídku“ = Ano (ověření webhooku K75-I3), pak kroky C3–C9 (proměnné N… |
| #880 | úkol | Šablona CN v20 (OCK CZ + EN/DE/FR) na test, pak na main; spolu s ní na main Nabídka PROJ …_v10 a SoD PROJ …_v5 z testu | souhlas se zápisem šablon na test v testovacím vlákně; nahrání na main (J. V.) |
| #882 (dřív K77-I2) | otázka | Má aplikace v Nastavení ukazovat vydání manuálu výpočtu (teď 5. vydání jen v manual_vypocet/cisla_vydani.json)? | rozhodnout (doporučení ne) |

K tomu 14 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 41: J. V. 30, kolega 4, koordinace 7. Výpis: `python3 roadmapa/roadmapa.py --zive`.
