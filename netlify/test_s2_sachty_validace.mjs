/* S2 (#838) — SERVER OVĚŘUJE ZADÁNÍ KAŽDÉ ŠACHTY, NE JEN PRVNÍ (30. 11. 2026).
 *
 * Nález Fable (střední): u zakázky s víc šachtami (#617, VS #570) server
 * kontroly zadání, které čtou `v.data.ock.zadani`, pouštěl jen nad šachtou 1.
 * Šachta 2+ s profilem mimo katalog jeklů nebo bez rozměru profilu (#372,
 * B126) se uložila a jádro ji počítalo s nulovou hmotností (jiná cena);
 * nový zámek šachty 2+ s nulovým rozměrem (B137) prošel.
 *
 *  1) Rovnost: každá vadná hodnota, kterou server odmítne v šachtě 1, odmítne
 *     se stejným kódem i v šachtě 2 (a 3) — profily, výčty, typy, záporné
 *     hodnoty, rozměry, přepisy podle role, vyřazené řádky.
 *  2) Hláška u šachty 2+ uvádí pořadí šachty („šachta 2", „šachta 3").
 *  3) Nový zámek se šachtou 2+ s nulovým rozměrem → 400 s pořadím šachty.
 *  4) Platné zakázky projdou: platné víc šachet, zámek se součtem, uložené
 *     vzory zadání (výchozí, exteriér, interiér) jako šachta 2+, zakázka
 *     uložená dřív se šachtou 2+ beze změny.
 *  5) Obnova ze zálohy hlídá šachtu 2+ stejně.
 * Paměťové úložiště, smyšlený ceník (src/zkusebni_cenik.js), smyšlené účty.
 * Pojistka: na fbd1f59 (před S2) selže body 1 (profily šachty 2 → 200),
 * 2 a 3 (zámek s nulovou šířkou šachty 2 → 200).
 * Spuštění: node netlify/test_s2_sachty_validace.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const R = new URL('..', import.meta.url).pathname;
const { default: prihlaseni } = await import(R + 'netlify/functions/prihlaseni.mjs');
const { default: program } = await import(R + 'netlify/functions/program.mjs');
const { default: zakazky } = await import(R + 'netlify/functions/zakazky.mjs');
const { default: uzivatele } = await import(R + 'netlify/functions/uzivatele.mjs');
const { default: funkce } = await import(R + 'netlify/functions/funkce.mjs');
const { default: obnova } = await import(R + 'netlify/functions/obnova.mjs');
const { ADMIN_EMAIL } = await import(R + 'netlify/lib/sdilene.mjs');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
const { JEKLY } = await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(R + 'netlify/x.mjs');
const zk = require(R + 'src/zakazka.js');
const zam = require(R + 'src/zamek.js');
const ZC = require(R + 'src/zkusebni_cenik.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 400)); } };
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
const kopie = x => JSON.parse(JSON.stringify(x));
async function prihlas(e, h) {
  const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h });
  const t = await r.clone().json(); if (!t.ok) throw new Error(e + ' ' + JSON.stringify(t));
  return (r.headers.get('set-cookie') || '').split(';')[0];
}
const uloz = async (zak, c, razitko) => { const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: zak, ocekavaneRazitko: razitko }, c); return { status: r.status, ...(await r.json()) }; };
const nacti = async (soubor, c) => (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(soubor), c)).json()).zakazka;
const ulozeno = (soubor) => pamet.get('zakazky/z/' + soubor) || null;

const cA = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
{ const r = await post(program, 'http://x/api/program', { cenik: Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()), cenikProj: ZC.zkusebniCenikProj(), poznamka: 'S2' }, cA);
  if (r.status !== 200) throw new Error('program ' + r.status + ' ' + JSON.stringify(await r.json())); }
const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'obch.s2@priklad.cz', jmeno: 'Obch S2', role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
if (!x.ok) throw new Error('uzivatel ' + JSON.stringify(x));
const cO = await prihlas('obch.s2@priklad.cz', 'Heslo12345x');

let n = 8380;
function nova(nazev) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++) + ' - TEST'; z.nazevAkce = 'TEST S2 ' + nazev; z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.ock.fixes = true;
  v.data.cenik = Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()); v.data.proj.cenik = ZC.zkusebniCenikProj();
  return z;
}
function sDalsi(nazev, uprava) {
  const z = nova(nazev); const ock = z.varianty[0].data.ock;
  ock.nazev = 'Výtah A';
  ock.dalsi = [{ id: 's_b1', nazev: 'Výtah B', ks: 2, zadani: Object.assign(kopie(ock.zadani), { zdvih: 12 }) }];
  if (uprava) uprava(ock);
  return z;
}
const vypinac = async (hodnota, c) => { const r = await post(funkce, 'http://x/api/funkce', { viceSachet: hodnota }, c || cA); return { status: r.status, ...(await r.json()) }; };

const zadaniDalsi = (z, i) => z.varianty[0].data.ock.dalsi[i].zadani;
function sTremi(nazev) {
  const z = sDalsi(nazev); const o = z.varianty[0].data.ock;
  o.dalsi.push({ id: 's_c1', nazev: 'Výtah C', ks: 1, zadani: Object.assign(kopie(o.zadani), { zdvih: 6 }) });
  return z;
}

{ const r = await vypinac(true);
  test('příprava: správce zapne víc šachet (200)', r.status === 200 && r.funkce.viceSachet === true, r); }

/* 4a) platné zakázky projdou (před vadnými, ať je úložiště čisté) */
{ const r = await uloz(sDalsi('platné dvě šachty'), cO);
  test('platná zakázka se dvěma šachtami se uloží (200)', r.status === 200 && r.ok, r);
  const r3 = await uloz(sTremi('platné tři šachty'), cO);
  test('platná zakázka se třemi šachtami se uloží (200)', r3.status === 200 && r3.ok, r3);
  /* Uložené vzory zadání jako šachta 2+: výchozí zadání, exteriér, interiér. */
  const VZORY = [
    ['výchozí zadání (DEFAULT_ZADANI)', () => kopie(globalThis.DEFAULT_ZADANI)],
    ['zadání nové zakázky', () => kopie(zk.novaZakazka().varianty[0].data.ock.zadani)],
    ['interiérová šachta', () => Object.assign(kopie(nova('x').varianty[0].data.ock.zadani), { typSachty: 'interiérová' })],
    ['exteriérová šachta s předsazeným portálem', () => Object.assign(kopie(nova('x').varianty[0].data.ock.zadani), { typSachty: 'exteriérová', typPortalu: 'předsazený' })],
  ];
  for (const [jm, fn] of VZORY) {
    const z = sDalsi('vzor ' + jm); const zad = fn();
    Object.assign(zad, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
    z.varianty[0].data.ock.dalsi[0].zadani = zad;
    const rr = await uloz(z, cO);
    test('vzor jako šachta 2 se uloží (200): ' + jm, rr.status === 200 && rr.ok, rr);
  } }

/* 1) a 2) rovnost šachty 1 a šachty 2+ */
const VADNE = [
  ['profily: null', z => { z.profily = null; }],
  ['profil sloupek chybí', z => { delete z.profily.sloupek; }],
  ['profil s tloušťkou mimo katalog', z => { z.profily.sloupek = Object.assign({}, z.profily.sloupek, { tl: 77 }); }],
  ['profil s rozměrem mimo katalog', z => { z.profily.sloupek = Object.assign({}, z.profily.sloupek, { dim: '80x81' }); }],
  ['profil jako text', z => { z.profily.sloupek = 'x'; }],
  ['neznámý typ šachty', z => { z.typSachty = 'podzemní'; }],
  ['neznámý portál', z => { z.typPortalu = 'x'; }],
  ['neznámé zasklení', z => { z.zaskleni = 'x'; }],
  ['neznámá výplň nad dveřmi', z => { z.nadDvermi = 'xyz'; }],
  ['nová zrušená volba „stavba"', z => { z.bokyDveri = 'stavba'; }],
  ['statika opláštění jako číslo', z => { z.statikaOpl = 1; }],
  ['neznámá verze kalkulace', z => { z.kalkVerze = 3; }],
  ['šířka jako text', z => { z.sirka = 'abc'; }],
  ['šířka jako pole', z => { z.sirka = [1]; }],
  ['záporný počet nástupišť', z => { z.nastupiste = -1; }],
  ['zdvih 150 m', z => { z.zdvih = 150; }],
  ['vyřazené řádky obchodníkem', z => { z.nepocitat = ['MONTÁŽ NA STAVBĚ']; }],
  ['přepis množství obchodníkem', z => { z.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 0 }; }],
];
for (const [jm, fn] of VADNE) {
  const a = sDalsi('š1 ' + jm); fn(a.varianty[0].data.ock.zadani);
  const b = sDalsi('š2 ' + jm); fn(zadaniDalsi(b, 0));
  const c = sTremi('š3 ' + jm); fn(zadaniDalsi(c, 1));
  const pred = pamet.size;
  const ra = await uloz(a, cO), rb = await uloz(b, cO), rc = await uloz(c, cO);
  test('rovnost: ' + jm + ' — šachta 1 odmítnuta (4xx)', ra.status >= 400 && ra.status < 500, ra);
  test('rovnost: ' + jm + ' — šachta 2 a 3 odmítnuty stejně jako šachta 1, nic se neuložilo',
    rb.status === ra.status && rc.status === ra.status && pamet.size === pred, { s1: ra.status, s2: rb.status, s3: rc.status, chyba: rb.chyba });
  test('hláška: ' + jm + ' — uvádí pořadí šachty (2 / 3)',
    /šachta 2\b/.test(rb.chyba || '') && /šachta 3\b/.test(rc.chyba || ''), { s2: rb.chyba, s3: rc.chyba });
}

