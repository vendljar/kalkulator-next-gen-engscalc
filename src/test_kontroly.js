/* Test #33 – kontrola logických chyb před odesláním nabídky.
 *
 * Deset pravidel, která hlídají to, co výpočet spočítá bez mrknutí oka, ale
 * co člověku nedává smysl: šachta o jednom nástupišti, opláštění bez
 * konstrukce, dveře širší než šachta, prázdná hlavička. Kalkulačka je počítá
 * poslušně dál – a právě proto se to při čtení výsledku snadno přehlédne.
 *
 * Tři věci, na kterých to stojí a které se snadno rozejdou:
 *
 *  1) NIC SE NEBLOKUJE (zadání Ad2 z 30. 7. 2026: „pouze rozsviť varování
 *     před nabídkou"). Všechna pravidla jsou úroveň 2 – varování. Kdyby se
 *     sem jednou vloudila tvrdá zábrana, uživatel by ji obešel tím, že by
 *     zadal nesmysl jinam, a hlídání by ztratilo důvěru.
 *  2) Čísla o nákladech a marži nepatří běžnému uživateli (stejné pravidlo
 *     jako u #36). Varování ale vidět musí – nabídku posílá právě on. Proto
 *     dvě podoby textu a test, že v té nepodrobné nezůstane ani koruna.
 *  3) Odklepnuté varování platí jen na to, co se odklepávalo. Kdyby
 *     potvrzení umlčelo i problém, který přibyl potom, byla by to tichá
 *     ztráta pojistky – horší než žádná pojistka.
 *
 * Očekávání se odvozují ze zadání a ceníku, ne z opsaných čísel: v repozitáři
 * jsou ukázkové ceny a opsaná hodnota by hlídala vzorek místo pravidla.
 */
const fs = require('fs');
const eng = require('./engine.js');
const ep = require('./engine_proj.js');

/* Modul si sousedy bere přes globální jména – v prohlížeči je všechno v jednom
 * skriptu, v Node se to musí podstrčit stejně, jako to udělá sestavení. */
const sl = require('./sleva.js');
global.slevaPodil = sl.slevaPodil;
global.slevaVyhodnot = sl.slevaVyhodnot;
/* Revize SM8 R1: kontrola slevy ptá se, co schválení kryje (schvalovani.js). */
Object.assign(global, { SLEVA_ROLE_POD_MEZI: sl.SLEVA_ROLE_POD_MEZI, SLEVA_ROLE_ZTRATA: sl.SLEVA_ROLE_ZTRATA });
global.schvalovaniSchvaleniKryje = require('./schvalovani.js').schvalovaniSchvaleniKryje;
global.schvalovaniKcNadSchvalenim = require('./schvalovani.js').schvalovaniKcNadSchvalenim;   // B257 (#930)
const zo = require('./zaokrouhleni.js');
global.cenaNabidkyOck = zo.cenaNabidkyOck;
global.cenaNabidkyProj = zo.cenaNabidkyProj;
const mz = require('./marze.js');
const ZC = require('./zkusebni_cenik.js');
global.marzePrehled = mz.marzePrehled;
global.marzeText = mz.marzeText;
global.marzeKc = mz.marzeKc;
global.marzePct = mz.marzePct;
const uk = require('./ukazkove.js');
global.ukazkoveStav = uk.ukazkoveStav;
global.ukazkoveKratce = uk.ukazkoveKratce;
const zk = require('./zakazka.js');
global.hlavickaVyplneno = zk.hlavickaVyplneno;

const kt = require('./kontroly.js');
const { KONTROLY_UROVEN, KONTROLY_UROVEN_ZABRANA, KONTROLY_VYSKA_DVERI,
        kontrolyPravidla, kontrolyProved,
        kontrolyText, kontrolyPotvrzeni, kontrolyPotvrzeniPlati } = kt;

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info || ''); } };
const JEKLY = JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8'));

/* ---------- podklad: zdravá zakázka, na které nesmí svítit nic ---------- */
const kopie = o => JSON.parse(JSON.stringify(o));
const NAST = { slevy: { minMarze: mz.MARZE_MIN_VYCHOZI, maxGlobalni: 0.30, stropy: { 'Obchodník': 0.05 } } };

/* Ceníky se zbaví značky ukázkových dat – jinak by K9 svítila v každém testu
 * a zdravý podklad by neexistoval. Že ji výchozí vzorek nese, hlídá #40. */
const CENIK = ZC.zkusebniCenik();
const CENIK_PROJ = ZC.zkusebniCenikProj();

function ctxZdravy(zmeny) {
  const zadani = kopie(eng.DEFAULT_ZADANI);
  const zadaniProj = kopie(ep.DEFAULT_ZADANI_PROJ);
  const ctx = {
    zadani, cenik: CENIK, cenikProj: CENIK_PROJ,
    projZadani: zadaniProj,
    sleva: sl.slevaDefault(),
    nast: NAST,
    zak: { cislo: '2026 - OPR - CN - 014', nazevAkce: 'Bytový dům Kolbenova',
           objednatel: 'Stavby s.r.o.' },
    zaokr: null,
  };
  if (zmeny) zmeny(ctx);
  /* Výpočty se dělají až po úpravě zadání, aby odvozené hodnoty odpovídaly. */
  try { ctx.vysledek = eng.vypocet(ctx.zadani, ctx.cenik, JEKLY, true); } catch (e) { ctx.vysledek = null; }
  try { ctx.projVysledek = ep.vypocetProj(ctx.projZadani, ctx.cenikProj); } catch (e) { ctx.projVysledek = null; }
  return ctx;
}

const kody = v => v.nalezy.map(n => n.kod);
const svitiJen = (v, kod) => kody(v).length === 1 && kody(v)[0] === kod;

/* ---------- 0) sleva projekce (#134, 12. 8. 2026) ----------
 * Do 12. 8. 2026 hlídala kontrola jen horní mez zrušeného pole „Globální sleva
 * PROJ" – víc hlídat nešlo, protože ta sleva neměla ani strop podle role, ani
 * schvalování. Teď má projekce vlastní slevu se stejnými pravidly jako sleva
 * na výtahovou šachtu, takže se hlídá stejně: nesmyslná hodnota, sleva pod
 * minimální marží a sleva nad stropem role bez schválení. Jen varování,
 * nic se neblokuje (pravidlo #10). */
{
  const sl = (zmena) => Object.assign({ procenta: 0, role: 'Obchodník', stav: '' }, zmena);
  const zaporna = kontrolyProved(ctxZdravy(c => { c.slevaProj = sl({ procenta: -5 }); }));
  test('záporná sleva projekce se ohlásí', kody(zaporna).includes('slevaProj'),
    kody(zaporna).join(','));
  test('sleva projekce jen varuje, neblokuje', zaporna.brani === false);
  const pres100 = kontrolyProved(ctxZdravy(c => { c.slevaProj = sl({ procenta: 140 }); }));
  test('sleva projekce nad sto procent se ohlásí', kody(pres100).includes('slevaProj'));
  const ceka = kontrolyProved(ctxZdravy(c => {
    c.slevaProj = sl({ procenta: 12, stav: 'čeká na schválení' }); }));
  test('neschválená sleva projekce nad stropem role se ohlásí',
    kody(ceka).includes('slevaProj'), kody(ceka).join(','));
  const schvalena = kontrolyProved(ctxZdravy(c => {
    c.slevaProj = sl({ procenta: 3, stav: 'schváleno automaticky' }); }));
  test('sleva projekce v mezích neruší', !kody(schvalena).includes('slevaProj'),
    kody(schvalena).join(','));
  /* A hlavně: sleva na výtahovou šachtu nesmí rozsvítit pravidlo projekce
   * a naopak. Právě tohle prolnutí se 12. 8. 2026 opravovalo. */
  const jenOck = kontrolyProved(ctxZdravy(c => {
    c.sleva = sl({ procenta: 140 }); }));
  test('sleva OCK nerozsvítí pravidlo projekce', !kody(jenOck).includes('slevaProj'),
    kody(jenOck).join(','));
  const jenProjSleva = kontrolyProved(ctxZdravy(c => {
    c.slevaProj = sl({ procenta: 140 }); }));
  test('sleva projekce nerozsvítí pravidlo OCK', !kody(jenProjSleva).includes('sleva'),
    kody(jenProjSleva).join(','));
}

/* výchozí maxGlobalni v ui/common.js se musí shodovat se záložním v kontroly.js */
const fs2 = require('fs');
const COMMON_TXT = fs2.readFileSync(__dirname + '/ui/common.js', 'utf8');
const mMax = COMMON_TXT.match(/maxGlobalni:\s*([0-9.]+)/);
test('ui/common.js má výchozí maxGlobalni', !!mMax && Math.abs(parseFloat(mMax[1]) - 0.30) < 1e-9,
  mMax && mMax[1]);

