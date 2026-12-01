/* ============================================================
 * #826 (K70-B-I1) — OVĚŘENÍ FÁZE DEALU PO ZÁPISU PRODEJE (PD3, 30. 11. 2026)
 *
 * Automatizace účtu Pipedrive („Povinný kontakt v5“) vrací deal bez kontaktní
 * osoby s telefonem a e-mailem z fáze 26 na 22 ASYNCHRONNĚ (kolo 70B ~4 s).
 * Simulátor ji umí (pdSimNastav({ automatizace })), čas se posouvá hodinami
 * (PD_PRODEJ_HODINY / hodiny simulátoru) — test nečeká skutečné sekundy.
 *   1. automatizace VRÁTÍ: zápis hlásí „overuje“ (fáze NE mezi zapsanými),
 *      ověření před lhůtou automatizace „overuje“, po ní „vracena“ s přesným
 *      textem J. V., záznam prodeje + protokol, opakované ověření bez duplicity;
 *   2. automatizace NEVRÁTÍ: „overuje“ do lhůty, pak „overena“ + protokol;
 *   3. automatizace vrátí POZDĚ (po prvním ověření, před koncem lhůty) → „vracena“;
 *   4. výchozí podmínka (kontakt s telefonem i e-mailem) fázi nevrátí;
 *   5. uložení zakázky z prohlížeče i obnova záznam ověření drží (prodOciste);
 *   6. ověření bez přesunu fáze 409, cizí obchodník 403, jen GET do Pipedrive;
 *   7. čistá logika: verdikt (posun dál není vrácení), další dotaz, cíl.
 * Spuštění: node netlify/test_pd3_826_faze.mjs
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_WEBHOOK_KLIC', 'PIPEDRIVE_ZAPIS',
  'PIPEDRIVE_FAZE_PRODANO', 'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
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
const { default: prodejFn } = await import('./functions/pd_prodej.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const PP = await import('./lib/pd_prodej.mjs');
const { pdHashZNazvu, POLE_DEALU } = await import('./lib/pd_mapa.mjs');
const { pdZapisDealu } = await import('./lib/pd_prevod.mjs');
const { jadro } = await import('./lib/jadro.mjs');
const { JEKLY } = await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
for (const f of ['plan_plateb.js', 'nabidka_proj.js', 'pd_nanecisto.js']) Object.assign(globalThis, require('../src/' + f));
const zk = require('../src/zakazka.js');
const zam = require('../src/zamek.js');
const ZC = require('../src/zkusebni_cenik.js');
const OBJ = require('../src/objednane.js');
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
const texty = [];
async function prodej(telo, cookie) {
  const r = await post(prodejFn, 'http://x/api/pd/prodej', telo, cookie);
  const t = await r.text(); texty.push(t);
  return { status: r.status, ...JSON.parse(t) };
}
const D = () => SIM.pdSimStav().data;
const pozadavky = () => SIM.pdSimStav().pozadavky;
/* PATCH dealu od zápisu prodeje (webhook zapisuje odkaz — ten se nepočítá). */
const jePatchProdeje = (t) => t.pozadavek.startsWith('PATCH /api/v2/deals/') && !/"custom_fields":\{"[0-9a-f]+":"https:\/\/testweb/.test(t.telo);
const tela = () => SIM.pdSimStav().tela.filter(jePatchProdeje);
const patche = () => tela().map((t) => t.pozadavek);
const HASH_CN = pdHashZNazvu('Číslo nabídky (CN)'), HASH_ODKAZ = pdHashZNazvu('Odkaz na kalkulaci');

SIM.pdSimReset();
const U = D().uzivatele;
const PETRA = U[1].email;
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'pd3-826' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi826@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi826@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DNES = OBJ.objDnes();
const zamkni = (z, v) => zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test PD3',
  cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pd3-826'), snimek: zam.zamekSnimekSpocti(v) });

/* Deal Petry → webhook založí kalkulaci (autor Petra, #734) → doplní, vytiskne (zámek), prodá. */
const pouzite = [];
async function prodanaZakazka(prodat = true) {
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && d.stage_id !== 26
    && d.owner_id === U[1].id && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id));
  pouzite.push(deal.id);
  const w = await (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: deal.id }) }))).json();
  if (!w.ok) throw new Error('webhook ' + JSON.stringify(w));
  const soubor = w.soubor;
  let g = zakazka(soubor);
  G.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.importZakazka(kopie(g));
  delete G.cenikDnesniProVariantu;
  delete z.pdCerstva;
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.kryci = { hodnoty: { jmenoPrijmeni: 'Zkušební Kontakt' } };
  zamkni(z, v);
  let r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  if (prodat) {
    g = zakazka(soubor);
    const a = zk.importZakazka(kopie(g));
    if (OBJ.prodNastav(a, a.varianty[0], DNES, { kdo: PETRA })) throw new Error('prodNastav');
    r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
    if (!r.ok) throw new Error('prodej ' + JSON.stringify(r));
  }
  return { soubor, deal: D().dealy.find((d) => d.id === deal.id) };
}
/* Podklad z prohlížeče (texty krycího listu prodané varianty) — jako prodUiPodklad. */
function podklad(soubor) {
  const z = zk.importZakazka(kopie(zakazka(soubor)));
  const p = OBJ.prodStav(z);
  const k = kopie(z);
  (k.varianty || []).forEach((x) => { x.ridici = x.id === p.v.id; });
  k.aktivni = p.v.id;
  const pod = G.pdnPodklad(k, JEKLY, { faze: 'prodano' });
  return { strany: pod.strany, zdroje: pod.zdroje };
}
const cenaProdane = (soubor) => { const z = zk.importZakazka(kopie(zakazka(soubor))); const v = OBJ.prodStav(z).v;
  return Math.round(G.cenaNabidkyOck(G.vypocetZ(v, JEKLY), v.data.sleva, v.data.zaokr).cena * 100) / 100; };
