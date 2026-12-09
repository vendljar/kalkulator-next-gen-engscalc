# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v7.12.2** (`6dd182f5`, 7. 12. 2026) |
| testovací web (`test`) | **v9.12.1** (`ea50adec`, 9. 12. 2026) |

Test je proti main napřed o 42 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #881 (dřív K77-I1) | nález | Pevná sada porovnání nemá zakázku s popiskem úvodní fotky — seznam ocekavane_main_2026-12-06.txt nepokrývá RYCHLOU #863 | v9.12.1 |
| #879 (dřív ZT) | dávka | ZT: zrychlení testů — hodiny jen před main a 1× týdně, rychlejší xss harness, rozdělení test_prava, objemové sady mimo hodiny, souběh po op… | v9.12.1 |
| #878 (dřív K77-N1) | nález | Zakázka otevřená odkazem ?zakazka= se přepočte vestavěným ceníkem dřív, než se nasadí platný (souběh) — dialog „Ceník se změnil… cena sníže… | v8.12.1 |

## Otevřené vady s dopadem na cenu

| # | co | kolo | stav | čeká na |
|---|---|---|---|---|
| #614 (dřív K40-N1) | Vada ceny v main: po přepnutí typu šachty se čelní sklo přejmenuje a zůstane vyřazené (opraveno v testu v12.11.1) | 40 | oprava ve verzi v12.11.1, v testu ještě ne | — |
| #670 (dřív K50-N1) | K50-N1: statika opláštění u zahraniční řady ceníku počítána českou sazbou (od v19.11.1) | 50 | oprava ve verzi v19.11.3, v testu ještě ne | — |
| #696 (dřív B231, AZ-1) | B231: příznak strany zakázky (jenProj/jenOck) po zámku a Prodáno zmrazený | 50 | oprava ve verzi v22.11.3, v testu ještě ne | — |
| #733 (dřív K53-N2) | Kalkulace založená webhookem Pipedrive má marži 0 % a ceny dle nabídky 0 | 53 | oprava ve verzi v23.11.5, v testu ještě ne | — |
| #775 (dřív K58-I2) | Nová kalkulace: šachta bez opláštění bez plastových kotev, cestovného a čištění | 58 | oprava ve verzi v25.11.3, v testu ještě ne | — |
| #878 (dřív K77-N1) | Zakázka otevřená odkazem ?zakazka= se přepočte vestavěným ceníkem dřív, než se nasadí platný (souběh) — dialog „Ceník se změnil… cena sníže… | 77 | opraveno v testu (v8.12.1), v main ne | J. V.: pokyn k main (ověřeno na testu 8. 12.) |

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
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | schválit mez PN2 (BEZPECNOST_MEZE, PN2 + D1/D2); den spuštění: C3–C4, C5 zrušit nebo nahradit podmínku 432 v automatizaci „Vygenerovat nabídku“, C6–C9 (kouřová… |
| #878 (dřív K77-N1) | nález | Zakázka otevřená odkazem ?zakazka= se přepočte vestavěným ceníkem dřív, než se nasadí platný (souběh) — dialog „Ceník se změnil… cena sníže… | pokyn k main (ověřeno na testu 8. 12.) |

K tomu 14 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 39: J. V. 29, kolega 4, koordinace 6. Výpis: `python3 roadmapa/roadmapa.py --zive`.
