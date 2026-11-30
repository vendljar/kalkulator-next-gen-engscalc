# STAV kola 70, část A — plné kolo před main (stupeň 3), TESTOVÁNÍ 4 bez Pipedrive (27. 11. 2026)

- **Sezení:** TESTOVÁNÍ 4 (`kalkulator-testovani`, session_018mwHQHn8gkmk4ksTXk6caP).
- **Kandidát:** `origin/test` = **694ddeef** (v26.11.3), na testengscalc nasazeno (`/api/zdravi` 26.11.3). **Main:** 4e69c27 (v24.11.7), předek kandidáta, `/api/zdravi` 24.11.7.
- **Zadání:** `podklady/kola/ZADANI_PLNE_KOLO_PRED_MAIN_2026-11-27.md` (větev `claude/plne-kolo-zadani`), §4 A1–A12 + doplněk Fable k A4.
- **Weby:** main jen ČTENÍ (přihlášení a GET). Zápis na test: souhlas J. V. přímo v tomto sezení (25. 11.: „se zápisy na testu souhlasím vždy a v jakémkoliv rozsahu“), jen zakázky TEST.
- **Nástroje:** balíček K49 / `run_kolo57.sh` v gitu nejsou (kolo 57 je nepushnulo), proto náhrada: worktree T (694ddee) a M (4e69c27), `build.py` bez zvýšení verze,
  export TEST zakázek z testu (jen čtení, mimo repo) a výpočet obou kódů nad stejnými daty kopií `porovnani_sada.js` s režimem „data“ (jen v sezení, mimo repo).
- **Bez cen a osobních údajů.** Mutace nespouštím (běží v Actions).

## Průběh (průběžně doplňováno)

