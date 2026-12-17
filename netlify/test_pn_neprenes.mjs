/* ============================================================
 * #857 PN1 — „PIPEDRIVE – NEPŘENESENO“ NA SERVERU (simulátor Pipedrive)
 * Rozhodnutí J. V. 2. 12. 2026 O1–O8, revize FABLE 2 P1–P8 a U1–U4.
 *
 *   A. tisk CN bez dealu: „deal doplním později“ / bez volby = záznam + zrcadlo,
 *      „zakázka deal mít nebude“ = jen stopa; volba později už nejde (U1);
 *      dotisk ani další uložení záznam nezdvojí; prodej bez dealu;
 *   B. O2: vypnuté napojení = nic; P5: záznam z prohlížeče se zahodí;
 *   C. zápis odeslání: výpadek → záznam (spojeni, pocet), úspěch ho uzavře
 *      a zrcadlo → hotovo; zastaveno → odmitnuto; „Nezapisovat“ (O4) = stopa;
 *   D. odvozené (O1/O8, U2, U3): 29 min nic, 31 min záznam při ULOŽENÍ,
 *      kdo = tiskař, ne ukládající; P2: GET seznamu a zakázky nic nezapíše;
 *   E. P1: rozbité úložiště připomínek → uložení 200, záznam je, zrcadlo
 *      chybí; další uložení ho dorovná; strop zrcadel → jen záznam;
 *   F. role a viditelnost (P6): seznam a /api/pripominky — obchodník svoje,
 *      cizí nic, vedoucí a admin vše; zrušit jen vedoucí / admin s důvodem;
 *      typ pipedrive z UI 400, koordinace ho nevidí, správce ho nemění,
 *      účet „system“ nejde založit;
 *   G. obnova z otisku záznam převezme, ze souboru ne (Drz);
 *   H. prodej: výpadek → záznam prodeje, úspěch uzavře.
 * Spuštění: node netlify/test_pn_neprenes.mjs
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
let pripominkyRozbite = false;
let ctiPripominek = 0;          // N1: počet čtení úložiště připomínek
let padPriZapisuP = false;      // N2: pád mezi zápisem indexu a připomínky
let pnOdVisi = false;           // N4: čtení program/pn_od neodpovídá
let seznamuP = 0;               // PN2 D1: počet výpisů celého seznamu připomínek (přepočet na stropu)
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { if (pnOdVisi && nazev === 'program' && k === 'pn_od') return new Promise(() => {}); if (nazev === 'pripominky') ctiPripominek++; if (pripominkyRozbite && nazev === 'pripominky') throw new Error('úložiště připomínek nedostupné'); return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { if (pripominkyRozbite && nazev === 'pripominky') throw new Error('úložiště připomínek nedostupné');
    if (padPriZapisuP && nazev === 'pripominky' && k.startsWith('p/')) { padPriZapisuP = false; throw new Error('pád funkce mezi zápisy'); } pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { if (nazev === 'pripominky' && prefix === 'p/') seznamuP++; return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (url) => { throw new Error('síť je v testu zakázaná: ' + url); };
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });
const puvodniLog = console.log;
const logy = [];
console.log = (...a) => { const t = a.join(' '); logy.push(t); if (!t.startsWith('pd_webhook: ') && !t.startsWith('pd_neprenes: ') && !t.startsWith('pd_prodej') && !t.startsWith('pripominky: ')) puvodniLog(...a); };

const { default: webhook } = await import('./functions/pd_webhook.mjs');
const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { default: odeslaniFn } = await import('./functions/pd_odeslani.mjs');
const { default: prodejFn } = await import('./functions/pd_prodej.mjs');
const { default: neprenesFn } = await import('./functions/pd_neprenes.mjs');
const { default: pripominkyFn } = await import('./functions/pripominky.mjs');
const PN = await import('./lib/pd_neprenes.mjs');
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
const G = globalThis;

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; puvodniLog('OK  ' + n); }
  else { fail++; puvodniLog('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 700)); }
};
const kopie = (x) => JSON.parse(JSON.stringify(x));
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, cookie, hlavicky = {}) => fn(new Request(url, { headers: Object.assign(cookie ? { cookie } : {}, hlavicky) }));
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zapisZakazku = (soubor, z) => pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
const pnZak = (soubor) => (zakazka(soubor) || {}).pdNeprenes || null;
const zaznamy = (soubor) => ((pnZak(soubor) || {}).zaznamy || []);
const zrcadla = () => [...pamet.keys()].filter((k) => k.startsWith('pripominky/p/')).map((k) => JSON.parse(pamet.get(k))).filter((p) => p.typ === 'pipedrive');
const zrcadloZaznamu = (soubor, id) => { const i = pamet.get('pripominky/pn/' + soubor); const e = i ? (JSON.parse(i).zaznamy || {})[id] : null;
  return e && e.id ? JSON.parse(pamet.get('pripominky/p/' + e.id) || 'null') : null; };
async function odesl(telo, cookie) { const r = await post(odeslaniFn, 'http://x/api/pd/odeslani', telo, cookie); return { status: r.status, ...(await r.json()) }; }
async function prodej(telo, cookie) { const r = await post(prodejFn, 'http://x/api/pd/prodej', telo, cookie); return { status: r.status, ...(await r.json()) }; }
async function seznam(cookie) { const r = await get(neprenesFn, 'http://x/api/pd/neprenes', cookie); return { status: r.status, ...(await r.json()) }; }
async function zrusit(telo, cookie) { const r = await post(neprenesFn, 'http://x/api/pd/neprenes', Object.assign({ akce: 'zrusit' }, telo), cookie); return { status: r.status, ...(await r.json()) }; }
const D = () => SIM.pdSimStav().data;
/* Hodiny PN (U3): test posouvá čas serveru, nečeká. */
let posun = 0;
PN.PN_HODINY.ted = () => Date.now() + posun;
const MIN = 60 * 1000;

