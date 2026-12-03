# REVIZE SM8 #864 — poradce Fable 3 (3. 12. 2026)

Rozsah: `d6066766..b7892f35f9677aac3658e076a1ab356b7f480044` na `claude/sm8-sleva-marze` (kód v cef3220).
Podklady: `podklady/navrhy/NAVRH_SM8_2026-12-03.md`, rozhodnutí J. V. 3. 12. podle zadání koordinace.

## Verdikt: SLOUČIT PO OPRAVÁCH

Před sloučením vyřešit R1 (rozhodnutí J. V. + oprava). R2–R6 jsou nízké.
Ceny se nemění, odeslané nabídky se nepřepočítávají.

## Co jsem ověřil

- Porovnání `origin/test` × b7892f3: **SHODA 401/401**.
- `src/test_sleva.js` OK, `src/test_schvalovani.js` 124/0, `src/test_kontroly.js` 174/0.
- Vlastní sondy nad kopií `netlify/test_prava.mjs` (skutečné funkce `/api/zakazky`, tři role; nejsou v repu).
- Celé kolo a mutace jsem nepouštěl.

Co drží:

- Obchodník pod mezí neuloží „schváleno automaticky“ ani schválení, i s neomezeným stropem (403) — test dávky.
- `schvalilRole` razí server z relace. Podvržená `schvalilRole` u schválení beze změny se zahodí (obnova polí
  z uložené verze) — sonda C.
- Role slevy se bez změny procent přepsat nedá (beze změny proti stavu před SM8).
- Ztráta: vedoucí ani obchodník ji neuloží jako platnou ani neschválí (403), i bez nastavené meze.
- Přepočet starých stavů: sleva dřív „zamítnutá pod marží“ přejde na „čeká“ s příznakem, sama se neschválí
  (prohlížeč i server); staré schválení bez `schvalilRole` po poklesu pod mez → „čeká“.
- Zamčené varianty: přepočet v prohlížeči i serverová kontrola marže je přeskakují.

## Nálezy

### R1 — vysoká — schválení dané NAD mezí kryje pozdější pokles POD mez, u administrátora i do ztráty

Místo: `src/schvalovani.js` — `schvalovaniPrepocti` (větev „drž schválení“, `drziZtratu`), `schvalovaniMarzeCasti`
(platí „schváleno“ se `schvalilRole` z vedení / administrátora a „schváleno automaticky“ s rolí slevy z vedení),
`schvalovaniServerKontrola` (větev „beze změny“).

Scénář (sondy A a B, sleva 15 %, mez 2 %):
1. Obchodník požádá o slevu, marže po slevě je nad mezí. Vedoucí schválí (`schvalilRole` = Vedoucí).
2. Obchodník změní zadání kalkulace (v sondě zdvih), marže po slevě klesne na 1,97 %.
3. Uložení projde (200), sleva zůstává „schváleno“ a platí. Prohlížeč ji po otevření taky drží.
Totéž u slevy „schváleno automaticky“ zadané vedoucím: po změně zadání obchodníkem zůstává platná pod mezí.
Podle kódu (nezkoušeno sondou) platí totéž o stupeň níž: schválení administrátora dané nad mezí drží, i když
obchodník pozdější změnou stáhne cenu pod náklady; kontrola před tiskem dá jen upozornění.

Proč je to vada: o stavu pod mezí (ztrátě) nikdo z oprávněných nerozhodl. Před SM8 byla mez tvrdá — platná sleva
pod mezí nemohla vzniknout žádnou cestou. Rozhodnutí J. V.: pod mezí rozhoduje jen vedoucí nebo administrátor,
ztrátu jen administrátor.

Návrh opravy (otázka pro J. V., doporučeno a):
- (a) Server si při rozhodnutí zapíše, co rozhodnutí krylo (`schvalenoPodMezi`, `schvalenoZtrata` — razí server
  z vlastního výpočtu). Pokles pod mez nebo do ztráty drží jen schválení, které už bylo dané pod mezí / ve ztrátě;
  jinak → „čeká“ (prohlížeč i server). U „schváleno automaticky“: přechod nad mezí → pod mez smí uložit jen role,
  která o tom smí rozhodnout; jinak → „čeká“.
