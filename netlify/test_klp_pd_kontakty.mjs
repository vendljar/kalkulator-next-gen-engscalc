/* ============================================================
 * KLP — KL-I2 (#847): kontakty dealu po prodeji jinému zákazníkovi (J. V.
 * 1. 12. 2026; revize poradce FABLE 2 U4.1–U4.5) — zápis PRODEJE proti
 * simulátoru (harness jako test_pv_597_zapis.mjs).
 *  A) režim přepisu (VZ, pdOrgVitez „zapsano“, org dealu = vítěz): Kontakt
 *     smluvní → osoba vítěze (i do vyplněného pole), kontaktní osoba dealu =
 *     smluvní kontakt vítěze; osoba s e-mailem z KL u JINÉ organizace a
 *     neexistující e-mail → pole se vymaže s větou; Druhý podepisující
 *     (víc osob vítěze téhož jména) vymazán — nevybírá se; PATCH a otisk;
 *  A2) S1 (revize Fable): prázdný Druhý podepisující, kontakt bez e-mailu a s neplatným
 *     e-mailem v KL vítěze → vyplněné pole dealu se vymaže s větou;
 *  B) smluvní kontakt vítěze chybí → osoba dealu se NEMAŽE, řádek varuje;
 *  C) prodej řídícímu („shoda“, osoby vítěze) a jeden zákazník → kontakty jen do prázdného;
 *  D) organizace vítěze nezapsaná (stav „vice“) → kontakty beze změny + věta;
 *  E) protokol zakázky bez e-mailů a jmen osob (U4.5);
 *  F) K73-N1 (#858): „shoda“, ale kontakty / osoba dealu patří jiné organizaci
 *     → režim přepisu (pojistka: před KLP2 F selže — pole „ponechano“).
 * Pojistka: před KL-I2 selže A (pole „ponechano“, osoba A zůstane) a D (věta chybí).
 * Spuštění: node netlify/test_klp_pd_kontakty.mjs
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
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'klp847' }, cA);
for (const [email, jmeno] of [[PETRA, 'Petra Ukázková'], ['obch.cizi847@priklad.cz', 'Cizí Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role: 'Obchodník', heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cP = await login(PETRA, 'Heslo12345x');
const cC = await login('obch.cizi847@priklad.cz', 'Heslo12345x');
const platny = () => JSON.parse(pamet.get('program/db')).platny;
const DNES = OBJ.objDnes();
const zamkni = (z, v) => zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test KLP',
  cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-klp847'), snimek: zam.zamekSnimekSpocti(v) });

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
const KV = await import('./lib/pd_kontakty_vitez.mjs');
const DH = await import('./lib/pd_dohledani.mjs');
const H = (k) => pdHashZNazvu((POLE_DEALU.find((d) => d.klic === k) || {}).nazev || k);
const osoba = (id) => D().osoby.find((o) => o.id === id);
const email = (id) => osoba(id).emails[0].value;

/* Prodaná zakázka převedená na „víc zákazníků po prodeji B“ (vítěz = řídící, org vítěze
 * zapsaná serverem). Úprava uložené zakázky přímo (server ji při prodeji zapsal sám). */
async function vzProdana({ orgVitez, stav = 'zapsano', zastupci = {}, podpis2 = '' }) {
  const P = await prodanaZakazka();
  const z = zakazka(P.soubor);
  const pv = OBJ.prodStav(z).v;
  z.vzRidici = { id: 'z2', pismeno: 'B', varianta: pv.id };
  z.dalsiZakaznici = [{ id: 'z1', pismeno: '', varianta: pv.id, hlavicka: { objednatel: 'Zákazník A' }, zastupci: {} }];
  pv.prodano.zakaznik = 'z2';
  z.zastupci = Object.assign({}, z.zastupci || {}, zastupci);
  if (podpis2) { pv.data.kryci = pv.data.kryci || { hodnoty: {} }; pv.data.kryci.hodnotyZakaznika = { z2: { objPodpis2Jmeno: podpis2 } }; }
  z.pdOrgVitez = { deal: String(P.deal.id), org: orgVitez, stav, kdy: new Date().toISOString(), kdo: 'Test' };
  zapisZakazku(P.soubor, z);
  const d = D().dealy.find((x) => x.id === P.deal.id);
  return { P, d };
}

