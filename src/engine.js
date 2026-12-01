/* Autor programu Jaroslav Vendl (2026) */
/* ============================================================
 * KALKULÁK – výpočetní jádro (přepis Excel šablony do JS)
 * Zdroj: Kalkulace montované OCK (VZOR v1.00 + aktualizace v22.7.1)
 * fixes=false  -> "kompatibilní režim": počítá 1:1 jako Excel (vč. chyb)
 * fixes=true   -> opravené logické chyby (viz README/dokumentace)
 * ============================================================ */

const CEIL = (x, m) => Math.ceil(x / m - 1e-9) * m;

/* Odstup lešení U-dokola od šachty [m] — nález V2, rozhodnutí J. V. 14. 9. 2026:
 * „pracuje se s odstupem 0,25 m (novější předloha 01/2026)". Jediné místo, kde
 * se ta hodnota vyskytuje; platí pro Model 1 i Model 2. */
const LESENI_ODSTUP_M = 0.25;

// Konstanty spojů plechů (VZORCE řádky 44–52, sloupce O–T)
const SPOJE = {
  zadniRoh:      { int: { ks: 1, kg: 1.38,   m2: 0.059 },  ext: { ks: 4, kg: 3.732,  m2: 0.202 } },
  celni:         { int: { ks: 1, kg: 0.467,  m2: 0.0225 }, ext: { ks: 3, kg: 1.419,  m2: 0.07654 } },
  predsazene:    { int: { ks: 1, kg: 0.4777, m2: 0.027 },  ext: { ks: 1, kg: 0.4777, m2: 0.027 } },
  portPricniky:  { int: { ks: 1, kg: 0.38,   m2: 0.0167 }, ext: { ks: 2, kg: 0.125,  m2: 0.011968 } },
  sloupkyPortalu:{ int: { ks: 1, kg: 0.514,  m2: 0.0478 }, ext: { ks: 2, kg: 0.514,  m2: 0.0478 } },
  spodniRamRoh:  { int: { ks: 1, kg: 3.725,  m2: 0 },      ext: { ks: 3, kg: 12.025, m2: 0.49575 } },
  kotveni:       { int: { ks: 4, kg: 2.422,  m2: 0.172 },  ext: { ks: 4, kg: 3.12,   m2: 0.1704 } },
};

/* PRÁZDNÝ CENÍK – ve zdrojovém kódu nejsou žádné ceny, ani ukázkové.
 *
 * Skutečné nákupní ceny, sazby a marže jsou obchodní tajemství a ve
 * zdrojovém kódu nemají co dělat – ten se zálohuje na GitHub a jednou
 * poběží na serveru. Bydlí proto ve `_program.json` ve složce `_DB`, kde
 * má každá jejich změna datum, autora a zdůvodnění (viz program.js).
 * Aplikace si je odtud načte při spuštění a `progPouzij()` jimi obsah
 * tohoto objektu NA MÍSTĚ přepíše.
 *
 * Do 30. 7. 2026 tady ležel ukázkový ceník s kulatými čísly, aby se dala
 * aplikace předvést i bez připojené složky. Zadání z 30. 7. 2026 to ruší:
 *
 *   „Ukázkový ceník z aplikace prostě vymaž. S tím nabídka ven jít nesmí
 *    za žádnou cenu. Buď se z databáze natáhne ostrý ceník, anebo svítí
 *    všude nuly a není z čeho počítat."
 *
 * Důvod je obchodní, ne technický: dokud v sestavení leželo cokoli, co
 * se tvářilo jako ceník, existovala cesta, jak poslat zákazníkovi nabídku
 * spočítanou z vymyšlených čísel. Červený pruh na to upozorňoval, ale
 * upozornění se dá přehlédnout – nula se přehlédnout nedá.
 *
 * Zůstává jen STRUKTURA: seznam klíčů, které ceník musí obsahovat, aby
 * výpočet nespadl na `undefined` a aby bylo podle čeho poznat, co ještě
 * v načteném ceníku chybí. Všechny peněžní hodnoty jsou 0.
 *
 * Výjimky z nulování, ať nepřekvapí:
 *  - `dph` – zákonná sazba, ne naše cena. Nula by tiše vyrobila dokument
 *    se špatnou daní; nechat platnou sazbu je bezpečnější než nulu.
 *  - `lak.rezim` – přepínač způsobu lakování, ne částka.
 *  - `skloBokyNazev` / `skloCelniNazev` – názvy výrobku, prázdný řetězec.
 *
 * `ukazkove: true` zůstává jako značka „tohle nejsou ostré ceny" (jméno
 * klíče se nemění, aby na něj navázaná mašinérie fungovala beze změny),
 * `prazdny: true` k ní přidává „a navíc jsou samé nuly", aby hlášky mohly
 * říct pravdu: ceník není nahraný, není z čeho počítat. Obě zmizí samy –
 * konfigNahradVMiste() nahrazuje celý obsah objektu a skutečný ceník ze
 * složky tyhle klíče nemá. Zveřejnění ceníku (progZverejni) je ze zápisu
 * odstraňuje – uložit ceník do složky je vědomé prohlášení, že ceny jsou
 * skutečné.
 *
 * Testy si čísla berou ze `zkusebni_cenik.js`, který není v seznamu CORE
 * v `build.py`, takže do `dist/*.html` nevede žádná cesta. */
const DEFAULT_CENIK = {  // HODNOTY VYNULOVÁNY pro GitHub (pripravit_github.py) – reálný ceník je jen v lokální záloze
  ukazkove: true,
  prazdny: true,
  marze: 0, dph: 0.12,            // dph = zákonná sazba, ne naše cena
  /* Kurz EUR (#155, 19. 8. 2026): přepočet cen pro dokumenty v jiné než
   * české mutaci. 0 = nenastaveno → cizojazyčný tisk se zastaví (ceny se
   * nevymýšlejí). Do výpočtu nevstupuje — kalkulace je vždy v Kč. */
  kurzEurKc: 0,
  profilasKgKc: 0,                // Kč/kg profily
  powertechExt: 0, powertechInt: 0, // Kč/kg plechy
  montazniNosnik: 0, lemovaniKgKc: 0,
  oplechPracKc: 0, nytKc: 0, spodniRamKc: 0, cilkoKc: 0,
  mustekKc: 0,                   // Můstek vč. zábradlí – materiál, Kč/bm délky při ref. šířce (#354; do 26. 10. 2026 Kč/ks vč. montáže)
  /* Můstky podle rozměru (#354, schváleno J. V. 26. 10. 2026) — viz
   * mustkyCenikNovy(). Nula = starý ceník, počítá se paušálem za kus. */
  mustekRefSirkaMm: 0, mustekMontazHodKc: 0,
  mustekMontazZakladHod: 0, mustekMontazBmHod: 0, mustekMontazMinHod: 0,
  /* Skladebný model můstků (#560, A-Q6) — jen jména, sazby v ceníku na
   * serveru (#548). Nula u nosné konstrukce = starý tvar (vzorec #354). */
  mustekRamBmKc: 0, mustekPodlahaPlechM2Kc: 0, mustekPodlahaPororostM2Kc: 0, mustekPodlahaVanaM2Kc: 0,
  mustekZabradliKovBmKc: 0, mustekZabradliSkloBmKc: 0,
  mustekKotveniDeskaKc: 0, mustekKotveniSloupKc: 0, mustekKotveniKonzolaKc: 0,
  mustekZabradliSkloMontazHodBm: 0,
  montazHodKc: 0, vetraciMrizkaKc: 0, transportKc: 0,
  zastreseniM2Kc: 0, oplechFasadaBmKc: 0,
  skloBokyKc: 0,  skloBokyNazev: '',
  skloCelniKc: 0, skloCelniNazev: '',
  skloVsg442Kc: 0,               // VSG 4.4.2 — interiérová šachta na terče (9. 9. 2026)
  cetrisKc: 0,                   // Cetris — neprůhledné opláštění stěny (17. 9. 2026)
  /* Dodatkové texty k položkám (#267, 18. 9. 2026): cesta do ceníku → věta
   * do cenové nabídky. Prázdná mapa schválně — nic se nepředvyplňuje, dokud
   * si firma texty nenapíše. Není to sazba, takže do porovnání cen nevstupuje;
   * otisk verze ji naopak nese, jinak by oprava překlepu nešla zveřejnit. */
  popisy: {},
  praceOplasteniKc: 0, plastKotvyKc: 0, tmeleniKc: 0,
  striskaDvurKc: 0, cestovniKc: 0, cisteniKc: 0,
  /* leseniFix (11. 8. 2026) — JEDINÝ zdroj fixní části lešení. Do té doby
   * měla každá varianta lešení vlastní fixní klíč (vnitřní / vnější / hlava
   * šachty) a v předloze se tytéž řádky lišily: vnitřní 18 000 ve volitelných,
   * ale 15 000 v příplatcích, hlava šachty 0 a 5 000. Rozhodnutí uživatele:
   * jedna cena (18 000 Kč) a jedno místo, kde se mění. */
  prechodoveKgKc: 0, leseniVnitrniKc: 0, leseniFix: 0,
  leseniVnejsiKc: 0, hakyKc: 0, zabradliKc: 0, soklBmKc: 0,
  sken3dKc: 0, vystupZamereniKc: 0, engineeringKc: 0,
  projekceHodKc: 0, statikaKc: 0, statikaHod: 0, statikaOplHod: 0, statikaOplKc: 0, rezieKancelareKc: 0,
  /* Projekce navíc při zasklení mezi příčníky (9. 9. 2026). V repozitáři je
   * jako každá jiná ceníková hodnota NULA — skutečný ceník sem dosadí své
   * číslo. Prázdná hodnota znamená „výchozí 4 hodiny" (viz vypocet), takže
   * ceník, který položku ještě nemá, počítá stejně jako po jejím vyplnění. */
  zaskleniListyProjHod: 0,
  stavbyvedouciHod: 0, stavbyvedouciKc: 0,
  prekladyKc: 0,                  // překlady CZ→DE, jen zahraniční zakázky (#181)
  atypPrirazka: 0,                // ATYP: přirážka k nákladu režie (viz zadání #22)
  zamecnikAtypKc: 0,              // ATYP: sazba za atypickou zámečnickou práci (#7) – viz Z.zamecnikAtypKc
  /* Co zaškrtnutí ATYP předvyplní do zadání, a s čím začíná nová zakázka
   * (31. 8. 2026). Do teď byla tahle čísla napsaná v kódu — v atypPrepni()
   * a v DEFAULT_ZADANI —, takže je firma nemohla změnit bez nového
   * sestavení. Teď jsou v ceníku, kde se dají zadat a zveřejnit.
   * Výpočtu se netýkají: pracuje se zadáním zakázky, ne s nimi. */
  atypMontazPct: 0, atypProjekcePct: 0, atypZamecnikKc: null,
  atypRezervaZakladPct: 0, atypRezervaPriplatkyPct: 0,
  vychMontazZakladHod: 0, vychProjekceZakladHod: 0,
  vychOplechOstatniKg: 0, vychOplechOstatniHod: 0,
  /* Předvolby sazeb DPH (1. 9. 2026). Sazba zakázky je `dph` o kus výš —
   * tohle je jen nabídka v hlavičce. Nula = nenastaveno, platí zákonná
   * sazba ze sestavení (viz dphPredvolby v ui/common.js). */
  dphZakladni: 0.21, dphSnizena: 0.12, dphNulova: 0,
  spojovaci: { riplockM10: 0, riplockM8: 0, nordlock: 0, nytM10: 0, nytM8: 0,
               nytM6: 0, tSrouby: 0, sroubM10: 0, sroubM8: 0, sroubM6: 0,
               zavitTyc: 0, chemKotva: 0 },
  lak: { rezim: 'tomas',          // rezim = přepínač, ne částka
         lakovnaProfilBm: 0, lakovnaListaBm: 0, lakovnaM2: 0,
         tomasProfilM2: 0, tomasListaBm: 0, tomasPlechKs: 0, tomasOplechM2: 0, tomasTercKs: 0 },
  priplatky: { vsgFolieM2: 0, sknM2: 0, medStrechaM2: 0,
               ventilatorKc: 0, zabranyDvereKc: 0, madlaBmKc: 0,
               leseniHlavaKc: 0, montazDveriKc: 0, prechMontKc: 0,
               /* Osm příplatků z excelové předlohy (rozhodnutí J. V. 1. 9. 2026:
                * „zaveď je všechny, tak jak jsou"). V Excelu jsou to nabídkové
                * položky za akci — množství 1, cena z ceníku; obchodník
                * množství i cenu v zakázce přepíše. Žádný vzorec nad rozměry
                * šachty za nimi NENÍ; kdyby některá měla počítat m² nebo bm,
                * doplní se, až bude jasné z čeho. */
               zabranyPadKc: 0, demontazOhrazeniKc: 0, malbaSchodnicKc: 0,
               naterOhrazeniKc: 0, naterOkopovychKc: 0, prosklenaStenaKc: 0,
               demontazVytahuKc: 0, destovySvodKc: 0 },
  /* Příznak „cena dle nabídky" (S13, 16. 10. 2026, viz cenik.js): předvyplněn
   * u osmi nabídkových položek za akci. Starý ceník bez mapy = nezaškrtnuto
   * (proto 'dleNabidky' v CENIK_NEDOPLNOVAT). */
  dleNabidky: { 'C.priplatky.zabranyPadKc': true, 'C.priplatky.demontazOhrazeniKc': true,
    'C.priplatky.malbaSchodnicKc': true, 'C.priplatky.naterOhrazeniKc': true,
    'C.priplatky.naterOkopovychKc': true, 'C.priplatky.prosklenaStenaKc': true,
    'C.priplatky.demontazVytahuKc': true, 'C.priplatky.destovySvodKc': true },
};

/* VÝCHOZÍ DIMENZE PROFILŮ PODLE TYPU ŠACHTY (9. 9. 2026, zadání J. V.
 * v sešitu „Vychozi_nastaveni_spec_sachty_a_hlavicky.xlsx": „nastav výchozí
 * nastavení profilů a zasklení pro interiérovou a exteriérovou šachtu — po
 * vybrání typu šachty").
 *
 * Interiérová šachta nenese vítr ani sníh a stojí uvnitř budovy, takže
 * vystačí se subtilnějšími profily; exteriérová sada zůstává tím, čím byla
 * dosud (proto se DEFAULT_ZADANI nemění ani o milimetr). Lemování je
 * u interiérové vedené taky, ale do výpočtu nevstupuje — položka
 * „PROFILY - LEMOVÁNÍ ŠACHTY (EXT)" se skládá jen u exteriérové, a obrazovka
 * proto u interiérové ukazuje místo dimenzí pomlčku. */
const PROFILY_VYCHOZI = {
  'exteriérová': {
    sloupek:       { dim: '80x80', tl: 4 },
    precnikBok:    { dim: '80x80', tl: 3 },
    sloupekPortal: { dim: '40x40', tl: 3 },
    precnikPortal: { dim: '80x40', tl: 3 },
    spojka:        { dim: '70x70', tl: 3 },
    lemovani:      { dim: '60x30', tl: 2 },
  },
  'interiérová': {
    sloupek:       { dim: '80x40', tl: 4 },
    precnikBok:    { dim: '80x40', tl: 3 },
    sloupekPortal: { dim: '40x40', tl: 3 },
    precnikPortal: { dim: '80x40', tl: 3 },
    spojka:        { dim: '70x30', tl: 3 },
    lemovani:      { dim: '60x30', tl: 2 },
  },
};

/* PRŮCHOZÍ ŠACHTA: NÁSTUPIŠTĚ A / C A POČET PATER (9. 9. 2026, zadání J. V.).
 *
 * Průchozí šachta má nástupiště na dvou stranách — A je čelní stěna, C zadní.
 * Celkový počet nástupišť se z nich pak dopočítává a ručně se nezadává; jinak
 * by v zakázce byla dvě čísla o téže věci a jedno z nich by se dřív nebo
 * později rozešlo s druhým.
 *
 * Počet PATER je samostatný údaj, protože u průchozí šachty už není roven
 * počtu nástupišť (jedno patro může mít dvě). Slouží k výšce podlaží.
 *
 * Obě funkce mají fallback na dnešní chování: bez zaškrtnuté průchozí šachty
 * (a u všech starších zakázek) platí „nástupiště = patra" přesně jako dosud. */
function nastupisteCelkem(z) {
  const zd = z || {};
  if (!zd.pruchoziSachta) return +zd.nastupiste || 0;
  return (+zd.nastupisteA || 0) + (+zd.nastupisteC || 0);
}
function patraProVypocet(z) {
  const zd = z || {};
  if (!zd.pruchoziSachta) return +zd.nastupiste || 0;
  return +zd.patra || 0;
}

/* ZASKLENÍ PODLE TYPU ŠACHTY (9. 9. 2026, zadání J. V. v sešitu
 * „Vychozi_nastaveni_spec_sachty_a_hlavicky.xlsx", výklad potvrzen týž den).
 *
 * Exteriérová šachta stojí venku, takže boky a záda drží dvojsklo kvůli
 * tepelné izolaci a čelní stěna je z VSG 4.4.1 — tak to bylo dosud a nemění
 * se. Interiérová šachta uvnitř budovy dvojsklo nepotřebuje: obě plochy jsou
 * z téhož VSG, a to podle způsobu zasklení — na terče 4.4.2, mezi příčníky
 * 4.4.1.
 *
 * Vrací pro každou plochu NÁZEV ŘÁDKU, sazbu a cestu do ceníku. Název je
 * součástí návratu schválně: ruční přepisy množství, přejmenování i seznam
 * vyřazených položek se v tomhle jádře klíčují právě názvem řádku, takže
 * migrace starších zakázek (skloMigraceNazvu) musí umět spočítat týž název
 * jako výpočet. Jedna funkce, jedna pravda.
 *
 * Chybí-li v ceníku sazba pro 4.4.2 (starší ceníky ji nemají), počítá se
 * cenou 4.4.1 — nabídka tak nespadne na nulu a v ceníku je vidět, co doplnit. */
/* TYPY OPLÁŠTĚNÍ PRO REŽIM PO STĚNÁCH (#268, 18. 9. 2026).
 *
 * Typ JE ceníková cesta — díky tomu se sazba nehledá v žádné druhé tabulce
 * a nové sklo v ceníku se ve výběru objeví samo. Dvě výjimky nemají cestu:
 * „bez" (dodá stavba, nepočítá se nikam) a „jiné" (název i náklad zadá
 * obchodník ručně). Kontrola standardu materiál stěn nehodnotí — režim po
 * stěnách je od 30. 9. 2026 sám o sobě standard (rozhodnutí J. V., viz
 * standard_ock.js); do té doby byl atyp celý.
 *
 * `kde` říká, kde se typ nabízí — pravidla interiér/exteriér jsou táž jako
 * u `skloVolba()`. Cetris a „jiné" jsou vždy. */
const OPLASTENI_TYPY = [
  { id: 'C.skloBokyKc', nazev: 'Izolační dvojsklo', kde: 'ext' },   // do 26. 10. 2026 „Dvojsklo (boky + záda)" (#517)
  { id: 'C.skloCelniKc', nazev: 'Sklo VSG 4.4.1', kde: 'vse' },
  { id: 'C.skloVsg442Kc', nazev: 'Sklo VSG 4.4.2', kde: 'int' },
  { id: 'C.cetrisKc', nazev: 'Cetris', kde: 'vse' },
  /* Popisek do 19. 11. 2026 „bez — dodá stavba" (D2, rozhodnutí J. V.).
   * Klíč `bez` se nemění — nese ho každá uložená zakázka. */
  { id: 'bez', nazev: 'bez opláštění', kde: 'vse' },
  { id: 'jine', nazev: 'jiné', kde: 'vse' },
];
function oplasteniTypy(ext) {
  return OPLASTENI_TYPY.filter(t => t.kde === 'vse' || t.kde === (ext ? 'ext' : 'int'));
}

/* VÝCHOZÍ TYP STĚNY = to, co by na ní bylo ve standardním režimu.
 *
 * Čelní stěna (A) nese světlíky a dveře, takže se u ní sklo volí jinak než
 * u boků a zad — rozhoduje o tom `skloVolba` podle typu šachty a způsobu
 * zasklení. Pravidlo stojí tady, na jednom místě, protože ho potřebuje
 * VÝPOČET (když stěna v zadání ještě není) i OBRAZOVKA (když se režim po
 * stěnách zapíná a stěny se zakládají). Dvě kopie by se rozešly a zapnutí
 * režimu by pak hnulo cenou — přesně to, co se u #268 slíbilo, že nenastane. */
function oplasteniVychoziTyp(z, c, stena) {
  const r = skloVolba(z, c);
  return (stena === 'A' ? r.celni.cesta : r.boky.cesta);
}

const OPLASTENI_STENY = ['A', 'B', 'C', 'D'];

/* PÁSY STĚNY S MEZEMI PO OŘEZU (B178, 17. 10. 2026) — jediné pravidlo pro
 * výpočet (vypocet → oplPasyStenyMeze) i obsah cenové výjimky (vyjimky.js).
 * `steny` = zadani.oplasteni.steny, `vyska` = horní hrana stěny (zdvih +
 * přejezd), `vychoziTyp(k)` = typ prázdné stěny. Pásy zdola nahoru; poslední
 * (`doM: null`) sahá až k horní hraně, ostatní se ořežou na [dolní, vyska].
 * Pás nulové výšky vypadne. `i` = pořadí pásu v zadání. Dvě kopie téhož
 * ořezu by se rozešly a schválený pás by šel roztáhnout (B178). */
function oplasteniPasyMeze(steny, k, vyska, vychoziTyp) {
  const st = (steny && typeof steny === 'object' ? steny : {})[k] || null;
  const odM = st ? (+st.odM || 0) : 0;
  /* Pásy zdola nahoru; poslední má `doM: null` = až nahoru. Rozhraní je
   * vypisuje odshora, ale ukládají se takhle — v tomhle pořadí nejde
   * zapsat překryv ani mezeru. */
  const pasy = (st && Array.isArray(st.pasy) && st.pasy.length)
    ? st.pasy : [{ typ: vychoziTyp(k), doM: null }];
  const out = [];
  let dolni = odM;                     // záporné = do prohlubně
  pasy.forEach((p0, i) => {
    const p = p0 || {};
    const posledni = (i === pasy.length - 1);
    /* Dělicí výška platí, jak ji obchodník napsal (rozhodnutí J. V.):
     * nezaokrouhluje se na rozteč příčníků. Jen se nepustí pod předchozí
     * pás a nad horní hranu — jinak by pás vyšel záporně. */
    const horni = posledni ? vyska
      : Math.min(Math.max(+p.doM || 0, dolni), vyska);
    if (horni <= dolni) { dolni = horni; return; }
    /* Typ pásu jen z číselníku (B70, hloubkový test 24. 9. 2026): typ je
     * zároveň cesta k sazbě v ceníku (`cenaPath`) a ta jde do obsluhy
     * v obrazovce. Neznámý typ z ručně upravené zakázky se nahradí
     * výchozím typem stěny — nic jiného než číselník nemá smysl. */
    const typOk = OPLASTENI_TYPY.some(t => t.id === p.typ);
    out.push({ stena: k, i, typ: typOk ? p.typ : vychoziTyp(k),
      nazev: p.nazev || '', naklad: p.naklad, odM: dolni, doM: horni });
    dolni = horni;
  });
  return out;
}

/* Čtyři stěny v takovém stavu, v JAKÉM JE ŠACHTA DNES: každá celá, z toho
 * materiálu, který by na ní byl ve standardním režimu.
 *
 * Bydlí to v jádru, ne v obrazovce, schválně. Dávka #268 slíbila, že
 * ZAPNUTÍ REŽIMU BEZE ZMĚNY ZADÁNÍ NEHNE CENOU ANI O HALÉŘ — a ten slib drží
 * jedině tehdy, když stěny zakládá tentýž kód, jehož se výpočet drží, když
 * je v zadání nenajde. Kdyby si je skládala obrazovka po svém, rozešlo by se
 * to při první změně pravidel a poznalo by se to až na ceně. Takhle se to dá
 * otestovat v Node, bez prohlížeče. */
function oplasteniStenyVychozi(z, c) {
  const out = {};
  OPLASTENI_STENY.forEach(k => {
    out[k] = { odM: 0, pasy: [{ typ: oplasteniVychoziTyp(z, c, k), doM: null }] };
  });
  return out;
}
/* PROSKLÍT I PROHLUBEŇ (P2 / K19-N104, rozhodnutí J. V. 2. 10. 2026).
 *
 * Prosklená prohlubeň jde jen po stěnách: „Opláštění začíná" (`odM`) se
 * zápornou hodnotou sahá do prohlubně. Obchodník ji musel u každé ze čtyř
 * stěn napsat zvlášť. Zkratka nastaví všem stěnám `odM = −prohlubeň`
 * (a ze standardu přepne na po stěnách s výchozími typy stěn). Jádro počítá
 * dál dnešní cestou po stěnách — výpočet se nemění, Model 1 taky ne.
 *
 * Stav se NEUKLÁDÁ jako příznak, ODVOZUJE se z dolních mezí (stejně jako
 * „po celé výšce" v obrazovce): příznak by se s pásy dřív nebo později
 * rozešel. Zaškrtnuto = po stěnách a všechny čtyři stěny začínají přesně
 * v −prohlubeň. */
const OPL_PROHLUBEN_TOL = 1e-9;
function oplasteniProhlubenVse(z) {
  const zz = z || {}, o = zz.oplasteni || {};
  const hl = +zz.prohluben || 0;
  if (o.rezim !== 'poStenach' || !(hl > 0) || !o.steny || typeof o.steny !== 'object') return false;
  return OPLASTENI_STENY.every(k => {
    const st = o.steny[k];
    return !!st && typeof st === 'object' && Math.abs((+st.odM || 0) + hl) < OPL_PROHLUBEN_TOL;
  });
}
/* Zapnout: po stěnách, chybějící stěny z výchozí podoby (jádro, ne
 * obrazovka — viz oplasteniStenyVychozi), všem `odM = −prohlubeň`.
 * Vypnout: stěnám, které začínají v −prohlubeň, vrátí 0; ruční jiné meze
 * a rozdělení na pásy zůstávají, režim po stěnách taky. */
function oplasteniProhlubenNastav(z, c, ano) {
  if (!z || typeof z !== 'object') return z;
  const hl = +z.prohluben || 0;
  if (!z.oplasteni || typeof z.oplasteni !== 'object') z.oplasteni = { rezim: 'standard', steny: null };
  const o = z.oplasteni;
  if (ano) {
    o.rezim = 'poStenach';
    const vych = oplasteniStenyVychozi(z, c);
    if (!o.steny || typeof o.steny !== 'object') o.steny = {};
    OPLASTENI_STENY.forEach(k => {
      const st = o.steny[k];
      if (!st || typeof st !== 'object' || !Array.isArray(st.pasy) || !st.pasy.length) o.steny[k] = vych[k];
      o.steny[k].odM = hl > 0 ? -hl : 0;
    });
  } else if (o.steny && typeof o.steny === 'object') {
    OPLASTENI_STENY.forEach(k => {
      const st = o.steny[k];
      if (st && typeof st === 'object' && hl > 0 && Math.abs((+st.odM || 0) + hl) < OPL_PROHLUBEN_TOL) st.odM = 0;
    });
  }
  return z;
}
/* Změna hloubky prohlubně: když zkratka platila (všechny stěny v −stará),
 * posune meze na −nová. Jinak se nesahá na nic — ruční meze patří
 * obchodníkovi. Vrací true, když se něco posunulo. */
function oplasteniProhlubenSleduj(z, stara) {
  if (!z || !z.oplasteni || z.oplasteni.rezim !== 'poStenach') return false;
  const hlStara = +stara || 0, hl = +z.prohluben || 0;
  if (!(hlStara > 0) || Math.abs(hl - hlStara) < OPL_PROHLUBEN_TOL) return false;
  if (!oplasteniProhlubenVse(Object.assign({}, z, { prohluben: hlStara }))) return false;
  OPLASTENI_STENY.forEach(k => { z.oplasteni.steny[k].odM = hl > 0 ? -hl : 0; });
  return true;
}
/* ŠACHTA BEZ OPLÁŠTĚNÍ (BO #837, J. V. 30. 11. 2026; podoba dat B a Z1–Z6
 * poradce Fable).
 *
 * Třetí volba „Opláštění" vedle „jednotné" a „po stěnách A–D". V datech je to
 * dnešní „po stěnách" se všemi stěnami „bez" a světlíky „bez" — PLUS příznak
 * `oplasteni.bez = true`. Příznak je JEN STAV ROZHRANÍ: výpočet ani žádný
 * dokument ho nečtou (vypocet ho nikde nepoužívá); cena a texty plynou dál ze
 * stěn a světlíků, takže i starší verze aplikace nacení přesně totéž
 * (K58-I2 / #775, #800, #815 beze změny).
 *
 * Původní rozdělení stěn a volby světlíků se při zapnutí uschovají
 * (`stenyPred`, `svetlikyPred`) a při návratu na jinou volbu vrátí a smažou.
 * Úschovu nic jiného nečte.
 *
 * NESOULAD SE NEODMÍTÁ (Z2): starší karta prohlížeče příznak nezná a může
 * uložit změněné stěny nebo světlíky. Příznak proto platí, jen když sedí
 * (oplasteniBezPlati); jinak je to obyčejné „po stěnách" a příznak
 * s úschovou se při otevření zakázky zahodí (oplasteniBezSrovnej). */
const OPL_BEZ_SVETLIKY_KLICE = ['nadDvermi', 'svetlikNadDvermi', 'bokyDveri', 'svetlikyBoky', 'bokyVypln',
  'svetlikyBokyKs', 'svetlikyBokySirkaMm'];
function oplasteniBezStenySedi(steny) {
  if (!steny || typeof steny !== 'object' || Array.isArray(steny)) return false;
  return OPLASTENI_STENY.every(k => {
    const st = steny[k];
    return !!st && typeof st === 'object' && Array.isArray(st.pasy) && st.pasy.length > 0
      && st.pasy.every(p => !!p && typeof p === 'object' && p.typ === 'bez');
  });
}
function oplasteniBezPlati(z) {
  const o = z && z.oplasteni;
  if (!o || typeof o !== 'object' || o.bez !== true || o.rezim !== 'poStenach') return false;
  return oplasteniBezStenySedi(o.steny) && nadDvermiVypln(z) === 'bez' && bokyVypln(z) === 'bez';
}
/* Volba v rozbalovacím seznamu: 'standard' | 'poStenach' | 'bez'. */
function oplasteniVolba(z) {
  if (oplasteniBezPlati(z)) return 'bez';
  return (z && z.oplasteni && z.oplasteni.rezim === 'poStenach') ? 'poStenach' : 'standard';
}
/* Přepnutí volby. `c` = ceník varianty (výchozí typy stěn při návratu na po
 * stěnách bez úschovy). Vrací true, když se zadání změnilo. */
