# STAV kola 76 — plné kolo cenových nabídek před main, test v7.12.2 (6dd182f5) × main v2.12.5 (b044a326), 7. 12. 2026

- **Sezení:** TESTOVÁNÍ 4 (session_018mwHQHn8gkmk4ksTXk6caP). Kontext sezení **70 %** na začátku kola.
- **Souhlas se zápisy na test:** J. V. přímo v sezení 25. 11. („vždy a v jakémkoliv rozsahu; TEST“).
- **Stav:** HOTOVO. **Verdikt: ZELENÁ, bez vady.**
- **Ověřeno:** test `/api/zdravi` 7.12.2; main 2.12.5. Pipedrive se v kole 76 nepoužil (žádný deal).

## Předávka (kdyby sezení skončilo)

- **Běží na pozadí (scratchpad):** automat `--bez-mutaci` nad worktree 6dd182f5 a pak porovnání sestavení b044a326 × 6dd182f5 s `ocekavane_main_2026-12-06.txt`.
- **Hotovo z kola 75 (stejné nástroje):** renderer dokumentů a výpočet kalkulací main × kandidát nad exportem testu (nástroje jen ve scratchpadu: `render_docx.js`, `calc74.js`).
- **Zbývá naživo:**
  - ZK2 #877: tři role / autorství karty a zakázky;
  - MT5 #871: ruční položka v Můstcích bez skladebných můstků → varování;
  - #875: schvalování TEST jen admin;
  - PN2 #870: volba O5, seznam nepřeneseno, Dohrát / Zrušit;
  - manuál: kontrola 57 v aplikaci.
- **Dealy TEST:** 464 (9989 navázaná), 460 (bez kalkulace). Zakázky TEST 99xx volné od 9990.

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| kalkulace main b044a326 × 6dd182f5 (export testu 4. 12., 586 variant) | **0 rozdílů ceny** | i 4.12.3 × 7.12.2: 0 |
| dokumenty main × 6dd182f5 (8 790) | 326 rozdílných, **stejné jako v kole 75** (vědomé NZ #869 a #850, jen neodeslané) | 4.12.3 × 7.12.2: **0 rozdílů** |
| automat `--bez-mutaci` 6dd182f5 | **VŠE ZELENÉ** | sady **621 / 0 / 6 přeskočeno** (prohlížeč 110 / 0 / 5); hodiny +400 dní **511 / 0 / 1**; statické **15/15**. Přeskočeno: `test.js`, 5× KNG_PODKLADY. Mutace jsem nespouštěl (Actions). |
| porovnání sestavení b044a326 × 6dd182f5 s `ocekavane_main_2026-12-06.txt` | **JEN OČEKÁVANÉ ROZDÍLY** | 401 kalkulací: 11 shodných, 390 rozdílných, **390 očekávaných, 0 neočekávaných** (sjednocený seznam K75-I2 funguje). |
| **ZK2 #877** (b) autor zakázky, ne autor karty | **OK** | Karta TEST „TEST K76 Zkušební s.r.o.“ (autor administrátor). Obchodník, zakázka **9996** (jeho): změna kontaktní osoby → dialog „U zákazníka … se v téhle zakázce liší 1 údajů … Uložit je i do jeho karty?“ → **Ano = karta přepsána přímo** (žádný návrh), historie karty „zakázka TEST-2026-OPR-CN-9996.json“; další uložení **bez dialogu**. |
| ZK2 #877 (c) jiný údaj → dialog znovu; Ne | **OK** | Změna sídla → dialog znovu → **Ne**: karta beze změny, další uložení bez dialogu. |
| ZK2 #877 (a) ne autor karty ani zakázky → návrh | **NEOVĚŘENO naživo** | Obchodník cizí zakázku (9990, autor administrátor) neuloží — je jen ke čtení. Případ vyžaduje vedoucího (účet sezení nemá). Kryje `src/test_zk2_karta_dialog.js` (automat). |
| **MT5 #871** ruční položka v Můstcích bez skladebných můstků | **OK** | Pod tabulkou kalkulace „Ruční položka „…“ sekce Můstky se nepočítá — zakázka nemá skladebné můstky.“; kontroly před tiskem totéž; **cena s položkou = bez ní**. |
| **#875** schvalování TEST jen admin | OK (test beze změny) | Mění se jen ostrý web (`cdTestSkryto`); na testu vidí žádosti TEST všichni (kolo 75). Ostré chování ověřitelné až po nasazení. |
| **PN2 #870** volba O5 | **OK** | 9998: první tisk bez dealu → dialog „Zakázka není navázaná na deal v Pipedrive …“, tlačítka „Deal doplním později“ / „Zakázka deal mít nebude“; „později“ → záznam PN-1 (bezDealu, otevřený) + stopa. |
| PN2 #870 zavření stránky během O5 | **OK** | 9999: při otevřeném dialogu znovu načtena stránka → na serveru **zámek uložen** a záznam PN-1 (jako „později“). |
| PN2 #870 seznam nepřeneseno | OK (částečně) | Tlačítko v liště „⚠ Pipedrive – nepřeneseno 5“ (administrátor). `/api/pd/neprenes`: administrátor 5 položek (i 9998), obchodník jen svoji 1. **Dohrát / Zrušit s důvodem naživo neověřeno** (kryjí sady PN2). |
| manuál 5. vydání — kontrola 57 | **OK** | `kontrolyPravidla()` = **57**, mezi nimi `rucniPolozkaMustky`. |

## Nálezy

Žádná vada.

## Data ke smazání (TEST)

- **Zakázky:**
  - 9990: administrátor, karta TEST K76.
  - 9996: obchodník.
  - 9998 a 9999: odeslané, záznamy PN-1.
- **Karta zákazníka:** „TEST K76 Zkušební s.r.o.“ (`n-test-k76-zkusebni-s-r-o`).
- **Neukládané:** zakázky MT5 a ZK2 (a), nic na serveru.
