# REVIZE KLP2 — poradce Fable 3 (3. 12. 2026)

Rozsah: `d6066766..d2d4d1b01eb1c17739d6aaf5c639c9157b562703` na `claude/klp2` (základ integrace v3.12.2).
Podklady: `CLAUDE.md`, `PREDAVKA.md`, `BEZPECNOST_MEZE.md` (oddíl KLP2, revize B287), `podklady/ROZHODNUTI_LOG.md` (3. 12.).

## Verdikt: SLOUČIT PO OPRAVÁCH

Před sloučením vyřešit R1 (rozhodnutí J. V. + oprava), R2 (oprava) a R3 (rozhodnutí J. V. + oprava).
R4 a R5 jdou opravit v téže dávce nebo zapsat do roadmapy.

## Co jsem ověřil

- Sady dávky zelené: `test_nav_bc.mjs` 117/0, `test_850_cislo_deal.mjs` 36/0, `test_klp_pd_kontakty.mjs` 35/0,
  `test_vz_webhook.mjs` 65/0, `src/test_850_cislo_deal.js` 72/0, `src/test_klp_n1_prodej_cteni.js` 33/0,
  `overit_klp2_ridici.mjs` 13/0 (nad vlastním sestavením).
- Porovnání sestavení proti `origin/test` (d606676): viz oddíl „Porovnání“ na konci.
- Vlastní sondy nad kopií harnessu `test_nav_bc.mjs` (skutečné funkce, simulátor Pipedrive) a v prohlížeči nad
  `overit_klp2_ridici.mjs`. Sondy nejsou v repu; výsledky jsou u nálezů.
- Celé kolo ani mutace jsem znovu nepouštěl — beru hlášení dávky (kolo 4 ZELENÁ ČÁST).

Co drží (zkoušeno přes API, ne jen v UI):

- N1: obchodník nové číslo z dealu nezaloží v žádném zápisu (`OPR-CN-0n`, malá písmena, mezery, `TEST-`, jiná řada,
  číslo jen v hlavičce PROJ, doplnění čísla PROJ do vlastní zakázky) — vždy 409 `cisloZDealu`.
- N2: `….N` a `….N.X` jako nové číslo 409 pro všechny role.
- Obchodník dál ukládá kalkulaci založenou webhookem (číslo uložená verze nese).
- Přepojení přes `pd_vazba` odmítá neodeslanou i po zrušení vazby (posudek nezávisí na dnešním `pdDealId`);
  čerstvá kopie se před zápisem posuzuje znovu (`pdPrepojeniPosud` → `pdCisloZDealuPosud`).
- Webhook N3: obě větve vracejí 409 před jakýmkoli zápisem (zakázka, rejstřík, deal).
- #858: `pdOrgVitez` píše jen server (`pdOrgVitezDrz`), stav „shoda“ nese id organizace i v ostrém kódu
  (`pd_org_vitez.mjs:296`); režim se počítá stejně v náhledu i zápisu, zápis jde přes otisk náhledu.
- Zápis do Pipedrive: KLP2 nepřidává žádný nový PATCH; #858 přidává jen čtení `GET /api/v2/persons/<id>`
  (nejvýš 6 na náhled / zápis prodeje) a rozšiřuje, kdy stávající PATCH prodeje přepíše kontakty (viz R3).
- Obnova ze zálohy kontrolu vzniku čísla přeskakuje — obnovu smí jen administrátor (`obnova.mjs:397`), v pořádku.

## Nálezy

### R1 — vysoká — #859: u už prodaných zakázek s víc zákazníky se změní režim DPH ve smlouvě

Místo: `src/vice_zakazniku.js:805` (`VZ_KL_POLE_ZAKAZNIKA_NAVIC`), čtení `src/kryci.js:794–805` (`kryciHodnota`
v pohledu zákazníka → `vzKlRucni`), test `src/test_klp_n1_prodej_cteni.js` („ruční režim DPH bez vlastníka patří z1“).