const radek = (d, k) => (d.radky || []).find((x) => x.klic === k) || {};
const pdStav = (soubor) => { const z = zakazka(soubor); const p = OBJ.prodStav(z); return p && p.prodano.pipedrive; };


let POSUN = 0;
const ZAKLAD = Date.now();   // zastavené hodiny: čas běží jen posunem
PP.PD_PRODEJ_HODINY.ted = () => ZAKLAD + POSUN;
SIM.pdSimNastav({ hodiny: () => ZAKLAD + POSUN });
const protokol = (soubor) => (zakazka(soubor).protokol || []).map((p) => p.co);
const TEXT = 'Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem';
const dealNyni = (id) => D().dealy.find((d) => d.id === id);
/* Prodaná zakázka → náhled → zápis (fáze 26). Vrací odpověď zápisu. */
async function zapis(Z, cookie = cP) {
  const n = await prodej({ soubor: Z.soubor, akce: 'nahled' }, cookie);
  if (n.status !== 200) throw new Error('náhled ' + JSON.stringify(n).slice(0, 300));
  return prodej({ soubor: Z.soubor, akce: 'zapis', otisk: n.otisk }, cookie);
}
const overeni = (Z, cookie = cP) => prodej({ soubor: Z.soubor, akce: 'overeni' }, cookie);

/* ---------- 1. AUTOMATIZACE VRÁTÍ FÁZI ---------- */
puvodniLog('\n===== 1. AUTOMATIZACE VRÁTÍ FÁZI (26 → 22 za 4 s) =====\n');
SIM.pdSimNastav({ automatizace: { zFaze: 26, naFazi: 22, poMs: 4000, kdyz: () => true } });
const A = await prodanaZakazka();
let r = await zapis(A);
test('zápis → 200 zapsano, fáze NENÍ mezi zapsanými, faze „overuje“, první ověření za 3 s',
  r.status === 200 && r.stav === 'zapsano' && !r.zapsano.includes('Fáze dealu') && r.faze === 'overuje' && r.overeniZaMs === 3000, r);
