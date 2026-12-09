/* ============================================================
 * OP30 #853 — OPRAVA VYTIŠTĚNÉ NABÍDKY DO 30 MIN (J. V. 1. 12. 2026)
 *
 * Jen proti SIMULÁTORU Pipedrive a paměťovému úložišti:
 *   1. autor odemkne odeslanou variantu v lhůtě (čas serveru = zamek.prijato);
 *      stopa odemceni[] { kdo, kdy, duvod, op30, lhutaOd, zamek } píše server;
 *   2. obejít lhůtu nebo roli přes API: cizí obchodník, vedoucí, bez příznaku
 *      op30, bez důvodu, dvě odemčení najednou, po lhůtě, podvržené prijato /
 *      kdy / lhutaOd, zámek bez prijato, prodaná, po tisku SoD → 403;
 *   3. nový tisk lhůtu neprodlouží (začátek = PRVNÍ tisk);
 *   4. číslo nabídky zůstává (obchodník 403, administrátor smí);
 *   5. administrátor odemyká dál kdykoli (bez příznaku op30);
 *   6. Pipedrive po novém tisku: náhled znovu, poznámka „Opraveno v lhůtě
 *      30 min“, nový Word, smaže se JEN Word nahraný kalkulátorem (uložené id);
 *      cizí soubor, soubor převzatý podle názvu, přejmenovaný soubor a Word po
 *      odemčení administrátorem zůstanou.
 * Spuštění: node netlify/test_op30_oprava.mjs
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_WEBHOOK_KLIC', 'PIPEDRIVE_ZAPIS',
  'PIPEDRIVE_FAZE_PRODANO', 'PIPEDRIVE_FAZE_ODESLANO', 'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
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
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });
const puvodniLog = console.log;
console.log = (...a) => { const t = a.join(' '); if (!t.startsWith('pd_webhook: ')) puvodniLog(...a); };

const { default: webhook } = await import('./functions/pd_webhook.mjs');
const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { default: odeslaniFn } = await import('./functions/pd_odeslani.mjs');
const PO = await import('./lib/pd_odeslani.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const { jadro } = await import('./lib/jadro.mjs');
const { JEKLY } = await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
for (const f of ['plan_plateb.js', 'nabidka_proj.js', 'pd_nanecisto.js']) Object.assign(globalThis, require('../src/' + f));
const zk = require('../src/zakazka.js');
const zam = require('../src/zamek.js');
const ZC = require('../src/zkusebni_cenik.js');
const { zipZapis } = require('../src/docxgen.js');
const G = globalThis;

let ok = 0, fail = 0; const selhalo = [];
const test = (n, cond, info) => {
  if (cond) { ok++; puvodniLog('OK  ' + n); }
  else { fail++; selhalo.push(n); puvodniLog('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 700)); }
};
const kopie = (x) => JSON.parse(JSON.stringify(x));
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zapisZakazku = (soubor, z) => pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
async function odesl(telo, cookie) {
  const r = await post(odeslaniFn, 'http://x/api/pd/odeslani', telo, cookie);
  return { status: r.status, ...JSON.parse(await r.text()) };
}
const D = () => SIM.pdSimStav().data;
const tela = () => SIM.pdSimStav().tela;

SIM.pdSimReset();
const U = D().uzivatele;
const PETRA = U[1].email;
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'op30' }, cA);
for (const [email, jmeno, role] of [[PETRA, 'Petra Ukázková', 'Obchodník'], ['obch.cizi.op30@priklad.cz', 'Cizí Obchodník', 'Obchodník'],
  ['vedouci.op30@priklad.cz', 'Vedoucí OP30', 'Vedoucí']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi.op30@priklad.cz', 'Heslo12345x');
const cV = await login('vedouci.op30@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DEN = zam.zamekDenPraha();
const MIN = 60 * 1000;
const iso = (ms) => new Date(ms).toISOString();

/* Deal Petry → webhook založí kalkulaci (autor Petra) → tisk cenové nabídky = první zámek → uložení. */
const pouzite = [];
async function odeslanaZakazka() {
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1
    && d.owner_id === U[1].id && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id))
    || Object.assign(D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && !pouzite.includes(d.id)
      && !/^(OVP-CN|OPR|TEST)/i.test(d.title)) || {}, { owner_id: U[1].id, user_id: U[1].id });
  if (!/^CN-\d+ /.test(deal.title)) deal.title = 'CN-' + (700 + pouzite.length) + ' ' + deal.title.replace(/^\S*\s*/, '');
  pouzite.push(deal.id);
  deal.stage_id = 22;
  const w = await (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: deal.id }) }))).json();
  if (!w.ok) throw new Error('webhook ' + JSON.stringify(w));
  const soubor = w.soubor;
  const g = zakazka(soubor);
  G.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.importZakazka(kopie(g));
  delete G.cenikDnesniProVariantu;
  delete z.pdCerstva;
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.kryci = { hodnoty: { jmenoPrijmeni: 'Zkušební Kontakt' } };
  zamkni(z, v);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  return { soubor, deal: D().dealy.find((d) => d.id === deal.id) };
}
function zamkni(z, v, typ = 'nabidka') {
  zam.zamkniVariantu(v, { typ, kdy: new Date().toISOString(), kdo: 'Test OP30', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-op30'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN });
}
/* Klientská kopie uložené zakázky (jako v prohlížeči po načtení). */
const klient = (soubor) => zk.importZakazka(kopie(zakazka(soubor)));
async function uloz(soubor, z, cookie) {
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: zakazka(soubor).uloRazitko }, cookie);
  return { status: r.status, ...(await r.json()) };
}
/* Odemčení OP30 z prohlížeče; `uprav(z, v, zaznam)` podvrhne obsah požadavku. */
async function oprav(soubor, cookie, { duvod = 'překlep v názvu akce', op30 = true, uprav } = {}) {
  const z = klient(soubor); const v = z.varianty[0];
  const r0 = zam.odemkniVariantu(v, { op30, jeAdmin: !op30, duvod: duvod || 'x', kdo: 'Podvržené Jméno' });
  if (!r0.ok) throw new Error('odemkniVariantu ' + r0.duvod);
  const zaz = v.odemceni[v.odemceni.length - 1];
  if (!duvod) zaz.duvod = '';
  if (uprav) uprav(z, v, zaz);
  return uloz(soubor, z, cookie);
}
async function znovuVytiskni(soubor, cookie = cP) {
  const z = klient(soubor); const v = z.varianty[0];
  zamkni(z, v);
  return uloz(soubor, z, cookie);
}
const posledni = (soubor) => { const o = zakazka(soubor).varianty[0].odemceni || []; return o[o.length - 1] || {}; };
const posunPrijato = (soubor, ms) => { const z = zakazka(soubor); z.varianty[0].zamek.prijato = iso(Date.now() - ms); zapisZakazku(soubor, z); };
const zamcena = (soubor) => !!(zakazka(soubor).varianty[0].zamek && zakazka(soubor).varianty[0].zamek.zamceno);

