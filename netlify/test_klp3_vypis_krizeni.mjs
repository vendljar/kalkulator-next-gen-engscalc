/* ============================================================
 * KLP3 D1 — nástroj nastroje/vypis_krizeni_test.mjs (výpis křížení pravidla TEST, jen čtení).
 * Pojistka: bez nástroje (nebo s vypisKrizeni, která křížení nehlásí) sada selže.
 * Spuštění: node netlify/test_klp3_vypis_krizeni.mjs
 * ============================================================ */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
for (const k of ['PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_SIMULATOR']) delete process.env[k];
const KOREN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };
const { jadro } = await import('./lib/jadro.mjs');
await jadro();
const { vypisKrizeni } = await import('../nastroje/vypis_krizeni_test.mjs');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const DEALY = { 11: 'CN-11 TEST K70 s.r.o. -', 12: 'CN-12 Testcom s.r.o.', 13: 'CN-13 Akce', 14: 'CN-14 TEST bytový dům' };
const cti = async (id) => { if (id === '99') throw new Error('výpadek'); return DEALY[id] ? { title: DEALY[id] } : null; };
const Z = [
  { soubor: 'a.json', zak: { cislo: 'TEST-OPR-CN-11', pdDealId: '11' } },            // TEST × TEST
  { soubor: 'b.json', zak: { cislo: 'OPR-CN-12', pdDealId: '12' } },                 // ostrá × „Testcom“ (ostrý)
  { soubor: 'c.json', zak: { cislo: 'OPR-CN-14', pdDealId: '14' } },                 // ostrá × deal TEST (přejmenovaný) → křížení
  { soubor: 'd.json', zak: { cislo: '2026 - OPR - CN - 0013', pdDealId: '13' } },    // ostrá × ostrý (stará řada)
  { soubor: 'e.json', zak: { cislo: 'TEST-OPR-CN-13', pdDealId: '13' } },            // TEST × ostrý → křížení
  { soubor: 'f.json', zak: { cislo: 'OPR-CN-7' } },                                  // bez dealu — nevypisuje se
  { soubor: 'g.json', zak: { cislo: 'OPR-CN-404', pdDealId: '404' } },               // deal nenalezen = ostrý
];
let v = await vypisKrizeni(Z, cti, { testWeb: false });
const krizO = v.radky.filter((r) => r.krizeni).map((r) => r.soubor).join();
test('ostrý web: křížení jen c (ostrá × deal TEST) a e (TEST × ostrý); bez dealu se nevypisuje', krizO === 'c.json,e.json' && v.kriz === 2
  && v.radky.length === 6 && !v.radky.some((r) => r.soubor === 'f.json'), v);
test('ostrý web: „CN-12 Testcom“ je ostrý deal, nenalezený deal je ostrý', v.radky.find((r) => r.soubor === 'b.json').dealDruh === 'ostrý'
  && v.radky.find((r) => r.soubor === 'g.json').dealDruh === 'nenalezen' && !v.radky.find((r) => r.soubor === 'g.json').krizeni, v.radky);
v = await vypisKrizeni(Z, cti, { testWeb: true });
const krizT = v.radky.filter((r) => r.krizeni).map((r) => r.soubor).join();
test('testovací web: projde jen dvojice TEST × TEST (a), ostatní křížení', krizT === 'b.json,c.json,d.json,e.json,g.json', krizT);
v = await vypisKrizeni([{ soubor: 'x.json', zak: { cislo: 'OPR-CN-99', pdDealId: '99' } }], cti, { testWeb: false });
test('chyba čtení dealu se počítá zvlášť (ne jako křížení)', v.chyby === 1 && v.kriz === 0 && v.radky[0].dealDruh === 'chyba čtení', v);
test('výstup nenese názvy dealů', !JSON.stringify(await vypisKrizeni(Z, cti, {})).includes('s.r.o.'));

/* CLI nad simulátorem: deal ze simulátoru (ostrý název) × kalkulace TEST- → kód 1; jen GET. */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'klp3-vypis-'));
try {
  fs.writeFileSync(path.join(tmp, 'z1.json'), JSON.stringify({ cislo: 'TEST-OPR-CN-1001', pdDealId: '1001' }));
  const nastroj = path.join(KOREN, 'nastroje', 'vypis_krizeni_test.mjs');
  const env = { ...process.env }; delete env.PIPEDRIVE_TOKEN; delete env.PIPEDRIVE_DOMENA;
  let r = spawnSync(process.execPath, [nastroj, '--web', 'ostry', '--zakazky', tmp, '--simulator'], { encoding: 'utf8', env });
  test('CLI --simulator: křížení → kód 1, řádek „KŘÍŽENÍ“', r.status === 1 && /1001 \| TEST \| ostrý \| KŘÍŽENÍ/.test(r.stdout), [r.status, r.stdout, r.stderr]);
  r = spawnSync(process.execPath, [nastroj, '--web', 'jinde', '--zakazky', tmp], { encoding: 'utf8', env });
  test('CLI chybné použití → kód 2', r.status === 2, [r.status, r.stderr]);
  r = spawnSync(process.execPath, [nastroj, '--web', 'ostry', '--zakazky', tmp], { encoding: 'utf8', env });
  test('CLI bez nastaveného Pipedrive → kód 2, nic se nečte', r.status === 2 && /není nastavený/.test(r.stderr), [r.status, r.stderr]);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) console.log('POZOR: pokus o síť: ' + venku.join(', '));
process.exit(fail || venku.length ? 1 : 0);
