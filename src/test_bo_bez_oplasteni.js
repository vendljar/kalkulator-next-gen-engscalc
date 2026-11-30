/* BO #837 (J. V. 30. 11. 2026; podoba dat B a podmínky Z1–Z6 poradce Fable)
 * — třetí volba Opláštění „bez opláštění".
 *
 * V datech je to dnešní „po stěnách, A–D jen „bez", světlíky „bez"" + příznak
 * `oplasteni.bez` a úschova původních stěn a světlíků. Příznak je JEN stav
 * rozhraní: výpočet ani dokumenty ho nečtou.
 *
 *   A  jádro: přepnutí na „bez" a zpět (úschova a návrat stěn i světlíků, starý
 *      tvar boků), platnost příznaku, Z2 nesoulad → „po stěnách" a srovnání;
 *   B  B3: CELÝ otisk porovnání sestavení (cena, řádky, výsledek jádra, symboly
 *      CN CZ/EN, Word CZ/EN/DE, náhledy, krycí list, specifikace, SoD,
 *      Pipedrive, controlling, zámek) s příznakem a bez něj je SHODNÝ — jedna
 *      šachta (nová i stará kalkulace, Model 1 a 2) i víc šachet; a stejný
 *      jako zadání, které vznikne přepnutím volby v rozhraní;
 *   C  server (Z3): tvar příznaku a úschovy u šachty 1 i šachet 2+; nesoulad
 *      příznaku se nehlásí (Z2);
 *   D  obrazovka: volba „bez" v seznamu, světlíky jen „bez", karta stěn
 *      skrytá, upozornění u staré kalkulace (Q4), specifikace jen s typem (Q2);
 *   N1 lišta kontroly vyplnění specifikace nehlásí skryté řádky opláštění.
 *
 * POJISTKA: nad integrací 40e0b5b (před BO) sada selže — funkce
 * oplasteniVolbaNastav / oplasteniBezPlati / uloTypyOplBez a volba „bez"
 * v rozhraní nejsou; hlídají ji mutace „[BO]" v netlify/mutace.mjs.
 * Spuštění: node src/test_bo_bez_oplasteni.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const kop = x => JSON.parse(JSON.stringify(x));

const P = require(path.join(__dirname, '..', 'nastroje', 'porovnani_sada.js'));
const ZV = require(path.join(__dirname, '..', 'nastroje', 'zlata_vs.js'));

(async () => {
  ZV.pevneHodiny();
  const J = P.nactiStrom(__dirname);
  const CS = P.cenikSady();
  global.DEFAULT_CENIK = CS.ZC.zkusebniCenik();
  global.DEFAULT_CENIK_PROJ = CS.ZC.zkusebniCenikProj();
  const cen = () => Object.assign(CS.ZC.zkusebniCenik(), { kurzEurKc: 25, cestovniKc: 9000, cisteniKc: 7000, plastKotvyKc: 3000 });
  const ROZ = { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1, nastupiste: 4 };

  /* ================= A: jádro ================= */
  const vych = (x) => Object.assign(kop(DEFAULT_ZADANI), ROZ, x || {});
  const c = cen();
  {
    const st = { A: { odM: -1.2, pasy: [{ typ: 'C.skloCelniKc', doM: 3 }, { typ: 'C.cetrisKc', doM: null }] },
      B: { odM: 0, pasy: [{ typ: 'jine', nazev: 'Deska X', naklad: 900, doM: null }] },
      C: { odM: 0, pasy: [{ typ: 'bez', doM: null }] }, D: { odM: 0, pasy: [{ typ: 'C.skloBokyKc', doM: null }] } };
    const z0 = vych({ oplasteni: { rezim: 'poStenach', steny: kop(st) }, nadDvermi: 'plech', svetlikNadDvermi: false,
      bokyDveri: 'sklo', svetlikyBokyKs: 3, svetlikyBokySirkaMm: 450 });
    const z = kop(z0);
    test('A: volba po stěnách před přepnutím', oplasteniVolba(z) === 'poStenach');
    test('A: přepnutí na „bez" mění zadání', oplasteniVolbaNastav(z, 'bez', c) === true);
    test('A: volba je „bez" a příznak platí', oplasteniVolba(z) === 'bez' && oplasteniBezPlati(z) && z.oplasteni.bez === true);
    test('A: stěny A–D jeden pás „bez" od 0', ['A', 'B', 'C', 'D'].every(k => JSON.stringify(z.oplasteni.steny[k]) === JSON.stringify({ odM: 0, pasy: [{ typ: 'bez', doM: null }] })));
    test('A: světlíky „bez"', nadDvermiVypln(z) === 'bez' && bokyVypln(z) === 'bez' && z.svetlikNadDvermi === false);
    test('A: úschova stěn = původní stěny', JSON.stringify(z.oplasteni.stenyPred) === JSON.stringify(st));
    const svOcek = {}; OPL_BEZ_SVETLIKY_KLICE.forEach(k => { if (z0[k] !== undefined) svOcek[k] = z0[k]; });
    test('A: úschova světlíků = původní volby', JSON.stringify(z.oplasteni.svetlikyPred) === JSON.stringify(svOcek)
      && z.oplasteni.svetlikyPred.nadDvermi === 'plech' && z.oplasteni.svetlikyPred.svetlikyBokyKs === 3, z.oplasteni.svetlikyPred);
    test('A: zadání = tvar „po stěnách vše bez + světlíky bez" + příznak', (() => {
      const bez = kop(z); delete bez.oplasteni.bez; delete bez.oplasteni.stenyPred; delete bez.oplasteni.svetlikyPred;
      return JSON.stringify(vypocet(bez, c, J, true)) === JSON.stringify(vypocet(z, c, J, true));
    })());
    test('A: znovu „bez" nic nemění', oplasteniVolbaNastav(z, 'bez', c) === false);
    const zp = kop(z);
    oplasteniVolbaNastav(zp, 'poStenach', c);
    test('A: návrat na po stěnách vrátí stěny i světlíky přesně', JSON.stringify(zp) === JSON.stringify(z0), { zp: zp.oplasteni, z0: z0.oplasteni });
    const zs = kop(z);
    oplasteniVolbaNastav(zs, 'standard', c);
    test('A: návrat na jednotné: režim standard, stěny a světlíky z úschovy, bez příznaku',
      zs.oplasteni.rezim === 'standard' && JSON.stringify(zs.oplasteni.steny) === JSON.stringify(st)
      && zs.nadDvermi === 'plech' && zs.bokyDveri === 'sklo' && !('bez' in zs.oplasteni) && !('stenyPred' in zs.oplasteni) && !('svetlikyPred' in zs.oplasteni));

    /* starý tvar boků (počet stran + výplň), jednotné opláštění bez stěn */
    const s0 = vych({ oplasteni: { rezim: 'standard', steny: null }, svetlikNadDvermi: true, svetlikyBoky: 1, bokyVypln: 'plech' });
    delete s0.nadDvermi; delete s0.bokyDveri; delete s0.svetlikyBokyKs;
    const s = kop(s0);
    oplasteniVolbaNastav(s, 'bez', c);
    test('A: starý tvar boků → „bez" platí', oplasteniBezPlati(s) && bokyPocet(s) === 0 && nadDvermiVypln(s) === 'bez');
    oplasteniVolbaNastav(s, 'standard', c);
    test('A: starý tvar boků → zpět na jednotné = původní zadání do posledního klíče', JSON.stringify(s) === JSON.stringify(s0), s);
    const s2 = kop(s0);
    oplasteniVolbaNastav(s2, 'bez', c);
    oplasteniVolbaNastav(s2, 'poStenach', c);
    test('A: jednotné → bez → po stěnách: výchozí stěny (úschova neměla stěny)',
      s2.oplasteni.rezim === 'poStenach' && JSON.stringify(s2.oplasteni.steny) === JSON.stringify(oplasteniStenyVychozi(s2, c)));

    /* Z2: nesoulad (starší karta změnila stěnu nebo světlík) */
    const n1 = kop(z); n1.oplasteni.steny.B.pasy = [{ typ: 'C.skloBokyKc', doM: null }];
    test('Z2: příznak + stěna se sklem → neplatí, volba „po stěnách"', !oplasteniBezPlati(n1) && oplasteniVolba(n1) === 'poStenach');
    const r1 = JSON.stringify(vypocet(n1, c, J, true));
    test('Z2: srovnání zahodí příznak i úschovu', oplasteniBezSrovnej(n1) === true && !('bez' in n1.oplasteni) && !('stenyPred' in n1.oplasteni) && !('svetlikyPred' in n1.oplasteni));
    test('Z2: cena se srovnáním nemění (počítá se ze stěn)', JSON.stringify(vypocet(n1, c, J, true)) === r1);
    const n2 = kop(z); n2.nadDvermi = 'sklo'; n2.svetlikNadDvermi = true;
    test('Z2: příznak + světlík sklo → neplatí', !oplasteniBezPlati(n2) && oplasteniVolba(n2) === 'poStenach');
    const n3 = kop(z); n3.oplasteni.rezim = 'standard';
    test('Z2: příznak + jednotné → volba jednotné', oplasteniVolba(n3) === 'standard');
    test('Z2: platný příznak se nesrovnává', oplasteniBezSrovnej(kop(z)) === false);
    test('Z2: zadání bez příznaku se nesrovnává', oplasteniBezSrovnej(vych()) === false);
    const zak = { varianty: [
      { id: 'a', data: { ock: { zadani: kop(n2), dalsi: [{ id: 's2', zadani: kop(n1o()) }] } } },
      { id: 'b', zamek: { zamceno: true }, data: { ock: { zadani: kop(n2) } } }] };
    function n1o() { const x = kop(z); x.oplasteni.steny.C.pasy = [{ typ: 'C.cetrisKc', doM: null }]; return x; }
    test('Z2: převod zakázky srovná rozpracovanou variantu i šachtu 2+, odeslanou ne',
      oplasteniBezPrevod(zak) === 2 && !('bez' in zak.varianty[0].data.ock.zadani.oplasteni)
      && !('bez' in zak.varianty[0].data.ock.dalsi[0].zadani.oplasteni) && zak.varianty[1].data.ock.zadani.oplasteni.bez === true);
  }

  /* ================= B: B3 shoda celého otisku ================= */
  const scen = async (zad, fixes, dalsi) => {
    const zak = P.nova('2026-OPR-CN-9837', 'BO test');
    const v = zak.varianty[0];
    v.data.ock.zadani = zad;
    v.data.ock.fixes = fixes;
    v.data.cenik = cen();
    if (dalsi) { v.data.ock.nazev = 'Výtah A'; v.data.ock.dalsi = dalsi; }
    return P.scenar(zak, v, J, 'bo-test');
  };
  const rozdil = (A, B) => Object.keys(Object.assign({}, A, B)).filter(k => JSON.stringify(A[k]) !== JSON.stringify(B[k]));
  let poli = 0;
  for (const nova2 of [true, false]) for (const fixes of [true, false]) {
    const jm = (nova2 ? 'nová' : 'stará') + ' kalkulace, Model ' + (fixes ? 2 : 1);
    const zad = vych(nova2 ? { kalkVerze: 2 } : {}); if (!nova2) delete zad.kalkVerze;
    const A = await scen(P.boZadani(zad, true), fixes);
    const B = await scen(P.boZadani(zad, false), fixes);
    poli = Object.keys(A).length;
    test('B3: ' + jm + ': příznak × bez příznaku — celý otisk shodný (' + poli + ' polí)', poli > 100 && rozdil(A, B).length === 0, rozdil(A, B));
    /* zadání, které vznikne přepnutím v rozhraní ze šachty se sklem a světlíky */
    const zUi = vych(Object.assign({ nadDvermi: 'sklo', svetlikNadDvermi: true, bokyDveri: 'sklo' }, nova2 ? { kalkVerze: 2 } : {}));
    if (!nova2) delete zUi.kalkVerze;
    oplasteniVolbaNastav(zUi, 'bez', cen());
    const U = await scen(zUi, fixes);
    const bezU = kop(zUi); delete bezU.oplasteni.bez; delete bezU.oplasteni.stenyPred; delete bezU.oplasteni.svetlikyPred;
    const UB = await scen(bezU, fixes);
    test('B3: ' + jm + ': přepnuto v rozhraní × totéž bez příznaku — celý otisk shodný', rozdil(U, UB).length === 0, rozdil(U, UB));
    /* pojistka proti prázdnému srovnání: šachta s opláštěním má jiný otisk */
    const S = await scen(vych(nova2 ? { kalkVerze: 2 } : {}), fixes);
    test('B3: ' + jm + ': kontrola citlivosti — se sklem jiná cena i dokument', rozdil(A, S).includes('cena') && rozdil(A, S).includes('ph-cz'));
  }
  for (const obe of [false, true]) {
    const z1 = vych({ kalkVerze: 2 });
    const z2 = vych({ kalkVerze: 2, sirka: 2.4, typSachty: 'interiérová' });
    const dalsi = (pr) => [{ id: 's_b', nazev: 'Výtah B', ks: 1, zadani: P.boZadani(z2, pr) }];
    const A = await scen(obe ? P.boZadani(z1, true) : kop(z1), true, dalsi(true));
    const B = await scen(obe ? P.boZadani(z1, false) : kop(z1), true, dalsi(false));
    test('B3: víc šachet (' + (obe ? 'obě bez opláštění' : 'jen šachta 2 bez') + ') — celý otisk shodný', rozdil(A, B).length === 0, rozdil(A, B));
  }

  /* ================= C: server (Z3, Z2) ================= */
  const zakS = (z1, z2) => ({ schema: 2, id: 'Z1', aktivni: 'V1', varianty: [{ id: 'V1', data: { ock: {
    zadani: z1, cenik: cen(), dalsi: z2 ? [{ id: 's2', zadani: z2 }] : [] } } }] });
  const problemy = (zak) => uloTypyProblemy(zak, null, {}).map(p => p.kde.replace(/^varianta [^:]*: /, ''));
  const platne = P.boZadani(vych(), true);
  test('C: platná data šachty 1 i 2+ bez vady', problemy(zakS(kop(platne), kop(platne))).length === 0, problemy(zakS(kop(platne), kop(platne))));
  const vada = (uprav) => { const x = kop(platne); uprav(x.oplasteni); return x; };
  const pripady = [
    ['příznak jiný než true/false', o => { o.bez = 'ano'; }, '.oplasteni.bez'],
    ['úschova stěn s cizí stěnou', o => { o.stenyPred.E = { odM: 0, pasy: [] }; }, '.oplasteni.stenyPred'],
    ['úschova stěn: pole místo objektu', o => { o.stenyPred = []; }, '.oplasteni.stenyPred'],
    ['úschova stěn: neznámý typ pásu', o => { o.stenyPred.A.pasy[0].typ = '<img>'; }, '.oplasteni.stenyPred.A.pasy[0].typ'],
    ['úschova stěn: doM není číslo', o => { o.stenyPred.A.pasy[0].doM = 'x'; }, '.oplasteni.stenyPred.A.pasy[0].doM'],
    ['úschova světlíků: neznámá volba', o => { o.svetlikyPred.nadDvermi = 'okno'; }, '.oplasteni.svetlikyPred.nadDvermi'],
    ['úschova světlíků: cizí klíč', o => { o.svetlikyPred.cena = 1; }, '.oplasteni.svetlikyPred.cena'],
    ['úschova světlíků: počet text', o => { o.svetlikyPred.svetlikyBokyKs = 'tři'; }, '.oplasteni.svetlikyPred.svetlikyBokyKs'],
    ['úschova světlíků: pole', o => { o.svetlikyPred = ['sklo']; }, '.oplasteni.svetlikyPred'],
  ];
  pripady.forEach(([n, u, kde]) => {
    const p1 = problemy(zakS(vada(u), null)), p2 = problemy(zakS(kop(platne), vada(u)));
    test('C: šachta 1 — ' + n, p1.includes('ock.zadani' + kde), p1);
    test('C: šachta 2+ — ' + n, p2.includes('ock.dalsi.0.zadani' + kde), p2);
  });
  const nes = kop(platne); nes.oplasteni.steny.A.pasy = [{ typ: 'C.skloCelniKc', doM: null }]; nes.nadDvermi = 'sklo';
  test('Z2: nesoulad příznaku se stěnami / světlíky server nehlásí', problemy(zakS(kop(nes), kop(nes))).length === 0, problemy(zakS(kop(nes), kop(nes))));
  test('C: režim „bez" (podoba A) dál vada tvaru — nová hodnota režimu nevzniká',
    problemy(zakS(Object.assign(vych(), { oplasteni: { rezim: 'bez', steny: null } }), null)).includes('ock.zadani.oplasteni.rezim'));

  /* ================= D: obrazovka ================= */
  const SRC = fs.readFileSync(path.join(__dirname, 'ui', 'kalk_ock.js'), 'utf8');
  const TSU = fs.readFileSync(path.join(__dirname, 'ui', 'techspec_ui.js'), 'utf8');
  const vyrizni = (src, jmeno) => {
    const i = src.indexOf('function ' + jmeno + '(');
    if (i < 0) return '';
    let h = 0, j = src.indexOf('{', i);
    for (; j < src.length; j++) { if (src[j] === '{') h++; else if (src[j] === '}' && --h === 0) break; }
    return src.slice(i, j + 1);
  };
  const kon = (src, jmeno) => { const m = src.match(new RegExp('const ' + jmeno + ' = [\\s\\S]*?;\\n')); return m ? m[0] : ''; };
  const ctx = { oplasteniBezPlati, oplasteniVolba, oplasteniVolbaNastav, kalkNova, esc: s => String(s), hlasky: [], vykresleno: 0, Z: null,
    NAD_DVERMI_NABIDKA, NAD_DVERMI_POPISY: [['bez', 'bez'], ['sklo', 'sklo'], ['plech', 'plech'], ['material', 'materiál opláštění']],
    set: (k, v) => { ctx.Z[k.replace('Z.', '')] = v; } };
  ctx.hlaska = t => ctx.hlasky.push(t); ctx.render = () => { ctx.vykresleno++; };
  vm.createContext(ctx);
  let uiOk = true;
  try {
    vm.runInContext(['oplBez', 'oplVolbaUi', 'oplBezPoznamka', 'svetlikVolbyHtml', 'nadDvermiSet', 'bokyDveriSet'].map(f => vyrizni(SRC, f)).join('\n')
      + kon(SRC, 'OPL_BEZ_NAPOVEDA') + kon(SRC, 'OPL_BEZ_SVETLIKY_HLASKA')
      + '\nthis.f = { oplBez, oplVolbaUi, oplBezPoznamka, svetlikVolbyHtml, nadDvermiSet, bokyDveriSet };', ctx);
  } catch (e) { uiOk = false; console.log(e.message); }
  test('D: funkce obrazovky jsou v ui/kalk_ock.js', uiOk && !!ctx.f);
  if (uiOk && ctx.f) {
    const F = ctx.f;
    ctx.Z = kop(platne); ctx.Z.kalkVerze = 2;
    test('D: volba v seznamu „bez"', F.oplVolbaUi() === 'bez' && F.oplBez());
    test('D: světlíky nabízejí jen „bez"', /value="bez" selected/.test(F.svetlikVolbyHtml('bez')) && !/value="sklo"/.test(F.svetlikVolbyHtml('bez')));
    ctx.Z.nadDvermi = 'bez'; F.nadDvermiSet('sklo'); F.bokyDveriSet('plech');
    test('D: světlík nad dveřmi ani na bocích nejde změnit (hláška, zadání beze změny)',
      ctx.Z.nadDvermi === 'bez' && ctx.Z.bokyDveri === 'bez' && ctx.hlasky.length === 2);
    test('D: nová kalkulace — poznámka bez upozornění na kotvy', F.oplBezPoznamka() !== '' && !/Stará kalkulace/.test(F.oplBezPoznamka()));
    delete ctx.Z.kalkVerze;
    test('D: stará kalkulace — upozornění (kotvy, cestovné, čištění zůstávají)', /Stará kalkulace/.test(F.oplBezPoznamka()) && /cestovné/.test(F.oplBezPoznamka()));
    ctx.Z = vych({ nadDvermi: 'sklo' });
    test('D: bez příznaku světlíky jako dřív, poznámka žádná', /value="sklo" selected/.test(F.svetlikVolbyHtml('sklo')) && F.oplBezPoznamka() === '' && F.oplVolbaUi() === 'standard');
  }
  test('D: seznam Opláštění má položku „bez opláštění"', /<option value="bez" \$\{oplVolbaUi\(\) === 'bez' \? 'selected' : ''\}>bez opláštění<\/option>/.test(SRC));
  test('D: nápověda u volby „bez" (oplasteniNapoveda)', /if \(typeof oplasteniBezPlati === 'function' && oplasteniBezPlati\(z\)\) return OPL_BEZ_NAPOVEDA;/.test(vyrizni(SRC, 'oplasteniNapoveda')));
  test('D: karta stěn se u „bez" nekreslí', /function oplasteniKarta\(\) \{\s*if \(!oplPoStenach\(\) \|\| oplBez\(\)\) return '';/.test(SRC));
  test('D: zkratka „Opláštit i prohlubeň" se u „bez" nekreslí', /\(oplBez\(\) \? '' : prohlubenSkloRadek\(\)\)/.test(SRC));
  test('D: přepnutí volby jde přes jádro (oplasteniVolbaNastav)', /oplasteniVolbaNastav\(Z, rezim,/.test(vyrizni(SRC, 'oplRezimSet')));
  test('D: zámek hlídá oplRezimSet (ovladač volby)', /'oplRezimSet'/.test(fs.readFileSync(path.join(__dirname, 'ui', 'zamek_ui.js'), 'utf8')));
  /* Q2 (J. V. 30. 11. 2026 po ukázkách): řídí se NOVOU volbou, řádky typ, rozsah,
   * portály, nadsvětlíky a světlíky u dveří textem „bez opláštění“. */
  test('D: specifikace — řádky „bez opláštění“ (CZ i cizí jazyk)',
    (TSU.match(/tsOplBezUi\(/g) || []).length >= 3
    && /const TS_OPL_BEZ_RADKY = \['typOplasteni', 'rozsahOplasteni', 'oplasteniPortalu', 'oplasteniNadsvetliku', 'svetlikyDveri'\];/.test(TSU)
    && /const TS_OPL_BEZ_TEXT = 'bez opláštění';/.test(TSU)
    && (TSU.match(/TS_OPL_BEZ_RADKY\.indexOf\(p\.id\) >= 0/g) || []).length === 2);
  const tctx = { oplasteniBezPlati };
  vm.createContext(tctx);
  vm.runInContext(vyrizni(TSU, 'tsOplBezUi') + '\nthis.fn = tsOplBezUi;', tctx);
  const vseBez = P.boZadani(vych(), false);
  test('D: specifikace — nová volba „bez opláštění“ → zkrácený oddíl', tctx.fn(null, platne) === true);
  test('D: specifikace — staré „po stěnách, vše bez“ (bez příznaku) → oddíl jako dřív', tctx.fn(vypocet(vseBez, cen(), J, true), vseBez) === false);
  test('D: specifikace — šachta s opláštěním → beze změny', tctx.fn(null, vych()) === false);
  const nesed = kop(platne); nesed.nadDvermi = 'sklo';
  test('D: specifikace — nesedící příznak (Z2) → oddíl jako dřív', tctx.fn(null, nesed) === false);
  /* N1 (Fable, koordinace 30. 11. 2026): lišta „Nevyplněná povinná pole“ u nové
   * volby nehlásí skryté řádky oddílu Opláštění šachty; tsKontrola (dokument)
   * zůstává beze změny, filtr je jen v rozhraní (tsKontrolaBezOpl). */
  {
    const TSJ = require('./techspec.js');
    const kctx = { tsOplBezUi: tctx.fn, TS_OPL_BEZ_RADKY: ['typOplasteni', 'rozsahOplasteni', 'oplasteniPortalu', 'oplasteniNadsvetliku', 'svetlikyDveri'] };
    vm.createContext(kctx);
    let fk = null;
    try { vm.runInContext(vyrizni(TSU, 'tsKontrolaBezOpl') + '\nthis.fn = tsKontrolaBezOpl;', kctx); fk = kctx.fn; } catch (e) { fk = null; }
    test('N1: tsKontrolaBezOpl je v ui/techspec_ui.js', typeof fk === 'function');
    const tsPrazdne = { hodnoty: {}, extra: [] };
    const rB = vypocet(platne, cen(), J, true);
    const kB = TSJ.tsKontrola(tsPrazdne, rB, platne, cen());
    const skryte = x => x.sekce === 'OPLÁŠTĚNÍ ŠACHTY' && kctx.TS_OPL_BEZ_RADKY.indexOf(x.id) < 0;
    test('N1: tsKontrola (dokument) dál hlásí i skryté řádky opláštění — bez filtru by lišta hlásila',
      kB.chybi.some(skryte), kB.chybi.map(x => x.id));
    const kF = fk ? fk(kB, rB, platne) : null;
    test('N1: nová volba „bez“ → lišta nehlásí skryté řádky opláštění (POVRCH OPLÁŠTĚNÍ ap.)',
      !!kF && !kF.chybi.some(skryte) && kF.pocet === kF.chybi.length && kF.ok === (kF.chybi.length === 0)
      && kF.pole.length + kF.hlavicka.length === kF.pocet, kF && kF.chybi.map(x => x.id));
    const jine = [{ id: 'typOplasteni', label: 'Typ opláštění', sekce: 'OPLÁŠTĚNÍ ŠACHTY', druh: 'pole' },
      { id: 'umisteni', label: 'Umístění', sekce: 'ZÁKLADNÍ PARAMETRY ŠACHTY', druh: 'pole' },
      { id: 'nazevAkce', label: 'Název akce', sekce: 'HLAVIČKA DOKUMENTU', druh: 'hlavicka' }];
    const kJ = Object.assign({}, kB, { chybi: kB.chybi.concat(jine) });
    const kJF = fk ? fk(kJ, rB, platne) : null;
    test('N1: ostatní nevyplněná pole (i hlavička, i viditelné řádky opláštění) lišta hlásí dál', !!kJF
      && kJF.chybi.length === kJ.chybi.filter(x => !skryte(x)).length
      && jine.every(j => kJF.chybi.indexOf(j) >= 0) && kJF.hlavicka.length === 1 && kJF.ok === false, kJF && kJF.chybi.map(x => x.id));
    const rS = vypocet(vseBez, cen(), J, true);
    const kS = TSJ.tsKontrola(tsPrazdne, rS, vseBez, cen());
    test('N1: staré „po stěnách, vše bez“ → kontrola beze změny', !!fk && fk(kS, rS, vseBez) === kS);
    const kV = TSJ.tsKontrola(tsPrazdne, null, vych(), cen());
    test('N1: šachta s opláštěním → kontrola beze změny', !!fk && fk(kV, null, vych()) === kV);
    test('N1: tsKontrolaStav pouští filtr', /return tsKontrolaBezOpl\(tsKontrola\(TS, r, Z, C, ZAK\), r, Z\);/.test(vyrizni(TSU, 'tsKontrolaStav')));
  }
  test('D: nabídka (nabidka.js) se v BO nemění — žádná zmínka o nové volbě', !/oplasteniBez|TS_OPL_BEZ_RADKY/.test(fs.readFileSync(path.join(__dirname, 'nabidka.js'), 'utf8')));

  /* Z1: výpočet ani dokumenty příznak nečtou */
  const jadro = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
  const tVyp = vyrizni(jadro, 'vypocet');
  test('Z1: vypocet nečte příznak ani úschovu', tVyp.length > 1000 && !/oplasteniBez|\.bez\b|stenyPred|svetlikyPred|oplasteniVolba/.test(tVyp));
  ['nabidka.js', 'techspec.js', 'kryci.js', 'sod.js', 'dokumenty.js', 'nahled_word.js', 'controlling.js', 'analytika.js'].forEach(f => {
    const t = fs.readFileSync(path.join(__dirname, f), 'utf8');
    test('Z1: ' + f + ' nečte příznak ani úschovu', !/oplasteniBez|oplasteni\.bez\b|stenyPred|svetlikyPred|oplasteniVolba/.test(t));
  });

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
