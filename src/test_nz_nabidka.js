/* NZ #869 (rozhodnutí J. V. 3. 12. 2026, podnět nabídka OCK 2026-OPR-CN-0457
 * z 2. 12.) — RUČNÍ POLOŽKY V CENOVÉ NABÍDCE A KAPITOLA VI. ZÁRUKA.
 *
 *  A) bod 1 — ruční položka je v ceně řádku VÝTAHOVÁ ŠACHTA a samostatně se
 *     nezobrazí (Word: žádný klon ceny, online: žádný řádek); s volbou
 *     „zobrazit v nabídce samostatně s cenou" jako dosud (rozpis RP). Celková
 *     cena, sleva, DPH a zaokrouhlení beze změny na haléř (CZ i EN v eurech,
 *     se slevou, s můstky — položka Můstků zůstane v řádku MŮSTKY). Krycí list
 *     a smlouva o dílo ukazují ruční položky s cenou dál (beze změny).
 *     Víc šachet: cena po šachtách beze změny.
 *  B) bod 2 — „zapsat do řádku specifikace": text „množství jednotka,
 *     dodatek" v řádku (Word symbol, online řádek), vlastní řádek nevznikne,
 *     text je v dokumentu PRÁVĚ JEDNOU; předvyplněný řádek „…; text"; řádek
 *     s RUČNÍM textem má přednost (text položky ani vlastní řádek ne);
 *     šablona bez symbolu řádku → vlastní řádek; EN překlad; víc šachet
 *     u své šachty. Bez volby právě jeden vlastní řádek.
 *  C) bod 3 — kapitola VI. ZÁRUKA: online (oba tisky) CZ i EN, Předání díla
 *     VII.; Word šablona v20 (NAB_ZARUKA_KAP, NAB_CISLO_PREDANI) kapitola,
 *     v19 (NAB_ZARUKA) samostatný řádek jako dosud, v18 záruka v kapitole V.;
 *     prázdná záruka → kapitola zmizí, Předání díla VI.
 *  D) bod 4 — dotisk odeslané nabídky bez značky nzTisk beze změny (rozpis RP,
 *     vlastní řádek, záruka v kapitole V. online); se značkou tvar NZ;
 *     podminkySnimek značku zapíše.
 * Pojistka: na d606676 (před NZ) sada selže (rpRozdelDoRadku, nzTisk,
 * nabidkaZarukaKapText neexistují; rozpis ceny ukazuje každou ruční položku)
 * — viz zpráva commitu.
 * Spuštění: node src/test_nz_nabidka.js */
'use strict';
const path = require('path');
const fs = require('fs');
const ZV = require('../nastroje/zlata_vs.js');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + (info === undefined ? '' : JSON.stringify(info).slice(-1500))); } };
const kop = x => JSON.parse(JSON.stringify(x));

ZV.pevneHodiny();
for (const f of ZV.CORE.concat(['rucni_polozky.js', 'nahled_word.js'])) {
  const p = path.join(__dirname, f);
  if (!fs.existsSync(p)) continue;
  const m = require(p);
  if (m && typeof m === 'object') Object.assign(global, m);
}
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
if (!global.NAST) global.NAST = {};
if (!global.NAST.firma && typeof firmaDefault === 'function') global.NAST.firma = firmaDefault();
const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'jekly.json'), 'utf8'));
const NZ_API = ['rpRozdelDoRadku', 'rpHodnotaRadku', 'nabidkaNzTisk', 'nabidkaZarukaKapText'];
test('API NZ existuje (' + NZ_API.join(', ') + ')', NZ_API.every(k => typeof global[k] === 'function'));
const cislo = t => +String(t).replace(/[^\d,-]/g, '').replace(',', '.');
const hal = n => Math.round(n * 100);
const mezery = t => String(t).replace(/[\s  ]+/g, ' ');

const SKLADBA = { mustekRamBmKc: 10000, mustekPodlahaPlechM2Kc: 1000, mustekPodlahaPororostM2Kc: 1100, mustekPodlahaVanaM2Kc: 1200,
  mustekZabradliKovBmKc: 2000, mustekZabradliSkloBmKc: 5000, mustekKotveniDeskaKc: 3000, mustekKotveniSloupKc: 3100,
  mustekKotveniKonzolaKc: 3200, mustekZabradliSkloMontazHodBm: 1 };
