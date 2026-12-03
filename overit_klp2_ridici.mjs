/* Ověření v prohlížeči: KLP2 bod 5 (#859, K73-N2) — VÝMĚNA ŘÍDÍCÍHO ZÁKAZNÍKA
 * A KRYCÍ LIST (J. V. 3. 12. 2026: „pokud se u zakázky změní řídící zákazník,
 * musí se změnit i všechny identifikační údaje na krycím listu“).
 * ============================================================================
 *
 * Zakázka se dvěma zákazníky (A řídící, B další). V krycím listu OCK ruční
 * hodnoty za A i za B (pole zákazníka: druhý podepisující, faktury v kopii)
 * a sdílené údaje smlouvy (místo plnění — druh stavby, denní pokuta). Pak
 * tisk nabídky pro B a „Prodáno“ B (B se stane řídícím). Hlídá, že
 *   1) POTVRZENÍ prodeje nehlásí jako prázdná sdílená pole, která krycí list
 *      ukazuje vyplněná (K73-N2: TEST 9993), a pole zákazníka hlásí podle B;
 *   2) režim DPH ve smlouvě je pole zákazníka (J. V. 3. 12., varianta a):
 *      ruční volba A po výměně neplatí pro B (B má předvyplnění podle DIČ);
 *   3) po prodeji KRYCÍ LIST na obrazovce, NÁHLED ZÁPISU (pdnPodklad za
 *      prodanou variantu — tentýž podklad jde do dealu) a DATA SMLOUVY O DÍLO
 *      (sodData v pohledu vítěze) ukazují TYTÉŽ hodnoty = hodnoty vítěze B;
 *      hodnoty A nikde.
 *
 * POJISTKA PROTI PRÁZDNÉMU TESTU: se sestavením před KLP2 (vzProdejSodPrazdna
 * čte sdílená pole pravidlem polí zákazníka) běh skončí červeně v bodě 1 —
 * viz commit.
 *
 * Smyšlené údaje (…@priklad.cz), zkušební ceník.
 * Spuštění: KNG_NEZVYSOVAT_VERZI=1 python3 build.py && node overit_klp2_ridici.mjs
 *   (bez globálního playwrightu: NODE_PATH=$(npm root -g) node overit_klp2_ridici.mjs)
 */
import { createRequire } from 'module';
import { fileURLToPath } from 'node:url';

const KOREN = fileURLToPath(new URL('.', import.meta.url));
const KDE = new URL('dist/kalkulacka.html', import.meta.url).href;
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Playwright není k dispozici. Spuštění: NODE_PATH=$(npm root -g) node overit_klp2_ridici.mjs'); process.exit(2); }
const DG = require(KOREN + 'src/docxgen.js');
const ZC = require(KOREN + 'src/zkusebni_cenik.js');
const START = Date.now();

let ok = 0, fail = 0;
const zkus = (popis, podminka, detail) => {
  if (podminka) { ok++; console.log('  ✓ ' + popis); }
  else { fail++; console.log('  ✕ ' + popis + (detail === undefined ? '' : '  → ' + JSON.stringify(detail).slice(0, 900))); }
};

const ZAKLAD = '2026 - OPR - CN - 9971';
const udaje = (pref, ico) => ({
  objednatel: pref + ' Nazev s.r.o.', adresaObjednatele: pref + 'ova 11, 110 00 Praha 1', ico, dic: 'CZ' + ico,
  kontakt: pref + ' Kontakt, ' + pref.toLowerCase() + '.kontakt@priklad.cz',
});
const UA = udaje('Alfaridici', '81726350');
const UB = udaje('Betaridici', '72635487');
/* Ruční hodnoty krycího listu: pole zákazníka za A a za B, sdílené údaje SoD jednou. */
const ZAK_POLE = { objPodpis2Jmeno: ['Alfa Druhy Podpis', 'Beta Druhy Podpis'], objKopie1: ['alfa.kopie@priklad.cz', 'beta.kopie@priklad.cz'] };
const SDILENA = { sodMistoPlneni: 'bytový dům', sodPokutaDenni: '1 000 Kč' };
/* Režim DPH ve smlouvě (J. V. 3. 12., varianta a: pole zákazníka): A ručně „česká DPH“,
 * B bez ruční volby → předvyplnění podle DIČ B (CZ → přenesená povinnost). */
