/* #914 SCHV1 (16. 12. 2026) — schválení slevy se uloží a odznak Úkoly spadne.
 *
 * Hlášeno J. V. (ostrý web v16.12.2): administrátor schválil slevu 14 %
 * obchodníka u zakázky 2026-OVP-CN-0376, stav se ukázal „schváleno", ale po
 * znovuotevření sleva zase čekala a odznak Úkoly ukazoval dál 1. Příčina:
 * zakázka otevřená z Úkolů je jen ke čtení (#404) a rozhodnutí jen změnilo
 * okno — autosave v režimu čtení mlčí, nic se neuložilo.
 *
 * Ověřuje se ve skutečném klientovi (dist/) proti skutečným serverovým funkcím:
 *   1) obchodník uloží zakázku se slevou 14 % (strop 3 %) → čeká, odznak správce 1;
 *   2) správce ji otevře z Úkolů (jen ke čtení) a schválí → v databázi
 *      „schváleno" se jménem správce, odznak 0, okno dál jen ke čtení;
 *   3) znovuotevření (i po F5) ukáže „schváleno";
 *   4) Vrátit rozhodnutí a Zamítnout se uloží stejně;
 *   5) jiná neuložená změna nad zakázkou jen ke čtení → rozhodnutí se neuloží,
 *      v okně se vrátí a hláška řekne proč (žádné „schváleno" jen na obrazovce).
 *   2b) #931 SCHV2: hned v témže okně Vrátit a znovu Schválit (bez F5) — uloží se.
 * Pojistka: na integraci 3f9b2fb (před opravou) padají kroky 2–4; na v17.12.2 (main 5e150d6) krok 2b.
 * Spuštění: ADMIN_EMAIL=spravce@priklad.cz node overit_914_schvaleni.mjs (po python3 build.py) */
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-pro-pokus-914';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
  async seznam(p) {
    return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (p || ''))).map(x => x.slice(nazev.length + 1));
  },
});

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import zdravi from './netlify/functions/zdravi.mjs';
import ja from './netlify/functions/ja.mjs';
import prihlaseni from './netlify/functions/prihlaseni.mjs';
import odhlaseni from './netlify/functions/odhlaseni.mjs';
import uzivatele from './netlify/functions/uzivatele.mjs';
import programF from './netlify/functions/program.mjs';
import zakazky from './netlify/functions/zakazky.mjs';
import firma from './netlify/functions/firma.mjs';
import zobrazeni from './netlify/functions/zobrazeni.mjs';
import zakaznici from './netlify/functions/zakaznici.mjs';
import sablony from './netlify/functions/sablony.mjs';
import analytika from './netlify/functions/analytika.mjs';
import schvalovani from './netlify/functions/schvalovani.mjs';
const { default: funkceFn } = await import('./netlify/functions/funkce.mjs');

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const FUNKCE = { '/api/zdravi': zdravi, '/api/funkce': funkceFn, '/api/ja': ja, '/api/prihlaseni': prihlaseni,
  '/api/odhlaseni': odhlaseni, '/api/uzivatele': uzivatele, '/api/program': programF, '/api/zakazky': zakazky,
  '/api/firma': firma, '/api/zobrazeni': zobrazeni, '/api/zakaznici': zakaznici,
  '/api/sablony': sablony, '/api/analytika': analytika, '/api/schvalovani': schvalovani };

const SPRAVCE = { email: 'spravce@priklad.cz', heslo: 'Zkusebni.Heslo.123' };
const OBCH = { email: 'obchodnik.914@priklad.cz', heslo: 'ObchodnikHeslo914' };

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); }
};

const html = readFileSync('dist/kalkulacka.html');
const server = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;

const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const chyby = []; page.on('pageerror', e => chyby.push(String(e)));
let cookieJar = '';
await page.route('**/api/**', async route => {
  const r = route.request(); const url = new URL(r.url());
  const fn = FUNKCE[url.pathname];
  if (!fn) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
  const init = { method: r.method(), headers: { cookie: cookieJar } };
  if (r.method() !== 'GET' && r.method() !== 'HEAD') init.body = r.postData() || '';
  const odp = await fn(new Request(r.url(), init));
  const setc = odp.headers.get('set-cookie');
  if (setc) cookieJar = setc.split(';')[0];
  route.fulfill({ status: odp.status, contentType: 'application/json; charset=utf-8', body: await odp.text() });
});

const dlgStub = async () => page.evaluate(() => {
  window.potvrd = () => Promise.resolve(true);
  window.hlaska = () => Promise.resolve();
  window.dotaz = (t, v) => Promise.resolve(v == null ? '' : v);
  window.volba = (t, m) => Promise.resolve('zahodit');
});