const ZAD = { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1, nastupiste: 4, typSachty: 'exteriérová' };
const MUSTEK = { ks: 2, sirkaMm: 1600, delkaMm: 1200, podlaha: 'plech', zabradli: 'kov', zabradliStrany: 2, sloupyKs: 0, sloupVyskaM: 0 };
const PRICKA = 'Prosklená příčka vedle šachty v nejvyšším nástupišti';
const RUCNI = () => ({
  volitelne: [{ nazev: PRICKA, mnozstvi: 1, cena: 15625, dodatek: 'v nejvyšším nástupišti, čiré bezpečnostní sklo' }],
  oplasteni: [{ nazev: 'Oplechování atiky', mnozstvi: 3, cena: 900, jednotka: 'm²', dodatek: 'pozink lakovaný RAL 7016' }],
});
function zakazka(o) {
  o = o || {};
  const zak = novaZakazka();
  zak.cislo = '2026-OPR-CN-9869'; zak.nazevAkce = 'NZ ruční položky a záruka';
  ZV.pevneDatum(zak);
  const v = zak.varianty[0];
  v.data.cenik = Object.assign(ZC.zkusebniCenik(), ZC.zkusebniMustky(), SKLADBA, { kurzEurKc: 25 });
  v.data.ock.fixes = true;
  Object.assign(v.data.ock.zadani, ZAD, o.mustky ? { mustky: [kop(MUSTEK)] } : {});
  if (o.rucni !== false) v.data.ock.zadani.vlastniPolozky = Object.assign({}, v.data.ock.zadani.vlastniPolozky, o.rucni || RUCNI());
  if (o.samostatne) Object.values(v.data.ock.zadani.vlastniPolozky).forEach(a => (Array.isArray(a) ? a : []).forEach(p => { p.cenaSamostatne = true; }));
  if (o.sleva) v.data.sleva = { procenta: o.sleva, stav: 'schváleno' };
  if (o.ts) v.data.techspec = Object.assign({ hodnoty: {}, extra: [] }, v.data.techspec || {}, { hodnoty: Object.assign({}, (v.data.techspec || {}).hodnoty, o.ts) });
  if (o.kryci) v.data.kryci = Object.assign({}, v.data.kryci, { hodnoty: Object.assign({}, (v.data.kryci || {}).hodnoty, o.kryci) });
  return { zak, v };
}
const vol = (v, f) => { const p = v.data.ock.zadani.vlastniPolozky.volitelne[0]; f(p); };
const SUMY = ['CENA_PRED_SLEVOU', 'SLEVA_KC', 'SLEVA_PROC', 'CENA_BEZ_DPH', 'DPH_KC', 'CENA_S_DPH'];
const online = (d, L) => nwTextZHtml(nwHtml(nwBloky(d, L || 'cz', {})));
const vyskytu = (pole, re) => pole.filter(t => re.test(t)).length;

