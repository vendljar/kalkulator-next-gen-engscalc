/* #913 PRIH1 (16. 12. 2026) — stav okna patří účtu, ne počítači.
 *
 * Hlášeno J. V.: po přihlášení kolegyně (Vedoucí) na jeho počítači se jí
 * ukázala jeho poslední karta (Schvalování slev), jeho otevřená zakázka
 * i jeho kroky Zpět. Výchozí stránka po přihlášení má být Kalkulace OCK.
 *
 * Ověřuje se ve skutečném klientovi proti skutečným serverovým funkcím:
 *   1) správce otevře zakázku, přepne na Schvalování, má kroky Zpět
 *      a rozepsanou zálohu → Odhlásit → okno ukazuje prázdnou Novou zakázku
 *      a Kalkulaci OCK; záloha zůstane jen pro jeho účet a nenabízí se;
 *   2) přihlásí se jiný účet → Kalkulace OCK, prázdná zakázka, žádné kroky
 *      Zpět, cizí záloha smazaná, poslední zakázka správce se neotevře;
 *   3) vypršelá relace (401) a přihlášení JINÉHO účtu → totéž;
 *   4) vypršelá relace a přihlášení TÉHOŽ účtu → zakázka i karta zůstanou;
 *   5) obnova stránky (F5) po práci jiného účtu → cizí poslední zakázka
 *      se neotevře (účet se pamatuje i v úložišti prohlížeče).
 * Pojistka: na c4447a0 (před opravou) padají kroky 1, 2, 3 a 5.
 * Spuštění: ADMIN_EMAIL=spravce@priklad.cz node overit_913_jiny_ucet.mjs (po python3 build.py;
 * spust_testy.sh proměnnou nastaví sám) */
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-pro-pokus-913';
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
const VEDOUCI = { email: 'vedouci.913@priklad.cz', heslo: 'VedouciHeslo913' };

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
const cekej = (fn, ms) => page.waitForFunction(fn, null, { timeout: ms || 15000 }).catch(() => {});
const prihlas = async (u) => {
  await cekej(() => !!document.querySelector('#onlineEmail'));
  await page.fill('#onlineEmail', u.email);
  await page.fill('#onlineHeslo', u.heslo);
  await page.click('#prihlaseni-box >> text=Přihlásit');
  await cekej(() => { try { return !!ONLINE_STAV.ja && !ONLINE_STAV.pracuje; } catch (e) { return false; } });
  await page.waitForTimeout(800);
  if (process.env.LADIT) console.log('prihlas', await page.evaluate(() => [ONLINE_STAV.hlaska, !!ONLINE_STAV.ja]));
};
const stav = () => page.evaluate(() => ({
  tab: TAB, cislo: /0913/.test(ZAK.cislo || '') ? ZAK.cislo : '', nazev: ZAK.nazevAkce || '', soubor: ONLINE_STAV.soubor || '',
  zpet: HIST.zpet.length, nabidka: !!HIST.nabidka, ja: ONLINE_STAV.ja ? ONLINE_STAV.ja.email : '',
  zaloha: (() => { try { return JSON.parse(localStorage.getItem('kng_rozpracovano_v1') || 'null'); } catch (e) { return null; } })(),
  posledni: localStorage.getItem('kng_posledni_zakazka_v1') || '',
  schv: (typeof SCHV_CIZI !== 'undefined') ? SCHV_CIZI.stav : '',
  stranka: (document.getElementById('page-schvalovani') || {}).style ? document.getElementById('page-schvalovani').style.display : '?',
}));

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await dlgStub();
await prihlas(SPRAVCE);

/* Příprava: účet Vedoucí, uložená zakázka správce. */
const prip = await page.evaluate(async (v) => {
  const u = await onlineApi('/api/uzivatele', { akce: 'zaloz', email: v.email, jmeno: 'Vedoucí Zkušební', role: 'Vedoucí', heslo: v.heslo });
  set('ZAK.cislo', '2026 - OVP - CN - 0913');
  set('ZAK.nazevAkce', 'Akce správce 913');
  const ulozeno = await zakUlozUI();
  return { u: !!u.ok, ulozeno, soubor: ONLINE_STAV.soubor };
}, VEDOUCI);
test('příprava: účet Vedoucí založen, zakázka správce uložena', prip.u && !!prip.soubor, prip);

/* Rozepsaná práce správce: změna (krok Zpět + záloha) a karta Schvalování. */
const rozpracuj = async () => {
  await page.evaluate(() => { ONLINE_STAV.zmenaUzivatele = true; if (typeof zamekCteniVypni === 'function') zamekCteniVypni();
    set('ZAK.nazevAkce', 'Rozepsáno správcem 913'); prepniTab('schvalovani'); });
  await page.waitForTimeout(1800);   // záloha se zapisuje po 1,2 s klidu
};
await rozpracuj();
let s = await stav();
test('příprava: správce má otevřenou zakázku, Schvalování, kroky Zpět a zálohu',
  s.tab === 'schvalovani' && s.cislo && s.zpet > 0 && !!s.zaloha, s);
