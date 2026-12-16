/* #907 (J. V. 16. 12. 2026, audit v16.12.2 SA3, KLP3 D1) — NÁZEV DEALU SE PROHLÍŽEČI NEVRACÍ.
 *
 * Autor nové zakázky smí zadat číslo libovolného dealu; uložení deal kvůli pravidlu TEST
 * přečte a název si zapamatuje v `zak.pdDealNazev` (jen pro server). Test ověří:
 *  1) obchodník uloží zakázku s cizím dealem → v úložišti název je, GET /api/zakazky ho nevrátí;
 *  2) ani administrátorovi GET název nevrací (pole je jen pro server);
 *  3) odpověď uložení název nenese;
 *  4) uložení kopie z GET (bez pole) název v úložišti zachová (pdDealNazevDrz);
 *  5) podvržený pdDealNazev z prohlížeče se neuloží a GET ho nevrátí.
 * Jen paměťové úložiště a simulátor Pipedrive, síť zakázaná.
 * Pojistka: před opravou (GET vracel celou zakázku) padají body 1, 2, 4 a 5 (4 FAIL; PoC
 * podklady/audit_2026-12-16/poc_A1_nazev_ciziho_dealu.mjs = ZRANITELNÉ).
 * Spuštění: node netlify/test_907_deal_nazev.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_ZAPIS',
  'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(p) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (p || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (u) => { throw new Error('síť je v testu zakázaná: ' + u); };

const R = new URL('..', import.meta.url).pathname;
const { default: prihlaseni } = await import(R + 'netlify/functions/prihlaseni.mjs');
const { default: program } = await import(R + 'netlify/functions/program.mjs');
const { default: zakazky } = await import(R + 'netlify/functions/zakazky.mjs');
const { default: uzivatele } = await import(R + 'netlify/functions/uzivatele.mjs');
const { ADMIN_EMAIL } = await import(R + 'netlify/lib/sdilene.mjs');
const SIM = await import(R + 'netlify/lib/pipedrive_simulator.mjs');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(R + 'netlify/x.mjs');
const zk = require(R + 'src/zakazka.js');
const ZC = require(R + 'src/zkusebni_cenik.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 600)); } };
const post = (fn, url, telo, c) => fn(new Request(url, { method: 'POST', headers: c ? { cookie: c } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, c) => fn(new Request(url, { headers: c ? { cookie: c } : {} }));
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const ulozeno = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const cti = async (soubor, c) => (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(soubor), c)).json());

SIM.pdSimReset();
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: '#907' }, cA);
await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'obch907@priklad.cz', jmeno: 'Obch 907', role: 'Obchodník', heslo: 'Heslo12345x' }, cA);
const cO = await login('obch907@priklad.cz', 'Heslo12345x');
test('příprava: přihlášení', !!(cA && cO));

const cizi = SIM.pdSimStav().data.dealy.find((d) => d.status === 'open');
const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 7907'; z.nazevAkce = 'Akce #907'; z.pdDealId = String(cizi.id);
const v = z.varianty[0];
Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
const rU = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cO);
const tU = await rU.text();
const u = JSON.parse(tU);
test('1 uložení zakázky s cizím dealem projde', u.ok === true && !!u.soubor, u);
test('1 server si název dealu pamatuje (úložiště)', (ulozeno(u.soubor).pdDealNazev || {}).nazev === cizi.title, ulozeno(u.soubor).pdDealNazev);
const g = await cti(u.soubor, cO);
test('1 GET zakázky obchodníkovi pdDealNazev nevrací', g.ok === true && g.zakazka && !('pdDealNazev' in g.zakazka), g.zakazka && g.zakazka.pdDealNazev);
test('1 název dealu není nikde v odpovědi GET', !JSON.stringify(g).includes(cizi.title), cizi.title);
const gA = await cti(u.soubor, cA);
test('2 ani administrátorovi GET pdDealNazev nevrací', gA.ok === true && gA.zakazka && !('pdDealNazev' in gA.zakazka), gA.zakazka && gA.zakazka.pdDealNazev);
test('3 odpověď uložení název dealu nenese', !tU.includes(cizi.title) && !/pdDealNazev/.test(tU), tU.slice(0, 300));
/* 4) prohlížeč uloží to, co dostal z GET (bez pole) — server název drží z uložené verze. */
const zG = g.zakazka; zG.nazevAkce = 'Akce #907 změna';
const u2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zG, ocekavaneRazitko: zG.uloRazitko }, cO)).json();
test('4 uložení kopie z GET: název dealu v úložišti zůstal', u2.ok === true && (ulozeno(u.soubor).pdDealNazev || {}).nazev === cizi.title, [u2, ulozeno(u.soubor).pdDealNazev]);
/* 5) podvrh z prohlížeče */
const g2 = await cti(u.soubor, cO);
const zP = g2.zakazka; zP.pdDealNazev = { deal: String(cizi.id), nazev: 'PODVRH 907', kdy: '2026-12-16T10:00:00.000Z' }; zP.nazevAkce = 'Akce #907 podvrh';
const u3 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zP, ocekavaneRazitko: zP.uloRazitko }, cO)).json();
const g3 = await cti(u.soubor, cO);
test('5 podvržený pdDealNazev se neuloží a GET ho nevrátí', u3.ok === true && ulozeno(u.soubor).pdDealNazev.nazev === cizi.title
  && !('pdDealNazev' in g3.zakazka), [u3, ulozeno(u.soubor).pdDealNazev]);

console.log(`\n#907 název dealu jen pro server: ${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
