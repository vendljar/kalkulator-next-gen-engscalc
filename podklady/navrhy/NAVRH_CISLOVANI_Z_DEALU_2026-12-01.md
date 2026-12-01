# Návrh #850: číslo nabídky z čísla dealu Pipedrive (1. 12. 2026)

Návrhové sezení, **kód se nemění**. Požadavek J. V. 1. 12.: deal `CN-444` → kalkulace OCK `OPR-CN-444`,
PROJ `OVP-CN-444`, SoD `SOD-OPR-CN-444` (+ varianty podle dohodnuté konvence). Ověřeno nad integrací `b3d14de`.

## 0. Krátce

Jde to a dává smysl: **ID dealu je jedinečné v celém účtu Pipedrive**, takže odpadá ruční řada
„2026 - OPR - CN - 0xxx“, duplicity čísel i hlavní příčina K60-I1 / #806 (deal má `CN-<id>`,
kalkulace jiné číslo). Na pár místech ale dnešní kód předpokládá starý tvar (SoD, objednávka PROJ,
duplikace, prefix TEST, rozpoznání tvaru čísla) — viz § 3. Staré zakázky se **nepřečíslují**.

## 1. Návrh tvaru čísel

Základ: `<ŘADA>-CN-<ID dealu>`, bez roku, bez mezer, bez vedoucích nul. Řada podle strany zakázky
(pole „Typ zakázky“ dealu jako dnes v `pdWebhookZadani`: „Projekce…“ → PROJ, jinak OCK).

| dokument | tvar (deal 444) | varianta 2 | další zákazník B | dnes (pro srovnání) |
|---|---|---|---|---|
| nabídka OCK, krycí list OCK | `OPR-CN-444` | `OPR-CN-444.2` | `OPR-CN-444.2-B` | `2026 - OPR - CN - 0441.2-B` |
| nabídka PROJ, krycí list PROJ | `OVP-CN-445` | `OVP-CN-445.2` | `OVP-CN-445-B` | `2026 - OVP - CN - …` |
| SoD OCK | `SOD-OPR-CN-444` | `SOD-OPR-CN-444.2` | `SOD-OPR-CN-444.2-B` | `2026 - OPR - SOD - 0441` (CN→SOD) |
| SoD PROJ | `SOD-OVP-CN-445` | `SOD-OVP-CN-445.2` | … | CN→SOD |
| objednávka / smlouva PROJ | `OBJ-OVP-CN-445` | `OBJ-OVP-CN-445.2` | … | `2026-OVP-OBJ-0376` (CN→OBJ) |
| plná moc | bez vlastního čísla (soubor podle čísla nabídky) | | | beze změny |
| soubor zakázky / Wordu | `ZAKAZKA_OPR-CN-444…`, `NABIDKA…_OPR-CN-444.2…` | | | E1 #533 beze změny pravidla |
| testovací web | `TEST-OPR-CN-444` | `TEST-OPR-CN-444.2` | | `TEST - 2026 - OPR - CN - 9991` (ručně) |

- **Pořadí přípon zůstává**: nejdřív varianta `.N`, pak písmeno `-X` (dnešní `vzCisloSPismenem`,
  `pdWebhookCisloZaklad`, `pdWebhookCisloVarianta` tvar zvládnou beze změny).
- **SoD a objednávka = předpona před celým číslem nabídky** (ne záměna CN, jak dělá `sodCisloNavrh`
  a `objednavkaProjCislo`). Důvod: číslo nabídky zůstane v čísle smlouvy celé a dohledatelné.
- **Rok se vypouští.** ID dealu je jedinečné napříč roky; rok je v datu nabídky a v rejstříku.
  Kdyby ho J. V. chtěl kvůli vzhledu (`2026-OPR-CN-444`), jde přidat, ale nese riziko nesouladu
  (deal založený v prosinci, nabídka v lednu) — doporučuji bez roku.
- **Mezery se nepoužívají.** Nové číslo = klíč souboru (`uloKlicSouboru`) beze změny; dnešní
  „ - “ dělá rozdíl mezi zobrazením a souborem a ztěžuje hledání. Staré zakázky si mezery ponechají.
