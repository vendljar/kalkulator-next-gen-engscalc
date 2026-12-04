# STAV kola 75 — plné kolo cenových nabídek před main (stupeň 3), test v4.12.3 (4. 12. 2026)

- **Sezení:** TESTOVÁNÍ 4 (`kalkulator-testovani`, session_018mwHQHn8gkmk4ksTXk6caP), Playwright (Chromium headless).
- **Verze:**
  - test `/api/zdravi` **4.12.3** = `origin/test` **4145f7d0**;
  - main `/api/zdravi` **2.12.5** = `origin/main` **b044a326**.
- **Účty:** tester na testu (Administrátor), obchodník testu (`KNG_TEST_OBCHODNIK_*`), main jen čtení. Účet vedoucího sezení nemá.
- **Souhlas se zápisy na test:** J. V. přímo v tomto sezení 25. 11. („souhlasím vždy a v jakémkoliv rozsahu; ve jméně nabídky vždy TEST“).
- **Použité dealy Pipedrive:** **464** „CN-464 TEST K70 s.r.o. -“ (založen tímto sezením 4. 12. 02:33 UTC, organizace TEST K70 s.r.o.).
  Nastavena pole Typ zakázky = Realizace a Vygenerovat nabídku = Ano. Jiné dealy jsem jen četl.