Scénář (data vzniklá před KLP2, víc zákazníků je na main zapnuto od 25. 11.):
1. Zakázka A (z1) + B (z2), prodáno B, B je řídící.
2. Obchodník po prodeji v krycím listu ručně zvolí „Režim DPH ve smlouvě“ pro B (typicky „česká DPH“ u nepodnikatele
   nebo SVJ — výchozí je přenesená povinnost; u cizího DIČ je volba povinná). Staré sestavení hodnotu uloží do
   `kl.hodnoty.sodDphRezim` bez vlastníka. Smlouva se vytiskne s touto volbou.
3. Po nasazení KLP2 se hodnota bez vlastníka čte jako hodnota z1. Vítěz B ji nedostane.

Výsledek sondy (prodaná zamčená varianta, vítěz z2, `kl.hodnoty.sodDphRezim = „česká DPH…“` bez vlastníka):
- data smlouvy v pohledu vítěze: `SOD_DPH_REZIM` = věta o přenesené daňové povinnosti místo české DPH;
- krycí list na obrazovce a podklad zápisu prodeje do dealu (pole „Sazba DPH“, `pd_mapa.mjs:181`): přenesená povinnost;
- vítěz s cizím DIČ: `sodData` hodí „Smlouva o dílo nevznikne: není zvolený režim DPH“ — dotisk nejde a pole je po
  prvním tisku SoD zamčené (`ZAMEK_PRODANO_SOD_POLE`), bez „Odemknout prodej“ ho nejde doplnit.

Je to tichá změna textu už podepsané smlouvy při dotisku a změna hodnoty v dealu při opakovaném zápisu prodeje.
Rozhodnutí J. V. z 3. 12. počítá jen s případem „ruční volba původního zákazníka A, pak výměna řídícího“. Případ
„volba vítěze po prodeji“ v datech vypadá stejně a rozhodnutí ho nepokrývá. Pravidlo v `kryci.js:94` říká
„uložená volba se nemění“.
Porovnání sestavení tento případ v pevné sadě nemá (proto SHODA bez `--ocekavane`).

Návrh opravy (otázka pro J. V., doporučená varianta a):
- (a) Hodnota `sodDphRezim` BEZ značky vlastníka platí dál jako sdílená pro všechny zákazníky varianty (stará data).
  Po zákaznících se čte jen hodnota se značkou (`vzVlastnik`, `hodnotyZakaznika`). Nový zápis značku dostane vždy
  (to už `vzKlZapisRucni` dělá — ověřeno sondou) a `vzKlZafixuj` při výměně řídícího u NEZAMČENÉ varianty hodnotu
  bez značky připíše z1 (od té chvíle platí rozhodnutí J. V.). Prodané a odeslané varianty se nezmění.
- (b) Jen u prodané varianty: hodnota bez značky patří vítězi (`prodano.zakaznik`).
- (c) Nechat, jak je, a před nasazením do main vypsat dotčené zakázky (víc zákazníků, vítěz ≠ z1, ruční
  `sodDphRezim` bez značky) a opravit je ručně.
K opravě přidat test se scénářem výš (data tisku SoD vítěze před a po) a případ do pevné sady porovnání.

### R2 — střední — NAV-B: zákaz přepojení neodeslané kalkulace jde obejít dvěma uloženími

Místo: `netlify/lib/zakazka_kontrola.mjs:485–497` — podmínka `n(stara.pdDealId) === r.deal`.

Scénář (sonda S1, administrátor; stejně autor zakázky, kterou sám založil — tedy i vedoucí u čísla, které založil):
1. Neodeslaná kalkulace `OPR-CN-1118`, `pdDealId` 1118. Uložení bez `pdDealId` → projde, štítek „k odstranění“.
2. Uložení s `pdDealId` 1119 → projde (200). Uložená verze už deal nemá, blok O9 se přeskočí; `cdInvariantZmena`
   ani `cdVznikText` číslo, které uložená verze nese, neposuzují.