const DPH_A = 'česká DPH v zákonné sazbě', DPH_B = 'přenesená daňová povinnost (tuzemsko)';

const sablonaB64 = Buffer.from(await (await DG.docxDokumentBlob('Nabídka', [
  { sekce: 'HLAVIČKA', radky: [['Objednatel', '{{OBJEDNATEL}}'], ['Číslo nabídky', '{{CISLO_NABIDKY}}'], ['Název akce', '{{NAZEV_AKCE}}']] },
  { sekce: 'CENA', radky: [['VÝTAHOVÁ ŠACHTA', '{{CENA_BEZ_DPH}} bez DPH']] },
])).arrayBuffer()).toString('base64');

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'cs-CZ' });
const p = await ctx.newPage();
const konzole = [];
p.on('pageerror', e => konzole.push('pageerror: ' + e.message));
p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|\/api\//.test(m.text())) konzole.push('error: ' + m.text()); });
p.on('dialog', d => d.dismiss().catch(() => {}));
await p.goto(KDE);
await p.waitForFunction(() => typeof NAST !== 'undefined' && typeof render === 'function', null, { timeout: 15000 });
await p.waitForTimeout(400);

zkus('sestavení obsahuje víc zákazníků, krycí list a podklad zápisu (vzProdejSodPrazdna, klSet, pdnPodklad, sodData)',
  await p.evaluate(() => ['vzProdejSodPrazdna', 'klSet', 'pdnPodklad', 'sodData', 'vzTiskPohled'].every(f => typeof window[f] === 'function')));

await p.evaluate(sab => {
  window.__dlg = [];
  window.potvrd = (t) => { window.__dlg.push({ druh: 'potvrd', text: String(t) }); return Promise.resolve(true); };
  window.hlaska = (t) => { window.__dlg.push({ druh: 'hlaska', text: String(t) }); return Promise.resolve(); };
  window.dotaz = () => Promise.resolve('');
  HTMLAnchorElement.prototype.click = function () {};
  window.print = () => {};
  window.prodUiUloz = () => Promise.resolve({ ok: true, duvod: '' });
  window.vzPoProdejiPd = () => Promise.resolve(null);
  const bin = atob(sab); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  window.__sablona = u.buffer;
}, sablonaB64);

/* Zakázka A + B, ruční hodnoty KL za A (řídící) a za B (otevřený zákazník). */
const priprav = await p.evaluate(([c, cp, uA, uB, zaklad, zakPole, sdilena]) => {
  Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
  Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
  ONLINE_STAV.ja = { email: 'obchodnik.klp2@priklad.cz', role: 'Obchodník', jmeno: 'Obchodnik KLP2' };
  ONLINE_STAV.funkce = { viceZakazniku: true };
  VZ_UI.otevreny = ''; VZ_UI.form = null; VZ_UI.odstranit = null; VZ_UI.prodej = null;
  ZAK = novaZakazka(); syncVarianta();
  Object.assign(Z, { typSachty: 'exteriérová', profily: JSON.parse(JSON.stringify(PROFILY_VYCHOZI['exteriérová'])), zaskleni: 'na terče',
    sirka: 1.6, hloubka: 2.1, zdvih: 12, prejezd: 3.3, prohluben: 1.2, nastupiste: 4 });
  OCK.fixes = true; Object.keys(C).forEach(k => delete C[k]); Object.assign(C, JSON.parse(JSON.stringify(c))); delete C.prazdny; delete C.ukazkove;
  ZAK.autor = 'obchodnik.klp2@priklad.cz';
  ZAK.cislo = zaklad; ZAK.datum = objDnes();
  ZAK.nazevAkce = 'Bytovy dum Ridici';
  ZAK.adresa = 'Ridici 5, 120 00 Praha 2';
  ['objednatel', 'adresaObjednatele', 'ico', 'dic', 'kontakt'].forEach(k => { ZAK[k] = uA[k]; });
  const rid = aktivniVarianta(ZAK); rid.nazev = 'Varianta 1';
  const rB = vzPridej(ZAK, uB, { kdo: 'obchodnik.klp2@priklad.cz' });
  if (!rB.ok) return { chyba: rB.chyba };
  ZAK.aktivni = rid.id; syncVarianta();
  prepniTab('kryci'); render();
  /* Řídící A: pole zákazníka za A + sdílené údaje. */
  Object.keys(zakPole).forEach(k => klSet(k, zakPole[k][0]));
  Object.keys(sdilena).forEach(k => klSet(k, sdilena[k]));
  klSet('sodDphRezim', 'česká DPH v zákonné sazbě');
  /* Otevřený zákazník B: jeho vlastní pole zákazníka. */
  vzOtevri('z2'); prepniTab('kryci'); render();
  Object.keys(zakPole).forEach(k => klSet(k, zakPole[k][1]));
  return { B: rB.zakaznik.id, varianta: rid.id };
}, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj(), UA, UB, ZAKLAD, ZAK_POLE, SDILENA]);
zkus('zakázka A + B, ruční hodnoty KL za A i za B', !priprav.chyba && priprav.B === 'z2', priprav);

