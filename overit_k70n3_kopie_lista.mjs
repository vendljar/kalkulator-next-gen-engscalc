/* ============================================================
 * K70-N3 (TESTOVÁNÍ 4, STAV_KOLO70A; J. V. 30. 11. 2026 na ostrém webu:
 * klik na „⚠ Zkopírovat zálohu na Disk teď" v liště nahoře a „nic se
 * nestalo"; poslední kopie na Disku 24. 11.).
 *
 * Příčina: onlineKopieDiskTed hlásila výsledek jen přes onlineZprava() →
 * ONLINE_STAV.hlaska, kterou lišta (renderOnlineLista) nekreslí. Každé
 * selhání (zamítnuté právo zápisu, „User activation is required", zrušený
 * výběr složky, prohlížeč bez showDirectoryPicker) bylo neviditelné a žlutý
 * pruh zůstal beze změny.
 *
 * Harness: SKUTEČNÝ klient (dist/kalkulacka.html) proti SKUTEČNÝM serverovým
 * funkcím (vzor overit_dz_kopie_disk.mjs), pamětové úložiště místo Blobs,
 * SKUTEČNÝ modál hlaska() z src/ui/dialog.js (nepřepisuje se). Jen dotaz na
 * heslo správce se podstrčí (heslo zadává člověk).
 *
 * Případy (klik myší na #online-lista-kopie-disk):
 *   A zamítnuté právo → viditelný #dlg s důvodem a návodem, kopieDiskCeka
 *     = { duvod: 'chyba' } a důvod v bublině tlačítka; složka zapomenuta;
 *     druhý klik → výběr složky → kopie → #dlg s potvrzením, pruh zmizí;
 *   B zrušený výběr složky → #dlg „složka nebyla vybrána";
 *   C prohlížeč bez showDirectoryPicker → #dlg „neumí zapisovat do složky";
 *   D výběr složky bez aktivace („User activation is required") → #dlg;
 *   E v otevřené kartě Nastavení → Databáze → žádný modál (hláška v kartě);
 *   F žádost o právo zápisu, která nikdy neodpoví (J. V. 30. 11. ~13:00:
 *     tlačítka záloh v kartě Databáze zůstala šedá) → do limitu #dlg
 *     „Kopie se nedokončila — …" a tlačítka záloh znovu aktivní;
 *   G onlineUloz se synchronní výjimkou při odeslání → tlačítka záloh
 *     zůstanou aktivní (pracuje = false).
 *
 * Pojistka: na 4e69c27 (main v24.11.7) i na integraci 86a30c1 před opravou
 * 12 OK / 17 FAIL (žádný #dlg, kopieDiskCeka beze změny, F visí, G zamkne
 * tlačítka záloh); na e7bd9bd (bez limitů) 23 OK / 6 FAIL (F, G); po opravě 29 / 0.
 *
 * Spuštění: NODE_PATH=$(npm root -g) node overit_k70n3_kopie_lista.mjs
 * ============================================================ */
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import path from 'path';
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-jen-pro-harness';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
if (!process.env.ADMIN_EMAIL) process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
delete process.env.PROSTREDI;
process.env.SITE_ID = 'zkusebni-site';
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