const hlasky = [];
await page.exposeFunction('__hlaska914', t => { hlasky.push(String(t)); });
const dlg = async () => { await dlgStub(); await page.evaluate(() => { window.hlaska = (t) => { window.__hlaska914(t); return Promise.resolve(); }; }); };
const cekej = (fn, ms) => page.waitForFunction(fn, null, { timeout: ms || 15000 }).catch(() => {});
const prihlas = async (u) => {
  await cekej(() => !!document.querySelector('#onlineEmail'));
  await page.fill('#onlineEmail', u.email);
  await page.fill('#onlineHeslo', u.heslo);
  await page.click('#prihlaseni-box >> text=Přihlásit');
  await cekej(() => { try { return !!ONLINE_STAV.ja && !ONLINE_STAV.pracuje; } catch (e) { return false; } });
  await page.waitForTimeout(800);
};
const ulozena = () => {
  const k = [...pamet.keys()].find(x => /^zakazky\/z\//.test(x) && /0914/.test(x));
  if (!k) return null;
  const z = JSON.parse(pamet.get(k));
  const v = (z.varianty || [])[0] || {};
  return { klic: k, sleva: (v.data && v.data.sleva) || null };
};
/* Počet ve skupině Schválení odznaku Úkoly (ostatní skupiny — zálohy apod. — se tu nehodnotí). */
const odznak = () => page.evaluate(() => { try { const s = ukolyStav(); const g = s.skupiny.find(x => x.id === 'schvalovani');
  return String(g ? g.pocet : 0); } catch (e) { return null; } });
const cekejOdznak = (n) => cekej(new Function('try { const g = ukolyStav().skupiny.find(x => x.id === "schvalovani"); return String(g ? g.pocet : 0) === "' + n + '" && !UKOLY.nacita; } catch (e) { return false; }'), 8000);
const okno = () => page.evaluate(() => { const v = ZAK.varianty[0]; const sl = v.data.sleva;
  return { stav: sl.stav, schvalil: sl.schvalil || '', zamitl: sl.zamitl || '', cteni: zamekCteniJe(), soubor: ONLINE_STAV.soubor || '', id: v.id }; });

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await dlg();
await prihlas(SPRAVCE);
const u = await page.evaluate((o) => onlineApi('/api/uzivatele', { akce: 'zaloz', email: o.email, jmeno: 'Obchodník Zkušební', role: 'Obchodník', heslo: o.heslo }), OBCH);
test('příprava: účet Obchodník založen', !!(u && u.ok), u);
await page.evaluate(() => onlineOdhlas()); await page.waitForTimeout(600);

console.log('\n1) obchodník uloží slevu nad strop');
await prihlas(OBCH);
const p1 = await page.evaluate(async () => {
  set('ZAK.cislo', '2026 - OVP - CN - 0914');
  set('ZAK.nazevAkce', 'Akce 914 schválení');
  slevaSet('procenta', 14);
  const ok = await zakUlozUI();
  return { ok, soubor: ONLINE_STAV.soubor, stav: ZAK.varianty[0].data.sleva.stav };
});
let ul = ulozena();
test('obchodník: zakázka uložena, sleva 14 % čeká', !!p1.soubor && ul && ul.sleva && +ul.sleva.procenta === 14 && ul.sleva.stav === 'čeká na schválení', { p1, ul });
await page.evaluate(() => onlineOdhlas()); await page.waitForTimeout(600);
await prihlas(SPRAVCE);
await cekejOdznak('1');
test('správce: Úkoly — 1 žádost o schválení', await odznak() === '1', await odznak());

console.log('\n2) správce otevře z Úkolů a schválí');
await page.evaluate(() => ukolyPanelOtevri());
await cekej(() => !UKOLY.nacita && UKOLY.posledni && UKOLY.posledni.skupiny.some(g => g.id === 'schvalovani' && g.polozky.length));
await page.evaluate(() => ukolyOtevri('schvalovani', 0));
await cekej(() => /0914/.test(ZAK.cislo || '') && !ONLINE_STAV.pracuje && TAB === 'schvalovani');
await page.waitForTimeout(500);
let o = await okno();
test('otevřeno z Úkolů: jen ke čtení, Schvalování, sleva čeká', o.cteni && o.stav === 'čeká na schválení' && !!o.soubor, o);
await page.click('#page-schvalovani button:has-text("Schválit")');
await cekej(() => !ONLINE_STAV.pracuje && ZAK.varianty[0].data.sleva.stav === 'schváleno', 8000);
await page.waitForTimeout(1200);
ul = ulozena();
o = await okno();
test('schválení: v databázi „schváleno" (jméno ze serveru)', ul && ul.sleva.stav === 'schváleno' && /spravce|Správce|Administr/i.test(ul.sleva.schvalil || ''), ul && ul.sleva);
test('schválení: okno „schváleno", dál jen ke čtení', o.stav === 'schváleno' && o.cteni, o);
await cekejOdznak('0');
test('schválení: odznak Úkoly spadl na 0', await odznak() === '0', await odznak());
test('schválení: žádná hláška o chybě', hlasky.length === 0, hlasky);

console.log('\n2b) další rozhodnutí hned v témže okně (#931 SCHV2)');
/* Protokol zapíše razítka převzatá ze serveru po 2 s klidu (PROTOKOL_KLID) — počkat na ně. */
await page.waitForTimeout(2600);
test('#931 příprava: protokol po uložení zapsal razítka ze serveru', await page.evaluate(() => (ZAK.protokol || []).length > JSON.parse(ONLINE_STAV.posledni).protokol.length), await page.evaluate(() => [(ZAK.protokol || []).length, (JSON.parse(ONLINE_STAV.posledni).protokol || []).length]));
await page.click('#page-schvalovani button:has-text("Vrátit rozhodnutí")');
await cekej(() => !ONLINE_STAV.pracuje && ZAK.varianty[0].data.sleva.stav === 'čeká na schválení', 8000);
await page.waitForTimeout(1200);
ul = ulozena();
test('#931 vrátit hned po schválení: uloženo (čeká), bez hlášky', ul.sleva.stav === 'čeká na schválení' && hlasky.length === 0, [ul.sleva, hlasky]);
await page.click('#page-schvalovani button:has-text("Schválit")');
await cekej(() => !ONLINE_STAV.pracuje && ZAK.varianty[0].data.sleva.stav === 'schváleno', 8000);
await page.waitForTimeout(1200);
ul = ulozena();
test('#931 znovu schválit v témže okně: uloženo, bez hlášky', ul.sleva.stav === 'schváleno' && hlasky.length === 0, [ul.sleva, hlasky]);
await cekejOdznak('0');

console.log('\n3) znovuotevření a F5');
await page.evaluate(async (s) => { await onlineOtevri(s); }, o.soubor);
await page.waitForTimeout(500);
test('znovuotevření: schváleno', (await okno()).stav === 'schváleno', await okno());
await page.reload();
await page.waitForFunction(() => typeof window.render === 'function');
await dlg();
await cekej(() => { try { return !!ONLINE_STAV.ja || !!document.querySelector('#onlineEmail'); } catch (e) { return false; } });
if (!(await page.evaluate(() => !!ONLINE_STAV.ja))) await prihlas(SPRAVCE);
await cekej(() => { try { return !!ONLINE_STAV.ja && !ONLINE_STAV.pracuje; } catch (e) { return false; } });
await page.evaluate(async (s) => { await onlineOtevri(s); prepniTab('schvalovani'); render(); await ukolyNacti(false); }, o.soubor);
await page.waitForTimeout(800);
test('po F5: schváleno, odznak 0', (await okno()).stav === 'schváleno' && await odznak() === '0', [await okno(), await odznak()]);

console.log('\n4) vrátit rozhodnutí a zamítnout');
await page.click('#page-schvalovani button:has-text("Vrátit rozhodnutí")');
await cekej(() => !ONLINE_STAV.pracuje && ZAK.varianty[0].data.sleva.stav === 'čeká na schválení', 8000);
await page.waitForTimeout(1200);
ul = ulozena();
test('vrátit: v databázi zase čeká, odznak 1', ul.sleva.stav === 'čeká na schválení' && !ul.sleva.schvalil, [ul.sleva, await odznak()]);
await cekejOdznak('1');
test('vrátit: odznak 1', await odznak() === '1', await odznak());
await page.fill('#page-schvalovani input[placeholder^="proč slevu"]', 'moc vysoká');
await page.dispatchEvent('#page-schvalovani input[placeholder^="proč slevu"]', 'change');
await page.click('#page-schvalovani button:has-text("Zamítnout")');
await cekej(() => !ONLINE_STAV.pracuje && ZAK.varianty[0].data.sleva.stav === 'zamítnuto', 8000);
await page.waitForTimeout(1200);
ul = ulozena();
test('zamítnutí: v databázi zamítnuto s důvodem', ul.sleva.stav === 'zamítnuto' && !!ul.sleva.zamitl && ul.sleva.zamitnutoDuvod === 'moc vysoká', ul.sleva);
await cekejOdznak('0');
test('zamítnutí: odznak 0', await odznak() === '0', await odznak());

console.log('\n5) jiná neuložená změna nad zakázkou jen ke čtení');
/* Napodobení změny, kterou udělala aplikace sama (přepočet na dnešní ceník). */
await page.evaluate(() => { ZAK.varianty[0].data.ock.zdvih = (+ZAK.varianty[0].data.ock.zdvih || 10) + 1; });
const predStav = (await okno()).stav;
hlasky.length = 0;
await page.click('#page-schvalovani button:has-text("Schválit")');
await page.waitForTimeout(1500);
ul = ulozena();
o = await okno();
test('jiná změna: v databázi beze změny (zamítnuto)', ul.sleva.stav === 'zamítnuto', ul.sleva);
test('jiná změna: okno vrátilo původní stav', o.stav === predStav, o);
test('jiná změna: hláška „NEULOŽILO" s důvodem', hlasky.length === 1 && /NEULOŽILO/.test(hlasky[0]) && /jen ke čtení/.test(hlasky[0]), hlasky);

test('bez chyb stránky', chyby.length === 0, chyby);
await b.close(); server.close();
console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
