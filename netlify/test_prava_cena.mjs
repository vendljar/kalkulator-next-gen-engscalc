/* ============================================================
 * MATICE OPRÁVNĚNÍ — audit B1–B3, sleva a marže, typy polí, zaokrouhlení,
 * ceník varianty a koncová cena (B71, B96, B112–B114)
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 1420–2432
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_cena.mjs`.
 * ============================================================ */

import {
  konec, ADMIN_EMAIL, JEKLY_T, UCTY, ZC, analytikaFn, cAdmin, cenikJinak, controllingFn, firma, funkceFn, get, katalogAplikujNode, nactiB59, obnova, odesliB59, pamet, popisy, post, program, require, sablonyFn, slovnikFn, test, uzivatele, zakazkaCislo, zakazkaSCeny, zakazky, zakazniciFn, zam, zamkniJakoAplikace, zk, zobrazeni,
} from './pomoc_prava.mjs';
/* Cookie obchodníka z přípravy (v původní sadě definovaná v oddílu RELACE). */
const cObch = UCTY['Obchodník'].cookie;
/* Ceník se v původní sadě před tímto oddílem zveřejnil (cenikJinak) ještě
 * šestkrát — matice 4×, relace 2×. Cena profilů zveřejněného ceníku
 * (a s ní marže, na které stojí hledání v revizi SM8 R1) tak sedí na původní. */
for (let i = 0; i < 6; i++) cenikJinak();

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — nálezy B1, B2, B3
 *
 * Tři místa, kde server do té doby věřil tomu, co poslal klient: tvar
 * identifikátorů (B1 — id šlo do onclick), rozhodnutí o slevě (B2 — stav
 * „schváleno" psal prohlížeč) a odemčení odeslané nabídky (B3 — roli
 * správce ověřoval jen prohlížeč). Každý test tu posílá přesně ten
 * požadavek, který by poslal upravený klient.
 * ============================================================ */

console.log('\n===== AUDIT B1: TVAR IDENTIFIKÁTORŮ =====\n');

const xssZak = zakazkaCislo('2026 - OPR - CN - 0960');
xssZak.varianty[0].id = "x');fetch('/api/zaloha');//";
xssZak.aktivni = xssZak.varianty[0].id;
const xssOdp = await post(zakazky, 'http://x/api/zakazky', { zakazka: xssZak }, cObch);
test('B1: id varianty se skriptem server odmítne (400)', xssOdp.status === 400, 'vrátil ' + xssOdp.status);
test('B1: odmítnutí je srozumitelné a bez vnitřku serveru',
  /identifik/i.test(JSON.stringify(await xssOdp.json())));
const xssMin = zakazkaCislo('2026 - OPR - CN - 0960');
xssMin.varianty[0].id = "v1')x(";     // nejmenší nutná sada: apostrof a závorky
test('B1: stačí apostrof a závorky v id a server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssMin }, cObch)).status === 400);
const xssPozn = zakazkaCislo('2026 - OPR - CN - 0961');
xssPozn.poznamky = [{ id: "p');alert(1);//", text: 'x' }];
test('B1: id poznámky se skriptem server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssPozn }, cObch)).status === 400);
const xssPril = zakazkaCislo('2026 - OPR - CN - 0961');
xssPril.prilohy = [{ id: '<img src=x onerror=alert(1)>', nazev: 'a' }];
test('B1: id přílohy se značkou server odmítne',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: xssPril }, cObch)).status === 400);
const ciste = zakazkaCislo('2026 - OPR - CN - 0961');
ciste.poznamky = [{ id: 'pz1abc', text: 'x' }]; ciste.prilohy = [{ id: 'pr_1-2.3', nazev: 'a' }];
test('B1: běžné identifikátory aplikace projdou',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: ciste }, cObch)).status === 200);

console.log('\n===== AUDIT B3: ODEMČENÍ ODESLANÉ NABÍDKY =====\n');

const odemZak = zakazkaCislo('2026 - OPR - CN - 0962');
zamkniJakoAplikace(odemZak, odemZak.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obchodník' });
test('B3: příprava — zamčená zakázka uložena',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemZak }, cObch)).status === 200);
const odemPodvrh = JSON.parse(JSON.stringify(odemZak));
odemPodvrh.varianty[0].odemceni = [{ kdy: new Date().toISOString(), kdo: 'Podvržený správce', duvod: 'x',
                                     zamek: odemPodvrh.varianty[0].zamek }];
odemPodvrh.varianty[0].zamek = null;
test('B3: obchodník nemůže odemknout přes odemceni[] (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, cObch)).status === 403);
test('B3: ani vedoucí ne (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, UCTY['Vedoucí'].cookie)).status === 403);
const poPokusu = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0962.json', cAdmin)).json();
test('B3: po odmítnutém pokusu je zámek v databázi nedotčen',
  zam.variantaUzamcena(poPokusu.zakazka.varianty[0]));
const odemAdmin = await post(zakazky, 'http://x/api/zakazky', { zakazka: odemPodvrh }, cAdmin);
test('B3: administrátor odemkne', odemAdmin.status === 200, 'vrátil ' + odemAdmin.status);
const poOdemceni = await (await get(zakazky,
  'http://x/api/zakazky?soubor=2026-OPR-CN-0962.json', cAdmin)).json();
const zaznamOdem = poOdemceni.zakazka.varianty[0].odemceni.slice(-1)[0];
test('B3: razítko „kdo odemkl" píše server z relace, ne z těla',
  zaznamOdem.kdo !== 'Podvržený správce' && zaznamOdem.kdo.includes(ADMIN_EMAIL), JSON.stringify(zaznamOdem));
/* Druhý krok útoku: po odemčení přepsat data. Teď už zakázka zamčená není,
 * takže obchodník data změnit smí — to je správně, odemčení bylo doložené
 * správcem. Útok stál na tom, že KROK 1 udělal obchodník sám. */

console.log('\n===== AUDIT B2: ROZHODNUTÍ O SLEVĚ =====\n');

/* Stropy pro tuhle sadu: program má z přípravy jen minMarze; doplníme
 * ukázkové stropy (obchodník 3 %, vedoucí 10 %), jako v test_schvalovani.js.
 * Minimální marže je tu VYPNUTÁ (0): sada prověřuje strop role a zkušební
 * zakázka má marži tak nízkou, že by slevy 6 a 15 % od 25. 9. 2026 (#341)
 * odmítla už kontrola marže. Marži prověřuje vlastní sada níž. */
await post(program, 'http://x/api/program',
  { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(),
    slevy: { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } } }, cAdmin);
function slevaPodvrh(p) {
  return { procenta: p, schema: '', role: 'Obchodník', poznamka: '', stav: 'schváleno',
           schvalenoProc: p, schvalil: 'Vedoucí Podvržený', schvalilKdy: '2026-08-22T00:00:00Z' };
}
const slZak = zakazkaCislo('2026 - OPR - CN - 0963');
slZak.varianty[0].data.sleva = slevaPodvrh(6);
const slOdp = await post(zakazky, 'http://x/api/zakazky', { zakazka: slZak }, cObch);
test('B2: obchodník nemůže uložit slevu jako schválenou (403)', slOdp.status === 403, 'vrátil ' + slOdp.status);
const slProj = zakazkaCislo('2026 - OPR - CN - 0963');
slProj.varianty[0].data.slevaProj = slevaPodvrh(6);
test('B2: totéž pro slevu PROJ',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slProj }, cObch)).status === 403);
const slAuto = zakazkaCislo('2026 - OPR - CN - 0963');
slAuto.varianty[0].data.sleva = { ...slevaPodvrh(6), stav: 'schváleno automaticky', schvalil: '', schvalenoProc: undefined };
test('B2: obchodník nemůže označit slevu nad stropem jako „schváleno automaticky"',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slAuto }, cObch)).status === 403);
const slCeka = zakazkaCislo('2026 - OPR - CN - 0963');
slCeka.varianty[0].data.sleva = { ...slevaPodvrh(6), stav: 'čeká na schválení', schvalil: '', schvalenoProc: undefined };
test('B2: žádost „čeká na schválení" obchodník uloží',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slCeka }, cObch)).status === 200);
const slVed = await post(zakazky, 'http://x/api/zakazky', { zakazka: slZak }, UCTY['Vedoucí'].cookie);
test('B2: vedoucí slevu 6 % schválí', slVed.status === 200, 'vrátil ' + slVed.status);
const slPo = await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0963.json', cAdmin)).json();
test('B2: jméno schvalovatele píše server z relace',
  slPo.zakazka.varianty[0].data.sleva.schvalil !== 'Vedoucí Podvržený'
  && slPo.zakazka.varianty[0].data.sleva.schvalilEmail === UCTY['Vedoucí'].email,
  JSON.stringify(slPo.zakazka.varianty[0].data.sleva));
test('B2: obchodník pak zakázku se schválenou slevou beze změny uloží',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slPo.zakazka }, cObch)).status === 200);
const slVedNad = zakazkaCislo('2026 - OPR - CN - 0964');
slVedNad.varianty[0].data.sleva = slevaPodvrh(15);
test('B2: vedoucí nemůže schválit slevu nad svůj strop (403)',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slVedNad }, UCTY['Vedoucí'].cookie)).status === 403);
test('B2: administrátor schválí i slevu nad stropem vedoucího',
  (await post(zakazky, 'http://x/api/zakazky', { zakazka: slVedNad }, cAdmin)).status === 200);

