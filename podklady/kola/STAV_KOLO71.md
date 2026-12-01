# STAV kola 71 — zkouška novinek Pipedrive na testu (PD3, NAV-A, PDE), 1. 12. 2026

Stav: **HOTOVO**. Verdikt: **ZELENÁ** — žádná vada; 2 informace (K71-I1, K71-I2). Dopad na cenu: ne.
(NAV-A vedoucí obchodu doplněno 1. 12. odpoledne — viz Dodatek.)

## Hlavička
- Test v30.11.8 (`b00e0b6`, `/api/zdravi`). Main nic. TESTOVÁNÍ 5, větev `claude/testovani-5`.
- Souhlas J. V. v sezení 1. 12.: „souhlasím“ (zápisy na testengscalc a do dealů TEST pro tuto zkoušku).
- Postup jako uživatel: aplikace v prohlížeči (Playwright; tisk = funkce zámku `zamekPoTisku` s jazykem, bez Wordu),
  náhled → zápis přes `/api/pd/*`, deal čten po zápisu pole po poli. Harnessy mimo repo (`k70.js`, `k70_pd.py`,
  `k71_nova.js`, `k71_vazba.py`, `k71_var2.js`, kontrola funkcí webhooku nad `origin/test`).
- Data: nové TEST zakázky 9982 (OCK 2 šachty, nabídka DE), 9983 (PROJ, nabídka EN), 9984 (OCK, CZ); nové dealy TEST
  448 (9982, výchozí hodnota 1000 Kč), 449 (9983, hodnota 0), 450 (9984, vyhraný); organizace TEST K70 (1876).

## Výsledky

| bod | scénář | výsledek | poznámka |
|---|---|---|---|
| PD3 #833 | odeslání ne-řídící varianty 2 | OK | Klon 9982 → varianta `….2`, tisk DE → dialog „Nastavit variantu …9982.2 jako řídící a zapsat do dealu? Ano: … Ne: řídící zůstane …9982 — jen poznámka“. **Ne**: náhled `neRidici`, CN „ponechá se“; zápis jen poznámka (aktualizována), CN a hodnota dealu beze změny. **Ano**: varianta 2 řídící (uloženo), zápis CN `….2` a fáze 22→23 (jen dopředu). |
| PD3 #832 | webhook s CN `.2` / `.7` | OK (funkce) | Nad kódem `origin/test` b00e0b6: CN `….2` (varianta existuje) → webhook i prodej uznají; `….7` → webhook ne, věta „Číslo nabídky v dealu (….7) ukazuje na variantu .7, kterou kalkulace … nemá. Nic se nezměnilo — opravte číslo nabídky v Pipedrive.“, prodej `.7` už také odmítne (dřív uznal). Živý webhook: výsledek je jen v logu Netlify — neověřeno na webu. |
| PD3 #826 | ověření fáze po prodeji | OK | 9982 / deal 448: zápis prodeje → `akce: overeni` po 9 s → „Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem“, protokol „Ověření fáze dealu 448 po zápisu prodeje: … (fáze v dealu 22, zapsaná 26)“. |
| PD3 #825 | číslo PROJ v dialozích | OK | Prodáno u 9983 (jen PROJ): „Označit variantu TEST - 2026 - OVP - CN - 9983 jako PRODANOU“ (dřív předloha OCK, K70-B1). |
| NAV-A 1 | obchodník | OK | Náhled navázání 403 „ručně navazuje jen administrátor nebo vedoucí obchodu“. (Tlačítko v UI: viz testy dávky.) |
| NAV-A 2 | správce naváže zakázku bez dealu, přepis CN | OK | Náhled: CN dnes/nově, odkaz prázdný/nový. Navázání 448 a 449 s přepisem CN → CN = číslo zakázky, odkaz zapsán; vazba „potvrzeno“, zdroj „rucne“, protokol „Zakázku ručně navázal na deal …“. |
| NAV-A 3 | vyhraný deal | OK (admin i vedoucí, viz Dodatek) | Admin na vyhraný 450: varování „Deal je v Pipedrive vyhraný“, navázání projde; bez přepisu CN zůstalo `CN-450`. Vedoucí (má dostat 403): na testu není účet. |
| NAV-A 4 | obsazený deal / jiný deal | OK | 9877 → 448: 409 „Deal 448 už má v aplikaci jinou kalkulaci“ (`obsazeno`); 9982 → 450: 409 `jinyDeal`. |
| NAV-A 5 | po navázání odeslání a prodej; Zrušit vazbu | OK | 448 a 449 po ručním navázání: odeslání i prodej zapsány (níže). Zrušit vazbu 9984↔450 → `odkazVDealu: smazano`. „R3 automatizace účtu“ ze zadání: nerozpoznáno, neověřeno. |
| PDE a | DE nabídka OCK, deal s hodnotou v Kč | OK | Zámek `jazyk de / mena EUR` (server). Náhled odeslání: `zmenaMeny CZK→EUR`, hodnota v EUR, kolize „zapíše se až po potvrzení změny měny“, poznámka s EUR. Zápis bez potvrzení → 409 `menaNepotvrzena` „… Nic se nezapsalo“; s `potvrzeniMeny: EUR` → deal měna EUR, hodnota = náhled. |
| PDE b | EN PROJ, Platby v EUR | OK | Zámek `en / EUR`. Prodej: Platba 1, 2, 4–7 v EUR (sedí s náhledem i v dealu), 3 a 8 prázdné; Platby + „mimo pole“ = hodnota dealu v EUR; Platební kalendář v EUR. |
| PDE c | česká nabídka | OK | 9984 (cz): zámek `cz / CZK`, náhled v CZK, bez změny měny. |
| PDE d | starší nabídka | OK | CN-432 a CN-437 (zámek 27. 11., bez jazyka) → náhled v CZK, bez změny měny. |
| PDE e | deal s hodnotou 0 | OK | 449: náhled bez `zmenaMeny`, zápis rovnou → deal EUR. |
| PDE f | prodej DE se SoD v Kč | OK | Tisk SoD česky (záznam `sod.mena CZK`) → náhled prodeje: řádek „Hodnota dealu — SoD v Kč“, „hodnota dealu = cena nabídky v EUR bez objednaných příplatků — smlouva o dílo je vytištěná v Kč“, hodnota EUR. |

