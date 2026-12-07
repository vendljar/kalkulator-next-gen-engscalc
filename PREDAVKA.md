# PREDAVKA — živý stav (4. 12. 2026 16:00)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | b044a32 | v2.12.5 | ostrý web; PIPEDRIVE_ZAPIS vypnutý; tag a release vydány |
| `test` | 4145f7d | v4.12.3 | = integrace; vše z 3. 12. a noci (KLP2/3, PN1, NZ, OP30, MD5, SM8, #862, #863, ZL, MAN); plné kolo 75 BEZ VADY (STAV_KOLO75 70e450b6 na claude/testovani-4), ceny 0 rozdílů |
| `claude/integrace-16-10` | v4.12.5 | v4.12.5 | + KLP2 v3.12.7, PN1 v3.12.8, NZ v3.12.9, KLP3 v3.12.10, OP30 v4.12.1, MD5 v4.12.2, SM8 v4.12.3, UR2 v4.12.4, PN2 v4.12.5; `main` je předkem |

Poradci: PORADCE FABLE 3 (session_018mwHQGuZ8wB8CRwadbAJfq), PORADCE FABLE 4 (session_018mwHQJfxsgWtuJxTuHQijC) — nearchivovat.
Testovací sezení TESTOVÁNÍ 4/5 nearchivovat. Kokpit: testovací a poradenská sezení se nezobrazují.

## Běžící dávky

Koordinace = session_01TMQ5bLDJuS5k5NWWYy7jLx. Kontext hlídat po KAŽDÉ události (4. 12. 15:30 proběhl souhrn bez předávky — chyba koordinace).

- **MT5** drobnosti a nástroje (session_018mwHQJq7JPHphDf475TCYq), ≈ 18:45: mutace PV S4 (pd_prodej, test_pv_597) nechycená → Actions test 4145f7d0 červené jen v mutace-server 7/8; testy SoD 0:00–1:00 SEČ při TZ=UTC; #871; Schvalování bez TEST (MD5 D1); název dealu; K75-I2 společný seznam očekávaných rozdílů pro main (`ocekavane_main_2026-12-06.txt`).
- **TESTOVÁNÍ 4** dověřuje naživo OP30, KLP2/3, MD5 409 na dealu „CN-458 TEST K70 s.r.o. -“ (≈ 16:25). K75-I3: webhook u dealu TEST 464 kalkulaci nezaložil.
- Každá dávka: revize Fable 3/4 → integrace → test → Actions do zelena.
- Známá vada testů: SoD testy padají 0:00–1:00 SEČ — kolo mimo tuto hodinu (opravuje MT5).

### Plán do pondělí 7. 12.

- So: sloučení MT5, UR2, PN2; Actions zelené vč. všech částí mutací.
- Ne dopoledne: plné kolo nad finálním testem; čtení ostrého webu (minMarze; žádné ostré číslo „TEST-“ — souhlas J. V. v testovacím sezení).
- **Ne večer: test → main** (J. V. 4. 12.), jen na jeho výslovné slovo; pak release_odkaz, NOVINKY, kolo po main.
- Po main J. V.: šablony CN v20 (`podklady/NAVOD_SABLONA_CN_NZ.md`), PROJ v10, SoD PROJ v5 z testu; tag, release, mazání větví. Pak smazat data TEST (test 9974/9975/9977/9985/9987/9988, dealy TEST 439–464), Z4a, #730.

### Dávka MT5 — drobnosti (`claude/mt5-drobnosti` nad integrací cec39f7, 4. 12. 2026)

- Zadání koordinace (session_01TMQ5bLDJuS5k5NWWYy7jLx); verze nezvýšena, CHANGELOG „## MT5“.
- #873 PV S4: test chyby Pipedrive při čtení (scénář simulátoru `odmitnutiCteni`) — mutace chycena, kód beze změny.
- #874 půlnoc: chyba byla v testech (aplikace tiskne pražský den správně); `test_mt2_pulnoc.mjs` pouští SoD sady
  v TZ=UTC ve 23:30 / 22:30 UTC; `overit_sod.mjs` posune hodiny i v prohlížeči.
- #871 kontrola `rucniPolozkaMustky` + poznámka v kalkulaci (cena beze změny, pravidel 57).
- #875 (MD5 D1) `/api/schvalovani` bez žádostí kalkulací TEST pro ne-administrátory.
- #876 (KLP3 P2) zápis odeslání/prodeje obnoví `pdDealNazev` (jen server; náhled a ověření fáze ne).
- Mutace: „D1:“ 21/21, „P2:“ 10/10, PV S4 chycena; kolo mutace serveru změněných 118/118.
- Kolo `--bez-mutaci --zmenene origin/test --proti origin/test` (16:00–16:55): porovnání SHODA 401/401; sady
  613/4 (prohlížeč 109/0), hodiny 504/4 — 2 příčiny: zadání 2 starších mutací (opraveno commitem po kole,
  `--kontrola` čistá, obě chycené) a `test_manual_vypocet.js` (vydaný manuál 4. vydání má k.pocet 56, jádro 57
  kvůli #871) → blokuje i mutace jádra. **Čeká na koordinaci:** nové vydání manuálu / obnova `cisla_vydani.json`.
- K75-I2 (doplněk koordinace): `podklady/porovnani/ocekavane_main_2026-12-06.txt` (NZ + #862), návod
  v `POROVNANI_SESTAVENI.md`; `--jen porovnani --proti origin/main` = 390 očekávaných, 0 neočekávaných.
- Lokálně potřeba: `node_modules/playwright` (symlink, necommitovat) a `dist/` pro `overit_sod.mjs` v půlnoční sadě (jinak INFO).

### Čeká na J. V.

- Před main: na ostrém webu ověřit, že je nastavená `minMarze` (SM8 I1), a že žádná ostrá kalkulace nemá číslo „TEST-…“ (MD5 D2).

Otázky průběžně v dialogu, každá s doporučenou variantou (J. V. 18. 11.). Od S6 je zdrojem evidence
(`python3 roadmapa/roadmapa.py --zive`, oddíl „čeká na: J. V.“, a `PREHLED.md`); tabulka níž je přechodná kopie.

| položka | doporučení | poznámka |
|---|---|---|
| Revize diffu S7 (`CLAUDE.md`, rozdělení PREDAVKA) | schválit | seznam přesunů níže |
| Nahrát skill `testovaci-procedura-kng` | podle `podklady/NAVRH_SKILL_TESTOVACI_PROCEDURA.md` | skill není v repu |
| Ruční zkouška víc zákazníků na testu (po sloučení integrace do test) | udělat | vypínač `viceZakazniku` zapíná jen administrátor |
| Ruční zkouška víc šachet na testu se ZAP; rozhodnutí o main | odloženo do 25. 11. | B0.1 „zatím ne“ |
| K40-N1 v testu: ověřit rozdíly cen main × test | J. V. sám (ID vady a popis dotčených kalkulací dodá koordinace) | rychlá cesta do test |
| Kdy sloučit test → main | spojit s rychlou cestou | zbytek po kole 49 |
| B1 pojistka jazyka SoD (K48-N1) | hotovo v C7 #615 (v18.11.7), čeká na sloučení | ruční zkouška na testu: nahrát SoD v5 DE, tisk DE |
| B4 obnova TEST sady (nástroj `test_sada_obnov.mjs`, podle `podklady/NAVOD_TEST_SADA_OBNOVA.md`) | udělat (kolega na testu) | kola běží nad kopií z 2. 11.; K39-I1 |
| B5 SoD projekce v4 v main | udělat (datový úkol J. V.) | main tiskne starší znění smlouvy |
| SoD v5 DE/EN do testu, CN v17 zveřejnit (test i main naráz) | udělat (kolega na testu; main J. V.) | bez toho smlouva DE/EN vyjde česky |
| Otázky k SoD v5: umístění řádků šachet, řádek slevy v rozpisu (doporučeno a), žluté tečky v realizaci, šum kontroly nevyplněných polí | rozhodnout | z integrace v12.11.6 |
| Apps Script kopie na Disk na testu | udělat (kolega) | bez něj otisky nejsou denní |
| Token Pipedrive na test; první zápis poznámky šachet a organizace (K40c N6) nad dealem TEST | udělat nebo odložit s datem | blokuje #510, #16 |
| K40c N5: zakázka bez autora dostane autora z relace prvního ukládajícího (B73) | zvážit nedoplňovat autora u existující zakázky | na později |
| Sazby skladebných můstků (K44-I1) | odložit s datem | sekce Můstky prázdná, cena se nekazí |
| Pole DIČ v Pipedrive | odložit (správce Pipedrive) | oprava firmy DIČ přeskakuje |
| GD #578 smlouva | odložit s datem | čeká na vzor smlouvy |
| Zefektivnění programu | start po sloučení do main | `podklady/PROMPT_KOORDINACE_ZEFEKTIVNENI_PROGRAMU.md` |
| Jmenovat kolegu s rolí administrátora | J. V. jmenuje | jen test |
| Netlify testengscalc: kontrola Deploys, když po pushi nenasadí | — | zaznamenáno 4. 11. |

## Trvalé pokyny mimo CLAUDE.md

- Kokpit (J. V. 2. 12.): testovací a poradenská sezení NEzobrazovat; jedna položka „Co se právě testuje“ (co běží, fronta, zbývající čas). Pole „Zbývá“ = vždy délka (≈ 1 h 20 min) + konec, ne čas ani pomlčka (kp.py hlídá).

- **Pipedrive (J. V. 23. 10., 3. a 4. 11.):** Make se pro proces kalkulátor ↔ Pipedrive nepoužívá a v ničem, co jde
  integrátorovi, se nezmiňuje (mluví se o „automatizacích v účtu“). Integraci API koordinuje J. V. v sezení
  „Pipedrive API integrace“ (session_01HpevFD8dLfB4Keo5veExeG); kód jde paralelní větví, slučuje koordinace.
  Kontrola: `git grep -n -i '\bmake\b' -- 'podklady/PIPEDRIVE_*'` nesmí najít nic. #553: podklad odeslán 4. 11.
  (`podklady/PIPEDRIVE_WEBHOOK_553.md`), čeká na pole „Vygenerovat nabídku“, „Odkaz na kalkulaci“ a automatizaci.
- **Víc šachet a víc zákazníků** jsou za vypínači správce (výchozí VYP; na main i testu zapnuto J. V. 25. 11.); klíč `funkce` je výjimkou zálohy (po obnově
  vypnuto). Stabilní API jádra VZ: `src/vice_zakazniku.js` a předávka VZ-E0 v `podklady/predavky/2026-11.md`.
- **Číslování:** roadmapa a meze B — další volná čísla podle `roadmapa/roadmap.json` a `BEZPECNOST_MEZE.md`
  (koordinace drží rezervu, např. B229). Roadmapa obsazená do #643 (#609/#610 `claude/sl-sod-sleva`, #613–#643 S6).

## Další krok

1. Koordinace zreviduje `claude/s7-podklady` a sloučí do integrace (konflikt v `PREDAVKA.md`: předávky dávek
   sloučených mezitím jdou do `podklady/predavky/2026-11.md`, živý stav sem).
2. J. V. nahraje skill `testovaci-procedura-kng`; skill `kalkulator-next-gen` zkrátit do 25 kB (návrh S7, mimo repo).
3. Rychlá cesta K40-N1 do `test` (nad integrací) → J. V. ověří rozdíly cen → do `main` jen na jeho pokyn se sloučením testu.
