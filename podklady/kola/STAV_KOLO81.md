# STAV kola 81 — plné kolo cenových nabídek před sloučením v16.12.2 do main (16. 12. 2026)

- **Stupeň 3** (CLAUDE.md, Testy): kolo před main. Pokyn J. V. 16. 12. (karta v kokpitu, bod 2; upřesnění „testy cenových nabídek“).
- **Main před:** v9.12.12 (`029d7df`). **Kandidát (test):** v16.12.2 (`e6ac10c`) = #885 KO885, #899 UIX1, #901 UIX3.
- **Ostrý web engscalc jen ČTENÍM** (přihlášení obchodníka + GET). Nic se nezapsalo; žádný zápis na test.
- Bez cen a osobních údajů. Ostrá data jen v dočasném adresáři kontejneru, po běhu smazána.

## Výsledek v kostce

**Žádná cena ani text dokumentu se mezi main a testem neliší. Žádný nález K81-N.** J. V. kartou schválil sloučení; main = v16.12.2 (`e6ac10c`, fast-forward), engscalc `/api/zdravi` hlásí 16.12.2.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| Actions „Testy“ #246 nad test `e6ac10c` (běh 49769953761) | **OK** | testy (sady 645/0, prohlížeč 112/0, 5 přeskočeno — firemní podklady), statické, **hodiny +400 dní** (530/0), mutace jádra 2/2, mutace serveru 8/8 |
| porovnání sestavení, pevná sada 1103 kalkulací (fuzz 1000) | **OK** | SHODA 1103/1103 bez seznamu očekávaných rozdílů |
| kalkulace z webhooku Pipedrive (A × B) | **OK** | stav, marže, záběry, hodiny, cena, symboly, zadání, PROJ, kontakt: shoda |
| **uložené zakázky ostrého webu** (85 zakázek, 113 variant) | **OK** | přepočet oběma sestaveními s uloženým ceníkem varianty: SHODA ve všech polích (cena, řádky, výsledek, symboly, dokumenty, PROJ, zámek) |
| nasazení | **OK** | engscalc `/api/zdravi` = 16.12.2, prostředí ostré |

## Nálezy

Žádné. (K80-I2 — pevná sada nevidí popisky plánu PROJ #893 — trvá, mimo toto kolo.)

## Postup (pro zopakování)

Jako kolo 80 (`STAV_KOLO80.md`, krok 2–3): `porovnej_sestaveni.sh origin/main origin/test --fuzz 1000 --pd-webhook`;
ostrá data GET `/api/zakazky` + `?soubor=` → `.zakazka` do `src/fixtury` dočasného worktree nástroje →
jeho `porovnej_sestaveni.sh origin/main origin/test --repo <repo> --fuzz 0` (bez `--cenik`). Worktree odstraněn, data smazána.

## Úkoly a úklid

- Na ostrém ani testovacím webu nic nezůstalo.
- Release v16.12.2: vytvoření z vlákna zastavil automatický režim, čeká na potvrzení J. V. ve vlákně.