test('deal hned po zápisu ve fázi 26 (PATCH prošel)', dealNyni(A.deal.id).stage_id === 26, dealNyni(A.deal.id).stage_id);
let pz = pdStav(A.soubor);
test('záznam prodeje: zapsano + faze { overuje, cil 26 }', pz.stav === 'zapsano' && pz.faze && pz.faze.stav === 'overuje' && pz.faze.cil === 26
  && Array.isArray(pz.faze.dal), pz);
test('protokol zápisu: „Fáze dealu (ověří se čtením dealu)“', protokol(A.soubor).some((t) => /Fáze dealu \(ověří se čtením dealu\)/.test(t)), protokol(A.soubor).slice(-1));
let pred = pozadavky().length;
const razPred = zakazka(A.soubor).uloRazitko;
POSUN = 1000;
r = await overeni(A);
test('ověření po 1 s (automatizace ještě neproběhla) → overuje, dalsiZaMs ≈ 7 s, záznam beze změny',
  r.status === 200 && r.faze === 'overuje' && r.dalsiZaMs === 7000 && zakazka(A.soubor).uloRazitko === razPred, r);
POSUN = 4500;
r = await overeni(A);
test('ověření po 4,5 s (automatizace vrátila 26 → 22) → vracena + PŘESNÝ text J. V.', r.status === 200 && r.faze === 'vracena'
  && r.upozorneni === TEXT && !!r.razitko, r);
pz = pdStav(A.soubor);
test('záznam prodeje: stav zůstává zapsano, faze.stav = vracena', pz.stav === 'zapsano' && pz.faze.stav === 'vracena', pz);
test('protokol zakázky: věta s textem upozornění a čísly fází', protokol(A.soubor).some((t) => t.includes(TEXT) && /fáze v dealu 22, zapsaná 26/.test(t)),
  protokol(A.soubor).slice(-1));
test('ověření jen čte (GET dealu), do Pipedrive nic nezapisuje', pozadavky().slice(pred).every((x) => /^GET /.test(x)) && pozadavky().slice(pred).length >= 2,
  pozadavky().slice(pred));
const pocetProt = protokol(A.soubor).length;
r = await overeni(A);
test('opakované ověření → vracena znovu, protokol bez duplicity', r.faze === 'vracena' && r.upozorneni === TEXT && protokol(A.soubor).length === pocetProt, r);
test('karta prodeje (prodPdFazeText) ukáže přesný text', OBJ.prodPdFazeText(OBJ.prodStav(zakazka(A.soubor)).prodano) === TEXT);

/* ---------- 2. AUTOMATIZACE NEVRÁTÍ ---------- */
puvodniLog('\n===== 2. AUTOMATIZACE NEVRÁTÍ =====\n');
SIM.pdSimNastav({ automatizace: null });
POSUN = 0;
const B = await prodanaZakazka();
r = await zapis(B);
test('zápis B → overuje', r.status === 200 && r.faze === 'overuje', r);
POSUN = 3000;
r = await overeni(B);
test('ověření po 3 s, fáze na místě → overuje (lhůta 8 s neuplynula)', r.faze === 'overuje' && r.dalsiZaMs === 5000, r);
POSUN = 8200;
r = await overeni(B);
test('ověření po 8,2 s → overena, bez upozornění', r.faze === 'overena' && !r.upozorneni && !!r.razitko, r);
test('záznam: faze overena; protokol „fáze zůstala (26)“', pdStav(B.soubor).faze.stav === 'overena'
  && protokol(B.soubor).some((t) => /Ověření fáze dealu \d+ po zápisu prodeje: fáze zůstala \(26\)/.test(t)), [pdStav(B.soubor), protokol(B.soubor).slice(-1)]);
test('karta: „fáze dealu ověřena“', OBJ.prodPdFazeText(OBJ.prodStav(zakazka(B.soubor)).prodano) === 'fáze dealu ověřena');

