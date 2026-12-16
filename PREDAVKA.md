# PREDAVKA — živý stav (8. 12. 2026 14:30 SEČ, koordinace v Claude Code Projects)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | 029d7df | v9.12.12 | ostrý web; nasazeno 16. 12. (pokyn J. V. na kartě, Actions Testy #244 nad 029d7df4 celé zelené); tag v9.12.12 + release vydány 16. 12. (J. V.); PIPEDRIVE_ZAPIS vypnutý |
| `test` | (viz integrace) | v9.12.13 | = integrace; v8.12.1 RYCHLÁ #878 (8. 12.) + v9.12.1 ZT #879/#881 + v9.12.2 UI #887 + v9.12.3 ZK849 #849 + v9.12.4 TS #886/#888/#889 + v9.12.5 OP30 #890 + v9.12.6 oprava testu + v9.12.7 ZL2 #898 + v9.12.8 PD #895 + v9.12.9 KK896 #896 + v9.12.10 UA1 #894 + v9.12.11 OBJP #897 s #893 + v9.12.12 UIX2 #900 + v9.12.13 KO885 #885 (9. 12., pokyn J. V.); v main je vše do v9.12.12, jen v test zůstává #885 (v9.12.13) |
| `claude/integrace-16-10` | (HEAD) | v9.12.13 | = test; `main` je předkem |

Poradci: PORADCE FABLE 3 (session_018mwHQGuZ8wB8CRwadbAJfq), PORADCE FABLE 4 (session_018mwHQJfxsgWtuJxTuHQijC) — nearchivovat.
Testovací sezení TESTOVÁNÍ 4/5 nearchivovat. Kokpit: testovací a poradenská sezení se nezobrazují.

## Běžící dávky

Koordinace od 8. 12. 2026 = projekt „Code - Kalkulator Next Gen“ v Claude Code Projects (dřív session_01TMQ5bLDJuS5k5NWWYy7jLx).
Každá dávka = vlákno projektu; větve dál `claude/…`. Kokpit: stejný artefakt https://claude.ai/artifact/LLLBVLxKcWDHhd8axapiU2.

