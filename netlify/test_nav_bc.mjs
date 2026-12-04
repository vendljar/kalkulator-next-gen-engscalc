/* ============================================================
 * NAV-B (#835 krok B) — PŘEPOJENÍ ZAKÁZKY NA JINÝ DEAL V PIPEDRIVE
 * (rozhodnutí J. V. 30. 11. 2026, návrh podklady/navrhy/NAV_BC_navrh.md,
 * revize Fable P1–P9)
 *
 * Skutečné funkce netlify/functions nad PAMĚŤOVÝM úložištěm a SIMULÁTOREM
 * Pipedrive, síť zakázaná. Smyšlené kontakty …@priklad.cz.
 * Spouští se `node netlify/test_nav_bc.mjs`.
 * Pojistka: na kódu před NAV-B (aa847d7) selže import pdPrepojeni* a celé
 * přepojení vrací 409 „jinyDeal“ (doloženo v commitu).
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
let selzeZapis = '';   // P2: zápis tohoto klíče zakázek selže (pád úložiště po PATCH)
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { if (nazev + '/' + k === selzeZapis) throw new Error('úložiště nedostupné (test)'); pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });
const puvodniLog = console.log;
console.log = (...a) => { const t = a.join(' '); if (!t.startsWith('pd_webhook: ') && !t.startsWith('pd_vazba: ')) puvodniLog(...a); };

const { default: webhook } = await import('./functions/pd_webhook.mjs');
const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { default: vazbaFn } = await import('./functions/pd_vazba.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const { pdHashZNazvu } = await import('./lib/pd_mapa.mjs');
const { pdDealPatriZakazce } = await import('./lib/pd_overeni.mjs');
const { pdVazbaSmiPotvrdit, pdVazbaSmiNavazat, pdVazbaNorm } = await import('./lib/pd_vazba.mjs');
const NAV = await import('./lib/pd_navazani.mjs');
const { jadro } = await import('./lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');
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
async function vazba(telo, cookie) {
  const r = await post(vazbaFn, 'https://testweb.example/api/pd/vazba', telo, cookie);
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch (e) { j = { surove: t }; }
  return { status: r.status, ...j };
}
const D = () => SIM.pdSimStav().data;
const pozadavky = () => SIM.pdSimStav().pozadavky;
const tela = () => SIM.pdSimStav().tela;
const HASH_CN = pdHashZNazvu('Číslo nabídky (CN)'), HASH_ODKAZ = pdHashZNazvu('Odkaz na kalkulaci');
const ODKAZ = (soubor) => 'https://testweb.example/?zakazka=' + encodeURIComponent(soubor);

SIM.pdSimReset();
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'nav-bc' }, cA);
for (const [email, jmeno, role] of [['nav.obch@priklad.cz', 'Obch NAV', 'Obchodník'], ['nav.ved@priklad.cz', 'Ved NAV', 'Vedoucí'],
  ['nav.obch2@priklad.cz', 'Obch2 NAV', 'Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cO = await login('nav.obch@priklad.cz', 'Heslo12345x');
const cV = await login('nav.ved@priklad.cz', 'Heslo12345x');

let n = 8450;
async function novaZakazka(nazev, upravit, cookie = cO) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++); z.nazevAkce = 'TEST ' + nazev;
  z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  if (upravit) upravit(z);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cookie)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  return r.soubor;
}
/* Volné dealy simulátoru podle stavu (bez odkazu na kalkulaci). */
const pouzite = new Set();
function volnyDeal(stav = 'open') {
  const d = D().dealy.find((x) => x.status === stav && !pouzite.has(x.id) && !(x.custom_fields || {})[HASH_ODKAZ]);
  pouzite.add(d.id);
  return d;
}
/* Strop navázání na uživatele (20/h) — mezi oddíly testu se nuluje. */
const stropReset = () => { for (const k of [...pamet.keys()]) if (/strop:navazani:/.test(k)) pamet.delete(k); };
/* Deal jako „Realizace“ (webhook pak porovná CN s hlavičkou OCK). */
function realizace(d) {
  const p = D().pole.deal.find((x) => x.field_name === 'Typ zakázky');
  const o = (p.options || []).find((x) => x.label === 'Realizace');
  d.custom_fields[p.field_code] = o.id;
}
const nastavCn = (d, cn) => { if (cn === null) delete d.custom_fields[HASH_CN]; else d.custom_fields[HASH_CN] = cn; };

const KLP2_VETA = (d) => 'Kalkulace nese číslo dealu ' + d + '. Pro jiný deal založte kalkulaci tlačítkem Vygenerovat nabídku v novém dealu.';
const ZAMEK = (z) => ({ zamceno: true, kdy: '2026-11-20T08:00:00.000Z', kdo: 'Obch NAV', cislo: z.cislo });
/* Serverový zásah do uložené verze (zámek, prodej, tisk SoD píše server / tisk). */
function uprav(soubor, fn) {
  const z = zakazka(soubor); fn(z); z.uloRazitko = '2026-11-30T09:' + String(n++ % 60).padStart(2, '0') + ':00.000Z';
  pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
}
const vsechnyPozadavky = (p0) => pozadavky().slice(p0);
const zapisyOd = (p0) => vsechnyPozadavky(p0).filter((x) => !x.startsWith('GET '));
const prot = (soubor) => (zakazka(soubor).protokol || []).map((x) => x.co).join(' | ');
/* Zakázka ručně navázaná (krok A) na volný deal. */
async function navazana(nazev, upravit) {
  stropReset();   // strop 20/h na uživatele čerpají i pomocná navázání
  const soubor = await novaZakazka(nazev, upravit);
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  if (r.status !== 200) throw new Error('navázání ' + JSON.stringify([n1, r]));
  return { soubor, s: d };
}
async function prepoj(soubor, deal, cookie, navic = {}) {
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(deal) }, cookie);
  if (n1.status !== 200) return { nahled: n1, r: n1 };
  const r = await vazba({ soubor, akce: 'navazat', deal: String(deal), otisk: n1.otisk, prepisCn: false,
    prepojitZ: n1.stary ? String(n1.stary.id) : undefined, ...navic }, cookie);
  return { nahled: n1, r };
}
const webhookNa = async (dealId) => (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
  headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId }) }))).json();

