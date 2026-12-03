/* Ověření v prohlížeči: #850 — číslo cenové nabídky z čísla dealu (J. V. 1. a 2. 12. 2026).
 *
 * Nad sestaveným buildem (dist/kalkulacka.html) dělá to, co obchodník:
 *   1. zakázka s číslem z dealu OPR-CN-444 (pdDealId 444): Kompletní náhled
 *      a tisk nabídky OCK nese OPR-CN-444, bez upozornění „nemá číslo z dealu“;
 *      varianta 2 tiskne OPR-CN-444.2; návrh čísla SoD = SOD-OPR-CN-444;
 *   2. zakázka se starou ruční řadou (bez dealu): tisk NENÍ zablokovaný,
 *      v kartě nabídky i v liště náhledu svítí upozornění (noprint);
 *   3. nabídka PROJ OVP-CN-445 (náhled) nese číslo, objednávka OBJ-OVP-CN-445;
 *   4. ruční vepsání OPR-CN-999 do čísla nabídky zakázky bez dealu 999 se
 *      odmítne hláškou a číslo zůstane (invariant O7).
 *
 *   NODE_PATH=$(npm root -g) node overit_850_cislo_deal.mjs
 * Pojistka: před #850 harness padá (cislo_deal.js ani upozornění v sestavení
 * nejsou, SoD by byla OPR-SOD-444, ruční OPR-CN-999 by prošlo). */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const KOREN = fileURLToPath(new URL('.', import.meta.url));
const { casLimit } = createRequire(import.meta.url)(KOREN + 'nastroje/harness_cekani.js');
const ZC = createRequire(import.meta.url)(KOREN + 'src/zkusebni_cenik.js');
const KDE = new URL('dist/kalkulacka.html', import.meta.url).href;
const vysl = [];
const ok = (co, podm, info) => { console.log((podm ? '  ✓ ' : '  ✗ ') + co + (podm || info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 400))); vysl.push(!!podm); };

const b = await chromium.launch({ timeout: casLimit(12) });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
p.setDefaultTimeout(casLimit(2));
p.setDefaultNavigationTimeout(casLimit(4));
const konzole = [];
p.on('pageerror', e => konzole.push('pageerror: ' + e.message));
p.on('dialog', d => d.dismiss().catch(() => {}));
await p.goto(KDE);
await p.waitForFunction(() => typeof render === 'function' && typeof DEFAULT_CENIK !== 'undefined' && document.readyState === 'complete', null, { timeout: casLimit(12) });

ok('sestavení obsahuje cislo_deal.js i upozornění (cdCislo, cdBezDealuLista)',
  await p.evaluate(() => typeof cdCislo === 'function' && typeof cdBezDealuLista === 'function'));

await p.evaluate(() => {
  window.__dlg = [];
  window.potvrd = (t, o) => { window.__dlg.push({ druh: 'potvrd', text: String(t) }); return Promise.resolve(false); };
  window.hlaska = (t, o) => { window.__dlg.push({ druh: 'hlaska', nadpis: (o && o.nadpis) || '', text: String(t) }); return Promise.resolve(); };
  window.volba = (t) => { window.__dlg.push({ druh: 'volba', text: String(t) }); return Promise.resolve('zrusit'); };
  window.__okna = [];
  const open = window.open;
  window.open = function () { const w = open.apply(window, arguments); if (w) window.__okna.push(w); return w; };
  window.print = () => {};
});

const priprav = (cislo, deal, varianta2) => p.evaluate(([c, cp, cislo, deal, varianta2]) => {
  Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
  Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
  if (typeof ONLINE_STAV !== 'undefined') ONLINE_STAV.ja = { email: 'obch.850@priklad.cz', role: 'Obchodník', jmeno: 'Obch 850' };
  ZAK = novaZakazka(); syncVarianta();
  Object.assign(Z, { typSachty: 'exteriérová', profily: JSON.parse(JSON.stringify(PROFILY_VYCHOZI['exteriérová'])), zaskleni: 'na terče',
    sirka: 1.6, hloubka: 2.1, zdvih: 12, prejezd: 3.3, prohluben: 1.2, nastupiste: 4 });
  OCK.fixes = true; Object.keys(C).forEach(k => delete C[k]); Object.assign(C, JSON.parse(JSON.stringify(c))); delete C.prazdny; delete C.ukazkove;
  ZAK.autor = 'obch.850@priklad.cz';
  ZAK.cislo = cislo; ZAK.datum = '2026-12-02'; ZAK.nazevAkce = 'Bytovy dum Ukazkova 850'; ZAK.adresa = 'Ukazkova 5, Praha';
  ZAK.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  if (deal) ZAK.pdDealId = deal; else delete ZAK.pdDealId;
  if (varianta2) { const k = klonujVariantu(ZAK, aktivniVarianta(ZAK).id); ZAK.aktivni = k.id; ZAK.varianty.forEach(v => { v.ridici = v.id === k.id; }); }
  syncVarianta();
  window.__dlg.length = 0; window.__okna.length = 0;
  prepniTab('spec'); render();
}, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj(), cislo, deal || '', !!varianta2]);

const nahled = async (kod) => {
  await p.evaluate(async kod => { window.__okna.length = 0; try { await (0, eval)(kod); } catch (e) { window.__chyba = String(e && e.message || e); } }, kod);
  await p.waitForTimeout(200);
  return p.evaluate(() => window.__okna.map(w => { let h = ''; try { h = w.document.documentElement.outerHTML; } catch (e) { h = ''; } try { w.close(); } catch (e) { /* */ } return h; }).join('\n'));
};
const text = h => String(h || '').replace(/<[^>]+>/g, ' ').replace(/[\s ]+/g, ' ');

