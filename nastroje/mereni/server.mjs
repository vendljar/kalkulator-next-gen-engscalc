/* Z0 (#628): měření serverových funkcí LOKÁLNĚ — jen čte, nic nezapisuje mimo paměť.
 *
 *   node nastroje/mereni/server.mjs [--opakovani 20] [--json]
 *
 * A) Studený start: každý modul netlify/functions/*.mjs se naimportuje v NOVÉM
 *    procesu Node (čas importu uvnitř procesu, bez startu Node) + zvlášť načtení
 *    jádra (netlify/lib/jadro_moduly.cjs = src/*.js), které funkce načítají líně.
 * B) Velikost balíku: tranzitivní uzávěr místních importů (import/require/
 *    dynamický import) — kolik kódu Netlify do funkce zabalí (bez minifikace),
 *    + @netlify/blobs z node_modules. Odhad, ne skutečný zip Netlify.
 * C) Nejdražší cesty v paměťovém úložišti (vzor netlify/test_vz_server.mjs):
 *    přihlášení, uložení nové / změněné zakázky, uložení s tiskovým zámkem,
 *    načtení, suchý běh Pipedrive — typická zakázka a zakázka 4 šachty × 3 zákazníci.
 *    Smyšlená data TEST, síť zakázaná. Medián a p90 z N opakování.
 * Skutečné Netlify Blobs mají na každé čtení/zápis síťovou latenci (desítky ms);
 * proto se u cest hlásí i POČET operací s úložištěm — ten se do produkce přenáší 1:1.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') + '/';
const N = process.argv.includes('--opakovani') ? +process.argv[process.argv.indexOf('--opakovani') + 1] : 20;
const vystup = {};
const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const p90 = a => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * 0.9))]; };
const f1 = x => x.toFixed(1);

/* ---------- A) studený start ---------- */
const FN = readdirSync(R + 'netlify/functions').filter(f => f.endsWith('.mjs')).sort();
const imp = (soubor, navic = '') => {
  const kod = `const t=performance.now(); const m=await import(${JSON.stringify(soubor)}); ${navic}; console.log(JSON.stringify({ms: performance.now()-t}));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', kod], { cwd: R, encoding: 'utf8',
    env: { ...process.env, TAJEMSTVI_RELACE: 'testovaci-mereni-z0', ADMIN_EMAIL: 'spravce@priklad.cz' } });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()).ms; } catch { return NaN; }
};
const studeny = [];
for (const f of FN) { const a = [1, 2, 3].map(() => imp(R + 'netlify/functions/' + f)); studeny.push({ f, ms: med(a) }); }
const jadroMs = med([1, 2, 3].map(() => imp(R + 'netlify/lib/jadro.mjs', 'await m.jadro()')));
vystup.studeny = { funkce: studeny, jadroMs };

/* ---------- B) uzávěr importů ---------- */
const RE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
function uzaver(start) {
  const vid = new Set(); const fr = [start]; let blobs = false;
  while (fr.length) {
    const f = fr.pop(); if (vid.has(f) || !existsSync(f)) continue; vid.add(f);
    const t = readFileSync(f, 'utf8');
    if (t.includes("'@netlify/blobs'")) blobs = true;
    for (const m of t.matchAll(RE)) { let c = path.resolve(path.dirname(f), m[1]); if (!existsSync(c) && existsSync(c + '.js')) c += '.js'; fr.push(c); }
  }
  return { soubory: vid.size, bajty: [...vid].reduce((s, f) => s + statSync(f).size, 0), blobs };
}
const duSize = d => { let s = 0; for (const e of readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); s += e.isDirectory() ? duSize(p) : statSync(p).size; } return s; };
const blobsB = existsSync(R + 'node_modules/@netlify/blobs') ? duSize(R + 'node_modules/@netlify/blobs') : 0;
vystup.balik = FN.map(f => ({ f, ...uzaver(R + 'netlify/functions/' + f) }));
vystup.blobsBajty = blobsB;

/* ---------- C) cesty ---------- */
process.env.TAJEMSTVI_RELACE = 'testovaci-mereni-z0-jen-lokalne';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'NETLIFY', 'PROSTREDI']) delete process.env[k];
globalThis.fetch = async (u) => { throw new Error('síť je při měření zakázaná: ' + u); };
const pamet = new Map(); const ops = { cti: 0, zapis: 0, seznam: 0, smaz: 0, bajtyZapis: 0 };
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { ops.cti++; return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { ops.zapis++; const s = JSON.stringify(v); ops.bajtyZapis += s.length; pamet.set(nazev + '/' + k, s); },
  async seznam(prefix) { ops.seznam++; return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { ops.smaz++; pamet.delete(nazev + '/' + k); },
});
const F = async n => (await import(R + 'netlify/functions/' + n + '.mjs')).default;
const prihlaseni = await F('prihlaseni'), program = await F('program'), zakazky = await F('zakazky'),
  uzivatele = await F('uzivatele'), funkce = await F('funkce');
const pdN = await F('pd_nanecisto');
const { jadro } = await import(R + 'netlify/lib/jadro.mjs');
const { JEKLY } = await jadro();
const require = createRequire(R + 'netlify/x.mjs');
for (const f of ['plan_plateb.js', 'nabidka_proj.js', 'pd_nanecisto.js']) Object.assign(globalThis, require(R + 'src/' + f));   // jako netlify/test_pd_nanecisto.mjs
const zk = require(R + 'src/zakazka.js'); const ZC = require(R + 'src/zkusebni_cenik.js'); const G = globalThis;
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = (fn, url, cookie) => fn(new Request(url, { headers: cookie ? { cookie } : {} }));
async function prihlas(e, h) { const r = await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h }); return (r.headers.get('set-cookie') || '').split(';')[0]; }
const cA = await prihlas('spravce@priklad.cz', 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()), cenikProj: ZC.zkusebniCenikProj(), poznamka: 'Z0' }, cA);
await post(funkce, 'http://x/api/funkce', { viceSachet: true, viceZakazniku: true }, cA);
await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'obch.z0@priklad.cz', jmeno: 'Obch Z0', role: 'Obchodník', heslo: 'Heslo12345x' }, cA);
const cO = await prihlas('obch.z0@priklad.cz', 'Heslo12345x');

let n = 7700;
function nova(velka) {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - ' + (n++) + ' - TEST'; z.nazevAkce = 'TEST Z0'; z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.ock.fixes = true;
  v.data.cenik = Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky()); v.data.proj.cenik = ZC.zkusebniCenikProj();
  if (velka) {
    v.data.ock.dalsi = [2, 3, 4].map(i => ({ id: 's' + i, nazev: 'Výtah ' + i, ks: i === 4 ? 2 : 1,
      zadani: Object.assign(JSON.parse(JSON.stringify(v.data.ock.zadani)), { zdvih: 6 + i * 3, nastupiste: 2 + i }) }));
    for (const [o, ico] of [['TEST – DRUHÝ ODBĚRATEL s.r.o.', ''], ['TEST – TŘETÍ ODBĚRATEL s.r.o.', '']]) {
      const r = G.vzPridej(z, { objednatel: o, adresaObjednatele: 'Zkušební 1, Testov', ico, dic: '', kontakt: '' }, { kdo: 'Obch Z0', kdy: new Date().toISOString() });
      if (!r.ok) throw new Error('vzPridej ' + JSON.stringify(r));
    }
  }
  return z;
}
const zamkni = (z, v) => G.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), kdo: 'Z0',
  cislo: G.variantaCislo(z, v), vysledek: G.zamekVysledekSpocti(v, JEKLY, 'z0'), snimek: G.zamekSnimekSpocti(v) });
async function mer(nazev, fn) {
  const casy = []; let o = null;
  for (let i = 0; i < N; i++) {
    const kontext = await (fn.priprav ? fn.priprav() : null);
    const pred = { ...ops }; const t = performance.now(); await fn(kontext); casy.push(performance.now() - t);
    o = Object.fromEntries(Object.keys(ops).map(k => [k, ops[k] - pred[k]]));
  }
  return { nazev, med: med(casy), p90: p90(casy), ops: o };
}
const cesty = [];
for (const velka of [false, true]) {
  const druh = velka ? '4 šachty × 3 zákazníci' : 'typická (1 šachta)';
  const ulozNova = async () => { const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: nova(velka) }, cO); if (r.status !== 200) throw new Error('uložení ' + r.status + ' ' + JSON.stringify(await r.json())); return r.json(); };
  const a = async () => { const u = await ulozNova(); const g = (await (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(u.soubor), cO)).json()).zakazka; return { u, g }; };
  const zmena = async ({ g }) => { const z = zk.importZakazka(JSON.parse(JSON.stringify(g))); z.nazevAkce += ' změna'; const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cO); if (r.status !== 200) throw new Error('změna ' + r.status); };
  zmena.priprav = a;
  const tisk = async ({ g }) => { const z = zk.importZakazka(JSON.parse(JSON.stringify(g))); zamkni(z, z.varianty[0]); const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: g.uloRazitko }, cO); if (r.status !== 200) throw new Error('tisk ' + r.status + ' ' + JSON.stringify(await r.json())); };
  tisk.priprav = a;
  const nacti = async ({ u }) => { const r = await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(u.soubor), cO); await r.json(); };
  nacti.priprav = a;
  const seznam = async () => { const r = await get(zakazky, 'http://x/api/zakazky', cO); await r.json(); };
  const pd = async (z) => { const p = G.pdnPodklad(z, JEKLY); const r = await post(pdN, 'http://x/api/pd/nanecisto', { strany: p.strany, zdroje: p.zdroje }, cO); await r.json(); };
  pd.priprav = () => nova(velka);
  cesty.push({ druh, kroky: [await mer('uložení nové zakázky', ulozNova), await mer('uložení změny (razítko)', zmena),
    await mer('uložení s tiskovým zámkem', tisk), await mer('načtení zakázky', nacti), await mer('suchý běh Pipedrive (náhled)', pd)] });
  cesty[cesty.length - 1].kroky.push(await mer(`seznam zakázek (${[...pamet.keys()].filter(k => k.startsWith('zakazky/z/')).length} v úložišti)`, seznam));
}
cesty.unshift({ druh: 'relace', kroky: [await mer('přihlášení (scrypt/hash hesla)', () => prihlas('obch.z0@priklad.cz', 'Heslo12345x'))] });
vystup.cesty = cesty;

if (process.argv.includes('--json')) { console.log(JSON.stringify(vystup, null, 1)); process.exit(0); }
console.log('A) Studený start (import modulu v novém procesu, medián 3 běhů, ms):');
for (const s of [...studeny].sort((a, b) => b.ms - a.ms).slice(0, 12)) console.log(`   ${s.f.padEnd(28)} ${f1(s.ms).padStart(7)}`);
console.log(`   … medián všech ${studeny.length} funkcí ${f1(med(studeny.map(s => s.ms)))} ms; načtení jádra (jadro_moduly.cjs) ${f1(jadroMs)} ms navíc při 1. volání`);
console.log('\nB) Balík funkce (uzávěr místních importů, kB bez minifikace):');
for (const b of [...vystup.balik].sort((a, b) => b.bajty - a.bajty).slice(0, 8)) console.log(`   ${b.f.padEnd(28)} ${String(b.soubory).padStart(4)} souborů ${(b.bajty / 1e3).toFixed(0).padStart(6)} kB${b.blobs ? ' + @netlify/blobs' : ''}`);
console.log(`   @netlify/blobs v node_modules: ${(blobsB / 1e3).toFixed(0)} kB`);
console.log(`\nC) Cesty v paměťovém úložišti (N=${N}, ms medián / p90; operace s úložištěm na 1 volání):`);
for (const c of cesty) { console.log('  ' + c.druh); for (const k of c.kroky) console.log(`   ${k.nazev.padEnd(40)} ${f1(k.med).padStart(7)} / ${f1(k.p90).padStart(7)}   čtení ${k.ops.cti}, zápis ${k.ops.zapis}, seznam ${k.ops.seznam}, zapsáno ${(k.ops.bajtyZapis / 1e3).toFixed(0)} kB`); }
