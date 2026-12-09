/* #889 (J. V. 9. 12. 2026, karta „Do kterékoli sekce, na konec“) — VLASTNÍ ŘÁDEK
 * TECHNICKÉ SPECIFIKACE V KTERÉKOLI SEKCI + #886 „— nevyplněno —“ = ruční prázdno.
 *
 * `techspec.extra[i].sekce` = název sekce specifikace → řádek stojí na KONCI
 * té sekce: A) data nabídky (tsExtra.sekceTs, tsRadkyNavic s kotvou sekce),
 * B) online náhled (nabidkaNahledSekce), C) Word (syntetická CN v15 → v16 → v17).
 * Kde to nejde, zůstane v DALŠÍ UJEDNÁNÍ (nikdy se neztratí): D) víc šachet
 * a sekce šachty, E) MŮSTKY mimo skladebný model, F) šablona bez kotvy sekce.
 * G) PG #2 a starší data beze změny (neni / bez sekce).
 * H) #886: ruční pomlčka (volba „nevyplněno“) — nabídka řádek nevytiskne.
 * Pojistka: nad c6e3f61 (před #889) řádek se sekcí končil v DALŠÍ UJEDNÁNÍ —
 * A, B, C selžou; viz commit.
 * Spuštění: node src/test_889_extra_sekce.js */
'use strict';
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
nacti('./preklad.js');
const E = nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./vice_sachet.js');
nacti('./techspec.js'); nacti('./sleva.js'); nacti('./zaokrouhleni.js'); nacti('./firma.js');
const ZK = nacti('./zakazka.js');
nacti('./zamek.js');
const N = nacti('./nabidka.js');
const DG = nacti('./docxgen.js');
const J = require('./jekly.json');
const vyrob = require('../nastroje/vyrob_sablony.js');
global.NAST = { firma: global.firmaDefault() };

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 700)); } };
const kop = x => JSON.parse(JSON.stringify(x));
const dec = new TextDecoder(), enc = new TextEncoder();

const NENI = 'SOUČÁSTÍ DODÁVKY NENÍ', DALSI = 'DALŠÍ UJEDNÁNÍ';
/* známá fráze (je ve slovníku) a neznámá */
const RN = { label: 'LEŠENÍ VNITŘNÍ PRO STAVBU OCK', hodnota: 'zajistí objednatel v rámci SP', sekce: 'neni' };
const RN2 = { label: 'ODVOZ SUTI', hodnota: 'objednatel', sekce: 'neni' };
const RD = { label: 'PŘEDÁNÍ STAVENIŠTĚ', hodnota: 'do 14 dnů' };
const ZAD = { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1, nastupiste: 4 };
function zakazka(extra, o) {
  o = o || {};
  const zak = ZK.novaZakazka();
  zak.cislo = '2026-OPR-CN-9702'; zak.nazevAkce = 'PG vlastní řádky';
  const v = zak.varianty[0];
  Object.assign(v.data.ock.zadani, ZAD, { typSachty: 'exteriérová' });
  v.data.cenik = Object.assign(ZC.zkusebniCenik(), { kurzEurKc: 25 });
  v.data.techspec.extra = kop(extra);
  if (o.vice) {
    v.data.ock.nazev = 'Výtah A';
    const zB = Object.assign(kop(E.DEFAULT_ZADANI), ZAD, { sirka: 2.4, typSachty: 'interiérová',
      profily: kop(E.PROFILY_VYCHOZI['interiérová']) });
    v.data.ock.dalsi = [{ id: 's_b', nazev: 'Výtah B', ks: 2, zadani: zB }];
  }
  return zak;
}
const nd = (z, ...a) => N.nabidkaData(z, z.varianty[0], ...a);
const P = (t, L) => (L && L !== 'cz') ? tr(t, L) : t;
const sek = (data, L) => N.nabidkaNahledSekce(data.placeholders, L || 'cz', data.platbyOck, data.tsExtra, data.sachty);
const najdi = (s, nazev) => s.find(x => (typeof x.sekce === 'string' ? x.sekce : (x.sekce && x.sekce.hotovo)) === nazev);
const popisek = r => (r && typeof r[0] === 'object') ? r[0].hotovo : r && r[0];

