/* ============================================================
 * NAV-A (#835 krok A) — RUČNÍ NAVÁZÁNÍ ZAKÁZKY NA DEAL V PIPEDRIVE
 * (rozhodnutí J. V. 30. 11. 2026, návrh Fable NAVRH_NAVAZANI_DEALU.md, mez B284)
 *
 * Skutečné funkce netlify/functions nad PAMĚŤOVÝM úložištěm a SIMULÁTOREM
 * Pipedrive, síť zakázaná. Smyšlené kontakty …@priklad.cz.
 * Spouští se `node netlify/test_nav_a_navazani.mjs`.
 * Pojistka: bez akcí navazat-nahled / navazat (kód před NAV-A) selže 40+ testů
 * (400 „Chybí zakázka nebo akce“); „V pořádku“ vedoucím selže se starým #723.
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
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: 'nav-a' }, cA);
for (const [email, jmeno, role] of [['nav.obch@priklad.cz', 'Obch NAV', 'Obchodník'], ['nav.ved@priklad.cz', 'Ved NAV', 'Vedoucí'],
  ['nav.obch2@priklad.cz', 'Obch2 NAV', 'Obchodník']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cO = await login('nav.obch@priklad.cz', 'Heslo12345x');
const cV = await login('nav.ved@priklad.cz', 'Heslo12345x');

let n = 8350;
async function novaZakazka(nazev, upravit) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++); z.nazevAkce = 'TEST ' + nazev;
  z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  if (upravit) upravit(z);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cO)).json();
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

/* ============================================================ */
puvodniLog('\n===== ČISTÉ FUNKCE =====\n');
test('role: navázat smí administrátor a vedoucí, obchodník ne', pdVazbaSmiNavazat({ role: 'Administrátor' }) && pdVazbaSmiNavazat({ role: 'Vedoucí' })
  && !pdVazbaSmiNavazat({ role: 'Obchodník' }) && !pdVazbaSmiNavazat(null) && !pdVazbaSmiNavazat({ role: 'administrátor' }));
test('#723 po NAV-A: „V pořádku“ smí administrátor a vedoucí, obchodník ne', pdVazbaSmiPotvrdit({ role: 'Administrátor' })
  && pdVazbaSmiPotvrdit({ role: 'Vedoucí' }) && !pdVazbaSmiPotvrdit({ role: 'Obchodník' }));
test('pdVazbaNorm: zdroj „rucne“ projde, cizí hodnota ne', pdVazbaNorm({ deal: '5', stav: 'potvrzeno', zdroj: 'rucne' }).zdroj === 'rucne'
  && pdVazbaNorm({ deal: '5', stav: 'potvrzeno', zdroj: 'hacker' }).zdroj === undefined);