/* ============================================================ */
puvodniLog('\n===== ČISTÉ FUNKCE (NAV-B) =====\n');
{
  const st = (zak) => NAV.pdPrepojeniStavZakazky(zak, G);
  const v0 = { id: 'v1' };
  test('stav: bez zámku nic', JSON.stringify(st({ varianty: [v0] })) === '{"odeslana":false,"prodana":false,"sod":false}');
  test('stav: zamčená = odeslaná', st({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z' } }] }).odeslana === true);
  test('stav: prodaná zamčená varianta', st({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z' }, prodano: { datum: '2026-11-21' } }] }).prodana === true);
  test('P6b: odemčený prodej (prázdné v.prodano, ale historie) = prodaná', st({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z' } }],
    prodejHistorie: [{ akce: 'odemceno', varianta: 'v1' }] }).prodana === true);
  test('stav: tisk SoD (i jazykový) na zamčené variantě = sod', st({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z',
    tisky: [{ typ: 'cn' }, { typ: 'sod_de' }] } }] }).sod === true
    && st({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z', tisky: [{ typ: 'cn' }] } }] }).sod === false);
  const A = { role: 'Administrátor' }, V = { role: 'Vedoucí' };
  const zakS = (navic) => ({ pdDealId: '77', pdVazbaWebhook: { deal: '77', stav: 'potvrzeno' }, varianty: [v0], ...navic });
  test('posudek: bez dealu = navazani, s jiným dealem = prepojeni ze 77', NAV.pdPrepojeniPosud({ varianty: [v0] }, '5', V, null, G).rezim === 'navazani'
    && NAV.pdPrepojeniPosud(zakS(), '5', V, null, G).rezim === 'prepojeni' && NAV.pdPrepojeniPosud(zakS(), '5', V, null, G).stary === '77');
  test('posudek: jen pdDealId (bez vazby) = prepojeni', NAV.pdPrepojeniPosud({ pdDealId: '78', varianty: [v0] }, '5', V, null, G).stary === '78');
  test('posudek: týž deal = uzNavazano', NAV.pdPrepojeniPosud(zakS(), '77', V, null, G).odmitnuti.kod === 'uzNavazano');
  const prod = zakS({ varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z' }, prodano: { datum: '2026-11-21' } }] });
  test('J. V. 1. 12.: prodaná — vedoucí i administrátor prepojeni (stav prodana pro upozornění)', NAV.pdPrepojeniPosud(prod, '5', V, null, G).rezim === 'prepojeni'
    && NAV.pdPrepojeniPosud(prod, '5', V, null, G).stav.prodana === true
    && NAV.pdPrepojeniPosud(prod, '5', A, null, G).rezim === 'prepojeni');
  test('posudek: obchodník 403', NAV.pdPrepojeniPosud(zakS(), '5', { role: 'Obchodník' }, null, G).odmitnuti.status === 403);
  test('odkaz starého dealu: náš / cizí / prázdný / smazaný', NAV.pdPrepojeniOdkazStary({ custom_fields: { h: 'L' } }, 'h', 'L') === 'nas'
    && NAV.pdPrepojeniOdkazStary({ custom_fields: { h: 'X' } }, 'h', 'L') === 'cizi' && NAV.pdPrepojeniOdkazStary({ custom_fields: {} }, 'h', 'L') === 'prazdne'
    && NAV.pdPrepojeniOdkazStary({ status: 'deleted' }, 'h', 'L') === 'nenalezen' && NAV.pdPrepojeniOdkazStary(null, 'h', 'L') === 'nenalezen');
  const zv = { pdStav: { a: 1 }, pdZadani: {}, pdOdeslani: { deal: '77' }, pdOrgVitez: { deal: '77' }, pdOrgDealu: { deal: '5' },
    varianty: [{ id: 'v1', prodano: { datum: 'x', pipedrive: { stav: 'zapsano', kdy: 'k', faze: { deal: '77' } } } }] };
  const pryc = NAV.pdPrepojeniVycisti(zv, '5', '2026-11-30T10:00:00.000Z');
  test('P3: vyčistí pdStav, pdZadani, odeslání a vítěze starého dealu; organizaci nového nechá; prodej → čeká',
    !('pdStav' in zv) && !('pdZadani' in zv) && !('pdOdeslani' in zv) && !('pdOrgVitez' in zv) && zv.pdOrgDealu.deal === '5'
    && zv.varianty[0].prodano.pipedrive.stav === 'ceka' && !zv.varianty[0].prodano.pipedrive.faze && pryc.includes('prodano.pipedrive'), [zv, pryc]);
  const o = (x) => NAV.pdNavazaniOtisk({ deal: '5', updateTime: 't', patchBezCn: null, patchSCn: null, razitko: 'r', odmitnuty: false, ...x });
  test('P5: otisk přepojení se liší od navázání i podle starého dealu', o({}) !== o({ stary: '77' }) && o({ stary: '77' }) !== o({ stary: '78' }));
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== PŘEPOJENÍ: NÁHLED, ECHO, JEDEN PATCH DO KAŽDÉHO DEALU =====\n');
let prepojena;
{
  const { soubor, s } = await navazana('přepojení');
  const N = volnyDeal('open');
  nastavCn(N, 'CN-NOVY-1');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  test('náhled: typ prepojeni, starý deal s naším odkazem → smazat', n1.status === 200 && n1.typ === 'prepojeni' && n1.rezim === 'simulator'
    && n1.stary.id === s.id && n1.stary.odkaz === 'nas' && n1.stary.nove === 'smazat' && n1.zakazka.odeslana === false, n1);
  test('náhled: ze starého dealu jen číslo, stav a stav odkazu (R8)', JSON.stringify(Object.keys(n1.stary).sort()) === '["id","nove","odkaz","stav"]'
    && !/@/.test(JSON.stringify(n1)), n1.stary);
  const t0 = tela().length;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false }, cV);
  test('bez echa prepojitZ → 409 prepojeni, nic se nezapsalo', r.status === 409 && r.kod === 'prepojeni' && tela().length === t0
    && zakazka(soubor).pdDealId === String(s.id), r);
  r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: '999' }, cV);
  test('echo s jiným dealem → 409, nic', r.status === 409 && tela().length === t0, r);
  const p0 = pozadavky().length;
  r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: true, prepojitZ: String(s.id) }, cV);
  test('KLP3 D1: ruční navázání si zapamatuje název nového dealu (pdDealNazev)', (zakazka(soubor).pdDealNazev || {}).deal === String(N.id)
    && zakazka(soubor).pdDealNazev.nazev === N.title, zakazka(soubor).pdDealNazev);
  test('vedoucí přepojil neodeslanou zakázku (200, stary.odkaz smazano)', r.status === 200 && r.stary.id === s.id && r.stary.odkaz === 'smazano' && r.zapsano.cn, r);
  const vse = vsechnyPozadavky(p0);
  const naN = vse.filter((x) => x.endsWith('/deals/' + N.id)), naS = vse.filter((x) => x.endsWith('/deals/' + s.id));
  test('P8: N = GET, PATCH, GET; S = GET, PATCH; žádný jiný zápis', JSON.stringify(naN) === JSON.stringify(['GET /api/v2/deals/' + N.id, 'PATCH /api/v2/deals/' + N.id, 'GET /api/v2/deals/' + N.id])
    && JSON.stringify(naS) === JSON.stringify(['GET /api/v2/deals/' + s.id, 'PATCH /api/v2/deals/' + s.id]) && zapisyOd(p0).length === 2, vse);
  const tS = JSON.parse((tela().slice(t0).find((x) => x.pozadavek === 'PATCH /api/v2/deals/' + s.id) || { telo: 'null' }).telo);
  test('PATCH starého dealu nese jen odkaz = null', JSON.stringify(tS) === JSON.stringify({ custom_fields: { [HASH_ODKAZ]: null } }), tS);
  test('starý deal bez odkazu, nový s odkazem a CN', !s.custom_fields[HASH_ODKAZ] && N.custom_fields[HASH_ODKAZ] === ODKAZ(soubor)
    && N.custom_fields[HASH_CN] !== 'CN-NOVY-1');
  const z = zakazka(soubor);
  test('zakázka: pdDealId = N, vazba potvrzená ručně, starý deal v odmítnutých', z.pdDealId === String(N.id) && z.pdVazbaWebhook.deal === String(N.id)
    && z.pdVazbaWebhook.stav === 'potvrzeno' && z.pdVazbaWebhook.zdroj === 'rucne' && (z.pdDealyOdmitnute || []).includes(String(s.id))
    && !(z.pdDealyOdmitnute || []).includes(String(N.id)), z);
  test('rejstřík webhooku: deal:N → zakázka, deal:S pryč', JSON.parse(pamet.get('pd_webhook/deal:' + N.id) || '{}').soubor === soubor
    && !pamet.has('pd_webhook/deal:' + s.id));
  const pt = prot(soubor);
  test('protokol: „přepojil z dealu S na deal N“ + výsledek starého dealu, bez e-mailů', new RegExp('přepojil z dealu ' + s.id + ' na deal ' + N.id).test(pt)
    && new RegExp('Starý deal ' + s.id + ': odkaz na kalkulaci smazán').test(pt) && !/@/.test(pt), pt);
  const ovN = await pdDealPatriZakazce(z, String(N.id), {}, G), ovS = await pdDealPatriZakazce(z, String(s.id), {}, G);
  test('po přepojení zápis pustí jen do N, do S ne', ovN.ok && !ovS.ok, [ovN, ovS]);
  prepojena = { soubor, s, N };
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== PŘEPOJENÍ: STARÝ DEAL CIZÍ / SMAZANÝ / JEN pdDealId / VAZBA ČEKÁ =====\n');
{
  const { soubor, s } = await navazana('cizí odkaz ve starém');
  s.custom_fields[HASH_ODKAZ] = 'https://jinde.example/?zakazka=cizi';
  const N = volnyDeal('open');
  const p0 = pozadavky().length;
  const { nahled, r } = await prepoj(soubor, N.id, cV);
  test('cizí odkaz ve starém dealu: náhled „ponechat“, přepojení bez PATCH starého', nahled.stary.odkaz === 'cizi' && nahled.stary.nove === 'ponechat'
    && r.status === 200 && r.stary.odkaz === 'cizi' && !zapisyOd(p0).some((x) => x.endsWith('/' + s.id))
    && s.custom_fields[HASH_ODKAZ] === 'https://jinde.example/?zakazka=cizi' && (r.varovani || []).some((x) => /ponechán/.test(x)), [nahled.stary, r]);
}
{
  const { soubor, s } = await navazana('smazaný starý');
  s.status = 'deleted';
  const N = volnyDeal('open');
  const p0 = pozadavky().length;
  const { nahled, r } = await prepoj(soubor, N.id, cV);
  test('smazaný starý deal: náhled „nenalezen“, přepojení bez PATCH starého', nahled.stary.odkaz === 'nenalezen' && r.status === 200
    && r.stary.odkaz === 'nenalezen' && !zapisyOd(p0).some((x) => x.endsWith('/' + s.id)) && /není \(smazaný\)/.test(prot(soubor)), [nahled.stary, r]);
}
{
  const S = volnyDeal('open');
  const soubor = await novaZakazka('jen pdDealId', (z) => { z.pdDealId = String(S.id); });
  const N = volnyDeal('open');
  const p0 = pozadavky().length;
  const { nahled, r } = await prepoj(soubor, N.id, cV);
  test('zakázka jen s pdDealId (bez vazby): přepojení, starý bez odkazu → bez PATCH', nahled.typ === 'prepojeni' && nahled.stary.odkaz === 'prazdne'
    && r.status === 200 && zapisyOd(p0).length === 1 && zakazka(soubor).pdDealId === String(N.id)
    && zakazka(soubor).pdDealyOdmitnute.includes(String(S.id)), [nahled, r, zapisyOd(p0)]);
}
{
  /* Vazba „ceka“ z webhooku na S → přepojení (vedoucí). */
  const S = volnyDeal('open');
  const soubor = await novaZakazka('vazba čeká');
  nastavCn(S, zakazka(soubor).cislo); realizace(S);
  const w = await webhookNa(S.id);
  const N = volnyDeal('open');
  const { nahled, r } = await prepoj(soubor, N.id, cV);
  test('vazba „ceka“ na S → přepojení na N (potvrzeno, ručně)', w.ok && nahled.typ === 'prepojeni' && r.status === 200
    && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno' && zakazka(soubor).pdVazbaWebhook.deal === String(N.id), [w.akce, nahled.status, r]);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== MEZE: ODESLANÁ / PRODANÁ / SoD / P6b / VYHRANÝ N =====\n');
{
  const { soubor, s } = await navazana('odeslaná');
  uprav(soubor, (z) => { z.varianty[0].zamek = ZAMEK(z); });
  const N = volnyDeal('open');
  const { nahled, r } = await prepoj(soubor, N.id, cV);
  test('odeslaná: vedoucí přepojí, náhled upozorní na totéž číslo nabídky', nahled.zakazka.odeslana && (nahled.varovani || []).some((x) => /totéž číslo nabídky/.test(x))
    && r.status === 200 && zakazka(soubor).pdDealId === String(N.id), [nahled, r]);
  test('… zamčená varianta se nezměnila', JSON.stringify(zakazka(soubor).varianty[0].zamek) === JSON.stringify(ZAMEK(zakazka(soubor))) && !!s);
}
{
  const { soubor, s } = await navazana('prodaná');
  uprav(soubor, (z) => { z.varianty[0].zamek = ZAMEK(z); z.varianty[0].prodano = { datum: '2026-11-25', kdo: 'Obch NAV', kdy: '2026-11-25T10:00:00.000Z',
    pipedrive: { stav: 'zapsano', kdy: '2026-11-25T10:00:05.000Z' } }; z.pdOdeslani = { deal: String(s.id), varianty: {} }; });
  const N = volnyDeal('open');
  const x = await prepoj(soubor, N.id, cV);
  test('J. V. 1. 12.: prodanou přepojí vedoucí obchodu; náhled: prodej zůstává ve starém dealu, zapsat znovu', x.r.status === 200 && x.nahled.zakazka.prodana
    && (x.nahled.varovani || []).some((v) => /zůstává/.test(v) && /zapište ho znovu/.test(v)), x);
  const z = zakazka(soubor);
  test('P3: zápis prodeje znovu „čeká“, odeslání starého dealu smazané', z.varianty[0].prodano.pipedrive.stav === 'ceka' && !z.pdOdeslani
    && /prodej ve starém dealu zůstal/.test(prot(soubor)), [z.varianty[0].prodano, z.pdOdeslani]);
}
{
  const { soubor } = await navazana('P6b historie');
  uprav(soubor, (z) => { z.varianty[0].zamek = ZAMEK(z); z.prodejHistorie = [{ akce: 'prodano', varianta: z.varianty[0].id, kdy: '2026-11-25T10:00:00.000Z' },
    { akce: 'odemceno', varianta: z.varianty[0].id, kdy: '2026-11-26T10:00:00.000Z' }]; });
  const x = await prepoj(soubor, volnyDeal('open').id, cV);
  test('P6b: odemčený prodej (historie) = prodaná — vedoucí přepojí, náhled upozorní na prodej', x.r.status === 200 && x.nahled.zakazka.prodana
    && (x.nahled.varovani || []).some((v) => /zapište ho znovu/.test(v)), x);
}
{
  const { soubor } = await navazana('po SoD');
  uprav(soubor, (z) => { z.varianty[0].zamek = Object.assign(ZAMEK(z), { tisky: [{ typ: 'cn', kdy: '2026-11-20T08:00:00.000Z' }, { typ: 'sod', kdy: '2026-11-22T08:00:00.000Z' }] }); });
  const x = await prepoj(soubor, volnyDeal('open').id, cV);
  test('J. V. 1. 12.: po tisku SoD přepojí vedoucí, náhled upozorní na smlouvu', x.r.status === 200 && x.nahled.zakazka.sod
    && (x.nahled.varovani || []).some((v) => /smlouva o dílo/.test(v)), x);
}
{
  const { soubor } = await navazana('vyhraný nový');
  const W = volnyDeal('won');
  test('vyhraný nový deal: vedoucí 403, administrátor 200', (await prepoj(soubor, W.id, cV)).r.status === 403 && (await prepoj(soubor, W.id, cA)).r.status === 200);
}
{
  const { soubor } = await navazana('obchodník');
  const x = await prepoj(soubor, volnyDeal('open').id, cO);
  test('obchodník (autor) přepojit nesmí 403', x.r.status === 403, x.r);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== CHYBOVÉ CESTY A SOUBĚH =====\n');
{
  const { soubor, s } = await navazana('chyba PATCH N');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: (p) => { if (p.startsWith('PATCH')) SIM.pdSimNastav({ scenar: 'vypadek' }); } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null, scenar: '' });
  test('chyba PATCH N: 502, zakázka dál na S, starý deal s odkazem, rejstřík beze změny', r.status === 502 && zakazka(soubor).pdDealId === String(s.id)
    && s.custom_fields[HASH_ODKAZ] === ODKAZ(soubor) && JSON.parse(pamet.get('pd_webhook/deal:' + s.id) || '{}').soubor === soubor
    && !pamet.has('pd_webhook/deal:' + N.id), r);
}
{
  const { soubor, s } = await navazana('chyba PATCH S');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let patchu = 0;
  /* scénář platí už pro požadavek, při kterém se zapne: první PATCH (N) projde, druhý (S) selže */
  SIM.pdSimNastav({ poPozadavku: (p) => { if (p.startsWith('PATCH') && ++patchu === 2) SIM.pdSimNastav({ scenar: 'vypadek' }); } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null, scenar: '' });
  test('Q4 a: chyba Pipedrive u starého dealu → přepojení platí, varování „ručně“, protokol', r.status === 200 && zakazka(soubor).pdDealId === String(N.id)
    && (r.varovani || []).some((x) => /ručně/.test(x)) && /smažte ho v Pipedrive ručně/.test(prot(soubor)) && r.stary.odkaz === 'nezjisteno', r);
}
{
  /* Časový limit volání starého dealu (zápis visí) → přepojení platí. */
  const { soubor, s } = await navazana('visí PATCH S');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let patchu = 0;
  SIM.pdSimNastav({ poPozadavku: (p) => { if (p.startsWith('PATCH') && ++patchu === 1) SIM.pdSimNastav({ scenar: 'zapisVisi' }); } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null, scenar: '' });
  test('P1: zápis starého dealu nedoběhne (limit) → zakázka už přepojená, varování', r.status === 200 && zakazka(soubor).pdDealId === String(N.id)
    && r.stary.odkaz === 'nezjisteno', r);
}
{
  /* Pád zápisu zakázky po PATCH N → 500; opakování bez druhého PATCH N. */
  const { soubor, s } = await navazana('pád zápisu');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  selzeZapis = 'zakazky/z/' + soubor;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  selzeZapis = '';
  test('pád zápisu zakázky po PATCH N → 500 vazbaNeulozena, zakázka dál na S, starý odkaz nedotčen', r.status === 500 && r.kod === 'vazbaNeulozena'
    && zakazka(soubor).pdDealId === String(s.id) && s.custom_fields[HASH_ODKAZ] === ODKAZ(soubor), r);
  const p0 = pozadavky().length;
  const x = await prepoj(soubor, N.id, cV);
  test('… opakování: náhled (odkaz N už náš), jen PATCH starého dealu', x.nahled.odkaz.dnes === 'nas' && x.r.status === 200
    && JSON.stringify(zapisyOd(p0)) === JSON.stringify(['PATCH /api/v2/deals/' + s.id]), [x.nahled.odkaz, zapisyOd(p0)]);
}
{
  /* Zakázka uložená mezi náhledem a potvrzením → 409, nic. */
  const { soubor, s } = await navazana('uložená mezi kroky');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  const g = zakazka(soubor); const a = kopie(g); a.nazevAkce = 'TEST mezi kroky';
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cO)).json();
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  test('uložená mezi kroky → 409 zmeneno, nic do Pipedrive', u.ok && r.status === 409 && r.kod === 'zmeneno' && tela().length === t0, r);
}
{
  /* P2: během PATCH N jiná instance zakázku navede na JINÝ deal (X) → čerstvá kopie posouzená znovu: starý deal
   * nesedí → 409, vazba se nezapíše, starý deal ani rejstřík se nedotknou. */
  const { soubor, s } = await navazana('P2 jiný deal během');
  const N = volnyDeal('open'), X = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'PATCH /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(soubor); g.pdDealId = String(X.id); g.pdVazbaWebhook = { ...g.pdVazbaWebhook, deal: String(X.id) };
      g.uloRazitko = 'cizi-razitko-p2'; pamet.set('zakazky/z/' + soubor, JSON.stringify(g));
    }
  } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null });
  const z = zakazka(soubor);
  test('P2: zakázka během potvrzení na jiném dealu → 409 „odkaz už míří …, zakázka se změnila“, cizí stav zůstal', r.status === 409 && r.kod === 'vazbaNeulozena'
    && /už míří na tuto zakázku/.test(r.chyba || '') && z.pdDealId === String(X.id) && z.uloRazitko === 'cizi-razitko-p2', r);
  test('… starý deal se nedotkl (odkaz zůstal)', s.custom_fields[HASH_ODKAZ] === ODKAZ(soubor));
}
{
  /* P2 + P3: prodej zapsaný během potvrzení (jiná instance) — vedoucí smí (J. V. 1. 12.), čerstvá kopie se
   * vyčistí: zápis prodeje do starého dealu → „čeká“, prodej zůstane. */
  const { soubor, s } = await navazana('P2 prodej během');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'PATCH /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(soubor); g.varianty[0].zamek = ZAMEK(g);
      g.varianty[0].prodano = { datum: '2026-11-30', kdo: 'x', kdy: '2026-11-30T10:00:00.000Z', pipedrive: { stav: 'zapsano', kdy: '2026-11-30T10:00:05.000Z' } };
      g.uloRazitko = 'cizi-razitko-p2b'; pamet.set('zakazky/z/' + soubor, JSON.stringify(g));
    }
  } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null });
  const z = zakazka(soubor);
  test('P2+P3: prodej během potvrzení → přepojeno, prodej zůstal, jeho zápis „čeká“', r.status === 200 && z.pdDealId === String(N.id)
    && !!z.varianty[0].prodano && z.varianty[0].prodano.pipedrive.stav === 'ceka', [r, z.varianty[0].prodano]);
}
{
  /* P2: uložení zakázky během ČTENÍ nového dealu (po porovnání otisku, před PATCH) → 409, do Pipedrive nic. */
  const { soubor, s } = await navazana('P2 před PATCH');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'GET /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(soubor); g.nazevAkce = 'TEST před PATCH'; g.uloRazitko = 'cizi-razitko-p2b'; pamet.set('zakazky/z/' + soubor, JSON.stringify(g));
    }
  } });
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null });
  test('P2: uložení během čtení dealu (před PATCH) → 409 zmeneno, žádný zápis do Pipedrive', r.status === 409 && r.kod === 'zmeneno'
    && tela().length === t0 && zakazka(soubor).pdDealId === String(s.id), r);
}
{
  /* Cizí neškodné uložení během PATCH N → vazba na čerstvou kopii, cizí změna zůstane. */
  const { soubor, s } = await navazana('S1 přepojení');
  const N = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'PATCH /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(soubor); g.nazevAkce = 'TEST cizí uložení'; g.uloRazitko = 'cizi-razitko-s1b'; pamet.set('zakazky/z/' + soubor, JSON.stringify(g));
    }
  } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, prepojitZ: String(s.id) }, cV);
  SIM.pdSimNastav({ poPozadavku: null });
  const z = zakazka(soubor);
  test('cizí uložení během PATCH N zůstane, přepojení zapsané', r.status === 200 && z.nazevAkce === 'TEST cizí uložení' && z.pdDealId === String(N.id), r);
  /* Stará kopie z prohlížeče (razítko před akcí) → 409, deal se nevrátí. */
  const stara = kopie(z); stara.pdDealId = String(s.id);
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: stara, ocekavaneRazitko: 'cizi-razitko-s1b' }, cO)).json();
  test('P8: uložení staré kopie z prohlížeče → odmítnuto, pdDealId zůstane N, S v odmítnutých', !u.ok && zakazka(soubor).pdDealId === String(N.id)
    && zakazka(soubor).pdDealyOdmitnute.includes(String(s.id)), u);
}
{
  /* Souběh: dvě zakázky se přepojují na týž N → jedna 200, druhá 409. */
  const a = await navazana('souběh A'), b = await navazana('souběh B');
  const N = volnyDeal('open');
  const na = await vazba({ soubor: a.soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  const nb = await vazba({ soubor: b.soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  const [ra, rb] = await Promise.all([
    vazba({ soubor: a.soubor, akce: 'navazat', deal: String(N.id), otisk: na.otisk, prepisCn: false, prepojitZ: String(a.s.id) }, cA),
    vazba({ soubor: b.soubor, akce: 'navazat', deal: String(N.id), otisk: nb.otisk, prepisCn: false, prepojitZ: String(b.s.id) }, cV)]);
  test('souběh dvou přepojení na týž deal: jedna 200, druhá 409', [ra.status, rb.status].sort().join() === '200,409', [ra, rb]);
}
{
  /* N v odmítnutých zakázky → bez „přesto navázat“ 409, s ním 200. */
  const N = volnyDeal('open');
  const { soubor, s } = await navazana('odmítnutý N');
  uprav(soubor, (z) => { z.pdDealyOdmitnute = [String(N.id)]; });
  let x = await prepoj(soubor, N.id, cV);
  test('odmítnutý nový deal: bez souhlasu 409 odmitnuty', x.nahled.odmitnuty && x.r.status === 409 && x.r.kod === 'odmitnuty', x.r);
  x = await prepoj(soubor, N.id, cV, { odmitnutyPresto: true });
  const z = zakazka(soubor);
  test('… s „přesto“ 200: N z odmítnutých ven, S do nich', x.r.status === 200 && !z.pdDealyOdmitnute.includes(String(N.id)) && z.pdDealyOdmitnute.includes(String(s.id)), z.pdDealyOdmitnute);
}
{
  /* Strop potvrzení na starý deal. */
  const { soubor, s } = await navazana('strop starého');
  for (const k of [...pamet.keys()]) if (/strop/.test(k) && k.includes('deal:' + s.id)) pamet.delete(k);
  let posledni;
  const dvaN = [volnyDeal('open').id, volnyDeal('open').id];   // nový deal střídavě — jeho strop se nevyčerpá
  for (let i = 0; i < NAV.PD_NAVAZANI_STROP_DEAL + 1; i++) {
    stropReset();
    posledni = await vazba({ soubor, akce: 'navazat', deal: String(dvaN[i % 2]), otisk: 'c'.repeat(32), prepisCn: false, prepojitZ: String(s.id) }, cA);
  }
  test('strop potvrzení na starý deal → 429', posledni.status === 429 && /starého dealu/.test(posledni.chyba || ''), posledni);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== WEBHOOK PO PŘEPOJENÍ =====\n');
{
  const { soubor, s, N } = prepojena;
  nastavCn(s, zakazka(soubor).cislo); realizace(s);
  const w = await webhookNa(s.id);
  test('webhook ze starého dealu: odmítnut („navázaná na jiný deal“), zakázka dál na N, nic nového nezaloženo', !w.ok && /jiný deal/.test(w.chyba || '')
    && zakazka(soubor).pdDealId === String(N.id) && !pamet.has('pd_webhook/deal:' + s.id), w);
  nastavCn(N, zakazka(soubor).cislo); realizace(N);
  const w2 = await webhookNa(N.id);
  test('webhook z nového dealu najde přepojenou zakázku (rejstřík), vazba zůstane potvrzená', w2.ok && w2.soubor === soubor
    && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno' && zakazka(soubor).pdVazbaWebhook.deal === String(N.id), w2);
}


/* ============================================================
 * NAV-C (#835 krok C) — ODPOJENÍ PRÁZDNÉ KALKULACE ZALOŽENÉ WEBHOOKEM
 * ============================================================ */
puvodniLog('\n===== NAV-C: ODPOJENÍ PRÁZDNÉ KALKULACE =====\n');
let cnWeb = 9600;
/* Deal, na který webhook „Vygenerovat nabídku“ založil novou (prázdnou) kalkulaci E. */
async function dealSPrazdnou() {
  const N = volnyDeal('open');
  /* #850: nová kalkulace z webhooku = OPR-CN-<id>; CN dealu „CN-<id>“ od automatizace. */
  cnWeb++; nastavCn(N, 'CN-' + N.id); realizace(N);
  const w = await webhookNa(N.id);
  if (!w.ok || w.akce !== 'zalozeno') throw new Error('webhook ' + JSON.stringify(w));
  return { N, E: w.soubor };
}
async function navazSOdpojenim(soubor, deal, cookie, navic = {}) {
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(deal) }, cookie);
  if (n1.status !== 200) return { nahled: n1, r: n1 };
  const r = await vazba({ soubor, akce: 'navazat', deal: String(deal), otisk: n1.otisk, prepisCn: false,
    prepojitZ: n1.stary ? String(n1.stary.id) : undefined, odpojit: n1.odpojit ? n1.odpojit.soubor : undefined, kOdstraneni: true, ...navic }, cookie);
  return { nahled: n1, r };
}
const rejstrikZaznam = (soubor) => ((JSON.parse(pamet.get('zakazky/_rejstrik') || '{}').zakazky) || []).find((x) => x.soubor === soubor) || null;
{
  const N_ = NAV;
  test('čisté: soubor z našeho odkazu, cizí adresa ne', N_.pdOdpojeniSouborZOdkazu('https://t.example/?zakazka=E-1.json', 'https://t.example/?zakazka=Z.json') === 'E-1.json'
    && N_.pdOdpojeniSouborZOdkazu('https://jinde.example/?zakazka=E-1.json', 'https://t.example/?zakazka=Z.json') === ''
    && N_.pdOdpojeniSouborZOdkazu('https://t.example/?zakazka=..%2Fx', 'https://t.example/?zakazka=Z.json') === '');
  test('čisté: kandidát — rejstřík a odkaz musí ukazovat na tutéž kalkulaci', N_.pdOdpojeniKandidat({ deal: '7', soubor: 'Z', indexSoubor: 'E', indexPdDeal: '7',
    odkazDealu: 'https://t/?zakazka=E', nasOdkaz: 'https://t/?zakazka=Z' }) === 'E'
    && N_.pdOdpojeniKandidat({ deal: '7', soubor: 'Z', indexSoubor: 'E', indexPdDeal: '7', odkazDealu: 'https://t/?zakazka=F', nasOdkaz: 'https://t/?zakazka=Z' }) === ''
    && N_.pdOdpojeniKandidat({ deal: '7', soubor: 'Z', indexSoubor: 'E', indexPdDeal: '7', odkazDealu: 'https://jinde/?zakazka=E', nasOdkaz: 'https://t/?zakazka=Z' }) === '');
  const e0 = { autor: 'pipedrive-webhook', upravil: 'pipedrive-webhook', pdDealId: '7', pdVazbaWebhook: { deal: '7', stav: 'webhook', zalozil: true, strana: 'ock' }, varianty: [{ id: 'v1' }] };
  const pr = (x) => N_.pdOdpojeniPrazdna(x, '7', null, G);
  test('čisté: prázdná z webhooku OK, nedotčená', pr(e0).ok && N_.pdOdpojeniNedotcena(e0));
  test('K72-I1 čisté: věta protokolu podle nedotčenosti', /\(prázdná, /.test(N_.pdOdpojeniProtokol('7', 'Z1', false, true))
    && /\(upravená, nic neodešlo, /.test(N_.pdOdpojeniProtokol('7', 'Z1', false, false))
    && !/prázdná/.test(N_.pdOdpojeniProtokol('7', 'Z1', true, false)));
  test('P4: výluky — zamčená, 2 varianty, odeslání do PD, vítěz zapsán, objednané, další zákazníci, ruční vazba, jiný deal', !pr({ ...e0, varianty: [{ id: 'v1', zamek: { zamceno: true, kdy: '2026-11-20T08:00:00.000Z' } }] }).ok
    && !pr({ ...e0, varianty: [{ id: 'v1' }, { id: 'v2' }] }).ok && !pr({ ...e0, pdOdeslani: { deal: '7' } }).ok
    && !pr({ ...e0, pdOrgVitez: { deal: '7', stav: 'zapsano' } }).ok && !pr({ ...e0, objednane: { varianta: 'v1', klice: [] } }).ok
    && !pr({ ...e0, dalsiZakaznici: [{ id: 'z2' }] }).ok && !pr({ ...e0, pdVazbaWebhook: { deal: '7', stav: 'potvrzeno', zdroj: 'rucne' } }).ok
    && !N_.pdOdpojeniPrazdna(e0, '8', null, G).ok && !pr({ ...e0, autor: 'x@priklad.cz', pdVazbaWebhook: { deal: '7', stav: 'webhook', strana: 'ock' } }).ok);
  test('N1: varianta odeslaná a odemčená administrátorem není prázdná', !pr({ ...e0, varianty: [{ id: 'v1', odemceni: [{ kdo: 'a', kdy: '2026-11-29T10:00:00.000Z' }] }] }).ok
    && /odemčená/.test(pr({ ...e0, varianty: [{ id: 'v1', odemceni: [{ kdo: 'a' }] }] }).duvod));
  test('N2: deal nedrží / neexistuje → zastaraly', N_.pdOdpojeniPrazdna(e0, '8', null, G).zastaraly === true && N_.pdOdpojeniPrazdna(null, '7', null, G).zastaraly === true
    && !pr({ ...e0, varianty: [{ id: 'v1' }, { id: 'v2' }] }).zastaraly);
}
{
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C navázání');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cV);
  test('C náhled: deal drží prázdná E → nabídne odpojit, nedotčená = výchozí k odstranění', n1.status === 200 && n1.odpojit && n1.odpojit.soubor === E
    && n1.odpojit.nedotcena === true && n1.odpojit.kOdstraneniVychozi === true && n1.odpojit.variant === 1 && (n1.varovani || []).some((x) => /prázdná kalkulace/.test(x)), n1);
  const t0 = tela().length;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false }, cV);
  test('C bez echa odpojit → 409 odpojit, nic', r.status === 409 && r.kod === 'odpojit' && tela().length === t0 && zakazka(E).pdDealId === String(N.id), r);
  const p0 = pozadavky().length;
  r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cV);
  test('C: vedoucí navázal a odpojil (Q5 a), odpověď odpojeno', r.status === 200 && r.odpojeno && r.odpojeno.soubor === E && r.odpojeno.kOdstraneni === true, r);
  test('C: do Pipedrive jen GET a jeden PATCH nového dealu', JSON.stringify(zapisyOd(p0)) === JSON.stringify(['PATCH /api/v2/deals/' + N.id]), zapisyOd(p0));
  const e = zakazka(E), z = zakazka(soubor);
  test('C: E odpojená — vazba zrušená, bez dealu, deal v odmítnutých, k odstranění, nic nesmazáno', !!e && e.pdVazbaWebhook.stav === 'zruseno' && !e.pdDealId
    && e.pdDealyOdmitnute.includes(String(N.id)) && e.kOdstraneni && e.kOdstraneni.deal === String(N.id) && Array.isArray(e.varianty), e);
  test('C: protokol E „odpojil … nic se nesmazalo“, Z navázaná', /odpojil od dealu/.test((e.protokol || []).map((x) => x.co).join(' ')) && z.pdDealId === String(N.id)
    && z.pdVazbaWebhook.stav === 'potvrzeno');
  /* K72-I1 #852: nedotčená E se v protokolu jmenuje „prázdná“ (jako v náhledu). */
  test('K72-I1: protokol nedotčené E říká „prázdná“, ne „upravená“', /\(prázdná, založená webhookem\)/.test((e.protokol || []).map((x) => x.co).join(' '))
    && !/upravená/.test((e.protokol || []).map((x) => x.co).join(' ')), e.protokol);
  test('C: rejstřík webhooku deal → Z, odkaz v dealu → Z, rejstřík zakázek E se štítkem', JSON.parse(pamet.get('pd_webhook/deal:' + N.id)).soubor === soubor
    && N.custom_fields[HASH_ODKAZ] === ODKAZ(soubor) && rejstrikZaznam(E) && rejstrikZaznam(E).kOdstraneni === true && !rejstrikZaznam(soubor).kOdstraneni);
  const ovE = await pdDealPatriZakazce(e, String(N.id), {}, G);
  test('C: E už do dealu zapisovat nemůže', !ovE.ok, ovE);
  test('C: náhled ukázal odkaz „míří na odpojovanou kalkulaci“', n1.odkaz.dnes === 'odpojovana', n1.odkaz);
  const nKalk = [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).length;
  const w0 = await webhookNa(N.id);
  test('P8: webhook z dealu po C BEZ přepisu CN: nesoulad → odmítnut, E znovu nenaváže, nic nezaloží', !w0.ok && !zakazka(E).pdDealId
    && [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).length === nKalk && zakazka(soubor).pdDealId === String(N.id), w0);
  nastavCn(N, zakazka(soubor).cislo);   // jako po přepisu CN v náhledu
  const w = await webhookNa(N.id);
  test('P8: webhook z dealu po C S přepisem CN najde Z (rejstřík), ne E', w.ok && w.soubor === soubor && !zakazka(E).pdDealId, w);
  /* Příznak drží server: uložení z prohlížeče bez příznaku ho nesmaže (kalkulaci prohlížeč
   * nejdřív „připraví“ — pdCerstva zahodí, ceník nasadí, jako po otevření). */
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  const e1 = zakazka(E);
  const kop = kopie(e1); delete kop.kOdstraneni;
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: kop, ocekavaneRazitko: e1.uloRazitko }, cA)).json();
  test('P4: uložení z prohlížeče příznak nesmaže', u.ok && !!zakazka(E).kOdstraneni, u);
  /* Zrušení označení: vedoucí 403, administrátor 200. */
  let x = await vazba({ soubor: E, akce: 'odstraneni-zrusit' }, cV);
  test('zrušit označení: vedoucí 403', x.status === 403, x);
  x = await vazba({ soubor: E, akce: 'odstraneni-zrusit' }, cA);
  /* #850 (O9): E nese číslo z dealu N, na který už navázaná není — označení drží,
   * číslo se uvolní až smazáním (dřív administrátor označení zrušil → 200). */
  test('#850 O9: zrušit označení u čísla z dealu: i administrátor 409, příznak zůstává', x.status === 409 && !!zakazka(E).kOdstraneni
    && /uvolní/.test(x.chyba || ''), x);
  x = await vazba({ soubor: E, akce: 'odstraneni-zrusit' }, cA);
  test('zrušit označení podruhé 409', x.status === 409, x);
}
{
  /* Klient příznak nepodstrčí (nová zakázka i uložení). */
  const s1 = await novaZakazka('C podvrh', (z) => { z.kOdstraneni = { kdo: 'x', kdy: '2026-11-30T10:00:00.000Z', deal: '5', duvod: 'x' }; });
  test('P4: nová zakázka s podstrčeným kOdstraneni ho nemá', !zakazka(s1).kOdstraneni);
}
{
  /* E, kterou po otevření uložil člověk: výchozí NE, náhled ukáže kdo; odpojení jde (Q1 a). */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  const g = zakazka(E); const a = kopie(g); a.nazevAkce = 'TEST otevřeno obchodníkem';
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cA)).json();
  const soubor = await novaZakazka('C dotčená');
  const { nahled, r } = await navazSOdpojenim(soubor, N.id, cA, { kOdstraneni: false });
  /* #850 (O9): E nese číslo z dealu — „k odstranění“ je povinné (dřív u uložené E výchozí NE). */
  test('Q1 a / P4 + #850: E uložená člověkem — označení povinné (číslo z dealu), náhled „naposledy uložil“', u.ok && nahled.odpojit && nahled.odpojit.nedotcena === false
    && nahled.odpojit.kOdstraneniVychozi === true && nahled.odpojit.kOdstraneniPovinne === true && !!nahled.odpojit.upravil && (nahled.varovani || []).some((x) => /naposledy ji uložil/.test(x)), nahled);
  test('#850 O9: odpojení i bez zaškrtnutí → E „k odstranění“ (číslo z dealu)', r.status === 200 && !!zakazka(E).kOdstraneni && zakazka(E).pdVazbaWebhook.stav === 'zruseno'
    && r.odpojeno && r.odpojeno.kOdstraneni === true, r);
  /* K72-I1 #852: náhled ji pozná jako upravenou — protokol nesmí psát „prázdná“. */
  const pE = (zakazka(E).protokol || []).map((x) => x.co).filter((x) => /odpojil od dealu/.test(x)).join(' | ');
  test('K72-I1: protokol E uložené člověkem říká „upravená, nic neodešlo“, ne „prázdná“', /\(upravená, nic neodešlo, založená webhookem\)/.test(pE)
    && !/prázdná/.test(pE), pE);
}
{
  /* E neprázdná (zamčená / 2 varianty) → obsazeno s důvodem. */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { z.varianty[0].zamek = ZAMEK(z); });
  const soubor = await novaZakazka('C zamčená E');
  stropReset();
  const r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  test('E se zamčenou nabídkou → 409 obsazeno „nejde odpojit: má odeslanou“', r.status === 409 && r.kod === 'obsazeno' && /nejde odpojit: má odeslanou/.test(r.chyba || ''), r);
  const d2 = await dealSPrazdnou();
  uprav(d2.E, (z) => { z.varianty.push(kopie(z.varianty[0])); z.varianty[1].id = z.varianty[1].id + 'b'; });
  stropReset();
  const r2 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d2.N.id) }, cA);
  test('E se dvěma variantami → 409 obsazeno', r2.status === 409 && /2 variant/.test(r2.chyba || ''), r2);
}
{
  /* E uložená mezi náhledem a potvrzením → 409 zmeneno (otisk nese razítko E). */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C E mezi kroky');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  uprav(E, (z) => { z.nazevAkce = 'TEST E mezi kroky'; });
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cA);
  test('E změněná mezi kroky → 409 zmeneno, nic', r.status === 409 && r.kod === 'zmeneno' && tela().length === t0 && zakazka(E).pdDealId === String(N.id), r);
}
{
  /* P2: E se během PATCH zamkne (tisk) → nic dalšího, věta „odkaz už míří … E se mezitím změnila“. */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C P2 E tisk');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'PATCH /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(E); g.varianty[0].zamek = Object.assign(ZAMEK(g), { tisky: [{ typ: 'cn', kdy: '2026-11-30T10:00:00.000Z' }] });
      g.uloRazitko = 'cizi-razitko-e'; pamet.set('zakazky/z/' + E, JSON.stringify(g));
    }
  } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cA);
  SIM.pdSimNastav({ poPozadavku: null });
  test('P2: E vytištěná během potvrzení → 409, E nedotčená (vazba, deal, bez příznaku), Z bez dealu', r.status === 409 && r.kod === 'vazbaNeulozena'
    && /už míří na tuto zakázku/.test(r.chyba || '') && /se mezitím změnila/.test(r.chyba || '') && zakazka(E).pdDealId === String(N.id)
    && zakazka(E).pdVazbaWebhook.stav === 'webhook' && !zakazka(E).kOdstraneni && !zakazka(soubor).pdDealId, r);
}
{
  /* P2: E se zamkne během čtení dealu (před PATCH) → 409 zmeneno, do Pipedrive nic. */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C P2 E před PATCH');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  let jednou = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (jednou && q === 'GET /api/v2/deals/' + N.id) {
      jednou = false;
      const g = zakazka(E); g.varianty[0].zamek = ZAMEK(g); g.uloRazitko = 'cizi-razitko-e2'; pamet.set('zakazky/z/' + E, JSON.stringify(g));
    }
  } });
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cA);
  SIM.pdSimNastav({ poPozadavku: null });
  /* E se čte až po čtení dealu — změnu zachytí posouzení / otisk (obsazeno nebo zmeneno). */
  test('P2: E zamčená během čtení dealu → 409, žádný PATCH, E dál na dealu', r.status === 409 && ['obsazeno', 'zmeneno'].includes(r.kod)
    && tela().length === t0 && zakazka(E).pdDealId === String(N.id), r);
}
{
  /* Pád zápisu Z po odpojení E → 500; opakování: deal volný, bez druhého PATCH, Z navázaná. */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C pád Z');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  selzeZapis = 'zakazky/z/' + soubor;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cA);
  selzeZapis = '';
  test('pád zápisu Z po odpojení E → 500, E odpojená, Z bez dealu', r.status === 500 && r.kod === 'vazbaNeulozena' && !zakazka(E).pdDealId && !zakazka(soubor).pdDealId, r);
  const p0 = pozadavky().length;
  const x = await navazSOdpojenim(soubor, N.id, cA);
  test('… opakování: nic k odpojení, do Pipedrive nic, Z navázaná', !x.nahled.odpojit && x.r.status === 200 && zapisyOd(p0).length === 0
    && zakazka(soubor).pdDealId === String(N.id), [x.nahled.odpojit, x.r, zapisyOd(p0)]);
}
{
  /* Pád zápisu E po PATCH → 500; opakování: E dál prázdná a drží deal (rejstřík), odkaz už náš → bez PATCH. */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C pád E');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(N.id) }, cA);
  selzeZapis = 'zakazky/z/' + E;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(N.id), otisk: n1.otisk, prepisCn: false, odpojit: E, kOdstraneni: true }, cA);
  selzeZapis = '';
  test('pád zápisu E po PATCH → 500, Z bez dealu, E dál na dealu', r.status === 500 && !zakazka(soubor).pdDealId && zakazka(E).pdDealId === String(N.id), r);
  const p0 = pozadavky().length;
  const x = await navazSOdpojenim(soubor, N.id, cA);
  test('… opakování: odpojí E bez druhého PATCH', x.nahled.odpojit && x.nahled.odpojit.soubor === E && x.r.status === 200 && zapisyOd(p0).length === 0
    && !zakazka(E).pdDealId, [x.nahled, x.r]);
}
{
  /* B + C: zakázka na S se přepojí na N, který drží prázdná E. */
  const { soubor, s } = await navazana('B+C');
  const { N, E } = await dealSPrazdnou();
  const p0 = pozadavky().length;
  const x = await navazSOdpojenim(soubor, N.id, cV);
  test('B+C: přepojení s odpojením prázdné kalkulace — PATCH N a S, E odpojená, Z na N', x.nahled.typ === 'prepojeni' && x.nahled.odpojit && x.r.status === 200
    && JSON.stringify(zapisyOd(p0).sort()) === JSON.stringify(['PATCH /api/v2/deals/' + N.id, 'PATCH /api/v2/deals/' + s.id].sort())
    && !zakazka(E).pdDealId && zakazka(soubor).pdDealId === String(N.id) && zakazka(soubor).pdDealyOdmitnute.includes(String(s.id)), [x.nahled, x.r, zapisyOd(p0)]);
}
{
  /* N2: odkaz v dealu míří na naši kalkulaci, která deal nedrží (zastaralý odkaz), nebo neexistuje. */
  const bez = await novaZakazka('N2 bez dealu');
  const D1 = volnyDeal('open'); D1.custom_fields[HASH_ODKAZ] = ODKAZ(bez);
  const soubor = await novaZakazka('N2 navazuje');
  stropReset();
  let r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(D1.id) }, cA);
  test('N2: zastaralý odkaz (kalkulace deal nedrží) → 409 „smažte pole Odkaz na kalkulaci“, ne „Zrušit vazbu“', r.status === 409 && r.kod === 'obsazeno'
    && /zastaralý/.test(r.chyba || '') && /smažte pole „Odkaz na kalkulaci“/.test(r.chyba || '') && !/Zrušit vazbu/.test(r.chyba || ''), r);
  const D2 = volnyDeal('open'); D2.custom_fields[HASH_ODKAZ] = ODKAZ('NEEXISTUJE-1.json');
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(D2.id) }, cA);
  test('N2: odkaz na neexistující kalkulaci → zastaralý', r.status === 409 && /zastaralý/.test(r.chyba || '') && /v databázi není/.test(r.chyba || ''), r);
}
{
  /* Echo odpojení bez kalkulace k odpojení → 409; neplatné echo 400. */
  const soubor = await novaZakazka('C echo navíc');
  const d = volnyDeal('open');
  stropReset();
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  let r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false, odpojit: 'neco.json' }, cA);
  test('echo odpojit bez kalkulace k odpojení → 409 zmeneno', r.status === 409 && r.kod === 'zmeneno', r);
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false, odpojit: '../x' }, cA);
  test('neplatné echo odpojit → 400', r.status === 400, r);
}
{
  /* Odpojenou E jde znovu navázat (výslovně „přesto“) — označení k odstranění se zruší. */
  const { N, E } = await dealSPrazdnou();
  const soubor = await novaZakazka('C znovu');
  await navazSOdpojenim(soubor, N.id, cA);
  const D = volnyDeal('open');
  const x = await navazSOdpojenim(E, D.id, cA);
  /* KLP2 (J. V. 3. 12. 2026): E nese číslo z dealu N — na jiný deal ji nenaváže nikdo (dřív 200 + štítek). */
  test('KLP2: odpojená neodeslaná E s číslem z dealu → navázání na jiný deal 409 s radou, E beze změny', x.r.status === 409 && x.r.kod === 'cisloZDealu'
    && x.r.chyba.startsWith(KLP2_VETA(N.id)) && !!zakazka(E).kOdstraneni && !zakazka(E).pdDealId, x.r);
}
{
  /* #850 (O9): zrušení vazby neodeslané kalkulace s číslem z dealu → „k odstranění“. */
  const { N, E } = await dealSPrazdnou();
  test('#850: kalkulace z webhooku nese číslo z dealu', zakazka(E).cislo === 'OPR-CN-' + N.id, zakazka(E).cislo);
  let x = await vazba({ soubor: E, akce: 'zrusit' }, cA);
  test('#850 O9: zrušení vazby → štítek „k odstranění“, protokol', x.status === 200 && !!zakazka(E).kOdstraneni && zakazka(E).kOdstraneni.deal === String(N.id)
    && /k odstranění/.test(prot(E)), [x, zakazka(E).kOdstraneni]);
  /* Číslo zůstává obsazené: webhook z téhož dealu kalkulaci nezaloží a řekne proč. */
  const w = await webhookNa(N.id);
  test('#850 O9: webhook z dealu s obsazeným číslem → 409 s jasnou větou', w.ok === false && /drží kalkulace/.test(w.chyba || '') && /smaže/.test(w.chyba || ''), w);
  /* KLP2: na VLASTNÍ deal N jde E navázat zpět (číslo sedí, výslovně „přesto“) — NAV-C označení „k odstranění“ zruší. */
  x = (await navazSOdpojenim(E, N.id, cA, { odmitnutyPresto: true })).r;
  test('KLP2: kalkulace se zrušenou vazbou znovu navázaná na svůj deal → 200, označení „k odstranění“ zrušeno', x.status === 200
    && zakazka(E).pdDealId === String(N.id) && !zakazka(E).kOdstraneni, [x, zakazka(E).kOdstraneni]);
}
{
  /* #850 (O9): odeslanou kalkulaci s číslem z dealu přepojí jen administrátor (vedoucí ne). */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].zamek = ZAMEK(z); });
  const D2 = volnyDeal('open');
  let x = await prepoj(E, D2.id, cV);
  test('#850 O9: odeslaná s číslem z dealu — vedoucí 403 (výjimka z NAV-B)', x.r.status === 403 && x.r.kod === 'cisloZDealu', x.r);
  x = await prepoj(E, D2.id, cA);
  test('#850 O9: administrátor přepojí s upozorněním, bez štítku, protokol', x.r.status === 200 && zakazka(E).pdDealId === String(D2.id) && !zakazka(E).kOdstraneni
    && (x.nahled.varovani || []).some((v) => /jen administrátor/.test(v)) && /přepojil administrátor/.test(prot(E)), [x.nahled.varovani, x.r]);
  /* Webhook z nového dealu číslo z cizího dealu do pole CN nezapíše a řekne proč. */
  nastavCn(D2, 'CN-' + D2.id);
  const w = await webhookNa(D2.id);
  test('#850: webhook přepojené kalkulace nezapíše cizí číslo do CN, řekne proč', w.ok && w.cnDoDealu === 'nezapsano'
    && (w.varovani || []).some((v) => /z jiného dealu/.test(v)) && D2.custom_fields[HASH_CN] === 'CN-' + D2.id, w);
}
{
  /* #850 (O7 / P1): ruční vepsání tvaru čísla z dealu do kalkulace bez toho dealu → 409. */
  let chyba = '';
  try { await novaZakazka('C ruční číslo z dealu', (z) => { z.cislo = 'OPR-CN-777777'; }); } catch (e) { chyba = e.message; }
  test('#850 invariant: nová zakázka „OPR-CN-777777“ bez dealu → odmítnuto', /cisloZDealu|deal 777777/.test(chyba), chyba);
  chyba = '';
  try { await novaZakazka('C ruční číslo PROJ', (z) => { z.projHlavicka = { cislo: 'TEST-OVP-CN-777778' }; }, cA); } catch (e) { chyba = e.message; }
  test('#850 invariant: PROJ hlavička „TEST-OVP-CN-777778“ bez dealu → odmítnuto', /deal 777778/.test(chyba), chyba);
  /* Ruční změna pdDealId u neodeslané kalkulace s číslem z dealu → server ji označí „k odstranění“. */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  const g = zakazka(E); const a = kopie(g); delete a.pdDealId;
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cA)).json();
  test('#850 O9: ruční odebrání dealu → „k odstranění“ (píše server)', u.ok && !!zakazka(E).kOdstraneni && zakazka(E).kOdstraneni.deal === String(N.id), [u, zakazka(E).kOdstraneni]);
  /* R2 (revize FABLE 3 KLP2): druhý krok dvoukroku — uložení s JINÝM dealem u kalkulace,
   * která svůj deal už nemá → 409 s radou; pdDealId zůstává prázdné. */
  const D3 = volnyDeal('open');
  const g2 = zakazka(E); const a2 = kopie(g2); a2.pdDealId = String(D3.id);
  const u2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a2, ocekavaneRazitko: g2.uloRazitko }, cA)).json();
  test('R2: dvoukrok přes /api/zakazky (odebrat deal, pak jiný deal) → 409 s radou, pdDealId prázdné', !u2.ok && u2.kod === 'cisloZDealu'
    && String(u2.chyba || '').includes(KLP2_VETA(N.id)) && !zakazka(E).pdDealId, [u2, zakazka(E).pdDealId]);
  /* Návrat na VLASTNÍ deal N dál projde. */
  const g3 = zakazka(E); const a3 = kopie(g3); a3.pdDealId = String(N.id);
  const u3 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a3, ocekavaneRazitko: g3.uloRazitko }, cA)).json();
  test('R2: návrat na vlastní deal přes /api/zakazky → uloženo', u3.ok && zakazka(E).pdDealId === String(N.id), u3);
}

