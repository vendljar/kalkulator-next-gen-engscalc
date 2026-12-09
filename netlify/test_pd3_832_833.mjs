/* ============================================================
 * PD3 #832 (K70-B3) a #833 (K70-B4) — číslo varianty v dealu a řídící varianta
 *
 * #832: odeslání / prodej varianty 2 zapíše do dealu CN „….2“. Webhook ho
 *   neuznával (přípona jen s písmenem VZ) → opakované „Vygenerovat nabídku“
 *   skončilo 409; prodej uznal i neexistující „.7“. Teď webhook, prodej
 *   i odeslání uznají číselnou příponu JEN existující varianty; neexistující
 *   = jasná věta „… ukazuje na variantu .7, kterou kalkulace … nemá“.
 * #833: odeslání ne-řídící varianty zapisovalo do dealu hodnotu, CN a KL té
 *   varianty. Teď deal ukazuje VŽDY řídící: ne-řídící = jen poznámka
 *   (jenPoznamka, neRidici v náhledu); po přepnutí řídící (běžné uložení
 *   zakázky) se zapíše vše. Řídící bere server z uložené zakázky.
 * Spuštění: node netlify/test_pd3_832_833.mjs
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
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'pd3-832' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi832@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi832@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DNES = OBJ.objDnes();
const zamkni = (z, v) => zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test PD3',
  cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pd3-832'), snimek: zam.zamekSnimekSpocti(v) });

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
/* Druhá varianta (klon, přípona 2) do uložené zakázky. */
async function pridejVariantu2(soubor) {
  const g = zakazka(soubor);
  const z = zk.importZakazka(kopie(g));
  const v2 = kopie(z.varianty[0]);
  Object.assign(v2, { id: 'v2pd3', nazev: 'Varianta B', pripona: 2, ridici: false });
  delete v2.zamek; delete v2.prodano;
  z.varianty.push(v2);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('varianta 2 ' + JSON.stringify(r));
}
const protokol = (soubor) => (zakazka(soubor).protokol || []).map((p) => p.co);
const TEXT_CHYBI = /ukazuje na variantu \.7, kterou kalkulace .+ nemá\. Nic se nezměnilo — opravte číslo nabídky v Pipedrive\./;

/* ---------- #832: čistá logika ---------- */
puvodniLog('\n===== #832 LOGIKA =====\n');
{
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 8320';
  { const v2 = Object.assign(kopie(z.varianty[0]), { id: 'v2' }); delete v2.pripona; z.varianty.push(v2); }          // starší varianta bez pole pripona → .2 podle pořadí
  const C = z.cislo;
  test('webhook: „….2“ bez písmene sedí, když zakázka variantu 2 má (i bez pole pripona)', W.pdWebhookCisloSedi(C, C + '.2', z) === true);
  test('webhook: „….7“ bez varianty 7 nesedí', W.pdWebhookCisloSedi(C, C + '.7', z) === false);
  test('prodej: „….2“ sedí, „….7“ NE (dřív prošlo)', PP.pdProdejCnSedi(C, C + '.2', z) === true && PP.pdProdejCnSedi(C, C + '.7', z) === false);
  test('pdWebhookCisloVariantaChybi: .7 → 7, .2 → 0, cizí číslo → 0, přesné → 0',
    W.pdWebhookCisloVariantaChybi(C, C + '.7', z) === 7 && W.pdWebhookCisloVariantaChybi(C, C + '.2', z) === 0
    && W.pdWebhookCisloVariantaChybi(C, 'CN-99999', z) === 0 && W.pdWebhookCisloVariantaChybi(C, C, z) === 0);
  test('pdWebhookCisloVariantaChybi s písmenem: „….7-B“ → 7', W.pdWebhookCisloVariantaChybi(C, C + '.7-B', z) === 7);
  test('cizí číslo s příponou „CN-99999.2“ nesedí', W.pdWebhookCisloSedi(C, 'CN-99999.2', z) === false && PP.pdProdejCnSedi(C, 'CN-99999.2', z) === false);
  test('věta neexistující varianty', TEXT_CHYBI.test(W.pdWebhookVariantaChybiText(C + '.7', 7, C)));
}

