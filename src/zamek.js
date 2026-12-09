/* ============================================================
 * ZÁMEK VYTIŠTĚNÉ NABÍDKY (#34) + ČÍSLOVÁNÍ VARIANT (#17)
 *
 * Pravidlo z provozu: vytištěná cenová nabídka je vnímaná jako ODESLANÁ.
 * Odeslaná nabídka se už needituje – co zákazník dostal na papíře, musí
 * v systému zůstat doslova. Proto se varianta v okamžiku tisku uzamkne
 * a běžný uživatel do ní už nezasáhne; pokračuje se KLONEM, tedy novou
 * variantou uvnitř téže zakázky.
 *
 * Číslování variant je ploché: původní varianta nese holé číslo zakázky,
 * další varianty příponu podle pořadí — druhá .2, třetí .3 … (#320, 22. 9.
 * 2026; do té doby dostal první klon .1, viz „Jedno číslo varianty" níž).
 * Přípony se nevnořují, jen rostou. Nejvyšší přidělené číslo si zakázka
 * pamatuje (zak.priponaMax), takže ani po smazání varianty se číslo
 * nepoužije podruhé: číslo, které už jednou odešlo na papíře, nesmí patřit
 * jiné nabídce.
 *
 * Tenhle soubor je čistý model – žádné DOM, žádné globální UI stavy.
 * Blokování editace řeší ui/zamek_ui.js, který se ptá jen na
 * variantaEditovatelna().
 * ============================================================ */

/* Které dokumenty zámek ARMUJÍ. Zamykají jen dokumenty, které jdou
 * zákazníkovi – cenová nabídka OCK a PROJ, ať už do Wordu, nebo do tisku.
 * Interní podklady (krycí listy, technická specifikace, náhled podkladů,
 * porovnání variant) se tisknou i mnohokrát během přípravy a zamknout
 * kvůli nim rozpracovanou variantu by práci jen zablokovalo. */
const ZAMEK_DOKUMENTY = {
  nabidka:         { zamyka: true,  popis: 'Cenová nabídka OCK (Word)' },
  nabidkaTisk:     { zamyka: true,  popis: 'Cenová nabídka OCK (tisk)' },
  nabidkaProj:     { zamyka: true,  popis: 'Cenová nabídka PROJ (Word)' },
  nabidkaProjTisk: { zamyka: true,  popis: 'Cenová nabídka PROJ (tisk)' },
  /* Smlouvy (#143). SoD jde zákazníkovi a podepisuje se — varianta, ze které
   * vznikla, se zamyká úplně stejně jako u odeslané nabídky. Plná moc je
   * administrativa (archiv stavebního úřadu), kalkulaci nijak nezmrazuje. */
  sod:             { zamyka: true,  popis: 'Smlouva o dílo — realizace (Word)' },
  sodProj:         { zamyka: true,  popis: 'Smlouva o dílo — projekční práce (Word)' },
  plnaMoc:         { zamyka: false, popis: 'Plná moc (Word)' },
  podklady:        { zamyka: false, popis: 'Náhled podkladů' },
  kryci:           { zamyka: false, popis: 'Krycí list zakázky OCK' },
  kryciProj:       { zamyka: false, popis: 'Krycí list zakázky PROJ' },
  techspec:        { zamyka: false, popis: 'Technická specifikace' },
  porovnani:       { zamyka: false, popis: 'Porovnání variant' },
};

function dokumentZamyka(typ) {
  const d = ZAMEK_DOKUMENTY[typ];
  return !!(d && d.zamyka);
}

function dokumentPopis(typ) {
  const d = ZAMEK_DOKUMENTY[typ];
  return d ? d.popis : String(typ || '');
}

/* ---------- číslování variant ---------------------------------------- */

/* JEDNO ČÍSLO VARIANTY — ČÍSLO Z PAPÍRU (#320, rozhodnutí J. V. 22. 9. 2026:
 * „platí číslo na papíře, nové klony dostanou příponu shodnou s pořadím
 * a odeslaným nabídkám zůstane číslo, se kterým odešly").
 *
 * Do 22. 9. 2026 měla varianta DVĚ čísla. Dokumenty (nabídky, krycí listy)
 * číslovaly podle POŘADÍ v zakázce — druhá varianta .2 (zadání 19. 8. 2026) —
 * kdežto zámek, seznamy, hlášky i serverová pojistka B56 podle PŘÍPONY, kterou
 * první klon dostal .1. Změřeno: druhá varianta odešla zákazníkovi jako
 * 0555.2, v zámku stálo 0555.1. A číslo podle pořadí se navíc posouvalo:
 * po smazání dřívější varianty dotisk téže odeslané nabídky nesl jiné číslo.
 *
 * Teď je číslo jedno — přípona — a dokumenty ho berou odsud taky
 * (cisloSVariantou v zakazka.js). Zakázky uložené dřív se při načtení JEDNOU
 * přečíslují podle pořadí (zajistiZamek, značka zak.priponySchema), tedy na
 * přesně to číslo, které jim dosud tiskly dokumenty. Od té chvíle se číslo
 * nemění ani po smazání jiné varianty.
 *
 * Mez, kterou nic nezavře: nabídka odeslaná PŘED touto změnou, u níž se
 * mezitím smazala dřívější varianta, na papíře nese jiné číslo, než jaké jí
 * dávalo pořadí v okamžiku migrace. Kolik variant tehdy existovalo, se
 * nikde nezapisovalo — zůstává jí číslo, které aplikace ukazovala naposledy. */
const PRIPONY_SCHEMA = 2;

function variantaPripona(v) {
  const p = v && v.pripona;
  return (typeof p === 'number' && isFinite(p) && p > 0) ? Math.floor(p) : 0;
}

/* Přípona varianty v zakázce. Varianta, která příponu ještě nemá (zakázka
 * sestavená v kódu mimo importZakazka), dostane tutéž, jakou by jí dala
 * migrace: podle pořadí. */
function variantaPriponaVZakazce(zak, v) {
  if (v && typeof v.pripona === 'number') return variantaPripona(v);
  const i = ((zak && zak.varianty) || []).findIndex(x => x === v || (x && v && x.id === v.id));
  return i > 0 ? i + 1 : 0;
}

/* Příští přípona: podle pořadí (druhá varianta .2), ale nikdy číslo, které
 * už v zakázce padlo — po smazání varianty se tedy pokračuje nad maximem. */
function dalsiPriponaVarianty(zak) {
  let max = (zak && typeof zak.priponaMax === 'number' && isFinite(zak.priponaMax))
    ? Math.floor(zak.priponaMax) : 0;
  const varianty = (zak && zak.varianty) || [];
  varianty.forEach(v => {
    const p = variantaPriponaVZakazce(zak, v);
    if (p > max) max = p;
  });
  return Math.max(max + 1, varianty.length + 1);
}

/* Číslo nabídky konkrétní varianty = číslo na papíře. Bez přípony vrací
 * HOLÉ číslo zakázky. Tutéž příponu tisknou dokumenty (cisloSVariantou). */
function variantaCislo(zak, v) {
  return variantaCisloZ(zak, v, zak && zak.cislo);
}
/* Totéž nad zadaným základem čísla (K58-N1: základ PROJ). */
function variantaCisloZ(zak, v, zakladCisla) {
  const zaklad = String(zakladCisla || '');
  const p = variantaPriponaVZakazce(zak, v);
  const c = p ? zaklad.replace(/\s+$/, '') + '.' + p : zaklad;
  /* VZ-E2 (#601): v pohledu dalšího zákazníka číslo s písmenem (…9940.2-B). */
  return (typeof vzPismenoPohledu === 'function' && vzPismenoPohledu(zak)) ? vzCisloSPismenem(c, vzPismenoPohledu(zak)) : c;
}

/* ČÍSLO ZÁMKU PODLE DOKUMENTU (K58-N1, J. V. 25. 11. 2026). Zámek nabídky
 * PROJ a SoD projekce nese číslo z PAPÍRU PROJ — základ projCisloNabidky
 * (číslo OCK, je-li vyplněné, jinak číslo hlavičky PROJ) s příponou varianty,
 * jako nabidka_proj.js. Do K58-N1 bral variantaCislo i PROJ: kalkulace PROJ
 * z webhooku (OCK jen předloha „2026 - OPR - CN - “) tak zamkla předlohu
 * a CRM (poznámka, název Wordu) neslo ji. Kombinovaná zakázka s číslem OCK
 * vyjde beze změny. Objednávka PROJ nezamyká. */
const ZAMEK_TYPY_PROJ = ['nabidkaProj', 'nabidkaProjTisk', 'sodProj'];
function zamekCisloPapir(zak, v, typ) {
  if (ZAMEK_TYPY_PROJ.indexOf(typ) >= 0 && typeof projCisloNabidky === 'function')
    return variantaCisloZ(zak, v, projCisloNabidky(zak));
  return variantaCislo(zak, v);
}
/* ČÍSLO VARIANTY V DIALOZÍCH (#825, K70-B1; rodina K58-N1 / #772). Dialogy
 * Prodáno, Odemčení prodeje a Odemknutí odeslané nabídky braly variantaCislo
 * (číslo OCK) — u zakázky jen PROJ tak ukazovaly předlohu „2026 - OPR - CN - “.
 * Číslo se bere stejně jako v liště odeslané nabídky: číslo dokladu dalšího
 * zákazníka (VZ), jinak číslo z papíru podle dokumentu zámku (PROJ = číslo
 * PROJ), jinak variantaCislo. Jen text dialogu — data ani dokumenty se nemění. */
function variantaCisloDialog(zak, v) {
  const vz = typeof vzCisloDokladu === 'function' ? vzCisloDokladu(zak, v) : '';
  if (vz) return vz;
  const typ = v && v.zamek && v.zamek.zamceno ? v.zamek.typ : '';
  return (typ && zamekCisloPapir(zak, v, typ)) || variantaCislo(zak, v);
}
/* Sedí číslo uloženého zámku (cisloPapir) s údaji zakázky? Zámek PROJ
 * pořízený před K58-N1 (nebo starým klientem) nese číslo OCK (variantaCislo)
 * — toleruje se, nemigruje (J. V. 25. 11. 2026). Bez cisloPapir jen základ. */
function zamekCisloSedi(zak, v) {
  const z = (v && v.zamek) || {};
  const bylo = String(z.cislo || '');
  if (!bylo) return true;
  if (!z.cisloPapir) return zamekCisloZakladSedi(bylo, zak);
  if (bylo === zamekCisloPapir(zak, v, z.typ)) return true;
  return ZAMEK_TYPY_PROJ.indexOf(z.typ) >= 0 && bylo === variantaCislo(zak, v);
}
/* Číslo odeslané nabídky k zobrazení (CRM, lišta, razítko VZ): zámek PROJ
 * se starým číslem OCK ukáže číslo z papíru PROJ; jinak zamek.cislo. */
function zamekCisloZobraz(zak, v) {
  const z = (v && v.zamek) || {};
  const bylo = String(z.cislo || '');
  if (!bylo || ZAMEK_TYPY_PROJ.indexOf(z.typ) < 0) return bylo;
  const p = zamekCisloPapir(zak, v, z.typ);
  return (p && bylo !== p && bylo === variantaCislo(zak, v)) ? p : bylo;
}

/* Patří uložené číslo z odeslané nabídky k tomuto číslu zakázky? Pro zámky
 * pořízené před #320: ty v `zamek.cislo` nesou číslo z tehdejší přípony
 * (první klon .1), které se od čísla na papíře může lišit v příponě. Mění se
 * u nich proto jen ZÁKLAD — ten musí sedět; přípona je od migrace dána
 * pořadím, ve kterém dokumenty tiskly. */
function zamekCisloZakladSedi(cisloZamku, zak) {
  const bylo = String(cisloZamku || '');
  const zaklad = String((zak && zak.cislo) || '').replace(/\s+$/, '');
  if (bylo === zaklad || bylo === String((zak && zak.cislo) || '')) return true;
  /* VZ-E2 (#601): přípona zákazníka „-P" (…9940-B, …9940.2-B) základ nemění. */
  if (zaklad && bylo.startsWith(zaklad + '-') && /^[B-Z]$/.test(bylo.slice(zaklad.length + 1))) return true;
  /* #850: číslo z dealu nese písmeno za tečkou (….1.B, ….2.B). */
  return bylo.startsWith(zaklad + '.') && /^\d+([.-][B-Z])?$/.test(bylo.slice(zaklad.length + 1));
}

/* Klon = nová varianta uvnitř téže zakázky. Přebírá kompletní data
 * (hluboká kopie), ale nikdy ne zámek ani příznak řídící varianty –
 * čerstvý klon je rozpracovaná nabídka, ne odeslaná. */
function klonujVariantu(zak, id, opts) {
  opts = opts || {};
  if (!zak || !Array.isArray(zak.varianty) || !zak.varianty.length) return null;
  const zdroj = zak.varianty.find(v => v.id === id) || aktivniVarianta(zak);
  if (!zdroj) return null;

  const p = dalsiPriponaVarianty(zak);
  /* Název nese totéž číslo jako přípona (#320): „Varianta 3" = …555.3. */
  const kopie = novaVarianta(opts.nazev || ('Varianta ' + p),
                             JSON.parse(JSON.stringify(zdroj.data)));
  /* Id musí být v zakázce jedinečné i po načtení ze složky (B29, 9. 9. 2026). */
  if (typeof zakazkaUnikatniId === 'function') kopie.id = zakazkaUnikatniId(zak, kopie.id);
  kopie.zakaznik = zdroj.zakaznik || '';
  kopie.pozn = zdroj.pozn || '';
  kopie.pripona = p;
  kopie.ridici = false;
  kopie.zamek = null;
  /* Schválení slevy se do klonu nepřenáší (N44, 24. 9. 2026) — viz
   * slevaRozhodnutiZahod v zakazka.js. */
  if (typeof slevaRozhodnutiZahod === 'function') slevaRozhodnutiZahod(kopie.data);
  /* Dorevize R1 (#667): klon staré odeslané nabídky s cenou z nabídky
   * u statiky dostane záznam i pro statiku opláštění (zdroj je doklad). */
  if (typeof zakStatikaOplRucniDopln === 'function') zakStatikaOplRucniDopln(kopie.data);
  /* Klon je rozpracovaná varianta: zrušená volba světlíku „zajistí stavba"
   * se v něm převede na „bez" (#560). Zdroj (třeba odeslaná nabídka) zůstává. */
  if (typeof svetlikyStavbaNaBez === 'function' && kopie.data && kopie.data.ock) {
    svetlikyStavbaNaBez(kopie.data.ock.zadani);
    /* VS #570: klon nese i další šachty (ock.dalsi, celé) — totéž u nich. */
    if (Array.isArray(kopie.data.ock.dalsi))
      kopie.data.ock.dalsi.forEach(s => { if (s && s.zadani) svetlikyStavbaNaBez(s.zadani); });
  }
  /* VZ-E3 (V3): u zakázky s jedním zákazníkem klon nenese stopy víc
   * zákazníků v krycích listech (vlastník pole, čí je snímek, hodnoty
   * ostatních zákazníků) — zdroj může být doklad z doby víc zákazníků. */
  if (typeof vzRezim === 'function' && !vzRezim(zak) && typeof vzKlUklid === 'function')
    vzKlUklid({ varianty: [kopie] }, typeof vzRidiciId === 'function' ? vzRidiciId(zak) : 'z1');
  kopie.klonZ = zdroj.id;
  kopie.klonZCislo = variantaCislo(zak, zdroj);
  /* NOVÁ VARIANTA NESE DNEŠNÍ DATUM (nález D2, 15. 9. 2026). Klon vzniká
   * typicky proto, že se pokračuje po odeslané nabídce — datum založení
   * zakázky by na něm bylo staré o týdny. Zdrojová varianta ani hlavička
   * zakázky se nemění; historické varianty tím pádem zůstávají, jak byly. */
  kopie.datum = (typeof dnesIso === 'function')
    ? dnesIso() : new Date().toISOString().slice(0, 10);

  zak.varianty.push(kopie);
  zak.priponaMax = p;
  if (opts.aktivovat !== false) zak.aktivni = kopie.id;
  return kopie;
}

/* VÝSLEDEK VARIANTY — JEDINÉ MÍSTO, KDE SE ROZHODUJE (nálezy A1, D1).
 *
 * Odeslaná nabídka vydá svůj otisk; rozpracovaná se počítá. Kdo se ptá téhle
 * dvojice, nemůže na zamčené variantě omylem spustit dnešní jádro.
 *
 * Zamčená varianta BEZ otisku (vše, co odešlo před 15. 9. 2026) se počítá
 * dál jako dosud. Zpětně se otisk dopočítat nedá — to už by nebyl otisk, ale
 * dnešní výpočet s dnešní chybou. U těch nabídek tedy A1 zůstává a jedinou
 * cestou k aktuálním číslům je nová varianta, jak rozhodl J. V.
 *
 * Funkce NIC NEUKLÁDÁ a vrací hluboký klon: kdyby volající do výsledku sáhl
 * (a UI to dělá — dopisuje si do něj mezivýpočty), přepsal by otisk odeslané
 * nabídky. To je přesně ta třída chyby, kterou tenhle nález řeší. */
