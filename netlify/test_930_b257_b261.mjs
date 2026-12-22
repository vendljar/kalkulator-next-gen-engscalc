/* ============================================================
 * #930 — B257 a B261 z auditu 20. 11. 2026 (rozhodnutí J. V. 21. 12. 2026)
 *
 * B257: schválení slevy kryje slevu jen do částky v Kč, kterou nadřízený
 * viděl (`schvalenoKc` razí server). Obchodník po schválení zvětší šachtu →
 * sleva v Kč vzroste → žádost znovu čeká (do ceny nejde). Zmenšení nebo
 * stejná částka schválení nechá. Podvržené `schvalenoKc` z těla server
 * nebere. Nový zámek (tisk) s narostlou slevou → 409. Schválení bez razítka
 * (uložené před #930) drží jako dřív.
 *
 * B261: profil a podpis JINÉHO správce jen s heslem přihlášeného správce
 * (401 s kódem hesloSpravce bez něj); vlastní profil a profil obchodníka
 * heslo nechtějí.
 *
 * Skutečné funkce netlify/functions nad paměťovým úložištěm a zkušebním
 * ceníkem (vzor podklady/audit_2026-11-20/poc_AZ_zaklad.mjs).
 * Spuštění: node netlify/test_930_b257_b261.mjs
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) {
    return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || '')))
      .map(x => x.slice(nazev.length + 1));
  },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const { jadro } = await import('./lib/jadro.mjs');
const { JEKLY } = await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const zk = require('../src/zakazka.js');
const zam = require('../src/zamek.js');
const ZC = require('../src/zkusebni_cenik.js');
const SCHV = require('../src/schvalovani.js');
const G = globalThis;

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); }
};
const kopie = x => JSON.parse(JSON.stringify(x));
const post = (fn, url, telo, cookie) => fn(new Request(url, {
  method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
async function prihlas(email, heslo) {
  const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email, heslo });
  return (r.headers.get('set-cookie') || '').split(';')[0];
}
const uloz = async (zak, c, razitko) => {
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: zak, ocekavaneRazitko: razitko }, c);
  let t; try { t = await r.json(); } catch (e) { t = {}; }
  return { status: r.status, ...t };
};
const nacti = async (soubor, c) =>
  (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(soubor), c)).json()).zakazka;

const HESLO_ADMIN = 'Docasne.Heslo.123';
const cA = await prihlas(ADMIN_EMAIL, HESLO_ADMIN);
const akce = (telo, cookie) => post(uzivatele, 'http://x/api/uzivatele', telo, cookie || cA);
{
  const rp = await (await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(),
    cenikProj: ZC.zkusebniCenikProj(),
    slevy: { minMarze: 0, maxGlobalni: 1, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.12, 'Administrátor': 1 } },
    poznamka: 'test 930' }, cA)).json();
  test('příprava: program zveřejněn', rp.ok, rp);
  for (const [e, j, r] of [['obch.930@priklad.cz', 'Obch Test', 'Obchodník'], ['ved.930@priklad.cz', 'Ved Test', 'Vedoucí']]) {
    const x = await (await akce({ akce: 'zaloz', email: e, jmeno: j, role: r, heslo: 'Heslo12345x' })).json();
    test('příprava: účet ' + r, x.ok, x);
  }
}
const cO = await prihlas('obch.930@priklad.cz', 'Heslo12345x');
const cV = await prihlas('ved.930@priklad.cz', 'Heslo12345x');

let n = 9300;
function nova(nazev) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++) + ' - TEST'; z.nazevAkce = 'TEST ' + nazev;
  z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  return z;
}
const cenaOck = (v) => G.vypocetOckDat(v.data, JEKLY).souhrn.zakladCena;

/* Zakázka se slevou 10 % na šachtě se zdvihem 9 m, schválená vedoucím. */
async function schvalena(nazev, zdvih) {
  const z = nova(nazev);
  Object.assign(z.varianty[0].data.ock.zadani, { zdvih: zdvih || 9 });
  Object.assign(z.varianty[0].data.sleva, { procenta: 10, stav: 'čeká na schválení' });
  const r = await uloz(z, cO);
  let g = await nacti(r.soubor, cV);
  const a = G.importZakazka(kopie(g));
  SCHV.schvalovaniSchval(a.varianty[0].data.sleva, 'Ved Test');
  const rs = await uloz(a, cV, g.uloRazitko);
  g = await nacti(r.soubor, cO);
  return { soubor: r.soubor, g, rs };
}

