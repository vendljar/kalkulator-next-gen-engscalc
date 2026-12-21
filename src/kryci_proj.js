/* ============================================================
 * KRYCÍ LIST ZAKÁZKY PROJ – datový model (jeden zdroj pravdy)
 * Obdoba kryci.js, ale navázaná na KALKULACI PROJ (projekční
 * a inženýrská činnost) místo na kalkulaci OCK.
 *
 * Používá jej záložka Krycí list zakázky PROJ (kryci_proj_ui.js)
 * i generování do Wordu. Každé pole má příslušnost k verzi:
 * 'bo' (Backoffice) a/nebo 'techdata' (Technické oddělení) – Word
 * se generuje VŽDY v obou verzích, stejně jako u krycího listu OCK.
 * Hodnota pole: ruční přepis > prefill > prázdno.
 *
 * Zásada shodná s cenovou nabídkou PROJ: ceny se nikdy nevymýšlejí.
 * Vše, co je v krycím listu vyčíslené, pochází z vypocetProj(PJ, PC).
 * Neoceněná činnost se vypíše jako „není součástí nabídky“, nikdy
 * s nulou ani s odhadem.
 * ============================================================ */

/* PLATEBNÍ PODMÍNKY PROJ Z FIRMY (#367 fáze 2, 19. 10. 2026): splatnost,
 * pokuty a limit pokut nese Nastavení → Firma (NAST.firma.podminky.proj),
 * továrna je PODMINKY_VYCHOZI v podminky.js. V Node testech, kde bývá
 * načtený jen tenhle modul, se podminky.js načte vedle. */
function kryciProjPodm() {
  if (typeof PODMINKY !== 'undefined') return PODMINKY;
  return (typeof require === 'function') ? require('./podminky.js').PODMINKY : null;
}
function kryciProjPodmEf(firma) {
  const f = firma !== undefined ? firma : ((typeof firmaAktualni === 'function') ? firmaAktualni() : {});
  return kryciProjPodm().podminkyEf(f);
}
/* Číselník sazeb smluvní pokuty — znění továrny (dřív trojice v kryci.js
 * a její kopie tady). Pole krycího listu berou číselník z Firmy. Že se OCK
 * a PROJ nerozešly, hlídá test_standardy.js. */
const KRYCI_POKUTY_SAZBY = kryciProjPodm().podminkyEf({}).sazbyPokut.slice();

/* Zálohy a limit pokut (12. 8. 2026) — také jeden zdroj v kryci.js, tady jen
 * záloha pro samostatný Node běh. U projekce nesou volby holé procento bez
 * milníku: projekce se fakturuje po stupních dokumentace, ne po podpisu
 * a montáži, takže by věta u zálohy mátla. */
const KRYCI_PROJ_ZALOHY = ['Bez zálohy', 'Záloha 30 %', 'Záloha 50 %', 'Záloha 70 %'];
const KRYCI_PROJ_LIMIT_POKUT = kryciProjPodm().podminkyLimitVolby(kryciProjPodm().podminkyEf({}));   // znění továrny

/* devět činností v pořadí VZORu (klíče sekcí engine_proj.js) */
/* Kdo nabídku vypracoval (#146) – u projekce platí totéž co u OCK; funkce
 * z kryci.js se v sestavené aplikaci sdílejí, v Node testech (kde je načtený
 * jen tenhle modul) se použije firemní záloha. */
function kryciProjObchodnik(f) {
  return typeof kryciObchodnikJmeno === 'function'
    ? kryciObchodnikJmeno(f) : firmaHodnota(f, 'zpracoval');
}
function kryciProjObchodnikKontakt(f) {
  return typeof kryciObchodnikKontakt === 'function'
    ? kryciObchodnikKontakt(f)
    : [firmaHodnota(f, 'zpracoval'), firmaHodnota(f, 'zpracovalTelefon'),
       firmaHodnota(f, 'zpracovalEmail')].filter(Boolean).join(', ');
}

const KRYCI_PROJ_CINNOSTI = [
  ['zamereni', 'Zaměření a zpracování výstupů (ZA)'],
  ['studie', 'Studie proveditelnosti (SP)'],
  ['projednani', 'Projednání studie (památkáři, územní rozvoj)'],
  ['dpz', 'Dokumentace pro povolení záměru (DPZ)'],
  ['ic', 'Inženýrská činnost (IČ)'],
  ['dps', 'Dokumentace pro provedení stavby (DPS)'],
  ['ezc', 'Ekonomická zadávací část (EZC)'],
  ['kolaudace', 'Kolaudace'],
  ['geodet', 'Geodetické zaměření'],
];

const kryciProjKc = n => Math.round(n || 0).toLocaleString('cs-CZ') + ' Kč';

/* #683 (D8-I1, technické sjednocení): je činnost v nabídce? TÉMŽ pravidlem
 * jako nabídka PROJ (nabidkaProjNabizi — cena před slevou); dřív krycí list
 * bral cenu po slevě (`celkem > 0`) a se slevou 100 % se rozešel s nabídkou
 * (rozsah činností i dopočet termínů D8). Bez modulu nabídky (sady, server)
 * a bez varianty platí cena po slevě jako dřív. Počítá se jednou na kontext. */
function kryciProjNabizi(c, key) {
  if (!c) return false;
  if (c.nabiziFn === undefined) {
    c.nabiziFn = null;
    try { if (typeof nabidkaProjNabizi === 'function' && c.varianta) c.nabiziFn = nabidkaProjNabizi(c.varianta); } catch (e) { c.nabiziFn = null; }
  }
  if (c.nabiziFn) return !!c.nabiziFn(key);
  return !!(c.sekce && c.sekce[key] && +c.sekce[key].celkem > 0);
}
/* prefill jedné činnosti: „ANO – 47 250 Kč“ / „není součástí nabídky“ */
function kryciProjCinnost(c, key) {
  const s = c.sekce && c.sekce[key];
  if (!s) return '';
  return kryciProjNabizi(c, key) ? 'ANO – ' + kryciProjKc(s.celkem) : 'není součástí nabídky';
}
/* ANO/NE bez částky – pro technickou verzi, kde se ceny neuvádějí */
function kryciProjAno(c, key) {
  const s = c.sekce && c.sekce[key];
  if (!s) return '';
  return kryciProjNabizi(c, key) ? 'ANO' : 'NE';
}

/* pole pro jednotlivé činnosti se generují z jednoho seznamu, aby se
 * krycí list nemohl rozejít s kalkulací při změně sady sekcí */
const KRYCI_PROJ_ROZSAH = KRYCI_PROJ_CINNOSTI.map(([key, label]) => ({
  id: 'cin_' + key, label: label, verze: ['bo'],
  prefill: c => kryciProjCinnost(c, key), src: 'z Kalkulace PROJ',
}));
const KRYCI_PROJ_STUPNE = KRYCI_PROJ_CINNOSTI.map(([key, label]) => ({
  id: 'st_' + key, label: label, verze: ['techdata'],
  prefill: c => kryciProjAno(c, key), src: 'z Kalkulace PROJ',
}));

/* Činnosti plánu plateb (etapa B) — zrcadlo PLAN_PROJ_SEKCE / PLAN_PROJ_ZKRATKY
 * z plan_plateb.js. Pevný seznam tady, ne odkaz: kryci_proj.js se v sadách
 * načítá i bez modulu plánu (pak platí dřívější pole krycího listu) a tisk
 * má mít pevný počet řádků. Shodu hlídá src/test_plan_plateb_kryci.js. */
const KRYCI_PROJ_PLAN_CINNOSTI = [['zamereni', 'ZA'], ['studie', 'SP'], ['projednani', 'Projednání'], ['dpz', 'DPZ'],
  ['ic', 'IČ'], ['dps', 'DPS'], ['ezc', 'EZC'], ['kolaudace', 'Kolaudace'], ['geodet', 'Geodet']];

/* TERMÍNY ZE LHŮT PROJ (D8, rozhodnutí J. V. 19. 11. 2026). Základ je datum
 * podpisu z tlačítka Prodáno (`v.prodano.datum`), lhůty jsou snímek tabulky
 * z Firmy zapsaný do varianty při prodeji (`data.kryciProj.lhutyProj`,
 * lhutyProjZmraz) — pozdější změna tabulky prodanou zakázku nemění. Do
 * prodeje se nic nedopočítává. Řetěz jen přes nabízené činnosti (cena
 * sekce v kalkulaci), ruční datum pole má přednost a řetěz jde od něj. */
