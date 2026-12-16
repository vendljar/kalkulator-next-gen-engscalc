/* #885 KO885 (J. V. 9. 12. 2026, mez B288 doplněk) — KONTAKTY ZÁKAZNÍKA DEALU DO PIPEDRIVE.
 *
 * POST /api/pd/zakaznik { soubor, zakaznik: 'z1', varianta, akce, otisk, volby } (režim „ridici“):
 *  1) náhled (jeden zákazník, vypínač Víc zákazníků VYP): kontakt nový → „založí se“ + účastník,
 *     smluvní u organizace dealu → nalezena + pole doplní, obchodní se stejným JMÉNEM u organizace
 *     → „možná už je“ (kandidát), technický u jiné organizace → jen po výslovné volbě (#908); nic se nepíše
 *  2) volby proti náhledu: bez volby u „možná“ 409, hlavní osoba bez telefonu 409, tvar 400
 *  3) zápis: osoba pod organizací dealu (vlastník dealu), účastníci (i původní hlavní osoba),
 *     PATCH dealu person_id + prázdná pole kontaktů; stav bez e-mailů, protokol
 *  4) opakování: vše už je, nic k zápisu
 *  5) pole vyplněné jinou osobou: bez zaškrtnutí beze změny, se zaškrtnutím přepíše
 *  6) vyhraný deal: hlavní osobu ani pole neměnit (409 volby), jen založit + účastník, bez PATCH
 *  7) deal bez organizace / jiné IČO organizace / víc osob stejného jména / chyba čtení účastníků
 *  8) cizí obchodník 403, bez otisku 400, starý otisk 409
 *  9) #908 (J. V. 16. 12.): osoba JINÉ organizace / bez organizace bez volby u řádku nic
 *     (ani účastník, ani pole, ani hlavní osoba); hlavní / přepis bez volby 409; volba
 *     u řádku, který není „mimo organizaci“, 409; s volbou účastník, pole i hlavní osoba
 * Jen simulátor Pipedrive; síť je zakázaná.
 * Pojistka: před #885 (pd_zakaznik bez režimu „ridici“) náhled pro z1 u zakázky s jedním
 * zákazníkem vrátí 409 „jeden zákazník“ a padá bod 1; se zakomentovaným voláním
 * pdKoZapisDeal v lib/pd_zakaznik.mjs padá bod 3 (účastníci, PATCH).
 * Pojistka #908: před opravou (osoba jiné organizace se brala jako použitelná bez volby)
 * padá 13 bodů v částech 1, 3 a 9 (příznak cizi, účastník, pole, hlavní osoba, volba cizi).
 * Spuštění: node netlify/test_885_kontakty.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_ZAPIS',
  'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
process.env.PIPEDRIVE_WEBHOOK_KLIC = 'kng-test-webhook-klic-885-0123456789abcdefghijklmn';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (url) => { throw new Error('síť je v testu zakázaná: ' + url); };

const R = new URL('..', import.meta.url).pathname;
const { default: prihlaseni } = await import(R + 'netlify/functions/prihlaseni.mjs');
const { default: program } = await import(R + 'netlify/functions/program.mjs');
const { default: uzivatele } = await import(R + 'netlify/functions/uzivatele.mjs');
const { default: funkce } = await import(R + 'netlify/functions/funkce.mjs');
const { default: zakFn } = await import(R + 'netlify/functions/pd_zakaznik.mjs');
const { ADMIN_EMAIL } = await import(R + 'netlify/lib/sdilene.mjs');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
await jadro();
await import(R + 'netlify/lib/jadro_pd.cjs');
const SIM = await import(R + 'netlify/lib/pipedrive_simulator.mjs');
const KO = await import(R + 'netlify/lib/pd_kontakty_ridici.mjs');
const { pdHashZNazvu } = await import(R + 'netlify/lib/pd_mapa.mjs');
const { createRequire } = await import('node:module');
const require = createRequire(R + 'netlify/x.mjs');
const zk = require(R + 'src/zakazka.js');
const ZC = require(R + 'src/zkusebni_cenik.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 900)); } };
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const postJ = async (fn, url, telo, cookie) => { const r = await post(fn, url, telo, cookie); let j = {}; try { j = await r.json(); } catch (e) { j = {}; } return { status: r.status, ...j }; };
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zapis = (soubor, z) => pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
const D = () => SIM.pdSimStav().data;
const poz = () => SIM.pdSimStav().pozadavky;
const tela = () => SIM.pdSimStav().tela;
const pole = (n) => D().pole.deal.find(p => p.field_name === n).field_code;
const BZ_ODKAZ = pole('Odkaz na kalkulaci');
const F_SML = pole('Kontakt – ve věcech smluvních'), F_OBC = pole('Kontakt – ve věcech obchodních'), F_TEC = pole('Kontakt – ve věcech technických');
const HASH_IC = pdHashZNazvu('IČ');

const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()), cenikProj: ZC.zkusebniCenikProj(), poznamka: '#885' }, cA);
for (const [e, j] of [['obch.autor885@priklad.cz', 'Autor Test'], ['obch.cizi885@priklad.cz', 'Cizí Test']])
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: e, jmeno: j, role: 'Obchodník', heslo: 'Heslo12345x' }, cA);
const cAutor = await login('obch.autor885@priklad.cz', 'Heslo12345x');
const cCizi = await login('obch.cizi885@priklad.cz', 'Heslo12345x');
test('příprava: přihlášení', !!(cA && cAutor && cCizi));
await post(funkce, 'http://x/api/funkce', { viceZakazniku: false }, cA);

function icoS(z7) { let s = 0; for (let i = 0; i < 7; i++) s += (+z7[i]) * (8 - i); const z = s % 11; return z7 + String(z === 0 ? 1 : (z === 1 ? 0 : 11 - z)); }
let n = 0;
function org(ico, nazev) {
  const o = { id: 6800 + (++n), name: nazev, owner_id: 1, address: { value: 'Smyšlená ' + n }, custom_fields: ico ? { [HASH_IC]: Number(ico) } : {} };
  D().organizace.push(o); return o;
}
function osobaNova(jmeno, email, tel, orgId) {
  const o = { id: 6900 + (++n), name: jmeno, first_name: '', last_name: '', org_id: orgId || null, owner_id: 1,
    emails: email ? [{ value: email, primary: true, label: 'work' }] : [], phones: tel ? [{ value: tel, primary: true, label: 'work' }] : [], active_flag: true };
  D().osoby.push(o); return o;
}
const pouzite = new Set();
function dealPro(o, hlavni, status = 'open') {
  const d = D().dealy.find((x) => x.status === 'open' && x.id > 1100 && !pouzite.has(x.id));
  pouzite.add(d.id);
  d.org_id = o ? o.id : null; d.person_id = hlavni ? hlavni.id : null; d.status = status;
  for (const f of [F_SML, F_OBC, F_TEC]) delete d.custom_fields[f];
  return d;
}
let cisloN = 9800, sN = 0;
function zakazkaJedna(deal, { ico = '', kontakt = '', hodnoty = {}, zastupci = {}, autor = 'obch.autor885@priklad.cz' } = {}) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (cisloN++); z.nazevAkce = 'Akce #885';
  z.objednatel = 'Zákazník dealu s.r.o. (smyšlené)'; z.ico = ico; z.kontakt = kontakt; z.autor = autor; z.pdDealId = String(deal.id);
  z.zastupci = Object.assign({}, z.zastupci || {}, zastupci);
  z.varianty[0].data.kryci = { hodnoty: Object.assign({}, hodnoty) };
  const soubor = 'zk885_' + (++sN) + '.json';
  deal.custom_fields[BZ_ODKAZ] = 'http://x/?zakazka=' + encodeURIComponent(soubor);
  zapis(soubor, z);
  return soubor;
}
const ko = (soubor, akce, cookie, navic) => postJ(zakFn, 'http://x/api/pd/zakaznik', { soubor, zakaznik: 'z1', akce, ...(navic || {}) }, cookie);
const radek = (x, role) => (x.osoby || []).find((o) => o.role === role) || {};
const zapisy = (od) => poz().slice(od).filter((p) => !p.startsWith('GET'));

/* ---------- 1) náhled ---------- */
const ICO = icoS('9400001');
const O1 = org(ICO, 'Zákazník dealu s.r.o. (smyšlené)'), O1j = org(icoS('9400002'), 'Jiná firma (smyšlené)');
const puvodni = osobaNova('Původní Hlavní', 'puvodni885@priklad.cz', '+420 000 000 001', O1.id);
const smluvni = osobaNova('Stávající Smluvní', 'smluvni885@priklad.cz', '', O1.id);
const kandidat = osobaNova('Tomáš Jménem', 'jiny.mail885@priklad.cz', '', O1.id);
const ciziOrg = osobaNova('Eva Jinde', 'eva.jinde885@priklad.cz', '+420 111 222 999', O1j.id);
const D1 = dealPro(O1, puvodni);
const HL1 = { jmenoPrijmeni: '', kontaktZakaznikEmail: 'nova.kontakt885@priklad.cz', kontaktZakaznikTel: '+420 123 456 789' };
const S1 = zakazkaJedna(D1, { ico: ICO, kontakt: 'Petra Nová', hodnoty: HL1, zastupci: {
  smluvniJmeno: 'Stávající Smluvní', smluvniEmail: 'smluvni885@priklad.cz', obchodniJmeno: 'Tomáš Jménem', obchodniEmail: 'tomas.novy885@priklad.cz',
  technickyJmeno: 'Eva Jinde', technickyEmail: 'eva.jinde885@priklad.cz' } });
