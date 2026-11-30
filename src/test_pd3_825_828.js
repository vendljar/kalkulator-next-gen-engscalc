/* PD3 (30. 11. 2026) — jádro dávky:
 *   #825 (K70-B1): dialogy Prodáno / Odemčení prodeje / Odemknutí odeslané
 *     nabídky (a „Varianta … je uzamčená“, „Prodaná varianta … je teď řídící“)
 *     u zakázky jen PROJ ukazovaly předlohu čísla OCK „2026 - OPR - CN - “;
 *     teď variantaCisloDialog = číslo podle dokumentu zámku (jako lišta, K58-N1).
 *   #828: online nabídka PROJ „je možné naši STUDII…“ neodpovídala klíči slovníku
 *     „naší“ → v EN/DE/FR zůstala česky. Český text beze změny; překlad (trPd3)
 *     jen u neodeslané a odeslané po PD3 (značka pd3Tisk ve snímku podmínek PROJ);
 *     stará odeslaná se dotiskne, jak odešla.
 *   #826 (jádro): záznam ověření fáze v prodeji (prodPdFazeOciste, prodOciste,
 *     prodPdFazeText) — server testuje netlify/test_pd3_826_faze.mjs.
 * Pojistka: před PD3 chybí variantaCisloDialog, trPd3 a prodPdFazeOciste,
 * dialogy volají variantaCislo, věta EN zůstane česky → sada padá.
 * Smyšlené údaje, zkušební ceník. Spuštění: node src/test_pd3_825_828.js */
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
const OBJ = nacti('./objednane.js');
global.NAST = { firma: global.firmaDefault() };

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };
const fn = (x) => (typeof global[x] === 'function' ? global[x] : () => undefined);

