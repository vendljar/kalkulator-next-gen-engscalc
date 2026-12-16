/* #902 PZ1 (J. V. 9. a 16. 12. 2026) — Popis záměru nabídky OCK v jednom poli.
 *
 * Tři odstavce, které nabídka OCK tiskla pod záměrem investora (pevný „Naše nabídka
 * obsahuje… MONTOVANÉ…“ ze šablony CN v20, věta „Opláštění šachty: …“ ze specifikace
 * a pevný „Nabídka se skládá…“), jsou předvyplněné v poli Popis záměru OCK
 * a obchodník je smí upravit. Karty J. V. 16. 12.: OCK vlastní pole (PROJ beze
 * změny), po ruční úpravě a změně opláštění jen upozornit, modré věty jako dnes.
 * Hlídá:
 *   - neupravené pole = týž Word (CZ/EN/DE/FR) i online náhled jako dřív;
 *   - ruční text: pořadí a styl odstavců, pevné odstavce šablony jen jednou;
 *   - neupravený text sleduje opláštění, ruční ne (jen upozornění, tlačítko doplní);
 *   - PROJ dál tiskne ZAK.popisZameru; ceny beze změny;
 *   - zamčení zmrazí text i značku pz1Tisk, pole je pak zmrazené; odeslaná před PZ1
 *     (bez značky) se dotiskne postaru;
 *   - cizí jazyk: výchozí odstavce přeložené, ručně upravený odstavec ohlášený.
 * Pojistka: před změnou chybí nabidkaPopisOck / docxPopisOck a nabidkaData nedává
 * popisOck — sada selže.
 * Spuštění: node src/test_902_pz1_popis.js */
'use strict';
const path = require('path');
const fs = require('fs');
const ZV = require('../nastroje/zlata_vs.js');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + (info === undefined ? '' : JSON.stringify(info).slice(-1500))); } };
const kop = x => JSON.parse(JSON.stringify(x));

ZV.pevneHodiny();
for (const f of ZV.CORE.concat(['rucni_polozky.js', 'nahled_word.js', 'nabidka_proj.js'])) {
  const p = path.join(__dirname, f);
  if (!fs.existsSync(p)) continue;
  const m = require(p);
  if (m && typeof m === 'object') Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; });
}
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
if (!global.NAST) global.NAST = {};
if (!global.NAST.firma && typeof firmaDefault === 'function') global.NAST.firma = firmaDefault();
const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'jekly.json'), 'utf8'));

const API = ['nabidkaPopisOck', 'nabidkaPz1Tisk', 'nabidkaPopisOckOdstavce', 'nabidkaPopisOckSOplVetou', 'nabidkaPopisOckVychoziVarianty', 'docxPopisOck'];
test('pojistka: API PZ1 existuje (' + API.join(', ') + ')', API.every(k => typeof global[k] === 'function'), API.filter(k => typeof global[k] !== 'function'));
if (API.some(k => typeof global[k] !== 'function')) { console.log('\n' + ok + ' OK, ' + fail + ' FAIL'); process.exit(1); }

const OPL_VYCHOZI = 'Opláštění šachty: izolační dvojsklo v kombinaci s vrstveným bezpečnostním sklem VSG.';
function zakazka(o) {
  o = o || {};
  const zak = novaZakazka();
  zak.cislo = '2026-OPR-CN-9902'; zak.nazevAkce = 'PZ1 popis záměru'; zak.objednatel = 'Zkušební s.r.o.';
  if (o.popisProj) zak.popisZameru = o.popisProj;
  ZV.pevneDatum(zak);
  const v = zak.varianty[0];
  v.data.cenik = Object.assign(ZC.zkusebniCenik(), { kurzEurKc: 25 });
  Object.assign(v.data.ock.zadani, { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1, nastupiste: 4, typSachty: 'exteriérová' });
  if (!v.data.kryci || typeof v.data.kryci !== 'object') v.data.kryci = { hodnoty: {} };
  if (!v.data.kryci.hodnoty) v.data.kryci.hodnoty = {};
  if (o.rucni) v.data.kryci.hodnoty.popisZameruOck = o.rucni;
  if (o.ts) v.data.techspec = Object.assign({ hodnoty: {}, extra: [] }, v.data.techspec || {}, { hodnoty: Object.assign({}, (v.data.techspec || {}).hodnoty, o.ts) });
  return { zak, v };
}
function odesli(zak, pz1) {
  const z = kop(zak); const v = z.varianty[0];
  kryciZmrazPodminky(z, v, J);
  if (!pz1) { delete v.data.kryci.zmrazenoPodminky.pz1Tisk; delete v.data.kryci.zmrazenoPopisOck; }
  v.zamek = { zamceno: true, kdy: '2026-12-16T10:00:00.000Z', kdo: 'test@priklad.cz', cislo: z.cislo,
    vysledek: kop(zamekVysledekSpocti(v, J, 'test')), snimek: zamekSnimekSpocti(v) };
  return { z, v };
}

