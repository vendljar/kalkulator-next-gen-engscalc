/* ============================================================
 * MAPA CHYCENÍ NESMÍ ZMĚNIT VÝSLEDEK MUTACE (Z1a #628, 1. 12. 2026)
 *
 * Mapa chycení (nastroje/mutace_mapa.json) říká, která sada mutaci chytila
 * minule; ta se pustí první. Smí měnit jen POŘADÍ sad, ne výsledek. Kdyby
 * mapa ukazovala na sadu, která mutaci nechytá, a běh se po ní zastavil,
 * vyšla by mutace NECHYCENÁ (nebo hůř: chycená sadou, která nic nehlídá).
 *
 * Sada pouští SKUTEČNÉ mutační běhy (netlify/mutace.mjs i mutace_jadro.mjs)
 * s jedinou mutací a podstrčenými sadami (KNG_MUTACE_SADY):
 *   A, B … projdou vždy (mutaci nechytají),
 *   C    … spadne, když je cílový soubor zmutovaný (mutaci chytá).
 * Každá sada si do stopy zapíše, že běžela. Ověří se:
 *   1. podvržená mapa → A (nechytá): mutace CHYCENÁ sadou C, pořadí A, B, C,
 *   2. mapa → C: chycená sadou C a A ani B se nepustí (zrychlení),
 *   3. mapa vypnutá (KNG_MUTACE_MAPA=0): pořadí A, B, C, chycená sadou C,
 *   4. mapa na neznámou sadu: pořadí A, B, C,
 *   5. jen A, B (nikdo nechytá) a mapa → A: mutace NECHYCENÁ (mapa nic
 *      nevyrobí), běží obě sady.
 * Plus jednotkově `poradiSad` (vždy permutace) a `rozeberRadek` (log CI).
 *
 * POJISTKA PROTI PRÁZDNÉMU TESTU: s `poradiSad`, který vrátí jen sady
 * z mapy (`return out.length && zMapy ? out.slice(0, 1) : out`), případ 1
 * selže (mutace NECHYCENÁ) — doloženo v commitu Z1a.
 * ============================================================ */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { poradiSad, rozeberRadek, mapaZLogu, mutaceBezMapy, hlaseniPokryti } from '../nastroje/mutace_mapa.mjs';

const KOREN = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : info); }
};

/* ---------- jednotkově ---------- */
const V = ['a', 'b', 'c', 'd'];
const perm = (x) => x.length === V.length && V.every(s => x.includes(s));
test('poradiSad: mapa první, pak zadání, pak zbytek', JSON.stringify(poradiSad(V, ['c'], ['d'])) === '["c","d","a","b"]', poradiSad(V, ['c'], ['d']));
test('poradiSad: bez mapy a zadání = původní pořadí', JSON.stringify(poradiSad(V)) === JSON.stringify(V));
test('poradiSad: neznámá sada z mapy se vynechá, nic nepřibude', JSON.stringify(poradiSad(V, ['x'], ['y'])) === JSON.stringify(V));
test('poradiSad: vždy permutace (duplicitní mapa i zadání)', perm(poradiSad(V, ['b', 'b', 'c'], ['c', 'a'])));
test('rozeberRadek: server s počtem selhání', JSON.stringify(rozeberRadek('2026-12-01T09:28:43.5Z [1/2189] chycená      MD2 #839: x [MD2]   → ../src/test_md2.js: 5 selhalo'))
  === JSON.stringify({ nazev: 'MD2 #839: x [MD2]', sada: '../src/test_md2.js' }));
test('rozeberRadek: jádro s kódem', JSON.stringify(rozeberRadek('[7/1625] chycená      [NAVA] y   → test_nav_a_ui.js (kód 1)'))
  === JSON.stringify({ nazev: '[NAVA] y', sada: 'test_nav_a_ui.js' }));
test('rozeberRadek: NECHYCENÁ do mapy nejde', rozeberRadek('[3/9] NECHYCENÁ    z   → proč') === null);
{
  const m = mapaZLogu(['MUTAČNÍ TESTOVÁNÍ SERVEROVÉ VRSTVY\n[1/2] chycená      M1   → s1.mjs (spadla)\n[2/2] chycená      M1   → s2.mjs: 1 selhalo',
    'MUTAČNÍ TESTOVÁNÍ VÝPOČETNÍHO JÁDRA\n[1/1] chycená      J1   → t.js (kód 1)']);
  test('mapaZLogu: druh podle hlavičky, dvě sady u stejného jména', JSON.stringify(m) === JSON.stringify({ server: { M1: ['s1.mjs', 's2.mjs'] }, jadro: { J1: 't.js' } }), m);
}