/* Hodnota řádku krycího listu OCK na obrazovce (vstup s klSet('<id>', …)). */
const naObrazovce = (ids) => p.evaluate((ids) => {
  prepniTab('kryci'); render();
  const out = {};
  ids.forEach(id => {
    const vse = [...document.querySelectorAll('#page-kryci input, #page-kryci textarea, #page-kryci select')];
    const jeho = (e) => ["klSet('" + id + "'", "klVyber('" + id + "'"].some(x => (e.getAttribute('onchange') || '').includes(x));
    const sel = vse.find(e => e.tagName === 'SELECT' && jeho(e));
    const txt = vse.find(e => e.tagName !== 'SELECT' && e.type !== 'radio' && jeho(e));
    /* Výběr z číselníku (místo plnění): vybraná volba, u „jiné znění…“ textové pole vedle. */
    out[id] = sel ? (txt ? txt.value : sel.value) : (txt ? txt.value : null);
  });
  return out;
}, ids);
const IDS = Object.keys(ZAK_POLE).concat(Object.keys(SDILENA), ['sodDphRezim']);

{
  await p.evaluate(() => { VZ_UI.otevreny = ''; render(); });
  const a = await naObrazovce(['objPodpis2Jmeno', 'sodDphRezim', 'sodMistoPlneni']);
  zkus('před prodejem (řídící A): krycí list ukazuje hodnoty A a sdílené údaje', a.objPodpis2Jmeno === ZAK_POLE.objPodpis2Jmeno[0]
    && a.sodDphRezim === DPH_A && a.sodMistoPlneni === SDILENA.sodMistoPlneni, a);
}

/* ============ 1) potvrzení prodeje B ============ */
console.log('Potvrzení „Prodáno zákazníkovi B“');
{
  const ch = await p.evaluate(async () => {
    vzOtevri('z2');
    SABLONA_DOCX = { nazev: 'Sablona_NABIDKA_CN_test.docx', data: window.__sablona };
    try { await nabidkaWordGeneruj(null); return ''; } catch (e) { return String(e && e.message || e); }
  });
  zkus('nabídka pro B vytištěna (Prodáno u B jde)', !ch, ch);
  const prazdna = await p.evaluate((v) => vzProdejSodPrazdna(ZAK, 'z2', v), priprav.varianta);
  zkus('potvrzení nehlásí jako prázdná sdílená pole vyplněná v krycím listu (místo plnění, denní pokuta) — K73-N2',
    !prazdna.some(x => /Místo plnění|Pokuta za prodlení zákazníka/.test(x)), prazdna);
  zkus('potvrzení nehlásí jako prázdná pole zákazníka, která B vyplněná má (druhý podepisující, kopie 1)',
    !prazdna.some(x => /Druhý podepisující za zákazníka — jméno|Faktury v kopii na \(1\)/.test(x)), prazdna);
  zkus('potvrzení dál hlásí, co B opravdu nemá (Faktury v kopii na (2))', prazdna.some(x => /Faktury v kopii na \(2\)/.test(x)), prazdna);
  await p.evaluate(() => { prepniTab('kalk'); render(); });
  await p.click('#vzKarta_ock tr[data-vz="z2"] + tr button:text-is("Prodáno")');
  const pot = await p.evaluate(() => { const e = document.getElementById('vzProdejPotvrzeni'); return e ? e.textContent.replace(/\s+/g, ' ') : ''; });
  zkus('karta potvrzení: řádek „Krycí list — smlouva o dílo“ bez místa plnění a pokuty', !!pot && !/Místo plnění|Pokuta za prodlení/.test(pot), pot);
  await p.click('#vzProdejAno');
  await p.waitForTimeout(200);
  const po = await p.evaluate(() => ({ ridici: ZAK.vzRidici.id, obj: ZAK.objednatel, prod: (ZAK.varianty.find(v => v.prodano) || {}).prodano }));
  zkus('prodáno B: B je řídící, hlavička B', po.ridici === 'z2' && po.obj === UB.objednatel && po.prod && po.prod.zakaznik === 'z2', po);
}

