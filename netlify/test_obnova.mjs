/* OBNOVA DATABÁZE ZE ZÁLOHY — serverová sada (7. 9. 2026).
 *
 * Proč vedle test_funkce.mjs: záloha byla do 7. 9. 2026 jednosměrná a tahle
 * sada projde celý cyklus, který dřív neexistoval: záloha → simulovaná
 * ztráta → náhled → obnova → kontrola, že je to zpátky. Zvlášť hlídá pět
 * pojistek z functions/obnova.mjs — právě ty dělají rozdíl mezi obnovou
 * a nástrojem, kterým si člověk jedním kliknutím přepíše databázi.
 *
 * Běží nad paměťovým úložištěm, bez Netlify a bez sítě (stejně jako
 * test_funkce.mjs). Spuštění: node netlify/test_obnova.mjs */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
const pamet = new Map();
/* Pojistka 2 se zkouší simulovaným výpadkem: zápis do úložiště tohoto jména
 * vyhodí chybu. Nastavuje se jen na dobu jednoho požadavku. */
globalThis.__SELHAT_ZAPIS = null;
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) {
    if (globalThis.__SELHAT_ZAPIS === nazev) throw new Error('simulovaný výpadek úložiště ' + nazev);
    pamet.set(nazev + '/' + k, JSON.stringify(v));
  },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || '')))
    .map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});

import './pomoc_test_admin.mjs'; // K40-S4: výchozí smyšlený ADMIN_EMAIL dřív než sdilene.mjs
import prihlaseni from './functions/prihlaseni.mjs';
import uzivatele from './functions/uzivatele.mjs';
import program from './functions/program.mjs';
import firma from './functions/firma.mjs';
import zakazky from './functions/zakazky.mjs';
import zaloha from './functions/zaloha.mjs';
import zalohaVynuceno from './functions/zaloha_vynuceno.mjs';
import obnova from './functions/obnova.mjs';
import { ctiOtisk } from './lib/zalohovani.mjs';
import odhlaseni from './functions/odhlaseni.mjs';
import ja from './functions/ja.mjs';
import slovnikFn from './functions/slovnik.mjs';
import { ADMIN_EMAIL, SMAZANI_ULOZISTE } from './lib/sdilene.mjs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
Object.assign(globalThis, require('../src/format.js'), require('../src/engine.js'), require('../src/engine_proj.js'),
  require('../src/techspec.js'), require('../src/sleva.js'), require('../src/zaokrouhleni.js'), require('../src/zamek.js'));
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');
const fmod = require('../src/firma.js');
const zm = require('../src/zamek.js');
/* Zámek jako v aplikaci (zamek_ui.js): nese číslo z papíru. Od 23. 9. 2026
 * (nález B61) server nový zámek bez něj odmítne. Výslovně zadané `cislo`
 * v testu přebije výchozí. */
const zamkniJakoAplikace = (z, v, info) => zm.zamkniVariantu(v,
  Object.assign({ cislo: zm.variantaCislo(z, v) }, info || {}));


let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info : JSON.stringify(info))); } };
/* NN B237: razítko verze jako skutečný klient (netlify/pomoc_razitko.mjs). */
import { doplnRazitko } from './pomoc_razitko.mjs';
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST',
  headers: cookie ? { cookie } : {}, body: JSON.stringify(doplnRazitko(url, telo, pamet)) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
const ulz = (n) => globalThis.__TEST_ULOZISTE(n);
/* #522: otisk je od v26.10.8 manifest + části — test čte otisk složený (ctiOtisk). */
const ctiOt = (k) => ctiOtisk(ulz('zalohy'), k);
/* K3-N4 (O7, 20. 10. 2026): vynucený otisk má limit 1 za 10 minut. Sada
 * jich pořizuje několik za sebou — každý „o 11 minut později": hodiny se
 * posunou jen na dobu požadavku (klíč otisku i limit počítají z Date.now). */
let posunHodin = 0;
/* K4-N23 (O8): den posunutých hodin z doby požadavku — klíč otisku se
 * porovnává s ním, ne s dnes() (skutečné hodiny). Jinak test kolem půlnoci
 * UTC (posun +11 min za volání) padal: otisk už „zítra“, dnes() ještě dnes. */
let denPosunuty = null;
const postVynuceny = async (ck) => {
  posunHodin += 11 * 60000;
  const puv = Date.now; Date.now = () => puv.call(Date) + posunHodin;
  denPosunuty = new Date(Date.now()).toISOString().slice(0, 10);
  try { return await (await post(zalohaVynuceno, 'http://x/api/zaloha_vynuceno', {}, ck)).json(); }
  finally { Date.now = puv; }
};
const kopie = (x) => JSON.parse(JSON.stringify(x));
const obnov = (telo, cookie) => post(obnova, 'http://x/api/obnova', telo, cookie);
const obnovJson = async (telo, cookie) => (await obnov(telo, cookie)).json();
const dnes = () => new Date().toISOString().slice(0, 10);

/* ---- 0) příprava: administrátor, obchodník, ceník, firma, dvě zakázky ---- */
const r1 = await post(prihlaseni, 'http://x/api/prihlaseni', { email: ADMIN_EMAIL, heslo: 'Docasne.Heslo.123' });
const cookie = (r1.headers.get('set-cookie') || '').split(';')[0];
test('administrátor se přihlásí (bootstrap)', (await r1.json()).ok === true);
const z1 = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'obchodnik@priklad.cz', jmeno: 'Test Obchodník', role: 'Obchodník', heslo: 'ObchodHeslo1' }, cookie)).json();
test('obchodník založen', z1.ok === true, z1);
const r2 = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'obchodnik@priklad.cz', heslo: 'ObchodHeslo1' });
const cookieObch = (r2.headers.get('set-cookie') || '').split(';')[0];

const pub = await (await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0.1, maxGlobalni: 0.3, stropy: { 'Obchodník': 0.05 } }, poznamka: 'první verze' }, cookie)).json();
test('ceník zveřejněn (verze 1)', pub.ok && pub.verze === 1, pub);
const SKUT = fmod.firmaDefault(); delete SKUT.ukazkove;
SKUT.nazev = 'Zkušební firma pro obnovu s.r.o.'; SKUT.ico = '12345678';
test('firma zveřejněna', (await (await post(firma, 'http://x/api/firma', { udaje: SKUT }, cookie)).json()).ok === true);

/* Rozměry šachty (B137, 12. 10. 2026): nová zakázka začíná s nulovými
 * rozměry a nový zámek z nich server neuloží (zrcadlo zábrany „rozmery").
 * Fixtura proto nese rozměry vyplněné, jako by je zadal obchodník. */
const novaZak = (cislo, nazev) => { const z = zk.novaZakazka(); z.cislo = cislo; z.nazevAkce = nazev;
  Object.assign(z.varianty[0].data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2 }); return z; };
const zakA = novaZak('2026 - OPR - CN - 0777', 'Zakázka A');
const zakB = novaZak('2026 - OPR - CN - 0778', 'Zakázka B');
const ulA = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zakA }, cookieObch)).json();
const ulB = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zakB }, cookieObch)).json();
test('dvě zakázky uložené online', ulA.ok && ulB.ok && !!ulA.soubor && !!ulB.soubor, [ulA, ulB]);
const A = 'z/' + ulA.soubor, B = 'z/' + ulB.soubor;

/* ---- 1) záloha ke stažení + serverový otisk ---- */
const zalSoubor = (await (await get(zaloha, 'http://x/api/zaloha', cookie)).json()).zaloha;
test('záloha ke stažení nese obě zakázky a účty bez hesel',
  Object.keys(zalSoubor.zakazky).length === 2 && zalSoubor.uzivatele.length === 2
  && zalSoubor.uzivatele.every(u => u.heslo === undefined));
const vyn = await postVynuceny(cookie);
/* #151 N1 (19. 10. 2026): vynucený otisk má vlastní slot s časem, noční den nepřepíše. */
test('serverový otisk pořízen pod dnešním dnem (vlastní slot s časem, #151 N1)',
  vyn.ok && /^\d{4}-\d{2}-\d{2}T\d{6}-rucne$/.test(vyn.den) && vyn.den.startsWith(denPosunuty + 'T'), [vyn, denPosunuty]);
const otiskDen = vyn.den;
const otiskPuvodni = kopie(await ctiOt(otiskDen));

/* ---- 2) ochrany vstupu ---- */
const platnyNahled = { zdroj: { soubor: zalSoubor }, rezim: 'doplnit', nahled: true };
test('bez přihlášení 401', (await obnov(platnyNahled)).status === 401);
test('obchodník 403 (i na náhled)', (await obnov(platnyNahled, cookieObch)).status === 403);
test('GET se odmítne (405)', (await get(obnova, 'http://x/api/obnova', cookie)).status === 405);
test('cizí soubor 400', (await obnov({ zdroj: { soubor: { foo: 1, bar: [] } }, rezim: 'doplnit', nahled: true }, cookie)).status === 400);
test('soubor bez razítka pořízení 400',
  (await obnov({ zdroj: { soubor: { zakazky: {} } }, rezim: 'doplnit', nahled: true }, cookie)).status === 400);
test('neznámý režim 400', (await obnov({ zdroj: { soubor: zalSoubor }, rezim: 'smazat', nahled: true }, cookie)).status === 400);
test('neznámá část 400', (await obnov({ ...platnyNahled, casti: ['hesla'] }, cookie)).status === 400);
test('neexistující otisk 404', (await obnov({ zdroj: { otisk: '1999-01-01' }, rezim: 'doplnit', nahled: true }, cookie)).status === 404);
test('otisk se špatným klíčem 400', (await obnov({ zdroj: { otisk: '../x' }, rezim: 'doplnit', nahled: true }, cookie)).status === 400);
test('chybějící zdroj 400', (await obnov({ rezim: 'doplnit', nahled: true }, cookie)).status === 400);
const bezPotvrzeni = await obnov({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit' }, cookie);
test('ostrá obnova bez potvrzení se odmítne (428)', bezPotvrzeni.status === 428);
/* Otisky před obnovou mají od 9. 9. 2026 klíč s časem (B28) — hledají se
 * podle přípony, ne podle jednoho pevného jména. */
const otiskyPredObnovou = async () => (await ulz('zalohy').seznam()).filter(k => /-pred-obnovou$/.test(k));
const PRED_OBNOVOU = /^\d{4}-\d{2}-\d{2}T\d{6}-pred-obnovou$/;
test('a bez potvrzení nevznikl ani otisk před obnovou', (await otiskyPredObnovou()).length === 0);

/* ---- 3) simulovaná ztráta ---- */
await ulz('zakazky').smaz(A);
const rejPo = (await ulz('zakazky').cti('_rejstrik'));
await ulz('zakazky').zapis('_rejstrik', { ...rejPo, zakazky: rejPo.zakazky.filter(z => z.soubor !== ulA.soubor) });
const HAVARIE = kopie(SKUT); HAVARIE.nazev = 'Po havárii s.r.o.';
await post(firma, 'http://x/api/firma', { udaje: HAVARIE }, cookie);
await ulz('uzivatele').smaz('obchodnik@priklad.cz');
test('ztráta nastala: zakázka A pryč, firma přepsaná, obchodník pryč',
  (await ulz('zakazky').cti(A)) === null && (await ulz('program').cti('firma')).udaje.nazev === 'Po havárii s.r.o.'
  && (await ulz('uzivatele').cti('obchodnik@priklad.cz')) === null);

/* ---- 4) náhled ze souboru: čísla + nic nezapsal ---- */
const n1 = await obnovJson(platnyNahled, cookie);
test('náhled odpoví ok a označí se jako náhled', n1.ok === true && n1.nahled === true, n1);
test('náhled: zakázky 1 nová, 1 beze změny', n1.casti.zakazky.nove === 1 && n1.casti.zakazky.bezeZmeny === 1, n1.casti.zakazky);
test('náhled: firma se v režimu doplnit přeskočí s důvodem',
  n1.casti.firma.preskocene === 1 && /doplnit/.test(n1.casti.firma.duvody[0].duvod), n1.casti.firma);
test('náhled: účty ze souboru se přeskočí a řekne se proč (chybí otisk hesla)',
  n1.casti.uzivatele.preskocene === 2 && n1.casti.uzivatele.nove === 0
  && n1.casti.uzivatele.duvody.every(d => /otisk/.test(d.duvod)), n1.casti.uzivatele);
test('náhled: rejstřík by měl 2 zakázky a není přestavený', n1.rejstrik.zakazek === 2 && n1.rejstrik.prestaven === false, n1.rejstrik);
test('náhled sám nic nezapsal', (await ulz('zakazky').cti(A)) === null
  && (await ulz('program').cti('firma')).udaje.nazev === 'Po havárii s.r.o.'
  && (await otiskyPredObnovou()).length === 0 && n1.otiskPred === null);

/* ---- 5) obnova „doplnit" ze souboru ---- */
const o1 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
test('obnova doplnit proběhla', o1.ok === true && o1.nahled === false, o1);
test('zakázka A je zpátky beze změny', JSON.stringify(await ulz('zakazky').cti(A)) === JSON.stringify(zalSoubor.zakazky[ulA.soubor]));
test('doplnit nepřepíše novější ruční změnu (firma zůstala „Po havárii")',
  (await ulz('program').cti('firma')).udaje.nazev === 'Po havárii s.r.o.' && o1.casti.firma.preskocene === 1);
const rej1 = await ulz('zakazky').cti('_rejstrik');
test('rejstřík se přestavil ze skutečného obsahu (2 zakázky, A i B)',
  rej1.zakazky.length === 2 && rej1.zakazky.some(z => z.soubor === ulA.soubor) && rej1.zakazky.some(z => z.soubor === ulB.soubor)
  && o1.rejstrik.prestaven === true, rej1);
test('rejstřík nese číslo a název obnovené zakázky',
  rej1.zakazky.some(z => z.soubor === ulA.soubor && z.cislo === zakA.cislo && z.nazevAkce === 'Zakázka A'));
const pred = await ctiOt(String(o1.otiskPred));
test('před obnovou vznikl otisk pod vlastním klíčem s časem (B28) a hlásí se v odpovědi',
  !!pred && PRED_OBNOVOU.test(o1.otiskPred) && o1.otiskPred.startsWith(dnes() + 'T'), o1.otiskPred);
test('otisk před obnovou nese stav PŘED obnovou (firma „Po havárii", bez zakázky A)',
  pred.firma.udaje.nazev === 'Po havárii s.r.o.' && !(ulA.soubor in pred.zakazky) && pred.zdroj === 'pred-obnovou' && pred.kdo === ADMIN_EMAIL);
test('dnešní otisk zůstal nedotčený (žádná kolize klíčů)',
  JSON.stringify(await ctiOt(otiskDen)) === JSON.stringify(otiskPuvodni));
const seznamOt = await (await get(zalohaVynuceno, 'http://x/api/zaloha_vynuceno', cookie)).json();
test('přehled otisků ukazuje i otisk před obnovou',
  seznamOt.otisky.some(o => o.den === o1.otiskPred && o.zdroj === 'pred-obnovou'), seznamOt.otisky.map(o => o.den));
test('účty ze souboru se ani ostrou obnovou nezaložily',
  (await ulz('uzivatele').cti('obchodnik@priklad.cz')) === null && o1.casti.uzivatele.preskocene === 2);
test('odpověď upozorní na slot otisku před obnovou', o1.upozorneni.some(u => /pred-obnovou/.test(u)));

/* ---- 6) obnova „přepsat" ze souboru vrátí stav ze zálohy ---- */
const o2 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie);
test('přepsat vrátí firmu ze zálohy', o2.ok && o2.casti.firma.prepsane === 1
  && (await ulz('program').cti('firma')).udaje.nazev === SKUT.nazev, o2.casti.firma);
test('obnova po částech se nedotkne ostatního (zakázky v odpovědi nejsou)', o2.casti.zakazky === undefined);

/* ---- 7) novější ruční změna zakázky: doplnit ji nechá, přepsat vrátí ----
 * Od kroku 3 obchodníkův účet neexistuje (ztráta), takže jeho relace
 * správně neprojde — ukládá administrátor. */
const zakA2 = kopie(await ulz('zakazky').cti(A)); zakA2.nazevAkce = 'Ručně upraveno po záloze';
test('ruční změna zakázky A se uloží', (await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zakA2 }, cookie)).json()).ok === true);
const o3 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('doplnit nepřepíše novější ruční změnu zakázky',
  (await ulz('zakazky').cti(A)).nazevAkce === 'Ručně upraveno po záloze' && o3.casti.zakazky.preskocene === 1, o3.casti.zakazky);