/* Pokrytí mapy (Z1a-doplněk N1): mutace bez mapy a bez `sady` → upozornění nad prahem. */
{
  const mut = Array.from({ length: 13 }, (_, i) => ({ nazev: 'M' + i }));
  mut[0].sady = ['a'];                      // pokryje zadání
  mut[1].sady = ['zmizela'];                // zadání míří na neznámou sadu → nepokryje
  const mapa = new Map([['M2', ['b']], ['M3', ['pryc']]]);   // M3: mapa na neznámou sadu
  const info = { mapa, popis: 'zkušební' };
  const bez = mutaceBezMapy(mut, mapa, ['a', 'b']).map(m => m.nazev);
  test('pokrytí: bez mapy je 11 mutací (zadání a mapa na neznámou sadu nepočítají)', bez.length === 11 && !bez.includes('M0') && !bez.includes('M2') && bez.includes('M1') && bez.includes('M3'), bez);
  const h = hlaseniPokryti('server', mut, info, ['a', 'b'], {});
  test('pokrytí: 11 > práh 10 → UPOZORNĚNÍ s návodem', h.upozorneni && h.radky.some(r => /^UPOZORNĚNÍ: 11 mutací .*node nastroje\/mutace_mapa\.mjs --z-logu/.test(r)), h.radky);
  const h2 = hlaseniPokryti('server', mut.slice(0, 12), info, ['a', 'b'], {});
  test('pokrytí: 10 = práh → bez upozornění', !h2.upozorneni && h2.pocet === 10, h2.radky);
  const h3 = hlaseniPokryti('server', mut, info, ['a', 'b'], { KNG_MUTACE_MAPA_PRAH: '50' });
  test('pokrytí: práh z KNG_MUTACE_MAPA_PRAH', !h3.upozorneni && /práh 50/.test(h3.radky[0]), h3.radky);
  const h4 = hlaseniPokryti('server', mut, info, ['a', 'b'], { KNG_MUTACE_MAPA: '0' });
  test('pokrytí: vypnutá mapa se nekontroluje', !h4.upozorneni && /vypnutá/.test(h4.radky[0]), h4.radky);
}