function vypocetZ(v, jekly) {
  const zmr = zamekVysledek(v);
  if (zmr && zmr.ock) return JSON.parse(JSON.stringify(zmr.ock));
  const d = (v && v.data) || {};
  if (!d.ock || !d.cenik) return null;
  /* VS #570: přes obal víc šachet — u jedné šachty vrací přímo vypocet(). */
  return (typeof vypocetOckDat === 'function') ? vypocetOckDat(d, jekly) : vypocet(d.ock.zadani, d.cenik, jekly, d.ock.fixes);
}

/* CO SE U ODESLANÉ NABÍDKY POČÍTÁ DNEŠNÍM JÁDREM (B130, audit 6. 10. 2026).
 * Zamčená varianta bez zmrazeného výsledku (odešla před 15. 9. 2026) nebo
 * s výsledkem jen jedné strany se dál počítá dnešním výpočtem — a ten se od
 * papíru, který zákazník dostal, může lišit. Lišta zámku to proto říká
 * nahlas. Vrací strany ('ock', 'proj'), které NEJSOU zmrazené; u nezamčené
 * varianty prázdné pole. */
function zamekPrepoctenoDnes(v) {
  if (!zamekInfo(v)) return [];
  const zmr = zamekVysledek(v) || {};
  const d = (v && v.data) || {};
  const out = [];
  if (!zmr.ock && d.ock && d.cenik) out.push('ock');
  if (!zmr.proj && d.proj) out.push('proj');
  return out;
}

function vypocetProjZ(v) {
  const zmr = zamekVysledek(v);
  if (zmr && zmr.proj) return JSON.parse(JSON.stringify(zmr.proj));
  const d = (v && v.data) || {};
  if (!d.proj) return null;
  return vypocetProj(d.proj.zadani, d.proj.cenik);
}

/* Kurz EUR pro cizojazyčný dokument. U odeslané nabídky ten, který platil
 * v okamžiku odeslání — doplnit ho dodatečně nejde, nabídka se nemění (D1). */
function kurzEurZ(v, zaklad) {
  const zmr = zamekVysledek(v);
  if (zmr && zmr.kurzEurKc) return zmr.kurzEurKc;
  return zaklad;
}

/* Nese zakázka aspoň jednu ODESLANOU (uzamčenou) nabídku? (nález A3,
 * 15. 9. 2026.) Číslo nabídky je hlavičkové pole, a hlavička je ze zámku
 * VARIANTY vědomě vyjmutá — zámek chrání cenu, ne adresu zákazníka. U čísla
 * to ale neplatí: je to identifikátor dokumentu, který už odešel, a otisk
 * zámku ho neobsahuje, takže se dosud dal přepsat beze stopy.
 *
 * Dokud nic neodešlo, číslo si obchodník vyplňuje volně — nová zakázka ho
 * má jen jako předlohu „2026 - OPR - CN - " a bez dopsání pořadí by nešla
 * odeslat vůbec. Teprve odeslání z něj dělá údaj, který se nemění jen tak. */
function zakazkaMaOdeslanou(zak) {
  return !!(zak && Array.isArray(zak.varianty)
    && zak.varianty.some(v => typeof variantaUzamcena === 'function' && variantaUzamcena(v)));
}

/* ---------- stav zámku ------------------------------------------------ */

function zamekInfo(v) {
  return (v && v.zamek && v.zamek.zamceno) ? v.zamek : null;
}

function variantaUzamcena(v) {
  return !!zamekInfo(v);
}

/* PRODÁNO (#540, rozhodnutí J. V. 27. 10. 2026): prodaná varianta nese
 * `v.prodano = { datum, kdo, kdy, pipedrive }` (src/objednane.js, prod*).
 * Prodat jde jen odeslanou (zamčenou) nabídku; krycí list takové varianty
 * je zmrazený celý — i volná pole a pole jen pro správce — a hlavička se
 * zmrazí jako po tisku SoD. Odemknout smí vedoucí a administrátor. */
function variantaProdana(v) {
  const p = v && v.prodano;
  return !!(p && typeof p === 'object' && !Array.isArray(p) && variantaUzamcena(v));
}

function variantaEditovatelna(v) {
  return !variantaUzamcena(v);
}

/* KRYCÍ LIST ODESLANÉ NABÍDKY SE DÁ DOPLŇOVAT (J. V. 14. 10. 2026: „krycí
 * list by nemusel být zamčený vůbec … věci, které nejsou v cenové nabídce,
 * by mělo být možné v krycím listu upravovat i po vytištění nabídky").
 *
 * Zámek drží to, co zákazník dostal na papíře. Z krycího listu jdou do
 * cenové nabídky jen sekce KRYCI_NABIDKA_SEKCE (OCK) a
 * KRYCI_PROJ_NABIDKA_SEKCE (PROJ) — podmínky pod „Celkem s DPH" a symboly
 * {{PODM_…}} — a u starších dat PROJ bez plánu plateb i splátky SoD
 * projekce (sodpPlatba1…, planPlatebZeStarych). Ty zůstávají zamčené, stejně
 * jako plán plateb PROJ (planKlp…, vlastní obal v zamek_ui.js). Ostatní pole
 * krycího listu (zákazník, kontakty, termíny, atypy, smlouva…) jsou podklad
 * pro backoffice a obchodník je doplňuje i po odeslání nabídky.
 *
 * Platí, jen dokud z varianty neodešla SMLOUVA O DÍLO: ta pole krycího
 * listu tiskne (zástupci, termíny, pokuty) a podepisuje se — po ní je
 * krycí list zamčený celý jako dřív. Neznámé pole (není v sekcích) se
 * bere jako tištěné do nabídky: radši zamčené navíc než změněná nabídka.
 * Server hlídá totéž (zamekDataPorovnani v netlify/lib/zakazka_kontrola.mjs). */
const ZAMEK_KRYCI_SMLOUVY = ['sod', 'sodProj'];

function zamekTiskyTypy(v) {
  const z = zamekInfo(v);
  if (!z) return [];
  return [z.typ].concat((Array.isArray(z.tisky) ? z.tisky : []).map(t => t && t.typ)).filter(Boolean);
}

/* Krycí list zamčené varianty jde (mimo pole nabídky) doplňovat? */
function zamekKryciOtevreny(v) {
  return variantaUzamcena(v) && !zamekTiskyTypy(v).some(t => ZAMEK_KRYCI_SMLOUVY.indexOf(t) >= 0);
}

/* Patří pole krycího listu (`list` = 'kryci' | 'kryciProj') do cenové nabídky? */
function zamekKryciPoleVNabidce(list, id) {
  id = String(id == null ? '' : id);
  const proj = list === 'kryciProj';
  if (proj && /^sodpPlatba\d+$/.test(id)) return true;
  const sekce = proj ? (typeof KRYCI_PROJ_SEKCE !== 'undefined' ? KRYCI_PROJ_SEKCE : null)
    : (typeof KRYCI_SEKCE !== 'undefined' ? KRYCI_SEKCE : null);
  const nab = proj ? (typeof KRYCI_PROJ_NABIDKA_SEKCE !== 'undefined' ? KRYCI_PROJ_NABIDKA_SEKCE : null)
    : (typeof KRYCI_NABIDKA_SEKCE !== 'undefined' ? KRYCI_NABIDKA_SEKCE : null);
  if (!Array.isArray(sekce) || !Array.isArray(nab) || (list !== 'kryci' && !proj)) return true;
  const s = sekce.find(x => x && Array.isArray(x.pole) && x.pole.some(p => p && p.id === id));
  return !s || nab.indexOf(s.sekce) >= 0;
}

/* ÚDAJE ZMOCNITELE PLNÉ MOCI (B163, audit 25, 16. 10. 2026). Plná moc
 * nic nezamyká a často se dělá až po smlouvě o dílo; SoD údaje zmocnitele
 * netiskne. Pole `pm…` krycího listu PROJ proto zůstávají volná i po tisku
 * SoD. Ostatní zámek SoD platí beze změny. Server hlídá totéž
 * (zamekDataPorovnani). */
function zamekKryciPolePlnaMoc(list, id) {
  return list === 'kryciProj' && /^pm[A-Z]/.test(String(id == null ? '' : id));
}

/* PRVNÍ SMLOUVA O DÍLO (#366, J. V. 16. 10. 2026: „tisk SoD zamkne termín,
 * podpisy a podmínky"). Vrací true, když tisk `typ` je smlouva o dílo a
 * z varianty ještě žádná neodešla — jen tehdy se do krycích listů opíšou
 * údaje, které by se jinak dál počítaly (číslo SoD z návrhu, datum podpisu
 * = dnešek; kryciZmrazSod). Po první smlouvě je krycí list zamčený celý
 * a server by další zápis odmítl. */
function zamekPrvniSmlouva(v, typ) {
  if (ZAMEK_KRYCI_SMLOUVY.indexOf(typ) < 0) return false;
  return !zamekTiskyTypy(v).some(t => ZAMEK_KRYCI_SMLOUVY.indexOf(t) >= 0);
}

/* ZMRAZENÍ PO TISKU CENOVÉ NABÍDKY PO POLÍCH (Z1, rozhodnutí J. V.
 * 22. 10. 2026, tabulka podklady/ZMRAZENI_KL_VOLBY_JV_22_10.json, sloupec
 * `volba_jv`). Do v22.10.2 se zamykaly celé sekce, které jdou do nabídky
 * (zamekKryciPoleVNabidce). Nově je JEDINÝM zdrojem pravdy tenhle seznam —
 * prohlížeč i server (zamekDataPorovnani) se ptají na zamekKryciPoleStav:
 *   – `zmrazeno` = pole níž (a neznámé pole — radši zamčené navíc),
 *   – `jen_admin` = číslo nabídky (pravidlo A3 v set() a B56 na serveru),
 *   – ostatní pole jsou po tisku CN editovatelná, i když se tisknou do
 *     nabídky (platební podmínky, sazba DPH, termín dodání, plán plateb PROJ,
 *     splátky SoD PROJ): odeslaná nabídka je drží ve SNÍMKU zámku
 *     (zamekSnimekSpocti) a její dotisk tiskne ze snímku (zamekNabidkaPohled).
 * Zámek BEZ snímku (odeslaný před v22.10.3) snímek nemá, a pole nabídky proto
 * drží dál zmrazená jako dřív — jinak by se dotisk staré nabídky změnil.
 * Po tisku SoD je krycí list zmrazený celý kromě plné moci (beze změny).
 * Shodu s tabulkou hlídá src/test_zmrazeni_kl.js. */
const ZAMEK_KRYCI_PO_CN = {
  kryci: {
    zmrazeno: ['obchodnik', 'nazevAkce', 'adresaStavby', 'hodnotaBezDph',
      'dodNazev', 'dodIcoDic', 'dodSidlo', 'dodBanka', 'dodKontakt', 'dodZpracoval',
      'typSmlouvy', 'typProduktu', 'platnostNabidky'],
    jenAdmin: ['cisloCN'],
  },
  kryciProj: {
    zmrazeno: ['obchodnik', 'nazevAkce', 'adresaStavby', 'hodnotaBezDph',
      'dodNazev', 'dodIcoDic', 'dodSidlo', 'dodBanka', 'dodKontakt', 'dodZpracoval', 'hlavniProjektant',
      'typSmlouvy', 'pamatkovaOchrana', 'autorskaPrava', 'platnostNabidky'],
    /* Ceny činností PROJ (Z1-1, J. V. 22. 10. 2026): generovaná pole rozsahu
     * prací `cin_*` (BO, s cenou) a `st_*` (Tech, ANO/NE) se po odeslání
     * zmrazí jako hodnota bez DPH; popis jiných činností (rozsahJine) zůstává. */
    vzory: ['cin_', 'st_'],
    jenAdmin: ['cisloCN'],
  },
};

/* Po tisku SoD zůstává v krycích listech volná (vedle plné moci) kontaktní
 * osoba zákazníka — jméno, telefon a e-mail (Z1-3, J. V. 22. 10. 2026). */
const ZAMEK_KRYCI_PO_SOD_VOLNE = ['jmenoPrijmeni', 'kontaktZakaznikTel', 'kontaktZakaznikEmail'];
/* KK896 (#896, J. V. 9. 12. 2026: „umožni měnit kontakt i e-mail a tel po tisku
 * cenové nabídky"): kontaktní osoba zákazníka se do cenové nabídky netiskne, takže
 * je volná i v krátké chvíli po tisku, kdy zámek ještě neleží na serveru (K7-K2).
 * Snímek odeslané nabídky ji sice nese (celý krycí list), ale před prvním uložením
 * se kontakt do snímku jen opíše (zamekSnimekBezKontaktu, zamekSnimkyVrat v UI) —
 * server dál ověřuje snímek proti datům beze změny. */
function zamekKryciKontaktPole(list, id) {
  return (list === 'kryci' || list === 'kryciProj') && ZAMEK_KRYCI_PO_SOD_VOLNE.indexOf(String(id == null ? '' : id)) >= 0;
}
/* Snímek bez kontaktní osoby zákazníka (KK896): kopie, ve které z krycích listů
 * zmizí pole kontaktu — z `hodnoty`, z hodnot po zákaznících (`hodnotyZakaznika`,
 * víc zákazníků) i ze značek vlastníka (`vzVlastnik`); prázdné obaly se smažou
 * a klíče se seřadí. Dva snímky, které se liší JEN kontaktem, dají týž text. */
function zamekSnimekBezKontaktu(s) {
  const serad = x => {
    if (Array.isArray(x)) return x.map(serad);
    if (!x || typeof x !== 'object') return x;
    const o = {};
    Object.keys(x).sort().forEach(k => { o[k] = serad(x[k]); });
    return o;
  };
  const k = (s === undefined || s === null) ? s : JSON.parse(JSON.stringify(s));
  if (!k || typeof k !== 'object') return JSON.stringify(serad(k));
  const bez = o => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return;
    ZAMEK_KRYCI_PO_SOD_VOLNE.forEach(id => { delete o[id]; });
  };
  ['kryci', 'kryciProj'].forEach(list => {
    const kl = k[list];
    if (!kl || typeof kl !== 'object') return;
    ['hodnoty', 'vzVlastnik'].forEach(c => { bez(kl[c]); if (kl[c] && typeof kl[c] === 'object' && !Object.keys(kl[c]).length) delete kl[c]; });
    const hz = kl.hodnotyZakaznika;
    if (hz && typeof hz === 'object' && !Array.isArray(hz)) {
      Object.keys(hz).forEach(sid => { bez(hz[sid]); if (hz[sid] && typeof hz[sid] === 'object' && !Object.keys(hz[sid]).length) delete hz[sid]; });
      if (!Object.keys(hz).length) delete kl.hodnotyZakaznika;
    }
  });
  return JSON.stringify(serad(k));
}

/* Je pole v krycím listu `list` vůbec známé? (Neznámé = zmrazené.) */
function zamekKryciPoleZname(list, id) {
  const sekce = list === 'kryciProj' ? (typeof KRYCI_PROJ_SEKCE !== 'undefined' ? KRYCI_PROJ_SEKCE : null)
    : list === 'kryci' ? (typeof KRYCI_SEKCE !== 'undefined' ? KRYCI_SEKCE : null) : null;
  if (!Array.isArray(sekce)) return false;
  return sekce.some(s => s && Array.isArray(s.pole) && s.pole.some(p => p && p.id === id));
}

/* Snímek odeslané nabídky (Z1): krycí listy a sazby DPH v okamžiku prvního
 * zamčení. Prohlížeč ho bere v zamekPoTisku po zmrazení podmínek (P9.5),
 * server ho u NOVÉHO zámku spočítá sám z ukládaných dat (klientskému nevěří)
 * a je v klíči zámku (uloZamekKlic), takže se už nezmění. */
function zamekSnimekSpocti(v) {
  const d = (v && v.data) || {};
  const kopie = x => (x === undefined || x === null) ? null : JSON.parse(JSON.stringify(x));
  const cislo = x => (typeof x === 'number' && isFinite(x)) ? x : null;
  const out = {
    kryci: kopie(d.kryci),
    kryciProj: kopie(d.kryciProj),
    dph: cislo(d.cenik && d.cenik.dph),
    dphProj: cislo(d.proj && d.proj.cenik && d.proj.cenik.dph),
  };
  /* VS-E5 (#595, návrh 5.5): odeslaná nabídka s víc šachtami nese ve snímku
   * i seznam šachet (id, název, ks) a `sachtyVerze: 1` — doklad, které šachty
   * odešly (ceny a rozpis nese zmrazený výsledek `vysledek.ock.sachty[]`).
   * Jedna šachta = snímek beze změny (zámek bez `sachtyVerze` = jedna šachta). */
  if (d.ock && typeof rezimViceSachet === 'function' && rezimViceSachet(d.ock)) {
    out.sachty = sachtyZ(d.ock).map((x, i) => ({ id: x.id, nazev: vsNazev(x, i), ks: x.ks }));
    out.sachtyVerze = 1;
    /* #767 (J. V. 25. 11. 2026): nabídka bere výběr příplatků sjednocením
     * šachet (vsPriplatkyVyber). Značka odlišuje zámky od #767; starší
     * odeslaná nabídka se dotiskne postaru (nabidkaPriplatkyVyberNovy). */
    out.priplatkyVyber = 1;
  }
  return out;
}

