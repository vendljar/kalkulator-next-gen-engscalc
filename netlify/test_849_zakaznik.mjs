/* #849 (J. V. 1. 12. 2026, mez B288) — DALŠÍ ZÁKAZNÍK V PIPEDRIVE.
 *
 * POST /api/pd/zakaznik { soubor, zakaznik, akce: 'nahled' | 'zapis', otisk }:
 *  1) náhled po odeslání nabídky dalšímu zákazníkovi B: organizace podle IČO
 *     „založí se“, osoby KL B (kontakt, smluvní, obchodní, technický) —
 *     nová / u jiné organizace / bez e-mailu / stejný e-mail; náhled nic nepíše
 *  2) zápis s otiskem: POST organizace (ARES, vlastník dealu), POST osoby
 *     (org_id nové organizace, e-mail, telefon), deal BEZ PATCH, stav
 *     `pdZakaznici` bez e-mailů a jmen, protokol jen role
 *  3) opakování: organizace i osoba „nalezena“, nic k založení, zápis nic nezaloží
 *  4) zápis bez otisku 400, se starým otiskem 409 zmeneno — nic se nezaloží
 *  5) bez IČO: organizace se nezakládá, osoba bez org_id
 *  6) víc organizací s IČO zákazníka → zastaveno, zápis 409, nic
 *  7) zákazník bez odeslané nabídky 409, řídící bez prodeje = režim #885, neznámý 404
 *  8) cizí obchodník 403, vypínač VYP 409, deal ztracený 409
 *  9) záchrana při prodeji: vítěz (řídící po prodeji, pdOrgVitez „zapsano“)
 *     → osoby u organizace dealu, organizace se nezakládá; org dealu jiná 409
 * 10) podvržené pdZakaznici z prohlížeče se při uložení zahodí
 * 11) zpožděný index hledání: osoba založená minule se ověří podle id, druhá nevznikne
 * 12) PN: neúspěšné založení osoby → záznam „zakaznik“, úspěch ho uzavře
 * Jen simulátor Pipedrive a předaný fetch pro ARES; síť je zakázaná.
 * Pojistka: před #849 (bez functions/pd_zakaznik.mjs) sada spadne na importu;
 * se zakomentovaným `if (ctx.otisk !== otisk)` v lib/pd_zakaznik.mjs padá bod 4.
 * Spuštění: node netlify/test_849_zakaznik.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_ZAPIS',
  'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';
process.env.PIPEDRIVE_WEBHOOK_KLIC = 'kng-test-webhook-klic-849-0123456789abcdefghijklmn';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
globalThis.fetch = async (url) => { throw new Error('síť je v testu zakázaná: ' + url); };

const R = new URL('..', import.meta.url).pathname;
const A = await import(R + 'netlify/lib/ares_server.mjs');
const ares = { subjekty: new Map() };
const odp = (telo, status = 200) => new Response(typeof telo === 'string' ? telo : JSON.stringify(telo), { status });
A.ARES_SIT.fetch = async (url) => { const s = ares.subjekty.get(String(url).split('/').pop()); return s ? odp(s) : odp('{}', 404); };

const { default: prihlaseni } = await import(R + 'netlify/functions/prihlaseni.mjs');
const { default: program } = await import(R + 'netlify/functions/program.mjs');
const { default: zakazky } = await import(R + 'netlify/functions/zakazky.mjs');
const { default: funkce } = await import(R + 'netlify/functions/funkce.mjs');
const { default: uzivatele } = await import(R + 'netlify/functions/uzivatele.mjs');
const { default: zakFn } = await import(R + 'netlify/functions/pd_zakaznik.mjs');
const { ADMIN_EMAIL } = await import(R + 'netlify/lib/sdilene.mjs');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
await jadro();
await import(R + 'netlify/lib/jadro_pd.cjs');
const SIM = await import(R + 'netlify/lib/pipedrive_simulator.mjs');
const PZ = await import(R + 'netlify/lib/pd_zakaznik.mjs');
const { pdHashZNazvu } = await import(R + 'netlify/lib/pd_mapa.mjs');
const { createRequire } = await import('node:module');
const require = createRequire(R + 'netlify/x.mjs');
const zk = require(R + 'src/zakazka.js');
const ZC = require(R + 'src/zkusebni_cenik.js');
const G = globalThis;

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 700)); } };
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const postJ = async (fn, url, telo, cookie) => { const r = await post(fn, url, telo, cookie); let j = {}; try { j = await r.json(); } catch (e) { j = {}; } return { status: r.status, ...j }; };
const zak = (soubor, akce, cookie, navic) => postJ(zakFn, 'http://x/api/pd/zakaznik', { soubor, zakaznik: 'z2', akce, ...(navic || {}) }, cookie);
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];
const kopie = x => JSON.parse(JSON.stringify(x));
const zakazka = (soubor) => JSON.parse(pamet.get('zakazky/z/' + soubor) || 'null');
const zapis = (soubor, z) => pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
const BZ_ODKAZ = SIM.pdSimStav().data.pole.deal.find(p => p.field_name === 'Odkaz na kalkulaci').field_code;
const D = () => SIM.pdSimStav().data;
const poz = () => SIM.pdSimStav().pozadavky;
const tela = () => SIM.pdSimStav().tela;
const HASH_IC = pdHashZNazvu('IČ');

const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()), cenikProj: ZC.zkusebniCenikProj(), poznamka: '#849' }, cA);
for (const [e, j] of [['obch.autor849@priklad.cz', 'Autor Test'], ['obch.cizi849@priklad.cz', 'Cizí Test']])
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: e, jmeno: j, role: 'Obchodník', heslo: 'Heslo12345x' }, cA);
const cAutor = await login('obch.autor849@priklad.cz', 'Heslo12345x');
const cCizi = await login('obch.cizi849@priklad.cz', 'Heslo12345x');
test('příprava: přihlášení', !!(cA && cAutor && cCizi));
const vypinac = async (telo) => { const r = await post(funkce, 'http://x/api/funkce', telo, cA); if (r.status !== 200) throw new Error('funkce ' + r.status); };
await vypinac({ viceZakazniku: true });

function icoS(z7) { let s = 0; for (let i = 0; i < 7; i++) s += (+z7[i]) * (8 - i); const z = s % 11; return z7 + String(z === 0 ? 1 : (z === 1 ? 0 : 11 - z)); }
const subjekt = (ico, nazev) => ({ ico, obchodniJmeno: nazev, dic: 'CZ' + ico, sidlo: { textovaAdresa: 'Zkušební ' + ico.slice(-2) + ', 110 00 Vzorov' } });
let orgN = 0;
function orgSim(ico, nazev) {
  const o = { id: Math.max(6000, ...D().organizace.map(x => x.id)) + 1 + 0 * (++orgN), name: nazev, owner_id: 1, address: { value: 'Smyšlená ' + orgN }, custom_fields: { [HASH_IC]: Number(ico) } };
  D().organizace.push(o); return o;
}
const pouzite = new Set();
const dealNovy = () => { const d = D().dealy.find((x) => x.status === 'open' && x.org_id && !pouzite.has(x.id) && x.id > 1100); pouzite.add(d.id); return d; };
const osoba = (id) => D().osoby.find((o) => o.id === id);
const osobaEmail = (e) => D().osoby.filter((o) => (o.emails || []).some((x) => x.value === e));

let cisloN = 9700, sN = 0;
/* Zakázka s dalším zákazníkem B (z2), varianta odeslaná B (razítko tisku). */
function zakazkaB(deal, { ico = '', kl = {}, zastupci = {}, odeslano = true, autor = 'obch.autor849@priklad.cz' } = {}) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (cisloN++); z.nazevAkce = 'Akce #849';
  z.objednatel = 'Řídící A s.r.o.'; z.ico = ''; z.autor = autor; z.pdDealId = String(deal.id);
  const p = G.vzPridej(z, { objednatel: 'Další B s.r.o. (smyšlené)', adresaObjednatele: 'Jinde 2, 110 00 Vzorov', ico, dic: '', kontakt: 'Bára Kontaktní' },
    { kdo: 'Test', kdy: '2026-12-01T10:00:00.000Z' });
  if (!p.ok) throw new Error('vzPridej ' + JSON.stringify(p));
  const b = z.dalsiZakaznici.find((x) => x.id === 'z2');
  Object.assign(b.zastupci, zastupci);
  const v = z.varianty[0];
  if (Object.keys(kl).length) v.data.kryci = { hodnoty: {}, hodnotyZakaznika: { z2: kl } };
  if (odeslano) v.zamek = { zamceno: true, typ: 'nabidkaTisk', kdy: '2026-12-02T10:00:00.000Z', cislo: z.cislo,
    tisky: [{ typ: 'nabidkaTisk', kdy: '2026-12-02T10:00:00.000Z', zakaznik: { id: 'z2', pismeno: 'B', cislo: z.cislo + '-B', objednatel: 'Další B s.r.o. (smyšlené)', ico } }] };
  const soubor = 'zk849_' + (++sN) + '.json';
  deal.custom_fields[BZ_ODKAZ] = 'http://x/?zakazka=' + encodeURIComponent(soubor);
  zapis(soubor, z);
  return soubor;
}
const radek = (n, role) => (n.osoby || []).find((o) => o.role === role) || {};

