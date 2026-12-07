# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v2.12.5** (`b044a326`, 2. 12. 2026) |
| testovací web (`test`) | **v7.12.1** (`2f875328`, 7. 12. 2026) |

Test je proti main napřed o 165 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #876 (dřív KLP3 P2) | úkol | Zápis odeslání a prodeje do Pipedrive obnoví zak.pdDealNazev z přečteného dealu | v7.12.1 |
| #875 (dřív MD5 D1) | úkol | /api/schvalovani na ostrém webu vypisoval žádosti kalkulací TEST i ostatním rolím | v7.12.1 |
| #874 | úkol | Testy SoD padaly 0:00–1:00 SEČ v TZ=UTC — test bral dnešek v pásmu kontejneru | v7.12.1 |
| #873 | úkol | Mutace PV S4 (text chyby Pipedrive do záznamu prodeje) přežívala — test chyby při čtení před zápisem | v7.12.1 |
| #872 | úkol | Kolo --zmenene: KNG_MUTACE_ZMENENE jen pro kroky mutací (testy mutačního nástroje v sadách padaly) | v4.12.2 |
| #871 | úkol | Osiřelá ruční položka v sekci Můstky bez skladebných můstků — tiše se nepočítá a nikde se neukáže | v7.12.1 |
| #870 (dřív PN2) | úkol | PN2: rozhraní „Pipedrive – nepřeneseno“ — volba při tisku bez dealu, informační okno, filtr v připomínkách, značka v Přehledu, ruční „Dohrá… | v4.12.5 |
| #869 (dřív NZ) | úkol | Nabídka OCK: ruční položka v ceně šachty (samostatně jen na přání), zápis do řádku specifikace, kapitola VI. ZÁRUKA | v3.12.9 |
| #868 | úkol | Kalkulace TEST (číslo „TEST-…“) v přehledech a přímým odkazem vidí jen administrátor (ostrý web) | v4.12.2 |
| #867 (dřív 850-doplněk) | úkol | #850 doplněk: číslo z dealu jen webhookem / správcem vazby, kopie ho nepřevezme, přepojení neodeslané odmítnout, věta o jiném prostředí | v3.12.7 |
| #866 (dřív I1-KLP2) | úkol | Dvě kalkulace na jeden deal: přečíslování kalkulace z webhooku na ruční řadu jako nový soubor si nese pdDealId téhož dealu | v4.12.2 |
| #865 (dřív ZL) | úkol | Žlutá lišta rozpracované zakázky: Pokračovat v rozpracované zakázce / Založit novou zakázku / nové Načíst existující zakázku | v3.12.5 |
| #864 (dřív SM8) | úkol | Minimální marže po slevě jako hranice schvalování (pod ní rozhoduje jen vedoucí nebo administrátor; tvrdá pojistka jen pro ztrátu) | v4.12.3 |
| #863 (dřív L2) | úkol | Popisek úvodní fotky nahradí nadpis „Pohled na objekt z ulice:“ (OCK i PROJ, Word i online tisk) | v3.12.4 |
| #862 (dřív RYCHLA-PROJ-PDF) | úkol | Nabídka PROJ: dílo se předává v PDF, tištěná dokumentace jen na vyžádání (místo „2 paré tištěné dokumentace“) | v3.12.3 |
| #861 (dřív MAN) | úkol | Aktualizace uživatelských příruček obchodníka a administrátora (v18.11.6 → v3.12.2) a samostatná kapitola Propojení s Pipedrive (platí po z… | v3.12.6 |
| #860 (dřív MD4-N1) | nález | Po KLP si odporují texty o kontaktech dealu vítěze: potvrzení prodeje (přepíše zápis prodeje) × blok po zápisu organizace a protokol (dopln… | v3.12.1 |
| #859 (dřív K73-N2) | nález | Potvrzení prodeje vítězi hlásí jako prázdná pole, která krycí list vítěze ukazuje vyplněná | v3.12.7 |
| #858 (dřív K73-N1) | nález | Kontakty dealu se nepřepíší na vítěze, když organizace dealu už vítěz je („shoda“) | v3.12.7 |
| #856 | úkol | Kolo dávky tiše přeskočí testy v prohlížeči, když kontrola verze selže před sestavením (chybí dist/) | v3.12.1 |
| #853 (dřív OP30) | úkol | Oprava vytištěné nabídky do 30 min: autor si sám odemkne odeslanou variantu (stejné číslo), Pipedrive znovu zápis + poznámka, starý Word ka… | v4.12.1 |
| #851 (dřív K72-N1) | nález | Protokol zápisu prodeje u zakázky jen PROJ nese „varianta 2026 - OPR - CN - “ (předloha OCK) místo čísla PROJ | v3.12.1 |
| #850 | úkol | Číslo nabídky a SoD z čísla dealu Pipedrive (OPR-CN-444 / OVP-CN-445 / SOD-OPR-CN-444 / OBJ-OVP-CN-445) | v3.12.2 |

## Otevřené vady s dopadem na cenu

| # | co | kolo | stav | čeká na |
|---|---|---|---|---|
| #614 (dřív K40-N1) | Vada ceny v main: po přepnutí typu šachty se čelní sklo přejmenuje a zůstane vyřazené (opraveno v testu v12.11.1) | 40 | oprava ve verzi v12.11.1, v testu ještě ne | — |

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
| #637 | úkol | Ověřit hledání organizace (itemSearch) proti ostrému účtu Pipedrive — jen čtení | ověření (automat na ostrý účet nesmí) |
| #643 | úkol | Skill roadmapa-kng: typy položek, aliasy a pravidlo jedné řady čísel (S6) | nahrát upravený skill (mimo repo) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | seznam polí pro #597 a uživatel tokenu (B1, B2) |

K tomu 14 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 38: J. V. 29, kolega 4, koordinace 5. Výpis: `python3 roadmapa/roadmapa.py --zive`.
