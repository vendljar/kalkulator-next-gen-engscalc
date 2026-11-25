# STAV kola 59 — test × main, zaměřené na varianty víc šachet a víc zákazníků (25. 11. 2026)

- **Sezení:** testovací (`kalkulator-testovani`), prohlížeč J. V. jen pro čtení (export dat a šablon); na weby se nic nezapsalo
- **Větev:** `claude/testovani-kolo59` nad `origin/test` 5c42ca16
- **Číslo kola:** 58 použilo paralelní testovací sezení (nálezy K58-N1, K58-N2, K58-I1, K58-I2) → toto kolo je 59
- **Bez cen a nákladů** v tomto textu. Protokol `VYHODNOCENI_TESTU_KOLO59_TEST_MAIN_2026-11-25.xlsx` nese jen prodejní ceny TEST zakázek.

## Výsledek v kostce

**Žádná nová chyba (žádný K59-N).** Víc šachet i víc zákazníků počítají test a main shodně, bez úniku údajů mezi
zákazníky a bez vad v dokumentech (CN CZ/DE/EN, SoD CZ/DE/EN, krycí list, plná moc, náhled podkladů). Rozdíly
test × main jen podle CHANGELOG: ER (nová kalkulace), RP (ruční položky v textu), DT (datum = den tisku), MD (#767).

**Doporučení do main: ANO** (ceny ověřuje J. V.). Pozor: main má od dneška **zapnuté** víc šachet i víc zákazníků,
ale ještě bez #767 a K58-I2 (K59-I1).

## Verze, data a šablony

| | test | main |
|---|---|---|
| verze | **v25.11.3** (`5c42ca16`), web = sestavení z `origin/test` | v24.11.7 (`4e69c276`), web = sestavení z `origin/main` |
| vypínače | víc šachet ZAP, víc zákazníků ZAP | **nově obojí ZAP** (v kole 57 VYP) |
| ceník | **z main v38 + sazby můstků testu** (K57-I2 vyřešeno) | v38 |
| šablony | CN v18 CZ/DE/EN, PROJ v9, SoD v6 CZ/DE/EN, SoD projekce v4, plná moc — stejné otisky jako main | totéž |
| data | 216 TEST zakázek, beze změny od kola 57 | jen ceník, nastavení, šablony |

Od kola 57 přibylo v testu: K56-D (porovnání sestavení — sloučeno rozšíření z kola 56) a MD (#766 ruční značky ATYP
po šachtách, #767 příplatky víc šachet = sjednocení, #768, „Dne“ podle Prahy, K58-N1, K58-N2, K58-I2).

## Výsledky — pevná část (jako kola 55 a 57)

| dvojice / oblast | výsledek | poznámka |
|---|---|---|
| T × Mt, 608 kalkulací | **608/608 čísel** | dokumenty jen RP 307, DT 50, verze v názvu krycího listu; 0 nevysvětlených |
| Mt × M | 608/608 | jen FIRMA_NAB_TERMINY* (K49-I5) |
| Tp × T (v25.11.1 → v25.11.3) | 608/608, symboly shodné | jen verze v názvu krycího listu |
| K29/K36, fuzz 600 | 78/78, 600/600 | |
| tok Word/zámek 174 | T 169 + 5 zábran = M | stejné správné zábrany |
| porovnání sestavení (sada K56-D, 390) | **223 rozdílných, 223 očekávaných, 0 neočekávaných** | `podklady/porovnani/ocekavane_main_test_kolo59_2026-11-25.txt` + `ocekavane_md_2026-11-25.txt`; vz:* ověřeny na surových výstupech (jen ER) |
| jednotkové sady | **455 / 0 / 1** | |
| harnessy | **102/107 OK**, 4217 kontrol, 0 FAIL | 5 bez podkladů v cloudu |

## Výsledky — varianty víc zákazníků (nová sonda `nastroje/kolo/hvz2.mjs`, test i main)

216 TEST zakázek (OCK i PROJ), každá v 9 scénářích, jen v paměti:

| scénář | test | main |
|---|---|---|
| T3: 3 zákazníci — B sdílená, C vlastní varianta: dokumenty z1 = bez dalších zákazníků, údaje každého jen v jeho dokumentech, písmena v čísle, cena, Pipedrive za řídícího (#673), kulatá cesta, tvar | 216/216 bez úniku a vad; cena C (klon) 213/216 | totéž |
| VY: výměna řídícího na B (dokumenty B i z1, Pipedrive za B, bez úniku) | 213/213; 3× správně odmítnuto (zakázka bez názvu řídícího) | totéž |
| OD: odstranění C (se smazáním vlastní varianty) a B → zakázka jako původní | 216/216 (liší se jen čítač přípon variant) | totéž |
| ZT: zábrany tisku — název varianty s cizím jménem, PROJ pro dalšího, SoD před odesláním, cizí varianta | 216/216 | totéž |
| IC: IČO s úvodní nulou i s mezerou = duplicita (#674) | 216/216 odmítnuto | totéž |
| MX: strop 9 dalších zákazníků | 216/216 | totéž |
| VC: vlastní varianta s jinou marží mění jen cenu C | 181/181 (OCK) | totéž |
| VS: víc šachet + víc zákazníků (cena B = z1, počet šachet, bez úniku) | 181/181 | totéž |
| W: Word CN CZ/DE/EN a plná moc z pohledu B a C (20 zakázek) | 160/160 bez vad a úniku | totéž |

Výjimky: cena vlastní varianty u K29-N19/N24/N49 = známý K49-N2; výměna řídícího u K36-D18/D30/D39 odmítnuta, protože
řídící nemá název — správná pojistka.

## Výsledky — varianty víc šachet (`nastroje/kolo/hvs2.mjs`, 70 úloh, test i main)

Původních 40 úloh + nové: nová kalkulace (ER) 10, šachta bez opláštění 8, smíšené staré a nové šachty 4,
9 šachet po 1–20 ks 3, zahraniční řada 3, Model 1 s novou kalkulací, kopie šachet nové kalkulace.

| kontrola | test | main |
|---|---|---|
| cena = Σ šachet × ks, náklad = Σ, rozpis = celkem | 70/70 | 70/70 |
| Word CN CZ/DE/EN a SoD CZ/DE/EN bez vad, SoD EN/DE bez „Šachta N“ | 66/66 (+4 správné zábrany: Model 1 VF39, nesmyslný zdvih) | totéž |
| krycí list BO + techdata, Kompletní náhled podkladů bez vad | 70/70 | 70/70 |
| klon varianty, zámek a ověření, kulatá cesta | 70/70 | 70/70 |
| cena test = main | 47/47 starých kalkulací; 23 nových se liší (ER) | |

**Jádro nová kalkulace × víc šachet** (`nastroje/kolo/er_vs.js`, 40 kalkulací nad ceníkem testu):
engineering jednou za variantu 20/20; výstup ze zaměření = Σ ks šachet 18/18 (+2 s ručně vyřazeným řádkem —
správně); šachta bez opláštění bez kotev, cestovného a čištění 4/4 (šachta s opláštěním je má); #767 příplatek
zaškrtnutý jen v šachtě 2 je v nabídce s částkou šachta 2 × ks 40/40. Main podle očekávání postaru.

## Nálezy

| ID | vážnost | co | stav |
|---|---|---|---|
| K59-I1 | info | Main má od 25. 11. zapnuté víc šachet a víc zákazníků, ale nemá #767 (příplatek zaškrtnutý jen v další šachtě se v nabídce netiskne) ani K58-I2. Nabídky víc šachet s rozdílnými příplatky tiskne main podle šachty 1. | do nasazení testu |
| K59-I2 | info | Zrušená volba světlíků „zajistí stavba“ se klonem varianty převede na „bez“ a cena klonu se liší (#560) — totéž jako K49-N2. | trvá s K49-N2 |
| K57-I2 | info | Ceník testu starší než main | ✅ vyřešeno |
| K57-I3 | info | Nová kalkulace mimo prohlížečovou sadu | částečně — pokrývají ji nové sondy víc šachet a jádro ER × VS |
| K49-N2 | nízká | Klon varianty a světlík „zajistí stavba“ | trvá |
| K49-I5 | info | Termíny firmy test × main | trvá |
| K38-I2 | info | Popis „Test uložení“ v ceníku testu | trvá (je i v novém ceníku testu) |

Neprovedeno: živá zkouška uložení zakázky s víc šachtami a víc zákazníky na testovacím webu — propojení prohlížeče
se během kola odpojilo. Server (strop, tvar, IČO) hlídají serverové sady VZ v jednotkovém kole (455/0).

## Úkoly

| úkol | stav |
|---|---|
| sestavení, shoda s weby, export dat a šablon (jen čtení) | ✅ |
| 608 kalkulací, tok Word/zámek, K29/K36, fuzz | ✅ |
| varianty víc zákazníků 216 × 9 scénářů, test i main | ✅ |
| varianty víc šachet 70 úloh, test i main; jádro ER × víc šachet | ✅ |
| porovnání sestavení K56-D + seznam očekávaných | ✅ |
| jednotkové sady, harnessy | ✅ |
| protokol, STAV | ✅ |
| živá zkouška VZ + VS na testu | ⬜ prohlížeč odpojen |
| push větve | ⬜ 403 (repozitář není ve zdrojích sezení) |