/* 1) náhled */
const ICO_B = icoS('9300001');
ares.subjekty.set(ICO_B, subjekt(ICO_B, 'Další B z ARES s.r.o. (smyšlené)'));
const D1 = dealNovy();
const EMAIL_JINA = osoba(2).emails[0].value;   // osoba jiné organizace
const S1 = zakazkaB(D1, { ico: ICO_B, kl: { kontaktZakaznikEmail: 'nova.smluvni849@priklad.cz', kontaktZakaznikTel: '+420 111 222 333' },
  zastupci: { smluvniJmeno: 'Nová Smluvní', smluvniEmail: 'Nova.Smluvni849@priklad.cz', smluvniTel: '+420 555 444 333',
    obchodniJmeno: 'Jiná Osoba', obchodniEmail: EMAIL_JINA, technickyJmeno: 'Bez Mailu', technickyTel: '+420 000 000 001' } });
let od = poz().length; let odT = tela().length;
const n1 = await zak(S1, 'nahled', cAutor);
test('1 náhled 200', n1.status === 200 && n1.ok, n1);
test('1 organizace podle IČO „založí se“', n1.organizace && n1.organizace.stav === 'zalozi' && n1.organizace.ico === ICO_B, n1.organizace);
test('1 smluvní (nový e-mail) „založí se“, jméno a e-mail z KL zákazníka B', radek(n1, 'smluvni').stav === 'zalozi'
  && radek(n1, 'smluvni').jmeno === 'Nová Smluvní' && radek(n1, 'smluvni').email === 'nova.smluvni849@priklad.cz', radek(n1, 'smluvni'));
