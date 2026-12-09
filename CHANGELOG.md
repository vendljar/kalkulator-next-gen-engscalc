# Změny Kalkulátoru Next Gen

Zapisují se sem dávky a to, co v nich bylo opravené. Verze nese konvenci
`vDEN.MĚSÍC.pořadí` (`v21.9.2` = 21. září, druhá dávka toho dne).

Podrobné zdůvodnění každé opravy je ve zprávě commitu a v komentáři u kódu —
tenhle soupis slouží k rychlé orientaci, ne jako náhrada za ně.

---

## v9.12.9 — #896 KK896 — kontakt zákazníka v krycím listu volný i hned po tisku cenové nabídky, větev claude/project-thread-ibx3w4

Rozhodnutí J. V. 9. 12. 2026 na kartě („kontakt vždy volný“). Cena ani text dokumentů se nemění. Kolo dávky nad
integrací v9.12.1 ZELENÁ ČÁST (sady 630/0, prohlížeč 110/0, mutace změněných souborů jádro 88/88 a server 85/85,
porovnání proti testu SHODA 403/403); po dorovnání s v9.12.8 statické kontroly, mutace a porovnání znovu (SHODA
403/403). Sloučeno do integrace a test (pokyn J. V. 9. 12. na kartě).
- **Krycí list**: jméno, telefon a e-mail kontaktní osoby zákazníka (OCK i PROJ) šly po tisku CN měnit jen po
  uložení zámku na server — do té doby (a když se uložení po tisku nepovedlo) byl zmrazený celý krycí list (K7-K2).
  Teď jsou volné vždy; firma, IČO a podmínky nabídky beze změny. Změněný kontakt se před prvním uložením opíše do
  snímku odeslané nabídky (server ho ověřuje beze změny pravidel). Test `test_kk896_kontakt_po_tisku.js` (před
  opravou 10 FAIL), harness `overit_kryci_po_tisku.mjs` (+3), mutace [#896] 5. Zápis do Pipedrive řeší #885.

## v9.12.8 — #895 PDR1 — zakázka bez čísla OPR / OVP nezapisuje do Pipedrive nic, větev claude/project-thread-426u0o

Rozhodnutí J. V. 9. 12. 2026 na kartě („bez čísla nezapisovat nic“). Cena ani text dokumentů se nemění. Kolo dávky
nad integrací v9.12.3 ZELENÁ ČÁST (sady 632/0, prohlížeč 111/0, mutace změněných souborů jádro 15/15 a server
115/115, porovnání proti testu SHODA 403/403); po dorovnání s v9.12.7 cílené sady a porovnání znovu. Sloučeno do
integrace a test (pokyn J. V. 9. 12. na kartě).
- **Pipedrive**: deal patří vždy jen k jedné řadě (OPR = realizace OCK, OVP = projekce PROJ). Zakázka s číslem
  zapisuje dál jen svou stranu. Zakázka bez čísla dřív zapsala směs obou stran a u rozdílu vyhrála OCK („zapíše se
  hodnota OCK“) — teď náhled hlásí „Zápis by se neprovedl“ a hodnoty ukáže jen pro informaci, odeslání nabídky
  i Prodáno zápis zastaví (409). Testy `test_pd_nanecisto.mjs` (před opravou 5 FAIL) a `test_pd3_832_833.mjs`
  (před opravou 2 FAIL — zápis do dealu bez CN prošel), mutace [PDR1] 3.

## v9.12.7 — #898 ZL2 — „Načíst existující zakázku“ i v pruhu odeslané nabídky; modré jen „Založit novou zakázku“, větev claude/project-thread-cb4vbe

Zadání J. V. 9. 12. 2026 (karty ve vlákně). Jen obrazovka a příručka, cena ani dokument se nemění. Kolo dávky nad
integrací v9.12.1+ (sady 630/1 a prohlížeč 110/1 jen harness smoke.mjs, opraven → 50/0; mutace změněných jádro 19/19,
server 3/3; porovnání proti testu SHODA 403/403). Sloučeno do integrace a test (pokyn J. V. 9. 12. na kartě).
- **Pruh odeslané nabídky**: za „Klonovat a pokračovat“ a „Založit novou zakázku“ přibylo „Načíst existující zakázku“
  (táž cesta jako ve žluté liště, #865).
- **Barvy tlačítek**: v pruhu odeslané nabídky i ve žluté liště rozpracované zakázky je modré jen „Založit novou zakázku“,
  ostatní tlačítka šedá. Test `src/test_zl2_898_nacti_odeslana.js` (pojistka 4 OK / 5 FAIL před, 9 / 0 po).

## v9.12.6 — oprava testu před main (Actions Testy #242), větev claude/project-thread-4o4j5k

Jen test, aplikace, cena ani dokumenty beze změny. Pokyn J. V. 9. 12. 2026 na kartě („Ano, sloučit a pustit znovu“).
- **Opraveno**: `src/test_harness_podklady.js` po #879 ZT nenastavoval `VYST`, výstup harnessu psal do `/prohlizec.out`.
  V cloudu (root) prošel, na runneru GitHubu selhal — joby „testy“ a „hodiny“ v Actions Testy #242 (v9.12.2) červené,
  mutace a statické zelené. Pojistka: jako neprivilegovaný uživatel před opravou 4 FAIL, po opravě 32/32.

## v9.12.5 — #890 OP30-N1 — oprava do 30 min: pruh „Opravit nabídku“ i u nové zakázky hned po tisku, větev claude/project-thread-fa3i9x

Rychlá oprava (J. V. 9. 12. 2026). Cena, text dokumentů ani data se nemění. Kolo dávky nad v9.12.1 zelené (sady 629/0,
prohlížeč 110/0, mutace změněných souborů jádro 28/28 a server 186/186, statické 16/16), po sloučení s v9.12.2 sady 630/0,
prohlížeč 111/0, statické 16/16, porovnání proti testu SHODA 403/403. Sloučeno do integrace a test (pokyn J. V. 9. 12. na kartě).
- **Oprava odeslané nabídky do 30 min (OP30 #853)**: autor nové zakázky neviděl po prvním tisku pruh „Opravit nabídku“,
  dokud zakázku znovu neotevřel (F5) — odpověď uložení nevracela autora. Server teď autora (a jeho jméno) v odpovědi
  vrací a prohlížeč si ho převezme; rozhoduje dál jen server. Test `netlify/test_op30_oprava.mjs` (#890, před opravou 7 FAIL).
- Roadmapa: #891 (důvod v liště) a #892 (staré varianty odemčené správcem) J. V. 9. 12. uzavřel bez změny.

## v9.12.4 — #886 TS + #888 + #889 — technická specifikace: seznamy, „nevyplněno“, vlastní řádky v kterékoli sekci, větev claude/project-thread-rqljqb

Podněty J. V. 9. 12. 2026. Cena se nemění; text nabídky jen u nových voleb (nevyplněno, sekce vlastního řádku). Revize
(Opus 5.5) N1–N6 zapracované. Kolo dávky zelené (sady 631/0, prohlížeč 110/0, mutace změněných souborů jádro 182/182
a server 22/22, statické 16/16), porovnání proti testu SHODA 403/403. Sloučeno do integrace a test (pokyn J. V. 9. 12. na kartě).
- **#886 opraveno**: rozbalovací seznam po překreslení ukazoval naposledy vybranou volbu místo uložené hodnoty
  (všechny seznamy aplikace, i odmítnutá změna v zamčené nabídce). Data ani tisk to neovlivnilo. Test
  `src/test_886_select_fokus.js` (před opravou 3 FAIL).
- **#886 nové**: „— nevyplněno —“ ve specifikaci řádek opravdu vyprázdní (ruční pomlčka, štítek „ručně“, nabídka řádek
  vynechá; ↺ vrací automatiku). Ruční položka kalkulace zapsaná do takového řádku se do něj propíše (obě volby J. V.).
- **#888 opraveno**: křížek ✕ u vlastního řádku specifikace už nespadne pod výběr sekce.
- **#889 nové**: vlastní řádek specifikace jde zařadit na konec kterékoli sekce — obrazovka, náhled, tisk i Word
  (šablony beze změny). U víc šachet v sekci šachty, v Můstcích mimo skladebný model nebo u šablony bez kotvy zůstane
  v DALŠÍ UJEDNÁNÍ. Test `src/test_889_extra_sekce.js` (před změnou 9 FAIL); ověřeno na reálné CN v20 CZ/EN/DE/FR.

## v9.12.3 — ZK849 #849 — další zákazník v Pipedrive, větev claude/project-thread-e1ur94

Pokyn J. V. 9. 12. 2026 na kartě („Ano, do integrace a testu“). Podle rozhodnutí J. V. 1. 12. 2026. Cena ani text dokumentů se nemění; deal se nemění. Mez B288 (kdo smí schválil J. V. 9. 12.). Zkouška na testu s dealem TEST 9. 12. prošla.
- **Po odeslání nabídky dalšímu zákazníkovi** karta ukáže náhled „Zákazník v Pipedrive“ (organizace podle IČO,
  osoby krycího listu s e-mailem) a tlačítko „Potvrdit a založit v Pipedrive“. Zakládá se jen po potvrzení,
  se shodným otiskem náhledu; víc organizací se stejným IČO = nic se nezaloží; existující osoba se použije beze změny.
- **Záchrana při prodeji**: když osoba vítěze v Pipedrive chybí, náhled prodeje nabídne stejné založení.
- Stav v zakázce (`pdZakaznici`) nese jen id a výsledky, žádné e-maily; píše ho jen server. Částečné založení
  zapíše PN „Pipedrive – nepřeneseno“ (druh zakaznik).
- Revize (N1–N4): zápis čte zakázku znovu v zámku dealu (souběh nezaloží osobu dvakrát), text odmítnutí z Pipedrive
  se neukládá (jen obecná věta s kódem), limit volání 7 s.
- Testy `netlify/test_849_zakaznik.mjs` (49), `src/test_849_zakaznik_ui.js`, úpravy `test_klp_pd_kontakty`, `test_prava`,
  `test_po_116_ui`; mutace [849] (server 19, jádro 4). Návrh a předpoklady `podklady/navrhy/NAVRH_849_2026-12-08.md`.
- Kolo po sloučení s integrací v9.12.1 (528e3fb, 9. 12.): sady 631/0/6, prohlížeč 110/0/5, mutace změněných souborů jádro 163/163 a server 397/397, statické 16/16, porovnání proti test SHODA 403/403 (ZELENÁ ČÁST).
- Kolo po revizi N1–N4 (b88e08a, 8. 12.): sady 623/0/7, prohlížeč 110/0/5, hodiny +400 dní 513/0, mutace změněných souborů jádro 163/163 a server 397/397, statické 15/15, porovnání sestavení proti test SHODA 401/401 (ZELENÁ ČÁST).
## v9.12.2 — #887 K79-UI1 — posouvání v okně Zakázky online a sbalený výpis „V základní ceně“, větev claude/project-thread-8bcdqh

Jen vzhled obrazovky (J. V. 9. 12. 2026). Cena, text dokumentů ani data se nemění. Kolo dávky zelené kromě kontroly verze
(sady 622/0, prohlížeč 111/0, mutace změněných souborů jádro 67/67 a server 134/134), po dorovnání s v9.12.1 porovnání
SHODA 403/403. Sloučeno do integrace a test (pokyn J. V. 9. 12. na kartě).
- **Zakázky online**: seznam vyplní výšku okna (okno nepřetéká ani na 1366 × 600), svislý posuvník je vidět vždy,
  hlavička sloupců zůstává nahoře, po kliknutí do seznamu jde rolovat i PgDn a šipkami. Test
  `overit_887_zakazky_online_posun.mjs` (23 kontrol; před opravou 10 FAIL).
- **Příplatky**: výpis „V ZÁKLADNÍ CENĚ (sekce Volitelné)“ pro správce je ve výchozím stavu jeden řádek s počtem
  položek, rozbalí se kliknutím (volba J. V. na kartě). Test `overit_ock_cela_cesta.mjs` (f), před změnou 4 FAIL.

## v9.12.1 — ZT #879 + #881 — zrychlení testů bez ztráty pokrytí, větev claude/project-thread-f974il (dřív claude/zt-zrychleni-testu)

Jen testy a nástroje kola (rozhodnutí J. V. 7. 12. 2026, návrh Fable 3 `podklady/revize/NAVRH_REDUKCE_TESTU.md`).
Aplikace, cena, text dokumentů ani data se nemění. Žádný test se nemaže. Revize (Opus 5.5) ke sloučení s podmínkami N1, N3 —
zapracováno; kolo zelené (sady 629/0, prohlížeč 110/0, statické 16/16, porovnání SHODA 403/403). Sloučeno do integrace a test (pokyn J. V. 9. 12.).
- **Hodiny +400 dní jen před main a týdně**: kolo dávky (`--bez-mutaci`) je vynechá, `--hodiny` je zapne; v Actions
  job hodiny jen na `main`/`test`, při `schedule` a ruční volbou (týdenní cron rozhodne J. V.). Test
  `nastroje/test_kolo_hodiny.sh` v kroku `staticke`.
- **Prohlížeč**: `overit_xss.mjs` pouští pokusy souběžně (402 = 402 kontrol, 6:19 → 2:19), `overit_kryci_po_tisku.mjs`
  bez 30s čekání (2:43 → 13 s).
- **Matice práv po částech**: `netlify/test_prava.mjs` → 7 částí `test_prava_*.mjs` + `pomoc_prava.mjs`
  (1 091 = 1 091 kontrol). Všech 214 mutací, které chytala, chytají části (jednu díru — ceník z oddílu #181 před B56 —
  si část data připraví sama); mapa chycení obnovena, bez mapy a bez `sady` 230 → 19.
- **Objemové sady**: rychlá `test_zalohy_objem_rychly.mjs` (~9 s) před plnou v mutacích; objemové sady se v hodinách
  nepouštějí.
- **Souběh sad**: `spust_testy.sh` pouští sady Node a serveru výchozí po počtu jader (nejvýš 4), výsledky v původním
  pořadí; 3 běhy shodné s během za sebou, 9:33 → 4:14. `KNG_SOUBEH=1` = postaru.
- `src/test_k70n1_rozdil_main.js` čte slovník main z uložené kopie — běží i v mělkém klonu (dřív přeskočen).
- `netlify/mutace.mjs`: `KNG_MUTACE_NAZVY=<soubor>` pro cílené ověření vybraných mutací.
- **Podmínky revize**: pozitivní kontrola v souběhu `overit_xss.mjs` (403 kontrol), test padající sady v souběhu (3e),
  hodiny před main výslovně v postupu (CLAUDE.md, skill); nový úkol #884 (porovnání nevidí #863 ve Wordu nabídky).
- **#881 (K77-I1)**: pevná sada porovnání sestavení má zakázku s úvodní fotkou s popiskem a bez něj (`l2:*`), takže
  vidí změnu RYCHLÉ #863; pravidlo do `ocekavane_main_2026-12-06.txt`.
- Svěřená rozhodnutí ZT-1 až ZT-9 (`podklady/SVERENA_ROZHODNUTI.md`).

## v8.12.1 — RYCHLÁ #878 K77-N1 — zakázka otevřená odkazem ?zakazka= se přepočítávala ceníkem ze sestavení, větev claude/project-thread-67ko5l

Rychlá cesta vady ceny (kolo 77, vysoká vážnost; vada existovala už ve v2.12.5). Ceník, sazby ani text dokumentů se nemění.
- **Platný ceník se nasadí hned při otevření každé zakázky** (`onlineOtevri`), ne jen u čerstvé kalkulace z Pipedrive
  (#733). Otevření odkazem i návrat k poslední zakázce po přihlášení dřív závodily s odloženým nasazením ceníku
  v `onlineTik`; v 5 z 6 běhů se rozpracované varianty srovnaly s ceníkem ze sestavení a dialog „Ceník se změnil…“
  nabídl výrazně nižší cenu — kdo ho přijal a uložil, uložil špatnou cenu.
- **Přihlášený bez nasazené platné verze nepřepočítává** (`uloSrovnejSPlatnymCenikem`): žádný přepočet, žádný dialog,
  lišta varuje „Platný ceník se zatím nenačetl — ceny rozpracovaných variant se nepřepočítaly“. Bez přihlášení
  (složka, soubor) beze změny. Revize poradce N1: varování se úvodní větou o otevření nepřepíše.
- Testy `src/test_k77n1_odkaz_cenik.js` (20; před opravou 9 FAIL, N1 2 FAIL), `src/test_pd_cerstva_ui.js` (1 kontrola
  upravena — ceník se nově nasadí i u běžné zakázky), mutace [K77] (6). Kolo: sady 622/0/6, prohlížeč 110/0/5,
  hodiny +400 dní 512/0, mutace změněných souborů jádro 28/28 a server 128/128, porovnání sestavení proti test SHODA 401/401.
- **Kterých kalkulací se týká:** žádná uložená kalkulace se sama nezmění. Ohrožené byly jen rozpracované zakázky,
  u nichž někdo po otevření odkazem přijal dialog o přepočtu a uložil — ty je vhodné zkontrolovat (J. V.).

## v7.12.2 — ZK2 #877 — dialog „Uložit i do karty zákazníka“, větev claude/zk2-karta-dialog

Oprava vady z ostrého provozu (J. V. 7. 12. 2026). Cena, text dokumentů, Pipedrive ani pravidlo TEST se nemění.
- **Dialog se už nevrací po každém uložení**: odpověď Ano i Ne na konkrétní sadu rozdílů hlavičky × karta se
  pamatuje v zakázce (`zakaznikKartaOdpoved`, ukládá se se zakázkou, do dokumentů nejde); znovu se ptá jen při jiné
  sadě rozdílů. Autosave během otevřeného dotazu druhý dialog nezařadí.
- **Zpráva serveru se ukáže**: když se změna uloží jen jako návrh pro autora karty, uživatel to uvidí (jednou).
  Chyba sítě = krátká hláška, příště se zeptá znovu.
- **Autor zakázky smí kartu změnit přímo** (schváleno J. V. 7. 12. 2026): server si zakázku načte sám a přepíše
  kartu jen hodnotami z uložené hlavičky zakázky navázané na tuto kartu; jinak dál návrh (B234). Historie karty
  zapíše, ze které zakázky změna přišla. Pravidlo TEST / #868 (Z1): kalkulace TEST jen ke kartě TEST (a jen tomu,
  kdo ji smí vidět), ostrá jen k ostré — křížení = návrh. Meze ZK2-1/2/3 v `BEZPECNOST_MEZE.md`.
- **Tentýž návrh se neukládá podruhé** (tytéž změny od téhož člověka).
- **Odpověď dialogu na serveru** (Z2): jen `{ otisk ≤ 4 kB, odpoved: 'ano'|'ne' }`, jinak se zahodí; klient posílá
  krátký hash.
- Testy `netlify/test_zk2_karta_autor.mjs` (28; před opravou 4 FAIL, Z1 3 FAIL, Z2 výjimka),
  `src/test_zk2_karta_dialog.js` (15; před opravou 8 FAIL + výjimka, Z2 1 FAIL), `overit_online.mjs` (po „Ne“ se
  neptá znovu), mutace [ZK2] (12).

## v7.12.1 — MT5 — drobnosti, větev claude/mt5-drobnosti

- **#873 PV S4 (test):** mutace „text chyby Pipedrive do záznamu prodeje“ přežívala (Actions mutace-server 7/8 červené) —
  test zkoušel jen odmítnutý PATCH. Nový scénář simulátoru `odmitnutiCteni` (GET vrátí 400 s e-mailem v hlášce);
  `test_pv_597_zapis.mjs` ověří pevnou větu v záznamu i protokolu a e-mail jen v `podrobnost`. Kód `pd_prodej` beze změny.
- **#874 testy kolem půlnoci:** aplikace tiskne datum podpisu SoD v pražském dni (správně); `src/test_rozhodnuti_sod.js`
  a `overit_sod.mjs` počítaly „dnes“ v pásmu kontejneru (TZ=UTC) a mezi 0:00 a 1:00 SEČ padaly. Opraveny testy;
  `overit_sod.mjs` s `KNG_FALESNE_HODINY` posune hodiny i v prohlížeči; `netlify/test_mt2_pulnoc.mjs` pouští obě sady
  v TZ=UTC ve 23:30 UTC (zima), 22:30 UTC (léto) a v poledne.
- **#871 osiřelá ruční položka v Můstcích:** u zakázky bez skladebných můstků se ruční položka sekce Můstky nepočítá —
  nově kontrola před tiskem `rucniPolozkaMustky` (jen varuje, po šachtách) a poznámka pod tabulkou kalkulace
  „Ruční položka X sekce Můstky se nepočítá — zakázka nemá skladebné můstky“. **Cena beze změny.** Pravidel 57.
- **#875 (MD5 D1):** `/api/schvalovani` na ostrém webu skryje žádosti kalkulací TEST všem kromě administrátora
  (`cdTestSkryto`, jako přehled zakázek). Testovací web beze změny.
- **#876 (KLP3 P2):** zápis odeslání a prodeje do Pipedrive obnoví `zak.pdDealNazev` z právě přečteného dealu (jen
  server, i při záznamu chyby; náhled zakázku nepřepisuje).
- Testy s pojistkou: viz zprávy commitů (před opravou FAIL, po opravě OK). Nové mutace [MD5] D1 ×2, [KLP3] P2 ×3.

---

## v4.12.5 — PN2 #870 — rozhraní „Pipedrive – nepřeneseno“, větev claude/pn2-nepreneseno-ui

Druhá polovina #857 podle návrhu `claude/navrh-pn` (§ 3, § 5, § 9 PN2) a rozhodnutí J. V. 2. 12. (O1–O8); server a jádro
dodala PN1 (v3.12.8). Tisk ani prodej se kvůli Pipedrive nikdy nezastaví (P1). Cena ani text dokumentu se nemění.
- **Volba O5 při prvním tisku cenové nabídky bez dealu** (`src/ui/pn_ui.js`): „Deal doplním později“ (záznam) /
  „Zakázka deal mít nebude“ (jen stopa). Volba jde v těle prvního uložení zámku (`pdNeprenesVolba`, U1); uložení zámku
  a autosave počkají na odpověď nejvýš 60 s, Escape = „později“. Ptá se jen se zapnutým zápisem (stav z `/api/pd/neprenes`).
- **Informační okno** po nepovedeném zápisu odeslání i prodeje: „Nabídka je vytištěná a platí. Do Pipedrive se
  nepřenesla.“ / „Prodej platí…“ + důvod (limit, spojení, odmítnutí serverem, Pipedrive) + číslo záznamu PN-n;
  [Rozumím] [Zkusit zápis teď] jen u spojení / limitu a s právem. Zápis odeslání a prodeje z prohlížeče má časový
  limit 30 s (`onlineApi(…, { casMs })`), síťová chyba je česká věta.
- **„Nezapisovat do Pipedrive“** — tlačítko karty odeslání s potvrzením (POST `akce: 'odmitnout'`, O4); karta pak
  ukáže „nezapisuje se“. V potvrzení zápisu je místo „Nezapisovat“ „Zpět“.
- **Seznam „Pipedrive – nepřeneseno“**: čip v Připomínkách správce (zvlášť od „Nové“), záložka v panelu Připomínka,
  tlačítko v liště s počtem pro každého, kdo má co vidět; **značka ⚠ Pipedrive** v Přehledu cenových nabídek (vlastník,
  vedoucí, administrátor; kandidát až po 30 min). **Dohrát do Pipedrive** (jen administrátor a vedoucí s
  `crm.pipedrive`) otevře zakázku a dnešní náhled místa — odeslání, prodej, ověření fáze, organizace vítěze; bez dealu
  nejdřív NAV-A. **Zrušit…** s důvodem 10–300 znaků. Záznam uzavírá server po úspěchu (P5).
- **D1** (dorevize PN1): přepočet otevřených zrcadel na stropu 500 nejvýš jednou za 10 min, denní strop se testuje dřív.
  **D2**: nedoběhlý kontext PN (`nedobehl`) nechá u nového zámku bez dealu čekající stopu „deal doplním později“, záznam
  z ní založí nejbližší zápis s aktivním PN (kdo = tiskař).
- **#868 (MD5) ověřeno:** kalkulace TEST na ostrém webu — seznam, zrcadla i značka (rejstřík) jen administrátorovi
  (`netlify/test_868_test_jen_admin.mjs` M3, harness E/F).
- Testy: `src/test_pn_ui.js` (68), `overit_pn_neprenes.mjs` (32, skutečné funkce + simulátor), D1/D2 v
  `netlify/test_pn_neprenes.mjs` (84) a `src/test_pn_neprenes.js` (81); mutace [PN2] jádra a UI 18/18, serveru 5/5.
- Harnessy, které tisknou CN bez dealu se simulátorem (klon_tisk, online, on_online, prodano_zamek, pv_prodej, vz_organizace,
  zk_zakaznici), odpovídají na volbu O5 „později“ a znají `/api/pd/neprenes`; zadání mutací [PN] U1/strop/N3 srovnáno s D1/D2.
- Příručka obchodníka kap. 36 (Pipedrive – nepřeneseno), správce A17 (dohrát a zrušit); mez PN2 v `BEZPECNOST_MEZE.md`.
- **Revize Fable 3 (N1–N3):** N1 — zavření / opuštění stránky během otázky O5 uloží zámek hned bez volby (= „později“)
  požadavkem s keepalive (`pagehide`, `beforeunload`; `onlineUloz({ keepalive })`); N2 — odmítnutí zápisu odeslání
  pravidlem TEST (`parTest`) záznam „nepřeneseno“ nezakládá; N3 — `pn` v rejstříku (`GET /api/zakazky`) jen vlastníkovi,
  vedoucímu a administrátorovi. Testy s pojistkou (`src/test_pn_ui.js` 74, `netlify/test_pn_neprenes.mjs` 90), mutace
  [PN2] N1–N3. Sloučena integrace v4.12.4 (UR2).
- Kolo po revizi (N1–N3, integrace v4.12.4): ZELENÁ ČÁST — sady 617/0/7, prohlížeč 110/0/5, hodiny 507/0, mutace změněných souborů jádro 101/101 a server 267/267, statické 15/15, porovnání 401/401 **SHODA**.
- Kolo před revizí: ZELENÁ ČÁST 4. 12. (`--bez-mutaci --zmenene origin/test --proti origin/test`): sady 617/0/7, prohlížeč 110/0/5, hodiny +400 dní 507/0, mutace změněných souborů jádro 100/100 a server 162/162, statické 15/15, porovnání sestavení 401/401 **SHODA**; mapa chycení obnovena

## v4.12.4 — UR2 — úklid repa, větev claude/ur2-uklid-repa

- **Zadání J. V. 3. 12. 2026 (body 1–3):** repo za měsíc pětinásobně narostlo, příčinou 83 snímků PNG (≈ 19,8 MB)
  v `podklady/`. Snímky jsou zálohované na Disku v `Kalkulator NextGen/_Snimky` (7 zipů) a z repa odstraněny
  (`git rm`); seznam zipů a původních cest v `podklady/SNIMKY_NA_DISKU.md`. Žádný test ani harness je nečte.
- **`.gitattributes`:** `podklady/ export-ignore` — zip/tar export (`git archive`) podklady vynechá (před 417 položek, po 0).
- **Pravidlo (CLAUDE.md → Testy):** snímky a vyrobené dokumenty (PNG, PDF, DOCX) do repa nepatří; harnessy je píšou
  mimo repo nebo do adresářů v `.gitignore`.
- **Krok `staticke`:** `nastroje/kontrola_podkladu.sh` hlásí CHYBU u snímku či dokumentu (PNG, JPG, GIF, WEBP, BMP,
  PDF, DOCX) v `podklady/`, kromě povoleného seznamu `nastroje/povolene_snimky.txt` (prázdný); pojistka v `--pojistka`.
- **`.gitignore`:** výstupy harnessů `podklady/kola/np_nahled_*/` (overit_np_nahled.mjs), `podklady/pripominky_snimky/`
  (overit_pripominky.mjs), `podklady/vz_prototyp/snimky/` (vz_prototyp/snimky.mjs); harnessy ověřeny se snímky.
- **Velikost:** pracovní strom 50 → 30 MB, `git archive` 48 → 23 MB; `.git` beze změny (snímky zůstávají v historii).
- Aplikace, ceny ani dokumenty beze změny. Kolo `--bez-mutaci --proti origin/test` (4. 12. 15:44 SEČ, 45 min): sady 615/0, hodiny 506/0, prohlížeč 109/0 (5 přeskočeno), statické 15/15, porovnání 401/401 **SHODA**; mutace vynechány.

---

## v4.12.3 — SM8 #864 — mez marže jako hranice schvalování slev, větev claude/sm8-sleva-marze

- **Rozhodnutí J. V. 3. 12. 2026:** „Minimální marže po slevě“ (`NAST.slevy.minMarze`, žádné nové pole) už není tvrdý
  zákaz. Pod mezí sleva **čeká na schválení** s příznakem „pod mezí marže“ a rozhodnout o ní smí jen **Vedoucí nebo
  Administrátor** (i kdyby jiná role měla strop i právo schvalovat nad strop). Zadá-li ji sám vedoucí/administrátor ve
  stropu své role → schváleno automaticky. **Ztráta** (marže < 0 %, cena po slevě pod náklady; `SLEVA_MEZ_ZTRATY`):
  obchodník a vedoucí „zamítnuto“, **administrátor** ji smí zadat i schválit (upřesnění J. V. 3. 12. přes koordinaci;
  `SLEVA_ROLE_ZTRATA`); karta ukáže červeně „Ztráta: − X Kč (marže −Y %)“, kontrola před tiskem upozorní.
- **Jádro:** `slevaMaxProMarzi` (p8 = 1 − náklad / (cena × (1 − mez))), `slevaVyhodnot` vrací `pMez`, `pZtrata`, `ztrata`,
  `smiPodMez`. Schvalování: `schvalovaniSmiRozhodnout/KdoMuze(…, podMez)`, kategorie `podMarzi` (čeká na vedení)
  a `ztrata`; schválení nese `schvalilRole` (razí server z relace); po poklesu marže pod mez drží jen schválení od vedení.
- **Server:** rozhodnutí pod mezí jen vedení (`schvalovaniPodMezi` počítá mez jádrem), platná sleva pod mezí jen auto
  vedení ve stropu nebo schválení vedením; ztráta jen auto administrátora ve stropu nebo schválení administrátorem
  (jinak 403, i bez nastavené meze). Rejstřík nese příznaky `podMezi` a `ztrata`.
- **Bod 5:** odeslané/zamčené nabídky a dotisky beze změny; schválená sleva zůstává; sleva dřív „zamítnutá pod marží“ se
  při otevření přepočte, ale sama se neschválí (→ čeká; i server). Změna procent v kartě ji posoudí od začátku.
- **UI:** karta slevy OCK i PROJ — u pole „bez schválení vedoucího max. X % (marže 8 %)“, pás zón (projde sama / ke
  schválení / jen vedoucí nebo administrátor / ztráta), řádek „Sleva, při které marže klesne na 8 %“, hláška „Marže by
  klesla pod 8 % – rozhodne vedoucí nebo administrátor“. Záložka Schvalování (pilulky, kdo může, souhrn), kontroly před
  tiskem (pod mezí varování, „schválená“ ztráta = zábrana), Nastavení → Slevy (popis), příručky (kap. 19, admin Slevy).
- Testy (pojistka: proti d6066766 selžou nebo spadnou, po opravě zelené; ztráta pro tři role proti e95921e selže):
  `test_sleva` +11, `test_schvalovani` +46, `test_schvalovani_rejstrik` +2, `test_kontroly` +7, `netlify/test_prava`
  (#341 přepsán na SM8, +9). Mutace SM8: 15.
- Ceny se nemění (`dopadCena: ne`).
- Opraveno po kole: mutace B2 znovu chycená (kontrola pod mezí jen role vedení), `test_mutace_mapa` maže zděděné
  `KNG_MUTACE_ZMENENE` (pojistka: před 10 FAIL, po 45/0).
- Kolo (cef3220) `--bez-mutaci --zmenene origin/test --proti origin/test`: ZELENÁ ČÁST — sady 604/0 (prohlížeč 108/0),
  hodiny 496/0, mutace jádra 141/141, serveru 234/234, statické 15/15, porovnání SHODA 401/401.
- **Opravy po revizi Fable 3** (`podklady/revize/REVIZE_SM8.md`, verdikt „sloučit po opravách“):
  - R1 (varianta a, potvrdí J. V.): rozhodnutí kryje jen to, o čem se rozhodovalo. Server razí `schvalenoPodMezi`
    a `schvalenoZtrata` z vlastního výpočtu; pozdější pokles pod mez (do ztráty) změnou zadání drží jen schválení dané
    už pod mezí (ve ztrátě, administrátorem), jinak sleva čeká — prohlížeč, server (i u nezměněného „schváleno“)
    i kontrola před tiskem (zábrana). Automatické schválení, které změna zadání stáhne pod mez, nechá platit jen role,
    která o něm smí rozhodnout. Zamčené varianty se nepřepočítávají. Sonda z revize (zdvih → 1,97 %) v `test_prava`.
  - R2: administrátor schválí ztrátovou žádost obchodníka v záložce Schvalování (tlačítko „Schválit“).
  - R3: příznaky `podMezi` a `ztrata` razí server ze `schvalovaniMezCasti`.
  - R4: u pole „bez schválení max. X %“ = menší ze stropu role a meze marže (`slevaMaxBezSchvaleni`); dovětek
    „(marže 8 %)“ jen když rozhoduje mez.
  - R5: zápis do `podklady/ROZHODNUTI_LOG.md` a `BEZPECNOST_MEZE.md` (SM8 mění #341 / B71). R6 otevřená otázka J. V.
  - Testy (pojistka proti cef3220: `test_schvalovani` 17 FAIL, `test_kontroly` 2 FAIL, `test_sleva` pád, `test_prava`
    1 FAIL; po opravě zelené): `test_schvalovani` 146/0, `test_kontroly` 176/0, `test_prava` 1080/0, `test_sleva` +5,
    prohlížeč `overit_schvalovani` 71/0 (R2, R4). Mutace revize: +8 (chycené 8/8; kontrola před tiskem patří mutacím jádra).
  - Kolo po opravách (ef613c4) `--bez-mutaci --zmenene origin/test --proti origin/test`: ZELENÁ ČÁST — sady 604/0
    (prohlížeč 108/0), hodiny 496/0, mutace jádra 141/141, serveru 242/242, statické 15/15, porovnání SHODA 401/401.
- **Dorevize Fable 3 — D1** (verdikt „sloučit po opravě D1“): uložení, které variantu právě zamyká (tisk nabídky),
  se slevou, kterou by server vrátil na „čeká“ (schválení pokles pod mez nekryje, nebo auto spadlé pod mez), server
  odmítne celé kódem 409 („Sleva od schválení klesla pod mez — obnovte stránku…“) a nic neuloží ani nezamkne. Tiché
  přepnutí na „čeká“ zůstává jen pro uložení bez nového zámku; obnova ze zálohy 409 nedostane. Testy: `test_prava`
  (tisk → 409, zámek na serveru není; pojistka: před opravou 200 a zámek uložen), `test_schvalovani` +3. Mutace D1 +3.
- Sloučena integrace v3.12.9. Kolo (a91ac00) `--bez-mutaci --proti origin/claude/integrace-16-10`: VŠE ZELENÉ — sady 611/0
  (prohlížeč 109/0), hodiny 502/0, statické 15/15, porovnání SHODA 401/401. Proti `origin/test` (v3.12.6) se liší 390
  kalkulací jen o NZ #869 (kapitola VI. ZÁRUKA, ruční položky), které je v integraci, ne o SM8.

## v4.12.2 — MD5 — #866, #868, #872, větev claude/md5-drobnosti

- **Dvě kalkulace na jeden deal (#866, alias I1 revize KLP2):** přečíslování kalkulace (např. z webhooku na starou ruční
  řadu) se ukládá jako nový záznam a nesl si `pdDealId` téhož dealu. Server teď takové uložení odmítne (409
  `dealObsazeny`, všechny role): „deal N už drží kalkulace X … vraťte původní číslo, nebo u X nejdřív zrušte vazbu“.
  Kopie zakázky deal nepřebírá už od #447.
- **Kalkulace TEST jen administrátorovi (#868, J. V. 3. 12.):** na ostrém webu kalkulace s číslem `TEST-…` (i jen
  v hlavičce PROJ) nejsou pro ostatní role v Přehledu cenových nabídek, v okně Načíst zakázku / Zakázky online ani
  v nabídce zákazníků; přímý odkaz jim vrátí „Kalkulaci TEST (číslo TEST-…) otevře jen administrátor.“ (403).
  Testovací web je ukazuje všem.
- **Kalkulace TEST — zápis a funkce Pipedrive (#868, revize FABLE 4 M2/M3):** na ostrém webu do kalkulace TEST zapisuje
  jen administrátor (403 `testJenAdmin` dřív než odpověď o kolizi, která by prozradila razítko, jméno a e-mail). Stejná
  podmínka platí pro navázání a vazbu (`/api/pd/vazba`), stav dealu, odeslání, prodej, organizaci, seznam „Pipedrive –
  nepřeneseno“ (i zrušení záznamu) a zrcadla v připomínkách. Pravidlo je na jednom místě `netlify/lib/cd_viditelnost.mjs`.
- **Příručka (M4):** kapitola 36 — navázaná kalkulace se nepřečísluje (409 pro všechny role; vrátit číslo, nebo
  nejdřív Zrušit vazbu).
- **Kolo s `--zmenene` (#872, svěřené MD5-1):** `KNG_MUTACE_ZMENENE` dostanou jen kroky mutací; testy mutačního
  nástroje v kroku sad už nepadají.
- Testy: `netlify/test_868_test_jen_admin.mjs` (35), `test_nav_bc.mjs` +8, `test_kolo_zmenene.sh` +3; upravené
  `test_mutace.mjs`, `test_nav_a_navazani.mjs`, `test_c5_test_sada.mjs`, `test_665_vypracoval.mjs`, `test_vz_t1_server.mjs`,
  `test_nav_bc.mjs` (kalkulace TEST na ostrém webu ukládá administrátor; svěřené MD5-3). Mutace [MD5] server 15.

## v4.12.1 — OP30 #853 — oprava vytištěné nabídky do 30 min, větev claude/op30-oprava-tisku

- **Oprava odeslané nabídky autorem (J. V. 1. 12. 2026, cesta B):** zámek vzniká dál hned při tisku. Autor zakázky ji
  smí sám odemknout do 30 minut od PRVNÍHO tisku (čas serveru), opakovaně, ale jen v té lhůtě; nový tisk lhůtu
  neprodlouží. Nikdy u prodané nabídky ani po tisku SoD. Číslo nabídky zůstává stejné. Pruh **Opravit nabídku —
  zbývá N min** u odeslané nabídky s varováním „Pokud už nabídka odešla zákazníkovi, vytvořte novou variantu.“
  Odemčení se hned uloží; server ho odmítne po lhůtě, cizímu obchodníkovi, vedoucímu, bez důvodu nebo u prodané / SoD.
- **Stopa `odemceni[]`** (kdo, kdy, důvod, `op30`, začátek lhůty, kopie zámku) — píše server, i u odemčení administrátorem.
- **Pipedrive po novém tisku:** karta odeslání znovu nabídne náhled (dnes / nově) a nový Word; poznámka k dealu dostane
  řádek „Opraveno v lhůtě 30 min po prvním tisku“; po přiložení nového Wordu se smaže JEN starý Word, který přiložil
  kalkulátor (uložené id, ověřený deal, název a velikost) — nová mez B290 ke schválení J. V. Cizí soubory zůstávají.
- **Revize FABLE 4:** variantu odemčenou opravou smaže / přejmenuje (nové id) jen administrátor (R1); oprava se zapisuje
  do protokolu zakázky; číslo se nezmění ani v témže uložení jako nový tisk (R2); Word převzatý podle názvu se nemaže
  a za nový se nepovažuje (R3); smazání po přechodné chybě jde zopakovat (R4); náhled neslibuje smazání ponechaného (R5).
- Testy `netlify/test_op30_oprava.mjs` (simulátor), `src/test_op30_zamek.js`; mutace [OP30].
  Dotisk starých nabídek beze změny.

## v3.12.10 — KLP3 — pravidlo TEST po dorevizi KLP2 (D1–D5), větev claude/klp3-test-pravidlo

- **D2 (blokující):** deal TEST se pozná i podle skutečného názvu z automatizace „CN-<id> TEST …“ — po volitelné
  předponě „CN-<číslo> “ / „CN-<číslo>-“ začíná SLOVEM „TEST“ s hranicí slova; „Testcom s.r.o.“ ani „CN-12 Testcom“
  TEST nejsou (`cdDealTest`, jádro i server jednou funkcí).
- **D1:** pravidlo TEST platí i pro zápisy do dealu — odeslání, prodej, organizace dealu a organizace vítěze ověří
  dvojici nad dealem, který stejně čtou (409 `parTest`, nic se nezapíše). Poznámky při uložení ověří poslední známý
  název dealu, který drží server (`pdDealNazev`). Nástroj `nastroje/vypis_krizeni_test.mjs` vypíše existující
  křížení (jen čtení, bez názvů).
- **D3:** na ostrém webu se ostrá kalkulace při chybě čtení dealu uloží a server zapíše stopu; 502 jen u čísla
  `TEST-…` a na testovacím webu.
- **D5:** úklid po odebrání zákazníků (`vzKlUklid`) nesmaže sdílený režim DPH bez značky (stará data).
- **D4:** testovací procedura (skill, pravidlo 9) a osnova STAV: zkoušky na testu s dealy „CN-<id> TEST …“
  a čísly `TEST-…`.

## v3.12.9 — NZ #869 — ruční položky v nabídce OCK a kapitola VI. ZÁRUKA, větev claude/nz-nabidka-zaruka

Rozhodnutí J. V. 3. 12. 2026, podnět nabídka OCK 2026-OPR-CN-0457 (prosklená příčka 3×, záruka v kapitole V.).
Mění se **jen rozpis ceny**; celková cena, sleva, DPH, zaokrouhlení, krycí list, SoD a Pipedrive beze změny.

- **Ruční položka v ceně šachty (bod 1):** cena ruční položky je v řádku *VÝTAHOVÁ ŠACHTA* (položka sekce Můstky
  v řádku *MŮSTKY*) a v nabídce se samostatně nezobrazí — Word, online tisk i Kompletní náhled podkladů, všechny
  jazyky. Nová volba u položky **„zobrazit v nabídce samostatně s cenou"** (výchozí ne) = tvar jako dosud. Víc šachet:
  cena po šachtách beze změny. Krycí list (Ruční položky v ceně) a SoD ukazují ruční položky s cenou dál.
- **Zapsat do řádku specifikace (bod 2):** výběr řádku cílové sekce (např. *PROSKLENÁ PŘÍČKA VEDLE ŠACHTY*); text
  „množství jednotka, dodatek" se propíše do řádku (k předvyplnění po „; "), vlastní řádek nevznikne. **Ruční text
  řádku ve specifikaci má přednost** — vytiskne se jen on; upozornění u položky i u řádku specifikace. Šablona Wordu
  bez symbolu řádku → vlastní řádek. Bez volby právě jeden vlastní řádek jako dosud.
- **Kapitola VI. ZÁRUKA (bod 3):** „Záruka na dílo: N měsíců od předání a převzetí díla." (N z krycího listu),
  Předání díla VII.; prázdná záruka → kapitola zmizí (Předání VI.). Online tisk hned; Word od šablony **CN v20**
  (symboly `NAB_ZARUKA_KAP`, `NAB_CISLO_PREDANI`, blok `KAP_ZARUKA_ZAC/KON`; návod `podklady/NAVOD_SABLONA_CN_NZ.md`),
  v19 a starší beze změny. Hesla EN/DE/FR ve slovníku (`SLOVNIK_PRIDANA_HESLA`, skupina NZ #869 — dotisk starší
  nabídky nehlásí změněný slovník).
- **Odeslané nabídky (bod 4):** značka `nzTisk` ve snímku podmínek; nabídka odeslaná bez ní se dotiskne beze změny.
- **Revize Fable 3 (R1–R5):** položka do řádku, který se u šachty netiskne (souhrnný řádek MŮSTKY u skladebných můstků,
  blok opláštění u šachty bez opláštění), dostane vlastní řádek — pravidlo i kontrola po sestavení symbolů; v kalkulaci
  se takový řádek nenabízí (R1). Věta „Opláštění šachty: …“ ze základu řádku, bez textu položky (R2). Kontrola kotvy
  Wordu podle týchž pravidel jako tisk (R3). Nadpisy VI./VII. v EN/DE/FR bez dvojtečky jako ostatní kapitoly (R4).
  Nástroj porovnání volá tisk „Kompletní náhled a tisk“ s volbami jako aplikace (R5, svěřené NZ-1).
- Server: typ `cenaSamostatne` (bool) a `radekTs` (id pole) u ruční položky.
- Testy: nová `src/test_nz_nabidka.js` (67; pojistka: na d606676 selže, scénáře R1–R4 na ff8f1fc 9 FAIL), upravené `test_rp_rucni_polozky`,
  `test_k70i3_rp_dotisk`, `test_np_nahled_word` (syntetická šablona v20), `test_k70n1_slovnik_dialog`,
  `test_fp_filtr_porovnani`, `test_platby_ock`; zlatá sada VS přegenerovaná (rozdíl jen rozpis u 118 scénářů
  s ruční položkou; s vnucenou volbou „samostatně" 319/319 shodných se starou sadou). Mutace [NZ] jádro 22/22.
  Porovnání sestavení × test: 390 rozdílů (vč. `nahled-cz/en` po R5), všechny očekávané (`podklady/porovnani/ocekavane_nz_2026-12-03.txt`).

## v3.12.8 — PN1 #857 — „Pipedrive – nepřeneseno“: záznam u zakázky a v připomínkách, větev claude/pn1-nepreneseno

Rozhodnutí J. V. 2. 12. 2026 O1–O8, návrh `podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md` (revize FABLE 2 P1–P8, U1–U4).
Cena ani dokument se nemění (porovnání sestavení SHODA). Platí jen se zapnutým zápisem do Pipedrive (O2) — na main je vypnutý.

- **Záznam „Pipedrive – nepřeneseno“ u zakázky (zdroj pravdy, `zak.pdNeprenes`, píše jen server):** zakázka, varianta,
  číslo z papíru, deal, kdo, kdy, druh zápisu, klíče polí, chyba (pevná věta), počet pokusů; nejvýš 20 na zakázku,
  jeden otevřený na druh × variantu × zámek. **Zrcadlo** v databázi připomínek (typ `pipedrive`, autor `system`,
  pevný text bez cen): obchodník vidí svoje (`/api/pripominky` → `nepreneseno`), vedoucí a administrátor všechna;
  ke koordinaci nikdy. Dohráno → hotovo, zrušeno → zamítnuto.
- **Spouštěče:** tisk CN bez dealu (bez volby nebo „deal doplním později“ = záznam, „zakázka deal mít nebude“ = jen
  stopa; volbu server převezme jen u nového zámku — U1), prodej bez dealu, výpadek / časový limit / odmítnutí při
  zápisu odeslání, prodeje a organizace vítěze, částečný zápis (poznámka nebo Word), kontakty vítěze (O7), vrácená
  fáze, nezapsaný odkaz z webhooku (O6), a po 30 min odvozeně „nerozhodnuto“ (O1, O8) a „ověření fáze nedoběhlo“ —
  ty se při čtení jen spočítají a záznamem se stanou při uložení (P2); „kdo“ = tiskař / prodávající (U2), čas serveru (U3).
- **Úspěšný zápis záznam sám uzavře** (server, P5). Přepojení na jiný deal zruší záznamy starého dealu, pro nový
  běží lhůta znovu (U4). Zastaralé (zámek odemčen, varianta smazaná, prodej odemčen) zruší server s pevným důvodem.
- **„Nezapisovat“ (O4):** nová akce `/api/pd/odeslani` `odmitnout` — jen stopa kdo/kdy, záznam nevznikne.
- **Nová funkce `/api/pd/neprenes`:** seznam (jen čtení; obchodník své zakázky, vedoucí a administrátor všechny;
  i zrcadla smazaných zakázek) a zrušení (vedoucí / administrátor, důvod 10–300 znaků).
- **Nic z toho nebrzdí uložení, tisk ani zápis (P1):** chyba PN = věta v protokolu, zrcadlo s mezí 300 ms se dorovná
  při dalším zápisu. Rejstřík nese značku `pn { otevrene, kandidat }` jen u zakázky se záznamem.
- **Opravy po revizi FABLE 4 (N1–N7):** jeden indexový dokument zrcadel na zakázku — uložení beze změny PN čte úložiště
  připomínek jednou (N1); index před připomínkou, pád mezi zápisy nezaloží osiřelé zrcadlo (N2); počítadlo otevřených
  se na stropu přepočítá (N3); `pn_od` v paměti instance, první čtení s mezí 300 ms (N4); nabídka jen pro dalšího
  zákazníka nezakládá záznam, věta zastavení pevná (N5); Word „zahájený“ po 30 min = částečný zápis (N6); zrušení
  vazby s vlastním důvodem, správce má zrcadla zvlášť (`nepreneseno`) a nezvyšují mu počty (N7).
- Rozhraní (volba O5 při tisku, informační okno, filtr v připomínkách, „Dohrát do Pipedrive“) je **PN2** (#870).
- Mez „B???“ (PN1) v `BEZPECNOST_MEZE.md` — **ke schválení J. V.** před zapnutím Pipedrive na main.
- Testy: `netlify/test_pn_neprenes.mjs` (70), `src/test_pn_neprenes.js` (73); `test_prava.mjs` (+2 řádky matice), `test_zalohy.mjs`
  (pn_od výjimka k vědomí J. V.), příručka (API, úložiště). Mutace [PN] jádro 21, server 22 (výsledek níž).
- Kolo `--bez-mutaci --proti origin/test`: VŠE ZELENÉ — sady 611/0, hodiny 502/0, prohlížeč 109/0 (5 bez KNG_PODKLADY),
  statické 15/15, porovnání SHODA 401/401.
  Upravené mutace kvůli posunu kódu: [PO] výhradní úsek, [VZ E0] vypínač, [PR] koordinace, [PD3] #826.

## v3.12.7 — KLP2 — #850 N1–N3, NAV-B, K73-N1 (#858), K73-N2 (#859), větev claude/klp2

- **Číslo z dealu jen webhookem nebo správcem vazby (#850 N1/N2, J. V. 3. 12.):** obchodník přes uložení zakázky
  nové číslo `ŘADA-CN-n` nezaloží ani nepřejmenuje (409 s větou), správce vazby (administrátor, vedoucí, B284) jen
  základní tvar; kopie nebo přejmenování na `….N` / `….N.X` jako nový soubor = 409 pro všechny. Uložená kalkulace
  s číslem z dealu se ukládá dál. Dialog čísla nabídky hlásí totéž dřív (`cdVznikText`).
- **Přepojení neodeslané kalkulace s číslem z dealu na jiný deal = odmítnuto (NAV-B):** „Kalkulace nese číslo dealu N.
  Pro jiný deal založte kalkulaci tlačítkem Vygenerovat nabídku v novém dealu.“ — bez štítku „k odstranění“ (dřív štítek).
  Platí pro navázání / přepojení i ruční změnu `pdDealId`. Odeslanou dál jen administrátor.
- **Pravidlo TEST (J. V. 3. 12., nahrazuje N3):** deal TEST (název začíná „TEST“) jde jen s kalkulací TEST (číslo
  `TEST-…`), ostrý deal jen s ostrou kalkulací a jen na ostrém webu; testovací web pracuje jen s dealem TEST. Křížení =
  409 `parTest` s krátkou neutrální větou, do dealu se nic nezapíše — webhook, navázání (`pd_vazba`) i uložení
  (`/api/zakazky`). Na ostrém webu z dealu TEST vznikne kalkulace `TEST-OPR-CN-<id>` / `TEST-OVP-CN-<id>`.
- **K73-N1 (#858):** zápis prodeje přepíše kontakty dealu na vítěze i při „shoda“ (organizace dealu už vítěz byla),
  když osoba dealu nebo pole kontaktů patří jiné organizaci; náhled to řekne větou.
- **K73-N2 (#859), J. V. 3. 12. varianta a:** potvrzení „Prodáno zákazníkovi“ čte pole krycího listu stejně jako
  krycí list — sdílená pole (místo plnění, denní pokuta; PROJ poplatky, pokuta) z hodnot varianty, pole zákazníka po
  zákaznících; vyplněná sdílená pole už vítězi nehlásí jako prázdná. **Režim DPH ve smlouvě** je nově pole zákazníka
  (po výměně řídícího platí volba / předvyplnění vítěze podle jeho DIČ, ne ruční volba původního zákazníka).
  KL, potvrzení, náhled zápisu do dealu i data SoD po výměně řídícího = hodnoty vítěze (harness `overit_klp2_ridici.mjs`).
- Meze: `BEZPECNOST_MEZE.md` oddíl KLP2 (B289/B284 vznik čísla, mez přepojení, N3) a revize B287 (shoda).
- Testy: `netlify/test_nav_bc.mjs` +11, `netlify/test_850_cislo_deal.mjs` +4, `src/test_850_cislo_deal.js` +7,
  `netlify/test_klp_pd_kontakty.mjs` oddíl F (+11, C upraven), `src/test_klp_n1_prodej_cteni.js` +5,
  `overit_klp2_ridici.mjs` (13, prohlížeč). Mutace [KLP2] jádro 9, server 12.
- **Opravy po revizi FABLE 3:** R2 — zákaz přepojení neodeslané kalkulace s číslem z dealu nejde obejít dvěma
  uloženími (odebrat deal, pak jiný deal) přes `/api/zakazky`; návrat na vlastní deal projde. R4 — správce vazby
  založí číslo z dealu jen v kanonickém tvaru (velká písmena, bez úvodních nul, řada podle hlavičky, `TEST-` jen na
  testovacím webu), druhá kalkulace k témuž dealu jiným zápisem čísla = 409. I1 → roadmapa #866.
  R1 (J. V. 3. 12., varianta a) — režim DPH ve smlouvě bez značky vlastníka (data před KLP2) platí dál pro všechny
  zákazníky varianty; dotisk SoD prodané zakázky dá stejnou větu o DPH jako dřív; po zákaznících jen hodnota se značkou.
  Testy `test_nav_bc.mjs` +6, `test_k40c_webhook.mjs` (R2: 409 + návrat), `src/test_850_cislo_deal.js` +4,
  `src/test_klp_n1_prodej_cteni.js` +7 (R1); mutace [KLP2] jádro +5, server +3.
  Pravidlo TEST: testy `test_850_cislo_deal.mjs` (webhook, 7 — N3 nahrazeno), `test_nav_bc.mjs` (pd_vazba 7, /api/zakazky 6),
  `src/test_850_cislo_deal.js` +6; mutace [KLP2] TEST jádro 5, server 6 (N3 ×3 odebrány). Zobrazení TEST jen
  administrátorovi → roadmapa #868. `/api/zakazky` čte název dealu při nové zakázce s dealem a při změně `pdDealId`
  (jeden pokus, 2,5 s; výpadek = 502), běžné uložení Pipedrive nečte; `test_vsd_pd_poznamka` / `test_vz_poznamka`
  ukládají deal před simulovaným výpadkem (+ test 502), `test_bz_pipedrive` smí jen GET dealu.
- **R3 (J. V. 3. 12.):** osoba dealu bez organizace se při ověření „shoda“ jako cizí nepočítá (přepis kontaktů jen
  kvůli osobě jiné organizace). Test `test_klp_pd_kontakty.mjs` +5, mutace [KLP2] R3.
- Kolo 3: testy pro nechycené mutace ([NAVBC] C, [VZ E2] ×2) a `test_mutace_mapa` nedědí `KNG_MUTACE_ZMENENE`.

## v3.12.6 — MAN — #861 aktualizace uživatelských příruček, větev claude/man-prirucky

- **Příručky obchodníka a administrátora pro v3.12.2** (J. V. 3. 12.: příručky aktualizovat): řádek verze „Platí pro
  aplikaci v3.12.2 · sestaveno 3. 12. 2026“ v `manual/obsah.json`, `manual/admin/obsah.json` i `manual/kompletni/provoz.json`
  (sestav.sh / sestav.js hlídají `verze.txt`, proto ne v2.12.5 ze zadání). Kód aplikace ani texty dokumentů beze změny.
- **Nové kapitoly:** 36 „Propojení s Pipedrive (platí po zapnutí)“ (Vygenerovat nabídku, číslo z dealu `OPR-CN-445`, `.2`,
  `.1.B`, `SOD-OPR-CN-…`, stará ruční řada natrvalo, číslo z dealu nejde vepsat ručně — KLP2 podle J. V. 3. 12., Stav
  Pipedrive, Povinný kontakt v5 a Ověřit fázi, zápis odeslání a prodeje s náhledem, kontakty vítěze, vazba a přepojení)
  a A17 „Propojení s Pipedrive (platí po zapnutí)“ pro administrátora / vedoucího (navázání, přepojení, k odstranění,
  pole, fáze, proměnné, právo). Texty o Pipedrive z kapitol 5, 24, 25, 26, 30, A4, A12 přesunuté nebo označené „po zapnutí“.
- **Změněné kapitoly obchodníka:** 2 role (vedoucí), 5 hlavička (#841) a ruční řada, 8 filtr porovnání variant (#854),
  13 šachta bez opláštění (BO #837), 23 „Jde o výtah přes roh?“ (#855), dotisk staré nabídky beze změny a CN v19,
  24 po prodeji co jde doplnit (KLP: SoD pole, zástupci, kontakt; ceny a plán plateb zamčené), 25 kontrola šachet na
  serveru (S2 #838), 26 Řídící varianta / zákazník v hlavičce a Prodáno i jen ke čtení, 34 připomínky se značkami
  na snímku (PP), zmínky o testovacím webu v kap. 32 odstraněné (overit.js).
- **Změněné kapitoly administrátora:** A1 (A1–A17, část B 1–36), A2 vedoucí, A3 Naposledy aktivní, A4 Pipedrive po zapnutí,
  A5 šablony (nový soubor s vyšším číslem, CN v19, Nahrát přeložený soubor místo zrušeného Vyrobit z češtiny),
  A8 a A9 noční kopie na Disk skriptem Apps Script a tlačítko kopie, A10 `PIPEDRIVE_ZAPIS` a `PIPEDRIVE_WEBHOOK_KLIC`,
  A12 stav zápisu, A16 zvětšení snímku připomínky.
- **Snímky (`manual/snimky_auto.mjs`):** k34 — relace nese `pripominky.zapnuto` (NN #712), bez něj tlačítko nevzniklo
  a skript padal; kontroly před nabídkou — ATYP od ER #757 panel nerozsvítí, snímek ukazuje dotaz přes roh (#855);
  k4 červená lišta — od PS #558 se při přihlašovacím okně nekreslí, pro snímek se vykreslí funkcí aplikace. Snímky
  ani hotové příručky do repozitáře nejdou (.gitignore, sestav.sh odmítne výstup v repu).
- Ověření: `manual/overit.js` 25/0, `manual/admin/overit.js` 47/0, `manual/kompletni/sestav.sh` (87 kapitol, 213 stran);
  `src/test_dokumentace_kompletni.js` 95/0, `test_prirucka_admin.js` 101/0, `test_prirucka_postupy.js` 22/0,
  `test_manual_fakta.js` 14/0.

## v3.12.5 — ZL #865 — žlutá lišta rozpracované zakázky, větev claude/zl-zluta-lista

- **Tlačítka žluté lišty** (J. V. 3. 12.): „Pokračovat v rozpracované kalkulaci“ → **„Pokračovat v rozpracované zakázce“**,
  „Založit novou kalkulaci“ → **„Založit novou zakázku“**; nadpis lišty „Rozpracovaná kalkulace“ → **„Rozpracovaná zakázka“**.
- **Nové tlačítko „Načíst existující zakázku“** napravo od nich: otevře rovnou okno se seznamem zakázek touž cestou jako
  📂 Načíst zakázku (přihlášený → Zakázky online, složka _DB → úložiště, jinak výběr souboru). Žádné nové právo — ukazuje se
  tam, kde dnešní tlačítko (zakNactiUI v sestavení). Otevření okna na zálohu v prohlížeči nesahá.
- Navazující texty: dialog „Zakázka jen ke čtení“ (dřív „Kalkulace jen ke čtení“), hláška bez práva odemknout odkazuje na
  Založit novou zakázku i Načíst existující zakázku, zpráva „Pokračujete v rozpracované zakázce“; příručka obchodníka
  (kap. 8, kap. 31, slovníček), BEZPECNOST_MEZE B90 (jen jméno tlačítka). Admin příručka texty lišty nemá.
- Přefotit snímek příručky `k8-rozpracovana-lista` (ukazuje staré texty a nemá nové tlačítko).
- Testy: `src/test_zl865_lista_tlacitka.js` (18; pojistka na d606676 4 OK / 14 FAIL), `overit_zaloha_lista.mjs` 11a +3
  (okno Zakázky online, záloha i lišta zůstanou); staré texty upraveny v `overit_zaloha_lista`, `overit_v23`,
  `overit_online`, `overit_manual`. Cena ani dokument se nemění.

## v3.12.4 — RYCHLÁ #863 — popisek úvodní fotky místo nadpisu (L2), větev claude/rychla-863

- **Vada textu dokumentu** (podnět CN-0457, 2. 12.): vyplněný popisek úvodní fotky se nevytiskl nikde — šablony CN v19
  a PROJ v9 symbol `{{UVODNI_FOTO_POPIS}}` nemají, nadpis nad fotkou je pevný text.
- **Oprava (J. V. 3. 12., varianta A):** vyplněný popisek nahradí nadpis „Pohled na objekt z ulice:“ (u PROJ i „POHLED NA
  OBJEKT“ v rámečku šablony v9) ve Wordu i v online tisku, OCK i PROJ, CZ/EN/DE/FR; popisek se nepřekládá. Prázdný popisek =
  dosavadní přeložený nadpis, bez fotky bez nadpisu (PD2 #771 V1). Šablony beze změny (generátor `nahradOdstavceSTextem`,
  `docxNadpisFotkyNahrada`, volba `odstavceTextNahrad`).
- **Nejvýš 120 znaků:** pole popisku v kartě nabídky (maxlength, uložení zkrácené); starší delší popisek se ořízne jen v tisku.
- **Dotisky beze změny:** nová značka `l2Tisk` ve snímku podmínek při zamčení; zamčená nabídka bez ní se dotiskne s pevným nadpisem.
- Příručka obchodníka: odstavec „Úvodní fotka a její popisek“.
- Testy: `src/test_l2_popisek_fotky.js` (25; pojistka: před opravou 0 OK / 2 FAIL).

## v3.12.3 — RYCHLÁ #862 — nabídka PROJ: předání díla v PDF, větev claude/rychla-862

- **Věta pod cenou studie proveditelnosti** (J. V. 3. 12., na žádost obchodu — tištěné dokumenty se standardně už
  neposkytují): „Zhotovitel předá objednateli dílo v počtu 2 paré tištěné dokumentace včetně elektronické podoby v PDF.“
  → „Zhotovitel předá objednateli dílo v elektronické podobě ve formátu PDF. Tištěnou dokumentaci dodá na vyžádání
  objednatele.“ Online nabídka PROJ CZ; v EN/DE/FR nově přeložená (stará věta byla { cz } a zůstávala česky).
- **Dotisk odeslané nabídky beze změny:** značka `predaniPdfTisk` ve snímku podmínek PROJ (vzor PD3 #828, K70-I3);
  nabídka odeslaná před #862 se dotiskne se starou větou česky. Nové heslo slovníku je v `SLOVNIK_PRIDANA_HESLA`
  (dotisk starých nabídek bez dialogu „slovník se změnil“); staré heslo šablony („2 paré“) zůstává.
- **Word šablony** nabídky PROJ a SoD PROJ mají větu napevno na serveru — novou šablonu (nové jméno souboru) nahraje J. V.
- Testy: nový `src/test_862_predani_pdf.js` (25; před opravou 19 FAIL), upravená očekávání `test_proj_zbytky_preklad`
  (věta o předání už není { cz } nové nabídky) a `test_k70n1_slovnik_dialog` (přidané heslo #862). Mutace [862] jádro 5 (5/5). Upravené i `test_fp_filtr_porovnani` (přidané heslo #862).

## v3.12.2 — 850 — číslo cenové nabídky a SoD z čísla dealu Pipedrive (#850), větev claude/850-cislovani

- **Nové číslo nabídky z dealu** (J. V. 1. a 2. 12.): webhook „Vygenerovat nabídku“ zakládá kalkulaci `OPR-CN-<id dealu>`
  (realizace) nebo `OVP-CN-<id dealu>` (projekce), bez roku a mezer, na testovacím webu `TEST-OPR-CN-…`. Varianta 2+ `.N`,
  další zákazník tečkou a vždy s variantou (`OPR-CN-445.1.B`, `OPR-CN-445.2.B`). SoD `SOD-OPR-CN-…`, objednávka PROJ
  `OBJ-OVP-CN-…` (na testu `TEST-SOD-…`). Jádro `src/cislo_deal.js` (prohlížeč i server).
- **Pole CN v dealu (O6, mez B289):** webhook zapíše číslo hned, jen do prázdného pole nebo přes „CN-<id téhož dealu>“
  (KL-I1 převzaté z KLP); jinak varování jasnou větou. Po zápisu deal znovu přečte (P3). Cizí ruční číslo v CN bez
  kalkulace → 409 s návodem (dřív vznikla kalkulace s tím číslem); deal bez čísla nabídky → kalkulace z id dealu (dřív 422).
- **Staré zakázky se nepřečíslovávají;** stará ruční řada zůstává natrvalo pro zakázky bez dealu. Tolerance „CN-<id>“
  navázaného dealu ve webhooku, prodeji i odeslání; staré tvary `…-B` dál platí.
- **Invariant** `ŘADA-CN-n` jen s `pdDealId = n` při vzniku a změně čísla (server 409 `cisloZDealu`, dialog čísla).
  Duplikace u čísla z dealu nic nenavrhne (R3); `TEST-OPR-CN-…` je číslo nabídky (R4).
- **O9:** neodeslaná kalkulace s číslem z dealu po zrušení vazby / odpojení / přepojení / ruční změně dealu dostane štítek
  „k odstranění“ (nejde zrušit, číslo se uvolní smazáním); odeslanou přepojí jen administrátor s upozorněním.
- **Bez dealu (O1):** tisk se neblokuje, v kartě nabídky OCK / PROJ a v liště náhledu upozornění „nabídka nemá číslo
  z dealu“ (noprint). Místo pro záznam „Pipedrive – nepřeneseno“ (#857): `CD_NEPRENESENO` v `src/cislo_deal.js`.
- Testy: `src/test_850_cislo_deal.js` (61), `netlify/test_850_cislo_deal.mjs` (32), `netlify/test_nav_bc.mjs` +12,
  `overit_850_cislo_deal.mjs` (16, prohlížeč); upravená očekávání ve `test_553_webhook`, `test_vz_webhook`, `test_nav_bc`,
  `test_po_116_odeslani`, `test_pv_597_zapis`, `test_pde_830_eur` (číslo z id dealu, CN zapsané webhookem). Mutace [850]
  jádro 18, server 17. Mez B289 v `BEZPECNOST_MEZE.md`.

## v3.12.1 — MD4 — #856 kolo bez tichého přeskočení prohlížeče, Z1d mutace změněných souborů, #851 K72-N1, větev claude/md4-nastroje

- **#856 — kolo nepřeskočí testy v prohlížeči tiše:** krok `build` kola sestaví `dist/` i při chybě kontroly verze
  (krok zůstane červený); `spust_testy.sh --smoke` bez `dist/kalkulacka.html` = chyba (dřív „přeskočeno“, kolo hlásilo
  ~487 sad místo ~600). Souhrn sad i řádek kola nesou „Harnessy v prohlížeči: N celkem (prošlo, selhalo, přeskočeno)“.
  Test `nastroje/test_kolo_verze_dist.sh` (9, statické kontroly kola).
- **Z1d (#628) — mutace v kole dávky jen pro změněné soubory:** `testovaci_kolo.sh --zmenene <ref>` (mutační skripty
  `--zmenene <ref>` / `KNG_MUTACE_ZMENENE`): jen mutace v souborech změněných proti `git merge-base <ref> HEAD`
  + pracovní kopie; sady každé mutace nejdřív z mapy chycení / `sady`. Bez změny = 0 mutací, hláška, kód 0; neznámý ref
  = kód 2; výsledek „ZELENÁ ČÁST“. Celé mutace v Actions beze změny (matrix). Testy `netlify/test_mutace_cast.mjs` +12,
  `nastroje/test_kolo_zmenene.sh` (9), `src/test_dokumentace_kompletni.js` +1; CLAUDE.md, příručka provozu.
- **#851 K72-N1 — protokol zápisu prodeje u zakázky jen PROJ** nese číslo PROJ (číslo z papíru podle zámku,
  `pdProdejCisloVarianty` jako historie prodeje #839) místo předlohy „2026 - OPR - CN - “. Jen text protokolu;
  Pipedrive, cena ani dokumenty beze změny. Test `netlify/test_pde_830_eur.mjs` oddíl 5a (+2), mutace [MD4] 3.
- **#860 MD4-N1 (Fable 2 po KLP) — texty o kontaktech dealu vítěze sjednocené:** blok po zápisu organizace vítěze
  i věta protokolu zakázky zní „Kontakty dealu přepíše zápis prodeje na osoby vítěze; chybí-li osoba v Pipedrive, doplňte
  ji ručně.“ (dřív „Doplňte … před posunem dealu na Vyhráno“, v rozporu s potvrzením prodeje). Jen text obrazovky
  a protokolu. Test `src/test_md4_n1_kontakt_veta.js` (6), `overit_vz_organizace.mjs`, mutace [MD4] jádro 1, server 1.

## v2.12.5 — KLP-doplněk — testy v prohlížeči na nové chování po prodeji (#844–#848), větev claude/kl-pipedrive-opravy

- **Prohlížečové harnessy na nové chování KLP:** `overit_controlling.mjs` a `overit_prodano_zamek.mjs` — kontakt zákazníka
  je po prodeji volný (KL-N2), zamčené volné pole ověřují na `odchylky`; `overit_vz_prodej.mjs` — potvrzení prodeje říká,
  že kontakty dealu přepíše zápis prodeje na osoby vítěze (KL-I2, B287). Kód beze změny.
- Příčina přehlédnutí: v kole dávky padla kontrola verze dřív, než se sestavil `dist/kalkulacka.html`, takže se harnessy
  přeskočily (487 sad místo 596).

## v2.12.4 — MD3 — #855 PRES-ROH, #852 K72-I1, větev claude/md3-pres-roh

- **#855 PRES-ROH — kontrola výšek, text pro výtah přes roh** (text J. V. 1. 12.): při světlé výšce podlaží
  pod `KONTROLY_VYSKA_DVERI` zní nález „Světlá výška podlaží vychází 1,85 m, méně než dveřní otvor 2,30 m.
  Jde o výtah přes roh? V takovém případě šachta postavit lze. Před vytištěním zkontrolujte zdvih a počet
  nástupišť.“ Číslo je skutečná světlá výška šachty, obě čísla na 2 místa s čárkou (`kontrolyMetry`).
  Široké dveře mají dál dnešní větu; nastanou-li oba problémy, jsou obě věty v jednom nálezu. Kód `vysky`
  i úroveň beze změny (dřívější potvrzení platí), předpona „Výtah B: …“ u víc šachet zůstává. Jen text.
- **#852 K72-I1 — protokol odpojení kalkulace (NAV-C):** „prázdná“ jen u nedotčené kalkulace, jinak
  „upravená, nic neodešlo“; rozlišení `pdOdpojeniNedotcena` jako náhled. Chování beze změny.
- Testy: `src/test_kontroly.js` +8 (#855: přesný text, formát čísla, kód a úroveň, náhradní výpočet, oba problémy, text sleduje konstantu,
  jen šířka), `src/test_vs_kontroly.js` +1 (předpona šachty), `netlify/test_nav_bc.mjs` +3 (K72-I1).
  Mutace [MD3]: jádro 6 (`mutace_jadro.mjs`), server 4 (`netlify/mutace.mjs`), se `sady`.

## v2.12.3 — FP — filtr porovnání variant (#854), větev claude/fp-filtr-porovnani

- **Nové (J. V. 1. 12. 2026, vzhled podle schváleného návrhu):** karty „Porovnání variant vedle sebe" a „Detail
  položek" mají společný filtr — štítky „Porovnávané varianty" (se značkou „řídící" a „neodeslaná"), výběr
  „Rozdíl počítat vůči", odkazy „Vybrat všechny", „Jen odeslané" (zámek cenové nabídky) a „Výchozí"; v nadpisu
  „Zobrazeno N z M variant · rozdíl vůči …". Výchozí: dvě naposledy vytvořené varianty, základ = starší z nich.
  Základ nejde odškrtnout, vždy aspoň 2 varianty (hláška). Rozdíl i detail položek se počítají proti zvolenému
  základu, řídící dál nese štítek, zvýrazněný sloupec patří základu. Tisk / PDF porovnání i detailu tisknou jen
  výběr (tlačítko „(N z M)"); nové texty tisku přes T() s EN/DE/FR. Výběr je jen zobrazení: nic se nepřepočítá
  ani neuloží, prohlížeč si ho pamatuje pro zakázku (localStorage v try/catch). Náklad a marže dál jen s právem.
- Kód: `src/porovnani_vyber.js` (nový, čistá logika výběru), `porovnaniVariant`/`porovnaniPolozek` s `opts.zakladId`
  (bez opts beze změny — otisk zámku, služba), `src/ui/zakazka_ui.js`, styly `fp-*`.
- Slovník: tři nová hesla tisku porovnání jsou skupina `FP #854` v `SLOVNIK_PRIDANA_HESLA` (druh `tiskPorovnani`),
  takže dotisk starší odeslané nabídky nehlásí změněný slovník (K70-N1).
- Testy: `src/test_fp_filtr_porovnani.js` 53/0, `overit_fp_filtr.mjs` 34/0, `test_k70n1_slovnik_dialog.js` 64/0;
  mutace [FP] 13/13 chycené. Kolo `--bez-mutaci --proti origin/test`: VŠE ZELENÉ (sady 595/0, 6 přeskočeno
  bez firemních podkladů; hodiny 488/0; statické 13/13), porovnání sestavení SHODA 401/401. Snímky `podklady/navrhy/FP_ukazky_2026-12-02/`.

## v2.12.2 — KLP — krycí list → Pipedrive po prodeji (#844–#848), větev claude/kl-pipedrive-opravy

- **Prodáno u víc zákazníků i v zakázce otevřené jen ke čtení (#844, KL-N1).** Potvrzení ukáže i prázdné SoD údaje vítěze.
- **Po prodeji jdou doplnit SoD pole krycího listu (#845, KL-N2, J. V. 1. 12.):** číslo SoD, datum podpisu, DPH, místo
  plnění, denní pokuta, správní poplatky, podpisy, kopie; plná moc a kontakt zákazníka volné vždy; zástupci zákazníka do
  tisku SoD. Ceny a plán plateb zůstávají zamčené; údaje zákazníků, kteří nevyhráli, po prodeji server odmítne (409).
- **Údaje dealu (#846, KL-I1):** u zakázky jen PROJ se při zápisu prodeje v dealu vymažou První/Druhá/Třetí splátka.
  Přepis „CN-<id dealu>“ vrácen — přijde s #850.
- **Kontakty dealu po prodeji jinému zákazníkovi (#847, KL-I2, mez B287):** Kontakt smluvní/obchodní/technický, Druhý
  podepisující a Zmocnitel se přepíší na osoby organizace vítěze, nenalezené se vymažou; kontaktní osoba dealu = smluvní
  kontakt vítěze, nenajde-li se, zůstane s varováním. Osoby se nezakládají (to je #849).
- **Náhled zápisu po Prodáno (#848, KL-I3):** nezmizí po uložení; bez náhledu tlačítko „Načíst náhled zápisu“; po změně
  krycího listu karta upozorní „krycí list se od zápisu změnil“.
- Kolo dávky nad ab1f475: sady 487/0, hodiny 487/0, porovnání SHODA 401/401; mutace [KLP] 37/37. Revize FABLE 2 SLOUČIT
  (3cf5f6b i rozdíl do d3b9b30, zkušební sloučení s v2.12.1 zelené).

## v2.12.1 — Z1a-doplněk N2 — skutečné časy mutací v Actions, limit jobu testy (#628), větev claude/z1a-doplnek

- **N2 — skutečné časy v Actions (Testy #229 nad `test` v1.12.3):** mutace serveru 8 částí po 14,7–20,9 min,
  jádra 2 části po 4,7 a 6,2 min, vše zelené (dřív ~40 + 3,6 runner-h, nástěnně ~3 h → 21 min); hodiny 7,0 min,
  statické 4,2 min. Job `testy` zrušil limit 25 min těsně před koncem: Z1a ho odvodila z #227, kde se bez
  sestavení přeskočily harnessy. Limit `testy` 25 → 60 min. Počty částí beze změny (nejpomalejší 21 min).
  Zápis v `podklady/zefektivneni/Z1A_OVERENI_2026-12-01.md`.
- Evidence: #577 hotovo (první noční kopie skriptem 2. 12. ověřena na Disku), #806 zrušen (nahrazuje #850).

## v1.12.5 — Z1a-doplněk — kontrola pokrytí mapy chycení (podmínka revize FABLE 2), větev claude/z1a-doplnek

- **Krok `staticke` hlídá mapu chycení** (`nastroje/kontrola_mapy.sh`, 13. kontrola): spočítá mutace serveru
  i jádra, které nemají záznam v `nastroje/mutace_mapa.json` (nebo mapa míří jen na neexistující sadu) ani pole
  `sady`. Nad prahem 10 (`KNG_MUTACE_MAPA_PRAH`) vypíše UPOZORNĚNÍ s návodem „obnovte mapu
  (node nastroje/mutace_mapa.mjs --z-logu …) nebo doplňte sady“, prvních 10 názvů a v Actions `::warning`.
  Je to upozornění, ne chyba; kód 1 jen při chybném zadání mutací. Hlášení vypisuje i `--kontrola` obou
  mutačních skriptů. Dnes: server 0 z 2219, jádro 0 z 1633.
- Testy: `netlify/test_mutace_mapa.mjs` 45/0 (+5 pokrytí: práh, neznámá sada v mapě i v zadání, vypnutá mapa),
  `kontrola_mapy.sh --pojistka` 2/2 (prázdná mapa → upozornění u serveru i jádra; vysoký práh → žádné).
  Pojistka: `hlaseniPokryti` bez upozornění → test 1 FAIL a pojistka kontroly 1 z 2. `--jen staticke` 13/13.

## v1.12.4 — FO — ověření fáze po zápisu odeslání (#842, K71-I1), větev claude/fo-faze-odeslani

- **Ověření fáze dealu i po zápisu ODESLÁNÍ nabídky (J. V. 1. 12. 2026):** automatizace účtu Pipedrive
  („Povinný kontakt“) vrací deal bez kontaktní osoby s telefonem a e-mailem i z fáze „Nabídka odeslána“ (23 → 22).
  Převzat mechanismus #826: zápis odeslání, který fázi posunul DOPŘEDU, ji nehlásí jako zapsanou („Fáze dealu
  (ověří se čtením dealu)“), uloží ke stavu varianty `pdOdeslani.varianty[…].faze` { overuje, cíl, fáze za ním,
  deal zápisu } a prohlížeč na pozadí volá akci `overeni` (3 s, pak podle `dalsiZaMs`, nejvýš 4 pokusy; lhůta 8 s
  od zápisu podle času serveru). Vrácená fáze = hláška, zpráva, karta a protokol textem J. V. „Pipedrive vrátil
  fázi — doplňte kontaktní osobu s telefonem a e-mailem“; karta má tlačítko „Ověřit fázi v Pipedrive“.
  Ověření jen čte deal ze záznamu (do Pipedrive nic), strop pokusů, po změně vazby 409 `jinyDeal`, souběh
  s novým zápisem nic nepřepíše. Deal v pozdější fázi (fáze se neposouvá) se neověřuje; nový zápis bez posunu
  starý výsledek smaže.
- **Simulátor: skutečná automatizace „Povinný kontakt v5“** (snímky J. V. 1. 12.) jako předvolba
  `PD_SIM_POVINNY_KONTAKT_V5`: fáze 23–26 nebo stav vyhraný, kontaktní osoba bez telefonu a e-mailu → fáze
  Zkontaktováno (22), stav otevřený a poznámka „UPOZORNĚNÍ PIPEDRIVE: …“. Ověření po odeslání i po prodeji (#826)
  návrat pozná („vracena“, text J. V.); s kontaktem fáze zůstane. Pojistka: se starým simulátorem test FO 2 FAIL,
  test #826 1 FAIL.
- Testy: `netlify/test_fo_842_faze_odeslani.mjs` 34/0 (simulátor s automatizací 23 → 22 i v5; pojistka: se starým
  kódem 5 FAIL a pád), `src/test_fo_842_ui.js` 13/0 (pojistka: 4 FAIL a pád), `test_po_116_odeslani` upraven
  vědomě (Fáze dealu už není mezi zapsanými, `faze: overuje`). `test_pd3_826_faze` 43/0 (+ scénář v5). Mutace [FO] 16/16 chycených (ekvivalentní mutace zdvojené kontroly v `overFazi` vypuštěna, kontrola jen v očistě); zadání mutace [PO] „výhradní úsek dealu“ upraveno na nový řádek (chycená).
- Kolo `--bez-mutaci --proti origin/test` (nad 9e65b68): porovnání **SHODA 401/401**; sady 482/1/2 — jediná
  selhaná `test_roadmapa.js` (#843 verze „—“, z integrace e2c602c); kontrola verze a 2 statické kontroly hlásí
  totéž + `verze.txt` 30.11.8 × datum 1. 12. (verzi přidělí koordinace). Obojí převzato ze základu, ne z FO.
  Změna simulátoru po kole nemění sestavení (jen testovací knihovna serveru).

## v1.12.3 — Z1a — #628 zefektivnění kola: mapa chycení mutací a souběžné joby CI, větev claude/z1a-mutace

- **Mapa chycení mutací (Z0 návrh #1):** `nastroje/mutace_mapa.json` (z logů Testy #227, 2189 mutací serveru
  a 1625 jádra) říká, která sada mutaci minule chytila. `netlify/mutace.mjs` i `mutace_jadro.mjs` ji pustí
  první, pak sady ze zadání `sady`, pak zbytek seznamu — vždy všechny sady, mění se jen pořadí. Když sada z mapy
  mutaci nechytí, běží ostatní jako dřív; výsledek chycená / NECHYCENÁ je stejný jako bez mapy.
  `KNG_MUTACE_MAPA=0` mapu vypne (srovnávací běh). Obnova mapy: `node nastroje/mutace_mapa.mjs --z-logu <logy> --zapsat`.
- **CI (Z0 #3, #5):** v `testy.yml` jsou hodiny +400 dní a statické kontroly samostatné joby souběžně s jobem
  `testy` (sestavení a sady). Mutace serveru 32 → 8 částí (limit 90 min), jádra 6 → 2 části (limit 60 min).
  Dokumentace: `CLAUDE.md`, `manual/kompletni/provoz.json`. `src/test_dokumentace_kompletni.js` bere počty
  částí a limity přímo z workflow.
- **Ověření:** server 1/32 (69 mutací) a 26/32 (68) a jádro 1/6 (271) s mapou dávají stejný seznam chycených
  mutací jako CI #227 bez mapy (stejný kód); místně mutace serveru ~3–5 s místo ~70–85 s.
  Části s mapou: server 1/32 8 min (CI 80 min), 26/32 10 min (CI přes 100 min, zrušeno limitem), jádro 1/6
  3,3 min (CI 44 min).
  Bez mapy místně: server 26/32 mutace 98 min (s mapou 5,7 min, 17×), jádro 1/6 45 min (s mapou 1,9 min, 24×),
  seznamy shodné. Protokol `podklady/zefektivneni/Z1A_OVERENI_2026-12-01.md`.
- Testy: `netlify/test_mutace_mapa.mjs` 40/0 (skutečné mutační běhy serveru i jádra s podvrženými sadami
  a mapou; mapa na sadu, která nechytá → mutace chycená ostatními sadami). Pojistka: `poradiSad` vracející
  jen sadu z mapy → 13 FAIL. Kolo `--bez-mutaci`: sady 481/0 + 586/0 (bez 1 sady, viz níž), hodiny 481/0, statické
  12/12; jediné selhání je kontrola verze (`verze.txt` 30.11.8 × commit 1. 12. — stav integrace, totéž v CI #227;
  verzi přidělí koordinace). S dočasnou verzí 1.12.99 (necommitnuto) projde vše kromě `test_release_odkaz.js`,
  který pro neexistující verzi nenajde oddíl CHANGELOG (se skutečnou verzí 30/0).
  `src/test_harness_podklady.js` T3 přijímá rozdělení CI do jobů (pojistka: bez jobu hodiny FAIL).

## v1.12.2 — HL — hlavička kalkulace (#841), větev claude/hl-hlavicka

- **Souhrnný pruh nad Kalkulací OCK i PROJ (#841, J. V. 1. 12.):** číslo nabídky a název akce nad dlaždicí
  „Základní cena bez DPH“ jsou větší (název 15 → 18 px, číslo 12,5 → 16 px) a obojí tučně; číslo už není šedé.
- **Karta „Zakázka a varianta“:** první sloupec polí (Číslo nabídky (CN), Název akce, Adresa stavby, Datum
  vytvoření) je širší (200 → 276 px, mezera mezi sloupci 34 → 24 px), celé nejdelší číslo „… - CN - 9991.12-C“ se vejde. Na úzké obrazovce
  (do 600 px) stojí popisek nad polem a pole vezme celou šířku.
- Jen CSS pro obrazovku (`@media screen`): text dokumentů, tisk, cena ani data se nemění; Detail výpočtu beze
  změny. Harness `overit_hl_hlavicka.mjs` (OCK i PROJ, 1500 / 1024 / 390 px, tisk), snímky před a po
  v `podklady/navrhy/HL_ukazky_2026-12-01/`.

## v1.12.1 — NAV-B/C — přepojení na jiný deal a odpojení prázdné kalkulace (#835 kroky B a C), větev claude/nav-bc

- **Nové (krok C): odpojení prázdné kalkulace.** Drží-li deal kalkulace, kterou omylem založil webhook
  „Vygenerovat nabídku“ (nic z ní neodešlo), navázání nebo přepojení správné zakázky ji v témže potvrzení od
  dealu odpojí. Nic se nesmaže: na dotaz ji jde označit „k odstranění“ (štítek v Přehledu, smaže administrátor;
  označení zruší administrátor tlačítkem „Zrušit označení“). Kalkulaci, ve které někdo pracoval, náhled ukáže
  a označení k odstranění pak není výchozí.

- **Nové: „Přepojit na jiný deal…“** v hlavičce zakázky, která už deal má (administrátor a vedoucí obchodu).
  Náhled ukáže dnes / nově: deal zakázky, odkaz a číslo nabídky v novém dealu, odkaz ve starém dealu
  (smaže se jen náš). Potvrzení: jeden zápis do nového a nejvýš jeden do starého dealu; starý deal je pak
  u kalkulace odmítnutý. Prodanou zakázku (i po tisku smlouvy a s odemčeným prodejem) přepojí
  administrátor i vedoucí obchodu (J. V. 1. 12.); náhled upozorní, že prodej zůstal ve starém dealu a do nového se
  zapíše znovu.
- Po přepojení neplatí pro nový deal nic, co se zapsalo do starého (stav, zadání, odeslání, organizace); prodej
  se vrátí na „čeká na zápis“ — do nového dealu se zapíše znovu, ve starém zůstává.
- Krok A (navázání): kontrolní čtení dealu po zápisu jde až po zápisu vazby (revize Fable P1), zakázka se těsně
  před zápisem do Pipedrive ověří znovu (P2).
- Mez B285 (přepojení) v `BEZPECNOST_MEZE.md`. Testy `netlify/test_nav_bc.mjs`,
  `src/test_nav_bc_ui.js`, mutace [NAVBC]. Mez B286 (odpojení) tamtéž; otázky Q1, Q2, Q5 čekají na J. V.
  (postaveny doporučené varianty). Kroky B a C jsou samostatné commity (B sloučitelné bez C).

## v30.11.8 — MD2 — drobnosti #839 a K70-N3 N1 (#836), větev claude/md2-drobnosti

- **Historie prodeje u zakázky jen PROJ (#839, nález PD3):** záznam `prodejHistorie` (prodej i odemčení) nese
  číslo z papíru podle dokumentu zámku (`zamekCisloPapir`, jako zámek PROJ #772 a poznámka dealu #779) — u zámku
  PROJ číslo PROJ, ne předlohu „2026 - OPR - CN - “. Kombinovaná zakázka s číslem OCK a zakázky OCK beze změny;
  stará historie se nepřepisuje.
- **Kopie zálohy na Disk (#836 N1, revize Fable K70-N3):** krok „stažení a zápis“ opuštěný po limitu 15 min běží
  dál. Nový příznak `KOPIE_DISK.bezi` (nezávislý na limitu) drží slib kopie do jeho konce; druhý klik se mezitím
  odmítne hláškou „Předchozí kopie ještě dobíhá…“ a kopie po přihlášení nezačne. Žádné dva souběžné zápisy
  téhož souboru. Revize FABLE 2: příznak se uvolní nejpozději po 2× limitu kroku (30 min), i když kopie uvízne
  natrvalo; hláška radí i „obnovte stránku (F5) a zkuste to znovu“; tlačítko ověří příznak znovu těsně před
  zápisem (kopie po přihlášení mohla začít během výběru složky).
- Testy: `src/test_md2_prod_cislo_proj.js` 10/0 (pojistka na aa847d7 5/5 FAIL), `src/test_k70n3_kopie_lista.js`
  53/0 (pojistka 38 OK / 7 FAIL; doplňky FABLE 2 na 94265b4 45 OK / 6 FAIL); harness `test_554`/`test_571` bere `kopieDiskBezi` ze zdroje. Mutace [MD2] 7/7,
  přesměrované K70N3 14/14, #554 12/12, #571 11/11. Kolo `--bez-mutaci --proti origin/test` VŠE ZELENÉ
  (584 + 479 sad, statické 12/12), porovnání SHODA 395/395.

## v30.11.7 — BO — volba „bez opláštění“ (#837), větev claude/bo-bez-oplasteni

- **Zadání šachty → Opláštění** má třetí položku **„bez opláštění“** (J. V. 30. 11. 2026, Q1–Q4 podle doporučení,
  podoba dat B a podmínky Z1–Z6 poradce Fable). V datech je to dnešní „po stěnách, A–D bez, světlíky bez“ a k tomu
  příznak `oplasteni.bez` jen pro rozhraní; původní stěny a světlíky se uschovají a při návratu na jinou volbu vrátí.
  „Po stěnách A–D“ zůstává beze změny (i dnešní zadání všech stěn „bez“).
- **Cena ani dokumenty se nemění:** výpočet a texty dál plynou ze stěn a světlíků (K58-I2 / #775, #800, #815) —
  shoda celého otisku s příznakem × bez něj doložena testem; starší verze aplikace nacení totéž.
- Světlíky u šachty bez opláštění vždy „bez“ (Q1). Technická specifikace (krycí list) při NOVÉ volbě ukáže v oddílu
  Opláštění šachty jen typ, rozsah, portály, nadsvětlíky a světlíky u dveří textem „bez opláštění“; ostatní řádky
  (materiál, povrch, čelo pod nástupištěm, vnější, kotvení, vzhled kotvení, napojení dveří — řeší stavba) se nekreslí
  ani netisknou (Q2, J. V. po ukázkách). Staré zakázky „po stěnách, vše bez“ beze změny; nabídka beze změny (#800).
  Stará kalkulace upozorní, že kotvy, cestovné a čištění zůstávají v ceně (Q4); staré kalkulace se nepřevádějí (Q3).
- Server hlídá tvar příznaku a úschovy i u šachet 2+; nesedící příznak (starší karta prohlížeče) se neodmítá,
  při otevření se zahodí (cena beze změny). Svěřené BO-1 (scénáře `bo:*` v porovnání sestavení).
- **N1 (revize Fable):** lišta „Nevyplněná povinná pole“ na specifikaci u nové volby nehlásí skryté řádky oddílu
  Opláštění šachty (např. POVRCH OPLÁŠTĚNÍ); dokument (tsKontrola, tsHodnota) beze změny. Mutace [BO] 19/19.

## v30.11.6 — S2 — ŠACHTY 2+ — server ověřuje zadání každé šachty (#838), větev claude/sachty-validace

- **Nález Fable (střední):** u zakázky s víc šachtami (#617) server pouštěl část kontrol zadání jen nad šachtou 1.
  Šachta 2+ s profilem mimo katalog jeklů nebo bez rozměru profilu (#372, B126) se uložila a jádro ji počítalo
  s nulovou hmotností (jiná cena); nový zámek se šachtou 2+ s nulovou šířkou, hloubkou nebo zdvihem (B137) prošel.
- **Oprava** (`netlify/lib/zakazka_kontrola.mjs`): `zakazkaSachtyZadani(v)` dává zadání všech šachet varianty;
  kontrola profilů (#372) a rozměrů nového zámku i dotisku (B137) jde po šachtách. Ostatní kontroly (typy, výčty,
  záporné hodnoty, rozměry, přepisy podle role, vyřazené řádky) šachty 2+ už prověřovaly stínové varianty (VS E1).
- **Hláška uvádí pořadí šachty:** „… (2026 - … , šachta 2 „Výtah B“ — sloupek: rozměr chybí)“, u stínových variant
  „varianta Varianta 1 — šachta 2 „Výtah B“: ock.zadani.typSachty“ (`vsStinNazev` v `src/vice_sachet.js`, jen server).
- Platné kalkulace se neodmítají: platné 2 a 3 šachty, vzory zadání (výchozí, nová zakázka, interiér, exteriér
  s předsazeným portálem) jako šachta 2, zámek se součtem, stará zamčená varianta (doklad se neposuzuje) i obnova.
  Ceny, ceník ani text dokumentů beze změny.
- Test `netlify/test_s2_sachty_validace.mjs` (69 kontrol; pojistka: na fbd1f59 26 FAIL). Mutace [S2] 8/8 chycené,
  #372 3/3 (zadání posunuto na nové znění). Kolo `--bez-mutaci --proti origin/test` VŠE ZELENÉ, SHODA 395/395.
- Revize FABLE 2 SLOUČIT (fuzz 1903 dvojic vada š1 × š2, 0 rozdílů). N1: zakázka s nezamčenou variantou, jejíž
  šachta 2+ má profil mimo katalog, se neuloží, dokud se profil neopraví — před main ověřit jen čtením na ostrých datech.
## v30.11.5 — PDE — zápis do Pipedrive v eurech u nabídek EN/DE/FR (#830, K70-B2), větev claude/pd-eur

- **Zámek nabídky** nese jazyk prvního tisku cenové nabídky (Word i náhled) a měnu (cz = CZK, en/de/fr = EUR).
  Klient posílá jen jazyk; měnu odvodí server (`zamekJazykServer` v `zakazka_kontrola.mjs`, eura jen s kurzem
  zámku) a po přijetí ji drží (`uloZamekRazitkaDrz`). Starý zámek = CZK natrvalo.
- **Podklad zápisu** (`src/pd_nanecisto.js`): OCK hodnota dealu = celá eura nahoru z ceny po slevě (= CENA_BEZ_DPH
  na papíře), PROJ = souhrn nabídky v EUR a Platby 1–8 z eurového plánu; kurz ze zámku. Prodej OCK eurové nabídky
  bere cenu díla ze SoD jen z tisku SoD v EUR, jinak cenu nabídky v EUR; náhled pak ukáže řádek „SoD v Kč“
  (J. V. 30. 11.).
- **Změna měny dealu** (`netlify/lib/pd_mena.mjs`): deal s jinou měnou a nenulovou hodnotou → v náhledu kolize
  a zaškrtávátko „Potvrzuji změnu měny dealu“, platí oběma směry (J. V. 30. 11.); bez potvrzení 409
  `menaNepotvrzena` a do Pipedrive nic (ani poznámka). Deal bez hodnoty změní měnu bez ptaní.
- Česká cesta beze změny (podklad na znak). Po nasazení obnovit stránku (Ctrl+F5), jinak tisk jazyk do zámku
  nezapíše a zápis půjde v Kč; jazyk prvního tisku platí pro celou variantu.
- Testy `src/test_pde_830_eur.js` 47/0, `netlify/test_pde_830_eur.mjs` 44/0 (pojistky v commitech); mutace [PDE]
  jádro 12/12, server 13/13; kolo VŠE ZELENÉ, SHODA 395/395. Revize Fable SLOUČIT (N1 test, N2 řádek opraveny).

## v30.11.4 — SJ — jméno souboru šablony se neplete s číslem verze (#834), větev claude/sj-sablony-jmeno

- **Nastavení → Smlouvy / Šablony** (J. V. 30. 11.): pod „✓ v7 / zveřejněno …" stálo šedě jméno souboru
  („Sablona_NABIDKA_PROJ_v9") a četlo se jako číslo verze. Jméno souboru má teď popisek **„soubor: …"** menším
  písmem — v tabulce (čeština i jazyky), v detailu platné verze, v historii a v hlavičce průvodce; hlavní údaj
  zůstává číslo verze a datum zveřejnění.
- **Průvodce nahrání** (nová česká verze, vlastní jazykový soubor, nahrání přímo k jazyku): soubor se stejným
  jménem jako platná verze nebo kterákoli verze v historii téhož typu a jazyka dostane upozornění „Soubor má
  stejné jméno jako platná verze (vN). Doporučujeme soubor přejmenovat s vyšším číslem, např. …_v10." Nahrání
  neblokuje. Logika `sablonaJmeno*` v `src/sablony_online.js`.
- Testy: `src/test_sj_sablony_jmeno.js` (27 OK; před opravou pád), `overit_sj_sablony_jmeno.mjs` (18 ✓; před
  opravou 1 ✓ / 17 ✕); mutace [SJ] 6/6. Kolo --bez-mutaci VŠE ZELENÉ (573/0), S3 SHODA 395/395 proti test.
  Dokumenty a ceny beze změny.

## v30.11.3 — PD3 + NAV-A — Pipedrive po kole 70 a ruční navázání zakázky na deal, větve claude/pd3-pipedrive a claude/nav-a

- **PD3 (#825, #826, #828, #832, #833)**: po zápisu prodeje kalkulátor deal znovu načte a upozorní, když Pipedrive
  vrátí fázi (#826; záznam nese deal, po změně vazby 409 `jinyDeal`). Dialogy prodeje a odemknutí ukazují číslo
  varianty a u PROJ číslo PROJ (#825). Náhled PROJ „naši STUDII“ (#828). CN dealu „….N“ = varianta N jen když ji
  zakázka má — webhook, prodej i odeslání; neexistující varianta = jasná věta (#832, K70-B3). Deal ukazuje vždy
  řídící variantu; odeslání ne-řídící se zeptá „Nastavit variantu N jako řídící a zapsat do dealu?“, jinak jen
  poznámka (#833, K70-B4); řídící změněná mezi náhledem a zápisem → 409.
- **NAV-A (#835 krok A)**: tlačítko „Navázat na deal…“ v hlavičce zakázky (OCK i PROJ) jen pro administrátora
  a vedoucího obchodu (vyhraný deal jen administrátor; mez B284, J. V. 30. 11.). Server `/api/pd/vazba`
  (`navazat-nahled`, `navazat`): obsazený deal odmítne (jen výslovné „Přesto navázat“ u odmítnutého), CN řídící
  varianty k přepisu se zaškrtnutím, jeden PATCH před zápisem vazby, vazba rovnou potvrzená, zakázka se před
  zápisem čte znovu (cizí uložení se neztratí), stropy, bez `PIPEDRIVE_ZAPIS` 503. Vedoucí obchodu smí i
  „V pořádku“ u vazby (#723).
- Testy: PD3 kolo VŠE ZELENÉ, mutace [PD3] server 32/32, jádro 13/13; NAV-A `test_nav_a_navazani` 83/0,
  `test_nav_a_ui` 24/0, mutace [NAVA] 8/8 + 25/25; S3 SHODA 395/395. Revize Fable: PD3 SLOUČIT, NAV-A SLOUČIT.

## v30.11.2 — Rychlá K70-N3 — kopie zálohy na Disk se nezasekne, výsledek vždy v okně, větev claude/rychla-K70-N3

- **#836 (K70-N3)** `src/ui/online_ui.js`: tlačítko „Zkopírovat zálohu na Disk teď“ v liště ukáže výsledek (úspěch
  i chybu) v okně i mimo kartu Databáze; důvod selhání je v bublině tlačítka. Každý krok kopie má časový limit
  (složka 15 s, sonda Disku 30 s, právo 3 min, výběr 5 min, stažení a zápis 15 min) → „Kopie se nedokončila — …“
  a tlačítka záloh se uvolní (`ONLINE_STAV.pracuje` ve finally). `onlineUloz` nastaví `pracuje` až těsně před
  odesláním a synchronní výjimku převede na odmítnutý slib — ukládání zakázek beze změny pořadí (revize Fable).
- Test `src/test_k70n3_kopie_lista.js` 33/0 (pojistky 6/27 a 12/17 FAIL před opravou), `test_z2_disk_retence` 59/0,
  harness `overit_k70n3_kopie_lista.mjs`, mutace [K70N3] 14/14. Kolo VŠE ZELENÉ, SHODA 395/395. Fable SLOUČIT;
  N1 (druhý klik během opuštěného zápisu) jako doplněk.

## v30.11.1 — MT4 — testy krycího listu RP a robustní harness připomínek (jen testy), větev claude/mt4-mutace

- **Mutace T2b a N1 D2** (Actions #219, `src/kryci.js`) přežily, protože K70-I3 v testech G/H odesílá přes
  `kryciZmrazPodminky` a krycí list pak četl řádek „Ruční položky v ceně“ ze snímku — výpočet ze zámku (`kryciCtx`,
  ks = s.ks) se přestal ověřovat. `src/test_rp_rucni_polozky.js` G/H nově ověřují snímek ze zámku, `kryciCtx` přímo
  a krycí list se snímkem bez řádku (odeslaná před RP). Kód je správně (ruční ověření: podvržená cena / ks po odeslání
  → krycí list ze zámku). Pojistka: s T2b 2 FAIL, s N1 D2 2 FAIL, bez mutace 71 OK; cíleně obě chycené, [K70I3] 4/4.
- **`overit_pp_pripominky.mjs`** (flaky v #219): odhlášení čeká na stav místo pevné pauzy; každá navigace nebo pád
  stránky = FAIL s výpisem kroku. 5× po sobě 43 OK. Svěřené MT4-1, #831.
- Kód aplikace beze změny; kolo VŠE ZELENÉ, SHODA 395/395.

## v27.11.3 — MT3 — tři nechycené mutace z Actions #218 (jen testy), větev claude/mt3-mutace

- **VZ E5b P2** (`netlify/test_vz_organizace.mjs`): test porovnával jen razítko (ISO čas s ms) — v rychlém CI padly
  oba stisky do téže ms a přepis byl neviditelný. Test počká na změnu ms a porovná celou uloženou zakázku.
- **#114** (`netlify/test_pd_prevod.mjs`): „0,05 %“, „0,05 % za den“, „0,05% bez DPH“ → nelze s důvodem „procento“.
- **B142** (`src/test_sablona_obsah.js`): hlídá zprávu o nevěrohodném konci ZIPu + případ podvrženého konce v komentáři.
- Kód aplikace beze změny; cíleně všechny tři mutace chycené 1 z 1; kolo VŠE ZELENÉ, SHODA 395/395. Svěřené MT3-1, #829.

## v27.11.2 — Rychlá K70-I3 — dotisk staré odeslané nabídky s ruční položkou beze změny, větev claude/rychla-K70-I3

- **K70-I3 (#824, kolo 70A, vada dokumentu):** dotisk nabídky odeslané před opravou s ruční (vlastní) položkou
  přidával řádek položky do technické specifikace a rozpis ceny v „I. CENOVÁ NABÍDKA“ (dávka RP, v main dosud nebyla).
  Rozhodnutí J. V. 27. 11.: stará odeslaná nabídka se dotiskne beze změny. Při odeslání se do snímku podmínek zapíše
  značka `rpTisk` (`src/podminky.js`); zámek bez ní tiskne bez řádků a rozpisu RP (`nabidkaRpTisk`, `src/nabidka.js`)
  — Word, online tisk, víc šachet, SoD, CZ/EN/DE/FR stejně jako main. Částky, zámek a Pipedrive beze změny.
- Krycí list: řádek „Ruční položky v ceně“ u starého zámku zůstává (interní doklad, rozhodnutí RP N1 z 24. 11.) —
  očekávaný rozdíl proti main.
- Jen test: nabídky odeslané na testu mezi 24. 11. a opravou s ruční položkou ztratí v dotisku rozpis.
- Test `src/test_k70i3_rp_dotisk.js` 51 OK (pojistka: před opravou 28 FAIL), mutace [K70I3] 5/5; revize Fable SLOUČIT.
  Očekávané rozdíly `podklady/porovnani/ocekavane_k70i3_2026-11-27.txt`.

## v27.11.1 — Rychlá K70-N1 — planý dialog „Dotisk se změněným slovníkem“, větev claude/rychla-K70-N1

Nad integrací `7c2d42e` (kód = test v26.11.3). Rychlá cesta; tisk, ceny, zámky ani slovník se nemění.
- **K70-N1 (kolo 70A, #823 dočasně, značka RN70):** cizojazyčný dotisk nabídky odeslané před TX (i z main v24.11.7)
  ukazoval dialog změněného slovníku, protože otisk razítka je z celého slovníku a nová sestavení do `PREKLAD` jen
  přidala hesla. Rozdíl main 4e69c27 → test 694ddee = 5 hesel: bm, kpl, m² (RP #736), ENGINEERING (ER #757),
  „… STUDII PROVEDITELNOSTI …“ (K66-I1). Nově `slovnikRazitkoShoda` (`slovnik.js`): při téže zveřejněné verzi se
  zkusí otisk dnešního slovníku bez přidaných hesel ze seznamu `SLOVNIK_PRIDANA_HESLA`: dvojče se stejným překladem
  (K66-I1); bm, kpl, m² a ENGINEERING jen tehdy, když se jim nerovná žádný text dat varianty (každá textová hodnota
  i její řádek, normalizované jako klíč slovníku, mimo větve ceníku — ruční položky, vlastní řádky specifikace, krycí
  list, další šachty) a u ENGINEERING nejde o novou kalkulaci. Bez dat nebo nad stropem velikosti (hloubka 12,
  20 000 uzlů) se heslo neodebere (revize Fable K70 S1, S2). Jiný otisk nebo jiná zveřejněná verze dál varuje. Text dialogu při téže verzi: „změnil se slovník zabudovaný v aplikaci (nová verze
  aplikace); zveřejněná verze N je stejná“.
- Test `src/test_k70n1_slovnik_dialog.js` s fixturou zámků pořízených kódem main (`src/test_k70n1_zamek_main.json`,
  s ruční položkou i bez; dotisk EN/DE/FR současným kódem přidaná hesla nečte) a `src/test_k70n1_rozdil_main.js`
  (rozdíl PREKLAD proti main 4e69c27 přes git = `SLOVNIK_PRIDANA_HESLA`; bez gitu přeskočeno, kód 3).
  Mutace `[K70N1]` (15).
- **Které kalkulace se změní:** žádné — mění se jen to, zda se před dotiskem EN/DE/FR odeslané nabídky ukáže dialog.

## v26.11.3 — UK — úklid nízkých návrhů revize G1 (#807), větev claude/uk-uklid

Nad integrací `2a61e6cd`. Cena ani text dokumentu beze změny (porovnání proti integraci = SHODA).

- **#820 F3 — náhrada vlastností Wordu bezpečná:** `docxPrvkyNahrad` přeskočí atribut v uvozovkách (i s „>“)
  a obsah CDATA / komentáře; po náhradě `xmlStrukturaVada` — při vadě (např. vnořený prvek téhož jména) zůstane
  původní část vlastností.
- **#820 F4 — další stopy ve vlastnostech:** `Manager` v `docProps/app.xml` prázdný; u šablony s komentáři nebo
  sledovanými změnami `w:author` a `w:initials` (`word/*.xml`) a `w15:author`, `w15:userId` (`word/people.xml`)
  = „ENGINEERS CZ s.r.o.“ — jen uvnitř značek, text dokumentu se nemění.
- **#821 F5 — varování `rucniPolozkaPomer` u víc šachet s názvem šachty** („Výtah B: …“, pravidlo mezi
  `KONTROLY_PO_SACHTE`); jedna šachta beze změny, znění věty (#809, TX) nedotčeno.
- **#822 F7 — pojistka dočasné značky verze:** `python3 nastroje/novinky.py --docasne origin/main origin/test`
  v kroku `staticke` (`kontrola_podkladu.sh`) upozorní na hotovou položku roadmapy se značkou dávky místo čísla
  verze; pojistka v `kontrola_podkladu.sh --pojistka`. Svěřené UK-T1.
- Test `src/test_uk_uklid.js` 18/0 (pojistka: nad `2a61e6cd` padá 17 testů a výjimka), `test_g1_uklid.js` (Manager
  se nově vyprazdňuje); mutace jádra `[UK]` 9/9, `[G1]` 26/26, `#756` 5/5.
- Kolo `--bez-mutaci --proti origin/claude/integrace-16-10`: sady 464/0 (i +400 dní), statické 11/12 (jen
  verze.txt × datum — verzi přidělí koordinace), porovnání 395/395 SHODA.

## v26.11.2 — TX — texty a drobné vady tisku, větev claude/tx-texty

Nad integrací `2e5f90cc` (v25.11.6 + podklady), sloučeno s `ad0be0ca` (kolo 66). Rozhodnutí J. V. 26. 11. 2026
(ROZHODNUTI_LOG). Odeslané nabídky se při dotisku nemění: nový snímek podmínek nese značku `txTisk` (vedle `pd2Tisk`);
odeslaná po PD2 a před TX se dotiskne zněním PD2.

**Mění text dokumentu:**
- **#804** krycí list OCK i PROJ: „Dne“, datum podpisu a termíny ve tvaru „25.11.2026“ (jako nabídka a SoD).
  Převod do Pipedrive tvar čte (`netlify/test_pd_prevod.mjs` +3).
- **#771 V4** věta konečné faktury: „… bude vystaven 3. konečný daňový doklad na zbývajících 10 % ceny díla bez DPH,
  k níž bude připočtena DPH v zákonné výši.“ (pořadí a procento dál automaticky; vlastní znění Firmy beze změny);
  překlady EN/DE/FR schválil J. V. 26. 11. 2026 (#818).
- **#771 V5** symbol `{{NAB_ZARUKA}}` („Záruka: 60 měsíců“); z kapitoly V. záruka zmizí jen u šablony se symbolem.
  **#771 V6** online tisk: poznámky k ceně jako nadpis + seznam a. b. c. Šablona CN v19 = datový úkol #817
  (`podklady/NAVOD_SABLONA_CN_TX.md`).
- **#815** šachta bez opláštění (jen předvyplněné znění, ruční přepis vyhrává): požární klasifikace „materiály DP1“,
  odvětrání „přirozené, šachta bez opláštění“, vnější lešení „je součástí dodávky pouze po dobu stavby šachty“
  (jen když jsou bez opláštění všechny šachty). Slovník: FR „Sans habillage“, DE „SCHACHTVERKLEIDUNG“,
  „Vypracoval:“ EN „Compiled by:“, DE „Zusammengestellt von:“, FR „Établi par :“. Znění schválil J. V. 26. 11. 2026 (#818).
- **#814** Word nabídky PROJ bez fotky: nadpis „POHLED NA OBJEKT“ v textovém poli rámečku fotky se vymaže.
- **#811** objednávka PROJ: nadpisy Poznámka / Platební kalendář / Termíny drží se svým textem (PDF i Word).
- **#816 (K66-I1)** slovník: heslo „… STUDII PROVEDITELNOSTI projednat …“ (starý tvar s překlepem jako alias).

**Aplikace:** **#808** dotisk nad zakázkou otevřenou jen ke čtení — záznam tisku a protokolu se uloží
(`zamekJenDotisk`, výjimka v `onlineUloz` jako u prodeje); dialog při přepnutí nabídne „Uložit záznam“ a nesvádí na
ATYP. **#812** po uložení bez čísla / názvu jedna hláška. **#809** varování #756 v jednotném / množném čísle.

**Slovník jen pro nové nabídky (J1, J. V. 26. 11.):** opravená hesla #815 v `PREKLAD_TX` (`trTx`) se použijí jen se
značkou `txTisk`; `PREKLAD` drží původní hesla, takže stará odeslaná nabídka se dotiskne s původním překladem a bez
upozornění na změnu slovníku. **#808 N1 (revize Fable):** výjimka jen pro typ tisku, který varianta už má.

**Testy a nástroje:** `src/test_tx_texty.js` (67 kontrol; na 2e5f90cc 17 OK / 39 FAIL); zlatá sada VS přegenerována
(mění se jen `ph-cz`, `ph-en`, `docx`, `sod`); `NAB_ZARUKA` mezi novými symboly #560; TX-T1 (dočasná verze
„TX“ v roadmapě). Mutace [TX] jádra 36, serveru 2. Roadmapa #816–#819.
## v26.11.1 — Rychlá #813 — dotisk staré nabídky víc šachet drží pořadí příplatků, větev claude/rychla-813

Nad integrací `ad0be0c` (test v25.11.6). Rychlá cesta pro vady dokumentu.
- **#813 (K65-N1, kolo 65):** MD N1 (#778, PD2) řadí příplatky víc šachet podle ceníku; řazení platilo i pro
  nabídky odeslané před PD2 — dotisk staré odeslané nabídky (CZ i EN) měl jiné pořadí řádků příplatků (madla před
  zábranami), částky beze změny. Nově se podle ceníku řadí jen neodeslaná nabídka a odeslaná se značkou `pd2Tisk`
  ve snímku podmínek (odeslaná po PD2, stejné pravidlo jako #800 a #771 V4); starší zámek tiskne v pořadí prvního
  zaškrtnutého výskytu, jak odešel. Totéž pořadí krycí list („Příplatky v nabídce“) a objednané / SoD
  (`vsPriplatkyPoradiCeniku` ve `vice_sachet.js`). Ceny se nemění.
- Test `src/test_813_poradi_priplatku.js` (pojistka: bez opravy 5× FAIL), mutace `[R813]` (6) v `mutace_jadro.mjs`.
- **Které kalkulace se změní:** jen dotisk nabídky / krycího listu odeslané nabídky víc šachet, odeslané před v25.11.6,
  u které je některý příplatek zaškrtnutý jen v další šachtě — vrací se pořadí, s jakým odešla (např. TEST 9961).

## v25.11.6 — PD2 — pole krycího listu do dealu Pipedrive, vady tisku CN, nálezy revizí PV a MD, větev claude/pd2-pole-kl

Nad integrací `5c42ca16`. Rozhodnutí J. V. 25. 11. 2026 (ROZHODNUTI_LOG: PD2 rozsah, Informováno, starý plán PROJ,
#777, posudek CN-432; doplňky přes koordinaci: Informováno = datum zápisu, V3 vypuštěn, Platby bez milníku vymazat,
#800). Návrh postupu zrevidoval poradce Fable (UPRAVIT, body U1–U9 zapracovány). Do živého Pipedrive nic — jen
simulátor.

**A — Pipedrive (odeslání #116 a prodej #597, tabulka „dnes / nově“):**
- **K53-N3 Nabídku vypracoval:** server skládal krycí list bez přihlášeného uživatele → jméno z Firmy bez e-mailu
  („mezi uživateli Pipedrive není“). Pro Pipedrive platí ruční hodnota KL > snímek zpracovatele ze zámku
  (jméno, telefon, e-mail) > předvyplnění; uživatel podle e-mailu, jen aktivní (`active_flag`).
- **Jen do prázdných polí dealu** (`jenPrazdne` v mapě): kontakty smluvní / obchodní / technický (osoba podle
  e-mailu z KL), Podepisující firma (organizace podle přesného názvu), Druhý podepisující a Zmocnitel (osoba podle
  jména jen v organizaci dealu), Informováno BO / Tech (datum zápisu, Praha). Vyplněné = „ponechá se“; rozhoduje
  server z dealu čteného při zápisu, ID a datum jsou v PATCH i v otisku (souběh → 409). Dohledání
  `netlify/lib/pd_dohledani.mjs`: jen GET, přesná shoda ověřená na serveru, nic se nezakládá, nejvýš 6 hledání
  souběžně pod společnou lhůtou (nedoběhlé = „nelze ověřit“), důvody bez hledané hodnoty. Podpisy, Zmocnitel,
  Informováno a Platby jen při prodeji.
- **Odchylky i u PROJ:** nové pole KL PROJ „Jiné odchylky oproti smluvnímu standardu“ (mění krycí list PROJ).
- **Plán plateb PROJ:** zrušeno nastavení Firma „Způsob fakturace — projekce“ (uložená hodnota se nečte, symbol
  s výchozí větou); Způsob fakturace u PROJ do Pipedrive nejde. **Platba 1–8** z dopočtu plánu (snímek zamčené
  varianty, tytéž částky jako Platební kalendář) podle milníku; ostatní jen v textu kalendáře (řádek „Mimo pole
  Platba 1–8“); pole Platba bez milníku v plánu se při prodeji vymaže (J. V. 25. 11.).
- **#777:** částka „5.000 Kč“ a záporná se nezapíše, řádek „nelze“ s důvodem. **#779:** značka poznámky odeslání PROJ
  nese číslo PROJ; stará značka se dál pozná (úprava, ne nová poznámka).
- **Revize PV N1–N6 (#752):** vypnutý uživatel PD autorem nebude; mapa polí v časovém rozpočtu; deal z ověření
  odkazem se nečte podruhé; vypnutý zápis a neověřená vazba jen odpověď (zakázka beze změny); řádek logu
  `pd_prodej` bez osobních údajů; komentář `icoShoda`. Navíc: protokol prodeje uřízl větu o převzetí dealu
  (600 znaků) — převzetí teď před výčtem polí.
- **Revize MD N1, N2, N4, N5 (#778):** pořadí příplatků víc šachet podle ceníku; hláška 409 radí Ctrl+F5;
  dodatekCesky u staré odeslané nabídky víc šachet bere výběr tisku; porovnávací sada k58:* a proj:zamek-cislo-ock.

**B — vady tisku CN #771 (posudek CN-432) a #800 — mění TEXT nabídky:**
- V1 bez fotky se netiskne nadpis „Pohled na objekt z ulice:“; V2 bez telefonu se netiskne „Tel:“ (Word maže jen
  odstavec, jehož celý text je popisek; online tisk totéž; OCK i PROJ; smlouva a objednávka beze změny).
- V4 konečná faktura „3. konečný daňový doklad ve výši 10 % (bez DPH)…“ (výchozí věta Firmy a známé procento;
  EN/DE/FR — návrh překladu ve slovníku).
- #800 (K61-N1) šachta bez opláštění: z bloku Opláštění šachty jen „TYP OPLÁŠTĚNÍ: bez opláštění“ (všechny jazyky).
- Dotisk nabídky odeslané před PD2 beze změny (značka `pd2Tisk` ve snímku podmínek). V3 vypuštěn (J. V.).
  V5 a V6 (záruka jako bod, poznámky k ceně jako seznam) — čeká na koordinaci (pevný text šablony).

Testy s pojistkou: `netlify/test_pd2_pole.mjs`, `src/test_pd2_platby.js`, `src/test_pd2_tisk_cn.js`,
`src/test_pd2_md_nalezy.js`; upravené na vědomé změny: test_pd_prevod, test_pd_nanecisto, test_pd_mapa_prehled,
test_pv_597_zapis, test_standardy, test_platby_ock, test_podminky_texty, test_767, test_np_nahled_word; zlatá
sada VS přegenerována (V4), tabulka zmrazení KL doplněna o Odchylky PROJ (editovatelné jako OCK), harness K39
(karta PROJ bez Smluvních standardů). Mutace [PD2]: server 26/26, jádro 19/19 chycených; kotvy starších mutací
(PO, PV, RJ, #512, #536, MD #767) přepsány na nový kód. Kolo `--bez-mutaci --proti origin/claude/integrace-16-10`
VŠE ZELENÉ (561/0, hodiny 459/0, statické 12/12); porovnání 395: jen očekávané rozdíly
(`podklady/porovnani/ocekavane_pd2_2026-11-25.txt`), ceny a výsledky výpočtu beze změny. Nový záznam roadmapy #783.
## v25.11.5 — PP — připomínky (zvětšení a značky na snímku), krycí list PROJ, větev claude/pp-pripominky-kl

Nad integrací `ebca8ebd` (v25.11.3). Rozhodnutí J. V. 25. 11. 2026 (ROZHODNUTI_LOG). Číslo verze se nezvyšuje.

- **#781 Připomínky: obchodník vyznačí problém přímo na snímku.** V panelu Připomínka je v kroku „3 · Kde to je?“
  hlavní tlačítko „✏️ Zakroužkovat problém na snímku“ (i klik na miniaturu) → editor přes celé okno: Rámeček /
  Kroužek tažením myši, víc značek (nejvýš 20), Zpět (Ctrl+Z), Smazat vše, Hotovo, Zrušit (Esc). Miniatura
  i tlačítko ukazují počet („2 vyznačená místa“); „📷 Pořídit nový snímek“ začne znovu. 📍 výběr prvku zůstává
  jako doplněk („nebo Kliknout na prvek“). S vyznačením se odešle právě snímek, na který obchodník kreslil.
  Značky jsou vektor v promilích snímku a ukládají se se snímkem (jen správce, ne do zálohy ani ke koordinaci);
  server ověří tvar a velikost (B257 doplněk PP). Správce je vidí v detailu i ve zvětšení.
- **#780 Připomínky: snímek jde zvětšit.** V detailu (Nastavení → Připomínky) klik nebo Enter na snímek otevře
  zvětšení přes celé okno: kolečko myši přibližuje kolem kurzoru, tlačítka +/−, Přizpůsobit, 1:1 (10–800 %),
  posun tažením, Esc / ✕ zavře. Bez externích knihoven.
- **#791 Objednávka PROJ (PDF i Word): datum a podpis objednatele na konci** — za Poznámkou, Platebním
  kalendářem, Termíny a „Vystavil“. **Podpis nikdy sám na straně** (revize Fable S1): poslední blok textu,
  „Vystavil“ a odstup drží s podpisem (Word `w:keepNext`, tisk `break-after: avoid`) — při přetečení jde na
  novou stranu celý poslední blok s podpisem; počet stran se neslibuje (plný rozsah). Mění rozložení dokumentu
  (porovnání sestavení: data objednávky `obj-proj` beze změny — viz `podklady/porovnani/ocekavane_pp_2026-11-25.txt`).
- **#792 Krycí list PROJ: karta „Objednávka, smlouva o dílo a plná moc (PROJ)“** (popis objednávky už neříká
  „jednostránková“ — revize N3). Samostatná karta
  „Objednávka / Smlouva (PROJ)“ zrušena; tlačítka v pořadí Náhled a tisk objednávky (PDF), Vytvořit objednávku
  (Word), Vytvořit plnou moc (Word), Vytvořit smlouvu o dílo PROJ (Word); Jazyk tisku zůstává u smlouvy.
- **#793 „Co by se zapsalo do Pipedrive“ jen pro administrátora** — karta v krycím listu OCK i PROJ i sbalovací
  náhled u Prodeje (rozhodnutí dávky: Prodej také jen admin). Zápis prodeje a odeslání nabídky beze změny.
- **Kolo 61 (doplněk koordinace 25. 11.):** **#801** Uložit zakázku bez čísla / názvu zůstane na stránce s hlavičkou
  (Kalkulace OCK / PROJ) a ukáže hlášku „Vyplňte v hlavičce…“ (dřív přepnulo na Přehled a hláška byla skrytá).
  **#802** kontrola před tiskem hlásí nevyplněná místa jen té smlouvy, kterou zakázka tiskne (jen PROJ → bez SoD
  realizace, s číslem OCK / jen OCK → bez SoD PROJ). **#803** „1 položka / 2–4 položky / 5 položek“ v kartě Cenová
  nabídka. **#804** krycí list OCK i PROJ (tisk, Word, náhled prodeje) píše pole typu datum („Dne“, „Datum podpisu
  smlouvy“) česky „25. 11. 2026“ — **mění text krycího listu** (porovnání: 390 / 390 očekávaných, jen kryci-*);
  uložená hodnota a symboly SoD beze změny. Test `src/test_pp_k61.js`.
- Testy: `src/test_pp_pripominky.js` (59), `netlify/test_pp_znacky.mjs` (29), `overit_pp_pripominky.mjs` (42), `src/test_pp_k61.js` (16),
  doplněné `src/test_objednavka_proj.js`, `overit_objednavka_proj.mjs`, `overit_pd_nanecisto.mjs`,
  `overit_zobrazeni.mjs`, `overit_controlling.mjs`, `src/test_vs_kontroly.js`; mutace [PP] jádra 24/24 (+ kolo 61) a serveru 6/6.

## v25.11.4 — G1 — úklid nízkých nálezů vlny G, větev claude/g1-uklid

Nad integrací `9776c346`. **Cenu kalkulací ani text dokumentů nemění**; jediná změna ve vygenerovaném Wordu jsou vlastnosti souboru (#754).

- **#753 (revize SA R6, R9, R10) — kontrola šablon Word:**
  R6 `zipPrecti` odmítne archiv, jehož adresář nekončí tam, kam ukazuje koncový záznam (položka skrytá počtem),
  nesouhlasí počet „na disku“ a „celkem“, lokální hlavička nemá podpis nebo nese jiné jméno než adresář.
  R9 `sablonaJeXmlBajty` přeskakuje BOM kdekoli v úvodu — část `.bin` v UTF-32 BE s BOM nebo s dvojím BOM se rozebere
  (a UTF-32 odmítne). R10 výjimka dekodéru UTF-16 BE už kontrolu nevypne: část se odmítne jako „část nejde přečíst“.
- **#754 — vlastnosti dokumentu:** generátor (`docxVyplnSablonu`) přepíše `dc:creator` a `cp:lastModifiedBy`
  v `docProps/core.xml` na „ENGINEERS CZ s.r.o.“ (rozhodnutí J. V. 25. 11. 2026); jméno zaměstnance ze šablony se
  k zákazníkovi nedostane. Prvek, který šablona nemá, se nepřidává; ostatní vlastnosti beze změny.
- **#756 — kontrola „Ruční položka u ručně přepsaného řádku Hrubé OCK“** (`rucniPolozkaPomer`, varování, Kalkulace OCK):
  ruční položka Spojovacího materiálu / Lakování (jen z importu) bere cenu z poměru řádku Hrubé OCK; je-li ten řádek
  ručně přepsaný, kontrola na to upozorní. Cena ani tisk beze změny. Pravidel je 56.
- Revize poradcem Fable (verdikt SLOUČIT): F1 adresář musí končit těsně před koncovým záznamem (mezi nimi smí být jen
  záznamy ZIP64) — jinak cizí adresář vidí Python i unzip, kontrola ne; F2 jméno lokální hlavičky se porovnává po bajtech
  (dva neplatné bajty UTF-8 se dekódovaly na totéž U+FFFD); F6 testy DEFLATE, data descriptor, komentář, bajty za koncem,
  ZIP64, UTF-32 LE s BOM a přepis ceny řádku. F3, F4, F5, F7 návrhy pro koordinaci (zpráva).
- Revize koordinace (`origin/claude/revize-g1`, REVIZE_G1.md): S1 #754 přepisuje KAŽDOU část vlastností dokumentu
  (typ core-properties v `[Content_Types].xml`, vztah core-properties v `_rels/.rels`, vždy `docProps/core.xml`) — CN v18
  má i `docProps/core0.xml` se jmény osob; S2 `nastroje/novinky.py` (a tím `release_odkaz.py --od`) na hotovou položku
  s dočasnou značkou dávky skončí chybou „přepsat značku dávky na číslo verze“.
- **#794 (J. V. 25. 11., revize G1 N1):** ve všech částech vlastností generovaného Wordu Company (`docProps/app.xml`
  a vlastní vlastnost „Company“ v `docProps/custom.xml`) = „ENGINEERS CZ s.r.o.“, `dc:title` prázdný. Text dokumentu beze změny.
- Testy: `src/test_g1_uklid.js` 45/0 (pojistky: nad 9776c346 15 FAIL, bez F1/F2 2 FAIL, bez S1 3 FAIL, bez #794 6 FAIL); `test_evidence.js` 71/0
  (bez S2 2 FAIL); mutace `[G1]` 26/26, `[SA]` 23/23.
  Porovnání sestavení čte jen `word/document.xml` — vlastnosti souboru nevidí (`podklady/porovnani/ocekavane_g1_2026-11-25.txt`).

## v25.11.3 — MD: malá dávka #766, #767, #768, „Dne“ podle Prahy, barvy záloh, větev claude/md-mala-davka

Revize Fable 25. 11.: SLOUČIT (`claude/revize-md` 35ef173, podklady/revize/REVIZE_MD.md); střední S1 → #776, S2 → #777, nízké → #778. Kolo VŠE ZELENÉ nad 4bea53c, porovnání 390: 388 SHODA + 2 očekávané.

Nad integrací `cad7d93` (v25.11.1). Rozhodnutí J. V. 25. 11. 2026 (ROZHODNUTI_LOG). Poradce Fable navrhl postup
#766 a #767; revize před sloučením přes koordinaci.

- **#767 Víc šachet: příplatky v nabídce = sjednocení šachet (mění TEXT nabídky).** Nabídka bere výběr příplatků
  stejně jako krycí list, Pipedrive a objednané / SoD (jedna funkce `vsPriplatkyVyber`): příplatek zaškrtnutý jen
  v šachtě 2 se vytiskne a částka řádku = Σ ks × šachta jen přes šachty, které ho zaškrtly (do teď výběr šachty 1
  a částka všech šachet). Engineering jednou za variantu (#757). Kontrola „dodatekCesky“ bere týž výběr.
  Odeslané (zamčené) nabídky beze změny: nový zámek víc šachet nese ve snímku `priplatkyVyber: 1`, starší zámek
  se dotiskne postaru. Jedna šachta beze změny. Test `src/test_767_priplatky_vic_sachet.js`.
- **#766 Ruční značky ATYP po šachtách (mění cenu jen v okrajovém případě).** Šachta 2+ nové kalkulace (ER,
  kalkVerze 2) má vlastní ruční značky (`zadani.zadaniRucni`, z kopie zdroje při přidání / kopii šachty): ruční
  rezerva v šachtě 1 už nebrání automatu ATYP v šachtě 2. Šachta 1, staré kalkulace a dřív založené šachty beze
  změny. Test `src/test_766_rucni_po_sachtach.js`.
- **#768 Mapa polí Pipedrive:** „Příplatky v nabídce“ jen Velký text (jako platební kalendář); krátké pole hlásí
  přehled jako „typ nesedí“ a nezapisuje se.
- **Krycí list: pole „Dne“ podle pražského dne** (J. V. 25. 11.): `kryciDnesIso` = den v Europe/Prague (jako datum
  nabídky DT #745), ne den prohlížeče. Test `src/test_md4_kryci_den.js` (falešné hodiny).
- **Nastavení → Databáze: barvy řádků záloh** (J. V. 25. 11., jen UI): „Poslední záloha databáze“, „Poslední noční
  záloha“, „Poslední kopie záloh na Disku Google“ — zelená ≤ 36 h a bez chyby, oranžová starší / s chybou nejvýš
  5 dní, červená chybí nebo starší než 5 dní; štítek slovy („V pořádku (před 3 h)“, „Starší (před 3 dny) —
  zkontrolujte“). Meze `ULO_ZALOHA_OK_HODIN`, `ULO_ZALOHA_CERVENA_DNU`. Příručka správce doplněna.
  Test `src/test_md5_zalohy_barvy.js`.
- **#763 Pipedrive: pole dealu „Datum nabídky“** (J. V. pole založil 25. 11., typ datum): mapa polí ho páruje
  podle názvu (jen typ date, verze mapy 5 — uložená mapa se obnoví); odeslání nabídky (PO #116) do něj zapíše datum
  zámku (= datum nabídky) a řádek je v tabulce „Dnes v Pipedrive / Nově“. Prodej ani webhook ho nepíšou / nečtou.
- **Ceník OCK: Engineering mezi Příplatkovými položkami** (J. V. 25. 11., jen zobrazení v editoru; klíč, sazba
  a výpočet beze změny, #774).
- **K58-N1 (#772): zámek nabídky PROJ nese číslo z papíru PROJ** (kalkulace PROJ z webhooku: CN-437 místo předlohy
  OCK). Staré zámky PROJ se nemigrují — server je toleruje, Pipedrive (poznámka, název Wordu), lišta a razítko víc
  zákazníků ukážou číslo PROJ. Cenu ani tištěný dokument nemění.
- **K58-N2 (#773): částka do Pipedrive jen jako číslo** (s Kč / CZK / EUR / bez DPH / za den); jiný text („TEST K57 …“)
  už nezapíše 57 Kč, tabulka „dnes / nově“ řekne „není částka“.
- **K58-I2 (#775): nová kalkulace — šachta bez opláštění** nemá v sekci Opláštění plastové kotvy, cestovné ani
  čištění (jen příznak ER kalkVerze 2; stará kalkulace beze změny). Mění cenu jen nových kalkulací bez opláštění.
- Mutace `[MD]` (jádro, server #768, #763, K58-N1, K58-N2, K58-I2); staré mutace VS-E5, VS-E2, ER N1/#757, K18-N96 a #512 přesměrované
  na nové místo kódu.

## v25.11.2 — K56-D: doplnění porovnání sestavení (jen nástroje kola), větev claude/k56-porovnani

- Nástroje kola, ne aplikace: porovnání sestavení (sada 390 kalkulací) vidí krycí list OCK/PROJ, PROJ, Kompletní náhled podkladů po blocích, SoD EN/DE, Word EN/DE (#682), víc zákazníků (#673, #674) a kalkulaci z webhooku (#729, #733); kontrola neprázdnosti polí (K56-I1).
- Ověření: v19.11.11 × main v24.11.7 390 rozdílných = 390 očekávaných; test v24.11.7 × v25.11.1 223 rozdílných, 0 neočekávaných; test × test SHODA 390/390; kolo VŠE ZELENÉ; test nástroje 37/0. Svěřená K56-1 až K56-5.

## v25.11.1 — TZ-1: test „pole Dne“ v noci (jen test), větev claude/test-dne-praha

- `overit_zobrazeni.mjs`: test „pole Dne se předvyplňuje dnešním datem“ porovnává
  `kryciDnesIso()` s dnem prohlížeče a řádek „Dne“ neodeslané nabídky
  s pražským dnem (DT #745). V UTC kontejneru padal každou noc 0–1 h SEČ.
  Pojistka: s hodinami 24. 11. 23:30 UTC starý 158/1 FAIL, nový 159/0.
  Aplikace beze změny (svěřené rozhodnutí TZ-1).

## v24.11.10 — PO: odeslání nabídky do dealu v Pipedrive (#116 CRM-17), větev claude/po-odeslani-pipedrive

Nad integrací `7339a9e` (v24.11.6), sloučeno s `0d8a95f` (v24.11.9, ER). Rozhodnutí J. V. 24. 11. 2026. Poradce Fable navrhl postup; revize Fable před
sloučením přes koordinaci. **Cenu kalkulací ani text dokumentů nemění** (porovnání sestavení má dát SHODA).
Pipedrive jen simulátor — zkouška na dealu TEST až v testovacím sezení se souhlasem J. V.

- **Karta „Odeslání do Pipedrive“ pod lištou odeslané nabídky.** První tisk cenové nabídky (OCK i PROJ, Word i tisk)
  = odeslání: po uložení zámku na server karta sama ukáže tabulku „Dnes v Pipedrive / Nově“ a zapíše až po
  potvrzení „Potvrdit a zapsat do Pipedrive“. Tisk nic neblokuje — bez dealu, bez práva, offline nebo s vypnutým
  `PIPEDRIVE_ZAPIS` karta jen řekne proč. Dotisk sám nic nezapisuje (zápis a přiložení jen tlačítkem).
- **Co se zapíše:** pole krycího listu podle mapy polí (směr „zápis“, bez polí smlouvy o dílo; zákazník, adresa
  a kontakty jsou podle mapy z CRM), Číslo nabídky (CN), hodnota dealu = cena odesílané varianty bez DPH
  (kombinovaná = součet), fáze **jen dopředu** podle pořadí fází v pipeline (Zkontaktováno → Nabídka odeslána;
  Vyjednávání, Před podpisem, Vyhrané k podpisu SoD se nevracejí; vyhraný deal fázi nemění, ztracený nezapíše nic),
  poznámka „Nabídka odeslána: …“ (číslo a datum nabídky = datum zámku, odeslané varianty s cenami, šachty,
  Vypracoval, odkaz na kalkulaci; bez e-mailů a telefonů; jedna na zakázku a deal, opakování ji upraví) a vygenerovaný
  Word jako soubor k dealu (`CN_<číslo>_<datum>.docx`, nejvýš 4 MB). Stav dealu se nemění nikdy.
- **Ochrany jako zápis prodeje #597:** právo „Pipedrive: čtení a zápis do vlastních obchodních případů“ + autor / kdo
  odeslal / vedoucí / administrátor, platná vazba dealu, otisk náhledu (změna dealu mezi náhledem a zápisem → nic se
  nezapíše), cizí číslo nabídky v dealu zápis zastaví, strop pokusů, časové meze, chyby pevnou větou. Výsledek
  (údaje / poznámka / soubor) v kartě a protokolu zakázky, každý krok jde zopakovat; po nedoručené odpovědi na nahrání
  se soubor u dealu dohledá a nepřiloží podruhé.
- Nové: `POST /api/pd/odeslani` (`netlify/functions/pd_odeslani.mjs`, `netlify/lib/pd_odeslani.mjs`),
  `src/ui/odeslani_pd_ui.js`; simulátor umí soubory k dealu; `pdZavolej` umí multipart; proměnná
  `PIPEDRIVE_FAZE_ODESLANO` (volitelná: id nebo název cílové fáze). Datum nabídky do vlastního pole dealu až po založení
  pole v Pipedrive (#763) — zatím v poznámce.
- Testy: `netlify/test_po_116_odeslani.mjs` (simulátor), `src/test_po_116_ui.js`, `netlify/test_prava.mjs`; pojistka:
  nad 7339a9e sady selžou (endpoint ani karta neexistují). Mutace [PO] 27/27. Kolo `--bez-mutaci` VŠE ZELENÉ, S3 SHODA 367/367. Meze B279–B281 (pracovní čísla).
  Otázky J. V. #762–#765 (s doporučením; naprogramováno podle doporučení).
- **Opravy revize Fable (24. 11., `podklady/revize/REVIZE_PO.md`, SLOUČIT PO OPRAVÁCH):** krok „soubor“ respektuje
  zastavení (ztracený / smazaný deal, cizí CN — R1); stav zápisu po variantách a před nahráním vždy hledat shodný
  soubor u dealu (R2); prodaná zakázka / vyhraný deal = jen poznámka a Word (R3, J. V. #765); první tisk dalšímu
  zákazníkovi se do dealu řídícího nezapisuje (R4, J. V. #762); Word kontrolován jako ZIP bez maker, OLE a ActiveX
  a přijat až po zapsaných údajích (R5); Word v paměti přežije opětovné načtení zakázky (R6); hláška fáze jmenuje
  PIPEDRIVE_FAZE_ODESLANO (R7); deal bez stavu fázi neposouvá (R8); bez zapsaného „zahájeno“ se nenahrává (R9);
  testy přeživších mutací revize (R12). Testy: server 85/85, karta 23/23, mutace [PO] 44/44; kolo `--bez-mutaci`
  VŠE ZELENÉ, S3 SHODA 367/367.
- **Dorevize Fable (SLOUČIT, D1–D5):** Word přikládaný k dealu prochází TOUŽ kontrolou jako šablony
  (`sablonaObsahVadyZipu` — i vnější šablona, aFChunk, vnější OLE, UTF-16, %-kódované názvy; D1) a rozbalí se až po
  kontrole práv a stropu (D3); test nového zámku (D4); D2 zapsáno k B279, D5 do příručky. Nový test
  `src/test_po_116_docx.js` (Word vygenerovaný aplikací projde, 5 průniků z dorevize odmítnuto; pojistka: nad 6ddd54e
  5 FAIL).

## v24.11.9 — ER #757, #758, #761: nová kalkulace (engineering jako příplatek, rezerva příplatků v položkách, Režie bez přepínačů); automat ATYP, větev claude/er-engineering-rezerva

Nad integrací `c89e872` (v24.11.5), sloučeno s v24.11.6 (RP) a `230eb6a` (v24.11.8, ZK). **Mění cenu NOVÝCH kalkulací** (rozhodnutí J. V. 24. 11.); existující beze změny.
Nová kalkulace nese příznak zadání `kalkVerze: 2` (jen založení nové kalkulace a čerstvá z Pipedrive; klon a duplikát
kopírují zdroj, import ani stará data ho nedostanou).

- **#757 Engineering** je u nové kalkulace příplatková položka (C.engineeringKc × 1), ve výchozím stavu **mimo nabídku**
  (obchodník ho zaškrtne ve sloupci Nabídka; administrátor může výchozí stav změnit ve sloupci Výchozí), v Režii není.
  U víc šachet a kusů **jednou za variantu** — z první šachty, která ho má ve sloupci Nabídka (jinak z první,
  která ho má), stejně v kalkulaci, nabídce i objednaných příplatcích (SoD, krycí list po prodeji). Tiskne se jako ostatní příplatky
  (EN „TECHNICAL ENGINEERING“, DE „TECHNISCHES ENGINEERING“, FR „INGÉNIERIE TECHNIQUE“ — schváleno J. V.); krycí list, Pipedrive a controlling ho berou jako ostatní příplatky.
- **#758 Rezerva příplatků:** u nové kalkulace se přičte do ceny každého příplatku (před zaokrouhlením na tisíce), takže ji
  nese nabídka, krycí list, SoD i Pipedrive; controlling ji vede řádkem REZERVA PŘÍPLATKY bez dvojího započtení. Starší
  kalkulace dál jen v součtu „Příplatky celkem (pokud vše)“. **Schváleno J. V. 24. 11. (revize N2):** u nové kalkulace
  s rezervou se „Příplatky celkem“ liší od dřívějšího výpočtu o zaokrouhlení — dřív se rezerva přičetla k součtu
  a zaokrouhlil se celek, nově se zaokrouhluje každá položka i s rezervou; na zkušebních případech řádově tisíce Kč
  oběma směry (−6 000 až +4 000, průměr −407 Kč). **Automat ATYP** (všechny kalkulace) už nepřepíše ručně
  zadaná pole (rezervy, zámečník, hodiny); ruční klik na ATYP dosadí předlohu z ceníku jako dosud.
- **#761 Režie:** nová kalkulace nemá přepínače „Výstup ze zaměření pro zákazníka“ (řádek vždy 1 × C.vystupZamereniKc,
  specifikace „ano“) a „Statické posouzení opláštění“ (řádek jen u šachty s opláštěním). Starší kalkulace přepínače mají dál.
- Server hlídá tvar příznaku (i u šachet 2+) a **odmítne změnu příznaku uložené varianty nebo šachty** (revize N3,
  schváleno J. V. 24. 11.; výjimka obnova ze zálohy a první uložení čerstvé kalkulace z Pipedrive). Příručka výpočtu doplněna.
- Roadmapa: #766 ruční značky ATYP po šachtách (nízká), #767 víc šachet — výběr příplatků nabídka × krycí list (mimo ER).
- Testy: `src/test_er_nova_kalkulace.js` (113 OK; proti c89e872 padá), mutace jádra [ER] 33/33 chycené; porovnání sestavení
  proti integraci: fixtury 7/7 a fuzz 300/300 SHODA, 60 očekávaných rozdílů jen u případů z `novaZakazka()`
  (`podklady/porovnani/ocekavane_er_2026-11-24.txt`); zlaté sady #560/VS očištěny o příznak (svěřené rozhodnutí ER-1).
- Revize Fable `podklady/revize/REVIZE_ER.md`: SLOUČIT po opravách N1, N3, N5, N6 a dorevizi D1 (změna příznaku
  i u zamčené uložené varianty); meze v `BEZPECNOST_MEZE.md` (oddíl ER).

## v24.11.8 — ZK #755: zákazníci ze zakázek podle ARES (nástroj správce), větev claude/zk-zakaznici-ze-zakazek

Nad integrací `c89e872` (v24.11.5), sloučeno s integrací `7339a9e` (v24.11.6) a `d3d449b` (v24.11.7). **Cenu, ceník ani text dokumentů nemění** (porovnání sestavení: SHODA).
Podnět J. V. 24. 11.: v databázi zákazníků na ostrém webu jsou 2 karty — vznikaly jen ručně.

- **Zákazníci → „Naplnit ze zakázek (ARES)…“ (jen administrátor):** náhled projde uložené zakázky (řídící i další
  zákazníci), seskupí je podle IČO (normalizace, kontrolní číslice; bez IČO / s neplatným IČO jen počet) a pro IČO bez
  karty ověří ARES. Kartu navrhne jen když subjekt existuje, nezanikl a **název i sídlo z ARES sedí s hlavičkou
  nejnovější zakázky** (velikost písmen, mezery, „s.r.o. / spol. s r.o.“, PSČ s mezerou; část obce smí chybět;
  diakritika názvu se nezahazuje). Tabulka založit / už existuje / nesedí s ARES (důvod) / ARES nedostupný (zkusit znovu).
- **Karta** = ARES (název, sídlo, IČO, DIČ) + z nejnovější zakázky jen pole, která ARES nemá (kontaktní osoba,
  zástupci, banka, účet, zápis). Autor = správce, poznámka s datem ověření.
- **Zápis až po potvrzení**, ze serverového náhledu (platí 24 h; klient nic nedodává), u každé položky znovu ověří
  zakázku; nic existujícího nepřepíše, druhý běh nic nezaloží. Protokol kdo / kdy / počty bez osobních údajů.
- **Server** `/api/zakaznici-ze-zakazek` (`functions/zakaznici_ze_zakazek.mjs`, logika `lib/zakaznici_ze_zakazek.mjs`):
  roli ověřuje účet (ne-admin 403), ARES přes `aresNacti` (jen platné IČO bez karty; nejvýš 10 dotazů za volání
  s pauzou 400 ms, strop 600 na náhled a 1 500 za den; výpadek = „zkusit znovu“, nic se nezapíše). Náhled nenese
  kontakty, odpověď nenese jména souborů zakázek. Náhled, denní počítadlo a protokol jsou ve vlastním úložišti
  `zakaznici_hromadne` — **výjimka ze zálohy** (provozní stopa, J. V. 24. 11.: ponechat); karty jsou v zálohovaném `zakaznici`.
- **Revize Fable (`podklady/revize/REVIZE_ZK.md`, SLOUČIT PO OPRAVÁCH):** sloučena integrace `7339a9e` (R0); zápis
  karet po kouscích s časovým rozpočtem, protokol od prvního volání s průběžnými počty i po přerušení, tlačítko
  „Dokončit zápis“ (R1); náhled a zápis karty nečtou — existence z klíčů úložiště, `GET /api/zakaznici` čte karty
  souběžně (`ctiVsechny`) (R2); strop 600 platí na kolo, „Zkusit znovu“ pokračuje, IČO, které nesedělo, se znovu
  neptá, dokud se nezmění jeho zakázka (paměť `zk-nesedi`, 30 dní) (R3); testy R4; propadlý náhled se nevydá
  a smaže (R5); R6 zapsáno do `BEZPECNOST_MEZE.md`. R7 (banka a účet do karty) a R9 (mimo zálohu): J. V. 24. 11. ponechat.
- **Dorevize (SLOUČIT):** D1 přijato jako mez, D2 věta do příručky správce, D3 změna meze zapsána, D4 testy na 5 přeživších
  mutací (mutace [ZK] 42).
- Testy s pojistkou: `netlify/test_zk_zakaznici_ze_zakazek.mjs` (před ZK import selže; 74 OK, po revizi 95 OK, po dorevizi 102 OK), harness
  `overit_zk_zakaznici.mjs` (15 OK; před opravou panelu po přepnutí účtu 1 FAIL), matice práv `test_prava.mjs`,
  úplnost zálohy `test_zalohy.mjs` N4; mutace [ZK] 37/37 (po revizi); kolo `--bez-mutaci --proti origin/claude/integrace-16-10` (7339a9e) VŠE ZELENÉ (544 sad, 12/12 statických), porovnání sestavení SHODA 367/367.

## v24.11.7 — PT-ZAB #759: překlad hodnoty ZÁBRADLÍ NA PODESTÁCH + hlídač pevných textů, větev claude/rychla-PT-ZAB

Rychlá cesta (vada dokumentu) nad testem `6722ad9` (v24.11.5). **Cena beze změny**; mění se jen text EN/DE/FR
technické specifikace OCK u interiérové šachty se zaškrtnutým zábradlím.

- **Opraveno:** pole ZÁBRADLÍ NA PODESTÁCH tisklo v anglické, německé i francouzské specifikaci česky
  „úpravy a napojení stávajícího zábradlí na podestách“ (heslo ve vestavěném slovníku chybělo od srpna; export
  J. V. NEPRELOZENE_2026-11-24-SPECIFIKACE-EN_24.11.5.csv). Nové heslo se schváleným překladem J. V. 24. 11.:
  EN „modification and connection of the existing railing at the landings“, DE „Anpassung und Anschluss des
  bestehenden Geländers an den Podesten“, FR „adaptation et raccordement du garde-corps existant sur les paliers“.
- **Hlídač (#759):** `src/test_759_pevne_texty_preklad.js` projde celou technickou specifikaci (sekce, popisky,
  hodnoty polí, poznámky) pro 522 zadání (interiér/exteriér, průchozí, přechodové plechy, každá volitelná položka
  zapnutá i vypnutá, stříšky, můstky ve všech modelech) a data nabídky OCK pro 21 zakázek (i víc šachet) v EN/DE/FR;
  nepřeložený pevný text = chyba. Pole, která si jazyk skládají sama, hlídá po částech (sledování překladu #518).
- **Opraveno i (J. V. 24. 11.):** výčet víc skupin můstků v Modelu 2 se starým ceníkem #354 („1 ks 1600 × 1000 mm,
  2 ks 1000 × 800 mm (šířka × délka), ocelová konstrukce vč. zábradlí a montáže“), který hlídač našel, zůstával
  v EN/DE/FR česky — nový vzor ho překládá stejnými slovy jako větu pro jednu skupinu. Výjimky „čeká na J. V.“ nejsou.
- Pojistka: bez hesla test 4 FAIL, bez vzoru 4 FAIL, s obojím 12 OK; cílené mutace [PTZAB] 2 z 2 chycené.
## v24.11.7 — K56-I2 #760: smlouva o dílo a objednávka PROJ nesou toho, kdo je tiskne, větev claude/rychla-K56-I2

Rychlá cesta (vada dokumentu, kolo 56) nad testem `6722ad9` (v24.11.5). **Cena beze změny.**

- **Opraveno (rozhodnutí J. V. 24. 11.):** zmrazený snímek zpracovatele ze zámku (#665 / #715 — jméno, funkce,
  telefon, e-mail a sken podpisu z prvního odeslání) platí **jen pro cenovou nabídku** (CN OCK i PROJ, všechny jazyky,
  Word i online tisk). Smlouva o dílo (OCK i PROJ, všechny jazyky) a objednávka PROJ („Vystavil“) znovu nesou
  přihlášeného uživatele, který dokument právě tiskne — jako před #665. Dřív u zamčené varianty tištěné kolegou
  nesly zpracovatele z prvního odeslání nabídky i se skenem jeho podpisu.
- Test `src/test_k56i2_tiskar.js` (pojistka: na 6722ad9 7 FAIL, po opravě 26 OK); cílené mutace [K56I2] 4 z 4 chycené.

## v24.11.6 — RP: ruční položky kalkulace OCK v nabídce CN a krycím listu (#736, #740), větev claude/rp-rucni-polozky

Nad integrací `d655295`, sloučeno s `0fd6410` (v24.11.1) a `c89e872` (v24.11.5). Rozhodnutí J. V. 23. 11. 2026 (podnět CN-431), prototyp
a doporučení odsouhlaseny 24. 11. **Cenu kalkulací nemění** (jádro výpočtu beze změny); mění se text nabídky
a krycího listu jen u zakázek, které ruční položku mají.

- **Ruční položka se tiskne vždy (#736).** Řádek, který obchodník přidá tlačítkem „+ přidat položku“ (bez vazby na
  ceník, množství > 0), jde do technické specifikace do sekce podle sekce kalkulace: Hrubá OCK, ATYP, Spojovací
  materiál, Lakování → KONSTRUKČNÍ ŘEŠENÍ ŠACHTY; Opláštění → OPLÁŠTĚNÍ ŠACHTY; Volitelné → DOPLŇKOVÉ KONSTRUKCE;
  Můstky → MŮSTKY MEZI BUDOVOU A OCK; Režie → PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE. Řádek NÁZEV | „množství jednotka“
  a pod tím dodatkový text (Word klon řádku poslední pozice sekce šablony CN v18, online Kompletní náhled podkladů).
  Víc šachet: u své šachty, Režie s názvem šachty.
- **Cena ruční položky v cenovém bloku** jako u můstků: VÝTAHOVÁ ŠACHTA / položka / (Cena před slevou / Sleva) /
  CENA CELKEM; součet řádků = cena před slevou na korunu i na euro (cena s marží). Ruční položka Můstků se odečte
  z řádku můstků, položka s cenou 0 jde jen do specifikace. CENA CELKEM bez podtitulu „výtahová šachta a můstky“.
- **Krycí list OCK (BO i Tech):** řádek „Ruční položky v ceně“ (počet – název, množství jednotka, cena s marží,
  sekce) jen u zakázky s ruční položkou; do Pipedrive se nepíše.
- **Jednotka, dodatkový text a překlad (#740):** pod ruční položkou jednotka ks / bm / m² / kpl (výchozí ks, starý
  soubor = ks), „Dodatkový text do cenové nabídky (nepovinné)“, cílová sekce a překlad EN/DE/FR. Slovník: bm → lm /
  lfm / ml, kpl → set / Kpl. / ens. Kontrola před tiskem „Ruční položka zůstane v cizojazyčné nabídce česky“.
- **Odeslaná nabídka** se při dotisku vytiskne s ručními položkami ze zmrazeného výsledku; čísla zámku, ověření
  serveru (B59/B232) ani otisk se nemění.
- Testy: `src/test_rp_rucni_polozky.js` (41), `src/test_np_nahled_word.js` oddíl G (náhled = Word s ručními
  položkami); pojistka nad d655295 selže. Mutace [RP] 18. Vědomě upravené: test_kontroly (54 pravidel), test_kryci,
  test_platby_ock, zlatá sada VS (jen texty dokumentů u 25 scénářů s ruční položkou), cisla_vydani.json,
  tabulka zmrazení KL (nové pole jako Příplatky v nabídce — potvrdil J. V. 24. 11.). Příručka kap. 18.
- **Opravy revize Fable (24. 11.):** kontrola před tiskem „Ruční položka se ve Wordu nevytiskne“ (šablona bez řádku
  cílové sekce nebo bez řádku pro cenu, S1); ruční položka Spojovacího materiálu a Lakování (jen z importu) se tiskne
  v KONSTRUKČNÍM ŘEŠENÍ (N2); stará šablona v15: ruční Můstky v sekci MŮSTKY (N4); trvalá položka i podle zadání (N5);
  server hlídá typ a délku jednotky, dodatkového textu a překladu (N6); testy eur (T1), dotisku a krycího listu ze
  zámku (T2). Pravidel kontrol 55.
- **Krycí list u šachty s víc kusy (N1, J. V. 24. 11.):** u ruční položky cena za kus a celkem, např. „12 000 Kč/ks ×
  2 ks = 24 000 Kč“ (BO i Tech, i odeslaná nabídka); u 1 ks jen cena.

## v24.11.5 — K54-N1 #750: smazaná otevřená kalkulace se zavře a uložením nevzkřísí, větev claude/rychla-K54-N1

Rychlá cesta nad integrací `0fd6410` (= test, v24.11.1). **Ceník ani sazby nemění** (porovnání sestavení: SHODA);
dopad na cenu byl nepřímý — vzkříšená stará data smazané kalkulace (nález kola 54, CN-432 na testu).

- **Klient (rozhodnutí J. V. 24. 11.):** smaže-li administrátor v Seznamu zakázek kalkulaci, kterou má otevřenou,
  okno ji hned zavře (prázdná Nová zakázka, jako tlačítko Nová zakázka) s hláškou „Kalkulace <číslo> byla smazána.“
  Dřív zůstala otevřená a upravitelná a první uložení ji na serveru založilo znovu ze staré kopie (zamčená varianta,
  ceník s marží 0, protokol) — webhook Pipedrive ji pak jen aktualizoval. Nepovedené smazání ani smazání jiné
  zakázky otevřenou nezavře.
- **Server (pojistka):** uložení, které nese razítko a jméno záznamu (`ocekavanySoubor`), pod nímž už nic neleží,
  `POST /api/zakazky` odmítne 409 `smazana` s vysvětlením — smazanou kalkulaci nevzkřísí ani jiná karta nebo kolega
  (ani „Přepsat serverovou verzi“). Nová zakázka (i pod číslem smazané), přečíslování, obnova ze zálohy a webhook
  (nová čerstvá kalkulace s `pdCerstva`) beze změny; formát dat beze změny.
- **Revize Fable (`podklady/revize/REVIZE_K54N1.md`):** po smazání se zahodí kroky Zpět/Znovu a záloha smazané
  kalkulace v prohlížeči (N1, N2 — Ctrl+Z ji dřív vrátil a autosave založil znovu); odpověď 409 `smazana` zastaví
  ukládání a radí duplikovat nebo zavřít (N5); potvrzení mazání předem řekne, že se otevřená kalkulace zavře,
  karta se nepřepíná (N6); mazání zruší naplánovaný autosave a počká na rozběhnuté uložení (N7); zbylé vědomé cesty
  zapsány do `BEZPECNOST_MEZE.md` (N4).
- **N3 (rozhodnutí J. V. 24. 11.):** čerstvou kalkulaci z Pipedrive (`pdCerstva`) nepřepíše stará kopie ani
  „Přepsat serverovou verzi“ — 409 „Kalkulaci mezitím znovu založil Pipedrive — otevřete ji ze Seznamu / odkazem
  z dealu; vaše kopie se neuložila.“ Řádné první uložení načtené čerstvé kalkulace projde. Totožnost čerstvé
  kalkulace nese čas založení vazby z webhooku (`pdVazbaWebhook.kdy`), ne razítko verze — aktualizace webhookem nad
  otevřenou kalkulací dá běžnou kolizi s „Načíst znovu / Přepsat“ a zápis do složky uložení neblokuje (dorevize D1/D2);
  pojistka je ochrana proti omylu, ne bezpečnostní mez (D3). Značka „smazána“ platí i u okna bez jména záznamu a ruší
  ji úspěšné uložení i odhlášení (D4).
- Testy s pojistkou: `netlify/test_k54n1_smazana.mjs` (před 6 FAIL, N3 5 FAIL, D1/D2 3 FAIL; po 30 OK),
  `src/test_k54n1_smazani_ui.js` (na `0fd6410` 21 FAIL, na `b23e832` 15 FAIL, D4 3 FAIL; po 34 OK); mutace [K54N1].

## v24.11.4 — DT: datum cenové nabídky = den tisku (#745, #746), větev claude/dt-datum-tisku

Nad integrací `0fd6410` (v24.11.1). Rozhodnutí J. V. 24. 11. 2026. **Cenu, číslo nabídky ani otisk zámku nemění**
(datum není v klíči zámku ani v otisku). Porovnání sestavení proti `origin/test`: cena SHODA, 363/367 shodných,
4 očekávané rozdíly jen v DATUM neodeslaných variant fixtur (`podklady/porovnani/ocekavane_dt_2026-11-24.txt`).

- **Nabídka OCK i PROJ (všechny jazyky) nese den tisku** v Europe/Prague, ne datum založení kalkulace
  (`nabidkaDatum` v `src/zamek.js`). Online náhled ukazuje datum, jaké dostane tisk dnes.
- **Odeslaná nabídka drží den odeslání**: nové pole zámku `zamek.datumNabidky` (jen při prvním zamčení; mimo klíč
  zámku; uložené drží server `uloZamekRazitkaDrz`, nový zámek ověří `zakazka_kontrola.mjs` — nejvýš 7 dní před
  odesláním, jinak den odeslání). **Zámky před DT** pole nemají → dotisk beze změny (datum založení).
- Krycí list OCK/PROJ „Dne“ = datum nabídky (zmrazené hodnoty starých zámků beze změny); objednávka PROJ
  „nabídka ze dne“ = datum nabídky.
- **Smlouva o dílo** (OCK i PROJ) cituje „nabídku ze dne“ týmž datem jako nabídka (#746, J. V. 24. 11. 2026);
  ostatní text a data SoD beze změny. Zámek vzniklý tiskem SoD = den odeslání nabídky.
- **Beze změny:** plná moc, `v.datum`/`zak.datum` (stáří ceníku, controlling, seznamy).
- Tiskový náhled OCK i PROJ předá zámku den, který vytiskl (symbol DATUM), takže náhled otevřený přes půlnoc
  a jeho dotisk se shodují (revize N1). Krycí list „Dne“ se při zámku dál zmrazí na den zámku (J. V., N4);
  mez data vůči `zamek.kdy` = B278 v BEZPECNOST_MEZE (N5).
- Testy: `src/test_dt_datum_tisku.js` (pojistka: nad 0fd6410 53 FAIL a pád, po 84 OK), `netlify/test_dt_datum_tisku.mjs`
  (nad 0fd6410 12 FAIL, po 17 OK); mutace `[DT]` 18/18 chycených. Zlatá sada VS přegenerovaná (jen DATUM 4 neodeslaných
  variant, svěřené DT-2), harness `overit_vz_tisk.mjs` (DT-1). Kolo `--bez-mutaci`: sady 537/0, hodiny 436/0, statické 12/12.

## v24.11.3 — R3: zákaz dalších polí Wordu v šablonách (#751), větev claude/r3-pole-wordu

Nad integrací `3cab0c5` (v24.11.2). **Cenu ani text dokumentů nemění** (firemní šablony mají jen pole `PAGE`).

- **#751 (revize SA R3, rozhodnutí J. V. 24. 11. 2026):** kontrola nahrávané šablony Wordu (server, průvodce) i kontrola
  při vyplňování nabídky (`docxObsahZkontroluj`) odmítne vedle `FILENAME`, `USERNAME`, `AUTHOR` (B271, #720) i pole
  `USERINITIALS`, `USERADDRESS`, `LASTSAVEDBY`, `TEMPLATE`, `INFO` a `DOCPROPERTY` — vkládají jméno a iniciály uživatele,
  kdo naposledy uložil, cestu k šabloně a vlastnosti dokumentu (`INFO Author` dřív obešlo zákaz `AUTHOR`). Ve `fldSimple`,
  ve složeném poli i s kódem rozděleným do běhů, malými písmeny, v uvozovkách, s přepínači; hláška „pole <TYP> (část)“.
  Test `src/test_sa_sablony.js` (36 tvarů + 6 × generátor; PAGE, REF a slova v textu projdou), pojistka: před opravou
  70 OK / 42 FAIL, po 112 / 0. V `src/test_sablona_obsah.js` legitimní případ `slovaPodobna` místo `DOCPROPERTY` nese
  `REF DatabaseVerze`. Mutace jádra `[R3]` (6), mutace `[SA] B271` přepsaná na nový řádek.

## v24.11.2 — UT: texty v aplikaci (#741 nápověda Opláštění, #742 popisek práva Pipedrive), test šablon (#743), větev claude/ut-texty

Nad integrací `0fd6410` (v24.11.1). **Cenu ani text dokumentů nemění** (porovnání sestavení proti `origin/test`: viz zpráva koordinaci).

- **#741 — nápověda u volby Opláštění podle zvolené hodnoty (J. V. 24. 11. 2026, varianta A):** po stěnách
  „Jiný typ zasklení viz níže.“; standard podle toho, co se počítá (`skloVolba`): exteriér „Zasklení VSG 4.4.1 +
  Izolační dvojsklo“, interiér mezi příčníky „Zasklení VSG 4.4.1“, interiér na terče „Zasklení VSG 4.4.2“. Title se
  mění se změnou typu šachty a zasklení. Řádek skla v tabulce a Detail výpočtu mají dál nápovědu „Jiné sklo…“.
  Test `src/test_ut_741_napoveda_opl.js`, pojistka: před 15 FAIL, po 14 OK; mutace `[UT] #741` (4).
- **#742 — O2, rozhodnutí J. V. 24. 11. 2026 (varianta a):** právo `crm.pipedrive` zůstává (klíč beze změny), popisek
  v Nastavení → Zobrazení je nově „Pipedrive: čtení a zápis do vlastních obchodních případů“ (hlídá i zápis prodeje
  do dealu, #597). Tentýž název citují karta Prodej, chyba 403 z `/api/pd/*`, hláška výběru organizace dealu,
  příručka administrátora a kompletní příručka, `NASAZENI_NETLIFY.md`, `BEZPECNOST_MEZE.md` (O2 rozhodnuto).
  Mutace B80 přepsaná na nový řádek, nové mutace `[UT] #742` (4). Test `src/test_ut_742_popisek_pd.js`,
  pojistka: před opravou 18 FAIL, po 20 OK.
- **#743 (K54-I1) — test šablon:** `src/test_sablona_obsah.js` kontroluje všechny `Sablona_*.docx` z `KNG_PODKLADY`
  (dřív pevný seznam CN v14 / PROJ v4 → CN v18 a PROJ v9 se přeskočily). Pojistka: stará sada s podklady jen s vadnou
  CN v18 zelená, nová 1 FAIL. Svěřené rozhodnutí UT-3. **#744 (K54-I2)** — jazykové SoD projekce na testu: čeká na J. V.
- Mutační harness: obě nové sady UT v `SADY` (dřív tam `test_ut_742` chyběl a mutace `[UT] #742` ho nepouštěly).
## v24.11.1 — MT2: zpevnění testů kola (#737 mutace #553 kontakt, #738 sady kolem půlnoci), větev claude/mt2-testy

Nad integrací `db1e9e7` (v23.11.7). **Aplikace beze změny, cenu ani dokumenty nemění** (porovnání sestavení proti
integraci: SHODA). Jen testy a nástroje kola (svěřená rozhodnutí MT2-1, MT2-2).

- **#737 — nechycená mutace „#553: kontakt v odpovědi“** (Actions 45263862973, část serveru 3/24): test zeslábl po
  PD #729 (kontakt = jen jméno osoby dealu), hlídal jen e-mail a telefon. `test_553_webhook.mjs` teď hlídá i jména
  kontaktních osob a pole `kontakt` v odpovědích. Pojistka: mutace před 0 z 1, po 1 z 1 chycená.
- **#738 — sady červené mezi 00:00 a 01:00 Praha:** `test_bz_bezpecnost`, `test_cn_cislo_nabidky`, `test_nn_nizke`,
  `test_ra_rozhodnuti` braly datum prodeje v UTC, server razí odeslání v pražském dni. Sdílený pomocník
  `netlify/pomoc_den.mjs`, falešné hodiny `netlify/pomoc_falesne_hodiny.mjs`, hlídka `netlify/test_mt2_pulnoc.mjs`
  (zima 23:30 UTC, léto 22:30 UTC, poledne). Pojistka: před 8 FAIL, po 16 OK. Klient bere datum prodeje
  z `objDnes()` (Praha) — v aplikaci vada není.

## v23.11.7 — PV: zápis prodeje do dealu v Pipedrive (#597), autor kalkulace z webhooku = vlastník dealu (#734), větev claude/pv-pipedrive

Nad integrací `1280831` (v23.11.5), sloučeno s `9f2445a` (v23.11.6 SA). Verze v23.11.7 (koordinace; v23.11.6 je SA). **Cenu kalkulací nemění**
(porovnání sestavení proti integraci: SHODA). Do živého Pipedrive nic — testy jen proti simulátoru; zkušební zápis
na deal TEST udělá testovací sezení po nasazení.

- **Zápis prodeje do dealu (#597, rozsah J. V. — PIPEDRIVE_SPUSTENI B1):** po stisku Prodáno ukáže karta Prodej
  tabulku „pole / dnes v Pipedrive / nová hodnota“ a do dealu zapíše teprve po potvrzení obchodníkem: pole
  krycího listu podle mapy (prázdné se neposílá, nepřevoditelné a text nad 255 znaků se nepošle s důvodem,
  přenesená DPH → „0 % – přenesená daňová povinnost“, u kombinované rozhoduje OCK), hodnotu dealu (cena prodané
  varianty bez DPH, kombinovaná = součet, po tisku SoD cena díla s objednanými příplatky — počítá ji server
  z uložené zakázky) a fázi „Vyhrané k podpisu SoD“; stav dealu nikdy. Jen změněná pole jedním zápisem.
- **Pojistky zápisu:** jen se zapnutým zápisem (`PIPEDRIVE_ZAPIS = ano`), jen s platnou vazbou deal ↔ zakázka
  (vazba z webhooku nebo odkaz na kalkulaci v dealu), jen s právem Pipedrive (autor, kdo prodal, vedoucí,
  administrátor). Deal mezitím změněný v Pipedrive (nebo jiný podklad) = nic se nezapíše a ukáže se nový náhled.
  Jiné „Číslo nabídky (CN)“ v dealu zápis zastaví — převzít deal jde jen tlačítkem „Převzít deal a zapsat“
  s potvrzením; k dealu se zapíše poznámka a do protokolu převzetí. Časový limit volání a strop pokusů na deal.
- **Selhání zápisu prodej nezastaví:** karta ukáže „zápis selhal“ s důvodem a tlačítko „Zkusit zápis znovu“;
  úspěch „zapsáno“ s datem. Výsledek píše jen server do záznamu prodeje a do protokolu zakázky.
- **Autor kalkulace z Pipedrive (#734):** kalkulaci založenou webhookem dostane za autora vlastník dealu (účet
  kalkulátoru se stejným e-mailem jako uživatel Pipedrive) — z odkazu v dealu si ji otevře k úpravám sám (#728).
  Když vlastníka nejde jednoznačně spárovat (bez účtu, vypnutý účet, bez e-mailu, duplicitní e-mail, výpadek),
  zůstane technický účet jako dosud a důvod jde do logu webhooku. Opakované doručení autora nemění.
- **Opravy po revizi Fable:** údaje krycího listu do dealu skládá server z uložené zakázky (prohlížeč je podvrhnout
  nemůže, ani Číslo nabídky); převzetí dealu se do protokolu zapíše už před zápisem a poznámka k dealu se doplní i po
  nepotvrzeném pokusu; dva souběžné zápisy do jednoho dealu jdou za sebou; dotaz webhooku na uživatele Pipedrive má
  vlastní časový limit (výpadek = technický autor); do zakázky a protokolu jdou jen naše věty, ne text chyby Pipedrive.
- Testy: `netlify/test_pv_597_zapis.mjs` 73/0, `netlify/test_pv_734_autor.mjs` 56/0, `overit_pv_prodej.mjs` 19/0,
  mutace serveru [PV] 25; `test_prava` (nová funkce), `test_k40c_webhook` a `overit_controlling` upravené texty.

---

## v23.11.6 — SA: kontrola šablon Word B270–B272 (#719–#721), větev claude/sa-sablony

Nad integrací `133a8f5` (v23.11.1). Verze pracovní (číslo přidělí koordinace). Cenu ani text dokumentů nemění. Jen administrátor
(zveřejnění šablony). Meze v `BEZPECNOST_MEZE.md`, oddíl SA.

- **Šablony Word:** kontrola odmítne položku ZIPu s `../`, absolutní cestou, zpětným lomítkem nebo řídicím znakem
  a dvě položky téhož jména (B270, #719); pole `FILENAME` (i `\p`), `USERNAME` a `AUTHOR` (B271, #720); XML část
  nad 8 MB — rozbalení se zastaví hned (B272, #721; PoC C12 ~0,1 s místo ~1 s).
- **Revize Fable (SLOUČIT PO OPRAVÁCH):** R1 strop B272 rozhoduje „je XML" z bajtů pro strop i rozbor (dřív 64 B
  vs. celý text — 65 mezer před „<" v `.bin` strop obešlo), ne-XML části se nedekódují; R2 UTF-16 přes TextDecoder
  (60 MB „A\0" dřív ~3,3 s); R4 dekódování `%xx` po bězích (neplatné `%` už nevypne kontrolu); R5 odmítne segment
  z teček a mezer (`.. `, `..%20`), prázdný úsek `//`, dvojtečku kdekoli a U+FFFD, duplicity po sloučení lomítek
  a ořezu koncových teček; R7 `Set` / `Object.create(null)`. R3 (další pole) čeká na J. V.
- **Testy:** `src/test_sa_sablony.js` 67 (pojistka: nad 133a8f5 54 FAIL, nad b3d710a před revizí 17 FAIL; první
  verze 41 testů měla 30 FAIL, ne 29), mutace [SA] 23/23; kolo po revizi `--bez-mutaci` proti 133a8f5 VŠE ZELENÉ
  (523/0/6, hodiny 424/0/1, 12/12, SHODA 367/367); zadání mutací B141/B142 podle
  upraveného kódu. Kolo `--bez-mutaci` proti 133a8f5: sady 523/0/6, hodiny 424/0/1, statické 12/12, SHODA 367/367;
  mutace jádra 1308/1308 (4 části); mutace serveru jen cíleně „sablon“ 31/31 — celý server v Actions.

## v23.11.5 — PD: kalkulace z Pipedrive jako Nová zakázka (#733, #732), odkaz z dealu k úpravám (#728), kontakt jen jméno (#729), větev claude/pd-webhook-uprava

Nad integrací `173ab6a` (v23.11.2). Verze v23.11.5 (koordinace; integrace je v23.11.4). **Mění cenu kalkulací
založených webhookem Pipedrive** (oprava vady K53-N2); ostatních kalkulací ani pevné sady se netýká (porovnání
sestavení: viz zpráva koordinaci).

- **Kalkulace z dealu má marži a ceny z platného ceníku (#733, nález K53-N2):** webhook zakládá kalkulaci na serveru
  bez ceníku a výchozího zaškrtnutí; prohlížeč ji při otevření odkazem doplnil z ceníku ze sestavení (platný ceník
  se nasazoval až odloženě) a přepočet „rozdělané“ zakázky pak marži, sazbu DPH a ceny „dle nabídky“ nechal na 0.
  Nově webhook kalkulaci označí jako čerstvou (`pdCerstva`, píše jen server, uložení z prohlížeče ho vždy zahodí)
  a prohlížeč ji při prvním otevření nad platným ceníkem připraví přesně jako „Novou zakázku“ (ceník OCK i PROJ,
  zadání, výchozí zaškrtnutí z matice zobrazení); hlavička a datum z dealu zůstanou. Rozdělané zakázky obchodníků
  chráněné dál stejně.
- **Protokol při prvním uložení (#732):** po přípravě přepočet nemění žádnou cenu — první uložení zapíše jen
  skutečnou změnu, ne desítky řádků ceníku.
- **Odkaz z dealu otevře kalkulaci k úpravám (#728):** čerstvou kalkulaci z webhooku (dosud neuloženou člověkem)
  otevře odkaz `?zakazka=` z dealu odemčenou — jen tomu, kdo ji smí odemknout (autor, vedoucí, administrátor).
  Ostatní otevírání i zámky odeslaných a prodaných variant beze změny.
- **Kontaktní osoba z dealu jen jméno (#729):** webhook zapíše do Kontaktní osoby jen jméno osoby dealu, bez e-mailu
  a telefonu. Odeslané (zmrazené) kalkulace beze změny.
- **Pipedrive — „Nabídku vypracoval“ a „Odpovědná osoba za projekci“ (náhled CN-432):** uživatel Pipedrive se hledá
  podle e-mailu obsaženého v textu krycího listu („jméno[, telefon], e-mail“), když nesedí, podle jména před čárkou.
  Dřív se celý text porovnával s e-mailem → „nelze převést“.
- **Revize Fable (N1, N3, N4):** kalkulace z dealu, která se nepřipravila (platný ceník se nenačetl), zůstane jen ke
  čtení s vysvětlením a připraví se, jakmile se ceník nasadí (jen bez neuložené práce); ceník nasazený při otevření
  se v `onlineTik` nenasazuje podruhé; v náhledu role / účtu se z odkazu neodemyká.
- **Dorevize Fable (N1–N5):** nepřipravenou kalkulaci z Pipedrive (příznak v těle) server neuloží (409) a ručně ji
  odemknout nejde („Odemknout“ ani dialog při zápisu); dopříprava po pozdním načtení ceníku rozhoduje zámkem čtení
  (dřív ji v prohlížeči blokovalo srovnání s otiskem) a jen nad nasazenou platnou verzí; lišta radí obnovit stránku
  (F5). `overit_pd_cerstva.mjs` má scénář „ceník dorazí později“ (v kole i CI globem `overit_*.mjs`).
- **Testy:** `netlify/test_pd_cerstva.mjs` (server, jádro, #729), `src/test_pd_cerstva_ui.js` (otevření, zámek čtení,
  dopříprava), `overit_pd_cerstva.mjs` (prohlížeč, vynucený závod s nasazením ceníku), doplněné `test_pd_prevod.mjs`
  (bod 4) a `test_zamek_prepnuti.js` (výjimka #728 ze zámku čtení); každý s pojistkou (viz commit). Mutace [PD] 24.

## v23.11.4 — MT: 4 nechycené mutace z celého kola Actions 45162888071 (#735), větev claude/mt-mutace-2311

Nad integrací `c8d3d9d`. Verze v23.11.4 (přidělila koordinace). Mění se jen testy;
aplikace, cena ani text dokumentů beze změny (porovnání sestavení SHODA).

- **[K40a] D7 (OCK i PROJ):** VZ-F1 přejmenoval cestu pole krycího listu na lokální `b`; hlídač atributů
  on* v `src/test_escape.js` hlásil jen jména z RIZIKO, holé `${b}` v onchange neviděl. Pro `kryci_ui.js`
  a `kryci_proj_ui.js` teď hlásí každou neprokázanou hodnotu.
- **B119 součet příplatků v přísném jádře:** od B232 přísné porovnání hlásí číslo chybějící na jedné straně
  samo; jádro přísného porovnání navíc chytá jen součet chybějící v obou výsledcích. Nový test v
  `netlify/test_bz_bezpecnost.mjs` (cesty natvrdo, ne ze seznamu).
- **VZ E5b časový limit volání:** od NN B246 má `pdZavolej` výchozí limit 8 s, takže visící Pipedrive
  skončil chybou i bez meze 2,5 s a test (rezerva 11 s) to nerozlišil. Nový test v
  `netlify/test_vz_organizace.mjs`: chyba nese mez 2,5 s a přijde do 5 s.
- Definice mutací v `netlify/mutace.mjs` beze změny — všechny čtyři míří na aktuální text kódu.

## v23.11.3 — CN: číslo nabídky — potvrzení změny, rozpoznání hledání, duplicita, prodaná nabídka (#727), větev claude/cn-cislo-nabidky

Nad integrací `8411eb9` (v23.11.2). Pracovní verze v23.11.3 — číslo verze a meze přidělí koordinace.
Cenu ani text dokumentů nemění (porovnání sestavení SHODA, viz zpráva koordinaci). Mez B276 (pracovní).
Důvod: obchodník 21. 11. 2026 vepsal hledaný text do pole Číslo nabídky otevřené kalkulace a zakázka se uložila
pod novým číslem.

- **Potvrzení změny čísla (#727 bod 1):** u uložené zakázky (online i ve složce) se změna čísla nabídky provede až
  po „Opravdu chcete změnit číslo nabídky z X na Y?“ **ANO / NE** (výchozí NE; NE vrátí původní). Platí pro
  všechna místa s polem čísla (hlavička OCK i PROJ, technická specifikace, krycí listy). Nová a duplikovaná
  zakázka se neptá. Text upozorní, že se zakázka uloží jako nový záznam a původní zůstane v seznamu.
- **Hledání místo čísla (bod 2):** text bez tvaru čísla nabídky (číslice a žádné slovo ze 4+ písmen) → „Chtěli
  jste zakázku vyhledat?“ s volbami *Vyhledat zakázku* (otevře Načíst zakázku s textem v hledání), *Je to číslo
  nabídky* a *Zrušit*.
- **Duplicita (bod 3):** číslo, které už má jiná zakázka v rejstříku, se do hlavičky nezapíše (hláška se jménem
  zakázky) — dřív se zapsalo a uložení až pak hlásilo kolizi.
- **Protokol (bod 4):** ověřeno, že „Číslo nabídky: X → Y“ se zapíše i při uložení dřív než za 2 s klidu (všechny
  cesty uložení volají `protokolZapisTed` před zápisem) — test, kód beze změny.
- **Prodaná nabídka (bod 5, B276; rozhodnutí J. V. 23. 11. — CN-O2):** číslo prodané nabídky nezmění nikdo, ani administrátor — klient pole zmrazí,
  server odmítne 403; cesta ven je odemknout prodej. Odeslaná (neprodaná) nabídka beze změny: číslo jen
  administrátor (A3 / B56).
- **Hledání zakázek:** okno Načíst zakázku / Zakázky online a karta Vyhledání nabídek v Přehledu mají nad polem
  popisek „Hledejte podle čísla nabídky, názvu akce, adresy stavby, zákazníka nebo obchodníka“ s příkladem
  a úplnou nápovědu v bublině. Pole „Najít zakázku“ do lišty se nepřidává (J. V. 23. 11.).
- **Příručka obchodníka:** odstavec o čísle nabídky a hledání (kapitola ukládání).
- **Testy:** `src/test_cn_cislo_nabidky.js` (58), `netlify/test_cn_cislo_nabidky.mjs` (24), s pojistkou (viz
  commit). Mutace [CN]: jádro 9/9, server 4/4. Kolo `--bez-mutaci --proti origin/claude/integrace-16-10` VŠE ZELENÉ
  (sady 527/0/6, hodiny 428/0/1, statické 12/12), porovnání sestavení SHODA 367/367.
- **Revize Fable (SLOUČIT PO OPRAVÁCH):** S1 — číslo začínající tvarem řady (rok - zkratka - zkratka - číslice) se bere
  jako číslo i se slovem za ním (`… - 7270 - TEST`, `2026-PROJ-CN-0012`, `… - NANECISTO`), dřív falešný dotaz na
  hledání; S2 — mez B276 doplněna (pravidlo čte `zamek.cislo` z těla; API umí založit NOVÝ prodaný záznam pod jiným
  číslem, bez eskalace práv; otázka CN-O3); N1 — test mezery na konci čísla prodané nabídky (403).
- **Nález CN-N1 (mimo rozsah):** změna čísla odeslané varianty, která už nese snímek lhůt z prodeje (i po odemčení
  prodeje), končí 409 „snímek podmínek nové odeslané nabídky nesedí“ — nové číslo = nový záznam bez uložené verze.

## v23.11.2 — RA: rozhodnutí J. V. 23. 11. (#723, #724, #726, log webhooku), větev claude/ra-rozhodnuti

Nad integrací `133a8f5` (v23.11.1). Pracovní verze v23.11.2 — číslo a čísla roadmapy přidělí koordinace.
Cenu ani text dokumentů nemění (porovnání sestavení SHODA, viz zpráva koordinaci). Meze B258, B259 (pracovní).

- **Pipedrive — „V pořádku“ jen administrátor (#723):** vazbu dealu z webhooku ve stavu „ceka“ potvrzuje jen
  administrátor; autor zakázky, jiný obchodník i vedoucí dostanou 403. Ostatní místo tlačítka vidí „čeká na
  potvrzení správcem“; „Vazba je chybná“ a „Zrušit vazbu“ beze změny.
- **Číslo PROJ po odeslání a prodeji (#724, BZ-I1):** k odeslané nebo prodané nabídce nejde doplnit, změnit ani
  smazat číslo PROJ — klient pole zmrazí, server odmítne 403 pro každou roli (jako strana zakázky B231).
- **Nastavení — zastaralé řádky DPZ (#726, VZD-N1):** Texty nabídky PROJ (Termíny) a karta Lhůty PROJ upozorní,
  když vlastní text TERMÍNY nemá řádky `dpz+studie` a `dpz-studie`, s doporučením vymazat pole (= výchozí
  znění). Jen upozornění, data se nemění.
- **Log webhooku Pipedrive:** po zápisu odkazu do dealu jeden řádek do logu funkce (dealId, akce, odkazDoDealu,
  varování) — bez osobních údajů, tokenu a obsahu kalkulace; důvod nezapsání odkazu jde dohledat v logu Netlify.
- **Testy:** `netlify/test_ra_rozhodnuti.mjs` (#724), `src/test_ra_vazba_ui.js` (#723 klient),
  `src/test_ra_terminy_proj.js` (#726), doplněné `test_k40c_webhook.mjs` (#723 server, log) a `overit_xss.mjs`;
  každý s pojistkou (viz commit). Mutace [RA]: server 12, jádro 3.

## v23.11.1 — CI-24: mutace serveru v Actions ve 24 částech; rozhodnutí J. V. 23. 11. do roadmapy

Nad integrací `408987d` (v22.11.10). Verze v23.11.1 (koordinace). Aplikace beze změny — kód je stejný jako v22.11.10;
mění se jen nástroje kola, dokumentace a evidence. Cenu ani text dokumentů nemění.

- **Testy v Actions:** mutace serveru (1812 mutací) v matrixu 24 částí místo 16 — 15 částí po 16 nestihlo limit
  100 min (Testy 45138469931; do zrušení vše chycené). Svěřené CI-24; `test_dokumentace_kompletni` a příručka
  provozu hlídají 24 částí.
- **Roadmapa a rozhodnutí J. V. 23. 11.:** uzavřeny #716 (LAK body 1–4, L3 ponechat), #718 („V pořádku“ jen
  administrátor), #722 (mez); nové #723–#726 (potvrzení vazby jen administrátor, zákaz doplnění PROJ k odeslané
  OCK, síla hesla odložena, řádky DPZ ve Firmě).

## v22.11.10 — NN: nízké nálezy auditu 20. 11. 2026 (#702), revize BZ a PR, větev claude/nn-nizke-nalezy

Nad integrací `05a496d` (v22.11.5), sloučeno s integrací `ae0b542` (v22.11.9). Verze v22.11.10 (koordinace). Cenu ani text dokumentů nemění
(porovnání sestavení viz STAV / zpráva koordinaci). Bezpečnostní meze v `BEZPECNOST_MEZE.md`, oddíl NN.

- **Zakázky:** razítko verze je povinné — uložení bez něj nad existující zakázkou = 409 (B237); nejvýš 50 variant
  a název varianty 300 znaků, `/api/vypocet` strop těla 1 MB, hloubka a tvar (B239); snímek lhůt PROJ píše server
  při Prodáno z tabulky Firmy, klient ho nepodvrhne (B238).
- **Účty:** akce správce zapíše jen změněná pole nad čerstvě přečteným účtem — souběžná změna hesla nebo
  odhlášení se už nevrátí (B240; oprava popisu meze B156).
- **Zákazníci:** objekt místo textu = 400 (B243); strop 2 000 karet a `zalozen` píše server (B244); dvojče karty
  téže firmy pod jiným klíčem cizí osoba nezaloží, návrhy a historie ve výhradním úseku (#705).
- **Pipedrive:** validace `PIPEDRIVE_DOMENA` (B245, SEC-M14) a výchozí časový limit 8 s pro každé volání (B246).
- **Šablony Word:** vnější odkaz jen absolutní http(s):// nebo mailto:, pole HYPERLINK na \\server, file:
  či relativní cestu se odmítne (B247); vnější odkaz použitý jako obrázek se odmítne (B248); `{{…}}` v kódu pole
  šablonu odmítne (B249); server jen kanonický base64 (B250); název ≤ 255 znaků, poznámka ≤ 2000, bez řídicích
  znaků (B251). Firemní šablony ověřit s `KNG_PODKLADY` před nasazením.
- **Zkouška na testu v22.11.5:** okno Nastavení se po odhlášení vyprázdní (PR-T1, soukromí); detail připomínky
  nepřetéká a plovoucí tlačítko nezakrývá snímek (PR-T2).
- **Kontrola údajů:** workflow zkontroluje i dvě nové větve naráz (B252); `kontrola_udaju.py` čte UTF-16, složky
  dist/ a _DB/ v rozsahu pushe, zprávu anotovaného tagu, tajemství bez uvozovek, adresu Apps Script a heslo
  v adrese (B253); nový `*@doména` v povoleném seznamu v témže pushi zastaví push (B254); B255 a zbytky = meze.
- **UI:** čísla ze serveru přes `esc()` (B256); bublina „Opláštit i prohlubeň“ celá (#708).
- **Připomínky:** záznam vydání klíče oddělený a počítadla se uklízejí (#711); při VYP žádný požadavek ani
  tlačítko v DOM (#712); ke koordinaci jen štítek pole a strukturální selektor (zbytek N1).
- **Meze:** B241 (síla hesla, hádání z více adres — rozhodne J. V.), B242, B253–B255 zbytky, #703 (B233 zbytek
  přijat J. V. 22. 11.).
- **Testy:** `test_nn_nizke` (30), `test_nn_pipedrive` (14), `test_nn_poc` (PoC auditu jako sada), `src/test_nn_nizke`,
  rozšířené `test_pripominky` (jádro 77, server 82), `overit_pripominky` 62, `test_pre_push` 25, nový
  `test_workflow_udaju` 7; sady ukládající bez razítka ho doplňují jako klient (`netlify/pomoc_razitko.mjs`).
  `test_nn_sablony` 34, `test_sablony` +18. Mutace [NN] server 23 + 8, jádro 10 — vše chyceno.
- **Revize Fable:** R2 zapsáno jako mez (skutečný klient snímek lhůt v cestě klonu po výpadku neposílá — 409 by
  zablokovalo poctivý prodej; podvržený snímek u nového zámku = 409); hláška dvojčete karty jmenuje
  autora jménem (R3); meze R4 (stropy B239 i při obnově), R5 (`prepsat` u B237), dvojče jen podle názvu; nálezy
  šablon B270–B272 zapsány do roadmapy (#719–#721).
- **Kolo** (`--bez-mutaci --proti ae0b542`): VŠE ZELENÉ — sady 522/0/6, hodiny 423/0/1, statické 12/12, porovnání
  sestavení SHODA 367/367; mutace [NN] server 33/33, jádro 10/10.
## v22.11.9 — RJ revize (koordinace 22. 11.): N1, N2, I3, větev claude/rj-rozhodnuti

Navazuje na v22.11.7 (revize koordinace = SLOUČIT), sloučeno s integrací `60086f7` (LAK v22.11.8). Roadmapa #717. Cenu nemění.

- **N1 (Pipedrive, před zapnutím `PIPEDRIVE_ZAPIS`):** zápis do dealu dokládá jen vazba z webhooku „potvrzeno“ („V pořádku“)
  nebo „webhook“ u zakázky, kterou webhook sám založil; nepotvrzená „ceka“ zápis zastaví i s odkazem v dealu (ten tam
  zapsal webhook sám). Webhook dává „webhook“ jen kalkulaci, kterou zakládá — existující kalkulace s ručně zadaným
  dealem dostane „ceka“. PoC revize (zakázka předem s číslem cizího dealu → webhook → poznámka) je regresní test.
- **R2 (Pipedrive, ověření revize Fable):** deal, jehož vazbu u zakázky někdo zrušil (deal odmítnutý nebo vazba „zruseno“),
  odkaz v dealu nedoloží — mazání odkazu při zrušení může selhat a odkaz od webhooku by po novém připojení dealu
  pustil zápis.
- **N2 (připomínky):** uzavřeno správcem = v posledním úseku stavu je jakýkoli záznam správce (uzavřela koordinace
  a správce odpověděl → koordinace už nemění stav ani odpověď).
- **I3 (kolo):** kontrola značek konfliktu chytí i „=======“ na řádku s CRLF.
- **Testy:** `test_bz_pipedrive` (PoC N1, model), `test_k40c_webhook` (N2 K40c → „ceka“; oprava firmy až po „V pořádku“),
  `test_pripominky`, `test_rj_rozhodnuti`. Mutace [RJ] 22/22 (mutace [K40c] N2 odebrána — rozhodnutí obrácené). Kolo
  `--bez-mutaci --proti 60086f7`: VŠE ZELENÉ (sady 517/0/6, hodiny 418/0/1, statické 11/11, porovnání SHODA 367/367).
- **Mez R1 (k rozhodnutí J. V. před zapnutím zápisu):** „V pořádku“ smí stisknout kdokoli s přístupem k zakázce,
  i autor, který deal připojil sám — potvrzením si zápis do dealu pustí. Návrh revize: u kalkulace existující
  před webhookem nesmí potvrdit její autor (jen správce nebo jiný uživatel), případně potvrzení dokládat z CRM.

## v22.11.8 — LAK #666: lakování — cena z nabídky lakovny jako částka řádku, větev claude/lak-lakovani

Nad integrací `05a496d` (v22.11.5), sloučeno s integrací `36e2681` (v22.11.7). Verze přidělena koordinací. Rozhodnutí J. V. 18. 11. 2026 (audit #668, bod B2);
vzor #667 / #561. Bez ruční částky se cena nemění (porovnání sestavení SHODA).

- **Nové — obchodník:** u souhrnného řádku LAKOVÁNÍ (ŠACHTA, PLECHY, ZASKLENÍ, OPLECHOVÁNÍ) tlačítko „✎ cena z nabídky“:
  částka z nabídky lakovny (za šachtu, Kč) se zdrojem (dodavatel / č. nabídky) a potvrzením. Nahradí výpočet lakování
  z ceníku (režim lakovna / lakovna B); vlastní položky lakování se přičítají dál; lak sloupů můstků beze změny.
- **Data:** cesta `C.lak.nabidkaKc` v ceníku varianty, mimo ceník a Nastavení (vzor ceníku ji nenese, import ji nedoplní);
  záznam `rucniCeny` jako u #561. „↺ vrátit na ceník“ klíč smaže.
- **Server:** B112 pustí částku jen se záznamem (bez něj 403), razítko z relace, ověření zámku přepočtem.
  Částka **bez zdroje = nepotvrzená**: zábrana tisku a 403 u nového zámku s větou, co doplnit (ceník částku nezná,
  schválení jako směs ceníků nejde) — svěřené LAK-1, čeká na potvrzení J. V.
- **Controlling:** řádek lakování (klíč `C.lak.*`, skupina beze změny) nese zdroj a odchylku od výpočtu z ceníku.
  Detail výpočtu ukazuje „Cena z nabídky lakovny“. Word, náhled a krycí list berou částku z řádku výsledku.
- **Revize Fable (fe690e0 → opraveno):** L1 částka bez záznamu po druhém uložení / klonem / importem prošla (uložená
  verze byla kandidátem B112) → hodnota na cestě částky musí mít platný záznam u každé role (`rucniCenyCastkyBezDokladu`:
  server 403, zábrana tisku a zámek jako nepotvrzená); L2 zveřejněný ceník (i zahraniční řada) klíč nenese
  (`cenikZverejneniOcisti`). L3 a L4 zapsány k otázkám #716.
- **Testy:** `src/test_666_lakovani.js` (53), `netlify/test_666_lakovani.mjs` (31), `overit_lakovani.mjs` (13);
  pojistky proti 05a496d v commitech. Mutace `[LAK]` jádro 10/10, server 12/12. Kolo `--bez-mutaci --proti 36e2681` VŠE ZELENÉ (517/0/6, hodiny 418/0/1, statické 11/11, porovnání SHODA 367/367).

## v22.11.7 — RJ: zapracování rozhodnutí J. V. z 22. 11. 2026, větev claude/rj-rozhodnuti

Nad integrací `05a496d` (v22.11.5), sloučeno s integrací `21eeffa` (v22.11.6). Roadmapa #704, #706, #709, #710 → #714 (dávka), #715 (podpis). Cenu nemění.

- **Změna — odeslaná nabídka ze zastaralé stránky (#704 (2), mez B232):** nový zámek, jehož čísla nesouhlasí
  s výpočtem serveru, se neuloží (409). Aplikace ukáže dialog: obnovit stránku Ctrl+F5, otevřít zakázku znovu
  a nabídku vytisknout znovu; dokument z prvního tisku neposílat. Poctivý výsledek z jiné verze stránky (text
  nebo příznak navíc) dál projde.
- **Nové — dotisk kolegou nese podpis původního obchodníka (#665 → #715):** při prvním uložení odeslané nabídky
  server zmrazí sken podpisu zpracovatele; dotisk (Word OCK i PROJ, online tisk) ho vloží i tehdy, když tiskne
  kolega nebo když si obchodník podpis mezitím vyměnil. Starší zámky jako dřív.
- **Pipedrive (#704 (4)(6)(7), meze B235/B236/B209):** vazbu dealu na zakázku dokládá jen vazba z webhooku nebo
  odkaz na kalkulaci v dealu — shoda čísla nabídky už ne (zápis do cizího dealu novou zakázkou s jeho číslem,
  PoC revize, je regresní test). Druhá zakázka na témž dealu poznámku zapíše, má-li vlastní vazbu. „Opravit firmu“
  vazbu ověřuje (409 neověřeno). Zápis do Pipedrive zůstává vypnutý (`PIPEDRIVE_ZAPIS`, #704 (1)).
  S vypnutým zápisem poznámka dealu (šachty, další zákazníci) nově hlásí srozumitelné varování (dřív ticho;
  doplněk koordinace ze zkoušky BZ na testu).
- **Připomínky (#710 (4), mez B257):** klíč koordinace nezmění stav ani odpověď připomínky uzavřené správcem (403);
  číslo roadmapy doplnit smí. #710 (1)–(3) beze změny, #709 e-mail odložen (vlna F).
- **Kolo (#706):** statická kontrola značek konfliktu `nastroje/kontrola_konfliktu.sh` v kroku `staticke` (11 kontrol).
- **Potvrzeno testem:** vedoucí strana po zámku zmrazená i při změně čísla (#704 (3), BZ R2); zdroj nulové ruční ceny
  jeden znak (#704 (5), jen text meze B195).
- **Testy:** nový `netlify/test_rj_rozhodnuti.mjs`; `test_bz_pipedrive`, `test_vsd_pd_poznamka` (10 = dvě poznámky
  s vazbou), `test_vz_poznamka`, `test_vz_vs`, `test_vz_organizace` (přípravky: odkaz na kalkulaci místo čísla
  nabídky), `test_prava` a `test_bz_bezpecnost` (nový zámek s rozporem = 409), `test_pripominky`, `src/test_665_vypracoval.js`.
  Mutace [RJ]: server 16/16, jádro 5/5 (ekvivalentní mutace přepisu kopie podpisu vyřazena), VSD vypínač 1/1. Kolo
  (sloučeno s integrací 21eeffa) `--bez-mutaci --proti 21eeffa`: VŠE ZELENÉ (sady 514/0/6, hodiny 416/0/1, statické 11/11,
  porovnání SHODA 367/367); `overit_online.mjs` přizpůsoben (upravený klient B59 = 409 + dialog).

## v22.11.6 — JT #713 (prac.): jazyk hlavičky specifikace OCK = Jazyk tisku nabídky, větev claude/jt-jazyk-tisku

Nad integrací `05a496d` (v22.11.5). Verzi a číslo roadmapy přidělí koordinace. Cenu ani text dokumentů nemění (porovnání sestavení SHODA).

- **Nové — obchodník (zadání J. V. 22. 11.):** přepnutí jazyka v hlavičce technické specifikace OCK
  (CZ / EN / DE / FR) nastaví zároveň Jazyk tisku nabídky; změna Jazyka tisku u nabídky OCK přepne i náhled
  specifikace („dle Nastavení“ nic nepřepíná). Pod cizojazyčným náhledem (pod „Print specification / PDF“)
  je tatáž karta Cenová nabídka (OCK) jako v české verzi — úvodní fotka, kontroly „Než nabídku odešlete…“,
  zábrany a tlačítka Kompletní náhled podkladů · Vytvořit nabídku (Word) · Kompletní náhled a tisk nabídky,
  které tisknou rovnou v tom jazyce. Návrat do české verze už není potřeba.
- **Beze změny:** PROJ a smlouva o dílo (jejich Jazyk tisku jazyk specifikace nepřepíná); uložení (Jazyk tisku
  jen pro relaci, jazyk dokumentu v Nastavení jako dosud).
- **Testy:** `src/test_jt_jazyk_tisku.js` 23 (pojistka nad 05a496d 10 FAIL), `overit_jt_jazyk_tisku.mjs` 19,
  mutace jádra `[JT]` 9/9. Příručka obchodníka, kapitola 23 (tisk nabídky, jazykové verze).
- **Kolo** (sloučeno s integrací 2b68f98): `--bez-mutaci --proti 2b68f98` VŠE ZELENÉ (sady 513/0/6, hodiny 415/0/1,
  statické 10/10, porovnání SHODA 367/367).

## v22.11.5 — PR #707: Připomínky z aplikace, větev claude/pr-pripominky

Nad integrací `cda289e`, sloučeno s integrací `6fa67af` (v22.11.4). Cenu ani dokumenty nemění (porovnání sestavení SHODA). Funkce je výchozí VYPNUTÁ.

- **Nové — obchodník:** tlačítko „Připomínka“ vpravo dole (číslo nových odpovědí), panel s typem (chyba, cena,
  návrh, dotaz), textem, označením místa na obrazovce a automatickým kontextem a snímkem obrazovky; záložka
  Moje připomínky s průběhem a odpověďmi.
- **Nové — správce:** Nastavení → „💬 Připomínky (N)“ a tlačítko v liště; filtry, detail se snímkem, akce
  (do fronty oprav, odpovědět a uzavřít, odložit, zamítnout, duplicitní), nastavení a klíč pro koordinaci.
- **Server:** `/api/pripominky`, záloha a obnova bez snímků, mez B257. Testy `test_pripominky` (jádro 72, server 76),
  `overit_pripominky` 55, mutace `[PR]` 27/27.
- **Revize (22. 11.):** označené místo ke koordinaci jen z popisu prvku (bez cen a jmen), úplné vynulování stavu
  připomínek po odhlášení, klíč jen se schématem Bearer, čerstvý snímek při odeslání; mez přečíslována na B257.
- **Nález #708:** useknutá bublina „Opláštit i prohlubeň“ (rovná uvozovka v title) — neopraveno, mimo rozsah.

## v22.11.4 — BZ Z2: nestabilní kontrola rejstříku výjimek (test_vyjimky), větev claude/bz-bezpecnost

Nad integrací `fe747c6` (v22.11.3). Jen test, kód aplikace beze změny.

- **Z2 (revize Fable 2. kolo):** `test_vyjimky` „rejstřík: čekající výjimka“ hledal sazbu i v razítku `pozadalKdy` —
  s hodinami s milisekundami 100 padal. Kontroluje se jen hodnoty části výjimky bez časových razítek (`*Kdy`).
  Pojistka: hodiny s ms = 100 (`Date` s pevnými milisekundami) před opravou 83/1, po opravě 84/0.
- **Roadmapa:** #704 otázka (7) pro J. V. — pravidlo „číslo nabídky sedí“ pustí zápis do cizího dealu přes novou
  zakázku s číslem dealu (rozhodnout před zapnutím `PIPEDRIVE_ZAPIS`); #706 statická kontrola značek konfliktu v kole.

## v22.11.3 — BZ: opravy bezpečnostního auditu 20. 11. 2026 (B231–B236, B195), větev claude/bz-bezpecnost

Nad integrací `cda289e` (v19.11.11), sloučeno s integrací `cedb857` (v22.11.2). Rozhodnutí J. V. 21. 11. 2026 (přes koordinaci). Mění bezpečnostní meze a chování
zámků, ceny ani text dokumentů nemění. Před sloučením revize poradce (Fable). Verzi přečísluje koordinace.

- **B231 (vysoká) — strana zakázky po zámku zmrazená:** příznaky `jenProj` / `jenOck` u zakázky se zamčenou variantou
  server nezmění (403 pro každou roli; ven = odemčení správcem). Nový zámek nese snímek `zamek.strana` (píše a drží
  server), zaškrtávátka v Kalkulaci PROJ / OCK po zámku hlásí důvod. Dotisk dokumentu nové strany nově hlídá
  i nepotvrzenou ruční cenu (zakázky z doby před BZ). Controlling a hodnota dealu prodané zakázky se už nepřepnou.
- **B232 — ověření zmrazeného výsledku:** přísné porovnání nového zámku počítá chybějící i přidané číslo → „nesouhlasí“
  s varováním (dřív „shoda“ i výsledku bez 782 čísel).
- **B233 — přihlášení:** počítadla pokusů (e-mail i adresa) se počítají ve výhradním úseku — souběžná vlna z jedné
  adresy limit 60/15 min neobejde (PoC 400 souběžných → 390× 429). Zbytek mezi instancemi funkce = mez (#703).
- **B234 — karta zákazníka:** mění jen autor a administrátor; ostatním se úprava uloží jako **návrh změny** (převezme
  nebo zamítne autor / administrátor, tlačítka na kartě). **Historie verzí** karty (tlačítko „Historie verzí“,
  50 verzí, v záloze i obnově).
- **B235/B236 — Pipedrive:** nový **vypínač zápisu** — bez proměnné Netlify `PIPEDRIVE_ZAPIS` = „ano“ nejde do
  skutečného Pipedrive žádný zápis (výchozí vypnuto; dřív zrušení vazby a odkaz z webhooku šly ven s tokenem).
  Poznámka do dealu a přepojení organizace (vítěz) jen u dealu, který zakázce patří (vazba z webhooku, odkaz na
  kalkulaci nebo číslo nabídky v dealu); strop nových dealů pro poznámky 30/h na uživatele.
- **B195 — nulová ruční cena:** ověřeno, že bez zdroje neprojde (obchodník, vedoucí 403; správce smí); text meze opraven.
- **Testy:** `netlify/test_bz_bezpecnost.mjs` (42; před opravou 14+2+13 selhání podle nálezu),
  `netlify/test_bz_pipedrive.mjs` (20; před opravou 13 selhání), `test_prava.mjs` (B232, B234), upravené přípravky
  `test_koncova_cena` N4, `test_vyjimky` B153/B155 (stav před B231 zapsán přímo), Pipedrive sady (deal nese číslo
  nabídky zakázky). Mutace [BZ] 21. PoC auditu B231 (2×), B232, B233, B234, B235, B236: před ZRANITELNÉ, po ODOLNÉ.
- **Roadmapa:** #696–#704 (pracovní čísla); #702 souhrn nízkých nálezů B237–B256, #703 zbytek B233, #704 otázky J. V.
- **Opravy po revizi Fable (22. 11.):** R1 příznak strany s pravdivou nebooleovskou hodnotou (`1`, „ano“, `{}`) —
  server ho ukládá jako pravda/nepravda a porovnává pravdivost; R2 zmrazena i výsledná strana (změna čísla nabídky,
  např. „ÓVP“ × „OVP“, je 403 i pro správce); R3 přísné ověření: objekt s čísly proti textu / `true` / `null` = rozdíl;
  R4 vazbu dealu dokládá jen číslo, ze kterého je klíč souboru zakázky (ne číslo PROJ vedle OCK); R5 smazání karty
  zákazníka smaže i historii; nestabilní kontrola rejstříku v `test_vyjimky` (hledala sazbu i v ms razítku). Testy
  R1–R5 před opravou 8 selhání, po opravě zelené; mutace [BZ] 25/25. Roadmapa #705 (R6, R7), #704 otázky (5), (6).
## v22.11.2 — HN: zpevnění testů kola (#638, #644, #646, #647, #695), větev claude/hn-harnessy

Nad integrací `cda289e` (v19.11.11). Jen testy, harnessy a nástroje kola — **kód aplikace beze změny**, cena ani
dokumenty se nemění (porovnání sestavení proti integraci SHODA). Verzi přečísluje koordinace.

- **#638 — nestabilní `overit_zobrazeni.mjs` a `overit_zaporne.mjs`:** „limit přihlášení" byl ve skutečnosti chybějící
  `ADMIN_EMAIL`: `netlify/lib/sdilene.mjs` ho čte při importu, harness ho nastavoval až v těle modulu (statické importy
  běží dřív) → přihlášení správce 401, timeout 10 s. V kole to zakrýval export ve `spust_testy.sh`. Nový
  `nastroje/harness_prostredi.mjs` (importuje se první; i `overit_cenik_prava`, `overit_neulozene`,
  `netlify/test_prihlaseni`). `harness_cekani.js`: `cekejNaStart`, `prihlasVProhlizeci` (čeká na přihlášení nebo
  odmítnutí a vypíše hlášku aplikace s návodem). Oba harnessy bez `waitForTimeout` (30 pauz) a pevných limitů — čeká
  se na klid (dotazy API, akce, odložené samoukládání matice). B168 v `overit_zobrazeni` procházel jen díky časování;
  scénář „heslo poprvé" se nastaví výslovně (HN-T2). Pojistka: `test_harness_cekani.js` nad cda289e padá, po 46/0;
  bez `ADMIN_EMAIL` zaporne pád → 15/0, zobrazeni timeout → 159/0, test_prihlaseni 37/30 → 67/0; souběh 6 harnessů zelený.
  Třetí nestabilní test z #638, `netlify/test_577_kopie_skript.mjs` T4 (padl i v kole této dávky): „špatný token"
  `TOKEN.slice(0, -1) + 'X'` se při náhodném TOKENu končícím „X" (1 : 64) shodoval se správným → 200. Poslední znak
  se teď vždy změní (`pokazToken`, kontrola T4a); reprodukce `KNG_577_TOKEN=<…X>`: před 52/1, po 54/0.
- **#644 — občasné selhání `test_vz_unik.js` („výměna řídícího (B)"):** žádný únik. Pětimístná cena varianty v EUR
  se náhodně shodovala s číslicemi razítka času `v.vytvoreno`/`v.upraveno` v JSON pohledu (např. 10:49:23.2xx ∋ 49232);
  záleželo na čase dne, ne na posunu hodin. Detektor ceny vynechává ISO časy a id z `Date.now()`; nová pojistka
  zmrazí hodiny na čas nesoucí cenu (před 2 FAIL, po 0); posuny +400/−30/+1000 dní a 64 zmrazených časů 0 FAIL.
- **#646 — `overit_sod.mjs` na šablony v4–v6:** očekávání podle verze šablony (SoD realizace v2+), tečky „……" místo
  `{{SODP_*}}`/`{{PM_*}}` (C3 #584). Nový `nastroje/smlouvy_syntet.mjs` vyrobí smyšlené šablony (SoD realizace v4–v6,
  SoD PROJ v2–v4, plná moc v1–v2) týmiž nástroji jako `vyrob_sablony.js` — bez `KNG_PODKLADY` harness běží nad nimi
  a už se nepřeskakuje. Pojistka: starý harness nad syntetickými v6 46/5, nový 51/0; bez podkladů 55/0.
- **#647 — pevná sada porovnání sestavení:** `porovnani_sada.js` oddíl 3c (`k40:*`), přepnutí typu šachty / zasklení
  s vyřazeným nebo přepsaným čelním sklem. `origin/main × origin/claude/rychla-k40n1`: stará sada 79/79 SHODA,
  nová 8 rozdílných (jen `k40:*`); seznam `podklady/porovnani/ocekavane_k40n1_main_2026-11-21.txt` → kód 0.
- **#695 — přeskočení v kole je vidět:** `testovaci_kolo.sh` bez načitatelného playwrightu skončí hned
  kódem 2 s návodem, přeskočené harnessy = selhání, vědomě `KNG_BEZ_PROHLIZECE=1` → „ZELENÁ BEZ PROHLÍŽEČE".
  `test_354_mustky.js` si staré jádro dotáhne podle plného SHA, jinak vypíše `PRESKOCENO_CAST:` a `spust_testy.sh`
  ho přenese do „Přeskočené sady" (v mělkém klonu teď srovnání opravdu běží: 67/0 → 69/0). Nový
  `nastroje/test_kolo_preskoceni.sh` ve statických kontrolách (10 z 10); pojistka nad původními skripty 8 FAIL, po 10/0.
  Svěřené rozhodnutí HN-T1.

Kolo `--bez-mutaci --proti origin/claude/integrace-16-10` (porovnání proběhlo už proti nové integraci 885577e, v21.11.4):
**VŠE ZELENÉ** — sady 496/0/6, hodiny 401/0/1, statické 10/10, porovnání SHODA 367/367 (nově i `k40:*`). Přeskočené jen
test.js a 5 harnessů bez `KNG_PODKLADY` (`overit_sod.mjs` už ne). Mutace nespuštěny — dávka nesahá do jádra ani serveru.
## v22.11.1 — VZD: drobnosti víc zákazníků a dokumentů (#673, #674, #665, #683, #635), větev claude/vzd-drobnosti

Nad integrací `cda289e` (v19.11.11), sloučeno s integrací `885577e` (v21.11.4). Cenu nemění. Mění text dotisku odeslané nabídky („Vypracoval“, #665, rozhodnutí
J. V.) a krycí list PROJ jen u slevy PROJ 100 % (#683). Verzi a čísla přečísluje koordinace.

- **#673 suchý běh Pipedrive za řídícího zákazníka:** `pdnPodklad` skládá krycí listy OCK i PROJ z pohledu řídícího
  (`vzTiskPohled` + varianta bez cizích ručních hodnot); ruční pole zákazníka zapsaná u dalšího zákazníka (kopie
  faktur, podpisy, zmocnitel…) do náhledu ani do budoucího ostrého zápisu (#115) nejdou. Jeden zákazník beze změny.
- **#674 drobnosti VZ:** (a) `plnaMocData` hlídá `vzTiskHlidej`; (b) IČO s úvodní nulou (`027182818` = `27182818`);
  (c) hláška „Neuloženo: Neuloženo:“ u 12 hlášek serveru víc zákazníků — předponu přidává jen `zakazka_kontrola.mjs`
  a nezdvojí ji; (d) řídící zákazník **s písmenem** (stal se řídícím výměnou), kterému odešla nabídka: název, sídlo,
  IČO a DIČ zmrazené v klientu (hlavička) i na serveru, v uložení výměny i potom — dřív klient pole nechal volné
  a server odmítl jen v uložení výměny. Řídící z1 beze změny. (e) upozornění u KL PROJ dalšího zákazníka neděláno.
- **#665 „Vypracoval“ ze snímku zámku:** odeslaná nabídka nese `zamek.zpracovatel` (jméno, titul, funkce, telefon,
  e-mail; píše ho server z účtu v relaci, drží ho jako `kdo`). Dotisk (Word i online tisk) tiskne zpracovatele z doby
  odeslání; podpis jen téhož člověka (pod cizí jméno se sken kolegy nevloží). Starší zámky bez snímku jako dřív.
- **#683 (D8-I1) jedno pravidlo „nabízí činnost“:** `nabidkaProjNabizi` (cena před slevou, jak rozhoduje CN); krycí
  list PROJ (rozsah činností, termíny D8) se ptá téhož. Liší se jen u slevy PROJ 100 %; SoD beze změny. Zápis
  v `ROZHODNUTI_LOG` (technické sjednocení). Příčinu z TEST 7650-K29-N50 z dat v repu reprodukovat nešlo.
- **#635 tlačítko „vlastní varianta“** u upozornění sdílené varianty v krycím listu (`vzVlastniVarianta`).
- **Testy (pojistka v commitech):** `src/test_vzd_pd_unik.js` 23, `src/test_vzd_drobnosti.js` 19,
  `netlify/test_vz_server.mjs` +8, `src/test_665_vypracoval.js` 19, `netlify/test_665_vypracoval.mjs` 6,
  `src/test_683_nabizi_studii.js` 8, `src/test_635_vlastni_varianta.js` 8.
## v21.11.4 — DOS: drobnosti DO-N1 #680 a náhled podkladů NPT-N1–N4 #690/#691, větev claude/dos-drobnosti

Nad integrací `cda289e` (v19.11.11). Cenu ani text Wordu nemění (porovnání sestavení SHODA). Verzi přečísluje koordinace.

- **DO-N1 #680 — návrhy k položkám mimo číselník** (rozhodnutí J. V. 21. 11.): Ceník → číselník dodatkových textů má
  po „Najít texty v uložených zakázkách“ nový oddíl **„Návrhy k položkám mimo číselník“** se všemi návrhy a texty
  ze zakázek ke klíčům, které v číselníku řádek nemají (výchozí šachta je nepočítá — např. příplatek
  „PŘECHODOVÉ PLECHY - NEREZ (MATERIÁL)“). Převzetí stejně jako u ostatních. Kandidáti k osiřelým textům se nově
  vypisují pod jejich řádkem. `popisyNavrhyMimo` v `src/cenik.js`, `cenikPopisyKarta` v `src/ui/cenik_ui.js`.
- **NPT-N1 #690 — světlíky v náhledu podkladů:** Word CN v17 řádek SVĚTLÍKY U ŠACHETNÍCH DVEŘÍ nemá a nedostane
  (J. V. 21. 11.: cena světlíků se počítá v kalkulaci) → náhled řádek vynechá. Kalkulace i cena nabídky beze změny.
- **NPT-N2 #691:** popisky technické specifikace v náhledu bez CSS verzálek — `[m]`, `[mm]`, vlastní řádky
  DALŠÍ UJEDNÁNÍ a DE „(inkl. Revisionsbericht)“ jako ve Wordu.
- **NPT-N3 #691:** EN/DE/FR hlavička náhledu s dvojtečkou jako šablona („Site address / project:“,
  „Baustellenadresse / Projekt:“); koncová interpunkce podle českého textu i u celých odstavců (`nwInterpunkce`),
  stejně u „Popis záměru:“ a „Vypracoval:“.
- **NPT-N4:** beze změny náhledu (IČ/Tel. už překládá); Word přeloží nové šablony v18 v dávce SB.
- **Testy:** `src/test_do_n1_navrhy.js` (16 OK; před opravou 10 FAIL), `src/test_np_nahled_word.js` oddíl F
  (syntetická šablona v17 bez řádku světlíků; před opravou 148 FAIL, po 184 OK). Mutace jádra [DOS] 6/6.
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: VŠE ZELENÉ (sady 496/0/7, hodiny 402/0/1,
  statické 9/9, porovnání sestavení SHODA 359/359).
## v21.11.3 — DS #648–#650: název šachty v cizím jazyce, texty správy šablon, větev claude/ds-sablony

Nad integrací `cda289e` (v19.11.11). Cenu nemění; mění text cizojazyčné nabídky a SoD (jen název nepřejmenované šachty).
Verzi přečísluje koordinace.

- **#648 (K49-I6): výchozí název šachty v jazyce dokumentu.** Nepřejmenovaná šachta — prázdný název i uložený
  výchozí tvar „Šachta N“, který zapisuje tlačítko „+ přidat šachtu“ — se v EN/DE/FR nabídce (Word, smyčka šachet,
  online náhled, náhled podkladů) i ve smlouvě o dílo (předmět a rozpis šachet) tiskne jako **Shaft N / Schacht N /
  Gaine N**. Dřív CN EN tiskla „Shaft 1“, ale „Šachta 2“ a SoD EN/DE „Šachta 1/2“. Ručně zadaný název zůstává beze
  změny; česky beze změny. `vsNazevPreloz` / `vsNazevL` v `vice_sachet.js`.
- **#649 (K49-I8): úvodní věta správy šablon po C7.** Místo „Česká šablona je zdroj, ze kterého se vyrábějí jazykové
  verze“ říká, že se jazykové verze nahrávají jako přeložené soubory a smlouva z víc než 20 % česky nejde zveřejnit
  ani vytisknout; totéž ve větě průvodce a v manuálu správce.
- **#650 (K49-I9): popisek chybějící jazykové šablony.** U smluv (SoD realizace, SoD projekce, plná moc) „chybí —
  nevytiskne se“ (shodně se zábranou `sodJazykZabrana`), u nabídek dál „chybí — tiskne se česky“.
- **Testy:** `src/test_ds_sachta_nazev.js` (30 OK; před opravou 15 FAIL), `src/test_sablony_online.js` +10 (před
  opravou 6 FAIL).
## v21.11.2 — OP1 drobnosti ze zkoušek testovacího sezení (PG-N1, #682, D3-N1, D3-N2), větev claude/op1-drobnosti

Nad integrací `cda289e` (v19.11.11). Cenu nemění; mění vzhled náhledu podkladů OCK, Word CN v EN/DE/FR (prázdný
pruh pryč) a rozvržení objednávky PROJ. Verzi a pracovní čísla roadmapy (#692–#694) přečísluje koordinace.

- **PG-N1 (#692 prac.) — Kompletní náhled podkladů:** vlastní řádek přepnutý na SOUČÁSTÍ DODÁVKY NENÍ se už neukazuje
  podruhé pod DALŠÍ UJEDNÁNÍ a jen s řádky NENÍ náhled nemá pruh DALŠÍ UJEDNÁNÍ (jako Word). `nwBloky` filtr `!e.neni`.
- **#682 — Word CN v EN/DE/FR:** prázdný pruh sekce technické části (typicky BRIDGES… / BRÜCKEN… u šachty bez
  skladebných můstků) zmizí jako v češtině. `odstranPrazdneTsRadky` pozná pruh i podle překladu ze slovníku
  (`tsSekceNazvy`: živý i zabudovaný PREKLAD, všechny jazyky, bez ohledu na velikost písmen).
- **D3-N1 (#693 prac.) — objednávka PROJ na 2 strany:** popis dodávky přes celou šířku řádku a pod ním řádek čísel
  (Množ. · MJ · J. cena · C. cena · celkem bez DPH · DPH % · celkem s DPH) jako vzor účetního systému, v náhledu
  i ve Wordu stejně; záhlaví ve Wordu se opakuje, popis drží s čísly. Rozsah prací se nezkracuje. Zkušební ceník:
  4 činnosti PDF 2 / Word 2 strany (dřív 3 / 2), 7 činností PDF 2 / Word 2 (dřív 4 / 3).
- **D3-N2 (#694 prac.) — okno náhledu objednávky:** lišta „Kontrola před odesláním“ ukazuje jen kontroly, které se
  objednávky týkají (strana PROJ, bez nálezů SoD OCK a SoD PROJ) — `kontrolyProDokument`. Do tisku nejde.
- **Testy (s pojistkou):** `test_np_nahled_word.js` C2 (před opravou 9 FAIL → 183/0), `test_docxgen.js` (d2) (4 FAIL
  → vše OK), `test_objednavka_proj.js` D3-N2 (2 FAIL → 78/0), nový harness `overit_objednavka_strany.mjs`
  (6/6 FAIL → 6/6 OK; PDF z Chromia, Word orientačně přes LibreOffice).
## v21.11.1 — SB: šablony CN v18 a PROJ v9 (nástroj), větev claude/sb-sablony

Nad integrací `cda289e` (v19.11.11). Rozhodnutí J. V. 21. 11. 2026 (NPT-N4 #691). Cenu ani aplikaci nemění — jen nástroj výroby šablon.

- `nastroje/vyrob_sablony.js --cn-v18`: v EN/DE/FR šabloně CN přeloží v bloku „Kancelář“ popisky IČ/Tel. ze slovníku náhledu (jako „Kompletní náhled podkladů“); CZ beze změny, řádek SVĚTLÍKY se nepřidává (J. V.: ve Wordu ho nepotřebuje). Test `src/test_sb_kancelar.js` 25/25 (pojistka: s popiskem česky 20 FAIL), mutace [SB] 2/2.
- Šablony CN v18 (CZ/EN/DE/FR) a PROJ v9 (CZ/EN/DE/FR) vyrobeny z test v17/v8 a předány J. V. (mimo repo) — nahrát na test až po odeslání do main. Číslo stránky v CN v18 ověřit ve Wordu (LibreOffice pole ve VML textovém poli nepřepočítává).

## v19.11.11 — D3 #688: Objednávka / Smlouva PROJ z nabídky PROJ, větev claude/d3-objednavka-proj

Nad integrací `042fcbc` (v19.11.5). Nový dokument, cenu ani text nabídky a SoD nemění. Verzi přečísluje koordinace.

- **Nový dokument „Objednávka / Smlouva“** (dotaz obchodu D3, rozhodnutí J. V. 19. 11.): jednostránkové rozvržení
  podle „Přijaté objednávky“ z účetního systému — vpravo název, číslo dokladu, číslo zakázky (je-li), datum případu;
  Dodavatel z Nastavení → Firma, Objednatel z hlavičky zakázky (zástupce ve věcech smluvních), tabulka řádků
  (č., označení, popis dodávky s rozsahem prací z textu nabídky, množství, MJ, jedn. cena, celkem bez DPH, DPH %,
  celkem s DPH), řádek slevy, součty a „Celkem Kč“, místo pro datum a podpis objednatele, poznámka s odkazem na CN,
  platební kalendář (plán plateb jako SoD PROJ) a termíny z nabídky. Jen čeština.
- **Číslo:** z čísla nabídky „CN“ → „OBJ“ (`2026-OVP-CN-0376.2` → `2026-OVP-OBJ-0376.2`); bez části „CN“ dokument
  nevznikne a obchodník dostane důvod.
- **Ceny = nabídka PROJ na haléř:** vše z `nabidkaProjData` / `nabidkaProjCeny` (jádro `engine_proj.js`, zaokrouhlení
  po činnostech, schválená sleva, cestovné, DPH projekční části; odeslaná varianta z otisku zámku).
- **Kde:** karta „Objednávka / Smlouva (PROJ)“ na konci krycího listu PROJ, pod Smlouvou o dílo PROJ (smluvní
  dokument ke stejné nabídce; platební kalendář a zástupci se vyplňují v krycím listu). Tisk / PDF z náhledu, Word
  generovaný od nuly (bez nové šablony), se zápatím „Strana x / y“. Objednávka variantu nezamyká.
- **Rozhodnutí J. V. k #689 (19. 11.):** objednávka **jen z odeslané (vytištěné) CN** — jinak zábrana s hláškou
  a zhasnuté tlačítko (`objednavkaProjZabrana`, brána `dokumentZabrana`); nové pole krycího listu PROJ **„Číslo zakázky“**
  (z účetnictví; zámek jako ostatní pole — po CN volné, po SoD / Prodáno zmrazené) se tiskne v kolonce Zakázka,
  prázdné se vynechá; plný rozsah prací i za cenu 2 stran. Rozvržení podle vzoru: vlevo dodavatel a pod ním
  Místo určení / Objednatel, datum případu, sloupce J. cena / C. cena / Celkem bez DPH, součtový řádek, rámeček
  Celkem Kč, podpis, poznámka, Vystavil (zpracovatel), Strana x / y.
- **Brány:** víc zákazníků jen pro řídícího (`vzTypProj`), zámek strany PROJ (`KONTROLY_DOKUMENTY_STRANY`), plán
  plateb s vadou i nesedícím součtem (`PLAN_DOKUMENTY`, jako SoD PROJ).
- **Testy:** `src/test_objednavka_proj.js` (76 OK; před D3 0/1 — modul chybí; ceny po slevě místo před 5 FAIL; bez
  `vzTypProj` 2 FAIL; bez zábrany 3 FAIL; číslo zakázky z Čísla SoD 3 FAIL; bez pole KL 2 FAIL),
  `overit_objednavka_proj.mjs` (17 kontrol v prohlížeči). Mutace jádra [D3] 12/12.
## v19.11.10 — PG #684–#687: tisk nabídky OCK, vlastní řádky NENÍ a DALŠÍ UJEDNÁNÍ PROJ, číslo stránky CN v18, větev claude/pg-tisk

Nad integrací `042fcbc` (v19.11.5). Cenu nemění. Čísla roadmapy a verzi přečísluje koordinace.

- **#684 tlačítka tisku nabídky OCK:** pořadí zleva *Kompletní náhled podkladů* → *Vytvořit nabídku (Word)* (modré,
  `primary`) → *Kompletní náhled a tisk nabídky* (bez barvy); zábrany `zab` / `zabTisk` u svých tlačítek; nová poznámka
  pod tlačítky a manuál. PROJ beze změny.
- **#685 vlastní řádek v SOUČÁSTÍ DODÁVKY NENÍ (OCK):** u vlastního řádku specifikace volba sekce (DALŠÍ UJEDNÁNÍ /
  SOUČÁSTÍ DODÁVKY NENÍ, `techspec.extra[i].sekce = 'neni'`). Řádek NENÍ stojí na konci sekce na obrazovce, v online
  náhledu, ve Wordu CN v16/v17 (i víc šachet: klon za `{{TS_NENI_PRISTUP}}` před pruh DALŠÍ UJEDNÁNÍ) a v EN/DE/FR.
  Starší zakázky bez pole beze změny (vše v DALŠÍ UJEDNÁNÍ).
- **#686 DALŠÍ UJEDNÁNÍ v nabídce PROJ:** „+ přidat vlastní řádek" (text bez ceny) v kartě Cenová nabídka (PROJ),
  `proj.zadani.dalsiUjednani`, zápis přes `set()` (zámek). Sekce za termíny v online náhledu; Word symboly
  `PROJ_DALSI_UJEDNANI_NAZEV | _TEXT` (řádek za řádek) v bloku `BLOK_DALSI_UJEDNANI`. Nová šablona **PROJ v9**
  (`nastroje/vyrob_sablony.js --proj-v9`, postup `podklady/SABLONA_PROJ_V9_19_11.md`) — nahraje J. V. Se starší
  šablonou Word funguje bez řádků a kontrola **dalsiUjednaniWordProj** upozorní (pravidel kontrol 53).
- **#687 číslování stránek CN:** příčina je v **šabloně** (diagnostika testovacího sezení): CN OCK v9–v17 mají v záhlaví
  (textové pole) pevné „1" místo pole PAGE. Generátor pole PAGE nerozbíjí (`src/test_pg_pole_page.js`: složená pole,
  `fldSimple`, pole vedle symbolu, v tabulce zápatí a v záhlaví — vyplnění i překlad EN/DE/FR). Nový krok
  `nastroje/vyrob_sablony.js --cn-v18`: v17 → **CN v18** (pevná „1" → pole `PAGE \* MERGEFORMAT` se stejným formátem,
  jinak beze změny; postup `podklady/SABLONA_CN_V18_19_11.md`) — vyrobí a nahraje J. V. Průvodce šablon u CN upozorní
  „číslo stránky je pevný text" (upozornění, ne zábrana; `docxCisloStranky`).
- **Testy:** `test_pg_neni_radky.js` 21/0 (před 15 FAIL), `test_pg_proj_dalsi.js` 33/0 (před 3 FAIL na exportech),
  `test_pg_tlacitka.js` 15/0 (před 7 FAIL), `test_pg_pole_page.js` 46/0 (podvržené rozbití pole 15 resp. 12 FAIL), `test_pg_cislo_stranky.js` 24/0 (před 2 FAIL na exportech).
  Mutace jádra [PG].
## v19.11.9 — NP: Kompletní náhled podkladů OCK ve vzhledu Wordu CN v17, větev claude/np-nahled

Nad integrací `6092af3` (v19.11.6). Zadání J. V. 19. 11. 2026. **Cenu ani Word nemění** — nový je jen náhled
(okno „Kompletní náhled podkladů"). Verzi a čísla roadmapy (pracovní #681, #682) přidělí koordinace.

- **Náhled = Word:** „Kompletní náhled podkladů" (`nabidkaNahled`) už není tabulka hodnot, ale dokument v pořadí
  a členění šablony CN v17: hlavička (objednatel s kontaktem, datum, název akce, číslo, adresa) → Popis záměru
  (šedý blok, věty šablony, věta o opláštění) a Pohled na objekt z ulice s úvodní fotkou → zlom stránky →
  A. TECHNICKÁ ČÁST / I. TECHNICKÁ SPECIFIKACE (sekce s pruhy, počet stanic a kabina ve dvou buňkách, svislá
  rozteč jako podřádek, poznámky * a **, SOUČÁSTÍ DODÁVKY NENÍ, DALŠÍ UJEDNÁNÍ) → B. OBCHODNÍ ČÁST / I. CENOVÁ
  NABÍDKA → **II. PŘÍPLATKY hned za cenou** → III. platební podmínky (věty kalendáře a), b), c) / měsíční
  fakturace, splatnost a platnost) → IV.–VI. (termíny a předání číslovaně) → DOLOŽKY → Vypracoval / Kancelář.
  Tabulka DODAVATEL a věta „Přesně tyto hodnoty se vyplní…" odpadly.
- **Oprava nálezu: sleva v náhledu.** Starý náhled řádek slevy vynechával (porovnání náhled × Word na TEST zakázce,
  `podklady/kola/nahled_vs_word_2026-11-19/ROZDILY.md`). Teď „Cena před slevou" a „Sleva − … (N %)" jako Word —
  jen se schválenou slevou (rozhoduje `SLEVA_KC`).
- **Vzhled:** stránky A4 pod sebou; na každé záhlaví („Cenová nabídka" šedě, logo firmy z Nastavení → Firma,
  jinak název textem, linka, číslo stránky) a zápatí (čárkovaná linka, `FIRMA_PATICKA` kurzívou modře). Písmo
  Calibri, náhradou metricky shodné Carlito (systémové, bez externích serverů). Modré podtržené nadpisy
  s dvojtečkou a číslováním, tabulky s rámečkem po sekcích, popisek verzálkami vlevo. Stránkuje se podle výšky
  bloků (technická tabulka se dělí po řádcích, nadpis nezůstane sám dole).
- **Pruh nad stránkami (netiskne se):** jazyk podle volby „Jazyk tisku" (dřív jazyk aplikace), upozornění na prázdná
  místa (fotka, popis záměru, hlavička, prázdná kapitola, chybějící překlad kapitoly, termín, zpracovatel, žádné
  příplatky), počet stran, tlačítko **„Vytvořit nabídku (Word)"** (volá `nabidkaWord()`; se zábranou
  `dokumentZabrana` vypnuté s důvodem) a Tisk (`@media print` bez pruhu, stránka = list A4).
- **Data jako Word, žádný druhý výpočet:** `nabidkaData` (pohled zákazníka přes `vzTiskVstup`), řádky technické části
  z `nabidkaNahledSekce`, pravidla mizení řádků a bloků jako docxgen (prázdný řádek a sekce, řádky slevy a ceny
  šachty/můstků/CENA CELKEM, prázdná kapitola i s nadpisem, vlastní řádky). Víc šachet (VS-E4): technická část
  za každou šachtu s nadpisem „VARIANTA ŠACHTY: …", řádky šachet v ceně. Pevný text šablony se do EN/DE/FR
  překládá týmž slovníkem a stejně po úsecích jako `docxPrelozSablonu`. Zámek a zábrany beze změny.
  `nabidkaNahledSekce` ani `nabidkaData` se neměnily (porovnání sestavení SHODA).
- **Kód:** nový `src/nahled_word.js` (bloky dokumentu, HTML toku, text pro porovnání, upozornění) a
  `src/ui/nahled_word_ui.js` (okno, CSS, stránkování); z `src/ui/zakazka_ui.js` jen odebraný starý `nabidkaNahled`
  (karta a tlačítka beze změny — souběh s dávkou PG). „Kompletní náhled a tisk nabídky" (`nabidkaOckDokument`)
  beze změny, PROJ beze změny.
- **Nález (neopraveno, mimo zadání) #682:** Word v EN/DE/FR nechává prázdný pruh sekce technické části
  (např. „BRIDGES BETWEEN THE BUILDING AND THE STEEL STRUCTURE" bez řádků u šachty bez skladebných můstků):
  `odstranPrazdneTsRadky` pozná pruh jen podle českého názvu. Náhled pruh vynechá. Návrh: rychlá cesta (dokument).
- **Testy:** `src/test_np_nahled_word.js` (pojistka shody: text náhledu = text Wordu ze syntetické šablony CN v17
  řádek po řádku — fixtury, scénáře #560, 120 fuzz zakázek (část se slevou), víc šachet, víc zákazníků, sleva,
  DALŠÍ UJEDNÁNÍ, měsíční fakturace, prázdná kapitola i sekce, EN hodnoty; pevný text šablony doslova z CN v17; starý náhled se s Wordem neshoduje — 174 OK;
  proti 6092af3 FAIL, modul neexistuje), `src/test_np_okno.js` (okno ve vm: Jazyk tisku, zábrany tlačítka Word,
  pohled zákazníka, stránky, tisk — 14 OK), `overit_np_nahled.mjs` (prohlížeč: stránkování neztratí text, záhlaví
  a zápatí na každé stránce, nic nepřetéká, pořadí, sleva, EN, zábrana, VS, tisk — 19 OK, snímky
  `podklady/kola/np_nahled_2026-11-19/`). Upravené: `test_k13_preklad.js` (pevné texty NW_TEXT mají překlad),
  `test_vz_tisk_vstupy.js` a `test_platby_ock.js` (nabidkaNahled v novém souboru), `test_escape.js` (logo).
  Mutace [NP] v `mutace_jadro.mjs` 16/16 chycených (+ VZ-E2 náhled podkladů přesunutá na nový soubor).
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: VŠE ZELENÉ — sady 483/0/7, hodiny +400 dní 391/0/1,
  statické 9/9, porovnání sestavení SHODA 359/359. Harnessy `overit_560_mustky.mjs` a `overit_vs_dokumenty.mjs`
  upravené na tvar Wordu (záměrná změna náhledu).

## v19.11.8 — #ON kdo je online (Nastavení → Uživatelé), větev claude/on-online

Nad integrací `042fcbc` (v19.11.5). Zadání J. V. 19. 11. 2026. Cenu ani dokumenty nemění (porovnání SHODA).
Verzi přečísluje koordinace, číslo roadmapy a meze B přidělí koordinace.

- **Server:** přihlášený uživatel při běžném volání API (`vyzadujRoli`) a při přihlášení zapíše **čas** poslední
  aktivity — nic víc (žádná IP ani prohlížeč). Nejvýš 1 zápis za minutu na účet (rozestup v paměti instance),
  best-effort: na zápis se nečeká a chyba úložiště se spolkne. Odhlášení zapíše čas odhlášení. Oddělené úložiště
  `aktivita` (klíče `a/<e-mail>`, `o/<e-mail>`), do účtu se nezapisuje (souběh se zásahem správce). Smazání účtu
  aktivitu smaže. Ven jen ve výpisu `GET /api/uzivatele` pro Administrátora: `posledniAktivita`, `odhlaseni`,
  `online` (aktivita v posledních 5 min bez pozdějšího odhlášení). Žádné nové API. Záloha: `aktivita` je výjimka
  (provozní údaj, po obnově se zapíše prvním voláním) — k vědomí J. V.
- **UI:** tabulka uživatelů má sloupec **Naposledy aktivní** — zelená tečka + „online“, relativně („právě teď“,
  „před 3 min“, „dnes 9:12“, „včera“, datum), přesný čas a čas odhlášení v `title` (`formatNaposledy`,
  `formatCasPresny` v `src/format.js`). Seznam se načte znovu při každém přepnutí na záložku Uživatelé (dřív jen jednou za přihlášení); živě se nepřepočítává.
- **Testy:** `netlify/test_on_aktivita.mjs` (38 OK; proti 042fcbc padá), `netlify/test_prava.mjs` blok #ON
  (Obchodník a Vedoucí 403 bez údaje, /api/ja bez údaje), `src/test_on_naposledy.js` (14 OK, i v TZ New York/Tokio;
  proti 042fcbc padá), harness `overit_on_online.mjs` (18 OK; proti starému UI 8 FAIL). `test_zalohy.mjs` N4:
  výjimka `aktivita`. Mutace [ON] server 11/11.
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: sady 480/0/7, statické 9/9, porovnání **SHODA**
  359/359; hodiny +400 dní napoprvé 388/1/1 (občasné selhání `test_vz_unik.js`, PROJ en/de/fr „cena varianty D“ —
  #ON se ho netýká, samostatně 6× zelené), opakovaný krok `--jen hodiny` 389/0/1. Manuál P5 doplněn o úložiště
  `aktivita`. Přepnutí na Uživatele obnoví seznam na pozadí (bez „Načítám…“, `overit_xss` B150+UE 400/0).
## v19.11.7 — D8 #677: termíny krycího listu PROJ ze lhůt v týdnech, větev claude/d8-lhuty

Nad integrací `042fcbc` (v19.11.5). Rozhodnutí J. V. 19. 11. 2026 (dotaz obchodu D8). Cenu nemění; text nabídky
s výchozí tabulkou beze změny (porovnání sestavení SHODA). Verzi a číslo roadmapy přečísluje koordinace.

- **Lhůty PROJ v Nastavení → Firma** (jen administrátor): tabulka zaměření 4 t, výstupy 4–6 t, studie 10–12 t,
  hrubopis DPZ 10–12 t, stanoviska 4 t, povolení záměru 2 měs. + právní moc 1 měs. (měsíc = 4,3 týdne), DPS 6 t,
  s datem platnosti. Zveřejňuje se s firemními údaji (server kontroluje tvar, záloha a obnova jdou s firmou);
  `src/lhuty_proj.js`, `src/ui/lhuty_proj_ui.js`.
- **Text nabídky PROJ z tabulky** (online i Word `{{PROJ_TERMINY_TERMIN}}` / `{{PROJ_TERMINY}}`, CZ/EN/DE/FR):
  výchozí znění termínů dostane čísla z tabulky, znění se nemění. Vlastní znění (Smlouvy / Šablony) nebo vlastní
  překlad zůstane pevné a karta lhůt na něj upozorní. Šablona v8 pevné týdny nemá — nová šablona není potřeba.
- **Krycí list PROJ:** po Prodáno se termíny (zahájení = datum podpisu, výstupy ze zaměření, studie, DPZ, povolení,
  DPS) dopočítají řetězem jen přes nabízené činnosti, u rozpětí horní mez. U data je vidět zdroj („podpis + 10 týdnů
  (zaměření 4 + výstupy 6)“), ruční datum zůstane a řetěz jde od něj, ↺ vrátí dopočet. Do prodeje se nedopočítává.
- **Zámek:** Prodáno zamrazí lhůty do varianty (`data.kryciProj.lhutyProj`); odeslaná nabídka drží lhůty ve snímku
  podmínek (starší bez snímku výchozí čísla). Termíny prodané varianty jsou editovatelné do tisku SoD (klient
  i server), snímek lhůt prodané varianty server nepustí změnit.
- **Testy:** `src/test_d8_lhuty.js` (114 OK; proti 042fcbc padá), `netlify/test_d8_lhuty.mjs` (15 OK; proti 042fcbc
  padá). Mutace [D8] jádro 19/19 (jedna ekvivalentní vynechána), server 6/6; upravené #540, O7, #547 K37-N2 chycené.
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: VŠE ZELENÉ — sady 427/0/59, hodiny 389/0/1, statické 9/9,
  porovnání 359/359 SHODA.
## v19.11.6 — DO: dotazy obchodníků z 16. 11. (D1, D2, D4–D7), větev claude/do-dotazy

Nad integrací `042fcbc` (v19.11.5). Rozhodnutí J. V. 19. 11. 2026. **Cenu nemění** (výsledek jádra bajt po bajtu
stejný mimo popisek a pořadí zobrazení, viz níž). Mění se text dokumentů (přejmenování D2 a D4). Verzi a čísla
roadmapy přidělí koordinace.

- **D1 „po celé výšce" = jediný pás:** zaškrtnutí už nezávisí na začátku opláštění — po „Opláštit i prohlubeň"
  zůstane zaškrtnuté, ruční zaškrtnutí nevrací začátek na 0 a neruší opláštění prohlubně. „Opláštění začíná" je vidět
  i u stěny po celé výšce a začátek mimo šachtu se ohlásí i u ní.
- **D2 pás „bez opláštění":** volba „bez — dodá stavba" se jmenuje „bez opláštění" (výběr, nákres, specifikace,
  nabídka, smlouva; EN „Without cladding", DE „Ohne Verkleidung", FR „Sans bardage"; manuál). Klíč `bez` se nemění
  — uložená data fungují dál. Nově zvolený nižší pás „bez opláštění" dostane „do (m)" = 0 (úroveň nástupu), přepsat
  jde; žluté „nemá dělicí výšku" u něj nevznikne. Cena stejná (jádro prázdnou výšku nižšího pásu bralo jako 0).
- **D4 přechodové plechy ve Volitelných:** montáž hned pod materiálem (jako v příplatcích), ruční pořadí z přetažení
  zůstává. Materiál se zobrazuje jako „PŘECHODOVÉ PLECHY - NEREZ (MATERIÁL)" (shodně s příplatkem, i v překladech
  a controlling CSV). **Klíč ruční úpravy zůstává „PŘECHODOVÉ PLECHY - NEREZ"** (`mkItem` volba `zobrazit`): uložené
  přepisy množství, vyřazení a dodatkový text platí dál a přepis příplatku do základní ceny nevteče. Sčítá se
  v původním pořadí (jinak by se lišil poslední bit součtu).
- **D5 materiál a montáž jedním stiskem (příplatky):** zaškrtnutí i odškrtnutí materiálu nese montáž; montáž jde pak
  sama odškrtnout i zaškrtnout bez materiálu. Jen obrazovka, zámek varianty beze změny. Jiný pár materiál + montáž
  v příplatcích není.
- **D6 dodatkový text viditelně:** správce po uložení do číselníku vidí u pole „uloženo pro všechny nové zakázky"
  (po 4 s zmizí; neukáže se, když server neuloží). Obchodník vidí „jen pro tuto zakázku" a — liší-li se text od
  číselníku a je přihlášený — „navrhnout do číselníku": návrh se uloží do varianty (`popisyNavrhy`) a správce ho
  v Ceník → číselník po „Najít texty v uložených zakázkách" vidí se štítkem **návrh** (napřed) a převezme
  tlačítkem „převzít" (minimální varianta přes stávající sběr).
- **D7 seznam nabídek:** ve sloupci Akce tučně adresa stavby, pod ní šedě název akce (online seznam, Přehled
  cenových nabídek i seznam ve složce). Bez adresy jen název akce. Hledání a řazení beze změny.
- **Testy:** nové `src/test_do_dotazy.js` (21; proti 042fcbc 5 FAIL), `src/test_do_obrazovka.js` (35; proti 042fcbc
  padá i hledání funkcí), `overit_do_dotazy.mjs` (47; proti 042fcbc 30 FAIL), `test_prava.mjs` D6 (proti 042fcbc
  1 FAIL). Upravené: `test_k18_nalezy`, `test_oplasteni_zapnuti`, `overit_oplasteni`, `overit_svetliky_stavba`
  (nový popisek), `test_profil_neznamy` + `nastroje/zlata_ocista_d4.js` (zlatá pojistka #560 a VS očistí popisek
  a pořadí zobrazení D4 — `vyp`, `vypZ`, `zamek` zůstávají bajt po bajtu), `test_vs_zlata.json` přegenerován
  (změny jen `ph-*`, `nahled-*`, `docx`, `spec`, `sod`, `ctrl`; surové výstupy proti 042fcbc se liší výhradně
  přejmenováním D2/D4), `cisla_vydani.json` (`ps2.bezNazev`), `test_vz_rejstrik.mjs` (buňka Akce).
- **Mutace [DO]:** jádro 20/20, server 2/2 chycené. `test_prava.mjs` 1001/0 (zakázky D6 0661–0663).
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: sady 480/0/7, hodiny 389/0/1, statické 9/9;
  porovnání 359 kalkulací, 164 shodných, 195 jen očekávaných (`podklady/porovnani/ocekavane_do-dotazy_2026-11-19.txt`:
  fuzz, jen text dokumentů a controlling — přejmenování D2/D4; cena, výsledek a zámek SHODA). `porovnani_sada.js`
  očistí popisek a pořadí zobrazení D4 stejně jako zlaté sady.

## v19.11.5 — #671 navazující drobnosti K50-N1 (editor a zveřejnění ceníku), větev claude/r-k50n1

Nad integrací `a018828` (v19.11.3). Cenu nemění (jen zahraniční statika zadaná textem). Verzi přečísluje koordinace.

- **Editor ceníku:** prázdná buňka Zahraničí u `C.statikaOplKc` píše „jako statika zahr." / „prázdné = platí zahraniční
  statické posouzení" (dřív „platí tuzemská cena", což od K50-N1 neplatí); `cenikZahrPrazdnePopis`.
- **Dialog zveřejnění ceníku:** upozornění jako u můstků, že nevyplněná zahraniční statika opláštění bere zahraniční
  statické posouzení (`cenikZahrStatikaOplUpozorneni`).
- **Info N4:** zahraniční `C.statikaKc` zadaná textem („5000") se pro statiku opláštění převede na číslo tak, jak ji čte
  jádro (`+text`); text, který číslo nedá, nechá tuzemskou sazbu jako dosud.
- **Testy:** `src/test_k50n1_statika_zahr.js` oddíl 6 (29 OK; proti a018828 5 FAIL). Mutace [K50N1] jádro 5/5, server 3/3.

## v19.11.4 — VZ-F2 #660–#663 + VZF1-I1: dorovnání víc zákazníků po revizi VZ-F1, větev claude/vz-f2

Nad integrací `a3fad44` (test v19.11.2). Verzi přečísluje koordinace (podle dne commitu, pořadí 1). Na webech, Disku
ani v Pipedrive nic. U jednoho zákazníka a s vypnutou funkcí beze změny (porovnání sestavení proti integraci SHODA).

- **#660 duplicitní IČO (klient + server):** server porovnává každého **nového** zákazníka a každého, komu se IČO
  **změnilo** (i řídícího), se **všemi** ostatními — tři obchvaty z revize VZ-F1 (IČO doplněné až po uložení, změna
  IČO řídícího na IČO dalšího zákazníka, nový zákazník vložený v poli před stávajícího) teď končí 400. Hláška jmenuje
  zákazníka, který v zakázce už je. Zákazník se stejným IČO jako v uložené verzi se nehlídá (starší data s duplicitou
  se ukládají dál), obnova taky ne. Klient hlásí duplicitu **hned při úpravě**: IČO v hlavičce (řídící i otevřený
  další zákazník, `set()`), převzetí karty z databáze zákazníků a našeptávač (`zakazniciIcoStop`), formulář nového
  zákazníka (upozornění a zhasnuté „Přidat zákazníka“) — obchodník nenarazí na 400 až při (i prvním) uložení.
- **#663 zmrazení po zákaznících (rozhodnutí J. V. 18. 11.):** po odeslání **smlouvy o dílo** dalšímu zákazníkovi B
  (OCK, PROJ i jazyková) se nemění jeho zástupci (všech 15 polí) a DIČ — obrazovka (krycí list jen ke čtení, `set()`
  odmítne) i server 409. Po CN zůstávají zástupci volní jako dřív; kontaktní osoba vždy. **Zámek hlavičky počítá jen
  SoD řídícímu** (`zamekSodHlavicky`): SoD odeslaná B už nezmrazí zástupce, DIČ ani IČO řídícího A, kterému smlouva
  neodešla (dřív stav „odešla SoD“ platil za celou zakázku). Tisk bez razítka „komu“ patří z1 → u jednoho zákazníka
  beze změny. Po výměně řídícího na B, kterému SoD odešla, hlídá hlavičku zámek; změnu údajů nového řídícího, kterému
  odešla jen CN, dál odmítá § 5 (409). Test `src/test_vz_prodej.js` H upraven podle nového pravidla.
- **#661 krycí list PROJ u otevřeného dalšího zákazníka:** kontext z jeho pohledu (`klpVzCtxZak` → `klVzCtxZak` jako
  OCK) — název, firma a předvyplněný zmocnitel plné moci jsou jeho; ruční pole zákazníka (zmocnitel, podpisy, kopie
  faktur) se píšou za otevřeného zákazníka (`klpVzKomu` jako OCK). Dřív šla za řídícího: zmocnitel zapsaný u B na
  sdílené variantě skončil v plné moci A (harness to na a3fad44 ukáže). Tisk PROJ pro dalšího zákazníka dál blokovaný.
- **#662 harness `overit_vz_f2.mjs`:** v sestavené aplikaci zápis zástupců s kanárkem v KL OCK i PROJ u otevřeného C
  (a zmocnitele u B), tisk plné moci, KL PROJ, KL OCK (tisk + Word), CN a SoD A bez kanárku; totéž po výměně řídícího
  na B přes výběr v hlavičce s potvrzovacím dialogem (T1), pak dotisk CN a SoD A. Pojistka: ec5bbac 19 FAIL, a3fad44 3 FAIL.
- **VZF1-I1 název plné moci:** soubor nese číslo zakázky jako smlouva o dílo PROJ (`plnaMocCislo`:
  `projCisloNabidky` + přípona varianty) — dřív `PLNA-MOC_2026-OPR-CN-PROJ-CZ` z nedopsané předlohy hlavičky PROJ.
  Mění se jen název souboru (porovnání sestavení plnou moc nemá).
- Testy: `src/test_vz_f2.js` 58/0 (pojistka a3fad44 padá), `netlify/test_vz_server.mjs` oddíl 9 (pojistka a3fad44 10 FAIL),
  `src/test_sod.js` VZF1-I1 (pojistka a3fad44 2 FAIL), `overit_vz_f2.mjs` 51/0. Mutace [VZ F2] jádro 19/19, server 5/5;
  přepsané hledané úseky [VZ F1] (jádro 19/19, server 4/4), #540 (jádro) a VZ-E3 (server) po přesunu kódu chycené.
  `overit_vz_zadani.mjs`: řídící dostal jiné smyšlené IČO (dřív stejné jako další zákazník = duplicita).
- **Kolo** `--bez-mutaci --proti origin/claude/integrace-16-10`: **VŠE ZELENÉ** — sady 475/0/7, hodiny +400 dní
  385/0/1, statické 9/9, porovnání sestavení 353/353 **SHODA** (seznam očekávaných rozdílů není potřeba).
## v19.11.3 — rychlá oprava K50-N1: statika opláštění v zahraniční řadě, větev claude/r-k50n1

Nad integrací `a3fad44` (v19.11.2). Vada kola 50 na testu (vysoká, cena). Verzi přečísluje koordinace.

- **Oprava:** od SP #667 (v19.11.1) brala zahraniční zakázka u řádku STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ **českou** sazbu
  (migrace `statikaOplKc` = tuzemská `statikaKc`, zahraniční řada klíč nemá) — klesla i přirážka ATYP. Nevyplněná
  zahraniční statika opláštění teď = zahraniční `C.statikaKc` (`cenikZahrSVychozimi`, totéž místo jako výchozí DPH
  a montáž můstků): složení řady, dnešní ceník pro přepočet a výjimky, přepnutí řady, server B112. Vlastní zahraniční
  `C.statikaOplKc` má přednost; bez zahraniční statiky platí tuzemská; tuzemská řada beze změny. Výchozí se neukládá.
- **Co se změní:** zahraniční kalkulace se statikou opláštění se po přepočtu vrátí na ceny z v18.11.2 (K28-Z0x).
  Zamčené a odeslané varianty beze změny, ověření zámku „shoda".
- **Testy:** `src/test_k50n1_statika_zahr.js` (18 OK; proti a3fad44 7 FAIL), `netlify/test_k50n1_statika_zahr.mjs`
  (17 OK; proti a3fad44 5 FAIL). Mutace [K50N1] jádro 2/2, server 2/2 chycené (jádro nově hlídá `cenik_rady.js`).
  Pevná sada porovnání sestavení má skupinu `k50:*` (zahraniční kalkulace se statikou opláštění); očekávané rozdíly
  `podklady/porovnani/ocekavane_r-k50n1_2026-11-19.txt`.

## v19.11.2 — VZ T1 #669: řídící varianta a řídící zákazník v hlavičce, větev claude/vz-t1

Nad integrací `2856345` (v18.11.6), sloučeno s integrací `d8e4fc1` (v18.11.8: C7+NS, VZ-F1) a `82cbd72` (UE v18.11.9). Rozhodnutí J. V. 18. 11. 2026, schválená maketa `podklady/T1_MAKETA_KALKULATOR.html`
(kolo VZ na testu, `podklady/kola/STAV_TEST_VZ_2026-11-18.md` oddíl T1). Verzi přečísluje koordinace. Na webech, Disku
ani v Pipedrive nic. **Jen 2+ zákazníků se zapnutým vypínačem `viceZakazniku`** — s jedním zákazníkem nebo s VYP je
hlavička znak po znaku jako dřív (i tlačítko „nastavit jako řídící“; ověřeno proti 2856345).

- **Hlavička, 3. sloupec:** místo „nastavit jako řídící“ výběr **Řídící varianta** s popisem „(sdílená)“, „(vlastní C — …)“
  nebo „(bez zákazníka)“ a pod ním **Řídící zákazník**: u vlastní varianty zamčený „🔒 automaticky“ s vysvětlením,
  u sdílené povinný výběr jen ze zákazníků, kterým varianta patří (ukazuje na ni nebo z ní dostal nabídku). Zvolená
  sdílená varianta bez zákazníka se do dat nezapíše; Uložit zakázku zastaví hláška pod lištou i dialog „Zakázku nejde
  uložit“ (texty z makety), autosave čeká tiše. Varianta bez zákazníka: řídící zůstává a přejde na ni.
- **Řídící zákazník má vždy řídící variantu** (jádro `vzT1Nastav` přes `vzVymenRidiciho`): zvolený C přejde na sdílenou
  variantu (číslo …-C podle písmen), písmena, otisky webhooku a fixace vlastnictví ručních hodnot KL (E4) beze změny.
- **Karta Zákazníci zakázky:** sloupec Řídící jen ★ / ☆, přepínač `vzRidiciZmen` zmizel; výběr varianty u řídícího
  zamčený („řídící variantu určuje hlavička“). Seznam variant (sloupec Řídící) jde u 2+ zákazníků přes hlavičku.
- **Pipedrive:** když organizace dealu nesedí na řídícího (porovnání IČO, prázdné = nesedí; organizace dealu = původní
  zákazník, po prodeji kupující), žlutý blok pod Stavem Pipedrive „Řídící zákazník v kalkulaci: C — … (organizace dealu
  se změní až prodejem; deal dál vede …)“ a týž řádek (bez organizace a bez IČO) v poznámce „Další zákazníci na zakázce“.
  Řídící dál není mezi dalšími; organizace dealu se mění jen prodejem (E5b). Prodaná zakázka beze změny.
- **Nová karta „Poznámka dealu v Pipedrive — náhled“** pod kartou zákazníků (jen 2+ a ZAP): text, který uložení zapíše.
- **Server:** změna řídícího zákazníka **i jen řídící varianty** (zakázka s víc zákazníky) jen autor nebo administrátor,
  u zakázky z webhooku jen administrátor, po prodeji 409; invariant „řídící zákazník má řídící variantu a podle uložené
  verze jí patří (u vlastní varianty je to její zákazník)“ jinak **409** (dřív server ukazatel potichu srovnal — E0).
- **Revize poradce (SLOUČIT PO OPRAVĚ) a rozhodnutí J. V. 18. 11.:**
  - N1: server posuzuje vlastnictví řídící varianty podle UKLÁDANÉ verze (ukazatele) a razítek z uložené — kroky
    v jednom uložení (B na variantu C a řídícím, C na novou / sdílenou variantu a řídícím) projdou; kdo smí, hlídá
    `vzServerRidici`.
  - N2: starší okno aplikace (mění jen `v.ridici`) se stejným řídícím zákazníkem se srovná jako dřív; jiný řídící
    s nesedícím ukazatelem → 409 „Obnovte stránku (nová verze aplikace)…“.
  - N3 (J. V.: ukládat skutečnou organizaci): uložení zakázky s víc zákazníky přečte deal a jeho organizaci
    (i simulátor; nejvýš jednou za hodinu, strop 20/h na deal, jen s právem crm.pipedrive) a uloží
    `pdOrgDealu` { deal, org, ico, nazev } — píše jen server, prohlížeč ji převezme z odpovědi; zapíše ji i přepojení
    organizace na vítěze (E5b). Žlutý blok a řádek poznámky se řídí skutečnou organizací (IČO; prázdné = nesedí),
    dokud není známá, odhadem z1; bez z1 se řádek nepíše.
  - N4: s VYP karta zákazníků se zhasnutým přepínačem jako dřív (hlavička i karta znak po znaku jako integrace d8e4fc1).
  - N5: karta náhledu poznámky `noprint`.
  - J. V. (b): přechod řídícího na variantu jen podle razítka se zapíše do protokolu zakázky; (d) krátké potvrzení
    „Řídícím zákazníkem bude C — … — hlavička zakázky se změní.“ jen při změně řídícího zákazníka (i automaticky
    u vlastní varianty), změna samotné varianty bez dialogu; (a), (c), (e) beze změny.
- **Dorevize poradce (19. 11.):** N6 — bez IČ na některé straně (organizace v Pipedrive IČ nemá, účet pole IČ nemá,
  řídící bez IČO) se neshoda IČ nehlásí: rozhodne shoda názvu organizace s řídícím, jinak odhad z1; deal bez
  organizace nic (žádný nepravdivý řádek v poznámce ani blok). N7 — čtení organizace hlásí `volano` (třetí čtení
  zakázky). N8 — žádná chyba čtení uložení nezastaví. N9 — čtení má vlastní limit 2,5 s mimo rozpočet poznámek.
  N10 — komentář `vzServerInvariant` podle skutečného chování.
- Testy: `src/test_vz_t1.js` (83), `netlify/test_vz_t1_server.mjs` (17), `test_vz_organizace.mjs` N3, `test_vz_poznamka.mjs` oddíly 11–13, `src/test_vz_ui.js` oddíl T1,
  `netlify/test_vz_poznamka.mjs` oddíl 10, harness `overit_vz_t1.mjs` (stavy makety, znak po znaku proti 2856345
  s `KNG_DIST_ZAKLAD`); upraveny `test_vz_server.mjs` (podvržený ukazatel → 409), `test_pd_stav.js`, `overit_vz_prodej.mjs`.
  Mutace [VZ T1] jádra a serveru. Pojistka: na 2856345 nové sady padají (funkce T1 chybí, server srovnával).
## v19.11.1 — SP #667: statika opláštění zaškrtávací s vlastní cenou, cena z nabídky i nulová, větev claude/sp-statika

Nad integrací `910315b`, sloučeno s integrací `41bbe99` (v18.11.7). Zadání J. V. 18. 11. 2026 (podnět obchodního technika). Mění cenovou logiku — před sloučením
revize poradce. Výchozí stav = dnešní ceny (porovnání sestavení proti `origin/test` **SHODA 353/353**).

- **Zaškrtnutí:** Zadání šachty → Práce a režie → „Statické posouzení opláštění“ Ano / Ne (`Z.statikaOpl`, u každé šachty
  zvlášť). Chybí = výchozí stav: Ano u šachty s opláštěním (jako dosud). Ne vyřadí řádek z ceny; Ano ho přidá i bez opláštění.
  Server pustí jen true / false. Kontrola „statikaDvakrat“ radí odškrtnutí.
- **Vlastní cena:** STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ má ceníkový klíč `C.statikaOplKc` (řádek v Ceníku nákladů, Režie).
  Migrace `cenikMigraceStatikyOpl` (z `cenikMigraceLeseni`, tedy v ceníku po načtení verze, při importu zakázky
  i v kandidátech serverové kontroly B112) ho předvyplní sazbou `statikaKc`; jádro bez klíče počítá sazbou statiky.
  Přepočet proti ceníku bez klíče nehlásí změnu (`cenik_stari.js`). Krycí list (hodiny) a technická specifikace
  (pole statiky) počítají obě cesty jako dosud — dokumenty beze změny; controlling řadí sazbu do projekce.
- **Cena z nabídky:** obě statiky ji mají každá zvlášť. Nulová cena z nabídky platí u každé položky (prohlížeč i server),
  záporná ani prázdné pole ne.
- **Audit:** `podklady/AUDIT_CENY_POLOZEK_667.md` — sdílené cesty a položky bez ceny z nabídky; k rozhodnutí J. V. #668.
- **Testy:** nový `src/test_667_statika_opl.js` 47/0 (pojistka: proti 910315b padá hned na chybějící funkci jádra);
  upraveny `test_statika_oplasteni.js` (cesta řádku), `test_561_rucni_cena.js` a `netlify/test_561_rucni_cena.mjs`
  (nula se nově uloží, záporná dál ne); zkušební ceník nese `statikaOplKc`; manuál výpočtu migruje sazbu (čísla vydání beze změny).
- **Revize poradce (18. 11.):** N1 vymazaná buňka ceny (posílá 0) záznam ceny z nabídky maže jako dřív — nula z nabídky
  jen výslovně v poli „Nákupní cena“; N2 import u nezamčené varianty bez klíče `statikaOplKc` zkopíruje i záznam ceny
  z nabídky `C.statikaKc` (s potvrzením) na `C.statikaOplKc` — jinak 403 při uložení i zámku; N4 výběr má volbu
  „výchozí (Ano/Ne)“ (`null`). Nový `netlify/test_667_statika_opl.mjs` 19/0: zámek se statikou, odškrtnutí ve 2. šachtě
  (podvržený výsledek není „shoda“), stará varianta s cenou z nabídky (bez N2 3 FAIL, 403), tvar zaškrtnutí.
  `src/test_667_statika_opl.js` (proti 3c42353: N1 2 FAIL, N2 2 FAIL, N4 chybí funkce). Čísla roadmapy přečíslována
  na #667/#668 (kolize); verzi přidělí koordinace.
- **N3 (rozhodnutí J. V. 18. 11.):** cenu z nabídky (i nulovou) potvrdí obchodník JEN s vyplněným dodavatelem nebo číslem
  nabídky. Bez zdroje stav „bez zdroje“ (`RC_BEZ_ZDROJE`): tlačítko Potvrdit zakázané s hláškou, co doplnit, server
  razítko nedá ani nepřevezme a cena jde ke schválení nadřízeného jako cena pod ceníkem (cenová výjimka; i u příplatku
  „dle nabídky“, starší vlastní cena bez záznamu S13 beze změny). Kontrola `rucniCenaNepotvrzena` u záznamu bez zdroje
  upozorní, co doplnit (bez nového pravidla — počet pravidel je ve vydaném manuálu). Zamčená varianta se starším potvrzeným záznamem bez zdroje se nemění, ověření zámku „shoda“. Testy:
  `src/test_667_statika_opl.js` 72/0 (proti stavu před N3 padá), `netlify/test_667_statika_opl.mjs` 28/0 (bez N3 2 FAIL:
  razítko i zámek nuly bez zdroje prošly); upraveny `test_561_rucni_cena.js` (záznam bez zdroje = „bez zdroje“),
  N4 výběr escapuje hodnotu volby (test_escape).
- **Dorevize poradce (19. 11.):** R1 klon staré odeslané nabídky (cena z nabídky u `C.statikaKc`, zamčený zdroj bez
  záznamu statiky opláštění) dostane záznam i pro `C.statikaOplKc` — `zakStatikaOplRucniDopln` (zakazka.js) volá klon
  (`klonujVariantu`) i import u každé nezamčené varianty, kde obě sazby nesou hodnotu záznamu; dřív zámek klonu 403.
  R2 odmítnutí výjimky u ceny bez zdroje říká „ruční cena z nabídky bez zdroje … doplňte dodavatele nebo číslo nabídky“
  místo „směsi ceníků“ (jen text, obsah výjimky beze změny). R4 zdroj musí nést písmeno nebo číslici po odstranění
  neviditelných znaků („.“ ani U+200B zdrojem nejsou). R3 (správce zamkne cenu bez zdroje) předkládá koordinace J. V.
  **R5 (přijato):** dřív schválená cenová výjimka přestane platit, když k položce přibude záznam ruční ceny bez zdroje
  (obsah výjimky se změní) — obchodník musí doplnit zdroj, nebo požádat o schválení znovu.
  Testy: `src/test_667_statika_opl.js` 82/0 (proti ab6b29c R1 2, R2 1, R4 2 FAIL), `netlify/test_667_statika_opl.mjs`
  35/0 (proti ab6b29c 3 FAIL: klon bez záznamu, zámek klonu 403, věta o směsi).
- **Mutace [SP]:** jádro [SP] 11/11 + P5 3/3 chycených, server [SP] 8/8 + #561 19/19 chycených.

**Po dorevizi (R1, R2, R4) kolo `--bez-mutaci --proti origin/claude/integrace-16-10` nad 34f282f:** sady 467/0/7, hodiny +400 dní 379/0/1, porovnání SHODA 353/353; kontrola verze chtěla den commitu → v19.11.1, pak build + statické 9/9 zelené. Mutace jádro [SP] 13/13, server [SP] 23/23 + #561 19/19.

**Po revizi (N1–N4) kolo `--bez-mutaci --proti origin/claude/integrace-16-10` nad f9a5551: VŠE ZELENÉ** — sady 467/0/7, hodiny +400 dní 379/0/1, statické 9/9, porovnání SHODA 353/353; mutace jádro [SP] 13/13, server [SP] 17/17 + #561 19/19.

Původně: **Kolo `--bez-mutaci` nad 2a7f210 (po sloučení 41bbe99): VŠE ZELENÉ** — sady 466/0/7, hodiny +400 dní 378/0/1, statické 9/9 (36 min); porovnání sestavení proti `origin/test` **SHODA 353/353**.
## v18.11.9 — UE #664 úprava existujícího účtu (titul, jméno, funkce, telefon), větev claude/ue-uzivatele

Nad integrací `41bbe99` (v18.11.6). Zadání J. V. 18. 11. 2026. Verzi přečísluje koordinace (souběžně VZ-F1, C7, SP).
Na webech, Disku ani v Pipedrive nic.

- **Nastavení → Uživatelé → Upravit…** (dřív „Kontakt…“): správce opraví u existujícího účtu titul před jménem,
  jméno a příjmení, funkci a telefon. Tabulka účtů se po uložení překreslí hned z odpovědi serveru.
- **E-mail se neupravuje** — v úpravě je jen ke čtení s vysvětlením „E-mail je přihlašovací jméno; pro změnu
  založte nový účet a převeďte zakázky.“ (klíč účtu; odkazují na něj autor zakázky, `prodano.kdo` a razítka
  zámků „jméno <e-mail>“).
- **Server** (akce `profil` s cizím e-mailem, beze změny pravidel): jen Administrátor (Obchodník, Vedoucí 403),
  validace a meze délek tytéž jako při založení (jméno 120 bez < >, titul 40, funkce 80, telefon 40), hlavní účet
  upraví jen sám (B28), snížení role a vypnutí hlavního účtu dál 400. Účty protokol změn nemají — razítko
  `zmenil` nově nese i seznam změněných polí (bez hodnot).
- **Dopad na dokumenty:** nové nabídky nesou nové údaje v bloku „Vypracoval“. Krycí list odeslané (zamčené) varianty
  drží jméno ze snímku zámku a data zakázky se úpravou účtu nemění. **Otázka #665 pro J. V.:** dotisk odeslané
  nabídky (Word i online tisk) bere blok „Vypracoval“ z přihlášeného účtu (platí od #146) — doporučeno zmrazit ho
  při zámku jako krycí list.
- Testy: `netlify/test_ue_uzivatele.mjs` (34), `src/test_ue_zpracovatel.js` (13), řádek matice v `test_prava.mjs`,
  `overit_online.mjs` (Upravit…, e-mail jen ke čtení, meze), `overit_xss.mjs` (pole jména a e-mailu v dialogu).
  Pojistka: bez změny serveru `test_ue_uzivatele` 2 FAIL (razítko bez seznamu polí); jádrová pojistka bez snímku
  ukáže nové jméno. Mutace [UE]: server 6, jádro 2 (`zpracovatel.js` přidán mezi jádra mutací); mutace B148
  přesměrována na nové razítko.
- Kolo `--bez-mutaci --proti origin/test`: VŠE ZELENÉ — sady 467/0/7, hodiny 379/0/1, statické 9/9, porovnání sestavení
  353/353 SHODA. Mutace [UE] server 6/6, jádro 2/2; B148 2/2.
## v18.11.8 — VZ-F1 #659: opravy nálezů ruční zkoušky víc zákazníků na testu (N3, N1, N2, N4, zástupci v KL, controlling), větev claude/vz-f1

Nad integrací `ec5bbac`, sloučeno s integrací `41bbe99` (v18.11.6, SL). Protokol `podklady/kola/STAV_TEST_VZ_2026-11-18.md`.
Konečné číslo verze určí koordinace. Víc zákazníků dál za vypínačem `viceZakazniku` (výchozí VYP).

- **VZ-N3 #653 (vysoká, únik do smlouvy):** pole „Zástupci a kontakty zákazníka" a DIČ v krycím listu OCK i PROJ šla
  u otevřeného dalšího zákazníka do hlavičky řídícího — SoD A pak nesla zástupce C. Nově `vzKlCesta` (adresát listu jako
  tisk: u prodané varianty vítěz, jinak otevřený zákazník) a `vzCesta` odkloní i `ZAK.zastupci.<pole>` do
  `dalsiZakaznici[i].zastupci`; čtení, zápis, zámek i zmrazení (DIČ) podle adresáta. Výměna řídícího: zástupci putují se
  svým zákazníkem. VYP a jeden zákazník beze změny.
- **Krycí list tiskne zástupce #657 (rozhodnutí J. V.):** vytištěný KL BO (i Techdata a KL PROJ BO) měl prázdnou sekci
  Zástupci a prázdnou banku, účet a zápis v rejstříku — provázaná pole neměla předvyplnění. Tiskne se zákazník, pro kterého
  se tiskne. **Mění text vytištěného krycího listu i u jednoho zákazníka** (očekávaný rozdíl porovnání sestavení).
- **VZ-N1 #654:** „Přidat zákazníka" se stejným IČO odmítne hláškou „Zákazník s tímto IČO už v zakázce je (…)"; server
  (`vzServerZakaznici` přes `vzServerKontrola`) odmítne nového zákazníka s duplicitním IČO 400. Bez IČO se nehlídá,
  uložená data s duplicitou a obnova se neblokují.
- **VZ-N2 #655:** výběr „Otevřená varianta" v hlavičce nabízí jen varianty otevřeného zákazníka (cizí vlastní skryté).
- **VZ-N4 #656:** krycí list vlastní varianty dalšího zákazníka se jmenuje jako jeho CN (`…9801.2-C`).
- **Controlling #658 (rozhodnutí J. V.):** řádek prodeje dalšímu zákazníkovi nese číslo s písmenem (`…9801-B`).
- **Plná moc (rozhodnutí J. V.):** beze změny, jen pro řídícího; věta v příručce (kap. 26).
- **Testy:** `src/test_vz_f1.js` 49/0 (pojistka: na ec5bbac 32 FAIL), `netlify/test_vz_server.mjs` +2 (110/0),
  `src/test_escape.js` (seznam ověřených interpolací). Mutace [VZ F1]: jádro 17/17, server viz PREDAVKA; přepsané na nový
  kód E1 (vzCesta ×2), E2 (název KL) a K40a D7 (bind v onchange ×2).

## v18.11.7 — C7 #615 (K48-N1): jazyková verze šablony jen přeloženým souborem, kontrola češtiny; NS #645, větev claude/c7-sablony

Nad integrací `9bd6dc8` (v18.11.4), sloučeno s integrací `ec5bbac` (v18.11.5, S6+S8) a `41bbe99` (v18.11.6, SL). Rozhodnutí a pokyn J. V. 18. 11. 2026.

- **Výroba jazykové verze z češtiny zrušena u všech typů šablon** (CN OCK, CN PROJ, SoD realizace, SoD projekce, plná moc):
  v detailu dokumentu není „Vyrobit / Přegenerovat z češtiny“, průvodce novou češtinou jazyky nepřekládá (u jazyka jen
  „Nahrát přeložený soubor“), stará obrazovka bez serveru mutaci jen nahraje. Seznam nepřeložených frází (CSV) zůstává.
- **Kontrola češtiny:** `sablonaJazykPodil(text, L)` (podíl odstavců zjevně česky — diakritika ěščřžůú a slovník častých
  slov, víc než znaků cílového jazyka), mez 20 %. Smlouvy (SoD realizace, SoD projekce, plná moc) nad mezí server
  nezveřejní ani nevrátí starší verzí (400 se srozumitelnou hláškou), klient je nenahraje ani nevytiskne
  (`sodJazykZabrana` dostal podíl češtiny). CN a ostatní dokumenty: jen upozornění při zveřejnění i tisku.
- **Ověřeno na textech šablon z Disku** (mimo repo): SoD v5 DE 2,8 %, CN v17 DE 0,7 %, SoD projekce v4 DE 3,1 % — projdou;
  DE vyrobená slovníkem z české SoD v5 85 % — neprojde.
- **NS #645:** Nastavení → Smlouvy / Šablony — správa šablon hned pod přepínačem OCK | PROJ, nad platebními podmínkami.
  Přepínač šablony filtruje už od #367 (OCK = CN OCK + SoD realizace, PROJ = CN PROJ + SoD projekce + plná moc), filtr beze změny.
- **Testy s pojistkou:** `netlify/test_sablony.mjs` před 30/7, po 37/0; `src/test_sablony_online.js` před 97/10, po 107/0;
  `src/test_sod_en.js` před 2 FAIL, po 51/0; `overit_k39_sablony_filtr.mjs` před 9/3, po 12/0. Mutace [C7]: jádro 7/7, server 5/5.

**Kolo `--bez-mutaci --proti origin/test` nad 6ed6f8d VŠE ZELENÉ (38 min):** sady 465/0/7 přeskočeno, hodiny +400 dní 377/0/1,
statické 9/9, porovnání sestavení 353 kalkulací, 353 shodných (SHODA). `overit_zobrazeni.mjs` upraven na nové pořadí (NS).

## v18.11.6 — SL #589 řádek slevy v rozpisu šachet ve SoD, #609 SoD realizace v6 se žlutými místy, #610 kontrola Chybí / Nepovinné, větev claude/sl-sod-sleva

Nad `8462aea` (integrace = test v12.11.7), sloučeno s integrací `ec5bbac` (v18.11.5: + S3 #611, S7 #612, S6+S8 #613). Rozhodnutí J. V. 16. 11. 2026 („ano, doplň řádek slevy“). Verzi přečísluje
koordinace. Na webech, Disku ani v Pipedrive nic.

- **Rozpis šachet ve SoD sedí na cenu díla dle nabídky:** `{{SACHTY_SOD_ROZPIS}}` (víc šachet, šablona v5) končí
  vyrovnávacím řádkem = cena díla dle nabídky (`{{SOD_CENA_NABIDKY}}`, po slevě; u dotisku podle záznamu tisku) −
  součet řádků šachet (ty jsou dál před slevou, rozpočet R7). Popisek **Sleva**; je-li rozdíl i bez slevy (obchodní
  zaokrouhlení, v eurech řádky po šachtách nahoru) **Sleva a zaokrouhlení**, bez slevy jen **Zaokrouhlení**. Řádek
  jen při nenulovém rozdílu; měna jako ostatní řádky, záporná částka „− 292 700,00 Kč" (znaménko zvlášť jako řádek
  slevy nabídky, L4). Řádek „Sleva“ se rovná slevě z nabídky (SLEVA_KC). Dotisk bere cíl ze záznamu tisku jen
  s objednanými příplatky, jako cena díla (L5).
- **Šachty ve SoD v eurech jako nabídka (L3, rozhodnutí J. V. 18. 11. 2026):** řádky šachet = rozpočet ceny před
  slevou do šachet už v eurech (`rozpocetSachet`), jako tabulka šachet nabídky; dřív se každá šachta převáděla
  nahoru zvlášť a skoro každá EUR smlouva dostala „Rounding – € 1". **U EUR smluv s víc šachtami se tak řádky
  šachet mohou lišit o jednotky eur od dnešních (main i test).** V korunách beze změny.
- Slovník EN/DE/FR: „Zaokrouhlení“, „Sleva a zaokrouhlení“ (heslo „Sleva“ už bylo; slovník nerozlišuje velikost
  písmen, proto popisky s velkým písmenem jako řádky šachet).
- Šablona v5, výpočet ceny ani data nabídky se nemění (zlatá sada VS 319/319); jedna šachta beze změny.
- Testy: `src/test_sod_v5.js` oddíl E (Kč se slevou, EUR se slevou i bez, Kč bez slevy bez řádku, zaokrouhlení,
  objednané příplatky za rozpisem, EN/DE bez češtiny, jedna šachta).
- **SoD realizace v6 se žlutými místy (#609, J. V. 16. 11.):** `node nastroje/vyrob_sablony.js --sod-real-v6`
  z v5 (nebo v4) CZ/EN/DE/FR — každý symbol žlutě podbarvený jako u SoD projekce v4 a plné moci; běh se symbolem
  a pevným textem se rozdělí (žlutý jen symbol). Symboly, text i písmo = v5 (tvrdé kontroly). Podklad
  `podklady/SABLONA_SOD_REALIZACE_V6_18_11.md`; .docx dostal J. V. v sezení, do repa nepatří.
- **Ve smlouvě je žluté právě nevyplněné místo:** generátor dosud podbarvení nesnímal (u SoD projekce a plné moci
  svítily žlutě i vyplněné údaje). Teď u dokumentů s tečkami (SoD realizace, SoD projekce, plná moc) po dosazení
  hodnot dostane každé „……" vlastní žlutý běh (i když šablona symbol nepodbarvila) a ze všeho ostatního se
  podbarvení sejme — z vyplněných údajů, rozpisů i z pevného textu, který SoD projekce v4 a plná moc podbarvují
  („Objednatel:", „zmocnitel"); i u plně vyplněné smlouvy (revize poradce L1, L2). Nabídky beze změny.
- **Kontrola nevyplněných míst SoD: Chybí / Nepovinné (#610, J. V. 16. 11.):** nepovinné jen druhý podepisující
  a faktury v kopii 1 a 2 (konstanta `SOD_NEVYPLNENE_NEPOVINNE`), DIČ, banka, účet a zástupce ve věcech obchodních
  s kontaktem povinné. Věta „… k doplnění (tečky „……"). Chybí: …. Nepovinné: …." vyjmenuje každé místo; jen
  upozornění. Změněné očekávání `src/test_sod_tecky.js` S (dvojtečka → „Chybí:").
- **Dorevize poradce (M1–M3):** běh se dělí i s tabulátory, zalomením a víc texty (`docxBehRozdel`, společné pro
  generátor i nástroj v6) — v EN/DE/FR už nesvítí žlutě popisky a tabulátory u teček; šablony v6 CZ/EN/DE/FR vyrobeny
  znovu (druhé vydání, poslané J. V.). Podbarvení na místo podle schématu `w:rPr` i před `w14:*`. Test hlídá, že
  žlutý běh nese jen „……".
- Přiznané meze podbarvení: sejme se každé podbarvení (ne jen žluté); symbol rozdělený mezi běhy obarví i pevný text
  svých běhů; vnořené běhy (textové pole) se nezpracují; žluté tečky dostanou i šablony v4/v5 bez podbarvení.
- Testy: `test_sod_v5.js` E, F (+ D se skutečnými v6), `test_sod_tecky.js` S2, L1, L2, K (skutečné SoD projekce v4 CZ/EN,
  plná moc, SoD realizace v6), `test_vs_kontroly.js` H; mutace [SL] 20/20.
## v18.11.5 — S6 + S8 #613: jedna evidence v roadmap.json, PREHLED.md a NOVINKY.md, větev claude/s6s8-evidence

Nad integrací `9bd6dc8` (v18.11.4 = test). Kód aplikace beze změny. Podle návrhu režie vývoje (`podklady/NAVRH_REZIE_2026-11-18.md`,
oddíly S6 a S8) a rozhodnutí J. V. 18. 11. 2026: jedna evidence v `roadmap.json`, přehled pro kolegy jako soubor v repu (bez
e-mailu a ClickUp), kokpit zůstává pro J. V., tag a release jen pro stav v main, po sloučení do main `NOVINKY.md`.

- **Evidence (S6):** nepovinná pole `typ` (ukol | nalez | otazka | rozhodnuti | davka), `cekaNa` sjednocené na „<kdo>: <co>“
  (J. V. | kolega | koordinace | dávka | integrátor | externí), `kolo`, `vetev`, `verze`, `dopadCena`, `alias` (staré řady
  K48-N1, B1–B7, C7–C10, B0.x), `novinka` a `jinak` (pro NOVINKY). `roadmapa.py --kontrola` hlídá nové schéma (nehotová má typ
  a „čeká na“, nález má kolo, hotová s typem verzi, alias není číslo ani u dvou položek, nové značky jen čísla); totéž
  `src/test_roadmapa.js`. `--migrace` (24 nehotových dostalo typ a sjednocené „čeká na“, 9 hotových aliasy) přepisuje jen
  dotčené položky, zbytek souboru znak po znaku. `--zive` (nehotové podle toho, na koho čekají), `--hledej <značka>`.
- **Převod:** otevřené nálezy a otázky z kol a z PREDAVKA 18. 11. jako #614–#643 (K40-N1 #614, K48-N1/B1/C7 #615,
  B2/C10 #616, B0.1 #617 …); uzavřené nepřevedeny. Živý výpis: 54 nehotových položek. Roadmapa #613.
- **Stránka roadmapy:** hledání i podle aliasu, detail ukáže typ, starou značku, kolo, větev, verzi a „mění cenu“
  (`overit_roadmapu.mjs` 20/0, nově 3 kontroly).
- **Přehled (S8):** `nastroje/prehled_stavu.py` → `PREHLED.md` + `PREHLED.json`: verze main a test (z gitu), položky evidence
  s verzí jen v historii testu, otevřené vady s dopadem na cenu (i opravené jen v testu), co čeká na J. V. Bez cen (částka →
  „…“, jinak se nic nezapíše) a bez času vygenerování. Krok `staticke` 9 kontrol: `roadmapa.py --kontrola`
  + `prehled_stavu.py --kontrola` (nejde vyrobit = chyba, neodpovídá stavu = upozornění).
- **NOVINKY:** `nastroje/novinky.py <od> <do> [--zapsat]` → 5–10 řádků česky (Nové / Opraveno / Jinak) z evidence a CHANGELOG,
  bez cen. `release_odkaz.py` začne popis releasu týmiž odrážkami (`--od <verze>`, nebo NOVINKY.md se stejnou verzí).
- **CLAUDE.md:** 3 řádky — kde je evidence, PREHLED a NOVINKY.
- **Testy:** `src/test_evidence.js` 54/0 (umělá data, dočasný git). Pojistka: kontrola S6 vypnutá 15 FAIL, přehled bez filtru
  vad podle main 1 FAIL, bez filtru částek 14 FAIL, novinky bez filtru částek 3 FAIL, release bez NOVINKY 1 FAIL, migrace
  přeformátuje 3 FAIL. `src/test_roadmapa.js` 24/0 (nad roadmap.json před migrací 4 FAIL). `src/test_release_odkaz.js` 27/0.

**Kolo `--bez-mutaci` nad 4ef8f4b3:** hodiny +400 dní 377/0/1, statické 9/9; sady 1. běh 464/1/7 (občasné selhání
`test_vz_unik.js`, mimo dávku → #644), opakovaný krok sady **465/0/7 VŠE ZELENÉ**. Kód aplikace beze změny, mutace nejsou nutné.

## v18.11.4 — S7: startovní podklady (CLAUDE.md, PREDAVKA, log rozhodnutí), větev claude/s7-podklady

Nad integrací `5e21f89` (v18.11.2), sloučeno s integrací `dcb1678` (v18.11.3, S3 #611). Kód aplikace beze změny. Podle návrhu režie vývoje
(`podklady/NAVRH_REZIE_2026-11-18.md`, oddíl S7) a rozhodnutí J. V. 18. 11. 2026.

- **CLAUDE.md přepsán podle schváleného textu:** Větve (integrace `claude/integrace-…`, do test koordinace po zeleném kole,
  do main jen na pokyn J. V., main předkem integrace, nejvýš 4 sezení, poradce), Rychlá cesta pro vady ceny a dokumentu (rovnou do test, změna zadání J. V. 18. 11.),
  Kdo rozhoduje (svěřeny jen testy, harnessy a nástroje kola; otázky průběžně s doporučenou variantou; kolega,
  kterého jmenuje J. V., jen na test; automat z testengscalc jen čte), Předávací soubor, Tagy (jen stav pro main, NOVINKY.md), Testy (stupně kol, porovnání sestavení S3
  po dávce jako stupeň 1, STAV kol v `podklady/kola/`). Roadmapa #612. Vypuštěny `test-draft` jako integrační větev, výjimka `k16-nalezy` a datované závorky.
- **PREDAVKA.md rozdělena:** živý stav 8,5 kB; 557 kB předávek beze ztráty do `podklady/predavky/2026-09.md`,
  `2026-10.md`, `2026-11.md` (ověřeno řádek po řádku). Na konci PREDAVKA seznam „co bylo přesunuto kam“.
- **Nové podklady:** `podklady/ROZHODNUTI_LOG.md` (datovaná rozhodnutí J. V. z CLAUDE.md a předávek, včetně 18. 11.),
  `podklady/SVERENA_ROZHODNUTI.md` (prázdná šablona), `podklady/kola/README.md`,
  `podklady/NAVRH_SKILL_TESTOVACI_PROCEDURA.md` (osnova skillu z návrhu), kopie návrhu režie.
- **Krok `staticke` (8 kontrol s S3):** `nastroje/kontrola_podkladu.sh` — PREDAVKA.md nad 15 kB = chyba, `origin/main`
  není předkem HEAD = upozornění; `--pojistka` doloží obojí na podvržených datech.
- **`release_odkaz.py --chybejici`** hlásí jen verze, které prošly do main (verze.txt v historii origin/main);
  verze jen v testu nebo integraci nehlásí. Test `src/test_release_odkaz.js` 27/0 (před úpravou nástroje 3 FAIL).

**Celé kolo nad fd1c0b1 VŠE ZELENÉ (bez mutací, 39 min):** sady 464/0/7 přeskočeno, hodiny +400 dní 376/0/1,
statické 8/8 (kód aplikace beze změny, mutace nejsou nutné).

## v18.11.3 — S3 #611: porovnání dvou sestavení nad pevnou sadou kalkulací, větev claude/s3-porovnani

Nad `claude/integrace-16-10` `5e21f89` (v18.11.2). Návrh režie 18. 11. 2026, oddíl S3, rozhodnutí J. V.: stupně kol
(1 automat po dávce, 2 cílená sada, 3 plné kolo cenových nabídek jen před main a po nasazení); kolo main-před × main-po
u rychlé cesty dělá koordinace nástrojem; noční porovnání v Actions zatím ne. Aplikace beze změny.

- **Nový nástroj `nastroje/porovnej_sestaveni.sh <ref A> <ref B>`:** obě reference do dočasných worktree
  (`build.py` bez zvýšení verze; `.` = pracovní kopie), nad každou pevná sada `nastroje/porovnani_sada.js` —
  fixtury, zlatá pojistka #560 + skladebné můstky, K29-N1/#451, K36-N2/#550, smyšlené zakázky testovacího webu
  a fuzz se semínkem 20261110 (Model 1 i 2, 353 kalkulací, kolem 11 s). Porovnává otisky: cena celkem, řádky,
  výsledek jádra, symboly CN (změněné × jen nové), text dokumentu (Word, náhled, krycí list, specifikace, SoD),
  ostatní. Tabulka po skupinách, vzory rozdílů a případy; **bez cen a textů**. Kód 0 / 1 / 2.
- **Ceník** zkušební ze stromu nástroje, nebo `--cenik <soubor mimo repo>`. **`--ocekavane <soubor>`**: seznam
  očekávaných rozdílů (vzor případu + pole); jiný rozdíl = kód 1, nepoužité pravidlo = upozornění.
- **Kolo:** nový volitelný krok `porovnani` (`--proti <ref>`, výchozí `origin/test`; `--jen porovnani`;
  `--ocekavane`), porovnává `<ref>` s pracovní kopií, výsledek v souhrnu kola. Statické kontroly 7 z 7
  (nově `nastroje/test_porovnej_sestaveni.sh`).
- `nastroje/zlata_vs.js` exportuje pomocné funkce (otisky zlaté sady beze změny).
- Návod `podklady/POROVNANI_SESTAVENI.md`; vzor očekávaných rozdílů main × test
  `podklady/porovnani/ocekavane_main_test_2026-11-18.txt`.
- **Testy:** `nastroje/test_porovnej_sestaveni.sh` 16/0 — stejné reference 0 rozdílů; dočasný commit se změněnou
  cenou (v dočasném klonu, do repa nic) → rozdíl v ceně celkem, kód 1; očekávaný rozdíl projde, seznam krytý jen
  jiným polem nebo jinými případy ne; chybné použití kód 2. Pojistka: s porovnáním, které rozdíly nehlásí, 6 FAIL.
- **Upřesnění J. V. 18. 11.:** nástroj je stupeň 1 po dávce (integrace proti testu nebo předchozímu stavu), ne brána
  do main — rozdíly cen main × test ověřuje J. V. sám; výchozí `--proti` zůstává `origin/test`.
- **Ukázka main (6c4bc80, v11.11.1) × test (8462aea, v12.11.7):** 353 kalkulací, 7 shodných, 346 rozdílných —
  jediný vzor `nahled-en` (online náhled anglické nabídky; C1 #582 nadpisy USAZENÍ OCK v EN), cena, řádky, symboly,
  Word ani SoD beze změny. test × integrace v18.11.2: 353/353 shodných.

## v18.11.2 — Sloučení víc zákazníků (VZ #598, etapy E0–E6) do integrace

Integrační větev claude/integrace-vz (cf53aeb) sloučena s integrací v18.11.1 (C9 #608, roadmapa #597).
Funkce je za vypínačem viceZakazniku v Nastavení → Zkušební funkce, výchozí VYP, zapíná jen administrátor
(pokyn J. V.). Všechny etapy prošly revizí poradce; celé kolo s mutacemi po částech bylo zelené na cf53aeb.
Podrobnosti v oddílech v16.11.1–v17.11.2 níže.

## v17.11.2 — VZ-E6 #606: víc zákazníků — rejstřík a Přehled, controlling, příručky, závěr VZ (#598), větev claude/vz-e6

Nad `claude/integrace-vz` `68e5eb8` (v17.11.1: E0–E5b). Vše za vypínačem `viceZakazniku` (výchozí VYP, zapíná jen
administrátor v Nastavení → Zkušební funkce — i po nasazení do testu a main); s VYP a s jedním zákazníkem beze změny.
Zadání `podklady/PROMPT_VZ_E6.md`, návrh § 6, § 8, § 9 (R5, R6).

- **Rejstřík zakázek:** nepovinný klíč `zakaznici: [{ nazev, cislo, stav }]` jen u zakázek s víc zákazníky (řídící
  první, číslo nabídky s písmenem, stav rozpracovaná / odeslaná / prodáno), strop 10 položek a 300 znaků, **bez cen,
  IČO, sídel a kontaktů**; `objednatel` zůstává řídící zákazník. Zakázka s jedním zákazníkem = rejstřík beze změny.
- **Přehled cenových nabídek:** štítek „N zákazníci“ u zákazníka (jen se zapnutou funkcí, názvy v bublině); hledání
  najde zakázku i podle názvu nebo čísla nabídky dalšího zákazníka. **Seznam kalkulací:** varianta se najde i podle
  názvu zákazníka, který na ni ukazuje.
- **Controlling:** zakázka dál jeden řádek s řídícím zákazníkem (po prodeji vítěz); list Popis uvádí počet zákazníků,
  hromadný export sloupec „Zákazníci zakázky“ (jen když ho má některá zakázka). Nic se nepočítá dvakrát (test).
- **Opraveno (otevřený bod E4):** obrazovka krycího listu PRODANÉ sdílené varianty při otevřeném jiném zákazníkovi
  předvyplňovala jeho údaje — teď údaje vítěze, shodně s tiskem (`klVzCtxZak` → `vzTiskKomuUi`).
- **Server hlídá „SoD jen zákazníkovi, kterému odešla nabídka“** (dřív jen brána tisku v prohlížeči): záznam tisku
  `sod` (i jazykové) bez dřívějšího tisku téhož zákazníka v zámku varianty → 400. Mez B228 doplněna (typ záznamu
  píše prohlížeč — podvržený typ server nepozná).
- **Víc šachet × víc zákazníků (R6):** společný harness `netlify/test_vz_vs.mjs` — CN se šachtami pro druhého
  i vlastního zákazníka, tisk a zámek se šachtami, obě poznámky u dealu, oba štítky v rejstříku.
- **Překlady:** VZ do dokumentů nepřidal žádný nový text (jen písmeno v čísle a údaje zákazníka z dat) — slovník beze
  změny; dokumenty EN/DE/FR všech zákazníků hlídá `test_vz_unik.js`.
- **Dokumentace:** příručka obchodníka kapitola **26. Víc zákazníků na jedné zakázce** (3 snímky `k26vz-*`, zakázka
  9106; kapitoly 27–34 přečíslovány i s odkazy), příručka správce A4 „Zkušební funkce: Víc zákazníků na zakázce“
  (vypínač výchozí VYP, kdo smí co, zmrazení po odeslání, razítko „komu“, poznámka a organizace v Pipedrive, obnova
  s VYP), provozní dokumentace (rejstřík, `/api/funkce`, `/api/pd/organizace`); řádky verze příruček v17.11.2.
- **Testy:** `netlify/test_vz_rejstrik.mjs` (nová), `netlify/test_vz_vs.mjs` (nová), `src/test_vz_unik.js` + rejstřík
  a controlling, `src/test_vz_kl_pole.js` + obrazovka KL prodané varianty, `netlify/test_vz_server.mjs` + SoD na
  serveru; mutace „[VZ E6]“ (jádro 2, server 21).
- **Kolo:** `--bez-mutaci` VŠE ZELENÉ (411/0/59, +400 dní 375/0/1, statické 6/6); celé mutace po částech
  jádro 1035/1035 (N = 4), server 1613/1613 (N = 16) — **VŠE ZELENÉ**, 0 přeživších.

**Souhrn VZ (#598, E0–E6):** jedna zakázka s víc zákazníky (řídící v hlavičce, další v `dalsiZakaznici`), nabídky
s písmenem (…9940-B), sdílená nebo vlastní varianta, každý dokument z pohledu zákazníka (`vzPohled`, test úniku
s kanárky), zámek a razítko „komu“ po zákaznících, zmrazení údajů po odeslání, řídící zákazník a Prodáno
u zákazníka (vítěz = řídící), poznámka „Další zákazníci na zakázce“ a organizace vítěze v Pipedrive, rejstřík,
Přehled a controlling. Na J. V.: ruční zkouška scénářů prototypu na testovacím webu se zapnutým vypínačem
(i poznámka a organizace proti simulátoru), nic do ostrého Pipedrive bez jeho pokynu, rozhodnutí o zapnutí na ostrém.

## v17.11.1 — VZ-E4 #603: víc zákazníků — řídící zákazník, Prodáno u zákazníka, krycí list a SoD pro prodaného, větev claude/vz-e4

Nad `claude/integrace-vz` `7c80706` (v16.11.6: E0, E1, E2, E3, E5, E5b). Vše za vypínačem `viceZakazniku`; s VYP
a s jedním zákazníkem beze změny (zlatá sada VZ, stránka znak po znaku jako báze). Zadání `podklady/PROMPT_VZ_E4.md`
+ doplňky z revizí poradce; návrh § 2, § 4, § 7.3, § 7.4. Riziková etapa — před sloučením revize poradce.

- **Ruční výměna řídícího** přepínačem v kartě Zákazníci zakázky (potvrzení: hlavička, řídící varianta, písmena se
  nemění, organizace dealu bez prodeje ne). Smí autor zakázky a administrátor (zakázka z webhooku jen administrátor);
  server z relace a uložené verze 403; u prodané zakázky zhasnuté a server 409. D1: přidat zákazníka a vyměnit
  řídícího v jednom uložení projde (autor).
- **Prodáno u zákazníka** (tlačítko v kartě; Prodáno na krycím listu se u víc zákazníků přesměruje na zákazníka
  podle otevřeného): potvrzení na stránce před → po (řídící zákazník, řídící varianta, hodnota a číslo v dealu,
  organizace dealu, poznámka, věta o kontaktní osobě). V jednom uložení `prodNastav`, `prodano.zakaznik` (id),
  výměna řídícího, `prodRidiciSrovnej`, invariant; neuložený prodej vrátí zakázku přesně do stavu před. Server
  prodá jen zákazníkovi, kterému varianta odešla (409), a vítěze udělá řídícím sám; uložený `prodano.zakaznik`
  drží z uložené verze. Po uložení háček `vzPoProdeji()` → zápis organizace vítěze (E5b `vzPoProdejiPd`).
- **Krycí list a SoD** prodané varianty vždy pro vítěze; SoD jen zákazníkovi, kterému nabídka varianty odešla;
  u sdílené varianty upozornění, že smluvní pole krycího listu jsou společná (odlišné podmínky = vlastní varianta).
- **Doplňky poradce:** prodOciste propustí `prodano.zakaznik` (obnova z otisku, E5b P1); výměna řídícího zafixuje
  vlastníka ručních hodnot KL a zakázka se s něčím odeslaným nevrátí k jednomu zákazníkovi ≠ z1 (tisky bez razítka
  nepřipadnou novému z1); Z1 tiskový pohled nese v krycích listech jen hodnoty svého zákazníka; Z2 doklad
  „odešla nabídka“ i z historie odemčení (písmeno/id se neuvolní, odstranění jen administrátor); Z3 přiznáno v B227.
- **Zámek hlavičky** porovnává výměnu řídícího „u zákazníka“ (údaje se jen stěhují); **webhook** u víc zákazníků
  při neshodě IČO dealu a hlavičky firmu nepřepisuje ani nedoplňuje (návrh § 7.3).
- Controlling beze změny: jeden řádek se zákazníkem v hlavičce (= vítěz), zámek sdílené varianty jednou (test).
- Testy `src/test_vz_prodej.js` (nový), rozšířené `netlify/test_vz_server.mjs`, `netlify/test_vz_webhook.mjs`,
  `src/test_vz_unik.js` (Z1, KL a SoD prodané varianty), `src/test_vz_ui.js`, prohlížeč `overit_vz_prodej.mjs`;
  upravené `overit_vz_tisk.mjs`, `overit_vz_organizace.mjs`, `src/test_vz_kl_pole.js`. Mutace „[VZ E4]“. Meze
  **B227**, **B228** doplněné (bez nového čísla).

## v16.11.6 — VZ-E3 #602: víc zákazníků — zámek po zákaznících, razítko „komu“, platná nabídka, odstranění s odeslanou nabídkou jen administrátor, větev claude/vz-e3

Nad `claude/vz-e2` `cbf5c57`. Vše za vypínačem `viceZakazniku`; zakázka s jedním zákazníkem beze změny (razítko
„komu“ se nezapisuje, náhled tisku znak po znaku stejný). Zadání `podklady/PROMPT_VZ_E3.md`, návrh § 5, § 2a, § 1.1.

- **Razítko „komu“** `zamek.tisky[].zakaznik` { id, pismeno, cislo, objednatel, ico } u každého tisku (Word CN, CN PROJ,
  SoD, náhledy — zákazník z okamžiku, kdy dokument vznikl); `zamek.cislo` zůstává bez písmene (společné všem
  zákazníkům varianty), číslo dokladu s písmenem nese razítko. Server snímek skládá sám, z prohlížeče bere jen id.
- **Stav a platná nabídka** `vzStavNabidky`, `vzPlatna` (počítá se ze zámků; server ji zapisuje dalším zákazníkům
  do `platna` při každém uložení — N6); E5 poznámka dealu teď bere `vzPlatna`.
- **Dotisk** pro zákazníka nese název a IČO ze snímku jeho razítka; razítka ostatních zákazníků se z tiskového
  pohledu vyjmou (D3).
- **Odstranění zákazníka s odeslanou nabídkou jen administrátor** (server z relace a uložené verze 403, obrazovka
  zhasnuté tlačítko s vysvětlením, potvrzení podle prototypu v3_3); razítka a zamčená varianta zůstávají, číslo
  dokladu z razítka (`vzCisloDokladu`); písmeno a id se už nepřidělí.
- **Server (N4, N9, B221):** písmeno a id stávajících zákazníků nejde přepsat, nový zákazník nedostane písmeno
  ani id z razítek, `zalozen` píše server; podvržené razítko se nepřijme.
- **Zmrazení:** název akce a adresa stavby po první odeslané nabídce komukoli; název, sídlo, IČO a DIČ dalšího
  zákazníka po odeslání jemu (kontakt a zástupci volné).
- Testy `src/test_vz_zamek.js`, rozšířené `netlify/test_vz_server.mjs`, `src/test_vz_unik.js`, `src/test_vz_ui.js`,
  prohlížeč `overit_vz_zamek.mjs`; mutace „[VZ E3]“. Meze **B227**, **B228** (i N7 — obnova s VYP).
## v16.11.5 — VZ-E5b #605: Pipedrive — organizace dealu = vítězný zákazník při Prodáno, větev claude/vz-e5b

Nad `claude/integrace-vz` `26f3c26` (E0, E1, E5), sloučena dorevize E0 `b7ec485`. Vše za vypínačem `viceZakazniku`
(výchozí VYP). Zadání `podklady/PROMPT_VZ_E5b.md`, návrh § 7.4, mez **B226**. Revize poradce před sloučením.

- **Nová akce `POST /api/pd/organizace { soubor, akce: 'vitez' }`** (`netlify/lib/pd_org_vitez.mjs`): u prodané zakázky
  s víc zákazníky server najde v Pipedrive organizaci podle IČO vítěze (hledání podle vlastního pole IČ, každý kandidát
  znovu načten a ověřen kontrolní číslicí), jinak ji založí (název a adresa z ARES, při výpadku z hlavičky; DIČ jen když
  pole je; vlastník = vlastník dealu) a přepojí deal (`PATCH` jen `{ org_id }`). Víc shod = nic a seznam názvů.
- **Stavy** `zapsano` (nalezena / založena), `shoda`, `bez-ico`, `vice`, `bez-prava`, `chyba`, `strop` do pole
  `pdOrgVitez`, které píše jen server. Kdo smí: kdo prodal, autor, administrátor (jinak 403); bez práva Pipedrive
  `bez-prava`. Neprodaná zakázka, jeden zákazník a VYP: 409. Limity 2,5 s / volání, 9 s / akce, 10 pokusů / h na deal,
  20 / h na uživatele; opakování po selhání `PATCH` nezaloží druhou organizaci.
- **Kontaktní osoba dealu se nemění** (rozhodnutí J. V.): po zápisu upozornění „Doplňte v Pipedrive kontaktní osobu
  vítězného zákazníka před posunem dealu na Vyhráno.“ u řádku Stav Pipedrive a v kartě Zákazníci zakázky, v protokolu
  zakázky jednou na zápis.
- **Obrazovka:** při jiném stavu „Organizace dealu se nepřepsala“ s důvodem a tlačítkem **„Zkusit zápis znovu“**.
  Volání po uložení prodeje je připravené jako `vzPoProdejiPd(zak)` — zapojí ho háček E4 (#603).
- **Simulátor Pipedrive:** hledání organizací, `POST /api/v2/organizations`, `PATCH` dealu s `org_id`.
- Testy `netlify/test_vz_organizace.mjs`, `overit_vz_organizace.mjs`; 21 mutací „[VZ E5b]“.
- Zápis ceny prodeje do dealu sem nepatří (#597).

## v16.11.4 — VZ-E2 #601: víc zákazníků — čísla s písmenem, tisk z pohledu zákazníka, zábrany tisku, test úniku, větev claude/vz-e2

Nad `claude/vz-e0` `e29f2b1` (E0). Vše za vypínačem `viceZakazniku`; zakázka s jedním zákazníkem tiskne bajt po bajtu
jako dnes (zlatá sada (e1): `vzTiskPohled` vrací týž objekt). Zadání `podklady/PROMPT_VZ_E2.md`, návrh § 3, § 4, § 9.

- **Čísla s písmenem** (`…9940`, `…9940-B`, `…9940.2-B`): `cisloSVariantou` a `variantaCislo` podle pohledu zákazníka,
  `zamekCisloZakladSedi` přijme `-P`, `sodCisloNavrh` písmeno zachová, název krycího listu s písmenem, nedopsaná předloha
  písmeno nedostane; `zakazkaDuplicita` porovnává bez písmene. **Webhook** najde podle čísla dealu s písmenem tutéž
  zakázku (jen když ji zákazník s tím písmenem má; jinak jako dřív).
- **Jediný vstup dokumentů `vzTiskPohled`** (jen varianty zákazníka; další zákazník má odvozené `v.zakaznik`) přes
  `src/ui/vz_tisk_ui.js` u Word CN, CN PROJ, SoD, plné moci, krycích listů (tisk i Word), náhledů nabídky
  a podkladů, porovnání variant a detailu položek, technické specifikace a živého náhledu karty CN; pojistka
  `vzTiskHlidej` v `dokumentVygeneruj`.
- **Zábrany tisku** `vzTiskZabrana` (brána `dokumentZabrana`; pravidlo v katalogu kontrol až s novým vydáním manuálu — E6): cizí varianta, název
  nebo IČO jiného zákazníka ve sdíleném tištěném textu či názvu varianty, PROJ jen pro řídícího (R5), vypnutá funkce
  jen řídící. **Pruh** „Náhled a tisk platí pro zákazníka X — nabídka …-B“ v kartě CN (jen 2+).
- **Statická kontrola** `nastroje/kontrola_vz_unik.sh` (s pojistkou) v kole — statické kontroly teď 6.
- **Revize poradce (U1–U6):** ruční pole zákazníka krycího listu sdílené varianty a snímek zámku jen vlastníkovi
  (podle id zákazníka, ne písmene); pojistka i v `nabidkaData` / `kryciData` / `nabidkaProjData`; webhook
  „…9940.2-B“; nevyplněná místa SoD nad pohledem; B224 heuristika. Test `src/test_vz_kl_pole.js`.
- Testy `src/test_vz_unik.js` (kanárky), `src/test_vz_cisla.js`, `src/test_vz_tisk_vstupy.js`, zlatá sada (e),
  `netlify/test_vz_webhook.mjs`, prohlížeč `overit_vz_tisk.mjs`; mutace „[VZ E2]“. Meze **B223**, **B224**.
## v16.11.3 — VZ-E1 #600: víc zákazníků — obrazovka (tlačítko, formulář s ARES a databází, přepínač, karta, odstranění), větev claude/vz-e1

Nad `claude/vz-e0` `e29f2b1` (v16.11.1). Výpočet ani dokumenty se nemění; vše za vypínačem `viceZakazniku` (výchozí VYP).
S VYP a jedním zákazníkem je obrazovka znak po znaku jako v16.11.1; se ZAP a jedním zákazníkem navíc jen tlačítko.
Zadání `podklady/PROMPT_VZ_E1.md`, návrh § 2a, § 6, § 8, prototyp v5.

- **Tlačítko „Přidat zákazníka“** vedle popisku Zákazník (stejná výška řádku, pole se zúží, nejméně 110 px) — jen ZAP,
  ne v režimu jen ke čtení, v náhledu ani u prodané zakázky.
- **Formulář „Nový zákazník na zakázce“** přes celou šířku hlavičky: Zákazník (našeptávač), Sídlo, Kontaktní osoba,
  IČO, DIČ, „Vybrat z databáze zákazníků“ a „🔎 Najít firmu v ARES“ (tentýž panel jako v hlavičce, sloupec „Ve formuláři
  teď“, převzetí až po potvrzení), volba stejná / vlastní varianta, Přidat zhasnuté bez názvu, Zrušit nic nemění.
- **ARES a databáze zákazníků zobecněné na cíl** (`aresCil` v `ares_ui.js`, `zakazniciCil` v `zakaznici_ui.js`):
  hlavička OCK/PROJ, karta zákazníka, formulář a otevřený další zákazník — žádná kopie panelu; hlavička beze změny.
- **Od 2. zákazníka** přepínač zákazníků nad polem Zákazník (★ řídící, písmeno, „+“) a karta **„Zákazníci zakázky“**
  pod hlavičkou Kalkulace OCK a v Přehledu cenových nabídek (řídící, zákazník + IČO, číslo, varianta, stav, cena,
  Náhled, Vlastní varianta, Odstranit; Tisk CN, Prodáno a změna řídícího zhasnuté pro E2/E4). Pole Zákazník, Kontaktní
  osoba, IČO, ARES a databáze pracují s otevřeným zákazníkem (`vzCesta`), otevření zákazníka otevře jeho variantu.
- **Odstranit** s potvrzením na stránce (sdílená varianta zůstává; vlastní neodeslaná smazat / ponechat; návrat do
  standardního pohledu). Řídícího, prodaného a zákazníka s odeslanou nabídkou E1 odstranit nedovolí.
- **VYP + zakázka s víc zákazníky:** karta a přepínač jen ke čtení s větou „funkce je vypnutá“, zápis odmítnut (R21).
- Sloupec Zákazník v „Kalkulace v zakázce“ u 2+ zákazníků odvozený a jen ke čtení; Zpět / Znovu i neuložené změny
  přes historii zakázky. Mez **B221**. Testy `src/test_vz_ui.js`, `overit_vz_zadani.mjs`, případ v `overit_xss.mjs`;
  mutace „[VZ E1]“.
## v16.11.2 — VZ-E5 #604: poznámka dealu „Další zákazníci na zakázce“ v Pipedrive, suchý běh, větev claude/vz-e5

Nad `claude/vz-e0` `e29f2b1` (v16.11.1). Vše za vypínačem `viceZakazniku`; s VYP a u zakázky s jedním zákazníkem
beze změny. Zadání `podklady/PROMPT_VZ_E5.md`, návrh § 7.1–7.2. Do Pipedrive jen simulátor.

- **Zobecněná poznámka dealu** (`netlify/lib/pd_poznamka.mjs`): „druh poznámky“ (pole, úvod, text, rozpoznání,
  klíč stropu). Poznámka šachet (#588) pod dnešními jmény a s dnešním chováním; nový druh **další zákazníci**
  (pole `pdPoznamkaZakaznici` psané jen serverem, strop `strop:poznamka-zakaznici:deal:<id>`). Poznámka jednoho
  druhu nikdy nepřepíše poznámku druhého.
- **Text** (`src/vz_poznamka.js`, týž kód v prohlížeči i na serveru): za každého dalšího zákazníka název a poslední
  odeslaná nabídka (číslo, den, cena bez DPH ze zmrazeného zámku), „nabídka zatím neodeslána (<číslo>)“, „připravuje
  se nová <číslo>“, po prodeji „— neprodáno“; řádky `<br>`, escapováno, strop 2 000 znaků; po odstranění posledního
  dalšího zákazníka „… žádní — nabídka <číslo>“. Bez kontaktů, IČO a slev.
- **Uložení zakázky** zapisuje obě poznámky ve společném rozpočtu 6 s (šachty první), jedno třetí čtení; odpověď
  nese stav `pdPoznamkaZakaznici` a varování.
- **Suchý běh** ukazuje řádek „Poznámka dealu — další zákazníci“ se stejným textem (patch dealu beze změny).
- Mez **B225**. Testy `netlify/test_vz_poznamka.mjs`, `netlify/test_vz_nanecisto.mjs`; mutace „[VZ E5]“; 9 zadání
  mutací „[VSD]“ přepsáno na zobecněný kód (stejný záměr a sada).

## v16.11.1 — VZ-E0 #599: víc zákazníků na zakázce — vypínač, jádro, import, serverová kontrola tvaru, větev claude/vz-e0

Nad `claude/integrace-vz` `77e36e0` (v12.11.7 + návrh VZ v3). Souhrn VZ je roadmapa #598 (etapy E0 #599 … E6 #606).
Výpočet, dokumenty ani obrazovka (kromě Nastavení → Zkušební funkce) se nemění; vše za vypínačem `viceZakazniku`
(výchozí VYP, zapíná jen administrátor). Návrh `podklady/NAVRH_VICE_ZAKAZNIKU.md` v3, zadání `PROMPT_VZ_E0.md`.

- **Vypínač `viceZakazniku`** v `/api/funkce` (`FUNKCE_ZNAME`; POST přijme kterýkoli známý vypínač, neuvedený
  zůstává), druhý vypínač v Nastavení → Zkušební funkce, v prohlížeči `viceZakaznikuZapnuto()`.
- **Jádro `src/vice_zakazniku.js`** (CORE za `zamek.js`, i na serveru): `vzRidici` + `dalsiZakaznici[]` vzniknou
  přidáním druhého zákazníka a zmizí s posledním dalším; `vzPridej` (sdílená nebo vlastní varianta =
  `klonujVariantu`), `vzOdstran` (řídícího a prodaného odmítne, vlastní nezamčenou variantu smaže na přání),
  `vzPismenoDalsi` / `vzIdDalsi` (první volné za nejvyšším i z razítek `zamek.tisky[].zakaznik`, strop Z),
  `vzVymenRidiciho` (hlavička ↔ položka, `nastavRidici`, otisky webhooku polí firmy pryč), `vzSrovnej`
  (invariant řídící varianty), `vzPohled` (kopie bez ostatních zákazníků + `vzPohledZakaznika`),
  `vzTvarProblemy`, `vzOcisti`, `vzPlatnaDrz`.
- **Import** očistí tvar (neznámé klíče pryč, jeden zákazník = žádné klíče, vadný tvar = klíče pryč a nevýčtové
  `vzZahozeno`); **duplikace** zakázky další zákazníky nepřenáší.
- **Server** (`vzServerKontrola`): s VYP změna zákazníků proti uložené verzi 400, se ZAP vadný tvar 400, `platna`
  jen ze serveru, invariant srovná. Mez **B220** (co E0 ještě nehlídá: práva a razítka — E3, E4).
- Testy `src/test_vz_model.js`, `netlify/test_vz_server.mjs`, zlatá sada `src/test_vz_zlata.js`; mutace „[VZ E0]“.
- Revize Fable: výměna řídícího přepíše i firmu v hlavičce PROJ (N1); zákazník se smazanou variantou se při
  importu nezahodí, ukáže na řídící variantu (N2); pohled zákazníka nese jen jeho varianty (N3); výměna odmítne
  řídícího bez názvu nebo s příliš dlouhým údajem (N5); první řídící je na serveru vždy z1 bez písmena (N9).
## v18.11.1 — C9 #608: prohlížečové harnessy pod zátěží čekají na stav stránky, limity z `KNG_HARNESS_TIMEOUT_MS`, větev claude/c9-harnessy

Nad `8462aea` (test v12.11.7). Kód aplikace beze změny — jen harnessy a nástroj. Verzi přečísluje koordinace.

- **Problém (kolo 48):** `overit_klon_tisk.mjs` (`cekej` ř. 165 → `klikniProdano`) a `overit_kryci_cislo_sod.mjs`
  (TimeoutError) vypršely při souběhu s jinými prohlížečovými běhy; samostatně prošly 53/0 a 28/0. Pevné pauzy
  (`waitForTimeout`), pevný limit uložení 15 s a výchozí limity Playwrightu (navigace 30 s) pod zátěží nestačí.
- **`nastroje/harness_cekani.js`:** jedna konstanta `KNG_HARNESS_TIMEOUT_MS` (celé kladné číslo v ms, výchozí 15000;
  neplatná hodnota = chyba, nikdy tiché výchozí). Limity jsou násobky: akce nad prvky 2× (dřívějších 30 s), uložení
  2×, navigace a start aplikace 4×, spuštění prohlížeče 12× (dřívějších 180 s), krok hlídače 8× a celý běh 80×
  (dřívějších 120 s a 20 min). `sledujAkce` obalí asynchronní akce aplikace počítadlem, `cekejNaKlid` čeká, až žádná
  neběží a neběží uložení (`ONLINE_STAV.ukladaBeh`, `ZAKULO_STAV.uklada`).
- **`overit_klon_tisk.mjs`:** start čeká na `ONLINE_STAV.sondaHotova`; po změně typu šachty, Prodáno, tisku klonu
  a přepnutí záložky čeká na klid stránky (nabídka klonu `zamekUpozorni`, `prodejUiProdej`, `zakUlozUI`,
  `onlineUloz`, `onlineNactiRejstrik`) místo pauz 100–400 ms.
- **`overit_kryci_cislo_sod.mjs`:** start čeká na načtenou aplikaci (místo 700 ms), zápis čísla SoD na hodnotu
  v modelu nebo otevřený dialog, ↺ na smazanou ruční hodnotu, zavření dialogu na jeho zmizení. `modalText()` dřív
  `locator.innerText()` na neexistujícím dialogu čekal plných 30 s (2× za běh, i u prošlé kontroly) — běh 67 s → 4 s.
- **`overit_prodano_zamek.mjs`** (jediný další harness se stejnou vadou — `klikni`: pauza 300 ms + pevných 15 s na
  uložení + 300 ms): totéž čekání na klid, start po načtení i po F5. Ostatní `overit_*.mjs` beze změny.
- **Testy:** `src/test_harness_cekani.js` 32/0 (konstanta, násobky, neplatné hodnoty, počítadlo akcí, klid stránky,
  harnessy C9 bez `waitForTimeout` a pevných limitů); nad `8462aea` chybí modul (0/1) a s modulem 8 FAIL.
  Samostatně: klon 53/0, krycí list 28/0, prodáno 51/0. **Souběh** (6 harnessů najednou na 4 jádrech: tři upravené
  + `overit_online`, `overit_lista`, `overit_schvalovani`): upravené harnessy zelené ve 3 kolech ze 3; v posledním
  kole s `ADMIN_EMAIL` vše 53/0, 28/0, 51/0, 276/0, 255/0, 68/0 (dvě úvodní kola se nepočítají: během nich se
  přepsal `verze.txt` a aplikace zakryla stránku překryvem „jiná verze“; `overit_online` bez `ADMIN_EMAIL` padá i samostatně).
  **Pojistky** (umělá zátěž preloadem: zpoždění odpovědi `POST /api/zakazky` o 16 s; zpomalení CPU stránky přes CDP):
  klon — původní `FAIL … page.waitForFunction: Timeout 15000ms exceeded at cekej (ř. 165) at tiskniKlon`, nový 53/0;
  prodáno — původní tentýž timeout v `klikni` (ř. 148) po 6 kontrolách, nový 51/0; krycí list při 60× zpomalení —
  původní `page.goto: Timeout 30000ms exceeded` (TimeoutError), nový 28/0. Při 100× nestačí ani 60 s navigace —
  pomůže `KNG_HARNESS_TIMEOUT_MS` (původní kód limit zvýšit neuměl): s `KNG_HARNESS_TIMEOUT_MS=60000` nový 28/0.
- **Kolo `--bez-mutaci` (ADMIN_EMAIL nastavený):** VŠE ZELENÉ — sady 442 prošlo, 0 selhalo, 7 přeskočeno (firemní
  podklady, test.js), hodiny +400 dní 359/0, statické kontroly 5/5; 34 min 54 s. Playwright se v kontejneru načetl
  (symlink `node_modules/playwright` na globální instalaci, v `.gitignore`).

## v12.11.7 — K40c #581: vazba z webhooku Pipedrive, firma z ARES na serveru, „Opravit firmu v Pipedrive“, větev claude/k40c-webhook

Nad `1a08186` (integrace v12.11.3), sloučeno s integrací `4acda93` (v12.11.6: VSD, C2+C3, C5). Výpočet ceny beze změny. Rozhodnutí J. V.
11. 11. 2026 (`podklady/PROMPT_K40_OPRAVY_v3.md`, prototyp v4); do ostrého Pipedrive ani do ARES se ze sezení nevolalo.

- **Vazba z webhooku (K40-W1):** webhook dál hned doplní hlavičku a krycí list a zapíše odkaz do dealu; navázání
  existující kalkulace zapíše do protokolu zakázky (`kdo: pipedrive-webhook`, jen názvy polí) a do
  `zak.pdVazbaWebhook` (`stav: 'ceka'`). Při otevření žlutý pruh nad hlavičkou (i u zamčené, prodané a jen ke
  čtení): **V pořádku** (každý), **Zrušit vazbu** (autor zakázky a administrátor, ověřuje server), **Vazba je
  chybná** (ostatní; štítek „vazba nahlášena“ v Přehledu pro autora a administrátora). Nová funkce
  `POST /api/pd/vazba`.
- **Zrušení = pojistka proti cizímu dealu:** smaže `pdDealId`, `pdStav`, `pdZadani` a index, deal přidá do
  `pdDealyOdmitnute` (strop 50) — další webhook dostane 409 dřív, než cokoli zapíše nebo se zeptá ARES; z dealu
  smaže **náš** odkaz (cizí hodnota zůstane, chyba Pipedrive zrušení nezastaví). Doplněné údaje se nevracejí.
  Obě pole píše jen server (uložení i obnova ze souboru je berou z uložené verze).
- **ARES ze serveru** (`netlify/lib/ares_server.mjs`, B208): zákazník, sídlo, IČO a DIČ z ARES podle IČO
  organizace dealu (kontakt, adresa stavby, název akce a termín dál z dealu), jen při nové vazbě nebo změně IČO,
  nikdy u zmrazené hlavičky. Pevná adresa, kontrolní číslice, 3 s, jeden pokus, strop 200 kB, odpověď jako
  nedůvěryhodný vstup (shodné IČO, řídicí znaky, délky, tvar DIČ). Výpadek webhook neshodí — firma z dealu
  a varování. Pravidlo přepisu beze změny (prázdné pole nebo hodnota z minulého webhooku).
- **Opravit firmu v Pipedrive** (`POST /api/pd/organizace`, B209): náhled „v Pipedrive je × podle ARES bude“
  a zápis jen potvrzených lišících se polí (název, adresa, DIČ); autor zakázky a administrátor s právem
  Pipedrive; jen při shodě IČO organizace dealu a hlavičky uložené zakázky (jinak 409 bez ARES i PATCH);
  organizace musí patřit dealu zakázky. DIČ organizace v účtu není (`POLE_ORGANIZACE.dic`, nezakládá se) —
  dialog řekne, že se přeskočí. Simulátor umí PATCH organizace.
- **C4:** deal zakázky smí měnit i autor u zakázky, kterou sám založil (u zakázky z webhooku a zakázky bez autora
  dál jen administrátor). Ručně znovu zadaný odmítnutý deal ze seznamu odmítnutých vypadne.
- **Revize Fable (N1–N8):** po výpadku ARES se další doručení zeptá znovu (otisk se neukládá); vazba z doby před
  K40c dostane stav „webhook“ (bez čekání); odkaz v dealu se maže až po zápisu zrušení; opakované „Vazba je
  chybná“ → 409; `test_prava.mjs` samostatně bez ADMIN_EMAIL. **Pozor po nasazení:** první doručení webhooku
  u vazby starší než K40c může pole, která dřív doplnil webhook z dealu (zákazník, IČO), nahradit úředními
  údaji téže firmy z ARES. Tvar zápisu do Pipedrive je ověřený jen proti simulátoru — před ostrým použitím
  zkušební zápis na testu s tokenem Pipedrive nad dealem TEST.
- **Meze:** B208, B209, úprava oddílu PW #553 (zápisy do CRM, vazba, odmítnuté dealy). Příručka a tabulka
  funkcí v `manual/`. Mapa polí verze 4 (přehled ukazuje DIČ organizace jako chybějící).
- **Testy:** nový `netlify/test_k40c_webhook.mjs` (na bázi selže — moduly neexistují), `overit_xss.mjs` oddíl
  K40c (otrávené číslo, nahlášení, názvy z ARES i Pipedrive v dialogu, tlačítka podle role), úpravy
  `test_553_webhook.mjs` (mock ARES), `test_prava.mjs` (dvě nové funkce v matici, C4 autor),
  `test_pd_simulator.mjs` a `test_pd_mapa_prehled.mjs` (DIČ organizace). Mutace `[K40c]` (25), `--kontrola`
  obou sad čistá (posunutá zadání #447 C4 a #509).

## v12.11.6 — C2 #583 SoD realizace v5 se šachtami a C3 #584 tečky „……" místo nevyplněných symbolů smlouvy, větev claude/c23-sod-v5

Nad `aa445a1` (integrace = test v11.11.1). Rozhodnutí J. V. 11. 11. 2026 (B0.4, B0.5) a doplněk téhož dne (tečky
i v plné moci, bez kontroly). Verzi přečísluje koordinace. Na webech, Disku ani v Pipedrive nic.

- **SoD realizace v5 (C2):** nástroj `node nastroje/vyrob_sablony.js --sod-real-v5` vyrobí z revidovaných v4
  CZ/EN/DE/FR šablonu v5 = v4 + samostatný odstavec `{{SACHTY_SOD_PREDMET}}` pod popisem předmětu (čl. II)
  a `{{SACHTY_SOD_ROZPIS}}` pod cenou dle nabídky (čl. V; celková cena zůstává první). Odstavce nesou jen symbol
  — nic k překladu. U jedné šachty zmizí (Word = v4 znak po znaku), u víc šachet předmět vyjmenuje varianty
  a kusy, rozpis má odstavec na variantu. Podklad `podklady/SABLONA_SOD_REALIZACE_V5_11_11.md`.
- **Stará šablona u víc šachet jen upozorní** (věta pod tlačítkem, hláška, kontrola `vsSablonaSod`), tisk projde.
- **Oprava (VS-E4):** generátor mazal v každém dokumentu odstavce se symbolem `SACHTY_*` mimo smyčku CN —
  i `{{SACHTY_SOD_*}}`, takže by se šachty do Wordu smlouvy nedostaly nikdy. Filtr je jen na symboly smyčky CN.
- **Tečky (C3):** SoD realizace, SoD projekce i plná moc — každé místo, které šablona má a zakázka nevyplnila
  (chybí nebo je prázdné), dostane „……" místo `{{…}}`. Náhrada je poslední krok generátoru (volba `nevyplnene`,
  výchozí vypnuto): co má zmizet (rozpis bez příplatků, pokuta „0", šachty u jedné šachty, nenabízené činnosti
  SoD PROJ), zmizí dál. Pokuta s vlastním zněním bez procenta = tečky a položka výpisu. Nabídky beze změny.
- **Kontrola před tiskem SoD** (`sodNevyplneno`, `sodProjNevyplneno`): vyjmenuje chybějící údaje lidsky
  („IČO objednatele, termín montáže od …"), jen upozornění; po tisku věta „Ve smlouvě zůstalo N míst
  k doplnění …". Seznam = týž `sodNevyplnene` jako tečky. Záznam tisku (zámek) beze změny.
- Testy: `src/test_sod_v5.js`, `src/test_sod_tecky.js`, `src/test_vs_kontroly.js` G; očekávání teček
  v `src/test_sod_proj_cislo.js`, počet pravidel 51; mutace [C2] 8/8, [C3] 9/9.
## v12.11.5 — VSD: upozornění vsTvar (#586), harness lišty K43-T1 (#587), poznámka šachet do Pipedrive (#588) po revizi Fable, větev claude/vsd-drobnosti

Nad `aa445a1`, sloučena integrace `1a08186` (v12.11.3 s K40b a C1). Verzi přečísluje koordinace. Výpočet ceny
beze změny (zlatá sada 319/319); s vypnutým vypínačem víc šachet se nic nemění. Na webech, Disku ani v ostrém
Pipedrive nic.

- **#586 vsTvar (K47-I3)** — nové pravidlo kontrol před nabídkou (`src/kontroly.js`, mezi vsModel1 a vsSablona):
  víc než 10 variant šachet, počet kusů mimo 1–20 (i 0, 1,5 nebo text), název nad 80 znaků nebo jiný neplatný
  tvar šachet ohlásí **upozornění** dřív, než uložení skončí chybou. Ptá se `vsTvarProblemy` — tatáž funkce jako
  server; čte surová data varianty (`ctx.ockSurova` z UI). S vypnutou funkcí víc šachet mlčí. Pravidel kontrol
  je 49 (test_kontroly, overit_lista, `manual_vypocet/cisla_vydani.json`).
- **#587 K43-T1** — `overit_lista_cekani.mjs` čeká na stav aplikace (ceník nasazený, lišta v DOM, přihlášení),
  ne pevný čas z Node; meze měří od události ve stránce (odpověď `/api/program`, začátek ověřování `overujeOd`,
  klik). Selhání se nepodařilo zopakovat — oprava je preventivní, doložená jen pojistkou (lišta hned = 22/10).
- **#588 Poznámka dealu se seznamem šachet** (doplněk J. V. 11. 11., upraveno po revizi Fable 12. 11.): uložení
  zakázky se zapnutým vypínačem víc šachet, s dealem a řídící variantou s víc šachtami zapíše „Šachty v nabídce:
  2 varianty šachet, celkem 3 ks (Výtah A 1 ks, Výtah B 2 ks) — nabídka <číslo>“ do **jedné poznámky u dealu**
  (`netlify/lib/pd_poznamka.mjs`). Jen s právem `crm.pipedrive` (jinak stav `bez-prava`). Id v serverem psaném poli
  `pdPoznamkaSachty`; bez id se nejdřív hledá vlastní poznámka dealu podle značky čísla zakázky (žádné množení).
  Po návratu z Pipedrive třetí čtení zakázky (kolize = 409). Každé volání nejvýš 2,5 s, celý zápis 6 s, jeden
  pokus, strop 20 pokusů/h na deal; výpadek uložení nezastaví. Přechod na jednu šachtu poznámku nemaže, upraví ji
  na „1 šachta“. Simulátor Pipedrive umí `/v1/notes` (i seznam podle dealu a scénář „visí“). Mez **B217**.
- Testy: `src/test_vs_kontroly.js` 40/0 (nad bází 17 FAIL), `netlify/test_vsd_pd_poznamka.mjs` 49/0 (jen
  simulátor), `netlify/test_vs_e5_pd.mjs` 9/0; mutace jádra [VSD] 4/4, serveru [VSD] viz PREDAVKA.

## v12.11.4 — C5 #585: nástroj obnovy testovací sady zakázek TEST do testovací databáze, větev claude/c5-test-sada

Nad `aa445a1` (integrace = test v11.11.1). Verzi přečísluje koordinace. **Kód aplikace a serveru se nemění.**
Rozhodnutí J. V. B0.9 (11. 11. 2026): TEST zakázky kol K28/K29/K36, které od 2.–3. 11. chybí v testovací databázi
(K39-I1), obnoví sám nástrojem. Před sloučením revize poradce (Fable) nad celým diffem. Nástroj se nikomu nedává
ke spuštění před revizí. Na webech, Disku ani v Pipedrive nic. Sezení nástroj proti žádnému webu nespustilo.

- **Nové:** `nastroje/test_sada_obnov.mjs` (obal: přepínače, soubor .json/.json.gz, klávesnice) a
  `nastroje/test_sada_jadro.mjs` (rozhodování v čistých funkcích, `fetch` se předává). Ze souboru exportu
  (`--export`, soubor od testovacího sezení) nebo z kopie zálohy z Disku (`--zaloha`, vybere jen TEST) založí
  zakázky `TEST - …` přes `POST /api/zakazky` jako administrátor. Návod pro J. V.:
  `podklady/NAVOD_TEST_SADA_OBNOVA.md`.
- **Pojistky (meze B215–B216):**
  - Cíl jen `https://testengscalc.netlify.app` a místní adresy. Ostrý web (sdílená `pdSimulatorOstryWeb`
    a `schaftscalc`) odmítne dřív, než se zeptá na heslo.
  - `/api/zdravi` musí hlásit `test` před přihlášením, po něm a těsně před zápisem. Přesměrování nenásleduje.
  - Jen role Administrátor a jen pět dvojic metoda + cesta.
  - Jen zakázky, jejichž číslo, čísla variant, zámků a PROJ začínají `TEST`. Jediná cizí zakázka
    v exportu znamená, že se nezapíše nic.
  - Výchozí běh je náhled. Zapisuje až po `--zapsat` a napsaném `OBNOVIT`.
  - Existující zakázku přeskočí. Vždy posílá `ocekavaneRazitko: ''`, nikdy `prepsat`. Strop 4 MB hlídá předem.
  - Po zápisu zakázku přečte zpět a porovná číslo, varianty, zámky (číslo, typ, čas) a kanonický otisk dat
    variant. Data nemění.
  - Výpis nese jen čísla, počty a stav.
- **Zjištění P5 (místní server):** odeslaná, prodaná, s tiskem SoD i víc šachet (se zapnutou funkcí) projdou
  beze změny. Zámek a autor z exportu zůstanou. Server razí jen `sleva.role` z relace, nástroj ho vědomě
  nepočítá za rozdíl.
  - Starý zámek bez značky „číslo z papíru“ (před #320) server běžným uložením odmítne (409). Nástroj ho jen
    vypíše.
  - Víc šachet s vypnutou funkcí: 409, vypíše se.
  - Odhlášení nástroje ruší všechny relace účtu (B6), tedy i přihlášení v prohlížeči. Stojí v návodu.
- **Revize poradce (12. 11.), opraveno:**
  - **B1:** heslo se v terminálu zobrazovalo. Readline s terminálem opakoval znaky a `rl.pause()` ho
    neodpojil. Readline teď žije jen po dobu jedné otázky a heslo se čte bez něj. Totéž platilo pro
    `nastroje/migrace_znacky.mjs`, opraveno stejně. Test v pseudo-terminálu (`script`).
  - **B2:** po K40b server odmítne prodej starší než 7 dní (razítko přijetí zámku = dnes). Nástroj data
    nemění, v souhrnu vypíše „ODMÍTNUTÉ ZAKÁZKY“ s doporučením „Obnovit ze zálohy“ v aplikaci. Návod to říká
    předem (2a).
  - Upozornění na odhlášení před dotazem na heslo. Čtení zpět je v try/catch, takže se souhrn vypíše
    i při výpadku.
- **Testy:** `netlify/test_c5_test_sada.mjs` 131/0 (původně 121). Proti skutečným serverovým funkcím nad pamětí ověřuje
  cíl, zdraví, roli, jen TEST, náhled, nic se nepřepíše (i souběh 409), zámky, prodej, SoD, víc šachet,
  volání, výpis a obal z příkazové řádky proti místnímu HTTP serveru. Mutace „[C5]“ 23 v `netlify/mutace.mjs`,
  sada v `SADY`. `.gitignore`: `test_sada_*.json*`, `otisk_*.json*`.
## v12.11.3 — C1 #582: šablona CN v17 CZ/EN/DE/FR ke zveřejnění, jednotné nadpisy USAZENÍ OCK (DE, EN), větev claude/c1-cn-v17

Nad `aa445a1` (integrace = test v11.11.1). Verzi přečísluje koordinace. Výpočet ceny beze změny; na webech, Disku
ani v Pipedrive nic. Rozhodnutí J. V. 11. 11. 2026 B0.2, B0.3 a doplněk (EN).

- **Slovník** (`preklad.js`): nadpisy řádků usazení DE jednotně „POSITIONIERUNG DER SCHACHTKONSTRUKTION – …“,
  EN „SHAFT STRUCTURE POSITION – …“ (půlčtverčík s mezerami) u čelní, bočních a zadní stěny i u hesla
  „USAZENÍ ZADNÍ STĚNY OCK“; FR beze změny. Projeví se i v online nabídce a specifikaci EN/DE.
- **Nástroj šablon** (`nastroje/vyrob_sablony.js`): nový režim `--cn-usazeni` opraví nadpisy ve zveřejněné
  v16 DE a EN (tvrdé kontroly: každý řádek právě jednou se starým nebo novým zněním, symboly před = po, XML
  bez vad, ostatní text znak po znaku; idempotentní). `--cn-v17` vyrábí jazykové v17 **přímo ze zveřejněné
  jazykové v16** (kotva pruhu v jazyce souboru) a ověří text v17 bez smyčky = v16; strojový překlad z CZ jen
  jako záloha s upozorněním (dřív ztrácel ruční znění, např. „LIFT SHAFT“ → „shaft“).
- **Ověření nad firemními v16** (Disk, 10. 11. 2026): jedna šachta Word z v17 = Word z v16 v 1276/1276
  (319 scénářů zlaté sady × CZ/EN/DE/FR), víc šachet 20/20, nepřeložený text žádný nový (jen „IČ:“ v zápatí
  jako ve v16). Podklad a návod pro J. V.: `podklady/SABLONA_CN_V17_11_11.md`.
- **Testy:** nový `src/test_cn_usazeni.js` (32), `src/test_vs_docx_v17.js` +18 (F: v17 z jazykové v16; fixtura
  doplněna o řádky ČELNÍ a ZADNÍ), `src/test_preklad.js` +25; mutace [C1] 8/8 chycené. Zlaté otisky
  (`src/test_vs_zlata.json`, `src/test_560_zlata.json`) přegenerovány na pokyn koordinace: změnil se jen klíč
  `nahled-en` (anglický náhled s novými nadpisy) — se starým EN zněním těchto hesel dají skripty původní
  JSON bajt po bajtu.
- **Příručka správce A5:** postup v17 ze všech čtyř v16, oprava nadpisů v16 DE/EN, kontrola slovníku.
## v12.11.2 — K40b #580: dolní mez data prodeje z razítka přijetí zámku serverem (K40-S1, K40-N3), levná diagnostika rozdílu zámku (K40-S2), větev claude/k40b

Nad `c664c9e` (integrace v11.11.1). Souběžně s K40a (#579); verzi přečísluje koordinace. Cena se nemění —
`vypocet()` beze změny, zlatá sada víc šachet 319/319 a zlatá sada můstků beze změny otisků. Na webech, Disku ani
v Pipedrive nic. Podklady: `podklady/PROMPT_K40_OPRAVY.md`, `…_v2.md` (přednost), `K40_POSUDEK_FABLE.md`;
rozhodnutí J. V. 4. 11. (S1, N3) a 11. 11. 2026 (3a, 4a).

- **K40-S1 — razítko přijetí zámku serverem (`zamek.prijato`).** Server ho zapíše při prvním přijetí nového
  zámku (příchozí hodnotu zahodí) a vrací v odpovědi uložení (`zamkyPrijato: { <id varianty>: <ISO> }`);
  prohlížeč si ho dopíše do místní kopie zámku (`onlinePrijatoZeServeru`). Pole není v klíči zámku (starší klient
  ukládá bez 409), u uloženého zámku ho drží `uloZamekRazitkaDrz`. `prodServer` ho bere z uložené verze, u nového
  zámku v témže požadavku čas serveru, nikdy z příchozích dat; `prodJedinaZmena` ho při porovnání vynechá.
- **Dolní mez data prodeje** `max(den(kdy), den(prijato − 7 dní))` (`prodDatumMez`, `PROD_PRIJATO_TOLERANCE_DNI`)
  — touž funkcí pole data v kartě Prodáno i server. Datum mezi dnem odeslání a mezí smí zapsat jen **vedoucí nebo
  administrátor s důvodem** (dotaz v kartě Prodej; důvod do historie prodeje, bez řídicích znaků, strop 500
  znaků); obchodník 400 i s důvodem; pod den odeslání nikdo. Zámek bez razítka (uložený před opravou) má mez
  z `kdy` jako dřív. Pokus kola 40 (nová zakázka se zámkem i prodejem −300 dní → 200) dnes končí 400.
- **K40-N3:** mez nejvýš dnes (Praha) — tisk 23:55 s hodinami 6 min napřed dával mez = zítřek.
- **Obnova:** z otisku se razítko přebírá, ze souboru se zahodí (otázka 3a) — zámek se pak chová jako starší.
- **K40-S2:** `zamekDataRozdilCesta` kanonizuje jednou a sestupuje jedním průchodem (dřív kanonizace obou podstromů
  na každé úrovni); výstup beze změny (3 000 náhodných párů proti referenční kopii, 10 šachet `ock.dalsi.3.zadani.sirka`),
  hloubka 50 × 2 000 objektů ~6 ms místo ~110 ms.
- **Meze:** `BEZPECNOST_MEZE.md` oddíl K40b — **B206** (tolerance 7 dní a výjimka s důvodem), **B207** (antedatovaný
  čas tisku dál určuje období odeslání v controllingu — otázka 4a, jen zapsáno).
- **Příručka obchodníka:** karta Prodej — mez 7 dní před přijetím serverem a výjimka vedoucího s důvodem.
- **Testy:** `src/test_k40b_zamek_prodej.js` (50), `netlify/test_k40b_prodej_mez.mjs` (31) — nad c664c9e padají;
  mutace „[K40b]“ server 12/12 + jádro 3/3, celé jádro po částech 823/823; posunuté zadání starých mutací (#547 K37-N4 ×3, rev #401 N1, #508 K7-S2,
  B105, #507 K7-K1 ×2).
## v12.11.1 — K40a #579: opravy po revizi (verdikt „sloučit po opravě“), větev claude/k40a

- **D1 — import zamčené varianty s víc šachtami nemigruje sklo šachet 2+** (src/engine.js `skloMigraceNazvu`
  volba `jenPrvni`, src/zakazka.js `importZakazka`). Od v11.11.2 import přemapoval osiřelé vyřazení skla boků
  i u šachet 2+ zamčené varianty — cena odeslané nabídky se změnila a ověření zámku vrátilo „nesouhlasí“.
  Nezamčená varianta migruje šachty 2+ stejně jako šachtu 1 od K37 (rozhodnutí koordinace). Mez **B205a**.
- **D2 — neplatný den kopie na Disku zastaví úklid** (src/retence_zaloh.js `retenceZalohDiskPredchozi` příznak
  `neplatnyDen`; prohlížeč `kopieDiskUklid` i skript `kopie_disk.gs` nemažou, skript připomene e-mailem). Dřív se
  srovnání úbytku tiše přeskočilo a mazalo se dál.
- **D3** — B205 doplněna o zbytkovou mez (podvržený soubor s minulým dnem a pozdějším časem se dál vybere jako
  srovnávací). **D5** — mez **B205b**: sirotek čelního skla + přepnutí tam a zpět nechá sklo vyřazené (vědomá
  vlastnost 2a, kód beze změny).
- **D4** — test_funkce.mjs: dvojí import pomoc_test_admin odstraněn; `KNG_ADMIN_EMAIL_VYCHOZI` nastavuje modul.
- **D6** — hláška rozsahu referenční šířky můstku se skládá z konstant `MUSTEK_REF_SIRKA_MIN/MAX_MM`.
- **D7** — `escJs` u `p.bind`/`bind` v onchange krycích listů OCK i PROJ; `bind` v RIZIKO (src/test_escape.js).
- Testy: test_k40_celni_sklo 75/0 (na ed98942 3 FAIL), test_z2_disk_retence 59/0 (3 FAIL), test_577_apps_script
  34/0 (S13, 1 FAIL — starý skript 2 kopie smazal), test_k40_mustky_cenik 31/0 (1 FAIL), test_escape 42/0 (2 FAIL).
  Zlatá sada víc šachet 319/319, můstky 228/0. Otázka 6 (šířka skupiny můstků) se nedělá.

## v12.11.1 — K40a #579 (první část, původně číslovaná v11.11.2): opravy kola 40 bez ceny — čelní sklo a sklo u šachet 2+, ořez konce textu, ceník můstků, kopie na Disku, hygiena testů, větev claude/k40a

Nad `c664c9e` (integrace v11.11.1). Verzi přečísluje koordinace (souběžně K40b #580). Podle posudku poradce
(`podklady/K40_POSUDEK_FABLE.md`, `PROMPT_K40_OPRAVY_v2.md`) a rozhodnutí J. V. 11. 11. 2026 (1a, 2a, 6b, 7a, 8a).
**Cena (`vypocet`) se nemění:** zlatá sada víc šachet 319/319 a zlatá sada můstků beze změny otisků. Weby, Disk
ani Pipedrive se nedotkly.

- **K40-N1 — vyřazené čelní sklo po změně zasklení nebo typu šachty:** `skloMigraceNazvu(data, opts)` dostala
  nepovinné `opts.predCelni` + `opts.zadani`; přesnou dvojici starý → nový název čelního skla (VSG 4.4.1 ↔ 4.4.2)
  přidá jen `set('Z.typSachty' | 'Z.zaskleni')`, který název zná před změnou. Přenáší se vyřazení, množství,
  cena i vlastní název (2a), bez duplicit ve vyřazených. Import a otevření zakázky (prohlížeč i server)
  **staré osiřelé záznamy nemění** (1a) — cena uložené nabídky ani přepočet odeslané se nepohnou.
- **Nový nález posudku — sklo u šachet 2+:** migrace skla boků běží nad každým zadáním (`ock.zadani`
  i `ock.dalsi[i].zadani`), u šachty 2+ se po přepnutí typu vyřazené sklo už znovu nepočítá. Jedna šachta:
  výstup migrace beze změny.
- **K40-X1/X2 — ořez konce textu:** `orezKonce` (format.js) smyčkou místo výrazu s kotvou na konci
  (kvadratický čas) v `nazevCast`, `prekladNorm`, milníku plánu plateb a záloze slovníku; `nazevCast` navíc
  strop úseku 200 znaků (K10-N1). Výstup na běžných i krajních vstupech beze změny (3 000 náhodných vstupů
  proti dosavadnímu výrazu), 100 000 znaků do 50 ms.
- **K40-N2/N5 — ceník můstků:** referenční šířka mimo **500–5 000 mm** (8a) a nulová montáž můstků ve
  **složené zahraniční řadě** se zveřejní jen s potvrzením — dialog i server (`/api/program`), stejným
  mechanismem jako nulová cena. Hodnoty se nemění.
- **K40-X4 — srovnávací kopie na Disku:** pojistka úbytku srovnává jen s kopií se dnem **menším** než den nové
  kopie (`retenceZalohDiskPredchozi` v `src/retence_zaloh.js`, sdílí prohlížeč i skript Apps Script — 7a);
  kopie s budoucím datem se ohlásí jako podezřelé a nemažou se. **Po sloučení je potřeba vložit nový
  `nastroje/apps_script/kopie_disk.gs` do Apps Script** (`podklady/NAVOD_ZALOHA_APPS_SCRIPT.md`).
- **K40-N4:** komentář migrace sazby DPH PROJ popisuje obě cesty (chování beze změny).
- **K40-X5:** záložní buňka CSV ve slovníku a v suchém běhu Pipedrive = `csvBunka` (ochrana vzorců).
- **K40-X6:** cesty `path`/`cesta` v `onchange`/`onclick` přes `escJs`; `test_escape.js` je hlídá.
- **K40-S4:** serverové sady spuštěné samostatně bez `ADMIN_EMAIL` končí OK/FAIL (`netlify/pomoc_test_admin.mjs`).
- **K40-T1/T3:** harnessy šablon berou nejvyšší verzi (`najdiSablonu`), převedená SoD se ověří přímo, nastSablony
  se čte v pohledu „všechny šablony“ (filtr #367). T2 už opravila FL #576.
- **K40-P1:** meze webhooku #553 přečíslované **B176–B179 → B199–B202**, test duplicit čísel mezí
  (`src/test_meze_cisla.js`). Nové meze **B203** (X3 — heslo z přihlášení potvrdí kopii na Disk), **B204**
  (S3 — pole SoD po Prodáno), **B205** (X4).
- **Příručky:** správce — kontrola ceníku můstků při zveřejnění; obchodník (Databáze) — podezřelá kopie
  s budoucím datem.

## v11.11.1 — VS-E6 #570: víc šachet v nabídce — závěr: překlady SoD, štítek šachet v rejstříku, dokumentace, celé kolo s mutacemi (#596; #570 hotovo), větev claude/vs-e6

Nad `b751e57` (integrace v10.11.6 = E0–E5 za vypínačem `/api/funkce`, výchozí VYP). Verzi přečísluje koordinace.
S vypnutým vypínačem a u zakázky s jednou šachtou je aplikace beze změny (zlatá sada 319/319 beze změny otisků,
harness VYP = 079cfc6 znak po znaku). Na webech, Disku ani v Pipedrive nic.

**Souhrn #570 (víc šachet v nabídce, E0–E6):** jedna varianta nabídky smí nést až 10 variant šachet, každou
s vlastním zadáním a počtem stejných kusů (1–20); každá se počítá celá jako samostatná zakázka (Model 2), ks ji
násobí, přirážka/sleva/zaokrouhlení jdou ze součtu a cena po zaokrouhlení se do šachet rozpočítá na korunu
(E0/E1 jádro, server, vypínač; E2 zadání a karta Šachty varianty; E3 kalkulace šachta / Součet, rozpis, sleva,
přehledy; E4 CN s tabulkou šachet, Word v17, specifikace po šachtách; E5 krycí list, SoD, objednané příplatky,
controlling, Pipedrive náhled, zámek, kontroly; E6 závěr). Vše za vypínačem správce, výchozí vypnuto; s vypnutým
jdou zakázky s víc šachtami dál otevřít, spočítat a vytisknout, jen jejich šachty nejde měnit (R21).

- **Překlady EN/DE/FR** (`preklad.js`): „varianty šachet“, „variant šachet“, „celkem“ (heslo „varianta šachty“
  kryje existující „VARIANTA ŠACHTY“ — slovník je bez ohledu na velikost písmen a duplicitní heslo by přepsalo
  velká písmena v CN); `sod.js` posílá přes překlad i „ks“ → `{{SACHTY_SOD_PREDMET}}` / `{{SACHTY_SOD_ROZPIS}}`
  v cizojazyčné smlouvě bez českých slov (kromě názvů šachet). Krycí list zůstává česky (jako dřív).
- **Štítek šachet v rejstříku zakázek** (bod 8 předávky E5): `uloRejstrikZaznam` přidá nepovinný klíč
  `sachty: { variant, celkem }` podle **řídící** varianty, jen u víc šachet (u jedné šachty klíč chybí — rejstřík
  beze změny); `uloRejstrikNormalizuj` ho propustí jen v platném tvaru (celá čísla, 1–10 variant, celkem
  variant…20 × variant, ne 1/1); `uloRejstrikSachtyText` „2 varianty / 3 ks“. Přehled cenových nabídek ukáže
  štítek u druhu zakázky **jen se zapnutou funkcí**. Data víc šachet s vypnutým vypínačem nevzniknou (server R21),
  takže s VYP je rejstřík beze změny.
- **Dokumentace:** příručka obchodníka — nová kapitola **25. Víc šachet v nabídce** (zapnutí, zadání, karta
  Šachty varianty, kalkulace šachta / Součet, sleva ze součtu, nabídka v17, krycí list, SoD, přehled, odeslaná
  nabídka; postup se 4 snímky `k25vs-*` z `manual/snimky_auto.mjs` — vypínač zapne správce jen pro ně, zakázka
  9105), kapitoly 25–32 → 26–33 i s odkazy; příručka správce — **Zkušební funkce: Víc šachet v nabídce** (A4,
  snímek `a-nast-funkce`) a **Šablona cenové nabídky v17** (A5: `node nastroje/vyrob_sablony.js --cn-v17
  <složka s v16>`, kontrola značek ve Wordu, nahrání CZ + EN/DE/FR); provozní dokumentace (část III) — vypínače
  v úložišti `program` (mimo noční otisk) a počty šachet v rejstříku.
- **Testy:** `src/test_vs_vystupy.js` +21 (68) — bez opravy 15 FAIL; nová sada `netlify/test_vs_rejstrik.mjs` 32
  — bez opravy spadne (funkce neexistují). Mutace „[#570 E6]“ jádro 3/3 (`sod.js`), server 7/7 (`uloziste.js`,
  `ui/online_ui.js`); `test_vs_rejstrik.mjs` v sadách `netlify/mutace.mjs`.
- **Celé kolo s mutacemi po částech: ZELENÉ.** Jádro N = 4: **820/820** (část 4/4 po restartu kontejneru navázána
  `KNG_MUTACE_OD=628`). Server N = 16: **1387/1387** — v částech 1386 chycených a jediná nechycená **O9 K4-N15**
  (`ui/online_ui.js`) přežívala už na b751e57: zadání zapisovalo staré jméno `posledni_kopie.json`, aplikace od
  #550/#554 zapisuje `posledni_kopie_<prostředí>.json`; zadání opraveno na `uloKopieDiskPosledniJmeno(prostredi)`
  → chycená (`test_o7_kopie_klient.js`), mutace se nevypínala. Části 4–9 serveru navázány `--od` po dvou restartech
  kontejneru. Kolo `--bez-mutaci` nad v11.11.2 **VŠE ZELENÉ**: sady 426/0/7 přesk. (test.js + 6 bez KNG_PODKLADY),
  hodiny +400 dní 343/0/1, statické 5/5. Zlatá sada 319/319, harness VYP = 079cfc6 znak po znaku 52/0.
- **Mimo VS (otevřené):** snímek `kontroly-pred-nabidkou` (kap. 23 příručky obchodníka) se nepořídí — selektor
  `#page-spec .kontroly-panel` chybí už na b751e57. Manuál výpočtu bez nového vydání (`test_manual_vypocet` 13/0).

## v10.11.6 — VS-E5 #570: víc šachet ve výstupech za zakázku — krycí list, SoD, objednané příplatky, controlling, Pipedrive náhled, zámek, kontroly (#595), větev claude/vs-s3-e5

Nad `079cfc6`, sloučeno s integrací `d3ee6db` (v10.11.5 = E2 + E3 + E4). Verzi přečísluje koordinace. Sezení S3, paralelně s S1 (E2/E3) a S2 (E4).
Všechno čte výsledek obalu (`vysl.sachty[]`, u odeslané nabídky zmrazený v zámku) — **jedna šachta (bez `dalsi`,
ks 1) = výstupy bajt po bajtu jako dnes** (zlatá sada 319/319 beze změny otisků). Na webech, Disku ani v Pipedrive nic.

- **`src/vice_sachet.js`** (jen přidané funkce na konec): `vsVystup` (rozpis šachet z výsledku: název, ks, cena
  z rozpočtu R7, můstky), `vsVariantText` / `vsPoctyPopis` („2 varianty šachet, celkem 3 ks“, R19), `vsSeznamText`,
  `vsPredmetText`, `vsAtyp` (ATYP zakázky = ATYP kterékoli šachty), `vsPriplatkyVNabidce` (výběr po šachtách, R13),
  `vsZamekZmenaSachet` (důvod pro UI E2: odeslaná varianta šachty nemění).
- **Krycí list OCK (R9, R19):** jeden list za variantu; nová sekce **„Šachty v nabídce“** za Základními údaji
  (varianta šachty / počet / cena bez DPH, „vč. můstků“, řádek celkem „N variant šachet, šachet celkem X ks“; ceny
  po rozpočtu sedí na základ před slevou) — obrazovka, tisk BO i Techdata, Word. Hodnota zakázky = cena nabídky ze
  součtu, hodiny a materiál součtem, **pole Můstky po šachtách** (`kryciMustkyText` každé šachty), příplatky
  v nabídce s výčtem šachet, termín dodání s ATYP kterékoli šachty.
- **SoD:** cena díla = nabídka (součet); nové symboly jen u víc šachet `{{SACHTY_SOD_PREDMET}}` (předmět díla
  s variantami a ks) a `{{SACHTY_SOD_ROZPIS}}` (řádek na variantu s cenou z rozpočtu; v eurech po položkách).
- **Objednané příplatky:** u víc šachet je příplatek jedna volba za šachty, které ho mají ve sloupci Nabídka,
  cena Σ ks × šachta; `prodPdZapis` dává sekci šachet jednou buňkou „počet · cena“.
- **Controlling (R5):** listy a sloupce beze změny (řádky = sečtené sekce šachet × ks, ověřeno A + 2 × B);
  v listu Popis „Šachty v nabídce (OCK)“, v hromadném exportu sloupec jen když ho některá zakázka má.
- **Pipedrive náhled (R6):** hodnota dealu = cena celé nabídky (beze změny), podklad nese `sachty`
  („Šachty v nabídce: …“), server ho přebere (jen text, ≤ 20 000 znaků) a náhled ukáže řádek „Poznámka dealu —
  šachty v nabídce“; **zápis (patch) se nemění** — pole poznámky určí J. V. (plán 8.4). ATYP = kterákoli šachta.
- **Zámek:** snímek odeslané nabídky nese u víc šachet `sachty [{id, nazev, ks}]` + `sachtyVerze: 1`; dotisk
  krycího listu, SoD a Pipedrive ze zmrazeného výsledku (změna dat po odeslání nic nemění); přísné ověření nového
  zámku = shoda, podvržená cena šachty = rozdíl; zamčená varianta šachty nezmění (server porovnává data celá).
- **Kontroly (`kontroly.js`):** pravidla šachty (rozměry, profil, záporné položky, nástupiště, výšky, světlíky,
  můstky, statika, opláštění, ATYP) se ptají **každé šachty jejím zadáním a výsledkem** — nález „Výtah B: …“, jeden
  kód za všechny šachty; pravidla za variantu nad součtem. Nová pravidla **`vsModel1`** (víc šachet v Modelu 1 =
  zábrana dokumentů OCK) a **`vsSablona`** (šablona CN bez rozpisu šachet v15/v16 = zábrana jen Wordu nabídky —
  nález nese `dokumenty: ['nabidka']`, brána to respektuje; rozhoduje `vsSablonaZabrana` z E4 (tatáž, jakou nabidkaData zastaví Word), bez ní symboly
  `SACHTA_*`). `ui/kontroly_ui.js` dodá `ctx.ock` a u víc šachet stáhne symboly šablony.
- **Testy:** `src/test_vs_vystupy.js` 47, `src/test_vs_zamek.js` 21, `src/test_vs_kontroly.js` 18,
  `netlify/test_vs_e5_pd.mjs` 9, harness `overit_vs_kryci_sod.mjs` 23 (1200/1440/1920, bez překryvů, vypínač ZAP);
  na 079cfc6 všechny padají. `test_kontroly.js`: 48 pravidel. Mutace „[#570 E5]“ jádro 15, server 3.

## v10.11.5 — VS-E3 #570: víc šachet v nabídce — kalkulace šachta / Součet, hlavička ceny s rozpisem, rozpočet zaokrouhlení, sleva ze součtu, přehledy (za vypínačem), větev claude/vs-s1-e2e3

Nad integrací aaac150 (v10.11.4 = E2 v10.11.3 + E4 v10.11.4). Verzi přečísluje koordinace. **Jedna šachta (VYP i ZAP) = obrazovka znak po znaku jako 079cfc6**
(#inputs, #outputs, souhrn, sleva/zaokrouhlení/CN, Detail výpočtu — harness), zlatá sada 319/319.

- **Cenová kalkulace:** v nadpisu přepínač **šachty / Součet**. Šachta = její řádky (editace jako dnes), CELKEM šachty
  bez zaokrouhlení; **Součet** = sloučené řádky × ks, CELKEM = základní cena (na tisíce jen součet, R3), **jen ke čtení**
  (všechna pole a tlačítka zhasnutá, i z klávesnice). Příplatky v Součtu s výčtem šachet „Výtah A, Výtah B 2×" (R8).
  Detail mezivýpočtů, nepoužité přepisy a záložka Detail výpočtu = otevřená šachta.
- **Hlavička ceny:** hlavní číslo = základ celé nabídky, pod ním rozpis „Výtah A · 1 ks · … Kč" (ceny po rozpočtu
  zaokrouhlení, Σ = základ, R7), klik otevře šachtu.
- **Karta Obchodní zaokrouhlení OCK:** tabulka **Rozpočet zaokrouhlení do šachet** (spočteno ks × cena, v nabídce,
  celkem = základ).
- **Sleva a schvalování:** věta „Sleva se počítá z ceny celé nabídky (2 varianty šachet, celkem 3 ks)" v kartě slevy,
  v žádosti o schválení počty šachet (strop a marže ze součtu počítá jádro a server už od E1).
- **Přehledy:** seznam variant se štítkem „2 varianty / 3 ks" a hledáním i podle názvu šachty (`seznam.js`,
  `vsNazvySachetText`), porovnání variant se štítkem pod názvem (porovnávají se součty).
- Oprava během E3: obsluha tlačítka Součet se jmenovala jako funkce jádra `vsSoucet()` a v sestavení ji přepsala;
  přejmenováno a `test_vs_zadani.js` nově hlídá kolize jmen modulu obrazovky se zbytkem `src/`.
- **Body koordinace po E4:** (1) server kontroluje `ock.dalsi[i].techspec` — jen `{ hodnoty: { <pole šachty>: text ≤ 2000 } }`
  (`vsTechspecOk` ve `vsTvarProblemy`; pole za zakázku i neznámá pole 400); (5) přepínač šachty v Technické
  specifikaci je se zapnutou funkcí táž volba jako otevřená šachta zadání (`TS_SACHTA` = `VS_UI.akt`, přepnutí
  ve specifikaci přepne i zadání a kalkulaci); s vypnutou funkcí jako v E4 (náhled šachet 2+ jen ke čtení).
- Testy: `src/test_vs_priplatky.js` (19), `src/test_vs_sleva.js` (19), `overit_vs_kalkulace.mjs` (25),
  `netlify/test_vs_server.mjs` +8 (techspec, 65/0; na E2 7 FAIL), serverové mutace „[#570 E3]" 2/2,
  `overit_vs_zadani.mjs` rozšířen o slevu/CN a Detail; mutace „[#570 E3]" 10.

---

## v10.11.4 — VS-E4 #570: víc šachet v nabídce — cenová nabídka s tabulkou variant šachet, Word CN v17, technická specifikace po šachtách, překlady, větev claude/vs-s2-e4

Nad `079cfc6` (integrace v11.11.1 = E0/E1). `verze.txt` 10.11.3 (den posledního commitu); verzi přečísluje koordinace. Všechno za
vypínačem a v datech víc šachet: zakázka s jednou šachtou (vypínač VYP i ZAP) dává cenovou nabídku, Word,
náhledy, specifikaci i smlouvu o dílo **bajt po bajtu jako dnes** — zlatá sada 319/319 beze změny otisků.

- **Cenová nabídka (náhled i Word) — R4, R12, R14:** u víc šachet tabulka variant šachet: řádek za variantu
  (název, „počet kusů: N", cena VŠECH kusů — cena za kus se netiskne), u šachty s můstky dovětek „vč. můstků"
  (samostatný řádek Můstky a řádek Výtahová šachta zmizí), pod tím sleva a **Cena celkem** se „šachet celkem:
  N ks". Ceny řádků = rozpočet ceny před slevou do šachet (R7) už v měně dokumentu — součet sedí na korunu
  i na euro. Nové symboly `SACHTA_NAZEV`, `SACHTA_KS`, `SACHTA_POPIS`, `SACHTA_CENA_BEZ_DPH`, `SACHTA_TS_NAZEV`,
  `SACHTY_CELKEM_POPIS`, `POCET_VARIANT`, `POCET_SACHET_CELKEM` (jen u víc šachet; `VS_NOVE_SYMBOLY` je kryje).
  **Jedna šachta s můstky (R15)** = „Výtahová šachta", „Můstky", „Cena celkem" jako dnes.
- **Technická část po šachtách:** sekce ZÁKLADNÍ PARAMETRY … MŮSTKY (+ sokl) za každou šachtu z jejího zadání,
  výsledku a specifikace (`tsSymbolySachty` — šachta 1 = dnešní hodnoty), MŮSTKY jen u šachty, která je má;
  stavební a projekční práce a „není součástí" jednou za nabídku.
- **Word — smyčka `{#sachty}…{/sachty}`** (`docxSmyckaSachet` v `docxgen.js`): řádky tabulky mezi značkami se
  zopakují za šachtu; prázdné řádky šachty a prázdné sekce zmizí, název šachty jde do XML se závorkou jako
  entitou (B86). Bez dat víc šachet = jedna položka s prázdnými symboly → dokument stejný jako z v16.
- **Šablona CN v17** — `node nastroje/vyrob_sablony.js --cn-v17 <podklady>` z `Sablona_NABIDKA_CN_v16.docx`
  (+ _EN/_DE/_FR): smyčka v technické části (ZÁKLADNÍ PARAMETRY … TS_MUSTKY_SLOUPY s nadpisem šachty), smyčka
  řádku šachty v obchodní části, odstavec „šachet celkem" v řádku CENA CELKEM. **Jedna šachta: v17 = v16 bajt
  po bajtu** (česky i v přeložené EN/DE šabloně, s můstky i bez, se slevou i bez). Značky smyčky se při
  překladu šablony nepřekládají ani nehlásí.
- **Zábrana tisku v15/v16 u víc šachet:** `vsSablonaZabrana(ock, symboly)` (pro kontroly.js — zapojí E5)
  a `nabidkaData` s Word šablonou bez smyčky vyhodí „Šablona cenové nabídky neumí rozpis po šachtách … CN v17".
  Online náhled a tisk do PDF rozpis umí vždy. Model 1 počítá jen šachtu 1 → bez tabulky i bez zábrany.
- **Technická specifikace (obrazovka):** u víc šachet přepínač šachty (`.rada-prep`), sekce šachty
  s názvem vybrané šachty a hodnotami z jejího zadání a výsledku (#572 sklo podle SVÉ šachty); ruční hodnoty
  šachty 2+ do `ock.dalsi[i].techspec.hodnoty` (`tsSachtaTechspec`, jen pole šachty), pole za zakázku dál
  do `v.data.techspec`. S vypnutým vypínačem jsou pole šachet 2+ jen ke čtení (server by změnu odmítl).
- **Překlady EN/DE/FR:** Šachta, VARIANTA ŠACHTY, vč. můstků, počet kusů, šachet celkem, Počet variant šachet.
- **Testy:** `src/test_vs_nabidka.js` (43), `src/test_vs_docx_v17.js` (29), `src/test_vs_techspec.js` (17),
  harness `overit_vs_dokumenty.mjs` (20; 1200/1440/1920, bez překryvů) — všechny na 079cfc6 selžou (pojistka);
  mutace jádra `[#570 E4]` 15/15 chycených (1 ekvivalentní vyřazena); zlatá sada 319/319, `test_560_mustky_sekce.js` 228/0.

## v10.11.3 — VS-E2 #570: víc šachet v nabídce — zadání: Počet variant šachet, Počet kusů, karta Šachty varianty (jen se zapnutým vypínačem), větev claude/vs-s1-e2e3

Nad `079cfc6` (integrace v11.11.1 = E0/E1). Verzi přečísluje koordinace. Na webech, Disku ani v Pipedrive nic.
Závazné podklady ve větvi `claude/vs-vice-sachet` (návrh R1–R21, plán E2, prototyp v9). **S vypnutým vypínačem
je Kalkulace OCK znak po znaku jako 079cfc6** (harness) a zlatá sada 319/319 beze změny otisků.

- **ZAP + jedna šachta (R16, R17, R20):** v nadpisu karty Zadání šachty pole **Počet variant šachet v nabídce**
  (1–10) a **Počet kusů** (1–20), obě `CISLO_POLE`; jinak obrazovka beze změny.
- **Režim víc šachet** (≥ 2 varianty nebo ks > 1): karta **Šachty varianty** (přepínač šachet, Název, Počet
  stejných kusů, Kopírovat šachtu, Smazat šachtu; v nadpisu Počet variant a **Počet šachet celkem** = Σ ks, R19),
  nadpis „Zadání šachty — Název" s „Počet kusů této šachty: N ks". Zvýšení počtu přidá kopie poslední šachty
  („Šachta N"), snížení i Smazat se **potvrzují na stránce** se jmény šachet (R18), omyl vrátí Zpět. Snížení
  na 1 posílá `dalsi: []` — klíč se nemaže (server by uložení odmítl 409).
- Globální `Z` míří na **zadání otevřené šachty** (`vsSyncZ` v `syncVarianta`), takže Zadání, Opláštění,
  **Můstky po šachtách**, Dimenze profilů a Práce a režie pracují s ní; bubliny, ATYP, standard a tabulky
  Cenové kalkulace čtou výsledek otevřené šachty (`vypocetSachtyAkt`; řádek CELKEM šachty nezaokrouhlený),
  hlavička ceny celou variantu. Trvalé položky ceníku dostanou se ZAP všechny šachty.
- **Model 1:** pole zhasnutá, přidání šachty odmítnuto; u víc šachet je volba Model 1 zakázaná i v `set()`.
- **VYP + zakázka s víc šachtami (R21):** karta jen vypíše šachty s lištou „funkce je v Nastavení vypnutá",
  zadání = šachta 1, změny šachet odmítnuty; cena podle dat.
- Vypínač se čte po přihlášení (`onlineNactiFunkce` v načtení po přihlášení; chyba = vypnuto).
- Testy: `src/test_vs_zadani.js` (nová, 49), `overit_vs_zadani.mjs` (nový, 50; `KNG_DIST_ZAKLAD` = srovnání se
  základem znak po znaku), mutace „[#570 E2]" 12; úprava `test_vychozi_po_refreshi.js` (tabulky z `rS`).

---

## v10.11.2 — VS-E0/E1 #570: víc šachet v nabídce — zlatá sada, jádro, server a vypínač správce (výchozí vypnuto), větev claude/vs-e0e1

Nad `3ff5403` (integrace = test v10.11.1; main = v6.11.5). Verzi přečísluje koordinace (`verze.txt` zůstává
10.11.1 — kontrola verze = den posledního commitu). Na webech, Disku ani v Pipedrive nic. Závazné podklady
ve větvi `claude/vs-vice-sachet` (návrh R1–R20, plán E0–E6, prototyp v9). **Rozhodnutí J. V. 10. 11. 2026:**
VS se slučuje do integrace po etapách schovaný za vypínačem; s vypnutým se aplikace chová přesně jako dnes.

- **E0 (#590) zlatá sada „1 šachta = beze změny“** — `nastroje/zlata_vs.js` → `src/test_vs_zlata.json` vyrobený
  nad 3ff5403: 319 scénářů (fixtury, můstky #560 vč. skladebných, 300 zadání fuzzu, Model 1 i 2, ČR i zahraničí)
  × otisk výpočtu, vypocetZ, koncové ceny, symbolů a náhledu CN cz/en, textu Wordu, krycího listu, specifikace,
  SoD, Pipedrive náhledu, controlling CSV, snímku a výsledku zámku; pevné hodiny (i s +400 dní shodné).
- **E1 (#591) jádro `src/vice_sachet.js`**: data `ock.dalsi[] {id, nazev, ks, zadani}`, `ock.ks`, `ock.nazev`
  (nejsou ve vzoru, import je nedoplní, žádná migrace); `vypocetZakazkyOck` — jedna šachta = přímo `vypocet()`,
  víc šachet = součet × ks, **CEIL na tisíce jen na součtu** (R3), řádky sloučené podle klíče a sazby (R8),
  popisné části ze šachty 1, `sachty[]` s rozpočtem do šachet (R7, BigInt, největší zbytek, Σ = základ);
  Model 1 počítá jen šachtu 1. `engine.js`: nevýčtová pole `zakladCenaPredZaokr`, `priplatkyCenaPredZaokr`,
  `mustkyCenaPredZaokr` (JSON výsledku beze změny). Obal ve `vypocetZ`, `zamekVysledekSpocti`, `vysledekStrany`,
  službě K2, schvalování (limit slevy ze součtu), výjimkách, starém ceníku a kontrole nového zámku.
  Import migruje i zadání šachet 2+; klon a duplikát nesou `dalsi`.
- **Vypínač správce** `/api/funkce` (úložiště programu, klíč `funkce`; GET přihlášený, POST jen administrátor),
  Nastavení → Zkušební funkce. **Vypnuto (R21):** nová zakázka s další šachtou nebo ks ≠ 1 → 409; zakázka, která
  víc šachet už má, se počítá a tiskne podle dat (vypnutí nemění cenu, nový zámek po tisku projde), jen šachtovou
  část (počet, ks, názvy, zadání dalších šachet) nejde změnit (409) — lišta „Zakázka má víc šachet — funkce je
  v Nastavení vypnutá“. Vypínač se ze serveru čte jen u zakázky s víc šachtami (jinak žádný požadavek navíc).
  **Zapnuto:** ≤ 10 variant šachet, ks celé 1–20, název ≤ 80, id šachty; víc šachet jen
  v Modelu 2; 409 při ztrátě `dalsi` (starší karta; vědomé smazání = `dalsi: []`); zadání šachet 2+ stejnými
  kontrolami jako šachta 1 (typy, záporné hodnoty, rozměry, skupiny můstků, přepisy cen podle role, model).
- **Testy:** `src/test_vs_zlata.js` 319/319, `src/test_vs_soucet.js`, `src/test_vs_rozpocet.js` (10 000 sad),
  `netlify/test_vs_server.mjs`; matice práv a příloha 1 příručky s `/api/funkce`; klíč `funkce` výjimkou zálohy
  (po obnově vypnuto). Mutace „[#570]“ jádro 13, server 13. Rozhraní víc šachet (E2+) zatím není — kalkulace na obrazovce ukazuje šachtu 1.

## v10.11.1 — AS #577: noční kopie zálohy na Disk skriptem Google Apps Script (bez prohlížeče a bez přihlášení), větev claude/as-zaloha-apps-script

Nad `59c56b3` (integrace v7.11.1). Na webech, Disku ani v Pipedrive nic (ani zkušební zápis). Verzi přečísluje
koordinace. Hlášení J. V. 10. 11. 2026: „přihlášený v ostrém webu jsem od rána a nic. potřebuju, aby to fungovalo
automaticky a nemusel jsem nic klikat.“ Rozhodnutí J. V.: kopii dělá skript Apps Script v jeho Google účtu (časový
spouštěč); kopie z prohlížeče zůstává jako záloha záloh.

- **Server `/api/zaloha_disk`** (`netlify/functions/zaloha_disk.mjs`, `netlify/lib/kopie_skript.mjs`): jen s tokenem
  `KNG_DISK_TOKEN` (proměnná Netlify, ≥ 32 znaků, jinak cesta vypnutá → 403) v hlavičce `Authorization: Bearer`,
  porovnání v konstantním čase; token v adrese 400, požadavek z prohlížeče (Origin) 403; špatný token 10× za 15 min
  z adresy → 429, správný 300 požadavků/h a 200 kusů/den; log bez obsahu. `GET` metadata, `POST {akce:'priprav'}`
  po krocích připraví soubor `.json.gz` (části nočního otisku → očištění `otiskProDisk` → deflate se Z_SYNC_FLUSH,
  jeden gzip s průběžným CRC-32 a SHA-256, stav v úložišti `disk_kopie`), `GET ?kus=i&otisk=` vydá kus 3 MiB
  (= 12 × 256 KiB; Netlify 6 MB i s base64, Apps Script blob 50 MB) — ověřeno na **67 MiB gzip / 90 MiB dat**,
  23 kusů. Obsah = `otiskProDisk` + web (bez otisků hesel a podpisů), totéž co `/api/zaloha?zdroj=nocni`;
  jméno `otisk_<prostředí>_RRRR-MM-DD_HHMM.json.gz` skládá `retenceZalohDiskJmeno` (shodné s `uloKopieDiskJmeno`).
- **Potvrzení** `POST {akce:'potvrdit'}` jen pro soubor, který server připravil (otisk, jméno, SHA-256, velikost),
  jen nejnovější noční otisky, starší nepřepíše novější → záznam `kopie-disk` se `zdroj: 'skript'`,
  `potvrzeno: 'token-skript'`; `kopieDiskPodlozena` ho bere jako heslo správce (`KOPIE_DISK_POTVRZENI`) — retence
  v Netlify maže podle dnešních pravidel. Token nic nemaže, neobnovuje ani nepotvrzuje úbytek (neznámá akce 400,
  ostatní cesty 401). `POST {akce:'varovani'}` ohlásí úbytek na Disku (jen zastaví mazání).
- **Skript** `nastroje/apps_script/kopie_disk.gs` (+ `appsscript.json`, `README.md`, `vloz_retenci.py`): metadata →
  příprava → obnovitelné nahrávání Drive API kus po kuse (kontrola SHA kusu, `sha256Checksum` a velikost na Disku)
  → potvrzení → `posledni_kopie_<prostředí>.json` → úklid podle `src/retence_zaloh.js` vloženého doslova (jen vlastní
  prostředí, nikdy nejnovější, do koše). Soubor stejného jména nepřepíše; úbytek dat pod 90 % nebo nepotvrzené
  varování → nemaže a pošle e-mail; chyba → e-mail na adresu účtu (Session, žádná adresa v kódu, bez tokenu);
  token jen ve vlastnostech skriptu; běh přes 4,5 min naváže spouštěčem; volitelně druhá konfigurace pro testovací web.
- **Aplikace:** hlídka v Nastavení → Databáze „Poslední kopie na Disku: … (skript)“; prohlížeč po přihlášení kopii
  nedělá ani nestraší, když skript potvrdil nejnovější noční otisk (`uloKopieDiskStav`); stará kopie skriptu radí
  spouštěč a e-mail. Text karty Online databáze zmiňuje skript.
- **Bezpečnost:** meze B210–B214 (`BEZPECNOST_MEZE.md`); matice práv (`test_prava.mjs`) zná `zaloha_disk.mjs`
  jako cestu chráněnou klíčem (relace žádné role 403, token dřív než tělo a úložiště).
- **Návod pro J. V.:** `podklady/NAVOD_ZALOHA_APPS_SCRIPT.md` (token v PowerShellu do schránky, Netlify engscalc
  i testengscalc, script.google.com, vlastnosti, oprávnění, první běh, spouštěč, chybové e-maily); příručka správce
  kap. 30, `manual/kompletni/provoz.json` (příloha 1, 2, P3, P5), `NASAZENI_NETLIFY.md`.
- **Testy:** `netlify/test_577_kopie_skript.mjs` 53/0 (token, četnost, 60+ MB, potvrzení, retence, varování,
  starý jednolitý otisk), `netlify/test_577_apps_script.mjs` 31/0 (skutečný skript ve vm, server ve vlákně:
  retence, úbytek, nepřepsání, poškozený kus a navázání nahrávání, SHA Disku, limit běhu, test web, e-maily bez
  tokenu), `src/test_577_jmeno_kopie.js` 15/0; na 59c56b3 všechny tři selžou. Mutace „[#577]“ server 30/30 a jádro 3/3 chycené
  (volitelné pole `sady` = pořadí sad pro mutaci v obou bězích). Kolo `--bez-mutaci`: sady 407 / 0 / 7 přeskočeno,
  hodiny +400 dní 328 / 0 / 1, statické 5 z 5 — VŠE ZELENÉ (31 min).

## v7.11.1 — FL #576: kolísavý bod #523 v overit_online.mjs (obnova ze souboru .json.gz), větev claude/fl-online-523

Nad `e2c2137` (integrace = test v6.11.5). Aplikace beze změny — chyba byla v harnessu. Na webech, Disku ani
v Pipedrive nic. Verzi přečísluje koordinace.

- **Příčina:** po výběru souboru aplikace hned ukáže pomíjivou hlášku „Načítám soubor …“ a soubor nastaví až po
  rozbalení .gz. Harness čekal na `soubor || hlaska`, takže ho pustila už ta hláška; pod zátěží test četl stav
  uprostřed rozbalování a text hlášky (druhé čtení) byl mezitím prázdný → „FAIL #523 … \"\"“.
- **Oprava (`overit_online.mjs`):** čeká se na konec čtení (soubor pod svým jménem, nebo varování), stav se čte
  jedním evaluate. Pojistka: rozbalení zdržené o 400 ms + bod „#576: během rozbalování .gz panel hned hlásí
  Načítám soubor …“ — se starou podmínkou selže vždy. Harness 276 / 0.
- **Četnost (20 běhů):** CPU throttling ×6, 4 souběžně: před 11 FAIL, po 0; bez throttlingu, 5 souběžně: před 2 FAIL
  (přesně s prázdnou hláškou), po 0.
- Kolo `--bez-mutaci`: sady 404 / 0 / 7 přeskočeno (test.js + 6 prohlížečových bez KNG_PODKLADY), hodiny +400 dní
  325 / 0 / 1; build a statické po srovnání `verze.txt` na 7.11.1 zelené (5 z 5). Mutace se nepouštěly — aplikace beze změny.

## v6.11.5 — CA #575: číselná pole s českou desetinnou čárkou nezávisle na prohlížeči, větev claude/ca-desetinna-carka

Nad `977bd57` (větev claude/mu3-sloupy-vyska = integrace v6.11.3 + MU3). Rozhodnutí J. V. 6. 11. 2026: pole
`type="number"` nechávala desetinnou čárku na jazyku prohlížeče — český Chrome „17,3" ukázal i přijal, anglicky
nastavený (i headless Chromium) čárku zahodil (17,3 → 173). Všechna číselná pole mají přijmout čárku i tečku a vždy
ukázat českou čárku. Na webech, Disku ani v Pipedrive nic. Verzi přečísluje koordinace.

- **Jeden prvek pro celou aplikaci:** `<input ${CISLO_POLE} …>` z nového `src/ui/cislo_pole.js` (v buildu před
  `ui/common.js`) — textové pole s `inputmode="decimal"` a `data-cislo`, bez atributu `type` (nespadá pod CSS
  `input[type=text]`, které textová pole roztahuje). Převedeno všech 61 číselných polí v `common.js` (inp(),
  přirážky, kurz EUR, sleva), `kalk_ock.js` (Zadání šachty, karta Můstky, opláštění, množství a ceny řádků,
  příplatky, ruční cena), `kalk_proj.js` (přirážky, sazby, hodiny, ceny, doprava, výjezd), `cenik_ui.js`,
  `nastaveni_ui.js` (Standard OCK, stropy slev) a `podminky_ui.js`. CSS `input[type=number]` → `input[data-cislo]`.
- **Parser a zobrazení** ve `format.js` (`cisloPoleText`, `cisloPoleZobraz`, test v Node): „17,3", „17.3", „1 250",
  „1 250,5", „-0,5" (i „−0,5"); prázdné = prázdné (výchozí hodnoty beze změny); „abc", „1,2,3", „1 25", „17,3 m"
  se odmítnou. Pole ukazuje desetinnou čárku a mezeru v tisících jako výstupy (`formatCislo`: „1 250", „12 500"),
  číslice nezaokrouhluje; číselný placeholder taky česky.
- **Data beze změny:** `el.value` číselného pole vrací normalizovaný text s tečkou — totéž, co dřív `type=number` —
  takže obsluhy (`set(…, +this.value)`, `katSet(…, this.value)`…) zůstaly a do zakázky, ceníku i na server jde dál
  Number. Uložené zakázky, ceník, serverové validace i výstupy (kalkulace, CN, specifikace, krycí list,
  controlling, EN/DE/FR) beze změny.
- **Chování polí:** nečitelný zápis zastaví posluchač `change` dřív, než se dostane k obsluze (pole se vrátí na
  původní hodnotu, hláška „… není číslo — … Hodnota se nezměnila."), písmena se při psaní nenapíšou. Šipky ani
  kolečko hodnotu nemění (dřív ↑/↓ krokovaly). Enter/Tab, zámek odeslané nabídky, zpět/znovu, ukládání po chvíli
  klidu, kontrolní zvýraznění (ceník, vypnutý řádek) beze změny; `renderSFokusem` vrací rozepsaný surový text, takže
  „17," nepřijde při autosave o čárku. Min/max/step zůstávají v poli jako popis rozsahu (prohlížeč je u `type=number`
  také nevynucoval, jen u šipek). Plán plateb PROJ má od dřív vlastní textová pole s čárkou (přijímají i „95 880 Kč")
  a zůstal.
- **Testy:** `src/test_575_cislo_pole.js` 76/0 (parser, zobrazení, `ui/cislo_pole.js` v Node, žádné `type="number"`
  v `src/ui`; na 977bd57 59 FAIL), `overit_575_desetinna_carka.mjs` 56/0 v en-US i cs-CZ (Zdvih, karta Můstky,
  ceník OCK, přirážka a hodiny PROJ, „1 250,5", odmítnutí, Zpět; na 977bd57 40 FAIL). Upraveny harnessy a sady, které
  hledaly `input[type=number]` (smoke, overit_560_mustky, _cenik_barvy, _lista, _o11_vyjezd, _p12_naklady,
  _podminky_firma, _podminky_zverejnit, _proj17, _proj_editace, _vypnuty_radek, _zadani_detail, _zobrazeni;
  test_560_mu2_karta, test_560_mu3_sloupy, test_tabulator). Zlaté pojistky beze změny. Mutace „[#575]" 16/16 chycené (`--kontrola` 749 úseků; do mutací jádra přibyly `format.js` a `ui/cislo_pole.js`).
  Kolo `--bez-mutaci`: **VŠE ZELENÉ** — sady 404 / 0 / 7 přeskočeno (test.js + 6 prohlížečových bez KNG_PODKLADY), hodiny +400 dní 325 / 0 / 1, statické 5 z 5, 27 min. Manuál obchodníka kap. 11 a roadmapa #575 doplněny.

---

## v6.11.4 — MU3 #560: výška sloupů navíc pod můstky = délka rohového sloupku šachty, česká čárka v kartě Můstky, větev claude/mu3-sloupy-vyska

Nad `7632ca5` (integrace v6.11.3: MU #560, MU2, DP #573, DZ2 #574). Připomínka J. V. 6. 11. 2026 (zdvih 17,3 m, horní
přejezd 2,7 m, prohlubeň 1,05 m; u sloupů šedá nápověda „17.3"): „jaká je výška šachty při zdvihu 17,3 m? Myslím, že
to není totéž a sloupy můstků potom neodpovídají. pozor na formát můstků, používáš tečku místo čárky." Na webech,
Disku ani v Pipedrive nic. Verzi přečísluje koordinace.

- **Výchozí výška sloupu navíc** (prázdné pole) = délka rohového sloupku šachty: prohlubeň + zdvih + přejezd − 0,2 m
  (`mustekSloupVychoziM` v `src/engine.js`; tentýž odpočet 0,2 m jako `dSloupky` u rohových sloupků, rezerva profilů
  se přičítá k oběma až v součtu). Do MU3 to byl zdvih — u snímku J. V. 17,3 m místo 20,85 m. Vyplněná výška platí
  beze změny; zamčené a odeslané nabídky drží zmrazený výsledek.
- **Česká čárka v kartě Můstky:** šedé nápovědy (výška sloupu, délka, šířka) přes `formatCislo` („20,85", „1 000"),
  bublina „prázdné = výška šachty (prohlubeň + zdvih + přejezd) − 0,2 m jako rohový sloupek = 20,85 m". Pole jsou
  dál týž prvek jako v Zadání šachty (`<input type="number">`, český prohlížeč ukazuje a přijímá čárku); jádro
  nově přečte i text „17,3" (`mustekKladne`, `mustekKusy`). Poznámka řádku „MŮSTKY – SLOUPY NAVÍC (PROFIL)"
  v kalkulaci s čárkou („2 ks, 41,7 m"). Specifikace, krycí list a kontroly čárku už měly (EN tečka).
- **Cena** se mění jen u skupin se sloupy navíc a prázdnou výškou (Model 2); Model 1 sloupy nezná. Zlatá pojistka
  `src/test_560_zlata.json` beze změny (žádný scénář sloupy navíc nemá); v `test_560_mustky_sekce.js` dva očekávané
  výsledky sloupů přepočteny na 16,3 m (H − 0,2) místo zdvihu 12 m.
- **Testy:** `src/test_560_mu3_sloupy.js` 23/0 (na 7632ca5 15 FAIL), `overit_560_mustky.mjs` bod 8 (52/0),
  mutace „[MU3 #560]" 9/9. Manuál obchodníka (karta Můstky) a roadmapa #560 doplněny.

---

## v6.11.3 — DZ2 #574: kopie zálohy na Disk — zapamatovaná složka v počítači už není, větev claude/dz2-slozka-nenalezena

Nad `6b70cc3` (integrace v5.11.3 s DZ #571). Hlášení J. V. 6. 11. 2026 (ostrý engscalc v4.11.8, Chrome):
Nastavení → Databáze → „Zkopírovat zálohu na Disk teď" → po zadání hesla „Kopii zálohy na Disk se nepodařilo
pořídit: A requested file or directory could not be found at the time an operation was processed."; automatická
kopie po přihlášení 5. 11. také neproběhla. Na webech ani na Disku nic. Verzi přečísluje koordinace.

- **Příčina:** zapamatovaná složka (IndexedDB `kng_uloziste` / `handles` / `zalohaDisk`) ukazuje na místo, kde
  v počítači už není — složka nebo nadřazená se přesunula či přejmenovala, nebo Disk Google připojil disk jinak
  (či neběží). Jméno složky i dotaz na právo projdou, chyba (DOMException NotFoundError) přijde až při zápisu —
  po hesle a stažení zálohy. Aplikace složku nezapomněla, takže tlačítko nikdy nenabídlo nový výběr. DZ #571
  zapomínal složku jen po zamítnutém právu.
- **Sonda před heslem:** první položka ze složky (`values()`, nic se nezapisuje). Ověřeno v Chromiu: živá složka
  (i prázdná) projde, zmizelá hodí NotFoundError s přesně tou hláškou; `getFileHandle` bez `create` to nerozliší.
  NotFoundError, InvalidStateError a NotReadableError → složka se **zapomene** (paměť i IndexedDB).
- **Tlačítko:** po zapomenutí v témže kliknutí nabídne výběr složky; když výběr nejde (vypršelé gesto, zrušení),
  česká hláška „Složka „…" na tomto počítači už není (přesunutá nebo přejmenovaná, případně Disk Google na počítači
  neběží). Klikněte znovu … a vyberte složku „_Zaloha Netlify DB" na Disku Google." Nikdy jen anglická hláška.
- **Automatika po přihlášení:** zapomene a ukáže důvod „složka … nenalezena — … vyberte ji znovu" s tlačítkem
  (lišta i Nastavení → Databáze), nikdy tiše.
- **NotFoundError až při zápisu** (sonda prošla): totéž — zapomenout + česká hláška / důvod.
- **Testy:** `src/test_574_slozka_nenalezena.js` (30), `overit_dz_kopie_disk.mjs` rozšířený o scénáře I–M
  (33; mock handle hází DOMException NotFoundError, výběr složky jako Chrome jen s aktivací kliknutím);
  `test_571`/`test_554` dostaly stub sondy. Mutace „[#574]" (11).
- **Manuál správce:** Bezpečnost a zálohy — co dělat při hlášce o nenalezené složce (postup i potíže);
  `manual/kompletni/provoz.json`.
- **Po nasazení:** J. V. jednou klikne na „Zkopírovat zálohu na Disk teď" a vybere složku _Zaloha Netlify DB znovu.
## v6.11.2 — MU2 #560: čitelná karta Můstky (rozložení), větev claude/mu2-karta-vzhled

Nad `6b70cc3` (`test` = integrace v5.11.3), pokyn J. V. 6. 11. 2026 se snímkem: „zadání můstků je nečitelné a
ovládací prvky v samostatné sekci jsou rozmístěny chaoticky — oprav to“. **Výpočet beze změny** (zlatá pojistka
a `test_560_mustky_sekce.js` beze změny otisků). Verzi může koordinace přečíslovat.

- **Příčina:** tělo karet zadání je mřížka sloupců po 300 px (`.inputs .card .body`); tabulka skupin, tlačítko
  „+ další provedení“ a upozornění o ceníku se do ní sázely jako tři samostatné buňky — tlačítko (velký bílý box)
  a upozornění stály přes sloupce tabulky, záhlaví nesedělo, selecty se zkracovaly.
- **Oprava:** celý obsah karty v jednom obalu přes celou šířku (`.mustky-karta`); upozornění (Model 1, starý ceník,
  skladebný model) jako **lišta nad tabulkou** v toku stránky; tabulka skupin ve vlastním **vodorovně posuvném
  kontejneru** (posouvá se jen karta, ne stránka), záhlaví i pole zarovnané vlevo; selecty mají šířku podle volby
  (min. 120 px) a v kartě **krátké popisky** voleb (např. „ocelová vana (beton stavba)“, „do stropní desky / věnce“
  — specifikace a nabídka dál berou plné znění); text u volby „jiné“ pod selectem v téže buňce; **„+ další
  provedení“ malé tlačítko pod tabulkou vlevo**, ✕ v posledním sloupci (obojí se netiskne); prázdná šířka šachty
  dává nápovědu „jako šachta“ místo „0“; bublina součtu v zadání šachty zkrácena („součet skupin z karty Můstky“ —
  bublina je prohlížečová, šířku nelze stylovat). Z textu lišty zmizelo číslo „#354“.
- **Testy:** `overit_560_mustky.mjs` 42/0 — nový bod 7 rozložení na 1200 / 1440 / 1920 px, Model 1 i 2, 1–3
  skupiny, starý i skladebný ceník a tisk (prvky karty se nepřekrývají, záhlaví nad sloupci, select není užší než
  text volby, lišta nad tabulkou, tlačítko malé pod ní vlevo, stránka bez vodorovného posunu); nad 6b70cc3 bod 7
  selže (20 FAIL). `src/test_560_mu2_karta.js` 18/0 — stavba HTML karty ve vm a styly šablony (pro mutace jádra);
  nad 6b70cc3 15 FAIL. Nástroj na snímky `nastroje/snimky_mustky.mjs` (výstup, šířka, model, počet skupin, ceník).

---
## v6.11.1 — DP #573: texty DPZ bez našeho zaměření (stávající stav, termín hrubopisu bez studie), větev claude/dp-dpz-bez-zamereni

Nad `6b70cc3` (integrace v5.11.3). Rozhodnutí J. V. 6. 11. 2026 po #569 (e-mail D. Sikory 2. 11.: zaměření se nabízí
jen jako samostatná položka ZA). Verzi přečísluje koordinace. Na webech, Disku ani v Pipedrive nic.

- **Rozsah DPZ (část 1):** „dokumentace stávajícího stavu – stav vycházející **z původní dokumentace a prohlídky**“
  (dřív „ze zaměření a původní dokumentace“) — náhled i Word, CZ/EN/DE/FR. Celý řádek se nově překládá i online
  (dřív zůstával v EN/DE/FR česky).
- **Termín hrubopisu DPZ bez studie:** „do 12 týdnů **od předání podkladů**“ (dřív „od zpracování výstupů ze
  zaměření“), sjednoceno s termínem studie z #569; se studií beze změny („od schválení studie investorem
  a objednání“). Mění se jen výchozí znění (`PODMINKY_TERMIN_DPZ`); termíny uložené firmou v Nastavení → Firma
  zůstávají.
- **Word:** šablona PROJ v8 se nemění — `docxDpzBezZamereni` při plnění nahradí větu stávajícího stavu ve všech
  odstavcích (CZ/EN/DE/FR, i rozdělenou do běhů); termín jde symbolem `{{PROJ_TERMINY_TERMIN}}`.
- **Odeslaná nabídka se nemění:** nové razítko `dpzBezZamereni` ve zmrazeném výsledku PROJ (`engine_proj.js`);
  nabídka odeslaná před #573 ho nemá → dotisk dá původní větu i termín a Word bez úpravy.
- Samostatné Zaměření (ZA), geodetické zaměření, platby ZA a ceny beze změny.
- **Testy:** nový `src/test_573_dpz_bez_zamereni.js` (65; pojistka: na 6b70cc3 padá — funkce chybí, DPZ píše
  „ze zaměření“), upravený `src/test_d1_dpz_bez_studie.js` (95, nové znění termínu). Mutace „[#573]“ 9 z 9
  chycených; upravené D1 Q2 5 z 5 a #569 12 z 12 (zadání „termín studie dotisku nový“ přizpůsobené);
  `--kontrola` jádro 716 a server 1321 úseků v pořádku.
- **Kolo `--bez-mutaci`:** VŠE ZELENÉ (~32 min) — sady 399 / 0 / 7 přeskočeno (test.js + 6 prohlížečových sad bez firemních podkladů KNG_PODKLADY, jako dřív), hodiny +400 dní 321 / 0 / 1, statické 5 z 5. První běh spadl jen na verzi (verze.txt 5.11.3 × commit 6. 11.) → verze.txt 6.11.1.
- Manuál obchodníka (`manual/obsah.json`) doplněn o odstavec k DPZ.

## v5.11.3 — DZ #571: denní kopie zálohy na Disk na ostrém webu — nikdy tiše, větev claude/dz-kopie-disk

Nad `000924e` (`main` = `test` = v4.11.8). Hlášení J. V. 5. 11. 2026: na ostrém webu se po přihlášení správce
denní kopie na Disk (DK #554) neudělala — poslední kopie 2. 11., noční záloha 5. 11. 3:00 — a nic se neohlásilo;
testovací web kopii udělal sám. Na webech ani na Disku nic. Verzi může koordinace přečíslovat.

- **Příčina:** právo zápisu ke složce „_Zaloha Netlify DB" vrací Chrome/Edge po restartu prohlížeče do stavu
  „prompt". Samočinná kopie po přihlášení se jen tiše ptala (`uloPravo(h, true)`) a bez uděleného práva mlčky
  skončila. Hlídka stáří kopie (> 3 dny) mlčela taky — kopie byla stará 2 dny. Na testovacím webu bylo právo
  udělené, proto tam kopie šla. Starý záznam `posledni_kopie.json` / `kopie-disk` z doby před ZN/DK kopii
  **nebránil** (bere se jako kopie vlastního prostředí; ověřeno testy).
- **O právo se žádá při kliknutí na „Přihlásit"** (i Enter) — ve stejném gestu, ještě před `await` přihlášení
  (`kopieDiskPravoPredem`); po něm by prohlížeč žádost bez kliknutí odmítl. Žádá se jen v prohlížeči, který
  složku pro kopii už má. Samočinná kopie výsledek převezme a kopii pořídí.
- **Nikdy tiše:** když je nový noční otisk a kopie nejde, hláška řekne proč — není vybraná složka / prohlížeč
  nepovolil (zakázal) zápis / chybí heslo (obnovení stránky) / chyba kopie — a nabídne **„⚠ Zkopírovat zálohu
  na Disk teď"** v liště nahoře i v kartě Online databáze (Nastavení → Databáze). Souhrnné varování po
  přihlášení důvod nepřepíše. Po úspěšné kopii výzva zhasne.
- **Tlačítko** po zamítnutém právu zapomene zapamatovanou složku → další klik nabídne výběr složky znovu.
- **Testy:** `overit_dz_kopie_disk.mjs` (20, prohlížeč proti skutečným serverovým funkcím: ostré prostředí,
  starý záznam z 2. 11., noční otisk dneška, právo granted / prompt-povolí / prompt-odmítne / denied / žádná
  složka, F5 bez hesla, testovací web, bez nového otisku); `src/test_571_kopie_disk_stav.js` (20),
  `netlify/test_571_kopie_disk.mjs` (8), `src/test_554_kopie_denne.js` upraven (18). Pojistka: harness na 000924e
  9 / 11 FAIL (stav „prompt": žádná kopie, žádná hláška), test jádra padá; po opravě vše zelené. Mutace „#571"
  11 z 11 chycených, upravené #554 12 z 12, O7 1 z 1; `--kontrola` 1315 úseků v pořádku.
- **Kolo `--bez-mutaci`:** VŠE ZELENÉ (26 min 51 s) — sady 392 / 0 / 7 přeskočeno (firemní podklady KNG_PODKLADY
  a test.js, jako dřív), hodiny +400 dní 315 / 0 / 1, statické 5 z 5.
- Manuál správce (kopie na Disk, postup) a `manual/kompletni/provoz.json` doplněny.
## v5.11.2 — MU #560: samostatná sekce MŮSTKY (karta v Zadání, skladebný výpočet v Modelu 2, sekce a řádek ceny v CN, šablona CN v16), větev claude/mu-mustky

Nad `000924e` (`main` = `test` = v4.11.8), rozhodnutí J. V. 4. 11. 2026 k návrhu NV
(`podklady/NAVRH_MUSTKY_A_ZMENA_CENY_04_11.md`, oddíl A, A-Q1 až A-Q9). Verzi může koordinace přečíslovat.

- **Zadání (A-Q1, A-Q2):** karta **„Můstky mezi budovou a OCK“** v Zadání šachty (pod zadáním, režim karty
  `ock.mustky`). Zadání **po skupinách stejných můstků** `Z.mustky[]` (ks, šířka — prázdná = šířka šachty, délka —
  prázdná = 1 000 mm, podlaha, zábradlí + strany, kotvení, sloupy navíc ks × výška — prázdná = zdvih);
  „+ další provedení“ / ✕. Pole počtu v zadání šachty zůstává (u více skupin jen součet). Stará zakázka
  (`mustkyKs`/`mustek` + `mustekHloubkaMm`) se čte jako jedna skupina a **přepíše se až první úpravou v kartě** —
  stará data počítají na haléř stejně. Pole délky a šířky ve sloupci zadání nahradila karta.
- **Výpočet (A-Q3 až A-Q7):** **Model 1 zůstává na vzorci #354** (karta ukáže jen počet a délku a upozorní).
  **Model 2 se starým ceníkem** (bez kladné `C.mustekRamBmKc`) počítá dál #354 = pochozí plech + kovové zábradlí,
  jen se zadanou šířkou skupiny. **Model 2 se skladebným ceníkem** = nosná konstrukce + podlaha podle typu (m²) +
  zábradlí podle typu (bm × strany) + kotvení (sada na můstek) + sloupy navíc + montáž (#354 + hodiny skleněného
  zábradlí); vlastní sekce kalkulace **MŮSTKY MEZI BUDOVOU A OCK**, `C.mustekKc` (vč. zábradlí) se v něm nečte.
  **Sloupy navíc jako rohové sloupky šachty** (A-Q5): profil sloupku z Dimenze profilů, rezerva profilů, Kč/kg
  profilů, lakování profilů — žádná nová sazba (`mustekSloupBmKc` se nezavádí); jen Model 2, i se starým ceníkem.
  **Vana (A-Q4):** sazba jen za ocelovou vanu, řádek „… OCELOVÁ VANA (BETON ZAJISTÍ STAVBA)“, ve specifikaci
  a nabídce „ocelová vana pro beton (betonáž zajistí stavba)“. Provedení „jiné“ = řádek s cenou 0 a štítkem
  *bez ceny* (cenu doplní ruční přepis řádku), kontrola `mustky` to řekne.
- **Ceník (A-Q6, #548):** nové klíče `mustekRamBmKc`, `mustekPodlahaPlechM2Kc`, `…PororostM2Kc`, `…VanaM2Kc`,
  `mustekZabradliKovBmKc`, `…SkloBmKc`, `mustekKotveniDeskaKc`, `…SloupKc`, `…KonzolaKc`,
  `mustekZabradliSkloMontazHodBm` — **bez hodnot v kódu**. Zveřejnění ceníku s nosnou konstrukcí a nulovou sazbou
  provedení (nebo sazbami provedení bez nosné konstrukce) chce potvrzení (`mustkyPotvrzeno`, jako #548 / K40-N2).
- **Cenová nabídka (A-Q8/9):** technická část má (jen ve skladebném modelu) sekci **MŮSTKY MEZI BUDOVOU A OCK**
  (POČET A ROZMĚR, PODLAHA, ZÁBRADLÍ, KOTVENÍ MŮSTKŮ, SLOUPY NAVÍC); souhrnný řádek v DOPLŇKOVÝCH KONSTRUKCÍCH pak
  zmizí. Část B: **Výtahová šachta** (bez můstků) a **Můstky mezi budovou a OCK** (obojí před slevou), případně
  Cena před slevou a Sleva, pak **Cena celkem** bez DPH. Sleva a zaokrouhlení z celku jako dosud; šachta + můstky =
  cena před slevou na korunu (v eurech na euro). `zakladCena` zůstává celková — krycí list, controlling a Pipedrive
  beze změny. **Šablona CN v16** (`node nastroje/vyrob_sablony.js --cn-v16 <podklady>`, z v15) se symboly
  `TS_MUSTKY_ROZMER/_PODLAHA/_ZABRADLI/_KOTVENI/_SLOUPY`, `CENA_SACHTA_BEZ_DPH`, `CENA_MUSTKY_BEZ_DPH`,
  `CENA_BEZ_DPH_SACHTA`, `CENA_BEZ_DPH_CELKEM` (+ EN/DE/FR); šablona v15 a starší dostane sekci i řádky ceny
  naklonované (kotvy `TS_SOKL`, `CENA_BEZ_DPH`, vložení před „Cena před slevou“, přejmenování na „CENA CELKEM“ —
  rozšíření `docxRadkyNavic` o `predSymbolem` a `prejmenuj`). Bez můstků dá v16 tentýž dokument jako v15.
- **Překlady EN/DE/FR** (návrh ke kontrole J. V.), **specifikace** (sekce s podmínkou `jen`, přepsatelné řádky),
  **krycí list** (techdata „Můstky…“ předvyplní souhrn z karty), **controlling** (sekce `mustky`; sklo → sklo,
  ostatní → zámečníci, montáž → stavební práce), **standard OCK** (nejdelší můstek, zadaná šířka ≤ šířka OCK),
  **server** (validace `Z.mustky`: pole ≤ 20 skupin, čísla nezáporná se stropem, volby ze seznamů, texty ≤ 120,
  žádné cizí klíče). **Zamčené nabídky beze změny**, ruční ceny (#561) fungují i pro nové klíče (jsou v Kč).
- **Testy:** `src/test_560_mustky_sekce.js` 228/0 (zlatá pojistka proti 000924e: 9 scénářů × Model 1/2 × výsledek,
  symboly CZ/EN, náhled, specifikace — otisky `src/test_560_zlata.json`, generátor `nastroje/zlata_560.js`),
  `netlify/test_560_mustky.mjs` 22/0, `overit_560_mustky.mjs` 17/0; upraveny `overit_zadani_detail.mjs` a `overit_zobrazeni.mjs` (délka a šířka jsou v kartě Můstky). Mutace „#560“ jádro 38/38, server 15/15. Pojistky: viz commit.
## v5.11.1 — PH #568, #569, #572: hlavička PROJ jako u OCK, studie bez zaměření, sklo jen tam, kde je, větev claude/ph-proj-hlavicka

Nad `000924e` (`test` = `main` = v4.11.8). Pokyn J. V. 5. 11. 2026 a e-mail obchodníka D. Sikory z 2. 11. 2026.
Verzi přečísluje koordinace. Nová mez B se nepřidává.

- **#568 Hlavička ceny v Kalkulaci PROJ jako u OCK.** Tmavá dlaždice „Základní cena bez DPH“ nese rovnou **cenu
  nabídky** (`projCena` = `cenaNabidkyProj`: po slevě PROJ a obchodním zaokrouhlení), EUR pod ní z téhož čísla.
  Ze světlé dlaždice zmizel řádek „Cena nabídky bez DPH“, zůstávají DPH a Celkem s DPH (z téže ceny jako dosud).
  Ověřeno testem: číslo = nabídka PROJ (náhled `souhrn.bezDph`, Word `{{PROJ_CELKEM_BEZ_DPH}}`) = krycí list PROJ
  „Hodnota zakázky bez DPH“, i se slevou a zaokrouhlením. Nezaokrouhlený součet dál používají karta zaokrouhlení,
  souhrnná tabulka, marže a controlling (beze změny).
- **#569 Studie proveditelnosti bez sekce zaměření** (online náhled, Word, CZ/EN/DE/FR). Část 1 se zaměřením
  (průzkum, 3D sken, výstupy ze zaměření, prohlídka, fotodokumentace) a cena „části 1“ (odkaz na cenu ZA) se
  netisknou; části se přečíslují (vypracování studie = část 1, projednání = část 2). Přeformulováno:
  úvod „Z podkladů a prohlídky navrhneme…“, PŮVODNÍ STAV „grafický výstup z podkladů a prohlídky…“, termín studie
  „do 10–12 týdnů od předání podkladů“ (výchozí znění Firmy), překlady EN/DE/FR. **Word:** šablona PROJ v7/v8
  zůstává — `docxStudieBezZamereni` (docxgen.js) při plnění vyjme z `BLOK_STUDIE_ROZSAH` řádky části 1,
  z `BLOK_STUDIE_CENA` řádek `{{PROJ_CENA_SP1}}`, přečísluje části a upraví PŮVODNÍ STAV (text smí být rozdělený
  do běhů). Samostatná činnost Zaměření (ZA) i cena PROJ beze změny. **Odeslané nabídky se nemění:** razítko
  `studieBezZamereni` ve výsledku `vypocetProj` (zmrazený výsledek zámku) — nabídka odeslaná před #569 ho nemá
  a dotiskne se s původním textem (online i Word, i termín studie). Ruční úvod napsaný nad původní větou kontrola
  „nesedí“ nehlásí.
- **#572 OCK: sklo jen tam, kde v zakázce opravdu je** (OPR-CN-0422). Příčina: opláštění po stěnách, B–D Cetris
  / plech, čelní stěna A předvyplněná sklem VSG 4.4.1 (4.4.2), světlíky „bez“ → sklo na A má 0 m², ale
  MATERIÁL OPLÁŠTĚNÍ, ROZSAH OPLÁŠTĚNÍ a věta „Opláštění šachty: …“ psaly „Sklo VSG 4.4.1 (stěna A)“. Teď se
  skleněný pás s nulovou plochou nevypisuje (stěna se skleněným světlíkem ho drží dál); bez skla v zakázce
  POVRCHOVÁ ÚPRAVA „ -“ (řádek zmizí), ZPŮSOB KOTVENÍ „na kotevní terče“, u lišt „po obvodu výplně“. EN „bez
  světlíků“ = „Without fanlights or side lights“ (dřív „Without glass portals“), FR „sans impostes“. Krycí list OCK
  sklo nezmiňoval. Odeslané nabídky se nemění (razítko `oplasteni.skloJenSPlochou` ve zmrazeném výsledku OCK).
  Názvy řádků skla v `engine.js` (skloMigraceNazvu / skloVolba, K40-N1) se nemění.
- **Testy:** nové `src/test_568_proj_hlavicka.js` (25), `src/test_569_studie_bez_zamereni.js` (80),
  `src/test_570_sklo_bez_plochy.js` (66) — **na `000924e` všechny tři selžou** (5, 1 a 60 FAIL). Upravené
  `test_proj_vzhled`, `test_d5_eur_dlazdice`, `test_nabidka_proj_duplicita` (původní znění = dotisk),
  `test_d2_proj_sikora` (část 1), `test_o7_zmrazeni` (zámek se zmrazeným výsledkem), `test_profil_neznamy` (razítko
  mimo otisk). Mutace jádra „[#568]“, „[#569]“, „[#572]“ (20 nových, `--kontrola` 686/686).

---

## Dokumentace (bez nové verze aplikace) — MV4 #566: 4. vydání manuálu výpočtu OCK pro v4.11.4, větev claude/mv4-manual-vypocet

Nad b751c91 (`main` = `test` = v4.11.4). Rozhodnutí J. V. 3. 11. 2026: „4. vydání až po main“. Kód aplikace beze
změny, verze se nezvyšuje.

- **Dokumentace:** „Jak kalkulačka počítá OCK" — 4. vydání (22 stran A4, HTML + PDF), platí pro v4.11.4. Proti
  3. vydání (v26.10.12): sazby můstků jen z ceníku, převod starého ceníku jen z platného ceníku, nulová cena jen
  po potvrzení (#548, kap. 11); vlastní zahraniční sazba montáže můstků (#550, kap. 11); lešení hlavy jen
  u interiérové šachty, přepnutí typu a ruční volba (#546, K39-N1, kap. 12); vyřazené / přepsané sklo při změně
  typu skla (K37-N1, kap. 7); Prodáno nemění cenu, mez data prodeje, pole SoD do prvního tisku (#540, #547,
  #562, kap. 14); kap. 17 = nová tabulka v26.10.12 → v4.11.4 po verzích (bez jmen a kódů) + dřívější změny,
  „Co se chystá" bez hotových částí controllingu. Kotvení přes můstky (#519) už 3. vydání neslo — beze změny.
  Vzorová šachta i počet kontrol (44) beze změny; všechny částky dál ze zkušebního ceníku, v manuálu výslovně
  „ilustrační". Změny, které na main ještě nejsou (SV, RC #561, IK), do vydání nepatří. Hotový manuál se do
  repozitáře neukládá.
- **Číslo vydání je jediné:** `vydani` v `manual_vypocet/cisla_vydani.json` (4, verze 4.11.4); titul šablony
  (`{{meta.vydani}}`) i patička PDF ho berou odtud, `--snapshot` ho zachová.
- **Test `src/test_manual_vypocet.js`** 13/0 (s `KNG_MANUAL_HTML` 15/0): titul nese číslo vydání z
  `cisla_vydani.json` a v šabloně ani v patičce není napevno. Pojistka: se šablonou a `sestav.js` 3. vydání 2 FAIL.

---

## v4.11.8 — IK #565: Interní poznámky k zakázce i na krycím listu OCK a PROJ, větev claude/ik-poznamky-kryci

Nad `6109e39` (`test`, v4.11.3), rozhodnutí J. V. 4. 11. 2026 po návrhu IK (`podklady/NAVRH_INTERNI_INFO_04_11.md`).
Návrh 8 pevných bodů (varianta C) J. V. nepřijal: **žádná nová sekce, jedno textové pole — totéž jako
„Interní poznámky k zakázce“**. Na webech nic. Verzi může koordinace přečíslovat.

- **Krycí list OCK i PROJ:** sekce **mezi „Základní údaje“ a „Dodavatel (naše firma)“** (změna zadání J. V.
  4. 11. odpoledne — původně první sekce) s nadpisem **„Interní poznámky k zakázce“** a textovým polem
  **aspoň na 5 řádků, které se zvětšuje podle obsahu** (bez posuvníku; i karta v Kalkulaci). Je to `ZAK.poznamkyText` — totéž pole jako karta v Kalkulaci OCK i PROJ; zápis kdekoli
  je hned vidět všude (žádná kopie ani převod). Platí pro zakázku (OCK, PROJ, všechny varianty).
- **Tisk:** sekce jde na totéž místo do **Backoffice i Techdata** (tiskový náhled PDF i Word krycího listu),
  odstavec přes celou šířku, **celý text bez ořezu** i se zalomením řádků. **Prázdné pole se netiskne.**
- **Nikam jinam:** CN, SoD, plná moc, specifikace, Pipedrive (nanečisto, mapa polí, zápis Prodáno) ani
  controlling. Pole není v `KRYCI_SEKCE`/`KRYCI_PROJ_SEKCE` ani v `kryciData().sekce` (z té bere
  `prodPdZapis`); krycí list ho bere jen přes `kryciVystupSekce` → `poznamkyKryciSekce`.
- **Doplňování vždy:** i po CN, SoD a Prodáno — pole leží mimo data variant (#555/#555b) i mimo cesty
  hlavičky Z1; server ho kvůli zámku neodmítne.
- **Kdo píše:** každý, kdo smí upravovat zakázku (autor, vedoucí, administrátor — `zamekCteniSmiOdemknout`).
  Cizí obchodník má pole readonly (karta i krycí list) a server mu změnu odmítne **403** (autor z uložené
  verze). Dosud mohl poznámky cizí zakázky přepsat kdokoli přihlášený.
- Popisek karty v Kalkulaci: **„(netisknou se do nabídky; tisknou se jen na krycím listu)“**, text pod polem
  upraven.
- Razítko „naposledy upravil kdo a kdy“ u sekce **vynecháno** — server píše jen razítko celé zakázky.
- **Testy:** `src/test_ik_poznamky.js` (71), `netlify/test_ik_poznamky.mjs` (13), `overit_ik_poznamky.mjs` (54, vč. textu
  o 20 řádcích: obrazovka bez ořezu, tisk PDF i Word celý);
  `src/test_poznamky.js` upraven (krycí list smí poznámky znát jen přes `poznamkyKryciSekce`). Pojistka:
  nad 6109e39 všechny tři selžou. Mutace „#IK“ 13 z 13 chycených (`netlify/mutace.mjs`). Kolo `--bez-mutaci` VŠE ZELENÉ (381 / 0 / 7 přeskočeno).
- Manuál obchodníka (kap. 27) a správce (A2, A12) doplněny.
## v4.11.7 — PR #563: prodaná varianta je vždy řídící, větev claude/pr-prodano-ridici

Pokyn J. V. 4. 11. 2026: „Ve chvíli, kdy je kalkulace prodána, je tato vždy řídící. Nastav tedy automaticky
prodanou kalkulaci jako řídící, kdyby náhodou do té doby nebyla.“ Větev nad `b751c91` (`main` = `test` = v4.11.4).
Do `test-draft` / `test` / `main` nic; verzi i číslo přečísluje koordinace.

- **Prodáno nastaví prodanou variantu jako řídící ve stejném uložení** (`prodRidiciSrovnej`, `src/objednane.js`;
  volá `prodejUiProdej` v `src/ui/sod_ui.js`). Otevřená varianta = prodaná, výběr ukáže „… · řídící“, hláška
  (`progZprava` a karta Prodej): „Prodaná varianta X je teď řídící.“ Neuloží-li se prodej, vrátí se i řídící
  a stopa hlavičky. Prodej řídící varianty nic nemění.
- **Server je autorita a nesoulad srovná (neodmítá).** `prodServer` při každém uložení přepne řídící na prodanou
  variantu: přepnutí nemění data ani klíč zámku žádné varianty, takže kontrola hlavičky odeslané zakázky
  (`zamekZakZmeny`, Z1 / K7-S2 — stopa `zamek.hlavicka` se neuvolní) ani #555/#555b uložení nezastaví; prohlížeč
  starší verze, který řídící nepřepne, prodej uloží a server řídící srovná. Ověřeno pro případ řídící = odeslaná
  varianta 1, prodává se odeslaný klon (varianta 2). Obnova z otisku nic nepřepíná.
- **Po prodeji se řídící jinam nepřepíná** (`prodRidiciZamceno`): `varRidici` odmítne s hláškou, místo tlačítka
  „nastavit jako řídící“ je poznámka, zaškrtávátko v seznamu variant zhasne; server by přepnutí vrátil. Uvolní
  ho odemčení prodeje (vedoucí, administrátor) — řídící se přitom sama nemění.
- **Oprava zámku čtení (PB #547):** prodej klonu po přepnutí „Otevřená varianta“ v zakázce otevřené jen ke čtení
  skončil „Prodej se neuložil: … jiné neuložené změny“ — výběr otevřené varianty (`zak.aktivni`) se počítal jako
  změna. `prodJedinaZmena` ho teď za obsah nebere a prodej + přepnutí řídící na prodanou bere jako jedinou změnu.
- **Starší zakázky** s prodanou neřídící variantou se při načtení nemigrují; srovná je další uložení
  (`onlineUloz` i server).
- **Dopady:** hlavička zakázky (název, adresa, CN) se nemění — je jedna pro všechny varianty, zmrazená prodejem;
  Pipedrive: hodnota dealu a kalendář (#115) i náhled berou řídící = prodanou variantu (hodnota je cena prodané
  varianty, dřív náhled #115 bral dosavadní řídící), fáze „Vyhrané k podpisu SoD“ (#545) beze změny; nic se
  nového nezapisuje (jen simulátor v testech). Controlling: export otevřené zakázky (řídící) i hromadný výběr
  vezmou prodanou variantu jako řídící. Krycí listy a přehled nabídek (filtr „Jen řídící“, štítek řady) se řídí
  prodanou variantou. Počet prodaných variant beze změny — smí být jen jedna.
- Testy: `src/test_563_prodano_ridici.js` (32), `netlify/test_563_prodano_ridici.mjs` (36, vč. simulátoru
  Pipedrive a controllingu), `overit_prodano_zamek.mjs` oddíly 9–10 (51 celkem); nad `b751c91` padají (0/1,
  22/36 se 14 FAIL, 40/47 se 7 FAIL). Mutace `#563` (10) v `netlify/mutace.mjs`, manuál kap. Prodáno.

## v4.11.6 — SV #564: světlíky u šachetních dveří — zrušena volba „zajistí stavba“, „bez“ bez upozornění, větev claude/sv-svetliky-stavba

Nad `6109e39` (`test`, v4.11.3), rozhodnutí J. V. 4. 11. 2026: „Žádné rámy kolem neděláme, světlík kompletně
dodává stavba. Variantu zajistí stavba odstraň … pro obchodníka je to varianta světlíku ‚bez‘. Kontrola proto
není třeba.“ Na webech nic. Verzi i číslo může koordinace přečíslovat.

- **Volba „zajistí stavba“ zmizela** z výběru *Světlík nad šachetními dveřmi* i *Světlíky na bocích dveří*
  (`NAD_DVERMI_POPISY`, nový seznam nabízených voleb `NAD_DVERMI_NABIDKA` v jádře); `nadDvermiSet`
  a `bokyDveriSet` „stavba“ nepřijmou. „Bez“ = světlík neděláme, nic se neoceňuje, bočních světlíků 0.
- **Starší rozpracovaná varianta se při otevření převede na „bez“** a přepočte (`svetlikyStavbaNaBez`
  v `engine.js`, `svetlikyStavbaPrevod` v `zakazka.js`): online, ze složky, ze souboru JSON i z nouzové
  zálohy (`uloSrovnejSPlatnymCenikem`, `nactiZakazku`), věta „Zrušená volba světlíku „zajistí stavba“
  převedena na „bez“ …“. Klon varianty a duplikát zakázky převádějí kopii.
- **Odeslaná (zamčená) varianta se nemění:** data ani zmrazený výsledek; jádro „stavba“ dál umí spočítat,
  takže výpočet z uložených dat vyjde na haléř stejně a zámek (#555 / #555b) nehlásí rozdíl. Ve výběru ji
  ukáže jen jako vypnutou položku „zajistí stavba (zrušená volba)“. Převod schválně není v `importZakazka`
  (běží i na serveru — odemčení odeslané nabídky administrátorem by jinak skončilo 409).
- **Dopad na cenu rozpracované zakázky:** nad dveřmi v Modelu 2 žádný (výplň 0 Kč, montáž se neubírala ani
  dřív), v Modelu 1 −0,2 h montáže na nástupiště (jako u každého „bez“, předloha 1:1); boky v obou modelech
  zlevní — zmizí 0,5 h montáže, sloupek portálu a 2 krátké příčníky na každý boční světlík (a terče / lišty
  na nich).
- **Upozornění zrušena:** „Nad dveřmi zůstane otvor“ (`nadDvermiBez`, pravidel 44 → 43) a věta o mezeře
  u boků „bez“ (`bokyDveri`). Kontroly počtu a ruční šířky u skla, plechu a materiálu zůstávají (zábrana šířky
  dál brání dokumentům). Starší odklepnutí s `nadDvermiBez` platí dál.
- **Server:** „stavba“ projde jen ve starých datech — rozpracovaná varianta ji smí nést, jen když ji v tomtéž
  poli měla už uložená verze téže varianty (i starší tvar boků `bokyVypln`); nová zakázka, nová varianta
  nebo změna na „stavba“ → 400 „zrušenou volbu světlíku „zajistí stavba“ … se volí „bez““. Zamčené varianty
  a obnova ze zálohy beze změny.
- **Specifikace a nabídka:** u „bez“ nic o světlíku (řádek SVĚTLÍKY U ŠACHETNÍCH DVEŘÍ „ -“, členění portálů
  „bez světlíků“) — dřívější věty „… zajistí objednatel“ zůstávají jen u odeslaných nabídek (a u materiálu
  opláštění „bez — dodá stavba“ — viz dodatek níž). Krycí listy světlíky neuvádějí (beze změny). Překlady
  EN/DE/FR beze změny (věty dál potřebují odeslané nabídky).
- **Testy:** nové `src/test_svetliky_stavba.js` 49/0, `netlify/test_560_svetliky_stavba.mjs` 21/0,
  `overit_svetliky_stavba.mjs` 13/0 — **na `6109e39` všechny tři selžou**. Upravené `test_nadprazi.js`,
  `test_svetliky_boky.js`, `test_kontroly.js`, `overit_lista.mjs`, `overit_zadani_detail.mjs`; v `manual_vypocet/cisla_vydani.json`
  jen počet kontrol 44 → 43 (nové vydání manuálu výpočtu ne). Mutace „#564“: jádro 11 z 11, server 8 z 8 chycených
  (stará mutace „#375: kontrola boků „bez“ nehlásí mezeru“ zrušena — chování odstraněno). Kolo `--bez-mutaci`
  zelené (sady 381 / 0 / 7 přeskočeno — firemní podklady a test.js; žádná prohlížečová sada nepřeskočena).
- **Manuál obchodníka** (`manual/obsah.json`): volby bez „zajistí stavba“, co znamená „bez“, převod starší zakázky.
- **Dodatek (rozhodnutí J. V. 4. 11. 2026, otevřený bod 1): světlík z *materiálu opláštění*, jehož stěny B, C, D
  jsou převážně „bez — dodá stavba“, = světlík „bez“.** Dřív druh „stavba“ (naše konstrukce, výplň 0 Kč, věta
  „zajistí objednatel“). Teď žádná naše konstrukce (sloupek portálu, krátké příčníky, terče / lišty, 0,5 h u boků),
  bočních světlíků 0, nad dveřmi jako „bez“ i v Modelu 1 (−0,2 h × nástupiště); cena na haléř jako u volby „bez“.
  Specifikace o světlíku mlčí, kontrola „počet je 0“ nestraší, bublina a Detail to vysvětlí, po otevření věta v liště
  (`svetlikyMaterialBezPocet`). Data se nemění — jen výsledek jádra (výběr materiálu světlíků přesunut v `vypocet`
  před hodiny a konstrukci). „Bez“ jen na stěně A (volba sklo bere sklo ze standardu) nic nemění. Odeslané nabídky
  jedou ze zmrazeného výsledku (volba „materiál“ je až od #375, po zavedení otisku 15. 9.) — beze změny, uložení
  bez chyby zámku. Testy: `src/test_svetliky_stavba.js` 67/0, `netlify/test_560_svetliky_stavba.mjs` 25/0,
  `overit_svetliky_stavba.mjs` 16/0 (nové části na `b9cec72` selžou); mutace „#564“ celkem jádro 17 z 17, server 9 z 9.

---
## v4.11.5 — RC #561: ruční cena položky z nabídky dodavatele s potvrzením obchodníkem, větev claude/rc-rucni-cena

Nad `6109e39` (`test`, v4.11.3) + návrh NV (`claude/nv-mustky-cena`, oddíl B), rozhodnutí J. V. 4. 11. 2026.
Na webech nic. Verzi může koordinace přečíslovat.

- **Nové: cena z nabídky dodavatele u položky** (Kalkulace OCK, i bez sloupce s náklady): tlačítko
  **✎ cena z nabídky** otevře řádek s **nákupní cenou**, dodavatelem, číslem nabídky, datem a platností,
  tlačítka **Potvrdit cenu** a **↺ vrátit na ceník**. Přirážka se k nákupní ceně přičte jako jinde (B-Q1).
  Přepsat jde **každá položka ceníku OCK s cenou v Kč** (B-Q2), ne hodiny, rozměry, kurz, přirážka ani DPH.
  Štítky *ručně – nepotvrzeno* / *✓ potvrzeno* (kdo, kdy, dodavatel, č. nabídky) / *nabídka prošla*.
- **Potvrzení místo schvalování** (B-Q3): nepotvrzená ruční cena zastaví tisk dokumentů OCK (zábrana
  `rucniCenaNepotvrzena`, server 403 u nového zámku — i administrátorovi); každá změna čísla nebo zdroje
  potvrzení shodí; prošlá platnost nabídky = upozornění `rucniCenaProsla`, ne zábrana. #425 se nedělá.
- **Server:** B112 (`uloCenikProblemy`) přijme změnu jen té položky, ke které varianta nese záznam
  `rucniCeny` se stejnou kladnou hodnotou — ostatní sazby ceníku chráněné beze změny. Razítko „kdo a kdy
  potvrdil“ a ceníkovou sazbu v okamžiku potvrzení píše server z relace a z platného ceníku (klientské se
  zahodí); odpověď uložení je vrací prohlížeči. Kontrola směsi ceníků (cenová výjimka) ruční cenu s dokladem
  nehlásí.
- **Nový ceník, zámek, klon:** zveřejněný ceník ruční cenu nepřepíše (ani přepočet vybraných položek), jen
  upozorní bez čísel (`rucniCenaCenik`); okno přepočtu ji nevypisuje. Zamčená varianta ji drží (změna = 409),
  klon ji nese i s potvrzením (B154), kopie zakázky bez potvrzení.
- **P12:** obchodník u položky ceníkovou sazbu nevidí („Ceník: skryto“, pole se nepředvyplňuje); sazbu
  a odchylku (Kč, %) ukazuje kalkulace jen s právem `sloupce.naklad`. Zdůvodnění: z odchylky a vlastní ceny by
  si sazbu dopočítal, proto ji nevidí ani jako směr.
- **Controlling (B-Q5):** export verze 6 — na konci listů Řádky a Příplatky – volby sloupce *Zdroj ceny*,
  *Odchylka od ceníku za jednotku (Kč)*, *(%)* a *celkem (Kč)*. Šablona podkladů přegenerována.
- **Příplatky „cena dle nabídky“ (S13, B-Q6):** stejné potvrzení se zdrojem; starší vlastní cena bez záznamu
  se čte jako *✓ potvrzeno bez dokladu* (data se nepřevádějí, tisk se neblokuje).
- **Meze B195–B198** v `BEZPECNOST_MEZE.md`; manuál obchodníka (kap. 18) a správce (A6, A7); roadmapa #561 hotovo.
- **Testy:** `src/test_561_rucni_cena.js` 71/0 (na 6109e39 0 OK / 2 FAIL — modul chybí),
  `netlify/test_561_rucni_cena.mjs` 29/0 (na 6109e39 7 OK / 10 FAIL), `overit_rucni_cena.mjs` 18/0
  (na 6109e39 padá v oddílu 1). Upraveny počty v `test_kontroly.js` (47 pravidel) a verze exportu 6
  v `test_controlling*.js`, `test_pd_stav.js`. Mutace „#561“ 19 z 19 chycených. Kolo `--bez-mutaci` **VŠE ZELENÉ**
  (sady 381 / 0 / 7 přeskočeno; hodiny +400 dní 307 / 0 / 1; statické 5 z 5; 29 min 31 s).

---
## v4.11.4 — PS #562: štítek „Nabídka prodána“ a lišta „Ceník není nahraný“ až po ověření, větev claude/ps-prodano-cenik

Hlášení J. V. 4. 11. 2026 (test v3.11.4). Větev nad `7a23c50` (`test` = v3.11.4). Do `test-draft` / `test` / `main`
nic; verzi přečísluje koordinace.

- **Štítek po Prodáno.** Po kliknutí na Prodáno zůstával v liště nad kalkulací červený „🔒 Nabídka uzamčena“.
  Příčina: `variantaStavPill` (`src/ui/common.js`) znala jen stavy *jen ke čtení / uzamčena / aktivní* a prodej
  (`v.prodano`, `variantaProdana`) vůbec nečetla — nebylo to překreslením ani jinou variantou (stav se bere
  z otevřené varianty, Prodáno se zapisuje taky do ní). Nově **„✔ Nabídka prodána“**, tmavě modrý (`#0B2E6B` jako
  text štítku „✔ Prodáno“ na krycím listu, bílé písmo, třída `.stav-pill.prodana`); bublina: datum prodeje, krycí
  list i hlavička zamčené, odemknout smí vedoucí nebo administrátor. Má přednost i před „Jen ke čtení“, takže po
  znovuotevření z databáze ukazuje totéž co hned po kliknutí (zámek okna zmíní bublina). Odeslaná neprodaná
  varianta dál „Nabídka uzamčena“. Štítek v překladech není (rozhraní je jen česky).
- **Lišta „Ceník není nahraný“ při prvním načtení.** Čekání z S5 (v15.10.4) končilo doběhnutím prvního pokusu
  zdraví → ja, nejdéle 5 s. Bez živé relace (první otevření, vypršené přihlášení) pokus skončí hned, takže lišta
  naskočila pod přihlašovacím oknem a svítila i po přihlášení, dokud se ceník nestáhl; při studeném serveru
  (zdraví + ja + ceník přes 5 s) blikla v 5. vteřině. Ceník přitom nechyběl — jen se ještě neověřil. Nově
  (`ukazkoveCekaniTrva`, `src/ukazkove.js`) lišta čeká, **dokud je vidět přihlašovací okno** (bez stropu) a **po
  přihlášení, dokud se ceník stáhne a nasadí** (`UKAZKOVE_OVERENI_MS` = 15 s; `ukazkoveOvereniZacni/Konec`
  v `src/ui/ukazkove_ui.js`, volá `onlinePoPrihlaseni`, `onlineNactiProgram`, `onlineTik`). Chyba stažení,
  nezveřejněný ceník a „Pokračovat bez přihlášení“ (bez sítě) čekání ukončí hned — skutečně chybějící ceník se
  hlásí dál. Zábrany dokumentů beze změny (platí od první vteřiny).

**Testy:** `src/test_ukazkove.js` +10 (nad 7a23c50 6 FAIL, po opravě 106/0); `overit_lista_cekani.mjs` nové
scénáře D (bez přihlášení → přihlášení formulářem), F (studený start 3 × 2 s), G (bez sítě → „Pokračovat bez
přihlášení“), C přepsán na strop 15 s — nad 7a23c50 26/6, po opravě 32/0; `overit_prodano_zamek.mjs` +5 (nad
7a23c50 3 FAIL, po opravě 34/0); `overit_klon_tisk.mjs` +3 — tok J. V. (Prodáno na klonu Varianta 2) nad 7a23c50
přesně „Nabídka uzamčena“ (2 FAIL), po opravě 53/0. Mutace serveru „#562“ 4 z 4; mutace S5 „lišta čeká i po
doběhnutí“ přesměrována na nový tvar podmínky (`--kontrola` 1226 / 642 OK).
Kolo `--bez-mutaci` **VŠE ZELENÉ** (29 min): sady 373 / 0 / 7 přeskočeno (jen firemní podklady KNG_PODKLADY a test.js — prohlížečové sady proběhly), hodiny +400 dní 301 / 0 / 1, statické 5 z 5. Mutace: „#562“ 4 z 4, „S5:“ 15 z 15; celé mutace nepouštěny.

## v4.11.3 — PW #553: webhook „Vygenerovat nabídku“ z Pipedrive (varianta A), větev claude/pw-553-webhook

Nad `198ed4c` (`test`, v3.11.3), rozhodnutí J. V. 3. 11. 2026 (varianta A z návrhu #553). Na webech nic —
proměnnou `PIPEDRIVE_WEBHOOK_KLIC` nastavuje J. V., pole a automatizaci zakládá integrátor. Verzi může
koordinace přečíslovat.

- **Nový endpoint `POST /api/pd/webhook`** (`netlify/functions/pd_webhook.mjs`, čistá logika
  `netlify/lib/pd_webhook.mjs`). Z těla se bere **jen ID dealu** (`dealId` / `deal_id` / obecný webhook v2);
  cena, název ani cokoli dalšího z těla se ignoruje. Kalkulátor si deal načte z Pipedrive sám — tatáž cesta
  jako `/api/pd/deal`.
- **Klíč místo přihlášení:** Pipedrive nemá cookie, webhook proto chrání tajný klíč
  `PIPEDRIVE_WEBHOOK_KLIC` (min. 32 znaků) z hlavičky `x-kalkulator-klic`, `Authorization: Bearer` nebo hesla
  Basic — **z adresy nikdy**. Porovnání v konstantním čase; bez klíče nebo se špatným klíčem **401 dřív, než
  se čte tělo, než se sáhne do Pipedrive a než se sáhne do databáze** (hlídá statická kontrola v matici práv).
  Strop **60 volání za hodinu**.
- **Zadání z dealu podle §12 / #113:** číslo a název akce, adresa realizace, zákazník (organizace dealu),
  IČO, kontakt (osoba dealu), podle *Typu zakázky* strana (Projekce… → hlavička PROJ, jinak OCK)
  a *Konečné předání díla*. **Cena se z CRM ani z webhooku nebere nikdy** a dokument na serveru nevzniká —
  nabídku vypočítá a vytiskne obchodník v prohlížeči. Nová kalkulace se ukládá **bez ceníku** (P12), ceník
  doplní prohlížeč z platného zveřejněného.
- **Idempotence:** vazba `pdDealId` + rejstřík `pd_webhook/deal:<id>`, vlastník dealu podle „Čísla nabídky (CN)“
  (rozhodnutí 27. 10., `podklady/PIPEDRIVE_ROZHODNUTI_115.md`) — jiné CN v dealu → 409 a nic se nemění.
  Opakované doručení **druhou kalkulaci nezaloží**, nic nezapíše a razítko zakázky neposune (otevřené okno
  obchodníka tedy nehlásí kolizi).
- **Co webhook nikdy nepřepíše:** zamčenou (odeslanou) variantu (pojistka porovná všechny zamčené varianty
  bajt po bajtu), hlavičku zakázky, která už nějakou odeslanou nabídku obsahuje, ani to, co obchodník
  v kalkulaci změnil ručně (otisky `zak.pdZadani`, bez hodnot — pravidlo #113 „jen prázdné pole, nebo po
  potvrzení“). Ponechaná pole hlásí odpověď **jen názvem**.
- **Jediný zápis do Pipedrive:** odkaz na kalkulaci do nového pole *Odkaz na kalkulaci*
  (`<web>/?zakazka=<soubor>`; po přihlášení se kalkulace otevře — `onlineOdkazZakazka` v `src/ui/online_ui.js`).
  Stejný odkaz už v dealu = **žádný PATCH**, takže se neposune `update_time` (smyčka #117). Automatizace se
  smí spouštět **jen změnou pole „Vygenerovat nabídku“** — zapsáno v podkladu pro integrátora.
- **Mapa polí CRM:** dvě nová pole se směrem „nic“ (*Vygenerovat nabídku*, *Odkaz na kalkulaci*),
  `PD_POLE_VERZE` 2 → 3, ať se po nasazení nečte den stará mapa bez nich. Duplikát zakázky nenese `pdZadani`.
- **Meze B199–B202** (do K40a 11. 11. 2026 číslované B176–B179 — kolize se staršími mezemi, přečíslováno) v `BEZPECNOST_MEZE.md` (klíč místo relace, strop jen v instanci funkce, zápis do databáze
  bez člověka a jeho pojistky, nezálohovaný rejstřík webhooku).
- **Podklady:** `podklady/PIPEDRIVE_WEBHOOK_553.md` — pro integrátora (pole, automatizace, tělo, odpověď,
  chybové kódy, varování před smyčkou) a kontrolní seznam pro J. V. (proměnná na testengscalc, nasazení,
  zkouška na dealu „TEST – integrace kalkulačky“). Krátká zmínka v manuálu administrátora.
- **Testy:** nová sada `netlify/test_553_webhook.mjs` 74/0 proti simulátoru (klíč, tělo, založení, opakované
  doručení, podvržená cena v těle, aktualizace, ruční změna obchodníka, zamčená varianta, vlastník dealu,
  projekce, strop včetně 100 souběžných doručení, žádné osobní údaje ani klíč v odpovědi, uložení kalkulace
  obchodníkem) — **na `198ed4c` sada selže** (funkce neexistuje). Řádek webhooku v matici práv
  (`netlify/test_prava.mjs` 962/0) a statická kontrola „klíč dřív než tělo, Pipedrive a databáze“;
  `netlify/test_zalohy.mjs` 165/0 (nové úložiště na seznamu výjimek s důvodem).
  Mutace „#553“ 20 z 20 chycených. Kolo `--bez-mutaci` **VŠE ZELENÉ** (sady 372 / 0 / 7 přeskočeno; hodiny +400 dní
  300 / 0 / 1; statické 5 z 5; 29 min 41 s).

---
## v4.11.2 — SF16 #559: SEC-M16 — úvodní fotka nabídky jen jako nahraný obrázek, větev claude/sec-m16-foto

Nad 198ed4c (`test`, v3.11.3), rozhodnutí J. V. 3. 11. 2026 („Ano, jen data:image“). Verzi i číslo může koordinace
přečíslovat. Na ostrém ani testovacím webu nic.

- **Nález SEC-M16** (security test SEC-M 28. 10. 2026): server přijal úvodní fotku s webovou adresou (`https://…`)
  a klient ji vykreslil do `<img src>` — v souboru otevřeném z disku (bez CSP) sledovací pixel. Logo a podpis už byly
  omezené na `data:image`, fotka ne.
- **Jedna kontrola tvaru** `uvodniFotoPlatna` / `obrazekDataUrlPlatny` (`src/zakazka.js`):
  `^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$`. Logo firmy (`firma.js`) ji sdílí (PNG/JPEG), podpis má totéž
  pravidlo v `podpisZkontroluj`.
- **Import, uložení, obnova:** `importZakazka` fotku v jiném tvaru (odkaz, `javascript:`, SVG, GIF, přilepený atribut)
  zahodí — OCK i PROJ, i s názvem; popisek zůstane. Server uloží zakázku bez ní (200 + `varovani`, neodmítá se),
  obnova ze zálohy to uvede v upozorněních, otevření souboru a zakázky ze složky ukáže hlášku.
- **Zámek:** fotka leží v hlavičce zakázky, ne v datech varianty — zamčená (odeslaná) varianta se kvůli ní nikdy
  neodmítne; stará zakázka s fotkou z odkazu se načte a uloží bez chyby zámku.
- **Klient:** náhled v kartě, tisk HTML i Word fotku vykreslí jen po kontrole. Nahrání souborem a Ctrl+V beze změny,
  jen GIF a SVG odmítne hláškou; strop 2 MB beze změny.
- **Testy:** `src/test_sec_m16_foto.js` 59/0 (na 198ed4c 44 FAIL), `netlify/test_sec_m16.mjs` 44/0 (na 198ed4c 25 FAIL).
  Mutace „#559 SEC-M16“ jádro **4 z 4** chycených (`--kontrola` 641 OK), server **7 z 7** (`--kontrola` 1223 OK).
  Kolo `--bez-mutaci` **VŠE ZELENÉ** (sady 373 / 0 / 7 přeskočeno — firemní podklady; hodiny +400 dní 301 / 0 / 1;
  statické 5 z 5; 30 min).
- `BEZPECNOST_MEZE.md` (SEC-M16 opraveno, mez: fotku s odkazem nahrát znovu), audit `podklady/SEC_AUDIT_MAIN_28_10.md`
  (SEC-M16 opraveno, otázka 4 rozhodnuta), roadmapa #559.
## v4.11.1 — K39: opravy nálezů kol 38 a 39 (lešení hlavy u staré zakázky, harness šablon PROJ), větev claude/k39-opravy

Nad 198ed4c (`origin/test`, v3.11.3). Na ostrém webu nic. Verzi může koordinace přečíslovat.

- **K39-N1 (nízká):** přepnutí typu šachty tam a zpět zapnulo lešení hlavy, které měl obchodník u **staré** zakázky
  vypnuté (kolo 39, sada G22, TEST K36-D18b; nabídka +cena položky). Příznak `leseniHlavaRucne` (#546) zapisuje UI až
  od v2.11.3. `typSachtyPrepni` (`src/ui/kalk_ock.js`) teď ještě nad **původním** typem porovná stav lešení hlavy
  (zaškrtnutí v základu i vynechání z nabídky příplatků) s výchozím stavem typu — nová čistá funkce
  `zobrazeniLeseniHlavaVychozi(mat, typ)` a `zobrazeniLeseniHlavaJeVychozi` (`src/zobrazeni.js`), kterou sdílí i pravidlo
  `zobrazeniLeseniHlavaTyp`. Odchylka = ruční volba → dopíše se `leseniHlavaRucne` a pravidlo se nepustí. Když pravidlo
  stav změní, řekne to `progZprava` („Lešení pro dokončení hlavy šachty: … podle typu šachty (mění cenu).“, spolu
  s hláškou o profilech). Uložená data se nemigrují; zamčená varianta beze změny.
- **K39-N2 (nízká, díra v testu):** `overit_nabidka_proj_word.mjs` hledal řádek šablony PROJ ve výchozím pohledu OCK
  (od #367 filtr `podmSablonaViditelna`) a trvale hlásil 1 FAIL. Kontrola teď čte pohledy „všechny“, „jen OCK“
  a „jen PROJ“ a stav vrátí. Protože se ten harness bez firemní šablony celý přeskočí, filtr hlídá i nový
  `overit_k39_sablony_filtr.mjs` (bez podkladů, v kole vždy).
- **Testy:** nový `src/test_k39_leseni_rucne.js` 36/0 (nad 198ed4c padá — chybí funkce; s vypnutou kontrolou ruční
  volby v `typSachtyPrepni` 6 FAIL: cena +položka, příznak, zahraničí); `overit_k39_sablony_filtr.mjs` 9/0 (s filtrem
  vždy pravdivým 2 FAIL). Mutace jádra „K39-N1“ **4 z 4** chycené; tři mutace #546 přecíleny na nový tvar kódu (7 z 7).
- **Kolo:** `--bez-mutaci` VŠE ZELENÉ (373 / 0 / 7, hodiny 300 / 0 / 1, statické 5 z 5); mutace jádra po částech
  **641 z 641**; server část 1/12 **102 z 102** + filtr „#555“ 5 z 5, části 2–12/12 nepuštěny (netlify/ beze změny).
## v3.11.4 — ZO2 #555b: tisk klonu odeslané nabídky — „první rozdíl v datech: cenik“, větev claude/zo2-klon-cenik

Nad 198ed4c (`test` = v3.11.3, obsahuje ZO #555), hlášení J. V. 3. 11. 2026 z testu v3.11.3. Na ostrém ani testovacím
webu nic. Verzi může koordinace přečíslovat.

- **Hlášení:** tisk klonu (Varianta 2) → „Neuloženo: změnila by se data uzamčené (odeslané) nabídky „Varianta 1“ (…),
  první rozdíl v datech: cenik“. Data v databázi zůstala celá (server zápis odmítl).
- **Příčina (reprodukováno harnessem):** odeslané variantě uložené starší verzí aplikace chybějí klíče ceníku, které
  přibyly později. `importZakazka` je při otevření doplní (`cenikDoplnKlice`, V38) na konec objektu — v prohlížeči
  podle `DEFAULT_CENIK`, který po přihlášení nese **zveřejněný** ceník (jiné pořadí klíčů, jiné texty, bez klíčů
  známých jen sestavení), na serveru podle ceníku **sestavení** (`staraPorovnani`). Hodnoty stejné, pořadí jiné —
  a porovnání zámku textem JSON to bralo jako změnu odeslané nabídky. Proto cesta končila na `cenik`. Na zakázku
  s takovou variantou nešlo uložit nic (tisk klonu, Prodáno, ruční uložení). Týká se i ostrého v27.10.6 (tentýž kód).
- **Oprava 1 (příčina):** zamčená varianta se v importu doplňuje se vzorem ze sestavení (`PROG_BUILD`, jako server) —
  `zakImportVzorCeniku` (`src/zakazka.js`), OCK i PROJ. Rozpracovaná varianta beze změny (platný ceník, V38).
- **Oprava 2 (normalizace porovnání, obě strany):** `zamekDataPorovnani` porovnává JSON se seřazenými klíči objektů
  (`zamekJsonKanon`, `src/zamek.js`) — pořadí klíčů není obsah; pole drží pořadí, hodnoty se porovnávají všechny.
  Pojistka serveru neoslabená a bez výjimky: změněná cena, jiný text, chybějící ceník se dál odmítnou.
- **Diagnostika:** `zamekDataRozdilCesta` u chybějící strany nebo jiného tvaru řekne kterou: `cenik (chybí v ukládané)`,
  `cenik (chybí v uložené)`, `cenik (jiný typ)` (null = chybí). Bez hodnot, strop 200 znaků i s poznámkou.
- **Testy:** `src/test_555b_klon_cenik.js` (prohlížeč i server v jednom procesu: zveřejněný ceník + PROG_BUILD → server;
  OCK, PROJ, text, vnořený oddíl, zahraniční řada; kanonické porovnání, pojistka, diagnostika; nad 198ed4c padá),
  `netlify/test_555b_klon_cenik.mjs` (tělo uložení z prohlížeče do v3.11.3 proti skutečné kontrole serveru;
  nad 198ed4c 4 FAIL — přesně hláška J. V.), `overit_klon_tisk.mjs` 5) (zestárlá odeslaná varianta v úložišti → klon
  → přepočet klonu → tisk; text, vnořený oddíl, zahraniční řada, PROJ bez přepočtu; hlídač zápisů nad prací s ceníkem
  klonu — přepočet, řada, obnovení ceníku, ruční cena). Test #555 „přibylý klíč“ záměrně přepsán na novou poznámku.
  Výsledky: 30/0, 13/0, harness 50/0; mutace „#555b“ jádro **5 z 5**, server **6 z 6** (`--kontrola` 642 / 1222 OK);
  kolo `--bez-mutaci` VŠE ZELENÉ (373 / 0 / 7 přeskočeno, hodiny 301 / 0 / 1, statické 5 z 5).

## v3.11.3 — ZO #555: tisk klonu odeslané nabídky („změnila by se data uzamčené nabídky“), větev claude/zo-klon-tisk

Nad 6e4bf49 (`claude/integrace-16-10`, v3.11.1), hlášení J. V. 3. 11. 2026 z testu (v2.11.9). Na ostrém webu nic.
Verzi může koordinace přečíslovat.

- **Příčina:** na odeslané (zamčené) variantě je výběr **Typ šachty** aktivní. `set('Z.typSachty')` změnu odmítne
  a jen nabídne klon („Uzamčená varianta … Založit klon a pokračovat v něm“ — dialog doběhne později), jenže
  `typSachtyPrepni` (`src/ui/kalk_ock.js`) pak dosadil výchozí profily nového typu **přímo do zadání odeslané
  varianty**. Klon vznikl už ze změněných dat a první uložení — to po tisku klonu — server správně odmítl.
  Data v databázi zůstala celá; klon a záznam jeho odeslání se neuložily. Týká se i ostrého v27.10.6.
- **Oprava:** `typSachtyPrepni` skončí, když `set` typ nezměnil (zamčená varianta i zakázka jen ke čtení) — žádné
  profily, lešení hlavy, ATYP ani sklo. Pojistka serveru beze změny.
- **Druhá cesta k téže hlášce** (našel hlídač zápisů v harnessu): povolená změna DPH odeslané nabídky po CN (Z1)
  poznamená `cenikRucni['C.dph']` / `['PC.dph']` a porovnání zámku tu značku nevynechávalo → uložení 409.
  `zamekDataPorovnani` (`src/zamek.js`) ji teď vynechá spolu s DPH — jen když je DPH editovatelná (zámek se snímkem).
- **Diagnostika:** server v hlášce uvede název a číslo zamčené varianty a **první rozdílnou cestu v datech**
  (např. `ock.zadani.profily.sloupek.dim`), bez hodnot — `zamekDataRozdilCesta` (`src/zamek.js`), uložení i obnova
  (`netlify/lib/zakazka_kontrola.mjs`). Dialog „Odeslaná nabídka není uložená“ ukáže důvod na vlastním řádku.
- **Testy:** `overit_klon_tisk.mjs` (prohlížeč, skutečný klient proti serverovým funkcím: tok J. V., „Nechat beze
  změny“, Prodáno na vytištěném klonu i po neuloženém tisku, diagnostika, hlídač zápisů přes všechny vstupy všech záložek;
  28/0, nad 6e4bf49 16 FAIL),
  `netlify/test_555_klon_tisk.mjs` (hláška, DPH se značkou, zámek bez snímku, obnova; nad 6e4bf49 6 FAIL),
  `src/test_555_klon_tisk.js` (vyříznuté `typSachtyPrepni` ve vm, cesta, DPH; 18/0, nad 6e4bf49 padá). Mutace „#555“
  jádro **8 z 8**, server **5 z 5** chycených (`--kontrola` 628 / 1216 OK); dvě mutace Z1 přecíleny na nový tvar bloku DPH.
  Kolo `--bez-mutaci` VŠE ZELENÉ (370 / 0 / 7 přeskočeno, hodiny 298 / 0 / 1, statické 5 z 5).
## v3.11.2 — SF #556: rozpis objednaných příplatků ve smlouvě o dílo bez číslování, větev claude/sf-sod-rozpis

Nad integrací 6e4bf49 (v3.11.1), hlášení J. V. 3. 11. 2026 (šablona SoD realizace v4 na testu). Verzi může koordinace
přečíslovat. Šablonu není třeba nahrávat znovu.

- **Příčina:** nástroj šablony (`vyrob_sablony.js --sod-real-v4`) naklonoval odstavce rozpisu z odrážky s cenou se stylem
  „Normal (Web)“ (`Normlnweb`). Ten má v šabloně **vlastní číslování** (`numId 7`, upperRoman „I.“), mezery before 100
  auto / after 240 a hanging 426. Odrážka ho přebíjí přímým `numPr`; nové odstavce `numPr` jen smazaly → Word je
  očísloval I./II./III. K tomu `jc both` z odrážky: řádek ukončený ručním zalomením `<w:br/>` Word roztáhne přes šířku.
- **Oprava v generátoru** (`docxRozpisOdstavce`, `src/docxgen.js`), pro každou šablonu i už nahranou v4 CZ/EN/DE/FR:
  odstavce se `SOD_CENA_NABIDKY` / `SOD_PRIPLATKY_OBJEDNANE` / `SOD_PRIPLATKY_KC` dostanou `numPr` s `numId 0` (přebije
  i číslování stylu), `jc left`, přímé odsazení s `hanging 0` (text na odsazení odrážky), víceřádková hodnota i popisek
  „objednané příplatky:“ jsou **samostatné odstavce** (žádné `<w:br/>`), uvnitř bloku before/after 0 (poslední odstavec
  si mezeru za sebou nechá). Bez objednaných příplatků odstavce dál celé pryč (`odstavcePryc`). Zalomení stránky se
  nedělí, symbol bez hodnoty zůstane, klony bez duplicitních `w14:paraId`.
- **Ověřeno na skutečné v4 CZ/EN/DE/FR** (jen čtení z Disku, smyšlené částky): rozpis bez čísel, vlevo, příplatek na
  řádek, XML bez vad; render LibreOffice odpovídá podkladu.
- **Testy:** nový `src/test_sod_rozpis.js` 16/0 (na 6e4bf49 0/1, s vypnutým voláním 6/10); `src/test_sod_real_v4.js`
  20/0 (kontrola „seznam zalomený v jednom odstavci“ změněna na „popisek a příplatky na vlastních odstavcích“).
  Mutace jádra „#556“ 9 z 9 chycených.
- **Šablona:** návrh opravy výroby v `podklady/SABLONA_SOD_REALIZACE_V4_21_10.md` §3 (nástroj beze změny).

---

## v3.11.1 — DK #554: samočinná kopie zálohy na Disk každý den, větev claude/dk-kopie-denne

Nad integrací 1bf1a3a (v2.11.9), pokyn J. V. 3. 11. 2026. Na ostrém webu ani na Disku nic. Verzi může koordinace
přečíslovat.

- **Pravidlo kopie** (`uloKopieDiskStav`, nově `uloKopieDiskNocni`, `src/uloziste.js`): kopírovat, když v Netlify leží
  noční otisk **novější**, než jaký nese poslední kopie tohoto prostředí (den otisku ze záznamu kopie; u kopie
  „aktuální stav“ bez dne otisku rozhoduje čas). Dřív jednou za 7 dní podle `floor((teď − kopie) / 24 h)` — s intervalem
  1 den by ráno po včerejší odpolední kopii nový otisk vypadl. Bez nového nočního otisku se nekopíruje (výpadek noční
  zálohy hlásí její hlídka), vynucené otisky se za noční nepočítají, záznam cizího prostředí = žádná vlastní kopie.
  Konstanta `ULO_KOPIE_DISK_INTERVAL_DNU` zrušena.
- **Samočinná kopie po přihlášení** (`onlineKopieDiskAuto`, `src/ui/online_ui.js`): po přihlášení správce **heslem**
  se kopie pořídí sama — heslo z právě proběhlého přihlášení předá `onlinePrihlas` → `onlinePoPrihlaseni` →
  `onlineZalohaAuto` jen sem, nikam se neukládá a dialog s heslem se neotevírá (K4-N15 drží). Obnovené sezení (F5)
  heslo nemá → jen připomínka tlačítka. Bez vybrané složky nebo bez uděleného práva zápisu nic (o právo se nežádá).
  Selhání kopie = varování s odkazem na tlačítko, přihlášení pokračuje.
- **Hlídka stáří kopie** 14 → **3 dny** (shodně s ranní kontrolou záloh); text hlášky vysvětlí denní samočinnou kopii.
- **Retence na Disku** (7 denních + 8 nedělních + 6 prvních v měsíci) beze změny — test simuluje rok denních kopií:
  nejvýš 21 souborů na prostředí, starý tvar, cizí prostředí ani `posledni_kopie_*` se nesmažou.
- **Texty:** popisek Nastavení → Online databáze (dřív „odlévá … jednou denně do připojené složky“), title tlačítka
  „Zkopírovat zálohu na Disk teď“, `manual/admin/obsah.json`, `manual/obsah.json`, `manual/kompletni/provoz.json`,
  komentáře serveru (hlídka 3 dny).
- **Testy:** `src/test_kopie_disk.js` přepsán (24; na 1bf1a3a 7 FAIL), nový `src/test_554_kopie_denne.js` (17; na
  1bf1a3a 10 FAIL). Úseky v `test_o7_kopie_klient.js` a `test_z2_disk_retence.js` srovnány s novými hlavičkami funkcí; `overit_online.mjs`: text připomínky + 2 nové kontroly #554 (samočinná kopie s heslem z přihlášení, bez dialogu; 275/0).
  Mutace „#554“ 12 z 12 chycených (12 nových; 2 staré mutace týdenního intervalu zrušeny); `--kontrola` 1211 OK.

## v2.11.9 — ZN #552: názvy záloh na Disku Google s prostředím a časem, větev claude/zn-nazvy-zaloh

Nad integrací b22f5df (v2.11.3), pokyn J. V. 2. 11. 2026. Na ostrém webu ani na Disku nic. Verze ponechána,
koordinace přečísluje.

- **Problém:** ostrý (engscalc) i testovací web (testengscalc) kopírovaly zálohu do téže složky „_Zaloha Netlify DB“
  pod jménem `otisk_RRRR-MM-DD.json.gz` a oba přepisovaly `posledni_kopie.json` — kopie téhož dne se přepsaly
  a z názvu nešlo poznat, odkud a kdy záloha je.
- **Nové jméno:** `otisk_<prostředí>_RRRR-MM-DD_HHMM.json.gz` + `posledni_kopie_<prostředí>.json` (nese i prostředí).
  Prostředí `main` | `test` | `jiny` určuje **server** (`prostrediZalohy` v `netlify/lib/zalohovani.mjs`):
  `PROSTREDI=test` → test (táž proměnná jako červený pruh a podpis relace), Netlify `CONTEXT` jiný než production
  nebo běh mimo Netlify → jiny, jinak main. Ne z adresy v prohlížeči: záznam kopie přijímá a ověřuje server, adresa se
  mění s doménou a náhled nasazení má jinou adresu nad týmiž daty. Datum = den nočního otisku, `HHMM` = čas jeho
  pořízení v Europe/Prague (`uloPrahaCas`); u zálohy „aktuální stav“ dnešek a čas v Praze. Server vrací `prostredi`
  a `porizena` v odpovědi `/api/zaloha?zdroj=nocni` a `prostredi` v přehledu `/api/zaloha_vynuceno`; bez prostředí
  prohlížeč kopii nezapíše.
- **Server:** záznam kopie (`kopie-disk`) jen v novém tvaru vlastního prostředí (starý tvar → 400 „obnovte stránku“,
  cizí prostředí → 400), záznam nese `prostredi`; náhled nasazení (sdílí Blobs s produkcí) píše pod `kopie-disk-nahled`.
  Retenci v Blobs podloží kopie vlastního prostředí nebo starý záznam `otisk_<den>.json(.gz)`. Hlášení úbytku z Disku
  jen s kopiemi vlastního prostředí. Přehled záloh vrací záznam jen vlastního prostředí.
- **Úklid Disku** (`retenceZalohDiskVyber`, `src/retence_zaloh.js`): maže jen kopie vlastního prostředí v novém tvaru;
  kopie druhého webu ani starý tvar bez prostředí nikdy (nejde poznat, kdo ho zapsal); „nejnovější se nesmaže“ platí
  per prostředí; pravidlo počítá dny — víc kopií z jednoho dne zůstane nebo odejde spolu. Pojistka úbytku porovnává
  novou kopii jen s předchozí kopií téhož prostředí (test proti ostrému by hlásil nesmyslný úbytek).
- **Hláška** „Poslední kopie záloh na Disku Google (prostředí …)“ v Nastavení → Databáze jen pro kopii vlastního webu.
- **Obnova ze souboru** jméno nekontroluje — načte starý i nový tvar.
- **Testy:** nové `src/test_552_nazvy_zaloh.js` (31) a `netlify/test_552_prostredi_zaloh.mjs` (24); pojistka nad
  b22f5df: klient 18 FAIL a pád, server pád na importu. Srovnány s novým tvarem `test_z2_disk_retence.js`,
  `test_o7_kopie_klient.js`, `test_kopie_disk.js`, `test_nazvy_souboru.js`, `netlify/test_zalohy.mjs`,
  `test_o_k9_zalohy.mjs`, `test_z2_retence.mjs`, `overit_online.mjs`. Mutace „#552“ (24) + 10 starších přecílených
  na nový kód — 34 z 34 chycených; kolo `--bez-mutaci` VŠE ZELENÉ (356 / 0 / 7). Dokumentace: `podklady/NAZVY_SOUBORU.md`, `src/nazvy_souboru.js`, příručka správce, obchodníka
  a kompletní dokumentace.

## v2.11.8 — K37 #544: opravy nálezů kola 37 (test v27.10.6) bez rozhodnutí J. V., větev claude/k37-opravy

Nad `origin/test` 3a255d7 (v27.10.6). Na ostrém webu, Disku ani v Pipedrive nic.

- **Opraveno K37-N5 — časované bomby v testech, nový krok kola „hodiny“ (+400 dní).** Blokovaly celé testovací kolo: `src/test_z2_disk_retence.js` padal od
  28. 10. 2026 (simulovaný server vracel skutečný čas místo podvrženého; shodně s O-SECM #542), `netlify/test_prava.mjs`
  by kolem 25. 9. 2027 padl na pevném datu zámku. **Nový krok testovacího kola `hodiny`**: Node a serverové sady ještě
  jednou s hodinami posunutými o +400 dní (`nastroje/posun_hodin.cjs`, `KNG_POSUN_DNU` ve `spust_testy.sh`; i v CI).
- **Opraveno K37-N1 — vyřazené sklo boků po přepnutí typu šachty se znovu nepočítá.** Je i v main v25.10.1: po přepnutí interiér ↔
  exteriér se vyřazené sklo znovu počítalo (cena o stovky tisíc výš, vytištěná nabídka ji nesla) a po znovuotevření se
  zase vyřadilo („nesouhlasí" v ověření zámku). Vyřazení a přepisy množství, ceny a názvu se teď přemapují na nový název
  hned — po přepnutí typu, změně zasklení, názvu skla v ceníku, převzetí verze ceníku, přepočtu na dnešní ceník
  i přepnutí řady ČR/zahraničí (`skloMigraceAkt`); odeslané (zamčené) varianty se to netýká.
- **Opraveno K37-N3 — controlling: souhrn Kapitol bez dvojího CEIL, verze exportu 5.** CEIL základu na tisíce byl v řádku OCK dvakrát. Sloupec
  „Zaokrouhlení (Kč)" zůstává podle rozhodnutí J. V. (#540 bod 4: obchodní zaokrouhlení + CEIL), **„Cena před slevou
  (Kč)" je nově před CEIL** (= součet prodejních cen řádků) — řádek dává Cena před slevou − Sleva + Zaokrouhlení = Cena
  nabídky u OCK i PROJ. Ostatní sloupce beze změny. Verze struktury exportu **5**; přegenerovaná ukázka
  `podklady/controlling/UKAZKA_2026-CONTROLLING-EXPORT_v2.11.1.xlsx` a šablona podkladů.
- **Opraveno K37-N9 — nečitelné datum prodeje mezi přeskočenými.** Nečitelné textové datum prodeje (`'xx'`, `'2026-13-45'`, prázdné) jde v hromadném exportu mezi
  přeskočené s důvodem, ne tiše „mimo období".
- **Opraveno K37-N8 — příručka: retence otisku před obnovou.** Příručka (provoz, D1) — otisk před obnovou se maže po 6 měsících, nejnovější zůstává.
- **Opraveno K37-N7 — simulátor Pipedrive odmítne ostrý web engscalc.** Simulátor Pipedrive odmítne i ostrý web engscalc (přesné jméno webu nebo host, testengscalc ne).
- **Opraveno K37-N10 — pojistka K6-S6 zase vyzkoušená.** Test pojistky K6-S6 (výjimka jedné zakázky neshodí hromadný export) zase výjimku opravdu vyvolá.
- **Drobnosti K37-I1, I5, I6.** K37-I1 název souboru s datem RRRR-MM-DD už neposouvá den západně od UTC; K37-I5 CSV buňka dostane
  apostrof i u „+ x" / „- x" (jako CSV controllingu); K37-I6 opravený odkaz v komentáři.
- **Nedělá se bez rozhodnutí J. V.: K37-N2, K37-N4, K37-N6, K37-I4, K36-N2, K37-I2.**
- **Testy: nové sady s pojistkou, mutace K37 jádra i serveru chycené.** `src/test_k37_sklo_prepnuti.js`, `overit_k37_sklo.mjs`, `src/test_k37_controlling.js`, rozšířené
  `netlify/test_pd_simulator.mjs`, `netlify/test_controlling.mjs`, `src/test_nazvy_souboru.js`, `src/test_csv_vzorce.js`,
  `src/test_dokumentace_kompletni.js`; mutace jádra K37 (6) a serveru K37-N7 (4), K6-S6 chycená.
## v2.11.7 — #509: Pipedrive po odpovědi integrátora (Hlavní projektant jako text, kalendář SoD PROJ založen, volby fakturace pro projekci) — větev claude/pd-odpoved-02-11

Nad integrací 54a39fe (v2.11.6). Integrátor 2. 11. 2026 odpověděl na otázky z 21. 10.; stav účtu ověřen čtením
v Pipedrive (bez zápisu, sezení claude/eager-carson-1xznt2) — mapa polí sedí u 66 ze 67, nesedí jen „Hlavní
projektant“. Verze podle pravidla dne commitu; koordinace může přečíslovat. Do živého Pipedrive se nic nezapisuje.

- **„Hlavní projektant“ jako text** (`netlify/lib/pd_mapa.mjs`): druh `text` místo `uzivatel` — účet má krátký
  text (`varchar`), krycí list PROJ nese „jméno, autorizace“. Pošle se, jak je; nad 255 znaků se nepošle s důvodem
  (jako ostatní krátké texty). „Nabídku vypracoval“ a „Odpovědná osoba za projekci“ zůstávají Uživatel.
- **„Platební kalendář SoD PROJ“ je založený:** `PD_DOSUD_NEZALOZENA` je prázdné — simulátor i suchý běh bez
  napojení ho berou jako existující Velký text, přehled mapy v simulátoru je celý spárovaný.
- **Volby účtu v simulátoru** (`PD_VOLBY_UCTU`): Typ zakázky šest voleb, Způsob fakturace sedm voleb, Objekt
  v památkové ochraně i se „Zjišťuje se“.
- **Věty kalkulace PROJ → nové volby „Způsobu fakturace“** (`planZpusobFakturace` → `pdVolba`): „podle dohodnutého
  plánu plateb“ (přesná shoda), „po předání jednotlivých stupňů dokumentace“, „záloha X % po podpisu smlouvy, zbytek
  po předání…“ (X proměnné — nový `synonymaVzor`, ukotvený na celý text), „po milnících jednotlivých činností podle
  plánu plateb“, „po dokončení jednotlivých stupňů dokumentace“. Věta PROJ „po milnících…“ se na OCK synonymum „po
  milnicich“ → „Náš standard“ nechytí; neznámá věta se dál nepošle s důvodem.
- **Roadmapa:** #509 hotovo; nová položka **#553 Webhook „Vygenerovat nabídku“** jako návrh k rozhodnutí J. V.
  (doporučena varianta A — kalkulátor podle ID dealu deal sám načte, založí / aktualizuje kalkulaci a vrátí odkaz;
  nabídku generuje obchodník, cena jen výpočtem). Bez kódu. `podklady/PIPEDRIVE_TOKEN_POSTUP.md`: očekávaný stav
  mapy = všechna pole spárovaná.
- **Testy:** `netlify/test_pd_prevod.mjs` 156/0 (na 54a39fe 11 FAIL), `test_pd_simulator.mjs` 62/0 (3 FAIL),
  `test_pd_nanecisto.mjs` 92/0 (3 FAIL), `test_pipedrive.mjs` 96/0, `test_pd_mapa_prehled.mjs` 46/0. Mutace „#509“
  chycených 13 z 13. Kolo `--bez-mutaci` VŠE ZELENÉ (361 / 0 / 7 přeskočeno, statické 5 z 5).

## v2.11.6 — PB #547: Prodáno u odeslané nabídky bez dialogu klonu, hláška se skutečnou příčinou — větev claude/pb-prodano-zamek

Nad integrací 141b92f (v2.11.2). Nález J. V. při testu na testengscalc (v27.10.6) 2. 11. 2026: online otevřená
zakázka s vytištěnou CN → krycí list OCK → Prodej → Prodáno → Ano → dialog „Uzamčená varianta … Chcete pokračovat
v klonu varianty?“ a po „Nechat beze změny“ hláška „Prodej se neuložil: Otevřeno online: ….json“. Pokyn J. V.:
„Změna stavu na prodáno je legitimní další krok prodejního procesu odeslané cenové nabídky.“ Verze podle pravidla
dne commitu; koordinace může přečíslovat.

- **Příčina:** zakázka s odeslanou nabídkou se online otevírá jen ke čtení (#404). Prodáno zapsalo `v.prodano`
  a volalo `zakUlozUI()` → `zamekCteniStop()` → u zamčené varianty dialog klonu (`zamekUpozorni`); `onlineUloz()`
  zápis v režimu čtení odmítal také. Uložení vrátilo `false` a hláška lepila za dvojtečku poslední stavovou zprávu
  databáze (`ONLINE_STAV.hlaska` = „Otevřeno online: …“), ne příčinu. Harness #540 to nechytil — prodej zapisoval
  modelem mimo uložení.
- **Oprava:** zápis prodeje a odemčení prodeje je **povolená akce nad zamčenou variantou** (vzor zápisníku):
  model `prodJedinaZmena` (`src/objednane.js`) — jedinou změnou proti uložené verzi je záznam prodeje (`v.prodano`,
  `prodejOdemknout`, `prodejHistorie`); `onlineJenProdej()` pustí takový zápis přes zámek čtení v `onlineUloz()`
  i `zakUlozUI()` bez dialogu klonu. Okno zůstává jen ke čtení; cena, obsah varianty ani krycí list se nemění.
  Nese-li okno jen ke čtení i jinou neuloženou změnu, prodej se neuloží a hláška řekne proč.
- **Hlášky karty Prodej** (`prodUiUloz`, `prodNeulozenoText`): „Prodej se neuložil: <skutečná příčina>“ —
  odmítnutí serveru (bez zdvojeného „Neuloženo online:“), kolize verzí, zpráva lišty, souběžné ukládání; bez příčiny
  obecná rada. Totéž „Odemčení prodeje se neuložilo: … Zakázka zůstává prodaná.“
- **Server beze změny** — prodej zamčené varianty přijímal (porovnává jen `data` zamčené varianty, `prodano` hlídá
  `prodServer`); nový test to drží: autor prodá (200, razítka a „čeká“ píše server), po prodeji krycí list zmrazený
  celý (409), prodej + změna kalkulace / pole nabídky / hlavičky → 409, cizí obchodník 403, budoucí datum 400,
  neodeslaná varianta 400, odemčení obchodníkem 403, vedoucím s důvodem 200.
- **Texty #545** v integraci už nové („fáze Vyhrané k podpisu SoD“, ne „deal → Vyhráno“) — ověřeno harnessem
  (karta i potvrzení); snímek J. V. byl z v27.10.6.
- **K37-N4 / K10-S1 — dolní mez data prodeje** (rozhodnutí J. V. 2. 11.): datum prodeje ≥ den odeslání nabídky
  (pražský den času zámku prodávané varianty) a ≤ dnes — `prodDatumOd` / `prodDatumProblem` v `src/objednane.js`,
  klient (`prodNastav`, `input type=date` s `min`/`max`) i server (`prodServer`, mez z ULOŽENÉHO zámku) → 400
  „Datum prodeje nesmí být dřív než odeslání nabídky (…)“. Kolo 37: 2001-01-01 → 200, teď 400.
- **K37-N2 — první tisk SoD po Prodáno se neukládal (409):** prodaná varianta měla zmrazený celý krycí list, tisk
  SoD ale opisuje číslo SoD a datum podpisu. Pole SoD (`cisloSod`, `sodDatumPodpisu` OCK, `cisloSod` PROJ) zůstávají
  po Prodáno zapisovatelná do prvního tisku smlouvy o dílo, pak se zamknou (`zamekProdanoSodVolne` v `src/zamek.js`;
  server porovnává týmž modelem se zámkem uložené verze). Zbytek krycího listu prodané varianty zůstává zamčený.
  Příručka obchodníka (kap. Prodáno) doplněna.
- **Testy:** `src/test_prodano_zamek.js` 19/0 (před opravou padá — funkce chybí), `netlify/test_prodano_zamek.mjs`
  16/0 (zábrana serveru, prochází před i po), `overit_prodano_zamek.mjs` 28/0 — skutečný klient proti skutečným
  serverovým funkcím; nad v2.11.2 13 OK / 12 FAIL a reprodukuje přesně hlášku z nálezu. Mutace „#547“ (6).
## v2.11.5 — T3 #549: přeživší mutace B28 (zámek „obnova běží“) chycena — větev claude/t3-mutace-b28

Nad integrací 141b92f (v2.11.2). Celé testy Actions „Testy“ run 41413223863 nad 1fb09b2 (v2.11.1): mutace serveru
část 5/16 chycených 70 z 71 — nechycená jen „B28: zámek ‚obnova běží‘ se nekontroluje“ (`functions/obnova.mjs`).
Kód aplikace beze změny, ochrana se neoslabuje.

- **Rozbor:** od SEC-M8 #542 zapisuje token i jednorázová obnova (`zalozTokenObnovy`) a po zápisu ověří, že je jediný
  živý — ustoupí ale jen tokenu se **starším** časem začátku. Všechny dosavadní testy souběhu měly cizí token starší,
  takže je chytila i kontrola po zápisu a předběžná kontrola (`zamekObnovy`, cíl mutace B28) se neprojevila. Předběžná
  kontrola je přitom **jediná** ochrana proti živému tokenu s pozdějším časem začátku (hodiny jiné instance napřed,
  tatáž milisekunda s větším id): bez ní by se rozběhly dvě obnovy nad jednou databází a druhá by pořídila otisk
  „před obnovou“ z napůl obnoveného stavu. Kontrola tedy zůstává.
- **Test** (`netlify/test_obnova.mjs`, blok T3 #549): cizí živý token se začátkem o 5 min napřed → `faze: 'zacatek'`
  i jednorázová obnova 409 s `obnovaBezi` toho tokenu, žádný nový otisk před obnovou, token jen jeden. Pojistka: se
  zmutovanou kontrolou bez nového testu 235 OK / 0 FAIL (mutace přežije), s novým testem 2 FAIL (chycena). Mutace B28 → 2 z 2, část 5/16 → 71 z 71; kolo --bez-mutaci VŠE ZELENÉ 353/0/7.
- **`netlify/mutace.mjs`:** komentář u mutace B28 (proč ji chytá právě tenhle test).
## v2.11.4 — MS #548: sazby ceníku můstků pryč z kódu klienta (nález K10-S2) — větev claude/ms-mustky-sazby

Nad integrací 141b92f (v2.11.2). Rozhodnutí J. V. 2. 11. 2026: „K10 oprav před main“. Na ostrém webu, Disku
a v Pipedrive nic. Verze podle pravidla dne commitu (v2.11.N); koordinace může přečíslovat.

- **Žádná sazba v sestavení:** konstanta s výchozími sazbami můstků (materiál za bm, referenční šířka, sazba a hodiny
  montáže) z `src/engine.js` zmizela; jádro zná jen jména klíčů (`MUSTKY_CENIK_KLICE`). Ceny jsou jen v ceníku
  na serveru.
- **Zvolená varianta (bezpečnější): převod jen z platného ceníku, jinak nic nevymýšlet.** Ceník ve starém tvaru
  (paušál za kus vč. montáže) se při zveřejnění převede na nový tvar **z platného ceníku na serveru** — v prohlížeči
  z `DEFAULT_CENIK` po načtení platného ceníku, na serveru (`/api/program`) z `db.platny.cenik`, i když klient
  převod vynechá. `C.mustekKc` a referenční šířka se převezmou vždy (#529 E: paušál se nesmí číst jako Kč/bm), montážní
  buňky jen tam, kde je správce nevyplnil. **Nemá-li ani platný ceník nový tvar, převádět není z čeho:** ceník
  zůstane paušálem (počítá správně jako dřív) a dialog zveřejnění vyzve správce k vyplnění `C.mustekKc` (Kč/bm),
  referenční šířky, sazby a hodin montáže v Nastavení → Ceník. Varianta s nulami by naopak vyrobila můstek za 0 Kč.
- **Nulová cena můstku jen na potvrzení:** `mustkyCenikKontrola` + dialog `progMustkyPotvrd` (zveřejnění do složky
  i online) — starý tvar bez zdroje, nulový paušál, v novém tvaru nulová cena za bm, sazba montáže nebo všechny hodiny
  → „Zveřejnit i tak“ / „Zpět — doplním ceník můstků“. Server ceník v novém tvaru s nulovou cenou bez
  `mustkyPotvrzeno: true` odmítne (400, `kod: 'mustky'`).
- **Testy (pojistka):** nová `src/test_548_mustky_bez_cen.js` (27; obecný test „dist bez cen“ — žádný klíč ceníku OCK
  ani PROJ nemá v `dist/*.html` nenulovou hodnotu, výjimka zákonné DPH; migrace a kontrola na smyšleném ceníku;
  před opravou 24 FAIL), `netlify/test_548_mustky.mjs` (13; před opravou 6 FAIL). `src/test_354_mustky.js` počítá na
  smyšlených sazbách `zkusebniMustky()` (`src/zkusebni_cenik.js`, do sestavení nevede); test manuálu bez skutečných
  čísel. Mutace „#548“: jádro 5/5, server 4/4; upravené mutace migrace #354/#529 3/3.
- **Dokumentace:** skutečné sazby odstraněny i z textu CHANGELOG, PREDAVKA a roadmapy (nahrazeno „‹sazba›“).
  **Historie gitu se nepřepisuje** — sazby nesou commity #354 / #529 a tagy v26.10.11 až v27.10.6 (rozhodne J. V.).

- **Doplňky dávky (koordinace, rozhodnutí J. V. 2. 11. 2026), samostatné commity:**
  - **#550 (K36-N2) — vlastní zahraniční sazba montáže můstků.** Buňka zahraniční řady `C.mustekMontazHodKc`;
    nevyplněná = zahraniční sazba montáže na stavbě (`C.montazHodKc` zahraniční řady), bez ní tuzemská — v kódu žádná
    sazba. Výchozí se neukládá, doplňuje se při skládání řady (jako výchozí nulová DPH), takže rozpracované zahraniční
    varianty se při otevření přepočítají, zamčené ne. Dialog zveřejnění upozorní, buňka v ceníku má nápovědu
    „jako montáž zahr.". Test `src/test_550_zahr_mustky.js` 13/0 (před změnou 3 FAIL), mutace 3/3.
  - **#551 (K37-I2) — „IČ:" v cizojazyčné nabídce.** Patička firmy (`{{FIRMA_PATICKA}}` ve Wordu OCK i PROJ, patička
    tiskového náhledu) nese EN „Company ID (IČ):", DE „Identifikationsnummer (IČ):", FR „Numéro d’identification
    (IČ) :". Čeština, smlouvy a krycí listy beze změny. Test `src/test_551_ic_preklad.js` 10/0 (před 8 FAIL),
    `overit_neprelozene.mjs` 22/0, mutace 4/4.
  - K37-N6 (mez délky můstku) a K37-I4 (ruční mazání zálohy před obnovou) podle J. V. beze změny.
## v2.11.3 — LH #546: lešení pro dokončení hlavy šachty jen u interiérové šachty, větev claude/lh-leseni-hlava

Nad integrací 1fb09b2 (v2.11.1), požadavek obchodu 29. 10. 2026. Na ostrém webu, Disku ani v Pipedrive nic. Verze
podle pravidla dne commitu; koordinace může přečíslovat.

- **Nové:** u nové **exteriérové** šachty je položka „LEŠENÍ – dokončení hlavy šachty“ ve výchozím stavu nevybraná —
  není v základní ceně ani v nabídce příplatků (ani když ji sloupec Výchozí zapíná). Interiérová šachta beze změny.
  Pravidlo `zobrazeniLeseniHlavaTyp` v `src/zobrazeni.js`, volané z `zobrazeniVychoziAplikuj` (nová zakázka) a při
  přepnutí typu šachty (`typSachtyPrepni`: interiér → exteriér položku odznačí, exteriér → interiér vrátí výchozí
  stav interiéru; jen když se typ opravdu změnil, zamčená varianta beze změny).
- **Ruční volba zůstává:** zaškrtnutí ve Volitelných nebo ve sloupci Nabídka si zakázka pamatuje (`leseniHlavaRucne`)
  a přepnutí typu ho nemění.
- **Uložené zakázky:** při otevření se nemění (stará nezamčená exteriérová varianta by jinak tiše změnila cenu);
  uzamčené varianty beze změny. Klon varianty si nese svá data.
- **Testy:** nový `src/test_leseni_hlava_typ.js` (pojistka: před změnou 14 FAIL, po ní 0), `test_vychozi_zaklad.js`
  a `test_nepocitat.js` srovnány s pravidlem; mutace „#546“ (7) v `mutace_jadro.mjs`, jádro rozšířeno o `zobrazeni.js`.
  Příručka obchodníka: věta u lešení.

## v2.11.2 — PF #545: Prodáno přesune deal do fáze „Vyhrané k podpisu SoD“, stav nemění — větev claude/pf-prodano-faze

Nad integrací 48f5dad (v1.11.1). Pokyn J. V. 2. 11. 2026: stav „Vyhrané“ rozbíhá v Pipedrive obchodně administrativní
proces, který má čekat na doručení podepsané SoD. Do Pipedrive se nic nevolá ani nezapisuje (jen simulátor), napojení
dál vypnuté. Verze podle pravidla dne commitu (v2.11.N); koordinace může přečíslovat.

- **Zamýšlený zápis Prodáno** (`pdZamyslenyZapis`, `netlify/lib/pd_prevod.mjs`): místo `status: 'won'` nese
  `stage_id` fáze „Vyhrané k podpisu SoD“; `status` se nikdy neposílá (deal zůstává otevřený). Fáze se hledá podle
  názvu v pipeline dealu (`pdFazeNajdi`), přenastaví ji proměnná `PIPEDRIVE_FAZE_PRODANO` (id nebo název). Řádek
  náhledu „Stav dealu“ → **„Fáze dealu“** (dnešní fáze → Vyhrané k podpisu SoD). Deal ztracený / smazaný / už vyhraný
  / nenačtený → „nelze, deal je …“; fáze nenalezena (jiná pipeline, přejmenovaná fáze, id z jiné pipeline) →
  **zápis se nepřipraví vůbec** (`patch: null`, `zastaveno`) a náhled řekne proč.
- **`/api/pd/nanecisto`:** parametr `faze: 'prodano'` místo `stav`; starý `stav` → 400 („obnovte stránku“); fáze čte
  `GET /api/v2/stages`. Klient `pdnPodklad(…, { faze: 'prodano' })`, `prodPdZapis` nese `fazeDealu`.
- **Texty:** karta Prodej, potvrzovací dialog, „čeká na odeslání“, příručka obchodníka a provozní příručka —
  „údaje krycího listu a přesun dealu do fáze Vyhrané k podpisu SoD; stav dealu (Vyhrané) se mění až po doručení
  podepsané SoD v Pipedrive“. Podklady `PIPEDRIVE_ROZHODNUTI_115.md`, `PIPEDRIVE_TOKEN_POSTUP.md`,
  `PIPEDRIVE_UPOMINKA_INTEGRATOR.md` (otázka pro integrátora: Make má navazovat na won, ne na fázi).
- **Simulátor:** pipeline „Obchod“ s fázemi 22–26 jako účet (26 = Vyhrané k podpisu SoD) a smyšlená pipeline bez té
  fáze; `GET /api/v2/stages` (filtr `pipeline_id`), `GET /api/v2/pipelines`, PATCH `stage_id` (neznámá fáze → 400,
  deal beze změny).
- **Controlling ověřen beze změny:** filtr „Vyhrané“ čte skutečný stav z Pipedrive (`pdStav`), prodej bere z Prodáno.
  Okno „Stav Pipedrive“ v hlavičce zůstává stav; fáze vedle něj jen jako **návrh** (roadmapa #545, pozn.).
- **Testy (pojistka):** `netlify/test_pd_nanecisto.mjs` 88/0 (nové #545 na starém kódu selhaly), `netlify/test_pd_simulator.mjs`
  60/0 (stages/PATCH na starém kódu selhaly), `src/test_controlling_c4.js` 44/0, prohlížečový `overit_pd_nanecisto.mjs` 22/0 (karta Prodej posílá `faze`, ne `stav`;
  texty bez „Vyhráno“). Mutace „#545“: serverové 11/11 a jádro 1/1 chycené.

## v2.11.1 — T2 #543: celé mutace v GitHub Actions do zelena, větev claude/t2-mutace-k6s6

Nad integrací 48f5dad (v1.11.1), podle Actions „Testy“ run 41391649224. Chování aplikace beze změny; na ostrém webu,
Disku ani v Pipedrive nic. Verze podle pravidla dne commitu; koordinace může přečíslovat.

- **K6-S6 — test znovu chytá mutaci (serverová část 6/10 byla 112/113):** od C4 #540 `ctrlProdej` převede datum
  prodeje-objekt na `null` a zakázka se přeskočí s důvodem „neplatný tvar“ bez výjimky, takže test přestal volat
  záchranu v `functions/controlling_export.mjs`. `netlify/test_controlling.mjs` teď výjimku vyvolá číselnou řadou jako
  objektem (poškozeno až v úložišti) a ověří, že poškozená zakázka je mezi přeskočenými s důvodem a export za období
  (podle prodeje i zamčení) projde s ostatními zakázkami. Ochrana v kódu byla v pořádku. Pojistka: s mutací 3 FAIL,
  bez ní 82/0.
- **Limit Actions:** `mutace-server` v 16 částech (~71 mutací) s limitem 100 min místo 10 částí s 90 min (části 1, 2
  a 5 limit zrušil); CLAUDE.md oddíl Mutace po částech, kompletní dokumentace (`manual/kompletni/provoz.json`)
  a její test `src/test_dokumentace_kompletni.js` srovnány.
- **Kontrola verze:** verze v2.11.1 odpovídá dni commitu (job „testy“ padal jen na ní).

## v1.11.1 — O-SECM #542: opravy nálezů security testu SEC-M, větev claude/o-secm-opravy

Nad integrací 0cc9335 (v27.10.6). Schválil J. V. 1. 11. 2026; zpráva `podklady/SEC_AUDIT_MAIN_28_10.md` (oddíl „Stav
oprav“), meze `BEZPECNOST_MEZE.md`. Chování aplikace pro uživatele beze změny; na ostrém webu, Disku ani v Pipedrive nic.
Verze podle pravidla dne commitu (v1.11.N); koordinace může přečíslovat.

- **SEC-M1 (střední, proces) — kontrola osobních údajů a tajemství před každým pushem:** hook `nastroje/hooky/pre-push`
  (zapíná `nastroje/instaluj_hooky.sh`, volají ho `testovaci_kolo.sh` i `pred_pushem.sh`) zkontroluje každý pushovaný
  commit (soubory i zprávu, i u tagu) a při nálezu push zastaví; workflow `.github/workflows/kontrola_udaju.yml` na push
  do všech větví a tagů `v*`. Výpis nálezu tajemství je maskovaný. CLAUDE.md (oddíl Testy): `--no-verify` zakázané.
- **SEC-M11 — mezery detekce:** `kontrola_udaju.py` čte vše, co Git verzuje (`git ls-files -co --exclude-standard`),
  binární přeskočí; nové vzory npm, `_authToken`, Google `AIza`, JWT, `sk-`/`sk-proj-`, 40 hex v konstantě s názvem klíče.
- **Opraveno (server, nízké):** hluboké vnoření těla → 400 místo 500 (M2, 12 funkcí); číslo nabídky — lineární jméno
  souboru a délka před ním (M3), strop a tvar čísla PROJ (M4); GET exportu controllingu s cizím Origin → 403 (M5);
  objekt v polích obnovy → 400 (M6); `__proto__` v programu a jeho obnově se neuloží (M7); jednorázová obnova drží zámek
  (M8); klíče zakázek ze souboru zálohy s lomítkem, `..` nebo řídicím znakem se přeskočí (M9).
- **Testy strážců:** archivace hlavního účtu vedlejším správcem (M12), zpoždění brzdy hesla v `mojeheslo`
  a `potvrdHesloSpravce` (M13).
- **Posouzeno bez kódu:** M10 (ref smaže J. V.), M14–M22; **M16 čeká na rozhodnutí J. V.**
- **Testy:** nová sada `netlify/test_secm.mjs` (60/0, nad v27.10.6 35 FAIL), `nastroje/test_pre_push.sh` (14/0, statické
  kontroly kola), `src/test_kontrola_udaju.js` (+12), `netlify/test_prava.mjs` (+4), `netlify/test_obnova.mjs` (B48 hledá
  zápis tokenu ve společné funkci); 31 mutací „#542“.

---

## v27.10.6 — C4 #540: kód controllingu podle rozhodnutí J. V. 27. 10. 2026, větev claude/c4-controlling-rozhodnuti

Nad integrací 60f8fd2 (v27.10.2) + C3 #537 (sloučeno). Rozhodnutí J. V. z dialogu nad `podklady/CONTROLLING_ROZHODNUTI.md`
(oddíl „Rozhodnuto 27. 10. 2026"). Výpočet jádra beze změny; na ostrém webu, Disku ani v Pipedrive nic.

- **Nové — tlačítko Prodáno (otázka 1)** na konci krycího listu OCK i PROJ (karta Prodej): u odeslané (zamčené) varianty
  zapíše datum prodeje a prodanou variantu (`v.prodano`, v zakázce jen jedna), **definitivně zamkne krycí list** (i volná
  pole a pole jen pro správce) a hlavičku jako po tisku SoD — hlídá server porovnáním s uloženou verzí; připraví zápis do
  Pipedrive (deal → Vyhráno, hodnota bez DPH, krycí list Backoffice): bez tokenu jen stav „čeká na odeslání" a náhled
  „Co by se zapsalo do Pipedrive" — do Pipedrive se nic nevolá (#510). Odemknout smí vedoucí a administrátor s důvodem;
  razítka, stav Pipedrive a stopu `zak.prodejHistorie` píše server (`prodServer` v `src/objednane.js`, volá
  `netlify/lib/zakazka_kontrola.mjs`). Potvrzovací dialog. Duplikát zakázky prodej ani stopu nedědí.
- **Controlling bere prodej z Prodáno** (`ctrlProdej`: hromadný export, rejstřík `ctrlRejstrikDny`, Popis); objednané
  příplatky jen doplní přiobjednané; starší zakázky jen s objednanými příplatky platí jako prodej dál. Nečitelné datum
  prodeje jde mezi přeskočené (K6-S6), nikdy tiše „mimo období".
- **Výchozí filtr stavu Pipedrive hromadného exportu = Všechny** (otázka 2); „Vyhrané" zůstává volbou.
- **Zaokrouhlení (otázka 4):** sloupec „Zaokrouhlení (Kč)" v souhrnu Kapitol nese u OCK i zaokrouhlení základu nahoru na
  tisíce (`CEIL` v `src/engine.js`); Řádky beze změny.
- **Podíly (otázka 5):** podíly skupin v Kapitolách dorovnané na 100 % metodou největšího zbytku (`ctrlPodilyNa100`).
- **Protokol exportů (otázka 6)** `program/controlling_exporty` je v otisku, ve stažené záloze i v kopii na Disk;
  obnova ho nepřepisuje (není částí obnovy). Test úplnosti záloh (N4) ho vede jako zálohovaný.
- **Verze struktury exportu 4 (otázka 12):** zvyšuje se při každé změně exportu (pravidlo u `CTRL_EXPORT_VERZE`);
  list Popis nově řádek „Změna struktury" a vysvětlení sloupců Zaokrouhlení a Podíl.
- **Stará ukázka smazána (otázka 11):** `podklady/ukazky/vyrob_controlling_export_v2.js` + `.xlsx`; `.md` odkazuje na
  `nastroje/ukazka_controlling_export.js`. Nová ukázka `podklady/controlling/UKAZKA_2026-CONTROLLING-EXPORT_v27.10.3.xlsx`
  (dvě zakázky s Prodáno), šablona podkladů přegenerovaná (verze 4, otázky Q4, Q6–Q8 podle rozhodnutí).
- **Navázání na P3 #536 (sloučeno do větve):** karta Prodej ukazuje náhled zápisu ze suchého běhu P3
  (`POST /api/pd/nanecisto` se `stav: 'won'`, podklad za prodávanou variantu, tabulka `pdnUiTabulka`); bez serveru nebo
  bez práva `crm.pipedrive` zůstává místní shrnutí `prodPdZapis`. Do zakázky se neukládá hotové tělo PATCH — klientovi
  se nevěří; odeslání (#510) ho spočítá na serveru ze zmrazených dat, zakázka nese jen stav „čeká na odeslání".
  Harness `overit_pd_nanecisto` +3 (pojistka: s chybou předání strany 3 FAIL).
- Bez kódu: záloha (otázka 3 — dělá O-T #529; sloučení s WIP O-T bez konfliktu), PROJ skupiny, účty Helios, termín
  šablony (listopad), sloupec „V nabídce" (nedělá se, #447/3 uzavřen).
- Testy: nová sada `src/test_controlling_c4.js` 43/0 (pojistka: nad 2ad47f4 9 FAIL; s novým modelem a starým
  `zamek.js` 5 FAIL), `test_prava` blok #540 (15 kontrol; nad 2ad47f4 6 FAIL + výjimka), `netlify/test_controlling.mjs`
  #540 (záloha, obnova, výchozí filtr; nad 2ad47f4 4 FAIL), `test_zalohy` N4 (nad 2ad47f4 1 FAIL),
  `test_ukazka_controlling` +4 (nad 2ad47f4 5 FAIL), `overit_controlling` +4 (karta Prodej). Mutace se značkou [#540].

## Podklady (bez nové verze aplikace) — C3 #537: příprava controllingu, větev claude/c3-controlling-priprava

Nad 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026 — příprava dokončení #500. Kód aplikace beze změny; na ostrém webu,
Disku ani v Pipedrive nic.

- **Rozhodovací podklad `podklady/CONTROLLING_ROZHODNUTI.md`** — 12 otázek pro dialog (nadpis ≤ 12 znaků, 2–4
  varianty, doporučení, dopad, odhad). Nálezy (1) zaokrouhlení OCK a (4) podíly Kapitol z ukázky 21. 10. dnešním
  kódem ověřeny — trvají. Nově: výchozí výběr „podle data prodeje" bere jen zakázky se záznamem objednaných
  příplatků (prodej bez příplatků z výchozího exportu vypadne); výchozí filtr „vyhráno" potřebuje deal id, které
  zadává jen správce ručně.
- **Šablona podkladů pro controlling** `podklady/controlling/SABLONA_PODKLADU_CONTROLLING.xlsx` + `POPIS.md`:
  Skupiny (budoucí účty Helios), Mapování PROJ (16 klíčů, navržené skupiny), PROJ sazby a hodiny (za roli),
  převodník CN–projekt, otázky Q1–Q10 k formátu a importu. Struktura z kódu, jen řádky VZOR se smyšlenými hodnotami.
  Nástroj `nastroje/sablona_podkladu_controlling.py`, test `src/test_sablona_controlling.js` 13/0 (pojistka:
  nový klíč ceníku PROJ → 1 FAIL; bez šablony 1 FAIL).
- **Ukázkový export dnešním kódem** `podklady/controlling/UKAZKA_2026-CONTROLLING-EXPORT_v27.10.1.xlsx` (konvence
  `TYP_rok-OBSAH_verze.přípona`, E1 #533) — 5 smyšlených zakázek, verze struktury 3. Nástroj
  `nastroje/ukazka_controlling_export.js` (`--json` vypíše i zjištění k #500), test `src/test_ukazka_controlling.js`
  22/0 (pojistka: výchozí filtr jako ukázka D1 → 2 FAIL, starý tvar slevy → 1 FAIL, bez nástroje 3 FAIL). Stará
  ukázka D1 (`podklady/ukazky/vyrob_controlling_export_v2.js`) po #504 nic nevyveze — rozhodnutí 11.
- **Nález B z testu J. V.** (náhled obnovy „Controlling – záloha tuto část nenese"): příčina — bez uloženého
  záznamu `program/controlling` (výchozí rozvržení z kódu) nese záloha `controlling: null` a obnova část přeskočí
  (`netlify/lib/zalohovani.mjs:80`, `netlify/functions/obnova.mjs:573`). Ověřeno pokusem, předáno koordinaci pro
  O-T #529; neopravováno.

## v27.10.5 — #529 O-T: nálezy J. V. z testu v26.10.12 na testengscalc, větev claude/o-t-test-26-10-12

Nad integrací 95a1356 (= test 2c0d71a + předávka; v26.10.12). Na ostrém webu, Disku ani v Pipedrive nic.

- **Falešná hláška „Zálohu se nepodařilo pořídit" (hlavní nález).** J. V. jednou klikl na *Zálohovat teď*
  a dostal žlutě „… poslední vynucená záloha je mladší než 10 minut", ač záloha z 9:42:54 v přehledu byla.
  Příčina: **automatická záloha po přihlášení správce** (`<den>T<hhmmss>-auto`) se počítala do 10minutového
  odstupu K3-N4 stejně jako ruční, takže první skutečné kliknutí do 10 minut po přihlášení dostalo 429;
  přehled navíc každou vynucenou zálohu (i automatickou) psal jako „ručně". Oprava: ruční zálohu blokuje
  odstupem **jen ruční** (`vynuceneLimit(klice, ted, druh)`), denní strop 20 za 24 h počítá dál všechny
  a automatickou blokuje každá. Přehled píše „automaticky po přihlášení". Když limit opravdu platí,
  server vrací i `posledni` a `posledniHotova` a karta šedě napíše „Poslední záloha z 9:42 je hotová.
  Další ruční záloha půjde v 9:52." (rozpracovaná: „… se právě pořizuje"); denní strop zůstává varováním.
  Druhé volání *Zálohovat teď* během běhu se připojí k prvnímu (jedno kliknutí = jedna záloha) a automatika
  po přihlášení nic nepořizuje, když se přehled záloh nenačetl. Proč automatika 27. 10. vůbec běžela, ač
  noční záloha z 3:00:31 byla, z obrazovky nejde zpětně zjistit (logy funkcí na testengscalc) — oprava
  falešnou hlášku odstraní v každém případě.
- **Pojistka retence fail-closed (postřeh T1 #528).** Záznam varování, který není objekt (text, číslo,
  true/false, pole — vzniknout může jen chybou zápisu), dřív `retenceDrzena` brala jako „nedrženo" a retence
  by mazala. Teď retenci v Netlify i úklid kopií na Disku drží, karta ho ukáže jako poškozený záznam
  a potvrdit ho jde **jen heslem hlavního správce** (i kdyby volba `ZALOHY_VOLBY.potvrditUbytek` dovolila
  všem); potvrzení ho nahradí čitelným záznamem. Přehled záloh vrací záznam tak, jak je (i `false`, `0`).
- **Texty v Nastavení → Databáze:** „1 účtů" → 1 účet / 2–4 účty / 5+ účtů (`onlineSklon`), „v přehledu
  N posledních", u obnovy „zapíše se N záznamů (N nových, N přepsaných)" a „N záznamů se nevešlo…" se
  skloňují. „Stáhnout zálohu" beze změny (J. V. ověřil, funguje).
- **Doplňky koordinace (test J. V. 27. 10.):**
  - **B — Controlling v náhledu obnovy.** Řádek „Controlling – … záloha tuto část nenese" nebyla ztráta dat: na
    serveru nebylo nic uloženého (platí výchozí rozvržení z kódu) a otisk nese `controlling: null`. Sekce zálohy jsou
    stejné jako před Z1 (zobrazení, popisy, slovník, controlling, zákazníci, podpisy, kniha smazaných, šablony).
    Náhled teď napíše neutrálně „výchozí rozvržení z kódu — na serveru není nic uloženého" (beze změny); má-li cíl
    uloženou odchylku, přeskočí se jako dřív (nic se nesmaže), jen s důvodem místo „nenese".
  - **C — rejstřík v náhledu.** Věta nově rozkládá počet: „rejstřík by pak měl N zakázek (na serveru teď X, nových ze
    zálohy Y — obnova nic nemaže…)". Kód počítá zakázky v otisku i v náhledu stejně (klíče `z/`); rozdíl 1 492 proti
    1 420 z testengscalc z obrazovky vysvětlit nejde — rozklad v náhledu ho při dalším pokusu ukáže.
  - **E — migrace ceníku #354.** Ceník ve starém tvaru (bez referenční šířky) dostane při zveřejnění `C.mustekKc`
    **vždy** ‹sazba› Kč/bm — dřív zůstal, když se lišil od platného, a paušál 25 000 Kč/ks se četl jako cena za bm
    (můstek vycházel jinak než ve schváleném návrhu). Dialog zveřejnění řekne „Můstek: paušál 25 000 Kč/ks nahrazen cenou
    ‹sazba› Kč/bm materiálu…". Ceník v novém tvaru se nemění. Import z Excelu: soubor ze starého ceníku (bez kladné
    ref. šířky) do ceníku v novém tvaru `C.mustekKc` nezapíše a řekne proč. **Na testengscalc už zveřejněný ceník
    (nový tvar s 25 000 Kč/bm) oprava sama nepřepíše** — správce nastaví ‹sazba› v Nastavení → Ceník a zveřejní.
  - **K9-I3 — otisky „před obnovou" po 6 měsících** (`RETENCE_ZALOH_BLOBS.predObnovouMesicu`, hranice jako
    u měsíčních); nejnovější z nich zůstává vždy, nepotvrzená pojistka úbytku je drží jako ostatní, ruční smazání
    správcem s heslem zůstává.
- **Testy:** `netlify/test_529_zalohy.mjs` (41; doplňky před opravou 6 FAIL), `src/test_354_mustky.js` +8 (E; před
  opravou 6 FAIL), `test_z2_retence` a `test_zalohy` N5 přepsané na nové pravidlo před obnovou. Mutace server „#529"
  23/23, „#523" 64/64 znovu, „#447" obnova/záloha controllingu 2/2; jádro „#529" 3/3, „#354" 13/13 (`cenik.js` nově
  v jádru mutací); `--kontrola` server 1060 / jádro 589. Node sady 268/0, prohlížečové dotčené zelené.
- **Testy (hlavní nález):** `netlify/test_529_zalohy.mjs` (33, před opravou 20 FAIL), `src/test_529_zaloha_klient.js`
  (17 — simulace přihlášení správce + kliknutí proti skutečnému limitu, kroky, dvojklik; před opravou 12 FAIL
  a reprodukuje přesně hlášku z testengscalc včetně „ručně, 1 účtů"), `src/test_z2_disk_retence.js` +4.
  T1 #528 „poškozený záznam → 409" nahrazen novým chováním. Mutace „#529" 17/17; dotčené „#522" 16/16,
  „#523" 64/64, „#527" 49/49, „#528" 3/3, „O7" 25/25, „O11" 10/10 (čtyři mutace K3-N4 a dvě K4-N13 / K9-N1
  přepsané na nový tvar kódu); `--kontrola` server 1054 a jádro 586 úseků v pořádku.

## v27.10.4 — P3 #536: příprava Pipedrive bez tokenu (simulátor, suchý běh zápisu), větev claude/p3-pipedrive-simulator

Nad integrací 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026 (vlna D, navazuje na #16, #113, #115, #116, #509, #510).
**Do skutečného Pipedrive se nic nevolá ani nezapisuje**; na ostrém webu, Disku ani v Pipedrive nic.

- **Sloučení s E1 #533 (koordinace):** CSV náhledu se jmenuje podle konvence `PIPEDRIVE_<číslo zakázky>-NANECISTO_<verze>.csv` (`nazevExportu('pipedrive-nanecisto')`, `pdnNazevSouboru` na ni deleguje); test `src/test_nazvy_souboru.js` 139/0 (pojistka: před úpravou 1 FAIL — tabulka nepokrývala druh).

- **Simulátor API Pipedrive** (`netlify/lib/pipedrive_simulator.mjs`): zapne ho `PIPEDRIVE_SIMULATOR=1`; napojený
  v jediném místě sítě (`pdZavolej`), takže překlad chyb, opakování u 429 i stránkování jdou touž cestou jako proti
  Pipedrive; má přednost i před tokenem. Smyšlená data: 230 dealů (dvě stránky s kurzorem, stavy open/won/lost/deleted,
  dealy bez organizace, osoby i čísla), organizace s číselným IČ, osoby (e-maily `@priklad.cz`, telefony +420 000 000 …),
  uživatelé, pole dealu a organizace podle dohodnuté tabulky (`pdPoleDohodnuta` v `pd_mapa.mjs`, volby podle účtu
  21. 10. 2026; „Platební kalendář SoD PROJ" chybí jako dnes v účtu). Chyby 401 / 404 / 429 / 500, scénáře
  `PIPEDRIVE_SIMULATOR_SCENAR` (token, limit, limitN, vypadek), denní rozpočet tokenů `PIPEDRIVE_SIMULATOR_ROZPOCET`,
  PATCH v paměti (vývoj #115). **Pojistka:** na Netlify jen s `PROSTREDI=test`; odmítne se u větve `main`
  a webu schaftscalc — důvod vidí správce v Nastavení → Mapa polí CRM (`/api/pd/pole` nese `rezim`
  a `simulatorOdmitnut`, nikdy token). Zapnutý simulátor hlásí červený pruh „SIMULÁTOR PIPEDRIVE".
- **Suchý běh zápisu** — karta „Co by se zapsalo do Pipedrive (náhled, nic se neodesílá)" na konci krycího listu
  OCK i PROJ (právo `crm.pipedrive`). `POST /api/pd/nanecisto` vrátí tabulku pole v Pipedrive → hodnota → zdroj
  v kalkulaci se stavy *zapíše se / nelze převést / chybí pole v CRM / dohledá zápis / nevyplněno*, kolize
  OCK × PROJ (zapíše se OCK) a „v Pipedrive je dnes …" u zakázky s číslem dealu. Podklad skládá prohlížeč
  (`src/pd_nanecisto.js`) z krycích listů **řídící** varianty, jen vedoucí strany (P6); převod dělá `pdNanecisto`
  (`pd_prevod.mjs`) **touž logikou jako zápis** — test hlídá, že řádky „zapíše se" = `custom_fields` + hodnota dealu
  z `pdZapisDealu`. Bez napojení podle dohodnuté tabulky (režim „dohoda"), se simulátorem i s porovnáním dealu.
  Funkce jen čte (mapa polí, uživatelé, deal) se stropem na uživatele. Export CSV pro integrátora
  `PIPEDRIVE_<rok>-<číslo nabídky>_v<verze>.csv` (konvence E1 #533 lokálně — koordinace po sloučení sjednotí).
- **Pro C4 #540 („Prodáno"):** `pdZamyslenyZapis(definice, strany, pole, spolecne, { stav: 'won' })`
  v `netlify/lib/pd_prevod.mjs` sestaví zamýšlený zápis bez sítě a bez UI — `patch` = přesné tělo
  `PATCH /api/v2/deals/{id}` (custom_fields + value/currency + `status: 'won'`) a tabulka náhledu s řádkem „Stav dealu"
  (kolize, je-li deal dnes prohraný; u smazaného „nelze"). V prohlížeči `pdnPodklad(ZAK, JEKLY, { stav: 'won' })` +
  `pdnTelo()` → `POST /api/pd/nanecisto` (nový parametr `stav`, whitelist open/won/lost; odpověď nese `patch`).
  Simulátor přijímá PATCH stavu dealu.
- **Oprava (nález simulátoru):** `/api/pd/dealy` a `/api/pd/deal` vracely odmítnutý token Pipedrive jako HTTP 401 —
  klient (`onlineApi`) ho bere za vypršelé přihlášení a obchodníka by odhlásil. Nově 502 jako u `/api/pd/pole` (#114).
- **Podklady pro J. V.:** `podklady/PIPEDRIVE_TOKEN_POSTUP.md` (kam vložit token a doménu na testengscalc, ověření bez
  prozrazení tokenu, výměna a zrušení, co se stane po zapnutí, simulátor), `podklady/PIPEDRIVE_UPOMINKA_INTEGRATOR.md`
  (koncept upomínky s otázkami z 21. 10., odesílá J. V.), `podklady/PIPEDRIVE_ROZHODNUTI_115.md` (dvě kalkulace
  na jednom dealu — 4 varianty, doporučení „vlastník podle Čísla nabídky v dealu", otázky s možnostmi).
- **Testy:** `netlify/test_pd_simulator.mjs` (54), `netlify/test_pd_nanecisto.mjs` (72), harness
  `overit_pd_nanecisto.mjs` (karta v prohlížeči), matice práv
  (`test_prava.mjs`) s novou funkcí. Pojistka: nad 62ea0c8 obě sady nejdou načíst (simulátor ani funkce neexistují);
  oprava 401 → 502 ověřena vrácením řádku (test spadne s 401). Mutace se značkou „#536" 15/15 chycených
  (+2 pro stav dealu).

## Dokumentace (bez nové verze aplikace) — D1 #535: kompletní dokumentace systému (jeden dokument), větev claude/d1-kompletni-dokumentace

Nad integrací 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026: jeden dokument rozdělený po částech a kapitolách se všemi
informacemi, podle kterého jde systém převzít. Kód aplikace beze změny; na ostrém webu, Disku ani v Pipedrive nic.

- **Jeden dokument (HTML + PDF A4, v27.10.1: 179 stran) s jedním obsahem na jedné straně** (2 úrovně, 2 sloupce,
  čísla stran v PDF): **Část I Obsluha** = příručka správce A1–A15 + příručka obchodníka 1–32 se snímky;
  **Část II Výpočty** = manuál výpočtu OCK V1–Vn podle šablony (kapitola „Co je nového“ se nebere, odkazy „kap. N“ → „kap. VN“); suchý běh zápisu a simulátor Pipedrive v P12 a přílohách;
  **Část III Provoz systému** (nová, `manual/kompletni/provoz.json`) P1–P13 + přílohy 1–4: schéma systému,
  prostředí a adresy, přístupy a proměnné prostředí (jen názvy), matice práv, úložiště Blobs a doba držení,
  retence záloh Netlify × Disk a obnova, verze a nasazení, testy, bezpečnost a přijatá rizika, dohled a plánované
  úlohy, havarijní postupy, integrace, odpovědnosti a autorství; API cesty a kdo je smí volat, slovník, kontrolní
  seznamy.
- Skládání `manual/kompletni/sestav.js` (+ `dokoncit.js` v prohlížeči, `sestav.sh` celý běh): části I a III
  vykresluje beze změny šablona `manual/sablona.html`, část II stojí ve vlastním shadow DOM; zdroje částí I a II
  netknuté. Sazba: nadpis drží s odstavcem, nedělitelný je jen obrázek s titulkem, žádné vynucené zalomení
  kromě titulní strany s obsahem.
- Test `src/test_dokumentace_kompletni.js` (92): API cesty, plánované funkce, proměnné prostředí a úložiště Blobs
  z kódu ↔ dokument oběma směry, retence a limity proti konstantám, zakázané vzory textu, skládání, vykreslení
  v Chromiu (obsah ≤ 1 strana A4). Pojistka: bez `manual/kompletni/` 0/2; bez řádků `/api/pd/stav`,
  `PIPEDRIVE_DOMENA` a `pd_stav` 88/4.

## Dokumentace (bez nové verze aplikace) — M9 #534: manuály jako souhrn faktů, obsah na jednu stranu, sazba bez děr, větev claude/m9-manualy-fakta

Nad integrací 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026: „odstraň z textu manuálu rozhodnutí a jeho historii … uprav velikost textu v obsahu tak, aby se obsah vešel na jednu stranu … ať zbytečně nevznikají prázdná místa.“ Kód aplikace beze změny.

- **Text = aktuální stav.** Příručka obchodníka, příručka administrátora i manuál výpočtu bez jmen, dat rozhodnutí, „od verze…“, „dříve/nově“, čísel nálezů a roadmapy; dlouhé odstavce jako odrážky, retence záloh jako tabulka Netlify × Disk (ověřeno proti `src/retence_zaloh.js`: 14 dní / 8 týdnů / 6 měsíců, ruční 7 dní, před obnovou se nemaže; Disk 7 dní / 8 týdnů / 6 měsíců). Manuál výpočtu: kapitola 17 „Rozdíly mezi verzemi“ (verze bez kódů a jmen), bez značek „nové / změna“.
- **Sazba.** Šablona příruček: bloky `odrazky` a `tabulka`; tiskový obsah menším písmem a bez vynuceného zalomení (obsah příručky správce se vešel z 2 stran na 1); snímek v tisku nejvýš ~½ strany; nadpisy drží s textem, celistvý jen rámeček snímku. Manuál výpočtu bez vynucené nové strany před každou kapitolou. PDF: obchodník 94 → 85 stran, správce 134 → 124, výpočet 28 → 21; stran zaplněných pod 50 % (mimo konec kapitoly) 2 / 4 / 0 → 0 / 0 / 0. Měření `manual/mereni_sazby.mjs`.
- **Test `src/test_manual_fakta.js`** (14 kontrol): zakázané vzory ve všech třech manuálech, sazba šablon, obsah příručky správce na jedné straně A4 (Chromium). Pojistka: nad 62ea0c8 12 FAIL, 2 OK (jen kontroly samotných vzorů); po úpravě 14/0. `test_prirucka_admin.js` zná nové bloky a místo „#354“ hledá „cena můstků podle rozměru“; `overit_manual.mjs` P6 hledá stav („vyřazenou stranu počítat nejde“), ne „zrušené“.

## v27.10.3 — ZA #539: sloupec Administrátor v Nastavení → Zobrazení, větev claude/za-zobrazeni-admin

Nad integrací 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026: „Do konfigurace zobrazení mi ještě přidej sloupec
zobrazení Administrátora. Ani já už nepotřebuji zobrazovat některé položky.“ Na ostrém webu, Disku ani v Pipedrive nic.

- **#539 — nový sloupec Administrátor** v matici Zobrazení (mezi Vedoucí a Doporučení) u všech prvků. Výchozí stav
  = vše zaškrtnuté, takže se nic nemění, dokud správce nic neodškrtne. Stará uložená matice bez sloupce = vše
  viditelné; počet „odchylek proti výchozímu rozdělení“ počítá i nový sloupec.
- **Skrytí je jen zobrazení.** Prohlížeč se ptá nové `zobrazeniVidi` (sloupec Administrátor); práva a server dál
  `zobrazeniSmi` (administrátor smí vždy) — skrytím nákladů, ceníku apod. si správce žádné právo nevezme.
  Náhled „Administrátor (skutečný pohled)“ ukazuje aplikaci podle sloupce. Ukazatele Náklad / Hrubý zisk / Marže
  se správci řídí sloupcem (ruční výjimka „zviditelnit pro běžného uživatele“ mu je nevrací).
- **Pojistka proti zamčení:** ozubené kolo Nastavení, Zobrazení, Uživatelé, Firma, Konfigurace, zveřejnění ceníku
  a vynucená záloha jsou pro administrátora zašedlé se zámkem 🔒 a vysvětlením; záložka Databáze (zálohy, obnova)
  v matici klíč nemá a skrýt nejde vůbec, tlačítka „Použít doporučení“ a „Vrátit na dnešní stav“ jsou tak vždy
  dostupná. `POST /api/zobrazeni` matici, která by zamčený prvek adminovi odebrala, odmítne (400, `kod: 'adminZamek'`);
  očista (i při obnově ze zálohy) drží zamčené prvky zaškrtnuté. Matice je po rolích, takže totéž platí pro
  hlavního správce.
- **Doporučení pro administrátora:** vše kromě složkové databáze `_DB` (karta úložiště a mazání ze složky —
  nepřipojuje se).
- **Testy:** `src/test_zobrazeni_admin.js` (30), `netlify/test_zobrazeni_admin.mjs` (13), oddíl #539 v
  `overit_zobrazeni.mjs` (13 kontrol, harness 159/0). Pojistka: nad 62ea0c8 model padá hned (chybí `zobrazeniVidi`),
  server bez změny `zobrazeni.mjs` 5 FAIL (matici se skrytým Nastavením uloží s 200), harness 12 FAIL. Cílené
  mutace „#539“ chycené 8/8. Příručka správce (`manual/admin/obsah.json`, A2) doplněná.

## v27.10.2 — E1 #533: jednotná konvence názvů exportovaných souborů, větev claude/e1-nazvy-exportu

Nad integrací 62ea0c8 (v27.10.1). Pokyn J. V. 27. 10. 2026: soubory se mají jmenovat podle toho, co skutečně
obsahují (ceník „Cenik_2026-OPR-CN-…" nese OCK i PROJ → `CENIK_2026-OCK+PROJ_27.10.1.xlsx`). Výpočet beze změny;
na ostrém webu, Disku ani v Pipedrive nic.

- **Nové — #533 konvence `TYP_<klíč>-<obsah>_<verze>.<přípona>`** pro všech 25 druhů souborů, které aplikace
  stahuje nebo tiskne do PDF: ceník varianty `CENIK_2026-OCK+PROJ_27.10.2.xlsx`, platný ceník, zakázka
  `ZAKAZKA_<číslo>_<verze>.json`, nabídky OCK/PROJ `NABIDKA_<číslo>-OCK-CZ.docx` (EN `PRICE-QUOTATION`, DE `ANGEBOT`,
  FR `DEVIS`), smlouvy `SOD_<číslo>-OCK|PROJ-<jazyk>`, plná moc, krycí listy `KRYCI-LIST_<číslo>-OCK-BACKOFFICE_<verze>`,
  tisk technické specifikace a detailů do PDF, protokol, controlling (`PREDKALKULACE_…`), záloha
  `ZALOHA_<den>-ONLINE-DB_<verze>.json`, konfigurace, slovník, nepřeložené fráze, data specifikace. Bez mezer
  a diakritiky. Dokumenty pro zákazníka verzi aplikace nenesou. Jediné místo: `src/nazvy_souboru.js`.
- **Beze změny (výjimky):** kopie zálohy na Disk `otisk_RRRR-MM-DD.json(.gz)` a `posledni_kopie.json`,
  `_nastaveni.json`, `_program.json`, šablony `.docx` a jejich jazykové mutace, přílohy poznámek.
- **Import:** jméno souboru nekontroluje nic — staré soubory (`zakazka_….json`, `CENIK_….xlsx`,
  `zaloha_online_….json`, `cenik_platny_v….json`, `konfigurace_….json`) se načtou dál.
- Tabulka starý → nový název: `podklady/NAZVY_SOUBORU.md`. Test `src/test_nazvy_souboru.js` (133 kontrol, pojistka:
  nad 62ea0c8 se starým kódem 18 FAIL); mutace se značkou [#533] (4).

## v27.10.1 — A1 #530: poznámka o původním autorství v kódu, větev claude/a1-autorstvi

Nad integrací 1820f81 (pokyn J. V. 27. 10. 2026: „stačí pouze v kódu, že jsem původním autorem této aplikace").
Chování aplikace ani UI beze změny; na ostrém webu, Disku ani v Pipedrive nic.

- **#530 — autorská poznámka.** Jednotné znění „Autor programu Jaroslav Vendl (2026)" (zkrácené znění, pokyn J. V.
  27. 10. 2026) v novém `AUTORSTVI.md`, v hlavičkách
  `src/engine.js`, `src/cenik.js`, `src/ui/common.js`, `netlify/lib/sdilene.mjs`, `build.py`, `README_ZDROJAKY.md`
  a jako HTML komentář hned za `<!DOCTYPE html>` v každém sestaveném `dist/kalkulacka*.html` (vkládá `build.py`;
  když se vložit nepodaří, sestavení skončí chybou).
- **Test `src/test_autorstvi.js`** ověří přesné znění ve všech výskytech i v sestavení — smazání nebo změna =
  test, kolo i Actions spadnou. Pojistka: nad 1820f81 0/12, po změně 12/0. Mutace se značkou [#530]
  (smazání hlavičky `engine.js`, změna textu v `lib/sdilene.mjs`) chycené 1/1 + 1/1.
## Dokumentace (bez nové verze aplikace) — M8 #532: rozšířená příručka pro administrátora, větev claude/m8-prirucka-admin

Nad 1820f81 (v26.10.12). Pokyn J. V. 27. 10. 2026: „rozšířený uživatelský manuál i s informacemi pro administrátora … kompletní balíček informací“. Kód aplikace beze změny.

- Část A (15 kapitol, 62 kroků, 32 snímků správce): role a práva, Nastavení po záložkách, ceník a verze, zálohy a obnova, provoz (engscalc / testengscalc, Netlify, GitHub, Disk, Pipedrive), testování, řešení potíží; bez hesel, hodnot proměnných a skutečných cen. Část B: celá příručka obchodníka.
- Zdroj `manual/admin/obsah.json`, sestavení `manual/admin/sestav.sh` + `spojit.js`, snímky `manual/snimky_admin.mjs`; test `src/test_prirucka_admin.js`, `overit_prirucka_admin.mjs`. Hotová příručka do repa nejde.

## Dokumentace (bez nové verze aplikace) — M7 #531: 3. vydání vizuálního manuálu výpočtu OCK pro v26.10.12, větev claude/m7-manual-vypoctu

Nad 1820f81 (v26.10.12). Pokyn J. V. 27. 10. 2026: „kompletně aktualizovat manuál všech výpočtů o novinky mezi
jednotlivými verzemi". Kód aplikace beze změny.

- **Dokumentace:** interní „Jak kalkulačka počítá OCK" — 3. vydání (28 stran A4, HTML + PDF), platí pro v26.10.12.
  Proti 2. vydání (v15.10.14): můstky podle rozměru — materiál vč. zábradlí a montáž (#354, kap. 11 a 15, vzorový
  můstek 1 000 mm), střecha přes nejvyšší můstek (#356), měď jen se zastřešením a podle přepsané plochy (K29-N1, #451),
  příznak „cena dle nabídky" (S13), izolační dvojsklo (#517), lakovna B (K6-W5), standard můstku jen délka, cenové
  výjimky s rozsahem a plochou pásu (B155, B178, B165, B183), kontroly můstků (#355, K3-N17), lešení ve specifikaci
  (S12), kotvení přes můstky (#519), šířka skla bočního světlíku (#442); kap. 17 = přehled změn po verzích a co se
  chystá (#525, #500, #159). Vzorová šachta vychází na stejná čísla jako ve 2. vydání (zkušební ceník 1 317 000 Kč).
  Hotový manuál se do repozitáře neukládá.
- **Nástroj `manual_vypocet/`:** `data.js` spočítá jádrem všechna čísla (vzor VZOR v1.00 ext/int a varianty;
  zkušební ceník + smyšlené doplnění: 6 h statiky opláštění, můstky ref. šířka 1 600 mm, 8 h + 8 h/bm, min 16 h,
  500 Kč/h), `sablona.html` (karty, SVG schémata, `{{klíč}}`), `sestav.js` (HTML s `data-k` u každého čísla, PDF
  přes Playwright/Chromium, okno 794 px; `--snapshot` zapíše `cisla_vydani.json`), `sestav.sh` (výroba + test).
- **Test `src/test_manual_vypocet.js`** 12/0 (s `KNG_MANUAL_HTML` 14/0): šablona celá dosazená, každé číslo HTML =
  jádro, čísla vydání (`cisla_vydani.json`, 629) = dnešní jádro. Pojistka: změna vzorce montáže můstků v jádře
  (max → min) → 1 FAIL; podvržené číslo a neznámý klíč chycené. `nastroje/kontrola_udaju.py` hlídá i `manual_vypocet/`.

---

## v26.10.12 — O-K9 #527: opravy nálezů nezávislého auditu záloh K9 #526, větev claude/o-k9-zalohy

Nad integrací bab9a7c (v26.10.10 = Z1 #522 + Z2 #523 + zpráva K9 + příručka M5). Zpráva auditu
`podklady/K9_AUDIT_ZALOH_26_10.md`; opraveno v pořadí auditu. Na ostrém webu, Disku ani v Pipedrive nic.

- **K9-V1 (V) — obnova ze starého jednolitého otisku po výřezech.** Otisk do v26.10.7 (bez `casti`) bere
  obrazovka jako jednu část 0 a náhled i obnovu posílá po 15 záznamech (server výřez `cast: 0` uměl). Do teď
  šel jedním požadavkem — u 792 zakázek 54 s, funkce spadla na limitu 10 s a náhled nevznikl. Přehled nese
  u takového otisku `stary: true`.
- **Pojistka úbytku jako celek (K9-S1, S2, S2b, N1, N2, N7; výchozí volby koordinace).** Noční otisk se
  porovnává s předchozím nočním **i s maximem každého údaje za posledních 30 dní** (`RETENCE_ZALOH_POJISTKA.oknoDnu`,
  prahy beze změny 90 % / 95 % / šablony a podpisy) — „salám" −4 % zakázek za noc dřív prošel 14 nocí, teď
  zastaví retenci první noc. Bez nočního otisku se porovná s vynucenými (N7), otisky „před obnovou" se neberou.
  Nepotvrzené varování se **nepřepisuje**: další (noc i Disk) se přidá do `dalsi` (bez duplicit téhož dne
  a zdroje), hlídka řekne, kolik jich čeká; potvrzuje se nejstarší a retence stojí, dokud nejsou potvrzená
  všechna. Potvrzení zapíše **základ** (`retence-zaklad` = den potvrzeného úbytku) — od něj se porovnává,
  takže záměrný úbytek se nehlásí znovu. Potvrzení po ověření hesla záznam čte znovu a zapíše jen při shodě
  dne, času a zdroje, jinak 409 (N1; klient posílá i `kdy`). Nepotvrzený záznam bez platného `kdy` retenci
  drží (fail-closed, N2) a hlídka ho ukáže.
- **Volby koordinace (konstanty `ZALOHY_VOLBY` v `netlify/lib/zalohovani.mjs`, J. V. je může změnit):**
  úbytek potvrzuje **jen hlavní správce** (ADMIN_EMAIL) se svým heslem — ostatní správci 403 a v kartě
  „Potvrdit úbytek může jen hlavní správce" (K9-I7); otisk **„před obnovou" smaže jen ručně** správce s heslem
  (Obnovit ze zálohy… → Smazat tento otisk…, akce `smazat-pred-obnovou`, ne během obnovy), jinak nikdy
  (K9-I3); `zaloha_nocni` je plánovaná funkce bez `path` a bez přesměrování (test, K9-I9 — na ostrém ověří J. V.).
  Přehled vrací `smi` (co přihlášený správce smí).
- **K9-S5 — retence nesmaže zdroj rozběhnuté obnovy.** Token obnovy nese `zdrojOtisk` / `zdrojSoubor`
  (obrazovka ho posílá už v `zacatek`, dávka ho doplní); retence klíč živé obnovy vynechá (`chranene`), živý
  token bez zdroje ji zastaví celou, vypršelý (hodina nečinnosti) nedrží nic. Předpona a platnost tokenu
  žijí v `lib/zalohovani.mjs`.
- **K9-S6 — úklid Disku podle času serveru** (`z.kopieDisk.kdy`); bez něj, nebo když se hodiny počítače
  liší o víc než den, nesmaže nic a řekne proč (dřív hodiny o rok napřed smazaly 31 z 33 kopií).
- **K9-S4 — přehled nečte staré otisky celé:** `otiskSouhrn` starému otisku při prvním čtení zapíše souhrn
  (počty, `stary: true`, bez velikosti) a dál se čte jen souhrn (přehled, pojistka, poslední noční).
  Retence maže souhrn vždy se svým otiskem.
- **Malé opravy N:** K9-N3 hotový otisk se bez `prepsatHotovy` nepřepisuje (druhý noční běh ho už nesmaže;
  `porizOtisk` a otisk před obnovou přepořizují jako dřív); K9-N4 retence čeká, když novému otisku chybí
  část; K9-N5 jednorázová obnova (bez `faze`) pořizuje otisk před obnovou v rozpočtu a u velké DB odmítne
  **409 `obnovaPoFazich`** (rozpracovaný otisk uklidí, nic nezapíše); K9-N6 rozpočet kroku otisku se hlídá
  i po každé zapsané části. Informativní K9-I2, I5, I6 (a známé meze I1, I4, I8) zůstávají — roadmapa #527.
- **Roadmapa:** #526 omylem ležela v poli `_comment` (nevykreslovala se) — přesunuta do položek, nálezy
  označené; nová #527.
- **Testy:** nový `netlify/test_o_k9_zalohy.mjs` 55/0 (pojistka: nad lib/funkcemi z bab9a7c 25 FAIL);
  `test_zalohy_objem` +6 (K9-V1 ve vm nad funkcemi pod limitem; pojistka: s online_ui.js z bab9a7c 3 FAIL),
  `test_zalohy` +3 (K9-S4), `src/test_z2_disk_retence` +3 (K9-S6), `src/test_o7_kopie_klient` +3 (K9-N2, S2);
  přizpůsobené záměrné změny (seznam varování, fail-closed, okno v prazích). Mutace: 35 nových `#527`
  + 14 přecílených (#151 N3/N5/N6, O7, O11, #522, #523 — značka „[#527]"), filtr „#527" 49/49 chycených.
  Reprodukce K9 (`podklady/K9_pokusy/spust_vse.sh --objem`): viz PREDAVKA.
## v26.10.11 — M6 #354: cena můstků mezi budovou a OCK podle rozměru (materiál vč. zábradlí + montáž), větev claude/354-mustky-cena

Nad M5 (9484ef4, v26.10.10). Návrh schválil J. V. 26. 10. 2026 (artefakt „Můstky #354 — návrh"). Body 3 a 4
rozboru K13 zůstávají vyčleněné (#355, #356), bod 5 je #519.

- **Ceník (HRUBÁ OCK):** `C.mustekKc` zůstává, nově **„Můstek mezi budovou a OCK vč. zábradlí – materiál"**,
  Kč/bm délky při referenční šířce, bez montáže. Nové buňky `C.mustekRefSirkaMm` (Můstky – referenční šířka, mm),
  `C.mustekMontazHodKc` (Montáž můstků, Kč/hod — za člověkohodinu, nezávislá na `C.montazHodKc`),
  `C.mustekMontazZakladHod` (hod/ks), `C.mustekMontazBmHod` (hod/bm), `C.mustekMontazMinHod` (hod/ks).
  Controlling: materiál zámečníci, montáž stavební práce, hodiny a referenční šířka „není náklad".
- **Výpočet** (`mustkyRozpad` v `engine.js`): šířka můstku = šířka šachty, délka = `mustekHloubkaMm`
  (prázdná/neplatná = 1 000 mm). Na kus materiál = délka × `C.mustekKc` × šířka / ref. šířka, hodiny =
  max(min, základ + za bm × délka), montáž = hodiny × sazba; × počet. Kalkulace dva řádky
  **MŮSTKY VČ. ZÁBRADLÍ – MATERIÁL** a **MONTÁŽ MŮSTKŮ** (ceníková vazba obou). Příklady (šířka 1,6 m):
  0,6 m = 23 560, 1 m = 35 000, 1,5 m = 50 900, 2 m = 66 800, 3 m = 98 600 Kč náklad. Zastřešení nad
  nejvyšším můstkem ze šířky šachty × délky.
- **Historie (podmínka J. V.):** nový vzorec platí jen u ceníku s kladnou referenční šířkou. Ceník varianty je
  zamrzlý a import chybějící klíč doplní nulou, takže **zamčené varianty a ceník zveřejněný před #354 počítají
  dál paušál × počet** (jeden řádek, střecha ze starého pole šířky, specifikace starou větou) — test bajt po
  bajtu proti jádru 9484ef4. **Zveřejnění ceníku** (online i složka, `progKontext`) starý ceník migruje
  (`cenikMigraceMustku`): nové buňky výchozími hodnotami z kódu (od #548 / K10-S2 v kódu nejsou), `C.mustekKc` = výchozí sazba
  (ponechá, co správce vyplnil nebo proti platnému ceníku změnil); dialog změny vypíše. Rozpracované varianty se
  pak přepočítají samy (pravidlo 31. 7.). **Po nasazení je potřeba ceník jednou zveřejnit** — do té doby paušál.
- **Zadání šachty:** pole **Délka můstku (mm)**, šířka jen zobrazená (= šířka šachty); `mustekSirkaMm` se už
  nezadává a nový výpočet ho ignoruje. Kontrola před nabídkou: prázdná délka → „Doplňte délku můstku… počítá se
  1 000 mm", chybějící sazba montáže → upozornění. **Standard OCK:** kontrola šířky (max / na šířku OCK) odpadla
  (i z Nastavení), délka max 1 000 mm zůstává („Délka můstku").
- **Specifikace a nabídka:** jeden řádek „N ks, rozměr Š × D mm (šířka × délka), ocelová konstrukce vč. zábradlí
  a montáže" (TS_MUSTKY), cena v základu OCK = náklad + přirážka; překlad EN/DE/FR vzorem v `preklad.js`.
- **Testy:** nový `src/test_354_mustky.js` 61/0 (pojistka: nad 9484ef4 14 FAIL a pád); upravené
  `test_standard.js` (šířka se nehlídá), `test_mustky.js` (Délka můstku), `test_cenik_barvy.js` (jednotky mm,
  hod/ks, hod/bm), `test_profil_neznamy.js` (popisné pole `mustky` mimo otisk), `test_controlling.js` beze změny
  (mapování doplněno). Mutace jádra „#354" (13 nových, P7 přecílená).
- **Příručka:** kap. 11 — délka a šířka můstku, „Jak se počítá cena můstku", ceník pro správce a zveřejnění,
  nový krok postupu (Délka můstku); slovníček „nelze posoudit".

---

## v26.10.10 — M5 #524: příručka obchodníka bez „Co je nového", postupy krok za krokem se snímky, tisk podle A4, větev claude/m5-prirucka-obrazky

Nad integrací 48ab0a4 (v26.10.8) se sloučenou Z2 #523 (v26.10.9). Pokyn J. V. 26. 10. 2026: „odstraň z příručky
sekce ‚co je nového', začni až seznamem. přidej do všech sekcí obrázky na vysvětlenou krok za krokem."
Aplikace se nemění — jen příručka (`manual/`) a její kontroly.

- **Bez „Co je nového":** z `manual/obsah.json` odešlo 47 bloků novinek; úvodní strana nese jen název, verzi
  aplikace a datum, hned pod ní je obsah, upozornění k příručce (zkušební ceník, vymyšlená jména, jak číst
  postupy) až za ním. Chování popsané jen v novinkách přešlo do kapitol: značka {TERMIN} v kapitole V.
  (kap. 14, 23), Akce mimo Prahu, jednostupňová dokumentace, úvod nabídky PROJ, autorský dozor a nabídka bez
  studie (kap. 25), můstek nad 6 000 mm a střecha přes nejvyšší můstek (kap. 11), měď (kap. 17), zábrana pod
  0,6 m, dotisk s uloženými texty a název akce ve specifikaci (kap. 23), velká zakázka nad 4 MB (kap. 6),
  zálohy po částech a stahování po stránkách (kap. 30); opravy textu podle snímků (kap. 3 tlačítka v hlavičce,
  kap. 9 kurz v hlavičce jen s právem pole Globální přirážka). **Pravidlo:** změnu chování popsat v příslušné
  kapitole, novinky jen v CHANGELOG — `manual/sestav.sh` příručku s „Co je nového" nesestaví.
- **Postupy krok za krokem:** nový blok `kroky` v `manual/sablona.html` — číslo kroku, věta, vlastní snímek
  a na něm červený rámeček se šipkou na prvek, na který se kliká (šipka si najde místo mimo popisky; velikost
  stejná na obrazovce i na papíře). 90 kroků ve 27 kapitolách; bez postupu jen kap. 2 (role), 28 (co nevidíte),
  31 (slovníček hlášek), 32 (kontakt) — není v nich co dělat. Nenalezený cíl kliknutí hlásí `PRIRUCKA.nesedi`.
- **Snímky:** `manual/snimky_auto.mjs` má ~50 nových scén (přihlašovací okno a červená lišta před přihlášením,
  Můj profil, změna hesla, nová zakázka a našeptávač, zákazníci, přehled a lišty rozpracované i odeslané
  zakázky, přepnutí na Zahraničí s dialogem, zadání, opláštění po stěnách, ATYP, příplatky, vlastní položka,
  sleva, podmínky, tisk nabídky a lišta náhledu, krycí list a SoD, PROJ, dialog po změně ceníku, Nastavení →
  Databáze jako správce). Zkušební ceník nese kurz EUR a tři zahraniční odchylky, stropy slev 5/15 %; jméno
  správce a adresa serveru se na snímku nahrazují vymyšlenými. Dialogy aplikace se na snímek vrací pravé.
- **Tisk (nález M4):** snímek se v tisku zmenšuje přes `zoom` podle šířky A4 (702 px), ne okna — `transform`
  nechával snímek v rozvržení v plné šířce a Chrome při tisku zmenšil CELOU stránku na dvě třetiny, ze širšího
  okna snímky ořízl. Do snímků nejde tiskový stylopis aplikace (schovával tlačítka) ani její `@media
  (max-width)`. Výklad (slovníček) se dělí přes stránky. PDF z okna 794 i 1400 px je stejné (92 stran, 3 MB).
- **Testy:** nový `src/test_prirucka_postupy.js` 22/0 (pojistka: nad šablonou a obsahem z 48ab0a4 14 FAIL);
  `overit_manual.mjs` +5 kontrol (bez Co je nového, obsah první, ≥ 60 kroků, kroky se snímkem a cílem, M4 tisk)
  57/0; `manual/overit.js` +3 kontroly; `test_termin_kapitola` 44/0, `test_zamek_strany` 52/0,
  `test_oplastit_prohluben` 7/0.

---

## v26.10.9 — Z2 #523: nová pravidla mazání záloh (Netlify Blobs i Disk Google) a komprese otisku, větev claude/z2-retence-zaloh

Nad 48ab0a4 (Z1 #522, v26.10.8). Rozhodnutí J. V. 26. 10. 2026: ostrý engscalc nese ~114 MB otisku za den,
automatické otisky přibývají při každém přihlášení správce a otisky do 19. 10. 2026 se dosud nesměly smazat nikdy.

- **Jedno pravidlo pro server i prohlížeč** — nový modul `src/retence_zaloh.js` (server ho bere přes
  `netlify/lib/retence_modul.cjs`, do aplikace jde buildem). Věk = dny od data zálohy (dnes = 0); týden
  pondělí–neděle, týdenní záloha = nedělní, chybí-li, nejbližší starší v týdnu (= nejnovější záloha týdne);
  měsíční = první záloha kalendářního měsíce, drží se, dokud není starší než 6 kalendářních měsíců
  (z 26. 4. se maže záloha z 26. 10.); záloha s datem v budoucnosti se nemaže; nejnovější nikdy.
- **Netlify Blobs:** noční otisky 14 dní, týdenní 8 týdnů, měsíční 6 měsíců; vynucené (`-rucne`, `-auto`)
  7 dní; „před obnovou" nikdy. **Výjimka RETENCE_OD zrušená:** ze starých otisků (do 19. 10. 2026) zůstává
  jen první z každého měsíce (měsíční lhůta 6 měsíců platí i pro ně) — staré denní a nedělní odejdou,
  i když by je jinak držela 14denní / 8týdenní lhůta (doslovné znění rozhodnutí). Pojistky beze změny:
  nový otisk musí existovat, pokles zakázek/účtů pod 50 % zastaví retenci (K3-N13, K4-N13), maže se jen
  s podloženou kopií na Disk mladší 7 dní (N6, K3-N1, K4-N14), s otiskem odchází souhrn i části.
  **Rozpočet mazání:** retence v noční funkci maže nejvýš do 20 s od začátku běhu (první noc po nasazení
  maže desítky zářijových otisků po desítkách částí); zbytek (`zbyva`) dokončí další běh téže noci,
  den (`nocni-dokonceno`) se uzavře až po celé retenci. Pořadí u otisku: manifest → souhrn → části po dávkách.
- **Disk Google:** po každé ÚSPĚŠNÉ kopii aplikace ve vybrané složce „_Zaloha Netlify DB" smaže staré kopie:
  posledních 7 dní + týdenní 8 týdnů + měsíční 6 měsíců. Maže jen soubory přesně tvaru
  `otisk_RRRR-MM-DD.json` / `.json.gz` (ne podsložky, `posledni_kopie.json`, `otisk_… (1).json`), nikdy
  nejnovější ani právě zapsanou kopii; nic, když server záznam kopie nepřijal, když složka nemá to jméno,
  nebo když znovu přečtený zapsaný soubor nesedí velikostí či SHA-256. Hláška po kopii řekne, kolik a které
  kopie smazala (`kopieDiskUklid` / `kopieDiskUklidText` v `src/ui/online_ui.js`).
- **Komprese — měření** (`nastroje/mereni_komprese_otisku.mjs`, smyšlená data v tvaru aplikace, 792 zakázek):
  text zakázek gzip −99 %, base64 příloh −25 %, směs blízká engscalc (123 MB) **−31,9 %**, s fotkou u každé
  druhé zakázky −40,8 %, s 300 kB příloh u každé −28,3 %. Gzip 4MB části ~100 ms CPU, rozbalení ~20 ms.
  Nad prahem 30 % → zavedeno:
  - **části otisku v Blobs** jako gzip JSON v binárním blobu (`ctiBin`/`zapisBin` v `sdilene.mjs`; base64
    by úsporu u příloh snědl), manifest a souhrn nesou `komprese: 'gzip'` a `ulozenoB`; čtení umí starý
    nekomprimovaný otisk (Z1) i jednolitý; neznámý formát = výjimka s důvodem. Noční log ukazuje i uloženou
    velikost. Paměť a čas: jedna část 4 MB naráz, komprese ~0,1 s na část — kroky (5 s / 20 s) i limity
    (1 GB, 10 s / 30 s) platí dál.
  - **kopie na Disk** `otisk_RRRR-MM-DD.json.gz` (CompressionStream; prohlížeč bez něj zapíše `.json` jako
    dřív); SHA-256 a velikost se počítají ze zapsaných bajtů. **Obnova „ze souboru" `.json.gz` načte**
    (pozná gzip podle prvních bajtů, rozbalí DecompressionStream). Server přijme záznam `.json.gz`
    (`zaloha_vynuceno`) a podloží jím retenci (`kopieDiskPodlozena`); starý `.json` platí dál.
  - **Hlídač záloh koordinace** musí na Disku hledat i `otisk_RRRR-MM-DD.json.gz` (oznámeno).
- **Zálohy se mají zvětšovat (doplnění zadání, pokyn J. V. 26. 10. ~13:35):** „nenadálé zmenšení musí být
  oznámené a schválené, jinak se staré zálohy nesmí mazat." Pojistka K3-N13/K4-N13 rozšířena: retence
  (Netlify i Disk) stojí, když nový noční otisk proti předchozímu nočnímu má **velikost dat < 90 %**, **zakázek
  nebo účtů < 95 %** (dřív < 50 %) nebo **méně šablon či podpisů** (jakýkoli úbytek). Prahy na jednom místě
  (`RETENCE_ZALOH_POJISTKA`, `retenceZalohPokles` v `src/retence_zaloh.js`); velikost se bere nekomprimovaná,
  otisk nově nese `pocetSablon` a `pocetPodpisu` (starší otisky bez nich se v tom neporovnávají). Oznámení:
  záznam `retence-varovani` s textem, co kleslo a z kolika na kolik, hlídka v Nastavení → Databáze
  a hláška po přihlášení správce, řádek „VAROVÁNÍ" v logu `zaloha_nocni`. Schválení: stávající
  `retence-potvrdit` s heslem správce pro konkrétní den. **Výchozí volba Z2: bez potvrzení se nemaže nikdy —
  zrušeno i dosavadní samovolné uvolnění po 30 dnech** (pro velikost i počty; úložiště mezitím roste,
  hlídka svítí). Potvrzený úbytek téhož dne se dalším během noci znovu nehlásí.
  **Disk:** před úklidem prohlížeč porovná nekomprimovanou velikost nové kopie s předchozí kopií ve složce
  (u `.json.gz` rozbalí proudem a sečte bajty); pod 90 % nic nesmaže a ohlásí to serveru
  (`POST retence-varovani-disk` — server úbytek přepočítá a text napíše sám, nepotvrzené varování nepřepíše),
  takže stojí i retence v Netlify; nepotvrzené varování z noci zastaví i úklid Disku; potvrzení pro tentýž
  den ho pustí. Záznam kopie (`kopie-disk`) vrací čerstvý stav pojistky.
- Testy: nový `netlify/test_z2_retence.mjs` (tabulka 20 případů přes přelomy týdnů, měsíců a roku, staré
  zářijové klíče; simulace nocí 27. 10. 2026 – 10. 5. 2027 s ručně sestaveným stavem ke 4 dnům; provedení
  nad úložištěm s pojistkami; rozpočet a navázání v noční funkci; komprese; záznam `.json.gz`) — nad kódem
  v26.10.8 25 OK / 34 FAIL, po změně 64/0; nový `src/test_z2_disk_retence.js` (tabulka jmen na Disku,
  simulovaná složka File System Access, pojistky, obnova `.gz`) — se Z1 9/2 + výjimka, po změně 33/0.
  Upravené: `netlify/test_zalohy.mjs` (N5 a K3-N13 na nové pravidlo, 162/0), `src/test_o7_kopie_klient.js`
  (zápis bajtů, 20/0). Mutace: #151 N5 přecíleny na nový modul, nové #523 (pravidlo, staré otisky, rozpočet,
  komprese, úklid Disku, obnova .gz, server .json.gz, pojistka úbytku). Doplnění: `test_z2_retence.mjs` nad stavem
  před doplněním 69 OK / 20 FAIL → 89/0, `src/test_z2_disk_retence.js` 35/8 → 43/0; `test_zalohy` a `test_o7_kopie_klient`
  upraveny na prahy 95 % a bez uvolnění po 30 dnech; mutace O7/O11 přecíleny. `test_zalohy_objem.mjs` (Z1) nově
  s binárním úložištěm — otisk 900 zakázek / 20 MB se pořídí komprimovaný v simulovaných limitech kroků (30/0).
  `overit_online.mjs` (prohlížeč): kopie `.json.gz`, úklid Disku, obnova z `.gz`, hlídka bez 30denního zhasnutí — 273/0.
- **Nález u Z1:** mutace „#522: výřez části otisku bere celou část" přežívala už na čistém Z1 (48ab0a4) — test objemu
  hlídal jen čas, a celá část se v simulaci do limitu vešla. `test_zalohy_objem.mjs` nově ověří, že dávka obnovy
  nese nejvýš 15 záznamů → chycená; filtr „#522" teď 16/16 (31/0).
- **Výsledky:** mutace serveru filtr „#523" **64/64 chycených**, přecílené „#151 N5:" 5/5, „#151 N6: záznam kopie…"
  1/1, „O5: K3-N1 jméno…" 1/1; `--kontrola` 999 úseků; `spust_testy.sh` 265 / 0 / 1 přeskočeno;
  `testovaci_kolo.sh --jen build,staticke` VŠE ZELENÉ (statické 4/4).

## v26.10.8 — Z1 #522 (kritické): ostrý web bez záloh — otisk databáze po částech, záloha po stránkách, větev claude/z1-zalohy-oprava

Nad 4f2cc86 (integrace v26.10.7). Hlášení J. V. 26. 10.: ostrý engscalc (main v25.10.1, 792 zakázek)
neměl ani jednu zálohu — přehled „zatím žádná", noční „mezi 0 posledními zálohami není žádná noční",
kopie na Disk žádná.

- **Příčina:** otisk četl celou databázi do paměti a zapsal ji jedním blobem. Čas i paměť rostly
  s databází (měření na syntetické DB 800 zakázek / 64 MB: 3,3 s CPU, s latencí Blobs 12–22 s) —
  vynucený otisk (synchronní funkce, limit 10 s) i noční (30 s) se do limitu nevešly a zápis na konci
  se nestal. „Stáhnout zálohu" i „Zkopírovat zálohu na Disk teď" vracely celou DB jednou odpovědí přes
  limit ~6 MB. Obnova nešla ani zahájit (otisk před obnovou synchronně) a konec obnovy četl zakázky
  po jedné. Selhání nikde nebylo vidět. Retence vyloučena (bez záznamu kopie nemaže), stránkování
  seznamu Blobs také (knihovna sbírá všechny stránky).
- **Otisk po částech s navazováním** (`netlify/lib/zalohovani.mjs`): části `casti/<klíč>/<n>` nejvýš
  4 MB, stav `rozpracovany/<klíč>` (plán klíčů, pozice) se ukládá po každé části, takže ani tvrdé
  ukončení funkce postup nezahodí. Manifest pod klíčem otisku až nakonec — přehled, hlídka, retence
  a kopie na Disk beze změny; `ctiOtisk` čte nový i starý jednolitý formát.
- **Noční funkce** běží 2:00–3:45 UTC každých 15 min (`*/15 2-3 * * *`), každý běh nejvýš 20 s práce,
  retence a úklid jednou za den po hotovém otisku (`nocni-dokonceno`); úklid opuštěných rozpracovaných
  otisků a osiřelých částí. **Vynucený otisk** a **otisk před obnovou** po krocích (5 s), aplikace
  pokračuje sama (`akce: 'pokracovat'`, `faze: 'otisk'`); dávky obnovy se do hotového otisku před
  obnovou odmítají (409). Limity vynuceného otisku (K3-N4) beze změny — rezervace drží do dokončení.
- **Stažení zálohy a kopie na Disk po stránkách** (`/api/zaloha?strana=1&po=…`, ≤ 4 MB), aplikace je
  skládá (`uloZalohaSloz`) do tvaru dřívější celé zálohy; bez `strana` zůstává dřívější odpověď.
- **Obnova z otisku po částech** a výřezech po 15 záznamech (`zdroj: { otisk, cast, od, kolik }`);
  starý otisk se obnovuje jako dřív. Rejstřík se po obnově přestavuje čtením po dávkách.
- **Selhání řekne proč:** záznam posledního pokusu `otisk-stav` (hotovo / rozpracováno / chyba s důvodem)
  v přehledu záloh a v Nastavení → Databáze; chyba vynuceného otisku vrací 500 s důvodem, do logu celá;
  hláška automatické zálohy po přihlášení se už nepřepíše varováním hlídky.
- Testy: nový `netlify/test_zalohy_objem.mjs` (900 zakázek, 20 MB, simulovaný limit a ukončení funkce) —
  před opravou 4 OK / 13 FAIL, po opravě 29/0; `src/test_zaloha_strany.js` (klient: skládání stránek,
  pokračování otisku) před 0/3, po 11/0; upravené sady čtou otisk přes `ctiOtisk` a každé volání noční
  funkce je v nich nová noc. Mutace serveru #522 16/16, jádra #522 3/3, přecílené #151/B9/O7/O9 8/8;
  `spust_testy.sh` 263 / 0 / 1 přeskočeno, `testovaci_kolo.sh --jen build,staticke` VŠE ZELENÉ.

## v26.10.7 — O3 #521: dorovnání po sloučení dávek 26. 10. (příručka, odkazy hlášek kontrol, SEC-Z2), větev claude/o3-dorovnani

Nad abc23d1 (integrace v26.10.6 = O1 #516, #518, #114, #519, O2 #517, S2 #520, příručka M3).

- **Hlášky kontrol před nabídkou vedou do Nastavení → Smlouvy / Šablony** (nález M3, jen text). „Nevyplněné
  kapitoly nabídky“ a „Termín dodání u atypické zakázky“ (termín „dle dohody“, ATYP bez standardní lhůty,
  ATYP se smazaným termínem, dvě různá čísla) posílaly do „Nastavení → Firma → Kapitoly nabídky / Smluvní
  standardy“ a mluvily o lhůtě „z Firmy“; obě sekce jsou od 20. 8. 2026 na záložce Smlouvy / Šablony.
  Kdy se kontrola ozve, se nemění. Test `src/test_kontroly.js` blok #521 (před opravou 10 FAIL, po 159/0).
- **SEC-Z2 — CSP a Referrer-Policy v odpovědích serverových funkcí** (živý test S2 #520, nízký, mění chování:
  ne). `[[headers]]` z `netlify.toml` se na funkce s `config.path` neuplatní, proto společné `JSON_HLAVICKY`
  / `json()` (`netlify/lib/sdilene.mjs`) nově nesou `Content-Security-Policy: default-src 'none';
  frame-ancestors 'none'` a `Referrer-Policy: no-referrer`. Všechny odpovědi jsou JSON — nic se nerozbije.
  Export pro controlling (vlastní `Response`) bere `JSON_HLAVICKY`, takže nově nese i `nosniff`. Test
  `netlify/test_sec_z2.mjs` (před opravou 17 FAIL, po 40/0) a mutace serveru #521 3/3; upravený úsek mutace
  #514 SEC-I1 (1/1).
- **Příručka po sloučení sjednocena** (`manual/obsah.json`): odstavce psané M3 dopředu ověřeny proti kódu
  integrace — kap. 8 (dialog po tisku, otevření ze souboru), 13 (Izolační dvojsklo), 21/24 (splátky OCK
  100 %), 23 (ceny v náhledu, žluté zvýraznění), 28 (Mapa polí CRM) jsou jednou a sedí; přepsáno: kap. 26
  „Kotvení přes můstky“ podle skutečného řádku specifikace (dřív „znění odhadem“), kap. 23 ceny šedé,
  kap. 14 a slovníček (nové znění hlášky, bez vysvětlující závorky). Novinky v pořadí v26.10.7 → v26.10.1,
  blok „Příručka aktualizována“ M3 je součástí novinky v26.10.7, hlavička „Platí pro aplikaci v26.10.7“.
- Mutace jádra #521 3/3 (texty hlášek); `--kontrola` jádro 570, server 936.

## v26.10.6 — O2 #517: zbylá rozhodnutí J. V. z dialogu K8/S1 + uzavření #319 (T4), větev claude/o2-rozhodnuti

Nad 6076128 (integrace po sloučení O1 #516, v26.10.1). Dialog J. V. 26. 10. 2026 („ostatní podle návrhu“):
K8-K2 + K8-K3 = A, K8-K4 = A, SEC-S3 = A, SEC-S5 = A, SEC-I7 = A; název položky dvojskla (jen text).

- **K8-K2 — tisk při kolizi verzí nebo v náhledu role ukáže dialog.** Uložení po tisku (`fronta`) skončilo
  u `ONLINE_STAV.kolize`, v náhledu role i po 409 letícího autosave tiše — teď `onlineTiskNeulozenDialog`
  (`ONLINE_TISK_NEULOZEN` + důvod: u kolize rada „Přepsat serverovou verzi“). `onlineKolizeNacti` se zeptá,
  je-li v okně zámek, který v `posledni` není (`onlineKolizeNoveZamky`) — záznam odeslání by se zahodil.
- **K8-K3 — „uloženo“ = odeslaný otisk.** Po zápisu se změnou během letu se nevolá `historieZalohaHotovo`
  a `historieOznacUlozeno(text)` dostane odeslané tělo s razítkem — varování při zavření okna a záloha
  v prohlížeči zůstanou, dokud změna (typicky zámek po tisku) neleží na serveru.
- **K8-K4 — bez přihlášení se po tisku nečeká.** `zamekSnimekCekaNaServer` bez `ONLINE_STAV.ja` vrací false
  (jako ze souboru; režim složky je vypnutý, takže taky); hláška `ZAMEK_POLE_CEKA` zmiňuje přihlášení.
- **SEC-S3 — ceny v tiskovém náhledu nabídky se zámkem nejdou přepsat.** Skript náhledu (`tiskListaSkript`)
  u dokumentů, které zamykají (`nabidkaTisk`, `nabidkaProjTisk`), dá hned při otevření buňkám `.castka`
  a buňkám tabulek s částkou v měně `contenteditable="false"` (drží i „Vrátit původní znění“); ostatní text
  zůstává upravitelný. Mez v `BEZPECNOST_MEZE.md`.
- **SEC-S5 — splátky OCK musí dát 100 %.** `kryciPlatbyOck100` (kryci.js) nad platebním kalendářem OCK;
  mlčí u měsíční fakturace, staré odeslané varianty a nečitelného procenta. Upozornění pod konečnou fakturou
  v krycím listu i v podmínkách u nabídky (`klPlatby100Html`), kontrola před nabídkou `platbyOck100`
  (varování, 44. pravidlo) a `kryciSodPlatby` vrátí chybu → SoD realizace nevznikne. Dílčí faktura č. 2 se
  už neztratí tiše.
- **SEC-I7 — zásah do jiného správce jen s heslem správce.** `uzivatele.mjs`: smazání, vypnutí, archivace
  a snížení role účtu s rolí Administrátor (ne vlastního) chtějí `hesloSpravce` (`potvrdHesloSpravce`);
  klient se v Nastavení → Uživatelé zeptá (`onlineUzHesloJinySpravce`).
- **Ceník — „Izolační dvojsklo“ (jen text).** OPLÁŠTĚNÍ: „Izolační dvojsklo – typ“, „Izolační dvojsklo“
  s poznámkou „exteriérová: boky a zadní stěna ve standardu · po stěnách: volitelně u kterékoli stěny“;
  `OPLASTENI_TYPY` „Izolační dvojsklo“ (výběr typu stěny, specifikace po stěnách — EN „Insulating double
  glazing“ z existujícího hesla). Klíče `C.skloBokyKc` / `C.skloBokyNazev` a řádek „MATERIÁL boční + zadní
  stěna (…)“ beze změny; výpočet beze změny.
- **#319 T4 uzavřen.** Tři místa z revize v22.9.9 (karta poznámek, automat ATYP + sazba hodin P11, nová
  zakázka P15) ověřuje chováním `overit_t4.mjs` (28 kontrol); regexy nad zdrojákem z `test_poznamky.js`,
  `test_standard_atyp.js` a `test_zamek_prepnuti.js` odstraněny.
- **Jen zapsáno:** SEC-S7, SEC-N9, SEC-I15, SEC-I16, SEC-I17 jako podmínky zadání #115 (hodnota dealu po SoD =
  cena díla, jinak cena nabídky); SEC-I8 (`__Host-` až při vlastní doméně) do `BEZPECNOST_MEZE.md`;
  SEC-V1/V2/S4 jako ruční kroky J. V. v `PREDAVKA.md`.
- Testy s pojistkou: `test_tisk_kolize_k8.js` (11 FAIL → 19/0), `test_snimek_po_tisku.js` 4b (3 FAIL → 40/0),
  `test_platby_ock100.js` (7 FAIL → 19/0), `test_tisk_ceny_skript.js` (5 FAIL → 9/0), `test_sec_i7_klient.js`
  (13 FAIL → 17/0), `test_dvojsklo_nazev.js` (7 FAIL → 13/0), `netlify/test_sec_i7.mjs` (18 FAIL → 32/0);
  harnessy `overit_tisk_ceny.mjs` (6 FAIL → 12/0) a `overit_t4.mjs` (sabotáž 5 FAIL → 28/0). Mutace #517:
  jádro 13/13, server 5/5; upravené hledané úseky #507 K7-K2 a K7-K4 (1/1, 1/1).

---

## v26.10.5 — M2 #519: kotvení přes můstky ve specifikaci (bod 5 z rozboru K13, #354), větev claude/519-kotveni-mustky

Nad 6076128 (integrace v26.10.1). Rozhodnutí J. V. 26. 10. 2026: „rozběhni hned“.

- **Nové — řádek KOTVENÍ KONSTRUKCE (POLOHA) zná můstky.** Kde je můstek, kotví se OCK přes něj, ne přímo
  do podesty. Při `mustkyPocet(z) > 0` se k výchozí větě připojí „… a přes můstky“ (1 můstek: „… a přes
  můstek“), poslední „ a “ výčtu se změní na čárku: „prohlubeň, podesty ve všech nástupištích, hlava šachty
  a přes můstky“ (`tsKotveniPoloha` v `src/techspec.js`). Základem je výchozí věta pole, i když ji admin
  upravil v datech; věta, která můstek už zmiňuje, nebo pomlčka zůstane. Ruční přepis řádku vyhrává (stejné
  pravidlo prefill jako u ostatních řádků). Projeví se v online specifikaci, nabídce i Wordu (`TS_KOTVENI_POLOHA`).
- Obě nové věty jsou v číselníku `TS_C.kotveniPoloha`; slovník EN/DE/FR (`src/preklad.js`) má hesla pro obě
  věty číselníku s můstky i s jedním můstkem — cizojazyčná nabídka nezůstane česky.
- **Beze změny:** cena a výpočet; zakázka bez můstku (věta i nabídka).
- Testy: `src/test_mustky.js` blok #519 (0 / 1 / 2 / 5 můstků, stará zakázka se zaškrtnutým můstkem, ruční
  přepis, výchozí věta z dat, překlady EN/DE/FR, nabídka CZ/EN/DE, cena) — před změnou 15 FAIL, po ní 125/125.
  Mutace jádra „#519“ 6/6 chycených.

## v26.10.4 — P3 #114: přehled mapy polí Pipedrive v Nastavení (CRM-15), větev claude/114-prehled-mapy-poli

Nad e9aed72 (test-draft). Párování polí podle přesného názvu a typu (v21.10.x) zůstává beze změny — přibyl
přehled pro administrátora.

- **Nastavení → Mapa polí CRM (jen administrátor):** souhrn nahoře (počty a barevné štítky: spárováno, chybí
  v CRM, jiný typ, dvakrát, nezařazená v CRM), tabulka polí kalkulace × pole CRM (dohodnutý název, typ, směr
  čte se / zapisuje se / jen zná, zdroj OCK / PROJ, stav, název a typ pole v CRM; spárované pole, které v CRM
  nejde zapisovat, nese štítek „jen ke čtení“), seznam nezařazených vlastních polí CRM, filtr „jen pole
  s problémem“ a tlačítko **Obnovit z CRM** (`?obnovit=1`, obejde denní cache; mapa v cache nese verzi).
  Ruční přiřazení se nedělá — přejmenované pole se ukáže jako „chybí v CRM“ (např. „Platební kalendář SoD
  PROJ“ z #512, dokud ho integrátor nezaloží). `src/ui/pd_mapa_ui.js`.
- **Řádky přehledu skládá server** (`pdPrehledMapy` v `netlify/lib/pd_mapa.mjs`) při každé odpovědi z mapy
  v cache a z definic v kódu; pole jiného typu nebo zdvojené se mezi nezařazenými nehlásí podruhé, hashe
  polí přehled nenese.
- **`/api/pd/pole` jen pro administrátora** (obchodník i vedoucí 403 i s právem `crm.pipedrive`; žádná
  obrazovka jim ho nevolala, ostatní funkce berou mapu přes `pdPoleMapa()`). Nenastavený token = hláška
  „Napojení na Pipedrive zatím není nastavené…“; chyba Pipedrive = hláška bez pádu, poslední mapa zůstane
  vidět. Odmítnutý token Pipedrive (401) odchází jako **502** — klient by 401 vzal za vypršelé přihlášení
  a správce odhlásil.
- **Testy:** `netlify/test_pd_mapa_prehled.mjs` 46/0 (všechny stavy, organizace, souhrn, práva, nenastavený
  token, chyba API, cache a obnovení; proti e9aed72 padá), `netlify/test_pd_pristup.mjs` (oddíl 0: mapa
  polí jen administrátor; proti e9aed72 4 selhání), `netlify/test_prava.mjs` (JEN_ADMIN), prohlížečový
  `overit_pd_mapa.mjs` 26/0 (proti e9aed72 padá); `./spust_testy.sh` 253/0/1. Mutace „#114 přehled“ **9/9** chycené (`--kontrola` 928 úseků).
- Příručka: kapitola 28 (oddíl Mapa polí CRM) a „Co je nového ve verzi v26.10.4“; roadmapa #114 hotovo.

---

## v26.10.3 — #518: zvýraznění nepřeložených a ručně zapsaných textů v náhledu cizojazyčné nabídky, větev claude/518-zvyrazneni-prekladu

Nad e9aed72 (integrace, test v25.10.1 + dokumentace). Podnět obchodníka 24. 10. 2026, zadání J. V. 26. 10.:
v PRICE QUOTATION EN zůstal ručně zapsaný název akce česky a nikdo si toho před tiskem nevšiml.

- **Nové:** náhled cenové nabídky v EN/DE/FR (OCK tisková stránka `nabidkaOckDokument`, podklady OCK `nabidkaNahled`,
  nabídka PROJ `nabidkaProjNahled`) žlutě podbarví každý text, který nepochází z překladu — ručně zapsané údaje
  hlavičky (zákazník, kontakt, název akce, adresa, vlastní popis záměru), texty bez hesla ve slovníku a odstavce
  ručně upravené tlačítkem „Upravit text před tiskem“. Značka nese `title` s vysvětlením (ruční údaj / bez
  překladu / ručně upraveno).
- **Kde se rozhoduje:** `trStav` v `src/preklad.js` — jediné místo, kde překlad padá na češtinu. Náhled si zapne
  sledování (`prekladSledujZacni` / `prekladSledujKonec`) až po všech otázkách a sebrané originály předá
  značkovacímu skriptu (`neprelozenoSkript` v `src/ui/common.js`). Texty bez písmene („12 %“) se nehlásí,
  ruční údaje hlavičky jen celým textem (adresa „Praha“ neobarví patičku firmy).
- **Legenda** nad náhledem s počtem míst („5 textů bez překladu — zkontrolujte“), tlačítko Přejít na první / Další;
  počet se přepočítá po ruční úpravě, přepnutí DPH i po „Vrátit původní znění“.
- **Tisk a export beze změny:** `@media print` značku i legendu ruší, značka je jen `<span>` v okně náhledu (žádný
  znak navíc). Data nabídky (placeholders), Word/DOCX a snímek zámku se nemění (Z1/SEC-S3 nedotčeno). Česká
  nabídka nedostane CSS, legendu ani skript.
- **Testy:** `src/test_neprelozene.js` (22 OK; před změnou 0 OK / 2 FAIL), harness `overit_neprelozene.mjs`
  (22 / 0; na sestavení před změnou 10 / 12) — EN OCK s ručním názvem akce zvýrazněn, print médium bez
  zvýraznění, ručně upravený odstavec, EN PROJ a podklady, CZ OCK i PROJ bez značek, data nabídky a DOCX beze
  změny. Mutace `#518` 7/7 chycených (`preklad.js` přidán mezi jádra mutací, žádná nová sada).

## Příručka aktualizována (M3, bez nové verze aplikace) — větev claude/manual-26-10

Nad 6076128 (integrace = v26.10.1). Kód aplikace beze změny — jen `manual/obsah.json` a zápis; verze zůstává
26.10.1 (kontrola verze ✓), číslo verze srovná koordinace při slučování. Pokyn J. V. 26. 10. 2026
(„rozběhni tvorbu aktuální příručky“).

- **Kap. 5:** co kalkulace z Pipedrive čte (stav dealu) a že zápis zatím nedělá; co se chystá — hodnota dealu
  z ceny řídící varianty („stará → nová“), Platební kalendář SoD PROJ, Platby 1–8 se nezapisují (v23.10.4).
- **Kap. 8:** odeslaná nabídka otevřená ze souboru / ze zálohy se chová jako z databáze, hláška při vrácení
  krycího listu na stav z tisku (v26.10.1).
- **Kap. 23:** ruční úprava textu v tiskovém náhledu (✏️ Upravit text před tiskem); nový oddíl Nabídka
  v angličtině, němčině a francouzštině (Jazyk tisku, eura nahoru, bez kurzu nevznikne, ručně psané texty);
  FR kapitoly mají výchozí znění (od v19.10.7, text o „česky s upozorněním“ zastaral).
- **Kap. 24:** plán plateb PROJ upravitelný po odeslání nabídky až do tisku SoD (v26.10.1); odkazy na
  Nastavení → Smlouvy / Šablony (výchozí předvolba, skladné, šablony).
- **Kap. 28:** nový oddíl Co je v Nastavení (Firma, Smlouvy / Šablony s přepínačem OCK | PROJ, ceníky,
  ostatní záložky).
- **Opravené odkazy:** kapitoly nabídky III.–VI. a smluvní standardy jsou v Nastavení → Smlouvy / Šablony
  (kap. 14, 23, 31), příznak „cena dle nabídky“ v Ceníku nákladů OCK (kap. 17), kap. 32 bez zastaralého
  „platí k v25.9.3“. Novinky: „Příručka aktualizována (26. 10. 2026)“, hlavička příručky v26.10.1.
- **Připraveno pro souběžné dávky — ověřit po sloučení:** #517 (kap. 8 dialog „Odeslaná nabídka není
  uložená“ a bez přihlášení se nečeká; kap. 13 Izolační dvojsklo; kap. 21 a 24 splátky OCK = 100 %; kap. 23
  needitovatelné ceny v náhledu se zámkem), #518 (kap. 23 žluté zvýraznění v náhledu cizojazyčné nabídky),
  #519 (kap. 26 kotvení přes můstky — znění odhadem, položka v roadmapě této větve není), #114 (kap. 28
  Mapa polí CRM — text totožný s větví claude/114-prehled-mapy-poli); slovníček (kap. 31) o čtyři hlášky.
- **Kontroly:** `testovaci_kolo.sh --jen build,staticke` zelené (statické 4/4); `kontrola_udaju.py` čisté;
  `src/test_termin_kapitola.js` 44/0, `src/test_zamek_strany.js` 51/0, `src/test_oplastit_prohluben.js` 6/0;
  snímky `manual/snimky_auto.mjs` 22/22 (v26.10.1, prostředí test) a `manual/sestav.sh` do scratchpadu
  sezení (mimo repo, na Disk nic); `overit_manual.mjs` nad hotovou příručkou 48/0, `manual/overit.js`
  v Playwrightu bez chyby.
- **Nález pro aplikaci (neopraveno, kód se neměnil):** hlášky kontroly před nabídkou (`src/kontroly.js`
  ř. 802, 875, 885, 899) odkazují na „Nastavení → Firma → Kapitoly nabídky / Smluvní standardy“, obě sekce
  jsou ale na záložce Nastavení → Smlouvy / Šablony.

---

## v26.10.1 — O1 #516: zámek CN uložený na serveru a plán plateb PROJ po CN (rozhodnutí J. V. 26. 10. 2026), větev claude/o1-zamek-plan

Nad 9bc4965 (integrace: test v25.10.1 + dokumentace). Dialog J. V. 26. 10. 2026: K8-K1 = A (opravit hned,
před posunem `main`), SEC-S6 + SEC-N8 = A (opravit obojí), K8-K5 = B (text ponechat — beze změny).

- **K8-K1 — zámek CN, který už je na serveru, se nebere jako „čekající na uložení“.** Rozhodnutí o čekání
  (`zamekServerZamcene` v `ui/zamek_ui.js`) bere poslední verzi ze serveru (`ONLINE_STAV.posledni`) jen tehdy,
  když patří TÉŽE zakázce (`uloJmenoSouboru`). Zakázka, která v rejstříku serveru vůbec není → zámek čeká
  (server ho ověří); jinak „nevíme“ → nečeká (nový zámek s rozešlými daty server sám odmítne 409). Do v25.10.1
  se po otevření zakázky ze souboru (nebo obnově zálohy) krycí list zmrazil a `zamekSnimkyVrat` ho před odesláním
  tiše vrátil na stav z tisku CN — po „Přepsat serverovou verzi“ úpravy po CN zmizely. Srovnání podle snímku se
  nově ohlásí (`onlineZprava`), při čekání je zmrazené i pole jen pro správce (`cisloCN`, `zamek.js`).
- **K8-K6 — SoD před uložením zámku nepřepočítá snímek CN.** Do snímku se opíšou jen pole, která SoD doplnila
  (`KRYCI_SOD_OPIS`, `KRYCI_PROJ_SOD_OPIS` — číslo SoD, datum podpisu; `zamekSnimekDoplnSod`).
- **K8-K7 — id dealu Pipedrive se pamatuje normalizovaně** (`pdStavObnovUI`, `onlineUloz`) — u dealu s mezerou
  se stav při otevření nedotazuje znovu.
- **SEC-S6 — plán plateb PROJ zamčené varianty po změně předvolby / zálohy.** Katalog = milníky snímku doplněné
  o chybějící z firemního plánu (bez něj `PLAN_PROJ_VYCHOZI`), pořadí podle firemního katalogu, texty snímku mají
  přednost; splátky ze snímku jen při stejné předvolbě **i** záloze (`planPlatebVarianty`). Dřív: „milník chybí“
  a zablokovaná SoD po Záloha/100 % → Standard, změna zálohy 70 → 30 % jen v popisu.
- **SEC-N8 — karta plánu plateb PROJ je po tisku CN editovatelná** podle Z1 (`planKlpEditovatelny`
  v `ui/plan_plateb_ui.js`, `zamekKryciVolnePole('kryciProj', 'planPredvolba')`), po SoD dál zamčená.
- Testy s pojistkou: `test_snimek_po_tisku.js` případy 6–8 (před opravou 9 FAIL, po 35/0),
  `test_pd_stav_autosave.js` K8-K7 (1 FAIL → 6/0), `test_zmrazeni_kl.js` blok 5c (9 FAIL → 126/0); harness
  `overit_plan_plateb.mjs` hlídá, že výběr předvolby po CN není `disabled`. Mutace jádra #516 13/13
  (`ui/plan_plateb_ui.js` nově mezi hlídanými soubory), upravené #507 K7-K2 6/6 a #508 K7-K6 2/2.
- Potvrzeno J. V. 26. 10.: u staré nabídky PROJ (před plánem plateb) se do Pipedrive nepošle ani Platební
  kalendář (#512 beze změny).

## v25.10.1 — M1: Příručka aktualizována (kapitoly 5, 6, 8, 24, 28), větev claude/manual-25-10

Nad 7e2bfbb (test, v23.10.5). Kód aplikace beze změny — jen `manual/obsah.json`, verze a zápis. Náhrada nočního
běhu 25. 10. (jeho commit se nepushnul). Do kapitol se propsaly změny v22.10.2–v23.10.5, které byly jen v „Co je nového“:

- **Kap. 5:** Stav Pipedrive se načte jednou po otevření i u zakázky ze souboru, ze zálohy v prohlížeči a po
  přihlášení; deal v koši = „Smazané“, deal odstraněný úplně a nedostupný Pipedrive = poslední známý stav (v23.10.3).
- **Kap. 6:** souběžné uložení ve dvou oknech / ve stejném okamžiku → hláška o kolizi (v23.10.5), výpadek sítě česky.
- **Kap. 8:** tisk nabídky počká na běžící uložení; platební podmínky a DPH zmrazené do uložení vytištěné nabídky
  („čeká na uložení“, okno při nezdaru); ARES v hlavičce po tisku SoD neaktivní (v23.10.1).
- **Kap. 24:** kdo a do kdy mění Objednané příplatky (obchodník zakázky, vedoucí, administrátor; po podpisu SoD
  — datum podpisu ≤ dnes, i zapsané tiskem SoD — jen administrátor; datum prodeje ne v budoucnosti); šablona SoD
  realizace v4 CZ/EN/DE/FR s rozpisem objednaných příplatků, jazykové verze k platné češtině (v21.10.5, v22.10.4).
- **Kap. 28:** nový oddíl Controlling a export pro controlling (jen administrátor): export z Přehledu, hromadný
  export podle data prodeje / odeslání, OCK/PROJ, ČR/ZAHR, Stav dealu (výchozí Vyhrané), Celá databáze, protokol.
- Hlavička příručky (v25.10.1, nahrazuje v23.10.4) a „Co je nového ve verzi v25.10.1“.

---

## v23.10.5 — O-K8 #514: opravy nálezů auditů K8 a S1 bez změny chování, vzhledu a výpočtu, větev claude/ok8-opravy

Nad 4496f52 (integrace: v23.10.4 + `podklady/K8_AUDIT_24_10.md`, `podklady/SEC_AUDIT_24_10.md`,
`podklady/S1_pokusy/`). Pokyn J. V. k dialogu S1 (SEC-7): „Pokud opravy nebudou zasahovat do fungování
programu, vizuálu nebo výpočtové logiky, můžeš opravit vše.“ Mimo souběh a vadný vstup se aplikace chová stejně.

- **SEC-S1 — souběžné uložení zakázky nesmaže zámek odeslané nabídky.** POST `/api/zakazky` čte, kontroluje
  a zapisuje zakázku ve výhradním úseku nad `z/<soubor>` a těsně před zápisem ji přečte znovu — jiné razítko
  (zápis jiné instance) = 409 kolize, nic se nepřepíše. DELETE a převod / smazání účtu v témže úseku.
- **SEC-S2 — změna vlastního hesla v souběhu nevrátí zásah správce** (snížení role, vypnutí, smazání, reset
  hesla): `mojeheslo` zapisuje jen pole hesla na čerstvě přečtený účet, změněný účet → 409. Uložení profilu
  přepisuje jen pole profilu (B156 upraven v `BEZPECNOST_MEZE.md`).
- **500 → 400 u vadného vstupu:** objekt v textových polích účtů, šablon a programu (SEC-N1), v čísle nabídky
  a názvu či id varianty (K8-S1); hláška bez textu výjimky u neplatné zakázky (K8-S8) a v `/api/vypocet`
  (SEC-I5).
- **SEC-N2:** dva souběžné začátky obnovy ze zálohy — projde jen jeden (výhradní úsek + kontrola jediného tokenu).
- **SEC-I1:** odpovědi API nesou `Cache-Control: no-store` a `X-Content-Type-Options: nosniff` samy
  (`json()`, `/api/zdravi`, `/api/vypocet`, noční záloha). **SEC-I3:** klíč `__proto__` (a `constructor`
  / `prototype` s objektem) se do uložené zakázky nedostane. **SEC-I4:** klíč z adresy (`soubor`, `klic`)
  s lomítkem nebo řídicím znakem → 400. **SEC-I6:** `server/server.js` — hlavičky jako `netlify.toml`, tělo
  po bajtech (UTF-8 na hranici bloku), nad stropem 413.
- **SEC-N3:** `escJs()` escapuje konec řádku a U+2028/2029 — tlačítko s takovým textem v `onclick` už mlčky
  nepadá (karta zákazníka s koncem řádku v názvu).
- **K8-S2:** regulár mazání závorek v převodu do Pipedrive (`pd_prevod.mjs`) lineární (200 000× „(“ za
  milisekundy místo 18 s). Převod dnes nemá volajícího (#115).
- **Nástroje a testy:** `overit_verzi.mjs` nedědí `KNG_NEZVYSOVAT_VERZI` (K8-W11); mutační běhy — neznámá
  volba i `--help` a prázdný výběr = chyba s kódem 2 (K8-W3, K8-W2), souhrn „NE celý běh“ i u filtru (K8-W8),
  `--od` jen nad kopií bez zbytku mutace (K8-W9); test harnessů s podklady chytí `negPreskocena = null`
  (K8-W1); `test_typy_k7.mjs` zkouší všechna pole hlavičky (K8-W5); kontrola tajemství a osobních údajů
  pozná další tvary tokenu Pipedrive, `github_pat_`, `sk-ant-`, `claude.ai/share/`, telefony s pomlčkami
  a +421, čte `.patch`, `.diff`, `.csv`, `.env*`, `.xlsx`, `.docx`; celou doménou povolené jen
  example.com, priklad.cz, zkusebni.cz (K8-W4, SEC-N4); `.gitignore` zná `.env*`, kořenové exporty
  a `negativni_kontrola.json` (SEC-N5).
- **CI:** mutace serveru v **10 částech s limitem 90 min** (Testy #195: 5 z 6 částí zrušil limit 75 min);
  checkout bez uložených přihlašovacích údajů (SEC-N7). `CLAUDE.md`: oddíl Testy sjednocen, zdvojený odstavec
  o tazích sloučen (K8-W10).
- **Meze zapsané do `BEZPECNOST_MEZE.md`:** zbytek SEC-S1 mezi instancemi, SEC-I9 (CSP s `'unsafe-inline'` —
  obranou je escapování), K8-S4 (rozpočet tokenů stavu dealu), K8-S5, K8-S6 (`_rejstrik` mimo výhradní úsek),
  SEC-N7 (zámek Playwrightu).
- **Testy:** nová sada `netlify/test_ok8.mjs` (69; před opravou 49 selhalo), `src/test_escape.js` +5,
  `src/test_kontrola_udaju.js` +7, `netlify/test_mutace_cast.mjs` +16, `netlify/test_typy_k7.mjs` +24,
  `netlify/test_pd_prevod.mjs` +4. Mutace „#514“: server 22/22, jádro 1/1 chycených.
- **Neopraveno (mění chování → J. V.):** K8-K1 … K8-K5, SEC-S3, SEC-S5, SEC-S6, SEC-N8, SEC-I7, SEC-I8,
  SEC-S7, SEC-N9, SEC-I15 … I17; repo SEC-V1, SEC-V2, SEC-S4. K8-S5 zapsán jako mez (oprava by měnila
  hledání podle adresy); K8-K6, K8-K7 souvisí s K8-K1; K8-W6, K8-S7 informativní, neopravovány.

---

## v23.10.4 — B1 #512: platby v zápisu do Pipedrive (Platby 1–8, Platební kalendář SoD PROJ, hodnota dealu), větev claude/b1-platby-115

Nad 8c7ba3d (P2, v23.10.3). Zadání: `podklady/PROMPT_koordinace_kontrola_vetve_platby_23_10.md` úkol B
(z větve `claude/eager-carson-1xznt2`, převzato ručně jako obsah), rozhodnutí J. V. 23. 10. 2026. Do živého
Pipedrive se nic nezapisovalo ani nečetlo. Zápis zůstává čistou logikou (`netlify/lib/pd_prevod.mjs`) —
serverový zápis a potvrzovací tabulka v UI jsou dál #115.

- **Platby 1–8 se nezapisují** (`netlify/lib/pd_mapa.mjs`): směr `nic` — ani u nabídky PROJ z doby před plánem
  plateb. Pole zůstávají v mapě, takže je přehled nehlásí jako nezařazená. „První splátka (%)“ jen z OCK (PROJ
  zálohu neposílá ani u starší nabídky). Mechanismus polí `stary` / `planStary` v převodu zrušen (neměl už
  žádné pole).
- **Nové pole „Platební kalendář SoD PROJ“** (Velký text `text`, zápis, zdroj PROJ `@kalendar`): text dodá
  `planPdKalendar(nabidkaProjPlatby(…))` v `src/plan_plateb.js` = `planSodKalendar(dopočet, formát měny)`,
  tentýž text jako `{{SODP_PLATEBNI_KALENDAR}}` české smlouvy řídící varianty. Nabídka z doby před plánem a plán,
  jehož součet nesedí s cenou díla, kalendář nemají (nic se nepošle). Krátký text (255 znaků) se nespáruje.
  Dokud pole integrátor nezaloží, přehled mapy ho hlásí jako chybějící a nic se nezapisuje.
- **Hodnota dealu** (`pdHodnotaDealu`, `pdZapisDealu` → `deal: { value, currency }` vedle `custom_fields`):
  cena řídící varianty bez DPH v měně zakázky, u kombinované zakázky součet OCK a PROJ, zaokrouhlená na haléře.
  Cena je vždy z kalkulace — chybí-li u kterékoli strany (nebo je nulová), nebo mají strany různou měnu, nepošle
  se nic a zápis vrátí důvod. V `potvrzeni` řádek „stará → nová“ (např. `487 500 CZK → 550 000 CZK`).
- **Testy:** `netlify/test_pd_prevod.mjs` 102 → 130, `netlify/test_pipedrive.mjs` 91 → 96,
  `src/test_plan_plateb_sod.js` +4 (kalendář pro Pipedrive = seznam plateb smlouvy o dílo u výchozího plánu,
  Standardu a Zálohy). Pojistka: proti knihovnám z 8c7ba3d nové testy selžou (test_pd_prevod neimportuje,
  test_pipedrive 4 FAIL). Mutace „#512 platby-115“ v `netlify/mutace.mjs` 18/18 chycených (sady test_pipedrive
  a test_pd_prevod); zastaralá mutace „#114: platby PROJ se posílají i s plánem plateb“ odstraněna (cíl zrušen),
  mutace #114 dál 21/21.
- **Nedělá se (čeká na integrátora):** „Hlavní projektant“ jako Text a čtyři volby „Způsob fakturace“ pro PROJ.
- Roadmapa: #512 hotovo, #115 odkazuje na #512, **#486 uzavřena** (J. V. 23. 10.: GitHub Rules pro main, test,
  test-draft a claude/integrace-* jsou nastavené dávno).


**K8 #513 (23. 10. 2026, větev `claude/k8-kolo`, kód beze změny):** celé testovací kolo nad `ca4f2d1` po částech
(sady 315/0/6 — jediné selhání `overit_verzi.mjs` způsobila exportovaná `KNG_NEZVYSOVAT_VERZI`, K8-W11; mutace
jádra 527/527, serveru 897/897, úplnost ověřena po pořadí a názvech; statické 4/4) a bezpečnostní audit diffu
v22.10.6 → v23.10.4 ve třech čočkách → `podklady/K8_AUDIT_24_10.md`. Verdikt: vyhovuje s výhradou, posun `main`
doporučen — 0 kritických, 0 vysokých, 1 střední (K8-K1: po otevření zakázky ze souboru se uložený zámek CN
považuje za neuložený a krycí list se před odesláním vrátí na stav z tisku), 12 nízkých (vč. K8-W7: matrix serveru v Actions #195 se do 75 min nevejde), 14 informativních; opravy
K7 drží. Nálezy, které nemění chování, předány do O-K8 (#514), ostatní k rozhodnutí J. V.

## v23.10.3 — P2: převzetí #114 Pipedrive z větve claude/eager-carson-1xznt2 a tři opravy Stavu Pipedrive do P1, větev claude/p2-pd114-prevzeti

Nad f3b5d42 (test = integrace v23.10.2). Zadání: `podklady/PROMPT_koordinace_kontrola_vetve_platby_23_10.md`,
úkol A. Větev `claude/eager-carson-1xznt2` má jinou, starou historii repozitáře — **nesloučena**, převzat jen
obsah: #114 = `git diff aea832a 4957b61` (původní commity 091a775…6ba5ece) přes `git apply -3`, zadání
22.–23. 10. do `podklady/`. Její „Stav Pipedrive“ (4b63ad7, 2da16e1, 252c49f; v22.10.2, #504 větve) se
**nepřebírá** — platí P1 (#501), rozhodnutí J. V. 23. 10.; tím je revert splněn bez přepisu historie.

- **Smazaný deal v koši (server, `netlify/lib/pd_stav.mjs`):** detail v2 vrátí u dealu v koši 404 — nově se
  zeptá seznamu smazaných `GET /api/v2/deals?ids=<id>&status=deleted` a deal z koše ukáže „Smazané“ (dřív zůstal
  poslední známý stav, třeba „Vyhrané“). Deal odstraněný úplně (ani v koši) si nechá poslední známý stav a server
  si zapíše čas dotazu (`pd_stav/overeno:<id>`) — další otevření do 10 minut nestojí 11 tokenů znovu. Záznam
  stavu zůstává v tvaru `{ status, nacteno }`.
- **Stav po otevření ze souboru, po obnově zálohy a po přihlášení (prohlížeč, `src/ui/online_ui.js`):**
  `pdStavObnovZak()` se zeptá serveru na stav dealu otevřené zakázky (`/api/pd/stav?soubor=<jméno podle čísla>&deal=<id>`)
  po otevření ze souboru (`nactiZakazku`), po obnově zálohy z prohlížeče (`historieObnovZalohu`) a po přihlášení
  (za návratem k poslední zakázce). Jednou pro zakázku a deal — překreslení ani autosave se neptají (K7-K6);
  souběžné žádosti sdílí jeden dotaz (jako K7-S6 na serveru); odpověď k jiné zakázce se zahodí; načtený stav není
  neuložená změna. Server nově přijme volitelné `deal` a když nesedí s dealem uložené zakázky, vrátí `pdStav: null`
  a do Pipedrive nejde (zakázka ze souboru mohla mít jiný deal než ta v databázi).
- **Sazba DPH na konci sloupce hlavičky** (`na-konec`, `src/ui/common.js`): řádek „Stav Pipedrive“ prodlužuje pravý
  sloupec; u zahraniční zakázky s kurzem datum vytvoření sjelo o 38 px pod úroveň sazby DPH.
- **Mutační běh po částech** (bod 6 zadání, `podklady/PROMPT_mutacni_beh_23_10.md`): `nastroje/mutace_cast.mjs`
  — `--cast K/N` (každá N-tá mutace od K-té) a `--od N` v `netlify/mutace.mjs` i `mutace_jadro.mjs`, také přes
  `KNG_MUTACE_CAST` / `KNG_MUTACE_OD` (`nastroje/testovaci_kolo.sh`); řádek výsledku `[pořadí/celkem]`, souhrn
  „Pokryto: část K/N … — NE celý běh“, kolo s částí končí „ZELENÁ ČÁST“, nikdy „VŠE ZELENÉ“; neplatný zápis
  skončí chybou (kód 2) a nic nespustí. Actions: `mutace-server` matrix 6 částí, `mutace-jadro` 3 části,
  `fail-fast: false`, limit 75 min (odhad — změřit po prvním běhu). `CLAUDE.md` (Testy): mutace po částech
  v cloudovém sezení a `git status` po restartu kontejneru.
- **Testy:** `netlify/test_pd_stav.mjs` 43 → 51 kontrol (pojistky: koš, odstraněný deal a opakovaný dotaz před
  převodem 3 FAIL; cizí deal v seznamu smazaných s mutací 2 FAIL; `deal` z prohlížeče před úpravou 2 FAIL); nový
  `netlify/test_mutace_cast.mjs` 38/0 (před úpravou modul neexistoval); nový harness `overit_pd_stav.mjs`
  (převzatý z větve, přepsaný na API P1; v sezení nespuštěn — kolo pouští koordinace). Mutace „P2“ v
  `netlify/mutace.mjs` 7/7, cíleně „#114“ 22/22 a upravená „P1: chyba API“ 1/1. #114: `test_pipedrive.mjs` 91/0, `test_pd_prevod.mjs` 102/0, `test_pd_pristup.mjs`
  54/0, `test_prava.mjs` 932/0. `spust_testy.sh` 250/0/1.
- **Roadmapa:** #509–#511 (ve větvi #501–#503), #16, #113–#115, #117 podle větve, #501 doplněno o převzetí.

### #114 (převzato z větve, původně v22.10.2): párování polí Pipedrive podle přesného názvu, převod hodnot krycího listu (větev claude/eager-carson-1xznt2)

Nad `test` v21.10.2 (merge a5f0308); 22. 10. 2026 sloučeno s `test` v22.10.1 a vydáno spolu s dávkou „Stav Pipedrive“
jako v22.10.2 (sloučení do `test` může verzi přečíslovat). Položky roadmapy #473–#475 z téhle větve mají od sloučení
čísla #509–#511 (v `test` se mezitím obsadila). Podklad: `podklady/NAVRH_PIPEDRIVE_ZAPIS_2026-09-22.md`
§11 (test polí založených integrátorem 21. 10. 2026, jen čtením).

- **Oprava — párování polí dealu se s novými poli rozbilo.** Párovalo se podle vzorů a vyhrával nejkratší název:
  na skutečném účtu by se doba záruky spárovala se „Zádržné – po dobu záruky" (výběr), pokuta za den s „Limit
  smluvních pokut (%)", objednatel s „Podepisující firma (pokud jiná)" a první/druhá splátka s ničím. Teď
  `netlify/lib/pd_mapa.mjs` páruje **přesně podle názvu z tabulky s integrátorem a podle typu** (velikost písmen,
  mezery a druh pomlčky nerozhodují, diakritika ano); jiný typ (`typNesedi`) a dvojí název (`nejednoznacne`) se
  nespárují a ohlásí. 66 polí dealu s údajem, odkud se hodnota bere v krycím listu OCK / PROJ, a s jediným
  vlastníkem (čte se, nebo zapisuje se). Přejímka nad skutečnými definicemi: 66/66, žádné špatně.
- **Oprava — IČ organizace.** Pole se jmenuje „IČ" (vzor ho nechytil, `\b` bez `/u` nebere „Č") a je číselné:
  `pdIco` doplní nuly na osm číslic (00064581 místo 64581).
- **Mapa polí v cache nese verzi** (`PD_POLE_VERZE`) — mapa z doby vzorů se po nasazení nepoužije ani do konce své
  denní platnosti. `/api/pd/pole` vrací i `typNesedi` a `nejednoznacne`.
- **Každé pole má jediného vlastníka, nic se nesynchronizuje oběma směry** (pravidlo J. V. 21. 10. 2026: „do
  pipedrive by se mělo přenášet to, co je v kalkulačním nástroji"). Zadání z Pipedrive (zákazník, adresa
  realizace, typ zakázky) se čte do kalkulace; co vznikne v kalkulaci (krycí list řídící varianty), se zapisuje
  a zpátky se nečte. V mapě zmizel směr „oba" (35 polí krycího listu → `zapis`). Otázky #511 (dřív #475) tím odpadly.
- **Kdo co vyplňuje — podle 85 vyhraných dealů** (`podklady/NAVRH…` §12, návrh k potvrzení): hlavičku a kontakty
  obchodníci vyplňují v Pipedrive (název dealu, organizace, osoba s telefonem a e-mailem, Typ zakázky, Adresa
  realizace, Předpokládané datum ukončení realizace — vše 84–85/85), podmínky krycího listu jsou v CRM 84× jen
  výchozí 14/50/40. „Předpokládané datum ukončení realizace" se proto čte (předvyplní Konečné předání díla)
  a kalkulace ho nepřepisuje.
- **Zákazník = organizace a osoba dealu, ne „Zdroj poptávky".** Zdroj je ten, kdo poptávku přinesl: ze 138
  vyplněných 119× výtahová společnost, 19× jiná role (poptávkový server, stavební, správcovská, investor,
  konzultant, projektant). Dosavadní přednost zdroje by u 49 dealů projekce dala na nabídku výtahovku místo
  investora (`podklady/NAVRH…` §11.11).
- **Detail dealu** (`/api/pd/deal`): vrací zadání (číslo a název akce, adresu, zákazníka, IČO, kontakt, typ
  zakázky, předpokládané ukončení realizace), podmínky krycího listu už ne; varování o chybějících polích jen pro pole, která detail čte
  (`PD_CTENI`), nově i o poli jiného typu a o dvojím názvu.
- **Nové — převod hodnot pro zápis** (`netlify/lib/pd_prevod.mjs`, zápis #115 ho jen zavolá): krycí list → číslo,
  datum ISO, ID volby, vícevýběr, `{ value, currency }`, uživatel; celá zakázka jedním PATCH (5 tokenů). Prázdné se
  neposílá (zápis v CRM nic nemaže), nejednoznačné se neposílá s důvodem („NEUPLATNĚN limit 10 %" ≠ 10, rozsah
  „10–12 týdnů" se nehádá), volba podle textu, ne pořadí. U kombinované zakázky rozhoduje OCK. Datum podpisu OCK jen
  ručně zadané (předvyplněné je datum tisku); Platby 1–8 a záloha PROJ jen u nabídky z doby před plánem plateb.
- **Testy:** `netlify/test_pipedrive.mjs` — testovací data se skutečnými názvy polí ve tvaru API v2 a třemi pastmi
  (pojistka první části: na kódu před opravou 26 z 94 selže — záruka „Ne" ze zádržného, pokuta 10 z limitu,
  zákazník z podepisující firmy, IČ nenalezeno, stará cache použita; pojistka druhé části: na 0db8476 selže 6 z 90
  — zákazník ze zdroje poptávky, obousměrná pole, podmínky čtené z CRM; 91 kontrol po úpravě). Nový
  `netlify/test_pd_prevod.mjs`
  (102 kontrol; před změnou modul neexistoval) včetně křížové kontroly s `src/kryci.js` a `src/kryci_proj.js`:
  každé zdrojové pole existuje a výchozí znění aplikace se převede. Mutace „#114" v `netlify/mutace.mjs`
  chycené 21/21 v plném běhu a 2/2 cílené po poslední úpravě, obě sady v `SADY`.
- **Ke slučování:** CHANGELOG (tento oddíl), `netlify/mutace.mjs` (blok #114 před S5 + dvě sady na konci `SADY`),
  roadmapa, `PREDAVKA.md` (oddíl nahoře), `podklady/NAVRH_PIPEDRIVE_ZAPIS_2026-09-22.md` §10–§11.

## v23.10.2 — E2: hromadný export celé databáze, čitelné filtry; K7-S2 a K7-W1 (#508), větev claude/e2-export-cela-db

Nad 3c04445 (test v23.10.1 f0d42ed + dokumentace). Zadání J. V. 23. 10. 2026 (snímky Nastavení → Controlling →
Export předkalkulace → Hromadně za období) a rozhodnutí J. V. k auditu K7 (K7-S2 „Zavřít“, K7-W1 dokončit).

- **Filtry hromadného exportu čitelné:** selecty šířkou podle obsahu (dřív globálních 130 px — „Stav Pipedrive:“
  bez vybrané hodnoty, „podle data pro“), okno Nastavení 1180 → 1280 px, řádek filtrů se na užším okně zalomí
  bez vodorovného posuvníku. Stav dealu má popisek **„Stav dealu“** mimo select a volby Vyhrané / Otevřené /
  Ztracené / Smazané / Bez stavu / Všechny stavy; hlášky a protokol bez slova „Pipedrive“ (nápověda, list Popis
  a `_PD-WON` v názvu souboru zůstávají).
- **Celá databáze:** mez délky období 400 dní zrušena (objem drží dávky z #504: 1000 × 150 zakázek); nová volba
  **Celá databáze** (zaškrtávátko, pole od–do zakáže) → dotaz `vse=1` bez od/do. `ctrlHromadnyFiltr` ji ověří
  (s obdobím nebo jinou hodnotou → 400), jde do protokolu (`vse`), listu Popis („celá databáze — bez omezení
  obdobím“), názvu souboru (`PREDKALKULACE_CELA-DB_<dnes>…`) a hlášek. Navazující dávka hlídá i `vse`.
  Simulace celé databáze 5000 zakázek (`netlify/test_controlling_objem.mjs`): 34 dávek, nejdelší ~0,4 s.
  Hromadný export dál jen pro administrátora.
- **K7-S2 (hlavička po CN):** odeslaná varianta, která byla zamčená jako řídící, nese stopu `zamek.hlavicka`;
  název akce a adresa zůstanou zmrazené, dokud existuje — přepnutí řídící na nezamčený klon je neuvolní (server
  `zamekZakZmeny` + `zamekZakHlavickaOznac`, stopu drží `uloZamekRazitkaDrz`; prohlížeč `zamekZakStav`,
  `nastavRidici`). Odeslaná varianta, která řídící nikdy nebyla, hlavičku nezmrazí (Z1-2). Mez K7-S7
  v `BEZPECNOST_MEZE.md`.
- **K7-W1:** `nastroje/kontrola_udaju.py` pozná sdílecí odkaz `claude.ai/code/cshk_<id>`.
- **Doplnění koordinace — rozhodnutí J. V. 23. 10. ke zbylým nálezům K7/K5** (audit, oddíl „Rozhodnutí J. V. 23. 10.“):
  K7-S6 souběžné dotazy na stav téhož dealu sdílí jedno volání Pipedrive; K7-S9 nečitelný záznam při doplňování
  `ctrlDny` dostane „čti vždy“; K7-K5 bublina EUR v dlaždici říká „přepočet základní ceny“ (nabídka může být obchodně
  zaokrouhlená); K7-K6 stav dealu se dotazuje jen při otevření zakázky a změně dealu, ne po každém autosave; K7-W7
  vadný `negativni_kontrola.json` hlásí jen „není platný JSON“; K7-W10 test objemu měří zakázky v dávce, ne čas;
  K7-W13 poznámka v příručce u v22.10.2. Meze v `BEZPECNOST_MEZE.md`: K7-S8, K7-S10 (verze ceníku se do exportu
  propisuje — ověřeno testem, oprava nebyla potřeba), K7-W8, #487, #488. Ponecháno K7-W9, K7-W12, K7-W14, #490;
  #489 uzavřeno (nahrazeno E1); #486 čeká na J. V. (ruční běh `jen_vypsat` + Rulesets). Nový test
  `src/test_pd_stav_autosave.js`; mutace „#508“ jádro +3 (K7-K5, K7-K6), server +2 (K7-S6, K7-S9).
- **Testy (pojistky v commitech):** `src/test_controlling.js` 229/0, `netlify/test_controlling.mjs` 75/0,
  `netlify/test_controlling_objem.mjs` 5/0, `src/test_zmrazeni_kl.js` 113/0, `netlify/test_kryci_po_tisku.mjs` 48/0,
  `src/test_kontrola_udaju.js` 7/0. Mutace „#508“ jádro 13/13, server 7/7 (+ upravené „Z1-2“ 3/3).
  `overit_controlling.mjs` doplněn (šířka selectů při 1400/1100/820 px, bez „Pipedrive“, celá databáze) —
  nespuštěn, celé kolo pouští koordinace.

## v23.10.1 — O-K7: opravy auditu K7 bez rozhodnutí J. V. (#507), větev claude/ok7-opravy

Nad c5dbfbc (test v22.10.6 3394b2b + dokumentace K7). Nálezy `podklady/K7_AUDIT_22_10.md` (oddíl „opravit bez J. V.");
K7-S2 a K7-W1 čekají na J. V. Každá oprava má test s pojistkou (před opravou selže — počty ve zprávách commitů)
a mutace s filtrem „#507" (jádro `mutace_jadro.mjs`, server `netlify/mutace.mjs`).

- **K7-K1 (střední) — tisk během běžícího ukládání:** uložení po tisku (Z1-4) jde do fronty `onlineUloz({ tiche,
  fronta })` a provede se po doběhnutí běžícího zápisu; „naposledy uloženo" (`ONLINE_STAV.posledni`) se bere
  z odeslaného těla + razítka serveru, změnila-li se zakázka během zápisu. Test `src/test_tisk_behem_ulozeni.js`.
- **K7-K2 (střední) — snímek odeslané nabídky:** snímek z okamžiku tisku se už nepřepočítává. Dokud zámek neleží
  na serveru (`zamekSnimekCekaNaServer`: paměť tisků, po obnovení stránky poslední verze ze serveru; ze souboru
  nic), jsou krycí listy a DPH té varianty zmrazené a před odesláním se data srovnají podle snímku
  (`zamekSnimkyVrat`) — server snímek přijme, žádná 409 smyčka. SoD vytištěná před uložením doplní snímek o číslo
  SoD a datum podpisu. Test `src/test_snimek_po_tisku.js`.
- **K7-S1 (střední) — rejstřík při souběžném uložení:** POST/DELETE `/api/zakazky` mění `_rejstrik` ve `vyhradne()`;
  mezi instancemi (Blobs bez podmíněného zápisu v naší vrstvě) samooprava exportu — kandidáti doplnění ze
  `seznam('z/')`, odpověď `mimoRejstrik`. Zbytková mez v `BEZPECNOST_MEZE.md`. Test `netlify/test_rejstrik_soubeh.mjs`.
- **K7-S3:** protokol exportů ve `vyhradne()` (dva souběžné exporty = dva záznamy).
- **K7-S4, K7-S11:** objekt/pole v `data.cenikRazitko`, `data.cenikRada` a textech hlavičky → 400 (dřív 500 nebo
  uložení). Test `netlify/test_typy_k7.mjs`; `netlify/test_rejstrik.mjs` (B121/N4) upraven na 400.
- **K7-S5:** čas nového zámku (`zamekKdyProblem`): ISO v UTC, nejvýš 10 min napřed, ne starší než 400 dní → jinak 400.
- **K7-K3:** ARES po tisku SoD hlavičku nepřepíše (tlačítko neaktivní s důvodem). Test `src/test_ares_po_sod.js`.
- **K7-K4:** výpadek sítě při uložení česky (`onlineChybaText`), neuložený tisk hlásí dialog s krokem; 409 snímku
  radí otevřít zakázku znovu ze serveru.
- **K7-W2:** harnessy šablon bez `negativni_kontrola.json` končí jako PŘESKOČENO (kód 4), ne „prošlo".
- **K7-W3:** `BEZPECNOST_MEZE.md` — C3 přepsán na stav po #504 (bez stropů 600/150), nový oddíl Audit K7 (Z1, P1, K7-S1, K7-S8).
- **K7-W4:** testy a mutace pro strop bajtů dávky, > 50 dnů zámků a navázání exportu.
- **K7-W5:** `kontrola_udaju.py` pozná token Pipedrive v adrese (`api_token=`) a hlavičce (`x-api-token`);
  vzor pro sdílený odkaz na sezení záměrně ne (K7-W1 čeká na J. V.).
- **K7-W6:** příjmení obchodníka v komentářích nahrazeno rolí (jména souborů a větví beze změny).
- **K7-W15:** `netlify/test_pd_stav.mjs` hledá únik mimo čas načtení (dřív náhodně padal na „…46.123Z").

---

## v22.10.6 — E1: hromadný export controllingu za období (#504) a verze ceníku v razítku online (#505), větev claude/e1-export-obdobi

Nad integrací 4ce35d2 (v22.10.5, tag) + 9abed07. Hlášení J. V. 22. 10. 2026 z ostré verze: export 1.–22. 10. → „muselo by se
přečíst 633 zakázek (strop 600)", 12.–22. 10. → „server odpověděl 504". Roadmapa #504.

- **K7 (#506, kolo + audit nad 3394b2b, kód beze změny):** sady 306/0/6, mutace jádra 492/492, serveru 829/829, statické 4/4;
  audit `podklady/K7_AUDIT_22_10.md` — VYHOVUJE S VÝHRADOU (0 kritických, 0 vysokých, 3 střední K7-K1, K7-K2, K7-S1).

- **Přesný předvýběr:** záznam rejstříku nese `ctrlDny` — dny zámků zamčených variant (v Praze, s řadou té varianty)
  a den prodeje z objednaných příplatků (`ctrlRejstrikDny`; nejasný tvar → `{ cist: true }`, zakázku přečte server).
  `ctrlHromadnyKandidati` vybírá podle dne zámku / prodeje v období ± 2 dny, ne podle poslední úpravy — hromadné
  přeuložení už nevytáhne zakázky z jara. Konečné rozhodnutí dál dělá `ctrlHromadnyZakazka` nad přečtenou zakázkou.
- **Starší záznamy bez dnů:** hrubý předvýběr jako dřív (odeslaná nabídka, řada, úprava v období); server je dopočítává
  po dávkách při ukládání zakázky (25 najednou, jedno čtení doplní adresu i dny), zmizelá zakázka dostane „čti vždy".
- **Odolnost proti 504:** export čte zakázky souběžně (12) a po dávkách s časovým rozpočtem 5 s / nejvýš 150 zakázek;
  odpověď nese kurzor `dalsi` a prohlížeč (`ctrlHromadnyStahni`) pošle další dávky a složí jeden soubor (průběh
  „zpracováno N z M"). Protokol vede jeden záznam na export (`probiha` → `hotovo` / `odmitnuto`); navazující dávka
  projde jen ke svému běžícímu exportu se stejným filtrem a stejnou verzí mapování, čas exportu je z první dávky.
- **Bez stropu počtu zakázek (doplnění J. V. 22. 10.: „nejsme schopni stahovat víc než 600?"):** `cteni` (600 na
  dotaz) i `zakazek` (150 v souboru) zrušeny, čtení na dotaz drží dávka. Zbývají technické pojistky: období ≤ 400 dní,
  odpověď jedné dávky ≤ 5 MB (413 „příliš velký … kratší období"), nejvýš 1000 dávek. Simulace 1000 zakázek
  (+ 400 mimo období, polovina rejstříku bez dnů, úložiště 25 ms na čtení): 8 dávek, nejdelší 0,5 s, celkem 3,6 s.
- **Filtr Stav Pipedrive (doplnění J. V.):** `pd` = won (výchozí) / open / lost / deleted / bez / vse; server ho
  ověřuje (`ctrlHromadnyFiltr`, neznámá hodnota 400) a uplatní až po období, řadě a oblasti (`ctrlHromadnyZakazka`),
  takže počet vyřazených (`vyrazenoPd` jiný stav / bez stavu) říká, kolik zakázek z období filtr skryl. Poslední
  známý stav (pd_stav / u zakázky), z Pipedrive se při exportu nedotahuje — řečeno v listu Popis i v nápovědě UI.
  Filtr jde do protokolu (sloupec „Stav PD"), do jména souboru (`_PD-WON`) a do hlášky prázdného výsledku („… zkuste
  filtr Stav Pipedrive: Všechny"). Export jedné zakázky beze změny. Rejstřík `pdDealId` nenese: přesný počet
  vyřazených potřebuje zakázku přečíst (období rozhoduje přečtená zakázka), čtení je souběžné.
- **Výchozí výběr = podle data prodeje (třetí doplnění J. V. 22. 10.: „ať je to jistější"):** `podle` bez parametru
  = `prodej` v `ctrlHromadnyFiltr` i v UI (volba nahoře), „podle data zamčení" zůstává volbou; spolu s výchozím
  Stav Pipedrive = Vyhrané. Nápověda UI a příručka upravené; test v `src/test_controlling.js` (před změnou FAIL),
  objemová zkouška běží s výchozími volbami, mutace jádra „#504: výchozí výběr podle zamčení místo prodeje".
- **Hlášky:** vypršený dotaz / přerušené spojení → „Server export za zvolené období nestihl připravit … Zkuste kratší
  období, třeba jeden týden" (bez kódu 504); v protokolu exportů „(nedokončen)" / „(odmítnut)".
- **Rychlost:** `ctrlDenPraha` staví `Intl.DateTimeFormat` jednou — nový formátovač na každé volání byl nejdražší
  částí předvýběru (sada se 700 zakázkami 9,5 s → 2,9 s).
- **Testy s pojistkou:** `src/test_controlling.js` 216/0 (16 nových #504; nad 4ce35d2 spadne na chybějící
  `ctrlRejstrikDny`, filtr PD nad 6d67f26 0/4), `netlify/test_controlling.mjs` 70/0 (16 nových #504; nad 4ce35d2
  700 kandidátů místo 300 a dávky neexistují, filtr PD nad 6d67f26 0/6), `netlify/test_rejstrik.mjs` 24/0 (3 nové;
  nad 4ce35d2 0/3), nová `netlify/test_controlling_objem.mjs` 3/0 (1000 zakázek; nad 4ce35d2 0/3, není v seznamu
  mutací kvůli délce běhu). Starší očekávání: C3 řazení kandidátů podle souboru (kurzor dávek), C6 záznam rejstříku
  jako po uložení na serveru, sady C3/C6 a `test_objednane.js` s `pd=vse` (jejich zakázky deal nemají),
  `test_pd_stav.js` „filtr stav nezná" → filtr má `pd` s výchozím won; strop 413 nad 600 nahrazen testem 3001
  kandidátů bez stropu a 413 nad strop velikosti odpovědi. `overit_controlling.mjs` (nespuštěno): kontrola výchozí
  volby Vyhrané a hromadný blok s „Všechny". `spust_testy.sh` 242 prošlo / 0 selhalo / 1 přeskočena (`test.js`).
- **#505 — prázdná „Verze ceníku" v razítku varianty (online):** ostrý export 19.–22. 10. měl sloupec prázdný u všech
  1 690 řádků / 56 nabídek. `progPlatnaVerzeInfo()` znala jen databázi ve složce, online vracela null a otevření
  zakázky (`uloSrovnejSPlatnymCenikem` → `cenikPrepoctiRozpracovane`) přerazítkovalo variantu verzí null hned po
  `progPouzij(ONLINE_STAV.db.platny)`. Nově jedno místo: vládne-li složka, její platná verze, jinak verze, kterou
  `progPouzij` skutečně nasadil (`PROG_STAV.pouzita`), po `progZpetNaBuild` null; čte ho i `cenikPlatnaVerzeInfo`
  (a tím přehled ceníku a znění hlášky výjimek). Zamčené varianty beze změny, zpětně se nic nedoplňuje — list Popis
  exportu řekne, že prázdná verze = neznámá (ceník doloží otisk). Rozpracované varianty dostanou číslo při dalším
  otevření. Test `src/test_cenik_verze_online.js` 8/0 (skutečné ui/program_ui.js a ui/cenik_stari_ui.js ve vm nad
  jádrem; nad 4ce35d2 4 FAIL), Popis v `src/test_controlling.js`; mutace jádra „#505" 4/4 (`ui/program_ui.js`
  přidán do JADRA mutace_jadro.mjs). `spust_testy.sh` 243 prošlo / 0 selhalo / 1 přeskočena.
- **Mutace:** jádro „#504" 18 nových, server „#504" 17 nových (14 chycených už v 6d67f26); starší mutace C3
  přesměrovány na nové znění kódu, „strop čtení zakázek se neuplatní" a „strop zakázek v souboru" zrušeny se stropy.

## v22.10.5 — Z1: odpovědi J. V. k otázkám zmrazení krycích listů (větev claude/z1-zmrazeni-kl)

Nad integrací d28e48a (= test v22.10.2 + Z1 f73f9ab + D5 v22.10.4; sloučeno do větve Z1). Rozhodnutí J. V. 22. 10. 2026.
Roadmapa #502 (otázky → rozhodnuto), #501 (P1-1, P1-2 rozhodnuto).

- **Z1-1 (A) ceny činností PROJ zmrazené:** generovaná pole rozsahu prací `cin_*` (s cenou) a `st_*` (ANO/NE) jsou po
  odeslání nabídky zmrazená jako hodnota bez DPH (`ZAMEK_KRYCI_PO_CN.kryciProj.vzory`); popis jiných činností
  (`rozsahJine`) zůstává editovatelný. Tabulka `podklady/ZMRAZENI_KL_VOLBY_JV_22_10.json` doplněna o 18 řádků.
- **Z1-2 (B) hlavička podle řídící varianty:** název akce a adresa stavby se zmrazí, jen když je odeslaná ŘÍDÍCÍ varianta
  (`zamekZakRidici` = varianta s příznakem `ridici`, jinak první). Server hlídá, když je řídící odeslaná v uložené verzi
  i v ukládané — přepnutí řídící na nezamčený klon hlavičku uvolní stejně jako v prohlížeči. Po SoD kterékoli varianty
  beze změny (pole krycích listů s `bind` + zákazník, IČO, sídlo zamčené).
- **Z1-3 (B) kontaktní osoba po SoD editovatelná:** v hlavičce `ZAK.kontakt` (i `projHlavicka.kontakt`) a v krycích
  listech `jmenoPrijmeni`, `kontaktZakaznikTel`, `kontaktZakaznikEmail` (`ZAMEK_KRYCI_PO_SOD_VOLNE`, vedle plné moci).
- **Z1-4 (B) tisk = hned uložit:** `zamekPoTisku` po zamčení zavolá `zamekPoTiskuUloz` → `onlineUloz({ tiche: true })`,
  jen online a přihlášeně (fronta zápisů v onlineUloz); ze souboru z disku beze změny. Obnova snímku před prvním
  uložením (`zamekSnimkyObnov`) zůstává jako pojistka pro výpadek sítě.
- **P1-1, P1-2:** beze změny (stav Pipedrive mimo zálohy, tlačítko obnovení ne) — zapsáno v roadmapě #501.
- **Testy s pojistkou:** `src/test_zmrazeni_kl.js` 102/0 (nad v22.10.4 selžou Z1-1 cin_* „zmrazeno", Z1-2 neřídící
  varianta a přepnutí řídící, Z1-3 kontakt v hlavičce i v krycím listu po SoD); `netlify/test_kryci_po_tisku.mjs` 36/0
  (nový blok Z1-2/Z1-3: 3× „200" nad v22.10.4 vrací 409); `src/test_kryci_po_tisku.js` 103/0;
  `overit_kryci_po_tisku.mjs` 36/36, kód 0 (blok Z1-4: nad v22.10.4 „online tisk uloží" FAIL). Sady D5 a starší,
  které po SoD měnily kontaktní jméno jako „zamčené" pole nebo název akce jako „neškodnou" změnu, mění atyp můstku /
  kontaktní osobu. `spust_testy.sh` 241 prošlo / 0 selhalo.
- **Po kole nad 1e40538:** (1) plán plateb PROJ upravený po CN se dřív neprojevil nikde — `planPlatebVarianty`
  u zamčené varianty četl vždy `zmrazenoPlan`. Nově: liší-li se živý plán od plánu ve snímku zámku, platí pro krycí
  list, SoD a export živý plán doplněný ze snímku (předvolba, záloha, milníky); dotisk CN beze změny (pohled = snímek).
  Pojistka `test_zmrazeni_kl.js` blok 5a: bez opravy 2 FAIL, po 107/0; mutace jádra 2/2. (2) `overit_plan_plateb.mjs`
  — očekávání otočeno (zápis do plánu po CN projde, dotisk CN beze změny), klon a náhled byly jen následek; 49/0.
  (3) `overit_controlling.mjs` — karta SoD počítá dvojici přechodových plechů jako jednu položku (K6-K3, D5), nová
  kontrola „zaškrtnutí dvojice zapíše oba klíče"; 49/0.
- **D5-3 (J. V. 22. 10.):** skutečné jméno, e-mail a telefon kolegy v negativní kontrole harnessů šablon
  (`overit_sablona.mjs`, `overit_nabidka_proj_word.mjs`) přesunuty mimo repozitář — harnessy je čtou z
  `$KNG_PODKLADY/negativni_kontrola.json` (`{ "cn": […], "proj": […] }`, `negativniKontrola` / `negativniNalezy`
  v `nastroje/harness_podklady.mjs`, telefon i s pevnou mezerou, hodnoty se nevypisují); bez souboru se kontrola
  přeskočí s hláškou, poškozený soubor je chyba. Výjimka telefonu z `nastroje/povolene_kontakty.txt` odebrána,
  `kontrola_udaju.py` čistá. Pojistka `src/test_harness_podklady.js`: bez změny 5 FAIL, po 30/0. D5-1, D5-2, D5-4
  beze změny (roadmapa #503 rozhodnuto).
- **overit_online.mjs po sloučení 9e11e06 (visel v bloku B59 „upravený klient"):** příčinou je Z1-4 — tisk hned
  uložil poctivý zámek, ruční podvrh `zamek.vysledek` v harnessu pak narazil na uložený zámek (409, zámek se liší)
  a `onlineOtevri` zůstal viset v dialogu neuložených změn. Aplikace se chová správně (podvrh po uložení je navíc
  odmítnut tvrdě); zastaralý byl postup harnessu — „upravený klient" okamžité uložení vynechá a podvrh pošle v prvním
  zápisu zámku. Nová kontrola „Z1-4: tisk nabídky zakázku hned uloží". Pojistka: před úpravou harness visí 120 s
  (kód 1), po ní 271/0, kód 0. Kód aplikace beze změny.
- **Mutace (0 přeživších):** server „z1" 26/26 (omezená sada `KNG_MUTACE_SADY`), „b163" 3/3, jádro „z1" 6/6;
  `--kontrola` jádro 467, server 813 úseků. Z1-4 (UI) hlídá harness.

## v22.10.4 — D5: rozhodnutí J. V. k auditu K6 (větev claude/d5-rozhodnuti-k6)

Nad integrací f1db496 (= test v22.10.1 + P1 v22.10.2). Rozhodnutí J. V. 22. 10. 2026 k auditu K6
(`podklady/K6_AUDIT_21_10.md`), roadmapa #484, #485, #491–#499, nová #503. Paralelně Z1 (v22.10.3, zámek krycího
listu) — do `src/zamek.js` přibyl jen záznam `sod` v tisku, do `priplatkyObjednane` ani zámku krycího listu se nesahá.

- **K6-K3 — přechodové plechy jednou položkou:** v kartě Objednané příplatky i ve SoD jsou `prechMat` + `prechMont`
  jedna položka **„Přechodové plechy“** jako v nabídce (`OBJ_SKUPINY`, `objPolozky` v `src/objednane.js`); v eurech
  se zaokrouhluje nahoru součet (jako `src/nabidka.js`, `PLECHY`). Objednat jen celé — server 400 „jdou objednat jen
  celé“. Je-li v nabídce jen půlka, zůstane sama s původním názvem. Záznam zakázky nese dál oba klíče jádra.
- **K6-K2 — upozornění šablony bez rozpisu:** SoD se šablonou bez `SOD_PRIPLATKY_OBJEDNANE` a s objednanými
  příplatky vrátí `upozorneni` „Šablona nemá rozpis objednaných příplatků — ve smlouvě bude jen celková cena.“
  — stav pod tlačítkem SoD + dialog (`sodUpozorneniText`, `src/ui/sod_ui.js`).
- **K6-K4 — záznam tisku SoD:** tisk SoD ukládá do `zamek.tisky[i].sod` otisk objednaných (`objOtisk`, klíče,
  datum) a cenu díla (měna dokumentu i Kč, `objCenaDila`, `objSodSnimek`). U nově připsaného tisku ho server spočítá
  sám (`objSodZaznamyServer` z `zakazka_kontrola.mjs`; klient určí jen měnu), uložené záznamy drží B62. **Dotisk SoD**
  nese objednané a cenu díla z posledního záznamu (`sodObjednaneSymboly`); **export pro controlling** má v listu
  Popis „Cena díla dle SoD (Kč bez DPH)“ a „Objednané změněny po tisku SoD“ (i v tabulce zakázek hromadného exportu;
  struktura Řádků beze změny, verze 3). Pozdější změnu objednaných u varianty s vytištěnou SoD zapíše server do
  `zak.objednaneZmeny` (kdo z relace, kdy; začátek z uložené verze, klient ho nepřepíše ani nesmaže). Karta
  objednaných to oranžově ukáže. Mez v `BEZPECNOST_MEZE.md` upřesněna.
- **K6-K5 — potvrzení:** zaškrtnutí v kartě objednaných u jiné zamčené varianty, než ke které záznam patří, se
  zeptá „Objednané příplatky varianty X budou nahrazeny…“ (`potvrd`); bez potvrzení se nic nemění.
- **K6-K9 — měna karty:** ceny v kartě objednaných v měně smlouvy (jazyk tisku ≠ česky → eura kurzem odeslané
  nabídky, celá eura nahoru po položkách — `menaDokumentu` jako SoD); bez kurzu „€ — chybí kurz EUR“.
- **K6-S7 — obnova ze souboru:** razítko `objednane.kdo/kdy` ze souboru jen při shodě s databází (týž záznam
  i razítko), jinak relací obnovujícího administrátora (vzor B98). Obnova z otisku beze změny; historie změn
  z otisku očištěná (`objZmenyOciste`).
- **#485 — závorka za symbolem v aplikaci, obal zanikl:** `docxPrelozUseky` (`src/docxgen.js`) zkusí jádro s „)“ i když
  „)“ stojí až za symbolem/symboly (`DOCX_ZAVORKA_ZA_RE`; přes tabulátor ani zalomení ne). Nad slovníkovými texty
  končícími „)“ (75 textů × 5 vzorů se „)“ v dokumentu × EN/DE/FR = **1 125 porovnání**) shodný výsledek s dřívějším
  obalem `trStavSeZavorkou` — **0 rozdílů** (před D5 549; D3 měřilo jinou sadou 338/2 304). Obal v
  `nastroje/vyrob_sablony.js` odstraněn, nástroj překládá kódem aplikace. Záměrný rozdíl (O13): text, za nímž „)“
  v dokumentu vůbec není, zůstane česky.
- **#503 — cena v EUR v dlaždici:** u zahraniční zakázky (řada Zahraničí nebo jazyk tisku ≠ česky) dlaždice
  „Základní cena bez DPH“ v Kalkulaci OCK i PROJ nese pod částkou malým písmem vpravo cenu v EUR (`kpiEurHtml`,
  `src/ui/common.js`; kurz `kurzEurZ`, celá eura nahoru jako nabídka v eurech). Tuzemská nic; bez kurzu „chybí kurz
  EUR“; na práva se neptá (cena, ne náklad).
- **K6-W5 — jména osob → role:** pracovnice controllingu → „controlling“, dodavatel lakovny → „dodavatel lakovny B“
  (popisky ceníku „Lakovna B – …“, klíče `C.lak.tomas*` beze změny), obchodník a obchodní technik v komentářích,
  zkušebních datech a nápovědě pole profilu → role / smyšlené jméno. Ponecháno: J. V., jména souborů a větví,
  negativní kontroly harnessů šablon.
- **K6-W6:** tabulka ověření v `podklady/SABLONA_SOD_REALIZACE_V4_21_10.md` nese vztahy místo částek.
- **Ponecháno (J. V.):** K6-S2 (zapsáno jako známá mez — mazání a budoucí datum podpisu do tisku SoD), K6-S5 (datum
  prodeje bez spodní meze), K6-K7 (CSV).
- **Testy s pojistkou:** `src/test_d5_rozhodnuti_k6.js` **38/0** (K3, K2, K4, K5, K9; před opravou pád na chybějící
  `objPolozky`), `src/test_d5_eur_dlazdice.js` **12/0** (před opravou 0/4 — funkce chybí),
  `src/test_sablona_proj_v7_preklad.js` **14/0** (před opravou 7 FAIL: 549 rozdílů, „(…{{X}})“ česky, obal v nástroji),
  `netlify/test_prava.mjs` **932/0** (blok D5 8 kontrol: před opravou 2 OK / 6 FAIL). Upravené stávající:
  `test_objednane.js` 42/0, `test_sod.js` 60/0, `test_prava` C6 (jednotlivé příplatky mimo dvojici plechů).
- **Mutace (0 přeživších):** jádro **22/22** (filtry „K6-K“, „D5 EUR“, „#485“, „O13“; nové D5 18 + upravené O13 2,
  JADRA + `ui/sod_ui.js`, `ui/kalk_ock.js`, `ui/kalk_proj.js`), server **30/30** (filtry „objednane.js“, „K6-S7“,
  „K6-K4“, „#447 C6“; nové D5 12 + upravené C6 2). `--kontrola` jádro 461, server 787. Celá Node sada 240/0/1
  (`test.js` přeskočen — ostrý ceník), statické 4/4.

## v22.10.3 — Z1: zmrazení krycích listů po tisku CN po polích (rozhodnutí J. V. 22. 10. 2026; větev claude/z1-zmrazeni-kl)

Nad integrací fcf14e3 (= test v22.10.1 + podklady). Závazná tabulka `podklady/ZMRAZENI_KL_VOLBY_JV_22_10.json` (`volba_jv`).
Číslo verze může koordinace při slučování přečíslovat (paralelně P1 = v22.10.2). Roadmapa #502.

- **Zámek po tisku CN po polích, ne po sekcích:** jediný zdroj pravdy `ZAMEK_KRYCI_PO_CN` + `zamekKryciPoleStav()`
  v `src/zamek.js` (prohlížeč i server přes `zamekDataPorovnani`). Zmrazeno OCK: obchodník, název akce, adresa stavby,
  hodnota bez DPH, dod*, typ smlouvy a produktu, platnost nabídky; PROJ totéž + hlavní projektant, památková ochrana,
  autorská práva (typ projektu uvolněn). `cisloCN` jen administrátor. Editovatelné nově celé platební podmínky kromě
  platnosti (vč. sazby DPH, záruky, pokut, plátce DPH), termín dodání, plán plateb PROJ, `sodpPlatba*`. Neznámé pole
  = zmrazené. Po tisku SoD beze změny (vše kromě plné moci `pm*`). Generovaná pole činností PROJ (`cin_*`, `st_*`)
  tabulka nemá — zůstávají editovatelná jako zbytek sekce Rozsah (otázka pro J. V.).
- **Odeslaná nabídka zůstává zmrazená — snímek zámku:** při prvním zamčení (`zamekPoTisku`, po zmrazení podmínek
  P9.5/K3-N2/K4-N1) se uloží `zamek.snimek` = krycí listy OCK/PROJ a sazby DPH (`zamekSnimekSpocti`); je v klíči zámku
  (`uloZamekKlic`). Dotisk CN (`nabidkaData` / `nabidkaProjData`) tiskne přes `zamekNabidkaPohled` — ceny, DPH
  i podmínky z okamžiku odeslání; SoD jde s `{ zive: true }` a nese nové podmínky a DPH. Ověřeno: dotisk CN po změně
  `C.dph` / `PC.dph` beze změny ceny s DPH (DPH se v CN počítalo ze živé sazby — doplněno do snímku, výpočet ceny
  kalkulace beze změny). Server snímek NOVÉHO zámku ověří proti ukládaným datům (podvrh → 409; klíčové pole zámku
  nepřepisuje), klient snímek neuloženého zámku před odesláním obnoví (`zamekSnimkyObnov`).
  **Zámek bez snímku (odeslaný před v22.10.3) drží pole nabídky a DPH zmrazené jako dřív** (jinak by se dotisk změnil).
- **Sazba DPH po tisku CN:** `set('C.dph' | 'PC.dph')` projde u zámku se snímkem (`zamekDphVolna`), server změnu
  `cenik.dph` / `proj.cenik.dph` i plánu plateb PROJ v porovnání přehlíží jen tehdy; po SoD / bez snímku 409.
- **Hlavička zakázky (ZAK.*):** po tisku CN KTERÉKOLI varianty se zmrazí název akce a adresa stavby (OCK `ZAK.nazevAkce`
  / `ZAK.adresa`, PROJ `ZAK.projHlavicka.*`) — i z nezamčeného klonu (hlavička je jedna a dotisk každé odeslané nabídky
  ji čte; pravidlo jako u čísla A3). Po tisku SoD kterékoli varianty i všechna pole krycích listů s `bind` (DIČ,
  zástupci, banka…) a zdroje předvyplnění SoD (zákazník, IČO, sídlo, kontaktní osoba). Varianta odemčená správcem
  v témže uložení se nepočítá. Klient `set()` + `zamekZakCestaZmrazena`, server `zamekZakZmeny` → 409 (i obnova);
  výběr zákazníka z kartotéky po SoD zastaví hláška.
- **Zaměření strojovna (oprava):** po zamčení se z odvozeného řádku stávalo přepínátko bez vazby a ožil neplatný ruční
  přepis z doby před odesláním. Teď `kryciZmrazPodminky` zmrazí odvozenou hodnotu jako předvyplnění a starý přepis
  zahodí; po odeslání jde pole přepsat, ↺ vrátí hodnotu z kalkulace.
- **UI:** zmrazená pole krycích listů a hlavičky šedá, neaktivní, štítek 🔒 a důvod v `title` (`zamekPoleAttr`,
  `zamekZakAttr`, `zamekDphAttr`); poznámka nad krycím listem říká, co je zmrazené a že dotisk zůstává.
- **Ceny činností v krycím listu PROJ jako v nabídce (doplnění koordinace, podnět obchodníka):** `cin_*` / splátkové
  nápovědy nesly nezaokrouhlené ceny, součet neseděl s „Celkem bez DPH". `kryciProjCtx` teď počítá cenu činnosti
  touž cestou jako `cenaNabidkyProj` / `nabidkaProjCeny` (× (1 − sleva) → `zaokrouhli`); součet = hodnota zakázky
  = celkem v nabídce. Cena nabídky beze změny. OCK krycí list ceny položek netiskne (jen hodnotu po zaokrouhlení).
- **K31-N1 (#447 C6, doplnění koordinace):** „Objednané příplatky" (`priplatkyObjednane`) měly `prefill` bez
  `nezmrazovat` → zmrazení P9.5 opsalo „nic objednáno" a krycí list ho u odeslané nabídky ukazoval i po zápisu
  objednaných. Teď `nezmrazovat: true`; u zámků z v21.10.6–v22.10.1 se zmrazená hodnota nečte (data se nepřepisují).
  Krycí list PROJ pole nemá, export controllingu bere `objednane` přímo (ověřeno).
- **Testy s pojistkou:** `src/test_zmrazeni_kl.js` (nová, matice pole × stav OCK i PROJ čte přímo tabulku JSON, SoD,
  starý zámek, DPH, porovnání dat, hlavička, dotisk CN/SoD, ceny činností, Zaměření strojovna) — nad fcf14e3 0/7
  (chybí model), po opravě 95/0; ceny činností před opravou 4 FAIL. `netlify/test_kryci_po_tisku.mjs` blok Z1 (14):
  nad fcf14e3 9 FAIL (podmínky/DPH/plán 409, obchodník/hlavička 200), po 32/0. `src/test_objednane.js` K31-N1:
  před 3 FAIL, po 47/0. Sady, které jako „neškodnou změnu" odeslané zakázky měnily název akce, mění nově kontaktní
  osobu (test_prava, test_koncova_cena, test_zaporne, test_vyjimky, test_obchodnik, test_zamek_historie).
  Prohlížečový `overit_kryci_po_tisku.mjs` má nový blok Z1 (nepuštěno — celé kolo pouští koordinace).
- **Oprava po kole nad integrací 846ee10:** `overit_kryci_po_tisku.mjs` padal na 4× „Fetch API cannot load
  file:///api/zakazky" — blok Z1 harnessu vyplní hlavičku při nastaveném přihlášení a autosave v souboru z disku
  odeslal zápis. `onlineUloz` nově bez `onlineMozne()` nic neodesílá (časovač autosave zůstává, overit_v23).
  Pojistka: harness před opravou 33/33 kontrol + 4 chyby konzole → kód 1, po opravě 33/33, kód 0.
- **Mutace:** server „z1" 20/20 chycených (sady omezené `KNG_MUTACE_SADY` na relevantní testy; mutace „DPH volná
  i bez snímku" vyřazena jako ekvivalentní, „porovnání přehlíží každou změnu DPH" chycená až po doplnění cíleného
  testu), „b163" 3/3, „zmrazený výsledek se bere" 1/1 (plná sada); jádro „z1" 6/6 — 0 přeživších.
  `--kontrola` jádro 438, server 783 úseků. `spust_testy.sh` 236 prošlo / 0 selhalo.

## v22.10.2 — P1: Stav Pipedrive v hlavičce zakázky a v exportu pro controlling (větev claude/p1-stav-pipedrive)

Nad integrací b7fa82c (= test v22.10.1 + podklady). Zadání `podklady/PIPEDRIVE_STAV_DEALU_22_10.md`, náhled odsouhlasený
J. V. 22. 10. 2026. Roadmapa #501 (číslo i verzi může koordinace při slučování přečíslovat).

- **Hlavička zakázky (OCK i PROJ):** úplně nahoře v pravém sloupci nový řádek **„Stav Pipedrive“** — štítek v barvě
  stavu (Otevřené / Ztracené / Vyhrané / Smazané, třída jen z výčtu `PD_STAV_PILL`) a pole šířky 200 px jen ke čtení
  (`select disabled`, bez obsluhy, pro všechny role stejné). Bez dealu šedé „— zakázka nemá deal —“, bez šedého textu
  pod polem; datum načtení jen v bublině. Ostatní řádky o řádek níž. Stav nic neovlivňuje (cena, zámek, SoD, filtry exportu).
- **Server:** `GET /api/pd/stav?soubor=<zakázka>` (`netlify/functions/pd_stav.mjs`) — deal id bere server z uložené
  zakázky, vidí každý přihlášený (bez práva `crm.pipedrive`, původ se kontroluje), ven jen `{status, nacteno}` ze
  whitelistu, token zůstává na serveru. Poslední známý stav v úložišti `pd_stav` (`deal:<id>`), cache 10 min, vlastní
  strop 120/h na uživatele; výpadek API, deal nenalezen (smazaný po 30 dnech), stav mimo whitelist i nenastavené
  napojení = tiše poslední známý stav. Do Pipedrive se nic nezapisuje. Klient se ptá při otevření zakázky
  a po uložení nově propojeného dealu (`pdStavObnovUI`); nová hodnota není neuložená změna.
- **`zak.pdStav = {status, nacteno}`** připojuje server ke čtení zakázky, dosazuje při uložení (hodnota z prohlížeče se
  nebere; bez dealu nebo po změně dealu se odebere) a do hromadného exportu. Serverová kontrola: jiný tvar, cizí pole,
  stav mimo whitelist, objekt/cizí typ → **400, ne 500** (třída K5-S1/K6-S1). Proč samostatné úložiště: uložení
  zakázky nemá zámek — zápis stavu do zakázky by souběžně přepsal práci obchodníka (`netlify/lib/pd_stav.mjs`).
- **Export pro controlling verze 3:** za „Pipedrive deal“ sloupce **„Stav Pipedrive“** (česky, prázdný bez dealu)
  a **„Stav Pipedrive načten“** (den v českém čase) — Řádky i Příplatky – volby, CSV i XLSX, jednotlivý i hromadný;
  filtry beze změny, CSV ochrana jako ostatní buňky.
- **Zálohy:** úložiště `pd_stav` je ve výjimkách `test_zalohy.mjs` (stav se při uložení zapisuje i do zakázky, jinak
  se znovu načte z Pipedrive) — **ke schválení J. V.**
- **Testy s pojistkou:** `src/test_pd_stav.js` 63/0 (model, hlavička, export CSV/XLSX; před opravou pád modelu /
  4 FAIL na pořadí v hlavičce), `netlify/test_pd_stav.mjs` 41/0 (přístup, cache, chyby, smazaný deal, tvar 400,
  podvrh, změna dealu; před opravou chybí funkce, s modelem bez napojení 16 FAIL). `test_prava` 924/0 (nový řádek
  matice `pd_stav.mjs`), `test_controlling` 200/0 (verze 3), `test_zalohy` 162/0, `test_pd_pristup` 54/0,
  `test_pipedrive` 71/0, `test_funkce` 267/0, `test_obnova` 235/0.
- **Mutace:** jádro „P1:“ 13/13 (nově v `mutace_jadro.mjs` i `controlling.js` a `ui/common.js`), server „P1:“ 14/14
  (12 nových + 2 stávající se shodou názvu) — 0 přeživších; `--kontrola` jádro 445, server 775 úseků; opravená 3 zadání posunutá změnou kódu (jméno souboru v GET zakázky, B80 právo, B80 strop).

## v22.10.1 — Integrace do test (koordinace 22. 10. 2026)

- Obsah: D4 (slovníky překladu SoD podle revidovaného znění, nástroj) + D1 (roadmapa dorovnána, `podklady/NOVINKY_v20.10.2-v21.10.6.md`, ukázkový export controllingu v2) + D2 (podklad #367 P10, `podklady/P10_PLATEBNI_PODMINKY_22_10.md`).
- Kolo `--bez-mutaci` nad fb76acc: 299 prošlo / 0 selhalo / 6 přeskočeno (test.js + 5 harnessů bez KNG_PODKLADY), statické 4/4 — VŠE ZELENÉ.
- Cílené mutace jádra: „D4 slovník z revize“ 10/10, „preklad_sod“ 16/16 — 0 přeživších. `--kontrola` jádro 432 úseků, server 763 úseků; roadmapa `--kontrola` 500 položek bez nálezu.

## v22.10.1 — D4: slovníky překladu SoD podle revidovaného znění (nástroj, bez změny aplikace; větev claude/d4-sod-slovniky)

Nad `test` = v21.10.6 (4c127f5). J. V. 21. 10. 2026: revidované EN/DE/FR SoD na Disku jsou závazné znění.
Podklad `podklady/D4_SOD_SLOVNIKY_22_10.md` (počty před/po, sporné překlady k ověření).

- **`nastroje/preklad_sod.js --z-revize`** odvodí slovník z dvojice česká šablona × revidovaná jazyková
  (styly běhů, pomocné styly tabulátorů, pojmenovaná místa, název dokumentu, bloky w:keepNext
  „drzetSpolu“) a hned ověří složením; **`--porovnej`** hlásí rozdíly textu, běhů a w:pPr proti revizi.
- Jazyková šablona z nástroje nově: `w:lang` cs-CZ → en-GB / de-DE / fr-FR (tělo, styles.xml, settings.xml),
  název dokumentu (docProps), sloučené běhy stejného písma, bez `w:rsid*` u běhů těla.
- **SoD realizace v3:** EN 99 / DE 97 / FR 117 rozdílů textu (+ běhy, w:pPr, název, jazyk) → **0** ve všech
  jazycích. **Realizace v4:** nástroj ze slovníků = postup S11 z revize, 0 rozdílů. **Projekce v4:** nové
  slovníky, 0 rozdílů na úrovni textu (revidované soubory konektor nevydá bajtově — písmo běhů a tabulátory
  neověřené). Výsledné slovníky = přílohy sezení D4 (na Disk je uloží J. V.; dnešní kopie s datem
  2026-10-22 na Disku mají nezlomitelné mezery změněné na obyčejné — nahradit, viz podklad).
- `--z-revize` zapisuje nezlomitelné a jiné neviditelné mezery jako `\u00a0` (přenos textem je jinak ztrácí).
- Test `src/test_sod_slovnik_revize.js` (smyšlený vzorek, kruh): před 0 / 1, po 29 / 0. Mutace „D4 slovník
  z revize“ 10/10, `preklad_sod` 16/16, `--kontrola` 432 úseků.

## v21.10.6 — Integrace do test (koordinace 21. 10. 2026)

- Obsah: D3 (opravy nálezů auditu K6 bez J. V., #483) + zápis K6 (celé kolo s mutacemi a audit nad v21.10.5, #475, `podklady/K6_AUDIT_21_10.md`).
- Kolo `--bez-mutaci` nad b5a5b47: 298 prošlo / 0 selhalo / 6 přeskočeno (test.js + 5 harnessů bez KNG_PODKLADY), statické 4/4 (W2 59/0) — VŠE ZELENÉ.
- Cílené mutace: server „k6-“ 9/9, „k5-s2“ 1/1, „#447 C6: kdo“ 1/1; jádro „k6-“ 4/4, „O13/D3“ 1/1 — 0 přeživších. `--kontrola` jádro 422 úseků, server 763 úseků.

## v21.10.6 — D3: opravy nálezů auditu K6 (#483, větev claude/d3-k6-opravy)

Opravná dávka nad `test` = v21.10.5 (7fac477), podklad `podklady/K6_AUDIT_21_10.md` (větev `claude/k6-kolo`),
oddíly „Nálezy — opravit bez J. V.“ a „Co testy nehlídají“. Každá oprava má test s pojistkou (před opravou
selže, po ní projde — v commitu).

- **K6-K1 (střední):** objednaný **vlastní příplatek** (klíč `vlastni:N`) server odmítal s 400 „neplatný nebo
  zdvojený klíč“ a celé uložení zakázky propadlo (SoD se přitom vytiskla). Tvar klíče teď pustí přesně
  `vlastni:<číslo>`; jiný tvar s dvojtečkou dál ne. Test celé cesty klient (karta SoD, `objNastav`) → server.
- **K6-S1, K6-S3:** objekt v `objednane.klice[]` / `varianta` / `datum` shodil uložení na HTTP 500 (i obnovu);
  `varianta` jako pole prošla a skryla prodej z exportu. Nová `objTvarPlatny` na začátku `objKontrola`
  → 400 „Objednané příplatky mají neplatný tvar“; `objOtisk` objekt přes `String` nepřevádí. V obnově se
  taková zakázka přeskočí s důvodem, ostatní se obnoví.
- **K6-S4:** server ukládá `objednane` jen z polí `varianta, klice, datum, kdo, kdy` (cizí pole ani
  `"__proto__"` z JSON se neuloží), i v obnově; prázdný záznam smaže.
- **K5-S2:** shodné příchozí a uložené `pdDealId` (i neplatné) projde beze změny — uložení jiné části zakázky
  už neblokuje (jak sliboval komentář).
- **K6-S6:** výjimka u jedné zakázky v hromadném exportu pro controlling ji zapíše mezi přeskočené, export
  nespadne na 500.
- **K6-K6:** název objednaného příplatku ve SoD na jeden řádek (`\s+` → mezera).
- **K6-K8:** XLSX (`xlsxEsc`) vynechá řídicí znaky, které XML nepovoluje (jako `XML_RIDICI` u Wordu).
- **K6-W1:** `kokpit-koordinace/kontrola.py` odmítne jakýkoli `<` v datech kokpitu (`</ScRiPt>` v jakékoli
  velikosti písmen, `<!--`); SKILL.md: `<` se zapisuje jako `<`.
- **K6-W2:** `nastroje/kontrola_udaju.py` čte i `podklady/` a `.claude/`; jediný nový výskyt (technická adresa
  noreply v řádku Co-Authored-By) v povoleném seznamu s důvodem.
- **K6-W3:** `vyrob_sablony.js --sod-real-v4` vkládá `<w:ind>` podle pořadí prvků `w:pPr` (za `pStyle`,
  před `jc`/`rPr`), ne před `pStyle`. Už vyrobené soubory v4 je třeba vyrobit znovu.
- **K6-W4, K5-W4, K5-W7:** `nastroje/test_sloucene_vetve.sh` — diakritika v C.UTF-8, větev shodná s tagem
  a větev „-x“, nečíselný čas commitu i odpovědi API. Mutanty z auditu (dřív 51/0) teď chycené.
- **O13 (návrh odstranit obal `trStavSeZavorkou`):** obal **ponechán** — není nadbytečný: u „(…{{SYMBOL}})“
  (závorka až za symbolem) aplikace úsek nechá česky, obal ho přeloží. Test to hlídá. Rozšířit aplikaci → #485.
- Zapsáno, neopraveno: K6-K5, K6-K9 (karta SoD — #484). Nedělat (J. V.): K6-S2, K6-K3, K6-K4, K6-K2, K6-S5,
  K6-S7, K6-K7, K6-W5, K6-W6, K5-W3/W5/K2/S3/S4/K4; N46 beze změny.
- Testy s pojistkou: `netlify/test_prava.mjs` 8 FAIL → 0; `src/test_objednane.js` 4 FAIL → 42/0;
  `src/test_controlling.js` 1 → 200/0; `netlify/test_controlling.mjs` 1 → 54/0; `src/test_sod.js` 1 → 60/0;
  `src/test_cenik_xlsx.js` 2 → 0; nové `src/test_kokpit_kontrola.js` 2 → 5/0 a `src/test_kontrola_udaju.js`
  2 → 5/0; `src/test_sod_real_v4.js` 1 → 20/0; `nastroje/test_sloucene_vetve.sh` mutanty 2/3/1/1 ✗ → 59/0;
  `src/test_sablona_proj_v7_preklad.js` 18/0 (obal vyřazený → FAIL).
- Cílené mutace: server „k6-“ **9/9**, „k5-s2“ **1/1**, upravená „#447 C6: kdo zapsal…“ **1/1**; jádro „k6-“ **4/4**,
  „O13/D3“ **1/1** — **16/16, 0 přeživších**. `--kontrola` server 763, jádro 422 úseků (JADRA + `xlsx.js`).

## v21.10.5 — Integrace do test (koordinace 21. 10. 2026)

v21.10.5 = O12 (#474 průvodce šablon — jazykové verze k platné češtině) + S11 (šablona SoD realizace v4, nástroj
`--sod-real-v4`) + C5 + C6 (#447 controlling: export v2, objednané příplatky u SoD, krycí list, export prodané zakázky)
+ O13 (nízké nálezy K5: S1, K1 + K3, W1, W2; „(DPZ)*" v jazykové verzi) + zápis K5 (#473). Integrace `claude/integrace-16-10`.

**Celé kolo K6 nad 7fac477 (v21.10.5 = test, 21. 10. 2026; dávka K6, koordinace „ŘÍDÍCÍ 21.10 noc 2“, větev claude/k6-kolo, #475) — VŠE ZELENÉ, ŽÁDNÁ PŘEŽIVŠÍ MUTACE:**
build OK; sady **296 prošlo / 0 selhalo / 6 přeskočeno** (`test.js` + 5 harnessů bez `KNG_PODKLADY`);
mutace jádra **417/417** (otisky souhlasí); mutace serveru **753/753**, 0 chybně zadaných (64 částí po
souborech ve 3 `git worktree`, úplnost ověřena po názvech, nic nepřerušeno); statické **4/4** (W2 51/0).
Kód aplikace ani verze se neměnily. Prázdné testy: žádné.
- **Bezpečnostní audit `7652bb9..7fac477`:** `podklady/K6_AUDIT_21_10.md` — 0 kritických, 0 vysokých,
  1 střední (K6-K1 objednaný vlastní příplatek `vlastni:N` server odmítne → uložení selže, SoD se vytiskne),
  9 nízkých (mj. K6-S1 objekt v `objednane` → HTTP 500, K6-S2 „vrácení“ podpisu SoD obchodníkem, K6-S3
  `varianta` jako pole skryje prodej z exportu, K6-W1 `</ScRiPt>` v datech kokpitu, K6-W2 kontrola osobních
  údajů nečte `podklady/` a `.claude/`), 12 informativních. Opravy K5 z O13 drží; K5-S2, K5-W4, K5-W7
  neopraveny. Regrese K4/K5: žádná.

- Kolo `--bez-mutaci` nad dda2abc: **296 prošlo / 0 selhalo / 6 přeskočeno** (test.js + 5 harnessů bez KNG_PODKLADY),
  statické 4/4 — VŠE ZELENÉ.
- Cílené mutace: server „#447 C" **40/40**, „k5-" **3/3**; jádro „#474" **8/8**, „O13:" **3/3** — 0 přeživších.
  `--kontrola` jádro 417 úseků, server 753 úseků.
- Celé kolo s mutacemi nad v21.10.4 (K5, #473): sady 294/0/6, jádro 406/406, server 734/734, audit 0/0/0/5 nízkých/10 info.

## v21.10.5 — O12: jazykové verze šablony k už platné češtině (#474, větev claude/o12-sablony-jazyky)

Chyba J. V. 21. 10. 2026 (screenshot): SoD REALIZACE (OCK) má platnou češtinu v2; průvodce spuštěný znovu se
stejným českým souborem a vlastními EN/DE/FR skončil hláškou „Tahle šablona už je zveřejněná jako platná verze 2 –
není co zveřejňovat." a nezveřejnil nic. Totéž u SoD PROJEKČNÍ PRÁCE (v3). Nad `claude/integrace-16-10` 7ce01b3.

- **Opraveno:** když je nahraný český soubor shodný s platnou češtinou (stejný otisk), průvodce češtinu znovu
  nezveřejňuje a zveřejní jen zaškrtnuté jazykové verze se zdrojem = platná čeština („vlastní soubor / vyrobeno
  … k české verzi N"). Záhlaví, krok Kontrola, text kroku 3 a potvrzení to říkají; tlačítko zní „Zveřejnit
  jazykové verze k platné češtině vN: EN + DE + FR", bez vybraného jazyka je zakázané s vysvětlením.
- Výsledek „Hotovo (k platné češtině vN): …" vypíše jazyky i chyby po jazycích; chyba jednoho jazyka nezastaví
  ostatní. Když se nepovede žádný, průvodce zůstane otevřený.
- Ověřeno: „Nahrát doladěný soubor" u jazyka (i ve stavu „chybí") v detailu dokumentu funguje — beze změny.
- Server beze změny (jeho kontrola stejného souboru je správná). Nové `sablonaCestinaShodna` a `sablonaAbNaB64`
  v `src/sablony_online.js` (převod base64 sdílí i `onlineSablonaZverejni`).
- Testy: `src/test_sablony_online.js` +22 (průvodce ve vm se zástupným serverem); mutace jádra „#474" 8
  (`ui/sablony_sprava_ui.js` nově mezi soubory mutačního běhu).

## v21.10.5 — S11: šablona Smlouvy o dílo – realizace v4 CZ/EN/DE/FR (#447 C6, větev claude/s11-sod-realizace-v4)

Kód aplikace beze změny — jen nástroj šablon, test a zápis. Podklad symbolů: `podklady/SOD_V4_OBJEDNANE_PRIPLATKY_21_10.md`
(větev `claude/controlling-c3`).

- **`node nastroje/vyrob_sablony.js --sod-real-v4 <složka>`** vyrobí z v3 (Disk, Sablony) `Sablona_SOD_REALIZACE_v4.docx`:
  v čl. V za odrážku „{{CENA_BEZ_DPH}} (bez DPH)" (celková cena díla) tři **samostatné odstavce** (ne tabulka) „z toho
  cena díla dle cenové nabídky č. {{CISLO_NABIDKY}}: {{SOD_CENA_NABIDKY}} (bez DPH)", „objednané příplatky:" se seznamem
  {{SOD_PRIPLATKY_OBJEDNANE}} na dalším řádku a „příplatky celkem: {{SOD_PRIPLATKY_KC}} (bez DPH)". Bez objednaných
  příplatků je aplikace (C6) odstraní celé — smlouva je pak stejná jako s v3. v3 nemá v článku o ceně slevu ani DPH
  v Kč, nic se nepřesouvá.
- **Jazykové verze z revidovaných v3:** EN/DE/FR v3 na Disku (21. 10.) mají revidované znění, odlišné od slovníků
  `preklad_sod.js` (99 odstavců v EN). v4 EN/DE/FR proto vznikají vložením přeloženého bloku do nich (mimo blok beze
  změny); bez nich záložně překlad slovníky v3 + nové záznamy `SOD_REAL_V4_PREKLAD`.
- Ověření: v4 proti v3 +3 −0 symboly, EN/DE/FR proti CZ v4 +0 −0, `sablonaObsahVady` prázdné, XML bez vad, jazyk
  cz/en/de/fr, base64 ≤ 0,5 MB. Test `src/test_sod_real_v4.js` 17/0 (před úpravou nástroje 0/1).
- **Nahrání na web až s kódem C6** (test po sloučení C6 do test, main s C6 v main), všechny čtyři jazyky najednou —
  postup v `podklady/SABLONA_SOD_REALIZACE_V4_21_10.md`.

## v21.10.5 — C6: Objednané příplatky u smlouvy o dílo (#447, větev claude/controlling-c3)

Rozhodnutí J. V. 21. 10. 2026 ~13:00 a odpovědi Q1–Q3 (~13:35). Build bez zvýšení verze.

- **Krycí list OCK → Smlouva o dílo → „Objednané příplatky"**: obchodník zaškrtne, které příplatky z odeslané
  (zamčené) nabídky zákazník objednal, a datum prodeje (výchozí = datum podpisu smlouvy z krycího listu, jinak
  dnešek). Záznam `zak.objednane` leží v zakázce **mimo zámek** — odeslaná nabídka se nemění (`src/objednane.js`).
- **Smlouva o dílo realizace (CZ/EN/DE/FR):** cena díla = cena nabídky po slevě + objednané příplatky v ceně
  z nabídky (**bez slevy**, v eurech po položkách nahoru), **DPH z celku**; `{{CENA_BEZ_DPH}}`, `{{DPH_KC}}`,
  `{{CENA_S_DPH}}` = celková cena díla. Nové symboly `{{SOD_CENA_NABIDKY}}`, `{{SOD_PRIPLATKY_OBJEDNANE}}`,
  `{{SOD_PRIPLATKY_KC}}` (bez objednaných příplatků prázdné a jejich odstavce zmizí). Šablonu v4 vyrobí šablonová
  dávka — kam symboly patří: `podklady/SOD_V4_OBJEDNANE_PRIPLATKY_21_10.md`. Starší šablony dostanou správnou
  celkovou cenu, jen bez rozpisu. Splátky jsou v % — přepočtou se samy.
- **Krycí list:** nové pole „Objednané příplatky" vedle „Příplatky v nabídce" (verze BO i technická data).
- **Export pro controlling:** list Řádky = základ + objednané příplatky (sloupec **„Objednáno dodatečně"**), Popis
  nese datum prodeje; hromadný export volitelně **podle data prodeje** (`podle=prodej`) místo data zamčení.
- **Pravidla (server, `objKontrola` v `lib/zakazka_kontrola.mjs`):** jen příplatek nabídnutý v zamčené variantě
  (zmrazený výsledek, mimo vynechané), datum platné a ne v budoucnosti; zapisuje obchodník, který zakázku založil,
  vedoucí a administrátor; **po podpisu SoD** (ručně vyplněné Datum podpisu smlouvy v krycím listu ≤ dnes, podle
  uložené verze) mění už **jen administrátor**; kdo/kdy píše server z relace.
- Testy: nová `src/test_objednane.js` 36/0, `src/test_sod.js` 58/0 (+8), `src/test_controlling.js` 188/0,
  `netlify/test_controlling.mjs` 53/0 (+2), `test_prava` 907/0 (+13), `overit_controlling.mjs` 48/0 (+4), mutace
  „#447 C6" (11). Pojistka: bez kódu C6 nové sady spadnou / selžou (doloženo v commitech).

---

## v21.10.5 — C5: Controlling: export předkalkulace verze 2 — Řádky jen v ceně nabídky, příplatky zvlášť (#447, větev claude/controlling-c3)

Rozhodnutí J. V. 21. 10. 2026 ~12:50 nad ukázkovým XLSX (předala koordinace). Nad v21.10.4 (integrace 7652bb9 sloučena
do větve), build bez zvýšení verze. Struktura souboru **verze 2** (`CTRL_EXPORT_VERZE`), jednotlivý i hromadný export.

- **List Řádky nese JEN náklady v ceně nabídky** — kontingenční tabulka nad Řádky bez filtru sedí na náklad
  základní ceny nabídky. **Příplatky nabídnuté jako volba** (mimo cenu) jsou na novém listu **„Příplatky – volby"**
  se stejnými sloupci. Pořadí listů: Řádky, Příplatky – volby, Kapitoly, Popis. Kapitoly beze změny (ze základu,
  sloupec „Náklad příplatků – volby" zůstává). Popis vysvětluje oba listy.
- **Nové sloupce v Řádcích (i v Příplatcích):** „Řídící varianta" (ano/ne) a „Výsledek" (zmrazený / přepočtený
  dnešním výpočtem — nabídky zamčené před 15. 9. 2026 bez zmrazeného výsledku).
- **Hromadný export bere řídící zamčenou variantu, jinak poslední zamčenou v období** (`ctrlHromadnyVarianta`) —
  zakázka, kde je zamčená jen neřídící varianta, už z exportu nevypadne; sloupec „Řídící varianta" = ne. Jednotlivý
  export (Nastavení, Přehled) dál jen řídící.
- **CSV = list Řádky** (jen v ceně nabídky); příplatky-volby v CSV vynechány (model umí i druhé CSV —
  `ctrlExportCsv(…, CTRL_LIST_PRIPLATKY)` — tlačítko přidáme, bude-li potřeba).
- Sloupec „V nabídce" se NEdělá; evidence příplatků dodatečně objednaných zákazníkem čeká na J. V.
- Testy: `src/test_controlling.js` 188/0 (+9: listy, součet Řádků = náklad nabídky, sloupce, verze 2, CSV příplatků,
  přepočtený výsledek, výběr varianty), `netlify/test_controlling.mjs` 51/0 (+2: zamčená neřídící varianta v hromadném
  exportu), `overit_controlling.mjs` 44/0 (listy v2), mutace „#447 C5" (5) + upravené úseky C2/C3. Pojistka: proti kódu
  před C5 selžou 3 modelové (sada pak spadne) a 3 serverové testy.

## v21.10.5 — O13: opravy nálezů auditu K5 bez rozhodnutí J. V. (větev claude/o13-k5-nalezy)

Nad `claude/integrace-16-10` f4298f9 (v21.10.4). Nálezy z `podklady/K5_AUDIT_21_10.md` (větev `claude/k5-kolo`)
označené „opravit bez J. V.". Číslo verze může koordinace při slučování přečíslovat; K5-W3 se nedělá (čeká na J. V.).

- **K5-S1 — `pdDealId` jako objekt už neshodí uložení zakázky na HTTP 500:** `ctrlPdDealIdNorm` pustí jen text
  nebo číslo, objekt / pole / logická hodnota → **400** s českou zprávou „Pipedrive deal id musí být kladné celé
  číslo…". Týká se i obnovy (stejná kontrola, už bez výjimky uprostřed dávky); neplatná uložená hodnota (i objekt)
  se dál bere jako prázdná.
- **K5-K1 — CSV pro controlling: ochrana proti vzorcům i u „+ " / „- ":** controlling má vlastní přísnější buňku
  (`ctrlCsvBunka`) — apostrof dostane každý text začínající `=`, `+`, `-`, `@`, tabulátorem nebo CR (dřív prošly
  „+ 1+1", „- 2+3", „+⇥HYPERLINK(…)"). Čísla včetně záporných částek zůstávají čísly bez uvozovek. Globální
  `csvBunka` (CSV překladů s odrážkami „- položka") beze změny. Tím odpadla i záložní cesta bez ochrany (K5-K3).
- **K5-W1 — kokpit koordinace:** popisek odkazu (`kratko`) se po dekódování jména větve / tagu / souboru escapuje
  a vadné `%E0` už kokpit neshodí; vzhled beze změny (`.claude/skills/kokpit-koordinace/kokpit_sablona.html`).
- **K5-W2 — mazání sloučených větví (W2):** jméno větve jde do dotazu `activity?ref=` URL-kódované po segmentech
  (`uri_segmenty`, jako `encodeURIComponent`, „/" zůstává) — „a&ref=…" už nezdvojí `ref` a „h#x" se neusekne.
- **Jazyková verze: nadpis „CENA ZA DOKUMENTACI PRO POVOLENÍ ZÁMĚRU (DPZ)*" v EN/DE/FR:** „Vyrobit jazykovou
  verzi" (`docxPrelozUseky`) ho nechávala česky — koncová „)" před symbolem `{{PROJ_DPZ_HVEZDICKA_ZNACKA}}` spadla
  mimo překládané jádro. Oprava závorky z nástroje šablon (S10, `trStavSeZavorkou`) přenesena do aplikace; obal
  v nástroji je teď nadbytečný (ponechán, neškodný).
- Testy s pojistkou: `src/test_controlling.js` (+10), `netlify/test_prava.mjs` (+2), `overit_kokpit.mjs` (+3),
  `nastroje/test_sloucene_vetve.sh` (+3), `src/test_sablona_proj_v7_preklad.js` (EN/DE/FR bez obalu). Mutace:
  `netlify/mutace.mjs` K5-K1 ×2, K5-S1 (+ upravená „#447 C2: CSV bez ochrany"), `mutace_jadro.mjs` O13 ×3.

---

## v21.10.4 — C3 + C4: Controlling: hromadný export za období, export z Přehledu, Pipedrive deal id (#447, větev claude/controlling-c3)

**Celé kolo K5 nad 7652bb9 (v21.10.4, 21. 10. 2026; dávka K5, koordinace „ŘÍDÍCÍ 21.10“, větev claude/k5-kolo, #473) — VŠE ZELENÉ, ŽÁDNÁ PŘEŽIVŠÍ MUTACE:**
build OK; sady **294 prošlo / 0 selhalo / 6 přeskočeno** (`test.js` + 5 harnessů bez `KNG_PODKLADY`);
mutace jádra **406/406**, otisky obou jader po běhu souhlasí; mutace serveru **734/734**, 0 chybně
zadaných; statické kontroly **4/4** (W2 48/0). Kód aplikace ani verze se neměnily. Prázdné testy: žádné.
- **Průběh:** server po 63 částech filtrem podle souboru ve čtyřech `git worktree` nad týmž SHA; strop
  úlohy přerušil 2 rozběhnuté části (`vyjimky.js`, `program_ui.js` — SIGTERM, soubor vrácen, opakováno
  celé); úplnost ověřena po názvech proti zadání (734 unikátních mutací). Stromy po každé části čisté.
- **Bezpečnostní audit `b6f49a7..7652bb9`:** `podklady/K5_AUDIT_21_10.md` — 0 kritických, 0 vysokých,
  0 středních, 5 nízkých (K5-S1 `pdDealId` jako objekt → HTTP 500 při uložení zakázky; K5-K1 CSV
  controllingu propustí `+ `/`- ` bez apostrofu; K5-W1 kokpit koordinace vkládá dekódované jméno větve
  bez escapu; K5-W2 W2 nekóduje jméno větve v dotazu na API; K5-W3 zbytek K4-N2 bez času z API),
  10 informativních. Regrese K4: žádná — 19 opraveno, K4-N17 ponecháno (J. V.), K4-N20 mimo repo.
  Rozhodnutí J. V. chtějí K5-W3, K5-K2, K5-S3, K5-S4, K5-K4, K5-W6; ostatní jdou opravit bez něj.

Rozhodnutí J. V. 21. 10. 2026 (dialog s koordinací), body 1, 2 a 4. Nad `claude/integrace-16-10` 2cb9d2b (v21.10.2),
build bez zvýšení verze (`KNG_NEZVYSOVAT_VERZI=1`).

- **Tlačítko „Export pro controlling" v Přehledu cenových nabídek** (bod 1): u zamčené řídící varianty otevřené
  zakázky v seznamu variant, jen administrátor online (v rolovém náhledu se nekreslí). Stáhne týž XLSX jako
  Nastavení → Controlling → Export předkalkulace; mapování se dotáhne ze serveru, chyba jde do dialogu.
- **Hromadný export za období na serveru** (bod 2): nové `GET /api/controlling/export?od=&do=&oblast=&rada=`
  (`netlify/functions/controlling_export.mjs`), **jen administrátor** (server, matice `test_prava`). Výběr podle
  **dne zamčení (odeslání) v českém čase**, filtr **OCK / PROJ / obojí** a **číselná řada ČR / ZAHR / obojí**; jen
  zamčené řídící varianty, částky ze zmrazeného výsledku tisku, mapování = platná uložená verze. Prohlížeč z odpovědi
  složí **týž sešit** (Řádky, Kapitoly, Popis — stejné sloupce, víc zakázek) nebo CSV; Popis nese období, filtry,
  seznam zakázek (zmrazený / přepočtený výsledek) a **přeskočené zakázky s důvodem**. Ovládání v Nastavení →
  Controlling → Export předkalkulace → „Hromadně za období" (výchozí období = tento měsíc).
- **Protokol exportů:** každý hromadný export se zapíše (kdo z relace, kdy, období, oblast, řada, počet zakázek
  a řádků; posledních 200 v `program/controlling_exporty`), posledních 10 je vidět pod formulářem.
- **Meze:** období nejvýš 400 dní, nejvýš 600 zakázek k přečtení, 150 zakázek v souboru a 5 MB odpovědi — při
  překročení **413 s výzvou zúžit období**, nikdy potichu oříznutý soubor (`CTRL_HROMADNY`, `BEZPECNOST_MEZE.md`).
- **Nastavení controllingu dál bez hesla správce** (bod 4) — beze změny.
- **Sloupec „V nabídce" u příplatků (bod 3) se NEDĚLÁ** — čeká na rozhodnutí J. V.; text sloupce „V základní ceně"
  je nově na jednom místě (`ctrlVZakladuText`), kam se rozhodnutí doplní.
- **C4 — Pipedrive deal id u zakázky** (bod 5): `zak.pdDealId` (kladné celé číslo) zadává a opravuje **jen
  administrátor** — pole v Nastavení → Controlling → Export předkalkulace; **server** (`lib/zakazka_kontrola.mjs`,
  `ctrlPdDealKontrola`) odmítne změnu, zadání i smazání od jiné role (403) a neplatný tvar komukoli (400); uložení
  zakázky s nezměněným id projde každému. Duplikát zakázky deal id nepřebírá. Hodnota jde do sloupce „Pipedrive
  deal" exportu. **Automatické převzetí z propojeného dealu zatím není na co navázat** — výběr dealu z CRM
  v rozhraní chybí (`zak.pdDealId` dosud nikdo nezapisoval); až vznikne, zapíše totéž pole.
- Testy C4: `src/test_controlling.js` +9 (179), `test_prava` +8 (883), `overit_controlling.mjs` +2 (44), mutace
  „#447 C4" (4). Pojistka: bez kódu C4 šest serverových testů selže (obchodník id zadá/opraví/smaže, tvar projde).
- Testy: `src/test_controlling.js` 170 (+24: filtr, den v Praze, předvýběr, výběr zakázky, oblast, sešit za období,
  CSV), `netlify/test_controlling.mjs` 50 (+22: práva, období, řada, oblast, přeskočené, protokol, strop 413),
  `test_prava` +2 řádky matice, `overit_controlling.mjs` 42 (+12: tlačítko v Přehledu jen admin a jen u zamčené
  řídící, stažení, hromadný XLSX/CSV, protokol, neplatné období se nepošle), mutace „#447 C3" (13).
  Pojistka: před opravou model padal (funkce neexistovaly), serverová sada nenašla funkci, harness neviděl tlačítko.

---


---

## v21.10.3 — O11: rozhodnutí J. V. k auditu K4 — cena výjezdu PROJ, retence záloh; #451 měď (větev claude/o11-k4-n4-n13)

Dávka O11 (koordinace 21. 10. 2026) nad `claude/integrace-16-10` 2cb9d2b (v21.10.2), větev `claude/o11-k4-n4-n13`.
Build bez zvýšení verze (`KNG_NEZVYSOVAT_VERZI=1`). Podklad `podklady/K4_AUDIT_20_10.md`, rozhodnutí J. V. 21. 10. 2026.
Každá oprava má test s pojistkou (před opravou selže, po ní projde) a mutace „O11“.

- **#470 (K4-N4) — cenu výjezdu technika v kalkulaci PROJ přepisuje jen role s právem vidět náklady.** Pole
  „Cena 1 výjezdu technika“ (`PJ.vyjezdKcPrepis`) se kreslí jen s `sloupce.naklad`; obchodník vidí účinnou cenu
  jako text a zaškrtávátko „Akce mimo Prahu“ smí dál. Server (B112) cenu výjezdu hlídá jako ostatní přepisy PROJ —
  obchodník ji ručním požadavkem nezmění, nevloží ani nesmaže (403). Kontrola tvaru čísla (B135): „100,5“ → 400
  při uložení a v prohlížeči upozornění místo tichého 0; nečitelný vstup v poli hodnotu nezmění a ohlásí se.
- **#471 (K4-N13) — retence nočních záloh stojí, dokud úbytek dat nepotvrdí správce.** Po poklesu otisku pod 50 %
  dřív stála jen jednu noc; teď drží, dokud správce v Nastavení → Databáze nestiskne „Úbytek byl záměrný“ (dotaz +
  heslo správce, `POST /api/zaloha_vynuceno { akce: 'retence-potvrdit' }`), nejdéle 30 dní. Potvrzené varování zhasne.
- **#472 (K4-N17)** — beze změny (J. V. ponechal), uzavřeno v roadmapě.
- **#451 — příplatek za střechu v mědi podle ručně přepsané plochy zastřešení** (rozhodnutí J. V. 21. 10. 2026,
  varianta A). Je-li řádek ZASTŘEŠENÍ ŠACHTY (EXT) v nabídce s ručním množstvím (platné číslo ≠ 0), bere PŘÍPLATEK ZA
  STŘECHU V MĚDI (EXT) tuto plochu místo vypočtené; stříška nad nejvyšším můstkem je v ní už obsažená (nic se
  nepřičítá). Prázdný nebo nečitelný přepis = vypočtená plocha, vlastní ruční množství mědi má přednost, vyřazené
  zastřešení = bez mědi (K29-N1), zamčené varianty beze změny (zmrazený výsledek). `src/engine.js`, test
  `src/test_mustky.js` (oba modely, pojistka 4 FAIL), mutace „#451“ (3) a upravená „#356: příplatek za měď…“.
- Oprava během dávky: nový řádek s heslem v `zaloha_vynuceno.mjs` zdvojil hledaný úsek mutace O7 K3-N1 — přepsán
  jinak, ať zadání mutací sedí.

---

## v21.10.3 — O10: zmrazení kapitol IV.–VI. a doložek nabídky OCK při zamčení varianty (větev claude/o10-k4n1-zmrazeni)

Dávka O10 (koordinace 21. 10. 2026) nad `claude/integrace-16-10` (test = ac26027, v21.10.2). Rozhodnutí J. V.
21. 10. 2026 k auditu K4: K4-N1 varianta (a) — zmrazit. Build bez zvýšení verze (`KNG_NEZVYSOVAT_VERZI=1`).

- **#469 (K4-N1) — dotisk odeslané nabídky OCK nese kapitoly a doložky z doby odeslání.** Při prvním zamčení
  varianty `kryciZmrazPodminky` (`src/kryci.js`) uloží vedle vět kalendáře i snímek kapitol
  `data.kryci.zmrazenoPodminky.kapitoly` (`firmaKapitolySnimek`, `src/firma.js`): syrový text NEPRÁZDNÝCH polí
  kapitol IV.–VI. a doložek ve všech jazycích + název firmy pro `{FIRMA}` (výchozí texty asi 8 kB; strop zakázky
  4 MB, K4-N18). `nabidkaData` (`src/nabidka.js`, `nabidkaKapitolyFirma`) u zamčené varianty se snímkem bere
  kapitoly i jazykové symboly `{{FIRMA_NAB_*_EN/DE/FR}}` ze snímku; `{TERMIN}` se dosazuje dál z termínu zakázky.
  Nezamčená varianta (i klon odeslané) = aktuální Firma; varianta zamčená před O10 (bez snímku) tiskne aktuální
  Firmu jako dosud — nic se zpětně nepřepočítává. Server snímek hlídá obecným porovnáním dat zámku: změna, smazání
  i dopsání snímku do zamčené varianty → 409 (nové testy v `netlify/test_prava.mjs`). `BEZPECNOST_MEZE.md` (K3-N15)
  upraven na nový stav.
- **Testy:** `src/test_o10_kapitoly.js` (30 kontrol) — pojistka: bez zápisu a čtení snímku 11 selhání, s opravou 0;
  `netlify/test_prava.mjs` +4 (O10) — pojistka: porovnání zámku bez `zmrazenoPodminky` → 3 selhání (dřív to
  nechytil žádný test). Mutace „O10“: 1 v `mutace_jadro.mjs` (kryci.js), 7 v `netlify/mutace.mjs` (zamek.js,
  nabidka.js, firma.js; `test_o10_kapitoly.js` přidán do SADY).

## v21.10.2 — O9: opravy kódu aplikace z auditu K4 bez rozhodnutí J. V. (větev claude/o8-k4-nalezy)

Dávka O9 (noční koordinace 21. 10. 2026) nad `claude/integrace-16-10` 12b41b0 (v20.10.8). Build bez zvýšení
verze (`KNG_NEZVYSOVAT_VERZI=1`), číslo přidělí sloučení. Audit `podklady/K4_AUDIT_20_10.md` (`claude/k4-kolo` 5113d0a).
Každá oprava má test s pojistkou (před opravou selže, po ní projde) a mutace „O9“.

- **#460 (K4-N1, K4-N5 — texty mezí).** `BEZPECNOST_MEZE.md` oddíl K3-N15 tvrdil, že odeslané nabídky změna Firmy
  nezasáhne — kapitoly IV.–VI. a doložky OCK se ale při zamčení nezmrazují (dotisk je bere z aktuální Firmy);
  opraveno na skutečný stav, zmrazení kapitol rozhodne J. V. Oddíl #151 N1 (limit otisků) popisuje opravu K4-N5.
- **#461 (K4-N5) — limit vynucených otisků bez souběhu.** `porizVynuceny` (`netlify/lib/zalohovani.mjs`): v instanci
  pod `vyhradne` kontrola limitu a zápis rezervace `vynucene-rezervace/<slot>~<náhoda>` PŘED pořízením otisku
  (rezervace se počítá jako otisk, se svým otiskem jako jeden slot); druhá kontrola bez vlastní rezervace — cizí
  rezervace jiné instance → vlastní smazat a 429 (fail-closed); po otisku se rezervace smaže, starší 24 h se uklidí.
  Pojistka: 5 souběžných požadavků před opravou 5× 200, po ní 1× 200 + 4× 429.
- **#462 (K4-N6)** — šablona nabídky PROJ v7 (`{{PROJ_DPZ_UVOD}}` / `{{PROJ_TITUL_CINNOSTI}}`) bez bloků
  `BLOK_STUDIE_*` ze seznamu k odstranění → dokument nevznikne s hláškou o šabloně nabídky (`src/docxgen.js`).
- **#463 (K4-N7)** — „Zapsat výchozí hodnoty“ zveřejní jen platební podmínky: `firmaJenPodminky` (`src/firma.js`) —
  liší-li se místní Firma od online kopie i jinde, odejde online kopie s novými podmínkami a ostatní rozdíly zůstanou
  místně (hláška je vyjmenuje). Zvolena varianta bez nového dialogu (J. V. U1: „zapisuj je rovnou stiskem“; dotaz by
  stisk zase zdržel a na stav Firmy se admin dívá ve Firmě). Bez online kopie jako dosud.
- **#464 (K4-N12, K4-N14)** — `/api/zaloha_vynuceno` bere pole těla jen jako text/číslo (objekt s `toString` dřív
  500 → teď 400 / běžná odpověď); záznam kopie na Disk odemkne retenci jen ke kopii jednoho ze 7 nejnovějších nočních
  otisků (z klíčů úložiště, ne z hodin — žádná časovaná bomba v testech).
- **#465 (K4-N15)** — automatika po přihlášení správce kopii na Disk nepořizuje a na heslo se neptá, jen připomene
  tlačítko; `posledni_kopie.json` se zapíše až po přijetí záznamu serverem (`src/ui/online_ui.js`).
- **#466 (K4-N16)** — okno hesla správce po obnově běží od ZADÁNÍ hesla; obnova delší než okno heslo neuloží.
- **#467 (K4-N18)** — 413 u zakázky nad 4 MB rozepíše velikost (přílohy a fotky / zmrazené údaje odeslaných variant
  / ostatní) a poradí podle největší části (`zakazkaVelikostHlaska`); tělo do 2× stropu se kvůli tomu přečte.
- **#468 (K4-N21)** — kokpit koordinace: třídy z dat jen z povoleného seznamu, čísla jen jako čísla; nový
  prohlížečový test `overit_kokpit.mjs` (stará šablona 5 ✕, XSS se spustil; nová 9/0).
- **Testy a pojistky:** `netlify/test_zalohy.mjs` 130 → 146 (před opravou 135/11; +1 souběh porizVynuceny = 147), `netlify/test_prava.mjs` +3
  (před 2 FAIL), nový `src/test_o9_k4.js` 10 (před opravou 5 FAIL: K4-N6 2, K4-N7 3), `src/test_zobrazeni_heslo_okno.js` +2
  (před 2 FAIL), `src/test_o7_kopie_klient.js` +2 (před 1 FAIL), `overit_online.mjs` (před 4 ✗, po 268/0),
  `overit_podminky_zverejnit.mjs` (před 3 ✗, po 35/0), `overit_kokpit.mjs` 9.
- **Mutace:** server +14 „O9“, jádro +3 „O9“; úseky starších mutací (#151 N1, K3-N8 ×2, K3-N1 ×2, K3-N4 ×3, jádro
  K3-N3 ×2) přepsané na nový kód (`--kontrola` server 682, jádro 402 úseků — vše právě jednou). Cílené běhy: jádro
  „O9“ 3/3, „K3-N3“ 3/3; server „O9“ 14/14, „K3-N1“ 26/26, „K3-N4“ 7/7, „#151 N1“ 5/5, „K3-N8“ 3/3. Při prvním běhu
  přežily 4 mutanty (dvojí kontrola po K4-N5/N14 je udělala ekvivalentními; „bez řazení v instanci“ test souběhu
  nevynutil) — kód zjednodušen, úseky přesměrovány, přidán test souběhu přímo nad `porizVynuceny` s bariérou.
- **Kolo `--bez-mutaci`:** sady 288 prošlo / 0 selhalo / 6 přeskočeno (firemní podklady); statické 3/4 —
  **kontrola verze selže záměrně**: commity jsou z 21. 10., `verze.txt` zůstává 20.10.8 (verzi přidělí sloučení,
  v21.10.2).
- **Příručka:** „Co je nového v dávce O9“ (admin: Zapsat výchozí hodnoty, kopie na Disk po kliknutí, hláška 413) —
  při sloučení přejmenovat na číslo verze.
- **Nedělá se (rozhodne J. V.):** zmrazení kapitol a doložek OCK (K4-N1), kdo smí přepsat výjezd (K4-N4), retence
  do potvrzení (K4-N13), termín starého tvaru výjimky (K4-N17), Rulesets (K4-N20).

---

## v21.10.1 — S10: nástroj šablon překládá nadpis „CENA ZA … (DPZ)*“ a šablona PROJ v8 (větev claude/s10-sablona-proj-v7)

- `nastroje/vyrob_sablony.js` (`trStavSeZavorkou`, `prelozSablonu`): překlad úseku se závorkou těsně před symbolem —
  nadpis „CENA ZA … (DPZ){{PROJ_DPZ_HVEZDICKA_ZNACKA}}:“ zůstával v EN/DE/FR šabloně česky. Test
  `src/test_sablona_proj_v7_preklad.js` 13/0 (před opravou selže). Kód aplikace beze změny — stejná chyba
  v `docxPrelozUseky` (aplikace, „vyrobit jazykovou verzi“) čeká na kódovou dávku.
- Šablona Wordu OVP-CN PROJ **v8** CZ + EN/DE/FR (v7 + cestovné D2): soubory mimo repozitář (sezení S10), postup
  `podklady/SABLONA_PROJ_V8_20_10.md`; ověřeno vyplnění kódem v20.10.7 v 16 kombinacích bez zbylých symbolů.

---

## v21.10.1 — C2: Controlling — obrazovka, upozornění u ceníku, export předkalkulace (#447, větev claude/controlling-navrh)

Spuštěno na pokyn J. V. předaný koordinací 20. 10. ~15:45 („C2 přes noc"). Verzi přidělí koordinace (C1 + C2 jako jedna verze).

- **Nastavení → Controlling** (jen administrátor online, J7; `src/ui/controlling_ui.js`): karty **Nákladové skupiny**
  (název, položka ManVysl, účty Helios nyní/budoucí, přímý/nepřímý, variabilní/fixní, oblast; přidat / zrušit),
  **Mapování položek** (každý klíč ceníku, pseudo-klíč i trvalá položka → skupina, filtr OCK/PROJ, „jen nezařazené",
  hledání, stažení a nahrání mapování v XLSX s náhledem změn) a **Export předkalkulace**. Změny v pracovní kopii,
  na server tlačítkem „Uložit jako novou verzi" (s poznámkou); ukládají se jen **odchylky** mapování od výchozího.
- **Upozornění u zveřejnění ceníku (J5):** karta „Platný ceník programu" ukáže trvalé položky bez skupiny a nabídne
  je rovnou zařadit a uložit; zveřejnění neblokuje.
- **Export předkalkulace jedné varianty (J9):** jen **zamčená řídící** varianta otevřené zakázky (zmrazený výsledek
  z tisku), XLSX s listy **Řádky** (32 sloupců: číslo, akce, zákazník, verze ceníku a mapování, klíč, skupina,
  účty, množství, jednotková a celková nákladová cena, prodejní cena), **Kapitoly** (součty po skupinách + souhrn
  zakázky se slevou, zaokrouhlením a marží) a **Popis**; CSV = list Řádky (středník, desetinná čárka, BOM, ochrana
  proti vzorcům). Kč bez DPH i u zahraniční řady; příplatky označené jako volby.
- Oprava modelu C1 nalezená harnessem: trvalé položky katalogu OCK leží pod `KATALOG.polozky` (dřív se hledaly
  o úroveň výš a nezařazené by se neukázaly).
- Testy: `src/test_controlling.js` 146 (export, CSV, import, odchylky), nový harness `overit_controlling.mjs` 30
  (záložka, uložení, zařazení z karty ceníku, stažený XLSX a CSV, import), mutace „#447 C2" (7).
  Pojistka: harness před opravou katalogu padal (TypeError / 0 nezařazených), testy exportu padají bez kontroly
  zámku, řídící varianty, ochrany CSV a odmítnutí klíče v importu (mutace).

---

## v21.10.1 — C1: Controlling — nákladové skupiny a mapování (#447, větev claude/controlling-navrh)

Nad `test` 5dc28d1 (v20.10.1). Návrh a rozhodnutí J. V. J1–J11: `podklady/CONTROLLING_NAVRH_20_10.md`.
Verzi přidělí koordinace při slučování.

- **Nové `src/controlling.js`** — číselník nákladových skupin (12 skupin controllingu + Režie – kalkulační
  příspěvek, Rezerva, 3 návrhové PROJ, Nezařazeno), výchozí mapování každého klíče ceníku OCK i PROJ
  podle stabilního klíče (nové od v2.9.4 zařazené: můstek → zámečníci, VSG 4.4.2 → sklo, Cetris →
  materiál, hodina cesty PROJ → cestovné), pseudo-klíče řádků bez klíče ceníku (rezervy, přirážka
  ATYP, zámečník atyp, souhrny spojovacího materiálu a lakování, doprava PROJ, trvalé a ruční
  položky), rozvrh výsledku výpočtu OCK i PROJ do skupin a souhrn po kapitolách. Mimo jádro výpočtu —
  engine se nemění, Model 1 zůstává 1:1.
- **Nové `/api/controlling`** (GET/POST jen Administrátor, verze s historií, úložiště
  `program/controlling`); záloha, kopie na Disk a obnova (s očistou) controlling nesou.
- Testy: `src/test_controlling.js` (úplnost mapování proti ceníku i jádru, součty rozvrhu = náklad
  kalkulace v Modelu 1 i 2, záznam), `netlify/test_controlling.mjs` (práva, verze, odmítnutí, záloha,
  obnova), řádky v `test_prava.mjs`, mutace „#447“ v `netlify/mutace.mjs`.
  Pojistka: bez zařazení položky (C.oplechFasadaBmKc), bez řádku rezervy a bez rozpoznání přirážky
  ATYP testy padají; bez `controlling` v záloze a bez očisty v obnově padá serverová sada.

---

## Nástroj a testy (bez nové verze aplikace) — O8: opravy nálezů K4 bez rozhodnutí J. V. (větev claude/o8-k4-nalezy)

Dávka O8 (noční koordinace 20. 10. 2026) nad `claude/integrace-16-10` 89816fe (v20.10.8). Aplikace se nemění,
verze zůstává v20.10.8. Nálezy z auditu K4 (`podklady/K4_AUDIT_20_10.md` ve větvi `claude/k4-kolo`).

- **#452 (K4-N2) — W2 nesmaže čerstvou dávkovou větev.** `nastroje/sloucene_vetve.sh` dřív bral stáří jen
  z committer date špičky, takže nová větev bez vlastního commitu nad starou špičkou `test` (nebo `test-draft`,
  integrace) byla „stará a celá v test“ a smazala se. Git čas založení ani pushe vzdálené větve nezná, proto:
  1. s `--github-repo` (workflow předává `$GITHUB_REPOSITORY` a `GH_TOKEN`) se bere **čas poslední aktivity
     větve z GitHubu** (`gh api repos/<repo>/activity?ref=refs/heads/<větev>`) — push, založení, force-push;
     mladší než `stari_hodin` → větev zůstane;
  2. bez údaje z API (lokálně, selhání, prázdná historie) se smaže jen **doložitelně sloučená práce**: špička je
     druhým rodičem merge commitu v `test` a **neleží na hlavní linii (first-parent)** `main`, `test`, `test-draft`
     ani `claude/integrace-*`. Čerstvá větev nad test/integrací ukazuje na commit z jejich hlavní linie → zůstane,
     i když je ten commit zároveň druhým rodičem sloučení integrace. Větev sloučená převinutím (fast-forward) se od
     čerstvé odlišit nedá → zůstane s důvodem „stáří nelze doložit“. Zbylá mez bez API: větev založená přesně na
     špičce jiné, už mergem sloučené dávkové větve.
  Nad skutečným repem bez API (20. 10. noc): kandidátů 25 → 20; 5 větví (3 na hlavní linii test, 2 nesloučené
  mergem) je nově „stáří nelze doložit“ — s API ve workflow se rozhodnou podle času pushe.
- **#453 (K4-N3, s ním K4-N9) — mazání s `--force-with-lease`.** `git push --force-with-lease=refs/heads/<v>:<sha
  z fetch> origin --delete refs/heads/<v>`: pushne-li dávka do větve mezi načtením a smazáním, smazání se odmítne,
  větev i nový commit zůstanou, souhrn má oddíl „Smazání selhalo“ s vysvětlením, kód 1. Plné jméno ref.
  Nečitelná špička nebo čas commitu → větev vynechaná (část K4-N19).
- **Test `nastroje/test_sloucene_vetve.sh` 17 → 33 kontrol:** nové větve `nova-davka` (na staré špičce test),
  `nova-nad-integraci`, `ff-sloucena`, `vnitrni-commit`; podvržené `gh` (čas aktivity, selhání, bez údaje);
  podvržený `git`, který těsně před smazáním pushne z druhého klonu (souběh). **Pojistka:** původní skript
  12 prošlo / 21 selhalo, nový 33 / 0. Mutace skriptu ručně: bez lease 9 ✗, bez hlavní linie 10 ✗, bez merge
  kritéria 8 ✗, bez API 4 ✗, ignoruje čas API 2 ✗, selhání počítané jako smazání 5 ✗ — všechny chycené.
- **#454 — prázdný test po V7-N2.** `src/test_sod_en.js` „česká DPH + administrativní budova“ běžel s výchozím
  režimem (od V7-N2 přenesená povinnost), takže mutace „prohlášení o snížené sazbě i mimo stavbu pro bydlení“
  přežila. Test volí českou DPH výslovně a ověří i bytový dům (prohlášení má). `node mutace_jadro.mjs "snížené
  sazbě"`: před úpravou 1 nechycená, po ní 2/2; mutace „DPH“ 15/15. Kód aplikace beze změny.
- Kolo `--bez-mutaci`: sady 286 prošlo / 0 selhalo / 6 přeskočeno, statické kontroly 4/4.
- **Pokračování O8 (zadání koordinace 20. 10. noc):**
  - **#455 (K4-N10)** `--stari-hodin` jen 1–8760: nuly na začátku se odříznou („08“ = 8, ne oktal), nejvýš
    4 číslice (2^64 + 24 by v bash přeteklo na 24), 0 / nečíselné / mimo rozsah → kód 2.
  - **#456 (K4-N11)** job `smazat` má `if: github.ref == 'refs/heads/main'`; skript v Actions mimo
    `refs/heads/main` skončí kódem 2 bez mazání; komentář workflow opraven (formulář dovolí i jinou větev).
  - **#457 (K4-N19)** `set -euo pipefail` + `set -f` (`*` ve `--vynechat` je text); přepínač bez hodnoty
    nespadne na `shift`.
  - Cesta „smazání selhalo“ krytá (mutant `|| true` u mazání: 5 kontrol selže).
  - **#458 (K4-N8)** `src/test_d2_proj_sikora.js` „zamčená varianta: ruční text zůstává“: zámek přes
    `zamkniVariantu` (zamceno, zmrazený výsledek PROJ), výjimka z `nabidkaProjData` = selhání. Pojistka:
    s podvrženou výjimkou starý test 73/0, nový 72/1.
  - Test `nastroje/test_sloucene_vetve.sh` 33 → 48 kontrol; proti skriptu z první části O8 35 / 13 ✗, nový
    48/0. Ruční mutace finálního skriptu 14/14 chycené (`|| true` u mazání, bez lease, selhání jako smazání,
    bez `set -f`, bez délky, bez odříznutí nul, bez horní meze, nula povolena, bez kontroly ref, bez hlavní
    linie, bez merge kritéria, ignoruje čas API, bez API, bez stáří commitu).
  - Kolo `--bez-mutaci` po pokračování: sady 286 / 0 / 6 přeskočeno, statické 4/4; mutace jádra „D2“ 18/18.
- **O8 část 3 — #459 (K4-N23, jen test):** `netlify/test_obnova.mjs` posouvá hodiny o +11 min na každý vynucený
  otisk, ale klíč otisku porovnával s `dnes()` ze skutečných hodin → v okně ~23:49–24:00 UTC FAIL „serverový otisk
  pořízen pod dnešním dnem“ (červené mutace serveru i CI kolem půlnoci). `postVynuceny` si v době požadavku zapamatuje
  den posunutých hodin a kontrola porovnává s ním. Pojistka se zfalšovaným časem 23:55 UTC (`node --import` s
  podvrženým `Date`): před opravou 234 OK / 1 FAIL, po ní 235/0; ve skutečném čase 235/0. Kolo `--bez-mutaci`
  286 / 0 / 6 přeskočeno, statické 4/4; mutace serveru „obnov“ 55/55.
  - Mimo rozsah: opravy v kódu aplikace z K4 (N1, N4–N7, N12–N18, texty MEZE) čekají na konečný audit K4
    a rozhodnutí J. V.; K4-N20 (Rulesets) → J. V.

---

## v20.10.8 — K29-N1: příplatek za měď jen se zastřešením šachty v nabídce (větev claude/k29-med-bez-strechy)

Nález 29. testovacího kola (20. 10. 2026): PŘÍPLATEK ZA STŘECHU V MĚDI (EXT) se nabízel
i u EXT šachty, která zastřešení v nabídce nemá (řádek ZASTŘEŠENÍ ŠACHTY (EXT) vyřazený přes
`nepocitat`); od #356 v něm byla i plocha stříšky nad můstkem. Main v15.10.14 stejně (bez #356),
není to regrese. **Rozhodnutí J. V. 20. 10.:** „pokud není na zakázce střecha, tak zastřešení
můstku nejspíš řešit nebudeme.“

- `src/engine.js`: jedno místo `zastreseniVNabidce` = EXT && zastřešení není v `nepocitat` &&
  jeho ruční množství není platná nula (prázdno není nula). Bez toho řádek `medStrecha` nevznikne
  (Model 1 i 2). Výjimka: vlastní platné ruční množství mědi = vědomá dohoda, řádek zůstává.
  Název mědi se zapíše do rejstříku i bez řádku (přepisy nejsou sirotci). Výsledek nese
  `strecha.vNabidce` (mimo otisky).
- `src/kontroly.js`: `mustekStrecha` mlčí při `strecha.vNabidce === false`.
- Testy `src/test_mustky.js` +18 (oba modely): před opravou 18 selže, po ní 85/0.
  Mutace jádra „K29-N1“ +5 (5/5 chycených), celé mutace jádra 316/316; sady 222/0/1 přeskočeno; hledaný úsek mutace #356 „měď nezná střechu nad
  můstkem“ upraven na konstantu názvu.
- Zakázky se zastřešením v nabídce beze změny (stávající testy #356, fixtury 12 variant / 5 zamčených
  na korunu stejně).
- Mimo rozsah (nehlášeno jako oprava): zastřešení v nabídce s ručně přepsanou plochou (ne nulou) —
  měď dál bere vypočtenou plochu, ne přepsanou.

---

## Nástroj (bez nové verze aplikace) — W2: mazání sloučených větví jedním klikem (větev claude/w2-mazani-vetvi)

Dávka W2 (J. V. 20. 10. 2026) nad `test` 5dc28d1. Aplikace se nemění, verze zůstává v20.10.1.

- **Nový workflow `.github/workflows/smazat_vetve.yml` „Smazat sloučené větve“** — jen ruční spuštění
  (GitHub → Actions → Smazat sloučené větve → Run workflow), `permissions: contents: write` jen pro něj
  (testy.yml dál `contents: read`, B125), checkout připnutý na SHA, mazání `git push origin --delete`
  přes GITHUB_TOKEN. Vstupy `jen_vypsat` (výchozí false), `stari_hodin` (24), `vynechat`. Souhrn běhu:
  smazané, vynechané s důvodem, nesloučené, počty. **V Actions se objeví až po sloučení do `main`.**
- **`nastroje/sloucene_vetve.sh`** — výběr: větev celá v `test`, nikdy `main`, `test`, `test-draft`,
  `claude/integrace-*`, větev s commitem mladším než N hodin ani větev z `--vynechat`; lokálně `--jen-vypsat`.
- **Test `nastroje/test_sloucene_vetve.sh`** (17 kontrol na dočasném holém originu) ve statických
  kontrolách `testovaci_kolo.sh` (nově 4 kontroly). CLAUDE.md: mazání dělá J. V. tlačítkem, koordinace
  už odkazy po větvích nepřipravuje.

---

## v20.10.7 — U1: zveřejnění platebních podmínek přímo na záložce Smlouvy / Šablony, zarovnání limitu pokut (větev claude/u1-podminky-zverejnit)

**Celé kolo K4 nad b6f49a7 (v20.10.7, 20.–21. 10. 2026; dávka K4, koordinace „ŘÍDÍCÍ 20.10 noc“, větev claude/k4-kolo) — 1 PŘEŽIVŠÍ MUTACE JÁDRA (prázdný test po V7-N2, kód v pořádku):**
build OK; sady **286 prošlo / 0 selhalo / 6 přeskočeno** (`test.js` + 5 harnessů bez `KNG_PODKLADY`);
mutace jádra **393/394**, otisky obou jader po běhu souhlasí; mutace serveru **668/668**, 0 chybně
zadaných; statické kontroly **4/4**. Kód aplikace ani verze se neměnily.
- **Přeživší: „DPH: prohlášení o snížené sazbě i mimo stavbu pro bydlení“** (`sod.js`). Test
  „česká DPH + administrativní budova“ (`src/test_sod_en.js:206`) běží s výchozím režimem, který je od
  V7-N2 přenesená povinnost → kontrola projde vždy. Nález **K4-N22** (nízký), oprava testu bez J. V.
- **`netlify/test_obnova.mjs` padá ~23:49–24:00 UTC** (posun hodin +11 min na každý vynucený otisk proti
  nepřesunutému `dnes()`) — nález **K4-N23** (nízký). Doloženo v kole: 23 částí mutací serveru spuštěných
  v tom okně skončilo „sady nejsou zelené ani bez mutace“, po 00:01 UTC prošly.
- **Průběh:** server po 60 částech filtrem podle souboru (2h strop úlohy přerušil 3× rozběhnutou část —
  `vyjimky.js`, `zakazka.js`, `ukazkove.js`; SIGTERM, soubor vrácen, část opakována celá); úplnost
  ověřena po názvech proti zadání (668 unikátních mutací). Pracovní kopie po každé části čistá.
- **Bezpečnostní audit `1b0e2f7..b6f49a7`:** `podklady/K4_AUDIT_20_10.md` — 0 kritických, 0 vysokých,
  **3 střední** (K4-N1 kapitoly IV.–VI. a doložky OCK se při zamčení nezmrazují a `BEZPECNOST_MEZE.md`
  tvrdí opak; K4-N2 skript W2 smaže čerstvou dávkovou větev založenou nad starší špičkou `test`;
  K4-N3 W2 maže bez `--force-with-lease`, souběžný push se ztratí), 10 nízkých (vč. K4-N22, K4-N23),
  10 informativních. Regrese K3: 18 opraveno, K3-N2 částečně. Rozhodnutí J. V. chtějí K4-N1, K4-N4,
  K4-N13, K4-N17, K4-N20; ostatní jdou opravit bez něj (K4-N2, K4-N3, K4-N22 dělá O8).

Dávka U1 (postřehy J. V. 20. 10. 2026 + zpřesnění ~12:00), základ `test` 5dc28d1 (v20.10.1).

- **Tlačítko „Zapsat výchozí hodnoty"** (dřív „Zapsat výchozí hodnoty do Firmy"): stisk zapíše
  výchozí podmínky do firemních údajů a **na serveru je rovnou zveřejní** — stejná cesta a kontroly jako
  zveřejnění ve Firmě (`onlineZverejniFirmu(true)`: jen administrátor online, `firmaLzeZverejnit`, chyba
  serveru se ohlásí), jen bez druhého dotazu. Výsledek (úspěch / chyba) se ukáže přímo na záložce.
  Hláška dřív posílala na tlačítko „Zveřejnit", které na záložce nebylo.
- **Stav a tlačítko na záložce** (pod oddílem „Společné pro OCK i PROJ"): po ruční úpravě kteréhokoli
  pole záložky (sazby, limit, OCK/PROJ, věty, kapitoly) svítí **„Neuloženo online"** s výčtem rozdílů a
  primární **„Zveřejnit změny online"**; když je online totéž, jen nenápadné „Zveřejnit znovu (není
  potřeba)". Bez serveru / bez přihlášení administrátora se tlačítko nekreslí a záložka i hláška řeknou
  proč. Panel v Nastavení → Firma zůstává (sdílí `onlineFirmaZverejnitBlok`). Hláška „Doplnit všechny
  prázdné" u kapitol nabídky říká totéž.
- **Značka ukázkových dat:** „Zapsat výchozí hodnoty" ji nově nesundává (zápis mimo `firmaSet`, stejně
  jako doplnění kapitol) — se zveřejněním rovnou stiskem by jinak na server mohla jít ukázková firma.
- **Zarovnání:** řádky platebních podmínek mají sloupec jednotek pevné šířky (`.podm-jednotka`), takže
  vstupy končí v jedné svislici — „Limit smluvních pokut", „Splatnost faktur", „Doba záruky" a
  zádržné (výběr + %) byly posunuté doleva. Ověřeno snímkem 1400 i 760 px.
- **Test** `overit_podminky_zverejnit.mjs` (30): přejmenované tlačítko, offline jen zápis + věta proč,
  stisk online = zápis + POST `/api/firma` (podvržené `onlineApi`) bez dotazu, potvrzení a stav na
  záložce, ruční úprava → „Neuloženo online", chyba serveru, ukázková data, hláška kapitol, pravé okraje
  vstupů ±2 px v obou kartách a dvou šířkách. Pojistka: nad původním kódem padá (tlačítko, hlášky, stav).
  `test_escape.js`: `z.tlacitko` v `PROVERENO_CLENY` (literál z kódu).

---

## v20.10.6 — V7-N2: výchozí režim DPH v ČR = přenesená daňová povinnost (větev claude/v7n2-dph-pdp)

Dávka V7-N2, základ `test` 5dc28d1 (v20.10.1). **Rozhodnutí J. V. 20. 10. 2026:** „toto ignoruj,
zadej v ČR primárně přenesenou daňovou povinnost a obchodník si může měnit" — otázka pro účetní
(nález V7-N2, `podklady/SOD_EN_KONTROLA.md` body 1 a 4) se neřeší.

- **Změna chování (roadmapa #438):** `kryciDphRezimVychozi` — zákazník **bez DIČ** dostane ve SoD
  realizace výchozí **přenesenou daňovou povinnost (tuzemsko)** jako DIČ CZ (do v20.10.5 česká DPH,
  B189). Cizí DIČ beze změny (bez výchozí volby, zábrana `sodDphZabrana`). Ruční volba má přednost
  (rozbalovátko, ↺ vrátí výchozí), uložená volba i zmrazené předvyplnění zamčené varianty se nemění.
- **Testy:** `src/test_sod_en.js` — výchozí bez DIČ, přepnutí na českou DPH v SoD CZ/EN/DE/FR (věta
  i prohlášení o snížené sazbě), ↺, UI zábrana bez DIČ mlčí. Pojistka: proti 5dc28d1 3 FAIL, po
  opravě 49 / 0. Mutace `V7-N2` 3/3 (nahrazují „B189: bez DIČ přenesená povinnost"), `B189` 8/8.
- Příručka: „Co je nového v20.10.6" a kapitola 24; SOD_EN_KONTROLA: body 1 a 4 vyřešeny.
- **Ověření:** `testovaci_kolo.sh --bez-mutaci` VŠE ZELENÉ — 281 prošlo / 0 selhalo / 6 přeskočeno, statické 3/3.

---

## v20.10.5 — B183 volba (b): plocha v obsahu cenové výjimky na 0,1 m² (větev claude/b183-plocha-01)

Rozhodnutí J. V. 20. 10. 2026 (audit kola 27, `podklady/AUDIT_2026-10-18_v17.10.5.md`, B183;
kontrola V7: V7-6, V7-N1). Základ `test` 5dc28d1 (v20.10.1).

- **B183 (nízká, opraveno):** obsah výjimky nesl plochu pásu a světlíku „jiné“ na celé m² — zvětšení
  po schválení 2,50 → 3,49 m² dalo týž obsah (nekrytý nárůst až skoro 1 m²). Teď `vyjimkyM2Schvaleni`
  drží plochu **na 0,1 m² nahoru** (J. V. ~13:20: „pak bude vždy nákladově pokrývat horší variantu“;
  2,50 → 2,5, 2,51 i 2,60 → 2,6, 2,61 → 2,7; tolerance šumu plovoucí čárky): mez < 0,1 m² na pás či
  světlík × rozdíl sazeb, nejvýš do plochy, kterou schvalovatel viděl (`BEZPECNOST_MEZE.md`). Klient i server počítají obsah toutéž funkcí
  (`src/vyjimky.js`). Obsah s pásem nese značku tvaru `v: 2`; obsah jen se směsí se nemění.
- **Dřív schválené výjimky platí dál:** záznam z doby celých m² (bez značky) se porovná i s obsahem
  starého tvaru (`obsahStary`, `vyjimkaObsahSedi`) — v `vyjimkaPlati`, `vyjimkaKategorie`,
  `vyjimkaPrepocti`, serverové kontrole (B101) i zámku. Platí, dokud se obsah starého tvaru nezmění
  (u nich zůstává tehdy schválená mez < 1 m²); nové schválení razí server vždy v novém tvaru, nový
  záznam se starým zaokrouhlením neporovnává (značka) a starý tvar si obchodník podvrhnout nemůže (403).
- **V7-N1:** karta Cenové výjimky ukazuje plochu ve tvaru schválení („2,5 m² (zaokrouhleno pro
  schválení)“), u dřív schválené výjimky celé m² a poznámku „Schváleno před v20.10.5 s plochou na celé m²“.
- **Testy:** `src/test_vyjimky.js` +16 (2,50/2,51/2,60/2,61 a šum plovoucí čárky, schválení přes obal jádra, starý tvar, přepočet, kategorie,
  karta, desetiny nahoru 0,01–20 000 m² přesně), `netlify/test_vyjimky.mjs` +8 (server razí `v: 2`, podvrh starého
  tvaru 403, uložené schválení starého tvaru: uložení / „čeká“ od obchodníka / zámek 200, změna sazby 403;
  zasklení u pásu 1,2 m dřív 200, teď 403). Pojistka: proti 5dc28d1 obě sady spadnou.
- **Mutace:** `vyjimky.js` přidán do JADRA `mutace_jadro.mjs`; cílené „B183“ jádro 11, server 5; úseky
  starších mutací B154, B178, H2 a „výjimky:“ přesměrované na nový kód.
- **Ověření (20. 10. 2026, zaokrouhlení nahoru):** `testovaci_kolo.sh --bez-mutaci` **281 prošlo /
  0 selhalo / 6 přeskočeno**, statické 3/3; `--kontrola` jádro 322, server 643 úseků. Mutace: jádro
  `B183` **11/11** (vč. matematicky / dolů / bez tolerance šumu), server `B183` **5/5**, `H2 V7-N1`
  **3/3**. Předchozí varianta (dolů) měla navíc server `vyjimky.js` 40/40 a `schvalovani_ui` 6/6 —
  od té doby se v serverové cestě měnila jen zaokrouhlovací funkce.

---

## v20.10.4 — D2: šablona nabídky PROJ obchodníka — cestovné mimo Prahu, upravitelný úvod, jednostupňová dokumentace (větev claude/d2-proj-sikora)

Dávka D2 (koordinace „ŘÍDÍCÍ 19.10“), základ `claude/integrace-16-10` 5dc28d1 (v20.10.1). Zdroj: šablona
nabídky PROJ od obchodníka (OVP-CN „online calkulak“, rev. 33, 15. 9. 2026) — roadmapa **#260** tím
dodána a uzavřena. Rozhodnutí J. V. 20. 10. 2026, výchozí volby a postup v `podklady/D2_SIKORA_PROJ.md`.

**Nové**
- **#444 Akce mimo Prahu:** přepínač v Kalkulaci PROJ + cena 1 výjezdu technika v ceníku PROJ (Doprava,
  `PC.vyjezdTechnikKc`), přepsatelná u zakázky (prázdno = ceník, 0 = neúčtovat). Výjezd se přičte po
  přirážce k ceně ZAMĚŘENÍ, DPZ, KOLAUDACE a STUDIE (ke studii jen bez samostatného zaměření — jedna
  cesta); nabídka to řekne větou „Cena zahrnuje i cestovní náklady na 1 výjezd technika na stavbu
  (X Kč bez DPH)“ (DPZ a KOLAUDACE + „Případné další cesty…“), u IČ „Cena NEZAHRNUJE cestovní
  náklady…“ a u AD „Cestovní náklady na každý 1 výjezd AD…“ (bez přičtení). V Praze nic. Krycí list,
  plán plateb, rekapitulace a SoD berou cenu z jádra. Word: symboly `{{PROJ_CESTOVNE_ZAMERENI|SP|DPZ|IC|
  KOLAUDACE|AD}}`, šablona **PROJ v8** (`nastroje/vyrob_sablony.js --proj-v8`, vstup v7 z D1, jinak v6).
  EN/DE/FR výchozí znění (ke kontrole rodilými mluvčími). Kontroly `vyjezdCenaChybi`, `cestovneWordProj`.
- **#445 Úvod „Naše NABÍDKA a doporučení“** upravitelný obchodníkem u varianty (karta Cenová nabídka
  PROJ), **↺ Vrátit výchozí**, upozornění v kartě a kontrola `uvodProjNesedi`, když se po úpravě změní
  nabízené činnosti. Zamčená varianta drží svůj text; ruční text platí pro český dokument.
- **#446 Jednostupňová dokumentace:** nové zaškrtávátko v Kalkulaci PROJ; kontrola `jednostupnovaProj`
  upozorní, že nabídku je nutné upravit ve Wordu ručně (DPZ+DPS v jednom stupni, ceny, plán plateb,
  termíny). Nic se nepřepisuje.

**Testy:** `src/test_d2_proj_sikora.js` (71 kontrol; na stromu před D2 selže hned na prvních dvou —
pojistka), `src/test_kontroly.js` a `overit_lista.mjs` počet pravidel 37 → 41.

**Ověření (20. 10. 2026, nad sloučením integrace 6fe92d8):** `testovaci_kolo.sh --bez-mutaci` — sady **282 prošlo /
0 selhalo / 6 přeskočeno** (`test.js` + 5 harnessů bez `KNG_PODKLADY`), statické **3/3**; cílené mutace jádra
`D2` **18/18** (engine_proj, nabidka_proj, kontroly, vyrob_sablony), pracovní kopie po běhu čistá. Šablony
.docx se v dávce nevyráběly (navazující dávka S10).

---

## v20.10.3 — D1: postřehy obchodníka 19. 10. 2026 (větev claude/d1-sikora)

Dávka D1 (koordinace „ŘÍDÍCÍ 19.10“), základ `claude/integrace-16-10` 5dc28d1 (v20.10.1).
Souběžně O7 má v20.10.2. Podklad `podklady/D1_SIKORA_19_10.md`, roadmapa #440–#443 (předběžná id).

**Ověření (20. 10. 2026, po všech rozhodnutích J. V.):** `testovaci_kolo.sh --bez-mutaci` **282 prošlo /
0 selhalo / 6 přeskočeno** (`test.js` + 5 harnessů bez `KNG_PODKLADY`), statické **3/3**; `--kontrola`
jádro 347 úseků; cílené mutace `mutace_jadro.mjs "d1"` **38/38** + po dosazení znění Q2 `"d1 q2"` **5/5**
chycených, pracovní kopie po každém běhu beze změny.

- **Bod 1 — nabídka PROJ bez studie proveditelnosti (#440, opraveno):** úvod bloku
  DOKUMENTACE PRO POVOLENÍ ZÁMĚRU (DPZ) zní bez studie v nabídce „Dokumentace pro povolení
  záměru (DPZ) rozpracovává dokumentaci dle platné vyhlášky…“ — věta „navazuje na vzájemně
  odsouhlasenou STUDII PROVEDITELNOSTI. Ta …“ jen tehdy, když má studie cenu (samotné
  projednání nestačí). `src/nabidka_proj.js` (`NABIDKA_PROJ_DPZ_UVOD`, odstavec úvodu se sekcí
  a zněním `jinak`), Word symbol `{{PROJ_DPZ_UVOD}}` v jazyce dokumentu (slovník EN/DE/FR,
  `src/preklad.js`), šablona **PROJ v7** z `nastroje/vyrob_sablony.js --proj-v7` (vstup v6;
  odstavec úvodu DPZ → jediný symbol, písmo zůstává). Kontrola **`dpzUvodWordProj`**
  (varování): studie se nenabízí, DPZ ano a šablona PROJ nemá `{{PROJ_DPZ_UVOD}}`.
  Pravidel kontrol je 38. Test `src/test_d1_dpz_bez_studie.js` (před opravou selže na první).
- **Další odkazy na studii bez studie (#441, rozhodnutí J. V. 20. 10. 2026 ~11:05, opraveno):**
  - **Q1** hvězdička ceny DPZ „Cena je platná v případě návaznosti na STUDII PROVEDITELNOSTI.“ se
    bez studie vynechá — online (`hvezdickaJenSe`), Word v7 `{{PROJ_DPZ_HVEZDICKA_ZNACKA}}`
    u nadpisu ceny a poznámka `{{PROJ_DPZ_HVEZDICKA}}` v bloku `BLOK_DPZ_HVEZDICKA`;
  - **Q2** termín hrubopisu DPZ (rozhodnutí J. V. 20. 10. ~11:35): se studií beze změny „do 10–12 týdnů
    od schválení studie investorem a objednání“, bez studie **„do 12 týdnů od zpracování výstupů ze
    zaměření“** (`PODMINKY_TERMIN_DPZ_BEZ_STUDIE`, EN/DE/FR ve slovníku, online i Word
    `{{PROJ_TERMINY_TERMIN}}`); dva řádky termínů ve Firmě s klíčem `dpz+studie` / `dpz-studie`
    (nový podmíněný klíč, Nastavení → Smlouvy / Šablony → Texty nabídky PROJ; **uložené vlastní
    termíny se nemění** — kdo je má uložené, doplní řádek sám);
  - **Q3** šablona **PROJ v7** navíc: titul `{{PROJ_TITUL_STUDIE}}` („STUDIE PROVEDITELNOSTI“ jen
    se studií nebo projednáním) a `{{PROJ_TITUL_CINNOSTI}}` („Navazující PROJEKTOVÉ a INŽENÝRSKÉ
    ČINNOSTI“, bez studie „PROJEKTOVÉ a INŽENÝRSKÉ ČINNOSTI“), bloky `BLOK_STUDIE_ROZSAH` (tabulka
    ST), `BLOK_STUDIE_CENA` (nadpis a ceny SP) — pryč bez studie i projednání, `BLOK_STUDIE_POZN`
    (poznámka o studii) — pryč bez studie (`blokyPryc` nabídky PROJ; smlouva o dílo PROJ si je
    nebere). Test rozšířen na 88 kontrol (před Q1–Q3 17 FAIL + pád sady).
- **Bod 2 — šířka bočního světlíku 600 mm (#442, rozhodnutí J. V. 20. 10. ~11:25, popisek):**
  600 = šířka skla na terčích 1 680 − otvor dveří 1 040 − 40 — výpočet je správně a zůstává
  (Model 1 i 2), variantu C neplánovat. Popisky: „Šířka skla bočního světlíku (přes sloupky)“,
  „předpočítaná šířka skla přes sloupky 600 mm“, Detail, technická specifikace „šířka skla N mm“
  (EN glass width / DE Glasbreite / FR largeur du verre; starší „šířka N mm“ se překládá dál),
  příručka; hlášky kontroly beze změny. Testy `test_svetliky_sirka.js` 70 (se starými popisky
  6 FAIL), `overit_svetliky_sirka.mjs` 24 (se starými 15 FAIL).
- **Bod 3 — dimenze profilů portálu (#443, uzavřeno beze změny):** rozhodnutí J. V. 20. 10.
  ~11:40 — dnešní stav je správně (sloupek portálu 40×40/3 EXT i INT, příčník portálu 80×40/3);
  návrh z větve `claude/d1-sikora-navrh-profily` se nepoužije (větev smaže J. V.).

---

## v20.10.2 — O7: rozhodnutí J. V. k auditu K3 (větev claude/o7-k3-rozhodnuti)

Dávka O7 (koordinace „ŘÍDÍCÍ 19.10“), základ `claude/integrace-16-10` 5dc28d1
(v20.10.1 = test), podklad `podklady/K3_AUDIT_19_10.md`, rozhodnutí J. V.
20. 10. 2026 (dialog). Roadmapa #437 uzavřena.

- **K3-N2 — odeslaná nabídka se nemění ani po změně Firmy.** Při PRVNÍM
  zamčení varianty se do ní opíše efektivní znění vět platebního kalendáře
  a dílů vět SoD (`data.kryci.zmrazenoPodminky`, kryciZmrazPodminky) a textů
  nabídky PROJ včetně `dolozkyTisk` (`data.kryciProj.zmrazenoPodminky`,
  kryciProjZmrazPodminky). Dotisk zamčené varianty (nabídka OCK v14, SoD
  realizace, online nabídka i Word PROJ) čte snímek (`podminkyEfZmrazene`);
  bez snímku — varianty zamčené před v20.10.2 — tiskne aktuální Firmu jako
  dosud. Snímek prochází týmiž pravidly jako Firma (poškozené pole = továrna).
  Data zamčené varianty hlídá server (zamekDataPorovnani), snímek nikdo
  nepřepíše. Test `src/test_o7_zmrazeni.js`.
- **K3-N1 — kopie na Disk s heslem správce a jen do „_Zaloha Netlify DB“.**
  `POST /api/zaloha_vynuceno {akce:'kopie-disk'}` chce `hesloSpravce`
  (potvrdHesloSpravce, jako matice a obnova) a odmítne jinou složku (400,
  složka se kontroluje před heslem, aby nespotřebovala pokus). Záznam nese
  `potvrzeno: 'heslo-spravce'`; retenci odemkne jen takový (kopieDiskPodlozena)
  — záznamy před v20.10.2 ne, retence počká na novou kopii. Klient se zeptá
  na heslo dřív, než cokoli stáhne, do jiné složky nezapíše a její výběr
  zapomene; týdenní automatika po přihlášení se zeptá taky (zrušení = nic).
- **K3-N4 — limit vynucených otisků 1 za 10 min a 20 za 24 h** (ruční i při
  přihlášení dohromady, klouzavě; `vynuceneLimit` z klíčů otisků). Nad limit
  429 `kod:'limitZalohy'` s časem, kdy to půjde (Praha). Noční otisk a otisk
  před obnovou se nepočítají a limit je nezastaví. Automatická záloha po
  přihlášení 429 nehlásí.
- **K3-N13 — pojistka retence.** Nový noční otisk s méně než 50 % zakázek
  nebo účtů proti předchozímu NOČNÍMU (nejvýš 7 denních klíčů zpět) →
  retence se ten den přeskočí, `console.warn` VAROVÁNÍ v logu noční funkce,
  záznam `retence-varovani` (GET přehledu ho vrací) a hlídka v Nastavení →
  Databáze i po přihlášení správce 30 dní (`uloRetenceVarovani`).
- **K3-N15 — beze změny** (Firma dál jen s relací administrátora), zapsáno
  v `BEZPECNOST_MEZE.md` spolu s K3-N1, N4 a N13.
- **K3-N18 — souhrnný strop podmínek ve Firmě 500 kB** (UTF-8 bajty JSON,
  `PODMINKY_MAX_B`): vada v `podminkyVady` → server odmítne zveřejnění
  srozumitelnou hláškou, formulář v Nastavení ji ukáže mezi vadami.
- **K3-N17 — rozměr můstku jen upozornit.** Nová kontrola `mustekRozmer`
  (38. pravidlo): šířka nebo hloubka > 6000 mm (výchozí volba,
  `KONTROLY_MUSTEK_MAX_MM`) nebo nečíselná / nekonečná hodnota → upozornění,
  ne zábrana; hodnota se do výpočtu bere, jak je (nečíselná = prázdná, O5).

**Testy s pojistkou (před → po):** `src/test_o7_zmrazeni.js` 21/13 → 34/0
(bez opravy podminky.js test spadne); `src/test_mustky.js` 68/5 → 73/0;
`netlify/test_zalohy.mjs` 87/17 → 130/0; `src/test_o7_kopie_klient.js`
9 selhání + pád → 16/0; `overit_online.mjs` +16 kontrol O7 (266/0, třikrát
po sobě). `test_obnova.mjs` a `test_zalohy.mjs` pořizují vynucené otisky
s posunem hodin o 11 min, `overit_online.mjs` posouvá klíče otisků před
ruční zálohou (limit K3-N4); 429 mezi očekávanými chybami konzole.

**Mutace:** jádro „O7“ 16, server „O7“ 25 (+ opravené zadání dvou mutací
#151, jejichž kód O7 změnil).

**Ověření (20. 10. 2026, 10:27–12:17 UTC) — VŠE ZELENÉ po dvou doplněních:**
cílené mutace jádro `O7` **16/16**, server `O7` **25/25**; server `#151`
**41/42** — přežila „#151 N6: záznam kopie bez kontroly jména souboru“ (test
posílal neplatné jméno bez složky, 400 vracela už kontrola složky K3-N1) →
test doplněn o správnou složku a heslo, opakování `#151 N6` **11/11**.
První kolo `--bez-mutaci` 282/1/6 (`overit_lista.mjs` čekal 37 pravidel
kontrol, s `mustekRozmer` je 38) → opraveno; konečné kolo `--bez-mutaci`
nad 56aa5cd: sady **283 prošlo / 0 selhalo / 6 přeskočeno**
(`test.js` + 5 harnessů bez `KNG_PODKLADY`), statické **3/3**; `--kontrola`
jádro 327, server 663 úseků. Pracovní kopie po každém běhu čistá.

---

## v20.10.1 — O5: opravy nálezů auditu K3 bez rozhodnutí J. V. (větev claude/o5-k3-nalezy)

Dávka O5 (koordinace „ŘÍDÍCÍ 19.10 noc“), základ `claude/integrace-16-10` 3b49d57
(v19.10.10 + M1 + zápis K3), podklad `podklady/K3_AUDIT_19_10.md`. J. V. nepřítomen —
výchozí volby zapsány u nálezů.

**Ověření nad e6f3b14 (v20.10.1, 20. 10. 2026 02:10–02:50 UTC) — VŠE ZELENÉ po doplnění jednoho testu:**
`testovaci_kolo.sh --bez-mutaci`: sady **281 prošlo / 0 selhalo / 6 přeskočeno** (`test.js`
+ 5 harnessů bez `KNG_PODKLADY`), statické **3/3**; `--kontrola` jádro 311, server 638 úseků.
Cílené mutace: jádro `O5` **12/13** — přežila „O5: K3-N11 vyváženost bez kontroly zbytku
zásobníku“ (`return true` místo `zas.length === 0`; testy neměly fragment s neuzavřeným
prvkem) → doplněny 2 kontroly v `src/test_o5_docx.js` (s mutací 12/2, bez 14/0), opakování
`mutace_jadro.mjs "O5: K3-N11"` **2/2**; server `O5` **11/11**; server `B58` **2/2**
(K3-N19 — „B58: obnova zapíše smazání i u živého účtu“ je chycená). Pracovní kopie po
každém běhu čistá.

**Doplněno O6 (20. 10. 2026, větev `claude/o6-hranice-kopie` nad 54f1cbc, jen testy):**
po O5 přežily mutace `#151` „kopie na Disk stačí 7 dní stará“ a „lhůta kopie 8 dní“
(`node mutace.mjs "#151"` 40/42). Příčina: test hranice 7 dní v `netlify/test_zalohy.mjs`
psal **nepodložený** záznam `kopie-disk` (bez původu, otisku, velikosti a SHA-256), takže
retenci zastavila už `kopieDiskPodlozena()` (K3-N1) a stáří kopie se neověřilo. Kód
aplikace je v pořádku. Test teď píše podložený záznam kopie stáří přesně 7 a 8 dní
(retence nic nesmaže a čeká „na první kopii na Disk“) a přímo ověří `kopieDiskCerstva`
pro 7 dní (ne) a 6 dní (ano). Pojistka: se starým testem obě mutace přežijí (0/1, 0/1),
s novým `#151` **42/42**; `test_zalohy.mjs` 88 OK / 0 FAIL; `testovaci_kolo.sh
--bez-mutaci` **281 prošlo / 0 selhalo / 6 přeskočeno**, statické 3/3.

- **K3-N19 (test B58 naprázdno):** `netlify/test_obnova.mjs` zapisoval podvržený otisk
  pod `v2.den + 'T000001-pred-obnovou'` — od #151 N1 neplatný klíč, obnova ho odmítla
  a kontrola „živý účet se do knihy smazaných nezapíše“ prošla, aniž obnova běžela.
  Klíč je teď `dnes() + 'T000001-pred-obnovou'` a test ověří, že obnova proběhla
  (`ok`, `casti.smazani`) a záznam živého účtu přeskočila s důvodem. Pojistka:
  s mutací B58 starý test 232 OK / 0 FAIL (přežila), nový 2–3 FAIL (chycena).
- **K3-N1 (část bez rozhodnutí):** retenci záloh odemkne jen záznam `kopie-disk`, který
  popisuje kopii **nočního otisku, který v úložišti je** — `kopieDiskPodlozena()`:
  původ `nocni-otisk`, otisk ve tvaru dne a v seznamu úložiště, jméno souboru
  `otisk_<den>.json`, velikost > 0, platný SHA-256. Jinak noční funkce zaloguje
  „retence čeká na podloženou kopii nočního otisku na Disk“. Velikost se proti souhrnu
  neporovnává (kopie je bez hesel a podpisů, velikosti se liší vždy). **Nedělá se**
  (J. V.): heslo správce u `kopie-disk`, omezení na složku „_Zaloha Netlify DB“.
- **K3-N3:** šablona SoD PROJ, která nese `{{SODP_ROZSAH_DILA}}` nebo značku `CIN_*`,
  musí mít blok každého jména z `blokyPryc`; chybí-li (oba odstavce značek smazané ve
  Wordu), dokument nevznikne s hláškou „Opravte šablonu“ (fail-closed jako B191).
  v3, záhlaví a zápatí beze změny.
- **K3-N10:** značka bloku se nerozpoznává z odstavce, který nese složenou závorku jako
  entitu (`&#123;` — text obchodníka ve vlastních řádcích TS, B122).
- **K3-N11:** `docxVyvazene` kontroluje pořadí zásobníkem — blok od buňky 1 do buňky 2
  téhož řádku už není „vyvážený“ (ze seznamu pryč → chyba místo sloučení buněk).
- **K3-N6:** klíče `__proto__`, `constructor` apod. v podmínkách Firmy jsou vada
  („neznámé pole / věta / blok“), ne výjimka (HTTP 500 na `/api/firma`, pád obnovy).
- **K3-N7:** procenta zálohy a faktur OCK se v `podminkyEf` i `podminkyCiste` převádějí
  přes `podmCislo` — „12,5“ z API/importu už nedá „NaN % – po podpisu smlouvy“.
- **K3-N9:** položka textů nabídky PROJ s `\n`/`\r` je neplatná (posunula by činnosti
  proti termínům); formulář už nezahodí 3. a další „|“ v řádku termínů (připojí je k termínu).
- **K3-N8:** heslo správce se po vypršení 10minutového okna z paměti stránky **maže**
  (časovač + kontrola při každém dotazu); obnova s heslem z paměti okno neprodlouží
  (`onlineZobrazeniHesloPoObnove`). „Heslo vůbec nedržet“ zůstává J. V.
- **K3-N5:** zámek mutačních běhů vzniká atomicky (`linkSync` z dočasného souboru, nikdy
  rozepsaný), mrtvý zámek smí smazat jen držitel výlučného zámku převzetí po znovupřečtení,
  záznam nese čas startu procesu (opětovné PID). Test: 6 běhů naráz nad mrtvým zámkem
  dřív dostali zámek tři, teď právě jeden (5 kol). Mutace se neregistrují — sada spouští
  podprocesy (desítky sekund na mutaci × 600 mutací); hlídá ji samotný test.
- **K3-N12:** kopie zálohy na Disk bere části **povoleným seznamem** `KOPIE_DISK_CASTI`
  (= dnešní části); test hlídá, že každá část zálohy v seznamu je.
- **K3-N14:** `BEZPECNOST_MEZE.md` — meze #151 N5/N6 a B194.
- **K3-N16:** název firmy se do kapitol a doložek PROJ dosazuje funkcí (`$&` v názvu se nerozvine).
- **K3-N17:** nekonečný rozměr můstku (`Infinity`, „1e400“) = nevyplněný (střecha jen nad
  šachtou, kontrola `mustekStrecha` upozorní). Horní mez rozměru je číslo pro J. V.
- **Nedělá se (rozhodnutí J. V.):** K3-N2, K3-N4, K3-N13, K3-N15, heslová část K3-N1;
  **K3-N18** (souhrnný strop velikosti podmínek) chce číslo — roadmapa #437.
- **Testy (pojistky v commitech):** nové `src/test_o5_docx.js` (před 5/7, po 14/0),
  `src/test_o5_podminky.js` (před 23/16 a 39/2, po 41/0); doplněné `netlify/test_obnova.mjs`,
  `netlify/test_zalohy.mjs` (K3-N1 před FAIL, K3-N12 83/3 → 86/0),
  `src/test_zobrazeni_heslo_okno.js` (7/3 → 13/0), `netlify/test_mutace_zamek.mjs`
  (13/3 → 16/0), `src/test_mustky.js` (59/6 → 65/0); `src/test_sod_proj_rozsah.js`
  (B191 e3 doplněn o vyvážený blok kvůli K3-N3).
- **Mutace:** jádro +13 „O5: …“ (docxgen, podminky, engine, nabidka_proj), server +11
  „O5: …“ (lib/zalohovani, ui/online_ui, firma; sada `../src/test_o5_podminky.js`
  přidána do serverových). Přepsané hledané úseky po změně kódu: „#367: výchozí záloha
  mimo volby“, „#367b: věta zálohy bez {PROC}“, „H2 B192“, „#151 N5 v19.10.8: retence
  bez pojistky“, „#151 N6: kopie pro Disk nese podpisy / otisky hesel“.

## v19.10.10 — B194: zámek mutačních běhů a výpis padlých kontrol výchozího stavu (větev claude/f1-test-vyjimky)

**Celé kolo K3 nad 1b0e2f7 (v19.10.10, 19.–20. 10. 2026; dávka K3, koordinace „ŘÍDÍCÍ 19.10 noc“) — 1 PŘEŽIVŠÍ MUTACE SERVERU (prázdný test B58, kód v pořádku):**
build OK (verze odpovídá dni commitu); sady **279 prošlo / 0 selhalo / 6 přeskočeno**
(285 sad; `test.js` + 5 harnessů bez `KNG_PODKLADY` — `overit_manual`,
`overit_nabidka_proj_word`, `overit_sablona`, `overit_sablony_online`, `overit_sod`);
mutace jádra **291/291**, otisky obou jader po běhu souhlasí; mutace serveru
**586/587**, 0 chybně zadaných; statické kontroly **3/3**.
Zbývá jen J. V. lokálně: sady s firemními podklady (šablony z Disku) a `test.js` s ostrým ceníkem.
- **Přeživší: „B58: obnova zapíše smazání i u živého účtu“** (`functions/obnova.mjs`).
  Kód obnovy je beze změny a v pořádku, vyprázdnil se test: od #151 N1 (v19.10.5)
  nese vynucený otisk klíč `RRRR-MM-DDTHHMMSS-rucne`, ale `netlify/test_obnova.mjs:553`
  zapisuje podvržený otisk pod `v2.den + 'T000001-pred-obnovou'`. To je neplatný klíč
  (`OTISK_KLIC`), obnova ho odmítne a kontrola „živý účet se do knihy smazaných
  nezapíše“ projde naprázdno. Nález **K3-N19** (nízký), oprava testu jde bez J. V.
- **Průběh:** celé kolo zastavil 2h strop úlohy na pozadí na začátku mutací serveru
  (po sadách a celém jádru). Odpojený opakovaný běh zanikl při restartu kontejneru
  (~18:27 UTC): zmutovaný `netlify/functions/prihlaseni.mjs` vrácen `git checkout`
  na commit, zámek `.mutace_bezi.json` převzat. Server se proto pouštěl po částech
  filtrem souboru: `functions/` 191, `lib/` 134, `../` 262 (součet 587, ověřeno
  výpisem „Mutací k ověření“). Část `../` opět zastavil strop po 182 mutacích
  (SIGTERM, skript soubor vrátil); pořadí 183–262 dopuštěno 18 filtry podle štítku
  názvu (P12, B62, B80, B89, S5, B152, S7, S9, #380, #366, S13, B180, V7-N1, B192,
  B189, B171, B175, B186 — pokrývají všech 80, 12 mutací proběhlo podruhé): 92/92.
  Žádná mutace nebyla přerušena uprostřed ověření, aniž by se opakovala. Pracovní
  kopie po každé části čistá.
- **Bezpečnostní audit `c9577ed..1b0e2f7`:** `podklady/K3_AUDIT_19_10.md` — 0 kritických,
  0 vysokých, **3 střední** (K3-N1 retenci záloh odemkne nepodložený záznam
  `kopie-disk` od klienta; K3-N2 odeslaná nabídka tiskne aktuální věty kalendáře,
  SoD a texty PROJ z Firmy, nezmrazují se; K3-N3 B191 nekryje šablonu, ze které
  značky `CIN_*` zmizely úplně), 9 nízkých (vč. K3-N19), 7 informativních.
  Rozhodnutí J. V. chtějí K3-N2 (zmrazovat vs. mez), heslo správce u `kopie-disk`
  a u Firmy (K3-N1, K3-N15), čísla limitů a prahů (K3-N4, K3-N13). Ostatní jdou opravit bez něj.

**Kolo `testovaci_kolo.sh --bez-mutaci` nad 3b50553 (v19.10.10, 19. 10. 2026) — VŠE ZELENÉ:** sady 278 prošlo / 0 selhalo / 6 přeskočeno (`test.js`, 5 harnessů bez `KNG_PODKLADY`), statické 3/3; `--kontrola` jádro 280, server 587 úseků.

Dávka F1 (koordinace „ŘÍDÍCÍ 19.10“), nález z 19. 10. 2026 ~13:07 UTC:
`node netlify/mutace.mjs b168` nad 4cc1b81 skončil „sady nejsou zelené ani
bez mutace — test_vyjimky.mjs: 1 selhalo“, hned potom 3× 72 OK / 0 FAIL.
Rozbor v `podklady/F1_TEST_VYJIMKY_NESTABILNI.md`.

- **Vnitřní nestabilita test_vyjimky.mjs se nenašla:** 400 samostatných běhů
  (4 souběžně), 32 pod zátěží (8 souběžně na 4 jádrech), 21 s posunutými
  hodinami (celá hodina, půlnoc, konec měsíce i roku, změna času), 10×
  výchozí stav všech 42 sad v pořadí `mutace.mjs` — vše zelené. Test se
  proto neměnil.
- **Doložený mechanismus — souběžný mutační běh nad toutéž pracovní kopií:**
  `mutace.mjs b178` (mutuje `src/vyjimky.js`) souběžně se samostatnými běhy
  test_vyjimky → 1–5 FAIL v 7 z 11 běhů. (Ve 13:07 se souběh z přepisu
  koordinace nepotvrdil — osiřelý `import()` mutací byl zabit ve 12:18; příčina
  toho jednoho pádu zůstává neprokázaná.)
- **B194 — zámek mutačních běhů** (`nastroje/mutace_zamek.mjs`): `mutace_jadro.mjs`
  i `netlify/mutace.mjs` berou zámek `.mutace_bezi.json` (v .gitignore, atomicky
  `wx`, s PID); druhý běh skončí kódem 2 s hláškou, kdo zámek drží. Zámek po
  mrtvém procesu se převezme, `--kontrola` zámek nebere. U jádra se zámek bere
  dřív, než si skript uloží zálohu souborů — jinak by si zálohoval cizí mutaci.
- **Výpis padlých kontrol:** když výchozí stav `netlify/mutace.mjs` není
  zelený, vypíšou se řádky `FAIL`/`✗` padlé sady (nejvýš 20) — jednorázový pád
  se tak příště dá dohledat.
- **Test:** `netlify/test_mutace_zamek.mjs` (9 kontrol; pojistka: bez zámku
  4 FAIL, se zámkem 9 / 0).

**Doplněno M1 (19. 10. 2026, větev `claude/m1-mutace-o3`, verze se nemění —
jen testovací infrastruktura):** mutace dávky O3 / TD1 (v19.10.3) ověřené
jen ručně (43/43) teď jsou zaregistrované a jdou opakovat filtrem „O3":
jádro **7** (`kontroly.js`, `terminAtyp` se značkou `{TERMIN}`), server **40**
(`firma.js`, `konfigurace.js`, `nabidka.js`, `preklad.js`, `ui/online_ui.js`,
`ui/nastaveni_ui.js`); do serverových sad přibyly `src/test_kapitoly_vychozi.js`
a `src/test_termin_kapitola.js` (`test_nabidka_kapitoly.js` ne — souhrn
„OK n" runner nečte). První běh: jádro 7/7, server 38/40 — přežily
„příznak termínu podle českého textu" a „vlastní text kapitoly se přepíše
bez potvrzení". Doplněné testy (pojistka proti mutaci před/po):
`src/test_termin_kapitola.js` +3 (příznak `termin` a `_TERMIN` podle textu
v jazyce tisku; se mutací 42 / 2, bez ní 44 / 0), `src/test_kapitoly_vychozi.js`
+3 (`firmaKapitolaVychozi` ve vm: bez potvrzení vlastní text zůstane; se
mutací 53 / 1, bez ní 54 / 0). Opakovaný běh `node mutace_jadro.mjs O3` **7/7**,
`cd netlify && node mutace.mjs O3` **40/40** (`--kontrola` obou zelená: 298 a 627
úseků). Kolo `testovaci_kolo.sh --bez-mutaci`: sady 279 prošlo / 0 selhalo /
6 přeskočeno, statické 3/3 — VŠE ZELENÉ.

## v19.10.9 — šablona Wordu nabídky PROJ v6: texty nabídky PROJ z Nastavení → Firma (větev claude/w1-sablona-proj-v6)

**Kolo `--bez-mutaci` nad eefcd88 (v19.10.9, 19. 10. 2026) — VŠE ZELENÉ:** sady 277 prošlo / 0 selhalo / 6 přeskočeno (`test.js` ostrý ceník, 5 harnessů bez `KNG_PODKLADY`), statické 3/3. Cílené mutace `W1` **11/11** chycených, `--kontrola` 291 úseků. Plné mutační kolo neběželo.

Dávka W1 (koordinace „ŘÍDÍCÍ 19.10“), nad `claude/v8-367-firma` (v19.10.7). Zadání J. V. 19. 10. 2026: texty nabídky PROJ z Firmy (#367 Q5) se mají tisknout i ve Wordu.

- **Šablona PROJ v6** (`node nastroje/vyrob_sablony.js --proj-v6 <podklady> [výstup]`,
  vstup `Sablona_NABIDKA_PROJ_v5.docx`, výstup v6 + `_EN/_DE/_FR`): pevné řádky
  tabulek **CENA NEZAHRNUJE** a **POŽADOVÁNO OD INVESTORA** nahradí jeden řádek
  se symbolem `{{PROJ_CENA_NEZAHRNUJE}}` / `{{PROJ_POZADOVANO_OD_INVESTORA}}`,
  **TERMÍNY** dvousloupcový řádek `{{PROJ_TERMINY_CINNOST}}` |
  `{{PROJ_TERMINY_TERMIN}}`; za termíny přibude blok **DOLOŽKY**
  (`{{PROJ_DOLOZKY}}`). Každý blok stojí ve značkách `{{BLOK_<X>_ZAC/_KON}}`
  (poznámky pod termíny patří k termínům), takže prázdný blok — výchozí
  vypnuté doložky PROJ — zmizí i s nadpisem. Nadpisy a vzhled tabulek z v5.
- **Aplikace:** řádek tabulky se symbolem textu PROJ se zopakuje za každou
  odrážku (`rozvinRadkyZaRadek`, jako věty platebního kalendáře CN v14);
  termíny se rozvíjí jako **dvojice symbolů** — i-tý řádek tabulky dostane
  i-tou činnost vlevo a i-tý termín vpravo. Nové symboly
  `{{PROJ_TERMINY_CINNOST}}`, `{{PROJ_TERMINY_TERMIN}}` (jen nabízené činnosti);
  `{{PROJ_TERMINY}}` zůstává pro šablonu s jedním místem.
- **Rozdíl Wordu v6 proti v5 s výchozí Firmou:** mimo tři bloky shodný text
  (ověřeno nad skutečnou v5). V blocích se tiskne výchozí znění Firmy (= online
  nabídka): pět řádků se od pevného textu v5 drobně liší (čárka a „vyplývajících“
  v CENA NEZAHRNUJE, termín zaměření v jednom řádku, termín stanovisek a IČ,
  EZC bez dovětku) a termíny se tisknou **jen u nabízených činností** (v5 všech 10).
- **Nastavení → Smlouvy / Šablony → PROJ → Texty nabídky PROJ:** popis říká, že
  Word je bere od šablony v6.
- **Testy:** `src/test_sablona_proj_v6.js` (35 kontrol se skutečnou v5,
  30 bez ní) — bez změny selže na prvních dvou kontrolách, po změně zelený.

## v19.10.8 — #151 N5 retence otisků a N6 týdenní kopie na Disk Google (rozhodnutí J. V., větev claude/o4-zalohy)

**Testy nad v19.10.8 (19. 10. 2026):** `spust_testy.sh --smoke` **274 prošlo / 0 selhalo / 6 přeskočeno** (`test.js`, 5 harnessů bez `KNG_PODKLADY`). Mutace serveru filtrem `zaloh` (sady test_zalohy, test_funkce, test_obnova, test_prava, test_obnova_nanecisto, test_uklid, ../src/test_kopie_disk.js) **50/50** (vč. hranice RETENCE_OD; smoke i po ní 274/0/6), filtrem `#151 N6` (vč. `src/uloziste.js`) **11/11**; `--kontrola` OK. Statická kontrola údajů čistá.

Rozšíření dávky O4 nad integrací `4cc1b81` (v19.10.5). Rozhodnutí J. V.
19. 10. 2026 (~11:45 a ~11:50 UTC, přes koordinaci) k nálezům N5 a N6
kontroly `podklady/151_ZALOHOVANI_KONTROLA_2026-10-19.md` (roadmapa
**#151a**, **#151b** → hotovo; postup prvního běhu kopie v podkladu, oddíl 9).

- **N5 — retence otisků v Blobs** (rozhodnutí J. V.): noční 30 dní (věk
  0–29) + první noční otisk každého měsíce 12 měsíců zpět (měsíc dneška + 12
  předchozích), vynucené 90 dní, otisky před obnovou nikdy. `retenceVyber`
  (čistá funkce) a `retenceProved` v `lib/zalohovani.mjs`; volá je
  `zaloha_nocni` až po úspěšném otisku (nový otisk musí v úložišti být,
  jinak se nemaže nic), nikdy nesmaže nejnovější, s otiskem maže i souhrn,
  do logu počet a klíče.
- **Staré zálohy do 19. 10. 2026 se nemažou (J. V. 19. 10. ~13:20 UTC:
  „Staré zálohy všechny ponech.“):** `RETENCE_OD = '2026-10-20'` (jediné
  místo v `lib/zalohovani.mjs`) — otisk ani jeho souhrn s datem před
  hranicí retence nikdy nesmaže, denní ani vynucený; pravidlo 30 dní +
  1. v měsíci + 90 dní platí jen pro otisky od 20. 10. 2026.
- **Pojistka retence (výchozí volba koordinace):** maže se jen tehdy, když
  existuje záznam úspěšné kopie na Disk (`zalohy/kopie-disk`) mladší než
  7 dní (`kopieDiskCerstva`); jinak se nesmaže nic a do logu jde „retence
  čeká na první kopii na Disk“. Staré otisky se tak neztratí dřív, než J. V.
  udělá první kopii; když se kopie přestanou dělat, retence se zastaví.
- **N6 — týdenní kopie na Disk Google** (rozhodnutí J. V.): prohlížeč
  správce zapisuje do vlastní vybrané složky `_Zaloha Netlify DB`
  (File System Access, pamatuje se v IndexedDB; složka `_DB` je od #150
  vypnutá) soubor `otisk_YYYY-MM-DD.json` + `posledni_kopie.json` (datum,
  velikost, SHA-256; kontrola délky zápisu). Obsah z nové
  `GET /api/zaloha?zdroj=nocni` — poslední noční otisk očištěný
  `otiskProDisk` (BEZ otisků hesel a BEZ podpisů; bez nočního otisku za 7 dní
  aktuální stav v témž tvaru). Záznam kopie drží server
  (`POST /api/zaloha_vynuceno {akce:'kopie-disk'}`, GET vrací `kopieDisk`),
  takže hlídka funguje v každém prohlížeči. Tlačítko „Zkopírovat zálohu na
  Disk teď“, automaticky po přihlášení správce po 7 dnech (jen s uděleným
  právem), varování nad 14 dní (`uloKopieDiskStav`, `src/uloziste.js`).
  Na Disku se nic nemaže. Běžná záloha ke stažení se nemění.
- **Testy hranice:** test_zalohy +5 (otisk 2026-08-01 a 2026-10-19 zůstane
  i v roce 2031, 2026-10-20+ podle pravidla, noční funkce v roce 2028 staré
  nesmaže) — proti `004d748` **59 OK / 5 FAIL**, po změně **64 / 0**; testy
  pravidla posunuty za hranici (rok 2028). Mutace hranice 5 (`#151 N5 hranice`).
- **Testy:** `netlify/test_zalohy.mjs` +30 kontrol (59 celkem) — N5/N6
  proti `f07d650` **33 OK / 6 FAIL** (+ výjimky), pojistka kopie proti
  `3ef7c6f` **50 / 3 FAIL**, po změně **59 / 0**; nová
  `src/test_kopie_disk.js` (10; proti f07d650 padá, po 10/0);
  `overit_online.mjs` oddíl 5c3 (15 kontrol se složkou v paměti stránky;
  proti f07d650 FAIL, po 0 FAIL). Mutace: 27 nových `#151 N5/N6`
  (`mutace.mjs` vč. `../src/uloziste.js`), sada `../src/test_kopie_disk.js`
  v SADY.

## v19.10.7 — #367 fáze 2b: věty kalendáře v jazycích, texty nabídky PROJ a rozšíření z Firmy (větev claude/v8-367-firma)

**Po sloučení integrace `4cc1b81` (v19.10.5: A2, O3, H2, O4) — kolo `--bez-mutaci` nad 4d9f67a, 19. 10. 2026 — VŠE ZELENÉ:** sady 276 / 0 / 6 přeskočeno (`test.js`, 5 harnessů bez `KNG_PODKLADY`), statické 3/3. Cílené mutace: `#367` jádro 18/18, server 2/2; místa sloučení V8 × O3 (FR v bílé listině doplnění, `{TERMIN}` ve FR, věta o záruce, prázdný FR text) 4/4. Testy O3 upravené na FR (`test_kapitoly_vychozi`, `test_termin_kapitola`, `test_nabidka_kapitoly` #330).

**Kolo `--jen build,sady,staticke` nad 7862576 (v19.10.7, 19. 10. 2026) — VŠE ZELENÉ:** sady 272 prošlo / 0 selhalo / 6 přeskočeno (`test.js` ostrý ceník, 5 harnessů bez `KNG_PODKLADY`), statické 3/3. Cílené mutace `#367` jádro 18/18, server 2/2. Plné mutační kolo neběželo.

Dávka V8b, navazuje na v19.10.6. Rozhodnutí J. V. 19. 10. 2026 k Q3, Q5 a Q6.

- **Věty platebního kalendáře (Q3):** věty nabídky OCK (záloha, dílčí
  doklad, konečný doklad, měsíční fakturace) a díly seznamu splátek smlouvy
  o dílo realizace (milník zálohy, konečné splátky, „zbývajících", „z celkové
  ceny díla") jsou v `podminky.vety` s poli CZ / EN / DE / FR. Značky
  `{PORADI}` (pořadí v jazyce: „1.", „1st", „1re") a `{PROC}` (anglicky
  desetinná tečka). Bez vlastního cizího znění se tiskne **překlad výchozí
  české věty ze slovníku** = dosavadní výstup, takže žádný jazyk nespadne do
  češtiny; upravená čeština bez cizího znění svítí v Nastavení „odpovídá
  výchozí češtině — přeložte úpravu". Zamčené nabídky ze starších pravidel
  (věty v13) beze změny.
- **Texty nabídky PROJ (Q5):** bloky CENA NEZAHRNUJE, POŽADOVÁNO OD
  INVESTORA a TERMÍNY (řádek = činnost + termín + sekce; tiskne se jen
  nabízená činnost) se přesunuly z `NABIDKA_PROJ_DEF` do `podminky.nabidkaProj`
  s jazykovými poli (výchozí cizí = slovník). Nový blok **DOLOŽKY PROJ —
  výchozí prázdný a vypnutý** (zaškrtávátko „Tisknout doložky", `{FIRMA}` se
  nahradí). Pro Word nové symboly `{{PROJ_CENA_NEZAHRNUJE}}`,
  `{{PROJ_POZADOVANO_OD_INVESTORA}}`, `{{PROJ_TERMINY}}`, `{{PROJ_DOLOZKY}}` —
  dnešní šablony PROJ (v3–v5) mají tyto bloky pevně, Word je ponese až nová
  šablona (návrh na příští dávku).
- **Rozšíření (Q6):** typ smlouvy (OCK i PROJ), „Cena nezahrnuje" krycího
  listu (OCK i PROJ), licence k PD a pojištění projektanta jsou ve Firmě;
  prefilly krycích listů už nemají literály. Ceny AD a variant SP zůstávají
  pro ceník PROJ (mimo Firmu).
- **Kapitola V.:** věta „5 let záruka na celé dílo." vypadla z výchozího textu
  ve všech jazycích (záruka z krycího listu, P10.7).
- **Francouzština kapitol IV.–VI. a doložek (Q3):** výchozí FR texty
  v `DEFAULT_FIRMA` (dosud žádné — FR nabídka tiskla češtinu s upozorněním).
  Seznam ke kontrole rodilým mluvčím: `podklady/367_PREKLADY_KONTROLA.md`.
- **Nastavení:** karta OCK = typ smlouvy, „Cena nezahrnuje", blok „Věty
  platebního kalendáře" (8 vět × 4 jazyky, šedá nápověda = co se vytiskne);
  karta PROJ = typ smlouvy, licence, pojištění, „Cena nezahrnuje", blok
  „Texty nabídky PROJ" (termíny `sekce | činnost | termín`); kapitoly nabídky mají nově
  i pole FR, aby šly francouzské texty opravit po kontrole.
- **Testy:** `src/test_podminky_texty.js` 50 kontrol — proti v19.10.6
  (`dd21d37`) padá (4 selhání a výjimka), po změně **50 / 0**;
  `test_nabidka_kapitoly.js` upraven (záloha češtinou se zkouší na firmě bez FR
  polí; nově výchozí FR bez upozornění a kapitola V. bez záruky);
  `overit_podminky_firma.mjs` 26 kontrol. Mutace „#367b: …“ 8 v `mutace_jadro.mjs`; cílený běh `#367` (a + b) **18 / 18** chycených, `--kontrola` 272 úseků.

## v19.10.6 — #367 fáze 2a: platební podmínky OCK a PROJ z Nastavení → Firma (větev claude/v8-367-firma)

**Kolo `--jen build,sady,staticke` nad 260df3e (v19.10.6, 19. 10. 2026):** sady 270 prošlo / 1 selhalo / 6 přeskočeno — selhal jen `overit_plan_plateb.mjs` (plán plateb PROJ je nově na kartě PROJ, harness otevíral kartu OCK; upraven, samostatně **49 / 0**). Přeskočeno: `test.js` (ostrý ceník) a 5 harnessů s firemními podklady (`KNG_PODKLADY` v sezení nebyly). Statické 3/3. Cílené mutace `#367`: jádro **10/10**, server **2/2**; `--kontrola` jádro 264, server 541 úseků. Plné mutační kolo neběželo.

Dávka V8a (koordinace „ŘÍDÍCÍ 19.10“), nad `origin/claude/integrace-16-10`
(`e3995e6`). Rozhodnutí J. V. 19. 10. 2026 k náhledu
(https://claude.ai/artifact/UZC5zQB14xBBvkN1MMdnPE, návrh
`podklady/367_NASTAVENI_FIRMA_NAVRH.md`): „Varianta B + z kódu vše převést do
Firma“, Q1–Q6 podle doporučení (Q4 zatím doporučené, izolované v jedné konstantě).

- **Nový modul `src/podminky.js`:** jediná továrna dnešních hodnot
  `PODMINKY_VYCHOZI` (splatnost 14 / 14 dní, zálohy 0 / 30 / 50 / 70 %
  s milníkem „po podpisu smlouvy“, výchozí 50 %, 40 % po zahájení montáže,
  10 % po předání, zádržné Ano / Ne bez procent, záruka 60 měsíců, pokuty 0
  a 0,05 % / den, číselník sazeb, limit 10 %). `podminkyEf(firma)` slučuje
  Firmu s továrnou **při čtení, po polích** (neplatná uložená hodnota → továrna),
  takže prázdné Nastavení, starší `_nastaveni.json` i starší online firma
  tisknou beze změny. `podminkyVady` / `podminkyCiste` pro zveřejnění.
- **Q4 (rozhodnutí J. V. 19. 10. 2026: „Nedovolit zveřejnit“):** `PODMINKY_SOUCET_BLOKUJE = true` — součet záloha + faktura 2
  + konečná ≠ 100 % zablokuje zveřejnění (prohlížeč i server) a v Nastavení
  svítí červeně. Přepnutí na „jen upozornění“ = jedna konstanta.
- **Krycí listy bez literálů:** `kryci.js` (splatnost, volby a výchozí záloha,
  faktura 2, konečná, zádržné ×2 včetně procent, záruka, pokuty, limit,
  dopočet faktury 2) a `kryci_proj.js` (splatnost, pokuty, limit) berou hodnoty
  z Firmy; rozbalovátka mají `o` jako getter nad Firmou. `NABIDKA_PROJ_SAZBY`
  splatnost čte Firmu. Zdroj u pole: „Nastavení → Firma“. `KRYCI_POKUTY`,
  `KRYCI_ZALOHY`, `KRYCI_LIMIT_POKUT` zůstávají jen jako znění továrny.
- **Zamčené varianty beze změny:** zmrazené hodnoty mají přednost; procenta
  zádržného (dřív bez předvyplnění) se zamčené variantě z Firmy nedoplní.
  Rozpracované varianty bez ručního přepisu převezmou změněný standard (Q2).
- **Firma a server:** `firmaLzeZverejnit` odmítne vadné podmínky,
  `firmaKZverejneni` nese čistou kopii, `firmaShodaSOnline` hlásí „Platební
  podmínky“; `netlify/lib/jadro_moduly.cjs` načítá `podminky.js`.
- **Nastavení → Smlouvy / Šablony (`src/ui/podminky_ui.js`):** společný blok
  (platnost nabídky, sazby pokut, limit), přepínač **OCK · ocelová konstrukce |
  PROJ · projekce**; karta OCK = platební podmínky OCK se živým součtem,
  smluvní standardy OCK, kapitoly nabídky (beze změny — doplnění kapitol řeší
  dávka O3); karta PROJ = podmínky PROJ, způsob fakturace PROJ, plán plateb
  projekce. Přepínač filtruje tabulku šablon (volba „všechny šablony“).
  Štítky „výchozí / upraveno“, tlačítka „Zapsat výchozí hodnoty do Firmy“
  a „↺ Vrátit platební podmínky na výchozí“. Měnit smí jen administrátor,
  ostatní vidí pole vypnutá.
- **Testy:** `src/test_podminky.js` 74 kontrol (továrna = dnešní výstup,
  propis Firmy do OCK i PROJ, ruční přednost, zamčená varianta, neplatná data,
  vady, zveřejnění, přepínač Q4, žádný literál v prefillech) — proti
  `e3995e6` **44 prošlo / 30 selhalo**, po změně **74 / 0**;
  `overit_podminky_firma.mjs` (prohlížeč, 22 kontrol; nad starým sestavením
  spadne); `netlify/test_funkce.mjs` +4 (zveřejnění, součet 105 %, vadná
  splatnost, obchodník 403) — proti `e3995e6` 3 selhaly, po změně 249 / 0.
  Mutace „#367: …“ 10 v `mutace_jadro.mjs` (`podminky.js` přidán do JADER),
  2 v `netlify/mutace.mjs`.

## v19.10.5 — #151: opravy nočního zálohování N1–N4 (větev claude/o4-zalohy)

**Testy nad v19.10.5 (19. 10. 2026):** `spust_testy.sh --smoke` **270 prošlo / 0 selhalo / 6 přeskočeno** (`test.js`, 5 harnessů bez `KNG_PODKLADY`), vč. `overit_online` (samočinná záloha, přehled, obnova). Mutace serveru filtrem `zaloh` (sady test_zalohy, test_funkce, test_obnova, test_prava, test_obnova_nanecisto, test_uklid) **22/22 chycených**, žádná nepřežila; `--kontrola` 549 úseků. Statická kontrola údajů čistá.

Dávka O4 (koordinace „ŘÍDÍCÍ 19.10“), nad `claude/z1-zalohy` (`421f556`).
Opravuje nálezy N1–N4 kontroly zálohování
(`podklady/151_ZALOHOVANI_KONTROLA_2026-10-19.md`, roadmapa **#151** → hotovo).
N5 (retence) a N6 (kopie mimo Netlify) čekají na rozhodnutí J. V.
(roadmapa **#151a**, **#151b**).

- **N1 — ruční záloha nepřepíše noční otisk dne.** „Zálohovat teď“
  (`duvod: rucne`) i otisk při přihlášení správce (`duvod: auto`) se ukládají
  do vlastního slotu `<den>T<hhmmss>-rucne` / `-auto` (`klicVynuceny`,
  `lib/zalohovani.mjs`); klíč `YYYY-MM-DD` patří jen noční funkci. `OTISK_KLIC`
  oba tvary přijímá (přehled i obnova), přehled drží vynucené otisky ve
  vlastním limitu (10, jako otisky před obnovou — B52), takže noční zálohy
  z něj nevytlačí a hlídka #152 nehlásí falešné varování. Klient: „dnešní
  otisk“ pro samočinnou zálohu se pozná podle dne v klíči, přehled ukazuje
  „při přihlášení“. Volba tvaru klíče (`T<hhmmss>-rucne` místo
  `_HHMMSS_rucni` ze zadání): sjednocení s otisky před obnovou (B28).
- **N2 — noční funkce blíž 30s limitu nenarazí.** Otisk čte paralelně po
  dávkách 20 (`ctiPoDavkach`, `Promise.all`) místo záznam po záznamu;
  odpověď nese `trvaniMs` a `velikostB`, `zaloha_nocni` je zapíše do logu
  (a chybu otisku celou přes `console.error`). Opraven komentář o velikosti
  otisku (~20 MB, ~7 GB/rok — retence je N5).
- **N3 — přehled záloh nečte celé otisky.** K otisku se zapíše souhrn
  `souhrn/<klíč>` (zdroj, čas, kdo, počty, velikost, trvání — bez dat);
  `seznamOtisku` čte jen souhrny, starší otisk bez souhrnu dočte celý jako dřív.
- **N4 — test úplnosti zálohy.** `netlify/test_zalohy.mjs` projde kód
  serverových funkcí, najde všechna zapisovaná úložiště a pevné klíče
  a každé musí být v tabulce zálohovaných, nebo výjimek s důvodem; tvrzení
  tabulky ověří skutečný otisk (značka v každém zálohovaném úložišti a klíči).
  Nové úložiště nebo klíč bez zálohy test shodí (ověřeno: vyřazený slovník
  i smyšlené nové úložiště → FAIL).
- **Testy:** nová sada `netlify/test_zalohy.mjs` (29 kontrol) — proti
  `421f556` **9 OK / 10 FAIL** (N1–N3; N4 je nová pojistka, na starém kódu
  projde a padá na vyřazený klíč), po opravě **29 / 0**. Upraveny
  `test_funkce.mjs` a `test_obnova.mjs` (vynucený otisk má slot s časem).
  Mutace serveru: 10 nových (`#151 N1–N4`), upraveny B52 a B58 (změněný kód);
  sada `test_zalohy.mjs` přidána do `mutace.mjs`.

## v19.10.4 — H2: plocha v kartě výjimky na celé m² (V7-N1), B191, B192 (větev claude/h2-drobnosti)

**Výsledky nad 755e84b (19. 10. 2026):** `./spust_testy.sh --smoke` (build bez zvýšení verze, Playwright 1.56.1,
bez KNG_PODKLADY) **270 prošlo / 0 selhalo / 6 přeskočeno** (test.js, overit_manual, overit_nabidka_proj_word,
overit_sablona, overit_sablony_online, overit_sod — firemní podklady). Mutace cíleně: jádro „h2“ 3/3, „blok“ 5/5;
server „h2“ 4/4, „b178“ 9/9, „b168“ 1/1 — bez přeživší; `--kontrola` jádro 257, server 543 úseků.

Dávka H2 (zadání koordinace „ŘÍDÍCÍ 19.10“), nad `origin/claude/integrace-16-10`
(`e3995e6`, v19.10.1). Souběžně běží A2 (v19.10.2) a O3 (v19.10.3).
Roadmapa **#433** (předběžné id).

- **V7-N1 (kontrola V7, B183 volba c):** karta Cenové výjimky ukazovala plochu
  pásu a světlíku „jiné“ na setiny (2,61 m²), schválení ale drží celé m².
  Výchozí volba dávky: karta ukáže **plochu na celé m²** toutéž funkcí jako
  obsah schválení (`vyjimkyM2Schvaleni`, `src/vyjimky.js`) a u plochy, která
  celá není, **poznámku „zaokrouhleno pro schválení“** („3 m² (zaokrouhleno
  pro schválení)“). Pravidlo B183 ani obsah výjimky se nemění — schválení
  neshodí.
- **B191 (audit kola 28, informativní) — opraveno:** blok `CIN_*` z
  `blokyPryc` s nevyváženými značkami (začátek v tabulce a konec za ní,
  značka bez páru — šablona SoD projekce upravená ve Wordu) dřív v dokumentu
  tiše zůstal a smlouva vyjmenovala nenabízenou činnost. `odstranPrazdneBloky`
  (`src/docxgen.js`) teď **hází — dokument nevznikne** s hláškou „Opravte
  šablonu“. Blok mimo seznam (kapitoly nabídek) beze změny. Kontrola už při
  zveřejnění šablony nepřibyla (doporučení v `BEZPECNOST_MEZE.md`).
- **B192 (audit kola 28, informativní) — zmírněno:** mez B168 doplněna o XSS
  (heslo správce v paměti stránky v čitelné podobě, CSP `unsafe-inline`). Okno
  10 min se nově počítá **od zadání hesla**, uložení matice ho neprodlouží
  (`onlineZobrazeniPost`, `src/ui/online_ui.js`; výchozí volba). Heslo vůbec
  nedržet (krátkodobý token) = změna rozhraní, doporučení pro J. V.
- **B193** se dávky netýká (podklad).
- **Testy (pojistka):** `src/test_vyjimky.js` (plocha v kartě na celé m²,
  shoda karty s obsahem u pásu i světlíku, B155 karta) — proti e3995e6
  **104 / 3**, po opravě **107 / 0**; `src/test_sod_proj_rozsah.js` (B191,
  4 kontroly) **36 / 2 → 38 / 0**; nový `src/test_zobrazeni_heslo_okno.js`
  (B192, vyříznutý úsek online_ui.js ve vm) **4 / 3 → 7 / 0**; pokus
  `podklady/AUDIT28_pokus_sod.mjs` P3 otočen (17 / 1 → 18 / 0).
- **Mutace:** jádro „H2 B191: …“ (3), server „H2 V7-N1: …“ (3) a „H2 B192: …“
  (1, sada `test_zobrazeni_heslo_okno.js` přidána do serverového seznamu);
  zadání mutace „B178 zbytek: plocha v obsahu na desítky m²“ posunuto na
  nový tvar (`vyjimkyM2Schvaleni`).

## v19.10.3 — O3: výchozí texty kapitol nabídky se doplní do Nastavení (větev claude/o3-kapitoly-vychozi)

**Kolo `--jen build,sady,staticke` nad 91f8111 (v19.10.3, 19. 10. 2026) — VŠE ZELENÉ:** sady 271 prošlo / 0 selhalo / 6 přeskočeno (`test.js` — ostrý ceník; `overit_manual`, `overit_nabidka_proj_word`, `overit_sablona`, `overit_sablony_online`, `overit_sod` — firemní šablony `KNG_PODKLADY` v sezení nebyly), statické 3/3. Cílené mutace O3 + TD1 (`firma.js`, `nabidka.js`, `kontroly.js`, `preklad.js`, `konfigurace.js`, `online_ui.js`, `nastaveni_ui.js`) 43/43 chycených; celé mutační kroky jádra a serveru se nepouštěly.

Dávka O3 (zadání J. V. 19. 10. 2026 „Doplň výchozí texty do Nastavení rovnou.“),
nad `origin/claude/integrace-16-10` (`e3995e6`, v19.10.1; v19.10.2 drží souběžná
dávka A2). Roadmapa **#431** (navazuje na #282).

- **Příčina** (rozbor V8, `podklady/367_NASTAVENI_FIRMA_NAVRH.md` odd. 8):
  v produkci byly v Nastavení → Smlouvy / Šablony → Kapitoly nabídky pole IV.,
  V., VI. a Doložky prázdná (žlutý rámeček „Česky nevyplněno … nabídka tyto
  kapitoly vypustí“), ač `DEFAULT_FIRMA` výchozí texty má. Uložená firma
  (online `/api/firma` i `_DB/_nastaveni.json`) je z doby před #282 a klíče
  kapitol vůbec nemá; `konfigNahradVMiste()` ji při načtení kopíruje celou
  (výchozí texty zmizí) a `KONFIG_DOPLNIT_KLICE` firmu záměrně vynechává.
- **Oprava (`src/firma.js`):** `firmaDoplnVychoziTexty(f, iPrazdne)` doplní
  CHYBĚJÍCÍ klíče z bílé listiny `FIRMA_KAP_VYCHOZI_KLICE` (kapitoly IV.–VI.
  a doložky CZ/EN/DE; FR výchozí text nemá). Volá se po každém načtení firmy:
  import konfigurace i `_nastaveni.json` (`konfiguraceImport`, s varováním,
  co se doplnilo) a nasazení online firmy (`src/ui/online_ui.js`).
  Identifikace firmy se nikdy nedoplňuje.
- **Vědomé vypuštění = prázdný řetězec** (výchozí volba koordinace): pole,
  které administrátor vymaže, se nedoplňuje a nabídka kapitolu vypustí;
  kontrola před nabídkou ji dál hlásí (K9-N32). Žádná zvláštní značka.
- **Tlačítka (jen administrátor):** „↺ Doplnit výchozí text“ u každé kapitoly
  a jazyka (CZ/EN/DE; vlastní text přepíše po potvrzení) a „↺ Doplnit všechny
  prázdné“ (doplní prázdná pole, vlastní texty ani FR nemění).
- **Zveřejnění:** `firmaKZverejneni` doplněné klíče zveřejní (jsou ve
  `FIRMA_POLE`), `firmaLzeZverejnit` je přijme; panel zveřejnění ukáže rozdíl
  proti online kopii bez kapitol, takže administrátorovi stačí **Zveřejnit**.
- **Test** `src/test_kapitoly_vychozi.js` (51 kontrol; před opravou padá —
  `firmaDoplnVychoziTexty` neexistuje a import nechá kapitoly prázdné).
- **Značka `{TERMIN}` v kapitole V. (TD1, #330) — ROZHODNUTÍ J. V.
  19. 10. 2026 (~11:25 UTC, přes koordinaci): schváleno přesně podle zadání —
  bez odrážky navíc při značce, záloha na standardní lhůtu z Firmy, značka
  nikdy viditelná v tisku, starý text funguje a kontrola radí značku.** výchozí text kapitoly V. (CZ/EN/DE) má místo
  pevného „cca 12 týdnů“ značku `{TERMIN}`; `firmaKapitola(f, base, jazyk,
  termin)` za ni dosadí termín dodání zakázky (týž jako `{{PODM_TERMIN_DODANI}}`,
  s ATYP i ručním přepisem, přeložený; u FR bez vlastního znění česky).
  S termínem v textu se samostatná odrážka „Termín dodání“ nepřidává (náhled
  i Word `{{NAB_KAP_TERMINY}}`, příznak `FIRMA_NAB_TERMINY_TERMIN`). Bez termínu
  platí standardní lhůta z Firmy, jinak „dle dohody“ (nové heslo slovníku) —
  značka nikdy nezůstane v tisku (ani v `firmaPlaceholders` mimo zakázku, tedy
  ani ve smlouvě). Kontrola `terminAtyp`: u textu se značkou mlčí, hlásí jen
  „dle dohody“ a ATYP se smazaným termínem; u starého textu s pevným číslem
  radí „nahraďte číslo značkou {TERMIN}“. Starý text bez značky beze změny.
  Test `src/test_termin_kapitola.js` (39 kontrol; před opravou 26 selže a sada spadne),
  `test_kontroly.js` +10 (před opravou 7 selže), testy #330 v `test_nabidka_kapitoly.js` a
  `test_kontroly.js` převedené na starý text s pevnou lhůtou.

**Po nasazení (J. V.):** Nastavení → Smlouvy / Šablony → Kapitoly nabídky
zkontrolovat doplněné texty → Nastavení → Firma → **Zveřejnit firemní údaje online**.

## v19.10.2 — #356 střecha EXT přes nejvyšší můstek (větev claude/a2-356)

Dávka A2, dokončení #356 podle rozhodnutí J. V. 19. 10. 2026: varianty
**A1 + B1 + C1 + D1 + E1** z návrhu https://claude.ai/artifact/9nMGAMnggiVEByuZoty9Qt.
Nad `origin/claude/integrace-16-10` (e3995e6, v19.10.1); kód převzatý
z `claude/a2-356-navrh` (cherry-pick 75f9fd1).

- **#356 hotovo — střecha přes nejvyšší můstek se připočte:** je-li můstek
  i v nejvyšším nástupišti (D1: můstků ≥ nadzemní nástupiště, táž podmínka
  jako věta specifikace „přetažená i přes nástupní můstek“), přičte jádro
  k ZASTŘEŠENÍ ŠACHTY (EXT) i k PŘÍPLATKU ZA STŘECHU V MĚDI (B1, jedna
  položka) plochu **(šířka můstku + 0,2 m) × hloubka můstku** (A1).
  Oplechování k fasádě beze změny (C1); platí v Modelu 1 i 2 (E1). Bez
  rozměrů můstku nic navíc a nové upozornění `mustekStrecha` (ne zábrana).
  Výsledek jádra nese `strecha` (`m2`, `mustekNahore`, `mustekM2`).
- **Ruční reference** (`src/test_mustky.js`): šachta 1,51 × 1,515 m →
  2,76165 m², můstek 1 300 × 900 mm → +1,35 m² = 4,11165 m²; zkušební ceník
  13 808,25 → 20 558,25 Kč nákladu. Ukázkové zakázky (zkušební ceník,
  Model 2): nabídka 1 550 000 → 1 558 000, 1 519 000 → 1 524 000,
  1 951 000 → 1 968 000 Kč.
- **Pojistka:** `src/test_mustky.js` 53/6 → 59/0, `src/test_kontroly.js`
  (37 pravidel, `overit_lista.mjs` čeká 37) 137/1 → 138/0. Zakázky bez
  můstku nebo s můstky jen níž beze změny: otisky výsledku
  `src/test_profil_neznamy.js` 30/0 (pole `strecha` mimo otisk), fuzz
  `src/test_fuzz_invarianty.js` 19/0.
- **Mutace jádra #356 +5** (plocha, přesah, podmínka, měď, upozornění).
- Příručka: kapitola 11 (můstky) a „Co je nového ve verzi v19.10.2“;
  roadmapa #356 → hotovo.

---

## v19.10.1 — B189: výchozí režim DPH ve smlouvě o dílo realizace podle rozhodnutí J. V. (větev claude/o2-b189)

**Kolo `--jen build,sady,staticke` nad 542d0ef (v19.10.1, 19. 10. 2026) — VŠE ZELENÉ:** sady 274 prošlo / 0 selhalo / 1 přeskočeno (`test.js`, ostrý ceník), statické 3/3. Mutace cíleně: `B189` jádro 8/8 + server 1/1, `DPH` 13/13, `sod`/`SoD` (filtr nerozlišuje velikost písmen) 28/28; `--kontrola` jádro 254, server 539 úseků. Podklady: šablony z Disku v `KNG_PODKLADY` (CN v8–v15 + EN/DE/FR v15, PROJ v3 i jako `Sablona_NABIDKA_PROJ.docx`, v4, v5, EN, SoD v1/v2, plná moc), SoD realizace v3 a projekce v4 vyrobené `vyrob_sablony.js`, příručka v19.10.1 vyrobená `manual/snimky_auto.mjs` + `sestav.sh` (22 snímků; první běh kola padl jen na `overit_manual` se starou příručkou v25.9.3 z Disku).

Dávka O2 (zadání koordinace „ŘÍDÍCÍ 18.10“), nad `origin/claude/integrace-16-10`
(`62bd0b6`, v18.10.15). Řeší střední nález **B189** z auditu kola 28 (roadmapa
**#430**) rozhodnutím J. V. 19. 10. 2026.

- **Výchozí režim (`kryciDphRezimVychozi`, `src/kryci.js`):** DIČ zákazníka
  **CZ… → přenesená daňová povinnost (tuzemsko, § 92e ZDPH)** — jako pevná věta
  šablony v2; **bez DIČ → česká DPH**; **DIČ jiného státu EU i mimo EU → bez
  výchozí volby** (pole „— nevybráno —“; rozhoduje místo stavby). Ruční volba
  má vždy přednost, uložená volba ani zmrazené předvyplnění zamčené varianty
  se nemění.
- **Zábrana tisku (fail-closed):** `sodDphZabrana` (`src/sod.js`) — bez
  zvoleného režimu smlouva o dílo realizace nevznikne. `sodData` hází (registr
  dokumentů → serverová i místní šablona), `dokumentZabrana('sod')` zhasne
  tlačítko s toutéž větou, pod tlačítkem svítí důvod a tlačítko *Přejít na
  volbu režimu DPH* (`src/ui/sod_ui.js`). Vlastní znění režimu se počítá jako
  volba (symboly zůstanou `{{…}}`). SoD projekce a plné moci se netýká.
- **Věty DPH:** tuzemská přenesená povinnost má vlastní větu (odlišnou od
  reverse charge čl. 196) už od šablony v3 — nový symbol ani věta nepřibyly,
  EN/DE/FR beze změny. Znění všech vět je **předběžné do kontroly účetní**;
  do `podklady/SOD_EN_KONTROLA.md` přibyl oddíl o výchozí volbě a otázky
  (5) odkaz na § 92e / „domestic reverse charge“ a (6) věta pro zákazníka mimo
  EU se stavbou v ČR.
- **Testy:** `src/test_sod_en.js` 2c, oddíl B189 (10 kontrol: CZ, bez DIČ, EU,
  mimo EU, zábrana v registru i v UI, ruční přednost, vlastní znění, zamčená
  varianta) — proti 62bd0b6 **40 prošlo / 7 selhalo**, po opravě **47 / 0**;
  pokus `podklady/AUDIT28_pokus_sod.mjs` P1 otočen (18 / 0). Mutace „B189: …“
  8 v `mutace_jadro.mjs` (dvě zastaralé mutace DPH nahrazeny), 1 v
  `netlify/mutace.mjs` (UI zábrana; sada `test_sod_en.js` přidána do SADY).
- **Zápis:** `BEZPECNOST_MEZE.md` a audit (B189 vyřešeno), roadmapa #430
  hotovo, příručka (kap. 24, „Co je nového ve verzi v19.10.1“).

## v18.10.15 — B188: obnova matice zobrazení ze zálohy jen s heslem správce (větev claude/o1-b188)

**Celé testovací kolo K2 nad d3fda27 (v18.10.15, 18. 10. 2026) — VŠE ZELENÉ:** build OK, příručka v18.10.15 (22 snímků); sady s podklady 274/0/1 (přeskočen jen `test.js`, ostrý ceník); mutace jádra 248/248; mutace serveru 538/538 v 56 skupinách, 0 přeživších, 0 chybně zadaných; statické kontroly 3/3. Podklady: 31 šablon z Disku, PROJ v3 i jako `Sablona_NABIDKA_PROJ.docx` (B193), SoD realizace v3 a projekce v4 vyrobené z testovaného SHA. **Integrace do `test`: fast-forward 1cbab3a → c9577ed 19. 10. 2026 (pokyn J. V. „pushni do test“).**

Dávka O1 (zadání koordinace „ŘÍDÍCÍ 18.10“), nad `origin/claude/integrace-16-10`
(`cdca5f3`, v18.10.14). Opravuje střední nález **B188** z auditu kola 28
(roadmapa **#429**): B168 chtěl heslo správce jen u `POST /api/zobrazeni`,
obnovou ze zálohy šla matice zapsat bez něj.

- **Server (`netlify/functions/obnova.mjs`):** mimo náhled se volá
  `potvrdHesloSpravce`, kdykoli by obnova matici zapsala (`obnovaNeseMatici`:
  část `zobrazeni` vybraná a záloha ji nese jako objekt) — ze **souboru**,
  z **otisku** i v **dávce** rozpracované obnovy. Ověří se před zámkem
  a otiskem; bez hesla / se špatným heslem 401 (`kod: 'hesloSpravce'`), série
  429 — nic se nezapíše. Náhled heslo nechce.
- **Obrazovka obnovy:** heslo se vyžádá týmž dialogem a s toutéž 10min pamětí
  jako panel Zobrazení (B168); u otisku s účty jeden společný dialog. Zrušený
  dialog obnovu zastaví s hláškou (lze odškrtnout část „zobrazení“).
- **Další cesty zápisu matice prověřeny:** serverově jen `/api/zobrazeni`
  (heslo, B168) a obnova; import konfigurace i migrace v prohlížeči jdou na
  server týmž `/api/zobrazeni`. Jiné endpointy `program/zobrazeni` nezapisují.
- **Testy:** `test_zobrazeni_heslo` +10 kontrol (oddíl B188; proti cdca5f3
  selhalo 7), `test_obnova` (B100 matice teď s heslem), `overit_online`
  (+4: dialog u otisku, paměť hesla, soubor s maticí bez hesla se neobnoví),
  pokus `AUDIT28_pokus_obnova_matice.mjs` P3 otočen (401). Mutace „B188: …“
  (3) v `netlify/mutace.mjs`, mutace B77 obnovy přepsána na nový tvar podmínky.
- **Příručka:** Co je nového a kap. 30 — obnovu nastavení zobrazení potvrzuje
  správce heslem.

## v18.10.14 — kontrola rozhodnutí 16.–18. 10.: SoD DPH, skladné, DE/FR, #380, #425, B183 (větev claude/v7-kontrola)

Dávka V7 (zadání koordinace „ŘÍDÍCÍ 18.10“), nad `origin/claude/integrace-16-10`
(`8480133`, v18.10.11). Ověřeno, že rozhodnutí J. V. z 16.–18. 10. 2026 jsou
v kódu, příručce, překladech EN/DE/FR a roadmapě; výsledek
v `podklady/KONTROLA_ROZHODNUTI_V7_18_10.md` (9 rozhodnutí, opravy V7-1 až
V7-7, nálezy V7-N1, V7-N2). Změny chování žádné.

- **Kód sedí** u všech bodů: režim DPH volbou a výchozí podle DIČ (CZ /
  bez DIČ / mimo EU → česká DPH, EU → reverse charge EU), skladné z Firmy
  v Kč / v eurech kurzem ceníku, SoD EN/DE/FR se zábranou bez šablony,
  SoD projekce v4 (#380 B), #425 beze změny, #355, #366, B165.
- **Příručka kap. 24:** mimo EU (V7-1), skladné v eurech a `{{SOD_SKLADNE}}`
  (V7-2), nadpis i DE/FR, „před zveřejněním kontrolují rodilí mluvčí“ místo
  „zkontrolovaný“, věty DPH a výčet činností v4 v jazyce smlouvy (V7-3).
- **B183 volba (a) — znění meze:** komentář `vyjimkyPlochyJadra`
  (`src/vyjimky.js`), komentář v `netlify/test_vyjimky.mjs`, příručka kap. 19
  a Co je nového v17.10.5 říkaly „±0,5 m² / o půl m² a víc“; obsah drží celé
  m², nekrytý nárůst je až těsně pod 1 m² (V7-6). `BEZPECNOST_MEZE.md` už
  sedělo.
- **Roadmapa:** #380 `hotovoV` a verze Q7 v18.10.8 + EN/DE/FR v4 (V7-4); #425
  `kde` mířil na neexistující `netlify/lib/vyjimky_server.mjs`, razítko
  `pozadal` (V7-5); #366 otázka výkladu — odpovídá příkladu J. V. 16. 10.,
  otevřená zůstává jen přípona .2 (V7-7).
- **Mimochodem:** `podklady/SOD_EN_KONTROLA.md` — řádek SoD projekce v4
  EN/DE/FR; `PREDAVKA.md` — dva osiřelé nadpisy po slučování.
- **Nálezy (návrh):** V7-N1 karta výjimky ukazuje plochu na setiny, schválení
  drží celé m² (B183 c); V7-N2 výchozí DPH podle DIČ nezohledňuje místo
  stavby (účetní, SOD_EN_KONTROLA bod 1).
- **Výsledky:** `./spust_testy.sh --smoke` (bez KNG_PODKLADY, Playwright
  1.56.1) **266 prošlo / 0 selhalo / 6 přeskočeno** (test.js, overit_manual,
  overit_nabidka_proj_word, overit_sablona, overit_sablony_online,
  overit_sod — firemní podklady). `build.py` (KNG_NEZVYSOVAT_VERZI=1),
  `--kontrola-verze`, `roadmapa.py --kontrola` (427), `mutace.mjs --kontrola`
  (520), `mutace_jadro.mjs --kontrola` (247), `kontrola_udaju.py` čisté.
  Mutace nespuštěny (změny jen v komentářích a textech).

---

## v18.10.12 — Testovací kolo 28 a bezpečnostní audit v18.10.11 (B188–B193), oprava B190 (větev claude/kolo28-audit)

Zadání koordinace „ŘÍDÍCÍ 18.10“ (dávka N4), nad `origin/claude/integrace-16-10`
(`8480133`, v18.10.11). Audit rozdílu v17.10.5 → v18.10.11:
`podklady/AUDIT_2026-10-18_v18.10.11.md`, pokusy `podklady/AUDIT28_pokus_obnova_matice.mjs`
a `podklady/AUDIT28_pokus_sod.mjs`, meze v `BEZPECNOST_MEZE.md`.

- **Verdikt:** 0 kritických, 0 vysokých, **2 střední** (B188, B189), 1 nízký (B190,
  opraven), 3 informativní (B191–B193); regrese B151–B187: 0.
- **B188 (střední, otevřeno, #429):** matici zobrazení jde zapsat bez hesla správce
  obnovou ze zálohy (`/api/obnova`, část `zobrazeni`) — B168 tak nezastaví ukradenou
  cookie správce. Návrh opravy ve zprávě.
- **B189 (střední, otevřeno, #430):** výchozí režim DPH podle DIČ — CZ → česká DPH
  (v2 měla přenesenou daňovou povinnost), EU → reverse charge bez ohledu na místo stavby.
- **B190 (nízká) — OPRAVENO:** skladné „1.500“ z Nastavení → Firma dalo ve smlouvě
  „2,- Kč“. `sodSkladneKc` (src/sod.js) přijme jen celé číslo nebo 1–2 desetinná místa,
  jinak `{{SOD_SKLADNE}}` zůstane k doplnění. Test `src/test_sod_en.js` 2c: před
  opravou 2 FAIL, po opravě 37/0; mutace „B190: skladné s tečkou tisíců“ 1/1
  (SKLADNE 3/3, `--kontrola` 248 úseků).
- **B193:** `test_sablona_proj_v4` a `overit_nabidka_proj_word` čekají PROJ v3 pod
  jménem `Sablona_NABIDKA_PROJ.docx` (podklad na Disku je starší); s v3 projdou 41/0 a 63/63.
- **Kolo nad 8480133** (šablony z Disku, `--jen build,sady,staticke`): 268 prošlo,
  2 selhalo (B193, podklad), 2 přeskočeno; statické 3/3. Po opravě (v18.10.12, PROJ v3
  v podkladech): 270 prošlo, 0 selhalo, 2 přeskočeno (po doplnění `cekaNa` k #430).
- Roadmapa #428 (hotovo), #429 B188, #430 B189 (čeká) — předběžná id.
- `podklady/AUDIT27_pokus_vyjimky.mjs`: zápis matice s heslem správce (po B168 padal na 401).

---

## v18.10.13 — hygiena drobných nálezů H1: odhlášení všude, úklid cache Pipedrive a analytiky, čísla zadání textem, XSS karty schvalovatele (větev claude/h1-hygiena)

Zadání koordinace „ŘÍDÍCÍ 18.10“ (dávka H1), nad `origin/claude/integrace-16-10`
(`8480133`). Nálezy B171, B174, B175 (audit 15. 10.) a B186, B187 (audit
18. 10., `podklady/AUDIT_2026-10-18_v17.10.5.md`). Výchozí volby rozhodla
dávka sama (J. V. se neptal), konzervativně a bez změny chování pro běžného
uživatele.

- **B171 — odhlášení odhlásí všechna zařízení.** Obě tlačítka Odhlásit
  (lišta účtu a panel online) mají nápovědu a panel online větu „Odhlášení
  platí pro všechna zařízení…“. *Výchozí volba:* jen česky — rozhraní
  aplikace se nepřekládá (EN/DE/FR jsou jen u dokumentů); žádné potvrzovací
  okno (odhlášení zůstává na jedno kliknutí). Příručka to uvádí od 13. 10.,
  beze změny.
- **B174 — úklid `pd_cache`.** Noční otisk po záloze smaže detail případu
  (kontakty z CRM), seznam případů a počítadlo stropu starší **30 dní**
  a záznam bez zjistitelného stáří (`netlify/lib/uklid.mjs`). *Výchozí
  volba:* 30 dní (`PD_CACHE_UKLID_DNU`); chyba úklidu zálohu neohrozí.
- **B175 — analytika.** Server čistí klíče prvků týmž pravidlem jako
  prohlížeč (`analytikaKlicOrez`: vše od „(“ → „(…)“), i u prvků po
  uživatelích; uložené dny jednou projde noční očista (značka `ocista-b175`,
  přepisuje jen dny, které to potřebují).
- **B186 — čísla zadání uložená jako text.** `importZakazka` převede
  číselná pole zadání OCK a PROJ (i formát v1) z textu na číslo („9“ → 9),
  takže jádro nesčítá řetězce; server zakázku importuje stejnou funkcí
  a ukládá čísla. *Výchozí volba:* jen text s desetinnou tečkou — čárku
  („9,5“) server dál odmítá 400 (B134, B137), nečíselný text zůstává.
- **B187 — `overit_xss.mjs`** prochází kartu výjimky v pohledu
  schvalovatele (sazby, dopad, světlíky „jiné“, payload v názvu pásu).

Testy (každý s pojistkou před/po opravě, doloženo v commitu):
`src/test_odhlaseni_text.js`, `netlify/test_uklid.mjs`,
`src/test_analytika.js` (B175), `src/test_cisla_textem.js`,
`netlify/test_koncova_cena.mjs` (B186), `overit_xss.mjs` (B187). Mutace
v `netlify/mutace.mjs`: B171 (2), B174 (4), B175 (4), B186 (4).

## v18.10.11 — SoD: mutace dávky V3 v sadách, činnosti SoD PROJ v jazyce smlouvy, šablony v4 EN/DE/FR (větev claude/v3b-sod-preklad)

**Ověření pro `test` (koordinace 18. 10. 2026):** celé kolo s mutacemi K1 nad 0dbec56 (v17.10.5): sady s podklady 262/2/1, mutace jádra 222/222, mutace serveru 509/509 (51 skupin), statické 2/3 — všechna selhání (kontrola verze, `test_sod_proj_cislo` část 4, `overit_roadmapu` #425) známá a opravená v integraci (v18.10.5). Sady + cílené mutace S1 nad d138384 (v18.10.11): 271/0/1, statické 3/3, cílené mutace serveru a jádra bez přeživší; oprava harnessu příručky po B168 (`claude/s1-opravy` af15443). Kandidát na `test`: a7f1f60 (v18.10.11).

Zadání koordinace 18. 10. 2026 (navazuje na V3 a V5 #380), nad
`origin/claude/integrace-16-10` (`0bf74e6`, v18.10.10); sloučen i doplněk
V3 `817b378` (symboly `{{SOD_DPH_REZIM}}` / `{{SOD_SKLADNE}}`, výchozí režim
DPH podle DIČ — v integraci chyběl).

- **Mutace V3 v sadách mutací jádra.** `mutace_jadro.mjs`: jádra + `sod.js`,
  `../nastroje/preklad_sod.js`, `../nastroje/vyrob_sablony.js` (výběr sad
  podle názvu souboru), 25 úseků MUTACE (#157 5, #380/#157 1, DPH 7,
  SKLADNE 3, SoD v3 3, preklad_sod 6), rychlé sady SoD v PRIORITA.
  `--kontrola` 247 úseků právě jednou; filtry 25/25 chycených.
- **Názvy sedmi činností SoD projekce v jazyce smlouvy** (#380 V5 —
  `{{SODP_ROZSAH_DILA}}` byl v EN/DE/FR česky). Šest názvů ve slovníku
  (`src/preklad.js`), „Zaměření a zpracování výstupů“ má překlad u činnosti
  (`SODP_CINNOSTI.preklad` v `src/sod.js`) — slovník porovnává bez ohledu na
  velikost písmen a nadpis nabídky „ZAMĚŘENÍ a zpracování výstupů“ by dal
  „sURVEY and processing …“; nadpis nabídky beze změny. Znění jako v čl. II
  přeložených šablon, ke kontrole rodilými mluvčími (SOD_EN_KONTROLA.md).
- **Šablony SoD projekce v4 EN/DE/FR** z české v4 (`--sod-proj-v4` nad v3)
  nástrojem `preklad_sod.js` (nově pracuje s realizací v3 a projekcí v4):
  slovníky v3 převzaty, nová věta přílohy „… for the activities /
  für die Leistungen / pour les prestations: {{SODP_ROZSAH_DILA}} …“,
  záznam „DPZ+DSP“ odstraněn, poznámka k „odst. 5“ zrušena (V5 ověřila, že
  odkaz sedí). Kontrola bez problémů (95 odstavců, 56 symbolů); celá cesta
  ověřená lokálně CZ/EN/DE/FR (výčet jen nabízených činností, žádná zbylá
  značka). Soubory jako přílohy sezení.
- **Testy:** `src/test_sod_en.js` +4 (výčet EN/DE/FR, nadpis nabídky beze
  změny) — bez doplnění 31 prošlo / 3 selhalo, po něm 34/0. Smoke
  266 prošlo / 0 selhalo / 6 přeskočeno (firemní podklady).

---

## v18.10.10 — B168, B176 a zápis nálezů 15. 10. (větev claude/b168-matice-heslo)

Dávka B168 (zadání J. V. 18. 10. 2026 přes koordinaci „ŘÍDÍCÍ 16.10“), nad
`origin/claude/integrace-16-10` (`0dbec56`, v17.10.5). Obranné zpevnění podle
bezpečnostních auditů 15. a 17. 10. 2026. B178 a B179 (O6) beze změny.

- **B168 (střední) — změna matice zobrazení chce heslo správce.** Matice
  řídí i serverová práva (CRM, čtení nákladového ceníku, úpravy ceníku
  v zakázce), ale `POST /api/zobrazeni` chtěl jen roli. Teď pole
  `hesloSpravce` (`potvrdHesloSpravce`, týž limit pokusů jako citlivé akce
  účtů B77), odmítnutí 401/429 s `kod: 'hesloSpravce'`; GET beze změny.
  Klient se ptá týmž dialogem; ověřené heslo drží jen paměť stránky
  10 minut po posledním uložení (výchozí volba dávky, jinak by autosave
  panelu chtěl heslo u každého zaškrtnutí), odhlášení a odmítnutí ho
  zahodí. Zrušené heslo matici neuloží a řekne to hláškou s návodem
  „Uložit teď“ — zaškrtnutí zůstane.
- **B176 (informativní) — neznámé právo už neznamená „povoleno“.**
  `zobrazeniSmi`: administrátor smí vždy, klíč mimo seznam prvků ostatním
  false. Nová statická kontrola: každé právo, na které se kód ptá (src/
  i netlify/), je v seznamu — všechny byly, nic se nedoplňovalo.
- **Zápis nálezů auditu 15. 10.:** roadmapa #426 (B168, B176 — hotovo)
  a #427 (B171, B174, B175 jako drobné úkoly; meze B169, B170, B172, B173,
  B177), `BEZPECNOST_MEZE.md` oddíl „Audit 15. 10. 2026“. Kolize čísla
  B178: nález 15. 10. (nechycená mutace B31) zapsán jako uzavřený
  v15.10.14 (S10, `6d9ecdb`), B178 = nález 17. 10.
- **Testy:** nová sada `netlify/test_zobrazeni_heslo.mjs` (před opravou
  3 OK / 10 FAIL, po ní 13/0); `src/test_zobrazeni.js` B176 (před opravou
  2 FAIL, po ní 0); `overit_zobrazeni.mjs` zrušené heslo a dialog hesla;
  sady a harnessy, které matici ukládají, posílají heslo. Mutace „B168:
  matice zobrazení se uloží bez potvrzení heslem“ a „B176: neznámý klíč
  matice znamená povoleno“.
- **Výsledky:** `nastroje/pred_pushem.sh` 260 prošlo / 0 selhalo /
  6 přeskočeno (firemní podklady mimo repo, `test.js`); cílené mutace
  B168 1/1, B176 1/1, filtr „zobrazen“ 10/10, „B80: právo Pipedrive“ 1/1.
- **Mimochodem:** #425 dostal `cekaNa` (overit_roadmapu chce u odložených
  důvod); stub `dotazHeslo` v harnessech, které ukládají matici.

## v18.10.8 — rozsah díla SoD projekce podle nabídky (#380 Q7; větev claude/v5-sod-proj-rozsah)

Dávka V5 (zadání koordinace „ŘÍDÍCÍ 16.10“, rozhodnutí J. V. 17. 10. 2026 —
varianta B), nad `origin/claude/integrace-16-10` (`9bb7caf`, v17.10.4).

- **Nové — šablona SoD projekce v4** (`node nastroje/vyrob_sablony.js
  --sod-proj-v4 <složka s Sablona_SOD_PROJEKCE_v3.docx> [výstup]`, funkce
  `sodProjV4`). Z v3: věta přílohy č. 1 „… na vypracování dokumentace
  DPZ+DSP včetně zajištění inženýringu tj. … včetně nabytí právní moci …“ →
  „… na činnosti: `{{SODP_ROZSAH_DILA}}` – objekt …“ (symbol v jednom běhu
  s písmem původního textu); sedm činností v čl. II (Předmět díla) a čl. III
  (Termíny plnění) ve značkách `{{CIN_<X>_ZAC}}`/`{{CIN_<X>_KON}}`
  (ZAMERENI, DPZ, IC_DOSS, POVOLENI, DPS, EZC, VYBER) i s prázdným odstavcem
  před odrážkou; věta o předání díla v čl. III ve značkách není. Kotvy
  (nadpisy článků, začátky odrážek, věta přílohy) musí být právě jednou,
  jinak nástroj skončí chybou. Výroba nad skutečnou v3 z Disku: „✓ … symbolů
  56 (vstup 41), značek činností 14, XML bez vad“. Hotový soubor se do repa
  necommituje (firemní text).
- **Nové — aplikace plní rozsah díla.** `sodProjData` → `sodProjRozsah`
  (`src/sod.js`): výčet nabízených činností plnými názvy jako v čl. II
  (`sodProjRozsahText`, „…, … a …“; kdyby J. V. chtěl zkratky, mění se jen
  ona), nenabízené činnosti do `blokyPryc`. Sekce Kalkulace PROJ podle vět
  plateb staré šablony (`PLAN_SODP_STARE_CINNOST`): zaměření → zaměření,
  DPZ → DPZ, IČ → IČ DOSS i podání a vyřízení povolení, DPS → DPS,
  EZČ → EZČ i výběr dodavatele. Nabídka vrací `nabizeneSekce`
  (`src/nabidka_proj.js`). Generátor: `odstranPrazdneBloky(xml, ph,
  blokyPryc)` odstraní blok ze seznamu celý i bez symbolu (`src/docxgen.js`,
  předává `src/dokumenty.js`). Odrážky čísluje Word — po vypuštění jdou
  a), b), c) … souvisle. Šablona v3 (bez značek a symbolu) dává smlouvu jako
  dřív.
- **Odkaz „odst. 5“ v čl. VII — ověřeno, bez opravy.** Podle číslování
  článku (odstavce 1–7, ověřeno i vykreslením v LibreOffice) je odst. 5
  „Kterákoliv ze smluvních stran je oprávněna požadovat … potvrzení
  kteréhokoliv oznámení poštou“ — přesně to, na co věta odst. 6 („…
  požadovat potvrzení oznámení poštou dle odst. 5.“) odkazuje. Odkaz je
  správný; `sodProjV4` ho podle číslování hlídá a chybný by opravil (test
  s „odst. 4“ → 5). Odkazy „článku II odst. 4“ (čl. IX) a „bodu III.“
  (čl. V) se vypouštěním činností nemění (činnosti jsou písmena, ne odstavce).
- **Meze:** studii, projednání studie, kolaudaci a geodetické zaměření
  šablona v předmětu díla nemá — výčet je nebere. Nabídka bez kterékoli ze
  sedmi činností nechá `{{SODP_ROZSAH_DILA}}` ve Wordu vidět. Výčet
  v cizím jazyce překládá `tr()` — názvy činností slovník zatím nemá
  (zůstanou česky), SoD je dnes jen česky.
- **EN/DE/FR šablony SoD (dávka V3) se v této dávce nemění.** Po zveřejnění
  v4 je potřeba jazykové verze přegenerovat z v4 nástrojem
  `nastroje/preklad_sod.js` (V3), jinak nebudou mít symbol rozsahu ani
  značky činností (budou se chovat jako v3).
- **Postup nasazení (udělá J. V.):** šablonu `Sablona_SOD_PROJEKCE_v4.docx`
  nahrát na Disk vedle v3 (složka Kalkulator NextGen / Sablony, v3
  nepřepisovat); v aplikaci (test i ostrá zvlášť) jako administrátor
  **Nastavení → Šablony → Šablona smlouvy o dílo — PROJEKČNÍ PRÁCE →
  „Nahrát novou českou verzi…“** → vybrat v4. Krok Kontrola musí ukázat
  „Proti platné verzi: přibylo SODP_ROZSAH_DILA, CIN_ZAMERENI_ZAC, …“
  (rozsah + 14 značek) a nic nechybí → **Zveřejnit**. Zkouška: zakázka PROJ
  jen s DPZ + IČ + DPS → „Vytvořit smlouvu o dílo PROJ (Word)“ → čl. II
  a) DPZ, b) IČ DOSS, c) podání žádosti, d) DPS; čl. III bez zaměření, EZČ
  a výběru; příloha „… na činnosti: dokumentace pro povolení záměru, …“.
  Podrobně `podklady/POSTUP_SABLONY_SOD_PROJ_V4_18_10.md`.
- **Testy (pojistka):** `src/test_sod_proj_rozsah.js` proti kódu před
  opravou 0/2 (sodProjV4 ani `blokyPryc` neexistují), po opravě 34/0;
  s `KNG_PODKLADY` (skutečná v3 a vyrobená v4) 42/0. Harness
  `overit_sod_proj_rozsah.mjs` (sestavená aplikace, zakázka PROJ jen
  DPZ + IČ + DPS / všechny činnosti / stará v3) 7/7 se syntetickou šablonou
  i se skutečnou v3 a v4. Mutace #380 (`netlify/mutace.mjs`, sada přidána
  do `SADY`) 9/9 chycených, `--kontrola` 510 úseků. Harness S9
  `overit_sod_proj_cislo.mjs` se skutečnou v3 6/6.
  Příručka kap. 24 (nový odstavec „Smlouva o dílo projekce vyjmenuje jen to,
  co nabízíte“) a Co je nového v18.10.3; roadmapa #380 → hotovo.

## v18.10.7 — smlouvy o dílo v němčině a francouzštině, režim DPH a skladné (#157; větev claude/v3-sod-en)

Pokračování dávky V3 podle rozhodnutí J. V. 18. 10. 2026 (přes koordinaci):
SoD i v DE a FR stejně jako EN; #380 Q7 = varianta B, udělá ji dávka V5;
sporná místa EN šablony (DPH u zahraničního zákazníka, skladné) J. V.
upřesní — šablony zatím beze změny, jen oddělená ve slovníku. Verze
v18.10.7 přidělila koordinace (dřív předběžně v18.10.1).

- **Režim DPH volbou a skladné kurzem (rozhodnutí J. V. 18. 10. 2026).**
  Šablona SoD realizace v2 nesla v čl. V natvrdo přenesenou daňovou
  povinnost a hned za ní prohlášení o snížené sazbě DPH — jedno vylučuje
  druhé. Nová česká šablona **SoD realizace v3**
  (`nastroje/vyrob_sablony.js --sod-real-v3`, kotvy právě jednou, jinak
  chyba): věta režimu → `{{SOD_DPH_REZIM}}`, tělo odstavce „3.“ →
  `{{SOD_DPH_PROHLASENI}}` (číslo zůstává kvůli odkazům na „bod 4“), pevná
  částka skladného → `{{SOD_SKLADNE}}`.
  - Krycí list OCK, sekce Smlouva o dílo: pole **Režim DPH ve smlouvě**
    (česká DPH v zákonné sazbě / přenesená daňová povinnost (tuzemsko) /
    reverse charge EU — čl. 196 směrnice 2006/112/ES). Výchozí podle země
    objednatele z předpony DIČ (`kryciDphRezimVychozi`: prázdné / CZ / mimo
    EU → česká DPH, kód státu EU → reverse charge EU); obchodník přepíše,
    zámek po tisku SoD jako u ostatních polí. `sodDphSymboly` (sod.js): věta režimu;
    prohlášení o snížené sazbě jen při české DPH a místě plnění bytový /
    rodinný dům, jinak věta o oznámení změny (druhá věta původního
    odstavce). Vlastní znění režimu symboly nevyplní ({{…}} ve Wordu). Věty
    EN/DE/FR ve slovníku; znění ke kontrole účetní (SOD_EN_KONTROLA.md).
  - Nastavení → Firma: **Skladné … Kč za den** (`skladneDenneKc`, bez
    výchozího čísla). `sodSkladne`: česky „N,- Kč“ (tvar dosavadní
    šablony), cizí jazyk v měně smlouvy `mena.na` (#155, celá eura nahoru);
    `nabidkaData` nově vrací `mena`. Prázdné pole nechá `{{…}}`.
  - Jazykové šablony **SoD realizace v3** EN/DE/FR vyrobené znovu
    (137 odstavců, 56 symbolů, kontrola bez problémů); slovníky v3 převzaly
    překlady v2, skladné je pojmenované místo `[[SKLADNE]]` = symbol
    v měně smlouvy, místa DPH zanikla (věty dodává aplikace).
    `preklad_sod.js` pracuje se šablonami realizace v3 a projekce v3.
- **Nástroj `nastroje/preklad_sod.js` zobecněný na jazyky** `--jazyk en |
  de | fr` (slovník `*.preklad_<jazyk>.json`, výstup `_DE` / `_FR`, překlad
  z pole jazyka, odhad jazyka a zakázaná česká diakritika podle cílového
  jazyka).
- **Pojmenovaná místa** `[[JMENO]]` — záznam `{ misto, en|de|fr, pozn }`
  ve slovníku; neznámé nebo nepřeložené místo se odmítne. V EN, DE i FR
  slovníku SoD realizace: `DPH_REZIM`, `DPH_SNIZENA_SAZBA`, `SKLADNE` —
  změna znění = přepis jednoho záznamu. Anglické šablony vyrobené znovu
  jsou s v17.10.6 bajtově shodné (document.xml).
- **Vyrobeny** `Sablona_SOD_REALIZACE_v2_DE/FR.docx` (139 odstavců)
  a `Sablona_SOD_PROJEKCE_v3_DE/FR.docx` (95), kontrola bez problémů (jazyk
  de 96–99 %, fr 100 %), testzip a převod do PDF v pořádku; předány J. V.
  jako přílohy sezení spolu se slovníky (do repozitáře nepatří). Kontrolní
  seznam termínů DE/FR a pojmenovaná místa v `podklady/SOD_EN_KONTROLA.md`.
- **Aplikace pro DE/FR:** hesla pro splátky, platby PROJ a místo plnění
  jsou ve slovníku od v17.10.6; zábrana bez jazykové šablony platí pro DE
  i FR. Příručka kap. 24 a Co je nového v18.10.7.
- **Režim DPH a skladné — testy:** `src/test_sod_en.js` +10 (režimy,
  prohlášení, vlastní znění, skladné Kč / € nahoru / prázdné; částka
  smyšlená) proti stavu před úpravou 25 prošlo / 5 selhalo, po ní 30/0;
  nový `src/test_sod_real_v3.js` (smyšlený úryvek čl. V a VI) bez
  `sodRealV3` 0/1, po něm 11/0. Mutace 12/12 (dvě částky ve větě
  o skladném napoprvé přežily → test). Celá cesta ověřená lokálně na
  skutečných šablonách v3 CZ/EN/FR (nic se necommituje).
- **Zarovnání se zadáním koordinace (18. 10., 07:52):** symboly
  `{{SOD_DPH_REZIM}}` a `{{SOD_SKLADNE}}` (dřív …_VETA / …_DENNE), výchozí
  režim podle DIČ objednatele, věta reverse charge EU s čl. 196 směrnice.
  Dvě vědomé odchylky: (1) odstavec „3.“ článku V se nemaže a nese
  `{{SOD_DPH_PROHLASENI}}` — ruční číslo „3.“ a odkazy „bod 4“ / „odst. 4“
  (čl. V, XIII) by se po smazání rozešly s číslováním; (2) částka skladného
  není v kódu, ale v Nastavení → Firma — skutečná cena do repozitáře
  nepatří; česky vyjde „N,- Kč“ jako dosud.
  Mutace po zarovnání 14/14 (+ výchozí podle DIČ, DIČ s mezerou a malými
  písmeny — napoprvé přežila → test). `overit_zobrazeni.mjs` zachytil
  v krycím listu slovo „objednatel“ (krycí list mluví o zákazníkovi) →
  volba „reverse charge EU (zákazník z jiného státu EU)“; pak 140/0.
  Smoke 263 prošlo / 0 selhalo / 6 přeskočeno (firemní podklady).
- **Testy (pojistka):** `src/test_preklad_sod.js` proti nástroji z v17.10.6
  14 prošlo / 5 selhalo, po rozšíření 19/0; `src/test_sod_en.js` +2 (DE
  splátky a místo plnění, FR platby PROJ) 20/0 — hlídají slovník z v17.10.6,
  mutace hesel DE je shodí.
- **Mutace (cílené, oddělená kopie):** 18/18 chyceno (12 z v17.10.6
  znovu + pole jazyka, rozvinutí míst, neznámé místo, odhad jazyka DE/FR,
  dvě hesla DE; mutace „pole jazyka“ napoprvé přežila → test „záznam jen
  s en“). `./spust_testy.sh --smoke` 262 prošlo / 0 selhalo / 6 přeskočeno
  (firemní podklady).

---

## v17.10.6 — smlouva o dílo v angličtině (#157; #380 Q7 jen návrh; větev claude/v3-sod-en)

Dávka V3 (zadání koordinace „ŘÍDÍCÍ 16.10“, rozhodnutí J. V. 16. 10. 2026:
anglická SoD = překlad české šablony ke kontrole rodilými mluvčími),
nad `origin/claude/integrace-16-10` (`9bb7caf`, v17.10.4).

- **#157 hotovo — anglické šablony SoD.** Nový nástroj
  `nastroje/preklad_sod.js`: `--kostra` vypíše odstavce české šablony do
  slovníku (JSON mimo repozitář, značky stylů `<s1>…</s1>`, tabulátory,
  symboly), druhý režim odstavce přeskládá z překladu (vlastnosti odstavce,
  písmo tučných úseků a symbolů zůstávají) a zkontroluje výsledek: symboly
  shodné s češtinou, tabulátory, platné XML, odhad jazyka en, žádná česká
  diakritika. Vyrobeny `Sablona_SOD_REALIZACE_v2_EN.docx` (139 odstavců)
  a `Sablona_SOD_PROJEKCE_v3_EN.docx` (95), kontrola bez problémů; soubory
  a slovníky předány J. V. jako přílohy sezení (firemní texty, v repozitáři
  nejsou). Kontrolní seznam termínů `podklady/SOD_EN_KONTROLA.md`.
- **Aplikace — smlouva v jazyce tisku.** Karty SoD (krycí list OCK i PROJ)
  mají **Jazyk tisku** jako nabídky. Hodnoty, které skládá aplikace, jsou
  v jazyce smlouvy: seznam splátek SoD realizace (`kryciSodPlatby`, lang),
  platby SoD PROJ (`planSodKalendar` s překladem — „Payment after … – € … +
  VAT.“), druh místa plnění (`sodPrelozHodnoty`); slovník `src/preklad.js`
  EN/DE/FR. Čeština beze změny. Částky v eurech podle #155.
- **Bez jazykové šablony smlouva v cizím jazyce nevznikne**
  (`sodJazykZabrana`, `src/ui/sod_ui.js`) — dřív vznikla z české šablony
  s upozorněním „pevný text zůstal český“, tj. český právní text s anglickými
  hodnotami. Hláška řekne, kde šablonu nahrát (Nastavení → Šablony → EN).
- **#380 Q7 — jen návrh koordinaci** (varianty A věta přílohy / B i bloky
  činností v čl. II a III SoD PROJ, doporučeno B); kód beze změny.
- **Testy (pojistka):** `src/test_sod_en.js` (smyšlená anglická šablona,
  žádný firemní text) proti kódu před opravou 8 prošlo / 10 selhalo, po
  opravě 18/0; `src/test_preklad_sod.js` bez nástroje 0/1, s nástrojem 13/0;
  harness `overit_sod_en.mjs` (karty, zábrana v sestavené aplikaci) nad
  v17.10.4 2/4, po úpravě 6/0. `./spust_testy.sh --smoke` 261 prošlo /
  0 selhalo / 6 přeskočeno (firemní podklady), před přidáním harnessu
  a 13. testu nástroje — ty prošly samostatně.
- **Mutace (cílené, v odděleném worktree):** 12/12 chyceno — zábrana vypnutá,
  místo plnění nepřeloženo, platby PROJ česky, splátky OCK česky, bez „the
  remaining“, DPH nepřeloženo; v nástroji kontrola symbolů, tabulátorů,
  písmo symbolu, styl úseku, zahozené pPr, odhad jazyka (původně přežila →
  doplněn test „česky bez diakritiky“).

## v18.10.5 — kontrola rozhodnutí 16.–18. 10. (větev claude/v6-kontrola-rozhodnuti)

Dávka V6 (zadání koordinace „ŘÍDÍCÍ 16.10“), nad
`origin/claude/integrace-16-10` (`0dbec56`, v17.10.5). Ověřeno, že
rozhodnutí J. V. z 16.–18. 10. 2026 jsou v kódu, příručce a překladech
EN/DE/FR; výsledek v `podklady/KONTROLA_ROZHODNUTI_18_10.md` (12 rozhodnutí,
nálezy V6-1 až V6-9). Změny chování žádné.

- **Příručka — Co je nového pokrývá v16.10.1–v17.10.5:** doplněny B155
  (rozsah pásu v kartě výjimky), B163 (plná moc po tisku SoD volná), V4-1
  (rekapitulace PROJ EN/DE/FR) a B180 (rozpis zveřejnění se změnami
  příznaků); nadpisy říkají rozsah verzí. Opraveno „po tisku SoD zamčený
  celý“ (kap. 8, 24, novinky v15.10.14 — kromě údajů plné moci) a „číslo
  SoD se nepředvyplňuje“ (od v17.10.2 návrh).
- **Evidence rozhodnutí:** B165 část 2 → vědomá mez do #425 (J. V. 18. 10.
  „zatím ponechat“) v `BEZPECNOST_MEZE.md`, auditu kola 25 a roadmapě (#420
  hotovo); #422 výchozí volby S12 schválené (1A, 2A, 3A); #423 odkaz na
  B179; audit kola 26 doplněn o rozhodnutí 17. 10.; komentář u překladu
  V4-1 „schválil J. V. 17. 10.“ (slovník beze změny).
- **V4-5 uzavřeno:** registr dokumentů nese „Krycí list zakázky OCK – …“.
  `src/test_kryci_docx.js` +2: před opravou 55/2, po ní 57/0.
- **Předáno:** V6-8 — roadmapa #157 má v detailu vedle rozhodnutí 16. 10.
  i původní „čeká na právníka“ (přepíše V3 při uzavření #157).
- **EN/DE/FR:** nové texty obrazovky (kontrola #355, karta B165, štítky
  cena dle nabídky, zdroj „návrh z čísla nabídky“) do cizojazyčných
  dokumentů nejdou; texty dokumentů z S12, S13 a V4-1 slovník zná.
- **Roadmapa #425** (vlna F, zapsala koordinace v `0dbec56`) neměla
  `cekaNa` → `overit_roadmapu.mjs` padal už nad `0dbec56` (12/1); doplněn
  důvod odkladu, 13/0.
- **Testy:** `./spust_testy.sh --smoke` (bez KNG_PODKLADY) **259 prošlo /
  0 selhalo / 6 přeskočeno** (265 sad; firemní podklady, test.js).
  `kontrola_udaju.py` čistá, `build.py --kontrola-verze` a
  `roadmapa.py --kontrola` (425 položek) čisté. Mutace nespuštěny (změna
  v `src/kryci.js` je jen text názvu, hlídá ho test přímo).

## v17.10.5 — B165: sazby a dopad v kartě cenové výjimky, zbytek B178 (větev claude/b165-karta-vyjimky)

Dávka B165 (zadání koordinace „ŘÍDÍCÍ 16.10“, rozhodnutí J. V. 16. a 17. 10.
2026), nad `origin/claude/integrace-16-10` (`9bb7caf`, v17.10.4).

- **B165 část 1 — schvalovatel vidí, kolik výjimka stojí.** Karta
  Schvalování → Cenové výjimky ukazuje tomu, kdo smí rozhodnout
  (administrátor, právo „Schvalování slevy nad strop role“), u každé
  položky směsi **použitou a ceníkovou hodnotu** (platný ceník), u pásu
  „jiné“ použitou a nejnižší ceníkovou sazbu a plochu m², světlíky „jiné“
  u dveří a **dopad na cenu strany** (OCK cena bez DPH, PROJ celkem) v %
  a Kč — u položky i celkem (`vyjimkyDopad`, `vyjimkyDopadText`). Dopad =
  cena varianty − cena, kdyby položka měla ceníkovou hodnotu. Obchodník
  bez práva rozhodovat vidí dál jen názvy (sazby platného ceníku se mu
  neukážou). Vše přes `esc()`; na obsah výjimky ani cenu vliv nemá.
- **B165 část 2 — vlastní schválení:** zjištěno chování (role s právem
  `sleva.schvalovani` schválí i výjimku, o kterou sama požádala; server
  hlídá jen právo, ne osobu), návrh poslán koordinaci. **Beze změny**,
  dokud J. V. nerozhodne.
- **Zbytek B178 — plocha z výsledku jádra v obsahu výjimky.** U pásu
  „jiné“ nese obsah i plochu z výpočtu jádra (vnější rozměr stěny podle
  profilů a zasklení) a nový klíč `l` se **světlíky „jiné“ u dveří**
  (plocha podle nástupišť a šířky vstupu) — `vyjimkyPlochyJadra`; server
  (`zakazka_kontrola.mjs`, `ctx.jekly`) i prohlížeč počítají týmž JEKLY.
  **Zaokrouhlení na celé m²** (výchozí volba): posun o centimetry u nízkého
  pásu schválení neshodí, změna o půl m² a víc ano; nekrytý zbytek nejvýš
  ±0,5 m² × rozdíl sazeb. Chyba výpočtu = plocha neznámá → schválení
  neplatí (fail-closed).
- **Pro obchodníky:** **výjimky s pásem opláštění „jiné“ schválené před
  v17.10.5 se vrátí do stavu „čeká znovu“** a před tiskem je musí
  nadřízený schválit znovu (změna tvaru obsahu). Výjimky jen se směsí
  ceníku platí dál.
- **Testy (pojistka):** `src/test_vyjimky.js` proti v17.10.4 83 OK,
  8 FAIL + pád (`vyjimkyDopad` chybí, 10 testů B165 neproběhne), po opravě
  105/0 (dřív 88/0; dvě starší kontroly tvaru obsahu upravené na 8 prvků,
  zápis zdvihu „9“ kontroluje meze); `netlify/test_vyjimky.mjs` proti
  v17.10.4 69/3, po opravě 72/0 (zasklení a nástupiště po schválení → 403,
  drobný posun u pásu 1,2 m → 200; pomocník `obsah` s JEKLY jako server).
  Mutace (`netlify/mutace.mjs`): nové B178 zbytek 4/4 (plocha pásu,
  světlíky, zaokrouhlení, server bez katalogu) a B165 4/4 (dosazení
  ceníkové hodnoty, sazba pásu, čísla obchodníkovi, `esc()` názvu pásu);
  upravené starší „výjimky:“ 2/2, B155 1/1, B178 1/1; `--kontrola` server
  509 úseků, jádro 222.
- `python3 nastroje/kontrola_udaju.py` čisté, `roadmapa.py --kontrola`
  424 položek bez nálezu; roadmapa #420 (B165 část 1 hotovo), příručka
  kap. 19 + Co je nového v17.10.5, `BEZPECNOST_MEZE.md` (B165, B178 zbytek),
  audit kol 25 a 26.

## v17.10.4 — oprava B178 a B179 (schvalování výjimek, příznak „cena dle nabídky“; větev claude/o6-b178-b179)

Dávka O6 (zadání koordinace „ŘÍDÍCÍ 16.10“, rozhodnutí J. V. 17. 10. 2026),
nad `origin/claude/kolo26-audit` (`54174ee`, v17.10.1).

- **B178 opraveno — schválený pás „jiné“ nejde zvětšit změnou šachty.**
  Meze pásů počítá jediná funkce `oplasteniPasyMeze` (`src/engine.js`) pro
  výpočet i obsah výjimky (horní hrana zdvih + přejezd, ořez, pás nulové
  výšky vypadne). Obsah pásu = `[stěna, i, název, sazba, odM, doM po ořezu,
  délka stěny]`; změna zdvihu, přejezdu, šířky nebo hloubky, která pás mění,
  vrátí výjimku do „čeká znovu“ (zámek 403). Karta Cenové výjimky ukazuje
  u pásu i **plochu v m² z výpočtu jádra** (`vyjimkyPasyPlochy`,
  `vyjimkyPasPlocha`) — podklad pro B165. Karta je jen česky (není
  přeložená). Výjimky s pásem „jiné“ schválené dřív se schvalují znovu.
- **B179 opraveno — příznak „cena dle nabídky“ jen u příplatků a nikdy
  z ceníku varianty.** `cenikDleNabidkySmi` pustí jen `C.priplatky.*`
  (očista mapy na serveru i v prohlížeči, `cenikDleNabidkyJe` — příznak
  u montáže ve starší platné verzi nic nepovolí). Mapa pro zveřejnění =
  `cenikDleNabidkyProZverejneni(platný ceník, změny správce v relaci)`;
  `progKontext` i sloupec Nastavení → Ceník (zaškrtávátko jen u příplatků)
  ceník varianty nečtou. Návrh osmi položek (S13) a rozpis B180 drží.
- **Testy (pojistka):** `src/test_vyjimky.js` proti v17.10.1 10 FAIL + pád,
  po opravě 88/0; `netlify/test_vyjimky.mjs` 61/4 → 65/0;
  `src/test_cena_dle_nabidky.js` B179 část proti v17.10.1 padá, po opravě
  62/0; `netlify/test_cena_dle_nabidky.mjs` 19/0 (pokus N2: platná mapa bez
  montáže, montáž 1 Kč/h + zámek 403; proti v17.10.1 16/3). Mutace
  (`netlify/mutace.mjs`): B155 3/3 (upravené na nový kód), B178 5/5,
  B179 5/5, upravené starší „výjimky:“ 2/2; `--kontrola` server 491 úseků,
  jádro 219. Harnessy `overit_schvalovani` (smyšlené rozměry šachty — pás se
  ořezává na zdvih + přejezd) 68/0 a `overit_cena_dle_nabidky` (nové chování
  sloupce) 21/0. Smoke s buildem 258 prošlo / 0 selhalo / 6 přeskočeno
  (firemní podklady, test.js).
- Dokumentace: audit kola 26 (B178, B179 opraveno, B182 uzavřeno),
  `BEZPECNOST_MEZE.md` (zbytek B178: světlíky a vnější rozměr stěny; B181),
  roadmapa #424 hotovo, příručka kap. 17 a 19, Co je nového v17.10.4.

## v17.10.3 — můstky: upozornění na přechodové plechy (větev claude/a2-mustky)

Dávka A2 (zadání koordinace „ŘÍDÍCÍ 16.10“, plán víkendu), nad
`origin/claude/integrace-16-10` (e2c773a, v16.10.5). Rozhodnutí J. V.
16. 10. 2026 k roadmapě #355 a #356.

- **#355 hotovo — přechodové plechy u můstků jen upozorní:** výpočet beze
  změny. Nové pravidlo kontrol před nabídkou `mustkyPrechodove`: má-li
  šachta můstky a přechodové plechy jsou v základní ceně nebo v příplatcích
  nabídky, řekne počet můstků, počet nástupišť a které řádky (materiál /
  montáž) se za všechna nástupiště počítají — ať obchodník zváží ruční
  úpravu. Upozornění, ne zábrana (tisk CZ/EN/DE/FR nezastaví); příplatky
  vynechané z nabídky se nehlásí. `src/test_mustky.js` 34/8 → 42/0.
- **#356 do kódu NEJDE (J. V. 17. 10.: „toto přeskoč a připrav mi na pondělí
  detailní vizuální návrh variant“).** Implementace doporučené kombinace byla
  v commitu 75f9fd1 a je revertovaná; kód zůstává ve větvi
  `claude/a2-356-navrh` (nesloučí se). Vizuální návrh variant (a)–(e) pro
  J. V. na 19. 10.: https://claude.ai/artifact/9nMGAMnggiVEByuZoty9Qt
- Kontroly mají 36 pravidel (`src/test_kontroly.js`, `overit_lista.mjs`).
- Mutace jádra +3 (#355), cílený běh chycených 3/3 (v běhu 8/8 i s #356).
- Příručka: kapitola 11 (můstky) a „Co je nového ve verzi v17.10.3“;
  roadmapa #355 → hotovo, #356 → čeká (návrh na 19. 10.).

## v17.10.2 — návrh čísla SoD a zámek po tisku SoD (větev claude/v1-cislo-sod)

Dávka V1 (zadání koordinace „ŘÍDÍCÍ 16.10“, plán víkendu, okno O5), nad
`origin/claude/integrace-16-10` (v16.10.5). Roadmapa #366, rozhodnutí
J. V. 16. 10. 2026: „Aplikace navrhne další číslo SoD z řady (podle čísla
nabídky), obchodník může přepsat; tisk SoD zamkne termín, podpisy
a podmínky."

- **Nové — návrh čísla SoD (V1-1):** pole „Číslo SoD“ v krycím listu OCK
  i PROJ se předvyplní z čísla nabídky — kód CN se vymění za SOD
  (`2026 - OPR - CN - 0412` → `2026 - OPR - SOD - 0412`), řada, oddělovače
  i přípona varianty (.2) zůstávají; starší číslo bez CN dostane SOD před
  pořadí, zakázka bez čísla návrh nedostane (`sodCisloNavrh`,
  `src/zakazka.js`). Zdroj „návrh z čísla nabídky“, ruční přepis má
  přednost, ↺ vrátí návrh. Návrh plní `{{SOD_CISLO_SMLOUVY}}`. Řada SoD se
  na serveru nevede — unikátnost nese číslo nabídky (kontrola duplicit
  a server).
- **Opraveno — zámek po tisku SoD (V1-2):** termíny, podpisy a podmínky už
  zámek SoD zamykal; datum podpisu smlouvy (předvyplněné dneškem, při
  odeslání nabídky se záměrně nezmrazuje) se ale po tisku smlouvy dál
  posouvalo a návrh čísla SoD by se měnil s číslem nabídky. První tisk
  smlouvy teď obojí (a číslo SoD projekce) zapíše do zakázky
  (`zamekPrvniSmlouva`, `kryciZmrazSod`, `kryciProjZmrazSod`); dotisk nic
  nepřepíše, plná moc zůstává volná (B163).
- **Příručka a texty:** kapitola 24 (Číslo SoD), „Co je nového“ v17.10.2,
  roadmapa #366 hotovo. EN/DE/FR: aplikace UI nepřekládá a číslo SoD je
  v dokumentech evidenční kód (`prekladNeutral`, test) — nic k překladu.
- **Testy:** nový `src/test_cislo_sod_navrh.js` (před opravou 2/24, po
  bodu 1 26/0, s bodem 2 53/0; před bodem 2 43/10), upravené
  `test_kryci_cislo_sod` (25/3 → 28/0), `test_sod` (50/0),
  `test_sod_proj_cislo` (24/0), `overit_kryci_cislo_sod` (28/0),
  `overit_sod_proj_cislo` (6/0), `overit_sod` (návrh místo symbolu;
  bez firemních šablon přeskočen). Mutace #366 10/10 (jedna ekvivalentní
  vyřazena), S7 s novými kotvami 5/5.
  Smoke (bez KNG_PODKLADY): 258 / 1 / 6 — jediné selhání `overit_verzi.mjs`,
  protože běh měl v prostředí `KNG_NEZVYSOVAT_VERZI=1`; samostatně 7/0,
  tedy 259 / 0 / 6 (265 sad). Kontrola údajů čistá, verze odpovídá dni.

---

## v17.10.1 — testovací kolo 26 a bezpečnostní audit změn od v15.10.14 (větev claude/kolo26-audit)

Dávka N2 (zadání koordinace „ŘÍDÍCÍ 16.10“, okno O4), nad
`origin/claude/integrace-16-10` (`e2c773a`, v16.10.5). Audit:
`podklady/AUDIT_2026-10-17_v16.10.5.md`, pokusy `podklady/AUDIT26_pokus_*.mjs`.
Celé kolo s mutacemi nad `e2c773a` pouští koordinace.

- **Výsledek auditu:** 0 kritických, 0 vysokých, **2 střední** (B178, B179),
  1 nízký (B180, opraven), 2 informativní (B181, B182). Regrese B151–B167: 0.
  Escapování vlastních řádků specifikace a lešení do Wordu drží (pokus 9/0),
  příznak „cena dle nabídky“ si zakázka sama nepodstrčí, B158/B159/B160/B163
  opravené správně.
- **B178 (střední, OTEVŘENO):** schválený pás „jiné“ až nahoru se zvětší
  zvýšením zdvihu — obsah výjimky nese zadané meze, ne horní hranu stěny
  (pokus: zdvih 9 → 40 m, plocha 26×, zámek 200). Návrh v auditu, oprava O6.
- **B179 (střední, OTEVŘENO):** příznak „cena dle nabídky“ jde do platného
  ceníku z ceníku otevřené varianty a očista pustí každou číselnou cestu OCK
  (pokus: mapa obchodníka → zveřejnění správce → montáž za 1 Kč/h bez
  schválení 200). Návrh v auditu, oprava O6.
- **B180 opraveno — rozpis zveřejnění ceníku ukazuje změny příznaků:**
  `cenikDleNabidkyRozpis` (`src/cenik.js`), `progZverejniRozpis`
  (`src/ui/program_ui.js`) ho připojí; „Ceník beze změny“ jen bez změny
  příznaků. Test `src/test_cena_dle_nabidky.js` +10 (i spuštění funkce
  dialogu vytažené ze zdroje): proti `e2c773a` 41/10, po opravě 51/0.
  Mutace B180 3 z 3 (`netlify/mutace.mjs`, `--kontrola` 481 úseků).
- **Cílené sady (před opravou):** test_vyjimky 59/0, test_cena_dle_nabidky
  (server) 13/0, test_kryci_po_tisku 18/0, test_pd_pristup 54/0, test_prava
  851/0; src: cena_dle_nabidky 41/0, vyjimky 76/0, leseni_specifikace 45/0,
  techspec_vlastni_radky 22/0, slovnik 89/0, kryci_po_tisku 103/0, escape
  37/0; harnessy overit_cena_dle_nabidky 21/0, overit_leseni_spec 15/0,
  overit_xss 370/0. Statické kontroly beze změny (onclick 24, innerHTML 75,
  tajemství 91, `kontrola_udaju.py` čistá).
- Roadmapa #424 (předběžné id).

## v16.10.5 — kontrola rozhodnutí 15.–16. 10. (větev claude/v4-kontrola-rozhodnuti)

Dávka V4 (zadání koordinace „ŘÍDÍCÍ 16.10“, plán víkendu), nad
`origin/claude/integrace-16-10` (= test v15.10.14). Ověřeno, že rozhodnutí
J. V. z 15.–16. 10. 2026 jsou v kódu, příručce a překladech EN/DE/FR;
výsledek v `podklady/KONTROLA_ROZHODNUTI_16_10.md` (18 rozhodnutí 15. 10.,
6 rozhodnutí 16. 10. v roadmapě, nálezy V4-1 až V4-5). Změny chování žádné.

- **V4-1 opraveno — rekapitulace nabídky PROJ v EN/DE/FR:** názvy sekcí
  „EZC – EKONOMICKÁ ZADÁVACÍ ČÁST (celý projekt)“ a „KOLAUDACE (pro 1 ks
  výtahu)“ slovník neznal, takže zůstávaly česky. Doplněna dvě hesla do
  `src/preklad.js` — **NÁVRH PŘEKLADU, čeká na kontrolu J. V.** Test
  `src/test_proj_zbytky_preklad.js` +4: před opravou 70/3, po ní 73/0.
- **V4-2 opraveno — roadmapa:** rozhodnutí 16. 10. tam chyběla. #355
  (výpočet beze změny, jen upozornit; dřív `hotovoKdyz` s opačným
  výpočtem), #356 (plochu připočítat), #366 (návrh čísla SoD z řady),
  #157 (překlad české šablony místo právníka), B165 v #420, #367 odklad
  na 19. 10.; u #355 a #356 odebráno `cekaNa`.
- **V4-3 opraveno — příručka:** do „Co je nového“ doplněny P12 (správce
  může skrýt nákladové sazby PROJ, pak prodejní sazba) a čekání červené
  lišty při startu. Verze a nadpis novinek v příručce ponechány
  (sjednotí integrace).
- **Nálezy bez opravy:** V4-4 — popis B158 v auditu kola 25 tvrdí
  „výchozí stav ne“, od B80 (v15.10.7) má právo `crm.pipedrive` každý,
  dopad B158 je tedy na všechny účty (předáno dávce A1). V4-5 — registr
  dokumentů nese u krycího listu OCK `nazev` „Krycí list – …“ (nikde se
  nezobrazuje).
- **Testy:** `./spust_testy.sh --smoke` (bez KNG_PODKLADY) 251 prošlo /
  1 selhalo / 6 přeskočeno — selhání `test_release_odkaz.js` jen proto, že
  CHANGELOG ještě neměl tento oddíl; po zápisu sada OK, tedy 252 / 0 / 6.
  Cílené mutace nespuštěny (nová kontrola hlídá data slovníku, sady PROJ
  překladů nejsou v `SADY`). `kontrola_udaju.py` čistá,
  `roadmapa.py --kontrola` čistá.

## v16.10.4 — dočištění auditu 25 (větev claude/a1-audit25)

Dávka A1 (koordinace 16. 10. 2026, roadmapa #420), nálezy z
`podklady/AUDIT_2026-10-15_v15.10.6.md`. Postaveno nad test v15.10.14
(`claude/integrace-16-10`).

- **B158 (nízká) — souběh stropu Pipedrive:** čtení a zápis počítadla 30
  čerstvých načtení dealu za hodinu ve výhradním úseku (`vyhradne` v
  `netlify/lib/sdilene.mjs`). 200 souběžných požadavků → nejvýš 30 do
  Pipedrive. Zbytek mezi instancemi funkce v `BEZPECNOST_MEZE.md`.
  `netlify/test_pd_pristup.mjs` 51/3 → 54/0, mutace 2 z 2.
- **B159 (informativní) — Origin „null" a text/plain u zápisů:**
  `prihlaseny()` u zápisu s hlavičkou Origin odmítne `null` a tělo jiného
  typu než JSON (401). Bez Origin (curl, testy) beze změny. Aplikace posílá
  vždy JSON (`onlineApi`), DELETE bez těla dál projde.
  `netlify/test_prava.mjs` 843/6 → 849/0, mutace B159 3 z 3, B17 1 z 1.
- **B160 (informativní) — slovník:** klíče s názvy vlastností
  `Object.prototype` (`hasOwnProperty`, `toString` …) se odmítají na serveru
  i v klientu (`src/slovnik.js`, `src/preklad.js`). `src/test_slovnik.js`
  84/5 → 89/0, `test_prava` +2, mutace 3 z 3.
- **B163 (informativní) — plná moc po SoD:** údaje zmocnitele (`pm*`,
  krycí list PROJ) zůstávají po tisku SoD volné; ostatní zámek SoD beze
  změny. `src/test_kryci_po_tisku.js` 98/5 → 103/0,
  `netlify/test_kryci_po_tisku.mjs` 17/1 → 18/0, mutace 3 z 3 (čtvrtá
  ekvivalentní, vyřazena).
- **B166 (informativní) — harness XSS a CI:** `overit_xss.mjs` hlídá
  `data.cenovaVyjimka`, lištu zámku u aktivní zamčené varianty a žlutou
  lištu #404 se zálohou z localStorage (včetně obnovy). CI má Node
  22.23.2 jako `netlify.toml`.
- **Vědomé meze** v `BEZPECNOST_MEZE.md`: B161 (hlavička odeslané nabídky
  v dotisku), B162a (starší ceníky v online zakázkách), B164 (zámek SoD
  stojí na záznamu tisku od klienta); stav nálezů opraven v auditu
  a roadmapě (#420). B165 čeká na rozhodnutí J. V.
- **Testy:** smoke 252 prošlo / 0 selhalo / 6 přeskočeno (firemní podklady);
  `--kontrola` mutací serveru 460, jádra 205; kontrola údajů čistá. Celé kolo
  pustí koordinace při sloučení.

## v16.10.3 — příznak ceníku „cena dle nabídky" (větev claude/cena-dle-nabidky)

Dávka S13 nad `origin/test` (1cbab3a, v15.10.14). E-mail obchodníka
15. 10. 2026: příplatek „Prosklená stěna vedle šachty" má v ceníku jen
orientační (přehnanou) cenu; po přepsání na reálnou nižší aplikace hlásila
„Ceník varianty je směs platného ceníku a starších cen (1 položka OCK) —
požádejte o schválení nadřízeného…" a zábrana zablokovala tisk nabídky
(server navíc takovou zakázku odmítl uložit — kontrola ceníku B128).
Řešení J. V. 16. 10. 2026, varianta A.

- **Nový příznak položky ceníku `dleNabidky`** (`src/cenik.js`:
  `cenikDleNabidkyJe/Nastav/Ociste`). Mapa `{ 'C.priplatky.x': true }` stojí
  v ceníku vedle cen jako `popisy`: verzuje se a zveřejňuje s ceníkem, otisk
  verze ji nese (jen neprázdnou — ceník bez příznaků má otisk beze změny,
  `PROG_OTISK_VERZE` zůstává 3), zveřejnění ji očistí na známé číselné cesty
  OCK. Ve výchozím ceníku zaškrtnuto osm nabídkových položek za akci; **starý
  ceník bez mapy = nezaškrtnuto** (`CENIK_NEDOPLNOVAT` + `dleNabidky`).
- **Nastavení → Ceník** (jen správce): sloupec „Cena dle nabídky" se
  zaškrtávátkem u číselných položek OCK, poznámka pod tabulkou.
- **Kalkulace OCK → Příplatky:** štítek „cena dle nabídky", po přepsání
  ceny navíc „vlastní cena" (do tisku nejdou). Orientační cena se dál
  předvyplňuje (výchozí návrh J. V.).
- **Bez výjimky, schválení a zábrany:** položka s příznakem PLATNÉHO ceníku
  do směsi nepatří (`vyjimkyObsah`), server ji v kontrole ceníku pustí
  s libovolnou **nezápornou** cenou (`uloCenikProblemy`), automatický
  přepočet rozdělané zakázky ji nepřepíše (`cenikPrepoctiRozpracovane`),
  schvalovatel ji nevidí. Příznak se bere jen z platného ceníku — mapa
  v ceníku zakázky se neporovnává ani nečte (`ULO_CENIK_VOLNE`), podstrčený
  příznak nic nepovolí. Hranice zapsaná v `BEZPECNOST_MEZE.md` (S13).
- **Konkrétní hláška:** varianta, která počítala z platné verze (razítko),
  s běžnou položkou pod ceníkem dostane „Ventilátor (ext): cena pod ceníkem
  — …požádejte o schválení nadřízeného…"; skutečná směs (starší verze,
  přepočet vybraných položek, vyšší hodnoty) má dál znění o směsi. Obsah
  výjimky ani platnost schválení se nemění.
- **Testy s pojistkou:** `src/test_cena_dle_nabidky.js` proti 1cbab3a
  0 OK / 1 FAIL → 32 / 0; `netlify/test_cena_dle_nabidky.mjs` 6 / 7 → 13 / 0;
  harness `overit_cena_dle_nabidky.mjs` 5 / 9 (reprodukuje hlášku z e-mailu)
  → 14 / 0. Upraveny `test_cenik_uplnost.js` (mapa není cena)
  a `test_ukazkove_znacky.js` (třetí nedoplňovaný klíč).
- **Mutace:** cílené „S13" — serveru **12 z 12** (vyjimky, uloziste B128, cenik_stari, cenik, cenik_rady, program), jádra **2 z 2** (engine.js); `--kontrola` 461 / 207 úseků. Sady `src/test_cena_dle_nabidky.js` a `netlify/test_cena_dle_nabidky.mjs` jsou v `SADY`. `test_escape.js`: záznam PROVERENO pro štítky (35/2 → 37/0).
- `spust_testy.sh --smoke` (v16.10.3, bez KNG_PODKLADY): **255 prošlo / 0 selhalo / 6 přeskočeno**; kontrola údajů čistá.
- Příručka kap. 17 (podkapitola „Cena dle nabídky"), roadmapa #423
  (předběžné číslo — 421 má S11, 422 nechávám S12; přidělí koordinace).

**Výchozí volby (zadání J. V., nic nebylo nejasné natolik, abych se odchýlil):**
příznak jen pro ceník OCK (příplatky jsou v OCK); sloupec vidí jen správce;
štítky vidí každý, kdo vidí řádek; záporná cena se nepouští; prázdná nová
zakázka orientační cenu dostane, rozdělaná si vlastní cenu nechá; id roadmapy
předběžné.

**Doplněk po rozhodnutí J. V. 16. 10. (varianta A + „předzaškrtnuté v UI"):**
ceník, který mapu příznaků vůbec nemá (zveřejněný před v16.10.3), ukáže
v Nastavení → Ceník výchozích osm položek zaškrtnutých jako **návrh** (štítek
„návrh" pod tabulkou); do zveřejnění se aplikace chová podle zadání
(nezaškrtnuto = hlídá), **zveřejnění návrh zapíše** do verze ceníku
(`progKontext` → `cenikDleNabidkyDoplnNavrh`, do kopie — ceník varianty
zůstává). Výslovně prázdná mapa `{}` se zachovává (zveřejní se i uloží) a návrh
se jí už nevnucuje. Model `cenikDleNabidkyMaMapu / Navrh / DoplnNavrh`.
Pojistka: `src/test_cena_dle_nabidky.js` proti 7a43370 31 / 2 → 41 / 0,
harness 18 / 3 → 21 / 0; mutace „S13" serveru **15 z 15** (3 nové: návrh pro ceník bez mapy, zápis návrhu, prázdná mapa), jádra 2 z 2; `--kontrola` 464 / 207; smoke po doplňku **255 / 0 / 6**.

**Po nasazení (J. V. / správce):** v Nastavení → Ceník zkontrolovat
předzaškrtnutý návrh a **zveřejnit ceník** (test i ostrá) — teprve tím
příznaky platí. Zveřejnění samotného příznaku projde (otisk ho nese).

## v16.10.2 — lešení a vlastní řádky technické specifikace v nabídce (větev claude/leseni-spec-radek)

Dávka S12, připomínky obchodníka z 15. 10. 2026 (e-mail „online
kalkulak"). Nad `origin/test` (1cbab3a, v15.10.14).

- **Bod 2 — lešení v technické specifikaci řízené kalkulací.** Obchodník měl
  v Kalkulaci OCK oba příplatky „LEŠENÍ - vnitřní" i „LEŠENÍ - vnější"
  v nabídce, tabulka SOUČÁSTÍ DODÁVKY NENÍ ale nesla jen „LEŠENÍ KOLEM OCK
  PRO PROVEDENÍ OPLÁŠTĚNÍ" s výchozím „zajistí objednatel v rámci SP"
  (štítek „výchozí") — opak toho, co nabídka nabízí v kapitole II.
  Nový řádek **LEŠENÍ VNITŘNÍ PRO STAVBU OCK** (před lešením kolem OCK) a oba
  řádky se řídí jedinou funkcí `tsLeseniNeniRadek` (techspec.js), obdobou
  `tsSoklRadek`: lešení v základní ceně → řádek se do dokumentu nedává
  (odvozené prázdno, P8/7 — dodávku říká sekce STAVEBNÍ A PŘÍPRAVNÉ PRÁCE);
  příplatek v nabídce → „nabízeno jako příplatek"; příplatek vyřazený ze
  sloupce Nabídka → „zajistí objednatel v rámci SP". Mimo základní cenu je
  text `prefill` (štítek „z kalkulace"), takže ruční přepis (štítek „ručně")
  i ↺ fungují jako u ostatních polí — na rozdíl od soklu, který je celý
  odvozený. Nabídka OCK: zástupce `TS_NENI_LESENI_VNITRNI`, řádek v náhledu
  i tisku; šablony CN v11–v15 symbol nemají, proto **docxgen naklonuje řádek**
  z řádku `{{TS_NENI_LESENI}}` (`docxRadkyNavic`, `volby.radkyNavic`, data
  `tsRadkyNavic` z nabidkaData) s popiskem v jazyce dokumentu; šablona, která
  symbol ponese, dostane hodnotu do svého řádku. Slovník: popisek EN/DE/FR.
  **Výchozí volby (návrh, zapsáno pro J. V.):** znění popisku převzaté od
  obchodníka („LEŠENÍ VNITŘNÍ PRO STAVBU OCK"); u příplatku v nabídce věta
  „nabízeno jako příplatek" jako u soklu (ne „lze doplnit – viz příplatkové
  ceny" z N49); hodnota přidána do číselníku poznámek k dodávce.
  Testy: `src/test_leseni_specifikace.js` před opravou 0 OK / 3 FAIL
  (přerušeno), po ní 45 / 0; `test_specifikace_cena.js` — 7 kontrol starého
  chování (výchozí text u nabízeného příplatku) upraveno na nové, 71 / 0.
  Mutace jádra „LEŠ 16. 10." 8 z 8. Harness `overit_leseni_spec.mjs` (bod 2
  obrazovka, náhled, tisk; Word CN v11, v13, v14, v15 CZ/EN/DE/FR).
- **Bod 3 — vlastní řádek specifikace se nepropsal do CN.** Příčina:
  `nabidkaData` četla jen pevná pole `TECHSPEC_DEF`; `techspec.extra`
  (tlačítko „+ přidat vlastní řádek", na obrazovce pod nadpisem DALŠÍ
  UJEDNÁNÍ) nečetl nikdo — ani online náhled a tisk (`nabidkaNahledSekce`),
  ani Word (šablona pro ně symbol nemá). Nově `nabidkaData` vrací `tsExtra`
  (prázdné řádky vynechané, popisek i hodnota přes slovník — známé fráze se
  přeloží, vlastní text zůstane, jak ho obchodník napsal) a náhled i tisk CN
  mají sekci **DALŠÍ UJEDNÁNÍ** hned za SOUČÁSTÍ DODÁVKY NENÍ (4. parametr
  `nabidkaNahledSekce`). Ve Wordu se za řádek `{{TS_NENI_PRISTUP}}`
  naklonuje sekční pruh (vzor = pruh SOUČÁSTÍ DODÁVKY NENÍ, převezme
  stínování i sloučení buněk) a řádky; text jde přes `xmlEsc` a `{` jako
  entita (B122), takže `{{…}}` z textu obchodníka se nerozvine. „DALŠÍ
  UJEDNÁNÍ" je v `TS_SEKCE_NAZVY`, aby prázdná sekce nad ním zmizela.
  Slovník: „DALŠÍ UJEDNÁNÍ" EN/DE/FR. **Výchozí volba:** sekce v nabídce se
  jmenuje stejně jako na obrazovce specifikace a stojí za SOUČÁSTÍ DODÁVKY
  NENÍ (před cenou); krycí list ani smlouva se nemění.
  Testy: `src/test_techspec_vlastni_radky.js` před opravou 3 OK / 16 FAIL,
  po ní 22 / 0; `test_platby_ock.js` — textová kontrola volání náhledu
  připouští nový parametr. Mutace jádra „VLR 16. 10." 4 z 4 — první běh
  3 z 4: escapování `{` v POPISKU klonovaného řádku žádný test nezkoušel
  (jen v hodnotě), doplněn test, po něm 1 z 1. Harness
  `overit_leseni_spec.mjs` před opravou bodu 3 24 / 12, po ní 36 / 0
  (Word CN v11, v13, v14, v15 CZ/EN/DE/FR se šablonami z Disku).
  Příručka: kapitola 17 (lešení), 23 (vlastní řádky), „Co je nového".

## v16.10.1 — B155: rozsah pásu „jiné" v obsahu schválené výjimky a v kartě (větev claude/b155-rozsah-pasu)

Dávka S11 nad `test` (1cbab3a, v15.10.14). Rozhodnutí J. V. 16. 10. 2026:
B155 se znovu otevírá a opraví se úzce — do obsahu cenové výjimky přibyl jen
rozsah pásu, schvalovatel ho vidí v kartě. Částky a princip čtyř očí (B165)
do dávky nepatří.

- **Obsah výjimky (`src/vyjimky.js`):** `vyjimkyPasyJine` vrací u pásu
  „jiné" pod ceníkovou sazbou i `odM` (začátek stěny u prvního pásu, jinak
  horní mez předchozího pásu) a `doM` (`null` = až nahoru; u posledního pásu
  vždy `null`, jádro jeho mez nečte). Čísla jako jádro (`+x || 0`): „1" a 1
  dají týž obsah, nečitelný zápis je 0. Obsah `p` = `[stěna, i, název,
  sazba, odM, doM]`. Server i prohlížeč volají tutéž funkci
  (`vyjimkyZamekProblem`, `vyjimkyObsahStran`, karta). Schválený pás 0–1 m
  roztažený na celou stěnu, posunutý na 0–3 m, nebo posun začátku stěny →
  zámek 403, kategorie „čeká znovu"; totéž u dotisku nové strany (B153).
- **Karta výjimek (`src/ui/schvalovani_ui.js`):** „stěna B (Deska, 0–1 m)",
  „stěna B (Deska, od 2,2 m až nahoru)"; desetinná čárka, záporný začátek se
  znaménkem, vše přes `esc()` (`vyjimkyPasRozsah`). `vyjimkyText` pásy
  nevypisuje (jen počet), beze změny.
- **⚠ Zneplatněná schválení:** rozhodnutí o výjimkách **s pásem „jiné"**
  vydaná před v16.10.1 mají jiný obsah → kategorie **„čeká znovu"**, je
  potřeba je **schválit znovu** (jako u B154). Výjimky jen se směsí ceníku
  (bez pásů) se nemění — ověřeno testem (obsah totožný s v15.10.14).
- **Testy:** `src/test_vyjimky.js` 62 → 76 OK (rozsah v obsahu, roztažení,
  posun začátku, posun meze ceníkového pásu pod „jiné", „1" × 1, nečitelná
  mez, výjimka jen se směsí, karta), `netlify/test_vyjimky.mjs` 46 → 59 OK
  (403 po roztažení / posunu / posunu začátku, 200 beze změny se zápisem
  „1", dotisk B153 s roztaženým pásem 403 a beze změny 200). Pojistka:
  proti v15.10.14 padá 10 testů modelu a 4 serverové.
- **Mutace:** nové „B155: obsah výjimky nenese rozsah pásu", „B155: začátek
  pásu vždy ze stěny, ne z předchozího pásu", „B155: karta výjimek rozsah
  pásu neukáže" — chycené 3 z 3; kotvy dvou mutací „výjimky:" posunuté na
  nový kód. Pokus `podklady/AUDIT25_pokus_B155_rozsah.mjs` po opravě: obsah
  pro `doM = 1` a `doM = null` se liší (shoda false).
- Dokumentace: `BEZPECNOST_MEZE.md` (B155 OPRAVENO v16.10.1), audit
  `podklady/AUDIT_2026-10-15_v15.10.6.md`, roadmapa #421.
- **Ověření dávky:** `./spust_testy.sh` 198 prošlo / 0 selhalo / 1 přeskočeno
  (test.js, není v exportu). Celé `node netlify/mutace.mjs` přerušil po
  288 z 452 dvouhodinový limit úlohy sezení — **288 z 288 chycených**, žádná
  nechycená, mutovaný soubor skript vrátil sám. Cílené: „B155" 3 z 3,
  „výjimky" 22 z 22, **„B31: hesloVerze se obnovou sníží" chycená 1 z 1**
  (`test_obnova.mjs`: 2 selhalo — oddíl odhlášení z v15.10.14; hlášení
  kola 25 jako B178 platí pro stav před v15.10.14). Celé kolo pustí koordinace.

## v15.10.14 — rozbor nechycených mutací B8 a B31, doplněné testy (větev claude/mutace-b8-b31)

Dávka S10. Celé kolo nad f8fe243 (v15.10.13): mutace serveru 447 z 449,
nechycené „B8: klíč času zakázky se bere, jak přijde" a „B31: hesloVerze se
obnovou sníží". U obou jde o **díru v testu**, ne v kódu a ne o ekvivalentní
mutaci — kód aplikace se nemění, kotvy v `MUTACE` zůstávají.

- **B8 (nechycená od 923ed48, B151):** test v `netlify/test_prava.mjs` dával
  do rejstříku zakázku se jménem souboru „x-fetch.json", na které se cizí
  tvar převedl. Od B151 se číslo porovnává s rejstříkem přesně, takže cizí
  tvar odmítl už rejstřík a tvarovou kontrolu nikdo nezkoušel. Číslo nabídky
  je ale volný text do 60 znaků (`CISLO_MAX`): zakázka s číslem
  „x');fetch('/')" uložit jde, rejstřík ji nese, a pak tvar hlídá jen B8.
  Test teď do rejstříku dává zakázku přesně s cizím číslem. Mutace 0 z 1 → 1 z 1.
- **B31 (nechycená od 91d6093, B93):** jediný test B31 měnil po otisku heslo;
  B93 pak verzi nastaví na `vz + 1` a mutovaný řádek přepíše. Verzi hesla ale
  zvedá i odhlášení (B6) bez změny hesla — obnova z otisku pořízeného před
  odhlášením by verzi snížila a odvolaná cookie by ožila. Nový oddíl
  v `netlify/test_obnova.mjs` (otisk → přihlášení → odhlášení → obnova
  „přepsat" → verze drží, cookie 401): sada 226 → 232 OK / 0 FAIL (ve zprávě
  commitu 6d9ecdb omylem „225"). Mutace 0 z 1 → 1 z 1.
- Cílené mutace: „B8" 15 z 15 (z toho „B8: klíč času" 1 z 1), „B31" 1 z 1,
  „B151" 1 z 1, „B93" 1 z 1; `--kontrola` 449 úseků; kontrola údajů čistá.
- `spust_testy.sh --smoke` (Playwright z globálních modulů, bez KNG_PODKLADY):
  251 prošlo / 1 selhalo / 6 přeskočeno — selhání `test_release_odkaz.js`
  („popis aktuální verze ze skutečného CHANGELOG") jen proto, že běh začal
  dřív, než CHANGELOG dostal oddíl v15.10.14; po jeho zapsání sada 24/0,
  tedy čistý stav 252 / 0 / 6.

**Integrace do test a celé kolo (koordinační sezení, 16. 10. 2026):** S10
sloučena bez konfliktu (d0e6cab); cílené mutace „B8“ 15/15, „B31“ 1/1.
**Celé kolo s mutacemi nad d0e6cab (16. 10. 01:47–05:05, 198 min): VŠE ZELENÉ**
— sady 257/0/1 (přeskočen test.js), mutace jádra **205 z 205**, mutace serveru
**449 z 449**, statické kontroly 3/3. (První běh přerušil v 01:05 restart
kontejneru; druhý padl na mutaci, kterou přerušený běh nechal v pracovní kopii
— kopie vrácena `git checkout`, kód beze změny.) Fast-forward do `test`.

## v15.10.13 — integrace S9 (číslo SoD v šablonách SoD projekce, v15.10.11) do test (větev claude/integrace-15-10)

`test` už nese v15.10.12, proto sloučení S9 (oddíl v15.10.11 níž) dostává
nové číslo. Kód aplikace S9 nemění (Číslo SoD plní `{{SOD_CISLO_SMLOUVY}}`
od v15.10.9); přidává `nastroje/vyrob_sablony.js --sod-proj-cislo`, testy,
harness a postup `podklady/POSTUP_SABLONY_SOD_15_10.md`.

**Integrace do test (koordinační sezení, 15. 10. 2026):** konflikty jen
v CHANGELOG a `verze.txt`; `test_sod_proj_cislo` 24/0, `--kontrola` mutací
serveru 449 úseků, jádra 205. Šablony v3 a v1_cislo nástrojem vyrobeny nad
šablonami z Disku a ověřeny (testzip, symbol přítomen); na Disk a do aplikace
je nahrává J. V. (postup v podkladech). Sady `spust_testy.sh --smoke`
s 30 šablonami z Disku nad 6c11e14: **257 prošlo / 0 selhalo / 1 přeskočeno**
(test.js). Fast-forward do `test`.

**Celé kolo s mutacemi nad `test` f8fe243 (15. 10. 16:20–20:02, 222 min):**
sady 257/0/1, mutace jádra **205 z 205**, mutace serveru **447 z 449**,
statické kontroly 3/3 → **SELHALO**. Nechycené: **B8** (klíč času v analytice;
nechycená od 923ed48 — B151, v15.10.6) a **B31** (hesloVerze při obnově;
nechycená od 91d6093 — B93, v15.10.2). Ověřeno cíleně na 5a42369 / 8f7be40 /
c9289f3. Oprava: dávka S10 (`claude/mutace-b8-b31`, v15.10.14), pak nové kolo.

## v15.10.12 — integrace S6 (B153 + B154, v15.10.8) do test (větev claude/integrace-15-10)

`test` už nese vydanou v15.10.10, proto sloučení S6 (oddíl v15.10.8 níž)
dostává nové číslo; v15.10.11 je přidělená S9 (číslo SoD v šablonách SoD
projekce). Navíc z koordinace: `nastroje/release_odkaz.py` hlídá dvojí vydání
(existující tag → bez odkazu na nový release, `--chybejici`), projektový skill
`.claude/skills/kokpit-koordinace` (živý kokpit dávek, pokyn J. V.).

**Integrace do test (koordinační sezení, 15. 10. 2026):** sloučení S6 bez
konfliktu v kódu; po sloučení `test_vyjimky` 62/0, `netlify/test_vyjimky.mjs`
46/0, `test_kryci_po_tisku` 91/0, `test_release_odkaz` 24/0; `--kontrola`
mutací serveru 445 úseků, jádra 205. Příručka ze snímků pro v15.10.12. Sady
`spust_testy.sh --smoke` s 30 šablonami z Disku nad cb8eb3b: **255 prošlo /
0 selhalo / 1 přeskočeno** (test.js). Fast-forward do `test`.

## v15.10.11 — číslo SoD ve smlouvě o dílo projekce: šablony SoD PROJ se symbolem čísla (větev claude/sod-proj-cislo)

Dávka S9 (zadání koordinace + `podklady/_SPOLECNE_15_10.md` ve větvi
`claude/davky-15-10`), nad `origin/claude/integrace-15-10` (S7 v15.10.9
+ S8 v15.10.10). Zadání J. V. 15. 10. 2026: „Aktualizuj šablony, aby se nám
do nich číslo SoD propisovalo z krycího listu zakázky ve chvíli, kdy tam
bude vyplněné."

- **Odkud aplikace šablony bere:** jen z centrálních šablon na serveru
  (#139, Nastavení → Šablony, typ `sodProj`); repozitář šablony nemá, Disk
  je archiv a podklad pro testy. Postup a ID souborů na Disku:
  `podklady/POSTUP_SABLONY_SOD_15_10.md`.
- **Výroba šablon:** `node nastroje/vyrob_sablony.js --sod-proj-cislo
  <podklady>` (nová funkce `sodProjCislo`) vloží pod nadpis „SMLOUVA O DÍLO /
  na zhotovení projektové dokumentace" řádek „číslo {{SOD_CISLO_SMLOUVY}}"
  stejně jako u realizace — zarovnání a písmo podtitulu, symbol v jednom
  běhu, nic jiného se nemění; kotva musí být právě jedna, jinak chyba.
  `Sablona_SOD_PROJEKCE_v2.docx` → `Sablona_SOD_PROJEKCE_v3.docx`,
  `Sablona_SOD_PROJEKCE.docx` → `Sablona_SOD_PROJEKCE_v1_cislo.docx`.
- **Chování aplikace beze změny:** vyplněné Číslo SoD z krycího listu OCK
  → smlouva OCK, z krycího listu PROJ → smlouva PROJ (od v15.10.9); prázdné
  → `{{SOD_CISLO_SMLOUVY}}` zůstane vidět k doplnění. Příručka beze změny
  (popisuje už cílový stav).
- **NEHOTOVO — soubory na Disku:** stažení přes konektor Google Drive
  skončilo na oprávnění kontejneru (čtení uloženého výsledku konektoru
  zamítnuto; ruční přepis base64 nespolehlivý), takže v3 a v1_cislo
  z firemních šablon nevznikly a na Disk se nenahrály. Udělá J. V. podle
  postupu (nebo další sezení s povoleným čtením) — nic se nehádalo.
- **Výchozí volby:** jméno `_v3` pro v2 s číslem (nejvyšší další verze),
  `_v1_cislo` pro starou řadu s pevnými platbami (aby „v4" neznamenalo
  starší obsah); řádek čísla jako samostatný odstavec pod podtitulem (jako
  realizace), ne v textu nadpisu; `--sod-proj` (v1 → v2) beze změny, aby
  znovu vyrobená v2 seděla se zveřejněnou.
- **Testy (pojistka před → po):** `src/test_sod_proj_cislo.js` (nový)
  0/1 → 24/0 (část se skutečnými šablonami přeskočena — nejsou v
  KNG_PODKLADY); `overit_sod_proj_cislo.mjs` (nový harness: zápis Čísla SoD
  do obou krycích listů, tisk SoD OCK i PROJ) bez `sodProjCislo` spadne,
  po 6/0; `overit_sod.mjs` doplněn o kontroly S9 nad v3 (běží jen se
  šablonami z Disku). Mutace S9 4 v `netlify/mutace.mjs`, sada v `SADY`.

## v15.10.10 — hodiny v krycím listu jen za vlastní stranu (větev claude/hodiny-po-listech)

Dávka S8 (zadání `podklady/PROMPT_hodiny_po_listech.md` + `podklady/_SPOLECNE_15_10.md`
ve větvi `claude/davky-15-10`), nad `origin/claude/integrace-15-10` (9ead7b5).
Zadání J. V. 15. 10. 2026: „V krycím listu zakázky hodinách PROJ a OCK
zobrazuj vždy jen tu část, která patří do konkrétního krycího listu."

- **Změněno (#414):** tabulka **Hodiny z kalkulace** (konec krycího listu,
  verze Backoffice) má jen stranu svého listu: krycí list OCK jen hodiny
  z Kalkulace OCK, krycí list PROJ jen z Kalkulace PROJ; jeden sloupec
  hodnot se záhlavím OCK resp. PROJ. AD („max. 30 h / měsíc", mimo celek)
  jen v listu PROJ. Nahrazuje rozhodnutí v14.10.2 („sloupec jen vedoucí
  strany", druhá strana „—").
- **Vyřazená / uzamčená strana** (P6: číslo OPR → PROJ, číslo OVP → OCK,
  `jenProj` / `jenOck`) — tabulka hodin v jejím listu není vůbec (žádné
  nuly ani pomlčky); počítá se přes `vysledekStrany` → null.
- **Všechny výstupy stejně:** obrazovka (`kryciHodinyBlok`), tiskový náhled
  (`kryciTiskTabulka`), Word (`docxTeloZeSekci` — hranice tabulky se
  záhlavím `>= 2` sloupce, ať záhlaví nezmizí), data `kryciData` /
  `kryciProjData` (BO; Techdata beze změny bez hodin).
- **API:** `kryciHodiny(zak, varianta, jekly, strana)` a
  `kryciHodinySekce(…, verze, strana)` — strana `'ock'` | `'proj'`, jiná
  hodnota → null.
- **Testy:** `src/test_kryci_hodiny.js` přepsán na nové pravidlo (oba listy,
  vyřazená strana OPR / OVP / jenProj / jenOck, Word OCK i PROJ) — před
  opravou 12/22, po 34/0. Nový harness `overit_hodiny_po_listech.mjs`
  (obrazovka + tisk BO obou listů, číslo OPR i OVP, Techdata) — před 6/10,
  po 16/0. `overit_pripominky_14_10.mjs` upraven (17/0).
- **Mutace jádra:** do `JADRA` přibyly `kryci.js` a `kryci_proj.js`;
  HOD 14. 10. přesměrována na novou hranici (`>= 2` → `> 2`), nové HOD
  15. 10. ×3 (list PROJ s hodinami OCK, list OCK s hodinami PROJ, vyřazená
  strana s tabulkou) — 4 z 4 chycené, `--kontrola` 205 úseků.
- **Výchozí volby (k potvrzení J. V.):** u vyřazené strany se tiskový
  náhled jejího listu beztak neotevře (zábrana dokumentu #377) — hodiny
  se v tom případě hlídají jen v datech tisku; řádek „celkem" zůstává
  i u listu s jediným řádkem.

**Integrace do test (koordinační sezení, 15. 10. 2026):** `claude/integrace-15-10`
= v15.10.7 + S7 (v15.10.9, Krycí list zakázky OCK, Číslo SoD) + S8 (v15.10.10,
hodiny v krycím listu jen za vlastní stranu); konflikty jen v dokumentaci
a příručce (novinky v15.10.9 a v15.10.10 v jednom oddílu). Testy krycího listu
po sloučení: `test_kryci` 129/0, `test_kryci_cislo_sod` 28/0, `test_kryci_hodiny`
34/0, `test_kryci_po_tisku` 91/0, `test_kryci_proj_model` 91/0, Word OCK i PROJ OK.
`--kontrola` mutací serveru 439 úseků, jádra 205. Příručka ze snímků pro
v15.10.10. Sady `spust_testy.sh --smoke` s 30 šablonami z Disku: **255 prošlo /
0 selhalo / 1 přeskočeno** (test.js). Fast-forward do `test`.

## v15.10.9 — Krycí list zakázky OCK a pole „Číslo SoD" (větev claude/kryci-cislo-sod)

Dávka S7 (zadání `podklady/PROMPT_kryci_cislo_sod.md` + `podklady/_SPOLECNE_15_10.md`
ve větvi `claude/davky-15-10`), nad `origin/claude/integrace-15-10` (v15.10.6).
Zadání J. V. 15. 10. 2026: „Krycí list objednávky / SoD přejmenuj na Krycí
list zakázky OCK. Pod číslo nabídky přidej i položku a okno Číslo SOD. To
platí jak pro OCK, tak pro PROJ."

- **Přejmenování:** nadpis stránky (`src/ui/kryci_ui.js`), dokumentu
  (`kryciData` → „Krycí list zakázky OCK — Backoffice / Techdata"), registr
  zámku (`ZAMEK_DOKUMENTY.kryci.popis`) a komentáře. Jméno souboru Wordu
  (`KRYCI_LIST_…`) starý název nenese, beze změny.
- **Pole „Číslo SoD"** (`cisloSod`, BO + Tech, ruční, bez předvyplnění)
  v Základních údajích hned pod Číslem nabídky (CN) — `KRYCI_SEKCE`
  i `KRYCI_PROJ_SEKCE`, každý list má své číslo (OCK = SoD realizace,
  PROJ = SoD projekce). Sekce není v nabídce → doplnit jde i po odeslání
  nabídky, zamkne ho tisk SoD. Objeví se ve výstupech krycího listu
  (tisk, Word, BO i Tech).
- **Smlouvy o dílo:** šablony SoD realizace v1 i v2 mají
  `{{SOD_CISLO_SMLOUVY}}` („SMLOUVA O DÍLO … číslo {{SOD_CISLO_SMLOUVY}}")
  — plní se z krycího listu OCK. **Šablony SoD projekce v1 i v2 symbol čísla
  smlouvy nemají** — aplikace pro ně plní tentýž `{{SOD_CISLO_SMLOUVY}}`
  z krycího listu PROJ; **do šablony SoD projekce ho doplní J. V.** (např.
  do nadpisu „SMLOUVA O DÍLO … číslo {{SOD_CISLO_SMLOUVY}}" jako u
  realizace). `vyrob_sablony.js` se neměnil — vložení odstavce do hlavičky
  smlouvy je rozhodnutí o vzhledu. Prázdné pole = symbol zůstane `{{…}}`.
- **Výchozí volby:** symbol PROJ pojmenovaný stejně jako u realizace
  (`SOD_CISLO_SMLOUVY`, ne nový `SOD_CISLO`) — jeden název pro číslo smlouvy
  v obou šablonách; návrh dalšího čísla řady (#366) mimo rozsah.
- **Testy (pojistka před → po):** `src/test_kryci_cislo_sod.js` (nový)
  6/22 → 28/0; `src/test_kryci_po_tisku.js` 89/2 → 91/0;
  `src/test_kryci_proj_docx.js` (společná pole OCK/PROJ) 2 FAIL → 0;
  harness `overit_kryci_cislo_sod.mjs` (nový) 4 ✗ + pád → 21/21.
  Mutace S7 v `netlify/mutace.mjs` (5), sada `../src/test_kryci_cislo_sod.js`
  v `SADY`.
- Příručka (Co je nového v15.10.9, kap. 24), roadmapa #366.

---

## v15.10.8 — B153 + B154: vysoké nálezy auditu kola 25, B155–B157 uzavřeny (větev claude/b153-b154)

Dávka S6 (zadání `podklady/PROMPT_b153_b154.md` + `podklady/_SPOLECNE_15_10.md`
ve větvi `claude/davky-15-10`), nad `origin/claude/integrace-15-10` (9ead7b5,
v15.10.6). Rozhodnutí J. V. 15. 10. 2026: „153 a 154 proveď dle tvého
doporučení; 155 a 156 řešit nebudeme a uzavři." Verze v15.10.8 (v15.10.7
dostala úprava B80 — přečíslováno na pokyn koordinace).

- **B153** (vysoká) — dotisk dokumentu nové strany do odeslané nabídky
  obešel cenovou výjimku a minimální marži: u zakázky „jen projekce" se
  zamkla nabídka PROJ (OCK se neposuzovala), příznak se vypnul a dotisk
  nabídky OCK se směsí ceníku prošel bez schválení. Server
  (`netlify/lib/zakazka_kontrola.mjs`, dotisk za `rozmerDotisk`) teď volá
  `vyjimkyZamekProblem` s `strany` dotištěných dokumentů (potřeba jen z části
  obsahu té strany — `vyjimkyObsahStran`; schválení musí sedět na celý obsah)
  a `schvalovaniMarzeCasti` (nová, vyčleněná ze `schvalovaniServerMarze`) pro
  slevu té strany → 403 „Pokračujte klonem varianty". Prohlížeč: zábrana
  dotisku `vyjimkyDotiskZabrana` (`src/ui/schvalovani_ui.js`, volaná
  z `dokumentZabrana`) se srozumitelnou hláškou. Dokument bez strany
  (technická specifikace) prohlížeč nezastaví.
- **B154** (vysoká) — rozhodnutí o výjimce nese místo 32bitového otisku FNV-1a
  (dal se dvěma znaky v názvu pásu dopočítat) **celý kanonický obsah**
  (`cenovaVyjimka.obsah`: směs s hodnotami + pásy) a porovnává se přesně
  (`vyjimkaPlati`, `vyjimkaKategorie`, `vyjimkaPrepocti`, klíč rozhodnutí,
  server i UI). `vyjimkyFnv` a pole `otisk` zrušeny. **Výchozí volba:
  rozhodnutí bez uloženého obsahu (staré, s otiskem) se berou jako neplatná —
  výjimka se musí schválit znovu** (karta je ukáže jako „čeká"). Rozsah pásu
  (`odM`/`doM`) do obsahu nepřidán (B155). Rejstřík obsah nenese.
- **B155, B156** (střední) — uzavřeny jako vědomé meze, zapsáno
  v `BEZPECNOST_MEZE.md` (cesta zneužití, dopad, rozhodnutí J. V.); stav
  v `podklady/AUDIT_2026-10-15_v15.10.6.md`.
- **B157** (nízká) — uzavřen jako **záměrné chování** (rozhodnutí J. V.
  15. 10. 2026: cizí obchodník smí měnit volná pole krycího listu odeslané
  nabídky; „pokud je to tak dnes nastavené, tak to neměň"). Kód beze změny;
  chování dokládá `netlify/test_kryci_po_tisku.mjs` 14/0 → 16/0 (+2: volné
  pole cizí odeslané nabídky 200 a autor zůstává, pole nabídky 409 — test
  dokládá stávající stav, proto nemá pojistku „před opravou selže").
  Zapsáno v `BEZPECNOST_MEZE.md`, auditu a roadmapě #420.
- **Testy** (pojistka: před opravou / po ní): `src/test_vyjimky.js` 4 FAIL a pád
  (TypeError, chybí obsah) → 62/0 (+22: B154 kolize „Deska㌷홧", staré
  rozhodnutí s otiskem, jeden znak navíc; B153 části obsahu, `vyjimkyZamekProblem`
  se `strany`, zábrana dotisku v prohlížeči ve vm nad `ui/schvalovani_ui.js`);
  `netlify/test_vyjimky.mjs` 41/5 → 46/0 (B153 podle pokusu: bez schválení
  403 a dotisk se nezapíše, administrátor 200, se schválením 200, sleva OCK
  pod minimální marží 403; dřívější test obsahu u žádosti procházel s
  `undefined === undefined`, teď kontroluje neprázdný obsah).
- **Mutace** (`netlify/mutace.mjs`, obě sady už v `SADY`): nové B154 ×2
  (porovnání 32bitovým otiskem FNV, staré rozhodnutí s otiskem platí), B153 ×4
  (dotisk bez výjimky, dotisk bez marže, část obsahu PROJ bere směs OCK,
  zábrana v prohlížeči mlčí); pět „výjimky:" mutací a #341 přepsáno na nové
  řádky. Kotvy 440 + 202. Cílené běhy: „B15" 11/11, „výjimky" 21/21,
  „#341" 2/2, „P6: server posuzuje" 1/1 (35 z 35 chycených).
- `overit_schvalovani.mjs`: žádost výjimky kontroluje `obsah` místo `otisk`
  (68/0).
- Smoke 247 prošlo / 0 selhalo / 6 přeskočeno (šablony z Disku, KNG_PODKLADY
  nedodány). Celé kolo nespuštěno (dělá koordinační sezení).
- Roadmapa #420 (audit kola 25), příručka (kap. 19 a Co je nového).

## v15.10.7 — B80: čtení z Pipedrive zatím všem uživatelům (větev claude/b80-pipedrive)

Rozhodnutí J. V. 15. 10. 2026 k výchozím volbám v15.10.1: „právo čtení
z Pipedrive zatím přidej všem uživatelům, časem to možná v nastavení změním;
strop načítání je OK; cache je ok“. Větev `claude/b80-pipedrive` je znovu
založená nad `origin/test` (8f7be40, v15.10.4), protože v15.10.1 už je celá
v `test`. Číslo v15.10.7 je první volné: v15.10.5 má P12 a v15.10.6 audit
kola 25. Do `test-draft` / `test` / `main` nic.

- `src/zobrazeni.js`: `crm.pipedrive` má výchozí hodnotu *Obchodník ano,
  Vedoucí ano* (dosud ne/ne). Administrátor právo může odebrat v Nastavení
  → Zobrazení. Server se na matici ptá dál (`pdPristup`).
- Potvrzeno beze změny: strop 30 čerstvých načtení detailu za hodinu na
  uživatele (429) a cache detailu 90 s.
- `NASAZENI_NETLIFY.md`, roadmapa #345 (poznámka, `hotovoV`).

**Testy:** `netlify/test_pd_pristup.mjs` přepsaný na nový výchozí stav.
Výchozí matice dává 200 obchodníkovi, vedoucímu i administrátorovi.
Odebrané právo dává 403 a nic se nevolá ven, administrátor má právo vždy.
Před změnou 35 / 16, po změně 51 / 0. `test_prava.mjs` 839 / 0 (Pipedrive
zpět `PRIHLASENY_OK`). `test_pipedrive.mjs` 71 / 0 (bez ručního přidělení).
`src/test_zobrazeni.js` 64 / 0 (`crm.pipedrive` mezi výchozími výjimkami).
Mutace B80 **8 z 8**; mutace výchozí matice je obrácená (bere obchodníkovi
čtení) a chytá ji `test_prava.mjs`. `--kontrola` serveru: 431 úseků.
`spust_testy.sh --smoke` s 30 šablonami z Disku: **251 prošlo / 0 selhalo /
2 přeskočeno** (test.js, overit_manual.mjs).

**Integrace (koordinační sezení, 15. 10. 2026):** `claude/integrace-15-10`
= v15.10.4 + úprava P12 (v15.10.5) + audit kola 25 s B151/B152/B167
(v15.10.6) + B80 (v15.10.7) + zápisy výsledků. Příručka ze snímků pro v15.10.7
(22 snímků). Sady `spust_testy.sh --smoke` nad sloučeným stavem s 30 šablonami
z Disku: **252 prošlo / 0 selhalo / 1 přeskočeno** (test.js); `--kontrola`
mutací serveru 434 úseků, jádra 202. Připraveno k fast-forwardu do `test`.

## v15.10.6 — testovací kolo 25 + bezpečnostní audit (větev claude/kolo25-audit)

Dávka S4 (zadání `podklady/PROMPT_kolo25_audit.md` + `podklady/_SPOLECNE_15_10.md`
ve větvi `claude/davky-15-10`). Audit změn v12.10.2 → v15.10.4 (S1–S5):
`podklady/AUDIT_2026-10-15_v15.10.6.md`, nálezy **B151–B167** (17 nových:
2 vysoké, 2 střední, 4 nízké, 9 informativních), regrese 0. v15.10.5 je
přidělená úpravě P12 (koordinační sezení), proto v15.10.6.

- **Opraveno:**
  - **B151** (nízká) — klíč `cas/` v analytice jen pro číslo zakázky přesně
    podle rejstříku nebo jméno souboru; převod na jméno souboru slil jiné
    zápisy téhož čísla a jeden účet tak zaplnil strop B35
    (`netlify/functions/analytika.mjs`). `test_funkce` 239/1 → 240/0, mutace
    B35 3/3 (kotva upravena), B151 1/1.
  - **B152** (nízká) — ruční hodnoty krycího listu (`kryci.hodnoty`,
    `kryciProj.hodnoty`) jen text, číslo nebo pravda, i u zamčené varianty;
    objekt shodil vykreslení krycího listu i data pro Word
    (`src/uloziste.js` `uloTypyKryci`). `test_kryci_po_tisku` 11/3 → 14/0,
    mutace B152 2/2.
  - **B167** (informativní) — `netlify/test_ucty_informativni.mjs` jde
    spustit i bez `ADMIN_EMAIL` (dynamické importy).
- **Čeká na rozhodnutí J. V. (jen popsáno, návrh v auditu):**
  - **B153 (vysoká)** — dotisk dokumentu nové strany (po vypnutí „jen
    projekce") obejde schválení cenové výjimky a minimální marži; dostupné
    v běžném UI. Pokus `podklady/AUDIT25_pokus_B153_dotisk.mjs`.
  - **B154 (vysoká)** — otisk výjimky (32bitový FNV-1a) jde dvěma znaky
    v názvu pásu dopočítat; schválení přežije snížení sazby. Pokus
    `podklady/AUDIT25_pokus_B154_kolize.mjs`.
  - B155 (střední) otisk bez rozsahu pásu; B156 (střední) souběh čtení
    a zápisu účtu v profilu a odhlášení; B157–B158 nízké; B159–B166
    informativní.
- **Výchozí volby:** B152 nezměněnou starší hodnotu propustí (ať starší
  zakázky jdou uložit); B151 bere obě podoby, které klient posílá (číslo
  z hlavičky, jméno souboru) — ostatní zápisy už klíč nezaloží.
- **Testy:** `./spust_testy.sh --smoke` nad v15.10.6: 247 prošlo / 0 selhalo /
  6 přeskočeno (test.js; 5 harnessů bez šablon z Disku — dávka nemění
  generování dokumentů). Před dávkou nad v15.10.3: 246/0/6. Cílené mutace
  B35 3/3, B151 1/1, B152 2/2; `mutace.mjs --kontrola` 434 úseků.
- **Audit se týkal i S5 (v15.10.4):** bez nálezu, zábrana dokumentů na
  čekání lišty nehledí.

## v15.10.4 — červená lišta „Ceník není nahraný" až po ověření (větev claude/lista-cenik-zpozdeni)

**Integrace do `test` (koordinační sezení, 15. 10.):** do `test` (v15.10.3 = S1
až S3) sloučena tahle větev merge commitem; konflikty jen v CHANGELOG,
PREDAVKA, `verze.txt` a seznamu sad `netlify/mutace.mjs`. Po sloučení
`spust_testy.sh --smoke` s firemními podklady a příručkou v15.10.4 ze snímků:
252 prošlo / 0 selhalo / 1 přeskočeno (test.js); `--kontrola` mutací jádra
202 a serveru 431 úseků. Celé kolo po sloučení oprav z auditu S4.

Zadání J. V. 15. 10. 2026 (dávka S5, `podklady/PROMPT_lista_cenik_zpozdeni.md`
na `claude/davky-15-10`): „pozdrž zobrazení červené lišty při načtení
aplikace o pár vteřin … zobrazit ji až tehdy, když ceník skutečně není
nahraný." Větev nad `origin/test` (5a42369, v14.10.8). Do `test-draft` /
`test` / `main` nic — sloučení a celé kolo dělá koordinační sezení.

- **Lišta při startu čeká**, dokud doběhne první pokus o načtení z online
  databáze (`/api/zdravi` → `/api/ja` → ceník, firma …; úspěch i chyba),
  nejdéle **5 s**. Načetl se ceník → lišta se neukáže vůbec; nenačetl →
  ukáže se hned po zjištění (bez přihlášení / chyba serveru), visí-li
  server, po 5 s. Potom reaguje okamžitě jako dosud (změna ceníku,
  odhlášení).
- **Zábrany dokumentů beze změny** — `dokumentZabrana`, `ukazkoveTiskLista`
  a panel „Ceník není nahraný – dokument nevznikne" platí od první vteřiny,
  i během čekání (ověřeno harnessem vzorkováním à 50 ms).
- Logika `ukazkoveListaRozhodni` / `ukazkoveCekaniTrva` (`src/ukazkove.js`,
  čas a „doběhlo" se předávají zvenčí); stav v jediné proměnné
  `UKAZKOVE_CEKANI { od, dobehlo }` (`src/ui/ukazkove_ui.js`); hradlo jen
  v `renderUkazkoveLista` — obsah lišty (`ukazkoveLista()`) se nemění, takže
  harnessy, které ho čtou přímo, nečekají. Konec čekání hlásí `onlineStart`
  v dalším tiku (po nasazení ceníku a firmy z `onlineTik`), takže nic neblikne.
- Příručka, kapitola 4 „Vidím červenou lištu": odstavec o čekání při startu.

**Výchozí volby (bez dotazu):** nad `file://` se online nic nenačítá, proto
se nečeká vůbec (lišta hned jako dosud; harnessy nad souborem beze změny).
Čeká se jen na první start stránky — „Zkusit znovu" ani přihlášení později
čekání znovu nezapínají. Pojistný časovač 5 s + 50 ms lištu vyhodnotí, i když
nic jiného nepřekreslí.

**Testy:** `src/test_ukazkove.js` +9 (před opravou pád — funkce neexistuje,
po ní 96/0); nový `overit_lista_cekani.mjs` (skutečné serverové funkce,
zdržená / selhávající / visící `GET /api/program`, bez přihlášení,
`file://`): nad v14.10.8 18/5 (lišta v ~0,65 s), po opravě 23/0. Mutace
serveru S5 4 z 4 (`../src/test_ukazkove.js` doplněn do `SADY`).
<!--VYSLEDKY-->
## v15.10.3 — P12: obchodník nevidí náklady (větev claude/p12-naklady)

**Integrace do `test` (koordinační sezení, 15. 10.):** do `test` (v14.10.8
+ P1 schválené překlady) sloučeny S1 `claude/b80-pipedrive` (v15.10.1),
S3 `claude/p12-naklady` (v15.10.3) a S2 `claude/b89-b95` (v15.10.2) merge
commity bez rebase; konflikty jen v CHANGELOG, PREDAVKA, úvodu příručky,
`verze.txt` a seznamu sad `netlify/mutace.mjs` (sady všech tří ponechány).
Po sloučení `spust_testy.sh --smoke` s firemními podklady a příručkou
v15.10.3 ze snímků: 251 prošlo / 0 selhalo / 1 přeskočeno (test.js);
`--kontrola` mutací jádra 202 a serveru 427 úseků. Celé kolo s mutacemi
poběží po sloučení S5 a auditu S4.
**Úprava podle J. V. 15. 10. 2026 odpoledne (platí přednostně před textem níž):**
„prodejní sazbu by obchodník vidět měl; skrývání nákladů by mělo probíhat na
základě nastavení administrátora zobrazit / skrýt … a náklady zatím pro
obchodníky nechat zobrazené s tím, že je administrátor v budoucnu skryje."
- Klíč `naklady.ceniky` má výchozí **všem zapnuto** (Obchodník i Vedoucí) —
  obchodník vidí totéž co ve v14.10.8: nákladovou sazbu, souhrn s náklady,
  celý soubor zakázky, historii ceníku.
- Přepínač zobrazit / skrýt **už existuje**: Nastavení → Zobrazení, skupina
  „Náklady, přirážka a marže", řádek „Nákladové sazby PROJ, ceníky v souboru
  zakázky a historie ceníku", zaškrtávátko zvlášť pro Obchodníka a Vedoucího;
  ukládá se na server (`/api/zobrazeni`) a platí pro všechny účty té role.
  Harness to zkouší přesně touto cestou (`zobrSet` → uloženo → obchodník).
- Po odškrtnutí vidí obchodník místo sloupce „Sazba Kč/h · fix" sloupec
  **„Prodejní sazba Kč/h · cena"**: hodinová sazba × (1 + % sekce), u fixní
  položky cena s přirážkou, u dopravy mimo Prahu příplatek s přirážkou.
  Souhrn jen Sekce / Celkem, soubor bez ceníků, server bez historie (beze změny).
- `kontroly.cisla` zůstává opravené: o částkách v kontrolách rozhoduje to
  zaškrtnutí (výchozí obchodník ne, jako dosud v matici). Pokud má obchodník
  v matici zapnutou lištu marže a má čísla vidět i v kontrolách, je potřeba
  zaškrtnout i „Částky v kontrolách před odesláním".
- Testy nad výsledkem: `src/test_p12_naklady.js` 31 / 0,
  `netlify/test_p12_naklady.mjs` 8 / 3 → 11 / 0, harness 21 / 8 → 29 / 0
  (pojistky nad v14.10.8). Mutace P12 13 z 13; smoke se šablonami z Disku
  248 prošlo / 0 selhalo / 2 přeskočeno (test.js, overit_manual.mjs).

Zadání `podklady/PROMPT_p12_naklady.md` (dávka S3, roadmapa #369), společná
pravidla `podklady/_SPOLECNE_15_10.md`. Z `origin/test` (5a42369, v14.10.8).
Do `test-draft` / `test` / `main` nic — sloučení a celé kolo s mutacemi dělá
koordinační sezení J. V.

**Bod 1 — kde obchodník náklady viděl (stav v14.10.8, výchozí matice):**

| Místo | Co viděl | Teď |
|---|---|---|
| Kalkulace PROJ, sloupec *Sazba Kč/h · fix* | hodinovou sazbu z Ceníku nákladů PROJ a fixní částku z ceníku; vedle ceny šla dopočítat přirážka | bez práva sloupec chybí |
| Kalkulace PROJ, karta *Souhrn projekčních prací* | náklad, přirážku (% i Kč) a dopravu každé sekce | bez práva jen Sekce a Celkem (+ zaokrouhlení) |
| Kalkulace PROJ, řádek dopravy mimo Prahu | částku příplatku (km / 60 × sazba hodiny cesty) | bez práva bez částky |
| Kontroly před odesláním | částky za varováním, pokud měl lištu marže — `kontroly.cisla` nemělo účinek (`kontrolySmiCisla` vrátil odpověď marže) | rozhoduje `kontroly.cisla` |
| *Uložit do souboru (JSON)* | celé ceníky OCK i PROJ v každé variantě | bez práva jen odchylky rozpracované varianty od platného ceníku |
| `GET /api/program` | platný ceník + až 60 starších verzí | bez práva bez historie verzí |
| Kalkulace OCK, KPI, porovnání variant, protokol, lišta marže, záložky ceníků / detailu | už dřív skryté (`sloupce.naklad`, `kpi.marze`, `porovnani.naklad`, `protokol.cisla`, `marze.lista`, `tab.*`) | beze změny |
| Okno přepočtu ceníku (V kalkulaci / Dnes) | otevírá se jen ze záložky Ceník (obchodník ji nemá) | beze změny |

**Bod 2 — výchozí rozsah:**
- **Klíč matice `naklady.ceniky`** („Nákladové sazby PROJ, ceníky v souboru
  zakázky a historie ceníku", skupina Náklady, přirážka a marže). Výchozí
  **Vedoucí ano, Obchodník ne** — vedoucí dnes sazby, celý soubor i historii
  vidí a zadání chování vedoucího měnit zakazuje. Kdo má `sloupce.naklad`,
  vidí sazby vždy (edituje je). Server se ptá týmž klíčem (`ZOBRAZENI_KLIC_NAKLADY`).
- **(a) Kalkulace PROJ** (`src/ui/kalk_proj.js`): bez práva bez sloupce
  Sazba, souhrn jen Sekce / Celkem, doprava bez částky příplatku. Vlastní
  fixní položku obchodník zadává dál — pole se přesunulo do buňky popisu
  s popiskem „vlastní částka před přirážkou".
- **(b) `kontroly.cisla`** (`src/ui/kontroly_ui.js`): obchodník vidí částky
  v kontrolách jen s tímto právem (dřív stačila lišta marže). Vedoucímu
  zůstává i cesta přes lištu marže (beze změny), ruční zviditelnění KPI
  „Marže" administrátorem platí dál pro všechny.
- **(c) Soubor zakázky** (`src/zakazka.js` `zakazkaBezCeniku` /
  `zakazkaCenikDopln`, `StorageAdapter.exportujBezCeniku`, `ulozZakazku`):
  bez práva se u rozpracovaných variant místo ceníku OCK a PROJ uloží
  `cenikVynechan` s odchylkami od platného ceníku (zakázková přirážka a DPH,
  dohodnuté ceny, chybějící klíče); `importZakazka` ceník doplní z platného
  (`cenikDnesniProVariantu`, bez něj ze sestavení) dřív, než proběhnou
  migrace. Se stejným platným ceníkem vznikne přesně původní varianta (otisk
  výpočtu i dat nabídky před/po stejný). Cesty z cizího souboru: jen řetězcové
  klíče, žádné `__proto__` / `constructor` / `prototype`.
- **(d) `GET /api/program`** (`netlify/functions/program.mjs`): bez práva
  `historie: []` a `historieVynechana: <počet>`; platný ceník beze změny,
  úložiště se nemění.
- Výpočet ani dokumenty se nemění: harness porovnává výpočet a data nabídky
  OCK i PROJ téže zakázky u administrátora a obchodníka (bez zpracovatele)
  a po uložení a načtení souboru.

**Výchozí volby (bez dalšího schvalování):** vlastní klíč místo
`sloupce.naklad` (vedoucí se nemění); ve sloupci Sazba obchodník nevidí nic
(ne prodejní sazbu — z hodin a ceny si ji spočítá sám); soubor nese odchylky,
ne nic (jinak by se dohodnuté ceny a zakázková přirážka po načtení ztratily
a cena změnila); zamčené (odeslané) varianty jdou do souboru celé.

**Vědomé meze (varianta C z rozboru se nedělá):** platný ceník dál dostává
každý přihlášený (výpočet běží v prohlížeči) a online zakázky
(`/api/zakazky`) dál nesou ceník v každé variantě i zmrazený výsledek zámku;
soubor nese ceník zamčených variant a protokol změn (s částkami, pokud je
zapsal někdo s právem). Odchylky rozpracované varianty od platného ceníku
(dohodnutá cena) jsou v souboru vidět. Mutace UI (`kalk_proj.js`,
`kontroly_ui.js`, `common.js`) mutační nástroje nepokrývají (hlídá je harness
nad sestavením).

**Testy (pojistky — před opravou / po opravě):**
- `src/test_p12_naklady.js` (nový): nad v14.10.8 3 OK / 2 FAIL a pád na
  chybějící funkci → 31 OK / 0 FAIL.
- `netlify/test_p12_naklady.mjs` (nový): 8 / 3 (S2, S6, S9) → 11 / 0.
- `overit_p12_naklady.mjs` (nový harness, obchodník × administrátor × vedoucí):
  nad sestavením v14.10.8 17 OK / 7 FAIL → 24 OK / 0 FAIL; chování
  administrátora a vedoucího i otisk nabídky prošly už před opravou (záměr).
- `src/test_zobrazeni.js`: zdokumentovaná výjimka výchozí matice 62 / 2 → 64 / 0.
- Mutace serveru: 3 nové na `program.mjs` (P12) + upravená kotva „ceník
  přečte i nepřihlášený" + 10 nových na `src/zakazka.js` a `src/zobrazeni.js`;
  sady `test_p12_naklady.mjs` a `../src/test_p12_naklady.js` v `SADY`.
  `node netlify/mutace.mjs P12`: chycených 13 z 13; „ceník přečte i
  nepřihlášený": 1 z 1. `--kontrola`: server 413 úseků, jádro 202 (jádra
  se dávka nedotkla), kontrola údajů čistá.
- `spust_testy.sh --smoke` bez šablon: 244 prošlo / 0 selhalo / 6 přeskočeno;
  se šablonami z Disku (KNG_PODKLADY, 29 šablon) nad v15.10.3: 248 prošlo /
  0 selhalo / 2 přeskočeno (test.js, overit_manual.mjs — příručka ze snímků
  se v dávce nestavěla).

**Příručka:** kapitola 28 (Co v aplikaci nevidíte a proč) — odstavec o Kalkulaci
PROJ; kapitola 8 — co nese soubor JSON; verze v15.10.3. **Roadmapa:** #369 → hotovo (v15.10.3).

---
## v15.10.1 — B80: rozhraní Pipedrive `/api/pd/*` (větev claude/b80-pipedrive)

Dávka S1 (zadání `podklady/PROMPT_b80_pipedrive.md`, společná pravidla
`podklady/_SPOLECNE_15_10.md`), roadmapa #345 → **hotovo**. Větev nad
`origin/test` (5a42369, v14.10.8). Do `test-draft` / `test` / `main` nic.

**Ověření, že B80 trvá (audit 24. 9., stav „TRVÁ“ v auditu 12. 10. 2026):**
kterýkoli přihlášený účet, tedy i obchodník, mohl ručním požadavkem
(DevTools s vlastní cookie) poslat `GET /api/pd/deal?id=1…N` a s nastaveným
tokenem si odnést celé CRM: objednatele, IČO, jména, e-maily a telefony
kontaktů. Detail se necachoval (deal + organizace + osoba = 6 tokenů za
načtení), takže tatáž smyčka vyčerpala denní limit Pipedrive celé firmě.
Seznam (`pd_dealy`) a mapa polí (`pd_pole`) šly číst také komukoli. Rozhraní
aplikace `/api/pd/*` nevolá.

**Oprava** (`netlify/lib/pipedrive.mjs` `pdPristup` + `pdStropCerstvych`,
`pd_deal.mjs`, `pd_dealy.mjs`, `pd_pole.mjs`, `src/zobrazeni.js`):
- čtení jen s právem z matice zobrazení — nový prvek **`crm.pipedrive`**
  („Čtení obchodních případů z Pipedrive“, skupina Data). Administrátor
  ho má vždy, ostatním ho přidělí v Nastavení → Zobrazení;
- `GET` z cizího původu → 403 (dosud se původ hlídal jen u zápisů);
- detail dealu je 90 s v cache (`pd_cache/deal:<id>`). Čerstvá načtení
  mají strop **30 za hodinu na uživatele** (429), načtení z cache se
  nepočítá;
- číslo případu smí být jen kladné celé číslo do 2^31−1 (dřív prošlo
  `-1`, `1.5`, `1e3` a podobně);
- `NASAZENI_NETLIFY.md`: kdo smí z CRM číst.

**Výchozí volby (bez dotazu, podle zadání):** v matici má `crm.pipedrive`
výchozí hodnotu *Obchodník ne, Vedoucí ne* a návrh *ano*. Odpovídá to dnešku,
protože rozhraní funkce nevolá. Až bude výběr zakázky z CRM v aplikaci,
přidělí právo administrátor. Strop 30 načtení za hodinu a cache 90 s (jako
u seznamu, B19) jsou výchozí návrh.

**Testy:** nová sada `netlify/test_pd_pristup.mjs` (paměťové úložiště,
náhradní `fetch`, žádné volání ven). Před opravou 19 prošlo / 29 selhalo, po
opravě 48 / 0. `test_prava.mjs` 839 / 0: Pipedrive je v matici práv
`JEN_ADMIN`, L27 se zkouší administrátorem a zdrojová kontrola zná
`pdPristup`. `test_pipedrive.mjs` 71 / 0 (obchodníkovi je právo přidělené).
`src/test_zobrazeni.js` 64 / 0. Mutace serveru B80: **8 z 8 chycených**
(právo z matice, překlep klíče matice, výchozí matice, původ, strop
a jeho počítadlo, cache detailu, číslo případu). Sada je přidaná do `SADY`.
`spust_testy.sh --smoke` s 30 šablonami z Disku: **246 prošlo / 0 selhalo /
2 přeskočeno** (test.js, overit_manual.mjs — příručka mezi podklady nebyla).
`--kontrola` mutací: jádro 202, server 408 úseků. Kontrola údajů je čistá.
Celé kolo se nespouštělo (dělá ho koordinační sezení).

**Ostatní body #345** ověřeny v CHANGELOG: B75–B78 v26.9.1, B81 a B83
v13.10.1, B77 v13.10.1 a v13.10.3, zápisová strana B88 v29.9.4 (B112).
Čtecí strana B88 zůstává informativní (`BEZPECNOST_MEZE.md`).
## v15.10.2 — #347 informativní nálezy B89–B95 (větev claude/b89-b95)

Dávka S2 (zadání `podklady/PROMPT_b89_b95.md`, společná pravidla
`podklady/_SPOLECNE_15_10.md`, větev `claude/davky-15-10`). Z `origin/test`
(5a42369, v14.10.8). Do `test-draft` / `test` / `main` nic — sloučení a celé
kolo s mutacemi dělá koordinační sezení. Každý nález B89–B95 (hloubkový test
24. 9. 2026, stav podle auditu 12. 10. 2026) ověřen v kódu a rozhodnut:

- **B89 opraveno** — klíč prvku v analytice zahodí vše od první „(“ do konce;
  do teď končil na první „)“, takže závorka v řetězci nebo vnořené volání
  nechaly zbytek argumentu (název akce, jméno zákazníka) v klíči. Karta
  Nastavení → Analytika a heat mapa už netvrdí „stopa jednotlivce
  neexistuje“ / „čistě anonymní souhrny“ — od 20. 8. / 31. 8. 2026 se
  počítadla, záložky a prvky ukládají i po uživatelích.
- **B90 vědomá mez** — záloha rozpracované zakázky v prohlížeči přežije
  odhlášení: je to pojistka proti ztrátě neuložené práce a odhlášení se na
  ni neptá. J. V. 15. 10. 2026: nezpřísňovat.
- **B91 opraveno dřív** — revize #401 (v12.10.3, a95e1a3): zakázané klíče
  i po normalizaci, rejstřík bez prototypu; `test_slovnik.js`, mutace.
- **B92 opraveno** — převod zakázek po kolegovi už na konci nezapisuje
  starou kopii jeho účtu (souběžná změna hesla nebo role se nevracela).
- **B93 opraveno** — obnova účtů z otisku, která účtu vrací jiné heslo,
  zvedne verzi hesla (dosavadní relace skončí) a dotčené účty vyjmenuje
  v upozornění. Že heslo z doby otisku pak platí, je smysl obnovy (kryje ho
  heslo správce, B77).
- **B94 vědomá mez** — scrypt 2^14 bez parametrů v otisku; postup přechodu
  (formát s parametry, přepočet při přihlášení) v `BEZPECNOST_MEZE.md`;
  J. V. 15. 10. 2026: varianta A — neměnit.
- **B95 opraveno** — jméno bez ostrých závorek při založení účtu, v profilu
  i v razítku zámku a odemčení (`razitkoKdo`, i pro starší účty).

Testy: nová sada `netlify/test_ucty_informativni.mjs` (před opravou 11 / 10,
po ní 21 / 0; v `SADY` mutací), `src/test_analytika.js` +5 (59 / 5 → 64 / 0),
`test_obnova` B31 upraven na novou verzi hesla (226 / 0). Mutace serveru +6
(B89 ×2, B92, B93, B95 ×2), kotvy B3 a B13 přesunuté na `razitkoKdo` — vše
chycené; `--kontrola` serveru 406, jádra 202. Roadmapa #347 hotovo.
**Smoke (`spust_testy.sh --smoke`, šablony z Disku v `KNG_PODKLADY`):** 246 prošlo / 0 selhalo / 2 přeskočeno (`test.js` — není v exportu; `overit_manual.mjs` — příručka ze snímků v podkladech nebyla). Před dávkou (v14.10.8) 246/0/1 i s `overit_manual`; přibyl `overit_lista_cekani.mjs`. Mutace `--kontrola`: server 404 úseků, jádro 202; cíleně `node netlify/mutace.mjs "S5"` 4 z 4. Kontrola údajů čistá. Celé kolo se nespouštělo (dělá koordinační sezení).

## v14.10.8 — zbytky češtiny v nabídce PROJ (větev claude/proj-preklad-zbytky)

**Integrace do `test` (koordinační sezení, 14. 10. večer):** do `test` (v14.10.6
= slovník + krycí list) sloučeny R1 (roadmapa #405, #406), O1
(`claude/kryci-jine-zneni`, v14.10.7) a P1 (tahle větev) merge commity bez
rebase; konflikty jen v CHANGELOG, PREDAVKA, úvodu příručky a `verze.txt`.
Po sloučení `spust_testy.sh --smoke` s firemními podklady a příručkou
v14.10.8 ze snímků: 246 prošlo / 0 selhalo / 1 přeskočeno (test.js);
`--kontrola` mutací jádra 202 a serveru 400 úseků, kontrola údajů čistá.
**Celé kolo nad ee0f6ff (v14.10.8) VŠE ZELENÉ (216 min 32 s):** sady 246
prošlo / 0 selhalo / 1 přeskočeno (test.js), mutace jádra 202 z 202, mutace
serveru 400 z 400, statické kontroly 3 z 3; firemní podklady z Disku
(30 šablon) a příručka v14.10.8 ze snímků. Ověřuje celý noční stav:
v14.10.4 (slovník), v14.10.5 (krycí list), v14.10.6 (integrace), R1,
v14.10.7 (O1) a v14.10.8 (P1).

Zadání `podklady/PROMPT_proj_preklad_zbytky.md` (P1), navazuje na soupis
z v14.10.4. Z `origin/claude/slovnik-14-10` (774f269; `test` sloučený slovník
v době založení ještě neobsahoval). Do `test-draft` / `test` / `main` nic —
rozhodne J. V. Jen řádky, které slovník zná v jiném znění nebo jsou krátké;
souvislá próza `{ cz }` a zápis v OR beze změny.

- **Bod 2 — pojistka.** Nová sada `src/test_proj_zbytky_preklad.js`: online
  nabídka PROJ (výchozí i všechny položky zapnuté, AD nabízený) v EN/DE/FR —
  vyjmenované řádky bez české věty, slovník je zná (`trStav … prelozeno`),
  popis DPZ přeložený pro všech 16 kombinací částí; próza `{ cz }` (úvody
  STUDIE / DPZ / DPS, poznámky pod studií, řádky rozsahu) zůstává česky.
  Před opravou 17/52, po opravě 69/0.
- **Bod 3 — oprava.** Popis ceny DPZ „Zpracování projektu pro DPZ, včetně
  PBŘ, STATIKY a ELEKTRO PROJEKTU" ve slovníku byl, ale `nabidkaProjData`
  skládala větu z dílů (`P('Zpracování projektu pro DPZ')` + `P('včetně')`
  + …) a celou ji nehledala. Nově má celá věta přednost (hledá se přímo
  v `PREKLAD_IDX`, nekompletní kombinace se nehlásí jako chybějící heslo),
  jinak se složí z přeložených dílů; spojka „a" je v `NABIDKA_PROJ_SPOJKA`
  (heslo „a" by `prekladNorm` použil i na samostatné „A"). Slovník: hesla
  podle textu nabídky s překladem beze změny ze šablon PROJ v4/v5 EN/DE/FR —
  CENA NEZAHRNUJE („vyplývajících … péče, a"), IČ „Podání a projednání …
  (Hasičský záchranný sbor, …)" (šablona má větu a závorku zvlášť),
  „V průběhu celého řízení komunikujeme …", „Vyřízení POVOLENÍ ZÁMĚRU (dle
  …)", hvězdička DPZ (bez „*", tisk ji přidává). **Vlastní překlad
  (šablony větu nemají), schválil J. V. 15. 10. 2026** („Návrhy překladu
  schvaluji"): popis ceny DPS „Zpracování
  prováděcí dokumentace, včetně STATICKÉ ČÁSTI a ELEKTRO PROJEKTU", díly
  popisů (Zpracování projektu pro DPZ, Zpracování prováděcí dokumentace,
  včetně, PBŘ, STATIKY, STATICKÉ ČÁSTI, ELEKTRO PROJEKTU, STUDIE OSVITU)
  a štítek části 2 DPZ „Požárně bezpečnostní řešení".
- **Testy:** `spust_testy.sh --smoke` zelené, `kontrola_udaju.py` čistá
  (počty v PREDAVKA). Celé kolo s mutacemi pustí koordinační sezení při
  sloučení.
## v14.10.7 — „jiné znění" v krycím listu respektuje zámek (větev claude/kryci-jine-zneni)

Nález O1 z dávky v14.10.5. Z `test` (v14.10.5, 3538875); v14.10.6 drží
integrace I1.

- **Chyba:** volba „jiné znění…" v rozbalovacím poli krycího listu
  (`klVyber` OCK, `klpVyber` PROJ) mazala ruční hodnotu pole přímo, mimo
  obal zámku. U pole cenové nabídky zamčené varianty (typ smlouvy, záloha,
  splatnost…) tak hodnota tiše zmizela a server pak uložení odmítl
  „Neuloženo: změnila by se data uzamčené (odeslané) nabídky" — obchodník
  nevěděl proč.
- **Oprava:** `klVyber` a `klpVyber` jsou v `ZAMEK_CHRANENE`
  i v `ZAMEK_KRYCI_FUNKCE` (`src/ui/zamek_ui.js`). Pole nabídky zamčené
  varianty teď „jiné znění" zastaví dialogem „Uzamčená varianta" (hodnota
  zůstane, textové pole se nerozbalí); pole mimo nabídku jde jako dřív
  (a zakázku jen ke čtení uvolní stejně jako `klSet`); po tisku SoD se
  nemění nic. Výběr z číselníku (`klpVyber` → `klpSet`) ukáže dialog jen
  jednou — zastaví ho už vnější obal.
- **Testy:** smoke 243/0/2 (přeskočeno `test.js`, `overit_manual.mjs`); `overit_kryci_po_tisku.mjs` 27 kontrol (+11) — nad v14.10.5
  8 selhalo, po opravě 27/27; `overit_lista.mjs` (kontrola obalení) 255/255.
  Ruční mutace obalu: vyřazení z `ZAMEK_CHRANENE` → 8 selhání, vyřazení
  jen z `ZAMEK_KRYCI_FUNKCE` → 2 selhání (obě zabité). Server se nemění.
- Příručka beze změny (popsané chování „pole nabídky zůstávají zamčená"
  teď platí i pro „jiné znění").
## v14.10.6 — integrace do `test`: slovník a zápis v OR (v14.10.4) + krycí list (v14.10.5) (větev claude/integrace-14-10c)

Pokyn J. V. 14. 10. 2026 večer („Ano, slovník sluč … veškeré změny pošli
rovnou do prostředí test"). `test` nesl v14.10.5 (3538875); do něj sloučena
`claude/slovnik-14-10` (v14.10.4) merge commitem bez rebase. Konflikty jen
v CHANGELOG, PREDAVKA, úvodu příručky a `verze.txt`; kód se sloučil
automaticky. Po sloučení: `spust_testy.sh --smoke` s firemními podklady
(příručka v14.10.6 ze snímků) 245 prošlo / 0 selhalo / 1 přeskočeno (test.js),
`--kontrola` mutací jádra 202 a serveru 400 úseků, kontrola údajů čistá. Celé
kolo s mutacemi poběží nad výsledným `test` po sloučení nočních dávek.

## v14.10.5 — krycí list odeslané nabídky se dá doplňovat (větev claude/kryci-odemceny-14-10)

Pokyn J. V. 14. 10. 2026 (se snímkem dialogu „Uzamčená varianta" nad krycím
listem PROJ): „krycí list by nemusel být zamčený vůbec … v době, kdy posílám
CN, se mi nechce vyplňovat všechno do krycího listu. Věci, které nejsou
v cenové nabídce, by mělo být možné v krycím listu upravovat i po vytištění
nabídky. Uprav a pošli do testu." Z `test` (v14.10.3, eff7724); v14.10.4 je
obsazená větví `claude/slovnik-14-10` (nesloučená).

- **Co se po tisku nabídky doplňuje:** všechna pole krycího listu OCK i PROJ
  kromě těch, která jdou do cenové nabídky — OCK sekce Typ smlouvy
  a produktu, Platební podmínky, Termín dodání; PROJ Typ smlouvy, Platební
  podmínky, plán plateb a u starších dat i splátky SoD projekce
  (`sodpPlatba…`, plní platby nabídky bez plánu). Ta zůstávají zamčená
  s dialogem „Uzamčená varianta" jako dřív. Neznámé pole = zamčené.
- **Po tisku smlouvy o dílo** (SoD realizace nebo projekce) je krycí list
  zamčený celý — smlouva jeho pole tiskne a podepisuje se.
- **Zakázka otevřená jen ke čtení** se zápisem do volného pole uvolní
  k ukládání — jen autorovi, vedoucímu a administrátorovi
  (`zamekCteniSmiOdemknout`); cizí obchodník zápis nedostane.
- Nad krycím listem zamčené varianty je poznámka, co se ještě doplňuje.
- **Model** `zamekKryciPoleVolne` / `zamekKryciPoleVNabidce` /
  `zamekKryciOtevreny` / `zamekDataPorovnani` v `src/zamek.js`; obal
  `klSet` / `klReset` / `klpSet` / `klpReset` v `src/ui/zamek_ui.js`.
  **Server** (`netlify/lib/zakazka_kontrola.mjs`) porovnává data zamčené
  varianty bez ručních hodnot volných polí; zámek bere z uložené verze
  (smazání záznamu o tisku SoD klientem nic neodemkne).
- Testy: `src/test_kryci_po_tisku.js` nový — před opravou 0/4, po 89/0;
  `netlify/test_kryci_po_tisku.mjs` nový — před 8/2, po 10/0;
  `overit_kryci_po_tisku.mjs` (prohlížeč) nový — před 9/4 (bez poznámky),
  po 15/0. Mutace serveru: 5 nových („KL 14. 10.") chycené 5 z 5, mutace
  „data uzamčené varianty lze změnit" přesměrovaná na nové porovnání
  (chycená), `--kontrola` 400 úseků; obě nové sady přidány do sad mutací.

## v14.10.4 — slovník a zápis v OR (větev claude/slovnik-14-10)

Rozhodnutí J. V. 14. 10. 2026 k závěrečné zprávě dávky v14.10.2. Z `test`
(v14.10.3, eff7724). Do `test-draft` / `test` / `main` nic — rozhodne J. V.

- **Bod 1 — zápis v obchodním rejstříku se nepřekládá** („zápisy v obchodním
  rejstříku nepřekládej"). Vrácen bod 6 dávky v14.10.2 (d9bedae): vzory
  `PREKLAD_SOUDY` a tři vzory zápisu v `src/preklad.js`, překlad hodnoty
  ve `firmaRadky(f, prekl, lang)` a u symbolu `{{FIRMA_ZAPIS}}`
  v `src/firma.js`, `lang` ve volání z `src/nabidka.js`. Zápis jde do CZ
  i EN/DE/FR nabídky (výpis DODAVATEL, `{{FIRMA_ZAPIS}}` OCK i PROJ) přesně
  tak, jak je zadaný v Nastavení → Firma; popisek řádku se překládá dál.
  Test `src/test_firma_zapis.js` přepsán na nové pravidlo (šest tvarů zápisu
  × CZ/EN/DE/FR × DODAVATEL, OCK, PROJ + slovník) — nad kódem v14.10.3
  19/72, po vrácení 91/0. Mutace: nová kontrola v kódu nevzniká (jen se
  odebírá), novou mutaci proto nepřidávám.
- **Bod 2 — platební podmínky autorského dozoru v EN/DE/FR.** Řádek
  „100 % z celkové ceny za tuto činnost, fakturováno měsíčně" (blok
  PLATEBNÍ PODMÍNKY AUTORSKÉHO DOZORU, `NABIDKA_PROJ_DEF`) doplněn do slovníku
  (`src/preklad.js`) — znění podle buňky přeložených šablon PROJ v4/v5:
  EN „100 % of the total price for this service, invoiced monthly", DE
  „100 % des Gesamtpreises für diese Leistung, monatlich abgerechnet", FR
  „100 % du prix total de cette prestation, facturé mensuellement". Ve stejném
  bloku AD zůstával česky i odstavec AUTORSKÝ DOZOR (AD) — stál jako `{ cz }`,
  i když ho slovník od překladu šablony PROJ zná; nově se překládá (jako
  poznámky pod TERMÍNY u K18-N95). CZ beze změny. Test
  `src/test_proj_ad_preklad.js` nový (všechny řetězce čtyř bloků AD v EN/DE/FR
  přeložené a bez české diakritiky) — před opravou 7/5, po 12/0. Ostatní
  bloky PROJ, které v EN/DE/FR zůstávají česky, jsou vypsané v PREDAVKA
  (bez opravy, mimo zadání). Mutace: nová kontrola v kódu nevzniká (slovník
  a text), novou mutaci nepřidávám.
- **Bod 3 — výchozí volby dávky v14.10.2 odsouhlaseny** (J. V. 14. 10.: „s tvými
  návrhy souhlasím"): stará data bez volby AD = AD se tiskne; starší
  specifikace s vyplněným názvem akce = ruční přepis; tabulka hodin vyplňuje
  jen sloupec vedoucí strany (P6); AD v tabulce hodin „max. 30 h / měsíc",
  do celku se nepočítá. Zapsáno do PREDAVKA jako rozhodnuté, kód beze změny.

**Celé kolo nad 774f269 VŠE ZELENÉ (223 min 59 s):** sady 242 prošlo /
0 selhalo / 1 přeskočeno (test.js), mutace jádra 202 z 202, mutace serveru
395 z 395, statické kontroly 3 z 3; firemní podklady z Disku (30 šablon)
a příručka v14.10.4 ze snímků. Ověřuje zároveň sloučený stav v14.10.3.

## v14.10.3 — integrace do `test`: připomínky obchodu + K23T-N1 (větev claude/integrace-14-10b)

Pokyn J. V. 14. 10. 2026 („sluč k23-odm-prohluben do test"). `test` nesl
v14.10.2 z `claude/pripominky-14-10` (37cd805); do něj sloučena
`claude/k23-odm-prohluben` (6fe33b2, v14.10.2) merge commitem bez rebase.
Obě větve měly vlastní zelené celé kolo (připomínky: jádro 201/201, server
393/393, sady 241/0/1 po opravě; K23: jádro 194/194, server 395/395, sady
235/0/1). Konflikty jen v CHANGELOG, PREDAVKA, `mutace_jadro.mjs` (nové
mutace obou větví — ponechány všechny, `--kontrola` 202 úseků jádra,
395 serveru) a v úvodu příručky (novinky obou větví pod v14.10.3); kód se
sloučil automaticky. Ověření po sloučení a výsledek viz zápis níž
(celé kolo spustí navazující sezení).

**Kolo bez mutací nad 4bfcb40 VŠE ZELENÉ (15 min 52 s):** sady 241/0/1
(přeskočen jen `test.js`), statické 3 z 3; podklady s příručkou v14.10.3
ze snímků. Celé kolo s mutacemi nad sloučeným stavem pustí sezení
`claude/slovnik-14-10` (zadání `podklady/PROMPT_slovnik_14_10.md`).

## v14.10.2 — připomínky obchodu (větev claude/pripominky-14-10)

Připomínky obchodníka a obchodního technika, rozhodnutí J. V. 14. 10. 2026. Z `test-draft`
(v14.10.1, 823c61e). Do `test-draft` nic — rozhodne J. V.

- **Bod 1 — autorský dozor (AD) v nabídce PROJ jen když se nabízí.** Volba
  „Nabízet autorský dozor" v kartě Cenová nabídka (PROJ) (`proj.zadani.nabizetAD`);
  nová varianta ji má vypnutou (výchozí NE). Bez AD vypadnou z online nabídky
  bloky ROZŠÍŘENÁ NABÍDKA, AUTORSKÝ DOZOR (AD), MĚSÍČNÍ SAZBA a PLATEBNÍ
  PODMÍNKY AUTORSKÉHO DOZORU a z technického krycího listu PROJ řádek
  „Autorský dozor (AD)". Stará data volbu nemají a tisknou AD jako dřív —
  uložené ani odeslané nabídky se nemění (test otisku). Word: nová šablona
  **PROJ v5** (`node nastroje/vyrob_sablony.js --proj-v5 <podklady>`, vstup
  PROJ v4) obalí blok AD značkami `{{BLOK_AD_ZAC/KON}}` (symbol
  `{{PROJ_CENA_AD_BLOK}}`) a platební podmínky `{{PLATBY_AD_ZAC/KON}}` (nadpis
  `{{PROJ_PLATBY_AD_NADPIS}}`); nadpis ROZŠÍŘENÁ NABÍDKA ve Wordu zůstává (stojí
  pod ním i geodetické zaměření). Starší šablona bez značek tiskne AD dál —
  ohlásí to nové varování `autorskyDozorWordProj`. Šablonu v5 (+ EN/DE/FR)
  nahraje J. V. do aplikace.
  Testy: `src/test_autorsky_dozor.js` nový — před opravou 0/1 (model chybí),
  po opravě 36/0, s KNG_PODKLADY 41/0 (skutečná v4 → v5, text s AD shodný
  s v4); `test_kontroly.js` 138/0 (35 pravidel; před opravou 137/1);
  `test_nabidka_proj.js` a `test_sablona_proj_v4.js` zapínají AD výslovně
  (hlídají jeho bloky). Mutace jádra: 2 nové („AD 14. 10.") chycené 2 z 2,
  `--kontrola` 195 úseků.
- **Bod 2 — název akce v technické specifikaci z hlavičky zakázky.** Výchozí
  název akce specifikace je název akce zakázky (`tsNazevAkce` v `techspec.js`)
  a mění se s hlavičkou; ruční přepis zůstává (štítek „ručně", ↺ vrátí
  převzatý; číselník čtyř textů je nabídka v poli). Cizojazyčný náhled
  převzatý název nepřekládá (vlastní jméno). Data před 14. 10. s vyplněným
  textem specifikace se berou jako ruční přepis — uložené ani odeslané
  specifikace se nemění. Testy: `src/test_techspec_nazev_akce.js` nový —
  před opravou 0/1, po opravě 18/0; `test_techspec.js` (zakázka v hlavičce
  nese název akce) a `test_techspec_sklo.js` (výchozí název z hlavičky)
  upraveny. Mutace jádra: `techspec.js` přidán mezi jádra, 2 nové („NA 14.
  10.") chycené 2 z 2, `--kontrola` 197 úseků.
- **Bod 3 — oplechování soklu prohlubně v technické specifikaci.** Jedna
  společná funkce `tsSoklRadek(r, Z)` (`techspec.js`) pro nabídku OCK
  i technickou specifikaci: sokl v základní ceně → řádek OPLECHOVÁNÍ SOKLU
  PROHLUBNĚ v DOPLŇKOVÝCH KONSTRUKCÍCH („je součástí dodávky"), jinak
  v SOUČÁSTÍ DODÁVKY NENÍ („nabízeno jako příplatek" / „není součástí
  nabídky") — i u vnitřní šachty. Ve specifikaci jsou to odvozená pole
  `sokl` a `neniSokl` (řídí se cenou, ruční přepis se nepoužije); nabídka OCK
  (`TS_SOKL` / `TS_NENI_SOKL`) čte tutéž funkci. Testy:
  `src/test_sokl_specifikace.js` nový — před opravou 0/1, po opravě 21/0
  (čtyři stavy × specifikace = nabídka, EN/DE/FR); `test_nabidka_sokl.js`
  (rozhodnutí čte výsledek přes společnou funkci) a `test_specifikace_cena.js`
  (seznam odvozených polí) upraveny. Mutace jádra: 3 nové („SOKL 14. 10.")
  chycené 3 z 3, `--kontrola` 200 úseků.
- **Bod 6 — zápis v obchodním rejstříku v cizojazyčné nabídce.** Firemní
  údaj („C 123456 vedená u Městského soudu v Praze") se v EN/DE/FR překládá
  vzorem slovníku (`PREKLAD_SOUDY` + tři vzory v `PREKLAD_VZORY`, `preklad.js`):
  „(spisová značka) C … vedená u …", „(zapsaná) v obchodním rejstříku
  vedeném …, oddíl …, vložka …" a „spisová značka C …, Městský soud v Praze";
  rejstříkové soudy Praha + šest krajských. Překládá se ve výpisu DODAVATEL
  nabídky OCK (`firmaRadky(f, prekl, lang)`) i v symbolu `{{FIRMA_ZAPIS}}`
  (nabídka OCK i PROJ); česky beze změny, krycí list beze změny. Jiný tvar
  zůstane česky a slovník ho hlásí jako nepřeložený (nic se nevymýšlí).
  **Návrh překladu čeká na kontrolu J. V.** Testy: `src/test_firma_zapis.js`
  nový — před opravou 5/27, po opravě 32/0. (`preklad.js` ani `firma.js`
  nejsou mezi jádry mutací; nová kontrola nevznikla.)
- **Hodiny z kalkulace v krycích listech (zadání J. V. 14. 10. 2026 během
  dávky; návrh `podklady/NAVRH_HODINY_KRYCI_LIST_2026-10-14.md` odsouhlasen
  s výhradou „desetinná čísla neuváděj, zaokrouhluj").** Na konci krycího
  listu OCK i PROJ, jen verze Backoffice (tisk PDF, Word i obrazovka), jedna
  tabulka se sloupci OCK a PROJ (`kryciHodiny` v `kryci.js`): montáž na
  stavbě (osoby × hodiny), dílna — oplechování (práce), projekce /
  konstrukce, statické posouzení, stavbyvedoucí; PROJ po nabízených
  činnostech s rozpadem na položky, paušální činnosti „paušál (bez hodin)",
  autorský dozor jen když se nabízí („max. 30 h / měsíc", do celku se
  nepočítá); řádek celkem. Jen nabízené položky (vyřazené, nepočítané
  a nulové ne), celé hodiny, řádek i celek ze zaokrouhlených částí.
  Vyřazená strana zakázky (P6 — číslo OPR / OVP) má sloupec „—", obě strany
  jen u zakázky bez čísla. Word krycího listu umí sekci se sloupci
  (`docxTeloZeSekci`). Testy: `src/test_kryci_hodiny.js` nový — před
  opravou 0/1, po opravě 23/0 (čísla varianty A a B návrhu);
  `test_kryci.js` a `test_kryci_proj_model.js` počítají jen pole formuláře.
  Harness `overit_pripominky_14_10.mjs` (body 1–3 a hodiny v prohlížeči)
  16/0. Mutace jádra: 1 nová („HOD 14. 10.", docxgen) chycená 1 z 1,
  `--kontrola` 201 úseků.

**Celé kolo VŠE ZELENÉ.** Kolo nad 1410141 (225 min): mutace jádra 201 z 201,
mutace serveru 393 z 393, statické 3 z 3, sady 238/3/1 — tři selhání
v harnessech: dvojí `id="kryciHodiny"` na stránkách krycích listů
(`overit_program`, `overit_podminky`) a `overit_lista` čekal 34 pravidel
kontrol. Opraveno v 8ffce8f (jen UI a harnessy, soubory jader ani serveru
beze změny); kolo nad 8ffce8f bez mutací: sady 241/0/1 (přeskočen jen
`test.js`), statické 3 z 3. Podklady: kopie s příručkou sestavenou ze snímků
v14.10.2. Převod do `test` na pokyn J. V. 14. 10. 2026.
## v14.10.2 — K23T-N1: opláštěná prohlubeň (P2) nejde uložit (větev claude/k23-odm-prohluben)

Nález 23. kola (test v14.10.1, 14. 10. 2026). Z `test` (823c61e). Do
`test-draft` / `test` / `main` nic — rozhodne J. V. V `main` / ostré chyba
není (B134 z 0af419c tam není); do `main` se B134 nesmí dostat bez téhle opravy.

- **Oprava:** zkratka P2 „Opláštit i prohlubeň" dává stěnám `odM = −prohlubeň`,
  B134 (`uloZaporneVZadani`) ho ale hlídal jako „nesmí být záporné" — zakázka
  nešla uložit (server 400), kontroly hlásily zábranu `zapornaPolozka`
  (kolo 23: C001, C018, C029, C035, C046, C063). Nově smí být `odM` záporné
  až do hloubky prohlubně (`z.prohluben`, tolerance `ULO_ODM_TOL` = 1e-9 jako
  `OPL_PROHLUBEN_TOL`); níž je chyba s vlastní větou „Opláštění stěny X začíná
  níž, než je dno prohlubně" (server i zábrana; ne obecná „záporná částka").
  Bez prohlubně jako dosud; `doM` a `naklad` pásů beze změny.
- **Testy:** `src/test_prohluben_sklo.js` +10 (K23T-N1) — před opravou 5 selhání
  a pád (chybějící `uloPodProhlubniText`), po opravě 42/0;
  `netlify/test_koncova_cena.mjs` +3 — před opravou 107/2, po opravě 110/0.
- **Mutace:** server 2 nové („odM pod dnem prohlubně se nehlídá", „odM se hlídá
  bez ohledu na prohlubeň"), kotva B134 „výška pásu se nehlídá" posunuta na
  větev bez prohlubně (test „odM −0,1 bez prohlubně" ji chytá); jádro 1 nová
  (zábrana s obecnou větou). `--kontrola`: jádro 194, server 395 úseků.

**Celé kolo nad 4717864 VŠE ZELENÉ (223 min 57 s):** sady 235/0/1 (přeskočen jen
`test.js`), mutace jádra 194 z 194, mutace serveru 395 z 395, statické kontroly
3 z 3. Podklady: kopie s příručkou sestavenou ze snímků v14.10.2.

## v14.10.1 — výsledek celého kola nad v13.10.4 (větev claude/integrace-14-10)

Jen zápis výsledku kola a verze — kód je beze změny proti v13.10.4 (b51af9b),
nad kterým kolo běželo. Verze se zvedá, protože zápis vzniká 14. 10. (statická
kontrola: verze = den posledního commitu). Obsah viz oddíl v13.10.4.

**Celé kolo nad b51af9b VŠE ZELENÉ (181 min 43 s):** sady 235/0/1 (přeskočen jen
`test.js`), mutace jádra 193 z 193, mutace serveru 393 z 393, statické
kontroly 3 z 3. Podklady: kopie s příručkou sestavenou ze snímků integrace
(v13.10.4).

## v13.10.4 — integrace nočních dávek 13./14. 10. 2026 (větev claude/integrace-14-10)

Rozhodnutí J. V. z dialogu 13. 10. 2026 („rozběhni přes noc“). Z
`claude/integrace-13-10b` (v13.10.2, 440eebf — kolo zelené), merge commity bez
rebase: `claude/listy-404`, `claude/bezpecnost-noc`,
`claude/vyjimky-schvalovani`, `claude/prirucka-13-10`. Každá nesla v13.10.3 →
integrace v13.10.4.

- **Lišty rozpracované a odeslané zakázky (#404):** jedna žlutá lišta
  Pokračovat v rozpracované kalkulaci / Založit novou kalkulaci jen
  u neodeslané kalkulace; u odeslané bez připomínání; modrý pruh Odemknout
  k úpravám jen pro roli s právem odemknout (administrátor).
- **B35:** záznam času zakázky jen pro zakázku v rejstříku. **B77:** založení
  účtu Administrátor, povýšení na Administrátora, reset hesla a obnova účtů
  z otisku s potvrzením heslem správce.
- **Meze rozměrů:** zdvih, šířka nebo hloubka pod 0,6 m nepustí nový zámek
  ani dokument OCK. **Cenové výjimky do schvalování:** směs ceníku a ruční
  sazba pásu „jiné“ pod mezí u role bez práva ceníku potřebují schválení
  nadřízeného (karta Cenové výjimky v Schvalování).
- **Příručka obchodníka** aktuální (P6, P2, probarvení ceníků, změny hesel
  a schvalování, kurzíva v rendereru), přefocené snímky.

Konflikty: jen `CHANGELOG.md` a `PREDAVKA.md` (zachovány záznamy všech větví);
kód se sloučil automaticky. Kontrola po sloučení: mutace serveru 393 úseků,
jádra 193, sady bez prohlížeče zelené.

## v13.10.3 — lišty rozpracované a odeslané zakázky (#404) (větev claude/listy-404)

Rozhodnutí J. V. 13. 10. 2026 („Ano, jak je navrženo"; jeho slova: „Aktuálně
je v tom chaos. Myslím, že by mohla stačit žlutá lišta … Pokračovat
v rozpracované kalkulaci / Založit novou kalkulaci … jen za předpokladu, že
kalkulace nebyla vytištěna … pro administrátora ponechal možnost Odemknout
k úpravám nabídku, která je už odeslaná (modrý pruh)"). Z integrace v13.10.2.

- **Co je nové:** jediná žlutá lišta **„Rozpracovaná kalkulace <číslo · název>,
  naposledy <kdy>"** nad záložkami s **Pokračovat v rozpracované kalkulaci**
  (odemkne režim jen ke čtení; je-li v prohlížeči novější záloha téže
  zakázky, obnoví ji) a **Založit novou kalkulaci**; **Zahodit zálohu** je
  malý odkaz (a záloha jiné kalkulace se nabídne odkazem, nepřijde se o ni).
  Nahrazuje žlutou lištu zálohy („Obnovit rozpracovanou kalkulaci") i modrou
  „Nabídka je otevřená jen ke čtení… Odemknout k úpravám" nad kalkulacemi
  a ceníky (zamekCteniLista zanikla).
- **Odeslaná nabídka:** žádná žlutá lišta ani nabídka zálohy (záloha téže
  zakázky i záloha odeslané nabídky po startu se tiše uklidí). Jednořádková
  informace „Odeslaná nabídka … (vytištěno …) — needituje se" s **Klonovat
  a pokračovat** / **Založit novou zakázku**; řádky B59 (rozpor ověření)
  a B130 („nejsou u zámku zmrazené") zůstaly. Klon v zakázce jen ke čtení
  okno odemkne, jinak by se neuložil.
- **Modrý pruh „Odemknout k úpravám"** u odeslané nabídky vidí jen role
  s právem `zamek.odemknout` (výchozí: administrátor; vedoucí ne). Je to
  existující zamekOdemkniUI s důvodem a záznamem; odemkne i okno, aby se
  záznam uložil. Obchodník pruh nevidí.
- **Cizí neodeslaná zakázka:** žlutá lišta jen se Založit novou kalkulaci
  a větou, kdo ji založil (B-pravidlo zamekCteniSmiOdemknout beze změny).
- Model: `listaZakazkyRozhodni(zak, zaloha, ja, prava, ctx)` v `src/zamek.js`
  (čistá funkce), `uloZalohaOdeslana` v `uloziste.js`. UI: `renderListaZakazky`,
  `listaPokracujUI`, `listaZalozNovouUI`, `listaObnovJinouUI` v `zamek_ui.js`.
- **Bezpečnost beze změny:** režim čtení dál blokuje zápis i autosave
  (mění se jen, která lišta ho ovládá); server dál odmítá změnu zamčené
  varianty (B3 — overit_online nově zkouší obejití tlačítka obchodníkem).
  Nově: zakázka jen ke čtení se do zálohy v prohlížeči nepíše — po F5 se
  poslední zakázka otevře sama a do teď tím přepsala zálohu s rozdělanou
  prací dřív, než na ni šlo kliknout. P2 (tisk z režimu čtení) beze změny.
- **Výklady (výchozí volby):** „odeslaná" = otevřená (aktivní) varianta
  zamčená tiskem — otevřený klon odeslané varianty je rozpracovaný a žlutou
  lištu má (jinak by nešel odemknout); „Založit novou" v oranžové liště
  zůstalo „Založit novou zakázku" (tlačítko z 8. 9. 2026), ve žluté je
  „Založit novou kalkulaci" podle znění J. V.; zápis do odeslané nabídky
  jen ke čtení nabídne klon (dřív odemknutí okna).
- **Příručka:** kapitola 8 („Otevřená zakázka: rozpracovaná, nebo
  odeslaná"), kapitola 29 a slovníček.

Testy před → po (před = sestavení v13.10.2 / zdroje před opravou):
`src/test_lista_zakazky.js` (nový) 0/1 (model neexistuje) → 46/0;
`overit_zaloha_lista` 6 ✕ + pád → 58/0 (případy 10–14 = body 1–4);
`overit_online` 220/7 → 227/0 (blok 10f obchodník × administrátor proti
serveru); `overit_v23` 26/5 → 31/0; `overit_manual` nad původní příručkou
36/2 → nad příručkou s novým obsahem 38/0.

Výsledek kola (nad 7e19e40, 160 min): **VŠE ZELENÉ** — sady 233 prošlo / 0 selhalo / 1 přeskočeno (test.js), mutace jádra 193/193, mutace serveru 358/358, statické kontroly 3/3.

## v13.10.3 — B35 a B77: měření času jen u existujících zakázek, citlivé akce správce s heslem (větev claude/bezpecnost-noc)

Rozhodnutí J. V. 13. 10. 2026 (obojí „Ano"). Z `claude/integrace-13-10b`
(v13.10.2). Do `test-draft` nic — na pokyn J. V.

- **Co je opravené:**
  - **B35** — strop `ANALYTIKA_MAX_CASU` (5 000 klíčů `cas/`) šel jedním
    účtem zaplnit smyšlenými čísly zakázek a měření času pak skončilo pro
    všechny. Klíč `cas/<číslo>` nově vznikne jen pro zakázku, která je
    v rejstříku zakázek (`_rejstrik`); číslo se převede na jméno souboru
    stejnou funkcí jako při uložení (`uloKlicSouboru`), takže projde
    i „2026 - OPR - CN - 0155" s mezerami. Rejstřík se čte jednou za
    požadavek a jen když přijde nový klíč; existující klíče se přičítají
    dál, strop zůstává druhou pojistkou. Důsledek: čas nově založené
    zakázky se začne zapisovat až od jejího prvního uložení online.
  - **B77** — citlivé akce správce chtějí pole `hesloSpravce` (vlastní heslo
    přihlášeného správce): (a) založení účtu s rolí Administrátor,
    (b) změna role NA Administrátora (snížení ani správce→správce ne),
    (c) reset cizího hesla, (d) obnova části „uzivatele" ze serverového
    otisku (náhled a soubor ne — ze souboru se účty nezapisují, B27).
    Ověření `potvrdHesloSpravce` (lib/sdilene.mjs) má brzdu jako
    `mojeheslo`: pokus se započítá před ověřením, nad limitem adresy 429
    hned, nad limitem e-mailu 429 jen u špatného hesla, správné heslo
    projde vždy a počítadlo vynuluje (#92). Chybějící pole → 401 bez
    započtení pokusu. Odmítnutí nese `kod: 'hesloSpravce'` — aplikace
    (onlineApi) pak NEshazuje přihlášení. B7 (hlavní účet) beze změny:
    reset hlavního účtu vedlejším správcem je 403 i se správným heslem.
  - **UI:** `dotazHeslo` v `src/ui/dialog.js` (pole type=password, prázdné);
    správa účtů se ptá před založením správce, povýšením a resetem hesla,
    obnova před zápisem účtů z otisku. Zrušení dialogu nic nepošle
    a řekne proč, špatné heslo hlásí „Vaše heslo nesouhlasí".
- **Testy před/po:** test_funkce 233/1 → 234/0 (B35, + zkouška stropu
  s existující zakázkou); test_prava 823/14 → 838/0 (blok AUDIT B77,
  matice práv posílá heslo + řádky „založení správce" a „povýšení na
  Administrátora", brzda e-mailu i adresy); test_obnova 222/4 → 226/0;
  test_dialogy 9/1 → 10/0; overit_online 225/0 (založení správce klikem:
  zrušení / špatné / správné heslo, reset hesla klikem, obnova z otisku
  se ptá); overit_dialogy 28/0 (skutečný modál s polem password).
  Mutace: B35 2 nové, B77 8 nových — všechny chycené; --kontrola zelené.
- **Celé kolo VŠE ZELENÉ** (188 min): sady 232 prošlo / 0 selhalo / 1 přeskočena
  (test.js), mutace jádra 193/193, mutace serveru 368/368, statické 3/3.

## v13.10.3 — mez rozměrů 0,6 m a cenové výjimky ve schvalování (větev claude/vyjimky-schvalovani)

Rozhodnutí J. V. 13. 10. 2026 (noční dávka). Větev z `claude/integrace-13-10b`
(v13.10.2, 0512c51).

- **Mez 0,6 m pro zdvih, šířku a hloubku šachty** (J. V.: „Ano pro zdvih
  a šířku i hloubku menší než 0,6 m. ostatní zatím neřeš."). Navazuje na
  B137: `kontrolyRozmery` (`src/kontroly.js`) nově vrací skupinu `male`
  (kladné číslo pod `KONTROLY_ROZMER_MIN_M` = 0,6 m u `zdvih`, `sirka`,
  `hloubka`). Zábrana „rozmery" ji nepustí do dokumentu OCK (věta „Rozměr
  šachty menší než 0,6 m: … — nejspíš překlep"), server ji odmítne jen
  u NOVÉHO ZÁMKU (`uloRozmeryVZadani` s `naZamek`, volá
  `zamekNovyRozmeryProblem`) — rozpracovaná zakázka se uloží dál. Přesně
  0,6 m projde; rozteč, sloupky, nástupiště, čistý vstup beze změny; strana
  vyřazená P6 se neposuzuje (stávající `zakazkaVyrazena`).
  *Výklad (výchozí volba):* kód odmítnutí je 400 jako u ostatních rozměrů
  nového zámku (B137), ne 403 — jde o vadné zadání, ne o právo.
  Testy: `test_koncova_cena.mjs` +7 (před opravou 4 FAIL: tři zámky pod mezí
  vracely 200, zábrana mlčela; po 107/0). Mutace +4 (chycené 4/4).
- **Cenové výjimky ve schvalování** (J. V.: „Ano, směs do schvalování"
  a u pásu „jiné" „Ponechat se schvalováním"). Nový modul `src/vyjimky.js`
  (v sestavení i v jádru serveru) nad schvalováním slev:
  - *Co je výjimka:* (a) ceník varianty se ve sledovaných položkách
    (`cenikSledovane`, bez přirážky a DPH — `CENIK_ZAKAZKOVE`) liší od
    platného ceníku řady varianty; (b) pás opláštění „jiné" (opláštění po
    stěnách, `oplasteni.steny.*.pasy[].naklad`) má ruční sazbu nižší než
    ceníková. Vyřazená strana (P6) se neposuzuje.
  - *Kdo ji potřebuje:* jen role bez práva ceníku té části (`tab.cenik` pro
    OCK a pás, `tab.cenikproj` pro PROJ); administrátor nikdy.
  - *Mechanismus:* razítko `data.cenovaVyjimka` varianty { stav (čeká /
    schváleno / zamítnuto), otisk, počty, žadatel, schvalil/zamitl + e-mail
    + čas, důvod }. Otisk = FNV z cest a hodnot rozdílných položek a pásů pod
    mezí — změna směsi nebo sazby po schválení schválení zruší (kryje obojí
    jedním rozhodnutím). Požádat smí každý, schválit / zamítnout / vrátit
    administrátor a role s právem „Schvalování slevy nad strop role"
    (`sleva.schvalovani`). Jméno, e-mail, čas i otisk razí server
    (`vyjimkyServerKontrola` v `zakazka_kontrola.mjs`, vzor B2/B101/B105);
    bez práva se nové rozhodnutí odmítne (403) a platné uložené se nesmaže
    ani nepřepíše (vrátí se uložené). Odpověď uložení nese výjimku jako
    slevy (prohlížeč si ji převezme — zámek pak nesouhlasí, B105).
  - *Zámek:* nový zámek (tisk = odeslání) varianty, která výjimku potřebuje
    a nemá platné schválení, odmítne server (`vyjimkyZamekProblem`, 403
    „… — odeslat ji smí jen se schválením nadřízeného …") i prohlížeč
    (zábrana `cenovaVyjimka` v `kontroly.js`, dokumenty obou stran).
    Rozpracované uložení beze zámku projde vždy. Klon variantu výjimku
    nepřenáší (`slevaRozhodnutiZahod`).
  - *UI:* záložka Schvalování — nová karta „Cenové výjimky" pod slevami
    (varianta, co se liší — názvy položek a pásů bez částek, stav,
    Požádat / Schválit / Zamítnout / Vrátit). Přehled „Všechny zakázky"
    (`/api/schvalovani`) nese výjimku jen se stavem a POČTEM položek a pásů
    (`vyjimkaRejstrik`, bez otisku a hodnot; klient hlídá pole).
  - *Výklad (výchozí volby):* 1) „směs" = jakýkoli rozdíl sledované
    položky proti platnému ceníku — i celá starší verze (kvitance „ceny jsou
    dohodnuté"), protože i ta jde ven pod platným ceníkem; 2) klíč, který
    platný ceník vůbec nenese, se neposuzuje (hodnotu doplnil import);
    3) mez pásu „jiné" = nejnižší kladná ceníková sazba opláštění, které se
    u šachty nabízí (interiér / exteriér) — co jde vybrat z číselníku bez
    schválení, jde i jako „jiné"; 4) schvaluje tentýž nadřízený jako slevy
    (právo `sleva.schvalovani`, popis v matici doplněn), bez stropu;
    5) dotisk dokumentu do už uloženého zámku se znovu neposuzuje (data
    zamčené varianty se nemění, výjimka se posoudila u nového zámku);
    6) obnova ze zálohy bere záznam jako doklad.
  - Model 1 ani výpočet ceny se nemění (modul jen posuzuje data).
  - Testy: nová sada `netlify/test_vyjimky.mjs` (37; bez serverových
    kontrol 13 FAIL — zámky směsi i pásu bez schválení 200, podvržené
    schválení obchodníka prošlo, razítka z těla), `src/test_vyjimky.js`
    (40 — otisk, směs, pás, potřeba, kategorie, zábrana, klon), harness
    `overit_schvalovani.mjs` oddíl 9 (zábrana, žádost, schválení, změna
    po schválení, pás). Obě sady zařazené do mutací; mutace +21 (chycené 21/21).
- Kolo nad a168f6c: 2 nechycené mutace (#395 V3, B136 — zámek z ceníku
  sestavení odmítne nově i výjimka, testy hlídaly jen 403) a overit_lista
  (33 → 34 pravidel); testy čtou větu V3 (15f6a53).
- **Celé kolo nad 15f6a53 VŠE ZELENÉ** (155 min): sady 234/0/1 (přeskočen
  jen `test.js`), mutace jádra 193/193, serveru 383/383, statické 3/3.

---

## v13.10.3 — příručka obchodníka aktuální k v13.10.2 (větev claude/prirucka-13-10)

Rozhodnutí J. V. 13. 10. 2026: „Příručka — Ano, v příští dávce". Větev
z `claude/integrace-13-10b` (v13.10.2, 0512c51). Do `test-draft` jen na
pokyn J. V.

- **Obsah (`manual/obsah.json`):** kap. 25 zámek strany (P6) — seznam
  OPR → PROJ vynulovaná, OVP → OCK vynulovaná, obě čísla → vede OCK, bez
  čísla obě strany; snímek lišty; rámeček o starších zakázkách
  s upozorněním „Zakázka dřív počítala projekci i OCK" (`stranyDriv`);
  zrušené tlačítko pro počítání vyřazené strany (bez doslovného názvu,
  hlídá `test_zamek_strany` (l)). Kap. 11 a 13 „Opláštit i prohlubeň" (P2).
  Kap. 28 probarvení ceníků (prázdná Cena Zahraničí nesvítí = jako v ČR).
  Kap. 1–3 odhlášení na všech zařízeních (B6), správce mění vlastní heslo
  jen „Změnit heslo…" (B77-zbytek). Kap. 19 rozhodnutí o slevě vrací jen
  nadřízený (B101). Úvod „Co je nového ve verzi v13.10". „Historická
  kalkulace" příručka nezmiňovala (ani na nových snímcích).
- **Snímky (`manual/snimky_auto.mjs`, Playwright nad zkušebním ceníkem):**
  přefoceno všech 22; nový `zamek-strany`; Detail výpočtu PROJ se fotí ze
  smyšlené zakázky `2026 - OVP - CN - 9104` (u 9100 s číslem OPR je teď
  PROJ vynulovaná).
- **Renderer (`manual/sablona.html`):** zná `*kurzívu*` — obsah.json ji
  psal na ~80 místech a v příručce svítily holé hvězdičky.
- **`overit_manual.mjs`** +10 kontrol (9 témat v13.10.2 + holé hvězdičky).
  Pojistka: nad příručkou v13.10.2 z podkladů 36 OK / 10 FAIL; nad novou
  před opravou rendereru 46/1; po 47 OK / 0 FAIL.
- Hotová příručka `2026-10-13_kalkulator_v13.10.3_MANUAL_OBCHODNIK.html`
  je jen v kopii podkladů `/home/user/kng_podklady_prirucka-13-10`
  (na Disk ani do repa se nenahrává).
- Navazující práce: kapitola o lištách rozpracované/odeslané zakázky
  (#404, větev `claude/listy-404`) se tu neměnila — po integraci #404
  upravit text (kap. 6, 8, 29) a přefotit.

**Celé kolo nad b2181e9 VŠE ZELENÉ (158 min 55 s):** sady 232/0/1 (přeskočen jen
`test.js`), mutace jádra 193 z 193, mutace serveru 358 z 358, statické
kontroly 3 z 3. Podklady: kopie s příručkou přejmenovanou na v13.10.3.

## v13.10.2 — integrace dávek 13. 10. 2026 do test-draft (větev claude/integrace-13-10b)

Pokyn J. V. 13. 10. 2026: „souhlasím s výchozími, slouč všechny tři větve do
test-draft". Z `test-draft` (v12.10.4, 1df7283), merge commity (bez rebase)
v pořadí: `claude/davka-13-10` (#400 zbytek, #402 hlídač harnessů a odkaz na
release s popisem, #403 nízké nálezy, revize auditu), `claude/cenik-barvy`
(probarvení ceníků, bez Historické kalkulace), `claude/k22-p2-p6` (P2
„Opláštit i prohlubeň", P6 zámek strany). Každá větev nesla v13.10.1 →
integrace v13.10.2. Výchozí odpovědi J. V. ke všem otevřeným otázkám
odsouhlaseny.

- **Co je nové:** probarvení buněk ceníků (0/prázdné světle červeně, Kč nad
  40 000 světle oranžově); P6 — druhá strana zakázky se podle čísla nabídky
  zamkne a vynuluje (OPR → PROJ, OVP → OCK), ruší se „Počítat i tuhle
  stranu"; P2 přejmenování „Opláštit i prohlubeň"; odkaz na release s popisem
  změn (`nastroje/release_odkaz.py`); hlídač prohlížečových harnessů.
- **Co je opravené:** B138, B77-zbytek, B107 (+B42, B25), B129, B130 (#400
  hotovo); B83, B81, B103, B101, B105, B6, B35 (#403); regrese a obchvaty
  z auditu dávky (409 po tisku hned po schválení, B101/B138/B103 obchvaty,
  souběh odhlášení).
- **Odebráno:** tlačítko a okno „Historická kalkulace".

Konflikty a jak se vyřešily:
- `CHANGELOG.md`, `PREDAVKA.md`: zachovány záznamy všech větví.
- `netlify/mutace.mjs` (seznam sad): `test_analytika`, `test_cenik_popisy`,
  `test_schvalovani` (dávka) + `test_zamek_strany` (P6).
- `netlify/test_koncova_cena.mjs`: blok B105/B138 (dávka) i blok P6/N4.
- `src/zakazka.js` `zahrJenRealizaceNabidnout`: sloučeno automaticky —
  drží B129 (nic u zakázky s odeslanou variantou) i D6f (nic u čísla OPR,
  návrat `'zrusitJenOck'`).

**Celé kolo nad 0512c51 VŠE ZELENÉ (165 min 38 s):** sady 232/0/1 (přeskočen jen
`test.js`), mutace jádra 193 z 193, mutace serveru 358 z 358, statické
kontroly 3 z 3. (První pokus přerušil v 16:54 restart kontejneru; spuštěno
znovu nad týmž commitem.)

## v13.10.1 — dávka po 22. kole: #400 zbytek, visící harness, popis releasů (větev claude/davka-13-10)

Pokyn J. V. 13. 10. 2026 přes koordinační sezení 22. kola. Větev
z `test-draft` (v12.10.4, 1df7283). Roadmapa #400 (zbytek) a #402–.

- **Pravidlo J. V. 13. 10.: odkaz na release nese popis změn.** `CLAUDE.md`
  (oddíl Tagy, releasy) + nový nástroj `nastroje/release_odkaz.py <verze>
  <SHA>` — z oddílů `## v<verze>` v CHANGELOG sestaví krátký popis (nálezy,
  čísla roadmapy, výsledek kola; řádek s částkou vynechá) a odkaz
  `releases/new?…&body=…`; `--upravit` dá odkaz na úpravu vydaného releasu
  a text k vložení. Test `src/test_release_odkaz.js` (21; bez nástroje
  7/14, mutace bez kódování a bez filtru částek po 1 FAIL).
- **Visící harness (nízká, z N1) — #402.** `overit_online.mjs` po selhání B59
  (server nabídku neuložil) visel: `onlineOtevri` neuložené zakázky otevřel
  skutečný modál a `page.evaluate` nemá limit — kolo stálo bez výpisu.
  Nový `nastroje/harness_hlidac.js`: strop každého `page.evaluate` (120 s,
  chyba nese, který krok visel), celkový strop (20 min), nezachycená chyba
  → úklid (sám se stropem 5 s) → kód 1. Zapojeno v `overit_online.mjs`;
  `spust_testy.sh` navíc pouští každý harness přes `timeout`
  (`KNG_HARNESS_LIMIT`, výchozí 900 s) — visení = selhání. Pojistka: s
  rozbitým B59 (šířka 0) harness před opravou visel do vnějšího `timeout`
  (kód 124 po 500 s), po opravě skončí za 120 s kódem 1 s popisem kroku.
  Test `src/test_harness_hlidac.js` (11; mutace bez obalení → kód 1 bez
  souhrnu, mutace `konec(0)` → 2 FAIL).
  Strop je proměnná uvnitř `spust_prohlizec` (sada `test_harness_podklady.js`
  si funkci vyjímá samotnou — s proměnnou mimo funkci padala 5/25); sada
  nově podstrčí i visící harness (`KNG_HARNESS_LIMIT=2`) → selhání s „HARNESS
  VISEL", 25/0.
- **B138 (střední) — dvoukrok se starší zveřejněnou verzí ceníku.** (1) nová
  zakázka se starší verzí celou (200), (2) platný ceník + klíč, který starší
  verze neměla (import ho doplnil nulou, např. hodiny statiky opláštění) = 0
  → 200 i se zámkem. Rozhodnutí J. V. 12. 10.: opravit. Kontrola ceníku
  (`src/uloziste.js`, skupiny B128) ve skupině „uložená verze + platný ceník"
  odmítne nulu, kterou nese jen uložená verze, ve SMĚSI (ceník se od uložené
  verze liší) — leda ji některá zveřejněná verze skutečně nesla nebo ji má
  i platný ceník. Uložení beze změny ceníku a přechod na platný ceník celý
  projdou dál. Klient: přepočet vybraných položek (`cenikPrepocti`) přepočte
  i takovou nulu (zakázkové hodnoty ne). Testy: `test_koncova_cena.mjs` +9
  (před 3 FAIL — krok 2, 2+3 se zámkem, klon; po 83/0), `test_cenik_stari.js`
  +1 (před FAIL, po OK); mutace serveru B138 ×2 (chycené 2/2).
- **B77-zbytek (střední) — reset hesla na vlastní účet.** Akce „heslo"
  (reset správcem) na VLASTNÍ účet obešla `mojeheslo` — bez starého hesla
  a bez brzdy; kdo se dostal k cookie správce (i hlavního), převzal účet
  natrvalo. Server ji teď odmítne (403, odkaz na „Změnit heslo"); v seznamu
  uživatelů vlastní řádek nabízí „Změnit heslo…" (dialog se starým heslem),
  cizí dál „Nové heslo…". Testy: `test_prava.mjs` +3 (před 2× 200, po 805/0),
  `overit_online.mjs` +2 (před 214/1, po 215/0); mutace serveru chycená.
- **B107 (střední) — bootstrap hlavního účtu.** Zakládal účet bez
  `hesloVerze` (= 0): po smazání účtu a novém bootstrapu platila cookie
  z doby před smazáním. Nově verze = čas založení (jako B76), heslo
  z prostředí se porovnává v konstantním čase (`tajneShodne` v
  `lib/sdilene.mjs`, B42 — hash obou stran, délka nevyteče) a musí splnit
  pravidlo délky (B25; krátké bootstrap nespustí). Testy:
  `test_prihlaseni.mjs` +10 (před 53/7, po 60/0); mutace serveru 2 nové
  + přesměrovaná „zaváděcí heslo se nekontroluje" (3/3).
- **Revize dávky (audit 13. 10. 2026, dvě čočky, subagenti jen četli; vysoký
  nález žádný).** Opraveno v téže dávce:
  - *Regrese B105 (střední):* server razil čas schválení vlastním časem,
    prohlížeč držel čas kliknutí → nabídka vytištěná hned po schválení
    skončila při dalším uložení 409. Čas z prohlížeče se přijme do 10 min
    od času serveru, jinak razí server; server navíc vrací v odpovědi slevy,
    jak je uložil (`slevy`), a prohlížeč si je převezme
    (`onlineSlevyZeServeru`, jen u neměněné slevy). U nezměněného
    rozhodnutí se z uložené verze obnoví všechna pole (e-mail, důvod).
  - *Obchvat B101 (nízká):* rozhodnutí šlo smazat stavem `''`, automatickým
    nebo neznámým — teď se bez práva a beze změny procent vrací uložené
    rozhodnutí při jakémkoli stavu (výjimka: prohlížečem přepnuté zamítnutí
    pod marží); neznámý stav slevy se odmítne. Mez: dvojí změna procent
    (10 → 10,001 → 10) je nová žádost.
  - *Obchvat B138 (střední):* aplikace od V38 zveřejňuje chybějící klíč
    výslovnou nulou, takže výjimka „nulu nesla některá verze" pustila tentýž
    útok (−0,7 % se zámkem). Výjimka zrušena; hlídají se jen položky, které
    klient umí přepočítat (`cenikSledovane`, bez přirážky a DPH) — mrtvý klíč
    přepočet nezablokuje. Klient vynucuje přepočet nuly jen roli bez práva
    ceníku (`vynutNuly`) — kdo ceník měnit smí, tomu odškrtnutá položka
    zůstane.
    Skupinu se základem v ceníku sestavení `doplnenaNula` nehlídá — tu
    hlídá B133 (kolo nad ea34e65 ukázalo, že by se pojistky překrývaly
    a mutace B133 zůstaly nechycené).
  - Kolo nad ea34e65 (129 min): sady 227/0/1, jádro 189/189, server 341/344,
    statické 2/3 — nechycené B133 ×2 (viz výš) a „platnost relace se
    neověřuje": test v `test_prava.mjs` podvrhoval cookie hlavního účtu
    s verzí hesla 0, kterou bootstrap od B107 nemá — teď bere verzi
    z úložiště. Statická kontrola: krátké heslo v testu B107 jako literál →
    proměnná.

**Celé kolo nad dd9c24b VŠE ZELENÉ (129 min 55 s):** sady 228/0/1 (přeskočen
jen `test.js`), mutace jádra 189 z 189, mutace serveru 346 z 346, statické
kontroly 3 z 3. Podklady: `/home/user/kng_podklady` (šablony z Disku, příručka
přejmenovaná na v13.10.1).
  - *Obchvat B103 (nízká):* „toString", „hasOwnProperty" aj. shodily sběr
    textů stejně — odmítá se vše z `Object.prototype`, mapa sběru je bez
    prototypu.
  - *B6 (nízká):* odhlášení zapisovalo celou kopii účtu z ověření relace —
    souběžná změna správce se mohla přepsat zpět. Účet se čte znovu těsně
    před zápisem a mění se jen verze hesla (okno zúžené, plně atomický zápis
    úložiště neumí — mez). Hláška neplatné relace už netvrdí „heslo bylo
    změněno".
  - Drobnosti: strop harnessu 25 min (nad hlídačem 20 min), bez GNU
    `timeout` běh bez stropu; `release_odkaz.py` filtruje částky i v titulku
    a ve tvaru „1 200,- Kč" a před zkrácením; `csvBunka` neprefixuje „- položka"
    s mezerou (komentář opraven: apostrof v CSV zůstane vidět); lišta B130
    jen pro počítané strany a bez tvrzení o důvodu.
  - Neopraveno (k rozhodnutí J. V.): B35 strop jde zaplnit smetím jedním
    účtem (návrh: zakládat `cas/` jen pro existující zakázku); B77-zbytek —
    s cookie správce lze dál založit nový účet Administrátor (návrh:
    citlivé akce správce znovu s heslem); B128/B138 záměr „dohodnutá cena
    zůstává" (směs se skutečnými staršími cenami) dál projde.
  Testy: `test_schvalovani.js` +6 (před 75/4), `test_koncova_cena.mjs` +6
  (regrese 409 před 85/2, výslovná nula před 88/1), nový
  `src/test_slevy_ze_serveru.js` (před 0/1, po 4/0), `test_cenik_stari.js`
  +1, `test_cenik_popisy.js`, `test_csv_vzorce.js`, `test_release_odkaz.js`
  (před 20/1); mutace: neznámý stav, chybějící `slevy` v odpovědi,
  přesměrované B101/B105/B6/B103.
- **B129 (nízká) — „jen realizace" u zakázky s odeslanou variantou.** `jenOck`
  je vlastnost zakázky — dotaz po přepnutí řady ceníku by změnil i odeslanou
  nabídku. `zahrJenRealizaceNabidnout` u zakázky se zamčenou variantou nic
  nenabídne (oběma směry). `test_zahr_jen_realizace.js` +3 (před 13/2, po 15/0).
- **B130 (nízká) — odeslaná nabídka bez zmrazeného výsledku.** Nový
  `zamekPrepoctenoDnes(v)` (strany bez zmrazených čísel); lišta zámku pak
  říká „Částky … nejsou zmrazené … přepočtené dnes". `test_zamek_otisk.js`
  +5, `overit_online.mjs` +2 (lišta starého zámku vs. zámku s výsledkem).
- **B83 (nízká) — CSV exporty bez ochrany vzorců.** Čtyři exporty pro
  překladatele (nepřeložené fráze šablon ×2, techspec, slovník jen v aplikaci)
  dávaly text do buňky, jak byl — „=HYPERLINK(…)" by Excel spustil. Nová
  `csvBunka` (format.js): uvozovky + apostrof před `= + - @ TAB CR`. Test
  `src/test_csv_vzorce.js` (15; před 1/5) hlídá i každý budoucí export
  `text/csv` v `src/ui`.
- **B81 (nízká) — prototypové klíče v analytice.** Klíč „constructor"
  v dávce klienta našel v mapě funkci Object (počítadlo se slilo do textu,
  `pocty.constructor` prošlo jako známé), „__proto__" psal do prototypu;
  totéž e-mail v `poUzivateli` a číslo zakázky v `cas/`. Nový
  `analytikaKlicPovolen` + dotaz jen na vlastní vlastnosti. `test_analytika.js`
  +6 (před 5 FAIL).
- **B103 (nízká) — prototypové klíče v dodatkových textech.** Položka
  „constructor" shodila sběr textů ze zakázek (`/api/popisy?sber=1` → 500),
  „__proto__" zmizel. `popisyOciste` a `popisyJazykyOciste` je nepřijmou.
  `test_cenik_popisy.js` +2 (před 2 FAIL). Mutace B81, B103 (sady přidány
  do mutací serveru) a přesměrovaná B8 — 3/3.
- **B105 (nízká) — čas rozhodnutí o slevě z prohlížeče.** Server bral
  `schvalilKdy`/`zamitlKdy`, pokud je klient poslal — rozhodnutí šlo
  antedatovat. Čas teď razí server vždy; porovnání „totéž rozhodnutí" čas
  nepočítá a uložený serverový čas se drží.
- **B101 (nízká) — rozhodnutí zpět na „čeká" bez práva.** Obchodník uložením
  vrátil zamítnutí (nebo schválení) do fronty jako nerozhodnuté. Bez změny
  procent a bez práva rozhodnout se vrací uložené rozhodnutí; vedoucí
  („Vzít rozhodnutí zpět") smí, nová procenta = nová žádost. Testy:
  `test_schvalovani.js` +6 (před 69/4, po 73/0); mutace B101, B105 chycené
  (sada přidána do mutací serveru); `overit_schvalovani` 57/0.
- **B6 (nízká) — odhlášení jen v prohlížeči.** Odhlášení mazalo cookie, ale
  zkopírovaná relace platila dál až 12 hodin. Teď odhlášení zvedne verzi
  hesla účtu — **neplatí pak žádná dosud vydaná relace toho účtu, vědomě
  i na ostatních zařízeních** (jako změna hesla; výchozí výklad, J. V. může
  chtít jen tuto relaci — to by vyžadovalo seznam relací na serveru).
  Odhlášení bez relace dál projde. `test_prihlaseni.mjs` +7 (před 65/2, po
  67/0); matice v `test_prava.mjs` se po odhlášení přihlásí znovu (805/0);
  mutace chycená.
- **B35 (nízká) — strop počtu klíčů `cas/` v analytice.** Tvar čísla hlídal
  B8, počet ne. Nově `ANALYTIKA_MAX_CASU` = 5 000 (výchozí, rezerva na roky):
  nad stropem se nová zakázka nezaloží, existující se přičítá dál. Seznam
  klíčů se čte jen při novém klíči. `test_funkce.mjs` +3 (před 228/2, po
  230/0); mutace chycená.

## v13.10.1 — probarvení ceníků, bez Historické kalkulace (větev claude/cenik-barvy)

Zadání J. V. 13. 10. 2026. Větev `claude/cenik-barvy` z `test-draft`
(1df7283, v12.10.4); do `test-draft` jen na pokyn J. V.

### Probarvení buněk ceníku

„Nastav v cenících pravidlo probarvení buněk. Světle červeně všechny, kde je
hodnota nula nebo není vyplněno a světle oranžově všechny, kde je hodnota
vyšší než 40000,- Kč."

Výklad:
- „Ceníky" = editory **Ceník nákladů OCK** a **Ceník nákladů PROJ**
  (`src/ui/cenik_ui.js`): všechna číselná pole tabulky — hodnoty z
  `CENIK_DEF`/`CENIK_DEF_PROJ`, sloupec Cena Zahraničí, trvalé (katalogové)
  položky OCK (cena i výchozí množství) a trvalé položky PROJ (cena / hodiny).
  Globální přirážka a sazby DPH nad tabulkou probarvené nejsou (nejsou to
  buňky ceníku, ale pole hlavičky).
- **Světle červená** = 0 nebo prázdné pole, u všech číselných položek bez
  ohledu na jednotku. Výjimka: prázdná **Cena Zahraničí** znamená „jako ČR",
  tedy platný stav — červeně svítí jen zapsaná nula.
- **Světle oranžová** = hodnota **> 40 000** (přesně 40 000 ne) u položek
  v Kč: jednotka začíná „Kč" (Kč, Kč/ks, Kč/kg, Kč/hod, Kč/h, Kč/m², Kč/bm,
  Kč/m, Kč/km, Kč/nýt, Kč/cesta, Kč/j., Kč/m výšky, Kč/nástupiště, Kč/EUR).
  Ne u %, hod, kg (CENIK_DEF) ani u množství (ks) a hodin trvalých položek.
  Jednotky jsou v ceníku u každé položky, odhad nebyl potřeba.
- Barva se počítá z hodnoty v políčku: při vykreslení (otevření záložky,
  načtení zakázky, přepnutí varianty či verze ceníku — vše ceník kreslí znovu)
  a živě při psaní (`input`/`change`). Jen vzhled — nic se nezapisuje do dat
  ani výpočtu.

Kód: pravidlo `cenikBunkaTrida(hodnota, jednotka, {prazdnaOk})` +
`cenikJednotkaKc`, `CENIK_BARVA_MEZ_KC` v `src/cenik.js` (export pro Node);
`cenikBarvaAttr`/`cenikObarvi`/`cenikObarviVse` a posluchač v
`src/ui/cenik_ui.js`; CSS třídy `cenik-nula`, `cenik-vysoka` s barvami jako
proměnné v `:root` (`--cenik-nula-bg` …). Tmavý režim aplikace nemá.

Testy (pojistka proti prázdnému testu):
- `src/test_cenik_barvy.js` — před opravou 0 OK / 1 FAIL (pravidlo
  neexistuje, test končí), po opravě 35 OK / 0 FAIL.
- `overit_cenik_barvy.mjs` (prohlížeč) — nad sestavením v12.10.4 4 OK /
  9 FAIL a pád (`cenikObarviVse is not defined`), po opravě 22 OK / 0 FAIL.

### Odstraněno tlačítko „↩ Historická kalkulace…"

„Odstraň z hlavičky tlačítka Historická kalkulace. Myslím, že už k ničemu
není."

- Tlačítko zmizelo z lišty zakázky v Kalkulaci OCK i PROJ
  (`src/ui/common.js`) a z karty Kalkulace v zakázce (`src/ui/seznam_ui.js`,
  i s vysvětlující poznámkou). V příručce (`manual/obsah.json`) zmíněné nebylo.
- Mrtvý kód pryč: okno archivu `src/ui/archiv_ui.js` (smazáno, i z
  `build.py`), `#archiv-overlay` a jeho CSS v `src/app_template.html`, model
  archivu v `src/archiv.js` (hledání, řazení, `vytvorAlternativu` …) — nic jiné
  ho nevolalo (ověřeno grepem přes `src/`, `netlify/`, harnessy).
- **Zůstává** `puvodPopis` (v `src/archiv.js`): varianty, které oknem dřív
  vznikly, jsou v uložených zakázkách dál a nesou `puvod` — věta o původu
  v hlavičce kalkulace a značka ⤺ v seznamu kalkulací se jim ukazují dál.
- Testy, které okno zkoušely: `src/test_archiv.js` zúžen na `puvodPopis` +
  pojistku, že se tlačítko/okno do zdrojů nevrátí; `netlify/test_klon_sleva.mjs`
  — vypuštěn oddíl C (alternativa z archivu, N44; klon a duplikát hlídají A, B,
  D); `overit_lista.mjs` — oddíl #17 nahrazen kontrolou, že tlačítko v liště
  ani v seznamu není a okno v sestavení chybí, varianta s `puvod` se pro #35
  vyrábí přímo; `overit_online.mjs` — tlačítko se už nepočítá mezi živá
  v režimu čtení, nově se hlídá, že chybí; `src/test_escape.js` — vypuštěn
  výjimkový záznam pro `archiv_ui.js`.

Testy (pojistka proti prázdnému testu, proti sestavení v12.10.4):
- `src/test_archiv.js` — před 7 OK / 8 FAIL, po 15 OK / 0 FAIL.
- `overit_lista.mjs` — před 250 ✓ / 5 ✗, po 255 ✓ / 0 ✗.
- `overit_online.mjs` — před 213 OK / 1 FAIL, po 214 OK / 0 FAIL.

**Celé kolo nad edb6c71 VŠE ZELENÉ:** sady 221/0/6 (přeskočeny `test.js` — není
v exportu — a pro chybějící firemní podklady `overit_manual`, `overit_nabidka_proj_word`,
`overit_sablona`, `overit_sablony_online`, `overit_sod`), mutace jádra 189 z 189,
mutace serveru 333 z 333, statické kontroly 3 z 3. (První běh celého kola narazil
na časový limit sezení uprostřed mutací serveru — 332 chycených, žádná nepřežila,
pracovní kopie čistá; mutace serveru + statické kontroly proto doběhly znovu
samostatně, 78 min.)

## větev claude/k22-p2-p6 (neuvolněno)

Paralelní větev z `test-draft` = `1df7283` (v12.10.4) podle promptu J. V.
`PROMPT_PARALELNI_VETEV_K22_P2_P6.md` (rozhodnutí J. V. 13. 10. 2026 k bodům
P2–P6 z 19. kola). Verze ve větvi v13.10.1 (sjednotí J. V. při integraci).
Nahrazuje podobu **P2 a P6 z v2.10.1** (větev `claude/k19-nalezy`, výchozí
návrhy). P4 a P5 zůstávají, jak jsou (rozhodnutí J. V. 13. 10.); hodiny
statického posouzení opláštění (P5) nastaví J. V. v Ceníku OCK sám — ceník
se ve větvi nemění.

### P2 · K19-N104 — „Opláštit i prohlubeň" (místo „Prosklít i prohlubeň")

Rozhodnutí J. V. 13. 10. 2026: řešení P2 z main je v pořádku, jen se
zaškrtávátko v zadání šachty přejmenuje. Zkratka nastaví všem stěnám A–D
„Opláštění začíná" = −prohlubeň a opláštění stěny nemusí být sklo (typ
stěny může být plech) — název má říkat, co zkratka dělá.
- Zadání šachty: popisek „Opláštit i prohlubeň", nápověda pole Prohlubeň
  („Opláštění i v prohlubni: zaškrtněte „Opláštit i prohlubeň"…"),
  nápověda zaškrtávátka („opláštění i v prohlubni", „není co opláštit")
  a hláška u nulové prohlubně („není co opláštit").
- Detail výpočtu: řádek „Opláštěná prohlubeň" a odkaz na zkratku novým
  názvem. Příručka text zkratky nenesla (beze změny).
- Jen texty: názvy funkcí (`prohlubenSkloSet`, `prohlubenSkloRadek`,
  `oplasteniProhlubenNastav/Vse/Sleduj`), uložená data ani výpočet se
  nemění. Komentáře a starší záznamy CHANGELOG zůstávají (historie).
- Test `src/test_oplastit_prohluben.js`: texty UI, detailu a příručky
  (a dist po sestavení) + otisk zadání po zaškrtnutí/odškrtnutí shodný
  s 1df7283 (sha256). Před opravou 1 OK / 5 FAIL, po ní 7 OK / 0 FAIL.
  `overit_oplasteni.mjs` přepsán na nový název (+1 kontrola popisku
  řádku, 92 OK), `overit_lista.mjs` 271/271.

### P6 · K19-N114 — zámek strany: vyřazená strana se uzamkne a vynuluje

Rozhodnutí J. V. 13. 10. 2026: vrací se zadání z 1. 10. 2026 („V případě,
že je kalkulace naceněna v OCK, měla by se kalkulace projekce uzamknout
a vynulovat. Toto platí vice versa." a „Druhou stranu kalkulace už nebudeme
umožňovat počítat" — Pipedrive eviduje OCK a projekci vždy zvlášť pod
vlastním číslem). Nahrazuje P6 z v2.10.1 (měkký zámek: zašedlá strana se
dál počítala, výjimka „Počítat i tuhle stranu", dialog „jen realizace" pro
každou zahraniční zakázku). Pojem: **zámek strany** (OCK × PROJ jedné
zakázky) — nesouvisí se zámkem varianty po tisku (`zamekPoTisku`) ani se
„stranami" dokumentů v jeho otisku.

Jedno pravidlo v jádře (`src/zakazka.js`):
- `zakazkaVedouciStrana` — `jenProj` → PROJ, `jenOck` → OCK, jinak číslo
  nabídky: číslo zakázky mimo řadu OVP → OCK (i když vlastní číslo má
  i hlavička PROJ), řada OVP / vlastní číslo PROJ → PROJ, bez čísla → ''.
- `zakazkaVyrazenaStrana` ('proj' | 'ock' | ''), `stranaZamcena` z ní;
  `vysledekStrany(zak, v, strana, jekly)` — vyřazená strana `null`, jinak
  `vypocetZ` / `vypocetProjZ` (ty zůstávají čisté, otisk se nemění);
  `zakazkaDrivObeStrany` (dřív `obeStrany: true` nebo čísla obou stran);
  `zakazkaVyrazenaText` (hláška zábrany a lišty).
- `obeStrany` nic nenastavuje (novaZakazka, migrace, dialog, tlačítko);
  ve starších datech zůstává a ignoruje se.

Výstupy (vyřazená strana se nikde nesčítá, netiskne ani nekontroluje):
- `sluzba.js` (server i přehledy) — `cenaOck`/`cenaProj` null, marže jen
  z vedoucí strany; `porovnaniVariant` vyřazenou stranu nesčítá (i otisk
  souhrnu nového zámku `zamekOtiskZPorovnani`); `spocitejVariantu`
  (souhrn řídící varianty, porovnání, seznam variant); marže v liště
  (`marzePrehledAkt`); krycí list OCK (`kryciCtx` — typ produktu bez
  „+ projekce" u čísla OPR, bez hodnoty OCK u OVP); `nabidkaProjPlatby`
  (plán plateb PROJ) null; `cenik_stari.js` (dopad ceníku) a rejstřík
  (`jenProj` = vedoucí PROJ, druh pro filtr, bez cen) jedním pravidlem;
  schvalování slev (UI i serverová marže slevy) vyřazenou stranu nebere.
- Kontroly: `kontrolyProved` odvodí `jenProj`/`jenOck` z vyřazené strany
  a data vyřazené strany z kontextu vyjme (`kontrolyCtxStrany`) — mlčí
  `projZahranici`, `planPlatebWordProj`, `cenaWordProj`, `slevaProj`,
  `cenaNula` za PROJ… (tím odpadá i K21-N1). Nové pravidlo `stranyDriv`
  (upozornění, ne zábrana): „Zakázka dřív počítala projekci i OCK. Od této
  verze se nabízejí zvlášť — Kalkulace PROJ je vynulovaná. Projekci nacen
  v samostatné zakázce."
- Dokumenty: `kontrolyStranaZabrana(zak, typ)` — v `dokumentZabrana`
  (jako první zábrana) i v `dokumentVygeneruj` (vzor #377): nabídka a tisk,
  krycí list, SoD vyřazené strany (plán plateb PROJ jede s nabídkou a SoD
  PROJ) nevzniknou, ani dotisk do odeslané varianty; kompletní náhled
  podkladů nabídky OCK taky. Buildery dokumentů (`nabidka.js`,
  `nabidka_proj.js`, `kryci_proj.js`) se neměnily — je to dokument jedné
  strany a vyřazenou zastaví zábrana.
- UI: lišta vyřazené strany („uzamčená a vynulovaná (0 Kč) … druhá strana
  se nabízí samostatnou zakázkou, protože Pipedrive eviduje každou nabídku
  zvlášť"), tlačítko „Počítat i tuhle stranu" a `zamekStranyPovol` zmizely,
  „Přejít do počítané kalkulace" zůstává; obrazovky vyřazené strany
  (kalkulace, nabídková karta, detail výpočtu, technická specifikace)
  se kreslí s vynulovanými částkami (`stranaNulujKresli`, `fmt`/`fmt0` →
  0 Kč) a štítkem „0 Kč — vynulováno, cenovka vzniká v …"; krycí list
  vyřazené strany jen panel. U `jenOck` je v liště PROJ přepínač „Zakázka
  je jen realizace (bez PROJ)" (tělo PROJ je zamčené, jinak by nešel zrušit).
- Server (`netlify/lib/zakazka_kontrola.mjs`, D6g): `zakazkaVyrazena` ze
  sdíleného pravidla; nový zámek vedoucí strany se neposuzuje podle ceníku
  ani ceny / rozměrů vyřazené strany; nový zámek i nový dotisk dokumentu
  vyřazené strany → 403. Data se nemění, uložení zamčené varianty projde.
- Příručka (`manual/obsah.json`, kap. 25): podnadpis „Uzamčená a vynulovaná
  kalkulace", věta o tlačítku a „při obou číslech se nezamyká nic" pryč.
  Snímky obrazovky v příručce se nepřegenerovaly (lišta se změnila jen
  textem a jedním tlačítkem).

Rozhodnutí (výchozí volba a výklad označeny, ať jde přepnout):
- **D6a** (J. V. 1. 10., potvrzeno 13. 10.) — výjimka „Počítat i tuhle
  stranu" se ruší.
- **D6b** (výchozí) — vynulování je pravidlo čtení: zadání vyřazené strany
  zůstává, po smazání / změně čísla se cena vrátí na korunu.
- **D6c** (výchozí) — spouštěč je číslo nabídky + `jenProj` / `jenOck`,
  ne cena.
- **D6d** (výchozí) — platí i pro varianty odeslané před změnou: přehledy
  a nový krycí list jen vedoucí strana, odeslané dokumenty a otisk
  (`zamek.vysledek`) beze změny, nový dotisk vyřazené strany zablokovaný
  (klient i server).
- **D6e** (výklad) — čísla na obou stranách → vede OCK (číslo zakázky).
- **D6f** (výchozí) — dialog „jen realizace" jen pro zahraniční zakázku
  bez čísla; zakázka s číslem OPR (tvar K22-Z02) ho nedostane. Návrat do
  tuzemska nabídne zrušení `jenOck` (návratová hodnota `'zrusitJenOck'`,
  dřív `'obeStrany'`). Vypnout: `zahrJenRealizaceNabidnout` → vždy `null`.
- **D6g** (výklad bezpečnostní zrcadlovosti) — server bere vyřazenou stranu
  ze stejného pravidla jako klient (V3, B137).
- Výklad navíc: serverové kontroly „nikomu" (záporné částky B111, rozměry
  B137 při uložení, typy #340) platí dál i pro data vyřazené strany —
  uvolnily se jen kontroly nového zámku. Otisk souhrnu nového zámku
  (`zamek.otisk`) nese u čísla OPR jen OCK.

Testy (počty před → po):
- nová `src/test_zamek_strany.js` (body a–m promptu): na 1df7283
  17 OK / 31 FAIL, po opravě 52 OK / 0 FAIL;
- `netlify/test_koncova_cena.mjs` + blok P6 (k, h): na 1df7283 74 OK /
  5 FAIL, po opravě 82 OK / 0 FAIL;
- `overit_zahranicni.mjs` + P6 UI (lišta, štítek, 0 Kč, krycí list panel,
  dokumenty zhasnuté, vratnost, OVP) a dialog K22-Z02: 56 OK / 0 FAIL;
- přepsané na nové pravidlo: `test_zakazka.js` (obě čísla → OCK, obeStrany
  ignorován), `test_zahr_jen_realizace.js` (14/0), `test_kryci.js`,
  `test_porovnani.js`, `test_sluzba.js`, `test_zamek.js`,
  `test_zaokrouhleni.js`, `test_kontroly.js` (33 pravidel),
  `test_cenik_dopad.js`, `netlify/test_prava.mjs` (#395 V3 PROJ s číslem
  OVP) — kombinace OCK + PROJ se v nich ověřuje na zakázce bez čísla;
- harnessy, které z jedné zakázky tiskly obě strany, přepínají číslo
  podle strany (`overit_sod.mjs` OPR/OVP 49/0, `overit_nabidky_dph.mjs`
  nabídka OCK s číslem OPR 24/0, `overit_xss.mjs` plán plateb PROJ u čísla
  OVP — 8 náhledů místo 9, 338/0); `overit_lista.mjs` čeká 33 pravidel;
- (m) souhrn a cena OCK testovacích zadání u zakázek s číslem OPR na korunu
  jako na 1df7283 (otisk sha256, Model 1 i 2); `engine.js` ani
  `engine_proj.js` se nezměnily — `nastroje/porovnani_modelu.js` dává
  stejný výstup jako na 1df7283;
- mutace: serveru +13 (P6, chycené 13/13), jádra +4 (chycené 4/4).

### Celé testovací kolo (13. 10. 2026)

`nastroje/testovaci_kolo.sh` s `KNG_PODKLADY=/home/user/kng_podklady`
(firemní šablony k dispozici — harnessy šablon a smluv běžely, žádný se
nehlásil jako přeskočený). Kolo se pustilo ve dvou částech, protože
nástroj sezení ukončí proces na pozadí po 2 h a první celé kolo (nad
7f6baa9) se tak zastavilo uprostřed mutací serveru — do té doby ukázalo
jedinou nechycenou mutaci „revize N4" (opraveno v 690d409, test N4 přes
přepnutí na jenOck).
- část 1 nad 690d409 (`--jen build,sady,mutace-jadro`, 44 min): sestavení
  ✓, sady **226 prošlo / 0 selhalo / 1 přeskočeno** (jen `test.js` — shoda
  s Excelem není v exportu), mutace jádra **193 z 193**;
- část 2 nad 690d409 (`--jen mutace-server,staticke`, 86 min): mutace
  serveru **345 z 346** — jediná nechycená „B137: rozměry OCK se hlídají
  i u dokumentu strany PROJ" je od P6 nedosažitelná (dokument PROJ smí
  vzniknout jen u zakázky s vyřazenou OCK, kterou zamekNovyRozmeryProblem
  pustí řádkem výš) → z mutací vědomě vyřazena s komentářem (345 úseků,
  `--kontrola` zelená); statické kontroly **3 z 3**.

---

## v12.10.4 — integrace nočních dávek N1–N3 (větev claude/integrace-13-10)

Integrační větev z `test-draft` (v12.10.2, d562da1), merge commity (bez
rebase) v pořadí: `claude/koncova-cena-398` (N1, #398 — B133–B137, B145,
B150a), `claude/sablony-399` (N2, #399 + část #400), `claude/slovnik-hromadne`
(N3, #401 slovník na serveru), `claude/kolo22-v12.10.2` (roadmapa #398–#400,
PREDAVKA 22. kola). Každá větev nesla v12.10.3 → integrace v12.10.4.

Konflikty a jak se vyřešily:
- `src/uloziste.js` (N1 × N2, `uloZaporneVZadani`, položky PROJ): N1 hlídá
  pole přes `hlidej` (typ, zápor, tvar čísla podle jádra — B135/B145), N2
  přidala strop B144 — ponecháno obojí (`hlidej` + `strop`).
- `netlify/mutace.mjs` (seznam sad serverových mutací): sjednoceno
  `test_koncova_cena.mjs` (N1) + `test_profil.mjs` (N2) + `../src/test_slovnik.js` (N3).
- `netlify/functions/obnova.mjs` (N2 × N3): větve obnovy `firma`
  a `zobrazeni` s očistou (B100-zbytek) i `slovnik` s kontrolou #401 —
  ponechány všechny tři.
- `roadmapa/roadmap.json`: #398–#400 z 22. kola + #401 z N3; #398 a #399
  hotovo (v12.10.4), #400 čeká na zbytek (B138, B77-zbytek, B107, B129, B130).
- `CHANGELOG.md`, `PREDAVKA.md`: zachovány záznamy všech větví.

Kontrola po sloučení: všechny `src/test_*.js` a `netlify/test_*.mjs`
prošly; `mutace.mjs --kontrola` 333 úseků, `mutace_jadro.mjs --kontrola`
189 úseků.

**Celé kolo nad 85374e3 VŠE ZELENÉ (105 min 57 s):** sady 224/0/1
(přeskočen jen `test.js` — shoda s Excelem není v exportu), mutace jádra
189 z 189, mutace serveru 333 z 333, statické kontroly 3 z 3. Podklady:
kopie `/home/user/kng_podklady` s příručkou přejmenovanou na v12.10.4.
Po kole přisloučen jen zápis výsledku kola N1 (4c6a42e, CHANGELOG + PREDAVKA,
bez změny kódu).

## v12.10.3 — #398 „koncová cena 2": B133–B137, B145, B150a (větev claude/koncova-cena-398)

Noční dávka N1 (pokyn J. V. 12. 10. 2026 přes koordinační sezení 22. kola).
Větev z `test-draft` (v12.10.2, d562da1). Roadmapa **#398** (položku přidává
koordinační větev `claude/kolo22-v12.10.2`). Audit 12. 10. 2026 našel pět
vysokých nálezů, ve všech server uložil NOVÝ ZÁMEK odeslané nabídky se
sníženou cenou, bez slevy, s razítkem „shoda" (přepočítal tatáž
zmanipulovaná data). Společný kořen: vstupy jádra, které ovlivňují cenu,
hlídal jen prohlížeč nebo je server četl jinak než jádro.

- **B134 (vysoká) — záporné procentní rezervy.** `rezervaZakladPct = −0,999`
  + zámek = 200 „shoda", −99,9 %; prošlo i v běžném UI. Nově
  `uloZaporneVZadani` hlídá všechna procenta a počty zadání OCK, které jádro
  násobí (`ULO_ZADANI_BEZ_ZAPORU`: rezervy, oplechování ostatní kg/hod,
  engineering, stříšky, atypická zámečnická práce a sazba, světlíky,
  nástupiště, můstky) a výšky pásů opláštění — server (400, nikomu) i zábrana
  `zapornaPolozka`. Úplnost seznamu proti `DEFAULT_ZADANI` drží test. Pole %
  rezerv a oplechování mají `min="0"`.
- **B133 (vysoká) — dvoukrok přes ceník sestavení.** Varianta, jejíž část je
  celý ceník sestavení (uložená verze i jiná varianta), už nevstupuje do
  skupin B128 po položkách — smí zůstat celá sestavením, nebo přejít na celou
  zveřejněnou verzi. Klon varianty s celým ceníkem sestavení projde.
  Výjimka B113 pro novou zakázku zůstává (test e4) — otázka v předávce.
- **B135 (vysoká) — číslo v ceníku jako text s čárkou.** Ve vstupech jádra
  (ceník varianty OCK i PROJ, přepisy, vlastní položky, rezervy, hodiny N56,
  % sekce PROJ, doprava) jen číslo, prázdno nebo text s desetinnou tečkou
  (`uloCisloJadro`) — „100,0" je pro `+x` NaN → 0. B112 porovnává sémantikou
  jádra. **B145** (nízká): přepis „12,5" stejným pravidlem; test B127, který
  ho výslovně pouštěl, opraven.
- **B136 (vysoká) — volný klíč ceníku obešel #395 V3.** `ukazkoveMaCisla`
  počítá cenu jen v klíčích vzoru (`DEFAULT_CENIK` / `DEFAULT_CENIK_PROJ`),
  pojistka nového zámku po částech se vzorem dané části.
- **B137 (vysoká) — rozměry šachty ≤ 0.** Pravidla z klientské zábrany
  „rozmery" přesunuta do `kontrolyRozmery` (kontroly.js) a čte je i server:
  záporné / nečitelné číslo a zdvih nad 99 m → 400 vždy, nikomu; nula
  a prázdno (rozpracovaná zakázka, `ZADANI_NOVA`) se uloží, nový zámek strany
  OCK z nich nevznikne (ani administrátorovi; zakázka jen projekce a dokumenty
  PROJ výjimkou). Detekční skript hlásí B137 a B134.
- **B150a — mutace B128** nahrazovala kód neexistující proměnnou `kand`
  (zabila se ReferenceError). Nově významová: jedna skupina ze všech
  kandidátů. Dalších 20 významových mutací pro #398, opraveno 5 mutací,
  jejichž hledaný úsek se změnil.
- **Nezávislá revize (dva čtecí subagenti, každý jinou čočkou)** našla další
  cesty téže třídy; každý vysoký nález potvrzen druhým pokusem a opraven:
  - **N1 (vysoká)** `cenik.jenZahr` — značka „jen zahraniční řada" skryje
    tuzemské řádky (jádro `jenTetoRady`), B112 ji přeskakoval: OCK −26 až
    −88 %, zámek „shoda". Nově smí ceník varianty nést jen značky, které má
    některý kandidát (uložená verze, jiná varianta, zveřejněná verze a její
    zahraniční odchylky, `CENIK_JEN_ZAHR`) — `uloJenZahrNavic`; tvar
    `{ cesta: true }` hlídá typová kontrola.
  - **N2 (vysoká)** `ock.zadani.nepocitat` — vyřazené řádky OCK (plní je jen
    matice Výchozí správce) server nehlídal: −5 až −19 %. Nově
    `uloModelProblemy`: role mimo administrátora jen podmnožinu seznamu
    z uložené verze, jiné varianty nebo z matice `vychozi`.
  - **N3 (vysoká)** ruční sazba pásu opláštění „jiné" (`pasy[].naklad`)
    záporná: −43 %. Nově v `uloZaporneVZadani` (nikomu); pole má `min="0"`.
  - **Model 1** (`ock.fixes` nepravda, zmrazený #332 jen v UI) — server ho
    roli mimo administrátora pustí jen tam, kde ho nese uložená verze (klon:
    jiná uložená varianta); převod na Model 2 smí každý; typ pravda/nepravda.
  - **N4 (střední)** dotisk nabídky OCK k zámku PROJ z nulové šachty obešel
    zrcadla V3 a B137 — nová strana z dotisku se posoudí jako nový zámek.
  - Mutace: 10 nových, `#395: zábrana posuzuje i uložený zámek` přesměrována,
    „revize N1 (6. 10.): podpis položky čte text s čárkou" vyřazena —
    od B135 ekvivalentní. Test `test_ukazkove_znacky.js` dostal skutečný
    klíč vzoru PROJ místo smyšleného `projHodKc`.
- Testy: nová sada `netlify/test_koncova_cena.mjs` (55: před opravou 13 OK /
  42 FAIL — všechny útoky 200, po opravě 55/0; revizní část 18 testů: před
  revizní opravou 7 OK / 11 FAIL, po ní celá sada 73/0); jednotkové v
  `test_uloziste.js` a `test_kontroly.js`. Fixtury zámků v `test_prava`,
  `test_obnova` a `test_stary_tvar` dostaly vyplněné rozměry šachty
  (zamykaly z nulových — zábrana by je v prohlížeči nepustila).
  `BEZPECNOST_MEZE.md` doplněna (výjimky administrátora).
- **Celé kolo nad 7291879 VŠE ZELENÉ (102 min 44 s):** sady 223/0/1,
  mutace jádra 169/169, serveru 278/278, statické 3/3. (Kolo nad 359b282
  mělo 277/278 — mutace #340 se chytala přes ceník, který od B135 hlídá
  přísnější kontrola; doplněn test, 7291879.) Fixtura `overit_online.mjs`
  (B59) dostala rozměry šachty — zamykala z nulových.

## v12.10.3 — #399 + část #400: šablony, obnova, integrita (audit 12. 10. 2026; větev claude/sablony-399)

Noční dávka N2 (pokyn J. V. 12. 10. 2026 přes koordinační sezení 22. kola).
Větev z `test-draft` (v12.10.2).

- **B139 (střední) — prefix s ne-ASCII písmenem.** Kontrola obsahu šablony
  znala jen prefix `[\w.-]+:`; `<é:instrText> INCLUDETEXT`, `<é:fldSimple>`,
  `<é:Relationship … attachedTemplate>`, `<é:altChunk>` prošly a generátor
  pole přenesl do nabídky. Prefix je teď cokoli až po dvojtečku (prvky
  i atributy).
- **B140 (střední) — návnada atributu.** `q:instr=" PAGE "` před
  `w:instr=" INCLUDETEXT …"` (q přes mc:Ignorable) ukázal kontrole PAGE. Platí
  jen atribut s prefixem prvku; jiný se stejným místním jménem je vada.
- **B141 (střední)** — zakázaná pole DATABASE a RD; hromadná korespondence
  s `connectString`/`query`/`udl` a vztahy `mailMergeSource` se odmítnou.
- **B142 (nízká) — rozdílné čtení konce ZIPu.** Čistý archiv + škodlivý za
  ním (komentář EOCD o 1 B delší než zbytek): kontrola četla čistý, Python
  `zipfile` i `unzip` škodlivý. Nevěrohodný podpis konce za věrohodným
  koncem archiv odmítne. Revize (R1): podpis náhodou uvnitř dat položky
  (obrázek) čistou šablonu neodmítne. Mutace na věrohodnost EOCD a souhrnný
  strop rozbalení včetně STORE.
- **B143 (nízká, DoS)** — neuzavřený `<w:instrText>`, `<Relationship` bez
  `>`, komentář, CDATA, instrukce i dlouhé jméno atributu: kvadratický čas
  (1 MB → 149 s). Rozbor jde jedním průchodem, neuzavřené je vada (1 MB pod 3 s).
- **B100-zbytek (nízká)** — obnova zapisuje firmu přes `firmaLzeZverejnit`
  a `firmaKZverejneni`, zákazníky přes `zakaznikOciste` (klíč `z/<klíč>`)
  a matici zobrazení přes `zobrazeniOciste` — stejně jako běžné cesty.
- **B144 (nízká)** — vlastní položky OCK a PROJ se stropem 1e9 jako přepisy
  (1e300 × 1e300 → Infinity/NaN).
- **B146 (nízká)** — přísné porovnání nového zámku počítá pole řádků mimo
  jádro nahrazené objektem, `null`, vynechané nebo navíc jako rozdíl.
- **B147 (info)** — náhled obnovy upozorní na platnou šablonu, která po
  obnově nebude použitelná; v úložišti šablon se obnoví jen `rejstrik`
  v očekávaném tvaru a `data/<typ>/<verze>`.
- **B148 (info)** — úprava kontaktu (i cizího) zapíše `zmenil` {kdo z relace, kdy}.
- **B149 (info)** — obnova ověřuje zámek volně: vědomá mez v `BEZPECNOST_MEZE.md`.
- **B150** — mutace B131 pro všech 10 funkcí (test i s tělem `[]` a číslem);
  `overit_xss.mjs` vykreslí dialog Kontakt… a otráví usazení OCK; smazán
  mrtvý řádek v `obnova.mjs`; `test_profil.mjs` v sadách serverových mutací.

Celé kolo nad 5680476 (96 min): mutace jádra 188 z 188, serveru 275 z 275,
statické 3 z 3; sady 221/1/1 — jediné selhání `overit_manual` (kopie příručky
v podkladech nesla v12.10.2). Po přejmenování kopie sady + statické znovu:
**222/0/1, VŠE ZELENÉ**.

## v12.10.3 — slovník se ukládá na server jako ceník; hromadné převzetí; tabulka Vocabulary J. V. (větev claude/slovnik-hromadne)

Zadání J. V. 12. 10. 2026: v Nastavení → Slovník musel u „Odlišné znění (44)"
přebírat řádek po řádku a po novém nahrání chtěla aplikace totéž znovu —
převzetí žilo jen v paměti relace. „Potřebuji, aby se slovník ukládal
stejným způsobem jako ceník." Větev z `test-draft` (v12.10.2). Roadmapa #401.

- **Tabulka J. V. v zabudovaném slovníku.** `SLOVNIK_ENG_2026-10-12.xlsx`
  (mimo repozitář) porovnána s `PREKLAD`: rozdílných 44 (23 hesel), doplnit 0,
  nových 0 — vše převzato přímo do `src/preklad.js`. Po změně 0 / 0 / 0,
  shodných 2715. Např. „POVRCHOVÁ ÚPRAVA KONSTRUKCE" EN → STEEL STRUCTURE
  FINISHING, „není součástí nabídky" EN → Out of scope.
- **Hromadné „Převzít všech N z tabulky"** v bloku Odlišné znění (jen
  administrátor, jedno potvrzení s počtem).
- **Zveřejněný slovník (`/api/slovnik`).** GET každý přihlášený, POST
  zveřejnit jen Administrátor (role z relace). Zveřejňují se odchylky od
  slovníku zabudovaného v sestavení — verze, kdy, kdo, poznámka, historie
  20 verzí. Server kontroluje tvar: objekt, klíč neprázdný ≤ 1000 znaků
  (zabudovaná hesla mají až 419 — zadání říkalo „např. 300"), žádné
  `__proto__` / `constructor` / `prototype`, trojice textů ≤ 2000 bez
  řídicích znaků, nejvýš 5000 hesel, tělo ≤ 1 MB (413), tělo `null` 400.
  Klient po přihlášení položí platný slovník přes zabudovaný, po odhlášení
  vrátí zabudované znění. Nastavení → Slovník ukazuje platnou verzi,
  nezveřejněné změny a tlačítko **Zveřejnit slovník** (s poznámkou).
  Režim bez online (složka, konfigurace) beze změny.
- **Záloha a obnova.** Slovník je v ruční záloze i nočním otisku; obnova má
  část „Slovník překladů" s touž kontrolou (vadná platná verze se přeskočí,
  vadné starší vypadnou).

Testy (před → po): `netlify/test_prava.mjs` 721 → 763 / 0; `netlify/test_obnova.mjs`
192 → 202 / 0; `src/test_slovnik.js` 41 → 63 / 0; `overit_slovnik.mjs` nový
14 / 0 (před změnou 2 ✕ a pád); `overit_online.mjs` 200 → 213 / 0;
`overit_xss.mjs` 299 → 311 / 0 (otrávený zveřejněný slovník, 9 náhledů EN).
Mutace serveru +18 (ověřeno samostatně 18 / 18 chycených).
**Ověřeno:** celé kolo nad 2baf471 (79 min 50 s) VŠE ZELENÉ: sady 223 prošlo,
0 selhalo, 1 přeskočeno (test.js — není v exportu); mutace jádra 169 z 169,
serveru 267 z 267; statické 3 z 3.

**Nezávislá revize #401 (12. 10. 2026) — opraveno ve stejné větvi:**
N1 (střední) zámek odeslané nabídky nese razítko slovníku { verze, otisk };
dotisk v cizím jazyce po změně slovníku upozorní (znění dnešní, částky
zmrazené), staré zámky bez razítka se neptají, razítko drží server (B62).
N2 klíče `__proto__:` / `__proto__.` (po prekladNorm `__proto__`) se
odmítají, `PREKLAD_IDX` je bez prototypu, prekladNastav/Import zakázané
klíče nepustí. N3 U+FFFE/U+FFFF odmítá slovník a odstraňuje `xmlEsc`.
N4 vymazaný překlad zabudovaného hesla → 400 (i v obnově). N5 strop
záznamu 2 MB v bajtech UTF-8. N6 strop těla v bajtech. N7 verze v obnově
jen celé číslo 1 … 1 000 000. Testy před → po: test_prava 764/11 → 775/0,
test_obnova 203/8 → 211/0, test_slovnik 63 + pád → 83/0,
test_docx_preklad 51/1 → 52/0, overit_slovnik 14 + pád → 21/0. Mutace
serveru +12, jádra +1; mutace syrového `__proto__` vyřazena (ekvivalentní
po N2 — první kolo 278 z 279). **Kolo nad d493a2b (82 min 27 s) VŠE
ZELENÉ:** sady 223 / 0 / 1 přeskočeno, mutace jádra 170 z 170, serveru
278 z 278, statické 3 z 3.

---

## v12.10.2 — B126, B127, B128, B131 z auditu 6. 10. 2026; šablony CN v15 (větev claude/b126-cn-v15)

Pokyn J. V. 12. 10. 2026: „připrav mi šablony v15, souhlasím s ostatními
výchozími návrhy, začni B126". Větev z `test-draft` (v12.10.1). Roadmapa #397.

- **B126 (vysoká) — profil, který není objekt.** `profily.<x> = null`,
  chybějící klíč, text nebo `profily = {}` prošly kontrolou typů i pojistkou
  #372 (filtr bral jen objekty); jádro dosadilo nulovou hmotnost i plochu,
  zábrana „profilNeznamy" mlčela a cena klesla bez schvalování;
  `profily = null` výpočet shodil. Oprava v `profilyNezname` (jádro = zábrana
  v prohlížeči i server #372): povinný profil bez rozměru je neznámý
  („rozměr chybí"), lemování jen u exteriérové šachty; výpočet s `profily`
  bez objektu nepadá. Platná data bajt po bajtu beze změny (otisky).
- **B127 (střední) — typ ručních přepisů.** `mnozstviPrepis` a `cenyPrepis`
  procházejí stejnou kontrolou čísla jako vlastní položky (text s exponentem
  „-1e3", pole, nečíselný text → 400) a strop 1e9 (obří hodnota →
  nekonečno v ceně). Platí pro všechny role.
- **B128 (střední) — ceník varianty jako celek.** Kontrola B112 brala každou
  položku zvlášť z kterékoli zveřejněné verze (chybějící klíč starší verze
  = 0): po zveřejnění hodin statiky opláštění šlo uložit platný ceník
  s nulovými hodinami. Nově musí ceník části sedět s jednou skupinou:
  uložená verze varianty (nebo jiná uložená varianta) po položkách s platným
  ceníkem (přepočet vybraných položek zůstává), anebo kterákoli zveřejněná
  verze celá.
- **B131 (nízká) — tělo JSON `null`.** Deset serverových funkcí (zakázky,
  zákazníci, uživatelé, program, firma, zobrazení, popisy, šablony, obnova,
  analytika) dřív spadlo na výjimku (500), `zobrazeni` a `popisy` vracely 200;
  nově 400 „Vstup musí být objekt JSON".
- **Šablony CN v15 (+EN/DE/FR)** — `node nastroje/vyrob_sablony.js --cn-v15`:
  v14 + řádky „USAZENÍ OCK – LEVÁ / PRAVÁ BOČNÍ STĚNA" (`{{TS_USAZENI_LEVA}}`,
  `{{TS_USAZENI_PRAVA}}`, #396). Kontrola obsahu bez vad. Nahrát až
  s aplikací ≥ v12.10.1 (v30.9.1 symboly nezná).

Testy (před opravou → po opravě): `src/test_profil_neznamy.js` 23/7 → 30/0;
`netlify/test_prava.mjs` 703/4 → 707/0 (B126), 708/9 → 717/0 (B131),
720/1 → 721/0 (B128); `netlify/test_zaporne.mjs` 25/4 → 29/0 (B127);
`src/test_usazeni_nabidka.js` +3 nad CN v15 (s KNG_PODKLADY). Mutace
jádra +2 (B126; kotva #372 převedena), serveru +5 (B127 2, B128 1, B131 2);
mutace B112 „zveřejněný ceník se nebere za kandidáta" převedena na skupiny
B128 a mutace #395 N3 vyřazena — útok, který hlídala, od B128 odmítne už
kontrola ceníku jako celku (N3 zůstává jako druhá vrstva). Kolo nad c19ea55:
sady 222/0/1, mutace jádra 169 z 169, serveru 248 z 250 (právě tyto dvě).
**Ověřeno:** kolo nad 179b00c (sady + mutace serveru; jádro se od c19ea55
nezměnilo) VŠE ZELENÉ: sady 222 prošlo, 0 selhalo, 1 přeskočeno, mutace
serveru 249 z 249, statické 3 z 3; mutace jádra 169 z 169 z kola nad c19ea55.

---

## v12.10.1 — usazení OCK v nabídce podle specifikace, kontakt účtu upraví správce (větev claude/nabidka-usazeni-telefon)

**Ověřeno:** kolo nad ba8fbb1 — sady 221/1 (jen `test_nabidka.js`: čekala 13
řádků základních parametrů, usazení bez volby teď záměrně mizí → 11),
mutace serveru 245 z 245; po úpravě testu kolo nad 3db9bb7 (bez mutací
serveru — server se nezměnil) VŠE ZELENÉ: sady 222 prošlo, 0 selhalo,
1 přeskočeno, mutace jádra 167 z 167, statické 3 z 3. Telefon obchodníka
opravil J. V. v profilu 12. 10. (chyba byla v účtu).

Pokyn J. V. 12. 10. 2026 (mail obchodníka a sken specifikace × nabídky).
Větev z `claude/cenik-395` (v8.10.1). Roadmapa #396.

- **Usazení OCK v nabídce OCK jako v technické specifikaci.** Specifikace má
  vedle „USAZENÍ OCK – BOČNÍ STĚNY" i levou a pravou boční stěnu zvlášť —
  do nabídky (Word i online) se nepropisovaly a řádky bez volby se v online
  nabídce vypisovaly s pomlčkou. Nově: online nabídka má řádky LEVÁ
  a PRAVÁ BOČNÍ STĚNA; řádek usazení bez volby (výchozí „ -") se v nabídce
  nezobrazuje (Word to dělal už dřív pro pomlčku). Word se šablonou bez
  symbolů `{{TS_USAZENI_LEVA}}` / `{{TS_USAZENI_PRAVA}}` (CN v14 a starší,
  i EN/DE/FR) dostane levou a pravou stěnu do řádku „boční stěny" jako
  „levá – …; pravá – …" (EN left/right, DE links/rechts, FR gauche/droite).
  Šablona, která symboly mít bude, je dostane do vlastních řádků.
  Čelní stěna zůstává (předvyplněná věta z kalkulace).
- **Telefon v bloku „Vypracoval".** Bere se z účtu zpracovatele (přihlášený
  uživatel) — v kódu žádné jiné číslo není a server účet čte při každém
  požadavku čerstvě; chybné číslo je tedy uložené v účtu. V tabulce
  Nastavení → Uživatelé byl telefon jen vidět, opravit ho mohl jen sám
  uživatel v Můj profil. Nově u každého účtu tlačítko **Kontakt…** —
  správce opraví titul, funkci a telefon (server to uměl od #145; profil
  hlavního účtu jen on sám, B28).

Testy: `src/test_usazeni_nabidka.js` (nová sada) před opravou 2 prošlo /
12 selhalo, po opravě 14 / 0; `overit_online.mjs` +3 kontroly (před
opravou harness spadne na chybějícím tlačítku), 200 / 0.

---

## v8.10.1 — #395: zbytky nezávislé revize 6. 10. 2026 (větev claude/cenik-395, neuvolněno)

**Ověřeno celým kolem:** nad 518532b VŠE ZELENÉ (84 min 57 s): sady 221
prošlo, 0 selhalo, 1 přeskočeno (test.js), mutace jádra 167 z 167, mutace
serveru 245 z 245, statické 3 z 3; se všemi 15 firemními šablonami.

Větev `claude/cenik-395` z `test-draft` (v6.10.1). Pokyn J. V. 8. 10. 2026
„souhlasím s výchozími návrhy, začni #395". Roadmapa #395 → hotovo.

- **V3 (vysoká) — nový zámek z ceníku bez cen nebo za 0 Kč.** Nová zakázka
  obchodníka smí nést ceník sestavení (samé nuly; zakázka založená před
  načtením ceníku — výjimka B113). Server jí ale značky prázdného ceníku
  strhne a klient je podle obsahu nepřidává, takže po znovuotevření
  zábrana `ukazkovyCenik` mlčela; vlastní položka pak určila cenu celé
  nabídky a tisk ji uzamkl — odeslaná nabídka za libovolnou cenu bez
  schválení. **Oprava (`netlify/lib/zakazka_kontrola.mjs`,
  `zamekNovyCenaProblem`):** server odmítne (403) NOVÝ zámek role bez práva
  obou ceníků, když ceník varianty nemá ceny, nebo když cena nabídky
  (strana dokumentu: OCK / PROJ) vyjde nulová — zrcadlo zábran
  `ukazkovyCenik` a `cenaNula`. Hlídá se jen část, jejíž platný zveřejněný
  ceník ceny má. Administrátor a zámky, které už v uložené verzi jsou, beze
  změny. **Odchylka od výchozího návrhu:** výměnu ceníku sestavení za
  zveřejněný server udělat nemůže — zakázku klientovi po uložení nevrací,
  prohlížeč by dál držel nuly a další uložení by B113 odmítl.
- **N2 — trvalá položka (kid) v každém výskytu.** Kontrola B114 brala jen
  první položku s daným kid; druhá se stejným kid nesla libovolnou cenu.
  Hlídá se i starší pole `ock.zadani.volitelneVlastni` (jádro ho čte, když
  sekce Volitelné vlastní položky nemá).
- **N3 — katalog PROJ z uložených variant.** Za katalog trvalých položek
  PROJ se bral ceník příchozí zakázky; ten B112 hlídá po listech, takže šel
  složit z cen jiné uložené varianty (trvalá položka 20 000 → 100 Kč).
  Příchozí ceník se bere jen u role, která ceník PROJ měnit smí.
- **S2** (vyřazení standardní položky + vlastní položka téhož názvu) zůstává
  vědomou mezí — zapsáno do `BEZPECNOST_MEZE.md`.
- **Kontrola šablon (nízké nálezy revize C):** UTF-16 bez BOM se pozná
  i se mezerou nebo koncem řádku na začátku; část v UTF-32 nebo
  s deklarací jiného kódování než UTF-8/UTF-16 (UTF-7 zapíše „<" jako
  „+ADw-") se odmítne (`src/sablona_obsah.js`). Čtení ZIPu
  (`src/docxgen.js`, `zipPrecti`): strop rozbalení 64 MB (ZIP bomba)
  a konec adresáře (EOCD) musí být jednoznačný — podvržený konec
  v komentáři archivu se odmítne (bajty za koncem archivu dál nevadí). Obnova šablon po zápisu ověří soubory
  platných verzí a správce dostane upozornění, když platná verze nemá
  použitelný soubor (`netlify/functions/obnova.mjs`). Všech 15 firemních
  šablon (CN v14 + EN/DE/FR, CN v11, PROJ v3, PROJ v4 + EN/DE/FR, SoD
  realizace a projekce v1 i v2, plná moc) dál projde.

Testy (každý před opravou selže, po opravě projde):
`netlify/test_prava.mjs` 694 / 4 → 698 / 0 (V3) a 699 / 4 → 703 / 0 (N2, N3);
`netlify/test_obnova.mjs` 191 / 1 → 192 / 0; `src/test_sablona_obsah.js`
62 / 5 → 68 / 0 (+1 kontrola, že bajty za koncem ZIPu nevadí). Fixtury
`test_funkce.mjs`, `test_obnova_nanecisto.mjs` a `overit_online.mjs` (P2)
zamykaly obchodníkem zakázku s ceníkem bez cen (stav, který přihlášený
prohlížeč nevytvoří) — dostaly zveřejněný ceník a rozměry šachty. Nové mutace:
serveru +9 (V3 4, N2/N3 4, obnova 1), jádra +5; dvě mutace B114 převedeny
na nové znění.

---

## v6.10.1 — dávky 6. 10. 2026 (integrační větev claude/davka-6-10, neuvolněno do test-draft)

Sloučeny větve `claude/vsg-skn-prepis-skla` (G, D), `claude/audit-b119-b122` (B),
`claude/koncova-cena-374` (A), `claude/sablony-obsah-b115` (C),
`claude/testy-ci-b124` (E) nad `test-draft` (v2.10.1); konflikty jen
v CHANGELOG a seznamu jader `mutace_jadro.mjs`. K tomu drobnosti obchodníka,
opravy z nezávislé revize a rozbor F. Oddíly níž podle dávek.

**Ověřeno celým kolem:** celé kolo nad b292d32 VŠE ZELENÉ (73 min 13 s):
sady 221 prošlo, 0 selhalo, 1 přeskočeno (test.js — skutečný ceník
v repozitáři není), mutace jádra 162 z 162, mutace serveru 236 z 236,
statické kontroly 3 z 3; s firemními podklady (KNG_PODKLADY: CN v14
+ EN/DE/FR, CN v11, PROJ v3 i v4 + EN/DE/FR, SoD v1 i v2, plná moc,
příručka přejmenovaná na v6.10.1). Předchozí kolo nad 5b3213d (před
opravami z revize) selhalo jen na zadání mutace B59 (úsek změnil B119) —
opraveno. Po kole `git status` čistý, `if (false)` jen v legitimních místech.

## Nezávislá revize oprav A–C (6. 10. 2026) — v integrační větvi claude/davka-6-10

Dva revizoři (jen čtení nad čistou kopií), vysoké nálezy dvakrát nezávisle
přečtené. Opraveno v téže větvi:

- **B119 — vždy přísně.** První verze porovnávala volně, když výsledek
  uváděl jinou verzi aplikace; verzi ale posílá klient → obchvat. Teď nový
  zámek vždy přísně (`src/zamek.js`), viz oddíl dávky B a `BEZPECNOST_MEZE.md`.
- **Kontrola obsahu šablon (B115) — další obchvaty:** CDATA a komentáře
  se před rozborem normalizují (zakázané pole v CDATA, falešný konec pole
  v komentáři), sirotci kódu pole se kontrolují i jednotlivě, atributy
  vztahu `Type`/`Target`/`TargetMode` se čtou přesně a návnadový atribut
  jiné velikosti písmen nebo s prefixem vztah odmítne, pole, jehož typ dodá
  symbol `{{…}}`, se odmítne (`src/sablona_obsah.js`). Test
  `src/test_sablona_obsah.js` 52/6 → 58/0; všech 15 firemních šablon
  (CN v14 + EN/DE/FR, CN v11, PROJ v3, PROJ v4 + EN/DE/FR, SoD realizace
  a projekce v1 i v2, plná moc) projde. Mutace jádra +4.
- **Rejstřík — strop pro všechna textová pole** (N4; dávka B ho dala jen
  adrese): číslo, název akce, objednatel, autor, jméno autora, datum,
  razítko (`src/uloziste.js`). `netlify/test_rejstrik.mjs` 19/2 → 21/0.
- **#374 — doprava sekcí PROJ (V1):** km, ruční příplatek a „mimo Prahu"
  jsou součástí identity B114 (role bez `sloupce.naklad` je proti uložené
  verzi nezmění) a km i příplatek nesmějí být záporné (ani u správce).
- **#374 — záporná `sazbaKc` / `naklad` (V2)** položky PROJ se odmítne
  (vlastní hodinová položka se sazbou mimo ceník snižovala náklad).
- **#374 — duplicitní klíč sekce PROJ (S1)** se odmítne (kontroly viděly
  jen poslední sekci téhož klíče).
- **#374 — čísla v identitě jako v jádře (N1):** „24,0" je pro jádro 0,
  kontrola ho už nebere jako 24.
- Testy `netlify/test_prava.mjs` (blok „Revize 6. 10. 2026"): před opravou
  1 / 6, po opravě 7 / 0; celá sada 691 / 0. Mutace serveru +6, všechny
  chycené.
- **Neopraveno, k rozhodnutí J. V. (roadmapa #395):** V3 — nová zakázka
  s ceníkem sestavení + vlastní položka nastaví cenu libovolně (zákaz
  ceníku sestavení u nové zakázky při zveřejněném ceníku by dnes shodil
  legitimní toky; výchozí návrh: server u nové zakázky obchodníka nahradí
  ceník sestavení zveřejněným, samostatná dávka); S2 — vyřazení položky
  + vlastní položka téhož názvu (vědomá mez); N2/N3 revize A (duplicitní
  kid, `volitelneVlastni`, katalog z příchozího ceníku); nízké nálezy
  revize C (kódování XML bez BOM, strop dekomprese ZIPu, komentář EOCD,
  ověření souborů platných verzí šablon po obnově).

## Drobnosti z mailů obchodníka (2. a 3. 10. 2026) — v integrační větvi claude/davka-6-10

Pokyn J. V. 6. 10. 2026 („přidej do oprav tyto drobnosti"). Roadmapa #394.

- **S1 — poznámka „*) Termíny pro vyjádření dotčených orgánů …" jen
  s inženýrskou činností.** Hvězdičku nesou jen řádky IČ; nabídka PROJ bez IČ
  (např. jen zaměření a studie) poznámku už netiskne (online nabídka
  a náhled, `src/nabidka_proj.js`). Wordová šablona PROJ má poznámku pevně
  v textu — tam zůstává.
- **S2 — „Co není součástí dodávky" v EN/DE/FR začíná velkým písmenem.**
  Hodnoty `TS_NENI_*` v cizím jazyce dostanou velké první písmeno (online
  i Word); česká nabídka beze změny (`src/nabidka.js`).
- **S3 — „Po milnících" anglicky „Follow project milestones"**
  (`src/preklad.js`). Záruka „60 měsíců" se v testu překládá už od
  K18-N93 (v2.10.1) — obchodník zkoušel ostrou v30.9.1.
- **S4 — název souboru v jazyce nabídky:** EN `PRICE_QUOTATION_…`,
  DE `ANGEBOT_…`, FR `DEVIS_…` (OCK i PROJ, přípona jazyka zůstává);
  česky dál `NABÍDKA_…`.
- Test `src/test_sikora_drobnosti.js`: před úpravou 7 prošlo / 13 selhalo,
  po úpravě 20 / 0. `src/test_docx_preklad.js` upraven na velké písmeno
  (51 / 0).

## Dávka E — testy a CI (B124, B125), 6. 10. 2026 — v integrační větvi claude/davka-6-10

- **B125 (informativní) — CI:** `.github/workflows/testy.yml` má
  `permissions: contents: read`, akce připnuté na celý SHA commitu (značka
  v komentáři: checkout v5.1.0, setup-node v5.0.0, setup-python v6.3.0,
  upload-artifact v5.0.0) a Playwright pevně 1.56.1. Hlídá
  `src/test_build_info.js`: před úpravou 42 / 3, po ní 45 / 0.
- **B124 (informativní) — `overit_xss.mjs` otravuje data období:** plán
  plateb v zakázce (vlastní milník = volné znění splátky), firemní plán
  plateb (katalog milníků), číselník dodatkových textů i s jazykovými
  variantami (klíč i texty), materiál „jiné" v opláštění po stěnách a nově
  i **tiskové náhledy** (nabídka OCK a PROJ, krycí listy OCK a PROJ ve dvou
  verzích, detail výpočtu, porovnání variant — do rámu v téže stránce,
  dialogy se odpovídají samy, strop 4 s na náhled, zábrany dokumentů se pro
  účel testu vypínají). Vada v kódu nenalezena; sada 215 → 299 kontrol,
  0 selhalo. Pojistka proti prázdnému testu: u každé oblasti se ověřuje, že
  se payload do stránky (i do náhledů) opravdu dostal, a že se otevřelo
  všech 9 náhledů — první běh bez cen PROJ a bez parametru verze krycího
  listu tyto kontroly shodil (47 selhání), než se přípravná data opravila.

## větev claude/vsg-skn-prepis-skla (neuvolněno)

Dávka D (6. 10. 2026) z `test-draft` (v2.10.1). Rozhodovací list otevřených
otázek s výchozími odpověďmi: `podklady/ROZHODNUTI_2026-10-06.md`.

### #392 — příplatky VSG a SKN z ručně přepsané plochy skla

- Navazuje na P3 (K19-N105): ve standardním režimu se příplatek **Sklo VSG
  s mléčnou fólií** počítá z efektivního skla celkem (přepis řádku skla
  boků/zad a čelního skla, jinak vypočtená plocha) a **Sklo SKN 176 (EXT)**
  z efektivního skla boků a zad. Bez přepisu beze změny (Model 1 1:1,
  `nastroje/porovnani_modelu.js` před i po shodný), režim po stěnách beze
  změny, ruční přepis množství příplatku má dál přednost.
- Detail výpočtu, krok 8 Zasklení: při přepisu skla řádek „Příplatek … —
  z ručně přepsané plochy skla"; příplatky nesou značku `zPrepisuSkla`
  (SKN jen při přepisu skla boků).
- Testy: nová sada `src/test_vsg_skn_prepis.js` — před opravou 32 OK /
  24 FAIL, po opravě 56 OK / 0 FAIL; `src/test_prepis_skla_prace.js`
  53/0 (kontrola „VSG beze změny" obrácena na „VSG z přepsané plochy").
  Mutace jádra +5 (#392), dvě mutace N50 přizpůsobené novému tvaru kódu.

### K20-N1 — dodatek k #383 (vědomé chování)

- Rozpracovaná varianta PROJ s uloženou předvolbou „Záloha" **bez
  uloženého procenta** se řídí aktuálním firemním procentem — po #383 tedy
  70/30 místo dřívějších 50/50, včetně dopočtu plateb SoD PROJ. Platí
  rozhodnutí J. V. k #383 („výchozí plán platí i pro rozpracované
  zakázky … jako každá změna firemního plánu"). Ručně zvolené procento
  (i 50 %) platí dál, zamčené varianty nesou snímek plánu a nemění se,
  vlastní plán firmy (Nastavení → Firma) má přednost. Kód beze změny;
  zachovat 50 % by šlo jen na výslovný pokyn J. V.
- Test `src/test_plan_plateb_k20n1.js` 15/0; s novou mutací jádra
  „K20-N1: záloha bez procenta zůstane na 50 %" 11/4.
## větev claude/audit-b119-b122 (neuvolněno)

Dávka B (6. 10. 2026) z `test-draft` (v2.10.1): nálezy bezpečnostního auditu
20. kola (2. 10. 2026), výchozí ANO z rozhodovacího listu. Roadmapa #393.

- **B119 (střední) — přísné ověření nového zámku.** Uvolnění P6 přeskakovalo
  řádek zmrazeného výsledku bez protějšku: příplatek s vymyšleným
  `origNazev` a jinou cenou dostal razítko „shoda" a dotisk odeslané nabídky
  bral podvrženou cenu. Nový zámek při uložení se teď porovnává přísně,
  pokud výsledek spočítala tatáž verze jako server: nespárovaný řádek je
  rozdíl (i řádek, který chybí), pole po pořadí s jinou délkou je rozdíl
  a k jádru přibyly `ock.souhrn.priplatkyCena` a
  `ock.souctySekci.volitelne.sMarzi`. Porovnává se přísně **vždy** —
  nezávislá revize 6. 10. ukázala, že první verze opravy (volně, když
  výsledek uvádí jinou verzi aplikace) šla obejít, protože verzi posílá
  klient. Stránka načtená před nasazením verze, která mění tvar výsledku,
  může dostat „nesouhlasí" (mez v `BEZPECNOST_MEZE.md`). Starší zámky
  a obnova beze změny (`src/zamek.js`, `netlify/lib/zakazka_kontrola.mjs`).
  Test `netlify/test_prava.mjs` (blok B119) před opravou 3 OK / 5 FAIL, po
  opravě 8 / 0; celá sada 684 / 0. Mutace serveru 4 (všechny chycené).
- **B120 (střední) — obnova přenese jazykové varianty dodatků.** Obnova
  části „popisy" skládala záznam jen z `texty`, `kdo`, `kdy`; `jazyky`
  (EN/DE/FR, #379) se ztratily. Teď projdou `popisyJazykyOciste` a drží se
  jen u položek s českým textem (`netlify/functions/obnova.mjs`). Test
  cyklu záloha → obnova → shoda v `netlify/test_obnova.mjs`: před opravou
  2 OK / 3 FAIL, po opravě 5 / 0 (sada 185 / 0). Mutace serveru +2.
- **B121 (nízká) — adresa v rejstříku se stropem a kontrolou typu.**
  `uloRejstrikAdresa` (strop 300 znaků, jiný typ než text nebo číslo dá
  prázdnou adresu) v záznamu, normalizaci i dávkovém doplnění starších
  záznamů (`src/uloziste.js`, `netlify/functions/zakazky.mjs`). Test
  `netlify/test_rejstrik.mjs`: před opravou 15 / 3, po opravě 18 / 0.
  Mutace serveru +2.
- **B122 (nízká) — symbol v uživatelském textu plateb se nerozvine.**
  Řádky seznamu plateb (vlastní milník, katalog milníků, volné znění
  splátky) se vkládají před hlavním průchodem náhrady; `nahradPlaceholdery`
  teď zapisuje složenou závorku z hodnoty jako znakovou entitu `&#123;`
  (Word ji vykreslí doslova, další průchod ji za symbol nepovažuje).
  Test v `src/test_plan_plateb_sod.js`: před opravou 3 / 2, po opravě 5 / 0.
  `docxgen.js` patří od teď k jádru mutací (`mutace_jadro.mjs`), mutace +1.
## větev claude/koncova-cena-374 (neuvolněno) — dávka A: #374 „koncová cena bez schválení" (B113, B114), 6. 10. 2026

Dávka A koordinačního sezení 6. 10. 2026 (výchozí odpovědi schválené
konvencí; doporučení auditů 30. 9. a 2. 10. 2026). Větev z `test-draft`
(v2.10.1 + PREDAVKA); o sloučení do `claude/davka-6-10` rozhoduje
koordinační sezení. Roadmapa #374 → priorita vysoká, stav hotovo.

### B114 — identita položek PROJ a cena trvalých položek hlídá server

- **Příčina:** B112 hlídal jen přepisová pole. Jádro PROJ bere hodnotu
  z dat zakázky, když ceník klíč nemá (`sazba` → `sazbaKc`, `fixKey` →
  `cena`), takže obchodník ručním požadavkem přepsal klíč sazby na
  neexistující + `sazbaKc=1`, odebral `fixKey` + `cena=1` nebo vynuloval
  hodiny a rezervu — projekce −35 až −65 %, vše 200. Totéž cena trvalé
  položky s `kid` (OCK i PROJ).
- **Oprava (`src/uloziste.js`, `uloCenikProblemy`):** role bez práva
  `sloupce.naklad` nezmění proti uložené verzi (nová varianta: výchozí
  zadání, jiná uložená varianta) u standardní položky PROJ `typ`, `sazba`,
  `sazbaKc`, `fixKey`, `cena`, `hodiny`, `rezerva`; standardní položku
  nesmaže ani nepřeznačí na vlastní. Trvalá položka s `kid`: přítomná musí
  nést hodnoty z uložené verze, jiné varianty nebo katalogu (PROJ: ceník
  varianty a zveřejněné ceníky; OCK: zveřejněný katalog a katalog
  sestavení — u OCK jen jednotková cena), smazat ji smí. Vlastní položka
  (`vlastni:true` bez `kid`) dál smí vše. Administrátor smí vždy.
  Vyřazení položky (rozsah, ne cena) se nehlídá — `BEZPECNOST_MEZE.md`.
- **UI (`src/ui/kalk_ock.js`, `radekKalk`):** cenu trvalé položky OCK
  v hlavních sekcích mohl obchodník přepsat (u volitelných a v PROJ ne) —
  sjednoceno: cena jen administrátor, obchodník množství a smazání jen
  v této zakázce.

### B113 — celý ceník sestavení a projekce za 0 Kč

- **Příčina:** výjimka „celý ceník sestavení" (`uloCenikProblemy`) platila
  pro každou zakázku; server značky ukázkového ceníku před uložením strhne,
  takže obchodník nahradil ceník uložené varianty nulami (200) a protože
  PROJ = 0 Kč v kombinované nabídce zábranu `cenaNula` nespustilo, dokument
  PROJ vznikl.
- **Oprava:** výjimka jen pro novou zakázku a pro variantu, jejíž uložená
  verze ceník sestavení sama nese; jinak 403. Zábrana `cenaNula`
  (`src/kontroly.js`) zastaví dokumenty PROJ (nabídka, náhled, SoD, krycí
  list PROJ) i v kombinované nabídce, když projekce má co prodávat
  (položka ani vyřazená, ani vypnutá nulou) a vyjde 0 Kč. Dokumenty OCK
  nezastaví. **Počet pravidel kontroly beze změny: 32.**

### B117 a bod 4 B96

- B117 (zaokrouhlení z výčtu dolů podteče minimální marži nejvýš o krok − 1)
  zapsáno jako vědomá mez do `BEZPECNOST_MEZE.md`.
- Bod 4 B96 (marže z koncové ceny i bez slevy) — jen návrh
  `podklady/NAVRH_B96_MARZE_2026-10-06.md`, kód beze změny.

### Testy

- `netlify/test_prava.mjs`, oddíl „#374 (B113, B114)": 31 nových testů —
  před opravou 660 prošlo / 16 selhalo (všech 16 útoků 200), po opravě
  676 / 0. Dvě starší fixtury obchodníka (B45 název sekce, B51 tvar kid
  příplatku) narážely na nové pravidlo (zadání bez standardních položek,
  příplatek mimo katalog) — převedeny pod správce, ověřují tvar, ne práva.
- `src/test_kontroly.js`: 5 nových testů zábrany PROJ za 0 Kč — před
  opravou 134 / 1, po opravě 135 / 0.
- Mutace serveru +8 (B113, B114), mutace jádra +2 (B113 v `kontroly.js`).
## větev claude/sablony-obsah-b115 (neuvolněno) — B115, B116, B100 kontrola obsahu šablon, 6. 10. 2026

Dávka C koordinačního sezení 6. 10. 2026 (doporučení auditu 30. 9. 2026, výchozí ANO). Větev z `test-draft` (v2.10.1); o sloučení do `claude/davka-6-10` rozhoduje koordinační sezení.

### B115 (střední) — kontrola obsahu šablony (B99) byla obejitelná

- **Příčina:** `src/sablona_obsah.js` dekódoval jen pět pojmenovaných entit (ne `&#NN;` / `&#xNN;`), `TargetMode` porovnával syrově, pole hledal jen s prefixem `w:` a jen ve `word/<jeden segment>.xml`, vložené objekty jen ve `word/embeddings/` a pole `LINK` neznal. Audit 30. 9. doložil pět obchvatů, kterými se útok B99 (vzdálená šablona s makry, únik otisku hesla NTLM) plně obnoví.
- **Oprava:** entity jako v XML (pojmenované i číselné, jedním průchodem); atributy i s „>" v uvozovkách; prvky a atributy bez ohledu na prefix; prochází se každá část ZIPu, která je XML podle obsahu (i mimo `word/`, i pod jiným názvem, i v UTF-16); vztah je vnější i bez `TargetMode`, když cíl nese schéma nebo síťovou cestu; zakázané typy vztahů rozšířené o ActiveX/VBA data; `embeddings/`, `oleObject*`, `vbaProject*`, `activeX` v kterékoli složce; typ obsahu oleObject/activeX; prvky OLEObject, altChunk, subDoc; pole se skládají po celých kódech (fldChar begin/separate/end, vnořená pole) — zakázané INCLUDETEXT, INCLUDEPICTURE, INCLUDE, IMPORT, LINK, DDE, DDEAUTO a pole, jehož typ dodá vnořené pole; DOCTYPE/ENTITY se odmítá.
- **Testy:** `src/test_sablona_obsah.js` 33/19 → 52/0 (20 obchvatů včetně pěti z auditu, 4 legitimní tvary, které projít musí); s `KNG_PODKLADY` navíc 13 firemních šablon (CN v14 + EN/DE/FR, CN v11, PROJ v3, PROJ v4 + EN/DE/FR, SoD realizace, SoD projekce, plná moc) — všechny projdou (s podklady 46/19 → 65/0). Bez podkladů se část přeskočí. `netlify/test_sablony.mjs`: obchvat s číselnými entitami → 400.
- **Mutace jádra:** `sablona_obsah.js` přidán mezi jádra `mutace_jadro.mjs`, +11 mutací (entity, prefix, rozsah částí, embeddings, LINK, „>" v atributu, vnořené pole, cíl bez TargetMode, UTF-16, DOCTYPE, rozdělený kód pole).

### B116 (nízká) — vrácení starší verze šablony bez kontroly obsahu

- **Oprava:** `netlify/functions/sablony.mjs`, akce `vratit` — soubor vracené verze projde touž kontrolou jako nové zveřejnění; vadná verze → 400, nová verze nevznikne.
- **Testy:** `netlify/test_sablony.mjs` 26/2 → 28/0 (vadná v1 podstrčená do úložiště jako po zveřejnění před B99). Mutace serveru +1.

### B100 (střední) — obnova šablon ze zálohy bez kontroly obsahu

- **Oprava:** `netlify/functions/obnova.mjs` — soubory šablon (`data/…`) ze souboru i z otisku projdou kontrolou obsahu; vadný nebo ne-.docx se přeskočí s důvodem v bilanci. Ověření v `obnovMapu` se nově čeká (`await`).
- **Testy:** `netlify/test_obnova.mjs` 181/4 → 185/0. Mutace serveru +2.

---

## v2.10.1 — nálezy 19. kola P1–P6 (větev claude/k19-nalezy), 2. 10. 2026

Sloučeno do `test-draft` nad v1.10.2 a převedeno do `test` na pokyn J. V. 2. 10. 2026 („souhlasím s výchozími návrhy, zapracuj P2, P4, P6; P5 — statiku udělej tak, jak jsem navrhoval, ve dvou řádcích … P3 ok; P1 OK. připrav, otestuj a pošli do testu"). Integrační větev `claude/davka-2-10`, konflikty jen v CHANGELOG a PREDAVKA.

**Ověřeno celým kolem:** celé kolo nad ca02d5f (kód = bd43ad5, další commity jen dokumentace) VŠE ZELENÉ (77 min 32 s): sady 218 prošlo, 0 selhalo, 1 přeskočeno (test.js — skutečný ceník v repozitáři není), mutace jádra 138 z 138, mutace serveru 211 z 211, statické kontroly 3 z 3; s firemními podklady (KNG_PODKLADY: šablony CN v14, CN v11, PROJ v3, SoD, plná moc, příručka přejmenovaná na v2.10.1). Předchozí dva běhy: první visel na overit_dialogy.mjs (harness neobsloužil nový dotaz P6, přerušeno před mutacemi), druhý selhal jen v overit_lista.mjs (32 pravidel; zakázané zaškrtávátko P2) — obojí opraveno.

Nálezy 19. kola (1. 10. 2026, ostrá v30.9.1 + test v1.10.1) podle promptu
J. V. Větev z `b5253c9` (v1.10.1); o sloučení rozhoduje J. V. Označení
P1–P6 z promptu, v závorce číslo nálezu kola.

**Ověřeno celým kolem:** celé kolo nad b2b901b (kód P1 + P3; další commity jen dokumentace) VŠE ZELENÉ (64 min 16 s): sady 215 prošlo, 0 selhalo, 1 přeskočeno (test.js — skutečný ceník v repozitáři není), mutace jádra 130 z 130, mutace serveru 211 z 211, statické kontroly 3 z 3; s firemními podklady (KNG_PODKLADY: šablony CN v14, CN v11, PROJ v3, SoD, plná moc, příručka přejmenovaná na v1.10.1). Po kole `git status` čistý, `grep "if (false)"` jen komentář v test_prava.mjs.

### P1 (K19-N102) — pojistka #372 a nově zamčená varianta

- **Příčina:** `netlify/lib/zakazka_kontrola.mjs` přeskakoval v kontrole
  neznámého rozměru profilu (#372) každou variantu, která do serveru PŘIŠLA
  zamčená. Porovnání zamčených variant s uloženou verzí bere jen varianty
  zamčené v uložené verzi, takže zámek, který server ještě neviděl, prošel
  oběma kontrolami. V ostré v30.9.1 tak tisk se zámkem uložil 10 zakázek
  s profilem mimo katalog jeklů, v testu v1.10.1 záměrná zkouška K19T-C070
  (zámek bez dokumentu + uložení).
- **Oprava:** při uložení se přeskakuje jen varianta zamčená UŽ V ULOŽENÉ
  VERZI (stejné `id`, `variantaUzamcena`); nově zamčená se kontroluje jako
  nezamčená. Obnova ze zálohy beze změny — zámek ze zálohy je doklad (stejně
  jako u ostatních pojistek v režimu obnovy).
- **Testy** (`netlify/test_obnova.mjs`): (a) nová zakázka se zámkem jen
  v příchozích datech a spojkou 70x40 / 3 mm → 400 a v databázi nic;
  (a2) uložená zakázka, zámek přidaný až v požadavku → 400, uložená verze
  beze změny; (b) varianta zamčená už v uložené verzi s profilem, který
  katalog (po změně) nemá → uloží se; (c) nezamčená → 400 jako dřív. Před
  opravou 176 OK / 4 FAIL (a, a2), po opravě 180 OK / 0 FAIL. Nová mutace
  serveru „K19-N102 (P1)" chycena (4 selhání), kotva mutace „#372 kontroluje
  profily i v odeslané variantě" posunuta na `zamcenaDriv` (chycena testem b).
- **Prověřeno, zda další kontroly téhož souboru nepřeskakují varianty
  zamčené jen v příchozích datech:** ne. Typy polí (`uloTypyProblemy`),
  záporné hodnoty (B111), zaokrouhlení (B96), ceník a přepisy podle role
  (B112, přes `uloProVarianty`), minimální marže (`schvalovaniServerMarze`),
  shoda dat zamčené varianty (N43) i razítka zámku (B59, B61) se řídí
  zámkem v ULOŽENÉ verzi; nový zámek navíc projde ověřením čísla z papíru
  a výsledku. **Návrh (neměněno):** obnova ze SOUBORU (B98 — soubor jde
  upravit) bere zámek ze zálohy jako doklad i pro #372; kdo by v editoru
  připsal zámek k variantě s profilem mimo katalog, obnovou ji do databáze
  dostane (obnovu smí jen administrátor). Výchozí návrh: ponechat; přísnější
  varianta = u `zeSouboru` kontrolovat jen zámek, který leží v databázi.

### P3 (K19-N105) — ruční přepis plochy skla posune PRÁCI OPLÁŠTĚNÍ a TMELENÍ

- **Příčina:** v Excelu je PRÁCE OPLÁŠTĚNÍ součtem ploch skel a TMELENÍ
  navazuje na sklo, takže ruční úprava plochy skla posune i práci.
  V aplikaci platil ruční přepis množství (`mnozstviPrepis[název]`) jen na
  řádku skla; `oplPlochaCelkem` se ve standardním režimu brala z geometrie
  (K19T-C071: sklo boků přepsáno na 93,2 m², práce 213,8 m², Excel
  120,6 m²; K19T-C088 +11,5 % proti Excelu). Ruční přepis skla nese 13
  převedených zakázek.
- **Oprava (`src/engine.js`):** ve standardním režimu se pro PRÁCI
  a TMELENÍ berou efektivní plochy skel — přepis řádku skla boků/zad
  a čelního skla (týž klíč a táž sémantika „prázdno není nula" jako
  u řádku), jinak vypočtená hodnota. Ruční přepis přímo na řádku PRÁCE
  OPLÁŠTĚNÍ / TMELENÍ má dál přednost. Režim po stěnách beze změny.
  V Detailu výpočtu (krok 11, sekce OPLÁŠTĚNÍ) nese řádek PRÁCE / TMELENÍ
  poznámku „(z ručně přepsané plochy skla)"; značku `zPrepisuSkla` dostane
  jen řádek, kde přepis skla platí, takže výstup bez přepisu se nemění.
- **Dopad na uložené zakázky:** bez ručního přepisu skla žádný (Model 1
  zůstává 1:1 — `nastroje/porovnani_modelu.js` před i po opravě shodný
  výstup, předlohy v sadách beze změny). Odeslané (zamčené) nabídky drží
  zmrazený výsledek. **Rozpracovaná (nezamčená) zakázka s ručním přepisem
  skla se po otevření přepočítá** — PRÁCE a TMELENÍ se srovnají s přepsaným
  sklem (to je smysl opravy; ověření J. V.: K19T-C088 v klonu varianty).
- **Testy:** nová sada `src/test_prepis_skla_prace.js` (exteriér
  i interiér × Model 1 i 2: bez přepisu beze změny; přepis skla boků →
  PRÁCE i TMELENÍ = přepsané sklo boků + čelní sklo; přepis čelního skla;
  přepis přímo na PRÁCI vyhrává; interiér bez tmelení jen PRÁCE; prázdný
  přepis nic nemění; po stěnách beze změny). Před opravou 31 OK / 22 FAIL,
  po opravě 53 OK / 0 FAIL.
- **Doporučení k příplatkům VSG a SKN (neměněno):** `vsgFolieM2`
  (standardně celé sklo) a `sknM2` (sklo boků a zad) se ve standardním
  režimu dál berou z geometrie. Fólie VSG i SKN jsou úpravou TÉHOŽ skla,
  takže by logicky měly sledovat efektivní plochu stejně jako PRÁCE
  (VSG = přepsané sklo boků + čelní, SKN = přepsané sklo boků). Výchozí
  návrh: sjednotit v další dávce; příplatky mají vlastní ruční přepis
  množství, takže dnes je obchodník dorovná ručně. Dopad jen na zakázky
  s ručním přepisem skla a zaškrtnutým příplatkem.

### P5 (K19-N109) — statické posouzení ve dvou řádcích (rozhodnutí J. V. 2. 10. 2026)

- **Zadání:** „statiku udělej tak, jak jsem navrhoval — ve dvou řádcích"
  (Excel 2026: statika OCK + statika opláštění).
- **Ceník:** nová položka „Statické posouzení opláštění – hodin"
  (`C.statikaOplHod`, sekce REŽIE, výchozí 0). Sazba je společná se
  statikou OCK (`C.statikaKc`). **Hodiny nastaví J. V. v Ceníku OCK
  a zveřejní** — ceník se ve větvi nemění.
- **Jádro (`src/engine.js`):** řádek „STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ" hned za
  statikou OCK, jen u šachty s opláštěním (plocha PRÁCE OPLÁŠTĚNÍ > 0;
  po stěnách se samými „bez" a světlíky od stavby ne) a jen při hodinách
  > 0. Ceník bez položky nebo s nulou = seznam položek i cena beze změny
  (Model 1 1:1). Ruční přepis hodin funguje jako u každé položky.
- **Kontrola `statikaDvakrat`** (upozornění, ne zábrana): ručně přepsané
  hodiny STATICKÉ POSOUZENÍ a zároveň řádek statiky opláštění — převod
  z Excelu dorovnával statiku ručně (10–20 h), takže by se opláštění
  zaplatilo dvakrát.
- **Dopad na ostrou databázi:** do zveřejnění ceníku s hodinami žádný.
  Pak dostanou řádek rozpracované (nezamčené) varianty, které převezmou
  nový ceník; odeslané (zamčené) drží zmrazený výsledek. Testovací
  zakázky kola 19 jsou všechny zamčené — beze změny. Ručně dorovnanou
  statiku nese 13 z nich (K19-C032, C034, C045, C069, C086, C093, C094,
  C099, C103, C104, C105, C109, C112 = 9532 … 9612); v klonu by kontrola
  upozornila na dvojí statiku.
- **Testy:** nová sada `src/test_statika_oplasteni.js` (exteriér
  i interiér × Model 1 i 2; ceník bez položky / s nulou beze změny;
  6 h → řádek, sazba, pořadí, cena; přepis hodin; šachta bez opláštění;
  kontrola upozorní / mlčí). Před zavedením 16 OK / 22 FAIL, po něm 38 OK /
  0 FAIL. `test_kontroly.js`: pravidel 32. Tři nové mutace jádra chyceny
  (3 z 3).

### P2 (K19-N104) — zkratka „Prosklít i prohlubeň" (rozhodnutí J. V. 2. 10. 2026: výchozí návrh)

- **Zadání šachty:** pod polem Prohlubeň zaškrtávátko „Prosklít i
  prohlubeň". Zaškrtnutí nastaví všem čtyřem stěnám „Opláštění začíná" =
  −prohlubeň a jednotné opláštění přepne na opláštění po stěnách
  s výchozími typy stěn (ty skládá jádro, `oplasteniStenyVychozi`).
  Odškrtnutí vrátí meze, které začínají v −prohlubeň, na 0 (rozdělení
  stěn a režim po stěnách zůstávají). Změna hloubky prohlubně meze posune,
  dokud zkratka platí; ruční mez u jedné stěny ji zruší. Stav se odvozuje
  z mezí (`oplasteniProhlubenVse`), žádný příznak v datech. Pole Prohlubeň
  i zaškrtávátko nesou nápovědu. U nulové prohlubně se zaškrtávátko
  nezakazuje (vstupy kalkulace mají zůstat živé — `overit_lista.mjs`),
  zaškrtnutí jen vysvětlí, že není co prosklít. Zámek varianty obě
  obsluhy hlídá (`zamek_ui.js`).
- **Výpočet beze změny:** jádro počítá dnešní cestou po stěnách (plocha pod
  nulou skutečnou šířkou stěny); nezaškrtnuté = dnešní stav, Model 1 1:1.
- **Detail výpočtu** (krok 8): řádek „Prosklená prohlubeň — všechny stěny
  od −X m". Technická specifikace beze změny (ROZSAH OPLÁŠTĚNÍ už píše „od
  výšky −X m, tedy do prohlubně").
- **Testy:** nová sada `src/test_prohluben_sklo.js` 33 OK / 0 FAIL (před
  zavedením padá — funkce v jádře chyběly); `overit_oplasteni.mjs` +7
  kontrol v prohlížeči (po sloučení s v1.10.2 91 OK / 0 FAIL). Dvě nové mutace jádra
  chyceny (2 z 2).

### P4 (K19-N107) — nápověda „jiné sklo = opláštění po stěnách" (rozhodnutí J. V. 2. 10. 2026: výchozí návrh B)

- Druh skla ve standardním režimu dál určuje typ šachty a způsob zasklení
  (`skloVolba`); jiné sklo jde přes opláštění po stěnách (typ skla
  z ceníku nebo „jiné" s vlastním názvem a sazbou). Věta to teď říká
  v bublině u názvu řádku skla boků/zad i čelního skla (jen ve standardním
  režimu), u volby Opláštění v zadání šachty a v Detailu výpočtu u řádku
  „Které sklo se počítá". Výpočet ani dokumenty beze změny.
- **Testy:** `overit_oplasteni.mjs` +2 kontroly (řádky skla nápovědu nesou,
  PRÁCE OPLÁŠTĚNÍ ne, volba opláštění ano), 80 OK / 0 FAIL.

### P6 (K19-N114) — přepnutí na zahraniční ceník nabídne „jen realizace" (rozhodnutí J. V. 2. 10. 2026: výchozí návrh A)

- Po přepnutí varianty na zahraniční řadu ceníku se aplikace zeptá
  „Zakázka jen realizace — projekci nepočítat?" (výchozí Ano). Ano nastaví
  `ZAK.jenOck` (strana PROJ zešedne, krycí list PROJ, SoD PROJ a plán
  plateb PROJ se nepoužijí, kontroly projekce mlčí) a zapíše to do
  protokolu. Dialog říká, že volba platí pro celou zakázku (všechny
  varianty) a jak ji vrátit („Počítat i tuhle stranu"). Po návratu VŠECH
  variant na tuzemský ceník nabídne opak (výchozí Ne). Nenabízí se, když
  zakázka nese číslo projekce (OVP ve společném čísle nebo vlastní číslo
  ve starší hlavičce PROJ), když je už jen realizace / jen projekce, nebo
  když obchodník vědomě zvolil počítat obě strany. Rozhoduje
  `zahrJenRealizaceNabidnout` (`src/zakazka.js`), zápis jde přes `set()`
  (zámek i náhled ho hlídají). Kontrola `projZahranici` beze změny.
- **Testy:** nová sada `src/test_zahr_jen_realizace.js` 12 OK / 0 FAIL (před
  zavedením padá — funkce chyběla); `overit_zahranicni.mjs` +5 kontrol
  (dotaz, Ano, návrat, Ne, OVP) a test dialogu s dopadem hledá svůj text
  mezi dialogy, 45 OK / 0 FAIL (před 40).
  `overit_dialogy.mjs` (skutečné modály): přepnutí na zahraniční ceník teď
  otevře druhý modál, který harness dřív neobsloužil a čekal donekonečna
  (první celé kolo nad v2.10.1 se na něm zastavilo — přerušeno ještě před
  mutacemi a spuštěno znovu); +2 kontroly (dotaz na celou zakázku, odpověď
  Ne), 26 OK / 0 FAIL.

### P2, P4, P5, P6 — rozbor (1. 10. 2026; rozhodnuto 2. 10., viz oddíly výš)

Body „prověřit + návrh" — rozbor s variantami a výchozími návrhy
v `podklady/K19_ROZBOR_2026-10-01.md`, čeká na rozhodnutí J. V.:
P2 prosklená prohlubeň (výchozí: zkratka „prosklít i prohlubeň" pro
všechny stěny + nápověda), P4 volba druhu skla (výchozí: nápověda „jiné
sklo = po stěnách", volba skla až po rozhodnutí o položkách ceníku),
P5 statika opláštění (výchozí: jen hodiny `statikaHod` v ceníku), P6
projekce u zahraniční zakázky (výchozí: přepnutí na zahraniční řadu
nabídne „jen realizace").

---

## v1.10.2 — dávka 1. 10. 2026 odpoledne: výchozí plán plateb PROJ, zarovnání polí opláštění, zbytek mezery vedle dveří (1. 10. 2026)

Zadání J. V. 1. 10. 2026 odpoledne (navazující sezení po v1.10.1): „Nastav
plán plateb viz příloha jako výchozí standard. Zarovnej datová pole
u různého opláštění zprava viz např. modrá linka obr. ve výpočtu šířky
světlíků zřejmě nezohledňujeme šířku rámu dveří x2 (rám obchází dveře
okolo), prověř to. Text vedle dveří zůstane 1,50 m je podle mně špatně.
Prověř to a dej mi vědět. Ad tvoje otázky: 1) nech to tak jak to aktuálně
je, 2) Nezobrazuj nápovědu. aktualizuj roadmapu a zopakuj mi otevřené
body znovu.“ Každý úkol vlastní větev z `test-draft` (b5253c9), integrace
`claude/davka-1-10-2` (bez konfliktů), převod do `test-draft` a `test` rychlým
posunem na pokyn J. V. („po zeleném kole to pošli do testu“). Roadmapa #383–#385, #381.

**Ověřeno celým kolem:** VŠE ZELENÉ (84 min 29 s) nad 7d544b7 — sady 214 prošlo, 0 selhalo, 1 přeskočeno (test.js — skutečný ceník v repozitáři není), mutace jádra 131 z 131, mutace serveru 210 z 210, statické kontroly 3 z 3; s firemními podklady (KNG_PODKLADY: šablony CN v14, CN v11, PROJ v3, SoD, plná moc, příručka). Převod do `test-draft` a `test` rychlým posunem na pokyn J. V. 1. 10. 2026: „po zeleném kole to pošli do testu“.

### Plán plateb PROJ: výchozí předvolba Záloha 70 % + zbytek po předání (#383)

Větev `claude/plan-plateb-zaloha-70`. Snímek J. V.: krycí list PROJ
s předvolbou „Záloha + zbytek po předání“ a zálohou 70 %.

- **Výchozí plán z kódu** (`PLAN_PROJ_VYCHOZI` v `src/plan_plateb.js`):
  výchozí předvolba Standard po činnostech → **Záloha + zbytek po
  předání**, záloha v předvolbě 50 % → **70 %**. Nová zakázka má u každé
  nabízené činnosti 70 % po podpisu smlouvy a 30 % po předání činnosti,
  způsob fakturace „záloha 70 % po podpisu smlouvy, zbytek po předání
  jednotlivých stupňů dokumentace“, smlouva o dílo PROJ to dopočítá.
- Platí i pro **rozpracovanou** variantu, která předvolbu nemá uloženou
  (plán je řídký — jako u každé změny firemního plánu). Odeslané nabídky
  mají snímek plánu a nemění se. Firma s vlastním plánem v Nastavení →
  Firma má vlastní výchozí předvolbu a zálohu, ty mají přednost.
- Šablona nabídky PROJ v3 má platební podmínky natvrdo (Standard) — u nové
  zakázky s v3 teď varuje pravidlo „Plán plateb se ve Wordu neukáže“;
  řešením je šablona PROJ v4.
- **Testy** (proti původnímu kódu → po změně): `test_plan_plateb.js`
  4 FAIL → 70/0 (nový úsek 0 — výchozí předvolba, řádky 70/30, popis,
  věta fakturace, dopočet SoD); `test_plan_plateb_kryci.js` 3 FAIL → 66/0;
  `test_plan_plateb_sod.js` 1 FAIL → 49/0; `test_sablona_proj_v4.js`
  1 FAIL → 33/0; `overit_plan_plateb.mjs` 4 FAIL → 49/0. Testy Standardu
  běží nad firmou s výchozím Standardem. Příručka (Plán plateb).

### Opláštění po stěnách: pole stěny v pevných sloupcích (#384)

Větev `claude/oplasteni-zarovnani-poli`. Snímek J. V. s modrou linkou:
materiál pásu „až nahoru“ přečníval materiál ostatních pásů.

- **Příčina:** pole řádku stěny se skládala za sebe, každý jinak široký
  prvek posunul ty před sebou (vedle pásu „až nahoru“ je místo pole výšky
  kratší text „po horní hranu“; „Opláštění začíná“ nemělo křížek;
  název a sazba „jiné“ byly mimo sloupce).
- **Oprava** (`src/ui/kalk_ock.js`, `src/app_template.html`): rastr
  `.opl-sloupce` materiál (190 px) | výška (90 px) | křížek (30 px),
  zarovnaný doprava; řádky bez materiálu (hlavička rozdělené stěny,
  „+ přidat pás“, „Opláštění začíná“) mají jen sloupce výška | křížek,
  takže popisek se na užším okně nezalomí víc než dřív. „jiné“: název
  pod materiálem, sazba pod výškou, jednotka Kč/m². Výpočet beze změny.
- **Test:** `overit_oplasteni.mjs` nový úsek „ZAROVNÁNÍ POLÍ STĚNY“ (měří
  hrany z obrazovky) — proti sestavení před úpravou 77 OK / 5 FAIL, po ní
  82 / 0; `overit_xss.mjs` 215/0, `smoke.mjs` 50/0.

### Šířka bočního světlíku: zbytek mezery u jedněch dveří; rám dveří ověřen (#385)

Větev `claude/svetlik-zbytek-vedle-dveri`.

- **Rám dveří** se do mezery vedle dveří počítá **dvakrát už teď**: otvor
  dveří = čistý vstup + 2 × šířka rámu + 2 × 20 mm (`sirkaDveri`, vzorec
  z Excelu, oba modely), mezera = šířka skla − otvor − 40 mm. Zakázka ze
  snímku: 800 + 2 × 100 + 40 = 1 040 mm; 1 680 − 1 040 − 40 = 600 mm.
  Kód se nemění; nový úsek testu 4b to drží (pojistka dočasnou mutací
  „rám jednou“: 4 kontroly selžou).
- **Věta o zbytku** (`kontrolyBokySirka`, jen Model 2 s ruční šířkou):
  „Vedle dveří zůstane 1,50 m šířky…“ nesla součet přes všechny dveře
  a zněla jako zbytek u jedněch dveří. Nově „Vedle každých dveří zůstane
  neoceněných 300 mm (mezera 600 mm − světlík 300 mm), u 5 dveří celkem
  1,50 m.“; dva u dveří „− 2 světlíky po … mm“; smíšené rozložení jen
  součet a z čeho vznikl; dveře bez světlíku se do zbytku nepočítají
  (hlásí je pravidlo počtu). Cena ani zábrany se nemění.
- **Testy:** `test_svetliky_sirka.js` — proti původnímu kódu 61/8, po
  změně 69/0; `overit_svetliky_sirka.mjs` 23/1 → 24/0; mutace jádra +3
  úseky (věta nese součet, dveře bez světlíku podruhé, rám jednou).

### Rozhodnutí J. V. k #381 (1. 10. 2026 odpoledne)

- Mezera vedle dveří u zasklení mezi příčníky dál vychází ze šířky skla
  mezi sloupky (shodně s Excelem a Modelem 1) — **ponechat**.
- Nápověda s výpočtem mezery („šířka skla … − otvor dveří … − 40 mm“) se
  **nezobrazuje** — nic se nepřidává.

---

## v1.10.1 — dávka 1. 10. 2026: SoD podle šablon, zábrany blokují dokumenty, šířka bočního světlíku, dodatkové texty (1. 10. 2026)

Zadání J. V. 1. 10. 2026 (úkoly 1–4) a jeho rozhodnutí během dne: návrh SoD
— výchozí odpovědi platí, datum podpisu = aktuální datum; „s návrhem šířky
bočního světlíku souhlasím, zapracuj ho pro model 2 (modelu 1 nic neměň)
a vše pošli do testu"; kontrola dodatkového textu, který se v testu
nepropisoval. Každý úkol vlastní větev z `test-draft` (643faa8), integrace
`claude/davka-1-10`, převod do `test-draft` a `test` rychlým posunem.
Roadmapa #377–#382.

**Ověřeno celým kolem:** finální celé kolo nad d596290 VŠE ZELENÉ (59 min 7 s): sady 214 prošlo, 0 selhalo, 1 přeskočeno (test.js), mutace jádra 128 z 128, mutace serveru 210 z 210, statické 3 z 3; kód v1.10.1 (373861f) je s d596290 shodný, liší se jen CHANGELOG, PREDAVKA a roadmapa; na pokyn J. V. „potřeboval bych to už odeslat do testu" převedeno ještě před doběhnutím mutací serveru, výsledek dopsán po doběhnutí; předchozí celé kolo nad a7889c5 (úkoly 1–4 bez SoD rozhodnutí, #381 a #382) VŠE ZELENÉ: sady 210/0/1, mutace jádra 121 z 121, serveru 210 z 210, statické 3 z 3.

### Dodatkové texty: číselník má přednost před zveřejněným ceníkem

Hlášení J. V. 1. 10. 2026: „proč se mi při načtení nové zakázky nepropisuje
dodatkový text přestože v ceníku ho mám … Tento problém eviduju jen v testu,
v main text propsaný mám." Větev `claude/ciselnik-prednost-dodatku`
z integrační `claude/davka-1-10`; roadmapa #382.

- **Příčina:** dodatkové texty mají dva zdroje — číselník (`/api/popisy`)
  a kopii ve zveřejněném ceníku. `popisyVlij` vlévala číselník do výchozího
  ceníku jen tam, kde zveřejněný ceník vlastní text neměl (rozhodnutí
  22. 9. 2026, ještě před zavedením číselníku). Zveřejněný ceník v testu nese
  u SKN starší krátký text, takže každá nová zakázka dostala ten a dlouhá
  věta z číselníku se nepropsala; v ostrém ceníku tam text zřejmě není,
  proto to ostrá verze nevykazuje. Úprava textu v číselníku platila jen do
  obnovení stránky.
- **Oprava:** číselník má přednost (jak slibuje jeho popis „nezávisle na
  verzi ceníku"); text zveřejněného ceníku zůstává náhradou u položek, pro
  které číselník text nemá. Překlady staré věty se u přepsaného textu
  zahodí a doplní se ty z číselníku (#379). Rozpracované a odeslané
  zakázky se nemění (mají vlastní kopii).
- **Číselník** ukáže, když zveřejněný ceník nese jiný text, a u otevřené
  zakázky s jiným textem nabídne tlačítko **použít text z číselníku
  v otevřené zakázce** (jen rozpracovaná varianta; zámek a náhled hlídá
  ZAMEK_CHRANENE).
- **Testy:** `src/test_cenik_popisy.js` (přednost číselníku, náhrada ceníku,
  záznam odlišných textů, překlady) — před opravou 4 z 28 selhaly, po opravě
  28 OK; nový `overit_popisy_prednost.mjs` — před opravou 5 z 9 selhalo, po
  opravě 11 OK. Příručka (kapitola o dodatkových textech).

### Šířka bočního světlíku při ručním počtu (#381, Model 2)

Rozhodnutí J. V. 1. 10. 2026: „s návrhem šířky bočního světlíku souhlasím,
zapracuj ho pro model 2 (modelu 1 nic neměň)“ (návrh
https://claude.ai/artifact/7tNaMb8Fu1tNt9ADCyYheL; výchozí odpovědi otázek
1–6 a 8 platí, otázka 7 změněna: **jen Model 2**). Větev
`claude/sirka-bocniho-svetliku-381` (nad integrační větví
`claude/davka-1-10`), roadmapa #381 hotovo.

Proč: podle #375 stojí dveře s jedním bočním světlíkem u sloupku a světlík
vyplní celou mezeru vedle dveří, takže plocha boků je od D do 2D světlíků
stejná (zakázka ze snímku J. V.: 5 × 0,60 m × 2,2 m = 6,60 m² pro 5 i 10 ks).
Obchodník to na obrazovce neviděl a nemohl změnit.

- **Data:** `Z.svetlikyBokySirkaMm` — prázdno / chybí = předpočítaná šířka,
  číslo = ruční šířka jednoho bočního světlíku v celých mm (prázdno není
  nula). Starší zakázky klíč nemají → cena beze změny. Server ho hlídá jako
  číslo (`ULO_CISLA_NAVIC`).
- **Jádro** (`src/engine.js`): jen v **Modelu 2** při ručním počtu, N > 0
  a platné šířce W je plocha boků N × W × 2,2 m — čte ji sklo, plech (kg
  i lakování), materiál opláštění, „zajistí stavba“, průchozí šachta i režim
  po stěnách. Konstrukce a montáž dál po kusech. **Model 1 šířku nečte**
  (ani při uložené hodnotě), automatický počet ji ignoruje v obou modelech.
  Výsledek vydává `zaskleni.vypln.sirkaPredpocitana` (dnešní plocha /
  (2,2 × N)), `sirkaRucne` (v Modelu 1 vždy null) a `sirka` (použitá).
- **Zadání šachty:** řádek **Šířka bočního světlíku** (mm) hned pod počtem —
  jen Model 2, výplň ≠ „bez“, ruční počet, N > 0. Hodnota = ruční šířka
  nebo zaokrouhlená předpočítaná; ruční nese štítek „ručně“ a ↺. Pod řádkem
  nápověda („předpočítáno z mezery vedle dveří 600 mm: 5 dveří s jedním
  (600 mm)“, smíšené „… → průměr“; nebo „zadáno ručně; předpočítaná šířka
  … mm“) a červená / oranžová věta z kontroly. ↺ u počtu ruční šířku smaže.
  `bokySirkaSet`, `bokySirkaZpet` jsou v `ZAMEK_CHRANENE`.
- **Kontrola** `bokyDveri` (jen Model 2, jen s ruční šířkou — model pozná
  z výsledku jádra, takže platí i pro zmrazený otisk a server): světlík
  širší než mezera nebo N × W > D × M = **zábrana**, která zastaví nabídku,
  SoD i krycí list OCK (brána dokumentů #377, pravidlo má `zabranaMozna`);
  jinak zbytek mezery nad 5 mm = upozornění „Vedle dveří zůstane … m šířky,
  kterou nic neoceňuje.“ Tolerance zaokrouhlení 0,5 mm na světlík
  (zaokrouhlená předpočítaná šířka zábranu nespustí).
- **Detail mezivýpočtů:** mezera vedle dveří, předpočítaná / použitá šířka
  a plocha boků se vzorcem. **Specifikace a nabídka:** „Světlíky na bocích
  dveří: 5 ks, šířka 300 mm, sklo VSG 4.4.1, na terče“ jen při ruční šířce;
  překlad EN/DE/FR vzorem s obecným heslem „šířka“, které slovník už má
  (NÁVRH PŘEKLADU — ke kontrole J. V.).
- **Testy (pojistka proti prázdnému testu):** nová `src/test_svetliky_sirka.js`
  (60 kontrol: zakázka ze snímku 6,60 → 3,30 / 4,95 m², plech v kg, Model 1
  se šířkou v datech bajt po bajtu shodný ve 1 120 zadáních, automatika,
  smíšené 7 ks = 5 · 0,6 / 7 m, kontrola 750 / 700 / 10 × 400 / 300 mm,
  specifikace, překlad, nabídka, server) — před opravou 16 prošlo / 44
  selhalo, po ní 60 / 0. Nový harness `overit_svetliky_sirka.mjs`
  (24 kontrol) — proti sestavení před opravou 6 OK / 18 FAIL, po ní 24 / 0.
  `overit_xss.mjs` + pole šířky. Upravené: `test_kontroly.js` (bokyDveri
  mezi pravidly se zábranou), `test_profil_neznamy.js` (tři nová pole
  `vypln` mimo otisk — otisky beze změny).
- **Porovnání jader:** 13 824 zadání (oba modely, int/ext, terče/lišty,
  všechny výplně, starší tvar boků, počty, šířky, průchozí, po stěnách)
  proti jádru před #381 — rozdíl jen u Modelu 2 s ručním počtem a šířkou
  (2 976 zadání), všude jinde bajt po bajtu shoda.
- **Mutace jádra:** +7 úseků „#381: …“ (Model 1 čte šířku, automatika čte
  šířku, plocha z jedné tabule, předpočítaná z poloviny výšky, kontrola
  šířky vypnutá, širší než mezera se nepozná, zábrana jen upozorní);
  filtrovaný běh `node mutace_jadro.mjs "#381"`: **chycených 7 z 7**
  (všechny `test_svetliky_sirka.js`), pracovní kopie po běhu beze změny;
  `--kontrola` 128 úseků.
- `./spust_testy.sh --smoke` (s `KNG_PODKLADY`): 212 prošlo, 0 selhalo,
  1 přeskočeno (`test.js` — skutečný ceník v repozitáři není).
- Podklad #149: 14. rozdíl M1 × M2; `nastroje/porovnani_modelu.js` vzor H
  a složka „Plocha boků vedle dveří“. Příručka (Zadání šachty, kapitola
  zábran).

### Model 2 neubírá montáž u nadsvětlíku „bez“

Zadání J. V. 1. 10. 2026: „v modelu 2 přestaň ubírat 0,2h montáže na
nástupiště v případě nadsvětlík bez“. Větev `claude/model2-nadsvetlik-bez`
(nad `test-draft` v30.9.4), roadmapa #378 hotovo.

- **Jádro** (`src/engine.js`, `hn.svetlik`): odpočet −0,2 h × nástupiště
  při světlíku nad dveřmi „bez“ se dělá **jen v Modelu 1** (1:1 Excel —
  nemění se ani o korunu). Model 2 neubírá u žádné volby; „zajistí stavba“
  neubírá v žádném modelu dál (#375).
- **Testy:** `test_nadprazi.js` — nový úsek 3b (oba modely, interiér
  i exteriér, rozdíl M2 − M1 = 0,2 h × nástupiště) a úsek „zajistí stavba“
  pro oba modely; `test_svetliky_boky.js` — úsek 6 rozdělen po modelech.
  Před opravou 6 selhání (4 + 2), po ní 0.
- **Mutace jádra:** nové úseky „#378: Model 2 zase ubírá montáž při ‚bez‘“
  a „#378: Model 1 přestane ubírat“ — oba chycené (test_nadprazi.js,
  test_kornpfortstrasse.js); úseky N58 a #375 přepsané na nový tvar řádku
  (chycené dál).
- **Nápověda a texty:** Detail mezivýpočtů (`src/ui/detail_ui.js`) popisuje
  odpočet podle modelu; příručka (světlík nad dveřmi); podklad #149
  (13. rozdíl M1 × M2); `nastroje/porovnani_modelu.js` — vzor G a složka
  „Montáž — hodiny navíc za světlík nad dveřmi“.

### Překlady dodatkových textů do cizojazyčné nabídky, K18-N96

Větev `claude/k18-n96-dodatky-preklady` (nad `test-draft` 643faa8, v30.9.4).
Nález K18-N96, J. V. ho zvýšil na STŘEDNÍ: v ostrém ceníku je u SKN
skutečná firemní věta, slovník ji nezná, takže v každé anglické, německé
i francouzské nabídce zůstala česky (v30.9.4 o tom jen varovala kontrola
`dodatekCesky`). Firemní věty do slovníku nepatří — překlad dodá
administrátor. Roadmapa #379 (navazuje na #267) hotovo.

**Číselník dodatkových textů (Ceník OCK)**
- Pod českým textem položky jsou pole **EN / DE / FR** (nepovinná, jen
  administrátor; obchodník vidí vyplněné překlady jako text). Každé pole se
  uloží hned po opuštění (`onlinePopisJazykyUloz` → `POST /api/popisy
  { klic, jazyky }`), český text se tím nemění. Bez českého textu se pole
  nekreslí.
- V Kalkulaci OCK pod polem dodatkového textu štítek „Překlad do nabídky:
  EN, DE…", má-li text v zakázce překlad.

**Data a nabídka**
- Vedle `cenik.popisy` stojí `cenik.popisyJazyky` (klíč → `{ en, de, fr }`),
  společná mapa na serveru nese `jazyky` vedle `texty`. Starší data platí
  beze změny.
- Překlad patří ke konkrétnímu českému znění: do výchozího ceníku
  i rozpracované zakázky se doplní jen k témuž textu (`popisyVlij`,
  `popisyJazykyDoplnChybejici`, otevření zakázky v `cenik_stari.js`),
  přepis textu v zakázce překlady u položky zahodí (`popisJazykySrovnej`
  v `popisSet`). Existující překlad zakázky se nepřepisuje.
- Výpočet dává překlady příplatku jako `popisNabidkaJazyky` (jen když
  existují — výstup bez nich je beze změny, Model 1 netknutý), takže se
  zmrazí s odeslanou nabídkou: co odešlo, to drží.
- `nabidkaData` v EN/DE/FR tiskne překlad jazyka tisku — online náhled
  i Word jdou toutéž cestou. Bez překladu dosavadní chování (slovník →
  jinak česky) a varování `dodatekCesky` jen tehdy; jeho text nově radí
  doplnit překlad v číselníku.

**Server**
- `/api/popisy`: tvar `{ klic, jazyky }` bez `text` mění jen překlady
  (po jazycích, prázdný smaže), celá mapa smí nést `jazyky`. Očista
  `popisyJazykyOciste` (src/cenik.js, týž kód v prohlížeči): jen klíče
  en/de/fr, jen řetězce, řídicí znaky pryč (zalomení → mezera), strop 300
  znaků jako u českého textu, překlad položky bez českého textu se zahodí
  (smazání českého textu vezme překlady s sebou). Práva jako u českého
  textu (jen administrátor).
- B112: `popisyJazyky` je volný text ceníku zakázky (jako `popisy`) —
  obchodníkovi se kvůli překladům odneseným z výchozího ceníku uložení
  neodmítne.

**Testy**
- `src/test_n96_dodatky_jazyky.js` (nová sada, 35 testů): před opravou
  15 + 3 FAIL, po opravě 35 OK.
- `netlify/test_prava.mjs`: blok N96 (10 testů) před opravou 4 FAIL a pád
  sady, B112 `popisyJazyky` před opravou 403; po opravě 645 prošlo, 0 selhalo.
- `overit_online.mjs` oddíl 4a2b (7 testů): se starým UI FAIL „pole EN,
  DE a FR", po opravě 197 OK.
- Mutace serveru: 3 nové (N96), filtrovaný běh 3/3 chycené. Mutace jádra:
  N96 kontrola upravena na nový kód + 2 nové; filtrovaný běh `k18-n96`
  5/5 chycených.

---

### Smlouvy o dílo podle aktuálních šablon: K18-N100, K18-N101, dvojí procento

Zadání J. V. 1. 10. 2026 (úkoly 3 a 4): „připrav návrh úpravy sod a aktualizaci
online generátoru cenových nabídek a sod, aby funkčně odpovídal aktuálním
šablonám" + nálezy K18-N100 a K18-N101 z 18. kola na ostré (v30.9.1).
Větev `claude/sod-generator-sablony` z `test-draft` (643faa8). Rozbor
symbolů všech aktuálních šablon a návrh pro J. V. je v artefaktu (odkaz
v PREDAVKA.md); šablony v repozitáři nejsou.

**K18-N100 — SoD realizace: záruka, splátky, předání k montáži**
- Záruka z krycího listu OCK do `{{SOD_ZARUKA_MESICU}}` (jen číslo, šablona
  píše „měsíců" sama); ruční přepis platí, zamčená varianta drží odeslané.
- Splátky z TÉHOŽ platebního kalendáře jako nabídka (`kryciPlatebniKalendar`,
  nová `kryciSodPlatby`): šablona v1 (čtyři pevné věty) dostane 1 ← záloha,
  2 ← dílčí faktura, 4 ← konečná; věta 3 (druhá dílčí platba, kterou krycí
  list nemá) a věta zálohy při „Bez zálohy" zmizí celé. Měsíční fakturaci
  v1 vyjádřit neumí — smlouva nevznikne a řekne proč.
- Nová šablona **SoD realizace v2** (`node nastroje/vyrob_sablony.js
  --sod-real <podklady>`): místo čtyř vět jeden odstavec
  `{{SOD_PLATEBNI_KALENDAR}}`, aplikace ho zopakuje za každou splátku
  (bez zálohy = dvě věty, měsíční = věta o měsíční fakturaci).
- Pole krycího listu „Ukončení montáže šachty a předání montáži výtahu"
  plní `{{SOD_TERMIN_PREDANI_K_MONTAZI}}`.

**K18-N101 — SoD projekce: platby k nenabízené činnosti, součet**
- Tester zkoušel P18 na ostré **v30.9.1** (před plánem plateb, šablona
  SOD_PROJEKCE v1). Ve v30.9.4 zbývalo: věta staré šablony o platbě, kterou
  plán nemá, zůstala s `{{SODP_PLATBAn_KC}}` (u projekce bez zaměření
  „… při předání 2D výstupů ze zaměření"); ruční splátky odeslané nabídky
  z doby před plánem se proti ceně díla nekontrolovaly.
- Generátor Wordu umí odstranit odstavec, o kterém builder řekne, že do
  dokumentu nepatří (`odstavcePryc`, `odstranOdstavceSeSymboly`); stará
  šablona tak nese jen věty plateb, které plán má.
- Se šablonou v ruce builder vždy kontroluje součet plateb proti ceně díla
  (plán i ruční splátky); ruční splátka k nenabízené činnosti smlouvu
  zastaví s vysvětlením. Náhled bez šablony se neodmítá.

**Dvojí procento ve smlouvách** — šablony SoD píšou „{{PODM_POKUTA_SPLATNOST_PROC}} %",
symbol ale nese „0,05 %" → „0,05 % %". Generátor znak z hodnoty vypustí,
když za symbolem v témže odstavci % následuje.

**Rozhodnutí J. V. 1. 10. 2026** (k návrhu SoD: souhlas s výchozími
odpověďmi, u bodu 10 změna) — ve větvi `claude/sod-generator-sablony`:
- Krycí list OCK, sekce **Termíny** — nová nepovinná data bez předvyplnění,
  pořadí podle průběhu stavby: *Finální podklady od dodavatele výtahu do*
  (`{{SOD_TERMIN_PODKLADY_VYTAH}}`, jen šablona v2), *Stavební připravenost
  zákazníka do* (`{{SOD_TERMIN_PRIPRAVENOST}}`), *Konec montáže ocelové
  konstrukce* (`{{SOD_TERMIN_MONTAZ_DO}}`), *Opláštění od / do*
  (`{{SOD_TERMIN_OPLASTENI_OD/DO}}`), *Osazení šachetních dveří zákazníkem
  do* (`{{SOD_TERMIN_DVERE}}`). Prázdné pole symbol neplní (zůstane `{{…}}`),
  datum jde do smlouvy jako DD.MM.RRRR.
- Sekce „Smlouva o dílo — podpisy a kopie (SoD realizace)" se jmenuje
  **„Smlouva o dílo (SoD realizace)"** a přibyly v ní: **místo plnění**
  (výběr bytový dům / rodinný dům / administrativní budova / jiné znění, bez
  předvyplnění → `{{SOD_MISTO_PLNENI_DRUH}}`; výběr bez předvyplnění začíná
  volbou „— nevybráno —"), **denní pokuta za prodlení zákazníka** (stavební
  připravenost, převzetí díla; bez předvyplnění → `{{SOD_POKUTA_DENNI}}`)
  a **datum podpisu smlouvy** (předvyplněné datem tisku →
  `{{SOD_DATUM_PODPISU}}`; zamčení varianty ho NEzmrazí — smlouva tištěná
  později nese den tisku, ne den odeslání nabídky; ruční přepis platí).
  Nic z toho nejde do cenové nabídky (sekce nejsou v `KRYCI_NABIDKA_SEKCE`).
- **Pokuta za prodlení zhotovitele** ve šablonách v2 z krycího listu:
  SoD realizace `{{PODM_POKUTA_DODAVKA_PROC}}` (prodlení dodávky), SoD PROJ
  `{{PODM_POKUTA_TERMIN_PROC}}` (prodlení s odevzdáním); věta o prodlení
  objednatele s placením zůstává se splatností. Pokuta „0" (i „0 %",
  „bez pokuty") větu ze smlouvy vypustí (`odstavcePryc`, jen když ji šablona
  má), vlastní znění bez procenta nechá symbol viditelný `{{…}}`. Šablony
  v1 beze změny.
- **Výroba šablon v2** (`nastroje/vyrob_sablony.js --sod-real / --sod-proj`):
  přepojení symbolu pokuty ve větě o prodlení zhotovitele a v SoD realizace
  pevné datum „19.06.2026" ve větě o podkladech dodavatele výtahu →
  `{{SOD_TERMIN_PODKLADY_VYTAH}}`. Datum je v XML rozdělené do běhů — přepisuje
  se po znacích, formátování zůstává; když ve větě není právě jedno datum na
  jejím konci, výroba skončí chybou. Skript vypíše, co nahradil, a ověří
  symboly i XML.

**Testy:** `src/test_sod_realizace.js` (nová sada, 25: před opravou 10
selhalo a sada spadla, po opravě 0), `src/test_plan_plateb_sod.js`
(oddíl 7, 11 nových: před opravou 8 selhalo, po 0), `src/test_docxgen.js`
(3 nové: před 1 selhal, po 0), `overit_sod.mjs` se skutečnými šablonami
(4 nové: před opravou 2 z 31 selhaly, po 31 OK). Mutace jádra: nový úsek
K18-N101 (plan_plateb.js) — chycená. K rozhodnutí J. V. 1. 10.:
`src/test_rozhodnuti_sod.js` (nová sada, 72: před úpravou 25 selhalo
a sada spadla, po úpravě 0), `src/test_sod_realizace.js` (výroba v2 s novými
kotvami: před 1 selhal, po 0), `overit_sod.mjs` (18 nových nad skutečnou
šablonou v1, v2 z ní vyrobenou a krycím listem v aplikaci: před úpravou 12
z 39 selhalo a harness spadl, po úpravě 49 OK).

### Zábrany z kontroly před nabídkou blokují dokumenty (#377)

Větev `claude/zabrany-blokuji-dokumenty` nad `test-draft` (643faa8, v30.9.4).
Pokyn J. V. 1. 10. 2026 k návrhu #377: „2. je za mě OK, nepotřebujeme k tomu
nález". Pravidla se zábranou psala „Dokument nevznikne, dokud se to
neopraví", ale brána dokumentů `dokumentZabrana` je nečetla — zdvih −5 m
i 1 000 000 000 m dal nabídku (ověřeno ve v30.9.4).

**Co se změnilo**
- `kontrolyZabranaDokumentu(vysl, typ)` v `src/kontroly.js` rozhoduje, který
  dokument která zábrana zastaví; nález nese `strany` (OCK / PROJ):

  | zábrana | zastaví |
  |---|---|
  | `rozmery` (i zdvih nad 99 m), `profilNeznamy`, `sleva` nad stropem | nabídka OCK (Word i náhled/tisk), SoD OCK, krycí list OCK |
  | `slevaProj` nad stropem | nabídka PROJ (Word i náhled/tisk), SoD PROJ, krycí list PROJ |
  | `zapornaPolozka`, `cenaNula` | dokumenty té strany, kde nález je |
  | `ukazkovyCenik` (prázdný), `planPlateb100/Soucet` | beze změny — vlastní brány |
  | plná moc | žádná zábrana z kontrol |
  | „Kompletní náhled podkladů" | nic — kontrolní pohled na vstupy, ne dokument |

  Pravidla nad symboly šablon stahovanými na pozadí (`slevaWord`,
  `platbyWordOck`, `slevaWordProj`, `polozkyNavicWordProj`, `cenaWordProj`,
  `planPlatebWordProj`) a `dodatekCesky` zůstávají varováním — neblokují.
- `dokumentZabrana(typ, varianta)` (`src/ui/ukazkove_ui.js`) se ptá kontrol nad
  variantou, ZE KTERÉ dokument vzniká (`kontrolyStavVarianta` v
  `src/ui/kontroly_ui.js`; řídící varianta po odpovědi „Ne" se posoudí nad
  vlastními daty, zamčená nad zmrazeným výsledkem).
- Tlačítka dostala typ dokumentu (`ukazkoveZabranaAttr(typ)`): náhled a Word
  nabídky OCK i PROJ, SoD OCK a PROJ, plná moc, tisk krycích listů. Hláška =
  název pravidla + text nálezu, stejná v bublině zhasnutého tlačítka i při
  pokusu o tisk (`dokumentZabranaHlas` — hláška místo „Chyba:" z registru).
  Vedlejší účinek typu u tlačítek: vadný plán plateb PROJ teď zhasne
  i tlačítka nabídky a smlouvy PROJ (do teď zůstala živá a zastavilo je až
  generování).
- Panel kontrol značí zábrany ⛔ (červeně) a pod seznamem říká, že dokument
  nevznikne a zábrana se neodklepává; „Beru na vědomí" zůstává pro varování.
- Příručka (kapitola 23 a slovníček hlášek): dokument nevznikne, dokud
  zábrana trvá.
- Nová zakázka má rozměry nulové = zábrana `rozmery`: dokumenty OCK vzniknou
  až po vyplnění rozměrů. Harnessy, které tiskly z čerstvé zakázky
  (`overit_dialogy`, `overit_lista`, `overit_nabidky_dph`, `overit_online`,
  `overit_plan_plateb`, `overit_sod`), proto vyplní rozměry vzorové šachty
  (nabídky DPH i zkušební ceník OCK; P2 v `overit_online` bránu vypne — testuje
  dotaz na odemčení, ne zábrany).

**Testy:** `src/test_kontroly.js` +15 (před opravou 1 selhání — funkce
chyběla, po opravě 130/0); nový `overit_zabrany_dokumenty.mjs` (před opravou
11 selhání z 24, po opravě 24/0); mutace jádra +5 úseků „#377" (kontroly.js,
`--kontrola` 116 úseků v pořádku, běh jen úseku #377: chycených 5 z 5).

**Otázka pro J. V.:** zábrana platí i pro zamčenou (odeslanou) variantu —
dotisk odeslané nabídky s historicky „neplatnými" daty neprojde (cesta: klon
a oprava). Výchozí odpověď: tak to nechat.

## v30.9.4 — světlíky u šachetních dveří (#375), nálezy 18. kola, platební podmínky OCK, zdvih nejvýš 99 m (30. 9. 2026)

Pokyn J. V. 30. 9. 2026: „co máme aktuálně v draftu pošli už do testu"
(`test` = v30.9.3, cd7a1ec), „s tvými návrhy řešení bočních světlíků
souhlasím", odpočet −0,2 h u nadsvětlíku „zajistí stavba" zrušit, svázat
zaměření v kalkulaci s položkou krycího listu, opravit K18-N92 až N97,
opláštění po stěnách „změň na standard", měsíční fakturaci „prověř a
nastav", maximální zdvih 99 m. Práce ve čtyřech paralelních větvích
z `test-draft`, sloučených v integrační větvi `claude/davka-k18-svetliky`:
`claude/svetliky-u-dveri-375` (#375), `claude/k18-drobnosti` (B1–B3),
`claude/k18-nalezy-word-preklady` (N92, N93, N95–N97) a
`claude/ock-platebni-podminky-nabidka` (N94 + měsíční fakturace, #367
etapa A část 1). Roadmapa #375 a #376 hotovo, #367 doplněno, nová #377.

**Světlíky u šachetních dveří (#375)**
- Světlíky na bocích dveří mají tytéž volby jako světlík nad dveřmi (bez,
  sklo, plech, materiál opláštění, zajistí stavba); nová zakázka začíná na
  „bez". Pod nimi pole **Celkem světlíků na bocích dveří** — automaticky
  nástupiště × 2, ručně se štítkem „ručně" a ↺ (`bokyPocet*`,
  `Z.svetlikyBokyKs`).
- Ocenění po dveřích (dveře se dvěma / jedním / žádným světlíkem), plocha
  min(N, D) × mezera × 2,2, konstrukce na kus světlíku; plech 8,5 kg/m²
  lakovaný z obou stran. **Sklo** = sklo stěny s dveřmi (po stěnách
  převažující sklo stěny A, jinak standardní sklo čelní stěny),
  **materiál opláštění** = převažující materiál stěn B, C, D (Cetris za m²
  bez lišt a terčů), **zajistí stavba** = naše konstrukce, výplň 0 Kč.
  Po stěnách už světlíky nejsou v pásech stěny A, mají vlastní řádky.
- Nadsvětlík **„zajistí stavba" už neubírá 0,2 h montáže na nástupiště**
  (oba modely); „bez" ubírá dál (Model 1 = Excel).
- Kontrola **bokyDveri** (31. pravidlo): mezera vedle dveří při „bez",
  N = 0, N > 2 × dveře, N < dveře. Specifikace: nový řádek SVĚTLÍKY
  U ŠACHETNÍCH DVEŘÍ a symbol `{{TS_SVETLIKY_DVERI}}` (šablona CN ho zatím
  nemá); překlad EN/DE/FR je návrh ke kontrole. Detail výpočtu ukazuje
  počet, rozložení a materiál. Server ověřuje `nadDvermi`/`bokyDveri`
  výčtem a `svetlikyBokyKs` jako číslo.
- Starší zakázky se převedou beze změny ceny (`svetlikyBokyMigrace`
  v importZakazka u všech variant; ověřeno 29 760 konfiguracemi proti
  předchozímu jádru, commitnutý test 192 zadání). **Cena se mění** jen
  u rozpracovaných zakázek: materiál opláštění u světlíků (dřív sklo
  čelní stěny), sklo po stěnách s nesklenou stěnou A, nadsvětlík
  „zajistí stavba" (+0,2 h × nástupiště) a oprava chyby (strany 0
  s uloženou výplní „plech" už neúčtují práci na plech). Zamčené
  varianty drží zmrazený výsledek.

**Drobnosti B1–B3 (rozhodnutí J. V. 30. 9. 2026)**
- **B1 — zaměření:** ZAMĚŘENÍ PROSTORŮ 3D SKENEREM ve specifikaci je
  odvozené jako statika z položky ZAMĚŘENÍ 3D SKENEREM v Režii OCK
  (`tsSken3dVCene`; množství 0 nebo vyřazení = „ne"); řádek **Zaměření
  strojovna** krycího listu OCK je odvozený taky (`odvozene` v
  `KRYCI_SEKCE`, jen ke čtení, dřívější ruční „Ano" se ohlásí jako
  neplatné; zamčená varianta drží, co se odeslalo).
- **B2 — po stěnách není atyp:** `standardVyhodnot` už nehlásí režim po
  stěnách jako mimo standard; posuzuje se stejně jako jednotné opláštění.
  Automaticky zaškrtnutý ATYP uklidí `standardAtypUklid`; ručně
  zaškrtnutý ATYP ani odeslané nabídky se nemění.
- **B3 — zdvih nejvýš 99 m (K17-N91):** `KONTROLY_ZDVIH_MAX_M = 99`
  v pravidle „rozmery" (zábrana), pole Zdvih má max 99 a upozornění;
  hodnota se neořezává. Server beze změny (odmítnutí by zastavilo
  ukládání rozpracované zakázky).

**Nálezy 18. kola**
- **K18-N92:** šablona PROJ v4 (`nastroje/vyrob_sablony.js --proj-v4`)
  má pod seznamem geodetických prací cenovou tabulku v bloku
  `{{CENA_GEODET_ZAC}}…{{CENA_GEODET_KON}}` se symbolem
  `{{PROJ_CENA_GEODET_BLOK}}` (bez geodetu blok zmizí). Kontrola
  **cenaWordProj**: nabízená činnost s cenou, pro kterou šablona nemá
  symbol → varování.
- **K18-N93:** záruka v cizojazyčné online nabídce OCK jde přes překlad
  („Warranty 60 months").
- **K18-N94 + měsíční fakturace (#367 etapa A část 1):** nabídka OCK
  tiskne platební kalendář z krycího listu — splátka s 0 % se vynechá
  a doklady se přečíslují, způsob fakturace „Měsíční" dá větu
  „Fakturace probíhá měsíčně podle skutečně provedených prací." místo
  50/40/10 (`kryciPlatebniKalendar`, `{{PODM_PLATEBNI_KALENDAR}}`,
  `{{PODM_FAKTURACE_MESICNE}}`, `rozvinRadkyZaRadek` v docxgen). Umí to
  šablona **CN v14** (`--cn-v14`, 112 symbolů); se starší šablonou
  varuje kontrola **platbyWordOck**. Odeslaná varianta bez značky
  `pravidlaPlateb` tiskne věty v13 jako dřív.
- **K18-N95:** úvod a termíny nabídky PROJ v EN/DE/FR přeložené
  (23 hesel slovníku, návrh ke kontrole); mutace šablony PROJ v4 bez
  napůl českých řádků.
- **K18-N96:** kontrola **dodatekCesky** — dodatkový text z ceníku, který
  slovník nepřeloží, v cizojazyčné nabídce → varování s výčtem položek.
- **K18-N97:** materiál opláštění po stěnách vyjmenuje specifikace
  i nabídka se stěnami („Sklo VSG 4.4.1 (stěna A); Cetris (stěny B, D)…").

**Šablony (mimo repozitář, předány J. V.):** Sablona_NABIDKA_CN_v14.docx
a Sablona_NABIDKA_PROJ_v4.docx, obě s mutacemi EN/DE/FR.

**Příručka:** světlíky u dveří, nadsvětlík „zajistí stavba", po stěnách
není atyp, platební podmínky OCK, 3D zaměření a Zaměření strojovna;
`podklady/OBRAZOVKA_OPLASTENI.md` opravený.

**Zjištěno, neopraveno (#377, čeká na J. V.):** zábrany z kontroly
(rozmery včetně stropu zdvihu, profilNeznamy, zapornaPolozka, cenaNula…)
neblokují tlačítka dokumentů — `dokumentZabrana()` hlídá jen ukázkový
ceník a plán plateb PROJ.

Testy (pojistka proti prázdnému testu, podrobně v commitech větví):
test_svetliky_boky 19/88 → 107/0, test_platby_ock 11/47 → 77/0,
test_k18_nalezy (oddíly N92–N97) vše selhávalo → 71/0,
test_sablona_proj_v4 25/12 → 40/0, test_specifikace_cena 57/14 → 71/0,
test_kryci 119/3 → 127/0 (dvě dávky), test_oplasteni_steny 26/11 → 37/0,
test_kontroly (31 pravidel), overit_oplasteni 64/7 → 71/0,
overit_specifikace_cena 17/6 → 25/0, overit_zadani_detail 39/3 → 53/0,
overit_sablona (sekce v14) → 102/0, overit_lista → 31 pravidel.
Mutace jádra 88 → 111 úseků (+2 B3, +3 platbyWordOck, +3 N92, +3 N96,
+12 #375), všechny nové chycené.

**Ověřeno celým kolem** (`nastroje/testovaci_kolo.sh`, nad d7e2f32): VŠE ZELENÉ
za 62 min 5 s — sady 207 prošlo, 0 selhalo, 1 přeskočeno (test.js); mutace
jádra 111 z 111; mutace serveru 207 z 207; statické kontroly 3 z 3. Po kole
strom čistý. Převedeno do `test-draft` (fast-forward), `test` zůstává na
v30.9.3 a `main` na v30.9.1.

---

## v30.9.3 — Q5: dřívější záloha se přepne na předvolbu sama; `main` = v30.9.1 (30. 9. 2026)

Větev `claude/etapa-b-q5-zaloha-automaticky` (z `test-draft` v30.9.2).
Rozhodnutí J. V. 30. 9. 2026 k otázkám etapy B: **Q5 — „zálohu přepni
automaticky"**; Q9 a Q10 potvrzeny; Q1, Q2, Q4, Q11 a Q12 bez námitky
(platí výchozí návrh); body revize a (brána v korunách) a b (server
nekontroluje tvar plánu ve variantě) „zatím OK"; **Q8 „ponechat"** —
firemní Standard po činnostech se dál mění převzetím splátek z krycího
listu otevřené zakázky (tlačítko v Nastavení), bez zvláštního editoru. Týž den na pokyn J. V. „pošli aktuální test do main": **`main`
fast-forward na `test`** (fde25ff, v30.9.1 — tag i release existují).

- **Dřívější záloha krycího listu PROJ** (uložená volba „Bez zálohy" /
  „Záloha 30 / 50 / 70 %") se u rozpracované zakázky, jejíž plán plateb
  ještě nemá předvolbu, přepne na předvolbu „Záloha X % + zbytek po
  předání" sama — do té doby ji nabízelo tlačítko. Líně jako ruční splátky
  (`planZalohaZeStarych` v `planPlatebVarianty`, bez zápisu do dat); první
  zápis do plánu převod zhmotní. Plán s vlastní předvolbou ani odeslaná
  nabídka z doby před plánem se nepřepínají; upravené splátky zůstanou.
  Vlastní znění, které předvolba neumí (třeba 40 %), se jen ohlásí.
  Tlačítko „Použít jako předvolbu" a `planKlpZalohaZeStare` zrušeny.
- Příručka: věta u hesla „Plán plateb".
- Testy (pojistka proti prázdnému testu): nové testy nad kódem bez úpravy
  selhaly — `test_plan_plateb_kryci` 6 z 65, `overit_plan_plateb` 2 z 47;
  po úpravě prošly. Mutace jádra +1 „dřívější záloha se nepřepne"
  (chycená, kotev 88).

**Ověřeno celým kolem** (`nastroje/testovaci_kolo.sh`, nad 8cb2534): VŠE ZELENÉ
za 71 min 53 s — sady 204 prošlo, 0 selhalo, 1 přeskočeno (test.js); mutace
jádra 88 z 88; mutace serveru 207 z 207; statické kontroly 3 z 3. Po kole
strom čistý. Převedeno do `test-draft` (fast-forward), `test` a `main`
zůstávají na v30.9.1.

---

## v30.9.2 — etapa B platebních podmínek: plán plateb projekce (30. 9. 2026)

Větev `claude/etapa-b-plan-plateb-v30.9.1` (z `test-draft` v30.9.1, pokyn
J. V. 30. 9. 2026 „pokračuj etapou B v nové větvi … výstup pošli zatím do
test-draft"). Roadmapa **#367** (etapa B hotová, etapa A zbývá) a **#366**
(bod P9.3 — dopočet plateb SoD PROJ). Rozhodnutí J. V. 29. 9. 2026: čtyři
předvolby, výchozí Standard po činnostech, splátky SoD PROJ se stejným
milníkem sečtené, šablona SoD PROJ se seznamem plateb jedním symbolem.
Plán plateb je JEDEN (krycí list PROJ); nabídka PROJ, tištěný krycí list,
smlouva o dílo PROJ a Nastavení → Firma ho jen čtou.

- **Jádro `src/plan_plateb.js`** (CORE za `zpracovatel.js`, i mezi jádry
  mutačního testu): katalog 14 milníků, předvolby Standard po činnostech
  (= dnešní procenta nabídky), Záloha + zbytek po předání (0/30/50/70 %),
  100 % po dokončení stupně, Vlastní; dopočet plateb smlouvy (procento ×
  cena činnosti po slevě, celé koruny, zaokrouhlení nese poslední splátka
  činnosti, stejný milník sečtený, ruční přepis, osiřelé přepisy); kontroly
  (100 % u činnosti, kladná procenta, známý milník, součet = cena díla);
  plán varianty (rozpracovaná → firemní plán, odeslaná → snímek, odeslaná
  bez snímku → jako dřív); snímek při prvním zamčení; převod starších
  ručních splátek; kontrola tvaru firemního plánu.
- **Nastavení → Smlouvy / Šablony → Plán plateb projekce** (administrátor):
  výchozí předvolba, záloha, Standard po činnostech (převzetím z otevřené
  zakázky — výchozí návrh Q8), milník „po předání", katalog milníků (text,
  přidat, odebrat jen nepoužitý), vady plánu. Zveřejňuje se s firemními
  údaji (`firmaKZverejneni`, kontrola tvaru na serveru i v prohlížeči).
- **Krycí list PROJ**: karta Plán plateb (předvolba, splátky nabízených
  činností — procento, milník z katalogu nebo vlastní text, ↑ ↓ ✕,
  + splátka, ↺ předvolba, součet 100 %, nedostatky) a v sekci „Smlouva
  o dílo — splátky" tabulka plateb (milník, složení, dopočet, ruční částka,
  ↺, součet proti ceně díla). Záloha, fakturace po stupních, způsob
  fakturace (nově z předvolby, Q10) a ruční splátky 1–8 zůstávají jen
  u odeslané nabídky z doby před plánem; tisk nese řádky „Plán plateb".
- **Nabídka PROJ** (online i Word): bloky „PLATEBNÍ PODMÍNKY …" jen
  nabízených činností z plánu (DPS a EZC zvlášť, nově i projednání
  a geodet); symboly `{{PROJ_PLATBY_<ČINNOST>}}` a `{{PROJ_PLATEBNI_PODMINKY}}`
  pro šablonu **PROJ v4** — vyrobí ji `node nastroje/vyrob_sablony.js
  --proj-v4 <podklady>` z PROJ v3 (i EN/DE/FR). Překlady nadpisů, řádků
  „Platba …" a vzor „N % z nabídkové ceny za …".
- **Smlouva o dílo PROJ**: `{{SODP_PLATEBNI_KALENDAR}}` — odstavec (odrážka)
  za každou platbu větou „Platba ve výši … + DPH proběhne …"; šablonu
  **SoD PROJ v2** vyrobí `node nastroje/vyrob_sablony.js --sod-proj
  <podklady>` ze stávající. Stará šablona s osmi pevnými platbami dostane
  `SODP_PLATBAn_KC` u plateb se stejným milníkem; plán s platbou, kterou
  neumí, smlouvu nevyrobí (s vysvětlením).
- **Zábrany** (J. V.: dokument nevznikne, odklepnout nejde): pravidla
  `planPlateb100` a `planPlatebSoucet`, varování `planPlatebWordProj`
  (šablona bez plánu a plán jiný než Standard); skutečná brána v
  `dokumentZabrana(typ)` pro nabídku PROJ (Word i náhled) a smlouvu o dílo
  PROJ. Pravidel kontroly 27.
- **Převod starších zakázek** (Q5): ruční splátky `sodpPlatba1–8` platí jako
  ruční částky plateb se stejným milníkem (nečitelná se ohlásí), dřívější
  záloha se nabídne tlačítkem jako předvolba; nic se nepřepisuje samo.
- Výpočet cen činností nabídky PROJ vyčleněn do `nabidkaProjCeny` (beze
  změny chování) — plán počítá z téže ceny po slevě jako nabídka.

**Výchozí návrhy použité do rozhodnutí J. V.** (podklad oddíl 5): Q1
projednání 100 % po předání vyjádření OPP HMP; Q2 geodet 100 % po předání
zaměření; Q4 celé koruny, poslední splátka dorovná; Q5 starší zálohu
nepřepínat, nabídnout; Q8 Standard převzetím z otevřené zakázky; Q10
způsob fakturace z předvolby; Q11 řádek smlouvy větou dřívější šablony;
Q12 řádky „Platba … / N % z nabídkové ceny za …".

**Testy (pojistka proti prázdnému testu — každý doložen selháním před
změnou ve zprávách commitů):** `src/test_plan_plateb.js` 65,
`src/test_plan_plateb_kryci.js` 41, `src/test_plan_plateb_sod.js` 24,
`src/test_sablona_proj_v4.js` 20, `src/test_firma.js` +8,
`netlify/test_funkce.mjs` +2, `overit_plan_plateb.mjs` 40 (prohlížeč),
`overit_sod.mjs` (SoD PROJ z nové šablony), upravené `test_kontroly`,
`test_kryci_proj_model`, `test_nabidka_proj`, `overit_lista` (27 pravidel).
Mutace jádra +5, serveru +1 — chycené všechny (mutace „neoceněná činnost"
byla nejdřív NECHYCENÁ, doplněn cílený test).

**Revize před sloučením (30. 9. 2026).** Dvě nezávislé revize celé etapy
(výpočet a dokumenty; obrazovky, zámek a ukládání) — obě vážné vady našly
obě. Opraveno v 843ff63, verze zůstává v30.9.2 (sestavení f4094a5 nikam
neodešlo):
- **Snímek plánu u klonu a po odemčení** (blokující): snímek se bere při
  každém prvním zamčení. Klon odeslané varianty i varianta odemčená
  správcem nesly snímek předlohy — zamčené pak tiskly a smlouvu dopočítaly
  z cizího plánu a činnost navíc zablokovala zábrana natrvalo.
- **Brána dokumentu hlídá variantu, ze které dokument vzniká** (závažná):
  Word nabídky PROJ i smlouva po odpovědi „Ne" vznikají z řídící varianty;
  brána kontrolovala otevřenou (vadnou řídící pustila, zdravou zastavila
  kvůli jiné). Plán, který nejde spočítat, dokument zastaví.
- menší: převod dřívější zálohy pozná uložené „Záloha 30 %" (tlačítko jen
  u 0/30/50/70 %, před zahozením upravených splátek se zeptá); zamčená
  varianta pod firemním Standardem se nehlásí „upraveno"; varování
  `planPlatebWordProj` srovnává se Standardem z kódu (co tiskne šablona
  v2/v3 — firemní Standard i přepsaný text milníku varují); symboly
  `{{PODM_…}}` nabídky PROJ jen z viditelných polí (skrytá záloha a
  fakturace po stupních se neplní, způsob fakturace z předvolby); smlouva
  starší odeslané nabídky s novou šablonou dostane seznam plateb z ručních
  splátek a prázdný seznam symbol nesmaže; poškozený snímek ani firemní
  plán nic neshodí (pole splátek oříznuté na 10, Nastavení s vysvětlením
  a „Vrátit výchozí"); odebrání nepoužitého milníku z katalogu se zeptá.
Nové testy napsané před opravou nad f4094a5 selhaly (`test_plan_plateb_kryci`
10 z 56, `test_plan_plateb_sod` 5 z 30, `overit_plan_plateb` 8 z 49, nový test
v `test_kryci_proj_model`), po opravě prošly; mutace jádra +2 (kotev 87).

**Ověřeno celým kolem** (`nastroje/testovaci_kolo.sh`): nad f4094a5 (před
revizí) VŠE ZELENÉ za 70 min 40 s — sady 204 prošlo, 0 selhalo,
1 přeskočeno (test.js — shoda s Excelem není v exportu); mutace jádra 85
z 85; mutace serveru 207 z 207; statické kontroly 3 z 3. Nad 843ff63
(s opravami revize) VŠE ZELENÉ za 72 min 17 s — sady 204 prošlo, 0 selhalo,
1 přeskočeno; mutace jádra 87 z 87; mutace serveru 207 z 207; statické
kontroly 3 z 3. Po kole strom čistý, `if (false)` mimo zadání mutací a testy
nikde. Větev převedena do `test-draft` (fast-forward), `test` beze změny.

---

## v30.9.1 — sloučení do test-draft: opravy šesti nálezů 21. kola (B111, B96, B112, B97, B98, B99) (30. 9. 2026)

Na pokyn J. V. 30. 9. 2026 („pushni novinky do testu“) sloučena do
`test-draft` větev `claude/oprava-sesti-nalezu-v29.9.1` (hlava 148e1c4,
roadmapa **#373**) a výsledek převeden do `test`. Větev vznikla nad 9a48ee8
(v29.9.1 ve větvi `claude/pensive-curie-s6yzs3`, jen předávka — kód jako
v26.9.1), tedy před sloučením v29.9.4; její opravy nesly vlastní čísla
v29.9.2–v29.9.7, která se kryjí s čísly v `test-draft`. Záznamy větve jsou
proto níže jako podkapitoly s číslem „ve větvi“. Tag `v30.9.1`.
Rozpracovaná etapa B platebních podmínek (`claude/etapa-b-plan-plateb-proj`,
v29.9.5 ve větvi) zůstává ve své větvi, dokud nebude hotová.

**Při sloučení:**
- `netlify/lib/zakazka_kontrola.mjs` (sloučeno bez konfliktu, ověřeno
  čtením): kontroly B111 (záporné), B96 (zaokrouhlení) a B112 (ceník
  a přepisy) stojí za kontrolou typů polí a před kontrolou neznámého rozměru
  profilu (#372); obnova ze souboru (B98) a razítko `upravilJmeno` (P7) vedle
  sebe beze změny.
- Pravidel kontroly je 24 (23 z `test-draft` + `zapornaPolozka`), zábrany
  v pořadí rozmery, profilNeznamy, zapornaPolozka, cenaNula, sleva,
  slevaProj, ukazkovyCenik (`src/test_kontroly.js`, `overit_lista.mjs`).
- `netlify/test_obnova.mjs`: bloky #372 a B98 nesly stejná čísla zakázek
  (0790–0794, sdílená databáze sady) — B98 přečíslován na 0800–0804.
- `src/docxgen.js` exportuje `docxObsahZkontroluj` (B99) i
  `odstranPrazdneBloky` / `docxZnackyBloku` (P8A); sady mutací serveru nesou
  `test_rejstrik.mjs` i `test_zaporne.mjs`.
- Roadmapa: #373 hotovo, #374 (zbývající cesty třídy „koncová cena“) čeká;
  čísla z větve jsou v `test-draft` volná, nic se nepřečíslovalo.

**Ověřeno celým kolem** `nastroje/testovaci_kolo.sh` 30. 9. 2026 nad
sloučeným stavem (commit 6ee8e83): VŠE ZELENÉ (69 min 50 s) — kontrola
verze + sestavení ✓; sady 199 prošlo, 0 selhalo, 1 přeskočeno z 200
(test.js — shoda s Excelem není v exportu pro GitHub; overit_manual.mjs
a overit_sod.mjs běžely s podklady přes KNG_PODKLADY); mutace jádra
chycených 80 z 80; mutace serveru 206 z 206 (192 z `test-draft` + 14
z větve oprav); statické kontroly 3 z 3. Šablony pro harnessy: CN v13
(+EN/DE/FR) a PROJ v3.

### B99: šablony Wordu bez maker, vložených objektů a vnějších vztahů (ve větvi v29.9.7, 29. 9. 2026)

Šestý ze šesti nálezů 21. kola (větev `claude/oprava-sesti-nalezu-v29.9.1`).
Roadmapa #373.

**Nález B99 (střední, integrita dokumentů).** Server ověřil jen začátek ZIPu
(„UEsDB"), průvodce text, jazyk, symboly a strukturu XML; generátor
i překlad kopírují zbytek ZIPu beze změny. Syntetická šablona s
`word/_rels/settings.xml.rels` → `attachedTemplate`
`https://example.invalid/x.dotm` (`TargetMode="External"`) prošla
zveřejněním (200) i kontrolami průvodce a generátor ji přenesl do
vygenerované nabídky — EN nabídka by si u zákazníka stáhla cizí šablonu
s makry.

- **Nový modul `src/sablona_obsah.js`** (CORE v `build.py` hned za
  `sablony_online.js`, na serveru v `jadro_moduly.cjs` ve stejném pořadí):
  `sablonaObsahVadyZipu()` nad rozbaleným ZIPem, `sablonaObsahVady()` pro
  ArrayBuffer / base64. Odmítá vnější vztahy kromě hypertextových odkazů
  **http(s) a mailto** (mailto nese dnešní šablona PROJ — bez něj by
  neprošla; odkaz Word sám nestahuje), typy vztahů attachedTemplate,
  oleObject, package, aFChunk, vbaProject, frame, subDocument, části
  `word/embeddings/*`, `vbaProject*.bin`, ActiveX, typ obsahu macroEnabled
  a pole INCLUDETEXT, INCLUDEPICTURE, DDE, DDEAUTO (i rozdělená do běhů).
- Volá ho **server** při zveřejnění (`/api/sablony` → 400 s českou hláškou,
  co vadí; nečitelný ZIP je taky vada), **průvodce** (`sablKontrolaSouboru`,
  i „Nahrát vlastní verzi") a **generátor i překlad** (`docxVyplnSablonu`,
  `docxPrelozSablonu` — obrana do hloubky: odmítnout, ne tiše vyhodit).
- Dnešní firemní šablony (CN v13 + EN/DE/FR, CN v11, PROJ v2_opravena i v3,
  SoD realizace a projekce, plná moc) kontrolou projdou.
- Serverové sady posílaly jako šablonu jen řetězec „UEsDB…" — teď skutečný
  minimální .docx z generátoru (`test_sablony`, `test_funkce`, řádek matice
  v `test_prava`).

**Testy (pojistka proti prázdnému testu):** `src/test_sablona_obsah.js`
(nová, 27 kontrol; před opravou 1 prošlo / 1 selhalo — modul neexistoval,
s modulem bez zapojení 25 / 2), `netlify/test_sablony.mjs` (+3; před
opravou 19 / 3 — zveřejnění s attachedTemplate 200 → 22 / 0). Mutace
serveru +1 („kontrola obsahu šablony se na serveru nevolá") — chycená.
Harnessy s firemními šablonami: overit_sablona 60, overit_sablony_online
53, overit_sod 25, overit_nabidka_proj_word 51 — vše OK.

### B98: obnova ze souboru nepřebírá razítka zámku a odemčení (ve větvi v29.9.6, 29. 9. 2026)

Pátý ze šesti nálezů 21. kola (větev `claude/oprava-sesti-nalezu-v29.9.1`).
Roadmapa #373.

**Nález B98 (střední) — podvržený doklad na jméno jiného správce.** Obnova
ze SOUBORU zálohy převzala (a) razítko ověření nového zámku — zmrazený
výsledek se `zakladCena = 1` a razítkem „shoda" na hlavního správce se
zapsal jako shoda, ačkoli běžné uložení dá „nesouhlasi"; (b) odemčení
odeslané nabídky s razítkem na hlavního správce a libovolným datem. Soubor
jde upravit v editoru — přesně hrozba, kvůli které B27 zakázal obnovu účtů
a podpisů ze souboru.

- `netlify/functions/obnova.mjs` předává `zeSouboru` (zdroj = nahraný
  soubor, i po dávkách).
- `netlify/lib/zakazka_kontrola.mjs`: ze souboru se ověření každého nového
  zámku spočítá **vždy znovu** (`zamekOvereni`); nesouhlas se zapíše jako
  „nesouhlasi" a náhled obnovy ho ukáže u zakázky (`upozorneni`).
  **Odemčení, které v databázi není** (i u zakázky, která v databázi vůbec
  není), zakázku přeskočí s důvodem — výchozí návrh J. V.
- Obnova z **otisku** (serverová záloha, klient ji upravit nemůže) přebírá
  razítka dál, jak byla. Jedna kontrola pro uložení i obnovu (B72/P4) platí
  dál; kotva mutace P4 „obnova nedoplní ověření" přešla na nový blok.

**Testy (pojistka proti prázdnému testu):** `netlify/test_obnova.mjs`
oddíl „B98" (8 kontrol; před opravou 160 OK / 6 FAIL → 166 / 0; dvě kontroly
obnovy z otisku procházejí před i po — hlídají, že se nezměnila). Mutace
serveru +2 („obnova nechá ověření ze souboru", „obnova převezme odemčení
ze souboru") — chycené 2 z 2; mutace P4 ×5 dál chycené.

### B97: e-mailový klíč brzdy přihlášení už nezasáhne počítadlo adresy (ve větvi v29.9.5, 29. 9. 2026)

Čtvrtý ze šesti nálezů 21. kola (větev `claude/oprava-sesti-nalezu-v29.9.1`).
Roadmapa #373, #345. Vážnost střední (výchozí návrh, čeká na potvrzení J. V.).

**Nález B97 — anonym zablokoval přihlášení celé cizí adrese.** Počítadlo
e-mailu (klíč = e-mail malými písmeny) a počítadlo adresy (`ip:<adresa>`,
`ip6:<prefix>::/64`) ležela v témže úložišti `pokusy` bez předpony. 61×
„přihlášení" s e-mailem `ip:198.51.100.55` z jiné adresy zvedlo počítadlo
adresy oběti a ta dostala 429 i se správným heslem (od B75 se limit adresy
rozhoduje před ověřením hesla); totéž „Změnit moje heslo".

- `netlify/lib/sdilene.mjs`: e-mailový klíč nese předponu **`e:`**, funkce
  nad syrovým klíčem (`pokusyStavKlic`, `pokusyNeuspechKlic`,
  `pokusyResetKlic`, `pokusyUber`) a e-mailové (`pokusyStav`,
  `pokusyNeuspech`, `pokusyReset`) jsou oddělené. Migrace není potřeba —
  počítadla žijí čtvrt hodiny.
- `pokusyZacatek`: e-mail neplatného tvaru (`emailPlatny`) žádné e-mailové
  počítadlo nezakládá ani nezvedá; počítadlo adresy se započítá vždy.
  Odpověď stejná 401 jako u špatného hesla. Platí pro přihlášení
  i `mojeheslo`.
- Oprava B75 (429 před scryptem, IPv6 po /64, cizí úspěch nenuluje) platí
  dál; kotva mutace B75 „úspěch nuluje i adresu" přešla na
  `pokusyResetKlic`, aby dál zkoušela totéž.

**Testy (pojistka proti prázdnému testu):** `netlify/test_prihlaseni.mjs`
oddíl „B97" (7 kontrol; před opravou 45 prošlo / 5 selhalo → 50 / 0).
Mutace serveru +2 („e-mailový klíč bez předpony", „neplatný e-mail zvedá
e-mailové počítadlo") — chycené 2 z 2; mutace B75 ×3 dál chycené.

### B112: ceník varianty a skryté přepisy podle role hlídá server (ve větvi v29.9.4, 29. 9. 2026)

Třetí ze šesti nálezů 21. kola (větev `claude/oprava-sesti-nalezu-v29.9.1`),
zápisová strana B88. Roadmapa #373, #345, nová #374 (zbývající cesty třídy).

**Vysoký nález B112 — obchodník ručním požadavkem snížil cenu nabídky o
25–42 % bez schválení.** Přirážka varianty 0,20 → −0,10: OCK 980 000 →
735 000 Kč (−25 %); přirážka PROJ −0,30: 271 200 → 158 200 Kč (−41,7 %);
cena profilů 100 → 1 Kč/kg: −14,2 %; přepis množství hlavních položek
a vlastní % sekce PROJ −50 — vše 200. V prohlížeči `set('C.marze', -0.1)`
z konzole a běžné uložení → uloženo. Ceník a přepisy hlídala jen matice
zobrazení v UI.

- **Server:** `uloCenikProblemy()` v `src/uloziste.js` (přes
  `uloProVarianty()`), volaná hned za kontrolou B96, odmítnutí **403**
  „Ceník varianty smí měnit jen administrátor nebo role, které to povoluje
  matice zobrazení …". Administrátor smí vždy; ostatním rozhoduje matice
  uložená na serveru (`program/zobrazeni`, jinak výchozí): bez `tab.cenik`
  / `tab.cenikproj` musí každá hodnota ceníku OCK / PROJ být z uložené verze
  téže varianty, ze zveřejněného ceníku (platná i dřívější verze, složená
  pro řadu varianty, po týchž migracích jako import) nebo z jiné uložené
  varianty (klon); přirážka se uvolní právem `pole.prirazka`. Porovnává se
  po položkách — přepočet jen vybraných položek je běžná práce. Dodatkové
  texty (popisy) a sazba DPH se nehlídají. Přepisy (`mnozstviPrepis`,
  `cenyPrepis`, PROJ `prirazkaPct`, `sazbaPrepis`, `cenaPrepis`) smí měnit
  jen role s právem `sloupce.naklad` — v UI se zadávají jen ve sloupcích,
  které to právo ukazuje (i ruční množství příplatků). Varianta zamčená
  v uložené verzi se přeskakuje; bez zveřejněného ceníku se ceník nehlídá.
- `netlify/functions/zakazky.mjs` čte pro kontrolu matici zobrazení (jen
  u neadministrátora) a předává zveřejněné ceníky.
- **Testy upravené kvůli realistickým datům:** fixtury `test_prava.mjs`
  (`zakazkaCislo`, `zakazkaSCeny`) nesou ceník jako aplikace po přihlášení
  — platný zveřejněný; B26 (tvar `kid` trvalé položky) a očista značek
  ceníku v `test_funkce.mjs` ukládají pod administrátorem (trvalou položku
  i vlastní ceník varianty zakládá jen on).

**Testy (pojistka proti prázdnému testu):** `netlify/test_prava.mjs` oddíl
„B112" (28 kontrol; před opravou 608 prošlo / 15 selhalo → 623 / 0 —
všechny útoky i hranice rolí dnes 200), `overit_cenik_prava.mjs` (nový
harness, 6 kontrol; před opravou 4 / 2 — podvrh uložen, cena 735 000 Kč).
Mutace serveru +4 („ceník varianty se nehlídá", „přepis množství se
nehlídá", „matice se na serveru nečte", „zveřejněný ceník se nebere za
kandidáta") — chycené 4 z 4.

### B96: krok obchodního zaokrouhlení hlídá server (ve větvi v29.9.3, 29. 9. 2026)

Druhý ze šesti nálezů 21. kola (větev `claude/oprava-sesti-nalezu-v29.9.1`).
Roadmapa #373, #38.

**Vysoký nález B96 — obchodník krokem zaokrouhlení snížil cenu nabídky
skoro o polovinu bez schválení.** Varianta bez slevy s `zaokr = { krok:
⌊z/2⌋+1, smer: 'dolu' }`: cena OCK 980 000 → 490 001 Kč (marže −66 %),
uložení 200, nový zámek dostal „shoda" (zaokrouhlení do výsledku jádra
nevstupuje), rejstřík schvalování nic. Výčet `ZAOKR_KROKY`/`ZAOKR_SMERY`
platil jen pro `<select>`; `zaokrSetKrok(490001)` z konzole prošel.

- **Server:** `uloZaokrProblemy()` v `src/uloziste.js` (přes společnou
  `uloProVarianty()`), volaná hned za kontrolou B111. `data.zaokr`
  i `data.zaokrProj` musí být objekt s krokem z výčtu (číslo i číslo jako
  text) a směrem z výčtu; chybějící nastavení se toleruje, nic se
  nepřevádí. Odmítnutí 400 „… obchodní zaokrouhlení mimo nabídku (varianta
  X: zaokr.krok) …". Varianta zamčená v uložené verzi se přeskakuje.
  Sémantika `zaokrKrok` v jádře beze změny (princip dokladu).
- **UI:** `zaokrSetKrok`, `zaokrProjSetKrok`, `zaokrSetSmer`,
  `zaokrProjSetSmer` přijmou jen hodnoty z výčtu (jinak hláška); uložená
  hodnota mimo výčet se v `<select>` ukáže jako „mimo nabídku — nepovolené"
  místo zavádějícího „bez zaokrouhlení".
- **Detekce:** `nastroje/detekce_zneuziti.mjs` hledá i krok/směr mimo výčet
  (i v zamčených variantách).
- **Bod 4 (marže z koncové ceny i bez slevy)** jen jako návrh do
  `BEZPECNOST_MEZE.md` a `PREDAVKA.md` — nerealizováno, čeká na J. V.
- `overit_zaokrouhleni.mjs` zkoušel oddělení OCK/PROJ krokem 100 000 Kč
  (mimo výčet) — přepnuto na 10 000 Kč; zámek se zkouší krokem z výčtu.

**Testy (pojistka proti prázdnému testu):** `netlify/test_prava.mjs` oddíl
„B96" (13 kontrol; před opravou 587 prošlo / 7 selhalo → 595 / 0, kontrola
detekčního skriptu přibyla po opravě), `src/test_uloziste.js` (+11; před
opravou 161 / 1 — funkce neexistovala), `overit_zaokrouhleni.mjs` (+4; před
opravou 12 OK / 4 FAIL → 16 / 0). Mutace serveru +2 („kontrola zaokrouhlení
se nevolá", „výčet kroků se nekontroluje") — chycené; sdílenou mutaci
přeskakování zamčené varianty chytá nově i `test_prava`.

### B111: záporná vlastní položka, množství ani hodiny neprojdou (ve větvi v29.9.2, 29. 9. 2026)

Větev `claude/oprava-sesti-nalezu-v29.9.1` (z v29.9.1 = 9a48ee8), první ze
šesti nálezů 21. kola. Roadmapa #373 (nová), #33.

**Vysoký nález B111 — obchodník v běžném UI snížil cenu nabídky bez
schválení.** „+ přidat položku" s cenou −302 167 Kč: cena OCK 980 000 →
617 000 Kč (−37 %), PROJ „+ přidat fixní položku" −90 400 Kč: 271 200 →
162 720 Kč (−40 %); uložení 200, žádná lišta, rejstřík schvalování nic.
Záporná položka sníží vykázaný náklad i cenu stejným poměrem, takže marže
vypadala zdravě (B71 ji nepozná) a v dokumentu po ní nezůstala stopa.

- **Server (hranice):** nová `uloZaporneProblemy()` v `src/uloziste.js`,
  volaná v `zakazkaServerKontrola` hned za `uloTypyProblemy` (uložení
  i obnova, B72/P4). Odmítne 400 „Zakázka nese zápornou částku nebo
  množství (varianta X: <cesta>)" u ceny a množství vlastních položek OCK
  (`vlastniPolozky.<sekce>[]`, `volitelneVlastni[]`, `priplatkyVlastni[]`,
  i typ polí), u přepisů `mnozstviPrepis`/`cenyPrepis`, hodin N56 (dosud
  jen v UI) a u PROJ `cena`, `hodiny`, `rezerva`, `cenaPrepis`,
  `sazbaPrepis`. Výjimku nemá nikdo, ani administrátor (výchozí návrh,
  čeká na potvrzení J. V.). Varianta zamčená už v uložené verzi se
  přeskakuje (doklad) — společná pomocná `uloProVarianty()` pro B111, B96
  a B112.
- **UI:** `min="0"` u polí vlastních položek, příplatků a přepisů OCK
  i PROJ; `zaporneOdmitni()` v `vlastniSet`, `priplatekVlastniSet`,
  `mnozstviSet`, `cenaSet`, `pjPrepis` a `HODINY_BEZ_ZAPORU` rozšířené
  o `polozky.N.cena` — hláška „Částka ani množství nemohou být záporné.
  Snížení ceny zadejte jako slevu — ta jde přes schvalování."
- **Odmítnutí serveru je vidět u tlačítka „Uložit zakázku"** — dosud se
  „Neuloženo online: …" psalo jen do panelu Databáze.
- **Kontroly:** nové pravidlo `zapornaPolozka` (zábrana) pro už uložené
  zakázky — dokument nevznikne, dokud se položka neopraví.
- **Detekce dřívějšího zneužití:** `nastroje/detekce_zneuziti.mjs
  <zaloha.json>` (jen čte; spustí J. V.) vypíše varianty se zápornou
  položkou, množstvím nebo hodinami, i zamčené.

**Testy (pojistka proti prázdnému testu):** `netlify/test_zaporne.mjs`
(nová, 24 kontrol; proti kódu před opravou 3 OK / 19 FAIL — dvě kontroly
detekčního skriptu přibyly po opravě), `overit_zaporne.mjs` (nový harness,
15 kontrol; před opravou 5 prošlo / 10 selhalo), `src/test_kontroly.js`
(+7; před opravou 8 selhalo včetně počtu pravidel). Mutace serveru +3
(„záporná položka projde", „záporné číslo se nepozná", „zamčená varianta se
nepřeskakuje") — chycené 3 z 3.

---

## v29.9.4 — sloučení do test-draft: testovací sekvence A1–A5 (#371) a neznámý rozměr profilu (#372) (29. 9. 2026)

Na pokyn J. V. 29. 9. 2026 sloučeny do `test-draft` větve
`claude/pensive-curie-s6yzs3` (v26.9.1 — testovací sekvence A1–A5 a opravy
B72/P4, B75–B78, N43 na serveru, záznam níže) a `claude/stoic-cerf-j915ax`
(oprava #372, ve větvi v29.9.1 — záznam následuje). Tag `v29.9.4`.

**Při sloučení:**
- Roadmapa: položky z větví přečíslovány — #364 → **#371**, #365 → **#372**
  (v `test-draft` jsou #364 a #365 jiné úkoly); odkazy „#365" v kódu,
  testech a názvech mutací opraveny na #372.
- Razítko „kdo naposledy uložil" jménem (`upravilJmeno`, P7 z v25.9.7) se
  s ostatními pojistkami uložení přestěhovalo do společné
  `netlify/lib/zakazka_kontrola.mjs` (jen při uložení; obnova nechá razítko
  ze zálohy); mutace P7 přesměrována tamtéž.
- Pravidel kontroly je 23 (22 z `test-draft` + `profilNeznamy`); sady mutací
  serveru nesou i `test_rejstrik.mjs`; mutací jádra 80, serveru 192.

**Ověřeno celým kolem** `nastroje/testovaci_kolo.sh` 29. 9. 2026:
VŠE ZELENÉ (47 min 2 s) — kontrola verze + sestavení ✓; sady 193 prošlo,
0 selhalo, 3 přeskočeno z 196 (test.js — shoda s Excelem není v exportu
pro GitHub; overit_manual.mjs a overit_sod.mjs — firemní podklad mimo
repozitář); mutace jádra chycených 80 z 80; mutace serveru 192 z 192;
statické kontroly 3 z 3. Šablony pro harnessy: CN v13 (+EN/DE/FR)
a PROJ v3 přes KNG_PODKLADY.

### #372 — zakázka s neznámým rozměrem profilu jde otevřít

Roadmapa #372 hotovo (nález A2-1 z 26. 9. 2026). Větev
`claude/stoic-cerf-j915ax` nad `claude/pensive-curie-s6yzs3` (v26.9.1);
rozsah jen #372, N46 se neopravuje. **Pravidlo 0:** nález trval —
`vypocet()` padal na „Neznámá dimenze profilu: 999x999" / „Dimenze 80x80
nemá tloušťku 99 mm", `ui/kalk_ock.js` sám na `JEKLY[p.dim].kg`
(`renderInputs` i `zkontrolujTl`) a server takovou zakázku uložil
i obnovil — pak se nikomu neotevřela.

**Opraveno:**
- **Výpočet nespadne, ale chybu nezamlčí.** `jekl()` v `src/engine.js`
  u rozměru mimo katalog jeklů (nebo tloušťky, kterou rozměr nemá) dosadí
  nulovou hmotnost i plochu a profil zapíše do `vysledek.profily.nezname`
  („sloupek: 999x999 / 4 mm"). Seznam dává nová `profilyNezname(zadani,
  jekly)`; lemování jen u exteriérové šachty (interiérová ho nepočítá).
  Platná data se nezměnila ani o korunu — otisky výsledku výchozího
  zadání (interiér i exteriér, Model 1 i 2) jsou stejné jako před změnou.
- **Kontrola `profilNeznamy` = ZÁBRANA** (`src/kontroly.js`,
  `zabranaMozna`): „Rozměr profilu … není v katalogu jeklů — vyberte
  platný. Dokument nevznikne, dokud se to neopraví." Cena s nulovým
  profilem se tak nikdy nevytiskne. Pravidel je 20.
- **Zadání šachty ukáže pravdu** (`src/ui/kalk_ock.js`): ve výběru navíc
  zvýrazněná volba „neznámý rozměr: 999x999" (u tloušťky „neznámá: 99")
  a štítek „mimo katalog"; ostatní volby jsou platné rozměry. Po výběru
  platného rozměru `zkontrolujTl()` dosadí platnou tloušťku jako dřív,
  u neznámého nic nemění a nepadá.
- **Server odmítne nová špatná data, stará nezablokuje**
  (`netlify/lib/zakazka_kontrola.mjs`, uložení i obnova): neznámý rozměr
  nebo tloušťka v NEUZAMČENÉ variantě → 400 „… rozměr profilu není
  v katalogu jeklů (CN … — sloupek: 999x999 / 4 mm). Vyberte v zadání
  šachty platný rozměr"; obnova zakázku přeskočí s důvodem. Uzamčená
  (odeslaná) varianta se nemění, proto se nekontroluje. Katalog je týž
  `JEKLY` z `jadro()`, seznam dává táž funkce jádra.

**Testy — každý doložen selháním před opravou (ve zprávě commitu):**
- nová sada `src/test_profil_neznamy.js` (22 testů; bez opravy 5 prošlo,
  14 selhalo — prošly jen otisky platných dat), `src/test_kontroly.js`
  (bez opravy 2 selhání) a `overit_lista.mjs` (20 pravidel);
- `overit_xss.mjs` (A2) otravuje nově i `dim` a `tl` — komentář o nálezu
  A2-1 smazán; bez opravy UI 4 ✕ „vykreslení nespadlo" (`reading 'kg'`),
  teď 207 OK;
- nový harness `overit_profil_neznamy.mjs` (10 kontrol v prohlížeči; bez
  opravy UI 5 ✕);
- `netlify/test_obnova.mjs` — blok #372 (bez opravy 4 selhání, teď 165 OK);
- mutace: jádro +4 (`JADRA` nově i `kontroly.js` — zábrana je jediné, co
  brání vytisknout nulový profil), server +2 (neznámý rozměr se
  nekontroluje; kontroluje se i odeslaná varianta). `--kontrola`: jádro
  80, server 189 úseků, každý právě jednou.

**Ověřeno celým kolem ve větvi** `nastroje/testovaci_kolo.sh` 29. 9. 2026:
VŠE ZELENÉ (62 min 51 s) — kontrola verze + sestavení ✓; sady 187 prošlo,
0 selhalo, 3 přeskočeno z 190 (test.js — shoda s Excelem není v exportu
pro GitHub; overit_manual.mjs a overit_sod.mjs — firemní podklad mimo
repozitář, KNG_PODKLADY); mutace jádra chycených 80 z 80 (4 nové); mutace
serveru 189 z 189 (2 nové); statické kontroly 3 z 3.

---

## v29.9.3 — prázdné kapitoly ve Wordu, šablony CN v13 a PROJ v3, návrh platebních podmínek (29. 9. 2026)

Větev `test-draft`.

- **Prázdná kapitola zmizí z Wordu i s nadpisem (P8 varianta A, #365).**
  Generátor zná značky bloků: šablona obalí kapitolu odstavci
  `{{KAP_IV_ZAC}}` … `{{KAP_IV_KON}}` a když jsou všechny symboly uvnitř
  prázdné, zmizí celý blok (nadpis, rámeček, u VI. i věta o předávacím
  protokolu); jinak zmizí jen značky. Starší šablona bez značek se chová
  jako dřív — texty kontrol a Nastavení to teď říkají poctivě.
- **Šablona CN v13 (CZ/EN/DE/FR)** = v12 + značky kapitol IV., V., VI.
  a doložek + věty o dílčích daňových dokladech „(bez DPH)" (P10.4).
- **Šablona PROJ v3 (CZ/EN/DE/FR, #370)** = v2 + rekapitulace před
  „Vypracoval" (cena před slevou, sleva, CELKEM bez DPH — řádky slevy bez
  slevy zmizí) a blok vlastních položek `{{PROJ_POLOZKY_NAVIC}}` (zmizí,
  když žádné nejsou). Se šablonou v3 stojí činnosti ve Wordu za cenu před
  slevou jako v online nabídce (#364).
- Šablony vyrábí `nastroje/vyrob_sablony.js` z dodaných v12 / PROJ v2
  a jazykové mutace týmž překladem šablon jako aplikace; každý soubor
  ověří (platné XML, symboly shodné s češtinou, nic česky). **Soubory
  předány J. V. — nahrát v Nastavení → Šablony** (šablony nejsou
  v repozitáři).
- **Návrh platebních podmínek z krycího listu** (P10.3, P10.6, P9.1, P9.3)
  v `podklady/NAVRH_PLATEBNI_PODMINKY_2026-09-29.md` — čeká na odsouhlasení.

Testy: nová sada `src/test_bloky_sablony.js` 19 (bez opravy padá),
`overit_sablona` +10 (šablona v13: 83/83), `overit_nabidka_proj_word` +9
(šablona v3: 63/63); se staršími šablonami v12 / PROJ v2 dál 73/73 a 54/54.

---

## v29.9.2 — rozhodnutí J. V. k rozboru D: termín, smlouva, platební podmínky, PROJ u zahraničí (29. 9. 2026)

Větev `test-draft`. Podklad: tabulka rozhodnutí v `podklady/K16_ROZBOR_2026-09-25.md`.

- **Termín dodání v týdnech (P8b, #365).** Holé číslo termínu dostane
  jednotku: „12" → „12 týdnů", „cca 3" → „cca 3 týdny" (česky skloňované,
  po přičtení ATYP srovnané s novým číslem: „2 týdny" + 4 → „6 týdnů").
  Platí i pro ruční přepis v krycím listu. Termín s ATYP se tím dá přeložit
  celý (dřív „16 (vč. 4 týdnů za ATYP)" zůstalo v cizí nabídce česky).
- **Platnost 2 měsíce, splatnost z krycího listu (P10.1, P10.2, #367).**
  Náhled nabídky PROJ tiskne splatnost a platnost z krycího listu PROJ
  (přepis 45 dní dřív viděl jen Word). Náhradní platnost PROJ 2 měsíce
  (dřív 3), počet měsíců se skloňuje („5 měsíců", ne „5 měsíce"). Slovník
  zná lhůty „N měsíc/e/ů" a „N dní" obecně.
- **Způsob fakturace po milnících, nebo měsíční (P10.5).** Pole v krycím
  listu OCK je výběr, výchozí „Po milnících" (standard 50 / 40 / 10 nesou
  pole záloha, dílčí a konečná faktura). Dosavadní výchozí „Náš standard /
  měsíční" uložené v Nastavení se čte jako „Po milnících".
- **Záruka z krycího listu (P10.7).** Kapitola V. nabídky (online i Word)
  nese „Záruka: N měsíců" z krycího listu; věta o záruce z textu Firmy
  („5 let záruka na celé dílo.") se vynechá — krycí list má přednost.
- **Věty „(bez DPH)" ve slovníku (P10.4).** Obě věty o dílčích daňových
  dokladech ve znění „(bez DPH)" pro šablonu CN v13 (EN/DE/FR).
- **Smlouva o dílo realizace z krycího listu (P9.2, P9.4, #366).** Termín
  převzetí staveniště → `{{SOD_TERMIN_MONTAZ_OD}}`, konečné předání →
  `{{SOD_TERMIN_DOKONCENI}}`; nová sekce krycího listu OCK „Smlouva o dílo —
  podpisy a kopie" (firma v podpisové doložce, druhý podepisující, kopie
  faktur) se předvyplní z krycího listu PROJ. Nevyplněné zůstane ve Wordu
  `{{…}}` k doplnění.
- **Zámek drží i podmínky předvyplněné z Nastavení (P9.5).** Při prvním
  zamčení po tisku se předvyplněné hodnoty krycích listů OCK i PROJ opíšou
  do zakázky; dokud je varianta zamčená, platí ony, ne dnešní Nastavení.
  Server je uloží a zámek dál ověří jako shodný.
- **Projekci u zahraničí nerealizujeme (P11, #368).** Nová kontrola před
  nabídkou (varování): zahraniční ceník + oceněná projekce → vyřadit
  projekci, nebo vrátit tuzemský ceník. Dialog přepnutí ceníku říká totéž.
  Pravidel kontrol je 22.

Testy (každý bod bez opravy selže): nová sada `src/test_rozhodnuti_k16.js`
50, `test_sod` +7, `overit_online` +1 (zmrazené podmínky uloží server);
upravené `test_nabidka_kapitoly`, `test_standardy`, `test_kontroly`,
`overit_lista` na nové chování. Server ani jádro výpočtu se neměnily.

---

## v29.9.1 — nabídka PROJ se slevou sčítá rekapitulaci; rozhodnutí k rozboru D (29. 9. 2026)

Větev `test-draft`.

- **Nabídka PROJ se slevou: činnosti za cenu před slevou (#364).** Nález
  J. V. 29. 9. 2026: „DPZ a IČ by mělo být za cenu před slevou" a „chyba
  v součtu při udělení slevy". Rekapitulace vypisovala činnosti už po slevě
  (DPZ 70 100 + IČ 28 000) a pod nimi „Cena před slevou 114 100 − Sleva
  16 000 = CELKEM 98 100" — řádky se do ceny před slevou nesečetly. Online
  nabídka a Word se šablonou, která má řádek slevy (`{{PROJ_SLEVA_KC}}`),
  teď vypisují činnosti za cenu před slevou (tutéž jako bez slevy):
  činnosti → cena před slevou → sleva → CELKEM bez DPH. Šablona PROJ v2
  (bez řádku slevy) a smlouva o dílo PROJ nesou ceny po slevě jako dosud —
  jinak by součet v nich neodpovídal ceně, kterou zákazník platí. Karta
  nabídky PROJ v aplikaci ukazuje v rekapitulaci taky cenu před slevou
  a slevu. Ceny činností jsou zaokrouhlené obchodním zaokrouhlením PROJ
  (na stokoruny nahoru) stejně jako bez slevy — DPZ 81 510 Kč z kalkulace
  je v nabídce 81 600 Kč; sleva je rozdíl zaokrouhlených částek.
- **Rozhodnutí J. V. k rozboru D** jsou zapsaná na začátku
  `podklady/K16_ROZBOR_2026-09-25.md`; roadmapa #363 uzavřená, práce podle
  rozhodnutí v nových položkách #365–#370.

Testy: nová sada `src/test_proj_sleva_nabidka.js` 13 (bez opravy 6
selže), `overit_nabidky_dph` +5 (bez opravy nesedí součet).

---

## v26.9.1 — testovací sekvence z hloubkového testu (A1–A5) a opravy B72, B75–B78, N43 na serveru (26. 9. 2026)

Roadmapa #371 (nová), #342 hotovo, #345 z části. Zadání J. V. 25. 9. 2026
„testovací sekvence do repa": každý nález se nejdřív ověřil v aktuálním kódu
(Pravidlo 0), každý nový test má doloženo, že před opravou selže.

**Pravidlo 0 — už opravené dřív, přeskočeno:** B69, B70, B71, N47, N53, N54
(v25.9.4), B73, B74, N43 klient, N44 (v24.9.4), N45, N51 (v24.9.6), N56,
N57 (v24.9.7), N48, N49, N50, N52, N55 (v25.9.5). **N46 se neopravuje** bez
pokynu J. V. — fuzz rozdíl jen hlásí (INFO), „čeká na rozhodnutí J. V.".

**Opraveno:**
- **N43 na serveru — server migruje zakázku stejnými moduly jako prohlížeč.**
  `netlify/lib/jadro_moduly.cjs` neměl `kryci.js`, `kryci_proj.js`,
  `poznamky.js` a `protokol.js`; starší odeslaná zakázka se po otevření
  a uložení v prohlížeči (kde migrace doběhly) na serveru porovnala s
  nemigrovanou podobou a skončila 409 „data uzamčené varianty se změnila".
- **B72 / P4 — obnova ze zálohy prochází stejnými kontrolami jako uložení.**
  Nová `netlify/lib/zakazka_kontrola.mjs`: `zakazkaPrijmi()` +
  `zakazkaServerKontrola(stara, nova, relace, {rezim})` volají `/api/zakazky`
  i `obnova.mjs`. Obnova už nepustí slevu pod marží ani „schválenou"
  vymyšleným jménem, nepřepíše číslo odeslané nabídky, nezapíše značky
  ukázkových dat, doplní chybějící ověření zámku a nechá razítka i autora
  být. Sleva a marže se porovnávají proti migrované uložené podobě (jinak
  uložení zakázky z doby před 12. 8. razítkovalo slevu znovu).
- **B75–B78 — přihlášení jako celek.** Nad limitem adresy 429 PŘED ověřením
  hesla (scrypt se nepočítá); IPv6 po /64; úspěch cizího účtu počítadlo
  adresy nenuluje; `hesloVerze` při založení, vypnutí i archivaci účtu
  (stará cookie neplatí); brzda i u změny vlastního hesla; odhlášení odmítá
  cizí Origin, `null` a formulářový Content-Type.

**Nové testy (A1–A5), každý s pojistkou proti prázdnému testu:**
- A1 `src/test_fuzz_invarianty.js` — deterministický fuzz (seed 20260925,
  2000 zadání OCK a PROJ): žádné NaN, součty, tisíce, DPH a zahraniční
  řada, jedinečné klíče (N52), volitelné položky (delta), „nepočítat",
  přepis nákladu, po stěnách vs. jednotné, zrcadlení stěn, N46 jen INFO.
  Pojistka: 8 záměrných rozbití jádra, všech 8 chyceno.
- A2 `src/test_escape.js` — hlídač ČLENSKÝCH VÝRAZŮ bez ohledu na jméno
  (přesně tvar B69: `Z.typPortalu`, `C.dph`, `p.hodiny`), 63 prověřených
  výrazů s důvodem. `overit_xss.mjs` — otráví VŠECHNA pole zakázky i ostatní
  zdroje dat (firma, profil, účty, rejstřík, kartotéka, zálohy, žádosti,
  standard), obě role, 13 záložek + všechny panely Nastavení; 207 kontrol.
  Pojistka: čtyři rozbitá místa → 16 selhání se jmény cest.
- A3 `src/test_zamek_historie.js` + `src/fixtury/` (3 historické tvary
  zakázek z 8. 8., 17. 9. a 23. 9.): klient otevře → server uloží (200) →
  změna 409 → obnova nanečisto bez hlášky o zámku. Před opravou jádra
  serveru 3 selhání.
- A4 `nastroje/kontrola_udaju.py` + `nastroje/povolene_kontakty.txt` —
  e-maily, telefony a tajemství mimo povolený seznam (B79 ponecháno
  rozhodnutím J. V., výskyty jsou v seznamu). Pojistka: podstrčený soubor
  s 5 nálezy → 5 hlášeno.
- A5 `nastroje/testovaci_kolo.sh` — celá sekvence jedním příkazem
  (sestavení → všechny sady a harnessy → mutace jádra → mutace serveru →
  statické kontroly → souhrn s počty, nenulový kód). `pred_pushem.sh` je
  obal, CI volá tentýž skript — žádný druhý seznam kroků.
- `netlify/test_prihlaseni.mjs` (43; proti kódu před opravou 21 selhalo),
  9 testů B72 v `test_obnova.mjs` (před P4 4 + 3 selhaly), 14 nových
  mutací serveru (P4 5, B75–B78 9), `test_mutace.mjs` čte cíl mutace ze
  seznamu (po přesunu B59 do lib měřil prázdno).

**Nálezy mimo zadání (k rozhodnutí J. V.):** #372 zakázka s neznámým
rozměrem profilu (mimo tabulku JEKLY) nejde otevřít; skutečný telefon
a jméno kolegy v `overit_nabidka_proj_word.mjs` (dočasně v povoleném
seznamu, viz #346). CSP bez `'unsafe-inline'` zůstává jen návrhem.

Ověřeno: celé kolo `nastroje/testovaci_kolo.sh` 26. 9. 2026 (38 min): kontrola verze + sestavení ✓; sady 182 prošlo, 0 selhalo, 6 přeskočeno (test.js — skutečný ceník není v repozitáři; overit_manual, overit_nabidka_proj_word, overit_sablona, overit_sablony_online, overit_sod — firemní podklady mimo repozitář, KNG_PODKLADY); mutace jádra chycených 76 z 76; mutace serveru 187 z 187 (z toho 14 nových); statické kontroly 3 z 3. Dvě předchozí kola téhož dne našla a bylo opraveno: `test_mutace.mjs` po přesunu B59 měřil prázdno; mutace „vypnutý účet se nepozná“ přežila (dvě nezávislé pojistky, jeden test — doplněn cílený test v `test_prava.mjs`); dva testy struktury CI četly workflow (přesměrovány na testovaci_kolo.sh, kontrola verze přesunuta na začátek kola); souhrn kola nevypisoval přeskočené sady (pole v podshellu).

---

## v25.9.8 — dávka C kola 16: překlad šablon kolem symbolů, nabídka PROJ s vlastními položkami (25. 9. 2026)

Roadmapa #362, větev `k16-nalezy`.

- **Cizojazyčné šablony bez českých zbytků (P3 / K14-N63, K16-N84).**
  Mutace šablony CN v12 do EN/DE/FR nechávala česky 15 odstavců se symbolem
  (PROJ v2 dvanáct): hlavičku „Číslo nabídky: {{…}}", „Email:", „Tel:",
  „{{CENA_S_DPH}} včetně DPH", jednotky u cen PROJ („/ měsíc", „dní")
  a věty platebních podmínek. Odstavec se symbolem se teď překládá po
  úsecích mezi symboly, tabulátory a zalomeními a každý úsek zůstává ve
  svém běhu — tabulátory mezi popiskem a symbolem ani zalomení pod cenou se
  nepohnou (dosavadní překlad celého odstavce by text přestěhoval přes ně).
  Všechno, nebo nic: neznámý úsek nechá odstavec česky a průvodce šablon
  ho vypíše. Nová hesla slovníku (platnost nabídky, splatnost, obě věty
  dílčích daňových dokladů, řádek DPH se sazbou, „včetně DPH" …) jsou
  **návrh překladu ke kontrole J. V.**; „bez DPH" je nově „excl. VAT" /
  „zzgl. MwSt." (ladí s „including VAT" / „inkl. MwSt."). Výsledek: CN v12
  i PROJ v2 do EN/DE/FR bez jediného českého odstavce, XML bez vad.
  **Po nasazení je potřeba jazykové mutace v Nastavení → Šablony
  přegenerovat** — dodané soubory CN v12 EN/DE nesou 6 českých odstavců.
- **Vlastní položky v nabídce PROJ (P4 / K14-N64).** Položka přidaná do
  sekce PROJ („+ přidat položku") nebo trvalá z ceníku PROJ byla v ceně
  sekce, ale text nabídky o ní mlčel. Online nabídka ji vypíše pod popisem
  ceny své sekce; pro Word jdou symboly `{{PROJ_POLOZKY_NAVIC}}` (souhrnně)
  a `{{PROJ_NAVIC_<SEKCE>}}`.
- **Sleva a součet ve Wordu PROJ (P4 / K15-N66).** Aplikace součet a slevu
  posílá (`PROJ_CELKEM_BEZ_DPH`, `PROJ_CENA_PRED_SLEVOU`, `PROJ_SLEVA_PROC`,
  `PROJ_SLEVA_KC`, `PROJ_DPH_KC`, `PROJ_CELKEM_S_DPH`), šablona PROJ v2 je
  nemá. Řádky slevy PROJ ve wordové tabulce zmizí, když sleva není. Nové
  kontroly před nabídkou „Sleva projekce se ve Wordu neukáže" a „Vlastní
  položky projekce se ve Wordu neukážou". **Úkol pro šablonu PROJ (J. V.):**
  doplnit tabulku součtu se symboly výš a `{{PROJ_POLOZKY_NAVIC}}`.

Testy (každý bod bez opravy selže): `test_docx_preklad` +15,
`overit_sablona` +12 (šablona CN v12, EN/DE/FR), `overit_nabidka_proj_word`
+3, nová sada `src/test_k16_proj_word.js` 30, `overit_nabidky_dph` +1;
počet pravidel kontrol 19 → 21.

Mutace serveru nad v25.9.7 (spuštěné po pushi dávky B): **176 ze 176
chyceno** — i nové P6 (chybějící jádro dokumentu), P7 (jméno „kdo uložil"
od klienta), P15 (nedoplněné adresy rejstříku) a přepsaná B59. Dávka C
server ani jádro výpočtu nemění, mutační běh se pro ni neopakuje.

**Rozbor D (#363)** — `podklady/K16_ROZBOR_2026-09-25.md`: prázdné kapitoly
nabídky ve Wordu a termín bez jednotky (P8), symboly smlouvy o dílo z nabídky
(P9), jedno znění platebních podmínek (P10), PROJ u zahraniční varianty (P11),
náklady u obchodníka (P12 — kalkulace PROJ ukazuje obchodníkovi nákladové
sazby). Kód se nemění, čeká se na rozhodnutí J. V.

---

## v25.9.7 — dávka B kola 16: neuložené změny, ověření zámku, dialogy, adresa, zalomení ve Wordu (25. 9. 2026)

Roadmapa #361, větev `k16-nalezy`.

- **Žádné falešné „neuložené změny" (P5 / K14-N65, K14-N62).** Nová zakázka
  posune otisk „naposledy uloženo" — do teď se porovnávala s tou předchozí,
  takže prohlížeč při zavření okna varoval a dialog „Otevřít jinou zakázku"
  se ptal na změny, které nikdo neudělal. Dotaz „Nová zakázka" mluví
  o neuložených změnách jen tehdy, když nějaké jsou. Razítko platného ceníku,
  které aplikace sama vtiskne otevřené zakázce (po zveřejnění ceníku,
  po přihlášení), se za práci uživatele nepočítá — rozepsanou práci to ale
  neschová.
- **Bez čísla nabídky se neukládá (P5 / K15-N69).** Uložení z karty Databáze
  nebo z dialogu „Otevřít jinou zakázku → Uložit změny" založilo záznam
  „bez-cisla-….json", který v seznamu nikdo nenajde. Teď aplikace odmítne
  s hláškou „vyplňte číslo nabídky v hlavičce"; autosave uložené zakázky,
  které někdo číslo vymazal, počká (dřív by zapsal nový soubor vedle).
- **Ověření odeslané nabídky jen nad penězi a množstvím (P6 / K15-N67).**
  Lišta zámku hlásila „čísla nesouhlasí" i u poctivých nabídek tištěných ze
  stránky načtené před nasazením nové verze — porovnávaly se i texty,
  příznaky a klíče, které přidala nebo ubrala jiná verze. Teď se porovnávají
  čísla, řádky se párují podle názvu a klíč jen v jednom výsledku se
  přeskočí. Jádro dokumentu (cena bez DPH, DPH, s DPH, cena a celkem PROJ,
  kurz EUR) musí být v obou — podvrh bez souhrnu dál neprojde.
- **Dialogy říkají, co tlačítka udělají (P7 / K15-N68).** Dialog uzamčené
  varianty radil „OK = založit klon…, Zrušit = …", ale modál má tlačítka
  Ano / Ne. Teď „Založit klon a pokračovat v něm" / „Nechat beze změny";
  totéž u dvou dialogů složky _DB. Nový hlídač v `test_dialogy.js`.
- **Kolize verzí jmenuje člověka (P7 / K16-N87).** „Zakázku mezitím uložil
  jan@firma.cz" → „Zakázku mezitím uložil(a) Jan Novák v 14:32"; týž účet
  v jiném okně se pozná („váš účet — jiné okno nebo záložka"). Jméno píše
  server z relace (`upravilJmeno`), u starších zakázek ho dohledá v účtech.
- **Hledání podle adresy stavby (P15 / K16-N85).** Rejstřík nese adresu
  stavby; hledání v Přehledu cenových nabídek i v okně Zakázky online ji
  prohledává, našeptávač ji nabízí a seznam ji ukazuje pod názvem akce.
  **Starší zakázky** doplňuje server po dávkách při ukládání (25 najednou),
  takže se podle adresy najdou po několika uloženích kohokoli. „strasse"
  najde „Straße".
- **Zalomení řádků ve Wordu (P14 / K16-N81).** Víceřádkové hodnoty (kapitoly
  nabídky, patička, dodatkové texty) se spojovaly značkou `<w:br/>` uvnitř
  textu `<w:t>`, kde ji Word nevykreslí — skončily na jednom řádku. Teď se
  text před zalomením uzavře (`</w:t><w:br/><w:t>`); totéž v krycích listech
  generovaných od nuly.

Testy (každý bod bez opravy selže): nový harness `overit_neulozene.mjs` 24,
nová serverová sada `netlify/test_rejstrik.mjs` 14, `test_ulozeni` +9,
`test_zamek_otisk` +17, `test_prava` +10, `test_uloziste` +11,
`test_docxgen` +6, `test_dialogy` +1, `overit_dialogy` +4,
`overit_zobrazeni` +1, `overit_sablona` zpřísněný na šabloně CN v12.
Nové serverové mutace: P6 (jádro dokumentu), P7 (jméno z relace), P15
(doplnění adres); mutace B59 přepsaná na nový kód porovnání.

Ověřeno: sady v Node 143/0 (1 přeskočená — test.js není v exportu),
`nastroje/pred_pushem.sh`: verze, CRLF, 40 ze 42 harnessů se šablonami
CN v12 a PROJ v2 (`overit_manual` a `overit_sod` přeskočeny — chybí
příručka a šablony SoD). Mutace serveru běžely po uzavření dávky (výsledek
v další dávce).

---

## v25.9.6 — dávka A kola 16: role slevy, zábrana nesmyslné nabídky, náhled (25. 9. 2026)

- **Sleva nad strop už nejde „schválit" volbou role (P1 / K16-N73, K16-N74).**
  Výběr „Role zadavatele" z karty slevy zmizel — roli určuje přihlášený,
  který zadal procenta (karta ji jen ukáže). Server roli přepíše z relace
  a cizí žádost „čeká na schválení" se uložením nadřízeného už neschválí
  (bez změny procent se vrátí uložený stav). Sleva „schválená automaticky"
  nad stropem role zadavatele zastaví tisk dokumentu.
- **Nabídka s nesmyslným zadáním nebo nulovou cenou nevznikne (P2 / K16-N75,
  K14-N61).** Nulový nebo záporný rozměr a nová kontrola „cena nabídky je
  nulová nebo není číslo" jsou zábrana (odklepnout nejde). Nová prázdná
  zakázka tedy tisknout nejde, dokud se nevyplní zdvih, šířka a hloubka.
  Chybějící cena v ceníku už v součtu nedá NaN.
- **Během náhledu se automaticky neukládá (P13 / K16-N77)**; ruční uložení
  v rolovém náhledu se zeptá, že se zapíše pod administrátorem.
- **„Smazat vybrané…" jen s právem mazat (N89)**, i v rolovém náhledu.
- Nová serverová sada `netlify/test_obchodnik.mjs` — 24 scénářů pohledu
  obchodníka z kola 16 (S5 před opravou selhával), zařazená i do mutací.

Ověřeno: sady v Node, test_obchodnik 24/24, harnessy (kromě příručky a SoD),
mutace jádra 76/76, mutace serveru 173/173 (z toho 2 nové pro P1).

---

## v25.9.5 — dokumenty souhlasí s cenou, překlad smluv se symboly (25. 9. 2026)

Roadmapa #344 (F4 z hloubkového testu) a první část #350.

- **Specifikace a krycí list neslibují vyřazené položky (N48).** 3D sken,
  dílenská dokumentace, střecha, větrací mřížka a montážní nosník se řídí
  tím, jestli jsou v ceně („ne" / „není součástí nabídky"); přechodové
  plechy podle volby v ceně. Ruční volba ve specifikaci dál vyhrává.
- **Nabízený příplatek ve specifikaci (N49):** zábrany do vstupů, ohrazení
  proti pádu a ventilátor mají u nabízeného příplatku znění „lze doplnit –
  viz příplatkové ceny" (schválené J. V.), jinak jako dřív.
- **VSG fólie a SKN po stěnách (N50)** se počítají jen ze skleněných pásů;
  SKN (náhrada dvojskla) jen z pásů „Dvojsklo". Standardní režim beze změny.
- **Dva pásy „jiné" stejného názvu (N52)** — druhý řádek dostane pořadí
  v závorce, ruční přepis jednoho nezasáhne druhý.
- **Sleva v přehledu variant a v otisku zámku jako v dokumentu (N55)**;
  krycí list OCK nese haléře, pokud je cena má.
- **Překladač šablon přeloží i odstavec se symbolem {{…}} (#350)**, když ho
  slovník zná a překlad nese tytéž symboly; ostatní průvodce vypíše zvlášť
  (u smluv o dílo jsou to články s cenou, platbami a pokutami).

Ověřeno: sady v Node zelené, všechny harnessy (kromě příručky a SoD —
chybí podklady), mutace jádra 76/76 (3 nové).

---

## v25.9.4 — server hlídá minimální marži a typy polí zakázky, drobné nálezy 20. kola (25. 9. 2026)

Dávka F2 + F3 z hloubkového testu 24. 9. 2026 (roadmapa #340, #341).

- **Minimální marži u slevy ověřuje i server (#341, B71).** Do teď ji hlídal
  jen prohlížeč; upravený klient uložil slevu pod firemním minimem jako
  „schváleno automaticky". Server teď přepočítá základ části (OCK, PROJ
  včetně dopravy) týmž jádrem a takovou slevu neuloží. Odeslané nabídky
  (zamčené už dřív) se nepřepočítávají. Hláška číslo minima neprozradí.
- **Server hlídá typy polí zadání a ceníku (#340, návrh P1).** Číslo musí být
  číslo, prázdno nebo číslo jako text; volby (typ šachty, portál, zasklení,
  režim opláštění, typ pásu, lakování) z nabídky; dimenze profilu tvaru
  „80x80". Nic se nepřevádí — co nesedí, zastaví uložení a hláška řekne kde.
  Druhá vrstva proti uloženému skriptu (B69, B70); platí i pro obnovu.
- **Krycí list a smlouva PROJ u odeslané nabídky počítají ze zmrazeného
  výsledku (N47)**, ne dnešním kódem — tvrdily jinou cenu, než odešla.
- **Kontrola „méně než dvě nástupiště" zná průchozí šachtu (N53)** — sčítá
  nástupiště A + C.
- **Nová varianta se jmenuje podle svého čísla (N54)** — po smazání varianty
  už nevzniknou dvě „Varianta 3".
- **Tiskové okno (B84):** JSON ve skriptu se nedá ukončit značkou, jazyk
  dokumentu jde přes escapování.
- **Symbol v názvu příplatku se ve Wordu nerozvine (B86).**
- Nastavení → Šablony: pod číslem verze i **název nahraného souboru**
  (číslo je pořadí zveřejnění, ne číslo z názvu souboru).
- Nasazení: připnutý Node 22.23.2 v `netlify.toml` (build padal na
  kompilaci 22.23.3 ze zdrojů).

Ověřeno: sady v Node zelené (test_schvalovani +13, test_uloziste +19,
test_kontroly +2, test_kryci_proj_model +2, test_pripona_prvni +3,
test_docxgen +3), test_prava 579, všechny prohlížečové harnessy včetně
šablon CN v12 (60/60) a PROJ v2; mutace serveru 171/171 chycených (z toho 5 nových).

---

## v25.9.3 — dodatkové texty se neztrácejí, číselník, vlastní jazyková verze, šablona PROJ EN/DE/FR (25. 9. 2026)

- **Dodatkové texty se ztrácely — dvě příčiny, obě opravené.**
  - Server při uložení textu přepsal celou mapu tím, co měl prohlížeč
    načteno při přihlášení. Druhé okno (nebo karta otevřená od rána) tak
    smazalo texty zapsané jinde. Teď se posílá jen měněný text a server ho
    sloučí; celá mapa smí mazat jen s razítkem posledního stavu (jinak
    409), starší prohlížeč jen doplňuje. Předchozí stavy (30) leží
    v `popisy_historie`.
  - Rozpracované zakázky společné texty nedostávaly (jen nové). Teď se
    při otevření doplní tam, kde zakázka u položky text nemá; odeslané se
    nemění, vědomě smazaný text se nevrací.
- **Číselník dodatkových textů v Ceníku OCK** (karta pod ceníkem): všechny
  příplatky a volitelné položky (EXT/INT) na jednom místě, administrátor
  zapisuje, ostatní vidí. Texty k položkám, které výpočet už nezná, se
  ukazují zvlášť. Tlačítko **Najít texty v uložených zakázkách**
  (`/api/popisy?sber=1`) — záchrana ztracených textů, převzetí po jednom.
- **Průvodce šablon: Nahrát vlastní verzi** u každého jazyka v kroku
  Jazykové verze. Kontrola jazyka a symbolů proti nové češtině, překlad
  aplikace jde vrátit, v záznamu „vlastní soubor k české verzi N“.
- **Kontrola poškozeného souboru** (`docxXmlVady`): průvodce odmítne
  šablonu s rozbitým XML. Šablona PROJ v2 z dopoledne ho měla (Word ji
  otevřel jen s opravou) — předána opravená.
- **Slovník šablony PROJ:** 162 hesel, EN/DE/FR pokrytí 100 %; kontaktní
  řádky hlavičky jsou neutrální. `#350` zbývá jen pro smlouvy o dílo.
- **K13-P1 v aplikaci:** Nastavení → Databáze → *Kontrola čísla první
  varianty* — kontrola jen čte, oprava neodeslaných běžným uložením.
- **Roadmapa:** body 3 a 4 k můstkům jako `#355` (přechodové plechy)
  a `#356` (zastřešení) s detailem výpočtu a otázkami; `#357` tato dávka.
- Testy: `test_popisy_trvale.js` 19, `test_docx_struktura.js` 5,
  `test_pripona_prvni` +8, `test_prava` +12, `overit_online` +9,
  `overit_sablony_online` +5, `overit_nabidka_proj_word` +7, mutace
  serveru +3.

---

## v25.9.2 — rozhodnutí J. V. k rozboru K13, můstky počtem, šablony v12 (25. 9. 2026)

- **Větev k13-nalezy sloučená do testu** (P1–P11 z 13. kola, viz oddíl
  níže). Rozhodnutí J. V.: P1 oprava dat podle návrhu, P2 varianta A,
  P5/P6/P10/P11 podle návrhu, P7 přes počet můstků.
- **Můstky mezi budovou a OCK počtem kusů (P7 / K13-N59).**
  - Pole v Zadání šachty hned pod čistým vstupem, výchozí 0. Stará
    zakázka se zaškrtnutým můstkem = 1 ks.
  - Nová ceníková položka *Můstek mezi budovou a OCK* (Kč/ks, Hrubá OCK)
    a řádek v hrubé OCK. Řádek vzniká jen u zakázky s můstky.
  - Specifikace: usazení čelní stěny podle počtu, střecha přes můstek
    a nový řádek MŮSTKY (Word `{{TS_MUSTKY}}`, online nabídka).
  - Kontrola před nabídkou `mustky`: chybějící cena, víc můstků než
    nástupišť. Kontrola standardu počítá s počtem.
  - Testy: `test_mustky.js` 30, `overit_zadani_detail` +3, mutace jádra +4.
- **Sleva ve Wordu (P5):** bez slevy jsou `SLEVA_PROC` a `SLEVA_KC`
  prázdné a docxgen vyhodí řádky slevy.
- **Popis záměru (P6)** v online nabídce OCK a pole v kartě nabídky OCK.
  Překlady vět jsou návrh ke kontrole.
- **Úvod nabídky PROJ podle rozsahu (P11)**, pro šablonu symbol
  `{{UVOD_NABIDKY_PROJ}}`. Test `test_uvod_proj.js` 11.
- **Šablony (mimo repozitář, předané J. V.):**
  - `Sablona_NABIDKA_CN_v12.docx`: popis záměru a věta o opláštění ze
    zakázky, řádky slevy, příčka, stříška a můstky;
  - jazykové verze EN/DE/FR se 100 % pokrytím slovníku;
  - `Sablona_NABIDKA_PROJ_v2.docx` s podmíněným úvodem;
  - `overit_sablona.mjs` má kontroly v12.
- **P1 data:** `podklady/K13_pripona_oprava.mjs` (náhled + soubor pro
  obnovu; odeslané zakázky se vypíší k ruční opravě).
- Rozbor `podklady/K13_ROZBOR_2026-09-24.md` revidovaný (rozhodnutí,
  dopad můstků, postup nahrání šablon).

---

## v25.9.1 — Zadání šachty: pořadí polí (25. 9. 2026)

Zadání J. V. obrázkem:

- 2. sloupec: vnitřní šířka, hloubka, **počet nástupišť** (na místě typu
  portálů), **počet sloupků**, stříška.
- 3. sloupec: způsob zasklení, opláštění, **typ portálů** (na místě počtu
  sloupků), světlík nad dveřmi, světlíky na bocích.
- 4. sloupec: rozteč, šířka rámu, čistý vstup, **přechodové plechy**,
  můstek, ATYP.

Výpočet ani data se nemění. Harness `overit_zadani_detail` hlídá pořadí
ve všech třech sloupcích.

---

## v24.9.7 — dávka N58 (24. 9. 2026 večer): co je nad dveřmi a vedle nich

Rozhodnutí J. V. 24. 9. večer (vizuální návrh odsouhlasen: výchozí plech,
sazby podle návrhu, boční pole ve stejné dávce).

- **Nad šachetními dveřmi volba výplně (N58).** Do 24. 9. bylo
  zaškrtávátko a bez něj se pole nad dveřmi (šířka stěny × (světlá výška
  − 2,3 m) na každé nástupiště) neocenilo vůbec. Teď rolovací menu:
  - *bez*: 0 Kč, kontrola před nabídkou upozorní na otvor;
  - *sklo*: dřívější světlík (sklo stěny, lišty/terče);
  - *plech*: 8,5 kg/m² do plechů dveří, práce +1 ks na nástupiště,
    lakování obou stran, montáž jako u světlíku; záporná výška se ořízne
    na nulu v obou modelech;
  - *materiál opláštění*: materiál stěny (ve standardu sklo stěny,
    v režimu po stěnách typ pásu);
  - *zajistí stavba*: 0 Kč a věta ve specifikaci.
  Výchozí volba nové zakázky je plech. Starší zakázky se převádějí beze
  změny ceny (zaškrtnuto = sklo, nezaškrtnuto = bez) v obou modelech.
- **Boční pole vedle dveří (N58b).** Pod *Světlíky na bocích dveří* se
  s počtem stran objeví *Výplň boků dveří* (sklo, plech, materiál
  opláštění, zajistí stavba). Plech a stavba berou plochu ze skla stěny,
  portálové sloupky zůstávají. Chybějící volba = sklo jako dřív.
- **Zadání šachty (úprava podle návrhu).** Světlík nad dveřmi je ve
  3. sloupci mezi počtem sloupků a světlíky na bocích. Můstek mezi budovou
  a OCK se přesunul do 4. sloupce na jeho dřívější místo.
- **Specifikace:** ŘEŠENÍ PORTÁLŮ (ČLENĚNÍ) a OPLÁŠTĚNÍ NADSVĚTLÍKŮ podle
  výplně. Skleněné kombinace mají dosavadní znění, nové texty se překládají
  po částech. Nová hesla EN/DE/FR jsou **návrh, čeká na kontrolu J. V.**
- Testy: `src/test_nadprazi.js` 48, `overit_zadani_detail` +6,
  `test_kontroly` (16 pravidel), mutace jádra +8. Upraveny `overit_oplasteni`
  (nová zakázka má plech, sklo se volí hodnotou) a `overit_lista`
  (16 pravidel).

---

## Nálezy 13. kola — větev k13-nalezy (sloučeno do testu 25. 9. 2026, schválil J. V.)

Nálezy 13. testovacího kola (24. 9. 2026, test v24.9.6). Označení P1–P11
podle zadání větve, v závorce číslo nálezu ze sešitu kola.

- **P1 (K13-N53) — první varianta dostala po uložení příponu .3.** Nová
  zakázka zakládala první variantu bez pole `pripona`. Po klonu založeném
  před prvním uložením (klon .2) ji `zajistiZamek` při importu bral jako
  chybějící a dal jí první volné číslo nad maximem. Vytištěná nabídka
  „…9140“ se tak v aplikaci změnila na „…9140.3“. Obchodníkovi server
  uložení odmítl (B56, 403), administrátorovi číslo v zámku tiše přepsal.
  Oprava: první varianta má příponu 0 od založení a varianta bez přípony
  na prvním místě dostane 0, pokud ji v zakázce ještě nikdo nemá. Testy:
  `src/test_pripona_prvni.js` (bez opravy 6 z 12 selže), `test_prava`
  +6 (bez opravy obchodník dostane 403). Uložená data se nemění; výpis
  dotčených zakázek ze zálohy dělá `podklady/K13_pripona_vypis.mjs`.
- **P2 (K13-N54) — tisk ze zakázky otevřené jen ke čtení zamkl variantu
  jen v prohlížeči.** Tlačítka tisku leží mimo šedé bloky režimu čtení.
  Word i tisk z náhledu proto variantu zamkly, uložení se ale odmítlo
  a odeslaná nabídka zůstala na serveru odemčená. Oprava (varianta A):
  před dokumentem, který zamyká, se aplikace zeptá „Tisk odešle nabídku
  a uzamkne variantu. K tomu je potřeba zakázku odemknout.“ s volbami
  Odemknout a tisknout / Zrušit. Kdo odemknout nesmí, dostane důvod
  a dokument nevznikne. Platí pro Word OCK i PROJ, smlouvy o dílo a tisk
  z náhledu nabídky OCK i PROJ; náhled se ptá před otevřením okna. Dotisk
  už zamčené varianty se neptá, plná moc a interní podklady beze změny.
  Harness `overit_online.mjs` +10 (bez opravy 6 selže).
- **P3 (K13-N55) — falešný dialog „Ceník se změnil, změnily se 2 ceny“
  u každé nové zakázky.** Příčina potvrzena: server při importu doplní
  klíč, který v ceníku zakázky chybí, nulou (`cenikDoplnKlice`). Platný
  ceník testu je ale starší než klíče `cetrisKc` a `zaskleniListyProjHod`
  a nenese je vůbec. `cenikRozdily` pak bral 0 proti ničemu jako změnu
  a přepočet klíče ze zakázky smazal. Oprava v `cenikRozdily` (varianta a):
  chybějící klíč se porovnává jako nula, tedy stejně jako ho doplňuje
  import. Nenulová hodnota proti chybějící i změna z nenuly na nulu se
  hlásí dál. Varianta b (doplnit klíče do platného ceníku při načtení)
  by změnila otisk platného ceníku, a tím zneplatnila dříve potvrzené
  „ceny jsou dohodnuté“.
- **P4 (K13-N58) — ruční sazba DPH se hlásila jako rozdíl ceníku.**
  `cenikPrehled` nefiltroval zakázkové hodnoty (přirážka, DPH), přestože
  je automatický přepočet vynechává. Varování i jeho souhrn je teď
  nepočítají; v okně přepočtu zůstávají. Věta varování říká směr stejně
  jako okno přepočtu: „nejvíc „X“ (dnes +25 % proti kalkulaci)“.
  Testy: `src/test_k13_cenik.js` 16 (bez opravy 8 selže). Upraveno
  `test_cenik_stari` (přirážka projekce už se do varování nepočítá)
  a fixtura `overit_lista.mjs` (varování #35 potřebuje skutečnou cenu).
- **P9 (K12-N48) — online nabídka tiskla „šířka - × hloubka -“.** Řádek
  „ROZMĚR ŠACHTY – VNĚJŠÍ“ se v náhledu nabídky vynechá, když chybí obě
  hodnoty (ruční přepis není vyplněný). Word ho vynechával už dřív.
- **P10 (K12-N46) — stříšky v ceně, ale ne v nabídce.** Nové zástupce
  `TS_PROSKLENA_STRISKA` a `TS_PROSKLENA_PRICKA` v datech nabídky. Když
  pole nic neříká, jsou prázdné a řádek zmizí. Náhled nabídky má oba
  řádky v sekci DOPLŇKOVÉ KONSTRUKCE. Šablona v11 na ně zatím symbol
  nemá, doplní se se šablonou. Testy: `src/test_k13_nabidka.js` 10
  (bez opravy 8 selže), `test_nabidka` (13 řádků základních parametrů).
- **P8 (K13-N60 + K12-N49) — nepřeložené texty cizojazyčné nabídky.**
  Nová hesla EN/DE/FR pro „TECHNICKÁ ČÁST – SPECIFIKACE DODÁVKY“,
  „žádné příplatky nejsou vybrány“, „nejsou součástí dodávky, viz
  příplatkové ceny“ a „přirozené, do prostoru schodiště“. **Návrh
  překladu, čeká na odbornou kontrolu J. V.** Test pokrytí
  `src/test_k13_preklad.js` projde všechny hodnoty specifikace v nabídce
  (TS_*) pro 16 zadání (interiér / exteriér, průchozí, přechodové plechy,
  lešení) a pevné texty online nabídky. Bez nových hesel selže právě na
  těchto čtyřech textech. Tisková lišta (netiskne se) a názvy ze
  zkušebního ceníku jsou z testu vyjmuté.
- **P5 (K13-N56) — Word nabídka neukazuje schválenou slevu (prověřeno,
  návrh v `podklady/K13_ROZBOR_2026-09-24.md`).** Aplikace symboly
  `CENA_PRED_SLEVOU`, `SLEVA_PROC` a `SLEVA_KC` vydává, šablona v11 je
  nemá a jiná cesta slevu do Wordu nevkládá (`ZAOKROUHLENI_KC` je vždy
  prázdný). Nová kontrola před nabídkou `slevaWord`: varianta má platnou
  slevu a šablona, ze které se tiskne, nemá `{{SLEVA_KC}}` → „Word slevu
  neukáže, zákazník uvidí jen konečnou cenu“. Symboly šablony se zjišťují
  na pozadí (stažení jen u varianty se slevou, cache podle verze), dokud
  nejsou známé, pravidlo mlčí. Testy `src/test_k13_kontroly.js` 9,
  `test_kontroly` (16 pravidel).
- **P6 (K13-N57) — pevný „Popis záměru“ a věta o opláštění ve Wordu
  (prověřeno, návrh v rozboru K13).** Šablona v11 tiskne natvrdo přístavbu
  k dvorní fasádě a izolační dvojsklo i u interiérových šachet s čistým
  VSG. Připravení zástupci pro upravenou šablonu: `POPIS_ZAMERU_OCK`
  (vlastní text z hlavičky zakázky, jinak věta podle typu šachty
  a průchodnosti) a `OPLASTENI_VETA` (z materiálu opláštění ve
  specifikaci). Šablona v11 je zatím nepoužívá. **Znění vět je návrh ke
  schválení J. V.**, překlady přibudou po schválení. Test
  `test_k13_nabidka.js` +6.

---

## v24.9.6 — dávka F4a (24. 9. 2026 večer): průchozí šachta, lešení, záporné hodiny

Rozhodnutí J. V. 24. 9. večer.

- **Průchozí šachta podle pravidla nástupišť (N46, N45).** Zadání:
  „Nástupiště obsahuje světlíky, dveře, portály s plechy a nástupní plechy.
  Nástupiště je všude tam, kde jsou dveře. Kde dveře nejsou, je provedeno
  opláštění zvoleným materiálem po celé ploše.“
  - Platí stejně pro čelní (A) i zadní (C) stěnu, ve standardu i v režimu
    po stěnách (#295 „stejné pravidlo platí i po stěnách“).
  - Stěna se dělí podle skutečných výšek. Patra pod nejvyšší stanicí mají
    pás o výšce podlaží, nejvyšší patro pás hlavy (přejezd). Prohlubeň do
    stěn nepatří, má vlastní sokl.
  - Pás s dveřmi má sklo jen ve světlících, pás bez dveří se opláští celý.
  - Každá stěna má jedno sklo a světlíky jsou z téhož skla jako jejich
    stěna.
  - Boční světlíky patří ke stěně s dveřmi (N45). Spojovací plechy
    čelního rámu se počítají podle počtu stěn s dveřmi.
  - Neprůchozí šachta se nemění. Zrcadlová šachta (A4C0 × A0C4) má
    zrcadlové stěny. Zapnutí režimu po stěnách zase nehne cenou.
  - Zadání nese jen počty dveří, proto se u nejvyššího patra předpokládají
    dveře vpředu, má-li čelní stěna nějaké dveře.
  - Detail výpočtu ukazuje rozpad stěn A a C na nástupiště a patra bez
    dveří.
  - Rozpracované průchozí zakázky se přecení (odsouhlaseno), odeslané
    nabídky se zmrazeným výsledkem ne.
- **Lešení při přepisu množství (N51, schváleno):** ve volitelných
  položkách i v příplatcích se počítá metry × sazba + celá fixní část.
  Přepis na 0 m = 0 Kč; dřív ve volitelných zůstal fix.
- **Záporné hodiny ručně zadat nejde (N56):** hodiny montáže a projekce
  (základ i ATYP) a hodiny i rezerva položek PROJ. Aplikace vrátí hlášku
  a pole mají `min="0"`. Korekce hodin montáže od referenční šachty
  (21 m, 6 nástupišť) zůstávají. Výpočet sám do minusu nejde.
- Testy:
  - nová sada `test_nastupiste.js` (20 kontrol, proti dosavadnímu jádru
    13 selže);
  - na nové pravidlo přepsány `test_oplasteni_zapnuti`,
    `test_pruchozi_zadni`, `test_sklo_steny` a `test_prepisy`;
  - `overit_zadani_detail` +5;
  - mutace jádra +5.

---

## v24.9.5 — dávka G1 (24. 9. 2026 večer): nová správa šablon dokumentů

Podle vizuálního návrhu, který J. V. 24. 9. večer odsouhlasil („návrh
správy šablon vypadá super, ten nahraj do testu").

- **Proč.** Jako česká šablona nabídky OCK se zveřejnil soubor
  `…_v11_DE.docx` (verze 9) a jazykové verze EN/DE hlásily „zastaralá“,
  i když byly nahrané moderní šablony. Příčiny:
  - tlačítko „Nahrát .docx“ nahrávalo vždy do češtiny a jazyk
    nekontrolovalo;
  - doladěnou jazykovou verzi nešlo nahrát k jazyku;
  - zastaralost se poznávala podle data zveřejnění a server stejný
    soubor podruhé nezveřejní, takže hláška nešla odstranit.
- **Nastavení → Šablony (online)** ukazuje jednu tabulku dokument ×
  CZ/EN/DE/FR se stavem ze serveru. Po kliknutí na dokument se zobrazí
  jeho detail s jazykovými verzemi a historií.
- **Průvodce novou českou verzí:** vybere se soubor a proběhne kontrola:
  - jazyk souboru (německý soubor se jako čeština nepustí a aplikace
    nabídne „Uložit jako DE verzi“);
  - symboly `{{…}}` a rozdíl proti platné verzi (chybějící symboly
    ohlásí).

  Pak aplikace sama vyrobí jazykové verze (ukáže, kolik procent se
  přeložilo) a vše se zveřejní najednou.
- **Jazykové verze u dokumentu:** „Přegenerovat z češtiny“, „Nahrát
  doladěný soubor“ (aplikace zkontroluje, že je opravdu v tom jazyce a má
  symboly platné češtiny), „Stáhnout“, „Nepřeložené fráze (CSV)“.
- **Zastaralá podle obsahu:** jazyková verze nese otisk české verze, ze
  které vznikla (`zdrojOtisk`). Server ho přijme jen k platné češtině
  (jinak 409). Stejný soubor k nové češtině se dá zveřejnit znovu.
  Starší záznamy bez otisku se posuzují postaru podle času.
- **Vrátit:** starší verze se zveřejní znovu jako nová verze s poznámkou
  „vráceno z verze N“. Nic se nepřepisuje ani nemaže.
- Bez přihlášení k serveru zůstává původní obrazovka.
- Testy:
  - `test_sablony_online` +23;
  - nová serverová sada `netlify/test_sablony.mjs` (19 kontrol, bez
    opravy 10 selže);
  - `overit_sablony_online` +20 (celkem 47): celý průvodce v prohlížeči
    nad skutečnou šablonou CN v11 včetně vrácení verze;
  - mutace jádra +3, serveru +3.
- **Zjištěno při zkoušce na skutečných šablonách:** slovník přeloží
  nabídku OCK na 100 %, nabídku PROJ jen na 26 % a smlouvy o dílo na
  0–3 %. Jejich jazykové verze by tedy vyšly skoro celé česky. Průvodce
  to ukáže (u verze pod 90 % varování); doplnění slovníku je v roadmapě.

---

## v24.9.4 — dávka F1 (24. 9. 2026): bezpečnost a ztráta práce z hloubkového testu

Opravy nejzávažnějších nálezů 20. kola (hloubkový test 24. 9. 2026). Ke
každé opravě je test. Každý test byl spuštěn i proti kódu bez opravy
a v tom běhu selhal.

- **Uložená zakázka nespustí cizí skript (B69, B70, B87).** Hodnoty ze
  zakázky, které šly do obrazovky bez escapování, se teď escapují. Jde
  o prostřední sloupec detailu výpočtu, sazbu DPH, hodiny a rezervu PROJ
  a spojky a počty v odvozených parametrech. Typ pásu opláštění jádro
  bere jen z číselníku. Cesta ceny v obsluze změny je escapovaná.
  `set`/`pjSet`/`cenikSet` odmítnou `__proto__`, `constructor`
  a `prototype`. Nová prohlížečová sada `overit_xss.mjs` (27 kontrol):
  vkládá payload do dat zakázky a vykresluje všechny záložky pro
  obchodníka i administrátora, místo aby četla zdroják (B87).
- **Příloha nespustí skript (B82).** Obsah přílohy smí být jen `data:`
  adresa. Server zakázku s `javascript:` v příloze neuloží ani neobnoví
  a tlačítko Stáhnout takovou přílohu odmítne.
- **Odeslanou nabídku ve starším tvaru dat jde uložit (N43).** Server
  porovnával migrovaná data zamčené varianty s nemigrovanou uloženou
  verzí a vracel 409 celé zakázce, i práci na odemčených variantách.
  Teď porovnává migrované s migrovaným, stejně tak obnova. Skutečná
  změna odeslané nabídky se dál odmítne. Do zamčené varianty klient
  nedoplňuje katalog ani kurz. Nová sada `netlify/test_stary_tvar.mjs` (9).
- **Klon varianty a alternativa nepřebírají schválení slevy (N44).**
  Obchodník zakázku s klonem schválené varianty dřív neuložil (403).
  Vedoucí se jejím uložením stal schvalovatelem slevy, kterou nikdy
  neviděl. Kopie si teď nese procenta a poznámku, stav a schvalovatele
  ne (stejně jako duplikát). Nová sada `netlify/test_klon_sleva.mjs` (13).
- **Zadání bez volitelných položek neshodí výpočet (N57).** Import doplní
  prázdný objekt a jádro samo nespadne. U běžné zakázky se výsledek
  nemění. Nová sada `src/test_volitelne_chybi.js` (18).
- **Autora existující zakázky server nebere od klienta (B73).** Uložením
  se zakázka nedá přestěhovat jinému obchodníkovi. Nová sada
  `netlify/test_autor.mjs` (11).
- **Zapnutí a archiv účtu berou jen true/false (B74).** Hodnota `0` nebo
  `""` obešla pojistky a vypnula i hlavní nebo vlastní účet. Teď vrátí 400.
- **Přihlášení z cizí stránky se odmítne (B78).** Cizí Origin, Origin
  `null` a formulářové tělo vrátí 403. Cizí stránka tak už nepřihlásí
  prohlížeč obchodníka do účtu útočníka.
- Příručka obchodníka má snímky a číslo verze pro v24.9.4, obsah je beze
  změny.

---

## v24.9.3 — dávka E4 (24. 9. 2026): obnova nanečisto, zámek, FR kapitoly, T4

- **Zkouška obnovy nanečisto a postup obnovy (#152, 2. část).** Nová sada
  `netlify/test_obnova_nanecisto.mjs` (20 kontrol) simuluje úplnou havárii
  ve dvou krocích:
  - Zmizí celá ostrá databáze a noční otisky zůstanou. Administrátor se
    přihlásí náhradním heslem a obnoví noční otisk. Vrátí se zakázky
    (i se zámkem odeslané nabídky), ceník v2, firma i účty; obchodník se
    přihlásí původním heslem.
  - Zmizí i zálohy. Obnova ze staženého souboru vrátí zakázky, ceník
    a firmu. Účty ne, protože soubor otisky hesel nenese.

  `podklady/POSTUP_OBNOVY_ZALOHY.md` popisuje tytéž situace s názvy
  tlačítek z aplikace a čtvrtletní ruční náhled na testu.
- **Vykreslení nezapisuje do zamčené varianty (N41d, ověřeno).**
  `oplZadani()` a `oplStena()` doplňovaly chybějící opláštění, stěny
  a pásy přímo do zadání i u odeslané nabídky. Pouhé otevření tak
  přepsalo data dokladu. U zamčené varianty se výchozí podoba jen
  spočítá. `overit_oplasteni.mjs` má 2 nové kontroly; bez opravy jedna
  selže.
- **Odstup světlé výšky 0,2 m je pojmenovaná konstanta (#327, K9-N35).**
  Konstanta `SVETLA_VYSKA_ODSTUP_M` nese vysvětlení, že 0,25 m v předloze
  0216 je překlep. Hodnota ani ceny se nemění. Mutace jádra 52/52.
- **Francouzské kapitoly nabídky (N41c).** Nastavení → Firma má FR pole
  kapitol IV.–VI. a doložek, bez výchozího textu (smluvní podmínky se
  nevymýšlejí). Vyplněné FR znění se ve francouzské nabídce použije.
  Prázdné pole dál spadne na češtinu s upozorněním a nic se nevypustí.
  `test_nabidka_kapitoly` má 6 nových kontrol.
- **T4, další krok.** Popisky zadání a detail výpočtu ověřuje prohlížeč
  (`overit_zadani_detail.mjs`, 21 kontrol), ne regulární výrazy nad
  zdrojákem. Sada hlídá i to, že má každý řádek detailu OCK a PROJ
  vysvětlení. Obráceně: vyprázdněné vysvětlení sada chytí.
  `test_zadani_popisky.js` si ponechal jen čistou funkci `nulaOznac`.
- **Podklady Pipedrive** z nesloučené větve jsou v `podklady/` (návrh
  zápisu a patch serverových funkcí, do kódu se zatím nepouští).

---

## v24.9.2 — dávka E3 (24. 9. 2026): cizojazyčná nabídka podle 10. kola

- **13 příplatků má překlad EN/DE/FR (#335, K10-N38).** V anglické
  nabídce se dosud tisklo česky třeba „LEŠENÍ - vnitřní" vedle
  „SCAFFOLDING – external". Názvy drží terminologii sousedních hesel.
  Nová sada `test_preklad_priplatky.js` (50 kontrol) bere názvy příplatků
  přímo ze zdrojáku jádra, takže nový příplatek bez překladu ji shodí.
  Obráceně: bez nových hesel selže 35 kontrol.
- **Pevné texty šablony nabídky OCK jsou ve slovníku (#334, K10-N36).**
  Jde o 24 textů v EN/DE/FR: nadpisy A./B./I./II., úvod, poznámky k ceně,
  platební podmínky, kapitola V. šablony v10 a věta o předávacím
  protokolu. Kontaktní blok firmy (web, telefon, IČ, PSČ a město, ulice,
  název s právní formou, oddělovací čára) se nově pozná jako text, který
  se nepřekládá. Vzory jsou úzké a test hlídá, že běžný text s číslem
  pořád jde do překladu. Překladač šablony teď nad v10 i v11 nenechá
  česky nic: v anglické i německé mutaci chybí 0 textů (dříve 31 u v10
  a 27 u v11).
- **Pojistka zastaralé jazykové mutace (#334, K10-N36/N37).** Mutace
  EN/DE/FR zveřejněná dřív než platná česká šablona je zastaralá. V ostré
  šlo o mutaci z v8 proti české v10: 17 % textu bylo česky a chyběl
  řádek soklu. V přísném režimu se z takové mutace netiskne; hláška řekne
  proč a že ji administrátor přegeneruje. Česká nabídka tím zastavená
  není. V měkkém režimu se tiskne dál, ale s upozorněním. Nastavení →
  Šablony u mutace ukáže „⚠ zastaralá". `overit_sablony_online.mjs` má
  7 nových kontrol (28/28); obráceně bez pojistky selžou 3.
- **Příručka obchodníka nezmiňuje testovací web** (pokyn J. V.:
  obchodníkům přístupný nebude). Kapitola 4, heslo ve slovníčku a zmínky
  v úvodu jsou pryč. Kapitoly jsou přečíslované (33 → 32) i se 40 odkazy
  v textu. Kontrola v `manual/overit.js` je obrácená a nad starou
  příručkou selže. Příručka nese v24.9.2.
- **Postup vydání ve třech krocích:** 1) `test-draft` (rozpracované,
  Netlify ho nenasazuje), 2) `test` (testovací web, před nahráním
  `nastroje/pred_pushem.sh`), 3) `main` (ostrý web, CI běží samo).

---

## 24. 9. 2026 — dávka E2: příručka obchodníka pro v24.9.1 (aplikace beze změny)

- **Text příručky (`manual/obsah.json`) odpovídá v24.9.1.** Poslední
  příručka byla z v17.9.3. Přibyl rámeček „Co je nového od příručky ze
  17. 9. 2026" a upravilo se 18 kapitol. Hlavní témata:
  - zmrazený Model 1 a nová podkapitola „Režim výpočtu";
  - termín dodání s ATYP v kapitole V. a kontrola před nabídkou;
  - kapitoly III.–VI. v nabídce;
  - opláštění po stěnách;
  - zakázka jen ke čtení a jedno číslo varianty;
  - DPH 0 % u zahraničí;
  - obnovení stránky bez ztráty práce;
  - nové hlášky ve slovníčku.
- **Snímky se pořizují automaticky (`manual/snimky_auto.mjs`).** Dosud se
  fotily ručně v prohlížeči nad testovacím webem. Nástroj spustí aplikaci
  lokálně se zkušebním ceníkem a vymyšlenými zakázkami, přihlásí se jako
  obchodník a za zhruba 30 s pořídí všech 21 snímků (3 nové: režim
  výpočtu, kapitola V. nabídky, panel kontrol). Snímky nenesou skutečné
  ceny a příručka to říká. Výstup jde mimo repozitář; hotová příručka se
  do repozitáře dál neukládá.
- **`overit_manual.mjs` je přepsaný na nový tvar příručky (N17).** Do teď
  hlídal srpnový tvar s 25 zapečenými PNG a nad každou novou příručkou
  hlásil 13 falešných selhání. Nově pouští v Chromiu `manual/overit.js`
  a přidává kontrolu verze proti `verze.txt` a povinná témata. Nad novou
  příručkou prošlo 37 kontrol z 37. Nad starou v17.9.3 selhávají 4 kontroly
  a všechny právem: stará verze, chybějící témata E1 a tři vysvětlivky,
  které tam mířily na text, jenž na snímcích nebyl.
- **CI:** automaticky běží jen při nahrání na main, jinak ručně (viz
  záznam níž).

---

## 24. 9. 2026 — testy lokálně, CI jen při nahrání na main (aplikace beze změny)

- **GitHub Actions běží automaticky jen při nahrání na main** (rozhodnutí
  J. V. 24. 9. 2026: „testovat lokálně", CI „když řeknu nahraj na main").
  Na main se nahrává jen na pokyn, tedy při vydání na ostrý web; CI tam
  poběží celé včetně mutací. Na větvi test se nespouští, ručně jde pustit
  vždy (GitHub → Actions → Testy → Run workflow). Do té doby běželo při
  každém pushi na test i main a opakovalo to, co už proběhlo v sezení.
- **Nový `nastroje/pred_pushem.sh`** dělá totéž co CI, a to před pushem:
  kontrolu verze proti dni commitu, kontrolu CRLF, sady v Node a všechny
  prohlížečové harnessy. S přepínačem `--mutace` pustí i celý mutační běh
  serveru a jádra (jen když se měnil server nebo jádro). Firemní šablony
  se předávají přes `KNG_PODKLADY`.
- **Jedna dávka = jeden push na test** na jejím konci (každý push je
  nasazení na Netlify). Do main jen na pokyn „slouč".

---

## v24.9.1 — dávka E1 (24. 9. 2026): rozhodnutí J. V. k #149 a #277

- **Model 1 je zmrazený pro ne-administrátory (#332).** Rozhodnutí J. V.
  z 24. 9.: dál se rozvíjí jen Model 2 a na Model 1 nepůjde přepnout.
  Na Model 1 přepne jen administrátor. Pojistka je v `set()`, takže ji
  neobejde ani jiné volání než přepínač. Zakázka, která v Modelu 1 už je,
  se počítá dál beze změny ceny. Obchodník ji smí převést na Model 2,
  zpátky ne, a u volby vidí štítek „Model 1 (zmrazený)". Harness
  `overit_zobrazeni.mjs` +4. Ověřeno i obráceně: bez pojistky 2 selhání,
  bez úpravy přepínače 2 selhání.
- **Termín dodání s ATYP je v nabídce (#330, nález TD1).** Termín dodání
  z krycího listu (`{{PODM_TERMIN_DODANI}}`) je první odrážkou kapitoly V.
  v náhledu i v PDF. Zahrnuje prodloužení za ATYP i ruční přepis. Zbytek
  kapitoly zůstává textem z Firmy. Když lhůta ve Firmě chybí, odrážka se
  vynechá (nic se nevymýšlí). Překlad EN/DE/FR zajišťuje nový vzor, který
  stojí před obecným „cca …", aby nevznikla půlka věty česky.
  Nové 15. pravidlo kontrol před nabídkou **„Termín dodání u atypické
  zakázky"** hlásí dva případy: kapitola V. z Firmy uvádí jinou lhůtu než
  termín ze zakázky, nebo ve Firmě chybí standardní lhůta. Testy:
  `test_nabidka_kapitoly` +11, `test_kontroly` +8. Obráceně: bez opravy
  8 a 5 selhání.
- **Šablona CN v11 (#331) — kapitoly ze symbolů, ne natvrdo.** Šablona je
  připravená mimo repozitář a nahraje ji administrátor. Kapitoly IV.–VI.
  a nové DOLOŽKY v ní plní `{{FIRMA_NAB_POZADAVKY}}`,
  `{{FIRMA_NAB_PREDANI}}` a `{{FIRMA_NAB_DOLOZKY}}`. Kapitola V. je jeden
  symbol `{{NAB_KAP_TERMINY}}`: termín dodání ze zakázky plus text z Firmy.
  Jde o jeden symbol, aby při nevyplněné lhůtě nezůstal prázdný řádek
  tabulky. Word i náhled teď tisknou kapitoly ze stejného zdroje.
  `overit_sablona.mjs` má novou sadu pro v11+ (v11: 54/54). U starší
  šablony sadu přeskočí a řekne to. `test_nabidka_kapitoly` +4.
- **Hlídka noční zálohy (#152, první část).** Administrátor při přihlášení
  dnešní otisk dopořídí sám, takže přehled záloh vypadal zdravě, i když
  noční funkce neběžela. Nová `uloZalohaHlidka()` v `src/uloziste.js`
  sleduje zvlášť poslední **noční** otisk. Když je starší než 48 hodin
  (dvě zmeškané noci) nebo chybí, administrátor dostane varování po
  přihlášení i v Nastavení → Databáze. Jinak tam vidí klidný řádek
  s datem poslední noční zálohy. Obchodník hlídku nevidí. Testy:
  `test_uloziste` +8, `overit_online` +5. Obráceně: bez filtru na noční
  otisk 4 a 2 selhání. Zkouška obnovy nanečisto (2. část #152) zůstává
  otevřená.

---

## v23.9.3 — dávka D3 (23. 9. 2026 večer): nástroje a testy, aplikace beze změny

- **Mutační testování jádra je v repozitáři (N19).** `mutace_jadro.mjs`
  (převzato ze zdrojáků v21.8.1, bez cen) do té doby v repozitáři chybělo,
  takže ho nespustilo CI ani cloud. Šest kotev mířilo do prázdna, protože
  se jádro od 17. 8. změnilo. Kotvy jsou opravené a přibyl rychlý režim
  `--kontrola`, který pouští `spust_testy.sh` i CI. V CI je nový job
  `mutace-jadro` s plným během.
- **První běh ukázal 11 nechycených mutací z 52.** Dřív je hlídaly sady
  shody s Excelem, které potřebují skutečný ceník a v repozitáři nejsou.
  Nová sada `src/test_jadro_pojistky.js` (24 kontrol nad zkušebním ceníkem)
  je hlídá chováním: DPH ze zaokrouhleného základu, sazby plechů podle
  provedení, sazba statiky, zaokrouhlení příplatků, rozdíly Modelu 1
  ($D$3, lemování, podesty, D19/D18), doprava, rezerva hodin a sazba
  zaměření v PROJ. Teď je chyceno **52/52**.
- **Harness šablony nabídky bere nejnovější verzi.** `overit_sablona.mjs`
  hledal napevno v8/v7, a tak kontroloval šablonu, se kterou se už netiskne.
  Nově ji vybírá `najdiNejnovejsi` (v10 porazí v9 jako číslo). Od v9 je
  titulní obrázek rámečkem úvodní fotky, proto harness dodá i fotku.
  Výsledek: v10 42/42, v7 42/42.
- **T4, první krok.** Kontroly obrazovek zaokrouhlení OCK × PROJ se
  přestaly ověřovat čtením zdrojáku (`test_zaokrouhleni.js`) a ověřuje je
  nový harness `overit_zaokrouhleni.mjs` (12 kontrol, se sabotáží 3
  selhání). Ostatní testy tvaru zdrojáku se přepisují postupně.

---

## v23.9.3 — 23. 9. 2026 (noční dávka D1 + D2)

### D1 — drobnosti z 9. testovacího kola a revize v22.9.9

- **Varování, když chybí kapitoly IV.–VI. (#324, K9-N32).** Prázdná kapitola
  se z nabídky OCK vypouští i s nadpisem, takže odešla bez požadavků, termínů
  a předání díla a nikdo o tom nevěděl. Nově je v kontrolách před nabídkou
  pravidlo „Nevyplněné kapitoly nabídky“ (varování, jazyk podle tisku)
  a Nastavení → Firma → Kapitoly nabídky ukazuje, které české kapitoly chybí.
  `firmaKapitolyPrazdne` v `src/firma.js`. Test: `test_kontroly.js` (+8).
- **Zablokované vyskakovací okno (#328, K6).** Osm tiskových náhledů padalo
  na `w.document`, když prohlížeč okno zablokoval, a obchodník neviděl nic.
  Teď přes `oknoNahledu()` dostane hlášku, jak okna povolit. Test:
  `overit_dialogy.mjs` (+3, bez opravy 2 selhání).
- **Technická specifikace vypisuje jen započítané pásy (N41b).** Věta
  o opláštění po stěnách se skládá z pásů, které jádro opravdu spočítalo.
  Pás nad horní hranou prosklení nebo pod předchozím pásem už ve specifikaci
  není. Test: `test_oplasteni_zapnuti.js` (+5, bez opravy 2 selhání).
- **Hlavní správce v Nastavení (#278).** Administrátor v Nastavení →
  Uživatelé vidí, jestli je na serveru nastavená proměnná `ADMIN_EMAIL`.
  Pokud chybí, dostane varování s návodem.

### D2 — bezpečnost (B57, B58, B61, B62, B68) a meze v dokumentaci

- **B57:** `/api/zdravi` už anonymně nehlásí, jestli je nastavený hlavní
  správce. Údaj dostává jen administrátor v `/api/ja` a v odpovědi na
  přihlášení (viz #278).
- **B58:** kniha smazaných účtů jde s oběma zálohami. Obnova ze serverového
  otisku ji doplní, existující záznam nepřepíše a u e-mailu, pod kterým žije
  účet, nic nezapíše.
- **B61:** server odmítne nový zámek, jehož číslo nesedí na data zakázky
  nebo nemá značku `cisloPapir`. Dřív tudy prošla „odeslaná“ nabídka pod
  novým číslem bez porovnání. Administrátorovi při změně čísla server
  razítko dál srovná (B56).
- **B62:** u existujícího zámku bere server `kdo`, `popis` a `sablona`
  z uložené verze. Z `tisky[]` a `odemceni[]` platí uložený začátek:
  přidávat se smí, přepsat ani ubrat ne (`uloZamekRazitkaDrz`).
- **B68:** textová pole firmy mají kontrolu typu a délky (2 000 znaků,
  u kapitol 20 000).
- Nový dokument **`BEZPECNOST_MEZE.md`**: B65–B67 a zbytkové meze B61/B62.

Testy: `test_prava.mjs` (534, +12), `test_obnova.mjs` (+4), `test_firma.js`
(+4), `overit_zobrazeni.mjs` (+2). Šest nových mutací (150 celkem), všechny
chycené. Testy, které zakládaly zámek bez čísla, teď dělají zámek stejně
jako aplikace. Staré zámky zapisují rovnou do úložiště, jako by tam ležely
odjakživa.

---

## v23.9.2 — 23. 9. 2026

### Skrýt / srolovat u všech karet Kalkulace OCK; skrytí se obchodníkovi projeví hned

Zadání J. V.: „přidej skrývací a rolovací tlačítka do všech sekcí kalkulace
OCK a prověř funkčnost skrývání pro obchodníky. Přijde mi, že když vyberu
skrýt, tak obchodník sekci stále vidí."

**Co bylo špatně.** Volbu zobrazit / skrýt / srolovat měly jen sekce
tabulky (Hrubá OCK, Opláštění, Volitelné, Režie), Příplatky, Detail
mezivýpočtů a Interní poznámky. Karty Zadání šachty, Opláštění po stěnách,
Dimenze profilů, Práce a režie, Cenová kalkulace, Sleva, Obchodní
zaokrouhlení a Cenová nabídka (CN) ji neměly vůbec. A hlavně: obchodník
dostával nastavení zobrazení jen při přihlášení. Kdo měl aplikaci otevřenou
(stránka běží i celé dny), viděl skrytou sekci dál až do obnovení stránky.
Změřeno v prohlížeči: v jednom okně skrytí fungovalo, u už přihlášeného
obchodníka se neprojevilo.

**Co platí teď.**
- Všechny karty Kalkulace OCK mají v nadpisu stejný select a u srolované
  karty tlačítko „▸ rozbalit" (stejný vzhled jako Detail mezivýpočtů).
  Dimenze profilů zůstávají ve výchozím stavu sbalené. U PROJ se nic
  nemění.
- Přihlášený obchodník nebo vedoucí si nastavení zobrazení načte znovu
  každé 3 minuty a při každém návratu do okna (nejčastěji jednou za
  minutu). Překreslí se, jen když se něco změnilo. Administrátora to
  vynechává, aby mu stažení nepřepsalo neuložené zaškrtnutí.
- Kotva skryté sekce zmizí i z klouzající lišty (OCK i PROJ), aby
  neukazovala do prázdna.

Skrytá sekce se dál počítá, jen není vidět. Skrytím Zadání šachty by
obchodník přišel o možnost zadat rozměry, takže tuto volbu používejte
s rozmyslem.

Testy: `overit_zobrazeni.mjs` (+13 kontrol: select u každé karty, rozbalení,
skrytá karta i kotva u přihlášeného obchodníka, změna za chodu a její
vrácení).

### CI: harness overit_verzi nepadá den po commitu

Běh CI na main (commit 94a7267 z 22. 9., spuštěný 23. 9.) selhal ve dvou
harnessech, ačkoli týž commit na testu den předtím prošel. `overit_verzi.mjs`
vrací verzi z gitu příkazem `build.py --ver …` a pojistka data (od 20. 8.)
verzi ze včerejška odmítla — i v bloku `finally`. V `dist/` tak zůstala verze
z lokálního buildu a `overit_zobrazeni.mjs` narazil na blokující překryv
„nesoulad verzí". Aplikace ani ostrý web to nezasáhlo (Netlify verzi jen
přebírá). Návrat verze teď pojistku vědomě obchází (`KNG_VERZE_MIMO_DEN=1`).
Ověřeno nad stavem main: bez opravy harness spadne, s ní 7/7 a
overit_zobrazeni 121/0.

---

## v23.9.1 — 23. 9. 2026

### Nová tuzemská zakázka už nehlásí falešný rozdíl ceníku (K9-N31)

Nález z 9. testovacího kola. **Co bylo špatně:** každá nová tuzemská
zakázka hned po založení ukazovala lištu „Ceník v této kalkulaci se liší od
dnešního ceníku aplikace – 1 položka … −100 %". Šlo o položku označenou
„jen zahraničí": přehled ji srovnává s ceníkem složeným pro tuzemskou řadu,
kde je nulová, kdežto nová zakázka brala holý ceník aplikace. Na cenu to
vliv nemělo, obchodník ale dostával planý poplach.

**Co platí teď:** nová zakázka i nová varianta dostanou ceník už složený pro
tuzemskou řadu — položky „jen zahraničí" se zahraniční cenou jsou na nule,
stejně jako po přepočtu (`novaVariantaData` v `zakazka.js`). Test:
`test_cenik_rady.js` (4 kontroly; bez opravy dvě selžou).

---

## v22.9.22 — 22. 9. 2026

### Jedno číslo varianty — platí číslo na papíře (#320)

Rozhodnutí J. V.: „platí číslo na papíře, nové klony dostanou příponu shodnou
s pořadím a odeslaným nabídkám zůstane číslo, se kterým odešly."

**Co bylo špatně.** Varianta měla dvě čísla. Dokumenty (nabídky OCK i PROJ,
krycí listy) číslovaly podle POŘADÍ v zakázce — druhá varianta …555.2 —
kdežto zámek odeslané nabídky, seznam variant, archiv, hlášky i serverová
kontrola čísla (B56) podle přípony klonu, kterou první klon dostal .1.
Změřeno: druhá varianta odešla zákazníkovi jako 0555.2, v zámku stála
0555.1 a číslo 0555.2 v aplikaci patřilo jiné nabídce než na papíře. Číslo
podle pořadí se navíc posouvalo: po smazání dřívější varianty nesl dotisk
téže odeslané nabídky jiné číslo, než jaké odešlo.

**Co platí teď.** Číslo je jedno — přípona varianty — a berou ho odsud
dokumenty, zámek, seznamy i server. Nová varianta (klon, alternativa
z archivu, duplikát) dostane příponu podle pořadí: druhá .2, třetí .3.
Po smazání varianty se její číslo znovu nepoužije — další dostane číslo
nad maximem (…555.4 místo uvolněného .3), protože číslo, které jednou
padlo, nesmí patřit jiné nabídce. Název klonu nese totéž číslo
(„Varianta 3" = .3).

**Uložené zakázky.** Při prvním načtení se jednou přečíslují podle pořadí
— tedy na přesně to číslo, které jim dosud tiskly dokumenty. Týká se to
i odeslaných variant: jejich papír nesl číslo podle pořadí. Od té chvíle se
číslo nemění ani po smazání jiné varianty (značka `priponySchema`).
Samotného zámku se migrace nedotkne — `zamek.cislo` je v klíči zámku
a zůstává, jak byl pořízen; lišta zámku ale ukazuje číslo z papíru.

**Server (B56).** Nový zámek nese značku `cisloPapir` (je v klíči zámku,
nedá se sundat) a server u něj hlídá celé číslo včetně přípony —
přečíslovat odeslanou nabídku .2 na .7 obchodník nesmí. U starých zámků se
hlídá jen základ čísla; jinak by migrace sama zablokovala každé uložení
zakázky se starou odeslanou variantou.

**Mez.** Nabídka odeslaná před touto změnou, u níž se mezitím smazala
dřívější varianta, nese na papíře jiné číslo, než jaké jí dává pořadí dnes.
Kolik variant tehdy existovalo, se nikde nezapisovalo — zůstává jí číslo,
které aplikace ukazovala naposledy.

Testy: `test_zamek.js` oddíl #320 (20 kontrol: dokument = zámek u každé
varianty, číslo drží po smazání dřívější varianty, znovunačtení
nepřečísluje, migrace starého zámku bez zásahu do klíče, duplikáty
z v22.9.16 se třemi nulami, značka v klíči), `test_prava.mjs` (10: stará
zakázka se starým zámkem se po migraci uloží, změna základu u starého
zámku i přečíslování přípony u nového se odmítnou, sundaná značka → 409),
`overit_online.mjs` 10e (stará zakázka v prohlížeči: lišta i dokument
nesou .2), `overit_lista.mjs` (klon .2 a nabídka ho vytiskne pod týmž
číslem). Upravena očekávání starého číslování v `test_archiv`, `test_seznam`
a `test_zakazka_duplikace`. Tři nové mutace, serverových mutací je 144.

---

## v22.9.21 — 22. 9. 2026

### Dávka R5 z revize v22.9.9 — testy říkají pravdu o tom, co neověřily

Aplikace se v této dávce nemění; mění se to, co o ní hlásí testy.

**Přeskočený harness už není „prošlo" (T3).** Harness bez firemního
podkladu (wordové šablony, příručka obchodníka) končil kódem 0, takže CI
psalo „OK" a `spust_testy.sh` „✓ prošlo". Souhrn hlásil „všechny prošly",
zatímco pět harnessů — příručka, nabídka PROJ ve Wordu, šablona nabídky,
šablony online a smlouvy — v CI nikdy neběželo. `preskoc()` teď končí
vlastním kódem 4; `spust_testy.sh` ho počítá jako PŘESKOČENO s důvodem
a CI ho vypíše jako „PŘESKOČENO" i jako upozornění v přehledu běhu. Souhrn
místo „159 prošlo" říká „155 prošlo, 6 přeskočeno" a vyjmenuje je.

**Selhání před přeskočením se nezamete (T2).** `overit_sablony_online.mjs`
pouští pět kontrol přísného režimu ještě před hledáním šablony — a když
šablona chyběla (v CI vždy), skončil kódem 0 i se selháním. Harness teď
předává `preskoc()` svůj stav a selhání před přeskočením je selháním
harnessu. Že to dělá každý harness s kontrolou nad přeskočením, hlídá
nová sada.

**Chybějící playwright (T5).** Kód 2 se dosud nepočítal nikam a harness,
který playwright importuje (ESM proměnnou `NODE_PATH` nečte), padal bez
místního `node_modules/playwright` jako selhání s radou „npm i -g
playwright", která mu nepomůže. Obojí je teď přeskočení s radou
„v kořeni: npm i playwright".

**Obnova proměnné v testu (T5).** `test_prava.mjs` po bloku B54 vracel
`ADMIN_EMAIL` přiřazením — u nenastavené proměnné tím zapsal řetězec
„undefined". Nenastavená teď zůstane nenastavená.

Nová sada `src/test_harness_podklady.js` nezkouší text skriptů, ale jejich
chování: spouští skutečné `preskoc()`, skutečný krok z workflow a skutečnou
funkci `spust_prohlizec` nad podstrčenými harnessy s kódy 0, 1, 2, 4
a s chybějícím playwrightem. Nad skripty před opravou 16 selhání z 21.

---

## v22.9.20 — 22. 9. 2026

### Dávka R4 z revize v22.9.9 — server a mutační nástroj

**Výsledek nově odeslané nabídky ověří server (B59).** Oprava B53 chrání
zmrazený výsledek odeslané nabídky PO zamčení, jenže ten výsledek do té doby
pořizoval jedině prohlížeč a server ho při vzniku zámku převzal, jak přišel.
Upravený klient tak mohl zamknout nabídku s jinými čísly, než dávají data
(třeba s větší slevou, než smí schválit), a B53 ji pak chránil jako pravdu.

Server teď výsledek každého NOVÉHO zámku přepočítá tímž jádrem a porovnání
zapíše do zámku jako razítko: shoda / nesouhlasí / neověřeno. Výsledek skládá
jediná funkce `zamekVysledekSpocti` v `zamek.js` — tou ho pořizuje prohlížeč
při tisku i tou ho ověřuje server, aby se dva opisy téhož vzorce časem
nerozešly. Razítko píše výhradně server: u nového zámku ho spočítá, u zámku,
který už v databázi je, ho převezme z uložené verze. Klient ho tedy
nepodvrhne ani nesmaže.

Rozpor uložení **neodmítne** — vědomé rozhodnutí. Papír v tu chvíli už
odešel a odmítnutí by jen nechalo variantu v databázi odemčenou a dál
upravitelnou, což je horší stopa než zámek s rozporem zapsaným natrvalo.
A poctivého obchodníka se stránkou načtenou těsně před nasazením nové verze
by zablokovalo: jeho čísla spočítalo starší jádro a papír nese právě ta.
Rozpor proto hlásí hned hláška po uložení a trvale lišta zámku u každého,
kdo variantu otevře (i se jménem verze, která výsledek spočítala).

Ověřeno v prohlížeči: nabídka zamčená skutečným tiskovým náhledem má
u serveru shodu (po cestě přes síť i přes `importZakazka`), upravený klient
dostane varování a rozpor v liště.

**Mutace na větev role u B56 (T5).** Dosavadní mutace vypínala celou
kontrolu čísla odeslané nabídky; nově se zkouší i to, že by kontrola běžela,
ale nikoho nezastavila. Přibyly čtyři mutace B59. Serverových mutací je 141.

**Přerušený mutační běh vrátí zmutovaný soubor (T5).** V 19. kole zůstal
po přerušení v pracovní kopii rozbitý serverový soubor. `mutace.mjs` teď
na SIGINT, SIGTERM i SIGHUP nejdřív vrátí právě zmutovaný soubor, pak
ukončí běžící sadu, počká na ni (jinak po ní v kontejneru visí zombie)
a skončí kódem 130. Sady se kvůli tomu spouštějí asynchronně — se
synchronním `execFileSync` by se obsluha signálu dostala ke slovu až po
doběhnutí všech mutací. Hlídá to nová sada `netlify/test_mutace.mjs`:
skutečný běh s podstrčenou čekající sadou, oba signály, soubor bajt po
bajtu, žádný visící proces.

---

## v22.9.19 — 22. 9. 2026

### Dávka R3 z revize v22.9.9 — pojistky ceníku

**Značka prázdného ceníku se sundávala sama (N33).** Pravidlo „jediné
nenulové číslo dokazuje skutečné ceny" počítalo s tím, že vynulovaný ceník
má nuly všude. Sestavení ale nese skutečné sazby DPH (zákonné, ne firemní
data) — OCK 12 % a předvolby, PROJ 21 %. Každý ceník tak „měl čísla" a při
otevření zakázky se značka prázdného ceníku sundala; u uzamčené varianty
natrvalo, i s červenou lištou a zábranou tisku nad nulovými cenami. Za
důkaz cen se nově nepočítají sazby a předvolby DPH, přirážka, procenta
a kurz. Test se ptá přímo výchozích ceníků ze sestavení, ne umělé fixtury
s `dph: 0`.

Harness `overit_program` na té chybě nevědomky stál: jeho „ceník projekce
s čísly" byl ve skutečnosti samé nuly se sazbou DPH. Dostal jednu
smyšlenou hodinovou sazbu a přibyl případ ceníku PROJ samých nul se sazbou
DPH, kterému značka zůstat musí.

**Návrat do tuzemska u položky jen pro zahraničí (N38).** Tuzemská řada má
u takové položky nulu, návrat ale dosazoval hodnotu z ČR sloupce ceníku
(změřeno: 50 000 místo 0). Přepočet při dalším otevření pak hlásil „Změnila
se 1 cena", ačkoli se nic nezměnilo. Návrat bere hodnotu ze složené
tuzemské řady — tatáž funkce jako přepočet.

---

## v22.9.18 — 22. 9. 2026

### Dávka R2 z revize v22.9.9 — kde se ztrácela nebo tiše ukládala práce

Všechny čtyři nálezy revize ověřila čtením kódu; tady jsou poprvé
**změřené v prohlížeči** — každý test nad kódem před opravou selže.

**Ruční přihlášení po vypršení relace (N34).** Posluchače „uživatel něco
udělal" sedí na celém dokumentu a přihlašovací okno je v tomtéž dokumentu:
napsání hesla značku nastavilo dřív, než se člověk přihlásil. Poslední
zakázka se pak neotevřela (změřeno: místo ní prázdná zakázka s firemní
přirážkou) a aplikace hlásila neuložené změny, které nikdo neudělal. Oprava
N12/N13 tak platila jen pro F5 se živou relací. Události z přihlašovacího
okna se nově nepočítají; ochrana rozdělané práce zůstává.

**Společné dodatkové texty po nasazení ceníku (N35).** Nasazení platného
ceníku vyměňuje výchozí ceník celý — a texty vlité po přihlášení tím
zmizely, podle toho, který požadavek doběhl dřív; po zveřejnění nového
ceníku pokaždé. Texty se teď vlévají znovu po každé výměně ceníku.

**Duplikace s neuloženými změnami (N36).** Dotaz se ptal jen režimu složky,
který je vypnutý — v online režimu se nepoložil nikdy a duplikace práci
tiše zahodila. Nově se ptá jako otevření jiné zakázky (uložit / zahodit /
zůstat) a od předlohy se odpojí toutéž funkcí jako „Nová zakázka", která
ruší i naplánovaný autosave předchozí zakázky.

**„Vrátit původní ceny" v obnovené záloze (N37).** Větev vrácení prohlásila
zakázku za uloženou — u zálohy z prohlížeče, která na serveru není, tím
autosave i varování při zavření okna ztichly. U zálohy se to už neděje;
u zakázky ze serveru ano (jinak by první klik uložil odmítnuté ceny).

---

## v22.9.17 — 22. 9. 2026

### Dávka R1 z revize v22.9.9 — rychlé opravy

Pořadí dávek schválil J. V. („ano, začni dávkou R1"). Tři z oprav jdou za
mnou: B60 a protokol poznámek vznikly s jediným textovým polem poznámek
(#311), a B63 s tím, že dodatkový text vidí každý (#310).

**Duplikace zakázky (N32 + B60).** Všechny varianty duplikátu dostávaly
příponu 0, tedy v zámku, v seznamu variant i v hláškách tři nabídky pod
holým číslem; test to dokonce zafixoval. Nově přípony podle pořadí (holé
číslo, .1, .2) a nejvyšší přípona odpovídá duplikátu, ne předloze. Duplikát
navíc nesl celé jediné textové pole poznámek — zápisky o jednání s jiným
zákazníkem —, ačkoli dialog tvrdí, že se poznámky nekopírují. Už nenese.

**Dodatkový text v zamčené zakázce (B63).** Pole textu pod položkou se ptalo
jen na zámek varianty. V zakázce jen ke čtení text přijalo a po F5 byl pryč;
v náhledu cizího uživatele by ho administrátor zapsal i na server. Teď ho
hlídá týž obal jako ostatní zápisy (náhled, zámek čtení, zámek varianty).

**Varování u stěny s nulovou plochou (N39).** Tvrdilo, že se čelní stěna
bere ze světlíků — stav před #295. Dnes říká pravý důvod: otvory dveří
a portálů zaberou celou stěnu (nízká šachta s mnoha nástupišti), a totéž
umí i u zadní stěny průchozí šachty.

**Protokol zakázky vidí úpravu poznámky (N41).** Od #311 se poznámka píše do
jediného pole a protokol porovnával jen počty v seznamech — úprava v něm
nebyla vůbec. Zapisuje se, že se poznámka změnila a o kolik znaků, nikdy
obsah. Porovnává se text, který uživatel vidí, takže první uložení pole
u starší zakázky se za změnu nevydává.

**Obnova společných dodatkových textů ze zálohy (B64).** Zapisovala je
doslova; nově projdou toutéž očistou jako běžný zápis (strop délky, počtu
a tvaru). Nová mutace to hlídá, chycená — celkem 136.

**Cenový test režimu po stěnách (T1).** Dosavadní kontrola byla rovnost
z konstrukce a cenu neměřila — proto prošel N31. Nově: na 128 zadáních
(oba modely) se náklad opláštění hýbe stejným směrem jako plocha, a regrese
N31 — u průchozí šachty zaškrtnutí světlíku nad dveřmi v režimu po stěnách
nemění základ čelní ani zadní stěny a cenu nesníží. Ověřeno, že nad jádrem
v22.9.9 sada padá (24 selhání), nad dnešním prochází.

Každá oprava je ověřená i opačně: test nad kódem před opravou selže.

**Mimo R1 se při práci ukázal nový nález, ne k opravě bez rozhodnutí:**
číslo varianty v dokumentu (index v zakázce: druhá varianta „.2") se liší
od čísla v zámku, v hláškách a na serveru (přípona klonu: první klon „.1").
U odeslané nabídky tak zákazník má na papíře jiné číslo, než jaké o ní
aplikace ukazuje. Zapsáno do roadmapy jako #320 s otázkou.

---

## v22.9.16 — 22. 9. 2026

### Vnější lešení je u interiérové šachty zase příplatkem

Pokyn J. V. večer: „vnější lešení vrať do příplatkových položek."

Oprava K1 z odpoledne (v22.9.12) ho u interiérové šachty vyřadila ze
základní ceny **i z příplatků**. Rozhodnutí přitom znělo „primárně
nenabízet" — tedy nedávat do základní ceny, ne zakázat. U interiérové šachty
je teď vnější lešení **vždycky příplatkem**: do základní ceny se tam dostat
nemůže, zákazník si ho ale doobjedná. Cena příplatku je tatáž jako na
exteriérové šachtě (obvod lešení × výška + fixní část). Nabídka u něj tiskne
cenu, specifikace „lze doplnit viz příplatkové ceny" a kapitola IV. dál žádá
lešení po objednateli, dokud si ho neobjedná.

### Technická specifikace se řídí cenou (P8/6 statika, P8/7 lešení)

**Statika:** „statiku nastav tak, ať dokument respektuje to, co je v ceně."
Pole OVĚŘOVACÍ STATICKÝ VÝPOČET KONSTRUKCE mělo pevné „ano" a šlo přepsat na
„ne", zatímco statika v ceně zůstala — a naopak. Nově je **odvozené**: „ano",
když je v Kalkulaci OCK položka STATICKÉ POSOUZENÍ s nenulovým množstvím,
jinak „ne". Na obrazovce je jen ke čtení a říká, kde se statika vypíná
(množstvím 0). Statika zdarma (cena 0, množství nenulové) je pořád „ano" —
dělá se.

**Lešení kolem OCK:** schválený návrh k P8/7 chtěl srovnat specifikaci
i kapitolu IV.; oprava K1 srovnala jen kapitolu. U exteriérové šachty
s lešením v ceně tak dokument tvrdil v jedné sekci „je součástí dodávky"
a v sekci SOUČÁSTÍ DODÁVKY NENÍ „zajistí objednatel". Ten řádek se teď
v tom případě **vynechá** — stejně jako sokl od 16. 9. Mimo tenhle případ
volí text dál obchodník.

**Ruční hodnota se nemaže.** Zůstává v datech a obrazovka ukáže, že se
nepoužije. Vrátí se, kdyby cena přestala rozhodovat.

U odeslané nabídky se znění řídí zmrazeným výsledkem, takže se zpětně
nezmění — kromě případu, kdy ruční text ceně odporoval; takový dokument si
odporoval už při odeslání.

### P8/5 montáž — uzavřeno bez zásahu

„Počet lidí na montáž neřeš." Čtyřka v kódu zůstává. Tím je uzavřených všech
devět voleb P8 (#285).

---

## v22.9.15 — 22. 9. 2026

### Zahraniční zakázka má po přepnutí sazbu DPH 0 %

J. V. ke snímku zahraniční zakázky se sazbou 12 %: „sazba DPH se při
přepnutí na zahraniční ceník nepřepíná na 0 % … to by bylo optimální."

Pole pro zahraniční sazbu DPH přibylo dávkou N18 (v22.9.13), jenže
zveřejněný ceník ho nemá vyplněné a ceník se během testu nemění. Přepnutí
tedy sazbu nechalo tuzemskou. **Prázdná zahraniční sazba DPH teď znamená
0 %**, ne „jako v ČR" — dodávka s montáží do zahraničí se běžně fakturuje
bez české daně. Výslovně zadaná sazba v ceníku má přednost; kdo chce
i v zahraničí českou sazbu, zapíše ji. Návrat zakázky do tuzemska vrátí
tuzemskou sazbu a ruční volba obchodníka se nepřepisuje nikdy (#177).

**Výchozí nula se do ceníku neukládá**, takže nemění jeho otisk ani verzi.
Doplňuje se na třech místech, která musí mluvit stejně: přepnutí varianty,
dnešní ceník pro přepočet při otevření a složení zahraniční řady. Kdyby ji
znalo jen přepnutí, přepočet by prázdné zakázce při příštím otevření vrátil
tuzemskou sazbu.

Nabídka měla u sazby podmínku „do 15 % snížená, jinak základní" a tiskla by
**„DPH 0 % (snížená sazba)"**. Nulová sazba má teď vlastní jméno — nulová,
v angličtině *zero*, v němčině *Null*.

Přepnutí se dál odmítne nad zahraničním ceníkem, který nemá **žádnou
výslovnou** odchylku — samotná výchozí nula k přepnutí nestačí, jinak by se
zakázka tvářila jako zahraniční s tuzemskými cenami.

Zakázky přepnuté do zahraničí před touhle dávkou si svou sazbu nechávají.
Nulu dostanou přepnutím zpět do tuzemska a znovu do zahraničí, nebo výběrem
v hlavičce.

---

## v22.9.14 — 22. 9. 2026

### V zamčené zakázce se uložení nenabízí, odemyká se na jednom místě (N25)

Tohle očekávání se během dvou dnů změnilo dvakrát, a proto stojí za to mít
celý vývoj pohromadě.

Do 21. 9. bylo tlačítko „Uložit zakázku" v zakázce jen ke čtení **mrtvé**:
vypadalo jako tlačítko a kliknutí neudělalo nic. Jediná zmínka o tom, proč,
skončila v kartě Databáze, kam se v tu chvíli nikdo nedívá — uživatel
odcházel s dojmem, že je práce uložená (nález N4).

21. 9. se tedy oživilo a přejmenovalo na „🔒 Odemknout a uložit". Jenže ani
to akci nedokončilo: zůstala hláška o režimu čtení, nic se neuložilo
a otevřel se panel Zakázky online. Uživatel měl před sebou tlačítko, které
slibovalo dvě věci a neudělalo ani jednu (N25).

Rozhodnutí J. V. 22. 9.: **tlačítko u otevřené zakázky nenabízet.** V režimu
čtení se proto nekreslí vůbec a lišta začíná „Načíst zakázku". Odemčení má
jedno místo — lištu zámku nad Kalkulací OCK, Kalkulací PROJ i oběma ceníky,
kde je i důvod, smí-li odemykat jen někdo jiný.

**Zábrana zápisu zůstala v kódu, ne v nedostupnosti prvku.** `zakUlozUI()` se
dál ptá `zamekCteniStop()`: vede sem i automatické ukládání a klávesnice.
Odznak „jen ke čtení" už neposílá na tlačítko, které neexistuje.

### Dialog o přepočtu mluví česky (K5)

Vycházelo z něj „přepočítala se na **nová verze**. **Změnilo se 3** ceny."
Číslo verze se skládalo v 1. pádě a dosazovalo do věty, která žádá 4. pád,
a sloveso bylo napsané jednou pro všechny tvary počtu.

Věta je teď samostatná funkce, takže se dá změřit testem bez otevírání
dialogu a bez vyrábění zakázky s přesným počtem změněných cen. **Nula patří
do tvaru „0 cen"**, ne mezi 2–4; dosavadní podmínka `zmen < 5` to nehlídala.

### N28 — odpověď, ne oprava

Dvě zakázky v ostré databázi nesou uvnitř uloženého ceníku značku zahraniční
řady, ačkoli jejich varianta je česká. **Na výpočet to nemá vliv** (o řadě
rozhoduje `cenikRada`, značka v ceníku je až druhá v pořadí) a klon počítá
správně. **Na zveřejnění ceníku taky ne**, a to dvakrát pojištěně: podklad se
od značek čistí před odesláním a nad tím stojí pojistka, která zveřejnění
zastaví, kdyby se zahraniční ceník vydával za tuzemský.

Rozhodnutí J. V.: **migrace ostré databáze se nedělá** — riziko převyšuje
užitek. U odemčené zakázky značka zmizí sama při nejbližším uložení; u
odeslané je uložený ceník doklad o tom, co odešlo zákazníkovi. Zapsáno do
roadmapy jako #316, v kódu se nemění nic.

---

## v22.9.13 — 22. 9. 2026

### Zahraniční řada ceníku umí i sazbu DPH (N18)

Po přepnutí zakázky na zahraniční ceník naskočila zahraniční globální
přirážka a ceny se přepsaly, ale **sazba DPH zůstala tuzemská**. Zahraniční
nabídka se tiskla v eurech s českou sazbou.

Nebylo to chybějící pravidlo, ale **chybějící pole**. Sazba DPH je sledovaná
ceníková cesta úplně stejně jako globální přirážka, takže mechanismus pro ni
existoval. Administrátor ji ale neměl kam zadat: sloupec „Cena Zahraničí" se
kreslí jen u řádků tabulky a sazba DPH v tabulce není, je to hodnota
hlavičky. Dialog přepnutí přitom sliboval správně, že se sazba přepne, má-li
pro ni ceník odchylku.

Pole je teď v obou cenících, u přirážky. **Nula je platná hodnota**,
přenesená daňová povinnost, a od prázdného pole se liší: prázdné znamená
„jako v ČR". Ověřeno testem, ne čtením kódu, protože přesně tenhle rozdíl se
v pravdivostní podmínce ztratí.

Poznámka u ceníku PROJ tvrdila, že sazby DPH jsou celé společné s OCK.
Společné jsou **předvolby**; vybraná sazba nabídky zůstává projekci vlastní,
a proto má i vlastní zahraniční odchylku.

**Ceník se touhle dávkou nezveřejňuje.** Sazbu do ostrého ceníku zadá J. V.
sám, až bude oprava odsouhlasená.

---

## v22.9.12 — 22. 9. 2026

### Interiérová šachta neplatí lešení, které se u ní nestaví (K1, P8/7)

Rozhodnutí J. V.: „u interiérové šachty vnější lešení primárně nenabízet."

Dělení volitelných položek podle typu šachty v jádře existovalo od začátku,
háky a sokl jen venku, zábradlí jen uvnitř. **Vnější lešení do něj nikdo
nedopsal**, takže ho interiérová zakázka platila v základní ceně. Nově se
u ní nenabízí ani mezi volitelnými, ani mezi příplatky.

Dvě místa se musela srovnat spolu s tím. Nabídka vracela u chybějícího
příplatku vždycky „v základní ceně", což by u interiérové šachty tvrdilo, že
lešení v ceně je, ačkoli v kalkulaci není vůbec; teď rozlišuje **„je
v základní ceně"** od **„u téhle šachty neexistuje"** a v druhém případě
tiskne pomlčku. Technická specifikace u interiérové šachty říká, že lešení
zajistí objednatel, místo dosavadního odkazu na příplatkové ceny.

**Kapitola IV. si přestala odporovat se specifikací.** Žádala po objednateli
zajištění montážního lešení i tehdy, když specifikace u téže zakázky říkala,
že vnější lešení je součástí dodávky. Zákazník si mohl vybrat výklad, který
je pro něj levnější. Odrážka teď zmizí, právě když je lešení v dodávce, a to
ve všech třech jazycích kapitoly.

**Testy:** čtrnáct kontrol, které bez opravy padají. Interiérová zakázka
o položku zlevní a přepínač s ní nehne, exteriérová se nezmění, a to v obou
režimech výpočtu.

---

## v22.9.11 — 22. 9. 2026

### Světlík se počítá k té stěně, na které je nástupiště (#296)

Rozhodnutí J. V.: „zadní světlíky patří pochopitelně na zadní stěnu."

Počet světlíků byl správný, je jich tolik, kolik je nástupišť. Všechny se
ale sčítaly do položky **čelní stěny**, a zadní stěna si svůj pás odečítala,
aby se plocha nepočítala dvakrát. Dvě věci na tom byly špatně. U průchozí
šachty vycházela položka čelní stěny **větší než celá čelní stěna**, na ostré
zakázce 75,16 m² proti 37,9 m². A protože čelní a zadní stěna mají
u exteriérové šachty jiné sklo, počítaly se zadní světlíky **sazbou čelního
skla**.

Nově nese čelní položka jen nástupiště A a pás nad zadními dveřmi je
obyčejné sklo zadní stěny. Od zadní stěny se proto odečítají už jen dveře.

**Celková plocha skla se nemění**, přesouvá se jen podíl mezi stěnami.
Změřeno na zkušební průchozí šachtě 2 plus 2, obojí 71,97 m²:

| šachta | před | po |
|---|---|---|
| exteriérová | 978 000 Kč | 986 000 Kč |
| interiérová | 804 000 Kč | 804 000 Kč |

Exteriérová podražila proto, že zadní sklo je dražší než čelní, a zadní
světlíky se teď počítají tím, čím doopravdy jsou. Interiérová má obě stěny
ze stejného skla, takže se nehne vůbec. Neprůchozí šachty se změna netýká,
nemají nástupiště C.

Zamčené nabídky zůstávají, jak jsou, mají zmrazený výsledek. Rozpracovaná
průchozí exteriérová zakázka se po otevření přepočítá.

---

## v22.9.10 — 22. 9. 2026

### Roadmapa se dá vydat z repozitáře (#312)

Generátor roadmapy v repozitáři nebyl. Žil v pracovní kopii mimo GitHub,
což mělo dva důsledky. Kdo měl po ruce jen repozitář, stránku přegenerovat
neuměl, a roadmapa proto zůstala na **v17.9.2**, zatímco aplikace byla o pět
buildů dál. A prohlížečový harness, který stránku kontroluje, se **od svého
vzniku jen přeskakoval** — třináct kontrol, které nikdy neběžely.

Z vydané stránky ze 16. 9. je nově **šablona**: vyříznutá data nahradila
značka, kam je generátor vkládá. Vzhled a vykreslení se tedy mění v šabloně,
data v JSONu, a obojí je v repozitáři.

```
python3 roadmapa/roadmapa.py --kontrola   # jen pravidla, nic nezapíše
python3 roadmapa/roadmapa.py              # → ROADMAPA.html + ROADMAPA.md
```

**Výstupy se necommitují** (stejný důvod jako u `dist/`): rozcházely by se
se zdrojem a každá dávka by nafoukla diff o půl megabajtu. Sada
`./spust_testy.sh --smoke` i CI si stránku před prohlížečovými harnessy
vyrobí samy, takže `overit_roadmapu.mjs` běží. Prošel napoprvé, 13 kontrol.

Kontrola pravidel je ve skriptu i v Node sadě. Dvě místa schválně: sada
hlídá repozitář v CI, skript hlídá i toho, kdo generuje mimo něj.

---

## v22.9.9 — 22. 9. 2026

### Sazba ATYP se bere vždy z ceníku, drobnosti v poznámkách, roadmapa (#298)

**#298 je rozhodnuté a zavedené.** Hlášený rozdíl 5 versus 6 hodin nevznikal
jiným vzorcem, ale jiným zdrojem sazby: zaškrtnutí ATYP sáhlo při chybějící
sazbě po náhradě ze sestavení, kdežto přepočet na platný ceník hodiny nechal,
jak byly. Rozhodnutí J. V.: sazba se bere vždy z ceníku, ať se ATYP spustí
automaticky nebo ručně, a co si obchodník přepíše, je jeho věc.

Obě cesty teď čtou touž hodnotu týmž způsobem. **Když ceník sazbu má, a to je
normální stav, dávají obě totéž** a rozdíl nemá jak vzniknout. Ruční přepis
zůstává nedotčený a uzamčené ani kvitované varianty se do přepočtu vůbec
nedostanou, takže odeslanými nabídkami to nehne.

**Interní poznámky v Kalkulaci PROJ dostaly ovládání sekce** (zobrazit,
srolovat, skrýt) stejně jako v Kalkulaci OCK. Vysvětlivka pod polem se
zkrátila na to podstatné: karta se netiskne.

**Roadmapa doplněna ke stavu v22.9.9.** Chyběly v ní položky **#267**
(dodatkový text místo množství v nabídce, v18.9.1) a **#268** (opláštění po
stěnách ve třech krocích, v18.9.2 až v21.9.4) — čísla padla v commitech
z 18. a 21. 9., ale záznam v pořadníku k nim nikdo nezaložil. Doplněny
z commitů, ne z odhadu. Pořadník končil 17. 9.; přibyly dávky z 18., 21.
a 22. 9. a hlavička je na dnešku.

---

## v22.9.8 — 22. 9. 2026

### Dodatkové texty zůstávají v aplikaci, zápisník je jedno pole (#310, #311)

**Dodatkový text pod položkou teď platí pro celou firmu (#310).** Od #267
se text píše do ceníku, jenže ceník se **zveřejňuje** — vydat kvůli jedné
větě novou verzi ceníku znamená novou verzi pro všechny budoucí nabídky.
Nikdo to nedělal, takže text zůstal v zakázce toho, kdo ho napsal, a nikdo
jiný ho neviděl. Pole navíc viděl jedině administrátor.

Nově jsou dvě úrovně, přesně podle zadání:

- **Aplikace.** Co napíše administrátor, se uloží na server a od příštího
  přihlášení se předvyplňuje všem. Zveřejněný ceník má přednost: kdyby ho
  společná mapa přebíjela, správce by změnu ve vydané verzi nikdy
  neprosadil.
- **Zakázka.** Pole vidí a upraví každý, ale jeho změna platí jen pro jeho
  nabídku. Výchozí text tím nikdo nepřepíše nedopatřením.

Odeslané nabídky se tím nemění. Zakázka si nese vlastní kopii ceníku, takže
pozdější úprava textu nesahá na to, co už zákazník dostal.

Texty putují i do **zálohy a obnovy**. Nový klíč, který záloha nenese, by
obnova tiše smazala — přesně kvůli tomu vznikl nález B9.

**Interní poznámky jsou jedno textové pole (#311).** Z karty zmizely štítky
druhu poznámky, zápisník jednotlivých záznamů i nahrávání příloh. V provozu
se zápisník používal jako jeden odstavec pod druhým, takže druh, autor a čas
u každé věty byly režie navíc; přílohy se navíc nosily přímo v souboru
zakázky a nafukovaly ho na hranici odeslatelnosti e-mailem.

**Nic se nesmazalo.** Model umí dál všechno, co uměl. Starší zakázky se
svými záznamy se v poli ukážou jako předvyplněný text a přílohy, které v nich
už jsou, jdou pořád stáhnout — jen nové přibývat nemůžou. Čtení přitom
zakázku nemění: kdyby se pole materializovalo při vykreslení, zakázka by se
sama označila za neuloženou, což je táž past jako u dnešních nálezů N12/N13.

**Karta se přestěhovala nahoru** — v Kalkulaci OCK mezi souhrn zakázky
a Zadání šachty, v Kalkulaci PROJ mezi souhrn a Cenovou kalkulaci PROJ.
Dosud stála úplně dole pod Detailem mezivýpočtů, kam obchodník musel projet
celou kalkulaci. Je to **jeden zápisník zakázky**, ne dva: co se napíše
v OCK, je vidět i v PROJ.

**Testy:** sedm serverových k novým textům a pět k úplnosti zálohy,
jedenáct modelových k očistě a přednosti ceníku, deset k textovému poli
a pět ke stavu obrazovky. Prohlížečový harness ověřuje obě nové polohy karty
i to, že se text nedostane do žádného dokumentu. Dvě nové mutace, celkem 135.

---

## v22.9.7 — 22. 9. 2026

### Mutace se teď kontrolují za vteřinu, ne za sedmnáct minut (#309)

**Co se stalo.** Dávka 4 změnila dva řádky, na které mířily starší mutace.
Mutace se tím staly nespustitelnými — jejich hledaný úsek se v kódu už
nenašel. Sady i harnessy v CI byly zelené, mutační job červený, a to až
po sedmnácti minutách běhu.

Je to chyba v **zadání mutace**, ne v kódu. Obě mutace jsou srovnané a obě
znovu ověřené jednotlivě: chytají se.

**Oprava u kořene.** Mutační skript umí `--kontrola`: projde všechna zadání
a ověří, že každé najde svůj úsek právě jednou. Nespustí přitom ani jednu
testovou sadu, takže je hotov za vteřinu. Běží nově v CI jako krok **před**
plným během a taky v běžné sadě `./spust_testy.sh` — tedy dřív, než se
vůbec dá pushnout.

Celý mutační běh po opravě: **131 ze 131 chycených**, žádné chybné zadání.
Mezi nimi všechny čtyři dnešní: zmrazený výsledek (B53), ADMIN_EMAIL (B54),
odchylky ceníku (B55) i číslo odeslané nabídky (B56).

---

## v22.9.6 — 22. 9. 2026

### Dávka 5: drobnosti, na kterých ale stojí důvěra v běh (#307, #308)

**Repozitář dostal `package-lock.json` (B11).** Jediná závislost byla
zapsaná rozsahem, takže si každé sestavení na Netlify mohlo vzít jinou
verzi, aniž by se v repozitáři cokoli změnilo. Zámek se generoval v čistém
adresáři: na místě by do něj `npm` zapsal i symbolické odkazy na globální
playwright z tohohle prostředí a jinde by pak `npm ci` spadl.

**Pravidla pořadníku teď kontroluje Node sada (N18).** `roadmap.json` je
jediný zdroj pravdy o tom, co je hotové, ale jeho pravidla hlídal jedině
generátor, který v repozitáři není. Dnes se soubor rozbil dvakrát a pokaždé
se to našlo ručně. Nová sada ověřuje přesně to, co vypisuje README
v roadmapě — nic navíc, aby nebyla přísnější než dohoda.

První běh rovnou našel položku **#295** ve stavu „hotovo", která si držela
„čeká na J. V.". Odpověď z dnešního rána je teď zapsaná přímo u ní, čekání
je pryč.

**Popisky tří bloků v matici práv nesly čísla, která už patří jinému
auditu.** Testy z 23. 8. se jmenovaly stejně jako nálezy z 9. 9.
Přeznačeny na řadu L, jak je to od začátku v souboru mutací.

**Návod ke zdrojákům popisoval dva prohlížečové testy, ne třicet sedm.**
Sekce dopsaná podle skutečného stavu: co harnessy pokrývají, že se pouštějí
globem (a proč), které se bez firemních podkladů přeskočí a co k tomu
potřebují za prostředí.

**N14 se sem nevrací** — vyřešila ji už dávka 2: nebyla to chyba kódu, ale
zastaralé očekávání testu.

---

## v22.9.5 — 22. 9. 2026

### Dávka 4: tři serverové pojistky (#304, #305, #306)

Společné všem třem: pravidlo existovalo, ale server ho neuplatňoval — hlídal
ho prohlížeč, nastavení webu nebo obsah požadavku.

**Prázdná `ADMIN_EMAIL` tiše vypnula ochrany hlavního účtu (B54).** Všechny
jsou psané jako „e-mail se rovná hlavnímu"; proti prázdné hodnotě se
nerovná žádná skutečná adresa. Vedlejší správce tedy směl hlavnímu účtu
změnit roli, vypnout ho, smazat ho, resetovat heslo i přepsat podpis — a
nikde se nic neozvalo. Že to hlásí kontrola zdraví, je málo: hlášení si
někdo musí přečíst, kdežto oslabení platí hned. **Tahle větev v testech
nikdy neběžela**, protože CI i mutační běh proměnnou vždycky dosadí.

Nově se chráněné cesty neobsluhují (503 — chyba není u volajícího, ale
v nastavení webu): správa uživatelů a obnova ze zálohy. **Přihlášení
a změna vlastního hesla zůstávají funkční schválně** — bez nich by se
závada nedala opravit zevnitř.

**Pojistku zveřejnění ceníku šlo vypnout vynecháním pole (B55).** Shoda ČR
ceny se zahraniční odchylkou se porovnávala výhradně proti odchylkám
z téhož požadavku. Stačilo je neposlat a pojistka mlčky vypadla — přitom
takový podklad je nejpodezřelejší. Server přitom uložené odchylky zná
vždycky a prohlížeč proti nim porovnával odjakživa.

Porovnává se proti sloučení uložených a příchozích. Samotné sloučení by ale
**umělo ceník zamknout**: kdo ruší víc než pět odchylek naráz, by neprošel,
protože se pořád porovnává proti tomu, co ruší. Proto se nepočítá položka,
jejíž ČR cena se tímhle zveřejněním nemění — taková z přepnuté varianty
pocházet nemůže, v ceníku je už dnes.

**Číslo odeslané nabídky hlídal jen prohlížeč (B56).** Server u něj
kontroloval jen délku. U čísla je to zákeřné: číslo určuje jméno souboru,
takže se změněným číslem spadne zakázka pod jiné jméno, uložená verze
k porovnání neexistuje a **všechny kontroly zámku se přeskočí**. Odeslaná
nabídka tak mohla dostat jiné číslo, než jaké má zákazník na papíře.

Pozná se to ze zámku samotného — drží si číslo z okamžiku odeslání — takže
kontrola funguje i tam, kde není s čím porovnávat. Neshoda: administrátor
smí (rozhodnutí z 15. 9.), ostatním se to odmítne. Zámky pořízené dřív
razítko čísla nemají a přeskakují se.

**Mez, kterou to nezavře:** kdo si upraví klienta, přepíše číslo i razítko
najednou. Výsledek je ale nová zakázka pod novým jménem a původní soubor
zůstává nedotčený, takže se stopa neztrácí.

**Testy:** devět kontrol k B54, třináct k B55 (osm modelových, pět
serverových přes skutečnou cestu) a sedm k B56. U všech tří ověřeno, že bez
opravy padají. Tři nové mutace, celkem 133.

---

## v22.9.4 — 22. 9. 2026

### Dávka 3: čísla už odeslané nabídky šlo přepsat beze stopy (#303)

Jediný **vysoký** nález bezpečnostního auditu. Od 15. 9. si zámek varianty
ukládá **celý výsledek výpočtu** a všechny dokumenty i přehledy berou částky
odtud. Otisk zámku ho ale nezahrnoval.

Dvě varianty lišící se **pouze** ve zmrazeném výsledku měly tedy shodný
klíč, kontrola zámku vrátila „v pořádku" a serverová pojistka porovnávala
jen `data` — ta jsou shodná. Razítko „kdo" se u existujícího zámku záměrně
přeskakuje, takže se nezměnilo ani ono.

**Cesta zneužití:** obchodník si stáhne vlastní zakázku, v JSONu změní
jedině `varianty[i].zamek.vysledek.ock` a pošle ji zpět. Od té chvíle tisk
téže „neměnné" nabídky, krycí list i celý přehled ukazují jiné peníze, než
jaké dostal zákazník — **bez jediné stopy**, protože `tisky[]` ani
`odemceni[]` nepřibudou. Táž mezera byla v obnově ze zálohy.

Změřeno před opravou: cena v zámku **912 000 → 1**, klíč zámku **shodný**,
kontrola v pořádku, `data` shodná.

Do klíče zámku proto přibyl **celý zmrazený výsledek**. První verze opravy
tam dávala jen krátký otisk (FNV‑1a, 32 bitů), aby se nepracovalo s 25 kB
na variantu — jenže FNV není kryptografická funkce a její kód je v každé
vydané stránce, takže kdo chce částky přepsat, dopočítá si k nim výplň se
shodným otiskem. U kontroly, která má hlídat podvrh, je to málo. Přesné
porovnání skulinu nemá a je to totéž, čím se o řádek vedle porovnávají
`data` uzamčené varianty. Zaplatí se to jen při ukládání, ne při
vykreslování, a celá zakázka se u téhož uložení stejně serializuje.

**Obě cesty jsou pokryté naráz** — ukládání i obnova volají tutéž kontrolu,
takže stačilo opravit klíč. **Starší zakázky se nerozbily:** klíč se skládá
čerstvě pro obě strany porovnání, takže zámek bez zmrazeného výsledku dává
null proti null. Ověřeno vlastní kontrolou.

Pět serverových kontrol včetně pojistky proti prázdnému testu (podvrh se smí
lišit **výhradně** ve zmrazeném výsledku, jinak by ho zastavila jiná
kontrola a test by neměřil B53). Ověřeno, že bez opravy dvě z nich padají.
Plus mutace „zmrazený výsledek se bere, jak přijde".

---

## v22.9.3 — 22. 9. 2026

### Dávka 2: po F5 se ztrácela rozdělaná práce (#301, #302)

**N12 a N13 byla jedna chyba se dvěma projevy.** Po obnovení stránky se
vracel prázdný formulář, ačkoli zakázka ležela na serveru — a s ní se
„ztrácela" ruční přirážka 40 %, kterou obchodník viděl přepsanou na
firemních 0,42.

Návrat k poslední zakázce se ptal, jestli se zakázka liší od otisku
pořízeného **při startu stránky**. Jenže mezi startem a tím dotazem proběhne
přihlášení, a to do čerstvé zakázky samo nasype **platný ceník** a **matici
zobrazení**. Zakázka se tím od otisku liší vždycky — takže se návrat
neprovedl **nikdy**.

Změřeno po refreshi: rozdíl proti otisku byl `marze` 0 → 0,42,
`montazHodKc` 0 → 1234, zmizely značky `ukazkove`/`prazdny` a přibylo
`cenikRazitko`. Ani jedné z těch změn se uživatel nedotkl.

**Přirážka se přitom nikdy neztratila** — ověřeno dotazem na server, kde
ležela správně i se značkou „nastavil jsem si ji sám". Jen se k té zakázce
nikdo nevrátil.

**Táž příčina byla i o úroveň níž — a projevila se jako nestabilita.**
Otevření zakázky se na totéž ptá taky a otevře nad tím **dialog** „máte
neuložené změny". Obě automatické synchronizace přitom běží v jednom
`Promise.all`, takže záleželo na jejich pořadí: sada padala zhruba **jednou
ze tří**. To je nejhorší druh chyby — takovému testu lidé přestanou věřit.

Opraveno u kořene: ptáme se `ONLINE_STAV.zmenaUzivatele` místo otisku,
a otisk se srovnává až **po všech načteních**, takže na pořadí nezáleží.
Ověřeno pěti běhy po sobě. Ten
příznak je v souboru odjakživa a nastavují ho posluchače na `input`,
`change` a klik — tedy **události od člověka**, schválně ne `set()`, protože
„zakázkou hýbe i sama aplikace". Táž věta platí i pro návrat k zakázce.
Ochrana rozdělané práce zůstává: kdo do formuláře sáhl nebo si kliknutím
obnovil zálohu, má příznak nastavený.

**N14 nebyla chyba, ale zastaralé očekávání testu.** Kód se chová přesně
tak, jak to 21. 9. vědomě zavedla dávka P2: značka „ukázkový / prázdný
ceník" se smí srovnat i u uzamčené varianty, ale **jen když jí obsah
odporuje** — u opravdu prázdného ceníku zůstane. Test přepsán na skutečné
pravidlo a měří teď i to, co starou kontrolu znepokojovalo: že se ceny
uzamčené varianty nezmění a že se doklad o prázdném ceníku nepřepisuje.

---

## v22.9.2 — 22. 9. 2026

### Dávka 1: harnessy, které nikde neběžely (#299, #300)

**Dva harnessy od 14. 9. vůbec nenastartovaly.** `overit_sod.mjs`
a `overit_nabidka_proj_word.mjs` končily hned při načtení chybou
*Cannot access 'KOREN' before initialization* — `const KOREN` stálo až pod
prvním použitím. `import` se vytahuje nahoru sám, `const` ne. **Sedm kontrol
smluv o dílo a plné moci tím osm dní neběželo nikde**, ani lokálně, ani
v CI, protože v CI tyhle sady nebyly. Změřeno před opravou: oba skončily
kódem 1.

**Ani po opravě by se ale nespustily** — wordové šablony mají napevno cestu
z cizího prostředí. Vznikl proto `nastroje/harness_podklady.mjs`: podklady
mimo repozitář se hledají i v adresáři z proměnné `KNG_PODKLADY`, a když
nejsou, harness se přeskočí **s vysvětlením** a kódem 0.

Táž vada byla ve čtyřech dalších a dvě z nich by **shodily CI**:
`overit_manual.mjs` padal na ENOENT nad neexistující složkou,
`overit_sablony_online.mjs` četl šablonu bez kontroly, takže padal uprostřed
běhu po polovině kontrol. `overit_roadmapu.mjs` mířil na cizí `file://`
cestu. A `overit_sablona.mjs` hledal výhradně šablonu CN **v7, která už
neexistuje** — bere se nejdřív v8 a vypisuje se, která to byla; „prošlo" nad
starou šablonou totiž nejde odlišit od ověření.

**CI pouštělo 10 harnessů z 37 — nově všechny.** Právě ve zbylých dvaceti
sedmi vyšly nálezy N12, N13 a N14. Jádro opravy ale není *doplnit seznam*,
nýbrž **zrušit ho**: týž příběh se odehrál už 21. 9., kdy se dva ruční
seznamy srovnaly — a zůstaly ruční. Harnessy se proto berou **globem**, a to
v `spust_testy.sh --smoke` i ve workflow. Nový soubor je v sadě sám od sebe.

Job „harnessy" je pouští v jednom kroku se `::group::` na soubor, takže se
**pokračuje i po prvním selhání** a v logu je vidět všechno rozbité najednou.
Limit zvednut na 45 minut. Job „testy" si nechává jen kouřový test.

---

## v22.9.1 — 22. 9. 2026

### P11: rozdíl 5 vs 6 hodin u ATYP pojmenován a zajištěn testem (#298)

Vzorec je v obou cestách **týž**. Liší se **zdroj sazby**:

- **zaškrtnutí ATYP** (ruční i automatické) vezme sazbu z ceníku, a když ji
  ceník nemá, použije **náhradu ze sestavení**;
- **přepočet na platný ceník** při otevření zakázky vrátí u chybějící sazby
  `null` a hodiny **vůbec nepřepočítá**.

Jedna cesta tedy má záchrannou hodnotu a druhá ne. Změřená citlivost
zaokrouhlení (základ 24 h, hodiny navíc −3,25): sazba 0,30 → **6 h**,
sazba 0,25 → **5 h**. Hlášený rozdíl vznikne i při nezměněné geometrii.

**Nesjednotil jsem to** — dát přepočtu tutéž náhradu znamená začít
přepočítávat tam, kde se dosud nepřepočítávalo, a to hne cenou existujících
zakázek. Čeká na rozhodnutí. Rozdíl mezi cestami teď drží test, aby se
nezměnil nikým nepozorovaně.

`README_ZDROJAKY.md` přestal psát číslo verze natvrdo — stálo v něm
„v7.9.2", zatímco archiv byl o víc než sto dávek dál.

---

## v21.9.18 — 21. 9. 2026

### Rozhodnutí J. V.: plocha čelní stěny a překlad platebních podmínek (#295, #283)

**Čelní stěna se v režimu po stěnách počítá jako celá stěna mínus otvory
dveří a portálů.** Varianta (b) z #295. Vzorec není nový — přesně tak se už
počítá zadní stěna u průchozí šachty, takže obě strany s nástupišti se teď
počítají stejně. `sirkaDveri` už obsahuje rámy, takže „dveře a portály" jsou
v jednom čísle. **Standardní režim se tím nemění ani o haléř** — je to
samostatný základ, který platí jen v režimu po stěnách.

Tím padla dosavadní podmínka, že zapnutí režimu nesmí hnout cenou. **A hnula
oběma směry, což stojí za pozornost:**

- šachta **bez světlíků** → čelní stěna dosud vycházela na **0 m²**, teď má
  plochu, takže cena jde **nahoru** (to byl původní nález);
- **průchozí** šachta → cena jde **dolů**, změřeno −92 000 Kč u 16 z 32
  zkušebních zadání.

Ten druhý případ má vlastní příčinu: `svetlikM2` počítá světlíky ze **všech**
nástupišť včetně zadních, takže u průchozí šachty vyjde plocha světlíků
**větší než celá stěna** — změřeno 75,16 m² proti 37,9 m² skutečné stěny. Je
to táž vada předlohy, kvůli které umí ta plocha vyjít i záporně (nález N14).
Režim po stěnách ji nově nedědí; ve standardu zůstává. **Jestli se má opravit
i tam, je otázka — #296.**

**Do zahraničních nabídek se platební podmínky tisknou přeložené (#283).**
Kapitola III. brala hodnoty z krycího listu a ty šly slovníkem beze změny,
takže anglická nabídka měla nadpisy anglicky a hodnoty česky. Přeložila se
konečná sada předvyplněných hodnot — zálohy, dílčí i konečná faktura,
platnost nabídky, způsob fakturace, limit i sazby pokut. **Co obchodník
napíše ručně, projde beze změny**; vymýšlet překlad cizí věty se nesmí.

Zapsána dvě rozhodnutí bez zásahu do kódu: **terče a lišty** se zatím na typ
opláštění vázat nebudou (#287) a **sazba plechů pro interiérovou šachtu**
zůstává — je to aktualizace, ne zbytek po poškozeném ceníku (#297). Ověřeno
měřením, že **interiérová šachta se netmelí** — aplikace to tak už dělá.

---

## v21.9.17 — 21. 9. 2026

### Čelní stěna se v režimu po stěnách počítala za nulu (#294)

Nález J. V. ze snímku: stěna A vyšla na **3,36 m²**, zatímco B, C i D přes
38 m². Změřeno a potvrzeno — a příčina je horší, než vypadá.

Plocha se v režimu po stěnách bere z dosavadního výpočtu a pásy si ji dělí
poměrem výšek, aby zapnutí režimu nehnulo cenou. **U čelní stěny je ale tou
dosavadní plochou jen světlík nad dveřmi a po stranách** — zbytek zabírají
dveře a portály. Šachta bez světlíků má tedy plochu čelní stěny **nulovou**:
obchodník si vybere sklo přes celou stěnu, nákres mu ji vybarví celou,
specifikace ji zákazníkovi slíbí — a v ceně nebude ani koruna. Těch 3,36 m²
byla jen část pod úrovní nástupiště, tedy prohlubeň.

Změřeno: šachta bez světlíků, stěna A celá ze skla od −2 m do 23 m → **0 m²
nad nulou**, stěny B, C a D přes 40 m² každá.

**Obrazovka to teď řekne.** Varování pojmenuje, že se z té stěny do ceny
nedostane nic, a proč. Hlásí se až naposled — chybějící dělicí výška nebo
„jiné" bez sazby jsou konkrétní chyby, se kterými obchodník něco udělá hned,
kdežto tohle je vlastnost výpočtu, kterou sám nespraví.

**Čím plochu čelní stěny nahradit, je obchodní rozhodnutí** (kolik z ní
ukrojí dveře a portály), ne otázka pro kód — zapsáno jako **#295**. Dokud
nepadne, musí být aspoň vidět.

Při té příležitosti ověřeno měřením v prohlížeči, že **P12** (nová varianta
v režimu jen ke čtení nabídne odemčení místo mlčení) a **P15** (nová zakázka
shodí zámek čtení i vazbu na soubor) jsou hotové. P15 má nově test na řetěz,
na kterém stojí.

---

## v21.9.16 — 21. 9. 2026

### Opláštění: pořadí řádků, popisky — a místo, kde zadání přežije (#293)

**„Opláštění začíná" se přesunulo pod „+ přidat pás".** Je to spodní hrana
opláštění, takže nad pásy působilo, že se sloupec čte zdola nahoru a pak
zase shora dolů — a šel proti nákresu vedle sebe. Tlačítko zůstává hned pod
pásy, protože se týká jich.

**Popisky bez pomlčky, velkým písmenem:** `Pás 1` místo `— pás 1`. Totéž
u můstku (`Hloubka můstku`, `Šířka můstku`). Pomlčku dál nese jen
`— (jen exteriérová šachta)` u lemování — tam není popisek, ale hodnota ve
smyslu „neuplatní se".

**A hlavně: vzniklo `podklady/`.** Vizuál opláštění se dnes ztratil proto, že
byl popsaný jen v chatu — a chat se u dlouhého sezení shrnuje, takže zadání,
které žije jen tam, zanikne zákonitě. Co leží v repozitáři, se naopak čte
znovu na začátku každé práce. `podklady/OBRAZOVKA_OPLASTENI.md` je teď
závazný popis té obrazovky; `podklady/README.md` říká, kam co ukládat.

Dokument sám ale nestačí — **pojistkou je test.** `overit_oplasteni.mjs`
nově měří pořadí řádků i tvar popisků a je ověřeno, že při návratu ke staré
podobě spadne.

---

## v21.9.15 — 21. 9. 2026

### Pojistka, která se dá tiše vypnout, potřebuje vlastní test (#292)

Oprava z v21.9.13 — zveřejnění nesmí umazat ČR hodnotu, ze které dědí
zahraniční řada — sedí v `programZaznam` za `typeof` strážemi. **V prohlížeči
jsou ta jména globální vždycky, na serveru je skládá `jadro_moduly.cjs`:**
kdyby tam někdo změnil pořadí načítání nebo modul vynechal, stráž by prošla
a oprava by se **tiše vypnula**. Jádro by mělo dál zelené testy a chyba by
se vrátila jen serverovou cestou.

Ověřeno proti skutečné serverové funkci `/api/program`, že tou cestou
oprava opravdu platí (dosud to bylo jen doložené na jádře, ne na serveru),
a doplněna mutace — takže je ověřené i to, že by testy odstranění té
pojistky poznaly. Že test umí selhat, jsem změřil: s vypnutou opravou
padají dvě kontroly.

---

## v21.9.14 — 21. 9. 2026

### Hláška, která tvrdila nepravdu — a test, který ji nechytil (#291)

Dialog o přepočtu odmítne vrátit původní ceny, když se zakázka mezi
dotazem a odpovědí vymění. Odmítnout je správně, ale vysvětlení bylo
špatné: **stejná věta se ukazovala i uživateli, který si jen vzal krok
Zpět.** „Zpět" dosadí jiný objekt téže zakázky, takže se do téhle větve
dostane taky — a věta „Mezitím se otevřela jiná zakázka. Otevřete tu
původní znovu" mu tvrdí nepravdu a radí něco, co mu nepomůže. Dva různé
důvody teď mají dvě různé věty; odmítnutí platí v obou (vrácení snímku by
ten krok zpět tiše zahodilo).

**Kontrola v harnessu tu chybu nemohla odhalit, protože ji sama měla.** Za
„cizí zakázku" vydávala re-import **téže** zakázky — případ opravdu jiné
zakázky se tedy neměřil vůbec. Rozdělena na oba případy: jiné číslo → jiná
zakázka, stejné číslo → změnila se.

Nalezl závěrečný běh revize; zpřístupnila to dnešní oprava, která dialog
zavedla i k obnově zálohy z prohlížeče.

---

## v21.9.13 — 21. 9. 2026

### Třetí kolo revize — a regrese, kterou zavedla dnešní oprava (#290)

Revize dnešních oprav našla pět věcí. **Jednu z nich jsem zavedl dnes já,
a stála by obchodníka rozhodnutí podle čísla, které není pravda.**

**Dopad přepočtu na cenu počítal projekci i tam, kde se projekce nenabízí.**
Zakázka může být jen OCK, jen PROJ, nebo obojí. Ranní oprava přičítala
projekci vždy, takže každá zakázka „jen OCK" nesla fantomovou cenu projekce
z výchozího zadání. Horší než nafouknutá částka je ale druhý následek:
kdyby nová verze ceníku hnula **jen sazbou projektanta**, dialog by
u čistě ocelářské nabídky hlásil pohyb ceny, který se nestal — změřeno
**160 961 Kč při nezměněné nabízené ceně**. Obchodník by podle toho klikl
„Vrátit původní ceny" a vrátil si zastaralý ceník kvůli změně, která se ho
netýká. Počítá se teď jen strana, která jde do nabídky. Ve stejném místě:
když výpočet spadne, nezůstane v součtu půlka varianty (dřív vycházelo
`cena` z varianty hlášené jako chyba).

**Kopie zakázky dědila schválenou slevu i s razítkem schvalovatele.** Táž
úvaha jako u kvitance, ale s tvrdšími následky — změřeno na obou koncích:
obchodník duplikát **vůbec neuloží** (server vidí rozhodnutí jako nové a
odmítne ho, aniž by aplikace řekla proč), a vedoucí, který ho uloží, se
stane schvalovatelem slevy, kterou nikdy neviděl. Procenta a poznámka
zůstávají, zahazuje se jen rozhodnutí — nic se tiše neuplatní ani neztratí.

**Kopie dědila i číslo nabídky PROJ** (řada OVP). Je to identifikátor jiného
dokumentu a kontrola duplicit ho neodhalí — porovnává jen stranu OCK. Dvě
zakázky tak vystupovaly navenek pod týmž číslem.

**Zveřejnění ceníku umělo umazat cenu, která se dědí do zahraničí.**
Zahraniční řada je řídká tabulka odchylek: co v ní není, dědí se z ČR
sloupce. Varianta vedená v řadě ČR má ale takovou položku záměrně na nule —
a zveřejnění z ní tu nulu zapsalo do platného ceníku. Dokud odchylka
existuje, nepozná se nic; jakmile ji správce zruší v dobré víře, že se
hodnota zdědí, **zdědí se nula**. Opravit to v editoru nejde: ČR pole je
zašedlé „neplatí v ČR". Zveřejnění proto tu hodnotu přebírá z dosud platné
verze. Změna přes tabulku odchylek funguje dál.

**Obnova zálohy z prohlížeče se teď ptá stejně jako otevření ze složky.**
Dialog o přepočtu (#284) u ní chyběl — a přitom je to táž situace, spíš
horší: záloha mohla ležet od minulého ceníku.

Dva testy navíc byly prázdné a nic neměřily — kontrola „projekce se do
součtu započítá" procházela i bez projekce a „zahraniční řada cenu drží"
si hodnotu dosazovala ručně, takže skutečné zveřejnění jí neprocházelo.
Obojí přepsáno tak, aby měřilo.

---

## v21.9.12 — 21. 9. 2026

### Červené CI tří dávek za sebou — kontrola hledala slovo, ne protokol (#289)

Lokálně bylo zeleno, v CI červeno. **`./spust_testy.sh --smoke` pouštěl
jinou sadu prohlížečových harnessů než CI** — šest jich lokálně nikdy
neběželo. Tři dávky tak odešly s červeným CI, aniž by o tom kdokoli věděl.

Padalo `overit_lista.mjs`, kontrola „protokol se do dokumentů nedostane".
Ta procházela sestavená data výrazem `/protokol/i` — a **dnešní kapitola
V. TERMÍNY REALIZACE mluví v němčině o „Protokolle der Schachttüren"**,
tedy o předávacích protokolech šachetních dveří. Se záznamem o změnách to
nemá nic společného; kontrola padala na vlastním textu nabídky. Jediná
cesta, jak ji „spravit" beze změny kontroly, by byla přepsat větu, kterou
dostane zákazník.

**Žádná data neunikla** — ověřeno měřením: v dokumentech není klíč
`"protokol"`, není tam `protokolKlic` zakázky ani id jediného záznamu.

Kontrola teď hledá to, co ven opravdu nesmí: klíč struktury, klíč
protokolu, id záznamů a texty záznamů. Že umí selhat, je ověřeno — po
vložení id záznamu do textu kontrola zabere. Přibyla u ní pojistka proti
prázdnému měření (musí existovat aspoň jeden citlivý záznam). *Poctivá mez:
hodnoty kratší než čtyři znaky se nehledají — dvojciferná sazba se
v dokumentu plném čísel neodliší od běžného údaje.*

**A hlavně: `--smoke` teď pouští přesně to, co CI.** Seznam je v obou
souborech záměrně shodný a je to u něj napsané.

---

## v21.9.11 — 21. 9. 2026

### Druhé kolo nezávislé revize — sedm nálezů (#288)

Revize pokračovala i na dávkách v21.9.8–v21.9.10. Sedm nálezů: **dvě braly
peníze z ceny, jedna mohla přepsat cizí zakázku.**

**Položka „jen zahraniční" mizela z ceny OBOU řad.** Zahraniční ceník je
**řídká tabulka odchylek** — co v ní není, dědí se z českého sloupce.
Zveřejnění ale nulovalo český sloupec u každé takové položky bez ohledu na
to, jestli odchylka existuje. Změřeno: bez odchylky vyjde `cr → 0` a
zveřejněný ceník pak dá i `zahr → 0`. Nově se nuluje jen tam, kde
zahraniční cena opravdu je. *Očekávání v `test_jen_zahranicni.js` se proto
změnilo — dřív se nulování vyžadovalo vždy; to bylo špatně.*

**Dialog přepočtu mohl obnovit zálohu do jiné zakázky.** Volba „vrátit
zálohu" se držela v modulové proměnné, takže mezi otevřením dialogu a
kliknutím stačilo přepnout zakázku a záloha se zapsala jinam. Identita
zakázky i zálohy se teď zachytí **před** čekáním na odpověď a při neshodě
se obnova odmítne s hláškou. `importZakazka` je navíc v try/catch — dřív
by selhání zůstalo tiché.

**Dialog tvrdil „na celkovou cenu to nemělo vliv" i tam, kde měl.** Součet
dopadu počítal jen OCK, přestože přepočet mění i ceník projekce. U zakázky,
kde se hnula jen PROJ, dostal obchodník falešné ujištění — a to je horší
než mlčení.

**Kopie zakázky si brala protokol a kvitanci ceníku originálu.** Vypadala
tak, že u ní někdo odsouhlasil ceník a že má za sebou historii, kterou
nemá. Duplikace teď protokol i kvitanci zahazuje.

**Jazykové symboly kapitol nesly do Wordu značku `{FIRMA}`.** Formulář
v Nastavení nabízí `{{FIRMA_NAB_DOLOZKY_DE}}`, ale vydával se syrový text
pole — v dokumentu pak stálo „…von {FIRMA} weitergegeben…". Jazykové
symboly se nově prohánějí přes stejné zpracování jako české.

**Německá doložka vynechávala „die Eigentums-".** Z věty zmizelo vyhrazení
**vlastnického** práva a zůstalo jen autorské. Srovnáno se zdrojovým
dokumentem.

**Přehled rozdílů mezi řadami hlásil rozdíly, které nejsou.** Do porovnání
šel celý objekt databáze místo platného ceníku. Změřeno 1 → 0.

Testy: `test_jen_zahranicni.js` (20), `test_cenik_dopad.js` (17),
`test_zakazka_duplikace.js` (29), `test_nabidka_kapitoly.js` (99),
`overit_prepocet_dialog.mjs` (27). Celkem 120 sad zeleně.

---

## v21.9.10 — 21. 9. 2026

### Opravy z nezávislé revize dnešních změn (#286)

Revizi dnešních úprav dělal jiný model (Fable 5.1) se zadáním „hledej
skutečné chyby, ne stylistiku". Našel šest věcí, které stojí za opravu —
**a jednu z nich jsem zavedl dnes já**.

**Zaškrtnutí „po celé výšce" zpět smazalo ruční název i sazbu u typu
„jiné".** Dopolední oprava zaškrtávátka zakládala nový pás holý
(`{ typ, doM }`), a protože se při slučování bere **první** pás, dvě
kliknutí stěnu tiše zlevnila na nulu — v kalkulaci zůstal řádek „JINÉ" za
0 Kč. Nově se kopíruje celý pás; totéž u tlačítka „+ přidat pás".

**Technická specifikace tiskla větu o rozsahu opláštění česky i v EN/DE/FR.**
`techspec_ui.js` volal `tsHodnota` **bez jazyka**, takže se nová cesta
z dnešní dávky uplatnila jen v nabídce, ne ve specifikaci. Ta věta se navíc
objevovala v exportu „chybějící překlady", přestože přeložená je.

**Text na kartě sliboval, co kód nedělá.** Stálo tam „Terče a lišty se
počítají jen z pásů se sklem" — změřeno: u čtyř stěn ze skla, z Cetrisu
i „bez" vyjde řádek TERČE/LIŠTY **stejně**. Slib v obrazovce, který kód
neplní, je horší než mlčení. Text opraven; jestli se terče a lišty **mají**
vázat na sklo, je otázka na J. V. (#287).

**Dvě stěny „jiné" se stejným názvem a různou sazbou se slily do jedné
sazby.** Klíč byl jen název, sazba se brala z prvního pásu — druhá stěna se
spočítala za cenu té první, tiše a bez stopy. Klíč nově nese i sazbu.
**Tohle některým zakázkám cenu zvedne — na správnou.**

**Chyběla varování u zadání, které výpočet mlčky spolkne:** dolní mez nad
horní hranou stěny (stěna z ceny zmizí celá), dolní mez pod dnem prohlubně
(počítá se plocha, která neexistuje), dělicí výška nad horní hranou (pásy
nad ní zmizí, ale specifikace je zákazníkovi dál slibuje) a typ „jiné" bez
sazby.

**Nákres si ořezával spodní pás.** Minimum 2 px na pás přeteklo pruh
s `overflow:hidden`. Výška pruhu se nově počítá ze **skutečných** výšek pásů
a kóty se umisťují podle nich, ne lineárním přepočtem z metrů.

Sada `overit_oplasteni.mjs` narostla na **46 kontrol**.

### Ověření

120 sad prošlo / 0 selhalo (1 přeskočena).

---

## v21.9.9 — 21. 9. 2026

### P5 — tichý přepočet na dnešní ceník má konečně dialog (#284)

*Nálezy N7 a N22*

Rozpracovaná zakázka se po otevření přepočítá na platný ceník — to je
správně, staré ceny v ní nejsou doklad, ale past. Dělo se to ale **potichu**:
do lišty se napsala věta, kterou je snadné přehlédnout, a hlavně neříkala to
podstatné. **„12 změněných položek" může znamenat stokorunu i sto tisíc.**

Nově se otevře dialog, který řekne:

- na kterou **verzi ceníku** se přepočítalo,
- **kolik cen** se změnilo,
- a hlavně **o kolik se hnula cena nabídky** — v korunách, před i po.

A nabídne **vrácení původních cen**. Bez toho je to jen hlášení hotové věci.
Vrací se ze zálohy pořízené *před* přepočtem; dopočítávat staré ceny zpětně
by znamenalo druhý výpočet, který by se s tím prvním mohl rozejít.

Nabídka vrátit je **jednorázová** — příště se zakázka zeptá znovu, protože
se tím nic trvalého nerozhodlo. Dialog proto sám ukáže na trvalé řešení:
potvrdit u varianty „ceny jsou dohodnuté".

**Escape a klik mimo znamenají „nic nedělej", tedy ponechat přepočet.**
Zavřít okno je útěk z dialogu, ne rozhodnutí — kdyby Escape vracel ceny,
ztratil by obchodník přepočet, o kterém se ještě nerozhodl.

Po vrácení se obnoví i otisky pro autosave. Bez toho by první klik kamkoli
uložil zakázku s cenami, které uživatel právě odmítl (týž mechanismus jako
nález V35).

Nové sady: `src/test_cenik_dopad.js` (13 kontrol na součet cen) a
`overit_prepocet_dialog.mjs` (21 kontrol v prohlížeči — text dialogu, obě
tlačítka, Escape i to, že se bez změn neotevře vůbec).

### Ověření

120 sad prošlo / 0 selhalo (1 přeskočena).

---

## v21.9.8 — 21. 9. 2026

### P7 — nabídka končila cenou, chyběly čtyři kapitoly (#282)

*Nálezy N15 a N16; mail obchodníka: „nám tam schází úplně — platební
podmínky, požadavky na provedení realizace, termíny realizace, předání
díla."*

Wordová šablona ty kapitoly měla, aplikace ne — dokument z aplikace se tedy
s tím, co zákazník dostal, neshodoval. Nově se tisknou všechny čtyři
a k nim závěrečné doložky (oprava zjevných chyb, autorská práva).

**Dva zdroje, záměrně různé:**

- **III. PLATEBNÍ PODMÍNKY se skládá z údajů zakázky** — zálohy, splatnost,
  platnost nabídky a způsob fakturace už v krycím listu jsou. Druhý opis
  týchž vět by se dřív nebo později rozešel s tím, co obchodník nastavil.
- **IV., V., VI. a doložky jsou firemní standard** (Nastavení → Smlouvy
  / Šablony → *Kapitoly nabídky III.–VI.*). Jeden řádek = jedna odrážka.

**Každý jazyk má vlastní pole.** Smluvní podmínky se nepřekládají strojově —
totéž pravidlo jako u cen: co nikdo nenapsal, si aplikace nevymyslí. Výchozí
znění v češtině, angličtině a němčině je převzaté z nabídek dodaných J. V.
Nevyplněný jazyk se z nabídky **vypustí i s nadpisem**; francouzština se
podle rozhodnutí zatím neřeší a vytiskne češtinu **s viditelným
upozorněním** — tiché vytištění češtiny cizímu zákazníkovi je horší, protože
se to nikdo nedozví.

Název firmy v doložce o autorských právech zastupuje značka `{FIRMA}`:
firemní údaje jsou v repozitáři schválně ukázkové a skutečné bydlí mimo něj.

Nová sada `src/test_nabidka_kapitoly.js` (**72 kontrol**) hlídá i to, že
všechny tři jazyky mají u každé kapitoly **stejný počet odrážek** — jinak
by se někde při přepisu ztratil řádek a cizí zákazník by dostal kratší
podmínky než český.

**Při psaní testů se našla chyba v mé vlastní logice:** prázdné pole
a nedodaný jazyk byly jedním příznakem, takže prázdná *česká* kapitola
hlásila „překlad nebyl dodán". Jsou to dvě různé věci a teď je rozlišuje
`prazdne` / `jazykChybi`.

### Ověření

118 sad prošlo / 0 selhalo (1 přeskočena).

---

## v21.9.7 — 21. 9. 2026

### Nákres stěny u opláštění po stěnách (#281)

Zadání J. V. po prvním proklikání: *„kalkulace opláštění postrádá
vizualizaci, takhle je to nepřehledné."* Tabulka pásů řekne, co je zadané —
neřekne, jak stěna **vypadá**. Čtyři stěny po dvou pásech si člověk musí
v hlavě skládat a záporná dolní mez v prohlubni se z čísel nepozná vůbec.

U každé stěny proto stojí **schematický nákres**:

- svislý pruh rozdělený na pásy **v poměru skutečných výšek**,
- **barva podle typu** opláštění, název materiálu v pásu,
- **kóty** u horní hrany, každého rozhraní pásů i dolní meze,
- **čárkovaná čára úrovně nástupu (0 m)**, takže je vidět, co sahá do
  prohlubně; záporné kóty jsou hnědé,
- `bez — dodá stavba` je **šrafa, ne barva** — není to materiál,
- pod nákresem **plocha stěny**, nebo výslovné **„bez plochy k opláštění"**.

Pod kartou přibyla **legenda s plochami podle typu** a celkovou plochou —
tatáž čísla, která jdou do kalkulace.

**Nákres kreslí pásy, které spočítalo jádro** (`r.oplasteni.pasy`, nově se
vydávají z `vypocet()`), ne vlastní přepočet zadání. Jádro dělicí výšku
ořezává a plochu pod nulou bere jinak než nad ní; obrázek, který by si to
počítal po svém, by při první změně pravidel ukazoval něco jiného, než
z čeho vyšla cena.

**Proč je ta plocha pod nákresem důležitá:** čelní stěna nese dveřní
portály, takže její plocha k opláštění jsou jen světlíky nad dveřmi — a bez
nich vyjde **nula**. Barevné pásy by pak slibovaly materiál, za který se nic
nepočítá. S číslem je to na první pohled vidět.

Sada `overit_oplasteni.mjs` narostla na **36 kontrol**; ověřeno negativně —
bez nákresu jich 7 padá. Kontroly měří skutečné rozměry vykreslených prvků
(poměry výšek pruhů proti výškám pásů), ne přítomnost tříd.

Mimochodem: první pokus měl u výpočtu zálohu přes `vypocet()`, která by
obcházela zámek odeslané nabídky. **Chytil to `test_zamek_otisk.js`** dřív,
než se to stihlo dostat do commitu.

### Ověření

117 sad prošlo / 0 selhalo (1 přeskočena).

---

## v21.9.6 — 21. 9. 2026

### P9 — nabídka si u soklu prohlubně odporovala (#279, nález N17)

Oprava z 16. 9. znala u oplechování soklu jen dva stavy: v základní ceně →
sekce *Doplňkové konstrukce*, jinak → „není součástí nabídky". Jenže **od
16. 9. se sokl nabízí i mezi příplatky** a ty se do nabídky dávají všechny,
dokud je obchodník ve sloupci „Nabídka" nevyřadí.

Výchozí exteriérová nabídka proto zákazníkovi tvrdila **obojí naráz**:
kapitola II. mu sokl nabízela za cenu a tabulka specifikace u téhož řádku
psala „není součástí nabídky".

Třetí stav má nově vlastní větu — **„nabízeno jako příplatek"** (přeloženo do
EN/DE/FR). Řádek zůstává v sekci *Součástí dodávky není*, protože v základní
ceně opravdu není, ale místo popření odkazuje na příplatek. Rozhoduje týž
seznam, ze kterého se sází kapitola II., takže se obě místa nemůžou rozejít.

Dvě sady musely změnit očekávání, protože stará věta byla nepravdivá:
`test_nabidka.js` a `test_docx_preklad.js`. U druhé se navíc zkouška
zpevnila — místo hledání konkrétních anglických slov se ověřuje, že hodnota
prochází slovníkem.

### P6 — migrace stříšky: nález se nereprodukuje, ale chyběl test (#280)

N10 hlásí, že staré zakázky nesou obě položky stříšky naráz a počítají ji
dvakrát. **Na dnešním kódu se to nereprodukuje** — migrace z #240
(`zakazka.js`) dosadí starší zakázce přesně jeden kus a ve výpočtu stojí
řádek právě jednou. Ověřeno i to nejpodezřelejší: **idempotence**, tedy že
pětinásobné načtení zakázky (ze serveru, z historie kroků, ze souboru) nedá
pět stříšek.

Skutečná díra byla jinde: **migrace neměla jedinou kontrolu**. Je to přesně
ten druh kódu, který se rozbije nepozorovaně — běží jen nad starými daty,
která nikdo v testech nemá, a pozná se to až na ceně u zákazníka. Nová sada
`src/test_migrace_striska.js` (14 kontrol) správné chování přibíjí, včetně
toho, že ručně zadaná nula ani dvojka se migrací nepřepíše.

### Adresa testovacího webu v dokumentaci

Návod uváděl `engscalc-test.netlify.app`; skutečná adresa je
**`testengscalc.netlify.app`** — `test` jako předpona. Kvůli tomu se marně
hledalo `/api/zdravi`.

### Ověření

117 sad prošlo / 0 selhalo (1 přeskočena).

---

## v21.9.5 — 21. 9. 2026

### Opláštění po stěnách: dvě chyby z prvního proklikání (#276)

J. V. zapnul režim po stěnách na testovacím webu a narazil na obojí hned:

- **Zaškrtávátko „po celé výšce" nešlo odškrtnout**, takže stěnu nebylo jak
  rozdělit na pásy — celá funkce po stěnách byla nedostupná. „Po celé výšce"
  je **odvozený** stav (dolní mez 0, jediný pás až nahoru), ne příznak
  v datech. Odškrtnutí ale pásy jen přepsalo zase na jeden jediný, takže se
  ze stejných dat odvodilo znovu „po celé výšce" a zaškrtávátko se okamžitě
  vrátilo. Nově odškrtnutí stěnu **opravdu rozdělí**: přidá druhý pás stejně
  jako tlačítko „+ přidat pás". Dělicí výška zůstává prázdná a obrazovka
  rovnou řekne, že ji má obchodník vyplnit.
- **Vizuál se rozsypal.** `.inputs .card .body` je mřížka
  `repeat(auto-fill, minmax(300px,1fr))`, která sází do sloupců **každý
  `.row` zvlášť** — hlavičky čtyř stěn tedy stály vedle sebe v ~290px
  sloupcích, popisek „Stěna A — čelní stěna" se lámal do svislého proužku
  a „po celé výšce" se trhalo na dva kusy. Po rozdělení stěny na pásy by se
  navíc hlavička, dolní mez a pásy rozletěly do různých sloupců a vedle sebe
  by stály pásy různých stěn. Stěna je nově **jeden blok** ve vlastní mřížce
  (`.opl-steny` / `.opl-stena`), dva sloupce na širokém okně, jeden pod
  1100 px.

**Nová sada `overit_oplasteni.mjs` (23 kontrol) v prohlížeči.** Jádro obě
chyby vidět nemohlo — `src/test_oplasteni_zapnuti.js` hlídá, že zapnutí
režimu nehne cenou, a to platilo dál. Obojí bylo čistě v obrazovce. Sada je
zapojená do `spust_testy.sh --smoke` i do CI.

Ověřeno i **negativně**: nad neopraveným kódem sada padá (5 kontrol na
rozložení, 4 na zaškrtávátko), takže nehlídá naprázdno.

### Ověření

116 sad prošlo / 0 selhalo (1 přeskočena), včetně prohlížečových.

---

## v21.9.4 — 21. 9. 2026

### Opláštění po stěnách — obrazovka, specifikace a překlady (#268, 3. krok)

Výpočet, typy i kontrola standardu přišly dvěma dávkami 18. 9. 2026. Chyběla
**obrazovka** — režim se dal zapnout jedině ruční úpravou JSON, takže ho
obchodník neměl jak použít a kód ležel v aplikaci nečinně.

- **Přepínač „Opláštění"** v Zadání šachty (jednotné / po stěnách A–D).
  Karta se stěnami se kreslí **až po přepnutí**; ve standardním režimu
  obchodník o čtyřech stěnách vůbec neví.
- **Řádek stěny:** typ · „po celé výšce" · dolní mez · pásy. Zaškrtnuté „po
  celé výšce" schová rozsah i pásy — většina stěn je celá stejná.
- **Pásy** se přidávají a odebírají po jednom, bez umělého stropu. Ukládá se
  **dělicí výška**, ne dva nezávislé rozsahy, takže překryv ani mezera nejdou
  zapsat. Úsek, který se oplášťovat nemá, se zadá jako pás **„bez — dodá
  stavba"**; zůstane tak vidět, že se na to myslelo.
- **Záporná dolní mez** sahá do prohlubně. **„Jiné"** dovolí napsat název
  a náklad za m² rovnou do zadání.
- **Varování**, když dělicí výška chybí nebo neroste. Výpočet takový pás
  přeskočí — ale mlčky, a tiché přeskočení se pozná až u zákazníka.
- **Technická specifikace** nově popisuje rozsah opláštění po stěnách
  (řádek ROZSAH OPLÁŠTĚNÍ), a to **ve všech čtyřech jazycích**. Věta se
  skládá z proměnlivého počtu kusů, takže ji slovník nemůže trefit celou —
  `tsOplasteniRozsah` ji proto staví rovnou v cílovém jazyce a tisk přes ni
  nepouští `tr()` podruhé.
- Výchozí podobu stěn skládá **jádro** (`oplasteniStenyVychozi`), ne
  obrazovka. Jedině tak platí slib dávky #268, že **zapnutí režimu beze změny
  zadání nehne cenou** — doloženo na 32 zadáních napříč typem šachty,
  zasklením, průchozí šachtou, prohlubní i ATYP.

Nová sada: `src/test_oplasteni_zapnuti.js` (31 kontrol).

### Rozhodnutí J. V. k opláštění (21. 9. 2026)

Obě otázky, které u #268 zůstávaly otevřené, jsou zodpovězené — a obě
**potvrzují dnešní stav**, takže se nic nepřepočítává:

- Sazby **práce a tmelení** se počítají **po celé ploše** bez ohledu na typ
  opláštění.
- U **dělicí výšky**, která nepadne na rozteč příčníků, se počítá **skutečná
  plocha**, ne celá tabule.

Obojí si J. V. vyhradil k pozdější úpravě. Zapsáno do roadmapy (#275), aby se
o tom podruhé nespekulovalo.

### Testy k P1–P3: tři díry, které samy testy neukázaly

Kontrola po dokončení P1–P4 — otázka zněla, jestli oprava ceníku opravdu
nemůže znovu propadnout. Našly se **tři místa, kde se opravené chování
nehlídalo vůbec**, a jedno, kde se hlídalo jen naoko:

- **Serverová pojistka P1 neměla test.** Zákaz zveřejnit ceník z varianty
  přepnuté na Zahraničí byl v `netlify/functions/program.mjs`, ale žádná
  sada ho nevolala. Doplněno 8 kontrol na konec `netlify/test_funkce.mjs`
  (203 prošlo / 0 selhalo).
- **Zámek jen ke čtení neměl kontrolu v prohlížeči.** `overit_online.mjs`
  nově ověřuje, že tlačítka „nová varianta" a „kopie" v režimu čtení
  **nejsou mrtvá** a řeknou, co udělají — přesně ta chyba, která se u P3
  jednou už stala (135/0 → **140/0**).
- **Žádná z oprav P1–P3 neměla mutaci.** Doplněno 5 mutací do
  `netlify/mutace.mjs`.

**A pak mutace odhalila čtvrtou, nepříjemnější věc.** Ze 128 mutací zůstala
jediná nechycená: „klíče řady se zapíšou do platného ceníku". Test na to
existoval — jenže ověřoval čištění nad **čistým zkušebním ceníkem, který
`rada` ani `jenZahr` vůbec neobsahoval**. Čištění nemělo co odebrat, takže
kontrola prošla i s vypnutým čištěním. Test, který platí vždycky, je horší
než žádný: tvářil se, že hlídá přesně tu chybu z v27. Podklad teď klíče
skutečně nese (tak, jak je do něj přidá `cenikSlozRadu` u každé varianty)
a k tomu stojí kontrola, že je tam opravdu má. Mutace je po opravě chycená.

Navíc: `netlify/mutace.mjs` si doplní `ADMIN_EMAIL` sám, stejně jako to už
umí `spust_testy.sh`. Bez něj se ručně spuštěný běh zastavil hned na „sady
nejsou zelené ani bez mutace" a vypadalo to jako rozbitý kód.

### Ověření

115 sad prošlo / 0 selhalo (1 přeskočena), včetně prohlížečových. Harnessy:
`overit_lista` 268/0, `overit_atyp` 57/0, `overit_zobrazeni` 121/0,
`overit_ock_cela_cesta` 42/0, `overit_vypnuty_radek` 21/0,
`overit_online` 140/0, kouřový test 50/0.

Mutační testování serveru: **127 z 128 chycených**; jediná nechycená byla ta
popsaná výše. Po opravě testu je chycená i ona — ověřeno cíleným během
`node netlify/mutace.mjs "klíče řady"` (1 z 1).

---

## v21.9.3 — 21. 9. 2026

### P4 — Položky „jen pro zahraničí" už nezdražují české zakázky

*Nález N6*

- **Příčina byla v pořadí, ne ve filtru.** Základ **přirážky za ATYP** se
  počítal z celého pole `rezie`, a to o pár řádků **nad** filtrem, který
  skryté a vyřazené položky odstraňuje. Řádek PŘEKLADY CZ→DE se v tuzemské
  kalkulaci správně neukázal, ale jeho cena přesto vstupovala do přirážky —
  a přes ni ještě jednou do rezervy. Po otevření zakázky a přepočtu „na
  ceník, který platí dnes" cena vyskočila, aniž by přibyl jediný viditelný
  řádek.
- Základ přirážky nově bere `jenPocitane(rezie)`, tedy přesně ty řádky,
  které jdou do součtu. **Týká se to i ručně vyřazených položek**
  (`nepocitat`) — ty přirážku nafukovaly úplně stejně.
- **V tuzemské řadě taková položka nemá cenu.** Obě funkce, které skládají
  ceník pro danou řadu (`cenikSlozRadu`, `cenikDnesniProRadu`), ji nulují.
  Protože nulují obě, nemá přepočet při otevření zakázky co hlásit.
- Sjednoceny dva zdroje pravdy: značky `jenZahr` od administrátora a pevný
  seznam `CENIK_JEN_ZAHR`. Jádro je spojovalo, skládání řady znalo jen
  značky — a z té nerovnosti nález plynul.
- **V editoru ceníku je tuzemské pole u takové položky zašedlé** („neplatí
  v ČR"). Vadná hodnota ve verzi 27 se tam dala prostě napsat.

**Ceny některých zakázek se tím MĚNÍ — vždy dolů.** Týká se to tuzemských
zakázek se zaškrtnutým ATYP, které měly buď položku „jen zahraniční"
s vyplněnou ČR cenou, nebo ručně vyřazený řádek v režii. Uzamčené nabídky
se nepřepočítávají, ale jejich cena se v aplikaci zobrazuje z dat — u takové
nabídky proto bude nově nižší než na vytištěném PDF, které odešlo
zákazníkovi. Rozhodující je PDF; aplikace teď ukazuje, kolik ta nabídka měla
stát.

Nová sada: `src/test_jen_zahranicni.js` (17 kontrol).

### Ověření

112 sad prošlo / 0 selhalo (1 přeskočena), s `--smoke` 114. Harnessy:
`overit_lista` 268/0, `overit_atyp` 57/0, `overit_zobrazeni` 121/0,
`overit_ock_cela_cesta` 42/0, `overit_vypnuty_radek` 21/0,
`overit_online` 135/0.

---

## v21.9.2 — 21. 9. 2026

Opravy z **kola 6** testování (zakázky CN-0383 a CN-0377/377), priorita 1.
Vyhodnocení testů je ve sešitu na Drive; konkrétní sazby do repozitáře
nepatří.

### P1 — Ceník: zahraniční ceny se nedostanou do tuzemské řady

*Nálezy N1, N20, N6 (částečně)*

- **Zveřejnění ceníku z varianty přepnuté na řadu Zahraničí je zakázané.**
  Takhle vznikl vadný platný ceník verze 27, který měl u čtrnácti položek
  v ČR sloupci zahraniční hodnoty. Hlídá to aplikace i server — dialog jde
  obejít, server ne.
- **Druhá pojistka:** shoduje-li se ČR cena se zahraniční odchylkou u více
  než pěti položek, zveřejnění se zastaví a položky se vypíšou. Chytí
  i podklad, ze kterého někdo značku řady odstranil.
- **Klíče `rada` a `jenZahr`** se do zveřejněného ceníku nezapisují.
  U varianty je pokaždé znovu složí `cenikSlozRadu`.
- **Dialog zveřejnění** ukazuje řadu varianty a rozdíly **zvlášť pro ČR
  a zvlášť pro ZAHR**. Dřív to bylo jedno číslo, ve kterém tahle chyba
  nebyla vidět.
- **Historie verzí** nese počty změn proti předchozí verzi (ČR / ZAHR).
- **Falešné varování „do souboru někdo sáhl ručně" zmizelo.** Vzorec otisku
  se dvakrát změnil (#181, #267), takže varování svítilo u všech 27 verzí
  a přestalo něco znamenat. Každá verze si nově pamatuje verzi vzorce
  a porovnává se jen se shodnou; skutečný ruční zásah se pozná dál.
- Postup k vydání opravené verze 28: `POSTUP_CENIK_V28_2026-09-21.md`.
  **Ceník sami nezveřejňujeme.**

Nová sada: `src/test_cenik_zverejneni.js` (26 kontrol).

### P2 — Značky ukázkového a prázdného ceníku

*Nálezy N2, N3*

- **Příčina:** server při uložení zakázky doplňoval chybějící klíče ceníku
  z `DEFAULT_CENIK` ze sestavení, které je pro GitHub vynulované a nese
  `ukazkove: true` i `prazdny: true`. Vtisklo je to do každé varianty, i když
  je klient neposlal. U uzamčených variant, které se při otevření
  nepřepočítávají, tam zůstaly napořád — červená lišta „Ceník není nahraný"
  a **vypnutý tisk nabídky u ostrých zakázek 0383 a 377**.
- `cenikDoplnKlice` značky ze vzoru **nedoplňuje** (jedno místo pro klienta
  i server). Chybějící ceny doplňuje dál — nález V38 platí.
- Server **odstraňuje značky před zápisem**, a to i z kopie uložené zakázky,
  kterou drží jen pro porovnání. Jinak by kontrola „nesmí se změnit data
  uzamčené nabídky" odmítla legitimní uložení.
- Aplikace si značku **srovná podle skutečného obsahu i u uzamčené varianty**
  — bez přepočtu cen. Nenulové ceny dokazují, že ceník prázdný není.
  Záměrně jen odebírá, nikdy nepřidává.
- Hromadná náprava starších zakázek: `nastroje/migrace_znacky.mjs`
  (náhled → potvrzení → zápis, nic nemaže, zapisuje do protokolu zakázky).

Nová sada: `src/test_ukazkove_znacky.js` (24 kontrol) + serverové kontroly
v `netlify/test_funkce.mjs`.

### P3 — Zámek „jen ke čtení" nesmí tiše zahazovat práci

*Nálezy N4, N5*

- **„+ Nová varianta" a kopie ⧉** v zakázce otevřené jen ke čtení variantu
  vyrobily, ale neměl ji kdo uložit — po `Ctrl+F5` byla pryč. Obojí teď
  nabídne odemknutí.
- **Tlačítko uložení** v tomhle stavu nic nezapsalo a vysvětlení šlo jen do
  karty Databáze. Nově se jmenuje **„🔒 Odemknout a uložit"** a nabídne
  odemknutí.
- **Odmítnutí dialogu vrátí pole**, aby na obrazovce nezůstala hodnota,
  která v datech není.
- **Stav „jen ke čtení" má výrazný štítek v liště** nad kalkulací (jantarový;
  červená už znamená odeslanou nabídku — dvě různé věci nesmějí mít stejnou
  barvu).
- **Nová akce „Duplikovat jako novou zakázku"** v Přehledu. Kopíruje
  hlavičku, zadání a ceníky; **nekopíruje** zámky, doklady o odemčení,
  poznámky ani přílohy a nedědí identitu uložené předlohy. Dřív na to nebyla
  cesta a lidé si starou zakázku přepisovali.

Nová sada: `src/test_zakazka_duplikace.js` (23 kontrol).

### Opraveno při práci na dávce

- **Aplikace se vůbec nespouštěla.** Seznam `CENIK_NEDOPLNOVAT` v `engine.js`
  sahal na konstanty z `ukazkove.js`, který v sestaveném souboru stojí až za
  ním — odkaz padl do dočasné mrtvé zóny a výjimka ukončila vyhodnocení
  celého skriptu. `typeof` před tím nechrání: u proměnné v TDZ hází taky.
  Chytil to kouřový test v prohlížeči.

- **Tlačítko uložení bylo v režimu čtení mrtvé, ne jen špatně pojmenované.**
  Lišta „Zakázka a varianta" dává v režimu čtení všem tlačítkům
  `pointer-events:none` kromě těch se značkou `cteni-ok` — a tlačítko
  uložení ji nemělo. Přejmenování samo by nepomohlo, dialog by se neměl jak
  otevřít. Odhalil to `overit_online.mjs` v CI; jeho očekávání „tlačítko je
  nedostupné" se změnilo na „je klikatelné a říká, co se stane" — nedostupné
  tlačítko není vysvětlení. Zápis dál hlídá `zamekCteniStop()`.
- **`spust_testy.sh --smoke` nově pouští i `overit_online.mjs`** (pokyn
  J. V.): dvě chyby této dávky chytil až prohlížeč v CI. Skript si zároveň
  sám doplní smyšlený `ADMIN_EMAIL`, když v prostředí chybí — stejně jako
  CI; bez něj serverové sady padaly na „Nepřihlášen" a vypadalo to jako
  rozbitý kód.

### Ověření

111 testovacích sad prošlo, 0 selhalo (1 přeskočena — `test.js` potřebuje
skutečný ceník mimo repozitář); s `--smoke` 113. Kouřový test 50/0,
`overit_online` 135/0. Prohlížečové harnessy: `overit_lista` 268/0,
`overit_zobrazeni` 121/0, `overit_ock_cela_cesta` 42/0,
`overit_vypnuty_radek` 21/0.

---

## v21.9.1 — 21. 9. 2026

- Kouřový test si držel starý výchozí model výpočtu a shazoval CI sedm běhů
  po sobě. Při opravě vyšlo najevo, že testu podstrkované řetězce
  `'fix'`/`'compat'` nikdy nic nepřepnuly (`fixes` je boolean), takže se
  varovná větev štítku režimu za celou dobu ani jednou neproběhla.