function zamekSnimek(v) {
  const z = zamekInfo(v);
  return (z && z.snimek && typeof z.snimek === 'object') ? z.snimek : null;
}

/* POLE SoD PRODANÉ VARIANTY (K37-N2, rozhodnutí J. V. 2. 11. 2026). Prodaná
 * varianta má zmrazený celý krycí list (#540), jenže první tisk smlouvy o dílo
 * do dat opisuje číslo SoD a datum podpisu (kryciZmrazSod / kryciProjZmrazSod,
 * KRYCI_SOD_OPIS / KRYCI_PROJ_SOD_OPIS) — a server takové uložení odmítal (409).
 * Pole SoD proto zůstávají po Prodáno zapisovatelná (podle běžných pravidel
 * zámku), dokud z varianty neodešla smlouva o dílo; po prvním tisku SoD se
 * zamknou. Ostatní krycí list prodané varianty zůstává zamčený. */
/* KL-N2 (#845, J. V. 1. 12. 2026, seznam navrhl poradce FABLE 2): po prodeji
 * se smí doplnit i ostatní údaje smlouvy o dílo — u víc zákazníků má vítěz
 * ruční hodnoty KL vlastní (VZ-E3) a podpisy / kopie faktur dřív nešlo doplnit
 * bez „Odemknout prodej“. Celá sekce „Smlouva o dílo (SoD realizace)“ OCK
 * a podpisy, kopie, poplatky a pokuta PROJ; NE plán plateb ani Platby 1–8
 * (peníze nabídky). Platí jen do prvního tisku SoD (zamekKryciOtevreny), pak
 * zamčeno jako dřív. Tentýž seznam čte server (zamekDataPorovnani). */
const ZAMEK_PRODANO_SOD_POLE = {
  kryci: ['cisloSod', 'sodDatumPodpisu', 'sodDphRezim', 'sodMistoPlneni', 'sodPokutaDenni',
    'objPodpisFirma', 'objPodpis2Jmeno', 'objPodpis2Funkce', 'objKopie1', 'objKopie2'],
  kryciProj: ['cisloSod', 'sodpSpravniPoplatky', 'sodpPokutaDenni',
    'objPodpisFirma', 'objPodpis2Jmeno', 'objPodpis2Funkce', 'objKopie1', 'objKopie2'],
};
function zamekProdanoSodVolne(v, list, id) {
  return (ZAMEK_PRODANO_SOD_POLE[list] || []).indexOf(String(id)) >= 0 && zamekKryciOtevreny(v);
}
/* KL-N2 (poradce): plná moc a kontaktní osoba zákazníka jsou volné i po tisku
 * SoD (B163, Z1-3) — po prodeji dřív zamčené, nekonzistentně. Teď volné vždy. */
function zamekProdanoVzdyVolne(list, id) {
  return zamekKryciPolePlnaMoc(list, id) || ((list === 'kryci' || list === 'kryciProj') && ZAMEK_KRYCI_PO_SOD_VOLNE.indexOf(String(id)) >= 0);
}
/* TERMÍNY PRODANÉ VARIANTY (D8, J. V. 19. 11. 2026): termíny krycího listu
 * PROJ se dopočítávají až od data podpisu z Prodáno (lhuty_proj.js) a ruční
 * datum má přednost — po prodeji proto zůstávají volné, dokud z varianty
 * neodešla smlouva o dílo (pak je krycí list zamčený celý jako dřív).
 * Server hlídá totéž (zamekDataPorovnani). */
const ZAMEK_PRODANO_TERMINY = { kryciProj: ['terminZahajeni', 'terminZamereni', 'terminStudie', 'terminDpz', 'terminPovoleni', 'terminDps'] };
function zamekProdanoTerminVolny(v, list, id) {
  return (ZAMEK_PRODANO_TERMINY[list] || []).indexOf(String(id)) >= 0 && zamekKryciOtevreny(v);
}

/* Stav pole krycího listu: 'editovatelne' | 'zmrazeno' | 'jen_admin'. */
function zamekKryciPoleStav(v, list, id) {
  id = String(id == null ? '' : id);
  if (!variantaUzamcena(v)) return 'editovatelne';
  const tab = ZAMEK_KRYCI_PO_CN[list];
  /* K7-K2 (23. 10. 2026): dokud nový zámek se snímkem neleží na serveru,
   * drží se v prohlížeči zmrazený celý krycí list i DPH — snímek z okamžiku
   * tisku se pak shoduje s daty a server ho přijme. Funkce žije jen
   * v prohlížeči (ui/zamek_ui.js); server ji nemá a pravidlo se ho netýká.
   * Platí i pro pole jen pro správce (K8-K1, #516) — jeho změnu by
   * zamekSnimkyVrat před odesláním stejně vrátila. */
  /* #540: po Prodáno nic — kromě polí SoD do prvního tisku smlouvy (K37-N2). */
  if (variantaProdana(v) && !zamekProdanoSodVolne(v, list, id) && !zamekProdanoTerminVolny(v, list, id)
      && !zamekProdanoVzdyVolne(list, id)) return 'zmrazeno';
  if (typeof zamekSnimekCekaNaServer === 'function' && zamekSnimekCekaNaServer(v)
      && !zamekKryciKontaktPole(list, id)) return 'zmrazeno';   // KK896: kontakt i před uložením zámku
  if (tab && tab.jenAdmin.indexOf(id) >= 0) return 'jen_admin';
  if (!zamekKryciOtevreny(v))
    return (zamekKryciPolePlnaMoc(list, id) || (tab && ZAMEK_KRYCI_PO_SOD_VOLNE.indexOf(id) >= 0)) ? 'editovatelne' : 'zmrazeno';
  if (!tab || tab.zmrazeno.indexOf(id) >= 0) return 'zmrazeno';
  if ((tab.vzory || []).some(pre => id.startsWith(pre))) return 'zmrazeno';
  /* splátky SoD PROJ starších dat (sodpPlatba1…) jsou pole krycího listu */
  if (!zamekKryciPoleZname(list, id) && !(list === 'kryciProj' && /^sodpPlatba\d+$/.test(id))) return 'zmrazeno';
  if (!zamekSnimek(v) && zamekKryciPoleVNabidce(list, id)) return 'zmrazeno';
  return 'editovatelne';
}

/* Smí se pole krycího listu změnit? Nezamčená varianta = ano. */
function zamekKryciPoleVolne(v, list, id) {
  return zamekKryciPoleStav(v, list, id) === 'editovatelne';
}

/* Sazba DPH (pole krycího listu `sazbaDph` s dphBind C.dph / PC.dph) je po
 * tisku CN editovatelná, jen když ji odeslaná nabídka drží ve snímku. */
const ZAMEK_DPH_CESTY = { 'C.dph': ['kryci', 'dph'], 'PC.dph': ['kryciProj', 'dphProj'] };
function zamekDphVolna(v, cesta) {
  const c = ZAMEK_DPH_CESTY[cesta];
  if (!c) return false;
  if (!variantaUzamcena(v)) return true;
  const s = zamekSnimek(v);
  return !!(s && typeof s[c[1]] === 'number') && zamekKryciPoleVolne(v, c[0], 'sazbaDph');
}

/* Pohled na variantu pro TISK CENOVÉ NABÍDKY: u odeslané nabídky se snímkem
 * krycí listy a sazby DPH z okamžiku odeslání — změna editovatelného pole
 * po tisku se projeví v krycím listu, SoD a exportu, dotisk CN zůstává.
 * Bez snímku vrací tutéž variantu. Data varianty nemění. */
function zamekNabidkaPohled(v) {
  const s = zamekSnimek(v);
  if (!s || !v || !v.data) return v;
  const kopie = x => (x === undefined || x === null) ? undefined : JSON.parse(JSON.stringify(x));
  const d = Object.assign({}, v.data, { kryci: kopie(s.kryci), kryciProj: kopie(s.kryciProj) });
  if (typeof s.dph === 'number' && d.cenik) d.cenik = Object.assign({}, d.cenik, { dph: s.dph });
  if (typeof s.dphProj === 'number' && d.proj && d.proj.cenik)
    d.proj = Object.assign({}, d.proj, { cenik: Object.assign({}, d.proj.cenik, { dph: s.dphProj }) });
  return Object.assign({}, v, { data: d });
}

/* HLAVIČKA ZAKÁZKY (ZAK.*) PO ODESLÁNÍ (Z1, J. V. 22. 10. 2026). Hlavička je
 * jedna pro všechny varianty:
 *   – název akce a adresa stavby (pole krycích listů s `bind` a stavem
 *     zmrazeno — OCK ZAK.nazevAkce / ZAK.adresa, PROJ ZAK.projHlavicka.*) se
 *     zmrazí, když je odeslaná ŘÍDÍCÍ varianta (Z1-2, rozhodnutí J. V.:
 *     „jen podle řídící varianty"; do v22.10.4 po odeslání kterékoli);
 *   – po tisku SoD KTERÉKOLI varianty se zmrazí všechna pole krycích listů
 *     provázaná s hlavičkou (DIČ, zástupci, banka…) a zdroje předvyplnění
 *     SoD (zákazník, IČO, sídlo) — kontaktní osoba zůstává (Z1-3).
 * Číslo (ZAK.cislo) dál řeší pravidlo jen pro administrátora (A3). */
/* Pole hlavičky, ze kterých se krycí listy jen PŘEDVYPLŇUJÍ (bez `bind`) a
 * která tiskne smlouva o dílo (sod.js: objednatel, IČO, sídlo). */
const ZAMEK_ZAK_PO_SOD = ['ZAK.objednatel', 'ZAK.ico', 'ZAK.adresaObjednatele',
  'ZAK.projHlavicka.objednatel', 'ZAK.projHlavicka.ico', 'ZAK.projHlavicka.adresaObjednatele'];
/* KL-N2 / otázka E (J. V. 1. 12. 2026): zástupci a kontakty zákazníka v krycím
 * listu (hlavička ZAK.zastupci — ve věcech smluvních / obchodních / technických
 * a fakturace) jsou volné, DOKUD ZE ZAKÁZKY NEODEŠLA SMLOUVA O DÍLO — i po
 * prodeji (dřív je prodej zamkl; před prodejem volné byly vždy). Vítěz u víc
 * zákazníků by je jinak neměl jak opravit (zápis kontaktů do dealu, KL-I2).
 * Bankovní spojení a zápis v rejstříku ne. Po tisku SoD zamčeno jako dřív.
 * Klient (zamekZakCestaZmrazena) i server (zamekZakZmeny) čtou tentýž seznam. */
const ZAMEK_PRODANO_ZAK_VOLNE = ['smluvniJmeno', 'smluvniPozice', 'smluvniTel', 'smluvniEmail',
  'obchodniJmeno', 'obchodniTel', 'obchodniEmail', 'technickyJmeno', 'technickyTel', 'technickyEmail',
  'fakturyEmail', 'fakturyTel'].map(k => 'ZAK.zastupci.' + k);
/* Odešla ze zakázky smlouva o dílo (kterákoli zamčená varianta s tiskem SoD)? */
function zamekZakSodVytistena(zak) {
  return ((zak && zak.varianty) || []).some(v => variantaUzamcena(v) && !zamekKryciOtevreny(v));
}
function zamekZakProdanoVolna(zak, cesta) {
  return ZAMEK_PRODANO_ZAK_VOLNE.indexOf(String(cesta)) >= 0 && !zamekZakSodVytistena(zak);
}
function zamekZakCesty() {
  const out = { poCn: [], poSod: ZAMEK_ZAK_PO_SOD.slice() };
  [['kryci', typeof KRYCI_SEKCE !== 'undefined' ? KRYCI_SEKCE : null],
   ['kryciProj', typeof KRYCI_PROJ_SEKCE !== 'undefined' ? KRYCI_PROJ_SEKCE : null]].forEach(([list, sekce]) => {
    (Array.isArray(sekce) ? sekce : []).forEach(s => (s.pole || []).forEach(p => {
      if (!p || typeof p.bind !== 'string' || !p.bind.startsWith('ZAK.') || p.bind === 'ZAK.cislo') return;
      if (out.poSod.indexOf(p.bind) < 0) out.poSod.push(p.bind);
      if (ZAMEK_KRYCI_PO_CN[list].zmrazeno.indexOf(p.id) >= 0 && out.poCn.indexOf(p.bind) < 0) out.poCn.push(p.bind);
    }));
  });
  return out;
}

function zamekZakRidici(zak) {
  const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  return vs.find(v => v && v.ridici) || vs[0] || null;
}
/* K7-S2 (#508, J. V. 23. 10. 2026 „Zavřít"): hlavičku zmrazí odeslaná řídící
 * varianta a zůstane zmrazená, dokud ta odeslaná varianta existuje — i po
 * přepnutí řídící na nezamčený klon (dřív to šlo obejít dvěma uloženími:
 * přepnout + přejmenovat, přepnout zpět). Stopa je příznak `zamek.hlavicka`
 * u zámku varianty, která byla zamčená jako řídící; odeslaná neřídící varianta,
 * která řídící nikdy nebyla, hlavičku dál nezmrazí (Z1-2). Příznak je mimo
 * klíč zámku; u uloženého zámku ho drží server (uloZamekRazitkaDrz) a doplní ho
 * sám (zamekZakHlavickaOznac nad ukládanou i uloženou řídící). */
function zamekZakHlavickaOznac(zak, stara) {
  const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  let n = 0;
  const oznac = v => { if (v && variantaUzamcena(v) && v.zamek.hlavicka !== true) { v.zamek.hlavicka = true; n++; } };
  oznac(zamekZakRidici(zak));
  const sr = stara ? zamekZakRidici(stara) : null;
  if (sr && variantaUzamcena(sr)) oznac(vs.find(v => v && v.id === sr.id));
  return n;
}
/* VZ-E3 (#602, návrh § 5): u zakázky s víc zákazníky zmrazí název akce
 * a adresu stavby PRVNÍ odeslaná nabídka komukoli (zamčená kterákoli varianta). */
function zamekZakVzOdeslano(zak) {
  return typeof vzRezim === 'function' && vzRezim(zak) && ((zak && zak.varianty) || []).some(v => variantaUzamcena(v));
}
/* VZ-F2 (#663, J. V. 18. 11. 2026): zmrazí odeslaná smlouva o dílo zamčené
 * varianty `v` hlavičku (údaje ŘÍDÍCÍHO zákazníka)? Smlouva jde po
 * zákaznících — SoD odeslaná dalšímu zákazníkovi B zmrazí jen jeho údaje
 * (vzZastupciZmrazeno, server vzServerZakaznici), ne hlavičku řídícího A,
 * kterému nic neodešlo. Tisk bez razítka „komu" patří z1 — u jednoho
 * zákazníka proto beze změny (každá SoD zmrazí hlavičku). Prodaná varianta
 * a zámek bez záznamu smlouvy v `tisky` (jen `typ`) jako dřív. `ridiciId`
 * = řídící zákazník, jehož údaje hlavička nese. */
function zamekSodHlavicky(v, zak, ridiciId) {
  if (variantaProdana(v)) return true;
  if (zamekKryciOtevreny(v)) return false;
  if (typeof vzTiskSmlouva !== 'function' || typeof vzTiskKomu !== 'function') return true;
  const sod = (Array.isArray(v.zamek.tisky) ? v.zamek.tisky : []).filter(t => t && typeof t === 'object' && vzTiskSmlouva(t));
  if (!sod.length) return true;
  const rid = ridiciId || (typeof vzRidiciId === 'function' ? vzRidiciId(zak) : 'z1');
  return sod.some(t => vzTiskKomu(t) === rid);
}
function zamekZakStav(zak) {
  const zam = ((zak && zak.varianty) || []).filter(v => variantaUzamcena(v));
  return { cn: variantaUzamcena(zamekZakRidici(zak)) || zam.some(v => v.zamek.hlavicka === true) || zamekZakVzOdeslano(zak),
           sod: zam.some(v => zamekSodHlavicky(v, zak)) };
}

