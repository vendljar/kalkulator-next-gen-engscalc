# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v16.12.2** (`e6ac10c6`, 16. 12. 2026) |
| testovací web (`test`) | **v17.12.2** (`5e150d6c`, 17. 12. 2026) |

Test je proti main napřed o 129 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #924 (dřív SA5) | úkol | SA5 — bezpečnostní a funkční test testu v17.12.2 (5e150d6) proti main v16.12.2: regrese #907–#911, PoC, čtení změn serveru, funkční cesta n… | v17.12.2 |
| #921 (dřív SOD6) | nález | SOD6 — drobné nesoulady krycí list × smlouva PROJ (telefon dvakrát u „k rukám“, záloha 70 % × platba 1 = 50 %) | v16.12.11 |
| #920 (dřív SOD5) | úkol | SOD5 — úpravy textu šablony SoD PROJ podle draftu D. Sikory (vícepráce, fikce schválení, inflační doložka, splatnost, počet stran …) | v17.12.1 |
| #919 (dřív SOD4) | úkol | SOD4 — trvale předepsané řádky smlouvy PROJ a pole krycího listu bez propisu (pokuta za součinnost, cena nezahrnuje, hlavní projektant, lic… | v17.12.1 |
| #916 (dřív SOD1) | nález | SOD1 — smlouva PROJ nepřevezme studii proveditelnosti, projednání s OPP, kolaudaci ani geodet (platby 3 a 4 bez opory v rozsahu) | v17.12.1 |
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
| #913 (dřív PRIH1) | nález | PRIH1 — po přihlášení jiného účtu zůstane v okně stav předchozího uživatele (záložka, otevřená zakázka, kroky Zpět, záloha) | ověřit na testu a pokyn do main |
| #914 (dřív SCHV1) | nález | SCHV1 — schválení / zamítnutí slevy se neuloží a odznak Úkoly nespadne | ověřit na testu a pokyn do main |
| #915 (dřív ZL3) | úkol | Po načtení existující zakázky přepnout na její kalkulaci (Kalkulace OCK / Kalkulace PROJ) | ověřit na testu a pokyn do main |
| #922 (dřív AN1) | úkol | AN1 — Analytika: čas nad kalkulacemi (#25) po vybraném uživateli; vada: tabulka Vývoj po měsících (#27) nefiltruje podle uživatele | pokyn ke sloučení do main (v16.12.10 v integraci a test) |
| #923 (dřív UIX4) | úkol | UIX4 — Nastavení: nové rozvržení (15 záložek → levý panel s 5 skupinami), zrušení záložky Obecné, přístup vedoucího obchodu vč. Controllingu | ověřit na testu (v17.12.2 — krok 1 Controlling pro vedoucího i krok 2 nové rozvržení jsou v test od 17. 12., karty J. V.), pak sloučení do main; možný krok 3:… |
| #927 (dřív K83-I2) | nález | Online náhled podkladů ořízne mezery na konci řádků ručně psaného Popisu záměru (od #902) — v prohlížeči neviditelné, Word beze změny | jen na vědomí (doporučení: neřešit) |

K tomu 16 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 36: J. V. 28, kolega 1, koordinace 3, dávka 4. Výpis: `python3 roadmapa/roadmapa.py --zive`.
