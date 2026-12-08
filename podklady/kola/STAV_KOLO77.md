# STAV kola 77 — kolo po main: main-před v2.12.5 (b044a326) × main-po v7.12.2 (6dd182f5), 8. 12. 2026

- **Sezení:** TESTOVÁNÍ 5, větev `claude/testovani-5`.
- **Rozsah:** ostrý web engscalc **výhradně čtením**:
  - Přihlášení (POST `/api/prihlaseni`) a dál jen GET.
  - Prohlížečové harnessy blokovaly každý jiný požadavek. Zablokovalo se jen `POST /api/analytika`, které aplikace posílá sama.
  - Nic se nezakládalo, neukládalo ani netisklo. Pipedrive se nepoužil.
- **Účet sezení na main:** role Obchodník.
- **Verze:** engscalc `/api/zdravi` = **7.12.2**. Netlify bylo nasazené už při prvním dotazu.
- **Verdikt:** **ZELENÁ** pro nasazení 7.12.2.
  - 0 rozdílů ceny.
  - Rozdíly dokumentů jsou jen vědomé a jen u neodeslaných nabídek. Dotisky odeslaných jsou beze změny.
  - 1 nález K77-N1 existoval už před nasazením (A/B níže), nová verze ho nezpůsobila.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| 1. `/api/zdravi` engscalc | **OK** | `verze 7.12.2`, prostředí ostré |