test('1 kontakt se stejným e-mailem jako smluvní → zakládá se jednou', radek(n1, 'kontakt').stav === 'bez'
  && radek(n1, 'kontakt').duvod === PZ.PD_ZAK_OSOBA_DUVODY.stejna, radek(n1, 'kontakt'));
test('1 obchodní: osoba s e-mailem u jiné organizace → použije se beze změny s upozorněním', radek(n1, 'obchodni').stav === 'jina-org'
  && radek(n1, 'obchodni').id === 2 && radek(n1, 'obchodni').duvod === PZ.PD_ZAK_OSOBA_DUVODY.jinaOrg, radek(n1, 'obchodni'));
test('1 technický bez e-mailu → nezakládá se', radek(n1, 'technicky').stav === 'bez' && radek(n1, 'technicky').duvod === PZ.PD_ZAK_OSOBA_DUVODY.bezEmailu, radek(n1, 'technicky'));
test('1 náhled nic nezapisuje (žádný POST / PATCH)', tela().slice(odT).length === 0 && !poz().slice(od).some((p) => /^(POST|PATCH|PUT|DELETE)/.test(p)), tela().slice(odT));
test('1 otisk 32 hex, nicKZalozeni false', /^[0-9a-f]{32}$/.test(n1.otisk) && n1.nicKZalozeni === false, n1.otisk);

