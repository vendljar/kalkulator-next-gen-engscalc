/* Ověření ONLINE DATABÁZE v prohlížeči (4. 8. 2026; rozšířeno o přihlašovací
 * stránku, lištu v rohu, změnu vlastního hesla a role).
 *
 * Node testy (netlify/test_funkce.mjs) ověřují serverové funkce, smoke.mjs
 * hlídá, že aplikace nad file:// mlčí. Tady se testuje to, co ani jeden
 * z nich neumí: SKUTEČNÝ klient proti SKUTEČNÉMU serverovému kódu.
 *
 * Jak: sestavená aplikace se servíruje přes lokální http server (online
 * vrstva se probouzí jen nad http/https) a každé volání /api/* se předá
 * OPRAVDOVÝM funkcím z netlify/functions — s pamětovým úložištěm místo
 * Blobs a s vlastní správou cookie. Žádný mock chování.
 *
 * Spuštění: NODE_PATH=$(npm root -g) node overit_online.mjs
 */
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-jen-pro-harness';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) {
    return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || '')))
      .map(x => x.slice(nazev.length + 1));
  },
  /* Mazání (7. 9. 2026): krok „obnova ze zálohy" nejdřív zakázku smaže
   * přes DELETE /api/zakazky, aby měla obnova co vracet. */
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import { gzipSync } from 'node:zlib';
import { createRequire } from 'module';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import path from 'path';
import zdravi from './netlify/functions/zdravi.mjs';
import ja from './netlify/functions/ja.mjs';
import prihlaseni from './netlify/functions/prihlaseni.mjs';
import odhlaseni from './netlify/functions/odhlaseni.mjs';
import uzivatele from './netlify/functions/uzivatele.mjs';
import program from './netlify/functions/program.mjs';
import zakazky from './netlify/functions/zakazky.mjs';
import zaloha from './netlify/functions/zaloha.mjs';
import firma from './netlify/functions/firma.mjs';
import zobrazeni from './netlify/functions/zobrazeni.mjs';
import popisyFn from './netlify/functions/popisy.mjs';
import zakazniciFn from './netlify/functions/zakaznici.mjs';
import pripominkyFn from './netlify/functions/pripominky.mjs';   // PR: klient se po přihlášení ptá na nastavení připomínek
import zalohaVynuceno from './netlify/functions/zaloha_vynuceno.mjs';
import { porizOtisk } from './netlify/lib/zalohovani.mjs';
import sablonyFn from './netlify/functions/sablony.mjs';
import analytikaFn from './netlify/functions/analytika.mjs';
import obnovaFn from './netlify/functions/obnova.mjs';
import slovnikFn from './netlify/functions/slovnik.mjs';
import controllingFn from './netlify/functions/controlling.mjs';
import pdStavFn from './netlify/functions/pd_stav.mjs';
import pdNeprenesFn from './netlify/functions/pd_neprenes.mjs';   // PN2 #870
import schvalovaniFn from './netlify/functions/schvalovani.mjs';   // #894 UA1

/* Dialogy jsou od 2. 9. 2026 v aplikaci (src/ui/dialog.js), ne nativní —
 * `page.on('dialog')` už tedy nic nechytí. Harness si proto potvrzování
 * zjednoduší: potvrd/hlaska/dotaz se nahradí funkcemi, které si text
 * zapamatují a rovnou odpoví „ano". Skutečný modál (kliknutí, Esc, Enter,
 * ovladatelnost stránky po zavření) ověřuje samostatný overit_dialogy.mjs. */
const dlgStub = async (page) => page.evaluate(() => {
  window.__dlgTexty = [];
  window.potvrd = (t) => { window.__dlgTexty.push(String(t)); return Promise.resolve(true); };
  window.hlaska = (t) => { window.__dlgTexty.push(String(t)); return Promise.resolve(); };
  window.dotaz = (t, v) => { window.__dlgTexty.push(String(t)); return Promise.resolve(v == null ? '' : v); };
  /* Heslo správce k citlivé akci (B77, 13. 10. 2026): odpověď si harness
   * nastaví ve `window.__dlgHeslo` (null = správce dialog zrušil). */
  window.dotazHeslo = (t) => { window.__dlgTexty.push(String(t));
    return Promise.resolve(window.__dlgHeslo === undefined ? null : window.__dlgHeslo); };
});
const dlgPosledni = async (page) => page.evaluate(() =>
  (window.__dlgTexty && window.__dlgTexty.length) ? window.__dlgTexty[window.__dlgTexty.length - 1] : '');


const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) {
  console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_online.mjs');
  process.exit(2);
}

/* VS #570 E2: klient čte vypínač zkušebních funkcí po přihlášení. */
const { default: funkceFn } = await import('./netlify/functions/funkce.mjs');
const FUNKCE = {
  '/api/zdravi': zdravi, '/api/funkce': funkceFn, '/api/ja': ja, '/api/prihlaseni': prihlaseni,
  '/api/odhlaseni': odhlaseni, '/api/uzivatele': uzivatele,
  '/api/program': program, '/api/zakazky': zakazky, '/api/zaloha': zaloha,
  /* Firemní údaje jsou od 4. 8. 2026 taky online: obchodník složku _DB
   * nemapuje, takže hlavičku nabídky nemá odkud jinud vzít. */
  '/api/firma': firma,
  /* Matice zobrazení (#136) — aplikace ji načítá hned po přihlášení, takže
   * bez ní by v každém průchodu svítilo 404 v konzoli. */
  '/api/zobrazeni': zobrazeni,
  '/api/popisy': popisyFn,
  '/api/zakaznici': zakazniciFn, '/api/pripominky': pripominkyFn,
  /* Vynucená (a ověřitelná) záloha databáze – 4. 8. 2026. Kdyby tu funkce
   * chyběla, volání z prohlížeče by skončilo na 404 a test by mlčel
   * o tom, že „vynucené zálohování" pořád nikam nevede. */
  '/api/zaloha_vynuceno': zalohaVynuceno,
  /* Centrální šablony (#139) — aplikace si rejstřík bere hned po přihlášení;
   * bez téhle cesty by každý průchod svítil 404 v konzoli. */
  '/api/sablony': sablonyFn,
  '/api/analytika': analytikaFn,
  /* Stav Pipedrive v hlavičce (P1, v22.10.2) — aplikace ho čte při otevření
   * zakázky; bez téhle cesty by každý průchod svítil 404 v konzoli. Bez
   * nastaveného Pipedrive funkce vrátí jen poslední známý stav. */
  '/api/pd/stav': pdStavFn,
  /* PN2 #870: seznam „Pipedrive – nepřeneseno“ se čte po přihlášení. */
  '/api/pd/neprenes': pdNeprenesFn,
  /* #894 UA1: administrátor si po přihlášení načte čekající žádosti (tlačítko „Úkoly“). */
  '/api/schvalovani': schvalovaniFn,
  /* Obnova databáze ze zálohy (7. 9. 2026) — skutečný klient proti skutečné
   * funkci: panel, náhled bez zápisu, obnova smazané zakázky, odmítnutí
   * obchodníka. */
  '/api/obnova': obnovaFn,
  /* Zveřejněný slovník překladů (#401) — načítá se hned po přihlášení. */
  '/api/slovnik': slovnikFn,
  /* Controlling (#447): správce si ho po přihlášení načte vedle slovníku. */
  '/api/controlling': controllingFn,
};

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

/* ---- lokální http server jen pro aplikaci (API řeší route níže) ---- */
const html = readFileSync(path.resolve('dist/kalkulacka.html'));
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;

const prohlizec = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await prohlizec.newContext({ acceptDownloads: true });
const page = await ctx.newPage();
/* PN2 #870 (O5): první tisk CN bez dealu se ptá „deal doplním později / deal mít nebude“ — tady vždy „později“. */
await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { window.pnUiO5Zeptej = () => Promise.resolve('pozdeji'); }));
/* Hlídač (13. 10. 2026): page.evaluate nad skutečným modálem (po selhání B59
 * neuložená zakázka → dotaz „neuložené změny") by visel donekonečna a celé
 * kolo s ním. Každý krok má strop, nezachycená chyba harness ukončí kódem 1. */
const { hlidejHarness } = require('./nastroje/harness_hlidac.js');
hlidejHarness({ page, uklid: async () => { await prohlizec.close(); server.close(); } });

const chyby = [];
page.on('console', m => {
  const t = m.text();
  // 401/403/400/409 z /api jsou v testu záměr – aplikace s nimi počítá.
  // 429 od O7 (K3-N4): limit vynucených záloh harness zkouší záměrně.
  if (m.type() === 'error' && !/status of (401|403|400|409|429)/.test(t)) chyby.push('console: ' + t);
});
page.on('pageerror', e => chyby.push('pageerror: ' + e.message));
page.on('dialog', d => (d.type() === 'prompt' ? d.accept('zkušební zveřejnění') : d.accept()));

/* Most na serverové funkce: cookie si vede harness sám. */
let cookieJar = '';
await page.route('**/api/**', async route => {
  const r = route.request();
  const url = new URL(r.url());
  const fn = FUNKCE[url.pathname];
  if (!fn) return route.fulfill({ status: 404, body: '{"ok":false}' });
  const init = { method: r.method(), headers: { cookie: cookieJar } };
  if (r.method() === 'POST') init.body = r.postData() || '';
  const odp = await fn(new Request(r.url(), init));
  const setc = odp.headers.get('set-cookie');
  if (setc) cookieJar = setc.split(';')[0];
  route.fulfill({ status: odp.status, contentType: 'application/json; charset=utf-8',
    body: await odp.text() });
});

const gate = () => page.locator('#prihlaseni-box').innerHTML();
const gateViditelna = () => page.evaluate(() =>
  document.getElementById('prihlaseni-overlay').style.display !== 'none');
const prihlas = async (email, heslo) => {
  await page.fill('#onlineEmail', email);
  await page.fill('#onlineHeslo', heslo);
  await page.click('#prihlaseni-box >> text=Přihlásit');
  await page.waitForTimeout(400);
};

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForTimeout(400);

await dlgStub(page);

/* ---- 1) přihlašovací stránka zakrývá aplikaci ---- */
test('přihlašovací stránka je vidět a nese název aplikace',
  await gateViditelna() && (await gate()).includes('Kalkulátor Next Gen'));
test('stránka má pole pro e-mail (uživatelské jméno) i heslo',
  (await gate()).includes('uživatelské jméno') && (await gate()).includes('onlineHeslo'));

/* ---- 2) špatné heslo ---- */
await prihlas('spravce@priklad.cz', 'spatne-heslo');
test('špatné heslo se odmítne s důvodem přímo na přihlašovací stránce',
  (await gate()).includes('Nesprávný e-mail nebo heslo'));
test('stránka po chybě zůstává', await gateViditelna());

/* ---- 3) přihlášení administrátora (bootstrap) ---- */
await prihlas('spravce@priklad.cz', 'Zkusebni.Heslo.123');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } });
await page.waitForTimeout(400);
test('po přihlášení přihlašovací stránka zmizí', !(await gateViditelna()));
test('administrátor je přihlášený',
  await page.evaluate(() => ONLINE_STAV.ja.role === 'Administrátor'));
const roh = () => page.locator('#onlineLista').innerHTML();
test('v rohu hlavičky je vidět, kdo je přihlášený',
  (await roh()).includes('Jaroslav Vendl') && (await roh()).includes('Administrátor'));
test('roh nabízí Změnit heslo i Odhlásit',
  (await roh()).includes('Změnit heslo') && (await roh()).includes('Odhlásit'));

/* ---- 4) zveřejnění ceníku online a jeho nasazení ---- */
await page.evaluate(() => prepniTab('cenik'));
await page.evaluate(() => onlineZverejni());
await page.waitForFunction(() => { try { return !!(ONLINE_STAV.db && ONLINE_STAV.db.platny); } catch (e) { return false; } });
await page.waitForTimeout(500);
test('zveřejnění založilo online verzi 1',
  await page.evaluate(() => ONLINE_STAV.db.platny.verze === 1));
test('online ceník se v aplikaci sám nasadil',
  await page.evaluate(() => ONLINE_STAV.cenikPouzit === true));

/* ---- 4a) společné dodatkové texty přežijí nasazení ceníku (nález N35 revize v22.9.9) ----
 *
 * Texty se vlévají do výchozího ceníku. Nasazení ceníku (`progPouzij` →
 * `konfigNahradVMiste`) ale všechny jeho klíče smaže a naplní znovu — takže
 * texty vlité dřív zmizely, a po zveřejnění nového ceníku pokaždé.
 *
 * Zkouší se TATÁŽ CESTA, kterou jde zveřejnění i přihlášení: `onlineNactiProgram`
 * shodí `cenikPouzit` a nasazení provede `onlineTik` při dalším překreslení.
 * Novou verzi ceníku kvůli tomu nezakládá — další oddíly počítají s verzí 1. */
const KLIC_TEXTU = 'Zkušební položka pro text';
const textPred = await page.evaluate(async (klic) => {
  await onlinePopisUloz(klic, 'Věta, která má přežít nový ceník.');
  return (DEFAULT_CENIK.popisy || {})[klic] || '';
}, KLIC_TEXTU);
test('administrátor uložil dodatkový text pro celou aplikaci',
  textPred === 'Věta, která má přežít nový ceník.', textPred);
/* Stav po `onlineNactiProgram`: ceník stažený, nasazení čeká na tik. */
await page.evaluate(() => { ONLINE_STAV.cenikPouzit = false; render(); });
await page.waitForFunction(() => { try { return ONLINE_STAV.cenikPouzit === true; } catch (e) { return false; } });
await page.waitForTimeout(300);
const textPo = await page.evaluate((klic) => ({
  text: (DEFAULT_CENIK.popisy || {})[klic] || '',
  verze: ONLINE_STAV.db.platny.verze,
  nova: (novaZakazka().varianty[0].data.cenik.popisy || {})[klic] || '',
}), KLIC_TEXTU);
test('po nasazení platného ceníku text ve výchozím ceníku zůstal (N35)',
  textPo.text === 'Věta, která má přežít nový ceník.', textPo);
test('a nová zakázka si ho odnese', textPo.nova === 'Věta, která má přežít nový ceník.', textPo);
/* Úklid: text zpátky, ať další oddíly počítají s tím, s čím dosud. */
await page.evaluate(async (klic) => { await onlinePopisUloz(klic, ''); }, KLIC_TEXTU);

/* ---- 4a2) číselník dodatkových textů v Ceníku OCK (25. 9. 2026) ----
 * Hlášení J. V.: „z aplikace se mi v čase ztrácí dodatkové texty". Druhé
 * okno se starou mapou textů mazalo, co se mezitím zapsalo jinde. */
{
  await page.evaluate(() => { prepniTab('cenik'); render(); });
  await page.waitForTimeout(200);
  test('Ceník OCK má kartu číselníku dodatkových textů',
    await page.locator('#cenikPopisyKarta').count() === 1);
  const pole = page.locator('#cenikPopisyKarta tr', { hasText: 'Sklo VSG s mléčnou fólií' }).locator('input');
  test('administrátor má u položky pole k zápisu', await pole.count() === 1);
  await pole.fill('Mléčné sklo z číselníku.');
  await pole.dispatchEvent('change');
  await page.waitForTimeout(400);
  /* Simulace druhého okna: mapa načtená dřív, bez právě uloženého textu. */
  const stav = await page.evaluate(async () => {
    ONLINE_STAV.popisy = { texty: {}, kdo: '', kdy: '' };
    await onlinePopisUloz('VENTILÁTOR (EXT)', 'Druhé okno.');
    const r = await (await fetch('/api/popisy', { credentials: 'same-origin' })).json();
    return r.popisy.texty;
  });
  test('text z číselníku je na serveru', stav['Sklo VSG s mléčnou fólií'] === 'Mléčné sklo z číselníku.', stav);
  test('druhé okno se starou mapou ho nesmazalo', stav['VENTILÁTOR (EXT)'] === 'Druhé okno.', stav);
  const vZakazce = await page.evaluate(() => ((aktivniVarianta(ZAK).data.cenik.popisy) || {})['Sklo VSG s mléčnou fólií'] || '');
  test('otevřená rozpracovaná zakázka text dostala', vZakazce === 'Mléčné sklo z číselníku.', vZakazce);
  await page.evaluate(async () => {
    await onlinePopisUloz('Sklo VSG s mléčnou fólií', '');
    await onlinePopisUloz('VENTILÁTOR (EXT)', '');
    delete (aktivniVarianta(ZAK).data.cenik.popisy || {})['Sklo VSG s mléčnou fólií'];
    prepniTab('kalk'); render();
  });
}

/* ---- 4a2b) překlady dodatkových textů v číselníku (#379, K18-N96, 1. 10. 2026) ----
 * Ručně psaný text slovník nezná — do cizí nabídky šel česky. Administrátor
 * k textu v číselníku vyplní EN/DE/FR; tady se ověřuje, že se pole ukážou,
 * uloží na server a dostanou se do výchozího ceníku i do otevřené zakázky.
 * Texty jsou smyšlené. */
{
  const KL = 'Sklo VSG s mléčnou fólií';
  await page.evaluate(() => { prepniTab('cenik'); render(); });
  await page.waitForTimeout(200);
  const radek = () => page.locator('#cenikPopisyKarta tr', { hasText: KL });
  test('#379: bez českého textu se pole překladů nekreslí',
    await radek().locator('input[data-popis-jazyk]').count() === 0);
  const cz = radek().locator('input:not([data-popis-jazyk])');
  await cz.fill('Ukázkový dodatek VSG');
  await cz.dispatchEvent('change');
  await page.waitForTimeout(400);
  test('#379: s českým textem má administrátor pole EN, DE a FR',
    await radek().locator('input[data-popis-jazyk]').count() === 3
      && await radek().locator('input[data-popis-jazyk="de"]').count() === 1);
  const de = radek().locator('input[data-popis-jazyk="de"]');
  await de.fill('Beispielzusatz VSG');
  await de.dispatchEvent('change');
  await page.waitForTimeout(400);
  const st = await page.evaluate(async (k) => {
    const r = await (await fetch('/api/popisy', { credentials: 'same-origin' })).json();
    const v = aktivniVarianta(ZAK);
    return { server: ((r.popisy || {}).jazyky || {})[k] || null, cz: (r.popisy.texty || {})[k],
      vychozi: ((DEFAULT_CENIK.popisyJazyky || {})[k] || {}).de || '',
      zakazka: ((v.data.cenik.popisyJazyky || {})[k] || {}).de || '',
      nova: ((novaZakazka().varianty[0].data.cenik.popisyJazyky || {})[k] || {}).de || '' };
  }, KL);
  test('#379: překlad DE je na serveru a český text zůstal',
    !!st.server && st.server.de === 'Beispielzusatz VSG' && !st.server.en && st.cz === 'Ukázkový dodatek VSG', st);
  test('#379: překlad je ve výchozím ceníku (nová zakázka si ho odnese)',
    st.vychozi === 'Beispielzusatz VSG' && st.nova === 'Beispielzusatz VSG', st);
  test('#379: otevřená rozpracovaná zakázka překlad dostala', st.zakazka === 'Beispielzusatz VSG', st);
  test('#379: po překreslení pole drží uložený překlad',
    await radek().locator('input[data-popis-jazyk="de"]').inputValue() === 'Beispielzusatz VSG');
  /* Úklid: smazání českého textu vezme na serveru i překlady. */
  const po = await page.evaluate(async (k) => {
    await onlinePopisUloz(k, '');
    const v = aktivniVarianta(ZAK);
    delete (v.data.cenik.popisy || {})[k];
    delete (v.data.cenik.popisyJazyky || {})[k];
    const r = await (await fetch('/api/popisy', { credentials: 'same-origin' })).json();
    prepniTab('kalk'); render();
    return { jazyky: (r.popisy || {}).jazyky || {}, vychozi: (DEFAULT_CENIK.popisyJazyky || {})[k] || null };
  }, KL);
  test('#379: smazání českého textu vezme překlady s sebou (server i výchozí ceník)',
    !(KL in po.jazyky) && !po.vychozi, po);
}

/* ---- 4a3) kontrola a oprava přípony první varianty v aplikaci (K13-P1) ---- */
{
  const r = await page.evaluate(async () => {
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 8801'; z.nazevAkce = 'Přípona P1';
    klonujVariantu(z, z.varianty[0].id);
    z.varianty[0].pripona = 3;
    await onlineApi('/api/zakazky', { zakazka: z });
    const puvodniPotvrd = window.potvrd; window.potvrd = () => Promise.resolve(true);
    await priponyKontrola();
    const nalez = PRIPONY.nalezy.map(n => n.cislo + '.' + n.pripona);
    await priponyOprav();
    window.potvrd = puvodniPotvrd;
    const ul = (await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(PRIPONY.nalezy[0].soubor))).zakazka;
    const karta = priponyKarta();
    return { nalez, opraveno: PRIPONY.nalezy[0].opraveno, pripony: ul.varianty.map(v => v.pripona),
             zprava: PRIPONY.zprava, karta: /Kontrola čísla první varianty/.test(karta) };
  });
  test('Nastavení → Databáze a zálohy: karta kontroly přípon je', r.karta, r);
  test('kontrola najde první variantu s .3', r.nalez.includes('2026 - OPR - CN - 8801.3'), r.nalez);
  test('oprava ji na serveru vrátí na holé číslo, klon zůstane .2',
    r.opraveno && r.pripony[0] === 0 && r.pripony[1] === 2, r);
}

