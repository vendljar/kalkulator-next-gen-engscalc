/* ============================================================
 * KLP — KL-I1 (#846): údaje dealu podle kalkulace (J. V. 1. 12. 2026) a U2.1
 * (KL-N2 #845) — zápis PRODEJE proti simulátoru Pipedrive (harness jako
 * test_pv_597_zapis.mjs).
 *  1. pdCnVychoziDealu / pdProdejCnSedi: „CN-<id téhož dealu>“ = náš deal,
 *     jen se 4. parametrem; jiné tvary dál cizí (revize poradce);
 *  2. náhled + zápis prodeje s CN-<vlastní id>: nezastaví, nehlásí cizí,
 *     řádek CN s důvodem automatizace, zápis přepíše CN číslem kalkulace;
 *  3. CN-<jiné id> = cizí (převzetí jako dnes); CN nedokládá vazbu
 *     (bez vazby a odkazu 409 „neovereno“ i s CN-<id>);
 *  4. splátky u zakázky jen PROJ: vymažou se (null, „(vymaže se)“, otisk);
 *     kombinovaná a OCK beze změny; prázdné v dealu = žádný klíč v PATCH;
 *  5. U2.1: otisk podkladu v záznamu prodeje; po doplnění SoD pole krycího
 *     listu náhled hlásí podkladZmenen.
 * Pojistka: před KLP selže 1 (funkce chybí), 2 (náhled „cizi“, zápis 409),
 * 4 (splátky zůstanou), 5 (podkladZmenen chybí).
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

/* ---------- 1. pravidlo CN ---------- */
puvodniLog('\n===== 1. CN-<id dealu> =====\n');
test('pdCnVychoziDealu: CN-444 u dealu 444 (i malá písmena a mezery kolem pomlčky)', PW.pdCnVychoziDealu('CN-444', 444)
  && PW.pdCnVychoziDealu(' cn - 444 ', '444') && PW.pdCnVychoziDealu('Cn-444', 444));
test('pdCnVychoziDealu: jiné tvary NE (CN-445, CN-0444, CN-444x, XCN-444, prázdné, bez id)',
  ['CN-445', 'CN-0444', 'CN-444x', 'XCN-444', 'CN 444', 'CN-', '', 'CN-444.2', 'CN-444-B'].every((c) => !PW.pdCnVychoziDealu(c, 444))
  && !PW.pdCnVychoziDealu('CN-444', '') && !PW.pdCnVychoziDealu('CN-444', 'x') && !PW.pdCnVychoziDealu('CN-0', 0));
test('pdProdejCnSedi: CN-<id> je náš jen se 4. parametrem (navázání ho neposílá → beze změny)',
  PP.pdProdejCnSedi('2026 - OPR - CN - 9991', 'CN-444', {}, '444') === true
  && PP.pdProdejCnSedi('2026 - OPR - CN - 9991', 'CN-444', {}) === false
  && PP.pdProdejCnSedi('2026 - OPR - CN - 9991', 'CN-445', {}, '444') === false
  && PP.pdProdejCnSedi('2026 - OPR - CN - 9991', 'CN-0444', {}, '444') === false);

/* 5b (K70-B3 / KL-I4): po prodeji jinému zákazníkovi (výměna řídícího → vítěz
 * nese písmeno B) uzná prodej i webhook „…-B“; neexistující písmeno a varianta ne. */
{
  const cis = '2026 - OPR - CN - 9993';
  const zak = { cislo: cis, vzRidici: { id: 'z2', pismeno: 'B', varianta: 'v1' }, dalsiZakaznici: [{ id: 'z1', pismeno: '' }],
    varianty: [{ id: 'v1', pripona: 1 }, { id: 'v2', pripona: 2 }] };
  test('5b po výměně řídícího: „…-B“ uznají prodej i webhook (sdílené pravidlo)', PP.pdProdejCnSedi(cis, cis + '-B', zak, '446')
    && PW.pdWebhookCisloSedi(cis, cis + '-B', zak));
  test('5b „…-C“ (zákazník neexistuje) cizí; „….2-B“ jen s variantou 2; „….7-B“ ne',
    !PP.pdProdejCnSedi(cis, cis + '-C', zak, '446') && PP.pdProdejCnSedi(cis, cis + '.2-B', zak, '446')
    && !PP.pdProdejCnSedi(cis, cis + '.7-B', zak, '446'));
}