/* 4) bez otisku / starý otisk */
const b4 = await zak(S1, 'zapis', cAutor);
test('4 zápis bez otisku 400', b4.status === 400, b4);
odT = tela().length;
const z4 = await zak(S1, 'zapis', cAutor, { otisk: '0'.repeat(32) });
test('4 zápis s cizím otiskem 409 zmeneno, nic se nezaložilo', z4.status === 409 && z4.kod === 'zmeneno' && tela().slice(odT).length === 0, z4);

/* 2) zápis */
od = poz().length; odT = tela().length;
const z2 = await zak(S1, 'zapis', cAutor, { otisk: n1.otisk });
test('2 zápis 200 zapsáno', z2.status === 200 && z2.stav === 'zapsano', z2);
const nove = D().organizace.find((o) => o.custom_fields && o.custom_fields[HASH_IC] === Number(ICO_B));
test('2 organizace založena z ARES s IČO a vlastníkem dealu', !!nove && nove.name === 'Další B z ARES s.r.o. (smyšlené)'
  && nove.owner_id === D1.owner_id && /Vzorov/.test(nove.address.value), nove);
const ns = osobaEmail('nova.smluvni849@priklad.cz');
test('2 osoba smluvní založena jednou: jméno, e-mail, telefon, org_id nové organizace, vlastník dealu', ns.length === 1 && ns[0].name === 'Nová Smluvní'
  && ns[0].org_id === nove.id && ns[0].phones[0].value === '+420 555 444 333' && ns[0].owner_id === D1.owner_id, ns);
test('2 osoba jiné organizace beze změny (org 2 zůstala)', osoba(2).org_id === D().osoby.find((o) => o.id === 2).org_id && osobaEmail(EMAIL_JINA).length === 1);
test('2 deal se nemění (žádný PATCH dealu), nic se nemaže', !tela().slice(odT).some((t) => /^PATCH \/api\/v2\/deals|DELETE/.test(t.pozadavek)), tela().slice(odT).map((t) => t.pozadavek));
test('2 právě 2 POST (organizace, osoba)', tela().slice(odT).map((t) => t.pozadavek).join() === 'POST /api/v2/organizations,POST /api/v2/persons', tela().slice(odT).map((t) => t.pozadavek));
const u2 = zakazka(S1);
const st = u2.pdZakaznici && u2.pdZakaznici.z2;
test('2 stav pdZakaznici.z2: deal, organizace založena, smluvní založena s id', st && st.deal === String(D1.id) && st.org.id === nove.id
  && st.org.zdroj === 'zalozena' && st.osoby.smluvni.stav === 'zalozena' && st.osoby.smluvni.id === ns[0].id && st.osoby.obchodni.stav === 'jina-org', st);
test('2 stav ani protokol nenesou e-mail, telefon ani jméno osoby', !/@|555 444|Nová Smluvní/.test(JSON.stringify(u2.pdZakaznici))
  && (u2.protokol || []).some((p) => /založeno: organizace .*osoba ve věcech smluvních/.test(p.co)) && !(u2.protokol || []).some((p) => /@|Nová Smluvní/.test(p.co)),
  (u2.protokol || []).slice(-2));
test('2 varování o osobě jiné organizace', (z2.varovani || []).some((x) => /JINÉ organizace/.test(x)), z2.varovani);

/* 3) opakování */
const n3 = await zak(S1, 'nahled', cAutor);
test('3 opakovaný náhled: organizace nalezena, smluvní nalezena, nic k založení', n3.organizace.stav === 'nalezena' && n3.organizace.id === nove.id
  && radek(n3, 'smluvni').stav === 'nalezena' && n3.nicKZalozeni === true, [n3.organizace, radek(n3, 'smluvni')]);
