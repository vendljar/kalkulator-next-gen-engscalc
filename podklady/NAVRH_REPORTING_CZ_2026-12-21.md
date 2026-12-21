# #937 REP1 — noční odeslání exportu Controlling do Reporting CZ (návrh)

Sezení 21. 12. 2026, větev `claude/project-thread-7js62q` nad integrací `5b1c5637`.
**Kód se v této fázi nemění.** Jde o návrh dávky a otázky. Implementace začne až po kartě J. V. k bezpečnostní mezi
a po odpovědích správce reportingu.

Podklady: shrnutí A. Mácové „Napojení kalkulačního nástroje na reporting.cz“ (17. 12. 2026) a dokumentace
„Reporting cz – ETL“ (kap. 610 Datové modely, 620 ETL, 640 API import, 649 autentifikace, 680 Databáze, 690 Tipy).
Soubory jsou u J. V., do repa nepatří.

## 1. Rozhodnutí

- **J. V. 21. 12. 2026 (karta):** reporting.cz se napojí **z kalkulátoru**, nočním odesláním exportu Controlling
  (varianta A paní Mácové). Pipedrive jako zdroj ne. Důvod: náklady po nákladových skupinách a účtech Helios má
  jen kalkulátor. Pipedrive nese jen cenu dealu, fázi, termíny a splátky. Export (#447) už nese stav dealu
  (won/lost, #504) i ID dealu, takže párování s CRM je v datech.
- Navazuje na `podklady/CONTROLLING_NAVRH_20_10.md`, oddíl B5 bod 7 („přímé napojení až v další fázi, nejdřív
  stabilní CSV se stálou strukturou sloupců“). Struktura exportu je od #447 stálá a má verzi mapování.

## 2. Jak funguje API reportingu (z dokumentace)

1. Soubor musí být předem **zaregistrovaný v ETL** (Input data: název, typ, oddělovač, hlavička, kódování).
   Neregistrovaný soubor upload odmítne.
2. Autentikace `Authorization: Bearer <token>`. Token se vygeneruje v `report.reporting.cz/admin/`
   (nebo OAuth se scope `import`).
3. `POST https://report.reporting.cz/api/import?file=<název>`, tělo `multipart/form-data`.
4. `GET /api/etl/run?path=<vlákno>`, případně `GET /api/etl/runasync?job=<job>` s parametry.
5. ETL vlákno (T-SQL) načte dočasnou tabulku `#<název>`, vloží do `F_ACCOUNTING` (scénář `Bud` nebo vlastní
   `Fxx`) a zavolá `p_F_STATEMENT_load @accounting, @year`. Bez toho se reporty nepřepočtou.
6. Dimenze a účty musí existovat dřív než transakce (`p_DIM_UPDATE`). Nepoužité dimenze mají IDZ `-1`.
7. Duplicitám zabrání `WHO_IMPORT` / `ID_ACCOUNTING`. Vlákno před vložením smaže řádky z kalkulátoru.

ETL vlákno píše správce reportingu (role ETL). Kalkulátor dodá jen soubor a dvě volání.

## 3. Návrh toku

```
každou noc (po zálohách, ~4:00 UTC)
  reporting_nocni.mjs (plánovaná funkce, po částech jako zaloha_nocni, limit 30 s)
    1. vybere zakázky stejně jako hromadný export (ctrlHromadnyKandidati / ctrlHromadnyZakazka):
       řídící zamčené varianty, období = viz otázka R-Q3
    2. složí CSV listu Řádky (ctrlExportCsv, src/controlling.js: středník, UTF-8 s BOM)
    3. POST /api/import?file=kalkulator_predkalkulace.csv
    4. GET /api/etl/run?path=<vlákno>   (vlákno smaže staré řádky WHO_IMPORT = kalkulátor a vloží nové)
    5. zápis do protokolu controlling_exporty (kdo = „noční úloha reporting“, počet zakázek a řádků, stav HTTP)
```

- **Plný přepis, ne přírůstky.** Každou noc jde celé zvolené období znovu. Opakované odeslání nic nezdvojí
  a oprava kalkulace se do reportingu promítne sama. Přírůstkový režim jen tehdy, když soubor překročí limit
  API (R-Q4).
- **Vypínač** v Nastavení → Controlling (jen administrátor), výchozí VYPNUTO. Tlačítko „Odeslat teď“ pro zkoušku.
- **Adresa reportingu je pevná v kódu** (která instance, viz R-Q10), ne v nastavení, aby ji nešlo odklonit.
  Token a název vlákna jsou v proměnných Netlify (`REPORTING_TOKEN`, `REPORTING_VLAKNO`), nikdy v úložišti
  ani v prohlížeči.
- **Test × main:** testengscalc posílá jen do testovacího souboru a vlákna (např. `kalkulator_TEST.csv`),
  nebo je vypnutý. Ostrý soubor posílá jen engscalc. Rozhodne J. V. podle toho, co nabídne správce (R-Q6).
- Selhání (HTTP ≠ 200, timeout) se zapíše do protokolu a ukáže administrátorovi v liště Úkoly (#894).
  Nic se neopakuje ve smyčce.

## 4. Bezpečnostní mez (rozhoduje J. V.)

Export nese nákupní ceny a marže celé firmy. Dnes ho smí stáhnout jen administrátor a každé stažení je
v protokolu (`CONTROLLING_NAVRH_20_10.md` B5 bod 6, `BEZPECNOST_MEZE.md` B88). Noční odeslání znamená, že
data **automaticky a bez člověka** odcházejí na server třetí strany (Asseco / reporting.cz).

Navrhovaná mez (zapíše se do `BEZPECNOST_MEZE.md` po kartě):

- cíl jen adresa instance reportingu potvrzená v R-Q10, pevně v kódu, ověřený certifikát;
- token jen v proměnných Netlify, v logu nikdy;
- obsah jen list Řádky exportu Controlling (zakázka, varianta, skupina, účet, náklad, cena, stav PD, ID dealu,
  objednatel a IČO), **bez e-mailů a jmen uživatelů** kalkulátoru;
- vypínač jen administrátor, výchozí vypnuto; každý běh v protokolu;
- žádná cesta zpět (reporting do kalkulátoru nic nepíše a nečte z něj).

## 5. Otázky pro správce reportingu (A. Mácová)

| # | Otázka | Proč |
|---|---|---|
| R-Q1 | ID společnosti (`accounting`) a název ETL vlákna nebo jobu | parametry volání |
| R-Q2 | Kdo vygeneruje token a s jakou rolí; platnost tokenu | proměnná Netlify, obnova |
| R-Q3 | Jaké období posílat: zamčené varianty za běžný a minulý rok? jen vyhrané (PD won)? | filtr exportu |
| R-Q4 | Limity API: velikost souboru, počet volání, tvar chybové odpovědi | plný přepis × přírůstky |
| R-Q5 | Čeká `/etl/run` na dokončení, nebo vrací hned? Jak zjistit výsledek? | protokol a hlášení chyb |
| R-Q6 | Je k dispozici testovací databáze / soubor pro testengscalc? | test bez zásahu do ostrých reportů |
| R-Q7 | Mapování: zakázka → D_DIM_?, nákladová skupina → D_ACCOUNT (účty Helios), OCK/PROJ, řada CZ/zahraniční | ETL vlákno, dimenze předem |
| R-Q8 | Formát: CSV ze stávajícího exportu (středník, desetinná čárka, UTF-8 s BOM) stačí? | beze změny struktury |
| R-Q9 | Verze reportingu (agent uvádí 3.1–3.5.2) — má všechny popsané funkce API? | |
| R-Q10 | Adresa instance: dokumentace uvádí `report.reporting.cz`, firemní reporty běží na `helios.reporting.cz` — na kterou volat API? | pevná adresa v kódu |

A. Mácová píše (17. 12.), že sama víc ověřit nestihne. Otázky proto jdou přes ni správci nebo dodavateli reportingu.

## 6. Kroky

| Krok | Obsah | Kdo | Závisí na |
|---|---|---|---|
| R0 | Ruční pokus: controlling nahraje stávající CSV export (Nastavení → Controlling) do reportingu, správce napíše ETL vlákno | J. V. + správce | R-Q1, R-Q7, R-Q8, R-Q10 |
| R1 | Kód: `reporting_nocni.mjs`, vypínač, protokol, simulátor API reportingu pro testy (jako simulátor Pipedrive), testy s pojistkou | vlákno dávky | karta meze, R0 |
| R2 | Testengscalc → testovací vlákno reportingu, plné kolo (bezpečnostní mez) + mutace serveru | vlákno dávky | R-Q6 |
| R3 | engscalc: proměnné Netlify, zapnout vypínač, první noc ověřit protokol a report | J. V. | karta J. V. do main |

Odhad R1 + R2: M (1–2 dny). Plné kolo je povinné, protože jde o bezpečnostní mez.