const o4 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('přepsat vrátí zakázku ze zálohy',
  (await ulz('zakazky').cti(A)).nazevAkce === 'Zakázka A' && o4.casti.zakazky.prepsane === 1, o4.casti.zakazky);

/* ---- 8) obnova nikdy nemaže: záznam mimo zálohu zůstane ---- */
const zakC = novaZak('2026 - OPR - CN - 0779', 'Zakázka C (po záloze)');
const ulC = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zakC }, cookie)).json();
test('zakázka C se uložila', ulC.ok === true && !!ulC.soubor, ulC);
const o5 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
test('přepsat neodstraní zakázku, která v záloze není', o5.ok && (await ulz('zakazky').cti('z/' + ulC.soubor)) !== null);
const rej5 = await ulz('zakazky').cti('_rejstrik');
test('a rejstřík ji dál eviduje (3 zakázky)', rej5.zakazky.length === 3 && rej5.zakazky.some(z => z.soubor === ulC.soubor), rej5.zakazky.map(z => z.soubor));

/* ---- 9) uzamčené nabídky se nepřepíšou ani v režimu přepsat ---- */
const zakBz = kopie(await ulz('zakazky').cti(B));
zamkniJakoAplikace(zakBz, zakBz.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Test' });
test('zakázka B se uloží se zámkem', (await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zakBz }, cookie)).json()).ok === true);
const n9 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', nahled: true, casti: ['zakazky'] }, cookie);
test('náhled: obnova ze zálohy před zámkem by zámek sundala → B přeskočena s důvodem',
  n9.casti.zakazky.preskocene === 1 && n9.casti.zakazky.duvody.some(d => d.klic === B && /uzam/.test(d.duvod)), n9.casti.zakazky);
const o9 = await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('ostrá obnova B přeskočí a zámek zůstane',
  o9.casti.zakazky.preskocene === 1 && !!(await ulz('zakazky').cti(B)).varianty[0].zamek.zamceno);