/* ---------- 1. AUTOR V LHŮTĚ ---------- */
puvodniLog('\n===== 1. AUTOR V LHŮTĚ =====\n');
const A = await odeslanaZakazka();
const prijatoA = zakazka(A.soubor).varianty[0].zamek.prijato;
const zamekA = kopie(zakazka(A.soubor).varianty[0].zamek);
test('(příprava: odeslaná zakázka, autor Petra, server orazítkoval prijato)', zamcena(A.soubor) && zakazka(A.soubor).autor === PETRA
  && typeof prijatoA === 'string', [zakazka(A.soubor).autor, prijatoA]);
let r = await oprav(A.soubor, cP, { uprav: (z, v, zaz) => {
  zaz.kdy = '2020-01-01T00:00:00.000Z'; zaz.lhutaOd = '2099-01-01T00:00:00.000Z';
  zaz.zamek = Object.assign({}, zaz.zamek, { prijato: '2099-01-01T00:00:00.000Z', kdo: 'Podvrh' });
} });
const pA = posledni(A.soubor);
test('autor v lhůtě → 200, varianta odemčená, číslo zakázky beze změny', r.status === 200 && !zamcena(A.soubor)
  && zakazka(A.soubor).cislo === klient(A.soubor).cislo, r);
test('stopa: op30, důvod, kdo z relace (ne od klienta), kdy = čas serveru', pA && pA.op30 === true && pA.duvod === 'překlep v názvu akce'
  && /Petra/.test(pA.kdo) && !/Podvržené/.test(pA.kdo) && Math.abs(Date.parse(pA.kdy) - Date.now()) < 60000, pA);
test('stopa: lhutaOd = první prijato (ne podvržené), zámek = ULOŽENÝ zámek', pA && pA.lhutaOd === new Date(Date.parse(prijatoA)).toISOString()
  && JSON.stringify(pA.zamek) === JSON.stringify(zamekA), [pA && pA.lhutaOd, prijatoA, pA && pA.zamek && pA.zamek.prijato]);

/* ---------- 2. OBEJÍT ROLI NEBO LHŮTU PŘES API ---------- */
puvodniLog('\n===== 2. OBEJÍT ROLI NEBO LHŮTU =====\n');
const B = await odeslanaZakazka();
r = await oprav(B.soubor, cC);
test('cizí obchodník (není autor) → 403, zámek drží', r.status === 403 && zamcena(B.soubor), r);
r = await oprav(B.soubor, cV);
test('vedoucí (není autor) → 403 „jen její autor“, zámek drží', r.status === 403 && /autor/.test(r.chyba) && zamcena(B.soubor), r);
r = await oprav(B.soubor, cP, { op30: false });
test('autor bez příznaku opravy (běžné odemčení) → 403 „jen administrátor“', r.status === 403 && /administrátor/.test(r.chyba) && zamcena(B.soubor), r);
r = await oprav(B.soubor, cP, { duvod: '' });
test('autor bez důvodu → 403', r.status === 403 && /důvod/.test(r.chyba) && zamcena(B.soubor), r);
r = await oprav(B.soubor, cP, { uprav: (z, v, zaz) => { v.odemceni.unshift(kopie(zaz)); } });
test('dvě odemčení v jednom požadavku → 403', r.status === 403 && zamcena(B.soubor), r);
posunPrijato(B.soubor, 31 * MIN);
r = await oprav(B.soubor, cP, { uprav: (z, v, zaz) => { zaz.zamek.prijato = iso(Date.now()); zaz.lhutaOd = iso(Date.now()); } });
test('po lhůtě (první tisk před 31 min) → 403 „uplynula“, podvržené prijato/lhutaOd nepomůže', r.status === 403 && /uplynula/.test(r.chyba) && zamcena(B.soubor), r);
posunPrijato(B.soubor, 29 * MIN);
r = await oprav(B.soubor, cC);
test('v lhůtě, ale cizí obchodník → 403', r.status === 403 && zamcena(B.soubor), r);
{ const z = zakazka(B.soubor); delete z.varianty[0].zamek.prijato; zapisZakazku(B.soubor, z); }
r = await oprav(B.soubor, cP);
test('zámek bez prijato (starší / ze souboru) → 403, lhůta neplatí', r.status === 403 && /nezná/.test(r.chyba) && zamcena(B.soubor), r);
posunPrijato(B.soubor, 1 * MIN);
{ const z = zakazka(B.soubor); z.varianty[0].zamek.tisky = (z.varianty[0].zamek.tisky || []).concat([{ typ: 'sod', kdy: iso(Date.now()) }]); zapisZakazku(B.soubor, z); }
r = await oprav(B.soubor, cP);
test('po tisku SoD → 403', r.status === 403 && /smlouvy o dílo/.test(r.chyba) && zamcena(B.soubor), r);
const C = await odeslanaZakazka();
{ const z = zakazka(C.soubor); z.varianty[0].prodano = { datum: DEN, kdo: 'x', kdy: iso(Date.now()) }; zapisZakazku(C.soubor, z); }
r = await oprav(C.soubor, cP);
test('prodaná nabídka → odmítnuto (4xx), zámek drží', r.status >= 400 && r.status < 500 && zamcena(C.soubor), r);
r = await oprav(C.soubor, cP, { uprav: (z, v) => { delete v.prodano; } });
test('prodaná nabídka, klient sundá i prodej → 403, zámek i prodej drží', r.status === 403 && zamcena(C.soubor) && !!zakazka(C.soubor).varianty[0].prodano, r);
{ const z = { autor: 'a@b.cz', varianty: [] };
  const v = { zamek: { zamceno: true, typ: 'nabidka', prijato: iso(Date.now()) }, prodano: { datum: DEN } };
  z.varianty.push(v);
  test('op30Posud: prodaná varianta → nesmí (důvod „prodaná“)', !zam.op30Posud(z, v, { email: 'a@b.cz' }, Date.now()).smi
    && /prodaná/.test(zam.op30Posud(z, v, { email: 'a@b.cz' }, Date.now()).duvod)); }

