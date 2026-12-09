/* ============================================================
 * K70-N1 (revize Fable K70, 27. 11. 2026) — ROZDÍL SLOVNÍKU PROTI MAIN.
 * Zabudovaný PREKLAD dneška × PREKLAD main v24.11.7 (4e69c27, na tom stojí
 * fixtura test_k70n1_zamek_main.json): rozdíl smí být jen PŘIDANÁ hesla
 * a jejich seznam = SLOVNIK_PRIDANA_HESLA (src/slovnik.js). Přibude-li
 * heslo, které tam není, nebo se heslo z main změní či zmizí, sada selže —
 * pak je třeba posoudit, jestli dotisk staré nabídky změní text (a seznam
 * doplnit), nebo dialog nechat.
 * ZT (8. 12. 2026): slovník main se čte z uložené kopie
 * src/test_k70n1_slovnik_main.json — dřív přes `git archive 4e69c27`, takže
 * se sada v mělkém klonu (cloudové sezení, Actions) PŘESKAKOVALA (kód 3)
 * a nehlídala nic. Pravost kopie hlídá otisk proti razítku ve fixtuře
 * zámků (poslední kontrola); je-li commit v gitu, porovná se kopie i s ním.
 * Spuštění: node src/test_k70n1_rozdil_main.js
 * ============================================================ */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const MAIN = '4e69c27';

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const koren = path.join(__dirname, '..');
const KOPIE = require('./test_k70n1_slovnik_main.json');
/* Je-li commit main v gitu (plný klon), kopie se s ním porovná — jinak stačí
 * otisk proti razítku fixtury níž (ten kopii hlídá vždy). */
let zGitu = null;
try {
  execFileSync('git', ['cat-file', '-e', MAIN + '^{commit}'], { cwd: koren, stdio: 'ignore' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'k70n1-main-'));
  const tar = execFileSync('git', ['archive', MAIN, 'src/preklad.js', 'src/format.js'], { cwd: koren, maxBuffer: 64 * 1024 * 1024 });
  fs.writeFileSync(path.join(tmp, 'm.tar'), tar);
  execFileSync('tar', ['-xf', path.join(tmp, 'm.tar'), '-C', tmp], { stdio: 'ignore' });
  const G = require(path.join(tmp, 'src', 'preklad.js'));
  zGitu = G.PREKLAD_ZABUDOVANY || G.PREKLAD;
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* jen úklid */ }
} catch (e) {
  console.log('INFO: commit main ' + MAIN + ' v gitu není (mělký klon) — kopie se ověří jen otiskem proti razítku fixtury.');
}

const T = require('./preklad.js');
const S = require('./slovnik.js');
const zM = KOPIE.hesla, zT = T.PREKLAD_ZABUDOVANY || T.PREKLAD;
const pridane = Object.keys(zT).filter(k => !Object.prototype.hasOwnProperty.call(zM, k));
const ubrane = Object.keys(zM).filter(k => !Object.prototype.hasOwnProperty.call(zT, k));
const zmenene = Object.keys(zM).filter(k => Object.prototype.hasOwnProperty.call(zT, k) && JSON.stringify(zM[k]) !== JSON.stringify(zT[k]));
const seznam = [].concat(...S.SLOVNIK_PRIDANA_HESLA.map(g => g.hesla.map(h => h.klic)));

test('main ' + MAIN + ' má 1008 hesel (stav fixtury zámků)', Object.keys(zM).length === 1008, Object.keys(zM).length);
test('žádné heslo z main nezmizelo', ubrane.length === 0, ubrane);
test('žádné heslo z main se nezměnilo', zmenene.length === 0, zmenene);
test('přidaná hesla = SLOVNIK_PRIDANA_HESLA (bez pořadí)',
  JSON.stringify(pridane.slice().sort()) === JSON.stringify(seznam.slice().sort()), { pridane, seznam });
const sl = require('./test_k70n1_zamek_main.json');
test('otisk zabudovaného slovníku main = razítko ve fixtuře',
  S.slovnikRazitko(zM, null).otisk === sl.razitkoZabudovany.otisk, [S.slovnikRazitko(zM, null).otisk, sl.razitkoZabudovany.otisk]);
if (zGitu) test('uložená kopie slovníku = slovník commitu ' + MAIN + ' v gitu', JSON.stringify(zGitu) === JSON.stringify(zM));
console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
