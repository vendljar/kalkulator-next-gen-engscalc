/* MAPA CHYCENÍ MUTACÍ (Z1a #628, 1. 12. 2026; návrh #1 zprávy Z0)
 *
 * PROČ
 * Mutace bez pole `sady` procházela seznam sad od začátku. Nové rychlé sady
 * se přidávají na začátek, sady, které mutace opravdu chytají (test_prava,
 * test_zalohy …), jsou až na konci — server tak běžel ~40 runner-hodin.
 * Mapa si pamatuje, KTERÁ sada mutaci chytila minule, a ta se pustí první.
 *
 * CO SE NEMĚNÍ (pokrytí)
 * Mapa mění jen POŘADÍ sad, nikdy jejich výběr: `poradiSad` vrací permutaci
 * týchž sad. Mutace se dál pouští proti všem sadám, dokud některá nespadne;
 * když sada z mapy mutaci nechytí (kód se změnil, sada se přejmenovala),
 * pustí se ostatní jako dřív. Výsledek chycená / NECHYCENÁ je proto stejný
 * jako bez mapy — liší se jen to, KTERÁ sada se v logu ukáže jako první
 * chytající. Pojistka: netlify/test_mutace_mapa.mjs (podvržená mapa).
 *
 * SOUBOR nastroje/mutace_mapa.json
 *   { "popis": "…", "zdroj": "…",
 *     "server": { "<název mutace>": "<sada>" | ["<sada>", …] },
 *     "jadro":  { … } }
 * Klíč je název mutace (stejný jako v logu), hodnota sada tak, jak ji
 * skript vypisuje (server: položka SADY, jádro: jméno souboru v src/).
 * Neznámá sada (už v seznamu není) se tiše vynechá.
 *
 * PROSTŘEDÍ
 *   KNG_MUTACE_MAPA=0        mapa vypnutá (pořadí jako před Z1a) — srovnávací běh
 *   KNG_MUTACE_MAPA=<cesta>  jiný soubor mapy (test pojistky)
 *
 * OBNOVA MAPY (po kole v Actions nebo po lokálním běhu)
 *   node nastroje/mutace_mapa.mjs --z-logu <log…> [--zapsat] [--zdroj "Testy #NNN"]
 * Logy jsou výstupy `netlify/mutace.mjs` / `mutace_jadro.mjs` (i se
 * záhlavím Actions). Druh (server/jádro) se pozná podle hlavičky logu.
 * Nové záznamy přepíšou staré, záznamy mutací, které v logu nejsou,
 * zůstanou. Bez --zapsat jen vypíše počty. */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const TADY = dirname(fileURLToPath(import.meta.url));
export const MAPA_CESTA = resolve(TADY, 'mutace_mapa.json');

/* Načte mapu daného druhu ('server' | 'jadro') → Map(název → [sady]).
 * Chybějící nebo poškozený soubor = prázdná mapa (pořadí jako dřív), nikdy
 * chyba: mapa je jen zrychlení, ne podmínka běhu. */
export function nactiMapu(druh, env = process.env) {
  const v = env.KNG_MUTACE_MAPA;
  const prazdna = new Map();
  if (v === '0') return { mapa: prazdna, popis: 'mapa chycení vypnutá (KNG_MUTACE_MAPA=0)' };
  const cesta = v ? resolve(v) : MAPA_CESTA;
  if (!existsSync(cesta)) return { mapa: prazdna, popis: 'mapa chycení není (' + cesta + ')' };
  let data;
  try { data = JSON.parse(readFileSync(cesta, 'utf8')); }
  catch (e) { return { mapa: prazdna, popis: 'mapa chycení nejde přečíst (' + e.message + ') — pořadí bez mapy' }; }
  const cast = (data && typeof data[druh] === 'object' && data[druh]) || {};
  const mapa = new Map();
  for (const [k, s] of Object.entries(cast)) {
    const sady = (Array.isArray(s) ? s : [s]).filter(x => typeof x === 'string' && x);
    if (sady.length) mapa.set(k, sady);
  }
  return { mapa, popis: 'mapa chycení: ' + mapa.size + ' mutací' + (data.zdroj ? ' (' + data.zdroj + ')' : '') };
}

/* Pořadí sad pro jednu mutaci: nejdřív sady z mapy, pak sady ze zadání
 * mutace (`sady`), pak zbytek v původním pořadí. Vrací VŽDY permutaci
 * `vsechny` — nic nepřidá (neznámé sady vynechá) a nic neubere. */
export function poradiSad(vsechny, zMapy, zZadani) {
  const out = [];
  const videno = new Set();
  const pridej = (s) => { if (vsechny.includes(s) && !videno.has(s)) { videno.add(s); out.push(s); } };
  for (const s of (Array.isArray(zMapy) ? zMapy : [])) pridej(s);
  for (const s of (Array.isArray(zZadani) ? zZadani : [])) pridej(s);
  for (const s of vsechny) pridej(s);
  return out;
}

/* POKRYTÍ MAPY (Z1a-doplněk N1, 1. 12. 2026; podmínka revize FABLE 2)
 * Mutace, která v mapě není (nebo mapa ukazuje jen na sady, které už
 * neexistují) a nemá ani `sady`, jde celým seznamem sad — správně, ale
 * pomalu (server ~70–85 s na mutaci). Když jich přibude víc, části v CI
 * přetečou limit. `--kontrola` obou mutačních skriptů proto vypíše počet
 * a nad prahem (KNG_MUTACE_MAPA_PRAH, výchozí 10) UPOZORNĚNÍ s návodem.
 * Je to upozornění, ne chyba: výsledek mutací tím trpět nemůže. */
