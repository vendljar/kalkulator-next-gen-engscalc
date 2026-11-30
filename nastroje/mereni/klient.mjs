/* Z0 (#628): měření klienta (dist/kalkulacka.html) v Chromiu — jen čte.
 *
 *   KNG_NEZVYSOVAT_VERZI=1 python3 build.py        # sestavení bez zvýšení verze
 *   node nastroje/mereni/klient.mjs [--opakovani 5] [--profil] [--json]
 *
 * Měří (lokálně, file://, bez serveru; smyšlený ceník src/zkusebni_cenik.js
 * a smyšlená zakázka TEST — žádná skutečná data):
 *  1) start: DOMContentLoaded, load, první vykreslení (FCP), čas skriptů
 *     (CDP Performance.getMetrics: ScriptDuration, TaskDuration), halda JS, uzly DOM;
 *  2) přepočet = změna zadání + render() u (a) typické zakázky, (b) 4 šachty
 *     × 3 zákazníci; rozpad podle dílčích render*() a počet volání výpočtu
 *     (vypocet, vypocetZ, vypocetProj…) na JEDEN render;
 *  3) s --profil: CPU profil 20 přepočtů (CDP Profiler), top funkce podle vlastního času;
 *  4) paměť: halda a uzly DOM po 50 přepočtech (únik = růst).
 * Vypínače víc šachet / víc zákazníků se zapnou jen v paměti stránky (jako
 * overit_vs_kalkulace.mjs), na server se nic neposílá.
 */
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') + '/';
const ZC = require(KOREN + 'src/zkusebni_cenik.js');
const KDE = pathToFileURL(KOREN + 'dist/kalkulacka.html').href;
const N = process.argv.includes('--opakovani') ? +process.argv[process.argv.indexOf('--opakovani') + 1] : 5;
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const f0 = x => (x == null || isNaN(x)) ? '—' : x.toFixed(0), f1 = x => (x == null || isNaN(x)) ? '—' : x.toFixed(1);
const vys = { start: [], prepocet: {}, profil: null, pamet: {} };

const b = await chromium.launch({ args: ['--no-sandbox'] });
async function stranka() {
  const ctx = await b.newContext({ locale: 'cs-CZ', viewport: { width: 1440, height: 950 } });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await cdp.send('Performance.enable');
  return { ctx, p, cdp };
}
const metriky = async cdp => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));

/* ---------- 1) start ---------- */
for (let i = 0; i < N; i++) {
  const { ctx, p, cdp } = await stranka();
  const t0 = Date.now();
  await p.goto(KDE, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof window.render === 'function' && document.querySelector('#outputs') && document.querySelector('#outputs').innerHTML.length > 500);
  const tHotovo = Date.now() - t0;
  const nav = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    return { dcl: n.domContentLoadedEventEnd, load: n.loadEventEnd, fcp: fcp ? fcp.startTime : null }; });
  const m = await metriky(cdp);
  vys.start.push({ ...nav, hotovo: tHotovo, skripty: m.ScriptDuration * 1000, ulohy: m.TaskDuration * 1000, layout: m.LayoutDuration * 1000,
    styl: m.RecalcStyleDuration * 1000, haldaMB: m.JSHeapUsedSize / 1e6, uzly: m.Nodes });
  await ctx.close();
}

/* ---------- 2) přepočet ---------- */
const DILCI = ['renderInputs', 'renderOutputs', 'renderNabidkaOck', 'renderDetail', 'renderTechspec', 'renderSpecData', 'renderKryci',
  'renderDetailProj', 'renderProj', 'renderKryciProj', 'renderCenik', 'renderCenikProj', 'renderZakazka', 'renderZakaznici',
  'renderSchvalovani', 'renderKalkHlavicka', 'protokolTik', 'historieTik', 'uloTik', 'onlineTik', 'aplikujViditelnostTabu'];
