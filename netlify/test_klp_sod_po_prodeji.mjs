/* KLP — KL-N2 (#845): SoD pole krycího listu po prodeji — SERVEROVÁ pojistka
 * (revize poradce FABLE 2, U1.3, U2.2). Přes skutečné /api/zakazky:
 *  – po Prodáno projde uložení KAŽDÉHO pole seznamu ZAMEK_PRODANO_SOD_POLE
 *    (OCK) i plné moci / kontaktu zákazníka; sousedé mimo seznam 409;
 *  – po prvním tisku SoD: pole seznamu 409, kontakt zákazníka dál 200;
 *  – otázka E: zástupci zákazníka (ZAK.zastupci kontakty) po prodeji do tisku
 *    SoD 200, bankovní spojení a název objednatele 409, po tisku SoD 409;
 *  – U1.3: prodej uložený ze staré kopie (razítko před cizím uložením) 409.
 * Model (OCK i PROJ, VZ hodnotyZakaznika) hlídá src/test_klp_n2_sod_po_prodeji.js.
 * Pojistka: před KL-N2 padá „každé pole seznamu projde“ (409 u sodDphRezim…).
 * Paměťové úložiště, zkušební ceník, smyšlené údaje.
 * Spuštění: node netlify/test_klp_sod_po_prodeji.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const R = new URL('..', import.meta.url).pathname;
const { default: prihlaseni } = await import(R + 'netlify/functions/prihlaseni.mjs');
const { default: program } = await import(R + 'netlify/functions/program.mjs');
const { default: zakazky } = await import(R + 'netlify/functions/zakazky.mjs');
const { default: uzivatele } = await import(R + 'netlify/functions/uzivatele.mjs');
const { ADMIN_EMAIL } = await import(R + 'netlify/lib/sdilene.mjs');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
const { JEKLY } = await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(R + 'netlify/x.mjs');
const zk = require(R + 'src/zakazka.js');
const zam = require(R + 'src/zamek.js');
const ZC = require(R + 'src/zkusebni_cenik.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 500)); } };
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
const kopie = x => JSON.parse(JSON.stringify(x));
async function prihlas(e, h) {
  const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h });
  const t = await r.clone().json(); if (!t.ok) throw new Error(e + ' ' + JSON.stringify(t));
  return (r.headers.get('set-cookie') || '').split(';')[0];
}
const uloz = async (zak, c, razitko) => { const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: zak, ocekavaneRazitko: razitko }, c); return { status: r.status, ...(await r.json()) }; };
const nacti = async (soubor, c) => (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(soubor), c)).json()).zakazka;

const NASTSL = { minMarze: 0, maxGlobalni: 1, stropy: { 'Obchodník': 0.05, 'Vedoucí': 0.15, 'Administrátor': 1 } };
const cA = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
const rp = await (await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), slevy: NASTSL, poznamka: 'klp845' }, cA)).json();
if (!rp.ok) throw new Error('program ' + JSON.stringify(rp));
for (const [email, role] of [['obch.klp845@priklad.cz', 'Obchodník'], ['cizi.klp845@priklad.cz', 'Obchodník'], ['ved.klp845@priklad.cz', 'Vedoucí']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno: 'Test ' + role, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('uzivatel ' + JSON.stringify(x));
}
const cO = await prihlas('obch.klp845@priklad.cz', 'Heslo12345x');
const cC = await prihlas('cizi.klp845@priklad.cz', 'Heslo12345x');
const cV = await prihlas('ved.klp845@priklad.cz', 'Heslo12345x');

const platny = () => JSON.parse(pamet.get('program/db')).platny;
const ROZMERY = { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 };
let n = 8761;   // vlastní rozsah 8761–8780
const OBJ = require(R + 'src/objednane.js');
const DNES = OBJ.objDnes();   // pražský dnešek (týž jako server)
/* Odeslaná nabídka OCK uložená obchodníkem; vrací uloženou verzi tak, jak ji
 * načte prohlížeč (importZakazka) — výchozí bod Prodáno. */
