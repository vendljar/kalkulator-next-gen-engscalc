# REVIZE OP30 #853 — oprava vytištěné nabídky do 30 minut

Revizor: PORADCE FABLE 4, 3. 12. 2026. Rozdíl: `622c0968..249dd23f` na větvi `claude/op30-oprava-tisku`
(společný předek s `claude/klp2`; viz R6). Podklady: `podklady/navrhy/NAVRH_OP30_2026-12-03.md`, rozhodnutí J. V.
1. 12. 2026 (#853), `BEZPECNOST_MEZE.md` oddíl OP30 a B290. Pokusy jen proti simulátoru Pipedrive a paměťovému
úložišti (harness z `netlify/test_op30_oprava.mjs`), nic se nezapisovalo na web ani do Pipedrive.

## Verdikt: SLOUČIT PO OPRAVÁCH

Před sloučením opravit R1 a R2 (obojí jde přes API obejít, ověřeno pokusem). R3 doporučuji opravit v téže dávce.
R4–R7 jsou drobné, R6 je úkol při slučování. Mez B290 doporučuji J. V. schválit až s opravou R1 a R2.

## Co je v pořádku (ověřeno)

- **Čas určuje server.** Lhůta se počítá z uloženého `zamek.prijato` a `Date.now()` serveru. Podvržené `kdy`,
  `lhutaOd`, `zamek.prijato` v záznamu i v historii server zahodí (`uloZamekRazitkaDrz` drží historii, kopie zámku je
  z uložené verze). Zámek bez `prijato` lhůtu nemá.
- **Kdo smí odemknout.** Jen autor z uložené verze (`stara.autor`; tělo požadavku ho nepřepíše — cizí obchodník po
  uložení s `autor` = on zůstal cizí, 403). Vedoucí 403. Administrátor dál kdykoli, příznak `op30` mu server sundá,
  když podmínky nesplní.
- **Prodaná a SoD.** Prodaná varianta i zakázka 403. SoD i `sodProj` v `typ` nebo `tisky[]` aktuálního zámku
  i historie 403; sundání tisku SoD z požadavku nepomůže.
- **Odemčení a nový zámek v jednom požadavku** server odmítne (409).
- **Mazání v Pipedrive.** `pdOdeslani` (včetně `predchozi[]`) klient nezapíše — podvržený záznam server zahodil.
  Maže se jen id, které kalkulátor sám nahrál, po GET se shodou deal / název / velikost / aktivní. Cizí soubor,
  přejmenovaný soubor, soubor převzatý podle názvu a Word po odemčení administrátorem zůstaly. Požadavek ke
  starému zámku po odemčení končí 409 a nic nenahraje.
- **Dotisky.** Dotisk `prijato` nemění (drží ho `uloZamekRazitkaDrz`), dotisk SoD opravu zavře.
- **Tisk nezávisí na Pipedrive (#857).** Odemčení i nový tisk jdou přes `/api/zakazky`; Pipedrive se čte jen při
  změně dvojice deal ↔ číslo. OP30 nic nepřidává.
- **Pravidlo TEST.** OP30 ho nemění; mazání jde jen do dealu, který prošel `pdDealPatriZakazce`.
- Testy `netlify/test_op30_oprava.mjs` 45/45 a `src/test_op30_zamek.js` 31/31 prošly. Sloučení s aktuální
  `origin/claude/klp2` (16aa696) je bez konfliktu.

## Nálezy

### R1 — VYSOKÁ — lhůtu jde prodlužovat donekonečna a stopu odeslané nabídky smazat

- **Místo:** `netlify/lib/zakazka_kontrola.mjs` (větev `odemcene`, ř. ~656–686), `src/uloziste.js`
  `uloKontrolaZamku` (hlídá jen zamčené varianty), `src/zamek.js` `op30LhutaOd`.
- **Scénář (ověřeno pokusem, vše 200):** autor vytiskne v čase T0. V T0 + 25 min odemkne opravou. V dalším uložení
  pošle tutéž variantu pod NOVÝM `id` bez `odemceni[]` a rovnou zamčenou (nebo ji jen smaže a založí novou).
  Server to vezme jako smazání konceptu a nový první tisk: stejné číslo nabídky, `prijato` = teď, historie prázdná.
  `op30Posud` pak dává celých 30 minut znovu a další oprava projde s `lhutaOd` = druhý tisk. Opakovat jde bez konce.
- **Druhý důsledek:** smazáním odemčené varianty zmizí ze zakázky jediná stopa první odeslané nabídky (kopie zámku
  v `odemceni[]`). Protokol zakázky odemčení nezapisuje, takže v zakázce nezůstane nic. Před OP30 to obchodník
  udělat nemohl, protože zámek sám nesundal.
- **Návrh opravy:** variantu, která má v uložené verzi `odemceni[]` (aspoň záznam `op30`), nesmí ne-administrátor
  smazat ani jí změnit `id` — 403 s větou (obdoba důvodu `chybi` v `uloKontrolaZamku`). K tomu zapsat odemčení
  opravou do protokolu zakázky (kdo, kdy, důvod, číslo), ať stopa nezávisí jen na variantě. Test: po odemčení poslat
  variantu s novým `id` bez historie → 403; smazání → 403; administrátor smí.

### R2 — VYSOKÁ — číslo nabídky jde změnit v tomtéž uložení jako nový tisk

- **Místo:** `src/zamek.js` `op30CisloZmena` (první řádek: `variantaUzamcena(v)` → `''`),
  `netlify/lib/zakazka_kontrola.mjs` ř. ~769–776.
- **Scénář (ověřeno):** po odemčení opravou pošle autor jedno uložení, ve kterém změní příponu varianty a zároveň
  variantu zamkne. `op30CisloZmena` zamčenou variantu přeskočí, kontrola nového zámku jen ověří, že číslo zámku sedí
  s údaji zakázky. Výsledek 200, číslo `OPR-CN-1086` → `OPR-CN-1086.7`. Poznámka v Pipedrive přitom tvrdí „stejné
  číslo nabídky“. Test v dávce zkouší změnu čísla jen u nezamčené varianty.
- **Návrh opravy:** na serveru porovnat číslo i u NOVÉHO zámku (varianta v uložené verzi nezamčená, poslední záznam
  `odemceni[]` je `op30`): `zamek.cislo` nového zámku musí být stejné jako `zamek.cislo` v tom záznamu, jinak 403
  (ne-administrátor). Test: změna přípony + zámek v jednom uložení → 403.

### R3 — STŘEDNÍ — po opravě se může za nový Word vzít starý (stejný název i velikost)

- **Místo:** `netlify/functions/pd_odeslani.mjs` `souborKrok` (hledání `shoda`, množina `stare`).
- **Scénář (ověřeno):** první Word kalkulátor nenahrál, jen převzal podle názvu a velikosti (`uz`, bez `nahrano`) —
  třeba po ztracené odpovědi nahrání nebo když ho k dealu přiložil člověk. Po opravě má nový Word stejný název
  (stejné číslo a den). Když má i stejnou velikost, krok „soubor“ najde starý soubor, ohlásí „Soubor nabídky už
  u dealu je“ a nový Word nenahraje. U dealu zůstane neopravený dokument a poznámka říká „Opraveno“.
  `stare` vylučuje jen soubory z `predchozi[]`, kam se převzatý soubor nedostane.
- **Proč teď:** dřív stejný název po odemčení vznikal zřídka (jen administrátor), po OP30 je to běžný stav.
- **Návrh opravy:** id souboru z předchozího stavu varianty přenést do nového stavu vždy; u nenahraného se stavem,
  který se nikdy nemaže (např. `cizi`), a při hledání shody ho vyloučit stejně jako `predchozi[]`. Test: scénář
  výše s Wordem stejné velikosti → nový Word se nahraje, převzatý zůstane.

### R4 — NÍZKÁ — stav `chyba` u mazání se nikdy nezopakuje; souběh přepíše `smazano`

- **Místo:** `pd_odeslani.mjs` `souborKrok` (návrat `tento.stav === 'zapsano'` před `smazPredchozi`), `smazPredchozi`.
- **Scénář:** DELETE selže přechodně (502, 429) → `predchozi[].stav = 'chyba'`. Další krok „soubor“ skončí hned na
  „už zapsáno“ a `smazPredchozi` se nezavolá; filtr `ceka | chyba` je tak pro `chyba` mrtvý kód. Starý Word zůstane
  a z kalkulátoru ho smazat nejde. Při dvou souběžných krocích „soubor“ dostane druhý DELETE 404 a zapíše `chyba`
  přes `smazano` prvního.
- **Návrh opravy:** v návratu „už zapsáno“ zavolat `smazPredchozi`, když něco čeká; ve `zaznamenej` nepřepisovat
  stav `smazano`; 404 / 410 na DELETE brát jako „už není“.

### R5 — NÍZKÁ — náhled slibuje smazání Wordu, který se už nesmaže

- **Místo:** `pd_odeslani.mjs` větev `nahled` (`p.stav !== 'smazano'`), `src/ui/odeslani_pd_ui.js`.
- **Scénář (ověřeno):** starý Word skončil `ponechano` (jiná velikost). Další náhled dál hlásí „po přiložení nového
  Wordu se smaže starý Word…“ a karta „smaže se jen starý Word“. Nic se už nesmaže.
- **Návrh opravy:** v náhledu brát jen stav `ceka` (a `chyba`, pokud se podle R4 bude opakovat) a jen dokud nový
  Word není přiložen.

### R6 — ÚKOL PŘI SLUČOVÁNÍ — dávka nestojí nad aktuální `claude/klp2`

- `origin/claude/klp2` má dva novější commity (1b6aa21, 16aa696 — pravidlo TEST v `/api/zakazky`, limit 2,5 s).
  Rozdíl `origin/claude/klp2..249dd23f` proto ukazuje jejich vrácení (`zakazky.mjs`, `test_vsd_pd_poznamka.mjs`,
  `test_nav_bc.mjs`, `test_vz_poznamka.mjs`, mez KLP2). Dávka je nevrací, jen je nemá. Zkušební sloučení je čisté.
- **Návrh:** před sloučením do integrace sloučit do větve aktuální `claude/klp2` a kolo zopakovat. Čtyři „předem
  padající“ testy z předávky by po tom měly projít (opravují je právě ty dva commity) — ověřit v kole.

### R7 — DROBNOSTI

- `OP30_POZNAMKA_PD` v `src/zamek.js` se nikde nepoužívá; text poznámky drží `PD_ODESLANI_OPRAVENO`. Jednu smazat.
- Věta v dotazu při odemčení slibuje „starý Word, který přiložil kalkulátor, se smaže“ bez podmínky. Doplnit
  „pokud ho v Pipedrive nikdo nezměnil“, nebo větu zkrátit.
- Mutace [OP30] 17/17 díry R1 a R2 nezachytily, protože na ně chybí testy; po opravě doplnit mutace k novým
  kontrolám.

## Otázky pro J. V. (přes koordinaci)

1. **R1 — smí autor po odemčení opravou variantu smazat?** Doporučuji NE (jen administrátor); jinak lhůta ani
   stopa nedrží.
2. **O2 z návrhu:** autor = autor zakázky, ne ten, kdo tiskl. Důsledek: nabídku vytištěnou vedoucím nebo
   administrátorem smí autor do 30 minut odemknout; zakázku založenou webhookem s technickým účtem jako autorem
   neopraví nikdo kromě administrátora. Doporučuji ponechat a zapsat do „co nehlídá“.
3. **B290:** doporučuji schválit po opravě R1–R3. Skutečné chování `DELETE /api/v1/files/{id}` (koš, 404 nebo
   `active_flag: false` po smazání) je ověřené jen na simulátoru; první ostrý zápis zkusit na dealu TEST.

---

## DOREVIZE (3. 12. 2026 večer) — opravy R1–R7

Revidován stav větve `claude/op30-oprava-tisku` na commitu **2503f3b** (commity oprav fc1a8d1, c62214a, 8d014df).
Commit `6a58ea6c…` ze zadání na vzdáleném repu není (`not our ref`); beru hlavu větve. Sloučenou integraci v3.12.7
a KLP2 jsem nerevidoval. Sondy proti simulátoru; testy `netlify/test_op30_oprava.mjs` 60/60, `src/test_op30_zamek.js` 31/31.

### Verdikt: SLOUČIT PO OPRAVÁCH (zbývají D1 a D2, obě malé)

| nález | stav | ověření sondou |
|---|---|---|
| R1 smazání / nové id | opraveno zčásti — viz D1, D2 | nové id bez historie + tisk → 403; smazání a náhrada jinou variantou → 403; administrátor smí; odemčení se zapisuje do protokolu a záznam nejde vymazat |
| R2 číslo se zámkem | opraveno | přípona + zámek v jednom uložení → 403 „číslo nabídky zůstává stejné“; tisk se stejným číslem 200; administrátor smí |
| R3 převzatý Word | opraveno | převzatý Word jde do `predchozi[]` jako `cizi`; nový Word stejné velikosti se nahraje (1× POST), převzatý zůstane, nic se nemaže |
| R4 opakování mazání | opraveno | DELETE selže → `chyba`, nový Word zapsán; další krok „soubor“ nenahrává, jen smaže (1× DELETE, stav `smazano`); třetí volání nic |
| R5 náhled | opraveno | po `ponechano` náhled smazání neslibuje; po `chyba` ano |
| R6, R7 | hotovo | větev má aktuální KLP2 a integraci; nepoužitá konstanta pryč, text dotazu doplněn |

### D1 — STŘEDNÍ — lhůtu jde dál obnovit druhou variantou se stejným číslem

- **Místo:** `netlify/lib/zakazka_kontrola.mjs` (kontrola nového zámku; oprava R1 hlídá jen smazání a změnu id).
- **Scénář (ověřeno, 200):** autor odemkne opravou (první tisk před 25 min). Odemčenou variantu nechá být a
  v témž uložení přidá druhou variantu s TOUŽ příponou, tedy týmž číslem `OPR-CN-1034`, rovnou zamčenou. Server ji
  přijme jako nový první tisk; `op30Posud` jí dává celých 30 minut. Postup jde opakovat. Stopa první nabídky tentokrát
  zůstává (odemčená varianta i protokol), ale pravidlo J. V. „tisk lhůtu neprodlužuje“ takto neplatí a zakázka má
  dvě varianty s jedním číslem nabídky.
- Tuhle cestu jsem v první revizi nezkoušel (zkoušel jsem jen změnu id a smazání); patří k R1.
- **Návrh opravy:** ne-administrátor nesmí zamknout variantu s číslem, které nese zámek v záznamu `op30` JINÉ
  varianty téže zakázky (403: „vytiskněte opravenou variantu“). Obecněji: dvě varianty téže zakázky se stejným
  číslem z papíru při novém zámku odmítnout. Test: scénář výše → 403.

### D2 — NÍZKÁ — záznam protokolu o opravě nejde smazat, ale jde přepsat

- **Místo:** `zakazka_kontrola.mjs` (`protokolDopln(zak, op30Zaznamy)`).
- **Scénář (ověřeno):** klient pošle protokol, ve kterém záznamu „Oprava v lhůtě 30 min“ změní `kdo` a `co`.
  Uloží se 200 a v zakázce je „Nikdo / přepsáno“. Doplnění vrací jen chybějící záznamy, změněný nechá.
  Doklad v `odemceni[]` drží (ten klient nepřepíše), takže stopa úplně nemizí.
- **Návrh opravy:** záznamy s `kde` = „Oprava v lhůtě 30 min“ z těla požadavku zahodit a vzít je vždy z uložené
  verze (plus nový od serveru). Test: přepsaný i podvržený záznam → v uložené verzi původní text.

### Pro J. V.

Otázka 1 z první revize (smí autor smazat variantu odemčenou opravou?) je v kódu vyřešena doporučenou variantou
„nesmí, jen administrátor“ — čeká na potvrzení. Mez B290 doporučuji schválit po opravě D1.

### Doplněk k dorevizi — ochrana R4 „zapsané smazano souběh nepřepíše“ bez testu

Koordinace potvrdila revidovaný stav (hlava 2503f3b; kolo běželo nad 37ee9b4d, rozdíl jen `PREDAVKA.md` — ověřeno).

- **Ochrana funguje (ověřeno sondou).** Souběh jsem nahradil háčkem simulátoru `poPozadavku`: mezi GET a zápisem
  výsledku se do uložené zakázky zapíše `smazano` jako od druhého požadavku. Případ „po GET, DELETE dostane 404“:
  odpověď „soubor v Pipedrive už není“, uložený stav zůstal `smazano`. Případ „po DELETE“: uložený stav zůstal
  `smazano` se značkou souběžného zápisu.
- **Závažnost bez ochrany: nízká.** Špatný soubor se smazat nemůže ani při regresi — před každým DELETE je GET
  s ověřením id, dealu, názvu a velikosti. Regrese by jen zapsala nepřesný stav (`chyba` nebo `ponechano` místo
  `smazano`) a zavádějící větu do protokolu.
- **Doporučení:** test doplnit společně s opravou D1 a D2, stejným háčkem (asi 15 řádků), a k němu mutaci
  „`p.stav !== 'smazano'` pryč“. Do „co nehlídá“ to nepatří — chování hlídané je, jen nemá pojistku. Sloučení to
  samo neblokuje.

---

## DRUHÁ DOREVIZE (3. 12. 2026 noc) — rozdíl `2503f3b..05255184` (D1, D2, test souběhu R4)

### Verdikt: SLOUČIT

Sondy proti simulátoru, `netlify/test_op30_oprava.mjs` 66/66.

- **D1 opraveno.** Druhá varianta se stejným číslem, rovnou zamčená → 403 „číslo nabídky už nese jiná varianta“.
  Ve dvou krocích (nejdřív nezamčená kopie, pak zámek) → zámek 403. Legitimní cesty fungují: klon s jinou příponou
  se vytiskne, opravená varianta se vytiskne znovu se stejným číslem, běžná zakázka se dvěma variantami s vlastními
  čísly projde.
- **D2 opraveno.** Přepsaný i podvržený záznam protokolu „Oprava v lhůtě 30 min“ server zahodí a vrátí původní
  z uložené verze; prázdný protokol záznam nesmaže.
- **Test souběhu R4 doplněn** (oba případy: DELETE vrátí 404, oba smazali) i s mutací; k D1 a D2 přibyly tři mutace.

Otevřené zůstává jen rozhodnutí J. V.: potvrdit, že variantu odemčenou opravou smí smazat jen administrátor,
a schválit mez B290. První skutečné mazání souboru v Pipedrive zkusit na dealu TEST (ověřeno jen simulátorem).
