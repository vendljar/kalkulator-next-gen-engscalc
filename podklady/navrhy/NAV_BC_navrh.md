# Návrh NAV-B/C — přepojení zakázky na jiný deal a odpojení prázdné kalkulace (#835 kroky B a C)

Dávka NAV-B/C, větev `claude/nav-bc` nad integrací aa847d7 (v30.11.5), 30. 11. 2026. Jen návrh — kód až po
verdiktu poradce. Navazuje na krok A (`netlify/lib/pd_navazani.mjs`, `functions/pd_vazba.mjs`, mez B284),
návrh Fable `NAVRH_NAVAZANI_DEALU.md` (§ 3 kroky B a C, rizika R4–R6) a rozhodnutí J. V. 30. 11.

## 1. Co se staví

- **B — přepojení.** Zakázka Z má deal S (živá vazba `ceka` / `potvrzeno` / `webhook`, nebo jen `pdDealId`
  bez vazby, např. ručně zadané číslo) → navázat na deal N ≠ S. Starý deal S přijde o NÁŠ odkaz na kalkulaci,
  nový N ho dostane (+ CN se zaškrtnutím jako v kroku A). S jde do `pdDealyOdmitnute` zakázky Z (webhook z S
  ji pak znovu nenaváže — stejné jako „Zrušit vazbu“).
- **C — odpojení prázdné kalkulace.** Deal N je „obsazený“ kalkulací E, kterou omylem založil webhook
  „Vygenerovat nabídku“. Krok A ani B dnes takový deal odmítnou (`obsazeno`). Nově náhled E pozná jako prázdnou
  a nabídne ji v TÉMŽE potvrzení odpojit (a volitelně označit k odstranění). Samostatné „nejdřív navázat, pak
  odpojit“ nejde — navázání na obsazený deal neprojde; proto jedno potvrzení (navázání/přepojení Z + odpojení E).
- Obojí rozšiřuje existující akce `navazat-nahled` / `navazat` (žádný nový endpoint). Režim určuje server ze
  stavu zakázky a dealu, klient ho jen potvrzuje (echo v těle, viz § 4).

## 2. Meze (kdo, kdy)

| situace | administrátor | vedoucí obchodu | ostatní |
|---|---|---|---|
| přepojení neodeslané zakázky | ano | ano | 403 |
| přepojení odeslané (zamčená varianta, bez SoD) | ano | ano (+ upozornění) | 403 |
| přepojení prodané nebo po tisku SoD | ano (+ upozornění) | **403** | 403 |
| nový deal N vyhraný | ano | 403 | 403 |
| nový deal N ztracený / smazaný / neexistuje | 409 / 404 | | |
| odpojení prázdné E (v témže potvrzení) | ano | ano | 403 |

- „Po tisku SoD“ = některá zamčená varianta má v `zamek.tisky` záznam smlouvy (`vzTiskSmlouva`: `sod`,
  `sodProj`, jazykové přípony). „Prodaná“ = `variantaProdana`. Nová čistá funkce `pdPrepojeniStavZakazky(zak)`
  → `{ odeslana, prodana, sod }`.
- Starý deal S se jen ČTE a jen z něj se MAŽE náš odkaz (podmínka: pole „Odkaz na kalkulaci“ = odkaz na Z).
  Stav S (vyhraný, ztracený) přepojení nebrání; S smazaný / 404 = odkaz se nemaže, upozornění.
- **Prázdná kalkulace E** (`pdOdpojeniPrazdna(E, N)`, server, z ULOŽENÉ verze):
  1. E ≠ Z; E má `pdDealId` = N a živou vazbu `stav: 'webhook'` založenou webhookem (`zalozil` nebo autor
     `pipedrive-webhook` — totéž co `pdVazbaDokladaZapis` pro stav `webhook`);
  2. žádná varianta zamčená (`variantaUzamcena`), prodaná, s tiskem (`zamek.tisky`), žádná `prodejHistorie`;
  3. E obsazuje N přes rejstřík webhooku (`deal:N → E`) nebo přes odkaz v dealu (`?zakazka=<E>` s NAŠÍM
     základem URL). Odkaz na kalkulaci, kterou neznáme nebo která N nemá → `obsazeno` jako dnes.
  Cokoli jiného = dnešní odmítnutí `obsazeno` s důvodem („kalkulace X není prázdná: odeslaná varianta …“).
  Náhled u E ukáže číslo, počet variant, kdo a kdy ji naposledy uložil (z ULOŽENÉ verze, `upravil`) — ať
  správce vidí, jestli v ní někdo pracoval (viz otázka Q1).
