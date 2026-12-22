/* ============================================================
 * #915 ZL3 (J. V. 16. 12. 2026) — po načtení existující zakázky se okno
 * samo přepne na její kalkulaci (Kalkulace OCK / Kalkulace PROJ). Karta
 * J. V. 16. 12.: „Načíst + Pokračovat mimo zakázku“:
 *   - otevření z okna Zakázky online, ze složky i ze souboru → vždy;
 *   - Pokračovat v rozpracované zakázce → jen ze záložek mimo zakázku
 *     (Zákazníci, Přehled, Ceník, Schvalování);
 *   - tlačítko Otevřít v Přehledu cenových nabídek → vždy (J. V. 21. 12.);
 *   - klik na řádek v Přehledu cenových nabídek, znovunačtení po Pipedrive,
 *     schvalování, kolize „Načíst znovu ze serveru“ a návrat k poslední
 *     zakázce záložku nemění.
 * Rozhoduje vedoucí strana (zakazkaVedouciStrana, zámek strany P6).
 *
 * Pojistka: na c467fa5d (integrace před #915) sada selže (chybí
 * zakazkaTabPoOtevreni a volání v UI); po úpravě projde.
 * Tlačítko Otevřít v Přehledu (21. 12.): na 4ad95b8e 53 OK / 1 FAIL, po úpravě 54 / 0.
 * Spuštění: node src/test_915_prepnuti_kalkulace.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./format.js');
nacti('./techspec.js');
const zk = nacti('./zakazka.js');
const uloz = nacti('./uloziste.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const usek = (zdroj, od, po) => { const a = zdroj.indexOf(od), b = zdroj.indexOf(po, a + 1); return a >= 0 && b > a ? zdroj.slice(a, b) : ''; };

test('zakazkaTabPoOtevreni a zakazkaKalkulaceTab existují', typeof zk.zakazkaTabPoOtevreni === 'function' && typeof zk.zakazkaKalkulaceTab === 'function');
const tabPo = zk.zakazkaTabPoOtevreni || (() => '');

/* ---------- pravidlo: která kalkulace ---------- */
function zakazka(cislo, opts = {}) {
  const z = zk.novaZakazka();
  z.cislo = cislo;
  Object.assign(z, opts.zak || {});
  if (opts.projCislo !== undefined) {
    const p = (typeof projHlavicka === 'function') ? projHlavicka(z) : null;
    if (p) p.cislo = opts.projCislo;
  }
  return z;
}
const pripady = [
  ['OPR → Kalkulace OCK', zakazka('2026 - OPR - CN - 0471'), 'kalk', 'OCK'],
  ['OVP → Kalkulace PROJ', zakazka('2026 - OVP - CN - 0285'), 'proj', 'PROJ'],
  ['bez čísla → Kalkulace OCK (Druh OCK)', zakazka(''), 'kalk', 'OCK'],
  ['jenProj bez čísla → Kalkulace PROJ', zakazka('', { zak: { jenProj: true } }), 'proj', 'PROJ'],
  ['jenOck → Kalkulace OCK', zakazka('', { zak: { jenOck: true } }), 'kalk', 'OCK'],
  ['OPR s vynulovanou PROJ (obeStrany ze starých dat) → OCK', zakazka('2026 - OPR - CN - 0433', { zak: { obeStrany: true } }), 'kalk', 'OCK'],
];
for (const [n, z, cil, druh] of pripady) {
  test(n, tabPo(z, 'zakaznici', 'nacist') === cil, tabPo(z, 'zakaznici', 'nacist'));
  test(n + ' — shoda se sloupcem Druh', uloz.uloDruhZakazky(z) === druh, uloz.uloDruhZakazky(z));
}
{
  /* Čísla obou stran (D6e) → vede OCK, i když PROJ má vlastní OVP. */
  const z = zakazka('2026 - OPR - CN - 0435', { projCislo: '2026 - OVP - CN - 434' });
  test('OPR + vlastní číslo PROJ → vede OCK (D6e)', tabPo(z, 'zakaznici', 'nacist') === 'kalk', tabPo(z, 'zakaznici', 'nacist'));
  const p = zakazka('', { projCislo: '2026 - OVP - CN - 434' });
  test('jen číslo PROJ v hlavičce PROJ → Kalkulace PROJ', tabPo(p, 'kalk', 'nacist') === 'proj', tabPo(p, 'kalk', 'nacist'));
}

