# STAV kola 71 — zkouška novinek Pipedrive na testu (PD3, NAV-A, PDE), 1. 12. 2026

Stav: **ROZPRACOVÁNO (WIP)**. Test v30.11.8 (`b00e0b6`). TESTOVÁNÍ 5, větev `claude/testovani-5`.
Souhlas J. V. v sezení 1. 12.: „souhlasím“ (zápisy na testengscalc a do dealů TEST pro tuto zkoušku).

## Data
- Nové TEST zakázky: 9982 (OCK 2 šachty, nabídka DE → zámek de/EUR), 9983 (PROJ, EN → en/EUR), 9984 (OCK, CZ).
- Nové dealy TEST: 448 (pro 9982, hodnota 1000 Kč kvůli změně měny), 449 (pro 9983, hodnota 0), 450 (pro 9984, vyhraný).

## NAV-A (správce; vedoucí obchodu na testu nemá účet — otázka u koordinace)
- Obchodník náhled navázání → 403 „ručně navazuje jen administrátor nebo vedoucí obchodu“. OK
- Správce: náhled (CN dnes/nově, odkaz) → navázání 448 (přepis CN zaškrtnut → CN = číslo zakázky), 449 totéž,
  450 vyhraný deal (varování „Deal je v Pipedrive vyhraný“, bez přepisu CN → CN-450 zůstalo); vazba „potvrzeno“,
  zdroj „rucne“, protokol „Zakázku ručně navázal na deal …“. OK
- Obsazený deal (9877 → 448) 409 „obsazeno“; zakázka s jiným dealem 409 „jinyDeal“. OK