console.log('\n===== #341 (B71): MINIMÁLNÍ MARŽE U SLEVY HLÍDÁ SERVER =====\n');
{
  /* Hranici dopočítáme týmž jádrem, které běží na serveru (načetlo se prvním
   * voláním funkce), ať test nezávisí na konkrétním ceníku. */
  /* SM8 #864 (3. 12. 2026): mez marže je hranice schvalování, ne zákaz.
   * Obchodník má v téhle sadě neomezený strop, aby se poznalo, že ho pod mezí
   * zastaví právě mez (rozhoduje jen vedení), ne strop role. */
  const NAST_SL = { minMarze: 0.02, stropy: { 'Obchodník': 1, 'Vedoucí': 1, 'Administrátor': 1 } };
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: NAST_SL }, cAdmin);
  const JEK = require('../src/jekly.json');
  const vzor = zakazkaCislo('2026 - OPR - CN - 0971');
  const z = globalThis.schvalovaniZakladCasti(vzor.varianty[0], JEK, 'ock');
  let pod = 0, ztr = 0;
  for (let p = 1; p <= 95 && !pod; p++)
    if (globalThis.slevaVyhodnot(z.zakladCena, z.zakladNaklad, { procenta: p }, NAST_SL).podMarzi) pod = p;
  for (let p = 1; p <= 95 && !ztr; p++)
    if (globalThis.slevaVyhodnot(z.zakladCena, z.zakladNaklad, { procenta: p }, NAST_SL).ztrata) ztr = p;
  test('#341: příprava — hranice marže i ztráty se daly dopočítat', pod > 0 && ztr > pod, JSON.stringify([z, pod, ztr]));
  const auto = (p) => ({ procenta: p, schema: '', role: 'Obchodník', poznamka: '', stav: 'schváleno automaticky' });
  const podvrhM = zakazkaCislo('2026 - OPR - CN - 0971');
  podvrhM.varianty[0].data.sleva = auto(pod);
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrhM }, cObch);
  const telo = await odp.json();
  test('#341/SM8: slevu pod mezí marže „schváleno automaticky" od obchodníka server neuloží (403)',
    odp.status === 403 && /mezí marže/.test(telo.chyba || ''), odp.status + ' ' + JSON.stringify(telo));
  const ulozeno = await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0971.json', cAdmin);
  test('#341: odmítnutá zakázka v databázi nevznikla', ulozeno.status === 404, 'vrátil ' + ulozeno.status);
  test('SM8: vedoucí pod mezí ve svém stropu uloží „schváleno automaticky" (200)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrhM }, UCTY['Vedoucí'].cookie)).status === 200);
  const ok = zakazkaCislo('2026 - OPR - CN - 0972');
  ok.varianty[0].data.sleva = auto(pod - 1);
  test('#341: sleva těsně nad mezí se obchodníkovi uloží automaticky',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ok }, cObch)).status === 200);
  const zam = zakazkaCislo('2026 - OPR - CN - 0973');
  zam.varianty[0].data.sleva = { ...auto(ztr), stav: 'zamítnuto', zamitl: '' };
  test('#341: automaticky zamítnutá ztrátová sleva se uloží (do ceny se nepropíše)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: zam }, cObch)).status === 200);
  /* SM8: schválení pod mezí jen vedení, i když má obchodník strop. */
  const ceka = zakazkaCislo('2026 - OPR - CN - 0974');
  ceka.varianty[0].data.sleva = { ...auto(pod), stav: 'čeká na schválení', podMezi: true };
  test('SM8: žádost pod mezí („čeká") obchodník uloží',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ceka }, cObch)).status === 200);
  const schv = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0974.json', cAdmin)).json()).zakazka;
  Object.assign(schv.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pod, schvalil: 'já', schvalilRole: 'Administrátor' });
  delete schv.varianty[0].data.sleva.podMezi;
  const odpO = await post(zakazky, 'http://x/api/zakazky', { zakazka: schv }, cObch);
  const teloO = await odpO.json();
  test('SM8: obchodník (i s neomezeným stropem) slevu pod mezí neschválí (403)',
    odpO.status === 403 && /vedoucí nebo administrátor/.test(teloO.chyba || ''), odpO.status + ' ' + JSON.stringify(teloO));
  const odpV = await post(zakazky, 'http://x/api/zakazky', { zakazka: schv }, UCTY['Vedoucí'].cookie);
  const poV = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0974.json', cAdmin)).json()).zakazka;
  test('SM8: vedoucí slevu pod mezí schválí a server zapíše roli schvalovatele z relace',
    odpV.status === 200 && poV.varianty[0].data.sleva.stav === 'schváleno'
    && poV.varianty[0].data.sleva.schvalilRole === 'Vedoucí', odpV.status + ' ' + JSON.stringify(poV.varianty[0].data.sleva));
  /* Ztráta (J. V. 3. 12. přes koordinaci): obchodník a vedoucí ne, administrátor smí. */
  const ztrZ = zakazkaCislo('2026 - OPR - CN - 0978');
  ztrZ.varianty[0].data.sleva = { ...auto(ztr) };
  const odpZ = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, UCTY['Vedoucí'].cookie);
  const teloZ = await odpZ.json();
  test('SM8: ztrátovou slevu „automaticky" vedoucí neuloží ani s neomezeným stropem (403)',
    odpZ.status === 403 && /náklady/.test(teloZ.chyba || ''), odpZ.status + ' ' + JSON.stringify(teloZ));
  test('SM8: ztrátovou slevu „automaticky" obchodník neuloží (403)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, cObch)).status === 403);
  test('SM8: ztrátovou slevu administrátor ve svém stropu uloží (200)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrZ }, cAdmin)).status === 200);
  const ztrC = zakazkaCislo('2026 - OPR - CN - 0979');
  ztrC.varianty[0].data.sleva = { ...auto(ztr), stav: 'čeká na schválení', podMezi: true, ztrata: true };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrC }, cObch);
  const ztrS = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0979.json', cAdmin)).json()).zakazka;
  Object.assign(ztrS.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: ztr, schvalil: 'já' });
  const odpZV = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrS }, UCTY['Vedoucí'].cookie);
  const teloZV = await odpZV.json();
  test('SM8: ztrátovou žádost vedoucí neschválí (403, jen administrátor)',
    odpZV.status === 403 && /administrátor/.test(teloZV.chyba || ''), odpZV.status + ' ' + JSON.stringify(teloZV));
  const odpZA = await post(zakazky, 'http://x/api/zakazky', { zakazka: ztrS }, cAdmin);
  const poZA = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0979.json', cAdmin)).json()).zakazka;
  test('SM8: ztrátovou žádost administrátor schválí a server zapíše jeho roli',
    odpZA.status === 200 && poZA.varianty[0].data.sleva.schvalilRole === 'Administrátor', odpZA.status + ' ' + JSON.stringify(poZA.varianty[0].data.sleva));
  /* Revize SM8 R1 (sonda poradce): vedoucí schválí slevu NAD mezí, obchodník
   * pak změní zdvih a marže po slevě spadne pod mez. Schválení pokles nekryje:
   * uložení projde, ale sleva čeká a do ceny nejde. */
  const zdvihZ = zakazkaCislo('2026 - OPR - CN - 0966');
  const zd0 = zdvihZ.varianty[0].data.ock.zadani.zdvih;
  const podMarziPri = (zd, p) => {
    const kop = JSON.parse(JSON.stringify(zdvihZ.varianty[0])); kop.data.ock.zadani.zdvih = zd;
    const zz = globalThis.schvalovaniZakladCasti(kop, JEK, 'ock');
    return !!zz && globalThis.slevaVyhodnot(zz.zakladCena, zz.zakladNaklad, { procenta: p }, NAST_SL).podMarzi;
  };
  let pR1 = 0, zdR1 = 0;
  for (const f of [0.5, 0.7, 1.3, 1.6, 2, 3]) {
    for (let p = 1; p <= 95 && !pR1; p++)
      if (!podMarziPri(zd0, p) && podMarziPri(+(zd0 * f).toFixed(3), p)) { pR1 = p; zdR1 = +(zd0 * f).toFixed(3); }
    if (pR1) break;
  }
  test('revize SM8 R1: příprava — změna zdvihu stáhne marži pod mez', pR1 > 0, JSON.stringify([zd0, pR1, zdR1]));
  zdvihZ.varianty[0].data.sleva = { ...auto(pR1), role: 'Obchodník', stav: 'čeká na schválení' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zdvihZ }, cObch);
  const zdS = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  Object.assign(zdS.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pR1, schvalil: 'já' });
  const odpZS = await post(zakazky, 'http://x/api/zakazky', { zakazka: zdS }, UCTY['Vedoucí'].cookie);
  const zdV = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  test('revize SM8 R1: vedoucí schválí slevu nad mezí (razítko „pod mezí" nemá)',
    odpZS.status === 200 && zdV.varianty[0].data.sleva.stav === 'schváleno' && !zdV.varianty[0].data.sleva.schvalenoPodMezi,
    odpZS.status + ' ' + JSON.stringify(zdV.varianty[0].data.sleva));
  zdV.varianty[0].data.ock.zadani.zdvih = zdR1;     // obchodník změní zadání, sleva beze změny
  const odpZO = await post(zakazky, 'http://x/api/zakazky', { zakazka: zdV }, cObch);
  const zdO = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0966.json', cAdmin)).json()).zakazka;
  const slO = zdO.varianty[0].data.sleva;
  test('revize SM8 R1: po poklesu pod mez změnou zadání sleva čeká a neplatí (dřív 200 a platila)',
    odpZO.status === 200 && slO.stav === 'čeká na schválení' && !globalThis.slevaPlati(slO) && slO.podMezi === true,
    odpZO.status + ' ' + JSON.stringify(slO));
  /* Revize SM8 D1: neaktuální prohlížeč vytiskne nabídku se schválením, které
   * pokles pod mez nekryje, a uloží nový zámek se „schváleno“ → 409, nic se
   * neuloží (zámek na serveru není). Bez nového zámku tiché „čeká“ (viz výš). */
  const d1Z = zakazkaCislo('2026 - OPR - CN - 0967');
  d1Z.varianty[0].data.sleva = { ...auto(pR1), role: 'Obchodník', stav: 'čeká na schválení' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: d1Z }, cObch);
  const d1S = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  Object.assign(d1S.varianty[0].data.sleva, { stav: 'schváleno', schvalenoProc: pR1, schvalil: 'já' });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: d1S }, UCTY['Vedoucí'].cookie);
  const d1V = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  d1V.varianty[0].data.ock.zadani.zdvih = zdR1;     // změna zadání pod mez, prohlížeč stav nepřepočítal
  zamkniJakoAplikace(d1V, d1V.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Obchodník D1' });
  const odpD1 = await post(zakazky, 'http://x/api/zakazky', { zakazka: d1V }, cObch);
  const teloD1 = await odpD1.json();
  const poD1 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0967.json', cAdmin)).json()).zakazka;
  test('revize SM8 D1: tisk (nový zámek) se schválením, které pokles pod mez nekryje → 409 a věta o mezi',
    odpD1.status === 409 && /klesla pod mez/.test(teloD1.chyba || ''), odpD1.status + ' ' + JSON.stringify(teloD1));
  test('revize SM8 D1: po 409 zámek na serveru není a schválení i zadání zůstaly',
    !(poD1.varianty[0].zamek && poD1.varianty[0].zamek.zamceno) && poD1.varianty[0].data.sleva.stav === 'schváleno'
    && poD1.varianty[0].data.ock.zadani.zdvih !== zdR1, JSON.stringify([poD1.varianty[0].zamek, poD1.varianty[0].data.sleva.stav]));
  /* Zpět na nastavení sady B2 (minimum vypnuté, ukázkové stropy): další sady
   * ukládají slevu 6 % nad zkušebním ceníkem a prověřují jiné věci než marži. */
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(),
      slevy: { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } } }, cAdmin);
}

console.log('\n===== #340 (P1): TYPY POLÍ ZAKÁZKY HLÍDÁ SERVER =====\n');
{
  const typ = zakazkaCislo('2026 - OPR - CN - 0975');
  typ.varianty[0].data.cenik.dph = '<img src=x onerror=alert(1)>';
  const odp = await post(zakazky, 'http://x/api/zakazky', { zakazka: typ }, cObch);
  const telo = await odp.json();
  test('#340: skript v číselném poli ceníku server odmítne (400)',
    odp.status === 400 && /nesprávného typu/.test(telo.chyba || '') && /cenik\.dph/.test(telo.chyba || ''),
    odp.status + ' ' + JSON.stringify(telo));
  test('#340: hláška nevrací samotnou hodnotu', !/onerror/.test(telo.chyba || ''));
  const vycet = zakazkaCislo('2026 - OPR - CN - 0976');
  vycet.varianty[0].data.ock.zadani.typPortalu = "x' onmouseover='alert(1)";
  const odpV = await post(zakazky, 'http://x/api/zakazky', { zakazka: vycet }, cObch);
  test('#340: volbu mimo výčet server odmítne (400)', odpV.status === 400,
    odpV.status + ' ' + JSON.stringify(await odpV.json()));
  const dobra = zakazkaCislo('2026 - OPR - CN - 0977');
  dobra.varianty[0].data.cenik.dph = '';
  test('#340: prázdno v čísle („prázdno není nula") se uloží',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: dobra }, cObch)).status === 200);
}

