# REVIZE KLP3 — poradce Fable 3 (3. 12. 2026 noc)

Rozsah: `f30f3e13..be209de687d9a06dd83e207430275e4459e682f8` na `claude/klp3-test-pravidlo` (kód a33df63):
opravy D1–D5 z dorevize KLP2 (`podklady/revize/REVIZE_KLP2.md` na větvi `claude/revize-klp2`).

## Verdikt: SLOUČIT

D1–D5 jsou opravené, obejití jsem nenašel. Dvě poznámky nízké závažnosti neblokují.

## Co jsem ověřil

Sady: `test_klp_pd_prodej` 23/0, `test_vz_organizace` 50/0, `test_vsd_pd_poznamka` 57/0, `test_klp3_vypis_krizeni` 8/0,
`test_850_cislo_deal` 41/0 a 84/0, `test_nav_bc` 140/0, `test_klp_n1_prodej_cteni` 42/0.
Vlastní sondy přes skutečné funkce nad simulátorem (ostrý web). Celé kolo, mutace a porovnání jsem nepouštěl.

| bod | stav | jak ověřeno |
|---|---|---|
| D2 vzor názvu | opraveno | 21 názvů přímo nad `cdDealTest`: „CN-458 TEST K70 s.r.o. -“, „TEST výtah“, „CN-458-TEST x“, „TEST-1“ → TEST; „Testcom s.r.o.“, „CN-458 Testcom“, „TESTování“, „TEST1“, „TEST_1“, „CN-458TEST“, „CN 458 TEST“, „Poptávka TEST“, název v cyrilici → ne. Přes API: deal „CN-<id> TEST K70…“ + číslo TEST- → 200; deal „CN-<id> Testcom“ + ostré číslo → 200. |
| D1 zápisy do dealu | opraveno | Kontrola `pdParTestZapis` stojí před prvním zápisem v odeslání (PATCH i soubor), prodeji (PATCH i poznámka), organizaci dealu a organizaci vítěze — čtením všech 13 míst s PATCH / POST / PUT a testy dávky. Zrušení vazby a smazání odkazu ve starém dealu kontrolu nemají — správně, kříženou dvojici musí jít rozpojit. |
| D1 `pdDealNazev` jen ze serveru | opraveno | Sonda: podvržený název u nové zakázky i u běžného uložení server zahodí a uloží název přečtený z Pipedrive; když ho prohlížeč vynechá, drží se z uložené verze. |
| D3 výpadek | opraveno | Výpadek (500): ostrá kalkulace s dealem se na ostrém webu uloží (200) a server zapíše stopu do logu (číslo dealu a kalkulace, bez osobních údajů); číslo TEST- → 502; přidání čísla TEST- k už uložené ostré → 502. |
| D5 úklid | opraveno čtením | Výjimka `vzKlSdileneBezZnacky` ve `vzKlUklid`. |
| D4 postup zkoušek | doplněno | Skill a osnova STAV — nekontroloval jsem obsahově. |
| Výpis křížení | v pořádku | `nastroje/vypis_krizeni_test.mjs` dělá jen GET, výstup je bez názvů dealů, firem a cen. |

## Poctivost D3 (cesta přes výpadek)

Uložení při výpadku pustí jen ostrou kalkulaci na ostrém webu. Vzniknout tak může jen dvojice ostrá kalkulace
↔ deal TEST (sonda: 200). Do dealu se z ní nic nedostane cestami, které deal čtou (odeslání, prodej, organizace —
D1). Opačný směr (kalkulace TEST ↔ ostrý deal) při výpadku nevznikne: nové číslo TEST- i změna na TEST- končí 502.
Chybu čtení uživatel sám nevyvolá; neexistující deal je 404 a bere se jako ostrý.

## Poznámky (nízké, neblokují)

- P1: dvojice ostrá kalkulace ↔ deal TEST vzniklá při výpadku se už sama neověří (běžné uložení deal nečte, název
  dealu u ní server nezná). Poznámky při uložení se u ní na ostrém webu zapisují „jako dřív“, tedy i do dealu
  TEST. Směr je neškodný a stopa je v logu; kdo chce pořádek, pustí výpis křížení.
- P2: odeslání a prodej deal čtou, ale `pdDealNazev` neobnoví. Po přejmenování dealu v Pipedrive tak poznámky při
  uložení dál jedou podle starého názvu, dokud deal nepřečte webhook, navázání nebo změna dealu (je v „co nehlídá“).
  Stálo by za to název obnovit i tam, kde se zakázka po zápisu stejně ukládá.
- P3: název s měkkým spojovníkem uvnitř slova („TEST­com“ se znakem U+00AD) se bere jako TEST. Kuriozita, v názvech
  dealů ho nečekám.
