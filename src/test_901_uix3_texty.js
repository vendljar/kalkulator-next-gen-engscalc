/* ===== #901 UIX3 — další nápovědné texty pryč, OCK × PROJ jednotně (J. V. 9. 12. 2026) =====
 * Hlídá, že se texty nevrátí, že varování „otevřená varianta není řídící"
 * zůstalo u CN OCK i PROJ, a že Předvolba/Záloha plánu plateb stojí vpravo.
 * Dokumenty (Word, tisk) se nemění — sada sahá jen na src/ui a CSS. */
'use strict';
const fs = require('fs');
let ok = 0, fail = 0;
const test = (n, c, d) => { if (c) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, d === undefined ? '' : d); } };
const cti = f => fs.readFileSync(__dirname + '/' + f, 'utf8');
[
  ['ui/kryci_ui.js', 'Podklad pro objednávku / smlouvu o dílo'],
  ['ui/kryci_proj_ui.js', 'Podklad pro objednávku / smlouvu o dílo'],
  ['ui/sod_ui.js', 'Smlouva se plní <b>stejnými daty'],
  ['ui/sod_ui.js', 'Anglická smlouva (Jazyk tisku'],
  ['ui/sod_ui.js', '<b>Plná moc</b> je administrativa'],
  ['ui/sod_ui.js', 'Jazyk tisku platí pro smlouvu'],
  ['ui/sod_ui.js', '${obj ? objednavkaProjPopis() : \'\'}'],
  ['ui/sod_ui.js', 'Až zákazník nabídku přijme'],
  ['ui/nabidka_proj_ui.js', 'podle VZORu <b>ENGINEERS CZ'],
  ['ui/nabidka_proj_ui.js', 'Zaškrtnuté: nabídka PROJ'],
  ['ui/nabidka_proj_ui.js', 'Předvyplní se podle nabízených činností'],
  ['ui/nabidka_proj_ui.js', 'Řádky se vytisknou v sekci'],
  ['ui/plan_plateb_ui.js', 'Jeden plán pro <b>nabídku PROJ</b>'],
  ['ui/plan_plateb_ui.js', 'Neoceněné činnosti se v plánu neuvádějí'],
  ['ui/plan_plateb_ui.js', 'Autorský dozor se fakturuje měsíčně'],
  ['ui/kalk_proj.js', 'Globální přirážku PROJ zadáte'],
].forEach(([f, t]) => test(f + ': bez „' + t + '"', cti(f).indexOf(t) < 0));

const zk = cti('ui/zakazka_ui.js'), np = cti('ui/nabidka_proj_ui.js');
test('CN OCK: varování „řídící je…" zůstalo', /akt\.id !== rid\.id[\s\S]{0,200}řídící je „\$\{esc\(rid\.nazev\)\}“/.test(zk));
test('CN PROJ: varování „řídící je…" zůstalo', /akt\.id !== rid\.id[\s\S]{0,200}řídící je „\$\{esc\(rid\.nazev\)\}“/.test(np));
test('Předvolba / Záloha vpravo u výběru', /\.plan-karta \.row > label \{ text-align:right; \}/.test(cti('app_template.html')));
test('stav zámku krycího listu zůstává (není nápověda)', cti('ui/zamek_ui.js').indexOf('Ze zakázky odešla smlouva o dílo') >= 0);

console.log('\n' + (fail ? 'SELHALO ' + fail + ' z ' + (ok + fail) : 'OK ' + ok));
if (fail) process.exit(1);