const var1 = zakazka(S1).varianty[0].id;
let od = poz().length;
const n1 = await ko(S1, 'nahled', cAutor, { varianta: var1 });
test('1 náhled 200 i s vypnutým „Víc zákazníků“ (zákazník dealu)', n1.status === 200 && n1.ok && n1.zakaznik && n1.zakaznik.rezim === 'ridici', n1);
test('1 organizace = organizace dealu, nezakládá se', n1.organizace && n1.organizace.stav === 'deal' && n1.organizace.id === O1.id, n1.organizace);
test('1 kontakt (nový e-mail) „založí se“ + přidá se účastník + smí být hlavní (e-mail i telefon)',
  radek(n1, 'kontakt').stav === 'zalozi' && radek(n1, 'kontakt').ucastnik === 'pridat' && radek(n1, 'kontakt').hlavni === '', radek(n1, 'kontakt'));
test('1 smluvní u organizace dealu → nalezena, pole se doplní, hlavní ne (bez telefonu)', radek(n1, 'smluvni').stav === 'nalezena'
  && radek(n1, 'smluvni').pole && radek(n1, 'smluvni').pole.stav === 'doplni' && radek(n1, 'smluvni').hlavni === KO.PD_KO_DUVODY.hlavniTel, radek(n1, 'smluvni'));
