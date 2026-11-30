# STAV kola 70, část B — Pipedrive (plné kolo před main, test v26.11.3, 694ddeef)

Stav: **HOTOVO** (TESTOVÁNÍ 5, 27. 11. 2026). Verdikt: **ZELENÁ s výhradami** — žádná vada ceny ani zápisu do Pipedrive;
1 nízký nález textu (K70-B1), 1 informace pro ostrý provoz (K70-B-I1); B9 a EUR část B6 NEOVĚŘENO (chybí TEST data).
Dopad na cenu: **ne**.
Zadání: `podklady/kola/ZADANI_PLNE_KOLO_PRED_MAIN_2026-11-27.md` (větev `claude/plne-kolo-zadani`), §5 B0–B11.

## Hlavička

- Test v26.11.3 (`/api/zdravi`), kandidát `origin/test` = 694ddeef. Main nic.
- Kdo: TESTOVÁNÍ 5, větev `claude/testovani-5`. Účty: testovací správce (`KNG_TEST_*`), obchodník (`KNG_TEST_OBCHODNIK_*`).
- **Souhlas J. V. v sezení 27. 11.:** „souhlasím, založ vlastní TEST organizaci“; „schvaluji všechny potřebné úpravy
  v testovacím dealu pipedrive“; vypínání zápisu znovu netestovat (převzít kolo 60).
- Pipedrive jen dealy TEST: 432 (OCK), 437 (PROJ), 439 (B0), nové 442 (B6) a 443 (B9). Založeno: organizace „TEST K70 s.r.o.“
  (1876), smyšlené osoby 2934–2938 (`@priklad.cz`). Osoby ve STAV jen „sedí / nesedí“.
- Postup jako uživatel: aplikace v prohlížeči (Playwright; dialogy potvrzeny harnessem) — Odemknout prodej, Odemknout
  k úpravám, úprava, zámek stejnou funkcí jako tisk (`zamekPoTisku`, bez generování Wordu), Prodáno; náhled a zápis
  `/api/pd/odeslani|prodej` jako tlačítka. Před každým zápisem uložen náhled, po zápisu deal čten pole po poli.
- Harnessy mimo repo: `k70.js`, `k70_pd.py`, `k70_b10.js`, `k70_plan.js`, `k70_strany.js`, `k70_hlav.js`.

## Výsledky

