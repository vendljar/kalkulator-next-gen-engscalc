/* ============================================================
 * FO #842 (K71-I1) — OVĚŘENÍ FÁZE DEALU PO ZÁPISU ODESLÁNÍ NABÍDKY
 * (J. V. 1. 12. 2026: stejné ověření jako po zápisu prodeje #826, jen tam,
 * kde odeslání fázi posouvá dopředu)
 *
 * Automatizace účtu Pipedrive („Povinný kontakt“) vrací deal bez kontaktní
 * osoby s telefonem a e-mailem i z fáze 23 „Nabídka odeslána“ na 22. Simulátor
 * ji umí (pdSimNastav({ automatizace })), čas se posouvá hodinami
 * (PD_PRODEJ_HODINY / hodiny simulátoru) — test nečeká skutečné sekundy.
 *   1. automatizace VRÁTÍ: zápis hlásí „overuje“ (fáze NE mezi zapsanými),
 *      ověření před lhůtou „overuje“, po ní „vracena“ s přesným textem J. V.,
 *      stav varianty + protokol, jen GET, opakované ověření bez duplicity;
 *   2. automatizace NEVRÁTÍ: „overuje“ do lhůty, pak „overena“ + protokol;
 *   3. automatizace vrátí POZDĚ → „vracena“;
 *   4. fáze se neposouvá (deal už v pozdější fázi) → nic se neověřuje, 409;
 *   5. změna vazby na deal → 409 jinyDeal, nic se nečte;
 *   6. uložení z prohlížeče podvrh nepřevezme, Word krok záznam drží, očista;
 *   7. práva 403, strop 429, souběh s novým zápisem nic nepřepíše.
 * Spuštění: node netlify/test_fo_842_faze_odeslani.mjs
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
async function odesl(telo, cookie) {
  const r = await post(odeslaniFn, 'http://x/api/pd/odeslani', telo, cookie);
  const t = await r.text(); texty.push(t);
  return { status: r.status, ...JSON.parse(t) };
}
const D = () => SIM.pdSimStav().data;
const pozadavky = () => SIM.pdSimStav().pozadavky;
const jePatch = (t) => t.pozadavek.startsWith('PATCH /api/v2/deals/') && !/"custom_fields":\{"[0-9a-f]+":"https:\/\/testweb/.test(t.telo);
const tela = () => SIM.pdSimStav().tela.filter(jePatch);
const patche = () => tela().map((t) => t.pozadavek);
const HASH_CN = pdHashZNazvu('Číslo nabídky (CN)'), HASH_ODKAZ = pdHashZNazvu('Odkaz na kalkulaci');

SIM.pdSimReset();
const U = D().uzivatele;
const PETRA = U[1].email;
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'fo842' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi842@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi842@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DEN = zam.zamekDenPraha();   // den zámku (běží i s posunutými hodinami kola)
const DEN_TEXT = DEN.split('-').reverse().map((x) => String(+x)).join('. ');

/* Deal Petry ve fázi `faze` → webhook založí kalkulaci (autor Petra) → doplní
 * a vytiskne cenovou nabídku (první zámek = odeslání) → uloží. */
