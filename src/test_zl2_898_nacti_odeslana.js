/* ============================================================
 * ZL2 #898 (J. V. 9. 12. 2026, karta „Všude, kde je Založit novou“) —
 * tlačítko „Načíst existující zakázku“ (#865) je všude, kde je „Založit
 * novou zakázku“: ve žluté liště rozpracované zakázky (i cizí) a nově
 * i v pruhu odeslané nabídky (zamekLista). V tom pruhu je modré (primary)
 * jen „Založit novou zakázku“ (J. V. 9. 12.), ostatní šedá; totéž ve žluté liště. Vede TOUŽ cestou (zakNactiUI)
 * a kde zakNactiUI v sestavení není, nekreslí se (listaNactiTlacitko).
 *
 * vm nad úseky src/ui/zamek_ui.js.
 * Pojistka: na e1b4dada (integrace před ZL2) 4 OK / 5 FAIL; po úpravě 9 / 0.
 * Spuštění: node src/test_zl2_898_nacti_odeslana.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const ZAMEK = fs.readFileSync(__dirname + '/ui/zamek_ui.js', 'utf8');
const usek = (zdroj, od, po) => { const a = zdroj.indexOf(od), b = zdroj.indexOf(po, a + 1); return a >= 0 && b > a ? zdroj.slice(a, b) : ''; };

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };

const listaKod = usek(ZAMEK, 'function zamekLista() {', 'function renderZamekLista() {');
const nactiKod = usek(ZAMEK, 'function listaNactiTlacitko() {', 'function renderListaZakazky() {');
const krizekKod = usek(ZAMEK, 'function listaZavrenaStav() {', '/* ---------- lišta se stavem zámku');   // UIX5 #929
test('úseky zdroje nalezeny', !!listaKod && !!nactiKod && !!krizekKod);

function vykresli(o = {}) {
  const v = { id: 'v1', nazev: 'Varianta 1', zamek: { typ: 'cn' } };
  const c = {
    ZAK: { varianty: [v] },
    esc: (s) => String(s), escJs: (s) => String(s),
    aktivniVarianta: () => v,
    zamekInfo: () => ({ kdy: '2026-12-02T08:00:00Z', popis: 'Cenová nabídka PROJ (tisk)', tisky: [1] }),
    variantaCislo: () => '2026 - OVP - CN - 434',
    listaZakazkyStav: () => ({ lista: 'odeslana', modra: !!o.modra }),
    zamekOp30Posud: () => ({ smi: false }),
  };
  if (o.nacti !== false) c.zakNactiUI = () => {};
  vm.createContext(c);
  vm.runInContext(krizekKod + '\n' + listaKod + '\n' + nactiKod, c);
  return vm.runInContext('zamekLista()', c);
}
const tlacitka = (html) => [...html.matchAll(/<button class="([^"]*)"[^>]*onclick="([^"]*)"[^>]*>([^<]*)<\/button>/g)].map(m => ({ trida: m[1], onclick: m[2], text: m[3].trim() }))
  .filter(x => !/\blista-krizek\b/.test(x.trida));   // UIX5 #929: křížek zavření není volba lišty
const prvniPruh = (html) => html.slice(0, html.indexOf('</div>'));

{
  const html = vykresli();
  const t = tlacitka(prvniPruh(html));
  const texty = t.map(x => x.text);
  test('pruh odeslané nabídky: tlačítko „Načíst existující zakázku“', texty.includes('Načíst existující zakázku'), texty);
  const n = t.find(x => x.text === 'Načíst existující zakázku');
  test('tlačítko vede cestou zakNactiUI() (jako žlutá lišta #865)', !!n && n.onclick === 'zakNactiUI()', n);
  test('pořadí: Klonovat a pokračovat, Založit novou zakázku, Načíst existující zakázku',
    JSON.stringify(texty) === JSON.stringify(['Klonovat a pokračovat', 'Založit novou zakázku', 'Načíst existující zakázku']), texty);
  /* J. V. 9. 12.: „Modře udělej jen tlačítko založit novou zakázku, zbývající dvě ať jsou šedá.“ */
  const modra = t.filter(x => /\bprimary\b/.test(x.trida)).map(x => x.text);
  test('modré (primary) je jen „Založit novou zakázku“, ostatní šedá', JSON.stringify(modra) === JSON.stringify(['Založit novou zakázku']), t);
}
{
  const html = vykresli({ modra: true });
  const druhy = html.slice(html.indexOf('</div>'));
  test('modrý pruh Odemknout k úpravám tlačítko nedostane (není v něm Založit novou)',
    /Odemknout k úpravám/.test(druhy) && !/Načíst existující zakázku/.test(druhy));
}
{
  const html = vykresli({ nacti: false });
  test('bez zakNactiUI v sestavení se tlačítko nekreslí', !/Načíst existující zakázku/.test(html) && /Založit novou zakázku/.test(html));
}

{ /* Žlutá lišta rozpracované zakázky — J. V. 9. 12. (karta „Ano, i ve žluté liště“). */
  const kod = usek(ZAMEK, 'function listaKdyText(kdy) {', 'function renderListaZakazky() {');
  const c = { Date, Number, String, esc: (s) => String(s), escJs: (s) => String(s), zamekCteniJe: () => false, zakNactiUI: () => {} };
  vm.createContext(c); vm.runInContext(krizekKod + '\n' + kod, c);
  const html = vm.runInContext('listaZakazkyHtml', c)({ lista: 'rozpracovana', co: 'TEST', kdy: '', pokracovat: true,
    obnovit: false, zahodit: false, jinaZaloha: null, cizi: '' });
  const t = tlacitka(html);
  test('žlutá lišta: tři tlačítka v pořadí Pokračovat, Založit novou, Načíst',
    JSON.stringify(t.map(x => x.text)) === JSON.stringify(['Pokračovat v rozpracované zakázce', 'Založit novou zakázku', 'Načíst existující zakázku']), t);
  test('žlutá lišta: modré (primary) je jen „Založit novou zakázku“',
    JSON.stringify(t.filter(x => /\bprimary\b/.test(x.trida)).map(x => x.text)) === JSON.stringify(['Založit novou zakázku']), t);
}

console.log(`\nZL2 #898: ${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