function kryciProjLhutyModul() {
  if (typeof lhutyProjDopocet === 'function') return { lhutyProjDopocet };
  try { return (typeof require === 'function') ? require('./lhuty_proj.js') : null; } catch (e) { return null; }
}
function kryciProjTerminy(c) {
  if (!c) return null;
  if (c.terminyLhuty !== undefined) return c.terminyLhuty;
  const m = kryciProjLhutyModul();
  const v = c.varianta;
  const d = (v && v.data) || {};
  const kl = d.kryciProj || {};
  const prodana = !!(v && v.prodano && typeof v.prodano === 'object' && !Array.isArray(v.prodano) && v.zamek && v.zamek.zamceno);
  const h = (kl.hodnoty && typeof kl.hodnoty === 'object') ? kl.hodnoty : {};
  c.terminyLhuty = m ? m.lhutyProjDopocet({
    podpis: prodana ? v.prodano.datum : '',
    lhuty: kl.lhutyProj && typeof kl.lhutyProj === 'object' ? kl.lhutyProj : null,
    nabizi: key => kryciProjNabizi(c, key),   // #683: totéž pravidlo jako nabídka
    rucne: h,
  }) : null;
  return c.terminyLhuty;
}
function kryciProjTerminPole(id) {
  return {
    prefill: c => { const t = kryciProjTerminy(c); return (t && t[id] && t[id].datum) || ''; },
    src: c => { const t = kryciProjTerminy(c); return (t && t[id] && t[id].zdroj) || 'lhůty PROJ'; },
  };
}