/* ---------- kdy: načíst vždy, pokračovat jen mimo zakázku ---------- */
{
  const ovp = zakazka('2026 - OVP - CN - 0285');
  const opr = zakazka('2026 - OPR - CN - 0471');
  for (const t of ['kalk', 'detail', 'spec', 'kryci', 'kryciproj', 'zakazka', 'zakaznici', 'cenik', 'schvalovani'])
    test('načíst z „' + t + '“ → kalkulace zakázky', tabPo(ovp, t, 'nacist') === 'proj' && tabPo(opr, t, 'nacist') === 'kalk', [tabPo(ovp, t, 'nacist'), tabPo(opr, t, 'nacist')]);
  for (const t of ['kalk', 'detail', 'spec', 'specdata', 'kryci', 'proj', 'detailproj', 'kryciproj'])
    test('pokračovat na záložce zakázky „' + t + '“ → zůstává', tabPo(ovp, t, 'pokracovat') === t && tabPo(opr, t, 'pokracovat') === t);
  for (const t of ['zakaznici', 'zakazka', 'cenik', 'cenikproj', 'schvalovani'])
    test('pokračovat z „' + t + '“ → kalkulace zakázky', tabPo(ovp, t, 'pokracovat') === 'proj' && tabPo(opr, t, 'pokracovat') === 'kalk');
}

/* ---------- UI: zakPrepniNaKalkulaci ---------- */
const COMMON = fs.readFileSync(__dirname + '/ui/common.js', 'utf8');
const ONLINE = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
const ZAMEK = fs.readFileSync(__dirname + '/ui/zamek_ui.js', 'utf8');
const ULOZ = fs.readFileSync(__dirname + '/ui/uloziste_ui.js', 'utf8');
{
  const kod = usek(COMMON, 'function zakPrepniNaKalkulaci(kdy) {', '/* promítne viditelnost záložek');
  test('úsek zakPrepniNaKalkulaci nalezen', !!kod);
  const prepnuto = [];
  const c = { ZAK: zakazka('2026 - OVP - CN - 0285'), TAB: 'zakaznici', zakazkaTabPoOtevreni: tabPo, prepniTab: (t) => prepnuto.push(t) };
  vm.createContext(c);
  vm.runInContext(kod.replace('function zakPrepniNaKalkulaci', 'var zakPrepniNaKalkulaci = function') + ';', c);
  vm.runInContext('zakPrepniNaKalkulaci("nacist")', c);
  test('Zákazníci + OVP → prepniTab("proj")', JSON.stringify(prepnuto) === '["proj"]', prepnuto);
  prepnuto.length = 0; c.TAB = 'proj';
  vm.runInContext('zakPrepniNaKalkulaci("nacist")', c);
  test('už na Kalkulaci PROJ → nepřepíná (žádné zbytečné překreslení)', prepnuto.length === 0, prepnuto);
  c.TAB = 'kryci';
  vm.runInContext('zakPrepniNaKalkulaci("pokracovat")', c);
  test('pokračovat na krycím listu → nepřepíná', prepnuto.length === 0, prepnuto);
}