/* ---------- #832: webhook, prodej, odeslání ---------- */
puvodniLog('\n===== #832 WEBHOOK / PRODEJ / ODESLÁNÍ =====\n');
const A = await prodanaZakazka(false);
await pridejVariantu2(A.soubor);
const CIS = zakazka(A.soubor).cislo;
nastavCn(A.deal.id, CIS + '.2');
let r = await zavolejWebhook(A.deal.id);
test('webhook: deal s CN „….2“ (odeslaná varianta 2) → opakované Vygenerovat nabídku projde (dřív 409)', r.status === 200 && r.ok && r.soubor === A.soubor, r);
nastavCn(A.deal.id, CIS + '.7');
r = await zavolejWebhook(A.deal.id);
test('webhook: CN „….7“ (varianta neexistuje) → 409 s jasnou větou', r.status === 409 && TEXT_CHYBI.test(r.chyba), r);
nastavCn(A.deal.id, 'CN-99999');
r = await zavolejWebhook(A.deal.id);
test('webhook: cizí CN → 409 „Deal patří jiné nabídce“ (beze změny)', r.status === 409 && /Deal patří jiné nabídce/.test(r.chyba), r);
{
  const v = zakazka(A.soubor).varianty[0];
  nastavCn(A.deal.id, CIS + '.7');
  r = await odeslani({ soubor: A.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'nahled' });
  test('odeslání: náhled s CN „….7“ → zastaveno jasnou větou, ne „patří nabídce“', r.status === 200 && TEXT_CHYBI.test(r.zastaveno) && !r.cizi, [r.status, r.zastaveno, r.chyba]);
  nastavCn(A.deal.id, CIS + '.2');
  r = await odeslani({ soubor: A.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'nahled' });
  test('odeslání: náhled s CN „….2“ → náš deal (bez zastavení)', r.status === 200 && !r.zastaveno && !r.cizi, [r.status, r.zastaveno, r.chyba]);
}
{
  const g = zakazka(A.soubor);
  const a = zk.importZakazka(kopie(g));
  if (OBJ.prodNastav(a, a.varianty[0], DNES, { kdo: PETRA })) throw new Error('prodNastav');
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!u.ok) throw new Error('prodej ' + JSON.stringify(u));
  nastavCn(A.deal.id, CIS + '.7');
  let n = await prodej({ soubor: A.soubor, akce: 'nahled' }, cP);
  test('prodej: náhled s CN „….7“ → zastaveno jasnou větou, bez převzetí (dřív bral jako náš)', n.status === 200 && TEXT_CHYBI.test(n.zastaveno) && !n.cizi, [n.status, n.zastaveno]);
  const pred = patche().length;
  r = await prodej({ soubor: A.soubor, akce: 'zapis', otisk: n.otisk, prevzit: true }, cP);
  test('prodej: zápis s CN „….7“ → 409 zastaveno i s prevzit, žádný PATCH', r.status === 409 && TEXT_CHYBI.test(r.chyba) && patche().length === pred, r);
  nastavCn(A.deal.id, CIS + '.2');
  n = await prodej({ soubor: A.soubor, akce: 'nahled' }, cP);
  test('prodej: náhled s CN „….2“ → náš deal', n.status === 200 && !n.zastaveno && !n.cizi, [n.status, n.zastaveno, n.cizi]);
}

/* ---------- #833: deal ukazuje řídící variantu ---------- */
puvodniLog('\n===== #833 ŘÍDÍCÍ VARIANTA PŘI ODESLÁNÍ =====\n');
const B = await prodanaZakazka(false);
{
  /* varianta 2 odeslaná (zamčená tiskem), řídící zůstává varianta 1 */
  const g = zakazka(B.soubor);
  const z = zk.importZakazka(kopie(g));
  const v2 = kopie(z.varianty[0]);
  Object.assign(v2, { id: 'v2pd3b', nazev: 'Varianta B', pripona: 2, ridici: false });
  delete v2.zamek; delete v2.prodano;
  v2.data.ock.zadani.zdvih = 12;   // jiná cena než varianta 1
  z.varianty.push(v2);
  zamkni(z, z.varianty[1]);
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!u.ok) throw new Error('varianta 2 B ' + JSON.stringify(u));
}
const CISB = zakazka(B.soubor).cislo;
nastavCn(B.deal.id, '');
const varB = (id) => zakazka(B.soubor).varianty.find((x) => x.id === id);
const telo = (x, akce, navic = {}) => Object.assign({ soubor: B.soubor, varianta: x.id, zamekKdy: x.zamek.kdy, akce }, navic);
const v1B = zakazka(B.soubor).varianty[0], v2B = varB('v2pd3b');
test('(příprava) řídící je varianta 1, varianta 2 odeslaná', !!v1B.ridici && !v2B.ridici && v2B.zamek && v2B.zamek.zamceno);
let n = await odeslani(telo(v2B, 'nahled', { ridici: true, neRidici: false }));   // podvrh z prohlížeče se ignoruje
test('ne-řídící: náhled → jenPoznamka „odeslaná varianta není řídící“ s číslem řídící, neRidici.ridici = varianta 1',
  n.status === 200 && /^odeslaná varianta není řídící — .*zůstávají z řídící varianty .+, zapíše se jen poznámka/.test(n.jenPoznamka)
  && n.neRidici && n.neRidici.ridici.id === v1B.id && n.neRidici.ridici.cislo === CISB, [n.status, n.jenPoznamka, n.neRidici, n.chyba]);
