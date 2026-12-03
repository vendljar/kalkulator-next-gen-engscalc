# STAV kola 73 — #850 číslo cenové nabídky a SoD z čísla dealu Pipedrive (test v3.12.2), 3. 12. 2026

Stav: **HOTOVO**. Verdikt: **ZELENÁ** — žádný nález. Dopad na cenu: ne.

## Hlavička
- Test v3.12.2 (`d606676`, `/api/zdravi`). TESTOVÁNÍ 5, větev `claude/testovani-5`.
- Souhlas J. V. v sezení 3. 12.: „souhlasím pro test prostředí“.
- Postup: nové dealy TEST + webhook „Vygenerovat nabídku“; čísla ověřena funkcemi aplikace v prohlížeči
  (`variantaCislo`, `vzCisloSPismenem`, `sodCisloNavrh`, `objednavkaProjCislo`, `zamekCisloPapir`, `cdBezDealuText`)
  nad uloženými zakázkami; deal čten po webhooku. Doplněk KLP2 v testu není (dle koordinace) — netestováno.

## Výsledky

| bod | scénář | výsledek | poznámka |
|---|---|---|---|
| 1a | Webhook, deal OCK (Typ zakázky Realizace) | OK | Deal TEST 458 (automatizace dala CN „CN-458“) → kalkulace `TEST-OPR-CN-458` (soubor `TEST-OPR-CN-458.json`), protokol „Založeno z dealu 458 (číslo nabídky TEST-OPR-CN-458)“; do dealu zapsáno CN `TEST-OPR-CN-458` (přepis „CN-<id téhož dealu>“) a odkaz. |
| 1b | Webhook, deal PROJ (Typ zakázky Projekce) | OK | Deal TEST 459 → `TEST-OVP-CN-459` (jen PROJ), CN v dealu `TEST-OVP-CN-459`, odkaz. |
| 1c | Varianta 2 | OK | Klon v `TEST-OPR-CN-458`, uloženo na server (přípona 2) → `TEST-OPR-CN-458.2`. |
| 1d | Další zákazník | OK | `TEST-OPR-CN-458.1.B` (varianta 1 vždy s číslem varianty), `TEST-OPR-CN-458.2.B`. |
| 2 | SoD a objednávka PROJ | OK | SoD `TEST-SOD-OPR-CN-458`, `TEST-SOD-OPR-CN-458.2`, `TEST-SOD-OPR-CN-458.2.B`; objednávka PROJ `TEST-OBJ-OVP-CN-459` (SoD PROJ `TEST-SOD-OVP-CN-459`). |
| 2b | Cizí ruční číslo v CN dealu | OK | Deal TEST 460 s CN „TEST - 2026 - OPR - CN - 9997“ (bez kalkulace) → webhook kalkulaci nezaložil, CN ani odkaz v dealu beze změny (409 s návodem dle dávky; odpověď webhooku je jen v logu Netlify). |
| 3 | Kalkulace bez dealu | OK | TEST 9854 (ruční řada „TEST - 2026 - OPR - CN - 9854“, bez dealu): lišta „ℹ️ Nabídka nemá číslo z dealu Pipedrive (tvar OPR-CN-<deal> / OVP-CN-<deal>). Tisk funguje, ale nabídka se s dealem nespáruje — výchozí cesta je „Vygenerovat nabídku“ v dealu.“ (2×: karta + lišta náhledu). U `TEST-OPR-CN-458` (z dealu) lišta není. |
| 4 | Dotisk staré nabídky | OK | CN-432 (odeslaná 27. 11.): číslo zámku `CN-432`, číslo na papír při dotisku `CN-432` — beze změny; zakázka bez čísla z dealu dostane jen informační lištu, tisk se neblokuje. |

## Testovací data ke smazání (po kole po main)
- Dealy TEST 458, 459, 460; kalkulace `TEST-OPR-CN-458` (2 varianty), `TEST-OVP-CN-459`.
- (Dřívější: viz STAV_KOLO72 — dealy 439–455, zakázky 9981–9984, CN-439/454/455, org 1876, osoby 2934–2938, vypnutý účet TEST K71 Vedoucí.)
