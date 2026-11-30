# Návrh: ruční navázání zakázky na deal v Pipedrive

Poradce Fable, 30. 11. 2026, pro koordinaci. Jen návrh postupu — bez kódu, bez zásahu do
Pipedrive. Podklad: rámec koordinace z 30. 11., STAV_KOLO70B (dodatek 30. 11. odpoledne,
`claude/testovani-5` c204285), dnešní kód vazby (`netlify/functions/pd_vazba.mjs`,
`pd_webhook.mjs`, `lib/pd_vazba.mjs`, `lib/pd_overeni.mjs`).

## 1. Proč a co už existuje

Dnes vazbu zakázka ↔ deal umí založit jen webhook „Vygenerovat nabídku“ (deal → kalkulace
podle čísla nabídky). Když automatizace v Pipedrive přepíše CN nového dealu (K60-I1, #806),
webhook založí prázdnou kalkulaci a existující zakázka zůstane bez dealu. J. V. 30. 11. rozhodl
řešit to návodem (přepsat CN v dealu, pak „Vygenerovat nabídku“). Ruční navázání je doplněk pro
případy, kdy návod nestačí: zakázka vznikla dřív než deal, webhook už založil prázdnou
kalkulaci, nebo je potřeba zakázku přepojit na jiný deal.

Co z dnešního kódu jde použít beze změny pravidel:

- vazba `pdVazbaWebhook` se stavy `ceka` / `potvrzeno` / `webhook` / `zruseno`, rejstřík
  deal → soubor, seznam odmítnutých dealů — obojí píše jen server;
- „Zrušit vazbu“ (autor, administrátor) včetně smazání našeho odkazu z dealu;
- ověření „deal patří zakázce“ před každým zápisem (`pdDealPatriZakazce`) — potvrzená vazba
  nebo odkaz v dealu; číslo nabídky vazbu záměrně nedokládá (#704-7);
- náhled „dnes / nově“ + otisk + výhradní sekce + strop + `PIPEDRIVE_ZAPIS` (vzor prodeje #597).

Nové je jediné: vazbu smí založit člověk z aplikace, ne jen Pipedrive webhookem.

## 2. Hlavní riziko a z něj plynoucí zásady

Ruční navázání je přesně ta cesta, kterou audit BZ zavíral (B235 / B236): kdo si zvolí číslo
dealu, získá možnost do něj zapisovat (odeslání, prodej, poznámky, organizace). Proto:

1. **Jen vyjmenované role, ověřené serverem z relace** — ne právo `crm.pipedrive`, ne autor
   zakázky. Kdo přesně, je bezpečnostní mez → rozhoduje J. V. (otázka 1).
2. **Navázání samo do dealu zapisuje minimum**: odkaz na kalkulaci, a jen po výslovném
   potvrzení tabulky i přepis CN. Žádná pole krycího listu, hodnota ani fáze — to dál dělá
   odeslání a prodej se svými branami.
3. **Dvoukrokově**: náhled (jen čtení dealu) → potvrzení s otiskem. Mezi kroky změněný deal
   nebo zakázka = odmítnutí, nic se nezapíše.
4. **Nic se nepřepíše potichu**: obsazený deal (jiná kalkulace) a obsazená zakázka (jiný deal)
   se bez samostatného, výslovného kroku nepřepojí.
5. **Všechno do protokolu zakázky** („navázal ručně“, kdo, kdy, deal, co se zapsalo do dealu),
   bez jmen a e-mailů z Pipedrive.

## 3. Kroky

### Krok A — navázání volné zakázky na volný deal (jádro, velikost M)

- Tlačítko „Navázat na deal…“ v hlavičce zakázky; vidí ho jen oprávněná role a jen u zakázky
  bez živé vazby. Zadává se číslo dealu (jen číslice).
- Server (nová akce, např. `POST /api/pd/vazba { akce: 'navazat', deal, otisk? }`):
  1. role z relace, zakázka z ULOŽENÉ verze (ne z prohlížeče), razítko uložení;
  2. deal přečte (`GET`), nic jiného; smazaný nebo neexistující deal = odmítnutí;
  3. kontroly: deal otevřený (viz otázka 3); deal není v rejstříku u jiné zakázky a jeho
     „Odkaz na kalkulaci“ je prázdný nebo míří sem; zakázka nemá živou vazbu; deal není
     u této zakázky v odmítnutých (jinak výslovné „přesto navázat“ — odmítnutí kdysi někdo
     zadal záměrně);
  4. CN: číslo v dealu proti číslu zakázky stejným pravidlem jako webhook po opravě K70-B3
     (základ, písmeno zákazníka, přípona varianty); nesoulad → řádek „CN: dnes / nově“;
  5. náhled vrátí: název dealu, organizaci (jen název), stav, CN dnes / nově, co se zapíše,
     a otisk (deal, `update_time`, zamýšlený zápis, razítko zakázky).
- Potvrzení (druhé volání s otiskem, výhradní sekce na deal i na zakázku):
  znovu přečte deal, porovná otisk, zapíše do zakázky vazbu rovnou jako potvrzenou
  (nový zdroj „rucne“, kdo, kdy), rejstřík deal → soubor, protokol; do dealu jedním PATCH
  odkaz a případně CN. Chyba Pipedrive po zápisu vazby = vazba zůstane, odkaz se doplní
  opakováním (stejně jako dnes u zrušení).
- Hlavička zakázky se z dealu NEDOPLŇUJE (otázka 4) — to dělá webhook.

### Krok B — přepojení zakázky na jiný deal (velikost S, nad A)

Zakázka už živou vazbu má. Postup = dnešní „Zrušit vazbu“ (starý deal do odmítnutých, náš
odkaz ze starého dealu pryč) + krok A v jednom potvrzení, s tabulkou „starý deal / nový deal“.
U prodané zakázky nebo po tisku smlouvy jen administrátor (otázka 5).

### Krok C — odpojení prázdné kalkulace založené webhookem (velikost S–M)

Deal už má kalkulaci, kterou webhook založil omylem. Odpojit ji smí navázání jen tehdy, když je
prokazatelně prázdná: založil ji webhook (autor webhooku, stav vazby `webhook`), nemá zamčenou
variantu, nemá cenu, nikdo ji od založení neuložil (jen záznamy webhooku v protokolu). Pak:
její vazba = `zruseno`, deal do jejích odmítnutých, kalkulace se NEMAŽE (smazání je samostatná
akce se svými právy). Cokoli jiného = odmítnutí s důvodem a ruční postup.

### Krok D — testy a meze (součást každého kroku)

- Práva: každá role × každá akce, cizí zakázka, odhlášený; obchodník a autor 403.
- Souběh: dva správci navazují týž deal na dvě zakázky; webhook doručený mezi náhledem
  a potvrzením; uložení zakázky mezi kroky; deal změněný v Pipedrive mezi kroky.
- Simulátor: celý běh jen `GET` a jediný `PATCH /deals/N` (vzor PD2 U3).
- Strop pokusů na uživatele i na deal, časová mez volání, vypnutý `PIPEDRIVE_ZAPIS` (náhled
  ano, zápis ne — a vazba se bez zápisu odkazu nezakládá, viz riziko R4).
- Mutace značky dávky, zápis meze do `BEZPECNOST_MEZE.md`, příručka správce.

## 4. Rizika

| # | Riziko | Opatření |
|---|---|---|
| R1 | Navázání na cizí deal (překlep v čísle) → odeslání / prodej zapíše cizímu zákazníkovi | role jen správci; náhled ukáže název dealu a organizaci; CN a IČO organizace proti zakázce jako varování; otisk |
| R2 | Obejití potvrzení „V pořádku“ (dnes jen administrátor, #723) | ruční vazba je rovnou potvrzená → smí ji založit jen ten, kdo smí potvrzovat (otázka 1) |
| R3 | Přepis CN v dealu spustí automatizace Pipedrive (K60-I1, „Pojmenování dealu“, „Vygenerovat nabídku“) a ty CN vrátí nebo zavolají webhook | po zápisu deal znovu přečíst a výsledek ukázat; webhook na navázaný deal je idempotentní; ověřit na dealu TEST před nasazením |
| R4 | Vazba v zakázce bez odkazu v dealu (zápis vypnutý nebo selže) — deal pak dál „nemá kalkulaci“ a jiný správce ho naváže jinam | rejstřík deal → soubor je zdroj pravdy pro kontrolu „deal obsazen“, ne odkaz; při vypnutém zápisu navázání nepovolit |
| R5 | Prodaná zakázka přepojená na jiný deal → hodnota a údaje prodeje zůstanou ve starém dealu | krok B u prodané jen administrátor a s upozorněním; starý deal se nečistí (jen odkaz) |
| R6 | Odpojení kalkulace, která prázdná není (krok C) | přísná definice „prázdná“, jinak odmítnutí; nic se nemaže |
| R7 | Zakázka s víc zákazníky nebo jen PROJ: které číslo se porovnává s CN | stejné pravidlo jako webhook po PD3 (číslo vedoucí, písmeno zákazníka, přípona varianty); proto až po PD3 |
| R8 | Osobní údaje z dealu v odpovědi a protokolu | odpověď jen název dealu, název organizace, stav, CN; protokol bez jmen osob |

## 5. Co musí rozhodnout J. V. (doporučená varianta první)

1. **Kdo smí navazovat ručně** (bezpečnostní mez).
   a) *Doporučuji:* jen administrátor — stejně jako dnešní „V pořádku“ (#723, 23. 11.).
   b) Administrátor a vedoucí obchodu (rámec koordinace) — pak dát vedoucímu i „V pořádku“,
   jinak by ruční cesta byla silnější než potvrzení vazby z webhooku.
2. **Přepis CN v dealu při nesouladu.**
   a) *Doporučuji:* nabídnout v tabulce „dnes / nově“, výchozí zaškrtnuto; bez přepisu
   navázání projde také (vazbu drží rejstřík a odkaz), ale webhook pak hlásí nesoulad.
   b) Přepis povinný. c) CN nikdy nepřepisovat, jen upozornit.