/* ---------- A) přepis ---------- */
puvodniLog('\n===== A) přepis kontaktů na vítěze =====\n');
{
  const W = 5;   // organizace vítěze (osoby 5, 15, 25)
  const { P, d } = await vzProdana({ orgVitez: W, podpis2: osoba(15).name,
    zastupci: { smluvniJmeno: osoba(5).name, smluvniEmail: email(5), obchodniJmeno: 'Jiná Osoba', obchodniEmail: email(2),
      technickyJmeno: 'Neznámý', technickyEmail: 'nikdo.neni@priklad.cz' } });
  const puvodniOsoba = d.person_id;
  d.org_id = W;
  d.custom_fields[H('kontaktSmluvni')] = 1; d.custom_fields[H('kontaktObchodni')] = 11; d.custom_fields[H('kontaktTechnicky')] = 21;
  d.custom_fields[H('podpis2')] = 1;
  const rez = KV.pdKontaktyVitezRezim(zakazka(P.soubor), d, String(P.deal.id), G);
  test('A (příprava) režim přepisu aktivní, org vítěze', rez.aktivni === true && rez.org === W, rez);
  const pod = podklad(P.soubor);
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...pod }, cP);
  test('A náhled 200', n.status === 200, [n.status, n.chyba]);
  test('A Kontakt smluvní: přepíše vyplněné pole na osobu vítěze s důvodem', radek(n, 'kontaktSmluvni').posle === true
    && radek(n, 'kontaktSmluvni').hodnota === 5 && /vítěz/.test(radek(n, 'kontaktSmluvni').duvod), radek(n, 'kontaktSmluvni'));
  test('A Kontakt obchodní: e-mail osoby JINÉ organizace → vymaže se s větou', radek(n, 'kontaktObchodni').posle === true
    && radek(n, 'kontaktObchodni').hodnota === null && radek(n, 'kontaktObchodni').hodnotaText === '(vymaže se)'
    && radek(n, 'kontaktObchodni').duvod === DH.PD_DOHLEDANI_DUVODY.nenalezenaVitez, radek(n, 'kontaktObchodni'));
  test('A Kontakt technický: neexistující e-mail → vymaže se', radek(n, 'kontaktTechnicky').hodnota === null && radek(n, 'kontaktTechnicky').posle === true, radek(n, 'kontaktTechnicky'));
  /* Simulátor má u organizace vítěze tři osoby stejného jména → víc shod = nevybírat, vymazat (U4.1). */
  test('A Druhý podepisující: víc osob vítěze stejného jména → vyplněné pole se vymaže s větou', radek(n, 'podpis2').posle === true
    && radek(n, 'podpis2').hodnota === null && radek(n, 'podpis2').duvod === DH.PD_DOHLEDANI_DUVODY.viceVitez, radek(n, 'podpis2'));
  test('A kontaktní osoba dealu → smluvní kontakt vítěze', radek(n, 'osobaDealu').posle === true && radek(n, 'osobaDealu').hodnota === 5, radek(n, 'osobaDealu'));
  /* #849: osoba vítěze (technický, obchodní) v Pipedrive chybí → náhled nabídne založení osob vítěze (id řídícího z2). */
  test('A #849 náhled nabídne založit osoby vítěze (zakaznikZalozit = z2)', n.zakaznikZalozit === 'z2', n.zakaznikZalozit);
  const r = await prodej({ soubor: P.soubor, akce: 'zapis', ...pod, otisk: n.otisk }, cP);
  test('A zápis 200', r.status === 200 && r.stav === 'zapsano', r);
  test('A deal: smluvní = 5, obchodní a technický prázdné, Druhý podepisující prázdný, person_id 5',
    d.custom_fields[H('kontaktSmluvni')] === 5 && d.custom_fields[H('kontaktObchodni')] === null && d.custom_fields[H('kontaktTechnicky')] === null
    && d.custom_fields[H('podpis2')] === null && d.person_id === 5 && puvodniOsoba !== 5, [d.custom_fields[H('kontaktSmluvni')], d.custom_fields[H('kontaktObchodni')], d.person_id]);
  test('E protokol: jen názvy polí, žádný e-mail ani jméno osoby', !(zakazka(P.soubor).protokol || []).some((p) => /@|nikdo|Jiná Osoba/.test(p.co))
    && !(zakazka(P.soubor).protokol || []).some((p) => p.co.includes(osoba(5).name)));
}

