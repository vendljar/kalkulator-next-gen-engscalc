/* ============================================================
 * KLP — KL-I1 (#846): splátky dealu podle kalkulace (J. V. 1. 12. 2026), 5b
 * a U2.1 (KL-N2 #845) — zápis PRODEJE proti simulátoru Pipedrive (harness jako
 * test_pv_597_zapis.mjs). Přepis „CN-<id dealu>“ číslem kalkulace se do
 * rozhodnutí J. V. o odvození čísla z dealu (#850) NEDĚLÁ — beze změny.
 *  5b. „…-B“ po výměně řídícího uznají prodej i webhook (sdílené pravidlo);
 *  4. splátky u zakázky jen PROJ: vymažou se (null, „(vymaže se)“, otisk);
 *     kombinovaná a OCK beze změny; prázdné v dealu = žádný klíč v PATCH;
 *  5. U2.1: otisk podkladu v záznamu prodeje; po doplnění SoD pole krycího
 *     listu náhled hlásí podkladZmenen.
 * 7. KLP3 P2 (MT5): odeslání i prodej po přečtení dealu obnoví zak.pdDealNazev.
 * Pojistka: před KLP selže 4 (splátky zůstanou) a 5 (podkladZmenen chybí);
 * před MT5 selže 7 (název dealu zůstane starý).
 * Spuštění: node netlify/test_klp_pd_prodej.mjs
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
const { default: odeslaniFn } = await import('./functions/pd_odeslani.mjs');
const { default: orgFn } = await import('./functions/pd_organizace.mjs');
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
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'klp846' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi846@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi846@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DNES = OBJ.objDnes();
const zamkni = (z, v) => zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test KLP',
  cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-klp846'), snimek: zam.zamekSnimekSpocti(v) });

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
const PV = await import('./lib/pd_prevod.mjs');
const PW = await import('./lib/pd_webhook.mjs');

let n, r;
/* 5b (K70-B3 / KL-I4): po prodeji jinému zákazníkovi (výměna řídícího → vítěz
 * nese písmeno B) uzná prodej i webhook „…-B“; neexistující písmeno a varianta ne. */
{
  const cis = '2026 - OPR - CN - 9993';
  const zak = { cislo: cis, vzRidici: { id: 'z2', pismeno: 'B', varianta: 'v1' }, dalsiZakaznici: [{ id: 'z1', pismeno: '' }],
    varianty: [{ id: 'v1', pripona: 1 }, { id: 'v2', pripona: 2 }] };
  test('5b po výměně řídícího: „…-B“ uznají prodej i webhook (sdílené pravidlo)', PP.pdProdejCnSedi(cis, cis + '-B', zak)
    && PW.pdWebhookCisloSedi(cis, cis + '-B', zak));
  test('5b „…-C“ (zákazník neexistuje) cizí; „….2-B“ jen s variantou 2; „….7-B“ ne',
    !PP.pdProdejCnSedi(cis, cis + '-C', zak) && PP.pdProdejCnSedi(cis, cis + '.2-B', zak)
    && !PP.pdProdejCnSedi(cis, cis + '.7-B', zak));
}