/* ---------- 3. AUTOMATIZACE VRÁTÍ POZDĚ ---------- */
puvodniLog('\n===== 3. AUTOMATIZACE VRÁTÍ POZDĚ (6 s) =====\n');
SIM.pdSimNastav({ automatizace: { zFaze: 26, naFazi: 22, poMs: 6000, kdyz: () => true } });
POSUN = 0;
const C = await prodanaZakazka();
r = await zapis(C);
POSUN = 3000;
r = await overeni(C);
test('první ověření po 3 s → overuje (deal ještě v 26)', r.faze === 'overuje' && dealNyni(C.deal.id).stage_id === 26, r);
POSUN = 8500;
r = await overeni(C);
test('druhé ověření po 8,5 s → vracena (automatizace proběhla v 6 s)', r.faze === 'vracena' && r.upozorneni === TEXT, r);

/* ---------- 4. VÝCHOZÍ PODMÍNKA: KONTAKT S TELEFONEM I E-MAILEM ---------- */
puvodniLog('\n===== 4. VÝCHOZÍ PODMÍNKA AUTOMATIZACE =====\n');
SIM.pdSimNastav({ automatizace: { zFaze: 26, naFazi: 22, poMs: 1000 } });
POSUN = 0;
const E = await prodanaZakazka();
const osobaE = D().osoby.find((o) => o.id === dealNyni(E.deal.id).person_id);
osobaE.phones = [{ value: '+420 000 000 999', primary: true }];
osobaE.emails = [{ value: 'kontakt.pd3@priklad.cz', primary: true }];
test('simulátor: pdSimBezKontaktu — kontakt s telefonem i e-mailem = false, bez osoby = true',
  SIM.pdSimBezKontaktu(dealNyni(E.deal.id), D()) === false && SIM.pdSimBezKontaktu({ person_id: null }, D()) === true);
r = await zapis(E);
POSUN = 9000;
r = await overeni(E);
test('deal s kontaktem (telefon + e-mail) → automatizace nevrátí → overena', r.faze === 'overena' && dealNyni(E.deal.id).stage_id === 26, r);
SIM.pdSimNastav({ automatizace: null });

/* ---------- 5. ZÁZNAM PŘEŽIJE ULOŽENÍ Z PROHLÍŽEČE A OBNOVU ---------- */
puvodniLog('\n===== 5. ULOŽENÍ A OBNOVA =====\n');
{
  const g = zakazka(A.soubor);
  const a = zk.importZakazka(kopie(g));
  const pv = OBJ.prodStav(a).v.prodano.pipedrive;
  pv.faze = { stav: 'overena', cil: 99, dal: [] };   // podvrh z prohlížeče se nebere
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  test('uložení z prohlížeče → ok, faze zůstává ze serveru (vracena, cil 26)', u.ok && pdStav(A.soubor).faze.stav === 'vracena'
    && pdStav(A.soubor).faze.cil === 26, [u.chyba, pdStav(A.soubor)]);
  const oc = OBJ.prodOciste({ datum: '2026-11-30', pipedrive: { stav: 'zapsano', kdy: 'x', faze: { stav: 'vracena', cil: 26, dal: [27, 'x'], kdy: 'k', navic: 1 } } });
  test('prodOciste (obnova z otisku) drží faze jen v povoleném tvaru', oc.pipedrive.faze && oc.pipedrive.faze.stav === 'vracena'
    && oc.pipedrive.faze.dal.length === 1 && !('navic' in oc.pipedrive.faze), oc);
  test('prodOciste: neznámý stav / chyba zápisu → faze se nedrží',
    !OBJ.prodOciste({ datum: '2026-11-30', pipedrive: { stav: 'zapsano', faze: { stav: 'jiny', cil: 26 } } }).pipedrive.faze
    && !OBJ.prodOciste({ datum: '2026-11-30', pipedrive: { stav: 'chyba', faze: { stav: 'vracena', cil: 26 } } }).pipedrive.faze);
}