SIM.pdSimReset();
const U = D().uzivatele;
const PETRA = U[1].email;
const CIZI = 'obch.cizi857@priklad.cz', VEDOUCI = 'vedouci857@priklad.cz';
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'pn857' }, cA);
for (const [email, jmeno, role] of [[PETRA, 'Petra Ukázková', 'Obchodník'], [CIZI, 'Cizí Obchodník', 'Obchodník'], [VEDOUCI, 'Věra Vedoucí', 'Vedoucí']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
/* Připomínky zapnuté (zrcadlo vzniká i při vypnutých — tady kvůli čtení přes /api/pripominky). */
await post(pripominkyFn, 'http://x/api/pripominky', { akce: 'nastaveni', nastaveni: { zapnuto: true, role: ['Obchodník', 'Vedoucí', 'Administrátor'] } }, cA);
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login(CIZI, 'Heslo12345x');
const cV = await login(VEDOUCI, 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DEN = zam.zamekDenPraha();

/* ---------- pomocníci: zakázka bez dealu / s dealem ---------- */
let cisloRucni = 8570;
async function bezDealuNova(volba, cookie = cP) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (cisloRucni++); z.nazevAkce = 'PN bez dealu';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 });
  v.data.cenik = Object.assign(v.data.cenik, kopie(platny().cenik));
  v.data.proj.cenik = Object.assign(v.data.proj.cenik, kopie(platny().cenikProj));
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Test PN', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pn857'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN });
  if (volba) z.pdNeprenesVolba = { varianta: v.id, zamekKdy: v.zamek.kdy, volba };
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cookie)).json();
  return { r, soubor: r.soubor, varianta: v.id, zamekKdy: v.zamek.kdy };
}
async function ulozZnovu(soubor, cookie, uprav) {
  const g = zakazka(soubor);
  G.cenikDnesniProVariantu = () => ({ cenik: kopie(platny().cenik), proj: { cenik: kopie(platny().cenikProj) } });
  const z = zk.importZakazka(kopie(g));
  delete G.cenikDnesniProVariantu;
  if (uprav) uprav(z);
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cookie);
  return { status: r.status, ...(await r.json()) };
}
const pouzite = [];
async function odeslanaZakazka({ faze = 22 } = {}) {
  pamet.delete('pd_cache/strop:odeslani:' + PETRA.toLowerCase());
  const deal = D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1
    && d.owner_id === U[1].id && /^CN-\d+ /.test(d.title) && !pouzite.includes(d.id))
    || Object.assign(D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && d.pipeline_id === 1 && !pouzite.includes(d.id)
      && !/^(OVP-CN|OPR)/.test(d.title)) || {}, { owner_id: U[1].id, user_id: U[1].id });
  if (!/^CN-\d+ /.test(deal.title)) deal.title = 'CN-' + (700 + pouzite.length) + ' ' + deal.title.replace(/^\S*\s*/, '');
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
  zam.zamkniVariantu(v, { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Test PN', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pn857'), snimek: zam.zamekSnimekSpocti(v), datumNabidky: DEN });
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cP)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  const u = zakazka(soubor);
  return { soubor, deal: D().dealy.find((d) => d.id === deal.id), varianta: u.varianty[0].id, zamekKdy: u.varianty[0].zamek.kdy };
}
const zaklad = (A) => ({ soubor: A.soubor, varianta: A.varianta, zamekKdy: A.zamekKdy });

/* ================= A. tisk CN bez dealu (O5, U1) ================= */
const A1 = await bezDealuNova(null);
test('A: uložení zakázky bez dealu s novým zámkem projde', A1.r.ok === true, A1.r);
let zz = zaznamy(A1.soubor);
test('A: bez volby = „deal doplním později“ → záznam odeslani/bezDealu', zz.length === 1 && zz[0].id === 'PN-1' && zz[0].druh === 'odeslani'
  && zz[0].duvod === 'bezDealu' && zz[0].stav === 'otevreny' && zz[0].deal === '' && zz[0].varianta === A1.varianta, zz);
test('A: záznam nese číslo z papíru a tiskaře z relace', /2026 - OPR - CN - 8570/.test(zz[0] && zz[0].cislo) && zz[0].kdo.email === PETRA, zz[0]);
let p1 = zrcadloZaznamu(A1.soubor, 'PN-1');
test('A: zrcadlo v připomínkách: typ pipedrive, autor system, vlastník = autor zakázky', p1 && p1.typ === 'pipedrive' && p1.autor === 'system'
  && p1.vlastnik === PETRA && p1.stav === 'nova' && p1.pn.id === 'PN-1' && p1.pn.soubor === A1.soubor, p1);
test('A: zrcadlo bez cen (text ze šablony)', p1 && !/Kč|EUR/.test(p1.text) && /bez dealu/.test(p1.text), p1 && p1.text);
test('A: rejstřík nese značku pn { otevrene: 1 }', (JSON.parse(pamet.get('zakazky/_rejstrik')).zakazky.find((x) => x.soubor === A1.soubor) || {}).pn?.otevrene === 1);
let r = await ulozZnovu(A1.soubor, cP);
test('A: další uložení záznam nezdvojí ani nezmění', r.ok && zaznamy(A1.soubor).length === 1 && zaznamy(A1.soubor)[0].pocet === 1 && zrcadla().length === 1, [r, zaznamy(A1.soubor)]);
r = await ulozZnovu(A1.soubor, cP, (z) => { z.pdNeprenesVolba = { varianta: A1.varianta, zamekKdy: A1.zamekKdy, volba: 'nikdy' }; });
test('U1: „deal mít nebude“ dodatečně (starý zámek) se nepřevezme — záznam zůstane otevřený', r.ok && zaznamy(A1.soubor)[0].stav === 'otevreny'
  && !(pnZak(A1.soubor).stopy || []).some((s) => s.druh === 'bezDealuNikdy') && !('pdNeprenesVolba' in zakazka(A1.soubor)), pnZak(A1.soubor));