const zalPoZamku = (await (await get(zaloha, 'http://x/api/zaloha', cookie)).json()).zaloha;
const zalZmenena = kopie(zalPoZamku);
zalZmenena.zakazky[ulB.soubor].varianty[0].data.ock.zadani.sirka = 9.99;
const o9b = await obnovJson({ zdroj: { soubor: zalZmenena }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('záloha se změněnými daty uzamčené nabídky se u B přeskočí',
  o9b.casti.zakazky.preskocene === 1 && /uzam|odeslan/.test(o9b.casti.zakazky.duvody[0].duvod)
  && (await ulz('zakazky').cti(B)).varianty[0].data.ock.zadani.sirka !== 9.99, o9b.casti.zakazky);
test('rejstřík po přeskočení nemá sirotka a B v něm zůstává',
  (await ulz('zakazky').cti('_rejstrik')).zakazky.filter(z => z.soubor === ulB.soubor).length === 1);

/* ---- 10) účty se obnoví jen z otisku — včetně otisků hesel ---- */
const n10 = await obnovJson({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', nahled: true, casti: ['uzivatele'] }, cookie);
test('náhled z otisku: obchodník by se založil, administrátor beze změny',
  n10.casti.uzivatele.nove === 1 && n10.casti.uzivatele.bezeZmeny === 1 && n10.zdroj.typ === 'otisk', n10.casti.uzivatele);
/* B77 (13. 10. 2026, rozhodnutí J. V.): obnova účtů z otisku přepisuje
 * otisky hesel — kdo má jen cookie správce, vrátil by kolegovi starší heslo.
 * Ostrá obnova části „uzivatele" z otisku proto chce vlastní heslo správce.
 * Odmítnutí nesmí nic zapsat ani pořídit otisk před obnovou. Náhled a soubor
 * (účty se z něj nezapisují) heslo nechtějí. Před opravou: 200 bez hesla. */
{
  const otiskuPred = (await otiskyPredObnovou()).length;
  const bez = await obnov({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['uzivatele'] }, cookie);
  const bezT = await bez.json();
  test('B77 (d): obnova účtů z otisku bez hesla správce → 401 s kódem hesloSpravce',
    bez.status === 401 && bezT.kod === 'hesloSpravce', bez.status + ' ' + JSON.stringify(bezT));
  const spatne = await obnov({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Urcite.Spatne1' }, cookie);
  test('B77 (d): se špatným heslem → 401', spatne.status === 401, spatne.status);
  test('B77 (d): po odmítnutí se účet neobnovil', !(await ulz('uzivatele').cti('obchodnik@priklad.cz')));
  test('B77 (d): a nevznikl otisk před obnovou', (await otiskyPredObnovou()).length === otiskuPred);
  const vsechny = await obnov({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
  test('B77 (d): i obnova všech částí z otisku (účty v nich) bez hesla → 401', vsechny.status === 401, vsechny.status);
  const nahl = await obnov({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', nahled: true, casti: ['uzivatele'] }, cookie);
  test('B77 (d): náhled účtů heslo nechce (200)', nahl.status === 200, nahl.status);
  const jine = await obnov({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie);
  test('B77 (d): obnova jiné části z otisku heslo nechce (200)', jine.status === 200, jine.status);
}
const o10 = await obnovJson({ zdroj: { otisk: otiskDen }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
const obchZpet = await ulz('uzivatele').cti('obchodnik@priklad.cz');
test('z otisku se obchodník obnovil i s otiskem hesla', o10.ok && !!obchZpet && typeof obchZpet.heslo === 'string' && obchZpet.heslo.includes(':'));
const r3 = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'obchodnik@priklad.cz', heslo: 'ObchodHeslo1' });
test('obnovený obchodník se přihlásí původním heslem', r3.status === 200 && (await r3.json()).ok === true);
test('obnova z otisku před obnovou jde taky (je to platný zdroj)',
  (await obnovJson({ zdroj: { otisk: o1.otiskPred }, rezim: 'doplnit', nahled: true }, cookie)).ok === true);

/* ---- 11) pojistka 2: když se otisk před obnovou nepovede, nic se nezapíše ---- */
const HAVARIE2 = kopie(SKUT); HAVARIE2.nazev = 'Druhá havárie s.r.o.';
await post(firma, 'http://x/api/firma', { udaje: HAVARIE2 }, cookie);
globalThis.__SELHAT_ZAPIS = 'zalohy';
const o11 = await obnov({ zdroj: { soubor: zalSoubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
globalThis.__SELHAT_ZAPIS = null;
test('bez otisku se obnova neprovede (500) a řekne to', o11.status === 500 && /NEPROVEDLA/.test((await o11.json()).chyba));
test('a databáze zůstala, jak byla', (await ulz('program').cti('firma')).udaje.nazev === 'Druhá havárie s.r.o.');

/* ---- 12) hlavní administrátor se obnovou nedá vypnout ---- */
const otiskVypnuty = kopie(await ctiOt(otiskDen));
otiskVypnuty.uzivatele = otiskVypnuty.uzivatele.map(u => (u.email === ADMIN_EMAIL ? { ...u, aktivni: false } : u));
await ulz('zalohy').zapis('2026-01-01', otiskVypnuty);
await obnovJson({ zdroj: { otisk: '2026-01-01' }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
test('hlavní administrátor zůstává aktivní i po obnově z otisku, kde byl vypnutý',
  (await ulz('uzivatele').cti(ADMIN_EMAIL)).aktivni === true);

/* ---- 13) obnova po dávkách (soubor větší než jeden požadavek, 7. 9. 2026 večer) ----
 * Netlify přijme ~6 MB; záloha se šablonami a přílohami má i 20 MB. Klient
 * ji dělí: 'zacatek' pořídí otisk a vydá obnovaId, dávky nesou obnovaId
 * (bez dalšího otisku, bez přestavby rejstříku), 'konec' přestaví rejstřík
 * a vrátí součet. */
const HAV3 = kopie(SKUT); HAV3.nazev = 'Třetí havárie s.r.o.';
await post(firma, 'http://x/api/firma', { udaje: HAV3 }, cookie);
await ulz('zakazky').smaz(A);
const rej13 = await ulz('zakazky').cti('_rejstrik');
await ulz('zakazky').zapis('_rejstrik', { ...rej13, zakazky: rej13.zakazky.filter(z => z.soubor !== ulA.soubor) });
const hlava = { porizena: zalSoubor.porizena, zdroj: zalSoubor.zdroj };
test('zacatek bez potvrzení se odmítne (428)',
  (await obnov({ faze: 'zacatek', rezim: 'prepsat' }, cookie)).status === 428);
const zac = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
test('zacatek vydá token a pořídí otisk před obnovou', zac.ok && /^[0-9a-f]{32}$/.test(zac.obnovaId)
  && PRED_OBNOVOU.test(zac.otiskPred), zac);
const predDavkami = kopie(await ctiOt(zac.otiskPred));
test('otisk před obnovou nese stav před dávkami (firma „Třetí havárie", bez A)',
  predDavkami.firma.udaje.nazev === HAV3.nazev && !(ulA.soubor in predDavkami.zakazky));
test('dávka s cizím tokenem 403',
  (await obnov({ obnovaId: 'f'.repeat(32), zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie)).status === 403);
test('dávka s nesmyslným tokenem 400',
  (await obnov({ obnovaId: '../x', zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie)).status === 400);
test('dávka s jiným režimem než zahájená obnova 400',
  (await obnov({ obnovaId: zac.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } }, rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie)).status === 400);
const d1 = await obnovJson({ obnovaId: zac.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } }, rezim: 'prepsat', casti: ['firma'], potvrzeni: 'OBNOVIT' }, cookie);
test('dávka 1 (firma) zapsala a hlásí pořadí', d1.ok && d1.davka === 1 && d1.casti.firma.prepsane === 1
  && (await ulz('program').cti('firma')).udaje.nazev === SKUT.nazev, d1);
test('dávka nepořizuje další otisk (stav před obnovou zůstal)',
  JSON.stringify(await ctiOt(zac.otiskPred)) === JSON.stringify(predDavkami));
const d2 = await obnovJson({ obnovaId: zac.obnovaId, zdroj: { soubor: { ...hlava, zakazky: { [ulA.soubor]: zalSoubor.zakazky[ulA.soubor] } } }, rezim: 'prepsat', casti: ['zakazky'], potvrzeni: 'OBNOVIT' }, cookie);
test('dávka 2 (zakázka A) zapsala, rejstřík ještě nestaví', d2.ok && d2.davka === 2 && d2.casti.zakazky.nove === 1
  && d2.rejstrik.prestaven === false && (await ulz('zakazky').cti(A)) !== null
  && !(await ulz('zakazky').cti('_rejstrik')).zakazky.some(z => z.soubor === ulA.soubor), d2);
const kon = await obnovJson({ faze: 'konec', obnovaId: zac.obnovaId }, cookie);
test('konec přestaví rejstřík a vrátí součet obou dávek', kon.ok && kon.davek === 2
  && kon.souhrn.nove === 1 && kon.souhrn.prepsane === 1 && kon.rejstrik.prestaven === true
  && (await ulz('zakazky').cti('_rejstrik')).zakazky.some(z => z.soubor === ulA.soubor), kon);
test('po konci token neplatí (403)', (await obnov({ faze: 'konec', obnovaId: zac.obnovaId }, cookie)).status === 403);
/* Vypršelý token. UPRAVENO 14. 9. 2026 (nález B49): platnost se počítá od
 * POSLEDNÍ ČINNOSTI, ne od začátku — velká obnova po dávkách hodinu klidně
 * přesáhne a dosud vypršela uprostřed práce. Zestárnout musí obojí, jinak
 * token žije dál (a právě tak se ta změna pozná). */
const zac2 = await obnovJson({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
const tokenZaznam = await ulz('zalohy').cti('obnova-' + zac2.obnovaId);
const stary = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
await ulz('zalohy').zapis('obnova-' + zac2.obnovaId, { ...tokenZaznam, zacatek: stary, naposled: stary });
test('vypršelý token 410',
  (await obnov({ obnovaId: zac2.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } }, rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie)).status === 410);
test('obchodník zacatek nezahájí (403)',
  (await obnov({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookieObch)).status === 403);

/* ---- 14) záloha z jiného webu (schaftscalc → engscalc) se neodmítá, ale upozorní ---- */
const cizi = await (await obnova(new Request('http://x/api/obnova', { method: 'POST',
  headers: { cookie, host: 'engscalc.netlify.app' },
  body: JSON.stringify({ zdroj: { soubor: { ...zalSoubor, zdroj: 'schaftscalc.netlify.app' } }, rezim: 'doplnit', nahled: true }) }))).json();
test('náhled zálohy z jiného webu projde a upozorní na původ',
  cizi.ok === true && cizi.zdroj.web === 'schaftscalc.netlify.app'
  && cizi.upozorneni.some(u => /jiného webu/.test(u) && /schaftscalc/.test(u) && /engscalc/.test(u)), cizi.upozorneni);
const domaci = await (await obnova(new Request('http://x/api/obnova', { method: 'POST',
  headers: { cookie, host: 'engscalc.netlify.app' },
  body: JSON.stringify({ zdroj: { soubor: { ...zalSoubor, zdroj: 'engscalc.netlify.app' } }, rezim: 'doplnit', nahled: true }) }))).json();
test('záloha z téhož webu bez upozornění na původ', domaci.ok && !domaci.upozorneni.some(u => /jiného webu/.test(u)));

/* ===== bezpečnostní audit 9. 9. 2026: B27, B28, B30, B31, B32 =====
 * Každý test posílá přesně to, co by poslal upravený klient nebo druhý
 * správce — obnova je jediná cesta, která umí přepsat celou databázi. */

/* ---- B28) souběh a opakování obnovy: zámek „obnova běží" ---- */
console.log('\n===== B28: souběh obnov =====');
const zacA = await obnovJson({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
test('B28: vypršelý token z kroku 13 novému začátku nebrání a uklidí se', zacA.ok === true
  && (await ulz('zalohy').cti('obnova-' + zac2.obnovaId)) === null, zacA);
const pocetPredA = (await otiskyPredObnovou()).length;
const druhy = await obnov({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
const druhyTelo = await druhy.json();
test('B28: druhý zacatek během živého tokenu → 409 s tím, kdo a kdy obnovu zahájil', druhy.status === 409
  && !!druhyTelo.obnovaBezi && druhyTelo.obnovaBezi.kdo === ADMIN_EMAIL && druhyTelo.obnovaBezi.obnovaId === zacA.obnovaId
  && /zahájil/.test(druhyTelo.chyba), druhyTelo);
test('B28: jednorázová obnova během živého tokenu → 409',
  (await obnov({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie)).status === 409);
test('B28: náhled během živého tokenu projde (nic nezapisuje)',
  (await obnovJson({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit', nahled: true, casti: ['firma'] }, cookie)).ok === true);
test('B28: odmítnuté obnovy nepořídily žádný další otisk před obnovou (cesta zpátky nepřepsána)',
  (await otiskyPredObnovou()).length === pocetPredA && (await ulz('zalohy').cti(zacA.otiskPred)) !== null);

const z2 = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'spravce2@priklad.cz', jmeno: 'Druhý správce', role: 'Administrátor', heslo: 'SpravceHeslo2', hesloSpravce: 'Docasne.Heslo.123' }, cookie)).json();
test('vedlejší správce založen', z2.ok === true, z2);
const r4 = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'spravce2@priklad.cz', heslo: 'SpravceHeslo2' });
const cookieAdmin2 = (r4.headers.get('set-cookie') || '').split(';')[0];
test('B28: vedlejší správce nezahájí obnovu přes cizí rozpracovanou (409)',
  (await obnov({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookieAdmin2)).status === 409);
test('B28: cizí rozpracovanou obnovu nedokončí (403)',
  (await obnov({ faze: 'konec', obnovaId: zacA.obnovaId }, cookieAdmin2)).status === 403);
const zrus = await obnovJson({ faze: 'zrusit', obnovaId: zacA.obnovaId }, cookieAdmin2);
test('B28: ale smí ji zahodit — rejstřík se přestaví, token zmizí, odpověď ukáže otisk', zrus.ok === true && zrus.faze === 'zrusit'
  && zrus.rejstrik.prestaven === true && zrus.otiskPred === zacA.otiskPred
  && (await ulz('zalohy').cti('obnova-' + zacA.obnovaId)) === null, zrus);
test('B28: zahození neznámého tokenu 404', (await obnov({ faze: 'zrusit', obnovaId: 'a'.repeat(32) }, cookie)).status === 404);
test('B28: zahození s nesmyslným tokenem 400', (await obnov({ faze: 'zrusit', obnovaId: '../x' }, cookie)).status === 400);
const zacB = await obnovJson({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookieAdmin2);
test('B28: po zahození jde zahájit znovu', zacB.ok === true, zacB);
const konB = await obnovJson({ faze: 'konec', obnovaId: zacB.obnovaId }, cookieAdmin2);
const zacC = await obnovJson({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
test('B28: po konci jde zahájit znovu', konB.ok === true && zacC.ok === true, [konB, zacC]);
test('B28: a uzavřít', (await obnovJson({ faze: 'konec', obnovaId: zacC.obnovaId }, cookie)).ok === true);

/* T3 #549 (2. 11. 2026): kontrola zámku PŘED zápisem tokenu. Kontrola po
 * zápisu (SEC-M8 #542) ustoupí jen tokenu se STARŠÍM časem začátku; živý
 * token z instance s hodinami napřed (nebo z téže milisekundy s větším id)
 * by prošel a vznikly by dvě obnovy nad jednou databází. Tyhle případy
 * chytá jen předběžná kontrola — test ji vyvolá (mutace B28). */
{
  const s = await ulz('zalohy');
  const cizi = 'f'.repeat(32);
  const ted = new Date().toISOString();
  await s.zapis('obnova-' + cizi, { id: cizi, kdo: 'spravce2@priklad.cz', zacatek: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    naposled: ted, rezim: 'doplnit', otiskPred: zacC.otiskPred, davek: 1,
    souhrn: { nove: 0, prepsane: 0, bezeZmeny: 0, preskocene: 0 } });
  const predOtisky = (await otiskyPredObnovou()).length;
  const r = await obnov({ faze: 'zacatek', rezim: 'doplnit', potvrzeni: 'OBNOVIT' }, cookie);
  const t = await r.json();
  test('B28: zacatek při živém tokenu s pozdějším časem začátku (hodiny jiné instance napřed) → 409',
    r.status === 409 && !!t.obnovaBezi && t.obnovaBezi.obnovaId === cizi, t);
  test('B28: jednorázová obnova při témže tokenu → 409',
    (await obnov({ zdroj: { soubor: zalSoubor }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie)).status === 409);
  test('B28: žádný nový otisk před obnovou ani druhý token',
    (await otiskyPredObnovou()).length === predOtisky
    && JSON.stringify(await s.seznam('obnova-')) === JSON.stringify(['obnova-' + cizi]));
  await s.smaz('obnova-' + cizi);
}

/* ---- B27) účty a podpisy jen ze serverového otisku; hlavní účet jen on sám ---- */
console.log('\n===== B27: účty a podpisy =====');
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const adminSrv = kopie(await ulz('uzivatele').cti(ADMIN_EMAIL));
const podvrh = kopie(zalSoubor);
podvrh.uzivatele = [{ email: ADMIN_EMAIL, jmeno: 'Podvrh', role: 'Administrátor', aktivni: true, heslo: 'aa:bb' },
                    { email: 'novy@priklad.cz', jmeno: 'Nový', role: 'Obchodník', aktivni: true, heslo: 'cc:dd' }];
podvrh.podpisy = { [ADMIN_EMAIL]: { obrazek: PNG }, 'obchodnik@priklad.cz': { obrazek: PNG } };
const o27 = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele', 'podpisy'] }, cookieAdmin2);
test('B27: vedlejší správce ze souboru hlavní účet nepřepíše — účty ze souboru se přeskočí s důvodem',
  o27.ok === true && o27.casti.uzivatele.preskocene === 2 && o27.casti.uzivatele.nove === 0 && o27.casti.uzivatele.prepsane === 0
  && o27.casti.uzivatele.duvody.every(d => /otisk/.test(d.duvod))
  && JSON.stringify(await ulz('uzivatele').cti(ADMIN_EMAIL)) === JSON.stringify(adminSrv), o27.casti.uzivatele);
test('B27: podpisy ze souboru se nezapíšou (ani hlavního účtu)',
  o27.casti.podpisy.preskocene === 2 && (await ulz('podpisy').cti(ADMIN_EMAIL)) === null
  && (await ulz('podpisy').cti('obchodnik@priklad.cz')) === null, o27.casti.podpisy);
test('B27: odpověď na to upozorní', o27.upozorneni.some(u => /otisk/.test(u)));
test('B27: účet ze souboru nevznikne ani hlavnímu správci',
  (await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'] }, cookie)).casti.uzivatele.nove === 0
  && (await ulz('uzivatele').cti('novy@priklad.cz')) === null);

const otiskPodvrh = kopie(await ctiOt(otiskDen));
otiskPodvrh.uzivatele = otiskPodvrh.uzivatele
  .map(u => (u.email === ADMIN_EMAIL ? { ...u, heslo: 'aa:bb', jmeno: 'Podvrh' } : u))
  .concat([{ email: 'buh@priklad.cz', jmeno: 'X', role: 'Bůh', aktivni: true, heslo: 'aa:bb' },
           { email: 'ne mail', jmeno: 'X', role: 'Obchodník', aktivni: true, heslo: 'aa:bb' }]);
otiskPodvrh.podpisy = { [ADMIN_EMAIL]: { obrazek: PNG },
                        'obchodnik@priklad.cz': { obrazek: 'data:image/svg+xml;base64,PHN2Zz4=' },
                        'spravce2@priklad.cz': { obrazek: PNG } };
await ulz('zalohy').zapis('2026-01-02', otiskPodvrh);
const o27b = await obnovJson({ zdroj: { otisk: '2026-01-02' }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele', 'podpisy'], hesloSpravce: 'SpravceHeslo2' }, cookieAdmin2);
const u27 = o27b.casti.uzivatele;
test('B27: z otisku vedlejší správce hlavní účet nepřepíše (přeskočeno „jen on sám")',
  u27.duvody.some(d => d.klic === ADMIN_EMAIL && /jen on sám/.test(d.duvod))
  && JSON.stringify(await ulz('uzivatele').cti(ADMIN_EMAIL)) === JSON.stringify(adminSrv), u27);
test('B27: role mimo výčet se nezapíše',
  u27.duvody.some(d => d.klic === 'buh@priklad.cz' && /role/.test(d.duvod)) && (await ulz('uzivatele').cti('buh@priklad.cz')) === null);
test('B27: e-mail v neplatném tvaru se nezapíše', u27.duvody.some(d => d.klic === 'ne mail' && /tvar/.test(d.duvod)));
const p27 = o27b.casti.podpisy;
test('B27: podpis hlavního účtu z otisku vedlejší správce nezapíše',
  p27.duvody.some(d => d.klic === ADMIN_EMAIL && /jen on sám/.test(d.duvod)) && (await ulz('podpisy').cti(ADMIN_EMAIL)) === null, p27);
test('B32: podpis v jiném formátu než PNG/JPEG (SVG) se z otisku nezapíše',
  p27.duvody.some(d => d.klic === 'obchodnik@priklad.cz' && /PNG/.test(d.duvod))
  && (await ulz('podpisy').cti('obchodnik@priklad.cz')) === null, p27);
test('B27: platný podpis jiného účtu se z otisku zapíše', p27.nove === 1 && !!(await ulz('podpisy').cti('spravce2@priklad.cz')), p27);

/* ---- B32) zakázky a ceník ze zálohy procházejí stejnou kontrolou id jako při ukládání ---- */
console.log('\n===== B32: kontrola id v obnově =====');
const zalKid = kopie(zalSoubor);
const podvrhZak = kopie(zalSoubor.zakazky[ulA.soubor]);
podvrhZak.cislo = '2026 - OPR - CN - 0790';
const dz = podvrhZak.varianty[0].data;
dz.proj = dz.proj || {}; dz.proj.cenik = dz.proj.cenik || {};
dz.proj.cenik.vlastniPolozky = { zamereni: [{ kid: "pk1');fetch('/api/zaloha');//", nazev: 'x', typ: 'fix', cena: 1 }] };
zalKid.zakazky = { podvrh: podvrhZak };
const o32 = await obnovJson({ zdroj: { soubor: zalKid }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('B32: zakázka s podvrženým kid se z obnovy přeskočí s důvodem',
  o32.casti.zakazky.preskocene === 1 && /nepovoleném tvaru/.test(o32.casti.zakazky.duvody[0].duvod)
  && (await ulz('zakazky').cti('z/podvrh')) === null, o32.casti.zakazky);
const zalDupl = kopie(zalSoubor);
const duplZak = kopie(zalSoubor.zakazky[ulA.soubor]);
duplZak.varianty.push(kopie(duplZak.varianty[0]));
zalDupl.zakazky = { dupl: duplZak };
const o29 = await obnovJson({ zdroj: { soubor: zalDupl }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
test('B29: zakázka s duplicitním id varianty se z obnovy přeskočí',
  o29.casti.zakazky.preskocene === 1 && /duplicitní/.test(o29.casti.zakazky.duvody[0].duvod), o29.casti.zakazky);
const zalProg = kopie(zalSoubor);
zalProg.program.platny.cenikProj = { ...(zalProg.program.platny.cenikProj || {}), vlastniPolozky: { dpz: [{ kid: "pk1'", nazev: 'x', typ: 'fix' }] } };
const o26 = await obnovJson({ zdroj: { soubor: zalProg }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['program'] }, cookie);
test('B26: platný ceník s podvrženým kid se z obnovy přeskočí',
  o26.casti.program.preskocene === 1 && /trvalé položky/.test(o26.casti.program.duvody[0].duvod), o26.casti.program);

/* ---- B30/B31) smazané a archivované účty, verze hesla ---- */
console.log('\n===== B30/B31: smazané, archivované účty a verze hesla =====');
const sm = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'smaz', email: 'obchodnik@priklad.cz', i_se_zakazkami: true }, cookie)).json();
test('obchodník řádně smazán (zapsán do knihy smazaných)', sm.ok === true && sm.smazano === true, sm);
const o30 = await obnovJson({ zdroj: { otisk: otiskDen }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
test('B30: smazaný účet se z otisku neoživí a důvod říká, kdy a kdo ho smazal',
  o30.casti.uzivatele.duvody.some(d => d.klic === 'obchodnik@priklad.cz' && /smazán/.test(d.duvod) && d.duvod.includes(ADMIN_EMAIL))
  && (await ulz('uzivatele').cti('obchodnik@priklad.cz')) === null, o30.casti.uzivatele);
test('B30: smazaný obchodník se po obnově nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'obchodnik@priklad.cz', heslo: 'ObchodHeslo1' })).status === 401);

test('účty pro B30/B31 založeny',
  (await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'archiv@priklad.cz', jmeno: 'Archivovaný', role: 'Obchodník', heslo: 'ArchivHeslo1' }, cookie)).json()).ok === true
  && (await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'verze@priklad.cz', jmeno: 'Verze', role: 'Obchodník', heslo: 'VerzeHeslo1' }, cookie)).json()).ok === true);
const otiskB30 = await postVynuceny(cookie);
test('otisk s oběma účty činnými pořízen', otiskB30.ok === true, otiskB30);
test('archiv@ archivován', (await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'archiv@priklad.cz', archiv: true }, cookie)).json()).ok === true);
/* Od B76 (25. 9. 2026) má nový účet verzi hesla už od založení (čas
 * v milisekundách), reset ji zvedne o jedničku. */
const verzePredResetem = (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze;
test('verze@ dostal reset hesla (hesloVerze o jednu výš než při založení)',
  (await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'heslo', email: 'verze@priklad.cz', heslo: 'VerzeHeslo2', hesloSpravce: 'Docasne.Heslo.123' }, cookie)).json()).ok === true
  && verzePredResetem > 0 && (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze === verzePredResetem + 1);
const o31 = await obnovJson({ zdroj: { otisk: otiskB30.den }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
const arch = await ulz('uzivatele').cti('archiv@priklad.cz');
test('B30: archivovaný zůstane archivovaný a vypnutý i po „přepsat" z otisku, kde byl činný',
  arch.archiv === true && arch.aktivni === false && !!arch.archivKdy
  && o31.casti.uzivatele.duvody.some(d => d.klic === 'archiv@priklad.cz' && /drží server/.test(d.duvod)), [arch, o31.casti.uzivatele]);
/* Od B93 (#347, 15. 10. 2026) obnova, která účtu vrací jiné heslo, verzi
 * hesla ještě zvedne (+1 za reset, +1 za obnovu starého hesla). */
test('B31: hesloVerze po obnově z otisku neklesne (B93: obnova starého hesla ji zvedne o další jedničku)',
  (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze === verzePredResetem + 2 && o31.casti.uzivatele.prepsane >= 1, o31.casti.uzivatele);
/* B31 bez změny hesla (S10, 15. 10. 2026): verzi hesla zvedá i odhlášení
 * (B6) — heslo zůstane stejné, takže větev B93 (+1 za vrácené heslo) se
 * nespustí a „nikdy neklesne" drží jen max(server, otisk). Bez něj by
 * obnova z otisku pořízeného před odhlášením vrátila starší verzi a cookie,
 * kterou odhlášení odvolalo, by zase platila. */
{
  const otiskB31 = await postVynuceny(cookie);
  test('B31: otisk před odhlášením pořízen', otiskB31.ok === true, otiskB31);
  const pV = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'verze@priklad.cz', heslo: 'VerzeHeslo1' });
  const cV = (pV.headers.get('set-cookie') || '').split(';')[0];
  test('B31: verze@ se přihlásí heslem z otisku', pV.status === 200 && (await get(ja, 'http://x/api/ja', cV)).status === 200);
  const vPredOdhl = (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze;
  await post(odhlaseni, 'http://x/api/odhlaseni', {}, cV);
  const vPoOdhl = (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze;
  test('B31: odhlášení zvedne verzi a cookie odvolá', vPoOdhl === vPredOdhl + 1 && (await get(ja, 'http://x/api/ja', cV)).status === 401,
    { vPredOdhl, vPoOdhl });
  const oB31 = await obnovJson({ zdroj: { otisk: otiskB31.den }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
  test('B31: obnova z otisku před odhlášením proběhla', oB31.ok === true, oB31);
  test('B31: verze hesla se obnovou stejného hesla nesníží (drží verzi z odhlášení)',
    (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze === vPoOdhl, (await ulz('uzivatele').cti('verze@priklad.cz')).hesloVerze);
  test('B31: cookie odvolaná odhlášením po obnově neožije', (await get(ja, 'http://x/api/ja', cV)).status === 401);
}

console.log('\n===== B50: vědomě znovu založený účet obnova nepřeskakuje =====');

/* Knihu smazaných čte obnova, aby z otisku neoživila účet, který mezitím
 * někdo smazal (B30). Záznam v ní ale zůstával napořád — i když správce
 * tentýž e-mail vědomě založil znovu. Takový účet pak každá obnova potichu
 * přeskakovala: existoval, fungoval, ale ze zálohy se nikdy neobnovil.
 * Obchodník je v téhle chvíli smazaný z oddílu B30 výš. */
{
  const kniha = ulz(SMAZANI_ULOZISTE);
  test('B50: výchozí stav — smazaný obchodník je v knize smazaných',
    !!(await kniha.cti('obchodnik@priklad.cz')));
  const zaloz = await (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: 'obchodnik@priklad.cz', jmeno: 'Obchodník znovu',
      role: 'Obchodník', heslo: 'ObchodHeslo3' }, cookie)).json();
  test('B50: účet se stejným e-mailem jde vědomě založit znovu', zaloz.ok === true, zaloz);
  test('B50: a z knihy smazaných tím zmizí',
    (await kniha.cti('obchodnik@priklad.cz')) === null);
  /* Teď už ho obnova z otisku, kde byl činný, nepřeskočí. */
  const o = await obnovJson({ zdroj: { otisk: otiskDen }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
  test('B50: obnova účet nepřeskakuje kvůli starému smazání',
    !o.casti.uzivatele.duvody.some(d => d.klic === 'obchodnik@priklad.cz' && /smazán/.test(d.duvod)),
    o.casti.uzivatele.duvody);
  test('B50: a účet v úložišti zůstal', !!(await ulz('uzivatele').cti('obchodnik@priklad.cz')));
}

console.log('\n===== B58: kniha smazaných účtů jde se zálohou (23. 9. 2026) =====');
{
  const kniha = ulz(SMAZANI_ULOZISTE);
  await kniha.zapis('byvaly@priklad.cz', { email: 'byvaly@priklad.cz', smazano: true, kdy: '2026-09-01T08:00:00.000Z', kdo: ADMIN_EMAIL, zakazek: 0 });
  const zal = (await (await get(zaloha, 'http://x/api/zaloha', cookie)).json()).zaloha;
  test('B58: záloha ke stažení nese knihu smazaných', !!(zal.smazani && zal.smazani['byvaly@priklad.cz']), Object.keys(zal.smazani || {}));
  const v2 = await postVynuceny(cookie);
  const ot = await ctiOt(v2.den);
  test('B58: serverový otisk nese knihu smazaných', !!(ot && ot.smazani && ot.smazani['byvaly@priklad.cz']));
  /* Havárie: kniha zmizela. Obnova ze serverového otisku ji doplní. */
  await kniha.smaz('byvaly@priklad.cz');
  const o = await obnovJson({ zdroj: { otisk: v2.den }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
  test('B58: obnova ze serverového otisku knihu doplní', !!(await kniha.cti('byvaly@priklad.cz')) && o.casti.smazani && o.casti.smazani.nove >= 1,
    JSON.stringify(o.casti && o.casti.smazani));
  /* Pod e-mailem, kde dnes žije účet, se do knihy nezapisuje.
   * K3-N19 (20. 10. 2026): od #151 N1 má vynucený otisk klíč
   * `RRRR-MM-DDTHHMMSS-rucne`, takže `v2.den + 'T000001-pred-obnovou'` byl
   * neplatný klíč (OTISK_KLIC), obnova ho odmítla a kontrola níž prošla
   * naprázdno. Klíč se proto skládá z dnešního dne a test ověří, že obnova
   * opravdu proběhla a záznam přeskočila s důvodem. */
  test('B58: výchozí stav — obchodník žije a v knize smazaných není',
    !!(await ulz('uzivatele').cti('obchodnik@priklad.cz')) && (await kniha.cti('obchodnik@priklad.cz')) === null);
  const ot2 = kopie(ot); ot2.smazani = { 'obchodnik@priklad.cz': { smazano: true, kdy: '2026-01-01', kdo: 'x' } };
  const klicPodvrh = dnes() + 'T000001-pred-obnovou';
  await ulz('zalohy').zapis(klicPodvrh, ot2);
  const oZivy = await obnovJson({ zdroj: { otisk: klicPodvrh }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['uzivatele'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);
  test('B58: obnova z podvrženého otisku proběhla (klíč je platný)', oZivy.ok === true && !!(oZivy.casti && oZivy.casti.smazani), oZivy);
  test('B58: záznam živého účtu obnova přeskočí s důvodem',
    !!(oZivy.casti && oZivy.casti.smazani) && oZivy.casti.smazani.preskocene >= 1
      && oZivy.casti.smazani.duvody.some(d => d.klic === 'obchodnik@priklad.cz' && /dnes je účet/.test(d.duvod)),
    JSON.stringify(oZivy.casti && oZivy.casti.smazani));
  test('B58: živý účet se do knihy smazaných nezapíše', (await kniha.cti('obchodnik@priklad.cz')) === null);
  await ulz('zalohy').smaz(klicPodvrh);
}

console.log('\n===== B47–B49, B52: dotažení obnovy po dávkách (19. kolo, 14. 9. 2026) =====');

/* --- B47: zrušená obnova se zápisem na konci dávky nevzkřísí ---
 * Dávka běží sekundy a správce mezitím může v jiném okně kliknout na
 * „Zrušit obnovu". Slepý zápis tokenu na konci dávky ho vzkřísil — zámek
 * ožil a databáze zůstala zamčená obnovou, kterou už nikdo nevedl. */
{
  /* Zrušení PŘED dávkou chytne už `nactiToken` a vrátí 403 — to fungovalo
   * i dřív. Nález B47 je o něčem jiném: o zrušení UPROSTŘED dávky, kdy
   * `nactiToken` token ještě viděl a smazal se až během zpracování. */
  const z = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
  test('B47: obnova zahájena', z.ok === true && !!z.obnovaId, z);
  const zr = await obnovJson({ faze: 'zrusit', obnovaId: z.obnovaId, rezim: 'prepsat' }, cookie);
  test('B47: obnova zrušena', zr.ok === true, zr);
  const po = await obnov({ obnovaId: z.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } },
    rezim: 'prepsat', casti: ['firma'], potvrzeni: 'OBNOVIT' }, cookie);
  test('B47: dávka po zrušení se odmítne (403 od nactiToken)', po.status === 403, po.status);
  test('B47: token po odmítnuté dávce v úložišti NENÍ (zámek neožil)',
    (await ulz('zalohy').cti('obnova-' + z.obnovaId)) === null);

  /* ZRUŠENÍ UPROSTŘED DÁVKY. Dávka běží sekundy; správce mezitím v jiném
   * okně klikne na „Zrušit obnovu". Token tedy při vstupu do dávky ještě
   * byl, ale při zápisu na konci už není. Simuluje se úložištěm, které
   * token vydá jednou a podruhé už ne — časováním by to spolehlivě nešlo. */
  const z2 = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
  test('B47: druhá obnova zahájena', z2.ok === true && !!z2.obnovaId, z2);
  const puvodniUloziste = globalThis.__TEST_ULOZISTE;
  const klicTokenu = 'obnova-' + z2.obnovaId;
  let precteno = 0;
  globalThis.__TEST_ULOZISTE = (nazev) => {
    const s = puvodniUloziste(nazev);
    if (nazev !== 'zalohy') return s;
    return { ...s, async cti(k) {
      if (k === klicTokenu && ++precteno > 1) return null;   // mezitím zrušeno
      return s.cti(k);
    } };
  };
  const behem = await obnov({ obnovaId: z2.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } },
    rezim: 'prepsat', casti: ['firma'], potvrzeni: 'OBNOVIT' }, cookie);
  globalThis.__TEST_ULOZISTE = puvodniUloziste;
  test('B47: zrušení uprostřed dávky skončí 410, ne zápisem tokenu', behem.status === 410, behem.status);
  const telo = await behem.json();
  test('B47: odpověď říká, že se obnova zrušila a kde je cesta zpátky',
    telo.zruseno === true && /zrušena/.test(telo.chyba || ''), telo.chyba);

  await obnovJson({ faze: 'zrusit', obnovaId: z2.obnovaId, rezim: 'prepsat' }, cookie);
  const znovu = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
  test('B47: po zrušení jde rovnou zahájit novou obnovu (databáze není zamčená)',
    znovu.ok === true, znovu);
  await obnovJson({ faze: 'zrusit', obnovaId: znovu.obnovaId, rezim: 'prepsat' }, cookie);
}

/* --- B48: token vzniká hned po kontrole zámku, ne až po otisku ---
 *
 * CO SE OPRAVDU ZMĚNILO A CO NE. Do 14. 9. bylo pořadí zámek → otisk → token
 * a pořízení otisku trvá SEKUNDY, takže okno, ve kterém dva požadavky
 * `zacatek` viděly prázdný zámek, bylo sekundy dlouhé. Token teď vzniká
 * jako první, takže se to okno zkrátilo na jedno kolo smyčky událostí.
 *
 * ZÁVOD TÍM NENÍ ZAVŘENÝ a nemá smysl předstírat, že je: Netlify Blobs
 * neumí zápis podmíněný tím, že klíč neexistuje, takže dva požadavky, které
 * si sáhnou pro zámek v témže kole, projdou pořád oba. Zavřít to jde jedině
 * atomickým compare-and-set na straně úložiště — a to je vlastní úkol.
 * Kontrola níž proto měří, co se skutečně zlepšilo: token existuje DŘÍV,
 * než je hotový otisk, takže každý další požadavek už zámek uvidí. */
{
  const s = ulz('zalohy');
  const predem = (await s.seznam('obnova-')).length;
  const z = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
  test('B48: zahájení projde', z.ok === true, z);
  const token = await s.cti('obnova-' + z.obnovaId);
  test('B48: token v úložišti je a nese značku poslední činnosti', !!token && !!token.naposled, token);
  test('B48: druhý požadavek hned po prvním narazí na zámek',
    (await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie)).obnovaBezi != null);
  test('B48: a živý token je právě jeden', (await s.seznam('obnova-')).length === predem + 1);
  /* Zápis tokenu PŘED otiskem se hlídá i na zdroji — pořadí je to jediné,
   * co tenhle nález řeší, a z běhu se nedá poznat. */
  const zdrojObnovy = (await import('node:fs')).readFileSync(new URL('./functions/obnova.mjs', import.meta.url), 'utf8');
  const zac = zdrojObnovy.slice(zdrojObnovy.indexOf("if (faze === 'zacatek')"));
  /* Pozor na past: `indexOf` vrací −1, když zápis ve zdroji vůbec není —
   * a −1 je menší než cokoli, takže by kontrola prošla i u kódu, kde se
   * token nezapisuje. Existence se proto ověřuje zvlášť. */
  /* SEC-M8 (#542): zámek (zápis tokenu) je ve společné zalozTokenObnovy,
   * kterou volá začátek i jednorázová obnova — v začátku se hlídá její
   * volání a v ní samotné zápis tokenu. */
  const zaloz = zdrojObnovy.slice(zdrojObnovy.indexOf('async function zalozTokenObnovy('));
  const iZapis = zaloz.indexOf('await s.zapis(tokenKlic(id)') >= 0 && zaloz.indexOf('await s.zapis(tokenKlic(id)') < zaloz.indexOf('\n}\n')
    ? zac.indexOf('await zalozTokenObnovy(') : -1;
  /* #522: otisk před obnovou pořizuje po krocích otiskPredKrok (první krok
   * hned v začátku); úklid tokenu po nepovedeném otisku je v něm. */
  const iOtisk = zac.indexOf('otiskPredKrok(');
  const krok = zdrojObnovy.slice(zdrojObnovy.indexOf('async function otiskPredKrok('), zdrojObnovy.indexOf('export default async'));
  test('B48: zápis tokenu ve zdroji vůbec je', iZapis >= 0, iZapis);
  test('B48: token se zapisuje PŘED pořízením otisku',
    iZapis >= 0 && iOtisk >= 0 && iZapis < iOtisk, [iZapis, iOtisk]);
  test('B48: nepovedený otisk token uklidí, aby zámek nezůstal viset',
    /catch \(e\) \{\s*console\.error\([^;]*\);\s*await s\.smaz\(tokenKlic\(token\.id\)\);/.test(krok));
  await obnovJson({ faze: 'zrusit', obnovaId: z.obnovaId, rezim: 'prepsat' }, cookie);
}

/* --- B49: platnost je hodina NEČINNOSTI, ne hodina od začátku --- */
{
  const z = await obnovJson({ faze: 'zacatek', rezim: 'prepsat', potvrzeni: 'OBNOVIT' }, cookie);
  test('B49: obnova pro tenhle oddíl zahájena (zámek po předchozích oddílech volný)',
    z.ok === true && !!z.obnovaId, z);
  const s = ulz('zalohy');
  const pred = await s.cti('obnova-' + z.obnovaId);
  test('B49: token nese značku poslední činnosti', !!pred && !!pred.naposled, pred);
  /* Posuneme začátek o hodinu a půl zpět — kdyby platnost stála na `zacatek`,
   * další dávka by token zahodila. */
  await s.zapis('obnova-' + z.obnovaId, { ...pred, zacatek: new Date(Date.now() - 90 * 60 * 1000).toISOString() });
  const d = await obnovJson({ obnovaId: z.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } },
    rezim: 'prepsat', casti: ['firma'], potvrzeni: 'OBNOVIT' }, cookie);
  test('B49: dávka po 90 minutách od začátku projde, když se mezitím pracovalo',
    d.ok === true, d);
  const po = await s.cti('obnova-' + z.obnovaId);
  test('B49: dávka posunula značku poslední činnosti',
    !!po.naposled && Date.parse(po.naposled) > Date.parse(pred.naposled) - 1, [pred.naposled, po.naposled]);

  /* A naopak: hodina bez jediné dávky token ukončí — a rejstřík se přestaví.
   * Rejstřík se schválně SMAŽE, aby se poznalo, že ho přestavělo vypršení
   * a ne že tam zbyl z předchozích kroků. Právě to je smysl té opravy:
   * token zmizí uprostřed rozdělané obnovy a rejstřík by jinak zůstal ze
   * stavu před dávkami, takže by zakázky v seznamu chyběly. */
  await ulz('zakazky').smaz('_rejstrik');
  test('B49: rejstřík je pro účel zkoušky smazaný', (await ulz('zakazky').cti('_rejstrik')) === null);
  await s.zapis('obnova-' + z.obnovaId, { ...po, naposled: new Date(Date.now() - 90 * 60 * 1000).toISOString() });
  const vyprsel = await obnov({ obnovaId: z.obnovaId, zdroj: { soubor: { ...hlava, firma: zalSoubor.firma } },
    rezim: 'prepsat', casti: ['firma'], potvrzeni: 'OBNOVIT' }, cookie);
  test('B49: hodina nečinnosti token ukončí (410)', vyprsel.status === 410, vyprsel.status);
  const t410 = await vyprsel.json();
  test('B49: a řekne, že rejstřík byl přestavěn', /rejstřík/.test(t410.chyba || ''), t410.chyba);
  const rej = await ulz('zakazky').cti('_rejstrik');
  test('B49: vypršení rejstřík opravdu přestavělo', !!rej && Array.isArray(rej.zakazky), rej);
}

/* --- B52: otisky před obnovou nevytlačí denní zálohy z přehledu --- */
{
  const { seznamOtisku, OTISKY_PRED_OBNOVOU_LIMIT } = await import('./lib/zalohovani.mjs');
  const s = ulz('zalohy');
  /* Denní otisk musí v přehledu zůstat i po sérii pokusů o obnovu. */
  await s.zapis('2026-01-02', { porizena: '2026-01-02T00:00:00.000Z', zdroj: 'test', zakazky: {}, uzivatele: [] });
  for (let i = 0; i < 20; i++) {
    const kl = '2026-01-03T' + String(100000 + i).slice(0, 6) + '-pred-obnovou';
    await s.zapis(kl, { porizena: '2026-01-03T10:00:00.000Z', zdroj: 'pred-obnovou', zakazky: {}, uzivatele: [] });
  }
  const seznam = await seznamOtisku(14);
  const predObnovou = seznam.filter(o => o.den.indexOf('-pred-obnovou') >= 0);
  const denni = seznam.filter(o => o.den.indexOf('-pred-obnovou') < 0);
  test('B52: otisků před obnovou je v přehledu nejvýš deset',
    predObnovou.length <= OTISKY_PRED_OBNOVOU_LIMIT, predObnovou.length);
  test('B52: denní otisky z přehledu nezmizely',
    denni.some(o => o.den === '2026-01-02'), denni.map(o => o.den));
  test('B52: obojí se vejde do jednoho seznamu seřazeného od nejnovějšího',
    seznam.length === denni.length + predObnovou.length
    && seznam.map(o => o.den).join() === seznam.map(o => o.den).slice().sort().reverse().join(),
    seznam.map(o => o.den));
}

/* ---- B64 (revize v22.9.9): obnova společných dodatkových textů je čistí ----
 *
 * Běžný zápis textů (/api/popisy) hlídá délku klíče i textu, počet položek
 * a tvar hodnot. Obnova ze zálohy je zapisovala doslova — soubor zálohy
 * přitom mohl projít čímkoli. */
{
  const DLOUHY = 'x'.repeat(1000);
  const spinava = {
    porizena: new Date().toISOString(),       // bez razítka pořízení obnova soubor odmítne
    popisy: {
      texty: { 'Sklo VSG': DLOUHY, ['K'.repeat(250)]: 'klíč přes strop', 'Číslo místo textu': 42,
               'Prázdný': '   ', 'Sklo SKN': 'Platná věta.' },
      kdo: 'p'.repeat(500), kdy: 'k'.repeat(100), navic: 'cizí pole',
    },
  };
  const ob = await obnovJson({ zdroj: { soubor: spinava }, rezim: 'prepsat', potvrzeni: 'OBNOVIT',
    casti: ['popisy'] }, cookie);
  test('B64: obnova textů proběhla', ob.ok === true, ob);
  const ul = await ulz('program').cti('popisy');
  const tx = (ul && ul.texty) || {};
  test('B64: text přes strop se zkrátil jako při běžném zápisu', (tx['Sklo VSG'] || '').length === 300,
    (tx['Sklo VSG'] || '').length);
  test('B64: klíč přes strop se nezapsal', !Object.keys(tx).some(k => k.length > 200), Object.keys(tx));
  test('B64: číslo místo textu ani prázdný text se nezapsaly',
    !('Číslo místo textu' in tx) && !('Prázdný' in tx), Object.keys(tx));
  test('B64: platná věta prošla beze změny', tx['Sklo SKN'] === 'Platná věta.', tx['Sklo SKN']);
  test('B64: cizí pole ze zálohy se nezapsalo a razítko má strop',
    ul && !('navic' in ul) && ul.kdo.length === 200 && ul.kdy.length === 40,
    ul && { klice: Object.keys(ul), kdo: ul.kdo.length, kdy: ul.kdy.length });
}

/* ---- B120 (audit 2. 10. 2026): obnova přenese i jazykové varianty dodatků ----
 *
 * Od #379 nese záznam společných textů vedle `texty` i `jazyky` (EN/DE/FR).
 * Obnova je do 6. 10. zahazovala — cyklus záloha → obnova je ztratil
 * a cizojazyčná nabídka pak tiskla českou větu. Před opravou 2 OK / 3 FAIL,
 * po opravě 5 OK / 0 FAIL. */
{
  const VETA = 'Fólie VSG se dodává v mléčném provedení.';
  const puvodni = { texty: { 'Sklo VSG': VETA, 'Sklo SKN': 'Izolační sklo.' },
    jazyky: { 'Sklo VSG': { en: 'Milky VSG foil.', de: 'Milchige VSG-Folie.' }, 'Sklo SKN': { fr: 'Verre isolant.' } },
    kdo: ADMIN_EMAIL, kdy: '2026-10-06T08:00:00.000Z' };
  await ulz('program').zapis('popisy', puvodni);
  const zal = (await (await get(zaloha, 'http://x/api/zaloha', cookie)).json()).zaloha;
  test('B120: záloha nese jazykové varianty', !!(zal && zal.popisy && zal.popisy.jazyky && zal.popisy.jazyky['Sklo VSG']),
    zal && zal.popisy);
  await ulz('program').zapis('popisy', { texty: {}, jazyky: {}, kdo: ADMIN_EMAIL, kdy: '2026-10-06T09:00:00.000Z' });
  const ob = await obnovJson({ zdroj: { soubor: zal }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['popisy'] }, cookie);
  const ul = await ulz('program').cti('popisy');
  test('B120: obnova textů proběhla', ob.ok === true && !!ul && ul.texty['Sklo VSG'] === VETA, ob);
  test('B120: cyklus záloha → obnova: jazykové varianty shodné',
    !!ul && JSON.stringify(ul.jazyky) === JSON.stringify(puvodni.jazyky), ul && ul.jazyky);
  /* varianty projdou očistou: bez českého textu a neznámý jazyk se nezapíšou */
  const spinava = { porizena: new Date().toISOString(), popisy: { texty: { 'Sklo VSG': VETA },
    jazyky: { 'Sklo VSG': { en: 'Milky VSG foil.', xx: 'cizí jazyk' }, 'Bez textu': { en: 'Orphan.' } } } };
  const ob2 = await obnovJson({ zdroj: { soubor: spinava }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['popisy'] }, cookie);
  const ul2 = await ulz('program').cti('popisy');
  test('B120: varianta bez českého textu se neobnoví', ob2.ok === true && !!ul2 && !!ul2.jazyky && !('Bez textu' in ul2.jazyky),
    ul2 && ul2.jazyky);
  test('B120: neznámý jazyk se neobnoví, platný ano',
    !!ul2 && !!ul2.jazyky && ul2.jazyky['Sklo VSG'].en === 'Milky VSG foil.' && !('xx' in ul2.jazyky['Sklo VSG']), ul2 && ul2.jazyky);
}

/* ===== P4 / B72 (25. 9. 2026): obnova prochází TÝMIŽ pojistkami jako uložení =====
 * Do té doby měla obnova vlastní menší sadu kontrol (id, typy, zámky): pokusem
 * prošla sleva 60 % „schválená" vymyšleným jménem. Teď obě cesty volají
 * lib/zakazka_kontrola.mjs; tady se ověřuje to, co je pro obnovu zvláštní. */
console.log('\n===== P4 / B72: obnova prochází týmiž pojistkami jako uložení =====');
{
  const JEKLY = require('../src/jekly.json');
  const zalohaS = (jm, z) => ({ porizena: new Date().toISOString(), zakazky: { [jm]: z } });
  const jmeno = (z) => z.cislo.replace(/\s+/g, '') + '.json';
  const sCenikem = (z) => { const d = z.varianty[0].data; d.cenik = Object.assign(d.cenik, ZC.zkusebniCenik()); d.proj.cenik = Object.assign(d.proj.cenik, ZC.zkusebniCenikProj()); return z; };

  /* a) sleva pod minimální marží „schválená" vymyšleným jménem — přeskočí se */
  const zS = sCenikem(novaZak('2026 - OPR - CN - 0780', 'B72 sleva pod marží'));
  zS.varianty[0].data.sleva = { procenta: 60, stav: 'schváleno', schvalil: 'Vymyšlený Schvalovatel', schvalilKdy: '2026-09-01T00:00:00.000Z', role: 'Obchodník', poznamka: '', schema: '' };
  const oS = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zS), zS) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('B72: sleva 60 % pod minimální marží se obnovou nezapíše (přeskočeno s důvodem)',
    oS.ok === true && oS.casti.zakazky.preskocene === 1 && /marž|náklady/.test(oS.casti.zakazky.duvody[0].duvod)   // SM8 #864: 60 % = ztráta
    && (await ulz('zakazky').cti('z/' + jmeno(zS))) === null, oS.casti.zakazky);

  /* b) sleva ve stropu se schválením — razítko ze zálohy zůstane (obnova nerozhoduje) */
  const zR = sCenikem(novaZak('2026 - OPR - CN - 0781', 'B72 razítko schválení'));
  zR.varianty[0].data.sleva = { procenta: 5, stav: 'schváleno', schvalil: 'Vedoucí Zkušební (Vedoucí)', schvalilEmail: 'ved@priklad.cz', schvalilKdy: '2026-09-01T00:00:00.000Z', role: 'Obchodník', poznamka: '', schema: '' };
  const oR = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zR), zR) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const ulR = await ulz('zakazky').cti('z/' + jmeno(zR));
  test('B72: schválená sleva ve stropu se obnoví s razítkem ze zálohy, ne se jménem správce',
    oR.casti.zakazky.nove === 1 && !!ulR && ulR.varianty[0].data.sleva.schvalil === 'Vedoucí Zkušební (Vedoucí)'
    && ulR.varianty[0].data.sleva.schvalilEmail === 'ved@priklad.cz', [oR.casti.zakazky, ulR && ulR.varianty[0].data.sleva]);
  test('B72: autor a razítko úprav zůstaly ze zálohy (obnova nepřepisuje doklad)', ulR.autor === zR.autor && ulR.upravil === zR.upravil);

  /* c) odeslaná nabídka pod jiným číslem než údaje zakázky — obnova nepřepisuje, přeskočí */
  const zC = sCenikem(novaZak('2026 - OPR - CN - 0782', 'B72 jiné číslo'));
  zamkniJakoAplikace(zC, zC.varianty[0], { typ: 'nabidka', kdo: 'Test' });
  zC.varianty[0].zamek.cislo = '2026 - OPR - CN - 0999';
  const oC = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zC), zC) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('B72: odeslaná nabídka s číslem, které nesedí na zakázku, se z obnovy přeskočí (číslo se nepřepisuje)',
    oC.casti.zakazky.preskocene === 1 && /jiné číslo/.test(oC.casti.zakazky.duvody[0].duvod)
    && (await ulz('zakazky').cti('z/' + jmeno(zC))) === null, oC.casti.zakazky);

  /* d) záloha se značkou ukázkového ceníku v zamčené variantě nad očištěnou uloženou verzí */
  const zZ = sCenikem(novaZak('2026 - OPR - CN - 0783', 'B72 značky ceníku'));
  zamkniJakoAplikace(zZ, zZ.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zZ.varianty[0], JEKLY, 'test') });
  const ulZ = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zZ }, cookie)).json();
  test('B72: zakázka se zámkem uložena běžnou cestou', ulZ.ok === true, ulZ);
  const ulozenaZ = await ulz('zakazky').cti('z/' + ulZ.soubor);
  const zalZ = kopie(ulozenaZ); zalZ.varianty[0].data.cenik.ukazkove = true; zalZ.varianty[0].data.cenik.prazdny = true;
  const oZ = await obnovJson({ zdroj: { soubor: zalohaS(ulZ.soubor, zalZ) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const poZ = await ulz('zakazky').cti('z/' + ulZ.soubor);
  test('B72/N43: záloha se značkou ukázkového ceníku v odeslané nabídce nehlásí změnu dat (obě strany po téže očistě)',
    oZ.ok === true && oZ.casti.zakazky.preskocene === 0, oZ.casti.zakazky);
  test('B72: obnova značku ukázkového ceníku do databáze nezapíše (zapisuje zkontrolovanou zakázku, ne syrovou zálohu)',
    !!poZ && poZ.varianty[0].data.cenik.ukazkove === undefined && poZ.varianty[0].data.cenik.prazdny === undefined,
    poZ && [poZ.varianty[0].data.cenik.ukazkove, poZ.varianty[0].data.cenik.prazdny]);

  /* e) zámek bez razítka ověření ho obnovou dostane; „kdo odeslal" zůstává ze zálohy */
  const zO = sCenikem(novaZak('2026 - OPR - CN - 0784', 'B72 ověření zámku'));
  zm.zamkniVariantu(zO.varianty[0], { cislo: zm.variantaCislo(zO, zO.varianty[0]), typ: 'nabidka', kdo: 'Historický Obchodník <hist@priklad.cz>',
    vysledek: zm.zamekVysledekSpocti(zO.varianty[0], JEKLY, 'v1.9.1') });
  const oO = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zO), zO) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const ulO = await ulz('zakazky').cti('z/' + jmeno(zO));
  test('B72/B59: obnovený zámek dostane razítko ověření zmrazeného výsledku (shoda) a „kdo" zůstává ze zálohy',
    oO.casti.zakazky.nove === 1 && !!ulO && ulO.varianty[0].zamek.overeni && ulO.varianty[0].zamek.overeni.stav === 'shoda'
    && ulO.varianty[0].zamek.kdo === 'Historický Obchodník <hist@priklad.cz>', ulO && ulO.varianty[0].zamek);
  /* Zámek pořízený před #320 (bez čísla z papíru) je v záloze historie — obnova ho nezastaví. */
  const zP = sCenikem(novaZak('2026 - OPR - CN - 0785', 'B72 starý zámek'));
  zm.zamkniVariantu(zP.varianty[0], { typ: 'nabidka', kdo: 'Test' }); delete zP.varianty[0].zamek.cisloPapir; zP.varianty[0].zamek.cislo = '';
  const oP = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zP), zP) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('B72: zámek z doby před číslem z papíru se obnoví (B61 platí jen pro uložení nového zámku)', oP.casti.zakazky.nove === 1, oP.casti.zakazky);
}

/* ===== #372 (nález A2-1 z 26. 9. 2026): neznámý rozměr profilu do databáze nesmí =====
 * Zakázka s rozměrem profilu mimo katalog jeklů (nebo s tloušťkou, kterou
 * rozměr nemá) se dřív uložila i obnovila — a pak se nikomu neotevřela.
 * Neuzamčená varianta s takovým profilem se teď odmítne (uložení 400,
 * obnova ji přeskočí s důvodem); uzamčená (odeslaná) se nemění, a proto
 * se nekontroluje — jinak by zakázka po změně katalogu nešla uložit vůbec. */
console.log('\n===== #372: neznámý rozměr profilu v neuzamčené variantě se neuloží ani neobnoví =====');
{
  const JEKLY = require('../src/jekly.json');
  const zalohaS = (jm, z) => ({ porizena: new Date().toISOString(), zakazky: { [jm]: z } });
  const jmeno = (z) => z.cislo.replace(/\s+/g, '') + '.json';
  const sCenikem = (z) => { const d = z.varianty[0].data; d.cenik = Object.assign(d.cenik, ZC.zkusebniCenik()); d.proj.cenik = Object.assign(d.proj.cenik, ZC.zkusebniCenikProj()); return z; };
  const zU = sCenikem(novaZak('2026 - OPR - CN - 0790', '#372 neznámý rozměr'));
  zU.varianty[0].data.ock.zadani.profily.sloupek.dim = '999x999';
  const rU = await post(zakazky, 'http://x/api/zakazky', { zakazka: zU }, cookie);
  const jU = await rU.json();
  test('#372: uložení zakázky s neznámým rozměrem profilu → 400 s názvem profilu',
    rU.status === 400 && jU.ok === false && /katalogu jeklů/.test(jU.chyba || '') && /sloupek: 999x999/.test(jU.chyba || ''), [rU.status, jU]);
  test('#372: … a v databázi nic není', (await ulz('zakazky').cti('z/' + jmeno(zU))) === null);

  const zT = sCenikem(novaZak('2026 - OPR - CN - 0791', '#372 neznámá tloušťka'));
  zT.varianty[0].data.ock.zadani.profily.sloupek.dim = '80x80';
  zT.varianty[0].data.ock.zadani.profily.sloupek.tl = 99;
  const rT = await post(zakazky, 'http://x/api/zakazky', { zakazka: zT }, cookie);
  const jT = await rT.json();
  test('#372: neznámá tloušťka (80x80 / 99 mm) → 400', rT.status === 400 && /80x80 \/ 99 mm/.test(jT.chyba || ''), [rT.status, jT]);

  const oN = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zU), zU) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('#372: obnova zakázku s neznámým rozměrem přeskočí s důvodem a nezapíše',
    oN.ok === true && oN.casti.zakazky.preskocene === 1 && /katalogu jeklů/.test((oN.casti.zakazky.duvody[0] || {}).duvod || '')
    && (await ulz('zakazky').cti('z/' + jmeno(zU))) === null, oN.casti && oN.casti.zakazky);

  /* P1 (K19-N102, 1. 10. 2026): varianta zamčená JEN v příchozích datech
   * (zámek, který server ještě neviděl) se kontroluje jako nezamčená. Do
   * opravy pojistka přeskočila každou variantu, která přišla zamčená —
   * v ostré v30.9.1 tak tisk se zámkem uložil 10 zakázek s profilem mimo
   * katalog, v testu v1.10.1 záměrná zkouška K19T-C070 (zámek bez
   * dokumentu + uložení). Před opravou (a) a (a2) selhávaly (uloženo 200). */
  const zL = sCenikem(novaZak('2026 - OPR - CN - 0792', '#372 nově zamčená s neznámým rozměrem'));
  zL.varianty[0].data.ock.zadani.profily.spojka.dim = '70x40';
  zL.varianty[0].data.ock.zadani.profily.spojka.tl = 3;
  zamkniJakoAplikace(zL, zL.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zL.varianty[0], JEKLY, 'test') });
  const rL = await post(zakazky, 'http://x/api/zakazky', { zakazka: zL }, cookie);
  const jL = await rL.json();
  test('P1 (K19-N102) a: nová zakázka s variantou zamčenou jen v příchozích datech a spojkou 70x40 / 3 mm → 400',
    rL.status === 400 && /katalogu jeklů/.test(jL.chyba || '') && /spojka sloupků: 70x40 \/ 3 mm/.test(jL.chyba || ''), [rL.status, jL]);
  test('P1 a: … a v databázi nic není', (await ulz('zakazky').cti('z/' + jmeno(zL))) === null);

  /* a2) uložená zakázka, varianta v uložené verzi NEzamčená, zamčená až
   * v příchozích datech (běžná cesta „tisk se zámkem → uložení") */
  const zN = sCenikem(novaZak('2026 - OPR - CN - 0795', '#372 zámek až při tisku'));
  const jN0 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zN }, cookie)).json();
  test('P1 a2: výchozí zakázka s platnými profily uložena', jN0.ok === true, jN0);
  const zN2 = kopie(zN);
  zN2.varianty[0].data.ock.zadani.profily.spojka.dim = '70x40';
  zN2.varianty[0].data.ock.zadani.profily.spojka.tl = 3;
  zamkniJakoAplikace(zN2, zN2.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zN2.varianty[0], JEKLY, 'test') });
  const rN = await post(zakazky, 'http://x/api/zakazky', { zakazka: zN2 }, cookie);
  const jN = await rN.json();
  test('P1 a2: uložená zakázka, varianta nově zamčená s profilem mimo katalog → 400', rN.status === 400 && /katalogu jeklů/.test(jN.chyba || ''), [rN.status, jN]);
  const ulN = await ulz('zakazky').cti('z/' + jmeno(zN));
  test('P1 a2: … uložená verze zůstala nezamčená s platným profilem',
    !!ulN && !ulN.varianty[0].zamek && ulN.varianty[0].data.ock.zadani.profily.spojka.dim !== '70x40', ulN && ulN.varianty[0].data.ock.zadani.profily.spojka);

  /* b) varianta zamčená UŽ V ULOŽENÉ VERZI s profilem, který katalog
   * (po změně) nemá — doklad se nekontroluje, zakázka se dál uloží */
  const zB = sCenikem(novaZak('2026 - OPR - CN - 0796', '#372 odeslaná před změnou katalogu'));
  zamkniJakoAplikace(zB, zB.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zB.varianty[0], JEKLY, 'test') });
  const jB0 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zB }, cookie)).json();
  test('P1 b: zakázka s odeslanou nabídkou uložena', jB0.ok === true, jB0);
  /* „změna katalogu": uložená verze nese rozměr, který dnešní katalog nemá */
  const ulB = await ulz('zakazky').cti('z/' + jB0.soubor);
  ulB.varianty[0].data.ock.zadani.profily.spojka.dim = '70x40';
  ulB.varianty[0].data.ock.zadani.profily.spojka.tl = 3;
  await ulz('zakazky').zapis('z/' + jB0.soubor, ulB);
  const zB2 = kopie(ulB); zB2.nazev = '#372 odeslaná — přejmenovaná akce';
  const rB = await post(zakazky, 'http://x/api/zakazky', { zakazka: zB2 }, cookie);
  const jB = await rB.json();
  test('P1 b: varianta zamčená už v uložené verzi s profilem mimo katalog se nekontroluje — uloží se', rB.status === 200 && jB.ok === true, [rB.status, jB]);

  /* c) nezamčená varianta s profilem mimo katalog → 400 jako dřív */
  const zC = sCenikem(novaZak('2026 - OPR - CN - 0797', '#372 nezamčená 70x40/3'));
  zC.varianty[0].data.ock.zadani.profily.spojka.dim = '70x40';
  zC.varianty[0].data.ock.zadani.profily.spojka.tl = 3;
  const rC = await post(zakazky, 'http://x/api/zakazky', { zakazka: zC }, cookie);
  test('P1 c: nezamčená varianta se spojkou 70x40 / 3 mm → 400 jako dřív', rC.status === 400, rC.status);

  /* Obnova (z otisku i ze souboru) bere zámek ze zálohy jako doklad — beze změny. */
  const zL2 = kopie(zL); zL2.cislo = '2026 - OPR - CN - 0793'; delete zL2.varianty[0].zamek;
  zamkniJakoAplikace(zL2, zL2.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zL2.varianty[0], JEKLY, 'test') });
  const oL = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zL2), zL2) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('#372: … a obnoví se jako dřív', oL.ok === true && oL.casti.zakazky.nove === 1 && oL.casti.zakazky.preskocene === 0, oL.casti && oL.casti.zakazky);

  const zV = sCenikem(novaZak('2026 - OPR - CN - 0794', '#372 platný rozměr'));
  const jV = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zV }, cookie)).json();
  test('#372: platné profily projdou beze změny', jV.ok === true, jV);
}

