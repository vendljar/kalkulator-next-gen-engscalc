/* ============================================================
 * #849 (J. V. 1. 12. 2026, mez B288) — karta „Zákazník v Pipedrive“
 * (src/ui/odeslani_pd_ui.js zakPd*, src/ui/sod_ui.js prodPdZakaznikHtml):
 *   1. po prvním tisku DALŠÍMU zákazníkovi karta načte náhled zakládání
 *      (POST /api/pd/zakaznik, akce nahled, jen soubor + id zákazníka z razítka);
 *   2. karta ukáže tabulku organizace a osob, údaje escapuje (jméno s HTML),
 *      tlačítko „Potvrdit a založit“ je vypnuté při zastavení / nic k založení;
 *   3. „Založit“ se ptá (potvrd) a teprve po Ano posílá zápis s otiskem náhledu;
 *      Ne = nic se neposílá;
 *   4. stav zakázky `pdZakaznici` (jen pro aktuální deal) jde do hlavičky karty;
 *   5. karta prodeje ukáže blok jen s `zakaznikZalozit` z náhledu prodeje.
 * Server testuje netlify/test_849_zakaznik.mjs.
 * Pojistka: před #849 zakPdHtml / zakPdNahled nejsou → sada padá v bodě 0.
 * Spuštění: node src/test_849_zakaznik_ui.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const cekej = ms => new Promise(h => setTimeout(h, ms));
const KOD = fs.readFileSync(__dirname + '/ui/odeslani_pd_ui.js', 'utf8');
const SOD = fs.readFileSync(__dirname + '/ui/sod_ui.js', 'utf8');
const escHtml = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const NAHLED = {
  ok: true, zakaznik: { id: 'z2', pismeno: 'B', nazev: 'Další B', rezim: 'odeslani' }, deal: { id: 1234, nazev: 'D' },
  organizace: { stav: 'zalozi', id: 0, nazev: 'Další <b>B</b> s.r.o.', ico: '93000014', duvod: 'založí se' },
  osoby: [{ role: 'smluvni', nazev: 'Ve věcech smluvních', jmeno: '<img src=x onerror=alert(1)>', email: 'a@priklad.cz', tel: '', stav: 'zalozi', duvod: 'založí se' },
    { role: 'obchodni', nazev: 'Ve věcech obchodních', jmeno: 'Jiná', email: 'b@priklad.cz', tel: '', stav: 'jina-org', id: 2, text: 'Jiná (Firma)', duvod: 'u jiné' }],
  zastaveno: '', nicKZalozeni: false, otisk: 'a'.repeat(32), zapisPovolen: true, stav: null,
};

function prostredi(volby = {}) {
  const volani = [], otazky = [], hlasky = [];
  const zak = zk.novaZakazka();
  zak.cislo = '2026 - OPR - CN - 0849'; zak.pdDealId = '1234';
  const v = zak.varianty[0];
  v.zamek = { zamceno: true, typ: 'nabidkaTisk', kdy: '2026-12-02T10:00:00.000Z', cislo: zak.cislo,
    tisky: [{ typ: 'nabidkaTisk', kdy: '2026-12-02T10:00:00.000Z', zakaznik: { id: 'z2', pismeno: 'B', cislo: zak.cislo + '-B' } }] };
  if (volby.stav) zak.pdZakaznici = volby.stav;
  const ctx = {
    ZAK: zak, aktivniVarianta: z => z.varianty[0], ridiciVarianta: zk.ridiciVarianta, vzRidiciId: () => 'z1',
    prodStav: () => null, potvrd: t => { otazky.push(t); return Promise.resolve(!!volby.ano); },
    hlaska: t => { hlasky.push(t); return Promise.resolve(); },
    ONLINE_STAV: { soubor: 'Z-0849.json', ja: { email: 'a@priklad.cz' } },
    pdnUiOnline: () => true, pdnUiSmi: () => true, pdnPodklad: () => ({ ok: true, zdroje: {} }),
    render: () => {}, esc: escHtml, escJs: s => escHtml(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")), JEKLY: null, PDN_REZIM: { simulator: 'simulátor' },
    onlineOtevri: () => Promise.resolve(true),
    onlineApi: (cesta, telo) => { volani.push([cesta, JSON.parse(JSON.stringify(telo))]);
      if (telo.akce === 'zapis') return Promise.resolve({ ok: true, stav: 'zapsano', zalozeno: ['osoba ve věcech smluvních'], varovani: [] });
      return Promise.resolve(Object.assign({}, NAHLED, volby.nahled || {})); },
    setTimeout: (f) => setTimeout(f, 1), Promise, Object, Array, String, JSON, Uint8Array,
  };
  vm.createContext(ctx);
  vm.runInContext(KOD + '\n;this.ZAK_PD = ZAK_PD;', ctx);
  return { ctx, zak, v, volani, otazky, hlasky };
}

(async () => {
  test('0 funkce #849 jsou ve zdroji', /function zakPdHtml\(/.test(KOD) && /function zakPdNahled\(/.test(KOD) && /function prodPdZakaznikHtml\(/.test(SOD));
  if (fail) { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }

  /* 1 */
  let p = prostredi();
  p.ctx.odeslPdPoZamku(p.v, 'nabidkaTisk', Promise.resolve(true));
  await cekej(30);
  test('1 první tisk dalšímu zákazníkovi → náhled /api/pd/zakaznik pro z2, jen soubor + id + akce', p.volani.length === 1
    && p.volani[0][0] === '/api/pd/zakaznik' && JSON.stringify(p.volani[0][1]) === JSON.stringify({ soubor: 'Z-0849.json', zakaznik: 'z2', akce: 'nahled' }), p.volani);
  test('1 do /api/pd/odeslani se nic neposílá', !p.volani.some(x => x[0] === '/api/pd/odeslani'));

  /* 2 */
  const html = p.ctx.odeslPdKarta();
  test('2 karta: věta o dalším zákazníkovi a tabulka zakládání', /id="odeslPdJiny"/.test(html) && /id="zakPdTabulka"/.test(html)
    && /data-zakpd-stav="zalozi"/.test(html) && /data-zakpd-stav="jina-org"/.test(html), html.slice(0, 400));
  test('2 jméno a název s HTML jsou escapované', !/<img src=x/.test(html) && /&lt;img src=x/.test(html) && !/<b>B<\/b>/.test(html));
  test('2 tlačítko „Potvrdit a založit v Pipedrive“ zapnuté', /id="zakPdZalozit" onclick="zakPdZapis\(\)" >/.test(html), (html.match(/id="zakPdZalozit"[^>]*>/) || [])[0]);
  const pz = prostredi({ nahled: { zastaveno: 'Víc organizací.' } });
  await pz.ctx.zakPdNahled('z2', 0);
  test('2 zastaveno → tlačítko vypnuté a věta', /id="zakPdZalozit"[^>]*disabled/.test(pz.ctx.zakPdHtml(pz.v)) && /Nic se nezaloží: Víc organizací/.test(pz.ctx.zakPdHtml(pz.v)));
  const pn = prostredi({ nahled: { nicKZalozeni: true } });
  await pn.ctx.zakPdNahled('z2', 0);
  test('2 nic k založení → tlačítko vypnuté', /id="zakPdZalozit"[^>]*disabled/.test(pn.ctx.zakPdHtml(pn.v)));

  /* 3 */
  p = prostredi({ ano: false });
  await p.ctx.zakPdNahled('z2', 0);
  await p.ctx.zakPdZapis();
  test('3 Ne → zápis se neposílá; otázka vyjmenuje, co se založí', p.otazky.length === 1 && /organizace „Další <b>B<\/b> s.r.o.“ \(IČO 93000014\)/.test(p.otazky[0])
    && /osoba .* \(ve věcech smluvních\)/.test(p.otazky[0]) && !/Jiná/.test(p.otazky[0]) && !p.volani.some(x => x[1].akce === 'zapis'), p.otazky);
  p = prostredi({ ano: true });
  await p.ctx.zakPdNahled('z2', 0);
  await p.ctx.zakPdZapis();
  const zap = p.volani.find(x => x[1].akce === 'zapis');
  test('3 Ano → zápis s otiskem náhledu, nic navíc', !!zap && JSON.stringify(zap[1]) === JSON.stringify({ soubor: 'Z-0849.json', zakaznik: 'z2', akce: 'zapis', otisk: 'a'.repeat(32) }), zap);
  test('3 po zápisu hlášení v kartě', /V Pipedrive založeno: osoba ve věcech smluvních/.test(p.ctx.ZAK_PD.info), p.ctx.ZAK_PD.info);

  /* 4 */
  p = prostredi({ stav: { z2: { deal: '1234', stav: 'zapsano', kdy: '2026-12-08T10:00:00.000Z', org: { id: 5, zdroj: 'zalozena' }, osoby: {} } } });
  test('4 stav pro aktuální deal v hlavičce karty', /Zákazník v Pipedrive<\/b>[^:]*: zapsáno 8\. 12\. 2026/.test(p.ctx.zakPdHtml(p.v)), p.ctx.zakPdHtml(p.v).slice(0, 300));
  p = prostredi({ stav: { z2: { deal: '999', stav: 'zapsano', org: {}, osoby: {} } } });
  test('4 stav jiného dealu se neukazuje', /: nezaloženo/.test(p.ctx.zakPdHtml(p.v)));

  /* 5 */
  const ctx2 = { esc: escHtml, zakPdHtml: (id) => '[ZAKPD ' + id + ']' };
  vm.createContext(ctx2);
  const src = SOD.slice(SOD.indexOf('function prodPdZakaznikHtml('), SOD.indexOf('function prodPdMena('));
  vm.runInContext(src, ctx2);
  test('5 karta prodeje: s zakaznikZalozit blok pro vítěze, bez něj nic', /Osoba vítěze v Pipedrive chybí[\s\S]*\[ZAKPD z2\]/.test(ctx2.prodPdZakaznikHtml({ zakaznikZalozit: 'z2' }))
    && ctx2.prodPdZakaznikHtml({ zakaznikZalozit: null }) === '' && ctx2.prodPdZakaznikHtml(null) === '');

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