odT = tela().length;
const z3 = await zak(S1, 'zapis', cAutor, { otisk: n3.otisk });
test('3 opakovaný zápis nic nezaloží', z3.status === 200 && (z3.zalozeno || []).length === 0 && tela().slice(odT).length === 0, z3);

/* 5) bez IČO */
const D5 = dealNovy();
const S5 = zakazkaB(D5, { ico: '', zastupci: { smluvniJmeno: 'Bez Ičo', smluvniEmail: 'bez.ico849@priklad.cz' } });
const n5 = await zak(S5, 'nahled', cAutor);
test('5 bez IČO: organizace bez-ico s větou, osoba se založí', n5.organizace.stav === 'bez-ico' && n5.organizace.duvod === PZ.PD_ZAK_VETY.bezIco
  && radek(n5, 'smluvni').stav === 'zalozi', n5);
const z5 = await zak(S5, 'zapis', cAutor, { otisk: n5.otisk });
const o5 = osobaEmail('bez.ico849@priklad.cz');
test('5 osoba bez org_id, organizace nevznikla', z5.status === 200 && o5.length === 1 && !o5[0].org_id, [z5, o5]);

/* 6) víc organizací s IČO */
const ICO6 = icoS('9300006');
orgSim(ICO6, 'Dvojník 1'); orgSim(ICO6, 'Dvojník 2');
const D6 = dealNovy();
const S6 = zakazkaB(D6, { ico: ICO6, zastupci: { smluvniJmeno: 'Šest', smluvniEmail: 'sest849@priklad.cz' } });
const n6 = await zak(S6, 'nahled', cAutor);
test('6 víc organizací → zastaveno s větou', n6.status === 200 && n6.zastaveno === PZ.PD_ZAK_VETY.vice && n6.organizace.stav === 'vice', n6);
odT = tela().length;
const z6 = await zak(S6, 'zapis', cAutor, { otisk: n6.otisk });
test('6 zápis 409, nic se nezaložilo', z6.status === 409 && tela().slice(odT).length === 0 && !osobaEmail('sest849@priklad.cz').length, z6);

/* 7) cíl */
const D7 = dealNovy();
const S7 = zakazkaB(D7, { ico: ICO_B, odeslano: false });
const n7 = await zak(S7, 'nahled', cAutor);
test('7 neodeslaná nabídka → 409 s větou', n7.status === 409 && n7.chyba === PZ.PD_ZAK_VETY.neodeslano, n7);
const n7r = await postJ(zakFn, 'http://x/api/pd/zakaznik', { soubor: S1, zakaznik: 'z1', akce: 'nahled' }, cAutor);
/* #885 KO885 (J. V. 9. 12.): řídící bez prodeje = zákazník dealu — režim „ridici“ (kontakty do Pipedrive), ne 409. */
test('7 řídící bez prodeje → režim zákazníka dealu (#885)', n7r.status === 200 && n7r.zakaznik && n7r.zakaznik.rezim === 'ridici', n7r);
const n7n = await postJ(zakFn, 'http://x/api/pd/zakaznik', { soubor: S1, zakaznik: 'z9', akce: 'nahled' }, cAutor);
test('7 neznámý zákazník → 404', n7n.status === 404, n7n);
const n7x = await postJ(zakFn, 'http://x/api/pd/zakaznik', { soubor: S1, zakaznik: '../z2', akce: 'nahled' }, cAutor);
test('7 neplatné id zákazníka → 400', n7x.status === 400, n7x);

/* 8) práva, vypínač, ztracený deal */
const n8 = await zak(S1, 'nahled', cCizi);
test('8 cizí obchodník 403', n8.status === 403, n8);
await vypinac({ viceZakazniku: false });
const n8v = await zak(S1, 'nahled', cAutor);
test('8 vypínač VYP → 409', n8v.status === 409 && /vypnutá/.test(n8v.chyba), n8v);
await vypinac({ viceZakazniku: true });
const D8 = dealNovy();
const S8 = zakazkaB(D8, { ico: ICO_B, zastupci: { smluvniJmeno: 'Osm', smluvniEmail: 'osm849@priklad.cz' } });
D8.status = 'lost';
const n8l = await zak(S8, 'nahled', cAutor);
test('8 ztracený deal → 409', n8l.status === 409 && n8l.kod === 'zastaveno', n8l);
D8.status = 'open';

