# Návrh #857 PN — Nepřenesené do Pipedrive (2. 12. 2026)

Jen návrh, žádný kód. Větev `claude/navrh-pn` nad 306db202 (integrace v2.12.5). Revize: PORADCE FABLE 2.
Zadání a rozhodnutí J. V. 2. 12.: `podklady/ROZHODNUTI_LOG.md` (řádek #857).

## Ve zkratce pro J. V.

Tisk už dnes na Pipedrive nečeká a výsledek zápisu si zakázka pamatuje. Chybí tři věci: (1) nikdo se nedozví, že něco nedošlo, když obchodník
okno zavře nebo vypadne síť; (2) neexistuje jeden seznam „co dohrát“; (3) chybu vidí jen ten, kdo tiskl.
Návrh: server sám založí **záznam „Pipedrive – nepřeneseno“** u zakázky a k němu **připomínku nového typu**.
Obchodník uvidí své, vedoucí a administrátor všechny. Tlačítko **„Dohrát do Pipedrive“** otevře dnešní
náhled „dnes / nově“ a po potvrzení zapíše. Nic se samo neopakuje.

## 1. Kde dnes kalkulátor zapisuje do Pipedrive

| místo | spouští | chyba dnes | bez dealu | výpadek / timeout |
|---|---|---|---|---|
| **Odeslání nabídky** `functions/pd_odeslani.mjs` (údaje dealu, fáze, poznámka, Word) | po prvním tisku CN karta s náhledem → „Zapsat“ | 502/504 + krok `chyba` v `pdOdeslani` + protokol; okno „Zápis se nepovedl… Nabídka platí“ | karta: „není navázaná… nic se nezapsalo (nabídka platí)“, 409 `bezDealu`, **nic se neuloží** | náhled: červený řádek v kartě, nic se neuloží; zápis: krok `chyba`. Klient (`onlineApi`) nemá vlastní timeout, síťová chyba = surový text prohlížeče |
| **Prodej** `functions/pd_prodej.mjs` (+ **kontakty vítěze** `lib/pd_kontakty_vitez.mjs` ve stejném PATCH) | „Prodáno“ → náhled → „Zapsat prodej“ | `prodano.pipedrive = {stav:'chyba'}` + protokol; okno „Prodej platí dál“ | náhled se vůbec nenačte, nic se neuloží | jako odeslání |
| **Organizace vítěze** `lib/pd_org_vitez.mjs` (`/api/pd/organizace` `vitez`) | automaticky po prodeji s víc zákazníky | `pdOrgVitez` stav `chyba / vice / bez-ico / neovereno / strop`; blok „Zkusit zápis znovu“ | nic | stav `chyba` |
| **Poznámky šachet a zákazníků** `lib/pd_poznamka.mjs` z `zakazky.mjs` | každé uložení (vypínače) | stav v `pdPoznamkaSachty/…Zakaznici`, uložení nezastaví | nic | srovná **příští uložení** (už dnes) |
| **Navázání / přepojení / zrušení vazby, oprava firmy** `pd_vazba`, `pd_organizace` | správce ručně | okno „…se nepovedlo“, nic se nezmění | — (to je cesta k dealu) | 502/504, nic se nezmění; `vazbaNeulozena` = odkaz v dealu je, vazba ne |
| **Webhook** `functions/pd_webhook.mjs` (odkaz na kalkulaci) | automatizace v účtu | `odkazDoDealu: 'nezapsano'` jen v odpovědi Pipedrivu | — | totéž; nikdo v aplikaci to nevidí |

Po zápisu se fáze ověřuje (#826 prodej, FO #842 odeslání): automatizace „Povinný kontakt“ v5 může vrátit
fázi 23 → 22; dnes jen okno `PROD_PD_FAZE_VRACENA` a stav `faze: 'vracena'`.

## 2. Kdy záznam vzniká

| spouštěč | druh záznamu | kdy NEvzniká |
|---|---|---|
| **Bez dealu**: první zámek CN (`nabidka*`) uložený na serveru, zakázka bez `pdDealId` | `odeslani` / `bezDealu` | zakázka jen pro dalšího zákazníka (deal vede řídící); dotisk; SoD a ostatní dokumenty |
| **Bez dealu u prodeje**: prodej uložen, `pdDealId` chybí | `prodej` / `bezDealu` | — |
| **Chyba spojení / timeout / 5xx Pipedrive** při zápisu (krok `chyba`) | podle místa | jen náhled spadl a obchodník kartu zavřel → viz „nerozhodnuto“ |
| **Nerozhodnuto**: zámek s dealem, ale za **30 min** ani zápis, ani vědomé „Nezapisovat“ (spadla síť, zavřené okno) | `odeslani` / `nerozhodnuto` | vznikne při nejbližším kontaktu se serverem (uložení nebo otevření zakázky) |
| **Pipedrive vrátil fázi** (#826 / FO, `vracena`) | `faze` | fáze ověřena |
| **Odmítnutí serverem**: `zastaveno` (ztracený deal, cizí CN, #832), `jinyDeal`, `neovereno` (vazba) | podle místa, `odmitnuto` | `zmeneno` (otisk — jen nový náhled), `zamekNeulozen` (krátké čekání) |
| **Organizace vítěze** `chyba / vice / bez-ico / neovereno` | `organizace` | `shoda`, `zapsano`, `bez-prava` jen u obchodníka, když stejný zápis udělá někdo s právem |
| **Bez práva `crm.pipedrive`**: tiskl uživatel bez práva | `odeslani` / `bezPrava` | — |
| **Webhook** `odkazDoDealu: 'nezapsano'` | `odkaz` | `beze-zmeny` |

Záznam **nevzniká** nikdy:
- při vědomém **„Nezapisovat“**: nově se uloží jako krok `odmitnuto` s tím, kdo a kdy (stopa), záznam se nezakládá;
- u ne-řídící varianty, která zapisuje „jen poznámku“, a u prodané zakázky „jen poznámka“: to jsou pravidla, ne výpadek;
- při `PIPEDRIVE_ZAPIS` vypnutém nebo napojení nenastaveném: jinak by main před zapnutím zaplavil seznam (O2);
- u poznámek šachet a zákazníků, které srovná příští uložení;
- u NAV-A/B/C a opravy firmy: to jsou ruční akce správce s okamžitou odpovědí.

Duplicity: na kombinaci *zakázka × varianta × zámek × druh* je nejvýš jeden otevřený záznam. Další selhání
jen zvýší počitadlo a přepíše poslední chybu.

## 3. Informační okno

Okno se ukáže hned po tisku (bez dealu), po chybě zápisu nebo po odmítnutí. Nahrazuje dnešní hlášky
a tisk ani prodej neruší.

> **Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.**
> Důvod: {Zakázka není navázaná na deal | Pipedrive neodpověděl včas | Spojení se nepodařilo |
> Pipedrive vrátil fázi — chybí kontaktní osoba | Server zápis odmítl: {věta}}.
> Záznam „Pipedrive – nepřeneseno“ je uložený u zakázky a v připomínkách. Vedoucí nebo administrátor
> ho později dohraje. **Nic dalšího dělat nemusíte.**
> [Rozumím] [Zkusit zápis teď] (druhé tlačítko jen u chyby spojení a s právem)

Při výpadku sítě klient záznam založit nemůže. Okno pak řekne „Záznam se založí, jakmile bude spojení“.
Založí ho server spouštěčem „nerozhodnuto“ (§ 2), klient si nic neukládá.

## 4. Tvar záznamu a kde leží

**U zakázky** v poli `zak.pdNeprenes` (píše jen server, vzor `pdOdeslaniDrz`, Duplikovat maže):
```
{ id: 'PN-<n>', druh: 'odeslani'|'prodej'|'organizace'|'faze'|'odkaz',
  duvod: 'bezDealu'|'spojeni'|'casLimit'|'pipedrive'|'odmitnuto'|'nerozhodnuto'|'bezPrava'|'faze',
  varianta, zamekKdy, cislo (číslo z papíru), deal (nebo ''),
  kdo {email, jmeno} (kdo tiskl / prodal), kdy, pocet, posledni {kdy, veta ≤ 300},
  pole: [klíče POLE_DEALU, které se měly zapsat],   // bez hodnot
  stav: 'otevreny'|'dohran'|'zrusen', uzavrel {kdo, kdy, pozn ≤ 300}, pripominka: 'P-…' }
```
- **Hodnoty ani ceny se nekopírují** — při dohrání je server složí z uložené zakázky a ukáže je dnešní náhled.
- Limity: nejvýš 20 záznamů na zakázku. Když je plno, nejstarší uzavřený vypadne. Otevřený nevypadne nikdy,
  21. otevřený se nezaloží, jen se zapíše do protokolu. Text věty nejvýš 300 znaků (pevné věty serveru, ne surový text Pipedrive).

**Připomínka**: store `pripominky` (klíč `p/P-…`, číslování `citac`). Tvar se rozšíří:
- `typ: 'pipedrive'` (nový typ, z UI ho poslat nejde), `autor: 'system'`;
- `vlastnik` = autor zakázky (e-mail, kvůli viditelnosti);
- `kontext.zakazka {cislo, varianta, soubor}`, text z pevné šablony („Nepřeneseno do Pipedrive: {druh}, {důvod}, deal {id|bez dealu}“), `pn: 'PN-<n>'`.

Pravidla připomínky typu `pipedrive`:
- mimo `limitDen` a vypínač připomínek; vlastní strop 200 nových za den, 500 otevřených;
- **viditelnost**: obchodník podle `vlastnik`, vedoucí a administrátor všechny (dnes vidí vedoucí jen své — nové pravidlo jen pro tento typ);
- ke koordinaci (klíč B257) **nikdy** (nese číslo zakázky);
- stav jen podle záznamu (dohrán → `hotovo`, zrušen → `zamitnuto`), ručně ne; mazání po `uchovatDni`, záznam u zakázky zůstává.

Seznam: v připomínkách filtr **„Pipedrive – nepřeneseno“** a v Přehledu nabídek značka u zakázky.

## 5. „Dohrát do Pipedrive“

- Smí **administrátor a vedoucí**, jen online a jen se zapnutým zápisem. Obchodník tlačítko nevidí, má jen „Zkusit zápis teď“ podle dnešních práv.
- Tlačítko otevře **dnešní náhled** místa (`pd_odeslani`, `pd_prodej`, `organizace vitez`) s tabulkou
  „dnes / nově“ a otiskem; zápis jde **touž** akcí `zapis`, jen s `pn: 'PN-<n>'` pro uzavření.
- **Bez dealu**: nejdřív NAV-A „Navázat na deal…“ (B284, náhled + potvrzení), pak teprve náhled odeslání.
  Po #850 navázání nepřečísluje vytištěnou nabídku. Číslo na papíře zůstává ze staré ruční řady a CN
  v dealu se přepíše jen zaškrtnutím (NAV-A).
- **Změna mezitím**:
  - zámek varianty jiný (odemčeno, znovu vytištěno) → záznam je „zastaralý“, nabídne se jen Zrušit;
  - deal jiný (přepojení) → náhled jde na **nový** deal a okno to řekne;
  - zakázka mezitím prodaná → odeslání zapíše jen poznámku (dnešní pravidlo R3) a nabídne se „Dohrát prodej“;
  - deal ztracený nebo cizí CN → dnešní zastavení, záznam zůstane otevřený.
- **Zámky**: dnešní výhradní úseky na deal a zakázku; záznam se mění jen v úseku zakázky; druhý správce
  naráz dostane `zmeneno` nebo „už dohráno“; zámek varianty ani číslo se nemění.
- **Uzavření**: úspěšný krok (pole/prodej `zapsano`, org `zapsano/shoda`, fáze `overena`) uzavře záznam
  `dohran` s tím, kdo dohrál (i když uspěje obchodníkovo „Zkusit znovu“); připomínka → `hotovo`. Uzavírá jen server.

## 6. Zrušení („už není potřeba“)

Zrušit smí **administrátor a vedoucí**, jen s povinným důvodem (10–300 znaků). Stopa: `uzavrel` v záznamu,
protokol zakázky („PN-12 zrušen: …“) a průběh připomínky. Obchodník nezruší nic, ani svůj záznam.
Zrušený záznam znovu neotevře nic. Nové selhání založí nový.

## 7. Návrh meze B??? (číslo přidělí koordinace)

- **B??? — server sám zakládá připomínky a zakázka nese seznam nepřenesených zápisů (#857 PN).**
  · Záznam `pdNeprenes` a připomínku typu `pipedrive` zakládá **jen server** ze spouštěčů v § 2.
    Hodnota z prohlížeče se při uložení zahodí, obnova ze souboru ji nepřebírá. Z UI typ `pipedrive` poslat nejde (400).
  · Připomínka nese jen číslo zakázky, druh, důvod (pevná věta) a číslo dealu. Nenese ceny, hodnoty polí,
    osoby, e-maily z Pipedrive ani snímek. Ke koordinaci nejde.
  · Vidí ji vlastník zakázky, vedoucí a administrátor. Dohrát a zrušit smí vedoucí a administrátor, role z relace na serveru.
  · Dohrání jde dnešní branou místa (vazba B235/B236, `crm.pipedrive`, `PIPEDRIVE_ZAPIS`, strop, otisk),
    jen přidá uzavření záznamu. Automatické opakování není.
  · Stropy: 20 záznamů na zakázku, 200 nových připomínek typu `pipedrive` za den, 500 otevřených. Nad strop jen protokol.
  · Stopa: protokol zakázky (založení, dohrání, zrušení), průběh připomínky, log funkce (jen číslo dealu a PN).
  **Co nehlídá:**
  - Vedoucí uvidí číslo a název zakázky i cizích obchodníků. Totéž dnes vidí v Přehledu nabídek.
  - Spouštěč „nerozhodnuto“ vznikne až při dalším kontaktu se serverem. Zakázka, kterou už nikdo neotevře, zůstane bez záznamu (O3).
  - Souběh dvou instancí funkce může založit dva záznamy téhož druhu. Ty se sloučí při dalším zápisu do zakázky.
  - Neuložený zámek (upravený prohlížeč) záznam nezaloží — platí i dnes pro nabídku samotnou.

## 8. Otázky pro J. V.

- **O1 Nerozhodnuto**: zakládat záznam, když obchodník po tisku do 30 min nezapíše ani neodmítne?
  *Doporučeno: ano, 30 min.* Jinak výpadek sítě uprostřed karty nikdo neuvidí.
- **O2 Vypnutý zápis** (`PIPEDRIVE_ZAPIS` ne, main dnes): záznamy nezakládat?
  *Doporučeno: nezakládat.* Po zapnutí na main se nepřenesené počítají od data zapnutí.
- **O3 Staré zakázky**: jednorázově projít zakázky s vytištěnou CN bez zápisu a založit záznamy?
  *Doporučeno: ne, jen od nasazení PN.* Případně jen náhled seznamu pro administrátora.
- **O4 Nezapisovat**: má vědomé „Nezapisovat“ zůstat bez záznamu (jen stopa kdo/kdy)?
  *Doporučeno: ano.*
- **O5 Bez dealu u staré ruční řady natrvalo**: zakládat záznam u každé takové nabídky, i třeba u zahraničního rychlého odhadu?
  *Doporučeno: ano.* Vedoucí ho jedním kliknutím zruší s důvodem, ale v seznamu se ukáže.
- **O6 Webhook**: nezapsaný odkaz na kalkulaci v dealu evidovat jako záznam (dohrání = jen odkaz)?
  *Doporučeno: ano, v dávce PN2.*

## 9. Dávky, odhad, testy

**PN1 — server (≈ 6 h)**, po #850:
- `lib/pd_neprenes.mjs` (čistá logika): tvar, `pdNeprenesNorm`, `pdNeprenesDrz`, deduplikace, stropy, uzavření.
- Spouštěče:
  - `selhani` a `bezDealu` v `pd_odeslani` a `pd_prodej`;
  - `pd_org_vitez`;
  - ověření fáze;
  - první zámek CN bez dealu v `zakazka_kontrola.mjs` (místo `vzServerRazitka`, ř. 385);
  - „nerozhodnuto“ při uložení zakázky;
  - akce `odmitnuto` pro „Nezapisovat“.
- Připomínky: `src/pripominky.js` typ `pipedrive`, `autor:'system'`, `vlastnik`, viditelnost, mimo koordinaci a `limitDen`; interní zápis `pripominkaSystemova()` ve výhradním úseku `pripominky-nova`.
- `functions/pd_neprenes.mjs`: `seznam`, `zrusit` a parametr `pn` u zápisů.
- Testy:
  - `netlify/test_pn_neprenes.mjs` (simulátor): spouštěče § 2 i „nevzniká“, duplicity, stropy, role, cizí vlastník, zahození z prohlížeče, bez cen v připomínce, mimo koordinaci;
  - `src/test_pn_neprenes.js`;
  - doplnit `test_prava.mjs`, `test_pripominky.mjs`.
- Mutace [PN] jádra i serveru: stropy, role, podmínka `stav === 'zapsano'` pro uzavření, „nevzniká“ u vypnutého zápisu a „Nezapisovat“. Mapu chycení obnovit.
- Každý test s pojistkou (selže před, projde po).

**PN2 — UI (≈ 5 h)**:
- Informační okno (§ 3), „Nezapisovat“ → server.
- Filtr v připomínkách a značka v Přehledu nabídek.
- Tlačítka „Dohrát do Pipedrive“ (s NAV-A u bez dealu) a „Zrušit…“.
- Webhook druh `odkaz` (O6).
- Testy:
  - `overit_pn_neprenes.mjs` (Playwright: bez dealu, výpadek simulátoru, dohrání, zrušení, obchodník nevidí cizí);
  - XSS v textu věty;
  - mutace [PN] UI.

Kolo: `testovaci_kolo.sh --proti origin/test` musí dát **SHODA**, protože cena ani dokument se nemění.
Revize: plán PN1 a rozdíl před sloučením (Fable 2). Mez B??? schválí J. V. před zapnutím Pipedrive na main.

Mimo PN, k ověření koordinací: `vice_zakazniku_ui.js` ř. 768 (KLP: kontakty se přepíší) a ř. 901
(`VZ_ORG_KONTAKT`: doplňte kontakt ručně) si nejspíš odporují — možný nález.
