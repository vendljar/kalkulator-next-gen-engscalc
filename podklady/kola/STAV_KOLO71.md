# STAV kola 71 — cenové nabídky test × main, víc šachet a víc zákazníků (30. 11. 2026)

- **Sezení:** testovací (`kalkulator-testovani`); prohlížeč J. V. jen pro čtení (export dat a šablon), na weby se nic nezapsalo
- **Větev:** `claude/testovani-kolo71` nad `origin/test` 9d39cd4b (+ commit kola 59 se sondami `nastroje/kolo/`)
- **Číslo kola:** poslední kolo v evidenci je 70 (paralelní testovací sezení) → toto je 71
- **Bez cen a nákladů** v textu. Protokol `VYHODNOCENI_TESTU_KOLO71_TEST_MAIN_2026-11-30.xlsx` nese jen prodejní ceny TEST zakázek.

## Výsledek v kostce

**Žádná nová chyba (žádný K71-N).** Ceny test × main 608/608 shodné; víc šachet i víc zákazníků bez úniku a vad
v testu i main; dokumenty se liší jen podle CHANGELOG. **Doporučení do main: ANO** (ceny ověřuje J. V.) —
s jednou podmínkou: **šablonu CN v19 zveřejnit na main až s kódem testu** (K71-I1).

## Verze, data a šablony

| | test | main |
|---|---|---|
| verze | **v27.11.3** (`9d39cd4b`); web = sestavení z `origin/test` (liší se jen den sestavení 27. 11.) | v24.11.7 (`4e69c276`), web bajt po bajtu |
| regrese | Tp = v25.11.3 (kolo 59) | — |
| vypínače | víc šachet ZAP, víc zákazníků ZAP | ZAP, ZAP |
| ceník | main v38 + sazby můstků testu (beze změny od kola 59) | v38 |
| šablony | **CN v19 CZ/DE/EN/FR (27. 11.)**, PROJ v9 znovu zveřejněná (26. 11.), SoD v6, SoD projekce v4, plná moc | CN v18, PROJ v9, SoD v6 … |
| data | 216 TEST zakázek, beze změny od kola 59 | jen ceník, nastavení, šablony |

Od kola 59 přibylo v testu: G1, PP, PD2 (pole KL do Pipedrive, fakturace PROJ, KL PROJ odchylky), #813, TX (texty
a vady tisku: #771 V4/V5, #804, #815, #814, #811, #816), UK, K70-N1, K70-I3, MT3.

## Výsledky

| oblast | výsledek | poznámka |
|---|---|---|
| T × Mt, 608 kalkulací | **608/608 čísel** | dokumenty: #771 V4/V5 (věta konečné faktury, NAB_ZARUKA) 550, RP 310, #804 datum v krycím listu, fakturace PROJ (PD2), KL PROJ „Jiné odchylky“ 58, DT 50; 0 nevysvětlených |
| Mt × M | 608/608 | jen FIRMA_NAB_TERMINY* (K49-I5) |
| Tp × T (v25.11.3 → v27.11.3) | 608/608 čísel | dokumenty #771, #804, PD2 |
| K29/K36, fuzz 600 | 78/78, 600/600 | |
| tok Word/zámek 174 | T 170 + 4 zábrany = M | test nad CN v19, main nad CN v18; SoD 0 nevyplněných symbolů |
| víc zákazníků 216 × 9 scénářů | test = main, bez úniku a vad | výjimky jako v kole 59: 3× K49-N2, 3× správně odmítnutá výměna řídícího; Word CN v19 CZ/DE/EN a plná moc z pohledu dalších zákazníků bez vad |
| víc šachet 70 úloh | 70/70 cena = Σ, klon, zámek, kulatá cesta; Word a SoD CZ/DE/EN bez vad (+4 správné zábrany) | cena T = M u 47 starých, 23 nových (ER) se liší |
| jádro nová kalkulace × víc šachet | test OK (engineering 1×, výstup ze zaměření = Σ ks, bez opláštění, #767) | main postaru |
| **kompatibilita: kód main × CN v19** | **main nechá v nabídce `{{NAB_ZARUKA}}`** (CZ/DE/EN, 66/66) | K71-I1 |
| porovnání sestavení (sada K56-D, 395) | **395/395 očekávaných, 0 neočekávaných** | seznam koordinace `ocekavane_main_test_2026-11-27.txt`; surové výstupy prošly ručně |
| jednotkové sady | **469 / 0 / 1** | |
| harnessy | **103/108 OK**, 4274 kontrol, 0 FAIL | 5 bez podkladů v cloudu |

## Nálezy

| ID | vážnost | co | stav |
|---|---|---|---|
| K71-I1 | info | CN v19 (test od 27. 11.) nese `{{NAB_ZARUKA}}`; kód main v24.11.7 ho nezná a nechá ho v nabídce nevyplněný. | CN v19 na main zveřejnit až s nasazením testu |
| K59-I1 | info | Main má zapnuté víc šachet a víc zákazníků bez #767 a K58-I2 | trvá do nasazení |
| K49-N2 / K59-I2 | nízká | Klon varianty a zrušená volba světlíků „zajistí stavba“ | trvá |
| K49-I5 | info | Termíny firmy test × main | trvá |
| K38-I2 | info | „Test uložení“ v ceníku testu | trvá |

## Úkoly

| úkol | stav |
|---|---|
| sestavení, shoda s weby, export dat a šablon (jen čtení) | ✅ |
| 608 kalkulací, tok Word/zámek, K29/K36, fuzz | ✅ |
| víc zákazníků 216 × 9, víc šachet 70, jádro ER × VS, test i main | ✅ |
| kompatibilita main × CN v19 | ✅ (K71-I1) |
| porovnání sestavení, jednotkové sady, harnessy | ✅ |
| protokol, STAV | ✅ |
| push větve | ⬜ 403 (repozitář není ve zdrojích sezení) |
