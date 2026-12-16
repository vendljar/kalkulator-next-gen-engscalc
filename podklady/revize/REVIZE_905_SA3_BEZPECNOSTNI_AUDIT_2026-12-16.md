# #905 SA3 — Bezpečnostní audit kódu v16.12.2 (jen čtení)

- **Rozsah:** integrace `claude/integrace-16-10` = `test` v16.12.2 (2f23477f). Srovnání s `origin/main` v9.12.12 (029d7df4).
  Těžiště: co přibylo od plného auditu v19.11.11 (20. 11. 2026, `podklady/2026-11-20_BEZPECNOSTNI_AUDIT_v19.11.11.md`):
  serverová část +7 500 řádků — zápis do Pipedrive (odeslání #116, prodej #597, další zákazník #849, kontakty zákazníka
  dealu #885, navázání / přepojení #835, nepřeneseno #857/#870), pravidlo TEST (#868, KLP2/KLP3), připomínky, zákazníci
  ze zakázek, karta zákazníka (B234, ZK2).
- **Kdy a kdo:** 16. 12. 2026, vlákno #905 (pokyn J. V. 16. 12., bod 5 návrhu v kokpitu). Jedno čtení (bez čoček
  a subagentů), PoC lokálně.
- **Pravidla:** jen čtení kódu; žádná oprava; žádný požadavek na testovací ani ostrý web; Pipedrive jen simulátor.
- **Podklady:** PoC `podklady/audit_2026-12-16/poc_A1_nazev_ciziho_dealu.mjs` (spouštět z kořene repa). Staré PoC
  z 20. 11. (`podklady/audit_2026-11-20/poc_*.mjs`) puštěny znovu nad v16.12.2.

## Souhrn

| Závažnost | Počet | Položky roadmapy |
|---|---|---|
| kritická | 0 | — |
| vysoká | 0 | — |
| střední | 2 | #909 (evidence čísel B), #910 (Node bez opravných verzí) |
| nízká | 2 | #907 (název cizího dealu), #908 (osoba jiné organizace jako hlavní osoba dealu) |
| informativní | 6 | souhrnně #911 |

- **Nic anonymně zneužitelného z internetu.** Všechny nové koncové body (`/api/pd/odeslani`, `/api/pd/prodej`,
  `/api/pd/zakaznik`, `/api/pd/neprenes`, `/api/pd/vazba` navázání, `/api/pripominky`, `/api/zakaznici-ze-zakazek`)
  chtějí relaci; webhook a záloha na Disk dál bez platného tajemství nic nečtou ani nezapisují (`poc_IN_webhook_anonym` 16/16 ODOLNÉ).
- **Zápis do Pipedrive drží jednotný vzor** a nenašel jsem cestu, jak ho obejít: vypínač `PIPEDRIVE_ZAPIS` v `pdZavolej`
  (každá metoda kromě GET), deal jen z ULOŽENÉ zakázky a jen s doloženou vazbou (`pdDealPatriZakazce`: potvrzená vazba
  z webhooku, nebo „Odkaz na kalkulaci“ v dealu; ruční navázání jen administrátor / vedoucí — B284), pravidlo TEST
  (`pdParTestZapis`) před každým PATCH / POST, dvoukrok náhled → zápis s otiskem, strop na uživatele i na deal, časový
  rozpočet volání, kdo smí (administrátor, vedoucí, autor, zpracovatel zámku, u prodeje kdo prodal), kalkulace TEST
  jen administrátorovi na ostrém webu (`cdTestSkryto`).
- **Nález B235/B236 z 20. 11. je opravený** (`poc_IN_poznamka_cizi_dealy`, `poc_IN_vitez_cizi_deal` ODOLNÉ), stejně
  B231, B232, B233 (v instanci), B237, B238, B239, B240 a antedatovaný prodej.
- Main v9.12.12 nemá #885 (režim řídícího); #907 a #910 platí i pro main.

## Nálezy

### #907 (nízká, test i main) — obchodník přečte název libovolného dealu Pipedrive uložením vlastní zakázky

- **Kde:** `netlify/functions/zakazky.mjs` `zakazkaParTest` (ř. ~495–525) → `pdDealNazevZapis`; GET `/api/zakazky?soubor=`
  vrací celou zakázku včetně `pdDealNazev`.