/* 9) záchrana při prodeji: vítěz B je po prodeji řídící, organizace dealu přepojena serverem */
const D9 = dealNovy();
const W = orgSim(icoS('9300009'), 'Vítěz W (smyšlené)');
const S9 = zakazkaB(D9, { ico: icoS('9300009'), zastupci: { smluvniJmeno: 'Vítězná Smluvní', smluvniEmail: 'vitez849@priklad.cz' } });
{
  const z = zakazka(S9);
  G.vzVymenRidiciho(z, 'z2');
  const v = z.varianty[0];
  v.prodano = { datum: '2026-12-03', kdo: 'obch.autor849@priklad.cz', kdy: '2026-12-03T10:00:00.000Z', zakaznik: 'z2', pipedrive: { stav: 'ceka', kdy: '2026-12-03T10:00:00.000Z' } };
  z.pdOrgVitez = { deal: String(D9.id), org: W.id, stav: 'zapsano', zdroj: 'nalezena', kdy: '2026-12-03T10:00:00.000Z', kdo: 'Test' };
  zapis(S9, z);
}
const n9a = await zak(S9, 'nahled', cAutor);
test('9 vítěz, org dealu ještě není W → 409 orgNeniVitez', n9a.status === 409 && n9a.kod === 'orgNeniVitez', n9a);
D9.org_id = W.id;
const n9 = await zak(S9, 'nahled', cAutor);
test('9 vítěz: organizace dealu (nezakládá se), smluvní se založí', n9.status === 200 && n9.organizace.stav === 'deal' && n9.organizace.id === W.id
  && radek(n9, 'smluvni').stav === 'zalozi', n9);
odT = tela().length;
const z9 = await zak(S9, 'zapis', cAutor, { otisk: n9.otisk });
const o9 = osobaEmail('vitez849@priklad.cz');
test('9 zápis: osoba u organizace vítěze, žádná organizace, deal beze změny', z9.status === 200 && o9.length === 1 && o9[0].org_id === W.id
  && tela().slice(odT).map((t) => t.pozadavek).join() === 'POST /api/v2/persons', [z9, tela().slice(odT).map((t) => t.pozadavek)]);

/* 10) podvržené pdZakaznici z prohlížeče
 * Server ukládá pod jménem odvozeným z čísla nabídky (uloJmenoSouboru), ne pod
 * jménem testovací zakázky — zakázka S7 se proto nejdřív přesune pod něj, jinak
 * by test četl nezměněný soubor (prázdný test, odhalila mutace [849]). */