3. **Stav dealu.**
   a) *Doporučuji:* jen otevřený deal; vyhraný a ztracený odmítnout (souvisí s otevřenou #765).
   b) I vyhraný (zpětné navázání už prodané zakázky) — jen administrátor.
4. **Doplnit hlavičku zakázky z dealu při navázání?**
   a) *Doporučuji:* ne — navázání nic v zakázce kromě vazby nemění; kdo chce údaje z dealu,
   pustí v dealu „Vygenerovat nabídku“ (webhook, pravidlo „jen prázdná pole“).
   b) Ano, stejně jako webhook (včetně ARES) — větší dávka a víc rizik u odeslaných zakázek.
5. **Přepojení (krok B) u odeslané / prodané zakázky.**
   a) *Doporučuji:* odeslaná ano, prodaná a po tisku smlouvy jen administrátor.
   b) Prodanou nepřepojovat vůbec.
6. **Odpojení prázdné kalkulace (krok C).**
   a) *Doporučuji:* zařadit, ale až jako druhou dávku po ověření kroku A v provozu;
   do té doby prázdnou kalkulaci odpojí správce ručně („Zrušit vazbu“ u ní).
   b) Rovnou s krokem A. c) Vůbec ne.
7. **Rozsah první dávky.** a) *Doporučuji:* A + D, pak B, pak C. b) Všechno najednou.

