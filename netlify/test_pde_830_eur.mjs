/* ============================================================
 * PDE #830 (J. V. 30. 11. 2026) — NABÍDKA V EUR SE DO PIPEDRIVE ZAPÍŠE V EURECH
 *
 * JEN proti simulátoru Pipedrive (POST /api/pd/odeslani a /api/pd/prodej):
 *   1. server: jazyk nového zámku jen v platném tvaru, měnu odvodí sám
 *      (klient podvrhne CZK u DE → EUR), eura bez kurzu = bez údaje, jazyk
 *      uloženého zámku klient nezmění;
 *   2. CZ odeslání beze změny (CZK, žádné potvrzení měny); starý zámek = CZK;
 *   3. DE OCK odeslání, deal v CZK s hodnotou: náhled ukáže změnu měny
 *      CZK → EUR; zápis bez potvrzení (i s potvrzením jiné měny) → 409 a do
 *      Pipedrive NIC (žádný PATCH ani poznámka, zakázka beze změny);
 *      s potvrzením EUR → PATCH value v eurech + currency EUR, poznámka v EUR;
 *   4. deal bez hodnoty → eura bez ptaní;
 *   5. EN PROJ prodej: Platba 1–8 a hodnota dealu v eurech, jen po potvrzení.
 * Pojistka: před PDE sada selže (zámek jazyk nenese, podklad CZK napevno,
 * zmenaMeny v odpovědi chybí). Spuštění: node netlify/test_pde_830_eur.mjs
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
const { default: prodejFn } = await import('./functions/pd_prodej.mjs');
const MENA = await import('./lib/pd_mena.mjs');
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
await post(program, 'http://x/api/program', { cenik: Object.assign(ZC.zkusebniCenik(), { kurzEurKc: 25 }), cenikProj: Object.assign(ZC.zkusebniCenikProj(), { kurzEurKc: 25 }),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'pde830' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi830@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi830@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DEN = zam.zamekDenPraha();   // den zámku (běží i s posunutými hodinami kola)
const DEN_TEXT = DEN.split('-').reverse().map((x) => String(+x)).join('. ');

/* Deal Petry ve fázi `faze` → webhook založí kalkulaci (autor Petra) → doplní
 * a vytiskne cenovou nabídku (první zámek = odeslání) → uloží. */

const KURZ = 25;   // smyšlený kurz Kč/EUR (zveřejněný zkušební ceník)
async function prodej(telo, cookie) {
  const r = await post(prodejFn, 'http://x/api/pd/prodej', telo, cookie);
  const t = await r.text(); texty.push(t);
  return { status: r.status, ...JSON.parse(t) };
}
const zapisyOd = (od) => pozadavky().slice(od).filter((x) => !/^GET /.test(x));

/* Deal Petry → webhook založí kalkulaci → doplní a vytiskne cenovou nabídku
 * v jazyce `jazyk` (první zámek = odeslání) → uloží. `upravit(z, v, zamek)`
 * smí zámek před uložením podvrhnout. `hodnota` = hodnota dealu v CZK (0 = bez). */
