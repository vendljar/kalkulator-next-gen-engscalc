# PREDAVKA — živý stav (30. 11. 2026 večer)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | 44638b5 | v30.11.1 | ostrý web, nasazeno 30. 11. (J. V.); tag a release vydány; víc šachet i víc zákazníků ZAPNUTO |
| `test` | aa847d7 | v30.11.5 | + K70-N3 (v30.11.2), PD3 + NAV-A (v30.11.3), SJ (v30.11.4), PDE (v30.11.5); kola zelená, SHODA 395/395 |
| `claude/integrace-16-10` (integrace) | aa847d7+ | v30.11.5 | = test + dokumenty; `main` je předkem |
| `claude/z0-mereni` | (dávka) | — | Z0 #628 měření a plán (jen čtení), termín 1. 12. 11:00 |

Poradce: PORADCE FABLE 2 (session_018mwHQJmUWfLNgwYATATc51) od 30. 11.; PORADCE FABLE (…GoFdREZwhAUkf3sQ3) revize ukončil (BO), zůstává k dotazům.
Tagy: jen verze nasazená do `main` (HEAD), mezilehlé ne. Kontrola `python3 nastroje/release_odkaz.py --chybejici` (30. 11.: žádná).
Actions: #222 nad test v30.11.4 běží, další běh nad v30.11.5 ve frontě.

## Běžící dávky

KLP v2.12.2, FP v2.12.3, MD3 v2.12.4, KLP-doplněk v2.12.5; FO v1.12.4, Z1a-doplněk v1.12.5; HL v1.12.2, Z1a v1.12.3; S2 v30.11.6, BO v30.11.7, MD2 v30.11.8, NAV-B/C v1.12.1 (archiv `podklady/predavky/2026-11.md`).

### MD4 — `claude/md4-nastroje` nad 306db20 (2. 12. 2026), verzi přidělí koordinace

- **#856:** krok `build` kola sestaví i při chybě kontroly verze (krok červený); `spust_testy.sh --smoke` bez `dist/` = chyba;
  souhrn sad a řádek kola „Harnessy v prohlížeči: N celkem (…)“. Test `nastroje/test_kolo_verze_dist.sh` (statické).
- **Z1d (#628):** `testovaci_kolo.sh --bez-mutaci --zmenene origin/test` — mutace jen v souborech změněných proti
  merge-base + pracovní kopie (`KNG_MUTACE_ZMENENE`, `nastroje/mutace_cast.mjs`). Bez změny 0 mutací a kód 0, neznámý ref
  kód 2, „ZELENÁ ČÁST“. Testy `netlify/test_mutace_cast.mjs`, `nastroje/test_kolo_zmenene.sh`.
- **Návrh pro J. V. (nezapnuto):** týdenní běh celých mutací nad `test` v `testy.yml` —
  `schedule: - cron: '17 1 * * 1'` (po 2:17 SEČ) a v checkoutu `ref: ${{ github.event_name == 'schedule' && 'test' || '' }}`;
  plán běží jen z workflow na `main`, mění pravidlo 24. 9. (jen push do main a ručně) a čerpá minuty Actions.
- **#851 K72-N1:** protokol zápisu prodeje jen PROJ nese číslo PROJ (`pdProdejCisloVarianty`, jako #839). Test
  `netlify/test_pde_830_eur.mjs` 5a, mutace [MD4] 3. Na nic jiného v `pd_prodej` nesaženo (souběh s #850).
- **#858 MD4-N1** (bod 4 koordinace): VZ_ORG_KONTAKT a PD_VITEZ_KONTAKT_VETA = „Kontakty dealu přepíše zápis prodeje na osoby
  vítěze; chybí-li osoba v Pipedrive, doplňte ji ručně.“ Test `src/test_md4_n1_kontakt_veta.js`.
- Svěřené MD4-1, MD4-2. Stav kola a mutací: viz zpráva koordinaci a commit.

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
