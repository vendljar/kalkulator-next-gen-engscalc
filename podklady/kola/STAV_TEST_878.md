# STAV — ověření #878 K77-N1 na testu (v8.12.1)

- **Datum:** 8. 12. 2026, 16:40–17:30 (UTC)
- **Kdo:** testovací vlákno projektu (prostředí kalkulator-testovani), na pokyn koordinace po sloučení v8.12.1 do `test`
- **Web:** testengscalc, `/api/zdravi` = `8.12.1`, prostředí test (větev `test` 7a6261a9). Platný ceník testu **verze 12** od 25. 11. 2026.
- **Účty:** správce (`KNG_TEST_*`) a obchodník (`KNG_TEST_OBCHODNIK_*`).
- **Rozsah:** jen čtení. Harness (Playwright) blokuje v prohlížeči každý požadavek na `/api/*` kromě GET a přihlášení; zablokované bylo jen `POST /api/analytika`. Nic se neuložilo, dialog se nepotvrzoval. Ostrý web ani `main` se nečetly.
- **Závěr:** **OPRAVA OVĚŘENA.** Na v8.12.1 se zakázka otevřená odkazem `?zakazka=` ani návratem k poslední zakázce nepřepočítá vestavěným ceníkem (0 ze 103 změřených otevření, správce i obchodník; srovnání vždy při verzi 12). Stará stránka v7.12.2 nad týmiž daty testu vadu ukáže (obchodník 11 z 12). Jeden drobný nález K878-I1 (jen správce, jen bez platného ceníku).

## Jak se zkoušelo

- Každý běh = nový prohlížeč (čistý localStorage) → přihlášení → `/?zakazka=<soubor>` → po načtení znovu `/` bez parametru (návrat k poslední zakázce).
- Měřeno ve stránce: `progPlatnaVerzeInfo().verze` v okamžiku volání `uloSrovnejSPlatnymCenikem` (obal skriptem), výsledek srovnání (přepočteno, změněných cen), `ULO_PREPOCET.verze/pred/po`, `PROG_STAV.pouzita`, dialog „Ceník se od posledního uložení změnil“ v textu stránky, hláška lišty.
- **A/B:** stránka v7.12.2 (sestavení 6dd182f5, `KNG_NEZVYSOVAT_VERZI=1 python3 build.py`) podvržená místo živé, API testu stejná.
- **Vynucený souběh:** odložené nasazení ceníku v `onlineTik` (setTimeout) zdrženo o 4 s.
- **Bez platného ceníku:** odpověď `GET /api/program` v prohlížeči upravena na `platny: null` (server beze změny).
- Harness a surové výsledky: složka projektu `k878/` (`h.mjs`, `vysledky/*.jsonl`); do repa nepatří.

## Výsledky

| bod | stránka | výsledek |
|---|---|---|
| 1. `/api/zdravi` | — | **OK** `8.12.1`, prostředí test; stránka hlásí `v8.12.1` |
| 2. A/B, TEST-2026-OPR-CN-9996 (rozpracovaná, ceník = v12), obchodník, 6 běhů × odkaz + návrat | v7.12.2 | **VADA se ukáže 11/12:** srovnání při verzi `null`, 108 změněných cen, cena rozpracované varianty klesla na 0 Kč, dialog s primárním „Počítat s dnešním ceníkem“ |
| 2b. totéž | **v8.12.1** | **OK 12/12:** srovnání při verzi 12, 0 změn, bez dialogu, cena beze změny |
| 3. totéž, správce, 6 běhů | v7.12.2 / v8.12.1 | OK 12/12 na obou (u správce se na testu souběh přirozeně neprojevil) |
| 4. vynucený souběh (tik +4 s), obchodník 9996, 3 běhy | v7.12.2 | **VADA 6/6** (verze `null`, 108 cen, cena → 0) |
| 4b. totéž | **v8.12.1** | **OK 6/6:** ceník se nasadí hned v `onlineOtevri`, srovnání při verzi 12, 0 změn |
| 4c. vynucený souběh, správce, 9812 | **v8.12.1** | OK: srovnání při verzi 12 (viz bod 6) |
| 5. další zakázky, v8.12.1, správce + obchodník, 3 běhy × odkaz + návrat: CN-454 (čerstvá z Pipedrive), 9976 (4 varianty), 9831 (zamčená + rozpracovaná) | **v8.12.1** | **OK 36/36:** verze 12, 0 změn, bez dialogu, ceny beze změny |
| 6. zakázky uložené se STARŠÍM ceníkem: 9812 (2 rozpracované, 14 položek ceníku ≠ v12), 8727-K36-D39b (5 položek ≠ v12) | **v8.12.1** | **OK, očekávaný dialog** (#284): „…přepočítala se na **verzi 12**“ (24, resp. 2 změněné ceny, pokles 3,6 %, resp. 4,1 %). Přepočet běží nad platným v12, ne nad vestavěným. Zamčená varianta 9812 beze změny. Stejně u obou rolí, odkazem i návratem. |
| 7. bez platného ceníku, obchodník 9996, 2 běhy × odkaz + návrat | **v8.12.1** | **OK:** nepřepočítá se (`cekaNaCenik`), bez dialogu, ceny beze změny; lišta (varování): „…Platný ceník se zatím nenačetl — ceny rozpracovaných variant se nepřepočítaly (obnovte stránku F5).“ |
| 7b. totéž | v7.12.2 | VADA: dialog, verze `null`, cena → 0 |
| 7c. bez platného ceníku, správce 9812 | **v8.12.1** | Ceny OK (nepřepočítá se, bez dialogu), ale **varování v liště ani jinde na stránce není** → K878-I1 |

**Pozn. k harnessu:** ve 3 z 30 otevření správcem při čtyřech souběžných prohlížečích se zakázka do 21 s neotevřela (harness ji pak neměřil). Při delším čekání (20 s navíc, 11 běhů na v8.12.1 i v7.12.2) se otevřela pokaždé — jde o pomalé přihlášení správce pod zátěží, ne o vadu.

## Nálezy

### K878-I1 — správce nevidí varování „Platný ceník se zatím nenačetl“ (nízká, bez dopadu na cenu)

- **Kde:** v8.12.1, účet správce, zakázka otevřená odkazem nebo návratem, když platný ceník není k dispozici.
- **Co se stalo:** ceny se správně nepřepočítaly, ale hlášku lišty přepíše varování „Denní kopie zálohy na Disk čeká…“ (správce bez vybrané složky zálohy). Věta o ceníku na stránce není vůbec.
- **Obchodník:** varování vidí (bod 7).
- **Dopad:** cena žádný. Jen správce neví, že ceny čekají na ceník. Stav bez platného ceníku je výjimečný (nesmí nastat u zveřejněného ceníku).
- **Doporučení:** při další dávce na liště zvážit, aby varování o ceníku mělo přednost před hláškou o záloze (nebo se zobrazily obě). Neblokuje main.
