# REVIZE PN1 #857 — Pipedrive – nepřeneseno (server a jádro)

Revizor: PORADCE FABLE 4, 3. 12. 2026. Rozdíl `d6364768..2256fead` na větvi `claude/pn1-nepreneseno`, jen soubory
commitů PN1 (sloučené dávky integrace v3.12.3–6 jsem nerevidoval). Podklady: návrh
`podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md` (větev `claude/navrh-pn`, § 9 PN1, U1–U4), rozhodnutí J. V.
2. 12. 2026 (O1–O8), mez „PN1 — KE SCHVÁLENÍ J. V.“. Sondy jen proti simulátoru Pipedrive a paměťovému úložišti;
dočasné soubory sond jsem smazal, do repa nešly.

## Verdikt: SLOUČIT PO OPRAVÁCH

Bezpečnostní jádro drží: záznam píše jen server, viditelnost sedí, koordinace nevidí nic, hodnoty polí v záznamu
ani v zrcadle nejsou, uložení a tisk se kvůli PN nezastaví. Před sloučením doporučuji opravit N1 (každé uložení
zakázky se záznamem se trvale zdrží o 300 ms) a N2 (osiřelé otevřené zrcadlo nejde nikdy zavřít). N3–N7 jsou
menší a snesou PN2 nebo doplněk.

## Část 1 — jádro, připomínky, rejstřík

### Ověřeno sondou

- **Zápis jen ze serveru.** `pdNeprenes` z prohlížeče server zahodí: smazání záznamu i jeho uzavření klientem
  nechaly uložený stav beze změny (200, záznam dál `otevreny`). Volba O5 „nikdy“ poslaná dodatečně ke starému
  zámku se nepřevezme. Připomínka typu `pipedrive` z UI → 400.
- **Viditelnost.** `/api/pd/neprenes` i `nepreneseno` v `/api/pripominky`: autor vidí své, cizí obchodník nic,
  vedoucí a administrátor všechno. Odvozený záznam (nerozhodnuto po 31 min) cizí obchodník také nevidí.
- **Koordinace nic.** Čtení klíčem vrací 0 zrcadel i po jejich uzavření; PATCH klíčem na zrcadlo → 404; PATCH
  správce → 409.
- **Role.** Zrušit smí jen vedoucí a administrátor (autor-obchodník 403). „Nezapisovat“ cizí obchodník 403.
- **P2 — čtení nezapisuje.** Výpis seznamu po lhůtě nezměnil razítko zakázky ani počet klíčů v úložišti.
- **P1 — připomínky nebrzdí.** Úložiště připomínek, které neodpovídá: uložení s novým zámkem 200 za 307 ms,
  webhook 200 za 311 ms, záznam u zakázky vznikl. Strop 200 zrcadel za den: záznam platí, zrcadlo ne, seznam ho
  ukáže, další uložení dorovná.
- **Hodnoty polí.** Záznam nese jen klíče polí; zrcadlo má pevnou šablonu (druh, číslo nabídky, číslo zakázky,
  číslo dealu, důvod ze seznamu). Bez cen, osob a údajů z Pipedrive. Výjimka viz N5.
- **Pravidlo TEST.** PN do Pipedrive samo nevolá a kontrolu dvojice nemění; zrcadlo nese `zdroj` test / ostrý.
- Testy `netlify/test_pn_neprenes.mjs` 57/57, `src/test_pn_neprenes.js` 66/66.

### N1 — STŘEDNÍ — každé uložení zakázky se záznamem čeká na dorovnání zrcadel, i když není co dorovnat

- **Místo:** `netlify/lib/pd_neprenes.mjs` `pdNeprenesZrcadlaSrovnej` (smyčka přes všechny záznamy včetně
  uzavřených), volání ve `functions/zakazky.mjs` a ve funkcích zápisu.
- **Scénář (změřeno):** zakázka s 1 otevřeným a 19 uzavřenými záznamy, čtení úložiště 30 ms. Běžné uložení bez
  jakékoli změny PN trvalo 309 ms a 311 ms — pokaždé narazilo na mez 300 ms; do návratu stihlo 10 čtení z 22,
  zbytek doběhl na pozadí. Opakuje se to při každém uložení, navždy, protože se index a připomínka čtou pro každý
  záznam znovu (u uzavřených se zrcadlem 2 čtení na záznam, tedy až 40).