const fn = async (j) => (await import('./netlify/functions/' + j + '.mjs')).default;
const FUNKCE = {
  '/api/zdravi': await fn('zdravi'), '/api/funkce': await fn('funkce'), '/api/ja': await fn('ja'),
  '/api/prihlaseni': await fn('prihlaseni'), '/api/odhlaseni': await fn('odhlaseni'), '/api/uzivatele': await fn('uzivatele'),
  '/api/program': await fn('program'), '/api/zakazky': await fn('zakazky'), '/api/zaloha': await fn('zaloha'),
  '/api/firma': await fn('firma'), '/api/zobrazeni': await fn('zobrazeni'), '/api/popisy': await fn('popisy'),
  '/api/zakaznici': await fn('zakaznici'), '/api/zaloha_vynuceno': await fn('zaloha_vynuceno'),
  '/api/sablony': await fn('sablony'), '/api/analytika': await fn('analytika'), '/api/slovnik': await fn('slovnik'),
  '/api/controlling': await fn('controlling'), '/api/pd/stav': await fn('pd_stav'),
};
const { porizOtisk } = await import('./netlify/lib/zalohovani.mjs');

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_k70n3_kopie_lista.mjs'); process.exit(2); }
const { hlidejHarness } = require('./nastroje/harness_hlidac.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

const EMAIL = process.env.ADMIN_EMAIL, HESLO = process.env.ADMIN_INIT_HESLO;
const html = readFileSync(path.resolve('dist/kalkulacka.html'));
const server = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;
const prohlizec = await chromium.launch({ args: ['--no-sandbox'] });

/* Server: dnešní noční otisk + záznam kopie z 24. 11. (jako na ostrém 30. 11.). */
const DNES = new Date().toISOString().slice(0, 10);
await porizOtisk('nocni-otisk', '', DNES);
pamet.set('zalohy/kopie-disk', JSON.stringify({ kdy: '2026-11-24T08:00:00.000Z', soubor: 'otisk_main_2026-11-24_0300.json.gz',
  velikostB: 4096, sha256: 'a'.repeat(64), otisk: '2026-11-24', puvod: 'nocni-otisk', slozka: '_Zaloha Netlify DB',
  potvrzeno: 'heslo-spravce', prostredi: 'main' }));

/* Složka „_Zaloha Netlify DB" v paměti stránky (headless Chromium výběr neukáže). */
const SLOZKA_SKRIPT = () => {
  const soubory = new Map();
  const d = window.__disk = { soubory, pravo: 'granted', odpoved: 'granted', vyber: 0, vyberChyba: null, pravoVisi: false };
  d.nova = () => ({ kind: 'directory', name: '_Zaloha Netlify DB',
    queryPermission: async () => d.pravo,
    requestPermission: () => d.pravoVisi ? new Promise(() => {})
      : Promise.resolve(d.pravo === 'prompt' ? (d.pravo = d.odpoved) : d.pravo),
    getFileHandle: async (jmeno, o) => {
      if (!soubory.has(jmeno) && !(o && o.create)) throw new DOMException('není', 'NotFoundError');
      return { createWritable: async () => { const casti = [];
          return { write: async (t) => { casti.push(t); }, close: async () => { soubory.set(jmeno, new Blob(casti)); } }; },
        getFile: async () => soubory.get(jmeno) || new Blob([]) };
    },
    values: async function* () {
      if (d.pravo !== 'granted') throw new DOMException('Permission was denied.', 'NotAllowedError');
      for (const jm of [...soubory.keys()]) yield { kind: 'file', name: jm }; },
    removeEntry: async (jmeno) => { soubory.delete(jmeno); } });
  d.picker = async () => {
    d.vyber++;
    if (d.vyberChyba) throw new DOMException(d.vyberChyba[1], d.vyberChyba[0]);
    d.pravo = 'granted'; return d.nova(); };
  window.showDirectoryPicker = d.picker;
};

const kontext = await prohlizec.newContext();
const page = await kontext.newPage();
hlidejHarness({ page, uklid: async () => { await prohlizec.close(); server.close(); } });
const chyby = [];
page.on('pageerror', e => chyby.push('pageerror: ' + e.message));
let cookieJar = '';
await page.route('**/api/**', async route => {
  const r = route.request();
  const url = new URL(r.url());
  const f = FUNKCE[url.pathname];
  if (!f) return route.fulfill({ status: 404, body: '{"ok":false}' });
  const init = { method: r.method(), headers: { cookie: cookieJar } };
  if (r.method() === 'POST') init.body = r.postData() || '';
  const odp = await f(new Request(r.url(), init));
  const setc = odp.headers.get('set-cookie');
  if (setc) cookieJar = setc.split(';')[0];
  route.fulfill({ status: odp.status, contentType: 'application/json; charset=utf-8', body: await odp.text() });
});
await page.addInitScript(SLOZKA_SKRIPT);
await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForTimeout(300);
/* bez zapamatované složky: automatika po přihlášení jen poznamená, že kopie čeká */
await page.evaluate(() => { KOPIE_DISK.slozka = null; KOPIE_DISK.nacteno = true; });
await page.fill('#onlineEmail', EMAIL);
await page.fill('#onlineHeslo', HESLO);
await page.click('#prihlaseni-box >> text=Přihlásit');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } }, null, { timeout: 15000 });
await page.waitForFunction(() => !!ONLINE_STAV.kopieDiskCeka, null, { timeout: 8000 }).catch(() => {});
/* heslo správce zadává člověk — podstrčí se jen tenhle dotaz, modál hlaska() zůstává skutečný */
await page.evaluate((h) => { window.dotazHeslo = () => Promise.resolve(h); }, HESLO);