console.log('\n===== B96: KROK OBCHODNÍHO ZAOKROUHLENÍ HLÍDÁ SERVER =====\n');
{
  /* 21. kolo (29. 9. 2026): obchodník uložil variantu bez slevy s krokem
   * ⌊z/2⌋+1 směrem dolů a cena nabídky OCK klesla z 980 000 na 490 001 Kč
   * (marže −66 %) — výčet kroků platil jen pro <select> v UI. Stropy jako
   * v zadání: Obchodník 3 %, Vedoucí 10 %, minimální marže 10 %. Před
   * opravou útoky vracely 200. */
  const NAST_B96 = { minMarze: 0.10, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: NAST_B96 }, cAdmin);
  const ZR = require('../src/zaokrouhleni.js');
  let cisloB96 = 9601;   // vlastní rozsah 9601–9640 (0980–0999 patří dalším oddílům)
  const novaB96 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cisloB96++));
  const ulozB96 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  const vzor = novaB96();
  const zaklad = globalThis.vypocet(vzor.varianty[0].data.ock.zadani, vzor.varianty[0].data.cenik, JEKLY_T, {}).souhrn.zakladCena;
  const krokUtok = Math.floor(zaklad / 2) + 1;
  const cenaUtok = ZR.zaokrouhli(zaklad, { krok: krokUtok, smer: 'dolu' });
  test('B96: příprava — základ OCK zkušební zakázky ' + zaklad + ' Kč, krok ' + krokUtok + ' dolů by dal ' + cenaUtok + ' Kč',
    zaklad > 0 && cenaUtok < zaklad * 0.51, { zaklad, krokUtok, cenaUtok });

  /* 1) útok: krok mimo výčet u OCK */
  const z1 = novaB96(); z1.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  const r1 = await ulozB96(z1, cObch);
  test('B96: obchodník s krokem ⌊z/2⌋+1 (mimo výčet) → 400 s cestou „varianta …: zaokr.krok"',
    r1.status === 400 && /varianta [^:]+: zaokr\.krok/.test(r1.chyba || ''), r1);
  test('B96: odmítnutá zakázka v databázi nevznikla (GET → 404)',
    (await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(z1.cislo.replace(/\s+/g, '') + '.json'), cAdmin)).status === 404);
  /* 2) totéž u PROJ */
  const z2 = novaB96(); z2.varianty[0].data.zaokrProj = { krok: 12345, smer: 'dolu' };
  const r2 = await ulozB96(z2, cObch);
  test('B96: krok mimo výčet v zaokrProj → 400', r2.status === 400 && /zaokrProj\.krok/.test(r2.chyba || ''), r2);
  /* 3) směr mimo výčet */
  for (const smer of ['x', 'dolů']) {
    const z3 = novaB96(); z3.varianty[0].data.zaokr = { krok: 1000, smer };
    const r3 = await ulozB96(z3, cObch);
    test('B96: směr „' + smer + '" mimo výčet → 400', r3.status === 400, r3);
  }
  /* 4) oprava nesmí zablokovat běžnou práci: celý výčet projde */
  let vse = 0, zle = [];
  for (const k of ZR.ZAOKR_KROKY) for (const s of ZR.ZAOKR_SMERY) {
    const z4 = novaB96(); z4.varianty[0].data.zaokr = { krok: k.krok, smer: s.smer }; z4.varianty[0].data.zaokrProj = { krok: k.krok, smer: s.smer };
    const r4 = await ulozB96(z4, cObch); vse++; if (r4.status !== 200) zle.push(k.krok + '/' + s.smer + ': ' + r4.status + ' ' + (r4.chyba || ''));
  }
  test('B96: všech ' + vse + ' kombinací ZAOKR_KROKY × ZAOKR_SMERY (OCK i PROJ) se uloží (200)', vse === ZR.ZAOKR_KROKY.length * ZR.ZAOKR_SMERY.length && !zle.length, zle);
  const z4t = novaB96(); z4t.varianty[0].data.zaokr = { krok: '1000', smer: 'nahoru' };
  test('B96: krok zapsaný jako text („1000") se toleruje (200)', (await ulozB96(z4t, cObch)).status === 200);
  /* 5) nový zámek s krokem mimo výčet nevznikne (žádné „shoda") */
  const z5 = novaB96(); z5.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' }; odesliB59(z5);
  const r5 = await ulozB96(z5, cObch);
  test('B96: nový zámek (odeslání) s krokem mimo výčet → 400, zámek nevznikne', r5.status === 400, r5);
  /* 6) doklad: varianta zamčená už v uložené verzi s krokem mimo výčet
   * (vložená přímo do úložiště, jako by vznikla před opravou) */
  const z6 = novaB96(); const r6 = await ulozB96(z6, cAdmin);
  const klic6 = 'zakazky/z/' + r6.soubor;
  const ul6 = JSON.parse(pamet.get(klic6)); ul6.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  zam.zamkniVariantu(ul6.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Historie', cislo: zam.variantaCislo(ul6, ul6.varianty[0]),
    vysledek: zam.zamekVysledekSpocti(ul6.varianty[0], JEKLY_T, 'v-historie') });
  pamet.set(klic6, JSON.stringify(ul6));
  const g6 = await nactiB59(r6.soubor);
  const a6 = zk.importZakazka(JSON.parse(JSON.stringify(g6))); a6.kontakt = (a6.kontakt || '') + ' (poznámka)';   // Z1: název akce je po odeslání zmrazený
  const r6a = await ulozB96(a6, cObch, { ocekavaneRazitko: g6.uloRazitko });
  test('B96: varianta zamčená už v uložené verzi s krokem mimo výčet se beze změny uloží (200 — doklad)', r6a.status === 200, r6a);
  const g6b = await nactiB59(r6.soubor);
  const b6 = zk.importZakazka(JSON.parse(JSON.stringify(g6b))); b6.varianty[0].data.zaokr = { krok: krokUtok + 1, smer: 'dolu' };
  const r6b = await ulozB96(b6, cObch, { ocekavaneRazitko: g6b.uloRazitko });
  test('B96: změna téže zamčené varianty → 409 (hlídá zámek, ne kontrola kroku)', r6b.status === 409, r6b);
  /* 6b) detekční skript najde zamčenou variantu s krokem mimo výčet */
  const { detekuj } = await import('../nastroje/detekce_zneuziti.mjs');
  const nal6 = detekuj({ zakazky: { [r6.soubor]: await nactiB59(r6.soubor) } });
  test('B96: detekční skript najde v záloze zamčenou variantu s krokem mimo výčet',
    nal6.length === 1 && nal6[0].kontrola === 'B96' && nal6[0].zamcena && nal6[0].mista[0].indexOf('zaokr: krok ' + krokUtok) === 0, nal6);
  /* 7) obnova ze zálohy: nezamčená varianta s krokem mimo výčet se přeskočí */
  const z7 = novaB96(); z7.varianty[0].data.zaokr = { krok: krokUtok, smer: 'dolu' };
  const jm7 = z7.cislo.replace(/\s+/g, '') + '.json';
  const o7 = await (await post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(), zakazky: { [jm7]: z7 } } },
    rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)).json();
  const zk7 = o7.casti && o7.casti.zakazky;
  test('B96: obnova ze zálohy s krokem mimo výčet → zakázka přeskočena s důvodem (zaokr.krok)',
    !!zk7 && zk7.preskocene === 1 && /zaokr\.krok/.test(JSON.stringify(zk7.duvody || [])) && !pamet.has('zakazky/z/' + jm7), zk7 || o7);
  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_B96, minMarze: 0 } }, cAdmin);
}