const pouzite = [];
async function odeslanaZakazka({ jazyk, typ = 'nabidka', proj = false, hodnota, upravit, predZamkem } = {}) {
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1
    && d.owner_id === U[1].id && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id))
    || Object.assign(D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && !pouzite.includes(d.id)
      && !/^(OVP-CN|OPR)/.test(d.title)) || {}, { owner_id: U[1].id, user_id: U[1].id });
  if (!/^CN-\d+ /.test(deal.title)) deal.title = 'CN-' + (830 + pouzite.length) + ' ' + deal.title.replace(/^\S*\s*/, '');
  pouzite.push(deal.id);
  deal.stage_id = 22;
  if (hodnota !== undefined) { deal.value = hodnota; deal.currency = 'CZK'; }
  const w = await (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: deal.id }) }))).json();
  if (!w.ok) throw new Error('webhook ' + JSON.stringify(w));
  /* #850: webhook zapsal do CN číslo OCK (OPR-CN-<id>); sada převádí kalkulaci
   * na zakázku jen PROJ — deal vrací do stavu před #850 (prázdné CN). */
  if (proj) delete D().dealy.find((d) => d.id === deal.id).custom_fields[HASH_CN];
  const soubor = w.soubor;
  const g = zakazka(soubor);
  G.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.importZakazka(kopie(g));
  delete G.cenikDnesniProVariantu;
  delete z.pdCerstva;
  const v = z.varianty[0];
  if (proj) { z.jenProj = true; z.projCisloNabidky = 'OVP-CN-' + deal.id; }
  else Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.kryci = { hodnoty: { jmenoPrijmeni: 'Zkušební Kontakt' } };
  /* Jako zamekPoTisku: podmínky krycích listů (i plán plateb PROJ) zamrznou s nabídkou. */
  try { G.kryciZmrazPodminky(z, v, JEKLY); } catch (e) { /* bez podmínek */ }
  try { G.kryciProjZmrazPodminky(z, v); } catch (e) { /* bez podmínek */ }
  if (predZamkem) predZamkem(z, v);   // MD4 #851: úprava zakázky před zámkem (číslo zámku z ní)
  const info = { typ, kdy: new Date().toISOString(), kdo: 'Test PDE', cislo: zam.zamekCisloPapir(z, v, typ),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pde830'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN };
  if (jazyk !== undefined) info.jazyk = jazyk;
  zam.zamkniVariantu(v, info);
  if (upravit) upravit(z, v, v.zamek);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  const u = zakazka(soubor);
  return { soubor, deal: D().dealy.find((d) => d.id === deal.id), varianta: u.varianty[0].id, zamekKdy: u.varianty[0].zamek.kdy };
}
const zaklad = (A) => ({ soubor: A.soubor, varianta: A.varianta, zamekKdy: A.zamekKdy });
const radek = (d, k) => (d.radky || []).find((x) => x.klic === k) || {};
const zamekU = (A) => zakazka(A.soubor).varianty[0].zamek;
const cenaKc = (soubor) => { const z = zk.importZakazka(kopie(zakazka(soubor))); const v = z.varianty[0];
  return Math.round(G.cenaNabidkyOck(G.vypocetZ(v, JEKLY), v.data.sleva, v.data.zaokr).cena * 100) / 100; };

/* ---------- 1. SERVER: JAZYK ZÁMKU ---------- */
puvodniLog('\n===== 1. SERVER OVĚŘUJE JAZYK ZÁMKU =====\n');
const A = await odeslanaZakazka({ jazyk: 'de', upravit: (z, v, zm) => { zm.mena = 'CZK'; } });
test('klient podvrhl de + CZK → server uloží de / EUR (měnu odvodí sám)', zamekU(A).jazyk === 'de' && zamekU(A).mena === 'EUR', zamekU(A));
{
  /* Uložený zámek: klient jazyk nezmění (razítko drží server). */
  const g = zakazka(A.soubor);
  const z = kopie(g); z.varianty[0].zamek.jazyk = 'cz'; z.varianty[0].zamek.mena = 'CZK';
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  test('jazyk uloženého zámku klient nepřepíše (zůstane de / EUR)', r.ok && zamekU(A).jazyk === 'de' && zamekU(A).mena === 'EUR', [r, zamekU(A)]);
}
const X = await odeslanaZakazka({ jazyk: 'xx' });
test('neplatný jazyk → zámek bez údaje', !('jazyk' in zamekU(X)) && !('mena' in zamekU(X)), zamekU(X));
/* Eura bez kurzu (zámek bez údaje) hlídá jádro (src/test_pde_830_eur.js) — ceník varianty smí měnit jen správce. */

/* ---------- 2. CZ BEZE ZMĚNY, STARÝ ZÁMEK ---------- */
puvodniLog('\n===== 2. CZ BEZE ZMĚNY, STARÝ ZÁMEK =====\n');
const C = await odeslanaZakazka({ jazyk: 'cz' });
let n = await odesl({ ...zaklad(C), akce: 'nahled' }, cP);
test('CZ: zámek cz / CZK', zamekU(C).jazyk === 'cz' && zamekU(C).mena === 'CZK', zamekU(C));
test('CZ: hodnota dealu v CZK = cena nabídky, žádná změna měny', n.status === 200 && n.zmenaMeny === null
  && (radek(n, 'hodnotaDealu').hodnota || {}).currency === 'CZK' && Math.abs(radek(n, 'hodnotaDealu').hodnota.value - cenaKc(C.soubor)) < 0.01, [n.zmenaMeny, radek(n, 'hodnotaDealu')]);
