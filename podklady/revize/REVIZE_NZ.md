# REVIZE NZ #869 — poradce Fable 3 (3. 12. 2026)

Rozsah: `d6066766..ff8f1fc4550246979bf7c4bf602c6931b2d1bdff` na `claude/nz-nabidka-zaruka`.
Podklady: `podklady/navrhy/NAVRH_NZ_2026-12-03.md`, `podklady/NAVOD_SABLONA_CN_NZ.md`,
`podklady/porovnani/ocekavane_nz_2026-12-03.txt`, rozhodnutí J. V. 3. 12. (`podklady/ROZHODNUTI_LOG.md`).
Schválený vzor (artefakt) jsem neotevíral — posuzuji proti rozhodnutím a návrhu v repu.

## Verdikt: SLOUČIT PO OPRAVÁCH

Před sloučením opravit R1. R2–R5 jsou nízké, jdou v téže dávce nebo do roadmapy.
Cena, sleva, DPH a zaokrouhlení se nemění; dotisky odeslaných nabídek jsou beze změny.

## Co jsem ověřil

- `src/test_nz_nabidka.js` 58/0.
- Porovnání `origin/test` × ff8f1fc se seznamem očekávaných: 401 kalkulací, 11 shodných, **390 očekávaných,
  0 neočekávaných**.
- Vlastní sondy nad moduly `src/` (nejsou v repu), základ d606676 proti NZ:
  - **Cena:** 96 kombinací (můstky ano/ne × sleva 0 / 3,5 % × zaokrouhlení × volba u žádné / všech / části položek ×
    CZ/EN/DE/FR, ruční položky ve všech sekcích včetně Lakování a Spojovacího materiálu, kurz 24,37). Symboly
    `CENA_PRED_SLEVOU`, `SLEVA_KC`, `CENA_BEZ_DPH`, `DPH_KC`, `CENA_S_DPH` shodné se základem ve všech 96. Liší se jen
    `CENA_SACHTA_BEZ_DPH`, `CENA_MUSTKY_BEZ_DPH`, `CENA_BEZ_DPH_SACHTA`, `CENA_BEZ_DPH_CELKEM` a klony řádků ceny.
    S volbou „samostatně“ u všech položek jsou symboly i řádky Wordu totožné se základem. Krycí list a data SoD
    shodné ve všech 96.
  - **Víc šachet:** zápis do řádku u své šachty, položka sekce Režie zůstane vlastním řádkem, každý text jednou.
    Cenu u víc šachet jsem proti základu sondou neporovnal (sonda na základu spadla); opírám se o test dávky
    („volba nic nemění“) a o porovnání sestavení, kde pole ceny není v seznamu očekávaných u žádného případu.
  - **Dotisk:** nabídka odeslaná před NZ (se značkou `txTisk` i bez ní), CZ a EN, bez šablony a se symboly v18, v19,
    v20: symboly, řádky Wordu, oba online tisky i data SoD **totožné se základem**. U v20 přibudou jen
    `NAB_ZARUKA_KAP` = prázdné a `NAB_CISLO_PREDANI` = „VI.“ — podle návodu.
  - **Šablony:** v18 záruka v kapitole V., v19 řádek `NAB_ZARUKA`, v20 kapitola a „VII.“; prázdná záruka → „VI.“.
  - **Server:** `cenaSamostatne` jiného typu než bool a `radekTs` jiného tvaru (objekt, mezera, `__proto__`,
    41 znaků) → nález typu; neznámé id řádku projde a tisk ho ignoruje. Import zakázky obě volby zachová.
    Zamčené variantě volby změnit nejde (`zamekDataPorovnani` porovnává celé zadání).
- 390 očekávaných rozdílů: pole jsou jen `ph-*`, `radky-*`, `docx*`, `nahled-np-*/cena` (120 případů s ruční
  položkou) a `nahled-np-*/nadpis:VI…/VII…`, `ramecek:-*` (kapitola). Čtyři fixtury „odeslaná“ v seznamu jsou
  jejich NEZAMČENÉ varianty; zamčené jsou shodné.
- Celé kolo a mutace jsem nepouštěl.

## Nálezy

### R1 — střední — položka zapsaná do řádku, který se u šachty netiskne, z nabídky zmizí

Místo: `src/rucni_polozky.js` `rpRozdelDoRadku` (rozhoduje jen podle šablony a sekce), `src/nabidka.js:349`
(`TS_MUSTKY: mSk ? '' : …`), `src/nabidka.js:287–290` (šachta bez opláštění: `TS_OPL_BLOK` = prázdné,
`TS_TYP_OPLASTENI` = „bez opláštění“).

Scénáře (sonda, Word i oba online tisky):
- Ruční položka sekce Volitelné, „zapsat do řádku“ **MŮSTKY MEZI BUDOVOU A OCK** (řádek Doplňkových konstrukcí),
  zakázka se skladebnými můstky → řádek se netiskne, text položky 0×, název položky 0×.
- Šachta bez opláštění, položka sekce Opláštění do řádku TYP OPLÁŠTĚNÍ nebo NAPOJENÍ ŠACHETNÍCH DVEŘÍ (a dalších
  řádků bloku) → 0×.
Položka je v ceně šachty, ale v technické specifikaci o ní není nic a nikde se neukáže varování. Rozhodnutí J. V.
(bod 2) chce položku ve specifikaci právě jednou.