/* STRANA ZAKÁZKY PO ZÁMKU (B231, audit 20. 11. 2026; J. V. 21. 11. 2026).
 * Příznaky `jenProj` / `jenOck` určují, která strana (OCK / PROJ) se počítá,
 * tiskne, jde do controllingu a do hodnoty dealu (zakazkaVyrazenaStrana).
 * Dřív je obyčejné uložení přepnulo i po zámku a po Prodáno — strana
 * neposouzená při zámku (ruční cena, výjimka, marže) se tak dostala do
 * prodané zakázky bez schválení a cizí obchodník přepnul, co jde do
 * controllingu. Od B231 jsou příznaky zmrazené, dokud zakázka nese zamčenou
 * variantu: server zapíše stav příznaků do zámku (`zamek.strana`, razítko
 * mimo klíč, drží ho uloZamekRazitkaDrz) a změnu odmítne (403) — pro každou
 * roli; cesta ven je odemčení (administrátor) nebo nová zakázka. */
const ZAMEK_STRANA_CESTY = ['ZAK.jenProj', 'ZAK.jenOck'];
/* Pravdivost příznaku = totéž pravidlo jako zakazkaVedouciStrana (jakákoli
 * pravdivá hodnota, revize Fable R1: `jenProj: 1` / "ano" / {} se dřív
 * neporovnávalo, a přitom stranu přepnulo). */
function zamekStranaZnak(zak) {
  return { jenProj: !!(zak && zak.jenProj), jenOck: !!(zak && zak.jenOck) };
}
const ZAMEK_STRANA_HLASKA = 'Zakázka má odeslanou (uzamčenou) nabídku — strana zakázky (jen projekce / jen realizace, '
  + 'vedoucí strana podle čísla nabídky) se už nemění, rozhoduje o ceně, controllingu i hodnotě dealu. '
  + 'Pokračujte novou zakázkou, nebo požádejte administrátora o odemčení.';
/* ČÍSLO NABÍDKY PROJ PO ZÁMKU (RA #724, BZ-I1; J. V. 23. 11. 2026): k odeslané
 * nebo prodané nabídce (zamčená varianta) se číslo PROJ (`projHlavicka.cislo`,
 * stranaCislo('proj')) nedoplňuje ani nemění — stejně jako příznaky strany
 * (B231): pro každou roli, cesta ven je odemčení správcem nebo nová zakázka
 * (projekce má vlastní číslo řady OVP). Dřív šlo číslo PROJ doplnit, i když
 * vedoucí strana zůstala OCK. Server: zamekStranaZmena → 403. */
const ZAMEK_CISLO_PROJ_CESTA = 'ZAK.projHlavicka.cislo';
const ZAMEK_CISLO_PROJ_HLASKA = 'Zakázka má odeslanou (uzamčenou) nebo prodanou nabídku — číslo nabídky PROJ se k ní už '
  + 'nedoplňuje ani nemění. Projekci nabídněte novou zakázkou s vlastním číslem (řada OVP), '
  + 'nebo požádejte administrátora o odemčení.';
/* Hodnota čísla PROJ k porovnání: text bez okrajových mezer; nedopsaná předloha
 * čísla (nová zakázka ji v hlavičce PROJ nese) = prázdno, jako hlavickaVyplneno;
 * cizí typ jako JSON (nesmí projít jako „beze změny"); chybějící hlavička PROJ = prázdno. */
function zamekCisloProjZnak(zak) {
  const h = zak && zak.projHlavicka;
  const x = (h && typeof h === 'object' && !Array.isArray(h)) ? h.cislo : undefined;
  if (x === undefined || x === null) return '';
  if (typeof x !== 'string') return JSON.stringify(x);
  const t = x.trim();
  const predloha = typeof ZAK_CISLO_PREDLOHA === 'string' ? ZAK_CISLO_PREDLOHA.trim() : '';
  return predloha && t === predloha ? '' : t;
}
/* Serverová pojistka: změnil se příznak strany zakázky se zamčenou variantou?
 * Zámek se bere z ULOŽENÉ verze; varianta, kterou v témže uložení odemkl
 * správce, se nepočítá (jako zamekZakZmeny). Vrací důvod nebo ''. */
function zamekStranaZmena(stara, nova) {
  const nove = (nova && nova.varianty) || [];
  const zamcene = ((stara && stara.varianty) || []).filter(sv => {
    const nv = nove.find(x => x && sv && x.id === sv.id);
    return variantaUzamcena(sv) && (!nv || variantaUzamcena(nv));
  });
  if (!zamcene.length) return '';
  if (zamekCisloProjZnak(stara) !== zamekCisloProjZnak(nova)) return ZAMEK_CISLO_PROJ_HLASKA;   // RA #724
  const a = zamekStranaZnak(stara), b = zamekStranaZnak(nova);
  /* Revize Fable R2: zmrazí se i VÝSLEDEK — počítaná (vyřazená) strana, kterou
   * bez příznaků určuje číslo nabídky (doplněné číslo OCK u zakázky jen
   * s PROJ by jinak stranu přepnulo). Snímek zamek.strana je doklad téhož. */
  const vyr = (z) => (typeof zakazkaVyrazenaStrana === 'function' ? zakazkaVyrazenaStrana(z) : '') || '';
  if (a.jenProj === b.jenProj && a.jenOck === b.jenOck && vyr(stara) === vyr(nova)) return '';
  return ZAMEK_STRANA_HLASKA;
}
/* Snímek příznaků strany do NOVÉHO zámku (píše jen server). */
function zamekStranaSnimek(zak) {
  const z = zamekStranaZnak(zak);
  return { jenProj: z.jenProj, jenOck: z.jenOck,
    vyrazena: (typeof zakazkaVyrazenaStrana === 'function' ? zakazkaVyrazenaStrana(zak) : '') || '' };
}

/* CN #727 bod 5 (J. V. 23. 11. 2026): ČÍSLO PRODANÉ NABÍDKY SE NEMĚNÍ —
 * ani administrátorovi. U odeslané (zamčené) nabídky dál platí A3 / B56
 * (číslo opraví jen administrátor, změna jde do protokolu); prodej je ale
 * doklad pro Pipedrive i smlouvu, takže výjimka správce tu neplatí. Cesta
 * ven je odemknout prodej (vedoucí nebo administrátor, s důvodem) — pak
 * platí zase A3 / B56. Klient: zamekZakCestaZmrazena; server:
 * zamekCisloProdaneZmena (netlify/lib/zakazka_kontrola.mjs → 403). */
const ZAMEK_CISLO_CESTA = 'ZAK.cislo';
const ZAMEK_CISLO_PRODANE_HLASKA = 'Zakázka je prodaná — číslo nabídky se už nemění (ani administrátorovi). '
  + 'Je-li číslo opravdu chybné, nechte vedoucího nebo administrátora nejdřív odemknout prodej.';
/* Server: změnilo se číslo prodané varianty? Změna čísla mění i jméno
 * záznamu (uloží se jako NOVÝ soubor, uložená verze pod novým jménem není),
 * proto se — jako B56 — porovnává hlavně s číslem v zámku ukládané prodané
 * varianty (číslo z okamžiku odeslání; od #320 celé, starší jen základ).
 * Existuje-li uložená verze, porovná se navíc celé číslo varianty s ní
 * (přípona). Varianta, jejíž prodej se v témže uložení odemyká (v ukládané
 * verzi prodaná není — prodServer to ověří), se nepočítá. Vrací důvod nebo ''. */
function zamekCisloProdaneZmena(stara, nova) {
  for (const nv of ((nova && nova.varianty) || [])) {
    if (!variantaProdana(nv)) continue;
    const bylo = String((nv.zamek && nv.zamek.cislo) || '');
    if (bylo && !zamekCisloSedi(nova, nv))   // K58-N1: PROJ podle papíru PROJ, starý zámek tolerován
      return ZAMEK_CISLO_PRODANE_HLASKA;
    const sv = ((stara && stara.varianty) || []).find(x => x && x.id === nv.id);
    if (sv && variantaProdana(sv) && String(variantaCislo(stara, sv) || '') !== String(variantaCislo(nova, nv) || ''))
      return ZAMEK_CISLO_PRODANE_HLASKA;
  }
  return '';
}

/* Důvod, proč se cesta hlavičky nesmí změnit, nebo ''. */
function zamekZakCestaZmrazena(zak, cesta) {
  /* B231: příznak strany zmrazí kterákoli zamčená varianta. */
  if (ZAMEK_STRANA_CESTY.indexOf(cesta) >= 0)
    return ((zak && zak.varianty) || []).some(v => variantaUzamcena(v)) ? ZAMEK_STRANA_HLASKA : '';
  /* CN #727: číslo prodané nabídky nemění nikdo (odeslanou řeší A3 v set()). */
  if (cesta === ZAMEK_CISLO_CESTA)
    return ((zak && zak.varianty) || []).some(v => variantaProdana(v)) ? ZAMEK_CISLO_PRODANE_HLASKA : '';
  /* RA #724: číslo PROJ zmrazí kterákoli zamčená (odeslaná / prodaná) varianta. */
  if (cesta === ZAMEK_CISLO_PROJ_CESTA)
    return ((zak && zak.varianty) || []).some(v => variantaUzamcena(v)) ? ZAMEK_CISLO_PROJ_HLASKA : '';
  /* #674 d: řídící zákazník s písmenem (stal se řídícím výměnou), kterému
   * odešla nabídka — název, sídlo, IČO a DIČ v hlavičce zmrazené (jako
   * u dalšího zákazníka; server vzServerZakaznici § 5). */
  const mz = /^ZAK\.(objednatel|adresaObjednatele|ico|dic)$/.exec(String(cesta));
  if (mz && typeof vzZakaznikPoleZmrazeno === 'function' && typeof vzRidiciId === 'function') {
    const d = vzZakaznikPoleZmrazeno(zak, vzRidiciId(zak), mz[1]);
    if (d) return d;
  }
  if (zamekZakProdanoVolna(zak, cesta)) return '';   // KL-N2 / E: zástupci do tisku SoD
  const st = zamekZakStav(zak);
  if (!st.cn && !st.sod) return '';
  const c = zamekZakCesty();
  if (st.sod && c.poSod.indexOf(cesta) >= 0 && ((zak && zak.varianty) || []).some(v => variantaProdana(v)))
    return 'Zakázka je prodaná — údaje zákazníka v hlavičce se už nemění (odemknout smí vedoucí nebo administrátor).';
  if (st.sod && c.poSod.indexOf(cesta) >= 0)
    return 'Ze zakázky odešla smlouva o dílo — údaje zákazníka v hlavičce se už nemění. Pokračujte novou zakázkou.';
  if (st.cn && c.poCn.indexOf(cesta) >= 0 && zamekZakVzOdeslano(zak) && !variantaUzamcena(zamekZakRidici(zak)))
    return 'Zakázka s víc zákazníky už má odeslanou cenovou nabídku — název akce a adresa stavby jsou v ní vytištěné, a proto se už nemění.';
  if (st.cn && c.poCn.indexOf(cesta) >= 0)
    return 'Řídící varianta zakázky je (nebo byla) odeslaná cenová nabídka — název akce a adresa stavby jsou v ní vytištěné, a proto se už nemění.';
  return '';
}

/* Serverová pojistka hlavičky: cesty, které se změnily, ač nesmějí.
 * Zámek se bere z ULOŽENÉ verze (`stara`); varianta, kterou v témže uložení
 * odemkl správce (v nové verzi už zamčená není), se nepočítá. Název a adresu
 * (Z1-2) hlídá odeslaná řídící varianta uložené nebo ukládané verze a každá
 * odeslaná varianta s příznakem `hlavicka` (K7-S2, #508) — přepnutí řídící na
 * nezamčený klon hlavičku neuvolní. */
function zamekZakZmeny(stara, nova) {
  const nove = (nova && nova.varianty) || [];
  const zamcene = ((stara && stara.varianty) || []).filter(sv => {
    const nv = nove.find(x => x && sv && x.id === sv.id);
    return variantaUzamcena(sv) && (!nv || variantaUzamcena(nv));
  });
  const sr = zamekZakRidici(stara);
  const nr = zamekZakRidici(nova);
  /* VZ-E3: u víc zákazníků (uložená nebo ukládaná verze) kterákoli odeslaná varianta. */
  const vz = typeof vzRezim === 'function' && (vzRezim(stara) || vzRezim(nova)) && zamcene.length > 0;
  /* VZ-F2 (#663): SoD jen ŘÍDÍCÍMU ukládané verze (razítka z uložené). */
  const ridTed = typeof vzRidiciId === 'function' ? vzRidiciId(nova) : '';
  const st = { cn: vz || zamcene.some(v => v === sr || (!!nr && v.id === nr.id) || v.zamek.hlavicka === true),
               sod: zamcene.some(v => zamekSodHlavicky(v, stara, ridTed)) };   // #540
  if (!st.cn && !st.sod) return [];
  const c = zamekZakCesty();
  const hodnota = (o, cesta) => {
    const x = cesta.split('.').slice(1).reduce((a, k) => (a && typeof a === 'object') ? a[k] : undefined, o);
    return (x === undefined || x === null || x === '') ? '' : JSON.stringify(x);
  };
  const cesty = (st.sod ? c.poSod : []).concat(st.cn ? c.poCn.filter(x => c.poSod.indexOf(x) < 0 || !st.sod) : []);
  /* VZ-E4 (#603): výměna řídícího zákazníka hlavičku nemění „u zákazníka" —
   * údaje se jen přestěhují. Porovnává se proto s uloženou verzí, ve které
   * je řídícím týž zákazník jako v ukládané (údaje dalších zákazníků hlídá
   * vzServerZakaznici). Jeden zákazník / beze změny řídícího: beze změny. */
  let srovnana = stara;
  if (typeof vzRidiciId === 'function' && typeof vzVymenRidiciho === 'function' && typeof vzZakaznik === 'function'
      && vzRidiciId(stara) !== vzRidiciId(nova) && vzZakaznik(stara, vzRidiciId(nova))) {
    const k = JSON.parse(JSON.stringify(stara));
    if (vzVymenRidiciho(k, vzRidiciId(nova)).ok) srovnana = k;
  }
  /* KL-N2 / E: zástupci zákazníka po prodeji do tisku SoD (podle ULOŽENÉ verze). */
  return cesty.filter(cesta => !zamekZakProdanoVolna(stara, cesta) && hodnota(srovnana, cesta) !== hodnota(nova, cesta));
}

/* Data zamčené varianty k porovnání „změnilo se něco odeslaného?" — bez
 * ručních hodnot polí krycího listu, která se smí doplňovat. Zámek se bere
 * z `v` (na serveru vždy z ULOŽENÉ verze, klient si ho nevybírá). Od Z1
 * se vynechá i plán plateb PROJ a sazby DPH, když jsou editovatelné. */
/* POŘADÍ KLÍČŮ NENÍ OBSAH (ZO2 #555b). Porovnání se dělá textem JSON
 * a ten závisí na pořadí, v jakém klíče do objektu přibyly. Migrace doplňuje
 * chybějící klíče na konec — podle vzoru, který má na každé straně jiné
 * pořadí (prohlížeč zveřejněný ceník, server ceník sestavení), takže tytéž
 * hodnoty v jiném pořadí vypadaly jako změna odeslané nabídky. Porovnává se
 * proto text se seřazenými klíči objektů (pole drží pořadí — to obsah je).
 * Hodnoty se porovnávají všechny, nic se nevynechává. */
