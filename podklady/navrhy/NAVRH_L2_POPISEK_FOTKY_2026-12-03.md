# NÁVRH L2 #863 — popisek úvodní fotky v nabídce (3. 12. 2026)

Jen návrh, produkční kód beze změny. Větev `claude/navrh-l2-popisek` nad integrací d606676 (v3.12.2).

## Podnět

Nabídka OCK CN-0457 (2. 12.): obchodník k úvodní fotce vyplnil popisek „Letecký pohled na dotčený
objekt se 4 výtahy“. Ve Wordu zůstal pevný nadpis „Pohled na objekt z ulice:“ a popisek se nikde nevytiskl.

## Příčina

1. Popisek se zadává v zakázce u úvodní fotky. OCK používá pole `uvodniFotoPopis`, PROJ pole
   `uvodniFotoProjPopis` (`src/ui/zakazka_ui.js:884`, `src/zakazka.js:427`).
2. Do dokumentu jde jen jako textový symbol `{{UVODNI_FOTO_POPIS}}` (`uvodniFotoSymboly`,
   `src/zakazka.js:485`). Od v11.8.1 (#123, „symbol si jde do šablony dopsat kamkoli“) ho ale žádná šablona nemá.
   **CN v19 (CZ/EN/DE/FR) ani PROJ v9 neobsahují `{{UVODNI_FOTO_POPIS}}` ani `{{UVODNI_FOTO_NAZEV}}`**
   (text šablon z Disku přečten 3. 12.). Nadpis je ve šablonách pevný text: v CN „Pohled na objekt
   z ulice:“ (EN „View of the building from the street:“), v PROJ v9 „POHLED NA OBJEKT“ v rámečku
   fotky (textové pole).
3. Online tisk (`src/nahled_word.js:227`) popisek také nepoužívá a tiskne vždy pevný nadpis.
4. Výsledek: popisek se uloží, ale nevytiskne se nikde. Obchodník přitom nemá jak to poznat.
   Nejde o vadu ceny, vada je v textu dokumentu.

## Varianty

**A (doporučeno): vyplněný popisek nahradí nadpis. Šablona se nemění.**
- Generátor (`docxgen.js`) dostane volbu `odstavceTextNahrad` po vzoru `odstranOdstavceSTextem`
  (PD2 #771). Odstavec, jehož celý text je nadpis fotky (česky nebo v jazyce dokumentu přes `P()`),
  dostane text popisku. Formát prvního běhu zůstane. Totéž platí v textovém poli rámečku PROJ v9
  („POHLED NA OBJEKT“).
- Popisek se nepřekládá, je to text obchodníka. Prázdný popisek = dnešní přeložený nadpis.
  Bez fotky zmizí i nadpis (V1 #771) jako dnes.
- Online tisk (`nwBloky`): `pohled` = popisek, jinak `T('pohled')`.
- Funguje s dnešními šablonami (CN v19 a PROJ v9 ve všech jazycích), takže J. V. nic nenahrává.

**B: nadpis zůstane, popisek se tiskne pod fotkou kurzívou, na střed.**
- Potřebuje novou šablonu: pod odstavec s obrázkem `{{UVODNI_FOTO}}` přibude odstavec
  `{{UVODNI_FOTO_POPIS}}` (kurzíva, 9 pt, na střed). Prázdný popisek = odstavec pryč (`odstavcePryc`).
- Nové soubory: CN v20 CZ/EN/DE/FR a PROJ v10 CZ/EN/DE/FR (pravidlo 30. 11.: nové jméno souboru).
- Výhoda: zůstane jednotný nadpis. Nevýhoda: 8 šablon a údaj se v dokumentu opakuje.

**Zamítnuto:** dávat popisek do obou míst najednou (duplicita), nebo ho tisknout tak, aby ho
obchodník nemohl vypnout.

## Vzorové dokumenty

Vyrobené generátorem aplikace (`docxVyplnSablonu`, `nabidkaData`, `nwBloky`). Data jsou smyšlená,
ceník zkušební, fotka neutrální.

Jako šablona posloužila zjednodušená kopie CN v19: text úvodní strany je doslova podle šablony
a obrázek nese alt text `{{UVODNI_FOTO}}`. Zbytek dokumentu je složený z textů online tisku.
Skutečnou šablonu přes konektor Disku do kontejneru stáhnout nejde (soubor jen jako base64).

Varianty vzorů: CZ DNES / A / B, EN DNES / A (.docx + .pdf, LibreOffice). Strany ověřené snímkem.
Soubory jsou mimo repo (scratchpad sezení), cesty dostala koordinace.

## Dotisky odeslaných nabídek

Odeslané nabídky se měnit nesmí. Značku proto dostanou jen nabídky zamčené po nasazení, stejně
jako PD2: `zmrazenoPodminky.l2Tisk = 1` (OCK v `kryci`, PROJ v `kryciProj`). Zamčená nabídka bez
značky se dotiskne s pevným nadpisem jako dosud, i když má popisek vyplněný. Neodeslaná nabídka
dostane nové chování hned.

## Dopad na šablony

- A: žádný. CN v19 i PROJ v9 zůstávají. Kdyby šablona někdy nadpis přejmenovala, popisek se
  přestane tisknout. Tomu brání test nad textem nadpisu a varování průvodce šablon.
- B: 8 nových souborů (viz výše). J. V. je nahraje pod novým jménem.

## Testy

- `src/test_l2_popisek_fotky.js`: syntetická šablona (odstavec i textové pole). Hlídá:
  - popisek nahradí nadpis CZ/EN/DE/FR;
  - prázdný popisek = přeložený nadpis;
  - bez fotky bez nadpisu (V1);
  - odstavec s jiným textem zůstane;
  - escapování `<&>`;
  - dotisk zamčené bez značky = beze změny, se značkou = popisek;
  - online tisk = Word (`nwTextZHtml` × `nwTextZDocx`).
- Pojistka: před opravou chybí `odstavceTextNahrad` a sada selže.
- Kolo `--bez-mutaci --zmenene origin/test` a porovnání sestavení. Očekávaný rozdíl je jen text
  nadpisu u zakázek s popiskem (seznam `--ocekavane`); cena beze změny.

## Odhad

A: S (asi půl dne): docxgen, nabidka.js, nabidka_proj.js, nahled_word.js, značka zámku, nápověda
u pole popisku („nahradí nadpis nad fotkou“), testy, mutace.
B: M (šablony 8× plus kód plus ověření dokumentů).

## Otázky pro J. V.

1. Varianta: **A (doporučeno)**, nebo B?
2. Délka popisku: omezit na 120 znaků (jeden řádek nad fotkou)? **Doporučeno: ano.**
3. Platí i pro PROJ, kde popisek nahradí „POHLED NA OBJEKT“ v rámečku? **Doporučeno: ano, se
   stejným pravidlem.**
4. Rychlá cesta (jde o vadu textu dokumentu), nebo běžná dávka? **Doporučeno: rychlá cesta
   `claude/rychla-863`.**
