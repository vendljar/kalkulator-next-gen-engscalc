# STAV kola 83 — plné kolo cenových nabídek před sloučením v17.12.2 do main (17. 12. 2026)

- **Stupeň 3** (CLAUDE.md, Testy): kolo před main. Pokyn J. V. 17. 12. (karta koordinace „Ano, s #916 a #923“).
- **Main před:** v16.12.2 (`e6ac10c`). **Kandidát (test):** v17.12.2 (`5e150d6`) = v16.12.3 #902 PZ1, v16.12.4 #883 + #884,
  v16.12.5 #172, v16.12.6 #907 SA4 + #908, v16.12.7 #913 PRIH1, v16.12.8 #914 SCHV1, v16.12.9 #915 ZL3,
  v16.12.10 #922 AN1, v16.12.11 #921 SOD6, v17.12.1 #916 SOD1 (+ #919, #920), v17.12.2 #923 UIX4 kroky 1–2.
- **Ostrý web engscalc jen ČTENÍM** (přihlášení obchodníka + GET). Nic se nezapsalo; žádný zápis na test.
- Bezpečnostní audit a funkční zkoušky na testengscalc: vlákno #924 SA5, `podklady/kola/STAV_TEST_SA5_2026-12-17.md`
  (0 kritických, 0 vysokých; #907 a #908 opravené, #909–#911 trvají; funkční cesta na testu 6/6, po sobě smazáno).
- Bez cen a osobních údajů. Ostrá data jen v dočasném adresáři kontejneru, po běhu smazána.

## Výsledek v kostce

**Žádná cena se mezi main a testem neliší.** Text dokumentu se liší jen tam, kde to dávky v testu záměrně mění
(#921 popis upraveného plánu plateb PROJ; #902 online náhled bez mezer na konci řádků). Audit SA5: 0 kritických,
0 vysokých; jediný nový nález **K83-N1 (#925, nízký)**: hromadný export Controllingu nefiltruje kalkulace TEST — po #923
je vedoucí na ostrém webu uvidí. Bez dopadu na cenu, main neblokuje.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| Actions „Testy“ #248 nad test `5e150d6` (běh 50013504036, s hodinami) | **OK** | testy (sady 657/0, prohlížeč 116/0, 6 přeskočeno — firemní podklady), statické, **hodiny +400 dní** (538/0), mutace jádra 1833/1833 (2/2), mutace serveru 2547/2547 (8/8) |
| porovnání sestavení, pevná sada 1103 kalkulací (fuzz 1000) | **OK** | SHODA 1103/1103 bez seznamu očekávaných rozdílů |
| kalkulace z webhooku Pipedrive (A × B) | **OK** | stav, marže, záběry, hodiny, cena, symboly, zadání, PROJ, kontakt: shoda |
| **uložené zakázky ostrého webu** (83 zakázek, 118 variant) | **OK** | přepočet s uloženým ceníkem varianty: cena, řádky, výsledek shodné ve všech 118; 113 variant shodných ve všech polích, 5 s očekávaným rozdílem textu (níže) |

### Rozdíly textu u ostrých zakázek (přiřazené porovnáním po verzích)

| varianty | pole | dávka | posouzení |
|---|---|---|---|
| 3 (OCK, ručně psaný Popis záměru) | online náhled podkladů, blok popis | #902 PZ1 (v16.12.3) | jen odstraněné mezery na konci řádků před zalomením; v prohlížeči neviditelné, Word beze změny — **K83-I2 (#927) INFO** |
| 2 (PROJ s upraveným plánem plateb) | krycí list PROJ, SoD PROJ (symbol PODM_PLAN_PREDVOLBA), Pipedrive | #921 SOD6 (v16.12.11) | záměr dávky: „(upraveno)“ → „(upraveno: po podpisu 50 % ceny)“ |

Mezikroky: main → v16.12.3 (3 rozdíly #902), v16.12.3 → v16.12.10 SHODA, v16.12.10 → v16.12.11 (2 rozdíly #921),
v16.12.11 → v17.12.1 SHODA (SoD PROJ v6 se projeví až po nahrání šablony v6 na main).

## Nálezy

- K83-N1 (#925, nízký, audit SA5): export Controllingu nefiltruje TEST kalkulace pro vedoucího (od #923). Oprava kódem v dávce drobností.
- K83-I1 (#926, INFO, audit SA5): zastaralá hlavička controlling_export, retence časů analytiky po účtech (J. V.), COOP/CORP.
- K83-I2 (#927, INFO): #902 online náhled ořízne mezery na konci řádků ručně psaného Popisu záměru. Bez dopadu na tisk.
- K80-I2 (pevná sada nevidí popisky plánu PROJ #893) trvá, mimo toto kolo.

## Postup (pro zopakování)

Jako kolo 81: `porovnej_sestaveni.sh origin/main origin/test --fuzz 1000 --pd-webhook`; ostrá data GET `/api/zakazky`
+ `?soubor=` → obsah `zakazka` jako `.json` do `src/fixtury` dočasného worktree nástroje → jeho
`porovnej_sestaveni.sh origin/main origin/test --repo <repo> --fuzz 0` (bez `--cenik`). Přiřazení rozdílů: totéž
po dvojicích verzí; surové texty přes `otisk = JSON.stringify` v kopii `zlata_vs.js`. Worktree odstraněn, data smazána.

## Sloučení a kolo po main (17. 12. 2026)

- J. V. kartou 9:22 „Ano, sloučit teď“ → main fast-forward `e6ac10c..5e150d6`, engscalc `/api/zdravi` = 17.12.2 (prostředí ostré).
- Release v17.12.2 zveřejnil J. V. (tag na `5e150d6`); NOVINKY.md 16.12.2 → 17.12.2.
- Kolo po main (stupeň 3): sestavení `5e150d6` (`KNG_NEZVYSOVAT_VERZI=1 python3 build.py`) — sha256 `dist/index.html` = engscalc.
  Actions „Testy“ #249 na main (push, běh 50019902592): **OK** — sady 657/0, prohlížeč 116/0, hodiny 538/0, mutace jádra
  1833/1833, serveru 2547/2547. Porovnání main před × po = výsledky výše (main po = kandidát kola, týž SHA).
- Zbývá (J. V.): nahrát šablony SoD PROJ v6 CZ + EN/DE/FR a SoD realizace v7 EN/DE/FR na main.
