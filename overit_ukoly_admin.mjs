/* ÚKOLY ADMINISTRÁTORA V LIŠTĚ — PROHLÍŽEČ (#894 UA1, J. V. 9. 12. 2026, varianta A)
 *
 * Skutečný klient proti skutečným serverovým funkcím (úložiště v paměti,
 * most jako overit_pripominky.mjs). Cesta:
 *  A) administrátor: v liště „Úkoly N“ hned za jménem, samostatná tlačítka
 *     „💬 Připomínky“ a „⚠ Pipedrive – nepřeneseno“ nejsou;
 *  B) zakázka se slevou „čeká na schválení“ → odznak červený, v panelu
 *     skupina Schválení s číslem zakázky; název akce s HTML se nespustí;
 *  C) panel leží celý v okně pod lištou; ✕ i Escape ho zavřou;
 *  D) klik na řádek → záložka Schvalování slev a otevření té zakázky;
 *  E) nic nečeká → šedá nula a „Nic nečeká“;
 *  F) vedoucí tlačítko „Úkoly“ nemá.
 * Pojistka proti prázdnému testu: před #894 tlačítko #ukoly-lista-btn
 * neexistuje (A padá) a panel není. Účty jsou smyšlené (@priklad.cz).
 *
 * Spuštění: NODE_PATH=$(npm root -g) node overit_ukoly_admin.mjs
 */
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-jen-pro-harness';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
if (!process.env.ADMIN_EMAIL) process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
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

import { createRequire } from 'module';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) {
  console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_ukoly_admin.mjs');
  process.exit(2);
}

const FUNKCE = {};
for (const [cesta, soubor] of Object.entries({
  '/api/zdravi': 'zdravi', '/api/funkce': 'funkce', '/api/ja': 'ja', '/api/prihlaseni': 'prihlaseni',
  '/api/odhlaseni': 'odhlaseni', '/api/uzivatele': 'uzivatele', '/api/program': 'program',
  '/api/zakazky': 'zakazky', '/api/firma': 'firma', '/api/zobrazeni': 'zobrazeni', '/api/popisy': 'popisy',
  '/api/zakaznici': 'zakaznici', '/api/sablony': 'sablony', '/api/analytika': 'analytika',
  '/api/pd/stav': 'pd_stav', '/api/slovnik': 'slovnik', '/api/controlling': 'controlling',
  '/api/zaloha_vynuceno': 'zaloha_vynuceno', '/api/zaloha': 'zaloha', '/api/pripominky': 'pripominky',
  '/api/schvalovani': 'schvalovani', '/api/pd/neprenes': 'pd_neprenes',
})) FUNKCE[cesta] = (await import('./netlify/functions/' + soubor + '.mjs')).default;
const { aktivitaDobehni } = await import('./netlify/lib/sdilene.mjs');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); }
};

const html = readFileSync(path.resolve('dist/kalkulacka.html'));
const server = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;

const prohlizec = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await prohlizec.newContext({ viewport: { width: 1366, height: 820 } });
const page = await ctx.newPage();
const { hlidejHarness } = require('./nastroje/harness_hlidac.js');
hlidejHarness({ page, uklid: async () => { await prohlizec.close(); server.close(); } });

const chyby = [];
page.on('console', m => { const t = m.text();
  if (m.type() === 'error' && !/status of (401|403|400|404|409|429)/.test(t)) chyby.push('console: ' + t); });
page.on('pageerror', e => chyby.push('pageerror: ' + e.message));
page.on('dialog', d => d.dismiss());

let cookieJar = '';
await page.route('**/api/**', async route => {
  const r = route.request();
  const url = new URL(r.url());
  const fn = FUNKCE[url.pathname];
  if (!fn) return route.fulfill({ status: 404, body: '{"ok":false}' });
  const init = { method: r.method(), headers: { cookie: cookieJar } };
  if (r.method() !== 'GET') { init.body = r.postData() || ''; init.headers['content-type'] = 'application/json'; }
  const odp = await fn(new Request(r.url(), init));
  await aktivitaDobehni();
  const setc = odp.headers.get('set-cookie');
  if (setc) cookieJar = setc.split(';')[0];
  route.fulfill({ status: odp.status, contentType: 'application/json; charset=utf-8', body: await odp.text() });
});