test('stav dealu: open OK, won jen admin, lost a smazaný ne', NAV.pdNavazaniKontrolaDealu({ status: 'open' }, { role: 'Vedoucí' }) === null
  && NAV.pdNavazaniKontrolaDealu({ status: 'won' }, { role: 'Administrátor' }) === null
  && NAV.pdNavazaniKontrolaDealu({ status: 'won' }, { role: 'Vedoucí' }).status === 403
  && NAV.pdNavazaniKontrolaDealu({ status: 'lost' }, { role: 'Administrátor' }).status === 409
  && NAV.pdNavazaniKontrolaDealu({ status: 'open', is_deleted: true }, { role: 'Administrátor' }).status === 409
  && NAV.pdNavazaniKontrolaDealu(null, { role: 'Administrátor' }).status === 404);
{
  const z = { soubor: 'x' };
  const zak = (pd, vz) => ({ pdDealId: pd, ...(vz ? { pdVazbaWebhook: vz } : {}) });
  const A = { role: 'Administrátor' };
  test('zakázka: bez dealu OK, týž deal bez vazby OK', NAV.pdNavazaniKontrolaZakazky(zak(''), '7', A) === null
    && NAV.pdNavazaniKontrolaZakazky(zak('7'), '7', A) === null && !!z);
  test('zakázka: jiný deal 409 jinyDeal', NAV.pdNavazaniKontrolaZakazky(zak('8'), '7', A).kod === 'jinyDeal');
  test('zakázka: vazba ceka na týž deal 409 ceka, potvrzená 409 uzNavazano',
    NAV.pdNavazaniKontrolaZakazky(zak('7', { deal: '7', stav: 'ceka' }), '7', A).kod === 'ceka'
    && NAV.pdNavazaniKontrolaZakazky(zak('7', { deal: '7', stav: 'potvrzeno' }), '7', A).kod === 'uzNavazano');
  test('zakázka: zrušená vazba nebrání', NAV.pdNavazaniKontrolaZakazky(zak('', { deal: '9', stav: 'zruseno' }), '7', A) === null);
  test('zakázka: obchodník 403, neplatné číslo dealu 400', NAV.pdNavazaniKontrolaZakazky(zak(''), '7', { role: 'Obchodník' }).status === 403
    && NAV.pdNavazaniKontrolaZakazky(zak(''), '07', A).status === 400 && NAV.pdNavazaniKontrolaZakazky(zak(''), '7a', A).status === 400);
  test('obsazeno: index u jiné zakázky s týmž dealem 409, u zakázky bez dealu ne, cizí odkaz 409, náš odkaz ne',
    NAV.pdNavazaniObsazeno({ deal: '7', soubor: 'a', indexSoubor: 'b', indexPdDeal: '7' }).kod === 'obsazeno'
    && NAV.pdNavazaniObsazeno({ deal: '7', soubor: 'a', indexSoubor: 'b', indexPdDeal: '' }) === null
    && NAV.pdNavazaniObsazeno({ deal: '7', soubor: 'a', odkazDealu: 'https://jinde/?zakazka=b', nasOdkaz: 'https://t/?zakazka=a' }).kod === 'obsazeno'
    && NAV.pdNavazaniObsazeno({ deal: '7', soubor: 'a', odkazDealu: 'https://t/?zakazka=a', nasOdkaz: 'https://t/?zakazka=a' }) === null);
  test('PATCH: odkaz jen když není náš, CN jen se zaškrtnutím a nesouladem',
    JSON.stringify(NAV.pdNavazaniPatch({ hashOdkaz: 'o', hashCn: 'c', odkazDealu: '', nasOdkaz: 'L', cnNove: 'N', prepisCn: true })) === '{"custom_fields":{"o":"L","c":"N"}}'
    && JSON.stringify(NAV.pdNavazaniPatch({ hashOdkaz: 'o', hashCn: 'c', odkazDealu: '', nasOdkaz: 'L', cnNove: 'N', prepisCn: false })) === '{"custom_fields":{"o":"L"}}'
    && NAV.pdNavazaniPatch({ hashOdkaz: 'o', hashCn: 'c', odkazDealu: 'L', nasOdkaz: 'L', cnNove: '', prepisCn: true }) === null
    && NAV.pdNavazaniPatch({ hashOdkaz: 'o', hashCn: 'c', odkazDealu: 'L', nasOdkaz: 'L', cnNove: 'N', prepisCn: 'ano' }) === null);
  const o1 = NAV.pdNavazaniOtisk({ deal: '7', updateTime: 't1', patchBezCn: { a: 1 }, patchSCn: null, razitko: 'r', odmitnuty: false });
  test('otisk: změna update_time / razítka / odmítnutí = jiný otisk', o1 !== NAV.pdNavazaniOtisk({ deal: '7', updateTime: 't2', patchBezCn: { a: 1 }, razitko: 'r' })
    && o1 !== NAV.pdNavazaniOtisk({ deal: '7', updateTime: 't1', patchBezCn: { a: 1 }, razitko: 'r2' })
    && o1 !== NAV.pdNavazaniOtisk({ deal: '7', updateTime: 't1', patchBezCn: { a: 1 }, razitko: 'r', odmitnuty: true })
    && /^[0-9a-f]{32}$/.test(o1));
}