/* ---------- syntetická šablona: výřez CN v20 (buňka s odstavci popisu jako v šabloně) ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const PPR = '<w:pPr><w:pStyle w:val="Bezmezer"/><w:spacing w:before="120"/><w:jc w:val="both"/></w:pPr>';
const MODRA = '<w:rPr><w:b/><w:bCs/><w:color w:val="2F5496"/><w:u w:val="single"/></w:rPr>';
const run = (t, rpr) => '<w:r>' + (rpr || '') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>';
const par = (...runs) => '<w:p>' + PPR + runs.join('') + '</w:p>';
function sablonaXml() {
  const nase = par(run('Naše nabídka obsahuje', MODRA), run(' výrobu, dodání a stavbu '), run('MONTOVANÉ', '<w:rPr><w:b/></w:rPr>'),
    run(' ocelové konstrukce výtahové šachty včetně jejího opláštění. Specifikace provedení nabízené šachty je v technické části této nabídky.'));
  const opl = par(run('{{', MODRA), run('OPLASTENI_VETA', MODRA), run('}}', MODRA));
  const skladba = par(run('Nabídka se skládá z '), run('Technické', '<w:rPr><w:b/><w:color w:val="2F5496"/></w:rPr>'), run(' a '),
    run('Obchodní', '<w:rPr><w:b/><w:color w:val="2F5496"/></w:rPr>'),
    run(' části. Objednatelem odsouhlasená Technická část bude použita jako příloha smlouvy o dílo nebo závazné objednávky.'));
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    + par(run('{{CISLO_NABIDKY}}')) + par(run('Popis záměru:'))
    + '<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/></w:tblGrid><w:tr><w:tc><w:tcPr/>'
    + par(run('{{POPIS_ZAMERU_OCK}}')) + nase + opl + skladba + par(run('Pohled na objekt z ulice:'))
    + '</w:tc></w:tr></w:tbl>' + par(run('A. TECHNICKÁ ČÁST NABÍDKY:')) + '<w:sectPr/></w:body></w:document>';
}
async function word(d, L, sPopisem) {
  let buf = await docxSestavBlob(sablonaXml()).arrayBuffer();
  if (L !== 'cz') buf = await (await docxPrelozSablonu(buf, L, {})).arrayBuffer();
  const blob = await docxVyplnSablonu(buf, d.placeholders, d.priplatky, {}, { radkyNavic: d.tsRadkyNavic,
    popisOck: sPopisem && d.popisOck ? { odstavce: d.popisOck.odstavce, sablona: d.popisOck.sablona } : null });
  const pol = await zipPrecti(new Uint8Array(await blob.arrayBuffer()));
  return new TextDecoder().decode(pol.find(x => x.nazev === 'word/document.xml').data);
}
const odstavce = x => (x.match(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g) || [])
  .map(p => ({ t: (p.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).map(s => s.replace(/<[^>]+>/g, '')).join(''), modry: /2F5496/.test(p) }))
  .filter(o => o.t);
const usek = (x, od) => { const o = odstavce(x); const i = o.findIndex(q => q.t === 'Popis záměru:'); const k = o.findIndex(q => q.t === 'Pohled na objekt z ulice:'); return o.slice(i + 1, k); };
const CENY = ['CENA_PRED_SLEVOU', 'SLEVA_KC', 'CENA_BEZ_DPH', 'DPH_KC', 'CENA_S_DPH'];

(async () => {
  /* ---------- A) rozdělení na odstavce ---------- */
  test('A odstavce: prázdný řádek dělí, jednoduchý konec řádku zůstává v odstavci',
    JSON.stringify(nabidkaPopisOckOdstavce('a\n\n\n b \nc\r\n\r\n  \n\nd ')) === JSON.stringify(['a', ' b\nc', 'd']),
    nabidkaPopisOckOdstavce('a\n\n\n b \nc\r\n\r\n  \n\nd '));

  /* ---------- B) výchozí text ---------- */
  const a = zakazka({ popisProj: 'Záměrem investora je přístavba výtahu.' });
  const da = nabidkaData(a.zak, a.v, J, 'cz');
  const po = da.popisOck;
  test('B výchozí: nabidkaData dává popisOck se čtyřmi odstavci v pořadí záměr / Naše / Opláštění / Skladba',
    po && JSON.stringify(po.odstavce.map(x => x.text)) === JSON.stringify(['Záměrem investora je přístavba výtahu.', PZ1_NASE, OPL_VYCHOZI, PZ1_SKLADBA]),
    po && po.odstavce);
  test('B výchozí: modré jen „Naše nabídka…“ a „Opláštění…“, neupravené pevné odstavce označené pro šablonu',
    po && JSON.stringify(po.odstavce.map(x => [x.modry, x.sablona || ''])) === JSON.stringify([[false, ''], [true, 'nase'], [true, ''], [false, 'skladba']]),
    po && po.odstavce);
  test('B výchozí: není ruční, žádné upozornění, výchozí text = text pole',
    po && !po.rucne && po.varovani.length === 0 && po.textCz === po.vychoziCz && po.oplCz === OPL_VYCHOZI, po);
  test('B výchozí: první odstavec bez Popisu záměru PROJ = věta podle typu šachty',
    (nabidkaData(zakazka().zak, zakazka().v, J, 'cz').popisOck.odstavce[0].text === 'Přístavba výtahu v nové ocelové konstrukci výtahové šachty k fasádě objektu.'));

  /* ---------- C) Word: neupravené pole = týž dokument jako dřív ---------- */
  for (const L of ['cz', 'en', 'de', 'fr']) {
    const d = nabidkaData(a.zak, a.v, J, L);
    const stary = await word(d, L, false), novy = await word(d, L, true);
    test('C Word ' + L.toUpperCase() + ': neupravený Popis záměru = týž document.xml jako bez PZ1', stary === novy,
      [usek(stary), usek(novy)]);
  }

  /* ---------- D) Word: ruční text ---------- */
  const RUCNI = 'Záměrem investora je doplnit výtah ke dvorní fasádě.\n\n' + PZ1_NASE + '\n\nOpláštění šachty: čiré vrstvené bezpečnostní sklo VSG.\n\n'
    + 'Montáž proběhne za provozu budovy.\nDruhý řádek téhož odstavce.\n\n' + PZ1_SKLADBA;
  const b = zakazka({ popisProj: 'Text PROJ', rucni: RUCNI });
  const db = nabidkaData(b.zak, b.v, J, 'cz');
  const xb = await word(db, 'cz', true);
  const ub = usek(xb);
  test('D Word ruční: odstavce v pořadí pole, pevné odstavce šablony jen jednou',
    JSON.stringify(ub.map(q => q.t)) === JSON.stringify(['Záměrem investora je doplnit výtah ke dvorní fasádě.', PZ1_NASE,
      'Opláštění šachty: čiré vrstvené bezpečnostní sklo VSG.', 'Montáž proběhne za provozu budovy.Druhý řádek téhož odstavce.',
      PZ1_SKLADBA.replace('z Technické', 'z Technické')]), ub);
  test('D Word ruční: modré „Naše…“ a „Opláštění…“, vlastní odstavce černé (styl odstavce šablony)',
    JSON.stringify(ub.map(q => q.modry)) === JSON.stringify([false, true, true, false, true]), ub);
  test('D Word ruční: zalomení řádku uvnitř odstavce = <w:br/>, žádný symbol {{…}} nezůstal',
    /Montáž proběhne za provozu budovy\.<\/w:t><w:br\/>|Montáž proběhne za provozu budovy\.(<[^>]+>)*<w:br\/>/.test(xb) && !/\{\{/.test(xb));
  test('D Word ruční: odstavec „Pohled na objekt z ulice:“ a další obsah beze změny',
    /Pohled na objekt z ulice:/.test(xb) && /A\. TECHNICKÁ ČÁST NABÍDKY:/.test(xb));

  /* ---------- E) změna opláštění ---------- */
  const TS_CIRE = { materialOplasteni: 'čiré vrstvené bezpečnostní sklo VSG' };
  const e1 = zakazka({ ts: TS_CIRE });
  const de1 = nabidkaData(e1.zak, e1.v, J, 'cz').popisOck;
  test('E neupravené pole sleduje specifikaci (nová věta o opláštění, bez upozornění)',
    de1.odstavce[2].text === 'Opláštění šachty: čiré vrstvené bezpečnostní sklo VSG.' && de1.varovani.length === 0, de1.odstavce);
  const e2 = zakazka({ rucni: RUCNI.replace('čiré vrstvené bezpečnostní sklo VSG', 'izolační dvojsklo v kombinaci s vrstveným bezpečnostním sklem VSG') });
  e2.v.data.techspec = Object.assign({ hodnoty: {}, extra: [] }, e2.v.data.techspec || {}, { hodnoty: Object.assign({}, (e2.v.data.techspec || {}).hodnoty, TS_CIRE) });
  const de2 = nabidkaData(e2.zak, e2.v, J, 'cz').popisOck;
  test('E ruční text se po změně opláštění nepřepíše a hlásí nesoulad s novým zněním',
    de2.rucne && de2.odstavce[2].text === OPL_VYCHOZI && de2.varovani.length === 1
      && de2.varovani[0].indexOf('Opláštění šachty: čiré vrstvené bezpečnostní sklo VSG.') >= 0, de2);
  const opraveno = nabidkaPopisOckSOplVetou(e2.v.data.kryci.hodnoty.popisZameruOck, de2.oplCz);
  e2.v.data.kryci.hodnoty.popisZameruOck = opraveno;
  const de3 = nabidkaData(e2.zak, e2.v, J, 'cz').popisOck;
  test('E „Doplnit větu o opláštění ze specifikace“ nahradí jen tu větu, ostatní text zůstane',
    de3.varovani.length === 0 && de3.odstavce.length === 5 && de3.odstavce[2].text === 'Opláštění šachty: čiré vrstvené bezpečnostní sklo VSG.'
      && de3.odstavce[3].text.indexOf('Montáž proběhne') === 0, de3.odstavce);
  test('E text bez věty o opláštění: doplní ji za „Naše nabídka…“; bez opláštění ve specifikaci ji smaže',
    nabidkaPopisOckSOplVetou('A\n\n' + PZ1_NASE + '\n\nB', 'Opláštění šachty: X.') === 'A\n\n' + PZ1_NASE + '\n\nOpláštění šachty: X.\n\nB'
      && nabidkaPopisOckSOplVetou('A\n\nOpláštění šachty: Y.\n\nB', '') === 'A\n\nB');
  const e4 = zakazka({ rucni: 'Jen vlastní text bez opláštění.' });
  test('E ruční text bez věty o opláštění = žádné upozornění (obchodník ji vypustil záměrně)',
    nabidkaData(e4.zak, e4.v, J, 'cz').popisOck.varovani.length === 0);

  /* ---------- F) PROJ a ceny ---------- */
  const dp = nabidkaProjData(b.zak, b.v, 'cz');
  test('F nabídka PROJ tiskne svůj Popis záměru (ZAK.popisZameru), ne pole OCK',
    dp.placeholders.POPIS_ZAMERU === 'Text PROJ', dp.placeholders.POPIS_ZAMERU);
  const c0 = zakazka({ popisProj: 'Text PROJ' });
  const dc0 = nabidkaData(c0.zak, c0.v, J, 'cz');
  test('F ceny nabídky OCK s ručním Popisem záměru beze změny', CENY.every(k => dc0.placeholders[k] === db.placeholders[k]),
    CENY.map(k => [k, dc0.placeholders[k], db.placeholders[k]]));

  /* ---------- G) zamčení ---------- */
  const g = odesli(a.zak, true);
  test('G zamčení: snímek podmínek nese značku pz1Tisk a zmrazený výchozí text',
    g.v.data.kryci.zmrazenoPodminky.pz1Tisk === 1 && g.v.data.kryci.zmrazenoPopisOck === po.textCz, g.v.data.kryci);
  g.z.popisZameru = 'Po odeslání změněný Popis záměru PROJ.';
  const dg = nabidkaData(g.z, g.v, J, 'cz').popisOck;
  test('G odeslaná nabídka: pozdější změna Popisu záměru PROJ dotisk OCK nezmění',
    dg && dg.odstavce[0].text === 'Záměrem investora je přístavba výtahu.' && dg.zmrazeny, dg);
  test('G odeslaná nabídka: pole Popis záměru OCK je zmrazené', zamekKryciPoleStav(g.v, 'kryci', 'popisZameruOck') === 'zmrazeno',
    zamekKryciPoleStav(g.v, 'kryci', 'popisZameruOck'));
  const gr = odesli(b.zak, true);
  test('G zamčení s ručním textem: ruční text zůstane, výchozí se nezmrazuje navíc',
    gr.v.data.kryci.zmrazenoPopisOck === undefined && nabidkaData(gr.z, gr.v, J, 'cz').popisOck.textCz === RUCNI);
  const h = odesli(a.zak, false);
  const dh = nabidkaData(h.z, h.v, J, 'cz');
  test('H odeslaná před PZ1 (bez značky): popisOck není, dotisk postaru', !dh.popisOck && !nabidkaPz1Tisk(h.v));
  const xh = await word(dh, 'cz', true), xh0 = await word(dh, 'cz', false);
  test('H odeslaná před PZ1: Word stejný jako bez PZ1', xh === xh0);

  /* ---------- I) online náhled ---------- */
  const blokPopis = d => nwBloky(d, 'cz', {}).find(x => x.typ === 'popis');
  const ia = blokPopis(da), ib = blokPopis(db);
  test('I online náhled neupravený: tytéž odstavce a styly jako dřív (záměr, modrá, modrá, černá)',
    JSON.stringify(ia.odstavce.map(x => [x.text, x.styl || ''])) === JSON.stringify([['Záměrem investora je přístavba výtahu.', ''],
      [PZ1_NASE, 'modry'], [OPL_VYCHOZI, 'modry'], [PZ1_SKLADBA, '']]), ia.odstavce);
  test('I online náhled ruční: odstavce z pole se styly', ib.odstavce.length === 5 && ib.odstavce[3].styl === undefined
    && ib.odstavce[2].styl === 'modry' && ib.odstavce[3].text.indexOf('Montáž proběhne') === 0, ib.odstavce);
  const e5 = zakazka({ rucni: RUCNI.replace('čiré vrstvené bezpečnostní sklo VSG', 'izolační dvojsklo v kombinaci s vrstveným bezpečnostním sklem VSG'), ts: TS_CIRE });
  const iv = nwVarovani(nabidkaData(e5.zak, e5.v, J, 'cz'), e5.zak, {});
  test('I pruh upozornění nad náhledem hlásí nesoulad opláštění', iv.some(t => /neodpovídá technické specifikaci/.test(t)), iv);

  /* ---------- J) cizí jazyk ---------- */
  const je = nabidkaData(b.zak, b.v, J, 'en').popisOck;
  test('J EN: výchozí pevné odstavce přeložené, upravená věta o opláštění přeložená po částech',
    je.odstavce[1].text === tr(PZ1_NASE, 'en') && /^Shaft cladding: /.test(je.odstavce[2].text) && je.odstavce[4].text === tr(PZ1_SKLADBA, 'en'), je.odstavce);
  test('J EN: ručně psaný odstavec zůstane, jak je, a nabídka to ohlásí',
    je.odstavce[0].text === 'Záměrem investora je doplnit výtah ke dvorní fasádě.' && je.varovani.some(t => /nepřeloží/.test(t)), je);
  test('J EN: ručně psaný nepřeložený odstavec je označený (rucni) pro obarvení v náhledu, přeložené ne (revize N3)',
    je.odstavce[0].rucni === true && !je.odstavce[1].rucni && !je.odstavce[2].rucni, je.odstavce);
  const n2 = nwVarovani(nabidkaData(zakazka().zak, zakazka().v, J, 'cz'), zakazka().zak, {});
  const n2r = nwVarovani(nabidkaData(e4.zak, e4.v, J, 'cz'), e4.zak, {});
  test('I pruh nad náhledem s polem OCK odkazuje na pole Popis záměru, ne na skryté pole; s ručním textem nic (revize N2)',
    n2.some(t => /dopsat v poli Popis záměru/.test(t)) && !n2.some(t => /Popis záměru není vyplněný/.test(t)) && !n2r.some(t => /Popis záměru/.test(t)), [n2, n2r]);
  test('J CZ: upozornění na překlad se v české nabídce neukazuje', !db.popisOck.varovani.some(t => /nepřeloží/.test(t)));

  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