async function odeslana(nazev) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++); z.nazevAkce = 'TEST ' + nazev;
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, ROZMERY);
  v.data.cenik = kopie(platny().cenik); v.data.proj.cenik = kopie(platny().cenikProj);
  v.data.kryci = { hodnoty: { jmenoPrijmeni: 'Zkušební Kontakt', zaloha1: '30 % – po podpisu smlouvy' } };
  zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Test PB',
    cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-klp845') });
  const r = await uloz(z, cO);
  if (r.status !== 200) throw new Error('příprava ' + r.status + ' ' + r.chyba);
  const g = await nacti(r.soubor, cO);
  return { soubor: r.soubor, razitko: g.uloRazitko, zak: zk.importZakazka(kopie(g)) };
}
const prodej = (z, datum) => { z.varianty[0].prodano = { datum: datum || DNES }; return z; };
const zmen = async (o, f, c) => { const g = await nacti(o.soubor, c || cO); const a = zk.importZakazka(kopie(g)); f(a.varianty[0].data.kryci.hodnoty, a); return uloz(a, c || cO, g.uloRazitko); };

/* Seznam pevně (ne z kódu) — pojistka musí selhat i se starým seznamem. */
const SEZNAM = ['cisloSod', 'sodDatumPodpisu', 'sodDphRezim', 'sodMistoPlneni', 'sodPokutaDenni',
  'objPodpisFirma', 'objPodpis2Jmeno', 'objPodpis2Funkce', 'objKopie1', 'objKopie2'];
const HODNOTY = { cisloSod: 'SoD-8761/2026', sodDatumPodpisu: DNES, sodDphRezim: 'Přenesená daňová povinnost', sodMistoPlneni: 'bytový dům',
  sodPokutaDenni: '500 Kč', objPodpisFirma: 'Zkušební Alfa s.r.o.', objPodpis2Jmeno: 'Druhý Podepisující', objPodpis2Funkce: 'místopředseda',
  objKopie1: 'kopie1@priklad.cz', objKopie2: 'kopie2@priklad.cz' };