test('CZ: poznámka v Kč', /OCK [\d  ]+ Kč bez DPH/.test(n.poznamka), n.poznamka);
let pred = pozadavky().length;
let r = await odesl({ ...zaklad(C), akce: 'zapis', otisk: n.otisk }, cP);
test('CZ: zápis bez potvrzení měny projde (nic se nemění)', r.status === 200 && r.stav === 'zapsano', r);
let t = JSON.parse((SIM.pdSimStav().tela.filter((x) => x.pozadavek === 'PATCH /api/v2/deals/' + C.deal.id).pop() || {}).telo || '{}');
test('CZ: PATCH value v Kč, měna CZK (nebo beze změny)', t.currency === undefined || t.currency === 'CZK', t);
const S = await odeslanaZakazka({});
n = await odesl({ ...zaklad(S), akce: 'nahled' }, cP);
test('starý zámek bez údaje → CZK jako dosud', !('jazyk' in zamekU(S)) && n.zmenaMeny === null
  && (radek(n, 'hodnotaDealu').hodnota || {}).currency === 'CZK', [zamekU(S), radek(n, 'hodnotaDealu')]);

/* ---------- 3. DE OCK, DEAL V CZK S HODNOTOU ---------- */
puvodniLog('\n===== 3. DE OCK: ZMĚNA MĚNY JEN PO POTVRZENÍ =====\n');
const E = await odeslanaZakazka({ jazyk: 'de', hodnota: 123456 });
const eur = Math.ceil(cenaKc(E.soubor) / KURZ);
n = await odesl({ ...zaklad(E), akce: 'nahled' }, cP);
const hd = radek(n, 'hodnotaDealu');
test('DE: náhled ukáže změnu měny CZK → EUR', n.status === 200 && n.zmenaMeny && n.zmenaMeny.z === 'CZK' && n.zmenaMeny.na === 'EUR', n.zmenaMeny);
test('DE: hodnota dealu v eurech (celá eura nahoru z ceny v Kč, kurz zámku)', hd.hodnota && hd.hodnota.currency === 'EUR' && hd.hodnota.value === eur, hd);
test('DE: řádek hodnoty — dnes 123 456 CZK, kolize se změnou měny', /123 456 CZK/.test(hd.vCrm) && hd.kolize.some((k) => /změna měny dealu CZK → EUR/.test(k)), hd);
test('DE: poznámka s cenou v EUR', new RegExp('OCK ' + eur.toLocaleString('cs-CZ').replace(/\s/g, '[\\s  ]') + ' EUR bez DPH').test(n.poznamka), n.poznamka);
pred = pozadavky().length;
r = await odesl({ ...zaklad(E), akce: 'zapis', otisk: n.otisk }, cP);
test('DE: zápis BEZ potvrzení → 409 menaNepotvrzena', r.status === 409 && r.kod === MENA.PD_MENA_KOD && /CZK → EUR/.test(r.chyba), r);
test('DE: bez potvrzení do Pipedrive nic (jen čtení, žádný PATCH ani poznámka)', zapisyOd(pred).length === 0, zapisyOd(pred));
test('DE: bez potvrzení zakázka beze stopy zápisu (pdOdeslani)', !zakazka(E.soubor).pdOdeslani, zakazka(E.soubor).pdOdeslani);
r = await odesl({ ...zaklad(E), akce: 'zapis', otisk: n.otisk, potvrzeniMeny: 'CZK' }, cP);
test('DE: potvrzení jiné měny (CZK) nestačí → 409, nic', r.status === 409 && r.kod === MENA.PD_MENA_KOD && zapisyOd(pred).length === 0, r);
test('DE: deal v simulátoru pořád 123 456 CZK', D().dealy.find((d) => d.id === E.deal.id).value === 123456 && D().dealy.find((d) => d.id === E.deal.id).currency === 'CZK');
r = await odesl({ ...zaklad(E), akce: 'zapis', otisk: n.otisk, potvrzeniMeny: 'EUR' }, cP);
t = JSON.parse((SIM.pdSimStav().tela.filter((x) => x.pozadavek === 'PATCH /api/v2/deals/' + E.deal.id).pop() || {}).telo || '{}');
test('DE: s potvrzením → 200 zapsáno', r.status === 200 && r.stav === 'zapsano', r);
test('DE: PATCH value v eurech + currency EUR', t.value === eur && t.currency === 'EUR', t);
const dE = D().dealy.find((d) => d.id === E.deal.id);
test('DE: deal v simulátoru v EUR', dE.value === eur && dE.currency === 'EUR', [dE.value, dE.currency]);
test('DE: poznámka k dealu s částkou v EUR', (D().poznamky || []).some((p) => p.deal_id === E.deal.id && / EUR bez DPH/.test(p.content)));