/* ---------- 3. NOVÝ TISK LHŮTU NEPRODLUŽUJE ---------- */
puvodniLog('\n===== 3. TISK LHŮTU NEPRODLUŽUJE =====\n');
const E = await odeslanaZakazka();
posunPrijato(E.soubor, 20 * MIN);
r = await oprav(E.soubor, cP);
test('oprava 20 min po prvním tisku → 200', r.status === 200, r);
r = await znovuVytiskni(E.soubor);
test('nový tisk → nový zámek s novým prijato', r.status === 200 && zamcena(E.soubor)
  && Math.abs(Date.parse(zakazka(E.soubor).varianty[0].zamek.prijato) - Date.now()) < 60000, r);
r = await oprav(E.soubor, cP);
test('opakovaná oprava v lhůtě (21 min) → 200, lhutaOd = PRVNÍ tisk', r.status === 200 && posledni(E.soubor).lhutaOd === zakazka(E.soubor).varianty[0].odemceni[0].lhutaOd, r);
await znovuVytiskni(E.soubor);
{ const z = zakazka(E.soubor); z.varianty[0].odemceni[0].zamek.prijato = iso(Date.now() - 31 * MIN); zapisZakazku(E.soubor, z); }
r = await oprav(E.soubor, cP, { uprav: (z, v) => { v.odemceni[0].zamek.prijato = iso(Date.now()); } });
test('první tisk před 31 min, poslední před chvílí → 403 (tisk lhůtu neprodlouží; historii klient nepřepíše)',
  r.status === 403 && /uplynula/.test(r.chyba) && zamcena(E.soubor), r);

/* ---------- 4. ČÍSLO ZŮSTÁVÁ ---------- */
puvodniLog('\n===== 4. ČÍSLO ZŮSTÁVÁ =====\n');
const F = await odeslanaZakazka();
await oprav(F.soubor, cP);
{ const z = klient(F.soubor); z.varianty[0].pripona = 7;
  r = await uloz(F.soubor, z, cP);
  test('odemčená k opravě: jiné číslo varianty (přípona) → 403 „číslo nabídky zůstává“', r.status === 403 && /číslo nabídky zůstává/.test(r.chyba), r); }
{ const z = klient(F.soubor); z.varianty[0].nazev = 'Opravený název varianty';
  r = await uloz(F.soubor, z, cP);
  test('odemčená k opravě: oprava dat se stejným číslem → 200', r.status === 200, r); }
r = await znovuVytiskni(F.soubor);
test('nový tisk po opravě → 200 se stejným číslem', r.status === 200 && zakazka(F.soubor).varianty[0].zamek.cislo === posledni(F.soubor).zamek.cislo, r);

/* ---------- 5. ADMINISTRÁTOR KDYKOLI ---------- */
puvodniLog('\n===== 5. ADMINISTRÁTOR =====\n');
r = await oprav(B.soubor, cA, { op30: false });
test('administrátor odemkne i po SoD a bez lhůty → 200, záznam bez op30', r.status === 200 && !zamcena(B.soubor)
  && posledni(B.soubor).op30 === undefined && posledni(B.soubor).lhutaOd === undefined, [r, posledni(B.soubor)]);
const H = await odeslanaZakazka();
posunPrijato(H.soubor, 40 * MIN);
r = await oprav(H.soubor, cA, { op30: true });
test('administrátor s příznakem op30 po lhůtě → odemčeno jako běžné (bez op30)', r.status === 200 && posledni(H.soubor).op30 === undefined, [r, posledni(H.soubor)]);

