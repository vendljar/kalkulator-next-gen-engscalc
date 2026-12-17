# STAV kola 84 — kolo dávky #928 SA6 (opravy nálezů bezpečnostních auditů, 17. 12. 2026)

- **Stupeň 1 + 2** (CLAUDE.md, Testy): kolo dávky nad větví `claude/project-thread-y06lou` proti `origin/test`
  (= main = v17.12.2, `5e150d6`). Bezpečnostní meze → kolo s mutacemi změněných souborů (ne zkrácené).
- Příkaz: `bash nastroje/testovaci_kolo.sh --bez-mutaci --zmenene origin/test --proti origin/test` (52 min 7 s),
  start 10:05 SEČ nad commitem `1eb97e8` (před přečíslováním #927 → #928, které mění jen komentáře a podklady).
- Žádný zápis na testovací ani ostrý web; Pipedrive jen simulátor.

## Výsledek

| krok | výsledek |
|---|---|
| statické kontroly | **16 z 16** |
| sady Node + server | **657 prošlo, 0 selhalo**, 6 přeskočeno (firemní podklady, shoda s Excelem) |
| prohlížeč | **116 prošlo, 0 selhalo**, 5 přeskočeno |
| mutace jádra (změněné soubory) | **120 z 120 chycených** (včetně nové B273) |
| mutace serveru (změněné soubory) | **155 z 155 chycených** (včetně 11 nových SA6) |
| porovnání sestavení proti `origin/test` | **SHODA 403 / 403** (pevná sada + fuzz, 0 rozdílů) — cena ani dokument se nemění |
| hodiny +400 dní | vynecháno (kolo dávky; před main) |

Výsledek: **ZELENÁ ČÁST** (mutace jen změněných souborů). Celé mutace a hodiny poběží v Actions před test → main.

## Pojistky nových testů (před opravou FAIL, po ní OK)

#925 `test_controlling` (vedoucí × TEST na ostrém webu, nečitelná TEST); #926 `test_analytika` O–T a `test_funkce`
(retence, den); #926/#910 `test_funkce` (COOP/CORP, Node × Actions); #911 `test_bz_pipedrive`, `test_pn_neprenes`
(413); B259, B260 `test_funkce`; B267 `test_pipedrive`; B273 `test_docx_obrazek`. PoC: `poc_B1_export_test_vedouci`
ZRANITELNÉ → ODOLNÉ, `poc_IN_pipedrive_klient` 5/7 → 7/7, `poc_DO_obrazek_regex` ZRANITELNÉ → ODOLNÉ.