/* ---------- 0b) zakázka jen projekce (bez OCK), 2. 8. 2026 ----------
 * „Někdy jí prodáváme zvlášť." Když je zakázka označená jako jen projekce,
 * pravidla nad zadáním OCK mlčí — jinak by každá čistě projekční nabídka
 * svítila varováními o šachtě, kterou nikdo neprodává. Pravidla PROJ a
 * zábrana ukázkového ceníku platí dál. */
{
  const jenProj = kontrolyProved(ctxZdravy(c => {
    c.jenProj = true;
    c.zadani.sirka = 0;                       // rozbité zadání OCK…
    c.slevaProj = { procenta: 140, role: 'Obchodník', stav: '' };   // …a zároveň chyba v PROJ
  }));
  test('u zakázky jen PROJ pravidla OCK mlčí', !kody(jenProj).includes('rozmery'),
    kody(jenProj).join(','));
  test('pravidla PROJ platí dál', kody(jenProj).includes('slevaProj'),
    kody(jenProj).join(','));
  const sOck = kontrolyProved(ctxZdravy(c => { c.zadani.sirka = 0; }));
  test('bez příznaku se OCK hlídá jako dřív', kody(sOck).includes('rozmery'));
}

/* ---------- 1) katalog pravidel ---------- */
const pravidla = kontrolyPravidla();
/* Počet je tu schválně napevno: pravidlo přidané omylem (např. dvakrát
 * zkopírovaný blok) se jinak nepozná. Při vědomém přidání pravidla se
 * číslo zvedne spolu s testem toho pravidla. 12 = 10 z vlny B + „ico"
 * + „atypBezCeny" (obojí 30. 7. 2026; atypBezCeny má vlastní sadu
 * v test_atyp_katalog.js). 13. pravidlo „slevaProjMax" přibylo po auditu
 * 1. 8. 2026 (N4): globální sleva PROJ nad firemní maximum. */
/* 14. pravidlo „kapitoly" přibylo 23. 9. 2026 (K9-N32), 15. „terminAtyp"
 * 24. 9. 2026 (#330, TD1), 16. „nadDvermiBez" (N58, test_nadprazi.js)
 * a 17. „slevaWord" (P5 / K13-N56, test_k13_kontroly.js), obě 24. 9. 2026;
 * 18. „mustky" 25. 9. 2026 (P7 / K13-N59, test_mustky.js). */
/* 19. „cenaNula" 25. 9. 2026 (P2 / K16-N75): nulová nebo nečíselná cena = zábrana. */
/* 20. „slevaWordProj" a 21. „polozkyNavicWordProj" 25. 9. 2026 (P4 / K15-N66,
 * K14-N64, test_k16_proj_word.js): šablona PROJ neukáže slevu / vlastní položky. */
/* 22. „projZahranici" 29. 9. 2026 (P11) a 23. „profilNeznamy" 29. 9. 2026
 * (#372, dřív #365 ve větvi claude/stoic-cerf-j915ax): neznámý rozměr profilu. */
/* 24. „zapornaPolozka" 29. 9. 2026 (B111, větev claude/oprava-sesti-nalezu-v29.9.1):
 * záporná částka, množství nebo hodiny = zábrana. */
/* 25.–27. „planPlateb100", „planPlatebSoucet" (zábrany) a „planPlatebWordProj"
 * 30. 9. 2026 (etapa B plánu plateb, test_plan_plateb_sod.js). */
/* 28. „platbyWordOck" 30. 9. 2026 (etapa A platebních podmínek OCK, D1 + D2,
 * test_platby_ock.js): šablona CN v13 nevytiskne bez zálohy ani měsíční fakturaci. */
/* 29. „cenaWordProj" 30. 9. 2026 (K18-N92, test_k18_nalezy.js): šablona PROJ
 * nemá symbol ceny nabízené činnosti (v3 a geodetické zaměření). */
/* 30. „dodatekCesky" 30. 9. 2026 (K18-N96, test_k18_nalezy.js): dodatkový
 * text z ceníku zůstane v cizojazyčné nabídce česky. */
/* 31. „bokyDveri" 30. 9. 2026 (#375, test_svetliky_boky.js): mezera vedle
 * dveří při bocích „bez" a počet bočních světlíků. */
/* 32. „statikaDvakrat" 2. 10. 2026 (P5 / K19-N109, test_statika_oplasteni.js):
 * ručně přepsaná statika OCK a zároveň řádek statiky opláštění z ceníku. */
/* 33. „stranyDriv" 13. 10. 2026 (P6 / K19-N114, test_zamek_strany.js):
 * zakázka dřív počítala projekci i OCK — od P6 je druhá strana vynulovaná. */
/* 34.–35. „mustkyPrechodove" a „mustekStrecha" 17. 10. 2026 (#355, #356,
 * test_mustky.js): plechy v nástupišti s můstkem a střecha přes nejvyšší
 * můstek bez rozměrů — obojí upozornění. */
/* 38. „mustekRozmer" 20. 10. 2026 (K3-N17, O7, test_mustky.js): nezvykle
 * velký nebo nečíselný rozměr můstku — upozornění. */
/* 39. „dpzUvodWordProj" 20. 10. 2026 (D1); 40.–43. D2: jednostupnovaProj,
 * vyjezdCenaChybi, uvodProjNesedi, cestovneWordProj. */
/* 4. 11. 2026: + 3 pravidla ruční ceny #561, − nadDvermiBez #564 („bez" = prostor světlíku dozdí stavba). */
test('pravidel je padesát sedm (20. 10. 2026: + mustekRozmer, + dpzUvodWordProj D1, + 4 pravidla D2; 26. 10.: + platbyOck100 #517; 4. 11.: + 3 pravidla ruční ceny #561, − nadDvermiBez #564; 10. 11.: + vsModel1, vsSablona VS-E5 #595; 11. 11.: + vsSablonaSod C2 #583, sodNevyplneno a sodProjNevyplneno C3 #584, vsTvar VSD #586; 19. 11.: + dalsiUjednaniWordProj PG #3; 24. 11.: + rucniPolozkaCesky a rucniPolozkaWord RP #736/#740; 25. 11.: + rucniPolozkaPomer G1 #756; 4. 12.: + rucniPolozkaMustky MT5 #871)', pravidla.length === 57, pravidla.length);
test('kódy pravidel jsou jedinečné',
  new Set(pravidla.map(p => p.kod)).size === pravidla.length,
  pravidla.map(p => p.kod).join(','));
test('každé pravidlo se umí pojmenovat a říct, kam patří',
  pravidla.every(p => p.kod && p.nazev && p.kde), JSON.stringify(pravidla));

/* ---------- 2) zdravá zakázka mlčí ---------- */
const zdravy = kontrolyProved(ctxZdravy());
test('nad zdravou zakázkou se nerozsvítí nic',
  zdravy.varovat === false && zdravy.nalezy.length === 0, JSON.stringify(kody(zdravy)));
test('mlčení znamená prázdný text', kontrolyText(zdravy) === '' && kontrolyText(zdravy, { cisla: true }) === '');
test('prázdný kontext se nehádá', kontrolyProved(null).varovat === false
  && kontrolyProved({}).varovat === false);

/* ---------- 3) jednotlivá pravidla ---------- */

/* K1 – nesmyslný rozměr. Nula i záporné číslo projdou výpočtem bez chyby. */
const k1 = kontrolyProved(ctxZdravy(c => { c.zadani.sirka = 0; }));
test('K1 pozná nulový rozměr', svitiJen(k1, 'rozmery'), JSON.stringify(kody(k1)));
test('K1 řekne, který rozměr to je', /šířk/i.test(k1.nalezy[0].text), k1.nalezy[0].text);
const k1b = kontrolyProved(ctxZdravy(c => { c.zadani.prohluben = -0.5; }));
test('K1 pozná zápornou prohlubeň', kody(k1b).includes('rozmery'), JSON.stringify(kody(k1b)));
test('K1 nechá nulovou prohlubeň projít',
  !kody(kontrolyProved(ctxZdravy(c => { c.zadani.prohluben = 0; }))).includes('rozmery'));

/* K2 – jedno nástupiště. Výška podlaží by se dělila nulou. */
const k2 = kontrolyProved(ctxZdravy(c => { c.zadani.nastupiste = 1; }));
test('K2 pozná jediné nástupiště', kody(k2).includes('stanice'), JSON.stringify(kody(k2)));
/* N53 (hloubkový test 24. 9. 2026): průchozí šachta má nástupiště po
 * stranách A a C — A0 + C0 se 3 patry procházelo bez varování. */
if (typeof nastupisteCelkem === 'undefined') global.nastupisteCelkem = require('./engine.js').nastupisteCelkem;
const k2p = kontrolyProved(ctxZdravy(c => { Object.assign(c.zadani, { pruchoziSachta: true, nastupiste: 4, nastupisteA: 0, nastupisteC: 0, patra: 3 }); }));
test('N53: průchozí šachta bez nástupišť (A0 + C0) varuje', kody(k2p).includes('stanice'), JSON.stringify(kody(k2p)));
const k2pOk = kontrolyProved(ctxZdravy(c => { Object.assign(c.zadani, { pruchoziSachta: true, nastupiste: 0, nastupisteA: 3, nastupisteC: 1, patra: 3 }); }));
test('N53: průchozí šachta A3 + C1 projde i s nulou v poli nastupiste', !kody(k2pOk).includes('stanice'), JSON.stringify(kody(k2pOk)));