| 2a. porovnání sestavení b044a326 × 6dd182f5, pevná sada (nástroj z main stromu) s `ocekavane_main_2026-12-06.txt` | **JEN OČEKÁVANÉ ROZDÍLY** | 401 kalkulací: 11 shodných, 390 rozdílných, **390 očekávaných, 0 neočekávaných** (stejně jako kolo 76). Kód 0. |
| 2b. export ostrých dat (jen GET), výpočet main-před × main-po | **0 rozdílů ceny** | Export: 81 zakázek, **107 variant**. Rozdíly: koncová cena 0, řádky kalkulace 0, výsledek jádra 0. Každá varianta se počítá se svým uloženým ceníkem. Sada otisků = `porovnani_sada.js` nad exportem: cena, řádky, symboly CN, Word CZ/EN/DE, náhledy, krycí list, specifikace, SoD CZ/EN/DE, SoD PROJ, Pipedrive, controlling, zámek. |
| 2c. ODESLANÉ (zamčené) varianty — dotisk | **OK, beze změny** | 72 zamčených variant: **72 shodných ve všech polích**. |
| 2d. neodeslané varianty | **jen vědomé rozdíly** | 35 neodeslaných, všech 35 rozdílných, **35 očekávaných, 0 neočekávaných**. Seznam pravidel pro ostrá data: scratchpad `k77_ocek_ostra.txt`, odvozený z `ocekavane_main_2026-12-06.txt`. Členění pod tabulkou. |
| 3a. žlutá lišta ZL #865 | **OK** | Rozpracovaná ostrá zakázka otevřená ke čtení: „✎ Rozpracovaná zakázka …“, tlačítka „Založit novou zakázku“ a „**Načíst existující zakázku**“. „Pokračovat“ chybí správně, cizí zakázka pro účet Obchodník. Kliknutí na „Načíst“ jsem neověřil: lištu překryl dialog K77-N1 a nechtěl jsem ho potvrdit ani zavřít. Okno Zakázky online kryje kolo 75 na testu. |
| 3b. kontroly před tiskem — 57 | **OK** | `kontrolyPravidla()` na engscalc = **57** |
| 3c. Nastavení — „5. vydání manuálu“ | **NEOVĚŘENO (K77-I2)** | Nastavení (role Obchodník) manuál výpočtu nezobrazuje. Ve zdrojích UI odkaz na manuál ani číslo vydání není (`manual_vypocet/` se do `dist` nesestavuje). V repu `manual_vypocet/cisla_vydani.json` = vydání **5**. |
| 3d. Schvalování bez TEST (#875) | **OK (role Obchodník)** | `GET /api/schvalovani`: 1 žádost, **0× „TEST“**. Záložka „Schvalování slev“ je pro Obchodníka skrytá. Pohled vedoucího jsem neověřil (účet sezení ho nemá). |

**Členění 35 rozdílů neodeslaných (2d):**

- Všech 35 má rozdíl v `sod-proj` = **#862** (věta o předání díla v datech SoD PROJ).
- Všech 35 má rozdíl v náhledu CZ/EN, kap. „VI. ZÁRUKA“ / „VII. PŘEDÁNÍ DÍLA“ = **NZ #869**.
- 9 variant má navíc změněné symboly ceny šachty, řádky dokumentu a Word = **NZ #869**, ruční položka v ceně šachty.
  - Ověřeno: je to přesně těch 9 neodeslaných variant, které mají ruční položku (`rucniPolozkyVysledku` > 0).
  - Koncová cena beze změny.
- 3 varianty mají navíc rozdíl v SoD CZ/EN/DE a v popisu náhledu = **RYCHLÁ #863** (popisek úvodní fotky místo nadpisu).
  - Ověřeno: jsou to přesně ty 3 neodeslané varianty zakázek s vyplněným popiskem.
  - Zamčené varianty týchž zakázek se nezměnily.
  - #863 v seznamu `ocekavane_main_2026-12-06.txt` chybí, viz **K77-I1**.

## Nálezy

### K77-N1 — otevření zakázky odkazem `?zakazka=` ji přepočítá vestavěným ceníkem místo platného (souběh)

- **Vážnost:** vysoká, protože hrozí špatná cena. Dopad na cenu: **ano**, ale jen když uživatel přepočet přijme a uloží.
- **Existovalo i před nasazením:** ano. A/B na stejných ostrých API (jen GET), stránka podvržená ze sestavení:
  - **v2.12.5:** dialog v **5 z 6** běhů;
  - **v7.12.2:** dialog v **5 z 6** běhů;
  - živý web 7.12.2: 5 z 6.
- **Kroky:**
  1. Nový prohlížeč (čistý localStorage), přihlášení.
  2. Otevřít `https://engscalc.netlify.app/?zakazka=<soubor rozpracované zakázky>`. Takový odkaz vrací webhook Pipedrive do dealu.
- **Co se stalo:**
  - Ve většině běhů vyskočí dialog „Ceník se od posledního uložení změnil — … přepočítala se na **novou verzi**. Změnilo se ~100 cen. Cena nabídky se tím snížila o …“.
  - U zkoušené zakázky šlo o pokles zhruba o čtyři pětiny ceny.
  - V okamžiku přepočtu je `ULO_PREPOCET.verze = null`: platný ceník (verze 38 od 24. 11.) ještě nebyl nasazený.
  - Po dialogu ceník varianty ≠ platný v38.
  - V běhu, kde se ceník stihne nasadit, dialog nevyskočí (`verze 38`).
  - Týž přepočet offline nad exportem s platným v38 dá u téže varianty **0 změn**.
- **Co se mělo stát:** přepočet rozpracovaných variant až nad nasazeným platným ceníkem (`onlineCenikNasadHned`, #733). Bez platného ceníku přepočet vůbec nespouštět.
- **Riziko:**
  - Primární tlačítko dialogu je „Počítat s dnešním ceníkem“.
  - Zakázka je sice otevřená ke čtení, ale kdo potom klikne „Pokračovat v rozpracované zakázce“, uloží ceny z vestavěného ceníku.
  - Nic jsem nepotvrzoval ani neukládal, takže to není ověřené až do uložení.
- **Doporučení:** dávka pro koordinaci. Místo: `onlineObnovPosledni` / `onlineOdkazZakazka`, `uloSrovnejSPlatnymCenikem` (`src/ui/online_ui.js`, `src/ui/uloziste_ui.js`).
- **Harness:** scratchpad `k77_ab.js` (A/B se stránkou z lokálního `dist`, ostrá API jen GET).

### K77-I1 — seznam `ocekavane_main_2026-12-06.txt` nepokrývá RYCHLOU #863

- Pevná sada nemá zakázku s vyplněným popiskem fotky, proto porovnání sestavení #863 nevidí.
- Na ostrých datech se #863 projevil u 3 neodeslaných variant (SoD a popis v náhledu).
- Návrh: doplnit do pevné sady fixturu s popiskem úvodní fotky a do seznamu pravidlo `sod,sod-en,sod-de,nahled-np-*/popis`.

### K77-I2 — „5. vydání manuálu“ v Nastavení

- Aplikace manuál výpočtu v Nastavení nezobrazuje, ani v kódu.
- Ověřit jde jen soubor `manual_vypocet/cisla_vydani.json` (vydání 5) a 57 kontrol v aplikaci.
- Jestli se má vydání zobrazovat v aplikaci, je otázka pro J. V.

## Úkoly a úklid

- Na engscalc nic nezůstalo, nic se nezapsalo.
- Export ostrých dat, ceník v38 a harnessy jsou jen ve scratchpadu sezení, ne v repu.
- Data TEST z kol 60–73 čekají na smazání podle dřívějších STAV.
