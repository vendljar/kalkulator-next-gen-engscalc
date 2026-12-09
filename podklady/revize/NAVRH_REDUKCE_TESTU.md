# Návrh redukce testů — rozbor pro J. V. (poradce Fable 3, 7. 12. 2026)

Otázka J. V.: „Musíme opravdu mít takové množství testů? Které testy můžeme odstranit, protože vzhledem k vývoji
aplikace už nejsou potřeba?“

Základ: `claude/integrace-16-10` (99930d4, v4.12.5). Jen rozbor a návrh — nic jsem nemazal ani neměnil.
Měření: `podklady/revize/redukce_testu_mereni.tsv` (620 řádků: soubor, skupina, sekundy, kód, počet mutací v mapě).

## Odpověď jednou větou

Mazáním testů se čas kola prakticky nezkrátí: 448 z 506 sad běží pod sekundu a dohromady trvají 85 s. Testy
odstraněných funkcí jsem nenašel. Čas dělá pár pomalých souborů, druhý průchod „hodiny“ a mutace nad jednou velkou
sadou — tam je úspora 15–20 minut na kolo bez ztráty pokrytí.

## 1. Inventář

| skupina | souborů | řádků | běh za sebou (tento kontejner) | poznámka |
|---|---|---|---|---|
| `src/test_*.js` (jádro, Node) | 388 | 76 933 | 173 s | 244 z nich je v mapě jako chytač mutace |
| `netlify/test_*.mjs` (server) | 118 | 37 928 | 329 s | 104 v mapě jako chytač |
| `overit_*.mjs` (prohlížeč) | 114 | 33 315 | 1 591 s (26,5 min) | mutací se neúčastní |
| `nastroje/test_*` (nástroje kola) | 9 | 1 388 | neměřeno (krok `staticke`) | |
| **celkem** | **629** | **149 564** | **sady 8,4 min + prohlížeč 26,5 min** | |