/* K3 – výšky nesedí. Ne „součet nesedí s výškou šachty": výška šachty je
 * v engine.js DOPOČÍTANÁ (prejezd + zdvih + prohlubeň), takže se s vlastním
 * součtem rozejít nemůže. Rozejít se dají dvě jiné věci, a ty se hlídají. */
const k3 = kontrolyProved(ctxZdravy(c => { c.zadani.nastupiste = 12; }));
test('K3 pozná nízkou světlou výšku podlaží', kody(k3).includes('vysky'), JSON.stringify(kody(k3)));
test('K3 se odvolá na dveřní otvor',
  new RegExp(String(KONTROLY_VYSKA_DVERI).replace('.', '[.,]')).test(k3.nalezy.find(n => n.kod === 'vysky').text),
  k3.nalezy.find(n => n.kod === 'vysky').text);
const k3b = kontrolyProved(ctxZdravy(c => { c.zadani.cistyVstupMm = 1600; }));
test('K3 pozná dveře širší než šachta', kody(k3b).includes('vysky'), JSON.stringify(kody(k3b)));
test('K3 nad výchozím zadáním mlčí', !kody(zdravy).includes('vysky'));

/* #855 PRES-ROH (text J. V. 1. 12. 2026): nízká světlá výška se jen ptá na výtah
 * přes roh. Text přesně podle zadání; číslo je SKUTEČNÁ světlá výška šachty
 * a hodnota konstanty, obojí na 2 desetinná místa s čárkou. Kód ani úroveň se
 * nemění. Šířka dveří má svou dnešní větu; oba problémy = obě věty za sebou. */
{
  const m2 = x => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
  const vetaRoh = sv => 'Světlá výška podlaží vychází ' + sv + ' m, méně než dveřní otvor ' + m2(KONTROLY_VYSKA_DVERI)
    + ' m. Jde o výtah přes roh? V takovém případě šachta postavit lze. Před vytištěním zkontrolujte zdvih a počet nástupišť.';
  const vetaSirka = 'Rozměry si odporují: sestava dveří je širší než šachta. Vyrobit se to dá, postavit ne.';
  const ctxR = ctxZdravy(c => { c.zadani.nastupiste = 12; });
  const nR = kontrolyProved(ctxR).nalezy.find(n => n.kod === 'vysky');
  const sv = ctxR.vysledek.odvozene.svetlaVyska;
  test('#855: text přes roh přesně podle J. V. se skutečnou světlou výškou', nR && nR.text === vetaRoh(m2(sv)), nR && nR.text);
  test('#855: číslo s desetinnou čárkou a dvěma místy, konstanta jako 2,30',
    /vychází \d+,\d\d m, méně než dveřní otvor 2,30 m\./.test(nR.text) && !/\d\.\d/.test(nR.text), nR.text);
  test('#855: kód i úroveň beze změny', nR.kod === 'vysky' && nR.uroven === KONTROLY_UROVEN, nR);
  /* Bez výsledku výpočtu: náhradní výpočet zdvih/(n−1) − 0,2 → 9/5 − 0,2 = 1,60. */
  const ctxB = ctxZdravy(c => { c.zadani.zdvih = 9; c.zadani.nastupiste = 6; });
  ctxB.vysledek = null;
  const nB = kontrolyProved(ctxB).nalezy.find(n => n.kod === 'vysky');
  test('#855: náhradní výpočet bez výsledku dá 1,60', nB && nB.text === vetaRoh('1,60'), nB && nB.text);
  const ctxO = ctxZdravy(c => { c.zadani.nastupiste = 12; c.zadani.cistyVstupMm = 1600; });
  const nO = kontrolyProved(ctxO).nalezy.filter(n => n.kod === 'vysky');
  test('#855: oba problémy → jeden nález, obě věty za sebou', nO.length === 1
    && nO[0].text === vetaRoh(m2(ctxO.vysledek.odvozene.svetlaVyska)) + ' ' + vetaSirka, nO.map(n => n.text));
  const nS = kontrolyProved(ctxZdravy(c => { c.zadani.cistyVstupMm = 1600; })).nalezy.find(n => n.kod === 'vysky');
  test('#855: jen široké dveře → dnešní věta beze změny', nS && nS.text === vetaSirka, nS && nS.text);
  /* Konstanta se v textu nepíše natvrdo: modul načtený s jinou výškou dveří (2,5 m)
   * musí v textu uvést 2,50 m. */
  {
    const zdroj = fs.readFileSync(__dirname + '/kontroly.js', 'utf8');
    const PUV = 'const KONTROLY_VYSKA_DVERI = ' + KONTROLY_VYSKA_DVERI + ';';
    const m = { exports: {} };
    if (zdroj.indexOf(PUV) >= 0)
      new Function('module', 'exports', 'require', zdroj.replace(PUV, 'const KONTROLY_VYSKA_DVERI = 2.5;'))(m, m.exports, require);
    const nK = m.exports.kontrolyProved
      ? m.exports.kontrolyProved(ctxZdravy(c => { c.zadani.nastupiste = 12; })).nalezy.find(n => n.kod === 'vysky') : null;
    test('#855: text sleduje konstantu (modul s 2,5 m → „dveřní otvor 2,50 m“)', !!nK && /méně než dveřní otvor 2,50 m\./.test(nK.text), nK && nK.text);
  }
  test('#855: kontrolyMetry formát', kt.kontrolyMetry(1.849) === '1,85' && kt.kontrolyMetry(2.3) === '2,30' && kt.kontrolyMetry(1.6) === '1,60');
}

/* K4 – opláštění bez konstrukce. Sáhne se přímo do součtů sekcí, protože
 * přesně tak to vypadá v nabídce: sklo je, nosit ho nemá co. */
const ctx4 = ctxZdravy();
ctx4.vysledek = kopie(ctx4.vysledek);
ctx4.vysledek.souctySekci.hrubaOck = { naklad: 0, marze: 0, sMarzi: 0 };
const k4b = kontrolyProved(ctx4);
test('K4 pozná opláštění bez konstrukce', kody(k4b).includes('oplasteniBezKonstrukce'),
  JSON.stringify(kody(k4b)));
test('K4 nad zdravou zakázkou mlčí', !kody(zdravy).includes('oplasteniBezKonstrukce'));

/* K5 – ATYP bez jediné hodiny navíc. Přirážka z ceníku se počítá sama,
 * ale práci navíc nikdo nezadal – to je typicky zapomenutá položka. */
const k5 = kontrolyProved(ctxZdravy(c => { c.zadani.atyp = true; }));
test('K5 pozná atyp bez práce navíc', kody(k5).includes('atypBezProjekce'), JSON.stringify(kody(k5)));
test('K5 zhasne, jakmile se hodiny doplní',
  !kody(kontrolyProved(ctxZdravy(c => { c.zadani.atyp = true; c.zadani.projekceAtypHod = 8; })))
    .includes('atypBezProjekce'));

/* K6 – sleva mimo rozsah. Záporné procento slevaVyhodnot() tiše ořízne na
 * nulu, takže se musí sáhnout na zadanou hodnotu, ne na výsledek. */
const k6 = kontrolyProved(ctxZdravy(c => { c.sleva = { procenta: -5, role: 'Obchodník', stav: '' }; }));
test('K6 pozná zápornou slevu', kody(k6).includes('sleva'), JSON.stringify(kody(k6)));
const k6b = kontrolyProved(ctxZdravy(c => { c.sleva = { procenta: 140, role: 'Obchodník', stav: '' }; }));
test('K6 pozná slevu přes sto procent', kody(k6b).includes('sleva'), JSON.stringify(kody(k6b)));
const k6c = kontrolyProved(ctxZdravy(c => {
  c.sleva = { procenta: 12, role: 'Obchodník', stav: 'čeká na schválení' };
}));
test('K6 pozná slevu nad stropem role bez schválení', kody(k6c).includes('sleva'), JSON.stringify(kody(k6c)));
test('K6 mlčí u slevy v mezích a schválené',
  !kody(kontrolyProved(ctxZdravy(c => {
    c.sleva = { procenta: 3, role: 'Obchodník', stav: 'schváleno automaticky' };
  }))).includes('sleva'));

/* K7 – marže pod minimem. Logika se nepřepisuje, bere se z #36 (marze.js);
 * dvě různá minima v jedné aplikaci by byla horší než žádné. */
const k7 = kontrolyProved(ctxZdravy(c => {
  c.cenik = Object.assign(kopie(CENIK), { marze: 0.03 });
}));
test('K7 pozná marži pod firemním minimem', kody(k7).includes('marze'), JSON.stringify(kody(k7)));
test('K7 nad zdravou zakázkou mlčí', !kody(zdravy).includes('marze'));

/* K8 – cena pod nákladem. Je to zvláštní pravidlo, i když #36 to taky vidí:
 * „malá marže" a „prodělek" se v hlavě čtou jinak. */
const k8 = kontrolyProved(ctxZdravy(c => {
  c.cenik = Object.assign(kopie(CENIK), { marze: 0.02 });
  c.sleva = { procenta: 40, role: 'Ředitel', stav: 'schváleno' };
}));
test('K8 pozná cenu pod nákladem', kody(k8).includes('cenaPodNakladem'), JSON.stringify(kody(k8)));
test('K8 nad zdravou zakázkou mlčí', !kody(zdravy).includes('cenaPodNakladem'));

