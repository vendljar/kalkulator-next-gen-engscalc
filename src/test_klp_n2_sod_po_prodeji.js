/* ============================================================
 * KLP — KL-N2 (#845): SoD pole krycího listu po prodeji (J. V. 1. 12. 2026,
 * seznam navrhl poradce FABLE 2). Model zámku (src/zamek.js
 * ZAMEK_PRODANO_SOD_POLE, zamekProdanoVzdyVolne, zamekKryciPoleStav) a tentýž
 * model na serveru (zamekDataPorovnani — i hodnotyZakaznika u víc zákazníků).
 *  A) po prodeji: každé pole seznamu (OCK, PROJ) editovatelné;
 *  B) sousedé mimo seznam zmrazení (hodnota, záloha, splatnost, sazba DPH,
 *     termín dodání, plán plateb, Platba 1, ceny činností PROJ, odchylky);
 *  C) po prvním tisku SoD: seznam zmrazený, plná moc a kontaktní osoba
 *     zákazníka volné (B163, Z1-3) — i u prodané varianty;
 *  D) server (zamekDataPorovnani): změna pole seznamu není změna dokladu,
 *     změna souseda ano; totéž v hodnotyZakaznika vítěze i jiného zákazníka;
 *  E) zamčený výsledek a snímek odeslané nabídky se doplněním nemění (dotisk);
 *  F) otázka E (J. V. 1. 12.): zástupci zákazníka (ZAK.zastupci kontakty) po
 *     prodeji volní do tisku SoD; bankovní spojení a objednatel zmrazení.
 * Pojistka: před KL-N2 selže A (jen cisloSod / sodDatumPodpisu volné) a C
 * u prodané (plná moc a kontakt zmrazené).
 * Spuštění: node src/test_klp_n2_sod_po_prodeji.js
 * ============================================================ */
'use strict';
const path = require('path');
const CORE = ['build_info.js', 'nazvy_souboru.js', 'preklad.js', 'format.js', 'engine.js', 'vice_sachet.js', 'engine_proj.js', 'techspec.js',
  'zakazka.js', 'uloziste.js', 'zamek.js', 'vice_zakazniku.js', 'podminky.js', 'plan_plateb.js', 'nabidka.js', 'nabidka_proj.js', 'sod.js',
  'kryci.js', 'kryci_proj.js', 'objednane.js'];
CORE.forEach(f => { const m = require(path.join(__dirname, f)); if (m && typeof m === 'object') Object.assign(global, m); });

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + (info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 500))); } };
const kop = x => JSON.parse(JSON.stringify(x));

const SEZNAM = {
  kryci: ['cisloSod', 'sodDatumPodpisu', 'sodDphRezim', 'sodMistoPlneni', 'sodPokutaDenni',
    'objPodpisFirma', 'objPodpis2Jmeno', 'objPodpis2Funkce', 'objKopie1', 'objKopie2'],
  kryciProj: ['cisloSod', 'sodpSpravniPoplatky', 'sodpPokutaDenni',
    'objPodpisFirma', 'objPodpis2Jmeno', 'objPodpis2Funkce', 'objKopie1', 'objKopie2'],
};
const VZDY = { kryci: ['jmenoPrijmeni', 'kontaktZakaznikTel', 'kontaktZakaznikEmail'],
  kryciProj: ['jmenoPrijmeni', 'kontaktZakaznikTel', 'kontaktZakaznikEmail', 'pmZmocnitel', 'pmZmocnitelNarozen', 'pmZmocnitelBytem'] };
const SOUSEDE = { kryci: ['hodnotaBezDph', 'zaloha1', 'splatnostDni', 'sazbaDph', 'terminDodani', 'odchylky', 'zastSmluvniJmeno'],
  kryciProj: ['hodnotaBezDph', 'splatnostDni', 'sazbaDph', 'sodpPlatby', 'sodpPlatba1', 'cin_zamereni', 'odchylky', 'odpovednyJmeno'] };

test('seznam v kódu = seznam schválený poradcem (jediný zdroj pro klienta i server)',
  JSON.stringify(ZAMEK_PRODANO_SOD_POLE) === JSON.stringify(SEZNAM), ZAMEK_PRODANO_SOD_POLE);
