# STAV kola 72 — přepojení na jiný deal a odpojení prázdné kalkulace (NAV-B/C, #835 B a C), 1. 12. 2026

Stav: **HOTOVO**. Verdikt: **ZELENÁ s nálezem nízké závažnosti** (K72-N1, text protokolu) a jednou informací (K72-I1).
Dopad na cenu: ne. Bod 7 (chyba Pipedrive uprostřed) na webu nevyvolatelný — jen testy dávky.

## Hlavička
- Test v1.12.1 (`699b695`, `/api/zdravi`). TESTOVÁNÍ 5, větev `claude/testovani-5`.
- Souhlas J. V. v sezení 1. 12.: „souhlasím pro test prostředí“ (zápisy na testengscalc a do dealů TEST, dočasné
  zapnutí účtu TEST K71 Vedoucí).
- Postup: server `/api/pd/vazba` (náhled → potvrzení jako tlačítka v UI), deal čten po zápisu, UI tlačítek Playwrightem.

## Výsledky

| bod | scénář | výsledek | poznámka |
|---|---|---|---|
| 1 | Přepojit (správce): náhled, potvrzení | OK | 9983 (PROJ, prodaná) deal 449 → 452: náhled `typ prepojeni`, starý {449, odkaz náš → smazat}, nový CN dnes/nově, odkaz; potvrzení bez echa starého dealu → 409 `prepojeni` „… potvrďte v náhledu. Nic se nezměnilo“; s `prepojitZ 449` → 452 má odkaz a CN, ve 449 smazán JEN náš odkaz (CN a hodnota z prodeje zůstaly — jak hlásí náhled). Deal 449 u zakázky odmítnutý; webhook „Vygenerovat nabídku“ na 449 → vazba beze změny, žádná nová kalkulace, odkaz ve 449 prázdný. |
| 2 | Po přepojení nic ze starého dealu | OK | `pdStav`, `pdZadani`, `pdOdeslani` vymazány; prodej `pipedrive.stav = ceka`; zápis prodeje do 452 znovu (Platby EUR, hodnota, fáze 26). |
| 3 | Prodaná zakázka — vedoucí | OK | Účet TEST K71 Vedoucí dočasně zapnut (nové heslo jen v běhu), 9981 (prodaná) 443 → 453: náhled s upozorněním „prodej zapsaný do dealu 443 tam zůstává … zapište ho znovu“, potvrzení 200, starý odkaz smazán, 443 odmítnutý, prodej „čeká“; protokol autor TEST K71 Vedoucí. Účet hned vypnut (přihlášení 401). |
| 4 | Obchodník | OK | Náhled přepojení 403 „ručně navazuje jen administrátor nebo vedoucí obchodu“; v UI tlačítko „Přepojit na jiný deal…“ obchodník nevidí, správce ano. |
| 5 | Krok C: prázdná kalkulace z webhooku | OK | Deal 454 + webhook → CN-454 (nedotčená). Navázání 9984 → 454: náhled `odpojit {CN-454, nedotcena, kOdstraneniVychozi: true}`; potvrzení s odpojením a „k odstranění“ → CN-454 bez dealu, vazba zrušena, 454 odmítnutý, `kOdstraneni` + štítek v Přehledu, protokol. Zrušení označení: obchodník 403 „ruší jen administrátor“, správce 200 → štítek pryč, protokol „Zrušil označení“. Nic se nesmazalo. |
| 6 | Kalkulace, ve které se pracovalo | OK | CN-455 upravená správcem (název akce) → náhled přepojení 9877 451 → 455: `odpojit {nedotcena: false, kOdstraneniVychozi: false, upravil, upravilKdy}`; potvrzeno bez označení → odpojena, `kOdstraneni` nenastaveno. Viz K72-I1. |
| 7 | Krok A: zápis vazby, pak kontrolní čtení; chyba Pipedrive uprostřed | ČÁSTEČNĚ | Šest navázání / přepojení bez polovičatého stavu (vazba, odkaz, CN, odmítnuté dealy vždy konzistentní). Chybu Pipedrive uprostřed na živém webu vyvolat nejde — pokryto testy dávky (`test_nav_bc.mjs`, mutace [NAVBC]). |

## Nálezy

### K72-N1 — Protokol zápisu prodeje u zakázky jen PROJ nese číslo předlohy OCK (nízká, cena ne)
- Kroky: 9983 (jen PROJ) → zápis prodeje do dealu (452; stejně v kole 71 do 449).
- Stalo se: protokol „Zápis prodeje do dealu 452 (varianta 2026 - OPR - CN - ): zapsáno — …“.
- Mělo být: číslo PROJ `TEST - 2026 - OVP - CN - 9983` (rodina #772 / #825 / #839 — dialogy a historie prodeje
  už opravené, text protokolu zápisu prodeje v `pd_prodej` ne).

### K72-I1 — Protokol odpojení říká „prázdná“ i u kalkulace, ve které se pracovalo (informace)
- CN-455 (upravená, náhled `nedotcena: false`): protokol „Kalkulaci ručně odpojil od dealu 455 (prázdná, založená
  webhookem) …“. Návrh: „založená webhookem, upravená“.

## Testovací data ke smazání (po kole po main)
- Dealy TEST: 439, 442, 443, 448, 449, 450, 451, 452, 453, 454, 455; organizace 1876; osoby 2934–2938.
- Zakázky TEST: 9981, 9982, 9983, 9984, CN-439, CN-454, CN-455; vazby a změny v 9454, 9830, 9854, 9877.
- Účet TEST K71 Vedoucí (vypnutý).
