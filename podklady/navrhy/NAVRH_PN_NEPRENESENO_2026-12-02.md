# Návrh #857 PN — Nepřenesené do Pipedrive (2. 12. 2026, verze 2)

Jen návrh, žádný kód. Větev `claude/navrh-pn` nad 306db202 (integrace v2.12.5). Verze 2 zapracovává revizi
PORADCE FABLE 2 (P1–P8, směr ANO) a rozhodnutí J. V. 2. 12. (O1–O8, § 8). Plán dávek (§ 9) jde ještě k Fable 2.

## Ve zkratce pro J. V.

Tisk už dnes na Pipedrive nečeká a výsledek zápisu si zakázka pamatuje. Chybí tři věci: (1) nikdo se nedozví,
že něco nedošlo, když obchodník okno zavře nebo vypadne síť; (2) neexistuje jeden seznam „co dohrát“; (3) chybu
vidí jen ten, kdo tiskl. Návrh: server založí **záznam „Pipedrive – nepřeneseno“ u zakázky** (zdroj pravdy),
značku v rejstříku pro Přehled nabídek a k tomu **připomínku** jako zrcadlo. Obchodník vidí své, vedoucí
a administrátor všechny. **„Dohrát do Pipedrive“** otevře dnešní náhled „dnes / nově“ a po potvrzení zapíše.
Nic se samo neopakuje a **nic z toho nikdy nezastaví ani nezdrží uložení nebo tisk** (P1).

## 1. Kde dnes kalkulátor zapisuje do Pipedrive

| místo | spouští | chyba dnes | bez dealu | výpadek / timeout |
|---|---|---|---|---|
| **Odeslání nabídky** `functions/pd_odeslani.mjs` (údaje dealu, fáze, poznámka, Word) | po prvním tisku CN karta s náhledem → „Zapsat“ | 502/504 + krok `chyba` v `pdOdeslani` + protokol; okno „Nabídka platí“ | karta „není navázaná… (nabídka platí)“, 409 `bezDealu`, **nic se neuloží** | náhled: řádek v kartě, nic se neuloží; zápis: krok `chyba`. `onlineApi` nemá timeout, síťová chyba = text prohlížeče |
| **Prodej** `functions/pd_prodej.mjs` (+ **kontakty vítěze** `lib/pd_kontakty_vitez.mjs` v témž PATCH) | „Prodáno“ → náhled → „Zapsat prodej“ | `prodano.pipedrive.stav = 'chyba'` + protokol; okno „Prodej platí dál“ | náhled se nenačte, nic se neuloží | jako odeslání |
| **Organizace vítěze** `lib/pd_org_vitez.mjs` | automaticky po prodeji s víc zákazníky | `pdOrgVitez` `chyba / vice / bez-ico / neovereno / strop`; „Zkusit zápis znovu“ | nic | `chyba` |
| **Poznámky šachet a zákazníků** `lib/pd_poznamka.mjs` ze `zakazky.mjs` | každé uložení (vypínače) | stav v zakázce, uložení nezastaví | nic | srovná příští uložení (už dnes) |
| **Navázání / přepojení / zrušení vazby, oprava firmy** `pd_vazba`, `pd_organizace` | ručně | okno, nic se nezmění | — | 502/504; `vazbaNeulozena` = odkaz v dealu je, vazba ne |
| **Webhook** `functions/pd_webhook.mjs` (odkaz na kalkulaci) | automatizace v účtu | `odkazDoDealu: 'nezapsano'` jen v odpovědi | — | nikdo v aplikaci to nevidí |