/* K9 – ceník, který není ostrý. Poslední pojistka před odesláním; značku
 * vyhodnocuje #40, tady se jen připomíná na místě, kde dokument odchází.
 *
 * Od 30. 7. 2026 má dvě polohy a rozdíl mezi nimi je celý smysl pravidla:
 *   – ceník ze sestavení je PRÁZDNÝ (samé nuly) → tvrdá zábrana, nabídka
 *     nesmí vzniknout („za žádnou cenu"),
 *   – ceník je vyplněný, ale nese značku vymyšlených dat → varování.
 * Druhá poloha zůstává reálná: zmrazená kopie u starší varianty, spočítaná
 * ještě z ukázkových cen. */
const CENIK_PRAZDNY = kopie(eng.DEFAULT_CENIK);              // ukazkove + prazdny
const CENIK_UKAZKOVY = Object.assign(ZC.zkusebniCenik(), { ukazkove: true }); // čísla, ale ne ostrá

const k9 = kontrolyProved(ctxZdravy(c => { c.cenik = CENIK_PRAZDNY; }));
test('K9 pozná ceník, který není ostrý', kody(k9).includes('ukazkovyCenik'), JSON.stringify(kody(k9)));
const n9 = k9.nalezy.find(n => n.kod === 'ukazkovyCenik');
test('K9 u prázdného ceníku řekne, že se dokument nedá vytvořit',
  /nedá vytvořit/i.test(n9.text), n9.text);
test('K9 u prázdného ceníku je zábrana, ne varování',
  n9.uroven === KONTROLY_UROVEN_ZABRANA && k9.brani === true,
  JSON.stringify({ uroven: n9.uroven, brani: k9.brani }));
test('zábranu vypisuje i kodyBrani', k9.kodyBrani.includes('ukazkovyCenik'), JSON.stringify(k9.kodyBrani));

const k9u = kontrolyProved(ctxZdravy(c => { c.cenik = CENIK_UKAZKOVY; }));
const n9u = k9u.nalezy.find(n => n.kod === 'ukazkovyCenik');
test('K9 u vymyšlených cen jen varuje', /neposílejte/i.test(n9u.text), n9u.text);
test('vymyšlené ceny nic neblokují',
  n9u.uroven === KONTROLY_UROVEN && k9u.brani === false,
  JSON.stringify({ uroven: n9u.uroven, brani: k9u.brani }));
test('zdravý ceník neblokuje nic', zdravy.brani === false && zdravy.kodyBrani.length === 0);

/* K10 – prázdná hlavička. IČO v hlavičce od 30. 7. 2026 je, ale pravidlo
 * „hlavicka" ho záměrně nevyžaduje (nabídka odchází dřív, než je objednatel
 * potvrzený) – hlídá se číslo, název akce a objednatel. Platnost vyplněného
 * IČO řeší samostatné pravidlo „ico", testy má v test_ico.js. */
const k10 = kontrolyProved(ctxZdravy(c => { c.zak = { cislo: zk.ZAK_CISLO_PREDLOHA, nazevAkce: '', objednatel: '' }; }));
test('K10 pozná prázdnou hlavičku', kody(k10).includes('hlavicka'), JSON.stringify(kody(k10)));
test('K10 nepovažuje holou předlohu čísla za vyplněné číslo',
  /číslo/i.test(k10.nalezy.find(n => n.kod === 'hlavicka').text),
  k10.nalezy.find(n => n.kod === 'hlavicka').text);
test('K10 mlčí u vyplněné hlavičky', !kody(zdravy).includes('hlavicka'));

/* ---------- 4) víc problémů najednou ---------- */
/* Od 25. 9. 2026 (P2) je nesmyslný rozměr zábrana, proto tu už šířka 0
 * není — tahle část prověřuje souběh VAROVÁNÍ. Zábrany má oddíl níž. */
const vic = kontrolyProved(ctxZdravy(c => {
  c.zadani.nastupiste = 1;
  c.zak = { cislo: '', nazevAkce: '', objednatel: '' };
}));
test('víc problémů se sejde v jednom seznamu', vic.nalezy.length >= 3, JSON.stringify(kody(vic)));
test('pořadí je stálé (podle pořadí pravidel)',
  JSON.stringify(kody(vic)) === JSON.stringify(
    pravidla.map(p => p.kod).filter(k => kody(vic).includes(k))), JSON.stringify(kody(vic)));
test('žádný nález se neopakuje', new Set(kody(vic)).size === vic.nalezy.length);

/* ---------- 5) blokují jen vědomé výjimky ----------
 * Do 25. 9. 2026 jediná (prázdný ceník); od dávky A (P1, P2 kola 16) také
 * nesmyslný rozměr, nulová cena a sleva „schválená automaticky" nad stropem
 * role, která ji zadala. Ostatní zůstávají varováním. */
{
  const z1 = kontrolyProved(ctxZdravy(c => { c.zadani.sirka = 0; }));
  test('P2: nesmyslný rozměr zastaví dokument', z1.brani && z1.kodyBrani.includes('rozmery'), JSON.stringify(z1.kodyBrani));
  test('P2: zábrana se odklepnout nedá', kontrolyPotvrzeniPlati(kontrolyPotvrzeni(z1, 'x', 'y'), z1) === false);
}
/* ---------- 5a) dávka A kola 16 (P1, P2) ---------- */
{
  const brani = (fn) => kontrolyProved(ctxZdravy(fn));
  test('P2: rozteč 0 → dokument nevznikne', brani(c => { c.zadani.roztec = 0; }).brani);
  test('P2: zdvih −5 → dokument nevznikne', brani(c => { c.zadani.zdvih = -5; }).brani);
  test('P2: zdvih jako text → dokument nevznikne', brani(c => { c.zadani.zdvih = 'abc'; }).brani);

  /* HORNÍ HRANICE ZDVIHU (K17-N91, rozhodnutí J. V. 30. 9. 2026). Nález:
   * „zdvih 1 000 000 000 m dá nabídku 51,6 bil. Kč bez varování." J. V.:
   * „Nastav maximální zdvih na 99 m." Hranici má JEN zdvih. */
  const obr = brani(c => { c.zadani.zdvih = 1e9; });
  test('K17-N91: zdvih 1 000 000 000 m → zábrana „rozmery"',
    obr.brani && obr.kodyBrani.includes('rozmery'), JSON.stringify(obr.kodyBrani));
  const nObr = obr.nalezy.find(x => x.kod === 'rozmery') || {};
  test('K17-N91: věta jmenuje zdvih a hranici 99 m', /Zdvih/.test(nObr.text || '') && /99 m/.test(nObr.text || ''), nObr.text);
  test('K17-N91: a říká, že dokument nevznikne', /Dokument nevznikne/.test(nObr.text || ''), nObr.text);
  test('K17-N91: zábrana se odklepnout nedá', kontrolyPotvrzeniPlati(kontrolyPotvrzeni(obr, 'x', 'y'), obr) === false);
  test('K17-N91: zdvih přesně 99 m projde', !kody(brani(c => { c.zadani.zdvih = 99; })).includes('rozmery'));
  test('K17-N91: zdvih 99,01 m už ne', brani(c => { c.zadani.zdvih = 99.01; }).kodyBrani.includes('rozmery'));
  test('K17-N91: zdvih uložený jako text „150" se posoudí jako číslo',
    brani(c => { c.zadani.zdvih = '150'; }).kodyBrani.includes('rozmery'));
  test('K17-N91: jiné rozměry hranici nemají (šířka, hloubka, přejezd, prohlubeň 150 m)',
    ['sirka', 'hloubka', 'prejezd', 'prohluben'].every(k => !kody(brani(c => { c.zadani[k] = 150; })).includes('rozmery')));
  const obe = brani(c => { c.zadani.zdvih = 1e9; c.zadani.roztec = 0; });
  const tObe = (obe.nalezy.find(x => x.kod === 'rozmery') || {}).text || '';
  test('K17-N91: s dalším nesmyslným rozměrem jeden nález a obě věci ve větě',
    obe.nalezy.filter(x => x.kod === 'rozmery').length === 1 && /rozteč/.test(tObe) && /99 m/.test(tObe), tObe);
  test('K17-N91: hranice je jedna konstanta (čte ji i pole Zdvih v zadání)', kt.KONTROLY_ZDVIH_MAX_M === 99, kt.KONTROLY_ZDVIH_MAX_M);
  const bezMustku = brani(c => { c.zadani.mustek = true; c.cenik = Object.assign({}, CENIK); delete c.cenik.mustekKc; });
  test('P2: chybějící cena v ceníku nedá NaN v součtu', bezMustku.nalezy && isFinite(ctxZdravy(c => {
    c.zadani.mustek = true; c.cenik = Object.assign({}, CENIK); delete c.cenik.mustekKc; }).vysledek.souhrn.zakladCena));
  const nula = kontrolyProved(Object.assign(ctxZdravy(), { vysledek: { souhrn: { zakladCena: 0, zakladNaklad: 0 } } }));
  test('P2: nulová cena OCK → cenaNula zastaví dokument', nula.brani && nula.kodyBrani.includes('cenaNula'), JSON.stringify(nula.kodyBrani));
  const nan = kontrolyProved(Object.assign(ctxZdravy(), { vysledek: { souhrn: { zakladCena: NaN, zakladNaklad: 0 } } }));
  test('P2: cena NaN → zastaví dokument', nan.kodyBrani.includes('cenaNula'));
  test('P2: zdravá zakázka nic nezastaví', kontrolyProved(ctxZdravy()).brani === false, JSON.stringify(kontrolyProved(ctxZdravy()).kodyBrani));
  const auto = (role, p) => kontrolyProved(ctxZdravy(c => {
    c.sleva = Object.assign(sl.slevaDefault(), { procenta: p, role, stav: 'schváleno automaticky' }); }));
  const stropObch = Math.round(((NAST.slevy.stropy || {})['Obchodník'] || 0.05) * 100);
  test('P1: „schváleno automaticky" nad stropem role zadavatele → dokument nevznikne',
    auto('Obchodník', stropObch + 1).kodyBrani.includes('sleva'), JSON.stringify(auto('Obchodník', stropObch + 1).kodyBrani));
  test('P1: automaticky schválená sleva do stropu projde', !auto('Obchodník', Math.max(1, stropObch)).kodyBrani.includes('sleva'));
}