- (b) Nechat: schválení vedení platí pro dané procento bez ohledu na pozdější marži. Pak to výslovně zapsat do mezí
  a kontrola před tiskem má na pokles upozornit.
Test k (a): scénář výš přes API končí „čeká“ a sleva neplatí; pojistka = dnes 200 a platí.

### R2 — nízká — ztrátovou žádost obchodníka administrátor v záložce Schvalování neschválí

Místo: `src/ui/schvalovani_ui.js` (`smiTeď` vylučuje kategorii `ztrata`), `schvalovaniPrepocti`.
Obchodník zadá ztrátovou slevu → „zamítnuto“ (kategorie `ztrata`). Administrátor ji vidí, `kdoMuze` říká
„Administrátor“, ale tlačítko nemá. Přes API schválení projde (sonda D: 200, `schvalilRole` = Administrátor).
V aplikaci musí administrátor slevu zadat sám jiným procentem. Rozhodnutí J. V. říká „smí zadat i schválit“.
Návrh: nabídnout administrátorovi „Schválit“ i u kategorie `ztrata`, nebo to popsat v příručce.

### R3 — nízká — příznaky `podMezi` a `ztrata` u žádosti bere server z prohlížeče

Místo: `src/schvalovani.js` (`schvalovaniServerKontrola` je nerazí), `netlify/functions/schvalovani.mjs:99–101`.
Žádost pod mezí uložená bez příznaku (sonda E) je v rejstříku obyčejné „čeká“: záložka ukáže, že rozhodnout může
kdokoli se stropem, a nabídne mu tlačítka. Server pak rozhodnutí odmítne (403), takže jde jen o zobrazení.
Návrh: příznaky razit na serveru z `schvalovaniMezCasti`, které už počítá.

### R4 — nízká — text u pole slevy slibuje víc, než platí

Místo: `src/ui/common.js` (`sleva-mez`). „bez schválení vedoucího max. X %“ ukazuje jen hranici marže (`pMez`).
Má-li role strop nižší, projde bez schválení méně (strop). Návrh: ukázat menší z obou, nebo text „mez marže: X %“.
Znění schvaluje J. V.

### R5 — nízká — rozhodnutí a mez nejsou v evidenci

`podklady/ROZHODNUTI_LOG.md` ani `BEZPECNOST_MEZE.md` dávka nemění. Rozhodnutí J. V. 3. 12. (mez jako hranice
schvalování, ztráta jen administrátor, upřesnění přes koordinaci) a změna meze #341 / B71 tam patří
(`CLAUDE.md`, oddíl Předávací soubor, bod 4).

### R6 — nízká — otevřená otázka návrhu

Návrh, otázka 1 (pod mezí vedoucí jen do svého stropu, nad něj administrátor) je zapracovaná podle doporučení,
odpověď J. V. v podkladech není. Potvrdit a zapsat do logu.

## Poznámky

- I1: s `minMarze` = 0 mez splývá s hranicí ztráty; kontrola ztráty na serveru teď běží i bez nastavené meze.
  Neodeslaná varianta se starou platnou slevou, která je ztrátová (mohla vzniknout jen s vypnutou mezí), se po
  nasazení neuloží (403), dokud slevu někdo neupraví. Před main ověřit, že `minMarze` je na ostrém webu nastavená.
- I2: variantu, kterou server neumí spočítat, bere kontrola rozhodnutí jako „pod mezí“ (rozhoduje vedení), ale
  kontrola platné slevy ji přeskočí — stav před SM8, beze změny.

## Kvalita testů

Testy mají pojistky (proti d6066766 selžou, ztráta proti e95921e) a kontrolují stav po uložení i roli zapsanou
serverem. Chybí scénář R1 (schválení nad mezí a pozdější pokles) — dnešní testy ho naopak berou jako správný
(„po poklesu marže pod mez drží schválení od vedení“).