test('ne-řídící: žádný řádek „zapíše se“ (hodnota, CN, KL, fáze ponechány)', (n.radky || []).every((r) => !r.posle)
  && (n.radky || []).some((r) => r.stav === 'ponechano' && /není řídící/.test(r.duvod || '')), (n.radky || []).filter((r) => r.posle).map((r) => r.klic));
const dealPredB = kopie(D().dealy.find((d) => d.id === B.deal.id));
let pred = patche().length, predPoz = pozadavky().length;
let r2 = await odeslani(telo(v2B, 'zapis', { otisk: n.otisk }));
const dealPoB = D().dealy.find((d) => d.id === B.deal.id);
test('ne-řídící: zápis → 200, žádný PATCH dealu, hodnota/CN/fáze beze změny', r2.status === 200 && r2.stav === 'zapsano' && patche().length === pred
  && dealPoB.value === dealPredB.value && dealPoB.stage_id === dealPredB.stage_id && (dealPoB.custom_fields[HASH_CN] || '') === '', [r2.status, r2.chyba, patche().length - pred]);
test('ne-řídící: poznámka o odeslané nabídce k dealu založena', pozadavky().slice(predPoz).some((x) => /^POST \/api\/v1\/notes/.test(x)) && r2.poznamka !== 'chyba', pozadavky().slice(predPoz));
test('ne-řídící: protokol „údaje dealu beze změny (odeslaná varianta není řídící)“', protokol(B.soubor).some((t) => /údaje dealu beze změny \(odeslaná varianta není řídící\)/.test(t)), protokol(B.soubor).slice(-1));
n = await odeslani(telo(v1B, 'nahled'));
test('řídící varianta 1: náhled bez neRidici, hodnota dealu se zapíše', n.status === 200 && !n.neRidici && !n.jenPoznamka
  && (n.radky || []).some((r) => r.klic === 'hodnotaDealu' && r.posle), [n.status, n.jenPoznamka, n.chyba]);
{
  /* „Ano“: prohlížeč přepne řídící (nastavRidici) a uloží zakázku běžnou cestou. */
  const g = zakazka(B.soubor);
  const z = zk.importZakazka(kopie(g));
  zk.nastavRidici(z, 'v2pd3b');
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  test('„Ano“: uložení s řídící variantou 2 projde', u.ok, u);
  /* Protokol změn píše při uložení prohlížeč (onlineUloz → protokolZapisTed → protokolRozdil) — jako u ruční volby řídící. */
  const rozdil = typeof G.protokolRozdil === 'function' ? G.protokolRozdil(zk.importZakazka(kopie(g)), z) : [];
  test('„Ano“: protokolRozdil zachytí přepnutí řídící varianty (záznam při uložení z prohlížeče)',
    rozdil.some((x) => /řídící/i.test(String(x.co) + ' ' + JSON.stringify(x))), rozdil.slice(0, 3));
}
const v2Bn = varB('v2pd3b');
n = await odeslani(telo(v2Bn, 'nahled'));
test('po přepnutí: varianta 2 je řídící → náhled bez neRidici, hodnota a CN „….2“ se zapíšou', n.status === 200 && !n.neRidici && !n.jenPoznamka
  && (n.radky || []).some((r) => r.klic === 'hodnotaDealu' && r.posle) && (n.radky || []).some((r) => r.klic === 'cisloNabidky' && r.posle && /\.2$/.test(r.hodnotaText || '')),
  [n.status, n.jenPoznamka, (n.radky || []).filter((r) => r.posle).map((r) => r.klic + '=' + r.hodnotaText)]);
