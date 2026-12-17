/* ============================================================
 * CONTROLLING — nákladové skupiny (kapitoly) a rozvrh předkalkulace
 * (#447, dávka C1, 20. 10. 2026; návrh podklady/CONTROLLING_NAVRH_20_10.md)
 *
 * Zadání J. V.: dát controllingu předkalkulované náklady
 * rozdělené do nákladových skupin tak, aby šly v Reporting CZ porovnat
 * s účetními daty z Heliosu (PRE × POST).
 *
 * Tři věci v jednom modulu, sdíleném prohlížečem i serverem:
 *   1. ČÍSELNÍK SKUPIN (kapitol) — název, položka manažerské výsledovky,
 *      účet Helios nyní / budoucí, přímý × nepřímý, variabilní × fixní;
 *   2. MAPOVÁNÍ KLÍČE → SKUPINA — podle STABILNÍHO KLÍČE ceníku (`C.…`,
 *      `PC.…`), nikdy podle názvu (controlling 1. 9. 2026: „určitě ty položky mají
 *      nějaké primární klíče, abychom to nemuseli párovat jen dle názvu");
 *   3. ROZVRH VÝSLEDKU VÝPOČTU do skupin — řádek kalkulace → klíč → skupina.
 *
 * MIMO JÁDRO VÝPOČTU, SCHVÁLNĚ. Rozvrh čte hotový výsledek `vypocet` /
 * `vypocetProj` (u zamčené varianty zmrazený `zamek.vysledek`) a nic v něm
 * nemění. Engine se tím nedotkne, Model 1 zůstává 1:1 a nová funkce nemůže
 * pohnout cenou ani o korunu.
 *
 * Výchozí obsah = rozvržení controllingu (tabulka „CENIK_2025-v2.9.4_rozvrzeni
 * nakladu", 15. 9. 2026) doplněné o položky, které přibyly později, a o
 * rozhodnutí J. V. 20. 10. 2026 (J1–J11 v podkladu). Do kódu nepatří ceny —
 * jen klíče, názvy, skupiny a čísla účtů z účtové osnovy.
 * ============================================================ */

/* Druh „není náklad" — přirážka, DPH, kurz, počty hodin, výchozí hodnoty
 * zadání, přepínač lakování. Takový klíč nikdy nevytvoří řádek nákladu
 * (hodiny se objeví v řádku, kterému dávají množství). */
const CTRL_NENI_NAKLAD = 'x';
/* Skupina pro všechno, co zařazené není — v exportu se nic neztratí
 * a součet kapitol sedí s nákladem kalkulace. */
const CTRL_NEZARAZENO = 'nezarazeno';

const CTRL_TYPY = ['primy', 'neprimy'];
const CTRL_CHOVANI = ['variabilni', 'fixni'];
const CTRL_OBLASTI = ['ock', 'proj', 'obe'];

/* ČÍSELNÍK SKUPIN. `id` je stabilní (na něj ukazuje mapování i export),
 * `nazev` jde v Nastavení přejmenovat. Účty jsou pole — controlling u lakování,
 * projekce a zámečníků uvádí dva (518800 a 518001). */