/* ---- 4b) firemní údaje online (4. 8. 2026) ----
 * Ceník sám nestačí. Obchodník složku _DB nemapuje, takže dokud firemní údaje
 * nejsou taky online, zůstane mu v hlavičce nabídky „Ukázková firma s.r.o."
 * a červená lišta svítí navěky. Tady se ověřuje celá cesta: administrátor
 * vzorek zveřejnit nesmí, po přepsání skutečnými údaji smí, a obchodník je
 * pak (v oddílu 9) dostane sám. */
await page.evaluate(() => { otevriNastaveni(); nastPanel('firma'); });
await page.waitForTimeout(300);
const panelFirma = () => page.locator('#nastaveni-panel').innerHTML();
test('administrátor vidí v Nastavení → Firemní údaje panel online zveřejnění',
  (await panelFirma()).includes('Firemní údaje v online databázi'));
test('vzorek ze sestavení zveřejnit nejde – tlačítko je zhasnuté',
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('#nastaveni-panel button')]
      .find(x => x.textContent.includes('Zveřejnit firemní údaje online'));
    return !!b && b.disabled === true;
  }));
test('a panel řekne proč (jsou pořád ukázkové)', /ukázkov/i.test(await panelFirma()));

/* Skutečné údaje – zkušební firma, ne ta jeho: do repozitáře ani do testů
 * nepatří nic ostrého. Zapisují se přes firmaSet(), tedy přesně tou cestou,
 * kterou používá formulář (a která zároveň sundává značku vzorku). */
await page.evaluate(() => {
  firmaSet('nazev', 'Zkušební ocelárna s.r.o.');
  firmaSet('ico', '12345678');
  firmaSet('sidloUlice', 'Zkušební 1');
  firmaSet('sidloPsc', '110 00');
  firmaSet('sidloMesto', 'Praha');
  firmaSet('telefon', '+420 111 222 333');
});
await page.waitForTimeout(200);
test('ruční přepis sundal značku ukázkových dat',
  await page.evaluate(() => NAST.firma.ukazkove === undefined));
test('teď už je tlačítko zveřejnění činné',
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('#nastaveni-panel button')]
      .find(x => x.textContent.includes('Zveřejnit firemní údaje online'));
    return !!b && b.disabled === false;
  }));
await page.evaluate(() => onlineZverejniFirmu());
await page.waitForFunction(() => { try { return !!ONLINE_STAV.firma; } catch (e) { return false; } });
await page.waitForTimeout(300);
test('zveřejněné údaje se vrátily ze serveru se jménem firmy',
  await page.evaluate(() => ONLINE_STAV.firma.udaje.nazev === 'Zkušební ocelárna s.r.o.'));
test('server si zapsal, kdo a kdy zveřejnil',
  await page.evaluate(() => ONLINE_STAV.firma.kdo === 'spravce@priklad.cz' && !!ONLINE_STAV.firma.kdy));
test('panel po zveřejnění ukazuje, kdy a kým',
  (await panelFirma()).includes('Online zveřejněno'));

/* ---- 4c) panel nesmí znovu chtít to, co je už zveřejněné (5. 8. 2026, #142) ----
 *
 * Zadání: „Proč musím pořád zveřejňovat firemní údaje? Ty už jsem nahrál
 * a zveřejnil." Cesta zveřejnit → načíst zpátky fungovala; co chybělo, byla
 * odpověď na otázku „je nahoře totéž, co mám tady?". Panel místo toho pokaždé
 * nabízel plné modré tlačítko, tedy gesto, které administrátor už udělal.
 *
 * Pozn.: „· právě platí v aplikaci" na tohle odpovědět neumí – rozsvítí se jen
 * tomu, komu se online kopie do aplikace opravdu nasadila, a administrátorovi
 * s připojenou složkou _DB se nenasazuje nikdy. Proto se hlídá věta o shodě. */
await page.evaluate(() => { nastPanel('firma'); });
await page.waitForTimeout(200);
test('panel řekne, že online databáze má přesně tyhle údaje',
  /Online databáze má přesně tyhle údaje/.test(await panelFirma()));
test('a že zveřejňovat znovu není potřeba',
  /Zveřejňovat je znovu není potřeba/.test(await panelFirma()));
test('modré tlačítko „Zveřejnit firemní údaje online" už panel nenabízí',
  await page.evaluate(() => ![...document.querySelectorAll('#nastaveni-panel button')]
    .some(x => x.textContent.trim() === 'Zveřejnit firemní údaje online')));
/* Zmizet ale nesmí docela – přepsat online kopii nejde jinudy. */
test('zveřejnit znovu jde pořád, jen už to není hlavní nabídka panelu',
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('#nastaveni-panel button')]
      .find(x => /Zveřejnit znovu/.test(x.textContent));
    return !!b && b.disabled === false && !b.classList.contains('primary');
  }));
test('popis stavu mluví o shodě s Nastavením → Firma',
  await page.evaluate(() => /shodné s tím, co máte/.test(onlineFirmaPopis())));

/* Změna jediného pole musí panel zase probudit – jinak by administrátor
 * opravil telefon a nikdo z obchodníků by se to nedozvěděl. */
await page.evaluate(() => { firmaSet('telefon', '+420 111 222 999'); nastPanel('firma'); });
await page.waitForTimeout(200);
test('po změně údaje panel pojmenuje, co se liší',
  /Oproti online kopii se liší: Telefon/.test(await panelFirma()));
test('a znovu nabídne plné tlačítko ke zveřejnění',
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('#nastaveni-panel button')]
      .find(x => x.textContent.trim() === 'Zveřejnit firemní údaje online');
    return !!b && b.disabled === false && b.classList.contains('primary');
  }));
await page.evaluate(() => { firmaSet('telefon', '+420 111 222 333'); nastPanel('firma'); });
await page.waitForTimeout(200);
test('vrácení údaje zpátky panel zase uklidní',
  /Zveřejňovat je znovu není potřeba/.test(await panelFirma()));
await page.evaluate(() => zavriNastaveni());

/* ---- 5) zakázka online: uložit, seznam, otevřít ---- */
await page.evaluate(() => { ZAK.cislo = '2026 - OPR - CN - 0555'; ZAK.nazevAkce = 'Online ověření'; render(); });
await page.evaluate(() => onlineUloz());
await page.waitForFunction(() => { try { return ONLINE_STAV.soubor !== ''; } catch (e) { return false; } });
test('zakázka se uložila online pod jménem ze svého čísla',
  await page.evaluate(() => ONLINE_STAV.soubor.includes('0555')));
await page.evaluate(() => otevriOnline());
await page.waitForTimeout(300);
test('panel Zakázky online ukazuje uloženou zakázku',
  (await page.locator('#online-panel').innerHTML()).includes('Online ověření'));
await page.evaluate(() => onlineOtevri(ONLINE_STAV.soubor));
await page.waitForTimeout(400);

/* Zámek čtení (4. 9. 2026) nesmí zabít navigaci a tisk (hlášení J. V.
 * 7. 9. 2026: „nemůžu načíst starou ani otevřít novou zakázku, ani
 * vytisknout"). Měří se skutečné pointer-events tlačítek v DOM. */
const ziveVZamku = await page.evaluate(() => {
  const pe = (najdi) => { const b = [...document.querySelectorAll('button, select')].find(najdi); return b ? getComputedStyle(b).pointerEvents : 'chybí'; };
  return {
    zamceno: (typeof zamekCteniJe === 'function') && zamekCteniJe(),
    nacist: pe(b => /Načíst zakázku/.test(b.textContent)),
    nova: pe(b => /Nová zakázka/.test(b.textContent)),
    historie: pe(b => /Historická kalkulace/.test(b.textContent)),
    prehled: pe(b => /Přehled cenových nabídek →/.test(b.textContent)),
    varianta: pe(b => b.tagName === 'SELECT' && /přepnout počítanou variantu/.test(b.title)),
    /* Hledá se podle obou znění, která tlačítko kdy mělo (viz níž). Od
     * 22. 9. 2026 se v režimu čtení nekreslí ani jedno, takže tu vyjde
     * „chybí" — a přesně to se dole tvrdí. Kdyby se sem regulární výraz
     * zúžil na dnešní znění, test by prošel i tehdy, kdyby se tlačítko
     * vrátilo pod svým starým jménem. */
    ulozit: pe(b => /Uložit zakázku|Odemknout a uložit/.test(b.textContent)),
    ulozitPopis: (() => {
      const b = [...document.querySelectorAll('button')]
        .find(x => /Uložit zakázku|Odemknout a uložit/.test(x.textContent));
      return b ? b.textContent.trim() : 'chybí';
    })(),
    /* Odemčení musí být v tu chvíli dosažitelné — jinak by se oprava N25
     * změnila v past: neuložíš a nemáš čím odemknout. Od #404 (13. 10. 2026)
     * odemyká rozpracovanou zakázku „Pokračovat v rozpracované zakázce"
     * v jediné žluté liště nad záložkami. */
    odemknout: pe(b => /Pokračovat v rozpracované zakázce/.test(b.textContent)),
  };
});
test('otevřená zakázka z databáze je jen ke čtení', ziveVZamku.zamceno === true, ziveVZamku);
test('v režimu čtení zůstává živé Načíst, Nová zakázka, Přehled i přepínač varianty',
  ['nacist', 'nova', 'prehled', 'varianta'].every(k => ziveVZamku[k] === 'auto'), ziveVZamku);
/* Tlačítko „↩ Historická kalkulace…" bylo 13. 10. 2026 na pokyn J. V.
 * odstraněno („už k ničemu není") — do 12. 10. se tu hlídalo, že je živé. */
test('tlačítko Historická kalkulace v liště už není', ziveVZamku.historie === 'chybí', ziveVZamku);
/* OČEKÁVÁNÍ SE TU ZMĚNILO DVAKRÁT — celý vývoj, ať se nevracíme zpátky.
 *
 * Do 21. 9. 2026 se hlídalo, že je tlačítko uložení v režimu čtení MRTVÉ
 * (`pointer-events:none`). Chránilo to data, ale právě tím vznikl nález N4:
 * tlačítko vypadalo jako tlačítko, kliknutí neudělalo nic a jediné
 * vysvětlení šlo do karty Databáze, kam se v tu chvíli nikdo nedívá.
 *
 * 21. 9. se tedy oživilo a přejmenovalo na „🔒 Odemknout a uložit". Jenže
 * ani to akci nedokončilo: zůstala hláška o režimu čtení, nic se neuložilo
 * a otevřel se panel Zakázky online (nález N25).
 *
 * 22. 9. 2026, rozhodnutí J. V.: „tlačítko u otevřené zakázky nenabízet."
 * V režimu čtení se tedy nekreslí vůbec a lišta začíná „Načíst zakázku".
 * Odemčení má jedno místo — lištu zámku. Že se nic neuloží, hlídá dál
 * kontrola `zamekCteniStop()` na začátku `zakUlozUI()`: pravidlo v kódu,
 * ne nedostupnost prvku. */
test('Uložit zakázku se v režimu čtení vůbec nenabízí',
  ziveVZamku.ulozit === 'chybí', ziveVZamku);
test('a odemknout jde žlutou lištou (Pokračovat v rozpracované zakázce, #404)',
  ziveVZamku.odemknout === 'auto', ziveVZamku);

/* NOVÁ VARIANTA SE V ZAMČENÉ ZAKÁZCE NEVYROBÍ DO ZTRACENA (P3, nález N4).
 *
 * „+ Nová varianta" a kopie ⧉ v Přehledu variantu založily, ale autosave
 * ani „Uložit zakázku" v režimu čtení nic nezapsaly — po Ctrl+F5 byla pryč.
 * Obě cesty se teď ptají `zamekCteniStop()`, tedy nabídnou odemknutí
 * a samy nic neudělají. Hlídá se, že varianty OPRAVDU nepřibyly: kdyby se
 * zábrana odstranila, tenhle test spadne dřív, než si toho všimne obchodník. */
const varZamek = await page.evaluate(async () => {
  const pred = ZAK.varianty.length;
  const zamceno = (typeof zamekCteniJe === 'function') && zamekCteniJe();
  varNova();
  const poNova = ZAK.varianty.length;
  varKopie(ZAK.varianty[0].id);
  const poKopie = ZAK.varianty.length;
  return { zamceno, pred, poNova, poKopie };
});
test('zakázka je pro tenhle test opravdu jen ke čtení', varZamek.zamceno === true, varZamek);
test('„+ Nová varianta" v režimu čtení variantu NEzaloží',
  varZamek.poNova === varZamek.pred, varZamek);
test('ani kopie ⧉ v Přehledu', varZamek.poKopie === varZamek.pred, varZamek);

/* DODATKOVÝ TEXT V ZAMČENÉ ZAKÁZCE (nález B63 revize v22.9.9).
 *
 * Pole textu pod položkou vidí od #310 každý. `popisSet` se ale ptal jen na
 * zámek varianty, ne na zámek čtení: text se v zakázce jen ke čtení zapsal,
 * autosave ho neuložil a po F5 byl pryč. Měří se, že se do ceníku varianty
 * NIC nezapsalo — dialog s odemčením sám o sobě nic nedokazuje. */
const popisZamek = await page.evaluate(() => {
  /* Předchozí kontroly („+ Nová varianta", kopie ⧉) odklepnou dialog
   * s odemčením — stub odpovídá „ano" —, takže se zakázka před měřením
   * zamyká znovu. Bez toho by test měřil odemčenou zakázku. */
  zamekCteniZapni(); render();
  const d = aktivniVarianta(ZAK).data;
  const pred = JSON.stringify((d.cenik && d.cenik.popisy) || {});
  const zamceno = zamekCteniJe();
  popisSet('C.priplatky.zabranyDvereKc', 'Text napsaný v režimu čtení');
  const po = JSON.stringify((aktivniVarianta(ZAK).data.cenik.popisy) || {});
  const obaleny = !!(window.popisSet && window.popisSet._zamek);
  /* Stub dialogu odpovídá „ano" a zakázku tím odemkne — vrátit, ať další
   * kontroly počítají se zamčenou zakázkou jako dosud. */
  zamekCteniZapni();
  return { zamceno, stejne: pred === po, obaleny };
});
test('dodatkový text se v zakázce jen ke čtení nezapíše (B63)',
  popisZamek.zamceno === true && popisZamek.stejne === true, popisZamek);
test('a hlídá ho týž obal zámku jako ostatní zápisy', popisZamek.obaleny === true, popisZamek);

/* A po odemčení to musí jít — zábrana nesmí zavřít i správnou cestu.
 *
 * Stav se hned VRACÍ ZPĚT: přidaná varianta se odebere, aktivní se vrátí
 * na původní a zámek čtení se zapne. Sady o pár desítek řádků níž měří
 * tutéž otevřenou zakázku (tisk PROJ, lišta na Ceníku) a cizí varianta
 * navíc by jim podstrčila jiný stav, než na jaký se ptají. */
const varPoOdemceni = await page.evaluate(async () => {
  const puvodniAktivni = ZAK.aktivni;
  const puvodniIds = ZAK.varianty.map(v => v.id);
  zamekCteniVypni();
  const pred = ZAK.varianty.length;
  varNova();
  const po = ZAK.varianty.length;
  ZAK.varianty = ZAK.varianty.filter(v => puvodniIds.indexOf(v.id) >= 0);
  ZAK.aktivni = puvodniAktivni;
  if (typeof syncVarianta === 'function') syncVarianta();
  zamekCteniZapni();
  render();
  return { pred, po, uklizeno: ZAK.varianty.length, aktivniSedi: ZAK.aktivni === puvodniAktivni };
});
test('po odemčení se nová varianta založí normálně',
  varPoOdemceni.po === varPoOdemceni.pred + 1, varPoOdemceni);
test('a test po sobě uklidil (zakázka je ve stavu, v jakém ji našel)',
  varPoOdemceni.uklizeno === varPoOdemceni.pred && varPoOdemceni.aktivniSedi, varPoOdemceni);
await page.evaluate(() => prepniTab('proj'));
await page.waitForTimeout(300);
const tiskProjVZamku = await page.evaluate(() => {
  const pe = (najdi) => { const b = [...document.querySelectorAll('button, select')].find(najdi); return b ? getComputedStyle(b).pointerEvents : 'chybí'; };
  return { tisk: pe(b => /Kompletní náhled a tisk nabídky/.test(b.textContent) && b.closest('#proj-telo')),
           word: pe(b => /Vytvořit nabídku PROJ \(Word\)/.test(b.textContent)),
           jazyk: pe(b => b.tagName === 'SELECT' && /Jazyk tohoto výtisku/.test(b.title) && b.closest('#proj-telo')),
           kryci: pe(b => /Přejít na krycí list/.test(b.textContent) && b.closest('#proj-telo')) };
});
test('v režimu čtení jde nabídku PROJ vytisknout, vytvořit Word, přepnout jazyk i přejít na krycí list',
  Object.values(tiskProjVZamku).every(v => v === 'auto'), tiskProjVZamku);

/* Zámek čtení na záložce Ceník (8. 9. 2026, hlášení J. V.: „přirážka se vždy
 * vrátí na 20 %"): odemknout jde i odsud a dialog při zablokovaném zápisu
 * odemknutí rovnou nabídne (stub potvrd odpoví ano). Od #404 (13. 10. 2026)
 * je lišta jediná žlutá nad záložkami — na záložce Ceník musí být vidět
 * a stránka sama starou modrou lištu nenese. */
await page.evaluate(() => prepniTab('cenik'));
await page.waitForTimeout(300);
const listaCenik = await page.evaluate(() => {
  const ob = document.getElementById('obnovaLista');
  return { vidno: !!ob && ob.classList.contains('zobraz') && ob.offsetParent !== null,
           pokracovat: /listaPokracujUI\(\)/.test(ob ? ob.innerHTML : ''),
           stara: /Nabídka je otevřená jen ke čtení/.test(document.getElementById('page-cenik').innerHTML) };
});
test('záložka Ceník: žlutá lišta s Pokračovat je vidět, stará modrá lišta ne',
  listaCenik.vidno && listaCenik.pokracovat && !listaCenik.stara, listaCenik);
const odemceniZCeniku = await page.evaluate(async () => {
  const pred = C.marze;
  set('C.marze', 0.31);                       // zamčeno → dialog (stub: ano) → odemkne se
  const poZablokovani = C.marze;
  await new Promise(r => setTimeout(r, 300));
  const odemceno = !zamekCteniJe();
  set('C.marze', 0.31);                       // po odemknutí už zápis projde
  return { pred, poZablokovani, odemceno, po: C.marze, dialog: window.__dlgTexty[window.__dlgTexty.length - 1] };
});
test('zamčený zápis do ceníku se neprovede a dialog nabídne odemknutí',
  odemceniZCeniku.poZablokovani === odemceniZCeniku.pred && /Pokračovat v rozpracované zakázce/.test(odemceniZCeniku.dialog), odemceniZCeniku);
test('po odemknutí z dialogu se přirážka zapíše', odemceniZCeniku.odemceno && odemceniZCeniku.po === 0.31, odemceniZCeniku);
await page.evaluate((v) => { set('C.marze', v); zamekCteniZapni(); prepniTab('kalk'); render(); }, odemceniZCeniku.pred);
await page.waitForTimeout(200);
test('zakázka se otevřela online a číslo sedí',
  await page.evaluate(() => ZAK.cislo === '2026 - OPR - CN - 0555'));

/* ---- 5b) zadání 4. 8. 2026: trojice na začátku lišty + samočinné uložení ----
 *
 * „Přesuň tlačítka ulož zakázku, načíst zakázku a nová zakázka na začátek
 * lišty… Nezapomeň totéž provést pro projekční zakázky v Kalkulaci PROJ."
 * a „Každá nová zakázka by se měla automaticky ukládat do databáze… vždy
 * zakázku ukládat po vyplnění hlavičky. Systém musí uživatele informovat."
 *
 * Pozice se měří na POŘADÍ tlačítek v liště, ne na tom, že tam někde jsou –
 * jinak by test prošel i tehdy, kdyby trojice zůstala na konci. */
const listaBtn = async (kde) => page.evaluate((k) => {
  const l = document.querySelector('#page-' + k + ' .zak-cena');
  return l ? Array.from(l.querySelectorAll('button')).map(b => b.textContent.trim()) : [];
}, kde);

/* Zakázka je v tuhle chvíli pořád otevřená z databáze, tedy jen ke čtení.
 * Nejdřív se tedy měří ZAMČENÁ lišta: od 22. 9. 2026 (N25) v ní uložení
 * není a začíná rovnou „Načíst zakázku". Teprve pak se odemkne a měří
 * se trojice — jinak by se ty dva stavy daly zaměnit. */