{
  /* KLP2 (NAV-B, J. V. 3. 12. 2026): přepojení NEODESLANÉ kalkulace s číslem z dealu
   * na jiný deal = odmítnout s radou, žádný štítek „k odstranění“ — administrátor i vedoucí. */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; });
  const D2 = volnyDeal('open');
  for (const [kdo, c] of [['vedoucí', cV], ['administrátor', cA]]) {
    const x = await prepoj(E, D2.id, c);
    test('KLP2 NAV-B: neodeslaná s číslem z dealu → ' + kdo + ' 409 s radou, nic se nezměnilo', x.r.status === 409 && x.r.kod === 'cisloZDealu'
      && x.r.chyba.startsWith(KLP2_VETA(N.id)) && zakazka(E).pdDealId === String(N.id) && !zakazka(E).kOdstraneni, x.r);
  }
  test('KLP2 NAV-B: deal D2 beze změny (odkaz ani CN)', !(D2.custom_fields || {})[HASH_ODKAZ]);
  /* Ruční změna pdDealId na jiný deal (administrátor, /api/zakazky) → 409 s touž větou. */
  uprav(E, (z) => { z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  const g = zakazka(E); const a = kopie(g); a.pdDealId = String(D2.id);
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cA)).json();
  test('KLP2 NAV-B: ruční změna pdDealId na jiný deal → 409 s radou, bez štítku', !u.ok && u.kod === 'cisloZDealu' && u.chyba.includes(KLP2_VETA(N.id))
    && zakazka(E).pdDealId === String(N.id) && !zakazka(E).kOdstraneni, u);
  /* Zrušení vazby (bez nového dealu) dál dává štítek — viz #850 O9 výš. */
}
{
  /* KLP2 (#850 N1/N2, J. V. 3. 12. 2026): číslo z dealu přes /api/zakazky založí jen
   * správce vazby (B284) a jen v základním tvaru; kopie / přejmenování na „….N“ nikdo. */
  const ulozNovou = async (cislo, deal, cookie) => {
    const z = zk.novaZakazka(); z.cislo = cislo; z.nazevAkce = 'TEST KLP2'; z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
    const v = z.varianty[0];
    Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
    v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
    if (deal) z.pdDealId = String(deal);
    return (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cookie)).json();
  };
  const D3 = volnyDeal('open');
  let u = await ulozNovou('OPR-CN-' + D3.id, D3.id, cO);
  test('KLP2 N1: obchodník — nová zakázka s číslem z dealu a pdDealId → 409 s jasnou větou', !u.ok && u.kod === 'cisloZDealu'
    && /Vygenerovat nabídku/.test(u.chyba) && /administrátorem či vedoucím/.test(u.chyba) && !zakazka('OPR-CN-' + D3.id + '.json'), u);
  u = await ulozNovou('OPR-CN-' + D3.id, D3.id, cV);
  test('KLP2 N1: vedoucí (správce vazby) — nová zakázka s číslem z dealu a pdDealId projde', u.ok === true, u);
  /* R4 (revize FABLE 3 KLP2): druhá kalkulace k témuž dealu jiným zápisem čísla
   * (úvodní nula, malá písmena, TEST- na ostrém webu, jiná řada) → 409, nic nevznikne. */
  for (const c of ['OPR-CN-0' + D3.id, 'opr-cn-' + D3.id, 'OVP-CN-' + D3.id]) {
    const r4 = await ulozNovou(c, D3.id, cV);
    test('R4: vedoucí — „' + c + '“ k dealu, který už má „OPR-CN-' + D3.id + '“ → 409 s kanonickým tvarem', !r4.ok && r4.kod === 'cisloZDealu'
      && String(r4.chyba || '').includes('„OPR-CN-' + D3.id + '“'), r4);
  }
  /* PRAVIDLO TEST (J. V. 3. 12. 2026) — /api/zakazky: deal TEST ↔ kalkulace TEST-…, ostrý deal ↔
   * ostrá kalkulace jen na ostrém webu; testovací web jen deal TEST. Křížení 409 parTest bez čísel. */
  {
    const bezCisel = (x) => !/\d/.test(String(x.chyba || ''));
    let r5 = await ulozNovou('TEST-OPR-CN-' + D3.id, D3.id, cA);   // #868 M2: TEST- na ostrém webu jen administrátor
    test('TEST /api/zakazky ostrý web: ostrý deal × „TEST-OPR-CN-<id>“ → 409 parTest bez čísel', !r5.ok && r5.kod === 'parTest' && bezCisel(r5), r5);
    const DT = volnyDeal('open'); DT.title = 'TEST ' + DT.title;
    r5 = await ulozNovou('OPR-CN-' + DT.id, DT.id, cV);
    test('TEST /api/zakazky ostrý web: deal TEST × ostré „OPR-CN-<id>“ (nová zakázka) → 409 parTest', !r5.ok && r5.kod === 'parTest' && bezCisel(r5), r5);
    /* Uložená ostrá kalkulace s ostrým dealem — změna pdDealId na deal TEST → 409, deal zůstává (koordinace 3. 12.). */
    const so = await novaZakazka('TEST pravidlo změna dealu', (z) => { z.pdDealId = String(volnyDeal('open').id); }, cA);
    const DT4 = volnyDeal('open'); DT4.title = 'TEST ' + DT4.title;
    const gz = zakazka(so); const az = kopie(gz); const dPred = gz.pdDealId; az.pdDealId = String(DT4.id);
    r5 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: az, ocekavaneRazitko: gz.uloRazitko }, cA)).json();
    test('TEST /api/zakazky ostrý web: uložená ostrá kalkulace, změna dealu na deal TEST → 409 parTest, deal beze změny', !r5.ok && r5.kod === 'parTest'
      && zakazka(so).pdDealId === dPred, r5);
    /* Deal beze změny, ale kalkulace dostane číslo TEST- (hlavička PROJ) → čte se deal (ostrý) → 409. */
    const gp = zakazka(so); const ap = kopie(gp); ap.projHlavicka = Object.assign({}, ap.projHlavicka || {}, { cislo: 'TEST-2026-OVP-CN-0931' });
    r5 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ap, ocekavaneRazitko: gp.uloRazitko }, cA)).json();
    test('TEST /api/zakazky ostrý web: ostrý deal beze změny, kalkulace dostane číslo TEST- → 409 parTest', !r5.ok && r5.kod === 'parTest'
      && !/^TEST-/.test(String((zakazka(so).projHlavicka || {}).cislo || '')), r5);
    r5 = await ulozNovou('TEST-OPR-CN-' + DT.id, DT.id, cA);
    test('TEST /api/zakazky ostrý web: deal TEST × „TEST-OPR-CN-<id>“ → uloženo', r5.ok === true && zakazka('TEST-OPR-CN-' + DT.id + '.json').pdDealId === String(DT.id), r5);
    process.env.PROSTREDI = 'test';
    const cVt = await login('nav.ved@priklad.cz', 'Heslo12345x');   // relace testovacího webu se podepisuje jinak
    const DT2 = volnyDeal('open'); DT2.title = 'Test ' + DT2.title;
    r5 = await ulozNovou('TEST-OPR-CN-' + DT2.id, DT2.id, cVt);
    test('TEST /api/zakazky testovací web: deal TEST × „TEST-OPR-CN-<id>“ → uloženo', r5.ok === true, r5);
    const DO = volnyDeal('open');
    r5 = await ulozNovou('TEST-OPR-CN-' + DO.id, DO.id, cVt);
    test('TEST /api/zakazky testovací web: ostrý deal → 409 parTest', !r5.ok && r5.kod === 'parTest' && bezCisel(r5), r5);
    const DT3 = volnyDeal('open'); DT3.title = 'TEST ' + DT3.title;
    r5 = await ulozNovou('2026 - OPR - CN - 0991', DT3.id, cVt);
    test('TEST /api/zakazky testovací web: deal TEST × ostrá ruční řada → 409 parTest', !r5.ok && r5.kod === 'parTest' && bezCisel(r5), r5);
    /* KLP3 D3: na testovacím webu se při chybě čtení dealu neuloží ani ostrá kalkulace (502). */
    const DV = volnyDeal('open');
    SIM.pdSimNastav({ scenar: 'vypadek' });
    try { r5 = await ulozNovou('2026 - OPR - CN - 0993', DV.id, cVt); } finally { SIM.pdSimNastav({ scenar: '' }); }
    test('D3 /api/zakazky testovací web: ostrá kalkulace s dealem při výpadku Pipedrive → 502, nic se neuložilo', r5.ok === false
      && /nepodařilo ověřit/.test(String(r5.chyba || '')) && !Array.from(pamet.keys()).some((k) => /0993/.test(k)), r5);
    delete process.env.PROSTREDI;
  }
  /* N2: přejmenování navázané kalkulace na „….2“ jako nový soubor — ani administrátor. */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  for (const [kdo, c] of [['obchodník', cO], ['administrátor', cA]]) {
    const a = kopie(zakazka(E)); a.cislo = 'OPR-CN-' + N.id + '.2'; delete a.uloRazitko; delete a.uloSoubor;
    const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a }, c)).json();
    test('KLP2 N2: přejmenování navázané kalkulace na „….2“ (nový soubor) → ' + kdo + ' 409, kopie číslo nepřevezme', !r.ok && r.kod === 'cisloZDealu'
      && /nepřevezme/.test(r.chyba), r);
  }
  /* Kopie (zakazkaDuplikuj maže pdDealId) s číslem „….1.B“ → 409 (invariant i N2). */
  const dup = zk.zakazkaDuplikuj(zk.importZakazka(kopie(zakazka(E))), 'OPR-CN-' + N.id + '.1.B');
  const rd = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: dup }, cA)).json();
  test('KLP2 N2: kopie s číslem z dealu „….1.B“ → 409', !rd.ok && rd.kod === 'cisloZDealu', rd);
  /* Uložená kalkulace, která číslo z dealu už nese, se ukládá dál (i obchodníkem). */
  const g = zakazka(E); const a = kopie(g); a.nazevAkce = 'TEST KLP2 dál ukládá';
  const ro = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cA)).json();
  test('KLP2: uložená kalkulace s číslem z dealu se dál ukládá', ro.ok === true && zakazka(E).nazevAkce === 'TEST KLP2 dál ukládá', ro);
}