/* ============================================================ */
puvodniLog('\n===== PRÁVA =====\n');
{
  const soubor = await novaZakazka('práva');
  const d = volnyDeal('open');
  let r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cO);
  test('obchodník (i autor zakázky) náhled 403', r.status === 403 && /administrátor nebo vedoucí obchodu/.test(r.chyba || ''), r);
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: '0'.repeat(32) }, cO);
  test('obchodník zápis 403', r.status === 403, r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, '');
  test('odhlášený 401', r.status === 401, r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  test('vedoucí náhled 200 s otiskem', r.status === 200 && /^[0-9a-f]{32}$/.test(r.otisk || ''), r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('administrátor náhled 200', r.status === 200, r);
  test('náhled nevrací e-maily ani osoby (jen název dealu a organizace)', !/@/.test(JSON.stringify(r)) && !('person_id' in (r.deal || {})), r);
  const w = volnyDeal('won');
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(w.id) }, cV);
  test('vyhraný deal: vedoucí 403', r.status === 403 && /vyhraný/.test(r.chyba || ''), r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(w.id) }, cA);
  test('vyhraný deal: administrátor náhled 200', r.status === 200 && r.deal.stav === 'won', r);
  const l = volnyDeal('lost');
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(l.id) }, cA);
  test('ztracený deal 409', r.status === 409 && /ztracený/.test(r.chyba || ''), r);
  const del = D().dealy.find((x) => x.status === 'deleted');
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(del.id) }, cA);
  test('smazaný deal 404 (simulátor jako API)', r.status === 404, r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: '99999999' }, cA);
  test('neexistující deal 404', r.status === 404, r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: '12 OR 1' }, cA);
  test('neplatné číslo dealu 400', r.status === 400, r);
  r = await vazba({ soubor: 'neni-takova', akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('neexistující zakázka 404', r.status === 404, r);
  test('náhledy nic nezapsaly (žádný PATCH, zakázka bez dealu)', !tela().length && !zakazka(soubor).pdDealId, tela());
}

/* ============================================================ */
puvodniLog('\n===== NAVÁZÁNÍ: JEN GET + JEDEN PATCH, VAZBA POTVRZENÁ =====\n');
let hotovo;
{
  const soubor = await novaZakazka('navázání');
  const d = volnyDeal('open');
  nastavCn(d, 'CN-CIZI-1');
  const hlavaPred = JSON.stringify((({ nazevAkce, adresa, objednatel, ico, kontakt }) => ({ nazevAkce, adresa, objednatel, ico, kontakt }))(zakazka(soubor)));
  const p0 = pozadavky().length;
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  test('náhled: CN nesedí → nově = číslo řídící varianty', n1.status === 200 && n1.cn.dnes === 'CN-CIZI-1' && !n1.cn.sedi
    && n1.cn.nove === G.variantaCisloDialog(zakazka(soubor), zakazka(soubor).varianty[0]), n1.cn);
  test('náhled: odkaz dnes prázdný, nově náš', n1.odkaz.dnes === 'prazdne' && n1.odkaz.nove === ODKAZ(soubor), n1.odkaz);
  test('náhled: zapisPovolen (simulátor), varování simulátoru', n1.zapisPovolen === true && (n1.varovani || []).some((x) => /SIMULÁTOR/.test(x)));
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: true }, cV);
  test('vedoucí navázal (200, zapsáno odkaz i CN)', r.status === 200 && r.zapsano.odkaz && r.zapsano.cn, r);
  const zapisy = pozadavky().slice(p0).filter((x) => !x.startsWith('GET '));
  test('simulátor: celý běh jen GET a jediný PATCH /api/v2/deals/N', zapisy.length === 1 && zapisy[0] === 'PATCH /api/v2/deals/' + d.id, zapisy);
  const telo = JSON.parse(tela().slice(t0)[0].telo);
  test('PATCH nese jen odkaz a CN (nic dalšího)', JSON.stringify(Object.keys(telo)) === '["custom_fields"]'
    && JSON.stringify(Object.keys(telo.custom_fields).sort()) === JSON.stringify([HASH_CN, HASH_ODKAZ].sort())
    && telo.custom_fields[HASH_ODKAZ] === ODKAZ(soubor) && telo.custom_fields[HASH_CN] === n1.cn.nove, telo);
  const z = zakazka(soubor);
  test('zakázka: pdDealId a vazba potvrzená ze zdroje „rucne“', z.pdDealId === String(d.id) && z.pdVazbaWebhook.stav === 'potvrzeno'
    && z.pdVazbaWebhook.zdroj === 'rucne' && z.pdVazbaWebhook.deal === String(d.id), z.pdVazbaWebhook);
  test('zakázka: hlavička z dealu NEdoplněná', JSON.stringify((({ nazevAkce, adresa, objednatel, ico, kontakt }) => ({ nazevAkce, adresa, objednatel, ico, kontakt }))(z)) === hlavaPred);
  const prot = (z.protokol || []).map((x) => x.co).join(' | ');
  test('protokol: „ručně navázal“, CN dnes → nově, bez e-mailů', /ručně navázal na deal/.test(prot) && /CN-CIZI-1 → /.test(prot) && !/@/.test(prot), prot);
  test('rejstřík webhooku: deal → tato zakázka', JSON.parse(pamet.get('pd_webhook/deal:' + d.id) || '{}').soubor === soubor);
  const ov = await pdDealPatriZakazce(z, String(d.id), {}, G);
  test('po navázání deal patří zakázce (odeslání / prodej pustí, zdroj vazba)', ov.ok && ov.zdroj === 'vazba', ov);
  const r2 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  test('opakované navázání téhož dealu 409 uzNavazano', r2.status === 409 && r2.kod === 'uzNavazano', r2);
  hotovo = { soubor, deal: d };
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== CN: SEDÍ / BEZ PŘEPISU / NEEXISTUJÍCÍ VARIANTA =====\n');
{
  const soubor = await novaZakazka('cn sedí');
  const d = volnyDeal('open');
  const cislo = zakazka(soubor).cislo;
  nastavCn(d, cislo);
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('CN sedí → nic k přepisu', n1.status === 200 && n1.cn.sedi && n1.cn.nove === '', n1.cn);
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: true }, cA);
  const telo = JSON.parse(tela().slice(t0)[0].telo);
  test('… PATCH jen odkaz (CN se nemění ani se zaškrtnutím)', r.status === 200 && !r.zapsano.cn
    && JSON.stringify(Object.keys(telo.custom_fields)) === JSON.stringify([HASH_ODKAZ]), telo);
}
{
  const soubor = await novaZakazka('cn bez přepisu');
  const d = volnyDeal('open');
  nastavCn(d, 'CN-JINE-2');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  const t0 = tela().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  const telo = JSON.parse(tela().slice(t0)[0].telo);
  test('nesoulad bez zaškrtnutí: navázání projde, CN v dealu zůstane', r.status === 200 && !r.zapsano.cn
    && !(HASH_CN in telo.custom_fields) && d.custom_fields[HASH_CN] === 'CN-JINE-2', telo);
  const prot = (zakazka(soubor).protokol || []).map((x) => x.co).join(' | ');
  test('… protokol: CN ponecháno', /ponecháno/.test(prot), prot);
}
{
  const soubor = await novaZakazka('cn varianta .7');
  const d = volnyDeal('open');
  nastavCn(d, zakazka(soubor).cislo + '.7');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('CN „….7“ bez varianty .7 = nesoulad (pravidlo PD3), varování', n1.status === 200 && !n1.cn.sedi && n1.cn.chybi === 7
    && n1.cn.nove && (n1.varovani || []).some((x) => /variantu \.7/.test(x)), n1);
}
{
  const soubor = await novaZakazka('cn prázdné');
  const d = volnyDeal('open');
  nastavCn(d, null);
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('prázdné CN v dealu → nabídne číslo řídící varianty', n1.status === 200 && n1.cn.dnes === '' && !!n1.cn.nove, n1.cn);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== OBSAZENÝ DEAL A ZAKÁZKA =====\n');
{
  /* Deal z části výše už má kalkulaci (rejstřík) — jiná zakázka ho nenaváže. */
  const soubor = await novaZakazka('obsazený deal');
  let r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(hotovo.deal.id) }, cA);
  test('deal s jinou (ne prázdnou) kalkulací (rejstřík + odkaz) 409 obsazeno s důvodem, proč ji nejde odpojit (NAV-C)', r.status === 409
    && r.kod === 'obsazeno' && /nejde odpojit: nezaložil ji webhook/.test(r.chyba || ''), r);
  const d = volnyDeal('open');
  d.custom_fields[HASH_ODKAZ] = 'https://jinde.example/?zakazka=cizi';
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('deal s cizím odkazem na kalkulaci 409 obsazeno', r.status === 409 && r.kod === 'obsazeno', r);
  /* Zakázka s jiným dealem (Controlling) a zakázka s živou vazbou. */
  /* MD5 #866: deal 1005 tu už drží jiná kalkulace (rejstřík) — druhou k němu uložení
   * odmítne (409 dealObsazeny); jiný deal zakázky je proto volný deal. */
  const d1 = volnyDeal('open');
  const s2 = await novaZakazka('jiný deal', (z) => { z.pdDealId = String(d1.id); });
  const d2 = volnyDeal('open');
  r = await vazba({ soubor: s2, akce: 'navazat-nahled', deal: String(d2.id) }, cA);
  test('zakázka s jiným dealem → náhled přepojení (NAV-B krok B)', r.status === 200 && r.typ === 'prepojeni' && r.stary.id === d1.id, r);
  r = await vazba({ soubor: hotovo.soubor, akce: 'navazat-nahled', deal: String(d2.id) }, cA);
  test('zakázka s živou vazbou na jiný deal → náhled přepojení, náš odkaz ve starém dealu se smaže', r.status === 200 && r.typ === 'prepojeni'
    && r.stary.id === hotovo.deal.id && r.stary.odkaz === 'nas' && r.stary.nove === 'smazat', r);
  /* Zakázka s pdDealId = týž deal bez vazby (zadal obchodník) jde navázat. */
  const d3 = volnyDeal('open');
  const s3 = await novaZakazka('týž deal z Controllingu', (z) => { z.pdDealId = String(d3.id); });
  r = await vazba({ soubor: s3, akce: 'navazat-nahled', deal: String(d3.id) }, cA);
  test('zakázka s pdDealId = týž deal bez vazby → náhled 200', r.status === 200, r);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== SOUBĚH (OTISK) =====\n');
{
  const soubor = await novaZakazka('souběh deal');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  d.update_time = '2026-11-30T12:00:01Z';   // někdo deal v Pipedrive mezitím upravil
  const t0 = tela().length;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: true }, cA);
  test('deal změněný mezi náhledem a potvrzením 409 zmeneno, nic do Pipedrive ani zakázky', r.status === 409 && r.kod === 'zmeneno'
    && tela().length === t0 && !zakazka(soubor).pdDealId, r);
  const n2 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  /* Uložení zakázky mezi kroky (jiné razítko). */
  const g = zakazka(soubor); const a = kopie(g); a.nazevAkce = 'TEST souběh — upraveno';
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cO)).json();
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n2.otisk, prepisCn: true }, cA);
  test('zakázka uložená mezi kroky 409 zmeneno', u.ok && r.status === 409 && r.kod === 'zmeneno' && tela().length === t0, r);
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: 'zzz', prepisCn: true }, cA);
  test('bez platného otisku 400', r.status === 400, r);
}
{
  /* Dva správci navazují týž deal na dvě zakázky — druhý dostane 409. */
  const s1 = await novaZakazka('souběh A'), s2 = await novaZakazka('souběh B');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor: s1, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  const n2 = await vazba({ soubor: s2, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  const [r1, r2] = await Promise.all([
    vazba({ soubor: s1, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA),
    vazba({ soubor: s2, akce: 'navazat', deal: String(d.id), otisk: n2.otisk, prepisCn: false }, cV)]);
  test('souběh dvou zakázek na týž deal: jedna 200, druhá 409', [r1.status, r2.status].sort().join() === '200,409', [r1, r2]);
  test('… deal má odkaz právě na vítěze, vítěz má vazbu, druhá ne', d.custom_fields[HASH_ODKAZ] === ODKAZ(r1.status === 200 ? s1 : s2)
    && !!zakazka(r1.status === 200 ? s1 : s2).pdDealId && !zakazka(r1.status === 200 ? s2 : s1).pdDealId);
}
{
  /* Webhook mezi náhledem a potvrzením naváže zakázku na deal (vazba „ceka“). */
  const soubor = await novaZakazka('souběh webhook');
  const d = volnyDeal('open');
  nastavCn(d, zakazka(soubor).cislo);
  realizace(d);
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  const w = await (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: d.id }) }))).json();
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  test('webhook mezi kroky: potvrzení 409 (vazba čeká na „V pořádku“), nic navíc', w.ok && r.status === 409 && r.kod === 'ceka'
    && zakazka(soubor).pdVazbaWebhook.stav === 'ceka', [w.akce, r]);
  /* #723 po NAV-A: vedoucí vazbu z webhooku potvrdí. */
  const p = await vazba({ soubor, akce: 'potvrdit' }, cV);
  test('#723: vedoucí „V pořádku“ 200 → potvrzeno', p.status === 200 && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno', p);
}
{
  /* Webhook na ručně navázaný deal vazbu nezmění na „ceka“ a zdroj nechá. */
  nastavCn(hotovo.deal, zakazka(hotovo.soubor).cislo);
  realizace(hotovo.deal);
  const w = await (await webhook(new Request('https://testweb.example/api/pd/webhook', { method: 'POST',
    headers: { 'content-type': 'application/json', 'x-kalkulator-klic': KLIC }, body: JSON.stringify({ dealId: hotovo.deal.id }) }))).json();
  const v = zakazka(hotovo.soubor).pdVazbaWebhook;
  test('P7: webhook na ručně navázaný deal najde zakázku (rejstřík), jen aktualizuje; vazba potvrzená se zdrojem „rucne“', w.ok && w.soubor === hotovo.soubor
    && w.akce === 'aktualizovano'
    && v.stav === 'potvrzeno' && v.zdroj === 'rucne', [w.chyba, v]);
}