await page.evaluate(() => prepniTab('kalk'));
const btnZamek = await listaBtn('kalk');
test('lišta zamčené zakázky uložení vůbec nenabízí a začíná dvojicí Načíst / Nová zakázka',
  !btnZamek.some(x => /Uložit zakázku|Odemknout a uložit/.test(x))
  && /Načíst zakázku/.test(btnZamek[0] || '') && /Nová zakázka/.test(btnZamek[1] || ''),
  btnZamek.slice(0, 4));

await page.evaluate(() => { zamekCteniVypni(); render(); });
await page.waitForTimeout(150);
const btnOck = await listaBtn('kalk');
/* Test hlídá POŘADÍ a složení trojice, ne konkrétní slovo — jinak by prošel
 * i tehdy, kdyby trojice skončila na konci lišty (zadání 4. 8. 2026). */
test('lišta Kalkulace OCK začíná trojicí Uložit / Načíst / Nová zakázka',
  /Uložit zakázku/.test(btnOck[0] || '') && /Načíst zakázku/.test(btnOck[1] || '')
  && /Nová zakázka/.test(btnOck[2] || ''), btnOck.slice(0, 4));
test('po odemčení se tedy uložení vrátilo na své místo',
  btnOck.length === btnZamek.length + 1, { btnZamek: btnZamek.slice(0, 4), btnOck: btnOck.slice(0, 4) });
/* A uložení po odemčení SKUTEČNĚ PROJDE. Samotné tlačítko nic nedokazuje:
 * přesně na tom stál nález N25, kde tlačítko bylo, ale akci nedokončilo. */
const ulozPoOdemceni = await page.evaluate(async () => {
  ONLINE_STAV.posledni = '';
  ZAK.adresa = 'Odemčeno a uloženo 1, Praha';
  await zakUlozUI();
  return { zamceno: zamekCteniJe(), zapsano: (ONLINE_STAV.posledni || '').includes('Odemčeno a uloženo 1') };
});
test('a uložení po odemčení opravdu zapíše do databáze',
  ulozPoOdemceni.zamceno === false && ulozPoOdemceni.zapsano, ulozPoOdemceni);

await page.evaluate(() => prepniTab('proj'));
const btnProj = await listaBtn('proj');
test('lišta Kalkulace PROJ začíná stejnou trojicí (projekční zakázky)',
  /Uložit zakázku/.test(btnProj[0] || '') && /Načíst zakázku/.test(btnProj[1] || '')
  && /Nová zakázka/.test(btnProj[2] || ''), btnProj.slice(0, 4));
/* 5. 8. 2026: tlačítko „Převzít údaje z hlavičky OCK/PROJ" bylo z lišty obou
 * kalkulací zrušeno (zadání). Dřív se tu hlídalo jen jeho pořadí; teď se hlídá,
 * že v liště kalkulací není vůbec — jinak by se při dalším úklidu mohlo tiše
 * vrátit. Přenos hlavičky zůstává v Přehledu cenových nabídek (viz níže). */
test('v liště Kalkulace OCK už není převzetí údajů z druhé hlavičky',
  !btnOck.some(t => /Převzít údaje|Přenést tyto údaje/.test(t)), btnOck.slice(0, 6));
test('v liště Kalkulace PROJ už není převzetí údajů z druhé hlavičky',
  !btnProj.some(t => /Převzít údaje|Přenést tyto údaje/.test(t)), btnProj.slice(0, 6));

/* Nová prázdná zakázka: musí zapomenout jméno té předchozí, jinak by se
 * hned sama zapsala do databáze jako záznam bez čísla. Volá se přímo
 * (ne přes novaZakazkaUI), protože to potvrzuje confirm() – dialog by
 * v prohlížeči zablokoval celý harness. */
await page.evaluate(() => {
  ZAK = novaZakazka(); syncVarianta(); zakOdpojUlozeni(); render();
});
await page.waitForTimeout(200);
test('nová zakázka není v databázi a čeká na hlavičku',
  await page.evaluate(() => zakUlozeniStav().stav === 'vyplnit'),
  await page.evaluate(() => zakUlozeniStav().stav));
test('a systém řekne, co konkrétně v hlavičce chybí',
  await page.evaluate(() => zakUlozeniStav().chybi.join('|') === 'Číslo nabídky (CN)|Název akce'),
  await page.evaluate(() => zakUlozeniStav().chybi));
test('informace o nutnosti vyplnit a uložit je vidět přímo v liště',
  /Vyplňte v hlavičce/.test(await page.locator('#page-proj .zak-ulozeni').first().innerText()),
  await page.locator('#page-proj .zak-ulozeni').first().innerText());
test('dokud hlavička není vyplněná, samo se nic neplánuje',
  await page.evaluate(() => ONLINE_STAV.timer === null && ONLINE_STAV.soubor === ''));

/* Vyplnění hlavičky = jediná podmínka. Od téhle chvíle si zakázku
 * ukládá aplikace sama; nikdo na nic klikat nemusí.
 *
 * Hlavička se vyplňuje SKUTEČNÝM PSANÍM do polí, ne přiřazením do ZAK:
 * od 4. 9. 2026 (nález V23-B) autosave zapisuje teprve tehdy, když uživatel
 * opravdu něco udělal — samotná změna dat aplikací se neukládá, protože
 * přesně tím se tiše přepisovaly otevřené zahraniční nabídky. */
const poleHlavicky = (cesta) => page.locator(`#page-proj input[onchange*="'${cesta}'"]`).first();
await poleHlavicky('ZAK.cislo').fill('2026 - OPR - CN - 0777');
await poleHlavicky('ZAK.cislo').press('Tab');
await poleHlavicky('ZAK.nazevAkce').fill('Samo do databáze');
await poleHlavicky('ZAK.nazevAkce').press('Tab');
await page.waitForTimeout(150);
test('po vyplnění hlavičky se uložení naplánovalo samo',
  await page.evaluate(() => ONLINE_STAV.timer !== null));
await page.waitForFunction(() => { try { return ONLINE_STAV.soubor !== ''; } catch (e) { return false; } },
  null, { timeout: 25000 });
test('nová zakázka se do databáze uložila sama, bez kliknutí',
  await page.evaluate(() => ONLINE_STAV.soubor.includes('0777')),
  await page.evaluate(() => ONLINE_STAV.soubor));
test('lišta po uložení hlásí, že zakázka v databázi je',
  /Uloženo v databázi/.test(await page.locator('#page-proj .zak-ulozeni').first().innerText()),
  await page.locator('#page-proj .zak-ulozeni').first().innerText());

/* „Následně už by se měla automaticky po každém kroku uložit do databáze." */
await page.evaluate(() => { ZAK.adresa = 'Zkušební 1, Praha'; render(); });
test('další změna se opět naplánuje k uložení',
  await page.evaluate(() => ONLINE_STAV.timer !== null));
await page.waitForFunction(() => { try { return JSON.stringify(ZAK) === ONLINE_STAV.posledni; } catch (e) { return false; } },
  null, { timeout: 25000 });
test('a po každém kroku se do databáze opravdu zapíše',
  await page.evaluate(() => ONLINE_STAV.posledni.includes('Zkušební 1, Praha')));
test('zakázka „0777" je v rejstříku online zakázek',
  await page.evaluate(() => ONLINE_STAV.rejstrik.some(z => (z.cislo || '').includes('0777'))));

/* ---- 5b2) DUPLIKACE NEZAHODÍ NEULOŽENOU PRÁCI (nález N36 revize v22.9.9) ----
 *
 * Dotaz na neuložené změny se ptal jen režimu SLOŽKY (`ULO_STAV.posledni`),
 * který je vypnutý — v online režimu se tedy nepoložil nikdy a duplikace
 * rozdělanou práci tiše zahodila. A naplánovaný autosave předchozí zakázky
 * zůstal běžet. Tři volby jako u otevření jiné zakázky (V35); dialog se tu
 * nahrazuje odpovědí, kterou dostane. */
const dup = await page.evaluate(async () => {
  const out = {};
  window.__volbaOdpoved = 'zustat';
  window.volba = (t, m) => { window.__dlgTexty.push(String(t)); return Promise.resolve(window.__volbaOdpoved); };
  window.dotaz = (t, v) => { window.__dlgTexty.push(String(t)); return Promise.resolve('2026 - OPR - CN - 0778'); };
  const puvodniCislo = ZAK.cislo;
  const puvodniSoubor = ONLINE_STAV.soubor;
  set('ZAK.adresa', 'Neuložená změna 12, Praha');        // práce, která ještě není na serveru
  out.neulozeno = historieNeulozeno();
  window.__dlgTexty = [];
  await zakazkaDuplikujUI();
  out.zustalo = ZAK.cislo === puvodniCislo && ZAK.adresa === 'Neuložená změna 12, Praha';
  out.zeptal = (window.__dlgTexty || []).some(x => /neuložené změny/i.test(x));
  window.__volbaOdpoved = 'zahodit';
  await zakazkaDuplikujUI();
  out.cislo = ZAK.cislo;
  out.soubor = ONLINE_STAV.soubor;
  out.timer = ONLINE_STAV.timer;
  out.zmena = ONLINE_STAV.zmenaUzivatele;
  /* Úklid: zpátky na uloženou zakázku 0777 (duplikát se zahodí), odemčenou
   * jako dosud — další oddíly (kolize verzí) s ní počítají. */
  window.__volbaOdpoved = 'zahodit';
  await onlineOtevri(puvodniSoubor);
  zamekCteniVypni();
  out.zpet = ONLINE_STAV.soubor === puvodniSoubor;
  delete window.volba;
  return out;
});
test('(zakázka má opravdu neuloženou změnu)', dup.neulozeno === true, dup);
test('duplikace se na neuložené změny zeptá (N36)', dup.zeptal === true, dup);
test('„Zůstat tady" nechá otevřenou zakázku i s rozdělanou prací', dup.zustalo === true, dup);
test('„Zahodit" duplikát založí a odpojí ho od souboru předlohy',
  /0778/.test(dup.cislo) && dup.soubor === '', dup);
test('a naplánovaný autosave předchozí zakázky se zrušil', dup.timer === null, dup);
test('kliknutí v dialogu se za práci na duplikátu nepočítá', dup.zmena === false, dup);
test('(úklid: zpátky na uloženou zakázku)', dup.zpet === true, dup);

/* K3-N4 (O7): vynucený otisk má limit 1 za 10 minut. Harness před ruční
 * zálohou „posune" dosavadní vynucené otisky (klíč i souhrn) o 11 minut
 * zpátky, jako by vznikly dřív. Přehled bere den z klíče, ne ze souhrnu. */
const uvolniLimitZaloh = () => {
  for (const k of [...pamet.keys()]) {
    const m = /^zalohy\/(souhrn\/)?(\d{4}-\d{2}-\d{2})T(\d{2})(\d{2})(\d{2})-(rucne|auto)$/.exec(k);
    if (!m) continue;
    const t = new Date(Date.parse(m[2] + 'T' + m[3] + ':' + m[4] + ':' + m[5] + 'Z') - 11 * 60000).toISOString();
    const v = pamet.get(k); pamet.delete(k);
    pamet.set('zalohy/' + (m[1] || '') + t.slice(0, 10) + 'T' + t.slice(11, 19).replace(/:/g, '') + '-' + m[6], v);
  }
};
/* ---- 5c) záloha databáze: automatická po přihlášení i vynucená ---- */
test('po přihlášení administrátora vznikla dnešní záloha databáze sama',
  await page.evaluate(() => ONLINE_STAV.otiskyNacteno && ONLINE_STAV.otisky.length >= 1),
  await page.evaluate(() => JSON.stringify(ONLINE_STAV.otisky)));
test('záloha nese, kdy vznikla a kolik zakázek zachytila',
  await page.evaluate(() => { const o = ONLINE_STAV.otisky[0];
    return !!o && !!o.porizena && typeof o.pocetZakazek === 'number' && o.pocetUctu >= 1; }));
uvolniLimitZaloh();
await page.evaluate(() => onlineZalohaTed());
await page.waitForFunction(() => { try { return !ONLINE_STAV.pracuje && /Záloha databáze pořízena/.test(ONLINE_STAV.hlaska); } catch (e) { return false; } },
  null, { timeout: 8000 });
test('vynucenou zálohu jde pořídit tlačítkem a aplikace to potvrdí',
  await page.evaluate(() => /Záloha databáze pořízena/.test(ONLINE_STAV.hlaska)),
  await page.evaluate(() => ONLINE_STAV.hlaska));
test('vynucená záloha zachytila i zakázku, která se uložila sama',
  await page.evaluate(() => ONLINE_STAV.otisky[0].pocetZakazek >= 2),
  await page.evaluate(() => ONLINE_STAV.otisky[0].pocetZakazek));
test('přehled záloh se ukazuje v kartě Online databáze',
  /Poslední záloha databáze/.test(await page.evaluate(() => onlineOtiskPopis())),
  await page.evaluate(() => onlineOtiskPopis()));
/* Souhrn nesmí vozit obsah databáze – z konzole by se dala přečíst celá. */
test('přehled záloh neveze data zakázek ani hesla',
  await page.evaluate(() => { const t = JSON.stringify(ONLINE_STAV.otisky);
    return !t.includes('Samo do databáze') && !t.includes('heslo'); }));

/* ---- 5c2) hlídka noční zálohy (#152, 24. 9. 2026) ----
 * V harnessu noční funkce nikdy neběžela — jsou tu jen otisky dopořízené
 * při přihlášení a ručně. Přesně ten stav, který dřív vypadal zdravě. */
test('#152: bez noční zálohy dostane administrátor po přihlášení varování',
  await page.evaluate(() => typeof uloZalohaHlidka === 'function'
    && uloZalohaHlidka(ONLINE_STAV.otisky, Date.now()).stara === true));
await page.evaluate(() => { otevriNastaveni(); nastPanel('databaze'); });
await page.waitForTimeout(200);
{
  const html = await page.locator('#nastaveni-panel').innerHTML();
  test('#152: Nastavení → Databáze a zálohy ukazuje varování o noční záloze',
    /id="online-zalohy-nocni" class="zaloha-stav zaloha-cervena"/.test(html) && /není žádná noční/.test(html)
    && /zaloha-cervena"><b class="zaloha-stitek">Chybí — zkontrolujte:/.test(html),
    (html.match(/online-zalohy-nocni[^<]*<?[^<]{0,200}/) || [''])[0]);
}
/* Noční otisk z minulé noci — pořídí ho tatáž serverová funkce jako
 * naplánovaná zaloha_nocni, jen s klíčem včerejška. */
await porizOtisk('nocni-otisk', '', new Date(Date.now() - 20 * 3600000).toISOString().slice(0, 10));
await page.evaluate(() => onlineOtiskyNacti().then(() => render()));
await page.waitForTimeout(200);
{
  const html = await page.locator('#nastaveni-panel').innerHTML();
  test('#152: s čerstvou noční zálohou je řádek klidný a jmenuje ji',
    /id="online-zalohy-nocni" class="zaloha-stav zaloha-zelena"/.test(html) && /Poslední noční záloha:/.test(html),
    (html.match(/online-zalohy-nocni[^<]*<?[^<]{0,200}/) || [''])[0]);
  /* MD-5: řádek „Poslední záloha databáze" — čerstvá záloha bez chyby = zelená se štítkem */
  test('MD-5: čerstvá záloha databáze → zelený řádek se štítkem „V pořádku"',
    /class="zaloha-stav zaloha-zelena" id="online-zalohy"><b class="zaloha-stitek">V pořádku \(před \d+ h\):/.test(html),
    (html.match(/[^<]{0,60}id="online-zalohy"[^<]*<?[^<]{0,120}/) || [''])[0]);
}
test('#152: obchodník hlídku nevidí (jen administrátor)',
  await page.evaluate(() => {
    const ja = ONLINE_STAV.ja; ONLINE_STAV.ja = Object.assign({}, ja, { role: 'Obchodník' });
    try { return !renderOnlineKarta().includes('online-zalohy-nocni'); }
    finally { ONLINE_STAV.ja = ja; }
  }));
test('#152: (pojistka testu) administrátorovi karta hlídku ukazuje',
  await page.evaluate(() => renderOnlineKarta().includes('online-zalohy-nocni')));

/* ---- 5c3) kopie záloh na Disk Google (#151 N6, dávka O4, 19. 10. 2026) ----
 * Rozhodnutí J. V.: týdenní kopie posledního nočního otisku (bez hesel
 * a podpisů) do složky „_Zaloha Netlify DB". File System Access v headless
 * Chromiu výběr složky neukáže — složku nahradí složka v paměti stránky
 * (stejné rozhraní: getFileHandle / createWritable / getFile / práva). */
await page.evaluate(() => {
  const soubory = window.__diskSoubory = new Map();
  window.__diskPravo = 'granted';
  window.__diskVyber = 0;
  const slozka = { kind: 'directory', name: '_Zaloha Netlify DB',
    queryPermission: async () => window.__diskPravo, requestPermission: async () => window.__diskPravo,
    getFileHandle: async (jmeno, o) => {
      if (!soubory.has(jmeno) && !(o && o.create)) throw new DOMException('není', 'NotFoundError');
      /* #523: zapisují se bajty (.json.gz) — soubor drží Blob */
      return { createWritable: async () => { const casti = [];
          return { write: async (t) => { casti.push(t); }, close: async () => { soubory.set(jmeno, new Blob(casti)); } }; },
        getFile: async () => soubory.get(jmeno) || new Blob([]) };
    },
    /* #523: úklid starých kopií prochází složku a maže */
    values: async function* () { for (const jm of [...soubory.keys()]) yield { kind: 'file', name: jm }; },
    removeEntry: async (jmeno) => { soubory.delete(jmeno); } };
  window.showDirectoryPicker = async () => { window.__diskVyber++;
    /* K3-N1 (O7): harness umí podstrčit jednou složku s jiným jménem */
    if (window.__diskJinaSlozka) { window.__diskJinaSlozka = false; return Object.assign({}, slozka, { name: 'Stažené soubory' }); }
    return slozka; };
});
await page.evaluate(() => onlineOtiskyNacti().then(() => render()));
await page.waitForTimeout(150);
{
  const html = await page.locator('#nastaveni-panel').innerHTML();
  test('N6: bez kopie na Disku hlídka varuje (MD-5: červená)',
    /id="online-kopie-disk" class="zaloha-stav zaloha-cervena"/.test(html) && /zatím žádná/.test(html),
    (html.match(/online-kopie-disk[^<]*<?[^<]{0,160}/) || [''])[0]);
  test('N6: administrátor má tlačítko „Zkopírovat zálohu na Disk teď"', html.includes('Zkopírovat zálohu na Disk teď'));
}
const nocniDen = new Date(Date.now() - 20 * 3600000).toISOString().slice(0, 10);
/* K3-N1 (O7, rozhodnutí J. V. 20. 10. 2026): kopie jen do složky
 * „_Zaloha Netlify DB" a záznam jen s heslem správce. */
await page.evaluate(() => { window.__diskJinaSlozka = true; window.__dlgHeslo = 'Zkusebni.Heslo.123'; window.__dlgTexty = []; });
test('K3-N1 O7: složka s jiným jménem → kopie se nepořídí, nic se nezapíše, hláška jmenuje „_Zaloha Netlify DB"',
  await page.evaluate(async () => (await onlineKopieDiskTed()) === false && window.__diskSoubory.size === 0
    && /se nejmenuje „_Zaloha Netlify DB"/.test(ONLINE_STAV.hlaska) && window.__dlgTexty.length === 0),
  await page.evaluate(() => ONLINE_STAV.hlaska));
test('K3-N1 O7: server o kopii z jiné složky neví', !pamet.has('zalohy/kopie-disk'));
await page.evaluate(() => { window.__dlgHeslo = null; window.__dlgTexty = []; });
test('K3-N1 O7: zrušený dialog hesla → kopie se nepořídí, nic se nezapíše (složka se vybírá znovu)',
  await page.evaluate(async () => (await onlineKopieDiskTed()) === false && window.__diskSoubory.size === 0
    && /bez vašeho hesla/.test(ONLINE_STAV.hlaska) && window.__dlgTexty.some(t => /mazání starých záloh/.test(t))
    && window.__diskVyber === 2), await page.evaluate(() => [ONLINE_STAV.hlaska, window.__diskVyber]));
test('K3-N1 O7: bez hesla server záznam nemá', !pamet.has('zalohy/kopie-disk'));
await page.evaluate(() => { window.__dlgHeslo = 'Spatne.Heslo.999'; });
test('K3-N1 O7: špatné heslo → server odmítne, kopie se nezapočítá',
  await page.evaluate(async () => (await onlineKopieDiskTed()) === false && /heslo nesouhlasí/.test(ONLINE_STAV.hlaska)),
  await page.evaluate(() => ONLINE_STAV.hlaska));
test('K3-N1 O7: po špatném hesle server záznam nemá a přihlášení trvá',
  !pamet.has('zalohy/kopie-disk') && await page.evaluate(() => !!ONLINE_STAV.ja));
test('K4-N15: po špatném hesle posledni_kopie_<prostředí>.json na Disku nevznikne (netvrdí kopii, o které server neví)',
  await page.evaluate(() => ![...window.__diskSoubory.keys()].some(j => /^posledni_kopie/.test(j))), await page.evaluate(() => [...window.__diskSoubory.keys()]));
await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; window.__diskSoubory.clear();
  /* #523: stará kopie (první v dubnu 2025, starší 6 měsíců) a cizí soubor ve složce.
   * #552: harness běží mimo Netlify → prostředí „jiny"; kopie jiného prostředí
   * a starý tvar bez prostředí musí zůstat. */
  window.__diskSoubory.set('otisk_jiny_2025-04-01_0300.json', new Blob(['stara']));
  window.__diskSoubory.set('otisk_main_2025-04-01_0300.json', new Blob(['ostry web']));
  window.__diskSoubory.set('otisk_2025-04-01.json', new Blob(['stary tvar']));
  window.__diskSoubory.set('poznamka.txt', new Blob(['cizi'])); });