- **Důsledek:** P1 slibuje, že PN uložení nezdrží. Mez drží, ale u zakázek s historií PN se z pojistky stává
  trvalá přirážka 300 ms ke každému uložení a tisku. Práce na pozadí po vypršení meze navíc běží, když funkce
  už odpověděla (viz N2).
- **Návrh opravy:** dorovnávat jen to, co se může lišit — jeden indexový dokument na zakázku
  (`pn/<soubor>` → { PN-n: { id, stav } }) a číst připomínku jen u záznamu, jehož stav se od indexu liší.
  Uzavřený záznam se srovnaným zrcadlem pak nestojí žádné čtení. Test: počet čtení úložiště připomínek při
  uložení beze změny PN = nejvýš 1.

### N2 — STŘEDNÍ — osiřelé otevřené zrcadlo nejde nikdy zavřít

- **Místo:** `pdNeprenesZrcadlaSrovnej` (pořadí zápisů `citac` → `p/…` → index `pn/…` → denní počítadlo).
- **Scénář (ověřeno):** zápis indexu selže (nebo funkce skončí mezi zápisy — po vypršení meze 300 ms běží práce
  na pozadí). Připomínka `P-0004` existuje, index ne. Další uložení založí druhé zrcadlo `P-0005`. Po zrušení
  záznamu se zavře jen `P-0005`; `P-0004` zůstane `nova`. Správce ho změnit nesmí (409), koordinace ho nevidí,
  retence otevřené zrcadlo nikdy nemaže. Obchodník i vedoucí ho mají v seznamu natrvalo.
- **Návrh opravy:** zapsat index dřív než připomínku (index na neexistující připomínku dorovnání už umí), nebo
  před založením hledat zrcadlo podle `pn.soubor` + `pn.id`. K tomu úklid: zrcadlo `nova`, na které neukazuje
  index, při dorovnání zavřít (`zamitnuto`, průběh „osiřelé“). Test: pád před zápisem indexu → po dalším uložení
  právě jedno zrcadlo; po zrušení záznamu žádné otevřené.

### N3 — NÍZKÁ — počítadlo otevřených zrcadel se rozchází se skutečností

- **Místo:** `otevrenychPosun`, `PN_LIMIT_OTEVRENE`.
- **Scénář (ověřeno):** po scénáři N2 počítadlo 4, skutečně otevřených 5. Počítadlo se mění mimo úsek, ve kterém
  se zrcadlo zakládá, a při pádu se neposune. Strop 500 tak časem neplatí přesně a seznam ukazuje jiné číslo.
- **Návrh opravy:** při dosažení stropu (nebo jednou denně s denním počítadlem) přepočítat ze seznamu připomínek.

### N4 — NÍZKÁ — kontext PN čte úložiště bez časové meze před každým uložením

- **Místo:** `pdNeprenesKontext` / `pdNeprenesOd`, volání v `functions/zakazky.mjs` před kontrolou zakázky,
  stejně ve webhooku a funkcích zápisu.
- **Scénář (ověřeno):** čtení `program/pn_od`, které neodpovídá → uložení visí (přes 3 s, bez meze). Výjimku kontext
  chytí, zaseknuté čtení ne. Platí jen se zapnutým zápisem.
- **Zmírnění:** stejné úložiště `program` čte uložení i jinde, takže nový bod selhání to není.
- **Návrh opravy:** `pn_od` se po prvním zápisu nemění — držet ho v paměti instance; první čtení závodit s krátkou
  mezí a při vypršení brát PN jako neaktivní.

## Část 2 — spouštěče a seznam

### Ověřeno sondou (spouštěče bez vlastní sady)

- **Webhook — odkaz (O6).** Selhání PATCH odkazu: webhook 200, `odkazDoDealu: nezapsano`, záznam `odkaz /
  spojeni`, zrcadlo s vlastníkem = autor zakázky. Druhé selhání jen zvýší `pocet` (2). Úspěch záznam uzavře
  (`dohran`, zrcadlo `hotovo`). Webhook „beze změny“ zakázku kvůli PN nepřepisuje (razítko stejné).
