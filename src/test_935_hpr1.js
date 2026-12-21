/* #935 HPR1 — hlavička Word nabídky PROJ, zkratka SP, „objednatel"
 * (e-mail D. Sikory 19. 12. 2026, rozhodnutí J. V. 21. 12. 2026 kartou).
 *
 * Šablona nabídky PROJ v4–v10 měla hodnoty v témž běhu jako popisky
 * („Datum: {{DATUM}}", „Název akce: {{NAZEV_AKCE}}", „Číslo nabídky:{{CISLO_NABIDKY}}"),
 * takže hodnota stála na místě popisku a dědila jeho podtržení, a pod názvem
 * akce tiskla pevný titul ({{PROJ_TITUL_STUDIE}} / {{PROJ_TITUL_CINNOSTI}}).
 * Hlídá se:
 *   1) nastroje/vyrob_sablony.js --proj-v11 (syntetické XML ve stavbě v10):
 *      hlavička „popisek ⇥ hodnota", podtržený jen popisek, název akce tučně
 *      verzálkami, titul pryč, ST → SP, objednavatel → objednatel (jen CZ),
 *      chyby u nečekané stavby;
 *   2) kontrola šablony: titul je ve v11 vyřazený záměrně (bez varování);
 *   3) aplikace: online nadpis „STUDIE PROVEDITELNOSTI (SP)", krycí list PROJ,
 *      výchozí sekce kalkulace „SP – STUDIE", slovník EN/DE/FR;
 *   4) vyplnění v11 daty nabídky (docxgen jako aplikace).
 * Pojistka: před opravou sada selže na prvním testu (projV11 neexistuje).
 *
 * Spuštění: cd src && node test_935_hpr1.js */
const path = require('path');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
const PR = nacti('./preklad.js');
const dg = nacti('./docxgen.js');
const SO = nacti('./sablony_online.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
const EP = nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./techspec.js');
nacti('./sleva.js');
nacti('./zaokrouhleni.js');
nacti('./firma.js');
nacti('./plan_plateb.js');
const NP = nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
global.NAST = { firma: global.firmaDefault() };

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

let VS = null;
try { VS = require(path.join(__dirname, '..', 'nastroje', 'vyrob_sablony.js')); } catch (e) { VS = null; }
test('nastroje/vyrob_sablony.js exportuje projV11', !!(VS && typeof VS.projV11 === 'function'));
if (fail) { console.log(`\n${ok} prošlo, ${fail} selhalo`); process.exit(1); }

/* ---- 1) šablona v11 ze syntetické v10 ---- */
const r = (t, f) => '<w:r><w:rPr>' + ((f || {}).b ? '<w:b/><w:bCs/>' : '') + '<w:sz w:val="24"/>' + ((f || {}).u ? '<w:u w:val="single"/>' : '')
  + '</w:rPr><w:t xml:space="preserve">' + t + '</w:t></w:r>';
const tab = '<w:r><w:tab/></w:r>';
const p = (...behy) => '<w:p><w:pPr><w:pStyle w:val="Bezmezer"/></w:pPr>' + behy.join('') + '</w:p>';
const tbl = (...radky) => '<w:tbl>' + radky.map(c => '<w:tr>' + c.map(x => '<w:tc><w:tcPr/>' + x + '</w:tc>').join('') + '</w:tr>').join('') + '</w:tbl>';
const POPISKY = {
  cz: ['Datum:', 'Název akce:', 'Číslo nabídky:', 'Adresa stavby:', 'STUDIE PROVEDITELNOSTI (ST):'],
  en: ['Date:', 'Project name:', 'Tender number:', 'Site address:', 'FEASIBILITY STUDY (ST)'],
};
const casti = L => {
  const [D, N, C, A, S] = POPISKY[L];
  return {
    objednatel: p(r('Objednatel:', { u: true }), r(' '), tab, r('{{OBJEDNATEL}}')),
    datum: p(r(D + ' {{DATUM}}', { u: true }), r(''), tab, tab),
    nazev: p(r(N + ' {{NAZEV_AKCE}} ', { b: true, u: true }), r(' '), tab, r('{{PROJ_TITUL_STUDIE}}', { b: true }), r(' ', { b: true })),
    titul: p(r('{{PROJ_TITUL_CINNOSTI}}', { b: true }), r('', { b: true })),
    cislo: p(r(C + '{{CISLO_NABIDKY}}', { u: true }), tab),
    adresa: p(r(A, { u: true }), tab, tab, tab, r('{{ADRESA}} ', { b: true })),
    st: tbl([p(r(S, { b: true })), p()], [p(r('ST')), p(r('Studie…'))]),
    sp: p(r('CENA ZA STUDII PROVEDITELNOSTI (SP):', { b: true })),
    predani: L === 'cz'
      ? p(r('Dokumentace bude zaslána v elektronické podobě objednavateli na emailovou '), r('adresu. Objednavatel má po předání díla 5 pracovních dní na případnou kontrolu a připomínky.'))
      : p(r('The documentation will be sent to the client electronically.')),
    dalsi: p(r('{{PROJ_DALSI_UJEDNANI_NAZEV}}')),
    dpz: p(r('{{PROJ_DPZ_UVOD}}')),
  };
};
const doc = telo => '<?xml version="1.0"?><w:document><w:body>' + telo + '<w:sectPr/></w:body></w:document>';
const sloz = (L, vynech, navic) => { const c = casti(L); return doc(Object.keys(c).filter(k => k !== vynech).map(k => c[k] + (k === navic ? c[k] : '')).join('')); };
const tb = VS.textBehu;
/* text odstavců s tabulátory (⇥) */
const odst = x => (x.match(/<w:p>[\s\S]*?<\/w:p>/g) || []).map(q => (q.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:tab\/>/g) || [])
  .map(t => (t === '<w:tab/>' ? '⇥' : t.replace(/<[^>]+>/g, ''))).join(''));