/* ---------- A2) S1: prázdná / neplatná hodnota KL vítěze ---------- */
puvodniLog('\n===== A2) S1 prázdný a neplatný KL vítěze =====\n');
{
  const W = 4;
  const { P, d } = await vzProdana({ orgVitez: W,
    zastupci: { smluvniJmeno: osoba(4).name, smluvniEmail: email(4), obchodniJmeno: 'Jen Jméno', obchodniEmail: '',
      technickyJmeno: 'Špatný', technickyEmail: 'neni-to-email' } });
  d.org_id = W;
  d.custom_fields[H('kontaktObchodni')] = 11; d.custom_fields[H('kontaktTechnicky')] = 21; d.custom_fields[H('podpis2')] = 1;
  d.custom_fields[H('zmocnitel')] = null;
  const pod = podklad(P.soubor);
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...pod }, cP);
  const chybi = DH.PD_DOHLEDANI_DUVODY.chybiVitez;
  test('S1 Druhý podepisující prázdný u vítěze, v dealu osoba A → vymaže se s větou', radek(n, 'podpis2').posle === true
    && radek(n, 'podpis2').hodnota === null && radek(n, 'podpis2').duvod === chybi, radek(n, 'podpis2'));
  test('S1 Kontakt obchodní: jméno bez e-mailu → vymaže se s větou', radek(n, 'kontaktObchodni').posle === true
    && radek(n, 'kontaktObchodni').hodnota === null && radek(n, 'kontaktObchodni').duvod.includes(chybi), radek(n, 'kontaktObchodni'));
  test('S1 Kontakt technický: neplatný e-mail → vymaže se s větou', radek(n, 'kontaktTechnicky').posle === true
    && radek(n, 'kontaktTechnicky').hodnota === null && radek(n, 'kontaktTechnicky').duvod.includes(chybi), radek(n, 'kontaktTechnicky'));
  test('S1 prázdné pole dealu + prázdný KL vítěze (Zmocnitel) → nic', !radek(n, 'zmocnitel').posle);
  const r = await prodej({ soubor: P.soubor, akce: 'zapis', ...pod, otisk: n.otisk }, cP);
  test('S1 zápis: obchodní, technický a Druhý podepisující v dealu prázdné, smluvní = osoba vítěze', r.status === 200
    && d.custom_fields[H('kontaktObchodni')] === null && d.custom_fields[H('kontaktTechnicky')] === null && d.custom_fields[H('podpis2')] === null
    && d.custom_fields[H('kontaktSmluvni')] === 4, [r.status, d.custom_fields[H('kontaktObchodni')], d.custom_fields[H('podpis2')]]);
  /* S1 přímo nad dohledáním: „vymazat“ jen v režimu vítěze a jen u vyplněného pole dealu. */
  const defZm = POLE_DEALU.find((x) => x.klic === 'zmocnitel');
  const mapa = { mapa: { zmocnitel: H('zmocnitel') } };
  const bezVolani = () => { throw new Error('nemá se hledat'); };
  const prazdnyKl = { ock: { hodnoty: {} } };
  const v1 = await DH.pdDohledej(KV.pdKontaktyVitezDefinice([defZm], W), prazdnyKl, mapa, { custom_fields: {} }, bezVolani);
  test('S1 dohledání: režim vítěze, prázdné pole dealu i KL → žádný záznam (nic se nemaže)', !('zmocnitel' in v1.dohledano), v1.dohledano);
  const v2 = await DH.pdDohledej([defZm], prazdnyKl, mapa, { custom_fields: { [H('zmocnitel')]: 3 } }, bezVolani);
  test('S1 dohledání: mimo režim vítěze, vyplněné pole dealu, prázdný KL → žádný záznam', !('zmocnitel' in v2.dohledano), v2.dohledano);
  const v3 = await DH.pdDohledej(KV.pdKontaktyVitezDefinice([defZm], W), prazdnyKl, mapa, { custom_fields: { [H('zmocnitel')]: 3 } }, bezVolani);
  test('S1 dohledání: režim vítěze, vyplněné pole dealu, prázdný KL → vymazat s větou', v3.dohledano.zmocnitel && v3.dohledano.zmocnitel.vymazat === true, v3.dohledano);
}