const A2 = await bezDealuNova('nikdy');
test('O5: „zakázka deal mít nebude“ → žádný záznam, jen stopa kdo/kdy', A2.r.ok && zaznamy(A2.soubor).length === 0
  && pnZak(A2.soubor).stopy.length === 1 && pnZak(A2.soubor).stopy[0].druh === 'bezDealuNikdy' && pnZak(A2.soubor).stopy[0].kdo.email === PETRA, pnZak(A2.soubor));
test('O5: …a žádné zrcadlo, volba se v zakázce neuloží', zrcadla().length === 1 && !('pdNeprenesVolba' in zakazka(A2.soubor)));
const A3 = await bezDealuNova('pozdeji');
test('O5: „deal doplním později“ výslovně → záznam', zaznamy(A3.soubor).length === 1 && zaznamy(A3.soubor)[0].duvod === 'bezDealu');

/* ================= B. O2 a P5 ================= */
delete process.env.PIPEDRIVE_SIMULATOR;
const B1 = await bezDealuNova(null);
test('O2: napojení nenastavené (zápis nejde) → žádný záznam', B1.r.ok && zaznamy(B1.soubor).length === 0, pnZak(B1.soubor));
process.env.PIPEDRIVE_SIMULATOR = '1';
r = await ulozZnovu(A3.soubor, cP, (z) => { z.pdNeprenes = { n: 5, zaznamy: [{ id: 'PN-5', druh: 'odeslani', duvod: 'spojeni', stav: 'otevreny', kdy: new Date().toISOString() }] }; });
test('P5 / Drz: záznam poslaný z prohlížeče se zahodí, platí uložený', r.ok && zaznamy(A3.soubor).length === 1 && zaznamy(A3.soubor)[0].id === 'PN-1', pnZak(A3.soubor));
r = await ulozZnovu(A3.soubor, cP, (z) => { delete z.pdNeprenes; });
test('P5 / Drz: smazání záznamu v prohlížeči nic nesmaže', r.ok && zaznamy(A3.soubor).length === 1);

/* ================= C. zápis odeslání ================= */
const C1 = await odeslanaZakazka();
test('C: zakázka s dealem a čerstvým zámkem: zatím žádný záznam (lhůta 30 min)', zaznamy(C1.soubor).length === 0
  && pnZak(C1.soubor) && pnZak(C1.soubor).znacka && !!pnZak(C1.soubor).znacka.kandidat, pnZak(C1.soubor));
let n = await odesl({ ...zaklad(C1), akce: 'nahled' }, cP);
SIM.pdSimNastav({ scenar: 'vypadek' });
let w = await odesl({ ...zaklad(C1), akce: 'zapis', otisk: n.otisk }, cP);
SIM.pdSimNastav({ scenar: '' });
zz = zaznamy(C1.soubor);
test('C: výpadek Pipedrive → zápis 502, záznam odeslani/spojeni', w.status === 502 && zz.length === 1 && zz[0].druh === 'odeslani'
  && zz[0].duvod === 'spojeni' && zz[0].deal === String(C1.deal.id) && zz[0].kdo.email === PETRA, [w.status, zz]);
const c1id = zz[0] && zz[0].id;
test('C: zrcadlo vzniklo hned po zápisu', !!zrcadloZaznamu(C1.soubor, c1id));
n = await odesl({ ...zaklad(C1), akce: 'nahled' }, cP);
SIM.pdSimNastav({ scenar: 'vypadek' });
w = await odesl({ ...zaklad(C1), akce: 'zapis', otisk: n.otisk || 'a'.repeat(32) }, cP);
SIM.pdSimNastav({ scenar: '' });
test('C: druhé selhání = pocet 2, žádný nový záznam', zaznamy(C1.soubor).length === 1 && zaznamy(C1.soubor)[0].pocet === 2, zaznamy(C1.soubor));
n = await odesl({ ...zaklad(C1), akce: 'nahled' }, cP);
w = await odesl({ ...zaklad(C1), akce: 'zapis', otisk: n.otisk }, cP);
zz = zaznamy(C1.soubor);
test('C/P5: úspěšný zápis uzavře záznam jako dohraný (server, klient nic neposílá)', w.ok && zz[0].stav === 'dohran' && zz[0].uzavrel.kdo.email === PETRA, [w, zz]);
test('C: zrcadlo → hotovo', zrcadloZaznamu(C1.soubor, c1id) && zrcadloZaznamu(C1.soubor, c1id).stav === 'hotovo');
test('C: rejstřík bez otevřených (značka pryč nebo 0)', !((JSON.parse(pamet.get('zakazky/_rejstrik')).zakazky.find((x) => x.soubor === C1.soubor) || {}).pn || {}).otevrene);
/* zastaveno → odmitnuto */
const C2 = await odeslanaZakazka();
n = await odesl({ ...zaklad(C2), akce: 'nahled' }, cP);
C2.deal.status = 'lost';
w = await odesl({ ...zaklad(C2), akce: 'zapis', otisk: n.otisk }, cP);
C2.deal.status = 'open';
test('C: zastaveno serverem (ztracený deal) → záznam odmitnuto', w.status === 409 && zaznamy(C2.soubor)[0] && zaznamy(C2.soubor)[0].duvod === 'odmitnuto', [w, zaznamy(C2.soubor)]);
/* Nezapisovat (O4) */
const C3 = await odeslanaZakazka();
w = await odesl({ ...zaklad(C3), akce: 'odmitnout' }, cP);
test('O4: „Nezapisovat“ → 200, stopa kdo/kdy, žádný záznam', w.ok && w.stav === 'odmitnuto' && zaznamy(C3.soubor).length === 0
  && pnZak(C3.soubor).stopy.some((s) => s.druh === 'nezapisovat' && s.kdo.email === PETRA), [w, pnZak(C3.soubor)]);
w = await odesl({ ...zaklad(C3), akce: 'odmitnout' }, cC);
test('O4: cizí obchodník „Nezapisovat“ nesmí (403)', w.status === 403, w);