test('1 obchodní: nový e-mail, stejné jméno u organizace → „možná už je“ s kandidátem', radek(n1, 'obchodni').stav === 'mozna'
  && radek(n1, 'obchodni').kandidat && radek(n1, 'obchodni').kandidat.id === kandidat.id, radek(n1, 'obchodni'));
test('1 technický u jiné organizace → jen po volbě u řádku (#908)', radek(n1, 'technicky').stav === 'jina-org'
  && radek(n1, 'technicky').id === ciziOrg.id && radek(n1, 'technicky').ucastnik === 'pridat' && radek(n1, 'technicky').cizi === true
  && radek(n1, 'technicky').duvod === KO.PD_KO_DUVODY.ciziJinaOrg, radek(n1, 'technicky'));
test('1 hlavní osoba dealu dnes = původní', n1.ridici && n1.ridici.hlavniDnes === puvodni.id && n1.ridici.hlavniText === 'Původní Hlavní', n1.ridici);
test('1 náhled nic nezapisuje', zapisy(od).length === 0, zapisy(od));

/* ---------- 2) volby ---------- */
const z2a = await ko(S1, 'zapis', cAutor, { varianta: var1, otisk: n1.otisk });
test('2 bez volby u „možná už je“ → 409 volby', z2a.status === 409 && z2a.kod === 'volby' && z2a.chyba === KO.PD_KO_VETY.volbaMozna, z2a);
const z2b = await ko(S1, 'zapis', cAutor, { varianta: var1, otisk: n1.otisk, volby: { hlavni: 'smluvni', mozna: { obchodni: 'existujici' } } });
test('2 hlavní osoba bez telefonu → 409 volby', z2b.status === 409 && z2b.chyba === KO.PD_KO_VETY.volbaHlavni, z2b);
const z2c = await ko(S1, 'zapis', cAutor, { varianta: var1, otisk: n1.otisk, volby: { hlavni: 'nekdo' } });
test('2 neplatný tvar voleb → 400', z2c.status === 400, z2c);
const z2d = await ko(S1, 'zapis', cAutor, { varianta: var1, otisk: n1.otisk, volby: { mozna: { obchodni: 'existujici' }, prepsat: ['smluvni'] } });
test('2 přepis pole, které je prázdné → 409 volby', z2d.status === 409 && z2d.chyba === KO.PD_KO_VETY.volbaPole, z2d);
test('2 odmítnuté volby nic nezapsaly', zapisy(od).length === 0, zapisy(od));