/* ============================================================ */
stropReset();
puvodniLog('\n===== ODMÍTNUTÝ DEAL, PODVRH ZDROJE, STROP, VYPNUTÝ ZÁPIS =====\n');
{
  const d = volnyDeal('open');
  const soubor = await novaZakazka('odmítnutý', (z) => { z.pdDealyOdmitnute = [String(d.id)]; });
  /* pdDealyOdmitnute píše jen server — podstrčit do uložené verze přímo. */
  const g = zakazka(soubor); g.pdDealyOdmitnute = [String(d.id)];
  g.pdVazbaWebhook = { deal: String(d.id), kdy: '2026-11-29T08:00:00.000Z', cislo: 'CN-X', strana: 'ock', stav: 'zruseno', ares: '', doplneno: [] };
  pamet.set('zakazky/z/' + soubor, JSON.stringify(g));
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('odmítnutý deal: náhled 200 s příznakem odmitnuty', n1.status === 200 && n1.odmitnuty === true, n1);
  let r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  test('… bez „přesto navázat“ 409 odmitnuty, nic se nezapsalo', r.status === 409 && r.kod === 'odmitnuty' && !zakazka(soubor).pdDealId, r);
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false, odmitnutyPresto: true }, cA);
  test('… s „přesto navázat“ 200 a deal z odmítnutých vypadne', r.status === 200 && !(zakazka(soubor).pdDealyOdmitnute || []).includes(String(d.id)), r);
  const ov = await pdDealPatriZakazce(zakazka(soubor), String(d.id), {}, G);
  test('P3: zrušená vazba nahrazena potvrzenou — ověření zápisu (odeslání / prodej) projde', ov.ok && ov.zdroj === 'vazba'
    && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno', ov);
}
{
  /* Klient si vazbu „rucne“ / potvrzenou běžným uložením nepodstrčí. */
  const soubor = await novaZakazka('podvrh');
  const d = volnyDeal('open');
  const g = zakazka(soubor); const a = kopie(g);
  a.pdDealId = String(d.id);
  a.pdVazbaWebhook = { deal: String(d.id), stav: 'potvrzeno', zdroj: 'rucne', kdy: new Date().toISOString() };
  const u = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: a, ocekavaneRazitko: g.uloRazitko }, cO)).json();
  const z = zakazka(soubor);
  test('uložení z prohlížeče vazbu „rucne“ nepodstrčí (pole píše jen server)', u.ok && !z.pdVazbaWebhook, z.pdVazbaWebhook);
  const ov = await pdDealPatriZakazce(z, String(d.id), {}, G);
  test('… a zápis do dealu taková zakázka nedoloží', !ov.ok);
}
{
  /* Vypnutý zápis: skutečný Pipedrive (token) bez PIPEDRIVE_ZAPIS → 503, do sítě nic. */
  const soubor = await novaZakazka('zápis vypnutý');
  delete process.env.PIPEDRIVE_SIMULATOR;
  process.env.PIPEDRIVE_TOKEN = 'testovaci-token-nikam-nejde';
  process.env.PIPEDRIVE_DOMENA = 'zkusebni';
  const v0 = venku.length;
  const r = await vazba({ soubor, akce: 'navazat', deal: '1001', otisk: 'a'.repeat(32), prepisCn: true }, cA);
  test('PIPEDRIVE_ZAPIS vypnutý: navázání 503, do sítě nic, zakázka beze změny', r.status === 503 && /vypnutý/.test(r.chyba || '')
    && venku.length === v0 && !zakazka(soubor).pdDealId, r);
  delete process.env.PIPEDRIVE_TOKEN; delete process.env.PIPEDRIVE_DOMENA;
  process.env.PIPEDRIVE_SIMULATOR = '1';
}
stropReset();
{
  /* Chyba Pipedrive při PATCH → nic se do zakázky nezapsalo (vazba bez odkazu nevznikne). */
  const soubor = await novaZakazka('chyba PATCH');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  SIM.pdSimNastav({ poPozadavku: (p) => { if (p.startsWith('PATCH')) SIM.pdSimNastav({ scenar: 'vypadek' }); } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  SIM.pdSimNastav({ poPozadavku: null, scenar: '' });
  test('chyba PATCH: 502, zakázka bez vazby, rejstřík bez dealu', r.status === 502 && !zakazka(soubor).pdDealId
    && !pamet.has('pd_webhook/deal:' + d.id), r);
}
stropReset();
{
  /* Strop na deal: 10 potvrzení za hodinu (čerpají i neúspěšná). */
  const soubor = await novaZakazka('strop');
  const d = volnyDeal('open');
  let posledni;
  for (let i = 0; i < NAV.PD_NAVAZANI_STROP_DEAL + 1; i++)
    posledni = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: 'b'.repeat(32), prepisCn: false }, cA);
  test('strop pokusů na deal → 429', posledni.status === 429, posledni);
  stropReset();
  for (let i = 0; i < 21; i++) posledni = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  test('strop náhledů na uživatele (20/h) → 429', posledni.status === 429 && /příliš často/.test(posledni.chyba || ''), posledni);
}

