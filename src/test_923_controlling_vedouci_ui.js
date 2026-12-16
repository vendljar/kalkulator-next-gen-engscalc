/* #923 UIX4 krok 1 (rozhodnutí J. V. 16. 12. 2026): vedoucí obchodu má
 * v Controllingu plný přístup jako administrátor.
 *
 * Hlídá klientskou stranu (server hlídá netlify/test_controlling.mjs
 * a test_prava_matice.mjs):
 *   1. ctrlSmiRole — Vedoucí a Administrátor ano, Obchodník a neznámá role ne;
 *   2. ctrlUiSmi — podle role přihlášeného účtu, bez přihlášení ne;
 *   3. záložka Nastavení → Controlling (nastPanelSmi): vedoucí ji vidí,
 *      obchodník ne, administrátor ve svém pohledu ano, v náhledu obchodníka
 *      ne a v náhledu vedoucího ano; Analytika zůstává jen administrátorovi.
 * Pojistka: nad c5d822ee (před úpravou) sada padá — ctrlSmiRole neexistuje
 * a záložka má `jenAdmin` (vedoucí ji nevidí). */
const fs = require('fs'), vm = require('vm');
let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };

const C = require('./controlling.js');
console.log('1) role');
test('ctrlSmiRole je v jádru', typeof C.ctrlSmiRole === 'function');
if (typeof C.ctrlSmiRole !== 'function') { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }
test('Vedoucí smí', C.ctrlSmiRole('Vedoucí') === true);
test('Administrátor smí', C.ctrlSmiRole('Administrátor') === true);
test('Obchodník nesmí', C.ctrlSmiRole('Obchodník') === false);
test('neznámá, prázdná a chybějící role nesmí', !C.ctrlSmiRole('vedoucí') && !C.ctrlSmiRole('') && !C.ctrlSmiRole(undefined) && !C.ctrlSmiRole(null));

const vyjmi = (zdroj, jmeno) => {
  const m = new RegExp('^function ' + jmeno + '\\(', 'm').exec(zdroj);
  if (!m) return '';
  return zdroj.slice(m.index, zdroj.indexOf('\n}\n', m.index) + 2);
};
const CU = fs.readFileSync(__dirname + '/ui/controlling_ui.js', 'utf8');
const NU = fs.readFileSync(__dirname + '/ui/nastaveni_ui.js', 'utf8');
const panely = (() => { const a = NU.indexOf('const NAST_PANELY = ['); return NU.slice(a, NU.indexOf('\n];\n', a) + 4); })();
const KOD = [vyjmi(CU, 'ctrlUiSmi'), vyjmi(CU, 'ctrlUiPanelSmi'), panely, vyjmi(NU, 'nastPanelSmi'),
  'function vidi(id) { return nastPanelSmi(NAST_PANELY.find(x => x.id === id)); }'];
test('funkce jsou ve zdrojích', KOD.every(Boolean));

/* role = role účtu; jeAdmin = pohled administrátora; nahled = role náhledu ('' = bez náhledu) */
function svet(role, jeAdmin, nahled) {
  const ctx = { ONLINE_STAV: { ja: role ? { email: 'ucet923@priklad.cz', role } : null },
    NAST: { jeAdmin: !!jeAdmin, nahledRole: nahled || '', nahledUzivatel: null },
    ctrlSmiRole: C.ctrlSmiRole,
    jeAdmin: () => !!ctx.NAST.jeAdmin,
    nahledJakykoli: () => !!ctx.NAST.nahledRole,
    smiZobrazit: () => true };
  vm.createContext(ctx); vm.runInContext(KOD.join('\n'), ctx);
  return ctx;
}
console.log('2) ctrlUiSmi');
test('vedoucí online smí', svet('Vedoucí').ctrlUiSmi() === true);
test('administrátor online smí', svet('Administrátor', true).ctrlUiSmi() === true);
test('obchodník nesmí', svet('Obchodník').ctrlUiSmi() === false);
test('nepřihlášený nesmí', svet('').ctrlUiSmi() === false);

console.log('3) záložka Nastavení → Controlling');
test('vedoucí záložku vidí', svet('Vedoucí').vidi('controlling') === true);
test('obchodník záložku nevidí', svet('Obchodník').vidi('controlling') === false);
test('nepřihlášený záložku nevidí', svet('').vidi('controlling') === false);
test('administrátor ve svém pohledu vidí', svet('Administrátor', true).vidi('controlling') === true);
test('administrátor v náhledu obchodníka nevidí', svet('Administrátor', false, 'Obchodník').vidi('controlling') === false);
test('administrátor v náhledu vedoucího vidí', svet('Administrátor', false, 'Vedoucí').vidi('controlling') === true);
test('administrátor jako „běžný uživatel“ bez náhledu nevidí', svet('Administrátor', false, '').vidi('controlling') === false);
test('Analytika zůstává jen administrátorovi (vedoucí ne)', svet('Vedoucí').vidi('analytika') === false
  && svet('Administrátor', true).vidi('analytika') === true);
test('Mapa polí CRM, Zkušební funkce a Připomínky vedoucí nevidí',
  ['pdmapa', 'funkce', 'pripominky'].every(id => svet('Vedoucí').vidi(id) === false));

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
