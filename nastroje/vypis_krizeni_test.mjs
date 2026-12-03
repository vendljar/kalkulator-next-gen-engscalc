/* ============================================================
 * VÝPIS KŘÍŽENÍ PRAVIDLA TEST (KLP3 D1, dorevize FABLE 3, koordinace 3. 12. 2026)
 *
 * Jednorázový výpis pro J. V.: které UŽ NAVÁZANÉ dvojice kalkulace × deal
 * odporují pravidlu TEST (deal TEST ↔ kalkulace TEST-…, ostrý deal ↔ ostrá
 * kalkulace jen na ostrém webu; testovací web jen deal TEST). Dvojice navázané
 * před KLP2 (a deal přejmenovaný po navázání) server od KLP3 do dealu nezapíše —
 * výpis ukáže, kterých se to týká.
 *
 * JEN ČTENÍ: z Pipedrive jen GET /api/v2/deals/<id> (netlify/lib/pipedrive.mjs,
 * jeden pokus na deal), zakázky z místních souborů. Nic nezapisuje.
 * Výstup bez názvů dealů, firem, osob a cen: soubor, číslo dealu, druh
 * kalkulace, druh dealu.
 *
 * Použití (spouští J. V. nad exportem zakázek z webu, kde má přístup):
 *   PIPEDRIVE_TOKEN=… PIPEDRIVE_DOMENA=… node nastroje/vypis_krizeni_test.mjs \
 *       --web ostry|test --zakazky <adresář *.json | soubor .json>
 *   (--simulator = smyšlený Pipedrive, jen na zkoušku)
 * Soubor .json: objekt { "<soubor>": zakázka } nebo pole zakázek (soubor = číslo).
 * Kód: 0 = žádné křížení, 1 = křížení nalezeno, 2 = chybné použití / chyba čtení.
 * Test: netlify/test_klp3_vypis_krizeni.mjs.
 * ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* Jádro výpisu (bez sítě): `zakazky` = [{ soubor, zak }], `ctiDeal(id)` → { title } | null (404)
 * nebo hodí chybu. → { radky, kriz, chyby } — radky jen se zakázkami s dealem. */
export async function vypisKrizeni(zakazky, ctiDeal, { testWeb = false } = {}, G = globalThis) {
  const radky = [];
  let kriz = 0, chyby = 0;
  for (const { soubor, zak } of zakazky) {
    const deal = typeof G.ctrlPdDealIdNorm === 'function' ? G.ctrlPdDealIdNorm(zak && zak.pdDealId) : String((zak && zak.pdDealId) || '');
    if (!deal) continue;
    const cisla = [zak.cislo, zak.projHlavicka && zak.projHlavicka.cislo].filter((c) => typeof c === 'string' && c.trim());
    const druhKalk = cisla.some((c) => G.cdCisloTest(c)) ? 'TEST' : 'ostrá';
    let druhDealu, veta = '';
    try {
      const d = await ctiDeal(deal);
      druhDealu = d ? (G.cdDealTest(d.title) ? 'TEST' : 'ostrý') : 'nenalezen';
      veta = G.cdParTestText(d ? String(d.title || '') : '', zak, testWeb);
    } catch (e) {
      druhDealu = 'chyba čtení'; chyby++;
    }
    if (veta) kriz++;
    radky.push({ soubor, deal, kalkulace: druhKalk, dealDruh: druhDealu, krizeni: !!veta });
  }
  return { radky, kriz, chyby };
}

function nactiZakazky(cesta) {
  const st = fs.statSync(cesta);
  if (st.isDirectory())
    return fs.readdirSync(cesta).filter((f) => f.endsWith('.json')).sort()
      .map((f) => ({ soubor: f, zak: JSON.parse(fs.readFileSync(path.join(cesta, f), 'utf8')) }));
  const x = JSON.parse(fs.readFileSync(cesta, 'utf8'));
  if (Array.isArray(x)) return x.map((zak, i) => ({ soubor: String((zak && zak.cislo) || ('#' + i)), zak }));
  return Object.keys(x).sort().map((k) => ({ soubor: k, zak: x[k] }));
}

async function hlavni(argv) {
  let web = '', cesta = '', sim = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--web') web = argv[++i] || '';
    else if (argv[i] === '--zakazky') cesta = argv[++i] || '';
    else if (argv[i] === '--simulator') sim = true;
    else { console.error('Neznámá volba: ' + argv[i]); return 2; }
  }
  if (!['ostry', 'test'].includes(web) || !cesta) {
    console.error('Použití: node nastroje/vypis_krizeni_test.mjs --web ostry|test --zakazky <adresář | soubor.json> [--simulator]');
    return 2;
  }
  if (sim) process.env.PIPEDRIVE_SIMULATOR = '1';
  let zakazky;
  try { zakazky = nactiZakazky(cesta); } catch (e) { console.error('Zakázky nejdou načíst: ' + e.message); return 2; }
  const { jadro } = await import('../netlify/lib/jadro.mjs');
  await jadro();
  const PD = await import('../netlify/lib/pipedrive.mjs');
  if (!PD.pdNastaveno()) { console.error('Pipedrive není nastavený (PIPEDRIVE_TOKEN a PIPEDRIVE_DOMENA, nebo --simulator).'); return 2; }
  const ctiDeal = async (id) => {
    try { return await PD.pdZavolej('/api/v2/deals/' + Number(id), { pokusu: 1, casLimitMs: 8000 }); }
    catch (e) { if (e instanceof PD.PdChyba && e.stav === 404) return null; throw e; }
  };
  const v = await vypisKrizeni(zakazky, ctiDeal, { testWeb: web === 'test' });
  console.log('VÝPIS KŘÍŽENÍ PRAVIDLA TEST — web ' + web + ', zakázek s dealem ' + v.radky.length + ' (jen čtení)');
  console.log('soubor | deal | kalkulace | deal | křížení');
  for (const r of v.radky) console.log([r.soubor, r.deal, r.kalkulace, r.dealDruh, r.krizeni ? 'KŘÍŽENÍ' : 'ok'].join(' | '));
  console.log('Křížení: ' + v.kriz + (v.chyby ? ', deal se nepodařilo přečíst: ' + v.chyby : ''));
  return v.chyby ? 2 : (v.kriz ? 1 : 0);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  hlavni(process.argv.slice(2)).then((k) => process.exit(k), (e) => { console.error(e && e.stack || e); process.exit(2); });
