# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v17.12.2** (`5e150d6c`, 17. 12. 2026) |
| testovací web (`test`) | **v17.12.5** (`5eb88bd4`, 17. 12. 2026) |

Test je proti main napřed o 13 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #933 | nález | Vedoucí na v17.12.2 nevidí ozubené kolo Nastavení, a tedy ani Controlling povolený v #923 | v17.12.5 |
| #932 | nález | SOD7 — kontrola šablony při nahrání varuje „chybí symboly“ i u symbolů záměrně vyřazených (PROJ v6: SODP_POKUTA_DENNI, SODP_SPRAVNI_POPLATK… | v17.12.3 |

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
| #927 (dřív K83-I2) | nález | Online náhled podkladů ořízne mezery na konci řádků ručně psaného Popisu záměru (od #902) — v prohlížeči neviditelné, Word beze změny | jen na vědomí (doporučení: neřešit) |
| #929 (dřív UIX5) | úkol | UIX5 — křížek vlevo k zavření informačních lišt (odeslaná nabídka, odemknout, oprava 30 min, rozpracovaná zakázka, stáří sestavení) | sloučení do main (v17.12.4 je v test od 17. 12., karta J. V.) |
| #934 (dřív NAV1) | úkol | NAV1 — dvoustránkový návod pro obchodníky k funkci Připomínka k aplikaci (PDF + DOCX) | připomínky k návodu, případně přání vydat ho obchodníkům |

K tomu 16 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 34: J. V. 26, kolega 1, koordinace 3, dávka 4. Výpis: `python3 roadmapa/roadmapa.py --zive`.