/* syntetická CN v15 — jako v test_vs_docx_v17, sekce NENÍ s kotvou {{TS_NENI_PRISTUP}} */
async function sablonaV15() {
  return DG.zipPrecti(new Uint8Array(await DG.docxDokumentBlob('Nabídka', [
    { sekce: 'ZÁKLADNÍ PARAMETRY ŠACHTY', radky: [['ROZMĚR ŠACHTY – VNITŘNÍ [mm]', 'šířka {{TS_SIRKA_VNITRNI}} × hloubka {{TS_HLOUBKA_VNITRNI}}'],
      ['ZDVIH VÝTAHU [m]', '{{TS_ZDVIH}}'], ['USAZENÍ OCK – ČELNÍ STĚNA', '{{TS_USAZENI_CELNI}}'], ['USAZENÍ OCK – BOČNÍ STĚNY', '{{TS_USAZENI_BOCNI}}'],
      ['USAZENÍ OCK – LEVÁ BOČNÍ STĚNA', '{{TS_USAZENI_LEVA}}'], ['USAZENÍ OCK – PRAVÁ BOČNÍ STĚNA', '{{TS_USAZENI_PRAVA}}'],
      ['USAZENÍ OCK – ZADNÍ STĚNA', '{{TS_USAZENI_ZADNI}}']] },
    { sekce: 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY', radky: [['STŘECHA ŠACHTY', '{{TS_STRECHA}}'], ['TYP KONSTRUKCE (ENG-M)', '{{TS_TYP_KONSTRUKCE}}']] },
    { sekce: 'OPLÁŠTĚNÍ ŠACHTY', radky: [['TYP OPLÁŠTĚNÍ', '{{TS_TYP_OPLASTENI}}'], ['SVĚTLÍKY U ŠACHETNÍCH DVEŘÍ', '{{TS_SVETLIKY_DVERI}}']] },
    { sekce: 'DOPLŇKOVÉ KONSTRUKCE', radky: [['MŮSTKY MEZI BUDOVOU A OCK', '{{TS_MUSTKY}}'], ['PŘECHODOVÉ PLECHY V NÁSTUPIŠTÍCH', '{{TS_PRECHODOVE_PLECHY}}'],
      ['OPLECHOVÁNÍ SOKLU PROHLUBNĚ', '{{TS_SOKL}}']] },
    { sekce: 'STAVEBNÍ A PŘÍPRAVNÉ PRÁCE', radky: [['LEŠENÍ – UVNITŘ ŠACHTY', '{{TS_LESENI_UVNITR}}'], ['ZÁBRANY DO DVEŘNÍCH VSTUPŮ', '{{TS_ZABRANY_VSTUPY}}']] },
    { sekce: NENI, radky: [['OSVĚTLENÍ NÁSTUPIŠŤ', '{{TS_NENI_OSVETLENI}}'], ['OPLECHOVÁNÍ SOKLU PROHLUBNĚ', '{{TS_NENI_SOKL}}'],
      ['DOSTATEČNÉ PŘÍSTUPOVÉ A MANIPULAČNÍ PROSTORY', '{{TS_NENI_PRISTUP}}']] },
    { sekce: 'CENA', radky: [['Cena před slevou', '{{CENA_PRED_SLEVOU}}'], ['Sleva', '− {{SLEVA_KC}} ({{SLEVA_PROC}} %)'],
      ['VÝTAHOVÁ ŠACHTA', '{{CENA_BEZ_DPH}} bez DPH'], ['CELKEM za nabídku', '{{CENA_S_DPH}} včetně DPH']] }]).arrayBuffer()));
}
const sDoc = (pol, fn) => pol.map(p => p.nazev === 'word/document.xml' ? Object.assign({}, p, { data: enc.encode(fn(dec.decode(p.data))) }) : p);
const docXml = pol => dec.decode(pol.find(p => p.nazev === 'word/document.xml').data);
async function prelozena(pol, L) {
  const b = await DG.docxPrelozSablonu(await DG.zipZapis(pol).arrayBuffer(), L, {});
  return DG.zipPrecti(new Uint8Array(await b.arrayBuffer()));
}
async function vypln(pol, data) {
  const buf = await DG.zipZapis(pol).arrayBuffer();
  const blob = await DG.docxVyplnSablonu(buf, data.placeholders, [], {}, { radkyNavic: data.tsRadkyNavic, sachty: data.sachtyWord || null });
  const ab = await blob.arrayBuffer();
  const vys = await DG.zipPrecti(new Uint8Array(ab));
  return { xml: dec.decode(vys.find(p => p.nazev === 'word/document.xml').data), vady: await DG.docxXmlVady(ab) };
}
/* řádky tabulek jako seznam „popisek | hodnota" (entity XML zpět na znaky) */
const ent = t => t.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const radky = x => ent(x).split('</w:tr>').map(r => (r.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]*>/g, '')).join('').length
  ? (r.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/g) || []).map(c => (c.match(/<w:t(?:\s[^>]*)?>[^<]*<\/w:t>/g) || []).map(t => t.replace(/<[^>]*>/g, '')).join('').trim()).join(' | ')
  : null).filter(Boolean);