/* ---------- B257 ---------- */
{
  const { soubor, g, rs } = await schvalena('B257 zvětšení');
  const sl = g.varianty[0].data.sleva;
  test('B257: vedoucí schválil 10 % (200, schváleno)', rs.status === 200 && sl.stav === 'schváleno', { rs: rs.status, sl });
  const ocek = Math.round(cenaOck(g.varianty[0]) * 0.10 * 100) / 100;
  test('B257: server orazil schvalenoKc = sleva v Kč při schválení', typeof sl.schvalenoKc === 'number'
    && Math.abs(sl.schvalenoKc - ocek) <= 1, { schvalenoKc: sl.schvalenoKc, ocek });

  const a = kopie(g); Object.assign(a.varianty[0].data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  const r2 = await uloz(a, cO, g.uloRazitko);
  const g2 = await nacti(soubor, cO); const sl2 = g2.varianty[0].data.sleva;
  test('B257: obchodník zvětšil šachtu → uloženo (200)', r2.status === 200, r2);
  test('B257: sleva v Kč vzrostla → znovu čeká, neplatí', sl2.stav === 'čeká na schválení' && !G.slevaPlati(sl2)
    && !sl2.schvalil && sl2.schvalenoKc === undefined, sl2);
}
{
  const { soubor, g } = await schvalena('B257 zmenšení', 12);
  const a = kopie(g); Object.assign(a.varianty[0].data.ock.zadani, { zdvih: 6 });
  const r2 = await uloz(a, cO, g.uloRazitko);
  const sl2 = (await nacti(soubor, cO)).varianty[0].data.sleva;
  test('B257: zmenšená šachta (sleva v Kč klesla) → schválení drží', r2.status === 200
    && sl2.stav === 'schváleno' && G.slevaPlati(sl2) && sl2.schvalil, sl2);
  test('B257: razítko částky zůstává z doby schválení', sl2.schvalenoKc === g.varianty[0].data.sleva.schvalenoKc, sl2);
}
{
  const { soubor, g } = await schvalena('B257 podvrh');
  const a = kopie(g);
  a.varianty[0].data.sleva.schvalenoKc = 1e9;
  Object.assign(a.varianty[0].data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  const r2 = await uloz(a, cO, g.uloRazitko);
  const sl2 = (await nacti(soubor, cO)).varianty[0].data.sleva;
  test('B257: podvržené schvalenoKc z těla nepomůže → čeká', r2.status === 200
    && sl2.stav === 'čeká na schválení' && sl2.schvalenoKc !== 1e9, sl2);
}
{
  const { soubor, g } = await schvalena('B257 podvrh beze změny');
  const a = kopie(g); a.varianty[0].data.sleva.schvalenoKc = 1e9;
  await uloz(a, cO, g.uloRazitko);
  const sl2 = (await nacti(soubor, cO)).varianty[0].data.sleva;
  test('B257: bez změny obsahu server ponechá své razítko, ne podvrh', sl2.stav === 'schváleno'
    && sl2.schvalenoKc === g.varianty[0].data.sleva.schvalenoKc, sl2);
}
{
  const { soubor, g } = await schvalena('B257 tisk');
  const a = kopie(g); const v = a.varianty[0];
  Object.assign(v.data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  const vysledek = zam.zamekVysledekSpocti(v, JEKLY, 'test');
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obch Test',
    cislo: zam.variantaCislo(a, v), vysledek, snimek: zam.zamekSnimekSpocti(v) });
  const r2 = await uloz(a, cO, g.uloRazitko);
  const g2 = await nacti(soubor, cO);
  test('B257: tisk (nový zámek) se slevou nad schválenou částkou → 409, nic se nezamklo',
    r2.status === 409 && !(g2.varianty[0].zamek && g2.varianty[0].zamek.zamceno), { status: r2.status, chyba: r2.chyba });
}
{
  /* Schválení uložené před #930 (bez razítka částky) drží jako dřív. */
  const { soubor, g } = await schvalena('B257 staré schválení');
  const klic = [...pamet.keys()].find(k => k.startsWith('zakazky/') && k.endsWith(soubor));
  test('příprava: uložená zakázka v úložišti', !!klic, soubor);
  if (klic) {
    const ul = JSON.parse(pamet.get(klic)); delete ul.varianty[0].data.sleva.schvalenoKc;
    pamet.set(klic, JSON.stringify(ul));
  }
  const g1 = await nacti(soubor, cO);
  const a = kopie(g1); Object.assign(a.varianty[0].data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  await uloz(a, cO, g1.uloRazitko);
  const sl2 = (await nacti(soubor, cO)).varianty[0].data.sleva;
  test('B257: schválení bez razítka částky (před #930) drží', sl2.stav === 'schváleno', sl2);
}

/* Revize poradce N1: jiný stav z prohlížeče (auto, prázdný) nesmí zvětšené šachtě nechat staré schválení. */
for (const stav of ['schváleno automaticky', '']) {
  const { soubor, g } = await schvalena('B257 stav ' + (stav || 'prázdný'));
  const a = kopie(g); a.varianty[0].data.sleva.stav = stav;
  Object.assign(a.varianty[0].data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  const r2 = await uloz(a, cO, g.uloRazitko);
  const sl2 = (await nacti(soubor, cO)).varianty[0].data.sleva;
  test('B257 N1: stav „' + stav + '“ + zvětšení → čeká, neplatí', r2.status === 200
    && sl2.stav === 'čeká na schválení' && !G.slevaPlati(sl2), { status: r2.status, sl2 });
  const t = await schvalena('B257 stav tisk ' + (stav || 'prázdný'));
  const b = kopie(t.g); const v = b.varianty[0]; v.data.sleva.stav = stav;
  Object.assign(v.data.ock.zadani, { zdvih: 30, nastupiste: 10 });
  const vysledek = zam.zamekVysledekSpocti(v, JEKLY, 'test');
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obch Test',
    cislo: zam.variantaCislo(b, v), vysledek, snimek: zam.zamekSnimekSpocti(v) });
  const r3 = await uloz(b, cO, t.g.uloRazitko);
  const g3 = await nacti(t.soubor, cO);
  test('B257 N1: stav „' + stav + '“ + zvětšení + tisk → 409, nic se nezamklo',
    r3.status === 409 && !(g3.varianty[0].zamek && g3.varianty[0].zamek.zamceno), { status: r3.status, chyba: r3.chyba });
}

/* ---------- B261 ---------- */
{
  const kod = async (r) => { try { return (await r.clone().json()).kod || ''; } catch (e) { return ''; } };
  await akce({ akce: 'zaloz', email: 'vedlejsi.930@priklad.cz', jmeno: 'Vedlejší', role: 'Administrátor',
    heslo: 'VedlejsiHeslo1', hesloSpravce: HESLO_ADMIN });
  await akce({ akce: 'zaloz', email: 'obet.930@priklad.cz', jmeno: 'Obětní správce', role: 'Administrátor',
    heslo: 'ObetniHeslo12', hesloSpravce: HESLO_ADMIN });
  const cS = await prihlas('vedlejsi.930@priklad.cz', 'VedlejsiHeslo1');
  test('příprava: vedlejší správce přihlášen', !!cS);
  const ucet = async (e) => JSON.parse(pamet.get('uzivatele/' + e) || 'null');

  let r = await akce({ akce: 'profil', email: 'obet.930@priklad.cz', telefon: '+420 000 000 001' }, cS);
  test('B261: profil jiného správce bez hesla → 401 hesloSpravce', r.status === 401 && await kod(r) === 'hesloSpravce', r.status);
  test('B261: … a telefon se nezměnil', ((await ucet('obet.930@priklad.cz')) || {}).telefon !== '+420 000 000 001');
  r = await akce({ akce: 'profil', email: 'obet.930@priklad.cz', telefon: '+420 000 000 001', hesloSpravce: 'spatne-heslo-1' }, cS);
  test('B261: profil jiného správce se špatným heslem → 401', r.status === 401, r.status);
  r = await akce({ akce: 'profil', email: 'obet.930@priklad.cz', telefon: '+420 000 000 001', hesloSpravce: 'VedlejsiHeslo1' }, cS);
  test('B261: profil jiného správce se správným heslem → 200', r.status === 200
    && ((await ucet('obet.930@priklad.cz')) || {}).telefon === '+420 000 000 001', r.status);
  r = await akce({ akce: 'podpis', email: 'obet.930@priklad.cz', obrazek: '' }, cS);
  test('B261: podpis jiného správce bez hesla → 401 hesloSpravce', r.status === 401 && await kod(r) === 'hesloSpravce', r.status);
  r = await akce({ akce: 'podpis', email: 'obet.930@priklad.cz', obrazek: '', hesloSpravce: 'VedlejsiHeslo1' }, cS);
  test('B261: podpis jiného správce se správným heslem → 200', r.status === 200, r.status);
  r = await akce({ akce: 'profil', email: 'obch.930@priklad.cz', telefon: '+420 000 000 002' }, cS);
  test('B261: profil obchodníka heslo nechce (200)', r.status === 200, r.status);
  r = await akce({ akce: 'profil', telefon: '+420 000 000 003' }, cS);
  test('B261: vlastní profil heslo nechce (200)', r.status === 200, r.status);
  r = await akce({ akce: 'podpis', obrazek: '' }, cS);
  test('B261: vlastní podpis heslo nechce (200)', r.status === 200, r.status);
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
