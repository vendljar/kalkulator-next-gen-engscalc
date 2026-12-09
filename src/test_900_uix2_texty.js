/* ===== #900 UIX2 — informativní texty pryč z obrazovky (J. V. 9. 12. 2026) =====
 *
 * J. V. označil na snímcích nápovědné odstavce, které na obrazovce aplikace
 * překážejí. Sada hlídá, že se nevrátí, a hlavně že se tím NEZMĚNILY
 * dokumenty: poznámky „* Uvažované rozměry…" a „** parametry profilů…"
 * dál nese náhled Wordu / tisk nabídky (nahled_word.js) i slovník
 * (techspec.js pozn → tsVsechnyFraze). Text „Fotku jde vložit klávesami
 * Ctrl+V" zůstává — přesunutý k názvu souboru fotky.
 */
'use strict';
const fs = require('fs');
let ok = 0, fail = 0;
const test = (n, c, d) => { if (c) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, d === undefined ? '' : d); } };
const cti = f => fs.readFileSync(__dirname + '/' + f, 'utf8');

const PRYC = [
  ['ui/kalk_ock.js', 'Řádky přetáhnete úchopem'],
  ['ui/kalk_ock.js', 'Příplatkové položky jsou ceník variant pro zákazníka'],
  ['ui/kalk_ock.js', 'V příplatcích se nenabízí'],
  ['ui/kalk_proj.js', 'Řádky přetáhnete úchopem'],
  ['ui/zaokrouhleni_ui.js', 'neuvádí vlastním řádkem'],
  ['ui/zakazka_ui.js', 'Nabídka se generuje z <b>otevřené varianty</b>'],
  ['ui/zakazka_ui.js', 'se 19. 8. 2026 přestěhovaly'],
  ['ui/zakazka_ui.js', 'Tlačítka jdou zleva v pořadí práce'],
  ['ui/zakazka_ui.js', 'Při prvním použití budete vyzváni'],
  ['ui/zakazka_ui.js', 'se 20. 8. 2026 přestěhovala na konec záložky'],
  ['ui/zakazka_ui.js', 'stačí výstřižek'],
  ['ui/kryci_ui.js', 'jeden a týž záznam'],
  ['ui/kryci_proj_ui.js', 'jeden a týž záznam'],
  ['ui/nabidka_proj_ui.js', 'Word se plní <b>šablonou'],
  ['ui/nabidka_proj_ui.js', 'V náhledu lze zaškrtnout'],
  ['ui/nabidka_proj_ui.js', 'přestěhovaly na konec záložky'],
];
PRYC.forEach(([f, t]) => test(f + ': bez „' + t + '"', cti(f).indexOf(t) < 0));

/* Technická specifikace: poznámka sekce se na obrazovce nekreslí … */
const ts = cti('ui/techspec_ui.js');
test('techspec: česká obrazovka nekreslí s.pozn', ts.indexOf('(s.pozn ? `<div class="note">${esc(s.pozn)}</div>`') < 0);
/* … ale definice i slovník ji mají dál (měření pokrytí překladů). */
const tsd = cti('techspec.js');
test('techspec.js: pozn * zůstává', tsd.indexOf("pozn: '* Uvažované rozměry") >= 0);
test('techspec.js: pozn ** zůstává', tsd.indexOf("pozn: '** parametry profilů") >= 0);
test('slovník měří pozn dál', ts.indexOf('if (sk.pozn) out.push(sk.pozn);') >= 0);
/* Dokument (náhled Wordu / tisk nabídky) poznámky nese beze změny. */
const nw = cti('nahled_word.js');
test('nahled_word: * v dokumentu zůstává', /poznRozmery: '\* Uvažované rozměry/.test(nw) && nw.indexOf("T('poznRozmery')") >= 0);
test('nahled_word: ** v dokumentu zůstává', /poznProfily: '\*\* parametry profilů/.test(nw) && nw.indexOf("T('poznProfily')") >= 0);

/* Ctrl+V: zůstává, a to v řádku s tlačítky a názvem souboru. */
const zk = cti('ui/zakazka_ui.js');
const i = zk.indexOf('<b>Fotku jde vložit klávesami Ctrl+V</b>');
const j = zk.indexOf('${ZAK[p.nazev] ?');
test('Ctrl+V text zůstává', i >= 0);
test('… hned za názvem souboru, uvnitř řádku s tlačítky', j >= 0 && i > j && i - j < 200
  && zk.slice(j, i).indexOf('</div>') < 0, { i, j });

console.log('\n' + (fail ? 'SELHALO ' + fail + ' z ' + (ok + fail) : 'OK ' + ok));
if (fail) process.exit(1);