const STAV = 'STAVEBNÍ A PŘÍPRAVNÉ PRÁCE', ZAKL = 'ZÁKLADNÍ PARAMETRY ŠACHTY', OPL = 'OPLÁŠTĚNÍ ŠACHTY', MUS = 'MŮSTKY MEZI BUDOVOU A OCK';
const RS = { label: 'OCHRANA SCHODIŠTĚ', hodnota: 'zajistí dodavatel', sekce: STAV };
const RZ = { label: 'PŘÍSTUP NA STAVBU', hodnota: 'z ulice', sekce: ZAKL };
const RO = { label: 'BARVA SKLA', hodnota: 'čiré', sekce: OPL };
const RM = { label: 'MŮSTEK NAVÍC', hodnota: '1 ks', sekce: MUS };

(async () => {
  /* ---------- A) data ---------- */
  {
    const d = nd(zakazka([RD, RS, RZ, RO, RN]), J, 'cz');
    const e = n => d.tsExtra.find(x => x.nazev === n.label) || {};
    test('A tsExtra: sekceTs u řádků se sekcí, DALŠÍ a NENÍ beze změny',
      e(RS).sekceTs === STAV && e(RZ).sekceTs === ZAKL && e(RO).sekceTs === OPL && !e(RD).sekceTs && e(RN).neni && !e(RN).sekceTs, d.tsExtra);
    const k = n => (d.tsRadkyNavic.find(x => x.nazev === n.label) || {}).kotva;
    test('A tsRadkyNavic: kotva sekce (stavební → TS_ZABRANY_VSTUPY, základní → TS_USAZENI_ZADNI, opláštění → TS_NAPOJENI_DVERI)',
      k(RS) === 'TS_ZABRANY_VSTUPY' && k(RZ) === 'TS_USAZENI_ZADNI' && k(RO) === 'TS_NAPOJENI_DVERI', [k(RS), k(RZ), k(RO)]);
    const dal = d.tsRadkyNavic.filter(x => x.kotva === 'TS_NENI_PRISTUP').map(x => x.nazev);
    test('A DALŠÍ UJEDNÁNÍ jen s řádkem bez sekce', JSON.stringify(dal) === JSON.stringify([RN.label, DALSI, RD.label]), dal);
  }
  /* ---------- B) online náhled ---------- */
  {
    const s = sek(nd(zakazka([RD, RS, RZ, RO]), J, 'cz'));
    const posl = n => { const x = najdi(s, n); return x ? popisek(x.radky[x.radky.length - 1]) : null; };
    test('B náhled: řádek na konci své sekce', posl(STAV) === RS.label && posl(ZAKL) === RZ.label && posl(OPL) === RO.label, [posl(STAV), posl(ZAKL), posl(OPL)]);
    const d = najdi(s, DALSI);
    test('B náhled: DALŠÍ UJEDNÁNÍ jen s řádkem bez sekce', d && d.radky.length === 1 && popisek(d.radky[0]) === RD.label, d);
    test('B náhled: jen řádky se sekcí → DALŠÍ UJEDNÁNÍ není', !najdi(sek(nd(zakazka([RS]), J, 'cz')), DALSI));
  }
  /* ---------- C) Word ---------- */
  const p15 = await sablonaV15();
  const p16 = sDoc(p15, vyrob.cnV16);
  const p17 = sDoc(p16, vyrob.cnV17);
  const sym17 = new Set(DG.klicePlaceholderu(docXml(p17)));
  {
    const { xml, vady } = await vypln(p17, nd(zakazka([RD, RS, RZ]), J, 'cz', { symboly: sym17 }));
    const rr = radky(xml);
    const iS = rr.findIndex(r => r.startsWith(RS.label + ' |')), iZ = rr.findIndex(r => r.startsWith(RZ.label + ' |'));
    test('C Word v17: stavební řádek hned za ZÁBRANY DO DVEŘNÍCH VSTUPŮ', iS > 0 && /^ZÁBRANY DO DVEŘNÍCH VSTUPŮ/.test(rr[iS - 1]), rr.slice(iS - 2, iS + 2));
    test('C Word v17: základní řádek na konci sekce ZÁKLADNÍ PARAMETRY (před KONSTRUKČNÍ ŘEŠENÍ)',
      iZ > 0 && /^KONSTRUKČNÍ ŘEŠENÍ ŠACHTY/.test(rr[iZ + 1]) && rr[iZ] === RZ.label + ' | ' + RZ.hodnota, rr.slice(iZ - 2, iZ + 2));
    test('C Word v17: řádek jen jednou, DALŠÍ UJEDNÁNÍ s RD, XML bez vad',
      rr.filter(r => r.startsWith(RS.label)).length === 1 && rr.some(r => r === DALSI) && vady.length === 0, vady);
  }
  /* ---------- D) víc šachet: sekce šachty → DALŠÍ, stavební zůstane ---------- */
  {
    const d = nd(zakazka([RO, RS], { vice: true }), J, 'cz', { symboly: sym17 });
    const e = n => d.tsExtra.find(x => x.nazev === n.label) || {};
    test('D víc šachet: opláštění → DALŠÍ UJEDNÁNÍ, stavební ve své sekci', !e(RO).sekceTs && e(RS).sekceTs === STAV, d.tsExtra);
    const { xml, vady } = await vypln(p17, d);
    const rr = radky(xml);
    test('D Word v17 víc šachet: řádek opláštění jednou, v DALŠÍ UJEDNÁNÍ', rr.filter(r => r.startsWith(RO.label)).length === 1
      && rr.indexOf(DALSI) >= 0 && rr.findIndex(r => r.startsWith(RO.label)) > rr.indexOf(DALSI) && vady.length === 0, [rr.slice(-6), vady]);
  }
  /* ---------- E) MŮSTKY mimo skladebný model ---------- */
  {
    const d = nd(zakazka([RM]), J, 'cz');
    test('E MŮSTKY bez skladebných můstků → DALŠÍ UJEDNÁNÍ', !d.placeholders.TS_MUSTKY_ROZMER && !d.tsExtra[0].sekceTs
      && d.tsRadkyNavic.some(x => x.nazev === RM.label && x.kotva === 'TS_NENI_PRISTUP'), d.tsExtra);
  }
  /* ---------- F) šablona bez kotvy sekce ---------- */
  {
    const bez = new Set([...sym17].filter(s => s !== 'TS_ZABRANY_VSTUPY' && s !== 'TS_LESENI_VNE'));
    const d = nd(zakazka([RS]), J, 'cz', { symboly: bez });
    test('F šablona bez kotvy stavební sekce → řádek v DALŠÍ UJEDNÁNÍ (neztratí se)', !d.tsExtra[0].sekceTs
      && d.tsRadkyNavic.some(x => x.nazev === RS.label && x.kotva === 'TS_NENI_PRISTUP'), d.tsRadkyNavic.map(x => [x.nazev, x.kotva]));
  }
  /* ---------- G) model ---------- */
  test('G tsExtraCil: neni, bez sekce, neznámá, sekce, víc šachet, nekreslená',
    tsExtraCil(RN) === NENI && tsExtraCil(RD) === DALSI && tsExtraCil({ sekce: 'X' }) === DALSI && tsExtraCil(RS) === STAV
    && tsExtraCil(RO, true) === DALSI && tsExtraCil(RS, true) === STAV && tsExtraCil(RS, false, () => false) === DALSI);
  test('G tsExtraSekceUloz', tsExtraSekceUloz('neni') === 'neni' && tsExtraSekceUloz(NENI) === 'neni' && tsExtraSekceUloz(STAV) === STAV
    && tsExtraSekceUloz('dalsi') === null && tsExtraSekceUloz('X') === null);
  /* ---------- H) #886 „nevyplněno“ = ruční pomlčka → nabídka řádek nevytiskne ---------- */
  {
    const z = zakazka([]);
    z.varianty[0].data.techspec.hodnoty = { zabranyVstupy: ' -' };
    const d = nd(z, J, 'cz', { symboly: sym17 });
    const { xml } = await vypln(p17, d);
    const rr = radky(xml);
    test('H nevyplněno: ZÁBRANY DO DVEŘNÍCH VSTUPŮ se do Wordu nedá', !rr.some(r => /^ZÁBRANY DO DVEŘNÍCH VSTUPŮ/.test(r)), rr.filter(r => /ZÁBRANY/.test(r)));
    const st = najdi(sek(d), STAV);
    test('H nevyplněno: ani do náhledu', st && !st.radky.some(r => popisek(r) === 'ZÁBRANY DO DVEŘNÍCH VSTUPŮ' && !/^\s*-?\s*$/.test(String(r[1]))), st);
  }

  /* ---------- I) online tisk nabídky (nahled_word.js) ---------- */
  {
    const NW = require('./nahled_word.js');
    const txt = NW.nwTextZHtml(NW.nwHtml(NW.nwBloky(nd(zakazka([RD, RS]), J, 'cz'), 'cz', {}))).join('\n');
    const kolik = txt.split(RS.label).length - 1;
    const iS = txt.indexOf(RS.label), iZ = txt.indexOf('ZÁBRANY DO DVEŘNÍCH VSTUPŮ'), iP = txt.indexOf('PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE');
    test('I online tisk: řádek se sekcí jednou, za ZÁBRANAMI a před PROJEKČNÍ…', kolik === 1 && iZ < iS && iS < iP, [kolik, iZ, iS, iP]);
    test('I online tisk: DALŠÍ UJEDNÁNÍ jen s řádkem bez sekce', txt.indexOf(DALSI) > iP && txt.indexOf(RD.label) > txt.indexOf(DALSI));
  }

  console.log(`\n#889 vlastní řádky v sekcích: ${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