const pouzite = [];
async function odeslanaZakazka({ faze = 22, typ = 'nabidka' } = {}) {
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());   // strop náhledů (30/h) testuje R12 zvlášť
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1
    && d.owner_id === U[1].id && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id))
    /* Došly-li dealy Petry: další otevřený deal se smyšleným číslem a vlastníkem Petrou. */
    || Object.assign(D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && !pouzite.includes(d.id)
      && !/^(OVP-CN|OPR)/.test(d.title)) || {}, { owner_id: U[1].id, user_id: U[1].id });
  if (!/^CN-\d+ /.test(deal.title)) deal.title = 'CN-' + (600 + pouzite.length) + ' ' + deal.title.replace(/^\S*\s*/, '');
  pouzite.push(deal.id);
  deal.stage_id = faze;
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
  zam.zamkniVariantu(v, { typ, kdy: new Date().toISOString(), kdo: 'Test FO', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-fo842'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN });
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  const u = zakazka(soubor);
  return { soubor, deal: D().dealy.find((d) => d.id === deal.id), varianta: u.varianty[0].id, zamekKdy: u.varianty[0].zamek.kdy };
}
const zaklad = (A) => ({ soubor: A.soubor, varianta: A.varianta, zamekKdy: A.zamekKdy });
const stav = (soubor, varId) => { const z = zakazka(soubor); const r = z.pdOdeslani; if (!r) return null;
  const e = (r.varianty || {})[varId || z.varianty[0].id] || {}; return { ...e, deal: r.deal, poznamka: r.poznamka }; };

let POSUN = 0;
const ZAKLAD = Date.now();   // zastavené hodiny: čas běží jen posunem
PP.PD_PRODEJ_HODINY.ted = () => ZAKLAD + POSUN;
SIM.pdSimNastav({ hodiny: () => ZAKLAD + POSUN });
const protokol = (soubor) => (zakazka(soubor).protokol || []).map((p) => p.co);
const TEXT = 'Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem';
const dealNyni = (id) => D().dealy.find((d) => d.id === id);
async function zapis(A, cookie = cP) {
  const n = await odesl({ ...zaklad(A), akce: 'nahled' }, cookie);
  if (n.status !== 200) throw new Error('náhled ' + JSON.stringify(n).slice(0, 300));
  return odesl({ ...zaklad(A), akce: 'zapis', otisk: n.otisk }, cookie);
}
const overeni = (A, cookie = cP) => odesl({ ...zaklad(A), akce: 'overeni' }, cookie);
const AUTOMAT = (poMs) => SIM.pdSimNastav({ automatizace: { zFaze: 23, naFazi: 22, poMs, kdyz: () => true } });

/* ---------- 1. AUTOMATIZACE VRÁTÍ FÁZI ---------- */
puvodniLog('\n===== 1. AUTOMATIZACE VRÁTÍ FÁZI (23 → 22 za 4 s) =====\n');
AUTOMAT(4000);
const A = await odeslanaZakazka({ faze: 22 });
let r = await zapis(A);
test('zápis → 200 zapsano, fáze NENÍ mezi zapsanými, faze „overuje“, první ověření za 3 s',
  r.status === 200 && r.stav === 'zapsano' && r.zapsano.length > 0 && !r.zapsano.includes('Fáze dealu') && r.faze === 'overuje' && r.overeniZaMs === 3000, r);
test('deal hned po zápisu ve fázi 23 (PATCH prošel)', dealNyni(A.deal.id).stage_id === 23, dealNyni(A.deal.id).stage_id);
let st = stav(A.soubor);
test('stav varianty: pole zapsano + faze { overuje, cil 23, dal, deal zápisu }', st.pole.stav === 'zapsano' && st.faze && st.faze.stav === 'overuje'
  && st.faze.cil === 23 && JSON.stringify(st.faze.dal) === '[24,25,26]' && st.faze.deal === String(A.deal.id), st);
test('protokol zápisu: „Fáze dealu (ověří se čtením dealu)“', protokol(A.soubor).some((t) => /^Zápis odeslání nabídky .*Fáze dealu \(ověří se čtením dealu\)/.test(t)),
  protokol(A.soubor).slice(-1));
let pred = pozadavky().length;
const razPred = zakazka(A.soubor).uloRazitko;
POSUN = 1000;
r = await overeni(A);
test('ověření po 1 s (automatizace ještě neproběhla) → overuje, dalsiZaMs 7 s, záznam beze změny',
  r.status === 200 && r.faze === 'overuje' && r.dalsiZaMs === 7000 && zakazka(A.soubor).uloRazitko === razPred, r);
POSUN = 4500;
r = await overeni(A);
test('ověření po 4,5 s (automatizace vrátila 23 → 22) → vracena + PŘESNÝ text J. V.', r.status === 200 && r.faze === 'vracena'
  && r.upozorneni === TEXT && !!r.razitko, r);
st = stav(A.soubor);
test('stav varianty: pole zůstává zapsano, faze.stav = vracena', st.pole.stav === 'zapsano' && st.faze.stav === 'vracena' && !!st.faze.kdy, st);
test('protokol zakázky: věta s textem upozornění a čísly fází', protokol(A.soubor).some((t) => /^Ověření fáze dealu \d+ po zápisu odeslání nabídky /.test(t)
  && t.includes(TEXT) && /fáze v dealu 22, zapsaná 23/.test(t)), protokol(A.soubor).slice(-1));
test('ověření jen čte (GET dealu), do Pipedrive nic nezapisuje', pozadavky().slice(pred).every((x) => /^GET /.test(x)) && pozadavky().slice(pred).length >= 2,
  pozadavky().slice(pred));
const pocetProt = protokol(A.soubor).length;
r = await overeni(A);
test('opakované ověření → vracena znovu, protokol bez duplicity, bez nového razítka', r.faze === 'vracena' && r.upozorneni === TEXT && !r.razitko
  && protokol(A.soubor).length === pocetProt, r);

/* ---------- 2. AUTOMATIZACE NEVRÁTÍ ---------- */
puvodniLog('\n===== 2. AUTOMATIZACE NEVRÁTÍ =====\n');
SIM.pdSimNastav({ automatizace: null });
POSUN = 0;
const B = await odeslanaZakazka({ faze: 22 });
r = await zapis(B);
test('zápis B → overuje', r.status === 200 && r.faze === 'overuje', r);
POSUN = 3000;
r = await overeni(B);
test('ověření po 3 s, fáze na místě → overuje (lhůta 8 s neuplynula)', r.faze === 'overuje' && r.dalsiZaMs === 5000, r);
POSUN = 8200;
r = await overeni(B);
test('ověření po 8,2 s → overena, bez upozornění', r.faze === 'overena' && !r.upozorneni && !!r.razitko, r);
test('stav: faze overena; protokol „fáze zůstala (23)“', stav(B.soubor).faze.stav === 'overena'
  && protokol(B.soubor).some((t) => /Ověření fáze dealu \d+ po zápisu odeslání nabídky .*: fáze zůstala \(23\)/.test(t)), [stav(B.soubor), protokol(B.soubor).slice(-1)]);

/* ---------- 3. AUTOMATIZACE VRÁTÍ POZDĚ ---------- */
puvodniLog('\n===== 3. AUTOMATIZACE VRÁTÍ POZDĚ (6 s) =====\n');
AUTOMAT(6000);
POSUN = 0;
const C = await odeslanaZakazka({ faze: 22 });
r = await zapis(C);
POSUN = 3000;
r = await overeni(C);
test('první ověření po 3 s → overuje (deal ještě v 23)', r.faze === 'overuje' && dealNyni(C.deal.id).stage_id === 23, r);
POSUN = 8500;
r = await overeni(C);
test('druhé ověření po 8,5 s → vracena (automatizace proběhla v 6 s)', r.faze === 'vracena' && r.upozorneni === TEXT && stav(C.soubor).faze.stav === 'vracena', r);
SIM.pdSimNastav({ automatizace: null });

/* ---------- 4. FÁZE SE NEPOSOUVÁ → NIC SE NEOVĚŘUJE ---------- */
puvodniLog('\n===== 4. BEZ POSUNU FÁZE =====\n');
POSUN = 0;
{
  const E = await odeslanaZakazka({ faze: 24 });
  r = await zapis(E);
  test('deal v pozdější fázi (24): zápis bez „faze“, ve stavu varianty nic k ověření', r.status === 200 && r.faze === undefined && !stav(E.soubor).faze
    && dealNyni(E.deal.id).stage_id === 24, [r, stav(E.soubor)]);
  const p0 = pozadavky().length;
  r = await overeni(E);
  test('… ověření → 409, do Pipedrive nic', r.status === 409 && /nepřesouval/.test(r.chyba) && pozadavky().length === p0, r);
  const F = await odeslanaZakazka({ faze: 22 });
  r = await overeni(F);
  test('ověření bez zápisu odeslání → 409', r.status === 409, r);
  /* Zápis s posunem fáze, pak NEPOVEDENÝ zápis (pole „chyba“) — starý výsledek se neověřuje. */
  const K = await odeslanaZakazka({ faze: 22 });
  r = await zapis(K);
  { const z = zakazka(K.soubor); const e = z.pdOdeslani.varianty[z.varianty[0].id];
    e.pole = { stav: 'chyba', kdy: e.pole.kdy, duvod: 'Pipedrive neodpověděl' }; zapisZakazku(K.soubor, z); }
  const p1 = pozadavky().length;
  r = await overeni(K);
  test('po nepovedeném zápisu → ověření 409, do Pipedrive nic', r.status === 409 && pozadavky().length === p1, r);
  /* Opakovaný zápis A (deal vrácen do 22) fázi znovu posune → nové ověření; zápis
   * bez posunu fáze (B, deal ve 23) starý výsledek ověření smaže. */
  r = await zapis(B);
  test('nový zápis bez posunu fáze smaže starý výsledek ověření', r.status === 200 && r.faze === undefined && !stav(B.soubor).faze, [r, stav(B.soubor)]);
}

/* ---------- 5. ZMĚNA VAZBY NA DEAL ---------- */
puvodniLog('\n===== 5. ZMĚNA VAZBY NA DEAL =====\n');
{
  POSUN = 0;
  const V = await odeslanaZakazka({ faze: 22 });
  r = await zapis(V);
  const z = zakazka(V.soubor); z.pdDealId = String(V.deal.id + 1); zapisZakazku(V.soubor, z);
  const p0 = pozadavky().length;
  POSUN = 9000;
  r = await overeni(V);
  test('vazba změněna na jiný deal → 409 jinyDeal, do Pipedrive nic, záznam beze změny', r.status === 409 && r.kod === 'jinyDeal'
    && pozadavky().length === p0 && stav(V.soubor).faze.stav === 'overuje', [r, pozadavky().slice(p0)]);
}

/* ---------- 6. ULOŽENÍ Z PROHLÍŽEČE, WORD, OČISTA ---------- */
puvodniLog('\n===== 6. ULOŽENÍ, WORD, OČISTA =====\n');
{
  const g = zakazka(A.soubor);
  const a = zk.importZakazka(kopie(g));
  a.pdOdeslani.varianty[a.varianty[0].id].faze = { stav: 'overena', cil: 99, dal: [], deal: String(A.deal.id) };   // podvrh z prohlížeče
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  test('uložení z prohlížeče → ok, faze zůstává ze serveru (vracena, cil 23)', u.ok && stav(A.soubor).faze.stav === 'vracena'
    && stav(A.soubor).faze.cil === 23, [u.chyba, stav(A.soubor)]);
  const N = PO.pdOdeslaniNorm({ deal: '1234', varianty: {
    a: { zamekKdy: 'k', pole: { stav: 'zapsano', kdy: 'k' }, soubor: { stav: 'zapsano', kdy: 'k' }, faze: { stav: 'vracena', cil: 23, dal: [24, 'x'], deal: '1234', navic: 1 } },
    b: { zamekKdy: 'k', pole: { stav: 'chyba', kdy: 'k', duvod: 'x' }, faze: { stav: 'overuje', cil: 23, deal: '1234' } },
    c: { zamekKdy: 'k', pole: { stav: 'zapsano', kdy: 'k' }, faze: { stav: 'overuje', cil: 23 } },
    d: { zamekKdy: 'k', pole: { stav: 'zapsano', kdy: 'k' }, faze: { stav: 'jiny', cil: 23, deal: '1234' } } } });
  test('pdOdeslaniNorm drží faze jen v povoleném tvaru (vedle Wordu)', N.varianty.a.faze && N.varianty.a.faze.stav === 'vracena'
    && JSON.stringify(N.varianty.a.faze.dal) === '[24]' && !('navic' in N.varianty.a.faze) && N.varianty.a.soubor.stav === 'zapsano', N.varianty.a);
  test('pdOdeslaniNorm: chyba zápisu, faze bez dealu, neznámý stav → faze se nedrží',
    !N.varianty.b.faze && !N.varianty.c.faze && !N.varianty.d.faze, N.varianty);
}

/* ---------- 7. PRÁVA, STROP, SOUBĚH ---------- */
puvodniLog('\n===== 7. PRÁVA, STROP, SOUBĚH =====\n');
r = await overeni(B, cC);
test('cizí obchodník → 403', r.status === 403, r);
{
  POSUN = 0;
  const S = await odeslanaZakazka({ faze: 22 });
  r = await zapis(S, cA);   // administrátor: vlastní počítadlo stropu
  let posledni = null, n = 0;
  for (; n < 40; n++) { posledni = await overeni(S, cA); if (posledni.status === 429) break; }
  test('ověření má strop pokusů za hodinu (429 nejpozději po 30 voláních)', posledni.status === 429 && n <= 30 && /příliš často/.test(posledni.chyba),
    [n, posledni.status, posledni.chyba]);
}
{
  AUTOMAT(1000);
  POSUN = 0;
  const H = await odeslanaZakazka({ faze: 22 });
  r = await zapis(H);
  POSUN = 2000;
  /* Během čtení dealu v ověření proběhne „nový zápis“ (jiný čas záznamu). */
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: async (p) => {
    if (!jednou || p !== 'GET /api/v2/deals/' + H.deal.id) return;
    jednou = false;
    const z = zakazka(H.soubor); const e = z.pdOdeslani.varianty[z.varianty[0].id];
    e.pole.kdy = new Date(ZAKLAD + 1999).toISOString(); e.faze = { stav: 'overuje', cil: 23, dal: [], deal: String(H.deal.id) };
    zapisZakazku(H.soubor, z);
  } });
  const prot = protokol(H.soubor).length;
  r = await overeni(H);
  SIM.pdSimNastav({ poPozadavku: null, automatizace: null });
  test('ověření starého zápisu po novém zápisu nepřepíše jeho stav ani protokol', r.status === 200 && r.faze === 'vracena' && !r.razitko
    && stav(H.soubor).faze.stav === 'overuje' && protokol(H.soubor).length === prot, [r, stav(H.soubor), protokol(H.soubor).length - prot]);
}
/* ---------- 8. SKUTEČNÁ AUTOMATIZACE „POVINNÝ KONTAKT V5“ (snímky J. V. 1. 12.) ---------- */
puvodniLog('\n===== 8. POVINNÝ KONTAKT V5 =====\n');
{
  SIM.pdSimNastav({ automatizace: SIM.PD_SIM_POVINNY_KONTAKT_V5 });
  POSUN = 0;
  const P = await odeslanaZakazka({ faze: 22 });
  const osoba = D().osoby.find((o) => o.id === dealNyni(P.deal.id).person_id);
  if (osoba) { osoba.phones = []; osoba.emails = []; osoba.phone = ''; osoba.email = ''; }
  r = await zapis(P);
  test('v5: zápis odeslání 22 → 23, ověřuje se', r.status === 200 && r.faze === 'overuje' && dealNyni(P.deal.id).stage_id === 23, r);
  POSUN = 4500;
  r = await overeni(P);
  const d = dealNyni(P.deal.id);
  test('v5: deal bez telefonu a e-mailu → Zkontaktováno (22), stav otevřený, poznámka automatizace', d.stage_id === 22 && d.status === 'open'
    && (D().poznamky || []).some((n) => n.deal_id === P.deal.id && /^UPOZORNĚNÍ PIPEDRIVE: Pro posun do další obchodní fáze/.test(n.content)), d);
  test('v5: ověření pozná návrat → vracena s textem J. V. (příčina: kontaktní osoba s telefonem a e-mailem)', r.faze === 'vracena' && r.upozorneni === TEXT
    && stav(P.soubor).faze.stav === 'vracena', r);
  POSUN = 0;
  const Q = await odeslanaZakazka({ faze: 22 });
  const oq = D().osoby.find((o) => o.id === dealNyni(Q.deal.id).person_id);
  oq.phones = [{ value: '+420 000 000 842', primary: true }]; oq.emails = [{ value: 'kontakt.fo842@priklad.cz', primary: true }];
  r = await zapis(Q);
  POSUN = 9000;
  r = await overeni(Q);
  test('v5: kontakt s telefonem i e-mailem → fáze zůstane → overena', r.faze === 'overena' && dealNyni(Q.deal.id).stage_id === 23, r);
  SIM.pdSimNastav({ automatizace: null });
}
test('text upozornění odeslání = prodeje = jádra', PP.PD_PRODEJ_FAZE_VRACENA === TEXT && OBJ.PROD_PD_FAZE_VRACENA === TEXT);

test('do sítě za celý běh nic', venku.length === 0, venku);
puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (fail) { puvodniLog('Selhalo:\n  ' + selhalo.join('\n  ')); process.exit(1); }
