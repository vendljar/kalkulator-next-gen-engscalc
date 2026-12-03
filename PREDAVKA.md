# PREDAVKA — živý stav (3. 12. 2026 dopoledne)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | b044a32 | v2.12.5 | ostrý web, nasazeno 3. 12. (J. V. „slouč do main“), engscalc /api/zdravi 2.12.5 ověřeno; PIPEDRIVE_ZAPIS na main vypnutý (zapnout s #850 a #857); tag v2.12.5 vydá J. V. |
| `test` | b044a32 | v2.12.5 | = main; kolo 74 plné kolo nabídek ZELENÉ (0 rozdílů cen/dokumentů), kolo 73 KLP ZELENÉ s výhradami K73-N1 #858, K73-N2 #859 |
| `claude/integrace-16-10` (integrace) | test+ | v3.12.2 | + MD4 (#856, Z1d, #851, #860) v3.12.1, #850 číslo z dealu v3.12.2 (Fable 2 SLOUČIT; N1/N2 oprava podle J. V.); `main` je předkem |
| `claude/navrh-pn` | a451ead | — | návrh #857 PN, Fable 2 PLÁN OK (U1–U4 do zadání PN1) |

Poradce: PORADCE FABLE 2 (session_018mwHQJmUWfLNgwYATATc51), kontext ~74 % — pro další revize nový poradce. Kokpit: testovací a poradenská sezení se nezobrazují.
Tagy: jen verze nasazená do `main` (HEAD). Kontrola `python3 nastroje/release_odkaz.py --chybejici`.

## Běžící dávky

#850 v3.12.2, MD4 v3.12.1; KLP v2.12.2, FP v2.12.3, MD3 v2.12.4, KLP-doplněk v2.12.5; FO v1.12.4, Z1a-doplněk v1.12.5; HL v1.12.2, Z1a v1.12.3; S2 v30.11.6, BO v30.11.7, MD2 v30.11.8, NAV-B/C v1.12.1 (archiv `podklady/predavky/2026-11.md`).

## Dávka KLP2 (`claude/klp2` nad d6066766 = v3.12.2, 3. 12. 2026, verzi přidělí koordinace)

- Hotovo s pojistkami: #850 N1/N2 (`cdVznikText`, zakazka_kontrola — číslo z dealu jen správce vazby, kopie `….N`
  nikdo), NAV-B (neodeslaná s číslem z dealu na jiný deal = 409 s radou, bez štítku), N3 (věta webhooku o jiném
  prostředí, kód `jineProstredi`), #858 K73-N1 (přepis kontaktů i při „shoda“, `pdKontaktyVitezShoda`).
  Roadmapa #867 (850-doplněk), #858 → koordinace. Meze: BEZPECNOST_MEZE oddíl KLP2, revize B287.
- #859 K73-N2 hotovo (J. V. varianta a): potvrzení čte pole jako KL (`vzKlSdilena`), `sodDphRezim` pole zákazníka.
  Harness `overit_klp2_ridici.mjs`. Rozbor `podklady/navrhy/KLP2_ROZBOR_KL_POLE_2026-12-03.md`.
- Kolo 4 nad 46cd72ee (`--bez-mutaci --zmenene origin/claude/integrace-16-10 --proti origin/test`): ZELENÁ ČÁST — sady 606/0,
  hodiny 497/0, prohlížeč 109/0 (5 přeskočeno KNG_PODKLADY), mutace jádro 151/151, server 356/356, statické 15/15,
  porovnání SHODA 401/401 (bez --ocekavane). Kolo 3 našlo 3 nechycené mutace ([NAVBC] C, [VZ E2] ×2) → testy zpřísněny;
  test_mutace_mapa nedědí KNG_MUTACE_ZMENENE. Zpráva koordinaci odeslána; čeká revize Fable a sloučení.

## Dávka OP30 #853 (`claude/op30-oprava-tisku` nad `claude/klp2`, 3. 12. 2026, verzi přidělí koordinace)

- Hotovo: oprava odeslané nabídky autorem do 30 min od PRVNÍHO tisku (čas serveru `zamek.prijato`, tisk lhůtu
  neprodlouží; ne prodaná, ne po SoD; jedno odemčení s důvodem; číslo zůstává). Stopa `odemceni[]` (op30, lhutaOd,
  kopie zámku) píše server. Pruh „Opravit nabídku — zbývá N min“ + varování J. V. Pipedrive: náhled a Word znovu,
  poznámka „Opraveno v lhůtě 30 min“, smaže se jen Word nahraný kalkulátorem (mez **B290 ke schválení J. V.**).
- Návrh `podklady/navrhy/NAVRH_OP30_2026-12-03.md` (otázky O1–O3). Testy `netlify/test_op30_oprava.mjs` 45/45,
  `src/test_op30_zamek.js` 31/31 (pojistka: nad klp2 selžou); mutace [OP30] server 17/17, jádro 9/9.
- Nález mimo OP30: `netlify/test_vsd_pd_poznamka.mjs` padá 4× už na `claude/klp2` (pravidlo TEST čte deal při
  uložení → výpadek Pipedrive = 502 místo uložení s varováním). Hlášeno koordinaci.
- Kolo `--bez-mutaci --proti origin/test` (bez integrace, KLP2 v ní ještě není): sady 606/2 (2 = předem padající
  `test_vsd_pd_poznamka`, `test_vz_poznamka`, stejně na čisté klp2), hodiny 497/2 (tytéž), prohlížeč 109/0
  (5 přeskočeno KNG_PODKLADY), statické 15/15; porovnání proti test 390 rozdílů jen `sod-proj` (= #862 v testu,
  větev ho nemá); **proti `origin/claude/klp2` SHODA 401/401**. Zkušební sloučení integrace: konflikty jen
  CHANGELOG, manual/obsah.json, roadmap.json.
- Další krok: revize poradce; po KLP2 v integraci sloučit integraci a zopakovat kolo `--proti origin/test`.

## Čeká na J. V.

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
| DP #573 termín DPZ, dotazy obchodu D1–D8, T1 | rozhodnout | obsah v artefaktu dotazů |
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
