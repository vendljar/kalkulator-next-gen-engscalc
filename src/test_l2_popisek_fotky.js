/* RYCHLÁ #863 (L2, J. V. 3. 12. 2026) — popisek úvodní fotky místo nadpisu nad fotkou.
 *
 * Podnět CN-0457: obchodník vyplnil popisek fotky, ve Wordu zůstal pevný nadpis
 * „Pohled na objekt z ulice:“ a popisek se nevytiskl nikde (symbol
 * {{UVODNI_FOTO_POPIS}} žádná šablona — CN v19, PROJ v9 — nemá). Oprava:
 *   - Word OCK i PROJ (CZ/EN/DE/FR): vyplněný popisek nahradí nadpis (v PROJ v9 i
 *     „POHLED NA OBJEKT“ v textovém poli rámečku); nepřekládá se; šablona beze změny;
 *   - online tisk (nwBloky) totéž;
 *   - prázdný popisek = přeložený nadpis; bez fotky bez nadpisu (PD2 #771 V1);
 *   - nejvýš 120 znaků (UI maxlength a uložení; starší delší popisek jen oříznutý v tisku);
 *   - dotisk zamčené nabídky bez značky l2Tisk beze změny.
 * Pojistka: před opravou chybí docxNadpisFotkyNahrada / nahradOdstavceSTextem
 * a nabidkaData nedává odstavceTextNahrad — sada selže.
 * Spuštění: node src/test_l2_popisek_fotky.js */
'use strict';
const fs = require('fs'), path = require('path');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js'); const PR = nacti('./preklad.js'); const DG = nacti('./docxgen.js'); nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); nacti('./engine_proj.js'); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./vice_sachet.js'); nacti('./techspec.js'); nacti('./sleva.js'); nacti('./zaokrouhleni.js'); nacti('./firma.js');
nacti('./plan_plateb.js'); const zk = nacti('./zakazka.js'); nacti('./zamek.js'); const PM = nacti('./podminky.js');
nacti('./kryci.js'); nacti('./kryci_proj.js'); const N = nacti('./nabidka.js'); const NP = nacti('./nabidka_proj.js');
const NW = nacti('./nahled_word.js');
const J = require('./jekly.json');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + '  ' + JSON.stringify(info === undefined ? '' : info).slice(0, 500)); } };
global.NAST = { firma: global.firmaDefault() };
const FOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const POPISEK = 'Letecký pohled na dotčený objekt se 4 výtahy';
const novaZ = () => { const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 0863'; z.nazevAkce = 'L2 popisek'; z.objednatel = 'Zkušební s.r.o.';
  z.projHlavicka.cislo = '2026 - OVP - CN - 0863'; z.varianty[0].data.proj.cenik = Object.assign(ZC.zkusebniCenikProj(), { kurzEurKc: 25 });
  z.varianty[0].data.cenik = Object.assign(ZC.zkusebniCenik(), { kurzEurKc: 25 });
  z.uvodniFoto = FOTO; z.uvodniFotoPopis = POPISEK; z.uvodniFotoProj = FOTO; z.uvodniFotoProjPopis = 'Dvorní fasáda, stávající stav';
  return z; };

/* syntetická šablona: nadpis v odstavci (CN) + v textovém poli rámečku (PROJ v9, i náhradní VML) */
const p = t => '<w:p><w:pPr><w:jc w:val="left"/></w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">' + t + '</w:t></w:r></w:p>';
const pDelene = (a, b) => '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>' + a + '</w:t></w:r><w:r><w:t xml:space="preserve">' + b + '</w:t></w:r></w:p>';
const ramecek = t => '<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wps:txbx><w:txbxContent>' + p(t)
  + '</w:txbxContent></wps:txbx></w:drawing></mc:Choice><mc:Fallback><w:pict><v:textbox><w:txbxContent>' + p(t)
  + '</w:txbxContent></v:textbox></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>';
const dok = nadpis => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
  + p('{{CISLO_NABIDKY}}') + pDelene(nadpis.slice(0, 8), nadpis.slice(8)) + ramecek('POHLED NA OBJEKT')
  + p('Pohled na objekt z ulice: jiný text') + '<w:tbl><w:tr><w:tc>' + p(nadpis) + '</w:tc></w:tr></w:tbl><w:sectPr/></w:body></w:document>';
const zip = async xml => (await DG.zipZapis([{ nazev: '[Content_Types].xml', data: new TextEncoder().encode('<Types/>') },
  { nazev: 'word/document.xml', data: new TextEncoder().encode(xml) }])).arrayBuffer();