Výsledek: kalkulace s číslem dealu 1118 navázaná na deal 1119. Rozhodnutí J. V. 3. 12. říká „odmítnout … pro všechny
role, nic se nezmění“. Přes `pd_vazba` tatáž dvojice kroků správně končí 409 (test „odpojená neodeslaná E“).

Návrh opravy: v `zakazka_kontrola.mjs` posuzovat každou ZMĚNU `pdDealId` na neprázdnou hodnotu u kalkulace s číslem
z dealu, bez ohledu na dnešní deal uložené verze: `r && n(zak.pdDealId) !== n(stara.pdDealId) && n(zak.pdDealId) &&
n(zak.pdDealId) !== r.deal` → `cdZtrataDealu(stara, nový)` → `odmitnout` 409 / `jenAdmin` 403. Návrat na vlastní deal
(`nový === r.deal`) dál projde. Test: dvoukrok přes `/api/zakazky` končí 409 a `pdDealId` zůstává prázdné; pojistka =
dnes projde 200.

### R3 — střední — #858: osoba bez organizace se počítá jako „cizí“ a zapne přepis kontaktů

Místo: `netlify/lib/pd_kontakty_vitez.mjs:92` — `(Number(…org_id…) || 0) !== rezim.org`.

Scénář: zakázka s víc zákazníky prodaná řídícímu (organizace dealu se neměnila, stav „shoda“). Kontaktní osoba dealu
nebo některé z pěti polí nese osobu, která v Pipedrive nemá přiřazenou organizaci (běžné u osob založených z e-mailu).
`org_id` je prázdné → 0 ≠ organizace vítěze → režim přepisu. V režimu se zapisují jen osoby dohledané V ORGANIZACI
vítěze; pole, jehož osobu dohledání v organizaci nenajde, se vymaže (test F „vymaže se“). Správné kontakty vítěze
bez přiřazené organizace tak z dealu zmizí, a to i u prodeje řídícímu, kde se dřív neměnilo nic.
Rozhodnutí J. V.: přepis, „pokud kontakty / osoba dealu patří JINÉ organizaci než vítěz“. Osoba bez organizace jiné
organizaci nepatří. Zápis jde přes náhled „dnes / nově“ s potvrzením, proto střední, ne vysoká.

Návrh opravy (otázka pro J. V., doporučeno a): (a) osobu bez organizace nepočítat — `cizi` jen pro `org_id > 0`
a různé od vítěze; (b) počítat ji jako cizí (dnešní chování) a napsat to do B287 a věty náhledu.
V obou případech doplnit test s osobou bez organizace (dnes chybí; mutace „[KLP2] #858: cizí osoba se nepozná“ to
nerozliší).

### R4 — nízká — správce vazby založí druhou kalkulaci s číslem téhož dealu jiným zápisem čísla

Místo: `src/cislo_deal.js:158–168` (`cdVznikText`), věta „obsazené číslo hlídá jméno souboru (kolize B10)“
v `BEZPECNOST_MEZE.md` (KLP2, „Co nehlídá“).

Scénář (sonda S3, vedoucí): deal 1120 už má `OPR-CN-1120.json`. Nová zakázka s `pdDealId` 1120 a číslem
`OPR-CN-01120`, `opr-cn-1120`, `TEST-OPR-CN-1120` (na ostrém webu) nebo `OVP-CN-1120` (jiná řada) → vždy 200
a nový soubor. `cdRozloz` tyto tvary bere jako číslo dealu 1120, jméno souboru je ale jiné, takže kolize B10 nic
nechytí. Jen role správce, proto nízká; věta v mezích ale slibuje víc, než kód drží.

