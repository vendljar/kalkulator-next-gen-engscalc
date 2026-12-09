/* ===== #886 TS: ROZBALOVACÍ SEZNAM PO PŘEKRESLENÍ UKAZUJE DATA =====
 * (J. V. 9. 12. 2026, technická specifikace, Stavební a přípravné práce)
 *
 * „Ohrazení šachty proti pádu“ → „— nevyplněno —“: data vrátila automatiku
 * (text z kalkulace), ale seznam po překreslení dál ukazoval „nevyplněno“.
 * Příčina: renderSFokusem bral zaostřený <select> za rozepsaný (select nemá
 * defaultValue) a vrátil do nového seznamu starý výběr. Totéž u zamčené
 * nabídky: zámek změnu odmítl, seznam ukazoval novou volbu.
 *
 * Sada spouští SKUTEČNÉ renderKlicPole + renderSFokusem z ui/common.js ve vm
 * nad malým falešným DOM (prohlížeč tu není; v prohlížeči ověřeno
 * harnessem dávky, viz commit).
 * Pojistka: bez opravy padá „seznam po překreslení ukazuje data“ (hodnota ''),
 * s opravou projde. */
const fs = require('fs');
const vm = require('vm');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

const src = fs.readFileSync(__dirname + '/ui/common.js', 'utf8');
const vyrez = name => (src.match(new RegExp('function ' + name + '\\([^)]*\\)[\\s\\S]*?\\n\\}')) || [''])[0];
const kod = vyrez('renderKlicPole') + '\n' + vyrez('renderSFokusem');
test('funkce jsou ve zdrojáku', /function renderKlicPole/.test(kod) && /function renderSFokusem/.test(kod));

/* Falešný prvek formuláře: tag, typ, obsluha, value a (jen input) defaultValue. */
function prvek(tag, onchange, value, defaultValue) {
  const el = {
    tagName: tag, type: tag === 'SELECT' ? 'select-one' : 'text', value,
    selectionStart: tag === 'SELECT' ? null : 1, selectionEnd: tag === 'SELECT' ? null : 1,
    getAttribute: k => (k === 'onchange' ? onchange : null),
    focus() { ctx.document.activeElement = el; },
    setSelectionRange(a, b) { el.selectionStart = a; el.selectionEnd = b; },
  };
  if (tag !== 'SELECT') el.defaultValue = defaultValue;
  return el;
}

const ctx = { document: { activeElement: null, prvky: [], querySelectorAll() { return this.prvky; } },
  RENDER_TAB: null, renderTabCerstvy: () => false, console };
vm.createContext(ctx);
vm.runInContext(kod, ctx);

/* 1) Seznam: uživatel vybral „nevyplněno“ (''), data vrátila automatiku. */
const OBS = "tsSelect('ohrazeniProtiPadu', this)";
const stary = prvek('SELECT', OBS, '');
ctx.document.activeElement = stary;
let novy;
ctx.renderSFokusem(() => {
  novy = prvek('SELECT', OBS, 'není součástí dodávky, zajistí objednatel');   // nový seznam z dat
  ctx.document.prvky = [prvek('SELECT', "tsSelect('upravaSchodnic', this)", 'není součástí dodávky, zajistí objednatel'), novy];
});
test('seznam po překreslení ukazuje data, ne starý výběr', novy.value === 'není součástí dodávky, zajistí objednatel', novy.value);
test('fokus zůstane na tomtéž seznamu', ctx.document.activeElement === novy);
test('jiný seznam se nezmění', ctx.document.prvky[0].value === 'není součástí dodávky, zajistí objednatel');

/* 2) Zamčená nabídka: zámek změnu odmítl, data drží původní hodnotu. */
const stary2 = prvek('SELECT', "tsSelect('upravaSchodnic', this)", 'je součástí dodávky');
ctx.document.activeElement = stary2;
let novy2;
ctx.renderSFokusem(() => {
  novy2 = prvek('SELECT', "tsSelect('upravaSchodnic', this)", 'není součástí dodávky, zajistí objednatel');
  ctx.document.prvky = [novy2];
});
test('odmítnutá změna (zámek) se na seznamu neukáže', novy2.value === 'není součástí dodávky, zajistí objednatel', novy2.value);

/* 3) Textové pole: rozepsaná hodnota dál přežije překreslení (31. 8. 2026). */
const pole = prvek('INPUT', "set('Z.zdvih', this.value)", '12,5', '12');
ctx.document.activeElement = pole;
let pole2;
ctx.renderSFokusem(() => { pole2 = prvek('INPUT', "set('Z.zdvih', this.value)", '12', '12'); ctx.document.prvky = [pole2]; });
test('rozepsaný text v poli zůstane', pole2.value === '12,5', pole2.value);
test('i s kurzorem', pole2.selectionStart === 1 && ctx.document.activeElement === pole2);

/* 4) Nerozepsané textové pole dostane hodnotu z dat. */
const pole3 = prvek('INPUT', "set('Z.zdvih', this.value)", '12', '12');
ctx.document.activeElement = pole3;
let pole4;
ctx.renderSFokusem(() => { pole4 = prvek('INPUT', "set('Z.zdvih', this.value)", '13', '13'); ctx.document.prvky = [pole4]; });
test('nerozepsané pole ukazuje data', pole4.value === '13', pole4.value);

/* 5) Karta J. V. 9. 12. „Opravdu vyprázdnit řádek“: „— nevyplněno —“ uloží
 * ruční pomlčku (ne automatiku); prázdná hodnota se ukáže jako nevyplněno. */
const ui = fs.readFileSync(__dirname + '/ui/techspec_ui.js', 'utf8');
const tsSelectSrc = (ui.match(/async function tsSelect\(id, sel\)[\s\S]*?\n\}/) || [''])[0];
const nevypl = (ui.match(/const TS_NEVYPLNENO = [^;]+;/) || [''])[0];
const zapsano = [];
const ctx2 = { tsSet: (id, v) => zapsano.push([id, v]), render: () => {}, dotaz: async () => null };
vm.createContext(ctx2);
vm.runInContext(tsSelectSrc.replace('async function tsSelect', 'var tsSelect = async function') + '\n' + nevypl.replace('const', 'var'), ctx2);
(async () => {
  await ctx2.tsSelect('ohrazeniProtiPadu', { value: '', getAttribute: () => '' });
  await ctx2.tsSelect('upravaSchodnic', { value: 'je součástí dodávky', getAttribute: () => '' });
  test('„nevyplněno“ uloží ruční pomlčku, ne automatiku', JSON.stringify(zapsano[0]) === JSON.stringify(['ohrazeniProtiPadu', ' -']), zapsano);
  test('jiná volba se uloží beze změny', JSON.stringify(zapsano[1]) === JSON.stringify(['upravaSchodnic', 'je součástí dodávky']), zapsano);
  test('prázdná hodnota (i pomlčka) se v seznamu ukáže jako nevyplněno', /const cur = tsPrazdna\(h\.text\) \? '' : h\.text;/.test(ui));
  konec();
})();
function konec() {
  console.log(`\n#886 seznam po překreslení: ${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
}