/* ---------- 3) zápis ---------- */
const z3x = await ko(S1, 'zapis', cCizi, { varianta: var1, otisk: n1.otisk, volby: { mozna: { obchodni: 'existujici' } } });
test('8 cizí obchodník → 403', z3x.status === 403, z3x);
const z3o = await ko(S1, 'zapis', cAutor, { varianta: var1 });
test('8 bez otisku → 400', z3o.status === 400, z3o);
od = poz().length; const odT = tela().length;
const z3 = await ko(S1, 'zapis', cAutor, { varianta: var1, otisk: n1.otisk, volby: { hlavni: 'kontakt', mozna: { obchodni: 'existujici' } } });
test('3 zápis 200', z3.status === 200 && z3.ok, z3);
const nova = D().osoby.filter((o) => (o.emails || []).some((e) => e.value === 'nova.kontakt885@priklad.cz'));
test('3 založena jedna osoba pod organizací dealu, jméno z hlavičky, telefon, vlastník dealu', nova.length === 1 && nova[0].org_id === O1.id
  && nova[0].name === 'Petra Nová' && nova[0].phones[0].value === '+420 123 456 789' && nova[0].owner_id === (D1.owner_id || D1.user_id), nova);
const dnes = D().dealy.find((d) => d.id === D1.id);
const ucast = (D().ucastnici || []).filter((u) => u.deal_id === D1.id).map((u) => u.person_id).sort();
test('3 účastníci: nový kontakt, smluvní, kandidát i původní hlavní',
  [nova[0] && nova[0].id, smluvni.id, kandidat.id, puvodni.id].every((id) => ucast.includes(id)), ucast);
test('3 #908 osoba jiné organizace bez volby účastníkem NENÍ', !ucast.includes(ciziOrg.id), ucast);
test('3 hlavní osoba dealu = nový kontakt', dnes.person_id === (nova[0] && nova[0].id), dnes.person_id);
test('3 prázdná pole kontaktů doplněna (smluvní, obchodní = kandidát); technický (jiná org., bez volby) prázdný',
  dnes.custom_fields[F_SML] === smluvni.id && dnes.custom_fields[F_OBC] === kandidat.id && !dnes.custom_fields[F_TEC], dnes.custom_fields);
const patche = tela().slice(odT).filter((t) => t.pozadavek === 'PATCH /api/v2/deals/' + D1.id);
test('3 jeden PATCH dealu jen s person_id a poli kontaktů', patche.length === 1
  && Object.keys(JSON.parse(patche[0].telo)).sort().join(',') === 'custom_fields,person_id', patche);
test('3 kandidát ani osoba jiné organizace se nezměnily', !tela().slice(odT).some((t) => /persons\/(\d+)$/.test(t.pozadavek)), tela().slice(odT).map((t) => t.pozadavek));
const u3 = zakazka(S1);
const st3 = u3.pdZakaznici && u3.pdZakaznici.z1;
test('3 stav v zakázce: řídící, hlavní kontakt, existující kandidát, bez e-mailů a jmen', st3 && st3.rezim === 'ridici' && st3.hlavni === 'kontakt'
  && st3.osoby.obchodni.stav === 'existujici' && st3.osoby.obchodni.id === kandidat.id && st3.ucastnici >= 4
  && !/@|Petra|Tomáš/.test(JSON.stringify(u3.pdZakaznici)), st3);
