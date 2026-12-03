/* RYCHLÁ #862 (J. V. 3. 12. 2026, na žádost obchodu — tištěné dokumenty se
 * standardně už neposkytují): věta pod cenou studie v nabídce PROJ
 *   „Zhotovitel předá objednateli dílo v počtu 2 paré tištěné dokumentace včetně
 *    elektronické podoby v PDF.“
 * → „Zhotovitel předá objednateli dílo v elektronické podobě ve formátu PDF.
 *    Tištěnou dokumentaci dodá na vyžádání objednatele.“
 * Nová (neodeslaná) nabídka a odeslaná po #862 (značka predaniPdfTisk ve snímku
 * podmínek PROJ) tisknou nové znění, v EN/DE/FR přeložené slovníkem. Nabídka
 * odeslaná dřív se dotiskne, jak odešla (stará věta česky, i v EN/DE/FR).
 * Pojistka: před #862 nese nová nabídka CZ i EN/DE/FR „2 paré“, slovník nové
 * heslo nezná a snímek značku nemá → sada padá.
 * Smyšlené údaje, zkušební ceník. Spuštění: node src/test_862_predani_pdf.js */
const fs = require('fs');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
const PR = nacti('./preklad.js');
nacti('./docxgen.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./techspec.js');
nacti('./sleva.js');
nacti('./zaokrouhleni.js');
nacti('./firma.js');
nacti('./plan_plateb.js');
const PD = nacti('./podminky.js');
const NP = nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');
nacti('./vice_zakazniku.js');
global.NAST = { firma: global.firmaDefault() };

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };

const NOVA = 'Zhotovitel předá objednateli dílo v elektronické podobě ve formátu PDF. Tištěnou dokumentaci dodá na vyžádání objednatele.';
const STARA = 'Zhotovitel předá objednateli dílo v počtu 2 paré tištěné dokumentace včetně elektronické podoby v PDF.';
const STARY_KLIC = 'Zhotovitel předá objednavateli dílo v počtu 2 paré tištěné dokumentace včetně elektronické podoby v pdf';
const predaniPdf = typeof NP.nabidkaProjPredaniPdf === 'function' ? NP.nabidkaProjPredaniPdf : () => undefined;
const JAZYKY = [['en', 0], ['de', 1], ['fr', 2]];
const PAPIR = /2 paré|2 printed|2 gedruckten|2 exemplaires/;

console.log('===== #862 slovník =====');
const heslo = PR.PREKLAD[NOVA];
test('slovník zná nové znění (EN/DE/FR)', Array.isArray(heslo) && heslo.length === 3 && heslo.every(x => typeof x === 'string' && x.trim()), heslo);
for (const [L, i] of JAZYKY) {
  test('tr ' + L + ' = heslo, bez „2 výtisků“', PR.tr(NOVA, L) === (heslo || [])[i] && !PAPIR.test(PR.tr(NOVA, L)) && /PDF/.test(PR.tr(NOVA, L)), PR.tr(NOVA, L));
}
test('staré heslo šablony („2 paré“) zůstává pro starou šablonu a dotisk', Object.prototype.hasOwnProperty.call(PR.PREKLAD, STARY_KLIC));
test('podminkySnimek nese značku predaniPdfTisk', PD.podminkySnimek(global.NAST.firma, ['nabidkaProj']).predaniPdfTisk === 1);