/* Výchozí stav každého případu: kopie čeká (žlutý pruh v liště), žádný modál. */
async function priprav(nastav) {
  await page.evaluate((nastav) => {
    const d = window.__disk;
    const stary = document.getElementById('dlg'); if (stary) stary.remove();
    if (typeof zavriNastaveni === 'function') zavriNastaveni();
    d.vyber = 0; d.vyberChyba = nastav.vyberChyba || null; d.pravoVisi = !!nastav.pravoVisi; d.pravo = nastav.pravo || 'granted'; d.odpoved = nastav.odpoved || 'granted';
    window.showDirectoryPicker = nastav.bezPickeru ? undefined : d.picker;
    KOPIE_DISK.slozka = nastav.slozka ? d.nova() : null;
    ONLINE_STAV.kopieDiskCeka = { duvod: 'slozka', text: 'Denní kopie zálohy na Disk čeká: (výchozí stav harnessu).' };
    ONLINE_STAV.pracuje = false;
    render();
  }, nastav);
}
async function klikLista() {
  await page.click('#online-lista-kopie-disk');
  /* před opravou F: operace visí a pracuje zůstane true — FAIL, ne pád harnessu */
  const dobehla = await page.waitForFunction(() => !ONLINE_STAV.pracuje, null, { timeout: 15000 }).then(() => true, () => false);
  test('K70-N3: operace kopie do 15 s skončila (pracuje = false)', dobehla);
  await page.waitForTimeout(150);
}
const dlg = async () => {
  const el = await page.$('#dlg');
  const viditelny = el ? await el.isVisible() : false;
  return { viditelny, text: viditelny ? await el.innerText() : '' };
};
const stav = () => page.evaluate(() => {
  const b = document.getElementById('online-lista-kopie-disk');
  return { ceka: ONLINE_STAV.kopieDiskCeka, titulek: b ? b.getAttribute('title') : null, tlacitko: !!b,
    vyber: window.__disk.vyber, slozka: !!KOPIE_DISK.slozka, soubory: [...window.__disk.soubory.keys()] };
});
const zavriDlg = async () => { if (await page.$('#dlg [data-dlg="ano"]')) await page.click('#dlg [data-dlg="ano"]'); };