console.log('\n===== B112: CENÍK VARIANTY A SKRYTÉ PŘEPISY PODLE ROLE HLÍDÁ SERVER =====\n');
{
  /* 21. kolo (29. 9. 2026), zápisová strana B88: obchodník ručním
   * požadavkem snížil cenu nabídky o 25–42 % — přirážka varianty 0,20 →
   * −0,10 (OCK −25 %), PROJ −0,30 (−41,7 %), cena profilů 100 → 1 (−14 %),
   * přepis množství a vlastní % sekce PROJ −50. Ceník a přepisy hlídalo jen
   * UI (matice zobrazení). Před opravou vše 200. Pravidlo: role bez práva
   * (tab.cenik, tab.cenikproj, pole.prirazka, sloupce.naklad — matice na
   * serveru, jinak výchozí) smí mít v ceníku jen hodnoty z uložené verze,
   * ze zveřejněného ceníku (i dřívější verze) nebo z jiné uložené varianty. */
  const NAST_B112 = { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  const zverejni = async (c, cp) => (await (await post(program, 'http://x/api/program',
    { cenik: c, cenikProj: cp, slevy: NAST_B112 }, cAdmin)).json());
  const zv = await zverejni(ZC.zkusebniCenik(), ZC.zkusebniCenikProj());
  test('B112: příprava — zveřejněn zkušební ceník', zv.ok === true, zv);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  let cisloB112 = 9641;   // vlastní rozsah 9641–9699
  const novaB112 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cisloB112++));
  const ulozB112 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  /* Administrátor uloží zakázku, role `cookie` ji otevře, provede `zmena`
   * a uloží. Vrací odpověď serveru. */
  const upravB112 = async (zmena, cookie, priprava) => {
    const z = novaB112(); if (priprava) priprava(z);
    const r = await ulozB112(z, cAdmin);
    if (r.status !== 200) return { status: 'příprava ' + r.status, chyba: r.chyba };
    const g = await nactiB59(r.soubor);
    const a = zk.importZakazka(JSON.parse(JSON.stringify(g)));
    zmena(a);
    return ulozB112(a, cookie, { ocekavaneRazitko: g.uloRazitko });
  };
  const d0 = (a) => a.varianty[0].data;
  const cObchB = cObch, cVedB = UCTY['Vedoucí'].cookie;

  /* 1–8) útoky ručním požadavkem → 403 */
  const r1 = await upravB112(a => { d0(a).cenik.marze = 0.05; }, cObchB);
  test('B112: obchodník sníží přirážku varianty 0,20 → 0,05 → 403 „Ceník varianty smí měnit jen …"',
    r1.status === 403 && /Ceník varianty/.test(r1.chyba || '') && /cenik\.marze/.test(r1.chyba || ''), r1);
  const r2 = await upravB112(a => { d0(a).cenik.marze = -0.10; }, cObchB);
  test('B112: přirážka −0,10 → 403', r2.status === 403, r2);
  const r3 = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: cena profilů 100 → 1 Kč/kg → 403', r3.status === 403 && /profilasKgKc/.test(r3.chyba || ''), r3);
  const r3b = await upravB112(a => { delete d0(a).cenik.profilasKgKc; }, cObchB);
  test('B112: smazaná položka ceníku (jádro by počítalo nulu) → 403', r3b.status === 403, r3b);
  const r4 = await upravB112(a => { d0(a).proj.cenik.marze = -0.30; }, cObchB);
  test('B112: přirážka PROJ −0,30 → 403', r4.status === 403 && /proj\.cenik\.marze/.test(r4.chyba || ''), r4);
  const r5 = await upravB112(a => { d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 0 }; }, cObchB);
  test('B112: přepis množství hlavní položky na 0 → 403', r5.status === 403 && /mnozstviPrepis/.test(r5.chyba || ''), r5);
  const r5b = await upravB112(a => { d0(a).ock.zadani.cenyPrepis = { 'LIBOVOLNÁ POLOŽKA': 1 }; }, cObchB);
  test('B112: přepis jednotkové ceny (cenyPrepis) → 403', r5b.status === 403, r5b);
  const r6 = await upravB112(a => { d0(a).proj.zadani.sekce[0].prirazkaPct = -50; }, cObchB);
  test('B112: vlastní % sekce PROJ −50 → 403', r6.status === 403 && /prirazkaPct/.test(r6.chyba || ''), r6);
  const r7 = await upravB112(a => { const p = d0(a).proj.zadani.sekce.flatMap(s => s.polozky).find(x => x.typ === 'hod'); p.sazbaPrepis = 1; }, cObchB);
  test('B112: přepis sazby PROJ (sazbaPrepis) → 403', r7.status === 403 && /sazbaPrepis/.test(r7.chyba || ''), r7);
  const r7b = await upravB112(a => { const p = d0(a).proj.zadani.sekce.flatMap(s => s.polozky).find(x => x.fixKey); p.cenaPrepis = 1; }, cObchB);
  test('B112: přepis fixní částky PROJ (cenaPrepis) → 403', r7b.status === 403 && /cenaPrepis/.test(r7b.chyba || ''), r7b);
  const r8 = await upravB112(a => { d0(a).cenik.marze = 0.05; }, cVedB);
  test('B112: vedoucí (bez práva v matici) sníží přirážku → 403', r8.status === 403, r8);

  /* K4-N4 (O11, rozhodnutí J. V. 21. 10. 2026): ruční cena výjezdu technika
   * PROJ je přepis ceny jako sazba — smí jen role s právem sloupce.naklad.
   * „Akce mimo Prahu" smí obchodník. Pojistka: před O11 r8a–r8c vrátily 200
   * (pole v B112 chybělo) a „100,5" od administrátora také 200. */
  const sAkci = (z) => { d0(z).proj.zadani.akceMimoPrahu = true; };
  const r8a = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = true; d0(a).proj.zadani.vyjezdKcPrepis = 0; }, cObchB);
  test('K4-N4: obchodník přepíše cenu výjezdu na 0 („cestu neúčtujeme") → 403', r8a.status === 403 && /vyjezdKcPrepis/.test(r8a.chyba || ''), r8a);
  const r8b = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 1; }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník změní sjednanou cenu výjezdu 5000 → 1 → 403', r8b.status === 403, r8b);
  const r8c = await upravB112(a => { delete d0(a).proj.zadani.vyjezdKcPrepis; }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník smaže sjednanou cenu výjezdu → 403', r8c.status === 403, r8c);
  const r8d = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = true; }, cObchB);
  test('K4-N4: obchodník zapne „Akce mimo Prahu" (cena z ceníku) → 200', r8d.status === 200, r8d);
  const r8e = await upravB112(a => { d0(a).proj.zadani.akceMimoPrahu = false; a.kontakt = (a.kontakt || '') + ' (x)'; /* Z1: název akce je po odeslání zmrazený */ }, cObchB, z => { sAkci(z); d0(z).proj.zadani.vyjezdKcPrepis = 5000; });
  test('K4-N4: obchodník s nezměněnou sjednanou cenou vypne akci a uloží → 200', r8e.status === 200, r8e);
  const r8f = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 4200; }, cAdmin, sAkci);
  test('K4-N4: administrátor cenu výjezdu přepíše → 200', r8f.status === 200, r8f);
  const r8g = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = '100,5'; }, cAdmin, sAkci);
  test('K4-N4: cena výjezdu „100,5" (jádro by četlo 0) i od administrátora → 400', r8g.status === 400 && /vyjezdKcPrepis/.test(r8g.chyba || ''), r8g);

  /* 9–14) oprava nesmí blokovat běžnou práci */
  const r9 = await upravB112(a => { d0(a).cenik.marze = 0.05; d0(a).cenik.profilasKgKc = 1; d0(a).proj.cenik.marze = 0.1;
    d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 10 }; d0(a).proj.zadani.sekce[0].prirazkaPct = -50; }, cAdmin);
  test('B112: administrátor smí ceník i přepisy změnit (200)', r9.status === 200, r9);
  const r10 = await upravB112(a => { a.kontakt = (a.kontakt || '') + ' (upraveno)'; /* Z1: název akce je po odeslání zmrazený */ d0(a).ock.zadani.zdvih = 12; }, cObchB);
  test('B112: obchodník s nezměněným ceníkem uloží změnu zadání (200)', r10.status === 200, r10);
  const r11 = await ulozB112(novaB112(), cObchB);
  test('B112: nová zakázka obchodníka s ceníkem shodným se zveřejněným (200)', r11.status === 200, r11);
  const r12 = await upravB112(a => { d0(a).cenik.popisy = Object.assign({}, d0(a).cenik.popisy, { 'C.profilasKgKc': 'Dodatkový text obchodníka' }); }, cObchB);
  test('B112: změna jen dodatkových textů ceníku (popisy) projde (200)', r12.status === 200, r12);
  /* #379 (K18-N96): jazykové varianty dodatků jsou text jako `popisy` —
   * nová zakázka si je odnese z výchozího ceníku, i když je zveřejněný
   * ceník nemá; obchodníkovi se kvůli nim uložení nesmí odmítnout. */
  const r12j = await upravB112(a => { d0(a).cenik.popisyJazyky = { 'Ukázková položka': { de: 'Beispielzusatz' } }; }, cObchB);
  test('B112: jazykové varianty dodatků (popisyJazyky) obchodník uloží (200)', r12j.status === 200, r12j);
  const r12b = await upravB112(a => { d0(a).cenik.dph = 0; d0(a).proj.cenik.dph = 0; }, cObchB);
  test('B112: sazbu DPH (hlavička zakázky) smí obchodník změnit (200)', r12b.status === 200, r12b);
  const r13 = await upravB112(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); }, cObchB,
    z => { d0(z).cenik.marze = 0.30; d0(z).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 40 }; d0(z).proj.zadani.sekce[0].prirazkaPct = 15; });
  test('B112: klon uložené varianty s ceníkem a přepisy od administrátora projde (200)', r13.status === 200, r13);
  const r13b = await upravB112(a => { zam.klonujVariantu(a, a.varianty[0].id); a.varianty[1].data.cenik.marze = 0.01; }, cObchB);
  test('B112: klon s vlastní přirážkou (nová varianta mimo zveřejněný ceník) → 403', r13b.status === 403, r13b);

  /* 15–17) právo v matici uložené na serveru */
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'pole.prirazka': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r15 = await upravB112(a => { d0(a).cenik.marze = 0.05; d0(a).proj.cenik.marze = 0.1; }, cObchB);
  test('B112: obchodník s právem pole.prirazka v matici smí změnit přirážku (200)', r15.status === 200, r15);
  const r15b = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: … ale ne jednotkovou cenu ceníku (403)', r15b.status === 403, r15b);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'tab.cenik': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r16 = await upravB112(a => { d0(a).cenik.profilasKgKc = 1; }, cObchB);
  test('B112: obchodník s právem tab.cenik smí změnit ceník OCK (200)', r16.status === 200, r16);
  const r16b = await upravB112(a => { d0(a).proj.cenik.marze = -0.30; }, cObchB);
  test('B112: … ale ne ceník PROJ (403)', r16b.status === 403, r16b);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'sloupce.naklad': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const r17 = await upravB112(a => { d0(a).ock.zadani.mnozstviPrepis = { 'MONTÁŽ NA STAVBĚ': 10 }; d0(a).proj.zadani.sekce[0].prirazkaPct = 5; }, cObchB);
  test('B112: obchodník s právem sloupce.naklad (sloupce, kde se přepisy zadávají) smí přepsat (200)', r17.status === 200, r17);
  const r17v = await upravB112(a => { d0(a).proj.zadani.vyjezdKcPrepis = 0; }, cObchB, sAkci);
  test('K4-N4: obchodník s právem sloupce.naklad smí přepsat cenu výjezdu (200)', r17v.status === 200, r17v);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);

  /* 18) přepočet po položkách na novou verzi ceníku: směs uložené a zveřejněné */
  const z18 = novaB112(); const r18a = await ulozB112(z18, cAdmin);
  const novy = ZC.zkusebniCenik(); novy.profilasKgKc = 120; novy.montazHodKc = (+novy.montazHodKc || 0) + 50;
  const zv2 = await zverejni(novy, ZC.zkusebniCenikProj());
  const g18 = await nactiB59(r18a.soubor); const a18 = zk.importZakazka(JSON.parse(JSON.stringify(g18)));
  d0(a18).cenik.profilasKgKc = 120;   // jen jedna položka převzata z nové verze
  const r18 = await ulozB112(a18, cObchB, { ocekavaneRazitko: g18.uloRazitko });
  test('B112: přepočet vybrané položky na novou verzi ceníku (směs uložené a zveřejněné) projde (200)', zv2.ok && r18.status === 200, [zv2.ok, r18]);
  /* 21) nová zakázka založená ještě ze starší zveřejněné verze */
  const r21 = await ulozB112(novaB112(), cObchB);
  test('B112: nová zakázka s ceníkem dřívější zveřejněné verze projde (200)', r21.status === 200, r21);

  /* 19) nový zámek se změněnou přirážkou */
  const r19 = await upravB112(a => { d0(a).cenik.marze = 0.05; odesliB59(a); }, cObchB);
  test('B112: odeslání (nový zámek) se sníženou přirážkou → 403', r19.status === 403, r19);
  /* 20) doklad: zamčená varianta s ceníkem mimo pravidla (vložená do úložiště) */
  const z20 = novaB112(); const r20a = await ulozB112(z20, cAdmin);
  const k20 = 'zakazky/z/' + r20a.soubor; const u20 = JSON.parse(pamet.get(k20));
  u20.varianty[0].data.cenik.marze = 0.01;
  zam.zamkniVariantu(u20.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Historie', cislo: zam.variantaCislo(u20, u20.varianty[0]),
    vysledek: zam.zamekVysledekSpocti(u20.varianty[0], JEKLY_T, 'v-historie') });
  pamet.set(k20, JSON.stringify(u20));
  const g20 = await nactiB59(r20a.soubor); const a20 = zk.importZakazka(JSON.parse(JSON.stringify(g20))); a20.kontakt = (a20.kontakt || '') + ' (poznámka)';   // Z1: název akce je po odeslání zmrazený
  const r20 = await ulozB112(a20, cObchB, { ocekavaneRazitko: g20.uloRazitko });
  test('B112: odeslaná varianta s ceníkem mimo pravidla se beze změny uloží (200 — doklad)', r20.status === 200, r20);

  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_B112, minMarze: 0 } }, cAdmin);
}