const chybaZ = (x, L) => { try { VS.projV11(x, L || 'cz'); return ''; } catch (er) { return er.message; } };

const v10 = sloz('cz');
let v11 = '', e = '';
try { v11 = VS.projV11(v10, 'cz'); } catch (x) { e = x.message; }
test('v11 CZ: bez chyby', !e, e);
const o = odst(v11);
test('v11: Datum ⇥ hodnota', o.indexOf('Datum:⇥{{DATUM}}') >= 0, o.slice(0, 6));
test('v11: Název akce ⇥ hodnota, bez titulu', o.indexOf('Název akce:⇥{{NAZEV_AKCE}}') >= 0 && !/PROJ_TITUL/.test(v11), o.slice(0, 6));
test('v11: Číslo nabídky ⇥ hodnota', o.indexOf('Číslo nabídky:⇥{{CISLO_NABIDKY}}') >= 0, o);
test('v11: Adresa stavby ⇥ hodnota', o.indexOf('Adresa stavby:⇥{{ADRESA}}') >= 0, o);
test('v11: odstavec titulu {{PROJ_TITUL_CINNOSTI}} pryč', !o.some(t => /^\s*$/.test(t) && false) && o.filter(t => /TITUL/.test(t)).length === 0);
test('v11: řádek Objednatel beze změny', v11.indexOf(casti('cz').objednatel) >= 0);
const behSymbolu = s => (v11.match(new RegExp('<w:r><w:rPr>((?:(?!</w:rPr>).)*)</w:rPr><w:t[^>]*>\\{\\{' + s + '\\}\\}</w:t></w:r>')) || [])[1] || '';
const behPopisku = t => (v11.match(new RegExp('<w:r><w:rPr>((?:(?!</w:rPr>).)*)</w:rPr><w:t[^>]*>' + t + '</w:t></w:r>')) || [])[1] || null;
test('v11: hodnoty nejsou podtržené', ['DATUM', 'NAZEV_AKCE', 'CISLO_NABIDKY', 'ADRESA'].every(s => behSymbolu(s) && behSymbolu(s).indexOf('<w:u ') < 0),
  ['DATUM', 'NAZEV_AKCE', 'CISLO_NABIDKY', 'ADRESA'].map(behSymbolu));
