# STAV — krycí list → Pipedrive, 4 nové TEST kalkulace (30. 11. 2026)

Stav: **HOTOVO** (testovací sezení, větev `claude/testovani-kl-pipedrive`). Verdikt: **zápis KL do Pipedrive funguje —
všechna mapovaná pole sedí** u všech 4 kalkulací (odeslání i prodej, deal přečten zpět pole po poli). 2 nálezy (VZ),
4 informace. Dopad na cenu: **ne**. Kód beze změny.

## Hlavička

- Test v30.11.1 (`/api/zdravi`, `origin/test` 44638b53). Main ani ostrý web nic; účty `KNG_MAIN_*` nepoužity.
- Účet: testovací správce (`KNG_TEST_*`). Postup jako uživatel v prohlížeči (Playwright, funkce tlačítek aplikace;
  dialogy potvrzoval harness): Duplikovat zakázku → hlavička a KL (pole po poli) → deal id v Controllingu →
  Odemknout → zámek stejnou funkcí jako tisk (`zamekPoTisku`, bez Wordu) → náhled „dnes / nově“ → zápis odeslání →
  Prodáno → náhled → zápis prodeje → čtení dealu. Harnessy mimo repo (scratchpad: `k1_priprav.js`, `k2_odesli.js`,
  `k2b_odesli.js`, `k3_prodej.js`, `vz_pridej.js`, `vz_prodej.js`, `vz_oprava.js`, `tabulky.py`).
- Souhlas J. V. se zápisem na testengscalc dán v tomto sezení 30. 11.; zápis do TEST dealů povolen J. V. 30. 11.
  (v sezení: „veškeré přístupy do testovacích dealů máš schválené“).
- Ceny nevymyšlené: vstupy kalkulací převzaty duplikací z TEST 9830 (OCK), TEST 9877 (víc šachet) a TEST OVP 9830
  (PROJ s plánem plateb); cena jen výpočtem z ceníku. Ruční cenové položky žádné.
- Mapa polí: 70 polí dealu + 3 organizace (`netlify/lib/pd_mapa.mjs`, PD_POLE_VERZE 5), všechna spárovaná na účtu.

## Zakázky a dealy