function oplasteniVolbaNastav(z, volba, c) {
  if (!z || typeof z !== 'object') return false;
  if (!z.oplasteni || typeof z.oplasteni !== 'object') z.oplasteni = { rezim: 'standard', steny: null };
  const o = z.oplasteni;
  const ted = oplasteniVolba(z);
  if (volba !== 'bez' && volba !== 'poStenach') volba = 'standard';
  if (volba === ted) return false;
  if (volba === 'bez') {
    const sv = {};
    OPL_BEZ_SVETLIKY_KLICE.forEach(k => { if (z[k] !== undefined) sv[k] = z[k]; });
    o.stenyPred = (o.steny && typeof o.steny === 'object') ? JSON.parse(JSON.stringify(o.steny)) : null;
    o.svetlikyPred = sv;
    o.rezim = 'poStenach';
    o.steny = {};
    OPLASTENI_STENY.forEach(k => { o.steny[k] = { odM: 0, pasy: [{ typ: 'bez', doM: null }] }; });
    /* `bokyDveri` = nový tvar boků — starší počet stran se pak nečte;
     * původní hodnoty (i starého tvaru) jsou v úschově. */
    z.nadDvermi = 'bez'; z.svetlikNadDvermi = false; z.bokyDveri = 'bez';
    o.bez = true;
    return true;
  }
  if (ted === 'bez') {
    const sv = (o.svetlikyPred && typeof o.svetlikyPred === 'object') ? o.svetlikyPred : null;
    if (sv) OPL_BEZ_SVETLIKY_KLICE.forEach(k => {
      if (Object.prototype.hasOwnProperty.call(sv, k)) z[k] = sv[k]; else delete z[k];
    });
    const pred = (o.stenyPred && typeof o.stenyPred === 'object' && !Array.isArray(o.stenyPred)) ? o.stenyPred : null;
    o.steny = pred || (volba === 'poStenach' ? oplasteniStenyVychozi(z, c) : null);
    delete o.bez; delete o.stenyPred; delete o.svetlikyPred;
  }
  o.rezim = volba;
  if (volba === 'poStenach' && (!o.steny || typeof o.steny !== 'object')) o.steny = oplasteniStenyVychozi(z, c);
  return true;
}
/* Z2: příznak, který nesedí (starší karta změnila stěny nebo světlíky),
 * se zahodí i s úschovou — rozhraní ukáže „po stěnách", cena se nemění.
 * Vrací true, když zadání změnila. */
function oplasteniBezSrovnej(z) {
  const o = z && z.oplasteni;
  if (!o || typeof o !== 'object') return false;
  const ma = o.bez !== undefined || o.stenyPred !== undefined || o.svetlikyPred !== undefined;
  if (!ma || oplasteniBezPlati(z)) return false;
  delete o.bez; delete o.stenyPred; delete o.svetlikyPred;
  return true;
}
/* Řádky kalkulace ze součtu ploch podle typu. Pořadí je dané pořadím
 * v OPLASTENI_TYPY, aby se kalkulace nepřeskupovala podle toho, kterou
 * stěnu obchodník vyplnil dřív; „jiné" jdou nakonec, abecedně. */
function oplRadky(podleTypu, mk, c) {
  const znam = OPLASTENI_TYPY.map(t => t.id).filter(id => id !== 'bez' && id !== 'jine');
  const klice = Object.keys(podleTypu).sort((a, b) => {
    const ia = znam.indexOf(a), ib = znam.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, 'cs');
  });
  /* JEDINEČNÝ NÁZEV ŘÁDKU „JINÉ" (N52, hloubkový test 24. 9. 2026).
   * Dva pásy „jiné" se stejným názvem a jinou sazbou dávají dva řádky
   * (klíč nese i sazbu), ale se STEJNÝM názvem — a podle názvu se v kalkulaci
   * řídí ruční přepis množství, ceny, vyřazení i výchozí stav. Přepis jednoho
   * tak tiše zasáhl oba. Druhý a další řádek téhož názvu proto dostane
   * pořadí v závorce; první zůstává, jak byl, takže u zakázek bez kolize
   * se nic nemění. */
  const pouzite = {};
  return klice.map(k => {
    const r = podleTypu[k];
    if (r.typ === 'jine') {
      /* Ruční sazba — položka nemá ceníkovou cestu, takže se cena zadává
       * v zadání a do ceníku se nepropisuje. */
      const zaklad = 'OPLÁŠTĚNÍ - ' + (r.nazev || 'JINÉ').toUpperCase();
      pouzite[zaklad] = (pouzite[zaklad] || 0) + 1;
      const nazev = pouzite[zaklad] > 1 ? zaklad + ' (' + pouzite[zaklad] + ')' : zaklad;
      return mk(nazev, r.m2, +r.naklad || 0, {});
    }
    const def = OPLASTENI_TYPY.find(t => t.id === r.typ);
    /* Sazba se čte přímo z dat, ne přes `cenikGet()`: ten je v jiném modulu
     * a v Node by tu nebyl vidět, takže by jádro v testech počítalo nulou
     * a v aplikaci správně. Cesta má tvar „C.klic" nebo „C.skupina.klic". */
    const sazba = String(r.typ).split('.').slice(1)
      .reduce((o, k) => (o == null ? undefined : o[k]), c);
    return mk((def ? def.nazev : r.typ).toUpperCase(), r.m2, +sazba || 0, { cenaPath: r.typ });
  });
}

const SKLO_VSG441 = 'VSG 4.4.1';
const SKLO_VSG442 = 'VSG 4.4.2';
function skloVolba(z, c) {
  const zd = z || {}, cc = c || {};
  const ext = zd.typSachty !== 'interiérová';
  if (ext) {
    return {
      boky:  { nazev: 'MATERIÁL boční + zadní stěna (' + (cc.skloBokyNazev || '') + ')',
               kc: cc.skloBokyKc, cesta: 'C.skloBokyKc' },
      celni: { nazev: 'MATERIÁL ' + SKLO_VSG441, kc: cc.skloCelniKc, cesta: 'C.skloCelniKc' },
    };
  }
  /* NÁZEV ŘÁDKU A SAZBA MÍŘÍ NA TUTÉŽ POLOŽKU CENÍKU (nález V38, 14. 9. 2026).
   *
   * Do 14. 9. tu stála záložní větev: když byla položka „Sklo VSG 4.4.2"
   * v ceníku prázdná, řádek se dál jmenoval VSG 4.4.2, ale počítal se sazbou
   * VSG 4.4.1. V kole 3 to tak i dopadlo — položka mezi verzemi ceníku
   * zmizela (viz cenikDoplnKlice) a nabídka tiše počítala jiným sklem, než
   * jaké měla v názvu. Záloha je pryč: řádek nese název i sazbu téže položky,
   * a je-li prázdná, je v nabídce vidět nula. Nulu nejde přehlédnout, tiše
   * zaměněné sklo ano. */
  const listy = zd.zaskleni === 'mezi příčníky';
  const typ = listy ? SKLO_VSG441 : SKLO_VSG442;
  const kc = listy ? cc.skloCelniKc : cc.skloVsg442Kc;
  const cesta = listy ? 'C.skloCelniKc' : 'C.skloVsg442Kc';
  return {
    boky:  { nazev: 'MATERIÁL boční + zadní stěna (' + typ + ')', kc, cesta },
    celni: { nazev: 'MATERIÁL ' + typ, kc, cesta },
  };
}

/* Migrace názvů skel u starších zakázek (9. 9. 2026).
 *
 * Do 9. 9. se řádky jmenovaly „MATERIÁL boční + zadní stěna (<typ z ceníku>)"
 * a „MATERIÁL čelní stěna (<typ z ceníku>)". Přepisy množství, přejmenování
 * a hlavně seznam VYŘAZENÝCH položek (`nepocitat`) se klíčují názvem, takže
 * bez přemapování by vyřazené sklo začalo znovu vstupovat do ceny — a to
 * potichu. Klíče se proto přepíšou na názvy, které pro tutéž zakázku vydá
 * skloVolba(). Migrace se pouští jen tehdy, když starý tvar v datech opravdu
 * je; nová zakázka jí neprojde. */
function skloMigraceNazvu(data, opts) {
  const d = data || {};
  const c = d.cenik;
  const ock = d.ock;
  if (!ock || !c) return 0;
  /* VÍC ŠACHET (K40a, nález posudku 11. 11. 2026): každá šachta je celé zadání
   * a řádky skla se klíčují v jejím vlastním `nepocitat` a přepisech. Do 11. 11.
   * migrace četla jen šachtu 1 (`ock.zadani`), takže u šachty 2+ se po přepnutí
   * typu nebo zasklení vyřazené sklo boků znovu počítalo (vada K37-N1). Jedna
   * šachta: seznam je jen `ock.zadani` — výstup beze změny. */
  const o = opts || {};
  /* `jenPrvni` (revize K40a D1, 12. 11. 2026): importZakazka u ZAMČENÉ
   * varianty migruje jen šachtu 1 (jako před K40a). Šachty 2+ by jinak dostaly
   * přemapované osiřelé vyřazení skla — cena odeslané nabídky by se změnila
   * a ověření zámku by vrátilo „nesouhlasí". Mez B205a. */
  const zadani = [ock.zadani].concat((!o.jenPrvni && Array.isArray(ock.dalsi))
    ? ock.dalsi.map(s => (s && typeof s === 'object') ? s.zadani : null) : [])
    .filter(z => z && typeof z === 'object');
  let zmen = 0;
  zadani.forEach(z => { zmen += skloMigraceZadani(z, c, o.zadani === z ? o.predCelni : null); });
  /* Přechod čelního skla patří k zadání OTEVŘENÉ šachty (`opts.zadani`, v UI
   * `Z`); bez něj k šachtě 1. */
  if (o.predCelni && !o.zadani && ock.zadani && typeof ock.zadani === 'object')
    zmen += skloMigraceZadani(ock.zadani, c, o.predCelni, true);
  return zmen;
}

/* ČELNÍ SKLO SE PŘEJMENUJE JEN PŘI SKUTEČNÉM PŘEPNUTÍ (K40-N1, 11. 11. 2026).
 *
 * Řádek čelního skla se jmenuje „MATERIÁL VSG 4.4.1" (exteriér, interiér mezi
 * příčníky) nebo „MATERIÁL VSG 4.4.2" (interiér na terče). Starý tvar „MATERIÁL
 * čelní stěna (…" pozná vzor; nový tvar vzorem přemapovat NEJDE — migrace běží
 * i v importZakazka (prohlížeč i server, i nad zamčenou variantou) a vzor by
 * přemapoval staré osiřelé záznamy: změnil by cenu uložené rozpracované nabídky
 * a přepočet odeslané (posudek K40, rozhodnutí J. V. 1a). Proto jen přesná
 * dvojice `predCelni → nový název`, kterou zná ten, kdo typ šachty nebo
 * zasklení právě mění (set v ui/common.js). Přenáší se vše — vyřazení,
 * množství, cena i vlastní název (rozhodnutí 2a, jako boky od K37). */