test('v11: popisky podtržené', ['Datum:', 'Název akce:', 'Číslo nabídky:', 'Adresa stavby:'].every(t => (behPopisku(t) || '').indexOf('<w:u w:val="single"/>') >= 0));
test('v11: název akce tučně, 14 b., verzálkami', /<w:b\/>/.test(behSymbolu('NAZEV_AKCE')) && /<w:caps\/>/.test(behSymbolu('NAZEV_AKCE')) && /w:sz w:val="28"/.test(behSymbolu('NAZEV_AKCE')));
test('v11: číslo nabídky a adresa tučně, datum ne', /<w:b\/>/.test(behSymbolu('CISLO_NABIDKY')) && /<w:b\/>/.test(behSymbolu('ADRESA')) && !/<w:b\/>/.test(behSymbolu('DATUM')));
test('v11: hlavička s visacím odsazením 3540 (sloupec hodnot jako u Objednatele)',
  (v11.match(/<w:ind w:left="3540" w:hanging="3540"\/>/g) || []).length === 4);
const t11 = tb(v11);
test('v11: rozsah studie „(SP):" a buňka „SP"', t11.indexOf('STUDIE PROVEDITELNOSTI (SP):') >= 0 && t11.indexOf('(ST)') < 0 && o.indexOf('SP') >= 0 && o.indexOf('ST') < 0, o);
test('v11: objednatel místo objednavatel (i přes hranici běhů)',
  t11.indexOf('objednateli na e-mailovou adresu. Objednatel má') >= 0 && !/objednavatel/i.test(t11), t11);
test('v11: symboly = v10 bez titulu', JSON.stringify(dg.klicePlaceholderu(v11).sort())
  === JSON.stringify(dg.klicePlaceholderu(v10).filter(k => !/^PROJ_TITUL_/.test(k)).sort()));
test('v11: chyby XML žádné (párové značky)', (v11.match(/<w:p>/g) || []).length === (v11.match(/<\/w:p>/g) || []).length);

/* jazyková verze: popisek v jazyce souboru, bez věty o objednateli */
{
  let en = '', ee = '';
  try { en = VS.projV11(sloz('en'), 'en'); } catch (x) { ee = x.message; }
  const oe = odst(en);
  test('v11 EN: bez chyby', !ee, ee);
  test('v11 EN: Date / Project name / Tender number / Site address ⇥ hodnota',
    ['Date:⇥{{DATUM}}', 'Project name:⇥{{NAZEV_AKCE}}', 'Tender number:⇥{{CISLO_NABIDKY}}', 'Site address:⇥{{ADRESA}}'].every(t => oe.indexOf(t) >= 0), oe);
  test('v11 EN: FEASIBILITY STUDY (SP), buňka SP', tb(en).indexOf('FEASIBILITY STUDY (SP)') >= 0 && oe.indexOf('SP') >= 0);
}

test('v11: podruhé → chyba (už je v11)', /není PROJ v7–v10, nebo už je v11/.test(chybaZ(v11)));
test('v11: vstup bez DALŠÍ UJEDNÁNÍ → chyba', /PROJ v9/.test(chybaZ(sloz('cz', 'dalsi'))));
test('v11: dva odstavce s {{DATUM}} → chyba, nic se nehádá', /právě jeden odstavec hlavičky/.test(chybaZ(sloz('cz', null, 'datum'))));
test('v11: titul dvakrát → chyba', /právě jeden odstavec \{\{PROJ_TITUL_CINNOSTI\}\}/.test(chybaZ(sloz('cz', null, 'titul'))));
test('v11: CZ bez věty „objednavateli…" → chyba', /objednavateli/.test(chybaZ(sloz('cz', 'predani'))));
test('v11: text za hodnotou → chyba', /zbyl text/.test(chybaZ(v10.replace('{{CISLO_NABIDKY}}', '{{CISLO_NABIDKY}} navíc'))));

