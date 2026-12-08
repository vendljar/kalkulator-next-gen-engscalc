# 01 – HNED: založení a nastavení projektu (ručně, ~10 min)

## Projects → New project
- Název: `Kalkulator Next Gen`
- Goal: Vývoj, testování a nasazování kalkulátoru OCK/PROJ (engscalc) přes dávky v paralelních větvích, testovací kola, revize poradce a sloučení test → main na pokyn J. V.

## Project settings → Context / Environment
- Repository: `vendljar/kalkulator-next-gen-engscalc` (pracovní větev `claude/integrace-16-10`).
- Environment projektu: **Default** (env_015c3dgzFSqR8GWFhZk2ZsjU) — v něm běží koordinace i všechny dávky.
- Testovací vlákna (zápis na testengscalc, čtení ostrého webu): prostředí **kalkulator-testovani** (env_01VN2sPkRXp1thjFRM3zTGie).
- Connectors: Google Drive (zálohy, šablony, manuály), Pipedrive (jen čtení / deal TEST), Microsoft 365 (pošta od obchodu).
- Context → soubory: 11_PODKLAD_inventar.md a 12_PODKLAD_kokpit_data.json.

Pak vložit 02 a 03. Projektu zatím nic nepsat.