/* ---------- syntetická šablona Wordu (výřez CN: doplňkové konstrukce, cena, kapitoly V.–VII.) ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const p = t => '<w:p><w:r><w:t xml:space="preserve">' + esc(t) + '</w:t></w:r></w:p>';
const tc = (pars, span) => '<w:tc><w:tcPr>' + (span ? '<w:gridSpan w:val="' + span + '"/>' : '') + '</w:tcPr>'
  + ([].concat(pars).map(p).join('') || '<w:p/>') + '</w:tc>';
const tr_ = (...b) => '<w:tr>' + b.join('') + '</w:tr>';
const tbl = (...r) => '<w:tbl><w:tblPr/><w:tblGrid><w:gridCol/><w:gridCol/></w:tblGrid>' + r.join('') + '</w:tbl>';
const r2 = (l, v) => tr_(tc(l), tc(v));
function sablonaXml(verze) {
  const doplnkove = [r2('ODVĚTRÁNÍ ŠACHTY', '{{TS_ODVETRANI}}'),
    ...(verze === 'bezPricky' ? [] : [r2('PROSKLENÁ PŘÍČKA VEDLE ŠACHTY', '{{TS_PROSKLENA_PRICKA}}')]),
    r2('PŘECHODOVÉ PLECHY V NÁSTUPIŠTÍCH', '{{TS_PRECHODOVE_PLECHY}}'), r2('OPLECHOVÁNÍ SOKLU PROHLUBNĚ', '{{TS_SOKL}}')];
  const v20 = verze === 'v20' || verze === 'bezPricky';
  return p('DOPLŇKOVÉ KONSTRUKCE') + tbl(...doplnkove)
    + p('OPLÁŠTĚNÍ ŠACHTY') + tbl(r2('NAPOJENÍ ŠACHETNÍCH DVEŘÍ', '{{TS_NAPOJENI_DVERI}}'))
    + p('I. CENOVÁ NABÍDKA:') + tbl(r2('VÝTAHOVÁ ŠACHTA', '{{CENA_SACHTA_BEZ_DPH}}'), r2('MŮSTKY MEZI BUDOVOU A OCK', '{{CENA_MUSTKY_BEZ_DPH}}'),
      r2('Cena před slevou', '{{CENA_PRED_SLEVOU}}'), r2('VÝTAHOVÁ ŠACHTA', '{{CENA_BEZ_DPH_SACHTA}}'),
      r2('CENA CELKEM', '{{CENA_BEZ_DPH_CELKEM}}'), r2('CELKEM za nabídku', '{{CENA_S_DPH}}'))
    + p('{{KAP_V_ZAC}}') + p('V. TERMÍNY REALIZACE:') + tbl(tr_(tc('{{NAB_KAP_TERMINY}}'))) + p('{{KAP_V_KON}}')
    + (verze !== 'v18' ? p('{{NAB_ZARUKA_ZAC}}') + p('{{NAB_ZARUKA}}') + p('{{NAB_ZARUKA_KON}}') : '')
    + (v20 ? p('{{KAP_ZARUKA_ZAC}}') + p('VI. ZÁRUKA:') + tbl(tr_(tc('{{NAB_ZARUKA_KAP}}'))) + p('{{KAP_ZARUKA_KON}}') : '')
    + p('{{KAP_VI_ZAC}}') + p(v20 ? '{{NAB_CISLO_PREDANI}} PŘEDÁNÍ DÍLA:' : 'VI. PŘEDÁNÍ DÍLA:')
    + tbl(tr_(tc('{{FIRMA_NAB_PREDANI}}'))) + p('{{KAP_VI_KON}}');
}
async function word(zak, v, L, verze) {
  const xml = sablonaXml(verze);
  const symboly = new Set(klicePlaceholderu(xml));
  const d = nabidkaData(zak, v, J, L, { symboly });
  let buf = await docxSestavBlob(xml).arrayBuffer();
  if (L !== 'cz') buf = await (await docxPrelozSablonu(buf, L, {})).arrayBuffer();
  const blob = await docxVyplnSablonu(buf, d.placeholders, d.priplatky, {}, { radkyNavic: d.tsRadkyNavic, odstavceTextPryc: d.odstavceTextPryc || null });
  const pol = await zipPrecti(new Uint8Array(await blob.arrayBuffer()));
  return { d, text: nwTextZDocx(new TextDecoder().decode(pol.find(x => x.nazev === 'word/document.xml').data)) };
}
function odesli(zak, nz) {
  const z = kop(zak); const v = z.varianty[0];
  kryciZmrazPodminky(z, v, J);
  if (!nz) delete v.data.kryci.zmrazenoPodminky.nzTisk;
  v.zamek = { zamceno: true, kdy: '2026-12-02T10:00:00.000Z', kdo: 'test@priklad.cz', cislo: z.cislo,
    vysledek: kop(zamekVysledekSpocti(v, J, 'test')), snimek: zamekSnimekSpocti(v) };
  return { z, v };
}

(async () => {
  /* ---------- A) bod 1: cena ---------- */
  for (const [jm, o, L] of [['CZ', {}, 'cz'], ['CZ sleva 3 %', { sleva: 3 }, 'cz'], ['EN (eura) sleva 3 %', { sleva: 3 }, 'en'],
    ['CZ s můstky', { mustky: true }, 'cz'], ['EN s můstky', { mustky: true }, 'en']]) {
    const a = zakazka(o), b = zakazka(Object.assign({ samostatne: true }, o)), c = zakazka(Object.assign({ rucni: false }, o));
    const da = nabidkaData(a.zak, a.v, J, L), db = nabidkaData(b.zak, b.v, J, L);
    const pa = da.placeholders, pb = db.placeholders;
    /* klony ceny Wordu = jako bez ruční položky (s můstky jen klony můstků pro šablonu v15) */
    const klonyCeny = dd => (dd.tsRadkyNavic || []).filter(x => /CENA_/.test(x.kotva || '')).map(x => x.kotva + ':' + x.nazev);
    test('A ' + jm + ': výchozí — žádný řádek ceny ruční položky (online ani Word)',
      !(da.rucni && da.rucni.ceny && da.rucni.ceny.length)
      && JSON.stringify(klonyCeny(da)) === JSON.stringify(klonyCeny(nabidkaData(c.zak, c.v, J, L))),
      [da.rucni, klonyCeny(da)]);
    test('A ' + jm + ': výchozí — cena celá v řádku VÝTAHOVÁ ŠACHTA (symboly jako bez ruční položky)',
      ['CENA_SACHTA_BEZ_DPH', 'CENA_MUSTKY_BEZ_DPH', 'CENA_BEZ_DPH_SACHTA', 'CENA_BEZ_DPH_CELKEM']
        .every(k => (pa[k] === '') === (nabidkaData(c.zak, c.v, J, L).placeholders[k] === '')),
      [pa.CENA_SACHTA_BEZ_DPH, pa.CENA_BEZ_DPH_SACHTA, pa.CENA_BEZ_DPH_CELKEM]);
    test('A ' + jm + ': celková cena, sleva a DPH na haléř shodné s volbou „samostatně" (mění se jen rozpis)',
      SUMY.every(k => pa[k] === pb[k]), SUMY.map(k => [k, pa[k], pb[k]]));
    test('A ' + jm + ': s volbou „samostatně s cenou" řádky jako dosud (rozpis RP)',
      db.rucni && db.rucni.ceny.length === 2 && pb.CENA_BEZ_DPH_CELKEM === pb.CENA_BEZ_DPH, db.rucni);
    if (o.mustky) {
      const ra = vypocetZ(a.v, J), cn = cenaNabidkyOck(ra, a.v.data.sleva || {}, a.v.data.zaokr);
      const radky = [pa.CENA_SACHTA_BEZ_DPH, pa.CENA_MUSTKY_BEZ_DPH].filter(Boolean);
      test('A ' + jm + ': šachta + můstky = cena před slevou na ' + (L === 'cz' ? 'korunu' : 'euro') + ', můstky = jejich cena před slevou',
        radky.length === 2 && radky.reduce((s, t) => s + hal(cislo(t)), 0) === hal(cislo(pa.CENA_PRED_SLEVOU))
        && (L !== 'cz' || hal(cislo(pa.CENA_MUSTKY_BEZ_DPH)) === hal(cn.mustky.mustkyPred)), radky);
    }
  }
  {
    /* jen jedna položka samostatně: rozpis s ní, druhá v šachtě; součet = cena před slevou */
    const a = zakazka({ sleva: 5 });
    vol(a.v, p => { p.cenaSamostatne = true; });
    const d = nabidkaData(a.zak, a.v, J, 'cz');
    const ph = d.placeholders;
    const sum = [ph.CENA_SACHTA_BEZ_DPH].concat(d.rucni.ceny.map(x => x.cena)).reduce((s, t) => s + hal(cislo(t)), 0);
    test('A smíšené: v ceně jen položka se zaškrtnutím, součet řádků = cena před slevou',
      d.rucni.ceny.length === 1 && /PROSKLENÁ PŘÍČKA/.test(d.rucni.ceny[0].nazev) && sum === hal(cislo(ph.CENA_PRED_SLEVOU)), d.rucni.ceny);
    const t = online(d);
    test('A smíšené: online řádek ceny jen u příčky, atika bez ceny', vyskytu(t, /^PROSKLENÁ PŘÍČKA VEDLE ŠACHTY V NEJVYŠŠÍM NÁSTUPIŠTI$/) === 2
      && vyskytu(t, /^OPLECHOVÁNÍ ATIKY$/) === 1, t.filter(x => /PŘÍČKA|ATIKY/.test(x)));
  }
  {
    /* krycí list a smlouva o dílo beze změny (ruční položky s cenou) */
    const a = zakazka(), b = zakazka({ samostatne: true });
    const ka = kryciCtx(a.zak, a.v, J), kb = kryciCtx(b.zak, b.v, J);
    test('A krycí list: „Ruční položky v ceně" s cenou, shodný s volbou i bez ní',
      /67 200|18 750|Prosklená/.test(mezery(ka.rucniText)) && ka.rucniText === kb.rucniText && /Kč/.test(ka.rucniText), ka.rucniText);
    const sa = sodData(a.zak, a.v, J, 'cz'), sb = sodData(b.zak, b.v, J, 'cz');
    test('A smlouva o dílo: rozpis ceny s ruční položkou jako dosud (nezávisle na volbě)',
      JSON.stringify(sa.placeholders) === JSON.stringify(sb.placeholders) && sa.placeholders.CENA_SACHTA_BEZ_DPH !== ''
      && sa.rucni && sa.rucni.ceny.length === 2, [sa.placeholders.CENA_SACHTA_BEZ_DPH, sa.rucni]);
    test('A Pipedrive / cena nabídky: cenaNabidkyOck shodná s volbou i bez ní',
      JSON.stringify(cenaNabidkyOck(vypocetZ(a.v, J), {}, a.v.data.zaokr)) === JSON.stringify(cenaNabidkyOck(vypocetZ(b.v, J), {}, b.v.data.zaokr)));
  }
  {
    /* víc šachet: cena po šachtách beze změny */
    const mk = sam => {
      const { zak, v } = zakazka({ samostatne: sam });
      v.data.ock.nazev = 'Výtah A';
      const zB = Object.assign(kop(DEFAULT_ZADANI), ZAD, { sirka: 2.4, typSachty: 'interiérová', profily: kop(PROFILY_VYCHOZI['interiérová']) });
      zB.vlastniPolozky = Object.assign({}, zB.vlastniPolozky, { volitelne: [{ nazev: 'Stříška B', mnozstvi: 1, cena: 5000, radekTs: 'prosklenaStriska' }] });
      v.data.ock.dalsi = [{ id: 's_b', nazev: 'Výtah B', ks: 2, zadani: zB }];
      return { zak, v };
    };
    const a = mk(false), b = mk(true);
    const da = nabidkaData(a.zak, a.v, J, 'cz'), db = nabidkaData(b.zak, b.v, J, 'cz');
    test('A víc šachet: ceny šachet a součty beze změny (volba nic nemění)',
      JSON.stringify(da.sachty.map(s => s.cena)) === JSON.stringify(db.sachty.map(s => s.cena))
      && SUMY.every(k => da.placeholders[k] === db.placeholders[k]), da.sachty.map(s => s.cena));
    test('B víc šachet: ruční položka šachty B v řádku PROSKLENÁ STŘÍŠKA své šachty, ne u šachty A',
      /Stříška|1 ks/.test(da.sachty[1].ph.TS_PROSKLENA_STRISKA) && !/1 ks$/.test(da.sachty[0].ph.TS_PROSKLENA_STRISKA || '')
      && !(da.sachty[1].rucniTs || []).some(t => /STŘÍŠKA B/.test(t.nazev)),
      [da.sachty[0].ph.TS_PROSKLENA_STRISKA, da.sachty[1].ph.TS_PROSKLENA_STRISKA, da.sachty[1].rucniTs]);
  }

  /* ---------- B) bod 2: řádek specifikace ---------- */
  {
    const a = zakazka();
    vol(a.v, p => { p.radekTs = 'prosklenaPricka'; });
    const d = nabidkaData(a.zak, a.v, J, 'cz');
    test('B do řádku: TS_PROSKLENA_PRICKA = „1 ks, dodatek"',
      d.placeholders.TS_PROSKLENA_PRICKA === '1 ks, v nejvyšším nástupišti, čiré bezpečnostní sklo', d.placeholders.TS_PROSKLENA_PRICKA);
    test('B do řádku: vlastní řádek ruční položky nevznikne (online ani Word)',
      !(d.rucni.tsRadky || []).some(t => /PŘÍČKA/.test(t.nazev)) && !(d.tsRadkyNavic || []).some(x => /PŘÍČKA/.test(String(x.nazev || ''))),
      d.rucni.tsRadky);
    const t = online(d);
    test('B do řádku: online text položky právě jednou, pod popiskem PROSKLENÁ PŘÍČKA VEDLE ŠACHTY',
      vyskytu(t, /čiré bezpečnostní sklo/) === 1 && t[t.indexOf('1 ks, v nejvyšším nástupišti, čiré bezpečnostní sklo') - 1] === 'PROSKLENÁ PŘÍČKA VEDLE ŠACHTY', t.filter(x => /PŘÍČKA|sklo/.test(x)));
    const w = await word(a.zak, a.v, 'cz', 'v20');
    test('B do řádku: Word text položky právě jednou v řádku příčky',
      vyskytu(w.text, /čiré bezpečnostní sklo/) === 1 && w.text[w.text.indexOf('1 ks, v nejvyšším nástupišti, čiré bezpečnostní sklo') - 1] === 'PROSKLENÁ PŘÍČKA VEDLE ŠACHTY', w.text.filter(x => /PŘÍČKA|sklo/.test(x)));
    const w2 = await word(a.zak, a.v, 'cz', 'bezPricky');
    test('B šablona bez řádku příčky: vlastní řádek (text se neztratí)',
      vyskytu(w2.text, /čiré bezpečnostní sklo/) === 1 && w2.text.indexOf('PROSKLENÁ PŘÍČKA VEDLE ŠACHTY V NEJVYŠŠÍM NÁSTUPIŠTI') >= 0, w2.text);
    const en = nabidkaData(a.zak, a.v, J, 'en');
    vol(a.v, p => { p.jazyky = { en: { dodatek: 'at the top landing, clear safety glass' } }; });
    const en2 = nabidkaData(a.zak, a.v, J, 'en');
    test('B EN: jednotka i dodatek v jazyce dokumentu („1 pcs, …")',
      /^1 pcs, /.test(en.placeholders.TS_PROSKLENA_PRICKA) && en2.placeholders.TS_PROSKLENA_PRICKA === '1 pcs, at the top landing, clear safety glass',
      [en.placeholders.TS_PROSKLENA_PRICKA, en2.placeholders.TS_PROSKLENA_PRICKA]);
  }
  {
    /* řádek s RUČNÍM textem (případ CN-0457): ruční text má přednost */
    const RUCNE = 'Prosklená příčka vedle šachty v nejvyšším nástupišti-čiré bezpečnostní sklo';
    const a = zakazka({ ts: { prosklenaPricka: RUCNE } });
    vol(a.v, p => { p.radekTs = 'prosklenaPricka'; });
    const d = nabidkaData(a.zak, a.v, J, 'cz');
    const t = online(d);
    test('B ruční text řádku má přednost: v řádku jen on, text položky ani vlastní řádek ne',
      d.placeholders.TS_PROSKLENA_PRICKA === RUCNE && vyskytu(t, /bezpečnostní sklo/) === 1
      && !(d.rucni && d.rucni.tsRadky || []).some(x => /PŘÍČKA/.test(x.nazev)), t.filter(x => /PŘÍČKA|sklo/.test(x)));
    /* bez volby (dnešní stav CN-0457): ruční text + vlastní řádek položky — právě jeden vlastní řádek */
    const b = zakazka({ ts: { prosklenaPricka: RUCNE } });
    const tb = online(nabidkaData(b.zak, b.v, J, 'cz'));
    test('B bez volby: právě jeden vlastní řádek ruční položky', vyskytu(tb, /^PROSKLENÁ PŘÍČKA VEDLE ŠACHTY V NEJVYŠŠÍM NÁSTUPIŠTI$/) === 1, tb.filter(x => /PŘÍČKA/.test(x)));
  }
  {
    /* #886 N1 (J. V. 9. 12. 2026): řádek „— nevyplněno —“ (ruční pomlčka, i starší
     * ruční „-“) položce nebrání — v řádku je jen text položky, vlastní řádek ne */
    for (const prazdne of [' -', '-', '–']) {
      const a = zakazka({ ts: { prosklenaPricka: prazdne } });
      vol(a.v, p => { p.radekTs = 'prosklenaPricka'; });
      const d = nabidkaData(a.zak, a.v, J, 'cz');
      test('B #886 N1 řádek „nevyplněno“ (' + JSON.stringify(prazdne) + '): text položky se propíše',
        d.placeholders.TS_PROSKLENA_PRICKA === '1 ks, v nejvyšším nástupišti, čiré bezpečnostní sklo'
        && !((d.rucni && d.rucni.tsRadky) || []).some(x => /PŘÍČKA/.test(x.nazev)), [d.placeholders.TS_PROSKLENA_PRICKA, d.rucni]);
    }
    test('B #886 N1 rpRadekPrazdny', rpRadekPrazdny(' -') && rpRadekPrazdny('') && rpRadekPrazdny(' – ') && !rpRadekPrazdny('x') && !rpRadekPrazdny('-x'));
  }
  {
    /* předvyplněný řádek: „předvyplnění; text položky" */
    const a = zakazka();
    vol(a.v, p => { p.radekTs = 'odvetrani'; });
    const ref = nabidkaData(zakazka({ rucni: false }).zak, zakazka({ rucni: false }).v, J, 'cz').placeholders.TS_ODVETRANI;
    const d = nabidkaData(a.zak, a.v, J, 'cz');
    test('B předvyplněný řádek: „předvyplnění; 1 ks, dodatek"',
      d.placeholders.TS_ODVETRANI === ref + '; 1 ks, v nejvyšším nástupišti, čiré bezpečnostní sklo', [ref, d.placeholders.TS_ODVETRANI]);
    vol(a.v, p => { p.radekTs = 'neexistuje'; });
    const d2 = nabidkaData(a.zak, a.v, J, 'cz');
    test('B řádek mimo cílovou sekci → vlastní řádek', (d2.rucni.tsRadky || []).some(x => /PŘÍČKA/.test(x.nazev)), d2.rucni.tsRadky);
  }

  /* ---------- B2) revize Fable 3 R1, R2: řádek, který se u šachty netiskne ---------- */
  {
    const BEZ_STENA = () => ({ odM: 0, pasy: [{ typ: 'bez', doM: null }] });
    const BEZ_OPL = { oplasteni: { rezim: 'poStenach', steny: { A: BEZ_STENA(), B: BEZ_STENA(), C: BEZ_STENA(), D: BEZ_STENA() } },
      nadDvermi: 'stavba', bokyDveri: 'stavba', svetlikNadDvermi: false, svetlikyBoky: 0, zaskleni: 'na terče', kalkVerze: 2 };
    const TEXT = 'zkušební text NZ-R1';
    const SEK = { 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY': 'hrubaOck', 'OPLÁŠTĚNÍ ŠACHTY': 'oplasteni', 'DOPLŇKOVÉ KONSTRUKCE': 'volitelne',
      'MŮSTKY MEZI BUDOVOU A OCK': 'mustky', 'PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE': 'rezie' };
    const vadne = [];
    let pocet = 0;
    for (const [kont, o] of [['skladebné můstky', { mustky: true }], ['bez opláštění', { bezOpl: true }], ['běžná šachta', {}]]) {
      for (const sekceTs of Object.keys(RP_RADKY_TS)) {
        for (const [id] of RP_RADKY_TS[sekceTs]) {
          for (const L of ['cz', 'en']) {
            const a = zakazka({ rucni: { [SEK[sekceTs]]: [{ nazev: 'Položka NZ-R1', mnozstvi: 2, cena: 1000, dodatek: TEXT, radekTs: id,
              jazyky: { en: { dodatek: TEXT } } }] }, mustky: o.mustky });
            if (o.bezOpl) Object.assign(a.v.data.ock.zadani, kop(BEZ_OPL));
            /* položka sekce Můstky bez sekce MŮSTKY ve výpočtu není vůbec (stav před NZ) — nic k ověření */
            if (!rucniPolozkyVysledku(vypocetZ(a.v, J), a.v.data.ock.zadani).length) continue;
            const d = nabidkaData(a.zak, a.v, J, L);
            const t = online(d, L);
            const nT = vyskytu(t, new RegExp(TEXT)) - vyskytu(t, new RegExp('^(Opláštění šachty|Shaft cladding): .*' + TEXT));
            const veta = String(d.placeholders.OPLASTENI_VETA || '').indexOf(TEXT) >= 0;
            pocet++;
            if (nT !== 1 || veta) vadne.push([kont, L, sekceTs, id, nT, veta]);
          }
        }
      }
    }
    test('B2 R1: každý řádek RP_RADKY_TS × (skladebné můstky, bez opláštění, běžná) × CZ/EN — text položky v online tisku právě jednou (' + pocet + ' případů)',
      !vadne.length && pocet > 200, vadne.slice(0, 8));
    test('B2 R2: věta „Opláštění šachty: …" textu položky nenese (žádný případ)', !vadne.some(x => x[5]), vadne.filter(x => x[5]).slice(0, 3));
    /* R1 druhá vrstva: rpOverDoRadku vrátí do vlastního řádku položku, jejíž text cílový symbol nenese */
    {
      const pp = { sekceTs: 'DOPLŇKOVÉ KONSTRUKCE', radekTs: 'prosklenaPricka', mnozstvi: 1, jednotka: 'ks', dodatek: TEXT, nazev: 'X' };
      const roz = { doRadku: { prosklenaPricka: [pp] }, prepsane: [], vlastni: [] };
      const ok1 = rpOverDoRadku(roz, { TS_PROSKLENA_PRICKA: '1 ks, ' + TEXT }, 'cz');
      const ok2 = rpOverDoRadku(roz, { TS_PROSKLENA_PRICKA: '' }, 'cz');
      test('B2 R1: kontrola po sestavení — text v symbolu = do řádku, jinak vlastní řádek',
        ok1.vlastni.length === 0 && ok1.doRadku.prosklenaPricka.length === 1 && ok2.vlastni.length === 1 && !ok2.doRadku.prosklenaPricka, [ok1, ok2]);
    }
    /* Word: skladebné můstky, položka do souhrnného řádku MŮSTKY (Doplňkové konstrukce) */
    const m = zakazka({ mustky: true, rucni: { volitelne: [{ nazev: 'Položka NZ-R1', mnozstvi: 1, cena: 1000, dodatek: TEXT, radekTs: 'mustky' }] } });
    const dm = nabidkaData(m.zak, m.v, J, 'cz');
    test('B2 R1: skladebné můstky — řádek MŮSTKY se netiskne, položka má vlastní řádek',
      dm.placeholders.TS_MUSTKY === '' && ((dm.rucni && dm.rucni.tsRadky) || []).some(x => /POLOŽKA NZ-R1/.test(x.nazev)), [dm.placeholders.TS_MUSTKY, dm.rucni]);
    /* R2: materiál opláštění — text v řádku jednou, ve větě ne */
    const mo = zakazka({ rucni: { oplasteni: [{ nazev: 'Položka NZ-R2', mnozstvi: 1, cena: 1000, dodatek: TEXT, radekTs: 'materialOplasteni' }] } });
    const dmo = nabidkaData(mo.zak, mo.v, J, 'cz');
    test('B2 R2: MATERIÁL OPLÁŠTĚNÍ nese text položky, věta OPLASTENI_VETA ne',
      dmo.placeholders.TS_MATERIAL_OPLASTENI.indexOf(TEXT) >= 0 && dmo.placeholders.OPLASTENI_VETA.indexOf(TEXT) < 0
      && vyskytu(online(dmo), new RegExp(TEXT)) === 1, [dmo.placeholders.TS_MATERIAL_OPLASTENI, dmo.placeholders.OPLASTENI_VETA]);
    /* R3: kontrola kotvy Wordu — položka do netištěného řádku potřebuje kotvu sekce */
    const rM = vypocetZ(m.v, J);
    const kn = kontrolyProved({ vysledek: rM, zadani: m.v.data.ock.zadani, sablonaNabidka: { symboly: ['TS_MUSTKY', 'CENA_BEZ_DPH'] } })
      .nalezy.find(x => x.kod === 'rucniPolozkaWord');
    test('B2 R3: kontrola před tiskem — položka do netištěného řádku bez kotvy sekce v šabloně → upozornění', !!kn, kn);
  }

  /* ---------- C) bod 3: kapitola VI. ZÁRUKA ---------- */
  {
    const a = zakazka({ rucni: false });
    const d = nabidkaData(a.zak, a.v, J, 'cz');
    const t = online(d);
    const iV = t.indexOf('V. TERMÍNY REALIZACE:'), iZ = t.indexOf('VI. ZÁRUKA:'), iP = t.indexOf('VII. PŘEDÁNÍ DÍLA:');
    test('C online CZ: V. → VI. ZÁRUKA → VII. PŘEDÁNÍ DÍLA, text záruky z krycího listu',
      iV >= 0 && iZ > iV && iP > iZ && t[iZ + 1] === 'Záruka na dílo: 60 měsíců od předání a převzetí díla.', t.slice(iV, iP + 1));
    test('C online CZ: v kapitole V. záruka není', !t.slice(iV, iZ).some(x => /Záruka/.test(x)), t.slice(iV, iZ));
    const ten = online(nabidkaData(a.zak, a.v, J, 'en'), 'en');
    test('C online EN: „VI. WARRANTY", text a VII. přeložené',
      ten.indexOf('VI. WARRANTY') >= 0 && ten.indexOf('Warranty on the work: 60 months from the handover and acceptance of the work.') >= 0
      && ten.some(x => /^VII\. HANDOVER/.test(x)), ten.filter(x => /WARRANT|Warrant|HANDOVER/.test(x)));
    /* revize R4: nadpisy VI./VII. bez dvojtečky v EN/DE/FR jako „V. INSTALLATION SCHEDULE" (oba online tisky) */
    for (const L of ['en', 'de', 'fr']) {
      const dl = nabidkaData(a.zak, a.v, J, L);
      const tl = online(dl, L);
      const nad = tl.filter(x => /^(V|VI|VII)\. [A-ZÄÖÜÉ]/.test(x) && !/[a-zäöüéèàç]/.test(x.replace(/^[IVX]+\. /, '')));
      const sl = nabidkaNahledSekce(dl.placeholders, L, dl.platbyOck, dl.tsExtra, dl.sachty, dl.rucni, { tx: true, nzZaruka: dl.nzZaruka })
        .map(x => x.sekce).filter(x => /^(V|VI|VII)\. /.test(x));
      test('C R4 ' + L + ': nadpisy V.–VII. bez dvojtečky v obou online tiscích', nad.length === 3 && nad.concat(sl).every(x => !/:\s*$/.test(x)) && sl.length === 3,
        [nad, sl]);
    }
    const sek = nabidkaNahledSekce(d.placeholders, 'cz', d.platbyOck, d.tsExtra, d.sachty, d.rucni, { tx: true, nzZaruka: d.nzZaruka });
    const jm = sek.map(s => s.sekce);
    test('C tisk „Kompletní náhled a tisk": sekce VI. ZÁRUKA a VII. PŘEDÁNÍ DÍLA, záruka ne v V.',
      jm.indexOf('VI. ZÁRUKA') > jm.indexOf('V. TERMÍNY REALIZACE') && jm.indexOf('VII. PŘEDÁNÍ DÍLA') > jm.indexOf('VI. ZÁRUKA')
      && !sek.find(s => s.sekce === 'V. TERMÍNY REALIZACE').radky.some(r => /Záruka/.test(r[0])), jm);
    const w20 = await word(a.zak, a.v, 'cz', 'v20');
    const i20 = w20.text.indexOf('VI. ZÁRUKA:');
    test('C Word v20: kapitola VI. ZÁRUKA s textem, VII. PŘEDÁNÍ DÍLA, v kapitole V. záruka není',
      i20 >= 0 && w20.text[i20 + 1] === 'Záruka na dílo: 60 měsíců od předání a převzetí díla.' && w20.text.indexOf('VII. PŘEDÁNÍ DÍLA:') > i20
      && !w20.text.some(x => /^Záruka: /.test(x)), w20.text);
    const w20en = await word(a.zak, a.v, 'en', 'v20');
    /* překlad pevného textu šablony bere dvojtečku nadpisu jako u „V. INSTALLATION SCHEDULE" */
    test('C Word v20 EN: „VI. WARRANTY" a přeložený text', w20en.text.some(x => /^VI\. WARRANTY:?$/.test(x))
      && w20en.text.indexOf('Warranty on the work: 60 months from the handover and acceptance of the work.') >= 0, w20en.text);
    const w19 = await word(a.zak, a.v, 'cz', 'v19');
    test('C Word v19 beze změny: samostatný řádek „Záruka: 60 měsíců", žádná kapitola, VI. PŘEDÁNÍ DÍLA',
      w19.text.indexOf('Záruka: 60 měsíců') >= 0 && w19.text.indexOf('VI. ZÁRUKA:') < 0 && w19.text.indexOf('VI. PŘEDÁNÍ DÍLA:') >= 0, w19.text);
    const w18 = await word(a.zak, a.v, 'cz', 'v18');
    const i18 = w18.text.indexOf('V. TERMÍNY REALIZACE:');
    test('C Word v18 beze změny: záruka v kapitole V.', i18 >= 0 && w18.text.slice(i18).some(x => /Záruka: 60 měsíců/.test(x)), w18.text);
    /* prázdná záruka */
    const e = zakazka({ rucni: false, kryci: { zarukaMesicu: ' ' } });
    const de = nabidkaData(e.zak, e.v, J, 'cz');
    const te = online(de);
    const we = await word(e.zak, e.v, 'cz', 'v20');
    test('C prázdná záruka: kapitola zmizí online i ve Wordu v20, Předání díla VI.',
      !te.some(x => /ZÁRUKA|Záruka/.test(x)) && te.indexOf('VI. PŘEDÁNÍ DÍLA:') >= 0
      && !we.text.some(x => /ZÁRUKA|Záruka/.test(x)) && we.text.indexOf('VI. PŘEDÁNÍ DÍLA:') >= 0, [te.filter(x => /PŘEDÁNÍ|ár/.test(x)), we.text]);
  }

  /* ---------- D) bod 4: dotisk odeslané nabídky ---------- */
  {
    test('D podminkySnimek zapíše značku nzTisk = 1', podminkySnimek(NAST.firma).nzTisk === 1);
    const a = zakazka();
    vol(a.v, p => { p.radekTs = 'prosklenaPricka'; });
    const stara = odesli(a.zak, false), nova = odesli(a.zak, true);
    test('D nabidkaNzTisk: neodeslaná ano, odeslaná bez značky ne, se značkou ano',
      nabidkaNzTisk(a.v) === true && nabidkaNzTisk(stara.v) === false && nabidkaNzTisk(nova.v) === true);
    const ds = nabidkaData(stara.z, stara.v, J, 'cz'), dn = nabidkaData(nova.z, nova.v, J, 'cz');
    test('D stará odeslaná: rozpis ceny ruční položky jako při odeslání (RP), vlastní řádek, řádek příčky prázdný',
      ds.rucni.ceny.length === 2 && ds.rucni.tsRadky.some(x => /PŘÍČKA/.test(x.nazev)) && ds.placeholders.TS_PROSKLENA_PRICKA === '',
      [ds.rucni, ds.placeholders.TS_PROSKLENA_PRICKA]);
    const ts = online(ds);
    test('D stará odeslaná online: záruka v kapitole V., žádná kapitola VI. ZÁRUKA, VI. PŘEDÁNÍ DÍLA',
      ts.indexOf('VI. ZÁRUKA:') < 0 && ts.indexOf('VI. PŘEDÁNÍ DÍLA:') >= 0 && ts.some(x => /^Záruka/.test(x) && /60/.test(x)), ts.slice(-30));
    const ws = await word(stara.z, stara.v, 'cz', 'v20');
    test('D stará odeslaná, šablona v20: záruka jako v19 (samostatný řádek), bez kapitoly, VI. PŘEDÁNÍ DÍLA',
      ws.text.indexOf('Záruka: 60 měsíců') >= 0 && ws.text.indexOf('VI. ZÁRUKA:') < 0 && ws.text.indexOf('VI. PŘEDÁNÍ DÍLA:') >= 0, ws.text);
    test('D stará odeslaná: částky shodné s odeslanou po NZ', SUMY.every(k => ds.placeholders[k] === dn.placeholders[k]));
    test('D odeslaná po NZ: tvar NZ (bez rozpisu, text v řádku, kapitola VI.)',
      !(dn.rucni && dn.rucni.ceny.length) && /^1 ks, /.test(dn.placeholders.TS_PROSKLENA_PRICKA) && online(dn).indexOf('VI. ZÁRUKA:') >= 0,
      [dn.rucni, dn.placeholders.TS_PROSKLENA_PRICKA]);
  }

  /* ---------- E) server: typ nových polí ---------- */
  {
    const zad = { vlastniPolozky: { volitelne: [{ nazev: 'x', mnozstvi: 1, cena: 1, cenaSamostatne: 'ano', radekTs: '<script>' }] } };
    const v = uloZaporneVZadani(zad);
    test('E server: cenaSamostatne jen boolean, radekTs jen id pole', v.some(x => /cenaSamostatne/.test(x.kde)) && v.some(x => /radekTs/.test(x.kde)), v);
    const ok2 = uloZaporneVZadani({ vlastniPolozky: { volitelne: [{ nazev: 'x', mnozstvi: 1, cena: 1, cenaSamostatne: true, radekTs: 'prosklenaPricka' }] } });
    test('E server: platné hodnoty projdou', !ok2.some(x => /cenaSamostatne|radekTs/.test(x.kde)), ok2);
  }

  console.log(`\nVýsledek: ${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka ' + (e && e.stack || e)); process.exit(1); });
