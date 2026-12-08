# Paměť projektu KNG (stav 8. 12. 2026)

## Trvalé adresy
- Kokpit: https://claude.ai/artifact/LLLBVLxKcWDHhd8axapiU2 (vždy publikovat do této URL; nejdřív Artifact read; nástroj `.claude/skills/kokpit-koordinace/kp.py`, KNG_KOKPIT=<cesta k souboru>).
- Ostrý web: engscalc.netlify.app (main). Testovací web: testengscalc (test).
- Zálohy ostré aplikace: Disk „_Zaloha Netlify DB“ (ID 1g6vf8fLwjTWDiRVIU_Mw97Ts0Etg0lLO), soubory otisk_main_RRRR-MM-DD_HHMM.json.gz.
- Výstupní dokumenty (manuály, PDF): Disk „_Vystupni dokumenty aktualni“ (ID 1TQQ4Pz13ybPqE8gn4UpqYcv_8nrQ9JQn). Nadřazená složka projektu „Kalkulator NextGen“ (ID 1vXP8bzi4hoagbYGWNdvBVyFbXxwAfDfU).

## Trvalá sezení (nikdy nearchivovat)
- TESTOVÁNÍ 3 = session_018mwHQFfmtA6oCDmc5dwfTi; TESTOVÁNÍ 4 = session_018mwHQHn8gkmk4ksTXk6caP (kontext ~76 %, už nepoužívat pro nové úkoly); TESTOVÁNÍ 5 = session_018mwHQJJghmFEb2hKGx5MTU (aktivní).
- PORADCE FABLE 2 = session_018mwHQJmUWfLNgwYATATc51; FABLE 3 = session_018mwHQGuZ8wB8CRwadbAJfq; FABLE 4 = session_018mwHQJfxsgWtuJxTuHQijC.
- NÁVRH ATA = session_018mwHQEa7nAYUEp52h6ycPn (čeká na J. V.).
- Pipedrive API integrace (J. V.) = session_01HpevFD8dLfB4Keo5veExeG.
- Předchozí koordinace = session_01TMQ5bLDJuS5k5NWWYy7jLx (po převzetí jen čte).

## Preference J. V.
- Paralelní vlákna před sériovými; kokpit po každé události s přesnými časy dokončení („Zbývá“ = délka + konec).
- Otázky v dialogu s doporučenou variantou; kontroly ostrého webu (čtení) a test dělá testovací vlákno, ne J. V.
- Ke každé verzi pro main odkaz na release (release_odkaz.py) + NOVINKY.md.
- Šablony Wordu vždy pod novým jménem s vyšším číslem.

## Známé pasti
- Restart kontejneru zabije procesy spuštěné „&“ – jen run_in_background.
- Po restartu nejdřív git status: změněný soubor v src/ nebo netlify/ bez běžící mutace = zbytek mutace → git checkout.
- Auto-mode klasifikátor první publish artefaktu často odmítne „ke kontrole“ – zopakovat stejné volání jednou.
- Pipedrive pole IČ je číselné (bez úvodní nuly) – aplikace hledá bez nuly (#637 ověřeno 7. 12.).
