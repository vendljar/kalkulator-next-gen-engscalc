/* #857 PN1 — JÁDRO „Pipedrive – nepřeneseno“ (src/pd_neprenes.js), rozhodnutí J. V.
 * 2. 12. 2026 O1–O8, revize FABLE 2 P1–P8 a U1–U4.
 *
 * Hlídá:
 *   1. tvar a očistu záznamu (cizí pole, špatný druh / důvod / id pryč);
 *   2. deduplikaci (druh × varianta × zámek → pocet, poslední věta);
 *   3. strop 20: uzavřené vypadávají od nejstaršího, otevřené nikdy, 21. otevřený ne;
 *   4. uzavření jen svého druhu × varianty × zámku (P5);
 *   5. odvozené spouštěče O1 / O8 / P3 s hranou 29 / 31 min (U3), O2, O3,
 *      „Nezapisovat“ (O4), „jen poznámka“ (ne-řídící, prodaná), kdo = tiskař
 *      / prodávající (U2), ne ukládající;
 *   6. zastaralé (P4) a přepojení (U4: zruší staré, lhůta pro nový deal znovu);
 *   7. značka rejstříku a rejstřík (klíč jen u zakázky se záznamem);
 *   8. text zrcadla bez cen a hodnot; připomínka typu pipedrive z UI nejde,
 *      obnova jen s autorem 'system', retence otevřené nesmaže, viditelnost.
 *
 * Pojistka: před PN1 sada padá (src/pd_neprenes.js neexistuje, pripominkaSystemova
 * chybí, rejstřík klíč pn nezná).
 *
 * Spuštění: cd src && node test_pn_neprenes.js */
const fs = require('fs');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };
const eq = (n, a, b) => test(n, JSON.stringify(a) === JSON.stringify(b), { dostal: a, cekal: b });

let N = {};
try { N = require('./pd_neprenes.js'); } catch (e) { N = {}; }
test('src/pd_neprenes.js existuje a exportuje pdNeprenesZaloz', typeof N.pdNeprenesZaloz === 'function');
const P = require('./pripominky.js');
const ULO = require('./uloziste.js');
const f = (n) => (typeof N[n] === 'function' ? N[n] : () => { throw new Error('chybí ' + n); });
const zkus = (n, fn) => { try { fn(); } catch (e) { test(n + ' (výjimka)', false, String(e && e.message)); } };

const build = fs.readFileSync(__dirname + '/../build.py', 'utf8');
test('build.py skládá pd_neprenes.js', /'pd_neprenes\.js'/.test(build));
const jm = fs.readFileSync(__dirname + '/../netlify/lib/jadro_moduly.cjs', 'utf8');
test('server (jadro_moduly.cjs) načítá pd_neprenes.js', /src\/pd_neprenes\.js/.test(jm));

const T0 = Date.parse('2026-12-10T08:00:00.000Z');
const MIN = 60 * 1000;
const iso = (t) => new Date(t).toISOString();
const ZPR = { email: 'petra@priklad.cz', jmeno: 'Petra Ukázková' };
function zakazka(o = {}) {
  return Object.assign({ cislo: 'OPR-CN-501', autor: 'petra@priklad.cz', pdDealId: '501', varianty: [
    { id: 'v1', nazev: 'A', ridici: true, zamek: { zamceno: true, typ: 'nabidka', kdy: iso(T0), prijato: iso(T0), cislo: 'OPR-CN-501',
      zpracovatel: ZPR, kdo: 'Petra Ukázková <petra@priklad.cz>' } },
    { id: 'v2', nazev: 'B', zamek: { zamceno: true, typ: 'nabidka', kdy: iso(T0 + MIN), prijato: iso(T0 + MIN), cislo: 'OPR-CN-501.2', zpracovatel: ZPR } },
  ] }, o);
}
const CTX = { aktivni: true, od: T0 - 3600 * 1000 };

