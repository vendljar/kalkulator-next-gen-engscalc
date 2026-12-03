/* #850 (J. V. 1. a 2. 12. 2026) — číslo cenové nabídky a SoD z čísla dealu Pipedrive.
 *
 * Hlídá jádro (src/cislo_deal.js) a místa, která číslo skládají:
 *   1. tvar: OPR-CN-444, OVP-CN-445, varianta .N, zákazník .N.X (i .1.B),
 *      SoD SOD-OPR-CN-…, objednávka OBJ-OVP-CN-…, na testu TEST-;
 *   2. staré tvary beze změny (2026 - OPR - CN - 9970-B, CN→SOD, CN→OBJ);
 *   3. rozpoznání tvaru (cnTvarCisla TEST-…), duplikace bez návrhu cizího dealu;
 *   4. invariant ŘADA-CN-n jen s pdDealId = n, jen při vzniku a změně čísla (P1);
 *   5. O9: ztráta dealu → „k odstranění“ / odeslaná jen administrátor;
 *   6. upozornění bez dealu (tisk se neblokuje), „CN-<id>“ od automatizace.
 *
 * Pojistka: před #850 sada padá (src/cislo_deal.js neexistuje, písmeno se
 * lepí pomlčkou, SoD z OPR-CN-444 dává OPR-SOD-444, TEST-OPR-CN-444 není číslo).
 *
 * Spuštění: cd src && node test_850_cislo_deal.js */
const fs = require('fs');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };
const eq = (n, a, b) => test(n, a === b, { dostal: a, cekal: b });

let CD = {};
try { CD = require('./cislo_deal.js'); } catch (e) { CD = {}; }
test('src/cislo_deal.js existuje a exportuje cdCislo', typeof CD.cdCislo === 'function');
for (const f of ['preklad.js', 'format.js', 'engine.js', 'engine_proj.js', 'techspec.js', 'zakazka.js', 'uloziste.js', 'zamek.js', 'cislo_deal.js', 'cislo_nabidky.js', 'vice_zakazniku.js', 'objednavka_proj.js']) {
  try { Object.assign(globalThis, require('./' + f)); } catch (e) { /* před #850 cislo_deal chybí */ }
}
const G = globalThis;
const f = (n) => (typeof G[n] === 'function' ? G[n] : () => '§chybí ' + n);

// 1. tvar
eq('OCK z dealu 444', f('cdCislo')(444, 'ock'), 'OPR-CN-444');
eq('PROJ z dealu 445', f('cdCislo')('445', 'proj'), 'OVP-CN-445');
eq('testovací web TEST-', f('cdCislo')(444, 'ock', true), 'TEST-OPR-CN-444');
eq('neplatné id → prázdno', f('cdCislo')('0', 'ock'), '');
eq('neplatné id (text) → prázdno', f('cdCislo')('44a', 'ock'), '');
const zak = f('novaZakazka')();
zak.cislo = 'OPR-CN-445';
const v2 = JSON.parse(JSON.stringify(zak.varianty[0])); v2.id = 'v2x'; v2.pripona = 2; v2.ridici = false; zak.varianty.push(v2);
eq('varianta 1 bez přípony', f('cisloSVariantou')(zak, zak.varianty[0]), 'OPR-CN-445');
eq('varianta 2 = .2', f('cisloSVariantou')(zak, v2), 'OPR-CN-445.2');
eq('zákazník B ve variantě 1 = .1.B', f('vzCisloSPismenem')('OPR-CN-445', 'B'), 'OPR-CN-445.1.B');
eq('zákazník B ve variantě 2 = .2.B', f('vzCisloSPismenem')('OPR-CN-445.2', 'B'), 'OPR-CN-445.2.B');
eq('test web + zákazník C', f('vzCisloSPismenem')('TEST-OPR-CN-444', 'C'), 'TEST-OPR-CN-444.1.C');
eq('písmeno už nese → beze změny', f('vzCisloSPismenem')('OPR-CN-445.1.B', 'B'), 'OPR-CN-445.1.B');
const rz = f('vzCisloRozloz')('OPR-CN-445.1.B');
test('rozklad .1.B → základ OPR-CN-445, B', rz && rz.zaklad === 'OPR-CN-445' && rz.pismeno === 'B', rz);
const rz2 = f('vzCisloRozloz')('OPR-CN-445.2.B');
test('rozklad .2.B → základ OPR-CN-445.2, B', rz2 && rz2.zaklad === 'OPR-CN-445.2' && rz2.pismeno === 'B', rz2);
eq('SoD z OPR-CN-444', f('sodCisloNavrh')('OPR-CN-444'), 'SOD-OPR-CN-444');
eq('SoD z OPR-CN-445.2', f('sodCisloNavrh')('OPR-CN-445.2'), 'SOD-OPR-CN-445.2');
eq('SoD z OPR-CN-445.1.B', f('sodCisloNavrh')('OPR-CN-445.1.B'), 'SOD-OPR-CN-445.1.B');
eq('SoD PROJ z OVP-CN-445', f('sodCisloNavrh')('OVP-CN-445'), 'SOD-OVP-CN-445');
eq('SoD na testu', f('sodCisloNavrh')('TEST-OPR-CN-444'), 'TEST-SOD-OPR-CN-444');
eq('objednávka PROJ OBJ-OVP-CN-445', f('objednavkaProjCislo')('OVP-CN-445'), 'OBJ-OVP-CN-445');
eq('objednávka PROJ varianty 2', f('objednavkaProjCislo')('OVP-CN-445.2'), 'OBJ-OVP-CN-445.2');
eq('objednávka PROJ .2.B', f('objednavkaProjCislo')('OVP-CN-445.2.B'), 'OBJ-OVP-CN-445.2.B');

