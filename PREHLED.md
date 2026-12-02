# Přehled stavu — Kalkulátor Next Gen

Generuje `python3 nastroje/prehled_stavu.py` z evidence `roadmapa/roadmap.json` a gitu; ručně needitovat.
Bez cen a osobních údajů. Spouští koordinace po každém sloučení.

## Verze

| prostředí | verze |
|---|---|
| ostrý web (`main`) | **v30.11.1** (`44638b53`, 30. 11. 2026) |
| testovací web (`test`) | **v2.12.5** (`b044a326`, 2. 12. 2026) |

Test je proti main napřed o 143 commitů.

## V testu, ještě ne v main

| # | typ | co | verze |
|---|---|---|---|
| #855 (dřív PRES-ROH) | úkol | Kontrola výšek: text pro výtah přes roh (dveře v sousedních stěnách) | v2.12.4 |
| #854 (dřív FP) | úkol | Filtr porovnání variant: výběr porovnávaných variant a základu pro rozdíl (karta, detail položek, tisk) | v2.12.3 |
| #852 (dřív K72-I1) | nález | Protokol odpojení kalkulace (NAV-C) píše „prázdná“ i u upravené kalkulace | v2.12.4 |
| #848 (dřív KL-I3) | nález | Po Prodáno se jednou neukázal náhled zápisu do Pipedrive (PROD_PD prázdné) — zjistit příčinu, ukázat důvod a tlačítko „Načíst náhled zápisu“ | v2.12.2 |
| #847 (dřív KL-I2) | úkol | Po prodeji jinému zákazníkovi změnit kontakty dealu (osoba + Kontakt smluvní/obchodní/technický) na vítěze; nenalezená osoba = vymazat s up… | v2.12.2 |
| #846 (dřív KL-I1) | úkol | Údaje dealu se řídí kalkulací: CN-<id téhož dealu> od automatizace přepsat bez zastavení; splatnost a splátky podle KL, u PROJ splátky vyma… | v2.12.2 |
| #845 (dřív KL-N2) | nález | SoD pole krycího listu po prodeji zamčená — povolit doplnění / úpravu vybraných SoD polí (OCK i PROJ), server hlídá výjimku | v2.12.2 |
| #844 (dřív KL-N1) | nález | Prodáno u víc zákazníků na zakázce otevřené jen ke čtení vede do dialogu klonu (u jednoho zákazníka projde) | v2.12.2 |
| #843 (dřív K71-I2) | nález | U dealu v EUR se pole Pokuta (Kč/den) zapíše v CZK podle textu krycího listu | v30.11.8 |
| #842 (dřív K71-I1) | nález | Automatizace Pipedrive „Povinný kontakt“ vrací fázi dealu i po ODESLÁNÍ (23→22); ověření fáze (#826) běží jen po prodeji | v1.12.4 |
| #841 (dřív HL) | úkol | Hlavička kalkulace: číslo nabídky a název větší (+2 b.) a tučně; širší první sloupec v kartě Zakázka a varianta pro celé číslo CN s variant… | v1.12.2 |
| #839 | nález | Historie prodeje (prodServer cislo) u zakázky jen PROJ zapisuje předlohu čísla OCK místo čísla PROJ | v30.11.8 |
| #838 (dřív S2) | nález | Server nekontroluje zadání druhé a dalších šachet (neznámá hodnota se tiše počítá jako výchozí) | v30.11.6 |
| #837 (dřív BO) | úkol | Opláštění: třetí volba „bez opláštění“ v zadání šachty (vedle jednotné / po stěnách) + krycí list a světlíky | v30.11.7 |
| #836 (dřív K70-N3) | nález | Tlačítko „⚠ Zkopírovat zálohu na Disk teď“ v liště nahoře při selhání nic neukáže (výsledek jen v hlášce, kterou lišta nekreslí) | v30.11.2 |
| #835 (dřív NAV) | úkol | Ruční (zpětné) navázání zakázky na deal v Pipedrive — administrátor a vedoucí obchodu | v1.12.1 |
| #834 (dřív SJ) | úkol | Tabulka šablon: „soubor: …“ pod verzí + upozornění na stejné jméno souboru při nahrání | v30.11.4 |
| #833 (dřív K70-B4) | nález | Odeslání ne-řídící varianty přepíše deal (hodnota, CN, KL) — deal má ukazovat řídící variantu | v30.11.3 |
| #832 (dřív K70-B3) | nález | Webhook neuzná číselnou příponu varianty v CN dealu (…2) → 409; prodej uzná i neexistující příponu | v30.11.3 |
| #830 (dřív K70-B2) | úkol | Pipedrive: nabídka v EN/DE/FR (EUR) — PROJ Platby 1–8 i hodnota dealu, OCK hodnota dealu — v eurech; změna měny dealu s potvrzením | v30.11.5 |
| #828 | nález | Online náhled PROJ: „naši STUDII…“ (krátké i) neodpovídá klíči slovníku „naší“ — věta zůstane v EN česky | v30.11.3 |
| #826 (dřív K70-B-I1) | úkol | Po zápisu prodeje do Pipedrive deal znovu načíst a upozornit, když fázi vrátila automatizace (Povinný kontakt v5) | v30.11.3 |
| #825 (dřív K70-B1) | nález | Dialogy Odemčení prodeje / Odemknutí / Prodáno u zakázky jen PROJ ukazují předlohu čísla OCK místo čísla PROJ | v30.11.3 |
| #806 (dřív K60-I1) | otázka | Automatizace Pipedrive „Pojmenování nového dealu v4“ přepíše při založení dealu „Číslo nabídky (CN)“ na CN-<id> → existující kalkulaci nejd… | v2.12.1 |
| #577 | úkol | AS: noční kopie zálohy na Disk skriptem Google Apps Script — bez prohlížeče a bez přihlášení | v2.12.1 |

## Otevřené vady s dopadem na cenu

| # | co | kolo | stav | čeká na |
|---|---|---|---|---|
| #614 (dřív K40-N1) | Vada ceny v main: po přepnutí typu šachty se čelní sklo přejmenuje a zůstane vyřazené (opraveno v testu v12.11.1) | 40 | oprava ve verzi v12.11.1, v testu ještě ne | — |
| #838 (dřív S2) | Server nekontroluje zadání druhé a dalších šachet (neznámá hodnota se tiše počítá jako výchozí) | 70 | opraveno v testu (v30.11.6), v main ne | — |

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
| #726 (dřív VZD-N1) | úkol | Zastaralé řádky termínu DPZ ve Firmě: oprava dat testu + varování v aplikaci | bod 3 — zkontrolovat Firmu na main (test bod 1 není potřeba: výchozí znění, 26. 11.) |
| #730 | dávka | Spuštění propojení s Pipedrive na main — procedura (podklady/PIPEDRIVE_SPUSTENI.md) | seznam polí pro #597 a uživatel tokenu (B1, B2) |
| #859 (dřív K73-N2) | nález | Potvrzení prodeje vítězi hlásí jako prázdná pole, která krycí list vítěze ukazuje vyplněná | komu patří hodnoty SoD v KL při výměně řídícího zákazníka |

K tomu 14 odložených položek (vlna F) — `python3 roadmapa/roadmapa.py --zive`.

## Nehotové položky evidence

Celkem 45: J. V. 31, kolega 4, koordinace 9, dávka 1. Výpis: `python3 roadmapa/roadmapa.py --zive`.