Ověření fáze po zápisu (#826 prodej, FO #842 odeslání): automatizace „Povinný kontakt“ v5 může vrátit fázi;
dnes jen okno `PROD_PD_FAZE_VRACENA` a stav `faze: 'vracena'`.

## 2. Kdy záznam vzniká

Jen se zapnutým zápisem (`PIPEDRIVE_ZAPIS = ano`, napojení nastavené — O2) a jen od nasazení PN (O3).

| spouštěč | druh / důvod | kdy NEvzniká |
|---|---|---|
| Tisk CN **bez dealu**, obchodník zvolí „deal doplním později“ (O5) | `odeslani` / `bezDealu` | volba „zakázka deal mít nebude“ (jen stopa); nabídka jen pro dalšího zákazníka; dotisk |
| **Prodej bez dealu** | `prodej` / `bezDealu` | — |
| **Chyba spojení / timeout / 5xx** při zápisu (krok `chyba`) | podle místa / `spojeni`, `casLimit`, `pipedrive` | spadl jen náhled → řeší „nerozhodnuto“ |
| **Nerozhodnuto** (O1, P2): zámek CN s dealem starší 30 min bez kroku zápisu a bez „Nezapisovat“ | `odeslani` / `nerozhodnuto` | počítá se **odvozeně** (viz níže) |
| **Prodej s dealem nezapsaný** (O8, P3): prodej starší 30 min, `prodano.pipedrive` chybí nebo `ceka` — i po přepojení NAV-B | `prodej` / `nerozhodnuto` | odvozeně, jako výš |
| **Částečný zápis odeslání** (P3): údaje dealu `zapsano`, poznámka nebo Word `chyba` / `zahajeno` | `odeslani` / `castecne` | Word přiložený ručně a záznam zrušen |
| **Fáze vrácena** (#826, FO) nebo **ověření fáze nedoběhlo** (P3): `overuje` déle než 30 min | `faze` / `vracena`, `neovereno` | `overena` |
| **Odmítnutí serverem**: `zastaveno` (ztracený deal, cizí CN, #832), `jinyDeal`, `neovereno` | podle místa / `odmitnuto` | `zmeneno`, `zamekNeulozen` |
| **Organizace vítěze** `chyba / vice / bez-ico / neovereno` | `organizace` | `shoda`, `zapsano` |
| **Kontakty vítěze** (O7, P3): pole vymazané (osoba nenalezena / víc shod) nebo nevyměněné (hledání nedoběhlo), osoba dealu nevyměněná | `kontakty` | všechna pole vítěze zapsaná |
| **Bez práva `crm.pipedrive`** u tiskaře | `odeslani` / `bezPrava` | — |
| **Webhook** `odkazDoDealu: 'nezapsano'` (O6) | `odkaz` | `beze-zmeny` |

**Nikdy nevzniká:**
- vědomé **„Nezapisovat“** (O4) → krok `odmitnuto` {kdo, kdy} jako stopa;
- pravidla „jen poznámka“ (ne-řídící varianta, prodaná zakázka);
- vypnutý zápis;
- poznámky šachet a zákazníků (srovná uložení);
- ruční akce NAV-A/B/C a oprava firmy.

**Odvozené spouštěče (P2):** při čtení se nic nezapisuje. „Nerozhodnuto“ a „ověření nedoběhlo“ se
neukládají při otevření ani při výpisu seznamu.
- Rejstřík zakázek nese značku s časem zámku a stavem kroku. Přehled i seznam z ní stav **spočítají**.
- Trvalým záznamem se stav stane až při nejbližším **uložení** zakázky (serverová část uložení).

Duplicity: na *zakázka × varianta × zámek × druh* je nejvýš jeden otevřený záznam. Další selhání zvýší
`pocet` a přepíše poslední větu.

## 3. Informační okno

**Při tisku bez dealu** (O5) se nejdřív ukáže volba:

> **Zakázka není navázaná na deal v Pipedrive.** Nabídka se vytiskne se starou ruční řadou.
> [Deal doplním později] → záznam vznikne · [Zakázka deal mít nebude] → jen stopa kdo/kdy

**Po chybě zápisu nebo odmítnutí:**

> **Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.**
> Důvod: {Pipedrive neodpověděl včas | Spojení se nepodařilo | Pipedrive vrátil fázi — chybí kontaktní osoba |
> Server zápis odmítl: {věta}}. Záznam „Pipedrive – nepřeneseno“ je uložený u zakázky a v připomínkách;
> vedoucí nebo administrátor ho později dohraje. **Nic dalšího dělat nemusíte.**
> [Rozumím] [Zkusit zápis teď] (jen u chyby spojení a s právem)

Okno nahrazuje dnešní hlášky. Tisk ani prodej neruší.

U prodeje platí totéž, jen s textem „Prodej platí“.

Při výpadku sítě klient nic neukládá. Okno řekne „Záznam se založí, jakmile bude spojení“ a postará se
o to odvozený spouštěč.

## 4. Záznam: zdroj pravdy, zrcadlo, limity (P1, P7, P8)

**Zdroj pravdy = `zak.pdNeprenes`**:
- píše jen server, vzor `pdOdeslaniDrz`;
- hodnota z prohlížeče se zahodí;
- Duplikovat ho maže;
- obnova **z otisku ano, ze souboru ne**.
```
{ id: 'PN-<n>', druh: 'odeslani'|'prodej'|'organizace'|'kontakty'|'faze'|'odkaz',
  duvod: 'bezDealu'|'spojeni'|'casLimit'|'pipedrive'|'odmitnuto'|'nerozhodnuto'|'castecne'|'bezPrava'|'vracena'|'neovereno',
  varianta, zamekKdy, cislo (z papíru), deal | '', kdo {email, jmeno}, kdy, pocet, posledni {kdy, veta ≤ 300},
  pole: [klíče POLE_DEALU],                      // bez hodnot a cen
  stav: 'otevreny'|'dohran'|'zrusen', uzavrel {kdo, kdy, pozn ≤ 300}, pripominka: 'P-…' }
```
- Číslo `PN-<n>` je jedinečné v zakázce, `n` je pořadí. Hodnoty a ceny se nekopírují, při dohrání je složí
  server z uložené zakázky a ukáže je dnešní náhled.
- Nejvýš 20 záznamů na zakázku. Uzavřené vypadávají od nejstaršího, otevřené nevypadnou. 21. otevřený se
  nezaloží, jen řádek v protokolu.
- **Rejstřík zakázek** (`uloRejstrikZaznam`) dostane značku `pn: { otevrene, kandidat }`. `kandidat` je čas
  zámku nebo prodeje pro odvozený spouštěč. Z rejstříku vychází značka v Přehledu nabídek a seznam.

**Připomínka = zrcadlo** ve store `pripominky`. Jde ji kdykoli znovu vyrobit podle `PN-<n>`.
- Tvar: `typ: 'pipedrive'` (z UI ho poslat nejde, 400), `autor: 'system'` (pevná hodnota mimo tvar e-mailu,
  zaregistrovat ji nejde), `vlastnik` = autor zakázky, `kontext.zakazka`, `pn`. Text je z pevné šablony bez
  cen, hodnot, osob a údajů z Pipedrive.
- Mimo `limitDen` a vypínač připomínek. Ke koordinaci (klíč B257) **nikdy**.
- Viditelnost: obchodník podle `vlastnik`, vedoucí a administrátor všechny. Je to nové pravidlo jen pro tento
  typ, ostatní typy se nemění.
- Stav připomínky se řídí jen záznamem (dohrán → `hotovo`, zrušen → `zamitnuto`), ručně ne.
- **Retence maže jen uzavřené** připomínky, otevřenou typu `pipedrive` nikdy (P8).
- Strop 200 nových za den a 500 otevřených. Nad stropem se zrcadlo nezaloží, ale záznam u zakázky
  a značka v rejstříku platí dál. Seznam na to upozorní.

**P1 — PN nikdy nebrzdí.**
- Chyba úložiště připomínek, strop i výjimka v PN skončí větou v protokolu zakázky („PN: připomínka se
  nezaložila — dorovná se při dalším uložení“). Uložení, tisk, prodej ani zápis do Pipedrive se kvůli tomu
  nezastaví a nevrátí chybu.
- Zápis zrcadla má pevnou časovou mez (≤ 300 ms). Když ji překročí, odloží se na další uložení.
- Chybějící zrcadlo (`pripominka` prázdná nebo připomínka smazaná) dorovná každé další uložení zakázky.
  Stejně se srovná stav po obnově ze zálohy.

## 5. „Dohrát do Pipedrive“ (P5, P6)

- **Kdo smí:**
  - role **Administrátor** nebo **Vedoucí** (= vedoucí obchodu; starý název se převádí na „Vedoucí“), role
    z relace na serveru;
  - **a k tomu** právo `crm.pipedrive`;
  - online a se zapnutým zápisem.
  Obchodník má jen dnešní „Zkusit zápis teď“ podle dnešních práv.
- Tlačítko otevře **dnešní náhled** místa (`pd_odeslani`, `pd_prodej`, `organizace vitez`; kontakty přes
  náhled prodeje) s tabulkou „dnes / nově“ a otiskem. Zápis jde **touž** akcí `zapis`.
- **Klient nic o PN neposílá (P5).** Server po každém úspěšném kroku (pole nebo prodej `zapsano`, organizace
  `zapsano`/`shoda`, fáze `overena`, Word a poznámka `zapsano`, kontakty kompletní) sám uzavře otevřený
  záznam stejné *zakázky × varianty × zámku × druhu* jako `dohran`. Uloží, kdo dohrál, a přepne zrcadlo na
  `hotovo`. Totéž platí, když uspěje obchodníkovo „Zkusit znovu“.
- **Bez dealu:** Dohrát se nabídne **jen tomu, kdo smí navázat** (B284). Nejdřív proběhne NAV-A s náhledem
  a potvrzením, pak náhled odeslání. Číslo na papíře zůstává ze staré ruční řady, CN v dealu se přepíše jen
  zaškrtnutím (NAV-A).
- **Datum odeslání = datum zámku** (`nabidkaDatum`), ne den dohrání. Platí pro poznámku i pole „Datum nabídky“.
- **Změna mezitím (P4):**
  - zámek odemčen nebo nahrazen, varianta smazaná → server záznam **sám zruší** s pevným důvodem „zastaralý —
    zámek varianty se změnil“ (při uložení);
  - deal jiný (přepojení) → náhled jde na nový deal a okno to řekne;
  - zakázka mezitím prodaná → odeslání zapíše jen poznámku (R3) a nabídne se dohrání prodeje;
  - ztracený deal nebo cizí CN → dnešní zastavení, záznam zůstane otevřený.
- **Souběh:** záznam se mění jen ve výhradním úseku zakázky nad **čerstvou kopií** (čtení uvnitř úseku).
  Druhý správce dostane „už dohráno“ nebo `zmeneno`. Mezi instancemi funkce platí B158 jako jinde. Zámek
  varianty ani číslo se nemění.

## 6. Zrušení („už není potřeba“)

- Smí administrátor a vedoucí. Právo `crm.pipedrive` netřeba, protože se nesahá do Pipedrive.
- Důvod je povinný (10–300 znaků).
- Stopa: `uzavrel` v záznamu, protokol zakázky („PN-12 zrušen: …“) a průběh zrcadla.
- Obchodník nezruší nic.
- Zrušený záznam se znovu neotevře. Nové selhání založí nový záznam.

## 7. Návrh meze B??? (číslo přidělí koordinace)

- **B??? — server zakládá seznam nepřenesených zápisů u zakázky a připomínky typu `pipedrive` (#857 PN).**
  · Záznam `pdNeprenes`, značku rejstříku a zrcadlo zakládá **jen server** ze spouštěčů § 2.
    - Hodnota z prohlížeče se zahodí.
    - Obnova z otisku záznam převezme, ze souboru ne. Zrcadla se dorovnají při dalším uložení.
    - Typ `pipedrive` z UI → 400.
    - `autor: 'system'` nejde zaregistrovat jako účet.
  · **Nikdy nebrzdí (P1):** chyba PN je jen věta v protokolu. Uložení, tisk, prodej ani zápis se nezastaví
    a nepřekročí pevnou mez.
  · **Čtení nic nezapisuje (P2):** odvozené spouštěče se počítají z rejstříku, trvale se zapíšou jen při uložení.
  · **Klient záznam nevybírá (P5):** uzavírá ho server po úspěšném kroku, parametr od klienta neexistuje.
  · **Role (P6):** vidí vlastník zakázky, vedoucí a administrátor.
    - Dohrát smí vedoucí nebo administrátor s `crm.pipedrive`, u bez dealu jen kdo smí navázat (B284).
    - Zrušit smí vedoucí nebo administrátor.
    - Role je z relace na serveru.
  · Dohrání jde dnešní branou místa (vazba B235/B236, `PIPEDRIVE_ZAPIS`, strop, otisk). Automatické opakování není.
  · Zrcadlo nenese ceny, hodnoty polí, osoby, e-maily z Pipedrive ani snímek a ke koordinaci nejde.
  · Stropy: 20 záznamů na zakázku; 200 nových zrcadel za den, 500 otevřených. Nad strop platí jen záznam
    a značka.
  · Stopa: protokol zakázky (založení, dohrání, zrušení, automatické zrušení), průběh zrcadla, log funkce
    (jen číslo dealu a PN).
  **Co nehlídá:**
  - Vedoucí uvidí číslo zakázky i cizích obchodníků. Totéž dnes vidí v Přehledu nabídek.
  - Odvozený stav se stane záznamem až uložením. Seznam ho ukazuje hned, ale zakázku, kterou nikdo neuloží,
    nese jen značka.
  - Souběh dvou instancí může založit dva záznamy téhož druhu. Sloučí je další uložení.
  - Neuložený zámek (upravený prohlížeč) záznam nezaloží. Platí to i dnes pro nabídku samotnou.

## 8. Rozhodnutí J. V. (2. 12. 2026)

- **O1** ano, 30 min, odvozeně podle P2.
- **O2** při vypnutém zápisu nezakládat.
- **O3** jen od nasazení.
- **O4** „Nezapisovat“ bez záznamu, jen stopa.
- **O5** tisk bez dealu: volba „deal doplním později“ založí záznam, „zakázka deal mít nebude“ zanechá jen
  stopu kdo/kdy.
- **O6** webhookový odkaz evidovat.
- **O7** kontakty vítěze evidovat (druh `kontakty`).
- **O8** prodej s dealem bez zápisu evidovat se stejnou lhůtou 30 min.

Otevřené zůstává jen číslo meze (koordinace) a schválení meze J. V. před zapnutím Pipedrive na main.

## 9. Plán dávek

**Pořadí:** #850 → **PN1** → **PN2** → zapnutí Pipedrive na main → **#849**.
- #849 (organizace a osoba dalšího zákazníka při tisku) přidá vlastní spouštěč přes API PN1
  (`pdNeprenesZaloz`). Druh bude `zakaznik`, důvod podle výsledku (`chyba`, `vice`, `bez-ico`).
- Pole záznamu zůstanou stejná, `pole` = klíče organizace a osoby.
- PN1 má druh `zakaznik` v seznamu rezervovaný, aby #849 neměnila tvar ani zrcadlo.

### PN1 — server a jádro (≈ 7 h)

1. **Jádro `src/pd_neprenes.js`** (čisté, sdílené s UI):
   - tvar, `pdNeprenesNorm`;
   - odvození `pdNeprenesKandidati(zak, ted)` (nerozhodnuto, prodej bez zápisu, fáze nedoběhla, zastaralé);
   - deduplikace, stropy, `pdNeprenesUzavri(zak, druh, varianta, zamekKdy, kdo)`;
   - texty důvodů a šablona zrcadla.
2. **Server `netlify/lib/pd_neprenes.mjs`:**
   - `pdNeprenesDrz` (vzor `pdOdeslaniDrz`);
   - `pdNeprenesZaloz` a `pdNeprenesPoKroku` ve výhradním úseku zakázky, vše v `try` → protokol (P1);
   - `pdNeprenesZrcadlo` (časová mez, dorovnání).
3. **Spouštěče:**
   - `functions/pd_odeslani.mjs`: `selhani`, `bezDealu`, `zastaveno`, krok `odmitnuto` z „Nezapisovat“
     (nová akce `odmitnout`), poznámka/Word chyba, ověření fáze;
   - `functions/pd_prodej.mjs`: `selhani`, kontakty;
   - `lib/pd_org_vitez.mjs`;
   - `functions/pd_webhook.mjs` (odkaz);
   - `functions/pd_vazba.mjs` (NAV-B ruší a zakládá „prodej čeká“);
   - `lib/zakazka_kontrola.mjs` při uložení: Drz, první zámek CN bez dealu s volbou O5 (stopa z UI jako
     `zamek.bezDealu: 'pozdeji' | 'nikdy'`, server ji jen převezme u nového zámku), odvozené kandidáty →
     záznam, P4 zastaralé, dorovnání zrcadel.
   - Úspěch kroku všude volá `pdNeprenesPoKroku` (P5).
4. **Rejstřík:** `src/uloziste.js` `uloRejstrikZaznam` → `pn: { otevrene, kandidat }`.
5. **Připomínky:**
   - `src/pripominky.js`: typ `pipedrive` jen ze serveru, `autor:'system'`, `vlastnik`, viditelnost, mimo
     koordinaci a `limitDen`, retence jen uzavřených;
   - `pripominkaSystemova()` přes `netlify/lib/pripominky_modul.cjs` ve výhradním úseku `pripominky-nova`;
   - `functions/pripominky.mjs` odmítne typ z UI.
6. **`functions/pd_neprenes.mjs`:** `seznam` (z rejstříku a záznamů, jen čtení) a `zrusit` (role, důvod).
7. **Obnova:** `functions/obnova.mjs` a `lib/zalohovani.mjs` → otisk ano, soubor ne. `pripominkaObnovaOciste`
   pustí typ `pipedrive` jen s `autor:'system'`.

**Testy PN1** (každý s pojistkou: selže před opravou, projde po ní):
- `netlify/test_pn_neprenes.mjs` (simulátor):
  - každý spouštěč § 2 a každé „nevzniká“ (vypnutý zápis, Nezapisovat, O5 „nikdy“, jen poznámka);
  - duplicity a stropy (20, 200, 500 → značka);
  - P1: vadné úložiště připomínek a výjimka → uložení i zápis 200, věta v protokolu, příští uložení dorovná;
  - P2: GET seznamu a otevření zakázky nezapíšou nic (razítko beze změny);
  - P5: `pn` od klienta se ignoruje, úspěch uzavře jen svůj druh a zámek;
  - P4: zastaralé;
  - pád mezi zápisem zakázky a zrcadla;
  - smazaná zakázka (zrcadlo zůstane a seznam ji označí, dohrát nejde);
  - obnova z otisku i ze souboru;
  - role: obchodník 403 na dohrát a zrušit, vedoucí bez `crm.pipedrive` dohrát 403, bez dealu bez B284 nic;
  - zrcadlo bez cen a mimo koordinaci;
  - datum = datum zámku.
- `src/test_pn_neprenes.js`: jádro, odvození s falešnými hodinami (`netlify/pomoc_falesne_hodiny.mjs`).
- Doplnit `netlify/test_pripominky.mjs` (**ostatní typy beze změny**, `system` nejde zaregistrovat, retence),
  `netlify/test_prava.mjs`, `netlify/test_po_116_odeslani.mjs`, `netlify/test_klp_pd_prodej.mjs`,
  `netlify/test_nav_bc.mjs`.

**Mutace [PN]** jádra i serveru:
- stropy, lhůta 30 min, role a právo;
- podmínky uzavření (`zapsano`, druh, zámek);
- vypnutý zápis, „Nezapisovat“ a O5 „nikdy“;
- `try` kolem PN (P1) a zákaz zápisu při čtení (P2).

Mapu chycení obnovit (`nastroje/mutace_mapa.mjs --z-logu`).

### PN2 — rozhraní (≈ 5 h)

1. `src/ui/zamek_ui.js` a `src/ui/odeslani_pd_ui.js`:
   - volba O5 při tisku bez dealu;
   - informační okno § 3;
   - „Nezapisovat“ → akce `odmitnout`;
   - `onlineApi` s časovým limitem jen pro tyto zápisy (síťová chyba = věta, ne text prohlížeče).
2. `src/ui/sod_ui.js`: okno u prodeje.
3. `src/ui/pripominky_ui.js`:
   - filtr „Pipedrive – nepřeneseno“;
   - u položky „Dohrát do Pipedrive“ (otevře zakázku a dnešní náhled; bez dealu nejdřív NAV-A z
     `src/ui/pd_vazba_ui.js`) a „Zrušit…“ s důvodem.
4. Přehled nabídek: značka z rejstříku (`pn.otevrene`, odvozený `kandidat`).
5. Testy:
   - `overit_pn_neprenes.mjs` (Playwright): bez dealu obě volby O5, výpadek simulátoru, nerozhodnuto
     s posunutými hodinami, dohrání, zrušení, obchodník nevidí cizí, vedoucí vidí vše;
   - XSS ve větě a v čísle zakázky;
   - `src/test_pn_ui.js`;
   - mutace [PN] UI.

**Kolo:** obě dávky `testovaci_kolo.sh --proti origin/test` → **SHODA** (cena ani dokument se nemění).

**Revize:** plán PN1 (Fable 2) → rozdíl před sloučením. Mez B??? schválí J. V. před zapnutím Pipedrive na main.

Mimo PN, k ověření koordinací: `vice_zakazniku_ui.js` ř. 768 (KLP: kontakty se přepíší) a ř. 901
(`VZ_ORG_KONTAKT`: doplňte kontakt ručně) si nejspíš odporují. Může jít o nález.