/* 3) nový zámek: nulový rozměr šachty 2+ (B137) */
for (const k of ['sirka', 'hloubka', 'zdvih']) {
  const z = sTremi('zámek ' + k); const v = z.varianty[0];
  zadaniDalsi(z, 1)[k] = 0;
  zam.zamkniVariantu(v, { cislo: zam.variantaCislo(z, v), typ: 'nabidka', kdo: 'Obch S2', vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'S2') });
  const pred = pamet.size;
  const r = await uloz(z, cO);
  test('zámek: ' + k + ' = 0 v šachtě 3 → 400 s pořadím šachty, nic se neuložilo',
    r.status === 400 && new RegExp('šachta 3 „Výtah C“: ock\\.zadani\\.' + k).test(r.chyba || '') && pamet.size === pred, r);
}
let zamcenaS = null;
{ const z = sTremi('zámek platný'); const v = z.varianty[0];
  zam.zamkniVariantu(v, { cislo: zam.variantaCislo(z, v), typ: 'nabidka', kdo: 'Obch S2', vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'S2') });
  const r = await uloz(z, cO);
  test('zámek: platný zámek se třemi šachtami projde bez rozporu (200)', r.status === 200 && !/nesouhlasí/.test(r.varovani || ''), r);
  zamcenaS = r.soubor; }