/* 1. tvar a očista */
zkus('očista', () => {
  const z = zakazka();
  const r = f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501', cislo: 'OPR-CN-501',
    kdo: { email: 'Petra@Priklad.cz', jmeno: '<b>Petra</b>' }, veta: 'x'.repeat(400), pole: ['hodnota', 'bad key', 'cisloNabidky'] }, T0);
  test('založí PN-1', r.novy === true && r.zaznam.id === 'PN-1' && z.pdNeprenes.zaznamy.length === 1);
  eq('kdo očištěný (e-mail malými, bez <>)', r.zaznam.kdo, { email: 'petra@priklad.cz', jmeno: 'bPetra/b' });
  test('věta nejvýš 300 znaků', r.zaznam.posledni.veta.length === 300);
  eq('pole jen platné klíče', r.zaznam.pole, ['hodnota', 'cisloNabidky']);
  const n = f('pdNeprenesNorm')({ zaznamy: [{ id: 'PN-1', druh: 'x', duvod: 'spojeni', stav: 'otevreny', kdy: iso(T0) },
    { id: 'XX', druh: 'odeslani', duvod: 'spojeni', stav: 'otevreny', kdy: iso(T0) },
    { id: 'PN-2', druh: 'odeslani', duvod: 'spojeni', stav: 'otevreny', kdy: iso(T0), cena: 123456, hodnoty: { a: 1 } }], cizi: 1 });
  test('neplatný druh a id pryč, cizí pole pryč', n.zaznamy.length === 1 && n.zaznamy[0].id === 'PN-2' && n.zaznamy[0].cena === undefined
    && n.zaznamy[0].hodnoty === undefined && n.cizi === undefined, n);
  test('prázdný kontejner = null', f('pdNeprenesNorm')({ zaznamy: [] }) === null && f('pdNeprenesNorm')('x') === null);
  test('neznámý druh se nezaloží', !!f('pdNeprenesZaloz')(zakazka(), { druh: 'cena', duvod: 'spojeni' }, T0).chyba);
});

/* 2. deduplikace */
zkus('deduplikace', () => {
  const z = zakazka();
  const u = { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' };
  f('pdNeprenesZaloz')(z, u, T0);
  const r2 = f('pdNeprenesZaloz')(z, Object.assign({}, u, { duvod: 'casLimit', veta: 'podruhé' }), T0 + MIN);
  test('druhé selhání téhož klíče = pocet 2, žádný nový', r2.novy === false && z.pdNeprenes.zaznamy.length === 1 && r2.zaznam.pocet === 2
    && r2.zaznam.posledni.veta === 'podruhé' && r2.zaznam.duvod === 'casLimit');
  f('pdNeprenesZaloz')(z, Object.assign({}, u, { druh: 'faze', duvod: 'vracena' }), T0);
  f('pdNeprenesZaloz')(z, Object.assign({}, u, { varianta: 'v2', zamekKdy: iso(T0 + MIN) }), T0);
  test('jiný druh / jiná varianta = vlastní záznam', z.pdNeprenes.zaznamy.length === 3);
  f('pdNeprenesUzavri')(z, { id: 'PN-1' }, 'zrusen', { kdo: { email: 'v@priklad.cz' }, pozn: 'ručně' }, T0);
  const r3 = f('pdNeprenesZaloz')(z, u, T0 + 2 * MIN);
  test('zrušený se znovu neotevře — nové selhání = nový záznam', r3.novy === true && r3.zaznam.id === 'PN-4'
    && z.pdNeprenes.zaznamy.find((x) => x.id === 'PN-1').stav === 'zrusen');
});

/* 3. strop 20 */
zkus('strop', () => {
  const z = zakazka();
  for (let i = 0; i < 20; i++) f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'x' + i, zamekKdy: iso(T0) }, T0);
  test('20 otevřených', z.pdNeprenes.zaznamy.filter((x) => x.stav === 'otevreny').length === 20);
  const r = f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'x99', zamekKdy: iso(T0) }, T0);
  test('21. otevřený se nezaloží (strop)', r.strop === true && z.pdNeprenes.zaznamy.length === 20);
  f('pdNeprenesUzavri')(z, { varianta: 'x0' }, 'dohran', {}, T0);
  f('pdNeprenesUzavri')(z, { varianta: 'x1' }, 'dohran', {}, T0);
  const r2 = f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'x99', zamekKdy: iso(T0) }, T0);
  test('po uzavření: nejstarší uzavřený vypadne, otevřené zůstanou', r2.novy && z.pdNeprenes.zaznamy.length === 20
    && !z.pdNeprenes.zaznamy.some((x) => x.id === 'PN-1') && z.pdNeprenes.zaznamy.some((x) => x.id === 'PN-2')
    && z.pdNeprenes.zaznamy.filter((x) => x.stav === 'otevreny').length === 19, z.pdNeprenes.zaznamy.map((x) => x.id + x.stav));
  test('čísla PN pokračují (n se nevrací)', r2.zaznam.id === 'PN-21');
  /* Nejstarší je OTEVŘENÝ, uzavřený až za ním — vypadnout smí jen uzavřený. */
  const y = zakazka();
  for (let i = 0; i < 20; i++) f('pdNeprenesZaloz')(y, { druh: 'odeslani', duvod: 'spojeni', varianta: 'y' + i, zamekKdy: iso(T0) }, T0);
  f('pdNeprenesUzavri')(y, { varianta: 'y5' }, 'dohran', {}, T0);
  f('pdNeprenesZaloz')(y, { druh: 'odeslani', duvod: 'spojeni', varianta: 'y99', zamekKdy: iso(T0) }, T0);
  test('strop: nejstarší otevřený zůstane, vypadne uzavřený PN-6', y.pdNeprenes.zaznamy.some((x) => x.id === 'PN-1')
    && !y.pdNeprenes.zaznamy.some((x) => x.id === 'PN-6') && y.pdNeprenes.zaznamy.length === 20, y.pdNeprenes.zaznamy.map((x) => x.id));
});

