# Přenos koordinace KNG do Claude Code Projects — postup (verze 8. 12. 2026)

Zdroj pravdy těchto podkladů: repozitář, `podklady/prenos_projects/` na `claude/integrace-16-10`.
Kopie: Disk → Kalkulator NextGen → `_Prenos do Claude Code Projects` → podsložka `2026-12-08`.
Starší soubory v kořeni té složky (7. 12.) jsou nahrazené touto verzí.

| Soubor | Kdy | Kam / jak |
|---|---|---|
| 01_HNED_nastaveni_projektu.md | kdykoli | ručně: Projects → New project + Project settings (repo, prostředí, konektory) |
| 02_HNED_project_instructions.txt | po 01 | celé do Project settings → Memory → Project instructions (~5,6 tis. znaků, limit 16 000) |
| 03_HNED_MEMORY.md | po 02 | celé do Project settings → Memory → MEMORY.md |
| 11_PODKLAD_inventar.md | po 03 | nahrát jako soubor do Context projektu (sezení, prostředí, artefakty, úlohy, složky Disku) |
| 12_PODKLAD_kokpit_data.json | po 03 | nahrát do Context (záloha dat kokpitu; zdroj je artefakt) |
| 04_PREVZETI_zprava1_prevzeti.txt | v den převzetí, když staré sezení nic neslučuje | 1. zpráva do projektové konverzace; počkat na shrnutí |
| 05_PREVZETI_zprava2_kokpit.txt | po odpovědi | 2. zpráva |
| 06_PREVZETI_zprava3_zivy_stav.txt | po 05 | 3. zpráva — před odesláním si u starého sezení vyžádejte aktuální stav, pokud uběhl víc než den |
| 07_PREVZETI_zprava4_sezeni.txt | po 06 | 4. zpráva — převzetí běžících a trvalých sezení |
| 08_PREVZETI_zprava5_zalohy.txt | po 07 | 5. zpráva — naplánované úlohy |
| 09_PREVZETI_zprava6_cekajici_body.txt | po 08 | 6. zpráva — co čeká na J. V. + souhrn |
| 10_NAKONEC_stare_sezeni.txt | až projekt potvrdí převzetí | do STARÉHO koordinačního sezení; archivovat až po prvním úspěšném sloučení v projektu |

Mezi zprávami vždy počkat na odpověď. Dialog s otázkou zodpovědět před další zprávou.