## 6. Návaznosti

- **PD3 (`claude/pd3-pipedrive`, #832 K70-B3, #833 K70-B4)** — nejdřív. Navázání má použít
  totéž porovnání CN jako webhook a prodej; dokud se liší (přípona varianty), ručně navázaný
  deal by webhook odmítal. Rozhodnutí „deal vždy ukazuje řídící variantu“ určuje i to, jaké CN
  navázání do dealu navrhne: číslo řídící varianty.
- **PD-EUR (#830)** — nezávislé. Navázání hodnotu ani měnu dealu nezapisuje; stačí, aby
  náhled po navázání (odeslání, prodej) šel beze změny.
- **#806 (K60-I1)** — návod zůstává první volbou; ruční navázání do návodu doplnit jako
  postup správce.
- **#765 (odeslání do vyhraného / ztraceného dealu)** — otázka 3 má být rozhodnuta stejně.
- **K70-B-I1 (automatizace vrací fázi)** — s navázáním nesouvisí, ale stejný mechanismus
  (automatizace po našem zápisu) je riziko R3.

## 7. Odhad pracnosti

| Krok | Velikost | Poznámka |
|---|---|---|
| A + D | M (jedna dávka, zhruba den včetně kola a mutací) | nová akce serveru, karta v hlavičce, testy práv a souběhu, simulátor |
| B | S | skládá hotové „Zrušit vazbu“ a krok A |
| C | S–M | hlavně definice „prázdná kalkulace“ a testy |
| Zkouška na testu | TESTOVÁNÍ 5, dealy TEST | navázání, přepis CN + automatizace, souběh s webhookem, přepojení |

Před implementací: návrh postupu dávky poradci (kategorie bezpečnost + Pipedrive), po ní revize
rozdílu. Do `main` až po rozhodnutí J. V. k otázkám 1–3 (ty mění bezpečnostní meze).