/* ---------- 5b) původní oddíl ----------
 * Pravidlo „nic se neblokuje natvrdo" (KONTROLY_UROVEN = 2) platí dál pro
 * všechna pravidla kromě prázdného ceníku. Testuje se obojí: že ostatní
 * nálezy zůstaly varováním, i že ta jedna výjimka opravdu zabírá. */
test('všechny ostatní nálezy jsou varování, ne zákaz',
  vic.nalezy.every(n => n.uroven === KONTROLY_UROVEN) && KONTROLY_UROVEN === 2,
  JSON.stringify(vic.nalezy.map(n => n.uroven)));
test('bez prázdného ceníku nic neblokuje', vic.brani === false, JSON.stringify(kody(vic)));
const textVse = kontrolyText(kontrolyProved(ctxZdravy(c => {
  c.zadani.sirka = 0; c.zadani.atyp = true; c.cenik = CENIK_UKAZKOVY;
})), { cisla: true });
test('text varování nikde nepřikazuje ani neblokuje',
  !/nesmí|zakázán|zakázan|blokov|nelze pokračovat|nelze odeslat/i.test(textVse), textVse);
test('zábrana má vlastní text, který se dá ukázat samostatně',
  k9.textBrani.length > 0 && k9.textBrani === n9.text, k9.textBrani);
/* vsModel1 a vsSablona: VS-E5 #595 (10. 11. 2026, test_vs_kontroly.js). bokyDveri od #381 (1. 10. 2026): ruční šířka bočního světlíku v Modelu 2
 * širší než mezera vedle dveří nebo „nevejdou se" zastaví dokumenty OCK. */
test('v katalogu pravidel je poznat, které umí zastavit dokument',
  pravidla.filter(p => p.zabranaMozna).map(p => p.kod).join(',') === 'rozmery,profilNeznamy,zapornaPolozka,cenaNula,bokyDveri,sleva,slevaProj,ukazkovyCenik,planPlateb100,planPlatebSoucet,cenovaVyjimka,rucniCenaNepotvrzena,vsModel1,vsSablona',
  JSON.stringify(pravidla.filter(p => p.zabranaMozna).map(p => p.kod)));

/* ---------- 6) dvě podoby textu ---------- */
const penizeStav = kontrolyProved(ctxZdravy(c => {
  c.cenik = Object.assign(kopie(CENIK), { marze: 0.02 });
  c.sleva = { procenta: 40, role: 'Ředitel', stav: 'schváleno' };
}));
const strucne = kontrolyText(penizeStav);
const podrobne = kontrolyText(penizeStav, { cisla: true });
test('stručný text neprozradí žádnou částku', !/Kč/.test(strucne), strucne);
test('stručný text přesto řekne, že je marže pod minimem',
  /marž/i.test(strucne) && /minim/i.test(strucne), strucne);
test('podrobný text částku uvede', /Kč/.test(podrobne), podrobne);
test('bez voleb se čísla neprozrazují', kontrolyText(penizeStav) === strucne);
test('text vyjmenuje všechny nálezy',
  penizeStav.nalezy.every(n => strucne.includes(n.text)), strucne);

/* ---------- 7) potvrzení platí jen na to, co se odklepávalo ---------- */
const p1 = kontrolyPotvrzeni(vic, 'Vendl', '2026-07-30T08:00:00.000Z');
test('potvrzení si pamatuje kdo, kdy a co', p1.kdo === 'Vendl' && p1.kdy === '2026-07-30T08:00:00.000Z'
  && p1.pocet === vic.nalezy.length && p1.kody.length === vic.nalezy.length, JSON.stringify(p1));
test('potvrzení platí na tentýž stav', kontrolyPotvrzeniPlati(p1, vic) === true);
test('bez potvrzení nic neplatí', kontrolyPotvrzeniPlati(null, vic) === false);
const vicPlus = kontrolyProved(ctxZdravy(c => {
  c.zadani.nastupiste = 1;
  c.zadani.sirka = 0;
  c.zak = { cislo: '', nazevAkce: '', objednatel: '' };
  c.cenik = CENIK_UKAZKOVY;                      // přibude vymyšlený ceník
}));
test('nový problém potvrzení zneplatní', kontrolyPotvrzeniPlati(p1, vicPlus) === false,
  JSON.stringify(kody(vicPlus)));

/* Zábranu odklepnout nejde – jinak by to nebyla zábrana, ale varování
 * s tlačítkem navíc. Potvrzení se pořídí přesně na ten stav a stejně neplatí. */
const zabrana = kontrolyProved(ctxZdravy(c => { c.cenik = CENIK_PRAZDNY; }));
const pZab = kontrolyPotvrzeni(zabrana, 'Vendl', '2026-07-30T08:00:00.000Z');
test('zábranu nejde odklepnout ani potvrzením na tentýž stav',
  kontrolyPotvrzeniPlati(pZab, zabrana) === false, JSON.stringify(pZab.kody));
const vicMin = kontrolyProved(ctxZdravy(c => { c.zadani.nastupiste = 1; }));
test('ubere-li se problém, potvrzení dál platí', kontrolyPotvrzeniPlati(p1, vicMin) === true,
  JSON.stringify(kody(vicMin)));
test('potvrzení nad čistým stavem platí vždycky', kontrolyPotvrzeniPlati(p1, zdravy) === true);

/* ---------- 8) rozbité pravidlo nesmí shodit celou kontrolu ---------- */
/* Kontrola běží nad rozdělaným zadáním, kde může chybět cokoli. Kdyby jediné
 * pravidlo spadlo na nedefinované hodnotě a vzalo s sebou panel, zmizela by
 * i varování, která fungují – tichá ztráta všech ostatních pojistek. */
const rozbity = kontrolyProved({ zadani: { sirka: 0 }, zak: null, sleva: null, nast: NAST,
                                 vysledek: { souhrn: null }, projVysledek: undefined });
test('nekompletní kontext nic neshodí a nálezy dorazí',
  rozbity.varovat === true && kody(rozbity).includes('rozmery'), JSON.stringify(kody(rozbity)));

/* ---------- 9) nevyplněné kapitoly nabídky (23. 9. 2026, K9-N32) ---------- */
{
  const fm = require('./firma.js');
  global.firmaKapitolyPrazdne = fm.firmaKapitolyPrazdne;
  const s = (firma, extra) => kontrolyProved(Object.assign({ nast: Object.assign({}, NAST, { firma }) }, extra || {}));
  const plna = fm.firmaDefault();
  test('K9-N32: vyplněné kapitoly nic nehlásí', !kody(s(plna)).includes('kapitoly'), JSON.stringify(kody(s(plna))));
  const bez = Object.assign({}, plna, { kapPozadavky: '', kapTerminy: '  \n ', kapPredani: '' });
  const n = s(bez).nalezy.find(x => x.kod === 'kapitoly');
  test('K9-N32: prázdné IV.–VI. se hlásí před nabídkou', !!n, JSON.stringify(kody(s(bez))));
  test('K9-N32: text jmenuje chybějící kapitoly a kde se vyplňují',
    !!n && /IV\. /.test(n.text) && /V\. termíny/.test(n.text) && /VI\. /.test(n.text) && /Nastavení → Podmínky a texty nabídky/.test(n.text), n && n.text);
  test('K9-N32: doložky vyplněné, tak je text nejmenuje', !!n && !/doložky/.test(n.text), n && n.text);
  test('K9-N32: je to varování, ne zábrana', !!n && n.uroven === KONTROLY_UROVEN);
  const en = Object.assign({}, plna, { kapTerminyEn: '' });
  test('K9-N32: anglická nabídka hlídá anglické kapitoly',
    kody(s(en, { jazyk: 'en' })).includes('kapitoly') && !kody(s(en, { jazyk: 'cz' })).includes('kapitoly'));
  test('K9-N32: zakázka jen projekce pravidlo nemá (kapitoly jsou v nabídce OCK)',
    !kody(s(bez, { jenProj: true })).includes('kapitoly'));
  test('K9-N32: bez firmy v kontextu pravidlo mlčí', !kody(kontrolyProved({ nast: NAST })).includes('kapitoly'));
}


