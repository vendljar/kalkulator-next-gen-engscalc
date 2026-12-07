/* #871 (MT5, 4. 12. 2026) — OSIŘELÁ RUČNÍ POLOŽKA V SEKCI MŮSTKY.
 *
 * Ruční položka přidaná do sekce Můstky u zakázky bez skladebných můstků
 * (starý ceník, Model 1 nebo šachta bez můstků) se nepočítá — jádro sekci
 * MŮSTKY vede jen ve skladebném modelu (#560) — a dřív se to nikde neukázalo.
 * Nově: kontrola před tiskem „rucniPolozkaMustky" (jen varuje) a poznámka
 * v kalkulaci (rpMustkyOsireleVeta, UI mustkyOsirelePoznamka). Cena se NEMĚNÍ.
 *
 * Pojistka: před změnou kontrola ani rpMustkyOsirele neexistují (testy A–C
 * selžou), cena (D) projde i před změnou; po změně projde vše.
 * Smyšlený ceník (zkusebni_cenik.js). Spuštění: node src/test_871_mustky_osirele.js */
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
nacti('./preklad.js');
const E = nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
const RP = nacti('./rucni_polozky.js');
const K = require('./kontroly.js');
const J = require('./jekly.json');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };
const kop = x => JSON.parse(JSON.stringify(x));

const SKLADBA = { mustekRamBmKc: 10000, mustekPodlahaPlechM2Kc: 1000, mustekPodlahaPororostM2Kc: 1100, mustekPodlahaVanaM2Kc: 1200,
  mustekZabradliKovBmKc: 2000, mustekZabradliSkloBmKc: 5000, mustekKotveniDeskaKc: 3000, mustekKotveniSloupKc: 3100,
  mustekKotveniKonzolaKc: 3200, mustekZabradliSkloMontazHodBm: 1 };
const C354 = () => Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky());
const CSKL = () => Object.assign(C354(), SKLADBA);
const ZAD = (zm) => Object.assign(kop(E.DEFAULT_ZADANI), { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1 }, zm || {});
const RUCNI = { mustky: [{ nazev: 'Plech navíc', mnozstvi: 2, cena: 1500 }] };
const VETA1 = 'Ruční položka „Plech navíc" sekce Můstky se nepočítá — zakázka nemá skladebné můstky.';
const kontrola = (zad, r) => (K.kontrolyProved({ jazyk: 'cz', vysledek: r, zadani: zad }).nalezy || []).find(n => n.kod === 'rucniPolozkaMustky');

/* A) čistá funkce */
{
  const zBez = ZAD({ vlastniPolozky: kop(RUCNI) });
  const rBez = E.vypocet(kop(zBez), C354(), J, true);
  test('A: bez můstků → osiřelá položka', typeof RP.rpMustkyOsirele === 'function'
    && JSON.stringify(RP.rpMustkyOsirele(zBez, rBez)) === '["Plech navíc"]', typeof RP.rpMustkyOsirele === 'function' && RP.rpMustkyOsirele(zBez, rBez));
  test('A: věta pro jednu položku', typeof RP.rpMustkyOsireleVeta === 'function' && RP.rpMustkyOsireleVeta(['Plech navíc']) === VETA1);
  test('A: věta pro dvě položky (množné číslo)', typeof RP.rpMustkyOsireleVeta === 'function'
    && RP.rpMustkyOsireleVeta(['A', 'B']) === 'Ruční položky „A" a „B" sekce Můstky se nepočítají — zakázka nemá skladebné můstky.');
  test('A: bez položek prázdná věta', typeof RP.rpMustkyOsireleVeta === 'function' && RP.rpMustkyOsireleVeta([]) === '');
  test('A: vypnutý řádek (bez názvu i množství) se nehlásí, bez názvu s množstvím ano', typeof RP.rpMustkyOsirele === 'function'
    && JSON.stringify(RP.rpMustkyOsirele({ vlastniPolozky: { mustky: [{ nazev: '', mnozstvi: 0 }, { nazev: ' ', mnozstvi: 1 }] } }, rBez)) === '["bez názvu"]');
  test('A: bez výsledku nic', typeof RP.rpMustkyOsirele === 'function' && RP.rpMustkyOsirele(zBez, null).length === 0);
}

/* B) kontrola před tiskem — bez můstků, starý ceník (#354, Model 1 i 2) */
{
  const z0 = ZAD({ vlastniPolozky: kop(RUCNI) });
  const n0 = kontrola(z0, E.vypocet(kop(z0), C354(), J, true));
  test('B: šachta bez můstků → kontrola rucniPolozkaMustky s větou', n0 && n0.text.indexOf(VETA1) === 0, n0);
  test('B: kontrola jen varuje (tisk nezastaví)', n0 && n0.uroven !== 'zabrana' && n0.uroven !== K.KONTROLY_UROVEN_ZABRANA, n0 && n0.uroven);
  const z1 = ZAD({ mustky: [{ ks: 2, delkaMm: 1200 }], vlastniPolozky: kop(RUCNI) });
  const n1 = kontrola(z1, E.vypocet(kop(z1), C354(), J, true));
  test('B: můstky se starým ceníkem (#354, bez skladby) → kontrola', n1 && n1.text.indexOf(VETA1) === 0, n1);
  const n2 = kontrola(z1, E.vypocet(kop(z1), CSKL(), J, false));
  test('B: Model 1 i se skladebným ceníkem → kontrola', n2 && n2.text.indexOf(VETA1) === 0, n2);
}

/* C) skladebné můstky: položka se počítá, kontrola mlčí */
{
  const z = ZAD({ mustky: [{ ks: 2, delkaMm: 1200 }], vlastniPolozky: kop(RUCNI) });
  const r = E.vypocet(kop(z), CSKL(), J, true);
  test('C: skladebný model počítá ruční položku v sekci MŮSTKY', r.mustky.skladebny && r.sekce.mustky.some(x => x.vlastni && x.nazev === 'Plech navíc'));
  test('C: skladebný model — kontrola mlčí', !kontrola(z, r));
  test('C: skladebný model — rpMustkyOsirele prázdné', typeof RP.rpMustkyOsirele === 'function' && RP.rpMustkyOsirele(z, r).length === 0);
  const zBez = ZAD({ mustky: [{ ks: 2, delkaMm: 1200 }] });
  test('C: bez ruční položky v Můstcích kontrola mlčí', !kontrola(zBez, E.vypocet(kop(zBez), C354(), J, true)));
}

/* D) cena beze změny: osiřelá položka do ceny nevstupuje (jako dosud) */
{
  const s = (z) => E.vypocet(kop(z), C354(), J, true).souhrn;
  const a = s(ZAD()), b = s(ZAD({ vlastniPolozky: kop(RUCNI) }));
  test('D: cena se osiřelou položkou nemění', JSON.stringify(a) === JSON.stringify(b));
}

console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
process.exit(fail ? 1 : 0);