export const PRAH_BEZ_MAPY = 10;
export function mutaceBezMapy(mutace, mapa, sady) {
  const zna = (pole) => Array.isArray(pole) && pole.some(s => sady.includes(s));
  return mutace.filter(m => !zna(m.sady) && !zna(mapa.get(m.nazev)));
}
/* → { radky: [...], upozorneni: bool, pocet } */
export function hlaseniPokryti(druh, mutace, mapaInfo, sady, env = process.env) {
  if (env.KNG_MUTACE_MAPA === '0') return { radky: ['Mapa chycení (' + druh + '): vypnutá (KNG_MUTACE_MAPA=0), pokrytí se nekontroluje.'], upozorneni: false, pocet: 0 };
  const prah = /^\d+$/.test(String(env.KNG_MUTACE_MAPA_PRAH || '')) ? Number(env.KNG_MUTACE_MAPA_PRAH) : PRAH_BEZ_MAPY;
  const bez = mutaceBezMapy(mutace, mapaInfo.mapa, sady);
  const radky = ['Mapa chycení (' + druh + '): bez mapy a bez `sady` ' + bez.length + ' z ' + mutace.length
    + ' mutací (práh ' + prah + '; ' + mapaInfo.popis + ').'];
  const upozorneni = bez.length > prah;
  if (upozorneni) {
    radky.push('UPOZORNĚNÍ: ' + bez.length + ' mutací (' + druh + ') nemá v mapě chycení sadu ani pole `sady` — pouštějí celý seznam sad'
      + ' a části v CI se prodlouží. Obnovte mapu (node nastroje/mutace_mapa.mjs --z-logu <logy z Actions> --zapsat) nebo doplňte sady.');
    for (const m of bez.slice(0, 10)) radky.push('  – ' + m.nazev);
    if (bez.length > 10) radky.push('  … a dalších ' + (bez.length - 10));
  }
  return { radky, upozorneni, pocet: bez.length };
}

/* Řádek logu → { nazev, sada } u chycené mutace, jinak null.
 * Server: „→ sada: 2 selhalo" | „→ sada (spadla)" | „→ sada (sada nedoběhla …)"
 * Jádro:  „→ sada (kód 1)"     | „→ sada (spadla)" */
const RADEK = /\[\d+\/\d+\] chycená {6}(.*?) {3}→ (.*)$/;
export function rozeberRadek(radek) {
  const m = RADEK.exec(String(radek).replace(/\r$/, ''));
  if (!m) return null;
  const sada = m[2].split(/: | \(/)[0].trim();
  return sada ? { nazev: m[1], sada } : null;
}

export function druhLogu(text) {
  if (text.includes('MUTAČNÍ TESTOVÁNÍ SERVEROVÉ VRSTVY')) return 'server';
  if (text.includes('MUTAČNÍ TESTOVÁNÍ VÝPOČETNÍHO JÁDRA')) return 'jadro';
  return null;
}

/* Z textů logů → { server: {název: sada|[sady]}, jadro: {…} } */
export function mapaZLogu(texty) {
  const out = { server: {}, jadro: {} };
  for (const t of texty) {
    const druh = druhLogu(t);
    if (!druh) continue;
    for (const r of t.split('\n')) {
      const z = rozeberRadek(r);
      if (!z) continue;
      const stare = out[druh][z.nazev];
      if (stare === undefined) out[druh][z.nazev] = z.sada;
      else {
        const pole = Array.isArray(stare) ? stare : [stare];
        if (!pole.includes(z.sada)) out[druh][z.nazev] = pole.concat(z.sada);
      }
    }
  }
  return out;
}

/* ---------- příkazová řádka ---------- */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--z-logu');
  if (i < 0) {
    console.log('Použití: node nastroje/mutace_mapa.mjs --z-logu <log…> [--zapsat] [--zdroj "popis zdroje"]');
    process.exit(2);
  }
  const zi = argv.indexOf('--zdroj');
  const zdroj = zi >= 0 ? argv[zi + 1] : '';
  const soubory = argv.slice(i + 1).filter((a, k, p) => !a.startsWith('--') && p[k - 1] !== '--zdroj');
  const nove = mapaZLogu(soubory.map(f => readFileSync(f, 'utf8')));
  let stara = { server: {}, jadro: {} };
  if (existsSync(MAPA_CESTA)) { try { stara = JSON.parse(readFileSync(MAPA_CESTA, 'utf8')); } catch (e) { /* přepíše se */ } }
  const serad = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  const vysl = {
    popis: 'Mapa chycení mutací (Z1a #628): název mutace → sada, která ji minule chytila; pouští se první. '
      + 'Mění jen pořadí sad, ne výsledek. Obnova: node nastroje/mutace_mapa.mjs --z-logu <logy> --zapsat.',
    zdroj: zdroj || stara.zdroj || '',
    server: serad({ ...(stara.server || {}), ...nove.server }),
    jadro: serad({ ...(stara.jadro || {}), ...nove.jadro }),
  };
  console.log('Z logů (' + soubory.length + '): server ' + Object.keys(nove.server).length
    + ', jádro ' + Object.keys(nove.jadro).length + ' chycených mutací.');
  console.log('Mapa celkem: server ' + Object.keys(vysl.server).length + ', jádro ' + Object.keys(vysl.jadro).length + '.');
  if (argv.includes('--zapsat')) {
    writeFileSync(MAPA_CESTA, JSON.stringify(vysl, null, 1) + '\n', 'utf8');
    console.log('Zapsáno: ' + MAPA_CESTA);
  }
}