// 2. staré tvary beze změny
eq('staré písmeno pomlčkou', f('vzCisloSPismenem')('2026 - OPR - CN - 9970', 'B'), '2026 - OPR - CN - 9970-B');
eq('starý rozklad „-B"', JSON.stringify(f('vzCisloRozloz')('2026 - OPR - CN - 9970.2-B')), JSON.stringify({ zaklad: '2026 - OPR - CN - 9970.2', pismeno: 'B' }));
eq('stará SoD CN→SOD', f('sodCisloNavrh')('2026 - OPR - CN - 0412'), '2026 - OPR - SOD - 0412');
eq('stará SoD s písmenem', f('sodCisloNavrh')('2026 - OPR - CN - 0640-B'), '2026 - OPR - SOD - 0640-B');
eq('stará objednávka CN→OBJ', f('objednavkaProjCislo')('2026-OVP-CN-0376.2'), '2026-OVP-OBJ-0376.2');
eq('stará řada: návrh dalšího čísla', f('zakazkaCisloDalsi')('2026 - OPR - CN - 0383'), '2026 - OPR - CN - 0384');
test('starý tvar není číslo z dealu', f('cdJeZDealu')('2026 - OPR - CN - 0444') === false);
test('stará zakázka s „-B" ze starého dealu: zámek uzná', f('zamekCisloZakladSedi')('2026 - OPR - CN - 9970-B', { cislo: '2026 - OPR - CN - 9970' }) === true);

// 3. rozpoznání a duplikace
test('TEST-OPR-CN-444 je číslo nabídky (R4)', f('cnTvarCisla')('TEST-OPR-CN-444') === true);
test('OVP-CN-445.2.B je číslo nabídky', f('cnTvarCisla')('OVP-CN-445.2.B') === true);
eq('duplikace čísla z dealu nic nenavrhne (R3)', f('zakazkaCisloDalsi')('OPR-CN-445'), '');
test('zámek uzná .1.B k OPR-CN-445', f('zamekCisloZakladSedi')('OPR-CN-445.1.B', { cislo: 'OPR-CN-445' }) === true);
test('zámek uzná .2.B k OPR-CN-445', f('zamekCisloZakladSedi')('OPR-CN-445.2.B', { cislo: 'OPR-CN-445' }) === true);
const r = f('cdRozloz')('TEST-OPR-CN-0444.3.C');
test('rozklad TEST, deal bez nul, přípona, písmeno', r && r.test && r.deal === '444' && r.pripona === 3 && r.pismeno === 'C' && r.rada === 'OPR', r);
test('mezery a malá písmena se poznají', !!f('cdRozloz')('opr - cn - 444'));
test('SOD-OPR-CN-444 není číslo nabídky z dealu', f('cdRozloz')('SOD-OPR-CN-444') === null);