| bod | stav | výsledek |
|---|---|---|
| A1 sestavení a weby | ✅ | viz níže |
| A2 kalkulace T × Mt | ✅ | 478 variant / 452 zakázek; staré: 0 rozdílů ceny; nové: jen ER / #775 |
| A3 porovnání sestavení main × kandidát | ✅ | 395 kalkulací, 395 očekávaných, 0 neočekávaných (seznam d77ca6a8) |
| A4 dotisk starých odeslaných nabídek | ✅ / rozhodnout | Word 4 jazyky: rozdíl jen RP (64) a DT (1) → K70-I3; DE/FR před × po TX bajt po bajtu stejné; dialog slovníku 1× na dotisk → K70-N1 (text) |
| A5 nová nabídka (rozdíly pro J. V.) | ✅ | V1, V2, V4 (TX), #800/#815, #767, ER podle dávek; V6 v náhledu podkladů; V5 jen se šablonou CN v19 (na testu není) |
| A6 nová kalkulace (rozdíly pro J. V.) | ✅ | 12 nových: řádky jen ER #757/#758/#761 a #775 (+1 ATYP projekce, viz níže) |
| A7 SoD, plná moc, objednávka PROJ | ✅ | SoD / SoD PROJ: jen datum „ze dne“ (DT); plná moc shodná; objednávka PROJ: jen odstup před podpisem (PP #791) |
| A8 krycí listy | ✅ | datum „25.11.2026“ (#804 TX); řádek Jiné odchylky v KL PROJ; stará odeslaná PROJ: jinak beze změny |
| A9 tok Word / zámek, fuzz, víc šachet, víc zákazníků | ✅ (automat) | harnessy a sady v A12 zelené: zámek / prodáno (`test_vs_zamek`, `overit_vz_zamek`, `test_prodano_zamek` …), Word (`test_vs_docx_v17`, `test_k16_proj_word`, `test_np_nahled_word`), fuzz `test_fuzz_invarianty.js`, víc šachet `*_vs_*` (19), víc zákazníků `*_vz_*` (25). Balíček K49 není v gitu → ruční část A9 jen přes A4/A10 naživo |
| A10 kontroly před odesláním | ✅ / info | jen PROJ → jen SoD PROJ, OCK → jen SoD realizace; #801 jedna hláška; „kombinovaná“ v datech nevznikne (K63-I2) |
| A11 připomínky | ✅ | neplatné značky 400, akce správce 403; záloha bez snímků a značek |
| A12 automat (sady, harnessy) | ✅ | `testovaci_kolo.sh --bez-mutaci` nad 694ddee: **VŠE ZELENÉ**, rc 0 (49 min). Sady 569 ✓ / 0 ✗ / 6 přeskočeno; hodiny +400 dní 466 ✓ / 0 ✗ / 1 přeskočeno; statické 12/12. Přeskočeno: `test.js` (Excel není v exportu), `overit_manual`, `overit_nabidka_proj_word`, `overit_prirucka_admin`, `overit_sablona`, `overit_sablony_online` (chybí KNG_PODKLADY). Upozornění: PREHLED.md neodpovídá stavu (obnovit `prehled_stavu.py`). Mutace v Actions. |

## Verdikt části A

**ZELENÁ s rozhodnutím J. V.** Nenašel jsem žádnou vadu ceny: staré kalkulace a odeslané nabídky mají 0 rozdílů ceny, A3 dalo 0 neočekávaných rozdílů a automat je VŠE ZELENÉ.
Před main musí J. V. rozhodnout:
- **K70-I3:** dotisk starých odeslaných nabídek s ruční nebo vlastní položkou se liší od originálu. Mění to jen RP, cena celkem je stejná.
- **K70-I5:** CN v19 mění pevný text i u dotisků.
- **CN v19 na main:** zveřejnit podle postupu níže, jinak se V5 ve Wordu na main neprojeví.

K70-N1 (dialog slovníku u každého cizojazyčného dotisku, nízká) main neblokuje.

**Rozdíly pro J. V. (A5 / A6), co uvidí na main po sloučení:**
- **Nová nabídka CN:**
  - **V1:** bez fotky není nadpis „Pohled na objekt z ulice:“.
  - **V2:** bez telefonu není „Tel:“.
  - **V4:** nové znění konečné splátky.
  - **V5:** se šablonou v19 záruka jako samostatný odstavec za kapitolou V.
  - **V6:** poznámky k ceně jako seznam a. b. c.
  - **#800:** šachta bez opláštění, blok jen typ.
  - **#815:** popisky „Compiled by:“ / „Zusammengestellt von:“ / „Établi par :“, DE „SCHACHTVERKLEIDUNG“.
  - **RP:** ruční položky.
  - **#804:** datum dd.mm.rrrr v krycích listech.
  - **KL PROJ:** řádek Jiné odchylky.
  - **SoD:** v příloze 1 „ze dne“ = den tisku (DT).
  - **Objednávka PROJ:** jen odstup před podpisem (PP).
- **Nová kalkulace (kalkVerze 2, ER):**
  - **#757:** řádek ENGINEERING.
  - **#761:** VÝSTUP ZE ZAMĚŘENÍ (množství).
  - **#758:** ceny příplatků s rezervou.
  - **#775:** u šachty bez opláštění plastové kotvy, cestovní náklady, čištění.
  - **9963:** cena řádku PŘIRÁŽKA ZA ATYP – PROJEKČNÍ A KOORDINAČNÍ PRÁCE +3,25 % (důsledek #761, viz rozbor níže).
- **Staré kalkulace:** beze změny ceny.
- **Dotisk starých odeslaných:**
  - **DE/FR:** před TX a po TX stejné.
  - **RP:** rozdíl dotisku (K70-I3).
  - **v19:** se šablonou v19 se mění vzhled a popisky (K70-I5).

## A4 opakování — nový kandidát a40abbbe (v27.11.2: #823 K70-N1, #824 K70-I3), 27. 11. odpoledne

Web testu `/api/zdravi` 27.11.2. Renderer: kód main 4e69c27 × a40abbb (sestavení prošlo), stejná data testu (452 zakázek), stejné šablony.

| část | výsledek |
|---|---|
| (a) kód main × a40abbb, šablona v18, 134 starých odeslaných variant | **CN CZ/EN/DE/FR: 1 / 134** = jen 9856 „Datum“ (den zámku 25. 11. místo data zakázky 23. 11.; DT, přijato K70-I4; originál byl vytištěn už s DT). **64 s ruční položkou: 0 rozdílů** (dřív 64). SoD CZ/EN/DE/FR 1 / 134 (9856 „ze dne“, DT). Nabídka PROJ 4 jazyky, SoD PROJ, plná moc: 0. Objednávka PROJ 10 / 134: jen odstup řádku „Datum / Podpis objednatele“ (PP #791, přijato). |
| (a) krycí list | 9502-K19T-C002: navíc jen řádek **„Ruční položky v ceně“** (RP N1, přijato) a tvar data dd.mm.rrrr (#804). |
| (b) a40abbb s v19 × s v18, staré odeslané CN | 474 / 536 dokumentů se liší, **4 druhy rozdílu, všechny přijaté (K70-I5)**: poznámky k ceně jako nadpis + seznam (4 jazyky), „Compiled by:“ / „Zusammengestellt von:“ / „Établi par :“, DE „SCHACHTVERKLEIDUNG“ (#815). **Částky: 0 změn; záruka: v žádném rozdílu** (zůstává v kapitole V.). Zbylých 62 jsou chybové případy (zakázka jen PROJ, cizí jazyk v Kč) — stejné s oběma šablonami. |
| (c) naživo dotisk 9961 CZ/EN/DE/FR (jen čtení, zamčená) | **Dialog slovníku se neukázal ani jednou** (K70-N1 opraveno). Text proti dotisku v26.11.3 se šablonou v18: jen rozdíly v19 z (b), nic jiného. |
| (d) nová nabídka s ruční položkou (TEST - 2026 - OPR - CN - 9971, kalkVerze 2, Word CZ a EN) | Tvar RP: řádek položky v technické specifikaci (Doplňkové konstrukce), v „I. CENOVÁ NABÍDKA“ rozpad výtahová šachta + položka + CENA CELKEM (součet sedí na korunu). V19: „Záruka: 60 měsíců“ samostatně za kapitolou V., poznámky jako seznam, „Vypracoval:“ / „Compiled by:“. EN tiskne český název položky (překlad nezadán — kontrola RP `rucniPolozkaCesky`, záměr). |
| porovnání sestavení main × a40abbb (`ocekavane_main_test_2026-11-27.txt` + `ocekavane_k70i3_2026-11-27.txt`) | **395 kalkulací, 395 očekávaných, 0 neočekávaných**, kontroly neprázdnosti 8 + 8, „JEN OČEKÁVANÉ ROZDÍLY“. |

**Verdikt A4 opakování: ZELENÁ.** K70-I3 a K70-N1 opraveny, žádný nový nález. Na testu přibyla zakázka 9971 (odeslaná, TEST).

## #805 — šablona nabídky PROJ na main (ověření 30. 11. 2026, ostrý web jen ČTENÍ)

Podnět: J. V. 30. 11. (přes koordinaci) — opravená čeština nahraná na main „jako v9“. Čteno přihlášením a GET `/api/sablony` (engscalc v24.11.7), nic se nezapisovalo ani neukládalo do repa.

| bod | očekáváno | stav na main |
|---|---|---|
| 1. platná čeština | otisk `25adbd5f985a734f` (= test v8) | **verze 7, otisk `2abd9a08d81b216e`** (zveřejněno 22. 11. 07:02), soubor „Sablona_NABIDKA_PROJ_**v9**.docx“, SHA-256 `8eb0157e…` = **původní soubor s překlepem**. Historie: nejnovější je v7, novější záznam není. |
| 2. EN / DE / FR | přiřazené k platné češtině, „aktuální“ | „aktuální“, v7 (otisky `ea80bb40…` / `5afad752…` / `9447ea0e…`), přiřazené k češtině v7 — tedy k verzi s překlepem. |
| 3. překlep | žádný „PROVDITELNOSTI“ | **překlep je tam dál** (`word/document.xml`: 1× „PROVDITELNOSTI“, 5× „STUDII PROVEDITELNOSTI“). |

- Kontrola testu (týž den): platná čeština v8 `25adbd5f985a734f` (#805), jazykové verze „aktuální“ k v8; ani na testu nepřibylo nic po 26. 11. Nahrání se tedy neuložilo nikde.
- Pravděpodobná záměna: „v9“ je **jméno souboru** šablony (Sablona_NABIDKA_PROJ_v9.docx), ne číslo verze v aplikaci; platná verze na main má právě tohle jméno, ale je to stará v7.
- **#805 na main NENÍ hotové.** Postup (STAV_KOLO66): test → Nastavení → Smlouvy / Šablony → Šablona cenové nabídky PROJ → Stáhnout .docx (v8, SHA-256 `3d0ade2f…`, 1 049 917 B) → main „Nahrát novou českou verzi…“ → zveřejnit → průvodce „Zveřejnit jazykové verze k platné češtině“ pro EN/DE/FR. Po zveřejnění má main ukázat verzi 8 s otiskem `25adbd5f985a734f`.

## Kopie zálohy na Disk z main 30. 11. (dotaz koordinace, ostrý web jen ČTENÍ) a #805 — pokusy

- **Stav záloh na serveru main nejde přečíst:** účet tohoto sezení pro engscalc nemá roli Administrátor. `GET /api/zaloha_vynuceno`
  (otisky, `kopieDisk`, `otiskStav`) i `/api/zaloha` vrací „K této akci je potřeba role: Administrátor“. Body 1–3 (záznam kopie, pokus 30. 11.,
  noční otisk 30. 11. 3:00) zjistí jen správce: Nastavení → Databáze.
- **Server neeviduje neúspěšné pokusy o kopii.** Záznam `kopieDisk` vzniká až po zápisu souboru a po kontrole hesla správce. Selhání před tím
  (výběr složky, právo, heslo) zůstane jen v hlášce v prohlížeči.
- **Šablony main (#805):** server nemá koncepty — šablona vzniká jen akcí „zveřejnit“, průvodce drží soubor v prohlížeči. Historie nabídky PROJ
  na main končí v7 (22. 11.); u žádného typu šablon není záznam po 22. 11. Nedokončený průvodce (bez posledního „Zveřejnit“) po sobě nic nenechá.
- **Rozbor kódu main 4e69c27, „Zkopírovat zálohu na Disk teď“** (`src/ui/online_ui.js` `onlineKopieDiskTed` → `kopieDiskProved`;
  server `netlify/functions/zaloha_vynuceno.mjs`):
  1. Zapisuje přes File System Access do **zapamatované složky v počítači** (IndexedDB). Na Disk se soubor dostane, jen když je to složka
     **Disku Google pro počítače**. Aplikace kontroluje **jen jméno** složky „_Zaloha Netlify DB“, ne umístění.
  2. Pořadí: sonda složky → právo zápisu → heslo správce → stažení **posledního nočního otisku** (`/api/zaloha?zdroj=nocni`). Když žádný
     za 7 dní není, stáhne aktuální stav. Pak zápis `otisk_main_<den otisku>_<HHMM pořízení otisku>.json.gz`, kontrola délky, záznam na server
     (`akce: kopie-disk` s heslem), `posledni_kopie_main.json`, úklid.
  3. Úspěch („Záloha zkopírována na Disk: …“) hlásí až po zápisu a po odpovědi serveru. Chyba se ukáže jako „Kopii zálohy na Disk se
     nepodařilo pořídit: …“. Špatné heslo: soubor otisku už je zapsaný, `posledni_kopie_main.json` ne.
  4. **Jméno souboru se odvozuje z nočního otisku, ne z dneška.** Když na main noční otisk po 24. 11. nevznikl, kopie 30. 11. zapíše znovu
     `otisk_main_2026-11-24_0300…` (přepíše stejný soubor) a `posledni_kopie_main.json` dostane jen nový čas `kdy`. Bez nočního otisku
     za 7 dní by soubor nesl dnešní den a čas.
  5. **Složka v počítači není na Disku** (stejné jméno, mimo Disk Google): kopie proběhne, server ji přijme a aplikace hlásí úspěch.
     **Na Disk nic nedojde.**
  6. **Povolení selže:** hláška „prohlížeč nepovolil zápis do složky … klikněte znovu, vyberte složku … a zápis povolte“, složka se zapomene.
     Zrušený výběr složky: „Kopie na Disk se nepořídila — složka nebyla vybrána.“ Zmizelá složka (#574): česká hláška a nový výběr.
     Jiná složka než „_Zaloha Netlify DB“: chyba před zápisem.

## Tlačítko „⚠ Zkopírovat zálohu na Disk teď“ v liště nic neukáže (hlášení J. V. 30. 11., návrh ID K70-N3)

**Příčina (kód main 4e69c27 = test 30.11.1, `onlineKopieDiskTed` a `kopieDiskProved` jsou stejné):**
- `onlineKopieDiskTed` (src/ui/online_ui.js) hlásí výsledek **jen přes `onlineZprava()`**, tedy zápisem do `ONLINE_STAV.hlaska`.
- Tu vykreslují jen přihlašovací překryv, karta Nastavení → Databáze, online panel a karta zakázky. **Lišta nahoře (`renderOnlineLista`) ji nevykresluje.**
- Tlačítko v liště se proto po kliknutí jen na chvíli zablokuje, pak **každé selhání skončí bez viditelné hlášky** a žlutý pruh zůstane. `kopieDiskCeka` se maže jen při úspěchu.
- Tichý konec nastane i u větví, které hlášku mají:
  - složka nevybrána nebo výběr zrušen;
  - prohlížeč bez `showDirectoryPicker`;
  - zamítnuté povolení (`requestPermission` → „denied“ bez dialogu prohlížeče);
  - výjimka „User activation is required“;
  - zmizelá složka (#574) a jakákoli chyba kopie.
- Dialog s heslem se ukáže, jen když se dojde až do `kopieDiskProved`. J. V. žádný dialog neviděl, takže kopie skončila **dřív**: složka, právo nebo výběr.
- Podmínka „už zkopírováno“ v ruční cestě není. `uloPravo(h, true)` (tiché) se volá jen v samočinné kopii po přihlášení, tlačítko volá `uloPravo(h, false)`.

**Ověřeno na testu** (Playwright, účet správce, tlačítko `#online-lista-kopie-disk`). Složka se podvrhla v prohlížeči, na server ani do složky se nic nezapsalo:

| případ | hláška v `ONLINE_STAV.hlaska` | vidět | pruh |
|---|---|---|---|
| zapamatovaná složka, právo „denied“ | ano | **ne** | zůstal |
| zapamatovaná složka, `requestPermission` vyhodí „User activation is required…“ | ano | **ne** | zůstal |
| bez složky, výběr zrušen | „Kopie na Disk se nepořídila — složka nebyla vybrána.“ | **ne** | zůstal |
| bez složky, prohlížeč bez `showDirectoryPicker` | „… neumí zapisovat do složky …“ | **ne** | zůstal |
| bez složky, skutečný výběr (headless) | „… složka nebyla vybrána.“ | **ne** | zůstal |
| kontrast: totéž tlačítko v Nastavení → Databáze | „… složka nebyla vybrána.“ | **ano** | — |

**Návrh opravy (rychlá cesta, nemění cenu ani dokument):**
1. Výsledek ručního `onlineKopieDiskTed` ukázat i mimo Nastavení: chybu i úspěch modálem `hlaska()` (src/ui/dialog.js), nejlépe vždy, když tlačítko nebylo stisknuto v otevřené kartě Databáze.
2. Při selhání přepsat `ONLINE_STAV.kopieDiskCeka = { duvod: 'chyba', text: <důvod> }`, aby lišta (title) a karta Databáze ukázaly poslední důvod.
3. Test: klik na `#online-lista-kopie-disk` se zamítnutým právem, se zrušeným výběrem a bez pickeru musí ukázat `#dlg` s důvodem. Pojistka: na 4e69c27 test selže (žádný `#dlg`), po opravě projde.

**Co může J. V. udělat hned:** otevřít Nastavení → Databáze a kliknout na „Zkopírovat zálohu na Disk teď“ tam. Hláška s důvodem se pak ukáže.
Při zamítnutém právu se složka po prvním neúspěchu zapomene, takže druhý klik nabídne výběr složky „_Zaloha Netlify DB“.

## Šablony test × main (30. 11. 2026, GET /api/sablony na obou webech, jen čtení)

Číslo verze je pořadí v historii každého webu, mezi weby se liší. O shodě rozhoduje otisk. Objednávka PROJ šablonu nemá, generuje ji kód.

| šablona | test | main | shoda |
|---|---|---|---|
| CN OCK CZ | v9, 27. 11. 08:40 UTC, `5c506bfcbc98c18e`, Sablona_NABIDKA_CN_v19.docx | v16, 30. 11. 11:34 UTC, `5c506bfcbc98c18e`, Sablona_NABIDKA_CN_v19.docx | ano |
| CN OCK EN | v8, 27. 11. 08:40 UTC, `7aa6300ac706a20c`, Sablona_NABIDKA_CN_v19_EN.docx | v9, 30. 11. 11:34 UTC, `7aa6300ac706a20c`, Sablona_NABIDKA_CN_v19_EN.docx | ano |
| CN OCK DE | v8, 27. 11. 08:40 UTC, `273a0cd029abffde`, Sablona_NABIDKA_CN_v19_DE.docx | v9, 30. 11. 11:34 UTC, `273a0cd029abffde`, Sablona_NABIDKA_CN_v19_DE.docx | ano |
| CN OCK FR | v8, 27. 11. 08:40 UTC, `16af05f01026e776`, Sablona_NABIDKA_CN_v19_FR.docx | v7, 30. 11. 11:34 UTC, `16af05f01026e776`, Sablona_NABIDKA_CN_v19_FR.docx | ano |
| nabídka PROJ CZ | v8, 26. 11. 11:33 UTC, `25adbd5f985a734f`, Sablona_NABIDKA_PROJ_v9.docx | v7, 22. 11. 07:02 UTC, `2abd9a08d81b216e`, Sablona_NABIDKA_PROJ_v9.docx | **NE** |
| nabídka PROJ EN | v7, 26. 11. 11:34 UTC, `ea80bb4058f493ba`, Sablona_NABIDKA_PROJ_v9_EN.docx | v7, 22. 11. 07:03 UTC, `ea80bb4058f493ba`, Sablona_NABIDKA_PROJ_v9_EN.docx | ano |
| nabídka PROJ DE | v7, 26. 11. 11:34 UTC, `5afad752bcf71618`, Sablona_NABIDKA_PROJ_v9_DE.docx | v7, 22. 11. 07:03 UTC, `5afad752bcf71618`, Sablona_NABIDKA_PROJ_v9_DE.docx | ano |
| nabídka PROJ FR | v7, 26. 11. 11:34 UTC, `9447ea0e0141013c`, Sablona_NABIDKA_PROJ_v9_FR.docx | v7, 22. 11. 07:03 UTC, `9447ea0e0141013c`, Sablona_NABIDKA_PROJ_v9_FR.docx | ano |
| SoD realizace CZ | v5, 18. 11. 13:36 UTC, `4e61337e0502f22c`, Sablona_SOD_REALIZACE_v6.docx | v4, 22. 11. 07:00 UTC, `4e61337e0502f22c`, Sablona_SOD_REALIZACE_v6.docx | ano |
| SoD realizace EN | v3, 18. 11. 13:36 UTC, `f7623039f36bf859`, Sablona_SOD_REALIZACE_v6_EN.docx | v2, 22. 11. 07:01 UTC, `f7623039f36bf859`, Sablona_SOD_REALIZACE_v6_EN.docx | ano |
| SoD realizace DE | v3, 18. 11. 13:36 UTC, `83edf559234f1f29`, Sablona_SOD_REALIZACE_v6_DE.docx | v2, 22. 11. 07:01 UTC, `83edf559234f1f29`, Sablona_SOD_REALIZACE_v6_DE.docx | ano |
| SoD realizace FR | v3, 18. 11. 13:36 UTC, `fced5556ad4d20d4`, Sablona_SOD_REALIZACE_v6_FR.docx | v2, 22. 11. 07:01 UTC, `fced5556ad4d20d4`, Sablona_SOD_REALIZACE_v6_FR.docx | ano |
| SoD projekce CZ | v3, 21. 10. 13:12 UTC, `6fed289dd9609a0d`, Sablona_SOD_PROJEKCE_v4.docx | v4, 18. 11. 12:03 UTC, `6fed289dd9609a0d`, Sablona_SOD_PROJEKCE_v4.docx | ano |
| SoD projekce EN | v1, 25. 11. 09:04 UTC, `587b2ad22049712c`, Sablona_SOD_PROJEKCE_v4_EN.docx | v2, 18. 11. 12:03 UTC, `587b2ad22049712c`, Sablona_SOD_PROJEKCE_v4_EN.docx | ano |
| SoD projekce DE | v1, 25. 11. 09:04 UTC, `8640937bec60dcab`, Sablona_SOD_PROJEKCE_v4_DE.docx | v2, 18. 11. 12:03 UTC, `8640937bec60dcab`, Sablona_SOD_PROJEKCE_v4_DE.docx | ano |
| SoD projekce FR | v1, 25. 11. 09:05 UTC, `cc1e8c571de2b1ef`, Sablona_SOD_PROJEKCE_v4_FR.docx | v2, 18. 11. 12:03 UTC, `cc1e8c571de2b1ef`, Sablona_SOD_PROJEKCE_v4_FR.docx | ano |
| plná moc | v2, 18. 11. 13:30 UTC, `154dc0c128e104c5`, Sablona_PLNA_MOC.docx | v1, 14. 08. 23:14 UTC, `154dc0c128e104c5`, Sablona_PLNA_MOC.docx | ano |

- **CN OCK v19 na main JE:** zveřejněno 30. 11. 11:34 UTC.
  - Čeština main v16, otisk `5c506bfcbc98c18e`.
  - EN v9 `7aa6300ac706a20c`, DE v9 `273a0cd029abffde`, FR v7 `16af05f01026e776`.
  - Jazykové verze jsou „aktuální k cz v16“. Otisky i velikosti jsou stejné jako na testu; liší se jen čísla verzí.
- **Jediný rozdíl: nabídka PROJ CZ (#805).**
  - Main má v7 `2abd9a08d81b216e`, soubor s překlepem.
  - EN/DE/FR jsou na obou webech stejné; na main jsou přiřazené k cz v7.

**Doplněk 30. 11. 11:49 UTC — #805 na main ZVEŘEJNĚNO a ověřeno (GET):**
- Čeština nabídky PROJ main **v8**, otisk `25adbd5f985a734f`, 1 049 917 B, SHA-256 `3d0ade2f…` (= soubor z testu).
- „PROVDITELNOSTI“ 0×, „STUDII PROVEDITELNOSTI“ 6×.
- EN/DE/FR „aktuální k cz v8“.
- Jméno souboru zůstalo `Sablona_NABIDKA_PROJ_v9.docx` (pravidlo nového jména tentokrát nedodrženo; jen jméno, obsah správný).
- **Test a main mají teď u všech šablon stejné otisky.**

**Co nahrát z testu na main:**

| šablona | soubor z testu | velikost | otisk po zveřejnění na main | potom |
|---|---|---|---|---|
| nabídka PROJ CZ | test → Nastavení → Smlouvy / Šablony → Šablona cenové nabídky PROJ → Stáhnout .docx (test v8); **před nahráním přejmenovat na `Sablona_NABIDKA_PROJ_v10.docx`** (pravidlo J. V. 30. 11.) | 1 049 917 B | `25adbd5f985a734f` | Průvodce „Zveřejnit jazykové verze k platné češtině“: EN/DE/FR beze změny souboru (otisky `ea80bb40…` / `5afad752…` / `9447ea0e…`), stav „aktuální k cz“ nové verze. |

Otisk aplikace počítá obsah, ne jméno souboru, takže přejmenování otisk nezmění.

## CN OCK v19 na main v30.11.1 — kontrola šablon a vygenerované nabídky (30. 11. 2026, ostrý web jen ČTENÍ)

- `/api/zdravi` engscalc = **30.11.1**; `origin/main` = 44638b5. Na engscalc se nic netisklo, neukládalo ani nezamykalo (jen přihlášení a GET).
- **Platné šablony na main.** Staženo do scratchpadu, do repa ne:

| jazyk | main | stav jazykové verze | SHA-256 souboru proti CN v19 z testu (oddíl výše) |
|---|---|---|---|
| CZ | v16, 30. 11. 11:34 UTC, `5c506bfcbc98c18e`, Sablona_NABIDKA_CN_v19.docx | — | `d53324b1…` **shoda bajt po bajtu** |
| EN | v9, `7aa6300ac706a20c`, …_v19_EN.docx | aktuální z v16 | `61687789…` **shoda** |
| DE | v9, `273a0cd029abffde`, …_v19_DE.docx | aktuální z v16 | `6e38590c…` **shoda** |
| FR | v7, `16af05f01026e776`, …_v19_FR.docx | aktuální z v16 | `9fbcd724…` **shoda** |

- **Vygenerované nabídky** (kód main 44638b5, `dokumentVygeneruj`, stažené šablony; TEST zakázky z dat testu, Word document + záhlaví + zápatí):
  - **TEST - 2026 - OPR - CN - 9965** (nová, neodeslaná): CZ/EN/DE/FR **0 značek `{{…}}`** (ani `NAB_ZARUKA*`). Záruka **jednou**, jako samostatný řádek
    mezi kapitolou V. a VI.: „Záruka: 60 měsíců“ / „Warranty: 60 months“ / „Gewährleistung: 60 Monate“ / „Garantie: 60 mois“. V textu kapitoly V. záruka není.
  - **TEST - 2026 - OPR - CN - 9961** (odeslaná 25. 11., dotisk): CZ/EN/DE/FR **0 značek**. Záruka **jednou**, v textu kapitoly V. jako u originálu;
    samostatný řádek prázdný a nevytiskne se.
- **Výsledek: OK**, bez nálezu.

## #840 (Fable 2 k S2) — šachta 2+ s profilem mimo katalog v ostrých datech (30. 11. 2026, engscalc jen ČTENÍ)

- **Data:** engscalc v30.11.1, `GET /api/zakazky` (rejstřík + každá zakázka; čtení smí každý přihlášený, účet sezení má roli Obchodník). **74 zakázek**, uloženo jen ve scratchpadu.
- **Kód:** integrace v30.11.6 **26cca09**: `zakazkaSachtyZadani` (netlify/lib/zakazka_kontrola.mjs) a `profilyNezname` + `importZakazka` z jeho jádra.
  Postup jako v uložení: přeskočí se varianty zamčené v uložené verzi, kontroluje se každá šachta. Ověřeno nad importovanou i surovou zakázkou.
- **Výsledek: 0 zakázek, 0 variant** s nezamčenou variantou, kde má některá šachta 2+ profil mimo katalog nebo bez rozměru.
  - Šachtu 2+ má v ostrých datech jediná zakázka: **2026 - OPR - CN - 0441** (1 varianta, 2 šachty).
  - Ta je **zamčená** (odeslaná), takže ji kontrola S2 při uložení nehlídá. Profily obou jejích šachet jsou navíc v katalogu.
- **Pojistka proti prázdné kontrole:** podvržený rozměr 999x999 / 9 mm u profilů šachty 2 té zakázky skript najde (5 profilů).
- **Závěr:** S2 po nasazení do main **žádnou existující zakázku neznemožní uložit**.

## A1 — sestavení a weby

- `build.py` (KNG_NEZVYSOVAT_VERZI=1) nad 694ddee a 4e69c27: obě sestavení projdou. **Web testu = sestavení kandidáta, web main = sestavení main** bajt po bajtu
  (liší se jen značka data sestavení `BUILD_DATUM_ZNACKA`: test 2026-11-26, main 2026-11-25).
- **Vypínače:** test i main `viceSachet: true`, `viceZakazniku: true`. Na main je zapnul J. V. 25. 11. 2026 15:17 (PREDAVKA.md uvádí „víc šachet vypnuto“) → K70-I1.
- **Šablony (platné verze, otisk souboru):**

| šablona | test | main | |
|---|---|---|---|
| CN OCK CZ / EN / DE / FR | `Sablona_NABIDKA_CN_v18*` | totéž | **stejné otisky** (číslo verze v historii se liší) |
| nabídka PROJ CZ | v8 `25adbd5f985a734f` (#805 oprava překlepu, kolo 66) | v7 `2abd9a08d81b216e` | **liší se** — #805 čeká na zveřejnění na main (J. V.) |
| nabídka PROJ EN / DE / FR | `ea80bb40…` / `5afad752…` / `9447ea0e…` | totéž | stejné |
| SoD realizace v6 CZ/EN/DE/FR, SoD projekce v4 CZ/EN/DE/FR, plná moc | | | stejné otisky |

  **CN v19 na testu není** (doplněk Fable k A4 a): platná je CN v18 se stejným otiskem jako main. Úprava CN pro V5/V6 (zadání §0.4) tedy na testu není → K70-I2.
- Ceník: `/api/cenik` (GET) na obou webech vrací 404 — ceník se porovná v A2 přes data zakázek (každá nese vlastní ceník).

## A2 — kalkulace kandidát × main kód nad daty testu

- **Data:** 452 zakázek TEST z databáze testu (čtení přes API, 27. 11. ráno; uloženo mimo repo), **478 variant** — 134 starých odeslaných, 321 starých
  rozpracovaných, 11 nových odeslaných a 12 nových rozpracovaných („nová“ = příznak kalkVerze 2). Ceník: uložený v každé zakázce. Sada kola 57 (608) v gitu
  není; tohle je všechno TEST z databáze testu (K28/K29/K36 i pozdější kola). Mt = kód main (4e69c27) nad stejnými daty, T = kandidát.
- **Cena celkem:** rozdíl jen u **12 nových neodeslaných** kalkulací (kalkVerze 2) — ER / #775 / #766. **Staré kalkulace (455 variant) i odeslané: 0 rozdílů ceny.**
  Nové odeslané (11): cena stejná (bere se ze zámku).
- **Řádky nových kalkulací** (A6): ENGINEERING jen v T (12×, #757), VÝSTUP ZE ZAMĚŘENÍ množství (12×, #761), PLASTOVÉ KOTVY / CESTOVNÍ NÁKLADY / ČIŠTĚNÍ
  u šachty bez opláštění (3×, #775), ceny příplatků s rezervou (3 kalkulace s ATYP, #758), u jedné (9963) navíc cena řádku PŘIRÁŽKA ZA ATYP – PROJEKČNÍ
  A KOORDINAČNÍ PRÁCE (zřejmě důsledek #761 — výstup ze zaměření vždy 1 × v projekci; k ověření J. V.). Nic jiného.
- **Symboly a dokumenty:** viz A4, A5 a A7 (skutečné Wordy). Sada otisků navíc ukazuje nový prázdný symbol `NAB_ZARUKA` (V5) — šablony ho nemají, text se nemění.

## A4 / A5 / A7 — skutečné Wordy ze skutečných šablon, kód main × kandidát

Renderer (`dokumentVygeneruj` z jádra obou sestavení, stejné šablony stažené z testu; nabídka PROJ v původní verzi z main, aby se porovnal jen kód) nad
všemi 478 variantami: CN CZ/EN/DE/FR, SoD CZ/EN/DE/FR, plná moc, nabídka PROJ CZ/EN/DE/FR, SoD PROJ, objednávka PROJ — 7 170 dokumentů na stranu.

| skupina | dokument | rozdílné / celkem | co se liší |
|---|---|---|---|
| staré odeslané | CN CZ/EN/DE/FR | 65 / 134 | **64× RP** (ruční položky v technické specifikaci a cenovém bloku „… / CENA CELKEM“ — přesně zakázky s ruční položkou), **1× DT** (9856: datum nabídky = den zámku místo data zakázky) |
| staré odeslané | SoD CZ/EN/DE/FR | 1 / 134 | DT (9856 „ze dne“) |
| staré odeslané | objednávka PROJ | 10 / 134 | PP #791 (prázdný odstavec / odstup u podpisu) |
| staré odeslané | plná moc, nabídka PROJ, SoD PROJ | 0 | — |
| staré rozpracované | CN | 253 / 321 | DT (datum), V1 (bez „Pohled na objekt z ulice:“ bez fotky), V2 (bez prázdného „Tel:“), V4 (TX: „bude vystaven 3. konečný daňový doklad na zbývajících 10 % …“), RP (76) |
| staré rozpracované | SoD CZ (DE/EN/FR) | 253 / 321 | jen „Cenová nabídka … číslo … ze dne <datum>“ v příloze č. 1 (DT — datum nabídky = den tisku) |
| staré rozpracované | nabídka PROJ | 64 / 321 | DT (datum), V1 (bez „POHLED NA OBJEKT“ — K65-N2 opraveno), V2 (bez „Tel:“) |
| staré rozpracované | SoD PROJ | 63 / 321 | jen „… ze dne <datum>“ (DT) |
| nové | CN | 15 / 23 | navíc ER (Engineering, „ano“ u výstupu ze zaměření), #800 / #815 (šachta bez opláštění: blok opláštění jen typ, „materiály DP1“ bez věty o opláštění) |

**DT, RP, ER** jsou dávky, které jsou v testu, ale ne v main (kolo 57). Rozdíly mimo tyto dávky a TX / PD2 / PP / MD jsem nenašel.

### A4 naživo na testu (dotisk, Word)

- TEST - 2026 - OPR - CN - 9961 (víc šachet, různé příplatky po šachtách, odeslaná 25. 11.): dotisk **CZ, EN, DE, FR** na kandidátovi = **bajt po bajtu stejný
  `word/document.xml`** jako dotisk z kola 62 (v25.11.4, před PD2 a TX) — pořadí příplatků vráceno (#813, K65-N1 opraveno), DE/FR před × po TX shodné (Fable b).
- **Dialog „Dotisk se změněným slovníkem“** (Fable c): u EN, DE a FR se ukáže **jednou na každý dotisk** (opakovaný DE dotisk ho ukáže znovu), u CZ ne; text dokumentu
  po potvrzení beze změny (viz výše). Text dialogu je matoucí → K70-N1.
- **Šablona CN:** na testu je CN **v18** (otisk shodný s main); CN v19 na testu není (Fable a) → K70-I2.

## A11 — připomínky

- Obchodník (API): značky bez snímku → 400 „Značky … bez snímku je nelze uložit“; tvar „trojúhelník“ → 400; souřadnice mimo 0–1000 → 400; 21 značek → 400 „nejvýš 20“;
  akce správce (nastavení) → 403. Odeslání se značkami a zvětšení u správce ověřeno v kole 63 (P-0009).
- Záloha databáze (Stáhnout zálohu, správce): oddíl `pripominky` nese jen záznamy s příznakem `snimek: true` — **žádný obrázek ani značky**.

## Nálezy a informace (průběžně)

| ID | vážnost | cena | co |
|---|---|---|---|
| K70-N1 | nízká, **opraveno v27.11.2 (#823)** | ne | Dialog se ukáže u **každého** cizojazyčného dotisku každé nabídky odeslané před 26. 11. (#816 změnil otisk slovníku 218f8566 → 75f7a57f; TX přitom slibuje dotisk staré nabídky „bez upozornění na změnu slovníku“). Text se nemění. Dialog navíc píše „při odeslání: zveřejněná verze 1, teď: zveřejněná verze 1“ — slovník se změnil (otisk), ale číslo verze stejné; uživatel nepozná, co se změnilo. Navrhuji uvádět datum / „upravený slovník“ místo stejného čísla verze. |
| K70-I1 | info | ne | Main má vypínače víc šachet i víc zákazníků **zapnuté** (J. V. 25. 11. 15:17); PREDAVKA.md uvádí „víc šachet vypnuto“ — opravit předávku. |
| K70-I2 | info, **vyřešeno** | ne | (vyřešeno zveřejněním CN v19 na testu, viz níže) Na testu nebyla CN v19 (úprava šablony pro V5 / V6, zadání §0.4): V5 (záruka, symbol `NAB_ZARUKA`) se ve Wordu neprojeví; V6 ověřitelný jen online. |
| K70-I3 | **opraveno v27.11.2 (#824)**, J. V.: staré beze změny | ne | **Dotisk staré odeslané nabídky s ruční položkou se na kandidátovi liší od main** (64 ze 134 starých odeslaných variant v datech testu): RP (v24.11.6) při dotisku přidá ruční položky do specifikace a cenového bloku — záměr RP („Odeslaná nabídka se při dotisku vytiskne s ručními položkami“, J. V. 24. 11.). Zadání §2.3 ale chce dotisk znak po znaku jako main. Částky a zámek beze změny. Bisekce: mění to jen RP (7339a9e), viz oddíl níže; cena celkem stejná. Rozhodnout: přijmout (zapsat do očekávaných rozdílů), nebo dotisk zámků před RP vrátit na starý tvar. |
| K70-I5 | **přijato J. V. 27. 11.** (přijatý rozdíl dotisku) | ne | **CN v19 mění pevný text i u dotisku starých odeslaných nabídek** (dotisk bere platnou šablonu): poznámky k ceně jako seznam a. b. c. místo „a. … b. … c.“ v řádcích, DE nadpis „SCHACHTVERKLEIDUNG“, popisky „Compiled by:“ / „Zusammengestellt von:“ / „Établi par :“. Záruka zůstává správně v kapitole V. Požadavek „dotisk znak po znaku stejný jako dřív“ tak s v19 splnit nejde — leda by dotisk bral šablonu z razítka zámku. Rozhodnout: přijmout (jen vzhled a popisky), nebo dotisk se starou šablonou. |
| K70-I4 | info | ne | DT: SoD (realizace i PROJ) neodeslané zakázky nese v příloze č. 1 „ze dne <den tisku>“ místo data zakázky; u odeslané 9856 datum zámku. Záměr DT #745 (kolo 57). |

## A5 — nová neodeslaná nabídka (naživo na kandidátovi, nic se nezamklo)

- Kompletní náhled podkladů (vzhled Wordu): **V4** „… bude vystaven 3. konečný daňový doklad na zbývajících 10 % ceny díla bez DPH, k níž bude připočtena DPH
  v zákonné výši.“; **V6** „Poznámky k cenové nabídce:“ jako nadpis a seznam a. b. c.; **V5** „Záruka: 60 měsíců“ zatím v kapitole V (bez šablony CN v19 se symbol nepoužije).
  „Kompletní náhled a tisk nabídky“ (online tisk) má platební podmínky dál jako tabulku a poznámky k ceně nemá.
- Word (renderer, A4/A5 tabulka výše): V1, V2, V4, ER (Engineering, výstup ze zaměření „ano“), #800 a #815 (šachta bez opláštění: blok opláštění jen typ,
  „materiály DP1“), RP — vše jen u neodeslaných nabídek.

## A8 — krycí listy

- Main × kandidát (data krycího listu, stará odeslaná OCK 9501 a PROJ 9817): liší se **jen tvar data** („Dne“, „Datum podpisu smlouvy“: „2026-10-01“ → „01.10.2026“, #804 TX)
  a u PROJ nový řádek „Jiné odchylky oproti smluvnímu standardu“ (prázdný u staré zakázky). Způsob fakturace staré odeslané PROJ beze změny.
- Naživo: KL OCK 9961 a KL PROJ 9964 „Dne 25.11.2026“.

## A10 — kontroly před odesláním

- Tisk KL PROJ zakázky jen PROJ (9964): hlásí jen SoD PROJ; KL OCK (9961, PROJ vyřazená): jen SoD realizace (#802). „Kombinovaná“ zakázka s oběma SoD v datech
  vzniknout nemůže — strana s číslem OCK je vždy vedoucí (D6e), bez čísla se SoD nekontroluje (stejně jako K63-I2); větev kryje jen `src/test_pp_k61.js`.
- Uložení bez čísla a názvu: stránka Kalkulace zůstane, **jedna** hláška „Vyplňte v hlavičce…“ (#801, #812 — K63-I1 opraveno).
- #808: dotisk nad zakázkou otevřenou jen ke čtení se teď ukládá (9961: 5 nových záznamů tisku na serveru) — K62-N1 opraveno.

## A3 — porovnání sestavení main × kandidát

`nastroje/porovnej_sestaveni.sh 4e69c27 694ddee --ocekavane ocekavane_main_test_2026-11-27.txt` (seznam z `origin/claude/integrace-16-10` d77ca6a8):
**395 kalkulací, 395 rozdílných, 395 očekávaných, 0 neočekávaných**, kontroly neprázdnosti 8/8 na obou stranách (bez seznamu 395 neočekávaných — sada vidí každou změnu).
Surové ověření rozdílů jsem udělal na skutečných Wordech nad daty testu (A4 / A5 / A7 výše): každý rozdíl tam patří k DT, RP, ER, MD, PP, PD2 nebo TX.
Poznámka k seznamu: vzory `scenar:* *`, `k29:* *`, `vs:* *`, `proj:* *` … (ER) kryjí všechna pole včetně ceny — širší, než chce zadání §0.3; seznam také přijímá RP a DT
u odeslané fixtury (`fixtura:…odeslana_bez_otisku`), tedy rozdíl dotisku z K70-I3.

## K70-I3 — bisekce (pokyn koordinace 27. 11.)

Případ `TEST-2026-OPR-CN-9502-K19T-C002` (odeslaná 1. 10. 2026, vlastní položka oplášťování „Stříška nad vstupem na dvůr“, je v zámku v `sekce.oplasteni`),
CN CZ rendererem nad kódem jednotlivých commitů, stejná šablona v18 a stejná data:

| commit | co | text CN |
|---|---|---|
| 4e69c27 | main v24.11.7 | A |
| c89e872 | integrace v24.11.5 (předek RP) | A |
| **7339a9e** | **RP = v24.11.6** | **B** |
| 0d8a95f | ER v24.11.9 | B |
| 63d1d9e / 10b9bed / a9d8770 / 92761c9 / 694ddee | v25.11.3 / v25.11.6 / v26.11.1 / v26.11.2 / v26.11.3 | B |

- **Změnu přináší RP (7339a9e)**, žádná jiná dávka → K70-N2 nevzniká. RP **není** v main (7339a9e ani 19ad174 nejsou předky 4e69c27, main nemá
  `src/rucni_polozky.js` ani oddíl RP v CHANGELOG), proto main dotiskne starý tvar.
- Co přibude (B proti A): v technické specifikaci (blok opláštění) řádek „STŘÍŠKA NAD VSTUPEM NA DVŮR (POUZE U PRŮCHOZÍ EXTERIÉROVÉ ŠACHTY) – 1 ks“;
  v „I. CENOVÁ NABÍDKA“ rozpad na řádek výtahové šachty, řádek položky a „CENA CELKEM“. **Cena celkem je stejná** (main ji má
  i s položkou, jen ji neuvádí zvlášť). Částky ze zámku se nemění. Odeslaný originál (1. 10.) měl tvar A, dotisk na kandidátovi tedy vypadá jinak
  než originál. Odpovídá to záměru RP („odeslaná nabídka se při dotisku vytiskne s ručními položkami“).

## 9963 — rozbor řádku „PŘIRÁŽKA ZA ATYP – PROJEKČNÍ A KOORDINAČNÍ PRÁCE“ (pokyn koordinace 27. 11., jen čtení)

- **Vzorec** (engine.js, beze změny mezi main a testem): přirážka = sazba ATYP × součet nákladů řádků REŽIE, které se počítají; sazba 10 %.
- **Vstupy main × test** (stejná data, ceník uložený v zakázce): v režii se změnil **jen řádek VÝSTUP ZE ZAMĚŘENÍ PRO ZÁKAZNÍKA**, množství **0,5 → 1**
  (náklad řádku +100 %). Ostatní řádky režie (zaměření, dílenská dokumentace, statika, statika opláštění, režie kanceláře, stavbyvedoucí) stejné.
  Základ režie +3,25 %, přirážka ATYP (náklad i prodej) **+3,25 %**.
- **Příčina:** #761 (dřív #759), commit **02d18f5** „ER #757–#759: příznak nové kalkulace kalkVerze 2 …“: `(nova || z.vystupZamereni) ? 1 : 0.5`.
  Nová kalkulace má výstup ze zaměření vždy 1 ×. Bisekce po commitech ER v engine.js: bd775e8 = main, od 02d18f5 = test.
- **Jen nová kalkulace:** táž data s `kalkVerze` 1 dají na kandidátovi množství 0,5 a přirážku stejnou jako main. Z 12 nových neodeslaných
  kalkulací má ATYP jen 9963 (ostatní bez ATYP, 9961 je zamčená, cena ze zámku). Změna přirážky je tedy jen nepřímý důsledek #761, nic dalšího.

## Šablona CN v19 (TX #771 V5, V6, #815) — zveřejněno na TESTU (J. V. 27. 11. přes koordinaci; souhlas se zápisy na test dal J. V. v tomto sezení)

| krok | výsledek |
|---|---|
| zdroj | platné v18 z testu: CZ v8 / EN, DE, FR v7 (otisky shodné s main) |
| úprava (XML, podle `podklady/NAVOD_SABLONA_CN_TX.md`) | **V5:** za odstavec `{{KAP_V_KON}}` tři odstavce `{{NAB_ZARUKA_ZAC}}`, `{{NAB_ZARUKA}}`, `{{NAB_ZARUKA_KON}}` (značky ve stylu ostatních značek, prostřední ve formátu řádku `{{NAB_KAP_TERMINY}}`). **V6:** z odstavce „Poznámky k cenové nabídce:“ jen nadpis, tři body jako číslovaný seznam „a.“ (nové číslování v `numbering.xml`, písmena tučně, velikost jako dosud, odsazení 0,25″), bez ručních písmen a zarovnání; znění bodů beze změny (i v EN/DE/FR). **#815:** DE „SCHACHTAUSKLEIDUNG“ → „SCHACHTVERKLEIDUNG“; popisek „Compiled by:“, „Zusammengestellt von:“, „Établi par :“. Změněné části jen `word/document.xml` a `word/numbering.xml`, ostatní bajt po bajtu stejné. |
| průvodce šablon | jazyk česky 100 %, 130 symbolů, **přibylo NAB_ZARUKA, NAB_ZARUKA_KON, NAB_ZARUKA_ZAC, ubylo 0**, bez chyb a varování; EN/DE/FR bez varování |
| zveřejnění na testu | **čeština v9** `Sablona_NABIDKA_CN_v19.docx` otisk **5c506bfcbc98c18e**; **EN v8** `…_v19_EN.docx` **7aa6300ac706a20c**; **DE v8** `…_v19_DE.docx` **273a0cd029abffde**; **FR v8** `…_v19_FR.docx` **16af05f01026e776** — všechny „aktuální“ k v9, kontrola šablon 0 vad |
| nová nabídka (TEST - 2026 - OPR - CN - 9970, Word CZ a EN; renderer i CZ/EN/DE/FR u 9963, 9965, 9876) | „Záruka: 60 měsíců“ / „Warranty: 60 months“ / „Gewährleistung: 60 Monate“ / „Garantie: 60 mois“ jako **samostatný odstavec za kapitolou V.**, v kapitole V. **není**; poznámky k ceně = nadpis + seznam a. b. c.; popisky podle #815 |
| dotisk nabídky odeslané před TX (9961 CZ a DE naživo; 9501 renderer 4 jazyky) | záruka **zůstává v kapitole V.**, blok záruky se nevytiskne (značky zmizí) — beze změny. **Pevný text šablony se ale změní** i v dotisku: poznámky k ceně jako seznam (bez „a.“ v textu), DE „SCHACHTVERKLEIDUNG“, popisky Vypracoval → K70-I5 |

**Soubory pro J. V. na main — do repa NEULOŽENY** (firemní kontakt v těle a jména ve vlastnostech; `kontrola_udaju.py` by je odmítla). Postup pro main:
Test → Nastavení → Smlouvy / Šablony → Šablona cenové nabídky OCK → **Stáhnout .docx** (platná v9) a u jazyků „Stáhnout“ (EN/DE/FR v8) → na main „Nahrát novou českou verzi…“
(průvodce musí hlásit přibylo 3 / ubylo 0) a k ní nahrát EN/DE/FR. **Kdy:** až s verzí aplikace s dávkou TX (kandidát 694ddee a novější) — se starší aplikací
by symbol `{{NAB_ZARUKA}}` zůstal ve Wordu nevyplněný. Kontrolní údaje souborů:

| soubor | velikost | SHA-256 | otisk aplikace |
|---|---|---|---|
| Sablona_NABIDKA_CN_v19.docx | 443 779 B | `d53324b108184982271d4c6ac5d005d6e01a028085d0eea60a231016c6f29f6f` | 5c506bfcbc98c18e |
| Sablona_NABIDKA_CN_v19_EN.docx | 446 431 B | `6168778932ed1173f6334914cc9d71cd8a6620c7e0b3aca32d8d8105cf2517b7` | 7aa6300ac706a20c |
| Sablona_NABIDKA_CN_v19_DE.docx | 446 980 B | `6e38590c82a86e918c8974d357cce12a1d276be2b1d87f051d7693214c59b0aa` | 273a0cd029abffde |
| Sablona_NABIDKA_CN_v19_FR.docx | 447 598 B | `9fbcd724795beea4bfb08b0cf8fcae95f047f3fb0d1d041007fe83fabff31804` | 16af05f01026e776 |

Zdroj v18 (= main): CZ `ad31b5f0…` (443 503 B, otisk f090ef4717421caf), EN `2bd183f2…`, DE `6aee5b34…`, FR `8dd39c85…`. Návrat na testu: Historie → „Vrátit“ v8 / v7.