/* ================= D. odvozené (O1, U2, U3, P2) ================= */
const D1 = await odeslanaZakazka();
posun = 29 * MIN;
r = await ulozZnovu(D1.soubor, cA);
test('U3: 29 min po zámku — uložení záznam nezaloží', r.ok && zaznamy(D1.soubor).length === 0, zaznamy(D1.soubor));
let s = await seznam(cV);
test('U3: seznam ve 29. min zakázku neukazuje', !s.polozky.some((p) => p.soubor === D1.soubor));
posun = 31 * MIN;
const razitkoPred = zakazka(D1.soubor).uloRazitko;
const rejPred = pamet.get('zakazky/_rejstrik');
s = await seznam(cV);
const pol = s.polozky.find((p) => p.soubor === D1.soubor);
test('P2: seznam po 31 min ukáže odvozený „nerozhodnuto“ (spočítaný)', pol && pol.zaznamy.length === 1 && pol.zaznamy[0].odvozeny === true
  && pol.zaznamy[0].duvod === 'nerozhodnuto', s);
await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(D1.soubor), cV);
test('P2: GET seznamu a otevření zakázky nic nezapíše (razítko, záznam, rejstřík beze změny)', zakazka(D1.soubor).uloRazitko === razitkoPred
  && zaznamy(D1.soubor).length === 0 && pamet.get('zakazky/_rejstrik') === rejPred);
r = await ulozZnovu(D1.soubor, cA);
zz = zaznamy(D1.soubor);
test('O1: uložení po 31 min (kýmkoli) → trvalý záznam odeslani/nerozhodnuto', r.ok && zz.length === 1 && zz[0].duvod === 'nerozhodnuto', [r, zz]);
test('U2: „kdo“ = kdo tiskl (Petra), ne kdo ukládal (admin)', zz[0] && zz[0].kdo.email === PETRA, zz[0]);
test('O1: zrcadlo vzniklo', !!zrcadloZaznamu(D1.soubor, zz[0] && zz[0].id));
posun = 0;

/* ================= E. P1 — nikdy nebrzdí ================= */
pripominkyRozbite = true;
const E1 = await bezDealuNova(null);
pripominkyRozbite = false;
test('P1: rozbité úložiště připomínek → uložení 200, záznam u zakázky je', E1.r.ok === true && zaznamy(E1.soubor).length === 1, E1.r);
test('P1: …zrcadlo chybí (jen log funkce)', !zrcadloZaznamu(E1.soubor, 'PN-1') && logy.some((l) => /pd_neprenes: zrcadlo/.test(l)));
r = await ulozZnovu(E1.soubor, cP);
test('P1: další uložení zrcadlo dorovná', r.ok && !!zrcadloZaznamu(E1.soubor, 'PN-1'));
/* N3: počítadlo rozešlé se skutečností (500, skutečně otevřených pár) se na stropu přepočítá. */
pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: PN.PN_ZRCADEL_OTEVRENYCH }));
const E2a = await bezDealuNova(null);
const skutecne = () => zrcadla().filter((p) => p.stav === 'nova').length;
test('N3: počítadlo 500 při pár otevřených → přepočet, zrcadlo vznikne a počítadlo sedí', E2a.r.ok && !!zrcadloZaznamu(E2a.soubor, 'PN-1')
  && JSON.parse(pamet.get('pripominky_limit/pn/otevrenych')).n === skutecne(), [JSON.parse(pamet.get('pripominky_limit/pn/otevrenych')), skutecne()]);
/* Skutečný strop: 500 opravdu otevřených zrcadel → záznam a značka ano, zrcadlo ne. */
const umele = [];
for (let i = 0; skutecne() < PN.PN_ZRCADEL_OTEVRENYCH; i++) {
  const k = 'pripominky/p/P-9' + String(i).padStart(4, '0');
  umele.push(k);
  pamet.set(k, JSON.stringify({ id: 'P-9' + String(i).padStart(4, '0'), typ: 'pipedrive', autor: 'system', stav: 'nova', pn: {} }));
}
pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: 0 }));
let E2b = null;
pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: PN.PN_ZRCADEL_OTEVRENYCH }));
E2b = await bezDealuNova(null);
test('strop 500 skutečně otevřených zrcadel → záznam a značka ano, zrcadlo ne', E2b.r.ok && zaznamy(E2b.soubor).length === 1 && !zrcadloZaznamu(E2b.soubor, 'PN-1'));
for (const k of umele) pamet.delete(k);
pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: skutecne() }));
const vyjimka = G.pdNeprenesSrovnej;
G.pdNeprenesSrovnej = () => { throw new Error('vnitřní chyba PN'); };
const NPmod = require('./lib/pd_neprenes_modul.cjs');
const puvodniSrovnej = NPmod.pdNeprenesSrovnej;
NPmod.pdNeprenesSrovnej = () => { throw new Error('vnitřní chyba PN'); };
const E3 = await bezDealuNova(null);
NPmod.pdNeprenesSrovnej = puvodniSrovnej; G.pdNeprenesSrovnej = vyjimka;
test('P1: výjimka v PN → uložení 200, záznam jako před pokusem, věta v protokolu', E3.r.ok === true && zaznamy(E3.soubor).length === 0
  && (zakazka(E3.soubor).protokol || []).some((p) => /Pipedrive – nepřeneseno: záznam se nezaložil/.test(p.co)), E3.r);

