# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v21.12.4** (`610562d4`, 21. 12. 2026) |
| testovací web (`test`) | **v21.12.4** (`610562d4`, 21. 12. 2026) |

Test je proti main napřed o 0 commitů.

## V testu, ještě ne v main

Nic — test a main nesou stejné položky evidence.

## Otevřené vady s dopadem na cenu

Žádná.

## Čeká na J. V.

| # | typ | co | čeká na |
|---|---|---|---|
| #16 | úkol | CRM-12 — Pipedrive (zastřešující) | spuštění na main podle PIPEDRIVE_SPUSTENI C3–C9 (#730); na testu vše ověřeno 25. 11. |
| #113 | úkol | CRM-14 — Výběr zakázky z Pipedrive v hlavičce kalkulace | API token a doména v proměnných Netlify (odsunuto 10. 8. 2026) |
| #117 | úkol | CRM-18 — Souběžný zápis a synchronizace změn z CRM | rozhodnutí o nedopsaných polích v CRM (odsunuto 10. 8. 2026) |
| #625 (dřív K44-I1, B7, B0.8) | úkol | Sazby skladebných můstků v ceníku testu, pak samostatné kolo na můstky | rozhodnout, zda sazby skladebných můstků z ceníku testu v13 (zapsáno 21. 12. 2026 po jeho kartě, kolo na můstky zelené) přenést do ceníku main |
| #629 | rozhodnutí | Jmenovat kolegu s rolí administrátora (jen test) | jmenuje v druhé polovině týdne 7.–11. 12. 2026 (J. V. 2. 12.) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | den spuštění podle PIPEDRIVE_SPUSTENI.md část D (C3 proměnné Netlify, C7 deploy, C4/C5 dvě automatizace podle TEST v názvu — rozhodnuto 16. 12.); pak C6 a C8 k… |
| #927 (dřív K83-I2) | nález | Online náhled podkladů ořízne mezery na konci řádků ručně psaného Popisu záměru (od #902) — v prohlížeči neviditelné, Word beze změny | jen na vědomí (doporučení: neřešit) |
| #934 (dřív NAV1) | úkol | NAV1 — dvoustránkový návod pro obchodníky k funkci Připomínka k aplikaci (PDF + DOCX) | připomínky k návodu, případně přání vydat ho obchodníkům |
| #935 (dřív HPR1) | úkol | HPR1 — hlavička Word nabídky PROJ (popisek / hodnota, bez titulu pod názvem akce), zkratka studie SP místo ST, „objednatel“ jednotně | nahrát šablony Nabídka PROJ v11 CZ/EN/DE/FR na main (kód v main v21.12.4 od 22. 12. 2026) |

K tomu 17 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 32: J. V. 26, kolega 1, koordinace 2, dávka 2, externí 1. Výpis: `python3 roadmapa/roadmapa.py --zive`.