/* ---------- 4. splátky u zakázky jen PROJ (pdZamyslenyZapis, tentýž kód jako odeslání i prodej) ---------- */
puvodniLog('\n===== 4. splátky PROJ =====\n');
{
  const pole = { mapa: {}, popisy: {} };
  for (const def of POLE_DEALU) { pole.mapa[def.klic] = pdHashZNazvu(def.nazev); pole.popisy[def.klic] = { typ: (def.typ || ['varchar'])[0] }; }
  const hZ = pole.mapa.zaloha1Proc, hF = pole.mapa.faktura2Proc, hK = pole.mapa.fakturaKoncProc;
  const deal = { id: 447, stage_id: 1, status: 'open', custom_fields: { [hZ]: 50, [hF]: 40, [hK]: null } };
  const proj = { hodnoty: { splatnostDni: '30' } };
  const z = PV.pdZamyslenyZapis(POLE_DEALU, { proj }, pole, { deal, mena: 'CZK' });
  test('PROJ: PATCH vymaže První a Druhou splátku (null), prázdnou Třetí neposílá', z.patch && z.patch.custom_fields[hZ] === null
    && z.patch.custom_fields[hF] === null && !(hK in z.patch.custom_fields), z.patch && z.patch.custom_fields);
  const rz = (z.radky || []).find((x) => x.klic === 'zaloha1Proc');
  test('PROJ: řádek „(vymaže se)“ s důvodem a hodnotou v Pipedrive', rz && rz.stav === 'zapise' && rz.hodnotaText === '(vymaže se)'
    && rz.duvod === PV.PD_SPLATKY_PROJ_DUVOD && /50/.test(rz.vCrm) && !(z.radky || []).some((x) => x.klic === 'fakturaKoncProc'), rz);
  const zm = PP.pdProdejZmeny(z.patch, deal);
  test('PROJ: změna splátek je v PATCH i v otisku (zmeny.klice)', zm.klice.includes(hZ) && zm.klice.includes(hF), zm.klice);
  const oz = PP.pdProdejOznacRadky(z.radky, pole.mapa, zm).find((x) => x.klic === 'zaloha1Proc');
  test('PROJ: řádek posle = true', oz && oz.posle === true);
  const ock = { hodnoty: { zaloha1: '30 % – po podpisu smlouvy', faktura2: '60 % – po dodání', fakturaKonc: '10 %' } };
  /* #895: obě strany = zakázka bez čísla OPR / OVP → zápis se zastaví celý; převod
   * pdZapisDealu splátky dál bere z OCK a nemaže je (pravidlo KL-I1 beze změny). */
  const k = PV.pdZapisDealu(POLE_DEALU, { ock, proj }, pole, { deal, mena: 'CZK' });
  test('obě strany: převod splátek podle OCK (žádné mazání)', k.custom_fields[hZ] === 30 && k.custom_fields[hF] === 60, k.custom_fields);
  const kz = PV.pdZamyslenyZapis(POLE_DEALU, { ock, proj }, pole, { deal, mena: 'CZK' });
  test('obě strany (bez čísla, #895): zápis zastaven, žádný PATCH', kz.patch === null && /nemá číslo OPR/.test(kz.zastaveno), kz.zastaveno);
  const o = PV.pdZamyslenyZapis(POLE_DEALU, { ock: { hodnoty: {} } }, pole, { deal, mena: 'CZK' });
  test('OCK bez splátek v KL: deal se nemaže', !(o.patch && o.patch.custom_fields && hZ in o.patch.custom_fields));
  const prazdny = PV.pdZamyslenyZapis(POLE_DEALU, { proj }, pole, { deal: { id: 1, custom_fields: {} }, mena: 'CZK' });
  test('PROJ s prázdnými splátkami v dealu: žádný klíč splátek v PATCH', ![hZ, hF, hK].some((h) => prazdny.patch && h in (prazdny.patch.custom_fields || {})));
  const bez = PV.pdZamyslenyZapis(POLE_DEALU, { proj }, pole, { mena: 'CZK' });
  test('PROJ bez načteného dealu: nic se nemaže', ![hZ, hF].some((h) => bez.patch && h in (bez.patch.custom_fields || {})));
}

/* ---------- 5. U2.1 otisk podkladu ---------- */
puvodniLog('\n===== 5. podklad od zápisu změněn =====\n');
{
  const C = await prodanaZakazka();
  const podC = podklad(C.soubor);
  n = await prodej({ soubor: C.soubor, akce: 'nahled', ...podC }, cP);
  r = await prodej({ soubor: C.soubor, akce: 'zapis', ...podC, otisk: n.otisk }, cP);
  test('(příprava: zápis prodeje)', r.status === 200, r);
  test('záznam prodeje nese otisk podkladu (16 hex)', /^[0-9a-f]{16}$/.test(pdStav(C.soubor).podklad || ''), pdStav(C.soubor));
  n = await prodej({ soubor: C.soubor, akce: 'nahled', ...podC }, cP);
  test('náhled hned po zápisu: podkladZmenen = false', n.status === 200 && n.podkladZmenen === false, n.podkladZmenen);
  const g = zakazka(C.soubor);
  const a = zk.importZakazka(kopie(g));
  a.varianty[0].data.kryci.hodnoty.objKopie1 = 'kopie.faktur@priklad.cz';
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  test('(po prodeji uloženo doplnění Faktury v kopii 1 — KL-N2)', u.ok === true, u);
  test('…otisk podkladu v záznamu prodeje uložení klienta nepřepíše', pdStav(C.soubor).podklad === (OBJ.prodStav(g).prodano.pipedrive || {}).podklad);
  n = await prodej({ soubor: C.soubor, akce: 'nahled', ...podklad(C.soubor) }, cP);
  test('náhled po doplnění: podkladZmenen = true a Faktury v kopii se zapíší', n.podkladZmenen === true && radek(n, 'kopie1').posle === true,
    [n.podkladZmenen, radek(n, 'kopie1')]);
}