/* ================= N1, N2 (revize FABLE 4) ================= */
{
  /* N1: zakázka s 1 otevřeným a 19 uzavřenými záznamy — uložení beze změny PN čte úložiště připomínek nejvýš jednou. */
  const N1 = await bezDealuNova(null);
  const z = zakazka(N1.soubor);
  const t0 = Date.parse(z.pdNeprenes.zaznamy[0].kdy);
  for (let i = 0; i < 19; i++) z.pdNeprenes.zaznamy.push({ id: 'PN-' + (i + 2), druh: 'odeslani', duvod: 'spojeni', varianta: 'x' + i,
    zamekKdy: new Date(t0).toISOString(), cislo: 'X', deal: '', kdo: { email: '', jmeno: '' }, kdy: new Date(t0).toISOString(), pocet: 1,
    posledni: { kdy: new Date(t0).toISOString(), veta: 'x' }, pole: [], stav: 'dohran', uzavrel: { kdo: { email: '', jmeno: '' }, kdy: new Date(t0).toISOString(), pozn: '' } });
  z.pdNeprenes.n = 20;
  zapisZakazku(N1.soubor, z);
  await ulozZnovu(N1.soubor, cP);   // první dorovnání (uzavřené dostanou řádek indexu)
  ctiPripominek = 0;
  const t = Date.now();
  r = await ulozZnovu(N1.soubor, cP);
  const ms = Date.now() - t;
  test('N1: uložení beze změny PN čte úložiště připomínek nejvýš 1× (20 záznamů)', r.ok && ctiPripominek <= 1, ctiPripominek);
  test('N1: …a nenarazí na mez 300 ms', ms < PN.PN_ZRCADLO_MS, ms);
  /* N2: pád mezi zápisem indexu a připomínky → další uložení založí zrcadlo pod týmž číslem, žádné osiřelé. */
  const pred = zrcadla().length;
  padPriZapisuP = true;
  const N2 = await bezDealuNova(null);
  const idx1 = JSON.parse(pamet.get('pripominky/pn/' + N2.soubor) || '{}');
  const rez = idx1.zaznamy && idx1.zaznamy['PN-1'] && idx1.zaznamy['PN-1'].id;
  test('N2: pád — uložení 200, index nese rezervované číslo, připomínka chybí', N2.r.ok && !!rez && !pamet.has('pripominky/p/' + rez) && zrcadla().length === pred, [rez, idx1]);
  await ulozZnovu(N2.soubor, cP);
  test('N2: další uložení založí právě jedno zrcadlo pod týmž číslem', zrcadla().length === pred + 1 && !!pamet.get('pripominky/p/' + rez)
    && zrcadloZaznamu(N2.soubor, 'PN-1').id === rez, [zrcadla().length, pred]);
  const rz2 = await zrusit({ soubor: N2.soubor, id: 'PN-1', duvod: 'Test pádu mezi zápisy — zrušeno.' }, cV);
  test('N2: po zrušení záznamu žádné otevřené zrcadlo téhož záznamu', rz2.ok && zrcadla().filter((p) => p.pn && p.pn.soubor === N2.soubor && p.stav === 'nova').length === 0);
}

/* ================= N4 (revize FABLE 4) ================= */
{
  const t0 = Date.now(); const k1 = await PN.pdNeprenesKontext(); const ms1 = Date.now() - t0;
  pnOdVisi = true;
  const t1 = Date.now(); const k2 = await PN.pdNeprenesKontext(); const ms2 = Date.now() - t1;
  test('N4: čas nasazení drží paměť instance — visící úložiště nevadí', k1.aktivni && k2.aktivni && k2.od === k1.od && ms2 < 50, [ms1, ms2]);
  PN.pdNeprenesOdZapomen();
  const t2 = Date.now(); const k3 = await PN.pdNeprenesKontext(); const ms3 = Date.now() - t2;
  test('N4: první čtení visí → po mezi PN neaktivní, nečeká se', k3.aktivni === false && ms3 < PN.PN_OD_MEZ_MS + 200, [k3, ms3]);
  const t3 = Date.now(); const N4 = await bezDealuNova(null); const ms4 = Date.now() - t3;
  test('N4: uložení s visícím čtením projde (PN neaktivní, žádný záznam)', N4.r.ok && zaznamy(N4.soubor).length === 0 && ms4 < 3000, [N4.r.ok, ms4]);
  pnOdVisi = false;
  PN.pdNeprenesOdZapomen();
  test('N4: po obnovení úložiště PN zase aktivní', (await PN.pdNeprenesKontext()).aktivni === true);
}

/* ================= N5, N7 (revize FABLE 4) ================= */
{
  const OD = await import('./functions/pd_odeslani.mjs');
  const e = { pole: { stav: 'chyba', duvod: 'Nabídka odešla dalšímu zákazníkovi (Jan Novák) — deal vede řídící zákazník' } };
  test('N5: zastavení kvůli dalšímu zákazníkovi záznam nezaloží', JSON.stringify(OD.pdNeprenesOdeslaniUdalost({}, e, 'v1', 'k', '5', { status: 409, jinyZakaznik: true })) === '{}');
  const u = OD.pdNeprenesOdeslaniUdalost({}, e, 'v1', 'k', '5', { status: 409, veta: OD.PN_VETA_ZASTAVENO });
  test('N5: věta záznamu při zastavení je pevná, bez názvu zákazníka', u.zaloz && u.zaloz.veta === OD.PN_VETA_ZASTAVENO && !/Novák/.test(JSON.stringify(u)) && u.zaloz.duvod === 'odmitnuto', u);
  const pa = await (await get(pripominkyFn, 'http://x/api/pripominky', cA)).json();
  test('N7: správce má zrcadla zvlášť (nepreneseno), ne v připomínkách ani počtech', pa.ok && pa.nepreneseno.length === zrcadla().length
    && !pa.pripominky.some((p) => p.typ === 'pipedrive'), [pa.nepreneseno && pa.nepreneseno.length, zrcadla().length]);
}