| bod | scénář | výsledek | poznámka |
|---|---|---|---|
| B0 | GET: prázdná / vyplněná pole osoba a organizace | OK | Prázdné = klíč s `null` (aplikace pozná jako prázdné). Vyplněné (deal 439: osoba, organizace, kontakt) = celé číslo ID; aplikace s ním počítá jako s vyplněným („ponechá se“, B4). |
| B1 | Mapa polí | OK | 73 spárováno, 0 chybí / jiný typ / nejednoznačné; všechna pole PD2. |
| B2 | Odeslání OCK (CN-432) | OK | Náhled: smluvní kontakt nalezen podle e-mailu — „Jméno (Organizace)“ sedí; obchodní (e-mail u dvou osob) „nelze — víc osob“; technický „nelze — osoba není“; Datum nabídky. Zápis: zapsáno přesně to (kontakt sedí, Datum nabídky = den zámku), obchodní/technický prázdné, poznámka aktualizována na místě (počet beze změny), fáze/hodnota/osoba/organizace dealu beze změny, nic nezaloženo. |
| B3 | Odeslání PROJ (CN-437) | OK | Poznámka nese CN-437 i v závěrečné značce (#779); dvě odeslání za sebou → stále jedna poznámka odeslání (aktualizace na místě, druhé „beze změny“). |
| B4 | Prodej OCK (CN-432) | OK | Zapsáno jen do prázdných: Podepisující firma (organizace podle názvu — sedí), Informováno Tech (dnešek). Ručně vyplněné Informováno BO zůstalo („ponechá se“), vyplněný kontakt nepřepsán, pokuta „5.000 Kč“ nelze (B8). Stav dealu open, fáze 26, hodnota beze změny. Nabídku vypracoval „nelze“ (testovací účet není uživatel Pipedrive — očekávané). |
| B5 | Prodej PROJ, nový plán (CN-437) | OK | Platba 1, 2, 4–7 zapsány a sedí s náhledem; součet Plateb + „mimo pole Platba“ = cena díla = součet Platebního kalendáře; Platba 3 a 8 bez milníku prázdné. Mazání: Platba 3 ručně vyplněná → náhled „vymaže se“ s důvodem → po zápisu prázdná, ostatní Platby beze změny. Způsob fakturace u PROJ nezapsán. Správní poplatky záporné „nelze“, hodnota v dealu nepřepsána. |
| B6 | Prodej PROJ se starým plánem (9454 K18-P14, deal 442) | OK (EUR viz K70-B2) | Starý plán: Platby 1–8 „prázdné“, nic nezapsáno; ručně vyplněná Platba 1 po zápisu zůstala (nemaže se). Druhý podepisující a Zmocnitel nalezeni podle jména u organizace dealu — sedí. Podepisující firma nenalezena → „nelze“, nic nezaloženo. Fáze — viz K70-B-I1. PROJ v EUR: na testu žádná TEST zakázka PROJ v EUR (kód: `pdnPlatby` vrací nic pro `pl.eur`, stejná větev jako starý plán). |
| B7 | Souběh náhled × ruční změna | OK | Po náhledu prodeje 432 ručně vyplněno Informováno BO → zápis 409 „Deal v Pipedrive nebo podklad zápisu se od náhledu změnil — nic se nezapsalo“; nový náhled ukázal pole jako „ponechá se“. |
| B8 | Částky | OK | „5.000 Kč“ → „nelze — tečka jako oddělovač tisíců… napište 5 000 Kč“; záporná → „nelze — částka je záporná“; text → „nelze — není částka“; ostatní pole zapsána. |
| B9 | Kombinovaná OCK + PROJ | OK (dodatek 30. 11.) — viz Dodatek | Na testu není TEST zakázka s cenou OCK i PROJ (zkoušeno 13 kandidátů; „kombinované“ mají jednu stranu bez ceny). Ověřeno jen: zakázka s cenou jen OCK → hodnota z OCK, jen PROJ → z PROJ. Nová kombinovaná = celá kalkulace + tisk (TESTOVÁNÍ 4 / J. V.). |
| B10 | Práva | OK | Obchodník u cizí zakázky 403 (náhled i zápis s platným otiskem), protokol beze změny; #793 karta „Co by se zapsalo“ jen administrátor. Vypnutý zápis: převzato z kola 60 (v25.11.3; kontrola `PIPEDRIVE_ZAPIS` v `lib/pipedrive.mjs` se do v26.11.3 nezměnila) — J. V. 27. 11. |
| B11 | Úklid | OK | viz níže |

## Nálezy

### K70-B1 — Dialogy u zakázky jen PROJ ukazují číslo předlohy OCK (nízká, cena ne)

- Kroky: CN-437 (jen PROJ) → Odemknout prodej / Odemknout k úpravám / Prodáno.
- Stalo se: text dialogu „Odemčení prodeje varianty 2026 - OPR - CN - .“, „Označit variantu 2026 - OPR - CN -  jako PRODANOU“.
- Mělo být: CN-437 (číslo PROJ) — stejně jako #772 / K59-N1 u zámku a poznámky. Jen text dialogu; uložená data správně.

### K70-B-I1 — Automatizace Pipedrive vrátí fázi po zápisu prodeje (informace, cena ne)

- Deal bez kontaktní osoby s telefonem a e-mailem (442): zápis prodeje přesunul deal do fáze 26 a kalkulátor hlásí
  „Fáze dealu“ zapsáno; automatizace „Povinný kontakt v5“ ho za 3 s vrátila do 22 s poznámkou „Pro posun do další
  obchodní fáze prosím vyplň telefon a e-mail kontaktní osoby“. Kalkulátor o tom neví.
- Pro main: rozhodne J. V. — kontaktní osoba povinná v dealu před prodejem (návod), nebo kalkulátor po zápisu fázi
  přečte a upozorní (dávka).

## Úklid (B11) a co zůstalo

- Deal 432: vymazána pole vyplněná kolem (kontakt smluvní, Podepisující firma, Informováno BO / Tech). Zůstává
  Datum nabídky = 27. 11. (nový zámek nabídky). Fáze, hodnota, stav beze změny.
- Deal 437: vymazány Platby 1–7, Podepisující firma, Informováno. Datum podpisu a termíny PROJ odpovídají novému
  prodeji 27. 11. Správní poplatky dál stará hodnota (K59-I1, neřešeno). Poznámka odeslání jedna.
- Deal 439: vymazána pole z B0.
- Zakázky: CN-432 a CN-437 — hlavička a krycí list vráceny na hodnoty před kolem, nový zámek nabídky 27. 11., prodané.
  9454 (K18-P14), 9854, 9830 — krycí list vrácen, prodej odemčen (před kolem neprodané), vazba na deal zrušena
  (deal v zakázce odmítnutý, odkaz v dealu smazán). Historie zakázek nese záznamy kola (odemčení s důvodem „TEST K70“).
- Pipedrive zůstává (smazat jen na pokyn J. V.): dealy 439, 442, 443; organizace 1876; osoby 2934–2938.
- PIPEDRIVE_ZAPIS na testu beze změny (ano).

## Dodatek 30. 11. 2026 — B9 a B6 EUR (pokyn J. V. přes koordinaci 27. 11.)

Test mezitím v27.11.3 (`9d39cd4`); od kandidáta 694ddeef se měnil jen dotisk (`src/nabidka.js`, `slovnik.js`,
`podminky.js`, `ui/zamek_ui.js`), `netlify/` beze změny — výsledek platí i pro kandidáta.

**B9 — kombinovaná OCK + PROJ, víc šachet: OK.**
- Nová TEST zakázka `TEST - 2026 - OPR - CN - 9981` („TEST K70 kombinovaná OCK + PROJ“): OCK se 2 šachtami z TEST 9877
  (příplatek jen v šachtě 2) + naceněná PROJ část z TEST 9830, číslo PROJ `TEST - 2026 - OVP - CN - 9981`.
  Zamčena stejně jako tiskem (`nabidka`), navázána webhookem na deal TEST 443 („čeká“ → potvrzeno), Prodáno.
- Pravidlo aplikace D6 (`src/zakazka.js:676–695`): má-li zakázka číslo OCK, strana PROJ je **vyřazená a vynulovaná**
  — kombinovaná zakázka s oběma cenami záměrně nevzniká (proto ji na testu nešlo najít). Očekávání zadání
  „hodnota = součet“ tedy nastat nemůže; platí „OCK má přednost“.
- Náhled prodeje: hodnota dealu „OCK: cena řídící varianty“, žádný řádek ze strany PROJ, žádná Platba; Příplatky
  v nabídce = text se šachtou 2 (#767). Zápis: hodnota dealu = náhled (sedí), pole PROJ (Platby, termíny) zůstala
  prázdná, poznámky beze změny, nic nezaloženo.
- Fáze: zapsána 26, automatizace „Povinný kontakt v5“ ji za 4 s vrátila na 22 — K70-B-I1 reprodukováno.

**B6 v EUR: v zápisu do Pipedrive nemůže nastat → K70-B2.**

### K70-B2 — Platby PROJ do Pipedrive vždy v Kč, i u cizojazyčné (EUR) nabídky (otázka pro J. V., cena ne)

- Měna nabídky PROJ se řídí jazykem dokumentu (`menaDokumentu`, `src/format.js:80`: cz = Kč, jinak EUR). Podklad pro
  Pipedrive ale počítá stranu PROJ vždy česky a v Kč (`src/pd_nanecisto.js:141` `nabidkaProjPlatby(zak, v, 'cz')`,
  `:146` `mena: 'CZK'`), jazyk vytištěné nabídky nezná.
- Důsledek: u nabídky PROJ vytištěné v EN/DE/FR (EUR) se Platby 1–8 i hodnota dealu zapíšou v Kč (částky plánu v Kč),
  větev „EUR → Platby nepsat“ (`pdnPlatby`, `pl.eur`) se nikdy neuplatní. Zadání B6 čekalo „Platby se nepíší ani nemažou“.
- Rozhodne J. V.: (a) deal se vede v Kč — v pořádku, jen upravit očekávání / návod; (b) u cizojazyčné nabídky Platby
  nepsat (dávka: jazyk odeslané nabídky do zámku a podkladu). Doporučení: (a), hodnota dealu je v Kč i dnes.

### Co zůstalo na testu a v Pipedrive (dodatek)

- Zakázka `TEST-2026-OPR-CN-9981.json` (nová, prodaná, zámek nabídky 30. 11., vazba na deal 443 potvrzená) — TEST,
  smazat na pokyn J. V. TEST 9877 a 9830 beze změny.
- Deal 443: CN = TEST 9981, hodnota a údaje KL zapsány, fáze vrácena automatizací na 22.

**Rozhodnutí K70-B2 (J. V. 30. 11., předala koordinace):** u nabídky PROJ v cizím jazyce se do Pipedrive bude zapisovat
v EUR (Platby 1–8, hodnota dealu, měna dealu EUR). Roadmapa #830, samostatná dávka po main. Kolo 70 B uzavřeno.
Testovací záznamy (zakázka TEST 9981, dealy 439 / 442 / 443, organizace 1876, osoby 2934–2938) zůstávají do kola po
nasazení do main.

**Rozhodnutí J. V. v sezení TESTOVÁNÍ 5 (30. 11.):**
- K70-B-I1: kalkulátor po zápisu deal přečte, a když fáze neodpovídá, upozorní („Pipedrive vrátil fázi — doplňte kontaktní
  osobu s telefonem a e-mailem“). Dávka, roadmapa, příští týden.
- K59-I1 (stará částka Správních poplatků v dealu TEST 437): nechat.
- PIPEDRIVE_SPUSTENI C9: zápis na testengscalc zůstává zapnutý i po main, jen dealy TEST.
- K60-I1 (přepis CN novým dealem): J. V. chce podrobné vysvětlení, rozhodnutí zatím nepadlo.

## Dodatek 30. 11. odpoledne — varianty a vazba na deal (otázky J. V.)

**Rozhodnutí J. V. 30. 11.:** K60-I1 = varianta A (jen návod: existující kalkulaci navázat novým dealem až po založení
dealu — přepsat CN, pak „Vygenerovat nabídku“). **Deal má vždy ukazovat ŘÍDÍCÍ variantu**, ne naposledy odeslanou.

### K70-B3 — Webhook neuzná CN varianty („….2“) a odmítne deal 409 (střední, cena ne) — OVĚŘENO

- Odeslání i prodej varianty 2 zapíšou do dealu CN s příponou (`…9830.2`, náhled kola 70 B). Zápis prodeje takové CN
  uzná (`pdProdejCnSedi`), webhook ne: `pdWebhookCisloSedi(„…9981“, „…9981.2“, zakázka s variantou 2)` = false
  (příponu bere jen u čísla s písmenem dalšího zákazníka), handler pak vrátí 409 „Deal patří jiné nabídce“ a nic
  nezmění (`netlify/functions/pd_webhook.mjs` ~ř. 200–206).
- Ověření: funkce spuštěné nad kódem `origin/test` 9d39cd4 (v27.11.3): CN = číslo zakázky → webhook true / prodej true;
  CN = `.2` (zakázka variantu 2 má) → webhook **false** / prodej true; CN = `.7` (varianta neexistuje) → webhook false /
  prodej true. Na živém webu výsledek webhooku vidět nejde (log jen v Netlify, u prodané zakázky se do protokolu
  nic nepíše) — dvě zkoušky na dealu 443 (30. 11. 10:11 a 11:30) proběhly bez záznamu, nerozliší úspěch od 409.
- Dopad: po odeslání / prodeji jiné než první varianty nefunguje v dealu znovu „Vygenerovat nabídku“ (aktualizace
  hlavičky z dealu). Nic se nepřepíše ani neztratí.
- Návrh opravy (dávka): webhook bere příponu varianty stejně jako prodej (`pdWebhookCisloVarianta` + existence přípony).
- Vedlejší: `pdProdejCnSedi` uzná i příponu varianty, kterou zakázka nemá (`.7`) — informace pro tutéž dávku.

### K70-B4 — Odeslání zapíše do dealu odesílanou variantu, ne řídící (střední, cena nabídky ne) — podle kódu

- `netlify/lib/pd_odeslani.mjs:67–75`: podklad zápisu odeslání bere ODESÍLANOU variantu „jako řídící v kopii“.
  Odešle-li obchodník variantu 2, která není řídící, dostane deal její hodnotu, CN a údaje KL. Prodej je v souladu
  (prodaná varianta je vždy řídící, PR #563).
- Rozpor s rozhodnutím J. V. 30. 11. „deal vždy ukazuje řídící variantu“. Návrh (dávka): odeslání ne-řídící varianty
  údaje dealu nemění (jen poznámka s odeslanými variantami), nebo nabídne „nastavit jako řídící a zapsat“.