/* ---- 2) kontrola šablony: titul vyřazen záměrně ---- */
{
  const rz = SO.sablonaSymbolyRozdil(dg.klicePlaceholderu(v10), dg.klicePlaceholderu(v11), 'nabidkaProj');
  test('kontrola: v10 → v11 bez varování „chybí symboly"', rz.ubylo.length === 0 && rz.vyrazeno.join() === 'PROJ_TITUL_CINNOSTI,PROJ_TITUL_STUDIE', rz);
  const rzEn = SO.sablonaSymbolyRozdil(dg.klicePlaceholderu(v10), dg.klicePlaceholderu(v11), 'nabidkaProj_en');
  test('kontrola: totéž pro nabidkaProj_en', rzEn.ubylo.length === 0, rzEn);
  const rzOck = SO.sablonaSymbolyRozdil(['PROJ_TITUL_STUDIE'], [], 'nabidka');
  test('kontrola: u jiného typu šablony se varuje dál', rzOck.ubylo.join() === 'PROJ_TITUL_STUDIE', rzOck);
}

/* ---- 3) aplikace: zkratka SP ---- */
{
  const def = NP.NABIDKA_PROJ_DEF || [];
  test('online nabídka: nadpis „STUDIE PROVEDITELNOSTI (SP)"', def.some(b => b.nadpis === 'STUDIE PROVEDITELNOSTI (SP)') && !def.some(b => /\(ST\)/.test(b.nadpis || '')));
  const kl = require('./kryci_proj.js');
  const kc = kl.KRYCI_PROJ_CINNOSTI || global.KRYCI_PROJ_CINNOSTI;
  test('krycí list PROJ: „Studie proveditelnosti (SP)"', !!kc && kc.some(x => x[0] === 'studie' && x[1] === 'Studie proveditelnosti (SP)'), kc);
  const sekce = ((EP.DEFAULT_ZADANI_PROJ || {}).sekce || []).find(s => s.key === 'studie');
  test('kalkulace PROJ: výchozí sekce „SP – STUDIE"', !!sekce && sekce.nazev === 'SP – STUDIE', sekce);
  ['STUDIE PROVEDITELNOSTI (SP)', 'SP – STUDIE', 'SP',
    'Dokumentace bude zaslána v elektronické podobě objednateli na e-mailovou adresu. Objednatel má po předání díla 5 pracovních dní na případnou kontrolu a připomínky. V případě, že v této lhůtě nebudou zaslány žádné připomínky, je dohodnuto, že je dílo převzato bez výhrad']
    .forEach(t => ['en', 'de', 'fr'].forEach(L => {
      const st = PR.trStav(t, L);
      test('slovník ' + L.toUpperCase() + ': „' + t.slice(0, 40) + '…"', st.prelozeno && !/ST\)|ST –/.test(st.text), st);
    }));
}

/* ---- 4) vyplnění v11 daty nabídky ---- */
{
  const z = zk.novaZakazka(); z.cislo = '2026 - OVP - CN - 935'; z.nazevAkce = 'Zaměření, studie proveditelnosti';
  const v = z.varianty[0]; v.data.proj.cenik = ZC.zkusebniCenikProj();
  const d = NP.nabidkaProjData(z, v, 'cz');
  const x = dg.nahradPlaceholdery(v11, d.placeholders);
  const ox = odst(x);
  test('vyplněno: „Název akce:⇥<název>" (verzálky dělá Word vlastností písma)', ox.indexOf('Název akce:⇥Zaměření, studie proveditelnosti') >= 0, ox.slice(0, 6));
  test('vyplněno: „Číslo nabídky:⇥2026-OVP-CN-935"', ox.indexOf('Číslo nabídky:⇥2026-OVP-CN-935') >= 0, ox);
  test('vyplněno: bez titulu „Navazující…" a bez symbolů', !/Navazující|\{\{/.test(tb(x)), tb(x).slice(0, 200));
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
