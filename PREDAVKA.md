# PREDAVKA — živý stav (16. 12. 2026 11:50 SEČ, koordinace v Claude Code Projects)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | 5e150d6 | v17.12.2 | ostrý web; 17. 12. 9:23 fast-forward z v16.12.2 na test na pokyn J. V. (karta), engscalc hlásí 17.12.2; přidává #902, #883/#884, #172, #907/#908, #913, #914, #915, #922, #921, #916 (+#919, #920), #923 kroky 1–2; kolo před main `podklady/kola/STAV_KOLO83.md` (Actions #248 zelené, SHODA 1103/1103, webhook shoda, 83 ostrých zakázek bez rozdílu ceny); NOVINKY.md 16.12.2 → 17.12.2; release v17.12.2 odkazem J. V.; čeká nahrání šablon SoD PROJ v6 (CZ/EN/DE/FR) a realizace v7 EN/DE/FR; PIPEDRIVE_ZAPIS vypnutý |
| `test` | (merge) | v21.12.4 | v21.12.1 SA7 + v21.12.2 #923 UIX4 krok 3 + v21.12.3 #935 HPR1 + v21.12.4 #915 doplněk (Otevřít v Přehledu, karta J. V. 21. 12.); dříve: main + v17.12.3 #932 SOD7 (kontrola šablony nevaruje u záměrně vyřazených symbolů PROJ) + v17.12.4 #929 UIX5 (křížek k zavření informačních lišt) + v17.12.5 #933 (vedoucí vidí ozubené kolo Nastavení a Controlling); karty J. V. 17. 12. | + v17.12.7 #931 SCHV2 (další rozhodnutí o slevě v témže okně se uloží; karta J. V. 17. 12.; v17.12.6 drží #928 SA6)
| `claude/integrace-16-10` | (HEAD) | v21.12.4 | = test + podklady (21. 12. #915 doplněk dorovnal i SA7 v21.12.1 z testu); = test + podklady (dorovnáno 17. 12. merge test → integrace po #933); `main` je předkem |

Poradci: PORADCE FABLE 3 (session_018mwHQGuZ8wB8CRwadbAJfq), PORADCE FABLE 4 (session_018mwHQJfxsgWtuJxTuHQijC) — nearchivovat.
Testovací sezení TESTOVÁNÍ 4/5 nearchivovat. Kokpit: testovací a poradenská sezení se nezobrazují.

## Běžící dávky

Koordinace od 8. 12. 2026 = projekt „Code - Kalkulator Next Gen“ v Claude Code Projects (dřív session_01TMQ5bLDJuS5k5NWWYy7jLx).
Každá dávka = vlákno projektu; větve dál `claude/…`. Kokpit: stejný artefakt https://claude.ai/artifact/LLLBVLxKcWDHhd8axapiU2.

- AN1 #922 = **v16.12.10 v integraci a test** (16. 12., karta J. V.): Analytika — Vývoj po měsících podle vybraného uživatele; čas nad kalkulacemi od nasazení i po účtech (jen administrátor, bez informačního textu). Kolo ZELENÁ ČÁST, SHODA 403/403. Větev `claude/project-thread-ocvuwv`. Do main jen na pokyn J. V.
- ZL3 #915 = **v16.12.9 v integraci a test** (16. 12., karta J. V.): po otevření zakázky z okna Zakázky online (i složka, soubor) se okno přepne na Kalkulaci PROJ (OVP / jen PROJ) nebo Kalkulaci OCK; Pokračovat v rozpracované jen ze Zákazníků, Přehledu, Ceníku, Schvalování. Kolo ZELENÁ ČÁST, SHODA 403/403. Větev `claude/project-thread-patwdx`. Do main jen na pokyn J. V.
- SCHV1 #914 = **v16.12.8 v integraci a test** (16. 12., karta J. V.): schválení / zamítnutí slevy se uloží hned i nad zakázkou jen ke čtení, neuložené se v okně vrátí s hláškou, odznak Úkoly se přepočte. Kolo ZELENÁ ČÁST, SHODA 403/403. Větev `claude/project-thread-sm7pqf`. Do main jen na pokyn J. V. Schválení u 2026-OVP-CN-0376 na ostrém webu zopakovat po nasazení.
- PRIH1 #913 = **v16.12.7 v integraci a test** (16. 12., karta J. V.): jiný účet po přihlášení = Kalkulace OCK a čisté okno (bez kroků Zpět, cizí záloha smazaná), odhlášení čistí okno. Kolo ZELENÁ ČÁST, SHODA 403/403. Větev `claude/project-thread-rk3qeo`. Do main jen na pokyn J. V.
- SA4 #907 + #908 = **v16.12.6 v integraci a test** (16. 12., karta J. V. po revizi poradcem SLOUČIT): #907 GET zakázky nevrací `pdDealNazev`; #908 osoba jiné organizace i bez organizace jde do dealu jen po volbě u řádku (karta Kontakty do Pipedrive). Kolo nad v16.12.4 ZELENÁ ČÁST, SHODA 403/403. Do main jen na pokyn J. V.
- Šablona CN v20 #880 na test (TESTOVÁNÍ 6, `claude/testovani-6`, čeká na souhlas J. V. se zápisem), pak J. V. na main spolu s PROJ v10 a SoD PROJ v5.
- **V main v9.12.12 (16. 12.):** #878 K77-N1, #879/#881 ZT, #887, #849, #886/#888/#889, #890, oprava testu, #898, #895, #896, #894, #897 + #893, #900 — předávky přesunuty do `podklady/predavky/2026-12.md`. **V main v16.12.2 (16. 12.):** #885, #899, #901.
- Kontroly ostrého webu jen čtením dělá testovací sezení (J. V. 7. 12.). TESTOVÁNÍ 4 (76 %) a 5 (78 %) jsou plné → další testy TESTOVÁNÍ 6 nebo nové.
- #885 KO885 (J. V. 9. 12., cena beze změny): změněná kontaktní osoba zákazníka dealu → Pipedrive po náhledu a potvrzení (osoba pod organizací dealu, účastník dealu, hlavní osoba jen zaškrtnutím a s e-mailem i telefonem, pole kontaktů). v9.12.13 v integraci a test (pokyn J. V. 9. 12.), porovnání SHODA. Neověřeno proti skutečnému Pipedrive: /api/v1/deals/{id}/participants — zkouška s dealem TEST jen se souhlasem J. V. ve vlákně. Větev `claude/project-thread-799eq0`.
- #883 K878-I1 + #884 (16. 12., cena beze změny): správce vidí varování o čekání na platný ceník i vedle hlášky zálohy na Disk (`online_ui.js`); porovnání sestavení má pole `docx-foto-*` / `proj-docx-foto-*` s nadpisem fotky ve Wordu (popisek #863). Kolo dávky zelené, porovnání 403/403 SHODA. Větev `claude/project-thread-uswgwv`; v16.12.4 v integraci a test (karta J. V. 16. 12.), čeká na main.
- Každá dávka: revize Fable 3/4 → integrace → test → Actions do zelena.
- #628 Z1d (16. 12., větev `claude/project-thread-yb4f40`): mutace jen změněných souborů ověřeny (jádro 107/107, server 137/137 proti origin/main), mapa chycení obnovena z Actions Testy #246; v integraci od 16. 12. (bc92e3cc, karta J. V.), do test s další dávkou.

### Čeká na J. V.

- Tag a release v9.12.12 hotové (16. 12.); popis releasu prázdný — příště ho doplní Claude sám, mazání sloučených větví spustí Claude (J. V. 16. 12., dávka #903; zápis z vlákna 16. 12. zastavila ochrana sezení). Šablony CN v20, PROJ v10, SoD PROJ v5 na main zveřejněny 8. 12.
- Pipedrive na main (#730): webhook ověřen 8. 12. (K75-I3, deal TEST 464; příčinou byla podmínka automatizace na deal 432). Zbývá schválit mez PN2 a v den spuštění C5 = zrušit/nahradit podmínku 432, pak C3–C9.
- Pak úklid dat TEST (test 9974/9975/9977/9985/9987/9988/9989/9990/9996/9998/9999, karta „TEST K76 Zkušební s.r.o.“, dealy TEST 439–464), Z4a.
- NÁVRH ATA; PDF Doprava a přesun hmot (OCK). #629 jen v roadmapě (9.–11. 12.).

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

- **Od 16. 12. 2026 (J. V.):** kódová dávka po kartě J. V. rovnou do `test` (integrace jen podklady a velké změny, test se do ní dorovnává); UIX a drobné opravy jen zkrácené kolo (~15 min, bez mutací), plné kolo s mutacemi jednou nad testem před main. Pravidla v `CLAUDE.md` (Větve, Testy).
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