/* ---------- 4. DEAL BEZ HODNOTY ---------- */
puvodniLog('\n===== 4. DEAL BEZ HODNOTY =====\n');
const F = await odeslanaZakazka({ jazyk: 'en', hodnota: 0 });
n = await odesl({ ...zaklad(F), akce: 'nahled' }, cP);
test('EN, deal bez hodnoty: bez potvrzení měny', n.status === 200 && n.zmenaMeny === null, n.zmenaMeny);
r = await odesl({ ...zaklad(F), akce: 'zapis', otisk: n.otisk }, cP);
t = JSON.parse((SIM.pdSimStav().tela.filter((x) => x.pozadavek === 'PATCH /api/v2/deals/' + F.deal.id).pop() || {}).telo || '{}');
test('EN, deal bez hodnoty: zápis rovnou v EUR', r.status === 200 && t.currency === 'EUR' && t.value === Math.ceil(cenaKc(F.soubor) / KURZ), [r.status, t]);

/* ---------- 5. EN PROJ PRODEJ ---------- */
puvodniLog('\n===== 5. EN PROJ: PRODEJ V EURECH =====\n');
const P = await odeslanaZakazka({ jazyk: 'en', typ: 'nabidkaProj', proj: true, hodnota: 50000 });
test('(příprava: PROJ zámek en / EUR)', zamekU(P).jazyk === 'en' && zamekU(P).mena === 'EUR', zamekU(P));
{
  const g = zakazka(P.soubor);
  const a = zk.importZakazka(kopie(g));
  if (OBJ.prodNastav(a, a.varianty[0], OBJ.objDnes(), { kdo: PETRA })) throw new Error('prodNastav');
  const rr = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!rr.ok) throw new Error('prodej ' + JSON.stringify(rr));
}
const zP = zk.importZakazka(kopie(zakazka(P.soubor)));
const papir = G.nabidkaProjData(zP, zP.varianty[0], 'en');
n = await prodej({ soubor: P.soubor, akce: 'nahled' }, cP);
const platby = (n.radky || []).filter((x) => /^platba[1-8]$/.test(x.klic) && x.posle);
test('PROJ prodej: hodnota dealu v EUR = celkem bez DPH nabídky EN', n.status === 200 && (radek(n, 'hodnotaDealu').hodnota || {}).currency === 'EUR'
  && radek(n, 'hodnotaDealu').hodnota.value === papir.souhrn.bezDph, [n.status, n.chyba, radek(n, 'hodnotaDealu'), papir.souhrn.bezDph]);
test('PROJ prodej: Platba 1–8 v EUR', platby.length > 0 && platby.every((x) => x.hodnota && x.hodnota.currency === 'EUR'), platby.map((x) => x.hodnota));
test('PROJ prodej: změna měny CZK → EUR v náhledu', n.zmenaMeny && n.zmenaMeny.na === 'EUR', n.zmenaMeny);
pred = pozadavky().length;
r = await prodej({ soubor: P.soubor, akce: 'zapis', otisk: n.otisk }, cP);
test('PROJ prodej bez potvrzení → 409, do Pipedrive nic', r.status === 409 && r.kod === MENA.PD_MENA_KOD && zapisyOd(pred).length === 0, [r, zapisyOd(pred)]);
r = await prodej({ soubor: P.soubor, akce: 'zapis', otisk: n.otisk, potvrzeniMeny: 'EUR' }, cP);
t = JSON.parse((SIM.pdSimStav().tela.filter((x) => x.pozadavek === 'PATCH /api/v2/deals/' + P.deal.id).pop() || {}).telo || '{}');
const cf = Object.values(t.custom_fields || {}).filter((x) => x && typeof x === 'object' && 'currency' in x);
test('PROJ prodej s potvrzením: PATCH hodnota + Platby v EUR', r.status === 200 && t.currency === 'EUR' && t.value === papir.souhrn.bezDph
  && cf.length === platby.length && cf.every((x) => x.currency === 'EUR'), [r.status, r.chyba, t]);