const VYPOCTY = ['vypocet', 'vypocetZ', 'vypocetProj', 'vypocetProjZ', 'vypocetZakazkyOck', 'vypocetOckDat', 'vypocetAkt', 'vypocetSachtyAkt', 'vypocetProjAkt'];
async function priprav(p, velka) {
  await p.goto(KDE, { waitUntil: 'load' });
  await p.waitForFunction(() => typeof window.render === 'function');
  await p.waitForTimeout(300);
  await p.evaluate(([c, cp, velka]) => {
    Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
    Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
    window.hlaska = () => Promise.resolve(); window.potvrd = () => Promise.resolve(true);
    window.viceSachetZapnuto = () => true;
    if (typeof window.viceZakaznikuZapnuto === 'function') window.viceZakaznikuZapnuto = () => true;
    ZAK = novaZakazka(); syncVarianta();
    ZAK.cislo = '2026 - OPR - CN - 7701 - TEST'; ZAK.nazevAkce = 'TEST Z0'; ZAK.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
    Object.assign(Z, { sirka: 1.6, hloubka: 2.1, zdvih: 12, prejezd: 2.7, prohluben: 1.05, nastupiste: 4 });
    OCK.fixes = true;
    prepniTab('kalk'); render();
    if (velka) {
      vsNazevSet('Výtah A'); vsPocetVariant('4');
      for (let i = 1; i < 4; i++) { vsAkt(i); Z.zdvih = 9 + 3 * i; vsNazevSet('Výtah ' + 'ABCD'[i]); if (i === 3) vsKsSet('2'); }
      vsAkt(0);
      vzPridej(ZAK, { objednatel: 'TEST – DRUHÝ ODBĚRATEL s.r.o.', kontakt: '' }, {});
      vzPridej(ZAK, { objednatel: 'TEST – TŘETÍ ODBĚRATEL s.r.o.', kontakt: '' }, {});
    }
    render();
    /* obal dílčích kreslení a výpočtů (globální funkce klasického skriptu) */
    window.__mer = { cas: {}, volani: {} };
    for (const f of window.__DILCI.concat(window.__VYPOCTY)) {
      const puv = window[f]; if (typeof puv !== 'function') continue;
      window[f] = function () { const t = performance.now(); try { return puv.apply(this, arguments); }
        finally { __mer.cas[f] = (__mer.cas[f] || 0) + performance.now() - t; __mer.volani[f] = (__mer.volani[f] || 0) + 1; } };
    }
  }, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj(), velka]);
}
async function prepocty(p, k, tab = 'kalk') {
  return p.evaluate(async ([k, tab]) => {
    prepniTab(tab); render();
    __mer.cas = {}; __mer.volani = {}; const casy = [], snimek = [];
    const dalsiSnimek = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    await dalsiSnimek();
    for (let i = 0; i < k; i++) {
      Z.zdvih = 12 + (i % 5) * 0.1; const t = performance.now(); render(); casy.push(performance.now() - t);
      await dalsiSnimek(); snimek.push(performance.now() - t);   // + styl, layout, vykreslení
    }
    return { casy, snimek, cas: __mer.cas, volani: __mer.volani, uzly: document.getElementsByTagName('*').length, html: document.body.innerHTML.length };
  }, [k, tab]);
}
for (const [klic, velka] of [['typicka', false], ['velka', true]]) {
  const { ctx, p, cdp } = await stranka();
  await p.addInitScript(([d, v]) => { window.__DILCI = d; window.__VYPOCTY = v; }, [DILCI, VYPOCTY]);
  await priprav(p, velka);
  const r = await prepocty(p, 20);
  const rz = await prepocty(p, 10, 'zakazka');
  /* paměť: 50 přepočtů, halda po GC */
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage');
  const m0 = await metriky(cdp);
  await prepocty(p, 50);
  await cdp.send('HeapProfiler.collectGarbage');
  const m1 = await metriky(cdp);
  vys.prepocet[klic] = { med: med(r.casy), snimek: med(r.snimek), max: Math.max(...r.casy), medZakazka: med(rz.casy), dilci: Object.fromEntries(Object.entries(r.cas).map(([k, v]) => [k, v / 20])),
    volani: Object.fromEntries(Object.entries(r.volani).map(([k, v]) => [k, v / 20])), uzly: r.uzly, htmlKB: r.html / 1e3 };
  vys.pamet[klic] = { haldaPredMB: m0.JSHeapUsedSize / 1e6, haldaPoMB: m1.JSHeapUsedSize / 1e6, uzlyPred: m0.Nodes, uzlyPo: m1.Nodes, listenery: m1.JSEventListeners };
  if (process.argv.includes('--profil')) {
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start'); await prepocty(p, 20); const { profile } = await cdp.send('Profiler.stop');
    const dt = profile.timeDeltas; const self = new Map(); const uzel = new Map(profile.nodes.map(n => [n.id, n]));
    profile.samples.forEach((id, i) => { const n = uzel.get(id); const cf = n.callFrame;
      const k = (cf.functionName || '(anonymní)') + (cf.url ? ' :' + (cf.lineNumber + 1) : ' ' + (cf.functionName ? '' : cf.url));
      self.set(k, (self.get(k) || 0) + (dt[i] || 0) / 1000); });
    const celkem = [...self.values()].reduce((a, b) => a + b, 0);
    vys.profil = vys.profil || {};
    vys.profil[klic] = { celkemMs: celkem, top: [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, v]) => ({ f: k, ms: v, pct: 100 * v / celkem })) };
  }
  await ctx.close();
}
await b.close();