const prihlas = async (email, heslo) => {
  await page.fill('#onlineEmail', email);
  await page.fill('#onlineHeslo', heslo);
  await page.click('#prihlaseni-box >> text=Přihlásit');
  await page.waitForFunction((e) => { try { return ONLINE_STAV.ja && ONLINE_STAV.ja.email === e; } catch (x) { return false; } }, email);
  await page.waitForTimeout(600);
};
const lista = () => page.evaluate(() => { renderOnlineLista(); const b = document.getElementById('ukoly-lista-btn');
  return { je: !!b, text: b ? b.innerText.replace(/\s+/g, ' ').trim() : '', barva: b ? (b.querySelector('.ukoly-pocet') || {}).className : '',
    prip: !!document.getElementById('prip-lista-btn'), pn: !!document.getElementById('pn-lista-btn') }; });

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForTimeout(400);

/* ---- A) administrátor ---- */
await prihlas(process.env.ADMIN_EMAIL, 'Zkusebni.Heslo.123');
const a = await lista();
test('A: administrátor má v liště „Úkoly“ s počtem', a.je && /^Úkoly \d+$/.test(a.text), a);
test('A: samostatná tlačítka Připomínky a Pipedrive – nepřeneseno nejsou', !a.prip && !a.pn, a);
const poradi = await page.evaluate(() => [...document.querySelectorAll('#onlineLista > *')].map(e => e.id || e.textContent.trim().slice(0, 12)));
test('A: „Úkoly“ stojí hned za jménem (a nabídkou náhledu)', poradi.indexOf('ukoly-lista-btn') >= 1 && poradi.indexOf('ukoly-lista-btn') <= 2, poradi);
const zalozen = await page.evaluate(() => onlineApi('/api/uzivatele', { akce: 'zaloz', email: 'vedouci.ua@priklad.cz',
  jmeno: 'Věra Zkušební', role: 'Vedoucí', heslo: 'ZkusebniHeslo1' }).then(o => o.ok));
test('A: založení vedoucího', zalozen);

/* ---- B) čekající sleva ---- */
pamet.set('zakazky/z/UA-1', JSON.stringify({ cislo: 'CN-2026-0894', nazevAkce: '<img src=x onerror="window.__XSS=1">Lipová', autor: 'obch@priklad.cz',
  aktivni: 'v1', varianty: [{ id: 'v1', nazev: 'Varianta 1', ridici: true, data: { sleva: { procenta: 18, role: 'Obchodník', stav: 'čeká na schválení' } } }] }));
await page.evaluate(() => { ONLINE_STAV.kopieDiskCeka = null; return ukolyNacti(false); });
const b = await lista();
test('B: sleva čeká → „Úkoly 1“, červený odznak', b.text === 'Úkoly 1' && /ukoly-cerveny/.test(b.barva), b);
await page.click('#ukoly-lista-btn');
await page.waitForSelector('#ukoly-panel [data-ukoly-skupina="schvalovani"]');
const pb = await page.evaluate(() => ({ text: document.getElementById('ukoly-panel').innerText, img: document.querySelectorAll('#ukoly-panel img').length, xss: window.__XSS }));
test('B: v panelu skupina Schválení s číslem zakázky a „sleva 18 %“', /Schválení slev a výjimek/.test(pb.text) && /CN-2026-0894/.test(pb.text) && /sleva 18 %/.test(pb.text), pb.text.slice(0, 300));
/* Snímek pro kontrolu očima jen na vyžádání a MIMO repo (KNG_UA_SNIMEK=/cesta/soubor.png). */
if (process.env.KNG_UA_SNIMEK) await page.screenshot({ path: process.env.KNG_UA_SNIMEK, clip: { x: 0, y: 0, width: 1366, height: 420 } });
test('B: HTML v názvu akce se nespustí (text, ne značka)', pb.img === 0 && !pb.xss && /<img src=x/.test(pb.text), pb);