test('záloha nese účet, pod kterým vznikla', s.zaloha && s.zaloha.ucet === SPRAVCE.email, s.zaloha);

console.log('\n1) odhlášení');
await page.evaluate(() => onlineOdhlas());
await page.waitForTimeout(800);
s = await stav();
test('po odhlášení: karta Kalkulace OCK', s.tab === 'kalk', s);
test('po odhlášení: v okně prázdná Nová zakázka', !s.cislo && !s.soubor && s.nazev !== 'Rozepsáno správcem 913', s);
test('po odhlášení: žádné kroky Zpět', s.zpet === 0, s);
test('po odhlášení: záloha správce zůstala, ale nenabízí se', !!s.zaloha && s.zaloha.ucet === SPRAVCE.email && !s.nabidka, s);

console.log('\n2) přihlášení jiného účtu po odhlášení');
await prihlas(VEDOUCI);
s = await stav();
test('Vedoucí: přihlášena', s.ja === VEDOUCI.email, s);
test('Vedoucí: karta Kalkulace OCK', s.tab === 'kalk' && s.stranka === 'none', s);
test('Vedoucí: prázdná zakázka, ne zakázka správce', !s.cislo && !s.soubor, s);
test('Vedoucí: žádné kroky Zpět správce', s.zpet === 0, s);
test('Vedoucí: záloha správce smazaná, nic se nenabízí', !s.zaloha && !s.nabidka, s);

console.log('\n3) vypršelá relace správce a přihlášení jiného účtu');
await page.evaluate(() => onlineOdhlas()); await page.waitForTimeout(500);
await prihlas(SPRAVCE);
await page.evaluate(async (soubor) => { await onlineOtevri(soubor); }, prip.soubor);
await page.waitForTimeout(500);
await rozpracuj();
s = await stav();
test('příprava: správce znovu v zakázce na Schvalování', s.tab === 'schvalovani' && !!s.soubor && s.zpet > 0, s);
/* Relace vyprší: server přestane cookie znát, další dotaz vrátí 401. */
cookieJar = '';
await page.evaluate(() => onlineApi('/api/zakazky').catch(() => null));
await page.waitForTimeout(300);
s = await stav();
test('příprava: relace vypršela (ja = null), zakázka v okně zůstala', !s.ja && !!s.soubor, s);
await page.evaluate(() => render());
await prihlas(VEDOUCI);
s = await stav();
test('Vedoucí po vypršení: karta Kalkulace OCK', s.tab === 'kalk', s);
test('Vedoucí po vypršení: prázdná zakázka, žádné kroky Zpět', !s.cislo && !s.soubor && s.zpet === 0, s);
test('Vedoucí po vypršení: záloha správce smazaná', !s.zaloha && !s.nabidka, s);

console.log('\n4) vypršelá relace a přihlášení téhož účtu');
await page.evaluate(async (soubor) => { await onlineOtevri(soubor); }, prip.soubor);
await page.waitForTimeout(500);
await page.evaluate(() => prepniTab('schvalovani'));
const predVyprsenim = await stav();
cookieJar = '';
await page.evaluate(() => onlineApi('/api/zakazky').catch(() => null));
await page.evaluate(() => render());
await prihlas(VEDOUCI);
s = await stav();
test('týž účet po vypršení: zakázka i karta zůstaly', s.tab === 'schvalovani' && s.soubor === predVyprsenim.soubor && !!s.cislo, { s, predVyprsenim });

console.log('\n5) obnova stránky po práci jiného účtu');
/* Vedoucí má v prohlížeči zapamatovanou poslední zakázku; správce se
 * přihlásí po F5 (nová stránka, paměť okna prázdná). */
test('příprava: poslední zakázka zapamatovaná', !!s.posledni, s);
await page.evaluate(() => onlineApi('/api/odhlaseni', {}).catch(() => null));   // relace pryč, okno o tom neví
cookieJar = '';
await page.evaluate(() => localStorage.setItem('kng_posledni_zakazka_v1', localStorage.getItem('kng_posledni_zakazka_v1') || ''));
const posledniPred = s.posledni;
await page.reload();
await page.waitForFunction(() => typeof window.render === 'function');
await dlgStub();
await page.evaluate((p) => localStorage.setItem('kng_posledni_zakazka_v1', p), posledniPred);
await prihlas(SPRAVCE);
await page.waitForTimeout(800);
s = await stav();
test('správce po F5: zakázka Vedoucí se sama neotevřela', !s.soubor && !s.cislo && s.tab === 'kalk', s);
test('správce po F5: značka poslední zakázky Vedoucí smazaná', !s.posledni, s);

test('bez chyb stránky', chyby.length === 0, chyby);
await b.close(); server.close();
console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