## Nálezy / informace

- **K71-I1 (informace, cena ne):** automatizace „Povinný kontakt v5“ vrací fázi i po **odeslání** (deal 448: 23 → 22 za 2 s);
  ověření fáze (#826) běží jen po prodeji, po odeslání aplikace nic nehlásí. Návrh: totéž ověření i po zápisu odeslání.
- **K71-I2 (informace, cena ne):** u EUR dealu (449) se „Pokuta za prodlení zákazníka se součinností (Kč / den)“ zapíše
  v CZK podle textu KL („1 000 Kč“) — pole je v Kč z názvu, deal v EUR. Ponechat / rozhodne J. V.

## Co zůstalo na testu a v Pipedrive
- Zakázky TEST 9982 (2 varianty, řídící `.2`, prodej odemčen, SoD v Kč), 9983 (prodaná), 9984 (vazba zrušena).
- Dealy TEST 448 (EUR, CN `….2`), 449 (EUR, Platby), 450 (vyhraný, odkaz smazán). Mazat s ostatními po kole po main.

## Dodatek — NAV-A vedoucí obchodu (1. 12. odpoledne)

- Souhlas J. V. v sezení: „souhlasím se založením účtu TEST K71 Vedoucí“ (varianta a, koordinace).
- Účet `TEST K71 Vedoucí` (`@priklad.cz`, role Vedoucí) založen správcem; heslo jen v proměnné jednoho běhu, nikam nezapsáno.
- Vedoucí → vyhraný deal 450: 403 „Deal je v Pipedrive vyhraný — na vyhraný deal navazuje jen administrátor.“ OK
- Vedoucí → otevřený deal TEST 451, zakázka TEST 9877: náhled (CN dnes CN-451 / nově číslo zakázky, odkaz) → navázání
  s přepisem CN 200; vazba „potvrzeno“, zdroj „rucne“, protokol „Zakázku ručně navázal na deal 451“ s autorem
  TEST K71 Vedoucí. OK
- Účet hned deaktivován: přihlášení 401, stará relace 401 „Účet je vypnutý. Obraťte se na správce.“
- Zůstává: deaktivovaný účet TEST K71 Vedoucí, deal TEST 451 navázaný na TEST 9877.