stropReset();
puvodniLog('\n===== P2 / P5 / P6 / P7 / P9 (revize Fable) =====\n');
{
  /* P2: PATCH proběhl, zápis zakázky spadl → jasná hláška; opakování bez druhého PATCH. */
  const soubor = await novaZakazka('P2 pád po PATCH');
  const d = volnyDeal('open');
  nastavCn(d, 'CN-P2-CIZI');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  selzeZapis = 'zakazky/z/' + soubor;
  const t0 = tela().length;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: true }, cA);
  selzeZapis = '';
  test('P2: pád zápisu zakázky po PATCH → 500 vazbaNeulozena „odkaz zapsán … opakujte“', r.status === 500 && r.kod === 'vazbaNeulozena'
    && /je zapsaný/.test(r.chyba || '') && /opakujte/.test(r.chyba || '') && tela().length === t0 + 1 && !zakazka(soubor).pdDealId, r);
  const n2 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('P2: nový náhled — deal není „obsazený“ (odkaz míří sem), CN už sedí', n2.status === 200 && n2.odkaz.dnes === 'nas' && n2.cn.sedi, n2);
  const p0 = pozadavky().length;
  r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n2.otisk, prepisCn: true }, cA);
  const zapisy = pozadavky().slice(p0).filter((x) => !x.startsWith('GET '));
  test('P2: opakování 200, do Pipedrive podruhé nic, vazba a protokol dopsané', r.status === 200 && zapisy.length === 0
    && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno' && /odkaz už v dealu byl/.test(zakazka(soubor).protokol.map((x) => x.co).join(' ')), [r, zapisy]);
}
{
  /* P6: automatizace vrátí CN po PATCH → varování v odpovědi a v protokolu, vazba platí. */
  const soubor = await novaZakazka('P6 automatizace');
  const d = volnyDeal('open');
  nastavCn(d, 'CN-P6-CIZI');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  let poPatch = false;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (q === 'PATCH /api/v2/deals/' + d.id) poPatch = true;
    else if (poPatch && q === 'GET /api/v2/deals/' + d.id) nastavCn(d, 'CN-VRACENO-AUTOMATIZACI');
  } });
  const p0 = pozadavky().length;
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: true }, cA);
  SIM.pdSimNastav({ poPozadavku: null });
  const po = pozadavky().slice(p0);
  test('P6: kontrolní čtení po PATCH (GET po PATCH), pořád jediný zápis', po.filter((x) => !x.startsWith('GET ')).length === 1
    && po.lastIndexOf('GET /api/v2/deals/' + d.id) > po.indexOf('PATCH /api/v2/deals/' + d.id), po);
  test('P6: vrácené CN → varování v odpovědi i protokolu, vazba potvrzená', r.status === 200 && (r.varovani || []).some((x) => /automatizace/.test(x))
    && /automatizace/.test(zakazka(soubor).protokol.map((x) => x.co).join(' ')) && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno', r);
}
{
  /* P7: „Zrušit vazbu“ u ručně navázané zakázky jako u webhookové. */
  const soubor = await novaZakazka('P7 zrušení');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  const r = await vazba({ soubor, akce: 'zrusit' }, cA);
  const z = zakazka(soubor);
  test('P7: zrušení ruční vazby — odkaz z dealu pryč, deal do odmítnutých, rejstřík webhooku smazán', r.status === 200 && r.odkazVDealu === 'smazano'
    && !d.custom_fields[HASH_ODKAZ] && (z.pdDealyOdmitnute || []).includes(String(d.id)) && !z.pdDealId && !pamet.has('pd_webhook/deal:' + d.id), r);
}
{
  /* P5: navrhované číslo — jen PROJ = číslo PROJ; víc zákazníků = bez písmene; odeslaná = číslo z papíru. */
  const zp = { jenProj: true, cislo: '2026 - OPR - CN - 1', projHlavicka: { cislo: '2026 - OVP - CN - 77' }, varianty: [{ id: 'v1', ridici: true, data: {} }] };
  test('P5: zakázka jen PROJ → číslo PROJ', NAV.pdNavazaniCisloRidici(zp) === '2026 - OVP - CN - 77', NAV.pdNavazaniCisloRidici(zp));
  const stub = { ridiciVarianta: (z) => z.varianty[0], vzRezim: () => true, zakazkaCisloVedouci: () => 'CN-500', variantaPriponaVZakazce: () => 2,
    variantaCisloDialog: () => 'CN-500.2-B' };
  const zv = { varianty: [{ id: 'v2', ridici: true, zamek: { zamceno: true } }] };
  test('P5: víc zákazníků → číslo řídícího bez písmene (CN-500.2)', NAV.pdNavazaniCisloRidici(zv, stub) === 'CN-500.2', NAV.pdNavazaniCisloRidici(zv, stub));
  test('P5: jeden zákazník, odeslaná řídící → číslo z papíru', NAV.pdNavazaniCisloRidici(zv, { ...stub, vzRezim: () => false, variantaCisloDialog: () => 'CN-500.2' }) === 'CN-500.2');
  test('P5: neodeslaná → základ vedoucí strany + přípona', NAV.pdNavazaniCisloRidici({ varianty: [{ id: 'v1' }] }, { ...stub, vzRezim: () => false }) === 'CN-500.2');
  test('P6 funkce: sedí → prázdné, jiné CN → varování, nečitelný deal → varování',
    NAV.pdNavazaniKontrolaPoZapisu({ custom_fields: { o: 'L', c: 'N' } }, 'o', 'c', 'L', 'N') === ''
    && /číslo nabídky/.test(NAV.pdNavazaniKontrolaPoZapisu({ custom_fields: { o: 'L', c: 'X' } }, 'o', 'c', 'L', 'N'))
    && /nepodařilo/.test(NAV.pdNavazaniKontrolaPoZapisu(null, 'o', 'c', 'L', 'N')));
}
{
  /* P9: strop náhledů na deal (30/h) přes víc uživatelů. */
  stropReset();
  const soubor = await novaZakazka('P9 strop dealu');
  const d = volnyDeal('open');
  let r;
  for (let i = 0; i < 20; i++) r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  for (let i = 0; i < 11; i++) r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cV);
  test('P9: strop náhledů jednoho dealu (30/h, víc uživatelů) → 429', r.status === 429 && /tohoto dealu/.test(r.chyba || ''), r);
}

