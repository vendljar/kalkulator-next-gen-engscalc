# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v16.12.2** (`e6ac10c6`, 16. 12. 2026) |
| testovací web (`test`) | **v16.12.11** (`a4ac03af`, 16. 12. 2026) |

Test je proti main napřed o 111 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #921 (dřív SOD6) | nález | SOD6 — drobné nesoulady krycí list × smlouva PROJ (telefon dvakrát u „k rukám“, záloha 70 % × platba 1 = 50 %) | v16.12.11 |
| #915 (dřív ZL3) | úkol | Po načtení existující zakázky přepnout na její kalkulaci (Kalkulace OCK / Kalkulace PROJ) | v16.12.9 |
| #908 | nález | #885: osoba jiné organizace (nalezená podle e-mailu) se stane účastníkem, kontaktem i hlavní osobou dealu | v16.12.6 |
| #907 | nález | Obchodník přečte název libovolného dealu Pipedrive uložením vlastní zakázky s jeho číslem (pdDealNazev) | v16.12.6 |
| #902 (dřív PZ1) | úkol | Úvodní text nabídky OCK (MONTOVANÉ…, Opláštění šachty…, Nabídka se skládá…) předvyplněný v poli Popis záměru, upravitelný obchodníkem | v16.12.3 |
| #884 | úkol | Porovnání sestavení nevidí popisek úvodní fotky (#863) ve Wordu nabídky OCK/PROJ ani v online náhledu Wordu | v16.12.4 |
| #883 (dřív K878-I1) | nález | Správce nevidí varování „Platný ceník se zatím nenačetl“ — lištu přepíše hláška o záloze na Disk | v16.12.4 |
| #172 | úkol | Dokončení auditu mimo cloud: zámek závislostí, etag, brzda v Netlify | v16.12.5 |
| #28 | úkol | Napojit kalkulačku přes MCP na Claude | v16.12.5 |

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
| #910 | nález | Node 22.23.2 v netlify.toml bez tří bezpečnostních vydání (22.23.4, 22.23.5, 22.24.0); @netlify/blobs 8.2.0 (řada 11.x) | pokyn k dávce s novou verzí Node (mění nasazení) |
| #913 (dřív PRIH1) | nález | PRIH1 — po přihlášení jiného účtu zůstane v okně stav předchozího uživatele (záložka, otevřená zakázka, kroky Zpět, záloha) | ověřit na testu a pokyn do main |
| #914 (dřív SCHV1) | nález | SCHV1 — schválení / zamítnutí slevy se neuloží a odznak Úkoly nespadne | ověřit na testu a pokyn do main |
| #915 (dřív ZL3) | úkol | Po načtení existující zakázky přepnout na její kalkulaci (Kalkulace OCK / Kalkulace PROJ) | ověřit na testu a pokyn do main |
| #922 (dřív AN1) | úkol | AN1 — Analytika: čas nad kalkulacemi (#25) po vybraném uživateli; vada: tabulka Vývoj po měsících (#27) nefiltruje podle uživatele | pokyn ke sloučení do main (v16.12.10 v integraci a test) |

K tomu 16 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 39: J. V. 27, kolega 4, koordinace 4, dávka 4. Výpis: `python3 roadmapa/roadmapa.py --zive`.