function skloMigraceZadani(z, c, predCelni, jenCelni) {
  const nove = skloVolba(z, c);
  const dvojice = jenCelni ? [] : [[/^MATERIÁL boční \+ zadní stěna \(/, nove.boky.nazev],
                   [/^MATERIÁL čelní stěna \(/, nove.celni.nazev]];
  const presna = (typeof predCelni === 'string' && predCelni && predCelni !== nove.celni.nazev)
    ? predCelni : null;
  if (presna) dvojice.push([{ test: k => k === presna }, nove.celni.nazev]);
  if (!dvojice.length) return 0;
  let zmen = 0;
  const prejmenuj = (mapa) => {
    if (!mapa || typeof mapa !== 'object') return;
    Object.keys(mapa).forEach(k => {
      dvojice.forEach(([vzor, novy]) => {
        if (!vzor.test(k) || k === novy) return;
        if (mapa[novy] === undefined) mapa[novy] = mapa[k];
        delete mapa[k];
        zmen++;
      });
    });
  };
  prejmenuj(z.mnozstviPrepis); prejmenuj(z.cenyPrepis); prejmenuj(z.nazvyPrepis);
  if (Array.isArray(z.nepocitat)) {
    const uzMa = presna && z.nepocitat.some(n => String(n) === nove.celni.nazev);
    const vysl = [];
    z.nepocitat.forEach(n => {
      const s = String(n);
      /* Přesná dvojice nesmí v seznamu vyřazených založit duplicitu. */
      if (presna && s === presna && uzMa) { zmen++; return; }
      const nalez = dvojice.find(([vzor]) => vzor.test(s));
      if (!nalez || s === nalez[1]) { vysl.push(n); return; }
      zmen++;
      vysl.push(nalez[1]);
    });
    z.nepocitat = vysl;
  }
  return zmen;
}

const DEFAULT_ZADANI = {
  prejezd: 2.7, zdvih: 17.325, prohluben: 1.05,
  sirka: 1.51, hloubka: 1.515, roztec: 1.25,
  rohoveSloupky: 4, nastupiste: 6,
  typSachty: 'exteriérová', typPortalu: 'zapuštěný', zaskleni: 'na terče',
  svetlikNadDvermi: true, svetlikyBoky: 0,
  /* Počet světlíků na bocích dveří (#375): prázdno = automaticky nástupiště
   * × 2. Volba `bokyDveri` tu schválně NENÍ — její nepřítomnost znamená
   * starší zakázku, která se čte po staru (počet stran `svetlikyBoky`);
   * nová zakázka ji dostane ze ZADANI_NOVA v zakazka.js. */
  svetlikyBokyKs: '',
  /* Šířka JEDNOHO bočního světlíku v mm (#381, jen Model 2 a jen při ručním
   * počtu): prázdno = předpočítaná (taková, při které vyjde plocha jako
   * dřív), číslo = ruční šířka obchodníka. Prázdno není nula. Starší
   * zakázka klíč nemá — čte se jako prázdno, takže se cena nemění. */
  svetlikyBokySirkaMm: '',
  cistyVstupMm: 800, sirkaRamuMm: 100, prechodovePlechy: true,
  pruchoziSachta: false, atyp: false, vystupZamereni: false,
  /* Průchozí šachta (9. 9. 2026): nástupiště zvlášť na čelní (A) a zadní (C)
   * stěně, počet pater kvůli výšce podlaží a počet stříšek. U neprůchozí
   * šachty se A/C ani patra nečtou — platí `nastupiste` jako dosud. */
  nastupisteA: 0, nastupisteC: 0, patra: 0, striskaKs: 0,
  profily: JSON.parse(JSON.stringify(PROFILY_VYCHOZI['exteriérová'])),
  rezervaProfilyPct: 0, rezervaPlechyPct: 0,
  montazZakladHod: 24, montazAtypHod: 0, projekceZakladHod: 50, projekceAtypHod: 0,
  /* zamecnikAtypKc = přepis sazby atypické zámečnické práce JEN pro tuhle zakázku.
   * Výchozí je prázdno (null), ne nula: prázdno znamená „platí ceník", kdežto
   * nula je platná dohoda („tohle uděláme zdarma"). Kdyby tu stála nula, ceníková
   * sazba by se nikdy neuplatnila a cena by zase vznikala ručně mimo ceník (#7). */
  zamecnikAtypKs: 0, zamecnikAtypKc: null, oplechOstatniKg: 10, oplechOstatniHod: 5,
  engineeringKs: 0, rezervaZakladPct: 0, rezervaPriplatkyPct: 0,
  volitelne: { prechodove: null /* null = dle zadání */, leseniVnitrni: true, leseniVnejsi: false,
               prechMont: null /* od 16. 9. 2026 se nečte — montáž jde s materiálem */,
               leseniHlava: false,
               haky: true, zabradli: true, sokl: false },
  /* OPLÁŠTĚNÍ PO STĚNÁCH (#268, druhý krok, 18. 9. 2026).
   *
   * `rezim: 'standard'` znamená, že se nepočítá nic nového — jádro jde
   * dosavadní cestou přes `skloVolba()` a ŽÁDNÁ uložená zakázka se nemění.
   * Teprve `'poStenach'` pustí ke slovu `steny`.
   *
   * Prázdné `steny` = „ještě se nezadávalo". Naplní se až při přepnutí, a to
   * tím, co by vyšlo ve standardu — přepnutí samo tedy cenou nehne. */
  oplasteni: { rezim: 'standard', steny: null },
  priplatkyVyber: null, // null = všechny (jako Excel); jinak pole klíčů
  mnozstviPrepis: {},   // ruční přepis množství položek kalkulace { název: množství }
  volitelneVlastni: [], // (starší) vlastní ruční položky sekce Volitelné [{nazev, mnozstvi, cena}]
  vlastniPolozky: { hrubaOck: [], atyp: [], oplasteni: [], volitelne: [], rezie: [],
                    spojovaci: [], lakovani: [] },  // vlastní položky v sekcích (spojovaci/lakovani = položky ceníku)
  priplatkyVlastni: [], // vlastní příplatkové položky [{nazev, mnozstvi, cena}]
  katalogOdebrane: [],  // kid katalogových položek, které uživatel v této zakázce smazal
  nazvyPrepis: {},      // ruční přejmenování položek { původní název: nový název }
  cenyPrepis: {},       // ruční přepis jedn. ceny u položek bez ceníkové vazby { název: cena }
  poradi: {},           // ruční pořadí řádků v sekcích { sekce: [klíče] } (jen zobrazení)
  skryteProUzivatele: [], // klíče položek skryté běžnému uživateli
  /* Můstek mezi budovou a OCK (#163, 21. 8. 2026). Do té doby existoval jen
   * jako věta v technické specifikaci — bez čísel se nedal hlídat standard
   * („hloubka max 1000 mm, šířka max na šířku OCK"). Do VÝPOČTU nevstupuje:
   * jsou to evidenční údaje pro kontrolu standardu a pro dokument.
   * Prázdné rozměry znamenají „nevyplněno", ne nulu — kontrola standardu je
   * pak hlásí jako „nelze posoudit". */
  mustek: false, mustekHloubkaMm: '', mustekSirkaMm: '',
  /* Od 25. 9. 2026 (zadání J. V.) se můstky zadávají POČTEM KUSŮ `mustkyKs`
   * — 0 = žádné, jiné číslo = kolik jich na šachtě je. Klíč tu schválně
   * NENÍ: import doplňuje chybějící klíče z tohoto vzoru a u staré zakázky
   * se zaškrtnutým můstkem by tak vznikla nula. Čte se přes mustkyPocet(). */
  volitelneVychozi: {}, // výchozí zaškrtnutí volitelných { klíč: bool }
  /* Skla (vsgFolie, skn) jsou ve výchozím stavu MIMO nabídku (23. 8. 2026,
   * zadání J. V. — řeší nález N7). Šachta se počítá jako ocelová a obchodník
   * do nabídky vloží to sklo, které zákazník chce; dokud žádné nevloží,
   * kontrola standardu neřeší „dvě skla" a nehlásí „nelze posoudit". Jsou to
   * PŘÍPLATKY (nepovinné), takže se tím nemění základní cena, jen výchozí
   * obsah nabídky. Vložení skla = odškrtnutí ze sloupce Nabídka. */
  priplatkyVynechat: ['vsgFolie', 'skn'], // klíče příplatků mimo výchozí nabídku
  /* Položky, které se v TÉTO zakázce nepočítají (21. 8. 2026, zadání J. V.:
   * „přidej ke všem položkám kalkulace OCK možnost zaškrtnout výchozí
   * počítání"). Seznam PŮVODNÍCH názvů řádků; prázdný seznam = počítá se
   * všechno, tedy přesně dnešní chování a Model 1 se nemění ani o korunu.
   * Vyplňuje ho sloupec Výchozí u nové zakázky (zobrazeniVychoziAplikuj). */
  nepocitat: [],
};

/* Odstup, o který je světlá výška podlaží menší než výška podlaží (m).
 * Viz komentář u `svetlaVyska` ve výpočtu (K9-N35). */
const SVETLA_VYSKA_ODSTUP_M = 0.2;

/* CO JE NAD DVEŘMI A VEDLE NICH (N58 a N58b, rozhodnutí J. V. 24. 9. 2026).
 *
 * Do 24. 9. byl světlík nad šachetními dveřmi zaškrtávátko: zaškrtnutý =
 * pole nad dveřmi (šířka stěny × (světlá výška − 2,3 m)) se zasklilo,
 * nezaškrtnutý = pole se NEOCENILO VŮBEC (nálezy N58). Obdobně boční pole
 * vedle dveří: světlíky, nebo nic.
 *
 * Teď je to volba výplně:
 *   bez      — nic (0 Kč; kontrola před nabídkou upozorní na otvor)
 *   sklo     — světlík, jako dřív zaškrtnutý (sklo své stěny, lišty/terče)
 *   plech    — plechové nadpraží: 8,5 kg/m² do plechů dveří, práce +1 ks
 *              na nástupiště, lakování obou stran; montáž jako u světlíku
 *   material — materiál opláštění stěny
 *   stavba   — zajistí objednatel: 0 Kč, věta ve specifikaci
 * Výchozí volba NOVÉ zakázky je plech (J. V.). Stará zakázka se převádí
 * beze změny ceny: zaškrtnutý světlík = sklo, nezaškrtnutý = bez.
 *
 * UPŘESNĚNO 30. 9. 2026 (#375, rozhodnutí J. V.) — platí nad dveřmi i na
 * bocích stejně:
 *   sklo     — sklo stěny s dveřmi (A; zadní dveře průchozí šachty C) a její
 *              zasklení. Po stěnách typ skla té stěny; není-li ze skla
 *              (Cetris, „bez — dodá stavba", jiné), zůstává světlík sklem
 *              stěny ze standardu. Do 30. 9. se po stěnách plocha světlíků
 *              rozpočítala do pásů stěny A poměrem výšek (u Cetrisu tedy
 *              „sklo" z Cetrisu, u „bez" za 0 Kč) — to je pryč.
 *   material — materiál stěn B, C, D (ve standardu sklo boků a zad: venku
 *              dvojsklo, uvnitř VSG podle zasklení); liší-li se po stěnách,
 *              převažující podle plochy. Deska (Cetris, jiné) se oceňuje
 *              sazbou toho typu bez lišt a terčů světlíku, „bez — dodá
 *              stavba" znamená zajistí stavba. Do 30. 9. se počítal jako sklo.
 *   stavba   — nad dveřmi už NEUBÍRÁ montáž 0,2 h na nástupiště (volba
 *              v předloze není, platí v obou modelech); „bez" ji ubírá dál
 *              jako předloha jen v Modelu 1 (zůstává 1:1), Model 2 od
 *              1. 10. 2026 ne (#378, rozhodnutí J. V.). */
const NAD_DVERMI_VOLBY = ['bez', 'sklo', 'plech', 'material', 'stavba'];
/* „ZAJISTÍ STAVBA" ZRUŠENO (#560, rozhodnutí J. V. 4. 11. 2026): „Žádné rámy
 * kolem neděláme, světlík kompletně dodává stavba. Variantu zajistí stavba
 * odstraň. Protože stavba v takovém případě dozdívá prostor světlíku a my
 * s ním nemáme práci. Což pro obchodníka znamená, že je to varianta
 * světlíku ‚bez'."
 *
 * NAD_DVERMI_NABIDKA je to, co obrazovka NABÍZÍ (a co smí vzniknout nově).
 * NAD_DVERMI_VOLBY dál obsahuje „stavba", protože ji jádro musí umět ČÍST:
 * odeslaná (zamčená) nabídka se počítá ze svých uložených dat a musí vyjít
 * na haléř stejně jako v den odeslání. Rozpracovaná varianta se při otevření
 * převede na „bez" (svetlikyStavbaNaBez níž) a přepočte. */
const NAD_DVERMI_NABIDKA = ['bez', 'sklo', 'plech', 'material'];
function nadDvermiVypln(z) {
  const v = z && z.nadDvermi;
  if (NAD_DVERMI_VOLBY.indexOf(v) >= 0) return v;
  return (z && z.svetlikNadDvermi) ? 'sklo' : 'bez';
}
/* SVĚTLÍKY NA BOCÍCH DVEŘÍ (#375, rozhodnutí J. V. 30. 9. 2026: „s tvými
 * návrhy řešení bočních světlíků souhlasím").
 *
 * Do 30. 9. byl hlavní volbou POČET STRAN u jedněch dveří (`svetlikyBoky`
 * 0 / 1 / 2, pro všechna nástupiště stejně) a výplň (`bokyVypln`) se ukázala
 * až pod ním — bez volby „bez". Teď mají boky TYTÉŽ volby jako světlík nad
 * dveřmi (`bokyDveri`) a vlastní počet (`svetlikyBokyKs`): prázdno =
 * automaticky počet nástupišť × 2 (jde se změnou nástupišť), číslo = ruční
 * přepis obchodníka. Výchozí volba NOVÉ zakázky je „bez" (ZADANI_NOVA).
 *
 * STARŠÍ ZAKÁZKA (bez `bokyDveri`) se čte po staru — strany 0 = bez, jinak
 * výplň z `bokyVypln` (chybějící = sklo) a počet = strany × nástupiště —,
 * takže vyjde na haléř jako dřív, i když ji migrace (svetlikyBokyMigrace)
 * ještě nepřevedla (odeslaná nabídka, výpočet na serveru, testy). */
const BOKY_DVERI_VOLBY = NAD_DVERMI_VOLBY;
/* Výplň boků ve STARÉM tvaru (bez „bez" — to byl počet stran 0). Čte ji jen
 * převod starší zakázky. */
const BOKY_VYPLN_VOLBY = ['sklo', 'plech', 'material', 'stavba'];
const bokyNovyTvar = z => !!z && BOKY_DVERI_VOLBY.indexOf(z.bokyDveri) >= 0;
function bokyVypln(z) {
  if (bokyNovyTvar(z)) return z.bokyDveri;
  if (!((+(z && z.svetlikyBoky) || 0) > 0)) return 'bez';
  const v = z.bokyVypln;
  return BOKY_VYPLN_VOLBY.indexOf(v) >= 0 ? v : 'sklo';
}
/* Ruční počet bočních světlíků, nebo null (= automaticky). Prázdno není
 * nula: prázdné pole je automatika, nula je platný ruční počet. */
function bokyPocetRucni(z) {
  const v = z ? z.svetlikyBokyKs : undefined;
  if (v === undefined || v === null || v === '' || !isFinite(+v)) return null;
  return Math.max(0, Math.floor(+v));
}
/* Automatický počet: dva světlíky u každých dveří (A i C). */
function bokyPocetAuto(z) { return 2 * Math.max(0, nastupisteCelkem(z)); }
/* Kolik bočních světlíků šachta má (N). Při „bez" nula. */
function bokyPocet(z) {
  if (bokyVypln(z) === 'bez') return 0;
  if (!bokyNovyTvar(z)) return Math.max(0, +z.svetlikyBoky || 0) * nastupisteCelkem(z);
  const r = bokyPocetRucni(z);
  return r != null ? r : bokyPocetAuto(z);
}
/* Je počet zadaný ručně (ne automatika)? U starší zakázky jedna strana. */
function bokyPocetRucne(z) {
  if (bokyVypln(z) === 'bez') return false;
  if (!bokyNovyTvar(z)) return (+z.svetlikyBoky || 0) !== 2;
  return bokyPocetRucni(z) != null;
}
/* ŠÍŘKA BOČNÍHO SVĚTLÍKU (#381, rozhodnutí J. V. 1. 10. 2026: „s návrhem
 * šířky bočního světlíku souhlasím, zapracuj ho pro model 2 (modelu 1 nic
 * neměň)"). Ruční šířka JEDNOHO bočního světlíku v celých mm, nebo null
 * (= předpočítaná). Prázdno není nula: prázdné pole i chybějící klíč (starší
 * zakázka) je předpočítaná šířka, nula je platná ruční šířka. Jestli se
 * šířka vůbec použije (Model 2, ruční počet, aspoň jeden světlík), rozhoduje
 * výpočet — tahle funkce jen čte zadání. */
function bokySirkaRucniMm(z) {
  const v = z ? z.svetlikyBokySirkaMm : undefined;
  if (v === undefined || v === null || String(v).trim() === '' || !isFinite(+v)) return null;
  return Math.max(0, Math.round(+v));
}
/* PŘEVOD STARŠÍ ZAKÁZKY NA NOVÝ TVAR — BEZE ZMĚNY CENY (#375).
 *   strany 0 → boky „bez";
 *   strany 2 → výplň z `bokyVypln` (chybějící = sklo), počet automaticky;
 *   strana 1 → výplň z `bokyVypln`, počet = počet dveří zapsaný RUČNĚ
 *              (automatika by dala dvojnásobek).
 * Staré klíče se nemažou — jádro je čte, jen dokud nový klíč chybí.
 * Vrací true, když zadání změnil (volá ji import zakázky i obrazovka před
 * prvním zápisem do boků). */
function svetlikyBokyMigrace(z) {
  if (!z || typeof z !== 'object' || bokyNovyTvar(z)) return false;
  const strany = +z.svetlikyBoky || 0;
  if (!(strany > 0)) { z.bokyDveri = 'bez'; return true; }
  z.bokyDveri = BOKY_VYPLN_VOLBY.indexOf(z.bokyVypln) >= 0 ? z.bokyVypln : 'sklo';
  if (strany === 2) { if (bokyPocetRucni(z) != null) z.svetlikyBokyKs = ''; }
  else z.svetlikyBokyKs = strany * nastupisteCelkem(z);
  return true;
}
/* PŘEVOD ZRUŠENÉ VOLBY „ZAJISTÍ STAVBA" NA „BEZ" (#560). Jen pro zadání
 * ROZPRACOVANÉ varianty — o tom rozhoduje volající (svetlikyStavbaPrevod
 * v zakazka.js, klon v zamek.js); odeslaná varianta se nemění nikdy.
 *   nad dveřmi „stavba" → „bez" (Model 1 tím ubere 0,2 h na nástupiště jako
 *              u každého „bez" — předloha jinou volbu nezná; Model 2 cenu
 *              nemění, výplň byla 0 Kč a montáž se neubírala ani dřív);
 *   boky „stavba" → „bez" (počet bočních světlíků 0: zmizí 0,5 h montáže,
 *              sloupek portálu a 2 krátké příčníky na kus). Starší tvar
 *              (počet stran + `bokyVypln`) se nejdřív převede po staru.
 * Ruční počet a šířka bočních světlíků zůstávají v datech (při „bez" je
 * jádro nečte) — kdo pak zvolí sklo, vrátí se mu jeho čísla.
 * Vrací true, když zadání změnil. */
function svetlikyStavbaNaBez(z) {
  if (!z || typeof z !== 'object') return false;
  let zmena = false;
  if (z.nadDvermi === 'stavba') { z.nadDvermi = 'bez'; z.svetlikNadDvermi = false; zmena = true; }
  if (!bokyNovyTvar(z) && (+z.svetlikyBoky || 0) > 0 && z.bokyVypln === 'stavba') svetlikyBokyMigrace(z);
  if (z.bokyDveri === 'stavba') { z.bokyDveri = 'bez'; zmena = true; }
  return zmena;
}
/* Excelová značka „světlík nad dveřmi zaškrtnut" (sklo i materiál). Od #375
 * rozhoduje o skle materiál stěn (viz svetlikRozres ve výpočtu); tahle
 * značka zůstává jen tam, kde ji čte napodobená chyba předlohy. */
const VYPLN_SKLENA = v => v === 'sklo' || v === 'material';
const PLECH_NADPRAZI_KG_M2 = 8.5;   // stejný plech jako podesty (podKg1)

/* POČET MŮSTKŮ MEZI BUDOVOU A OCK (P7 / K13-N59, zadání J. V. 25. 9. 2026).
 * `mustkyKs` = kolik můstků na šachtě je (0 = žádný). Stará zakázka nese
 * jen zaškrtávátko `mustek` — zaškrtnuté znamená jeden můstek. */
function mustkyPocet(z) {
  /* #560: zadání po skupinách stejných můstků (`Z.mustky[]`) má přednost;
   * počet = součet kusů skupin. Bez pole platí dnešní tvar beze změny. */
  if (z && Array.isArray(z.mustky)) return mustkySkupiny(z).reduce((a, s) => a + s.ks, 0);
  const n = z ? z.mustkyKs : undefined;
  if (n !== undefined && n !== null && n !== '' && isFinite(+n)) return Math.max(0, Math.floor(+n));
  return (z && z.mustek) ? 1 : 0;
}

/* PROFILY MIMO KATALOG JEKLŮ (#372). Seznam profilů zadání, jejichž rozměr
 * v katalogu není nebo nemá zadanou tloušťku — „sloupek: 999x999 / 4 mm".
 * Lemování se u interiérové šachty nepočítá (engine ho bere jen u exteriéru),
 * proto se ani nehlásí. Tutéž funkci volá server při uložení a obnově. */
const PROFILY_NAZVY = { sloupek: 'sloupek', precnikBok: 'příčníky bok/zadek', sloupekPortal: 'sloupek portálu',
  precnikPortal: 'příčníky portálu', spojka: 'spojka sloupků', lemovani: 'lemování' };
function profilyNezname(zadani, jekly) {
  const z = (zadani && typeof zadani === 'object') ? zadani : {};
  const pr = (z.profily && typeof z.profily === 'object') ? z.profily : {};
  const ext = z.typSachty === 'exteriérová';
  /* PROFIL, KTERÝ NENÍ OBJEKT (B126, audit 6. 10. 2026): `null`, chybějící
   * klíč nebo text dřív filtr přeskočil — jádro dosadilo nulovou hmotnost
   * i plochu, seznam zůstal prázdný a zábrana „profilNeznamy" (prohlížeč)
   * i pojistka #372 (server) mlčely; cena klesla bez schvalování. Povinný
   * profil bez rozměru je proto neznámý. Lemování jen u exteriérové šachty
   * (interiérové se nepočítá a výchozí interiérové profily ho nemají). */
  const maRozmer = p => !!p && typeof p === 'object' && !Array.isArray(p);
  return Object.keys(PROFILY_NAZVY)
    .filter(k => k !== 'lemovani' || ext)
    .filter(k => { if (!maRozmer(pr[k])) return true;
      const j = (jekly || {})[pr[k].dim]; return !j || !j.kg || j.kg[String(pr[k].tl)] == null; })
    .map(k => PROFILY_NAZVY[k] + ': ' + (maRozmer(pr[k]) ? pr[k].dim + ' / ' + pr[k].tl + ' mm' : 'rozměr chybí'));
}

/* MŮSTKY PODLE ROZMĚRU (#354, schváleno J. V. 26. 10. 2026).
 *
 * Do 26. 10. 2026 byl můstek paušál `C.mustekKc` Kč/ks včetně montáže.
 * Nově: šířka můstku = šířka šachty, délka = `mustekHloubkaMm` (v UI
 * „Délka můstku"; prázdná = 1 000 mm). Na jeden můstek
 *   materiál = délka_m × C.mustekKc × (šířka_mm / C.mustekRefSirkaMm)
 *   hodiny   = max(C.mustekMontazMinHod, C.mustekMontazZakladHod + C.mustekMontazBmHod × délka_m)
 *   montáž   = hodiny × C.mustekMontazHodKc
 * HISTORIE: ceník je ve variantě zamrzlý a import chybějící klíč doplní
 * NULOU (cenikDoplnKlice). Nový vzorec proto platí jen u ceníku s kladnou
 * referenční šířkou; starý ceník (zamčená varianta, ceník zveřejněný před
 * #354) počítá dál paušál × počet — ceny odeslaných nabídek se nemění. */
/* Klíče ceníku můstků v novém tvaru. ŽÁDNÉ VÝCHOZÍ SAZBY V KÓDU (#548,
 * nález K10-S2, 2. 11. 2026): do v2.11.2 tu stála konstanta se skutečnými
 * sazbami (materiál za bm, referenční šířka, sazba a hodiny montáže) a se
 * sestavením odcházela do veřejného `dist/*.html`. Sazby žijí jen
 * v ceníku na serveru; kód zná jen jména klíčů. */
const MUSTKY_CENIK_KLICE = ['mustekKc', 'mustekRefSirkaMm', 'mustekMontazHodKc',
  'mustekMontazZakladHod', 'mustekMontazBmHod', 'mustekMontazMinHod'];
const MUSTEK_DELKA_VYCHOZI_MM = 1000;
function mustkyCenikNovy(c) {
  const r = c ? +c.mustekRefSirkaMm : NaN;
  return Number.isFinite(r) && r > 0;
}
/* Délka jednoho můstku v mm: platné kladné číslo, jinak 1 000 mm. */
function mustekDelkaMm(z) {
  const v = z ? z.mustekHloubkaMm : null;
  const n = (v === null || v === undefined || String(v).trim() === '') ? NaN : +v;
  return Number.isFinite(n) && n > 0 ? n : MUSTEK_DELKA_VYCHOZI_MM;
}
/* SAMOSTATNÁ SEKCE MŮSTKY (#560, rozhodnutí J. V. 4. 11. 2026, návrh
 * podklady/NAVRH_MUSTKY_A_ZMENA_CENY_04_11.md, oddíl A).
 *
 * ZADÁNÍ PO SKUPINÁCH STEJNÝCH MŮSTKŮ (A-Q2): `Z.mustky = [{ ks, sirkaMm,
 * delkaMm, podlaha, podlahaNazev, zabradli, zabradliNazev, zabradliStrany,
 * kotveni, kotveniText, sloupyKs, sloupVyskaM }]`, běžně jeden řádek.
 * Prázdná šířka = šířka šachty, prázdná délka = 1 000 mm, prázdná výška
 * sloupu = délka rohového sloupku šachty (MU3, viz mustekSloupVychoziM).
 * Starší zakázka pole nemá
 * a čte se přes mustkySkupiny(): `mustkyKs` (nebo zaškrtnutý `mustek`)
 * + `mustekHloubkaMm` = jedna skupina s výchozím provedením. Uložená data
 * se NEPŘEPISUJÍ — převod je jen při čtení.
 *
 * VÝPOČET (A-Q6, A-Q7):
 *  – MODEL 1 zůstává na vzorci #354 (předloha 1:1): po skupinách jen počet
 *    a délka, šířka = šířka šachty, provedení, kotvení ani sloupy se
 *    nepočítají.
 *  – MODEL 2 se starým ceníkem (bez kladné `C.mustekRamBmKc`): vzorec #354
 *    beze změny (= pochozí plech, kovové zábradlí), jen se zadanou šířkou
 *    skupiny; sloupy navíc se počítají (jako sloupky šachty, A-Q5).
 *  – MODEL 2 s novým ceníkem (`mustkyCenikSkladebny`): SKLADEBNÝ model —
 *    nosná konstrukce + podlaha podle typu + zábradlí podle typu + kotvení
 *    + sloupy (jako rohové sloupky šachty: profil sloupku z Dimenze profilů,
 *    rezerva profilů, Kč/kg profilů a lakování profilů) + montáž; řádky
 *    tvoří vlastní sekci kalkulace MŮSTKY a nabídka má samostatný řádek ceny.
 *  Podlaha „vana" = ocelová vana je naše dodávka, BETONÁŽ ZAJISTÍ STAVBA
 *  (A-Q4) — sazba je jen za vanu. Volba „jiné" nemá ceníkovou sazbu: řádek
 *  vznikne s cenou 0 a příznakem `bezCeny` (cenu doplní administrátor
 *  ručním přepisem řádku), kontrola `mustky` to řekne. */
const MUSTEK_PODLAHY = [['plech', 'pochozí plech'], ['pororost', 'pororošt'],
  ['vana', 'ocelová vana pro beton (betonáž zajistí stavba)'], ['jine', 'jiné']];
const MUSTEK_ZABRADLI = [['kov', 'kovové'], ['sklo', 'skleněné'], ['bez', 'bez zábradlí'], ['jine', 'jiné']];
const MUSTEK_KOTVENI = [['deska', 'do stropní desky / věnce budovy'], ['sloupy', 'do sloupů (na terén)'],
  ['konzola', 'konzolově jen z OCK'], ['jine', 'jiné']];
const MUSTKY_SKUPIN_MAX = 20;
const MUSTEK_TEXT_MAX = 120;
/* Nové klíče ceníku skladebného modelu (A-Q6) — JEN JMÉNA, sazby žijí
 * v ceníku na serveru (#548). Sloupy navíc vlastní sazbu nemají (A-Q5). */
const MUSTKY_SKLADBA_KLICE = ['mustekRamBmKc', 'mustekPodlahaPlechM2Kc', 'mustekPodlahaPororostM2Kc',
  'mustekPodlahaVanaM2Kc', 'mustekZabradliKovBmKc', 'mustekZabradliSkloBmKc', 'mustekKotveniDeskaKc',
  'mustekKotveniSloupKc', 'mustekKotveniKonzolaKc', 'mustekZabradliSkloMontazHodBm'];
const MUSTEK_PODLAHA_KLIC = { plech: 'mustekPodlahaPlechM2Kc', pororost: 'mustekPodlahaPororostM2Kc', vana: 'mustekPodlahaVanaM2Kc' };
const MUSTEK_ZABRADLI_KLIC = { kov: 'mustekZabradliKovBmKc', sklo: 'mustekZabradliSkloBmKc' };
const MUSTEK_KOTVENI_KLIC = { deska: 'mustekKotveniDeskaKc', sloupy: 'mustekKotveniSloupKc', konzola: 'mustekKotveniKonzolaKc' };
/* Názvy řádků kalkulace (klíče ručních přepisů — neměnit). */
const MUSTEK_RADEK = {
  konstrukce: 'MŮSTKY – NOSNÁ KONSTRUKCE',
  podlaha: { plech: 'MŮSTKY – PODLAHA: POCHOZÍ PLECH', pororost: 'MŮSTKY – PODLAHA: POROROŠT',
    vana: 'MŮSTKY – PODLAHA: OCELOVÁ VANA (BETON ZAJISTÍ STAVBA)', jine: 'MŮSTKY – PODLAHA: JINÁ' },
  zabradli: { kov: 'MŮSTKY – ZÁBRADLÍ: KOVOVÉ', sklo: 'MŮSTKY – ZÁBRADLÍ: SKLENĚNÉ', jine: 'MŮSTKY – ZÁBRADLÍ: JINÉ' },
  kotveni: { deska: 'MŮSTKY – KOTVENÍ: DO STROPNÍ DESKY', sloupy: 'MŮSTKY – KOTVENÍ: DO SLOUPŮ',
    konzola: 'MŮSTKY – KOTVENÍ: KONZOLOVĚ Z OCK', jine: 'MŮSTKY – KOTVENÍ: JINÉ' },
  sloupy: 'MŮSTKY – SLOUPY NAVÍC (PROFIL)',
  sloupyLak: 'MŮSTKY – SLOUPY NAVÍC (LAKOVÁNÍ)',
  montaz: 'MONTÁŽ MŮSTKŮ',
};
/* Cesta řádku do ceníku (klíče ve výčtech výš; controlling je zařazuje všechny). */
const mustekCesta = k => 'C.' + k;
const mustekVolba = (seznam, v, vychozi) => (seznam.some(x => x[0] === v) ? v : vychozi);
const mustekText = v => (typeof v === 'string' ? v.slice(0, MUSTEK_TEXT_MAX) : '');
/* Kladné číslo, nebo '' (prázdno není nula). MU3 (#560, 6. 11. 2026): text
 * s desetinnou čárkou („17,3") se čte jako číslo — karta Můstky přijímá
 * českou čárku i tečku stejně jako pole Zadání šachty. */
const mustekKladne = v => {
  if (v === null || v === undefined || String(v).trim() === '') return '';
  const n = typeof v === 'string' ? +v.trim().replace(',', '.') : +v;
  return Number.isFinite(n) && n > 0 ? n : '';
};
const mustekKusy = v => { const n = typeof v === 'string' ? +v.trim().replace(',', '.') : +v; return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
function mustekSkupinaOciste(s) {
  const x = (s && typeof s === 'object' && !Array.isArray(s)) ? s : {};
  return {
    ks: mustekKusy(x.ks), sirkaMm: mustekKladne(x.sirkaMm), delkaMm: mustekKladne(x.delkaMm),
    podlaha: mustekVolba(MUSTEK_PODLAHY, x.podlaha, 'plech'), podlahaNazev: mustekText(x.podlahaNazev),
    zabradli: mustekVolba(MUSTEK_ZABRADLI, x.zabradli, 'kov'), zabradliNazev: mustekText(x.zabradliNazev),
    zabradliStrany: +x.zabradliStrany === 1 ? 1 : 2,
    kotveni: mustekVolba(MUSTEK_KOTVENI, x.kotveni, 'deska'), kotveniText: mustekText(x.kotveniText),
    sloupyKs: mustekKusy(x.sloupyKs), sloupVyskaM: mustekKladne(x.sloupVyskaM),
  };
}
/* VÝCHOZÍ VÝŠKA SLOUPU NAVÍC (MU3 #560, připomínka J. V. 6. 11. 2026:
 * „jaká je výška šachty při zdvihu 17,3 m? Myslím, že to není totéž
 * a sloupy můstků potom neodpovídají").
 *
 * Do MU3 se prázdná výška brala jako zdvih — jenže sloup navíc je podle
 * rozhodnutí 4. 11. (A-Q5) jakl jako rohový sloupek šachty a ten jde přes
 * celou výšku šachty H = prohlubeň + zdvih + přejezd. Rohový sloupek má
 * v jádru délku H − 0,2 m (`dSloupky = H·n − 0,2·n`, předloha), sloup navíc
 * proto stejně; rezerva profilů se přičítá k oběma až v součtu
 * (sloupyMustkuM). Vyplněná výška skupiny platí dál beze změny. */
const MUSTEK_SLOUP_ODPOCET_M = 0.2;
function mustekSloupVychoziM(z) {
  const num = v => (Number.isFinite(+v) ? +v : 0);
  const H = num(z && z.prejezd) + num(z && z.zdvih) + num(z && z.prohluben);
  return Math.max(Math.round((H - MUSTEK_SLOUP_ODPOCET_M) * 1e6) / 1e6, 0);
}
/* Nová skupina (tlačítko „+ další provedení"; převod starého tvaru). */
function mustekSkupinaNova(ks) { return mustekSkupinaOciste({ ks: ks == null ? 1 : ks }); }
/* Skupiny můstků zakázky — jediné místo čtení obou tvarů. */
function mustkySkupiny(z) {
  if (z && Array.isArray(z.mustky)) return z.mustky.slice(0, MUSTKY_SKUPIN_MAX).map(mustekSkupinaOciste);
  const n = z ? z.mustkyKs : undefined;
  const ks = (n !== undefined && n !== null && n !== '' && isFinite(+n)) ? Math.max(0, Math.floor(+n)) : ((z && z.mustek) ? 1 : 0);
  if (!ks) return [];
  return [mustekSkupinaOciste({ ks, delkaMm: z.mustekHloubkaMm })];
}
/* Převod starého tvaru na skupiny (UI při první úpravě karty Můstky). */
function mustkyNaSkupiny(z) {
  if (!z || typeof z !== 'object') return [];
  if (Array.isArray(z.mustky)) return z.mustky;
  z.mustky = mustkySkupiny(z);
  delete z.mustkyKs; delete z.mustek; delete z.mustekHloubkaMm;
  return z.mustky;
}
/* Nový (skladebný) tvar ceníku: kladná referenční šířka (#354) a kladná
 * sazba nosné konstrukce. Bez ní platí #354 (A-Q6: starý ceník → beze změny). */
function mustkyCenikSkladebny(c) {
  const r = c ? +c.mustekRamBmKc : NaN;
  return mustkyCenikNovy(c) && Number.isFinite(r) && r > 0;
}
/* Provedení, které se ve výpočtu neprojeví (Model 1 nebo starý ceník):
 * podlaha, zábradlí ani kotvení mimo výchozí. Pro kontrolu a kartu. */
function mustkyProvedeniMimoVychozi(z) {
  return mustkySkupiny(z).some(s => s.ks > 0 && (s.podlaha !== 'plech' || s.zabradli !== 'kov'
    || s.zabradliStrany !== 2 || s.kotveni !== 'deska'));
}
/* Rozpad ceny můstků — jediné místo vzorce (jádro, kontroly, testy).
 * `fixes` = Model 2 (výchozí true kvůli starším volajícím; Model 1 = false).
 * Pole první skupiny (sirkaMm, delkaMm, bmRef, hodKs, materialKs, montazKs)
 * zůstávají kvůli čtenářům #354; součty za všechny skupiny nesou
 * bmRefCelkem / hodCelkem, skladebný model `skladba`. */
function mustkyRozpad(z, c, fixes) {
  const m2 = fixes !== false;
  const ks = mustkyPocet(z);
  const novy = mustkyCenikNovy(c);
  const num = v => (Number.isFinite(+v) ? +v : 0);
  const sirkaSachtyMm = Math.round(num(z && z.sirka) * 1000);
  const skupiny = mustkySkupiny(z).map(s => Object.assign({}, s, {
    sirkaEfMm: (m2 && s.sirkaMm !== '') ? +s.sirkaMm : sirkaSachtyMm,
    delkaEfMm: s.delkaMm !== '' ? +s.delkaMm : MUSTEK_DELKA_VYCHOZI_MM,
    vyskaSloupuM: s.sloupVyskaM !== '' ? +s.sloupVyskaM : mustekSloupVychoziM(z),
  }));
  const prvni = skupiny[0];
  const sirkaMm = prvni ? prvni.sirkaEfMm : sirkaSachtyMm;
  const delkaMm = prvni ? prvni.delkaEfMm : mustekDelkaMm(z);
  const out = { ks, novy, sirkaMm, delkaMm,
    delkaZadana: prvni ? prvni.delkaMm !== '' : delkaMm === +(z && z.mustekHloubkaMm),
    skupiny, skladebny: false,
    /* Sloupy navíc jen Model 2 (Model 1 je nezná). */
    sloupyM: m2 ? skupiny.reduce((a, s) => a + s.sloupyKs * s.vyskaSloupuM, 0) : 0,
    sloupyKs: m2 ? skupiny.reduce((a, s) => a + s.sloupyKs, 0) : 0 };
  if (!novy) return out;
  const ref = num(c.mustekRefSirkaMm);
  const hodNa = dM => Math.max(num(c.mustekMontazMinHod), num(c.mustekMontazZakladHod) + num(c.mustekMontazBmHod) * dM);
  skupiny.forEach(s => { s.bmRef = (s.delkaEfMm / 1000) * (s.sirkaEfMm / ref); s.hodKs = hodNa(s.delkaEfMm / 1000); });
  out.bmRef = (delkaMm / 1000) * (sirkaMm / ref);          // bm přepočtené na ref. šířku, 1 ks
  out.hodKs = hodNa(delkaMm / 1000);
  out.materialKs = out.bmRef * num(c.mustekKc);
  out.montazKs = out.hodKs * num(c.mustekMontazHodKc);
  out.bmRefCelkem = skupiny.length ? skupiny.reduce((a, s) => a + s.ks * s.bmRef, 0) : ks * out.bmRef;
  out.hodCelkem = skupiny.length ? skupiny.reduce((a, s) => a + s.ks * s.hodKs, 0) : ks * out.hodKs;
  if (!m2 || !mustkyCenikSkladebny(c) || !ks) return out;
  /* SKLADEBNÝ MODEL (Model 2 + nový ceník). */
  out.skladebny = true;
  const sk = { konstrukceBm: out.bmRefCelkem, podlaha: {}, podlahaNazvy: [], zabradli: {}, zabradliNazvy: [],
    kotveni: {}, kotveniTexty: [], skloBm: 0, hodiny: out.hodCelkem };
  const pricti = (o, k, v) => { o[k] = (o[k] || 0) + v; };
  skupiny.forEach(s => {
    if (!s.ks) return;
    const sM = s.sirkaEfMm / 1000, dM = s.delkaEfMm / 1000;
    pricti(sk.podlaha, s.podlaha, s.ks * sM * dM);
    if (s.podlaha === 'jine' && s.podlahaNazev && sk.podlahaNazvy.indexOf(s.podlahaNazev) < 0) sk.podlahaNazvy.push(s.podlahaNazev);
    if (s.zabradli !== 'bez') pricti(sk.zabradli, s.zabradli, s.ks * s.zabradliStrany * dM);
    if (s.zabradli === 'jine' && s.zabradliNazev && sk.zabradliNazvy.indexOf(s.zabradliNazev) < 0) sk.zabradliNazvy.push(s.zabradliNazev);
    if (s.zabradli === 'sklo') sk.skloBm += s.ks * s.zabradliStrany * dM;
    pricti(sk.kotveni, s.kotveni, s.ks);
    if (s.kotveni === 'jine' && s.kotveniText && sk.kotveniTexty.indexOf(s.kotveniText) < 0) sk.kotveniTexty.push(s.kotveniText);
  });
  sk.hodinySklo = sk.skloBm * num(c.mustekZabradliSkloMontazHodBm);
  sk.hodiny = out.hodCelkem + sk.hodinySklo;
  out.skladba = sk;
  return out;
}
/* MIGRACE ZVEŘEJŇOVANÉHO CENÍKU (#354; od #548 bez sazeb v kódu).
 *
 * Ceník ve starém tvaru (bez kladné referenční šířky, C.mustekKc = paušál
 * Kč/ks vč. montáže) se převede na nový tvar JEN z ceníku, který už nový
 * tvar má — `platny` je platný ceník ze serveru (v prohlížeči DEFAULT_CENIK
 * po progPouzij, na serveru db.platny.cenik). C.mustekKc a referenční šířka
 * se převezmou VŽDY (#529 E: paušál čtený jako Kč/bm dával špatnou cenu),
 * montážní buňky jen tam, kde je správce nevyplnil.
 *
 * Bez zdroje (ani platný ceník nový tvar nemá) se NIC nevymýšlí (K10-S2):
 * ceník zůstane ve starém tvaru, můstek se počítá dál paušálem a dialog
 * zveřejnění (a server) chce výslovné potvrzení — viz mustkyCenikKontrola.
 * Ceník v novém tvaru se nemění. `zpravy` (pole, nepovinné) dostane větu
 * pro správce. Vrací true, když migroval. */
function cenikMigraceMustku(cenik, platny, zpravy) {
  if (!cenik || typeof cenik !== 'object' || mustkyCenikNovy(cenik)) return false;
  if (!platny || typeof platny !== 'object' || !mustkyCenikNovy(platny)) return false;
  const kladne = v => Number.isFinite(+v) && +v > 0;
  const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  if (Array.isArray(zpravy))
    zpravy.push('Můstek: ' + (kladne(cenik.mustekKc) ? 'paušál ' + fmt(+cenik.mustekKc) + ' Kč/ks nahrazen' : 'doplněna')
      + ' cenou ' + fmt(+platny.mustekKc || 0) + ' Kč/bm materiálu (při šířce ' + fmt(+platny.mustekRefSirkaMm)
      + ' mm) z platného ceníku a montáží podle délky.');
  cenik.mustekKc = kladne(platny.mustekKc) ? +platny.mustekKc : 0;
  cenik.mustekRefSirkaMm = +platny.mustekRefSirkaMm;
  MUSTKY_CENIK_KLICE.slice(2).forEach(k => {
    if (!kladne(cenik[k])) cenik[k] = kladne(platny[k]) ? +platny[k] : 0;
  });
  return true;
}

/* KONTROLA CENY MŮSTKU PŘED ZVEŘEJNĚNÍM (#548, K10-S2).
 * Vrací { ok, stary, chybi: [klíče], text }. ok = false, když by nové
 * nabídky počítaly můstek za 0 Kč, nebo když ceník zůstal ve starém tvaru
 * (převést nebylo z čeho). Zveřejnit pak jde jen s výslovným potvrzením
 * správce (dialog v aplikaci; server chce `mustkyPotvrzeno: true`). */
/* VĚROHODNÁ REFERENČNÍ ŠÍŘKA MŮSTKU (K40-N2, rozhodnutí J. V. 8a 11. 11. 2026).
 * Šířka zadaná v metrech (2 místo 2 000) dá tisíckrát dražší materiál
 * i nosnou konstrukci skladebného modelu — a dosud ji nic nehlídalo (stačilo
 * kladné číslo). Mimo rozsah se ceník zveřejní jen s potvrzením (týž
 * mechanismus jako potvrzení nuly, dialog i server); hodnota se nemění. */
const MUSTEK_REF_SIRKA_MIN_MM = 500;
const MUSTEK_REF_SIRKA_MAX_MM = 5000;
/* Revize K40a D6: číslo do hlášky skládané z konstant (5000 → „5 000", pevná mezera). */
function mustekMmText(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
function mustkyCenikKontrola(cenik) {
  const c = (cenik && typeof cenik === 'object') ? cenik : {};
  const r = mustkyCenikKontrolaSazby(c);
  /* Rozsah jen u vyplněné kladné šířky (nový tvar, tj. po cenikMigraceMustku);
   * nulu a prázdno řeší větve sazeb (starý tvar). */
  if (!mustkyCenikNovy(c)) return r;
  const s = +c.mustekRefSirkaMm;
  if (s >= MUSTEK_REF_SIRKA_MIN_MM && s <= MUSTEK_REF_SIRKA_MAX_MM) return r;
  const veta = 'Referenční šířka můstku C.mustekRefSirkaMm = ' + s + ' mm je mimo věrohodný rozsah '
    + MUSTEK_REF_SIRKA_MIN_MM + '–' + mustekMmText(MUSTEK_REF_SIRKA_MAX_MM) + ' mm (nebyla zadaná v metrech?). Materiál i nosná konstrukce můstku se počítají poměrem k ní, '
    + 'takže by cena můstku vyšla ' + (s < MUSTEK_REF_SIRKA_MIN_MM ? 'mnohonásobně vyšší' : 'mnohonásobně nižší') + '.';
  return { ok: false, stary: false, chybi: (r.chybi || []).concat(['mustekRefSirkaMm']),
    text: veta + (r.ok ? '' : ' ' + r.text) };
}
function mustkyCenikKontrolaSazby(c) {
  const kladne = v => Number.isFinite(+v) && +v > 0;
  const POPIS = { mustekKc: 'C.mustekKc (materiál, Kč/bm)', mustekRefSirkaMm: 'referenční šířka (mm)',
    mustekMontazHodKc: 'sazba montáže (Kč/hod)', hodiny: 'hodiny montáže (základ, za bm nebo minimum)' };
  if (!mustkyCenikNovy(c)) {
    const chybi = MUSTKY_CENIK_KLICE.filter(k => !kladne(c[k]) && k !== 'mustekKc')
      .filter(k => !/Hod$/.test(k) || k === 'mustekMontazHodKc');
    if (!MUSTKY_CENIK_KLICE.slice(3).some(k => kladne(c[k]))) chybi.push('hodiny');
    const pausal = kladne(c.mustekKc);
    const text = 'Můstek je v ceníku ve STARÉM tvaru ('
      + (pausal ? 'paušál za kus vč. montáže' : 'bez ceny — nové nabídky by počítaly můstek za 0 Kč')
      + ') a platný ceník nový tvar nemá, takže převést není z čeho. '
      + 'Pro výpočet podle rozměru vyplňte v Nastavení → Ceník: C.mustekKc (Kč/bm materiálu), '
      + chybi.map(k => POPIS[k]).filter(Boolean).filter(t => !/^C\.mustekKc/.test(t)).join(', ') + '.'
      + (pausal ? ' Zveřejní-li se ceník takto, počítá se můstek dál paušálem.' : '');
    return { ok: false, stary: true, chybi: (pausal ? [] : ['mustekKc']).concat(chybi), text };
  }
  const chybi = [];
  if (!kladne(c.mustekKc)) chybi.push('mustekKc');
  if (!kladne(c.mustekMontazHodKc)) chybi.push('mustekMontazHodKc');
  if (!MUSTKY_CENIK_KLICE.slice(3).some(k => kladne(c[k]))) chybi.push('hodiny');
  /* #560 (A-Q6): skladebný model — s kladnou nosnou konstrukcí musí mít
   * sazbu každé provedení (podlahy, zábradlí, kotvení); hodiny skleněného
   * zábradlí smějí být nula. Rozpracovaný skladebný ceník bez nosné
   * konstrukce se taky řekne (model by se nezapnul). Obojí jde zveřejnit
   * jen s potvrzením (stejně jako #548 / K40-N2). */
  const skladba = MUSTKY_SKLADBA_KLICE.filter(k => k !== 'mustekZabradliSkloMontazHodBm');
  if (kladne(c.mustekRamBmKc)) {
    const nul = skladba.filter(k => !kladne(c[k]));
    if (nul.length) return { ok: false, stary: false, chybi: chybi.concat(nul),
      text: (chybi.length ? 'Cena můstku podle #354 není úplná (' + chybi.map(k => POPIS[k]).join(', ') + '). ' : '')
        + 'Skladebný model můstků: chybí sazba ' + nul.map(k => 'C.' + k).join(', ')
        + '. Nové nabídky v Modelu 2 by toto provedení počítaly za 0 Kč. Doplňte je v Nastavení → Ceník.' };
  } else if (skladba.some(k => kladne(c[k])) && !chybi.length) {
    return { ok: false, stary: false, chybi: ['mustekRamBmKc'],
      text: 'Skladebný model můstků má vyplněné sazby provedení, ale chybí C.mustekRamBmKc (nosná konstrukce) — '
        + 'bez ní se můstky dál počítají podle #354 a sazby provedení se nepoužijí.' };
  }
  if (!chybi.length) return { ok: true, stary: false, chybi, text: '' };
  return { ok: false, stary: false, chybi,
    text: 'Cena můstku není úplná — chybí ' + chybi.map(k => POPIS[k]).join(', ')
      + '. Nové nabídky by ' + (chybi.includes('mustekKc') && chybi.length > 1 ? 'počítaly můstek za 0 Kč.' : 'tuto část můstku počítaly za 0 Kč.')
      + ' Doplňte je v Nastavení → Ceník.' };
}

function vypocet(zadani, cenik, jekly, fixes = true) {
  const z = zadani, c = cenik;
  /* Zadání bez objektu volitelných položek (ručně upravený nebo poškozený
   * soubor) výpočet dřív shodilo celé — obrazovka zůstala prázdná (N57,
   * 24. 9. 2026). Chybějící volba = nic nezaškrtnuto. */
  const zVol = (z.volitelne && typeof z.volitelne === 'object') ? z.volitelne : {};
  const ext = z.typSachty === 'exteriérová';
  const D16 = ext ? 0 : 1;              // Excel konvence: 1=interiér, 0=exteriér
  const zapusteny = z.typPortalu === 'zapuštěný';
  const terce = z.zaskleni === 'na terče';
  /* Volba výplně ze zadání; efektivní výplň (nadV, bokyV) až po materiálu
   * světlíků níž (#560: materiál „bez — dodá stavba" = „bez"). */
  const nadVolba = nadDvermiVypln(z), bokyVolba = bokyVypln(z);
  const mustky = mustkyPocet(z);

  /* NEZNÁMÝ ROZMĚR PROFILU (#372, nález A2-1 z 26. 9. 2026). Do té doby tu
   * rozměr mimo katalog jeklů (nebo tloušťka, kterou rozměr nemá) vyhodil
   * výjimku a padl celý výpočet — render() ukázal červený pruh, Kalkulace OCK
   * zůstala prázdná a zakázka se nikomu neotevřela. Teď se dosadí nulová
   * hmotnost i plocha a profil se zapíše do výsledku (profily.nezname);
   * kontrola „profilNeznamy" pak zastaví dokument, takže cena s nulovým
   * profilem se nikdy nevytiskne. Platná data se nemění ani o korunu. */
  const nezname = profilyNezname(z, jekly);
  const jekl = (p) => {
    const j = jekly[(p || {}).dim];
    const kg = j ? j.kg[String(p.tl)] : undefined;
    if (kg != null) return { kg, m2: j.m2, A: j.A, B: j.B };
    const m = String((p || {}).dim || '').match(/^(\d+)x(\d+)$/);
    return { kg: 0, m2: 0, A: j ? j.A : (m ? +m[1] : 0), B: j ? j.B : (m ? +m[2] : 0) };
  };

  /* ---------- odvozené parametry ---------- */
  const H = z.prejezd + z.zdvih + z.prohluben;         // výška šachty
  /* VÝŠKA PODLAŽÍ SE POČÍTÁ Z PATER, NE Z NÁSTUPIŠŤ (9. 9. 2026).
   *
   * Do 9. 9. tu stálo `z.zdvih / (z.nastupiste - 1)`, protože platilo
   * „jedno nástupiště = jedno patro". U průchozí šachty to přestává platit:
   * patro má nástupiště na čelní i na zadní stěně, takže nástupišť je až
   * dvakrát tolik co pater a výška podlaží by vyšla poloviční. Počet pater
   * proto u průchozí šachty zadává obchodník (postřeh J. V. 9. 9. 2026);
   * u běžné šachty se dál bere počet nástupišť, takže se nemění ani koruna.
   *
   * Pod dvě patra se nedělí: při jednom patře by šlo o dělení nulou
   * a při nule o záporné číslo, které by prolezlo do všech navazujících
   * rozměrů. Nula je poctivější — je vidět, že zadání není hotové. */
  /* Počet nástupišť se od 9. 9. 2026 bere přes `nastupisteCelkem` — u průchozí
   * šachty je to součet čelní (A) a zadní (C) stěny, jinde přesně to, co je
   * v zadání. Celý výpočet dál pracuje s tímhle jedním číslem. */
  const nastupist = nastupisteCelkem(z);
  const pater = patraProVypocet(z);
  /* Nástupiště na ZADNÍ stěně (nález V37, 14. 9. 2026). U neprůchozí šachty
   * je jich nula, takže se všechno, co na tomhle čísle visí, chová přesně
   * jako dosud — to je podmínka, aby se nepohnuly ceny stávajících zakázek. */
  const nastupistC = (z.pruchoziSachta && (+z.nastupisteC || 0) > 0) ? (+z.nastupisteC || 0) : 0;
  /* STĚNY S DVEŘMI (N46, zadání J. V. 24. 9. 2026). Čelní rám nese spojovací
   * plechy za každou stěnu, na které jsou dveře. Do 24. 9. se zdvojil, jakmile
   * byly dveře vzadu — i u průchozí šachty, která vpředu dveře nemá (A0C4). */
  const stenSDvermi = z.pruchoziSachta
    ? Math.max((nastupisteCelkem(z) - nastupistC > 0 ? 1 : 0) + (nastupistC > 0 ? 1 : 0), 1)
    : (nastupistC > 0 ? 2 : 1);
  const vyskaPodlazi = pater >= 2 ? z.zdvih / (pater - 1) : 0;
  /* ODSTUP SVĚTLÉ VÝŠKY 0,2 m (K9-N35 / #327, 24. 9. 2026). Předloha zakázky
   * 0216 má ve vzorci 0,25 m — je to překlep jednoho souboru, ostatní
   * předlohy i Excel mají 0,2 m. Konstanta je jen pojmenovaná, hodnota se
   * nemění (ceny uložených zakázek zůstávají). */
  const svetlaVyska = vyskaPodlazi - SVETLA_VYSKA_ODSTUP_M;
  const vyskaProsklene = z.zdvih + z.prejezd;

  /* ---------- profily a tabule (před materiálem světlíků, #560) ---------- */
  /* `profily` bez objektu (B126) výpočet neshodí — hlásí ho profilyNezname. */
  const PR = (z.profily && typeof z.profily === 'object') ? z.profily : {};
  const jSl = jekl(PR.sloupek), jPb = jekl(PR.precnikBok),
        jSp = jekl(PR.sloupekPortal), jPp = jekl(PR.precnikPortal),
        jSpj = jekl(PR.spojka), jLem = jekl(PR.lemovani);

  /* Rozměry tabulí zasklení. Stojí před terči a lakováním: plechové nadpraží
   * a boční pole (N58) mají tutéž plochu jako světlík a na materiálu
   * světlíků (#375) závisí terče a lišty. */
  const Asl = jSl.A / 1000, Bsl = jSl.B / 1000, Bpr = jPb.B / 1000, Apr = jPb.A / 1000;
  const gTerc = { hl: z.hloubka + Bpr * 2 - 0.01, sir: z.sirka + Bpr * 2 + 0.02, vys: z.roztec - 0.016 };
  const gLis = { hl: z.hloubka - Asl / 2 - 0.008, sir: z.sirka - Bsl * 2 - 0.008, vys: z.roztec - Apr - 0.008 };
  const g = terce ? gTerc : gLis;

  /* Režim opláštění a pásy stěn (#268). Stojí tady, protože z nich se určuje
   * materiál světlíků u dveří (#375) — a na něm visí terče a lišty. */
  const OPL_BEZ = 'bez', OPL_JINE = 'jine';
  const OPL_SKLA = ['C.skloBokyKc', 'C.skloCelniKc', 'C.skloVsg442Kc'];
  const oplRezim = ((z.oplasteni || {}).rezim === 'poStenach') ? 'poStenach' : 'standard';
  const stenaSirka = { A: g.sir, B: g.hl, C: g.sir, D: g.hl };
  /* Výchozí typ stěny = to, co by na ní bylo ve standardu. Čelní stěna nese
   * světlíky (celni), ostatní jsou boky a záda. */
  /* Jediné pravidlo pro výpočet i obrazovku — viz `oplasteniVychoziTyp`. */
  const oplVychoziTyp = (k) => oplasteniVychoziTyp(z, c, k);
  /* Pásy stěny s dolní a horní mezí, jak je jádro ořízne — bez plochy. Plochu
   * dopočítá `oplPasyStenyM2` níž; materiál světlíků potřebuje jen meze. */
  function oplPasyStenyMeze(k) {
    return oplasteniPasyMeze((z.oplasteni || {}).steny, k, vyskaProsklene, oplVychoziTyp)
      .map(p => ({ stena: p.stena, typ: p.typ, nazev: p.nazev, naklad: p.naklad, odM: p.odM, doM: p.doM }));
  }

  /* ---------- ČÍM SE VYPLNÍ SVĚTLÍKY U DVEŘÍ (#375, 30. 9. 2026) ----------
   *
   * Jedna odpověď pro světlík nad dveřmi i pro boky, pro každou stěnu s dveřmi
   * zvlášť (A čelní, C zadní u průchozí šachty):
   *   druh  — 'sklo' (lišty/terče, sklo stěny), 'deska' (Cetris nebo jiné:
   *           sazba typu, bez lišt a terčů), 'plech', 'stavba' (0 Kč),
   *           'bez' (nic),
   *   typ   — typ opláštění = ceníková cesta (OPLASTENI_TYPY), u desky
   *           „jiné" i s ručním názvem a sazbou.
   * Sklo: sklo stěny s dveřmi. Ve standardu A = sklo čelní stěny, C = sklo
   * zad; po stěnách typ skla té stěny (převažující podle výšky pásů), a není-li
   * stěna ze skla, sklo stěny ze standardu.
   * Materiál opláštění: stěny B, C, D — ve standardu sklo boků a zad; po
   * stěnách převažující typ podle plochy (výška pásu × šířka stěny; ruční
   * „jiné" se liší názvem i sazbou), „bez — dodá stavba" = zajistí stavba.
   * Shodu vyhrává typ, který je v číselníku OPLASTENI_TYPY výš. */
  const oplKlic = p => (p.typ === OPL_JINE
    ? (OPL_JINE + ':' + (p.nazev || 'bez názvu') + ':' + (+p.naklad || 0)) : p.typ);
  const oplPoradi = k => { const i = OPLASTENI_TYPY.findIndex(t => t.id === k); return i < 0 ? OPLASTENI_TYPY.length : i; };
  function svetlikSkloSteny(k) {
    const std = oplVychoziTyp(k);
    if (oplRezim !== 'poStenach') return std;
    const vahy = {};
    oplPasyStenyMeze(k).forEach(p => {
      if (OPL_SKLA.indexOf(p.typ) >= 0) vahy[p.typ] = (vahy[p.typ] || 0) + (p.doM - p.odM);
    });
    const nej = OPL_SKLA.filter(t => vahy[t] > 0).sort((a, b) => vahy[b] - vahy[a] || oplPoradi(a) - oplPoradi(b))[0];
    return nej || std;
  }
  function svetlikMaterialSten() {
    if (oplRezim !== 'poStenach') return { typ: oplVychoziTyp('B'), nazev: '', naklad: null };
    const vahy = {}, vzor = {};
    ['B', 'C', 'D'].forEach(k => oplPasyStenyMeze(k).forEach(p => {
      const klic = oplKlic(p);
      if (!vzor[klic]) { vzor[klic] = p; vahy[klic] = 0; }
      vahy[klic] += (p.doM - p.odM) * stenaSirka[k];
    }));
    const nej = Object.keys(vahy).filter(k => vahy[k] > 0)
      .sort((a, b) => vahy[b] - vahy[a] || oplPoradi(vzor[a].typ) - oplPoradi(vzor[b].typ))[0];
    if (!nej) return { typ: oplVychoziTyp('B'), nazev: '', naklad: null };
    const p = vzor[nej];
    return { typ: p.typ, nazev: p.typ === OPL_JINE ? (p.nazev || '') : '',
      naklad: p.typ === OPL_JINE ? (+p.naklad || 0) : null };
  }
  function svetlikRozres(volba, stena) {
    const out = (druh, typ, nazev, naklad) => ({ volba, druh, typ: typ || null,
      nazev: nazev || '', naklad: naklad == null ? null : naklad,
      klic: typ ? oplKlic({ typ, nazev, naklad }) : null });
    if (volba === 'sklo') return out('sklo', svetlikSkloSteny(stena));
    if (volba !== 'material') return out(volba, null);
    const m = svetlikMaterialSten();
    /* #560 (rozhodnutí J. V. 4. 11. 2026): stěny B, C, D „bez — dodá stavba"
     * → světlík „bez" (dřív druh „stavba": naše konstrukce, výplň 0 Kč). */
    if (m.typ === OPL_BEZ) return out('bez', OPL_BEZ);
    return out(OPL_SKLA.indexOf(m.typ) >= 0 ? 'sklo' : 'deska', m.typ, m.nazev, m.naklad);
  }
  const nadRozres = { A: svetlikRozres(nadVolba, 'A'), C: svetlikRozres(nadVolba, 'C') };
  const bokyRozres = { A: svetlikRozres(bokyVolba, 'A'), C: svetlikRozres(bokyVolba, 'C') };
  /* EFEKTIVNÍ VÝPLŇ (#560, rozhodnutí J. V. 4. 11. 2026). Světlík
   * z „materiálu opláštění", jehož stěny B, C, D jsou převážně „bez — dodá
   * stavba", je světlík „bez": žádná naše konstrukce (sloupek portálu,
   * krátké příčníky, terče a lišty, 0,5 h na boční světlík), počet bočních 0,
   * nad dveřmi jako „bez" i v Modelu 1 (−0,2 h na nástupiště, značka D19).
   * Materiál z jiných stěn (A u volby sklo) se to netýká. Odeslané nabídky
   * mají zmrazený výsledek (vypocetZ), volba „materiál" vznikla až po
   * zavedení otisku (#375 > 15. 9. 2026) — jejich čísla se nehnou. */
  const nadV = nadRozres.A.druh === 'bez' ? 'bez' : nadVolba;
  const bokyV = bokyRozres.A.druh === 'bez' ? 'bez' : bokyVolba;
  /* Excelová buňka D19 („světlík nad dveřmi"): sklo i materiál = zaškrtnuto.
   * Čte ji JEN napodobená chyba předlohy u hloubky bočního zasklení
   * (bocniHl, Model 1). Jestli je pole nad dveřmi opravdu sklo, říká od #375
   * `nadSklo` níž — materiál opláštění může být i deska. */
  const svetlik = VYPLN_SKLENA(nadV) ? 1 : 0;
  const nadPlech = nadV === 'plech' ? 1 : 0;
  const bokyPlech = bokyV === 'plech' ? 1 : 0;
  /* Počet světlíků na bocích dveří (#375): ruční, nebo nástupiště × 2;
   * starší zakázka strany × nástupiště. Při „bez" nula — žádná konstrukce. */
  const bokyKs = bokyV === 'bez' ? 0 : bokyPocet(z);
  const sirkaDveri = (z.cistyVstupMm + 2 * z.sirkaRamuMm + 2 * 20) / 1000;
  /* LEŠENÍ U-DOKOLA — odstup od šachty (nález V2, rozhodnuto J. V. 14. 9. 2026).
   *
   * Referenční odstup je 0,25 m podle novější předlohy 01/2026; soubor
   * Kornpfortstraße s 0,20 m je odchylka jednoho souboru, ne jiné pravidlo
   * (doloženo v test_kornpfortstrasse.js). Hodnota byla dosud zapsaná přímo
   * ve vzorci, takže se při hledání „jak se to počítá" pletla s jinými
   * dvacetinami v kódu (0,2 u sloupků, 0,2 u závitových tyčí). Teď je
   * pojmenovaná a stojí na jednom místě. */
  const leseniVez = H;
  const leseniU = (z.sirka + 0.5 + 2 * (z.hloubka + LESENI_ODSTUP_M)) * (z.prejezd + z.zdvih);

  /* ---------- hodiny navíc (montáž) ---------- */
  const hn = {
    vyska: (H - 21) * 0.5,
    sirka: z.sirka <= 2 ? 0 : H * 0.2,
    hloubka: z.hloubka <= 2 ? 0 : H * 0.2,
    sloupky: z.rohoveSloupky > 4 ? 8 + 4 + Math.max((H - 21) * 0.5, 0) * 2 : 0,
    nastupiste: nastupist - 6,
    exterier: D16 === 1 ? 0 : 8 + (H - 21) * 0.5 * 1.5,
    portaly: zapusteny ? 0 : nastupist,
    /* −0,2 h na nástupiště JEN při „bez" a JEN v Modelu 1 (předloha:
     * nezaškrtnutý světlík; Model 1 zůstává 1:1 Excel). Model 2 od 1. 10.
     * 2026 neubírá (rozhodnutí J. V., #378: „v modelu 2 přestaň ubírat 0,2 h
     * montáže na nástupiště v případě nadsvětlík bez"). Plech se montuje jako
     * světlík (N58); „zajistí stavba" od 30. 9. 2026 montáž neubírá v žádném
     * modelu (rozhodnutí J. V., #375 — volba v předloze není). */
    svetlik: (!fixes && nadV === 'bez' ? -1 : 0) * nastupist * 0.2,
    svetlikyBoky: bokyKs * 0.5,                      // #375: 0,5 h na každý boční světlík
  };
  const hodinyNavic = Object.values(hn).reduce((a, b) => a + b, 0);

  /* ---------- parametry konstrukce ---------- */
  const ramy = Math.ceil(H / z.roztec + 2 - 1e-9) + Math.abs(1 - D16); // počet rámů
  const portPricniky = 3 * nastupist;
  /* Každý boční světlík = sloupek portálu +1 a krátké příčníky +2 (#375;
   * dřív totéž na každou stranu každých dveří). */
  const sloupkyPortalu = bokyKs;
  const kratkePricniky = sloupkyPortalu * 2;
  const spojky = Math.ceil(H / 4 - 1e-9) * z.rohoveSloupky + z.rohoveSloupky;
  const pocetCilek = (ramy * 6 + portPricniky * 2 + kratkePricniky) * D16;

  /* ---------- profily (délky, hmotnosti, plochy) ---------- */

  const dSloupky = H * z.rohoveSloupky - 0.2 * z.rohoveSloupky;
  const dPricniky = (2 * z.hloubka + z.sirka) * ramy + z.sirka;
  const dSloupkyPortalu = 2.2 * sloupkyPortalu + (zapusteny ? 0 : nastupist * svetlaVyska * 2);
  const dPricnikyPortalu = portPricniky * z.sirka + sloupkyPortalu * (z.sirka - sirkaDveri) * 2;
  const dSpojky = spojky * 0.4;
  const dLemovani = ext ? 3 * H : 0;

  const profilyRows = [
    { nazev: 'Profil - sloupek',            m: dSloupky,          j: jSl },
    { nazev: 'Profil - příčníky bok/zadek', m: dPricniky,         j: jPb },
    { nazev: 'Profil - sloupek portálu',    m: dSloupkyPortalu,   j: jSp },
    { nazev: 'Profil - příčníky portálu',   m: dPricnikyPortalu,  j: jPp },
    { nazev: 'Profil - spojka sloupků',     m: dSpojky,           j: jSpj },
  ].map(r => ({ ...r, kg: r.m * r.j.kg, m2: r.m * r.j.m2 }));

  let profM = profilyRows.reduce((a, r) => a + r.m, 0);
  let profKg = profilyRows.reduce((a, r) => a + r.kg, 0);
  let profM2 = profilyRows.reduce((a, r) => a + r.m2, 0);
  const rezP = z.rezervaProfilyPct;
  profM *= 1 + rezP; profKg *= 1 + rezP; profM2 *= 1 + rezP;
  const lemKg = dLemovani * jLem.kg, lemM2 = dLemovani * jLem.m2;

  /* ---------- plechy (spoje) ---------- */
  const strana = ext ? 'ext' : 'int';
  const spojeRows = [
    { key: 'zadniRoh',       spoju: ramy * 2 },
    /* Spoje čelní strany se u PRŮCHOZÍ šachty počítají dvakrát (nález V37,
     * 14. 9. 2026): portály jsou na obou stěnách, takže i spoje. Neprůchozí
     * šachta a průchozí bez nástupišť C vycházejí přesně jako dosud. */
    { key: 'celni',          spoju: ((ramy - 1) * 2 - 2) * stenSDvermi },
    { key: 'predsazene',     spoju: zapusteny ? 0 : 8 * nastupist },
    { key: 'portPricniky',   spoju: portPricniky * 2 + kratkePricniky },
    { key: 'sloupkyPortalu', spoju: sloupkyPortalu },
    { key: 'spodniRamRoh',   spoju: 4 },
    { key: 'kotveni',        spoju: nastupist + 1 },
  ].map(r => {
    const s = SPOJE[r.key];
    // Oprava chyb šablony: D51/D52 měly obrácenou podmínku int/ext, G52 odkazoval na prázdné $D$3
    let ksNa1, kgNa1, m2Na1;
    if (fixes) {
      ksNa1 = s[strana].ks; kgNa1 = s[strana].kg; m2Na1 = s[strana].m2;
    } else {
      const inv = (r.key === 'spodniRamRoh' || r.key === 'kotveni');
      ksNa1 = inv ? (ext ? s.int.ks : s.ext.ks) : s[strana].ks;
      kgNa1 = s[strana].kg;
      m2Na1 = (r.key === 'kotveni') ? s.ext.m2 : s[strana].m2; // $D$3 bug -> vždy ext
    }
    return { key: r.key, spoju: r.spoju, ks: ksNa1 * r.spoju, kg: kgNa1 * r.spoju, m2: m2Na1 * r.spoju };
  });
  const cilkaKg = pocetCilek * 0.12;
  let plechyKs = spojeRows.reduce((a, r) => a + r.ks, 0) + pocetCilek;
  let plechyKg = spojeRows.reduce((a, r) => a + r.kg, 0) + cilkaKg;
  let plechyM2 = spojeRows.reduce((a, r) => a + r.m2, 0);
  const rezPl = z.rezervaPlechyPct;
  const plechyKgRez = plechyKg * (1 + rezPl);


  /* Druh je pro obě stěny stejný (sklo je sklem na A i C, materiál je týž),
   * liší se jen typ skla — proto stačí jedna značka. */
  const nadSklo = nadRozres.A.druh === 'sklo' ? 1 : 0;
  /* Krátké příčníky, na kterých sedí zasklení bočního světlíku (terče,
   * lišty). Deska je bez nich (rozhodnutí J. V. 30. 9. 2026); plech a
   * „zajistí stavba" je nesou jako dřív. */
  const kratkePricnikyZasklene = bokyRozres.A.druh === 'deska' ? 0 : kratkePricniky;

  /* ---------- terče / lišty / oplechování ---------- */
  const tercuBok = z.hloubka > 1.7 ? 3 : 2, tercuCelo = z.sirka > 1.7 ? 3 : 2;
  const terceKs = terce ? ramy * (tercuBok * 2 + tercuCelo) + tercuCelo * (portPricniky - nastupist) + kratkePricnikyZasklene : 0;
  const terceKg = terceKs * 0.15, terceM2 = terceKs * 0.008;

  const listyKs = terce ? 0 : ramy * 12 + nadSklo * nastupist * 4 + kratkePricnikyZasklene * 4;
  const listyBm = terce ? 0
    : (ramy - 1) * (z.hloubka * 6 + (z.sirka + z.hloubka * 2) * 2)
      + nadSklo * nastupist * (z.sirka + svetlaVyska - 2.2) * 2
      + kratkePricnikyZasklene * (1.1 + (z.sirka - sirkaDveri)) * 2;
  const listaKgBm = 8500 * ((20 / 1000 + 10 / 1000) * 1 / 1000);
  /* KOTVÍCÍ LIŠTY (nález V1, 2. 9. 2026 — zakázky CN-0348 i 2025-OPR-0640).
   * Předloha (list VZORCE, C60 = C59 a D60 = C60 × 0,1) bere 10 % z POČTU
   * KUSŮ a výsledek sečte s metry: dimenzionálně to nesedí, ale Model 1 je
   * 1:1 s předlohou VČETNĚ jejích chyb — to je celý smysl toho přepínače.
   * Model 2 počítá 10 % z DÉLKY, což ten řádek evidentně měl znamenat.
   * Ověřeno ve dvou různých zákaznických souborech, shodně (kusy).
   *
   * ROZHODNUTO (nález V25, J. V. 17. 9. 2026, varianta B): „správný je
   * výpočet Model 2: +10 % z délky a dále pracovat v bm."
   *
   * Tím se uzavírá rozpor předlohy, která si odporovala sama: v C60 vykazuje
   * kotvicí lišty 1 : 1 k vnějším (KALKULÁK C127 sčítá 204 + 204 = 408 ks),
   * ale do DÉLKY přičte jen 10 %. Obojí platit nemůže. Platí ta desetina:
   * kotvicí lišta NENÍ samostatný kus ke každé vnější, je to přídavek
   * materiálu na kotvení — a přídavek se měří v metrech, ne v kusech.
   *
   * `listyKs` proto počítá VÝHRADNĚ vnější lišty a kotvicí do něj nepatří.
   * Kdo by ho chtěl „opravit" na 408, ať nejdřív čte tenhle odstavec: byla
   * by to změna ceny (dvojnásobek metrů i kilogramů), ne oprava výkazu.
   * Hlídá `src/test_listy_kotvici.js`. */
  const listyKotviciBm = fixes ? listyBm * 0.1 : listyKs * 0.1;
  const listyCelkBm = listyBm + listyKotviciBm;
  const listyKg = listaKgBm * listyCelkBm;

  const oplDvereKs = 3 * nastupist;
  const oplDvereBm = (2.3 * 2 + sirkaDveri) * nastupist;
  const oplDvereKg = oplDvereBm * 0.8925, oplDvereM2 = oplDvereBm * 0.21;

  const podestKs0 = nastupist - 1;
  const podKg1 = 8.5 * (z.sirka + 0.06) * (vyskaPodlazi - svetlaVyska + 0.06);
  const podM21 = (z.sirka + 0.06) * (vyskaPodlazi - svetlaVyska + 0.06) * 2;
  const podestKs = podestKs0 * D16, podestKg = podKg1 * podestKs0 * D16, podestM2 = podM21 * podestKs0 * D16;

  const prechodoveAno = zVol.prechodove == null ? z.prechodovePlechy : zVol.prechodove;
  /* PLECHY MAJÍ VŽDY DVĚ POLOŽKY (16. 9. 2026, vyjádření J. V. z 5. kola:
   * „Pokud jsou zaškrtnuté plechy, pak vždy musí být zaškrtnuta i jejich
   * montáž a vice versa. Tzn. Plechy mají vždy 2 položky. Uprav.").
   *
   * Montáž měla od 11. 8. 2026 vlastní přepínač, aby šla objednat bez
   * materiálu. V praxi to znamenalo, že odškrtnutí plechů v Zadání šachty
   * nechalo montáž zaškrtnutou a ta šla do základní ceny za nástupiště,
   * přestože se žádné plechy nedodávaly — nález 5. kola. Montáž se proto
   * řídí VÝHRADNĚ materiálem a samostatně ji zapnout nejde.
   *
   * NOVÉ PRAVIDLO PLATÍ JEN PRO NOVÉ ZAKÁZKY (rozhodnutí J. V. 16. 9. 2026:
   * „nové pravidlo bude platit jen pro nové zakázky. zpětně neřeš."). Kdo
   * montáž ručně vypnul za starých pravidel, má `volitelne.prechMont` zapsané
   * — a takové zakázce se cena nemění, dokud se jí nikdo nedotkne. Nová
   * zakázka má v tom poli null a řídí se materiálem.
   *
   * Jakmile ale obchodník na plechy v takové zakázce klikne, pole se zahodí
   * (viz `volitelneToggle`) a zakázka přejde pod nové pravidlo. Bez toho by
   * v ní zůstal duch: montáž natrvalo vypnutá a žádný přepínač, kterým to
   * vrátit — samostatné zaškrtávátko montáže už neexistuje. */
  const prechMontAno = (zVol.prechMont != null) ? !!zVol.prechMont : prechodoveAno;
  /* MNOŽSTVÍ SE ŘÍDÍ TÝMŽ PŘEPÍNAČEM JAKO ZAHRNUTÍ (16. 9. 2026, nález J. V.:
   * „stále nám nefunguje zaškrtávání výchozích položek").
   *
   * Plechy mají dva přepínače: jeden v zadání šachty (`z.prechodovePlechy` —
   * „jsou tam vůbec?") a jeden ve Volitelných (`z.volitelne.prechodove` —
   * „v základní ceně, nebo za příplatek?"). O ZAHRNUTÍ rozhodoval ten druhý,
   * o MNOŽSTVÍ pořád ten první. Se zadáním vypnutým se tedy položka po
   * zaškrtnutí sice započetla, ale s množstvím 0 — a zároveň zmizela
   * z příplatků, protože zaškrtnutá položka se odtamtud vypouští.
   * Zákazník ji tak nedostal nabídnutou ANI ji nezaplatil v základní ceně.
   * Zaškrtávátko vypadalo, že nefunguje; ve skutečnosti ovládalo jen půlku.
   *
   * `prechodoveAno` je efektivní odpověď na „jsou tam plechy" — zaškrtnutím
   * ve Volitelných obchodník říká, že ano. Množství se proto počítá z něj.
   * Montáž má od 11. 8. 2026 vlastní přepínač právě proto, aby šla objednat
   * bez materiálu; kdyby se její množství dál řídilo materiálem, zůstala by
   * v tom případě na nule a ten přepínač by byl k ničemu. */
  /* STŘECHA PŘES NEJVYŠŠÍ MŮSTEK (#356, rozhodnutí J. V. 16. 10. 2026).
   * Je-li můstek i v nejvyšším nástupišti (počet můstků ≥ nadzemní
   * nástupiště — táž podmínka jako věta specifikace „přetažená i přes
   * nástupní můstek"), střecha EXT pokračuje nad ním až k fasádě: plocha
   * navíc = (šířka můstku + 0,2 m přesah jako u šachty) × hloubka můstku
   * (k fasádě bez přesahu). Jedna střecha = jedna položka zastřešení
   * i příplatku za měď. Nižší můstky kryje můstek nad nimi; bez rozměrů
   * se nepřičte nic (kontrola `mustekStrecha` to řekne). Zakázka bez můstku
   * nebo s můstky jen níž má plochu beze změny — Model 1 tím 1:1 zůstává. */
  const mustekNahore = ext && mustky > 0 && nastupist > 1 && mustky >= nastupist - 1;
  /* K3-N17: nekonečný rozměr (Infinity, „1e400" z importu) = nevyplněný */
  const mustekRozmer = v => (Number.isFinite(+v) && +v > 0 ? +v / 1000 : 0);
  /* #354: s novým ceníkem šířka = šířka šachty, délka jako v ceně (prázdná
   * = 1 000 mm); starý ceník (zamčené varianty) počítá střechu jako dřív. */
  const mustkyR = mustkyRozpad(z, c, fixes);
  const mustekSirka = mustkyR.novy ? mustkyR.sirkaMm / 1000 : mustekRozmer(z.mustekSirkaMm);
  const mustekHloubka = mustkyR.novy ? mustkyR.delkaMm / 1000 : mustekRozmer(z.mustekHloubkaMm);
  const strechaMustekM2 = (mustekNahore && mustekSirka && mustekHloubka) ? (mustekSirka + 0.2) * mustekHloubka : 0;
  const strechaM2 = (z.sirka + 0.2) * (z.hloubka + 0.1) + strechaMustekM2;
  /* ZASTŘEŠENÍ V NABÍDCE (K29-N1, rozhodnutí J. V. 20. 10. 2026: „pokud není
   * na zakázce střecha, tak zastřešení můstku nejspíš řešit nebudeme").
   * Jediné místo, kde se rozhoduje, zda střecha šachty do nabídky patří:
   * jen EXT, řádek ZASTŘEŠENÍ ŠACHTY (EXT) není vyřazený (`nepocitat`)
   * a jeho ruční množství není platná nula (prázdno není nula). Bez střechy
   * se nenabízí ani příplatek za měď (a s ním plocha stříšky nad můstkem)
   * a kontrola `mustekStrecha` mlčí. */
  const strechaNazev = 'ZASTŘEŠENÍ ŠACHTY (EXT)';
  const strechaPrepis = z.mnozstviPrepis ? z.mnozstviPrepis[strechaNazev] : null;
  const strechaPrepisJe = !(strechaPrepis === undefined || strechaPrepis === null || strechaPrepis === '');
  const zastreseniVNabidce = ext
    && !(Array.isArray(z.nepocitat) && z.nepocitat.map(String).indexOf(strechaNazev) >= 0)
    && !(strechaPrepisJe && +strechaPrepis === 0);
  /* MĚĎ PODLE RUČNÍ PLOCHY ZASTŘEŠENÍ (#451, rozhodnutí J. V. 21. 10. 2026).
   * Je-li řádek ZASTŘEŠENÍ ŠACHTY (EXT) v nabídce s ručně přepsaným
   * množstvím (platné číslo ≠ 0), bere příplatek za měď tuto plochu místo
   * vypočtené `strechaM2`. Stříška nad nejvyšším můstkem (#356) je součástí
   * téže střechy, takže v přepsané ploše už je — nic se nepřičítá (varianta
   * A, koordinace 21. 10.). Prázdný přepis = vypočtená plocha; vlastní ruční
   * množství mědi má dál přednost (mkPrip); zamčené varianty nese zmrazený
   * výsledek. */
  const medStrechaM2 = (zastreseniVNabidce && strechaPrepisJe && Number.isFinite(+strechaPrepis) && +strechaPrepis !== 0)
    ? +strechaPrepis : strechaM2;

  const prechKs = prechodoveAno ? nastupist : 0;
  const prechKsMont = prechMontAno ? nastupist : 0;
  const prechKg1 = 8500 * (0.1 * sirkaDveri * 0.002);
  const prechKg = prechKg1 * prechKs;

  /* ---------- spojovací materiál ---------- */
  const riplockM10 = (D16 === 1 ? 16 : 48) * ramy + portPricniky * 2 + sloupkyPortalu * 2 + spojky * 6 + nastupist * 8;
  const riplockM8 = spojky * 6 + sloupkyPortalu * 4;
  const nordlock = pocetCilek * 2;
  const sroubM6 = terceKs * 2;
  const sp = c.spojovaci;
  const spojovaciRows = [
    ['riplock M10', riplockM10, sp.riplockM10], ['riplock M8', riplockM8, sp.riplockM8],
    ['NordLock', nordlock, sp.nordlock], ['nýtovací matice M10', riplockM10 + nordlock, sp.nytM10],
    ['nýtovací matice M8', riplockM8, sp.nytM8], ['nýtovací matice M6', sroubM6, sp.nytM6],
    ['T šrouby', (ramy + 2) / 2 * 4 + nastupist * 4, sp.tSrouby],
    ['Šrouby M10', riplockM10 + nordlock, sp.sroubM10], ['Šrouby M8', riplockM8, sp.sroubM8],
    ['Šrouby M6', sroubM6, sp.sroubM6],
    ['Závitové tyče M12', Math.ceil((nastupist + 1) * 4 * 0.2 + 0.8 - 1e-9), sp.zavitTyc],
    ['Chem. kotvy', nastupist + 2, sp.chemKotva],
  ].map(([nazev, ks, cena]) => ({ nazev, ks, cena, celkem: ks * cena }));
  // vlastní položky spojovacího materiálu z ceníku (katalog / zakázka)
  const vlSpoj = (z.vlastniPolozky && Array.isArray(z.vlastniPolozky.spojovaci)) ? z.vlastniPolozky.spojovaci : [];
  vlSpoj.forEach(vl => spojovaciRows.push({
    nazev: vl.nazev, ks: +vl.mnozstvi || 0, cena: +vl.cena || 0,
    celkem: (+vl.mnozstvi || 0) * (+vl.cena || 0), vlastni: true,
  }));
  const spojovaciKc = spojovaciRows.reduce((a, r) => a + r.celkem, 0);
  const nytovaniKs = (riplockM10 + nordlock) + riplockM8 + sroubM6;

  /* BOČNÍ SVĚTLÍKY PO DVEŘÍCH (#375). Mezera vedle dveří (šířka stěny −
   * otvor dveří − 0,04 m) se dělí mezi světlíky: u dveří se dvěma má každý
   * půlku mezery, dveře s jedním stojí u sloupku a světlík vyplní celou
   * mezeru (rozhodnutí J. V. 30. 9. 2026, otázka 1). Kolik dveří je jak:
   *   se dvěma = max(0; min(N; 2 × dveře) − dveře), s jedním = min(N; dveře)
   *   − se dvěma, bez světlíku = dveře − min(N; dveře). */
  const dvereCelkem = Math.max(0, nastupist);
  const bokyDvereDva = Math.max(0, Math.min(bokyKs, 2 * dvereCelkem) - dvereCelkem);
  const bokyDvereJeden = Math.min(bokyKs, dvereCelkem) - bokyDvereDva;
  const bokyDvereBez = dvereCelkem - Math.min(bokyKs, dvereCelkem);
  const bokMezera = g.sir - sirkaDveri - 0.04;
  /* Plocha výplně boků = min(N; dveře) × mezera × 2,2 m. Zapsaná po
   * tabulích 1,1 m (dvě na světlík) tak jako do 30. 9., takže zakázka se
   * světlíky na jedné nebo obou stranách vyjde na haléř stejně jako dřív. */
  const bokyM2Rozlozeni = bokyKs > 0
    ? (4 * bokyDvereDva) * (bokMezera / 2) * 1.1 + (2 * bokyDvereJeden) * bokMezera * 1.1 : 0;
  /* ŠÍŘKA BOČNÍHO SVĚTLÍKU (#381, rozhodnutí J. V. 1. 10. 2026: „s návrhem
   * šířky bočního světlíku souhlasím, zapracuj ho pro model 2 (modelu 1 nic
   * neměň)"; výchozí odpovědi otázek 1–6 a 8 návrhu platí).
   *
   * Plocha výš je od D do 2D světlíků stejná (dveře s jedním světlíkem stojí
   * u sloupku, světlík přes celou mezeru) a obchodník neviděl proč. Teď vidí
   * šířku JEDNOHO světlíku:
   *   – PŘEDPOČÍTANÁ = plocha podle rozložení / (2,2 m × N) — jeden u dveří
   *     celá mezera, dva polovina, smíšené rozložení průměr. Dokud ji nikdo
   *     nepřepíše, platí plocha výš — cena se nehne ani o haléř, ani
   *     u starších zakázek (klíč chybí = předpočítaná);
   *   – RUČNÍ šířka (jen MODEL 2, jen při ručním počtu a aspoň jednom
   *     světlíku): plocha = N × šířka × 2,2 m pro všechny výplně (sklo,
   *     plech, materiál opláštění, zajistí stavba). Konstrukce (sloupky,
   *     příčníky, terče) a montáž se dál počítají po kusech.
   * MODEL 1 ruční šířku nečte (zůstává 1:1, rozhodnutí J. V.) a ani ji
   * nevydá — kontrola ji proto v Modelu 1 nehlídá a specifikace neuvádí.
   * Automatický počet (nástupiště × 2) ji ignoruje v obou modelech. */
  const bokySirkaMm = bokySirkaRucniMm(z);
  const bokySirkaPlati = !!fixes && bokyPocetRucne(z) && bokyKs > 0 && bokySirkaMm != null;
  const bokySirkaPredpocitana = bokyKs > 0 ? bokyM2Rozlozeni / (2.2 * bokyKs) : 0;
  const bokySirkaRucne = bokySirkaPlati ? bokySirkaMm / 1000 : null;
  const bokyM2 = bokySirkaPlati ? bokyKs * bokySirkaRucne * 2.2 : bokyM2Rozlozeni;

  /* PLECHOVÉ NADPRAŽÍ A BOČNÍ POLE Z PLECHU (N58, N58b). Plocha je táž
   * jako u světlíku: nad dveřmi šířka stěny × (světlá výška − 2,3 m) na
   * každé nástupiště (A i C), vedle dveří plocha boků výš. Záporná výška
   * (podlaží pod 2,5 m) se ořízne na nulu v obou modelech — v předloze
   * tahle volba není, takže není co zachovávat 1:1. */
  const nadPlechM2 = nadPlech * nastupist * g.sir * Math.max(svetlaVyska - 2.3, 0);
  const bokyPlechM2 = bokyPlech ? bokyM2 : 0;
  const vyplnPlechM2 = nadPlechM2 + bokyPlechM2;
  const vyplnPlechKg = vyplnPlechM2 * PLECH_NADPRAZI_KG_M2;

  /* ---------- lakování ---------- */
  const lakProfM2 = profM2 + (fixes ? lemM2 : 0);
  const lakProfBm = profM + (fixes ? dLemovani : 0);
  const lakOplechM2 = oplDvereM2 + (fixes ? podestM2 : podM21 * podestKs0) // šablona podesty negatuje jen v ceně, ne v lakování
    + vyplnPlechM2 * 2;                                   // N58: plech nad/vedle dveří, obě strany
  const lakPlechKs = plechyKs, lakPlechM2 = plechyM2;
  const L = c.lak;
  const lakovna = L.lakovnaProfilBm * lakProfBm + L.lakovnaListaBm * listyCelkBm
    + L.lakovnaM2 * (lakPlechM2 + lakOplechM2 + terceM2);
  const tomas = L.tomasProfilM2 * lakProfM2 + L.tomasListaBm * listyCelkBm
    + L.tomasPlechKs * lakPlechKs + L.tomasOplechM2 * lakOplechM2 + L.tomasTercKs * terceKs;
  // vlastní položky lakování z ceníku (katalog / zakázka) – přičítají se k oběma režimům
  const vlLakRows = ((z.vlastniPolozky && Array.isArray(z.vlastniPolozky.lakovani)) ? z.vlastniPolozky.lakovani : [])
    .map(vl => ({ nazev: vl.nazev, ks: +vl.mnozstvi || 0, cena: +vl.cena || 0,
                  celkem: (+vl.mnozstvi || 0) * (+vl.cena || 0), vlastni: true }));
  const lakVlastniKc = vlLakRows.reduce((a, r) => a + r.celkem, 0);
  /* CENA Z NABÍDKY LAKOVNY (#666, J. V. 18. 11. 2026 — audit #668 bod B2).
   * `C.lak.nabidkaKc` = částka řádku z nabídky lakovny pro tuto zakázku
   * (za šachtu). Vyplněné číslo NAHRADÍ výpočet lakování z ceníku (režim
   * lakovna / lakovna B); vlastní položky lakování se přičítají dál. Klíč
   * není ve vzoru ceníku (DEFAULT_CENIK), import ho tedy nedoplní —
   * chybí = počítá se jako dřív. Variantě ho zapíše jen ruční cena se
   * záznamem (rucni_ceny.js, RC_CASTKY_RADKU); server ho bez záznamu
   * nepustí (B112, rucniCenaPlati). */
  const lakNabidka = lakNabidkaCastka(L);
  const lakDleCeniku = L.rezim === 'tomas' ? tomas : lakovna;
  const lakovaniKc = (lakNabidka !== null ? lakNabidka : lakDleCeniku) + lakVlastniKc;

  /* SLOUPY NAVÍC POD MŮSTKY (#560, A-Q5 — J. V.: „To jsou jakly, stejné
   * jako v rozích šachty … naceňují se stejným způsobem jako sloupky
   * v šachtě a se stejnými dimenzemi"). Profil sloupku z Dimenze profilů,
   * rezerva profilů jako u sloupků šachty, materiál Kč/kg profilů
   * a lakování sazbou profilů (lakovna za bm, Tomáš za m²). Vlastní sazba
   * sloupů se nezavádí. Jen Model 2 (mustkyRozpad vrací 0 v Modelu 1). */
  const sloupyMustkuM = mustkyR.sloupyM * (1 + rezP);
  const sloupyMustkuKg = sloupyMustkuM * jSl.kg, sloupyMustkuM2 = sloupyMustkuM * jSl.m2;
  const sloupyMustkuLakKc = sloupyMustkuM > 0
    ? (L.rezim === 'tomas' ? (+L.tomasProfilM2 || 0) * sloupyMustkuM2 : (+L.lakovnaProfilBm || 0) * sloupyMustkuM) : 0;

  /* ---------- zasklení ---------- */
  const zadniKs = Math.ceil(vyskaProsklene / z.roztec - 1e-9);
  const zadniM2 = Math.max(zadniKs * g.sir * g.vys, vyskaProsklene * g.sir);
  const bocniKs = zadniKs * 2;
  const bocniHl = fixes ? g.hl : (svetlik ? gTerc.hl : gLis.hl);   // chyba šablony: D19 místo D18
  const bocniM2 = Math.max(bocniKs * g.hl * g.vys, 2 * vyskaProsklene * bocniHl);
  /* SVĚTLÍK SE POČÍTÁ K TÉ STĚNĚ, NA KTERÉ JE NÁSTUPIŠTĚ (#296, rozhodnutí
   * J. V. 22. 9. 2026: „zadní světlíky patří pochopitelně na zadní stěnu").
   *
   * Do 22. 9. stálo na tomhle řádku `svetlik * nastupist`, tedy součet
   * nástupišť A + C. Počet světlíků tím vycházel správně — je jich tolik,
   * kolik je nástupišť —, jenže VŠECHNY se sčítaly do položky „čelní stěna
   * (světlíky)". Zadní stěna si pak svůj pás odečítala, aby se plocha
   * nepočítala dvakrát.
   *
   * Dvě věci na tom byly špatně. Za prvé u průchozí šachty vycházela položka
   * čelní stěny větší než celá čelní stěna (na ostré zakázce 75,16 m² proti
   * 37,9 m²), což je v nabídce i v kontrole standardu nesmysl. Za druhé, a to
   * je ta dražší: čelní a zadní stěna mají u exteriérové šachty jiné sklo
   * a jinou sazbu, takže se zadní světlíky počítaly sazbou čelní stěny.
   *
   * Nástupišť na čelní straně je `nastupist − nastupistC`; u neprůchozí
   * šachty je `nastupistC` nula, takže se pro ni nemění vůbec nic. */
  const nadKsA = Math.max(nastupist - nastupistC, 0);
  const svetlikKs = nadSklo * nadKsA;
  /* ZÁPORNÁ PLOCHA SVĚTLÍKŮ — CHYBA PŘEDLOHY (nález N14, 19. kolo testů).
   *
   * Předloha počítá světlík nad dveřmi jako „co zbude nad dveřmi do stropu":
   * šířka tabule × (světlá výška − 2,3). Nehlídá ale, že rozdíl může vyjít
   * ZÁPORNĚ. Jakmile výška podlaží klesne pod 2,5 m, dveře o výšce 2,3 m se
   * do patra nevejdou a vzorec začne sklo ODEČÍTAT: plocha jde do minusu
   * a cena tiše klesá — a to hned třikrát, protože `skloCelniM2` vstupuje
   * i do práce opláštění a u exteriérové šachty do tmelení.
   *
   * Měřeno při zdvihu 12 m a 5 nástupištích se světlíkem nad dveřmi:
   *   5 pater → výška podlaží 3,00 m → +4,95 m²
   *   6 pater → 2,40 m → −0,99 m²
   *   8 pater → 1,71 m → −7,78 m²
   *   1 patro → 0 m    → −24,75 m²
   * Od v9.9.5 se počet pater u průchozí šachty zadává ručně, takže takový
   * vstup vznikne snadno.
   *
   * ROZHODNUTÍ J. V. 14. 9. 2026: „opravu světlíků proveď jen v modelu 2.
   * Model 1 ponech 1:1 a tuto chybu v něm zaeviduj."
   *
   * Model 1 tedy ZÁMĚRNĚ počítá dál i se zápornou plochou — je to chyba
   * předlohy a kompatibilní režim má být 1:1 s předlohou včetně jejích chyb,
   * jinak přepínač ztrácí smysl. Že se tak opravdu chová, drží test
   * v src/test_pruchozi_zadni.js; kdyby se to někdo pokusil „opravit"
   * i v Modelu 1, sada padne.
   *
   * Týká se to JEN zakázek se zaškrtnutým světlíkem nad šachetními dveřmi
   * (bez něj je `svetlikKs` nula). Nové nabídky ho mají od v9.9.6 odškrtnutý,
   * starší zakázky zaškrtnutý — tam to tedy hrozí. */
  const svetlikVyskaM = svetlaVyska - 2.3;
  const svetlikM2 = svetlikKs * g.sir * (fixes ? Math.max(svetlikVyskaM, 0) : svetlikVyskaM);
  /* Boční světlíky ze skla (N58b, #375): tabule po 1,1 m, dvě na světlík;
   * boky z plechu, desky nebo „zajistí stavba" sklem nejsou. */
  const bokySklo = bokyRozres.A.druh === 'sklo' ? 1 : 0;
  const svetlikBokKs = bokySklo * kratkePricniky;
  const svetlikBokM2 = bokySklo ? bokyM2 : 0;
  /* Pole nad dveřmi a vedle nich PO STĚNÁCH bez ohledu na výplň (#375) —
   * pro desku z materiálu opláštění, která sklem není, a pro Detail. Výška
   * pole nad dveřmi jako u světlíku (Model 1 i se zápornou, N14). */
  const nadVyskaM = fixes ? Math.max(svetlikVyskaM, 0) : svetlikVyskaM;
  const nadPoleM2 = { A: nadKsA * g.sir * nadVyskaM, C: nastupistC * g.sir * nadVyskaM };
  const bokNaDvereM2 = nastupist > 0 ? bokyM2 / nastupist : 0;
  const bokyPoleM2 = z.pruchoziSachta
    ? { A: bokNaDvereM2 * nadKsA, C: bokNaDvereM2 * nastupistC } : { A: bokyM2, C: 0 };

  /* PRŮCHOZÍ ŠACHTA: ZADNÍ STĚNA NENÍ CELÁ PROSKLENÁ (nález V37, 14. 9. 2026).
   *
   * Rozhodnutí J. V.: „U průchozí šachty se musí v případě nástupišť počítat
   * s tím, že v nich jsou portály + světlíky. Ostatní patra se počítají jako
   * plné zasklení."
   *
   * Do 14. 9. se zadní stěna zasklívala jako plná stěna i tam, kde do ní
   * vedou dveře — průchozí 2+2 vycházela na sklo úplně stejně jako neprůchozí
   * se čtyřmi nástupišti. Nástupiště na zadní stěně přitom znamená otvor:
   * sklo v něm není a nad ním je světlík, přesně jako na stěně čelní.
   *
   * Model je záměrně týž jako u čelní stěny, aby se obě stěny nepočítaly
   * každá jinak:
   *   – otvor = šířka dveřního otvoru × 2,3 m (táž výška, s jakou počítá
   *     oplechování dveří i sloupky portálu).
   *
   * ODEČÍTAJÍ SE JEN DVEŘE, NE PÁS NAD NIMI (#296, rozhodnutí J. V.
   * 22. 9. 2026: „zadní světlíky patří pochopitelně na zadní stěnu").
   *
   * Vývoj tohohle místa stojí za přečtení, protože se sem dvakrát vracelo
   * totéž z opačné strany:
   *
   *   · do 15. 9. 2026 se odečítal jen dveřní otvor po 2,3 m, ale pás nad
   *     ním se ZÁROVEŇ počítal jako světlík v čelní stěně (`svetlikKs` stál
   *     na součtu nástupišť A + C). Tatáž plocha byla v ceně dvakrát —
   *     na zadání 9001 to dělalo 75,49 m² místo 68,69;
   *   · 15. 9. (nález O10/V40) se proto pás od zadní stěny odečetl. Dvojí
   *     počítání zmizelo, jenže plocha zůstala v položce ČELNÍ stěny —
   *     a ta u průchozí šachty vycházela větší než celá čelní stěna;
   *   · 22. 9. se světlíky rozdělily podle stěn (viz `svetlikKs` výš).
   *     Zadní pás tím přestal být v čelní položce, takže se od zadní stěny
   *     nemá co odečítat: je to obyčejné sklo zadní stěny nad dveřmi.
   *
   * Zůstává tedy odečet dveří. Plocha pásu se dál vypisuje v Detailu
   * výpočtu (`svetlikyZadni`) — je užitečné vidět, kolik ze zadního skla
   * leží nad dveřmi —, ale do odečtu nevstupuje.
   *
   * Neprůchozí šachta a průchozí s nulou nástupišť C musí vyjít přesně jako
   * dosud: `nastupistC` je pak 0 a obě čísla níž vycházejí na nulu. */
  const zadniOtvorM2 = sirkaDveri * 2.3;
  const svetlikZadniKs = nadSklo * nastupistC;
  const svetlikZadniM2 = svetlikZadniKs * g.sir * (fixes ? Math.max(svetlikVyskaM, 0) : svetlikVyskaM);
  const zadniPortalyM2 = nastupistC * zadniOtvorM2;
  /* Ubrat nejde víc, než na stěně je — u nízké šachty s mnoha nástupišti by
   * jinak vyšlo záporné sklo. */
  const zadniPlneM2 = Math.max(zadniM2 - zadniPortalyM2, 0);

  /* ---------- plocha zasklení PO STĚNÁCH (#268, 18. 9. 2026) ----------
   *
   * PŘÍPRAVNÝ KROK, KTERÝ NESMÍ ZMĚNIT ANI HALÉŘ. Připravovaný režim
   * „opláštění po stěnách" (viz NAVRH_ZASKLENI_PROHLUBNE) potřebuje u každé
   * stěny vlastní typ a rozsah. Dnes se ale plocha počítá ze tří čísel, ve
   * kterých se OBĚ BOČNÍ STĚNY sčítají dohromady — B a D tedy nejde
   * rozlišit. Tenhle krok je rozpojí a nic víc; součty zůstávají stejné,
   * takže regrese na uložených zakázkách musí sedět na haléř.
   *
   * Značení podle zadání J. V.: stojím na nástupišti čelem ke dveřím,
   *   A = čelní (dveře)   B = boční   C = zadní   D = boční
   * po směru hodinových ručiček. Táž abeceda jako u nástupišť A/C.
   *
   * POZOR NA DĚLENÍ DVĚMA. `bocniM2` má v sobě `Math.max` přes OBĚ stěny
   * najednou — počítá se maximum ze součtu tabulí a ze součinu výšky,
   * nikoli maximum po jedné stěně. Půlka výsledku je proto jediný věrný
   * způsob, jak z toho udělat dvě stěny; kdyby se `Math.max` počítal zvlášť
   * pro B a D, vyšlo by u některých zadání jiné číslo. Rozpojení podle
   * skutečných rozměrů přijde na řadu teprve s režimem po stěnách, kde
   * se stejně bude počítat po pásech.
   *
   * Portály a světlíky: A nese světlík nad dveřmi i po stranách; C už má
   * své portály odečtené v `zadniPlneM2`. */
  const skloStenaB = bocniM2 / 2;
  /* PRŮCHOZÍ ŠACHTA: PRAVIDLO NÁSTUPIŠŤ (N45, N46 — zadání J. V. 24. 9. 2026).
   *
   * „Nástupiště obsahuje světlíky, dveře, portály s plechy a nástupní plechy.
   * Nástupiště je všude tam, kde jsou dveře. Kde dveře nejsou, je provedeno
   * opláštění zvoleným materiálem po celé ploše." Platí pro čelní (A) i zadní
   * (C) stěnu stejně, ve standardu i v režimu po stěnách.
   *
   * Stěna A/C má výšku prosklení (zdvih + přejezd); prohlubeň do ní nepatří
   * (má vlastní sokl). Dělí se na patra podle skutečných výšek: každé patro
   * pod nejvyšší stanicí má pás o výšce podlaží, NEJVYŠŠÍ patro má pás
   * o výšce přejezdu (hlava šachty nad poslední stanicí). Pás patra s dveřmi
   * na té stěně je nástupiště — sklo jen ve světlících (nad dveřmi, po
   * stranách); pás bez dveří se opláští celý. Portál s plechy a nástupní
   * plech se počítají za všechny dveře A i C jako dosud.
   *
   * Zadání nese jen POČTY dveří na stěnách, ne jejich patra. Pro nejvyšší
   * patro se proto bere: má-li čelní stěna nějaké dveře, jsou nahoře vpředu,
   * jinak vzadu. U neprůchozí šachty (dveře v každém patře vpředu, vzadu
   * žádné) vychází přesně totéž co dřív — čelní stěna jen světlíky, zadní
   * celá; proto se tahle větev pouští jen u průchozí šachty.
   *
   * Do 24. 9. se čelní stěna počítala jen ze světlíků (A0C4: čelní stěna bez
   * opláštění, levnější než A4C0) a zadní jako celá stěna mínus otvory dveří
   * (sklo i kolem zadních dveří, kde je zároveň portál s plechy). Boční
   * světlíky všech dveří šly do čelní stěny (N45). */
  /* `stenyBezSvetliku` = plocha stěn BEZ světlíků u dveří — základ pásů
   * v režimu po stěnách. Světlíky se od #375 oceňují zvlášť materiálem své
   * výplně (svetlikRozres), ne poměrem výšek pásů stěny, na které jsou. */
  let skloSteny, stenyBezSvetliku, nastupisteSten = null;
  if (z.pruchoziSachta) {
    const nA = Math.max(nastupist - nastupistC, 0);
    const horniA = nA > 0, horniC = !horniA && nastupistC > 0;
    const vpPas = pater >= 2 ? vyskaPodlazi : 0;
    const nizsich = Math.max(pater - 1, 0);
    const plochaNaMetr = vyskaProsklene > 0 ? zadniM2 / vyskaProsklene : 0;
    const plne = (nDveri, nahore) => {
      const dole = Math.min(Math.max(nDveri - (nahore ? 1 : 0), 0), nizsich);
      return plochaNaMetr * ((nizsich - dole) * vpPas + (nahore ? 0 : z.prejezd));
    };
    const bokNaDvere = nastupist > 0 ? svetlikBokM2 / nastupist : 0;
    /* Rozpad pro Detail výpočtu: co je na každé stěně nástupiště a co plné. */
    nastupisteSten = {
      vyskaPodlazi: vpPas, prejezd: z.prejezd, pater,
      A: { dvere: nA, nahore: horniA, svetliky: svetlikM2 + bokNaDvere * nA, plne: plne(nA, horniA) },
      C: { dvere: nastupistC, nahore: horniC, svetliky: svetlikZadniM2 + bokNaDvere * nastupistC, plne: plne(nastupistC, horniC) },
    };
    skloSteny = {
      A: svetlikM2 + bokNaDvere * nA + plne(nA, horniA),
      B: skloStenaB,
      C: svetlikZadniM2 + bokNaDvere * nastupistC + plne(nastupistC, horniC),
      D: skloStenaB,
    };
    stenyBezSvetliku = { A: plne(nA, horniA), B: skloStenaB, C: plne(nastupistC, horniC), D: skloStenaB };
  } else {
    skloSteny = {
      A: svetlikM2 + svetlikBokM2,
      B: skloStenaB,
      C: zadniPlneM2,
      D: skloStenaB,
    };
    stenyBezSvetliku = { A: 0, B: skloStenaB, C: zadniPlneM2, D: skloStenaB };
  }

  /* MATERIÁL OPLÁŠTĚNÍ NA ČELNÍ STĚNĚ JDE DO ŘÁDKU BOKŮ A ZAD (#375). Je to
   * materiál stěn B, C, D — ve standardu sklo boků a zad (venku dvojsklo),
   * ne sklo čelní stěny, kterým se do 30. 9. počítal. Stěna C řádek boků
   * a zad nese sama. V režimu po stěnách se světlíky oceňují zvlášť níž. */
  const materialNaA = oplRezim === 'poStenach' ? 0
    : (nadV === 'material' ? svetlikM2 : 0)
      + (bokyV === 'material' ? (z.pruchoziSachta ? bokNaDvereM2 * nadKsA : svetlikBokM2) : 0);
  const skloBokyZadniM2 = skloSteny.B + skloSteny.D + skloSteny.C + materialNaA;
  const skloCelniM2 = skloSteny.A - materialNaA;
  const skloCelkemM2 = skloBokyZadniM2 + skloCelniM2;
  const skloRada = skloVolba(z, c);   // typ skla podle šachty a zasklení (9. 9. 2026)

  /* ---------- ZÁKLAD PLOCHY PRO REŽIM PO STĚNÁCH (#295) ----------
   *
   * ROZHODNUTÍ J. V. 21. 9. 2026, varianta (b): „otvory dveří a portálů
   * odečti".
   *
   * `skloSteny.A` je plocha SKLA v čelní stěně, jak ji zná standardní model —
   * tedy jen světlík nad dveřmi a po stranách. To je pro standard správně:
   * zbytek čelní stěny zabírají dveře a portály, které se nesklí. V režimu po
   * stěnách si ale obchodník vybírá opláštění pro CELOU stěnu, takže u šachty
   * bez světlíků vycházela čelní stěna na NULU (#294) — sklo přes celou stěnu
   * bylo zdarma.
   *
   * Nově se u čelní stěny bere plocha celé stěny MÍNUS dveřní otvory. Vzorec
   * není nový: přesně takhle se už počítá ZADNÍ stěna u průchozí šachty
   * (`zadniPlneM2` pár řádků výš), takže obě strany s nástupišti se teď
   * počítají stejně.
   *
   * Otvor je `sirkaDveri * 2.3`, kde `sirkaDveri` UŽ OBSAHUJE rámy (čistý
   * vstup + 2× šířka rámu + 2× 20 mm), takže „dveře a portály" jsou v tom
   * čísle oba. Nástupišť na čelní straně je `nastupist − nastupistC`:
   * u neprůchozí šachty jsou všechna, u průchozí se ta na zadní straně
   * odečtou — jinak by se na čelní stěně odečetly otvory, které jsou vzadu.
   *
   * STANDARDNÍ MODEL SE TÍM NEMĚNÍ. `skloSteny` zůstává, jak byl; tohle je
   * samostatný základ, který se použije jen v režimu po stěnách. Cena mimo
   * tenhle režim je proto na haléř stejná jako dřív.
   *
   * Vedlejší důsledek, který je potřeba říct nahlas: ZAPNUTÍ REŽIMU PO
   * STĚNÁCH UŽ CENOU HNE — u čelní stěny nahoru. Do 21. 9. 2026 to byla
   * podmínka návrhu; rozhodnutí J. V. ji vědomě ruší, protože „počítá se
   * skutečná plocha". Drží to test_oplasteni_zapnuti.js. */
  /* OD 24. 9. 2026 (N46): „stejné pravidlo platí i po stěnách" (J. V.).
   * Základ po stěnách = plochy stěn podle pravidla nástupišť výš: patro
   * s dveřmi nese jen světlíky, zbytek stěny se opláští zvoleným materiálem.
   * Tím se mění rozhodnutí 21. 9. (#295 b, celá čelní stěna mínus otvory
   * dveří): kolem dveří je portál s plechy, ne opláštění. */
  const oplZakladSteny = {
    A: skloSteny.A,
    B: skloSteny.B,
    C: skloSteny.C,
    D: skloSteny.D,
  };

  /* ---------- OPLÁŠTĚNÍ PO STĚNÁCH (#268, druhý krok) ----------
   *
   * Každá stěna může mít vlastní typ opláštění a rozdělení na pásy.
   * Rozhodnutí J. V. 18. 9. 2026:
   *   · sazby práce a tmelení se počítají PO CELÉ PLOŠE, ne po typech,
   *   · ořez tabulí se řídí tím, co zadá obchodník — dělicí výška platí,
   *     jak ji napsal, a počítá se skutečná plocha.
   *
   * PLOCHA STĚNY SE NEPŘEPOČÍTÁVÁ. Bere se ta, kterou jádro spočítalo
   * dosavadní cestou (`skloSteny`), a pásy si ji dělí POMĚREM VÝŠEK. Je to
   * schválně: dnešní plochy mají v sobě `Math.max` a odečty portálů, takže
   * počítat je znovu jako šířka × výška by dalo jiná čísla a přepnutí režimu
   * by hnulo cenou. Takhle platí, že zapnutí režimu beze změny zadání
   * nezmění ani haléř — a to se dá otestovat.
   *
   * Prohlubeň je jediné místo, kde plocha PŘIBÝVÁ: záporná dolní mez sahá
   * pod úroveň nástupu, kam dnešní výpočet nesahá vůbec. Připočítá se
   * skutečnou šířkou stěny.
   *
   * SVĚTLÍKY U DVEŘÍ DO PÁSŮ NEPATŘÍ (#375, rozhodnutí J. V. 30. 9. 2026).
   * Do 30. 9. byly součástí plochy stěny A (u průchozí i C) a pásy si je
   * rozdělily poměrem výšek — u Cetrisu byl „skleněný" světlík z Cetrisu,
   * u „bez — dodá stavba" za 0 Kč a stěna o dvou pásech ho rozdělila i do
   * pásu, ve kterém není. Pásy si teď dělí plochu stěny BEZ světlíků
   * (`stenyBezSvetliku`) a světlíky se připočtou níž svým materiálem. Pole
   * `zakladSten` ve výsledku nese dál celou plochu stěny se skleněnými
   * světlíky — ze standardu, ať je vidět, co ke stěně patří. */
  const oplZakladPasu = stenyBezSvetliku;
  const oplPasyStenyM2 = (k) => oplPasyStenyMeze(k).map(p => {
    /* Nad nulou se bere PODÍL na dnešní ploše stěny, pod nulou skutečná
     * plocha — tam dnešní výpočet nesahá, takže není z čeho brát podíl. */
    const nadNulou = Math.max(p.doM, 0) - Math.max(p.odM, 0);
    const podNulou = Math.min(p.doM, 0) - Math.min(p.odM, 0);
    const m2 = (vyskaProsklene > 0 ? oplZakladPasu[k] * (nadNulou / vyskaProsklene) : 0)
      + podNulou * stenaSirka[k];
    return Object.assign(p, { m2 });
  });

  const oplPasy = oplRezim === 'poStenach'
    ? ['A', 'B', 'C', 'D'].reduce((a, k) => a.concat(oplPasyStenyM2(k)), [])
    : [];

  /* SVĚTLÍKY U DVEŘÍ PO STĚNÁCH (#375): pole nad dveřmi a vedle nich, každé
   * na své stěně (A, u průchozí šachty i C) a svým materiálem. Plech jde do
   * plechů dveří, „zajistí stavba" a „bez" nikam. */
  const oplSvetliky = [];
  if (oplRezim === 'poStenach') {
    [['nad', nadRozres, nadPoleM2], ['boky', bokyRozres, bokyPoleM2]].forEach(([kde, rz, pole]) => {
      ['A', 'C'].forEach(k => {
        const r = rz[k], m2 = pole[k];
        if (!m2 || (r.druh !== 'sklo' && r.druh !== 'deska')) return;
        oplSvetliky.push({ kde, stena: k, druh: r.druh, typ: r.typ, klic: r.klic,
          nazev: r.nazev, naklad: r.naklad, m2 });
      });
    });
  }

  /* Součet ploch podle TYPU — nabídka se tím nerozdrobí na osm skoro
   * stejných řádků. „bez" se nepočítá nikam: stěnu dodá stavba. */
  const oplPodleTypu = {};
  oplPasy.forEach(p => {
    if (p.typ === OPL_BEZ) return;
    /* U typu „jiné" je součástí klíče i SAZBA, ne jen název (oprava
     * 21. 9. 2026, revize téhož dne).
     *
     * Do té doby se slévaly podle samotného názvu a sazba se brala z PRVNÍHO
     * pásu. Dvě stěny „Trapézový plech" za různou cenu — což je běžné, když
     * je na jedné straně jiná tloušťka nebo povrch — se tak spočítaly obě
     * za tu levnější a nikde to nebylo vidět: v kalkulaci byl jeden řádek
     * se správnou plochou a tichým podhodnocením ceny.
     *
     * Dva řádky se stejným názvem a jinou sazbou vypadají v nabídce divně,
     * ale to je na obchodníkovi, aby je pojmenoval jinak. Tichá ztráta peněz
     * je horší než divně vypadající nabídka. */
    const klic = oplKlic(p);
    if (!oplPodleTypu[klic]) oplPodleTypu[klic] = { typ: p.typ, nazev: p.nazev, m2: 0, naklad: p.naklad };
    oplPodleTypu[klic].m2 += p.m2;
  });
  /* Světlíky u dveří (#375) se přidají ke svému typu — skleněný světlík
   * k řádku téhož skla, deska k řádku Cetrisu nebo „jiné" téhož názvu
   * a sazby. Nabídka tím nedostane žádný nový řádek. */
  oplSvetliky.forEach(p => {
    if (!oplPodleTypu[p.klic]) oplPodleTypu[p.klic] = { typ: p.typ, nazev: p.nazev, m2: 0, naklad: p.naklad };
    oplPodleTypu[p.klic].m2 += p.m2;
  });
  /* Plocha, ze které se počítá PRÁCE a TMELENÍ: po celé ploše (J. V.), tedy
   * i přes typy — ale bez stěn, které nedodáváme. Světlíky u dveří k ní
   * patří (sklo i deska jsou naše opláštění). */
  /* RUČNÍ PŘEPIS PLOCHY SKLA POSUNE I PRÁCI A TMELENÍ (P3 / K19-N105,
   * 1. 10. 2026). V Excelu je PRÁCE OPLÁŠTĚNÍ součtem buněk ploch skel
   * a TMELENÍ navazuje na sklo, takže ruční úprava plochy skla posune
   * i práci. Aplikace brala plochu práce vždy z geometrie a přepis platil
   * jen na řádku skla (K19T-C071: sklo boků přepsáno na 93,2 m², práce
   * 213,8 m², Excel 120,6 m²). Ve standardním režimu se proto berou
   * EFEKTIVNÍ plochy skel — přepis řádku skla boků/zad a čelního skla
   * (`mnozstviPrepis[název]`, týž klíč a táž sémantika „prázdno není nula"
   * jako v mkItem), jinak vypočtená hodnota. Bez přepisu beze změny
   * (Model 1 zůstává 1:1). Ruční přepis přímo na řádku PRÁCE / TMELENÍ má
   * dál přednost (mkItem). Režim po stěnách beze změny — jiná výška
   * prosklení patří tam, ne do přepisu. Příplatky VSG / SKN od #392 taky
   * z efektivních ploch — viz níž. */
  const skloPrepisM2 = (nazev) => {
    const p = z.mnozstviPrepis ? z.mnozstviPrepis[nazev] : null;
    const plati = (typeof prepisPlati === 'function') ? prepisPlati(p) : p != null;
    return plati ? +p : null;
  };
  const skloBokyPrepis = oplRezim === 'poStenach' ? null : skloPrepisM2(skloRada.boky.nazev);
  const skloCelniPrepis = oplRezim === 'poStenach' ? null : skloPrepisM2(skloRada.celni.nazev);
  const oplZPrepisuSkla = skloBokyPrepis != null || skloCelniPrepis != null;
  const oplPlochaCelkem = oplRezim === 'poStenach'
    ? oplPasy.reduce((a, p) => a + (p.typ === OPL_BEZ ? 0 : p.m2), 0)
      + oplSvetliky.reduce((a, p) => a + p.m2, 0)
    : (oplZPrepisuSkla
      ? (skloBokyPrepis != null ? skloBokyPrepis : skloBokyZadniM2) + (skloCelniPrepis != null ? skloCelniPrepis : skloCelniM2)
      : skloCelkemM2);
  /* PLOCHA SKLA PRO PŘÍPLATKY VSG A SKN V REŽIMU PO STĚNÁCH (N50,
   * hloubkový test 24. 9. 2026). Příplatky se do té doby počítaly
   * z plochy standardního zasklení i tam, kde je stěna z Cetrisu nebo ji
   * dodá stavba („bez") — u čtyř stěn „bez" vyšlo VSG i SKN přes 105 m².
   * Po stěnách se teď berou jen skleněné pásy: fólie VSG ze všech skel,
   * SKN (náhrada izolačního dvojskla) jen z pásů „Dvojsklo". Ve standardním
   * režimu beze změny — Model 1 zůstává 1:1. Od #375 se berou pásy i světlíky
   * u dveří (skleněný světlík je sklo, deska ne). */
  /* PŘÍPLATKY VSG A SKN Z RUČNĚ PŘEPSANÉ PLOCHY SKLA (#392, schváleno
   * J. V. 2. 10. 2026; navazuje na P3). Ve standardním režimu se berou
   * EFEKTIVNÍ plochy jako u PRÁCE a TMELENÍ: fólie VSG = sklo celkem
   * (přepis řádku skla boků/zad a čelního skla, jinak vypočtená plocha),
   * SKN = sklo boků a zad (přepis, jinak vypočtená plocha). Bez přepisu
   * beze změny (Model 1 1:1), po stěnách beze změny, ruční přepis množství
   * příplatku má dál přednost (mkPrip). */
  const oplSkloPlochy = oplPasy.concat(oplSvetliky);
  const skloBokyEfM2 = skloBokyPrepis != null ? skloBokyPrepis : skloBokyZadniM2;
  const skloCelniEfM2 = skloCelniPrepis != null ? skloCelniPrepis : skloCelniM2;
  const vsgFolieM2 = oplRezim === 'poStenach'
    ? oplSkloPlochy.reduce((a, p) => a + (OPL_SKLA.indexOf(p.typ) >= 0 ? p.m2 : 0), 0)
    : (oplZPrepisuSkla ? skloBokyEfM2 + skloCelniEfM2 : skloCelkemM2);
  const sknM2 = oplRezim === 'poStenach'
    ? oplSkloPlochy.reduce((a, p) => a + (p.typ === 'C.skloBokyKc' ? p.m2 : 0), 0)
    : skloBokyEfM2;

  /* ---------- montáž + projekce ---------- */
  const montazHod1 = z.montazZakladHod + hodinyNavic + z.montazAtypHod;
  const montazHod = montazHod1 * 4;
  /* Zasklení mezi příčníky = projekce navíc (9. 9. 2026, zadání J. V.:
   * „při zasklení mezi příčníky připočítávej k základu projekce 4 hodiny
   * navíc"). Sklo do rámečku znamená navrhnout a zakreslit lišty, což je
   * práce v kanceláři, ne na stavbě. Hodiny se PŘIČÍTAJÍ k zadání, nezapisují
   * se do něj: pole „Projekce – základ" patří obchodníkovi a přepsat mu ho
   * by znamenalo, že po přepnutí zpět na terče zůstane navýšené. Sazba je
   * v ceníku (C.zaskleniListyProjHod), takže cestuje se zakázkou a jde
   * změnit v Nastavení — stejně jako hodina cesty mimo Prahu u projekce.
   * Prázdná nebo nulová hodnota v ceníku znamená výchozí 4 hodiny (týž vzorec
   * jako u hodiny cesty mimo Prahu): ceník v repozitáři je vynulovaný a starší
   * ceníky položku vůbec nemají — obojí musí počítat stejně jako po vyplnění. */
  const listy = z.zaskleni === 'mezi příčníky';
  const zaskleniProjHod = listy ? (+c.zaskleniListyProjHod || 4) : 0;
  const projekceHod = z.projekceZakladHod + z.projekceAtypHod + zaskleniProjHod;

  /* ---------- položky kalkulace ---------- */
  const m = c.marze;
  /* Rejstřík všech názvů, které v tomhle běhu vznikly – včetně položek, které
   * se nakonec do výsledku nedostanou (nevybrané příplatky). Ruční přepisy
   * (mnozstviPrepis / cenyPrepis / nazvyPrepis) jsou klíčované právě názvem,
   * takže po přejmenování položky v ceníku zůstane přepis viset na klíči, který
   * už nic nepotká. Rejstřík umožňuje takové sirotky najít – viz prepisy.js (#4). */
  const nazvyPolozek = [];
  const zapisNazev = n => { if (n != null && nazvyPolozek.indexOf(n) === -1) nazvyPolozek.push(n); };
  /* Dodatkový text k položce (#267). Bydlí v CENÍKU, aby se u další nabídky
   * předvyplnil sám, ale klíčuje se PŮVODNÍM NÁZVEM POLOŽKY, ne ceníkovou
   * cestou.
   *
   * Proč: dvě různé položky můžou sdílet tutéž sazbu — „MADLA NA BOČNÍCH
   * STĚNÁCH" a „MADLA NA ZADNÍ STĚNĚ" obě počítají z `C.priplatky.madlaBmKc`.
   * S klíčem podle cesty by text napsaný u jedné vyskočil i u druhé, a to
   * jsou v nabídce dva různé výrobky. Název je navíc týž klíč, jakým se už
   * klíčují ruční přepisy množství, cen a názvů — jeden zvyk, ne dva.
   *
   * Čte se přímo z dat: `cenikPopis()` je v jiném modulu a v Node by tu
   * nebyl vidět, takže by jádro v testech vracelo prázdno a v aplikaci text.
   * Jediným zapisovatelem zůstává `cenikPopisNastav()`. */
  const popisZCeniku = (nazev) => {
    if (!nazev || !c || !c.popisy) return '';
    const v = c.popisy[String(nazev)];
    return (typeof v === 'string') ? v : '';
  };
  /* Jazykové varianty dodatkového textu (#379, K18-N96): { en, de, fr },
   * jen vyplněné. Vlastnost dostane jen položka, která variantu má — výstup
   * výpočtu bez variant zůstává beze změny (Model 1, zmrazené otisky). Do
   * zmrazeného výsledku odeslané nabídky se dostanou s ním, takže co se
   * odeslalo, to drží — stejně jako český text. */
  const popisJazykyZCeniku = (nazev) => {
    const j = (nazev && c && c.popisyJazyky) ? c.popisyJazyky[String(nazev)] : null;
    if (!j || typeof j !== 'object') return null;
    const out = {};
    ['en', 'de', 'fr'].forEach(l => { if (typeof j[l] === 'string' && j[l].trim()) out[l] = j[l].trim(); });
    return Object.keys(out).length ? out : null;
  };
  const sJazyky = (it, nazev) => {
    const j = popisJazykyZCeniku(nazev);
    if (j) it.popisNabidkaJazyky = j;
    return it;
  };
  const mkItem = (nazev, mnozstvi, cena, opts = {}) => {
    zapisNazev(nazev);
    // klíčem pro přepisy je PŮVODNÍ název položky
    // ruční přepis množství (Z.mnozstviPrepis[název]) má přednost před vypočteným
    /* #14 krok 2: „prázdno není nula" — stejná sémantika jako v projekci.
     * Formulář prázdný přepis maže, takže '' sem doteče jen z importu;
     * dřív by z něj bylo množství 0, teď platí spočtené. */
    const prepis = z.mnozstviPrepis ? z.mnozstviPrepis[nazev] : null;
    const prepisJe = (typeof prepisPlati === 'function') ? prepisPlati(prepis) : prepis != null;
    const mn = prepisJe ? +prepis : mnozstvi;
    // jedn. cena: rows s ceníkovou vazbou (opts.cenaPath) berou cenu odtud (obousměrně s ceníkem),
    // ostatní mohou mít ruční přepis Z.cenyPrepis[název]; jinak vypočtená/ceníková cena
    const cenaPrepisSurova = (!opts.cenaPath && z.cenyPrepis) ? z.cenyPrepis[nazev] : null;
    const cenaPrepis = ((typeof prepisPlati === 'function') ? prepisPlati(cenaPrepisSurova)
                        : cenaPrepisSurova != null) ? +cenaPrepisSurova : null;
    /* CHYBĚJÍCÍ CENA NENÍ NaN (P2 / K14-N61, 25. 9. 2026): klíč, který
     * starší zveřejněný ceník nemá (např. mustekKc), dával NaN a to se
     * rozlezlo do celého součtu i do nabídky. Počítá se nulou; na chybějící
     * cenu upozorní kontrola a nulovou nabídku zastaví pravidlo „cenaNula".
     * Platná čísla (i Model 1) beze změny. */
    const cenaCislo = (typeof cena === 'number' && isFinite(cena)) ? cena : (isFinite(+cena) ? +cena : 0);
    const cenaEff = cenaPrepis != null ? cenaPrepis : cenaCislo;
    let naklad;
    /* Lešení: metry × sazba + CELÁ fixní část (N51, schváleno J. V. 24. 9. 2026).
     * Přepis na 0 m znamená „lešení nenabízíme" — pak ani fix (dřív zůstal). */
    if (opts.fix != null) naklad = (prepisJe && mn === 0) ? 0 : mn * cenaEff + opts.fix;
    else if (opts.naklad != null && cenaPrepis == null)
      naklad = prepis != null && mnozstvi ? opts.naklad * (mn / mnozstvi) : opts.naklad;
    else naklad = mn * cenaEff;
    const novyNazev = z.nazvyPrepis ? z.nazvyPrepis[nazev] : null;
    /* `opts.zobrazit` = jiný ZOBRAZOVANÝ název při stejném klíči (D4,
     * 19. 11. 2026). Klíčem přepisů, vyřazení i dodatkového textu zůstává
     * `nazev` (`origNazev`) — přejmenování popisku tak nehne s cenou uložené
     * zakázky ani s jejími ručními přepisy. Ruční název obchodníka
     * (`nazvyPrepis`) má přednost jako dosud. */
    return { nazev: novyNazev || opts.zobrazit || nazev, origNazev: nazev, nazevPrepsan: !!novyNazev,
             mnozstvi: mn, mnozstviAuto: mnozstvi, prepsano: prepis != null,
             cena: cenaEff, cenaAuto: cena, cenaPrepsana: cenaPrepis != null, cenaPath: opts.cenaPath || null,
             /* Dodatkový text z ceníku (#267) — stejně jako u příplatků. */
             popisNabidka: popisZCeniku(nazev),
             /* Souhrnný řádek nemá jednu ceníkovou cenu, ale celou skupinu
              * (`C.spojovaci.*`). Nese ji jen pro zobrazení klíče administrátorovi. */
             cenaSkupina: opts.cenaSkupina || null,
             fix: opts.fix != null ? opts.fix : null,
             /* Řádky volitelných položek se NEZAOKROUHLUJÍ. Zaokrouhlení nahoru
              * na tisíce patří jen příplatkům (mkPrip). V jednom konkrétním
              * excelovém souboru (zakázka CN-0327) mělo zaokrouhlení i jedno
              * volitelné — montáž přechodových plechů. Rozhodnutí uživatele
              * z 11. 8. 2026: byla to úprava toho jednoho souboru, ne pravidlo
              * původní šablony, a nenapodobuje se ani v kompatibilním režimu.
              * Kdyby se totéž objevilo i u dalších zakázek, je to naopak signál,
              * že se změnila předloha — a pak se to sem vrátí vědomě. */
             naklad, marze: naklad * m, sMarzi: naklad * (1 + m),
             pozn: opts.pozn || '', vlastni: !!opts.vlastni };
  };
  // vlastní ruční položky dané sekce (z.vlastniPolozky[sek]); starší soubory: volitelneVlastni → volitelne
  const vlastniProSekci = (sek) => {
    let zdroj = (z.vlastniPolozky && Array.isArray(z.vlastniPolozky[sek])) ? z.vlastniPolozky[sek] : [];
    if (sek === 'volitelne' && !zdroj.length && Array.isArray(z.volitelneVlastni)) zdroj = z.volitelneVlastni;
    return zdroj.map((vl, i) => ({
      ...mkItem(vl.nazev, +vl.mnozstvi || 0, +vl.cena || 0,
        { vlastni: true, pozn: vl.kid ? 'trvalá položka z ceníku' : 'ruční položka' }),
      sekce: sek, idx: i, kid: vl.kid || null,
    }));
  };

  /* ATYP položky (#7, zadání z 30. 7. 2026).
   *
   * U atypické zakázky se dělají věci, které v předloze nejsou – netradiční tvar
   * šachty, napojení na stavbu, zámečnina navíc. Do 30. 7. 2026 se jejich cena
   * psala rovnou do zakázky, takže vznikla mimo ceník i mimo výpočet: příště ji
   * nikdo nedohledal a nikdo ji neaktualizoval. Nově cena patří do ceníku
   * (katalogová sekce „atyp"), číslo v zakázce je jen dohoda pro jednu stavbu.
   *
   * Prázdno znamená „platí ceník"; NULA je platný přepis („uděláme zdarma"),
   * proto se tu testuje prázdnota, ne pravdivost – stejně jako u PROJ (#8).
   * (Vlastní název, ať se to netluče s `_prepisPlati` v engine_proj.js –
   *  v sestaveném souboru žijí obě funkce v jednom globálním prostoru.) */
  const _prepisZadan = v => !(v === undefined || v === null || v === '');
  const atypZamecnikPrepsana = _prepisZadan(z.zamecnikAtypKc);
  /* DVA MODELY, DVĚ PRAVIDLA (rozhodnutí J. V. 1. 9. 2026)
   *
   * Zámečník atyp má v datech dvě podoby: starší (počet kusů × ceníková sazba
   * `C.zamecnikAtypKc`) a dnešní (jedna částka `Z.zamecnikAtypKc`, kterou
   * předvyplní ATYP z `C.atypZamecnikKc`). Dokud platily obě naráz, nebylo
   * z ceníku poznat, která z nich zrovna počítá.
   *
   *   MODEL 1 (1:1 jako Excel, fixes = false) — nechává se PŘESNĚ jak byl:
   *     kusy mají přednost a při prázdném poli platí ceníková sazba. Starší
   *     nabídky se tak přepočítají na korunu stejně jako v den, kdy odešly.
   *   MODEL 2 (opravený, fixes = true) — stará podoba V NĚM NENÍ: počítá se
   *     vždy novým způsobem, tedy jedna částka ze zakázky. Prázdné pole
   *     znamená, že řádek nevznikne; ceníková sazba za kus se neuplatní.
   */
  const atypZamecnikSazba = atypZamecnikPrepsana ? (+z.zamecnikAtypKc || 0)
    : (fixes ? 0 : (+c.zamecnikAtypKc || 0));
  /* `atyp` říká „tohle je práce navíc", `bezCeny` říká „a nikdo jí zatím nedal
   * cenu". Bez druhého příznaku by se neoceněná položka tiše sečetla jako nula
   * a nabídka by ji rozdala zdarma; takhle na ni upozorní kontrola před nabídkou.
   * Množství 0 chyba není – to je jen položka, kterou tahle stavba nepotřebuje. */
  const oznacAtyp = r => r && ({ ...r, atyp: true,
    bezCeny: (+r.mnozstvi || 0) > 0 && !((+r.cena || 0) > 0) });

  /* Sloupy navíc pod můstky (#560) — řádky jen při sloupech (Model 2). */
  const mustkySloupyRadky = () => (mustky > 0 && sloupyMustkuM > 0) ? [
    mkItem(MUSTEK_RADEK.sloupy, sloupyMustkuKg, c.profilasKgKc, { cenaPath: 'C.profilasKgKc',
      pozn: mustkyR.sloupyKs + ' ks, ' + (Math.round(mustkyR.sloupyM * 100) / 100).toLocaleString('cs-CZ') + ' m' }),
    mkItem(MUSTEK_RADEK.sloupyLak, 1, sloupyMustkuLakKc, { naklad: sloupyMustkuLakKc, cenaSkupina: 'C.lak.*' }),
  ] : [];
  /* SEKCE MŮSTKY — skladebný model (#560, Model 2 + nový ceník). Řádek
   * s nulovým množstvím nevzniká; „jiné" bez ceníkové sazby nese `bezCeny`. */
  const oznacBezCeny = r => r && ({ ...r, bezCeny: (+r.mnozstvi || 0) > 0 && !((+r.cena || 0) > 0) });
  const mustkyRadky = !mustkyR.skladebny ? [] : (() => {
    const sk = mustkyR.skladba;
    const radky = [mkItem(MUSTEK_RADEK.konstrukce, sk.konstrukceBm, c.mustekRamBmKc, { cenaPath: 'C.mustekRamBmKc' })];
    MUSTEK_PODLAHY.forEach(([k]) => {
      if (!(sk.podlaha[k] > 0)) return;
      radky.push(k === 'jine'
        ? oznacBezCeny(mkItem(MUSTEK_RADEK.podlaha.jine, sk.podlaha.jine, 0, { pozn: sk.podlahaNazvy.join(', ') }))
        : mkItem(MUSTEK_RADEK.podlaha[k], sk.podlaha[k], c[MUSTEK_PODLAHA_KLIC[k]], { cenaPath: mustekCesta(MUSTEK_PODLAHA_KLIC[k]) }));
    });
    MUSTEK_ZABRADLI.forEach(([k]) => {
      if (k === 'bez' || !(sk.zabradli[k] > 0)) return;
      radky.push(k === 'jine'
        ? oznacBezCeny(mkItem(MUSTEK_RADEK.zabradli.jine, sk.zabradli.jine, 0, { pozn: sk.zabradliNazvy.join(', ') }))
        : mkItem(MUSTEK_RADEK.zabradli[k], sk.zabradli[k], c[MUSTEK_ZABRADLI_KLIC[k]], { cenaPath: mustekCesta(MUSTEK_ZABRADLI_KLIC[k]) }));
    });
    MUSTEK_KOTVENI.forEach(([k]) => {
      if (!(sk.kotveni[k] > 0)) return;
      radky.push(k === 'jine'
        ? oznacBezCeny(mkItem(MUSTEK_RADEK.kotveni.jine, sk.kotveni.jine, 0, { pozn: sk.kotveniTexty.join(', ') }))
        : mkItem(MUSTEK_RADEK.kotveni[k], sk.kotveni[k], c[MUSTEK_KOTVENI_KLIC[k]], { cenaPath: mustekCesta(MUSTEK_KOTVENI_KLIC[k]) }));
    });
    radky.push(...mustkySloupyRadky());
    radky.push(mkItem(MUSTEK_RADEK.montaz, sk.hodiny, c.mustekMontazHodKc, { cenaPath: 'C.mustekMontazHodKc' }));
    return radky.concat(vlastniProSekci('mustky'));
  })();

  const plechKey = ext ? 'C.powertechExt' : 'C.powertechInt';
  const hrubaOck = [
    mkItem('PROFILY - HLAVNÍ NOSNÉ PRVKY', profKg, c.profilasKgKc, { cenaPath: 'C.profilasKgKc' }),
    mkItem('PROFILY - MONTÁŽNÍ NOSNÍK', 1, c.montazniNosnik, { cenaPath: 'C.montazniNosnik' }),
    ext ? mkItem('PROFILY - LEMOVÁNÍ ŠACHTY (EXT)', lemKg, c.lemovaniKgKc, { cenaPath: 'C.lemovaniKgKc' }) : null,
    mkItem('PLECHY - HLAVNÍ KONSTRUKČNÍ PLECHY', plechyKgRez, ext ? c.powertechExt : c.powertechInt, { cenaPath: plechKey }),
    mkItem('PLECHY - ZASKLENÍ (TERČE/LIŠTY)', terceKg + listyKg, ext ? c.powertechExt : c.powertechInt, { cenaPath: plechKey }),
    mkItem('PLECHY - OPLECH. DVEŘÍ A PODEST (MATERIÁL)', oplDvereKg + podestKg + vyplnPlechKg, ext ? c.powertechExt : c.powertechInt, { cenaPath: plechKey }),
    /* Práce: 3 ks na nástupiště, plechové nadpraží +1 ks na nástupiště,
     * plechové boky +1 ks na dveře s bočními světlíky (#375). */
    mkItem('PLECHY - OPLECH. DVEŘÍ A PODEST (PRÁCE)', nastupist * (3 + nadPlech) + bokyPlech * (bokyDvereDva + bokyDvereJeden), c.oplechPracKc, { cenaPath: 'C.oplechPracKc' }),
    mkItem('PLECHY - OPLECHOVÁNÍ OSTATNÍ (MATERIÁL)', z.oplechOstatniKg, ext ? c.powertechExt : c.powertechInt, { cenaPath: plechKey }),
    mkItem('PLECHY - OPLECHOVÁNÍ OSTATNÍ (PRÁCE)', z.oplechOstatniHod, c.oplechPracKc, { cenaPath: 'C.oplechPracKc' }),
    mkItem('SPOJOVACÍ MATERIÁL', 1, spojovaciKc, { naklad: spojovaciKc, cenaSkupina: 'C.spojovaci.*' }),
    !ext ? mkItem('PRÁCE ZÁMEČNÍKA - SPODNÍ RÁM (INT)', 1, c.spodniRamKc, { cenaPath: 'C.spodniRamKc' }) : null,
    mkItem('PRÁCE ZÁMEČNÍKA - NÝTOVÁNÍ', nytovaniKs, c.nytKc, { cenaPath: 'C.nytKc' }),
    !ext ? mkItem('PRÁCE ZÁMEČNÍKA - ČÍLKA (INT)', pocetCilek, c.cilkoKc, { cenaPath: 'C.cilkoKc' }) : null,
    /* Zámečník atyp — JEDNA ČÁSTKA (17. 8. 2026 večer): pole „množství" z UI
     * zmizelo, zadává se jen částka v Kč (přepis; zaškrtnutí ATYP předvyplní
     * 50 000). Řádek má množství VŽDY 1 a jednotkovou cenu = ta částka.
     * Staré zakázky s uloženými kusy se počítají PŘESNĚ jako dřív — kusy
     * mají přednost, dokud v datech jsou; jinak by se změnily jejich ceny. */
    ((+z.zamecnikAtypKs || 0) && !fixes)
      ? oznacAtyp(mkItem('PRÁCE ZÁMEČNÍKA - OSTATNÍ (ATYP)', z.zamecnikAtypKs, atypZamecnikSazba, { cenaPath: 'Z.zamecnikAtypKc' }))
      : (atypZamecnikPrepsana
        ? oznacAtyp(mkItem('PRÁCE ZÁMEČNÍKA - OSTATNÍ (ATYP)', 1, atypZamecnikSazba, { cenaPath: 'Z.zamecnikAtypKc' }))
        : null),
    mkItem('LAKOVÁNÍ (ŠACHTA, PLECHY, ZASKLENÍ, OPLECHOVÁNÍ)', 1, lakovaniKc, { naklad: lakovaniKc, cenaSkupina: 'C.lak.*' }),
    mkItem('MONTÁŽ NA STAVBĚ', montazHod, c.montazHodKc, { cenaPath: 'C.montazHodKc' }),
    ext ? mkItem('VĚTRACÍ MŘÍŽKA (EXT)', 2, c.vetraciMrizkaKc, { cenaPath: 'C.vetraciMrizkaKc' }) : null,
    mkItem('INTERNÍ TRANSPORT', 2, c.transportKc, { cenaPath: 'C.transportKc' }),
    ext ? mkItem('ZASTŘEŠENÍ ŠACHTY (EXT)', strechaM2, c.zastreseniM2Kc, { cenaPath: 'C.zastreseniM2Kc' }) : null,
    ext ? mkItem('OPLECHOVÁNÍ K FASÁDĚ (EXT)', (H - z.prohluben) * 2, c.oplechFasadaBmKc, { cenaPath: 'C.oplechFasadaBmKc' }) : null,
    /* MŮSTKY (P7 / K13-N59, 25. 9. 2026). Do 25. 9. byl můstek jen evidenční
     * údaj a v ceně nebyl nikde. Řádek vzniká JEN u zakázky s můstky, takže
     * zakázky bez nich (i Model 1) mají seznam položek beze změny. Cena je
     * ceníková položka za kus; prázdná v ceníku = 0 Kč a kontrola před
     * nabídkou to řekne (pravidlo `mustkyBezCeny`). */
    (mustky > 0 && !mustkyR.novy) ? mkItem('MŮSTKY MEZI BUDOVOU A OCK', mustky, c.mustekKc, { cenaPath: 'C.mustekKc' }) : null,
    /* #354: s novým ceníkem dva řádky — materiál (bm přepočtené na
     * referenční šířku × Kč/bm) a montáž (hodiny × Kč/hod), controlling je
     * vidí zvlášť. Množství nese počet kusů, cena zůstává ceníková.
     * #560: po skupinách (součet ks × bm každé skupiny; jedna skupina =
     * přesně dnešní ks × bm). Skladebný model (Model 2 + nový ceník) má
     * místo nich vlastní sekci MŮSTKY níž. */
    (mustky > 0 && mustkyR.novy && !mustkyR.skladebny) ? mkItem('MŮSTKY VČ. ZÁBRADLÍ – MATERIÁL', mustkyR.bmRefCelkem, c.mustekKc, { cenaPath: 'C.mustekKc' }) : null,
    (mustky > 0 && mustkyR.novy && !mustkyR.skladebny) ? mkItem('MONTÁŽ MŮSTKŮ', mustkyR.hodCelkem, c.mustekMontazHodKc, { cenaPath: 'C.mustekMontazHodKc' }) : null,
    ...(mustkyR.skladebny ? [] : mustkySloupyRadky()),
    ...vlastniProSekci('hrubaOck'),
    /* ATYP položky se v nabídce nevydělují do vlastní sekce – zákazník má vidět
     * jednu ocelovou konstrukci, ne účet za „něco navíc". Uvnitř kalkulace je
     * ale poznáme podle příznaku `atyp` a umíme je hlídat. */
    ...vlastniProSekci('atyp').map(oznacAtyp),
  ].filter(Boolean);

  /* Značka pro Detail výpočtu (P3): množství PRÁCE / TMELENÍ vyšlo
   * z ručně přepsané plochy skla. Vlastnost dostane jen řádek, kde přepis
   * skla platí a řádek sám přepsaný není — výstup bez přepisu se nemění. */
  const sPlochouSkla = (it) => {
    if (oplZPrepisuSkla && !it.prepsano) it.zPrepisuSkla = true;
    return it;
  };
  /* K58-I2 (J. V. 25. 11. 2026): NOVÁ kalkulace (kalkVerze 2, jako #761 statika
   * opláštění) — šachta BEZ opláštění (plocha opláštění 0, všechny stěny „bez")
   * nemá plastové kotvy, cestovné ani čištění opláštění. Stará kalkulace beze změny. */
  const bezOplNova = kalkNova(z) && !((+oplPlochaCelkem || 0) > 0);
  const oplasteni = [
    /* Které sklo kam (9. 9. 2026) rozhoduje typ šachty a způsob zasklení —
     * viz skloVolba(). Názvy řádků nese táž funkce, protože se na ně věší
     * ruční přepisy i vyřazení položek. */
    /* REŽIM PO STĚNÁCH (#268): místo dvou řádků podle `skloVolba()` vznikne
     * jeden řádek na každý POUŽITÝ typ. Nerozdrobí se tím nabídka: stěny se
     * sečtou podle typu, ne podle písmene. Ve standardu zůstává všechno
     * přesně jako dosud. */
    ...(oplRezim === 'poStenach'
      ? oplRadky(oplPodleTypu, mkItem, c)
      : [mkItem(skloRada.boky.nazev, skloBokyZadniM2, skloRada.boky.kc, { cenaPath: skloRada.boky.cesta }),
         mkItem(skloRada.celni.nazev, skloCelniM2, skloRada.celni.kc, { cenaPath: skloRada.celni.cesta })]),
    /* Práce i tmelení se počítají PO CELÉ PLOŠE, ne po typech (rozhodnutí
     * J. V. 18. 9. 2026) — proto `oplPlochaCelkem`, která je ve standardu
     * totožná se `skloCelkemM2`. */
    sPlochouSkla(mkItem('PRÁCE OPLÁŠTĚNÍ', oplPlochaCelkem, c.praceOplasteniKc, { cenaPath: 'C.praceOplasteniKc' })),
    mkItem('PLASTOVÉ KOTVY', terce && !bezOplNova ? 1 : 0, c.plastKotvyKc, { cenaPath: 'C.plastKotvyKc' }),
    ext ? sPlochouSkla(mkItem('TMELENÍ (MAT. + PRÁCE) (EXT)', oplPlochaCelkem, c.tmeleniKc, { cenaPath: 'C.tmeleniKc' })) : null,
    /* STŘÍŠKA JE POČET KUSŮ, NE ZAŠKRTÁVÁTKO (9. 9. 2026, zadání J. V.).
     *
     * Do 9. 9. ji zapínala „Průchozí šachta" a byla vždy právě jedna, a jen
     * u exteriérové. Obojí padlo: stříšek může být víc (2 ks = dvojnásobný
     * náklad i cena) a být můžou i u interiérové šachty — „za určitých
     * okolností může být stříška i u interiéru". Nula znamená žádnou, takže
     * se řádek do kalkulace nedostane vůbec a nesvítí tam prázdná položka. */
    (+z.striskaKs || 0) > 0
      ? mkItem('STŘÍŠKA NAD NÁSTUPIŠTĚ', +z.striskaKs || 0, c.striskaDvurKc, { cenaPath: 'C.striskaDvurKc' })
      : null,
    mkItem('CESTOVNÍ NÁKLADY', bezOplNova ? 0 : 1, c.cestovniKc, { cenaPath: 'C.cestovniKc' }),
    mkItem('ČIŠTĚNÍ', bezOplNova ? 0 : 1, c.cisteniKc, { cenaPath: 'C.cisteniKc' }),
    ...vlastniProSekci('oplasteni'),
  ].filter(Boolean);

  /* Příplatkové sazby. Deklarované až tady nahoře proto, že od 11. 8. 2026
   * je potřebují i dvě volitelné položky (montáž přechodových plechů a lešení
   * pro dokončení hlavy) — sazba je pro obě varianty táž a nemá být dvakrát. */
  const pp = c.priplatky;

  // ---------- VOLITELNÉ: katalog všech dostupných položek + příznak „zahrnuto“ (checkbox v tabulce) ----------
  const v = zVol;
  /* `prip` = klíč PŘÍPLATKU, který tuhle položku zastupuje, když není
   * zaškrtnutá (16. 9. 2026). Položka totiž žije na dvou místech: ve
   * VOLITELNÝCH je součástí základní ceny, v PŘÍPLATCÍCH si ji zákazník
   * doobjedná. Zaškrtnutím se z příplatků vypustí, aby se nepočítala
   * dvakrát — řádky `v.klic ? null : mkPrip(...)` níž.
   *
   * Do 16. 9. 2026 tenhle příznak neexistoval a tabulka příplatků si
   * dvojdomé položky poznávala podle názvu (`/LEŠENÍ/i`). Fungovalo to jen
   * u lešení; přechodové plechy jsou dvojdomé taky a věta pod tabulkou
   * o nich mlčela. Klíč je jednoznačný a nezmění se přejmenováním položky.
   * Že oba seznamy souhlasí, hlídá test_priplatky_volitelne.js. */
  const volKatalogDef = [
    /* Materiál se od 19. 11. 2026 ZOBRAZUJE jako příplatek — „… (MATERIÁL)"
     * (D4, rozhodnutí J. V.). Klíč ruční úpravy zůstává dosavadní název
     * (`zobrazit`, viz mkItem), aby se uložené přepisy nepřestěhovaly. */
    { key: 'prechodove', mk: () => mkItem('PŘECHODOVÉ PLECHY - NEREZ', prechKg, c.prechodoveKgKc, { cenaPath: 'C.prechodoveKgKc', zobrazit: 'PŘECHODOVÉ PLECHY - NEREZ (MATERIÁL)' }), zahrnuto: prechodoveAno, dostupne: true, prip: 'prechMat' },
    { key: 'leseniVnitrni', mk: () => mkItem('LEŠENÍ - vnitřní', leseniVez, c.leseniVnitrniKc, { cenaPath: 'C.leseniVnitrniKc', fix: c.leseniFix, pozn: `+ fix ${c.leseniFix} Kč` }), zahrnuto: v.leseniVnitrni, dostupne: true, prip: 'leseniVnitrni' },
    /* VNĚJŠÍ LEŠENÍ JE V ZÁKLADNÍ CENĚ JEN NA EXTERIÉROVÉ ŠACHTĚ (nález K1,
     * rozhodnutí J. V.: „u interiérové šachty vnější lešení primárně
     * nenabízet").
     *
     * Dělení volitelných položek podle typu šachty tu existovalo od začátku
     * — háky a sokl jen venku, zábradlí jen uvnitř —, jen vnější lešení do
     * něj nikdo nedopsal. Interiérová šachta tak v základní ceně platila
     * lešení, které se u ní běžně nestaví.
     *
     * „Primárně" ale neznamená „vůbec": od 22. 9. 2026 večer se u interiérové
     * šachty nabízí mezi PŘÍPLATKY (viz řádek u příplatků níž). Tady se jen
     * nesmí dostat do základní ceny.
     *
     * `mk()` se volá i u nedostupných položek, aby se název zapsal do
     * rejstříku (#4): ruční přepis pořízený na exteriérové zakázce se tím
     * na interiérové neukáže jako sirotek. */
    { key: 'leseniVnejsi', mk: () => mkItem('LEŠENÍ - vnější', leseniU, c.leseniVnejsiKc, { cenaPath: 'C.leseniVnejsiKc', fix: c.leseniFix, pozn: `+ fix ${c.leseniFix} Kč` }), zahrnuto: v.leseniVnejsi, dostupne: ext, prip: 'leseniVnejsi' },
    /* Montáž přechodových plechů (11. 8. 2026). Předloha ji má ve volitelných
     * hned pod materiálem — u nás byla jen jako příplatek, takže když se plechy
     * daly do základní ceny, jejich montáž se neúčtovala vůbec. Množství je
     * počet nástupišť, sazba je táž jako u příplatkové varianty (jeden zdroj).
     *
     * Zapnutí se řídí MATERIÁLEM, ne vlastním přepínačem (16. 9. 2026).
     * V excelovém souboru zakázky CN-0327 to tak bylo omylem — vzorec
     * `=H64*G64*F63` sahá na buňku o řádek výš, protože jeho vlastní F64
     * zůstala prázdná. Vlastní přepínač, který kvůli tomu 11. 8. 2026 přibyl,
     * vydržel do 5. kola testů: „Plechy mají vždy 2 položky." Excel měl tedy
     * ve výsledku pravdu a dvojice se nerozpojuje — viz `prechMontAno` výš.
     *
     * V ZOBRAZENÍ stojí od 19. 11. 2026 hned pod materiálem (D4) — viz
     * `volitelneKatalog` níž; tady zůstává kvůli pořadí výpočtu. */
    { key: 'prechMont', mk: () => mkItem('PŘECHODOVÉ PLECHY - NEREZ (MONTÁŽ)', prechKsMont, pp.prechMontKc,
      { cenaPath: 'C.priplatky.prechMontKc' }),
      zahrnuto: prechMontAno, dostupne: true, prip: 'prechMont' },
    /* Lešení pro dokončení hlavy šachty (11. 8. 2026). Fixní část NEMÁ, a to
     * ani ve volitelných, ani v příplatcích: je to nástavba už postaveného
     * lešení, ne samostatná stavba. Předloha tu měla dvě různá čísla (0 a
     * 5 000) — obojí padlo spolu se zavedením jediného klíče leseniFix. */
    { key: 'leseniHlava', mk: () => mkItem('LEŠENÍ - dokončení hlavy šachty', z.prejezd, pp.leseniHlavaKc,
      { cenaPath: 'C.priplatky.leseniHlavaKc' }), zahrnuto: v.leseniHlava, dostupne: true, prip: 'leseniHlava' },
    { key: 'haky', mk: () => mkItem('HÁKY NA MYTÍ ŠACHTY (EXT)', 3, c.hakyKc, { cenaPath: 'C.hakyKc' }), zahrnuto: v.haky, dostupne: ext, prip: 'haky' },
    { key: 'zabradli', mk: () => mkItem('ÚPRAVY/NAPOJENÍ ZÁBRADLÍ (INT)', nastupist, c.zabradliKc, { cenaPath: 'C.zabradliKc' }), zahrnuto: v.zabradli, dostupne: !ext, prip: 'zabradli' },
    { key: 'sokl', mk: () => mkItem('OPLECHOVÁNÍ SOKLU PROHLUBNĚ (EXT)', z.sirka + 2 * z.hloubka, c.soklBmKc, { cenaPath: 'C.soklBmKc' }), zahrnuto: v.sokl, dostupne: ext, prip: 'sokl' },
  ];
  // mk() voláme i u nedostupných variant (interiér vs. exteriér) – položka se do
  // výsledku nedostane, ale její název se zapíše do rejstříku. Jinak by ruční
  // přepis u exteriérové položky vypadal na interiérové šachtě jako sirotek (#4).
  const volitelneVypocet = volKatalogDef.map(d => ({ d, it: d.mk() }))
    .filter(x => x.d.dostupne)
    .map(x => ({ ...x.it, key: x.d.key, zahrnuto: !!x.d.zahrnuto, prip: x.d.prip || null }))
    .concat(vlastniProSekci('volitelne').map(r => ({ ...r, key: 'vlastni:' + r.idx, zahrnuto: true })));
  /* Sčítá se v PŮVODNÍM pořadí (`volitelneVypocet`): pořadí sčítání mění
   * poslední bit součtu a zaokrouhlení nahoru by ho mohlo přenést do ceny. */
  const volitelne = volitelneVypocet.filter(r => r.zahrnuto);
  /* ZOBRAZENÍ: montáž přechodových plechů hned pod materiálem (D4, rozhodnutí
   * J. V. 19. 11. 2026), stejně jako v příplatcích; do té doby stála za
   * oběma lešeními. Jen pořadí řádků v tabulce Volitelných — ruční pořadí
   * z přetažení (`Z.poradi.volitelne`) má v obrazovce přednost (serazSekci). */
  const volitelneKatalog = (() => {
    const mont = volitelneVypocet.find(r => r.key === 'prechMont');
    const iMat = volitelneVypocet.findIndex(r => r.key === 'prechodove');
    if (!mont || iMat < 0) return volitelneVypocet;
    const out = volitelneVypocet.filter(r => r !== mont);
    out.splice(out.findIndex(r => r.key === 'prechodove') + 1, 0, mont);
    return out;
  })();

  /* NOVÁ KALKULACE (ER, rozhodnutí J. V. 24. 11. 2026) — příznak zadání
   * `kalkVerze: 2` (ZADANI_NOVA, viz kalkNova). Jen ona:
   *   #757 engineering je příplatková položka (C.engineeringKc × 1, ve
   *        výchozím stavu mimo nabídku), v Režii není;
   *   #761 VÝSTUP ZE ZAMĚŘENÍ vždy 1 × (přepínač zrušen), statika opláštění
   *        jen podle opláštění (statikaOplZahrnuta);
   *   #758 rezerva příplatků v cenách jednotlivých příplatků (mkPrip).
   * Stará data příznak nemají a počítají postaru, cena beze změny.
   * DEFAULT_ZADANI příznak schválně nenese (fixtury, fuzz, porovnání). */
  const nova = kalkNova(z);
  const engPrip = nova;
  const rezie = [
    mkItem('ZAMĚŘENÍ 3D SKENEREM', 1, c.sken3dKc, { cenaPath: 'C.sken3dKc' }),
    mkItem('VÝSTUP ZE ZAMĚŘENÍ PRO ZÁKAZNÍKA', (nova || z.vystupZamereni) ? 1 : 0.5, c.vystupZamereniKc, { cenaPath: 'C.vystupZamereniKc' }),
    (!engPrip && z.engineeringKs) ? mkItem('ENGINEERING', z.engineeringKs, c.engineeringKc, { cenaPath: 'C.engineeringKc' }) : null,
    /* Poznámka u hodin navíc: obchodník musí vidět, proč je řádek vyšší,
     * než co má v poli „Projekce – základ" (9. 9. 2026). */
    mkItem('DÍLENSKÁ DOKUMENTACE', projekceHod, c.projekceHodKc,
      { cenaPath: 'C.projekceHodKc',
        pozn: zaskleniProjHod ? `+ ${zaskleniProjHod} hod za zasklení mezi příčníky (lišty)` : '' }),
    mkItem('STATICKÉ POSOUZENÍ', c.statikaHod, c.statikaKc, { cenaPath: 'C.statikaKc' }),
    /* STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ (P5 / K19-N109, rozhodnutí J. V.
     * 2. 10. 2026). Excel 2026 má dva řádky — statika OCK a statika
     * opláštění; aplikace měla jen první a převod 13 zakázek se dorovnával
     * ručním přepisem hodin. Druhý řádek má vlastní hodiny v ceníku
     * (`C.statikaOplHod`) a sdílí sazbu `C.statikaKc`. Vzniká JEN u šachty
     * s opláštěním (plocha PRÁCE OPLÁŠTĚNÍ > 0) a jen při hodinách > 0 —
     * s ceníkem bez položky (nebo s nulou) se seznam položek nemění, Model 1
     * zůstává 1:1. `+… || 0`: starší zveřejněný ceník klíč nemá. */
    /* VLASTNÍ SAZBA A ZAŠKRTNUTÍ (#667, J. V. 18. 11. 2026): statika
     * opláštění má vlastní ceníkový klíč `C.statikaOplKc` (paušální pravidlo
     * „každá položka vlastní cenu"), takže ruční cena z nabídky ani změna
     * sazby u jedné statiky nehne druhou. Ceník bez klíče (starší zveřejněná
     * verze) počítá sazbou statiky OCK — tak jako dosud; migraci klíče
     * dělá cenikMigraceStatikyOpl. Zaškrtnutí je v zadání šachty
     * (`Z.statikaOpl`, viz statikaOplZahrnuta) — každá šachta zvlášť. */
    (+c.statikaOplHod || 0) > 0 && statikaOplZahrnuta(z, oplPlochaCelkem)
      ? mkItem('STATICKÉ POSOUZENÍ OPLÁŠTĚNÍ', +c.statikaOplHod || 0, statikaOplSazba(c), { cenaPath: 'C.statikaOplKc' })
      : null,
    mkItem('REŽIE KANCELÁŘE', 1, c.rezieKancelareKc, { cenaPath: 'C.rezieKancelareKc' }),
    mkItem('PRÁCE STAVBYVEDOUCÍHO', c.stavbyvedouciHod, c.stavbyvedouciKc, { cenaPath: 'C.stavbyvedouciKc' }),
    /* `|| 0`: starší ceníky (a zkušební sady) položku nemají a bez toho by
     * z nedefinované ceny vzniklo NaN, které by rozbilo celý součet. */
    mkItem('PŘEKLADY CZ→DE', 1, +c.prekladyKc || 0, { cenaPath: 'C.prekladyKc' }),
    ...vlastniProSekci('rezie'),
  ].filter(Boolean);

  /* ---------- ATYP → přirážka k projekčním a koordinačním pracím (#22) ----------
   * Zaškrtnutí „ATYP (nestandardní zakázka)" dosud nemělo na výpočet žádný vliv –
   * byl to mrtvý příznak. Nestandardní šachta přitom stojí víc hlavně v kanceláři:
   * dílenská dokumentace, statika, engineering a koordinace stavbyvedoucího.
   * Přirážka se proto počítá z NÁKLADU sekce Režie a přidává se jako samostatný
   * řádek, ne jako tiché navýšení jednotlivých položek. Důvody:
   *   – v kalkulaci i v detailu je hned vidět, kolik ATYP stojí a z čeho se počítá,
   *   – dá se ručně přepsat jako každá jiná položka (mnozstviPrepis/cenyPrepis),
   *   – nezkresluje ceníkové jednotkové ceny, které se propisují do dokumentů.
   * Marže se na řádek nasazuje stejně jako všude jinde (naklad × (1+m)).
   * Sazba je součástí ceníku (C.atypPrirazka), takže cestuje se zakázkou a jde
   * změnit v Nastavení; výchozí hodnota je 30 %. */
  const atypSazba = z.atyp ? (c.atypPrirazka != null ? +c.atypPrirazka : 0.30) : 0;

  /* VYŘAZENÉ POLOŽKY (21. 8. 2026). Filtr stojí schválně až tady, na jednom
   * jediném místě těsně před součty: kdyby se rozházel po výpočtu, každá
   * nová položka by musela na vyřazení znovu myslet. Volitelné se nefiltrují —
   * ty mají vlastní, starší zaškrtávátko „počítat do základní ceny".
   * Prázdný seznam nedělá nic, takže starší zakázky počítají beze změny. */
  const nepocitat = Array.isArray(z.nepocitat) ? z.nepocitat.map(String) : [];
  /* POLOŽKY JEN PRO ZAHRANIČÍ (#181, 31. 8. 2026, zadání J. V.: „pokud
   * nějaká položka v tuzemsku není, tak ji v kalkulaci nezobrazuj").
   * Cestovní náklady s logistikou nebo překlady CZ→DE nemají v tuzemské
   * zakázce co dělat — a ukázat je s nulou není totéž jako neukázat je:
   * nulový řádek v kalkulaci pořád svádí k tomu něco do něj napsat.
   * Značky nese ceník varianty (`cenik.jenZahr`), řadu `cenik.rada`. */
  /* Od 9. 9. 2026 (hlášeno J. V.: „u zakázky pro ČR se mi ve výběru zobrazují
   * překlady") rozhoduje kromě značek i pevný seznam CENIK_JEN_ZAHR z ceníku:
   * dokud se rozhodovalo jen podle značky, stačilo ji v ceníku nezaškrtnout
   * (nebo ji ztratit obnovou) a položka se v české nabídce objevila. Značka
   * umí přidat další, tuhle sadu ale nezruší. */
  const jenZahrZnacky = (c.jenZahr && typeof c.jenZahr === 'object') ? c.jenZahr : {};
  const jenZahr = Object.assign({}, jenZahrZnacky);
  if (typeof CENIK_JEN_ZAHR !== 'undefined')
    CENIK_JEN_ZAHR.forEach(cesta => { jenZahr[cesta] = true; });
  const zahranicni = String(c.rada) === 'zahr';
  const jenTetoRady = rows => (zahranicni || !Object.keys(jenZahr).length) ? rows
    : rows.filter(r => !(r.cenaPath && jenZahr[r.cenaPath]));
  const jenPocitane = rows => jenTetoRady(nepocitat.length
    ? rows.filter(r => nepocitat.indexOf(String(r.origNazev || r.nazev)) < 0) : rows);

  /* PŘIRÁŽKA ZA ATYP SE POČÍTÁ AŽ Z TOHO, CO SE OPRAVDU POČÍTÁ
   * (P4, nález N6, 21. 9. 2026).
   *
   * Řádek přirážky stál dřív NAD filtry a základ si bral z celého pole
   * `rezie`. Do základu tak vstupovaly i řádky, které se do nabídky vůbec
   * nedostanou: položka „jen pro zahraničí" (PŘEKLADY CZ→DE) v tuzemské
   * zakázce a ručně vyřazené řádky ze seznamu `nepocitat`. V kalkulaci
   * nebyly vidět, ale cenu zvedaly — a přes přirážku ještě jednou i rezervu,
   * která se počítá z celkového nákladu.
   *
   * Projevilo se to u zakázky s ATYP, jakmile měl ČR sloupec u překladů
   * vyplněnou hodnotu (vadný ceník v27): po otevření a přepočtu „na ceník,
   * který platí dnes" cena vyskočila, aniž by přibyl jediný viditelný řádek.
   * Rozdíl mezi tím, co je v kalkulaci vidět, a tím, z čeho se počítá, je
   * ta nejhůř dohledatelná chyba — proto základ bere `jenPocitane(rezie)`,
   * tedy přesně ty řádky, které jdou do součtu.
   *
   * Řádek se pak přidá do `rezie` a projde filtrem ještě jednou (v `sekce`
   * níž): to je schválně, aby šel vyřadit jako každý jiný. Sám žádnou
   * `cenaPath` nemá, takže ho filtr řady nevyhodí.
   *
   * ZMĚNA CENY: tuzemská zakázka s ATYP, která měla některý z těchto řádků,
   * se tím zlevní na hodnotu, kterou měla mít. Model 1 to neporušuje —
   * přirážka za ATYP je vlastní funkce aplikace (#22), v předloze VZOR
   * žádná není, takže není s čím být 1:1. */
  if (atypSazba > 0) {
    const atypZaklad = jenPocitane(rezie).reduce((a, r) => a + r.naklad, 0);
    const atypKc = atypZaklad * atypSazba;
    rezie.push(mkItem('PŘIRÁŽKA ZA ATYP - PROJEKČNÍ A KOORDINAČNÍ PRÁCE', 1, atypKc,
      { naklad: atypKc,
        pozn: `${Math.round(atypSazba * 1000) / 10} % z nákladu režie (${Math.round(atypZaklad).toLocaleString('cs-CZ')} Kč)` }));
  }

  const sekce = { hrubaOck: jenPocitane(hrubaOck), oplasteni: jenPocitane(oplasteni),
                  volitelne: jenTetoRady(volitelne), rezie: jenPocitane(rezie) };
  /* Sekce MŮSTKY jen ve skladebném modelu (#560) — výsledek zakázky bez
   * ní má tvar beze změny (zlatá pojistka). */
  if (mustkyR.skladebny) sekce.mustky = jenPocitane(mustkyRadky);
  const sum = rows => ({
    naklad: rows.reduce((a, r) => a + r.naklad, 0),
    marze: rows.reduce((a, r) => a + r.marze, 0),
    sMarzi: rows.reduce((a, r) => a + r.sMarzi, 0),
  });
  const s1 = sum(sekce.hrubaOck), s2 = sum(sekce.oplasteni), s3 = sum(sekce.volitelne), s4 = sum(sekce.rezie);
  const s5 = sekce.mustky ? sum(sekce.mustky) : null;
  const nakladBezRezervy = s1.naklad + s2.naklad + s3.naklad + s4.naklad + (s5 ? s5.naklad : 0);
  const sMarziBezRezervy = s1.sMarzi + s2.sMarzi + s3.sMarzi + s4.sMarzi + (s5 ? s5.sMarzi : 0);

  // REZERVA — oprava: počítá se z NÁKLADŮ a marže se přidá jen jednou.
  // (šablona: základ = cena vč. marže a k tomu ještě jednou marže)
  let rezerva;
  if (fixes) {
    const naklad = nakladBezRezervy * z.rezervaZakladPct;
    rezerva = { naklad, marze: naklad * m, sMarzi: naklad * (1 + m) };
  } else {
    const naklad = sMarziBezRezervy * z.rezervaZakladPct;
    rezerva = { naklad, marze: naklad * m, sMarzi: naklad * (1 + m) };
  }

  const zakladNaklad = nakladBezRezervy + rezerva.naklad;
  const zakladCena = sMarziBezRezervy + rezerva.sMarzi;
  const zakladCenaZaokr = CEIL(zakladCena, 1000);

  /* ---------- příplatkové položky (ceník variant) ---------- */
  const mkPrip = (key, nazev, mnozstvi, cena, opts = {}) => {
    zapisNazev(nazev);
    /* RUČNÍ PŘEPIS MNOŽSTVÍ (2. 9. 2026, zadání J. V. po testu Kornpfortstraße).
     * Excel má u některých položek pod čarou množství 0, aby se nenabízely —
     * a obchodník se se zákazníkem běžně domluví na jiném počtu, než kolik
     * plyne ze zadání. Do teď šla u příplatku přepsat jen jednotková cena,
     * takže se předloha nedala napodobit. Sémantika je stejná jako u mkItem
     * (#14): PRÁZDNO NENÍ NULA — prázdný přepis znamená „platí vypočtené",
     * nula je platná dohoda („tuhle položku nenabízíme"). */
    const prepis = z.mnozstviPrepis ? z.mnozstviPrepis[nazev] : null;
    const prepisJe = (typeof prepisPlati === 'function') ? prepisPlati(prepis) : prepis != null;
    const mn = prepisJe ? +prepis : mnozstvi;
    const cenaPrepis = (opts.cenaPath == null && z.cenyPrepis && z.cenyPrepis[nazev] != null) ? +z.cenyPrepis[nazev] : null;
    const cenaEff = cenaPrepis != null ? cenaPrepis : cena;
    /* Náklad z PŘEPSANÉHO množství. U položek s vlastním nákladem (lešení:
     * proměnná část × množství PLUS fixní částka) se přepis promítne poměrem
     * — fixní část tak nespadne pod stůl ani se nezněkolikanásobí. Poměr se
     * počítá jen tehdy, když je z čeho: u nulového automatického množství
     * (a tedy nulového základu) by dělení nedávalo smysl. */
    let naklad;
    /* LEŠENÍ V PŘÍPLATCÍCH STEJNĚ JAKO VE VOLITELNÝCH (N51, schváleno J. V.
     * 24. 9. 2026). Do 24. 9. se u přepsaného množství zkracovala poměrem
     * i fixní část (postavení a doprava): 3 m místo 16,7 m dalo 4 796 místo
     * 13 000. Teď metry × sazba + celý fix; přepis na 0 m = 0 Kč. */
    if (opts.fix != null && cenaPrepis == null) {
      naklad = (prepisJe && mn === 0) ? 0 : mn * cenaEff + opts.fix;
    } else if (opts.naklad != null && cenaPrepis == null) {
      naklad = (prepisJe && mnozstvi) ? opts.naklad * (mn / mnozstvi) : opts.naklad;
    } else {
      naklad = mn * cenaEff;
    }
    const novyNazev = z.nazvyPrepis ? z.nazvyPrepis[nazev] : null;
    /* REZERVA PŘÍPLATKŮ V CENĚ POLOŽKY (#758, J. V. 24. 11. 2026) — jen nová
     * kalkulace. Stejný základ jako dřívější souhrnná rezerva (Model 2 z
     * nákladu, Model 1 z ceny), jen se přičte ke každé položce PŘED
     * zaokrouhlením, takže ji nese i nabídka, krycí list, SoD a Pipedrive.
     * Stará data: pole `rezerva*` chybí a rezerva zůstává jen v součtu. */
    const rezPct = (nova && +z.rezervaPriplatkyPct > 0) ? +z.rezervaPriplatkyPct : 0;
    const rezN = rezPct ? (fixes ? naklad : naklad * (1 + m)) * rezPct : 0;
    const rezPole = rezPct ? { rezervaNaklad: rezN, rezervaSMarzi: rezN * (1 + m) } : {};
    return sJazyky({ key, nazev: novyNazev || nazev, origNazev: nazev, nazevPrepsan: !!novyNazev,
             mnozstvi: mn, mnozstviAuto: mnozstvi, prepsano: prepisJe,
             cena: cenaEff, cenaAuto: cena, cenaPrepsana: cenaPrepis != null, cenaPath: opts.cenaPath || null,
             naklad, sMarzi: CEIL(naklad * (1 + m) + rezN * (1 + m), 1000), ...rezPole, pozn: opts.pozn || '', vlastni: !!opts.vlastni,
             /* Dodatkový text z ceníku (#267). Nese ho POLOŽKA, aby ho nabídka
              * nemusela dohledávat v ceníku sama — jinak by si musela vozit celý
              * ceník kvůli jedné větě.
              *
              * Čte se PŘÍMO z dat, ne přes cenikPopis(): ten je v jiném modulu
              * a v Node by tu nebyl vidět, takže by jádro v testech vracelo
              * prázdno a v aplikaci text. Jediným zapisovatelem zůstává
              * cenikPopisNastav() — tvar {cesta: text} se drží tam. */
             popisNabidka: popisZCeniku(nazev) }, nazev);
  };
  const MED_STRECHA_NAZEV = 'PŘÍPLATEK ZA STŘECHU V MĚDI (EXT)';
  const medStrechaPrepis = z.mnozstviPrepis ? z.mnozstviPrepis[MED_STRECHA_NAZEV] : null;
  const medStrechaPrepsana = !(medStrechaPrepis === undefined || medStrechaPrepis === null || medStrechaPrepis === '');
  const sknZPrepisu = (it) => (skloBokyPrepis != null ? sPlochouSkla(it) : it);
  let priplatky = [
    /* #392: značka pro Detail výpočtu jako u PRÁCE / TMELENÍ (P3); SKN jen
     * při přepisu skla boků, čelní sklo do něj nevstupuje. */
    sPlochouSkla(mkPrip('vsgFolie', 'Sklo VSG s mléčnou fólií', vsgFolieM2, pp.vsgFolieM2, { cenaPath: 'C.priplatky.vsgFolieM2' })),
    ext ? sknZPrepisu(mkPrip('skn', 'Sklo SKN 176 (Ug=1,1) (EXT)', sknM2, pp.sknM2, { cenaPath: 'C.priplatky.sknM2' })) : null,
    prechodoveAno ? null : mkPrip('prechMat', 'PŘECHODOVÉ PLECHY - NEREZ (MATERIÁL)', prechKg1 * nastupist, c.prechodoveKgKc, { cenaPath: 'C.prechodoveKgKc' }),
    /* Příplatková varianta jen tehdy, když montáž není už ve volitelných —
     * jinak by se táž práce naúčtovala dvakrát. */
    prechMontAno ? null : mkPrip('prechMont', 'PŘECHODOVÉ PLECHY - NEREZ (MONTÁŽ)', nastupist, pp.prechMontKc, { cenaPath: 'C.priplatky.prechMontKc' }),
    mkPrip('madlaBoky', 'MADLA NA BOČNÍCH STĚNÁCH (dřevo, lak)', (nastupist - 1) * ((z.hloubka + 0.16) * 1.2) * 2, pp.madlaBmKc, { cenaPath: 'C.priplatky.madlaBmKc' }),
    mkPrip('madlaZadni', 'MADLA NA ZADNÍ STĚNĚ (dřevo, lak)', (nastupist - 1) * ((z.sirka + 0.16) * 1.2), pp.madlaBmKc, { cenaPath: 'C.priplatky.madlaBmKc' }),
    /* K29-N1: měď jen se zastřešením v nabídce. Výjimka: vlastní platné
     * ruční množství mědi = vědomá dohoda obchodníka, řádek zůstává. Název
     * se zapíše i bez řádku, ať přepisy mědi nejsou „sirotci" (#4). */
    ext ? ((zastreseniVNabidce || medStrechaPrepsana)
      ? mkPrip('medStrecha', MED_STRECHA_NAZEV, medStrechaM2, pp.medStrechaM2, { cenaPath: 'C.priplatky.medStrechaM2' })
      : (zapisNazev(MED_STRECHA_NAZEV), null)) : null,
    ext ? mkPrip('ventilator', 'VENTILÁTOR (EXT)', 1, pp.ventilatorKc, { cenaPath: 'C.priplatky.ventilatorKc' }) : null,
    mkPrip('zabranyDvere', 'ZÁBRANY DO DVEŘNÍCH VSTUPŮ', nastupist, pp.zabranyDvereKc, { cenaPath: 'C.priplatky.zabranyDvereKc' }),
    /* MONTÁŽ ŠACHETNÍCH DVEŘÍ zrušena 2. 9. 2026 na pokyn J. V.: v excelové
     * předloze pod čarou není a obchodník si ji podle potřeby přidá ručně
     * („+ přidat položku" v příplatcích). Ceníkový klíč `montazDveriKc`
     * ZŮSTÁVÁ i s cenou — je to vodítko, za kolik tu ruční položku nacenit,
     * a kdyby se měla vrátit, stačí sem přidat řádek zpátky. */
    /* Osm příplatků z excelové předlohy (1. 9. 2026). Množství 1 = za akci;
     * cena je ceníková a v zakázce jde přepsat. V Excelu jsou u zakázky
     * všechny nulové — je to nabídkové menu, ne automatika. */
    /* Zábrany proti pádu jsou v předloze na KAŽDÉM nástupišti (2. 9. 2026:
     * v Excelu množství 6,0 při šesti nástupištích) — stejně jako zábrany
     * do dveřních vstupů. Ostatní položky z předlohy mají množství 1: i v Excelu
     * jsou prázdné, je to nabídkové menu, ne automatika. */
    mkPrip('zabranyPad', 'ZÁBRANY PROTI PÁDU DO ŠACHTY', nastupist, +pp.zabranyPadKc || 0, { cenaPath: 'C.priplatky.zabranyPadKc' }),
    mkPrip('demontazOhrazeni', 'DEMONTÁŽ STÁVAJÍCÍHO OHRAZENÍ', 1, +pp.demontazOhrazeniKc || 0, { cenaPath: 'C.priplatky.demontazOhrazeniKc' }),
    mkPrip('malbaSchodnic', 'MALBA SCHODNIC', 1, +pp.malbaSchodnicKc || 0, { cenaPath: 'C.priplatky.malbaSchodnicKc' }),
    mkPrip('naterOhrazeni', 'NÁTĚR CELÉHO OHRAZENÍ', 1, +pp.naterOhrazeniKc || 0, { cenaPath: 'C.priplatky.naterOhrazeniKc' }),
    mkPrip('naterOkopovych', 'NÁTĚR POUZE OKOPOVÝCH PLECHŮ', 1, +pp.naterOkopovychKc || 0, { cenaPath: 'C.priplatky.naterOkopovychKc' }),
    mkPrip('prosklenaStena', 'PROSKLENÁ STĚNA VEDLE ŠACHTY', 1, +pp.prosklenaStenaKc || 0, { cenaPath: 'C.priplatky.prosklenaStenaKc' }),
    mkPrip('demontazVytahu', 'DEMONTÁŽ STÁVAJÍCÍHO VÝTAHU', 1, +pp.demontazVytahuKc || 0, { cenaPath: 'C.priplatky.demontazVytahuKc' }),
    mkPrip('destovySvod', 'DEŠŤOVÝ SVOD', 1, +pp.destovySvodKc || 0, { cenaPath: 'C.priplatky.destovySvodKc' }),
    /* Fixní část lešení je v příplatcích táž jako ve volitelných — jeden klíč
     * c.leseniFix. Dokud měla každá větev vlastní číslo, znamenalo přesunutí
     * lešení ze základní ceny do příplatků tichou změnu ceny o tisíce korun. */
    v.leseniVnitrni ? null : mkPrip('leseniVnitrni', 'LEŠENÍ - vnitřní', leseniVez, c.leseniVnitrniKc,
      { cenaPath: 'C.leseniVnitrniKc', fix: c.leseniFix }),
    v.leseniHlava ? null : mkPrip('leseniHlava', 'LEŠENÍ - dokončení hlavy šachty', z.prejezd, pp.leseniHlavaKc,
      { cenaPath: 'C.priplatky.leseniHlavaKc' }),
    /* VNĚJŠÍ LEŠENÍ U INTERIÉROVÉ ŠACHTY JE PŘÍPLATEK (22. 9. 2026 večer,
     * pokyn J. V.: „vnější lešení vrať do příplatkových položek").
     *
     * Oprava K1 z odpoledne ho u interiérové šachty vyřadila z volitelných
     * I z příplatků. Rozhodnutí přitom znělo „primárně nenabízet" — tedy
     * nedávat do základní ceny, ne zakázat. Jsou interiérové šachty, kde se
     * vnější lešení stavět musí, a obchodník pak neměl kam sáhnout.
     *
     * Na exteriérové šachtě platí dál dvojdomost: v základní ceně (zaškrtnuté
     * ve volitelných), jinak příplatek. Na interiérové je vždycky příplatek,
     * protože do základní ceny se tam dostat nemůže (`dostupne: ext` u
     * volitelných) — proto se tu na `v.leseniVnejsi` neptá. Zaškrtnutí
     * z matice Výchozí by jinak u interiérové šachty příplatek schovalo,
     * aniž by lešení bylo kde jinde. */
    (!ext || !v.leseniVnejsi) ? mkPrip('leseniVnejsi', 'LEŠENÍ - vnější', leseniU, c.leseniVnejsiKc,
      { cenaPath: 'C.leseniVnejsiKc', fix: c.leseniFix }) : null,
    /* HÁKY, ZÁBRADLÍ a SOKL i mezi příplatky (16. 9. 2026, zadání J. V.:
     * „z volitelných položek do základní ceny přidej do příplatkových i ty
     * zbývající a ať se chovají stejně jako lešení").
     *
     * Do teď byly tyhle tři jen ve volitelných. Odškrtnutím tedy zmizely
     * úplně — zákazník si je nemohl doobjednat a obchodník neměl kam sáhnout,
     * když je nechtěl mít v základní ceně. Lešení a přechodové plechy to
     * uměly od začátku; tyhle tři na to jen nikdo nedošel.
     *
     * Množství i sazba jsou TYTÉŽ výrazy jako ve volitelných — jeden zdroj,
     * ať přesun mezi základní cenou a příplatkem cenu nemění. Právě na tomhle
     * pravidle stojí lešení (viz poznámka o c.leseniFix výš).
     *
     * Dostupnost se drží stejného dělení: háky a sokl jen na exteriérové
     * šachtě, zábradlí jen na interiérové. Nabízet v příplatcích něco, co
     * volitelné pro tuhle šachtu vůbec neukazují, by byl nový nesoulad. */
    (ext && !v.haky) ? mkPrip('haky', 'HÁKY NA MYTÍ ŠACHTY (EXT)', 3, c.hakyKc,
      { cenaPath: 'C.hakyKc' }) : null,
    (!ext && !v.zabradli) ? mkPrip('zabradli', 'ÚPRAVY/NAPOJENÍ ZÁBRADLÍ (INT)', nastupist, c.zabradliKc,
      { cenaPath: 'C.zabradliKc' }) : null,
    (ext && !v.sokl) ? mkPrip('sokl', 'OPLECHOVÁNÍ SOKLU PROHLUBNĚ (EXT)', z.sirka + 2 * z.hloubka, c.soklBmKc,
      { cenaPath: 'C.soklBmKc' }) : null,
    /* #757: engineering jako příplatek jen u kalkulace s příznakem (viz engPrip). */
    engPrip ? mkPrip('engineering', 'ENGINEERING', 1, +c.engineeringKc || 0,
      { cenaPath: 'C.engineeringKc' }) : null,
    ...(Array.isArray(z.priplatkyVlastni) ? z.priplatkyVlastni : []).map((vl, i) =>
      ({ ...mkPrip('vlastni:' + i, vl.nazev, +vl.mnozstvi || 0, +vl.cena || 0,
        { vlastni: true, pozn: vl.kid ? 'trvalá položka z ceníku' : 'ruční položka' }), kid: vl.kid || null })),
  ].filter(Boolean);
  if (z.priplatkyVyber) priplatky = priplatky.filter(p => z.priplatkyVyber.includes(p.key));
  const priplatkyNaklad = priplatky.reduce((a, r) => a + r.naklad, 0);
  const priplatkyCena = priplatky.reduce((a, r) => a + r.sMarzi, 0);
  /* #758: nová kalkulace má rezervu už v cenách položek (mkPrip). */
  const priplatkyRez = (z.rezervaPriplatkyPct && !nova)
    ? (fixes ? priplatkyNaklad : priplatkyCena) * z.rezervaPriplatkyPct * (1 + m) : 0;
  const priplatkyCenaCelkem = CEIL(priplatkyCena + priplatkyRez, 1000);

  /* ---------- DPH ---------- */
  const dph = c.dph;
  const souhrn = {
    zakladNaklad, zakladMarze: zakladCena - zakladNaklad,
    zakladCena: zakladCenaZaokr, zakladDph: zakladCenaZaokr * dph,
    zakladSDph: zakladCenaZaokr * (1 + dph),
    priplatkyCena: priplatkyCenaCelkem, priplatkyDph: priplatkyCenaCelkem * dph,
    priplatkySDph: priplatkyCenaCelkem * (1 + dph),
  };
  /* CENA MŮSTKŮ PRO SAMOSTATNÝ ŘÁDEK NABÍDKY (#560, A-Q8/9). Jen ve
   * skladebném modelu. Podíl na rezervě se počítá stejně jako rezerva
   * celku (Model 2: z nákladu), zaokrouhluje se nahoru na tisíce jako
   * základ. `zakladCena` zůstává CELKOVÁ (šachta + můstky) — krycí list,
   * Pipedrive i controlling ji čtou beze změny; nabídka z ní šachtu
   * dopočte jako rozdíl (cenaNabidkyOck). */
  if (s5) {
    const rezMustky = s5.naklad * z.rezervaZakladPct;
    const cenaMustky = Math.min(CEIL(s5.sMarzi + rezMustky * (1 + m), 1000), zakladCenaZaokr);
    souhrn.mustkyNaklad = s5.naklad + rezMustky;
    souhrn.mustkyCena = cenaMustky;
  }
  /* CENY PŘED ZAOKROUHLENÍM NA TISÍCE (VS #570, R3). Víc šachet v nabídce
   * zaokrouhluje jen součet šachet; ten musí vzniknout z cen PŘED `CEIL`.
   * Dopočet `zakladNaklad + zakladMarze` se v plovoucí čárce může lišit
   * o zlomek haléře a `CEIL` na hraně tisícovky by pak skočil o 1 000 Kč —
   * proto vlastní pole přímo z téhož výrazu, ze kterého je `CEIL`.
   * NEVÝČTOVÁ (enumerable: false): JSON výsledku (otisk zámku, export,
   * zlatá sada VS-E0) je tím bajt po bajtu stejný jako před VS; po klonu
   * přes JSON zmizí, ale čte je jen obal víc šachet nad čerstvým výpočtem. */
  const predZaokr = { zakladCenaPredZaokr: zakladCena, priplatkyCenaPredZaokr: priplatkyCena + priplatkyRez };
  if (s5) predZaokr.mustkyCenaPredZaokr = s5.sMarzi + s5.naklad * z.rezervaZakladPct * (1 + m);
  Object.keys(predZaokr).forEach(k => Object.defineProperty(souhrn, k,
    { value: predZaokr[k], enumerable: false, writable: true, configurable: true }));

  return {
    odvozene: { vyskaSachty: H, vyskaPodlazi, svetlaVyska, vyskaProsklene, sirkaDveri, leseniVez, leseniU },
    parametry: { ramy, portPricniky, sloupkyPortalu, kratkePricniky, spojky, pocetCilek },
    profily: { rows: profilyRows, celkemM: profM, celkemKg: profKg, celkemM2: profM2, lemovani: { m: dLemovani, kg: lemKg, m2: lemM2 },
               /* jen u neznámého rozměru — platný výsledek zůstává beze změny (#372) */
               ...(nezname.length ? { nezname } : {}) },
    plechy: { spojeRows, ks: plechyKs, kg: plechyKg, m2: plechyM2 },
    zaskleni: { rozmer: g, zadni: { ks: zadniKs, m2: zadniM2 }, bocni: { ks: bocniKs, m2: bocniM2 },
                svetliky: { ks: svetlikKs, m2: svetlikM2 }, svetlikyBoky: { ks: svetlikBokKs, m2: svetlikBokM2 },
                /* Výplň nad dveřmi a vedle nich (N58): volba a plocha plechu.
                 * Od #375 i počet bočních světlíků, rozložení po dveřích,
                 * mezera vedle dveří, plochy polí a čím se vyplní (materiál
                 * po stěnách A a C) — z toho čte specifikace, kontrola
                 * i Detail, aby text neříkal nic jiného než cena. */
                vypln: { nad: nadV, boky: bokyV, nadPlechM2, bokyPlechM2,
                         bokyKs, bokyKsAuto: bokyPocetAuto(z), bokyKsRucne: bokyPocetRucne(z),
                         dvere: dvereCelkem, dvereDva: bokyDvereDva, dvereJeden: bokyDvereJeden,
                         dvereBez: bokyDvereBez, mezera: bokMezera,
                         nadM2: nadPoleM2.A + nadPoleM2.C, bokyM2,
                         /* Šířka jednoho bočního světlíku v m (#381):
                          * předpočítaná (plocha podle rozložení / 2,2 / N),
                          * ruční (jen Model 2 při ručním počtu, jinak null)
                          * a ta, ze které je plocha boků. */
                         sirkaPredpocitana: bokySirkaPredpocitana, sirkaRucne: bokySirkaRucne,
                         sirka: bokySirkaRucne != null ? bokySirkaRucne : bokySirkaPredpocitana,
                         material: { nad: nadRozres, boky: bokyRozres } },
                bokyZadniM2: skloBokyZadniM2, celniM2: skloCelniM2, celkemM2: skloCelkemM2,
                /* Plocha po stěnách A–D (#268). Zatím jen se vydává — cenu
                 * pořád tvoří součty výš. Bude z ní stavět režim „opláštění
                 * po stěnách" a Detail výpočtu. */
                steny: skloSteny,
                /* Rozpad zadní stěny pro Detail výpočtu (V37, 14. 9. 2026):
                 * patra bez nástupiště C jsou plné sklo, patra s nástupištěm
                 * mají portál a nad ním světlík. */
                /* Od 24. 9. 2026 (N46) jde u průchozí šachty do ceny rozpad
                 * `nastupisteSten`; zadniPlne/zadniPortaly zůstávají jen jako
                 * údaj o celé stěně a otvorech (neprůchozí: beze změny). */
                nastupisteSten,
                zadniPlne: { m2: zadniPlneM2 },
                zadniPortaly: { ks: nastupistC, m2: zadniPortalyM2, otvorM2: zadniOtvorM2,
                                  dvereM2: nastupistC * zadniOtvorM2, svetlikyM2: svetlikZadniM2 },
                svetlikyZadni: { ks: svetlikZadniKs, m2: svetlikZadniM2 } },
    dily: { terceKs, terceKg, listyKs, listyBm: listyCelkBm, listyKg, oplDvereKs, oplDvereKg, oplDvereM2,
            podestKs, podestKg, podestM2, prechKs, prechKg },
    spojovaci: { rows: spojovaciRows, celkem: spojovaciKc, nytovaniKs },
    strecha: { m2: ext ? strechaM2 : 0, mustekNahore, mustekM2: strechaMustekM2, vNabidce: zastreseniVNabidce },
    /* #354: rozměr a tvar ceny můstků pro specifikaci, nabídku a kontroly. */
    mustky: mustkyR,
    lakovani: { lakovna, tomas, pouzito: lakovaniKc, rezim: L.rezim, vlastniRows: vlLakRows, vlastniKc: lakVlastniKc,
      /* #666: jen s cenou z nabídky lakovny — bez ní tvar výsledku beze změny. */
      ...(lakNabidka !== null ? { nabidka: lakNabidka, dleCeniku: lakDleCeniku } : {}) },
    montaz: { hodinyNavic: hn, hodinyNavicCelkem: hodinyNavic, hod1osoba: montazHod1, hodCelkem: montazHod, dni: montazHod1 / 8 },
    nazvyPolozek,
    /* PÁSY OPLÁŠTĚNÍ TAK, JAK JE SPOČÍTALO JÁDRO (#268).
     *
     * Vydávají se ven kvůli NÁKRESU stěn v Zadání šachty. Obrazovka si je
     * schválně nepočítá sama: jádro dělicí výšku ořezává (pás nesmí pod
     * předchozí ani nad horní hranu) a plochu pod nulou bere jinak než nad
     * ní. Nákres, který by si to spočítal po svém, by při první změně
     * pravidel ukazoval něco jiného, než z čeho vyšla cena — a obrázek,
     * kterému se nedá věřit, je horší než žádný.
     *
     * Ve standardním režimu je pole prázdné; kreslit není co. */
    /* `skloJenSPlochou` (#572) není číslo, jen razítko kódu: specifikace
     * smí vynechat sklo s nulovou plochou. Zmrazený výsledek nabídky
     * odeslané dřív ho nemá → dotisk dá původní text (tsMaSklo v techspec.js). */
    oplasteni: { rezim: oplRezim, skloJenSPlochou: true, vyska: vyskaProsklene, pasy: oplPasy,
                 zakladSten: oplZakladSteny,
                 /* #375: základ pásů (stěny bez světlíků u dveří) a světlíky
                  * s materiálem a stěnou — nákres je připíše ke své stěně. */
                 zakladPasu: oplZakladPasu, svetliky: oplSvetliky,
                 sirkySten: stenaSirka, plochaCelkem: oplPlochaCelkem,
                 podleTypu: Object.keys(oplPodleTypu).map(k => ({ klic: k, ...oplPodleTypu[k] })) },
    sekce, volitelneKatalog, souctySekci: Object.assign({ hrubaOck: s1, oplasteni: s2, volitelne: s3, rezie: s4 }, s5 ? { mustky: s5 } : {}), rezerva,
    priplatky, souhrn,
  };
}

/* MIGRACE 11. 8. 2026 — tři fixní částky lešení se slučují do jedné.
 *
 * Do této verze měl ceník `leseniVnitrniFix`, `leseniVnejsiFix` a
 * `priplatky.leseniHlavaFix`. Uložené zakázky i zveřejněný ceník je pořád
 * nesou; kdyby se jen přestaly číst, spadla by fixní část lešení na nulu a
 * cena by se tiše propadla o desítky tisíc. Proto se hodnota převezme —
 * a to z VNITŘNÍHO lešení, protože to je ta cena, kterou uživatel označil
 * za platnou (18 000 Kč). Staré klíče se zahazují, aby v datech nezůstal
 * druhý zdroj, ke kterému by se dalo omylem vrátit.
 *
 * Funkce je bez návratové hodnoty a mění ceník na místě; volá se z migrace
 * zakázky (zakazka.js) i při načtení ceníku programu (program_ui.js). */
/* CHYBĚJÍCÍ KLÍČ CENÍKU SE DOPLNÍ, AŤ NEMÁ JAK ZMIZET (nález V38, 14. 9. 2026).
 *
 * Ceník se zveřejňuje z ceníku OTEVŘENÉ VARIANTY. Zakázka uložená dřív, než
 * nějaká položka vznikla, ten klíč vůbec nemá — a zveřejněním z takové
 * zakázky se položka z platného ceníku ztratí. Přesně to se stalo mezi
 * verzemi 24 a 25: „Sklo VSG 4.4.2" zmizelo, aniž by ho kdokoli mazal, a pět
 * dní se interiérové nabídky počítaly bez něj. J. V.: „nic jsem neodebíral."
 *
 * Doplňuje se JEN chybějící klíč a JEN hodnotou ze sestavení (v repozitáři
 * vynulovanou), takže se žádná cena nemění — chybějící klíč se ve výpočtu
 * stejně chová jako nula. Rozdíl je v tom, že prázdná položka je v ceníku
 * vidět a přežije zveřejnění. Hodnoty, které v ceníku jsou, se nepřepisují.
 *
 * Vrací počet doplněných klíčů (pro testy a pro hlášku). */
/* Klíče, které se NIKDY nedoplňují ze vzoru (P2, nálezy N2/N3, 21. 9. 2026).
 *
 * `ukazkove` a `prazdny` nejsou schéma ceníku — jsou to značky o STAVU dat
 * („tenhle ceník je ukázkový / vynulovaný"). Vzorem je ale DEFAULT_CENIK ze
 * sestavení, které je pro GitHub vynulované a obě značky nese. Doplňování
 * chybějících klíčů je tím vtisklo do každé zakázky, která šla přes
 * normalizaci — a protože normalizaci pouští i server při POST /api/zakazky,
 * vracel se klientovi soubor, kde každá varianta měla `cenik.ukazkove = true`,
 * přestože klient nic takového neposlal.
 *
 * Důsledek u uživatele: uzamčené varianty se při načtení nepřepočítávají,
 * takže značka zůstala — červená lišta „Ceník není nahraný, všude svítí nuly"
 * a vypnutá tlačítka tisku nabídky na ostrých zakázkách, které ceník měly.
 *
 * Značka musí jít s čísly, ne se schématem. */
/* Názvy jsou tu NAPSANÉ DOSLOVA, ne převzaté z `UKAZKOVE_KLIC`/`PRAZDNY_KLIC`
 * v ukazkove.js — a je to nutnost, ne lenost.
 *
 * Sestavená aplikace je jeden skript a `ukazkove.js` v něm stojí AŽ ZA
 * `engine.js`. Odkaz na tamní `const` by se vyhodnocoval v jeho dočasné
 * mrtvé zóně (TDZ) a vyhodil by výjimku. Nepomůže ani `typeof`: u proměnné
 * v TDZ hází i on — chrání jen před úplně nedeklarovaným jménem. Výjimka
 * v hlavním skriptu ukončí jeho vyhodnocování, takže se nenainicializuje
 * nic, co stojí níž, a aplikace se vůbec nespustí. Přesně to se 21. 9. 2026
 * stalo a chytil to až kouřový test v prohlížeči.
 *
 * Že se obě místa nerozejdou, hlídá test_ukazkove_znacky.js. */
const CENIK_NEDOPLNOVAT = ['ukazkove', 'prazdny', 'dleNabidky'];

function cenikDoplnKlice(cenik, vzor) {
  const c = cenik, v = vzor;
  if (!c || typeof c !== 'object' || !v || typeof v !== 'object') return 0;
  let doplneno = 0;
  Object.keys(v).forEach(k => {
    if (CENIK_NEDOPLNOVAT.indexOf(k) >= 0) return;
    const hodnota = v[k];
    if (hodnota && typeof hodnota === 'object' && !Array.isArray(hodnota)) {
      if (!c[k] || typeof c[k] !== 'object') { c[k] = {}; doplneno++; }
      doplneno += cenikDoplnKlice(c[k], hodnota);
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(c, k)) {
      c[k] = (typeof hodnota === 'number') ? 0 : hodnota;
      doplneno++;
    }
  });
  return doplneno;
}

/* STATIKA OPLÁŠTĚNÍ — ZAŠKRTNUTÍ A SAZBA (#667, J. V. 18. 11. 2026).
 *
 * Statické posouzení opláštění nevyžadují všichni dodavatelé výtahů, proto
 * je to zaškrtávací položka šachty: `Z.statikaOpl` true = zaškrtnuto,
 * false = odškrtnuto, chybí (null) = výchozí stav, tj. zaškrtnuto právě
 * tehdy, když šachta má opláštění (plocha > 0) — jako před #667, takže
 * žádná uložená zakázka se nezlevní ani nezdraží. Klíč není ve vzoru zadání
 * (DEFAULT_ZADANI), import ho tedy nedoplní. Jiná hodnota než true/false
 * = výchozí stav (tvar hlídá server, ULO_VYCTY_MIMO_VZOR). */
function statikaOplZahrnuta(z, oplPlocha) {
  /* #761 (J. V. 24. 11. 2026): nová kalkulace přepínač nemá — jen opláštění. */
  if (kalkNova(z)) return (+oplPlocha || 0) > 0;
  const v = z ? z.statikaOpl : undefined;
  if (v === true) return true;
  if (v === false) return false;
  return (+oplPlocha || 0) > 0;
}
/* NOVÁ KALKULACE (ER, 24. 11. 2026): zadání s příznakem `kalkVerze` ≥ 2
 * (ZADANI_NOVA). Jen celé číslo — text ani true příznak nejsou. */
function kalkNova(z) {
  return !!z && Number.isInteger(z.kalkVerze) && z.kalkVerze >= 2;
}
/* Volby výběru v zadání (revize #667 N4): výchozí stav jde vždy vrátit.
 * Hodnota '' = výchozí (klíč se smaže / null), '1' = Ano, '0' = Ne. */
function statikaOplVolby(z, oplPlocha) {
  const v = z ? z.statikaOpl : undefined;
  const auto = v !== true && v !== false;
  const vych = (+oplPlocha || 0) > 0 ? 'Ano' : 'Ne';
  return [
    { hodnota: '', text: 'výchozí (' + vych + ')', vybrano: auto },
    { hodnota: '1', text: 'Ano', vybrano: v === true },
    { hodnota: '0', text: 'Ne', vybrano: v === false },
  ];
}
/* Sazba statiky opláštění: vlastní klíč, když ho ceník nese jako číslo;
 * jinak (starší ceník) sazba statiky OCK — dosavadní cena. */
function statikaOplSazba(c) {
  if (c && Object.prototype.hasOwnProperty.call(c, 'statikaOplKc') && c.statikaOplKc !== null
    && c.statikaOplKc !== '' && isFinite(+c.statikaOplKc)) return +c.statikaOplKc;
  return c ? c.statikaKc : 0;
}
/* Částka z nabídky lakovny (#666): číslo ≥ 0, jinak null (= dle ceníku).
 * Prázdné pole, null, text nebo záporné číslo částkou nejsou. */
function lakNabidkaCastka(L) {
  if (!L || typeof L !== 'object' || !Object.prototype.hasOwnProperty.call(L, 'nabidkaKc')) return null;
  const h = L.nabidkaKc;
  return (typeof h === 'number' && isFinite(h) && h >= 0) ? h : null;
}
/* MIGRACE CENÍKU: nový klíč `statikaOplKc` se předvyplní sazbou statiky OCK
 * (`statikaKc`) — v ceníku sestavení po načtení zveřejněné verze, v ceníku
 * uložené varianty při importu i v kandidátech serverové kontroly B112.
 * Volá ji cenikMigraceLeseni, takže běží všude tam, kde se ceník migruje,
 * a vždy PŘED doplněním chybějících klíčů nulou (cenikDoplnKlice). */
function cenikMigraceStatikyOpl(cenik) {
  if (!cenik || typeof cenik !== 'object') return;
  if (!Object.prototype.hasOwnProperty.call(cenik, 'statikaOplKc') && cenik.statikaKc !== undefined)
    cenik.statikaOplKc = cenik.statikaKc;
}

function cenikMigraceLeseni(cenik) {
  if (!cenik || typeof cenik !== 'object') return;
  cenikMigraceStatikyOpl(cenik);
  if (cenik.leseniFix == null) {
    const stary = [cenik.leseniVnitrniFix, cenik.leseniVnejsiFix].find(x => x != null);
    if (stary != null) cenik.leseniFix = +stary || 0;
  }
  delete cenik.leseniVnitrniFix;
  delete cenik.leseniVnejsiFix;
  if (cenik.priplatky && typeof cenik.priplatky === 'object') {
    delete cenik.priplatky.leseniHlavaFix;
    /* POZOR: `zabranyPadKc` se 1. 9. 2026 dopoledne zahazoval jako mrtvý klíč —
     * a odpoledne ho J. V. vrátil k životu („zaveď těch osm příplatků všechny,
     * tak jak jsou"). Mazání je proto pryč; kdo měl v ceníku uloženou hodnotu,
     * o ni nepřijde. Poučení: mrtvý klíč nemusí být mrtvý nápad.
     * Původní komentář k rozhodnutí:
     * klíč nikdy neměl řádek v ceníku a žádná kalkulace ho nepoužívala, takže
     * nesl vždycky nulu a jen mátl při kontrole pokrytí ceníku. Uložené
     * a zveřejněné ceníky ho pořád nesou — proto se maže tady, stejnou cestou
     * jako `leseniHlavaFix`. Kdyby se zábrany proti pádu měly nabízet, patří
     * do KATALOGU trvalých položek (sekce příplatky), ne zpátky do kódu:
     * osm trvale nulových řádků by zaplevelilo každou nabídku. */
  }
}

if (typeof module !== 'undefined') module.exports = { vypocet, lakNabidkaCastka, profilyNezname, mustkyPocet, mustkySkupiny, mustekSkupinaOciste, mustekSkupinaNova, mustkyNaSkupiny, mustkyCenikSkladebny, mustkyProvedeniMimoVychozi, MUSTEK_PODLAHY, MUSTEK_ZABRADLI, MUSTEK_KOTVENI, MUSTKY_SKLADBA_KLICE, MUSTEK_RADEK, MUSTKY_SKUPIN_MAX, MUSTEK_TEXT_MAX, mustkyCenikNovy, mustkyRozpad, mustekDelkaMm, mustekSloupVychoziM, MUSTEK_SLOUP_ODPOCET_M, cenikMigraceMustku, mustkyCenikKontrola, MUSTEK_REF_SIRKA_MIN_MM, MUSTEK_REF_SIRKA_MAX_MM, MUSTKY_CENIK_KLICE, MUSTEK_DELKA_VYCHOZI_MM, nadDvermiVypln, bokyVypln, NAD_DVERMI_VOLBY, NAD_DVERMI_NABIDKA, svetlikyStavbaNaBez, BOKY_VYPLN_VOLBY, BOKY_DVERI_VOLBY, bokyPocet, bokyPocetAuto, bokyPocetRucni, bokyPocetRucne, bokySirkaRucniMm, svetlikyBokyMigrace, DEFAULT_ZADANI, DEFAULT_CENIK, OPLASTENI_TYPY, oplasteniTypy, oplasteniVychoziTyp, OPLASTENI_STENY, oplasteniStenyVychozi, oplasteniPasyMeze, oplasteniProhlubenVse, oplasteniProhlubenNastav, oplasteniProhlubenSleduj, OPL_BEZ_SVETLIKY_KLICE, oplasteniBezStenySedi, oplasteniBezPlati, oplasteniVolba, oplasteniVolbaNastav, oplasteniBezSrovnej, PROFILY_VYCHOZI, CEIL, cenikMigraceLeseni, cenikMigraceStatikyOpl, kalkNova, statikaOplZahrnuta, statikaOplSazba, statikaOplVolby, cenikDoplnKlice, CENIK_NEDOPLNOVAT, skloVolba, skloMigraceNazvu, SKLO_VSG441, SKLO_VSG442, nastupisteCelkem, patraProVypocet, LESENI_ODSTUP_M };
