# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v17.12.2** (`5e150d6c`, 17. 12. 2026) |
| testovací web (`test`) | **v17.12.8** (`a126544e`, 17. 12. 2026) |

Test je proti main napřed o 58 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #933 | nález | Vedoucí na v17.12.2 nevidí ozubené kolo Nastavení, a tedy ani Controlling povolený v #923 | v17.12.5 |
| #932 | nález | SOD7 — kontrola šablony při nahrání varuje „chybí symboly“ i u symbolů záměrně vyřazených (PROJ v6: SODP_POKUTA_DENNI, SODP_SPRAVNI_POPLATK… | v17.12.3 |
| #928 (dřív SA6) | úkol | SA6 — oprava nálezů bezpečnostních auditů #905 a #924: #925, #926, #910, #911, #909 (B259, B260, B262, B267, B273, B277, B281) | v17.12.8 |
| #926 (dřív K83-I1) | nález | Informativní nálezy auditu v17.12.2: zastaralá hlavička controlling_export (JEN ADMINISTRÁTOR), časy analytiky po účtech bez retence, chybí… | v17.12.8 |
| #925 (dřív K83-N1) | nález | Hromadný export Controllingu nefiltruje kalkulace TEST — od #923 je vedoucí na ostrém webu dostane, ačkoli mu je rejstřík skrývá (#868) | v17.12.8 |
| #911 | nález | Informativní nálezy auditu v16.12.2 (souhrn): skrytí značky PN jen v rejstříku, pomalý GET /api/pd/neprenes, tělo bez stropu v pd_vazba a p… | v17.12.8 |
| #910 | nález | Node 22.23.2 v netlify.toml bez tří bezpečnostních vydání (22.23.4, 22.23.5, 22.24.0); @netlify/blobs 8.2.0 (řada 11.x) | v17.12.8 |
| #909 | nález | Evidence: čísla B257–B281 z auditu 20. 11. se v BEZPECNOST_MEZE přidělila znovu jiným mezím; informativní nálezy B257, B260–B269, B273–B283… | v17.12.8 |

## Otevřené vady s dopadem na cenu

Žádná.

## Čeká na J. V.

| # | typ | co | čeká na |
|---|---|---|---|
| #16 | úkol | CRM-12 — Pipedrive (zastřešující) | spuštění na main podle PIPEDRIVE_SPUSTENI C3–C9 (#730); na testu vše ověřeno 25. 11. |
| #113 | úkol | CRM-14 — Výběr zakázky z Pipedrive v hlavičce kalkulace | API token a doména v proměnných Netlify (odsunuto 10. 8. 2026) |
| #117 | úkol | CRM-18 — Souběžný zápis a synchronizace změn z CRM | rozhodnutí o nedopsaných polích v CRM (odsunuto 10. 8. 2026) |
| #625 (dřív K44-I1, B7, B0.8) | úkol | Sazby skladebných můstků v ceníku testu, pak samostatné kolo na můstky | potvrdit, že sazby můstků v ceníku testu jsou konečné (kontrola #906 16. 12. 2026 je v ceníku testu našla); pak koordinace pustí samostatné kolo na můstky |
| #629 | rozhodnutí | Jmenovat kolegu s rolí administrátora (jen test) | jmenuje v druhé polovině týdne 7.–11. 12. 2026 (J. V. 2. 12.) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | den spuštění podle PIPEDRIVE_SPUSTENI.md část D (C3 proměnné Netlify, C7 deploy, C4/C5 dvě automatizace podle TEST v názvu — rozhodnuto 16. 12.); pak C6 a C8 k… |
| #923 (dřív UIX4) | úkol | UIX4 — Nastavení: nové rozvržení (15 záložek → levý panel s 5 skupinami), zrušení záložky Obecné, přístup vedoucího obchodu vč. Controllingu | krok 3 (jména stránek v hláškách a příručkách, jednotný stavový řádek, Náhled u řádku uživatele) na pokyn; kroky 1+2 v main v17.12.2 (17. 12.), vada práv vedou… |
| #926 (dřív K83-I1) | nález | Informativní nálezy auditu v17.12.2: zastaralá hlavička controlling_export (JEN ADMINISTRÁTOR), časy analytiky po účtech bez retence, chybí… | v Netlify (testengscalc) Deploys → poslední nasazení → „Header rules“, zda je COOP/CORP zpracováno; dávka pak dořeší |
| #927 (dřív K83-I2) | nález | Online náhled podkladů ořízne mezery na konci řádků ručně psaného Popisu záměru (od #902) — v prohlížeči neviditelné, Word beze změny | jen na vědomí (doporučení: neřešit) |
| #929 (dřív UIX5) | úkol | UIX5 — křížek vlevo k zavření informačních lišt (odeslaná nabídka, odemknout, oprava 30 min, rozpracovaná zakázka, stáří sestavení) | sloučení do main (v17.12.4 je v test od 17. 12., karta J. V.) |
| #930 | nález | Trvající nálezy auditu 20. 11. bez opravy: B257 schválení slevy na id varianty, B261 profil jiného správce bez hesla, B280 staré B bez popi… | rozhodnout B257, B261 a B280; koordinace: nástroje kola B265, B274, B282, B283 |
| #931 (dřív SCHV2) | nález | SCHV2 — po uloženém schválení slevy se další rozhodnutí v témže okně neuloží („liší se od uložené i jinak“) | ověřit na testu a pokyn do main (před main plné kolo s celými mutacemi v Actions) |
| #934 (dřív NAV1) | úkol | NAV1 — dvoustránkový návod pro obchodníky k funkci Připomínka k aplikaci (PDF + DOCX) | připomínky k návodu, případně přání vydat ho obchodníkům |

K tomu 17 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 33: J. V. 30, kolega 1, koordinace 2. Výpis: `python3 roadmapa/roadmapa.py --zive`.