// 4. invariant
test('invariant: shoda dealu = ok', f('cdInvariantText')('OPR-CN-444', '444') === '');
test('invariant: jiný deal = odmítnutí', /deal 444/.test(f('cdInvariantText')('OPR-CN-444', '445')));
test('invariant: bez dealu = odmítnutí', /není/.test(f('cdInvariantText')('OPR-CN-444.2.B', '')));
test('invariant: stará řada nehlídá', f('cdInvariantText')('2026 - OPR - CN - 0444', '') === '');
test('P1: nové číslo s jiným dealem při vzniku', !!f('cdInvariantZmena')(null, { cislo: 'OPR-CN-444', pdDealId: '9' }));
test('P1: PROJ hlavička se hlídá taky', !!f('cdInvariantZmena')(null, { cislo: '', projHlavicka: { cislo: 'OVP-CN-445' } }));
test('P1: číslo beze změny (přepojená kalkulace) se neposuzuje',
  f('cdInvariantZmena')({ cislo: 'OPR-CN-444', pdDealId: '444' }, { cislo: 'OPR-CN-444', pdDealId: '555' }) === '');
const cn = f('cnZmenaPosud')({ pred: '2026 - OPR - CN - 0001', po: 'OPR-CN-444', ulozena: true, pdDealId: '' });
test('dialog čísla: ruční tvar z dealu = zamítnout', cn && cn.akce === 'zamitnout' && /deal 444/.test(cn.text), cn);
const cn2 = f('cnZmenaPosud')({ pred: '', po: 'OPR-CN-444', ulozena: false, pdDealId: '444', spravce: true });
test('dialog čísla: navázaná na deal 444, správce vazby smí', cn2 && cn2.akce === 'provest', cn2);
// KLP2 (#850 N1/N2, J. V. 3. 12. 2026)
const cn3 = f('cnZmenaPosud')({ pred: '', po: 'OPR-CN-444', ulozena: false, pdDealId: '444' });
test('KLP2 N1 dialog: obchodník nové číslo z dealu nezaloží', cn3 && cn3.akce === 'zamitnout' && /Vygenerovat nabídku/.test(cn3.text), cn3);
const cn4 = f('cnZmenaPosud')({ pred: 'OPR-CN-444', po: 'OPR-CN-444.2', ulozena: true, pdDealId: '444', spravce: true });
test('KLP2 N2 dialog: přejmenování na „….2“ ani správce', cn4 && cn4.akce === 'zamitnout' && /nepřevezme/.test(cn4.text), cn4);
const vz = f('cdVznikText');
test('KLP2 cdVznikText: číslo, které uložená verze nese, se neposuzuje', vz({ cislo: 'OPR-CN-444' }, { cislo: 'OPR-CN-444', pdDealId: '444' }, false) === '');
test('KLP2 cdVznikText: nové základní číslo — obchodník ne, správce ano',
  /administrátorem či vedoucím/.test(vz(null, { cislo: 'OPR-CN-444' }, false)) && vz(null, { cislo: 'OPR-CN-444' }, true) === '');
test('KLP2 cdVznikText: „….1.B“ a PROJ „….2“ ani správce',
  /nepřevezme/.test(vz(null, { cislo: 'OPR-CN-444.1.B' }, true)) && /nepřevezme/.test(vz({ cislo: 'x' }, { cislo: 'x', projHlavicka: { cislo: 'OVP-CN-5.2' } }, true)));
test('KLP2 cdVznikText: stará řada se nehlídá', vz(null, { cislo: '2026 - OPR - CN - 0444' }, false) === '');
/* R4 (revize FABLE 3 KLP2): správce jen v kanonickém tvaru. */
test('R4 cdVznikText: server ostrý — „OPR-CN-0444“, „opr-cn-444“, „OPR - CN - 444“, OVP v hlavičce OCK → věta s „OPR-CN-444“',
  ['OPR-CN-0444', 'opr-cn-444', 'OPR - CN - 444', 'OVP-CN-444'].every((c) => /„OPR-CN-444“/.test(vz(null, { cislo: c }, true, false))));
/* Pravidlo TEST (J. V. 3. 12.): na ostrém webu smí TEST- (k dealu TEST — dvojici hlídá cdParTestText). */
test('TEST cdVznikText: server ostrý — „TEST-OPR-CN-444“ projde, „test-opr-cn-0444“ → věta s „TEST-OPR-CN-444“',
  vz(null, { cislo: 'TEST-OPR-CN-444' }, true, false) === '' && /„TEST-OPR-CN-444“/.test(vz(null, { cislo: 'test-opr-cn-0444' }, true, false)));
const par = f('cdParTestText');
test('TEST cdDealTest: název začíná SLOVEM „TEST“ (malá i velká, po ořezání) → true; „Akce TEST“, „TESTOVACÍ“ → false',
  f('cdDealTest')(' test budova') && !f('cdDealTest')('TESTOVACÍ') && !f('cdDealTest')('Akce TEST') && !f('cdDealTest')(''));