/* ---------- 5a. #851 PROTOKOL ZÁPISU PRODEJE JEN PROJ (MD4, K72-N1) ---------- */
puvodniLog('\n===== 5a. #851: PROTOKOL ZÁPISU PRODEJE U ZAKÁZKY JEN PROJ =====\n');
{
  /* Jako kolo 72: kalkulace PROJ z webhooku, OCK jen předloha „2026 - OPR - CN - “,
   * číslo PROJ v hlavičce PROJ. Věta protokolu má nést číslo PROJ (číslo z papíru
   * podle zámku, zamekCisloPapir), ne předlohu OCK (variantaCislo). */
  let cisloDealu = '';
  const Q = await odeslanaZakazka({ typ: 'nabidkaProj', proj: true, predZamkem: (z) => {
    /* Číslo z dealu přejde do hlavičky PROJ (soubor i vazba na deal zůstanou). */
    cisloDealu = z.cislo;
    z.projHlavicka = Object.assign(z.projHlavicka || {}, { cislo: z.cislo });
    z.cislo = '2026 - OPR - CN - '; z.projCisloNabidky = ''; } });
  const g = zakazka(Q.soubor);
  const a = zk.importZakazka(kopie(g));
  if (OBJ.prodNastav(a, a.varianty[0], OBJ.objDnes(), { kdo: PETRA })) throw new Error('prodNastav');
  const rr = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!rr.ok) throw new Error('prodej ' + JSON.stringify(rr));
  const nq = await prodej({ soubor: Q.soubor, akce: 'nahled' }, cP);
  let rq = await prodej({ soubor: Q.soubor, akce: 'zapis', otisk: nq.otisk }, cP);
  if (rq.status === 409 && rq.kod === MENA.PD_MENA_KOD) rq = await prodej({ soubor: Q.soubor, akce: 'zapis', otisk: nq.otisk, potvrzeniMeny: 'CZK' }, cP);
  const zq = zakazka(Q.soubor), vq = zq.varianty[0];
  const veta = ((zq.protokol || []).filter((x) => /Zápis prodeje do dealu/.test(x.co)).pop() || {}).co || '';
  const cProj = zam.zamekCisloPapir(zq, vq, 'nabidkaProj'), cOck = zam.variantaCislo(zq, vq);
  test('(příprava #851: zápis prošel, číslo PROJ ≠ předloha OCK)', rq.status === 200 && !!cisloDealu && cProj.startsWith(cisloDealu) && cProj !== cOck,
    [rq.status, rq.chyba, cProj, cOck]);
  test('#851: protokol zápisu prodeje jen PROJ nese číslo PROJ, ne předlohu OCK',
    veta.includes('(varianta ' + cProj + ')') && !veta.includes('(varianta ' + cOck + ')'), [veta.slice(0, 120), cProj, cOck]);
}

/* ---------- 5b. DE OCK PRODEJ: SoD v Kč / v EUR (revize Fable N2) ---------- */
puvodniLog('\n===== 5b. DE OCK PRODEJ A TISK SoD =====\n');
async function prodejOck(menaSod) {
  const A2 = await odeslanaZakazka({ jazyk: 'de', hodnota: 0, upravit: (z, v) => {
    zam.zamkniVariantu(v, { typ: 'sod', kdy: new Date().toISOString(), kdo: 'Test PDE', sod: { mena: menaSod, klice: [] } });
  } });
  const g = zakazka(A2.soubor);
  const a = zk.importZakazka(kopie(g));
  if (OBJ.prodNastav(a, a.varianty[0], OBJ.objDnes(), { kdo: PETRA })) throw new Error('prodNastav');
  const rr = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!rr.ok) throw new Error('prodej ' + JSON.stringify(rr));
  return { A2, n: await prodej({ soubor: A2.soubor, akce: 'nahled' }, cP) };
}
{
  const { A2, n: nKc } = await prodejOck('CZK');
  const sod = OBJ.objSodZaznam(zakazka(A2.soubor).varianty[0]);
  test('(příprava: tisk SoD v Kč uložen, server ho přepočítal)', sod && sod.mena === 'CZK', sod);
  const info = radek(nKc, 'hodnotaSodKc');
  test('N2: SoD v Kč → informační řádek „cena nabídky v EUR bez objednaných příplatků“', nKc.status === 200 && info.stav === 'ponechano'
    && /cena nabídky v EUR bez objednaných příplatků/.test(info.duvod) && !info.posle, info);
  test('N2: SoD v Kč → hodnota dealu = cena nabídky v EUR', (radek(nKc, 'hodnotaDealu').hodnota || {}).currency === 'EUR'
    && radek(nKc, 'hodnotaDealu').hodnota.value === Math.ceil(cenaKc(A2.soubor) / KURZ) && nKc.hodnotaZdroj === 'nabidka', radek(nKc, 'hodnotaDealu'));
  const { A2: B2, n: nEur } = await prodejOck('EUR');
  const sodE = OBJ.objSodZaznam(zakazka(B2.soubor).varianty[0]);
  test('SoD v EUR → bez informačního řádku, hodnota = cena díla SoD v EUR', !radek(nEur, 'hodnotaSodKc').klic && sodE && sodE.mena === 'EUR'
    && (radek(nEur, 'hodnotaDealu').hodnota || {}).value === sodE.bezDph && nEur.hodnotaZdroj === 'sod', [radek(nEur, 'hodnotaDealu'), sodE]);
  const C2 = await odeslanaZakazka({ jazyk: 'cz', hodnota: 0, upravit: (z, v) => {
    zam.zamkniVariantu(v, { typ: 'sod', kdy: new Date().toISOString(), kdo: 'Test PDE', sod: { mena: 'CZK', klice: [] } }); } });
  const g = zakazka(C2.soubor); const a = zk.importZakazka(kopie(g));
  OBJ.prodNastav(a, a.varianty[0], OBJ.objDnes(), { kdo: PETRA });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cP);
  const nCz = await prodej({ soubor: C2.soubor, akce: 'nahled' }, cP);
  test('CZ nabídka + SoD v Kč → bez řádku (beze změny)', nCz.status === 200 && !radek(nCz, 'hodnotaSodKc').klic, nCz.radky && nCz.radky.map((r) => r.klic));
}