test('3 protokol: řádek o kontaktech zákazníka dealu bez e-mailů', (u3.protokol || []).some((p) => /Kontakty zákazníka dealu v Pipedrive/.test(JSON.stringify(p))
  && !/@/.test(JSON.stringify(p))), (u3.protokol || []).slice(-2));

/* ---------- 4) opakování ---------- */
od = poz().length;
const n4 = await ko(S1, 'nahled', cAutor, { varianta: var1 });
test('4 opakovaný náhled: kontakt nalezen a je hlavní, ostatní účastníci, nic k zápisu', n4.status === 200 && radek(n4, 'kontakt').stav === 'nalezena'
  && radek(n4, 'kontakt').ucastnik === 'hlavni' && radek(n4, 'smluvni').ucastnik === 'uz' && n4.nicKZalozeni === true
  && radek(n4, 'obchodni').stav === 'zalozi' === false, n4.osoby);
test('4 náhled nic nezapsal', zapisy(od).length === 0, zapisy(od));

/* ---------- 5) pole vyplněné jinou osobou ---------- */
const jinaObc = osobaNova('Lucie Jiná', 'lucie885@priklad.cz', '', O1.id);
const D5 = dealPro(O1, puvodni);
D5.custom_fields[F_OBC] = jinaObc.id;
const S5 = zakazkaJedna(D5, { ico: ICO, zastupci: { obchodniJmeno: 'Stávající Smluvní', obchodniEmail: 'smluvni885@priklad.cz' } });
const n5 = await ko(S5, 'nahled', cAutor);
test('5 pole obchodní vyplněné jinou osobou → „jine“ s jejím jménem', radek(n5, 'obchodni').pole && radek(n5, 'obchodni').pole.stav === 'jine'
  && radek(n5, 'obchodni').pole.dnes === jinaObc.id, radek(n5, 'obchodni'));
const z5a = await ko(S5, 'zapis', cAutor, { otisk: n5.otisk });
test('5 bez zaškrtnutí pole zůstane', z5a.status === 200 && D().dealy.find((d) => d.id === D5.id).custom_fields[F_OBC] === jinaObc.id, z5a);
const n5b = await ko(S5, 'nahled', cAutor);
const z5b = await ko(S5, 'zapis', cAutor, { otisk: n5b.otisk, volby: { prepsat: ['obchodni'] } });
test('5 se zaškrtnutím se pole přepíše', z5b.status === 200 && D().dealy.find((d) => d.id === D5.id).custom_fields[F_OBC] === smluvni.id, z5b);

/* ---------- 6) vyhraný deal ---------- */
const D6 = dealPro(O1, puvodni, 'won');
const S6 = zakazkaJedna(D6, { ico: ICO, kontakt: 'Nová Vyhraná', hodnoty: { kontaktZakaznikEmail: 'vyhrany885@priklad.cz', kontaktZakaznikTel: '+420 602 000 000' },
  zastupci: { smluvniJmeno: 'Stávající Smluvní', smluvniEmail: 'smluvni885@priklad.cz' } });
const n6 = await ko(S6, 'nahled', cAutor);
test('6 vyhraný: hlavní osobu ne, pole „vyhraný“, poznámka', n6.ridici && n6.ridici.vyhrany === true && radek(n6, 'kontakt').hlavni === KO.PD_KO_DUVODY.hlavniVyhrany
  && n6.ridici.poznamka === KO.PD_KO_VETY.vyhrany, n6);
const z6a = await ko(S6, 'zapis', cAutor, { otisk: n6.otisk, volby: { hlavni: 'kontakt' } });
test('6 vyhraný + hlavní osoba → 409 volby', z6a.status === 409 && z6a.kod === 'volby', z6a);
const s6pole = (n6.osoby || []).filter((o) => o.pole);
test('6 vyhraný: pole kontaktů jen „vyhraný“ (mění je zápis prodeje)', s6pole.length > 0 && s6pole.every((o) => o.pole.stav === 'vyhrany'), s6pole.map((o) => o.pole));
od = poz().length;
const z6 = await ko(S6, 'zapis', cAutor, { otisk: n6.otisk });
test('6 vyhraný: osoba založena a přidána jako účastník, deal bez PATCH', z6.status === 200
  && zapisy(od).some((p) => p === 'POST /api/v2/persons') && zapisy(od).some((p) => p === 'POST /api/v1/deals/' + D6.id + '/participants')
  && !zapisy(od).some((p) => p.startsWith('PATCH')), zapisy(od));