/* ---------- #825: číslo v dialozích ---------- */
console.log('===== #825 číslo varianty v dialozích =====');
const dialog = fn('variantaCisloDialog');
{
  /* Kalkulace jen PROJ z webhooku: OCK jen předloha, PROJ CN-437. */
  const z = zk.novaZakazka(); z.projHlavicka.cislo = 'CN-437';
  const v = z.varianty[0];
  test('(příprava) variantaCislo = předloha OCK', /CN - $/.test(ZM.variantaCislo(z, v)),
    ZM.variantaCislo(z, v));
  test('nezamčená varianta → variantaCislo (beze změny)', dialog(z, v) === ZM.variantaCislo(z, v), dialog(z, v));
  for (const typ of ['nabidkaProj', 'nabidkaProjTisk', 'sodProj']) {
    v.zamek = { zamceno: true, typ, cislo: 'CN-437' };
    test('zámek ' + typ + ' (jen PROJ) → CN-437', dialog(z, v) === 'CN-437', dialog(z, v));
  }
  v.zamek = { zamceno: true, typ: 'nabidkaProjTisk', cislo: ZM.variantaCislo(z, v), cisloPapir: true };   // starý zámek s předlohou
  test('starý zámek PROJ s předlohou → dialog i tak CN-437', dialog(z, v) === 'CN-437', dialog(z, v));
  z.varianty.push(Object.assign(JSON.parse(JSON.stringify(v)), { id: 'v2', nazev: 'B', pripona: 2 }));
  const w = z.varianty[1];
  test('druhá varianta jen PROJ → CN-437.<přípona>', /^CN-437\.\d$/.test(dialog(z, w)), dialog(z, w));
  v.zamek = { zamceno: false, typ: 'nabidkaProjTisk' };
  test('odemčená varianta (zamceno false) → variantaCislo', dialog(z, v) === ZM.variantaCislo(z, v));
}
{
  const k = zk.novaZakazka(); k.cislo = '2026 - OPR - CN - 0496'; k.projHlavicka.cislo = 'CN-999';
  const v = k.varianty[0];
  v.zamek = { zamceno: true, typ: 'nabidka', cislo: ZM.variantaCislo(k, v) };
  test('OCK zámek → číslo OCK (beze změny)', dialog(k, v) === '2026 - OPR - CN - 0496', dialog(k, v));
  v.zamek.typ = 'nabidkaProjTisk';
  test('kombinovaná s číslem OCK, zámek PROJ → číslo OCK (beze změny)', dialog(k, v) === ZM.variantaCislo(k, v), dialog(k, v));
}
{
  const sod = fs.readFileSync(__dirname + '/ui/sod_ui.js', 'utf8');
  const zam = fs.readFileSync(__dirname + '/ui/zamek_ui.js', 'utf8');
  test('dialog Odemčení prodeje volá variantaCisloDialog', /dotaz\('Odemčení prodeje varianty ' \+ variantaCisloDialog\(ZAK, p\.v\)/.test(sod));
  test('dialog Prodáno volá variantaCisloDialog', /potvrd\('Označit variantu ' \+ variantaCisloDialog\(ZAK, v\) \+ ' jako PRODANOU/.test(sod));
  test('zpráva „Prodaná varianta … je teď řídící“ volá variantaCisloDialog', /'Prodaná varianta ' \+ variantaCisloDialog\(ZAK, v\)/.test(sod));
  test('dialog Odemknutí odeslané nabídky volá variantaCisloDialog', /dotaz\('Odemknutí odeslané nabídky ' \+ variantaCisloDialog\(ZAK, v\)/.test(zam));
  test('dialog „Varianta … je uzamčená“ volá variantaCisloDialog', /const cislo = variantaCisloDialog\(ZAK, v\);/.test(zam));
}

/* ---------- #828: věta „naši STUDII…“ v EN/DE/FR ---------- */
console.log('===== #828 překlad věty o projednání studie =====');
const VETA = 'díky obsahu a zpracování je možné naši STUDII PROVEDITELNOSTI projednat v této fázi na odboru památkové péče HMP';
const KLIC = 'díky obsahu a zpracování je možné naší STUDII PROVEDITELNOSTI projednat v této fázi na odboru památkové péče HMP';
test('věta v NABIDKA_PROJ_DEF zůstává česky beze změny („naši“, 4. pád)', JSON.stringify(NP.NABIDKA_PROJ_DEF).includes(VETA));
test('heslo „naši“ NENÍ v PREKLAD (otisk slovníku v zámku se nemění)', !Object.prototype.hasOwnProperty.call(PR.PREKLAD, VETA)
  && Object.prototype.hasOwnProperty.call(PR.PREKLAD, KLIC));
const trPd3 = fn('trPd3');
for (const [L, i] of [['en', 0], ['de', 1], ['fr', 2]])
  test('trPd3 ' + L + ' = překlad hesla „naší“', trPd3(VETA, L, true) === PR.PREKLAD[KLIC][i], trPd3(VETA, L, true));
test('trPd3 bez značky = tr (věta česky, jako dřív)', trPd3(VETA, 'en', false) === PR.tr(VETA, 'en') && PR.tr(VETA, 'en') === VETA);
test('trPd3 cz = originál', trPd3(VETA, 'cz', true) === VETA);
test('podminkySnimek nese značku pd3Tisk', PD.podminkySnimek(global.NAST.firma, ['nabidkaProj']).pd3Tisk === 1);

const zakazka = () => {
  const z = zk.novaZakazka();
  z.cislo = '2026 - OPR - OVP - 8280'; z.nazevAkce = 'TEST #828';
  const v = z.varianty[0];
  v.data.proj.cenik = ZC.zkusebniCenikProj(); v.data.proj.cenik.kurzEurKc = 25;
  v.data.proj.cenik.fixy = Object.assign({}, v.data.proj.cenik.fixy || {}, { pamatkari: 9000, uzemniRozvoj: 3000 });
  v.data.proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = ['studie', 'projednani'].indexOf(s.key) < 0; }));
  return { z, v };
};
const text = (d) => JSON.stringify(d.bloky);
const zamkni = (v, znacka) => {
  ZM.zamkniVariantu(v, { typ: 'nabidkaProjTisk', kdy: '2026-11-30T10:00:00.000Z', cislo: 'x',
    vysledek: ZM.zamekVysledekSpocti(v, JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8')), 'test') });
  v.data.kryciProj = v.data.kryciProj || {};
  v.data.kryciProj.zmrazenoPodminky = PD.podminkySnimek(global.NAST.firma, ['nabidkaProj']);
  if (!znacka) delete v.data.kryciProj.zmrazenoPodminky.pd3Tisk;   // odeslaná před PD3
};
{
  const { z, v } = zakazka();
  const cz = text(NP.nabidkaProjData(z, v, 'cz'));
  test('neodeslaná CZ: věta česky beze změny', cz.includes(VETA), cz.slice(0, 200));
  for (const [L, i] of [['en', 0], ['de', 1], ['fr', 2]]) {
    const t = text(NP.nabidkaProjData(z, v, L));
    test('neodeslaná ' + L.toUpperCase() + ': věta přeložená (ne česky)', t.includes(PR.PREKLAD[KLIC][i]) && !t.includes(VETA), t.slice(0, 200));
  }
}
{
  const { z, v } = zakazka();
  zamkni(v, false);
  test('odeslaná PŘED PD3 (bez pd3Tisk) EN: věta zůstává česky jako při odeslání', text(NP.nabidkaProjData(z, v, 'en')).includes(VETA));
  test('odeslaná před PD3 CZ: beze změny', text(NP.nabidkaProjData(z, v, 'cz')).includes(VETA));
}
{
  const { z, v } = zakazka();
  zamkni(v, true);
  const t = text(NP.nabidkaProjData(z, v, 'en'));
  test('odeslaná PO PD3 (pd3Tisk) EN: věta přeložená', t.includes(PR.PREKLAD[KLIC][0]) && !t.includes(VETA));
}

/* ---------- #826 (jádro): záznam ověření fáze ---------- */
console.log('===== #826 záznam ověření fáze v prodeji =====');
const T826 = 'Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem';
test('text upozornění doslova (J. V. 30. 11.)', OBJ.PROD_PD_FAZE_VRACENA === T826);
const oc = fn('prodPdFazeOciste');
test('prodPdFazeOciste: platný tvar projde, cizí pole pryč', JSON.stringify(oc({ stav: 'vracena', cil: 26, dal: [27, 'x', -1], kdy: 'k', jine: 1 }))
  === JSON.stringify({ stav: 'vracena', cil: 26, dal: [27], kdy: 'k' }));
test('prodPdFazeOciste: deal jen jako číslo dealu (revize Fable N1)', oc({ stav: 'overuje', cil: 26, deal: '1034' }).deal === '1034'
  && !('deal' in oc({ stav: 'overuje', cil: 26, deal: 'x<b>' })) && !('deal' in oc({ stav: 'overuje', cil: 26, deal: 1034 })));
test('prodPdFazeOciste: neznámý stav / bez cíle / pole → null', oc({ stav: 'hotovo', cil: 26 }) === null && oc({ stav: 'overuje' }) === null
  && oc([]) === null && oc(null) === null);
const pr = (pd) => ({ datum: '2026-11-30', kdo: 'a', kdy: 'b', pipedrive: pd });
test('prodOciste drží faze u zapsano', !!OBJ.prodOciste(pr({ stav: 'zapsano', kdy: 'x', faze: { stav: 'overuje', cil: 26 } })).pipedrive.faze);
test('prodOciste zahodí faze u chyba / ceka', !OBJ.prodOciste(pr({ stav: 'chyba', kdy: 'x', faze: { stav: 'overuje', cil: 26 } })).pipedrive.faze
  && !OBJ.prodOciste(pr({ stav: 'ceka', kdy: 'x', faze: { stav: 'overuje', cil: 26 } })).pipedrive.faze);
const ft = fn('prodPdFazeText');
test('prodPdFazeText: vracena = text J. V.; overuje / overena = krátká věta; bez faze = ""',
  ft(pr({ stav: 'zapsano', faze: { stav: 'vracena', cil: 26 } })) === T826
  && ft(pr({ stav: 'zapsano', faze: { stav: 'overuje', cil: 26 } })) === 'fáze dealu se ověřuje'
  && ft(pr({ stav: 'zapsano', faze: { stav: 'overena', cil: 26 } })) === 'fáze dealu ověřena'
  && ft(pr({ stav: 'zapsano' })) === '' && ft(pr({ stav: 'chyba', faze: { stav: 'vracena', cil: 26 } })) === '');
test('uložení klientem (prodServer) drží faze z uložené verze', (() => {
  const stara = zk.novaZakazka(); const v = stara.varianty[0];
  v.zamek = { zamceno: true, typ: 'nabidka', kdy: '2026-11-30T09:00:00.000Z' };
  v.prodano = { datum: '2026-11-30', kdo: 'a@priklad.cz', kdy: '2026-11-30T10:00:00.000Z',
    pipedrive: { stav: 'zapsano', kdy: '2026-11-30T10:00:01.000Z', faze: { stav: 'vracena', cil: 26, dal: [] } } };
  const nova = JSON.parse(JSON.stringify(stara));
  nova.varianty[0].prodano.pipedrive.faze = { stav: 'overena', cil: 99, dal: [] };   // podvrh z prohlížeče
  const e = OBJ.prodServer(stara, nova, { role: 'Obchodník', email: 'a@priklad.cz' }, {});
  const f = nova.varianty[0].prodano.pipedrive.faze;
  return !e && f && f.stav === 'vracena' && f.cil === 26;
})());

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