/* 4. uzavření jen svého (P5) */
zkus('uzavření', () => {
  const z = zakazka();
  f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0) }, T0);
  f('pdNeprenesZaloz')(z, { druh: 'prodej', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0) }, T0);
  f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v2', zamekKdy: iso(T0 + MIN) }, T0);
  const u = f('pdNeprenesUzavri')(z, { druh: 'odeslani', varianta: 'v1', zamekKdy: iso(T0) }, 'dohran', { kdo: { email: 'a@priklad.cz' } }, T0 + 5 * MIN);
  test('uzavře jen odeslání v1 × zámek', u.length === 1 && u[0].id === 'PN-1'
    && z.pdNeprenes.zaznamy.filter((x) => x.stav === 'otevreny').map((x) => x.id).join() === 'PN-2,PN-3');
  test('uzavrel kdo / kdy', u[0].uzavrel.kdo.email === 'a@priklad.cz' && u[0].uzavrel.kdy === iso(T0 + 5 * MIN));
  test('jiný zámek téže varianty neuzavře', f('pdNeprenesUzavri')(z, { druh: 'odeslani', varianta: 'v2', zamekKdy: iso(T0) }, 'dohran', {}, T0).length === 0);
  test('neplatný stav uzavření nic', f('pdNeprenesUzavri')(z, { druh: 'prodej' }, 'otevreny', {}, T0).length === 0);
});

