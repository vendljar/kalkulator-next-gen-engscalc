# Prompt — dávka „KL → Pipedrive“ (rozhodnutí J. V. 1. 12. 2026)

Pracuj česky podle `CLAUDE.md` a skillu `kalkulator-next-gen`. Jsi vývojové sezení jedné dávky. Větev
`claude/kl-pipedrive-opravy` nad aktuální integrací (jméno v `PREDAVKA.md`; bez ní nad `origin/test`). Do `test`,
`test-draft` ani `main` nic — slučuje koordinace. Týká se zápisu do Pipedrive (riziková oblast): **před kódováním
nech poradce navrhnout postup a před předáním zrevidovat rozdíl.** Make nikde nezmiňuj.

Podklad: `podklady/kola/STAV_KL_PIPEDRIVE_2026-11-30.md` (větev `claude/testovani-kl-pipedrive`) — 4 TEST
kalkulace 9991–9994, dealy 444–447, nálezy KL-N1, KL-N2, KL-I1–I4. Starší související: `STAV_KOLO70B.md`
(větev `claude/testovani-5`), nálezy K70-B3, K70-B4, K60-I1.

Rozhodnutí J. V. 1. 12. 2026 (zapiš do `podklady/ROZHODNUTI_LOG.md`, nálezy do `roadmapa/roadmap.json` — čísla
přidělí koordinace, aliasy `KL-N1` …):

## 1. KL-N1 — Prodáno u víc zákazníků na zakázce otevřené jen ke čtení (oprava)

- Dnes: `vzProdejOtevri` / `vzProdejPotvrd` → `vzStop()` (`src/ui/vice_zakazniku_ui.js` ~ř. 81) → `zamekCteniStop()`
  nabídne „pokračovat v klonu varianty“; prodej se neprovede. U jednoho zákazníka `prodejUiProdej`
  (`src/ui/sod_ui.js` ~ř. 531) v režimu jen ke čtení projde (Prodáno je povolená akce nad odeslanou variantou,
  `onlineJenProdej`).
- Má být: Prodáno zákazníkovi (karta Zákazníci zakázky i z krycího listu přes `vzProdejZKryciho`) funguje
  i v režimu jen ke čtení stejně jako u jednoho zákazníka — bez dialogu klonu. Uložení jako `prodUiUloz`
  (jen záznam prodeje + výměna řídícího + stav, nic dalšího). Totéž ověř pro „Odemknout prodej“.
- Test s pojistkou (před opravou selže): prohlížečový harness — zakázka se 2 zákazníky, otevřít jen ke čtení,
  Prodáno dalšímu zákazníkovi → prodáno, žádný klon, žádná nová varianta.

## 2. KL-N2 — SoD pole krycího listu po prodeji (povolit doplnění)

- Dnes: po prodeji jsou pole SoD části KL zamčená (`zamekProdanoSodVolne`, `src/zamek.js` ~ř. 469) a úprava
  nabízí jen klon. U víc zákazníků se ruční hodnoty vedou po zákaznících (VZ-E3), takže po prodeji jinému
  zákazníkovi má vítěz Podepisující firmu = vlastní název (předvyplnění), Druhý podepisující a Faktury v kopii
  prázdné — a nejde je doplnit bez „Odemknout prodej“.
- Rozhodnutí: **povolit doplnění / úpravu SoD polí i po prodeji** (OCK i PROJ, jeden i víc zákazníků) — aspoň
  `objPodpisFirma`, `objPodpis2Jmeno`, `objPodpis2Funkce`, `objKopie1`, `objKopie2`, `sodPokutaDenni`,
  `sodMistoPlneni`, `sodDphRezim`, PROJ `sodpSpravniPoplatky`, `sodpPokutaDenni`, `pmZmocnitel*`; seznam
  navrhne poradce (vzor: číslo SoD a datum podpisu, které už po prodeji volné jsou). Cena, odeslaná nabídka ani
  zamčený výsledek se nemění; server to musí hlídat stejně (kontrola zámku na serveru, `zamekZakZmeny` /
  `zamekDataRozdilCesta` — výjimka jen pro vyjmenovaná pole prodané varianty).