/* ---------- 6. PIPEDRIVE PO NOVÉM TISKU ---------- */
puvodniLog('\n===== 6. PIPEDRIVE =====\n');
const enc = new TextEncoder();
async function docx(navic = 0) {
  const polozky = [['[Content_Types].xml', '<Types/>'], ['word/document.xml', '<w:document/>' + ' '.repeat(navic)]]
    .map(([nazev, obsah]) => ({ nazev, data: enc.encode(obsah) }));
  return Buffer.from(await zipZapis(polozky).arrayBuffer()).toString('base64');
}
const souboryDealu = (id) => (D().soubory || []).filter((f) => f.deal_id === id);
const aktivni = (id) => souboryDealu(id).filter((f) => f.active_flag !== false);
const zaklad = (X) => { const v = zakazka(X.soubor).varianty[0]; return { soubor: X.soubor, varianta: v.id, zamekKdy: v.zamek.kdy }; };
async function zapisAWord(X, navic = 0) {
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const n = await odesl({ ...zaklad(X), akce: 'nahled' }, cP);
  const z = await odesl({ ...zaklad(X), akce: 'zapis', otisk: n.otisk }, cP);
  const s = await odesl({ ...zaklad(X), akce: 'soubor', obsah: await docx(navic) }, cP);
  return { n, z, s };
}
const P = await odeslanaZakazka();
let k = await zapisAWord(P);
const w1 = aktivni(P.deal.id)[0];
test('(příprava: první zápis + Word W1 nahraný kalkulátorem, stav nahrano)', k.s.status === 200 && w1
  && zakazka(P.soubor).pdOdeslani.varianty[zakazka(P.soubor).varianty[0].id].soubor.nahrano === true, [k.s, w1]);
test('první náhled bez řádku o opravě', !k.n.op30 && !/Opraveno v lhůtě/.test(k.n.poznamka), k.n.op30);
/* Cizí soubory u dealu: jiný název a TÝŽ název jako W1 (nahrál člověk). */
D().soubory.push({ id: 9901, deal_id: P.deal.id, name: 'smlouva_zakaznika.pdf', file_name: 'smlouva_zakaznika.pdf', file_size: 10, active_flag: true });
D().soubory.push({ id: 9902, deal_id: P.deal.id, name: w1.name, file_name: w1.name, file_size: 7, active_flag: true });
r = await oprav(P.soubor, cP);
test('oprava v lhůtě → 200', r.status === 200, r);
r = await znovuVytiskni(P.soubor);
test('nový tisk → 200, nový zamekKdy', r.status === 200, r);
pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
const n2 = await odesl({ ...zaklad(P), akce: 'nahled' }, cP);
test('náhled znovu (dnes / nově) s řádkem o opravě a starým Wordem k smazání', n2.status === 200 && n2.op30 && n2.op30.opraveno === true
  && n2.op30.smazatWord.length === 1 && n2.op30.smazatWord[0] === w1.name, n2.op30);
test('poznámka k dealu: „Opraveno v lhůtě 30 min“', /\nOpraveno v lhůtě 30 min po prvním tisku/.test(n2.poznamka), n2.poznamka);
const z2 = await odesl({ ...zaklad(P), akce: 'zapis', otisk: n2.otisk }, cP);
const poznamkyDealu = (D().poznamky || []).filter((p) => p.deal_id === P.deal.id && /^Nabídka odeslána/.test(p.content));
test('zápis → 200, poznámka jedna (upravená) a nese opravu', z2.status === 200 && poznamkyDealu.length === 1
  && /Opraveno v lhůtě 30 min/.test(poznamkyDealu[0].content), [z2, poznamkyDealu.length]);
const pred = tela().length;
const s2 = await odesl({ ...zaklad(P), akce: 'soubor', obsah: await docx() }, cP);
const delety = tela().slice(pred).filter((t) => /^DELETE /.test(t.pozadavek));
test('nový Word (stejný název i velikost jako W1) se NAHRAJE, ne převezme starý', s2.status === 200 && !s2.uz
  && tela().slice(pred).some((t) => t.pozadavek === 'POST /api/v1/files'), s2);
test('smazán JEN W1 (jediný DELETE na jeho id)', delety.length === 1 && delety[0].pozadavek === 'DELETE /api/v1/files/' + w1.id
  && s2.stareWordy && s2.stareWordy.smazano.length === 1, [delety, s2.stareWordy]);
test('cizí soubory (jiný název, týž název jiné id) zůstaly', aktivni(P.deal.id).some((f) => f.id === 9901) && aktivni(P.deal.id).some((f) => f.id === 9902)
  && !aktivni(P.deal.id).some((f) => f.id === w1.id), aktivni(P.deal.id).map((f) => f.id));
const eP = zakazka(P.soubor).pdOdeslani.varianty[zakazka(P.soubor).varianty[0].id];
test('stav: predchozi[W1] = smazano, nový soubor nahrano; protokol', eP.predchozi && eP.predchozi[0].stav === 'smazano' && eP.soubor.nahrano === true
  && (zakazka(P.soubor).protokol || []).some((p) => /Starý Word .* smazán/.test(p.co)), eP);

/* Přejmenovaný starý Word se nemaže; převzatý podle názvu (uz) se nikdy neeviduje k smazání. */
const Q = await odeslanaZakazka();
await zapisAWord(Q);
const wq = aktivni(Q.deal.id)[0];
await oprav(Q.soubor, cP); await znovuVytiskni(Q.soubor);
D().soubory.find((f) => f.id === wq.id).name = 'prejmenovano_obchodnikem.docx';
k = await zapisAWord(Q, 3);
test('starý Word přejmenovaný v Pipedrive → nemaže se, hlášeno (nesmazano s důvodem)', k.s.status === 200 && aktivni(Q.deal.id).some((f) => f.id === wq.id)
  && k.s.stareWordy && k.s.stareWordy.nesmazano.length === 1 && /název/.test(k.s.stareWordy.nesmazano[0].duvod), k.s.stareWordy);