test('N6: tlačítko kopii pořídí', await page.evaluate(() => onlineKopieDiskTed()) === true,
  await page.evaluate(() => ONLINE_STAV.hlaska));
test('K3-N1 O7: záznam na serveru nese složku a potvrzení heslem',
  (() => { const z = JSON.parse(pamet.get('zalohy/kopie-disk') || 'null'); return !!z && z.potvrzeno === 'heslo-spravce' && z.slozka === '_Zaloha Netlify DB'; })(),
  pamet.get('zalohy/kopie-disk'));
{
  const r = await page.evaluate(async () => {
    const s = window.__diskSoubory;
    const jm = [...s.keys()];
    const otisk = jm.find(j => /^otisk_jiny_\d{4}-\d{2}-\d{2}_\d{4}\.json\.gz$/.test(j));
    /* #523: kopie je .json.gz — SHA-256 a velikost ze zapsaných bajtů, obsah po rozbalení */
    const bajty = otisk ? new Uint8Array(await s.get(otisk).arrayBuffer()) : new Uint8Array(0);
    const text = otisk ? await new Response(s.get(otisk).stream().pipeThrough(new DecompressionStream('gzip'))).text() : '';
    const velikost = bajty.length;
    const b = await crypto.subtle.digest('SHA-256', bajty);
    const sha = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    return { jm, otisk, text, sha, velikost, posledni: JSON.parse(s.get('posledni_kopie_jiny.json') ? await s.get('posledni_kopie_jiny.json').text() : 'null'),
      hlaska: ONLINE_STAV.hlaska, kopie: ONLINE_STAV.kopieDisk, vyber: window.__diskVyber };
  });
  test('N6 #523 #552: soubor otisk_<prostředí>_<den nočního otisku>_HHMM.json.gz + posledni_kopie_<prostředí>.json',
    !!r.otisk && r.otisk.startsWith('otisk_jiny_' + nocniDen + '_') && r.jm.includes('posledni_kopie_jiny.json'), r.jm);
  test('#523 #552: po kopii stará kopie vlastního prostředí zmizela; kopie ostrého webu, starý tvar a cizí soubor zůstaly, hláška hlásí úklid',
    !r.jm.includes('otisk_jiny_2025-04-01_0300.json') && r.jm.includes('otisk_main_2025-04-01_0300.json') && r.jm.includes('otisk_2025-04-01.json')
    && r.jm.includes('poznamka.txt') && /Na Disku smazáno 1 starší kopie/.test(r.hlaska), [r.jm, r.hlaska]);
  const z = JSON.parse(r.text || '{}');
  test('N6: kopie je noční otisk bez otisků hesel a bez podpisů', z.zdroj === 'nocni-otisk' && z.podpisy === null
    && !/"heslo"|scrypt/.test(r.text) && Array.isArray(z.uzivatele) && z.uzivatele.length > 0);
  test('N6: kopie nese zakázky a ceník', Object.keys(z.zakazky || {}).length > 0 && !!z.program);
  test('N6: posledni_kopie_jiny.json nese datum, velikost, SHA-256 shodné se souborem a prostředí',
    !!r.posledni && !!r.posledni.kdy && r.posledni.velikostB === r.velikost && r.posledni.sha256 === r.sha && r.posledni.prostredi === 'jiny', r.posledni);
  test('N6: hláška ukáže cestu a velikost', /_Zaloha Netlify DB\/otisk_jiny_\d{4}-\d{2}-\d{2}_\d{4}\.json\.gz \(\d/.test(r.hlaska), r.hlaska);
  test('N6: server si kopii poznamenal (hlídka všude)', !!r.kopie && r.kopie.soubor === r.otisk
    && JSON.parse(pamet.get('zalohy/kopie-disk')).sha256 === r.sha);
  const html = await page.locator('#nastaveni-panel').innerHTML();
  test('N6: po kopii je hlídka klidná', /id="online-kopie-disk" class="zaloha-stav zaloha-zelena"/.test(html) && /Poslední kopie/.test(html));
}
/* Automatika po přihlášení: kopie starší než 7 dní → sama, bez výběru složky. */
await page.evaluate(() => { window.__diskSoubory.clear(); });
pamet.set('zalohy/kopie-disk', JSON.stringify({ kdy: new Date(Date.now() - 8 * 86400000).toISOString(), soubor: 'otisk_stary.json' }));
await page.evaluate(() => onlineOtiskyNacti());
await page.evaluate(() => { window.__diskPravo = 'prompt'; });
test('N6: bez uděleného práva automatika mlčí (zeptat se smí jen po kliknutí)',
  await page.evaluate(async () => (await onlineKopieDiskAuto()) === false && window.__diskSoubory.size === 0));
await page.evaluate(() => { window.__diskPravo = 'granted'; });
/* K4-N15 (O9): automatika po přihlášení se na heslo NEPTÁ a nic nezapíše —
 * jen připomene tlačítko. Pojistka: před opravou automatika otevřela dialog
 * hesla a kopii pořídila (s kontrolou posledni_kopie.json níž 4 ✗; po opravě 268/0). */
await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; window.__dlgTexty = []; ONLINE_STAV.hlaska = ''; });
test('K4-N15 (#554): bez hesla z přihlášení (F5) automatika kopii nepořídí, na heslo se neptá a nic nezapíše',
  await page.evaluate(async () => (await onlineKopieDiskAuto()) === false && window.__diskSoubory.size === 0
    && window.__dlgTexty.length === 0), await page.evaluate(() => [window.__dlgTexty, [...window.__diskSoubory.keys()]]));
test('K4-N15: …jen připomene tlačítko „Zkopírovat zálohu na Disk teď"',
  await page.evaluate(() => /Denní kopie zálohy na Disk čeká.*Zkopírovat zálohu na Disk teď/.test(ONLINE_STAV.hlaska)),
  await page.evaluate(() => ONLINE_STAV.hlaska));
test('K4-N15: záznam kopie na serveru se automatikou nezmění', JSON.parse(pamet.get('zalohy/kopie-disk')).soubor === 'otisk_stary.json');
/* #554 (3. 11. 2026): s heslem z právě proběhlého přihlášení se kopie pořídí
 * sama — bez dialogu; server záznam přijme. Pojistka: na 1bf1a3a automatika
 * jen připomněla (2 ✗). */
test('#554: s heslem z přihlášení automatika kopii pořídí sama, bez dialogu',
  await page.evaluate(async () => { window.__dlgTexty = []; window.__diskSoubory.clear();
    return (await onlineKopieDiskAuto('Zkusebni.Heslo.123')) === true && window.__dlgTexty.length === 0
      && [...window.__diskSoubory.keys()].some(j => /^otisk_jiny_/.test(j)); }),
  await page.evaluate(() => [ONLINE_STAV.hlaska, [...window.__diskSoubory.keys()]]));
test('#554: …server záznam kopie přijal (nový soubor)', /^otisk_jiny_/.test(JSON.parse(pamet.get('zalohy/kopie-disk')).soubor));
test('N6: kopii pak pořídí tlačítko (bez nového výběru složky)',
  await page.evaluate(async () => { const vyber = window.__diskVyber;
    return (await onlineKopieDiskTed()) === true && [...window.__diskSoubory.keys()].some(j => /^otisk_/.test(j)) && window.__diskVyber === vyber; }));
test('N6: čerstvá kopie (méně než 7 dní) se automaticky nepřipomíná',
  await page.evaluate(async () => { window.__diskSoubory.clear(); ONLINE_STAV.hlaska = '';
    return (await onlineKopieDiskAuto()) === false && window.__diskSoubory.size === 0 && !/čeká/.test(ONLINE_STAV.hlaska); }));
pamet.set('zalohy/kopie-disk', JSON.stringify({ kdy: new Date(Date.now() - 15 * 86400000).toISOString(), soubor: 'otisk_stary.json' }));
await page.evaluate(() => onlineOtiskyNacti().then(() => render()));
await page.waitForTimeout(150);
test('N6: kopie starší než 14 dní → varování v Nastavení → Databáze a zálohy (MD-5: červená)',
  /id="online-kopie-disk" class="zaloha-stav zaloha-cervena">[\s\S]{0,300}stará 15 dní/.test(await page.locator('#nastaveni-panel').innerHTML()));
/* K3-N13 (O7): pojistka retence přeskočila mazání → hlídka v Databázi */
pamet.set('zalohy/retence-varovani', JSON.stringify({ kdy: new Date(Date.now() - 3600000).toISOString(), den: '2026-10-21',
  predchozi: '2026-10-20', pred: { pocetZakazek: 100, pocetUctu: 10 }, nove: { pocetZakazek: 40, pocetUctu: 10 },
  text: 'noční otisk 2026-10-21 má proti 2026-10-20 méně dat (zakázek 100 → 40)' }));   // #523: text píše server
await page.evaluate(() => onlineOtiskyNacti().then(() => render()));
await page.waitForTimeout(150);
test('K3-N13 O7: varování pojistky retence svítí v Nastavení → Databáze a zálohy',
  /id="online-retence-varovani" class="seznam-varovani"[^>]*>[^<]*zakázek 100 → 40/.test(await page.locator('#nastaveni-panel').innerHTML()));
/* K4-N13 (O11): tlačítko „Úbytek byl záměrný" — potvrzení heslem správce
 * zapíše na server `potvrzeno` a hlídka zhasne. Pojistka: před O11 tlačítko
 * (#online-retence-potvrdit) neexistovalo → test selže. */
await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; window.__dlgTexty = []; });
test('K4-N13 O11: u varování je tlačítko „Úbytek byl záměrný"',
  (await page.locator('#online-retence-potvrdit').count()) === 1 && /Mazání starých záloh v Netlify i na Disku stojí/.test(await page.locator('#online-retence-varovani').innerText()));
await page.click('#online-retence-potvrdit');
await page.waitForTimeout(400);
test('K4-N13 O11: po potvrzení (dotaz + heslo správce) server zapíše potvrzeno a hlídka zhasne',
  !!JSON.parse(pamet.get('zalohy/retence-varovani')).potvrzeno
  && !(await page.locator('#nastaveni-panel').innerHTML()).includes('online-retence-varovani')
  && await page.evaluate(() => window.__dlgTexty.some(t => /záměrně/.test(t)) && window.__dlgTexty.some(t => /heslem/.test(t))),
  await page.evaluate(() => [window.__dlgTexty, ONLINE_STAV.hlaska]));
await page.evaluate(() => { window.__dlgHeslo = null; window.__dlgTexty = []; });
pamet.set('zalohy/retence-varovani', JSON.stringify({ kdy: new Date(Date.now() - 31 * 86400000).toISOString(), den: 'x', predchozi: 'y',
  pred: { pocetZakazek: 100 }, nove: { pocetZakazek: 1 } }));
await page.evaluate(() => onlineOtiskyNacti().then(() => render()));
await page.waitForTimeout(150);
/* #523 Z2 (pokyn J. V. 26. 10. 2026): bez potvrzení svítí i po 30 dnech — mazání pořád stojí */
test('#523: nepotvrzené varování svítí i po 31 dnech', (await page.locator('#nastaveni-panel').innerHTML()).includes('online-retence-varovani')
  && /stojí už 31 dní/.test(await page.locator('#online-retence-varovani').innerText()));
pamet.delete('zalohy/retence-varovani');
/* K3-N4 (O7): limit vynucených otisků — ruční záloha hned po jiné ukáže, kdy to půjde */
uvolniLimitZaloh();
await page.evaluate(() => onlineZalohaTed());
/* #529 (nález J. V. 27. 10. 2026): u hotové čerstvé zálohy informace (šedě), ne „nepodařilo" */
test('K3-N4 O7 / #529: druhá ruční záloha do 10 minut → šedá informace s časem hotové zálohy a kdy půjde další',
  await page.evaluate(async () => (await onlineZalohaTed()) === false && ONLINE_STAV.hlaskaTyp === ''
    && /^Poslední záloha z \d{1,2}:\d{2} je hotová\. Další ruční záloha půjde v \d{1,2}:\d{2}\.$/.test(ONLINE_STAV.hlaska)),
  await page.evaluate(() => [ONLINE_STAV.hlaska, ONLINE_STAV.hlaskaTyp]));
test('K3-N4 O7: otisk při přihlášení je pod týmž limitem — klient dostane chybu se stavem 429 (onlineZalohaAuto ji zamlčí)',
  await page.evaluate(async () => (await onlineApi('/api/zaloha_vynuceno', { duvod: 'auto' }).then(() => 'ok', e => e.stav)) === 429));
test('N6: obchodník tlačítko ani hlídku kopie nevidí', await page.evaluate(() => {
  const ja = ONLINE_STAV.ja; ONLINE_STAV.ja = Object.assign({}, ja, { role: 'Obchodník' });
  try { const h = renderOnlineKarta(); return !h.includes('online-kopie-disk') && !h.includes('Zkopírovat zálohu na Disk'); }
  finally { ONLINE_STAV.ja = ja; }
}));

/* ---- 5d) obnova databáze ze zálohy (7. 9. 2026) ----
 * Skutečný klient proti skutečné funkci /api/obnova: panel se otevře, bez
 * náhledu je obnova zhasnutá, náhled ukáže čísla a nic nezapíše, obnova
 * smazanou zakázku vrátí. Dialog potvrzuje stub (dlgStub) — jeho text se
 * kontroluje zvlášť. */
await page.evaluate(() => { otevriNastaveni(); nastPanel('databaze'); });
await page.waitForTimeout(300);
const dbPanel = () => page.locator('#nastaveni-panel').innerHTML();
test('administrátor má v kartě Online databáze tlačítko Obnovit ze zálohy…',
  (await dbPanel()).includes('Obnovit ze zálohy'));
await page.evaluate(() => onlineObnovaOtevri());
await page.waitForFunction(() => { try { return ONLINE_STAV.obnova.otevreno && ONLINE_STAV.otiskyNacteno && !!ONLINE_STAV.obnova.otiskDen; } catch (e) { return false; } },
  null, { timeout: 8000 });
await page.waitForTimeout(300);
const tlObnovit = () => page.evaluate(() => {
  const b = [...document.querySelectorAll('#nastaveni-panel button')].find(x => /Obnovit databázi/.test(x.textContent));
  return b ? b.disabled : null;
});
test('panel obnovy je vidět a bez náhledu je tlačítko Obnovit databázi zhasnuté',
  (await dbPanel()).includes('id="online-obnova"') && (await tlObnovit()) === true);
const rejPred = await page.evaluate(() => ONLINE_STAV.rejstrik.length);
/* B77: obnova z otisku se všemi částmi (i účty) chce heslo správce. */
await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; });
await page.evaluate(() => onlineObnovaZmena('rezim', 'prepsat'));
await page.evaluate(() => onlineObnovaNahled());
await page.waitForFunction(() => { try { return !ONLINE_STAV.obnova.pracuje && !!ONLINE_STAV.obnova.nahled; } catch (e) { return false; } },
  null, { timeout: 15000 });
test('náhled z otisku ukáže čísla po částech',
  await page.evaluate(() => { const n = ONLINE_STAV.obnova.nahled;
    return n.nahled === true && n.zdroj.typ === 'otisk' && typeof n.casti.zakazky.bezeZmeny === 'number' && n.casti.zakazky.bezeZmeny >= 2; }),
  await page.evaluate(() => JSON.stringify(ONLINE_STAV.obnova.nahled.casti)));
test('náhled se vykreslí do panelu jako tabulka',
  /Přepsané/.test(await dbPanel()) && /Beze změny/.test(await dbPanel()));
test('po náhledu je tlačítko Obnovit databázi aktivní', (await tlObnovit()) === false);
await page.evaluate(() => onlineOtiskyNacti());
await page.waitForTimeout(300);
test('náhled sám nic nezapsal (žádný otisk před obnovou nevznikl)',
  await page.evaluate(() => !ONLINE_STAV.otisky.some(o => /pred-obnovou/.test(o.den))));
test('změna volby náhled zahodí a obnova zase zhasne',
  await page.evaluate(() => { onlineObnovaZmena('rezim', 'doplnit'); return ONLINE_STAV.obnova.nahled === null; })
  && (await tlObnovit()) === true);

/* Ztráta: smazat nezamčenou (a neotevřenou) zakázku, obnovit z otisku,
 * zakázka je zpátky. Rejstřík po obnově staví server ze skutečného obsahu. */
const smazana = await page.evaluate(async () => {
  const z = ONLINE_STAV.rejstrik.find(x => !x.odeslane && x.soubor !== ONLINE_STAV.soubor) || ONLINE_STAV.rejstrik[0];
  await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(z.soubor), null, 'DELETE');
  await onlineNactiRejstrik();
  return z.soubor;
});
test('smazaná zakázka v rejstříku chybí',
  await page.evaluate(() => ONLINE_STAV.rejstrik.length) === rejPred - 1);
await page.evaluate(() => onlineObnovaZmena('rezim', 'prepsat'));
await page.evaluate(() => onlineObnovaNahled());
await page.waitForFunction(() => { try { return !ONLINE_STAV.obnova.pracuje && !!ONLINE_STAV.obnova.nahled; } catch (e) { return false; } },
  null, { timeout: 15000 });
test('náhled po ztrátě hlásí jednu novou zakázku',
  await page.evaluate(() => ONLINE_STAV.obnova.nahled.casti.zakazky.nove === 1),
  await page.evaluate(() => JSON.stringify(ONLINE_STAV.obnova.nahled.casti.zakazky)));
await page.evaluate(() => onlineObnovaProved());
/* Čeká se na STAV (výsledek, nebo chyba panelu), ne na text hlášky karty —
 * tu může přepsat kterékoli z následných načtení. */
await page.waitForFunction(() => { try { const o = ONLINE_STAV.obnova; return !o.pracuje && (!!o.posledni || !!o.hlaska); } catch (e) { return false; } },
  null, { timeout: 30000 });
test('ostrá obnova proběhla (panel má výsledek, ne chybu)',
  await page.evaluate(() => !!ONLINE_STAV.obnova.posledni && !ONLINE_STAV.obnova.hlaska),
  await page.evaluate(() => 'panel: ' + ONLINE_STAV.obnova.hlaska + ' | karta: ' + ONLINE_STAV.hlaska));
/* Hláška karty je pomíjivá: po obnově ji vzápětí přepíše nasazení ceníku
 * („Platí online ceník…"), a to je správně. Trvalé místo pro výsledek je
 * řádek „Poslední obnova" v panelu — ten se hlídá. */
test('panel ukazuje poslední obnovu',
  /Poslední obnova/.test(await dbPanel()));
test('B77: obnova účtů z otisku si vyžádala heslo správce',
  await page.evaluate(() => window.__dlgTexty.some(t => /Potvrďte ji svým heslem/.test(t))));
test('B188: dialog hesla u obnovy z otisku zmiňuje i nastavení zobrazení',
  await page.evaluate(() => window.__dlgTexty.some(t => /Potvrďte ji svým heslem/.test(t) && /nastavení zobrazení/.test(t))));
test('B188: ověřené heslo si stránka pamatuje jako u panelu Zobrazení (10 min)',
  await page.evaluate(() => ZOBRAZENI_HESLO.h === 'Zkusebni.Heslo.123' && ZOBRAZENI_HESLO.plati > Date.now()));
/* Od B77 (13. 10. 2026) po potvrzení přijde ještě dotaz na heslo správce —
 * potvrzovací text je proto předposlední, ne poslední. */
const dlgObnova = await page.evaluate(() => (window.__dlgTexty || []).find(t => /Zapíše se/.test(t)) || '');
test('potvrzovací dialog říká, kolik se zapíše, že vznikne otisk a že se zamčené nepřepíšou',
  /Zapíše se \d+ záznam/.test(dlgObnova) && /otisk/.test(dlgObnova)
  && /Uzamčené/.test(dlgObnova), dlgObnova);