const zakazka = () => {
  const z = zk.novaZakazka();
  z.cislo = '2026 - OPR - OVP - 8620'; z.nazevAkce = 'TEST #862';
  const v = z.varianty[0];
  v.data.proj.cenik = ZC.zkusebniCenikProj(); v.data.proj.cenik.kurzEurKc = 25;
  v.data.proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = ['studie', 'projednani'].indexOf(s.key) < 0; }));
  return { z, v };
};
const pozn = (d) => d.bloky.filter(b => b.typ === 'pozn').reduce((a, b) => a.concat(b.radky), []);
const zamkni = (v, znacka) => {
  ZM.zamkniVariantu(v, { typ: 'nabidkaProjTisk', kdy: '2026-12-03T10:00:00.000Z', cislo: 'x',
    vysledek: ZM.zamekVysledekSpocti(v, JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8')), 'test') });
  v.data.kryciProj = v.data.kryciProj || {};
  v.data.kryciProj.zmrazenoPodminky = PD.podminkySnimek(global.NAST.firma, ['nabidkaProj']);
  if (!znacka) delete v.data.kryciProj.zmrazenoPodminky.predaniPdfTisk;   // odeslaná před #862
};

console.log('===== #862 nová (neodeslaná) nabídka PROJ =====');
{
  const { z, v } = zakazka();
  const cz = pozn(NP.nabidkaProjData(z, v, 'cz'));
  test('CZ: nové znění pod cenou studie', cz.includes(NOVA), cz);
  test('CZ: bez „2 paré“', !cz.some(t => PAPIR.test(t)), cz);
  for (const [L, i] of JAZYKY) {
    const t = pozn(NP.nabidkaProjData(z, v, L));
    test(L.toUpperCase() + ': nové znění přeložené', t.includes((heslo || [])[i]), t);
    test(L.toUpperCase() + ': bez „2 paré“ / 2 výtisků a bez české věty', !t.some(x => PAPIR.test(x)) && !t.includes(NOVA), t);
  }
  /* věta je obecná (ne jen se studií) — tiskne se i s jinou sekcí, jako dosud */
  test('nabidkaProjPredaniPdf: rozpracovaná = nové znění', predaniPdf(v) === true && predaniPdf(null) === true);
}

console.log('===== #862 dotisk odeslané nabídky =====');
{
  const { z, v } = zakazka();
  zamkni(v, false);
  test('odeslaná PŘED #862 (bez značky): nabidkaProjPredaniPdf = false', predaniPdf(v) === false);
  for (const L of ['cz', 'en', 'de', 'fr']) {
    const t = pozn(NP.nabidkaProjData(z, v, L));
    test('odeslaná před #862 ' + L.toUpperCase() + ': stará věta beze změny (česky)', t.includes(STARA) && !t.some(x => /formátu PDF|PDF format|PDF-Format|format PDF/.test(x)), t);
  }
}
{
  const { z, v } = zakazka();
  zamkni(v, true);
  test('odeslaná PO #862 (predaniPdfTisk): nabidkaProjPredaniPdf = true', predaniPdf(v) === true);
  test('odeslaná po #862 CZ: nové znění', pozn(NP.nabidkaProjData(z, v, 'cz')).includes(NOVA));
  const en = pozn(NP.nabidkaProjData(z, v, 'en'));
  test('odeslaná po #862 EN: nové znění přeložené', en.includes((heslo || [])[0]) && !en.some(x => PAPIR.test(x)), en);
}
{
  /* poškozený / cizí snímek: značka jiná než 1 → dotisk jako před #862 */
  const { z, v } = zakazka();
  zamkni(v, true);
  v.data.kryciProj.zmrazenoPodminky.predaniPdfTisk = '1';
  test('značka jiná než číslo 1 → stará věta', pozn(NP.nabidkaProjData(z, v, 'cz')).includes(STARA));
}

console.log('===== #862 zdroj: žádné jiné „2 paré“ v nabídce PROJ =====');
{
  const src = fs.readFileSync(__dirname + '/nabidka_proj.js', 'utf8');
  test('„2 paré“ v nabidka_proj.js jen v NABIDKA_PROJ_PREDANI.stare', (src.match(/2 paré/g) || []).length === 1
    && (NP.NABIDKA_PROJ_PREDANI || {}).stare === STARA && (NP.NABIDKA_PROJ_PREDANI || {}).nove === NOVA);
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
