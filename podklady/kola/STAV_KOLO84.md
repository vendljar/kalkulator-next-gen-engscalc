# STAV kola 84 — plné kolo cenových nabídek před sloučením v21.12.4 do main (21. 12. 2026)

- **Stupeň 3** (CLAUDE.md, Testy): kolo před main. Pokyn J. V. 21. 12. (zrychlit; souběžná příprava, karta koordinace).
- **Main před:** v17.12.2 (`5e150d6`). **Kandidát (test):** v21.12.4 (`610562d4`) = v17.12.3 #932 SOD7, v17.12.4 #929 UIX5,
  v17.12.5 #933, v17.12.7 #931 SCHV2, v17.12.8 #928 SA6, v21.12.1 SA7, v21.12.2 #923 UIX4 krok 3, v21.12.3 #935 HPR1,
  v21.12.4 #915 ZL3 doplněk.
- **Ostrý web engscalc jen ČTENÍM** (přihlášení obchodníka + GET). Nic se nezapsalo; žádný zápis na test.
- Zrychlení: ostrá data a porovnání připravené a předběžně puštěné nad v17.12.8 a v21.12.1 (obě SHODA), předběžné Actions
  na v17.12.8 našly selhání kroku hodiny (test #922 závislý na datu po retenci #928) → opraveno v SA7 dřív, než se sloučil zbytek.
- Bez cen a osobních údajů. Ostrá data jen v dočasném adresáři kontejneru, po běhu smazána.

## Výsledek v kostce

**Žádná cena se mezi main a testem neliší.** Text dokumentu se liší jen záměrem #935 HPR1 (zkratka studie ST → SP
v krycím listu PROJ a v tisku objednávky PROJ). Jeden nový drobný nález **#939 K84-N1 (nízký)**, main neblokuje.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| Actions „Testy“ #252 nad test `610562d4` (běh 50774850270, s hodinami) | **OK** | testy (sady 659/0, prohlížeč 117/0, 6 přeskočeno — firemní podklady), statické, **hodiny +400 dní** (539/0), mutace jádra 1835/1835 (2/2), mutace serveru 2567/2567 (8/8) |
| porovnání sestavení, pevná sada 1103 kalkulací (fuzz 1000) | **OK** | JEN OČEKÁVANÉ ROZDÍLY 1103/1103 (`kryci-proj-bo`, `kryci-proj-tech`, u studie `obj-proj`), seznam `podklady/porovnani/ocekavane_kolo84_main_test_2026-12-21.txt` (= seznam #935 + fuzz 300–999 týmž vzorem) |
| kalkulace z webhooku Pipedrive (A × B) | **OK** | stav, marže, záběry, hodiny, cena, symboly, zadání, PROJ, kontakt: shoda |
| **uložené zakázky ostrého webu** (84 zakázek, 120 variant) | **OK** | přepočet s uloženým ceníkem varianty: cena, řádky, výsledek shodné ve všech 120; rozdíly jen v textech krycího listu PROJ, objednávky PROJ a popiscích pole Pipedrive — po záměně ST → SP zbývá jen #939 |

## Nálezy

- **#939 K84-N1 (nízký):** v témže krycím listu PROJ řádek činnosti tiskne „Studie proveditelnosti (SP)“, ale „Činnosti mimo
  nabídku“ (i pole Pipedrive `mimoNabidku`) dál „ST – STUDIE“; objednávka PROJ má `nazevTisk` SP, ale název sekce „ST – STUDIE“.
  Oprava ve vlákně #935.
- K80-I2 (pevná sada nevidí popisky plánu PROJ #893) trvá.

## Sloučení a kolo po main (22. 12. 2026)

- J. V. kartou 22. 12. 14:48 „Ano, sloučit teď“ → main fast-forward `5e150d6..610562d4`, engscalc `/api/zdravi` = 21.12.4.
- Release v21.12.4 zveřejnil J. V. (tag na `610562d4`); NOVINKY.md 17.12.2 → 21.12.4.
- Kolo po main: sestavení `610562d4` — sha256 `dist/index.html` = engscalc. Actions „Testy“ #253 na main (push, běh 51073813897): **OK**
  (sady, prohlížeč, hodiny, mutace jádra 2/2 a serveru 8/8 zelené). Porovnání main před × po = výsledky výše (týž SHA).
- Šablony Nabídka PROJ v11 CZ/EN/DE/FR nahrál J. V. 22. 12. ~15:00; ověřeno jen čtením: všechny 4 platné (verze 10 v aplikaci) a
  bajtově shodné se soubory k935/; zkušební vyplnění 6 ostrých zakázek OVP × 4 jazyky = 24 nabídek bez chyby a bez zbylých {{…}},
  zkratka „(SP)“ v nabídkách se studií. Data smazána.
- Ceník test v13 (#625) se na main nepřenesl (datový zápis pro J. V.).
