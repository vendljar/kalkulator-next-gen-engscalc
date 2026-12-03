/* ============================================================
 * #868 (J. V. 3. 12. 2026) — KALKULACE TEST JEN PRO ADMINISTRÁTORA
 *
 * Kalkulace TEST (číslo „TEST-…“, z dealu TEST) se na OSTRÉM webu v přehledech
 * (rejstřík z GET /api/zakazky: Přehled cenových nabídek, Načíst zakázku /
 * Zakázky online, nabídka zákazníků) ukáže jen administrátorovi; přímý odkaz
 * (?soubor=) otevře jen on, ostatní 403 testJenAdmin. Testovací web vidí každý.
 * Skutečné funkce nad PAMĚŤOVÝM úložištěm a SIMULÁTOREM Pipedrive, síť zakázaná.
 * Smyšlené kontakty …@priklad.cz. Spouští se `node netlify/test_868_test_jen_admin.mjs`.
 * Pojistka: bez filtru v functions/zakazky.mjs selže (doloženo v commitu).
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_WEBHOOK_KLIC', 'PIPEDRIVE_ZAPIS',
  'PIPEDRIVE_FAZE_PRODANO', 'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });

const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const { jadro } = await import('./lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');
const CD = require('../src/cislo_deal.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); }
};
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = async (url, cookie) => { const r = await zakazky(new Request(url, { headers: { cookie } })); return { status: r.status, ...(await r.json()) }; };
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];

/* --- čisté funkce --- */
test('cdZakazkaTest: číslo OCK „TEST-…“ i číslo PROJ „TEST-…“; ostré ne', CD.cdZakazkaTest({ cislo: 'TEST-OPR-CN-5' })
  && CD.cdZakazkaTest({ cislo: '', projHlavicka: { cislo: 'test-OVP-CN-5' } }) && !CD.cdZakazkaTest({ cislo: 'OPR-CN-5' })
  && !CD.cdZakazkaTest({ cislo: '2026 - OPR - CN - 0991 - TEST' }));
test('cdRejstrikTest: podle čísla i jména souboru', CD.cdRejstrikTest({ cislo: 'TEST-OPR-CN-5', soubor: 'x.json' })
  && CD.cdRejstrikTest({ cislo: '', soubor: 'TEST-OVP-CN-5.json' }) && !CD.cdRejstrikTest({ cislo: 'OPR-CN-5', soubor: 'OPR-CN-5.json' }));
test('cdTestViditelne: administrátor ano, ostatní jen na testovacím webu', CD.cdTestViditelne('Administrátor', false)
  && !CD.cdTestViditelne('Vedoucí', false) && !CD.cdTestViditelne('Obchodník', false) && CD.cdTestViditelne('Obchodník', true));

/* --- server --- */
SIM.pdSimReset();
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: '868' }, cA);
for (const [email, jmeno, role] of [['t868.obch@priklad.cz', 'Obch 868', 'Obchodník'], ['t868.ved@priklad.cz', 'Ved 868', 'Vedoucí']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cO = await login('t868.obch@priklad.cz', 'Heslo12345x');
const cV = await login('t868.ved@priklad.cz', 'Heslo12345x');

async function uloz(cislo, deal, cookie) {
  const z = zk.novaZakazka(); z.cislo = cislo; z.nazevAkce = 'TEST 868'; z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  if (deal) z.pdDealId = String(deal);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cookie)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  return r.soubor;
}
const DT = SIM.pdSimStav().data.dealy.find((d) => d.status === 'open'); DT.title = 'TEST ' + DT.title;
const sTest = await uloz('TEST-OPR-CN-' + DT.id, DT.id, cA);
const sOstra = await uloz('2026 - OPR - CN - 0868', null, cO);
const souboryRejstriku = async (c) => ((await get('http://x/api/zakazky', c)).rejstrik.zakazky || []).map((z) => z.soubor);

let r = await souboryRejstriku(cA);
test('ostrý web: administrátor vidí v rejstříku kalkulaci TEST i ostrou', r.includes(sTest) && r.includes(sOstra), r);
for (const [kdo, c] of [['obchodník', cO], ['vedoucí', cV]]) {
  r = await souboryRejstriku(c);
  test('ostrý web: ' + kdo + ' kalkulaci TEST v rejstříku nevidí, ostrou ano', !r.includes(sTest) && r.includes(sOstra), r);
  const g = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), c);
  test('ostrý web: ' + kdo + ' — přímý odkaz na kalkulaci TEST → 403 testJenAdmin bez dat', g.status === 403 && g.kod === 'testJenAdmin' && !g.zakazka, g);
  const g2 = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sOstra), c);
  test('ostrý web: ' + kdo + ' — ostrá kalkulace se otevře', g2.status === 200 && g2.zakazka && g2.zakazka.cislo === '2026 - OPR - CN - 0868', g2.status);
}
const ga = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), cA);
test('ostrý web: administrátor otevře kalkulaci TEST', ga.status === 200 && ga.zakazka && ga.zakazka.cislo === 'TEST-OPR-CN-' + DT.id, ga.status);
/* Kalkulace TEST s číslem jen v hlavičce PROJ (záznam rejstříku nese číslo OCK prázdné) — pozná se podle souboru. */
const zp = JSON.parse(pamet.get('zakazky/z/' + sTest)); const sProj = 'TEST-OVP-CN-' + DT.id + '.json';
zp.cislo = ''; zp.projHlavicka = Object.assign({}, zp.projHlavicka, { cislo: 'TEST-OVP-CN-' + DT.id });
pamet.set('zakazky/z/' + sProj, JSON.stringify(zp));
const rej = JSON.parse(pamet.get('zakazky/_rejstrik')); rej.zakazky.push({ soubor: sProj, cislo: '', nazevAkce: 'TEST 868 PROJ' });
pamet.set('zakazky/_rejstrik', JSON.stringify(rej));
r = await souboryRejstriku(cO);
test('ostrý web: obchodník nevidí ani kalkulaci TEST s číslem jen v PROJ', !r.includes(sProj), r);
const gp = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sProj), cO);
test('ostrý web: obchodník — přímý odkaz na kalkulaci TEST (PROJ) → 403', gp.status === 403 && gp.kod === 'testJenAdmin', gp);

/* Testovací web: všechny kalkulace jsou TEST — vidí je každý. */
process.env.PROSTREDI = 'test';
const cOt = await login('t868.obch@priklad.cz', 'Heslo12345x');   // relace testovacího webu se podepisuje jinak
r = await souboryRejstriku(cOt);
test('testovací web: obchodník kalkulaci TEST vidí', r.includes(sTest), r);
const gt = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), cOt);
test('testovací web: obchodník kalkulaci TEST otevře', gt.status === 200 && !!gt.zakazka, gt.status);
delete process.env.PROSTREDI;

console.log('\n#868 kalkulace TEST jen administrátorovi: ' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) { console.log('síť: ' + venku.join(', ')); process.exit(1); }
if (fail) process.exit(1);