/* ---------- 10) termín dodání u atypické zakázky (24. 9. 2026, #330, TD1) ---------- */
{
  const fm = require('./firma.js');
  global.firmaKapitola = fm.firmaKapitola;
  /* Starý text kapitoly V. s pevnou lhůtou (výchozí od O3 nese {TERMIN}). */
  const firma = Object.assign(fm.firmaDefault(), { terminDodaniOck: 'cca 12 týdnů', terminAtypTydny: '4',
    kapTerminy: fm.DEFAULT_FIRMA.kapTerminy.replace('{TERMIN}', 'cca 12 týdnů') });
  const s = (f, extra, atyp) => kontrolyProved(Object.assign({
    nast: Object.assign({}, NAST, { firma: f }), zadani: Object.assign(kopie(eng.DEFAULT_ZADANI), { atyp: atyp !== false }),
    terminDodani: 'cca 16 týdnů (vč. 4 týdnů za ATYP)' }, extra || {}));
  const n = s(firma).nalezy.find(x => x.kod === 'terminAtyp');
  test('#330: ATYP a v kapitole V. zůstala standardní lhůta — hlásí dvě různá čísla', !!n, JSON.stringify(kody(s(firma))));
  test('#330: text jmenuje oba termíny a kde se opravuje',
    !!n && /16 týdnů/.test(n.text) && /12 týdnů/.test(n.text) && /Kapitoly nabídky/.test(n.text), n && n.text);
  test('#330: je to varování, ne zábrana', !!n && n.uroven === KONTROLY_UROVEN);
  const bezCisla = Object.assign({}, firma, { kapTerminy: 'Zahájení montáže po podpisu SoD.\nMontáž cca 1-2 týdny.' });
  test('#330: kapitola V. bez standardní lhůty nic nehlásí (1–2 týdny montáže nejsou termín dodání)',
    !kody(s(bezCisla)).includes('terminAtyp'), JSON.stringify(kody(s(bezCisla))));
  test('#330: běžná zakázka (bez ATYP) pravidlo nemá',
    !kody(s(firma, { terminDodani: 'cca 12 týdnů' }, false)).includes('terminAtyp'));
  test('#330: ATYP bez vyplněné lhůty ve Firmě — hlásí, že prodloužení v nabídce nebude',
    /Smluvní standardy/.test((s(firma, { terminDodani: '' }).nalezy.find(x => x.kod === 'terminAtyp') || {}).text || ''));
  test('#330: anglická kapitola se hlídá také (weeks)',
    kody(s(Object.assign({}, firma, { kapTerminyEn: 'Installation will start approx. 12 weeks from contract signature.' }), { jazyk: 'en' })).includes('terminAtyp'));
  test('#330: zakázka jen projekce pravidlo nemá', !kody(s(firma, { jenProj: true })).includes('terminAtyp'));
  test('O3/TD1: starý text s pevnou lhůtou — rada „nahraďte číslo značkou {TERMIN}"',
    !!n && /značkou \{TERMIN\}/.test(n.text), n && n.text);
  /* Značka {TERMIN} ve výchozím textu (dávka O3 / TD1, 19. 10. 2026). */
  const znacka = Object.assign(fm.firmaDefault(), { terminDodaniOck: 'cca 12 týdnů', terminAtypTydny: '4' });
  test('O3/TD1: výchozí text kapitoly V. nese {TERMIN}', /\{TERMIN\}/.test(znacka.kapTerminy));
  test('O3/TD1: ATYP + {TERMIN} — dvě čísla vzniknout nemůžou, nic se nehlásí',
    !kody(s(znacka)).includes('terminAtyp'), JSON.stringify(kody(s(znacka))));
  test('O3/TD1: běžná zakázka bez termínu v krycím listu, lhůta ve Firmě — mlčí (dosadí se lhůta)',
    !kody(s(znacka, { terminDodani: '' }, false)).includes('terminAtyp'));
  const dleDohody = (atyp) => (s(Object.assign({}, znacka, { terminDodaniOck: '' }), { terminDodani: '' }, atyp)
    .nalezy.find(x => x.kod === 'terminAtyp') || {}).text || '';
  test('O3/TD1: bez termínu i lhůty — hlásí „dle dohody" (běžná zakázka)', /dle dohody/.test(dleDohody(false)), dleDohody(false));
  test('O3/TD1: bez termínu i lhůty — hlásí „dle dohody" (ATYP)', /dle dohody/.test(dleDohody(true)) && /ATYP/.test(dleDohody(true)));
  const bezAtyp = (s(znacka, { terminDodani: '' }).nalezy.find(x => x.kod === 'terminAtyp') || {}).text || '';
  test('O3/TD1: ATYP bez termínu v krycím listu (lhůta ve Firmě bez ATYP) — hlásí lhůtu bez prodloužení',
    /bez prodloužení za ATYP/.test(bezAtyp) && /cca 12 týdnů/.test(bezAtyp), bezAtyp);
  test('O3/TD1: běžná zakázka se starým textem a smazaným termínem — mlčí (ATYP se netýká)',
    !kody(s(firma, { terminDodani: '' }, false)).includes('terminAtyp'));
  test('O3/TD1: běžná zakázka se starým textem a jiným termínem — mlčí',
    !kody(s(firma, { terminDodani: '20 týdnů' }, false)).includes('terminAtyp'));
  test('O3/TD1: EN text se značkou (jazyk en) — nic nehlásí',
    !kody(s(znacka, { jazyk: 'en' })).includes('terminAtyp'));
}

/* #521 (26. 10. 2026, nález M3): hlášky kontrol posílaly do „Nastavení → Firma →
 * Kapitoly nabídky / Smluvní standardy“, obě sekce jsou ale od 20. 8. 2026 na
 * záložce Nastavení → Smlouvy / Šablony. Všechny čtyři hlášky (kapitoly, termín
 * „dle dohody“, ATYP bez lhůty, dvě čísla) musí vést tam a Firmu nejmenovat. */
{
  const fm = require('./firma.js');
  global.firmaKapitolyPrazdne = fm.firmaKapitolyPrazdne;
  global.firmaKapitola = fm.firmaKapitola;
  const txt = (firma, extra) => (kontrolyProved(Object.assign({ nast: Object.assign({}, NAST, { firma }) }, extra || {}))
    .nalezy.find(x => x.kod === (extra && extra.zadani ? 'terminAtyp' : 'kapitoly')) || {}).text || '';
  const z = atyp => Object.assign(kopie(eng.DEFAULT_ZADANI), { atyp });
  const zaklad = Object.assign(fm.firmaDefault(), { terminDodaniOck: 'cca 12 týdnů', terminAtypTydny: '4' });
  const stary = Object.assign({}, zaklad, { kapTerminy: fm.DEFAULT_FIRMA.kapTerminy.replace('{TERMIN}', 'cca 12 týdnů') });
  const hlasky = {
    kapitoly: txt(Object.assign({}, zaklad, { kapPredani: '' })),
    dleDohody: txt(Object.assign({}, zaklad, { terminDodaniOck: '' }), { zadani: z(false), terminDodani: '' }),
    atypBezLhuty: txt(Object.assign({}, stary, { terminDodaniOck: '' }), { zadani: z(true), terminDodani: '' }),
    dveCisla: txt(stary, { zadani: z(true), terminDodani: 'cca 16 týdnů (vč. 4 týdnů za ATYP)' }),
  };
  /* ATYP se smazaným termínem v krycím listu: rada je krycí list, místo lhůty jen „z Nastavení“. */
  const smazany = txt(zaklad, { zadani: z(true), terminDodani: '' });
  test('#521: ATYP se smazaným termínem — lhůta „ze Smluvních standardů“, ne „z Firmy“',
    /ze Smluvních standardů/.test(smazany) && !/Firmy/.test(smazany), smazany);
  for (const [k, t] of Object.entries(hlasky)) {
    test('#521: hláška ' + k + ' vede do Nastavení → Podmínky a texty nabídky', /Nastavení → Podmínky a texty nabídky/.test(t), t);
    test('#521: hláška ' + k + ' neposílá do Nastavení → Firemní údaje ani „z Firmy“', !!t && !/Firma|Firmy/.test(t), t);
  }
  test('#521: kapitoly a dvě čísla jmenují sekci Kapitoly nabídky',
    /Kapitoly nabídky/.test(hlasky.kapitoly) && /Kapitoly nabídky/.test(hlasky.dveCisla), hlasky);
  test('#521: dle dohody a ATYP bez lhůty jmenují sekci Smluvní standardy',
    /Smluvní standardy/.test(hlasky.dleDohody) && /Smluvní standardy/.test(hlasky.atypBezLhuty), hlasky);
}