/* ---------- 6. KDY SE NEOVĚŘUJE ---------- */
puvodniLog('\n===== 6. ODMÍTNUTÍ =====\n');
POSUN = 0;
const F = await prodanaZakazka();
r = await overeni(F);
test('ověření bez zápisu (stav čeká) → 409', r.status === 409, r);
r = await overeni(B, cC);
test('cizí obchodník → 403', r.status === 403, r);
{
  /* Deal už ve fázi 26 → PATCH fázi neposílá → nic se neověřuje. */
  const G2 = await prodanaZakazka();
  const d = D().dealy.find((x) => x.id === G2.deal.id); d.stage_id = 26;
  r = await zapis(G2);
  test('zápis bez přesunu fáze (deal už v 26) → bez „faze“ v odpovědi i záznamu', r.status === 200 && r.faze === undefined
    && !pdStav(G2.soubor).faze, [r, pdStav(G2.soubor)]);
  r = await overeni(G2);
  test('… a ověření → 409', r.status === 409, r);
}

/* ---------- 6d. ZMĚNA VAZBY NA DEAL (revize Fable N1) ---------- */
puvodniLog('\n===== 6d. ZMĚNA VAZBY NA DEAL =====\n');
{
  POSUN = 0;
  const V = await prodanaZakazka();
  r = await zapis(V);
  test('záznam ověření nese deal zápisu', pdStav(V.soubor).faze && pdStav(V.soubor).faze.deal === String(V.deal.id), pdStav(V.soubor));
  const z = zakazka(V.soubor); z.pdDealId = String(V.deal.id + 1); zapisZakazku(V.soubor, z);
  const pred = pozadavky().length;
  r = await overeni(V);
  test('vazba změněna na jiný deal → 409 jinyDeal, do Pipedrive nic, záznam beze změny', r.status === 409 && r.kod === 'jinyDeal'
    && pozadavky().length === pred && pdStav(V.soubor).faze.stav === 'overuje', [r, pozadavky().slice(pred)]);
}

/* ---------- 6c. STROP OVĚŘENÍ ---------- */
puvodniLog('\n===== 6c. STROP OVĚŘENÍ =====\n');
{
  POSUN = 0;
  const S = await prodanaZakazka();
  r = await zapis(S, cA);   // administrátor: vlastní počítadlo stropu (Petra už ověřovala výš)
  let posledni = null, n = 0;
  for (; n < 40; n++) { posledni = await overeni(S, cA); if (posledni.status === 429) break; }
  test('ověření má strop pokusů za hodinu (429 nejpozději po 30 voláních)', posledni.status === 429 && n <= 30 && /příliš často/.test(posledni.chyba),
    [n, posledni.status, posledni.chyba]);
}

/* ---------- 6b. SOUBĚH: NOVÝ ZÁPIS BĚHEM OVĚŘENÍ ---------- */
puvodniLog('\n===== 6b. SOUBĚH OVĚŘENÍ A NOVÉHO ZÁPISU =====\n');
{
  SIM.pdSimNastav({ automatizace: { zFaze: 26, naFazi: 22, poMs: 1000, kdyz: () => true } });
  POSUN = 0;
  const H = await prodanaZakazka();
  r = await zapis(H);
  POSUN = 2000;
  /* Během čtení dealu v ověření proběhne „nový zápis“ (jiný čas záznamu). */
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: async (p) => {
    if (!jednou || p !== 'GET /api/v2/deals/' + H.deal.id) return;
    jednou = false;
    const z = zakazka(H.soubor); const pz = OBJ.prodStav(z).prodano.pipedrive;
    pz.kdy = new Date(ZAKLAD + 1999).toISOString(); pz.faze = { stav: 'overuje', cil: 26, dal: [] };
    zapisZakazku(H.soubor, z);
  } });
  const prot = protokol(H.soubor).length;
  r = await overeni(H);
  SIM.pdSimNastav({ poPozadavku: null, automatizace: null });
  test('ověření starého zápisu po novém zápisu nepřepíše jeho stav ani protokol', r.status === 200 && r.faze === 'vracena' && !r.razitko
    && pdStav(H.soubor).faze.stav === 'overuje' && protokol(H.soubor).length === prot, [r, pdStav(H.soubor), protokol(H.soubor).length - prot]);
}