const CTRL_SKUPINY_VYCHOZI = [
  { id: 'cestovne', nazev: 'Cestovné', manVysl: 'Ostatní přímé náklady',
    ucetNyni: ['512001'], ucetBudouci: ['512001'], typ: 'primy', chovani: 'variabilni', oblast: 'obe' },
  { id: 'sl-dopravne', nazev: 'Ostatní služby – dopravné', manVysl: 'Ostatní přímé náklady',
    ucetNyni: ['518400'], ucetBudouci: ['518400'], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'sl-lakovani', nazev: 'Ostatní služby – lakování', manVysl: 'Ostatní služby k zakázkám',
    ucetNyni: ['518800', '518001'], ucetBudouci: ['518001'], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'sl-stavebni', nazev: 'Ostatní služby – stavební práce', manVysl: 'Stavební práce – kooperace',
    ucetNyni: ['518800'], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  /* J3 (20. 10. 2026): 3D zaměření dělá interně náš technik/projektant —
   * zůstává tady (projekce), controlling to dostane jako odpověď na svůj dotaz. */
  { id: 'sl-projekce', nazev: 'Ostatní služby – projekce, engineering a dokumentace', manVysl: 'Ostatní služby k zakázkám',
    ucetNyni: ['518800', '518001'], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'sl-leseni', nazev: 'Ostatní služby – lešení', manVysl: 'Ostatní služby k zakázkám',
    ucetNyni: ['518800'], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'sl-zamecnici', nazev: 'Ostatní služby – zámečníci', manVysl: 'Stavební práce – kooperace',
    ucetNyni: ['518800', '518001'], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'mat-ostatni', nazev: 'Spotřeba materiálu – stavební – ostatní', manVysl: 'Přímý materiál',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'mat-plechy', nazev: 'Spotřeba materiálu – stavební – plechy', manVysl: 'Přímý materiál',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'mat-profily', nazev: 'Spotřeba materiálu – stavební – profily', manVysl: 'Přímý materiál',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'mat-sklo', nazev: 'Spotřeba materiálu – stavební – sklo', manVysl: 'Přímý materiál',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  { id: 'mat-spojovaci', nazev: 'Spotřeba materiálu – stavební – spojovací materiál', manVysl: 'Přímý materiál',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'ock' },
  /* J1 (20. 10. 2026): Režie kanceláře je paušál za zakázku, ne přímý
   * náklad — kalkulační příspěvek na správní režii. Neporovnává se
   * s přímými náklady zakázky z účetnictví. */
  { id: 'rezie-prispevek', nazev: 'Režie – kalkulační příspěvek', manVysl: 'Mix výrobní režie a správní režie',
    ucetNyni: [], ucetBudouci: [], typ: 'neprimy', chovani: 'fixni', oblast: 'ock' },
  /* J4 (20. 10. 2026): rezervy se nerozpouštějí do kapitol — ve vlastní
   * skupině je při porovnání se skutečností vidět, kolik se spotřebovalo. */
  { id: 'rezerva', nazev: 'Rezerva', manVysl: '',
    ucetNyni: [], ucetBudouci: [], typ: 'neprimy', chovani: 'variabilni', oblast: 'ock' },
  /* PROJ — zatím NÁVRH (controlling rozvrhl jen OCK; PROJ s ním v prosinci). */
  { id: 'proj-prace', nazev: 'Projekce – vlastní práce', manVysl: '',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'proj' },
  { id: 'proj-subdodavky', nazev: 'Projekce – subdodávky', manVysl: '',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'proj' },
  { id: 'proj-ic', nazev: 'Inženýrská činnost a projednání', manVysl: '',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'proj' },
  { id: CTRL_NEZARAZENO, nazev: 'Nezařazeno', manVysl: '',
    ucetNyni: [], ucetBudouci: [], typ: 'primy', chovani: 'variabilni', oblast: 'obe' },
];

/* VÝCHOZÍ MAPOVÁNÍ. Klíče ceníku (CENIK_DEF, CENIK_DEF_PROJ, CENIK_STARI_EXTRA)
 * hlídá src/test_controlling.js: nový klíč bez řádku tady shodí testy dřív,
 * než se dostane do provozu.
 *
 * Pseudo-klíče pro řádky výpočtu, které klíč ceníku nemají:
 *   R.rezervaZaklad, R.rezervaPriplatky  rezerva (procento z nákladu)
 *   R.atypPrirazka                       přirážka za ATYP (procento z Režie)
 *   Z.zamecnikAtypKc                     zámečník atyp (částka ze zakázky)
 *   C.spojovaci.*, C.lak.*               souhrnné řádky spojovacího materiálu a lakování
 *   PC.doprava                           doprava sekce PROJ (km a hodiny cesty)
 *   K.<kid>                              trvalá vlastní položka katalogu (přiřadí admin)
 *   V.<sekce>                            ruční / vlastní řádek — výchozí skupina podle sekce */
const CTRL_MAPA_VYCHOZI = (() => {
  const m = {};
  const dej = (skupina, klice) => klice.forEach(k => { m[k] = skupina; });
  /* PC.vyjezdTechnikKc (D2, 20. 10. 2026): pevná cena 1 výjezdu technika u akce
   * mimo Prahu — cestovní náklad, proto cestovné. */
  dej('cestovne', ['C.cestovniKc', 'PC.dopravaKmKc', 'PC.dopravaHodKc', 'PC.doprava', 'PC.vyjezdTechnikKc']);
  dej('sl-dopravne', ['C.transportKc']);
  dej('sl-lakovani', ['C.lak.lakovnaProfilBm', 'C.lak.lakovnaListaBm', 'C.lak.lakovnaM2', 'C.lak.tomasProfilM2',
    'C.lak.tomasListaBm', 'C.lak.tomasPlechKs', 'C.lak.tomasOplechM2', 'C.lak.tomasTercKs', 'C.lak.*']);
  /* J6: tmelení zůstává jednou sazbou materiál + práce → stavební práce. */
  dej('sl-stavebni', ['C.montazHodKc', 'C.priplatky.montazDveriKc', 'C.priplatky.prechMontKc',
    'C.priplatky.demontazOhrazeniKc', 'C.priplatky.demontazVytahuKc', 'C.cisteniKc', 'C.priplatky.malbaSchodnicKc',
    'C.priplatky.naterOhrazeniKc', 'C.priplatky.naterOkopovychKc', 'C.oplechPracKc', 'C.praceOplasteniKc',
    'C.zabradliKc', 'C.soklBmKc', 'C.stavbyvedouciKc', 'C.tmeleniKc']);
  dej('rezie-prispevek', ['C.rezieKancelareKc']);
  /* J4: přirážka za ATYP je práce projektanta navíc → projekce. */
  dej('sl-projekce', ['C.sken3dKc', 'C.vystupZamereniKc', 'C.engineeringKc', 'C.projekceHodKc', 'C.statikaKc', 'C.statikaOplKc',
    'C.prekladyKc', 'R.atypPrirazka']);
  dej('sl-leseni', ['C.leseniVnitrniKc', 'C.leseniFix', 'C.leseniVnejsiKc', 'C.priplatky.leseniHlavaKc']);
  /* J10: můstek → zámečníci. Od #354 (26. 10. 2026) je C.mustekKc jen
   * materiál vč. zábradlí; montáž můstků má vlastní řádek → stavební práce. */
  dej('sl-zamecnici', ['C.spodniRamKc', 'C.cilkoKc', 'C.nytKc', 'C.zamecnikAtypKc', 'Z.zamecnikAtypKc', 'C.mustekKc']);
  dej('sl-stavebni', ['C.mustekMontazHodKc']);
  /* #560 (skladebný model můstků): nosná konstrukce, podlahy (vana = jen
   * ocelová vana, beton je mimo dodávku), kovové zábradlí a kotvení →
   * zámečníci; skleněné zábradlí → sklo. Sloupy navíc nesou C.profilasKgKc
   * (profily) a lakování C.lak.* jako sloupky šachty. */
  dej('sl-zamecnici', ['C.mustekRamBmKc', 'C.mustekPodlahaPlechM2Kc', 'C.mustekPodlahaPororostM2Kc',
    'C.mustekPodlahaVanaM2Kc', 'C.mustekZabradliKovBmKc', 'C.mustekKotveniDeskaKc', 'C.mustekKotveniSloupKc',
    'C.mustekKotveniKonzolaKc', 'V.mustky']);
  dej('mat-sklo', ['C.mustekZabradliSkloBmKc']);
  dej('mat-ostatni', ['C.montazniNosnik', 'C.lemovaniKgKc', 'C.vetraciMrizkaKc', 'C.zastreseniM2Kc',
    'C.oplechFasadaBmKc', 'C.plastKotvyKc', 'C.striskaDvurKc', 'C.hakyKc', 'C.priplatky.medStrechaM2',
    'C.priplatky.ventilatorKc', 'C.priplatky.zabranyDvereKc', 'C.priplatky.madlaBmKc', 'C.priplatky.zabranyPadKc',
    'C.priplatky.destovySvodKc', 'C.cetrisKc']);
  dej('mat-plechy', ['C.powertechExt', 'C.powertechInt', 'C.prechodoveKgKc']);
  dej('mat-profily', ['C.profilasKgKc']);
  dej('mat-sklo', ['C.skloBokyKc', 'C.skloCelniKc', 'C.skloVsg442Kc', 'C.priplatky.vsgFolieM2', 'C.priplatky.sknM2',
    'C.priplatky.prosklenaStenaKc']);
  dej('mat-spojovaci', ['C.spojovaci.riplockM10', 'C.spojovaci.riplockM8', 'C.spojovaci.nordlock', 'C.spojovaci.nytM10',
    'C.spojovaci.nytM8', 'C.spojovaci.nytM6', 'C.spojovaci.tSrouby', 'C.spojovaci.sroubM10', 'C.spojovaci.sroubM8',
    'C.spojovaci.sroubM6', 'C.spojovaci.zavitTyc', 'C.spojovaci.chemKotva', 'C.spojovaci.*']);
  dej('rezerva', ['R.rezervaZaklad', 'R.rezervaPriplatky']);
  dej('proj-prace', ['PC.sazby.projektant', 'PC.sazby.statik', 'PC.sazby.zamereni']);
  dej('proj-subdodavky', ['PC.fixy.pbr', 'PC.fixy.studieOsvitu', 'PC.fixy.elektroDpz', 'PC.fixy.elektroDps',
    'PC.fixy.ezc', 'PC.fixy.geodet']);
  dej('proj-ic', ['PC.fixy.pamatkari', 'PC.fixy.uzemniRozvoj', 'PC.fixy.ic', 'PC.fixy.kolaudace']);
  /* Ruční a vlastní řádky: výchozí skupina podle sekce, ve které stojí. */
  dej('mat-ostatni', ['V.hrubaOck', 'V.oplasteni', 'V.volitelne', 'V.priplatky']);
  dej('sl-zamecnici', ['V.atyp']);
  dej('sl-projekce', ['V.rezie']);
  dej('mat-spojovaci', ['V.spojovaci']);
  dej('sl-lakovani', ['V.lakovani']);
  dej('proj-prace', ['V.proj']);
  /* Není náklad: přirážky, DPH, kurz, počty hodin a výchozí hodnoty zadání,
   * typy skel (text), přepínač lakování a procenta ATYP, která jen
   * předvyplní zadání (náklad pak nese řádek, do kterého jdou). */
  dej(CTRL_NENI_NAKLAD, ['C.marze', 'C.dph', 'PC.marze', 'PC.dph', 'C.dphZakladni', 'C.dphSnizena', 'C.dphNulova',
    'C.kurzEurKc', 'PC.kurzEurKc', 'C.statikaHod', 'C.statikaOplHod', 'C.stavbyvedouciHod', 'C.zaskleniListyProjHod',
    'C.vychMontazZakladHod', 'C.vychProjekceZakladHod', 'C.vychOplechOstatniKg', 'C.vychOplechOstatniHod',
    'C.lak.rezim', 'C.skloBokyNazev', 'C.skloCelniNazev', 'C.atypPrirazka', 'C.atypMontazPct', 'C.atypProjekcePct',
    'C.atypZamecnikKc', 'C.atypRezervaZakladPct', 'C.atypRezervaPriplatkyPct',
    /* #354: referenční šířka a hodiny montáže můstků (náklad nese sazba). */
    'C.mustekRefSirkaMm', 'C.mustekMontazZakladHod', 'C.mustekMontazBmHod', 'C.mustekMontazMinHod',
    'C.mustekZabradliSkloMontazHodBm']);
  return m;
})();

/* Kdo smí do Controllingu (#923, rozhodnutí J. V. 16. 12. 2026): vedoucí
 * obchodu má plný přístup jako administrátor — číselník, mapování, export
 * předkalkulace i protokol. Do 16. 12. jen administrátor (J7, 20. 10. 2026).
 * Server role jmenuje sám (functions/controlling*.mjs), tohle řídí jen to,
 * co aplikace nabídne. */
const CTRL_ROLE = ['Vedoucí', 'Administrátor'];
function ctrlSmiRole(role) { return CTRL_ROLE.indexOf(role) >= 0; }

/* Meze uloženého záznamu — server klientovi nevěří (vzor slovníku #401). */
const CTRL_MEZE = {
  skupin: 100,
  klicu: 2000,
  klic: 120,
  text: 200,
  uctu: 10,
  ucet: 20,
  poznamka: 500,
  telo: 256 * 1024,
  db: 1024 * 1024,
  historie: 30,
  verze: 1000000,
};
const CTRL_ID_TVAR = /^[a-z0-9][a-z0-9-]{0,39}$/;
/* Klíč mapování: písmena, číslice, tečka, podtržítko, pomlčka a hvězdička
 * souhrnného řádku (`C.spojovaci.*`). Bez mezer a závorek — jde do exportu. */
const CTRL_KLIC_TVAR = /^[A-Za-z][A-Za-z0-9_.*-]{0,119}$/;
const CTRL_UCET_TVAR = /^[0-9A-Za-z.-]{1,20}$/;
const CTRL_ZAKAZANE_KLICE = ['__proto__', 'constructor', 'prototype']
  .concat(Object.getOwnPropertyNames(Object.prototype))
  .filter((k, i, a) => a.indexOf(k) === i);
const CTRL_RIDICI = /[\u0000-\u001F\u007F￾￿]/;

const ctrlKopie = (x) => JSON.parse(JSON.stringify(x));
const ctrlMa = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

function ctrlVychozi() {
  return { skupiny: ctrlKopie(CTRL_SKUPINY_VYCHOZI), mapa: Object.assign({}, CTRL_MAPA_VYCHOZI) };
}

/* Všechny klíče ceníku, které má mapování pokrýt: řádky ceníku OCK i PROJ
 * a zakázkové hodnoty mimo tabulku (přirážky, DPH). */
function ctrlKliceCeniku(def, defProj, extra) {
  const D = def || (typeof CENIK_DEF !== 'undefined' ? CENIK_DEF : []);
  const P = defProj || (typeof CENIK_DEF_PROJ !== 'undefined' ? CENIK_DEF_PROJ : []);
  const E = extra || (typeof CENIK_STARI_EXTRA !== 'undefined' ? CENIK_STARI_EXTRA : []);
  const out = [];
  [D, P].forEach(sk => (sk || []).forEach(([, rows]) => (rows || []).forEach(r => { if (r && r[0]) out.push(r[0]); })));
  (E || []).forEach(e => { if (e && e.cesta) out.push(e.cesta); });
  return out.filter((k, i, a) => a.indexOf(k) === i);
}

/* Platné mapování = výchozí z kódu, přes které leží uložené odchylky správce.
 * Nový klíč, který přibyl v kódu, tak hned dostane výchozí skupinu (test
 * úplnosti hlídá, že nějakou má) a uložený záznam ho nemusí znát.
 * Mapování na skupinu, která v číselníku není (správce ji zrušil), padá do
 * Nezařazeno. */
function ctrlPlatne(data) {
  const v = ctrlVychozi();
  const d = (data && typeof data === 'object') ? data : {};
  const skupiny = Array.isArray(d.skupiny) && d.skupiny.length ? ctrlKopie(d.skupiny) : v.skupiny;
  if (!skupiny.some(s => s.id === CTRL_NEZARAZENO))
    skupiny.push(ctrlKopie(CTRL_SKUPINY_VYCHOZI.find(s => s.id === CTRL_NEZARAZENO)));
  const mapa = Object.assign({}, v.mapa);
  if (d.mapa && typeof d.mapa === 'object')
    Object.keys(d.mapa).forEach(k => { if (!CTRL_ZAKAZANE_KLICE.includes(k)) mapa[k] = d.mapa[k]; });
  const ids = new Set(skupiny.map(s => s.id));
  Object.keys(mapa).forEach(k => {
    if (mapa[k] !== CTRL_NENI_NAKLAD && !ids.has(mapa[k])) mapa[k] = CTRL_NEZARAZENO;
  });
  return { skupiny, mapa };
}

/* Klíč řádku výpočtu OCK. Jen identifikace řádku — skupinu dává mapování.
 *   – ceníkový řádek: `cenaPath` (C.…; u zámečníka atyp Z.zamecnikAtypKc),
 *   – souhrnný řádek: `cenaSkupina` (C.spojovaci.*, C.lak.*),
 *   – trvalá vlastní položka: K.<kid>, ruční řádek: V.<sekce>,
 *   – přirážka za ATYP: R.atypPrirazka (řádek bez klíče, poznaný názvem —
 *     test_controlling hlídá, že jádro ten název pořád vydává). */
const CTRL_NAZEV_ATYP_PRIRAZKA = 'PŘIRÁŽKA ZA ATYP - PROJEKČNÍ A KOORDINAČNÍ PRÁCE';
function ctrlKlicRadku(r, sekce) {
  if (!r || typeof r !== 'object') return 'V.' + (sekce || 'ostatni');
  if (r.kid) return 'K.' + String(r.kid);
  if (r.cenaPath) return String(r.cenaPath);
  if (r.cenaSkupina) return String(r.cenaSkupina);
  const nazev = String(r.origNazev || r.nazev || '');
  if (nazev === CTRL_NAZEV_ATYP_PRIRAZKA) return 'R.atypPrirazka';
  return 'V.' + String(r.sekce || sekce || 'ostatni');
}

/* Skupina klíče podle platného mapování. Trvalá položka bez vlastního
 * zařazení spadne do výchozí skupiny své sekce (V.<sekce>), cokoli dalšího
 * neznámého do Nezařazeno. Vrací { skupina, zarazeno } — `zarazeno: false`
 * u položek, které padly do náhradní skupiny (export je označí). */
function ctrlSkupinaKlice(mapa, klic, sekce) {
  const M = mapa || CTRL_MAPA_VYCHOZI;
  if (ctrlMa(M, klic)) return { skupina: M[klic], zarazeno: true };
  if (String(klic).startsWith('K.')) {
    const v = 'V.' + (sekce || 'ostatni');
    if (ctrlMa(M, v)) return { skupina: M[v], zarazeno: false };
  }
  return { skupina: CTRL_NEZARAZENO, zarazeno: false };
}

/* ROZVRH VÝSLEDKU OCK do řádků se skupinou. `vysledek` = výstup `vypocet`
 * (nebo zmrazený z zámku), `opts.fixes` = Model 2, `opts.rezervaPriplatkyPct`
 * ze zadání (výsledek rezervu příplatků v nákladu nevydává).
 *
 * Řádky základní ceny: sekce Hrubá OCK, Opláštění, Volitelné, Režie + rezerva
 * základu. Jejich náklad dává přesně `souhrn.zakladNaklad`.
 * Příplatky jdou zvlášť s `vZakladu: false` — jsou to volby nabídnuté
 * zákazníkovi, ne součást základní ceny; rezerva příplatků taky.
 *
 * Prodejní cena řádku je cena s přirážkou PŘED zaokrouhlením a slevou —
 * zaokrouhlení a sleva jsou údaje zakázky, ne řádku. */
function ctrlRozvrhOck(vysledek, opts) {
  const o = opts || {};
  const P = ctrlPlatne(o.data);
  const out = [];
  if (!vysledek || !vysledek.sekce) return out;
  /* #666: částka souhrnného řádku z nabídky lakovny — jen když ji výsledek
   * nese (bez ní tvar řádků beze změny). Ceníkový výpočet = základ odchylky. */
  const lakN = vysledek.lakovani && typeof vysledek.lakovani.nabidka === 'number' ? vysledek.lakovani : null;
  const radek = (r, sekce, vZakladu) => {
    const klic = ctrlKlicRadku(r, sekce);
    const rcC = lakN && !r.cenaPath && typeof rucniCenaCestaRadku === 'function' ? rucniCenaCestaRadku(r) : '';
    if (P.mapa[klic] === CTRL_NENI_NAKLAD) return;
    const s = ctrlSkupinaKlice(P.mapa, klic, r.sekce || sekce);
    out.push({ oblast: 'ock', sekce, nazev: String(r.nazev || r.origNazev || ''), klic,
      ...(sekce === 'priplatky' && r.key ? { pKey: String(r.key) } : {}),
      ...(r.cenaPath && !r.vlastni ? { cenaPath: String(r.cenaPath) } : {}),
      ...(rcC ? { rucniCesta: rcC, rucniHodnota: lakN.nabidka, rucniZaklad: typeof lakN.dleCeniku === 'number' ? lakN.dleCeniku : null } : {}),
      skupina: s.skupina, zarazeno: s.zarazeno, vZakladu,
      vlastni: !!r.vlastni, mnozstvi: +r.mnozstvi || 0, cena: +r.cena || 0,
      /* #758: nová kalkulace nese rezervu v ceně příplatku — prodej položky
       * bez ní, rezerva jde řádkem REZERVA PŘÍPLATKY (bez dvojího započtení). */
      naklad: +r.naklad || 0, prodej: (+r.sMarzi || 0) - (+r.rezervaSMarzi || 0) });
  };
  ['hrubaOck', 'mustky', 'oplasteni', 'volitelne', 'rezie'].forEach(sek =>
    (vysledek.sekce[sek] || []).forEach(r => radek(r, sek, true)));
  const rz = vysledek.rezerva;
  if (rz && (+rz.naklad || +rz.sMarzi)) {
    const s = ctrlSkupinaKlice(P.mapa, 'R.rezervaZaklad');
    out.push({ oblast: 'ock', sekce: 'rezerva', nazev: 'REZERVA ZÁKLAD', klic: 'R.rezervaZaklad',
      skupina: s.skupina, zarazeno: s.zarazeno, vZakladu: true, vlastni: false,
      mnozstvi: 1, cena: +rz.naklad || 0, naklad: +rz.naklad || 0, prodej: +rz.sMarzi || 0 });
  }
  const prip = Array.isArray(vysledek.priplatky) ? vysledek.priplatky : [];
  prip.forEach(r => radek(r, 'priplatky', false));
  const pct = +o.rezervaPriplatkyPct || 0;
  const rezVPolozkach = prip.some(r => typeof r.rezervaNaklad === 'number');
  if (rezVPolozkach) {
    const naklad = prip.reduce((a, r) => a + (+r.rezervaNaklad || 0), 0);
    const s = ctrlSkupinaKlice(P.mapa, 'R.rezervaPriplatky');
    out.push({ oblast: 'ock', sekce: 'priplatky', nazev: 'REZERVA PŘÍPLATKY', klic: 'R.rezervaPriplatky',
      skupina: s.skupina, zarazeno: s.zarazeno, vZakladu: false, vlastni: false,
      mnozstvi: 1, cena: naklad, naklad, prodej: prip.reduce((a, r) => a + (+r.rezervaSMarzi || 0), 0) });
  } else if (pct && prip.length) {
    const zaklad = prip.reduce((a, r) => a + (o.fixes === false ? (+r.sMarzi || 0) : (+r.naklad || 0)), 0);
    const naklad = zaklad * pct;
    const m = +o.marze || 0;
    const s = ctrlSkupinaKlice(P.mapa, 'R.rezervaPriplatky');
    out.push({ oblast: 'ock', sekce: 'priplatky', nazev: 'REZERVA PŘÍPLATKY', klic: 'R.rezervaPriplatky',
      skupina: s.skupina, zarazeno: s.zarazeno, vZakladu: false, vlastni: false,
      mnozstvi: 1, cena: naklad, naklad, prodej: naklad * (1 + m) });
  }
  return out;
}

/* ROZVRH VÝSLEDKU PROJ. Položka typu hod → PC.sazby.<sazba>, fixní
 * s klíčem ceníku → PC.fixy.<fixKey>, trvalá → K.<kid>, jinak V.proj.
 * Doprava sekce je samostatný řádek PC.doprava, výjezd technika (D2)
 * řádek PC.vyjezdTechnikKc — jádro ho přičítá k ceně sekce PO přirážce,
 * takže prodej = náklad (cestu účtujeme tak, jak stojí). Vyřazené položky se
 * vynechají (nepočítají se ani v ceně). Prodejní cena položky = náklad ×
 * (1 + procento sekce); doprava nese přirážku taky (V29). */
function ctrlRozvrhProj(vysledek, opts) {
  const o = opts || {};
  const P = ctrlPlatne(o.data);
  const out = [];
  if (!vysledek || !Array.isArray(vysledek.sekce)) return out;
  vysledek.sekce.forEach(s => {
    const pct = (+s.pouzitePct || 0) / 100;
    (s.polozky || []).forEach(p => {
      if (p.vyrazeno) return;
      const klic = p.kid ? 'K.' + p.kid
        : (p.typ === 'hod' && p.sazba ? 'PC.sazby.' + p.sazba
          : (p.fixKey ? 'PC.fixy.' + p.fixKey : 'V.proj'));
      const g = ctrlSkupinaKlice(P.mapa, klic, 'proj');
      const hod = p.typ === 'hod';
      out.push({ oblast: 'proj', sekce: String(s.key || ''), nazev: String(p.nazev || ''), klic,
        skupina: g.skupina, zarazeno: g.zarazeno, vZakladu: true, vlastni: !!(p.kid || (!p.fixKey && !hod)),
        mnozstvi: hod ? (+p.hodinyCelkem || 0) : 1, cena: hod ? (+p.sazbaKc || 0) : (+p.cenaEfekt || 0),
        naklad: +p.naklad || 0, prodej: (+p.naklad || 0) * (1 + pct) });
    });
    if (+s.dopravaKc) {
      const g = ctrlSkupinaKlice(P.mapa, 'PC.doprava', 'proj');
      out.push({ oblast: 'proj', sekce: String(s.key || ''), nazev: 'DOPRAVA', klic: 'PC.doprava',
        skupina: g.skupina, zarazeno: g.zarazeno, vZakladu: true, vlastni: false,
        mnozstvi: 1, cena: +s.dopravaKc, naklad: +s.dopravaKc, prodej: (+s.dopravaKc) * (1 + pct) });
    }
    if (+s.vyjezdKc) {
      const g = ctrlSkupinaKlice(P.mapa, 'PC.vyjezdTechnikKc', 'proj');
      out.push({ oblast: 'proj', sekce: String(s.key || ''), nazev: 'VÝJEZD TECHNIKA (AKCE MIMO PRAHU)',
        klic: 'PC.vyjezdTechnikKc', skupina: g.skupina, zarazeno: g.zarazeno, vZakladu: true, vlastni: false,
        mnozstvi: 1, cena: +s.vyjezdKc, naklad: +s.vyjezdKc, prodej: +s.vyjezdKc });
    }
  });
  return out;
}

/* Souhrn po kapitolách: { skupina → { naklad, prodej, radku } } v pořadí
 * číselníku. Jen řádky základní ceny, pokud `jenZaklad`. */
function ctrlKapitoly(radky, opts) {
  const o = opts || {};
  const P = ctrlPlatne(o.data);
  const souhrn = {};
  (radky || []).forEach(r => {
    if (o.jenZaklad && !r.vZakladu) return;
    const k = r.skupina || CTRL_NEZARAZENO;
    if (!souhrn[k]) souhrn[k] = { naklad: 0, prodej: 0, radku: 0 };
    souhrn[k].naklad += +r.naklad || 0; souhrn[k].prodej += +r.prodej || 0; souhrn[k].radku++;
  });
  return P.skupiny.filter(s => souhrn[s.id]).map(s => Object.assign({ skupina: s.id, nazev: s.nazev }, souhrn[s.id]))
    .concat(Object.keys(souhrn).filter(k => !P.skupiny.some(s => s.id === k))
      .map(k => Object.assign({ skupina: k, nazev: k }, souhrn[k])));
}

/* Klíče, které platné mapování nezná (J5: upozornit při zveřejnění ceníku
 * a nabídnout zařazení). `klice` = klíče ceníku a trvalých položek
 * (K.<kid>); bez parametru jen ceník ze sestavení. */
function ctrlNezarazene(data, klice) {
  const P = ctrlPlatne(data);
  const K = Array.isArray(klice) ? klice : ctrlKliceCeniku();
  return K.filter(k => !ctrlMa(P.mapa, k));
}
/* Klíče trvalých vlastních položek katalogu OCK a ceníku PROJ (K.<kid>). */
/* Katalog OCK má sekce pod `polozky` ({ verze, seq, polozky: { sekce: [...] } },
 * src/katalog.js); holý objekt sekcí se bere taky. */
const ctrlKatalogSekce = (k) => (k && typeof k === 'object') ? ((k.polozky && typeof k.polozky === 'object') ? k.polozky : k) : null;
function ctrlKliceKatalogu(katalog, cenikProj) {
  const out = [];
  const sekce = ctrlKatalogSekce(katalog);
  if (sekce)
    Object.keys(sekce).forEach(sek => (Array.isArray(sekce[sek]) ? sekce[sek] : [])
      .forEach(p => { if (p && p.kid) out.push('K.' + p.kid); }));
  const vl = cenikProj && cenikProj.vlastniPolozky;
  if (vl && typeof vl === 'object')
    Object.keys(vl).forEach(sek => (Array.isArray(vl[sek]) ? vl[sek] : [])
      .forEach(p => { if (p && p.kid) out.push('K.' + p.kid); }));
  return out.filter((k, i, a) => a.indexOf(k) === i);
}

/* ---------- uložený záznam (úložiště program/controlling) ----------
 * Tvar jako zveřejněný slovník: { schema, platny: { verze, kdy, kdo,
 * poznamka, data: { skupiny, mapa } }, historie: [...] }. Mapování má vlastní
 * historii — mimo otisk ceníku, takže jeho změna nevynutí nové zveřejnění
 * ceníku ani přepočet zakázek. */
function ctrlBajty(x) {
  const t = typeof x === 'string' ? x : JSON.stringify(x === undefined ? null : x);
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(t).length;
  return unescape(encodeURIComponent(t)).length;
}
const ctrlTextOk = (x, max) => typeof x === 'string' && x.length <= max && !CTRL_RIDICI.test(x);

/* Přísná kontrola dat { skupiny, mapa }. Nic se nedomýšlí: co neprojde,
 * odmítne se celé s důvodem. Vrací { ok, data (čistá kopie) } nebo { ok:false, chyba }. */
function ctrlDataKontrola(data) {
  const M = CTRL_MEZE;
  if (!data || typeof data !== 'object' || Array.isArray(data))
    return { ok: false, chyba: 'Controlling musí být objekt { skupiny, mapa }.' };
  if (!Array.isArray(data.skupiny) || !data.skupiny.length)
    return { ok: false, chyba: 'Číselník skupin je prázdný.' };
  if (data.skupiny.length > M.skupin) return { ok: false, chyba: 'Skupin je víc než ' + M.skupin + '.' };
  const skupiny = [], ids = new Set();
  for (const s of data.skupiny) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return { ok: false, chyba: 'Skupina musí být objekt.' };
    if (typeof s.id !== 'string' || !CTRL_ID_TVAR.test(s.id) || s.id === CTRL_NENI_NAKLAD)
      return { ok: false, chyba: 'Identifikátor skupiny „' + String(s.id).slice(0, 40) + '" není v povoleném tvaru (a–z, 0–9, pomlčka).' };
    if (ids.has(s.id)) return { ok: false, chyba: 'Skupina „' + s.id + '" je v číselníku dvakrát.' };
    ids.add(s.id);
    const nazev = typeof s.nazev === 'string' ? s.nazev.trim() : '';
    if (!nazev || !ctrlTextOk(nazev, M.text)) return { ok: false, chyba: 'Skupina „' + s.id + '" nemá platný název.' };
    const manVysl = s.manVysl == null ? '' : s.manVysl;
    if (!ctrlTextOk(manVysl, M.text)) return { ok: false, chyba: 'Položka výsledovky u skupiny „' + s.id + '" není platný text.' };
    const ucty = (u, co) => {
      if (u == null) return [];
      if (!Array.isArray(u) || u.length > M.uctu || u.some(x => typeof x !== 'string' || !CTRL_UCET_TVAR.test(x)))
        return { chyba: co + ' u skupiny „' + s.id + '" musí být seznam čísel účtů (nejvýš ' + M.uctu + ').' };
      return u.slice();
    };
    const un = ucty(s.ucetNyni, 'Účet Helios nyní'); if (un.chyba) return { ok: false, chyba: un.chyba };
    const ub = ucty(s.ucetBudouci, 'Účet Helios budoucí'); if (ub.chyba) return { ok: false, chyba: ub.chyba };
    if (!CTRL_TYPY.includes(s.typ)) return { ok: false, chyba: 'Typ nákladu u skupiny „' + s.id + '" musí být přímý nebo nepřímý.' };
    if (!CTRL_CHOVANI.includes(s.chovani)) return { ok: false, chyba: 'Chování u skupiny „' + s.id + '" musí být variabilní nebo fixní.' };
    const oblast = s.oblast == null ? 'obe' : s.oblast;
    if (!CTRL_OBLASTI.includes(oblast)) return { ok: false, chyba: 'Oblast u skupiny „' + s.id + '" musí být OCK, PROJ nebo obě.' };
    skupiny.push({ id: s.id, nazev, manVysl, ucetNyni: un, ucetBudouci: ub, typ: s.typ, chovani: s.chovani, oblast });
  }
  if (!ids.has(CTRL_NEZARAZENO)) return { ok: false, chyba: 'Skupinu „Nezařazeno" nejde zrušit.' };
  const m = data.mapa;
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { ok: false, chyba: 'Mapování musí být objekt { klíč: skupina }.' };
  const klice = Object.keys(m);
  if (klice.length > M.klicu) return { ok: false, chyba: 'Mapování má víc než ' + M.klicu + ' klíčů.' };
  const mapa = {};
  for (const k of klice) {
    if (CTRL_ZAKAZANE_KLICE.includes(k) || !CTRL_KLIC_TVAR.test(k))
      return { ok: false, chyba: 'Klíč „' + String(k).slice(0, 40) + '" není v povoleném tvaru.' };
    const v = m[k];
    if (v !== CTRL_NENI_NAKLAD && !(typeof v === 'string' && ids.has(v)))
      return { ok: false, chyba: 'Klíč „' + k + '" ukazuje na skupinu, která v číselníku není.' };
    mapa[k] = v;
  }
  return { ok: true, data: { skupiny, mapa } };
}

const ctrlOtisk = (data) => JSON.stringify({ skupiny: (data && data.skupiny) || [],
  mapa: Object.keys((data && data.mapa) || {}).sort().map(k => [k, data.mapa[k]]) });
function ctrlBezeZmeny(db, data) {
  const p = db && db.platny;
  return !!p && ctrlOtisk(p.data) === ctrlOtisk(data);
}
function ctrlDbNovaVerze(db, ctx) {
  const c = ctx || {};
  const kdy = c.kdy || new Date().toISOString();
  const k = ctrlDataKontrola(c.data);
  if (!k.ok) throw new Error(k.chyba);
  const stary = db && db.platny ? db.platny : null;
  const platny = { verze: stary ? (+stary.verze || 0) + 1 : 1, kdy, kdo: String(c.kdo || '').slice(0, 200),
    poznamka: String(c.poznamka || '').slice(0, CTRL_MEZE.poznamka), data: k.data };
  const historie = (stary ? [Object.assign({}, stary, { platnoDo: kdy })] : [])
    .concat(Array.isArray(db && db.historie) ? db.historie : []).slice(0, CTRL_MEZE.historie);
  const nove = { schema: 1, platny, historie };
  while (nove.historie.length && ctrlBajty(nove) > CTRL_MEZE.db) nove.historie.pop();
  return nove;
}
/* Očista uloženého záznamu (obnova ze zálohy): platná verze musí projít
 * touž kontrolou jako zápis, vadné starší verze z historie vypadnou. */
function ctrlDbOciste(db) {
  if (!db || typeof db !== 'object' || Array.isArray(db) || !db.platny || typeof db.platny !== 'object')
    return { ok: false, chyba: 'záznam controllingu nemá platnou verzi' };
  const txt = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
  const zaznam = (z) => {
    if (!z || typeof z !== 'object' || Array.isArray(z)) return null;
    const k = ctrlDataKontrola(z.data);
    if (!k.ok) return { chyba: k.chyba };
    const v = (typeof z.verze === 'number' || typeof z.verze === 'string') ? +z.verze : NaN;
    if (!Number.isInteger(v) || v < 1 || v > CTRL_MEZE.verze) return { chyba: 'verze není celé číslo 1 až ' + CTRL_MEZE.verze };
    const out = { verze: v, kdy: txt(z.kdy, 40), kdo: txt(z.kdo, 200), poznamka: txt(z.poznamka, CTRL_MEZE.poznamka), data: k.data };
    if (typeof z.platnoDo === 'string') out.platnoDo = txt(z.platnoDo, 40);
    return out;
  };
  const p = zaznam(db.platny);
  if (!p || p.chyba) return { ok: false, chyba: 'platná verze controllingu neprošla kontrolou' + (p && p.chyba ? ' (' + p.chyba + ')' : '') };
  const historie = (Array.isArray(db.historie) ? db.historie : []).map(zaznam)
    .filter(z => z && !z.chyba).slice(0, CTRL_MEZE.historie);
  const out = { schema: 1, platny: p, historie };
  while (out.historie.length && ctrlBajty(out) > CTRL_MEZE.db) out.historie.pop();
  if (ctrlBajty(out) > CTRL_MEZE.db) return { ok: false, chyba: 'záznam controllingu je větší než povolený strop' };
  return { ok: true, db: out };
}

/* ============================================================
 * C2 (#447, 20. 10. 2026): uložení jen odchylek, popisy klíčů, export
 * předkalkulace varianty (XLSX/CSV) a export / import mapování.
 * ============================================================ */

/* Co se ukládá na server: celý číselník skupin, ale z mapování JEN
 * ODCHYLKY od výchozího v kódu (a zařazení trvalých položek). Kdyby se
 * ukládalo celé, zamrzlo by i výchozí zařazení klíčů, o kterých správce
 * nikdy nerozhodoval — a pozdější oprava výchozího mapování v kódu by se
 * neprojevila. */
function ctrlOdchylky(data) {
  const P = ctrlPlatne(data);
  const mapa = {};
  Object.keys(P.mapa).forEach(k => { if (CTRL_MAPA_VYCHOZI[k] !== P.mapa[k]) mapa[k] = P.mapa[k]; });
  return { skupiny: P.skupiny, mapa };
}

/* Popisy pseudo-klíčů — řádky výpočtu, které klíč ceníku nemají. */
const CTRL_PSEUDO_POPIS = {
  'R.rezervaZaklad': ['Rezerva základ (procento z nákladu)', 'ock', 'Rezerva'],
  'R.rezervaPriplatky': ['Rezerva příplatky (procento z nákladu příplatků)', 'ock', 'Rezerva'],
  'R.atypPrirazka': ['Přirážka za ATYP – projekční a koordinační práce', 'ock', 'Režie'],
  'Z.zamecnikAtypKc': ['Zámečník – ostatní práce (atyp), částka ze zakázky', 'ock', 'Hrubá OCK'],
  'C.spojovaci.*': ['Spojovací materiál (souhrnný řádek)', 'ock', 'Hrubá OCK'],
  'C.lak.*': ['Lakování (souhrnný řádek)', 'ock', 'Hrubá OCK'],
  'PC.doprava': ['Doprava sekce PROJ (km a hodiny cesty)', 'proj', 'Doprava'],
  'V.hrubaOck': ['Ruční položka v sekci Hrubá OCK', 'ock', 'Ruční položky'],
  'V.atyp': ['Ruční položka ATYP', 'ock', 'Ruční položky'],
  'V.oplasteni': ['Ruční položka v sekci Opláštění', 'ock', 'Ruční položky'],
  'V.volitelne': ['Ruční položka ve volitelných', 'ock', 'Ruční položky'],
  'V.rezie': ['Ruční položka v sekci Režie', 'ock', 'Ruční položky'],
  'V.spojovaci': ['Ruční položka spojovacího materiálu', 'ock', 'Ruční položky'],
  'V.lakovani': ['Ruční položka lakování', 'ock', 'Ruční položky'],
  'V.priplatky': ['Ruční příplatek', 'ock', 'Ruční položky'],
  'V.proj': ['Ruční položka PROJ', 'proj', 'Ruční položky'],
};
/* { nazev, oblast, sekce, jednotka } klíče — z ceníku, pseudo-klíčů nebo
 * katalogu trvalých položek (`katalogNazvy` = { 'K.kid': název }). */
function ctrlPopisKlice(klic, katalogNazvy) {
  const k = String(klic);
  const projDef = (typeof CENIK_DEF_PROJ !== 'undefined') ? CENIK_DEF_PROJ : [];
  const ockDef = (typeof CENIK_DEF !== 'undefined') ? CENIK_DEF : [];
  for (const [oblast, def] of [['ock', ockDef], ['proj', projDef]])
    for (const [sekce, rows] of def) for (const r of rows || [])
      if (r && r[0] === k) return { nazev: r[1] || k, oblast, sekce, jednotka: r[2] || '' };
  const extra = (typeof CENIK_STARI_EXTRA !== 'undefined') ? CENIK_STARI_EXTRA : [];
  const e = extra.find(x => x && x.cesta === k);
  if (e) return { nazev: e.popis || k, oblast: k.startsWith('PC.') ? 'proj' : 'ock', sekce: 'Zakázkové hodnoty', jednotka: e.jed || '' };
  if (ctrlMa(CTRL_PSEUDO_POPIS, k)) { const p = CTRL_PSEUDO_POPIS[k]; return { nazev: p[0], oblast: p[1], sekce: p[2], jednotka: '' }; }
  if (k.startsWith('K.')) {
    const n = katalogNazvy && katalogNazvy[k];
    return { nazev: n || 'Trvalá položka ' + k.slice(2), oblast: /^K\.pk/.test(k) ? 'proj' : 'ock', sekce: 'Trvalé položky', jednotka: '' };
  }
  return { nazev: k, oblast: k.startsWith('PC.') ? 'proj' : 'ock', sekce: '', jednotka: '' };
}
/* Názvy trvalých položek katalogu OCK a ceníku PROJ: { 'K.kid': název }. */
function ctrlKatalogNazvy(katalog, cenikProj) {
  const out = {};
  const projdi = (o) => { if (o && typeof o === 'object') Object.keys(o).forEach(sek =>
    (Array.isArray(o[sek]) ? o[sek] : []).forEach(p => { if (p && p.kid) out['K.' + p.kid] = String(p.nazev || ''); })); };
  projdi(ctrlKatalogSekce(katalog)); projdi(cenikProj && cenikProj.vlastniPolozky);
  return out;
}

/* ---------- export předkalkulace jedné varianty ----------
 * Rozhodnutí J. V. 20. 10. 2026 (J9): exportuje se JEN ZAMČENÁ ŘÍDÍCÍ
 * varianta — odeslaná nabídka, jejíž výsledek je zmrazený při prvním
 * tisku (`zamek.vysledek`). Předkalkulace se tak se změnou ceníku nehne.
 * Částky vždy v Kč bez DPH, i u zahraniční řady (euro je jen pro dokument).
 * Vyřazená strana zakázky (zámek strany, zakazkaVyrazenaStrana) se
 * nevyváží. */
/* Verze 2 (C5, rozhodnutí J. V. 21. 10. 2026 nad ukázkou XLSX): list Řádky
 * nese JEN náklady v ceně nabídky (kontingenční tabulka bez filtru = náklad
 * nabídky), příplatky-volby jsou na listu „Příplatky – volby"; nové sloupce
 * „Řídící varianta" a „Výsledek" (zmrazený / přepočtený). */
/* Verze 3 (P1, 22. 10. 2026): za sloupcem „Pipedrive deal" nové sloupce
 * „Stav Pipedrive" a „Stav Pipedrive načten" (poslední známý stav dealu,
 * jen informace — filtry exportu se nemění). */
/* Verze 4 (C4 #540, 27. 10. 2026): prodej = tlačítko „Prodáno" (objednané
 * příplatky jen doplňují), výchozí filtr stavu Pipedrive „Všechny",
 * „Zaokrouhlení (Kč)" v souhrnu Kapitol nese i zaokrouhlení základu OCK
 * nahoru na tisíce, podíly skupin dorovnané na 100 % (největší zbytek).
 *
 * PRAVIDLO (rozhodnutí J. V. 27. 10. 2026, otázka 12): verze struktury se
 * zvyšuje při KAŽDÉ změně exportu — sloupce, listy i výpočet hodnot nebo
 * výběru — a CTRL_EXPORT_ZMENA (list Popis) řekne, co se změnilo. Test
 * src/test_controlling_c4.js hlídá, že se verze a popis změny mění spolu. */
/* Verze 5 (K37, 2. 11. 2026): „Cena před slevou (Kč)" v souhrnu Kapitol je
 * u OCK před zaokrouhlením na tisíce (CEIL byl ve sloupci Zaokrouhlení
 * podruhé — K37-N3); nečitelné textové datum prodeje se hlásí mezi
 * přeskočenými místo tichého „mimo období" (K37-N9). */
/* Verze 6 (#561, 4. 11. 2026): list Řádky (i Příplatky – volby) má na konci
 * sloupce Zdroj ceny a Odchylka od ceníku (Kč za jednotku, %, celkem) —
 * ruční cena položky z nabídky dodavatele s potvrzením obchodníka. */
const CTRL_EXPORT_VERZE = 6;
const CTRL_EXPORT_ZMENA = 'proti verzi 5: na konci listu Řádky a Příplatky – volby sloupce Zdroj ceny, Odchylka od ceníku '
  + 'za jednotku (Kč), Odchylka od ceníku (%) a Odchylka od ceníku celkem (Kč) — ruční nákupní cena položky z nabídky '
  + 'dodavatele potvrzená obchodníkem (#561), u ceníkových položek prázdné; '
  + 'proti verzi 4: Cena před slevou (Kč) v souhrnu Kapitol je u OCK před zaokrouhlením na tisíce '
  + '(zaokrouhlení základu je jen ve sloupci Zaokrouhlení, řádek souhrnu dává Cena před slevou − Sleva + Zaokrouhlení = Cena '
  + 'nabídky), nečitelné datum prodeje se hlásí mezi přeskočenými; '
  + 'proti verzi 3: prodej podle tlačítka „Prodáno" (objednané příplatky jen doplňují; starší zakázky '
  + 'jen s objednanými příplatky platí jako prodej dál), výchozí filtr stavu Pipedrive „Všechny", sloupec Zaokrouhlení (Kč) '
  + 'v souhrnu Kapitol nese i zaokrouhlení základní ceny OCK nahoru na tisíce, podíly skupin v Kapitolách dávají součet 100 %';
/* PRODEJ ZAKÁZKY PRO CONTROLLING (#540): { varianta, datum, zdroj } | null.
 * Rozhoduje tlačítko „Prodáno" (prodaná zamčená varianta, `v.prodano`);
 * zakázka bez něj, ale se záznamem objednaných příplatků (C6, před #540)
 * platí jako prodej dál — objednané jinak jen doplňují, co zákazník přiobjednal. */
function ctrlProdej(zak) {
  const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  const v = vs.find(x => x && x.prodano && typeof x.prodano === 'object' && !Array.isArray(x.prodano) && x.zamek && x.zamek.zamceno);
  if (v) return { varianta: v.id, datum: typeof v.prodano.datum === 'string' ? v.prodano.datum : null, zdroj: 'prodano' };
  const o = zak && zak.objednane;
  if (o && Array.isArray(o.klice) && o.klice.length)
    return { varianta: o.varianta, datum: typeof o.datum === 'string' ? o.datum : null, zdroj: 'objednane' };
  return null;
}
function ctrlCenaDilaSod(v) {
  const z = (typeof objSodZaznam === 'function') ? objSodZaznam(v) : null;
  return z && z.bezDphKc !== null && isFinite(+z.bezDphKc) && z.bezDphKc !== '' ? +z.bezDphKc : null;
}
function ctrlObjZmenenoPoSod(zak, v) {
  if (typeof objZmenenoPoSod !== 'function' || !objZmenenoPoSod(zak, v)) return '';
  const h = Array.isArray(zak.objednaneZmeny) ? zak.objednaneZmeny.filter(x => x && x.varianta === v.id) : [];
  const z = h[h.length - 1];
  return 'ano' + (z ? ' (' + String(z.kdo || '') + ', ' + String(z.kdy || '').slice(0, 10) + ')' : '');
}
function ctrlExportVarianty(zak, v, opts) {
  const o = opts || {};
  if (!zak || !v) return { ok: false, chyba: 'Není otevřená žádná zakázka.' };
  const zamek = (v.zamek && v.zamek.zamceno) ? v.zamek : null;
  if (!zamek) return { ok: false, chyba: 'Varianta není zamčená — exportuje se jen odeslaná (zamčená) nabídka.' };
  const ridici = (zak.varianty || []).find(x => x && x.ridici) || (zak.varianty || [])[0];
  /* Hromadný export (C5) smí vzít i zamčenou NEřídící variantu, když řídící
   * zamčená není — vybírá ji ctrlHromadnyVarianta; jednotlivý export dál jen řídící. */
  if (!o.povolitNeridici && (!ridici || ridici.id !== v.id)) return { ok: false, chyba: 'Varianta není řídící — exportuje se jen řídící varianta zakázky.' };
  const d = v.data || {};
  const vyrazena = (typeof zakazkaVyrazenaStrana === 'function') ? zakazkaVyrazenaStrana(zak) : (zak.jenProj ? 'ock' : '');
  const vOck = vyrazena === 'ock' ? null : (typeof vypocetZ === 'function' ? vypocetZ(v, o.jekly) : null);
  const vProj = vyrazena === 'proj' ? null : (typeof vypocetProjZ === 'function' ? vypocetProjZ(v) : null);
  const radky = [];
  const strany = [];
  const cislo = (zaklad) => (typeof cisloSVariantou === 'function') ? cisloSVariantou(zak, v, zaklad) : String(zaklad || '');
  if (vOck && vOck.souhrn) {
    const z = (d.ock && d.ock.zadani) || {};
    ctrlRozvrhOck(vOck, { data: o.data, fixes: !!(d.ock && d.ock.fixes), rezervaPriplatkyPct: +z.rezervaPriplatkyPct || 0,
      marze: +((d.cenik && d.cenik.marze) || 0) }).forEach(r => radky.push(r));
    const cena = (typeof cenaNabidkyOck === 'function') ? cenaNabidkyOck(vOck, d.sleva, d.zaokr) : null;
    /* #540: zaokrouhlení základu nahoru na tisíce (zakladCena = CEIL, zakladMarze
     * = cena před CEIL − náklad; engine.js). */
    const s = vOck.souhrn;
    const predCeil = (+s.zakladNaklad || 0) + (+s.zakladMarze || 0);
    strany.push({ oblast: 'ock', cislo: ctrlCisloZakaznika(zak, cislo(zak.cislo)), naklad: +s.zakladNaklad || 0, cena,
      zaokrZakladu: isFinite(predCeil) && s.zakladMarze != null ? Math.round(((+s.zakladCena || 0) - predCeil) * 100) / 100 : 0 });
  }
  if (vProj && vProj.souhrn) {
    ctrlRozvrhProj(vProj, { data: o.data }).forEach(r => radky.push(r));
    const cena = (typeof cenaNabidkyProj === 'function') ? cenaNabidkyProj(vProj, d.slevaProj, d.zaokrProj) : null;
    const zakladProj = (typeof projCisloNabidky === 'function') ? projCisloNabidky(zak) : ((zak.projHlavicka && zak.projHlavicka.cislo) || '');
    strany.push({ oblast: 'proj', cislo: cislo(zakladProj),
      naklad: (+vProj.souhrn.naklad || 0) + (+vProj.souhrn.doprava || 0) + (+vProj.souhrn.vyjezd || 0), cena });
  }
  if (!strany.length) return { ok: false, chyba: 'Varianta nemá výsledek výpočtu k exportu.' };
  /* RUČNÍ CENA POLOŽKY (#561): zdroj a odchylka od ceníku (sazba ceníku při
   * potvrzení, `zaklad` — razí server). Jen řádek, jehož jednotková cena je
   * ta ruční (táž hodnota) — přepis množství nebo ceny řádku nic nemění. */
  const rc = (d.rucniCeny && typeof d.rucniCeny === 'object' && !Array.isArray(d.rucniCeny)) ? d.rucniCeny : {};
  radky.forEach(r => {
    /* #666: souhrnný řádek lakování nese částku z nabídky v `rucniHodnota`
     * (k ní se přičítají vlastní položky lakování); základ = výpočet z ceníku. */
    const cesta = r.cenaPath || r.rucniCesta;
    const x = cesta && Object.prototype.hasOwnProperty.call(rc, cesta) ? rc[cesta] : null;
    const cena = r.rucniCesta ? r.rucniHodnota : r.cena;
    if (!x || typeof x !== 'object' || typeof x.hodnota !== 'number' || Math.abs(x.hodnota - cena) > 1e-9) return;
    const z0 = r.rucniCesta ? r.rucniZaklad : x.zaklad;
    const z = typeof z0 === 'number' && isFinite(z0) ? z0 : null;
    r.rucni = { zdroj: typeof rucniCenaZdrojText === 'function' ? rucniCenaZdrojText(x) : 'nabídka dodavatele',
      odchylka: z == null ? null : x.hodnota - z, pct: z ? (x.hodnota - z) / z * 100 : null };
  });
  /* C6: příplatky, které zákazník z této nabídky objednal (zak.objednane),
   * jdou do listu Řádky se sloupcem „Objednáno dodatečně". */
  const obj = zak.objednane && Array.isArray(zak.objednane.klice) && zak.objednane.varianta === v.id ? zak.objednane : null;
  if (obj) radky.forEach(r => { if (!r.vZakladu && r.pKey && obj.klice.includes(r.pKey)) r.objednano = true; });
  const razitko = d.cenikRazitko || {};
  const prodej = ctrlProdej(zak);                    // #540: Prodáno, u starších objednané příplatky
  const hlavicka = {
    nazevAkce: String(zak.nazevAkce || ''), zakaznik: String(zak.objednatel || ''), ico: String(zak.ico || ''),
    datum: (typeof variantaDatum === 'function') ? String(variantaDatum(zak, v) || '') : String(zak.datum || ''),
    zamceno: String(zamek.kdy || ''), zamkl: String(zamek.kdo || ''), ridici: !!ridici && ridici.id === v.id,
    rada: String(d.cenikRada || 'cr') === 'zahr' ? 'zahraničí' : 'ČR',
    model: (d.ock && d.ock.fixes) ? 2 : 1,
    cenikVerze: razitko.verze != null ? String(razitko.verze) : '', cenikOtisk: String(razitko.otisk || ''),
    verzeMapovani: o.verzeMapovani != null ? String(o.verzeMapovani) : 'výchozí',
    pipedrive: String(zak.pdDealId || ''),
    pdStav: pdStavText(zak), pdStavNacteno: pdStavNactenoText(zak),
    datumProdeje: prodej && prodej.varianta === v.id ? String(prodej.datum || '') : '',
    prodejZdroj: prodej && prodej.varianta === v.id ? prodej.zdroj : '',
    zmrazeno: !!(zamek.vysledek),
    /* K6-K4 (rozhodnutí J. V. 22. 10. 2026): cena díla z posledního záznamu
     * tisku SoD (Kč bez DPH, jak smlouva odešla) a zda se objednané od tisku
     * změnily — kdo a kdy z historie objednaneZmeny (píše server). */
    cenaDilaSod: ctrlCenaDilaSod(v),
    objZmenenoPoSod: ctrlObjZmenenoPoSod(zak, v),
  };
  /* VS-E5 (#595, R5): controlling jen za celou zakázku — listy a sloupce beze
   * změny (kapitoly = sečtené sekce šachet z obalu). U víc šachet jen text
   * do listu Popis: počet variant a šachet celkem se seznamem. */
  const vsVo = (vOck && typeof vsVystup === 'function') ? vsVystup(vOck) : null;
  if (vsVo) hlavicka.sachty = vsPredmetText(vsVo);
  /* VZ-E6 (#606, návrh § 6): víc zákazníků — zakázka je dál JEDEN řádek
   * s řídícím zákazníkem (po prodeji = vítěz); do Popisu jen počet zákazníků.
   * Sdílená varianta má jeden zámek, nic se nepočítá dvakrát. */
  if (typeof vzRezim === 'function' && typeof vzZakaznici === 'function' && vzRezim(zak))
    hlavicka.zakaznici = ctrlZakazniciText(vzZakaznici(zak).length);
  return { ok: true, hlavicka, strany, radky, kapitoly: ctrlKapitoly(radky, { data: o.data, jenZaklad: true }),
    kdy: o.kdy || new Date().toISOString(), kdo: String(o.kdo || ''), build: String(o.build || '') };
}

/* VZ-F1 (bod 6, rozhodnutí J. V. 18. 11. 2026): řádek zakázky s víc zákazníky
 * nese číslo ŘÍDÍCÍHO zákazníka tak, jak ho má jeho nabídka a deal — po
 * prodeji dalšímu zákazníkovi (vzProdej → výměna řídícího) s jeho písmenem
 * (…9801-B, …9801.2-C). Původní řídící (bez písmene) a jeden zákazník beze
 * změny. Jen strana OCK — dokumenty PROJ se dalšímu zákazníkovi netisknou (R5). */
function ctrlCisloZakaznika(zak, cislo) {
  if (typeof vzRezim !== 'function' || !vzRezim(zak) || typeof vzZakaznik !== 'function' || typeof vzCisloSPismenem !== 'function') return cislo;
  const r = vzZakaznik(zak, vzRidiciId(zak));
  return r && r.pismeno ? vzCisloSPismenem(cislo, r.pismeno) : cislo;
}

/* „3 zákazníci", „5 zákazníků" (VZ-E6 #606). */
function ctrlZakazniciText(n) {
  return n + (n <= 4 ? ' zákazníci' : ' zákazníků');
}

/* ---------- C3: hromadný export za období (21. 10. 2026) ----------
 * Rozhodnutí J. V. 21. 10. 2026: výběr podle DATA ZAMČENÍ (odeslání) od–do,
 * filtr OCK / PROJ / obojí a číselná řada ČR / ZAHR / obojí; jen zamčené
 * řídící varianty, zmrazený výsledek z tisku; jen administrátor — počítá
 * a práva drží SERVER (netlify/functions/controlling_export.mjs). Tady jsou
 * čisté funkce, které server volá a testy měří bez úložiště.
 *
 * Meze: rejstřík finanční údaje nenese, takže server musí každou zakázku
 * přečíst. `cteni` je strop čtení (zakázek s odeslanou nabídkou v rozsahu
 * předvýběru), `zakazek` strop zakázek v jednom souboru a `odpoved` strop
 * velikosti odpovědi (funkce Netlify vrací nejvýš 6 MB). Při překročení
 * server soubor NEOŘÍZNE potichu — odmítne a řekne, ať se zúží období. */
/* #504 (22. 10. 2026, hlášení J. V.: „exporty od určité velikosti nefungují" —
 * 413 při 633 kandidátech, 504 pod stropem): předvýběr podle dnů zámků
 * a prodeje z rejstříku (ctrlRejstrikDny), čtení souběžně (`soubeh`)
 * a po dávkách s časovým rozpočtem (`casMs`, funkce Netlify má 10 s) —
 * prohlížeč pošle tolik dotazů, kolik je dávek (`po` = kurzor, nejvýš
 * `davek`), a složí jeden soubor; protokol vede jeden záznam na export.
 * Doplnění J. V. 22. 10. („nejsme schopni stahovat víc než 600 zakázek?"):
 * strop počtu zakázek (dřív `cteni` 600 na dotaz a `zakazek` 150 v souboru)
 * zmizel — zbývají jen technické pojistky: délka období `dni`, velikost
 * jedné odpovědi `odpoved` a počet dávek `davek` proti zacyklení.
 * #508 (E2, J. V. 23. 10. 2026: „Není možné stáhnout celou databázi … to bych
 * potřeboval"): mez délky období (400 dní) zrušena — objem drží dávky; volba
 * „Celá databáze" (`vse`) vybírá bez omezení obdobím. `davek` 1000 × `davkaMax`
 * 150 = 150 000 zakázek (simulace celé databáze 5 000 zakázek
 * v netlify/test_controlling_objem.mjs). */
const CTRL_HROMADNY = { odpoved: 5 * 1024 * 1024, protokol: 200, rezervaDni: 2,
  soubeh: 12, casMs: 5000, davkaMax: 150, davkaBajty: 3 * 1024 * 1024, davek: 1000 };
const CTRL_DATUM_TVAR = /^\d{4}-\d{2}-\d{2}$/;
const CTRL_FILTR_OBLAST = ['obe', 'ock', 'proj'];
const CTRL_FILTR_RADA = ['obe', 'cr', 'zahr'];
const CTRL_FILTR_PODLE = ['zamceni', 'prodej'];
/* #504 (doplnění J. V. 22. 10.): filtr podle posledního známého stavu dealu
 * Pipedrive; 'bez' = bez dealu nebo bez známého stavu. Výchozí = všechny (#540). */
const CTRL_FILTR_PD = ['won', 'open', 'lost', 'deleted', 'bez', 'vse'];
const CTRL_FILTR_PD_TEXT = { won: 'Vyhrané', open: 'Otevřené', lost: 'Ztracené', deleted: 'Smazané', bez: 'Bez stavu', vse: 'Všechny' };
/* #508: „Celá databáze" — rozsah dnů, do kterého padne každý zámek i prodej
 * (od nejstaršího po dnešek i s rezervou předvýběru); v souboru, protokolu
 * a hláškách se místo něj píše „celá databáze". */
const CTRL_CELA_DB = { od: '1970-01-01', do: '2999-12-31' };

function ctrlDatumPlatne(x) {
  if (typeof x !== 'string' || !CTRL_DATUM_TVAR.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === x;
}
/* Kalendářní den okamžiku v českém čase — zámek ve 23:30 UTC 31. 10. patří
 * do listopadu. Bez Intl (starší prostředí) den v UTC. */
/* Formátovač se staví jednou (#504): nový Intl.DateTimeFormat na každé volání
 * stál u předvýběru stovek zakázek víc času než celé čtení. */
let CTRL_DEN_PRAHA_FMT = null;
function ctrlDenPraha(iso) {
  const d = new Date(iso);
  if (!iso || isNaN(d)) return '';
  try {
    if (!CTRL_DEN_PRAHA_FMT) CTRL_DEN_PRAHA_FMT = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' });
    return CTRL_DEN_PRAHA_FMT.format(d);
  } catch (e) { return d.toISOString().slice(0, 10); }
}

/* Kontrola dotazu: { od, do, oblast, rada, podle, pd, vse } → { ok, filtr } | { ok:false, chyba }.
 * Server parametrům nevěří — neznámá hodnota je chyba, ne „obojí".
 * #508: `vse` = '1' (nebo true) je celá databáze — od a do pak musí být
 * prázdné (nebo meze CTRL_CELA_DB); filtr nese `vse: true` a meze CTRL_CELA_DB. */
function ctrlHromadnyFiltr(q) {
  const x = q || {};
  const vse = x.vse === true || x.vse === '1' || x.vse === 'true';
  if (!vse && !(x.vse == null || x.vse === '' || x.vse === false || x.vse === '0' || x.vse === 'false'))
    return { ok: false, chyba: 'Neznámá volba celé databáze (1 nebo nic).' };
  const prazdne = (h, m) => h == null || h === '' || h === m;
  if (vse && !(prazdne(x.od, CTRL_CELA_DB.od) && prazdne(x.do, CTRL_CELA_DB.do)))
    return { ok: false, chyba: 'Celá databáze se nekombinuje s obdobím od–do.' };
  const od = vse ? CTRL_CELA_DB.od : x.od, d = vse ? CTRL_CELA_DB.do : x.do;
  if (!ctrlDatumPlatne(od) || !ctrlDatumPlatne(d)) return { ok: false, chyba: 'Zadejte období od–do ve tvaru RRRR-MM-DD.' };
  if (od > d) return { ok: false, chyba: 'Začátek období je po jeho konci.' };
  const oblast = x.oblast == null || x.oblast === '' ? 'obe' : x.oblast;
  const rada = x.rada == null || x.rada === '' ? 'obe' : x.rada;
  if (!CTRL_FILTR_OBLAST.includes(oblast)) return { ok: false, chyba: 'Neznámá oblast (ock, proj, obe).' };
  if (!CTRL_FILTR_RADA.includes(rada)) return { ok: false, chyba: 'Neznámá číselná řada (cr, zahr, obe).' };
  /* C6: výběr podle data prodeje (objednané příplatky / podpis SoD) nebo data zamčení. Výchozí
   * je od #504 (J. V. 22. 10.: „ať je to jistější") PRODEJ — dřív zamčení. */
  const podle = x.podle == null || x.podle === '' ? 'prodej' : x.podle;
  if (!CTRL_FILTR_PODLE.includes(podle)) return { ok: false, chyba: 'Neznámý výběr (zamceni, prodej).' };
  /* #540 (rozhodnutí J. V. 27. 10. 2026, otázka 2): výchozí stav dealu je
   * „Všechny" — deal id zadává jen správce, „vyhráno" zůstává volbou. */
  const pd = x.pd == null || x.pd === '' ? 'vse' : x.pd;
  if (!CTRL_FILTR_PD.includes(pd)) return { ok: false, chyba: 'Neznámý stav dealu (won, open, lost, deleted, bez, vse).' };
  const filtr = { od, do: d, oblast, rada, podle, pd };
  if (vse) filtr.vse = true;
  return { ok: true, filtr };
}
/* #508: dotaz na server z ověřeného filtru — celá databáze bez od/do. */
function ctrlHromadnyDotaz(filtr) {
  const q = Object.assign({}, filtr);
  if (q.vse) { delete q.od; delete q.do; q.vse = '1'; } else delete q.vse;
  return new URLSearchParams(q).toString();
}
/* #508: období pro texty (Popis, hlášky, jméno souboru). */
function ctrlHromadnyObdobiText(filtr) {
  return filtr && filtr.vse ? 'celá databáze' : String(filtr.od) + ' – ' + String(filtr.do);
}

/* Dny, podle kterých hromadný export zakázku vybírá (#504) — do rejstříku
 * je při každém uložení píše server (uloRejstrikZaznam). Tytéž podmínky
 * jako ctrlHromadnyZakazka nad přečtenou zakázkou: zamčené varianty (den
 * zámku v Praze a řada té varianty) a prodej (den a řada prodané varianty,
 * jen je-li zamčená). Co z dat jednoznačně neplyne (nečekaný tvar, nečitelné
 * datum prodeje, víc než ULO_REJSTRIK_DNY_MAX dnů), vrací { cist: true } —
 * takovou zakázku server přečte a rozhodne nad ní. */
function ctrlRejstrikDny(zak) {
  try {
    if (!zak || !Array.isArray(zak.varianty)) return { cist: true };
    const rada = v => String((v.data && v.data.cenikRada) || 'cr') === 'zahr' ? 'zahr' : 'cr';
    const zamcena = v => !!(v && v.zamek && v.zamek.zamceno);
    const zamky = [];
    zak.varianty.filter(zamcena).forEach(v => {
      const den = ctrlDenPraha(v.zamek.kdy);
      if (!den) return;                              // ctrlHromadnyZakazka ji vyřadí taky
      const r = rada(v);
      if (!zamky.some(z => z.den === den && z.rada === r)) zamky.push({ den, rada: r });
    });
    if (zamky.length > 50) return { cist: true };
    let prodej = null;
    const o = ctrlProdej(zak);                       // #540: Prodáno, jinak objednané příplatky
    if (o) {
      /* K37-N9: i prázdné datum je nečitelné — zakázka se přečte a hromadný
       * export ji ohlásí mezi přeskočenými (ctrlHromadnyZakazka). */
      if (!ctrlDatumPlatne(o.datum)) return { cist: true };
      const v = zak.varianty.find(x => x && x.id === o.varianta);
      if (o.datum && zamcena(v)) prodej = { den: o.datum, rada: rada(v) };
    }
    return { zamky, prodej };
  } catch (e) { return { cist: true }; }
}

/* Předvýběr z rejstříku (#504): záznam s dny (ctrlDny) se vybere jen tehdy,
 * když den zámku (podle=zamceni) nebo prodeje (podle=prodej) padá do období
 * ± CTRL_HROMADNY.rezervaDni a řada té varianty sedí. Starší záznam bez dnů
 * (a záznam „čti vždy") jde hrubým předvýběrem jako do v22.10.5: odeslaná
 * nabídka, řada podle rejstříku a poslední úprava ne starší než začátek
 * období minus rezerva (zámek se na server dostane uložením, takže zamčená
 * varianta nemůže být mladší než razítko úpravy; čas zámku bere prohlížeč,
 * razítko server). Záznam bez razítka se čte vždy. Konečné rozhodnutí dělá
 * ctrlHromadnyZakazka nad přečtenou zakázkou. Pořadí podle jména souboru —
 * kurzor dávek (`po`) na něm stojí. `stary` = záznam bez dnů.
 *
 * SAMOOPRAVA (K7-S1, audit 23. 10. 2026): `klice` = jména uložených zakázek
 * (seznam úložiště `z/`, s předponou i bez). Zakázka, jejíž záznam rejstřík
 * ztratil (souběžné uložení ve dvou instancích funkce — čtení–změna–zápis
 * rejstříku nad Blobs nemá podmíněný zápis), se přidá jako kandidát „čti
 * vždy" (`mimoRejstrik`) — do souboru, nebo mezi přeskočené, nikdy tiše pryč. */
function ctrlHromadnyKandidati(rejstrik, filtr, klice) {
  const pole = (typeof uloRejstrikNormalizuj === 'function') ? uloRejstrikNormalizuj(rejstrik)
    : (Array.isArray(rejstrik) ? rejstrik : ((rejstrik && rejstrik.zakazky) || []));
  const posun = (den, dni) => new Date(Date.parse(den + 'T00:00:00Z') + dni * 86400000).toISOString().slice(0, 10);
  const mez = posun(filtr.od, -CTRL_HROMADNY.rezervaDni);
  const mezDo = posun(filtr.do, CTRL_HROMADNY.rezervaDni);
  const vObdobi = (x) => !!x && x.den >= mez && x.den <= mezDo && (filtr.rada === 'obe' || filtr.rada === x.rada);
  const vyber = (z) => {
    const dny = z.ctrlDny && !z.ctrlDny.cist ? z.ctrlDny : null;
    if (dny) return filtr.podle === 'prodej' ? vObdobi(dny.prodej) : dny.zamky.some(vObdobi);
    if (!((+z.odeslane || 0) > 0)) return false;
    if (filtr.rada !== 'obe' && (filtr.rada === 'zahr') !== (z.rada === 'zahr')) return false;
    return !z.upraveno || !ctrlDenPraha(z.upraveno) || ctrlDenPraha(z.upraveno) >= mez;
  };
  const vRejstriku = new Set(pole.map(z => z && z.soubor));
  const chybi = (Array.isArray(klice) ? klice : []).map(k => String(k || '').replace(/^z\//, ''))
    .filter(k => k && !vRejstriku.has(k));
  return pole.filter(z => z && vyber(z))
    .map(z => ({ soubor: z.soubor, cislo: z.cislo || '', stary: !z.ctrlDny }))
    .concat([...new Set(chybi)].map(k => ({ soubor: k, cislo: '', stary: true, mimoRejstrik: true })))
    .sort((a, b) => (a.soubor < b.soubor ? -1 : (a.soubor > b.soubor ? 1 : 0)));
}
/* Kandidáti za kurzorem dávky (#504): jen jména souborů větší než `po`. */
function ctrlHromadnyZa(kandidati, po) {
  return po ? kandidati.filter(k => k.soubor > po) : kandidati;
}

/* Jedna přečtená zakázka → export, nebo důvod, proč do souboru nepatří.
 * `mimo: true` = nepatří do výběru (jiné období, řada, oblast) — to se
 * nehlásí; ostatní důvody se do listu Popis vypíšou jako přeskočené. */
/* Kterou variantu hromadný export vyveze (C5, rozhodnutí J. V. 21. 10. 2026):
 * řídící, je-li zamčená (o období rozhodne její den zámku); jinak poslední
 * zamčenou variantu se dnem zámku v období — „ze které šla nabídka".
 * Sloupec „Řídící varianta" pak řekne, že nejde o řídící. */
function ctrlHromadnyVarianta(zak, filtr) {
  const zamcena = (x) => !!(x && x.zamek && x.zamek.zamceno);
  const rid = zak.varianty.find(x => x && x.ridici) || zak.varianty[0];
  if (zamcena(rid)) return rid;
  const vObdobi = zak.varianty.filter(x => zamcena(x)).filter(x => {
    const den = ctrlDenPraha(x.zamek.kdy);
    return den && den >= filtr.od && den <= filtr.do;
  });
  return vObdobi.sort((a, b) => Date.parse(b.zamek.kdy) - Date.parse(a.zamek.kdy))[0] || rid;
}
function ctrlHromadnyZakazka(zak, filtr, opts) {
  if (!zak || !Array.isArray(zak.varianty) || !zak.varianty.length) return { ok: false, duvod: 'zakázka nemá varianty' };
  /* C6 / #540: podle data prodeje rozhoduje „Prodáno" (jinak u starších
   * zakázek záznam objednaných příplatků) — varianta a datum; zakázka bez
   * prodeje do takového výběru nepatří. */
  const prodej = filtr.podle === 'prodej' ? ctrlProdej(zak) : null;
  if (filtr.podle === 'prodej' && !prodej) return { ok: false, mimo: true, duvod: 'bez prodeje' };
  /* K6-S6: nečitelné datum prodeje se hlásí mezi přeskočenými, nikdy tiše „mimo období".
   * K37-N9 (2. 11. 2026): nečitelné je i textové datum, které není platný den
   * RRRR-MM-DD ('xx', '2026-13-45', '') — dřív prošlo jen `null` a ostatní
   * skončily tiše jako „zamčena mimo období". Totéž pravidlo jako předvýběr
   * z rejstříku (ctrlRejstrikDny). */
  if (prodej && !ctrlDatumPlatne(prodej.datum)) return { ok: false, duvod: 'datum prodeje má neplatný tvar' };
  const v = prodej ? zak.varianty.find(x => x && x.id === prodej.varianta) : ctrlHromadnyVarianta(zak, filtr);
  const zamek = v && v.zamek && v.zamek.zamceno ? v.zamek : null;
  if (!zamek) return { ok: false, mimo: true, duvod: 'žádná zamčená varianta' };
  const den = prodej ? String(prodej.datum || '') : ctrlDenPraha(zamek.kdy);
  if (!den || den < filtr.od || den > filtr.do) return { ok: false, mimo: true, duvod: 'zamčena mimo období' };
  const rada = String((v.data && v.data.cenikRada) || 'cr') === 'zahr' ? 'zahr' : 'cr';
  if (filtr.rada !== 'obe' && filtr.rada !== rada) return { ok: false, mimo: true, duvod: 'jiná číselná řada' };
  let exp;
  try { exp = ctrlExportVarianty(zak, v, Object.assign({}, opts, { povolitNeridici: true })); } catch (e) { return { ok: false, duvod: 'výpočet selhal: ' + (e && e.message ? e.message : e) }; }
  if (!exp.ok) return { ok: false, duvod: exp.chyba };
  if (filtr.oblast !== 'obe') {
    exp.strany = exp.strany.filter(s => s.oblast === filtr.oblast);
    exp.radky = exp.radky.filter(r => r.oblast === filtr.oblast);
    if (!exp.strany.length) return { ok: false, mimo: true, duvod: 'bez strany ' + filtr.oblast.toUpperCase() };
    exp.kapitoly = ctrlKapitoly(exp.radky, { data: opts && opts.data, jenZaklad: true });
  }
  /* #504: stav Pipedrive až po všech ostatních podmínkách — počet vyřazených
   * pak říká, kolik zakázek z období filtr stavu skryl. Poslední známý stav
   * (pdStav u zakázky, server ho připojí z pd_stav); z Pipedrive se nedotahuje. */
  const pd = filtr.pd || 'vse';
  if (pd !== 'vse') {
    const st = ctrlPdStavZakazky(zak);
    if (pd === 'bez' ? st !== '' : st !== pd)
      return { ok: false, mimo: true, pdVyrazeno: st ? 'jiny' : 'bez', duvod: 'jiný stav Pipedrive' };
  }
  return { ok: true, exp };
}

/* Záznam protokolu exportů (kdo, kdy, rozsah). Kdo a kdy dodává server
 * z relace a hodin — nikdy z dotazu. Drží se posledních CTRL_HROMADNY.protokol. */
function ctrlProtokolPridej(db, zaznam) {
  const stare = (db && Array.isArray(db.zaznamy)) ? db.zaznamy : [];
  return { schema: 1, zaznamy: [zaznam].concat(stare).slice(0, CTRL_HROMADNY.protokol) };
}
/* Navazující dávka exportu (#504): záznam protokolu `id`, který založila
 * první dávka téhož správce se stejným filtrem a ještě běží — jinak null.
 * Kurzor a id jdou z prohlížeče, takže server jim nevěří víc než tohle. */
const CTRL_EXPORT_ID = /^[a-z0-9]{8,40}$/;
function ctrlProtokolNavaz(db, id, filtr, kdo) {
  const z = (db && Array.isArray(db.zaznamy)) ? db.zaznamy.find(x => x && x.id === id) : null;
  if (!z || z.stav !== 'probiha' || z.kdo !== kdo) return null;
  return ['od', 'do', 'oblast', 'rada', 'podle', 'pd'].every(k => z[k] === filtr[k]) && !z.vse === !filtr.vse ? z : null;
}
/* Přičte dávku k záznamu `id` (počty spočítal server) a nastaví stav. */
function ctrlProtokolDavka(db, id, davka, stav) {
  const zaznamy = (db && Array.isArray(db.zaznamy)) ? db.zaznamy : [];
  return { schema: 1, zaznamy: zaznamy.map(z => (z && z.id === id) ? Object.assign({}, z, {
    zakazek: (+z.zakazek || 0) + davka.zakazek, radku: (+z.radku || 0) + davka.radku,
    preskoceno: (+z.preskoceno || 0) + davka.preskoceno, davek: (+z.davek || 0) + 1, stav,
    vyrazenoPd: (+z.vyrazenoPd || 0) + (+davka.vyrazenoPd || 0), vyrazenoBez: (+z.vyrazenoBez || 0) + (+davka.vyrazenoBez || 0) }) : z) };
}

/* Prohlížeč: export za období po dávkách (#504). `api(cesta)` vrací
 * odpověď serveru (onlineApi); dávky se skládají v pořadí kurzoru, takže
 * výsledek je tentýž jako z jednoho dotazu. `prubeh(hotovo, celkem)`
 * hlásí postup. Server, který neposune kurzor, je chyba — ne nekonečná smyčka. */
async function ctrlHromadnyStahni(api, filtr, prubeh) {
  const zaklad = '/api/controlling/export?' + ctrlHromadnyDotaz(filtr);
  let po = '', id = '', vysl = null;
  for (let i = 0; i < CTRL_HROMADNY.davek; i++) {
    const o = await api(zaklad + (id ? '&export=' + encodeURIComponent(id) : '') + (po ? '&po=' + encodeURIComponent(po) : ''));
    if (!vysl) vysl = Object.assign({}, o, { exporty: [], preskoceno: [], vyrazenoPd: { jiny: 0, bez: 0 } });
    (o.exporty || []).forEach(e => vysl.exporty.push(e));
    (o.preskoceno || []).forEach(p => vysl.preskoceno.push(p));
    vysl.vyrazenoPd.jiny += +(o.vyrazenoPd && o.vyrazenoPd.jiny) || 0;
    vysl.vyrazenoPd.bez += +(o.vyrazenoPd && o.vyrazenoPd.bez) || 0;
    id = id || String(o.export || '');
    if (prubeh) prubeh(+o.zpracovano || 0, +o.kandidatu || 0);
    if (!o.dalsi) { delete vysl.dalsi; vysl.davek = i + 1; return vysl; }
    if (o.dalsi <= po || !id) throw new Error('Server neposunul export na další dávku — zkuste to znovu nebo zvolte kratší období.');
    po = String(o.dalsi);
  }
  throw new Error('Export za zvolené období by potřeboval víc než ' + CTRL_HROMADNY.davek + ' dávek — zvolte kratší období.');
}
/* Srozumitelná hláška k selhání hromadného exportu (#504): vypršený dotaz
 * (502/503/504 bez vysvětlení serveru, přerušené spojení) se uživateli
 * neukazuje kódem — nabídne se kratší období. */
function ctrlHromadnyChybaText(e) {
  const st = e && e.stav;
  const bezTextu = !(e && e.data && e.data.chyba);
  if ((st === 502 || st === 503 || st === 504) && bezTextu || (e && e.name === 'TypeError'))
    return 'Server export za zvolené období nestihl připravit (dotaz vypršel nebo se přerušilo spojení). '
      + 'Zkuste kratší období, třeba jeden týden, nebo export za chvíli zopakujte.';
  return (e && e.message) ? e.message : String(e);
}

/* ---------- C4: Pipedrive deal id u zakázky (21. 10. 2026) ----------
 * Rozhodnutí J. V. 21. 10. 2026, bod 5: deal id se má brát automaticky
 * z propojeného dealu; ručně ho zadat nebo opravit smí JEN ADMINISTRÁTOR
 * a hlídá to server (lib/zakazka_kontrola.mjs). Propojení dealu se zakázkou
 * v rozhraní zatím není (výběr z CRM, src/zobrazeni.js „pd.cist") — až
 * vznikne, zapíše `zak.pdDealId` touž cestou a tahle kontrola ho pustí jen
 * správci, dokud se nerozhodne, jak server ověří, že id přišlo z Pipedrive.
 * Tvar: kladné celé číslo jako text (Pipedrive id je int32, viz pd_deal.mjs). */
const CTRL_PD_ID_MAX = 2147483647;
function ctrlPdDealIdNorm(x) {
  if (x === undefined || x === null || x === '') return '';
  /* K5-S1 (O13): jen text nebo číslo — objekt z JSON ({"toString":1})
   * by v String() vyhodil výjimku a server vrátil 500 místo 400. */
  if (typeof x !== 'string' && typeof x !== 'number') return null;
  const s = String(x).trim();
  if (s === '') return '';
  if (!/^[1-9][0-9]{0,9}$/.test(s) || +s > CTRL_PD_ID_MAX) return null;
  return s;
}
/* null = v pořádku; jinak { status, chyba }. Neplatná hodnota v uložené
 * verzi se bere jako prázdná — jinak by ji nikdo kromě správce neopravil.
 * Shodná příchozí a uložená hodnota (i neplatná) projde beze změny —
 * uložení jiné části zakázky ji neblokuje (K5-S2). */
/* K40c #581 (J. V. 11. 11. 2026): deal smí měnit i AUTOR ZAKÁZKY — jen u
 * zakázky, kterou sám založil (`autor` z ULOŽENÉ verze = e-mail relace;
 * nová zakázka patří tomu, kdo ji ukládá). Zakázku založenou webhookem
 * (autor „pipedrive-webhook") dál jen administrátor. */
const CTRL_PD_WEBHOOK_AUTOR = 'pipedrive-webhook';
function ctrlPdDealSmiMenit(stara, role, email) {
  if (role === 'Administrátor') return true;
  const ja = String(email || '').trim().toLowerCase();
  if (!ja) return false;
  if (!stara) return true;
  const autor = String(stara.autor || '').trim().toLowerCase();
  return !!autor && autor !== CTRL_PD_WEBHOOK_AUTOR && autor === ja;
}
function ctrlPdDealKontrola(stara, zak, role, email) {
  if (stara && zak && zak.pdDealId !== undefined && zak.pdDealId === stara.pdDealId) return null;
  const nova = ctrlPdDealIdNorm(zak && zak.pdDealId);
  if (nova === null) return { status: 400, chyba: 'Pipedrive deal id musí být kladné celé číslo (id obchodního případu)' };
  const puvodni = ctrlPdDealIdNorm(stara && stara.pdDealId) || '';
  if (nova !== puvodni && !ctrlPdDealSmiMenit(stara, role, email))
    return { status: 403, chyba: 'Pipedrive deal id zakázky zadává nebo opravuje jen autor zakázky (u zakázek, které sám založil) nebo administrátor' };
  return null;
}

/* ---------- P1: stav dealu Pipedrive u zakázky (22. 10. 2026) ----------
 * Rozhodnutí J. V. 22. 10. 2026 (podklady/PIPEDRIVE_STAV_DEALU_22_10.md):
 * hlavička zakázky ukazuje stav propojeného dealu (Otevřené / Ztracené /
 * Vyhrané / Smazané), jen ke čtení pro všechny, nic neovlivňuje. Poslední
 * známý stav nese zakázka jako `zak.pdStav = { status, nacteno }` — pole
 * plní SERVER (netlify/lib/pd_stav.mjs), prohlížeči se nevěří. Tady je tvar,
 * whitelist a texty; sdílí je server, obrazovka i export controllingu. */
const PD_STAVY = ['open', 'lost', 'won', 'deleted'];
const PD_STAV_TEXT = { open: 'Otevřené', lost: 'Ztracené', won: 'Vyhrané', deleted: 'Smazané' };
const PD_STAV_NACTENO_TVAR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
/* '' = pole chybí (bez stavu), null = neplatný tvar, jinak čistý objekt
 * jen se dvěma povolenými poli (cizí pole ani `__proto__` neprojdou). */
function pdStavNorm(x) {
  if (x === undefined || x === null) return '';
  if (typeof x !== 'object' || Array.isArray(x)) return null;
  const klice = Object.keys(x);
  if (klice.length !== 2 || klice.some(k => k !== 'status' && k !== 'nacteno')) return null;
  if (typeof x.status !== 'string' || !PD_STAVY.includes(x.status)) return null;
  if (typeof x.nacteno !== 'string' || !PD_STAV_NACTENO_TVAR.test(x.nacteno) || isNaN(Date.parse(x.nacteno))) return null;
  return { status: x.status, nacteno: x.nacteno };
}
/* Kontrola příchozí zakázky (třída K5-S1/K6-S1): objekt nebo cizí typ → 400,
 * ne 500. Obsah (kterému dealu stav patří) dosazuje server zvlášť. */
function pdStavKontrola(zak) {
  if (pdStavNorm(zak && zak.pdStav) === null)
    return { status: 400, chyba: 'Stav Pipedrive má neplatný tvar (jen { status, nacteno } ze serveru)' };
  return null;
}
/* Deal z API Pipedrive → stav z whitelistu, nebo '' (neznámý = nic se
 * nemění). Smazaný deal nese v API v2 `is_deleted`, v1 `status: deleted`. */
function pdStavZDealu(d) {
  if (!d || typeof d !== 'object') return '';
  if (d.is_deleted === true || d.deleted === true) return 'deleted';
  return PD_STAVY.includes(d.status) ? d.status : '';
}
/* Stav dealu zakázky pro filtr hromadného exportu (#504): '' bez dealu nebo bez známého stavu. */
function ctrlPdStavZakazky(zak) {
  if (!zak || !ctrlPdDealIdNorm(zak.pdDealId)) return '';      // stav bez platného dealu neplatí
  const s = pdStavNorm(zak.pdStav);
  return s ? s.status : '';
}
/* Text pro hlavičku a export: '' bez dealu nebo bez známého stavu. */
function pdStavText(zak) {
  if (!zak || !ctrlPdDealIdNorm(zak.pdDealId)) return '';
  const s = pdStavNorm(zak.pdStav);
  return s ? PD_STAV_TEXT[s.status] : '';
}
function pdStavNactenoText(zak) {
  if (!pdStavText(zak)) return '';
  return ctrlDenPraha(zak.pdStav.nacteno);
}

const ctrlZaokr = (x) => Math.round((+x || 0) * 100) / 100;
/* Podíly částek na celku v % na 2 místa se součtem PŘESNĚ 100 (#540, otázka 5):
 * metoda největšího zbytku nad setinami procenta — kdo po zaokrouhlení dolů
 * ztratil nejvíc, dostane setinu navíc. Částky se nemění. Celek 0 = samé
 * nuly; záporná částka (nečekaná) = obyčejné zaokrouhlení každé zvlášť. */
function ctrlPodilyNa100(castky, celkem) {
  const c = (castky || []).map(x => +x || 0);
  if (!celkem) return c.map(() => 0);
  if (c.some(x => x < 0) || celkem < 0) return c.map(x => ctrlZaokr(x / celkem * 100));
  const syrove = c.map(x => x / celkem * 10000);
  const dolu = syrove.map(x => Math.floor(x + 1e-9));
  let zbyva = 10000 - dolu.reduce((a, x) => a + x, 0);
  syrove.map((x, i) => ({ i, zb: x - dolu[i] })).sort((a, b) => (b.zb - a.zb) || (a.i - b.i))
    .forEach(o => { if (zbyva > 0) { dolu[o.i]++; zbyva--; } });
  return dolu.map(x => x / 100);
}
const CTRL_RADKY_HLAVICKA = ['Číslo nabídky', 'Název akce', 'Zákazník', 'IČO', 'Datum varianty', 'Zamčeno', 'Zamkl',
  'Řada', 'Model výpočtu', 'Verze ceníku', 'Otisk ceníku', 'Verze mapování', 'Pipedrive deal',
  'Stav Pipedrive', 'Stav Pipedrive načten',
  'Řídící varianta', 'Výsledek', 'Objednáno dodatečně',
  'Oblast', 'Sekce kalkulace', 'Řádek', 'Klíč', 'Skupina (id)', 'Skupina', 'Položka v ManVysl',
  'Účet Helios nyní', 'Účet Helios budoucí', 'Typ nákladu', 'Chování', 'V základní ceně', 'Ruční / vlastní',
  'Zařazeno', 'Množství', 'Jednotka ceny', 'Jednotková nákladová cena (Kč)', 'Náklad celkem (Kč)',
  'Prodejní cena před slevou a zaokrouhlením (Kč)',
  /* #561 (verze 6): ruční cena položky — zdroj a odchylka od ceníku. */
  'Zdroj ceny', 'Odchylka od ceníku za jednotku (Kč)', 'Odchylka od ceníku (%)', 'Odchylka od ceníku celkem (Kč)'];
const CTRL_TYP_TEXT = { primy: 'přímý', neprimy: 'nepřímý' };
const CTRL_CHOVANI_TEXT = { variabilni: 'variabilní', fixni: 'fixní' };

/* Sloupec „V základní ceně" (dnes ano / příplatek – volba). Jedno místo pro
 * text: rozhodnutí J. V. o sloupci „V nabídce" u příplatků (ano – v ceně /
 * ano – jako možnost / ne – netištěno, návrh 21. 10. 2026) se doplní sem
 * a do Kapitol, až padne — dávka C3 ho záměrně NEDĚLÁ. */
const CTRL_LIST_PRIPLATKY = 'Příplatky – volby';
function ctrlVZakladuText(r) { return r.vZakladu ? 'ano' : 'ne (příplatek – volba)'; }

/* Tři listy: Řádky (jeden řádek kalkulace), Kapitoly (varianta × skupina
 * a souhrn zakázky) a Popis (verze struktury, kdo a kdy, číselník).
 *
 * C3 (21. 10. 2026): `exp` smí být i POLE exportů — hromadný export za
 * období skládá víc zakázek do jednoho sešitu se STEJNÝMI listy a sloupci
 * (controlling si je v Reportingu páruje jedním převodníkem). Hlavička zakázky jde
 * do každého řádku z jejího vlastního exportu. `opts.hromadny` = popis
 * výběru (období, oblast, řada, přeskočené) do listu Popis; bez něj je
 * výstup pro jednu variantu beze změny proti C2. */
function ctrlExportListy(exp, data, opts) {
  const o = opts || {};
  const exps = Array.isArray(exp) ? exp : [exp];
  const P = ctrlPlatne(data);
  const sk = {}; P.skupiny.forEach(s => { sk[s.id] = s; });
  const radky = [CTRL_RADKY_HLAVICKA.slice()];
  /* C5: příplatky-volby (mimo cenu nabídky) zvlášť, se stejnými sloupci. */
  const priplatky = [CTRL_RADKY_HLAVICKA.slice()];
  const kap = [['Číslo nabídky', 'Oblast', 'Skupina (id)', 'Skupina', 'Položka v ManVysl', 'Účet Helios nyní',
    'Účet Helios budoucí', 'Typ nákladu', 'Chování', 'Náklad základní ceny (Kč)', 'Podíl na nákladu (%)',
    'Prodejní cena (Kč)', 'Náklad příplatků – volby (Kč)']];
  const souhrn = [['Souhrn zakázky', 'Oblast', 'Náklad základní ceny (Kč)', 'Cena před slevou (Kč)', 'Sleva (%)', 'Sleva (Kč)',
    'Zaokrouhlení (Kč)', 'Cena nabídky bez DPH (Kč)', 'Marže (Kč)', 'Marže (%)']];
  exps.forEach(e => {
    const h = e.hlavicka;
    const cisloStrany = {}; e.strany.forEach(s => { cisloStrany[s.oblast] = s.cislo; });
    e.radky.forEach(r => {
      const s = sk[r.skupina] || { nazev: r.skupina, manVysl: '', ucetNyni: [], ucetBudouci: [], typ: '', chovani: '' };
      const pop = ctrlPopisKlice(r.klic);
      (r.vZakladu || r.objednano ? radky : priplatky).push([cisloStrany[r.oblast] || '', h.nazevAkce, h.zakaznik, h.ico, h.datum, h.zamceno, h.zamkl,
        h.rada, h.model, h.cenikVerze, h.cenikOtisk, h.verzeMapovani, h.pipedrive,
        h.pdStav || '', h.pdStavNacteno || '',
        h.ridici ? 'ano' : 'ne', h.zmrazeno ? 'zmrazený' : 'přepočtený', r.objednano ? 'ano' : 'ne',
        r.oblast.toUpperCase(), r.sekce, r.nazev, r.klic, r.skupina, s.nazev, s.manVysl || '',
        (s.ucetNyni || []).join(', '), (s.ucetBudouci || []).join(', '), CTRL_TYP_TEXT[s.typ] || '', CTRL_CHOVANI_TEXT[s.chovani] || '',
        ctrlVZakladuText(r), r.vlastni ? 'ano' : 'ne', r.zarazeno ? 'ano' : 'ne (náhradní skupina)',
        ctrlZaokr(r.mnozstvi), pop.jednotka, ctrlZaokr(r.cena), ctrlZaokr(r.naklad), ctrlZaokr(r.prodej),
        r.rucni ? r.rucni.zdroj : 'ceník',
        r.rucni && r.rucni.odchylka != null ? ctrlZaokr(r.rucni.odchylka) : '',
        r.rucni && r.rucni.pct != null ? ctrlZaokr(r.rucni.pct) : '',
        r.rucni && r.rucni.odchylka != null ? ctrlZaokr(r.rucni.odchylka * (+r.mnozstvi || 0)) : '']);
    });
    e.strany.forEach(st => {
      const zaklad = e.radky.filter(r => r.oblast === st.oblast && r.vZakladu);
      const prip = e.radky.filter(r => r.oblast === st.oblast && !r.vZakladu);
      const celkem = zaklad.reduce((a, r) => a + r.naklad, 0);
      const kapSt = ctrlKapitoly(zaklad.concat(prip), { data });
      const nZ = kapSt.map(k => zaklad.filter(r => r.skupina === k.skupina).reduce((a, r) => a + r.naklad, 0));
      const podily = ctrlPodilyNa100(nZ, celkem);                       // #540: součet přesně 100 %
      kapSt.forEach((k, i) => {
        const s = sk[k.skupina] || { manVysl: '', ucetNyni: [], ucetBudouci: [] };
        const pZ = zaklad.filter(r => r.skupina === k.skupina).reduce((a, r) => a + r.prodej, 0);
        const nP = prip.filter(r => r.skupina === k.skupina).reduce((a, r) => a + r.naklad, 0);
        kap.push([st.cislo, st.oblast.toUpperCase(), k.skupina, k.nazev, s.manVysl || '', (s.ucetNyni || []).join(', '),
          (s.ucetBudouci || []).join(', '), CTRL_TYP_TEXT[s.typ] || '', CTRL_CHOVANI_TEXT[s.chovani] || '',
          ctrlZaokr(nZ[i]), podily[i], ctrlZaokr(pZ), ctrlZaokr(nP)]);
      });
      const c = st.cena || {};
      const cena = +c.cena || 0;
      /* #540 (otázka 4): u OCK zaokrouhluje jádro základ nahoru na tisíce dřív,
       * než ho vidí cena nabídky (engine.js, CEIL(zakladCena, 1000)) — rozdíl
       * jde do sloupce Zaokrouhlení vedle obchodního zaokrouhlení nabídky. */
      const zaokrZaklad = st.oblast === 'ock' ? (+st.zaokrZakladu || 0) : 0;
      /* K37-N3 (kolo 37, 2. 11. 2026): CEIL se počítal dvakrát. `c.zaklad`
       * (cenaNabidkyOck) je už PO zaokrouhlení na tisíce a sloupec
       * Zaokrouhlení ho nese podruhé, takže řádek nesplňoval
       * Cena před slevou − Sleva + Zaokrouhlení = Cena nabídky (rozdíl přesně
       * CEIL). Sloupec Zaokrouhlení zůstává podle rozhodnutí J. V. (#540 bod 4:
       * obchodní zaokrouhlení + CEIL); „Cena před slevou" je proto cena PŘED
       * CEIL — tedy součet prodejních cen řádků. Sleva (Kč) se dál počítá
       * ze základu po CEIL, jako v nabídce. */
      const predSlevou = (+c.zaklad || 0) - zaokrZaklad;
      souhrn.push([st.cislo, st.oblast.toUpperCase(), ctrlZaokr(st.naklad), ctrlZaokr(predSlevou), ctrlZaokr((+c.slevaPct || 0) * 100),
        ctrlZaokr(c.slevaKc), ctrlZaokr((+c.zaokrKc || 0) + zaokrZaklad), ctrlZaokr(cena), ctrlZaokr(cena - st.naklad),
        cena ? ctrlZaokr((cena - st.naklad) / cena * 100) : 0]);
    });
  });
  kap.push([]);
  souhrn.forEach(r => kap.push(r));
  const prvni = exps[0] || { hlavicka: {} };
  const hr = o.hromadny || null;
  const zmrazenych = exps.filter(e => e.hlavicka.zmrazeno).length;
  const popis = [['Údaj', 'Hodnota'],
    ['Export předkalkulace', hr ? 'Kalkulátor Next Gen — Nastavení → Controlling (hromadně za období)'
      : 'Kalkulátor Next Gen — Nastavení → Controlling'],
    ['Verze struktury souboru', CTRL_EXPORT_VERZE],
    ['Změna struktury', CTRL_EXPORT_ZMENA],
    ['Exportováno', hr ? String(o.kdy || prvni.kdy || '') : prvni.kdy],
    ['Exportoval', hr ? String(o.kdo || prvni.kdo || '') : prvni.kdo],
    ['Verze aplikace', hr ? String(o.build || prvni.build || '') : prvni.build],
    ['Verze mapování', hr ? (o.verzeMapovani != null ? String(o.verzeMapovani) : 'výchozí') : prvni.hlavicka.verzeMapovani]];
  if (hr) {
    popis.push([hr.podle === 'prodej' ? 'Období prodeje (Prodáno)' : 'Období zamčení (odeslání)',
      hr.vse ? 'celá databáze — bez omezení obdobím' : String(hr.od) + ' – ' + String(hr.do)]);
    popis.push(['Oblast', { ock: 'jen OCK', proj: 'jen PROJ' }[hr.oblast] || 'OCK i PROJ']);
    popis.push(['Číselná řada', { cr: 'jen ČR', zahr: 'jen zahraničí' }[hr.rada] || 'ČR i zahraničí']);
    /* #504: filtr stavu Pipedrive — poslední známý stav, při exportu se z Pipedrive nedotahuje. */
    popis.push(['Stav Pipedrive', (CTRL_FILTR_PD_TEXT[hr.pd] || 'Všechny')
      + ' (poslední známý stav v kalkulátoru, při exportu se z Pipedrive nedotahuje)']);
    if (hr.pd && hr.pd !== 'vse') {
      const vy = hr.vyrazenoPd || {};
      popis.push(['Vyřazeno filtrem stavu — jiný stav', +vy.jiny || 0]);
      popis.push(['Vyřazeno filtrem stavu — bez stavu (bez dealu nebo stav neznámý)', +vy.bez || 0]);
    }
    popis.push(['Zakázek v exportu', exps.length]);
    popis.push(['Výsledek', zmrazenych === exps.length ? 'u všech zmrazený při prvním tisku nabídky'
      : 'zmrazený u ' + zmrazenych + ', u ' + (exps.length - zmrazenych)
        + ' zámek bez zmrazeného výsledku (nabídka před 15. 9. 2026) — přepočteno dnešním výpočtem']);
  } else {
    popis.push(['Výsledek', prvni.hlavicka.zmrazeno ? 'zmrazený při prvním tisku nabídky'
      : 'zámek bez zmrazeného výsledku (nabídka před 15. 9. 2026) — přepočteno dnešním výpočtem']);
  }
  popis.push(['Částky', 'Kč bez DPH (i u zahraniční řady); prodejní cena řádku je před slevou a zaokrouhlením']);
  popis.push(['Zaokrouhlení (Kč)', 'v souhrnu Kapitol: u OCK zaokrouhlení základní ceny nahoru na tisíce + obchodní zaokrouhlení nabídky, u PROJ obchodní zaokrouhlení']);
  popis.push(['Podíl na nákladu (%)', 'zaokrouhleno na 2 místa a dorovnáno na součet 100 % (největší zbytek); částky jsou přesné']);
  /* #505: varianty orazítkované online před v22.10.6 verzi ceníku nenesou — zpětně se nedoplňuje. */
  if (exps.some(e => e.hlavicka && e.hlavicka.cenikVerze === ''))
    popis.push(['Verze ceníku', 'prázdná = neznámá (varianta orazítkovaná v online režimu před opravou #505 ve v22.10.6); ceník doloží Otisk ceníku']);
  popis.push(['List Řádky', 'náklady v ceně nabídky a příplatky, které zákazník dodatečně objednal (sloupec Objednáno dodatečně = ano); bez nich součet sloupce Náklad celkem = náklad základní ceny nabídky']);
  const prodane = exps.filter(e => e.hlavicka.datumProdeje);
  if (!hr && prodane.length) popis.push([prodane[0].hlavicka.prodejZdroj === 'objednane' ? 'Datum prodeje (objednané příplatky)'
    : 'Datum prodeje (Prodáno)', prodane[0].hlavicka.datumProdeje]);
  if (!hr && prvni.hlavicka && prvni.hlavicka.cenaDilaSod != null) popis.push(['Cena díla dle SoD (Kč bez DPH)', ctrlZaokr(prvni.hlavicka.cenaDilaSod)]);
  if (!hr && prvni.hlavicka && prvni.hlavicka.objZmenenoPoSod) popis.push(['Objednané změněny po tisku SoD', prvni.hlavicka.objZmenenoPoSod]);
  /* VS-E5 (#595, R5/R19): víc šachet — řádky a kapitoly jsou součtem šachet × ks. */
  if (!hr && prvni.hlavicka && prvni.hlavicka.sachty)
    popis.push(['Šachty v nabídce (OCK)', prvni.hlavicka.sachty + ' — řádky a kapitoly jsou součtem šachet × ks']);
  /* VZ-E6 (#606): víc zákazníků — řádek za zakázku nese řídícího (po prodeji vítěze). */
  if (!hr && prvni.hlavicka && prvni.hlavicka.zakaznici)
    popis.push(['Zákazníci zakázky', prvni.hlavicka.zakaznici + ' — export je za zakázku jednou, Zákazník = řídící zákazník (po prodeji vítěz)']);
  if (hr) popis.push(['Zakázek s datem prodeje (Prodáno, u starších objednané příplatky)', prodane.length]);
  popis.push(['List ' + CTRL_LIST_PRIPLATKY, 'příplatky nabídnuté jako volba (mimo cenu nabídky), stejné sloupce jako Řádky']);
  popis.push([]);
  popis.push(['Skupina (id)', 'Skupina', 'Položka v ManVysl', 'Účet Helios nyní', 'Účet Helios budoucí', 'Typ nákladu', 'Chování', 'Oblast']);
  P.skupiny.forEach(s => popis.push([s.id, s.nazev, s.manVysl || '', (s.ucetNyni || []).join(', '), (s.ucetBudouci || []).join(', '),
    CTRL_TYP_TEXT[s.typ] || '', CTRL_CHOVANI_TEXT[s.chovani] || '', s.oblast]));
  if (hr) {
    popis.push([]);
    popis.push(['Zakázky v exportu', 'Název akce', 'Zákazník', 'Zamčeno', 'Řada', 'Oblast', 'Výsledek', 'Datum prodeje',
      'Cena díla dle SoD (Kč bez DPH)', 'Objednané změněny po tisku SoD']);
    /* VS-E5: sloupec Šachty (OCK) jen tehdy, má-li víc šachet aspoň jedna zakázka exportu. */
    const vsSl = exps.some(e => e.hlavicka.sachty);
    if (vsSl) popis[popis.length - 1].push('Šachty v nabídce (OCK)');
    /* VZ-E6: sloupec Zákazníci jen tehdy, má-li víc zákazníků aspoň jedna zakázka exportu. */
    const vzSl = exps.some(e => e.hlavicka.zakaznici);
    if (vzSl) popis[popis.length - 1].push('Zákazníci zakázky');
    exps.forEach(e => popis.push([e.strany.map(s => s.cislo).join(' + '), e.hlavicka.nazevAkce, e.hlavicka.zakaznik,
      e.hlavicka.zamceno, e.hlavicka.rada, e.strany.map(s => s.oblast.toUpperCase()).join(' + '),
      e.hlavicka.zmrazeno ? 'zmrazený' : 'přepočtený', e.hlavicka.datumProdeje || '',
      e.hlavicka.cenaDilaSod != null ? ctrlZaokr(e.hlavicka.cenaDilaSod) : '', e.hlavicka.objZmenenoPoSod || '']
      .concat(vsSl ? [e.hlavicka.sachty || ''] : []).concat(vzSl ? [e.hlavicka.zakaznici || ''] : [])));
    const presk = Array.isArray(hr.preskoceno) ? hr.preskoceno : [];
    if (presk.length) {
      popis.push([]);
      popis.push(['Přeskočeno', 'Důvod']);
      presk.forEach(p => popis.push([String(p.cislo || p.soubor || ''), String(p.duvod || '')]));
    }
  }
  return [{ nazev: 'Řádky', rows: radky }, { nazev: CTRL_LIST_PRIPLATKY, rows: priplatky },
    { nazev: 'Kapitoly', rows: kap }, { nazev: 'Popis', rows: popis }];
}

/* CSV = list Řádky (Excel v češtině: středník, desetinná čárka, UTF-8 s BOM).
 * Čísla (i záporná) bez uvozovek. Texty s ochranou proti vzorcům PŘÍSNĚJŠÍ
 * než csvBunka (format.js): apostrof dostane každý text začínající =, +, -,
 * @, tabulátorem nebo CR — i „+ 1+1" a „-<TAB>X" (K5-K1, O13), protože sem
 * jdou texty obchodníka (název akce, zákazník, vlastní řádky). Od K37-I5
 * má csvBunka totéž pravidlo (do té doby nechávala „- položka" bez apostrofu). Vlastní
 * funkce bez závislosti na format.js — záložní cesta bez ochrany (K5-K3)
 * tím odpadla. */
function ctrlCsvBunka(x) {
  if (typeof x === 'number') return String(x).replace('.', ',');
  let s = String(x == null ? '' : x);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
/* `list` (nepovinné) = název listu; výchozí Řádky (jen náklady v ceně
 * nabídky, C5). Příplatky-volby jdou stejně: list CTRL_LIST_PRIPLATKY. */
function ctrlExportCsv(exp, data, opts, list) {
  const listy = ctrlExportListy(exp, data, opts);
  const rows = (listy.find(l => l.nazev === (list || 'Řádky')) || listy[0]).rows;
  return '﻿' + rows.map(r => r.map(ctrlCsvBunka).join(';')).join('\r\n') + '\r\n';
}

/* ---------- export / import mapování (tvar tabulky controllingu) ---------- */
const CTRL_MAPA_HLAVICKA = ['Klíč', 'Popis', 'Oblast', 'Sekce ceníku', 'Jednotka', 'Skupina (id)', 'Skupina',
  'Položka v ManVysl', 'Účet Helios nyní', 'Účet Helios budoucí'];
function ctrlMapaListy(data, katalogNazvy) {
  const P = ctrlPlatne(data);
  const sk = {}; P.skupiny.forEach(s => { sk[s.id] = s; });
  const klice = Object.keys(P.mapa).sort();
  const rows = [CTRL_MAPA_HLAVICKA.slice()].concat(klice.map(k => {
    const p = ctrlPopisKlice(k, katalogNazvy);
    const g = P.mapa[k];
    const s = sk[g] || {};
    return [k, p.nazev, p.oblast.toUpperCase(), p.sekce, p.jednotka, g, g === CTRL_NENI_NAKLAD ? 'není náklad' : (s.nazev || ''),
      s.manVysl || '', (s.ucetNyni || []).join(', '), (s.ucetBudouci || []).join(', ')];
  }));
  const skupiny = [['Skupina (id)', 'Skupina', 'Položka v ManVysl', 'Účet Helios nyní', 'Účet Helios budoucí', 'Typ nákladu', 'Chování', 'Oblast']]
    .concat(P.skupiny.map(s => [s.id, s.nazev, s.manVysl || '', (s.ucetNyni || []).join(', '), (s.ucetBudouci || []).join(', '),
      s.typ, s.chovani, s.oblast]));
  return [{ nazev: 'Mapování', rows }, { nazev: 'Skupiny', rows: skupiny }];
}
/* Import ze sešitu: list „Mapování" (sloupce Klíč a Skupina (id)) a volitelně
 * „Skupiny" (účty a názvy). Nic nezapisuje — vrací nová data a seznam změn
 * k náhledu; uloží je až správce tlačítkem Uložit. Neznámá skupina nebo
 * vadný řádek se nepřevezme a vrátí se v `chyby`. */
function ctrlImportZListu(sheets, data) {
  const P = ctrlPlatne(data);
  const nova = { skupiny: ctrlKopie(P.skupiny), mapa: Object.assign({}, P.mapa) };
  const chyby = [], zmeny = [];
  const list = (jm) => (sheets || []).find(s => s && String(s.nazev || s.name || '').trim().toLowerCase() === jm);
  const sloupec = (rows, nazev) => (rows && rows[0] ? rows[0].map(x => String(x == null ? '' : x).trim()).indexOf(nazev) : -1);
  const ls = list('skupiny');
  if (ls && Array.isArray(ls.rows)) {
    const iId = sloupec(ls.rows, 'Skupina (id)'), iN = sloupec(ls.rows, 'Skupina'), iM = sloupec(ls.rows, 'Položka v ManVysl');
    const iUn = sloupec(ls.rows, 'Účet Helios nyní'), iUb = sloupec(ls.rows, 'Účet Helios budoucí');
    const ucty = (x) => String(x == null ? '' : x).split(/[,;\s]+/).map(u => u.trim()).filter(Boolean);
    ls.rows.slice(1).forEach((r, i) => {
      const id = String((r || [])[iId] == null ? '' : r[iId]).trim();
      if (!id) return;
      const s = nova.skupiny.find(x => x.id === id);
      if (!s) { chyby.push('Skupiny, řádek ' + (i + 2) + ': skupina „' + id.slice(0, 40) + '" v číselníku není — přidejte ji v aplikaci.'); return; }
      const pred = JSON.stringify(s);
      if (iN >= 0 && String(r[iN] || '').trim()) s.nazev = String(r[iN]).trim();
      if (iM >= 0) s.manVysl = String(r[iM] == null ? '' : r[iM]).trim();
      if (iUn >= 0) s.ucetNyni = ucty(r[iUn]);
      if (iUb >= 0) s.ucetBudouci = ucty(r[iUb]);
      if (JSON.stringify(s) !== pred) zmeny.push({ druh: 'skupina', klic: id, z: JSON.parse(pred).nazev, na: s.nazev });
    });
  }
  const lm = list('mapování') || list('mapovani');
  if (!lm || !Array.isArray(lm.rows)) chyby.push('V sešitu chybí list „Mapování".');
  else {
    const iK = sloupec(lm.rows, 'Klíč'), iS = sloupec(lm.rows, 'Skupina (id)');
    if (iK < 0 || iS < 0) chyby.push('List „Mapování" nemá sloupce „Klíč" a „Skupina (id)".');
    else {
      const ids = new Set(nova.skupiny.map(s => s.id));
      lm.rows.slice(1).forEach((r, i) => {
        const k = String((r || [])[iK] == null ? '' : r[iK]).trim();
        const g = String((r || [])[iS] == null ? '' : r[iS]).trim();
        if (!k) return;
        if (CTRL_ZAKAZANE_KLICE.includes(k) || !CTRL_KLIC_TVAR.test(k)) { chyby.push('Mapování, řádek ' + (i + 2) + ': klíč „' + k.slice(0, 40) + '" není v povoleném tvaru.'); return; }
        if (g !== CTRL_NENI_NAKLAD && !ids.has(g)) { chyby.push('Mapování, řádek ' + (i + 2) + ': skupina „' + g.slice(0, 40) + '" v číselníku není.'); return; }
        if (nova.mapa[k] !== g) { zmeny.push({ druh: 'mapa', klic: k, z: nova.mapa[k] || '', na: g }); nova.mapa[k] = g; }
      });
    }
  }
  return { data: nova, zmeny, chyby };
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = { CTRL_ROLE, ctrlSmiRole, ctrlCisloZakaznika, CTRL_NENI_NAKLAD, CTRL_NEZARAZENO, CTRL_TYPY, CTRL_CHOVANI, CTRL_OBLASTI,
    CTRL_SKUPINY_VYCHOZI, CTRL_MAPA_VYCHOZI, CTRL_MEZE, CTRL_NAZEV_ATYP_PRIRAZKA,
    ctrlVychozi, ctrlZakazniciText, ctrlKliceCeniku, ctrlPlatne, ctrlKlicRadku, ctrlSkupinaKlice, ctrlRozvrhOck, ctrlRozvrhProj,
    ctrlKapitoly, ctrlNezarazene, ctrlKliceKatalogu, ctrlBajty, ctrlDataKontrola, ctrlBezeZmeny,
    ctrlDbNovaVerze, ctrlDbOciste,
    ctrlOdchylky, CTRL_PSEUDO_POPIS, ctrlPopisKlice, ctrlKatalogNazvy, CTRL_EXPORT_VERZE, CTRL_EXPORT_ZMENA, ctrlExportVarianty, ctrlProdej, ctrlCenaDilaSod, ctrlPodilyNa100,
    CTRL_RADKY_HLAVICKA, CTRL_LIST_PRIPLATKY, ctrlExportListy, ctrlCsvBunka, ctrlExportCsv, ctrlVZakladuText, ctrlHromadnyVarianta,
    CTRL_PD_ID_MAX, ctrlPdDealIdNorm, ctrlPdDealKontrola, ctrlPdDealSmiMenit,
    PD_STAVY, PD_STAV_TEXT, pdStavNorm, pdStavKontrola, pdStavZDealu, pdStavText, pdStavNactenoText,
    CTRL_HROMADNY, CTRL_CELA_DB, ctrlHromadnyDotaz, ctrlHromadnyObdobiText, CTRL_FILTR_PD, CTRL_FILTR_PD_TEXT, ctrlPdStavZakazky, ctrlDatumPlatne, ctrlDenPraha, ctrlHromadnyFiltr, ctrlHromadnyKandidati, ctrlHromadnyZakazka, ctrlProtokolPridej,
    ctrlRejstrikDny, ctrlHromadnyZa, CTRL_EXPORT_ID, ctrlProtokolNavaz, ctrlProtokolDavka, ctrlHromadnyStahni, ctrlHromadnyChybaText, CTRL_MAPA_HLAVICKA, ctrlMapaListy, ctrlImportZListu };