- **Kombinovaná zakázka OCK + PROJ**: podle P6 (J. V. 1. a 13. 10.) jsou to v Pipedrive **dva dealy**
  a dvě kalkulace → `OPR-CN-444` a `OVP-CN-445` (různá ID). Příklad J. V. „OVP-CN-444“ by platil jen
  při jednom dealu pro obě strany, což dnešní zámek strany vylučuje → otázka O2.

## 2. Praxe krok za krokem

1. Obchodník založí deal. Automatizace „Pojmenování nového dealu v4“ (beze změny) vyplní
   „Číslo nabídky (CN)“ = `CN-444` a přejmenuje deal.
2. Obchodník nastaví „Typ zakázky“ a změní „Vygenerovat nabídku“ → webhook (#553).
3. Webhook najde kalkulaci podle `pdDealId` (index `deal:444`). Žádná není → **založí novou s číslem
   `OPR-CN-444`** (řada podle typu, ID z dealu, na testengscalc předpona `TEST-`). Dnes by založil
   kalkulaci s číslem `CN-444` doslova z pole CN.
4. Webhook v témž jediném PATCH, kterým dnes vrací odkaz, zapíše do pole CN **`OPR-CN-444`**.
   Smyčka nehrozí — automatizace se spouští jen změnou „Vygenerovat nabídku“ (#117).
5. Obchodník počítá, přidává varianty (`OPR-CN-444.2`) a zákazníky (`OPR-CN-444-B`); duplicitu
   čísla nehlídá člověk, je dána dealem.
6. Tisk / odeslání nabídky: zámek varianty uloží číslo z papíru (`zamek.cislo`) jako dnes; do dealu
   jde číslo řídící varianty (pravidlo J. V. 30. 11.: deal ukazuje vždy řídící variantu).
7. Prodáno: `pdProdejCnSedi` uzná `OPR-CN-444(.N)(-X)` jako dnes.
8. SoD: krycí list předvyplní `SOD-OPR-CN-444(.N)(-X)`, ruční přepis má přednost, první tisk SoD
   číslo zmrazí (#366 beze změny).
9. Dotisk staré i nové nabídky tiskne číslo ze zámku — nic se nepřečísluje.

## 3. Problémy a rizika (ověřeno v kódu)

| # | riziko | kde | návrh řešení |
|---|---|---|---|
| R1 | Návrh SoD z `OPR-CN-444` dá `OPR-SOD-444`, ne `SOD-OPR-CN-444` | `sodCisloNavrh` (`zakazka.js`) | nové číslo (bez roku) → předpona `SOD-`; staré dál CN→SOD |
| R2 | Objednávka PROJ dá `OVP-OBJ-445` | `objednavkaProjCislo` | totéž, předpona `OBJ-` (O4) |
| R3 | **Duplikace** navrhne `zakazkaCisloDalsi` → `OPR-CN-445` = číslo **cizího** dealu | `seznam_ui.js` | u čísla z dealu návrh nedávat (prázdné / „navázat na deal“) |
| R4 | `TEST-OPR-CN-444` neprojde rozpoznáním tvaru (slovo TEST má 4 písmena) → dialog „Chtěli jste vyhledat?“ | `cnTvarCisla` (`cislo_nabidky.js`) | doplnit tvar `[TEST-]ŘADA-CN-číslo` do `CN_TVAR_RADY` |
| R5 | Číslo dealu ručně vepsané do jiné kalkulace (překlep, kopie) → kalkulace „vypadá“ jako deal 444 | ruční přepis CN (#727) | invariant: tvar `ŘADA-CN-n` smí nést jen kalkulace s `pdDealId = n` (klient + server, jinak 409) |
| R6 | Staré a nové čísla ve stejném rozsahu (`…CN - 0444` × `OPR-CN-444`) = dva různé obchody | rejstřík, řeč lidí | soubory nekolidují (`2026-OPR-CN-0444` × `OPR-CN-444`); v seznamu zobrazit u nových „deal 444“; říkat „deal 444“ |
| R7 | Změna „Typ zakázky“ v dealu po založení (Realizace → Projekce) | webhook | řada se po založení nemění; webhook vrátí hlášku „typ dealu nesedí s řadou kalkulace“ |
| R8 | Deal smazán | webhook to dnes odmítne | kalkulace i číslo zůstávají (historie); nová nabídka = nový deal |
| R9 | Dealy sloučeny v Pipedrive (zůstane jedno ID) | `pdDealId` druhé kalkulace míří na zaniklý deal | kalkulace se nepřečíslují; přepojení NAV-B, číslo zůstane „cizí“ (viz R11) |
| R10 | Víc kalkulací na jeden deal | P6 / #115: jeden deal = jedna kalkulace | další nabídka = varianta `.N`, nebo nový deal; druhou kalkulaci webhook nezaloží (index `deal:`) |
| R11 | Přepojení na jiný deal (NAV-B) | `pd_navazani.mjs` | neodeslaná zakázka: nabídnout přečíslování na nový deal (#727 potvrzení); odeslaná: číslo zůstane, do dealu jde staré číslo (dnešní chování NAV-A) |
| R12 | Zakázka bez dealu (rychlý odhad, zahraničí) | předloha `2026 - OPR - CN - ` | O1: počítat jde, tisk nabídky až s dealem; přechodně ruční stará řada |
| R13 | Navázání staré zakázky (NAV-A) | `pdNavazaniCn` | staré číslo se nemění; do dealu volitelně zapsat staré číslo (dnes) |
| R14 | Řazení a filtr v rejstříku / controllingu podle čísla | `analytika.mjs`, seznam | staré „2026…“ a nové „OPR…“ se oddělí; řadit podle data, druh OCK/PROJ dál `/ovp/i` (`uloDruhZakazky`) funguje |
| R15 | Název dealu „CN-444 …“ | `pdCisloZNazvu` | beze změny (náhradní zdroj, když pole CN prázdné) |
| R16 | Testovací dealy jsou ve stejném účtu jako ostré | test i main | ID je jedinečné, kolize nehrozí; předpona `TEST-` jen podle prostředí (proměnná Netlify), ne ručně |

Ověřeno beze změny: varianty `.N` a písmeno `-X` (`variantaCisloZ`, `vzCisloRozloz`), poznávání
`pdWebhookCisloSedi` / `pdProdejCnSedi` (porovnání klíčem), zámek strany (`/ovp/i`), jména souborů E1,
`hlavickaVyplneno` (nové číslo není předloha), zámek a dotisk (`zamek.cislo`, `zamekCisloPapir`).

### Vztah k dávce KLP (#846) a #806

Nejde proti sobě, **navazuje to**. KL-I1 říká: „`CN-<id téhož dealu>` od automatizace přepsat číslem
kalkulace bez zastavení“. Po #850 je to **standardní krok** (§ 2 bod 4), jen s jistotou, že číslo
kalkulace obsahuje totéž ID. Doporučení: KLP ponechat beze změny rozsahu, ale rozpoznání napsat jako
samostatnou funkci (např. `pdCnVychoziDealu(cn, dealId)` = `CN-<dealId>`, s mezerami i bez), kterou
#850 použije ve webhooku. #806 (návod k ručnímu přepisu CN) pak platí jen pro staré zakázky.

## 4. Varianty

- **A — číslo z dealu, deal napřed (doporučeno).** Nová nabídka vzniká z Pipedrive (webhook nebo
  NAV-A); kalkulace bez dealu se smí počítat, ale tisk nabídky chce číslo z dealu. Staré zakázky
  beze změny. Nejméně duplicit a ruční práce.
- **B — A + ruční stará řada dál povolená** pro zakázky bez dealu (zahraničí, rychlé odhady). Dvě
  řady vedle sebe natrvalo; jedinečnost staré řady hlídá jen rejstřík jako dnes.
- **C — automatizace Pipedrive sama napíše `OPR-CN-<id>`.** Nevýhoda: Typ zakázky při založení dealu
  často není znám a řadu by rozhodovala automatizace mimo kalkulátor; doporučuji ne.

Odhad práce A: 1 dávka M (webhook, `sodCisloNavrh`, `objednavkaProjCislo`, duplikace, `cnTvarCisla`,
invariant R5 klient + server, přečíslování u NAV-B, testy s pojistkou, mutace). Cena se nemění →
porovnání sestavení musí dát SHODA; mění se **text dokumentu** (číslo SoD a objednávky) → rozhoduje J. V.

## 5. Otázky pro J. V. (každá s doporučením)

- **O1 Zakázka bez dealu:** (a) tisk nabídky až po navázání na deal, ruční stará řada jen přechodně
  do 31. 1. 2027 — *doporučeno*; (b) stará řada natrvalo vedle (varianta B); (c) zakázat bez dealu i počítání.
- **O2 Kombinovaná OCK + PROJ:** (a) dva dealy, dvě čísla `OPR-CN-444` + `OVP-CN-445` (dnešní P6) —
  *doporučeno*; (b) jeden deal, `OPR-CN-444` a `OVP-CN-444` — vyžaduje zrušit zámek strany P6.
- **O3 Rok v čísle:** (a) bez roku `OPR-CN-444` — *doporučeno*; (b) `2026-OPR-CN-444`.
- **O4 Smlouvy:** (a) předpona `SOD-OPR-CN-444`, objednávka PROJ `OBJ-OVP-CN-445` — *doporučeno*;
  (b) SoD předponou, objednávka dál `OVP-OBJ-445`.
- **O5 Staré zakázky:** (a) nepřečíslovat nic, ani neodeslané; jen nové vznikají v novém tvaru —
  *doporučeno*; (b) neodeslané navázané zakázky nabídnout přečíslovat (jednorázově, s potvrzením).
- **O6 Pole CN v dealu:** (a) webhook hned zapíše celé číslo `OPR-CN-444` (deal = kalkulace od začátku) —
  *doporučeno*; (b) nechat `CN-444` do prvního odeslání (zapíše až odeslání / prodej jako dnes).
- **O7 Ruční změna čísla na tvar z dealu (R5):** (a) zakázat, nese-li jiný `pdDealId` — *doporučeno*;
  (b) jen varovat.
- **O8 Pořadí s dávkou KLP:** (a) KLP dokončit beze změny, #850 jako další dávka nad ní — *doporučeno*;
  (b) #850 přibalit do KLP.

## Rozhodnuto J. V. 1. 12. 2026

Zdroj: `podklady/ROZHODNUTI_LOG.md` (řádek #850). Platí doporučená varianta (a) kromě O1; O9, O10, P1 a P3 doplněny po revizi FABLE 2.

- **O1** ~~tisk až po navázání~~ — **ZMĚNĚNO po revizi FABLE 2 na variantu b:** bez dealu jde nabídku vytisknout
  se starou ruční řadou s upozorněním; číslo z dealu je výchozí cesta (přehodnotit po zkušenosti).
- **O2** Deal je vždy jen OPR, nebo jen OVP; kombinovaná zakázka = dva dealy, dvě čísla (`OPR-CN-444` + `OVP-CN-445`).
- **O3** Bez roku a bez mezer.
- **O4** `SOD-OPR-CN-444`, objednávka PROJ `OBJ-OVP-CN-445`; na testu `TEST-OPR-CN-444`.
- **O5** Staré zakázky se nepřečíslují.
- **O6** Webhook zapíše nové číslo do pole CN hned při „Vygenerovat nabídku“.
- **O7** Tvar `ŘADA-CN-n` smí nést jen kalkulace navázaná na deal n; ruční vepsání jinde zakázat (aplikace i server).
- **O8** Dávka #850 hned po KLP. Přepis `CN-<id>` (KL-I1) koordinace z KLP pozdržela a **převezme ho #850**
  (§ 3 „Vztah k dávce KLP“ tím platí v obráceném pořadí: rozpoznání `CN-<id dealu>` napíše #850).
- **O9** Neodeslaná kalkulace s číslem z dealu po zrušení vazby / odpojení / přepojení dostane štítek
  „k odstranění“; číslo se uvolní až jejím smazáním. Odeslanou přepojí jen administrátor s upozorněním;
  webhook to řekne jasnou větou (nahrazuje R11 a R12 v § 3).
- **O10 (mez B289)** Webhook smí zapsat číslo do pole CN dealu jen do prázdného pole nebo přes
  „CN-<id téhož dealu>“; číslo kalkulace se odvozuje jen z ID dealu.
- **P1** Invariant „ŘADA-CN-n jen s pdDealId = n“ se kontroluje jen při vzniku nebo změně čísla.
- **P3** Tolerance „CN-<id>“ v odeslání, prodeji i webhooku; po PATCH deal znovu přečíst (podle revize
  FABLE 2, předáno koordinací).