- RYCHLÁ K77-N1 #878 (vysoká, cena): přepočet zakázky z odkazu `?zakazka=` před nasazením platného ceníku → rychlá cesta do test. Do opravy na ostrém webu dialog „Ceník se změnil… cena snížena“ NEpotvrzovat. Oprava hotová ve větvi `claude/project-thread-67ko5l` (8. 12.): `onlineOtevri` nasadí platný ceník hned u každé zakázky, `uloSrovnejSPlatnymCenikem` po přihlášení bez platné verze nepřepočítává; test `src/test_k77n1_odkaz_cenik.js` (pojistka 9 FAIL před opravou), mutace [K77] 6. Revize poradce OK (podmínka N1 — varování v liště — doplněna, a2c35deb), kolo zelené kromě kontroly verze. v8.12.1 v integraci a test (8. 12., pokyn J. V.); **ověřeno na testu 8. 12.** (`podklady/kola/STAV_TEST_878.md`: 0 přepočtů vestavěným ceníkem ze 103 otevření, správce i obchodník; drobný nález K878-I1 bez dopadu na cenu); čeká pokyn J. V. k main (s ní jde i ZT v9.12.1).
- UI #887 K79-UI1 (J. V. 9. 12., cena beze změny): seznam v okně Zakázky online viditelně posouvatelný (stálý posuvník, hlavička stojí, okno nepřetéká) + výpis „V základní ceně“ v příplatcích sbalený do řádku (volba J. V. na kartě). Větev `claude/project-thread-8bcdqh`; testy `overit_887_zakazky_online_posun.mjs` (před 10 FAIL), `overit_ock_cela_cesta.mjs` (f) (před 4 FAIL). Plechy u CN-TEST-09_12_2026 prověřeny čtením: v pořádku (snímek byl dřívější stav). v9.12.2 v integraci a test (pokyn J. V. 9. 12.), porovnání SHODA 403/403; do main s ostatními.
- RYCHLÁ #890 OP30-N1 (vysoká, bez dopadu na cenu): autor NOVÉ zakázky neviděl po tisku pruh „Opravit nabídku“ (OP30 #853) do F5 — odpověď uložení nevracela autora. Oprava ve větvi `claude/project-thread-fa3i9x` (9. 12.): `zakazky.mjs` vrací autor/autorJmeno, `onlineAutorZeServeru` je převezme; test v `netlify/test_op30_oprava.mjs` (pojistka 7 FAIL), mutace [OP30] OP30-N1 (4). Kolo: sady + prohlížeč + hodiny zelené, mutace změněných 28/28 + 186/186, porovnání SHODA 401/401, červená jen kontrola verze. **v9.12.5 v integraci a test** (9. 12., pokyn J. V. na kartě); do main jen na jeho pokyn. #891 a #892 J. V. uzavřel bez změny. Na ostrém webu do nasazení obchvat F5.
- UI #898 ZL2 (J. V. 9. 12., cena beze změny): „Načíst existující zakázku“ i v pruhu odeslané nabídky; v pruhu i ve žluté liště modré jen „Založit novou zakázku“. Větev `claude/project-thread-cb4vbe`, test `src/test_zl2_898_nacti_odeslana.js` (pojistka 5 FAIL), smoke.mjs kliká obnovu podle textu. **v9.12.7 v integraci a test** (pokyn J. V. na kartě); do main s ostatními.
- ZT #879 + #881 zrychlení testů: v9.12.1 v integraci a test (9. 12., pokyn J. V.); do main půjde spolu s #878. Před main pustit hodiny ručně (Actions „Testy“ na `test`) — týdenní běh J. V. nezapnul. Předávka dávky v `podklady/predavky/2026-12.md`.
- ZK849 #849 další zákazník v Pipedrive = v9.12.3 v integraci a test (9. 12., pokyn J. V. kartou): po odeslání nabídky dalšímu zákazníkovi náhled a po potvrzení založení organizace (IČO) a osob KL v Pipedrive; záchrana v náhledu prodeje. Mez B288 (P11 schváleno 9. 12.), zkouška na testu OK (deal TEST 456). Kolo nad integrací v9.12.1 zelené, porovnání SHODA 403/403. Do main s ostatními na pokyn J. V. Úklid TEST: osoby Pipedrive 2950/2951, zákazník B v TEST-9995. Navazuje #885 KO885.
- Šablona CN v20 #880 na test (TESTOVÁNÍ 6, `claude/testovani-6`, čeká na souhlas J. V. se zápisem), pak J. V. na main spolu s PROJ v10 a SoD PROJ v5.
- Kontroly ostrého webu jen čtením dělá testovací sezení (J. V. 7. 12.). TESTOVÁNÍ 4 (76 %) a 5 (78 %) jsou plné → další testy TESTOVÁNÍ 6 nebo nové.
- #895 PDR1 (J. V. 9. 12., cena beze změny): zakázka bez čísla OPR/OVP nezapíše do Pipedrive nic — náhled obě strany jen pro informaci, odeslání i Prodáno 409; s číslem beze změny. v9.12.8 v integraci a test (pokyn J. V. 9. 12. na kartě), kolo ZELENÁ ČÁST, porovnání SHODA. Předávka dávky: větev `claude/project-thread-426u0o`.
- #896 KK896 (J. V. 9. 12., cena beze změny): jméno, telefon a e-mail kontaktu v krycím listu volné i hned po tisku CN (i než se zámek uloží); firma a IČO beze změny. v9.12.9 v integraci a test (pokyn J. V. 9. 12. na kartě), kolo ZELENÁ ČÁST, porovnání SHODA. Větev `claude/project-thread-ibx3w4`.
- OBJP #897 (J. V. 9. 12., náhledy v1–v4 odsouhlaseny, cena beze změny): šablona objednávky PROJ (tisk i Word) bez sloupců Označení a C. cena, zkratka v nadpisu činnosti, Místo určení jen adresa, čísla vpravo, vzdušnější odstupy, rámeček Celkem Kč odsazený i na začátku strany; název firmy černě ve všech tiscích; termín zaměření malými (nabídka, SoD, objednávka). S ním #893 OBJ (bez záhlaví prohlížeče, Projednání/Kolaudace/Geodet). Větev `claude/project-thread-6wuq6s`, test `src/test_897_objednavka_tisk.js` (pojistka 13 FAIL), mutace [OBJP] 6, zlatá sada VS přegenerována (jen sod). Porovnání: 400 očekávaných (`podklady/porovnani/ocekavane_897_2026-12-09.txt`). v9.12.11 v integraci a test (pokyn J. V. 9. 12.); do main s během testů před main (karta J. V.).
- UI #894 UA1 (J. V. 9. 12., varianta A na kartě, cena beze změny): tlačítko „Úkoly N“ za jménem v liště administrátora (schválení slev a výjimek, nepřečtené připomínky, Pipedrive – nepřeneseno, zálohy), panel s prokliky, „Nic nečeká“; adminovi nahrazuje tlačítka Připomínky a PN, kopie na Disk zůstává. Větev `claude/project-thread-48zavy`, test `src/test_ukoly_admin.js` (pojistka), harness `overit_ukoly_admin.mjs`, mutace [UA1] 15. Kolo: mutace změněných 45/45 + 132/132, porovnání SHODA 403/403, sady zelené po doplnění `/api/schvalovani` do 3 harnessů. v9.12.10 v integraci a test (pokyn J. V. 9. 12. na kartě); do main s ostatními.
- #885 KO885 (J. V. 9. 12., cena beze změny): změněná kontaktní osoba zákazníka dealu → Pipedrive po náhledu a potvrzení (osoba pod organizací dealu, účastník dealu, hlavní osoba jen zaškrtnutím a s e-mailem i telefonem, pole kontaktů). v9.12.13 v integraci a test (pokyn J. V. 9. 12.), porovnání SHODA. Neověřeno proti skutečnému Pipedrive: /api/v1/deals/{id}/participants — zkouška s dealem TEST jen se souhlasem J. V. ve vlákně. Větev `claude/project-thread-799eq0`.
- Každá dávka: revize Fable 3/4 → integrace → test → Actions do zelena.
- TS #886/#888/#889 (J. V. 9. 12., vlákno „#886 TS“, cena beze změny): #886 seznam po překreslení ukazuje uloženou hodnotu, „— nevyplněno —“ = ruční pomlčka a ruční položka #869 se do takového řádku propíše (karty J. V.); #888 ✕ vlastního řádku na řádku; #889 vlastní řádek na konec kterékoli sekce (Word přes RP_KOTVY, jinak DALŠÍ UJEDNÁNÍ). Revize (Opus 5.5) N1–N6 zapracované, reálná CN v20 CZ/EN/DE/FR ověřena čtením z testu. v9.12.4 v integraci a test (pokyn J. V. 9. 12.), porovnání SHODA 403/403; do main s ostatními.

### Čeká na J. V.

- Po main: šablony CN v20 #880 (`podklady/NAVOD_SABLONA_CN_NZ.md`), PROJ v10, SoD PROJ v5 z testu; smazat sloučené větve (Actions). Tag a release v9.12.12 hotové (16. 12.).
- Pipedrive na main (#730): webhook ověřen 8. 12. (K75-I3, deal TEST 464; příčinou byla podmínka automatizace na deal 432). Zbývá schválit mez PN2 a v den spuštění C5 = zrušit/nahradit podmínku 432, pak C3–C9.
- Pak úklid dat TEST (test 9974/9975/9977/9985/9987/9988/9989/9990/9996/9998/9999, karta „TEST K76 Zkušební s.r.o.“, dealy TEST 439–464), Z4a.
- NÁVRH ATA; PDF Doprava a přesun hmot (OCK); #630/#643. #629 jen v roadmapě (9.–11. 12.).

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