stropReset();
{
  /* S1 (revize Fable): uložení zakázky z jiné instance funkce mezi PATCH a zápisem
   * vazby (autosave obchodníka) — zůstane uložení i vazba. */
  const soubor = await novaZakazka('S1 autosave');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  /* NAV-B P1: kontrolní čtení dealu jde až po zápisu vazby — cizí uložení se
   * vkládá hned za PATCH (mezi PATCH a zápis vazby). */
  let poPatch = true;
  SIM.pdSimNastav({ poPozadavku: (q) => {
    if (poPatch && q === 'PATCH /api/v2/deals/' + d.id) {
      poPatch = false;
      const g = zakazka(soubor); g.nazevAkce = 'TEST S1 — uloženo jinde'; g.uloRazitko = 'cizi-razitko-s1';
      pamet.set('zakazky/z/' + soubor, JSON.stringify(g));   // jiná instance: zápis mimo náš výhradní úsek
    }
  } });
  const r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  SIM.pdSimNastav({ poPozadavku: null });
  const z = zakazka(soubor);
  test('S1: uložení vložené mezi PATCH a zápis vazby zůstane a vazba je zapsaná', r.status === 200 && z.nazevAkce === 'TEST S1 — uloženo jinde'
    && z.pdDealId === String(d.id) && z.pdVazbaWebhook.stav === 'potvrzeno' && z.uloRazitko !== 'cizi-razitko-s1', [r, z.nazevAkce]);
}
{
  /* N1: pád zápisu rejstříku deal → soubor = úspěch s varováním; další pokus ho doplní. */
  const soubor = await novaZakazka('N1 rejstřík');
  const d = volnyDeal('open');
  const n1 = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  selzeZapis = 'pd_webhook/deal:' + d.id;
  let r = await vazba({ soubor, akce: 'navazat', deal: String(d.id), otisk: n1.otisk, prepisCn: false }, cA);
  selzeZapis = '';
  test('N1: pád rejstříku → 200 s varováním, vazba zapsaná, rejstřík chybí', r.status === 200 && (r.varovani || []).some((x) => /Rejstřík/.test(x))
    && zakazka(soubor).pdVazbaWebhook.stav === 'potvrzeno' && !pamet.has('pd_webhook/deal:' + d.id), r);
  r = await vazba({ soubor, akce: 'navazat-nahled', deal: String(d.id) }, cA);
  test('N1: opakování „už navázáno“ rejstřík doplní', r.status === 409 && r.kod === 'uzNavazano' && /doplněn/.test(r.chyba || '')
    && JSON.parse(pamet.get('pd_webhook/deal:' + d.id) || '{}').soubor === soubor, r);
}

test('test nesáhl na síť', venku.length === 0, venku);
puvodniLog('\nNAV-A navázání: ' + ok + ' OK, ' + fail + ' FAIL' + (fail ? '\n  ' + selhalo.join('\n  ') : ''));
process.exit(fail ? 1 : 0);
