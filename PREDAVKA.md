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
| `claude/nav-bc` | (dávka) | — | NAV-B/C #835 přepojení a odpojení; nejdřív návrh → FABLE 2 |
| `claude/z0-mereni` | (dávka) | — | Z0 #628 měření a plán (jen čtení), termín 1. 12. 11:00 |

Poradce: PORADCE FABLE 2 (session_018mwHQJmUWfLNgwYATATc51) od 30. 11.; PORADCE FABLE (…GoFdREZwhAUkf3sQ3) revize ukončil (BO), zůstává k dotazům.
Tagy: jen verze nasazená do `main` (HEAD), mezilehlé ne. Kontrola `python3 nastroje/release_odkaz.py --chybejici` (30. 11.: žádná).
Actions: #222 nad test v30.11.4 běží, další běh nad v30.11.5 ve frontě.

## Běžící dávky

NAV-B/C (#835) ve vlastní větvi; S2 sloučena v v30.11.6, BO v v30.11.7, MD2 v v30.11.8 (archiv `podklady/predavky/2026-11.md`).

### Dávka KLP (`claude/kl-pipedrive-opravy`, 1. 12. 2026) — předávka dávky

Nad integrací 292069d, verze nezvýšena, značka KLP. #844–#848 hotovo (roadmapa KLP). Poradce FABLE 2: části 1–3 SLOUČIT
(podmínka: zelené kolo se SHODOU). Commity: 7977ee0 (KL-N1, KL-N2), 0ada94f + b597fc8 (KL-I1: jen splátky PROJ; přepis
„CN-<id dealu>“ VRÁCEN — čeká na #850), c4f9f98 + 56271e5 (KL-I2, KL-I3, S1, N1), d4e16d7 (E: zástupci do tisku SoD,
B287), 3feba50 (test VZ k E; server zamkne údaje zákazníků, kteří nevyhráli), 3cf5f6b (N1 i s VYP), 8078792 + ab1f475 (sady KLP v mutacích, testy S1). Kolo nad ab1f475: sady 487/0, hodiny 487/0,
SHODA 401/401, mutace [KLP] 37/37; selhává jen kontrola verze (verze nezvýšena — stejně jako integrace 292069d).
- KL-N1: Prodáno u víc zákazníků i jen ke čtení (vzProdejStop). KL-N2: ZAMEK_PRODANO_SOD_POLE (seznam J. V.), plná moc
  a kontakt zákazníka po prodeji volné vždy, zástupci ZAK.zastupci do tisku SoD (ZAMEK_PRODANO_ZAK_VOLNE), otisk
  podkladu prodeje (karta „krycí list se od zápisu změnil“), VZ potvrzení hlásí prázdné SoD údaje vítěze.
- KL-I1: u zakázky jen PROJ se První/Druhá/Třetí splátka v dealu vymažou (`mazatProj`); splatnost se přepisovala už dřív.
- KL-I2 (B287): zápis prodeje po přepojení organizace na vítěze přepíše Kontakt smluvní/obchodní/technický, Druhého
  podepisujícího a Zmocnitele na osoby organizace vítěze (nenalezené / prázdné v KL = vymazat), person_id = smluvní
  kontakt; nenalezený → osoba dealu se NEmaže (C), varování. `netlify/lib/pd_kontakty_vitez.mjs`.
- KL-I3: příčina — náhled vázaný na objekt ZAK (výměna po uložení ho zahodila); teď soubor+varianta, věta a tlačítko
  „Načíst náhled zápisu“, u VZ náhled po zápisu organizace vítěze.
- **Pro NAV-B/C:** `pdProdejCnSedi` beze změny (přepis CN vrácen); `pd_navazani` / `pd_vazba` netknuté.
- Ruční zkouška (testovací sezení, dealy TEST 444–447): viz zpráva koordinaci.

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