- Po uložení změny má jít znovu udělat náhled a zápis prodeje do Pipedrive (nová pole se dopíšou; pole „jen do
  prázdného“ dál jen do prázdného).
- U víc zákazníků doporučení: před Prodáno jinému zákazníkovi upozornit, které SoD údaje má vítěz prázdné.
- Testy s pojistkou: model (pole volné po prodeji, ostatní dál zamčená), server (uložení změny SoD pole prodané
  varianty projde, změna ceny / jiného pole 409), mutace.

## 3. KL-I1 — Údaje dealu se řídí kalkulací (přepisovat v OCK i PROJ)

- Dnes: automatizace Pipedrive při založení dealu vyplní „Číslo nabídky (CN)“ = `CN-<id dealu>`, Splatnost 14,
  První / Druhá splátka 50 / 40 a přejmenuje deal. Odeslání pak skončí „Deal patří nabídce CN-444 …“
  (`pdOdeslaniZastaveni`, `netlify/lib/pd_odeslani.mjs` ~ř. 284) a obchodník musí CN přepsat ručně (K60-I1 A).
  U PROJ kalkulátor splátky nepíše (#512), takže v dealu zůstanou 50 / 40 od automatizace.
- Rozhodnutí: **hodnoty dealu se nastavují podle kalkulace a kalkulátor je v Pipedrive přepisuje — u OCK
  i u PROJ.**
  - CN: `CN-<id téhož dealu>` (výchozí hodnota automatizace) není cizí nabídka → odeslání i prodej ho přepíší
    číslem kalkulace bez zastavení a bez ručního zásahu. Skutečně cizí CN (jiná nabídka, jiný deal) dál
    zastaví odeslání a u prodeje nabídne převzetí jako dnes. Pravidlo napiš jedním místem (sdílet s webhookem
    a `pdProdejCnSedi`).
  - Splatnost a splátky: zapisovat vždy podle KL (už dnes u OCK). U PROJ, kde kalkulace splátky nemá (platby nese
    Platba 1–8 a Platební kalendář), **První / Druhá / Třetí splátka vymazat** (prázdné pole) — výklad
    rozhodnutí, ať ho poradce potvrdí; když si nebude jistý, zeptá se J. V. s doporučenou variantou.
  - Náhled „dnes / nově“ ukáže přepis i mazání s důvodem („nastavila automatizace při založení dealu“).
- Testy s pojistkou: náhled a zápis odeslání do dealu s `CN-<vlastní id>` (zapíše, nezastaví), s cizím CN
  (zastaví), PROJ se splátkami 50 / 40 (vymaže); simulátor Pipedrive.

## 4. KL-I2 — Kontakty dealu po prodeji jinému zákazníkovi (změnit na vítěze)

- Dnes: po prodeji vítězi (víc zákazníků) `pd_org_vitez` přepojí organizaci dealu na vítěze, ale kontaktní osoba
  dealu (`person_id`) a pole Kontakt – ve věcech smluvních / obchodních / technických zůstanou osobám původního
  zákazníka (zápis „jen do prázdného“, mez B226). Deal 446: organizace 1878 (vítěz), kontakty 2939–2941 (zákazník A).
- Rozhodnutí: **kontakty se změní na nového vítěze.** Po výměně organizace: Kontakt smluvní / obchodní /
  technický podle e-mailů z KL vítěze (dohledání `pd_dohledani.mjs`, osoba organizace vítěze), kontaktní osoba
  dealu = smluvní kontakt vítěze. Nenalezená osoba = pole se vymaže a náhled to řekne („osoba vítěze v Pipedrive
  není — doplňte ručně“); osoby se nezakládají. Pravidlo „jen do prázdného“ pro tento případ (změna organizace
  dealu na vítěze) neplatí — rozsah navrhne poradce, revize B226.
- Testy s pojistkou: simulátor — prodej dalšímu zákazníkovi přepíše organizaci i kontakty, prodej řídícímu nic
  z kontaktů nemění; náhled ukazuje přepis.

## 5. Drobnosti (rozepsané)

### 5a. KL-I3 — po Prodáno se jednou neukázal náhled zápisu do Pipedrive

- Pozorováno 30. 11. u TEST 9992 (deal 445): `prodejUiProdej('ock')` prodej uložil, ale karta „Zápis prodeje do
  Pipedrive“ zůstala bez náhledu a bez chyby (`PROD_PD.data` = null, `PROD_PD.chyba` = ''). Po znovuotevření
  zakázky náhled i zápis v pořádku. U KL1, KL3, KL4 se neopakovalo.
- Podezřelá místa: `prodejUiProdej` volá `prodPdUiNahled()` jen při `prodPdUiMuze() && ZAK.pdDealId`;
  `prodPdUiNahled` tiše vrátí false, když `PROD_PD.nacita` nebo `prodStav(ZAK)` ještě nic nevrátí (souběh
  s autosave / `onlineOtevri` po uložení?). Úkol: zjistit příčinu (harness, který prodej opakuje), a když
  náhled nejde spustit, ukázat v kartě důvod a tlačítko „Načíst náhled zápisu“ místo prázdna.

### 5b. KL-I4 / K70-B3 — čísla nabídek s příponou

- Odeslání a prodej řídící varianty 2 zapíší do dealu CN `…9994.2` (deal 447); prodej vítězi u víc zákazníků
  zapíše `…9993-B` (deal 446). Zápis prodeje je uzná (`pdProdejCnSedi`, `netlify/lib/pd_prodej.mjs` ~ř. 116).
- Webhook „Vygenerovat nabídku“ (`pdWebhookCisloSedi`, `netlify/lib/pd_webhook.mjs` ~ř. 298) bere příponu
  varianty jen u čísla s písmenem dalšího zákazníka: `…9994.2` → false → 409 „Deal patří jiné nabídce“, nic se
  nezmění (K70-B3, ověřeno 30. 11. funkcemi nad kódem testu). Důsledek: po odeslání / prodeji jiné než první
  varianty v dealu nefunguje znovu „Vygenerovat nabídku“ (aktualizace hlavičky z dealu).
- Úkol: webhook uzná příponu varianty stejně jako prodej (existující přípona), a ověřit `…-B` po výměně
  řídícího (písmeno vítěze, který je teď řídící). Opravit i vedlejší: `pdProdejCnSedi` dnes uzná i příponu
  varianty, kterou zakázka nemá (`.7`). Jedno sdílené pravidlo pro webhook, odeslání (KL-I1) a prodej.
- Souvisí K70-B4 (odeslání ne-řídící varianty píše do dealu její údaje; J. V. 30. 11.: deal vždy ukazuje
  řídící variantu) — pokud se ještě neřeší jinou dávkou, vezmi do téže dávky.

## Testy a předání

- Každý nový test s pojistkou (před opravou selže, po opravě projde — do commitu).
- `bash nastroje/testovaci_kolo.sh --bez-mutaci --proti origin/test` → „VŠE ZELENÉ“ a porovnání sestavení
  „SHODA“ (dávka cenu ani text dokumentu měnit nemá). Mutace serveru po částech pro dotčené funkce
  (`pd_odeslani`, `pd_prodej`, `pd_org_vitez`, `pd_webhook`, `zakazka_kontrola`).
- Pipedrive jen simulátor; na testu nic nezapisuj (ověří testovací sezení na dealech 444–447).
- Předávka dávky (max 3 kB) do `PREDAVKA.md` své větve, commit a push; zpráva koordinaci.