/* ---------- UI: okno Zakázky online ---------- */
{
  const kod = usek(ONLINE, 'function onlineOknoOtevrene() {', 'function zavriOnline() {');
  test('úsek onlineOknoOtevrene nalezen', !!kod);
  const el = { style: { display: 'none' } };
  const c = { document: { getElementById: (id) => (id === 'online-overlay' ? el : null) } };
  vm.createContext(c);
  vm.runInContext(kod.replace('function onlineOknoOtevrene', 'var onlineOknoOtevrene = function') + ';', c);
  test('zavřené okno → false', vm.runInContext('onlineOknoOtevrene()', c) === false);
  el.style.display = 'flex';
  test('otevřené okno (otevriOnline: flex) → true', vm.runInContext('onlineOknoOtevrene()', c) === true);
  test('otevriOnline okno zobrazuje jako flex', /function otevriOnline\(\)[\s\S]{0,200}style\.display = 'flex'/.test(ONLINE));

  const otevri = usek(ONLINE, 'async function onlineOtevri(soubor, volby) {', '/* ---------- stav dealu Pipedrive');
  const iPrep = otevri.indexOf("const prepnout = volby.prepnout !== undefined ? !!volby.prepnout\n    : (typeof onlineOknoOtevrene === 'function' && onlineOknoOtevrene());");
  const iAwait = otevri.indexOf('await ');
  test('onlineOtevri zjistí okno PŘED prvním await (okno se pak zavírá)', iPrep > 0 && iAwait > iPrep, [iPrep, iAwait]);
  const iZavri = otevri.indexOf('zavriOnline();');
  const iVolani = otevri.indexOf("if (prepnout && typeof zakPrepniNaKalkulaci === 'function') zakPrepniNaKalkulaci('nacist');");
  test('onlineOtevri přepíná až po zavriOnline a render', iZavri > 0 && iVolani > iZavri, [iZavri, iVolani]);
  test('kolize „Načíst znovu ze serveru“ záložku nemění', /onlineOtevri\(k\.soubor, \{ prepnout: false \}\)/.test(ONLINE));
  const radek = usek(ONLINE, 'function prehledRadekOtevri(ev, soubor) {', '\n}');
  test('řádek v Přehledu volá onlineOtevri bez prepnout (rozhoduje okno)', /onlineOtevri\(soubor\);/.test(radek), radek);
  /* J. V. 21. 12.: „z přehledu cenových nabídek ne“ — tlačítko Otevřít v řádku přepíná vždy. */
  const radekHtml = usek(ONLINE, 'function onlineRadekZakazky(z, vyber) {', '\n}');
  test('tlačítko Otevřít v řádku seznamu (okno i Přehled) volá onlineOtevri s { prepnout: true }',
    /<button class="mini" onclick="onlineOtevri\('\$\{escJs\(z\.soubor\)\}', \{ prepnout: true \}\)"/.test(radekHtml));
}

/* ---------- UI: Pokračovat, složka, soubor ---------- */
{
  const pokr = usek(ZAMEK, 'function listaPokracujUI() {', '/* Obnova zálohy jiné kalkulace');
  const iRender = pokr.lastIndexOf('render();');
  const iVol = pokr.indexOf("zakPrepniNaKalkulaci('pokracovat')");
  test('Pokračovat v rozpracované zakázce volá zakPrepniNaKalkulaci("pokracovat") po render', iVol > iRender && iRender > 0, [iRender, iVol]);
  test('Pokračovat nepřepíná, když odemčení zastavil náhled / právo (return před voláním)',
    pokr.indexOf('if (zamekCteniJe()) return;') > 0 && pokr.indexOf('if (zamekCteniJe()) return;') < iVol);
  const slozka = usek(ULOZ, 'async function uloOtevriZeSlozky(soubor) {', '/* ---------- smazání');
  test('otevření ze složky přepíná (nacist)', /zavriUloziste\(\);\s*render\(\);\s*if \(typeof zakPrepniNaKalkulaci === 'function'\) zakPrepniNaKalkulaci\('nacist'\);/.test(slozka));
  const soubor = usek(COMMON, 'function nactiZakazku(ev) {', '/* ---------- hlavní render');
  test('načtení ze souboru přepíná (nacist)', /render\(\);\s*zakPrepniNaKalkulaci\('nacist'\);/.test(soubor));
}

console.log(`\n#915 ZL3 přepnutí na kalkulaci: ${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
