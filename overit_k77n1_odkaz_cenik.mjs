/* RYCHLÁ K77-N1 (kolo 77, 8. 12. 2026) — rozpracovaná zakázka otevřená
 * odkazem ?zakazka= se nesmí přepočítat ceníkem ze sestavení.
 *
 * V prohlížeči proti SKUTEČNÝM serverovým funkcím nad paměťovým úložištěm
 * (do sítě nic). Na ostrém webu se v 5 z 6 běhů zakázka otevřela dřív, než
 * onlineTik odloženě nasadil platný ceník: srovnání počítalo z ceníku ze
 * sestavení (ULO_PREPOCET.verze = null) a dialog hlásil „Ceník se … změnil,
 * cena snížena“. Závod se tu řídí deterministicky: v běhu „zadrženo“ harness
 * nasazení v onlineTik pozdrží, dokud se zakázka neotevře (stejná technika
 * jako overit_pd_cerstva.mjs); v běhu „volně“ nic nezdržuje.
 *
 * Kontroly v každém běhu: dialog o přepočtu se neotevře (ceník zakázky =
 * platný), ULO_PREPOCET.verze = zveřejněná verze, ceník varianty (marže,
 * hodinová sazba) = zveřejněný, cena rozpracovaných = uložená. Navíc výpadek
 * /api/program: srovnání se nespustí, ceny zůstanou uložené.
 * Pojistka: na 0460b86e (před opravou) padají běhy „zadrženo“ (dialog,
 * verze null, marže a cena z ceníku ze sestavení) i výpadek.
 * Spuštění: node overit_k77n1_odkaz_cenik.mjs (po sestavení dist/kalkulacka.html) */
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-pro-overit-k77n1';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR','PIPEDRIVE_TOKEN','PIPEDRIVE_DOMENA','PROSTREDI','NETLIFY','CONTEXT','URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
  async seznam(p) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (p || ''))).map(x => x.slice(nazev.length + 1)); },
});
globalThis.fetch = async (u) => { throw new Error('síť zakázaná ' + u); };
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const F = {};
for (const [p, m] of [['/api/zdravi','zdravi'],['/api/ja','ja'],['/api/prihlaseni','prihlaseni'],['/api/uzivatele','uzivatele'],['/api/program','program'],['/api/zakazky','zakazky'],['/api/firma','firma'],['/api/zobrazeni','zobrazeni'],['/api/zakaznici','zakaznici'],['/api/sablony','sablony'],['/api/analytika','analytika'],['/api/funkce','funkce'],['/api/pd/stav','pd_stav']])
  F[p] = (await import('./netlify/functions/' + m + '.mjs')).default;
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const html = readFileSync('dist/kalkulacka.html');
const server = createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;
const b = await chromium.launch({ args: ['--no-sandbox'] });
const page = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
const chyby = []; page.on('pageerror', e => chyby.push(String(e)));
let cookieJar = '';
await page.route('**/api/**', async route => {
  const r = route.request(); const url = new URL(r.url()); const fn = F[url.pathname];
  if (url.pathname === '/api/ja' && globalThis.__brana) await globalThis.__brana;
  if (url.pathname === '/api/program' && r.method() === 'GET' && globalThis.__programVypadek) return route.fulfill({ status: 503, body: '{"ok":false,"chyba":"výpadek (zkouška)"}' });
  if (!fn) return route.fulfill({ status: 404, body: '{"ok":false}' });
  const init = { method: r.method(), headers: { cookie: cookieJar } };
  if (r.method() === 'POST') init.body = r.postData() || '';
  const odp = await fn(new Request(r.url(), init));
  const setc = odp.headers.get('set-cookie'); if (setc) cookieJar = setc.split(';')[0];
  route.fulfill({ status: odp.status, contentType: 'application/json; charset=utf-8', body: await odp.text() });
});
/* volba = dialog; zaznamená se text a odpoví se „ponechat“ (nic nepřijímat). */
const stub = () => page.evaluate(() => { window.__dialogy = []; window.potvrd = () => Promise.resolve(true); window.hlaska = () => Promise.resolve();
  window.volba = (t, m) => { window.__dialogy.push(String(t)); return Promise.resolve((m && m[m.length - 1] && m[m.length - 1].kod) || 'zustat'); };
  window.dotazHeslo = () => Promise.resolve('Zkusebni.Heslo.123'); });
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };

await page.goto(ADRESA); await page.waitForFunction(() => typeof window.render === 'function'); await stub();
await page.fill('#onlineEmail', 'spravce@priklad.cz'); await page.fill('#onlineHeslo', 'Zkusebni.Heslo.123');
await page.click('#prihlaseni-box >> text=Přihlásit');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } }, null, { timeout: 10000 });
await page.waitForTimeout(1500);
/* Zveřejněný ceník se zřetelně liší od ceníku ze sestavení (marže 0 → 0,3). */
await page.evaluate(async () => { prepniTab('cenik'); set('C.marze', 0.3); set('PC.marze', 0.35); set('C.montazHodKc', 1234);
  await onlineZverejni('pokus K77-N1'); });