- **Jak:** autor vlastní (nové) zakázky smí zadat `pdDealId` libovolného dealu (`ctrlPdDealSmiMenit`, #447 C4). Při změně
  dealu server deal přečte kvůli pravidlu TEST (KLP2) a název uloží do `zak.pdDealNazev` — bez práva `crm.pipedrive`,
  bez stropu čtení (`pdStropCerstvych`) a bez ověření, že deal zakázce patří. Další uložení s jiným číslem = další název.
- **PoC:** `poc_A1_nazev_ciziho_dealu.mjs` → ZRANITELNÉ (obchodník, deal 1001 jiného vlastníka, GET vrátí přesný název).
- **Dopad:** únik názvu dealu (bývá v něm zákazník a akce). Dnes mají `crm.pipedrive` výchozím nastavením všichni
  (J. V. 15. 10.), takže jde hlavně o obchvat odebraného práva a stropu čtení. Zápis do dealu tudy nejde (vazba se
  nedokládá), 409 `parTest` navíc prozradí, zda je deal TEST.
- **Návrh (technicky jednoduché, rozhodne J. V. — zasahuje do pravidla TEST):** `pdDealNazev` klientovi nevracet
  (pole je jen pro server), nebo číst název jen relaci s `crm.pipedrive` a pod stropem `pdStropCerstvych`; případně
  číst jen u zakázky s doloženou vazbou.

### #908 (nízká, jen test) — #885: osoba JINÉ organizace se může stát účastníkem, kontaktem i hlavní osobou dealu

- **Kde:** `netlify/lib/pd_kontakty_ridici.mjs` (`pouzitelna`, `pdKoDoplnPlan`, `pdKoVolby`, `pdKoZapisDeal`);
  `netlify/lib/pd_zakaznik.mjs` `pdZakaznikOsobaPosud`.
- **Jak:** v režimu řídícího se osoba z krycího listu hledá v Pipedrive podle e-mailu v CELÉM CRM. Najde-li se jedna
  osoba u jiné organizace (`jina-org`) nebo bez organizace (`bez-org`), plán ji bere jako použitelnou: přidá ji jako
  účastníka dealu, doplní ji do prázdného pole Kontakt smluvní / obchodní / technický a po zaškrtnutí ji nastaví jako
  hlavní osobu dealu (`person_id`), má-li v Pipedrive e-mail i telefon. Náhled to ukáže jen větou u řádku.
- **Dopad:** překlepem nebo cizím e-mailem v krycím listu se k dealu připojí kontakt jiné firmy (i konkurence)
  a hlavní osoba dealu se změní na něj; automatizace účtu pak mohou psát cizí osobě. Mez B288 (doplněk #885) tento
  případ nejmenuje (u dalšího zákazníka podle B288 se osoba jiné organizace jen „použije s upozorněním“ a deal se nemění).
  Doloženo čtením kódu, PoC nepsán.
- **Návrh (rozhodne J. V. — mez B288):** u `jina-org` v režimu řídícího nepřidávat účastníka ani nedoplňovat pole
  a nenabízet jako hlavní osobu bez výslovné volby u řádku; nebo případ dopsat do meze jako přijatý.

### #909 (střední, evidence) — čísla B z auditu 20. 11. se přidělila znovu jiným mezím; část informativních nálezů nemá položku

- **Kolize:** v `BEZPECNOST_MEZE.md` znamenají B257, B258, B259, B276, B277, B278, B279, B280 a B281 něco jiného než
  v auditu 20. 11. (např. B257 audit = schválení slevy podle id varianty, meze = připomínky; B279 audit = CSP po XSS,
  meze = obsah Wordu u dealu; B259 audit = text výjimky jádra anonymovi, meze = číslo PROJ po zámku). Odkaz „B2xx“
  pak vede na dvě různé věci.
- **Bez položky v roadmapě** (z auditu 20. 11.): B257, B260–B269, B273–B275, B277–B283. Ověřeno znovu nad v16.12.2,
  že dál platí: B257 (`poc_AZ_6_schvaleni_obsah` ZRANITELNÉ), B259 (`jadroChyba` vrací `e.message`, `netlify/lib/jadro.mjs`),
  B262 (`server/server.js` je v repu dál), B264 (`poc_AD_vz_pohled` ZRANITELNÉ, do dokumentu se netiskne), B267
  (`pd_deal.mjs` dává id z odpovědi do cesty bez `Number()`, `poc_IN_pipedrive_klient`), B273 (`poc_DO_obrazek_regex`
  ZRANITELNÉ — šablona projde kontrolou a generování s podpisem spadne), B277 (hlavičky COOP/CORP), B279 (CSP odvod,
  `poc_XS_csp_odvod`).
- **Návrh (podklady, bez kódu):** do `BEZPECNOST_MEZE.md` přidat tabulku „B čísla auditu 20. 11. → význam v mezích“,
  nové nálezy číslovat jen # (pravidlo CLAUDE.md už platí); trvající informativní nálezy převzít do položek roadmapy
  nebo výslovně přijmout jako meze (J. V.).

### #910 (střední, test i main) — Node 22.23.2 bez tří bezpečnostních vydání; `@netlify/blobs` 8.2.0

- **Kde:** `netlify.toml` `NODE_VERSION = "22.23.2"` (vydáno 28. 7. 2026); `package-lock.json` `@netlify/blobs` 8.2.0.
- **Zjištěno (nodejs.org/dist/index.json, 16. 12.):** po 22.23.2 vyšly bezpečnostní verze 22.23.4 (20. 10.), 22.23.5
  (11. 11.) a 22.24.0 (7. 12.). Které CVE se týkají funkcí Netlify, jsem neposuzoval. `@netlify/blobs` má dnes řadu 11.x;
  plná oprava B233 (souběh počítadla mezi instancemi) čeká na podmíněný zápis z novější řady.
- **Návrh:** zvýšit `NODE_VERSION` na 22.24.0 (nebo nejnovější 22.x) samostatnou dávkou s plným kolem a nasazením na test;
  posoudit přechod blobs. Mění nasazení, proto jen na pokyn J. V.

### #911 (informativní, souhrnně)

1. **Skrytí značky „Pipedrive – nepřeneseno“ je jen v rejstříku.** `GET /api/zakazky` (bez souboru) značku `pn`
   ostatním vyjme (PN2 N3), ale `GET /api/zakazky?soubor=` vrací každému přihlášenému celou zakázku včetně
   `pdNeprenes` (kdo, kdy, věty). Buď dopsat do meze PN2, že jde o pohodlí, nebo pole vyjmout i v GET detailu.
2. **`GET /api/pd/neprenes`** u každého volání prochází až 2 000 klíčů indexu zrcadel a čte připomínky po jedné
   (i pro obchodníka) — pomalé, ne nebezpečné.
3. **`/api/pd/vazba` a `POST /api/pd/neprenes`** čtou tělo bez vlastního stropu velikosti (drží jen limit Netlify);
   ostatní nové funkce strop mají (`pd_zakaznik` 4 kB, `pd_odeslani` 512 kB / 6 MB).
4. **Zastaralý PoC:** `poc_IN_pipedrive_klient` hlásí B246 jako ZRANITELNÉ jen proto, že čeká 1,5 s; výchozí limit je
   teď 8 s (`PD_CAS_LIMIT_MS`) — opraveno, PoC upravit (vzor B282).
5. **Nesoulad textů:** nadpis oddílu B288 v `BEZPECNOST_MEZE.md` říká „KE SCHVÁLENÍ J. V. po revizi“, text „mez
   potvrzena“ / „schválil J. V. 9. 12.“; hlavička `netlify/functions/pd_neprenes.mjs` odkazuje na „mez B???“; B290
   (mazání souboru u dealu) je dál „KE SCHVÁLENÍ“.
6. **Trvající meze z 20. 11. beze změny:** B241 (počítadlo e-mailu nebrání správnému heslu, jediný strop adresa;
   `poc_AU_hadani_vice_adres`), B242 (bez `x-nf-client-connection-ip` první položka `X-Forwarded-For`), B195 (nulová
   ruční cena se zdrojem — přijato, #701), B253–B255 (kontrola údajů, `poc_NS_kontrola_mezery`) — vedené jako meze.

## Opakované PoC z 20. 11. nad v16.12.2

ODOLNÉ: AD_cteni_a_500, AD_zakaznici, AD_zaloha_hesla, AU_relace_a_prava, AU_soubeh_pocitadla (v instanci),
AU_spravce_stary_zapis, AZ_1_strana_po_zamku, AZ_2_vysledek_neuplny, AZ_3_prepis_bez_razitka, AZ_4_lhuty_snimek,
AZ_5_limity, DO_sablona_server, IN_poznamka_cizi_dealy, IN_vitez_cizi_deal, IN_webhook_anonym (16/16),
MT_orez_konce, MT_prodej_antedatace, NS_sloucene_vetve_jmena, NS_workflow_dve_vetve, R1_vzory, XS_analytika_cisla.
ZRANITELNÉ (známé, viz #909 / #911): AD_vz_pohled (B264), AU_hadani_vice_adres (B241), AZ_6_schvaleni_obsah (B257),
AZ_8_rucni_cena_nula (B195, přijato), DO_obrazek_regex (B273), IN_pipedrive_klient (B267; B246 jen zastaralý PoC),
NS_kontrola_mezery (B253–B255, meze), XS_csp_odvod (B279 auditu).
Lokální hlídač escapování `src/test_escape.js`: 42 OK, 0 FAIL (nové obrazovky připomínek, PN, úkolů a zákazníků
escapují přes `esc` / `escJs`).

## Co nebylo ověřeno

- Skutečný Pipedrive (jen simulátor a čtení kódu), chování účastníků dealu u #885 (mez to sama vede jako „ověřit na testu“).
- Souběh mezi instancemi funkcí; nasazená verze Node na Netlify (jen `netlify.toml`).
- Prohlížeč a tisk dokumentů; mutační běhy a kolo (kód se neměnil).
- Plný průchod klientských souborů (`src/ui/*`) — jen nové obrazovky a hlídač escapování.