console.log('===== KL-N2: pole SoD po Prodáno =====');
{
  const o = await odeslana('KLP seznam');
  const r0 = await uloz(prodej(o.zak), cO, o.razitko);
  test('příprava — prodáno (200)', r0.status === 200, r0);
  for (const id of SEZNAM) {
    const r = await zmen(o, h => { h[id] = HODNOTY[id] || 'Hodnota ' + id; });
    test('po Prodáno: uložení pole ' + id + ' projde (200)', r.status === 200, [r.status, r.chyba]);
  }
  const g = await nacti(o.soubor, cO);
  test('…všechna pole seznamu uložena', SEZNAM.every(id => g.varianty[0].data.kryci.hodnoty[id] === (HODNOTY[id] || 'Hodnota ' + id)), g.varianty[0].data.kryci.hodnoty);
  test('…varianta dál prodaná a zamčená', !!g.varianty[0].prodano && g.varianty[0].zamek.zamceno === true);
  for (const id of ['jmenoPrijmeni', 'kontaktZakaznikTel', 'kontaktZakaznikEmail']) {
    const r = await zmen(o, h => { h[id] = id === 'kontaktZakaznikEmail' ? 'novy.kontakt@priklad.cz' : 'Nový ' + id; });
    test('po Prodáno: kontakt zákazníka ' + id + ' projde (200)', r.status === 200, [r.status, r.chyba]);
  }
  /* sazbaDph je provázané pole (dphBind → C.dph), ruční hodnota se neukládá — hlídá ho zámek DPH, ne tenhle seznam. */
  for (const id of ['hodnotaBezDph', 'zaloha1', 'splatnostDni', 'zadrzneProc', 'terminDodani', 'odchylky', 'platnostNabidky']) {
    const r = await zmen(o, h => { h[id] = 'Podstrčeno ' + id; });
    test('po Prodáno: soused ' + id + ' → 409', r.status === 409, [r.status, r.chyba]);
  }
  {
    const r = await zmen(o, (h, a) => { h.objKopie1 = 'jina.kopie@priklad.cz'; a.varianty[0].data.ock.zadani.zdvih = 15; });
    test('po Prodáno: pole seznamu nepropustí změnu zadání kalkulace (409)', r.status === 409, [r.status, r.chyba]);
  }
  /* Otázka E (J. V. 1. 12.): zástupci zákazníka po prodeji do tisku SoD. */
  {
    const r = await zmen(o, (h, a) => { a.zastupci = Object.assign({}, a.zastupci, { smluvniEmail: 'novy.smluvni@priklad.cz', technickyTel: '+420 000 000 000' }); });
    test('E po Prodáno: zástupci zákazníka (smluvní e-mail, technický telefon) projdou (200)', r.status === 200, [r.status, r.chyba]);
    const r2 = await zmen(o, (h, a) => { a.zastupci = Object.assign({}, a.zastupci, { banka: 'Jiná banka' }); });
    test('E po Prodáno: bankovní spojení zákazníka dál 409', r2.status === 409, [r2.status, r2.chyba]);
    const r3 = await zmen(o, (h, a) => { a.objednatel = 'Jiný objednatel s.r.o.'; });
    test('E po Prodáno: název objednatele dál 409', r3.status === 409, [r3.status, r3.chyba]);
  }
  /* první tisk SoD */
  {
    const g2 = await nacti(o.soubor, cO);
    const a = zk.importZakazka(kopie(g2));
    zam.zamkniVariantu(a.varianty[0], { typ: 'sod', kdy: new Date().toISOString(), kdo: 'Test KLP', cislo: zam.variantaCislo(a, a.varianty[0]) });
    const r = await uloz(a, cO, g2.uloRazitko);
    test('první tisk SoD po Prodáno se uloží (200)', r.status === 200, [r.status, r.chyba]);
  }
  for (const id of ['objKopie1', 'sodPokutaDenni', 'cisloSod']) {
    const r = await zmen(o, h => { h[id] = 'Po SoD ' + id; });
    test('po tisku SoD: pole seznamu ' + id + ' → 409', r.status === 409, [r.status, r.chyba]);
  }
  {
    const r = await zmen(o, (h, a) => { a.zastupci = Object.assign({}, a.zastupci, { smluvniEmail: 'po.sod@priklad.cz' }); });
    test('E po tisku SoD: zástupci zákazníka → 409', r.status === 409, [r.status, r.chyba]);
  }
  {
    const r = await zmen(o, h => { h.jmenoPrijmeni = 'Kontakt po SoD'; });
    test('po tisku SoD: kontaktní osoba zákazníka dál projde (200)', r.status === 200, [r.status, r.chyba]);
  }
}
console.log('===== N1: ruční hodnoty KL neexistujícího zákazníka (funkce víc zákazníků vypnutá) =====');
{
  const o = await odeslana('KLP N1');
  await uloz(prodej(o.zak), cO, o.razitko);
  const r = await zmen(o, (h, a) => { a.varianty[0].data.kryci.hodnotyZakaznika = { z9: { objKopie1: 'nikdo@priklad.cz' } }; });
  test('N1 VYP: hodnotyZakaznika pod neexistujícím z9 → 400, nic se neuloží', r.status === 400 && /z9/.test(r.chyba || '')
    && !((await nacti(o.soubor, cO)).varianty[0].data.kryci.hodnotyZakaznika), [r.status, r.chyba]);
}
console.log('===== U1.3: prodej ze staré kopie =====');
{
  const o = await odeslana('KLP stara kopie');
  const stara = kopie(o.zak);
  const r1 = await zmen(o, h => { h.odchylky = 'Cizí uložení'; }, cO);
  test('příprava — jiné uložení mezitím (200)', r1.status === 200, r1);
  const r2 = await uloz(prodej(stara), cO, o.razitko);
  test('prodej ze staré kopie (staré razítko) → 409, nic neprodáno', r2.status === 409 && !(await nacti(o.soubor, cO)).varianty[0].prodano, [r2.status, r2.chyba]);
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