/* B111 (29. 9. 2026) — záporná vlastní položka, množství nebo hodiny je
 * zábrana: dokument nevznikne, dokud se to neopraví. Kladná položka
 * pravidlo nespustí. Před opravou pravidlo neexistovalo (kód chyběl). */
{
  const sKladnou = kontrolyProved(ctxZdravy(c => { c.zadani.vlastniPolozky.hrubaOck = [{ nazev: 'Úprava', mnozstvi: 1, cena: 302167 }]; }));
  test('B111: kladná vlastní položka pravidlo zapornaPolozka nespustí', !kody(sKladnou).includes('zapornaPolozka'), JSON.stringify(kody(sKladnou)));
  const sZap = kontrolyProved(ctxZdravy(c => { c.zadani.vlastniPolozky.hrubaOck = [{ nazev: 'Úprava', mnozstvi: 1, cena: -302167 }]; }));
  const nZap = sZap.nalezy.find(x => x.kod === 'zapornaPolozka');
  test('B111: záporná vlastní položka OCK → kód zapornaPolozka', !!nZap, JSON.stringify(kody(sZap)));
  test('B111: zapornaPolozka je zábrana (brani true, v kodyBrani)', !!nZap && nZap.uroven === KONTROLY_UROVEN_ZABRANA
    && sZap.brani === true && sZap.kodyBrani.includes('zapornaPolozka'), JSON.stringify({ brani: sZap.brani, kodyBrani: sZap.kodyBrani }));
  test('B111: zábranu nejde odklepnout', !kontrolyPotvrzeniPlati(kontrolyPotvrzeni(sZap, 'x'), sZap));
  const sMn = kontrolyProved(ctxZdravy(c => { c.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': -5 }; }));
  test('B111: záporný přepis množství → zapornaPolozka', kody(sMn).includes('zapornaPolozka'), JSON.stringify(kody(sMn)));
  const sHod = kontrolyProved(ctxZdravy(c => { c.zadani.montazZakladHod = -24; }));
  test('B111/N56: záporné hodiny montáže → zapornaPolozka', kody(sHod).includes('zapornaPolozka'), JSON.stringify(kody(sHod)));
  const sProj = kontrolyProved(ctxZdravy(c => { c.projZadani.sekce[0].polozky.push({ nazev: 'Úprava', typ: 'fix', cena: -90400, vlastni: true }); }));
  const nProj = sProj.nalezy.find(x => x.kod === 'zapornaPolozka');
  test('B111: záporná fixní položka PROJ → zapornaPolozka a text jmenuje kalkulaci PROJ', !!nProj && /PROJ/.test(nProj.text), nProj && nProj.text);
}

/* #377 (1. 10. 2026) — ZÁBRANY BLOKUJÍ DOKUMENTY, kterých se týkají.
 * Do v30.9.4 brána dokumentů zábrany z kontrol nečetla (zdvih −5 m dal
 * nabídku). kontrolyZabranaDokumentu rozhoduje, který dokument zastaví:
 * OCK pravidla jen dokumenty OCK, PROJ pravidla jen PROJ, plnou moc nic.
 * Před opravou funkce neexistovala (všechny testy oddílu selžou). */
{
  const zd = kt.kontrolyZabranaDokumentu || (() => { throw new Error('kontrolyZabranaDokumentu chybí'); });
  const zkus = (n, fn) => { try { fn(); } catch (e) { test(n, false, e.message); } };
  zkus('#377: brána dokumentů', () => {
    const zdvih = kontrolyProved(ctxZdravy(c => { c.zadani.zdvih = 120; }));
    const hl = zd(zdvih, 'nabidka');
    test('#377: zdvih 120 m zastaví nabídku OCK (Word)', /Nesmyslný rozměr nebo počet/.test(hl) && /99 m/.test(hl), hl);
    test('#377: … i náhled/tisk, SoD OCK a krycí list OCK (BO, Techdata, jazyk)',
      ['nabidkaTisk', 'sod', 'kryci_bo', 'kryci_techdata', 'nabidka_en'].every(t => zd(zdvih, t) === hl));
    test('#377: zábrana OCK nezastaví dokumenty PROJ ani plnou moc',
      ['nabidkaProj', 'nabidkaProjTisk', 'sodProj', 'kryciproj_bo', 'plnaMoc'].every(t => zd(zdvih, t) === ''));
    test('#377: neznámý typ / bez typu nic nezastaví', zd(zdvih, '') === '' && zd(zdvih, 'jinyDokument') === '');
    test('#377: po opravě zdvihu cesta volná', zd(kontrolyProved(ctxZdravy(c => { c.zadani.zdvih = 12; })), 'nabidka') === '');
    test('#377: zdvih −5 zastaví nabídku OCK', zd(kontrolyProved(ctxZdravy(c => { c.zadani.zdvih = -5; })), 'nabidka') !== '');

    const sp = kontrolyProved(ctxZdravy(c => {
      c.slevaProj = Object.assign(sl.slevaDefault(), { procenta: 50, role: 'Obchodník', stav: 'schváleno automaticky' }); }));
    test('#377: sleva projekce nad stropem zastaví nabídku a SoD PROJ',
      sp.kodyBrani.includes('slevaProj') && /Sleva projekce/.test(zd(sp, 'nabidkaProj')) && zd(sp, 'sodProj') !== '' && zd(sp, 'kryciproj_techdata') !== '',
      JSON.stringify(sp.kodyBrani));
    test('#377: … a nezastaví dokumenty OCK ani plnou moc', ['nabidka', 'nabidkaTisk', 'sod', 'kryci_bo', 'plnaMoc'].every(t => zd(sp, t) === ''));

    const zapProj = kontrolyProved(ctxZdravy(c => { c.projZadani.sekce[0].polozky.push({ nazev: 'Úprava', typ: 'fix', cena: -90400, vlastni: true }); }));
    test('#377: záporná položka PROJ zastaví PROJ, ne OCK', zd(zapProj, 'nabidkaProj') !== '' && zd(zapProj, 'nabidka') === '');
    const zapOck = kontrolyProved(ctxZdravy(c => { c.zadani.vlastniPolozky.hrubaOck = [{ nazev: 'Úprava', mnozstvi: 1, cena: -302167 }]; }));
    test('#377: záporná položka OCK zastaví OCK, ne PROJ', zd(zapOck, 'nabidka') !== '' && zd(zapOck, 'nabidkaProj') === '');
    const nula = kontrolyProved(Object.assign(ctxZdravy(), { vysledek: { souhrn: { zakladCena: 0, zakladNaklad: 0 } } }));
    test('#377: nulová cena OCK zastaví OCK, ne PROJ', zd(nula, 'sod') !== '' && zd(nula, 'sodProj') === '');

    /* B113 (#374, 6. 10. 2026): projekce za 0 Kč v KOMBINOVANÉ nabídce
     * (ne „jen projekce") nespustila nic — 0 není < 0 a nejde o jenProj.
     * Ceník PROJ samé nuly (ceník sestavení bez značky) dal dokument PROJ
     * za nula korun. Teď: projekce, která má co prodávat (položka ne
     * vyřazená ani vypnutá nulou), a vyjde 0 → zastaví dokumenty PROJ.
     * Před opravou první dva testy selžou. */
    const cpNula = JSON.parse(JSON.stringify(CENIK_PROJ));
    Object.keys(cpNula.sazby || {}).forEach(k => { cpNula.sazby[k] = 0; });
    Object.keys(cpNula.fixy || {}).forEach(k => { cpNula.fixy[k] = 0; });
    const projNula = kontrolyProved(ctxZdravy(c => { c.cenikProj = cpNula; }));
    test('B113: projekce za 0 Kč v kombinované nabídce zastaví nabídku a SoD PROJ',
      projNula.kodyBrani.includes('cenaNula') && /PROJ/.test(zd(projNula, 'nabidkaProj')) && zd(projNula, 'sodProj') !== '' && zd(projNula, 'kryciproj_bo') !== '',
      JSON.stringify(projNula.kodyBrani));
    test('B113: … a nezastaví dokumenty OCK', ['nabidka', 'nabidkaTisk', 'sod', 'kryci_bo', 'plnaMoc'].every(t => zd(projNula, t) === ''));
    const projVyr = kontrolyProved(ctxZdravy(c => { c.cenikProj = cpNula;
      c.projZadani.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = true; })); }));
    test('B113: projekce, která se neprodává (vše vyřazené), dokument nezastaví', !projVyr.kodyBrani.includes('cenaNula'), JSON.stringify(projVyr.kodyBrani));
    const projVyp = kontrolyProved(ctxZdravy(c => { c.cenikProj = cpNula;
      c.projZadani.sekce.forEach(s => s.polozky.forEach(p => { if (p.typ === 'hod') { p.hodiny = 0; p.rezerva = 0; } else p.cenaPrepis = 0; })); }));
    test('B113: projekce vypnutá nulou (hodiny 0, fix přepsaný na 0) dokument nezastaví', !projVyp.kodyBrani.includes('cenaNula'), JSON.stringify(projVyp.kodyBrani));
    test('B113: zdravá projekce v kombinované nabídce nic nezastaví', zd(kontrolyProved(ctxZdravy()), 'nabidkaProj') === '');

    test('#377: hláška nese název pravidla i text nálezu',
      (() => { const n = zdvih.nalezy.find(x => x.kod === 'rozmery'); return hl.indexOf(n.nazev + ': ' + n.text) >= 0; })(), hl);
    /* Zábrany hlídané jinde (prázdný ceník, plán plateb) se tu nezdvojují. */
    const fake = { nalezy: [{ kod: 'ukazkovyCenik', uroven: KONTROLY_UROVEN_ZABRANA, nazev: 'x', text: 'y' },
      { kod: 'planPlateb100', uroven: KONTROLY_UROVEN_ZABRANA, nazev: 'x', text: 'y', strany: ['ock', 'proj'] }] };
    test('#377: prázdný ceník a plán plateb nechává brána jejich vlastním hlídačům',
      zd(fake, 'nabidka') === '' && zd(fake, 'nabidkaProj') === '');
    /* Varování (úroveň 2) — ani pravidla nad symboly šablon — nic nezastaví. */
    const war = { nalezy: ['slevaWord', 'platbyWordOck', 'cenaWordProj', 'planPlatebWordProj', 'dodatekCesky', 'marze']
      .map(k => ({ kod: k, uroven: KONTROLY_UROVEN, nazev: k, text: k })) };
    test('#377: varování (i nad symboly šablon) dokument nezastaví', ['nabidka', 'nabidkaProj', 'sod', 'sodProj'].every(t => zd(war, t) === ''));
    const pr = kontrolyPravidla();
    test('#377: pravidla nad šablonami nemají zábranu',
      ['slevaWord', 'platbyWordOck', 'slevaWordProj', 'polozkyNavicWordProj', 'cenaWordProj', 'planPlatebWordProj', 'dodatekCesky']
        .every(k => { const r = pr.find(x => x.kod === k); return r && !r.zabranaMozna; }));
  });
}