const KRYCI_PROJ_SEKCE = [
  { sekce: 'Základní údaje', pole: [
    /* KL-4: obchodník = kdo nabídku vypracoval (Nastavení → Firma). Aplikace
     * nemá přihlášeného uživatele, tohle je jediný spolehlivý zdroj. */
    { id: 'obchodnik', label: 'Jméno obchodníka', verze: ['bo', 'techdata'], prefill: c => kryciProjObchodnik(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
    /* Pořadí i názvy prvních čtyř polí jsou schválně stejné jako v krycím listu
     * OCK – oba listy se čtou vedle sebe a rozdílné pořadí mate.
     * Prázdné pole hlavičky PROJ se čte z hlavičky OCK (projHlavickaEfektivni),
     * aby v listu nechyběl název akce ani adresa jen proto, že se hlavička
     * nepřevzala; popisek zdroje pak řekne, odkud hodnota přišla. */
    { id: 'nazevAkce', label: 'Název akce', verze: ['bo', 'techdata'], bind: 'ZAK.projHlavicka.nazevAkce', prefill: c => c.hl.nazevAkce, src: c => c.hlSrc('nazevAkce') },
    /* Číslo nabídky se ZATÍM přebírá z hlavičky OCK (zadání 29. 7. 2026), proto
     * se pole váže rovnou na ZAK.cislo – přepsáním se mění číslo celé zakázky,
     * ne zvláštní číslo projekční části. Kdyby PROJ někdy měl vlastní řadu,
     * vrátí se sem bind na ZAK.projHlavicka.cislo. */
    { id: 'cisloCN', label: 'Číslo nabídky (CN)', verze: ['bo', 'techdata'], bind: 'ZAK.cislo', prefill: c => c.hl.cislo, src: 'hlavička kalkulace OCK' },
    /* Číslo smlouvy o dílo projekce (zadání J. V. 15. 10. 2026, v15.10.9) —
     * vlastní pole listu PROJ, s číslem SoD realizace v listu OCK se nesdílí.
     * Od v17.10.2 (#366) návrh z čísla nabídky PROJ (sodCisloNavrh), ruční
     * přepis má přednost; doplnit jde i po odeslání nabídky, zamkne ho tisk
     * SoD (kryciProjZmrazSod). Plní symbol čísla smlouvy. */
    { id: 'cisloSod', label: 'Číslo SoD', verze: ['bo', 'techdata'], src: 'návrh z čísla nabídky', sod: 'SOD_CISLO_SMLOUVY',
      prefill: c => (typeof sodCisloNavrh === 'function' ? sodCisloNavrh(c.hl.cislo) : '') },
    { id: 'adresaStavby', label: 'Adresa stavby', verze: ['bo', 'techdata'], bind: 'ZAK.projHlavicka.adresa', prefill: c => c.hl.adresa, src: c => c.hlSrc('adresa') },
    { id: 'hodnotaBezDph', label: 'Hodnota zakázky bez DPH', verze: ['bo', 'techdata'], prefill: c => c.hodnota, src: 'z Kalkulace PROJ' },
    /* Číslo zakázky z účetnictví (D3, J. V. 19. 11. 2026): tiskne ho
     * Objednávka / Smlouva PROJ v kolonce Zakázka; prázdné = řádek se vynechá.
     * Stojí za společnými poli (pořadí shodné s krycím listem OCK).
     * Běžné pole listu (zámek jako ostatní: po CN volné, po SoD/Prodáno zmrazené). */
    { id: 'cisloZakazky', label: 'Číslo zakázky', verze: ['bo', 'techdata'], ph: 'z účetnictví, např. Z2026-…', src: 'ručně (účetnictví)' },
    /* Vlastní pole projekční části – v OCK verzi obdobu nemají. */
    { id: 'predmet', label: 'Předmět zakázky', verze: ['bo', 'techdata'], prefill: () => 'Projekční a inženýrská činnost (PROJ)', src: 'výchozí' },
    { id: 'ocenenoCinnosti', label: 'Oceněných činností', verze: ['bo', 'techdata'], prefill: c => c.ocenene, src: 'z Kalkulace PROJ' },
    { id: 'mimoNabidku', label: 'Činnosti mimo nabídku', verze: ['bo', 'techdata'], typ: 'textarea', prefill: c => c.neocenene, src: 'z Kalkulace PROJ' },
  ] },
  /* SET-3 – firemní údaje se doplní automaticky z Nastavení → Firma;
   * ruční přepis je možný (např. jiná fakturační adresa). */
  { sekce: 'Dodavatel (naše firma)', pole: [
    { id: 'dodNazev', label: 'Zhotovitel', verze: ['bo', 'techdata'], prefill: c => firmaHodnota(c.firma, 'nazev'), src: 'Nastavení → Firemní údaje' },
    { id: 'dodIcoDic', label: 'IČO / DIČ zhotovitele', verze: ['bo'], prefill: c => firmaIcoDic(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodSidlo', label: 'Sídlo zhotovitele', verze: ['bo'], prefill: c => firmaSidlo(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodBanka', label: 'Bankovní spojení zhotovitele', verze: ['bo'], prefill: c => firmaBankaRadek(c.firma), src: 'Nastavení → Firemní údaje' },
    { id: 'dodKontakt', label: 'Kontakt na zhotovitele (telefon, e-mail)', verze: ['bo', 'techdata'], prefill: c => [firmaHodnota(c.firma, 'telefon'), firmaHodnota(c.firma, 'email')].filter(Boolean).join(', '), src: 'Nastavení → Firemní údaje' },
    { id: 'dodZpracoval', label: 'Nabídku vypracoval', verze: ['bo', 'techdata'], prefill: c => kryciProjObchodnikKontakt(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
    { id: 'hlavniProjektant', label: 'Hlavní projektant (jméno, autorizace)', verze: ['bo', 'techdata'] },
  ] },
  /* Terminologie i skladba sekce jsou stejné jako v krycím listu OCK
   * (20. 8. 2026): v aplikaci ZÁKAZNÍK, bankovní údaje bez vlastního
   * předělu. Pole se `bind` čtou a zapisují TÁŽ data jako OCK — oba krycí
   * listy jsou tím provázané. */
  { sekce: 'Zákazník (smluvní partner)', pole: [
    { id: 'jmenoPrijmeni', zakaznikPole: true, label: 'Jméno a příjmení kontaktu', verze: ['bo'], prefill: c => c.hl.kontakt, src: 'z hlavičky Kalkulace PROJ' },
    { id: 'zakaznik', zakaznikPole: true, label: 'Zákazník (smluvní partner)', verze: ['bo', 'techdata'], prefill: c => c.hl.objednatel, src: 'z hlavičky Kalkulace PROJ' },
    { id: 'kontaktZakaznikTel', label: 'Telefon na zákazníka', verze: ['bo'] },
    { id: 'kontaktZakaznikEmail', label: 'E-mail na zákazníka', verze: ['bo'] },
    { id: 'ico', zakaznikPole: true, label: 'IČO', verze: ['bo'], prefill: c => c.hl.ico, src: 'z hlavičky Kalkulace PROJ' },
    { id: 'dic', label: 'DIČ', verze: ['bo'], bind: 'ZAK.dic', prefill: c => c.zak.dic, src: 'hlavička zakázky' },
    /* KL-1: sídlo zákazníka, ne adresa stavby – ty se běžně liší. */
    { id: 'adresaZakaznik', zakaznikPole: true, label: 'Adresa (sídlo) zákazníka', verze: ['bo'], prefill: c => c.hl.adresaObjednatele, src: 'z hlavičky Kalkulace PROJ (sídlo)' },
    { id: 'zastBanka', label: 'Bankovní spojení zákazníka', verze: ['bo'], bind: 'ZAK.zastupci.banka', src: 'hlavička zakázky' },
    { id: 'zastUcet', label: 'Číslo účtu / směrový kód', verze: ['bo'], bind: 'ZAK.zastupci.ucet', src: 'hlavička zakázky' },
    { id: 'zastZapis', label: 'Zápis v rejstříku (zákazník)', verze: ['bo'], bind: 'ZAK.zastupci.zapis', src: 'hlavička zakázky' },
    /* „Kontakt stavba" odstraněn 20. 8. 2026 — viz krycí list OCK. */
    /* KL-6: ve formuláři je odkaz, ne popis */
    { id: 'scoring', label: 'Scoring Cribis / Pipedrive', verze: ['bo'], typ: 'link', ph: 'https://…' },
  ] },
  /* Zástupci a kontakty ZÁKAZNÍKA (20. 8. 2026, zadání J. V.).
   *
   * Vstupy do smlouvy o dílo, které aplikace dosud neznala a dopisovaly se
   * ve Wordu. Všechna pole mají `bind` na hlavičku zakázky (`ZAK.zastupci.*`),
   * takže krycí list OCK a PROJ ukazují a zapisují TÁŽ data — provázání
   * vzniká samo, nic se nesynchronizuje.
   *
   * Telefon a e-mail jsou VŽDY dvě samostatná pole. Slepenec „tel / mail"
   * se nedá proklikat, vytřídit ani zkontrolovat.
   *
   * Osoba ve věcech smluvních je zároveň ta, která smlouvu PODEPISUJE —
   * proto má pozici a žádná zvláštní podpisová pole tu nejsou. */
  { sekce: 'Zástupci a kontakty zákazníka', pole: [
    { id: 'zastSmluvniJmeno', label: 'Ve věcech smluvních — jméno', verze: ['bo'], bind: 'ZAK.zastupci.smluvniJmeno', src: 'hlavička zakázky' },
    { id: 'zastSmluvniPozice', label: '— pozice (podepisuje smlouvu)', verze: ['bo'], bind: 'ZAK.zastupci.smluvniPozice', src: 'hlavička zakázky' },
    { id: 'zastSmluvniTel', label: '— telefon', verze: ['bo'], bind: 'ZAK.zastupci.smluvniTel', src: 'hlavička zakázky' },
    { id: 'zastSmluvniEmail', label: '— e-mail', verze: ['bo'], bind: 'ZAK.zastupci.smluvniEmail', src: 'hlavička zakázky' },
    { id: 'zastObchodniJmeno', label: 'Ve věcech obchodních — jméno', verze: ['bo'], bind: 'ZAK.zastupci.obchodniJmeno', src: 'hlavička zakázky' },
    { id: 'zastObchodniTel', label: '— telefon', verze: ['bo'], bind: 'ZAK.zastupci.obchodniTel', src: 'hlavička zakázky' },
    { id: 'zastObchodniEmail', label: '— e-mail', verze: ['bo'], bind: 'ZAK.zastupci.obchodniEmail', src: 'hlavička zakázky' },
    /* U technického zástupce chceme VŽDY aspoň jeden kontakt (zadání J. V.):
     * bez telefonu i e-mailu se na stavbě nemá kdo ozvat. Hlídá kontroly.js. */
    { id: 'zastTechnickyJmeno', label: 'Ve věcech technických — jméno', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyJmeno', src: 'hlavička zakázky' },
    { id: 'zastTechnickyTel', label: '— telefon (nutný telefon NEBO e-mail)', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyTel', src: 'hlavička zakázky' },
    { id: 'zastTechnickyEmail', label: '— e-mail (nutný telefon NEBO e-mail)', verze: ['bo', 'techdata'], bind: 'ZAK.zastupci.technickyEmail', src: 'hlavička zakázky' },
    { id: 'zastFakturyEmail', label: 'Fakturace — e-mail', verze: ['bo'], bind: 'ZAK.zastupci.fakturyEmail', src: 'hlavička zakázky' },
    { id: 'zastFakturyTel', label: 'Fakturace — telefon', verze: ['bo'], bind: 'ZAK.zastupci.fakturyTel', src: 'hlavička zakázky' },
  ] },

  /* Odpovědná osoba za projekci (20. 8. 2026, zadání J. V.): vyplňuje ji
   * OBCHODNÍK u konkrétní zakázky — není to firemní údaj, u každého projektu
   * to bývá někdo jiný. (Firemní „zástupce ve věcech technických" v
   * Nastavení → Firma je něco jiného: ten jedná za firmu ve smlouvě PROJ
   * obecně, tenhle vede tuhle konkrétní zakázku.)
   * Telefon a e-mail mají vlastní pole — jako všude jinde. */
  { sekce: 'Odpovědná osoba za projekci (za nás)', pole: [
    { id: 'odpovednyJmeno', label: 'Jméno', verze: ['bo', 'techdata'] },
    { id: 'odpovednyTel', label: 'Telefon', verze: ['bo', 'techdata'] },
    { id: 'odpovednyEmail', label: 'E-mail', verze: ['bo', 'techdata'] },
  ] },
  { sekce: 'Typ smlouvy', pole: [
    { id: 'typSmlouvy', label: 'Typ smlouvy', verze: ['bo'], typ: 'radio', o: ['Naše bez úprav', 'Naše s úpravami', 'Cizí'],
      prefill: c => kryciProjPodmEf(c && c.firma).proj.typSmlouvy, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'typProjektu', label: 'Typ projektu', verze: ['bo', 'techdata'], typ: 'radio', o: ['Nový projekt (novostavba)', 'Rekonstrukce objektu'], prefill: () => 'Rekonstrukce objektu', src: 'výchozí' },
    { id: 'pamatkovaOchrana', label: 'Objekt v památkové ochraně', verze: ['bo', 'techdata'], typ: 'radio', o: ['Ano', 'Ne', 'Zjišťuje se'] },
    { id: 'autorskaPrava', label: 'Licence k projektové dokumentaci', verze: ['bo'],
      prefill: c => kryciProjPodmEf(c && c.firma).proj.licence, src: 'Nastavení → Podmínky a texty nabídky' },
  ] },
  { sekce: 'Rozsah projekčních prací (dle Kalkulace PROJ)', pole: KRYCI_PROJ_ROZSAH.concat([
    { id: 'rozsahJine', label: 'Jiné dohodnuté činnosti', verze: ['bo'], typ: 'textarea' },
    { id: 'cenaNezahrnuje', label: 'Cena nezahrnuje', verze: ['bo'], typ: 'textarea',
      prefill: c => kryciProjPodmEf(c && c.firma).proj.cenaNezahrnuje, src: 'Nastavení → Podmínky a texty nabídky' },
    /* PD2 (#782): odchylky i u PROJ — pole do Pipedrive „Odchylky oproti
     * smluvnímu standardu“ (stejné znění jako krycí list OCK). */
    { id: 'odchylky', label: 'Jiné odchylky oproti smluvnímu standardu', verze: ['bo'], typ: 'textarea', ph: 'popis odchylek…' },
  ]) },
  { sekce: 'Platební podmínky', pole: [
    { id: 'splatnostDni', label: 'Splatnost faktur (dní)', verze: ['bo'],
      prefill: c => String(kryciProjPodmEf(c && c.firma).proj.splatnostDni), src: 'Nastavení → Podmínky a texty nabídky' },
    /* Firemní standardy (10. 8. 2026) — stejně jako u OCK. Platnost nabídky
     * měla dosud dva zdroje: krycí list ji bral z ceníku PROJ, ale v nabídce
     * OCK stála natvrdo jiná hodnota. Teď je zdroj jeden pro obojí a hodnota
     * z ceníku slouží už jen jako náhrada, kdyby firemní pole bylo prázdné. */
    { id: 'platnostNabidky', label: 'Platnost nabídky', verze: ['bo'],
      prefill: c => firmaHodnota(c.firma, 'platnostNabidky') || kryciProjMesicu(c.sazby.platnostMesicu),
      src: 'Nastavení → Podmínky a texty nabídky' },
    /* PLÁN PLATEB (etapa B, #367, 30. 9. 2026). Způsob fakturace, fakturace
     * po stupních a záloha byly čtvrtým, samostatným zněním plateb projekce
     * (vedle nabídky, smlouvy a Nastavení) a s procenty nabídky se
     * rozcházely. Nahradil je JEDEN plán plateb — editor v krycím listu,
     * v tisku řádky „Plán plateb" níž (`plan: true`). Pole se značkou
     * `stary` zůstávají v datech a ukazují se jen u odeslané nabídky z doby
     * před plánem (tiskne se, jak odešla). Způsob fakturace se odvozuje
     * z předvolby (výchozí návrh Q10); věta z Firmy platí pro předvolbu
     * „100 % po dokončení stupně". */
    { id: 'zpusobFakturace', label: 'Způsob fakturace', verze: ['bo'], stary: true,
      prefill: c => (c && !c.planStary && c.planEf && typeof planZpusobFakturace === 'function')
        ? planZpusobFakturace(c.planEf.plan, c.planEf.firemni, firmaHodnota(c.firma, 'zpusobFakturaceProj'))
        : (firmaHodnota(c.firma, 'zpusobFakturaceProj') || 'po dokončení jednotlivých stupňů dokumentace'),
      src: c => (c && !c.planStary) ? 'z plánu plateb' : 'Nastavení → Podmínky a texty nabídky' },
    { id: 'faktZamereni', label: 'Fakturace – zaměření a studie', verze: ['bo'], stary: true, prefill: () => '100 % po předání výstupů', src: 'výchozí' },
    { id: 'faktDpz', label: 'Fakturace – DPZ a inženýrská činnost', verze: ['bo'], stary: true, prefill: () => '100 % po odevzdání dokumentace', src: 'výchozí' },
    { id: 'faktDps', label: 'Fakturace – DPS a EZC', verze: ['bo'], stary: true, prefill: () => '100 % po odevzdání dokumentace', src: 'výchozí' },
    /* 12. 8. 2026: rolovací seznam místo trojice přepínačů, přibyla volba
     * 70 % a výchozí je 50 % (rozhodnutí J. V.). Přepínače se do řádku vešly,
     * dokud byly tři; se čtvrtou volbou a možností vlastního znění je
     * rozbalovátko čitelnější — a hlavně je stejné jako u výtahové šachty. */
    { id: 'zaloha', label: 'Záloha', verze: ['bo'], stary: true,
      typ: 'vyber', o: KRYCI_PROJ_ZALOHY, prefill: () => KRYCI_PROJ_ZALOHY[2], src: 'výchozí' },
    { id: 'planPredvolba', label: 'Plán plateb', verze: ['bo'], plan: true,
      vypocet: c => (c && c.planEf) ? planPopisPredvolby(c.planEf.plan, c.planEf.firemni, c.planEf.ceny) : '' },
  ].concat(KRYCI_PROJ_PLAN_CINNOSTI.map(([k, zkr]) => (
    { id: 'plan_' + k, label: 'Plán plateb — ' + zkr, verze: ['bo'], plan: true,
      vypocet: c => (c && c.planEf) ? ((+c.planEf.ceny[k] > 0) ? planCinnostText(k, c.planEf.plan, c.planEf.firemni)
        : 'není součástí nabídky') : '' }))).concat([
    /* Výběr sazby pokuty — tentýž číselník jako u OCK (KRYCI_POKUTY v kryci.js),
     * aby se dvě verze seznamu nerozešly. Předvyplněná je nula, tedy bez pokuty. */
    { id: 'pokutaTermin', label: 'Smluvní pokuta – prodlení s odevzdáním', verze: ['bo', 'techdata'],
      typ: 'vyber', get o() { return kryciProjPodmEf().sazbyPokut; },
      prefill: c => kryciProjPodmEf(c && c.firma).proj.pokutaTermin, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutaSplatnost', label: 'Smluvní pokuta – prodlení splatnosti', verze: ['bo', 'techdata'],
      /* Předvyplněných 0,05 % / den od 12. 8. 2026 — stejně jako u OCK. */
      typ: 'vyber', get o() { return kryciProjPodmEf().sazbyPokut; },
      prefill: c => kryciProjPodmEf(c && c.firma).proj.pokutaSplatnost, src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutaLimit', label: 'Limit smluvních pokut', verze: ['bo', 'techdata'],
      typ: 'vyber', get o() { return kryciProjPodm().podminkyLimitVolby(kryciProjPodmEf()); },
      prefill: c => { const ef = kryciProjPodmEf(c && c.firma); return kryciProjPodm().podminkyLimitText(ef, ef.proj.pokutaLimit); },
      src: 'Nastavení → Podmínky a texty nabídky' },
    { id: 'pokutyJine', label: 'Jiné', verze: ['bo'], typ: 'textarea' },
    { id: 'platceDph', label: 'Plátce DPH', verze: ['bo'], typ: 'radio', o: ['Ano', 'Ne'], prefill: () => 'Ano', src: 'výchozí' },
    /* KL-7: viz kryci.js. Projekce má vlastní sazbu (PC.dph) — projekční práce
     * bývají v jiné sazbě než stavební část, takže výběr míří do hlavičky
     * Kalkulace PROJ, ne do sazby OCK. */
    { id: 'sazbaDph', label: 'Sazba DPH', verze: ['bo'], typ: 'dph', dphBind: 'PC.dph',
      prefill: c => c.dph + ' %', src: 'z hlavičky kalkulace PROJ' },
    { id: 'pojisteni', label: 'Pojištění odpovědnosti projektanta', verze: ['bo'],
      prefill: c => kryciProjPodmEf(c && c.firma).proj.pojisteni, src: 'Nastavení → Podmínky a texty nabídky' },
  ]) },
  { sekce: 'Termíny', pole: [
    /* D8 (J. V. 19. 11. 2026): termíny se po prodeji dopočítají ze lhůt PROJ
     * (lhuty_proj.js, kryciProjTermin); ruční datum má přednost, ↺ vrátí dopočet. */
    { id: 'terminZahajeni', label: 'Zahájení prací (podpis smlouvy)', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminZahajeni') },
    { id: 'terminZamereni', label: 'Předání výstupů ze zaměření', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminZamereni') },
    { id: 'terminStudie', label: 'Odevzdání studie proveditelnosti', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminStudie') },
    { id: 'terminDpz', label: 'Odevzdání DPZ', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminDpz') },
    { id: 'terminPovoleni', label: 'Předpoklad povolení záměru', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminPovoleni') },
    { id: 'terminDps', label: 'Odevzdání DPS', verze: ['bo', 'techdata'], typ: 'date', ...kryciProjTerminPole('terminDps') },
    { id: 'terminJine', label: 'Jiné termíny', verze: ['bo', 'techdata'], typ: 'textarea' },
  ] },
  { sekce: 'Stupně dokumentace (technická verze)', pole: KRYCI_PROJ_STUPNE },
  { sekce: 'Projekční specifika', pole: [
    { id: 'pocetVytahu', label: 'Počet výtahů / šachet', verze: ['techdata'], prefill: () => '1', src: 'výchozí' },
    /* `ad` = jen když varianta autorský dozor nabízí (nabidkaProjNabiziAD, 14. 10. 2026). */
    { id: 'autorskyDozor', ad: true, label: 'Autorský dozor (AD)', verze: ['techdata'], prefill: c => c.sazby.autorskyDozorKcMesic.toLocaleString('cs-CZ') + ' Kč / měsíc, max. ' + c.sazby.autorskyDozorMaxHodin + ' h', src: 'paušál z nabídky PROJ' },
    { id: 'variantaPamatkari', label: 'Každá další varianta pro památkáře', verze: ['techdata'], prefill: c => c.sazby.variantaSpKc.toLocaleString('cs-CZ') + ' Kč', src: 'paušál z nabídky PROJ' },
    { id: 'podkladyInvestor', label: 'Podklady od investora (původní PD, revize)', verze: ['techdata'], typ: 'textarea' },
    { id: 'dossSeznam', label: 'Dotčené orgány státní správy (DOSS)', verze: ['techdata'], typ: 'textarea' },
    { id: 'dodavatelStavby', label: 'Dodavatel stavby (kontakt email / telefon)', verze: ['techdata'] },
    { id: 'dodavatelVytahu', label: 'Dodavatel výtahu (kontakt email / telefon)', verze: ['techdata'] },
    { id: 'navaznostOck', label: 'Návaznost na kalkulaci OCK', verze: ['techdata'], typ: 'textarea', ph: 'zda a jak navazuje dodávka ocelové konstrukce šachty…' },
  ] },
  { sekce: 'Atypy a rizika PROJ', pole: [
    { id: 'atypPamatky', label: 'Požadavky památkové péče', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypStatika', label: 'Statická rizika (zásah do nosných konstrukcí)', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypDokumentace', label: 'Chybějící nebo nespolehlivá původní dokumentace', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypInstalace', label: 'Kolize s technickými instalacemi', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypOsvit', label: 'Studie osvitu / denní osvětlení', verze: ['techdata'], typ: 'textarea' },
    { id: 'atypJiny', label: 'Jiný atyp nebo riziko', verze: ['techdata'], typ: 'textarea' },
  ] },
  /* ---------- pole, která plní SMLOUVU a PLNOU MOC (23. 8. 2026) ----------
   *
   * Zadání J. V.: „máme všechny chybějící (žluté) položky v plné moci
   * a smlouvě o dílo postiženy v krycím listu zakázky PROJ?" Neměli —
   * dokumenty je proto nechávaly viditelné jako {{SYMBOL}} k ručnímu dopsání
   * ve Wordu. Každé pole tady nese klíč `sod`, kterým se po vyplnění zaveze
   * příslušný symbol; co zůstane prázdné, se ve Wordu dál ukáže jako {{…}}
   * (prázdné plnění by symbol beze stopy smazalo a nikdo by si nevšiml, že
   * ve smlouvě chybí částka).
   *
   * Splátky se ZÁMĚRNĚ nedopočítávají ze sekcí kalkulace: milníky smlouvy
   * (podání na DOSS, na úřad, pravomocné povolení) se nekryjí se sekcemi
   * jedna ku jedné a rozpočítat je za obchodníka by znamenalo vymyslet
   * částku. U každého pole proto stojí, jaká sekce mu obsahem odpovídá. */
  { sekce: 'Smlouva o dílo — splátky (SoD projekce)', pole: [
    /* Od plánu plateb (etapa B, P9.3) se platby smlouvy DOPOČÍTÁVAJÍ: procento
     * × cena činnosti po slevě, splátky se stejným milníkem sečtené, ruční
     * přepis částky v tabulce plateb krycího listu. Osm pevných polí níž
     * (`stary`) zůstává pro odeslané nabídky z doby před plánem. */
    { id: 'sodpPlatby', label: 'Platby smlouvy (z plánu plateb)', verze: ['bo'], plan: true,
      vypocet: c => (c && c.planEf) ? kryciProjPlatbyText(c.planEf) : '' },
    { id: 'sodpPlatba1', stary: true, label: 'Platba 1 — po podpisu smlouvy', verze: ['bo'], sod: 'SODP_PLATBA1_KC',
      src: 'záloha dle platebních podmínek' },
    { id: 'sodpPlatba2', stary: true, label: 'Platba 2 — při předání 2D výstupů ze zaměření', verze: ['bo'], sod: 'SODP_PLATBA2_KC',
      src: c => 'odpovídá sekci ZAMĚŘENÍ: ' + kryciProjSekceKc(c, 'zamereni') },
    { id: 'sodpPlatba3', stary: true, label: 'Platba 3 — DPZ v rozsahu pro podání na dotčené orgány', verze: ['bo'], sod: 'SODP_PLATBA3_KC',
      src: c => 'část sekce DPZ (celá: ' + kryciProjSekceKc(c, 'dpz') + ')' },
    { id: 'sodpPlatba4', stary: true, label: 'Platba 4 — DPZ v rozsahu pro podání na stavební úřad', verze: ['bo'], sod: 'SODP_PLATBA4_KC',
      src: c => 'zbytek sekce DPZ (celá: ' + kryciProjSekceKc(c, 'dpz') + ')' },
    { id: 'sodpPlatba5', stary: true, label: 'Platba 5 — po vydání pravomocného povolení záměru', verze: ['bo'], sod: 'SODP_PLATBA5_KC',
      src: c => 'odpovídá sekci INŽENÝRSKÁ ČINNOST: ' + kryciProjSekceKc(c, 'ic') },
    { id: 'sodpPlatba6', stary: true, label: 'Platba 6 — po předání kompletní DPS', verze: ['bo'], sod: 'SODP_PLATBA6_KC',
      src: c => 'odpovídá sekci DPS: ' + kryciProjSekceKc(c, 'dps') },
    { id: 'sodpPlatba7', stary: true, label: 'Platba 7 — po dokončení ekonomické zadávací části', verze: ['bo'], sod: 'SODP_PLATBA7_KC',
      src: c => 'odpovídá sekci EZC: ' + kryciProjSekceKc(c, 'ezc') },
    { id: 'sodpPlatba8', stary: true, label: 'Platba 8 — po doporučení dodavatele realizace', verze: ['bo'], sod: 'SODP_PLATBA8_KC',
      src: 'závěrečná část výběrového řízení' },
    { id: 'sodpSpravniPoplatky', label: 'Správní poplatky stavebnímu úřadu (nad rámec ceny)', verze: ['bo'], sod: 'SODP_SPRAVNI_POPLATKY' },
    { id: 'sodpPokutaDenni', label: 'Pokuta za prodlení zákazníka se součinností (za den)', verze: ['bo'], sod: 'SODP_POKUTA_DENNI' },
  ] },
  { sekce: 'Smlouva o dílo — podpisy a kopie (SoD projekce)', pole: [
    { zakaznikPole: true, id: 'objPodpisFirma', label: 'Zákazník — firma v podpisové doložce', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS_FIRMA',
      prefill: c => c.hl.objednatel, src: 'z hlavičky Kalkulace PROJ' },
    { id: 'objPodpis2Jmeno', label: 'Druhý podepisující za zákazníka — jméno', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS2_JMENO',
      src: 'u SVJ podepisují zpravidla dva členové výboru' },
    { id: 'objPodpis2Funkce', label: '— funkce druhého podepisujícího', verze: ['bo'], sod: 'OBJEDNATEL_PODPIS2_FUNKCE' },
    { id: 'objKopie1', label: 'Faktury v kopii na (1)', verze: ['bo'], sod: 'OBJEDNATEL_KONTAKT_KOPIE1',
      src: 'členové výboru SVJ' },
    { id: 'objKopie2', label: 'Faktury v kopii na (2)', verze: ['bo'], sod: 'OBJEDNATEL_KONTAKT_KOPIE2' },
  ] },
  { sekce: 'Plná moc (zmocnitel)', pole: [
    { zakaznikPole: true, id: 'pmZmocnitel', label: 'Zmocnitel — jméno a příjmení', verze: ['bo'], sod: 'PM_ZMOCNITEL',
      prefill: c => (c.zak.zastupci || {}).smluvniJmeno || '', src: 've věcech smluvních (hlavička zakázky)' },
    { id: 'pmZmocnitelNarozen', label: '— datum narození', verze: ['bo'], sod: 'PM_ZMOCNITEL_NAROZEN',
      src: 'plná moc pro stavební úřad ho vyžaduje' },
    { id: 'pmZmocnitelBytem', label: '— trvale bytem', verze: ['bo'], sod: 'PM_ZMOCNITEL_BYTEM' },
    { id: 'pmJednajici', label: 'Za zhotovitele jedná (zmocněnec)', verze: ['bo'], sod: 'PM_JEDNAJICI',
      prefill: c => firmaHodnota(c.firma, 'zastupceSmluvni'), src: 'Nastavení → Firemní údaje (ve věcech smluvních)' },
  ] },
  /* KL-7: patička z předlohy — 20. 8. 2026 stejná úprava jako v OCK. */
  { sekce: 'Ostatní', pole: [
    { id: 'podpisDne', label: 'Dne', verze: ['bo', 'techdata'], typ: 'date',
      prefill: c => (typeof kryciDatumNabidky === 'function' ? kryciDatumNabidky(c) : kryciDnesIso()), src: 'datum cenové nabídky (den tisku)' },
    { id: 'podpisObchodnik', label: 'Obchodník', verze: ['bo', 'techdata'], prefill: c => kryciProjObchodnik(c.firma), src: 'přihlášený uživatel / Nastavení → Firemní údaje' },
    { id: 'podpisInformovanBo', label: 'Informováno Backoffice', verze: ['bo', 'techdata'], ph: 'kdo z BO byl o zakázce informován…' },
    { id: 'podpisInformovanTech', label: 'Informováno Technické odd.', verze: ['bo', 'techdata'], ph: 'kdo z technického oddělení byl informován…' },
  ] },
];
/* VZ-F1 (bod 2, rozhodnutí J. V. 18. 11. 2026): provázaná pole zástupců
 * (`bind: 'ZAK.zastupci.*'`) neměla předvyplnění, a tisk (kryciHodnota — bind
 * nečte ruční přepis) je proto vynechával: vytištěný krycí list měl prázdnou
 * sekci Zástupci i u jednoho zákazníka. Předvyplnění bere zástupce ze
 * zakázky kontextu — v tisku pohled zákazníka, pro kterého se tiskne. */
KRYCI_PROJ_SEKCE.forEach(s => s.pole.forEach(p => {
  const m = /^ZAK\.zastupci\.([A-Za-z]+)$/.exec(p.bind || '');
  if (m && !p.prefill) p.prefill = c => String((((c && c.zak) || {}).zastupci || {})[m[1]] || '');
}));
/* VZ-E2 (revize U1): pole zákazníka v pohledu jen jejich vlastníkovi (vzKlOznacPole). */
if (typeof vzKlOznacPole === 'function') vzKlOznacPole(KRYCI_PROJ_SEKCE);
else if (typeof require === 'function') { try { require('./vice_zakazniku.js').vzKlOznacPole(KRYCI_PROJ_SEKCE); } catch (e) {} }


/* kontext pro prefill: zakázka + hodnoty odvozené z KALKULACE PROJ.
 * Nic se tu nepočítá znovu – vše jde přes vypocetProj, aby se krycí
 * list nemohl rozejít s kalkulací ani s cenovou nabídkou PROJ. */
function kryciProjCtx(zak, varianta) {
  const d = varianta.data;
  const sekce = {};
  let hodnota = '—', ocenene = '—', neocenene = '—';
  try {
    /* U odeslané nabídky ze ZMRAZENÉHO výsledku (N47, hloubkový test 24. 9.
     * 2026): krycí list i smlouva PROJ počítaly dnešním kódem, takže u starší
     * odeslané nabídky tvrdily jinou cenu, než odešla (nabídka 245 700,
     * krycí list 272 700 nad zkušebním ceníkem). vypocetProjZ vrací otisk
     * zámku, u rozpracované varianty počítá jako dřív. */
    const r = (typeof vypocetProjZ === 'function' && vypocetProjZ(varianta))
      || vypocetProj(d.proj.zadani, d.proj.cenik);
    /* Stejná cena jako v nabídce PROJ, tj. po obchodním zaokrouhlení (#38). */
    const zaokrP = (typeof zaokrProjZ === 'function') ? zaokrProjZ(d) : d.zaokr;
    const cn = (typeof cenaNabidkyProj === 'function') ? cenaNabidkyProj(r, d.slevaProj, zaokrP) : null;
    /* CENY ČINNOSTÍ JAKO V NABÍDCE (Z1, J. V. 22. 10. 2026, podnět obchodníka):
     * do 22. 10. nesl krycí list nezaokrouhlené ceny činností, nabídka
     * (nabidkaProjCeny) zaokrouhlené po slevě — součet řádků v krycím listu
     * neseděl s „Celkem bez DPH". Teď tatáž cesta jako cenaNabidkyProj:
     * cena sekce × (1 − sleva) → zaokrouhli; součet = hodnota zakázky. */
    const p = cn ? cn.slevaPct : 0;
    /* #939 K84-N1: zkratka studie je SP (#935) — kalkulace nesou název
     * výchozí sekce „ST – STUDIE" (zlaté sady VS/VZ), krycí list ani
     * Pipedrive ho nemá ukázat */
    const nazevSP = s => (s.key === 'studie' ? String(s.nazev == null ? '' : s.nazev).replace(/^ST – /, 'SP – ') : s.nazev);
    r.sekce.forEach(s => {
      const celkem = (cn && typeof zaokrouhli === 'function') ? zaokrouhli((+s.celkem || 0) * (1 - p), zaokrP) : s.celkem;
      sekce[s.key] = { nazev: nazevSP(s), celkem };
    });
    hodnota = kryciProjKc(cn ? cn.cena : r.souhrn.celkem);
    const oc = r.sekce.filter(s => s.celkem > 0);
    const ne = r.sekce.filter(s => !(s.celkem > 0));
    ocenene = oc.length + ' z ' + r.sekce.length + ' činností';
    neocenene = ne.length ? ne.map(nazevSP).join(', ') : 'žádná – oceněny jsou všechny činnosti';
  } catch (e) {}
  const firma = (typeof firmaAktualni === 'function') ? firmaAktualni() : {};
  /* Splatnost z Firmy (#367) — do kontextu se opíše, ať ji čte každý,
   * kdo dosud bral `c.sazby.splatnostDni`. */
  const sazby = Object.assign({}, (typeof NABIDKA_PROJ_SAZBY !== 'undefined') ? NABIDKA_PROJ_SAZBY
    /* platnost 2 měsíce jako všude jinde (P10.1, rozhodnutí J. V. 29. 9. 2026) */
    : { platnostMesicu: 2, dphPct: 21, autorskyDozorKcMesic: 35000, autorskyDozorMaxHodin: 30, variantaSpKc: 8500 },
    { splatnostDni: kryciProjPodmEf(firma).proj.splatnostDni });
  // DPH: přednost má vlastní sazba projekční části, jinak dosud platná z ceníku OCK
  const dph = (d.proj && d.proj.cenik && d.proj.cenik.dph != null) ? Math.round(d.proj.cenik.dph * 100)
    : (d.cenik && d.cenik.dph != null) ? Math.round(d.cenik.dph * 100) : sazby.dphPct;
  /* hl = hlavička Kalkulace PROJ (vlastní, oddělená od hlavičky OCK); prázdné
   * pole se doplní z hlavičky OCK, ať krycí list není prázdný jen proto, že se
   * hlavička nepřevzala. hlSrc říká, odkud hodnota nakonec přišla. */
  const hlZaklad = (typeof projHlavickaEfektivni === 'function') ? projHlavickaEfektivni(zak)
    : (typeof projHlavicka === 'function') ? projHlavicka(zak) : (zak || {});
  /* Kopie, ne původní objekt: číslo nabídky se přepisuje jen pro dokument,
   * do uložených dat se tím nesmí nic zapsat. */
  const hl = Object.assign({}, hlZaklad);
  /* Číslo nabídky PROJ = číslo nabídky OCK (zadání 29. 7. 2026). Kdyby se
   * pravidlo změnilo, mění se projCisloNabidky v zakazka.js, ne tohle místo. */
  if (typeof projCisloNabidky === 'function') hl.cislo = projCisloNabidky(zak);
  /* Číslo varianty ≥ 2 tečkou (…-555.2) — zadání 19. 8. 2026, OCK i PROJ. */
  if (typeof cisloSVariantou === 'function') hl.cislo = cisloSVariantou(zak, varianta, hl.cislo);
  /* Od 19. 8. 2026 je hlavička jedna společná — popisek zdroje je pro
   * všechna pole stejný a nikam neposílá. */
  const hlSrc = klic => 'hlavička zakázky (společná)';
  /* Podmínky zmrazené při odeslání (P9.5) — jen dokud je varianta zamčená. */
  const zmrazeno = (varianta && varianta.zamek && varianta.zamek.zamceno && d.kryciProj && d.kryciProj.zmrazeno) || null;
  /* Plán plateb (etapa B). Bez modulu plánu v sestavení nebo u odeslané
   * nabídky z doby před plánem je `planStary` — krycí list se chová jako
   * dřív (pole zálohy a ručních splátek). */
  let planEf = null;
  try { planEf = (typeof nabidkaProjPlatby === 'function') ? nabidkaProjPlatby(zak, varianta, 'cz') : null; } catch (e) { planEf = null; }
  const planStary = !planEf || !!planEf.stary;
  const nabiziAD = (typeof nabidkaProjNabiziAD === 'function') ? nabidkaProjNabiziAD(varianta) : true;
  return { zak, varianta, hl, hlSrc, sekce, hodnota, ocenene, neocenene, dph, firma, sazby, zmrazeno, planEf, planStary, nabiziAD };
}

/* Které pole krycího listu se u téhle varianty ukazuje a tiskne: pole
 * dřívějšího znění (`stary`) jen u odeslané nabídky z doby před plánem
 * plateb, řádky plánu (`plan`) naopak jen s plánem. */
function kryciProjPoleViditelne(p, c) {
  /* Autorský dozor jen když se nabízí (14. 10. 2026); bez kontextu jako dřív. */
  if (p.ad && c && c.nabiziAD === false) return false;
  if (p.stary && !(c && c.planStary)) return false;
  if (p.plan && (!c || c.planStary)) return false;
  return true;
}
/* Platby smlouvy pro tisk krycího listu: „Platba 1 — po podpisu smlouvy /
 * objednávky: 95 880,00 Kč (ručně)". */
function kryciProjPlatbyText(pl) {
  const d = pl && pl.dopocet;
  if (!d || !d.platby.length) return 'není nabízena žádná činnost s cenou';
  const fmt = (pl.mena && typeof pl.mena.fmt === 'function') ? pl.mena.fmt : (n => String(n));
  return d.platby.map((x, i) => 'Platba ' + (i + 1) + ' — ' + (x.text || '(milník chybí)') + ': ' + fmt(x.castka)
    + (x.prepsano ? ' (ručně)' : '')).join('\n')
    + (d.sedi ? '' : '\nSoučet plateb ' + fmt(d.soucet) + ' nesouhlasí s cenou díla ' + fmt(d.cena) + '.');
}
/* Snímek plánu plateb při prvním zamčení (P9.5 pro plán): pozdější změna
 * firemního plánu odeslanou nabídku ani smlouvu nezmění. Bere se při
 * KAŽDÉM prvním zamčení (zamekPoTisku sem chodí jen tehdy) a přepíše, co
 * v datech je — stejně jako `zmrazeno`. Klon odeslané varianty i varianta
 * odemčená správcem nesou snímek předlohy / dřívějšího odeslání; kdyby
 * zůstal, zamčená varianta by tiskla cizí plán (revize etapy B, 30. 9.
 * 2026). Zamčenou variantu (dotisk) nepřepíše nic. */
function kryciProjZmrazPlan(zak, varianta) {
  if (!varianta || !varianta.data || typeof nabidkaProjPlatby !== 'function' || typeof planPlatebSnimek !== 'function') return false;
  const d = varianta.data;
  if (!d.kryciProj || typeof d.kryciProj !== 'object') d.kryciProj = { hodnoty: {} };
  if (varianta.zamek && varianta.zamek.zamceno) return false;
  let pl = null;
  try { pl = nabidkaProjPlatby(zak, varianta, 'cz'); } catch (e) { pl = null; }
  if (!pl || pl.stary) { delete d.kryciProj.zmrazenoPlan; return false; }
  d.kryciProj.zmrazenoPlan = planPlatebSnimek(pl.plan, pl.firemni, pl.ceny);
  return true;
}

/* Totéž co kryciZmrazPodminky v kryci.js, nad krycím listem PROJ (P9.5). */
function kryciProjZmrazPodminky(zak, varianta) {
  if (!varianta || !varianta.data) return 0;
  const d = varianta.data;
  if (!d.kryciProj || typeof d.kryciProj !== 'object') d.kryciProj = { hodnoty: {} };
  const h = d.kryciProj.hodnoty || {};
  const c = kryciProjCtx(zak, varianta);
  c.zmrazeno = null;
  const out = {};
  /* U plánu plateb (etapa B) se pole `stary` ruční hodnotou starší verze
   * neřídí (nejde vidět ani smazat) — zmrazí se jejich předvyplnění. */
  const plan = !c.planStary;
  KRYCI_PROJ_SEKCE.forEach(s => s.pole.forEach(p => {
    if (p.bind || p.dphBind || typeof p.prefill !== 'function') return;
    if (!(plan && p.stary) && h[p.id] !== undefined && h[p.id] !== '') return;
    let v = '';
    try { v = p.prefill(c); } catch (e) { v = ''; }
    if (v != null && v !== '') out[p.id] = String(v);
  }));
  d.kryciProj.zmrazeno = out;
  if (typeof vzKlZmrazeno === 'function') vzKlZmrazeno(d.kryciProj, zak);   // VZ-E2 U2: čí je snímek
  /* K3-N2 (J. V. 20. 10. 2026): texty nabídky PROJ z Firmy (cena nezahrnuje,
   * požadováno, termíny, doložky i `dolozkyTisk`) zamrznou s nabídkou —
   * dotisk je čte ze snímku (nabidkaProjPodmEf(varianta)). */
  d.kryciProj.zmrazenoPodminky = kryciProjPodm().podminkySnimek(c.firma, ['nabidkaProj']);
  kryciProjZmrazPlan(zak, varianta);
  return Object.keys(out).length;
}

/* Totéž co kryciZmrazSod v kryci.js (#366): první tisk smlouvy opíše návrh
 * čísla SoD projekce do ručních hodnot, aby ho pozdější změna čísla nabídky
 * nebo dotisk nezměnily. Datum podpisu list PROJ nemá. */
const KRYCI_PROJ_SOD_OPIS = ['cisloSod'];
function kryciProjZmrazSod(zak, varianta) {
  if (!varianta || !varianta.data) return 0;
  const d = varianta.data;
  if (!d.kryciProj || typeof d.kryciProj !== 'object') d.kryciProj = { hodnoty: {} };
  if (!d.kryciProj.hodnoty || typeof d.kryciProj.hodnoty !== 'object') d.kryciProj.hodnoty = {};
  const h = d.kryciProj.hodnoty;
  const c = kryciProjCtx(zak, varianta);
  let n = 0;
  KRYCI_PROJ_SOD_OPIS.forEach(id => {
    if (h[id] !== undefined && h[id] !== '') return;
    const p = KRYCI_PROJ_SEKCE.reduce((a, s) => a || s.pole.find(x => x.id === id), null);
    if (!p) return;
    const v = kryciProjHodnota(p, d.kryciProj, c);
    if (v != null && v !== '') { h[id] = String(v); n++; }
  });
  return n;
}

/* KL-7: totéž jako kryciMigraceSazbaDph() v kryci.js, jen nad úložištěm PROJ —
 * ruční sazba DPH uložená starší verzí se z dat uklidí, aby se nevozila dál. */
function kryciProjMigraceSazbaDph(h) {
  if (h && h.sazbaDph !== undefined) delete h.sazbaDph;
  return h;
}

/* Cena sekce kalkulace do nápovědy u splátek — jen informace „kolik ta část
 * stojí", ne předvyplněná částka (viz komentář u splátek). */
function kryciProjSekceKc(c, key) {
  const s = c && c.sekce && c.sekce[key];
  return s && s.celkem ? kryciProjKc(s.celkem) : 'neoceněno';
}

/* Symboly smluv a plné moci z krycího listu PROJ. Plní se JEN neprázdné
 * hodnoty — prázdný symbol musí ve Wordu zůstat vidět jako {{…}}. */
function kryciProjSodSymboly(zak, varianta, placeholders) {
  const P = placeholders || {};
  const c = kryciProjCtx(zak, varianta);
  const kl = (varianta && varianta.data && varianta.data.kryciProj) || { hodnoty: {} };
  KRYCI_PROJ_SEKCE.forEach(s => s.pole.forEach(p => {
    if (!p.sod || !kryciProjPoleViditelne(p, c)) return;
    const v = String(kryciProjHodnota(p, kl, c) || '').trim();
    if (v) P[p.sod] = v;
  }));
  return P;
}

/* Hodnota jednoho pole podmínek krycího listu PROJ bez výpočtu kalkulace
 * (pokuta za nedodržení termínu do smlouvy o dílo — rozhodnutí J. V.
 * 1. 10. 2026, Q6): ruční přepis > zmrazené při odeslání > předvyplnění.
 * Pole plánu plateb (`vypocet`) a provázaná pole tudy nejdou — ta potřebují
 * celý kontext (kryciProjCtx). */
function kryciProjPoleHodnota(zak, varianta, id) {
  const d = (varianta && varianta.data) || {};
  const c = { zak, zmrazeno: (varianta && varianta.zamek && varianta.zamek.zamceno && d.kryciProj && d.kryciProj.zmrazeno) || null };
  const p = KRYCI_PROJ_SEKCE.reduce((a, s) => a || s.pole.find(x => x.id === id), null);
  if (!p || typeof p.vypocet === 'function' || p.bind || p.dphBind) return '';
  let v = '';
  try { v = kryciProjHodnota(p, d.kryciProj || { hodnoty: {} }, c); } catch (e) { v = ''; }
  return String(v == null ? '' : v);
}

/* hodnota pole: ruční přepis (data.kryciProj.hodnoty) > prefill > '' */
/* „2 měsíce", „5 měsíců", „1 měsíc" — náhradní platnost nabídky se skloňuje
 * (dřív „5 měsíce"; P10.1, 29. 9. 2026). Nečíselnou hodnotu nechá být. */
function kryciProjMesicu(n) {
  const k = parseInt(n, 10);
  if (!isFinite(k)) return String(n == null ? '' : n);
  return k + ' ' + (k === 1 ? 'měsíc' : (k >= 2 && k <= 4 ? 'měsíce' : 'měsíců'));
}
/* VZ-E2 (U1): je `id` pole zákazníka krycího listu PROJ? (zápis vlastníka v UI) */
function kryciProjPoleZakaznika(id) {
  return KRYCI_PROJ_SEKCE.some(s => s.pole.some(p => p.id === id && p.zakaznikPole));
}
function kryciProjHodnota(pole, kl, c) {
  /* Řádky plánu plateb se jen počítají — ruční přepis nemají (edituje se plán). */
  if (typeof pole.vypocet === 'function') { try { const v = pole.vypocet(c); return v == null ? '' : v; } catch (e) { return ''; } }
  /* `dphBind` je totéž provázání jako `bind`, jen mířené do sazby DPH
   * v hlavičce Kalkulace PROJ — ruční přepis se proto nečte ani tady. */
  /* VZ-E2 #601 (únik R1, revize U1/U2): pole zákazníka v pohledu — viz kryciHodnota (kryci.js). */
  if (pole.zakaznikPole && c && c.zak && c.zak.vzPohledZakaznika && typeof vzKlVlastni === 'function') {
    if (!pole.bind && !pole.dphBind) {
      const r = typeof vzKlRucni === 'function' ? vzKlRucni(kl, c.zak.vzPohledZakaznika.id, pole.id) : undefined;   // VZ-E3 (U1)
      if (r !== undefined) return r;
      if (c.zmrazeno && c.zmrazeno[pole.id] !== undefined && vzKlVlastni(c.zak, kl && kl.vzZmrazeno)) return c.zmrazeno[pole.id];
    }
    if (pole.prefill) { try { const v = pole.prefill(c); return v == null ? '' : v; } catch (e) { return ''; } }
    return '';
  }
  if (!pole.bind && !pole.dphBind) {   // provázaná pole (bind) čtou přímo ze ZAK, ne z ručních přepisů
    const h = (kl && kl.hodnoty) || {};
    if (h[pole.id] !== undefined && h[pole.id] !== '') return h[pole.id];
    /* zamčená varianta: předvyplnění z doby odeslání (P9.5) */
    if (c && c.zmrazeno && c.zmrazeno[pole.id] !== undefined) return c.zmrazeno[pole.id];
  }
  if (pole.prefill) { try { const v = pole.prefill(c); if (v != null && v !== '') return v; } catch (e) {} }
  return '';
}

/* data pro Word danou verzi: {nadpis, sekce:[{sekce,radky:[[label,val]]}], nazevSouboru} */
function kryciProjData(zak, varianta, jekly, verze) {
  const c = kryciProjCtx(zak, varianta);
  const kl = varianta.data.kryciProj || { hodnoty: {} };
  const sekce = KRYCI_PROJ_SEKCE.map(s => {
    /* #804: datum česky (kryciTiskHodnota, kryci.js). */
    const tiskH = typeof kryciTiskHodnota === 'function' ? kryciTiskHodnota : require('./kryci.js').kryciTiskHodnota;
    const radky = s.pole.filter(p => p.verze.includes(verze) && kryciProjPoleViditelne(p, c)).map(p => [p.label, tiskH(p, kryciProjHodnota(p, kl, c))]);
    return radky.length ? { sekce: s.sekce, radky } : null;
  }).filter(Boolean);
  /* Hodiny z kalkulace na konci verze Backoffice — jen z Kalkulace PROJ
   * (kryciHodinySekce v kryci.js, 14. 10. 2026; jen vlastní strana 15. 10.). */
  const hodiny = (typeof kryciHodinySekce === 'function') ? kryciHodinySekce(zak, varianta, jekly, verze, 'proj') : null;
  if (hodiny) sekce.push(hodiny);
  const verzeNazev = verze === 'techdata' ? 'Techdata' : 'Backoffice';
  const nazevSouboru = (typeof nazevExportu === 'function' ? nazevExportu : require('./nazvy_souboru.js').nazevExportu)('kryci-list', { cislo: c.hl && c.hl.cislo, oblast: 'proj', list: verzeNazev });   // #533
  return { nadpis: 'Krycí list zakázky PROJ — ' + verzeNazev, sekce, nazevSouboru, verze, verzeNazev };
}

/* Výstup krycího listu PROJ s interními poznámkami (IK) — sdílené pravidlo
 * kryciVystupSekce z kryci.js; v Node se kryci.js může načíst až tady. */
function kryciProjVystupSekce(zak, sekce) {
  const f = (typeof kryciVystupSekce === 'function') ? kryciVystupSekce : require('./kryci.js').kryciVystupSekce;
  return f(zak, sekce);
}

/* registrace obou verzí do jednotného registru dokumentů (generují se od nuly).
 * Typ začíná „kryciproj_“, aby se nemíchal s prefixem „kryci_“ krycího listu OCK. */
if (typeof dokumentRegistruj === 'function') {
  [['bo', 'Backoffice'], ['techdata', 'Techdata']].forEach(([verze, label]) => {
    dokumentRegistruj('kryciproj_' + verze, {
      nazev: 'Krycí list PROJ – ' + label,
      generate: (zak, varianta, jekly) => {
        const d = kryciProjData(zak, varianta, jekly, verze);
        /* Interní poznámky k zakázce pod Základními údaji (IK) — kryciVystupSekce v kryci.js. */
        return { blob: docxDokumentBlob(d.nadpis, kryciProjVystupSekce(zak, d.sekce)), nazevSouboru: d.nazevSouboru, data: d };
      },
    });
  });
}

/* Sekce krycího listu PROJ zobrazené i v souhrnu cenové nabídky PROJ.
 * Totéž jako u OCK (viz kryci.js), jen nad druhým úložištěm
 * (varianta.data.kryciProj.hodnoty) — proto se OCK a PROJ nikdy nepropíšou
 * jeden do druhého, aniž by to bylo nutné hlídat kódem. */
const KRYCI_PROJ_NABIDKA_SEKCE = ['Typ smlouvy', 'Platební podmínky'];

/* Symboly {{PODM_…}} do šablony nabídky PROJ (#147). Stavitel je společný
 * s OCK (kryci.js), jen čte druhé úložiště — nabídka OCK a nabídka PROJ jsou
 * dva samostatné dokumenty, každý se svou šablonou, takže stejná jména symbolů
 * si navzájem nepřekážejí. */
function kryciProjPodminkoveSymboly(zak, varianta, P) {
  if (typeof kryciSymbolyZeSekci !== 'function') return {};
  const c = kryciProjCtx(zak, varianta);
  const kl = (varianta && varianta.data && varianta.data.kryciProj) || { hodnoty: {} };
  /* Pole nahrazená plánem plateb (`stary`, etapa B) jdou do symbolů jen
   * u odeslané nabídky z doby před plánem — jinak by šablona tiskla zálohu
   * a fakturaci po stupních, které plán neplatí. Způsob fakturace zůstává
   * (odvozený z předvolby, Q10) a ruční hodnota starší verze ho nepřebije:
   * pole nejde vidět ani smazat (revize etapy B, 30. 9. 2026). */
  const plan = !c.planStary;
  const sekce = KRYCI_PROJ_SEKCE.map(s => Object.assign({}, s, {
    pole: s.pole.filter(p => kryciProjPoleViditelne(p, c) || (plan && p.id === 'zpusobFakturace')) }));
  const bezRucnich = { hodnoty: {} };
  return kryciSymbolyZeSekci(sekce, KRYCI_PROJ_NABIDKA_SEKCE,
    p => kryciProjHodnota(p, (plan && p.stary) ? bezRucnich : kl, c), P);
}

if (typeof module !== 'undefined')
  module.exports = { KRYCI_PROJ_SEKCE, kryciProjTerminy, KRYCI_POKUTY_SAZBY, KRYCI_PROJ_NABIDKA_SEKCE, KRYCI_PROJ_CINNOSTI, kryciProjCtx,
    kryciProjHodnota, kryciProjData, kryciProjVystupSekce, kryciProjMigraceSazbaDph, kryciProjPodminkoveSymboly,
    kryciProjSekceKc, kryciProjSodSymboly, kryciProjMesicu, kryciProjZmrazPodminky, KRYCI_PROJ_SOD_OPIS, kryciProjZmrazSod,
    KRYCI_PROJ_PLAN_CINNOSTI, kryciProjPoleViditelne, kryciProjPlatbyText, kryciProjZmrazPlan, kryciProjPoleHodnota };
