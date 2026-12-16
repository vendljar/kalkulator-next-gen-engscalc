# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v16.12.2** (`e6ac10c6`, 16. 12. 2026) |
| testovací web (`test`) | **v16.12.3** (`05f64408`, 16. 12. 2026) |

Test je proti main napřed o 34 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #902 (dřív PZ1) | úkol | Úvodní text nabídky OCK (MONTOVANÉ…, Opláštění šachty…, Nabídka se skládá…) předvyplněný v poli Popis záměru, upravitelný obchodníkem | v16.12.3 |

## Otevřené vady s dopadem na cenu

Žádná.

## Čeká na J. V.

| # | typ | co | čeká na |
|---|---|---|---|
| #16 | úkol | CRM-12 — Pipedrive (zastřešující) | spuštění na main podle PIPEDRIVE_SPUSTENI C3–C9 (#730); na testu vše ověřeno 25. 11. |
| #19 | úkol | Notifikace a schvalování slev přes mobil | zadání a priorita (notifikace přes mobil zatím nezařazeny do dávky) |
| #28 | úkol | Napojit kalkulačku přes MCP na Claude | zadání a priorita (MCP napojení zatím nezařazeno do dávky) |
| #113 | úkol | CRM-14 — Výběr zakázky z Pipedrive v hlavičce kalkulace | API token a doména v proměnných Netlify (odsunuto 10. 8. 2026) |
| #117 | úkol | CRM-18 — Souběžný zápis a synchronizace změn z CRM | rozhodnutí o nedopsaných polích v CRM (odsunuto 10. 8. 2026) |
| #172 | úkol | Dokončení auditu mimo cloud: zámek závislostí, etag, brzda v Netlify | sloučit brzdu v kódu (rateLimit /api/prihlaseni) do integrace a test |
| #625 (dřív K44-I1, B7, B0.8) | úkol | Sazby skladebných můstků v ceníku testu, pak samostatné kolo na můstky | sazby doplní v testu (odložit s datem; sekce Můstky je prázdná, cena se nekazí) |
| #629 | rozhodnutí | Jmenovat kolegu s rolí administrátora (jen test) | jmenuje v druhé polovině týdne 7.–11. 12. 2026 (J. V. 2. 12.) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | den spuštění podle PIPEDRIVE_SPUSTENI.md část D (C3 proměnné Netlify, C7 deploy, C4/C5 dvě automatizace podle TEST v názvu — rozhodnuto 16. 12.); pak C6 a C8 k… |
| #910 | nález | Node 22.23.2 v netlify.toml bez tří bezpečnostních vydání (22.23.4, 22.23.5, 22.24.0); @netlify/blobs 8.2.0 (řada 11.x) | pokyn k dávce s novou verzí Node (mění nasazení) |
| #912 | úkol | Povýšit @netlify/blobs (8.2.0 → 10.x) a počítadla pokusů a rejstřík psát podmíněným zápisem (etag) | kdy zařadit (odloženo 16. 12. 2026) |

K tomu 14 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 37: J. V. 25, kolega 4, koordinace 8. Výpis: `python3 roadmapa/roadmapa.py --zive`.