/* ---------- B) smluvní kontakt vítěze chybí ---------- */
puvodniLog('\n===== B) osoba dealu se nemaže =====\n');
{
  const W = 6;
  const { P, d } = await vzProdana({ orgVitez: W, zastupci: { smluvniJmeno: 'Nikdo', smluvniEmail: 'nikdo.jiny@priklad.cz' } });
  d.org_id = W;
  const pred = d.person_id;
  const pod = podklad(P.soubor);
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...pod }, cP);
  test('B osoba dealu: ponechána s varováním (nemaže se)', radek(n, 'osobaDealu').stav === 'ponechano' && !radek(n, 'osobaDealu').posle
    && radek(n, 'osobaDealu').duvod === KV.PD_OSOBA_DEALU_PONECHANA, radek(n, 'osobaDealu'));
  const r = await prodej({ soubor: P.soubor, akce: 'zapis', ...pod, otisk: n.otisk }, cP);
  test('B zápis: person_id beze změny, Kontakt smluvní vymazán', r.status === 200 && d.person_id === pred && d.custom_fields[H('kontaktSmluvni')] == null, [r.status, d.person_id, pred]);
}

/* ---------- C) prodej řídícímu / jeden zákazník ---------- */
puvodniLog('\n===== C) bez přepisu =====\n');
{
  /* K73-N1: kontakty i osoba dealu patří organizaci vítěze (7, osoby 7 a 17) → nic se nepřepisuje. */
  const { P, d } = await vzProdana({ orgVitez: 7, stav: 'shoda', zastupci: { smluvniJmeno: 'X', smluvniEmail: email(17) } });
  d.org_id = 7; d.person_id = 17; d.custom_fields[H('kontaktSmluvni')] = 7;
  for (const k of ['kontaktObchodni', 'kontaktTechnicky', 'podpis2', 'zmocnitel']) d.custom_fields[H(k)] = null;
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...podklad(P.soubor) }, cP);
  test('C prodej řídícímu („shoda“, osoby vítěze): vyplněný kontakt se nepřepisuje, osoba dealu ani věta', !radek(n, 'kontaktSmluvni').posle
    && !(n.radky || []).some((x) => x.klic === 'osobaDealu' || x.klic === 'kontaktyVitez'), [radek(n, 'kontaktSmluvni')]);
  test('C #849 bez režimu přepisu se založení osob vítěze nenabízí', n.zakaznikZalozit === null, n.zakaznikZalozit);
  const J = await prodanaZakazka();
  const dj = D().dealy.find((x) => x.id === J.deal.id);
  test('C jeden zákazník: režim neplatí', KV.pdKontaktyVitezRezim(zakazka(J.soubor), dj, String(J.deal.id), G).aktivni === false);
}

/* ---------- D) organizace vítěze nezapsaná ---------- */
puvodniLog('\n===== D) organizace vítěze nezapsaná =====\n');
{
  const { P, d } = await vzProdana({ orgVitez: 0, stav: 'vice', zastupci: { smluvniJmeno: 'X', smluvniEmail: email(8) } });
  d.custom_fields[H('kontaktSmluvni')] = 1;
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...podklad(P.soubor) }, cP);
  test('D stav „vice“: kontakty beze změny a věta „organizace dealu ještě není vítěz“', !radek(n, 'kontaktSmluvni').posle
    && radek(n, 'kontaktyVitez').duvod === KV.PD_KONTAKTY_ORG_NENI_VITEZ, [radek(n, 'kontaktSmluvni'), radek(n, 'kontaktyVitez')]);
  const { P: P2, d: d2 } = await vzProdana({ orgVitez: 9, zastupci: { smluvniJmeno: 'X', smluvniEmail: email(9) } });
  d2.org_id = 3;   // deal mezitím přepojený jinam
  test('D „zapsano“, ale deal má jinou organizaci → režim neplatí, věta', (() => { const r = KV.pdKontaktyVitezRezim(zakazka(P2.soubor), d2, String(P2.deal.id), G);
    return r.aktivni === false && r.duvod === KV.PD_KONTAKTY_ORG_NENI_VITEZ; })());
}