const R = await odeslanaZakazka();
{ const nr = await odesl({ ...zaklad(R), akce: 'nahled' }, cP);
  await odesl({ ...zaklad(R), akce: 'zapis', otisk: nr.otisk }, cP);
  /* Word téhož názvu a velikosti nahrál člověk dřív — kalkulátor ho jen převezme (uz). */
  const nazev = PO.pdOdeslaniNazevSouboru(zakazka(R.soubor).varianty[0].zamek.cislo, DEN);
  const velikost = Buffer.from(await docx(), 'base64').length;
  D().soubory.push({ id: 9903, deal_id: R.deal.id, name: nazev, file_name: nazev, file_size: velikost, active_flag: true });
  const sr = await odesl({ ...zaklad(R), akce: 'soubor', obsah: await docx() }, cP);
  test('(příprava: Word převzatý podle názvu — uz, bez nahrano)', sr.uz === true
    && !zakazka(R.soubor).pdOdeslani.varianty[zakazka(R.soubor).varianty[0].id].soubor.nahrano, sr); }
await oprav(R.soubor, cP); await znovuVytiskni(R.soubor);
k = await zapisAWord(R, 5);
test('Word převzatý podle názvu (nenahrál kalkulátor) se po opravě nemaže', k.s.status === 200 && aktivni(R.deal.id).some((f) => f.id === 9903)
  && !k.s.stareWordy && !(k.n.op30 && k.n.op30.smazatWord.length), [k.s, k.n.op30]);

/* Odemčení administrátorem (ne OP30) → starý Word zůstává, poznámka bez řádku o opravě. */
const S = await odeslanaZakazka();
await zapisAWord(S);
const ws = aktivni(S.deal.id)[0];
await oprav(S.soubor, cA, { op30: false }); await znovuVytiskni(S.soubor);
k = await zapisAWord(S, 9);
test('po odemčení administrátorem se starý Word nemaže a poznámka opravu neuvádí', aktivni(S.deal.id).some((f) => f.id === ws.id)
  && !k.n.op30 && !/Opraveno v lhůtě/.test(k.n.poznamka), [k.n.op30, k.s.stareWordy]);

/* Čisté funkce mazání (mez B290). */
{ const p = { id: 5, nazev: 'CN_X.docx', velikost: 10, zamekKdy: 'K1', stav: 'ceka' };
  const v = { odemceni: [{ op30: true, zamek: { kdy: 'K1' } }] };
  const f = { id: 5, deal_id: 7, name: 'CN_X.docx', file_size: 10, active_flag: true };
  test('posudek: vše sedí → smazat', PO.pdOdeslaniPredchoziPosud(p, f, '7', v) === '');
  test('posudek: jiný deal / velikost / neaktivní / bez OP30 → ponechat', PO.pdOdeslaniPredchoziPosud(p, { ...f, deal_id: 8 }, '7', v) !== ''
    && PO.pdOdeslaniPredchoziPosud(p, { ...f, file_size: 11 }, '7', v) !== '' && PO.pdOdeslaniPredchoziPosud(p, { ...f, active_flag: false }, '7', v) !== ''
    && PO.pdOdeslaniPredchoziPosud(p, f, '7', { odemceni: [{ zamek: { kdy: 'K1' } }] }) !== '');
  const rec = { deal: '7', varianty: { a: { zamekKdy: 'K1', soubor: { stav: 'zapsano', id: 5, nazev: 'CN_X.docx', velikost: 10 } } } };
  PO.pdOdeslaniVariantaStav(rec, 'a', 'K2', true);
  test('stav (revize R3): soubor bez nahrano se přenese jako „cizi“ (nemaže se)', rec.varianty.a.predchozi && rec.varianty.a.predchozi[0].stav === 'cizi'
    && !PO.pdOdeslaniPredchoziKSmazani(rec.varianty.a.predchozi[0]), rec.varianty.a);
  const rec2 = PO.pdOdeslaniNorm({ deal: '7', varianty: { a: { zamekKdy: 'K1', soubor: { stav: 'zapsano', id: 5, nazev: 'CN_X.docx', velikost: 10, nahrano: true } } } });
  PO.pdOdeslaniVariantaStav(rec2, 'a', 'K2', true);
  test('stav: nahraný soubor se přenese do predchozi (ceka) a norma ho drží', rec2.varianty.a.predchozi && rec2.varianty.a.predchozi[0].id === 5
    && PO.pdOdeslaniNorm(rec2).varianty.a.predchozi[0].stav === 'ceka', rec2.varianty.a); }