console.log('\n===== #374 (B113, B114): KONCOVÁ CENA BEZ SCHVÁLENÍ — IDENTITA POLOŽEK A CENÍK SESTAVENÍ =====\n');
{
  /* Audit 30. 9. 2026 (22. kolo): B112 hlídá jen přepisová pole. Obchodník
   * ručním požadavkem snížil cenu projekce bez schvalování slevy:
   *   B114 — identita standardní položky PROJ (klíč sazby na neexistující
   *          + sazbaKc=1, odebraný fixKey + cena=1, vynulované hodiny
   *          a rezerva) a cena trvalé položky s kid (OCK i PROJ);
   *   B113 — celý ceník varianty nahrazený ceníkem sestavení (samé nuly).
   * Před opravou vše 200. Pravidlo: role bez práva sloupce.naklad nezmění
   * proti uložené verzi (u nové varianty proti výchozímu zadání, katalogu
   * a jiné uložené variantě) nic z toho; vlastní položka (vlastni:true bez
   * kid) dál smí; trvalou položku smí smazat (jen v této zakázce).
   * Výjimka „celý ceník sestavení" platí jen pro novou zakázku a pro
   * variantu, jejíž uložená verze ceník sestavení sama nese. */
  const NAST_374 = { minMarze: 0, stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.10, 'Administrátor': 1 } };
  const KAT_374 = { verze: 1, seq: 2, polozky: { hrubaOck: [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 10000 }],
    atyp: [], oplasteni: [], volitelne: [], rezie: [], spojovaci: [], lakovani: [],
    priplatky: [{ kid: 'k2', nazev: 'Trvalý příplatek 374', mnozstvi: 1, cena: 5000 }] } };
  const zv = await (await post(program, 'http://x/api/program',
    { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(), katalog: KAT_374, slevy: NAST_374 }, cAdmin)).json();
  test('#374: příprava — zveřejněn zkušební ceník s katalogem', zv.ok === true, zv);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  let cislo374 = 9701;   // vlastní rozsah 9701–9799
  const nova374 = () => zakazkaSCeny('2026 - OPR - CN - ' + (cislo374++));
  const uloz374 = async (z, c, extra) => { const r = await post(zakazky, 'http://x/api/zakazky', Object.assign({ zakazka: z }, extra || {}), c);
    return { status: r.status, ...(await r.json()) }; };
  const uprav374 = async (zmena, cookie, priprava) => {
    const z = nova374(); if (priprava) priprava(z);
    const r = await uloz374(z, cAdmin);
    if (r.status !== 200) return { status: 'příprava ' + r.status, chyba: r.chyba };
    const g = await nactiB59(r.soubor);
    const a = zk.importZakazka(JSON.parse(JSON.stringify(g)));
    zmena(a);
    return uloz374(a, cookie, { ocekavaneRazitko: g.uloRazitko });
  };
  const d0 = (a) => a.varianty[0].data;
  const pol = (a, sek) => d0(a).proj.zadani.sekce.find(s => s.key === sek).polozky;
  const hod = (a) => pol(a, 'studie')[0];                       // Studie, sazba projektant
  const fix = (a) => pol(a, 'projednani')[0];                   // Památkáři, fixKey pamatkari
  const cVed = UCTY['Vedoucí'].cookie;
  const je403 = (r, re) => r.status === 403 && (!re || re.test(r.chyba || ''));

  /* B114 — identita standardních položek PROJ */
  const a1 = await uprav374(a => { hod(a).sazba = 'neexistuje'; hod(a).sazbaKc = 1; }, cObch);
  test('B114: obchodník — klíč sazby na neexistující + sazbaKc=1 → 403', je403(a1, /proj\.zadani\.sekce/), a1);
  const a2 = await uprav374(a => { delete fix(a).fixKey; fix(a).cena = 1; }, cObch);
  test('B114: obchodník — odebraný fixKey + cena=1 → 403', je403(a2), a2);
  const a3 = await uprav374(a => { d0(a).proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { if (p.typ === 'hod') { p.hodiny = 0; p.rezerva = 0; } })); }, cObch);
  test('B114: obchodník — vynulované hodiny a rezerva → 403', je403(a3, /hodiny/), a3);
  const a3b = await uprav374(a => { hod(a).rezerva = 0; hod(a).hodiny = 1; }, cObch);
  test('B114: obchodník — snížené hodiny jedné položky → 403', je403(a3b), a3b);
  const a4 = await uprav374(a => { fix(a).fixKey = 'geodet'; }, cObch);
  test('B114: obchodník — fixKey na jinou (levnější) částku → 403', je403(a4), a4);
  const a5 = await uprav374(a => { hod(a).vlastni = true; hod(a).hodiny = 0; }, cObch);
  test('B114: obchodník — standardní položka přeznačená na vlastní → 403', je403(a5), a5);
  const a6 = await uprav374(a => { pol(a, 'studie').splice(0, 1); }, cObch);
  test('B114: obchodník — smazaná standardní položka → 403', je403(a6), a6);
  const a7 = await uprav374(a => { hod(a).sazba = 'neexistuje'; hod(a).sazbaKc = 1; }, cVed);
  test('B114: vedoucí (bez práva v matici) — klíč sazby → 403', je403(a7), a7);
  const a8 = await uprav374(a => { hod(a).sazba = 'statik'; hod(a).hodiny = 30; delete fix(a).fixKey; fix(a).cena = 1; }, cAdmin);
  test('B114: administrátor smí identitu položek změnit (200)', a8.status === 200, a8);

  /* #447 C4 (21. 10. 2026): Pipedrive deal id zakázky zadává a opravuje jen
   * administrátor — hlídá server; tvar (kladné celé číslo) platí všem. */
  const pd1 = await uprav374(a => { a.pdDealId = '4711'; }, cObch);
  test('C4: obchodník deal id do uložené zakázky nezadá (403)', je403(pd1, /deal id/), pd1);
  const pdN = nova374(); pdN.pdDealId = '4711';
  const pd2 = await uloz374(pdN, cObch);
  /* K40c #581 (J. V. 11. 11. 2026): deal mění i autor — u zakázky, kterou sám
   * zakládá nebo založil. Nová zakázka patří tomu, kdo ji ukládá. */
  test('C4/K40c: obchodník založí vlastní zakázku s deal id (200 — je její autor)', pd2.status === 200, pd2);
  const pd3 = await uprav374(a => { a.pdDealId = '4712'; }, cVed);
  test('C4: vedoucí deal id nezadá (403)', je403(pd3, /deal id/), pd3);
  const pd4 = await uprav374(a => { a.pdDealId = '4713'; }, cAdmin);
  test('C4: administrátor deal id zadá (200)', pd4.status === 200, pd4);
  const pd5 = await uprav374(a => { a.nazevAkce = 'jiný název'; }, cObch, z => { z.pdDealId = '4714'; });
  test('C4: obchodník uloží zakázku s deal id od správce beze změny (200)', pd5.status === 200, pd5);
  const pd6 = await uprav374(a => { a.pdDealId = '4716'; }, cObch, z => { z.pdDealId = '4715'; });
  test('C4: obchodník deal id od správce neopraví (403)', je403(pd6, /deal id/), pd6);
  const pd7 = await uprav374(a => { delete a.pdDealId; }, cObch, z => { z.pdDealId = '4717'; });
  test('C4: obchodník deal id nesmaže (403)', je403(pd7, /deal id/), pd7);
  const pd8 = await uprav374(a => { a.pdDealId = '12ab'; }, cAdmin);
  test('C4: neplatný tvar deal id neuloží ani správce (400)', pd8.status === 400 && /deal id/.test(pd8.chyba || ''), pd8);
  /* K5-S1 (O13): deal id jako objekt (JSON {"toString":1}) nebo pole shodilo
   * uložení na HTTP 500 (String(x) vyhodí TypeError) — má být 400 s českou větou. */
  const pd9 = await uprav374(a => { a.pdDealId = { toString: 1 }; }, cObch).catch(e => ({ status: 500, chyba: e.message }));
  test('K5-S1: deal id jako objekt → 400, ne 500', pd9.status === 400 && /deal id/.test(pd9.chyba || ''), pd9);
  const pd10 = await uprav374(a => { a.pdDealId = ['4718']; }, cAdmin).catch(e => ({ status: 500, chyba: e.message }));
  test('K5-S1: deal id jako pole neuloží ani správce (400)', pd10.status === 400 && /deal id/.test(pd10.chyba || ''), pd10);

  /* #447 C6 (21. 10. 2026): objednané příplatky — mimo zámek nabídky, jen
   * nabídnuté příplatky zamčené varianty, kdo/kdy z relace, po vytištěné SoD
   * mění jen administrátor. */
  {
    const zO = odesliB59(nova374());
    const r0 = await uloz374(zO, cObch);
    test('C6: příprava — obchodník uloží odeslanou nabídku (200)', r0.status === 200, r0);
    const nacti6 = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    /* Jednotlivé příplatky — přechodové plechy jdou objednat jen celé (K6-K3, blok D5 níž). */
    const nab6 = globalThis.objNabidnute((await nacti6()).a.varianty[0], JEKLY_T).map(p => p.key)
      .filter(k => !globalThis.OBJ_SKUPINY.some(g => g.klice.includes(k)));
    test('C6: příprava — nabídka nabízí aspoň dva příplatky', nab6.length >= 2, nab6);
    const zapis6 = async (zmena, c) => { const { g, a } = await nacti6(); zmena(a); return uloz374(a, c, { ocekavaneRazitko: g.uloRazitko }); };
    const dnes6 = globalThis.objDnes();
    const o1 = await zapis6(a => { a.objednane = { varianta: a.varianty[0].id, klice: [nab6[0]], datum: dnes6, kdo: 'podvrh@priklad.cz', kdy: '2000-01-01' }; }, cObch);
    const ul1 = (await nacti6()).g.objednane || {};
    test('C6: obchodník zakázky zapíše objednaný příplatek (200), kdo z relace', o1.status === 200
      && ul1.kdo === UCTY['Obchodník'].email && ul1.kdy !== '2000-01-01' && ul1.klice.join() === nab6[0], { o1, ul1 });
    const o2 = await zapis6(a => { a.objednane.klice = ['neexistujici']; }, cObch);
    test('C6: nenabídnutý příplatek → 400', o2.status === 400 && /nabídnut/.test(o2.chyba || ''), o2);
    const o3 = await zapis6(a => { a.objednane.datum = '2999-01-01'; }, cObch);
    test('C6: datum prodeje v budoucnosti → 400', o3.status === 400, o3);
    const o4 = await zapis6(a => { a.kontakt = 'jiný kontakt C6'; /* Z1: název akce je po odeslání zmrazený */ a.objednane.kdo = 'podvrh@priklad.cz'; }, cVed);
    test('C6: uložení beze změny objednaných drží razítko (kdo se nepřepíše)', o4.status === 200
      && (await nacti6()).g.objednane.kdo === UCTY['Obchodník'].email, o4);
    const o5 = await zapis6(a => { a.objednane.klice = [nab6[0], nab6[1]]; }, cVed);
    test('C6: vedoucí objednané změní (200)', o5.status === 200, o5);
    /* Podpis SoD (Q3: ručně vyplněné datum podpisu v krycím listu ≤ dnes) — dál jen administrátor. */
    const o6 = await zapis6(a => { const d = a.varianty[0].data; d.kryci = Object.assign({ hodnoty: {} }, d.kryci);
      d.kryci.hodnoty = Object.assign({}, d.kryci.hodnoty, { sodDatumPodpisu: dnes6 }); }, cObch);
    test('C6: příprava — datum podpisu SoD uloženo (200)', o6.status === 200, o6);
    const o7 = await zapis6(a => { a.objednane.klice = [nab6[1]]; }, cObch);
    test('C6: po podpisu SoD obchodník objednané nezmění (403)', o7.status === 403 && /podepsaná/.test(o7.chyba || ''), o7);
    const o8 = await zapis6(a => { delete a.objednane; }, cVed);
    test('C6: po podpisu SoD vedoucí objednané nesmaže (403)', o8.status === 403, o8);
    const o9 = await zapis6(a => { a.objednane.klice = [nab6[1]]; }, cAdmin);
    test('C6: po podpisu SoD administrátor změní (200)', o9.status === 200 && (await nacti6()).g.objednane.klice.join() === nab6[1], o9);
    const n10 = nova374(); n10.objednane = { varianta: n10.varianty[0].id, klice: [nab6[0]], datum: dnes6 };
    const o10 = await uloz374(n10, cObch);
    test('C6: objednané k nezamčené variantě → 400', o10.status === 400, o10);
    /* K6-S1, K6-S3 (D3): objekt v klice/varianta/datum shodil uložení na
     * HTTP 500 (String({"toString":1}) v objOtisk), varianta jako pole
     * ["<id>"] prošla a skryla prodej z exportu — má být 400. */
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const s1 = await chyt(zapis6(a => { a.objednane.klice = [{ toString: 1 }]; }, cAdmin));
    test('K6-S1: objekt v objednane.klice → 400, ne 500', s1.status === 400 && /tvar/.test(s1.chyba || ''), s1);
    const s2 = await chyt(zapis6(a => { a.objednane.varianta = { toString: 1 }; }, cAdmin));
    test('K6-S1: objekt v objednane.varianta → 400, ne 500', s2.status === 400 && /tvar/.test(s2.chyba || ''), s2);
    const s3 = await chyt(zapis6(a => { a.objednane.datum = { toString: 1 }; }, cAdmin));
    test('K6-S1: objekt v objednane.datum → 400, ne 500', s3.status === 400 && /tvar/.test(s3.chyba || ''), s3);
    const s4 = await chyt(zapis6(a => { a.objednane.varianta = [a.objednane.varianta]; }, cAdmin));
    test('K6-S3: objednane.varianta jako pole → 400', s4.status === 400 && /tvar/.test(s4.chyba || ''), s4);
    /* K6-S4 (D3): server uloží záznam jen z povolených polí (cizí pole
     * a vlastní klíč "__proto__" z JSON zahodí). */
    const s5 = await zapis6(a => { a.objednane = JSON.parse(JSON.stringify(Object.assign({}, a.objednane, { cizi: 'x'.repeat(1000) }))
      .replace(/^\{/, '{"__proto__":{"podvrh":1},')); }, cAdmin);
    const ul5 = (await nacti6()).g.objednane || {};
    test('K6-S4: objednane se uloží jen s poli varianta, klice, datum, kdo, kdy', s5.status === 200
      && Object.keys(ul5).sort().join() === 'datum,kdo,kdy,klice,varianta', { s5, klice: Object.keys(ul5) });
    /* K6-S1 v obnově (D3): výjimka by přerušila dávku uprostřed — zakázka se
     * má přeskočit s důvodem a ostatní obnovit. */
    const gO = (await nacti6()).g;
    const zlaO = JSON.parse(JSON.stringify(gO)); zlaO.cislo = '2026 - OPR - CN - 9798'; zlaO.objednane.klice = [{ toString: 1 }];
    const dobraO = JSON.parse(JSON.stringify(gO)); dobraO.objednane.cizi = 'y';
    const jmO = c => c.replace(/\s+/g, '') + '.json';
    const rO = await chyt(post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(),
      zakazky: { [jmO(zlaO.cislo)]: zlaO, [r0.soubor]: dobraO } } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)
      .then(async r => ({ status: r.status, ...(await r.json()) })));
    const bO = (rO.casti && rO.casti.zakazky) || {};
    const obO = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S1: obnova s objektem v objednane.klice zakázku přeskočí (tvar), ostatní obnoví', rO.status === 200
      && bO.preskocene === 1 && /tvar/.test(JSON.stringify(bO.duvody || [])) && !pamet.has('zakazky/z/' + jmO(zlaO.cislo))
      && bO.prepsane === 1, { status: rO.status, chyba: rO.chyba, bO });
    test('K6-S4: obnova uloží objednane bez cizích polí', !('cizi' in obO) && obO.klice && obO.klice.length === 1, obO);
    /* K6-K1 (D3): vlastní příplatek varianty (klíč `vlastni:N`) — celá cesta
     * klient (objNabidnute + objNastav jako karta SoD) → server. Před opravou
     * 400 „neplatný nebo zdvojený klíč“. */
    const zV = nova374(); zV.varianty[0].data.ock.zadani.priplatkyVlastni = [{ nazev: 'Vlastní příplatek K6', mnozstvi: 1, cena: 1000 }];
    const rV = await uloz374(odesliB59(zV), cObch);
    const gV = rV.status === 200 ? await nactiB59(rV.soubor) : null;
    const aV = gV ? zk.importZakazka(JSON.parse(JSON.stringify(gV))) : null;
    const nabV = aV ? globalThis.objNabidnute(aV.varianty[0], JEKLY_T).map(p => p.key) : [];
    test('K6-K1: příprava — odeslaná nabídka nabízí vlastní příplatek vlastni:0', nabV.includes('vlastni:0'), { rV, nabV });
    if (aV) {
      const chV = globalThis.objNastav(aV, aV.varianty[0], ['vlastni:0'], dnes6, { kdo: UCTY['Obchodník'].email });
      const oV = await uloz374(aV, cObch, { ocekavaneRazitko: gV.uloRazitko });
      const ulV = (await nactiB59(rV.soubor)).objednane || {};
      test('K6-K1: objednaný vlastní příplatek se uloží (200)', chV === '' && oV.status === 200
        && (ulV.klice || []).join() === 'vlastni:0', { chV, oV, ulV });
      const oV2 = await uloz374(Object.assign(JSON.parse(JSON.stringify(aV)), { objednane: Object.assign({}, aV.objednane, { klice: ['vlastni:x'] }) }),
        cObch, { ocekavaneRazitko: (await nactiB59(rV.soubor)).uloRazitko });
      test('K6-K1: jiný tvar s dvojtečkou (vlastni:x) dál 400', oV2.status === 400 && /klíč/.test(oV2.chyba || ''), oV2);
    }
  }
  /* C4 #540 (rozhodnutí J. V. 27. 10. 2026): tlačítko „Prodáno". Prodat smí,
   * kdo smí ukládat (obchodník zakázky, vedoucí, administrátor), jen odeslanou
   * nabídku; kdo/kdy a stav Pipedrive „čeká" píše server; po Prodáno server
   * odmítne změnu krycího listu i volných polí; odemknout smí jen vedoucí
   * a administrátor s důvodem, stopa v prodejHistorie. Pojistka: nad 2ad47f4
   * (před C4) 6 FAIL (podvržené razítko projde, změna volného pole i hlavičky
   * po Prodáno projde, prodej nezamčené nabídky projde) a výjimka (prodOdemkni chybí). */
  {
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const r0 = await uloz374(odesliB59(nova374()), cObch);
    test('#540: příprava — obchodník uloží odeslanou nabídku (200)', r0.status === 200, r0);
    const nacti = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    const zapis = async (zmena, c) => { const { g, a } = await nacti(); zmena(a); return chyt(uloz374(a, c, { ocekavaneRazitko: g.uloRazitko })); };
    const dnes = globalThis.objDnes();
    const volne = (a, hodnota) => { const d = a.varianty[0].data; d.kryci = Object.assign({ hodnoty: {} }, d.kryci);
      /* Odchylky, ne pole SoD ani kontakt zákazníka: ty jsou po Prodáno volné (K37-N2, KL-N2 #845). */
      d.kryci.hodnoty = Object.assign({}, d.kryci.hodnoty, { odchylky: 'Odchylka ' + hodnota }); };
    const v0 = await zapis(a => volne(a, '2026-01-02'), cObch);
    test('#540: před Prodáno se volné pole krycího listu odeslané nabídky doplní (200)', v0.status === 200, v0);
    const nez = nova374(); nez.varianty[0].prodano = { datum: dnes };
    const p0 = await chyt(uloz374(nez, cObch));
    test('#540: prodej neodeslané (nezamčené) nabídky → 400', p0.status === 400 && /zamčen/.test(p0.chyba || ''), p0);
    const p1 = await zapis(a => { a.varianty[0].prodano = { datum: dnes, kdo: 'podvrh@priklad.cz', kdy: '2000-01-01', pipedrive: { stav: 'odeslano' } }; }, cObch);
    const u1 = (await nactiB59(r0.soubor));
    const pr1 = u1.varianty[0].prodano || {};
    test('#540: obchodník zakázky prodá (200), kdo/kdy z relace, Pipedrive „čeká na odeslání"', p1.status === 200
      && pr1.kdo === UCTY['Obchodník'].email && pr1.kdy !== '2000-01-01' && pr1.pipedrive && pr1.pipedrive.stav === 'ceka', { p1, pr1 });
    test('#540: stopa prodeje v historii zakázky (server)', Array.isArray(u1.prodejHistorie) && u1.prodejHistorie.length === 1
      && u1.prodejHistorie[0].akce === 'prodano' && u1.prodejHistorie[0].kdo === UCTY['Obchodník'].email, u1.prodejHistorie);
    const p2 = await zapis(a => volne(a, '2026-01-03'), cAdmin);
    test('#540: po Prodáno server odmítne změnu volného pole krycího listu — i správci (409)', p2.status === 409, p2);
    const p3 = await zapis(a => { a.ico = '87654321'; }, cVed);
    test('#540: po Prodáno se hlavička (IČO) nemění (409)', p3.status === 409, p3);
    const p4 = await zapis(a => { a.varianty[0].prodano.datum = '2026-01-01'; a.prodejHistorie = []; }, cAdmin);
    const u4 = await nactiB59(r0.soubor);
    test('#540: datum ani historii prodeje klient nepřepíše (uloží se uložené)', p4.status === 200
      && u4.varianty[0].prodano.datum === dnes && u4.prodejHistorie.length === 1, { p4, d: u4.varianty[0].prodano, h: u4.prodejHistorie });
    const o1 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'zákazník chce jinou variantu'); }, cObch);
    test('#540: obchodník prodej neodemkne (403)', o1.status === 403 && /vedoucí/.test(o1.chyba || ''), o1);
    const o2 = await zapis(a => { delete a.varianty[0].prodano; }, cVed);
    test('#540: odemčení bez důvodu → 400', o2.status === 400 && /důvod/.test(o2.chyba || ''), o2);
    const o3 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'zákazník chce jinou variantu'); }, cVed);
    const u3 = await nactiB59(r0.soubor);
    const h3 = (u3.prodejHistorie || [])[1] || {};
    test('#540: vedoucí odemkne s důvodem (200), stopa „odemceno" s důvodem a kdo z relace', o3.status === 200 && !u3.varianty[0].prodano
      && h3.akce === 'odemceno' && h3.duvod === 'zákazník chce jinou variantu' && h3.kdo === UCTY['Vedoucí'].email && !('prodejOdemknout' in u3), { o3, h: u3.prodejHistorie });
    const o4 = await zapis(a => volne(a, '2026-01-04'), cObch);
    test('#540: po odemčení se volné pole zase doplní (200)', o4.status === 200, o4);
    const o5 = await zapis(a => { a.varianty[0].prodano = { datum: dnes }; }, cVed);
    const o6 = await zapis(a => { globalThis.prodOdemkni(a, a.varianty[0], 'oprava data prodeje'); }, cAdmin);
    test('#540: znovu prodáno vedoucím a odemčeno správcem (200, 200), stopa 4 záznamy', o5.status === 200 && o6.status === 200
      && (await nactiB59(r0.soubor)).prodejHistorie.length === 4, { o5, o6 });
    const s1 = await zapis(a => { a.varianty[0].prodano = { datum: { toString: 1 } }; }, cAdmin);
    test('#540: datum prodeje jako objekt → 400, ne 500', s1.status === 400, s1);
    const s2 = await zapis(a => { a.varianty[0].prodano = { datum: '2999-01-01' }; }, cAdmin);
    test('#540: datum prodeje v budoucnosti → 400', s2.status === 400, s2);
  }
  /* D5 (22. 10. 2026, rozhodnutí J. V. k auditu K6): K6-K3 přechodové plechy
   * jen celé, K6-K4 záznam tisku SoD a historie změn po něm drží server,
   * K6-S7 razítko objednaných z obnovy ze souboru jen při shodě s databází.
   * Před opravou 2 OK / 6 FAIL (plechy po půlce 200, snímek od klienta, bez
   * historie, razítko ze souboru převzaté), po opravě 8 / 0. */
  {
    const chyt = p => p.catch(e => ({ status: 500, chyba: e.message }));
    const r0 = await uloz374(odesliB59(nova374()), cObch);
    const nacti = async () => { const g = await nactiB59(r0.soubor); return { g, a: zk.importZakazka(JSON.parse(JSON.stringify(g))) }; };
    const zapis = async (zmena, c) => { const { g, a } = await nacti(); zmena(a); return chyt(uloz374(a, c, { ocekavaneRazitko: g.uloRazitko })); };
    const vsech = globalThis.objNabidnute((await nacti()).a.varianty[0], JEKLY_T).map(p => p.key);
    const jedno = vsech.filter(k => !['prechMat', 'prechMont'].includes(k));
    const dnes = globalThis.objDnes();
    const p1 = await zapis(a => { a.objednane = { varianta: a.varianty[0].id, klice: ['prechMat'], datum: dnes }; }, cObch);
    test('K6-K3: obchodník objedná jen materiál přechodových plechů → 400 „jen celé"', p1.status === 400 && /celé/.test(p1.chyba || ''), p1);
    const p2 = await zapis(a => { a.objednane = { varianta: a.varianty[0].id, klice: ['prechMat', 'prechMont', jedno[0]], datum: dnes }; }, cObch);
    test('K6-K3: celá dvojice projde (200)', p2.status === 200, p2);
    /* tisk SoD s podvrženým snímkem (cena 1 €, cizí klíče) */
    const p3 = await zapis(a => { zam.zamkniVariantu(a.varianty[0], { typ: 'sod', kdo: 'x',
      sod: { objOtisk: 'podvrh', klice: ['podvrh'], mena: 'CZK', nabidka: 1, priplatky: 0, bezDph: 1, bezDphKc: 1 } }); }, cObch);
    const t3 = (await nacti()).g.varianty[0].zamek.tisky;
    const sn = (t3[t3.length - 1] || {}).sod || {};
    const cena = globalThis.objCenaDila((await nacti()).a, (await nacti()).a.varianty[0], JEKLY_T, 'cz');
    test('K6-K4: snímek tisku SoD spočítá server (otisk objednaných, cena díla), klientův zahodí', p3.status === 200
      && sn.klice && sn.klice.join() === ['prechMat', 'prechMont', jedno[0]].join() && sn.bezDph !== 1 && !!cena
      && sn.bezDph === cena.bezDph && sn.bezDphKc === cena.bezDphKc && sn.objOtisk === globalThis.objOtisk((await nacti()).g.objednane), { p3, sn });
    const p4 = await zapis(a => { a.objednane.klice = [jedno[0], jedno[1]]; }, cAdmin);
    const g4 = (await nacti()).g;
    test('K6-K4: změna objednaných po tisku SoD se zapíše do historie (kdo/kdy z relace)', p4.status === 200
      && Array.isArray(g4.objednaneZmeny) && g4.objednaneZmeny.length === 1 && g4.objednaneZmeny[0].kdo === process.env.ADMIN_EMAIL
      && g4.objednaneZmeny[0].klice.join() === [jedno[0], jedno[1]].join(), { p4, h: g4.objednaneZmeny });
    const p5 = await zapis(a => { a.objednaneZmeny = []; a.kontakt = 'jiný kontakt D5'; /* Z1: název akce je po odeslání zmrazený */ }, cAdmin);
    test('K6-K4: historii změn klient nesmaže', p5.status === 200 && ((await nacti()).g.objednaneZmeny || []).length === 1, p5);
    const t4 = g4.varianty[0].zamek.tisky; const sn4 = t4[t4.length - 1].sod;
    test('K6-K4: záznam tisku SoD se změnou objednaných nemění', JSON.stringify(sn4) === JSON.stringify(sn), sn4);
    /* K6-S7: obnova ze souboru — podvržené razítko objednaných → relace obnovujícího */
    const gS = (await nacti()).g;
    const zly = JSON.parse(JSON.stringify(gS)); zly.kontakt = 'obnova D5 podvrh'; zly.objednane.kdo = 'podvrh@priklad.cz'; zly.objednane.kdy = '2000-01-01T00:00:00Z';
    const obn = async (z) => chyt(post(obnova, 'http://x/api/obnova', { zdroj: { soubor: { porizena: new Date().toISOString(),
      zakazky: { [r0.soubor]: z } } }, rezim: 'prepsat', potvrzeni: 'OBNOVIT', casti: ['zakazky'] }, cAdmin)
      .then(async r => ({ status: r.status, ...(await r.json()) })));
    const o1 = await obn(zly);
    const u1 = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S7: obnova ze souboru s cizím razítkem objednaných → razítko obnovujícího administrátora', o1.status === 200
      && u1.kdo === process.env.ADMIN_EMAIL && u1.kdy !== '2000-01-01T00:00:00Z', { o1: o1.status, u1 });
    const shoda = JSON.parse(JSON.stringify(JSON.parse(pamet.get('zakazky/z/' + r0.soubor))));
    shoda.kontakt = 'obnova D5 shoda';
    const o2 = await obn(shoda);
    const u2 = (JSON.parse(pamet.get('zakazky/z/' + r0.soubor) || '{}')).objednane || {};
    test('K6-S7: obnova ze souboru s razítkem shodným s databází ho zachová', o2.status === 200
      && u2.kdo === u1.kdo && u2.kdy === u1.kdy && (JSON.parse(pamet.get('zakazky/z/' + r0.soubor))).kontakt === 'obnova D5 shoda', { o2: o2.status, u2, u1 });
  }
  const n1 = nova374(); hod(n1).sazba = 'neexistuje'; hod(n1).sazbaKc = 1;
  const a9 = await uloz374(n1, cObch);
  test('B114: nová zakázka obchodníka s pozměněnou položkou → 403 (proti výchozímu zadání)', je403(a9), a9);

  /* Revize 6. 10. 2026 (nezávislá revize #374): doprava sekce PROJ (V1),
   * záporná sazbaKc vlastní položky (V2), duplicitní klíč sekce (S1) a text
   * s čárkou, který jádro čte jako 0 (N1). Před opravou 1 OK / 6 FAIL,
   * po opravě 7 / 0. */
  const sek = (a, k) => d0(a).proj.zadani.sekce.find(s => s.key === k);
  const r1 = await uprav374(a => { sek(a, 'dpz').doprava = { km: 0, mimoPrahu: false }; }, cObch,
    z => { sek(z, 'dpz').doprava = { km: 120, mimoPrahu: true }; });
  test('revize V1: obchodník — doprava sekce vynulovaná → 403', je403(r1, /doprava/), r1);
  const r2 = await uprav374(a => { sek(a, 'dpz').doprava = { km: -500, mimoPrahu: false }; }, cObch);
  test('revize V1: obchodník — doprava přidaná se zápornými km → 403/400', r2.status === 403 || r2.status === 400, r2);
  const r2b = await uprav374(a => { sek(a, 'dpz').doprava = { km: 50, mimoPrahu: false, pausal: -9000 }; }, cAdmin);
  test('revize V1: ani administrátor nesmí zápornou dopravu (400)', r2b.status === 400, r2b);
  const r3 = await uprav374(a => { pol(a, 'studie').push({ nazev: 'Vlastní hod', typ: 'hod', sazba: 'zz', sazbaKc: -50000, hodiny: 1, rezerva: 0, vlastni: true }); }, cObch);
  test('revize V2: vlastní položka se zápornou sazbaKc → 400', r3.status === 400, r3);
  const r4 = await uprav374(a => { const s = sek(a, 'studie'); const kopie = JSON.parse(JSON.stringify(s));
    s.polozky.forEach(p => { if (p.typ === 'hod') p.hodiny = 1; }); kopie.polozky.forEach(p => { p.vyrazeno = true; });
    d0(a).proj.zadani.sekce.push(kopie); }, cObch);
  test('revize S1: duplicitní klíč sekce PROJ → 400', r4.status === 400, r4);
  const r5 = await uprav374(a => { const h = hod(a); h.hodiny = String(h.hodiny) + ',0'; }, cObch);
  test('revize N1: hodiny jako text s čárkou (jádro je čte jako 0) → 403/400', r5.status === 403 || r5.status === 400, r5);
  const r6 = await uprav374(a => { sek(a, 'dpz').doprava = { km: 300, mimoPrahu: true }; }, cAdmin);
  test('revize V1: administrátor dopravu změnit smí (200)', r6.status === 200, r6);

  /* legitimní toky */
  const b1 = await uprav374(a => {
    pol(a, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true });
    pol(a, 'dps').push({ nazev: 'Vlastní hod', typ: 'hod', sazba: 'projektant', hodiny: 3, rezerva: 0, vlastni: true });
    a.kontakt = (a.kontakt || '') + ' (vlastní)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch);
  test('B114: obchodník přidá vlastní položky (200)', b1.status === 200, b1);
  const b2 = await uprav374(a => { const p = pol(a, 'studie').find(x => x.vlastni); p.cena = 1; p.nazev = 'Přejmenováno'; }, cObch,
    z => { pol(z, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true }); });
  test('B114: obchodník změní cenu a název vlastní položky (200)', b2.status === 200, b2);
  const b3 = await uprav374(a => { pol(a, 'studie').splice(pol(a, 'studie').findIndex(x => x.vlastni), 1); }, cObch,
    z => { pol(z, 'studie').push({ nazev: 'Vlastní fix', typ: 'fix', cena: 4000, vlastni: true }); });
  test('B114: obchodník smaže vlastní položku (200)', b3.status === 200, b3);
  const b4 = await uprav374(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); }, cObch,
    z => { hod(z).hodiny = 40; delete fix(z).fixKey; fix(z).cena = 7000; });
  test('B114: klon varianty s položkami upravenými administrátorem (200)', b4.status === 200, b4);
  const b5 = await uprav374(a => { pol(a, 'zamereni').forEach(p => { delete p.vyrazeno; }); a.kontakt = (a.kontakt || '') + ' (zaměření)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch);
  test('B114: zahrnutí/vyřazení položky (rozsah, ne cena) se nehlídá (200)', b5.status === 200, b5);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: { 'sloupce.naklad': { 'Obchodník': true, 'Vedoucí': false } } }, cAdmin);
  const b6 = await uprav374(a => { hod(a).hodiny = 2; }, cObch);
  test('B114: obchodník s právem sloupce.naklad smí hodiny změnit (200)', b6.status === 200, b6);
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);

  /* B114 — cena trvalé položky s kid (PROJ i OCK) */
  const sKid = (z) => {   // trvalá položka PROJ: v ceníku varianty i v zadání (projKatalogAplikuj)
    d0(z).proj.cenik.vlastniPolozky = { studie: [{ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 20000 }] };
    pol(z, 'studie').push({ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 20000, vlastni: true });
    d0(z).ock.zadani.vlastniPolozky = Object.assign({}, d0(z).ock.zadani.vlastniPolozky,
      { hrubaOck: [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 10000 }] });
    d0(z).ock.zadani.priplatkyVlastni = [{ kid: 'k2', nazev: 'Trvalý příplatek 374', mnozstvi: 1, cena: 5000 }];
  };
  const kP = (a) => pol(a, 'studie').find(p => p.kid === 'pk1');
  const c1 = await uprav374(a => { kP(a).cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalé položky PROJ (kid) 20 000 → 1 → 403', je403(c1), c1);
  const c2 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalé položky OCK (kid) 10 000 → 1 → 403', je403(c2, /vlastniPolozky/), c2);
  const c3 = await uprav374(a => { d0(a).ock.zadani.priplatkyVlastni[0].cena = 1; }, cObch, sKid);
  test('B114: obchodník — cena trvalého příplatku OCK (kid) → 403', je403(c3), c3);
  const c4 = await uprav374(a => { const i = pol(a, 'studie').findIndex(p => p.kid === 'pk1');
    pol(a, 'studie').splice(i, 1); d0(a).proj.zadani.katalogOdebrane = ['pk1'];
    d0(a).ock.zadani.vlastniPolozky.hrubaOck = []; d0(a).ock.zadani.katalogOdebrane = ['k1']; }, cObch, sKid);
  test('B114: obchodník smaže trvalou položku jen v této zakázce (200)', c4.status === 200, c4);
  const c5 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].mnozstvi = 3; }, cObch, sKid);
  test('B114: obchodník změní množství trvalé položky OCK (200)', c5.status === 200, c5);
  const c6 = await uprav374(a => { kP(a).cena = 1; d0(a).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1; }, cAdmin, sKid);
  test('B114: administrátor smí cenu trvalé položky změnit (200)', c6.status === 200, c6);
  const n2 = nova374(); katalogAplikujNode(KAT_374, d0(n2).ock.zadani);
  const c7 = await uloz374(n2, cObch);
  test('B114: nová zakázka obchodníka s trvalými položkami z katalogu (200)', c7.status === 200, c7);
  const n3 = nova374(); katalogAplikujNode(KAT_374, d0(n3).ock.zadani); d0(n3).ock.zadani.vlastniPolozky.hrubaOck[0].cena = 1;
  const c8 = await uloz374(n3, cObch);
  test('B114: nová zakázka obchodníka s levnější trvalou položkou OCK → 403', je403(c8), c8);

  /* #395 N2/N3 (revize 6. 10. 2026, oprava 8. 10. 2026): kontrola trvalých
   * položek brala jen PRVNÍ výskyt kid (druhý se stejným kid nesl libovolnou
   * cenu), starší pole volitelneVlastni vůbec a za katalog PROJ uznala ceník
   * z příchozí zakázky — ten B112 hlídá po listech, takže šel složit
   * z cen jiné uložené varianty. Před opravou 200. */
  const d1 = await uprav374(a => { pol(a, 'studie').push({ kid: 'pk1', nazev: 'Trvalá PROJ', typ: 'fix', cena: 1, vlastni: true }); }, cObch, sKid);
  test('#395 N2: obchodník — druhá položka PROJ se stejným kid a jinou cenou → 403', je403(d1), d1);
  const d2 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck.push({ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 1 }); }, cObch, sKid);
  test('#395 N2: obchodník — druhá položka OCK se stejným kid a jinou cenou → 403', je403(d2), d2);
  const d3 = await uprav374(a => { d0(a).ock.zadani.volitelneVlastni = [{ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 1, cena: 1 }]; }, cObch, sKid);
  test('#395 N2: obchodník — trvalá položka v poli volitelneVlastni s jinou cenou → 403', je403(d3, /volitelneVlastni/), d3);
  const d4 = await uprav374(a => {
    d0(a).proj.cenik.vlastniPolozky.studie[0].cena = 100; kP(a).cena = 100; }, cObch, z => {
    sKid(z); z.varianty[0].nazev = 'A'; zam.klonujVariantu(z, z.varianty[0].id);
    const v2 = z.varianty[1].data;
    v2.proj.cenik.vlastniPolozky = { studie: [{ kid: 'pk2', nazev: 'Levná PROJ', typ: 'fix', cena: 100 }] };
    v2.proj.zadani.sekce.find(s => s.key === 'studie').polozky = v2.proj.zadani.sekce.find(s => s.key === 'studie').polozky
      .filter(p => p.kid !== 'pk1').concat([{ kid: 'pk2', nazev: 'Levná PROJ', typ: 'fix', cena: 100, vlastni: true }]); });
  test('#395 N3: obchodník — katalog PROJ složený z cen jiné varianty (cena trvalé položky 20 000 → 100) → 403', je403(d4), d4);
  const d5 = await uprav374(a => { d0(a).ock.zadani.vlastniPolozky.hrubaOck.push({ kid: 'k1', nazev: 'Trvalá položka 374', mnozstvi: 2, cena: 10000 }); }, cObch, sKid);
  test('#395 N2: druhý výskyt trvalé položky se stejnou cenou projde (200)', d5.status === 200, d5);

  /* B113 — celý ceník sestavení */
  const sestaveni = (a) => { d0(a).cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK));
    d0(a).proj.cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK_PROJ)); };
  const e1 = await uprav374(a => { sestaveni(a); }, cObch);
  test('B113: obchodník nahradí ceník uložené zakázky ceníkem sestavení → 403', je403(e1), e1);
  const e2 = await uprav374(a => { d0(a).proj.cenik = JSON.parse(JSON.stringify(globalThis.DEFAULT_CENIK_PROJ)); }, cObch);
  test('B113: … jen ceník PROJ (projekce za 0 Kč) → 403', je403(e2, /proj\.cenik/), e2);
  const e3 = await uprav374(a => { a.varianty[0].nazev = 'A'; zam.klonujVariantu(a, a.varianty[0].id); sestaveni({ varianty: [a.varianty[1]] }); }, cObch);
  test('B113: nová varianta uložené zakázky s ceníkem sestavení → 403', je403(e3), e3);
  const n4 = nova374(); sestaveni(n4);
  const e4 = await uloz374(n4, cObch);
  test('B113: nová zakázka s ceníkem sestavení projde (200 — dokument zastaví zábrana)', e4.status === 200, e4);
  const e5 = await uprav374(a => { a.kontakt = (a.kontakt || '') + ' (poznámka)'; /* Z1: název akce je po odeslání zmrazený */ d0(a).ock.zadani.zdvih = 12; }, cObch, z => sestaveni(z));
  test('B113: uložená zakázka, která ceník sestavení sama nese, se obchodníkovi uloží (200)', e5.status === 200, e5);
  const e6 = await uprav374(a => { sestaveni(a); }, cAdmin);
  test('B113: administrátor ceník sestavení uloží (200)', e6.status === 200, e6);

  /* #395 V3 (revize 6. 10. 2026, oprava 8. 10. 2026): nová zakázka obchodníka
   * s ceníkem sestavení (samé nuly) projde (B113 výš) — a protože server
   * značky prázdného ceníku před uložením strhne, klient po znovuotevření
   * zábranu ukazkovyCenik nevidí. Vlastní položka pak určí cenu celé
   * nabídky a zámek se uloží. Pravidlo: NOVÝ zámek role bez práva ceníku
   * nevznikne z ceníku bez cen ani s cenou nabídky ≤ 0 (zrcadlo zábran
   * ukazkovyCenik a cenaNula). Před opravou útoky 200. */
  const zamkni395 = (z, typ) => { const v = z.varianty[0];
    zam.zamkniVariantu(v, { typ, kdy: new Date().toISOString(), kdo: 'Test 395',
      cislo: zam.variantaCislo(z, v), vysledek: zam.zamekVysledekSpocti(v, JEKLY_T, 'v-395') });
    return z; };
  const vlastni395 = (z) => {
    d0(z).ock.zadani.vlastniPolozky = Object.assign({}, d0(z).ock.zadani.vlastniPolozky,
      { hrubaOck: [{ nazev: 'Vlastní 395', mnozstvi: 1, cena: 123456 }] });
    pol(z, 'studie').push({ nazev: 'Vlastní fix 395', typ: 'fix', cena: 54321, vlastni: true });
  };
  const n5 = nova374(); sestaveni(n5); vlastni395(n5); zamkni395(n5, 'nabidka');
  const v1 = await uloz374(n5, cObch);
  /* Od 13. 10. 2026 by zámek odmítla i cenová výjimka (směs) — testy čtou větu V3. */
  test('#395 V3: nová zakázka obchodníka — ceník sestavení + vlastní položka + nový zámek OCK → 403', je403(v1, /ceníku bez cen/), v1);
  /* Od P6 (zámek strany, 13. 10. 2026) nabídka PROJ patří zakázce s číslem
   * OVP — u čísla OPR je PROJ vyřazená a zámek odmítne už P6. */
  const n6 = nova374(); n6.cislo = n6.cislo.replace('OPR', 'OVP'); sestaveni(n6); vlastni395(n6); zamkni395(n6, 'nabidkaProj');
  const v2 = await uloz374(n6, cObch);
  test('#395 V3: … totéž s nabídkou PROJ (číslo OVP) → 403', je403(v2, /ceníku bez cen/), v2);
  const v3 = await uprav374(a => { vlastni395(a); zamkni395(a, 'nabidka'); }, cObch, z => sestaveni(z));
  test('#395 V3: uložená zakázka s ceníkem sestavení — nový zámek obchodníka → 403', je403(v3, /ceníku bez cen/), v3);
  const n7 = nova374(); n7.jenProj = true; pol(n7, 'studie'); d0(n7).proj.zadani.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = true; }));
  zamkni395(n7, 'nabidkaProj');
  const v4 = await uloz374(n7, cObch);
  test('#395 V3: nový zámek obchodníka s cenou nabídky 0 Kč (jen projekce, vše vyřazeno) → 403', je403(v4, /nulov/), v4);
  const n8 = nova374(); vlastni395(n8); zamkni395(n8, 'nabidka');
  const v5 = await uloz374(n8, cObch);
  test('#395 V3: nový zámek obchodníka z platného ceníku s vlastní položkou (200)', v5.status === 200, v5);
  const n9 = nova374(); sestaveni(n9); vlastni395(n9); zamkni395(n9, 'nabidka');
  const v6 = await uloz374(n9, cAdmin);
  test('#395 V3: administrátor zámek z ceníku sestavení uloží (200 — smí ceník měnit)', v6.status === 200, v6);
  const v7 = await uprav374(a => { a.kontakt = (a.kontakt || '') + ' (po odeslání)'; /* Z1: název akce je po odeslání zmrazený */ }, cObch, z => { sestaveni(z); zamkni395(z, 'nabidka'); });
  test('#395 V3: zámek, který už v uložené verzi je, se obchodníkovi neposuzuje (200)', v7.status === 200, v7);

  /* B126 (audit 6. 10. 2026): profil, který není objekt (null, chybějící
   * klíč, profily = {}), prošel kontrolou typů i pojistkou #372 — jádro
   * dosadilo nulovou hmotnost a cena klesla bez schvalování. Před opravou
   * útoky 200. */
  const p1 = nova374(); d0(p1).ock.zadani.profily.sloupek = null;
  const w1 = await uloz374(p1, cObch);
  test('B126: nová zakázka obchodníka s profilem null → 400', w1.status === 400 && /profilu|katalogu jeklů/.test(w1.chyba || ''), w1);
  const p2 = nova374(); d0(p2).ock.zadani.profily = {};
  const w2 = await uloz374(p2, cObch);
  test('B126: … s profily = {} → 400', w2.status === 400, w2);
  const w3 = await uprav374(a => { delete d0(a).ock.zadani.profily.spojka; zamkni395(a, 'nabidka'); }, cObch);
  test('B126: uložená zakázka — chybějící profil + nový zámek → 400', w3.status === 400, w3);
  const w4 = await uprav374(a => { d0(a).ock.zadani.profily.precnikBok = null; }, cAdmin);
  test('B126: ani administrátor profil null neuloží (400)', w4.status === 400, w4);

  /* B131 (audit 6. 10. 2026): tělo JSON `null` od přihlášeného → neošetřená
   * výjimka (500). Před opravou 500 u všech níže kromě přihlášení. */
  for (const [jm, fn, url, c] of [['zakazky', zakazky, '/api/zakazky', cObch], ['zakaznici', zakazniciFn, '/api/zakaznici', cObch],
    ['uzivatele', uzivatele, '/api/uzivatele', cAdmin], ['program', program, '/api/program', cAdmin], ['firma', firma, '/api/firma', cAdmin],
    ['zobrazeni', zobrazeni, '/api/zobrazeni', cAdmin], ['popisy', popisy, '/api/popisy', cAdmin], ['sablony', sablonyFn, '/api/sablony', cAdmin],
    ['slovnik', slovnikFn, '/api/slovnik', cAdmin], ['controlling', controllingFn, '/api/controlling', cAdmin],
    ['obnova', obnova, '/api/obnova', cAdmin], ['analytika', analytikaFn, '/api/analytika', cObch],
    ['funkce', funkceFn, '/api/funkce', cAdmin]]) {
    /* B150 (12. 10. 2026): i pole a číslo — kontrola má odmítnout každé
     * tělo, které není objekt (pole by např. matici zobrazení vynulovalo). */
    for (const telo of [null, [], 5]) {
      let st;
      try { st = (await post(fn, 'http://x' + url, telo, c)).status; } catch (e) { st = 'výjimka ' + e.message; }
      test('B131: ' + jm + ' s tělem JSON ' + JSON.stringify(telo) + ' → 400', st === 400, st);
    }
  }

  /* B128 (audit 6. 10. 2026): kontrola ceníku (B112) brala u KAŽDÉ položky
   * kteroukoli zveřejněnou verzi a klíč, který starší verze nemá, doplnila
   * nulou. Po zveřejnění hodin statiky opláštění (P5) tak obchodník uložil
   * novou variantu s nulovými hodinami a platným zbytkem ceníku — směs verzí.
   * Pravidlo: ceník varianty jako CELEK odpovídá jedné verzi (uložené,
   * zveřejněné, jiné uložené variantě). Před opravou útok 200. */
  const C128 = ZC.zkusebniCenik(); C128.statikaOplHod = 6; C128.montazHodKc = (+C128.montazHodKc || 0) + 100;
  const z128 = await (await post(program, 'http://x/api/program',
    { cenik: C128, cenikProj: ZC.zkusebniCenikProj(), katalog: KAT_374, slevy: NAST_374 }, cAdmin)).json();
  test('B128: příprava — zveřejněna verze s hodinami statiky opláštění', z128.ok === true, z128);
  const n128 = nova374(); d0(n128).cenik.statikaOplHod = 0;
  const x1 = await uloz374(n128, cObch);
  test('B128: nová zakázka obchodníka — platný ceník, ale hodiny statiky 0 ze starší verze → 403', je403(x1, /statikaOplHod/), x1);
  const n128b = nova374();
  const x2 = await uloz374(n128b, cObch);
  test('B128: nová zakázka s platným ceníkem celým (200)', x2.status === 200, x2);
  const n128c = nova374(); d0(n128c).cenik = ZC.zkusebniCenik();
  const x3 = await uloz374(n128c, cObch);
  test('B128: nová zakázka se starší zveřejněnou verzí celou (200)', x3.status === 200, x3);

  await post(program, 'http://x/api/program',
    { cenik: cenikJinak(), cenikProj: ZC.zkusebniCenikProj(), slevy: { ...NAST_374, minMarze: 0 } }, cAdmin);
}


konec();