/* ---------- 6. KLP3 D1: pravidlo TEST i pro zápisy do dealu ---------- */
puvodniLog('\n===== 6. KLP3 D1: pravidlo TEST pro zápisy (prodej, odeslání, organizace) =====\n');
{
  /* Ostrá kalkulace navázaná na deal, který se po navázání v Pipedrive přejmenuje na deal TEST
   * („CN-<id> TEST …“): náhledy i zápisy → 409 parTest, žádný PATCH ani POST. */
  const E = await prodanaZakazka();
  const d = D().dealy.find((x) => x.id === E.deal.id); const puvTitle = d.title;
  const podE = podklad(E.soubor);
  const nOst = await prodej({ soubor: E.soubor, akce: 'nahled', ...podE }, cP);   // otisk náhledu ještě s ostrým názvem
  d.title = d.title.replace(/^(CN-\d+ )/, '$1TEST ');
  const zapisu = () => pozadavky().filter((q) => /^(PATCH|POST|PUT|DELETE) /.test(q)).length;
  const pred = zapisu();
  n = await prodej({ soubor: E.soubor, akce: 'nahled', ...podE }, cP);
  test('D1 prodej náhled: deal přejmenovaný na TEST × ostrá kalkulace → 409 parTest bez čísel', n.status === 409 && n.kod === 'parTest'
    && !/\d/.test(String(n.chyba || '')), n);
  r = await prodej({ soubor: E.soubor, akce: 'zapis', ...podE, otisk: nOst.otisk }, cP);
  test('D1 prodej zápis → 409 parTest, nic se nezapsalo', r.status === 409 && r.kod === 'parTest' && zapisu() === pred, r);
  const g = zakazka(E.soubor); const v0 = g.varianty[0];
  const od = await post(odeslaniFn, 'http://x/api/pd/odeslani', { soubor: E.soubor, varianta: v0.id, zamekKdy: (v0.zamek || {}).kdy, akce: 'nahled' }, cP);
  const odj = { status: od.status, ...(await od.json()) };
  test('D1 odeslání náhled → 409 parTest', odj.status === 409 && odj.kod === 'parTest', odj);
  const og = await post(orgFn, 'http://x/api/pd/organizace', { soubor: E.soubor, akce: 'nahled' }, cP);
  const ogj = { status: og.status, ...(await og.json()) };
  test('D1 organizace dealu náhled → 409 parTest', ogj.status === 409 && ogj.kod === 'parTest', ogj);
  test('D1 žádný zápis do Pipedrive (PATCH/POST)', zapisu() === pred, pozadavky().slice(-6));
  /* Zpět ostrý název: prodej náhled projde (pravidlo nebrání ostré dvojici). */
  d.title = puvTitle;
  n = await prodej({ soubor: E.soubor, akce: 'nahled', ...podE }, cP);
  test('D1 ostrý deal × ostrá kalkulace: prodej náhled projde', n.status === 200, n);
  /* Testovací web: ostrá dvojice (navázaná před KLP2) se nezapíše. */
  process.env.PROSTREDI = 'test';
  const cPt = await login(PETRA, 'Heslo12345x');
  n = await prodej({ soubor: E.soubor, akce: 'nahled', ...podE }, cPt);
  test('D1 testovací web: ostrý deal × ostrá kalkulace → prodej 409 parTest', n.status === 409 && n.kod === 'parTest', n);
  delete process.env.PROSTREDI;
}