test('obnova zakázku vrátila (rejstřík má zase původní počet a tu zakázku)',
  await page.evaluate(() => ONLINE_STAV.rejstrik.length) === rejPred
  && await page.evaluate((s) => ONLINE_STAV.rejstrik.some(z => z.soubor === s), smazana),
  await page.evaluate(() => ONLINE_STAV.rejstrik.map(z => z.soubor)));
test('po obnově existuje otisk před obnovou a přehled ho ukazuje',
  await page.evaluate(() => ONLINE_STAV.otisky.some(o => /pred-obnovou/.test(o.den))),
  await page.evaluate(() => ONLINE_STAV.otisky.map(o => o.den)));

/* Soubor jako zdroj (7. 9. 2026 večer): stažená záloha se posílá po dávkách
 * (Netlify unese ~6 MB na požadavek). Ověřuje se dělení na dávky i skutečný
 * průchod zacatek → dávky → konec s malým souborem přes <input type=file>. */
test('dělení na dávky drží limit a neztratí žádný záznam',
  await page.evaluate(() => {
    const z = { porizena: new Date().toISOString(), zdroj: 'x', program: { a: 1 }, firma: null, zobrazeni: null,
                uzivatele: [], zakazky: {}, zakaznici: {}, sablony: {}, podpisy: {} };
    const velky = 'x'.repeat(300 * 1024);
    for (let i = 0; i < 40; i++) z.zakazky['z' + i] = { cislo: 'Z' + i, data: velky };
    z.sablony.obr = { data: 'y'.repeat(4 * 1024 * 1024) };            // sám větší než limit → přeskočit
    const { davky, prilisVelke } = onlineObnovaDavky(z, OBNOVA_CASTI.map(([k]) => k));
    const klice = new Set(); let maxB = 0;
    davky.forEach(d => { maxB = Math.max(maxB, onlineObnovaVelikost(d)); Object.keys(d.zakazky || {}).forEach(k => klice.add(k)); });
    return davky.length >= 3 && maxB <= OBNOVA_DAVKA_MAX_B && klice.size === 40
      && prilisVelke.length === 1 && prilisVelke[0].klic === 'obr'
      && davky.every(d => d.porizena === z.porizena && d.zdroj === 'x')
      && davky.every(d => !(d.zakazky && d.sablony));                  // části se v dávce nemíchají
  }));
const zalohaText = await page.evaluate(() => onlineApi('/api/zaloha').then(o => JSON.stringify(o.zaloha)));
await page.evaluate(() => onlineObnovaZmena('zdrojTyp', 'soubor'));
await page.waitForTimeout(200);
/* #523 Z2: kopie z Disku je .json.gz — obnova ze souboru ji rozbalí sama.
 * #576 (FL, 7. 11. 2026): čeká se na KONEC čtení — soubor načtený pod svým
 * jménem, nebo varování — ne na jakoukoli hlášku. Aplikace hned po výběru
 * souboru ukáže „Načítám soubor …" (pomíjivá hláška, soubor ještě null);
 * staré čekání `soubor || hlaska` ji bralo jako výsledek a pod zátěží
 * (celá sada, CPU) test sáhl na stav uprostřed rozbalování → FAIL s prázdnou
 * hláškou (do jejího přečtení rozbalení doběhlo). Pojistka: rozbalení se tu
 * uměle zdrží o 400 ms, takže staré čekání selže vždy, ne jen pod zátěží.
 * Stav (soubor, jméno, hláška) se čte jedním evaluate. */
await page.evaluate(() => {
  window.__souborTextPuvodni = onlineObnovaSouborText;
  window.onlineObnovaSouborText = (f) => new Promise(r => setTimeout(r, 400)).then(() => window.__souborTextPuvodni(f));
});
await page.setInputFiles('#online-obnova input[type=file]',
  { name: 'otisk_2026-10-27.json.gz', mimeType: 'application/gzip', buffer: gzipSync(Buffer.from(zalohaText)) });
const nacitaGz = await page.evaluate(() => /^Načítám soubor otisk_2026-10-27\.json\.gz/.test(ONLINE_STAV.obnova.hlaska) && !ONLINE_STAV.obnova.soubor);
await page.waitForFunction(() => { try { const o = ONLINE_STAV.obnova;
  return (!!o.soubor && o.souborJmeno === 'otisk_2026-10-27.json.gz') || o.hlaskaTyp === 'varovani'; } catch (e) { return false; } }, null, { timeout: 8000 });
await page.evaluate(() => { window.onlineObnovaSouborText = window.__souborTextPuvodni; });
const gzStav = await page.evaluate(() => { const o = ONLINE_STAV.obnova;
  return { soubor: o.soubor ? JSON.stringify(o.soubor) : null, jmeno: o.souborJmeno, hlaska: o.hlaska, typ: o.hlaskaTyp }; });
test('#576: během rozbalování .gz panel hned hlásí „Načítám soubor …“ (soubor ještě není)', nacitaGz);
test('#523: obnova ze souboru načte komprimovanou kopii otisk_….json.gz',
  gzStav.soubor === zalohaText && gzStav.jmeno === 'otisk_2026-10-27.json.gz' && gzStav.hlaska === '',
  JSON.stringify({ jmeno: gzStav.jmeno, hlaska: gzStav.hlaska, typ: gzStav.typ, soubor: gzStav.soubor ? gzStav.soubor.length + ' znaků' : null }));
await page.setInputFiles('#online-obnova input[type=file]',
  { name: 'zaloha_online_test.json', mimeType: 'application/json', buffer: Buffer.from(zalohaText) });
await page.waitForFunction(() => { try { return ONLINE_STAV.obnova.souborJmeno === 'zaloha_online_test.json'; } catch (e) { return false; } }, null, { timeout: 8000 });
await page.waitForFunction(() => { try { return !!ONLINE_STAV.obnova.soubor; } catch (e) { return false; } }, null, { timeout: 8000 });
test('nahraný soubor zálohy se načte a panel ukáže jeho jméno a razítko',
  /zaloha_online_test\.json/.test(await dbPanel()) && /pořízena/.test(await dbPanel()));
await page.evaluate(() => onlineObnovaZmena('rezim', 'prepsat'));
await page.evaluate(() => onlineObnovaNahled());
await page.waitForFunction(() => { try { return !ONLINE_STAV.obnova.pracuje && (!!ONLINE_STAV.obnova.nahled || !!ONLINE_STAV.obnova.hlaska); } catch (e) { return false; } },
  null, { timeout: 20000 });
test('náhled ze souboru proběhl po dávkách a hlásí zakázky beze změny',
  await page.evaluate(() => { const n = ONLINE_STAV.obnova.nahled;
    return !!n && n.davek >= 1 && n.zdroj && n.zdroj.typ === 'soubor' && n.casti.zakazky.bezeZmeny >= 2 && n.casti.zakazky.nove === 0; }),
  await page.evaluate(() => ONLINE_STAV.obnova.hlaska || JSON.stringify(ONLINE_STAV.obnova.nahled && ONLINE_STAV.obnova.nahled.casti)));
test('účty ze souboru se v náhledu přeskočí s vysvětlením (bez otisků hesel)',
  await page.evaluate(() => { const u = ONLINE_STAV.obnova.nahled.casti.uzivatele; return u.preskocene >= 1 && u.duvody.every(d => /otisk/.test(d.duvod)); }));
const rejPredSouborem = await page.evaluate(() => ONLINE_STAV.rejstrik.length);
await page.evaluate(() => onlineObnovaProved());
await page.waitForFunction(() => { try { const o = ONLINE_STAV.obnova; return !o.pracuje && (!!o.posledni && /soubor|dávk|záznamů/.test(o.posledni.zprava) || !!o.hlaska); } catch (e) { return false; } },
  null, { timeout: 30000 });
test('ostrá obnova ze souboru proběhla (zacatek → dávky → konec)',
  await page.evaluate(() => !ONLINE_STAV.obnova.hlaska && !!ONLINE_STAV.obnova.posledni && ONLINE_STAV.obnova.posledni.souhrn.bezeZmeny >= 2),
  await page.evaluate(() => 'panel: ' + ONLINE_STAV.obnova.hlaska + ' | posledni: ' + JSON.stringify(ONLINE_STAV.obnova.posledni)));
test('po obnově ze souboru má rejstřík stejný počet zakázek (nic nepřibylo, nic nezmizelo)',
  await page.evaluate(() => ONLINE_STAV.rejstrik.length) === rejPredSouborem);
/* B188 (18. 10. 2026): soubor s maticí zobrazení bez hesla správce se
 * neobnoví — zrušený dialog zastaví obnovu dřív, než jde cokoli na server. */
await page.evaluate(() => {
  onlineZobrazeniHesloZapomen(); window.__dlgHeslo = null;
  ONLINE_STAV.obnova.soubor = { ...ONLINE_STAV.obnova.soubor, zobrazeni: { matice: {}, kdo: 'x', kdy: '2026-10-18' } };
  ONLINE_STAV.obnova.posledni = null;
});
await page.evaluate(() => onlineObnovaNahled());
await page.waitForFunction(() => { try { return !ONLINE_STAV.obnova.pracuje && (!!ONLINE_STAV.obnova.nahled || !!ONLINE_STAV.obnova.hlaska); } catch (e) { return false; } },
  null, { timeout: 20000 });
const dlgPredB188 = await page.evaluate(() => window.__dlgTexty.length);
await page.evaluate(() => onlineObnovaProved());
await page.waitForFunction(() => { try { return !ONLINE_STAV.obnova.pracuje && !!ONLINE_STAV.obnova.hlaska; } catch (e) { return false; } },
  null, { timeout: 15000 });
test('B188: soubor s maticí si vyžádal heslo správce dialogem matice',
  await page.evaluate((n) => window.__dlgTexty.slice(n).some(t => /Obnova přepíše nastavení zobrazení/.test(t)), dlgPredB188));
test('B188: bez hesla se obnova souboru s maticí neprovede a hláška to říká',
  await page.evaluate(() => !ONLINE_STAV.obnova.posledni && /nastavení zobrazení se bez vašeho hesla neobnovuje/.test(ONLINE_STAV.obnova.hlaska)),
  await page.evaluate(() => ONLINE_STAV.obnova.hlaska));
await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; });
await page.evaluate(() => { onlineObnovaOtevri(); zavriNastaveni(); });

/* ---- 5e) kolize verzí při ukládání (nález V27, 8. 9. 2026) ----
 * Server odmítne zápis se starým razítkem (409). Do 8. 9. se klient ptal
 * modálem, který automatizace neviděla, tlačítko zůstalo v „Ukládám…"
 * a autosave sypal 409 dál. Teď: hláška s dvěma tlačítky, autosave stojí,
 * „přepsat" ukládá s razítkem ze serveru, „načíst znovu" zahodí změny. */
const zamcenoPredKolizi = await page.evaluate(() => zamekCteniJe());
await page.evaluate(() => zamekCteniVypni());
const souborKolize = await page.evaluate(() => ONLINE_STAV.soubor);
const cizi = await page.evaluate(async (soubor) => {
  /* kolega z druhé záložky: načte serverovou verzi a uloží ji s jejím razítkem */
  const o = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor));
  const z = o.zakazka; z.nazevAkce = 'Uložil kolega';
  const u = await onlineApi('/api/zakazky', { zakazka: z, ocekavaneRazitko: uloRazitko(z) });
  return { ok: u.ok, jine: u.razitko !== ONLINE_STAV.razitko };
}, souborKolize);
test('cizí zápis téže zakázky prošel a server má nové razítko', cizi.ok === true && cizi.jine, cizi);
const poKolizi = await page.evaluate(async () => {
  ZAK.nazevAkce = 'Moje změna po kolizi';
  const v = await onlineUloz();
  return { v, kolize: !!ONLINE_STAV.kolize, hlaska: ONLINE_STAV.hlaska, uklada: ZAKULO_STAV.uklada, pracuje: ONLINE_STAV.pracuje,
    tlacitka: /Načíst znovu ze serveru/.test(document.body.innerHTML) && /Přepsat serverovou verzi/.test(document.body.innerHTML) };
});
test('ruční uložení po cizím zápisu skončí kolizí bez dialogu: vrátí false, hláška svítí, tlačítko je v klidu',
  poKolizi.v === false && poKolizi.kolize && /mezitím uložil/.test(poKolizi.hlaska) && !poKolizi.uklada && !poKolizi.pracuje, poKolizi);
test('hláška nabízí obě cesty (Načíst znovu ze serveru / Přepsat serverovou verzi)', poKolizi.tlacitka, poKolizi);
test('po kolizi autosave stojí (tik nic nenaplánuje) a další ruční uložení jen zopakuje hlášku',
  await page.evaluate(async () => {
    ONLINE_STAV.zmenaUzivatele = true; ZAK.nazevAkce = 'Moje změna po kolizi 2'; onlineTik();
    const v = await onlineUloz();
    return ONLINE_STAV.timer === null && !!ONLINE_STAV.kolize && v === false;
  }));
const prepsano = await page.evaluate(async (soubor) => {
  const v = await onlineKolizePrepsat();
  const o = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor));
  return { v, kolize: ONLINE_STAV.kolize, naServeru: o.zakazka.nazevAkce,
    razitkoSedi: ONLINE_STAV.razitko === o.zakazka.uloRazitko && ZAK.uloRazitko === o.zakazka.uloRazitko };
}, souborKolize);
test('„Přepsat serverovou verzi" uloží moje změny a převezme nové razítko do stavu i do zakázky',
  prepsano.v === true && prepsano.kolize === null && prepsano.naServeru === 'Moje změna po kolizi 2' && prepsano.razitkoSedi, prepsano);
await page.evaluate(async (soubor) => {
  const o = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(soubor));
  const z = o.zakazka; z.nazevAkce = 'Kolega podruhé';
  await onlineApi('/api/zakazky', { zakazka: z, ocekavaneRazitko: uloRazitko(z) });
  ZAK.nazevAkce = 'Moje, co se zahodí';
  await onlineUloz();
}, souborKolize);
const nacteno = await page.evaluate(async () => {
  const kolize = !!ONLINE_STAV.kolize;
  const v = await onlineKolizeNacti();
  return { kolize, v, nazev: ZAK.nazevAkce, kolizePo: ONLINE_STAV.kolize };
});
test('„Načíst znovu ze serveru" zahodí moje změny a otevře serverovou verzi',
  nacteno.kolize && nacteno.v === true && nacteno.nazev === 'Kolega podruhé' && nacteno.kolizePo === null, nacteno);
await page.evaluate(() => zamekCteniVypni());
const soubeh = await page.evaluate(async () => {
  ZAK.nazevAkce = 'Souběh dvou zápisů';
  const [a, b] = await Promise.all([onlineUloz(), onlineUloz()]);
  return { a, b, kolize: ONLINE_STAV.kolize };
});
test('dva ruční zápisy najednou se serializují a žádný neskončí kolizí', soubeh.a === true && soubeh.b === true && soubeh.kolize === null, soubeh);
/* úklid: původní název, čerstvý otisk (další kroky s ním počítají), zámek jako předtím */
await page.evaluate(async () => { ZAK.nazevAkce = 'Online ověření'; await onlineUloz(); ONLINE_STAV.zmenaUzivatele = false; });
uvolniLimitZaloh();
await page.evaluate(() => onlineZalohaTed());
await page.waitForFunction(() => { try { return !ONLINE_STAV.pracuje && /Záloha databáze pořízena/.test(ONLINE_STAV.hlaska); } catch (e) { return false; } },
  null, { timeout: 8000 });
await page.evaluate((z) => { if (z) zamekCteniZapni(); render(); }, zamcenoPredKolizi);

await page.evaluate(() => prepniTab('zakazka'));

/* ---- 6) správa účtů v Nastavení ---- */
await page.evaluate(() => { otevriNastaveni(); nastPanel('uzivatele'); });
await page.waitForFunction(() => { try { return ONLINE_STAV.uzivateleNacteno; } catch (e) { return false; } });
await page.waitForTimeout(300);
const nastav = () => page.locator('#nastaveni-panel').innerHTML();
test('Nastavení → Uživatelé ukazuje účty online databáze',
  (await nastav()).includes('spravce@priklad.cz') && (await nastav()).includes('hlavní'));

/* Zadání 4. 8. 2026: „Při tvoření hesla přidej informaci, že heslo musí mít
 * minimálně 8 znaků." Požadavek se musí dozvědět DŘÍV, než heslo vymyslí –
 * proto stojí u samotného pole, ne až v hlášce o odmítnutí. */
test('u pole s počátečním heslem je vidět požadavek na délku',
  await page.evaluate(() => {
    const i = document.getElementById('onlineUzHeslo'); if (!i) return false;
    const r = i.closest('.row') || i.parentElement;
    const text = (r ? r.innerText : '') + ' ' + (i.placeholder || '') + ' ' + (i.title || '');
    return /8\s*znak/i.test(text);
  }));
/* Čte se innerText, ne innerHTML: věta je „Heslo musí mít <b>alespoň 8
 * znaků</b>." a značky uprostřed by hledání rozbily. */
test('a panel to vysvětluje i celou větou',
  /(alespoň|aspoň|minimálně|nejméně)\s*8\s*znak/i.test(await page.locator('#nastaveni-panel').innerText()));

/* Chybová cesta (4. 8. 2026 večer): krátké heslo dřív formulář tiše smazalo
 * a nic neřeklo. Teď musí hláška stát přímo v panelu a pole zůstat vyplněná. */
await page.fill('#onlineUzEmail', 'obchodnik@priklad.cz');
await page.fill('#onlineUzJmeno', 'Zkušební Obchodník');
await page.fill('#onlineUzHeslo', 'kratke');
await page.click('#nastaveni-panel >> text=Založit účet');
await page.waitForTimeout(300);
test('krátké heslo: důvod odmítnutí je vidět přímo v panelu Uživatelé',
  (await nastav()).includes('aspoň 8 znaků'));
test('krátké heslo: vyplněná pole se NEsmazala',
  await page.evaluate(() => document.getElementById('onlineUzEmail').value === 'obchodnik@priklad.cz'
    && document.getElementById('onlineUzJmeno').value === 'Zkušební Obchodník'));

/* Úspěch — KLIKEM na tlačítko, přesně jako uživatel. */
await page.fill('#onlineUzHeslo', 'ObchodniHeslo1');
await page.click('#nastaveni-panel >> text=Založit účet');
await page.waitForFunction(() => { try { return ONLINE_STAV.uzivatele.length === 2; } catch (e) { return false; } });
await page.waitForTimeout(300);
test('nový účet obchodníka se založil klikem z Nastavení',
  await page.evaluate(() => ONLINE_STAV.uzivatele.some(u => u.email === 'obchodnik@priklad.cz' && u.role === 'Obchodník')));
test('založení potvrzuje hláška přímo v panelu a nový řádek v tabulce',
  (await nastav()).includes('je založený') && (await nastav()).includes('obchodnik@priklad.cz'));
/* B77-zbytek (13. 10. 2026): vlastní řádek nabízí změnu hesla se starým
 * (otevře dialog „Změnit heslo"), cizí řádek reset „Nové heslo…". */
{
  const radky = await page.evaluate(() => [...document.querySelectorAll('#nastaveni-panel tr')]
    .map(tr => tr.textContent).filter(t => /@priklad\.cz/.test(t)));
  const muj = radky.find(t => t.includes('spravce@priklad.cz')) || '';
  const cizi = radky.find(t => t.includes('obchodnik@priklad.cz')) || '';
  test('B77-zbytek: vlastní účet v seznamu nabízí „Změnit heslo…", ne reset',
    muj.includes('Změnit heslo…') && !muj.includes('Nové heslo…'), muj.slice(0, 300));
  test('B77-zbytek: cizí účet dál nabízí reset „Nové heslo…"', cizi.includes('Nové heslo…'), cizi.slice(0, 300));
}
test('po úspěchu se formulář vyprázdnil',
  await page.evaluate(() => document.getElementById('onlineUzEmail').value === ''
    && document.getElementById('onlineUzHeslo').value === ''));
test('opakované založení téhož účtu řekne důvod (účet už existuje)', await (async () => {
  await page.fill('#onlineUzEmail', 'obchodnik@priklad.cz');
  await page.fill('#onlineUzHeslo', 'JinaHesla123');
  await page.click('#nastaveni-panel >> text=Založit účet');
  await page.waitForTimeout(400);
  return (await nastav()).includes('Účet už existuje');
})());
/* Kontakt účtu opraví správce (12. 10. 2026, pokyn J. V.): telefon v bloku
 * „Vypracoval" se bere z účtu a dřív ho mohl změnit jen sám uživatel.
 * Od #UE (J. V. 18. 11. 2026) tlačítko „Upravit…" a s ním i jméno; e-mail
 * jen ke čtení s vysvětlením. */
test('UE: u účtu obchodníka je tlačítko Upravit… (ne staré Kontakt…)', await page.evaluate(() => {
  const b = [...document.querySelectorAll('#nastaveni-panel button')].map(x => x.textContent);
  return b.filter(t => t === 'Upravit…').length >= 2 && !b.includes('Kontakt…'); }));