- **Průběh:** sezení se mezi 02:35 a 14:30 UTC restartovalo (worker). Proto výsledek po termínu 8:00 a část Pipedrive NEOVĚŘENA.
- **Bez cen a osobních údajů.** Exporty jen ve scratchpadu. Mutace jsem nespouštěl (Actions).

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| automat `testovaci_kolo.sh --bez-mutaci` nad 4145f7d0 | **VŠE ZELENÉ** | sady **616 ✓ / 0 ✗ / 6 přeskočeno** (prohlížeč 109 ✓ / 0 ✗ / 5); hodiny +400 dní **507 / 0 / 1**; statické **15/15**. Přeskočeno: `test.js`, `overit_manual`, `overit_nabidka_proj_word`, `overit_prirucka_admin`, `overit_sablona`, `overit_sablony_online` (KNG_PODKLADY). |
| porovnání sestavení main b044a326 × 4145f7d0 | **JEN OČEKÁVANÉ** | 401 kalkulací: 11 shodných, 390 rozdílných, **390 očekávaných, 0 neočekávaných** se seznamy `ocekavane_nz_2026-12-03.txt` + `ocekavane_862_2026-12-03.txt`. Samotný seznam NZ dá 390 neočekávaných: chybí mu pole `sod-proj` (#862), protože vznikl proti integraci v3.12.6, ne proti main. **Pro main chybí jeden společný seznam** (K75-I2). |
| kalkulace main × kandidát nad daty testu | **0 rozdílů ceny** | Čerstvý export testu 4. 12.: 542 zakázek, **586 variant**. Odeslané: 164 + 23. Otevřené: 378 + 21. Souhrn i všechny řádky shodné. |
| dokumenty main × kandidát (stejné šablony z testu) | 326 / 8 790 rozdílných, **všechny vědomé, jen neodeslané** | **Odeslané (dotisky): 0 rozdílů.** CN CZ/EN/DE/FR 80+79+79+79: NZ #869, ruční položka v ceně šachty, bez vlastního řádku a „CENA CELKEM“ rozpisu. SoD CZ/EN/DE/FR 2× a SoD PROJ 1×: číslo „TEST-OPR-SOD-…“ → „TEST-SOD-OPR-CN-…“ / „TEST-SOD-OVP-CN-…“ (#850, číslo z dealu). Nic jiného. |
| #862 nabídka PROJ a SoD PROJ (šablony v10 / v5) | OK | Nová PROJ 9987: Word CZ i EN a SoD PROJ CZ mají větu o PDF, 0× „2 paré / 2 printed“; online totéž. Word dotisk starých nabídek PROJ: vědomě nové znění (#862-N1 přijato J. V. 3. 12.). |
| #863 popisek úvodní fotky | OK | OCK 9985: popisek „TEST K75 – pohled ze dvora“ místo „Pohled na objekt z ulice:“ ve Wordu CZ i EN a online. PROJ 9987: popisek místo obou nadpisů (odstavec i rámeček „POHLED NA OBJEKT“) ve Wordu CZ i EN a online. |
| ZL #865 žlutá lišta | OK | Rozpracovaná zakázka jen ke čtení (9963): „✎ Rozpracovaná zakázka …“, tlačítka „Pokračovat v rozpracované zakázce“, „Založit novou zakázku“, „Načíst existující zakázku“. Poslední otevře okno Zakázky online; zakázka i lišta zůstanou. U odeslané zakázky lišta není (správně). |
| NZ #869 ruční položka, samostatně, řádek specifikace, kap. VI. ZÁRUKA | OK | 9985: cena ruční položky v řádku VÝTAHOVÁ ŠACHTA, samostatný řádek ve specifikaci zůstává, Word i online. Volba „samostatně s cenou“: vlastní řádek s cenou + CENA CELKEM (online). Zápis do řádku: „PROSKLENÁ PŘÍČKA VEDLE ŠACHTY 3 ks, VSG 8 mm“, vlastní řádek nevznikne. Online „VI. ZÁRUKA: Záruka na dílo: 60 měsíců od předání a převzetí díla.“ + „VII. PŘEDÁNÍ DÍLA“. Word s CN v19 beze změny (CN v20 na testu není). Dotisk staré: 0 rozdílů (renderer, 187 odeslaných variant). |
| SM8 #864 mez marže | OK (obchodník + administrátor), vedoucí NEOVĚŘENO | Mez na testu už byla **8 %** (ceník v12 z 25. 11.), nic jsem neměnil a nevracel. Obchodník (TEST - 2026 - OPR - CN - 9988): „bez schválení max. 3 %“ (menší ze stropu role a meze, revize R4); 2 % auto; 5 % a 9 % čeká; 15 % „pod mezí marže – rozhodne vedoucí nebo administrátor“; 40 % „ztráta – smí jen administrátor“ = zamítnuto; obchodník nemá tlačítko Schválit. Administrátor: 15 % pod mezí schválil (schválení nese roli Administrátor); 40 % = automaticky s červeným „Ztráta: − … Kč (marže −33,3 %)“ a upozorněním v kontrolách před tiskem (ztrátu jsem neuložil). Po schválení zvýšení slevy → „pod mezí, čeká“. Pokles marže po schválení beze změny procenta jsem naživo nevyvolal (kryje `test_schvalovani` +46). Vedoucí bez účtu; náhled role nemá co rozhodovat. |
| PN1 #857 „Pipedrive – nepřeneseno“ | OK | Tisk 9985 bez dealu: u zakázky záznam PN-1 (odeslání, bezDealu, otevřený, „Nabídka vytištěná bez dealu — deal doplní obchodník později.“) a připomínka typu pipedrive „Pipedrive – nepřeneseno PN-1 …, bez dealu“. |
| MD5 #868 kalkulace TEST na testu vidí všichni | OK | Obchodník i administrátor: 546 zakázek, z toho 375 TEST; obchodník otevře cizí TEST (9985) = 200. |
| KLP2/KLP3 číslo z dealu, pravidlo TEST | **NEOVĚŘENO naživo** | Deal 464 (TEST): po nastavení „Vygenerovat nabídku = Ano“ (14:33 UTC) webhook **kalkulaci nezaložil** na testu ani na main (rejstříky do 14:40 bez 464); Pipedrive jen doplnil CN „CN-464“. Spouštěč webhooku (automatizace Pipedrive) jsem neviděl → K75-I3. Číslo z dealu a pravidlo TEST kryjí sady automatu (`test_850_cislo_deal`, `test_klp3_*`, `overit_850_cislo_deal`, `overit_klp2_ridici`) — zelené. |
| MD5 #866 druhá kalkulace na deal → 409 | NEOVĚŘENO naživo | bez kalkulace z webhooku; kryje `netlify/test_*` MD5 (zelené) |
| OP30 #853 oprava do 30 min, smazání starého Wordu na dealu TEST | **NEOVĚŘENO** | vyžaduje kalkulaci navázanou na deal TEST (viz výše); první skutečné DELETE se **neprovedlo**. Kryje `netlify/test_op30_oprava.mjs` (zelené). |

## Nálezy

| ID | vážnost | cena | dokument | co |
|---|---|---|---|---|
| — | — | — | — | Žádná vada. Ceny main × kandidát bez rozdílu; rozdíly dokumentů jen vědomé (NZ #869, #850) a jen u neodeslaných nabídek. |
| K75-I1 | info, nízká (staré) | ne | ano | EN nabídka OCK tiskne v cenovém bloku „shaft“ (malé písmeno) místo „ELEVATOR SHAFT“ — stejně už 27. 11. (9971), není změna této verze. |
| K75-I2 | info | ne | ne | Pro porovnání sestavení main × test chybí jeden seznam očekávaných rozdílů; seznamy dávek se musí kombinovat (NZ + #862). |
| K75-I3 | info | ne | ne | Deal TEST 464: „Vygenerovat nabídku = Ano“ přes API nespustil webhook (ani test, ani main). Buď automatizace reaguje jen na ruční změnu / jinou podmínku, nebo míří jinam — ověřit v Pipedrive (J. V.). |

## Testovací data ke smazání (vše TEST)

- **Na testu:**
  - **TEST - 2026 - OPR - CN - 9985**: odeslaná, záznam PN-1 a připomínka P-0010 „Pipedrive – nepřeneseno“.
  - **TEST - 2026 - OPR - CN - 9988**: neodeslaná, sleva 15 % schválená administrátorem.
  - **TEST - 2026 - OVP - CN - 9987**: odeslaná PROJ.
  - Z dřívějška: 9974, 9975, 9977.
  - Zakázky 9986 (NZ volby) a 9976 jsem neukládal.
- **Pipedrive:** deal **464** „CN-464 TEST K70 s.r.o. -“ (pole Typ zakázky, Vygenerovat nabídku, CN).