- Ověření (řádky „N OK“) v sadách Node: nejméně 22 093 (48 sad počet nevypisuje čitelně).
- Mutace v mapě: jádro 1 663, server 2 250.
- Actions podle posledního zápisu v CHANGELOG (Testy #229, 1. 12.): sady s prohlížečem ~26 min, hodiny 7,0 min,
  statické 4,2 min, mutace serveru 8 částí po 14,7–20,9 min, jádra 2 části po 4,7 a 6,2 min. Nástěnný čas tedy
  určuje job se sadami (~26 min), ne mutace; součet strojového času je zhruba 3 hodiny. Údaj „~2 h“ ze zadání jsem
  v repu nenašel — novější běh jsem neviděl.

Výhrady k měření: běželo za sebou v jednom kontejneru, Actions jsou rychlejší. Dvě sady (`test_autorstvi.js`,
`test_zamek_historie.js`) při hromadném měření jednou spadly a samostatně prošly. Šest harnessů mi lokálně spadlo
(`overit_online`, `overit_sablony_online`, `overit_role_nahled`, `overit_obnova_zakazky`, `overit_p12_naklady`,
`overit_prirazka_cenik`) — příčinu jsem nezkoumal, v kolech dávek jsou zelené; jejich časy jsou proto jen orientační.

## 2. Kde čas opravdu je

| co | čas | podíl |
|---|---|---|
| 448 sad Node pod 1 s | 85 s dohromady | 17 % času sad |
| 30 nejpomalejších sad Node | 362 s | 72 % času sad |
| 25 nejpomalejších harnessů | 1 141 s | 72 % času prohlížeče |
| `overit_xss.mjs` sám | 341 s | 21 % času prohlížeče |
| krok „hodiny +400 dní“ | celá sada Node podruhé, ~8,4 min tady / 7 min Actions | |
| mutace serveru nad `test_prava.mjs` | 211 mutací × 14 s ≈ 49 min strojového času | ~40 % odhadu času chytačů serveru |

Nejpomalejší sady Node: `test_vz_zlata.js` 65 s, `netlify/test_zalohy_objem.mjs` 49 s,
`netlify/test_controlling_objem.mjs` 26 s, `test_577_kopie_skript.mjs` 16 s, `test_mt2_pulnoc.mjs` 16 s,
`test_mutace.mjs` 16 s, `test_prihlaseni.mjs` 16 s, `test_prava.mjs` 14 s, `test_mutace_zamek.mjs` 13 s,
`test_vs_zlata.js` 12 s, `test_vz_unik.js` 10 s.
Nejpomalejší harnessy: `overit_xss` 341 s, `overit_kryci_po_tisku` 163 s, `overit_klon_tisk` 83 s,
`overit_dz_kopie_disk` 69 s, `overit_vz_tisk` 55 s, `overit_lista` 44 s, `overit_lista_cekani` 41 s.

## 3. Hledání testů, které už nejsou potřeba

- **Testy odstraněného kódu: žádné.** Prošel jsem všechny moduly `src/` a `src/ui/`: jediný soubor mimo sestavení
  i server bez odkazů je `src/zkusebni_data.js` (73 řádků) a ten žádný test nemá. Tlačítko „Historická kalkulace“
  bylo odstraněno, ale `archiv.js` (původ varianty) aplikace dál používá, takže `test_archiv.js` platí.
- **`test-draft`:** zmínka je jen v `test_prirucka_admin.js` a `nastroje/test_sloucene_vetve.sh` (hlídají, že se
  větev nemaže / nezmiňuje) — není to test zrušené funkce.
- **#806 (zrušené návody):** v roadmapě je #806 automatizace pojmenování dealu, nahrazená #850; testy, které číslo
  zmiňují (`test_577_jmeno_kopie.js`, `test_np_nahled_word.js`), zkoušejí živé funkce.
- **Jednorázové migrace:** `test_migrace_striska.js`, `test_stary_tvar.mjs`, `test_k40_dph_proj.js`,
  `test_hlavicka.js` hlídají čtení starých zakázek, které v databázi pořád jsou. Běží desetiny sekundy. Ponechat.
- **Mapa mutací jako vodítko k mazání nestačí.** Zapisuje jen PRVNÍ sadu, která mutaci chytila. 145 sad bez
  záznamu zahrnuje i `test_zakazka.js`, `test_zamek.js`, `test_nabidka.js`, `test_kryci.js` — základ cen
  a dokumentů. Mapa tedy říká, co určitě nemazat (348 sad), ne co je zbytečné.
- **Duplicity:** dvojice sada + harness téhož tématu (např. `test_dialogy.js` × `overit_dialogy.mjs`) jsou záměr
  (logika × obrazovka). Soubor po souboru jsem překryvy nečetl; 50 harnessů pod 5 s trvá dohromady 148 s, takže
  slučování malých harnessů čas nepřinese.

## 4. Návrh

### Smazat

| soubor | důvod | riziko | úspora |
|---|---|---|---|
| `src/zkusebni_data.js` | mrtvý soubor (není test), nikde se nenačítá | žádné | 0 s, jen pořádek |
| `netlify/test_571_kopie_disk.mjs` + `overit_dz_kopie_disk.mjs` | JEN pokud J. V. zruší denní kopii z prohlížeče (#571) a nechá jen noční kopii skriptem (#577). Funkce dnes v aplikaci je. | bez rozhodnutí nemazat | 70 s |

Nic dalšího ke smazání nenavrhuji.

### Sloučit, přesunout nebo zrychlit (pokrytí zůstane)

| soubor / krok | návrh | riziko | úspora |
|---|---|---|---|
| krok „hodiny +400 dní“ | Nepouštět v kole dávky; nechat v Actions před main a jednou týdně. Druhý průchod celé sady hlídá jen závislost na datu. | chyba závislá na datu se najde až před main, ne po dávce | ~8 min na kolo dávky, 7 min stroje v Actions |
| `overit_xss.mjs` (341 s) | Zrychlit: jedna stránka pro víc polí, méně přepínání záložek. Obsah kontrol beze změny (bezpečnost). | nízké, ověřit stejný počet kontrol (402) | ~4 min |
| `overit_kryci_po_tisku.mjs` (163 s) | Prověřit pevná čekání, nahradit čekáním na stav. | nízké | ~1–2 min |
| `netlify/test_prava.mjs` (1 091 ověření, 211 mutací) | Rozdělit na ~6 souborů podle oblasti. Mutace pak pustí jen malý soubor místo 14 s. | střední — zadání mutací a mapa se musí srovnat; počet ověření musí sedět | ~40 min strojového času mutací serveru (asi 5 min na část) |
| objemové sady `test_zalohy_objem.mjs`, `test_controlling_objem.mjs`, `test_vz_zlata.js` (140 s) | V kroku „hodiny“ vynechat (objem na datu nezávisí). Pro 13 mutací, které chytá `test_zalohy_objem` (49 s), doplnit rychlou sadu. | nízké | 2,3 min v hodinách + ~10 min stroje v mutacích |
| sady nástrojů a dokumentů (20 souborů: `test_mutace*.mjs`, `test_harness_*.js`, `test_evidence.js`, `test_roadmapa.js`, `test_kokpit_kontrola.js`, `test_release_odkaz.js`, `test_manual_*.js`, `test_prirucka_*.js`, `test_meze_cisla.js`, `test_nn_poc.mjs` …) | Přesunout z kroku `sady` do `staticke` — běží jednou, ne v hodinách. Je to svěřené rozhodnutí (nástroje kola). | nízké | ~1 min na průchod |
| `test_mt2_pulnoc.mjs` (16 s) | Pouští znovu tři jiné sady kolem půlnoci; přesunout ke kroku „hodiny“. | nízké | 16 s |
| `src/test_k70n1_rozdil_main.js` | V mělkém klonu se přeskakuje (kód 3), protože čte starý commit z gitu. Nahradit uloženou kopií slovníku, ať běží všude. | nízké | 0 s, ale test začne platit |
| běh sad Node souběžně (4 procesy) | Sady jsou samostatné procesy; souběh by 8,4 min zkrátil asi na 3 min. | střední — nejdřív zkusit, dvě sady mi při měření jednou spadly | ~5 min |

### Ponechat

| skupina | důvod |
|---|---|
| 348 sad zapsaných v `nastroje/mutace_mapa.json` jako chytač (244 `src`, 104 `netlify`) | každá chytá aspoň jednu mutaci; seznam = sloupec „mutací_v_mapě“ > 0 v měření |
| ceny a výpočet: `test.js`, `test_vs_zlata.js`, `test_vz_zlata.js`, `test_fuzz_invarianty.js`, `test_cenik_*`, `test_sleva*.js`, `test_schvalovani*.js`, `test_oplasteni*`, `test_560_*`, `test_354_*` … | cena nabídky |
| dokumenty: `test_nabidka*.js`, `test_sod*.js`, `test_kryci*.js`, `test_sablon*.js`, `test_docx_*`, `test_np_nahled_word.js`, `test_nz_nabidka.js`, harnessy tisku | text vytištěného dokumentu |
| bezpečnost a práva: `test_prava.mjs`, `test_prihlaseni.mjs`, `test_sec_*`, `test_bz_*`, `overit_xss.mjs`, `test_kontrola_udaju.js`, `nastroje/test_pre_push.sh` | meze |
| pravidlo TEST a Pipedrive: `test_850_cislo_deal.*`, `test_nav_bc.mjs`, `test_klp*`, `test_pn_*`, `test_868_*`, `test_pd_*`, `test_klp3_vypis_krizeni.mjs` | meze KLP2/KLP3/PN |
| zálohy a obnova: `test_zalohy*.mjs`, `test_obnova*.mjs`, `test_577_*` | data |
| čtyři harnessy, které se bez firemních podkladů přeskakují (`overit_manual`, `overit_prirucka_admin`, `overit_sablona`, `overit_nabidka_proj_word`) | v Actions neběží a nic nestojí; s podklady hlídají skutečné šablony |
| malé sady nálezů z kol (K13, K16, K40, V23 …) | běží desetiny sekundy a hlídají konkrétní vadu, která už jednou nastala |

## 5. Odhad úspory

| kde | dnes | po návrhu (bez souběhu) | se souběhem sad |
|---|---|---|---|
| kolo dávky v cloudovém sezení (sady + prohlížeč + hodiny; bez mutací a statických) | ~43 min | ~29 min | ~24 min |
| Actions — job se sadami | ~26 min | ~21 min | ~18 min |
| Actions — strojový čas mutací serveru | 8 částí po 15–21 min | 8 částí po ~10–16 min | stejné |
| mazání testů | — | do 70 s, a jen s rozhodnutím o #571 | — |

Čísla „po návrhu“ jsou odhad z měření tady, ne změřený výsledek.

## 6. Doporučení

1. Testy nemazat. Počet souborů není to, co kolo zdržuje.
2. Rozhodnout o kroku „hodiny“ (jen před main a týdně) — největší úspora za nejmenší práci.
3. Zadat malou dávku nástrojů kola: zrychlit `overit_xss.mjs`, přesunout sady nástrojů do `staticke`, vynechat
   objemové sady z hodin, opravit přeskakovaný `test_k70n1_rozdil_main.js`.
4. Rozdělení `test_prava.mjs` a souběh sad udělat zvlášť a ověřit celými mutacemi.
5. Otázka pro J. V.: má zůstat denní kopie zálohy z prohlížeče (#571), když běží noční kopie skriptem (#577)?
   Doporučuji ponechat, dokud noční kopie neběží aspoň měsíc bez výpadku.