/* ================= F. role a viditelnost (P6) ================= */
s = await seznam(cP);
test('P6: obchodník vidí své zakázky', s.ok && s.polozky.some((p) => p.soubor === A1.soubor));
s = await seznam(cC);
test('P6: cizí obchodník nevidí nic z Petřiných', s.ok && !s.polozky.some((p) => p.soubor === A1.soubor), s.polozky.map((p) => p.soubor));
s = await seznam(cV);
test('P6: vedoucí vidí všechny', s.polozky.some((p) => p.soubor === A1.soubor) && s.polozky.some((p) => p.soubor === C2.soubor));
let rz = await zrusit({ soubor: A1.soubor, id: 'PN-1', duvod: 'nabídka zrušena zákazníkem' }, cP);
test('§ 6: obchodník nezruší (403)', rz.status === 403 && zaznamy(A1.soubor)[0].stav === 'otevreny', rz);
rz = await zrusit({ soubor: A1.soubor, id: 'PN-1', duvod: 'krátký' }, cV);
test('§ 6: důvod kratší než 10 znaků → 400', rz.status === 400, rz);
rz = await zrusit({ soubor: A1.soubor, id: 'PN-1', duvod: 'Zákazník nabídku stáhl, deal nebude.' }, cV);
zz = zaznamy(A1.soubor);
test('§ 6: vedoucí zruší s důvodem → zrusen, uzavrel, protokol', rz.ok && zz[0].stav === 'zrusen' && zz[0].uzavrel.kdo.email === VEDOUCI
  && /Zákazník nabídku stáhl/.test(zz[0].uzavrel.pozn) && (zakazka(A1.soubor).protokol || []).some((p) => /PN-1 zrušen/.test(p.co)), [rz, zz]);
test('§ 6: zrcadlo → zamítnuto', zrcadloZaznamu(A1.soubor, 'PN-1').stav === 'zamitnuto');
rz = await zrusit({ soubor: A1.soubor, id: 'PN-1', duvod: 'Zákazník nabídku stáhl, deal nebude.' }, cA);
test('§ 6: podruhé 409 (už zrušený)', rz.status === 409, rz);
/* /api/pripominky */
let pr = await (await get(pripominkyFn, 'http://x/api/pripominky', cP)).json();
test('připomínky: obchodník dostane svá zrcadla v `nepreneseno`, ne v `pripominky`', pr.ok && pr.nepreneseno.length >= 1
  && pr.nepreneseno.every((p) => p.vlastnik === PETRA) && !pr.pripominky.some((p) => p.typ === 'pipedrive'), pr);
pr = await (await get(pripominkyFn, 'http://x/api/pripominky', cC)).json();
test('připomínky: cizí obchodník zrcadla nevidí', pr.ok && pr.nepreneseno.length === 0, pr.nepreneseno);
pr = await (await get(pripominkyFn, 'http://x/api/pripominky', cV)).json();
test('připomínky: vedoucí vidí všechna zrcadla', pr.ok && pr.nepreneseno.length === zrcadla().length, [pr.nepreneseno.length, zrcadla().length]);
let x = await (await post(pripominkyFn, 'http://x/api/pripominky', { typ: 'pipedrive', text: 'podvržené zrcadlo z aplikace' }, cP));
test('typ pipedrive z aplikace → 400', x.status === 400);
const zr = zrcadla()[0];
x = await pripominkyFn(new Request('http://x/api/pripominky', { method: 'PATCH', headers: { cookie: cA }, body: JSON.stringify({ id: zr.id, akce: 'uzavrit' }) }));
test('správce stav zrcadla ručně nezmění (409)', x.status === 409);
x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'system', jmeno: 'Systém', role: 'Administrátor', heslo: 'Heslo12345x' }, cA)).json();
test('účet „system“ nejde založit', x.ok !== true, x);
/* koordinace */
const kl = await (await post(pripominkyFn, 'http://x/api/pripominky', { akce: 'klic', hesloSpravce: 'Docasne.Heslo.123' }, cA)).json();
if (kl.klic) {
  for (const p of zrcadla()) { p.stav = 'fronta'; pamet.set('pripominky/p/' + p.id, JSON.stringify(p)); }   // i kdyby se dostalo do fronty
  const k = await (await get(pripominkyFn, 'http://x/api/pripominky?pro=koordinace', '', { authorization: 'Bearer ' + kl.klic })).json();
  test('B257: koordinace zrcadla nikdy nedostane', k.ok && !k.pripominky.some((p) => p.typ === 'pipedrive'), k);
  const kp = await pripominkyFn(new Request('http://x/api/pripominky', { method: 'PATCH', headers: { authorization: 'Bearer ' + kl.klic },
    body: JSON.stringify({ id: zr.id, stav: 'hotovo' }) }));
  test('B257: koordinace zrcadlo nezmění (404)', kp.status === 404);
} else test('klíč koordinace vydán', false, kl);

/* ================= G. obnova (Drz) ================= */
{
  const ulozena = zakazka(C1.soubor);
  const tel = kopie(ulozena);
  const z1 = kopie(tel); PN.pdNeprenesDrz(null, z1, { obnova: true, zeSouboru: false });
  test('G: obnova z otisku záznam převezme', JSON.stringify(z1.pdNeprenes) === JSON.stringify(G.pdNeprenesNorm(ulozena.pdNeprenes)));
  const z2 = kopie(tel); PN.pdNeprenesDrz(null, z2, { obnova: true, zeSouboru: true });
  test('G: obnova ze souboru záznam nepřevezme', !('pdNeprenes' in z2));
  const z3 = kopie(tel); z3.pdNeprenesVolba = { varianta: 'a', zamekKdy: 'b', volba: 'nikdy' };
  test('G: obnova volbu O5 nepřevezme', PN.pdNeprenesDrz(ulozena, z3, { obnova: true }).length === 0 && !('pdNeprenesVolba' in z3));
}