/* ---------- skutečné mutační běhy s podstrčenými sadami ---------- */
/* První mutace, jejíž název jako filtr vybere právě ji. */
function jedinaMutace(zdrojSoubor) {
  const txt = readFileSync(zdrojSoubor, 'utf8');
  const re = /nazev: '((?:[^'\\]|\\.)*)',\s*soubor: '([^']*)'/g;
  const vse = [...txt.matchAll(re)].map(x => ({ nazev: x[1].replace(/\\'/g, "'"), soubor: x[2] }));
  for (const m of vse) {
    const f = m.nazev.toLowerCase();
    if (/^-/.test(f)) continue;
    if (vse.filter(o => o.nazev.toLowerCase().includes(f) || o.soubor.toLowerCase().includes(f)).length === 1) return m;
  }
  return null;
}

const tmp = mkdtempSync(join(tmpdir(), 'kng_mapa_'));
const STOPA = join(tmp, 'stopa.txt');
function sada(jmeno, chyta, cil, puvodniKopie, druh) {
  const p = join(tmp, jmeno + '.mjs');
  writeFileSync(p, `import { readFileSync, appendFileSync } from 'node:fs';
appendFileSync(${JSON.stringify(STOPA)}, ${JSON.stringify(jmeno)} + '\\n');
const zmutovano = readFileSync(${JSON.stringify(cil)}, 'utf8') !== readFileSync(${JSON.stringify(puvodniKopie)}, 'utf8');
const pad = ${chyta ? 'zmutovano' : 'false'};
console.log((pad ? 0 : 1) + ' prošlo, ' + (pad ? 1 : 0) + ' selhalo');
${druh === 'jadro' ? 'process.exit(pad ? 1 : 0);' : ''}
`, 'utf8');
  return p;
}

function beh(druh, skript, mutace, cil, sadyJmena, mapaHodnota) {
  const puvodni = readFileSync(cil, 'utf8');
  const kopie = join(tmp, 'puvodni_' + druh);
  writeFileSync(kopie, puvodni, 'utf8');
  const cesty = Object.fromEntries(sadyJmena.map(j => [j, sada(j, j === 'C', cil, kopie, druh)]));
  let mapaEnv = '0';
  if (mapaHodnota !== null) {
    const f = join(tmp, 'mapa_' + druh + '.json');
    const klic = druh === 'jadro' ? 'jadro' : 'server';
    writeFileSync(f, JSON.stringify({ zdroj: 'podvržená', [klic]: { [mutace.nazev]: cesty[mapaHodnota] || mapaHodnota } }), 'utf8');
    mapaEnv = f;
  }
  writeFileSync(STOPA, '', 'utf8');
  const env = { ...process.env, KNG_MUTACE_SADY: sadyJmena.map(j => cesty[j]).join(','), KNG_MUTACE_MAPA: mapaEnv };
  delete env.KNG_MUTACE_CAST; delete env.KNG_MUTACE_OD; delete env.KNG_MUTACE_ZMENENE;
  const r = spawnSync('node', [skript, mutace.nazev], { cwd: KOREN, env, encoding: 'utf8', timeout: 300000 });
  const po = readFileSync(cil, 'utf8');
  if (po !== puvodni) writeFileSync(cil, puvodni, 'utf8');      // nikdy nenechat zmutovaný soubor
  const vystup = String(r.stdout || '') + String(r.stderr || '');
  const stopa = readFileSync(STOPA, 'utf8').split('\n').filter(Boolean);
  /* stopa = výchozí běh (všechny sady) + běh nad mutací */
  return { vystup, mutacniStopa: stopa.slice(sadyJmena.length), vraceno: po === puvodni,
    radek: (vystup.match(/^\[\d+\/\d+\] (chycená|NECHYCENÁ).*$/m) || [''])[0] };
}

const DRUHY = [
  { druh: 'server', skript: 'netlify/mutace.mjs', zdroj: resolve(KOREN, 'netlify/mutace.mjs'), zakl: resolve(KOREN, 'netlify') },
  { druh: 'jadro', skript: 'mutace_jadro.mjs', zdroj: resolve(KOREN, 'mutace_jadro.mjs'), zakl: resolve(KOREN, 'src') },
];
try {
  for (const d of DRUHY) {
    const m = jedinaMutace(d.zdroj);
    test(d.druh + ': nalezena mutace pro zkoušku', !!m);
    if (!m) continue;
    const cil = resolve(d.zakl, m.soubor);
    const pripady = [
      { jm: 'podvržená mapa → A (nechytá): chycená sadou C, pořadí A, B, C', sady: ['A', 'B', 'C'], mapa: 'A', stopa: 'A,B,C', chyc: 'C' },
      { jm: 'mapa → C: chycená sadou C, A a B se nepustí', sady: ['A', 'B', 'C'], mapa: 'C', stopa: 'C', chyc: 'C' },
      { jm: 'mapa vypnutá: pořadí A, B, C', sady: ['A', 'B', 'C'], mapa: null, stopa: 'A,B,C', chyc: 'C' },
      { jm: 'mapa na neznámou sadu: pořadí A, B, C', sady: ['A', 'B', 'C'], mapa: 'neni_takova_sada.mjs', stopa: 'A,B,C', chyc: 'C' },
      { jm: 'nikdo nechytá, mapa → A: NECHYCENÁ, běží A i B', sady: ['A', 'B'], mapa: 'A', stopa: 'A,B', chyc: null },
    ];
    for (const p of pripady) {
      const r = beh(d.druh, d.skript, m, cil, p.sady, p.mapa);
      const vyslOk = p.chyc ? /\] chycená /.test(r.radek) && r.radek.includes(p.chyc + '.mjs') : /\] NECHYCENÁ /.test(r.radek);
      test(d.druh + ': ' + p.jm + ' — výsledek', vyslOk, r.radek || r.vystup.slice(-800));
      test(d.druh + ': ' + p.jm + ' — pořadí sad', r.mutacniStopa.join(',') === p.stopa, r.mutacniStopa.join(','));
      test(d.druh + ': ' + p.jm + ' — soubor vrácen', r.vraceno);
    }
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
process.exit(fail ? 1 : 0);