- **Organizace vítěze.** Kopie `test_vz_organizace.mjs` s výpisem: stavy `vice`, `bez-ico`, `chyba` založí záznam
  `organizace` se správným dealem, `zapsano` ho uzavře. Jediná zakázka se stavem `chyba` bez záznamu byla data
  vložená testem přímo do úložiště.
- **Přepojení (U4).** Otevřený záznam starého dealu se po přepojení zruší s důvodem „zakázka je přepojená na jiný
  deal“, `prepojeno` nese nový deal a čas serveru, značka v rejstříku dostane kandidáta od času přepojení,
  odpověď vrací razítko uložené verze.
- **Odvozené.** Zámek s dealem bez zápisu se po 31 min objeví v seznamu jako odvozený; „Nezapisovat“ ho odstraní.
- **Zastavení serverem.** Cizí číslo v dealu → 409 `zastaveno`, záznam `odeslani / odmitnuto`.

### N5 — STŘEDNÍ až NÍZKÁ — nabídka jen pro dalšího zákazníka záznam zakládá (z kódu, sondou neověřeno)

- **Místo:** `src/pd_neprenes.js` `pdNeprenesKandidati` (podmínka odeslání: deal, bez kroku, bez stopy, neprodaná,
  řídící — test na dalšího zákazníka chybí); `functions/pd_odeslani.mjs` `selhani(409, …, zastaveno)`.
- **Scénář:** návrh § 2 říká, že nabídka jen pro dalšího zákazníka záznam nezakládá. Při uložení bez dealu to
  kód hlídá (`pdOdeslaniJinyZakaznik`), u zakázky S dealem ne: po 30 minutách vznikne „nerozhodnuto“, které
  dohrát nejde (zápis je zastavený), jen zrušit. Pokus o zápis přes API založí záznam `odmitnuto`, jehož věta
  nese název dalšího zákazníka („Nabídka odešla dalšímu zákazníkovi (…)“) — u fyzické osoby osobní údaj.
  Zrcadlo ho nenese; záznam vidí autor a vedoucí, kteří zákazníka v zakázce vidí i tak.
- **Návrh opravy:** v kandidátech i ve spouštěči odeslání vynechat zámek, pro který platí
  `pdOdeslaniJinyZakaznik`; do věty záznamu u `zastaveno` dát pevný text bez názvu. Test obou cest.

### N6 — NÍZKÁ — nedokončený Word se nesleduje, dokud nepřijde další krok

- **Místo:** `pd_odeslani.mjs` `souborKrok` (`zaznamenej(…, 'zahajeno', false)`), `pdNeprenesKandidati`.
- **Scénář (z kódu):** návrh P3 počítá „částečný zápis“ i pro Word ve stavu `zahajeno`. Stav `zahajeno` se ukládá
  bez vyhodnocení PN, a když funkce při nahrávání spadne, další vyhodnocení už nepřijde — odvozený spouštěč na
  `soubor.zahajeno` ani na poznámku ve stavu `chyba` není. Stejně tak Word, který se po zápisu údajů vůbec
  nezačal přikládat: záznam odeslání se zápisem údajů uzavře jako dohraný.
- **Návrh opravy:** odvozený kandidát `odeslani / castecne` pro `soubor.zahajeno` starší 30 min; případ „Word
  nezačal“ rozhodnout s J. V. (dnes „co nehlídá“).

### N7 — DROBNOSTI

- Zrušení vazby na deal (`akce: zrusit`) u vytištěné nabídky zruší záznamy starého dealu s textem „přepojená na
  jiný deal“ a nový záznam „bez dealu“ nevznikne (ten se zakládá jen při novém zámku). Doplnit do „co nehlídá“,
  nebo upravit text.
- Administrátor má zrcadla v běžném seznamu připomínek (`pripominky`, počty, nepřečtené), stav jim měnit nesmí.
  Zvážit vlastní oddíl jako u obchodníka, ať nezvyšují počet nepřečtených.
- Zrušení odvozeného záznamu ho nejdřív založí; při plné dvacítce otevřených vrací 409 — v pořádku, jen to
  chce větu v příručce PN2.
