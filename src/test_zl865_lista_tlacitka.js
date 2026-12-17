/* ============================================================
 * ZL #865 (zadání J. V. 3. 12. 2026) — žlutá lišta „Rozpracovaná zakázka …
 * naposledy …" nahoře pod hlavičkou aplikace:
 *   1. „Pokračovat v rozpracované kalkulaci" → „Pokračovat v rozpracované zakázce",
 *   2. „Založit novou kalkulaci" → „Založit novou zakázku",
 *   3. napravo od nich „Načíst existující zakázku" — otevře okno se seznamem
 *      zakázek TOUŽ cestou jako 📂 Načíst zakázku (zakNactiUI: přihlášený →
 *      Zakázky online, složka _DB → úložiště, jinak výběr souboru); otevření
 *      okna na zálohu v prohlížeči nesahá;
 *   4. navazující texty (nadpis lišty, dialog „Zakázka jen ke čtení",
 *      hláška bez práva odemknout).
 *
 * vm nad úseky src/ui/zamek_ui.js, src/ui/zakulozeni_ui.js a src/ui/common.js.
 * Pojistka: na d606676 (integrace před ZL, stejný test) 4 OK / 14 FAIL; po úpravě 18 / 0.
 * Spuštění: node src/test_zl865_lista_tlacitka.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const cti = (f) => fs.readFileSync(__dirname + '/ui/' + f, 'utf8');
const ZAMEK = cti('zamek_ui.js'), ZAKULO = cti('zakulozeni_ui.js'), COMMON = cti('common.js');
const usek = (zdroj, od, po) => { const a = zdroj.indexOf(od), b = zdroj.indexOf(po, a + 1); return a >= 0 && b > a ? zdroj.slice(a, b) : ''; };

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };

const htmlKod = usek(ZAMEK, 'function listaKdyText(kdy) {', 'function renderListaZakazky() {');
const nactiKod = usek(ZAKULO, 'function zakKanal() {', 'function zakTextZakazky()')
  + usek(ZAKULO, 'function zakNactiUI() {', '/* Nová zakázka MUSÍ zapomenout');
const krizekKod = usek(ZAMEK, 'function listaZavrenaStav() {', '/* ---------- lišta se stavem zámku');   // UIX5 #929
test('úseky zdroje nalezeny', !!htmlKod && !!nactiKod && !!krizekKod, { htmlKod: !!htmlKod, nactiKod: !!nactiKod });

function kontext(o = {}) {
  const c = {
    Date, Number, JSON, String,
    esc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'),
    escJs: (s) => String(s),
    zamekCteniJe: () => !!o.cteni,
    ONLINE_STAV: { ja: o.online ? { email: 'obchod@priklad.cz' } : null },
    ULO_STAV: { pripraveno: !!o.slozka },
    HIST: { nabidka: o.zaloha === undefined ? { kdy: '2026-12-03T08:00:00Z' } : o.zaloha },
    okna: [], zpravy: [],
    zakUlozeniZprava(t) { c.zpravy.push(t); },
    otevriOnline() { c.okna.push('online'); },
    otevriUloziste() { c.okna.push('uloziste'); },
    document: { getElementById: (id) => (id === 'fileIn' ? { click: () => c.okna.push('soubor') } : null) },
  };
  vm.createContext(c);
  vm.runInContext(krizekKod + '\n' + htmlKod + '\n' + nactiKod, c);
  return c;
}

const R = (uprav) => Object.assign({ lista: 'rozpracovana', co: '2026 - OPR - CN - 865 Zkušební šachta', kdy: '2026-12-03T08:00:00Z',
  pokracovat: true, obnovit: false, zahodit: false, jinaZaloha: null, cizi: '' }, uprav || {});
const tlacitka = (html) => [...html.matchAll(/<button[^>]*onclick="([^"]*)"[^>]*>([^<]*)<\/button>/g)]
  .filter(m => !/lista-krizek/.test(m[0]))   // UIX5 #929: křížek zavření není volba lišty
  .map(m => ({ onclick: m[1], text: m[2].trim() }));

{ /* 1–3: texty a pořadí tlačítek */
  const c = kontext({ cteni: true, online: true });
  const html = vm.runInContext('listaZakazkyHtml', c)(R());
  const t = tlacitka(html);
  const texty = t.map(x => x.text);
  test('nadpis lišty „Rozpracovaná zakázka"', /<b>Rozpracovaná zakázka<\/b>/.test(html), html.slice(0, 80));
  test('starý nadpis „Rozpracovaná kalkulace" zmizel', !/Rozpracovaná kalkulace/.test(html));
  test('tlačítko „Pokračovat v rozpracované zakázce"', texty.includes('Pokračovat v rozpracované zakázce'), texty);
  test('tlačítko „Založit novou zakázku"', texty.includes('Založit novou zakázku'), texty);
  test('staré texty tlačítek zmizely', !/rozpracované kalkulaci|novou kalkulaci/.test(html));
  test('tlačítko „Načíst existující zakázku"', texty.includes('Načíst existující zakázku'), texty);
  test('pořadí: Pokračovat, Založit novou, Načíst existující',
    texty.indexOf('Pokračovat v rozpracované zakázce') === 0 && texty.indexOf('Založit novou zakázku') === 1
    && texty.indexOf('Načíst existující zakázku') === 2, texty);
  const nacti = t.find(x => x.text === 'Načíst existující zakázku');
  test('nové tlačítko volá tutéž cestu jako 📂 Načíst zakázku (zakNactiUI)', !!nacti && nacti.onclick === 'zakNactiUI()', nacti);
  test('nové tlačítko funguje i v režimu jen ke čtení (cteni-ok)',
    /<button class="cteni-ok" onclick="zakNactiUI\(\)"/.test(html));

  /* 3: klik otevře okno se seznamem zakázek a zálohu nechá být */
  const zalohaPred = JSON.stringify(c.HIST.nabidka);
  vm.runInContext(nacti ? nacti.onclick : 'void 0', c);
  test('přihlášený: klik otevře okno Zakázky online', c.okna.join() === 'online', c.okna);
  test('záloha v prohlížeči po otevření okna zůstala', JSON.stringify(c.HIST.nabidka) === zalohaPred);
}
{ /* cizí zakázka (bez Pokračovat): Založit novou i Načíst existující */
  const c = kontext({ cteni: true });
  const texty = tlacitka(vm.runInContext('listaZakazkyHtml', c)(R({ pokracovat: false, cizi: 'Založil ji Kolega.' }))).map(x => x.text);
  test('cizí zakázka: bez Pokračovat, se Založit novou a Načíst existující',
    !texty.includes('Pokračovat v rozpracované zakázce') && texty.includes('Založit novou zakázku') && texty.includes('Načíst existující zakázku'), texty);
}
{ /* složka _DB a soubor: stejná cesta jako dnešní tlačítko */
  const s = kontext({ slozka: true }); vm.runInContext('zakNactiUI()', s);
  const f = kontext({}); vm.runInContext('zakNactiUI()', f);
  test('složka _DB: okno úložiště; bez přihlášení: výběr souboru', s.okna.join() === 'uloziste' && f.okna.join() === 'soubor', [s.okna, f.okna]);
}
{ /* bez zakNactiUI v sestavení se tlačítko nekreslí */
  const c = vm.createContext({ Date, Number, String, esc: String, escJs: String, zamekCteniJe: () => false, HIST: {} });
  vm.runInContext(krizekKod + '\n' + htmlKod, c);
  test('bez zakNactiUI tlačítko Načíst existující chybí', !/Načíst existující zakázku/.test(vm.runInContext('listaZakazkyHtml', c)(R())));
}
{ /* 4: navazující texty v common.js */
  const blok = usek(COMMON, "potvrd('Rozpracovaná", '/* `zamekCteniLista()`');
  test('dialog: nadpis „Zakázka jen ke čtení" a ano „Pokračovat v rozpracované zakázce"',
    /nadpis: 'Zakázka jen ke čtení', ano: 'Pokračovat v rozpracované zakázce'/.test(COMMON));
  test('dialog i hláška mluví o zakázce, ne o kalkulaci',
    !!blok && /Rozpracovaná zakázka je otevřená jen ke čtení/.test(blok) && /Zakázka je otevřená jen ke čtení\./.test(blok)
    && !/rozpracované kalkulaci|Založit novou kalkulaci|Kalkulace je otevřená/.test(blok));
  test('hláška bez práva odkáže na Založit novou zakázku i Načíst existující zakázku',
    /„Založit novou zakázku"/.test(blok) && /„Načíst existující zakázku"/.test(blok));
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