const vypln = async (xml, data) => {
  const blob = await DG.docxVyplnSablonu(await zip(xml), { CISLO_NABIDKY: 'X' }, [], {},
    { odstavceTextPryc: data.odstavceTextPryc, odstavceTextNahrad: data.odstavceTextNahrad });
  const pol = await DG.zipPrecti(new Uint8Array(await blob.arrayBuffer()));
  const x = new TextDecoder().decode(pol.find(q => q.nazev === 'word/document.xml').data);
  return { x, t: (x.match(/<w:t[^>]*>[^<]*<\/w:t>/g) || []).map(s => s.replace(/<[^>]+>/g, '')).filter(Boolean).join('|') };
};

(async () => {
  test('pojistka: docxgen má docxNadpisFotkyNahrada a nahradOdstavceSTextem', typeof DG.docxNadpisFotkyNahrada === 'function'
    && typeof DG.nahradOdstavceSTextem === 'function' && DG.DOCX_POPISEK_FOTKY_MAX === 120);
  if (typeof DG.docxNadpisFotkyNahrada !== 'function') { console.log(`\n${ok} OK, ${fail + 1} FAIL`); process.exit(1); }

  /* ---------- nabídka OCK, CZ ---------- */
  const z = novaZ(), v = z.varianty[0];
  const d = N.nabidkaData(z, v, J, 'cz');
  test('OCK CZ: data nesou odstavceTextNahrad s popiskem', d.odstavceTextNahrad && d.odstavceTextNahrad.text === POPISEK
    && d.odstavceTextNahrad.texty.includes('Pohled na objekt z ulice:'), d.odstavceTextNahrad);
  const s = await vypln(dok('Pohled na objekt z ulice:'), d);
  test('OCK CZ Word: nadpis (i rozdělený do běhů, i v buňce) nahrazen popiskem', !/\|Pohled na objekt z ulice:\|/.test('|' + s.t + '|')
    && (s.t.match(new RegExp(POPISEK, 'g')) || []).length === 2, s.t);
  test('OCK Word: formát prvního běhu zůstal, druhý běh prázdný', /<w:rPr><w:b\/><\/w:rPr><w:t xml:space="preserve">Letecký/.test(s.x)
    && /<w:t><\/w:t>/.test(s.x), s.x.slice(0, 600));
  test('odstavec s jiným textem zůstal', /Pohled na objekt z ulice: jiný text/.test(s.t), s.t);
  test('OCK: rámeček „POHLED NA OBJEKT“ (jen PROJ v9) se v nabídce OCK nemění', (s.t.match(/POHLED NA OBJEKT/g) || []).length === 2, s.t);

  /* ---------- online tisk ---------- */
  const html = NW.nwHtml(NW.nwBloky(d, 'cz', { foto: FOTO }));
  test('online tisk OCK: popisek místo nadpisu', html.indexOf('<h4>' + POPISEK + '</h4>') >= 0 && !/Pohled na objekt z ulice/.test(html));

  /* ---------- EN/DE/FR: popisek se nepřekládá ---------- */
  for (const L of ['en', 'de', 'fr']) {
    const dl = N.nabidkaData(novaZ(), novaZ().varianty[0], J, L);
    const nadpisL = PR.tr('Pohled na objekt z ulice:', L);
    const sl = await vypln(dok(nadpisL), dl);
    test(`OCK ${L.toUpperCase()}: přeložený nadpis nahrazen českým popiskem`, dl.odstavceTextNahrad && dl.odstavceTextNahrad.text === POPISEK
      && sl.t.indexOf(nadpisL) < 0 && sl.t.indexOf(POPISEK) >= 0, sl.t);
    const hl = NW.nwHtml(NW.nwBloky(dl, L, { foto: FOTO }));
    test(`online tisk ${L.toUpperCase()}: popisek, ne překlad nadpisu`, hl.indexOf(POPISEK) >= 0 && hl.indexOf(NW.nwPreloz ? nadpisL.replace(/ :$/, '') : '') < 0);
  }

  /* ---------- prázdný popisek, bez fotky ---------- */
  { const z2 = novaZ(); z2.uvodniFotoPopis = '   ';
    const d2 = N.nabidkaData(z2, z2.varianty[0], J, 'cz');
    test('prázdný popisek: žádná náhrada, nadpis zůstane (Word i online)', !d2.odstavceTextNahrad
      && /Pohled na objekt z ulice:/.test((await vypln(dok('Pohled na objekt z ulice:'), d2)).t)
      && /Pohled na objekt z ulice:/.test(NW.nwHtml(NW.nwBloky(d2, 'cz', { foto: FOTO })))); }
  { const z3 = novaZ(); z3.uvodniFoto = '';
    const d3 = N.nabidkaData(z3, z3.varianty[0], J, 'cz');
    const s3 = await vypln(dok('Pohled na objekt z ulice:'), d3);
    test('bez fotky: nic se nenahrazuje a nadpis zmizí (PD2 V1)', !d3.odstavceTextNahrad && !/Letecký|\|Pohled na objekt z ulice:\|/.test('|' + s3.t + '|'), s3.t); }

  /* ---------- 120 znaků, escapování ---------- */
  { const dlouhy = 'A'.repeat(100) + ' ' + 'B'.repeat(49);
    const z4 = novaZ(); z4.uvodniFotoPopis = dlouhy;
    const d4 = N.nabidkaData(z4, z4.varianty[0], J, 'cz');
    test('starý popisek přes 120 znaků: v tisku oříznutý na 120, data beze změny', d4.odstavceTextNahrad.text.length === 120
      && z4.uvodniFotoPopis === dlouhy, d4.odstavceTextNahrad.text.length); }
  { const z5 = novaZ(); z5.uvodniFotoPopis = 'Dům „A“ & <dvůr>\nsever';
    const s5 = await vypln(dok('Pohled na objekt z ulice:'), N.nabidkaData(z5, z5.varianty[0], J, 'cz'));
    test('znaky & < > escapované, konec řádku = mezera', /Dům „A“ &amp; &lt;dvůr&gt; sever/.test(s5.x), s5.t); }

  /* ---------- PROJ (i rámeček v9) ---------- */
  { const zp = novaZ(), dp = NP.nabidkaProjData(zp, zp.varianty[0], 'cz');
    test('PROJ: vlastní popisek PROJ, ne OCK', dp.odstavceTextNahrad && dp.odstavceTextNahrad.text === 'Dvorní fasáda, stávající stav'
      && dp.odstavceTextNahrad.texty.includes('POHLED NA OBJEKT'), dp.odstavceTextNahrad);
    const sp = await vypln(dok('Pohled na objekt z ulice:'), dp);
    test('PROJ Word: rámeček (DrawingML i VML) i odstavec nesou popisek', !/POHLED NA OBJEKT/.test(sp.t)
      && (sp.t.match(/Dvorní fasáda, stávající stav/g) || []).length === 4, sp.t);
    const dpe = NP.nabidkaProjData(novaZ(), novaZ().varianty[0], 'en');
    const spe = await vypln(dok('x').replace(/POHLED NA OBJEKT/g, PR.tr('POHLED NA OBJEKT', 'en')), dpe);
    test('PROJ EN: „VIEW OF THE BUILDING“ v rámečku nahrazen nepřeloženým popiskem', !/VIEW OF THE BUILDING/.test(spe.t) && /Dvorní fasáda/.test(spe.t), spe.t); }

  /* ---------- dotisk odeslaných ---------- */
  { const zs = novaZ(), vs = zs.varianty[0];
    vs.data.kryci = { hodnoty: {}, zmrazenoPodminky: { v: 1, vety: {}, pd2Tisk: 1, txTisk: 1 } };
    vs.data.kryciProj = { hodnoty: {}, zmrazenoPodminky: { v: 1, nabidkaProj: {}, pd2Tisk: 1, txTisk: 1 } };
    vs.zamek = { zamceno: true, typ: 'nabidka', kdy: '2026-12-01T10:00:00Z' };
    const dos = N.nabidkaData(zs, vs, J, 'cz'), dosP = NP.nabidkaProjData(zs, vs, 'cz');
    test('dotisk odeslané před L2 (bez značky l2Tisk): OCK i PROJ beze změny', !dos.odstavceTextNahrad && !dosP.odstavceTextNahrad);
    test('dotisk odeslané před L2: online tisk s pevným nadpisem', /Pohled na objekt z ulice:/.test(NW.nwHtml(NW.nwBloky(dos, 'cz', { foto: FOTO }))));
    vs.data.kryci.zmrazenoPodminky.l2Tisk = 1; vs.data.kryciProj.zmrazenoPodminky.l2Tisk = 1;
    test('odeslaná po L2 (značka): popisek i při dotisku', N.nabidkaData(zs, vs, J, 'cz').odstavceTextNahrad
      && NP.nabidkaProjData(zs, vs, 'cz').odstavceTextNahrad); }
  test('snímek podmínek při zamčení nese značku l2Tisk', PM.podminkySnimek(global.NAST.firma).l2Tisk === 1);

  /* ---------- UI: pole popisku nejvýš 120 znaků ---------- */
  { const ui = fs.readFileSync(path.join(__dirname, 'ui/zakazka_ui.js'), 'utf8');
    test('UI: pole popisku má maxlength 120 a uložení zkracuje', /const POPISEK_FOTKY_MAX = 120;/.test(ui)
      && /maxlength="\$\{POPISEK_FOTKY_MAX\}"/.test(ui) && /\.slice\(0, POPISEK_FOTKY_MAX\)/.test(ui)); }

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
