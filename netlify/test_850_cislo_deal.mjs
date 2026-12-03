/* ============================================================
 * #850 (J. V. 1. a 2. 12. 2026) — ČÍSLO NABÍDKY Z ČÍSLA DEALU, SERVER
 *
 * Hlídá: webhook „Vygenerovat nabídku“ zakládá kalkulaci <ŘADA>-CN-<id>
 * (OPR / OVP, na testu TEST-), zapíše číslo do pole CN hned a jen podle
 * meze B289 (prázdné pole, „CN-<id téhož dealu>“), po zápisu deal znovu
 * přečte (P3); tolerance „CN-<id>“ v prodeji a odeslání; nové tvary
 * „.1.B“ / „.2.B“ i staré „-B“ ve vlastnictví dealu; jasné věty, proč se
 * číslo nezapsalo. O9 a invariant přes /api/zakazky hlídá test_nav_bc.mjs.
 *
 * Pojistka: před #850 sada padá (webhook zakládá kalkulaci s číslem z názvu
 * dealu, do pole CN nic nepíše, pdWebhookCnZapis / cdCislo neexistují).
 *
 * Spuštění: node netlify/test_850_cislo_deal.mjs
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_WEBHOOK_KLIC',
  'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || '')))
    .map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };

/* ARES (K40c #581): webhook se ptá ARES ze serveru. Tady ARES „subjekt
 * nezná" (404) — firma zůstane z dealu jako před K40c; ARES samotný hlídá
 * netlify/test_k40c_webhook.mjs. Do sítě se nesmí nic (bod „do sítě nic"). */
