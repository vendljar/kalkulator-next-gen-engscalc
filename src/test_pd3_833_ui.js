/* ============================================================
 * PD3 #833 (K70-B4, J. V. 30. 11. 2026) — deal ukazuje VŽDY řídící variantu.
 * Karta odeslání (src/ui/odeslani_pd_ui.js) u odeslané NE-řídící varianty:
 *   1. zeptá se „Nastavit variantu N jako řídící a zapsat do dealu?“ — jednou
 *      za zámek, tlačítkem v kartě znovu; u řídící a u prodané zakázky ne;
 *   2. Ano → varRidici (touž cestou jako volba řídící: prodej, víc zákazníků)
 *      a onlineUloz (protokol změn), pak náhled; přepnutí odmítnuté = nic se
 *      neukládá; neuložené = hláška;
 *   3. Ne → nic se nemění, náhled (server dá jen poznámku);
 *   4. karta s náhledem `neRidici` ukáže řídící a tlačítko „Nastavit jako řídící
 *      a zapsat“ (u prodané bez tlačítka).
 * Server (jen poznámka, řídící z uložené zakázky) testuje netlify/test_pd3_832_833.mjs.
 * Pojistka: před PD3 otázka ani odeslPdRidiciVolba nejsou → sada padá.
 * Spuštění: node src/test_pd3_833_ui.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const cekej = ms => new Promise(h => setTimeout(h, ms));
const KOD = fs.readFileSync(__dirname + '/ui/odeslani_pd_ui.js', 'utf8');

function prostredi(volby = {}) {
  const volani = [], otazky = [], hlasky = [], ulozeni = [];
  const zak = zk.novaZakazka();
  zak.cislo = '2026 - OPR - CN - 0833'; zak.pdDealId = '1234';
  const v1 = zak.varianty[0];
  const v2 = Object.assign(JSON.parse(JSON.stringify(v1)), { id: 'v2', nazev: 'B', pripona: 2, ridici: false });
  zak.varianty.push(v2);
  zk.nastavRidici(zak, v1.id);
  ZM.zamkniVariantu(v1, { typ: 'nabidka', kdy: '2026-11-30T09:00:00.000Z', cislo: zak.cislo });
  ZM.zamkniVariantu(v2, { typ: 'nabidka', kdy: '2026-11-30T10:00:00.000Z', cislo: zak.cislo + '.2' });
  zak.aktivni = volby.aktivni || 'v2';
  const ctx = {
    ZAK: zak, aktivniVarianta: z => z.varianty.find(x => x.id === z.aktivni), ridiciVarianta: zk.ridiciVarianta, nastavRidici: zk.nastavRidici,
    variantaCislo: ZM.variantaCislo, variantaCisloDialog: ZM.variantaCisloDialog,
    varRidici: id => { if (volby.odmitni) return; zk.nastavRidici(zak, id); },
    prodStav: () => (volby.prodana ? { v: v1 } : null),
    potvrd: t => { otazky.push(t); return Promise.resolve(typeof volby.ano === 'function' ? volby.ano(otazky.length) : !!volby.ano); },
    hlaska: t => { hlasky.push(t); return Promise.resolve(); },
    onlineUloz: o => { ulozeni.push(JSON.parse(JSON.stringify(zak.varianty.map(x => !!x.ridici)))); return Promise.resolve(volby.ulozeno !== false); },
    ONLINE_STAV: { soubor: 'Z-0833.json', ja: { email: 'a@priklad.cz' } },
    pdnUiOnline: () => true, pdnUiSmi: () => true, pdnPodklad: () => ({ ok: true, zdroje: {} }),
    render: () => {}, esc: t => String(t), JEKLY: null, PDN_REZIM: { simulator: 'simulátor' },
    onlineApi: (cesta, telo) => { volani.push(telo.akce); return Promise.resolve(volby.nahled || { ok: true, deal: { id: 1234, nazev: 'D' }, radky: [], zapisPovolen: true }); },
    setTimeout: (f) => setTimeout(f, 1), Promise, Object, Array, String, JSON, Uint8Array,
  };
  vm.createContext(ctx);
  vm.runInContext(KOD + '\n;this.ODESL_PD = ODESL_PD;', ctx);
  return { ctx, zak, v1, v2, volani, otazky, hlasky, ulozeni };
}

(async () => {
  test('funkce #833 jsou ve zdroji (odeslPdRidiciVolba, odeslPdNahledUI)', /function odeslPdRidiciVolba\(/.test(KOD) && /function odeslPdNahledUI\(/.test(KOD));
  if (fail) { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }

  /* Ne */
  let p = prostredi({ ano: false });
  p.ctx.odeslPdPoZamku(p.v2, 'nabidka', Promise.resolve(true));
  await cekej(30);
  test('ne-řídící po tisku → otázka s čísly obou variant', p.otazky.length === 1
    && /^Nastavit variantu 2026 - OPR - CN - 0833\.2 jako řídící a zapsat do dealu\?/.test(p.otazky[0])
    && /řídící zůstane varianta 2026 - OPR - CN - 0833 — do dealu se zapíše jen poznámka/.test(p.otazky[0]), p.otazky);
  test('Ne → řídící beze změny, nic se neukládá, náhled se načte', p.zak.varianty[0].ridici && !p.zak.varianty[1].ridici
    && p.ulozeni.length === 0 && p.volani.includes('nahled'), [p.ulozeni, p.volani]);
  await p.ctx.odeslPdNahledUI(0);
  test('podruhé (týž zámek) se neptá', p.otazky.length === 1);
  await p.ctx.odeslPdNahledUI(1);
  test('tlačítkem „Nastavit jako řídící a zapsat“ (znovu) se zeptá znovu', p.otazky.length === 2);

  /* Ano */
  p = prostredi({ ano: true });
  p.ctx.odeslPdPoZamku(p.v2, 'nabidka', Promise.resolve(true));
  await cekej(30);
  test('Ano → varianta 2 řídící, uloženo (onlineUloz) PŘED náhledem', p.zak.varianty[1].ridici && !p.zak.varianty[0].ridici
    && p.ulozeni.length === 1 && JSON.stringify(p.ulozeni[0]) === '[false,true]' && p.volani[0] === 'nahled', [p.ulozeni, p.volani]);

  /* Ano, ale přepnutí odmítnuto (prodej / víc zákazníků) */
  p = prostredi({ ano: true, odmitni: true });
  await p.ctx.odeslPdNahledUI(0);
  test('Ano, přepnutí odmítnuté → nic se neukládá, náhled (jen poznámka)', p.zak.varianty[0].ridici && p.ulozeni.length === 0 && p.volani.includes('nahled'));

  /* Ano, uložení selže */
  p = prostredi({ ano: true, ulozeno: false });
  await p.ctx.odeslPdNahledUI(0);
  test('Ano, uložení selhalo → hláška', p.hlasky.length === 1 && /Řídící variantu se nepodařilo uložit/.test(p.hlasky[0]), p.hlasky);

  /* řídící / prodaná → bez otázky */
  p = prostredi({ ano: true, aktivni: 'x' });
  p.zak.aktivni = p.v1.id;
  await p.ctx.odeslPdNahledUI(0);
  test('odeslaná řídící varianta → bez otázky', p.otazky.length === 0 && p.volani.includes('nahled'));
  p = prostredi({ ano: true, prodana: true });
  await p.ctx.odeslPdNahledUI(0);
  test('prodaná zakázka → bez otázky (řídící je zamčená, server dá jen poznámku)', p.otazky.length === 0 && p.zak.varianty[0].ridici);

  /* karta s náhledem neRidici */
  const N = { ok: true, rezim: 'simulator', deal: { id: 1234, nazev: 'D' }, otisk: 'a'.repeat(32), zapisPovolen: true, zastaveno: '', radky: [],
    jenPoznamka: 'odeslaná varianta není řídící — …', neRidici: { ridici: { id: 'v1', nazev: 'A', cislo: '2026 - OPR - CN - 0833' }, prodana: false } };
  p = prostredi({ ano: false, nahled: N });
  await p.ctx.odeslPdNahledUI(0);
  let h = p.ctx.odeslPdKarta();
  test('karta: „Odeslaná varianta není řídící — deal ukazuje řídící variantu …“ a tlačítko', /id="odeslPdNeRidici"/.test(h)
    && /deal ukazuje řídící variantu\s+2026 - OPR - CN - 0833; zapíše se jen poznámka/.test(h) && /id="odeslPdNastavitRidici" onclick="odeslPdNahledUI\(1\)"/.test(h), h.slice(0, 600));
  p = prostredi({ ano: false, nahled: Object.assign({}, N, { neRidici: Object.assign({}, N.neRidici, { prodana: true }) }) });
  await p.ctx.odeslPdNahledUI(0);
  h = p.ctx.odeslPdKarta();
  test('karta u prodané: věta bez tlačítka', /id="odeslPdNeRidici"/.test(h) && !/odeslPdNastavitRidici/.test(h));
  test('tlačítko náhledu v kartě vede přes odeslPdNahledUI', /id="odeslPdNahled" onclick="odeslPdNahledUI\(0\)"/.test(h));

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