/* B137 (12. 10. 2026): pravidla rozměrů sdílí zábrana a server
 * (kontrolyRozmery). Zábrana dál bere nulu i prázdno jako vadné. */
{
  const zad = { zdvih: 9, sirka: 1.6, hloubka: 1.8, roztec: 1.25, cistyVstupMm: 800, sirkaRamuMm: 100, rohoveSloupky: 4, prejezd: 3, prohluben: 1 };
  const r0 = kt.kontrolyRozmery(zad);
  test('B137: platné rozměry — nic', !r0.spatne.length && !r0.nula.length && !r0.chybi.length && !r0.vysoky, JSON.stringify(r0));
  const r1 = kt.kontrolyRozmery(Object.assign({}, zad, { zdvih: -1, roztec: '1,5', sirka: 0, hloubka: '', prejezd: 0 }));
  test('B137: −1 a „1,5" → spatne, 0 → nula, "" → chybi, přejezd 0 smí',
    r1.spatne.map(x => x[0]).join() === 'zdvih,roztec' && r1.nula.map(x => x[0]).join() === 'sirka' && r1.chybi.map(x => x[0]).join() === 'hloubka', JSON.stringify(r1));
  test('B137: zdvih 150 → vysoky', kt.kontrolyRozmery(Object.assign({}, zad, { zdvih: 150 })).vysoky === true);
}

/* SM8 #864 (3. 12. 2026): pod mezí marže rozhoduje vedení, ztráta je zamítnutá
 * pro všechny. Procenta se dopočítají z výsledku, ať test nezávisí na ceníku. */
{
  const c0 = ctxZdravy();
  const zak = c0.vysledek.souhrn.zakladCena, nak = c0.vysledek.souhrn.zakladNaklad;
  const v0 = sl.slevaVyhodnot(zak, nak, { procenta: 1, role: 'Obchodník' }, NAST.slevy);
  const pod = Math.round(((v0.pMez + v0.pZtrata) / 2) * 1000) / 10;      // mezi mezí a ztrátou
  const ztr = Math.ceil(v0.pZtrata * 100) + 2;                            // za hranicí ztráty
  const sv = (zm) => Object.assign(sl.slevaDefault(), { role: 'Obchodník' }, zm);
  const k1 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: pod, stav: 'čeká na schválení', podMezi: true }); }));
  const n1 = k1.nalezy.find(n => n.kod === 'sleva');
  test('SM8: neschválená sleva pod mezí → „rozhodne vedoucí nebo administrátor" (jen varování)',
    !!n1 && /vedoucí nebo administrátor/.test(n1.text) && !k1.kodyBrani.includes('sleva'), n1 && n1.text);
  const k2 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: pod, stav: 'schváleno', schvalenoProc: pod, schvalil: 'V', schvalilRole: 'Vedoucí', schvalenoPodMezi: true }); }));
  test('SM8: schválená sleva pod mezí (vedení) kontrolu nerozsvítí', !kody(k2).includes('sleva'), kody(k2).join(','));
  const k3 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, stav: 'zamítnuto' }); }));
  const n3 = k3.nalezy.find(n => n.kod === 'sleva');
  test('SM8: ztrátová sleva → „ztráta", zamítnutá', !!n3 && /ztráta/.test(n3.text) && !k3.kodyBrani.includes('sleva'), n3 && n3.text);
  const k4 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, role: 'Administrátor', stav: 'schváleno' }); }));
  test('SM8: „schválená" ztrátová sleva zastaví dokument', k4.kodyBrani.includes('sleva'), JSON.stringify(k4.kodyBrani));
  /* Ztráta a tři role (J. V. 3. 12. přes koordinaci). */
  const k5 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, stav: 'schváleno', schvalenoProc: ztr,
    schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true, schvalenoZtrata: true }); }));
  const n5 = k5.nalezy.find(n => n.kod === 'sleva');
  test('SM8: ztráta schválená administrátorem → upozornění s vyčíslením, dokument nezastaví',
    !!n5 && /ztráta − [\d\s ]+ Kč \(marže −?-?[\d,]+ %\)/.test(n5.text) && !k5.kodyBrani.includes('sleva'), n5 && n5.text);
  const k6 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, stav: 'schváleno', schvalenoProc: ztr,
    schvalil: 'V', schvalilRole: 'Vedoucí' }); }));
  test('SM8: ztráta „schválená" vedoucím zastaví dokument', k6.kodyBrani.includes('sleva'), JSON.stringify(k6.kodyBrani));
  /* Revize SM8 R1: schválení dané nad mezí pokles pod mez / do ztráty nekryje. */
  const k8 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: pod, stav: 'schváleno', schvalenoProc: pod,
    schvalil: 'V', schvalilRole: 'Vedoucí' }); }));
  test('revize SM8 R1: schválení vedoucího dané nad mezí, marže pak pod mezí → zábrana',
    k8.kodyBrani.includes('sleva'), JSON.stringify(k8.kodyBrani));
  const k9 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, stav: 'schváleno', schvalenoProc: ztr,
    schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true }); }));
  test('revize SM8 R1: schválení administrátora dané mimo ztrátu ztrátu nekryje → zábrana',
    k9.kodyBrani.includes('sleva'), JSON.stringify(k9.kodyBrani));
  const k7 = kontrolyProved(ctxZdravy(c => { c.sleva = sv({ procenta: ztr, stav: 'zamítnuto', role: 'Vedoucí' }); }));
  test('SM8: ztráta vedoucího je zamítnutá (upozornění, bez zábrany)',
    k7.nalezy.some(n => n.kod === 'sleva' && /ztráta/.test(n.text)) && !k7.kodyBrani.includes('sleva'));
}

/* B257 (#930, J. V. 21. 12. 2026): schválení kryje slevu jen do schválené částky v Kč —
 * dokument se schválenou slevou, která od schválení v Kč vzrostla, nevznikne (OCK i PROJ). */
{
  const sv = (zm) => Object.assign(sl.slevaDefault(), { role: 'Obchodník' }, zm);
  const c0 = ctxZdravy();
  const kcOck = c0.vysledek.souhrn.zakladCena * 0.04;
  const kcProj = c0.projVysledek.souhrn.celkem * 0.04;
  const schv = (kc) => ({ procenta: 4, stav: 'schváleno', schvalenoProc: 4, schvalil: 'V', schvalilRole: 'Vedoucí', schvalenoKc: kc });
  const a1 = kontrolyProved(ctxZdravy(c => { c.sleva = sv(schv(kcOck)); }));
  test('B257: schválená sleva ve schválené částce → bez zábrany', !a1.kodyBrani.includes('sleva'), JSON.stringify(a1.kodyBrani));
  const a2 = kontrolyProved(ctxZdravy(c => { c.sleva = sv(schv(kcOck / 3)); }));
  const n2 = a2.nalezy.find(n => n.kod === 'sleva');
  test('B257: sleva v Kč nad schválenou částkou → zábrana s důvodem', a2.kodyBrani.includes('sleva')
    && !!n2 && /vzrostla nad schválenou částku/.test(n2.text), n2 && n2.text);
  const a3 = kontrolyProved(ctxZdravy(c => { c.slevaProj = sv(schv(kcProj)); }));
  test('B257 PROJ: ve schválené částce → bez zábrany', !a3.kodyBrani.includes('slevaProj'), JSON.stringify(a3.kodyBrani));
  const a4 = kontrolyProved(ctxZdravy(c => { c.slevaProj = sv(schv(kcProj / 3)); }));
  const n4 = a4.nalezy.find(n => n.kod === 'slevaProj');
  test('B257 PROJ: nad schválenou částkou → zábrana s důvodem', a4.kodyBrani.includes('slevaProj')
    && !!n4 && /vzrostla nad schválenou částku/.test(n4.text), n4 && n4.text);
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