const znamo = (list, id) => (list === 'kryci' ? KRYCI_SEKCE : KRYCI_PROJ_SEKCE).some(s => (s.pole || []).some(p => p && p.id === id));
test('všechna pole seznamu existují v krycím listu', Object.keys(SEZNAM).every(l => SEZNAM[l].every(id => znamo(l, id))),
  Object.keys(SEZNAM).map(l => SEZNAM[l].filter(id => !znamo(l, id))));

/* Odeslaná (zamčená se snímkem) a prodaná varianta. */
const z = novaZakazka();
z.cislo = '2026 - OPR - CN - 9851';
const v = z.varianty[0];
v.data.kryci = { hodnoty: { odchylky: 'Bez odchylek', objKopie1: '' } };
v.data.kryciProj = { hodnoty: {} };
zamkniVariantu(v, { typ: 'nabidka', kdy: '2026-11-30T10:00:00.000Z', kdo: 'Test', cislo: variantaCislo(z, v), snimek: zamekSnimekSpocti(v) });
const odeslana = kop(v);
v.prodano = { datum: '2026-12-01', kdo: 'obchodnik@priklad.cz' };
const st = (w, l, id) => zamekKryciPoleStav(w, l, id);

/* ---------- A) seznam po prodeji ---------- */
for (const l of Object.keys(SEZNAM)) {
  const spatne = SEZNAM[l].filter(id => st(v, l, id) !== 'editovatelne');
  test('A po prodeji: všechna pole seznamu ' + l + ' editovatelná', !spatne.length, spatne);
}
/* ---------- B) sousedé ---------- */
for (const l of Object.keys(SOUSEDE)) {
  const spatne = SOUSEDE[l].filter(id => st(v, l, id) !== 'zmrazeno');
  test('B po prodeji: sousedé mimo seznam ' + l + ' zmrazení', !spatne.length, spatne.map(id => id + '=' + st(v, l, id)));
}
test('B číslo nabídky po prodeji dál zmrazené', st(v, 'kryci', 'cisloCN') === 'zmrazeno' && st(v, 'kryciProj', 'cisloCN') === 'zmrazeno');
/* plná moc a kontakt zákazníka po prodeji (před SoD) */
for (const l of Object.keys(VZDY)) {
  const spatne = VZDY[l].filter(id => st(v, l, id) !== 'editovatelne');
  test('A po prodeji: plná moc a kontaktní osoba zákazníka ' + l + ' editovatelné', !spatne.length, spatne);
}
/* ---------- C) po prvním tisku SoD ---------- */
const sod = kop(v); zamkniVariantu(sod, { typ: 'sod', kdy: '2026-12-01T10:00:00.000Z' });
const sodP = kop(v); zamkniVariantu(sodP, { typ: 'sodProj', kdy: '2026-12-01T10:00:00.000Z' });
test('C po tisku SoD: seznam OCK zmrazený', SEZNAM.kryci.every(id => st(sod, 'kryci', id) === 'zmrazeno'), SEZNAM.kryci.map(id => st(sod, 'kryci', id)));
test('C po tisku SoD PROJ: seznam PROJ zmrazený', SEZNAM.kryciProj.every(id => st(sodP, 'kryciProj', id) === 'zmrazeno'));
test('C po tisku SoD: plná moc a kontakt zákazníka volné i u prodané',
  VZDY.kryciProj.every(id => st(sodP, 'kryciProj', id) === 'editovatelne') && VZDY.kryci.every(id => st(sod, 'kryci', id) === 'editovatelne'));
test('C po tisku SoD: sousedé dál zmrazení', SOUSEDE.kryci.every(id => st(sod, 'kryci', id) === 'zmrazeno'));
test('C neprodaná odeslaná varianta beze změny: seznam editovatelný (po CN), hodnota zmrazená',
  st(odeslana, 'kryci', 'objKopie1') === 'editovatelne' && st(odeslana, 'kryci', 'hodnotaBezDph') === 'zmrazeno');