/* ---------- 7. KLP3 P2 (MT5): odeslání a prodej obnoví poslední známý název dealu ---------- */
puvodniLog('\n===== 7. KLP3 P2: pdDealNazev po přečtení dealu =====\n');
{
  const zastaraly = (soubor, deal) => { const z = zakazka(soubor);
    z.pdDealNazev = { deal: String(deal), nazev: 'STARÝ NÁZEV DEALU', kdy: '2026-11-01T10:00:00.000Z' }; zapisZakazku(soubor, z); };
  /* Odeslání nabídky (nepradaná zakázka): deal se po navázání přejmenoval (pořád ostrý). */
  const O = await prodanaZakazka(false);
  const dO = D().dealy.find((x) => x.id === O.deal.id); dO.title = dO.title + ' přejmenováno';
  zastaraly(O.soubor, dO.id);
  const g = zakazka(O.soubor); const v0 = g.varianty[0];
  const zakl = { soubor: O.soubor, varianta: v0.id, zamekKdy: (v0.zamek || {}).kdy };
  const odesl = async (t) => { const w = await post(odeslaniFn, 'http://x/api/pd/odeslani', t, cP); return { status: w.status, ...(await w.json()) }; };
  const nO = await odesl({ ...zakl, akce: 'nahled' });
  test('P2 odeslání: náhled zakázku nepřepisuje (název zůstane, zápis až se zápisem)', nO.status === 200
    && zakazka(O.soubor).pdDealNazev.nazev === 'STARÝ NÁZEV DEALU', nO);
  const zO = await odesl({ ...zakl, akce: 'zapis', otisk: nO.otisk });
  const pO = zakazka(O.soubor).pdDealNazev || {};
  test('P2 odeslání: zápis obnoví pdDealNazev z přečteného dealu', zO.status === 200 && pO.deal === String(dO.id)
    && pO.nazev === dO.title && pO.kdy > '2026-11-01T10:00:00.000Z', [zO.status, zO.chyba, pO]);
  /* Zápis prodeje. */
  const P = await prodanaZakazka();
  const dP = D().dealy.find((x) => x.id === P.deal.id); dP.title = dP.title + ' přejmenováno';
  zastaraly(P.soubor, dP.id);
  const podP = podklad(P.soubor);
  n = await prodej({ soubor: P.soubor, akce: 'nahled', ...podP }, cP);
  r = await prodej({ soubor: P.soubor, akce: 'zapis', ...podP, otisk: n.otisk }, cP);
  const pP = zakazka(P.soubor).pdDealNazev || {};
  test('P2 prodej: zápis obnoví pdDealNazev z přečteného dealu', r.status === 200 && pP.deal === String(dP.id) && pP.nazev === dP.title, [r.status, pP]);
  /* Selhání zápisu po přečtení dealu (odmítnutý PATCH) — záznam chyby nese i obnovený název. */
  const Q = await prodanaZakazka();
  const dQ = D().dealy.find((x) => x.id === Q.deal.id); dQ.title = dQ.title + ' přejmenováno';
  zastaraly(Q.soubor, dQ.id);
  const podQ = podklad(Q.soubor);
  n = await prodej({ soubor: Q.soubor, akce: 'nahled', ...podQ }, cP);
  SIM.pdSimNastav({ scenar: 'odmitnuti' });
  r = await prodej({ soubor: Q.soubor, akce: 'zapis', ...podQ, otisk: n.otisk }, cP);
  SIM.pdSimNastav({ scenar: '' });
  test('P2 prodej: i neúspěšný zápis (záznam chyby) obnoví název', r.status >= 400 && (zakazka(Q.soubor).pdDealNazev || {}).nazev === dQ.title,
    [r.status, zakazka(Q.soubor).pdDealNazev]);
}

puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) puvodniLog('POZOR: pokus o síť: ' + venku.join(', '));
process.exit(fail || venku.length ? 1 : 0);
