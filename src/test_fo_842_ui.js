/* ============================================================
 * FO #842 (K71-I1) — OVĚŘENÍ FÁZE PO ZÁPISU ODESLÁNÍ, PROHLÍŽEČ
 * (J. V. 1. 12. 2026; vzor #826 v sod_ui.js)
 *   1. zápis s odpovědí faze „overuje“: fáze se hlásí jako „ověřuji“ a na
 *      POZADÍ jde akce „overeni“ se zakázkou, variantou a zámkem zápisu;
 *      „overuje“ → další dotaz, nejvýš 4 pokusy, pak výzva k tlačítku;
 *   2. „vracena“ → hláška a zpráva PŘESNÝM textem J. V.; „overena“ → zpráva;
 *   3. karta: blok fáze (ověřuje se / červený text / ověřena), tlačítko
 *      „Ověřit fázi v Pipedrive“ jen dokud není ověřeno; bez zapsaných
 *      údajů dealu se fáze neukazuje;
 *   4. zápis bez posunu fáze nic neověřuje.
 * Spuštění: node src/test_fo_842_ui.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');
const OBJ = require('./objednane.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const UI = f => fs.readFileSync(__dirname + '/ui/' + f, 'utf8');
const cekej = ms => new Promise(h => setTimeout(h, ms));
const TEXT = 'Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem';

function prostredi(api) {
  const volani = [], zpravy = [], hlasky = [], casovace = [];
  const zak = zk.novaZakazka();
  const v = zak.varianty[0];
  ZM.zamkniVariantu(v, { typ: 'nabidka', kdy: '2026-12-01T10:00:00.000Z', cislo: '0842' });
  zak.pdDealId = '1234';
  const ctx = {
    ZAK: zak, aktivniVarianta: z => z.varianty[0], ONLINE_STAV: { soubor: 'Z-0842.json', ja: { email: 'a@priklad.cz' } },
    pdnUiOnline: () => true, pdnUiSmi: () => true, pdnPodklad: () => ({ ok: true, zdroje: {} }),
    render: () => {}, esc: t => String(t), JEKLY: null, PDN_REZIM: { simulator: 'simulátor' },
    PROD_PD_FAZE_VRACENA: OBJ.PROD_PD_FAZE_VRACENA,
    onlineApi: (cesta, telo) => { volani.push([cesta, telo]); return api(telo, volani.length); },
    onlineOtevri: () => Promise.resolve(true), onlineZprava: (t, typ) => zpravy.push([t, typ || '']),
    hlaska: t => { hlasky.push(t); return Promise.resolve(); }, potvrd: () => Promise.resolve(true),
    setTimeout: (f, ms) => { casovace.push(ms); setTimeout(f, 1); }, Promise, Object, Array, String, JSON, Uint8Array,
  };
  vm.createContext(ctx); vm.runInContext(UI('odeslani_pd_ui.js') + '\n;this.ODESL_PD = ODESL_PD;', ctx);
  return { ctx, zak, v, volani, zpravy, hlasky, casovace };
}
const NAHLED = { ok: true, rezim: 'simulator', deal: { id: 1234, nazev: 'Deal TEST' }, otisk: 'a'.repeat(32), zapisPovolen: true, zastaveno: '',
  cislo: '0842', poznamka: 'Nabídka odeslána: 0842', radky: [{ klic: 'fazeDealu', nazev: 'Fáze dealu', vCrm: 'Zkontaktováno (22)',
    hodnotaText: 'Nabídka odeslána (23)', stav: 'zapise', posle: true }] };

(async () => {
  {
    /* 1.+2. automatizace vrátí fázi při druhém dotazu */
    const { ctx, v, volani, zpravy, hlasky, casovace } = prostredi((t) => {
      if (t.akce === 'nahled') return Promise.resolve(NAHLED);
      if (t.akce === 'zapis') return Promise.resolve({ ok: true, stav: 'zapsano', zapsano: ['Číslo nabídky (CN)'], faze: 'overuje', overeniZaMs: 3000 });
      const n = volani.filter(x => x[1].akce === 'overeni').length;
      return Promise.resolve(n === 1 ? { ok: true, faze: 'overuje', dalsiZaMs: 5000 } : { ok: true, faze: 'vracena', upozorneni: TEXT, razitko: 'r2' });
    });
    await ctx.odeslPdNahled(0);
    await ctx.odeslPdZapis();
    test('zápis: zpráva „Fázi dealu ověřuji…“ a fáze není mezi zapsanými', /Fázi dealu ověřuji v Pipedrive/.test(ctx.ODESL_PD.info)
      && !/Fáze dealu/.test(ctx.ODESL_PD.info.split('.')[0]), ctx.ODESL_PD.info);
    await cekej(20);
    const ov = volani.filter(x => x[1].akce === 'overeni');
    test('na pozadí 2 dotazy „overeni“ se zakázkou, variantou a zámkem zápisu', ov.length === 2 && ov.every(x => x[0] === '/api/pd/odeslani'
      && x[1].soubor === 'Z-0842.json' && x[1].varianta === v.id && x[1].zamekKdy === v.zamek.kdy), ov.map(x => x[1]));
    test('časování: první za 3 s, další podle dalsiZaMs (5 s)', casovace.includes(3000) && casovace.includes(5000), casovace);
    test('vracena → hláška i zpráva PŘESNÝM textem J. V.', hlasky.includes(TEXT) && zpravy.some(z => z[0] === TEXT && z[1] === 'varovani'), [hlasky, zpravy]);
  }
  {
    /* overena → krátká zpráva, žádná hláška */
    const { ctx, zpravy, hlasky } = prostredi(() => Promise.resolve({ ok: true, faze: 'overena', razitko: 'r' }));
    await ctx.odeslPdOver({ soubor: 'Z-0842.json', varianta: 'x', zamekKdy: 'k' }, 0, false);
    test('overena → zpráva „ověřena“, bez hlášky', hlasky.length === 0 && zpravy.some(z => /Fáze dealu v Pipedrive ověřena/.test(z[0])), zpravy);
  }
  {
    /* stále overuje → po 4 pokusech výzva k tlačítku */
    const { ctx, volani, zpravy } = prostredi(() => Promise.resolve({ ok: true, faze: 'overuje', dalsiZaMs: 500 }));
    ctx.odeslPdOverPlanuj({ soubor: 'Z-0842.json', varianta: 'x', zamekKdy: 'k' }, 3000, 0);
    await cekej(40);
    test('nejvýš 4 dotazy, pak výzva „Ověřit fázi v Pipedrive“', volani.length === 4 && zpravy.some(z => /Ověřit fázi v Pipedrive/.test(z[0])), [volani.length, zpravy]);
  }
  {
    /* chyba ověření (ručně) → hláška */
    const { ctx, hlasky } = prostredi(() => Promise.reject(new Error('Pipedrive neodpověděl')));
    await ctx.odeslPdOverUI();
    test('ruční ověření s chybou → hláška „nepodařilo ověřit“', hlasky.some(t => /nepodařilo ověřit: Pipedrive neodpověděl/.test(t)), hlasky);
  }
  {
    /* 3. karta */
    const { ctx, zak, v } = prostredi(() => Promise.resolve({}));
    const nastav = (pole, faze) => { zak.pdOdeslani = { deal: '1234', varianty: { [v.id]: { zamekKdy: v.zamek.kdy, pole, faze } } }; };
    nastav({ stav: 'zapsano', kdy: 'x' }, { stav: 'overuje', cil: 23, dal: [], deal: '1234' });
    let html = ctx.odeslPdKarta();
    test('karta: „fáze dealu se ověřuje“ + tlačítko Ověřit', /data-odeslpd-faze="overuje"/.test(html) && /fáze dealu se ověřuje/.test(html)
      && /id="odeslPdOverit" onclick="odeslPdOverUI\(\)"/.test(html), html.slice(0, 600));
    nastav({ stav: 'zapsano', kdy: 'x' }, { stav: 'vracena', cil: 23, dal: [], deal: '1234' });
    html = ctx.odeslPdKarta();
    test('karta: vracena červeně přesným textem + tlačítko', /data-odeslpd-faze="vracena" style="color:var\(--red/.test(html) && html.includes('⚠ ' + TEXT)
      && /odeslPdOverit/.test(html));
    nastav({ stav: 'zapsano', kdy: 'x' }, { stav: 'overena', cil: 23, dal: [], deal: '1234' });
    html = ctx.odeslPdKarta();
    test('karta: ověřena bez tlačítka', /fáze dealu ověřena/.test(html) && !/odeslPdOverit/.test(html));
    nastav({ stav: 'chyba', kdy: 'x' }, { stav: 'vracena', cil: 23, dal: [], deal: '1234' });
    test('karta: bez zapsaných údajů dealu se fáze neukazuje', !/odeslPdFaze/.test(ctx.odeslPdKarta()));
  }
  {
    /* 4. zápis bez posunu fáze */
    const { ctx, volani, casovace } = prostredi((t) => Promise.resolve(t.akce === 'nahled' ? NAHLED : { ok: true, stav: 'zapsano', zapsano: ['Hodnota dealu'] }));
    await ctx.odeslPdNahled(0);
    await ctx.odeslPdZapis();
    await cekej(10);
    test('zápis bez „faze“ → žádné ověření, zpráva bez „ověřuji“', !volani.some(x => x[1].akce === 'overeni') && !casovace.includes(3000)
      && !/ověřuji/.test(ctx.ODESL_PD.info), [volani.map(x => x[1].akce), ctx.ODESL_PD.info]);
  }
  test('text v kartě = text jádra (objednane.js) = zadání J. V.', OBJ.PROD_PD_FAZE_VRACENA === TEXT);
  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})();