await page.waitForTimeout(1500);
const verzeZver = await page.evaluate(() => ONLINE_STAV.db && ONLINE_STAV.db.platny && ONLINE_STAV.db.platny.verze);
test('příprava: ceník zveřejněn', verzeZver != null, verzeZver);
/* Rozpracovaná zakázka s cenou, uložená nad zveřejněným ceníkem. */
const ulozena = await page.evaluate(async () => {
  window.potvrd = () => Promise.resolve(true); await novaZakazkaUI();
  ZAK.cislo = '2026 - OPR - CN - 0777'; ZAK.nazevAkce = 'Ověření K77-N1'; set('ZAK.adresa', 'Zkušební 1, Praha');
  set('OCK.zadani.typSachty', 'exteriérová'); set('OCK.zadani.sirka', 1.6); set('OCK.zadani.hloubka', 1.4);
  set('OCK.zadani.zdvih', 9); set('OCK.zadani.prejezd', 3.5); set('OCK.zadani.prohluben', 1.1); set('OCK.zadani.nastupiste', 4);
  const u = await onlineUloz();
  const d = aktivniVarianta(ZAK).data;
  return { u, soubor: ONLINE_STAV.soubor, marze: d.cenik.marze, hod: d.cenik.montazHodKc, cena: cenikCenaRozpracovanych(ZAK, JEKLY).cena };
});
test('příprava: rozpracovaná zakázka uložena nad zveřejněným ceníkem', ulozena.u === true && !!ulozena.soubor && ulozena.marze === 0.3 && ulozena.cena > 0, ulozena);

const otevriOdkazem = async (zadrzet) => {
  let pust; globalThis.__brana = new Promise(r => { pust = r; });
  await page.goto(ADRESA + '/?zakazka=' + encodeURIComponent(ulozena.soubor)); await page.waitForFunction(() => typeof window.render === 'function'); await stub();
  if (zadrzet) {
    /* ZÁVOD z provozu: nasazení platného ceníku v onlineTik počká, dokud se zakázka neotevře. */
    await page.evaluate(() => { window.__povol = false; const puv = window.onlineTik; window.onlineTik = () => { if (window.__povol) return puv(); const db = ONLINE_STAV.db; ONLINE_STAV.db = null; try { puv(); } finally { ONLINE_STAV.db = db; } }; });
  }
  pust(); globalThis.__brana = null;
  await page.waitForFunction(() => ONLINE_STAV.soubor && ONLINE_STAV.ja, null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const hned = await page.evaluate(() => ({ verze: ULO_PREPOCET.verze, dialogy: window.__dialogy.slice(), zaloha: !!ULO_PREPOCET.zaloha }));
  await page.evaluate(() => { window.__povol = true; render(); }); await page.waitForTimeout(800);
  return Object.assign(hned, await page.evaluate(() => { const d = aktivniVarianta(ZAK).data;
    return { soubor: ONLINE_STAV.soubor, marze: d.cenik.marze, hod: d.cenik.montazHodKc, cena: cenikCenaRozpracovanych(ZAK, JEKLY).cena,
      pozdejiDialogy: window.__dialogy.slice() }; }));
};
const BEHY = ['zadrženo', 'volně', 'zadrženo', 'zadrženo', 'volně', 'zadrženo'];
for (let i = 0; i < BEHY.length; i++) {
  const s = await otevriOdkazem(BEHY[i] === 'zadrženo');
  const n = 'běh ' + (i + 1) + '/' + BEHY.length + ' (' + BEHY[i] + ')';
  test(n + ': zakázka z odkazu otevřena', s.soubor === ulozena.soubor, s.soubor);
  test(n + ': žádný dialog „Ceník se změnil“', s.pozdejiDialogy.length === 0 && !s.zaloha, s.pozdejiDialogy.map(t => t.slice(0, 160)));
  test(n + ': srovnání nad zveřejněnou verzí (ULO_PREPOCET.verze)', s.verze === verzeZver, s.verze);
  test(n + ': ceník varianty = zveřejněný (marže, hodinová sazba)', s.marze === 0.3 && s.hod === 1234, [s.marze, s.hod]);
  test(n + ': cena rozpracovaných = uložená', Math.abs(s.cena - ulozena.cena) < 0.5, [s.cena, ulozena.cena]);
}
/* Výpadek platného ceníku: srovnání se nespustí, ceny zůstanou uložené. */
globalThis.__programVypadek = true;
const v = await otevriOdkazem(true);
globalThis.__programVypadek = false;
test('výpadek ceníku: zakázka otevřena', v.soubor === ulozena.soubor, v.soubor);
test('výpadek ceníku: bez dialogu a bez přepočtu ceníkem ze sestavení', v.pozdejiDialogy.length === 0 && !v.zaloha, v.pozdejiDialogy.map(t => t.slice(0, 160)));
test('výpadek ceníku: ceník a cena varianty zůstaly uložené', v.marze === 0.3 && Math.abs(v.cena - ulozena.cena) < 0.5, [v.marze, v.cena, ulozena.cena]);
test('bez chyb na stránce', chyby.length === 0, chyby);
await b.close(); server.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