/* 1. číslo z dealu */
await priprav('OPR-CN-444', '444');
const lista = () => p.evaluate(() => { const e = document.querySelector('[data-cd="bez-dealu"]'); return e ? e.textContent : ''; });
const tiskTlacitko = () => p.evaluate(() => [...document.querySelectorAll('button')].filter(x => /Kompletní náhled a tisk nabídky/.test(x.textContent))
  .map(x => ({ disabled: x.disabled, title: x.title || '' })));
ok('OPR-CN-444 s dealem: v kartě nabídky bez upozornění', (await lista()) === '');
const tiskSDealem = await tiskTlacitko();
let h = await nahled('nabidkaOckDokument()');
ok('náhled a tisk nabídky OCK vznikl a nese OPR-CN-444', !!h && /OPR-CN-444(?![\d.])/.test(text(h)), text(h).slice(0, 300));
ok('… bez upozornění „nemá číslo z dealu“', !/nemá číslo z dealu/.test(h));
ok('návrh čísla SoD = SOD-OPR-CN-444', await p.evaluate(() => sodCisloNavrh(cisloSVariantou(ZAK, aktivniVarianta(ZAK)))) === 'SOD-OPR-CN-444');
ok('zákazník B ve variantě 1 = OPR-CN-444.1.B', await p.evaluate(() => vzCisloSPismenem(ZAK.cislo, 'B')) === 'OPR-CN-444.1.B');
await priprav('OPR-CN-444', '444', true);
h = await nahled('nabidkaOckDokument()');
ok('varianta 2: náhled nese OPR-CN-444.2', /OPR-CN-444\.2/.test(text(h)), text(h).slice(0, 300));
ok('varianta 2: SoD = SOD-OPR-CN-444.2', await p.evaluate(() => sodCisloNavrh(cisloSVariantou(ZAK, aktivniVarianta(ZAK)))) === 'SOD-OPR-CN-444.2');

/* 2. stará ruční řada bez dealu */
await priprav('2026 - OPR - CN - 0412', '');
ok('bez dealu: v kartě nabídky upozornění „nemá číslo z dealu“', /nemá číslo z dealu/.test(await lista()));
const tiskBez = await tiskTlacitko();
ok('bez dealu: tlačítko tisku zhasíná stejně jako s dealem — číslo z dealu tisk neblokuje',
  JSON.stringify(tiskBez.map(x => x.disabled)) === JSON.stringify(tiskSDealem.map(x => x.disabled)) && tiskBez[0] && tiskBez[0].disabled === false
  && !tiskBez.some(x => /z dealu/i.test(x.title)), [tiskBez, tiskSDealem]);
h = await nahled('nabidkaOckDokument()');
ok('bez dealu: náhled vznikl se starým číslem', /2026-OPR-CN-0412|2026 - OPR - CN - 0412/.test(text(h)), text(h).slice(0, 200));
ok('bez dealu: lišta náhledu upozorní (noprint)', /class="cd-bez-dealu noprint"/.test(h) && /nemá číslo z dealu/.test(h));

/* 3. PROJ */
await priprav('', '');
const proj = await p.evaluate(() => {
  ZAK.jenProj = true; ZAK.cislo = 'OVP-CN-445'; ZAK.pdDealId = '445';
  if (ZAK.projHlavicka && typeof ZAK.projHlavicka === 'object') ZAK.projHlavicka.cislo = 'OVP-CN-445';
  syncVarianta(); prepniTab('kalkproj'); render();
  return { cislo: projCisloNabidky(ZAK), obj: objednavkaProjCislo(projCisloNabidky(ZAK)), sod: sodCisloNavrh(projCisloNabidky(ZAK)),
    lista: typeof cdBezDealuLista === 'function' ? cdBezDealuLista('proj') : 'x' };
});
ok('PROJ: číslo OVP-CN-445, objednávka OBJ-OVP-CN-445, SoD SOD-OVP-CN-445, bez upozornění',
  proj.cislo === 'OVP-CN-445' && proj.obj === 'OBJ-OVP-CN-445' && proj.sod === 'SOD-OVP-CN-445' && proj.lista === '', proj);
h = await nahled('nabidkaProjNahled()');
ok('PROJ: náhled nabídky nese OVP-CN-445', /OVP-CN-445/.test(text(h)), text(h).slice(0, 200));

/* 4. invariant v dialogu čísla */
await priprav('2026 - OPR - CN - 0413', '');
const inv = await p.evaluate(() => { window.__dlg.length = 0; const r = cnZmenaUI('OPR-CN-999'); return { r, dlg: window.__dlg.slice(), cislo: ZAK.cislo }; });
await p.waitForTimeout(100);
ok('ruční OPR-CN-999 bez dealu 999: hláška a číslo beze změny', inv.r === true && inv.cislo === '2026 - OPR - CN - 0413'
  && inv.dlg.some(d => d.druh === 'hlaska' && /deal 999/.test(d.text)), inv);

ok('bez chyb stránky', konzole.length === 0, konzole);
await b.close();
const spatne = vysl.filter(x => !x).length;
console.log(spatne ? '\n✗ #850: ' + spatne + ' z ' + vysl.length + ' kontrol neprošlo' : '\n✓ #850: všech ' + vysl.length + ' kontrol prošlo');
process.exit(spatne ? 1 : 0);