/* ---------- 7. REVIZE FABLE 4 (R1–R5) ---------- */
puvodniLog('\n===== 7. REVIZE R1–R5 =====\n');
{ /* R1: odemčenou variantu nesmí ne-administrátor smazat ani jí změnit id; odemčení v protokolu. */
  const X = await odeslanaZakazka();
  r = await oprav(X.soubor, cP);
  const prot = (zakazka(X.soubor).protokol || []).filter((p) => p.kde === 'Oprava v lhůtě 30 min');
  test('R1: oprava v lhůtě zapsaná v protokolu zakázky (kdo, důvod, číslo)', r.status === 200 && prot.length === 1
    && /Odemčeno k opravě v lhůtě 30 min: nabídka .*důvod: překlep/.test(prot[0].co) && /Petra/.test(prot[0].kdo), prot);
  { const z = klient(X.soubor); z.protokol = [];
    r = await uloz(X.soubor, z, cP);
    test('R1: klient záznam o opravě z protokolu neodstraní', r.status === 200
      && (zakazka(X.soubor).protokol || []).some((p) => p.kde === 'Oprava v lhůtě 30 min'), r); }
  { const z = klient(X.soubor); const v = z.varianty[0];
    v.id = 'vnove' + Date.now().toString(36); delete v.odemceni; zamkni(z, v);
    r = await uloz(X.soubor, z, cP);
    test('R1: odemčená varianta pod novým id bez historie, zamčená („nový první tisk“) → 403', r.status === 403 && /smí smazat jen administrátor/.test(r.chyba), r); }
  { const z = klient(X.soubor); const nova = zam.klonujVariantu(z, z.varianty[0].id);
    z.varianty = [nova]; nova.ridici = true; z.aktivni = nova.id;
    r = await uloz(X.soubor, z, cP);
    test('R1: smazání odemčené varianty obchodníkem → 403', r.status === 403 && /smí smazat jen administrátor/.test(r.chyba), r);
    r = await uloz(X.soubor, z, cA);
    test('R1: administrátor smazat smí → 200; protokol o opravě zůstal', r.status === 200
      && (zakazka(X.soubor).protokol || []).some((p) => p.kde === 'Oprava v lhůtě 30 min'), r); }
}
{ /* R2: změna přípony + nový zámek v jednom uložení. */
  const X = await odeslanaZakazka();
  await oprav(X.soubor, cP);
  const z = klient(X.soubor); const v = z.varianty[0]; v.pripona = 7; zamkni(z, v);
  r = await uloz(X.soubor, z, cP);
  test('R2: po opravě změna čísla a zámek v jednom uložení → 403, varianta nezamčená', r.status === 403 && /číslo nabídky zůstává/.test(r.chyba)
    && !zamcena(X.soubor), r);
  r = await uloz(X.soubor, z, cA);
  test('R2: administrátor číslo změnit smí → 200', r.status === 200 && zamcena(X.soubor), r);
}
{ /* R3: první Word převzatý podle názvu, nový Word stejného názvu i velikosti → nahraje se nový, převzatý zůstane. */
  const X = await odeslanaZakazka();
  const nx = await odesl({ ...zaklad(X), akce: 'nahled' }, cP);
  await odesl({ ...zaklad(X), akce: 'zapis', otisk: nx.otisk }, cP);
  const nazev = PO.pdOdeslaniNazevSouboru(zakazka(X.soubor).varianty[0].zamek.cislo, DEN);
  const velikost = Buffer.from(await docx(), 'base64').length;
  D().soubory.push({ id: 9904, deal_id: X.deal.id, name: nazev, file_name: nazev, file_size: velikost, active_flag: true });
  const s1 = await odesl({ ...zaklad(X), akce: 'soubor', obsah: await docx() }, cP);
  await oprav(X.soubor, cP); await znovuVytiskni(X.soubor);
  k = await zapisAWord(X);
  test('R3: (příprava) první Word převzatý (uz)', s1.uz === true, s1);
  test('R3: nový Word téhož názvu i velikosti se NAHRAJE, převzatý zůstane a nemaže se', k.s.status === 200 && !k.s.uz
    && aktivni(X.deal.id).some((f) => f.id === 9904) && aktivni(X.deal.id).length === 2 && !k.s.stareWordy, [k.s, aktivni(X.deal.id).map((f) => f.id)]);
}
{ /* R4: přechodná chyba DELETE → chyba; další krok „soubor“ smazání zopakuje; 404 na DELETE = „už není“. */
  const X = await odeslanaZakazka();
  await zapisAWord(X);
  const w = aktivni(X.deal.id)[0];
  await oprav(X.soubor, cP); await znovuVytiskni(X.soubor);
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const n = await odesl({ ...zaklad(X), akce: 'nahled' }, cP);
  await odesl({ ...zaklad(X), akce: 'zapis', otisk: n.otisk }, cP);
  SIM.pdSimNastav({ poPozadavku: (x) => { if (x === 'GET /api/v1/files/' + w.id) SIM.pdSimNastav({ scenar: 'vypadek' }); } });
  const s1 = await odesl({ ...zaklad(X), akce: 'soubor', obsah: await docx(11) }, cP);
  SIM.pdSimNastav({ scenar: '', poPozadavku: null });
  const vid = zakazka(X.soubor).varianty[0].id;
  test('R4: DELETE selhal → nový Word přiložen, starý „chyba“, hlášeno', s1.status === 200 && aktivni(X.deal.id).some((f) => f.id === w.id)
    && zakazka(X.soubor).pdOdeslani.varianty[vid].predchozi[0].stav === 'chyba' && s1.stareWordy && s1.stareWordy.nesmazano.length === 1, [s1, zakazka(X.soubor).pdOdeslani.varianty[vid]]);
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const n2 = await odesl({ ...zaklad(X), akce: 'nahled' }, cP);
  test('R5: náhled po chybě dál nabízí smazání (jde zopakovat)', n2.op30 && n2.op30.smazatWord.length === 1, n2.op30);
  const s2 = await odesl({ ...zaklad(X), akce: 'soubor', obsah: await docx(11) }, cP);
  test('R4: opakovaný krok „soubor“ smazání zopakuje → smazano, nový Word se znovu nenahraje', s2.status === 200 && s2.uz === true
    && !aktivni(X.deal.id).some((f) => f.id === w.id) && zakazka(X.soubor).pdOdeslani.varianty[vid].predchozi[0].stav === 'smazano'
    && aktivni(X.deal.id).length === 1, [s2, aktivni(X.deal.id).map((f) => f.id)]);
  const s3 = await odesl({ ...zaklad(X), akce: 'soubor', obsah: await docx(11) }, cP);
  test('R4: po smazání další krok nic nemaže a stav „smazano“ drží', s3.status === 200 && !s3.stareWordy
    && zakazka(X.soubor).pdOdeslani.varianty[vid].predchozi[0].stav === 'smazano', s3);
}
{ /* R4: soubor zmizí mezi GET a DELETE (souběh / ruční smazání) → 404 = „už není“, ne chyba. */
  const X = await odeslanaZakazka();
  await zapisAWord(X);
  const w = aktivni(X.deal.id)[0];
  await oprav(X.soubor, cP); await znovuVytiskni(X.soubor);
  SIM.pdSimNastav({ poPozadavku: (x) => { if (x === 'DELETE /api/v1/files/' + w.id) D().soubory.find((f) => f.id === w.id).active_flag = false; } });
  k = await zapisAWord(X, 13);
  SIM.pdSimNastav({ poPozadavku: null });
  const pr = zakazka(X.soubor).pdOdeslani.varianty[zakazka(X.soubor).varianty[0].id].predchozi[0];
  test('R4: DELETE 404 (soubor mezitím zmizel) → „ponechano: už není“, ne chyba', k.s.status === 200 && pr.stav === 'ponechano' && /už není/.test(pr.duvod), [k.s, pr]);
}
{ /* R5: starý Word „ponechano“ (přejmenovaný) — další náhled už smazání neslibuje. */
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const n = await odesl({ ...zaklad(Q), akce: 'nahled' }, cP);
  test('R5: náhled po „ponechano“ smazání neslibuje', n.status === 200 && !(n.op30 && n.op30.smazatWord.length), n.op30);
}