/* ================= H. prodej ================= */
{
  const H1 = await odeslanaZakazka();
  r = await ulozZnovu(H1.soubor, cP, (z) => { z.varianty[0].prodano = { datum: DEN, kdo: PETRA, kdy: new Date().toISOString() }; });
  const prodano = r.ok;
  if (prodano) {
    n = await prodej({ soubor: H1.soubor, akce: 'nahled' }, cP);
    SIM.pdSimNastav({ scenar: 'vypadek' });
    w = await prodej({ soubor: H1.soubor, akce: 'zapis', otisk: n.otisk || 'a'.repeat(32) }, cP);
    SIM.pdSimNastav({ scenar: '' });
    zz = zaznamy(H1.soubor).filter((x) => x.druh === 'prodej');
    test('H: výpadek při zápisu prodeje → záznam prodej', w.status >= 500 && zz.length === 1 && zz[0].stav === 'otevreny', [w.status, zz]);
    n = await prodej({ soubor: H1.soubor, akce: 'nahled' }, cP);
    w = await prodej({ soubor: H1.soubor, akce: 'zapis', otisk: n.otisk }, cP);
    zz = zaznamy(H1.soubor).filter((x) => x.druh === 'prodej');
    test('H: úspěšný zápis prodeje záznam uzavře', w.ok && zz[0] && zz[0].stav === 'dohran', [w, zz]);
  } else test('H: příprava prodeje', false, r);
}

/* ================= PN2 #870: D1, D2 (dorevize PN1 FABLE 4) ================= */
{
  /* D2: kontext PN nedoběhl (čtení pn_od visí) — tisk bez dealu nechá ČEKAJÍCÍ stopu a záznam
   * založí nejbližší uložení s aktivním PN; „kdo“ je tiskař ze stopy, ne ukládající. */
  PN.pdNeprenesOdZapomen(); pnOdVisi = true;
  const D2a = await bezDealuNova(null, cP);
  const D2b = await bezDealuNova('nikdy', cP);
  pnOdVisi = false; PN.pdNeprenesOdZapomen();
  const stopyA = (pnZak(D2a.soubor) || {}).stopy || [];
  test('D2: kontext nedoběhl → záznam zatím ne, čekající stopa „deal doplním později“ ano', D2a.r.ok && zaznamy(D2a.soubor).length === 0
    && stopyA.some((x) => x.druh === 'bezDealuPozdeji' && x.ceka === true && x.varianta === D2a.varianta), [D2a.r.ok, pnZak(D2a.soubor)]);
  test('D2: „zakázka deal mít nebude“ při nedoběhlém kontextu = jen stopa bez čekání', D2b.r.ok
    && ((pnZak(D2b.soubor) || {}).stopy || []).some((x) => x.druh === 'bezDealuNikdy') && !((pnZak(D2b.soubor) || {}).stopy || []).some((x) => x.ceka), pnZak(D2b.soubor));
  let r2 = await ulozZnovu(D2a.soubor, cV);
  let zz2 = zaznamy(D2a.soubor);
  test('D2: další uložení (vedoucí) s aktivním PN záznam založí — tiskař, ne ukládající', r2.ok && zz2.length === 1 && zz2[0].duvod === 'bezDealu'
    && zz2[0].druh === 'odeslani' && zz2[0].kdo.email === PETRA && zz2[0].zamekKdy === D2a.zamekKdy, [r2.ok, zz2]);
  test('D2: stopa po založení záznamu už nečeká a zrcadlo vzniklo', !((pnZak(D2a.soubor) || {}).stopy || []).some((x) => x.ceka) && !!zrcadloZaznamu(D2a.soubor, zz2[0] && zz2[0].id));
  r2 = await ulozZnovu(D2a.soubor, cP);
  test('D2: třetí uložení záznam nezdvojí', r2.ok && zaznamy(D2a.soubor).length === 1);
  r2 = await ulozZnovu(D2b.soubor, cP);
  test('D2: „nikdy“ ani po obnovení kontextu záznam nezaloží', r2.ok && zaznamy(D2b.soubor).length === 0);
  /* Deal doplněný dřív, než PN zase běží: stopa čekat přestane, „tisk bez dealu“ nevznikne (platí odvozené). */
  PN.pdNeprenesOdZapomen(); pnOdVisi = true;
  const D2c = await bezDealuNova(null, cP);
  pnOdVisi = false; PN.pdNeprenesOdZapomen();
  const zc = zakazka(D2c.soubor); zc.pdDealId = '857999'; zapisZakazku(D2c.soubor, zc);
  r2 = await ulozZnovu(D2c.soubor, cA);
  test('D2: zakázka mezitím s dealem → záznam „bez dealu“ nevznikne a stopa nečeká', r2.ok
    && !zaznamy(D2c.soubor).some((x) => x.duvod === 'bezDealu') && !((pnZak(D2c.soubor) || {}).stopy || []).some((x) => x.ceka), [r2.ok, pnZak(D2c.soubor)]);
  /* Klient čekající stopu nepodvrhne (Drz): ceka z prohlížeče se zahodí. */
  const D2d = await bezDealuNova('nikdy', cP);
  r2 = await ulozZnovu(D2d.soubor, cP, (z) => { z.pdNeprenes = { n: 0, zaznamy: [], stopy: [{ druh: 'bezDealuPozdeji', ceka: true, varianta: D2d.varianta,
    zamekKdy: D2d.zamekKdy, kdo: { email: PETRA, jmeno: 'P' }, kdy: new Date().toISOString() }] }; });
  r2 = await ulozZnovu(D2d.soubor, cP);
  test('D2: čekající stopu z prohlížeče server zahodí (žádný záznam)', r2.ok && zaznamy(D2d.soubor).length === 0
    && !((pnZak(D2d.soubor) || {}).stopy || []).some((x) => x.ceka), pnZak(D2d.soubor));

  /* D1: na stropu 500 se celý seznam připomínek přečte nejvýš jednou za PN_PREPOCET_MS; denní
   * strop se testuje dřív (nad ním žádný přepočet). */
  const ted0 = PN.PN_HODINY.ted();
  pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: PN.PN_ZRCADEL_OTEVRENYCH, prepocet: new Date(ted0 - MIN).toISOString() }));
  seznamuP = 0;
  const D1a = await bezDealuNova(null, cP);
  test('D1: počítadlo na stropu, přepočet před minutou → bez čtení seznamu, zrcadlo ne (záznam ano)', D1a.r.ok && seznamuP === 0
    && zaznamy(D1a.soubor).length === 1 && !zrcadloZaznamu(D1a.soubor, 'PN-1'), [seznamuP, zaznamy(D1a.soubor).length]);
  r2 = await ulozZnovu(D1a.soubor, cP);
  test('D1: další uložení do 10 min seznam znovu nečte', r2.ok && seznamuP === 0 && !zrcadloZaznamu(D1a.soubor, 'PN-1'), seznamuP);
  posun += PN.PN_PREPOCET_MS + MIN;
  r2 = await ulozZnovu(D1a.soubor, cP);
  const dok = JSON.parse(pamet.get('pripominky_limit/pn/otevrenych'));
  test('D1: po 10 min jeden přepočet → počítadlo sedí, zrcadlo se dorovná, čas přepočtu uložen', r2.ok && seznamuP === 1
    && !!zrcadloZaznamu(D1a.soubor, 'PN-1') && dok.n === zrcadla().filter((p) => p.stav === 'nova').length && !!dok.prepocet, [seznamuP, dok]);
  const prepocetPred = JSON.parse(pamet.get('pripominky_limit/pn/otevrenych')).prepocet;
  const zr = await zrusit({ soubor: D1a.soubor, id: 'PN-1', duvod: 'zkouška D1 posunu počítadla' }, cV);
  const dokPo = JSON.parse(pamet.get('pripominky_limit/pn/otevrenych'));
  test('D1: posun počítadla (zrušení → zrcadlo uzavřeno) čas přepočtu zachová', zr.ok && dokPo.prepocet === prepocetPred && dokPo.n === dok.n - 1, [zr.status, dok, dokPo]);
  /* Denní strop: nad ním se seznam nečte ani se starým přepočtem. */
  const den = new Date(PN.PN_HODINY.ted()).toISOString().slice(0, 10);
  const denPred = pamet.get('pripominky_limit/pn/den/' + den);
  pamet.set('pripominky_limit/pn/den/' + den, JSON.stringify({ n: PN.PN_ZRCADEL_DEN }));
  pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: PN.PN_ZRCADEL_OTEVRENYCH }));
  seznamuP = 0;
  const D1b = await bezDealuNova(null, cP);
  test('D1: denní strop → bez přepočtu a bez zrcadla', D1b.r.ok && seznamuP === 0 && !zrcadloZaznamu(D1b.soubor, 'PN-1') && zaznamy(D1b.soubor).length === 1, seznamuP);
  if (denPred === undefined) pamet.delete('pripominky_limit/pn/den/' + den); else pamet.set('pripominky_limit/pn/den/' + den, denPred);
  test('D1: pdNeprenesPrepocetNaRade — bez času / starý / budoucí ano, čerstvý ne',
    PN.pdNeprenesPrepocetNaRade({}, ted0) && PN.pdNeprenesPrepocetNaRade({ prepocet: new Date(ted0 - PN.PN_PREPOCET_MS).toISOString() }, ted0)
    && PN.pdNeprenesPrepocetNaRade({ prepocet: new Date(ted0 + 5 * MIN).toISOString() }, ted0)
    && !PN.pdNeprenesPrepocetNaRade({ prepocet: new Date(ted0 - MIN).toISOString() }, ted0));
  posun -= PN.PN_PREPOCET_MS + MIN;
  pamet.set('pripominky_limit/pn/otevrenych', JSON.stringify({ n: zrcadla().filter((p) => p.stav === 'nova').length }));
}

