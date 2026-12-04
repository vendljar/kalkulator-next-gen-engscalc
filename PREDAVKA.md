# PREDAVKA — živý stav (4. 12. 2026 16:00)

Jen živý stav: větve a verze, běžící dávky, co čeká na J. V., další krok. Nejvýš 15 kB (krok `staticke`).
Předávky dávek: `podklady/predavky/RRRR-MM.md` (nejnovější nahoře). Rozhodnutí J. V.: `podklady/ROZHODNUTI_LOG.md`.
Svěřená rozhodnutí: `podklady/SVERENA_ROZHODNUTI.md`. Pravidla: `CLAUDE.md`.

## Větve a verze

| větev | commit | verze | poznámka |
|---|---|---|---|
| `main` | b044a32 | v2.12.5 | ostrý web; PIPEDRIVE_ZAPIS vypnutý; tag a release vydány |
| `test` | 4145f7d | v4.12.3 | = integrace; vše z 3. 12. a noci (KLP2/3, PN1, NZ, OP30, MD5, SM8, #862, #863, ZL, MAN); plné kolo 75 BEZ VADY (STAV_KOLO75 70e450b6 na claude/testovani-4), ceny 0 rozdílů |
| `claude/integrace-16-10` | v4.12.4 | v4.12.4 | + KLP2 v3.12.7, PN1 v3.12.8, NZ v3.12.9, KLP3 v3.12.10, OP30 v4.12.1, MD5 v4.12.2, SM8 v4.12.3, UR2 v4.12.4; `main` je předkem |

Poradci: PORADCE FABLE 3 (session_018mwHQGuZ8wB8CRwadbAJfq), PORADCE FABLE 4 (session_018mwHQJfxsgWtuJxTuHQijC) — nearchivovat.
Testovací sezení TESTOVÁNÍ 4/5 nearchivovat. Kokpit: testovací a poradenská sezení se nezobrazují.

## Běžící dávky

Koordinace = session_01TMQ5bLDJuS5k5NWWYy7jLx. Kontext hlídat po KAŽDÉ události (4. 12. 15:30 proběhl souhrn bez předávky — chyba koordinace).

- **MT5** drobnosti a nástroje (session_018mwHQJq7JPHphDf475TCYq), ≈ 18:45: mutace PV S4 (pd_prodej, test_pv_597) nechycená → Actions test 4145f7d0 červené jen v mutace-server 7/8; testy SoD 0:00–1:00 SEČ při TZ=UTC; #871; Schvalování bez TEST (MD5 D1); název dealu; K75-I2 společný seznam očekávaných rozdílů pro main (`ocekavane_main_2026-12-06.txt`).
- **PN2 #870** okno Nepřeneseno, volba, filtr, Dohrát (session_018mwHQFXkSPyT81gLra927i), ≈ 23:45; podmínka Pipedrive na main (#730).
- **TESTOVÁNÍ 4** dověřuje naživo OP30, KLP2/3, MD5 409 na dealu „CN-458 TEST K70 s.r.o. -“ (≈ 16:25). K75-I3: webhook u dealu TEST 464 kalkulaci nezaložil.
- Každá dávka: revize Fable 3/4 → integrace → test → Actions do zelena.
- Známá vada testů: SoD testy padají 0:00–1:00 SEČ — kolo mimo tuto hodinu (opravuje MT5).

### Plán do pondělí 7. 12.

- So: sloučení MT5, UR2, PN2; Actions zelené vč. všech částí mutací.
- Ne dopoledne: plné kolo nad finálním testem; čtení ostrého webu (minMarze; žádné ostré číslo „TEST-“ — souhlas J. V. v testovacím sezení).
- **Ne večer: test → main** (J. V. 4. 12.), jen na jeho výslovné slovo; pak release_odkaz, NOVINKY, kolo po main.
- Po main J. V.: šablony CN v20 (`podklady/NAVOD_SABLONA_CN_NZ.md`), PROJ v10, SoD PROJ v5 z testu; tag, release, mazání větví. Pak smazat data TEST (test 9974/9975/9977/9985/9987/9988, dealy TEST 439–464), Z4a, #730.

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

## Dávka PN2 #870 (sezení dávky, 4. 12. 2026)

- Větev `claude/pn2-nepreneseno-ui` nad integrací v4.12.3 (cec39f7); verze nezvýšena. Stav: HOTOVO, čeká na revizi
  poradce a sloučení koordinací. Kolo: ZELENÁ ČÁST 4. 12. (`--bez-mutaci --zmenene origin/test --proti origin/test`): sady 617/0/7, prohlížeč 110/0/5, hodiny +400 dní 507/0, mutace změněných souborů jádro 100/100 a server 162/162, statické 15/15, porovnání sestavení 401/401 **SHODA**; mapa chycení obnovena.
- Dodáno: `src/ui/pn_ui.js` (volba O5 při 1. tisku CN bez dealu, okno po chybě zápisu odeslání/prodeje, seznam
  „Pipedrive – nepřeneseno“ — čip v Připomínkách, záložka panelu, tlačítko v liště, značka v Přehledu; Dohrát/Zrušit
  jen vedoucí a admin), „Nezapisovat do Pipedrive“ v kartě odeslání, `onlineApi(…, { casMs })` 30 s pro zápisy;
  D1 a D2 z revize PN1 (server + jádro); příručky kap. 36 a A17; mez PN2 a D1/D2 v `BEZPECNOST_MEZE.md`.
- Testy: `src/test_pn_ui.js` 68, `overit_pn_neprenes.mjs` 32 (skutečné funkce + simulátor), `netlify/test_pn_neprenes.mjs`
  84, `src/test_pn_neprenes.js` 81; mutace [PN2] 18/18 (jádro+UI) a 5/5 (server).
- Otázky pro J. V. (rozhodnuto doporučenou variantou, přes víkend):
  Q1 uložení prvního zámku CN bez dealu počká na volbu O5 nejvýš 60 s (pak „později“) — doporučeno ponechat;
  Q2 obchodník smí dál sám „Zkusit zápis teď“ (dnešní brána), Dohrát v seznamu jen vedoucí/admin — dle návrhu § 5;
  Q3 záznam „odkaz na kalkulaci“ (webhook) kalkulátor znovu nezapisuje — doplnit ručně a zrušit; doporučeno ponechat;
  Q4 prodej bez dealu uložený při nedoběhlém kontextu PN záznam nezaloží (D2 kryje jen tisk) — doporučeno přijmout.
- Revize Fable 3 OK (N1 zámek při zavření stránky, N2 parTest bez záznamu, N3 `pn` v rejstříku jen vlastníkovi a vedení —
  opraveno s testy); Q1–Q4 potvrzeny; sloučena integrace v4.12.4.
- Kolo po revizi (N1–N3, integrace v4.12.4): ZELENÁ ČÁST — sady 617/0/7, prohlížeč 110/0/5, hodiny 507/0, mutace změněných souborů jádro 101/101 a server 267/267, statické 15/15, porovnání 401/401 **SHODA**.
- Další krok: sloučení koordinací; mez PN1+PN2 schválí J. V. před
  zapnutím Pipedrive na main.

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