/* ---------- 2. prodej s CN-<vlastní id> ---------- */
puvodniLog('\n===== 2. prodej, deal s CN-<vlastní id> =====\n');
const A = await prodanaZakazka();
const podA = podklad(A.soubor);
const dA = D().dealy.find((d) => d.id === A.deal.id);
const cisloA = zakazka(A.soubor).cislo;
dA.custom_fields[HASH_CN] = 'CN-' + A.deal.id;
let n = await prodej({ soubor: A.soubor, akce: 'nahled', ...podA }, cP);
test('náhled: CN-<id dealu> není cizí ani zastavení', n.status === 200 && !n.cizi && !n.zastaveno, [n.status, n.cizi, n.zastaveno, n.chyba]);
test('náhled: řádek Číslo nabídky přepíše CN-<id> číslem kalkulace s důvodem automatizace', radek(n, 'cisloNabidky').posle === true
  && radek(n, 'cisloNabidky').vCrm === 'CN-' + A.deal.id && radek(n, 'cisloNabidky').duvod === PW.PD_CN_VYCHOZI_DUVOD
  && String(radek(n, 'cisloNabidky').hodnotaText).startsWith(cisloA.split(' ')[0]), radek(n, 'cisloNabidky'));
let r = await prodej({ soubor: A.soubor, akce: 'zapis', ...podA, otisk: n.otisk }, cP);
test('zápis: 200 zapsano bez převzetí, CN v dealu = číslo kalkulace', r.status === 200 && r.stav === 'zapsano' && r.prevzato === false
  && String(dA.custom_fields[HASH_CN]).startsWith(cisloA.split(' ')[0]) && dA.custom_fields[HASH_CN] !== 'CN-' + A.deal.id, [r, dA.custom_fields[HASH_CN]]);
test('zápis: žádná poznámka o převzetí, protokol bez „PŘEVZAT“', !(zakazka(A.soubor).protokol || []).some((p) => /PŘEVZAT/.test(p.co)));

/* ---------- 3. CN-<jiné id>, bez vazby ---------- */
puvodniLog('\n===== 3. cizí CN a vazba =====\n');
const B = await prodanaZakazka();
const podB = podklad(B.soubor);
const dB = D().dealy.find((d) => d.id === B.deal.id);
dB.custom_fields[HASH_CN] = 'CN-' + (B.deal.id + 1000);
n = await prodej({ soubor: B.soubor, akce: 'nahled', ...podB }, cP);
test('CN-<jiné id> = cizí (převzetí jako dnes)', n.status === 200 && n.cizi && n.cizi.cislo === 'CN-' + (B.deal.id + 1000), n.cizi);
r = await prodej({ soubor: B.soubor, akce: 'zapis', ...podB, otisk: n.otisk }, cP);
test('CN-<jiné id> bez převzetí → 409 ciziCislo', r.status === 409 && r.kod === 'ciziCislo', r);
dB.custom_fields[HASH_CN] = 'CN-' + B.deal.id;
const zb = zakazka(B.soubor); delete zb.pdVazbaWebhook; zapisZakazku(B.soubor, zb);
dB.custom_fields[HASH_ODKAZ] = '';
n = await prodej({ soubor: B.soubor, akce: 'nahled', ...podB }, cP);
test('CN-<id> nedokládá vazbu: bez vazby a odkazu → 409 neovereno', n.status === 409 && n.stav === 'neovereno', n);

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
  const k = PV.pdZamyslenyZapis(POLE_DEALU, { ock, proj }, pole, { deal, mena: 'CZK' });
  test('kombinovaná OCK + PROJ: splátky podle OCK (žádné mazání)', k.patch && k.patch.custom_fields[hZ] === 30 && k.patch.custom_fields[hF] === 60, k.patch && k.patch.custom_fields);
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

puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) puvodniLog('POZOR: pokus o síť: ' + venku.join(', '));
process.exit(fail || venku.length ? 1 : 0);