/* ================= PN2 #870: N2, N3 (revize Fable 3) ================= */
{
  /* N2: zápis odmítnutý kvůli křížení TEST (deal TEST × ostrá kalkulace) záznam nezakládá. */
  const T1 = await odeslanaZakazka();
  const dealT = D().dealy.find((d) => String(d.id) === String(zakazka(T1.soubor).pdDealId));
  dealT.title = 'TEST ' + dealT.title;
  const wt = await odesl({ ...zaklad(T1), akce: 'zapis', otisk: 'a'.repeat(32) }, cP);
  test('N2: zápis odeslání odmítnutý pravidlem TEST → 409 parTest', wt.status === 409 && wt.kod === 'parTest', [wt.status, wt.kod, wt.chyba]);
  test('N2: …a záznam „nepřeneseno“ nevznikl', zaznamy(T1.soubor).length === 0, zaznamy(T1.soubor));
  /* N3: `pn` v rejstříku (GET /api/zakazky) jen vlastníkovi, vedoucímu a administrátorovi. */
  const rej = async (c) => ((await (await get(zakazky, 'http://x/api/zakazky', c)).json()).rejstrik.zakazky || []);
  const sPn = (await rej(cA)).find((z) => z.pn && String(z.autor || '').toLowerCase() === PETRA.toLowerCase());
  test('N3: příprava — zakázka Petry se značkou pn', !!sPn);
  if (sPn) {
    const najdi = async (c) => (await rej(c)).find((z) => z.soubor === sPn.soubor);
    test('N3: vlastník (Petra) značku pn vidí', !!((await najdi(cP)) || {}).pn);
    test('N3: vedoucí značku pn vidí', !!((await najdi(cV)) || {}).pn);
    const cizi = await najdi(cC);
    test('N3: cizí obchodník řádek vidí, značku pn ne', !!cizi && !('pn' in cizi), cizi);
  }
}

/* #911 bod 3 (#927 SA6): POST /api/pd/neprenes má vlastní strop těla 8 kB.
 * Pojistka: před opravou obří důvod prošel až ke kontrole záznamu (ne 413). */
{ const r = await zrusit({ soubor: 'x.json', id: 'PN-1', duvod: 'x'.repeat(9000) }, cV);
  test('#911: POST /api/pd/neprenes tělo nad 8 kB → 413', r.status === 413, r); }

console.log = puvodniLog;
console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