/* ---- C) poloha a zavření ---- */
const geo = await page.evaluate(() => { const r = document.getElementById('ukoly-panel').getBoundingClientRect();
  const h = document.querySelector('header').getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight, hd: h.bottom }; });
test('C: panel celý v okně, pod lištou', geo.l >= 0 && geo.r <= geo.w && geo.t >= geo.hd - 4 && geo.b <= geo.h, geo);
await page.focus('#ukoly-panel button');
await page.keyboard.press('Escape');
test('C: Escape panel zavře', await page.evaluate(() => getComputedStyle(document.getElementById('ukoly-panel')).display === 'none' && !UKOLY.panel));
await page.click('#ukoly-lista-btn');
await page.waitForSelector('#ukoly-panel button.ukoly-radek');
await page.click('#ukoly-panel h2 button[aria-label="Zavřít"]');
test('C: ✕ panel zavře', await page.evaluate(() => getComputedStyle(document.getElementById('ukoly-panel')).display === 'none'));

/* ---- D) proklik ---- */
await page.evaluate(() => { window.__otevreno = []; const puv = window.schvOtevriZakazku; window.schvOtevriZakazku = k => { window.__otevreno.push(k); }; window.__puv = puv; });
await page.click('#ukoly-lista-btn');
await page.waitForSelector('#ukoly-panel button.ukoly-radek');
await page.click('#ukoly-panel button.ukoly-radek');
const d = await page.evaluate(() => ({ otevreno: window.__otevreno, tab: document.getElementById('tab-schvalovani').classList.contains('act'),
  panel: getComputedStyle(document.getElementById('ukoly-panel')).display }));
test('D: klik na řádek → záložka Schvalování slev a zakázka UA-1, panel zavřený', d.tab && d.otevreno.join() === 'UA-1' && d.panel === 'none', d);
await page.evaluate(() => { window.schvOtevriZakazku = window.__puv; });

/* ---- E) nic nečeká ---- */
pamet.delete('zakazky/z/UA-1');
await page.evaluate(() => { ONLINE_STAV.kopieDiskCeka = null; ONLINE_STAV.retenceVarovani = null; ONLINE_STAV.otiskStav = null; PRIP.sp.seznam = []; PN_UI.polozky = []; PN_UI.smazane = []; });
await page.click('#ukoly-lista-btn');
await page.waitForFunction(() => !UKOLY.nacita && /Nic nečeká/.test(document.getElementById('ukoly-panel').innerText));
await page.evaluate(() => { PRIP.sp.seznam = []; PN_UI.polozky = []; PN_UI.smazane = []; ONLINE_STAV.kopieDiskCeka = null; ukolyPrekresli(); });
const e = await lista();
test('E: nic nečeká → „Úkoly 0“ šedě a v panelu „Nic nečeká“', e.text === 'Úkoly 0' && /ukoly-sedy/.test(e.barva)
  && await page.evaluate(() => /Nic nečeká/.test(document.getElementById('ukoly-panel').innerText)), e);
await page.evaluate(() => ukolyPanelZavri());

/* ---- F) vedoucí ---- */
await page.evaluate(() => onlineOdhlas());
await page.waitForTimeout(500);
test('F: po odhlášení panel i stav prázdné', await page.evaluate(() => !UKOLY.panel && UKOLY.schv === null));
await prihlas('vedouci.ua@priklad.cz', 'ZkusebniHeslo1');
const f = await lista();
test('F: vedoucí tlačítko „Úkoly“ nemá', !f.je, f);

test('bez chyb v konzoli a stránce', chyby.length === 0, chyby);
console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
await prohlizec.close(); server.close();
process.exit(fail ? 1 : 0);
