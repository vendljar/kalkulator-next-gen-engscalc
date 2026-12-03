/* Test sleva.js (ZAK-10) – vyhodnocení stropů/marže + propis schválené slevy do nabídky. */
const fs = require('fs');
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
global.vypocet = eng.vypocet; global.DEFAULT_ZADANI = eng.DEFAULT_ZADANI; global.DEFAULT_CENIK = ZC.zkusebniCenik();
const ep = require('./engine_proj.js');
global.DEFAULT_ZADANI_PROJ = ep.DEFAULT_ZADANI_PROJ; global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const tsm = require('./techspec.js');
global.TECHSPEC_DEF = tsm.TECHSPEC_DEF; global.tsHodnota = tsm.tsHodnota; global.DEFAULT_TECHSPEC = tsm.DEFAULT_TECHSPEC;
const zk = require('./zakazka.js');
const sl = require('./sleva.js');
Object.assign(global, sl);
global.slevaPodil = sl.slevaPodil; global.slevaDefault = sl.slevaDefault;
const { nabidkaData } = require('./nabidka.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info || ''); } };
const JEKLY = JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8'));
/* UKÁZKOVÁ slevová politika. Kolik smí která role dát bez schválení a pod
 * jakou marži se nesmí jít je obchodní tajemství – skutečná čísla leží ve
 * složce _DB (_program.json) a do repozitáře nepatří ani jako testovací
 * vzorek. Testy níž se na hodnoty odkazují přes tyhle konstanty, aby šlo
 * vzorek vyměnit a nemuselo se přepisovat dvacet očekávání. */
const STROP_OBCH = 5;      // %
const STROP_REDITEL = 15;  // %
const nast = {
  minMarze: 0.10,
  stropy: {
    'Obchodník': STROP_OBCH / 100, 'Vedoucí obchodu': 0.10,
    'Obchodní ředitel': STROP_REDITEL / 100, 'Jednatel': 1,
  },
};
const DO_STROPU = STROP_OBCH;          // přesně na stropu obchodníka
const NAD_STROP = STROP_OBCH + 2;      // nad ním, ale pod stropem ředitele

const zak = zk.novaZakazka();
zak.cislo = '2026-OPR-CN-9001'; zak.varianty[0].data.ock.fixes = true;
const v = zak.varianty[0];
const r = eng.vypocet(v.data.ock.zadani, v.data.cenik, JEKLY, true);
const zaklad = r.souhrn.zakladCena, naklad = r.souhrn.zakladNaklad;
console.log('   (základ ' + Math.round(zaklad) + ' Kč, náklad ' + Math.round(naklad) + ' Kč, marže '
  + (Math.round((zaklad - naklad) / zaklad * 1000) / 10) + ' %)');

// 1) bez slevy
const v0 = sl.slevaVyhodnot(zaklad, naklad, { procenta: 0, role: 'Obchodník' }, nast);
test('0 % → prázdný stav', v0.stav === '' && v0.slevaKc === 0);

// 2) do stropu role → auto
const v3 = sl.slevaVyhodnot(zaklad, naklad, { procenta: DO_STROPU, role: 'Obchodník' }, nast);
test('sleva na stropu obchodníka → schváleno automaticky', v3.stav === 'schváleno automaticky', v3.stav);

// 3) nad strop role, marže ok → čeká
const v5 = sl.slevaVyhodnot(zaklad, naklad, { procenta: NAD_STROP, role: 'Obchodník' }, nast);
test('nad strop obchodníka → čeká na schválení', v5.stav === 'čeká na schválení', v5.stav);
// stejná sleva vyšší rolí projde automaticky
const v5r = sl.slevaVyhodnot(zaklad, naklad, { procenta: NAD_STROP, role: 'Obchodní ředitel' }, nast);
test('táž sleva pod stropem ředitele → schváleno automaticky', v5r.stav === 'schváleno automaticky', v5r.stav);

// 4) ztráta → zamítnuto (i pro jednatele bez limitu %); SM8 #864: dřív „pod min. marží"
const vBig = sl.slevaVyhodnot(zaklad, naklad, { procenta: 40, role: 'Jednatel' }, nast);
test('40 % → ztráta → zamítnuto', vBig.stav === 'zamítnuto' && vBig.podMarzi && vBig.ztrata, vBig.stav + ' marže ' + vBig.marzePoSleve);

// 4b) SM8 #864: mez marže jako hranice schvalování
{
  const nastVed = { minMarze: 0.10, stropy: { 'Obchodník': 1, 'Vedoucí': 1, 'Administrátor': 1 } };
  const pMez = sl.slevaMaxProMarzi(zaklad, naklad, 0.10);
  test('SM8: p8 = 1 − náklad / (cena × (1 − m))', Math.abs(pMez - (1 - naklad / (zaklad * 0.9))) < 1e-12, pMez);
  test('SM8: mez z ukázky J. V. (1 000 000 / 800 000 / 8 %) = 13,04 %',
    Math.abs(sl.slevaMaxProMarzi(1000000, 800000, 0.08) - (1 - 800000 / 920000)) < 1e-12);
  test('SM8: bez ceny je mez 0, náklad nad cenou taky 0',
    sl.slevaMaxProMarzi(0, 10, 0.08) === 0 && sl.slevaMaxProMarzi(100, 120, 0.08) === 0);
  test('SM8: konstanta ztráty je 0 a vedení jsou dvě role',
    sl.SLEVA_MEZ_ZTRATY === 0 && sl.SLEVA_ROLE_POD_MEZI.join(',') === 'Vedoucí,Administrátor');
  const pod = (pMez * 100) + 0.5;                       // těsně pod mezí, nad ztrátou
  const vO = sl.slevaVyhodnot(zaklad, naklad, { procenta: pod, role: 'Obchodník' }, nastVed);
  test('SM8: obchodník pod mezí (ve stropu) → čeká, ne zamítnuto',
    vO.stav === 'čeká na schválení' && vO.podMarzi && !vO.ztrata, JSON.stringify(vO));
  const vV = sl.slevaVyhodnot(zaklad, naklad, { procenta: pod, role: 'Vedoucí' }, nastVed);
  test('SM8: vedoucí pod mezí ve stropu → schváleno automaticky', vV.stav === 'schváleno automaticky', vV.stav);
  const vVn = sl.slevaVyhodnot(zaklad, naklad, { procenta: pod, role: 'Vedoucí' }, { ...nastVed, stropy: { 'Vedoucí': 0.01 } });
  test('SM8: vedoucí pod mezí nad svým stropem → čeká', vVn.stav === 'čeká na schválení', vVn.stav);
  const vNa = sl.slevaVyhodnot(zaklad, naklad, { procenta: pMez * 100, role: 'Obchodník' }, nastVed);
  test('SM8: přesně na mezi není pod mezí', !vNa.podMarzi && vNa.stav === 'schváleno automaticky', JSON.stringify(vNa));
  test('SM8: prázdná kalkulace (cena i náklad 0) není ztráta, náklad bez ceny ano',
    !sl.slevaVyhodnot(0, 0, { procenta: 3, role: 'Obchodník' }, nastVed).ztrata
    && sl.slevaVyhodnot(0, 10, { procenta: 3, role: 'Obchodník' }, nastVed).ztrata);
  const zt = Math.ceil(sl.slevaMaxProMarzi(zaklad, naklad, 0) * 100) + 2;
  test('SM8: ztráta — obchodník i vedoucí zamítnuto, administrátor ve stropu automaticky',
    sl.slevaVyhodnot(zaklad, naklad, { procenta: zt, role: 'Obchodník' }, nastVed).stav === 'zamítnuto'
    && sl.slevaVyhodnot(zaklad, naklad, { procenta: zt, role: 'Vedoucí' }, nastVed).stav === 'zamítnuto'
    && sl.slevaVyhodnot(zaklad, naklad, { procenta: zt, role: 'Administrátor' }, nastVed).stav === 'schváleno automaticky');
  test('SM8: výsledek nese pMez a pZtrata', Math.abs(vO.pMez - pMez) < 1e-12 && vO.pZtrata > vO.pMez, JSON.stringify(vO));
  /* Revize SM8 R4: limit bez schválení = menší ze stropu role a meze marže. */
  const stropy = { minMarze: 0.10, stropy: { 'Obchodník': 0.02, 'Vedoucí': 1, 'Administrátor': 0.5 } };
  const lO = sl.slevaMaxBezSchvaleni(zaklad, naklad, 'Obchodník', stropy);
  test('revize SM8 R4: obchodník s nízkým stropem — limit je strop', lO.max === 0.02 && lO.duvod === 'strop', JSON.stringify(lO));
  const lO2 = sl.slevaMaxBezSchvaleni(zaklad, naklad, 'Obchodník', { ...stropy, stropy: { 'Obchodník': 1 } });
  test('revize SM8 R4: obchodník s vysokým stropem — limit je mez marže',
    Math.abs(lO2.max - pMez) < 1e-12 && lO2.duvod === 'mez', JSON.stringify(lO2));
  const lV = sl.slevaMaxBezSchvaleni(zaklad, naklad, 'Vedoucí', stropy);
  test('revize SM8 R4: vedoucí — mez ho neváže, limit je hranice ztráty',
    Math.abs(lV.max - sl.slevaMaxProMarzi(zaklad, naklad, 0)) < 1e-12 && lV.duvod === 'ztrata', JSON.stringify(lV));
  const lA = sl.slevaMaxBezSchvaleni(zaklad, naklad, 'Administrátor', stropy);
  test('revize SM8 R4: administrátor — jen jeho strop', lA.max === 0.5 && lA.duvod === 'strop', JSON.stringify(lA));
  test('revize SM8 R4: bez ceny 0 % (obchodník)', sl.slevaMaxBezSchvaleni(0, 0, 'Obchodník', { ...stropy, stropy: { 'Obchodník': 1 } }).max === 0);
}

// 5) slevaPodil aplikuje jen schválené
test('podíl: čeká = 0', sl.slevaPodil({ procenta: 5, stav: 'čeká na schválení' }) === 0);
test('podíl: auto = 0.05', Math.abs(sl.slevaPodil({ procenta: 5, stav: 'schváleno automaticky' }) - 0.05) < 1e-9);
test('podíl: schváleno = 0.1', Math.abs(sl.slevaPodil({ procenta: 10, stav: 'schváleno' }) - 0.1) < 1e-9);

// 6) propis do nabídky
const parse = s => parseFloat(String(s).replace(/[^\d,]/g, '').replace(',', '.'));
const dBez = nabidkaData(zak, v, JEKLY);
const cenaBez = parse(dBez.placeholders.CENA_BEZ_DPH);
v.data.sleva = { procenta: 10, role: 'Obchodní ředitel', stav: 'schváleno' };
const dSleva = nabidkaData(zak, v, JEKLY);
const cenaSleva = parse(dSleva.placeholders.CENA_BEZ_DPH);
test('schválená 10% sníží cenu nabídky ~o 10 %', Math.abs(cenaSleva - cenaBez * 0.9) < 2, cenaBez + ' → ' + cenaSleva);
test('placeholder SLEVA_PROC = 10', dSleva.placeholders.SLEVA_PROC === '10', dSleva.placeholders.SLEVA_PROC);
test('placeholder CENA_PRED_SLEVOU = původní', Math.abs(parse(dSleva.placeholders.CENA_PRED_SLEVOU) - cenaBez) < 2);
// neschválená sleva se NEpropíše
v.data.sleva = { procenta: 10, role: 'Obchodník', stav: 'čeká na schválení' };
test('čekající sleva cenu nemění', Math.abs(parse(nabidkaData(zak, v, JEKLY).placeholders.CENA_BEZ_DPH) - cenaBez) < 2);


/* ---------- zjednodušení rolí (2. 8. 2026) ----------
 * „Zatím bych role zjednodušil na obchodník, vedoucí a administrátor."
 * Starší data (zakázky, _nastaveni.json, _program.json) nesou čtyři původní
 * role — migrace je převádí a při sloučení dvou rolí do jedné bere vyšší
 * strop, aby se nikomu potichu nesnížilo oprávnění, které už měl. */
test('výchozí role jsou tři', Array.isArray(ROLE_VYCHOZI)
  && ROLE_VYCHOZI.join('|') === 'Obchodník|Vedoucí|Administrátor');
test('stará role se převede', roleMigruj('Vedoucí obchodu') === 'Vedoucí'
  && roleMigruj('Obchodní ředitel') === 'Vedoucí' && roleMigruj('Jednatel') === 'Administrátor');
test('nová i neznámá role projde beze změny', roleMigruj('Obchodník') === 'Obchodník'
  && roleMigruj('Externista') === 'Externista');
test('seznam rolí se převede bez duplicit a se zachováním pořadí',
  roleMigrujSeznam(['Obchodník', 'Vedoucí obchodu', 'Obchodní ředitel', 'Jednatel']).join('|')
    === 'Obchodník|Vedoucí|Administrátor');
test('stropy: při sloučení rolí platí vyšší strop', (() => {
  const s2 = stropyMigruj({ 'Obchodník': 0.05, 'Vedoucí obchodu': 0.10, 'Obchodní ředitel': 0.15, 'Jednatel': 1 });
  return s2['Vedoucí'] === 0.15 && s2['Administrátor'] === 1 && s2['Obchodník'] === 0.05
    && !('Vedoucí obchodu' in s2) && !('Jednatel' in s2);
})());
test('stropy: neznámá role zůstává', stropyMigruj({ 'Externista': 0.02 })['Externista'] === 0.02);

/* migrace rolí při načtení starší zakázky: nezamčená varianta se převede,
 * zamčená zůstává jak odešla (je to doklad) */
{
  global.roleMigruj = sl.roleMigruj;   // v prohlížeči je globální díky buildu
  const zam = (typeof global.variantaUzamcena === 'function');
  const stara = JSON.parse(JSON.stringify(zk.novaZakazka()));
  stara.varianty[0].data.sleva = { procenta: 8, role: 'Obchodní ředitel',
    stav: 'schváleno', schvalitel: 'Jednatel' };
  const po = zk.importZakazka(stara);
  test('import převede roli slevy nezamčené varianty',
    po.varianty[0].data.sleva.role === 'Vedoucí'
    && po.varianty[0].data.sleva.schvalitel === 'Administrátor',
    JSON.stringify(po.varianty[0].data.sleva));
}

console.log(fail ? `\n${fail} CHYB` : '\nVŠECHNY TESTY SLEVA OK');
process.exit(fail ? 1 : 0);
