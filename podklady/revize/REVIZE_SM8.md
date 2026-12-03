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

---

# DOREVIZE SM8 #864 (3. 12. 2026 noc)

Rozsah: `b7892f35..88c8d05c63606a3dde9d159bfd3d4a0f43380f94` (kód ef613c4), opravy R1–R6.

## Verdikt: SLOUČIT PO OPRAVĚ D1 (do integrace a test lze hned, D1 opravit před main)

R1–R6 jsou opravené. Zbývá jeden nový nález (D1), který se týká jen neaktuálního nebo upraveného prohlížeče.

## Opravy — ověřeno sondami přes skutečné `/api/zakazky` (tři role)

| nález | stav | výsledek sondy |
|---|---|---|
| R1 schválení nad mezí a pozdější pokles | opraveno | Vedoucí schválí nad mezí (podvržené `schvalenoPodMezi` / `schvalenoZtrata` server zahodí). Obchodník změní zadání → pod mez: prohlížeč přepočtem „čeká“; server i při poslaném „schváleno“ uloží „čeká“, sleva neplatí. Schválení dané už pod mezí drží (razítko `schvalenoPodMezi` ze serveru) a další uložení ho nemění. |
| R1 ztráta | opraveno | Schválení administrátora dané pod mezí ztrátu nekryje: jádro i server ho pustí (server „čeká“). Ověřeno nad jádrem s podstrčeným výpočtem, ne přes API. |
| R1 automatické schválení při přechodu | opraveno | Auto vedoucího nad mezí + změna zadání obchodníkem → „čeká“. Když zadání změní vedoucí sám → zůstává auto; následné uložení obchodníkem (už pod mezí) ho nemění. |
| R1 kontrola před tiskem | opraveno čtením | Schválená sleva, kterou schválení nekryje → zábrana „Dokument nevznikne“ (OCK i PROJ). Test dávky 176/0, sondou jsem nezkoušel. |
| R2 ztrátová žádost obchodníka | opraveno | Vedoucí 403, administrátor 200 se `schvalenoZtrata`; tlačítko v záložce doplněno (čtením). |
| R3 příznaky razí server | opraveno | Žádost pod mezí bez příznaku → server zapíše `podMezi`; podvržené příznaky u slevy nad mezí server smaže. |
| R4 text limitu | opraveno | `slevaMaxBezSchvaleni`: obchodník se stropem 3 % → 3 % (strop); se stropem 50 % → 13,04 % (mez); vedoucí → 20 % (hranice ztráty); administrátor → strop. Text „bez schválení max. X %“. |
| R5, R6 evidence | opraveno | `ROZHODNUTI_LOG.md` a `BEZPECNOST_MEZE.md` doplněny; varianta R1 (a) je v logu vedená jako zapracovaná podle doporučení a čeká na potvrzení J. V. |

Sady: `test_sleva` OK, `test_schvalovani` 146/0, `test_kontroly` 176/0. Porovnání `origin/test` × 88c8d05: SHODA 401/401.
Celé kolo a mutace jsem nepouštěl.

## Nový nález

### D1 — střední — tisk (zámek) se schválením, které už neplatí: server zamkne a slevu tiše vrátí na „čeká“

Místo: `src/schvalovani.js` `schvalovaniServerKontrola` (větev „beze změny“ → `sl.stav = SCHV_CEKA`, a větev
automatického schválení při přechodu), pořadí v `netlify/lib/zakazka_kontrola.mjs` (kontrola slev před ověřením zámku).

Scénář (sonda): vedoucí schválí slevu nad mezí. V prohlížeči, který stav nepřepočítal (stránka s jiným jádrem nebo
upravený klient), obchodník změní zadání pod mez, vytiskne nabídku se slevou a uloží nový zámek se „schváleno“.
Server odpoví 200, zámek uloží s ověřením „shoda“ (výsledek zámku slevu nenese) a slevu přepne na „čeká“.
Výsledek: zákazník má nabídku se slevou, v datech je odeslaná varianta se slevou, která neplatí. Dotisk vyjde bez
slevy a žádost visí u zamčené varianty, kde už o ní nejde rozhodnout.
Poctivý prohlížeč se sem nedostane (přepočet → „čeká“, kontrola před tiskem = zábrana). Před SM8 server takové
uložení odmítl (403).

Návrh opravy: když uložení ZAKLÁDÁ zámek varianty a server by její slevu vrátil na „čeká“ (obě větve), uložení
odmítnout (409 s větou „sleva od schválení klesla pod mez — obnovte stránku“) a nic neuložit. Tiché přepnutí nechat
jen pro uložení bez nového zámku. Test: scénář výš končí 409, zámek na serveru není.

## Poznámka

- I3: při pádu do ztráty u slevy jiné role než administrátor dá přepočet v prohlížeči „zamítnuto“, server „čeká“.
  Po dalším otevření se stav srovná na „zamítnuto“; sleva neplatí v obou případech.