/* ===== B98 (29. 9. 2026): obnova ze SOUBORU nepřebírá razítka zámku a odemčení =====
 * Soubor zálohy jde upravit v editoru (zásada B27 — proto se ze souboru
 * neobnovují účty ani podpisy). Do opravy převzala obnova ze souboru razítko
 * ověření nového zámku („shoda") i razítko odemčení odeslané nabídky tak,
 * jak v souboru stála — podvržený doklad na jméno hlavního správce. Obnova
 * z OTISKU (serverová záloha, klient ji nemůže upravit) se nemění. Před
 * opravou (a) a (b) selhávaly. */
console.log('\n===== B98: obnova ze souboru a razítka zámku / odemčení =====');
{
  const JEKLY = require('../src/jekly.json');
  const zalohaS = (jm, z) => ({ porizena: new Date().toISOString(), zakazky: { [jm]: z } });
  const jmeno = (z) => z.cislo.replace(/\s+/g, '') + '.json';
  const sCenikem = (z) => { const d = z.varianty[0].data; d.cenik = Object.assign(d.cenik, ZC.zkusebniCenik()); d.proj.cenik = Object.assign(d.proj.cenik, ZC.zkusebniCenikProj()); return z; };
  const SPRAVCE = 'Hlavní Správce <' + ADMIN_EMAIL + '>';
  /* Zámek s podvrženým zmrazeným výsledkem a razítkem „shoda" na jméno hlavního správce. */
  const podvrhniZamek = (z) => {
    const v = z.varianty[0];
    const vysledek = zm.zamekVysledekSpocti(v, JEKLY, 'v-soubor');
    vysledek.ock.souhrn.zakladCena = 1;
    zm.zamkniVariantu(v, { cislo: zm.variantaCislo(z, v), typ: 'nabidka', kdo: SPRAVCE, vysledek });
    v.zamek.overeni = { stav: 'shoda', rozdilu: 0, cesty: [], kdo: SPRAVCE, kdy: '2026-09-01T08:00:00.000Z', klient: 'v-soubor', server: 'v-soubor' };
    return z;
  };
  /* (a) podvržená „shoda" ze souboru */
  const zA = podvrhniZamek(sCenikem(novaZak('2026 - OPR - CN - 0800', 'B98 podvržená shoda')));
  const nA = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zA), zA) }, rezim: 'prepsat', nahled: true, casti: ['zakazky'] }, cookie);
  test('B98a: náhled obnovy ze souboru ukáže u zakázky nesouhlas zmrazeného výsledku',
    (nA.upozorneni || []).some(u => u.indexOf(jmeno(zA)) >= 0 && /nesouhlas/.test(u)), nA.upozorneni);
  const oA = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zA), zA) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const uA = await ulz('zakazky').cti('z/' + jmeno(zA));
  test('B98a: podvržená „shoda" ze souboru se přepočítá — po obnově „nesouhlasi"',
    oA.ok === true && !!uA && uA.varianty[0].zamek.overeni && uA.varianty[0].zamek.overeni.stav === 'nesouhlasi', uA && uA.varianty[0].zamek.overeni);
  test('B98a: razítko ověření nenese jméno ze souboru', !!uA && uA.varianty[0].zamek.overeni.kdo !== SPRAVCE, uA && uA.varianty[0].zamek.overeni);

  /* (b) podvržené odemčení odeslané nabídky ze souboru */
  const zB = sCenikem(novaZak('2026 - OPR - CN - 0801', 'B98 podvržené odemčení'));
  zamkniJakoAplikace(zB, zB.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zB.varianty[0], JEKLY, 'test') });
  const ulB = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zB }, cookie)).json();
  const naDiskuB = await ulz('zakazky').cti('z/' + ulB.soubor);
  const souborB = kopie(naDiskuB); const vB = souborB.varianty[0];
  vB.odemceni = (vB.odemceni || []).concat([{ kdy: '2026-01-01T00:00:00.000Z', kdo: SPRAVCE, duvod: 'podvrh', zamek: vB.zamek }]);
  vB.zamek = null;
  const oB = await obnovJson({ zdroj: { soubor: zalohaS(ulB.soubor, souborB) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const poB = await ulz('zakazky').cti('z/' + ulB.soubor);
  test('B98b: odemčení ze souboru, které v databázi není, se neobnoví — zakázka přeskočena s důvodem',
    oB.ok === true && oB.casti.zakazky.preskocene === 1 && /odemčen/.test(JSON.stringify(oB.casti.zakazky.duvody)), oB.casti && oB.casti.zakazky);
  test('B98b: odeslaná nabídka v databázi zůstala zamčená', !!poB && !!poB.varianty[0].zamek && poB.varianty[0].zamek.zamceno === true);
  /* (b2) zakázka, která v databázi není, s odemčením v historii — ze souboru také ne */
  const zB2 = kopie(souborB); zB2.cislo = '2026 - OPR - CN - 0802'; zB2.nazevAkce = 'B98 odemčení nové zakázky';
  const oB2 = await obnovJson({ zdroj: { soubor: zalohaS(jmeno(zB2), zB2) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  test('B98b: nová zakázka s odemčením ze souboru se přeskočí (odemčení v databázi není)',
    oB2.casti.zakazky.preskocene === 1 && (await ulz('zakazky').cti('z/' + jmeno(zB2))) === null, oB2.casti && oB2.casti.zakazky);

  /* (c) totéž z OTISKU: dnešní chování beze změny (otisk klient upravit nemůže) */
  const zC = podvrhniZamek(sCenikem(novaZak('2026 - OPR - CN - 0803', 'B98 otisk shoda')));
  const zD = sCenikem(novaZak('2026 - OPR - CN - 0804', 'B98 otisk odemčení'));
  zamkniJakoAplikace(zD, zD.varianty[0], { typ: 'nabidka', kdo: 'Test', vysledek: zm.zamekVysledekSpocti(zD.varianty[0], JEKLY, 'test') });
  const ulD = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zD }, cookie)).json();
  const otD = kopie(await ulz('zakazky').cti('z/' + ulD.soubor)); const vD = otD.varianty[0];
  vD.odemceni = (vD.odemceni || []).concat([{ kdy: '2026-01-02T00:00:00.000Z', kdo: SPRAVCE, duvod: 'odemčeno před zálohou', zamek: vD.zamek }]);
  vD.zamek = null;
  await ulz('zalohy').zapis('2026-01-15', { porizena: '2026-01-15T02:00:00.000Z', zakazky: { [jmeno(zC)]: zC, [ulD.soubor]: otD } });
  const oC = await obnovJson({ zdroj: { otisk: '2026-01-15' }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cookie);
  const uC = await ulz('zakazky').cti('z/' + jmeno(zC)); const uD = await ulz('zakazky').cti('z/' + ulD.soubor);
  test('B98c: z otisku zůstane razítko ověření, jak v otisku je (beze změny)',
    oC.ok === true && !!uC && uC.varianty[0].zamek.overeni && uC.varianty[0].zamek.overeni.stav === 'shoda', uC && uC.varianty[0].zamek.overeni);
  test('B98c: z otisku se odemčení obnoví i s razítkem (beze změny)',
    !!uD && !uD.varianty[0].zamek && (uD.varianty[0].odemceni || []).some(o => o.kdo === SPRAVCE), oC.casti && oC.casti.zakazky);
}

/* ---- B100 (6. 10. 2026): šablony ze zálohy projdou kontrolou obsahu ----
 * Před opravou obnova zapsala část „sablony" bez kontroly — šablona
 * s vnějším attachedTemplate (i v podobě obchvatu B115 s číselnými
 * entitami) se ze zálohy dostala do úložiště a ke stažení. */
console.log('\n===== B100: šablony ze zálohy =====');
{
  const DG = require('../src/docxgen.js');
  const enc = new TextEncoder();
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const docx = async (rels) => {
    const p = await DG.zipPrecti(new Uint8Array(await DG.docxDokumentBlob('Šablona B100 {{FIRMA_NAZEV}}', []).arrayBuffer()));
    if (rels) p.push({ nazev: 'word/_rels/settings.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>') });
    return Buffer.from(await DG.zipZapis(p).arrayBuffer()).toString('base64');
  };
  const cista = await docx('');
  const zla = await docx('<Relationship Id="rId1" Type="' + R + 'attachedTemplate" Target="https://example.invalid/x.dotm" TargetMode="External"/>');
  const obchvat = await docx('<Relationship Id="rId1" Type="' + R + 'attachedTempl&#97;te" Target="https://example.invalid/x.dotm" TargetMode="Ex&#116;ernal"/>');
  const podvrhS = kopie(zalSoubor);
  podvrhS.sablony = { 'data/plnaMoc/1': { nazev: 'cista.docx', data: cista }, 'data/plnaMoc/2': { nazev: 'zla.docx', data: zla },
    'data/plnaMoc/3': { nazev: 'obchvat.docx', data: obchvat }, 'data/plnaMoc/4': { nazev: 'nesmysl.docx', data: 'nesmysl' } };
  const o100 = await obnovJson({ zdroj: { soubor: podvrhS }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['sablony'] }, cookie);
  const sb = o100.casti && o100.casti.sablony;
  test('B100: čistá šablona ze souboru se obnoví', o100.ok === true && !!(await ulz('sablony').cti('data/plnaMoc/1')), o100);
  test('B100: šablona s attachedTemplate ze souboru se nezapíše (přeskočena s důvodem)',
    (await ulz('sablony').cti('data/plnaMoc/2')) === null && !!sb && sb.duvody.some(d => d.klic === 'data/plnaMoc/2' && /attachedTemplate/.test(d.duvod)), sb);
  test('B100: ani obchvat B115 s číselnými entitami',
    (await ulz('sablony').cti('data/plnaMoc/3')) === null && !!sb && sb.duvody.some(d => d.klic === 'data/plnaMoc/3'), sb);
  test('B100: soubor, který není .docx, se nezapíše', (await ulz('sablony').cti('data/plnaMoc/4')) === null, sb);
  await ulz('zalohy').zapis('2026-01-16', { porizena: '2026-01-16T02:00:00.000Z', sablony: { 'data/plnaMoc/5': { nazev: 'zla.docx', data: zla } } });
  const o100b = await obnovJson({ zdroj: { otisk: '2026-01-16' }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['sablony'] }, cookie);
  test('B100: i z otisku (verze zveřejněná před kontrolou) se vadná šablona nezapíše',
    o100b.ok === true && (await ulz('sablony').cti('data/plnaMoc/5')) === null, o100b);

  /* #395 (8. 10. 2026): rejstřík ze zálohy ukazuje platnou verzi, jejíž
   * soubor kontrola přeskočila — po obnově o tom správce musí vědět. Před
   * opravou obnova nic nehlásila. */
  const SO = require('../src/sablony_online.js');
  const rej395 = SO.sablonyZverejni(SO.sablonyNovyRejstrik(), { typ: 'nabidka', nazev: 'zla.docx', otisk: '0123456789abcdef', kdo: 'x', kdy: 'x' });
  const podvrh395 = kopie(zalSoubor);
  podvrh395.sablony = { rejstrik: rej395, 'data/nabidka/1': { nazev: 'zla.docx', data: zla } };
  const o395 = await obnovJson({ zdroj: { soubor: podvrh395 }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['sablony'] }, cookie);
  test('#395: platná šablona bez použitelného souboru se po obnově ohlásí',
    o395.ok === true && (o395.upozorneni || []).some(u => /„nabidka" \(verze 1\)/.test(u)), o395);
  test('#395: … a čistá platná šablona upozornění nedostane',
    !(o395.upozorneni || []).some(u => /plnaMoc/.test(u)), o395.upozorneni);

  /* B147 (audit 12. 10. 2026): upozornění na nepoužitelnou platnou šablonu
   * dává už náhled; klíče mimo data/<typ>/<verze> a rejstřík v jiném tvaru
   * se neobnoví. Před opravou náhled mlčel a obojí se zapsalo. */
  await ulz('sablony').smaz('rejstrik');
  const n147 = await obnovJson({ zdroj: { soubor: podvrh395 }, rezim: 'prepsat', nahled: true, casti: ['sablony'] }, cookie);
  test('B147: náhled ohlásí platnou šablonu, která po obnově nebude použitelná',
    n147.ok === true && (n147.upozorneni || []).some(u => /„nabidka" \(verze 1\) nebude/.test(u)), n147.upozorneni);
  const podvrh147 = kopie(zalSoubor);
  podvrh147.sablony = { rejstrik: { typy: { 'nabidka': { platna: { verze: '1/../x' }, historie: [] } } },
    'nesmysl': { nazev: 'x', data: cista }, 'data/neznamy/1': { nazev: 'x', data: cista }, 'data/nabidka/../1': { nazev: 'x', data: cista } };
  const o147 = await obnovJson({ zdroj: { soubor: podvrh147 }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['sablony'] }, cookie);
  const d147 = (k) => o147.casti && o147.casti.sablony.duvody.some(d => d.klic === k);
  test('B147: rejstřík šablon v nepovoleném tvaru se neobnoví', o147.ok === true && d147('rejstrik') && (await ulz('sablony').cti('rejstrik')) === null, o147.casti);
  test('B147: klíče mimo data/<typ>/<verze> se neobnoví',
    d147('nesmysl') && d147('data/neznamy/1') && d147('data/nabidka/../1') && (await ulz('sablony').cti('nesmysl')) === null, o147.casti);
}

/* ---- B100-zbytek (audit 12. 10. 2026): firma, zákazníci a matice
 * zobrazení ze zálohy touž kontrolou a očistou jako běžné cesty ----
 * Před opravou obnova zapsala ukázkovou firmu, zákazníka s polem navíc
 * a bez stropu délky i matici s cizími klíči doslova. */
console.log('\n===== B100-zbytek: firma, zákazníci, zobrazení =====');
{
  const ZOBm = require('../src/zobrazeni.js');
  const podvrh = kopie(zalSoubor);
  const ukazkova = fmod.firmaDefault();                       // nese značku ukazkove
  podvrh.firma = { udaje: ukazkova, kdo: 'x', kdy: 'y' };
  const oF = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie);
  test('B100: ukázková firma ze zálohy se nezapíše (přeskočena s důvodem)',
    oF.ok === true && oF.casti.firma.preskocene === 1 && (await ulz('program').cti('firma')).udaje.nazev !== ukazkova.nazev, oF.casti && oF.casti.firma);
  const sNavic = Object.assign(kopie(SKUT), { nazev: 'Firma z obnovy s.r.o.', skript: '<script>x</script>', logo: 'javascript:alert(1)' });
  podvrh.firma = { udaje: sNavic, kdo: 'spravce', kdy: '2026-10-12', navic: 1 };
  const oF2 = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['firma'] }, cookie);
  const fz = await ulz('program').cti('firma');
  test('B100: firma ze zálohy se zapíše jen se známými poli (jako /api/firma)',
    oF2.ok === true && fz.udaje.nazev === 'Firma z obnovy s.r.o.' && !('skript' in fz.udaje) && !('logo' in fz.udaje) && !('navic' in fz), fz);

  podvrh.zakaznici = {
    'z/87654321': { nazev: 'N'.repeat(5000), ico: '876 543 21', skript: '<img src=x onerror=alert(1)>', autor: 'obchodnik@priklad.cz', zalozen: '2026-01-01' },
    'nesmysl': { nazev: 'Bez předpony', ico: '11223344' },
  };
  const oZ = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakaznici'] }, cookie);
  const zz = await ulz('zakaznici').cti('z/87654321');
  test('B100: zákazník ze zálohy projde očistou (strop délky, IČO bez mezer, nic navíc, autor zůstane)',
    oZ.ok === true && !!zz && zz.nazev.length === 300 && zz.ico === '87654321' && !('skript' in zz) && zz.autor === 'obchodnik@priklad.cz', zz);
  test('B100: zákazník s klíčem mimo tvar z/<klíč> se nezapíše',
    oZ.casti.zakaznici.duvody.some(d => d.klic === 'nesmysl') && (await ulz('zakaznici').cti('nesmysl')) === null, oZ.casti.zakaznici);

  /* PR (21. 11. 2026, B257): připomínky ze zálohy projdou očistou jako nové;
   * jiný klíč (např. podvržený hash klíče koordinace) se neobnoví.
   * Pojistka: před dávkou PR část `pripominky` neznámá → 400. */
  podvrh.pripominky = {
    'p/P-0005': { id: 'P-0005', typ: 'chyba', text: 'Obnovená připomínka ze zálohy.', autor: 'obchodnik@priklad.cz', kdy: '2026-11-01T00:00:00Z',
      stav: 'resi', roadmapa: '712', zdroj: 'test', snimek: true, skript: '<script>x</script>', kontext: { obrazovka: 'Kalkulace OCK', navic: 1 } },
    'p/P-0006': { id: 'P-0006', typ: 'xss', text: 'Neznámý typ se neobnoví.', stav: 'nova' },
    'klic': { hash: 'a'.repeat(64) },
    'nastaveni': { zapnuto: true, limitDen: 99999, role: ['Obchodník', 'Hacker'] },
  };
  const oP = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['pripominky'] }, cookie);
  const pz = await ulz('pripominky').cti('p/P-0005');
  test('PR: připomínka ze zálohy projde očistou (bez cizích polí, bez snímku, roadmapa #712)',
    oP.ok === true && !!pz && pz.stav === 'resi' && pz.roadmapa === '#712' && pz.snimek === false && !('skript' in pz) && !('navic' in pz.kontext), oP.casti || oP);
  test('PR: neznámý typ ani klíč „klic" se neobnoví', oP.ok === true && (await ulz('pripominky').cti('p/P-0006')) === null
    && (await ulz('pripominky').cti('klic')) === null && oP.casti.pripominky.duvody.some(d => d.klic === 'klic'), oP.casti && oP.casti.pripominky);
  const nz = await ulz('pripominky').cti('nastaveni');
  test('PR: nastavení připomínek ze zálohy očištěné (limit strop, role jen známé)', !!nz && nz.limitDen === 200 && nz.role.join() === 'Obchodník', nz);

  podvrh.zobrazeni = { matice: { cizi: { 'Obchodník': true }, sekce: 'x' }, kdo: 'spravce', kdy: '2026-10-12' };
  const oM = await obnovJson({ zdroj: { soubor: podvrh }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zobrazeni'], hesloSpravce: 'Docasne.Heslo.123' }, cookie);   // B188: matice jen s heslem
  const mz = await ulz('program').cti('zobrazeni');
  test('B100: matice zobrazení ze zálohy projde očistou (jako /api/zobrazeni)',
    oM.ok === true && !!mz && JSON.stringify(mz.matice) === JSON.stringify(ZOBm.zobrazeniOciste(podvrh.zobrazeni.matice)) && !('cizi' in mz.matice), mz);
}

/* ===== #401 (12. 10. 2026): zveřejněný slovník v záloze a obnově =====
 * Poučení z B9 a B104: co se ukládá, musí být v záloze i obnově. A obnova
 * pouští do databáze jen to, co by prošlo zveřejněním (/api/slovnik) —
 * záloha je soubor, který mohl projít čímkoli. */
console.log('\n===== #401: zveřejněný slovník v záloze a obnově =====');
{
  const H = { 'Heslo zálohy #401': ['Backup entry', 'Sicherungseintrag', 'Entrée de sauvegarde'] };
  const zv = await (await post(slovnikFn, 'http://x/api/slovnik', { hesla: H, poznamka: 'před zálohou' }, cookie)).json();
  await post(slovnikFn, 'http://x/api/slovnik', { hesla: Object.assign({ 'Další #401': ['More', '', ''] }, H) }, cookie);
  test('#401: příprava — dvě zveřejněné verze', zv.ok === true, zv);
  const zal = (await (await get(zaloha, 'http://x/api/zaloha', cookie)).json()).zaloha;
  test('#401: záloha nese slovník s historií', !!zal.slovnik && zal.slovnik.platny.verze === zv.verze + 1
    && zal.slovnik.historie.length >= 1, zal.slovnik && zal.slovnik.platny);
  const puvodni = await ulz('program').cti('slovnik');
  await ulz('program').zapis('slovnik', null);
  const ob = await obnovJson({ zdroj: { soubor: zal }, rezim: 'doplnit', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  const ul = await ulz('program').cti('slovnik');
  test('#401: cyklus záloha → obnova: slovník shodný', ob.ok === true && JSON.stringify(ul) === JSON.stringify(puvodni),
    { ob: ob.casti && ob.casti.slovnik });
  const nahled = await obnovJson({ zdroj: { soubor: zal }, rezim: 'doplnit', nahled: true }, cookie);
  test('#401: náhled obnovy uvádí část slovnik', !!(nahled.casti && nahled.casti.slovnik), nahled.casti && Object.keys(nahled.casti));

  /* otrávená záloha: platná verze s prototypovým klíčem → přeskočí se celá */
  const otrava = JSON.parse(JSON.stringify(zal));
  otrava.slovnik.platny.hesla = JSON.parse('{"__proto__":["x","y","z"],"Heslo":["a","b","c"]}');
  const textOtravy = JSON.stringify(otrava);
  test('#401: (podvrh opravdu nese klíč __proto__)', textOtravy.indexOf('"__proto__"') >= 0);
  const r1 = await obnov({ zdroj: { soubor: JSON.parse(textOtravy) }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  const o1 = await r1.json();
  test('#401: platná verze s klíčem __proto__ se neobnoví',
    o1.ok === true && o1.casti.slovnik.preskocene === 1 && JSON.stringify(await ulz('program').cti('slovnik')) === JSON.stringify(puvodni), o1.casti);
  const delky = JSON.parse(JSON.stringify(zal));
  delky.slovnik.platny.hesla = { 'Heslo': ['x'.repeat(2001), '', ''] };
  const o2 = await obnovJson({ zdroj: { soubor: delky }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  test('#401: překlad nad strop délky se neobnoví', o2.ok === true && o2.casti.slovnik.preskocene === 1, o2.casti);
  /* vadná starší verze z historie vypadne, platná projde */
  const hist = JSON.parse(JSON.stringify(zal));
  hist.slovnik.platny.hesla = { 'Nové heslo #401': ['New', 'Neu', 'Nouveau'] };
  hist.slovnik.historie.push({ verze: 0, hesla: { 'X': 'neplatné' } });
  const o3 = await obnovJson({ zdroj: { soubor: hist }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  const ul3 = await ulz('program').cti('slovnik');
  test('#401: obnova s očistou zapíše platnou verzi', o3.ok === true && !!ul3 && ul3.platny.hesla['Nové heslo #401'][0] === 'New', o3.casti);
  test('#401: vadná starší verze z historie vypadla', !!ul3 && ul3.historie.every(h => h.verze >= 1 && Array.isArray(h.hesla && Object.values(h.hesla)[0])),
    ul3 && ul3.historie);
  test('#401: obnovený slovník jde přečíst (GET 200)',
    (await get(slovnikFn, 'http://x/api/slovnik', cookie)).status === 200);

  /* ---- nálezy nezávislé revize #401 (12. 10. 2026) ---- */
  const pred = JSON.stringify(await ulz('program').cti('slovnik'));
  const sVerzi = (v) => { const x = JSON.parse(JSON.stringify(zal)); x.slovnik.platny.verze = v; return x; };
  /* JSON neunese Infinity — v souboru zálohy může být 1e999 (parsuje se jako Infinity) */
  const s999 = JSON.parse(JSON.stringify(sVerzi(424242)).replace('"verze":424242', '"verze":1e999'));
  test('rev #401 N7: (podvrh opravdu nese verzi Infinity)', s999.slovnik.platny.verze === Infinity);
  for (const [jm, soubor] of [['1e300', sVerzi(1e300)], ['Infinity (1e999)', s999], ['1,5', sVerzi(1.5)], ['1000001', sVerzi(1000001)]]) {
    const o = await obnovJson({ zdroj: { soubor }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
    test('rev #401 N7: platná verze ' + jm + ' se neobnoví', o.ok === true && o.casti.slovnik.preskocene === 1
      && JSON.stringify(await ulz('program').cti('slovnik')) === pred, o.casti && o.casti.slovnik);
  }
  const histVelka = JSON.parse(JSON.stringify(zal));
  histVelka.slovnik.historie = [{ verze: 1e300, hesla: {} }].concat(histVelka.slovnik.historie);
  const oH = await obnovJson({ zdroj: { soubor: histVelka }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  const ulH = await ulz('program').cti('slovnik');
  test('rev #401 N7: starší verze 1e300 z historie vypadne', oH.ok === true && ulH.historie.every(h => h.verze >= 1 && h.verze <= 1e6), ulH.historie.map(h => h.verze));
  const prazdna = JSON.parse(JSON.stringify(zal));
  prazdna.slovnik.platny.hesla = { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['', '', ''] };
  const oP = await obnovJson({ zdroj: { soubor: prazdna }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  test('rev #401 N4: platná verze s vymazaným zabudovaným překladem se neobnoví', oP.ok === true && oP.casti.slovnik.preskocene === 1, oP.casti);
  const proto = JSON.parse(JSON.stringify(zal));
  proto.slovnik.platny.hesla = { '__proto__:': ['x', 'y', 'z'] };
  const oN = await obnovJson({ zdroj: { soubor: proto }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  test('rev #401 N2: heslo „__proto__:" se neobnoví', oN.ok === true && oN.casti.slovnik.preskocene === 1, oN.casti);
  /* N5: historie v bajtech — platná + předchozí verze s diakritikou: znaků pod 2 M, bajtů nad */
  const tezka = {}; for (let i = 0; i < 300; i++) tezka['Heslo ' + i] = ['č'.repeat(1990), '', ''];
  const velka = JSON.parse(JSON.stringify(zal));
  velka.slovnik.platny = { verze: 5, kdy: 'x', kdo: 'x', hesla: tezka };
  velka.slovnik.historie = [{ verze: 4, kdy: 'x', kdo: 'x', hesla: tezka }];
  const oV = await obnovJson({ zdroj: { soubor: velka }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['slovnik'] }, cookie);
  const ulV = await ulz('program').cti('slovnik');
  test('rev #401 N5: obnova drží strop záznamu v bajtech (historie se zkrátí)',
    oV.ok === true && !!ulV && ulV.platny.verze === 5 && ulV.historie.length === 0
    && new TextEncoder().encode(JSON.stringify(ulV)).length <= 2 * 1024 * 1024, oV.casti);
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