function zamekJsonKanon(x) {
  return JSON.stringify(x, (k, h) => {
    if (!h || typeof h !== 'object' || Array.isArray(h)) return h;
    const o = Object.create(null);   // `__proto__` jako obyčejný klíč
    Object.keys(h).sort().forEach(kk => { o[kk] = h[kk]; });
    return o;
  });
}
function zamekDataPorovnani(data, v) {
  if (!data || typeof data !== 'object' || !variantaUzamcena(v)) return zamekJsonKanon(data);
  const kopie = JSON.parse(JSON.stringify(data));
  ['kryci', 'kryciProj'].forEach(list => {
    const kl = kopie[list];
    const h = kl && kl.hodnoty;
    if (h && typeof h === 'object') Object.keys(h).forEach(id => { if (zamekKryciPoleVolne(v, list, id)) delete h[id]; });
    /* VZ-E3 (#602, U1): ruční hodnoty dalších zákazníků a značka vlastníka
     * pole se řídí týmž pravidlem — volné pole se smí doplnit i po odeslání.
     * Klíče vznikají jen u víc zákazníků (jinak se nic nemění). */
    const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (obj(kl) && obj(kl.hodnotyZakaznika)) {
      Object.keys(kl.hodnotyZakaznika).forEach(z => {
        const m = kl.hodnotyZakaznika[z];
        if (obj(m)) Object.keys(m).forEach(id => { if (zamekKryciPoleVolne(v, list, id)) delete m[id]; });
        if (obj(m) && !Object.keys(m).length) delete kl.hodnotyZakaznika[z];
      });
      if (!Object.keys(kl.hodnotyZakaznika).length) delete kl.hodnotyZakaznika;
    }
    if (obj(kl) && obj(kl.vzVlastnik)) {
      Object.keys(kl.vzVlastnik).forEach(id => { if (zamekKryciPoleVolne(v, list, id)) delete kl.vzVlastnik[id]; });
      if (!Object.keys(kl.vzVlastnik).length) delete kl.vzVlastnik;
    }
  });
  if (kopie.kryciProj && typeof kopie.kryciProj === 'object' && zamekKryciPoleVolne(v, 'kryciProj', 'planPredvolba'))
    delete kopie.kryciProj.planPlateb;
  /* D8: snímek lhůt PROJ se zapíše při Prodáno — do prodeje (v ULOŽENÉ
   * verzi) se proto neporovnává; prodané variantě se už nezmění. */
  if (kopie.kryciProj && typeof kopie.kryciProj === 'object' && !variantaProdana(v))
    delete kopie.kryciProj.lhutyProj;
  /* S editovatelnou sazbou DPH i její značka „nastaveno ručně" (cenikRucni,
   * #177) — `set` ji při změně DPH poznamená a bez téhle výjimky by povolená
   * změna DPH odeslané nabídky shodila uložení (#555, nalezeno hlídačem
   * zápisů v overit_klon_tisk.mjs). */
  const rucni = (kopie.cenikRucni && typeof kopie.cenikRucni === 'object') ? kopie.cenikRucni : null;
  if (kopie.cenik && typeof kopie.cenik === 'object' && zamekDphVolna(v, 'C.dph')) {
    delete kopie.cenik.dph;
    if (rucni) delete rucni['C.dph'];
  }
  if (kopie.proj && kopie.proj.cenik && typeof kopie.proj.cenik === 'object' && zamekDphVolna(v, 'PC.dph')) {
    delete kopie.proj.cenik.dph;
    if (rucni) delete rucni['PC.dph'];
  }
  return zamekJsonKanon(kopie);
}

/* KDE SE DATA ZAMČENÉ VARIANTY LIŠÍ (#555, hlášení J. V. 3. 11. 2026).
 * Server odmítal uložení větou „změnila by se data uzamčené (odeslané)
 * nabídky" bez jediného vodítka — J. V. nevěděl, proč, když měnil jen klon.
 * Vrací první cestu (např. `ock.zadani.profily.sloupek.dim`), na které se
 * `data` liší od `ulozena`, porovnáno týmž pravidlem jako zámek
 * (zamekDataPorovnani se zámkem `v` z ULOŽENÉ verze). Jen klíče, nikdy
 * hodnoty (ceny do hlášky nepatří). Shoda → ''. Délka cesty je omezená. */
function zamekDataRozdilCesta(data, ulozena, v) {
  let a, b;
  try { a = JSON.parse(zamekDataPorovnani(data, v)); b = JSON.parse(zamekDataPorovnani(ulozena, v)); }
  catch (e) { return ''; }
  const cesta = [];
  /* #555b: u rozdílu, kde jedna strana chybí nebo má jiný tvar, řekne cesta
   * i KTERÁ — „cenik" samo nestačilo poznat, jestli ceník chybí, nebo je
   * jiný. Pořád bez hodnot. `x` = ukládaná data, `y` = uložená. */
  let pozn = '';
  const druh = (h) => (h === undefined || h === null) ? 'chybi' : (Array.isArray(h) ? 'pole' : typeof h);
  /* K40-S2 (#580): `a` a `b` jsou už kanonické (zamekDataPorovnani výš) —
   * sestupuje se po nich jedním průchodem. Do v11.11 se na KAŽDÉ úrovni znovu
   * kanonizovaly oba podstromy (hloubka × velikost dat; s víc šachtami až deset
   * celých zadání v `ock.dalsi`). Výsledek je týž: podstrom se liší, právě když
   * se liší některé jeho dítě (klíče seřazené stejně), list porovná JSON. */
  const jdi = (x, y) => {
    if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y)) {
      const klice = Array.isArray(x) ? Array.from({ length: Math.max(x.length, y.length) }, (_, i) => String(i))
        : Array.from(new Set(Object.keys(x).concat(Object.keys(y)))).sort();
      for (const k of klice) {
        cesta.push(k);
        if (jdi(x[k], y[k])) return true;
        cesta.pop();
      }
      return false;
    }
    if (JSON.stringify(x) === JSON.stringify(y)) return false;
    const dx = druh(x), dy = druh(y);
    if (dx === 'chybi' && dy !== 'chybi') pozn = ' (chybí v ukládané)';
    else if (dy === 'chybi' && dx !== 'chybi') pozn = ' (chybí v uložené)';
    else if (dx !== dy) pozn = ' (jiný typ)';
    return true;
  };
  if (!jdi(a, b)) return '';
  const t = cesta.map(k => String(k).replace(/[\u0000-\u001f]/g, ' ')).join('.');
  return (t || '(celá data)').slice(0, 200 - pozn.length) + pozn;
}

/* Uzamčení. První tisk je ten definitivní okamžik „odesláno" – uloží se
 * datum, typ dokumentu, číslo nabídky a otisk částek, které odešly.
 * Každý další tisk téže (už zamčené) varianty se jen připíše do seznamu
 * tisky[]; původní záznam se nepřepisuje, jinak by se ztratilo datum
 * skutečného odeslání. */
/* ČAS NOVÉHO ZÁMKU (K7-S5, audit 23. 10. 2026). Čas odeslání nabídky píše
 * prohlížeč (toISOString) a hromadný export pro controlling podle něj vybírá
 * zakázky za období — `kdy:"xx"` zakázku z exportu tiše vyřadil, „2099"
 * ji poslal do budoucího období. Server proto u NOVÉHO zámku žádá ISO čas
 * v UTC, nejvýš pár minut napřed (hodiny počítače) a ne starší než 400 dní
 * (tisk bez sítě uložený později). Spodní mez NENÍ čas uložené verze: tisk
 * během běžícího autosave (K7-K1) se ukládá až po verzi, která doběhla po
 * tisku. Vrací důvod, nebo ''. */
const ZAMEK_KDY_TVAR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ZAMEK_KDY_NAPRED_MS = 10 * 60 * 1000;
const ZAMEK_KDY_STARI_DNI = 400;
function zamekKdyProblem(kdy, ted) {
  ted = (typeof ted === 'number' && isFinite(ted)) ? ted : Date.now();
  const t = (typeof kdy === 'string' && ZAMEK_KDY_TVAR.test(kdy)) ? Date.parse(kdy) : NaN;
  if (!isFinite(t) || new Date(t).toISOString().slice(0, 19) !== kdy.slice(0, 19))
    return 'čas odeslání nabídky nemá platný tvar';
  if (t > ted + ZAMEK_KDY_NAPRED_MS) return 'čas odeslání nabídky je v budoucnosti (zkontrolujte datum a čas v počítači)';
  if (t < ted - ZAMEK_KDY_STARI_DNI * 86400000) return 'čas odeslání nabídky je starší než ' + ZAMEK_KDY_STARI_DNI + ' dní';
  return '';
}

/* DATUM CENOVÉ NABÍDKY = DEN TISKU (DT #745, rozhodnutí J. V. 24. 11. 2026).
 *
 * Dřív nabídka tiskla datum založení varianty (variantaDatum: v.datum ||
 * zak.datum). Kalkulace se ale často rozpracuje a tiskne i po měsíci —
 * zákazník pak dostal nabídku „ze dne" o týdny starší, než kdy odešla.
 *
 *  - NEODESLANÁ nabídka: datum = dnešní den v Europe/Prague (každý tisk
 *    i online náhled ukazuje den, který dostane tisk dnes). Nic se neukládá.
 *  - ODESLANÁ (zamčená) s `zamek.datumNabidky`: drží den, kdy odešla —
 *    dotisk se shoduje s papírem zákazníka.
 *  - ODESLANÁ BEZ něj (všechny zámky před DT): beze změny variantaDatum,
 *    jinak by dotisk staré nabídky nesl jiné datum než originál.
 *
 * `v.datum` / `zak.datum` (datum založení) se NEMĚNÍ: dál slouží stáří
 * ceníku, controllingu a seznamům a tiskne ho plná moc. Smlouva o dílo
 * cituje „nabídku ze dne“ = toto datum (J. V. 24. 11. 2026, #746).
 *
 * `datumNabidky` je MIMO klíč zámku (uloZamekKlic) — cenu, číslo ani otisk
 * nemění a starší klient bez něj ukládá bez 409. Píše se jen při PRVNÍM
 * zamčení; u uloženého zámku ho drží server (uloZamekRazitkaDrz), takže
 * se nedá dopsat ani přepsat starému zámku. */
const ZAMEK_DATUM_TVAR = /^\d{4}-\d{2}-\d{2}$/;
/* Náhled se zámkem (HTML tisk) může být otevřený i pár dní, než se tiskne. */
const ZAMEK_DATUM_NABIDKY_ZPET_DNI = 7;
/* Den v Europe/Prague (shodně s objDnes v objednane.js — ne UTC, #738). */
function zamekDenPraha(ted) {
  const d = (ted === undefined || ted === null) ? new Date() : new Date(ted);
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}
function zamekDatumPlatne(d) {
  if (typeof d !== 'string' || !ZAMEK_DATUM_TVAR.test(d)) return false;
  const t = new Date(d + 'T00:00:00Z');
  return !isNaN(t) && t.toISOString().slice(0, 10) === d;
}
/* Datum nabídky nového zámku vůči jeho času `kdy`: platný den, ne po dni
 * odeslání a nejvýš ZAMEK_DATUM_NABIDKY_ZPET_DNI před ním. Vrací důvod, nebo ''. */
function zamekDatumNabidkyProblem(d, kdy) {
  if (!zamekDatumPlatne(d)) return 'datum nabídky nemá platný tvar';
  const t = Date.parse(kdy);
  if (!isFinite(t)) return 'zámek nemá čas odeslání';
  if (d > zamekDenPraha(t)) return 'datum nabídky je po dni odeslání';
  if (d < zamekDenPraha(t - ZAMEK_DATUM_NABIDKY_ZPET_DNI * 86400000)) return 'datum nabídky je o víc než '
    + ZAMEK_DATUM_NABIDKY_ZPET_DNI + ' dní starší než odeslání';
  return '';
}
/* ISO den ze symbolu DATUM dokumentu („24.11.2026“ → „2026-11-24“), nebo ''.
 * Tiskový náhled předá zámku přesně den, který vytiskl (revize DT, N1). */
function zamekDatumZeSymbolu(s) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s == null ? '' : s).trim());
  const iso = m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  return zamekDatumPlatne(iso) ? iso : '';
}
/* ISO den, který nese cenová nabídka (OCK i PROJ, všechny jazyky, náhled,
 * krycí list „Dne" a „nabídka ze dne" v objednávce PROJ). */
function nabidkaDatum(zak, v, ted) {
  const z = v && v.zamek;
  if (z && z.zamceno) {
    if (zamekDatumPlatne(z.datumNabidky)) return z.datumNabidky;
    return (typeof variantaDatum === 'function') ? variantaDatum(zak, v)
      : ((v && v.datum) || (zak && zak.datum) || '');
  }
  return zamekDenPraha(ted);
}

/* #665: snímek zpracovatele nabídky pro zámek (blok „Vypracoval") z profilu
 * — prohlížeč: přihlášený (zpracovatelAktualni), server: relace (profilZUctu).
 * Bez podpisu (sken je velký a leží stranou účtu). Bez e-mailu → null. */
function zamekZpracovatelSnimek(profil) {
  const t = x => String(x == null ? '' : x).replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!profil || typeof profil !== 'object' || !t(profil.email)) return null;
  return { email: t(profil.email), jmeno: t(profil.jmeno), titul: t(profil.titul), funkce: t(profil.funkce), telefon: t(profil.telefon) };
}

/* PDE #830 (J. V. 30. 11. 2026): JAZYK A MĚNA ODESLANÉ NABÍDKY. Nabídka
 * odeslaná v EN/DE/FR je v eurech a do Pipedrive se zapisuje v eurech
 * (hodnota dealu, u PROJ i Platba 1–8); česká v Kč. Zámek proto nese jazyk
 * PRVNÍHO tisku cenové nabídky (`jazyk`) a měnu z něj (`mena`). Klient smí
 * říct jen jazyk — měnu odvodí server sám (zamekJazykServer) a částky
 * v eurech počítá podklad zápisu ze zmrazeného výsledku a kurzu zámku, ne
 * z čísel klienta (vzor záznamu tisku SoD, objSodZaznamyServer). Starý zámek
 * bez údaje = CZK jako dosud. */
const ZAMEK_JAZYKY = ['cz', 'en', 'de', 'fr'];
const ZAMEK_JAZYK_TYPY = ['nabidka', 'nabidkaTisk', 'nabidkaProj', 'nabidkaProjTisk'];
function zamekJazykNorm(j) {
  const t = String(j == null ? '' : j).trim().toLowerCase();
  return ZAMEK_JAZYKY.includes(t) ? t : '';
}
function zamekMenaJazyka(j) { return j === 'cz' ? 'CZK' : j ? 'EUR' : ''; }
/* { jazyk, mena } odeslané nabídky varianty; nezamčená a starý zámek = cz / CZK. */
function zamekMenaOdeslani(v) {
  const z = v && v.zamek;
  const j = z && z.zamceno === true ? zamekJazykNorm(z.jazyk) : '';
  if (!j || z.mena !== zamekMenaJazyka(j)) return { jazyk: 'cz', mena: 'CZK' };
  return { jazyk: j, mena: z.mena };
}
/* SERVER, nový zámek: jazyk jen u zámku cenovou nabídkou a v platném tvaru,
 * měna vždy z jazyka; eura jen s kurzem zámku (bez kurzu eurová nabídka
 * nevznikne — údaj by byl podvržený, zahodí se a zámek se chová jako starý).
 * Vrací true, když něco změnil. */
function zamekJazykServer(v) {
  const z = v && v.zamek;
  if (!z || typeof z !== 'object') return false;
  const pred = JSON.stringify([z.jazyk, z.mena]);
  const j = ZAMEK_JAZYK_TYPY.includes(z.typ) ? zamekJazykNorm(z.jazyk) : '';
  const d = (v && v.data) || {};
  const kurz = j && j !== 'cz' ? +kurzEurZ(v, (d.cenik && +d.cenik.kurzEurKc) || (d.proj && d.proj.cenik && +d.proj.cenik.kurzEurKc) || 0) : 1;
  if (!j || !(kurz > 0)) { delete z.jazyk; delete z.mena; }
  else { z.jazyk = j; z.mena = zamekMenaJazyka(j); }
  return pred !== JSON.stringify([z.jazyk, z.mena]);
}