/* ---------- 6. ČISTÁ LOGIKA ---------- */
puvodniLog('\n===== 6. pd_mena.mjs =====\n');
test('pdMenaZmena: CZK s hodnotou → EUR = změna', JSON.stringify(MENA.pdMenaZmena({ value: 5, currency: 'CZK' }, { value: 1, currency: 'EUR' })) === '{"z":"CZK","na":"EUR"}');
test('pdMenaZmena: hodnota 0 / null → bez potvrzení', MENA.pdMenaZmena({ value: 0, currency: 'CZK' }, { currency: 'EUR' }) === null
  && MENA.pdMenaZmena({ value: null, currency: 'CZK' }, { currency: 'EUR' }) === null);
test('pdMenaZmena: stejná měna / patch bez měny → nic', MENA.pdMenaZmena({ value: 5, currency: 'EUR' }, { currency: 'eur' }) === null
  && MENA.pdMenaZmena({ value: 5, currency: 'CZK' }, { custom_fields: {} }) === null && MENA.pdMenaZmena({ value: 5, currency: 'CZK' }, null) === null);
test('pdMenaZmena: obecně i EUR → CZK', JSON.stringify(MENA.pdMenaZmena({ value: 5, currency: 'EUR' }, { currency: 'CZK' })) === '{"z":"EUR","na":"CZK"}');
test('pdMenaPotvrzeno', MENA.pdMenaPotvrzeno({}, null) && MENA.pdMenaPotvrzeno({ potvrzeniMeny: 'eur' }, { z: 'CZK', na: 'EUR' })
  && !MENA.pdMenaPotvrzeno({ potvrzeniMeny: true }, { z: 'CZK', na: 'EUR' }) && !MENA.pdMenaPotvrzeno({}, { z: 'CZK', na: 'EUR' }));
{
  const g = (z) => ({ objSodZaznam: () => z });
  test('pdProdejSodEur: SoD v EUR → cena díla v eurech', PP.pdProdejSodEur({}, g({ mena: 'EUR', bezDph: 4321, bezDphKc: 108025 })) === 4321);
  test('pdProdejSodEur: SoD v Kč / bez záznamu / nula → null (platí cena nabídky v EUR)',
    PP.pdProdejSodEur({}, g({ mena: 'CZK', bezDph: 108025, bezDphKc: 108025 })) === null && PP.pdProdejSodEur({}, g(null)) === null
    && PP.pdProdejSodEur({}, g({ mena: 'EUR', bezDph: 0 })) === null && PP.pdProdejSodEur({}, g({ mena: 'EUR', bezDph: null })) === null);
  test('pdProdejSodVKc (N2): jen tisk SoD v Kč, ne v EUR ani bez tisku', PP.pdProdejSodVKc({}, g({ mena: 'CZK', bezDph: 1 })) === true
    && PP.pdProdejSodVKc({}, g({ mena: 'EUR', bezDph: 0 })) === false && PP.pdProdejSodVKc({}, g(null)) === false);
}
test('do sítě za celý běh nic', venku.length === 0, venku);

puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL' + (fail ? '\n' + selhalo.join('\n') : ''));
process.exit(fail ? 1 : 0);
