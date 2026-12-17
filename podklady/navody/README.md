# Návody pro uživatele

Krátké návody k jednotlivým funkcím (pro obchodníky). Hotové PDF a DOCX se do
repozitáře neukládají (pravidlo: vyrobené dokumenty nepatří do repa) — leží
v projektových souborech `navody/` a na Disku. Tady je jen zdroj a postup.

## Připomínka k aplikaci (`pripominka/`, verze aplikace v17.12.2)

Dvě strany A4: otevření panelu, typ (Chyba, Cena, Návrh, Dotaz), popis,
označení místa (zakroužkovat na snímku / kliknout na prvek), automatické
přílohy, odeslání, záložka Moje připomínky (stav a odpověď).

Chování ověřeno v `src/ui/pripominky_ui.js` a `src/pripominky.js`
(typy, stavy, průběh Přijato → Řeší se → Testuje se → Hotovo, min. 10 znaků,
denní limit, snímek při odeslání, značky).

Snímky: paměťový server se zkušebním ceníkem (stejně jako příručka), nic se
nečte z ostrého ani testovacího webu. Odpověď správce na snímku „Moje
připomínky“ je doplněná do stavu panelu (vykresluje ji skutečný kód panelu).

Přestavění (v cloudu ~3 min):

```bash
KNG_NEZVYSOVAT_VERZI=1 python3 build.py
mkdir -p /tmp/nav/out /tmp/nav/img
python3 podklady/navody/pripominka/sestav_snimky.py /tmp/nav/snimky_nav.mjs
NAV_OUT=/tmp/nav/out ADMIN_EMAIL=spravce@priklad.cz NODE_PATH=$(npm root -g) \
  node /tmp/nav/snimky_nav.mjs /tmp/nav/snimky.json
python3 podklady/navody/pripominka/oriz.py
python3 podklady/navody/pripominka/navod_docx.py /tmp/nav/navod.docx
soffice --headless --convert-to pdf /tmp/nav/navod.docx --outdir /tmp/nav
```

Text výsledného PDF je v `pripominka/text_navodu.txt` (pro kontrolu změn).
Text návodu drží pravidla příruček (bez čísel úkolů, historie a dat „od…“).
Při změně panelu Připomínka návod přefotit a upravit text.