/* KLP3 D2 (J. V. / koordinace 3. 12.): skutečný deal TEST „CN-458 TEST K70 s.r.o. -“ — automatizace dává
 * před název „CN-<id> “; slovo TEST s hranicí slova. */
const DT = f('cdDealTest');
const D2_ANO = ['CN-458 TEST K70 s.r.o. -', 'TEST K70', 'cn-12 test', 'CN-12-TEST x', '  CN-7   TEST', 'TEST', 'TEST-1 budova', 'Test: zkouška'];
const D2_NE = ['Testcom s.r.o.', 'CN-12 Testcom', 'TESTování', 'TEST_x', 'CN-5TEST', 'CN- TEST', 'xCN-5 TEST', 'Akce CN-5 TEST', 'CN-458 Akce TEST', 'CN-1 CN-2 TEST'];
test('D2 cdDealTest: „CN-<číslo> TEST…“, „CN-<číslo>-TEST…“, „TEST K70“ → TEST', D2_ANO.every((n) => DT(n) === true), D2_ANO.filter((n) => !DT(n)).join(' | '));
test('D2 cdDealTest: „Testcom“, „CN-12 Testcom“, „TESTování“, TEST uprostřed → není TEST', D2_NE.every((n) => DT(n) === false), D2_NE.filter((n) => DT(n)).join(' | '));
test('D2 cdParTestText: deal „CN-458 TEST K70“ + TEST- projde na testovacím webu; „CN-12 Testcom“ + ostrá projde na ostrém',
  par('CN-458 TEST K70 s.r.o. -', { cislo: 'TEST-OPR-CN-458' }, true) === '' && par('CN-12 Testcom', { cislo: 'OPR-CN-12' }, false) === ''
  && par('CN-12 Testcom', { cislo: 'OPR-CN-12' }, true) === CD.CD_PAR_TEST_WEB_TEXT);
test('TEST cdParTestText ostrý web: TEST↔TEST a ostrý↔ostrá projdou, křížení věta bez čísel',
  par('TEST x', { cislo: 'TEST-OPR-CN-5' }, false) === '' && par('Akce', { cislo: 'OPR-CN-5' }, false) === ''
  && par('Akce', { cislo: '2026 - OPR - CN - 0444' }, false) === ''
  && par('TEST x', { cislo: 'OPR-CN-5' }, false) === CD.CD_PAR_TEST_TEXT && par('Akce', { cislo: 'TEST-OPR-CN-5' }, false) === CD.CD_PAR_TEST_TEXT
  && !/\d/.test(CD.CD_PAR_TEST_TEXT));
test('TEST cdParTestText testovací web: jen deal TEST × kalkulace TEST',
  par('TEST x', { cislo: 'TEST-OPR-CN-5' }, true) === '' && par('Akce', { cislo: 'TEST-OPR-CN-5' }, true) === CD.CD_PAR_TEST_WEB_TEXT
  && par('TEST x', { cislo: 'OPR-CN-5' }, true) === CD.CD_PAR_TEST_WEB_TEXT && par('Akce', {}, true) === CD.CD_PAR_TEST_WEB_TEXT && !/\d/.test(CD.CD_PAR_TEST_WEB_TEXT));
test('TEST cdParTestText: PROJ číslo se počítá taky, prázdné ne', par('TEST x', { cislo: 'TEST-OPR-CN-5', projHlavicka: { cislo: 'OVP-CN-6' } }, false) !== ''
  && par('TEST x', { cislo: '', projHlavicka: { cislo: 'TEST-OVP-CN-6' } }, false) === ''
  && par('TEST x', { cislo: 'TEST-OPR-CN-5', projHlavicka: { cislo: '2026 - OPR - CN - ' } }, false) === '');
test('R4 cdVznikText: server ostrý — „OPR-CN-444“ a PROJ „OVP-CN-445“ projdou; OPR v hlavičce PROJ ne',
  vz(null, { cislo: 'OPR-CN-444' }, true, false) === '' && vz({ cislo: 'x' }, { cislo: 'x', projHlavicka: { cislo: 'OVP-CN-445' } }, true, false) === ''
  && /„OVP-CN-445“/.test(vz({ cislo: 'x' }, { cislo: 'x', projHlavicka: { cislo: 'OPR-CN-445' } }, true, false)));
test('R4 cdVznikText: server testovací — „TEST-OPR-CN-444“ projde, „OPR-CN-444“ → věta s „TEST-OPR-CN-444“',
  vz(null, { cislo: 'TEST-OPR-CN-444' }, true, true) === '' && /„TEST-OPR-CN-444“/.test(vz(null, { cislo: 'OPR-CN-444' }, true, true)));