{ /* R4 souběh: druhý krok „soubor“ mezitím starý Word smazal a zapsal „smazano“ — tento krok to nepřepíše. */
  for (const [popis, skryt] of [['DELETE vrátí 404', true], ['oba smazali (DELETE projde)', false]]) {
    const X = await odeslanaZakazka();
    await zapisAWord(X);
    const w = aktivni(X.deal.id)[0];
    await oprav(X.soubor, cP); await znovuVytiskni(X.soubor);
    const vid = zakazka(X.soubor).varianty[0].id;
    /* GET detailu: souběžný krok mezitím zapsal „smazano“; DELETE pak (při skrytí) najde soubor smazaný → 404. */
    SIM.pdSimNastav({ poPozadavku: (x) => {
      if (x === 'GET /api/v1/files/' + w.id) {
        const z = zakazka(X.soubor); const e = z.pdOdeslani && z.pdOdeslani.varianty[vid];
        if (e && e.predchozi && e.predchozi[0]) { e.predchozi[0].stav = 'smazano'; zapisZakazku(X.soubor, z); }
      }
      if (skryt && x === 'DELETE /api/v1/files/' + w.id) D().soubory.find((y) => y.id === w.id).active_flag = false;
    } });
    k = await zapisAWord(X, 17);
    SIM.pdSimNastav({ poPozadavku: null });
    const pr = zakazka(X.soubor).pdOdeslani.varianty[vid].predchozi[0];
    test('R4 souběh (' + popis + '): zapsané „smazano“ zůstane', k.s.status === 200 && pr.stav === 'smazano', [k.s.stareWordy, pr]);
  }
}

/* ---------- 8. DOREVIZE FABLE 4 (D1, D2) ---------- */
puvodniLog('\n===== 8. DOREVIZE D1, D2 =====\n');
{ /* D1: druhá varianta s toutéž příponou jako odemčená (op30), rovnou zamčená → 403. */
  const X = await odeslanaZakazka();
  await oprav(X.soubor, cP);
  const z = klient(X.soubor); const a = z.varianty[0];
  const w = zam.klonujVariantu(z, a.id);
  w.pripona = a.pripona;
  zamkni(z, w);
  r = await uloz(X.soubor, z, cP);
  test('D1: druhá varianta s číslem odemčené (op30) nabídky, rovnou zamčená → 403', r.status === 403 && /už nese jiná varianta/.test(r.chyba)
    && !zakazka(X.soubor).varianty.some((x) => x.zamek && x.zamek.zamceno), r);
  const Y = await odeslanaZakazka();
  const zy = klient(Y.soubor); const ay = zy.varianty[0];
  const wy = zam.klonujVariantu(zy, ay.id); wy.pripona = ay.pripona; zamkni(zy, wy);
  r = await uloz(Y.soubor, zy, cP);
  test('D1: nová varianta s číslem jiné ODESLANÉ (zamčené) varianty → 403', r.status === 403 && /už nese jiná varianta/.test(r.chyba), r);
  const zk2 = klient(Y.soubor); const wk = zam.klonujVariantu(zk2, zk2.varianty[0].id); zamkni(zk2, wk);
  r = await uloz(Y.soubor, zk2, cP);
  test('D1: klon s vlastním číslem se zamknout smí → 200', r.status === 200 && zakazka(Y.soubor).varianty.filter((x) => x.zamek && x.zamek.zamceno).length === 2, r);
}
{ /* D2: záznamy protokolu o opravě z těla požadavku se zahodí, platí uložené. */
  const X = await odeslanaZakazka();
  await oprav(X.soubor, cP);
  const puvodni = (zakazka(X.soubor).protokol || []).filter((p) => p.kde === 'Oprava v lhůtě 30 min');
  const z = klient(X.soubor);
  z.protokol = (z.protokol || []).map((p) => (p.kde === 'Oprava v lhůtě 30 min' ? Object.assign({}, p, { co: 'Přepsáno klientem' }) : p))
    .concat([{ id: 'zpodvrh1', kdy: new Date().toISOString(), kdo: 'Podvrh', kde: 'Oprava v lhůtě 30 min', co: 'Odemčeno k opravě v lhůtě 30 min: podvrh' }]);
  r = await uloz(X.soubor, z, cP);
  const ted = (zakazka(X.soubor).protokol || []).filter((p) => p.kde === 'Oprava v lhůtě 30 min');
  test('D2: přepsaný a podvržený záznam o opravě se zahodí, zůstane uložený', r.status === 200 && ted.length === 1 && puvodni.length === 1
    && JSON.stringify(ted[0]) === JSON.stringify(puvodni[0]), ted);
}