/* 5. odvozené spouštěče */
zkus('odvozené', () => {
  const z = zakazka();
  const k29 = f('pdNeprenesKandidati')(z, T0 + 29 * MIN, CTX);
  test('U3: 29 min — ještě nic, čeká', k29.kandidati.length === 0 && k29.cekaji.length === 1 && k29.cekaji[0] === T0);
  const k31 = f('pdNeprenesKandidati')(z, T0 + 31 * MIN, CTX);
  test('O1: 31 min — nerozhodnuto řídící varianty', k31.kandidati.length === 1 && k31.kandidati[0].druh === 'odeslani'
    && k31.kandidati[0].duvod === 'nerozhodnuto' && k31.kandidati[0].varianta === 'v1');
  test('ne-řídící varianta (jen poznámka) se nepočítá', !k31.kandidati.some((u) => u.varianta === 'v2'));
  eq('U2: kdo = zpracovatel zámku (tiskař)', k31.kandidati[0].kdo, ZPR);
  test('hrana přesně 30 min = po lhůtě', f('pdNeprenesKandidati')(z, T0 + 30 * MIN, CTX).kandidati.length === 1);
  test('U3: rozhoduje prijato (čas serveru), ne kdy z prohlížeče', f('pdNeprenesKandidati')(zakazka({ varianty: [
    { id: 'v1', ridici: true, zamek: { zamceno: true, typ: 'nabidka', kdy: iso(T0 - 3600 * 1000), prijato: iso(T0), zpracovatel: ZPR } }] }), T0 + 29 * MIN, CTX).kandidati.length === 0);
  test('O2: neaktivní = nic', f('pdNeprenesKandidati')(z, T0 + 31 * MIN, { aktivni: false, od: 0 }).kandidati.length === 0);
  test('O3: zámek před nasazením se nepočítá', f('pdNeprenesKandidati')(z, T0 + 31 * MIN, { aktivni: true, od: T0 + 1 }).kandidati.length === 0);
  test('bez dealu odvozeně nic (řeší volba O5 při tisku)', f('pdNeprenesKandidati')(zakazka({ pdDealId: '' }), T0 + 31 * MIN, CTX).kandidati.length === 0);
  const zz = zakazka({ pdOdeslani: { deal: '501', varianty: { v1: { zamekKdy: iso(T0), pole: { stav: 'chyba', kdy: iso(T0) } } } } });
  test('krok zápisu existuje (i chyba) = nerozhodnuto ne', f('pdNeprenesKandidati')(zz, T0 + 31 * MIN, CTX).kandidati.length === 0);
  const zj = zakazka({ pdOdeslani: { deal: '777', varianty: { v1: { zamekKdy: iso(T0), pole: { stav: 'zapsano', kdy: iso(T0) } } } } });
  test('krok jiného dealu se nepočítá (deal se změnil)', f('pdNeprenesKandidati')(zj, T0 + 31 * MIN, CTX).kandidati.length === 1);
  const zn = zakazka();
  f('pdNeprenesStopa')(zn, { druh: 'nezapisovat', varianta: 'v1', zamekKdy: iso(T0), kdo: ZPR }, T0 + MIN);
  test('O4: Nezapisovat = jen stopa, nerozhodnuto ne', f('pdNeprenesKandidati')(zn, T0 + 31 * MIN, CTX).kandidati.length === 0
    && zn.pdNeprenes.zaznamy.length === 0 && zn.pdNeprenes.stopy[0].kdo.email === ZPR.email);
  /* fáze nedoběhla (P3) */
  const zf = zakazka({ pdOdeslani: { deal: '501', varianty: { v1: { zamekKdy: iso(T0), pole: { stav: 'zapsano', kdy: iso(T0 + MIN) },
    faze: { stav: 'overuje', cil: 23, dal: [], deal: '501' } } } } });
  test('P3: ověření fáze nedoběhlo 29 min = nic', f('pdNeprenesKandidati')(zf, T0 + 30 * MIN, CTX).kandidati.length === 0);
  const kf = f('pdNeprenesKandidati')(zf, T0 + 32 * MIN, CTX).kandidati;
  test('P3: ověření fáze nedoběhlo 31 min = faze/neovereno', kf.length === 1 && kf[0].druh === 'faze' && kf[0].duvod === 'neovereno');
  /* prodej (O8) */
  const zp = zakazka();
  zp.varianty[0].prodano = { datum: '2026-12-10', kdo: 'jan.prodejce@priklad.cz', kdy: iso(T0 + 10 * MIN) };
  const kp = f('pdNeprenesKandidati')(zp, T0 + 41 * MIN, CTX).kandidati;
  test('O8: prodej s dealem bez zápisu po 30 min', kp.length === 1 && kp[0].druh === 'prodej' && kp[0].duvod === 'nerozhodnuto');
  test('U2: kdo = ten, kdo prodal', kp[0] && kp[0].kdo.email === 'jan.prodejce@priklad.cz');
  test('prodaná zakázka: odeslání nerozhodnuto ne (jen poznámka)', !kp.some((u) => u.druh === 'odeslani'));
  test('O8: 39 min = ještě ne', f('pdNeprenesKandidati')(zp, T0 + 39 * MIN, CTX).kandidati.length === 0);
  zp.varianty[0].prodano.pipedrive = { stav: 'ceka', kdy: iso(T0) };
  test('O8: stav „ceka“ = taky nezapsaný', f('pdNeprenesKandidati')(zp, T0 + 41 * MIN, CTX).kandidati.length === 1);
  zp.varianty[0].prodano.pipedrive = { stav: 'zapsano', kdy: iso(T0 + 11 * MIN) };
  test('zapsaný prodej = nic', f('pdNeprenesKandidati')(zp, T0 + 41 * MIN, CTX).kandidati.length === 0);
  /* existující záznam (i uzavřený) = odvozený se neopakuje */
  const ze = zakazka();
  f('pdNeprenesZaloz')(ze, { druh: 'odeslani', duvod: 'nerozhodnuto', varianta: 'v1', zamekKdy: iso(T0) }, T0 + 31 * MIN);
  f('pdNeprenesUzavri')(ze, { id: 'PN-1' }, 'zrusen', {}, T0 + 32 * MIN);
  test('zrušený odvozený se po lhůtě neobjeví znovu', f('pdNeprenesKandidati')(ze, T0 + 60 * MIN, CTX).kandidati.length === 0);
});

