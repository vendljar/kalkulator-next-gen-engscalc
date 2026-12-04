# REVIZE PN2 #870 — poradce Fable 3 (4. 12. 2026)

Rozsah: `cec39f7..57430c7cf2b6549656ee145da6a42b93597f6545` na `claude/pn2-nepreneseno-ui`.
PN1 (server a jádro) revidoval poradce Fable 4; tady jen rozdíl PN2.

## Verdikt: OK ke sloučení, tři nálezy nízké až střední priority (neblokují)

Ověřeno: `src/test_pn_ui.js` 68/0, `src/test_pn_neprenes.js` 81/0, `netlify/test_pn_neprenes.mjs` 84/0; zbytek
čtením kódu. Harness v prohlížeči, celé kolo, mutace ani porovnání jsem nepouštěl (beru kolo dávky).

## Body zadání

- **Práva Dohrát:** tlačítko jen vedoucí / administrátor s `crm.pipedrive` (`pnUiSmiDohrat`). Je to jen UI; zápis jde
  dnešními branami s jejich kontrolami a klient o záznamu nic neposílá. Zrušení hlídá server rolí
  (`netlify/functions/pd_neprenes.mjs`, `PN_ROLE_SPRAVCE`). Obchodník dnešní branou zapíše sám — je v „co nehlídá“.
- **U1:** volba jde jako `zakazka.pdNeprenesVolba` vedle zámku, do zámku ani do jeho klíče (varianta + čas zámku)
  nesahá; server ji z těla vyjme a bere jen u nového zámku. Pozdní „nikdy“ se nepřevezme a okno to řekne.
- **Pravidlo TEST:** `/api/pd/neprenes` do Pipedrive nezapisuje (seznam a zrušení). Dohrání jde přes brány, které
  pravidlo hlídají (KLP3 D1); odmítnutí `parTest` okno ukáže jako „server zápis odmítl“ bez „Zkusit znovu“.
- **Meze:** oddíl PN2 a opravené D1 / D2 odpovídají kódu.
- **D1 / D2 na serveru:** přepočet na stropu nejvýš jednou za 10 min, denní strop dřív; čekající stopa vzniká jen
  na serveru (`ceka` z prohlížeče se zahodí podle mezí — nezkoušel jsem).

## Nálezy

### N1 — střední — 60 s čekání: zámek vytištěné nabídky není po dobu dotazu uložený

Místo: `src/ui/pn_ui.js` `pnUiO5PoTisku`, `src/ui/online_ui.js` `onlineTik`.
Po prvním tisku CN bez dealu je dokument hotový, ale zámek žije jen v prohlížeči, dokud obchodník neodpoví nebo
neuplyne 60 s; autosave stojí. Zavře-li v té době stránku (prohlížeč varuje před neuloženými změnami, ale jde
potvrdit), zůstane odeslaná nabídka na serveru nezamčená a bez záznamu. Před PN2 se zámek ukládal hned.
Návrh: při `pagehide` / `beforeunload` s čekající volbou zavolat uložení bez volby (= „později“), nebo lhůtu zkrátit.
K otázce Q1: ponechat čekání ano, ale doplnit tuhle pojistku.

### N2 — nízká — odmítnutí kvůli pravidlu TEST založí záznam, který nejde dohrát

Místo: `netlify/functions/pd_odeslani.mjs:233–234` (`selhani(409, …, { kod: 'parTest' })` → `zaznamenej` se stavem).
Podle kódu zápis odmítnutý pro křížení TEST projde stejnou cestou jako jiné selhání a záznam „nepřeneseno“ vznikne
(nezkoušel jsem). Takový záznam nikdy nepůjde dohrát, jen zrušit. Návrh: u `parTest` záznam nezakládat, nebo mu dát
vlastní důvod s větou „dvojice deal × kalkulace odporuje pravidlu TEST“.

### N3 — nízká — značka v Přehledu se skrývá jen v prohlížeči

Místo: `src/ui/pn_ui.js` `pnUiRejstrikStitek`. Rejstřík nese `pn` (počet otevřených, čas kandidáta) pro každého,
kdo zakázku v Přehledu vidí; cizímu obchodníkovi ji schová až UI. Jde jen o počet, ne o obsah. Stačí zapsat do
„co nehlídá“, nebo `pn` v rejstříku posílat jen vlastníkovi a vedení.

## Otázky dávky Q1–Q4

- Q1 (čekání 60 s): souhlasím s výhradou N1.
- Q2 (obchodník smí sám „Zkusit zápis teď“): souhlasím, odpovídá návrhu § 5.
- Q3 (odkaz na kalkulaci se znovu nezapisuje): souhlasím.
- Q4 (prodej bez dealu při nedoběhlém kontextu záznam nezaloží): souhlasím, je v „co nehlídá“.