/* ---------- 7) zastavení ---------- */
const D7a = dealPro(null, null);
const S7a = zakazkaJedna(D7a, { ico: ICO, kontakt: 'Někdo', hodnoty: { kontaktZakaznikEmail: 'nekdo885@priklad.cz' } });
const n7a = await ko(S7a, 'nahled', cAutor);
test('7 deal bez organizace → zastaveno', n7a.status === 200 && n7a.zastaveno === KO.PD_KO_VETY.bezOrgDealu, n7a);
const z7a = await ko(S7a, 'zapis', cAutor, { otisk: n7a.otisk || '0'.repeat(32) });
test('7 deal bez organizace: zápis 409', z7a.status === 409, z7a);
const D7b = dealPro(O1j, null);
const S7b = zakazkaJedna(D7b, { ico: ICO, kontakt: 'Někdo', hodnoty: { kontaktZakaznikEmail: 'nekdo885@priklad.cz' } });
const n7b = await ko(S7b, 'nahled', cAutor);
test('7 organizace dealu s jiným IČO → zastaveno', n7b.zastaveno === KO.PD_KO_VETY.icoNesedi, n7b);
osobaNova('Dvojí Jméno', 'dvoji.a885@priklad.cz', '', O1.id); osobaNova('Dvojí Jméno', '', '', O1.id);
const D7c = dealPro(O1, puvodni);
const S7c = zakazkaJedna(D7c, { ico: ICO, kontakt: 'Dvojí Jméno', hodnoty: { kontaktZakaznikEmail: 'dvoji.nova885@priklad.cz' } });
const n7c = await ko(S7c, 'nahled', cAutor);
test('7 víc osob stejného jména u organizace → nezakládá se', radek(n7c, 'kontakt').stav === 'vice-jmeno', radek(n7c, 'kontakt'));
D().ucastniciChyba = true;
const n7d = await ko(S7c, 'nahled', cAutor);
D().ucastniciChyba = false;
test('7 chyba čtení účastníků → zastaveno', n7d.zastaveno === KO.PD_KO_VETY.ucastniciCteni, n7d);

/* ---------- 8) starý otisk ---------- */
const D8 = dealPro(O1, puvodni);
const S8 = zakazkaJedna(D8, { ico: ICO, kontakt: 'Osm Nová', hodnoty: { kontaktZakaznikEmail: 'osm885@priklad.cz', kontaktZakaznikTel: '+420 999 888 777' } });
const n8 = await ko(S8, 'nahled', cAutor);
D().dealy.find((d) => d.id === D8.id).person_id = smluvni.id;   // hlavní osoba se mezitím změnila
const z8 = await ko(S8, 'zapis', cAutor, { otisk: n8.otisk });
test('8 starý otisk (hlavní osoba se změnila) → 409 zmeneno', z8.status === 409 && z8.kod === 'zmeneno', z8);

/* ---------- 9) #908 osoba mimo organizaci dealu jen po výslovné volbě ---------- */
const bezOrg = osobaNova('Bez Firmy', 'bez.firmy908@priklad.cz', '+420 000 000 908', null);
const D9 = dealPro(O1, puvodni);
const S9 = zakazkaJedna(D9, { ico: ICO, kontakt: 'Bez Firmy', hodnoty: { kontaktZakaznikEmail: 'bez.firmy908@priklad.cz' },
  zastupci: { technickyJmeno: 'Eva Jinde', technickyEmail: 'eva.jinde885@priklad.cz' } });
const n9 = await ko(S9, 'nahled', cAutor);
test('9 náhled: technický „jina-org“ a kontakt „bez-org“ označené cizi s důvodem', n9.status === 200
  && radek(n9, 'technicky').stav === 'jina-org' && radek(n9, 'technicky').cizi === true && radek(n9, 'technicky').pole.stav === 'doplni'
  && radek(n9, 'kontakt').stav === 'bez-org' && radek(n9, 'kontakt').cizi === true && radek(n9, 'kontakt').duvod === KO.PD_KO_DUVODY.ciziBezOrg, n9.osoby);