- Nic se nesmaže. „K odstranění“ = serverový příznak `zak.kOdstraneni = { kdo, kdy, deal, duvod }` (píše jen
  server, drží se při uložení jako `pdVazbaDrz`), v rejstříku `kOdstraneni: true` → štítek „k odstranění“
  v Přehledu nabídek. Smaže ji jen administrátor dnešním mazáním (DELETE, potvrzení). Viz Q2.

## 3. Co se zapíše kam (pořadí v potvrzení)

Výhradní úseky (jedna instance funkce): `pd_webhook/deal:<id>` pro N a S **vzestupně podle čísla**, pak
`zakazky/z/<soubor>` pro Z a E **podle jména** — pevné pořadí proti zablokování.

1. Znovu přečíst Z (a E), deal N, deal S; spočítat otisk; ≠ otisk klienta → 409 `zmeneno`, nic se nezapsalo.
2. **PATCH N** (jediný zápis do N): odkaz na Z, CN jen se zaškrtnutím a nesouladem — kód kroku A beze změny.
   Chyba = 502/504 „nic se nezměnilo“.
3. Kontrolní čtení N (P6) — varování, vazbu neruší.
4. **PATCH S** (jediný zápis do S): `{ odkaz: null }` jen když v S je odkaz na Z. Chyba Pipedrive přepojení
   NEZASTAVÍ (N už odkaz má) — varování + protokol „odkaz ve starém dealu S smažte ručně“ (vzor „Zrušit vazbu“,
   K40c N3). Viz Q4.
5. **E (C)**: na čerstvé kopii E: vazba `stav: 'zruseno'`, smazat `pdDealId`, `pdStav`, `pdZadani`, N do
   `pdDealyOdmitnute` E, příznak `kOdstraneni` (je-li zaškrtnuto), protokol „odpojena od dealu N — deal
   převzala zakázka <číslo Z>“. Zapisuje se PŘED Z: kdyby pád nastal mezi E a Z, opakování najde deal volný
   (odkaz N → Z, E už N nemá) a jen dopíše Z. Obráceně by dvě zakázky držely N a E by dál dokládala zápis
   do dealu (`pdVazbaDokladaZapis`) — to je horší.
6. **Z** na čerstvé kopii (S1 z kroku A): `pdDealId = N`, vazba `potvrzeno` / `zdroj: 'rucne'`, S do
   `pdDealyOdmitnute`, N z nich ven, protokol „přepojil z dealu S na deal N; do N zapsáno …; ve starém dealu
   odkaz smazán / ponechán (cizí) / nepodařilo se“.
7. Rejstřík webhooku: `deal:N → Z` (přepíše E); `deal:S` smazat, jen míří-li na Z. Pád = varování (N1).
8. Rejstřík zakázek pro Z i E (`pdRejstrikZapis`), log `pd_vazba: {dealId, akce, stary, odpojena}` bez URL.

Do každého dealu nejvýš jeden PATCH; mimo N a S se v Pipedrive nic nemění (organizace, osoby, hodnota, fáze
ani poznámky — prodej zapsaný do S v S zůstane, viz Q3).

## 4. Náhled a otisk

Odpověď náhledu navíc: `rezim: 'navazani' | 'prepojeni'`, `stary: { id, stav, odkaz: 'nas'|'cizi'|'prazdne'|'nenalezen', nove: 'smazat'|'ponechat' }`,
`zakazka: { odeslana, prodana, sod }`, `odpojit: { soubor, cislo, variant, upravil, upravilKdy } | null`.
Tabulka „dnes / nově“: zakázka (deal S → N), deal N (odkaz, CN), deal S (odkaz), kalkulace E (vazba N → žádná,
k odstranění). Osobní údaje jen jako dnes (název dealu a organizace N; z S jen číslo a stav; `upravil` = účet
aplikace, ne kontakt z Pipedrive).