await page.evaluate(() => onlineUzKontaktPanel('obchodnik@priklad.cz'));
test('UE: e-mail v úpravě je jen ke čtení a s vysvětlením', await page.evaluate(() => {
  const e = document.getElementById('onlineUzKEmail');
  return !!e && e.readOnly && e.disabled && e.value === 'obchodnik@priklad.cz'
    && /E-mail je přihlašovací jméno; pro změnu založte nový účet a převeďte zakázky\./
      .test(document.getElementById('nastaveni-panel').textContent.replace(/\s+/g, ' ')); }));
test('UE: meze délek polí jako na serveru (jméno 120, titul 40, funkce 80, telefon 40)', await page.evaluate(() =>
  [['onlineUzKJmeno', 120], ['onlineUzKTitul', 40], ['onlineUzKFunkce', 80], ['onlineUzKTelefon', 40]]
    .every(([id, n]) => document.getElementById(id).maxLength === n)));
await page.fill('#onlineUzKTitul', 'Bc.');
await page.fill('#onlineUzKJmeno', 'Pavel Opravený');
await page.fill('#onlineUzKFunkce', 'Vedoucí obchodu');
await page.fill('#onlineUzKTelefon', '+420 700 000 395');
await page.click('#nastaveni-panel >> text=Uložit údaje');
await page.waitForFunction(() => { try { return ONLINE_STAV.uzivatele.some(u => u.email === 'obchodnik@priklad.cz' && u.telefon === '+420 700 000 395'); } catch (e) { return false; } });
{
  const ulozeny = JSON.parse(pamet.get('uzivatele/obchodnik@priklad.cz') || '{}');
  test('správce opraví telefon obchodníka a uloží se na server', ulozeny.telefon === '+420 700 000 395', ulozeny);
  test('UE: správce opraví titul, jméno a funkci obchodníka; e-mail zůstal',
    ulozeny.titul === 'Bc.' && ulozeny.jmeno === 'Pavel Opravený' && ulozeny.funkce === 'Vedoucí obchodu'
      && ulozeny.email === 'obchodnik@priklad.cz', ulozeny);
}
/* NN (22. 11. 2026): pod zátěží kola se tabulka překreslí až po aktualizaci ONLINE_STAV —
 * počkat na překreslení (dřív občas FAIL v kole, samostatně 3× zeleně). */
await page.waitForFunction(() => (document.getElementById('nastaveni-panel') || {}).innerText.includes('Pavel Opravený'), null, { timeout: 5000 }).catch(() => {});
test('UE: tabulka účtů ukazuje nové jméno', (await nastav()).includes('Pavel Opravený'));
test('hláška potvrdí uložení údajů', (await nastav()).includes('Údaje účtu obchodnik@priklad.cz jsou uložené'));
/* Zpět původní jméno, titul a funkce — pozdější kroky (roh po přihlášení
 * obchodníka) čekají „Zkušební Obchodník". Zároveň ověří vyprázdnění titulu. */
await page.evaluate(() => onlineUzKontaktPanel('obchodnik@priklad.cz'));
await page.fill('#onlineUzKTitul', '');
await page.fill('#onlineUzKJmeno', 'Zkušební Obchodník');
await page.fill('#onlineUzKFunkce', 'Obchodní technik');
await page.click('#nastaveni-panel >> text=Uložit údaje');
await page.waitForFunction(() => { try { return ONLINE_STAV.uzivatele.some(u => u.email === 'obchodnik@priklad.cz' && u.jmeno === 'Zkušební Obchodník'); } catch (e) { return false; } });
test('UE: vrácení jména a vyprázdnění titulu se uloží',
  JSON.parse(pamet.get('uzivatele/obchodnik@priklad.cz') || '{}').jmeno === 'Zkušební Obchodník'
    && JSON.parse(pamet.get('uzivatele/obchodnik@priklad.cz') || '{}').titul === '');
/* B77 (13. 10. 2026, rozhodnutí J. V.): založení správce a reset cizího
 * hesla klikem — aplikace si vyžádá heslo přihlášeného správce. Zrušení
 * nic nepošle, špatné heslo nahlásí a neodhlásí, správné akci provede. */
{
  const zalozSpravce = async (heslo, email) => {
    await page.evaluate((h) => { window.__dlgHeslo = h; window.__dlgTexty = []; }, heslo);
    await page.fill('#onlineUzEmail', email);
    await page.fill('#onlineUzJmeno', 'Druhý Správce');
    await page.selectOption('#onlineUzRole', 'Administrátor');
    await page.fill('#onlineUzHeslo', 'SpravceHeslo12');
    await page.click('#nastaveni-panel >> text=Založit účet');
    await page.waitForFunction(() => { try { return !ONLINE_STAV.pracuje; } catch (e) { return false; } });
    await page.waitForTimeout(300);
  };
  await zalozSpravce(null, 'spravce2@priklad.cz');
  test('B77: založení správce se ptá na heslo správce',
    await page.evaluate(() => window.__dlgTexty.some(t => /Potvrďte ji svým heslem/.test(t))));
  test('B77: zrušený dialog účet nezaloží a řekne proč',
    !pamet.has('uzivatele/spravce2@priklad.cz') && (await nastav()).includes('neprovedla'));
  await zalozSpravce('Urcite.Spatne.1', 'spravce2@priklad.cz');
  test('B77: se špatným heslem správce účet nevznikne a hláška to řekne',
    !pamet.has('uzivatele/spravce2@priklad.cz') && (await nastav()).includes('heslo nesouhlasí'),
    await page.evaluate(() => ONLINE_STAV.hlaska));
  test('B77: špatné heslo správce neodhlásí (401 s kódem hesloSpravce)',
    await page.evaluate(() => !!ONLINE_STAV.ja));
  await zalozSpravce('Zkusebni.Heslo.123', 'spravce2@priklad.cz');
  test('B77: se správným heslem správce se účet správce založí',
    JSON.parse(pamet.get('uzivatele/spravce2@priklad.cz') || '{}').role === 'Administrátor',
    await page.evaluate(() => ONLINE_STAV.hlaska));

  /* reset hesla obchodníka klikem: Nové heslo… → pole → Uložit heslo */
  const otiskPred = JSON.parse(pamet.get('uzivatele/obchodnik@priklad.cz') || '{}').heslo;
  await page.evaluate(() => { window.__dlgHeslo = 'Zkusebni.Heslo.123'; window.__dlgTexty = []; onlineUzHesloPanel('obchodnik@priklad.cz'); });
  await page.waitForTimeout(200);
  await page.fill('#onlineUzNoveHeslo', 'ObchodniHeslo1');   // totéž heslo — dál se jím obchodník přihlašuje; otisk se změní solí
  await page.click('#nastaveni-panel >> text=Uložit heslo');
  await page.waitForFunction(() => { try { return !ONLINE_STAV.pracuje && /je nastavené/.test(ONLINE_STAV.hlaska); } catch (e) { return false; } },
    null, { timeout: 8000 }).catch(() => {});
  test('B77: reset hesla klikem se ptá na heslo správce a projde',
    await page.evaluate(() => window.__dlgTexty.some(t => /reset hesla/.test(t)))
    && JSON.parse(pamet.get('uzivatele/obchodnik@priklad.cz') || '{}').heslo !== otiskPred,
    await page.evaluate(() => ONLINE_STAV.hlaska));
  await page.evaluate(() => { window.__dlgHeslo = undefined; });
}
await page.evaluate(() => { ONLINE_STAV.uzForm = { email: '', jmeno: '', role: 'Obchodník', heslo: '' }; zavriNastaveni(); });

/* ---- 7) záloha ke stažení ---- */
const [stazeni] = await Promise.all([
  page.waitForEvent('download'),
  page.evaluate(() => onlineZaloha(false)),
]);
/* #533: ZALOHA_<místní den>-ONLINE-DB_<verze>.json */
const dnesLok = (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date());
test('záloha se stáhne pod jménem s dnešním datem a verzí (#533)',
  new RegExp('^ZALOHA_' + dnesLok + '-ONLINE-DB_\\d+\\.\\d+\\.\\d+\\.json$').test(stazeni.suggestedFilename()), stazeni.suggestedFilename());

/* ---- 8) relace přežije obnovení stránky ---- */
await page.reload();
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } },
  null, { timeout: 8000 });
await dlgStub(page);
await page.waitForTimeout(400);
test('po obnovení stránky je administrátor dál přihlášený a stránka se neukázala',
  !(await gateViditelna()) && await page.evaluate(() => ONLINE_STAV.ja.email === 'spravce@priklad.cz'));
test('platný ceník se po obnovení načetl a nasadil sám',
  await page.evaluate(() => ONLINE_STAV.db.platny.verze === 1 && ONLINE_STAV.cenikPouzit === true));

/* ---- 8b) ZVEŘEJNĚNÝ SLOVNÍK (#401, 12. 10. 2026) ----
 * Zadání J. V.: „slovník se má ukládat stejným způsobem jako ceník". Skutečný
 * klient proti skutečné funkci: převzaté znění → Zveřejnit slovník (s
 * poznámkou) → verze na serveru → po obnovení stránky se položí sám; níž
 * (oddíl 9) ho po přihlášení dostane i obchodník. */
const HESLO401 = 'POVRCHOVÁ ÚPRAVA KONSTRUKCE';
const ZNENI401 = 'STEEL STRUCTURE FINISHING (published 401)';
const zabudovane401 = await page.evaluate((k) => PREKLAD_ZABUDOVANY[k][0], HESLO401);
const slov0 = await page.evaluate(() => { otevriNastaveni(); nastPanel('slovnik');
  return { info: (document.getElementById('slovOnlineInfo') || {}).textContent || '',
           tlacitko: !!document.getElementById('slovZverejnit'),
           zhasnute: !!(document.getElementById('slovZverejnit') || {}).disabled }; });
test('#401: Nastavení → Slovník říká, že zatím není zveřejněná žádná verze', /Zatím není zveřejněná žádná verze/.test(slov0.info), slov0.info);
test('#401: tlačítko Zveřejnit slovník je, bez změn zhasnuté', slov0.tlacitko && slov0.zhasnute, slov0);
const slov1 = await page.evaluate(async ([k, t]) => {
  prekladNastav(k, 'en', t); nastPanel('slovnik');
  const b = document.getElementById('slovZverejnit');
  const nezv = (document.getElementById('slovNezverejneno') || {}).textContent || '';
  window.dotaz = (txt) => { window.__dlgTexty.push(String(txt)); return Promise.resolve('tabulka J. V. 12. 10.'); };
  const v = await onlineZverejniSlovnik();
  nastPanel('slovnik');
  return { zhasnute: b ? b.disabled : null, nezv, v, dotaz: window.__dlgTexty[window.__dlgTexty.length - 1] || '',
           info: (document.getElementById('slovOnlineInfo') || {}).textContent || '',
           nezvPo: (document.getElementById('slovNezverejneno') || {}).textContent || '' };
}, [HESLO401, ZNENI401]);
await dlgStub(page);
test('#401: po změně se tlačítko rozsvítí a panel hlásí 1 nezveřejněnou změnu', slov1.zhasnute === false && /\b1\b/.test(slov1.nezv), slov1);
test('#401: zveřejnění se ptá na poznámku a říká počet hesel', /Zveřejnit slovník překladů/.test(slov1.dotaz) && /1 hesel/.test(slov1.dotaz), slov1.dotaz);
const ulozeny401 = JSON.parse(pamet.get('program/slovnik') || 'null');
test('#401: na serveru vznikla verze 1 s autorem z relace a poznámkou', slov1.v === true && !!ulozeny401
  && ulozeny401.platny.verze === 1 && ulozeny401.platny.kdo === 'spravce@priklad.cz'
  && ulozeny401.platny.poznamka === 'tabulka J. V. 12. 10.', ulozeny401 && ulozeny401.platny);
test('#401: zveřejňují se jen odchylky od zabudovaného slovníku',
  !!ulozeny401 && Object.keys(ulozeny401.platny.hesla).length === 1 && ulozeny401.platny.hesla[HESLO401][0] === ZNENI401,
  ulozeny401 && Object.keys(ulozeny401.platny.hesla));
test('#401: panel ukazuje platnou verzi 1, kdo a že relace odpovídá', /verze 1/.test(slov1.info) && /spravce@priklad\.cz/.test(slov1.info)
  && /odpovídá platné verzi/.test(slov1.nezvPo), slov1);
const slov2 = await page.evaluate(async () => { const v = await onlineZverejniSlovnik('znovu'); return { v, hl: ONLINE_STAV.hlaska }; });
test('#401: totéž podruhé se nezveřejní (neliší se)', slov2.v === false && /neliší/.test(slov2.hl), slov2);
await page.evaluate(() => zavriNastaveni());
await page.reload();
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja && !!ONLINE_STAV.slovnik; } catch (e) { return false; } },
  null, { timeout: 8000 });
await dlgStub(page);
const slov3 = await page.evaluate((k) => ({ tr: tr(k, 'en'), zab: PREKLAD_ZABUDOVANY[k][0] }), HESLO401);
test('#401: po obnovení stránky se zveřejněný slovník položí sám (tr překládá zveřejněným zněním)',
  slov3.tr === ZNENI401 && slov3.zab === zabudovane401, slov3);

/* ---- 9) odhlášení → přihlašovací stránka; obchodník a jeho pohled ---- */
await page.evaluate(() => onlineOdhlas());
await page.waitForFunction(() => { try { return ONLINE_STAV.ja === null; } catch (e) { return false; } });
await page.waitForTimeout(300);
test('po odhlášení se vrátí přihlašovací stránka', await gateViditelna());
test('#401: odhlášení vrátí hesla zveřejněného slovníku na zabudované znění (bez obnovení stránky)',
  await page.evaluate(([k, z]) => tr(k, 'en') === z && ONLINE_STAV.slovnik === null, [HESLO401, zabudovane401]));

/* Obnovení stránky = čerstvý obchodník: v paměti aplikace zůstal po
 * administrátorovi jak nasazený ceník, tak ručně přepsaná firma, takže bez
 * reloadu by se testovalo něco, co u obchodníka na jeho počítači nikdy
 * nenastane. Po reloadu má aplikace zase jen vzorky ze sestavení a je vidět,
 * co pro něj online databáze opravdu udělá. */
await page.reload();
await page.waitForFunction(() => typeof window.render === 'function');
await page.waitForTimeout(400);
await dlgStub(page);
test('po odhlášení a obnovení stránky se aplikace zase zamkne', await gateViditelna());
test('čerstvá aplikace startuje s ukázkovou firmou',
  await page.evaluate(() => NAST.firma.ukazkove === true));
test('#401: po odhlášení a obnovení stránky platí zabudovaný slovník',
  await page.evaluate(([k, t]) => tr(k, 'en') !== t, [HESLO401, ZNENI401]));

await prihlas('obchodnik@priklad.cz', 'ObchodniHeslo1');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } });
await page.waitForTimeout(400);
await page.waitForFunction(() => { try { return !!ONLINE_STAV.slovnik; } catch (e) { return false; } }, null, { timeout: 8000 });
test('#401: obchodník po přihlášení překládá zveřejněným slovníkem',
  await page.evaluate(([k, t]) => tr(k, 'en') === t, [HESLO401, ZNENI401]));
test('#401: obchodník Zveřejnit slovník nedostane (zápis 403 a tlačítko není)', await page.evaluate(async () => {
  const v = await onlineZverejniSlovnik('pokus'); return v === false && /jen administrátor/.test(ONLINE_STAV.hlaska); }));
test('obchodník je přihlášený a roh to říká',
  (await roh()).includes('Zkušební Obchodník') && (await roh()).includes('Obchodník'));
test('obchodník NENÍ administrátor aplikace',
  await page.evaluate(() => NAST.jeAdmin === false));
/* Karty databáze se 21. 8. 2026 večer přestěhovaly z Přehledu cenových
 * nabídek do Nastavení → Databáze (zadání J. V.) — je to nastavení spojení,
 * ne nástroj obchodníka. Práva se tím nemění: složku vidí jen administrátor,
 * online databázi každý přihlášený. */
const stranka = await page.evaluate(() => {
  otevriNastaveni(); nastPanel('databaze');
  const el = document.getElementById('nastaveni-panel');
  const html = el ? el.innerHTML : '';
  zavriNastaveni();
  return html;
});
test('obchodník nevidí kartu složky _DB (mapování jen pro administrátora)',
  !stranka.includes('Databáze zakázek (složka)'));
test('obchodník kartu Online databáze vidí v Nastavení → Databáze a zálohy',
  stranka.includes('Online databáze (' + new URL(ADRESA).host + ')'));
/* Obnova databáze (7. 9. 2026): obchodník tlačítko vůbec nevidí — a kdyby
 * cestu zavolal ručně, odmítne ho server, ne jen obrazovka. */
test('obchodník v kartě Online databáze nemá tlačítko Obnovit ze zálohy…',
  !stranka.includes('Obnovit ze zálohy'));
test('a když cestu /api/obnova zavolá ručně, server ho odmítne (403)',
  await page.evaluate(() => fetch('/api/obnova', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nahled: true, rezim: 'doplnit', zdroj: { otisk: '2026-01-01' } }) }).then(r => r.status)) === 403);

/* Přesně to, co uživatel hlásil: „Přihlásil jsem se jako nový uživatel
 * (obchodník) a přesto to po mně chce připojit databázi." Lišta ukázkových
 * dat ho nesmí posílat pro složku, ke které se nikdy nedostane. Měří se na
 * vynuceném vzorku, protože po nasazení online dat lišta správně zhasne –
 * a na zhasnuté liště by test tiše prošel, aniž by cokoli ověřil. */
const listaObchodnika = await page.evaluate(() => {
  const zaloha = NAST.firma;
  NAST.firma = firmaDefault();          // jen na okamžik měření
  const html = ukazkoveLista();
  NAST.firma = zaloha;
  return html;
});
test('lišta obchodníka nenabízí připojení složky',
  !/Připojit složku|Připojit znovu složku/.test(listaObchodnika), listaObchodnika);
test('lišta obchodníka vůbec nemluví o složce _DB',
  !listaObchodnika.includes('_DB'), listaObchodnika);
test('lišta obchodníka ho posílá za administrátorem',
  /administrátor/i.test(listaObchodnika), listaObchodnika);

/* A druhá polovina téhož zadání: když už mu složku nenabízíme, musí data
 * dostat odjinud. Ceník i firemní údaje si aplikace stáhne z online databáze
 * sama, bez jediného kliknutí. */
await page.waitForFunction(() => { try { return NAST.firma.ukazkove === undefined; } catch (e) { return false; } },
  null, { timeout: 8000 });
test('obchodník dostal skutečné firemní údaje z online databáze',
  await page.evaluate(() => NAST.firma.nazev === 'Zkušební ocelárna s.r.o.' && NAST.firma.ico === '12345678'),
  await page.evaluate(() => NAST.firma.nazev));
test('obchodníkovi se nasadil i platný ceník z online databáze',
  await page.evaluate(() => ONLINE_STAV.cenikPouzit === true));
test('a červená lišta ukázkových dat mu zhasla',
  (await page.locator('#ukazkoveLista').innerHTML()).trim() === '',
  await page.locator('#ukazkoveLista').innerHTML());

/* Ruční přepis a složka mají mít přednost: online verze nesmí přepsat něco,
 * co si administrátor nastavil sám. Kontroluje se přímo pravidlo z onlineTik. */
test('online firma se nasazuje jen na vzorek, ne přes skutečné údaje',
  await page.evaluate(() => ONLINE_STAV.firmaPouzita === true));

/* ---- 10) změna vlastního hesla přes okno v rohu ---- */
await page.evaluate(() => otevriZmenaHesla());
await page.waitForTimeout(200);
await page.fill('#hesloStare', 'ObchodniHeslo1');
await page.fill('#hesloNove', 'ObchodniHeslo2');
await page.fill('#hesloNove2', 'ObchodniHeslo2');
await page.evaluate(() => onlineZmenHeslo());
await page.waitForTimeout(400);
test('změna vlastního hesla proběhla',
  await page.evaluate(() => ONLINE_STAV.hlaska.includes('Heslo je změněné')));
await page.evaluate(() => onlineOdhlas());
await page.waitForFunction(() => { try { return ONLINE_STAV.ja === null; } catch (e) { return false; } });
await prihlas('obchodnik@priklad.cz', 'ObchodniHeslo1');
test('staré heslo už neplatí', (await gate()).includes('Nesprávný e-mail nebo heslo'));
await prihlas('obchodnik@priklad.cz', 'ObchodniHeslo2');
await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } });
test('novým heslem se obchodník přihlásí', !(await gateViditelna()));

/* ---- 10b) seznam zákazníků (#162, 20. 8. 2026) ----
 * Databáze má jediný smysl: nepsat totéž podruhé. Sada projde celou cestu —
 * z hlavičky zakázky vznikne karta, karta se přenese do nové zakázky a rozdíl
 * se NABÍDNE, nikdy nezapíše potichu. */