/* ---------- D) server (zamekDataPorovnani se zámkem ULOŽENÉ prodané varianty) ---------- */
const por = (data, w) => zamekDataPorovnani(data, w || v);
const zakl = por(v.data);
const s1 = kop(v.data); SEZNAM.kryci.forEach((id, i) => { s1.kryci.hodnoty[id] = 'Hodnota ' + i; });
SEZNAM.kryciProj.forEach((id, i) => { s1.kryciProj.hodnoty[id] = 'Hodnota P' + i; });
VZDY.kryciProj.forEach((id, i) => { s1.kryciProj.hodnoty[id] = 'Pm ' + i; });
test('D server: doplnění všech polí seznamu + plné moci + kontaktu není změna dokladu', por(s1) === zakl);
for (const [l, id] of [].concat(SOUSEDE.kryci.map(id => ['kryci', id]), SOUSEDE.kryciProj.map(id => ['kryciProj', id]))) {
  const s2 = kop(s1); s2[l].hodnoty[id] = 'Podstrčeno';
  test('D server: změna souseda ' + l + '.' + id + ' = změna dokladu (409)', por(s2) !== zakl);
}
{
  const s3 = kop(v.data); s3.kryci.hodnotyZakaznika = { z2: { objKopie1: 'kopie@priklad.cz', objPodpis2Jmeno: 'Druhý Podpis' }, z3: { objKopie2: 'x@priklad.cz' } };
  test('D server VZ: doplnění seznamu v hodnotyZakaznika vítěze i jiného zákazníka není změna', por(s3) === zakl);
  const s4 = kop(s3); s4.kryci.hodnotyZakaznika.z2.zaloha1 = '99 %';
  const s5 = kop(s3); s5.kryci.hodnotyZakaznika.z3.hodnotaBezDph = '1';
  test('D server VZ: soused v hodnotyZakaznika vítěze = změna', por(s4) !== zakl);
  test('D server VZ: soused v hodnotyZakaznika jiného zákazníka = změna', por(s5) !== zakl);
}
{
  const s6 = kop(sod.data); s6.kryci.hodnoty.objKopie1 = 'po.sod@priklad.cz';
  test('D server po tisku SoD: změna pole seznamu = změna (409)', por(s6, sod) !== por(sod.data, sod));
  const s7 = kop(sodP.data); s7.kryciProj.hodnoty.pmZmocnitelBytem = 'Nová 1, Kdesi';
  test('D server po tisku SoD: plná moc dál volná', por(s7, sodP) === por(sodP.data, sodP));
}
/* ---------- F) otázka E: zástupci zákazníka v hlavičce ---------- */
{
  const zz = kop(z); zz.varianty[0] = kop(v);   // prodaná, bez SoD
  zz.zastupci = { smluvniEmail: 'a@priklad.cz', banka: 'Banka A' };
  const nova = kop(zz); nova.zastupci = { smluvniEmail: 'b@priklad.cz', banka: 'Banka A', technickyTel: '+420 000 000 000' };
  test('F prodaná bez SoD: zástupci (kontakty) volní — klient i server', zamekZakCestaZmrazena(zz, 'ZAK.zastupci.smluvniEmail') === ''
    && zamekZakZmeny(zz, nova).length === 0, zamekZakZmeny(zz, nova));
  const banka = kop(zz); banka.zastupci.banka = 'Banka B';
  test('F prodaná: bankovní spojení a název objednatele zmrazené', zamekZakCestaZmrazena(zz, 'ZAK.zastupci.banka') !== ''
    && zamekZakZmeny(zz, banka).includes('ZAK.zastupci.banka') && zamekZakCestaZmrazena(zz, 'ZAK.objednatel') !== '');
  const zs = kop(zz); zs.varianty[0] = kop(sod);
  const novaS = kop(zs); novaS.zastupci.smluvniEmail = 'c@priklad.cz';
  test('F po tisku SoD: zástupci zmrazení (klient i server)', zamekZakCestaZmrazena(zs, 'ZAK.zastupci.smluvniEmail') !== ''
    && zamekZakZmeny(zs, novaS).includes('ZAK.zastupci.smluvniEmail'));
}

/* ---------- E) výsledek a snímek ---------- */
test('E zamčený výsledek a snímek se doplněním SoD polí nemění (dotisk nabídky tiskne ze snímku)',
  JSON.stringify(zamekSnimek(v)) === JSON.stringify(zamekSnimek(odeslana)) && JSON.stringify(v.zamek.vysledek) === JSON.stringify(odeslana.zamek.vysledek));

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
