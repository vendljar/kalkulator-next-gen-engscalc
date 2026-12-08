# Inventář koordinace KNG k přenosu do Claude Code Projects (8. 12. 2026)

## Repozitář a větve
- `vendljar/kalkulator-next-gen-engscalc`; main = test = `claude/integrace-16-10` = v7.12.2 (6dd182f5).
- Živý stav: `PREDAVKA.md`; pravidla: `CLAUDE.md`; rozhodnutí: `podklady/ROZHODNUTI_LOG.md`; evidence: `roadmapa/roadmap.json`;
  kola: `podklady/kola/STAV_KOLOnn.md` (STAV_KOLO75/76 na `claude/testovani-4`, STAV_KOLO77 na větvi TESTOVÁNÍ 5);
  archiv předávek: `podklady/predavky/2026-12.md`; tyto podklady: `podklady/prenos_projects/`.
- Skilly v repu: `.claude/skills/kokpit-koordinace` (SKILL.md, kokpit_sablona.html, kontrola.py, kp.py), `.claude/skills/testovaci-procedura-kng`.
  Skilly z účtu: `kalkulator-next-gen`, `roadmapa-kng` (anthropic-skills), načítají se z účtu claude.ai.

## Prostředí (cloud)
| jméno | id | použití |
|---|---|---|
| Default | env_015c3dgzFSqR8GWFhZk2ZsjU | koordinace, dávky, poradci |
| kalkulator-testovani | env_01VN2sPkRXp1thjFRM3zTGie | testovací sezení (zápis na testengscalc, čtení ostrého webu) |

## Sezení
| název | id | stav / použití |
|---|---|---|
| Koordinace (staré) | session_01TMQ5bLDJuS5k5NWWYy7jLx | po převzetí jen čte; archivovat po 1. sloučení v projektu |
| TESTOVÁNÍ 5 | session_018mwHQJJghmFEb2hKGx5MTU | aktivní: kolo 77 po main + výroba šablony CN v20 na test |
| TESTOVÁNÍ 4 | session_018mwHQHn8gkmk4ksTXk6caP | kontext ~76 % — nové úkoly ne; nearchivovat |
| TESTOVÁNÍ 3 | session_018mwHQFfmtA6oCDmc5dwfTi | nečinné; nearchivovat |
| PORADCE FABLE 2 | session_018mwHQJmUWfLNgwYATATc51 | revize; nearchivovat |
| PORADCE FABLE 3 | session_018mwHQGuZ8wB8CRwadbAJfq | revize (návrh redukce testů); nearchivovat |
| PORADCE FABLE 4 | session_018mwHQJfxsgWtuJxTuHQijC | revize; nearchivovat |
| NÁVRH ATA | session_018mwHQEa7nAYUEp52h6ycPn | návrh vzoru nabídky OCK (claude/navrh-ata) — čeká na J. V.; nearchivovat |
| Pipedrive API integrace | session_01HpevFD8dLfB4Keo5veExeG | vede J. V. |
| ZT — zrychlení testů | session_018mwHQJzTsMn2CF27JZh91g | běží (8. 12.), větev claude/zt-zrychleni-testu |

## Naplánované úlohy
| název | id | rozvrh | kam |
|---|---|---|---|
| Kontrola záloh engscalc na Disku | trig_01SLSGBgEoerzCAAv9DEPcWZ | pracovní dny 8:56 Praha | do staré koordinace → přesměrovat na projekt |
| Upozornění: záloha engscalc starší 5 dní | trig_01LjWRTuBgWJ35jFjfijmreU | denně 8:47 Praha | vlastní sezení, push + e-mail; beze změny |

## Artefakty (claude.ai)
| název | URL |
|---|---|
| Kokpit dávek KNG (živý, trvalá URL) | https://claude.ai/artifact/LLLBVLxKcWDHhd8axapiU2 |
| Roadmapa — Kalkulator Next Gen | https://claude.ai/artifact/5D6wt2R6PQDdwLXP4rkvjS |
| Sleva s mezí marže | https://claude.ai/artifact/N2eD7Ksbn51so5JhqVwYTS |
| Nabídka 0457 — návrh úprav | https://claude.ai/artifact/Co9JfrZ5V2s7EQiF498oJB |
| KLP2 R3 a R5 | https://claude.ai/artifact/7v3ugt14fKFtaM6q4nAfSG |
| Dotazy obchodu 16. 11. (uzavřeno) | https://claude.ai/artifact/Rmewy7i6mxc3hLs2kR4dSv |
| Souhrn KNG 1.–2. 12. | https://claude.ai/artifact/SDPEi1a5oGCtnMFENrBW4N |
| Filtr porovnání variant | https://claude.ai/artifact/Ab3JvXV9KYt3vWHQxmzJb1 |
| Číslování variant nabídek | https://claude.ai/artifact/VHqQSnJCK1KnKP3f8z6iRC |
| Podklad M7 – manuál výpočtu OCK | https://claude.ai/artifact/MVzkTHea56aeRqggUYC2Jp |

## Disk (Google Drive)
| složka | ID | obsah |
|---|---|---|
| Kalkulator NextGen | 1vXP8bzi4hoagbYGWNdvBVyFbXxwAfDfU | kořen projektu |
| _Zaloha Netlify DB | 1g6vf8fLwjTWDiRVIU_Mw97Ts0Etg0lLO | noční zálohy ostré aplikace (jen číst) |
| _Vystupni dokumenty aktualni | 1TQQ4Pz13ybPqE8gn4UpqYcv_8nrQ9JQn | manuál výpočtu 5. vyd. (2026-12-07_kalkulator_v7.12.1_MANUAL_VYPOCET_OCK.pdf) aj. |
| _Prenos do Claude Code Projects | 1NbsgclxIIbrnSplfFX01q92emp6uDnNq | tyto podklady (podsložka 2026-12-08) |
| snímky z repa | viz `podklady/SNIMKY_NA_DISKU.md` | 83 snímků přesunutých v UR2 |

## Otevřené body (stav 8. 12.)
- J. V.: tag v7.12.2 + release; šablony CN v20 / PROJ v10 / SoD PROJ v5 na main (CN v20 na testu chyběla — vyrábí TESTOVÁNÍ 5 8. 12.); mazání sloučených větví; deal TEST 464 (K75-I3) + mez PN2 před #730; úklid dat TEST; NÁVRH ATA; PDF Doprava a přesun hmot; #630/#643.
- Koordinace: výsledek kola 77; dávka ZT (revize → integrace → test); přesměrovat úlohu kontroly záloh.
- Poznámky z revizí k dořešení: ZK2 — zakázka bez autora dostane autora z relace (B73) a pak smí měnit kartu (ponecháno, doporučení dávky).