/* Jede se pod účtem, který je zrovna přihlášený (obchodník) — schválně:
 * kartu zákazníka má zakládat obchodník u zákazníka, ne administrátor. */
console.log('\nseznam zákazníků');
await page.evaluate(() => {
  ZAK.objednatel = 'Zkušební ocelárna s.r.o.'; ZAK.ico = '12345679';
  ZAK.adresaObjednatele = 'Sídlištní 2, Zkušebín';
  ZAK.zastupci.smluvniJmeno = 'Ing. Petr Sedlák';
  ZAK.zastupci.smluvniPozice = 'jednatel';
  ZAK.zastupci.technickyEmail = 'technik@zkusebni.cz';
  zakaznikZeZakazkyUI();
});
test('karta se předvyplní z otevřené zakázky',
  await page.evaluate(() => !!ZAK_DB.otevreny && ZAK_DB.otevreny.nazev === 'Zkušební ocelárna s.r.o.'
    && ZAK_DB.otevreny.smluvniPozice === 'jednatel'));
await page.evaluate(() => zakaznikUloz());
await page.waitForFunction(() => { try { return ZAK_DB.seznam.length === 1; } catch (e) { return false; } },
  null, { timeout: 15000 });
test('karta se uložila na server a je v seznamu',
  await page.evaluate(() => ZAK_DB.seznam[0].nazev === 'Zkušební ocelárna s.r.o.'
    && ZAK_DB.seznam[0].ico === '12345679'));
test('server doplnil autora a čas úpravy',
  await page.evaluate(() => !!ZAK_DB.seznam[0].autor && !!ZAK_DB.seznam[0].upraven));
test('nová zakázka si kartu vyzvedne jedním kliknutím',
  await page.evaluate(() => {
    ZAK = novaZakazka(); syncVarianta();
    zakaznikDoZakazkyUI('12345679');
    return ZAK.objednatel === 'Zkušební ocelárna s.r.o.'
      && ZAK.zastupci.technickyEmail === 'technik@zkusebni.cz'
      && ZAK.zakaznikId === '12345679';
  }));
test('a co obchodník v zakázce přepíše, se do karty samo nevrátí',
  await page.evaluate(() => {
    ZAK.zastupci.technickyEmail = 'jiny@zkusebni.cz';
    return ZAK_DB.seznam[0].technickyEmail === 'technik@zkusebni.cz';
  }));
test('rozdíl se najde a NABÍDNE (potvrzuje ho člověk)',
  await page.evaluate(async () => {
    /* Od 2. 9. 2026 se ptá in-app modál (potvrd), ne nativní confirm. */
    let text = '';
    const puvodni = window.potvrd;
    window.potvrd = (t) => { text = String(t); return Promise.resolve(false); };
    await zakaznikNabidniAktualizaci();
    window.potvrd = puvodni;
    return /jiny@zkusebni/.test(text) && ZAK_DB.seznam[0].technickyEmail === 'technik@zkusebni.cz';
  }));
/* ZK2 #877: odpověď „Ne“ na tytéž rozdíly se pamatuje v zakázce — další uložení se neptá. */
test('ZK2: po „Ne“ se na tytéž rozdíly znovu neptá (odpověď v zakázce)',
  await page.evaluate(async () => {
    let n = 0;
    const puvodni = window.potvrd; window.potvrd = () => { n++; return Promise.resolve(true); };
    await zakaznikNabidniAktualizaci();
    window.potvrd = puvodni;
    return n === 0 && !!ZAK.zakaznikKartaOdpoved && ZAK.zakaznikKartaOdpoved.odpoved === 'ne'
      && ZAK_DB.seznam[0].technickyEmail === 'technik@zkusebni.cz';
  }));
test('po potvrzení se karta doplní',
  await page.evaluate(async () => {
    delete ZAK.zakaznikKartaOdpoved;   // ZK2: jiná zakázka / zapomenutá odpověď → zeptá se znovu
    const puvodni = window.potvrd; window.potvrd = () => Promise.resolve(true);
    await zakaznikNabidniAktualizaci();
    window.potvrd = puvodni;
    return ZAK_DB.seznam[0].technickyEmail === 'jiny@zkusebni.cz';
  }));
/* ---- výběr firmy našeptávačem vyplní IČO a kontakt (22. 8. 2026 večer) ---- */
test('výběr firmy z našeptávače vyplní do prázdné hlavičky IČO a sídlo; víc jmen → nabídka k výběru',
  await page.evaluate(() => {
    ZAK = novaZakazka(); syncVarianta(); prepniTab('kalk'); render();
    ZAK_DB.seznam[0].kontaktOsoba = 'Karel Kontakt';   // lokálně: dvě jména (smluvní Sedlák + kontakt)
    naseptavacZakVyber('Zkušební ocelárna s.r.o.', 'ock');
    const box = document.getElementById('naseptBoxZak_ock');
    return ZAK.objednatel === 'Zkušební ocelárna s.r.o.' && ZAK.ico === '12345679'
      && ZAK.adresaObjednatele === 'Sídlištní 2, Zkušebín' && ZAK.kontakt === ''
      && !!box && box.style.display !== 'none' && /Karel Kontakt/.test(box.innerHTML) && /Sedlák/.test(box.innerHTML);
  }));
test('kliknutí na jméno v nabídce vyplní kontaktní osobu a nabídku zavře',
  await page.evaluate(async () => {
    naseptavacZakKontaktVyber('Karel Kontakt', 'ock');
    await new Promise(r => setTimeout(r, 250));
    const box = document.getElementById('naseptBoxZak_ock');
    return ZAK.kontakt === 'Karel Kontakt' && (!box || box.style.display === 'none');
  }));
test('jediné jméno se vyplní rovnou; vyplněná pole hlavičky se nepřepisují',
  await page.evaluate(() => {
    ZAK_DB.seznam[0].kontaktOsoba = '';
    ZAK = novaZakazka(); syncVarianta(); ZAK.ico = '99999999'; render();
    naseptavacZakVyber('Zkušební ocelárna s.r.o.', 'ock');
    return ZAK.kontakt === 'Ing. Petr Sedlák' && ZAK.ico === '99999999' && ZAK.zakaznikId === '12345679';
  }));
test('firma jen z rejstříku (bez karty) vyplní jen název',
  await page.evaluate(() => {
    ZAK = novaZakazka(); syncVarianta(); render();
    naseptavacZakVyber('Neznámá firma bez karty', 'ock');
    return ZAK.objednatel === 'Neznámá firma bez karty' && ZAK.ico === '' && ZAK.kontakt === '';
  }));
test('hledání najde zákazníka podle IČO i názvu',
  await page.evaluate(() => zakazniciHledej(ZAK_DB.seznam, '1234567').length === 1
    && zakazniciHledej(ZAK_DB.seznam, 'ocelarna').length === 1));

/* ---- 10c) vynucené obnovení při nové verzi + nová zakázka z lišty zámku (8. 9. 2026) ---- */
const prekryv = await page.evaluate(() => {
  const moje = buildVerze();
  ONLINE_STAV.serverVerze = '99.9.9'; renderVerzePill();
  const ov = document.getElementById('verze-overlay');
  const stav = { zobrazen: !!ov && ov.style.display !== 'none',
    tlacitko: !!ov && /Obnovit stránku/.test(ov.innerHTML),
    veta: !!ov && /99\.9\.9/.test(ov.innerHTML) && new RegExp(moje.replace(/\./g, '\\.')).test(ov.innerHTML),
    nadVsim: !!ov && parseInt(getComputedStyle(ov).zIndex, 10) >= 300 };
  ONLINE_STAV.serverVerze = moje; renderVerzePill();
  stav.skryt = document.getElementById('verze-overlay').style.display === 'none';
  return stav;
});
test('rozdíl verzí položí přes aplikaci překryv s jediným tlačítkem Obnovit stránku',
  prekryv.zobrazen && prekryv.tlacitko && prekryv.veta && prekryv.nadVsim, prekryv);
test('shodná verze překryv zase schová', prekryv.skryt, prekryv);

/* Nová verze při rozpracované práci NEJDŘÍV uloží, teprve pak pustí obnovení
 * (9. 9. 2026, zadání J. V.: „ať se obchodníkovi nic neztratí"). */
{
  /* a) nic rozpracovaného → uložení se nespouští a tlačítko je hned živé */
  const bezZmen = await page.evaluate(() => {
    VERZE_ULOZ.stav = ''; VERZE_ULOZ.text = '';
    historieOznacUlozeno();                       // stav = uloženo, nic rozpracovaného
    ONLINE_STAV.serverVerze = '99.9.9'; renderVerzePill();
    return { duvod: verzeUlozDuvod() };
  });
  await page.waitForFunction(() => VERZE_ULOZ.stav !== '', { timeout: 5000 });
  const bezZmenPo = await page.evaluate(() => ({
    stav: VERZE_ULOZ.stav,
    tlacitkoZive: !document.querySelector('#verze-overlay button').disabled,
    text: (document.getElementById('verze-uloz-stav') || {}).textContent || '',
  }));
  test('bez rozpracovaných změn se neukládá a tlačítko je hned živé',
    bezZmen.duvod === 'nic rozpracovaného' && bezZmenPo.stav === 'neni-co' && bezZmenPo.tlacitkoZive,
    JSON.stringify([bezZmen, bezZmenPo]));

  /* b) rozpracovaná změna u přihlášeného na uložené zakázce → tiché uložení.
   * Zakázku si test založí a uloží SÁM: kterákoli z rejstříku může být
   * uzamčená (odeslaná nabídka), a pak by se ukládat nesmělo — test by pak
   * měřil zámek, ne ukládání. „Rozpracované" se nastavuje přímo v HIST,
   * protože autosave (onlineTik) by změnu mohl uložit dřív, než se na ni
   * stihneme zeptat, a výsledek by byl náhodný. */
  const pred = await page.evaluate(async () => {
    ONLINE_STAV.serverVerze = buildVerze(); renderVerzePill();      // překryv pryč
    VERZE_ULOZ.stav = ''; VERZE_ULOZ.text = '';
    ZAK = novaZakazka();
    ZAK.cislo = '2026 - OPR - CN - 0998'; ZAK.nazevAkce = 'Uložení před vynuceným obnovením';
    syncVarianta(); render();
    await onlineUloz();                                             // vlastní odemčená zakázka
    set('Z.nastupiste', (+Z.nastupiste || 2) + 1);                  // rozpracovaná změna
    HIST.ulozenoJako = '{"jiny":"stav"}';                           // = neuloženo, bez ohledu na autosave
    return { neulozeno: historieNeulozeno(), duvod: verzeUlozDuvod(),
             soubor: ONLINE_STAV.soubor, nastupiste: +Z.nastupiste };
  });
  await page.evaluate(() => { ONLINE_STAV.serverVerze = '99.9.9'; renderVerzePill(); });
  await page.waitForFunction(() => VERZE_ULOZ.stav === 'ulozeno' || VERZE_ULOZ.stav === 'chyba'
    || VERZE_ULOZ.stav === 'neni-co', { timeout: 15000 });
  const po = await page.evaluate(() => ({
    stav: VERZE_ULOZ.stav,
    text: (document.getElementById('verze-uloz-stav') || {}).textContent || '',
    tlacitkoZive: !document.querySelector('#verze-overlay button').disabled,
    porad: historieNeulozeno(),
  }));
  test('rozpracovaná změna se před vynuceným obnovením sama uloží',
    pred.neulozeno === true && pred.duvod === '' && po.stav === 'ulozeno',
    JSON.stringify([pred, po]));
  test('a překryv to řekne a teprve pak pustí obnovení',
    /uložená/i.test(po.text) && po.tlacitkoZive, JSON.stringify(po));
  /* Uložená verze na serveru musí nést tu změnu — jinak by „uloženo" lhalo. */
  const naServeru = await page.evaluate(async (s) => {
    const d = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(s));
    const v = d.zakazka.varianty.find(x => x.id === d.zakazka.aktivni) || d.zakazka.varianty[0];
    return v.data.ock.zadani.nastupiste;
  }, pred.soubor);
  test('a v databázi je opravdu ta rozpracovaná hodnota',
    naServeru === pred.nastupiste, JSON.stringify({ naServeru, cekano: pred.nastupiste }));
  await page.evaluate(() => { ONLINE_STAV.serverVerze = buildVerze(); renderVerzePill(); VERZE_ULOZ.stav = ''; });
}
const listaZamku = await page.evaluate(() => {
  ZAK = novaZakazka(); syncVarianta();
  zamkniVariantu(aktivniVarianta(ZAK), { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Harness' });
  render();
  const html = (document.getElementById('zamekLista') || {}).innerHTML || '';
  const nova = [...document.querySelectorAll('#zamekLista button')].find(b => /Založit novou zakázku/.test(b.textContent));
  const stav = { klon: /Klonovat a pokračovat/.test(html), nova: !!nova,
    poradi: html.indexOf('Klonovat a pokračovat') < html.indexOf('Založit novou zakázku'),
    ziva: nova ? getComputedStyle(nova).pointerEvents !== 'none' : false };
  ZAK = novaZakazka(); syncVarianta(); render();
  return stav;
});
test('lišta uzamčené varianty nabízí za Klonovat i Založit novou zakázku (živé tlačítko)',
  listaZamku.klon && listaZamku.nova && listaZamku.poradi && listaZamku.ziva, listaZamku);

/* ---- 10d) VÝSLEDEK NOVÉHO ZÁMKU OVĚŘÍ SERVER (nález B59 revize v22.9.9) ----
 * Server výsledek nově odeslané nabídky přepočítá a porovnání zapíše do zámku.
 * Node sady to zkoušejí nad modelem; tady jde o to, co Node nevidí: že výsledek,
 * který spočítá SKUTEČNÝ prohlížeč (zamekPoTisku z tiskového náhledu), server
 * po cestě přes síť a importZakazka uzná za shodný — plané „nesouhlasí" by
 * strašilo obchodníky u každé odeslané nabídky. A naopak: upravený klient
 * dostane varování a rozpor uvidí každý v liště zámku. */
{
  /* Ceník ze sestavení je v repozitáři vynulovaný — shoda 0 = 0 by nic
   * nedokázala. Smyšlený zkušební ceník (týž jako v Node sadách). */
  const ZKC = require('./src/zkusebni_cenik.js');
  const ceniky = { ock: ZKC.zkusebniCenik(), proj: ZKC.zkusebniCenikProj() };
  /* Od B112 (29. 9. 2026) uloží obchodník jen ceník, který administrátor
   * zveřejnil (nebo ten z uložené verze či jiné varianty). Zkušební ceník se
   * proto nejdřív zveřejní přímo serverovou funkcí pod administrátorem —
   * do té doby si ho harness podstrčil jen v prohlížeči obchodníka. */
  {
    const rA = await prihlaseni(new Request('http://x/api/prihlaseni', { method: 'POST',
      body: JSON.stringify({ email: 'spravce@priklad.cz', heslo: 'Zkusebni.Heslo.123' }) }));
    const cA = (rA.headers.get('set-cookie') || '').split(';')[0];
    const rp = await (await program(new Request('http://x/api/program', { method: 'POST', headers: { cookie: cA },
      body: JSON.stringify({ cenik: ceniky.ock, cenikProj: ceniky.proj, poznamka: 'B59 zkušební ceník (harness)' }) }))).json();
    test('B59: příprava — zkušební ceník zveřejněn administrátorem', rp.ok === true, JSON.stringify(rp).slice(0, 200));
  }
  const poctiva = await page.evaluate(async (ceniky) => {
    ZAK = novaZakazka(); ZAK.cislo = '2026 - OPR - CN - 0761'; ZAK.nazevAkce = 'B59 poctivá';
    aktivniVarianta(ZAK).data.cenik = ceniky.ock; aktivniVarianta(ZAK).data.proj.cenik = ceniky.proj;
    /* Rozměry šachty (B137, 12. 10. 2026): zámek se tu pořizuje přímo, mimo
     * tiskový dialog se zábranou „rozmery" — server nový zámek z nulových
     * rozměrů nové zakázky neuloží. Vyplní se, jako by je zadal obchodník. */
    Object.assign(aktivniVarianta(ZAK).data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 });
    syncVarianta(); render();
    await onlineUloz();
    zamekPoTisku('nabidkaTisk', aktivniVarianta(ZAK).id);
    /* Z1-4: tisk uložil sám — zámek je na serveru ještě před dalším ručním uložením. */
    const tiskUlozil = !!ONLINE_STAV.ukladaBeh;
    await (ONLINE_STAV.ukladaBeh || Promise.resolve());
    const dTisk = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(ONLINE_STAV.soubor));
    const zamekPoTiskuNaServeru = !!(dTisk.zakazka.varianty[0].zamek && dTisk.zakazka.varianty[0].zamek.zamceno);
    await onlineUloz();
    const d = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(ONLINE_STAV.soubor));
    const z = d.zakazka.varianty[0].zamek || {};
    return { overeni: z.overeni || null, klient: buildVerze(), hlaska: ONLINE_STAV.hlaska,
             typ: ONLINE_STAV.hlaskaTyp, castka: ((z.vysledek || {}).ock || {}).souhrn
               ? z.vysledek.ock.souhrn.zakladCena : null,
             /* P9.5: podmínky krycích listů zmrazené při odeslání, jak je server uložil */
             zmrazeno: ((d.zakazka.varianty[0].data || {}).kryci || {}).zmrazeno || null,
             zmrazenoProj: ((d.zakazka.varianty[0].data || {}).kryciProj || {}).zmrazeno || null,
             tiskUlozil, zamekPoTiskuNaServeru };
  }, ceniky);
  test('Z1-4: tisk nabídky zakázku hned uloží (zámek je na serveru bez dalšího uložení)',
    poctiva.tiskUlozil && poctiva.zamekPoTiskuNaServeru, JSON.stringify([poctiva.tiskUlozil, poctiva.zamekPoTiskuNaServeru]));
  test('P9.5: zamčení po tisku zmrazí podmínky krycího listu OCK i PROJ a server je uloží',
    !!(poctiva.zmrazeno && poctiva.zmrazeno.platnostNabidky && poctiva.zmrazenoProj && poctiva.zmrazenoProj.platnostNabidky),
    JSON.stringify([poctiva.zmrazeno && poctiva.zmrazeno.platnostNabidky, poctiva.zmrazenoProj && poctiva.zmrazenoProj.platnostNabidky]));
  test('B59: nabídka zamčená tiskem v prohlížeči má u serveru shodu',
    poctiva.overeni && poctiva.overeni.stav === 'shoda' && poctiva.overeni.rozdilu === 0,
    JSON.stringify(poctiva));
  test('B59: a zkouší se na nenulových číslech (smyšlený zkušební ceník)', poctiva.castka > 0, poctiva.castka);
  test('B59: razítko nese verzi stránky, která výsledek spočítala',
    poctiva.overeni && poctiva.overeni.klient === poctiva.klient && /^v\d/.test(poctiva.klient),
    JSON.stringify(poctiva.overeni));
  test('B59: poctivé uložení žádné varování nenese',
    poctiva.typ !== 'varovani' && !/Pozor/.test(poctiva.hlaska), poctiva.hlaska);

  const upraveny = await page.evaluate(async (ceniky) => {
    ZAK = novaZakazka(); ZAK.cislo = '2026 - OPR - CN - 0762'; ZAK.nazevAkce = 'B59 upravený klient';
    aktivniVarianta(ZAK).data.cenik = ceniky.ock; aktivniVarianta(ZAK).data.proj.cenik = ceniky.proj;
    Object.assign(aktivniVarianta(ZAK).data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 });   // B137
    syncVarianta(); render();
    await onlineUloz();
    /* Z1-4 (v22.10.5): tisk zakázku hned uloží (zamekPoTiskuUloz) — poctivý
     * zámek by tak byl na serveru dřív, než ho tenhle „upravený klient"
     * podvrhne, a podvrh by narazil na uložený zámek (409, zámek se liší).
     * Upravený klient okamžité uložení vynechá a pošle podvržený výsledek
     * hned v prvním zápisu nového zámku — tak, jak se B59 ověřuje. */
    const puvTiskUloz = window.zamekPoTiskuUloz;
    window.zamekPoTiskuUloz = () => false;
    try { zamekPoTisku('nabidkaTisk', aktivniVarianta(ZAK).id); } finally { window.zamekPoTiskuUloz = puvTiskUloz; }
    aktivniVarianta(ZAK).zamek.vysledek.ock.souhrn.zakladSDph += 1000;   // upravený klient
    /* RJ (#704-2, J. V. 22. 11. 2026): server nový zámek s rozporem ODMÍTNE (409,
     * kód zamekNesouhlasi) a prohlížeč ukáže dialog s radou Ctrl+F5 — dialog se
     * tu zachytí (jinak by modál zastavil harness). */
    const puvHlaska = window.hlaska; const dialogy = [];
    window.hlaska = (t, o) => { dialogy.push({ nadpis: (o && o.nadpis) || '', text: String(t) }); return Promise.resolve(); };
    let vysl;
    try { vysl = await onlineUloz(); } finally { window.hlaska = puvHlaska; }
    const po = { vysl, hlaska: ONLINE_STAV.hlaska, typ: ONLINE_STAV.hlaskaTyp, soubor: ONLINE_STAV.soubor, dialogy };
    const d = await onlineApi('/api/zakazky?soubor=' + encodeURIComponent(po.soubor));
    po.naServeruZamceno = !!(d.zakazka.varianty[0].zamek && d.zakazka.varianty[0].zamek.zamceno);
    /* B130: lišta zámku se zmrazeným výsledkem — na poctivé zakázce 0761.
     * V okně zůstal neuložený zámek 0762 (server ho odmítl) — dialog „Otevřít
     * jinou zakázku“ dostane „Zahodit změny“, jako po „obnovte stránku“. */
    const puvVolba = window.volba; window.volba = () => Promise.resolve('zahodit');
    try { await onlineOtevri('2026-OPR-CN-0761.json'); } finally { window.volba = puvVolba; }
    po.lista = (document.getElementById('zamekLista') || {}).textContent || '';
    return po;
  }, ceniky);
  test('B59 + RJ #704-2: upravený klient se NEULOŽÍ (409) a hláška říká, že čísla nesouhlasí',
    upraveny.vysl === false && upraveny.typ === 'varovani' && /nesouhlasí/.test(upraveny.hlaska) && /0762/.test(upraveny.hlaska)
      && /Ctrl\+F5/.test(upraveny.hlaska), JSON.stringify(upraveny));
  test('RJ #704-2: dialog „obnovte stránku (Ctrl+F5)“ se ukáže právě jednou',
    upraveny.dialogy.length === 1 && /Ctrl\+F5/.test(upraveny.dialogy[0].nadpis) && /vytiskněte znovu/.test(upraveny.dialogy[0].text), JSON.stringify(upraveny.dialogy));
  test('RJ #704-2: na serveru varianta zůstala nezamčená', upraveny.naServeruZamceno === false);
  test('B130: zámek se zmrazeným výsledkem „přepočteno dnes" netvrdí',
    upraveny.lista.length > 0 && !/nejsou u zámku zmrazené/.test(upraveny.lista), upraveny.lista);
  /* Zámek s razítkem „nesouhlasi“ uložený před RJ (nebo z obnovy) lišta dál hlásí. */
  { const klic = 'zakazky/z/2026-OPR-CN-0761.json'; const raw = JSON.parse(pamet.get(klic));
    raw.varianty[0].zamek.overeni = { stav: 'nesouhlasi', rozdilu: 1, cesty: ['ock.souhrn.zakladSDph'], kdy: raw.varianty[0].zamek.kdy, server: 'starsi', klient: 'v-starsi' };
    pamet.set(klic, JSON.stringify(raw)); }
  const lista2 = await page.evaluate(async () => { await onlineOtevri('2026-OPR-CN-0761.json');
    return (document.getElementById('zamekLista') || {}).textContent || ''; });
  test('B59: zámek „nesouhlasi“ (stav před RJ) po otevření ze serveru ukazuje rozpor v liště',
    /nesouhlasí s výpočtem serveru/.test(lista2), lista2);
  await page.evaluate(() => { if (typeof zamekCteniVypni === 'function') zamekCteniVypni();
    ZAK = novaZakazka(); syncVarianta(); render(); });
}