test('R4 cdVznikText: prohlížeč (prostředí neznámé) — hlídá jen zápis, řadu a TEST- nechá serveru',
  vz(null, { cislo: 'OVP-CN-444' }, true) === '' && vz(null, { cislo: 'TEST-OPR-CN-444' }, true) === '' && /„OPR-CN-444“/.test(vz(null, { cislo: 'opr-cn-0444' }, true)));

// 5. O9
const z9 = { cislo: 'OPR-CN-444', pdDealId: '444', varianty: [{ id: 'a', data: {} }] };
const o1 = f('cdZtrataDealu')(z9, '');
test('O9: neodeslaná po odpojení → k odstranění', o1 && o1.tyka && o1.kOdstraneni && !o1.jenAdmin, o1);
const o2 = f('cdZtrataDealu')({ ...z9, varianty: [{ id: 'a', zamek: { zamceno: true } }] }, '555');
test('O9: odeslaná po přepojení → jen administrátor', o2 && o2.tyka && o2.jenAdmin && !o2.kOdstraneni, o2);
test('O9: deal zůstává → netýká se', f('cdZtrataDealu')(z9, '444').tyka === false);
const o3 = f('cdZtrataDealu')(z9, '555');
test('KLP2 NAV-B: neodeslaná na jiný deal → odmítnout s radou, bez štítku', o3 && o3.tyka && !o3.kOdstraneni && !o3.jenAdmin
  && o3.odmitnout === 'Kalkulace nese číslo dealu 444. Pro jiný deal založte kalkulaci tlačítkem Vygenerovat nabídku v novém dealu.', o3);
test('O9: stará řada → netýká se', f('cdZtrataDealu')({ cislo: '2026 - OPR - CN - 1', pdDealId: '444' }, '').tyka === false);
test('štítek drží, dokud deal nesedí', f('cdKOdstraneniDrzi')({ cislo: 'OPR-CN-444', pdDealId: '' }) === true
  && f('cdKOdstraneniDrzi')(z9) === false);

// 6. upozornění bez dealu, CN-<id>
test('bez dealu: upozornění', /nemá číslo z dealu/.test(f('cdBezDealuUpozorneni')('2026 - OPR - CN - 0412')));
test('číslo z dealu: bez upozornění', f('cdBezDealuUpozorneni')('OPR-CN-444.2') === '');
test('předloha / prázdno: bez upozornění', f('cdBezDealuUpozorneni')('2026 - OPR - CN - ') === '' && f('cdBezDealuUpozorneni')('') === '');
test('CN-444 od automatizace', f('cdCnVychoziDealu')('CN-444', '444') === true);
test('CN - 444 s mezerami', f('cdCnVychoziDealu')(' CN - 444 ', 444) === true);
test('CN-4444 není téhož dealu', f('cdCnVychoziDealu')('CN-4444', '444') === false);
test('OPR-CN-444 není výchozí CN', f('cdCnVychoziDealu')('OPR-CN-444', '444') === false);

// lišta upozornění v aplikaci (ui/cislo_deal_ui.js) nad zástupným ZAK
{
  let UI = {};
  G.esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  try { UI = require('./ui/cislo_deal_ui.js'); } catch (e) { UI = {}; }
  const lista = (cislo, proj) => { G.ZAK = proj ? { cislo: '', projHlavicka: { cislo } } : { cislo };
    return typeof UI.cdBezDealuLista === 'function' ? UI.cdBezDealuLista(proj ? 'proj' : 'ock') : '§chybí'; };
  test('lišta: stará řada → upozornění noprint', /class="cd-bez-dealu noprint"/.test(lista('2026 - OPR - CN - 0412')) && /nemá číslo z dealu/.test(lista('2026 - OPR - CN - 0412')));
  test('lišta: číslo z dealu → nic', lista('OPR-CN-444') === '');
  test('lišta PROJ: stará řada → upozornění', /nemá číslo z dealu/.test(lista('2026 - OVP - CN - 0412', true)));
  test('lišta PROJ: OVP-CN-445 → nic', lista('OVP-CN-445', true) === '');
  delete G.ZAK;
}

// sestavení
const build = fs.readFileSync(__dirname + '/../build.py', 'utf8');
test('build.py skládá cislo_deal.js', /'cislo_deal\.js'/.test(build));
const jm = fs.readFileSync(__dirname + '/../netlify/lib/jadro_moduly.cjs', 'utf8');
test('server (jadro_moduly.cjs) načítá cislo_deal.js', /src\/cislo_deal\.js/.test(jm));

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