const ULO849 = require(R + 'src/uloziste.js');
const S7j = ULO849.uloJmenoSouboru(zakazka(S7));
{
  /* Zakázka bez zámku (S7) se stavem zapsaným „serverem“ přímo do úložiště. */
  const ul = zakazka(S7);
  ul.pdZakaznici = kopie(zakazka(S1).pdZakaznici);
  ul.uloRazitko = ul.uloRazitko || '2026-12-08T10:00:00.000Z-849';
  zapis(S7j, ul);
  const g = zakazka(S7j);
  const z = zk.importZakazka(kopie(g));
  z.pdZakaznici = { z2: { deal: '1', stav: 'zapsano', org: { id: 1, zdroj: 'zalozena' }, osoby: {} }, z3: { deal: '2', stav: 'chyba', org: {}, osoby: {} } };
  const r = await postJ(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cAutor);
  const u = zakazka(S7j);
  test('10 uložení z prohlížeče: pdZakaznici z uložené verze, podvrh zahozen', r.ok === true && u.uloRazitko !== g.uloRazitko
    && u.pdZakaznici && !u.pdZakaznici.z3 && u.pdZakaznici.z2.deal === String(D1.id) && u.pdZakaznici.z2.org.id === nove.id, [r.status, r.chyba, u.pdZakaznici]);
}
/* 10b) podvrh s e-mailem v uložené verzi (starší zápis, ruční zásah) se při uložení očistí */
{
  const g = zakazka(S7j);
  g.pdZakaznici.z2.osoby.smluvni = { id: 7, stav: 'nalezena', email: 'smluvni849@priklad.cz' };
  zapis(S7j, g);
  const z = zk.importZakazka(kopie(g));
  delete z.pdZakaznici;
  const r = await postJ(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cAutor);
  const u = zakazka(S7j);
  test('10b uložení bez pole v těle: stav z uložené verze zůstane, bez e-mailu', r.ok === true && u.uloRazitko !== g.uloRazitko
    && u.pdZakaznici && u.pdZakaznici.z2.osoby.smluvni.id === 7 && !/@/.test(JSON.stringify(u.pdZakaznici)), [r.status, r.chyba, u.pdZakaznici]);
}
/* 10c) stav nikdy nenese e-mail ani jiný osobní údaj (B288) — ani z obnovy otisku */
{
  const { pdZakaznikDrz } = await import(R + 'netlify/lib/pd_zakaznik.mjs');
  const z = { pdZakaznici: { z2: { deal: '5', stav: 'zapsano', org: { id: 1, zdroj: 'nalezena', email: 'org@priklad.cz' },
    osoby: { smluvni: { id: 3, stav: 'nalezena', email: 'smluvni849@priklad.cz', jmeno: 'Smyšlený' } } } } };
  pdZakaznikDrz(null, z, { obnova: true });
  const t = JSON.stringify(z.pdZakaznici || null);
  test('10c obnova z otisku: id osoby zůstane, e-mail ani jméno ne', z.pdZakaznici && z.pdZakaznici.z2.osoby.smluvni.id === 3
    && !/@|Smyšlený/.test(t), t);
}
test('10 duplikace zakázky pdZakaznici nepřenáší', !('pdZakaznici' in (zk.duplikujZakazku ? zk.duplikujZakazku(zakazka(S1)) : {})));

/* 11) zpožděný index hledání osob: osoba založená minule se nenajde hledáním → ověří se podle id */
{
  const u = zakazka(S9);
  const id = u.pdZakaznici.z2.osoby.smluvni.id;
  D().hledaniOsobSkryt = [id];
  const n = await zak(S9, 'nahled', cAutor);
  test('11 zpožděný index: minule založená osoba nalezena podle id, nic k založení', radek(n, 'smluvni').stav === 'nalezena' && radek(n, 'smluvni').id === id
    && n.nicKZalozeni === true, radek(n, 'smluvni'));
  D().hledaniOsobSkryt = [];
}

/* 12) PN: osoba se nezaloží (Pipedrive odmítne) → záznam „zakaznik“, úspěch ho uzavře */
{
  const D12 = dealNovy();
  const S12 = zakazkaB(D12, { ico: '', zastupci: { smluvniJmeno: 'X'.repeat(300), smluvniEmail: 'dvanact849@priklad.cz' } });
  const n = await zak(S12, 'nahled', cAutor);
  test('12 příprava: jméno nad 255 znaků se ořízne (náhled)', radek(n, 'smluvni').jmeno.length === 255, radek(n, 'smluvni').jmeno.length);
  /* Simulátor odmítne vlastníka, který neexistuje → POST osoby selže. */
  const vlastnik = D12.owner_id; D12.owner_id = 99999;
  const n2 = await zak(S12, 'nahled', cAutor);
  const z = await zak(S12, 'zapis', cAutor, { otisk: n2.otisk });
  const u = zakazka(S12);
  const pn = ((u.pdNeprenes && u.pdNeprenes.zaznamy) || []).filter((x) => x.druh === 'zakaznik');
  test('12 chyba zápisu: 502, stav chyba, osoba „chyba“', z.status === 502 && u.pdZakaznici.z2.stav === 'chyba' && u.pdZakaznici.z2.osoby.smluvni.stav === 'chyba', [z, u.pdZakaznici]);
  test('12 záznam „Pipedrive – nepřeneseno“ druhu zakaznik otevřen', pn.length === 1 && pn[0].stav === 'otevreny', u.pdNeprenes);
  D12.owner_id = vlastnik;
  const n3b = await zak(S12, 'nahled', cAutor);
  const z3b = await zak(S12, 'zapis', cAutor, { otisk: n3b.otisk });
  const u2b = zakazka(S12);
  const pn2 = ((u2b.pdNeprenes && u2b.pdNeprenes.zaznamy) || []).filter((x) => x.druh === 'zakaznik');
  test('12 opakování: osoba založena, záznam uzavřen', z3b.status === 200 && osobaEmail('dvanact849@priklad.cz').length === 1
    && pn2.length === 1 && pn2[0].stav !== 'otevreny', [z3b, pn2]);
}