function zamkniVariantu(v, info) {
  if (!v) return null;
  info = info || {};
  const zaznam = {
    kdy: info.kdy || new Date().toISOString(),
    typ: info.typ || '',
    popis: info.popis || dokumentPopis(info.typ),
    kdo: info.kdo || '',
    /* Ze které šablony dokument vznikl (#139): { zdroj:'server'|'mistni',
     * verze, otisk, nazev }. U serverové šablony je tím doložené, že nabídka
     * odešla z centrálně řízené verze; „mistni" je razítko tisku mimo ni
     * (měkký režim nebo práce bez serveru) a nejde dodatečně zapřít. */
    sablona: info.sablona || null,
    /* Kterým slovníkem překladů dokument vznikl (revize #401): { verze,
     * otisk } — viz slovnikRazitko v slovnik.js. Zámky pořízené dřív
     * razítko nemají (null) a dotisk se u nich na slovník neptá. */
    slovnik: (typeof slovnikRazitkoOciste === 'function') ? slovnikRazitkoOciste(info.slovnik) : null,
  };
  /* Tisk SoD (K6-K4): otisk objednaných a cena díla, jak smlouva odešla
   * (objSodSnimek; server ho u nového tisku spočítá znovu). */
  if (info.sod && typeof info.sod === 'object') zaznam.sod = info.sod;
  /* VZ-E3 (#602): razítko „komu" — snímek adresáta { id, pismeno, cislo,
   * objednatel, ico } jen u zakázky s víc zákazníky (vzRazitkoSnimek);
   * s jedním zákazníkem klíč chybí. Server si snímek složí sám. */
  if (info.zakaznik && typeof info.zakaznik === 'object') zaznam.zakaznik = info.zakaznik;
  if (variantaUzamcena(v)) {   // další tisk: snímek zpracovatele zůstává z prvního (#665)
    if (!Array.isArray(v.zamek.tisky)) v.zamek.tisky = [];
    v.zamek.tisky.push(zaznam);
    return v.zamek;
  }
  v.zamek = {
    zamceno: true,
    kdy: zaznam.kdy, typ: zaznam.typ, popis: zaznam.popis, kdo: zaznam.kdo,
    slovnik: zaznam.slovnik,
    cislo: info.cislo || '',
    /* `cislo` je číslo Z PAPÍRU (#320) — tatáž přípona, jakou tisknou
     * dokumenty. Zámky pořízené dřív značku nemají a jejich `cislo` může
     * nést starou příponu (první klon .1); server u nich hlídá jen základ
     * čísla (B56). Značka je v klíči zámku, takže se nedá potichu sundat. */
    cisloPapir: true,
    otisk: info.otisk || null,
    /* CELÝ VÝSLEDEK, NE JEN SOUHRN (nálezy A1 a D1, rozhodnutí J. V.
     * 15. 9. 2026: „potřebujeme uzamknout nabídku as is, jakoby to bylo pdf …
     * už se za žádných podmínek nezmění").
     *
     * `otisk` výš nese jen souhrnné částky a slouží k tomu, aby bylo vidět,
     * když se něco rozejde. Jenže rozejít se to smělo: zamčená varianta si
     * drží svá DATA (zadání i ceník jsou zmrazená kopie), ale počítala se
     * DNEŠNÍM KÓDEM. Když se 8. 9. 2026 přesunula doprava do základu
     * přirážky (V29), přepsalo to celkovou cenu nabídky vytištěné 4. 9.
     * — zákazník držel papír s jiným číslem, než jaké aplikace ukazovala.
     * Zmrazit data a nezmrazit vzorec je půlka zámku.
     *
     * Ukládá se proto celý výsledek OCK i PROJ, jak vyšel v okamžiku
     * odeslání, a k tomu kurz EUR: bez něj by cizojazyčný dotisk téže
     * nabídky nešel vyrobit (D1) a doplnit ho už nelze — zamčená nabídka
     * se nemění. Měřeno: OCK ~25 kB, PROJ ~5 kB na variantu; bere se
     * JEDNOU při prvním zamčení, další tisky do `tisky[]` nic nepřidávají.
     *
     * `build` je tu kvůli dohledatelnosti: říká, který kód to číslo vydal. */
    vysledek: info.vysledek || null,
    /* Snímek krycích listů a sazeb DPH z okamžiku odeslání (Z1,
     * zamekSnimekSpocti) — dotisk CN tiskne z něj. */
    snimek: info.snimek || null,
    tisky: [zaznam],
  };
  /* #665: blok „Vypracoval" z doby odeslání (zamekZpracovatelSnimek). Mimo klíč
   * zámku — server ho u nového zámku zapíše z relace a dál drží uložený
   * (uloZamekRazitkaDrz), klientovi nevěří. Bez profilu klíč chybí. */
  if (info.zpracovatel && typeof info.zpracovatel === 'object') v.zamek.zpracovatel = info.zpracovatel;
  /* DT #745: den, který stojí na papíře odeslané nabídky (nabidkaDatum). */
  if (zamekDatumPlatne(info.datumNabidky)) v.zamek.datumNabidky = info.datumNabidky;
  /* PDE #830: jazyk (a z něj měna) prvního tisku cenové nabídky. */
  const jazyk = ZAMEK_JAZYK_TYPY.includes(zaznam.typ) ? zamekJazykNorm(info.jazyk) : '';
  if (jazyk) { v.zamek.jazyk = jazyk; v.zamek.mena = zamekMenaJazyka(jazyk); }
  return v.zamek;
}

/* Zmrazený výsledek odeslané nabídky, nebo null. Ptát se na tuhle funkci je
 * jediný správný způsob, jak zjistit „smí se tahle varianta počítat znovu?" —
 * `variantaUzamcena()` na to nestačí, protože zamčené varianty ze starších
 * zakázek otisk výsledku nemají a počítat se musí dál. */
function zamekVysledek(v) {
  const z = zamekInfo(v);
  return (z && z.vysledek) ? z.vysledek : null;
}

/* VÝSLEDEK K ZAMČENÍ — JEDEN KÓD PRO PROHLÍŽEČ I SERVER (nález B59,
 * revize v22.9.9, 22. 9. 2026).
 *
 * Prohlížeč tím při prvním tisku pořizuje zmrazený výsledek a server tímž
 * kódem ověřuje, že výsledek NOVÉHO zámku odpovídá datům varianty. Dvě kopie
 * téhož vzorce by se časem rozešly a server by hlásil rozpor tam, kde žádný
 * není. Při chybě výpočtu vrací null — stejně jako dosud zamekPoTisku: zámek
 * pak vznikne bez zmrazeného výsledku a dokumenty počítají z dat. */
function zamekVysledekSpocti(v, jekly, build) {
  const d = (v && v.data) || {};
  try {
    return {
      /* VS #570: zámek víc šachet nese součet i sachty[] (jedna šachta beze změny). */
      ock: (typeof vypocetOckDat === 'function') ? vypocetOckDat(d, jekly) : vypocet(d.ock.zadani, d.cenik, jekly, d.ock.fixes),
      proj: vypocetProj(d.proj.zadani, d.proj.cenik),
      kurzEurKc: (d.cenik && +d.cenik.kurzEurKc) || (d.proj && d.proj.cenik && +d.proj.cenik.kurzEurKc) || 0,
      build: build || '',
      kdy: new Date().toISOString(),
    };
  } catch (e) { return null; }
}

/* Části výsledku, ze kterých se tiskne. `build` a `kdy` jsou razítka pořízení,
 * ne čísla nabídky — ta se neporovnávají. */
const ZAMEK_OVERENI_CASTI = ['ock', 'proj', 'kurzEurKc'];

/* Částky, bez kterých žádný dokument nevznikne (cena bez DPH, DPH, s DPH
 * u OCK; cena a celkem u PROJ; kurz EUR). Musí být v OBOU výsledcích —
 * jinak by „chybějící klíč není rozdíl" (P6) pustil podvrh, který souhrn
 * prostě vynechá, a server by mu dal razítko „shoda". */
const ZAMEK_OVERENI_JADRO = ['ock.souhrn.zakladCena', 'ock.souhrn.zakladDph', 'ock.souhrn.zakladSDph',
  'proj.souhrn.cena', 'proj.souhrn.celkem', 'kurzEurKc'];
/* PŘÍSNÉ POROVNÁNÍ NOVÉHO ZÁMKU (B119, audit 2. 10. 2026). Uvolnění P6
 * přeskakovalo řádek bez protějšku — podvržený příplatek s vymyšleným
 * `origNazev` se tak nespároval, nikdo ho neporovnal a razítko bylo
 * „shoda"; dotisk odeslané nabídky pak bral jeho cenu. Nový zámek při
 * uložení se proto porovnává přísně: nespárovaný řádek je rozdíl a k jádru přibudou součty
 * příplatků a zaškrtnutých volitelných položek. Starší zámky a obnova se
 * porovnávají volně jako dosud. */
const ZAMEK_OVERENI_JADRO_PRISNE = ['ock.souhrn.priplatkyCena', 'ock.souctySekci.volitelne.sMarzi'];

/* Porovná výsledek ze zámku s přepočtem. Obě strany mají projít JSONem
 * (klientská jím prošla cestou po síti — NaN je v ní null). Čísla se srovnávají
 * s tolerancí na poslední bit, ne na koruny: jádro používá jen sčítání,
 * násobení a zaokrouhlení, takže stejný kód nad stejnými daty dává shodu
 * přesnou a každý skutečný rozdíl je rozdíl. Vrací počet rozdílů a prvních
 * `max` cest — cesty, ne hodnoty: výsledek nese i náklady firmy.
 *
 * JEN PENÍZE A MNOŽSTVÍ (P6 / K15-N67, 25. 9. 2026). Do té doby se porovnával
 * celý strom znak po znaku — i názvy položek, dodatkové texty, příznaky a klíče,
 * které přidala nebo ubrala jiná verze aplikace. Lišta zámku pak u poctivé
 * nabídky hlásila „čísla nesouhlasí", stačilo tisknout ze stránky načtené před
 * nasazením nové verze. Teď platí:
 *   – porovnávají se ČÍSLA (peníze, množství, hodiny); číslo proti čemukoli
 *     jinému (null z NaN, text) je rozdíl,
 *   – texty a příznaky (ano/ne) se neporovnávají,
 *   – klíč, který je jen v jednom výsledku, se přeskočí — kromě jádra
 *     (ZAMEK_OVERENI_JADRO), to musí mít obě strany,
 *   – řádky se párují podle názvu (`origNazev`, `nazev`, `key`), když jsou
 *     v obou polích jednoznačné: položka navíc v jedné verzi pak ostatní
 *     řádky neposune; jinak po pořadí. Řádek jen na jedné straně rozdílem
 *     není — jeho částka se promítne do součtů, a ty se porovnávají. */
function zamekVysledekRozdily(klient, server, max, opts) {
  const lim = max || 5;
  const prisne = !!(opts && opts.prisne);
  const out = { pocet: 0, cesty: [] };
  const pridej = (c) => { out.pocet++; if (out.cesty.length < lim) out.cesty.push(c); };
  const stejneCislo = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const cislo = (x) => typeof x === 'number';
  const idRadku = (o) => {
    if (!o || typeof o !== 'object' || Array.isArray(o)) return '';
    for (const k of ['origNazev', 'nazev', 'key']) if (typeof o[k] === 'string' && o[k]) return k + ':' + o[k];
    return '';
  };
  const podleId = (pole) => {
    const m = new Map();
    for (const x of pole) { const id = idRadku(x); if (!id || m.has(id)) return null; m.set(id, x); }
    return m;
  };
  /* B232 (audit 20. 11. 2026): v přísném porovnání nesmí číslo chybět ani
   * přebývat — klíč (nebo hodnota null) jen na jedné straně, pod kterým je
   * číslo, je rozdíl. Dřív prošel výsledek, ze kterého klient vypustil 782
   * z ~790 čísel (controlling pak ukázal náklad 0) nebo do něj číslo přidal
   * (řádek můstků v dokumentu). Volné porovnání (starší zámky, obnova) beze změny. */
  const maCislo = (x, h) => {
    if (cislo(x)) return true;
    if (!x || typeof x !== 'object' || (h || 0) > 40) return false;
    return Object.keys(x).some(k => maCislo(x[k], (h || 0) + 1));
  };
  const projdi = (a, b, c) => {
    /* B146 (audit 12. 10. 2026): v přísném porovnání je pole řádků proti
     * čemukoli jinému (objekt, null, chybějící klíč) rozdíl — tatáž verze
     * dává týž tvar; podvržené řádky (ock.priplatky) se změnou tvaru
     * schovaly a součty zůstaly. */
    if (prisne && Array.isArray(a) !== Array.isArray(b)) { pridej(c); return; }
    if (a === undefined || b === undefined) return;          // klíč jen v jednom výsledku
    if (cislo(a) || cislo(b)) { if (!(cislo(a) && cislo(b) && stejneCislo(a, b))) pridej(c); return; }
    /* Revize Fable R3: v přísném porovnání je objekt / pole s číslem proti
     * čemukoli, co objekt není (null, text, true…), rozdíl — dřív se podstrom
     * s čísly zaměnil za "x" a razítko bylo „shoda“ (B232). */
    if (prisne && (!!a && typeof a === 'object') !== (!!b && typeof b === 'object') && (maCislo(a) || maCislo(b))) { pridej(c); return; }
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return;   // texty, příznaky, null
    if (Array.isArray(a) !== Array.isArray(b)) return;       // jiný tvar = jiná verze, ne jiná čísla
    if (Array.isArray(a)) {
      const mb = podleId(b);
      const ma = mb && podleId(a);
      if (ma) {
        a.forEach((x, i) => {
          const y = mb.get(idRadku(x));
          if (y !== undefined) projdi(x, y, c + '[' + i + ']');
          else if (prisne) pridej(c + '[' + i + ']');               // řádek jen v zámku (B119)
        });
        if (prisne) b.forEach(y => { if (!ma.has(idRadku(y))) pridej(c + '[chybí]'); });
        return;
      }
      if (prisne && a.length !== b.length) pridej(c + '.length');
      for (let i = 0; i < Math.min(a.length, b.length); i++) projdi(a[i], b[i], c + '[' + i + ']');
      return;
    }
    Object.keys(a).forEach(k => {
      if (Object.prototype.hasOwnProperty.call(b, k)) projdi(a[k], b[k], c + '.' + k);
      else if (prisne && (Array.isArray(a[k]) || maCislo(a[k]))) pridej(c + '.' + k);   // pole (B146) / číslo navíc (B232)
    });
    if (prisne) Object.keys(b).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(a, k) && (Array.isArray(b[k]) || maCislo(b[k]))) pridej(c + '.' + k);   // vynechané pole (B146) / číslo (B232)
    });
  };
  ZAMEK_OVERENI_CASTI.forEach(k => projdi(klient ? klient[k] : undefined, server ? server[k] : undefined, k));
  const hodnota = (o, cesta) => cesta.split('.').reduce((x, k) => (x && typeof x === 'object') ? x[k] : undefined, o);
  (prisne ? ZAMEK_OVERENI_JADRO.concat(ZAMEK_OVERENI_JADRO_PRISNE) : ZAMEK_OVERENI_JADRO).forEach(cesta => {
    if (hodnota(klient, cesta) === undefined || hodnota(server, cesta) === undefined) pridej(cesta);
  });
  return out;
}

/* Razítko ověření zmrazeného výsledku (B59). Píše ho VÝHRADNĚ server při
 * prvním uložení zámku; klient ho nepodvrhne ani nesmaže — při každém dalším
 * uložení se přenáší z uložené verze. Stav:
 *   'shoda'       výsledek odpovídá datům varianty,
 *   'nesouhlasi'  neodpovídá: upravený klient, nebo stránka se starším jádrem
 *                 (těsně po nasazení); `klient` a `server` říkají, které verze,
 *   'chyba'       server výsledek nepřepočítal, takže ho neověřil.
 * Zámek bez zmrazeného výsledku razítko nedostane (null): dokumenty ho
 * počítají z dat, která server hlídá sám. */
/* `opts.prisne` (B119): nový zámek při uložení se porovnává VŽDY přísně.
 * Verzi ve výsledku (`build`) posílá klient, takže se podle ní o režimu
 * rozhodovat nesmí (revize 6. 10. 2026: jiný `build` = volné porovnání
 * = obchvat). Stránka načtená před nasazením, která má jiný tvar výsledku,
 * dostane „nesouhlasí" — hláška po uložení radí obnovit stránku (Ctrl+F5)
 * a vytisknout znovu; to je poctivější než mlčky přijatý podvrh. */
function zamekOvereni(v, jekly, verzeServeru, kdy, opts) {
  const z = zamekInfo(v);
  if (!z || !z.vysledek) return null;
  const zaklad = { kdy: kdy || new Date().toISOString(), server: String(verzeServeru || ''),
                   klient: String(z.vysledek.build || '').slice(0, 40) };
  const prisne = !!(opts && opts.prisne);
  const server = zamekVysledekSpocti(v, jekly, '');
  if (!server) return Object.assign({ stav: 'chyba', rozdilu: 0, cesty: [] }, zaklad);
  /* Výsledek od klienta může být cokoli, co projde JSONem — ani patologický
   * tvar nesmí shodit uložení; skončí jako „neověřeno". */
  let r;
  try { r = zamekVysledekRozdily(JSON.parse(JSON.stringify(z.vysledek)), JSON.parse(JSON.stringify(server)), 5, { prisne }); }
  catch (e) { return Object.assign({ stav: 'chyba', rozdilu: 0, cesty: [] }, zaklad); }
  return Object.assign({ stav: r.pocet ? 'nesouhlasi' : 'shoda', rozdilu: r.pocet, cesty: r.cesty }, zaklad);
}

/* Věta o sporném razítku pro lištu zámku a pro hlášku po uložení. Prázdno =
 * není co říct (shoda, žádné razítko, starší zámek). */
function zamekOvereniText(ov) {
  if (!ov || typeof ov !== 'object') return '';
  const verze = 'výsledek spočítala verze aplikace ' + (ov.klient || 'neuvedená')
    + ', server běžel na ' + (ov.server || 'neznámé verzi');
  const n = +ov.rozdilu || 0;
  const rozdilu = n + (n === 1 ? ' rozdíl' : (n >= 2 && n <= 4) ? ' rozdíly' : ' rozdílů');
  if (ov.stav === 'nesouhlasi')
    return 'Čísla této odeslané nabídky nesouhlasí s výpočtem serveru z jejích dat ('
      + rozdilu + '; ' + verze + '). Dokumenty se dál tisknou tak, '
      + 'jak nabídka odešla — rozpor je zapsaný v jejím zámku.';
  if (ov.stav === 'chyba')
    return 'Čísla této odeslané nabídky server při uzamčení nepřepočítal, takže je neověřil ('
      + verze + ').';
  return '';
}

/* RJ (#704-2, J. V. 22. 11. 2026): hláška odmítnutí NOVÉHO zámku, jehož čísla
 * nesouhlasí s výpočtem serveru (409, kód `zamekNesouhlasi`). Stejný text
 * vrací server a ukazuje klient (online_ui.js) — srozumitelně, s radou Ctrl+F5. */
