# KLP2 bod 5 (#859, K73-N2) — rozbor polí krycího listu: zákaznická × zakázková

Stav 3. 12. 2026, větev `claude/klp2`. **Rozhodnuto J. V. 3. 12.: varianta (a) + `sodDphRezim` pole zákazníka (provedeno v KLP2).**

## Dnešní stav (kód)

- **Zákaznická pole** (`zakaznikPole: true` v `src/kryci.js` / `src/kryci_proj.js`): ruční hodnota se vede
  po zákaznících (`kl.hodnoty` + `kl.vzVlastnik`, `kl.hodnotyZakaznika[id]`, VZ-E3). Obrazovka KL
  (`klVzKomu` → `vzKlRucni`), tisk SoD (pohled zákazníka), zápis do dealu (`pdnPohledRidiciho`) i potvrzení
  prodeje je čtou TÝMŽ pravidlem pro řídícího / vítěze → po výměně řídícího všude hodnoty vítěze.
  OCK (28): jmenoPrijmeni, zakaznik, kontaktZakaznikTel/Email, ico, dic, adresaZakaznik, zastBanka, zastUcet,
  zastZapis, scoring, zástupci smluvní/obchodní/technický/fakturace (12 polí), objPodpisFirma,
  objPodpis2Jmeno, objPodpis2Funkce, objKopie1, objKopie2. PROJ: totéž bez podpisů (ty bere OCK).
- **Sdílená pole varianty** (vše ostatní): jedna ruční hodnota pro všechny zákazníky; obrazovka, tisk i zápis
  do dealu ji čtou stejně (`kl.hodnoty`).

## Příčina K73-N2 (TEST 9993)

`vzProdejSodPrazdna` (potvrzení „Prodáno zákazníkovi“) čte VŠECHNA kontrolovaná pole přes `vzKlRucni`
(pravidlo zákaznických polí). Mezi kontrolovanými jsou ale i sdílená pole **sodMistoPlneni** (druh stavby)
a **sodPokutaDenni** (OCK), **sodpSpravniPoplatky**, **sodpPokutaDenni** (PROJ). Hodnota zapsaná za řídícího A
nemá vlastníka → `vzKlRucni(…, B, …)` = prázdné, kdežto KL i zápis do dealu ji čtou jako sdílenou (1 000 Kč).
Jen potvrzení je mimo — KL, zápis prodeje a tisk SoD se shodují.

## Návrh

1. **Oprava (vždy):** potvrzení čte pole stejně jako krycí list — zákaznické pole přes `vzKlRucni`, sdílené
   z `kl.hodnoty` (+ předvyplnění, kde je). Jedna funkce „hodnota pole KL pro zákazníka“ pro potvrzení
   i harness. Ceny ani text SoD se nemění.
2. **Zakázková pole (zůstanou sdílená, potvrzení je nehlásí jako prázdná, když jsou vyplněná):**
   druh stavby / místo plnění (`sodMistoPlneni`), adresa stavby, termíny (stavba, montáž), atypy, rozsah,
   technické údaje, obchodník, zhotovitel, číslo CN/SoD (odvozená), datum podpisu (ke dni tisku).
3. **K rozhodnutí J. V. — smluvní podmínky dnes SDÍLENÉ** (platí pro variantu, ne pro zákazníka):
   - (a) **doporučeno:** nechat sdílené — jsou to podmínky prodané nabídky (pokuta za prodlení zákazníka,
     splatnost, zálohy, zádržné, záruka, pokuty, plátce/sazba DPH). Po výměně řídícího je vítěz převezme
     ve stejné výši; KL, potvrzení, deal i SoD ukazují totéž. Porovnání sestavení beze změny (SHODA).
   - (b) přesunout mezi zákaznická: `sodPokutaDenni`, `sodDphRezim` (režim DPH — předvyplnění už bere DIČ
     vítěze, ale ruční volba za A by platila i pro B), příp. sekci obchodních podmínek. Pak vítěz bez vlastní
     hodnoty dostane předvyplnění (Firma / podle DIČ), ne hodnotu A → vědomá změna hodnot v SoD u zakázek
     s víc zákazníky a vyměněným řídícím (zapíše se do `--ocekavane`).
   Doporučení: (a) + výjimka `sodDphRezim` jako zákaznické (odvozuje se z DIČ zákazníka).
4. **Harness v prohlížeči** (`overit_klp2_ridici.mjs`): zakázka A+B, ruční hodnoty u A (zákaznická
   i sdílená) a u B, výměna řídícího / Prodáno B → KL, potvrzení, náhled zápisu (pdnPodklad) a data SoD
   ukazují tytéž hodnoty vítěze; potvrzení nehlásí vyplněné sdílené pole jako prázdné.