/* 4b) zakázka uložená dřív s vadnou šachtou 2 v zamčené variantě (doklad) se
 * dál ukládá — zámek uložené verze se neposuzuje (jako u šachty 1). */
{ const z = sDalsi('zamčená stará'); const v = z.varianty[0];
  const soubor = globalThis.uloJmenoSouboru ? globalThis.uloJmenoSouboru(z) : null;
  delete zadaniDalsi(z, 0).profily.sloupek;
  zam.zamkniVariantu(v, { cislo: zam.variantaCislo(z, v), typ: 'nabidka', kdo: 'Obch S2', vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'S2') });
  /* „stará" zakázka zapsaná přímo do úložiště (před S2 ji server přijal) */
  const ulozena = zk.importZakazka(kopie(z));
  ulozena.uloRazitko = 'r-s2-stara';
  if (soubor) pamet.set('zakazky/z/' + soubor, JSON.stringify(ulozena));
  const g = soubor ? await nacti(soubor, cO) : null;
  test('příprava: stará zamčená zakázka se šachtou 2 bez profilu leží v úložišti', !!g && !!g.varianty[0].zamek, { soubor, g: !!g });
  if (g) {
    const a = zk.importZakazka(kopie(g)); a.kontakt = 'jen poznámka';
    const r = await uloz(a, cO, g.uloRazitko);
    test('stará zamčená varianta s vadnou šachtou 2 (doklad) — jiná změna se uloží (200)', r.status === 200, r);
  } }

/* 5) obnova ze zálohy */
{ const zb = sDalsi('obnova'); delete zadaniDalsi(zb, 0).profily.sloupek;
  const jm = (globalThis.uloJmenoSouboru && globalThis.uloJmenoSouboru(zb)) || '2026-OPR-CN-S2.json';
  const ob = await (await post(obnova, 'http://x/api/obnova',
    { zdroj: { soubor: { porizena: new Date().toISOString(), zakazky: { [jm]: zb } } }, rezim: 'prepsat', nahled: true, casti: ['zakazky'] }, cA)).json();
  const duvody = (ob.casti && ob.casti.zakazky && ob.casti.zakazky.duvody) || [];
  test('obnova: šachta 2 bez profilu se přeskočí s důvodem a pořadím šachty', duvody.length === 1 && /šachta 2/.test(duvody[0].duvod || '')
    && /katalogu jeklů/.test(duvody[0].duvod || ''), ob);
  const zp = sDalsi('obnova platná');
  const jp = (globalThis.uloJmenoSouboru && globalThis.uloJmenoSouboru(zp)) || '2026-OPR-CN-S2P.json';
  const ob2 = await (await post(obnova, 'http://x/api/obnova',
    { zdroj: { soubor: { porizena: new Date().toISOString(), zakazky: { [jp]: zp } } }, rezim: 'prepsat', nahled: true, casti: ['zakazky'] }, cA)).json();
  const d2 = (ob2.casti && ob2.casti.zakazky && ob2.casti.zakazky.duvody) || [];
  test('obnova: platná zakázka se dvěma šachtami se neodmítne', ob2.ok !== false && d2.length === 0, ob2); }

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