const aresDotazy = [];
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async (url) => { aresDotazy.push(String(url)); return new Response('{}', { status: 404 }); };
const { default: webhook } = await import('./functions/pd_webhook.mjs');
const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const W = await import('./lib/pd_webhook.mjs');
const { pdHashZNazvu } = await import('./lib/pd_mapa.mjs');
const { jadro } = await import('./lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const ZC = require('../src/zkusebni_cenik.js');
const G = globalThis;

let ok = 0, fail = 0; const selhalo = [];
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; selhalo.push(n); console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info).slice(0, 600))); }
};
const kopie = (x) => JSON.parse(JSON.stringify(x));
const KLIC = 'kng-test-webhook-klic-0123456789abcdefghijklmnop';
const odpovedi = [];   // všechny texty odpovědí webhooku (bod 10)
async function volej(telo, hlavicky = { 'x-kalkulator-klic': KLIC }, url = 'https://testweb.example/api/pd/webhook', metoda = 'POST') {
  const r = await webhook(new Request(url, { method: metoda, headers: { 'content-type': 'application/json', ...hlavicky },
    body: metoda === 'GET' ? undefined : (typeof telo === 'string' ? telo : JSON.stringify(telo)) }));
  const text = await r.text();
  odpovedi.push(text);
  let j = {}; try { j = JSON.parse(text); } catch (e) { j = {}; }
  return { status: r.status, ...j };
}
const pdPozadavky = () => SIM.pdSimStav().pozadavky.length;
const pdPatche = () => SIM.pdSimStav().pozadavky.filter((x) => x.startsWith('PATCH')).length;
const zakazkyKlice = () => [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/'));
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zapisZakazku = (soubor, z) => pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
const D = () => SIM.pdSimStav().data;
const H = (nazev) => pdHashZNazvu(nazev);
const HASH_CN = H('Číslo nabídky (CN)'), HASH_ODKAZ = H('Odkaz na kalkulaci'), HASH_ADRESA = H('Adresa realizace'),
  HASH_TERMIN = H('Předpokládané datum ukončení realizace');


const P = await import('./lib/pd_prodej.mjs');
const deal = (pred) => D().dealy.find((d) => d.status === 'open' && d.org_id && d.person_id && pred(d));
const pouzite = new Set();
const volny = (pred = () => true) => { const d = deal((x) => !pouzite.has(x.id) && !(x.custom_fields || {})[HASH_ODKAZ] && pred(x)); pouzite.add(d.id); return d; };
const realizace = (d) => { d.title = 'CN-' + d.id + ' ' + d.title.replace(/^\S*\s*/, ''); return d; };
process.env.PIPEDRIVE_WEBHOOK_KLIC = KLIC;
SIM.pdSimReset();
const cn = (d) => D().dealy.find((x) => x.id === d.id).custom_fields[HASH_CN];
const nastavCn = (d, v) => { const x = D().dealy.find((y) => y.id === d.id); if (v === null) delete x.custom_fields[HASH_CN]; else x.custom_fields[HASH_CN] = v; };

/* ---------- 1. ČISTÉ FUNKCE ---------- */
console.log('\n===== 1. ČISTÉ FUNKCE =====\n');
test('cdCislo je na serveru (jadro_moduly)', typeof G.cdCislo === 'function' && G.cdCislo(444, 'ock') === 'OPR-CN-444');
const fz = typeof W.pdWebhookCnZapis === 'function' ? W.pdWebhookCnZapis : () => ({});
test('B289: prázdné pole → zapsat', fz('', '444', 'OPR-CN-444').zapsat === true);
test('B289: „CN-444“ téhož dealu → zapsat (KL-I1)', fz('CN-444', '444', 'OPR-CN-444').zapsat === true);
test('B289: „CN - 444“ s mezerami → zapsat', fz(' CN - 444 ', 444, 'OPR-CN-444').zapsat === true);
test('B289: „CN-445“ cizího dealu → nezapsat, věta s B289', fz('CN-445', '444', 'OPR-CN-444').zapsat === false && /B289/.test(fz('CN-445', '444', 'OPR-CN-444').duvod));
test('B289: ruční číslo v poli → nezapsat, věta', fz('2026 - OPR - CN - 0412', '444', 'OPR-CN-444').zapsat === false && /už nese/.test(fz('2026 - OPR - CN - 0412', '444', 'OPR-CN-444').duvod));
test('B289: stejné číslo → nic, bez věty', fz('OPR-CN-444', '444', 'OPR-CN-444').zapsat === false && !fz('OPR-CN-444', '444', 'OPR-CN-444').duvod);
test('číslo kalkulace jen z id dealu: OPR-CN-444 do dealu 555 ne, věta', fz('CN-555', '555', 'OPR-CN-444').zapsat === false && /jiného dealu/.test(fz('CN-555', '555', 'OPR-CN-444').duvod));
test('stará kalkulace navázaná na deal s „CN-<id>“ → zapsat staré číslo (KL-I1)', fz('CN-555', '555', '2026 - OPR - CN - 0412').zapsat === true);
test('předloha čísla se nezapisuje', fz('', '555', '2026 - OPR - CN - ').zapsat === false);
const zB = G.novaZakazka(); zB.cislo = 'OPR-CN-445'; zB.pdDealId = '445';
zB.vzRidici = { pismeno: 'A' }; zB.dalsiZakaznici = [{ id: 'z2', pismeno: 'B' }];
const v2 = G.klonujVariantu(zB, zB.varianty[0].id);
test('vlastník: OPR-CN-445.1.B (varianta 1, zákazník B)', W.pdWebhookCisloSedi('OPR-CN-445', 'OPR-CN-445.1.B', zB) === true);
test('vlastník: OPR-CN-445.2.B (varianta 2, zákazník B)', !!v2 && W.pdWebhookCisloSedi('OPR-CN-445', 'OPR-CN-445.2.B', zB) === true);
test('vlastník: OPR-CN-445.1.C (zákazník C nenese) → ne', W.pdWebhookCisloSedi('OPR-CN-445', 'OPR-CN-445.1.C', zB) === false);
test('vlastník: OPR-CN-445.1 = varianta 1', W.pdWebhookCisloSedi('OPR-CN-445', 'OPR-CN-445.1', zB) === true);
test('vlastník: „CN-445“ navázaného dealu = náš (P3)', W.pdWebhookCisloSedi('OPR-CN-445', 'CN-445', zB) === true);
test('vlastník: „CN-446“ → cizí', W.pdWebhookCisloSedi('OPR-CN-445', 'CN-446', zB) === false);
test('prodej: „CN-445“ u kalkulace navázané na deal 445 = náš', P.pdProdejCnSedi('OPR-CN-445', 'CN-445', zB) === true);
test('prodej: „CN-445“ u kalkulace s jiným dealem = cizí', P.pdProdejCnSedi('OPR-CN-445', 'CN-445', { ...zB, pdDealId: '9' }) === false);
const zS = G.novaZakazka(); zS.cislo = '2026 - OPR - CN - 9970'; zS.dalsiZakaznici = [{ id: 'z2', pismeno: 'B' }]; zS.pdDealId = '70';
test('starý tvar „…9970-B“ dál náš', W.pdWebhookCisloSedi('2026 - OPR - CN - 9970', '2026 - OPR - CN - 9970-B', zS) === true);
test('stará kalkulace + „CN-70“ jejího dealu = náš (prodej, odeslání)', P.pdProdejCnSedi('2026 - OPR - CN - 9970', 'CN-70', zS) === true);
test('rozklad „OPR-CN-445.2.B“ → základ „OPR-CN-445.2“, B', JSON.stringify(W.pdWebhookCisloZaklad('OPR-CN-445.2.B')) === JSON.stringify({ zaklad: 'OPR-CN-445.2', pismeno: 'B' }));

/* ---------- 2. WEBHOOK: NOVÁ KALKULACE ---------- */
console.log('\n===== 2. WEBHOOK: NOVÁ KALKULACE =====\n');
const D1 = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
nastavCn(D1, null);
let p0 = SIM.pdSimStav().pozadavky.length;
let r = await volej({ dealId: D1.id });
test('prázdné CN → kalkulace OPR-CN-<id>, číslo zapsané do dealu', r.status === 200 && r.akce === 'zalozeno' && zakazka(r.soubor).cislo === 'OPR-CN-' + D1.id
  && r.cnDoDealu === 'zapsano' && cn(D1) === 'OPR-CN-' + D1.id && r.cislo === 'OPR-CN-' + D1.id, r);
const po = SIM.pdSimStav().pozadavky.slice(p0);
const iP = po.findIndex((x) => x.startsWith('PATCH /api/v2/deals/' + D1.id));
test('jediný PATCH (odkaz + CN), po něm deal znovu přečten (P3)', po.filter((x) => x.startsWith('PATCH')).length === 1
  && iP >= 0 && po.slice(iP + 1).some((x) => x.startsWith('GET /api/v2/deals/' + D1.id)), po);
const t = JSON.parse((SIM.pdSimStav().tela.filter((x) => x.pozadavek === 'PATCH /api/v2/deals/' + D1.id).pop() || {}).telo || '{}');
test('PATCH nese odkaz i CN, nic jiného', Object.keys(t.custom_fields || {}).sort().join() === [HASH_CN, HASH_ODKAZ].sort().join() && Object.keys(t).join() === 'custom_fields', t);
r = await volej({ dealId: D1.id });
test('opakované doručení: bez změny, CN beze změny, žádný PATCH', r.status === 200 && r.akce === 'bezeZmeny' && r.cnDoDealu === 'beze-zmeny', r);
/* Automatizace vrátila „CN-<id>“ (P3 tolerance): webhook ho přepíše zpět. */
nastavCn(D1, 'CN-' + D1.id);
r = await volej({ dealId: D1.id });
test('P3: „CN-<id>“ u navázané kalkulace → 200 a přepis na číslo kalkulace', r.status === 200 && r.cnDoDealu === 'zapsano' && cn(D1) === 'OPR-CN-' + D1.id, r);
/* Cizí ruční číslo v poli CN navázané kalkulace → 409 (vlastník #115 B), nic se nepřepíše. */
nastavCn(D1, '2026 - OPR - CN - 0412');
r = await volej({ dealId: D1.id });
test('navázaná kalkulace + cizí CN → 409 jako dřív, pole se nepřepíše', r.status === 409 && cn(D1) === '2026 - OPR - CN - 0412', r);
nastavCn(D1, 'OPR-CN-' + D1.id);

const DP = volny((d) => /^OVP-CN-\d+ /.test(d.title));
nastavCn(DP, 'CN-' + DP.id);
r = await volej({ dealId: DP.id });
test('projekce → OVP-CN-<id> v hlavičce PROJ, CN zapsané', r.status === 200 && zakazka(r.soubor).projHlavicka.cislo === 'OVP-CN-' + DP.id && cn(DP) === 'OVP-CN-' + DP.id, r);

process.env.PROSTREDI = 'test';
const DT = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
/* pravidlo TEST (J. V. 3. 12.): testovací web jen deal TEST; KLP3 D2: skutečný tvar „CN-<id> TEST …“ */
DT.title = DT.title.replace(/^(CN-\d+ )/, '$1TEST ');
nastavCn(DT, 'CN - ' + DT.id);
r = await volej({ dealId: DT.id });
delete process.env.PROSTREDI;
test('testovací web: TEST-OPR-CN-<id>, „CN - <id>“ přepsáno', r.status === 200 && zakazka(r.soubor).cislo === 'TEST-OPR-CN-' + DT.id && cn(DT) === 'TEST-OPR-CN-' + DT.id, r);

const DX = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
nastavCn(DX, 'CN-' + (DX.id + 1));
const pk = zakazkyKlice().length;
r = await volej({ dealId: DX.id });
test('CN cizího dealu („CN-<jiné id>“) bez kalkulace → 409, nic se nezaloží, pole beze změny', r.status === 409 && zakazkyKlice().length === pk
  && cn(DX) === 'CN-' + (DX.id + 1) && /žádná kalkulace nemá/.test(r.chyba || ''), r);

/* PRAVIDLO TEST (J. V. 3. 12. 2026, KLP2): deal TEST (název začíná slovem „TEST“, i po „CN-<id> “) ↔ kalkulace TEST-…,
 * ostrý deal ↔ ostrá kalkulace jen na ostrém webu; testovací web jen deal TEST. Křížení = 409
 * „parTest“ s neutrální větou bez čísel, nic se nezaloží ani nezapíše. Nahrazuje N3. */
console.log('\n===== PRAVIDLO TEST: WEBHOOK (deal × kalkulace × web) =====\n');
{
  const bezCisel = (q) => !/\d/.test(String(q.chyba || ''));
  const zmena = () => ({ n: zakazkyKlice().length });
  /* a) ostrý web, deal TEST, nová kalkulace → TEST-OPR-CN-<id>. */
  const DA = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
  DA.title = DA.title.replace(/^(CN-\d+ )/, '$1test ');
  nastavCn(DA, 'CN-' + DA.id);
  let q = await volej({ dealId: DA.id });
  test('TEST a) ostrý web, deal TEST (malými) → 200, kalkulace TEST-OPR-CN-<id>, CN zapsané', q.status === 200
    && zakazka(q.soubor).cislo === 'TEST-OPR-CN-' + DA.id && cn(DA) === 'TEST-OPR-CN-' + DA.id, q);
  test('TEST a) KLP3 D1: webhook si zapamatuje název dealu (pdDealNazev)', (zakazka(q.soubor).pdDealNazev || {}).deal === String(DA.id)
    && zakazka(q.soubor).pdDealNazev.nazev === DA.title, zakazka(q.soubor).pdDealNazev);
  /* b) ostrý web, deal TEST, navázaná OSTRÁ kalkulace (deal D1 přejmenovaný na TEST) → 409. */
  const t1 = D1.title, cn1 = cn(D1), z1 = zakazkyKlice().length;
  D1.title = t1.replace(/^(CN-\d+ )/, '$1TEST ');
  q = await volej({ dealId: D1.id });
  test('TEST b) ostrý web, deal TEST × ostrá kalkulace → 409 parTest, věta bez čísel, nic se nezměnilo', q.status === 409 && q.kod === 'parTest'
    && bezCisel(q) && cn(D1) === cn1 && zakazkyKlice().length === z1, q);
  /* c) ostrý web, ostrý deal × kalkulace TEST (deal DA přejmenovaný zpět) → 409. */
  const ta = DA.title; DA.title = ta.replace(/^(CN-\d+ )test /, '$1');
  q = await volej({ dealId: DA.id });
  test('TEST c) ostrý web, ostrý deal × kalkulace TEST → 409 parTest, CN beze změny', q.status === 409 && q.kod === 'parTest' && bezCisel(q)
    && cn(DA) === 'TEST-OPR-CN-' + DA.id, q);
  DA.title = ta;
  process.env.PROSTREDI = 'test';
  /* d) testovací web, ostrý deal (nová kalkulace) → 409, nic se nezaloží. */
  const DE = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
  nastavCn(DE, 'CN-' + DE.id);
  const pk2 = zmena().n;
  q = await volej({ dealId: DE.id });
  test('TEST d) testovací web, ostrý deal → 409 parTest, nic se nezaloží, CN beze změny', q.status === 409 && q.kod === 'parTest' && bezCisel(q)
    && zakazkyKlice().length === pk2 && cn(DE) === 'CN-' + DE.id, q);
  /* e) testovací web, deal TEST × ostrá kalkulace (D1) → 409. */
  q = await volej({ dealId: D1.id });
  test('TEST e) testovací web, deal TEST × ostrá kalkulace → 409 parTest', q.status === 409 && q.kod === 'parTest' && bezCisel(q) && cn(D1) === cn1, q);
  /* f) testovací web, deal TEST × kalkulace TEST (DA) → 200. */
  q = await volej({ dealId: DA.id });
  test('TEST f) testovací web, deal TEST × kalkulace TEST → 200', q.status === 200 && q.soubor === 'TEST-OPR-CN-' + DA.id + '.json', q);
  delete process.env.PROSTREDI;
  D1.title = t1;
  q = await volej({ dealId: D1.id });
  test('TEST g) ostrý web, ostrý deal × ostrá kalkulace → 200', q.status === 200, q);
  /* h) KLP3 D2: „CN-<id> Testcom …“ není deal TEST (hranice slova) → ostrá OPR-CN-<id>. */
  const DH = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
  DH.title = DH.title.replace(/^(CN-\d+ )/, '$1Testcom ');
  nastavCn(DH, 'CN-' + DH.id);
  q = await volej({ dealId: DH.id });
  test('TEST h) D2 ostrý web, deal „CN-<id> Testcom …“ → 200, ostrá OPR-CN-<id> (není TEST)', q.status === 200
    && zakazka(q.soubor).cislo === 'OPR-CN-' + DH.id && cn(DH) === 'OPR-CN-' + DH.id, q);
}

/* ---------- 3. STARÁ KALKULACE ---------- */
console.log('\n===== 3. STARÁ KALKULACE (NEPŘEČÍSLOVÁVÁ SE) =====\n');
const DS = realizace(volny((d) => /^CN-\d+ /.test(d.title)));
const stara = G.novaZakazka(); stara.cislo = '2026 - OPR - CN - 8501'; stara.nazevAkce = 'TEST stará';
const sStara = G.uloJmenoSouboru(stara); zapisZakazku(sStara, stara);
nastavCn(DS, '2026 - OPR - CN - 8501');
r = await volej({ dealId: DS.id });
test('stará kalkulace podle čísla v CN → naváže se, číslo zůstane, CN beze změny', r.status === 200 && r.soubor === sStara
  && zakazka(sStara).cislo === '2026 - OPR - CN - 8501' && cn(DS) === '2026 - OPR - CN - 8501' && r.cnDoDealu === 'beze-zmeny', r);
test('do sítě nic', venku.length === 0, venku);

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
if (fail) { for (const x of selhalo) console.log('  ' + x); process.exit(1); }