/* ============ 2) po prodeji: KL = náhled zápisu = SoD = hodnoty B ============ */
console.log('\nPo prodeji B: krycí list, náhled zápisu a smlouva o dílo');
{
  const ocek = {}; Object.keys(ZAK_POLE).forEach(k => { ocek[k] = ZAK_POLE[k][1]; }); Object.assign(ocek, SDILENA, { sodDphRezim: DPH_B });
  await p.evaluate(() => { VZ_UI.otevreny = ''; render(); });
  const kl = await naObrazovce(IDS);
  zkus('krycí list na obrazovce: hodnoty vítěze B (pole zákazníka B, sdílené údaje)', IDS.every(k => kl[k] === ocek[k]), { kl, ocek });
  const nahled = await p.evaluate((ids) => {
    const v = ZAK.varianty.find(x => x.prodano);
    const pod = prodUiPodklad(v);
    const h = (pod && pod.strany && pod.strany.ock && pod.strany.ock.hodnoty) || {};
    const out = {}; ids.forEach(k => { out[k] = h[k]; });
    return { out, objednatel: h.zakaznik };
  }, IDS);
  zkus('náhled zápisu prodeje (podklad do dealu): tytéž hodnoty vítěze B', IDS.every(k => nahled.out[k] === ocek[k]) && nahled.objednatel === UB.objednatel, { nahled, ocek });
  const sod = await p.evaluate(() => {
    const v = ZAK.varianty.find(x => x.prodano);
    const zak = vzTiskPohled(ZAK, vzRidiciId(ZAK), v) || ZAK;
    const vv = (typeof vzTiskVarianta === 'function' && vzTiskVarianta(zak, v)) || v;
    let d = null, chyba = '';
    try { d = sodData(zak, vv, JEKLY, 'cz', null); } catch (e) { chyba = String(e && e.message || e); }
    const ph = (d && d.placeholders) || {};
    return { chyba, dph: kryciPoleHodnota(zak, vv, 'sodDphRezim'), podpis2: ph.OBJEDNATEL_PODPIS2_JMENO, kopie1: ph.OBJEDNATEL_KONTAKT_KOPIE1, pokuta: ph.SOD_POKUTA_DENNI,
      misto: ph.SOD_MISTO_PLNENI_DRUH, objednatel: ph.OBJEDNATEL };
  });
  zkus('smlouva o dílo (data tisku, pohled vítěze): režim DPH a druhý podepisující a kopie faktur B, pokuta a místo plnění sdílené',
    !sod.chyba && sod.dph === DPH_B && sod.podpis2 === ZAK_POLE.objPodpis2Jmeno[1] && sod.kopie1 === ZAK_POLE.objKopie1[1]
    && String(sod.pokuta || '').includes('1 000') && String(sod.misto || '').includes('bytový dům'), sod);
  const vse = JSON.stringify({ kl, nahled, sod });
  zkus('hodnoty A (druhý podepisující, kopie A) nejsou v krycím listu, náhledu ani smlouvě',
    !vse.includes(ZAK_POLE.objPodpis2Jmeno[0]) && !vse.includes(ZAK_POLE.objKopie1[0]), vse.slice(0, 400));
}

await b.close();
if (konzole.length) { console.log('\nKonzole:\n  ' + konzole.join('\n  ')); }
const sec = ((Date.now() - START) / 1000).toFixed(1);
console.log(`\n${fail ? '✕' : '✓'} overit_klp2_ridici: ${ok} OK, ${fail} FAIL, ${sec} s`);
process.exit(fail || konzole.length ? 1 : 0);
