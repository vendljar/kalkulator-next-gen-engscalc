# STAV kola 82 — 200 kalkulací TEST na ostrém webu, celá cesta CN → SoD (16. 12. 2026)

- **Pokyn J. V. 16. 12. 2026 12:35** (vlákno „Otestovat cenové nabídky na ostrém webu“): test výpočtu cenových
  nabídek na main proti předchozí verzi, 200 různých kalkulací TEST, celá cesta tvorby nabídky včetně tisku SoD,
  detailní report, na konci všechny TEST kalkulace smazat. Zápis na ostrý web jen TEST (CLAUDE.md, J. V. 3. 12.).
- **Main = ostrý web:** v16.12.2 (`e6ac10c`); `index.html` webu = lokální sestavení bajt po bajtu (sha256 `1aaf15b0…`).
  **Předchozí verze:** v9.12.12 (`029d7df`), sestavení z worktree (`KNG_NEZVYSOVAT_VERZI=1 python3 build.py`).
- **Data webu:** platný ceník v38, šablony ze serveru (CN v20, CN PROJ v10, SoD realizace v6, SoD projekce v5
  a jazykové mutace), relace administrátora J. V. v panelu prohlížeče aplikace Claude (heslo neprošlo sezením).
- Bez cen a osobních údajů. Pipedrive: nic (kalkulace TEST bez dealu, volba „Zakázka deal mít nebude“, PIPEDRIVE_ZAPIS na main nenastaven).

## Výsledek v kostce

**Žádný rozdíl a žádný nález K82-N.** 200/200 kalkulací prošlo na ostrém webu celou cestou (uložení →
cenová nabídka Word → SoD Word → uložení zámku → serverové ověření zámku „shoda“). Ceny, základ před
zaokrouhlením, řádky kalkulace a texty všech 400 dokumentů jsou shodné mezi webem, lokálním v16.12.2
a lokálním v9.12.12. Všech 200 TEST kalkulací je smazaných, ověřeno čtením.

## Sada (200 kalkulací)

| skupina | počet | dokumenty | jazyk tisku |
|---|---|---|---|
| OCK (jenOck) | 160 | CN + SoD realizace | 137 CZ, 13 DE, 10 EN |
| PROJ (jenProj) | 40 | CN PROJ + SoD projekce | 32 CZ, 8 EN |

- Zadání OCK z generátoru fuzzu (`nastroje/zlata_vs.js`, semínko 20261110, prvních 500 přeskočeno) — typ šachty,
  portál, zasklení, rozměry, průchozí šachta, nástupiště, opláštění po stěnách a pásech, můstky, lešení, ruční
  položky, přepisy množství/názvů, rezervy; zaokrouhlení z nabídky (0–10 000 Kč, nahoru). PROJ: hodiny ×0,5–2
  a vyřazení položek (semínko 20261216). Výběr: prvních 160 OCK bez zábrany „cenová výjimka bez schválení“ z poolu 400
  + 40 PROJ. Shodu vstupů hlídá sha256 seznamu zadání (`8f21e83f…`) — v prohlížeči webu i lokálně stejný.
- Čísla `TEST-2026-OPR-CN-K82-001…200`, název „TEST K82 varianta NNN“, smyšlený objednatel; pojistka ve skriptu
  odmítla uložit cokoli bez čísla TEST- nebo s dealem.

## Cesta každé kalkulace (stejný skript na webu i lokálně)

1. „Nová zakázka“ (`zakNovaZakazkaProved`), vyplnění hlavičky a zadání, převody jako při otevření souboru
   (`svetlikyStavbaPrevod`, `oplasteniBezPrevod`), `render()`.
2. Uložení `onlineUloz` (jen web; lokálně zápisy blokované).
3. Tlačítko „Word“ cenové nabídky (`nabidkaWord` / `nabidkaProjWord`) → zámek varianty → uložení zámku.
4. Tlačítko SoD (`sodWord('sod')` / `sodWord('sodProj')`) → druhý tisk v zámku → uložení.
5. Web: GET zakázky zpět — zámek se 2 tisky a serverové ověření výsledku (B59).

Podvržené jen dialogy (potvrzení = ano, volba O5 = „deal mít nebude“), jazyk tisku a stažení souboru
(soubor se zachytí, do Stažených nic nejde).

## Výsledky

| bod | výsledek | poznámka |
|---|---|---|
| uložení na webu | **200/200** | jméno = `TEST-2026-OPR-CN-K82-NNN.json` |
| tisk CN na webu | **200/200** | 160 CN OCK, 40 CN PROJ |
| tisk SoD na webu | **200/200** | 160 SoD realizace, 40 SoD projekce |
| zámek na serveru | **200/200** | tisky `nabidka+sod` 160×, `nabidkaProj+sodProj` 40×; ověření serveru „shoda“ 200× |
| dialogy / chyby | **0** | žádná hláška, žádná chyba stránky |
| v9.12.12 × v16.12.2 (lokálně) | **SHODA 200/200** | cena, základ, řádky; text 400 dokumentů (vč. symbolů šablony) |
| web × v16.12.2 (lokálně) | **SHODA 200/200** | cena, základ, řádky, texty 400 dokumentů po vyjmutí bloku zpracovatele |
| úklid | **OK** | DELETE 200×; rejstřík 85 zakázek (jako před testem), TEST- 0; GET všech 200 → 404; „Pipedrive – nepřeneseno“ bez TEST |

Blok zpracovatele: web tiskl za administrátora, lokální běh za obchodníka (KNG_MAIN_*). Řádky se jménem,
funkcí, e-mailem a telefonem zpracovatele se proto před porovnáním vyjímají (stejné pravidlo v prohlížeči
i lokálně: řádek se značkou zpracovatele nebo začínající „telefon:“); všechno ostatní se porovnává celé.

## Co se cestou ukázalo (bez nálezu, chování podle pravidel)

- Server odmítl uložit zadání s krokem zaokrouhlení mimo nabídku (1, 10 Kč) a se zrušenou volbou světlíku
  „zajistí stavba“ — správně (zrcadlo kontrol klienta). Sada proto kroky mapuje na 500/5000 Kč a volá převod jako při otevření souboru.
- Zakázka nese jen jednu stranu (číslo CN = OCK; PROJ jen s `jenProj`) — sada „OCK + PROJ v jedné zakázce“ proto není.
- Skrytý panel prohlížeče běh brzdí (časovače); běh trval 25 min.

## Postup (pro zopakování)

Skripty mimo repo (`/tmp/k82/h`: `gen_stranka.js`, `stranka.js`, `run.mjs`, `digest2.py`): lokální běh = Playwright
na původu engscalc s HTML ze sestavení, přihlášení obchodníka, všechny zápisy mimo přihlášení blokované (503).
Web = tytéž funkce vložené do stránky v relaci administrátora. Porovnání přes otisk (sha256) řádku na kalkulaci;
souhrnný otisk všech 200 řádků `1e0315fe…` je stejný na webu, ve v16.12.2 i ve v9.12.12.
