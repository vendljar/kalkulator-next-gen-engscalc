/* ============================================================
 * KLP — KL-I1 (#846): „CN-<id téhož dealu>“ od automatizace při ODESLÁNÍ
 * nabídky a ve WEBHOOKU (simulátor, harness jako test_pd3_832_833.mjs).
 *  A) odeslání řídící varianty, deal s CN-<vlastní id>: bez zastavení,
 *     řádek CN s důvodem, zápis přepíše CN číslem kalkulace;
 *  B) CN-<jiné id> dál zastaví („Deal patří nabídce …“);
 *  C) ne-řídící varianta (#833): CN-<id> se nepřepisuje (jen poznámka);
 *  D) webhook navázané kalkulace s CN-<id>: 200, číslo kalkulace beze změny;
 *     cizí CN dál 409;
 *  E) webhook deal BEZ kalkulace s CN-<id>: dnešní chování (#553) — založí
 *     kalkulaci s číslem „CN-<id>“; jen se hlásí (INFO), neopravuje se.
 * Pojistka: před KLP selže A (zastaveno „Deal patří nabídce CN-…“) a D (409).
 * Spuštění: node netlify/test_klp_pd_odeslani.mjs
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
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'klp846o' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi846@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi846@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DNES = OBJ.objDnes();
const zamkni = (z, v) => zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test KLP',
  cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-klp846o'), snimek: zam.zamekSnimekSpocti(v) });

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


const W = await import('./lib/pd_webhook.mjs');
const { default: odeslaniFn } = await import('./functions/pd_odeslani.mjs');
const odeslani = async (telo, cookie = cP) => {
  const r = await post(odeslaniFn, 'http://x/api/pd/odeslani', telo, cookie);
  return { status: r.status, ...JSON.parse(await r.text()) };
};
const zavolejWebhook = async (dealId) => {
  const r = await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId }) }));
  return { status: r.status, ...(await r.json()) };
};
const nastavCn = (dealId, cn) => { D().dealy.find((d) => d.id === dealId).custom_fields[HASH_CN] = cn; };

const PW = W;

/* ---------- A) odeslání řídící varianty, CN-<vlastní id> ---------- */
puvodniLog('\n===== A) odeslání s CN-<id dealu> =====\n');
const A = await prodanaZakazka(false);
const CIS = zakazka(A.soubor).cislo;
nastavCn(A.deal.id, 'CN-' + A.deal.id);
let v = zakazka(A.soubor).varianty[0];
let n = await odeslani({ soubor: A.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'nahled' });
test('A náhled: CN-<id> nezastaví a není cizí', n.status === 200 && !n.zastaveno && !n.cizi, [n.status, n.zastaveno, n.cizi, n.chyba]);
test('A náhled: řádek Číslo nabídky přepíše CN-<id> s důvodem automatizace', radek(n, 'cisloNabidky').posle === true
  && radek(n, 'cisloNabidky').duvod === PW.PD_CN_VYCHOZI_DUVOD && radek(n, 'cisloNabidky').hodnotaText === CIS, radek(n, 'cisloNabidky'));
let r = await odeslani({ soubor: A.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'zapis', otisk: n.otisk });
test('A zápis: 200, CN v dealu = číslo kalkulace', r.status === 200 && D().dealy.find((d) => d.id === A.deal.id).custom_fields[HASH_CN] === CIS,
  [r.status, r.chyba, D().dealy.find((d) => d.id === A.deal.id).custom_fields[HASH_CN]]);

/* ---------- B) CN-<jiné id> ---------- */
puvodniLog('\n===== B) CN-<jiné id> =====\n');
const B = await prodanaZakazka(false);
nastavCn(B.deal.id, 'CN-' + (B.deal.id + 1));
v = zakazka(B.soubor).varianty[0];
n = await odeslani({ soubor: B.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'nahled' });
test('B CN-<jiné id> → zastaveno „Deal patří nabídce …“, cizí', n.status === 200 && /Deal patří nabídce CN-/.test(n.zastaveno || '') && n.cizi, [n.status, n.zastaveno]);