{ /* #890 OP30-N1 (9. 12. 2026): NOVÁ zakázka založená v prohlížeči nemá autora — server ho
   * zapíše z relace a odpověď uložení ho musí vrátit, jinak prohlížeč do znovuotevření
   * nepozná, že pruh „Opravit nabídku“ patří přihlášenému (op30Posud porovnává autora). */
  const fs = await import('node:fs');
  const ui = fs.readFileSync(new URL('../src/ui/online_ui.js', import.meta.url), 'utf8');
  const i = ui.indexOf('function onlineAutorZeServeru(');
  const prevezmi = i >= 0 ? new Function(ui.slice(i, ui.indexOf('\n}\n', i) + 2) + '\nreturn onlineAutorZeServeru;')() : () => false;
  test('#890: onlineAutorZeServeru je v online_ui.js', i >= 0);
  G.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.novaZakazka();
  delete G.cenikDnesniProVariantu;
  z.cislo = '2026 - OPR - CN - 0890'; z.nazevAkce = 'Nová zakázka OP30-N1';
  const v = z.varianty[0];
  v.data.cenik = kopie(platny().cenik); v.data.proj.cenik = kopie(platny().cenikProj);   // přepočteno podle platného ceníku
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  test('#890: nová zakázka v prohlížeči autora nemá', !z.autor, z.autor);
  zamkni(z, v);
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cP);
  const o = { status: r.status, ...(await r.json()) };
  const ulozena = o.soubor ? zakazka(o.soubor) : null;
  test('#890: nová zakázka s prvním tiskem se uloží (200)', o.status === 200 && ulozena && ulozena.autor === PETRA, [o.status, o.chyba]);
  test('#890: odpověď uložení nese autora a jeho jméno z relace', o.autor === PETRA && o.autorJmeno === 'Petra Ukázková', { autor: o.autor, autorJmeno: o.autorJmeno });
  const zv = z.varianty[0];
  if (o.zamkyPrijato && o.zamkyPrijato[zv.id]) zv.zamek.prijato = o.zamkyPrijato[zv.id];
  const pred = zam.op30Posud(z, zv, { email: PETRA }, Date.now());
  test('#890: bez převzetí autora prohlížeč pruh opravy nenabídne (původní vada)', !pred.smi && /jen její autor/.test(pred.duvod), pred);
  const zmena = prevezmi(z, o);
  const po = zam.op30Posud(z, zv, { email: PETRA }, Date.now());
  test('#890: po převzetí autora ze serveru autor pruh opravy hned vidí', zmena === true && z.autor === PETRA && po.smi && po.zbyvaMs > 29 * MIN, po);
  test('#890: cizí uživatel pruh nevidí ani po převzetí', !zam.op30Posud(z, zv, { email: 'obch.cizi.op30@priklad.cz' }, Date.now()).smi);
  /* Uloží-li cizí obchodník (smí-li vůbec), odpověď nese dál PŮVODNÍHO autora, ne jeho. */
  const zc = klient(o.soubor);
  const rc = await uloz(o.soubor, zc, cC);
  test('#890: odpověď nikdy nevrátí jako autora toho, kdo ukládá cizí zakázku', rc.status !== 200 || rc.autor === PETRA, [rc.status, rc.autor, rc.chyba]);
  const za = klient(o.soubor);
  const ra = await uloz(o.soubor, za, cA);
  test('#890: správce uloží cizí zakázku — odpověď nese autora zakázky', ra.status === 200 && ra.autor === PETRA, [ra.status, ra.autor, ra.chyba]);
  test('#890: starší server bez pole → prohlížeč nic nemění', prevezmi({ autor: 'x@priklad.cz' }, { ok: true }) === false && prevezmi(null, { autor: 'a' }) === false);
  const zj = { autor: 'a@priklad.cz', autorJmeno: 'Staré' };
  test('#890: jméno autora převezme, chybějící smaže', prevezmi(zj, { autor: 'a@priklad.cz' }) === true && !('autorJmeno' in zj));
  test('#890: uložení předává odpověď do okna i do „naposledy uloženo“', /onlineAutorZeServeru\(ZAK, o\)/.test(ui)
    && /onlineAutorZeServeru\(z, odpoved\)/.test(ui) && /onlineOdeslanoSRazitkem\(odeslanoText, o\.razitko, o\.zamkyPrijato, o\)/.test(ui));
}

test('do sítě za celý běh nic', venku.length === 0, venku);
puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL' + (fail ? '\nSelhalo:\n  ' + selhalo.join('\n  ') : ''));
process.exit(fail ? 1 : 0);