/* 13) revize N1: dva souběžné zápisy se stejným otiskem při zpožděném indexu hledání
 * → druhý čeká na zámek dealu, znovu přečte zakázku (id založené prvním) a osobu
 * podruhé nezaloží. */
{
  const D13 = dealNovy();
  const S13 = zakazkaB(D13, { ico: '', zastupci: { smluvniJmeno: 'Třináctá Souběžná', smluvniEmail: 'trinact849@priklad.cz' } });
  const n = await zak(S13, 'nahled', cAutor);
  D().hledaniOsobSkrytOd = Math.max(0, ...D().osoby.map((o) => o.id)) + 1;
  const [a, b] = await Promise.all([zak(S13, 'zapis', cAutor, { otisk: n.otisk }), zak(S13, 'zapis', cAutor, { otisk: n.otisk })]);
  D().hledaniOsobSkrytOd = 0;
  const pocet = osobaEmail('trinact849@priklad.cz').length;
  test('13 souběh dvou zápisů: osoba založena jen jednou', radek(n, 'smluvni').stav === 'zalozi' && pocet === 1
    && [a.status, b.status].includes(200), [pocet, a.status, b.status, a.chyba, b.chyba]);
}

/* 14) revize N2: text odmítnutí z Pipedrive (může nést e-mail) jde jen do odpovědi,
 * do stavu, protokolu a záznamu PN jen obecná věta s kódem. */
{
  const D14 = dealNovy();
  const S14 = zakazkaB(D14, { ico: '', zastupci: { smluvniJmeno: 'Čtrnáctá Odmítnutá', smluvniEmail: 'ctrnact849@priklad.cz' } });
  const n = await zak(S14, 'nahled', cAutor);
  D().chybaOsoby = 'Person ctrnact849@priklad.cz Čtrnáctá Odmítnutá rejected';
  const z = await zak(S14, 'zapis', cAutor, { otisk: n.otisk });
  delete D().chybaOsoby;
  const u = zakazka(S14);
  const pn = ((u.pdNeprenes && u.pdNeprenes.zaznamy) || []).filter((x) => x.druh === 'zakaznik');
  const ulozene = JSON.stringify([u.pdZakaznici, u.protokol, pn]);
  test('14 odmítnutí s e-mailem: 502, ve stavu, protokolu ani PN e-mail ani jméno není', z.status === 502 && pn.length === 1
    && u.pdZakaznici.z2.stav === 'chyba' && /kód 400/.test(u.pdZakaznici.z2.duvod || '') && !/ctrnact849|Čtrnáctá/.test(ulozene), [z.status, ulozene.slice(0, 600)]);
  test('14 odpověď prohlížeči důvod nese (kdo zakládá, ho vidí)', /rejected/.test(z.chyba || ''), z.chyba);
}

/* 15) revize N3: limit volání Pipedrive nechá rezervu na zápis stavu do limitu funkce (10 s) */
test('15 celkový limit volání Pipedrive nejvýš 7 s', PZ.PD_ZAK_CELKEM_MS > 0 && PZ.PD_ZAK_CELKEM_MS <= 7000, PZ.PD_ZAK_CELKEM_MS);

console.log('\n#849 další zákazník v Pipedrive: ' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
