# STAV kola 80 — plné kolo cenových nabídek po nasazení v9.12.12 do main (16. 12. 2026)

- **Stupeň 3** (CLAUDE.md, Testy): kolo main-před × main-po po nasazení. Pokyn J. V. 16. 12. (karta „Všech 10 bez kolizí hned“, bod 1 kokpitu).
- **Main před:** v7.12.2 (`002c515`). **Main po:** v9.12.12 (`029d7df4`).
- **Ostrý web engscalc jen ČTENÍM** (přihlášení obchodníka + GET). Nic se nezapsalo; žádný zápis na test.
- **Bez cen a osobních údajů** v tomto textu. Ostrá data ležela jen v dočasném adresáři kontejneru, do repa ani do výstupu nešla — jen počty a názvy polí.

## Výsledek v kostce

**Žádná cena se nasazením nezměnila — ani u pevné sady, ani u uložených zakázek ostrého webu. Žádný nález K80-N.**
Liší se jen texty dokumentů PROJ, a to přesně podle dávek #897 OBJP a #893 OBJ, které J. V. pustil do main.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| ostrý web = sestavení | **OK** | `/api/zdravi` = 9.12.12, prostředí ostré; `index.html` bajt po bajtu = `build.py` z `029d7df` |
| Actions „Testy“ na main `029d7df` (16. 12., běh 49755368808) | **OK** | testy, statické, **hodiny +400 dní**, mutace jádra 2/2, mutace serveru 8/8 — vše zelené |
| porovnání sestavení, pevná sada 703 kalkulací (fuzz 600) | **OK** | 3 shodné, 700 rozdílných = 700 očekávaných, 0 neočekávaných (seznam `podklady/porovnani/ocekavane_kolo80_main_po_2026-12-16.txt`). Cena, řádky, výsledek jádra, symboly CN OCK, Word, náhledy, krycí listy OCK, specifikace, zámek, controlling, Pipedrive: **shoda ve všech 703** |
| kalkulace z webhooku Pipedrive (A × B) | **OK** | stav, marže, záběry, hodiny, cena, symboly, zadání, PROJ: shoda |
| **uložené zakázky ostrého webu** (84 zakázek, 112 variant, z toho 75 zamčených) | **OK** | přepočet starým i novým sestavením s vlastním uloženým ceníkem: cena, řádky, výsledek, PROJ cena, snímek a výsledek zámku **shodné u všech 112** |
| texty dokumentů u uložených zakázek | **OK (očekávané)** | viz níže; jen #897 a #893 |

### Rozdíly textů u uložených zakázek ostrého webu (jen pole, bez obsahu zakázek)

| pole | variant | příčina |
|---|---|---|
| SoD CZ/EN/DE (snímek podmínek PROJ), symboly `PROJ_TERMINY`, `PROJ_TERMINY_TERMIN`, SoD projekce, objednávka PROJ | 112 / 98 / 98 / 75 | **#897 OBJP**: věta termínu zaměření „ZAMĚŘENÍ … VÝSTUPŮ“ → „zaměření … výstupů“; objednávka PROJ nového rozvržení (nadpis se zkratkou, bez sloupce Označení) |
| krycí list PROJ (BO), popisky zdrojů v podkladu Pipedrive, Označení v objednávce | 29 / 47 | **#893 OBJ** (commit `2336d46`): projednání → Projednání, kolaudace → Kolaudace, geodet → Geodet. Mění se jen popisek, ne hodnota |

## Nálezy

| ID | vážnost | co | stav |
|---|---|---|---|
| K80-I1 | info | Dotisk **už odeslané** nabídky PROJ (68 zamčených variant na ostrém webu) teď ukáže větu termínu zaměření malými písmeny (#897) a Projednání/Kolaudace/Geodet s velkým písmenem (#893). Cena ani zámek se nemění; jde jen o vzhled jedné věty a tří popisků při opakovaném tisku. | pro informaci J. V., nic se nemění |
| K80-I2 | info | Pevná sada porovnání nevidí rozdíl #893 (její scénáře PROJ nemají v plánu plateb projednání/kolaudaci/geodet); ukázaly ho až uložené zakázky. | návrh: doplnit scénář PROJ s těmito činnostmi do `porovnani_sada.js` (technická varianta nástroje) |

## Postup (pro zopakování)

1. `curl /api/zdravi`, `build.py` (`KNG_NEZVYSOVAT_VERZI=1`) ve worktree `029d7df`, porovnat `dist/index.html` s webem.
2. `bash nastroje/porovnej_sestaveni.sh 002c515 029d7df --fuzz 600 --pd-webhook --ocekavane podklady/porovnani/ocekavane_kolo80_main_po_2026-12-16.txt` → kód 0.
3. Ostrá data jen GET (`/api/zakazky`, `/api/zakazky?soubor=…`) do dočasného adresáře; v dočasné kopii nástroje je vložit do `src/fixtury` a pustit tentýž nástroj (bez `--cenik`, takže každá varianta počítá se svým uloženým ceníkem). Rozdíly textů rozebrány na surových výstupech obou stran. Dočasné soubory se do repa nedostaly.

## Úkoly a úklid

- Na ostrém ani testovacím webu nic nezůstalo (jen čtení).
- K80-I2 rozhodne koordinace (svěřená technická varianta nástroje).