Návrh opravy: nové číslo z dealu přes `/api/zakazky` pustit jen v kanonickém tvaru (`c.trim() === cdCislo(deal,
strana, test prostředí serveru)`), jinak 409 s větou; nebo upravit větu v mezích. Test: čtyři tvary výš → 409.

### R5 — nízká — N3: věta u nové kalkulace mluví o kalkulaci, která neexistuje

Místo: `netlify/lib/pd_webhook.mjs:198–201`, volání `netlify/functions/pd_webhook.mjs:207` (větev `!stara`).

V první větvi žádná kalkulace na tomto webu není, věta přesto říká „kalkulace tu má číslo TEST-OPR-CN-n“.
Návrh: parametr „nová“ → „kalkulace by tu dostala číslo …“. Znění je text pro uživatele — schvaluje J. V.

## Poznámky mimo rozsah (neblokují)

- I1 (stav před KLP2): obchodník přečísluje kalkulaci z webhooku na starou ruční řadu jako nový soubor a nový soubor si
  nese `pdDealId` téhož dealu (sonda S7, 200) — na jeden deal pak míří dvě kalkulace. Není to číslo z dealu, KLP2 to
  nemění; doporučuji položku do roadmapy (při novém souboru `pdDealId` nepřebírat, nebo hlídat rejstřík deal → soubor).
- I2: `pd_vazba.mjs:484–486` zapíše do protokolu „nabídka z ní odešla — přepojil administrátor“ pro každé `cdCil.tyka`.
  Po R2 sem neodeslaná nedojde; do té doby je věta u čerstvé kopie teoreticky nepřesná.
- I3: `vzKlSdilena` čte snímek zámku i u polí `nezmrazovat`. V seznamu `VZ_PRODEJ_SOD_KONTROLA` dnes takové pole
  není, bez dopadu.

## Kvalita testů

- Nové testy nejsou prázdné: commity uvádějí pojistky („před změnou FAIL, po změně OK“), tvrzení kontrolují stav
  po akci (soubor nevznikl, `pdDealId` beze změny, pole CN dealu beze změny), ne jen kód odpovědi.
- Mutace [KLP2]: jádro 9, server 12; zpřísnění `test_vz_webhook.mjs` (věta „žádná kalkulace nemá“) je věcné.
- Oprava `test_mutace_mapa.mjs` (`KNG_MUTACE_ZMENENE` se nedědí) je správná a jen v nástroji.
- Mezery: chybí scénáře R1 (ruční volba vítěze po prodeji ve starých datech), R2 (dvoukrok) a R3 (osoba bez
  organizace). Test „ruční režim DPH bez vlastníka patří z1“ dnešní chování R1 zafixoval jako správné.

## Odpovídá chování rozhodnutím J. V. z 3. 12.?

| rozhodnutí | stav |
|---|---|
| #850 N1/N2 číslo z dealu jen webhook / správce vazby, kopie 409 | ano (výhrada R4 u správce) |
| NAV-B přepojení neodeslané = 409 s radou, bez štítku | přes `pd_vazba` ano; přes `/api/zakazky` jen jednokrokově (R2) |
| #850 N3 věta o jiném prostředí, 409 zůstává | ano (R5 znění) |
| #858 přepis kontaktů i při „shoda“, když osoby patří jiné organizaci | ano; navíc i u osob bez organizace (R3) |
| #859 varianta a, `sodDphRezim` pole zákazníka | ano pro nové zápisy; stará data prodaných zakázek R1 |

## Porovnání sestavení

`bash nastroje/testovaci_kolo.sh --jen porovnani --proti origin/test` nad d2d4d1b: **401 kalkulací, 401 shodných,
0 rozdílných** (0 očekávaných, 0 neočekávaných). Hlášení dávky SHODA 401/401 potvrzeno — cenu KLP2 nemění.
Pevná sada ale nemá zakázku s víc zákazníky, vítězem ≠ z1 a ruční volbou režimu DPH, takže R1 nevidí.
