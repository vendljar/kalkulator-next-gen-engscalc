# STAV kola 73 — KLP po sloučení do testu (krycí list → Pipedrive po prodeji)

Stav: **HOTOVO** (testovací sezení KL × Pipedrive, 2. 12. 2026). Verdikt: **ZELENÁ s výhradami** — body 1–8 a FO
prošly; 2 nálezy (K73-N1 střední, K73-N2 střední), 1 informace. Dopad na cenu: **ne**.

## Hlavička

- Test **v2.12.5** (`/api/zdravi`), `origin/test` b044a326 (KLP #844–#848, FO #842, FP #854, MD3). Main nic.
- Souhlas J. V. se zápisem na testengscalc dán v tomto sezení 2. 12. (rozsah kola 73); Pipedrive jen dealy TEST.
- Účet testovací správce (`KNG_TEST_*`). Postup jako uživatel v prohlížeči (Playwright, funkce tlačítek aplikace,
  dialogy potvrzuje harness; dialog klonu harness odmítá). Pojistky serveru ověřeny přímým uložením (`/api/zakazky`).
- Zakázky: TEST 9991 (deal 444), 9993 (446, víc zákazníků), OVP 9994 (447, jen PROJ), nová 9995 (nový deal 456).
  Prodeje 9991, 9993, 9994 odemčeny s důvodem „TEST K73 – …“ a znovu prodány.

## Výsledky

| bod | scénář | výsledek | poznámka |
|---|---|---|---|
| 1 | 446: Prodáno B v zakázce jen ke čtení | OK | bez dialogu klonu, varianta 1 (žádná nová); potvrzení má řádek „Krycí list — smlouva o dílo — prázdné: …(doplníte i po prodeji, do tisku SoD)“; viz K73-N2 |
| 2 | SoD pole po prodeji | OK | 9991 prodaná: číslo SoD, datum podpisu, režim DPH, místo plnění, pokuta, podpisy, kopie, kontakt zákazníka, zástupce → uloženo; po zámku SoD (`zamekPoTisku('sod')`) zástupce: UI hláška + server 409 „hlavička (zastupci…) se už nemění“; sleva prodané varianty: server 409 (cena zamčená); 9993: vítězi doplněna Faktura v kopii (2) po prodeji — uloženo |
| 3 | údaje nevítěze po prodeji | OK | 9993, zákazník A: UI neuloží; přímé uložení kontaktu i zástupce A → 409 „údaje zákazníka …, který nevyhrál, se už nemění“ |
| 4 | 447 jen PROJ: splátky | OK | náhled „První / Druhá splátka: 50 / 40 → (vymaže se)“ s důvodem; po zápisu První / Druhá / Třetí prázdné. Kombinovaná (OCK + PROJ) zakázka s dealem v rozsahu 444–447 není — u zakázek s číslem OCK (444, 446) splátky zůstávají a zapisují se (30 / 60 / 10) |
| 5 | 446 kontakty po přepojení organizace | OK / NÁLEZ | při prodeji, kdy server organizaci vítěze **zapsal** („zapsano“): kontakty smluvní / obchodní / technický → 2945, Druhý podepisující → 2944 (osoba vítěze), kontaktní osoba dealu → 2945; deal přečten — sedí. Deal, kde organizace už vítěz byla z dřívějška („shoda“): kontakty zůstanou osobám poraženého → **K73-N1**. „Nenalezené = (vymaže se)“ a varování bez smluvního kontaktu vítěze NEOVĚŘENO (vítěz má osoby; OCK nemá Zmocnitele) |
| 6 | 444 prodej řídícímu | OK | kontakty, Podepisující firma, Druhý podepisující, Informováno: „ponechá se“ |
| 7 | karta náhledu po Prodáno | OK | po Prodáno náhled načten (tabulka + Potvrdit), po znovuotevření zakázky náhled trvá; bez náhledu věta + „Načíst náhled zápisu“; po zápisu „Porovnat s Pipedrive znovu“; po změně KL „Krycí list se od posledního zápisu prodeje změnil“ |
| 8 | CN-<id dealu> | OK | nový deal 456 (automatizace vyplnila „CN-456“): odeslání zastaveno „Deal patří nabídce CN-456“ — přepis až #850 |
| FO | fáze po odeslání | OK | deal 456, osoba bez telefonu a e-mailu; po ručním přepsání CN zápis odeslání → automatizace vrátila fázi 23 → 22 (poznámka „Pro posun do další obchodní fáze…“); karta do 5 s: „⚠ Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem“ + „Ověřit fázi v Pipedrive“ |

## Nálezy

### K73-N1 — Kontakty dealu se nepřepíší na vítěze, když organizace dealu už vítěz je („shoda“) (střední, cena ne)

- Kroky: deal 446, organizace = vítěz B (přepojena 30. 11. starší verzí), kontakty = osoby zákazníka A → odemknout
  prodej → Prodáno B → náhled zápisu.
- Stalo se: `pd_org_vitez` vrátí „shoda“, `pdKontaktyVitezRezim` režim přepisu nezapne (jen při „zapsano“) →
  Kontakt smluvní / obchodní / technický a Druhý podepisující „ponechá se“ (osoby A 2939–2941), kontaktní osoba dealu A.
  Deal tak trvale ukazuje organizaci vítěze s kontakty poraženého (právě stav KL-I2, který měla dávka opravit).
- Mělo být: kontakty patří organizaci dealu = vítěz; režim přepisu i při „shoda“, pokud kontakty dealu patří jiné
  organizaci (nebo aspoň náhled upozorní). Ověřeno: po vrácení organizace dealu na A a novém prodeji („zapsano“)
  přepis funguje.

### K73-N2 — Potvrzení prodeje vítězi hlásí jako prázdná pole, která krycí list vítěze ukazuje vyplněná (střední, cena ne)

- Kroky: TEST 9993 (KL vyplněn, když byl řídící A; po výměně je řídící B) → Prodáno B → potvrzení.
- Stalo se: řádek „Krycí list — smlouva o dílo — prázdné: Místo plnění — druh stavby, Pokuta za prodlení zákazníka …“,
  ale krycí list B ukazuje „bytový dům“ a „1 000 Kč“ a zápis prodeje do dealu 446 pokutu 1 000 Kč zapsal.
- Mělo být: jedno pravidlo pro vlastníka hodnot — buď hodnoty patří A (pak je B nemá vidět ani zapsat do dealu), nebo
  patří i B (pak je potvrzení nemá hlásit jako prázdné). Rozhodne J. V. / dávka.

## Informace

- K73-I1: změna režimu DPH ve smlouvě po prodeji (povoleno KL-N2) změní v náhledu zápisu „Sazba DPH“ dealu
  (12 % → 0 % PDP). Hodnota dealu bez DPH beze změny. Jen k vědomí — údaj smlouvy se do dealu propisuje.

## Úklid a co zůstalo (k seznamu ke smazání)

- Nové: deal **456** „TEST K73 FO fáze po odeslání“, osoba **2947** „TEST K73 Bez Kontaktu“ (org 1877),
  zakázka **TEST - 2026 - OPR - CN - 9995** (odeslaná, neprodaná).
- Změněno: 9991 (SoD pole, zástupci, zámek SoD — tisk SoD v historii zámku), 9993 (Faktura v kopii 2 vítěze,
  dvakrát odemčen / prodán), 9994 (odemčen / prodán); historie zakázek nese „TEST K73“.
- Pipedrive: deal 446 dočasně přepojen na org 1877 (pro bod 5) a zápisem prodeje zpět na vítěze 1878; v dealech
  444, 446, 447, 456 vrácena hodnota 1 Kč (447 i Platby a kalendář, poznámky 1136 a 1159 s částkou 1 Kč) —
  pokyn J. V. 1. 12.
- Dál ke smazání (z 30. 11.): zakázky 9991–9994, dealy 444–447, organizace 1877–1879, osoby 2939–2945.