test('9 jen osoby mimo organizaci → nic samo k zápisu, ale volitelné', n9.nicKZalozeni === true && n9.volitelne === true, [n9.nicKZalozeni, n9.volitelne]);
od = poz().length;
const z9a = await ko(S9, 'zapis', cAutor, { otisk: n9.otisk });
test('9 zápis bez volby: žádný účastník, žádný PATCH dealu', z9a.status === 200 && !zapisy(od).length, [z9a, zapisy(od)]);
const d9 = () => D().dealy.find((d) => d.id === D9.id);
test('9 bez volby: pole technický prázdné, hlavní osoba původní', !d9().custom_fields[F_TEC] && d9().person_id === puvodni.id, [d9().custom_fields[F_TEC], d9().person_id]);
const n9b = await ko(S9, 'nahled', cAutor);
const z9b = await ko(S9, 'zapis', cAutor, { otisk: n9b.otisk, volby: { hlavni: 'kontakt' } });
test('9 hlavní osoba mimo organizaci bez volby u řádku → 409 volby', z9b.status === 409 && z9b.chyba === KO.PD_KO_VETY.volbaHlavni, z9b);
const z9c = await ko(S9, 'zapis', cAutor, { otisk: n9b.otisk, volby: { cizi: ['smluvni'] } });
test('9 volba cizi u řádku, který není mimo organizaci → 409 volby', z9c.status === 409 && z9c.chyba === KO.PD_KO_VETY.volbaCizi, z9c);
const z9d = await ko(S9, 'zapis', cAutor, { otisk: n9b.otisk, volby: { cizi: 'technicky' } });
test('9 neplatný tvar volby cizi → 400', z9d.status === 400, z9d);
od = poz().length;
const z9e = await ko(S9, 'zapis', cAutor, { otisk: n9b.otisk, volby: { cizi: ['technicky'] } });
const ucast9 = () => (D().ucastnici || []).filter((u) => u.deal_id === D9.id).map((u) => u.person_id);
test('9 s volbou technický: účastník a pole technický = osoba jiné organizace; kontakt bez volby ne', z9e.status === 200
  && ucast9().includes(ciziOrg.id) && d9().custom_fields[F_TEC] === ciziOrg.id && !ucast9().includes(bezOrg.id) && d9().person_id === puvodni.id,
  [z9e, ucast9(), d9().custom_fields[F_TEC], d9().person_id]);
test('9 zvolená osoba mimo organizaci se nehlásí jako varování', !(z9e.varovani || []).some((t) => /JINÉ organizace/.test(t)), z9e.varovani);
const n9f = await ko(S9, 'nahled', cAutor);
const z9f = await ko(S9, 'zapis', cAutor, { otisk: n9f.otisk, volby: { cizi: ['kontakt'], hlavni: 'kontakt' } });
test('9 s volbou u řádku: osoba bez organizace = účastník i hlavní osoba dealu', z9f.status === 200 && d9().person_id === bezOrg.id
  && ucast9().includes(bezOrg.id) && ucast9().includes(puvodni.id), [z9f, d9().person_id, ucast9()]);
test('9 pdKoVolby bez volby cizi: přepis pole u osoby mimo organizaci 409', (() => {
  const plan = { osoby: [{ role: 'technicky', stav: 'jina-org', cizi: true, pole: { stav: 'jine' }, hlavni: '' }], ridici: {} };
  return KO.pdKoVolby(plan, { prepsat: ['technicky'] }).chyba === KO.PD_KO_VETY.volbaPole
    && KO.pdKoVolby(plan, { prepsat: ['technicky'], cizi: ['technicky'] }).prepsat.has('technicky');
})());

/* ---------- čisté funkce ---------- */
test('pdKoUcastniciZOdpovedi: obě podoby person_id', KO.pdKoUcastniciZOdpovedi([{ person_id: { value: 5, name: 'A' } }, { person_id: 6 }, { person: { id: 7, name: 'C' } }, null])
  .size === 3);
test('pdKoJmenoNorm: mezery a velikost písmen', KO.pdKoJmenoNorm('  Jan   NOVÁK ') === 'jan novák');

console.log(`\n#885 kontakty zákazníka dealu: ${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