/* ---- 10e) JEDNO ČÍSLO VARIANTY — ČÍSLO Z PAPÍRU (#320) ----
 * Zakázka uložená před #320: druhá varianta odešla zákazníkovi jako …0763.2
 * (dokumenty číslovaly podle pořadí), ale v zámku a v liště stála jako
 * …0763.1. Uloží se do databáze PŘÍMO (bez serverového importu, jako by
 * ležela z dřívějška) a otevře se ve skutečném klientu: lišta zámku i číslo
 * pro dokument musí ukázat číslo z papíru. */
{
  const zamekStary = { zamceno: true, kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka',
    popis: 'Cenová nabídka OCK (Word)', kdo: 'Harness', cislo: '2026 - OPR - CN - 0763.1', otisk: null,
    tisky: [{ kdy: '2026-09-18T08:00:00.000Z', typ: 'nabidka' }] };
  const stara = await page.evaluate((zamek) => {
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0763'; z.nazevAkce = '#320 stará zakázka';
    delete z.priponySchema;
    const v2 = JSON.parse(JSON.stringify(z.varianty[0]));
    v2.id = 'v320-2'; v2.nazev = 'Varianta 2'; v2.ridici = false; v2.pripona = 1; v2.zamek = zamek;
    z.varianty[0].pripona = 0; z.varianty.push(v2); z.aktivni = v2.id;
    return JSON.parse(JSON.stringify(z));
  }, zamekStary);
  pamet.set('zakazky/z/2026-OPR-CN-0763.json', JSON.stringify(stara));
  const po = await page.evaluate(async () => {
    /* Otevřená je čerstvá prázdná zakázka — dotaz na neuložené změny se
     * odpoví „zahodit" (skutečný modál by harness zastavil). */
    window.volba = () => Promise.resolve('zahodit');
    try { await onlineOtevri('2026-OPR-CN-0763.json'); } finally { delete window.volba; }
    const v = ZAK.varianty.find(x => x.id === 'v320-2');
    const ob = document.getElementById('obnovaLista');
    return { lista: (document.getElementById('zamekLista') || {}).textContent || '',
             zluta: !!ob && ob.classList.contains('zobraz'), cteni: zamekCteniJe(),
             role: (ONLINE_STAV.ja || {}).role, pravo: smiZobrazit('zamek.odemknout'),
             dokument: cisloSVariantou(ZAK, v), cislo: variantaCislo(ZAK, v),
             zamekCislo: v.zamek && v.zamek.cislo, pripony: ZAK.varianty.map(x => x.pripona) };
  });
  test('#320: stará zakázka se v klientu přečísluje podle papíru (0, 2)',
    po.pripony.join(',') === '0,2', JSON.stringify(po));
  test('#320: dokument i číslo varianty nesou číslo z papíru (.2)',
    po.dokument === '2026 - OPR - CN - 0763.2' && po.cislo === po.dokument, JSON.stringify(po));
  test('#320: lišta zámku ukazuje číslo z papíru, ne starou příponu ze zámku',
    /0763\.2/.test(po.lista) && !/0763\.1/.test(po.lista), po.lista);
  test('#320: zámek sám zůstal, jak byl pořízen', po.zamekCislo === '2026 - OPR - CN - 0763.1', po.zamekCislo);
  /* B130 (audit 6. 10. 2026): zámek bez zmrazeného výsledku (odešel před
   * 15. 9. 2026) — částky počítá dnešní jádro a lišta to říká nahlas. */
  test('B130: lišta zámku bez zmrazeného výsledku řekne, že částky jsou přepočtené dnes',
    /nejsou u zámku zmrazené/.test(po.lista) && /přepočtené dnes/.test(po.lista), po.lista);
  /* #404 (J. V. 13. 10. 2026): odeslaná nabídka otevřená z databáze — žádná
   * žlutá lišta, jen jednořádková informace; modrý pruh „Odemknout
   * k úpravám" právě tehdy, když má role právo zamek.odemknout. */
  test('#404: otevřená odeslaná nabídka je jen ke čtení a žlutou lištu nemá', po.cteni && !po.zluta, JSON.stringify(po));
  test('#404: lišta odeslané nabídky je jednořádková („Odeslaná nabídka … — needituje se")',
    /Odeslaná nabídka/.test(po.lista) && /needituje se/.test(po.lista) && !/Pokračujte klonem/.test(po.lista), po.lista);
  test('#404: modrý pruh Odemknout k úpravám jen s právem zamek.odemknout (role ' + po.role + ')',
    /Odemknout k úpravám/.test(po.lista) === po.pravo, JSON.stringify({ role: po.role, pravo: po.pravo }));
  await page.evaluate(() => { if (typeof zamekCteniVypni === 'function') zamekCteniVypni();
    ZAK = novaZakazka(); syncVarianta(); render(); });
}

/* ---- 10f) TISK Z NABÍDKY OTEVŘENÉ JEN KE ČTENÍ (P2 / K13-N54) ----
 * Test 13. kola: Word ze zakázky otevřené jen ke čtení zamkl variantu JEN
 * v prohlížeči, uložení se odmítlo a na serveru zámek nebyl. Teď se před
 * dokumentem, který zamyká, aplikace zeptá: Zrušit = dokument nevznikne
 * a nic se nezamkne; Odemknout = dokument vznikne a zámek se uloží. */
{
  /* Zakázka jako z aplikace se zveřejněným ceníkem a vyplněnou šachtou:
   * nový zámek obchodníka z ceníku bez cen nebo za 0 Kč server odmítne
   * (#395 V3, zrcadlo zábran ukazkovyCenik a cenaNula, které tu harness
   * vypíná). */
  const platny = () => { const db = JSON.parse(pamet.get('program/db') || '{}');
    return db.platny ? { cenik: db.platny.cenik || null, cenikProj: db.platny.cenikProj || null } : {}; };
  const otevriCteni = async (cislo) => page.evaluate(async ([cislo, pl]) => {
    ZAK = novaZakazka(); ZAK.cislo = cislo; ZAK.nazevAkce = 'P2 tisk jen ke čtení';
    const d = ZAK.varianty[0].data;
    if (pl.cenik) Object.assign(d.cenik, JSON.parse(JSON.stringify(pl.cenik)));
    /* #354: ceník prohlížeče je starší verze zveřejněná přes UI (migrovaná,
     * s buňkami můstků); platná verze serveru je zapsaná přímo bez nich.
     * Buňka, kterou platná verze nemá, dostane nulu jako při importu
     * (cenikDoplnKlice) — jinak by ceník varianty byl směsí dvou verzí. */
    if (pl.cenik) ['mustekRefSirkaMm', 'mustekMontazHodKc', 'mustekMontazZakladHod', 'mustekMontazBmHod', 'mustekMontazMinHod']
      .forEach(k => { if (!(k in pl.cenik)) d.cenik[k] = 0; });
    if (pl.cenikProj) Object.assign(d.proj.cenik, JSON.parse(JSON.stringify(pl.cenikProj)));
    Object.assign(d.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
    syncVarianta(); render();
    await onlineUloz();
    const soubor = ONLINE_STAV.soubor;
    window.volba = () => Promise.resolve('zahodit');
    try { await onlineOtevri(soubor); } finally { delete window.volba; }
    /* Prohlížeč harnessu zveřejněný ceník nenačetl a otevřená varianta se
     * přepočítala jeho (nulovým) — vrátit ceník, se kterým se uložila. */
    const d2 = ZAK.varianty[0].data;
    if (pl.cenik) Object.assign(d2.cenik, JSON.parse(JSON.stringify(pl.cenik)));
    if (pl.cenik) ['mustekRefSirkaMm', 'mustekMontazHodKc', 'mustekMontazZakladHod', 'mustekMontazBmHod', 'mustekMontazMinHod']
      .forEach(k => { if (!(k in pl.cenik)) d2.cenik[k] = 0; });   // #354, viz výš
    if (pl.cenikProj) Object.assign(d2.proj.cenik, JSON.parse(JSON.stringify(pl.cenikProj)));
    return { soubor, cteni: zamekCteniJe() };
  }, [cislo, platny()]);
  const zamekNaServeru = (soubor) => {
    const z = JSON.parse(pamet.get('zakazky/z/' + soubor) || '{}');
    return !!(z.varianty && z.varianty[0] && z.varianty[0].zamek && z.varianty[0].zamek.zamceno);
  };
  const pripravStuby = (odpoved) => page.evaluate((odpoved) => {
    window.__p2 = { okna: 0, dokumenty: 0, dialog: '' };
    /* Zábrany dokumentů (#377) tu nejsou předmětem — platný ceník serveru je
     * v tomhle místě harnessu nulový (zábrana „cenaNula"). Brána se vypne,
     * zkouší se jen dotaz „Odemknout a tisknout"; zábrany hlídá
     * overit_zabrany_dokumenty.mjs. */
    window.__zabPuv = window.__zabPuv || window.dokumentZabrana;
    window.dokumentZabrana = () => '';
    window.potvrd = (t) => { window.__p2.dialog = String(t); return Promise.resolve(odpoved); };
    window.__oknoPuv = window.__oknoPuv || window.oknoNahledu;
    window.oknoNahledu = () => { window.__p2.okna++; return null; };
    window.__dokPuv = window.__dokPuv || window.dokumentVygeneruj;
    window.dokumentVygeneruj = () => { window.__p2.dokumenty++;
      return Promise.resolve({ blob: new Blob(['x']), nazevSouboru: 'P2_harness' }); };
    SABLONA_DOCX = { nazev: 'harness.docx', data: new ArrayBuffer(8) };
  }, odpoved);
  const stav = () => page.evaluate(() => ({ p2: window.__p2, cteni: zamekCteniJe(),
    zamceno: variantaUzamcena(aktivniVarianta(ZAK)) }));

  /* Zrušit — náhled k tisku i Word. */
  const a = await otevriCteni('2026 - OPR - CN - 0764');
  test('P2: zakázka je otevřená jen ke čtení', a.cteni === true, a);
  await pripravStuby(false);
  await page.evaluate(async () => { await nabidkaOckDokument(); await nabidkaWordGeneruj(null); });
  const poZrus = await stav();
  test('P2: před tiskem se aplikace zeptá (Odemknout a tisknout / Zrušit)',
    /Tisk odešle nabídku a uzamkne variantu/.test(poZrus.p2.dialog), poZrus.p2.dialog);
  test('P2: Zrušit — náhled k tisku se neotevře a Word nevznikne',
    poZrus.p2.okna === 0 && poZrus.p2.dokumenty === 0, JSON.stringify(poZrus));
  test('P2: Zrušit — varianta zůstala nezamčená a zakázka jen ke čtení',
    !poZrus.zamceno && poZrus.cteni, JSON.stringify(poZrus));

  /* Odemknout — Word vznikne, zámek se uloží na server. */
  await pripravStuby(true);
  await page.evaluate(async () => { await nabidkaWordGeneruj(null); });
  await page.waitForTimeout(100);
  const poOdem = await stav();
  test('P2: Odemknout — zakázka je odemčená a Word vznikl',
    !poOdem.cteni && poOdem.p2.dokumenty === 1, JSON.stringify(poOdem));
  test('P2: Odemknout — varianta je zamčená jako odeslaná', poOdem.zamceno, JSON.stringify(poOdem));
  await page.evaluate(async () => { await onlineUloz(); });
  test('P2: po uložení (jako autosave) je zámek na serveru', zamekNaServeru(a.soubor), a.soubor);

  /* Náhled k tisku s odemknutím: okno se otevře až po odpovědi. */
  const b = await otevriCteni('2026 - OPR - CN - 0765');
  await pripravStuby(true);
  await page.evaluate(async () => { await nabidkaOckDokument(); });
  const poNahled = await stav();
  test('P2: náhled k tisku se po odemknutí otevře (okno až po dialogu)',
    poNahled.p2.okna === 1 && !poNahled.cteni, JSON.stringify(poNahled));
  test('P2: bez tisku z náhledu se nic nezamklo ani neuložilo', !poNahled.zamceno && !zamekNaServeru(b.soubor));

  /* Dotisk už zamčené varianty v režimu čtení se neptá. */
  await page.evaluate(async (soubor) => {
    window.volba = () => Promise.resolve('zahodit');
    try { await onlineOtevri(soubor); } finally { delete window.volba; }
  }, a.soubor);
  await pripravStuby(false);
  await page.evaluate(async () => { await nabidkaWordGeneruj(null); });
  const dotisk = await stav();
  test('P2: dotisk odeslané nabídky v režimu čtení se neptá a Word vznikne',
    dotisk.p2.dialog === '' && dotisk.p2.dokumenty === 1 && dotisk.cteni, JSON.stringify(dotisk));

  await page.evaluate(() => {
    window.oknoNahledu = window.__oknoPuv; window.dokumentVygeneruj = window.__dokPuv; if (window.__zabPuv) window.dokumentZabrana = window.__zabPuv;
    SABLONA_DOCX = null;
    if (typeof zamekCteniVypni === 'function') zamekCteniVypni();
    ZAK = novaZakazka(); syncVarianta(); render();
  });
  await dlgStub(page);
}

/* ---- 10f) #404: ODEMKNOUT ODESLANOU NABÍDKU — MODRÝ PRUH JEN SPRÁVCI ----
 * Rozhodnutí J. V. 13. 10. 2026. Obchodník u odeslané nabídky modrý pruh
 * nevidí a ani obejitím tlačítka ji neodemkne (server, B3); administrátor
 * ji modrým pruhem odemkne a odemčení se uloží na server. Jede se nad
 * odeslanou nabídkou z bloku P2 (…0764). */
{
  const klic = [...pamet.keys()].find(k => /^zakazky\/z\/.*0764/.test(k));
  const soubor = klic ? klic.replace(/^zakazky\/z\//, '') : '';
  const zamcenoNaServeru = () => {
    const z = JSON.parse(pamet.get(klic) || '{}');
    const v = (z.varianty || []).find(x => x.id === z.aktivni) || (z.varianty || [])[0];
    return !!(v && v.zamek && v.zamek.zamceno);
  };
  test('#404: odeslaná nabídka z P2 je na serveru zamčená', !!klic && zamcenoNaServeru(), soubor);
  const obch = await page.evaluate(async (soubor) => {
    window.volba = () => Promise.resolve('zahodit');
    try { await onlineOtevri(soubor); } finally { delete window.volba; }
    const ob = document.getElementById('obnovaLista');
    const r = { role: ONLINE_STAV.ja.role, cteni: zamekCteniJe(),
      zluta: ob.classList.contains('zobraz'),
      modra: /Odemknout k úpravám/.test(document.getElementById('zamekLista').textContent) };
    /* Obejití tlačítka: odemknout v prohlížeči a uložit — server musí odmítnout. */
    const v = aktivniVarianta(ZAK);
    odemkniVariantu(v, { jeAdmin: true, duvod: 'pokus obchodníka', kdo: 'harness' });
    zamekCteniVypni();
    r.ulozeno = await onlineUloz();
    return r;
  }, soubor);
  test('#404: obchodník u odeslané nabídky nemá žlutou lištu ani modrý pruh',
    obch.role === 'Obchodník' && obch.cteni && !obch.zluta && !obch.modra, JSON.stringify(obch));
  test('#404: obejitím tlačítka obchodník odeslanou nabídku na serveru neodemkne (B3)',
    obch.ulozeno !== true && zamcenoNaServeru(), JSON.stringify(obch));

  await page.evaluate(() => { zamekCteniVypni(); ZAK = novaZakazka(); syncVarianta(); render(); onlineOdhlas(); });
  await page.waitForFunction(() => { try { return ONLINE_STAV.ja === null; } catch (e) { return false; } });
  await prihlas('spravce@priklad.cz', 'Zkusebni.Heslo.123');
  await page.waitForFunction(() => { try { return !!ONLINE_STAV.ja; } catch (e) { return false; } });
  await page.waitForTimeout(400);
  await dlgStub(page);
  const adm = await page.evaluate(async (soubor) => {
    window.volba = () => Promise.resolve('zahodit');
    window.dotaz = () => Promise.resolve('oprava překlepu (harness #404)');
    try { await onlineOtevri(soubor); } finally { delete window.volba; }
    const r = { role: ONLINE_STAV.ja.role, cteni: zamekCteniJe(),
      zluta: document.getElementById('obnovaLista').classList.contains('zobraz') };
    const b = [...document.querySelectorAll('#zamekLista button')].find(x => /Odemknout k úpravám/.test(x.textContent));
    r.modra = !!b;
    if (b) { b.click(); await new Promise(res => setTimeout(res, 100)); }
    r.poKliku = { cteni: zamekCteniJe(), zamcena: variantaUzamcena(aktivniVarianta(ZAK)) };
    r.ulozeno = await onlineUloz();
    return r;
  }, soubor);
  test('#404: administrátor vidí u odeslané nabídky modrý pruh (žlutou lištu ne)',
    adm.role === 'Administrátor' && adm.modra && !adm.zluta, JSON.stringify(adm));
  test('#404: modrý pruh odemkne nabídku i okno', !adm.poKliku.cteni && !adm.poKliku.zamcena, JSON.stringify(adm));
  test('#404: odemčení správcem server přijme a uloží', adm.ulozeno === true && !zamcenoNaServeru(), JSON.stringify(adm));
  await page.evaluate(() => { if (typeof zamekCteniVypni === 'function') zamekCteniVypni();
    ZAK = novaZakazka(); syncVarianta(); render(); });
  await dlgStub(page);
}

/* ---- 11) čistá konzole ---- */
test('za celý průchod nevznikla nečekaná chyba v konzoli', chyby.length === 0, chyby);

await prohlizec.close();
server.close();
console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
