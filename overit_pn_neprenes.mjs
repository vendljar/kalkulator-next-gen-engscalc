/* PN2 #870 — „PIPEDRIVE – NEPŘENESENO“ V PROHLÍŽEČI (skutečné serverové funkce,
 * simulátor Pipedrive; nic neodchází ven).
 *
 *   A. obchodník: první tisk CN bez dealu → dialog O5 v DOM; uložení zámku počká
 *      na odpověď; „Zakázka deal mít nebude“ = jen stopa, „Deal doplním později“ =
 *      záznam PN + zrcadlo; dotisk se už neptá;
 *   B. obchodník: tlačítko v liště s počtem, panel se svým záznamem, bez Dohrát/Zrušit;
 *   C. výpadek simulátoru při zápisu odeslání → informační okno „Nabídka je
 *      vytištěná a platí. Do Pipedrive se nepřenesla.“ s důvodem a PN-n,
 *      [Rozumím] [Zkusit zápis teď];
 *   D. „Nezapisovat do Pipedrive“ v kartě → stopa na serveru, záznam ne;
 *   E. vedoucí: vidí i cizí, XSS v čísle zakázky se neprovede, Zrušit s důvodem;
 *   F. administrátor: čip „Pipedrive – nepřeneseno“ v Připomínkách oddělený od
 *      „Nové“; značka v Přehledu; Dohrát → dnešní náhled → zápis → server
 *      záznam uzavře (dohrán).
 *
 *   NODE_PATH=$(npm root -g) node overit_pn_neprenes.mjs
 * Pojistka: před PN2 harness padá (žádný dialog O5, okno ani seznam v sestavení). */
process.env.TAJEMSTVI_RELACE = 'zkusebni-tajemstvi-jen-pro-harness';
process.env.ADMIN_INIT_HESLO = 'Zkusebni.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_ZAPIS', 'PIPEDRIVE_FAZE_PRODANO',
  'PIPEDRIVE_FAZE_ODESLANO', 'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
const KLIC = 'kng-test-webhook-klic-0123456789abcdefghijklmnop';
process.env.PIPEDRIVE_WEBHOOK_KLIC = KLIC;
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import { createRequire } from 'module';
import { createServer } from 'http';
import { readFileSync } from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_pn_neprenes.mjs'); process.exit(2); }
const { casLimit } = require('./nastroje/harness_cekani.js');