/* ---------- C) ne-řídící varianta ---------- */
puvodniLog('\n===== C) ne-řídící varianta (#833) =====\n');
{
  const g = zakazka(B.soubor);
  const z = zk.importZakazka(kopie(g));
  const v2 = kopie(z.varianty[0]);
  Object.assign(v2, { id: 'v2klp', nazev: 'Varianta B', pripona: 2, ridici: false });
  delete v2.zamek; delete v2.prodano;
  v2.data.ock.zadani.zdvih = 12;
  z.varianty.push(v2);
  zamkni(z, z.varianty[1]);
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!u.ok) throw new Error('varianta 2 ' + JSON.stringify(u));
  nastavCn(B.deal.id, 'CN-' + B.deal.id);
  const x = zakazka(B.soubor).varianty.find((q) => q.id === 'v2klp');
  n = await odeslani({ soubor: B.soubor, varianta: x.id, zamekKdy: x.zamek.kdy, akce: 'nahled' });
  test('C ne-řídící s CN-<id>: jen poznámka, řádek CN se nezapíše', n.status === 200 && n.neRidici && !n.zastaveno
    && !radek(n, 'cisloNabidky').posle, [n.status, n.zastaveno, radek(n, 'cisloNabidky')]);
  r = await odeslani({ soubor: B.soubor, varianta: x.id, zamekKdy: x.zamek.kdy, akce: 'zapis', otisk: n.otisk });
  test('C ne-řídící: CN v dealu zůstává CN-<id>', r.status === 200 && D().dealy.find((d) => d.id === B.deal.id).custom_fields[HASH_CN] === 'CN-' + B.deal.id,
    [r.status, D().dealy.find((d) => d.id === B.deal.id).custom_fields[HASH_CN]]);
}

/* ---------- D) webhook navázané kalkulace ---------- */
puvodniLog('\n===== D) webhook =====\n');
{
  const C = await prodanaZakazka(false);
  const cis = zakazka(C.soubor).cislo;
  nastavCn(C.deal.id, 'CN-' + C.deal.id);
  r = await zavolejWebhook(C.deal.id);
  test('D webhook navázané kalkulace s CN-<id> → 200, tatáž kalkulace, číslo beze změny', r.status === 200 && r.soubor === C.soubor
    && zakazka(C.soubor).cislo === cis, [r.status, r.chyba, zakazka(C.soubor).cislo]);
  nastavCn(C.deal.id, 'CN-' + (C.deal.id + 7));
  r = await zavolejWebhook(C.deal.id);
  test('D webhook s CN-<jiné id> → 409 „Deal patří jiné nabídce“', r.status === 409 && /Deal patří jiné nabídce/.test(r.chyba), r);
}

/* ---------- E) webhook bez kalkulace s CN-<id> (jen hlášení) ---------- */
puvodniLog('\n===== E) webhook nový deal s CN-<id> (INFO) =====\n');
{
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.pipeline_id === 1 && !pouzite.includes(d.id) && d.owner_id === U[1].id);
  pouzite.push(deal.id);
  nastavCn(deal.id, 'CN-' + deal.id);
  r = await zavolejWebhook(deal.id);
  const z = r.soubor ? zakazka(r.soubor) : null;
  puvodniLog('INFO webhook nového dealu s CN-' + deal.id + ': ' + r.status + ', číslo kalkulace „' + (z ? z.cislo : '') + '“ (dnešní chování #553, jen hlášení)');
  test('E webhook nového dealu s CN-<id>: odpověď 200 nebo srozumitelná chyba (beze změny chování)', r.status === 200 || (r.status >= 400 && !!r.chyba), r);
}

puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) puvodniLog('POZOR: pokus o síť: ' + venku.join(', '));
process.exit(fail || venku.length ? 1 : 0);