Návrh opravy: řádek, který se u dané šachty netiskne, brát jako „nelze“ → vlastní řádek (stejně jako řádek, který
šablona nemá). Nejjistější je kontrola po sestavení symbolů: když hodnota cílového symbolu text položky neobsahuje,
vrátit položku do `vlastni`. V UI nabízet jen řádky, které se tisknou. Test: všechny řádky `RP_RADKY_TS` ×
(skladebné můstky, bez opláštění) — text položky v dokumentu právě jednou.

### R2 — nízká — řádek MATERIÁL OPLÁŠTĚNÍ: text položky je v dokumentu dvakrát

Místo: `src/nabidka.js:394–401` (`OPLASTENI_VETA` čte `ts('materialOplasteni')` už s připsaným textem položky).
Kompletní náhled podkladů a Word se symbolem `OPLASTENI_VETA` vytisknou text v řádku i ve větě
„Opláštění šachty: …; 2 ks, text.“ Návrh: větu skládat ze základu řádku bez ručních položek.

### R3 — nízká — kontrola před tiskem nepozná položku, která do řádku nepůjde (nezkoušeno, čtením)

Místo: `src/kontroly.js:960–967`. Položka s `radekTs`, jejíž symbol šablona má, se z kontroly kotvy vyřadí. U víc
šachet (sekce Režie) a u Můstků bez skladebné sekce ale dostane vlastní řádek; chybí-li v šabloně kotva sekce,
kontrola neupozorní. Návrh: kontrolu postavit na `rpRozdelDoRadku(...).vlastni` se stejnými volbami jako tisk.

### R4 — nízká — cizojazyčný online tisk: nejednotná dvojtečka u nadpisů kapitol

Kompletní náhled podkladů EN/DE/FR: „V. INSTALLATION SCHEDULE“, ale „VI. WARRANTY:“ a „VII. HANDOVER OF COMPLETE
INSTALLATION:“. Kompletní náhled a tisk: „VI. WARRANTY“, ale „VII. HANDOVER OF COMPLETE INSTALLATION:“ (FR „ :“).
Před NZ byla VI. bez dvojtečky. Česky je to jednotné. Místo: `src/nahled_word.js` (`kapZaruka`, `kapPredaniNz`),
`src/nabidka.js` (`P('PŘEDÁNÍ DÍLA')`). Návrh: sjednotit s ostatními nadpisy jazyka.

### R5 — nízká — nástroj porovnání nevidí kapitolu v tisku „Kompletní náhled a tisk“

Místo: `nastroje/porovnani_sada.js:172` — `nabidkaNahledSekce` se volá bez `volby` (`nzZaruka`, `tx`), aplikace je
předává (`src/ui/zakazka_ui.js:1035`). „nahled-cz/en = SHODA“ v hlavičce seznamu proto o tomto tisku nic neříká.
Hlavička seznamu taky jmenuje tři symboly; u položky Můstků se mění i `CENA_MUSTKY_BEZ_DPH`. Návrh: doplnit volby
do nástroje (svěřené rozhodnutí) a opravit komentář.

## Překlady EN / DE / FR — bez výhrad

| | EN | DE | FR |
|---|---|---|---|
| nadpis | VI. WARRANTY | VI. GEWÄHRLEISTUNG | VI. GARANTIE |
| věta | Warranty on the work: 60 months from the handover and acceptance of the work. | Gewährleistung für das Werk: 60 Monate ab Übergabe und Abnahme des Werks. | Garantie de l’ouvrage : 60 mois à compter de la remise et de la réception de l’ouvrage. |

Znění je věcně i jazykově v pořádku a drží se dosavadního slovníku (Záruka = Warranty / Gewährleistung / Garantie).
Jednotné číslo funguje (1 month / 1 Monat / 1 mois). Kód má „from the handover“, návrh „from handover“ — obojí
je správně, nechat kód. Hesla ve skupině `SLOVNIK_PRIDANA_HESLA` nezpůsobí hlášku změněného slovníku u dotisku.

## Otázky návrhu O1–O3

- O1 (položka Můstků v řádku MŮSTKY): souhlasím s doporučením; součet sedí.
- O2 (číslo kapitoly při prázdné záruce ve v20): kód už číslo dosazuje symbolem `NAB_CISLO_PREDANI`, vyřešeno.
- O3 (předvyplněný řádek: připojit po „; “): souhlasím.

## Poznámky

- I1 (stav před NZ): záruka „0“ v krycím listu se tiskne jako „0 měsíců“ — dřív „Záruka: 0 měsíců“, teď celá
  kapitola. Zvážit, zda 0 nebrat jako prázdnou.
- I2: šablona se symbolem `NAB_ZARUKA_KAP`, ale bez `NAB_CISLO_PREDANI`, vytiskne dvě kapitoly „VI.“ — hlídá to
  jen krok 2 návodu (přibyly 4 symboly).
- I3: červené sady `test_mutace` / `test_mutace_mapa` z hlášení dávky jsou vada nástroje kola
  (`KNG_MUTACE_ZMENENE`); `test_mutace_mapa` opravuje KLP2, `test_mutace` zůstává koordinaci.

## Kvalita testů

`test_nz_nabidka.js` má pojistku (na d606676 selže), kontroluje součty na haléř, výskyt textu „právě jednou“,
tři verze šablony a dotisk. Chybí scénáře R1 (netištěný řádek) a R2 (věta o opláštění).