const sitVen = globalThis.fetch;
globalThis.fetch = async (url) => { throw new Error('síť je v harnessu zakázaná: ' + url); };
(await import('./netlify/lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });
const puvodniLog = console.log;
console.log = (...a) => { const t = a.join(' '); if (!/^(pd_|pripominky|zakazky|PIPEDRIVE)/.test(t)) puvodniLog(...a); };

const FUNKCE = {};
for (const [cesta, soubor] of Object.entries({
  '/api/zdravi': 'zdravi', '/api/funkce': 'funkce', '/api/ja': 'ja', '/api/prihlaseni': 'prihlaseni', '/api/odhlaseni': 'odhlaseni',
  '/api/uzivatele': 'uzivatele', '/api/program': 'program', '/api/zakazky': 'zakazky', '/api/firma': 'firma', '/api/zobrazeni': 'zobrazeni',
  '/api/popisy': 'popisy', '/api/zakaznici': 'zakaznici', '/api/sablony': 'sablony', '/api/analytika': 'analytika', '/api/slovnik': 'slovnik',
  '/api/controlling': 'controlling', '/api/zaloha_vynuceno': 'zaloha_vynuceno', '/api/zaloha': 'zaloha', '/api/pripominky': 'pripominky',
  '/api/pd/stav': 'pd_stav', '/api/pd/odeslani': 'pd_odeslani', '/api/pd/neprenes': 'pd_neprenes', '/api/pd/vazba': 'pd_vazba',
  '/api/pd/prodej': 'pd_prodej', '/api/pd/organizace': 'pd_organizace', '/api/pd/webhook': 'pd_webhook', '/api/schvalovani': 'schvalovani',
})) FUNKCE[cesta] = (await import('./netlify/functions/' + soubor + '.mjs')).default;
const { aktivitaDobehni, ADMIN_EMAIL } = await import('./netlify/lib/sdilene.mjs');
const SIM = await import('./netlify/lib/pipedrive_simulator.mjs');
const { jadro } = await import('./netlify/lib/jadro.mjs');
const { JEKLY } = await jadro();
const zk = require('./src/zakazka.js');
const zam = require('./src/zamek.js');
const ZC = require('./src/zkusebni_cenik.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; puvodniLog('OK  ' + n); }
  else { fail++; puvodniLog('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };
const kopie = (x) => JSON.parse(JSON.stringify(x));
const volej = async (cesta, telo, cookie, metoda) => {
  const init = { method: metoda || (telo ? 'POST' : 'GET'), headers: cookie ? { cookie } : {} };
  if (telo) { init.body = JSON.stringify(telo); init.headers['content-type'] = 'application/json'; }
  const r = await FUNKCE[cesta](new Request('http://x' + cesta, init));
  await aktivitaDobehni();
  return r;
};
const login = async (e, h) => ((await volej('/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zaznamy = (soubor) => (((zakazka(soubor) || {}).pdNeprenes || {}).zaznamy || []);
const stopy = (soubor) => (((zakazka(soubor) || {}).pdNeprenes || {}).stopy || []);
const D = () => SIM.pdSimStav().data;

/* ---------- příprava na serveru ---------- */
SIM.pdSimReset();
const U = D().uzivatele;
const PETRA = U[1].email, VEDOUCI = 'vedouci870@priklad.cz', HESLO = 'Heslo12345x';
const cA = await login(ADMIN_EMAIL, 'Zkusebni.Heslo.123');
await volej('/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'pn870' }, cA);
for (const [email, jmeno, role] of [[PETRA, 'Petra Ukázková', 'Obchodník'], [VEDOUCI, 'Věra Vedoucí', 'Vedoucí']]) {
  const x = await (await volej('/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: HESLO }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, HESLO);
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DEN = zam.zamekDenPraha();
let cisloRucni = 8700;
/* Zakázka bez dealu — uložená, NEzamčená (zamkne ji prohlížeč tiskem). */
async function bezDealu() {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (cisloRucni++); z.nazevAkce = 'PN2 bez dealu';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = Object.assign(v.data.cenik, kopie(platny().cenik));
  v.data.proj.cenik = Object.assign(v.data.proj.cenik, kopie(platny().cenikProj));
  const r = await (await volej('/api/zakazky', { zakazka: z }, cP)).json();
  if (!r.ok) throw new Error('bez dealu ' + JSON.stringify(r));
  return r.soubor;
}
/* Zakázka s dealem, zamčená cenovou nabídkou na serveru (jako po tisku). */
const pouzite = [];
async function sDealem() {
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && d.owner_id === U[1].id
    && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id))
    || Object.assign(D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && !pouzite.includes(d.id)
      && !/^(OVP-CN|OPR)/.test(d.title)) || {}, { owner_id: U[1].id, user_id: U[1].id });
  if (!/^CN-\d+ /.test(deal.title)) deal.title = 'CN-' + (870 + pouzite.length) + ' ' + deal.title.replace(/^\S*\s*/, '');
  pouzite.push(deal.id); deal.stage_id = 22;
  const wr = await FUNKCE['/api/pd/webhook'](new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: deal.id }) }));
  const wj = await wr.json();
  if (!wj.ok) throw new Error('webhook ' + JSON.stringify(wj));
  const g = zakazka(wj.soubor);
  globalThis.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.importZakazka(kopie(g));
  delete globalThis.cenikDnesniProVariantu;
  delete z.pdCerstva;
  z.autor = PETRA;
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.kryci = { hodnoty: { jmenoPrijmeni: 'Zkušební Kontakt' } };
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Test PN2', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pn870'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN });
  const r = await (await volej('/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení s dealem ' + JSON.stringify(r));
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  return wj.soubor;
}
const B1 = await bezDealu(), B2 = await bezDealu();
const C1 = await sDealem(), C2 = await sDealem();

/* ---------- prohlížeč ---------- */
const html = readFileSync(path.resolve('dist/kalkulacka.html'));
const server = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(html); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ADRESA = 'http://127.0.0.1:' + server.address().port;
const prohlizec = await chromium.launch({ args: ['--no-sandbox'], timeout: casLimit(12) });
const ctx = await prohlizec.newContext({ viewport: { width: 1440, height: 950 } });
const page = await ctx.newPage();
page.setDefaultTimeout(casLimit(4));
const { hlidejHarness } = require('./nastroje/harness_hlidac.js');
hlidejHarness({ page, uklid: async () => { await prohlizec.close(); server.close(); } });
const chyby = [];
page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/status of (401|403|400|404|409|429|502|503|504)/.test(t)) chyby.push('console: ' + t); });
page.on('pageerror', e => chyby.push('pageerror: ' + e.message));
page.on('dialog', d => d.dismiss());
let cookieJar = '';
let drzetZakazky = null;   // A: zachytí uložení zakázky (kontrola, že zámek čeká na volbu)
const ulozeniZakazky = [];
await page.route('**/api/**', async route => {
  const r = route.request();
  const url = new URL(r.url());
  const fn = FUNKCE[url.pathname];
  if (!fn) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"ok":false,"chyba":"není v harnessu"}' });
  if (url.pathname === '/api/zakazky' && r.method() === 'POST') { ulozeniZakazky.push(JSON.parse(r.postData() || '{}')); if (drzetZakazky) await drzetZakazky; }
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
  await page.waitForFunction((e) => { try { return ONLINE_STAV.ja && ONLINE_STAV.ja.email === e && PN_UI.nacteno; } catch (x) { return false; } }, email);
  await page.waitForTimeout(400);
};
const odhlas = async () => {
  await page.evaluate(() => { const o = document.getElementById('nastaveni-overlay'); if (o) o.style.display = 'none'; if (typeof pnUiPanelZavri === 'function') pnUiPanelZavri(); });
  await page.evaluate(() => onlineOdhlas());
  await page.waitForTimeout(400);
};
const otevri = async (soubor) => {
  await page.evaluate(s => { window.__otevreno = onlineOtevri(s); }, soubor);
  const hotovo = await page.waitForFunction(s => ONLINE_STAV.soubor === s && !ONLINE_STAV.pracuje, soubor).then(() => true, () => false);
  if (!hotovo) puvodniLog('  (otevření ' + soubor + ' nedoběhlo; dialog: ' + JSON.stringify(await dialogText()).slice(0, 300) + ')');
  await page.waitForTimeout(300);
  /* Zakázka uložená serverem s ceníkem z programu — dialog přepočtu na dnešní ceník (není předmětem PN2). */
  if (await klikniDialog('Počítat s dnešním ceníkem')) await page.waitForTimeout(300);
  await page.waitForTimeout(200);
};
const dialogText = () => page.evaluate(() => { const d = document.querySelector('#dlg'); return d ? d.innerText : ''; });
const tlacitkaDialogu = () => page.evaluate(() => [...document.querySelectorAll('#dlg [data-dlg]')].map(b => b.textContent.trim()));
const klikniDialog = (text) => page.evaluate(t => { const b = [...document.querySelectorAll('#dlg [data-dlg]')].find(x => x.textContent.trim() === t); if (b) b.click(); return !!b; }, text);
const cekejDialog = (re) => page.waitForFunction(r => { const d = document.querySelector('#dlg'); return !!d && new RegExp(r).test(d.innerText); }, re.source).then(() => true, () => false);

await page.goto(ADRESA);
await page.waitForFunction(() => typeof window.render === 'function' && typeof pnUiNacti === 'function', null, { timeout: casLimit(12) });
await page.waitForTimeout(300);

/* ================= A. obchodník: volba O5 ================= */
await prihlas(PETRA, HESLO);
test('po přihlášení: PN aktivní (simulátor, zápis zapnutý)', await page.evaluate(() => PN_UI.aktivni === true));
await otevri(B1);
const predA = ulozeniZakazky.length;
await page.evaluate(() => { zamekCteniVypni(); window.__tisk = zamekPoTisku('nabidka', aktivniVarianta(ZAK).id); });
const dlgA = await cekejDialog(/není navázaná na deal/);
test('A: první tisk CN bez dealu → dialog O5 v okně', dlgA && /Deal doplním později/.test((await tlacitkaDialogu()).join('|')) && /Zakázka deal mít nebude/.test((await tlacitkaDialogu()).join('|')),
  await tlacitkaDialogu());
test('A: tisk proběhl (zámek je v okně), ale do odpovědi se zámek neukládá', await page.evaluate(() => !!window.__tisk && variantaUzamcena(aktivniVarianta(ZAK)))
  && ulozeniZakazky.length === predA && !(zakazka(B1).varianty[0].zamek), ulozeniZakazky.length - predA);
await page.waitForTimeout(1500);   // déle než prodleva autosave
test('A: autosave mezitím nic nezapsal', ulozeniZakazky.length === predA);
await klikniDialog('Zakázka deal mít nebude');
await page.waitForFunction(() => !ONLINE_STAV.pracuje && ONLINE_STAV.posledni && JSON.parse(ONLINE_STAV.posledni).varianty[0].zamek, null).catch(() => {});
await page.waitForTimeout(500);
const telo1 = ulozeniZakazky.slice(predA).find(t => t.zakazka && t.zakazka.pdNeprenesVolba);
test('A: uložení zámku nese volbu „nikdy“', telo1 && telo1.zakazka.pdNeprenesVolba[0].volba === 'nikdy', telo1 && telo1.zakazka.pdNeprenesVolba);
test('A „Zakázka deal mít nebude“: na serveru zámek a jen stopa, žádný záznam', !!zakazka(B1).varianty[0].zamek && zaznamy(B1).length === 0
  && stopy(B1).some(s => s.druh === 'bezDealuNikdy'), [zaznamy(B1), stopy(B1)]);
test('A: karta odeslání to řekne', /deal mít nebude/.test(await page.evaluate(() => (document.getElementById('odeslPdInfo') || {}).textContent || ODESL_PD.info)));
await page.evaluate(() => { window.__dlgPo = 0; zamekPoTisku('nabidkaTisk', aktivniVarianta(ZAK).id); });
await page.waitForTimeout(300);
test('A: dotisk se už neptá', !(await dialogText()));

await otevri(B2);
await page.evaluate(() => { zamekCteniVypni(); zamekPoTisku('nabidka', aktivniVarianta(ZAK).id); });
await cekejDialog(/není navázaná na deal/);
await klikniDialog('Deal doplním později');
await page.waitForFunction(s => !ONLINE_STAV.pracuje, B2);
await page.waitForTimeout(800);
const zzB2 = zaznamy(B2);
test('A „Deal doplním později“: záznam odeslání / bez dealu, tiskař Petra', zzB2.length === 1 && zzB2[0].druh === 'odeslani' && zzB2[0].duvod === 'bezDealu'
  && zzB2[0].kdo.email === PETRA, zzB2);
const idxB2 = JSON.parse(pamet.get('pripominky/pn/' + B2) || '{}');
test('A: zrcadlo v připomínkách vzniklo', !!(idxB2.zaznamy && idxB2.zaznamy[zzB2[0] && zzB2[0].id] && idxB2.zaznamy[zzB2[0].id].id));

/* ================= B. obchodník: lišta a panel ================= */
await page.evaluate(() => pnUiNacti());
await page.waitForTimeout(300);
const btnB = await page.evaluate(() => { renderOnlineLista(); const b = document.getElementById('pn-lista-btn'); return b ? b.textContent : ''; });
test('B: obchodník má v liště „⚠ Pipedrive – nepřeneseno“ s počtem', /Pipedrive – nepřeneseno\s*1/.test(btnB), btnB);
await page.click('#pn-lista-btn');
await page.waitForSelector('#pn-panel #pn-tabulka');
const panelB = await page.evaluate(() => ({ text: document.getElementById('pn-panel').innerText,
  akce: [...document.querySelectorAll('#pn-panel [data-pn-akce]')].map(b => b.dataset.pnAkce) }));
test('B: panel ukazuje jeho záznam (číslo zakázky, důvod)', /PN-1/.test(panelB.text) && /zakázka není navázaná na deal/.test(panelB.text), panelB.text.slice(0, 300));
test('B: obchodník nemá Dohrát ani Zrušit, jen Otevřít', !panelB.akce.includes('dohrat') && !panelB.akce.includes('zrusit') && panelB.akce.includes('otevrit'), panelB.akce);
await page.evaluate(() => pnUiPanelZavri());

/* ================= C. výpadek → informační okno ================= */
await otevri(C1);
await page.evaluate(() => { prepniTab('kalk'); render(); return odeslPdNahledUI(0); });
await page.waitForFunction(() => !!ODESL_PD.data);
SIM.pdSimNastav({ scenar: 'vypadek' });
await page.click('#odeslPdZapsat');
await cekejDialog(/Zapsat odeslání nabídky/);
await klikniDialog('Zapsat');
const oknoC = await cekejDialog(/Do Pipedrive se nepřenesla/);
const textC = await dialogText();
SIM.pdSimNastav({ scenar: '' });
test('C: okno „Nabídka je vytištěná a platí. Do Pipedrive se nepřenesla.“', oknoC && /Nabídka je vytištěná a platí\. Do Pipedrive se nepřenesla\./.test(textC), textC);
test('C: okno nese důvod a číslo záznamu PN', /Důvod: /.test(textC) && /\(PN-\d+\) je uložený u zakázky a v připomínkách/.test(textC) && /Nic dalšího dělat nemusíte/.test(textC), textC);
test('C: tlačítka [Rozumím] [Zkusit zápis teď]', JSON.stringify(await tlacitkaDialogu()) === JSON.stringify(['Rozumím', 'Zkusit zápis teď']), await tlacitkaDialogu());
test('C: na serveru otevřený záznam odeslání (spojení)', zaznamy(C1).some(z => z.druh === 'odeslani' && z.stav === 'otevreny' && ['spojeni', 'casLimit', 'pipedrive'].includes(z.duvod)), zaznamy(C1));
await klikniDialog('Rozumím');
await page.waitForTimeout(200);

/* ================= D. „Nezapisovat do Pipedrive“ ================= */
await otevri(C2);
await page.evaluate(() => { prepniTab('kalk'); ODESL_PD.data = null; render(); });
await page.waitForSelector('#odeslPdNezapisovat');
await page.click('#odeslPdNezapisovat');
await cekejDialog(/nezapisovat\?/);
await klikniDialog('Nezapisovat');
await page.waitForFunction(() => /nezapisuje/.test((document.getElementById('odeslPdKarta') || {}).textContent || ''), null).catch(() => {});
test('D: „Nezapisovat“ → stopa na serveru, žádný záznam', stopy(C2).some(s => s.druh === 'nezapisovat') && zaznamy(C2).length === 0, stopy(C2));
test('D: karta: „nezapisuje se (zvoleno „Nezapisovat“)“ a tlačítko zmizelo', await page.evaluate(() => /nezapisuje se/.test(document.getElementById('odeslPdKarta').textContent)
  && !document.getElementById('odeslPdNezapisovat')));
await odhlas();

/* ================= E. vedoucí: cizí záznamy, XSS, zrušení ================= */
{ const z = zakazka(B2); z.cislo = '<img src=x onerror="window.__XSS=1">'; pamet.set('zakazky/z/' + B2, JSON.stringify(z)); }
await prihlas(VEDOUCI, HESLO);
await page.evaluate(() => { renderOnlineLista(); });
await page.click('#pn-lista-btn');
await page.waitForSelector('#pn-panel #pn-tabulka');
const panelE = await page.evaluate(() => ({ text: document.getElementById('pn-panel').innerText, xss: window.__XSS, img: document.querySelectorAll('#pn-panel img').length,
  akce: [...document.querySelectorAll('#pn-panel tr[data-pn-soubor]')].map(r => [r.dataset.pnSoubor, [...r.querySelectorAll('[data-pn-akce]')].map(b => b.dataset.pnAkce)]) }));
test('E: vedoucí vidí záznamy Petry (B2 i C1)', panelE.akce.some(a => a[0] === B2) && panelE.akce.some(a => a[0] === C1), panelE.akce);
test('E: vedoucí má Dohrát a Zrušit', panelE.akce.every(a => a[1].includes('dohrat') && a[1].includes('zrusit')), panelE.akce);
test('E: XSS v čísle zakázky se neprovede (text, ne značka)', !panelE.xss && panelE.img === 0 && /<img src=x/.test(panelE.text));
const iB2 = await page.evaluate(s => PN_UI.polozky.findIndex(p => p.soubor === s), B2);
await page.evaluate(i => pnUiZrusitOtevri(i, 0), iB2);
await page.fill('#pn-zruseni-duvod', 'krátce');
await page.click('[data-pn-akce="zrusit-potvrdit"]');
await page.waitForTimeout(200);
test('E: krátký důvod → hláška, záznam dál otevřený', /10–300/.test(await page.evaluate(() => PN_UI.hlaska)) && zaznamy(B2)[0].stav === 'otevreny');
await page.fill('#pn-zruseni-duvod', 'zakázka se zrušila, deal nebude');
await page.click('[data-pn-akce="zrusit-potvrdit"]');
await page.waitForFunction(() => /zrušen/.test(PN_UI.hlaska) && !PN_UI.pracuje).catch(() => {});
test('E: zrušení s důvodem → na serveru „zrusen“ se stopou kdo', zaznamy(B2)[0].stav === 'zrusen' && zaznamy(B2)[0].uzavrel.kdo.email === VEDOUCI, zaznamy(B2)[0]);
await odhlas();

/* ================= F. administrátor: čip, značka, Dohrát ================= */
await prihlas(ADMIN_EMAIL, 'Zkusebni.Heslo.123');
await page.evaluate(() => { otevriNastaveni(); nastPanel('pripominky'); });
await page.waitForSelector('.prip-cip-filtr[data-filtr="pipedrive"]');
const cipy = await page.evaluate(() => [...document.querySelectorAll('.prip-cip-filtr')].map(b => [b.dataset.filtr, b.textContent.replace(/\s+/g, ' ').trim()]));
test('F: v Připomínkách čip „Pipedrive – nepřeneseno“ zvlášť od „Nové“', cipy.some(c => c[0] === 'nove') && cipy.some(c => c[0] === 'pipedrive' && /Pipedrive – nepřeneseno 1/.test(c[1])), cipy);
await page.click('.prip-cip-filtr[data-filtr="pipedrive"]');
await page.waitForSelector('#pn-seznam-sp #pn-tabulka');
test('F: čip ukáže seznam s Dohrát', await page.evaluate(() => !!document.querySelector('#pn-seznam-sp [data-pn-akce="dohrat"]')));
const nove = await page.evaluate(() => { const b = [...document.querySelectorAll('.prip-cip-filtr')].find(x => x.dataset.filtr === 'nove'); return b ? b.textContent : ''; });
test('F: zrcadla se do „Nové“ nepočítají', /Nové\s*0/.test(nove), nove);
const stitek = await page.evaluate(s => { const z = (ONLINE_STAV.rejstrik || []).find(x => x.soubor === s); return z ? pnUiRejstrikStitek(z) : 'bez rejstříku'; }, C1);
test('F: značka v Přehledu u zakázky s otevřeným záznamem', /data-pn-stitek="1"/.test(stitek), stitek);
const iC1 = await page.evaluate(s => PN_UI.polozky.findIndex(p => p.soubor === s), C1);
pamet.delete('pd_cache/strop:odeslani:' + ADMIN_EMAIL.toLowerCase());
await page.evaluate(i => { pnUiDohrat(i, 0); }, iC1);
/* Dialogy obvyklé cesty otevření (neuložené změny z předchozí zakázky, přepočet ceníku) — odklikne je člověk. */
for (let k = 0; k < 20; k++) {
  await page.waitForTimeout(250);
  if (await klikniDialog('Zahodit změny a otevřít jinou') || await klikniDialog('Počítat s dnešním ceníkem')) continue;
  if (await page.evaluate(() => !!ODESL_PD.data)) break;
}
await page.waitForFunction(() => !!ODESL_PD.data && !!document.getElementById('odeslPdZapsat'), null, { timeout: casLimit(6) }).catch(() => {});
test('F: Dohrát otevřel zakázku a dnešní náhled „dnes / nově“', await page.evaluate(s => ONLINE_STAV.soubor === s && !!document.getElementById('odeslPdTabulka'), C1));
await page.click('#odeslPdZapsat');
await cekejDialog(/Zapsat odeslání nabídky/);
await klikniDialog('Zapsat');
await page.waitForFunction(() => !ODESL_PD.nacita && /zapsáno/i.test(ODESL_PD.info || ''), null, { timeout: casLimit(6) }).catch(() => {});
await page.waitForTimeout(300);
const zzC1 = zaznamy(C1).filter(z => z.druh === 'odeslani');
test('F: po zápisu server záznam uzavřel jako dohraný (P5)', zzC1.length >= 1 && zzC1.every(z => z.stav === 'dohran'), zzC1);
await page.evaluate(() => pnUiNacti()); await page.waitForTimeout(300);
test('F: seznam je pak prázdný', await page.evaluate(() => pnUiPocet() === 0));

test('bez chyb stránky', chyby.length === 0, chyby);
await prohlizec.close(); server.close();
globalThis.fetch = sitVen;
console.log = puvodniLog;
console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