if (process.argv.includes('--json')) { console.log(JSON.stringify(vys, null, 1)); process.exit(0); }
const s = k => med(vys.start.map(x => x[k]));
console.log(`1) Start (medián ${N} načtení, ms): DOMContentLoaded ${f0(s('dcl'))}, load ${f0(s('load'))}, FCP ${f0(s('fcp'))}, vykreslený výpočet ${f0(s('hotovo'))}`);
console.log(`   skripty ${f0(s('skripty'))} ms, úlohy celkem ${f0(s('ulohy'))} ms, layout ${f0(s('layout'))} ms, styly ${f0(s('styl'))} ms; halda ${f1(s('haldaMB'))} MB, uzlů DOM ${f0(s('uzly'))}`);
for (const [k, r] of Object.entries(vys.prepocet)) {
  console.log(`\n2) Přepočet — ${k === 'velka' ? '4 šachty × 3 zákazníci' : 'typická zakázka (1 šachta)'}: render() medián ${f1(r.med)} ms (max ${f1(r.max)}), do dalšího snímku ${f1(r.snimek)} ms, na záložce Zakázka ${f1(r.medZakazka)} ms; uzlů DOM ${r.uzly}, HTML ${f0(r.htmlKB)} kB`);
  console.log('   dílčí kreslení (ms na 1 render, nad 0,5 ms): ' + Object.entries(r.dilci).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f1(v)}`).join(', '));
  console.log('   (časy výpočtů jsou VNOŘENÉ: vypocetZ ⊃ vypocetOckDat ⊃ vypocetZakazkyOck ⊃ vypocet — nesčítat)');
  console.log('   volání výpočtu na 1 render: ' + VYPOCTY.filter(f => r.volani[f]).map(f => `${f} ${f1(r.volani[f])}× (${f1(r.dilci[f] || 0)} ms)`).join(', '));
  const pm = vys.pamet[k];
  console.log(`4) Paměť po 50 přepočtech (po GC): halda ${f1(pm.haldaPredMB)} → ${f1(pm.haldaPoMB)} MB, uzly DOM ${pm.uzlyPred} → ${pm.uzlyPo}, posluchačů ${pm.listenery}`);
  if (vys.profil && vys.profil[k]) { console.log(`3) Profil 20 přepočtů (${f0(vys.profil[k].celkemMs)} ms vzorků), top vlastní čas:`);
    for (const t of vys.profil[k].top.slice(0, 12)) console.log(`     ${f1(t.pct).padStart(5)} %  ${f0(t.ms).padStart(5)} ms  ${t.f}`); }
}