pred = patche().length;
r2 = await odeslani(telo(v2Bn, 'zapis', { otisk: n.otisk }));
test('po přepnutí: zápis → PATCH dealu s hodnotou a CN varianty 2', r2.status === 200 && patche().length === pred + 1
  && D().dealy.find((d) => d.id === B.deal.id).custom_fields[HASH_CN] === CISB + '.2', [r2.status, r2.chyba, D().dealy.find((d) => d.id === B.deal.id).custom_fields[HASH_CN]]);
/* Revize Fable N4: řídící změněna mezi náhledem a zápisem → 409, nic se nezapsalo. */
{
  const nN4 = await odeslani(telo(varB(v1B.id), 'nahled'));
  const g = zakazka(B.soubor); const z = zk.importZakazka(kopie(g)); zk.nastavRidici(z, v1B.id);
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  const predN4 = patche().length, predPoz = pozadavky().filter((x) => /^POST \/api\/v1\/notes/.test(x)).length;
  const rN4 = await odeslani(telo(varB(v1B.id), 'zapis', { otisk: nN4.otisk }));
  test('řídící změněna mezi náhledem a zápisem → 409 zmeneno, žádný PATCH ani poznámka', u.ok && nN4.neRidici && rN4.status === 409 && rN4.kod === 'zmeneno'
    && patche().length === predN4 && pozadavky().filter((x) => /^POST \/api\/v1\/notes/.test(x)).length === predPoz, [u.ok, rN4.status, rN4.kod]);
  /* zpět: řídící varianta 2 (navazující testy) */
  const g2 = zakazka(B.soubor); const z2 = zk.importZakazka(kopie(g2)); zk.nastavRidici(z2, 'v2pd3b');
  await post(zakazky, 'http://x/api/zakazky', { zakazka: z2, ocekavaneRazitko: g2.uloRazitko }, cP);
}
n = await odeslani(telo(varB(v1B.id), 'nahled'));
test('teď je ne-řídící varianta 1 → jen poznámka (deal ukazuje řídící 2)', n.status === 200 && n.neRidici && n.neRidici.ridici.id === 'v2pd3b'
  && (n.radky || []).every((r) => !r.posle), [n.status, n.neRidici]);
test('webhook po zápisu „….2“ (varianta 2 řídící) projde (#832)', (await zavolejWebhook(B.deal.id)).status === 200);
test('pdOdeslaniRidici: bez flagu = první varianta; prázdná zakázka = null', (await import('./functions/pd_odeslani.mjs')).pdOdeslaniRidici({ varianty: [{ id: 'a' }, { id: 'b' }] }).id === 'a'
  && (await import('./functions/pd_odeslani.mjs')).pdOdeslaniRidici({ varianty: [] }) === null);

/* ---------- #895 PDR1: zakázka bez čísla OPR / OVP — odeslání nezapíše nic ---------- */
puvodniLog('\n===== #895 ODESLÁNÍ BEZ ČÍSLA =====\n');
{
  const C = await prodanaZakazka(false);
  const puvodni = pamet.get('zakazky/z/' + C.soubor);
  const g = zakazka(C.soubor);
  g.cislo = ''; delete g.jenOck; delete g.jenProj;
  if (g.projHlavicka) g.projHlavicka.cislo = '';
  zapisZakazku(C.soubor, g);
  nastavCn(C.deal.id, '');
  const v = zakazka(C.soubor).varianty[0];
  const predP = patche().length;
  const n5 = await odeslani({ soubor: C.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'nahled' });
  test('#895: náhled odeslání zakázky bez čísla (deal bez CN) → zastaveno „nemá číslo OPR ani OVP“', n5.status === 200
    && /nemá číslo OPR \(realizace\) ani OVP \(projekce\)/.test(n5.zastaveno || ''), [n5.status, n5.zastaveno, n5.chyba]);
  const r5 = await odeslani({ soubor: C.soubor, varianta: v.id, zamekKdy: v.zamek.kdy, akce: 'zapis', otisk: n5.otisk });
  test('#895: zápis odeslání bez čísla → 409 zastaveno, žádný PATCH', r5.status === 409 && r5.kod === 'zastaveno' && patche().length === predP, [r5.status, r5.kod]);
  pamet.set('zakazky/z/' + C.soubor, puvodni);
}

test('do sítě za celý běh nic', venku.length === 0, venku);
puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (fail) { puvodniLog('Selhalo:\n  ' + selhalo.join('\n  ')); process.exit(1); }