function zamekNesouhlasiText(cislo, ov) {
  const n = +(ov && ov.rozdilu) || 0;
  const rozdilu = n + (n === 1 ? ' rozdíl' : (n >= 2 && n <= 4) ? ' rozdíly' : ' rozdílů');
  return 'Neuloženo: čísla odeslané nabídky ' + (cislo || '') + ' nesouhlasí s výpočtem serveru (' + rozdilu
    + '; výsledek spočítala verze aplikace ' + ((ov && ov.klient) || 'neuvedená') + ', server běží na '
    + ((ov && ov.server) || 'neznámé verzi') + '). Stránka má nejspíš starší verzi aplikace. Obnovte stránku '
    + '(Ctrl+F5), otevřete zakázku znovu ze serveru a nabídku vytiskněte znovu — dokument z tohoto tisku zákazníkovi neposílejte.';
}

/* Odemknutí je výjimka, ne běžný krok: smí ho udělat jen správce a musí
 * uvést důvod. Původní zámek se neztrácí – uloží se do historie odemčení,
 * aby zůstalo dohledatelné, co a kdy bylo odesláno. */
/* OP30 (#853, J. V. 1. 12. 2026): `opts.op30` = oprava autorem v lhůtě 30 min
 * od prvního tisku (op30Posud). Záznam nese `op30: true`; kdo/kdy, kopii zámku
 * a začátek lhůty přepíše server (zakazka_kontrola.mjs). */
function odemkniVariantu(v, opts) {
  opts = opts || {};
  if (!v) return { ok: false, duvod: 'varianta neexistuje' };
  if (!variantaUzamcena(v)) return { ok: false, duvod: 'varianta není zamčená' };
  if (!opts.jeAdmin && !opts.op30) return { ok: false, duvod: 'odemknout smí jen správce' };
  const duvod = String(opts.duvod || '').trim();
  if (!duvod) return { ok: false, duvod: 'bez uvedení důvodu odemknout nelze' };

  if (!Array.isArray(v.odemceni)) v.odemceni = [];
  const zaznam = {
    kdy: opts.kdy || new Date().toISOString(),
    kdo: opts.kdo || '',
    duvod,
    zamek: v.zamek,
  };
  if (opts.op30) zaznam.op30 = true;
  v.odemceni.push(zaznam);
  v.zamek = null;
  return { ok: true, duvod: '' };
}

/* ---------- OP30 — OPRAVA VYTIŠTĚNÉ NABÍDKY DO 30 MIN (#853) ----------
 *
 * J. V. 1. 12. 2026 (cesta B): zámek vzniká dál hned při tisku. AUTOR zakázky
 * smí odeslanou variantu sám odemknout do 30 minut od PRVNÍHO tisku — čas
 * určuje server (`zamek.prijato`, razítko K40-S1), ne prohlížeč. Odemykat smí
 * opakovaně, ale jen v té lhůtě; nový tisk lhůtu neprodlužuje (začátek =
 * nejstarší `prijato` přes aktuální zámek i zámky v historii odemčení).
 * Nikdy u prodané nabídky (varianta ani zakázka) ani po tisku SoD (v kterémkoli
 * zámku varianty). Číslo nabídky zůstává stejné (op30CisloZmena).
 * Zámek bez `prijato` (starší, obnova ze souboru) = lhůta neplatí — odemkne jen
 * administrátor (B3). Server volá s časem serveru; obrazovka jen ukazuje zbytek. */
const OP30_LHUTA_MS = 30 * 60 * 1000;
const OP30_VAROVANI = 'Pokud už nabídka odešla zákazníkovi, vytvořte novou variantu.';

function op30Cas(x) {
  if (typeof x !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x)) return NaN;
  const t = Date.parse(x);
  return Number.isFinite(t) ? t : NaN;
}
/* Zámky varianty: aktuální + zámky uložené v historii odemčení. */
function op30Zamky(v) {
  const z = [];
  if (v && v.zamek && typeof v.zamek === 'object') z.push(v.zamek);
  ((v && Array.isArray(v.odemceni)) ? v.odemceni : []).forEach(o => {
    if (o && o.zamek && typeof o.zamek === 'object') z.push(o.zamek);
  });
  return z;
}
/* Začátek lhůty (ms) = nejstarší `prijato`; kterýkoli zámek bez platného
 * `prijato` (pořízený před K40-S1 nebo ze souboru) → NaN (lhůta neplatí). */
function op30LhutaOd(v) {
  const zamky = op30Zamky(v);
  if (!zamky.length) return NaN;
  let min = Infinity;
  for (const z of zamky) {
    const t = op30Cas(z.prijato);
    if (!Number.isFinite(t)) return NaN;
    if (t < min) min = t;
  }
  return min;
}
function op30SodVytistena(v) {
  return op30Zamky(v).some(z => [z.typ].concat((Array.isArray(z.tisky) ? z.tisky : []).map(t => t && t.typ))
    .some(t => ZAMEK_KRYCI_SMLOUVY.indexOf(t) >= 0));
}
/* Smí `ja` (relace / ONLINE_STAV.ja) variantu `v` zakázky `zak` odemknout
 * k opravě? `tedMs` = čas (server: Date.now()). → { smi, duvod, zbyvaMs, lhutaOd } */
function op30Posud(zak, v, ja, tedMs) {
  const ne = (duvod) => ({ smi: false, duvod, zbyvaMs: 0, lhutaOd: '' });
  if (!v || !variantaUzamcena(v)) return ne('varianta není odeslaná (zamčená)');
  if (variantaProdana(v) || (typeof prodStav === 'function' && prodStav(zak)))
    return ne('prodaná nabídka se k opravě neodemyká — pokračujte novou variantou');
  if (op30SodVytistena(v)) return ne('po tisku smlouvy o dílo se nabídka k opravě neodemyká — pokračujte novou variantou');
  const autor = String((zak && zak.autor) || '').trim().toLowerCase();
  const email = String((ja && ja.email) || '').trim().toLowerCase();
  if (!autor || !email || autor !== email) return ne('opravit odeslanou nabídku v lhůtě 30 minut smí jen její autor');
  const od = op30LhutaOd(v);
  if (!Number.isFinite(od)) return ne('u této nabídky server čas prvního tisku nezná — opravu v lhůtě nelze použít');
  const ted = Number(tedMs);
  if (!Number.isFinite(ted)) return ne('čas není známý');
  const zbyva = od + OP30_LHUTA_MS - ted;
  if (zbyva <= 0) return ne('lhůta 30 minut od prvního tisku uplynula — pokračujte novou variantou');
  return { smi: true, duvod: '', zbyvaMs: Math.min(zbyva, OP30_LHUTA_MS), lhutaOd: new Date(od).toISOString() };
}
/* Poslední odemčení varianty je oprava OP30 (záznam s op30 od serveru)? */
function op30Posledni(v) {
  const o = (v && Array.isArray(v.odemceni) && v.odemceni.length) ? v.odemceni[v.odemceni.length - 1] : null;
  return (o && typeof o === 'object' && o.op30 === true) ? o : null;
}
/* Číslo zůstává stejné: varianta odemčená k opravě (OP30) a dosud nezamčená
 * nesmí dostat jiné číslo z papíru, než neslo odemčené odeslání. '' = v pořádku. */
function op30CisloZmena(zak, v) {
  if (!v || variantaUzamcena(v)) return '';
  const o = op30Posledni(v);
  const z = o && o.zamek;
  if (!z || z.cisloPapir !== true || !z.cislo) return '';
  if (zamekCisloSedi(zak, Object.assign({}, v, { zamek: z }))) return '';
  const ted = String(zamekCisloPapir(zak, v, z.typ) || '');
  return ted === String(z.cislo) ? ''
    : 'nabídka ' + z.cislo + ' je odemčená k opravě v lhůtě 30 minut — číslo nabídky zůstává stejné (teď ' + (ted || 'prázdné') + ')';
}
/* Zbývající čas lhůty pro obrazovku: „12 min“, pod minutu „méně než minuta“. */
function op30ZbyvaText(ms) {
  const m = Math.floor(Math.max(0, Number(ms) || 0) / 60000);
  return m >= 1 ? m + ' min' : 'méně než minuta';
}

/* ---------- otisk odeslaných částek ----------------------------------- */

/* Záměrně jen souhrnná čísla, ne hluboká kopie celé varianty: zakázka se
 * ukládá do JSON a plný snapshot u každého tisku by ji nafoukl. Tvar je
 * shodný s metrikami porovnání variant (POROVNANI_METRIKY), takže se otisk
 * dá zobrazit stejnými formátovači. */
/* DPH v otisku po částech (audit 1. 8. 2026, N3) – stejné klíče jako
 * v POROVNANI_METRIKY. Starší zámky nesou dphSazba/dphKc z doby jediné
 * sazby; zůstávají, jak byly pořízeny – otisk se zpětně nepřepisuje. */
/* Do otisku patří obě slevy zvlášť (#134, 12. 8. 2026): kdyby se hlídala jen
 * jedna, dalo by se u odeslané nabídky přepsat procento u té druhé a otisk by
 * mlčel. */
const ZAMEK_OTISK_POLE = ['ockZaklad', 'slevaPct', 'slevaKc', 'ockPoSleve',
                          'projZaklad', 'slevaProjPct', 'slevaProjKc',
                          'projCelkem', 'celkemBezDph',
                          'dphOckSazba', 'dphOckKc', 'dphProjSazba', 'dphProjKc',
                          'celkemSDph', 'priplatky'];

function zamekOtisk(hodnoty) {
  const o = {};
  ZAMEK_OTISK_POLE.forEach(k => {
    const h = hodnoty ? hodnoty[k] : null;
    o[k] = (typeof h === 'number' && isFinite(h)) ? h : null;
  });
  return o;
}

function zamekOtiskZPorovnani(porovnani, id) {
  const sl = ((porovnani && porovnani.varianty) || []).find(x => x.id === id);
  return zamekOtisk(sl ? sl.hodnoty : null);
}

/* ---------- migrace --------------------------------------------------- */

/* Doplní nová pole do zakázek uložených před zavedením zámku.
 *
 * Přípony: první varianta zůstává na holém čísle zakázky, další dostanou
 * .2, .3 … v pořadí, v jakém jsou v zakázce — číslo, které jim tiskly
 * dokumenty (#320, 22. 9. 2026; původní migrace z #34 rozdávala .1, .2 …
 * a číslo v zámku se tím rozešlo s číslem na papíře).
 *
 * Funkce je idempotentní – opakované volání už nic nemění. */
function zajistiZamek(zak) {
  if (!zak || !Array.isArray(zak.varianty)) return zak;

  /* JEDNO ČÍSLO VARIANTY (#320). Zakázka uložená před 22. 9. 2026 se
   * JEDNOU přečísluje podle pořadí: první varianta holé číslo, další .2, .3 …
   * — přesně to číslo, které jí dosud tiskly dokumenty (cisloSVariantou
   * číslovala podle pořadí). Týká se to i odeslaných variant: jejich papír
   * nesl číslo podle pořadí, ne podle staré přípony. Zámku samotného se to
   * nedotkne — `zamek.cislo` zůstává, jak byl pořízen (je v klíči zámku),
   * a server u takového zámku hlídá jen základ čísla (B56).
   *
   * Značka zak.priponySchema zajistí, že se to stane jednou: po smazání
   * varianty se už NEpřečísluje — právě to posouvání čísel byla chyba.
   * Nová zakázka značku nese od založení (novaZakazka). */
  if (zak.priponySchema !== PRIPONY_SCHEMA) {
    zak.varianty.forEach((v, i) => { v.pripona = i === 0 ? 0 : i + 1; });
    zak.priponaMax = zak.varianty.length > 1 ? zak.varianty.length : 0;
    zak.priponySchema = PRIPONY_SCHEMA;
  }

  // Přípony, které chybí (varianta přidaná mimo klonujVariantu): podle
  // pořadí, ale vždy nad dosavadní maximum, aby se číslo neopakovalo.
  const zname = zak.varianty.filter(v => typeof v.pripona === 'number');
  let volne = Math.max(0, ...zname.map(variantaPripona),
                       (typeof zak.priponaMax === 'number' && isFinite(zak.priponaMax))
                         ? Math.floor(zak.priponaMax) : 0);
  /* Varianta bez přípony NA PRVNÍM MÍSTĚ je první varianta zakázky: holé
   * číslo, pokud ho v zakázce ještě nikdo nemá (P1 / K13-N53, 24. 9. 2026).
   * Dřív dostala 0 jen tehdy, když příponu neměla žádná varianta — po klonu
   * založeném před prvním uložením (klon .2) tak vytištěná varianta 1
   * dostala .3 a server obchodníkovi uložení odmítl (B56). */
  const nulaObsazena = zname.some(v => variantaPripona(v) === 0);
  zak.varianty.forEach((v, i) => {
    if (typeof v.pripona === 'number') return;
    if (i === 0 && !nulaObsazena) { v.pripona = 0; return; }
    volne = Math.max(volne + 1, i + 1);
    v.pripona = volne;
  });

  let max = 0;
  zak.varianty.forEach(v => {
    v.pripona = variantaPripona(v);
    if (v.pripona > max) max = v.pripona;
    if (v.zamek && v.zamek.zamceno) {
      if (!Array.isArray(v.zamek.tisky) || !v.zamek.tisky.length)
        v.zamek.tisky = [{ kdy: v.zamek.kdy || '', typ: v.zamek.typ || '',
                           popis: v.zamek.popis || dokumentPopis(v.zamek.typ),
                           kdo: v.zamek.kdo || '' }];
    } else if (v.zamek != null) {
      v.zamek = null;   // rozbitý/nedokončený zápis zámku se nebere jako zámek
    } else {
      v.zamek = null;   // sjednocení undefined → null
    }
  });
  if (typeof zak.priponaMax !== 'number' || !isFinite(zak.priponaMax) || zak.priponaMax < max)
    zak.priponaMax = max;
  return zak;
}

/* ============================================================
 * ZÁMEK OTEVŘENÉ ZAKÁZKY — JEN PRO ČTENÍ (nález V23-B, 4. 9. 2026)
 *
 * Jiná věc než zámek vytištěné nabídky nahoře. Ten je TRVALÝ a patří k datům
 * (odeslaná nabídka je doklad). Tenhle je DOČASNÝ a patří k oknu: zakázka
 * otevřená z databáze začíná jen ke čtení, ať si ji jde prohlédnout, aniž by
 * se cokoli změnilo. Zadání J. V.: „stačí, aby si obchodník otevřel starší
 * zahraniční nabídku ‚jen se podívat‘, a uložená nabídka je tiše přepsaná."
 *
 * KDO SMÍ ODEMKNOUT (rozhodnutí J. V. 4. 9. 2026: „obchodník může své zakázky
 * odemykat"):
 *   – administrátor a vedoucí kohokoli,
 *   – obchodník zakázku, kterou sám založil (`zak.autor` = jeho e-mail),
 *   – zakázku BEZ autora smí odemknout každý: starší soubory a zakázky
 *     z doby před online databází autora nemají a jinak by je nešlo upravit,
 *   – bez přihlášení (aplikace ze souboru) se neptáme vůbec — není koho.
 *
 * Odemčení NEOTVÍRÁ uzamčenou (vytištěnou) variantu: ta má svůj vlastní
 * zámek a ten platí dál.
 * ============================================================ */
/* PŘÍPONA PRVNÍ VARIANTY — nález a oprava dat (K13-P1, 25. 9. 2026).
 *
 * Kód je opravený od 24. 9. (nová zakázka dává první variantě 0), ale
 * zakázky uložené předtím můžou mít u první varianty .3 místo holého čísla.
 * Do 25. 9. se to dalo opravit jen skriptem nad staženou zálohou
 * (podklady/K13_pripona_oprava.mjs); J. V.: „jak to mám udělat? nemůžeš to
 * provést ty?" — teď to administrátor udělá tlačítkem v Nastavení →
 * Databáze a logika je tady, jedna pro skript i pro aplikaci.
 *
 * „První varianta" = nejstarší (`vytvoreno`), která nevznikla klonem ani
 * jako alternativa. Nález vrací null, když je v pořádku. */
function priponaPrvniNalez(zak) {
  if (!zak || !Array.isArray(zak.varianty) || !zak.varianty.length) return null;
  const puvodni = zak.varianty.filter(v => v && !v.klonZ && !v.alternativaZ);
  if (!puvodni.length) return null;
  const prvni = puvodni.slice().sort((a, b) => String(a.vytvoreno || '').localeCompare(String(b.vytvoreno || '')))[0];
  if (!(typeof prvni.pripona === 'number' && prvni.pripona > 0)) return null;
  return {
    id: prvni.id, nazev: prvni.nazev || prvni.id, pripona: prvni.pripona,
    zamcena: variantaUzamcena(prvni),
    cisloVZamku: (prvni.zamek && prvni.zamek.cislo) || '',
    /* Holé číslo už drží jiná varianta — oprava by vyrobila dvě stejná
     * čísla; tady musí rozhodnout člověk. */
    holeZabrane: zak.varianty.some(v => v && v !== prvni && (v.pripona === 0 || v.pripona == null)),
  };
}
/* Oprava na místě: první varianta dostane příponu 0. Uzamčenou (odeslanou)
 * variantu NEOPRAVUJE — zámek nese číslo z papíru a server jeho změnu
 * odmítne; postup je odemknout, opravit, znovu vytisknout. Vrací
 * { opraveno, duvod }. */