- Mutace [PN] 17/17 a 14/14 nálezy N1–N3 nezachytí (měří se počet čtení a pád mezi zápisy); po opravě doplnit.

## Zadané oblasti — souhrn

| oblast | výsledek |
|---|---|
| uložení a tisk se nezastaví (P1) | drží; výhrady N1 (trvalých 300 ms) a N4 (čtení bez meze) |
| zápis záznamu jen ze serveru | drží |
| viditelnost: obchodník své, vedoucí a admin vše, koordinace nic | drží |
| stropy a obejití přes API | 20 na zakázku a 200 za den drží; počítadlo 500 se rozchází (N3); osiřelá zrcadla (N2) |
| hodnoty polí v záznamu | nejsou; věta `zastaveno` může nést název dalšího zákazníka (N5) |
| pravidlo TEST | beze změny |

## Otázky pro J. V. (přes koordinaci)

1. **Mez PN1** doporučuji schválit po opravě N1 a N2; do „co nehlídá“ doplnit N6 a zrušení vazby (N7).
2. **Word, který se nezačal přikládat** (N6): evidovat jako částečný zápis po 30 min, nebo ponechat mimo?
   Doporučuji evidovat jen `zahajeno`; nezačatý Word ponechat a zapsat do „co nehlídá“.

---

## DOREVIZE (3. 12. 2026 večer) — rozdíl `2256fead..9ce8cb8f`, commit ec317b8 „opravy revize FABLE 4 N1–N7“

### Verdikt: SLOUČIT

Revidoval jsem jen commit oprav (sloučenou integraci v3.12.7 ne). Sondy znovu proti simulátoru, testy
`netlify/test_pn_neprenes.mjs` 70/70 a `src/test_pn_neprenes.js` 73/73.

| nález | stav | ověření |
|---|---|---|
| N1 dorovnání zdržuje uložení | opraveno | Zakázka s 1 otevřeným + 19 uzavřenými záznamy, čtení 30 ms: první uložení 76 ms (1 čtení, 1 zápis indexu), další 45 ms a právě 1 čtení, žádná práce na pozadí. Dřív 309–311 ms a 22 čtení. |
| N2 osiřelé zrcadlo | opraveno | Pád při prvním zápisu indexu, při zápisu připomínky, při druhém zápisu indexu a při zápisu počítadla: po dalším uložení vždy právě jedno zrcadlo, po zrušení záznamu žádné otevřené, žádné duplicitní. |
| N3 počítadlo otevřených | opraveno | Po čtyřech pádech a zrušeních počítadlo 0, skutečnost 0; na stropu se přepočítá ze seznamu. |
| N4 čtení `pn_od` bez meze | opraveno | Zaseknuté čtení: uložení 200 za 310 ms; po obnově úložiště záznam zase vzniká; hodnota se drží v paměti instance. |
| N5 další zákazník | opraveno (z kódu) | Kandidát i spouštěč takový zámek vynechají; věta při zastavení je pevná, bez názvu a cizího čísla. |
| N6 Word „zahájeno“ | opraveno (z kódu) | Odvozený kandidát `odeslani / castecne` po 30 min; nezačatý Word se neeviduje (zapsat do „co nehlídá“). |
| N7 drobnosti | opraveno | Správce má zrcadla zvlášť v `nepreneseno`, mimo počty a nepřečtené; vlastní text při zrušení vazby. |

### Zbylé poznámky (neblokují)

- **D1 — NÍZKÁ:** na stropu 500 otevřených zrcadel se při každém uložení zakázky s nezaloženým zrcadlem přepočítává
  celý seznam připomínek (čtení každé připomínky). Stav je výjimečný a mez 300 ms uložení chrání; stačí přepočítat
  nejvýš jednou za čas (např. 10 min) a denní strop testovat dřív než přepočet.
- **D2 — NÍZKÁ:** když je kontext PN pro jedno volání neaktivní (čtení `pn_od` nedoběhlo v mezi), záznam „tisk bez
  dealu“ (O5) u právě ukládaného nového zámku nevznikne a později už ne — zakládá se jen při novém zámku.
  V sondě: uložení 200, záznamů 0. Doplnit do „co nehlídá“, nebo spouštěč vázat na stopu `bezDealuPozdeji` místo
  na nový zámek.