{
  /* PRAVIDLO TEST (J. V. 3. 12. 2026) — pd_vazba (správce vazby): křížení 409 parTest, do dealu se nic nezapíše. */
  const bezCisel = (x) => !/\d/.test(String(x.chyba || ''));
  const nic = (d) => !(d.custom_fields || {})[HASH_ODKAZ];
  const ostra = await novaZakazka('TEST pravidlo ostrá');
  const testK = await novaZakazka('TEST pravidlo T', (z) => { z.cislo = 'TEST-2026-OPR-CN-0901'; }, cA);   // #868 M2
  const DT = volnyDeal('open'); DT.title = 'TEST ' + DT.title;
  const DO = volnyDeal('open');
  let x = (await navazSOdpojenim(ostra, DT.id, cA)).r;
  test('TEST pd_vazba ostrý web: ostrá kalkulace × deal TEST → 409 parTest, deal beze změny', x.status === 409 && x.kod === 'parTest' && bezCisel(x)
    && nic(DT) && !zakazka(ostra).pdDealId, x);
  x = (await navazSOdpojenim(testK, DO.id, cA)).r;
  test('TEST pd_vazba ostrý web: kalkulace TEST × ostrý deal → 409 parTest, deal beze změny', x.status === 409 && x.kod === 'parTest' && nic(DO), x);
  x = (await navazSOdpojenim(testK, DT.id, cA)).r;
  test('TEST pd_vazba ostrý web: kalkulace TEST × deal TEST → 200', x.status === 200 && zakazka(testK).pdDealId === String(DT.id), x);
  x = (await navazSOdpojenim(ostra, DO.id, cA)).r;
  test('TEST pd_vazba ostrý web: ostrá kalkulace × ostrý deal → 200', x.status === 200 && zakazka(ostra).pdDealId === String(DO.id), x);
  process.env.PROSTREDI = 'test';
  const cAt = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');   // relace testovacího webu se podepisuje jinak
  const cOt = await login('nav.obch@priklad.cz', 'Heslo12345x');
  const testK2 = await novaZakazka('TEST pravidlo T2', (z) => { z.cislo = 'TEST-2026-OPR-CN-0902'; }, cOt);
  const ostra2 = await novaZakazka('TEST pravidlo ostrá 2', null, cOt);
  const DT2 = volnyDeal('open'); DT2.title = 'test ' + DT2.title;
  const DO2 = volnyDeal('open');
  x = (await navazSOdpojenim(testK2, DO2.id, cAt)).r;
  test('TEST pd_vazba testovací web: kalkulace TEST × ostrý deal → 409 parTest', x.status === 409 && x.kod === 'parTest' && bezCisel(x) && nic(DO2), x);
  x = (await navazSOdpojenim(ostra2, DT2.id, cAt)).r;
  test('TEST pd_vazba testovací web: ostrá kalkulace × deal TEST → 409 parTest', x.status === 409 && x.kod === 'parTest' && nic(DT2), x);
  const ostra3 = await novaZakazka('TEST pravidlo ostrá 3', null, cOt);
  const DO3 = volnyDeal('open');
  x = (await navazSOdpojenim(ostra3, DO3.id, cAt)).r;
  test('TEST pd_vazba testovací web: ostrá kalkulace × ostrý deal → 409 parTest (testovací web jen deal TEST)', x.status === 409 && x.kod === 'parTest' && nic(DO3), x);
  x = (await navazSOdpojenim(testK2, DT2.id, cAt)).r;
  test('TEST pd_vazba testovací web: kalkulace TEST × deal TEST → 200', x.status === 200 && zakazka(testK2).pdDealId === String(DT2.id), x);
  delete process.env.PROSTREDI;
}