Otisk = otisk kroku A + `S`, stav odkazu v S, razítko E, soubor E. `update_time` S ne — S se mění
automatizacemi a nás zajímá jen náš odkaz (ten je v otisku i se znovu ověří před PATCH S).
Potvrzení nese echo `prepojitZ: S` (u přepojení povinné, musí = S ze serveru) a `odpojit: <soubor E>`
+ `kOdstraneni: bool` (povinné, je-li E v náhledu — bez něj 409 `obsazeno`, nic se nezapíše).

## 5. Chybové cesty

| kde | výsledek |
|---|---|
| role, prodaná/SoD u vedoucího, N vyhraný u vedoucího | 403, nic |
| N obsazený neprázdnou kalkulací / cizím odkazem | 409 `obsazeno` + důvod |
| změna Z, E, N nebo odkazu S od náhledu; souběžné přepojení téhož N | 409 `zmeneno` |
| chybí echo `prepojitZ` / `odpojit` | 409, nic |
| `PIPEDRIVE_ZAPIS` vypnutý | náhled ano, potvrzení 503 |
| PATCH N selže / časový limit | 502/504, nic se nezměnilo |
| PATCH S selže | přepojení platí, varování + protokol |
| zápis E selže po PATCH | 500 `vazbaNeulozena`, opakování idempotentní (odkaz N už míří na Z) |
| zápis Z selže po E | 500 `vazbaNeulozena`, opakování: N volný, dopíše se Z |
| rejstřík webhooku selže | úspěch s varováním (N1), další pokus doplní |
| strop | 429: 20 pokusů/h na uživatele (sdílený s A), 10 potvrzení/h na deal N i na S, 30 náhledů/h na N |

Časový rozpočet zůstává 8 s, každé volání ≤ 2,5 s (pole, GET N, GET S, PATCH N, GET N, PATCH S); dojde-li
čas před PATCH S, je to cesta „PATCH S selže“.

## 6. Testy (s pojistkou: před změnou selže, po ní projde)

`netlify/test_nav_bc.mjs` nad simulátorem (vzor `test_nav_a_navazani.mjs`) + čisté funkce:
- role × režim (administrátor / vedoucí / obchodník / autor) × stav Z (neodeslaná / odeslaná / prodaná / po SoD);
- přepojení: přesně GET a jeden PATCH na N a jeden na S; odkaz v S cizí → S bez PATCH; S smazaný → bez PATCH
  + upozornění; S do odmítnutých, rejstřík `deal:S` pryč, `deal:N → Z`; webhook z S potom 409, z N najde Z;
- C: E prázdná → odpojena, `kOdstraneni`, štítek v rejstříku; E se zamčenou variantou / tiskem / ne z webhooku
  / jiný deal → `obsazeno`; E uložená mezi náhledem a potvrzením → `zmeneno`; bez echa `odpojit` → 409;
- chybové cesty z § 5 (PATCH N, PATCH S, pád zápisu E a Z, opakování bez druhého PATCH);
- `kOdstraneni` a vazbu E nejde nastavit ani smazat uložením z prohlížeče (`pdVazbaDrz`);
- UI (`src/test_nav_bc_ui.js`): „Přepojit na jiný deal…“ jen administrátor/vedoucí a jen se zakázkou s dealem,
  text náhledu dnes/nově, zaškrtávátko „označit k odstranění“.
- Mutace `[NAVBC]` (~12): prodaná projde vedoucímu, SoD se nepočítá, PATCH S bez podmínky odkazu, S nejde do
  odmítnutých, E zamčená je „prázdná“, E z ruky je „prázdná“, pořadí Z před E, echo se neporovná, otisk bez E,
  chyba PATCH S shodí přepojení, `kOdstraneni` od klienta projde, rejstřík `deal:S` zůstane.