function priponaPrvniOprav(zak) {
  const n = priponaPrvniNalez(zak);
  if (!n) return { opraveno: false, duvod: 'v pořádku' };
  if (n.zamcena) return { opraveno: false, duvod: 'odeslaná (uzamčená) varianta — nejdřív odemknout' };
  if (n.holeZabrane) return { opraveno: false, duvod: 'holé číslo už má jiná varianta — rozhodne člověk' };
  const v = zak.varianty.find(x => x && x.id === n.id);
  v.pripona = 0;
  return { opraveno: true, duvod: '.' + n.pripona + ' → holé číslo' };
}

function zamekCteniSmiOdemknout(zak, ja) {
  if (!ja || !ja.email) return true;                    // offline / bez přihlášení
  if (ja.role === 'Administrátor' || ja.role === 'Vedoucí') return true;
  const autor = String((zak && zak.autor) || '').trim().toLowerCase();
  if (!autor) return true;                              // starší zakázka bez autora
  return autor === String(ja.email).trim().toLowerCase();
}

/* Věta pro toho, kdo odemknout nesmí. Prázdno = smí. */
function zamekCteniDuvod(zak, ja) {
  if (zamekCteniSmiOdemknout(zak, ja)) return '';
  const jmeno = String((zak && (zak.autorJmeno || zak.autor)) || '').trim();
  return 'Tuhle nabídku založil ' + (jmeno || 'jiný obchodník')
    + '. Upravit ji může on, vedoucí nebo administrátor.';
}

/* ---------- KTERÁ LIŠTA NAD ZAKÁZKOU (#404, J. V. 13. 10. 2026) ----------
 *
 * Do 13. 10. 2026 nad sebou svítily tři nezávislé lišty: žlutá záloha
 * z prohlížeče („Obnovit rozpracovanou kalkulaci / Zahodit zálohu"), oranžová
 * odeslaná varianta (s dlouhým textem a „Odemknout…") a modrá „jen ke čtení"
 * s „Odemknout k úpravám". J. V.: „Aktuálně je v tom chaos." Odsouhlasený
 * návrh (#404):
 *   1. neodeslaná zakázka → JEDINÁ žlutá lišta „Rozpracovaná zakázka …"
 *      s „Pokračovat v rozpracované zakázce" (obnoví novější zálohu
 *      z prohlížeče a odemkne režim jen ke čtení) a „Založit novou zakázku";
 *      „Zahodit zálohu" je malý odkaz;
 *   2. odeslaná zakázka → žádná žlutá lišta ani nabídka zálohy (záloha téže
 *      zakázky se tiše zahodí), jen jednořádková informace s Klonovat /
 *      Založit novou;
 *   3. s právem `zamek.odemknout` (dnes administrátor) navíc modrý pruh
 *      „Odemknout k úpravám" u odeslané nabídky;
 *   4. cizí neodeslaná zakázka → žlutá lišta jen se „Založit novou" a větou,
 *      kdo ji založil.
 * Rozhoduje se TADY (čistá funkce, Node test `test_lista_zakazky.js`);
 * obrazovka jen kreslí. Bezpečnost se nemění: režim čtení dál brání tichému
 * ukládání, mění se jen to, KTERÁ lišta ho ovládá.
 *
 * ODESLANÁ = OTEVŘENÁ (aktivní) VARIANTA JE ZAMČENÁ TISKEM. Klon odeslané
 * varianty je nová rozpracovaná práce a připomínat ji má smysl; a hlavně by
 * bez žluté lišty nešel odemknout režim čtení (výklad #404, výchozí volba).
 *
 * Vstup:  zak    otevřená zakázka,
 *         zaloha záloha z prohlížeče, kterou model zálohy (uloZalohaRozhodni)
 *                dovolil nabídnout — { kdy, cislo, nazevAkce, zakazka } — nebo null,
 *         ja     přihlášený uživatel (null = bez přihlášení),
 *         prava  { odemknout: smí odemknout odeslanou nabídku (matice zobrazení) },
 *         ctx    { cteni: zakázka je otevřená jen ke čtení,
 *                  otevrena: JSON otevřené zakázky }.
 * Výstup: { lista: 'zadna' | 'rozpracovana' | 'odeslana', … } — viz níže. */
function listaZakazkyAktivni(zak) {
  const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  return vs.find(v => v && v.id === zak.aktivni) || vs[0] || null;
}
function listaZakazkyCo(x) {
  return [x && x.cislo, x && x.nazevAkce].map(s => String(s || '').trim()).filter(Boolean).join(' · ');
}
/* Je záloha z téže zakázky? Zakázka nemá vlastní id — pozná se podle čísla
 * nabídky, a když číslo chybí v obou, podle názvu akce. */
function listaZalohaStejna(zak, zaloha) {
  if (!zak || !zaloha) return false;
  const n = s => String(s || '').trim().toLowerCase();
  if (n(zak.cislo) || n(zaloha.cislo)) return n(zak.cislo) === n(zaloha.cislo);
  return !!n(zak.nazevAkce) && n(zak.nazevAkce) === n(zaloha.nazevAkce);
}
/* Záloha je novější než uložená zakázka. Bez razítka uložení (zakázka nikdy
 * neuložená) rozhoduje to, že se liší; nečitelný čas zálohy = radši nabídnout. */
function listaZalohaNovejsi(zaloha, razitko) {
  const tz = Date.parse((zaloha && zaloha.kdy) || '');
  const tr = Date.parse(razitko || '');
  if (Number.isNaN(tz) || Number.isNaN(tr)) return true;
  return tz > tr;
}

function listaZakazkyRozhodni(zak, zaloha, ja, prava, ctx) {
  const c = ctx || {};
  const p = prava || {};
  const v = listaZakazkyAktivni(zak);
  const zal = (zaloha && zaloha.zakazka) ? zaloha : null;
  const stejna = listaZalohaStejna(zak, zal);
  const nic = { lista: 'zadna', co: '', kdy: '', pokracovat: false, obnovit: false,
                zalozitNovou: false, zahodit: false, cizi: '', jinaZaloha: null,
                modra: false, zahoditTise: false, duvod: '' };

  /* 2 + 3: odeslaná nabídka. Záloha TÉŽE zakázky se tiše zahodí — obnovit
   * do odeslané varianty nejde a připomínat ji nemá smysl. Záloha JINÉ
   * zakázky zůstane v úložišti (nabídne se jindy), jen se teď neukazuje. */
  const odeslana = !!v && ((typeof variantaUzamcena === 'function') ? variantaUzamcena(v) : !!(v.zamek && v.zamek.zamceno));
  if (odeslana)
    return Object.assign({}, nic, { lista: 'odeslana', co: listaZakazkyCo(zak),
      modra: !!p.odemknout, zahoditTise: stejna, duvod: 'odeslaná nabídka' });

  /* 1 + 4: zakázka otevřená z databáze jen ke čtení. */
  if (c.cteni) {
    const smi = (typeof zamekCteniSmiOdemknout !== 'function') || zamekCteniSmiOdemknout(zak, ja);
    const obnovit = !!(stejna && smi && zal.zakazka !== c.otevrena
      && listaZalohaNovejsi(zal, zak && zak.uloRazitko));
    /* Záloha téže zakázky, která není novější než uložená verze, je
     * přežitá — v databázi je táž nebo novější práce. */
    const prezita = !!(stejna && !obnovit && smi);
    return Object.assign({}, nic, {
      lista: 'rozpracovana',
      co: listaZakazkyCo(zak) || 'bez názvu',
      kdy: obnovit ? String(zal.kdy || '') : String((zak && zak.uloRazitko) || ''),
      pokracovat: smi, obnovit, zalozitNovou: true,
      zahodit: !!(zal && smi && !prezita),
      cizi: smi ? '' : ((typeof zamekCteniDuvod === 'function') ? zamekCteniDuvod(zak, ja) : 'Tuhle nabídku založil jiný obchodník.'),
      /* Záloha jiné zakázky se nabídne malým odkazem — Pokračovat patří
       * otevřené zakázce, ale o cizí práci z prohlížeče se přijít nesmí. */
      jinaZaloha: (zal && !stejna && smi) ? { co: listaZakazkyCo(zal) || 'bez názvu', kdy: String(zal.kdy || '') } : null,
      zahoditTise: prezita,
      duvod: smi ? (obnovit ? 'novější záloha v prohlížeči' : 'zakázka jen ke čtení') : 'cizí zakázka',
    });
  }

  /* Volná (odemčená) zakázka a v prohlížeči čeká záloha jiné práce —
   * typicky po startu aplikace. Pokračovat = obnovit zálohu. */
  if (zal && zal.zakazka !== c.otevrena)
    return Object.assign({}, nic, { lista: 'rozpracovana', co: listaZakazkyCo(zal) || 'bez názvu',
      kdy: String(zal.kdy || ''), pokracovat: true, obnovit: true, zalozitNovou: true,
      zahodit: true, duvod: 'záloha v prohlížeči' });

  return nic;
}

/* TX #808 (K62-N1): JEDINOU změnou proti uložené verzi je záznam DOTISKU — nové položky
 * `zamek.tisky` u varianty, která už v uložené verzi zamčená byla (staré záznamy beze
 * změny, jen přibyly na konci), a nové řádky protokolu (staré všechny zůstaly). Vše ostatní
 * stejné. Pak se smí uložit i zakázka otevřená jen ke čtení (onlineUloz) — dotisk nad
 * odeslanou nabídkou je povolená akce a záznam o něm se nesmí ztratit. Server hlídá
 * zmrazená data zámku sám (jako u prvního tisku). Čistá funkce: `ted` a `ulozeno` jsou
 * JSON text nebo objekt zakázky; vrací true / false. */
function zamekJenDotisk(ted, ulozeno) {
  const rozbal = x => {
    if (typeof x === 'string') { try { return JSON.parse(x); } catch (e) { return null; } }
    return (x && typeof x === 'object' && !Array.isArray(x)) ? JSON.parse(JSON.stringify(x)) : null;
  };
  const a = rozbal(ted), b = rozbal(ulozeno);
  if (!a || !b || !Array.isArray(a.varianty) || !Array.isArray(b.varianty)) return false;
  const stejne = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  let novy = false;
  /* zamek.tisky: u každé varianty uložená verze = začátek okna */
  for (const va of a.varianty) {
    const vb = b.varianty.find(x => x && va && x.id === va.id);
    if (!va || !vb) return false;
    if (va.zamek && typeof va.zamek === 'object') delete va.zamek.prijato;   // razítko serveru (K40-S1)
    if (vb.zamek && typeof vb.zamek === 'object') delete vb.zamek.prijato;
    const ta = va.zamek && Array.isArray(va.zamek.tisky) ? va.zamek.tisky : [];
    const tb = vb.zamek && Array.isArray(vb.zamek.tisky) ? vb.zamek.tisky : [];
    if (ta.length !== tb.length) {
      if (!(vb.zamek && vb.zamek.zamceno) || ta.length < tb.length || !stejne(ta.slice(0, tb.length), tb)) return false;
      /* Revize Fable N1: jen DOTISK — připsaný tisk smí být jen typu, který varianta v uložené verzi
       * už má (zamek.typ nebo dřívější tisky). První smlouva (sod / sodProj) u varianty, která ji
       * dosud netiskla, výjimkou neprojde. */
      const typy = new Set([vb.zamek.typ].concat(tb.map(t => t && t.typ)).filter(Boolean));
      if (!ta.slice(tb.length).every(t => t && typy.has(t.typ))) return false;
      novy = true;
    }
    if (va.zamek) delete va.zamek.tisky;
    if (vb.zamek) delete vb.zamek.tisky;
  }
  if (!novy) return false;
  /* protokol: všechny uložené řádky zůstaly (podle id), nové jen přibyly */
  const pa = Array.isArray(a.protokol) ? a.protokol : [], pb = Array.isArray(b.protokol) ? b.protokol : [];
  const ida = new Set(pa.map(z => z && z.id)), idb = new Set(pb.map(z => z && z.id));
  /* Přetečení PROTOKOL_MAX smí odříznout jen NEJSTARŠÍ uložené řádky (začátek); zbytek uložených
   * musí v okně být beze změny a ve stejném pořadí. */
  let k = 0;
  while (k < pb.length && !(pb[k] && ida.has(pb[k].id))) k++;
  const zbyle = pb.slice(k);
  if (!zbyle.every(z => z && ida.has(z.id)) || !stejne(pa.filter(z => z && idb.has(z.id)), zbyle)) return false;
  delete a.protokol; delete b.protokol;
  delete a.aktivni; delete b.aktivni;
  return stejne(a, b);
}

if (typeof module !== 'undefined')
  module.exports = { ZAMEK_JAZYKY, ZAMEK_JAZYK_TYPY, zamekJazykNorm, zamekMenaJazyka, zamekMenaOdeslani, zamekJazykServer, zamekJenDotisk, variantaCisloZ, variantaCisloDialog, ZAMEK_TYPY_PROJ, zamekCisloPapir, zamekCisloSedi, zamekCisloZobraz, nabidkaDatum, zamekDatumZeSymbolu, zamekDenPraha, zamekDatumPlatne, zamekDatumNabidkyProblem, ZAMEK_DATUM_NABIDKY_ZPET_DNI, zamekNesouhlasiText, zamekZpracovatelSnimek, zamekZakVzOdeslano, variantaProdana, ZAMEK_PRODANO_SOD_POLE, zamekProdanoSodVolne, zamekProdanoVzdyVolne, ZAMEK_PRODANO_ZAK_VOLNE, zamekZakSodVytistena, zamekZakProdanoVolna, ZAMEK_PRODANO_TERMINY, zamekProdanoTerminVolny, listaZakazkyRozhodni, listaZalohaStejna, listaZalohaNovejsi, zakazkaMaOdeslanou, zamekVysledek, vypocetZ, vypocetProjZ, zamekPrepoctenoDnes, kurzEurZ, ZAMEK_DOKUMENTY, dokumentZamyka, dokumentPopis,
                     zamekVysledekSpocti, ZAMEK_OVERENI_CASTI, ZAMEK_OVERENI_JADRO, ZAMEK_OVERENI_JADRO_PRISNE, zamekVysledekRozdily, zamekOvereni, zamekOvereniText,
                     zamekCteniSmiOdemknout, zamekCteniDuvod, priponaPrvniNalez, priponaPrvniOprav,
                     variantaPripona, dalsiPriponaVarianty, variantaCislo,
                     PRIPONY_SCHEMA, variantaPriponaVZakazce, zamekCisloZakladSedi,
                     klonujVariantu, zamekInfo, variantaUzamcena,
                     variantaEditovatelna, zamkniVariantu, odemkniVariantu, zamekKdyProblem,
                     OP30_LHUTA_MS, OP30_VAROVANI, op30LhutaOd, op30SodVytistena, op30Posud, op30Posledni, op30CisloZmena, op30ZbyvaText,
                     ZAMEK_OTISK_POLE, zamekOtisk, zamekOtiskZPorovnani,
                     zajistiZamek, ZAMEK_KRYCI_SMLOUVY, zamekTiskyTypy, zamekKryciOtevreny, zamekPrvniSmlouva,
                     zamekKryciPoleVNabidce, zamekKryciPoleVolne, zamekKryciPolePlnaMoc, zamekDataPorovnani, zamekJsonKanon, zamekDataRozdilCesta,
                     ZAMEK_KRYCI_PO_CN, zamekKryciPoleStav, zamekKryciKontaktPole, zamekSnimekBezKontaktu, zamekKryciPoleZname, zamekSnimekSpocti, zamekSnimek,
                     zamekDphVolna, zamekNabidkaPohled, zamekZakCesty, zamekSodHlavicky, zamekZakStav, zamekZakCestaZmrazena, zamekZakZmeny, zamekZakHlavickaOznac,
                     zamekZakRidici, ZAMEK_KRYCI_PO_SOD_VOLNE, ZAMEK_STRANA_CESTY, zamekStranaZnak, zamekStranaZmena, zamekStranaSnimek,
                     ZAMEK_CISLO_PROJ_CESTA, ZAMEK_CISLO_PROJ_HLASKA, zamekCisloProjZnak,
                     ZAMEK_CISLO_CESTA, ZAMEK_CISLO_PRODANE_HLASKA, zamekCisloProdaneZmena };