/* ---- A) zamítnuté právo → modál; druhý klik → výběr složky → kopie ---- */
{
  await priprav({ slozka: true, pravo: 'prompt', odpoved: 'denied' });
  await klikLista();
  const m = await dlg(), s = await stav();
  test('K70-N3 A: zamítnuté právo → viditelný #dlg s důvodem',
    m.viditelny && /nepovolil zápis do složky „_Zaloha Netlify DB"/.test(m.text), m);
  test('K70-N3 A: hláška má návod — vyberte „_Zaloha Netlify DB" na Disku Google a zápis povolte',
    /vyberte složku „_Zaloha Netlify DB" na Disku Google a zápis povolte/.test(m.text), m.text);
  test('K70-N3 A: kopieDiskCeka = { duvod: "chyba" } s posledním důvodem',
    !!s.ceka && s.ceka.duvod === 'chyba' && /nepovolil zápis/.test(s.ceka.text), s.ceka);
  test('K70-N3 A: bublina tlačítka v liště nese poslední důvod', s.tlacitko && /nepovolil zápis/.test(s.titulek || ''), s.titulek);
  test('K70-N3 A: zamítnutá složka zapomenuta (příští klik nabídne výběr)', s.slozka === false, s);
  await zavriDlg();
  await klikLista();
  const m2 = await dlg(), s2 = await stav();
  test('K70-N3 A: druhý klik → výběr složky → kopie se pořídila',
    s2.vyber === 1 && s2.soubory.some(j => /^otisk_main_/.test(j)), s2);
  test('K70-N3 A: úspěch → viditelný #dlg s potvrzením', m2.viditelny && /Záloha zkopírována na Disk/.test(m2.text), m2);
  test('K70-N3 A: po úspěchu výzva zmizí (kopieDiskCeka null, tlačítko v liště pryč)', !s2.ceka && !s2.tlacitko, s2);
  await zavriDlg();
}
/* ---- B) zrušený výběr složky ---- */
{
  await priprav({ slozka: false, vyberChyba: ['AbortError', 'The user aborted a request.'] });
  await klikLista();
  const m = await dlg(), s = await stav();
  test('K70-N3 B: zrušený výběr → viditelný #dlg „složka nebyla vybrána" s návodem',
    m.viditelny && /složka nebyla vybrána/.test(m.text) && /na Disku Google/.test(m.text), m);
  test('K70-N3 B: kopieDiskCeka = chyba, důvod v bublině', !!s.ceka && s.ceka.duvod === 'chyba'
    && /nebyla vybrána/.test(s.titulek || ''), s);
  await zavriDlg();
}
/* ---- C) prohlížeč bez showDirectoryPicker ---- */
{
  await priprav({ slozka: false, bezPickeru: true });
  await klikLista();
  const m = await dlg(), s = await stav();
  test('K70-N3 C: bez pickeru → viditelný #dlg „neumí zapisovat do složky — použijte Chrome nebo Edge"',
    m.viditelny && /neumí zapisovat do složky/.test(m.text) && /Chrome nebo Edge/.test(m.text), m);
  test('K70-N3 C: kopieDiskCeka = chyba, důvod v bublině', !!s.ceka && s.ceka.duvod === 'chyba'
    && /neumí zapisovat/.test(s.titulek || ''), s);
  await zavriDlg();
}
/* ---- D) „User activation is required" ---- */
{
  await priprav({ slozka: false, vyberChyba: ['SecurityError', 'User activation is required to request permissions.'] });
  await klikLista();
  const m = await dlg(), s = await stav();
  test('K70-N3 D: výběr bez aktivace → viditelný #dlg „Kopii zálohy na Disk se nepodařilo pořídit"',
    m.viditelny && /Kopii zálohy na Disk se nepodařilo pořídit/.test(m.text), m);
  test('K70-N3 D: kopieDiskCeka = chyba, žlutý pruh zůstal s důvodem', !!s.ceka && s.ceka.duvod === 'chyba' && s.tlacitko, s);
  await zavriDlg();
}
/* ---- E) v otevřené kartě Nastavení → Databáze bez zdvojení ---- */
{
  await priprav({ slozka: false, vyberChyba: ['AbortError', 'The user aborted a request.'] });
  await page.evaluate(() => { otevriNastaveni(); nastPanel('databaze'); });
  await page.click('#online-kopie-disk-ceka button');
  await page.waitForFunction(() => !ONLINE_STAV.pracuje, null, { timeout: 15000 });
  await page.waitForTimeout(150);
  const m = await dlg();
  const karta = await page.evaluate(() => (document.getElementById('nastaveni-overlay') || {}).innerText || '');
  test('K70-N3 E: v kartě Databáze žádný modál navíc', !m.viditelny, m);
  test('K70-N3 E: v kartě Databáze je hláška vidět', /složka nebyla vybrána/.test(karta), karta.slice(0, 300));
  await page.evaluate(() => zavriNastaveni());
}
/* Tlačítka záloh v kartě Databáze (podmínka `pracuje ? disabled`). */
const tlacitkaZaloh = () => page.evaluate(() => {
  otevriNastaveni(); nastPanel('databaze');
  const b = [...document.querySelectorAll('#nastaveni-overlay button')]
    .filter(x => /Zálohovat teď|Zkopírovat zálohu na Disk teď|Stáhnout zálohu|Obnovit ze zálohy/.test(x.textContent));
  const r = { pocet: b.length, sede: b.filter(x => x.disabled).map(x => x.textContent.trim()), pracuje: ONLINE_STAV.pracuje };
  zavriNastaveni();
  return r;
});
/* ---- F) žádost o právo nikdy neodpoví → limit ---- */
{
  await priprav({ slozka: true, pravo: 'prompt', pravoVisi: true });
  await page.evaluate(() => { KOPIE_DISK.limitMs = Object.assign({}, KOPIE_DISK.limitMs, { pravo: 400 }); });
  const t0 = Date.now();
  await klikLista();
  const m = await dlg(), z = await tlacitkaZaloh(), s = await stav();
  test('K70-N3 F: visící žádost o právo → do limitu viditelný #dlg „Kopie se nedokončila — …"',
    m.viditelny && /Kopie se nedokončila — prohlížeč do 3 min neodpověděl na dotaz o právo zápisu/.test(m.text)
    && Date.now() - t0 < 10000, m);
  test('K70-N3 F: tlačítka záloh v kartě Databáze znovu aktivní (pracuje = false)',
    z.pocet >= 4 && z.sede.length === 0 && z.pracuje === false, z);
  test('K70-N3 F: důvod v bublině tlačítka v liště', /nedokončila/.test(s.titulek || ''), s.titulek);
  await zavriDlg();
  await page.evaluate(() => { KOPIE_DISK.limitMs = Object.assign({}, KOPIE_DISK.limitMs, { pravo: 180000 }); window.__disk.pravoVisi = false; });
}
/* ---- G) onlineUloz se synchronní výjimkou při odeslání ---- */
{
  const r = await page.evaluate(async () => {
    const puvodni = window.onlineApi;
    let volano = 0;
    window.onlineApi = (cesta, telo, metoda) => {
      if (cesta === '/api/zakazky' && telo && telo.zakazka) { volano++; throw new TypeError('Converting circular structure to JSON'); }
      return puvodni(cesta, telo, metoda);
    };
    ZAK.cislo = '2026 - OPR - CN - 9999'; ZAK.nazevAkce = 'Zkouška K70-N3';
    let v;
    try { v = await onlineUloz({}); } catch (e) { v = 'výjimka: ' + e.message; }
    window.onlineApi = puvodni;
    return { v, volano, pracuje: ONLINE_STAV.pracuje, hlaska: ONLINE_STAV.hlaska };
  });
  const z = await tlacitkaZaloh();
  test('K70-N3 G: uložení došlo k odeslání (zkouška míří na správné místo)', r.volano === 1, r);
  test('K70-N3 G: synchronní výjimka při odeslání → pracuje = false, tlačítka záloh aktivní',
    r.pracuje === false && z.sede.length === 0, [r, z]);
  test('K70-N3 G: selhání uložení je vidět („Neuloženo online: …")', /Neuloženo online/.test(r.hlaska || ''), r.hlaska);
}
test('K70-N3: bez chyb stránky', chyby.length === 0, chyby);

await prohlizec.close(); server.close();
console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
process.exit(fail ? 1 : 0);