- Kolo `testovaci_kolo.sh --bez-mutaci --proti origin/test` → očekávaná SHODA (cena ani dokument se nemění).
- Mez do `BEZPECNOST_MEZE.md` (pod B284: nové číslo přidělí koordinace / J. V.), příručka správce.

## 7. Otázky pro J. V. (přes koordinaci; doporučená varianta první)

- **Q1 Co je „prázdná“ kalkulace.** a) *Doporučuji:* založil ji webhook a nemá odeslanou, prodanou ani
  vytištěnou variantu — bez ohledu na to, že ji někdo otevřel a uložil (autosave po otevření z Pipedrive je
  běžný); náhled ukáže, kdo ji naposledy uložil. b) Navíc ji od webhooku nikdo neuložil (`pdCerstva`) — přísnější,
  ale v praxi skoro nikdy neplatí. c) Měřit cenu varianty — nejde spolehlivě (výchozí šachta má cenu).
- **Q2 „Označit k odstranění“.** a) *Doporučuji:* zaškrtávátko v potvrzení (výchozí zaškrtnuto), štítek
  v Přehledu nabídek, smaže jen administrátor dnešním mazáním. b) Jen odpojit, bez příznaku.
- **Q3 Prodej zapsaný do starého dealu.** a) *Doporučuji:* nepřenášet; v S nic kromě odkazu nemazat; náhled
  upozorní, že hodnotu a fázi nového dealu je třeba zapsat (zápis prodeje znovu / ručně). b) Přepojení prodané
  zakázky se zapsaným prodejem odmítnout.
- **Q4 Odkaz ve starém dealu nejde smazat (chyba Pipedrive).** a) *Doporučuji:* přepojení platí, varování
  a protokol „smažte ručně“ (jako „Zrušit vazbu“). b) Přepojení odmítnout (nový deal už odkaz má — opakovat).

## 8. Verdikt Fable 2 (30. 11.) — přijato P1–P9 beze změny smyslu

- **P1** pořadí: čtení → PATCH N → zápis E → zápis Z → rejstřík webhooku → TEPRVE PAK kontrolní čtení N a PATCH S
  (obojí varování, výsledek druhým zápisem do protokolu). Dojde-li čas, PATCH S se nepošle („smažte ručně“).
- **P2** těsně před PATCH N zakázku přečíst znovu (razítko); po PATCH čerstvou kopii Z (a E) znovu posoudit —
  změna (prodej, tisk, E už není prázdná) = 409 s větou „odkaz v dealu N už míří na zakázku …“, nic dalšího.
- **P3** u přepojené Z smazat `pdStav`, `pdZadani`, `pdOdeslani` / `pdOrgVitez` / `pdOrgDealu` starého dealu;
  zápis prodeje na „čeká“.
- **P4** (krok C) tvrdé výluky prázdné E navíc: `pdOdeslani`, vítěz „zapsano“, objednané, další zákazníci,
  víc variant / strana, kterou webhook nezakládal. „K odstranění“ výchozí zaškrtnuto jen když E od založení
  neuložil člověk; příznak drží server na všech cestách, nepřejde do klonu, smaže se novým navázáním E, akce
  „zrušit označení“ (administrátor).
- **P5** otisk bez stavu odkazu v S (ověří se před PATCH S); v otisku režim, S, soubor a razítko E, razítko Z.
- **P6** a) odpojení E vedoucím = rozšíření meze → otázka Q5 pro J. V.; b) „prodaná“ i z historie prodeje.
- **P7** zámky deal → zakázka ověřeny grepem: webhook, prodej, odeslání, organizace-vítěz berou deal → zakázka
  (klíče `pd_webhook/`, `pd_prodej/`, `pd_odeslani/`, `pd-org-vitez/`), nikdo zakázka → deal.
- **P8** testy doplněny (počty volání po dealech, stará kopie z prohlížeče, webhook po B, hraniční vstupy,
  časový limit, P2, P3, P6b, osobní údaje).
- **P9** B a C jako dva samostatné commity; B sloučitelné bez C.
- Q5 (pro J. V. přes koordinaci): odpojení prázdné kalkulace z webhooku smí i vedoucí obchodu (doporučeno a).