/* ---------- 6e. SKUTEČNÁ AUTOMATIZACE „POVINNÝ KONTAKT V5“ (FO #842, snímky J. V. 1. 12.) ---------- */
puvodniLog('\n===== 6e. POVINNÝ KONTAKT V5 =====\n');
{
  SIM.pdSimNastav({ automatizace: SIM.PD_SIM_POVINNY_KONTAKT_V5 });
  POSUN = 0;
  const P = await prodanaZakazka();
  const osoba = D().osoby.find((o) => o.id === dealNyni(P.deal.id).person_id);
  if (osoba) { osoba.phones = []; osoba.emails = []; osoba.phone = ''; osoba.email = ''; }
  r = await zapis(P);
  POSUN = 4500;
  r = await overeni(P);
  const d = dealNyni(P.deal.id);
  test('v5: prodej do 26 bez kontaktu → deal 22, otevřený, poznámka; ověření → vracena s textem J. V.', r.faze === 'vracena' && r.upozorneni === TEXT
    && d.stage_id === 22 && d.status === 'open' && (D().poznamky || []).some((n) => n.deal_id === P.deal.id && /^UPOZORNĚNÍ PIPEDRIVE/.test(n.content)), [r, d.stage_id, d.status]);
  SIM.pdSimNastav({ automatizace: null });
}

/* ---------- 7. ČISTÁ LOGIKA ---------- */
puvodniLog('\n===== 7. ČISTÁ LOGIKA =====\n');
const fazeSeznam = D().faze;
const cil = PP.pdProdejFazeCil(26, fazeSeznam);
test('pdProdejFazeCil(26): cil 26, dal = [] (poslední fáze pipeline)', cil.stav === 'overuje' && cil.cil === 26 && cil.dal.length === 0, cil);
const cil24 = PP.pdProdejFazeCil(24, fazeSeznam);
test('pdProdejFazeCil(24): dal = 25, 26 (jen táž pipeline)', JSON.stringify(cil24.dal) === '[25,26]', cil24);
test('pdProdejFazeCil bez platné fáze → null', PP.pdProdejFazeCil(undefined, fazeSeznam) === null && PP.pdProdejFazeCil(0, fazeSeznam) === null);
test('verdikt: posun dál (25 u cíle 24) po lhůtě = overena', PP.pdProdejFazeVerdikt(cil24, { stage_id: 25 }, 9000) === 'overena');
test('verdikt: dřívější fáze = vracena i před lhůtou', PP.pdProdejFazeVerdikt(cil24, { stage_id: 22 }, 100) === 'vracena');
test('verdikt: na místě před lhůtou = overuje; přesně na lhůtě = overena', PP.pdProdejFazeVerdikt(cil, { stage_id: 26 }, 7999) === 'overuje'
  && PP.pdProdejFazeVerdikt(cil, { stage_id: 26 }, 8000) === 'overena');
test('verdikt: deal bez fáze = overuje (neznámé není vrácené)', PP.pdProdejFazeVerdikt(cil, {}, 99999) === 'overuje');
test('pdProdejFazeDalsi: 0 → 8000, 7900 → 500 (minimum), NaN → 8000', PP.pdProdejFazeDalsi(0) === 8000 && PP.pdProdejFazeDalsi(7900) === 500
  && PP.pdProdejFazeDalsi(NaN) === 8000);
test('text upozornění v serveru = v jádru (objednane.js)', PP.PD_PRODEJ_FAZE_VRACENA === OBJ.PROD_PD_FAZE_VRACENA && OBJ.PROD_PD_FAZE_VRACENA === TEXT);
test('pdProdejStavZaznam: faze jen u zapsano', !!PP.pdProdejStavZaznam('zapsano', '', 'k', null, cil).faze
  && !PP.pdProdejStavZaznam('chyba', 'x', 'k', null, cil).faze);

test('do sítě za celý běh nic', venku.length === 0, venku);
puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (fail) { puvodniLog('Selhalo:\n  ' + selhalo.join('\n  ')); process.exit(1); }