| # | zakázka (test) | deal | co se zkoušelo | výsledek |
|---|---|---|---|---|
| KL1 | `TEST - 2026 - OPR - CN - 9991` | [444](https://engineersczsro2.pipedrive.com/deal/444) | OCK, 1 šachta | odeslání + prodej zapsány, sedí |
| KL2 | `TEST - 2026 - OPR - CN - 9992` | [445](https://engineersczsro2.pipedrive.com/deal/445) | víc šachet: 2 typy (1 + 2 ks), příplatek jen v šachtě 2 | sedí; poznámka šachet v dealu („2 varianty šachet, celkem 3 ks“) |
| KL3 | `TEST - 2026 - OPR - CN - 9993` | [446](https://engineersczsro2.pipedrive.com/deal/446) | víc zákazníků: A = TEST KL Pipedrive (řídící při odeslání), B = TEST KL Vítěz; tisk oběma, Prodáno B | sedí; organizace dealu → vítěz (org 1878, „nalezena“ podle IČO), CN `…9993-B`, poznámka „Další zákazníci“; viz KL-N1, KL-N2, KL-I2 |
| KL4 | `TEST - 2026 - OVP - CN - 9994` (řídící varianta 2, `…9994.2`) | [447](https://engineersczsro2.pipedrive.com/deal/447) | PROJ, nový plán plateb | sedí; Platba 1, 2, 4, 5 + Platební kalendář, Platba 3, 6–8 prázdné (milník bez platby) |

Odkazy na kalkulace: `https://testengscalc.netlify.app/?zakazka=TEST-2026-OPR-CN-9991.json` (…9992, …9993,
`TEST-2026-OVP-CN-9994.json`). Všechny dealy ve fázi 26 „Vyhrané k podpisu SoD“, stav open; fáze se nevrátila
(osoba dealu má telefon i e-mail — K70-B-I1 se neprojevilo).

Záznamy v Pipedrive založené sezením: organizace 1877 (zákazník), 1878 (vítěz VZ), 1879 (podepisující firma),
smyšlená IČO 99930013 / 99930021 / 99930030; osoby 2939–2945 (`@priklad.cz`). Dealy 432, 437, 439, 442, 443
a zakázka TEST 9981 beze změny. Automatizace „Vygenerovat nabídku“ beze změny.

## Vazba kalkulace ↔ deal (bez změny automatizace)

Webhook je omezen na deal 432, proto: deal id v Controllingu (administrátor, `ctrlUiPdDeal`) + v dealu pole
„Odkaz na kalkulaci“ = odkaz na kalkulaci (`pd_overeni.mjs`, zdroj „odkaz“). Stav vazby „čeká / V pořádku“ se týká
jen webhooku — tady nevzniká. Navíc nutné přepsat v dealu „Číslo nabídky (CN)“ (viz KL-I1).

## Pole KL × Pipedrive

Souhrn (stav po zápisu prodeje, ověřeno čtením dealu):

| kalkulace | polí KL (viditelných) | vyplněno | sedí | pole v Pipedrive chybí | záměrně se nezapisuje | nelze |
|---|---|---|---|---|---|---|
| KL1 OCK | 101 | 100 (+ „Ruční položky“ prázdné záměrně) | 47 | 30 | 22 | 1 (Nabídku vypracoval) |
| KL2 OCK víc šachet | 101 | totéž | 47 | 30 | 22 | 1 |
| KL3 OCK víc zákazníků | 101 | totéž (u vítěze po opravě KL-N2) | 47 | 30 | 22 | 1 |
| KL4 PROJ | 123 | 123 | 52 | 48 | 21 | 2 (Nabídku vypracoval, Odpovědná osoba za projekci) |

„nelze“ = pole typu uživatel Pipedrive; testovací účet ani smyšlený e-mail odpovědné osoby nejsou uživateli
Pipedrive — očekávané (jako K70 B4). Kontakty smluvní / obchodní / technický, Podepisující firma, Druhý
podepisující a Zmocnitel dohledány v Pipedrive — sedí. Informováno BO / Tech = datum zápisu (pravidlo PD2) — sedí.
Datum nabídky zapisuje jen odeslání, Datum podpisu u OCK jen ruční — sedí. KL2 a KL3 dávají stejnou tabulku jako
KL1 (pole po poli totožné výsledky), liší se jen obsahem Příplatků (šachta 2), poznámkami a organizací (KL3).

### KL1 (platí i pro KL2 a KL3) — OCK

| pole KL | id | vyplněno | pole Pipedrive | výsledek |
|---|---|---|---|---|
| Jméno obchodníka | obchodnik | ano | Vlastník dealu | záměrně se nezapisuje — obchodník = vlastník dealu |
| Název akce | nazevAkce | ano | Název dealu | záměrně se nezapisuje — název dealu vede CRM |
| Číslo nabídky (CN) | cisloCN | ano | Číslo nabídky (CN) | sedí |
| Číslo SoD | cisloSod | ano | — | pole v Pipedrive chybí |
| Adresa stavby | adresaStavby | ano | Adresa realizace | záměrně se nezapisuje — zdroj je CRM (čte se do kalkulace) |
| Hodnota zakázky bez DPH | hodnotaBezDph | ano | Hodnota dealu | sedí |
| Příplatky v nabídce | priplatkyNabidka | ano | Příplatky v nabídce | sedí |
| Ruční položky v ceně | rucniPolozky | NE | — | prázdné v KL (ruční položky se nevymýšlejí); pole v Pipedrive chybí |
| Objednané příplatky | priplatkyObjednane | ano | — | pole v Pipedrive chybí (Příplatky v nabídce = nabídnuté) |
| Zhotovitel | dodNazev | ano | — | záměrně se nezapisuje — údaj naší firmy |
| IČO / DIČ zhotovitele | dodIcoDic | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Sídlo zhotovitele | dodSidlo | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Bankovní spojení zhotovitele | dodBanka | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Kontakt na zhotovitele (telefon, e-mail) | dodKontakt | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Nabídku vypracoval | dodZpracoval | ano | Nabídku vypracoval | nelze — testovací účet mezi uživateli Pipedrive není |
| Jméno a příjmení kontaktu | jmenoPrijmeni | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Zákazník (smluvní partner) | zakaznik | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Telefon na zákazníka | kontaktZakaznikTel | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| E-mail na zákazníka | kontaktZakaznikEmail | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| IČO | ico | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| DIČ | dic | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Adresa (sídlo) zákazníka | adresaZakaznik | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Bankovní spojení zákazníka | zastBanka | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Číslo účtu / směrový kód | zastUcet | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Zápis v rejstříku (zákazník) | zastZapis | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Scoring Cribis / Pipedrive | scoring | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Ve věcech smluvních — jméno | zastSmluvniJmeno | ano | Kontakt – ve věcech smluvních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — pozice (podepisuje smlouvu) | zastSmluvniPozice | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — telefon | zastSmluvniTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail | zastSmluvniEmail | ano | Kontakt – ve věcech smluvních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Ve věcech obchodních — jméno | zastObchodniJmeno | ano | Kontakt – ve věcech obchodních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — telefon | zastObchodniTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail | zastObchodniEmail | ano | Kontakt – ve věcech obchodních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Ve věcech technických — jméno | zastTechnickyJmeno | ano | Kontakt – ve věcech technických | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — telefon (nutný telefon NEBO e-mail) | zastTechnickyTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail (nutný telefon NEBO e-mail) | zastTechnickyEmail | ano | Kontakt – ve věcech technických | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Fakturace — e-mail | zastFakturyEmail | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| Fakturace — telefon | zastFakturyTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| Typ smlouvy | typSmlouvy | ano | Typ smlouvy | sedí |
| Typ produktu / služby | typProduktu | ano | Typ zakázky | záměrně se nezapisuje — zdroj je CRM (čte se do kalkulace) |
| Splatnost faktur (dní) | splatnostDni | ano | Splatnost faktur (dny) | sedí |
| Platnost nabídky | platnostNabidky | ano | Platnost nabídky (měsíce) | sedí |
| Způsob fakturace | zpusobFakturace | ano | Způsob fakturace | sedí |
| Záloha / dílčí faktura č. 1 | zaloha1 | ano | První splátka (%) | sedí |
| Dílčí faktura č. 2 | faktura2 | ano | Druhá splátka (%) | sedí |
| Konečná faktura | fakturaKonc | ano | Třetí splátka (%) | sedí |
| Zádržné – do odstranění vad a nedodělků | zadrzne | ano | Zádržné – do odstranění VaN | sedí |
| Zádržné do odstranění VaN – % | zadrzneProc | ano | Zádržné – do odstranění VaN | sedí |
| Zádržné – po dobu záruky | zadrzneZaruka | ano | Zádržné – po dobu záruky | sedí |
| Zádržné po dobu záruky – % | zadrzneZarukaProc | ano | Zádržné – po dobu záruky | sedí |
| Smluvní pokuta – prodlení dodávky | pokutaDodavka | ano | Smluvní pokuta – prodlení dodávky / odevzdání (% / den) | sedí |
| Smluvní pokuta – prodlení splatnosti | pokutaSplatnost | ano | Smluvní pokuta – prodlení splatnosti (% / den) | sedí |
| Limit smluvních pokut | pokutaLimit | ano | Limit smluvních pokut (%) | sedí |
| Jiné | pokutyJine | ano | Platební podmínky – jiné | sedí |
| Plátce DPH | platceDph | ano | — | pole v Pipedrive chybí |
| Sazba DPH | sazbaDph | ano | Sazba DPH | sedí |
| Doba trvání záruky (měsíců) | zarukaMesicu | ano | Doba trvání záruky (počet měsíců) | sedí |
| Termín dodání OCK | terminDodani | ano | Termín dodání OCK (týdny) | sedí |
| Finální podklady od dodavatele výtahu do | terminPodkladyVytah | ano | — | pole v Pipedrive chybí |
| Stavební připravenost zákazníka do | terminPripravenost | ano | — | pole v Pipedrive chybí |
| Převzetí staveniště k montáži šachty | terminPrevzeti | ano | Převzetí staveniště k montáži šachty | sedí |
| Konec montáže ocelové konstrukce | terminMontazDo | ano | — | pole v Pipedrive chybí |
| Opláštění od | terminOplasteniOd | ano | — | pole v Pipedrive chybí |
| Opláštění do | terminOplasteniDo | ano | — | pole v Pipedrive chybí |
| Ukončení montáže šachty a předání montáži výtahu | terminMontaz | ano | Ukončení montáže šachty a předání montáži výtahu | sedí |
| Osazení šachetních dveří zákazníkem do | terminDvere | ano | — | pole v Pipedrive chybí |
| Konečné předání díla | terminPredani | ano | Předpokládané datum ukončení realizace | záměrně se nezapisuje — zdroj je CRM (čte se do kalkulace) |
| Jiné termíny | terminJine | ano | Jiné termíny | sedí |
| Jiné odchylky oproti smluvnímu standardu | odchylky | ano | Odchylky oproti smluvnímu standardu | sedí |
| Zaměření strojovna | zamereniStrojovna | ano | Zaměření strojovny | sedí |
| Situační fotografie | situacniFoto | ano | Situační fotografie | sedí |
| Cena nezahrnuje | cenaNezahrnuje | ano | Cena nezahrnuje | sedí |
| Rozsah | rozsah | ano | — | pole v Pipedrive chybí |
| Typ projektu | typProjektu | ano | Typ projektu | sedí |
| Prováděcí dokumentace | provadeciDok | ano | Dokumentace v rozsahu | sedí |
| DSP | dsp | ano | Dokumentace v rozsahu | sedí |
| Typ šachty | typSachty | ano | — | pole v Pipedrive chybí |
| Stručný popis projektu | popisProjektu | ano | — | pole v Pipedrive chybí |
| Dodavatel stavby (kontakt email / telefon) | dodavatelStavby | ano | — | pole v Pipedrive chybí |
| Dodavatel výtahu (kontakt email / telefon) | dodavatelVytahu | ano | — | pole v Pipedrive chybí |
| Můstky (rozměr, napojení stavba ↔ OCK) | atypMustky | ano | — | pole v Pipedrive chybí |
| Typ a způsob opláštění | atypOplasteni | ano | — | pole v Pipedrive chybí |
| Napojení hlavy OCK | atypHlava | ano | — | pole v Pipedrive chybí |
| Napojení na stavbu po výšce šachty | atypStavbaVyska | ano | — | pole v Pipedrive chybí |
| Podchozí OCK | atypPodchozi | ano | — | pole v Pipedrive chybí |
| Atyp napojení u prohlubně | atypProhluben | ano | — | pole v Pipedrive chybí |
| Netradiční tvar OCK (např. 5 stěn) | atypTvar | ano | — | pole v Pipedrive chybí |
| Jiný atyp (domluva na schůzce na stavbě) | atypJiny | ano | — | pole v Pipedrive chybí |
| Režim DPH ve smlouvě | sodDphRezim | ano | Sazba DPH | sedí |
| Místo plnění — druh stavby | sodMistoPlneni | ano | — | pole v Pipedrive chybí |
| Pokuta za prodlení zákazníka (stavební připravenost, převzetí díla) — za den | sodPokutaDenni | ano | Pokuta za prodlení zákazníka se součinností (Kč / den) | sedí |
| Datum podpisu smlouvy | sodDatumPodpisu | ano | Datum podpisu smlouvy | sedí |
| Zákazník — firma v podpisové doložce | objPodpisFirma | ano | Podepisující firma (pokud jiná) | sedí |
| Druhý podepisující za zákazníka — jméno | objPodpis2Jmeno | ano | Druhý podepisující za zákazníka | sedí |
| — funkce druhého podepisujícího | objPodpis2Funkce | ano | — | pole v Pipedrive chybí |
| Faktury v kopii na (1) | objKopie1 | ano | Faktury v kopii na (1) | sedí |
| Faktury v kopii na (2) | objKopie2 | ano | Faktury v kopii na (2) | sedí |
| Dne | podpisDne | ano | Datum nabídky | sedí (zapisuje jen odeslání) |
| Obchodník | podpisObchodnik | ano | Vlastník dealu | záměrně se nezapisuje — obchodník = vlastník dealu |
| Informováno Backoffice | podpisInformovanBo | ano | Informováno Backoffice | sedí |
| Informováno Technické odd. | podpisInformovanTech | ano | Informováno Technické odd. | sedí |

Souhrn: sedí 47, pole v Pipedrive chybí 30, záměrně se nezapisuje 22, prázdné v KL 1, nelze 1

### KL4 — PROJ

| pole KL | id | vyplněno | pole Pipedrive | výsledek |
|---|---|---|---|---|
| Jméno obchodníka | obchodnik | ano | Vlastník dealu | záměrně se nezapisuje — obchodník = vlastník dealu |
| Název akce | nazevAkce | ano | Název dealu | záměrně se nezapisuje — název dealu vede CRM |
| Číslo nabídky (CN) | cisloCN | ano | Číslo nabídky (CN) | sedí |
| Číslo SoD | cisloSod | ano | — | pole v Pipedrive chybí |
| Adresa stavby | adresaStavby | ano | Adresa realizace | záměrně se nezapisuje — zdroj je CRM (čte se do kalkulace) |
| Hodnota zakázky bez DPH | hodnotaBezDph | ano | Hodnota dealu | sedí |
| Číslo zakázky | cisloZakazky | ano | — | pole v Pipedrive chybí |
| Předmět zakázky | predmet | ano | Typ zakázky | záměrně se nezapisuje — zdroj je CRM |
| Oceněných činností | ocenenoCinnosti | ano | — | pole v Pipedrive chybí |
| Činnosti mimo nabídku | mimoNabidku | ano | — | pole v Pipedrive chybí |
| Zhotovitel | dodNazev | ano | — | záměrně se nezapisuje — údaj naší firmy |
| IČO / DIČ zhotovitele | dodIcoDic | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Sídlo zhotovitele | dodSidlo | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Bankovní spojení zhotovitele | dodBanka | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Kontakt na zhotovitele (telefon, e-mail) | dodKontakt | ano | — | záměrně se nezapisuje — údaj naší firmy |
| Nabídku vypracoval | dodZpracoval | ano | Nabídku vypracoval | nelze — testovací účet mezi uživateli Pipedrive není |
| Hlavní projektant (jméno, autorizace) | hlavniProjektant | ano | Hlavní projektant | sedí |
| Jméno a příjmení kontaktu | jmenoPrijmeni | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Zákazník (smluvní partner) | zakaznik | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Telefon na zákazníka | kontaktZakaznikTel | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| E-mail na zákazníka | kontaktZakaznikEmail | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| IČO | ico | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| DIČ | dic | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Adresa (sídlo) zákazníka | adresaZakaznik | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Bankovní spojení zákazníka | zastBanka | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Číslo účtu / směrový kód | zastUcet | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Zápis v rejstříku (zákazník) | zastZapis | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Scoring Cribis / Pipedrive | scoring | ano | — | záměrně se nezapisuje — zákazník = organizace / osoba dealu (zdroj CRM) |
| Ve věcech smluvních — jméno | zastSmluvniJmeno | ano | Kontakt – ve věcech smluvních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — pozice (podepisuje smlouvu) | zastSmluvniPozice | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — telefon | zastSmluvniTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail | zastSmluvniEmail | ano | Kontakt – ve věcech smluvních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Ve věcech obchodních — jméno | zastObchodniJmeno | ano | Kontakt – ve věcech obchodních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — telefon | zastObchodniTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail | zastObchodniEmail | ano | Kontakt – ve věcech obchodních | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Ve věcech technických — jméno | zastTechnickyJmeno | ano | Kontakt – ve věcech technických | sedí (zapsáno odesláním; prodej jen do prázdného) |
| — telefon (nutný telefon NEBO e-mail) | zastTechnickyTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| — e-mail (nutný telefon NEBO e-mail) | zastTechnickyEmail | ano | Kontakt – ve věcech technických | sedí (zapsáno odesláním; prodej jen do prázdného) |
| Fakturace — e-mail | zastFakturyEmail | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| Fakturace — telefon | zastFakturyTel | ano | — | pole v Pipedrive chybí — kontakty jdou jen jako osoba (jméno + e-mail) |
| Jméno | odpovednyJmeno | ano | — | pole v Pipedrive chybí |
| Telefon | odpovednyTel | ano | — | pole v Pipedrive chybí |
| E-mail | odpovednyEmail | ano | Odpovědná osoba za projekci | nelze — smyšlený e-mail mezi uživateli Pipedrive není |
| Typ smlouvy | typSmlouvy | ano | Typ smlouvy | sedí |
| Typ projektu | typProjektu | ano | Typ projektu | sedí |
| Objekt v památkové ochraně | pamatkovaOchrana | ano | Objekt v památkové ochraně | sedí |
| Licence k projektové dokumentaci | autorskaPrava | ano | Licence k projektové dokumentaci | sedí |
| Zaměření a zpracování výstupů (ZA) | cin_zamereni | ano | — | pole v Pipedrive chybí |
| Studie proveditelnosti (ST) | cin_studie | ano | — | pole v Pipedrive chybí |
| Projednání studie (památkáři, územní rozvoj) | cin_projednani | ano | — | pole v Pipedrive chybí |
| Dokumentace pro povolení záměru (DPZ) | cin_dpz | ano | — | pole v Pipedrive chybí |
| Inženýrská činnost (IČ) | cin_ic | ano | — | pole v Pipedrive chybí |
| Dokumentace pro provedení stavby (DPS) | cin_dps | ano | — | pole v Pipedrive chybí |
| Ekonomická zadávací část (EZC) | cin_ezc | ano | — | pole v Pipedrive chybí |
| Kolaudace | cin_kolaudace | ano | — | pole v Pipedrive chybí |
| Geodetické zaměření | cin_geodet | ano | — | pole v Pipedrive chybí |
| Jiné dohodnuté činnosti | rozsahJine | ano | Jiné dohodnuté činnosti | sedí |
| Cena nezahrnuje | cenaNezahrnuje | ano | Cena nezahrnuje | sedí |
| Jiné odchylky oproti smluvnímu standardu | odchylky | ano | Odchylky oproti smluvnímu standardu | sedí |
| Splatnost faktur (dní) | splatnostDni | ano | Splatnost faktur (dny) | sedí |
| Platnost nabídky | platnostNabidky | ano | Platnost nabídky (měsíce) | sedí |
| Plán plateb | planPredvolba | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — ZA | plan_zamereni | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — SP | plan_studie | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — projednání | plan_projednani | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — DPZ | plan_dpz | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — IČ | plan_ic | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — DPS | plan_dps | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — EZC | plan_ezc | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — kolaudace | plan_kolaudace | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Plán plateb — geodet | plan_geodet | ano | Platební kalendář SoD PROJ | sedí (shrnuto v kalendáři a Platbách 1–8) |
| Smluvní pokuta – prodlení s odevzdáním | pokutaTermin | ano | Smluvní pokuta – prodlení dodávky / odevzdání (% / den) | sedí |
| Smluvní pokuta – prodlení splatnosti | pokutaSplatnost | ano | Smluvní pokuta – prodlení splatnosti (% / den) | sedí |
| Limit smluvních pokut | pokutaLimit | ano | Limit smluvních pokut (%) | sedí |
| Jiné | pokutyJine | ano | Platební podmínky – jiné | sedí |
| Plátce DPH | platceDph | ano | — | pole v Pipedrive chybí |
| Sazba DPH | sazbaDph | ano | Sazba DPH | sedí |
| Pojištění odpovědnosti projektanta | pojisteni | ano | Pojištění odpovědnosti projektanta | sedí |
| Zahájení prací (podpis smlouvy) | terminZahajeni | ano | Datum podpisu smlouvy | sedí |
| Předání výstupů ze zaměření | terminZamereni | ano | Předání výstupů ze zaměření | sedí |
| Odevzdání studie proveditelnosti | terminStudie | ano | Odevzdání studie proveditelnosti | sedí |
| Odevzdání DPZ | terminDpz | ano | Odevzdání DPZ | sedí |
| Předpoklad povolení záměru | terminPovoleni | ano | Předpoklad povolení záměru | sedí |
| Odevzdání DPS | terminDps | ano | Odevzdání DPS | sedí |
| Jiné termíny | terminJine | ano | Jiné termíny | sedí |
| Zaměření a zpracování výstupů (ZA) | st_zamereni | ano | — | pole v Pipedrive chybí |
| Studie proveditelnosti (ST) | st_studie | ano | — | pole v Pipedrive chybí |
| Projednání studie (památkáři, územní rozvoj) | st_projednani | ano | — | pole v Pipedrive chybí |
| Dokumentace pro povolení záměru (DPZ) | st_dpz | ano | — | pole v Pipedrive chybí |
| Inženýrská činnost (IČ) | st_ic | ano | — | pole v Pipedrive chybí |
| Dokumentace pro provedení stavby (DPS) | st_dps | ano | — | pole v Pipedrive chybí |
| Ekonomická zadávací část (EZC) | st_ezc | ano | — | pole v Pipedrive chybí |
| Kolaudace | st_kolaudace | ano | — | pole v Pipedrive chybí |
| Geodetické zaměření | st_geodet | ano | — | pole v Pipedrive chybí |
| Počet výtahů / šachet | pocetVytahu | ano | — | pole v Pipedrive chybí |
| Každá další varianta pro památkáře | variantaPamatkari | ano | — | pole v Pipedrive chybí |
| Podklady od investora (původní PD, revize) | podkladyInvestor | ano | — | pole v Pipedrive chybí |
| Dotčené orgány státní správy (DOSS) | dossSeznam | ano | — | pole v Pipedrive chybí |
| Dodavatel stavby (kontakt email / telefon) | dodavatelStavby | ano | — | pole v Pipedrive chybí |
| Dodavatel výtahu (kontakt email / telefon) | dodavatelVytahu | ano | — | pole v Pipedrive chybí |
| Návaznost na kalkulaci OCK | navaznostOck | ano | — | pole v Pipedrive chybí |
| Požadavky památkové péče | atypPamatky | ano | — | pole v Pipedrive chybí |
| Statická rizika (zásah do nosných konstrukcí) | atypStatika | ano | — | pole v Pipedrive chybí |
| Chybějící nebo nespolehlivá původní dokumentace | atypDokumentace | ano | — | pole v Pipedrive chybí |
| Kolize s technickými instalacemi | atypInstalace | ano | — | pole v Pipedrive chybí |
| Studie osvitu / denní osvětlení | atypOsvit | ano | — | pole v Pipedrive chybí |
| Jiný atyp nebo riziko | atypJiny | ano | — | pole v Pipedrive chybí |
| Platby smlouvy (z plánu plateb) | sodpPlatby | ano | Platba 1–8 + Platební kalendář SoD PROJ | sedí |
| Správní poplatky stavebnímu úřadu (nad rámec ceny) | sodpSpravniPoplatky | ano | Správní poplatky stavebnímu úřadu (nad rámec ceny) | sedí |
| Pokuta za prodlení zákazníka se součinností (za den) | sodpPokutaDenni | ano | Pokuta za prodlení zákazníka se součinností (Kč / den) | sedí |
| Zákazník — firma v podpisové doložce | objPodpisFirma | ano | Podepisující firma (pokud jiná) | sedí |
| Druhý podepisující za zákazníka — jméno | objPodpis2Jmeno | ano | Druhý podepisující za zákazníka | sedí |
| — funkce druhého podepisujícího | objPodpis2Funkce | ano | — | pole v Pipedrive chybí |
| Faktury v kopii na (1) | objKopie1 | ano | Faktury v kopii na (1) | sedí |
| Faktury v kopii na (2) | objKopie2 | ano | Faktury v kopii na (2) | sedí |
| Zmocnitel — jméno a příjmení | pmZmocnitel | ano | Zmocnitel (plná moc) | sedí |
| — datum narození | pmZmocnitelNarozen | ano | — | pole v Pipedrive chybí |
| — trvale bytem | pmZmocnitelBytem | ano | — | pole v Pipedrive chybí |
| Za zhotovitele jedná (zmocněnec) | pmJednajici | ano | — | pole v Pipedrive chybí |
| Dne | podpisDne | ano | Datum nabídky | sedí (zapisuje jen odeslání) |
| Obchodník | podpisObchodnik | ano | Vlastník dealu | záměrně se nezapisuje — obchodník = vlastník dealu |
| Informováno Backoffice | podpisInformovanBo | ano | Informováno Backoffice | sedí |
| Informováno Technické odd. | podpisInformovanTech | ano | Informováno Technické odd. | sedí |

Souhrn: sedí 52, pole v Pipedrive chybí 48, záměrně se nezapisuje 21, nelze 2

## Nálezy

### KL-N1 — Víc zákazníků: Prodáno na zakázce otevřené jen ke čtení nabídne klon varianty (střední, cena ne)

- Kroky: TEST 9993 (2 zákazníci, varianta odeslaná oběma) → otevřít z přehledu (jen ke čtení) → karta Zákazníci →
  Prodáno zákazníkovi B.
- Stalo se: dialog „Varianta … je uzamčená … Chcete pokračovat v klonu varianty (…9993.2)?“; prodej se neprovede
  (`vzProdejOtevri` → `vzStop` → `zamekCteniStop`). Kdo dá „Ano“, dostane klon místo prodeje.
- Mělo být: jako u zakázky s jedním zákazníkem (KL1, KL2) — Prodáno je povolená akce nad odeslanou variantou
  i v režimu jen ke čtení (`onlineJenProdej`). Po ručním „Odemknout“ prodej zákazníkovi B proběhl správně.
- Návrh (dávka): `vzStop('zápis prodeje')` nemá volat `zamekCteniStop`, stejně jako `prodejUiProdej`.

### KL-N2 — Víc zákazníků: údaje podpisu ze SoD části KL se vítězi nepřenesou a po prodeji nejdou doplnit (střední, cena ne)

- Kroky: KL zakázky 9993 vyplněn u řídícího A (Podepisující firma, Druhý podepisující, funkce, Faktury v kopii 1–2)
  → zákazník B → Prodáno B.
- Stalo se: ruční hodnoty KL se vedou po zákaznících (VZ-E3), takže u vítěze B: Podepisující firma = název B
  (předvyplnění), Druhý podepisující a Faktury v kopii prázdné → náhled zápisu prodeje je nepíše. U prodané
  varianty jsou pole zamčená (`zamekProdanoSodVolne` = false), úprava nabízí jen klon. Oprava šla jen přes
  „Odemknout prodej“ (administrátor, důvod v historii) → doplnit → Prodáno znovu; pak vše sedí (deal 446).
- Mělo být (otázka pro J. V.): buď upozornit před Prodáno jinému zákazníkovi, že jeho KL (část SoD) je neúplný,
  nebo povolit doplnění SoD polí vítěze i po prodeji (jako u čísla SoD / data podpisu).

## Informace

- **KL-I1 — Automatizace Pipedrive při založení dealu** sama vyplní „Číslo nabídky (CN)“ = `CN-<id>`, Splatnost 14,
  První / Druhá splátka 50 / 40 a přejmenuje deal. Kalkulátor pak odeslání zastaví („Deal patří nabídce CN-444 …
  převzít jde až zápisem prodeje“). Podle K60-I1 var. A přepsáno CN v dealu ručně, pak vše prošlo. U PROJ (deal 447)
  zůstávají splátky 50 / 40 od automatizace — kalkulátor je u PROJ záměrně nepíše (#512), deal tak ukazuje splátky,
  které s plánem plateb nesouvisí. Rozhodne J. V.: návod (smazat), nebo automatizace splátky jen u Realizace.
- **KL-I2 — Víc zákazníků, kontakty po výměně organizace:** po prodeji vítězi je organizace dealu 446 = vítěz (1878),
  ale kontaktní osoba dealu a pole Kontakt smluvní / obchodní / technický zůstávají osobám zákazníka A (zápis jen do
  prázdných, B226). Druhý podepisující dohledán správně u organizace vítěze (2944). Návrh: v náhledu prodeje upozornit,
  že kontakty patří jiné organizaci.
- **KL-I3 — Prodáno bez karty zápisu (jednou):** u KL2 se po prvním Prodáno prodej uložil, ale náhled zápisu do
  Pipedrive se neukázal (bez chyby); po znovuotevření zakázky náhled i zápis v pořádku. Neopakovalo se (KL1, KL3,
  KL4 v pořádku) — sledovat.
- **KL-I4 — CN s příponou:** KL4 (řídící varianta 2) zapsala CN `…9994.2`, KL3 po prodeji vítězi `…9993-B`.
  Zápis prodeje je uznal; pro webhook platí K70-B3 (CN varianty `.2` neuzná).
- Pole KL bez protějšku v Pipedrive (OCK 30, PROJ 48) — přehled v tabulkách výše; hlavně termíny mimo převzetí
  a montáž, atypy, technická specifikace, rozsah a stupně činností PROJ, telefony a pozice zástupců, fakturační
  kontakt, funkce druhého podepisujícího, údaje plné moci kromě zmocnitele, číslo SoD a plátce DPH.

## Úklid a co zůstalo

- Test: zakázky 9991, 9992, 9993, OVP 9994 (TEST, prodané); u 9993 v historii odemčení prodeje „TEST KL – doplnění
  krycího listu vítěze …“. Smazat na pokyn J. V.
- Pipedrive: dealy 444–447 (fáze 26, open), organizace 1877–1879, osoby 2939–2945. Smazat na pokyn J. V.
- PIPEDRIVE_ZAPIS na testu beze změny. Kód beze změny.

## Dodatek 1. 12. 2026 — rozhodnutí J. V. a úprava TEST dealů

- Rozhodnutí J. V.: KL-N1 opravit; KL-N2 povolit doplnění SoD polí i po prodeji; KL-I1 údaje dealu se řídí
  kalkulací a kalkulátor je přepisuje (OCK i PROJ, i výchozí `CN-<id>` automatizace); KL-I2 kontakty dealu po
  prodeji jinému zákazníkovi změnit na vítěze; KL-I3 a K70-B3 rozepsat do dávky. Prompt dávky:
  `podklady/kola/PROMPT_DAVKA_KL_PIPEDRIVE_2026-12-01.md`.
- Na pokyn J. V. v dealech 444–447 hodnota = 1 Kč, v dealu 447 Platby 1, 2, 4, 5 = 1 Kč a Platební kalendář
  s částkami 1 Kč, v poznámkách 1132, 1134–1137 částky nahrazeny 1 Kč (s poznámkou „TEST — částka nahrazena“).
  Pozor: další zápis z kalkulátoru (odeslání / prodej) vrátí hodnotu a Platby podle kalkulace.
- Kalkulace 9991–9994 na testu: cena odeslaných a prodaných variant je zamčená (zámek odeslané nabídky, otisk
  ověřuje server) — na 1 Kč ji změnit nejde bez porušení zámku; nechány beze změny.