/* 6. zastaralé a přepojení (P4, U4) */
zkus('zastaralé', () => {
  const z = zakazka();
  f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' }, T0);
  f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v2', zamekKdy: iso(T0 + MIN), deal: '501' }, T0);
  z.varianty[0].zamek.kdy = iso(T0 + 5 * MIN);   // nový zámek (odemčeno a vytištěno znovu)
  z.varianty.splice(1, 1);                        // varianta 2 smazaná
  const s = f('pdNeprenesSrovnej')(z, T0 + 6 * MIN, { aktivni: false });
  test('P4: změněný zámek a smazaná varianta = zrušeno serverem s pevným důvodem', s.zrusene.length === 2
    && s.zrusene.some((x) => x.uzavrel.pozn === N.PN_ZRUSENO_ZASTARALE) && s.zrusene.some((x) => x.uzavrel.pozn === N.PN_ZRUSENO_VARIANTA));
  /* U4 */
  const u = zakazka();
  f('pdNeprenesZaloz')(u, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' }, T0);
  f('pdNeprenesZaloz')(u, { druh: 'odeslani', duvod: 'bezDealu', varianta: 'v2', zamekKdy: iso(T0 + MIN), deal: '' }, T0);
  u.pdDealId = '777';
  const t = T0 + 120 * MIN;
  const s2 = f('pdNeprenesSrovnej')(u, t, CTX);
  test('U4: přepojení zruší záznam starého dealu (pevný důvod), bez dealu nechá', s2.zrusene.length === 1
    && s2.zrusene[0].uzavrel.pozn === N.PN_ZRUSENO_PREPOJENO && u.pdNeprenes.zaznamy.find((x) => x.id === 'PN-2').stav === 'otevreny');
  test('U4: pro nový deal hned nic (lhůta běží od přepojení)', s2.zalozene.length === 0 && u.pdNeprenes.prepojeno.deal === '777'
    && u.pdNeprenes.znacka && u.pdNeprenes.znacka.kandidat === iso(t));
  const s3 = f('pdNeprenesSrovnej')(u, t + 29 * MIN, CTX);
  test('U4: 29 min po přepojení nic', s3.zalozene.length === 0);
  const s4 = f('pdNeprenesSrovnej')(u, t + 31 * MIN, CTX);
  test('U4: 31 min po přepojení = nerozhodnuto pro nový deal', s4.zalozene.length === 1 && s4.zalozene[0].deal === '777');
  /* prodej odemčen */
  const p = zakazka();
  f('pdNeprenesZaloz')(p, { druh: 'prodej', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' }, T0);
  test('prodej odemčen = záznam prodeje zrušen', f('pdNeprenesSrovnej')(p, T0, { aktivni: false }).zrusene[0].uzavrel.pozn === N.PN_ZRUSENO_PRODEJ);
});

/* 6b. revize FABLE 4: N5 další zákazník, N6 Word zahájený, N7 zrušení vazby */
zkus('revize N5–N7', () => {
  global.vzRidiciId = (z) => (z && z.vzRidici && z.vzRidici.id) || '';
  const z = zakazka({ vzRidici: { id: 'z1' }, varianty: [Object.assign({}, zakazka().varianty[0])] });
  z.varianty[0].zamek = Object.assign({}, z.varianty[0].zamek, { tisky: [{ typ: 'nabidka', zakaznik: { id: 'z2', cislo: 'B' } }] });
  test('N5: první tisk dalšímu zákazníkovi = žádný odvozený záznam', f('pdNeprenesKandidati')(z, T0 + 31 * MIN, CTX).kandidati.length === 0);
  z.varianty[0].zamek.tisky[0].zakaznik.id = 'z1';
  test('N5: první tisk řídícímu = odvozený záznam ano', f('pdNeprenesKandidati')(z, T0 + 31 * MIN, CTX).kandidati.length === 1);
  delete global.vzRidiciId;
  const w = zakazka({ pdOdeslani: { deal: '501', varianty: { v1: { zamekKdy: iso(T0), pole: { stav: 'zapsano', kdy: iso(T0 + MIN) },
    soubor: { stav: 'zahajeno', kdy: iso(T0 + 2 * MIN) } } } } });
  f('pdNeprenesZaloz')(w, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' }, T0);
  f('pdNeprenesUzavri')(w, { id: 'PN-1' }, 'dohran', {}, T0 + MIN);
  test('N6: Word zahájený 29 min = nic', f('pdNeprenesKandidati')(w, T0 + 31 * MIN, CTX).kandidati.length === 0);
  const kw = f('pdNeprenesKandidati')(w, T0 + 33 * MIN, CTX).kandidati;
  test('N6: Word zahájený 31 min = odeslani/castecne (dohraný záznam z dřívějška nevadí)', kw.length === 1 && kw[0].duvod === 'castecne', kw);
  w.pdOdeslani.varianty.v1.soubor = { stav: 'zapsano', kdy: iso(T0 + 3 * MIN) };
  test('N6: Word dokončený = nic', f('pdNeprenesKandidati')(w, T0 + 60 * MIN, CTX).kandidati.length === 0);
  delete w.pdOdeslani.varianty.v1.soubor;
  test('N6: Word nezačatý se neeviduje', f('pdNeprenesKandidati')(w, T0 + 60 * MIN, CTX).kandidati.length === 0);
  const b = zakazka();
  f('pdNeprenesZaloz')(b, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0), deal: '501' }, T0);
  b.pdDealId = '';
  const sb = f('pdNeprenesSrovnej')(b, T0 + MIN, CTX);
  test('N7: zrušení vazby = důvod „vazba zrušena“, ne „přepojená“', sb.zrusene.length === 1 && sb.zrusene[0].uzavrel.pozn === N.PN_ZRUSENO_BEZ_DEALU
    && !(b.pdNeprenes && b.pdNeprenes.prepojeno));
});

/* 7. značka rejstříku */
zkus('rejstřík', () => {
  const bez = ULO.uloRejstrikZaznam(zakazka(), { soubor: 'A' });
  test('zakázka bez PN = rejstřík bez klíče pn (zlatá sada beze změny)', !('pn' in bez));
  global.pdNeprenesRejstrik = N.pdNeprenesRejstrik;
  const z = zakazka();
  f('pdNeprenesZaloz')(z, { druh: 'odeslani', duvod: 'spojeni', varianta: 'v1', zamekKdy: iso(T0) }, T0);
  f('pdNeprenesSrovnej')(z, T0 + MIN, CTX);
  const r = ULO.uloRejstrikZaznam(z, { soubor: 'A' });
  eq('rejstřík nese pn { otevrene }', r.pn, { otevrene: 1 });
  const z2 = zakazka({ varianty: [zakazka().varianty[0]] });
  f('pdNeprenesSrovnej')(z2, T0 + 5 * MIN, CTX);
  eq('čekající odvozený: kandidat = čas zámku (server)', ULO.uloRejstrikZaznam(z2, { soubor: 'B' }).pn, { otevrene: 0, kandidat: iso(T0) });
  delete global.pdNeprenesRejstrik;
  const n = ULO.uloRejstrikNormalizuj([{ soubor: 'A', pn: { otevrene: 99, kandidat: 'x' } }, { soubor: 'B', pn: { otevrene: 0 } }, { soubor: 'C', pn: 'x' }]);
  test('normalizace rejstříku: strop 20, bez nuly bez klíče', n[0].pn.otevrene === 20 && !n[0].pn.kandidat && !('pn' in n[1]) && !('pn' in n[2]));
  test('kandidát po lhůtě (29 / 31 min)', !f('pdNeprenesKandidatPoLhute')(iso(T0), T0 + 29 * MIN) && f('pdNeprenesKandidatPoLhute')(iso(T0), T0 + 31 * MIN));
});

/* 8. zrcadlo v připomínkách */
zkus('zrcadlo', () => {
  const z = { id: 'PN-3', druh: 'odeslani', duvod: 'casLimit', cislo: 'OPR-CN-501', deal: '501', kdy: iso(T0) };
  const t = f('pdNeprenesPripominkaText')(z, 'OPR-CN-501');
  test('text zrcadla: číslo, druh, deal, důvod', /PN-3/.test(t) && /odeslání nabídky/.test(t) && /deal 501/.test(t) && /neodpověděl včas/.test(t), t);
  test('text zrcadla bez částek a měn', !/Kč|EUR|\d{4,}\s?\d{3}/.test(t.replace('OPR-CN-501', '')), t);
  test('typ pipedrive z aplikace nejde (400)', P.pripominkaNova({ typ: 'pipedrive', text: 'pokus o podvrh zrcadla' }, { email: 'a@priklad.cz' }, iso(T0), 'ostry', 1).ok === false);
  const r = P.pripominkaSystemova({ pn: { id: 'PN-3', soubor: 'OPR-CN-501', druh: 'odeslani', duvod: 'casLimit', deal: '501' }, text: t, vlastnik: 'Petra@Priklad.cz' }, iso(T0), 'test', 7);
  test('zrcadlo: autor system, vlastník = autor zakázky', r.ok && r.pripominka.autor === 'system' && r.pripominka.vlastnik === 'petra@priklad.cz'
    && r.pripominka.typ === 'pipedrive' && r.pripominka.stav === 'nova');
  test('viditelnost: obchodník svoje, cizí ne, vedoucí a admin ano', P.pripominkaPnVidi(r.pripominka, { role: 'Obchodník', email: 'petra@priklad.cz' })
    && !P.pripominkaPnVidi(r.pripominka, { role: 'Obchodník', email: 'cizi@priklad.cz' })
    && P.pripominkaPnVidi(r.pripominka, { role: 'Vedoucí', email: 'x@priklad.cz' }) && P.pripominkaPnVidi(r.pripominka, { role: 'Administrátor', email: 'y@priklad.cz' }));
  const h = P.pripominkaSystemovaSrovnej(r.pripominka, 'dohran', {}, iso(T0 + MIN));
  test('dohrán → hotovo, zrušen → zamítnuto', h.stav === 'hotovo' && P.pripominkaSystemovaSrovnej(r.pripominka, 'zrusen', {}, iso(T0)).stav === 'zamitnuto');
  test('beze změny = null', P.pripominkaSystemovaSrovnej(r.pripominka, 'otevreny', {}, iso(T0)) === null);
  test('retence otevřené zrcadlo nesmaže', P.pripominkyKSmazani([Object.assign({}, r.pripominka, { kdy: iso(0), zmeneno: iso(0) })], 30, T0).length === 0);
  test('retence uzavřené smaže', P.pripominkyKSmazani([Object.assign({}, h, { zmeneno: iso(0) })], 30, T0).length === 1);
  test('obnova: zrcadlo s autorem system projde', !!P.pripominkaObnovaOciste(r.pripominka));
  test('obnova: typ pipedrive s jiným autorem ne', P.pripominkaObnovaOciste(Object.assign({}, r.pripominka, { autor: 'petra@priklad.cz' })) === null);
  test('pohled bez kontextu a snímku', !('kontext' in P.pripominkaPnPohled(r.pripominka)) && P.pripominkaPnPohled({ typ: 'chyba' }) === null);
});

/* 9. PN2 #870 D2: čekající stopa „deal doplním později“ (kontext PN nedoběhl) */
zkus('D2 čekající stopa', () => {
  const st = (o) => Object.assign({ druh: 'bezDealuPozdeji', varianta: 'v1', zamekKdy: iso(T0), kdo: { email: 'petra@priklad.cz', jmeno: 'Petra' }, kdy: iso(T0), ceka: true }, o);
  test('očista: ceka drží jen „bezDealuPozdeji“', f('pdNeprenesStopaNorm')(st()).ceka === true && !('ceka' in f('pdNeprenesStopaNorm')(st({ druh: 'bezDealuNikdy' })))
    && !('ceka' in f('pdNeprenesStopaNorm')(st({ ceka: 'ano' }))));
  const z = zakazka({ pdDealId: '' }); z.pdNeprenes = { n: 0, zaznamy: [], stopy: [st()] };
  let r = f('pdNeprenesZeStop')(z, T0 + MIN, { aktivni: false });
  test('neaktivní kontext: nic nezaloží, stopa dál čeká', r.zalozene.length === 0 && z.pdNeprenes.stopy[0].ceka === true);
  r = f('pdNeprenesZeStop')(z, T0 + MIN, CTX);
  test('aktivní: záznam odeslání / bez dealu, kdo = tiskař ze stopy, zámek ze stopy', r.zalozene.length === 1 && r.zalozene[0].duvod === 'bezDealu'
    && r.zalozene[0].kdo.email === 'petra@priklad.cz' && r.zalozene[0].zamekKdy === iso(T0) && r.zalozene[0].deal === '', r);
  test('po založení stopa nečeká', !z.pdNeprenes.stopy[0].ceka);
  test('podruhé nic', f('pdNeprenesZeStop')(z, T0 + 2 * MIN, CTX).zalozene.length === 0 && z.pdNeprenes.zaznamy.length === 1);
  const z2 = zakazka(); z2.pdNeprenes = { n: 0, zaznamy: [], stopy: [st()] };
  test('zakázka mezitím s dealem: záznam ne, stopa nečeká', f('pdNeprenesZeStop')(z2, T0 + MIN, CTX).zalozene.length === 0 && !z2.pdNeprenes.stopy[0].ceka);
  const z3 = zakazka({ pdDealId: '' }); z3.varianty[0].zamek.kdy = iso(T0 + 5 * MIN); z3.pdNeprenes = { n: 0, zaznamy: [], stopy: [st()] };
  test('zámek se mezitím změnil: záznam ne, stopa nečeká', f('pdNeprenesZeStop')(z3, T0 + MIN, CTX).zalozene.length === 0 && !z3.pdNeprenes.stopy[0].ceka);
  const z4 = zakazka({ pdDealId: '' }); z4.pdNeprenes = { n: 0, zaznamy: [], stopy: [st()] };
  const s4 = f('pdNeprenesSrovnej')(z4, T0 + MIN, CTX);
  test('srovnání při zápisu stopu zpracuje (záznam v „zalozene“)', s4.zalozene.length === 1 && s4.zalozene[0].duvod === 'bezDealu');
});

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