/* ---------- F) K73-N1 (#858): „shoda“, ale kontakty dealu patří poraženému ---------- */
puvodniLog('\n===== F) shoda s kontakty jiné organizace (K73-N1) =====\n');
{
  const W = 8;   // vítěz = organizace dealu (osoby 8, 18, 28); kontakty dealu = osoby organizace 2 (poražený)
  const { P, d } = await vzProdana({ orgVitez: W, stav: 'shoda', zastupci: { smluvniJmeno: osoba(8).name, smluvniEmail: email(8) } });
  d.org_id = W; d.person_id = 2; d.custom_fields[H('kontaktSmluvni')] = 2; d.custom_fields[H('kontaktObchodni')] = 12;
  for (const k of ['kontaktTechnicky', 'podpis2', 'zmocnitel']) d.custom_fields[H(k)] = null;
  const rez = KV.pdKontaktyVitezRezim(zakazka(P.soubor), d, String(P.deal.id), G);
  test('F (příprava) „shoda“ → dotaz na ověření osob, zatím bez přepisu', rez.aktivni === false && rez.overit === true && rez.org === W, rez);
  const n = await prodej({ soubor: P.soubor, akce: 'nahled', ...podklad(P.soubor) }, cP);
  test('F náhled: Kontakt smluvní → osoba vítěze (přepis vyplněného pole)', radek(n, 'kontaktSmluvni').posle === true
    && radek(n, 'kontaktSmluvni').hodnota === 8, radek(n, 'kontaktSmluvni'));
  test('F náhled: Kontakt obchodní osoby poraženého, KL vítěze prázdný → vymaže se', radek(n, 'kontaktObchodni').posle === true
    && radek(n, 'kontaktObchodni').hodnota === null, radek(n, 'kontaktObchodni'));
  test('F náhled: kontaktní osoba dealu → smluvní kontakt vítěze', radek(n, 'osobaDealu').posle === true && radek(n, 'osobaDealu').hodnota === 8, radek(n, 'osobaDealu'));
  test('F náhled: věta „kontakty dealu patří jiné organizaci“', radek(n, 'kontaktyVitez').duvod === KV.PD_KONTAKTY_SHODA_CIZI, radek(n, 'kontaktyVitez'));
  const r = await prodej({ soubor: P.soubor, akce: 'zapis', ...podklad(P.soubor), otisk: n.otisk }, cP);
  test('F zápis: deal smluvní = 8, obchodní prázdný, person_id 8', r.status === 200 && d.custom_fields[H('kontaktSmluvni')] === 8
    && d.custom_fields[H('kontaktObchodni')] === null && d.person_id === 8, [r.status, r.chyba, d.custom_fields[H('kontaktSmluvni')], d.person_id]);
  /* Jen osoba dealu cizí (pole prázdná) → taky přepis. */
  const ids = KV.pdKontaktyVitezOsobyDealu({ person_id: 3, custom_fields: { a: 4, b: { value: 4 } } }, { kontaktSmluvni: 'a', podpis2: 'b' });
  test('F osoby k ověření: osoba dealu + pole kontaktů, bez duplicit', JSON.stringify(ids) === '[3,4]', ids);
  const jenOsoba = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 3, custom_fields: {} }, {}, async () => ({ org_id: 3 }));
  test('F jen osoba dealu jiné organizace → režim přepisu', jenOsoba.aktivni === true && jenOsoba.org === W, jenOsoba);
  const vse = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 18, custom_fields: {} }, {}, async () => ({ org_id: { value: W } }));
  test('F osoby vítěze → bez přepisu', vse.aktivni === false && !vse.duvod, vse);
  const smazana = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 99, custom_fields: {} }, {}, async () => null);
  test('F smazaná osoba (404) se nepočítá', smazana.aktivni === false, smazana);
  /* R3 (J. V. 3. 12. 2026): osoba bez organizace (org_id null / 0 / {value: 0}) se jako cizí nepočítá. */
  for (const [popis, org] of [['null', null], ['0', 0], ['{value: 0}', { value: 0 }], ['chybí', undefined]]) {
    const bez = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 5, custom_fields: {} }, {},
      async () => (org === undefined ? {} : { org_id: org }));
    test('R3 osoba dealu bez organizace (org_id ' + popis + ') → bez přepisu', bez.aktivni === false && !bez.duvod, bez);
  }
  const smes = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 5, custom_fields: { a: 6 } }, { kontaktSmluvni: 'a' },
    async (id) => (id === 5 ? { org_id: null } : { org_id: 3 }));
  test('R3 osoba bez organizace + osoba cizí organizace → přepis', smes.aktivni === true, smes);
  const chyba = await KV.pdKontaktyVitezShoda({ aktivni: false, org: W, overit: true }, { person_id: 3, custom_fields: {} }, {}, async () => { throw new Error('502'); });
  test('F chyba čtení osoby → beze změny s větou', chyba.aktivni === false && chyba.duvod === KV.PD_KONTAKTY_SHODA_NEOVERENO, chyba);
}

puvodniLog('\n' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) puvodniLog('POZOR: pokus o síť: ' + venku.join(', '));
process.exit(fail || venku.length ? 1 : 0);
