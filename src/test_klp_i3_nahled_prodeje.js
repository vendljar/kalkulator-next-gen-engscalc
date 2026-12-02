/* ============================================================
 * KLP — KL-I3 (#848): po Prodáno se jednou neukázal náhled zápisu do Pipedrive
 * (TEST 9992, 30. 11.): prodej se uložil, karta zůstala bez náhledu a bez chyby
 * (PROD_PD.data = null, chyba = ''), po znovuotevření zakázky v pořádku.
 *
 * PŘÍČINA (harness): náhled se pamatoval k OBJEKTU ZAK (PROD_PD.zak !== ZAK →
 * data pryč). Uložení / znovunačtení téže zakázky během načítání náhledu
 * (autosave, onlineOtevri po zápisu, Zpět, zápis organizace vítěze) ZAK vymění
 * za nový objekt → první překreslení karty náhled tiše zahodilo. Oprava: náhled
 * patří souboru a variantě; bez náhledu karta řekne proč a nabídne „Načíst
 * náhled zápisu“; u víc zákazníků se náhled spustí jednou po zápisu organizace
 * vítěze (vzProdejPotvrd).
 *
 * Harness: skutečné funkce prodPdUiNahled / prodPdUiHtml / prodPdUiTabulka ze
 * src/ui/sod_ui.js ve vm, skutečné jádro prodeje (objednane.js), aplikace ve stubech.
 *  A) náhled načten → ZAK vyměněn za kopii TÉŽE zakázky → karta náhled drží;
 *  B) prodej se opakuje 5× s výměnou ZAK uprostřed načítání → vždy tabulka;
 *  C) jiná zakázka (soubor) / jiná varianta → náhled pryč (nepatří jí);
 *  D) bez náhledu: věta proč + tlačítko „Načíst náhled zápisu“;
 *  E) vzProdejPotvrd spustí náhled po vzPoProdeji (zdroj).
 * Pojistka: před opravou A a B selžou (tabulka zmizí), D (věta chybí).
 * Spuštění: node src/test_klp_i3_nahled_prodeje.js
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
['./format.js', './preklad.js', './engine.js', './techspec.js'].forEach(nacti);
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');
nacti('./vice_zakazniku.js');
const OBJ = nacti('./objednane.js');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + (info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 400))); } };

const sod = fs.readFileSync(path.join(__dirname, 'ui/sod_ui.js'), 'utf8');
const vyrizni = (jmeno) => {
  const m = new RegExp('\\n(async )?function ' + jmeno + '\\([\\s\\S]*?\\n\\}\\n').exec(sod);
  if (!m) throw new Error('v sod_ui.js chybí ' + jmeno);
  return m[0];
};
const konst = (/\nconst PROD_PD = \{[^\n]*\};\n/.exec(sod) || [''])[0];
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function prostredi() {
  const st = { dotazy: 0, cekej: null };
  const ctx = vm.createContext({ console, JSON, Math, String, Object, Array, Promise, Date, Number, RegExp, Set,
    esc, render: () => {}, pdnPodklad: () => ({}), pdnUiOnline: () => true, prodUiPodklad: () => ({ ok: true, zdroje: {} }),
    prodStav: OBJ.prodStav, prodPdStavText: OBJ.prodPdStavText, prodPdFazeOciste: OBJ.prodPdFazeOciste,
    ONLINE_STAV: { soubor: '2026-OPR-CN-9992.json', ja: { email: 'obchodnik@priklad.cz' } }, PDN_REZIM: { simulator: 'simulátor' },
    PROD_PD_OVER: { bezi: false },
    onlineApi: () => { st.dotazy++; return new Promise((ano) => { st.cekej = () => ano({ ok: true, rezim: 'simulator', deal: { id: 445, nazev: 'TEST' },
      radky: [{ klic: 'hodnotaDealu', nazev: 'Hodnota dealu', stav: 'zapise', posle: true, hodnotaText: '1 Kč', vCrm: '' }],
      zapisPovolen: true, otisk: 'a'.repeat(32) }); }); },
  });
  vm.runInContext('var ZAK = null;' + konst + ['prodPdUiMuze', 'prodPdUiNahled', 'prodPdUiTabulka', 'prodPdUiHtml'].map(vyrizni).join('\n')
    + '\nthis.__PROD_PD = PROD_PD;', ctx);
  ctx.ST = st;
  return ctx;
}
const ZAKX = (() => {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 9992'; z.pdDealId = '445';
  const v = z.varianty[0];
  ZM.zamkniVariantu(v, { typ: 'nabidka', kdy: '2026-11-30T10:00:00.000Z', kdo: 'Test', cislo: ZM.variantaCislo(z, v) });
  v.prodano = { datum: '2026-11-30', kdo: 'obchodnik@priklad.cz', kdy: '2026-11-30T11:00:00.000Z', pipedrive: { stav: 'ceka', kdy: '2026-11-30T11:00:00.000Z' } };
  return z;
})();
const karta = (c) => vm.runInContext('prodPdUiHtml(prodStav(ZAK))', c);

(async () => {
  /* ---------- A) výměna ZAK po načtení náhledu ---------- */
  {
    const c = prostredi();
    c.ZAK = JSON.parse(JSON.stringify(ZAKX)); vm.runInContext('ZAK = this.ZAK', c);
    karta(c);
    const beh = vm.runInContext('prodPdUiNahled()', c);
    c.ST.cekej();
    await beh;
    test('A (příprava) náhled načten, karta má tabulku', /id="prodPdTabulka"/.test(karta(c)));
    vm.runInContext('ZAK = JSON.parse(JSON.stringify(ZAK))', c);   // uložení / onlineOtevri téže zakázky
    test('A ZAK vyměněn za kopii téže zakázky → náhled zůstal (tabulka i tlačítko zápisu)',
      /id="prodPdTabulka"/.test(karta(c)) && /id="prodPdZapsat"/.test(karta(c)), karta(c).slice(0, 300));
  }
  /* ---------- B) opakovaný prodej s výměnou ZAK během načítání ---------- */
  {
    let dobre = 0;
    for (let i = 0; i < 5; i++) {
      const c = prostredi();
      vm.runInContext('ZAK = ' + JSON.stringify(ZAKX), c);
      const beh = vm.runInContext('prodPdUiNahled()', c);
      vm.runInContext('ZAK = JSON.parse(JSON.stringify(ZAK))', c);   // autosave doběhl během načítání
      karta(c);
      c.ST.cekej();
      await beh;
      if (/id="prodPdTabulka"/.test(karta(c))) dobre++;
    }
    test('B 5× prodej s výměnou ZAK během načítání náhledu → vždy tabulka', dobre === 5, dobre);
  }
  /* ---------- C) jiná zakázka / varianta ---------- */
  {
    const c = prostredi();
    vm.runInContext('ZAK = ' + JSON.stringify(ZAKX), c);
    const beh = vm.runInContext('prodPdUiNahled()', c); c.ST.cekej(); await beh;
    c.ONLINE_STAV.soubor = 'JINA-ZAKAZKA.json';
    test('C jiná zakázka (soubor) → náhled pryč', !/id="prodPdTabulka"/.test(karta(c)));
    c.ONLINE_STAV.soubor = '2026-OPR-CN-9992.json';
    const beh2 = vm.runInContext('prodPdUiNahled()', c); c.ST.cekej(); await beh2;
    vm.runInContext('ZAK.varianty[0].id = "jina"', c);
    test('C jiná varianta → náhled pryč', !/id="prodPdTabulka"/.test(karta(c)));
  }
  /* ---------- D) bez náhledu ---------- */
  {
    const c = prostredi();
    vm.runInContext('ZAK = ' + JSON.stringify(ZAKX), c);
    const h = karta(c);
    test('D bez náhledu: věta proč a tlačítko „Načíst náhled zápisu“', /id="prodPdBezNahledu"/.test(h) && /Načíst náhled zápisu/.test(h)
      && /id="prodPdNahled"/.test(h), h.slice(0, 400));
    c.__PROD_PD.chyba = 'Pipedrive neodpověděl včas.';
    test('D s chybou: chyba místo věty bez náhledu', /id="prodPdChyba"/.test(karta(c)) && !/id="prodPdBezNahledu"/.test(karta(c)));
  }
  /* ---------- E) víc zákazníků: náhled po zápisu organizace vítěze ---------- */
  {
    const vz = fs.readFileSync(path.join(__dirname, 'ui/vice_zakazniku_ui.js'), 'utf8');
    const f = (/async function vzProdejPotvrd\([\s\S]*?\n\}\n/.exec(vz) || [''])[0];
    test('E vzProdejPotvrd: náhled zápisu prodeje se spustí po vzPoProdeji (jednou)',
      /await vzPoProdeji\(ZAK\);\s*[\s\S]*?await prodPdUiNahled\(\);\s*\}$/.test(f.trim()) && (f.match(/prodPdUiNahled\(\)/g) || []).length === 1);
  }
  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