{
  /* #866 (MD5, alias I1 revize KLP2): přečíslování kalkulace z webhooku na ruční řadu
   * = nový soubor; nesl by pdDealId téhož dealu → dvě kalkulace na jeden deal.
   * Server odmítne 409 dealObsazeny pro všechny role; nic nevznikne, deal beze změny. */
  const { N, E } = await dealSPrazdnou();
  uprav(E, (z) => { delete z.pdCerstva; z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj(); });
  const pocetZ = () => [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).length;
  const p0 = pozadavky().length;
  let i = 0;
  for (const [kdo, c] of [['obchodník', cO], ['vedoucí', cV], ['administrátor', cA]]) {
    const a = kopie(zakazka(E)); a.cislo = '2026 - OPR - CN - 07' + (70 + i++); delete a.uloRazitko; delete a.uloSoubor;
    const pred = pocetZ();
    const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a }, c)).json();
    test('#866: ' + kdo + ' — přečíslování kalkulace z webhooku na ruční řadu (nový soubor s týmž dealem) → 409 dealObsazeny, nic nevzniklo',
      !r.ok && r.kod === 'dealObsazeny' && pocetZ() === pred && String(r.chyba).includes('OPR-CN-' + N.id) && /Zrušit vazbu/.test(r.chyba), r);
  }
  test('#866: původní kalkulace deal drží dál, do Pipedrive se nic nezapsalo', zakazka(E).pdDealId === String(N.id) && zapisyOd(p0).length === 0, zapisyOd(p0));
  /* Bez dealu se přečíslovaná kopie uloží (deal zůstává u původní). */
  const b = kopie(zakazka(E)); b.cislo = '2026 - OPR - CN - 0779'; delete b.uloRazitko; delete b.uloSoubor; delete b.pdDealId;
  const rb = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: b }, cO)).json();
  test('#866: přečíslovaná kopie bez dealu → uloženo', rb.ok === true && !zakazka(rb.soubor).pdDealId, rb);
  /* Ruční zadání téhož dealu u existující kalkulace (autor) → 409 dealObsazeny. */
  const g = zakazka(rb.soubor); const c2 = kopie(g); c2.pdDealId = String(N.id);
  const rc = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: c2, ocekavaneRazitko: g.uloRazitko }, cO)).json();
  test('#866: autor zadá ručně deal, který drží jiná kalkulace → 409 dealObsazeny', !rc.ok && rc.kod === 'dealObsazeny' && !zakazka(rb.soubor).pdDealId, rc);
  /* Původní kalkulace deal pustí (vazba zrušena) → přečíslovaná s dealem projde. */
  uprav(E, (z) => { delete z.pdDealId; });
  const d = kopie(zakazka(E)); d.cislo = '2026 - OPR - CN - 0780'; delete d.uloRazitko; delete d.uloSoubor; d.pdDealId = String(N.id);
  const rd = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: d }, cA)).json();
  test('#866: deal, který původní kalkulace už nenese → přečíslovaná s dealem uložena', rd.ok === true && zakazka(rd.soubor).pdDealId === String(N.id), rd);
  /* Čistá funkce. */
  const F = NAV.pdUlozeniDealObsazeny;
  test('#866 čisté: týž deal jako v uložené verzi / index na sebe / index bez dealu → null',
    F({ deal: '7', soubor: 'A', dealUlozene: '7', indexSoubor: 'B', indexPdDeal: '7' }) === null
    && F({ deal: '7', soubor: 'A', dealUlozene: '', indexSoubor: 'A', indexPdDeal: '7' }) === null
    && F({ deal: '7', soubor: 'A', dealUlozene: '', indexSoubor: 'B', indexPdDeal: '' }) === null
    && F({ deal: '', soubor: 'A', indexSoubor: 'B', indexPdDeal: '7' }) === null);
  const f1 = F({ deal: '7', soubor: 'A', dealUlozene: '', indexSoubor: 'B.json', indexPdDeal: '7' });
  test('#866 čisté: index míří na jiný soubor s týmž dealem → 409 dealObsazeny (číslo ze jména souboru)', f1 && f1.status === 409 && f1.kod === 'dealObsazeny' && f1.chyba.includes('„B“'), f1);
}

puvodniLog('\nNAV-B/C přepojení a odpojení: ' + ok + ' OK, ' + fail + ' FAIL');
if (fail) { for (const x of selhalo) puvodniLog('  ' + x); process.exit(1); }
if (venku.length) { puvodniLog('síť: ' + venku.join(', ')); process.exit(1); }
