/* ============================================================
 * MATICE OPRÁVNĚNÍ — audit B4–B17, slovník, úplnost zálohy, dodatkové texty,
 * citlivé akce správce (B77)
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 2433–3196
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_audit.mjs`.
 * ============================================================ */

import {
  konec, ADMIN_EMAIL, ANALYTIKA_MAX_HODNOTA, ANALYTIKA_MAX_KLIC_ZNAKU, HESLO_ADMIN, POKUSY_IP_MAX, POKUSY_MAX, UCTY, analytikaFn, cAdmin, get, ja, odhlaseni, pamet, pdDealy, pokusyReset, popisy, post, prihlas, prihlaseni, slovnikFn, stavPoCene, test, uloziste, uzivatele, zakazkaCislo, zakazky, zakazniciFn, zaloha, zamkniJakoAplikace, zobrazeni,
} from './pomoc_prava.mjs';
/* Cookie obchodníka z přípravy (v původní sadě definovaná v oddílu RELACE). */
const cObch = UCTY['Obchodník'].cookie;
/* Stav nastavení jako v původní sadě po oddílech ceny (test_prava_cena.mjs):
 * slevy bez minimální marže se stropy Obchodník 3 %, Vedoucí 10 %,
 * Administrátor 100 % a katalog trvalých položek #374 (pomoc_prava.mjs). */
await stavPoCene();

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — 2. dávka: B4, B6, B7, B8, B9, B13
 * ============================================================ */

console.log('\n===== AUDIT B6: ZMĚNA HESLA ODHLÁSÍ STARÉ RELACE =====\n');
{
  await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: 'verze@example.com', jmeno: 'Verze Hesla', role: 'Obchodník', heslo: 'VerzeHeslo1' }, cAdmin);
  const c1 = await prihlas('verze@example.com', 'VerzeHeslo1');
  const c2 = await prihlas('verze@example.com', 'VerzeHeslo1');      // druhý prohlížeč (útočník s cookie)
  test('B6: obě relace před změnou hesla platí',
    (await get(ja, 'http://x/api/ja', c1)).status === 200 && (await get(ja, 'http://x/api/ja', c2)).status === 200);
  const zmena = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'mojeheslo', stare: 'VerzeHeslo1', nove: 'VerzeHeslo2' }, c1);
  test('B6: změna hesla projde a vrací novou cookie', zmena.status === 200
    && /^relace=.+/.test((zmena.headers.get('set-cookie') || '').split(';')[0]));
  const c1b = (zmena.headers.get('set-cookie') || '').split(';')[0];
  test('B6: druhá (ukradená) relace po změně hesla NEPLATÍ (401)',
    (await get(ja, 'http://x/api/ja', c2)).status === 401);
  test('B6: stará cookie prvního prohlížeče také neplatí',
    (await get(ja, 'http://x/api/ja', c1)).status === 401);
  test('B6: nová cookie z odpovědi platí',
    (await get(ja, 'http://x/api/ja', c1b)).status === 200);
  const c3 = await prihlas('verze@example.com', 'VerzeHeslo2');
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'heslo', email: 'verze@example.com', heslo: 'VerzeHeslo3', hesloSpravce: HESLO_ADMIN }, cAdmin);
  test('B6: reset hesla správcem odhlásí dosavadní relaci dotyčného',
    (await get(ja, 'http://x/api/ja', c3)).status === 401);
  test('B6: po resetu jde přihlásit novým heslem', !!(await prihlas('verze@example.com', 'VerzeHeslo3')));
  test('B6: účty a cookie bez verze hesla spolu dál sedí (nasazení nikoho neodhlásí)',
    (await get(ja, 'http://x/api/ja', cAdmin)).status === 200);
}

console.log('\n===== AUDIT B7: HESLO HLAVNÍHO ÚČTU =====\n');
{
  const r = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo1' }, UCTY['Administrátor'].cookie);
  test('B7: vedlejší administrátor nemůže resetovat heslo hlavního účtu (403)', r.status === 403, 'vrátil ' + r.status);
  test('B7: hlavní účet se dál přihlásí svým heslem', !!(await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123')));
  test('B7: vedlejší administrátor dál resetuje hesla ostatním',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: 'terc@example.com', heslo: 'TercHeslo2', hesloSpravce: UCTY['Administrátor'].heslo },
      UCTY['Administrátor'].cookie)).status === 200);
  /* B77-zbytek (13. 10. 2026): reset na VLASTNÍ účet obešel 'mojeheslo' —
   * bez starého hesla a bez brzdy. Před opravou 200 (vedlejší i hlavní). */
  { const em2 = UCTY['Administrátor'].email;
    const r1 = await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: em2, heslo: 'PrevzateHeslo9' }, UCTY['Administrátor'].cookie);
    test('B77-zbytek: správce si reset na vlastní účet neudělá (403)', r1.status === 403, 'vrátil ' + r1.status);
    const cH = await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123');
    const r2 = await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo9' }, cH);
    test('B77-zbytek: ani hlavní účet si heslo nezmění bez starého (403)', r2.status === 403, 'vrátil ' + r2.status);
    test('B77-zbytek: hlavní účet se dál přihlásí původním heslem', !!(await prihlas(ADMIN_EMAIL, 'Docasne.Heslo.123')));
  }
  /* B77 (13. 10. 2026): reset hlavního účtu vedlejším správcem je 403 i se
   * správným vlastním heslem — B7 platí dál, heslo správce ho neobchází. */
  test('B77/B7: ani s vlastním heslem vedlejší správce hlavní účet neresetuje (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'heslo', email: ADMIN_EMAIL, heslo: 'PrevzateHeslo1', hesloSpravce: UCTY['Administrátor'].heslo },
      UCTY['Administrátor'].cookie)).status === 403);
  /* L28 (23. 8. 2026): profil a podpis hlavního účtu smí měnit jen on sám. */
  test('L28: vedlejší administrátor nezmění profil hlavního účtu (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'profil', email: ADMIN_EMAIL, jmeno: 'Podvrh' }, UCTY['Administrátor'].cookie)).status === 403);
  test('L28: vedlejší administrátor nenahraje podpis hlavního účtu (403)',
    (await post(uzivatele, 'http://x/api/uzivatele',
      { akce: 'podpis', email: ADMIN_EMAIL, obrazek: 'data:image/png;base64,iVBORw0KGgo=' }, UCTY['Administrátor'].cookie)).status === 403);
  test('L28: hlavní administrátor si vlastní profil změní',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'profil', jmeno: 'Jaroslav Vendl' }, cAdmin)).status === 200);
}

console.log('\n===== AUDIT B4: LIMIT NA ADRESU =====\n');
{
  const zAdresy = (email, heslo, ip) => prihlaseni(new Request('http://x/api/prihlaseni', {
    method: 'POST', headers: { 'x-nf-client-connection-ip': ip }, body: JSON.stringify({ email, heslo }) }));
  let posledni = 0;
  for (let i = 0; i < POKUSY_IP_MAX + 1; i++)
    posledni = (await zAdresy('nikdo' + i + '@example.com', 'spatne-heslo', '203.0.113.7')).status;
  test('B4: jedno heslo na ' + (POKUSY_IP_MAX + 1) + ' e-mailů z jedné adresy skončí 429', posledni === 429, posledni);
  test('B4: jiná adresa není dotčená',
    (await zAdresy('nikdo999@example.com', 'spatne-heslo', '203.0.113.8')).status === 401);
  /* Od B75 (25. 9. 2026) je limit ADRESY tvrdý: nad ním 429 bez ověření
   * hesla i majiteli — ten se přihlásí odjinud nebo za čtvrt hodiny. Zásada
   * #92 (správné heslo vždy projde) platí dál pro počítadlo E-MAILU, viz
   * oddíl brzdy níž a netlify/test_prihlaseni.mjs. */
  const spravne = await zAdresy(UCTY['Obchodník'].email, UCTY['Obchodník'].heslo, '203.0.113.7');
  test('B75: z adresy nad limitem se odmítne i správné heslo (429)', spravne.status === 429, spravne.status);
  test('B75: z jiné adresy se majitel přihlásí (limit adresy není zámek účtu)',
    (await zAdresy(UCTY['Obchodník'].email, UCTY['Obchodník'].heslo, '203.0.113.9')).status === 200);
}

console.log('\n===== AUDIT B8: OČISTA DÁVKY ANALYTIKY =====\n');
{
  const dnesKlic = 'den/' + new Date().toISOString().slice(0, 10);
  await post(analytikaFn, 'http://x/api/analytika', { akce: 'rezim', sber: true }, cAdmin);   // ať se dávka opravdu ukládá
  const sAn = await uloziste('analytika');
  const pred = (await sAn.cti(dnesKlic)) || {};
  const predCizi = ((pred.poUzivateli || {})['kolega@example.com'] || {}).chyby || 0;
  /* B35 (13. 10. 2026): klíč cas/ vzniká jen pro zakázku z rejstříku. Aby
   * kontrola TVARU (B8) byla dál vidět sama za sebe, rejstřík nese zakázku
   * PŘESNĚ s cizím číslem — číslo nabídky je volný text do 60 znaků
   * (CISLO_MAX), takže taková zakázka uložit jde. Od B151 (15. 10. 2026) se
   * poslané číslo s rejstříkem porovnává přesně; dřívější kotva přes jméno
   * souboru („x-fetch.json") tvarovou kontrolu přestala pokrývat (S10). */
  const sZak = await uloziste('zakazky');
  const rejPred = await sZak.cti('_rejstrik');
  await sZak.zapis('_rejstrik', { schema: 1, zakazky: ((rejPred && rejPred.zakazky) || []).concat([{ soubor: 'x-fetch.json', cislo: "x');fetch('/')" }]) });
  const r = await post(analytikaFn, 'http://x/api/analytika', { akce: 'udalosti',
    den: { pocty: { chyby: -500, zakazky: 'AAAA' }, zalozky: { ['x'.repeat(5000)]: 3 },
           kliky: { 'btn': 1e12 },
           poUzivateli: { 'kolega@example.com': { chyby: 500, zakazky: -200 } } },
    casy: { "x');fetch('/')": { ock: 10 }, '2026-OPR-CN-0001': { ock: -5, proj: 'zz' } } }, cObch);
  test('B8: dávka projde (ok:true)', r.status === 200);
  const po = await sAn.cti(dnesKlic);
  test('B8: poUzivateli od klienta se nepřičítá',
    (((po.poUzivateli || {})['kolega@example.com'] || {}).chyby || 0) === predCizi, JSON.stringify(po.poUzivateli));
  test('B8: záporné a nečíselné hodnoty se nepřičítají',
    typeof po.pocty.chyby === 'number' && po.pocty.chyby >= (pred.pocty ? pred.pocty.chyby : 0)
    && typeof po.pocty.zakazky === 'number');
  test('B8: klíč je oříznutý na rozumnou délku',
    Object.keys(po.zalozky).every(k => k.length <= ANALYTIKA_MAX_KLIC_ZNAKU), Object.keys(po.zalozky).map(k => k.length).join(','));
  const predKliky = Object.values(pred.kliky || {}).reduce((a, b) => a + b, 0);
  const poKliky = Object.values(po.kliky || {}).reduce((a, b) => a + b, 0);
  test('B8: hodnota má strop (1e12 kliknutí se přičte nejvýš jako ' + ANALYTIKA_MAX_HODNOTA + ')',
    poKliky - predKliky <= ANALYTIKA_MAX_HODNOTA && poKliky > predKliky, (poKliky - predKliky));
  const casKlice = await sAn.seznam('cas/');
  test('B8: klíč času zakázky s cizím tvarem se nezaloží',
    !casKlice.some(k => k.includes('fetch')), casKlice.join(','));
  if (rejPred) await sZak.zapis('_rejstrik', rejPred); else await sZak.smaz('_rejstrik');
}

console.log('\n===== ZVEŘEJNĚNÝ SLOVNÍK (#401, 12. 10. 2026) =====\n');
{
  /* Zadání J. V. 12. 10.: „slovník se má ukládat stejným způsobem jako
   * ceník". Server klientovi nevěří: roli bere z relace, tvar hesel
   * kontroluje sám (prototypové klíče, délky, řídicí znaky, počet), tělo
   * má strop. Surové tělo (postSurove) je tu proto, aby šel poslat klíč
   * `__proto__` doslova — JSON.stringify by ho z literálu nevyrobil. */
  const postSurove = (text, cookie) => slovnikFn(new Request('http://x/api/slovnik', {
    method: 'POST', headers: cookie ? { cookie } : {}, body: text }));
  const zverejni = async (telo, c) => { const r = await post(slovnikFn, 'http://x/api/slovnik', telo, c || cAdmin);
    return { status: r.status, ...(await r.json()) }; };
  const cVed = UCTY['Vedoucí'].cookie;

  const g0 = await get(slovnikFn, 'http://x/api/slovnik');
  test('#401: nepřihlášený GET → 401', g0.status === 401, g0.status);
  const H1 = { 'Odlišné heslo #401': ['Different entry', 'Anderer Eintrag', 'Entrée différente'] };
  const o1 = await zverejni({ hesla: H1, poznamka: 'pokus obchodníka' }, cObch);
  test('#401: obchodník POST → 403', o1.status === 403, o1);
  const o2 = await zverejni({ hesla: H1, role: 'Administrátor' }, cVed);
  test('#401: vedoucí POST (i s rolí v těle) → 403', o2.status === 403, o2);

  const a1 = await zverejni({ hesla: H1, poznamka: 'tabulka J. V.', kdo: 'podvrh@example.com' });
  test('#401: administrátor zveřejní (200, verze)', a1.status === 200 && a1.ok === true && a1.verze >= 1, a1);
  const db1 = (await (await get(slovnikFn, 'http://x/api/slovnik', cObch)).json()).db;
  test('#401: obchodník čte platnou verzi s hesly', !!db1 && db1.platny.verze === a1.verze
    && JSON.stringify(db1.platny.hesla) === JSON.stringify(H1), db1);
  test('#401: autor je z relace, ne z těla', db1 && db1.platny.kdo === ADMIN_EMAIL, db1 && db1.platny.kdo);
  test('#401: poznamka se uloží', db1 && db1.platny.poznamka === 'tabulka J. V.');

  const a2 = await zverejni({ hesla: H1 });
  test('#401: totéž podruhé → 400 „neliší se"', a2.status === 400 && /neliší/.test(a2.chyba || ''), a2);
  const H2 = Object.assign({}, H1, { 'Druhé heslo #401': ['Second', 'Zweites', 'Deuxième'] });
  const a3 = await zverejni({ hesla: H2, poznamka: 'druhá' });
  test('#401: nová verze má o jedno vyšší číslo', a3.status === 200 && a3.verze === a1.verze + 1, a3);
  const db2 = (await (await get(slovnikFn, 'http://x/api/slovnik', cObch)).json()).db;
  test('#401: předchozí verze je v historii s datem konce platnosti',
    db2.historie.length >= 1 && db2.historie[0].verze === a1.verze && !!db2.historie[0].platnoDo, db2.historie);
  test('#401: GET vydá historii bez hesel', db2.historie.every(h => !('hesla' in h)), db2.historie);
  const ulozeno = await (await uloziste('program')).cti('slovnik');
  test('#401: úložiště drží v historii i hesla (pro zálohu)', !!ulozeno.historie[0].hesla);

  /* Validace — každá varianta 400 a nic se nezapíše. */
  const pred = JSON.stringify(await (await uloziste('program')).cti('slovnik'));
  const spatne = [
    ['klíč __proto__', '{"hesla":{"__proto__":["a","b","c"]}}'],
    ['klíč constructor', '{"hesla":{"constructor":["a","b","c"]}}'],
    ['klíč prototype', '{"hesla":{"prototype":["a","b","c"]}}'],
    ['prázdný klíč', '{"hesla":{"   ":["a","b","c"]}}'],
    ['klíč nad 1000 znaků', JSON.stringify({ hesla: { ['k'.repeat(1001)]: ['a', 'b', 'c'] } })],
    ['hodnota není pole', '{"hesla":{"Heslo":"text"}}'],
    ['pole o dvou prvcích', '{"hesla":{"Heslo":["a","b"]}}'],
    ['prvek není text', '{"hesla":{"Heslo":["a",2,"c"]}}'],
    ['překlad nad 2000 znaků', JSON.stringify({ hesla: { Heslo: ['x'.repeat(2001), '', ''] } })],
    ['řídicí znak v překladu', JSON.stringify({ hesla: { Heslo: ['a\u0001b', '', ''] } })],
    ['hesla jako pole', '{"hesla":[["Heslo",["a","b","c"]]]}'],
    ['hesla chybí', '{"poznamka":"bez hesel"}'],
    /* B160 (audit 25): název vlastnosti Object.prototype by v PREKLAD zastínil metodu. */
    ['B160: klíč hasOwnProperty', '{"hesla":{"hasOwnProperty":["a","b","c"]}}'],
    ['B160: klíč toString', '{"hesla":{"toString":["a","b","c"]}}'],
  ];
  for (const [jm, telo] of spatne) {
    const r = await postSurove(telo, cAdmin);
    test('#401: ' + jm + ' → 400', r.status === 400, r.status + ' ' + JSON.stringify(await r.json()));
  }
  const mnoho = {}; for (let i = 0; i <= 5000; i++) mnoho['heslo ' + i] = ['e', '', ''];
  const r5001 = await zverejni({ hesla: mnoho });
  test('#401: 5001 hesel → 400', r5001.status === 400 && /5000/.test(r5001.chyba || ''), r5001);
  const velke = await postSurove(JSON.stringify({ hesla: H1, poznamka: 'x'.repeat(1100 * 1024) }), cAdmin);
  test('#401: tělo nad strop 1 MB → 413', velke.status === 413, velke.status);
  const velkeHl = await slovnikFn(new Request('http://x/api/slovnik', { method: 'POST',
    headers: { cookie: cAdmin, 'content-length': String(2 * 1024 * 1024) }, body: '{}' }));
  test('#401: hlášená délka nad strop → 413 bez čtení těla', velkeHl.status === 413, velkeHl.status);
  test('#401: odmítnuté pokusy nic nezapsaly',
    JSON.stringify(await (await uloziste('program')).cti('slovnik')) === pred);
  test('#401: prototyp objektu zůstal nedotčený', ({}).hasOwnProperty('a') === false && Object.prototype.a === undefined);

  /* Historie má strop počtu (a velikosti) — záznam musí projít jednou dávkou obnovy. */
  for (let i = 0; i < 25; i++) await zverejni({ hesla: { ['Heslo historie ' + i]: ['v' + i, '', ''] } });
  const dbH = await (await uloziste('program')).cti('slovnik');
  test('#401: historie drží nejvýš 20 starších verzí', dbH.historie.length === 20, dbH.historie.length);

  /* ---- nálezy nezávislé revize #401 (12. 10. 2026) ---- */
  const predRev = JSON.stringify(await (await uloziste('program')).cti('slovnik'));
  for (const [jm, telo] of [
    ['N2: klíč „__proto__:" (po normalizaci __proto__)', '{"hesla":{"__proto__:":["a","b","c"]}}'],
    ['N2: klíč „__proto__."', '{"hesla":{"__proto__.":["a","b","c"]}}'],
    ['N3: U+FFFE v překladu', JSON.stringify({ hesla: { Heslo: ['a\uFFFEb', '', ''] } })],
    ['N3: U+FFFF v hesle', JSON.stringify({ hesla: { ['Heslo\uFFFF']: ['a', '', ''] } })],
    ['N4: prázdný přepis zabudovaného hesla', JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['', '', ''] } })],
    ['N4: vymazaný jeden jazyk zabudovaného hesla', JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', '', 'FINITION'] } })],
  ]) {
    const r = await postSurove(telo, cAdmin);
    const o = await r.json();
    test('rev #401 ' + jm + ' → 400', r.status === 400 && o.ok === false, r.status + ' ' + JSON.stringify(o));
  }
  const r4 = await postSurove(JSON.stringify({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', '', 'FINITION'] } }), cAdmin);
  test('rev #401 N4: odmítnutí vysvětluje, že vymazat zabudovaný překlad nejde', /vymazat/.test((await r4.json()).chyba || ''));
  test('rev #401: odmítnuté pokusy revize nic nezapsaly', JSON.stringify(await (await uloziste('program')).cti('slovnik')) === predRev);
  const r4ok = await zverejni({ hesla: { 'POVRCHOVÁ ÚPRAVA KONSTRUKCE': ['STEEL', 'STAHL', 'ACIER'], 'Heslo mimo kód #401': ['', '', ''] } });
  test('rev #401 N4: změna znění zabudovaného hesla i prázdné heslo mimo kód projdou (200)', r4ok.status === 200, r4ok);
  /* N6: bez content-length se strop měří v bajtech — 600 000 × „č" = 1,2 MB, ale jen 0,6 M znaků */
  const rB = await postSurove(JSON.stringify({ hesla: { Heslo: ['a', '', ''] }, poznamka: 'č'.repeat(600000) }), cAdmin);
  test('rev #401 N6: tělo pod stropem ve znacích, nad ním v bajtech → 413', rB.status === 413, rB.status);
}

/* Revize #401 N1: razítko slovníku v zámku odeslané nabídky drží server
 * jako kdo/popis/šablonu (B62) — podvržené razítko se nahradí uloženým. */
{
  const rz = zakazkaCislo('2026 - OPR - CN - 0987');
  zamkniJakoAplikace(rz, rz.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Matice práv',
    popis: 'Cenová nabídka OCK (Word)', slovnik: { verze: 3, otisk: '0123abcd' } });
  const u0 = await post(zakazky, 'http://x/api/zakazky', { zakazka: rz }, cObch);
  const ul0 = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0987.json') || 'null');
  test('rev #401 N1: zámek s razítkem slovníku se uloží (200) a razítko nese',
    u0.status === 200 && !!ul0 && ul0.varianty[0].zamek.slovnik && ul0.varianty[0].zamek.slovnik.otisk === '0123abcd', u0.status);
  const podvrh = JSON.parse(JSON.stringify(ul0));
  podvrh.varianty[0].zamek.slovnik = { verze: 9, otisk: 'ffffffff' };
  podvrh.varianty[0].zamek.tisky[0].slovnik = { verze: 9, otisk: 'ffffffff' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  const zu = JSON.parse(pamet.get('zakazky/z/2026-OPR-CN-0987.json')).varianty[0].zamek;
  test('rev #401 N1: podvržené razítko slovníku zámku server nahradí uloženým',
    zu.slovnik.otisk === '0123abcd' && zu.tisky[0].slovnik.otisk === '0123abcd', JSON.stringify([zu.slovnik, zu.tisky[0].slovnik]));
}

console.log('\n===== AUDIT B9: ÚPLNOST ZÁLOHY =====\n');
{
  await post(zobrazeni, 'http://x/api/zobrazeni', { hesloSpravce: 'Docasne.Heslo.123', matice: {} }, cAdmin);
  await post(popisy, 'http://x/api/popisy', { texty: { 'Sklo VSG': 'Věta do zálohy.' } }, cAdmin);
  await post(zakazniciFn, 'http://x/api/zakaznici', { zakaznik: { nazev: 'Záloha s.r.o.', ico: '12345678' } }, cObch);
  await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'podpis', email: UCTY['Obchodník'].email, obrazek: 'data:image/png;base64,iVBORw0KGgo=' }, cObch);
  const z = (await (await get(zaloha, 'http://x/api/zaloha', cAdmin)).json()).zaloha;
  test('B9: záloha nese matici zobrazení', 'zobrazeni' in z);
  /* Nový klíč v úložišti `program` (22. 9. 2026). Přesně kvůli tomuhle B9
   * vzniklo: co záloha nenese, to obnova tiše smaže. */
  test('B9: záloha nese dodatkové texty položek',
    !!z.popisy && z.popisy.texty && z.popisy.texty['Sklo VSG'] === 'Věta do zálohy.',
    JSON.stringify(z.popisy));
  /* #401 (12. 10. 2026): zveřejněný slovník leží v `program/slovnik` —
   * poučení z B9 a B104: co záloha nenese, obnova tiše smaže. */
  test('#401: záloha nese zveřejněný slovník i s historií',
    !!z.slovnik && !!z.slovnik.platny && z.slovnik.platny.verze >= 1 && Array.isArray(z.slovnik.historie)
    && !!z.slovnik.platny.hesla, JSON.stringify(z.slovnik && z.slovnik.platny && z.slovnik.platny.verze));
  test('B9: záloha nese kartotéku zákazníků', !!z.zakaznici && Object.keys(z.zakaznici).length >= 1, JSON.stringify(Object.keys(z.zakaznici || {})));
  test('B9: záloha nese podpisy', !!z.podpisy && Object.keys(z.podpisy).length >= 1);
  test('B9: záloha pořád nenese otisky hesel', !JSON.stringify(z.uzivatele).includes('heslo'));
  const { porizOtisk } = await import('./lib/zalohovani.mjs');
  const o = await porizOtisk('test', 'test');
  const otisk = await (await import('./lib/zalohovani.mjs')).ctiOtisk(await uloziste('zalohy'), o.den);
  test('B9: noční otisk nese zákazníky, podpisy i zobrazení',
    !!otisk.zakaznici && !!otisk.podpisy && 'zobrazeni' in otisk);
  test('B9: a taky dodatkové texty', 'popisy' in otisk && !!otisk.popisy);
  test('#401: noční otisk nese zveřejněný slovník', !!otisk.slovnik && !!otisk.slovnik.platny);
}

console.log('\n===== DODATKOVÉ TEXTY SE NEZTRÁCEJÍ (25. 9. 2026) =====\n');
{
  /* Hlášení J. V.: „z aplikace se mi v čase ztrácí dodatkové texty". Do
   * 25. 9. POST přepsal celou mapu tím, co poslal prohlížeč — druhá karta se
   * starší mapou smazala texty zapsané jinde. */
  const cti = async () => (await (await get(popisy, 'http://x/api/popisy', cObch)).json()).popisy;
  await post(popisy, 'http://x/api/popisy', { klic: 'Text A', text: 'První okno.' }, cAdmin);
  await post(popisy, 'http://x/api/popisy', { klic: 'Text B', text: 'Druhé okno.' }, cAdmin);
  let p = await cti();
  test('zápis po jednom textu: druhé okno nesmaže text prvního',
    p.texty['Text A'] === 'První okno.' && p.texty['Text B'] === 'Druhé okno.', p.texty);
  test('a nesmaže ani starší texty (B9)', p.texty['Sklo VSG'] === 'Věta do zálohy.', p.texty);

  /* Starší prohlížeč (stránka otevřená před nasazením) posílá celou mapu bez
   * razítka — ta smí jen doplnit a změnit, ne mazat. */
  await post(popisy, 'http://x/api/popisy', { texty: { 'Text A': 'Opraveno starým oknem.' } }, cAdmin);
  p = await cti();
  test('celá mapa bez razítka nic nesmaže', p.texty['Text B'] === 'Druhé okno.'
    && p.texty['Sklo VSG'] === 'Věta do zálohy.' && p.texty['Text A'] === 'Opraveno starým oknem.', p.texty);

  const r409 = await post(popisy, 'http://x/api/popisy', { texty: {}, ocekavaneKdy: '2000-01-01T00:00:00Z' }, cAdmin);
  test('celá mapa se zastaralým razítkem → 409, nic se nepřepíše', r409.status === 409, r409.status);
  p = await cti();
  test('po 409 texty zůstaly', Object.keys(p.texty).length >= 3, p.texty);

  await post(popisy, 'http://x/api/popisy', { klic: 'Text B', text: '' }, cAdmin);
  p = await cti();
  test('prázdný text po jednom klíč smaže (a jen ten)',
    !('Text B' in p.texty) && p.texty['Text A'] === 'Opraveno starým oknem.', p.texty);

  const hist = await (await uloziste('program')).cti('popisy_historie');
  test('předchozí stavy se drží v historii (dohledání bez zálohy)',
    Array.isArray(hist) && hist.length >= 3 && hist.some(h => h.texty && h.texty['Text B'] === 'Druhé okno.'),
    hist && hist.length);

  const ro = await post(popisy, 'http://x/api/popisy', { klic: 'Text A', text: 'obchodník' }, cObch);
  test('obchodník text po jednom neuloží (403)', ro.status === 403, ro.status);

  /* Záchrana: text zapsaný v zakázce, který společná mapa nemá. */
  const zz = zakazkaCislo('2026 - OPR - CN - 0990');
  zz.varianty[0].data.cenik.popisy = { 'Ztracený text': 'Leží jen v zakázce.', 'Text A': 'Opraveno starým oknem.' };
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zz }, cObch);
  const sb = await get(popisy, 'http://x/api/popisy?sber=1', cAdmin);
  const nalez = (await sb.json()).nalez || {};
  test('hledání v zakázkách najde text, který číselník nemá',
    Array.isArray(nalez['Ztracený text']) && nalez['Ztracený text'][0].text === 'Leží jen v zakázce.'
    && /0990/.test(nalez['Ztracený text'][0].cislo), nalez['Ztracený text']);
  test('a nehlásí text, který číselník má stejný', !nalez['Text A'], nalez['Text A']);
  const sbO = await get(popisy, 'http://x/api/popisy?sber=1', cObch);
  test('hledání v zakázkách jen pro administrátora (403)', sbO.status === 403, sbO.status);

  /* D6 (19. 11. 2026): obchodník text „navrhne do číselníku" (varianta
   * nese `popisyNavrhy`); zakázka se jím uloží beze změny pravidel a sběr
   * návrh označí a řadí napřed. Změněný text už návrhem není. */
  const zn = zakazkaCislo('2026 - OPR - CN - 0661');
  zn.varianty[0].data.cenik.popisy = { 'Ztracený text': 'Návrh obchodníka.', 'Jiný text': 'Jen v zakázce.' };
  zn.varianty[0].popisyNavrhy = { 'Ztracený text': 'Návrh obchodníka.', 'Jiný text': 'Starší znění.' };
  const uzn = await post(zakazky, 'http://x/api/zakazky', { zakazka: zn }, cObch);
  test('D6: obchodník uloží zakázku s návrhem textu', uzn.status === 200, uzn.status);
  const nz = (await (await get(popisy, 'http://x/api/popisy?sber=1', cAdmin)).json()).nalez || {};
  const zt = nz['Ztracený text'] || [];
  test('D6: sběr označí návrh obchodníka a řadí ho napřed',
    zt.length === 2 && zt[0].text === 'Návrh obchodníka.' && zt[0].navrh === true && !zt[1].navrh, zt);
  /* Návrh starší než jiný text téže položky jde pořád napřed (mutace
   * „návrhy nejdou napřed" — bez toho by řazení dalo nejnovější). */
  const zs = zakazkaCislo('2026 - OPR - CN - 0662');
  zs.varianty[0].data.cenik.popisy = { 'Starý návrh': 'Navrženo dávno.' };
  zs.varianty[0].popisyNavrhy = { 'Starý návrh': 'Navrženo dávno.' };
  zs.varianty[0].upraveno = '2026-01-01T00:00:00.000Z';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zs }, cObch);
  const zs2 = zakazkaCislo('2026 - OPR - CN - 0663');
  zs2.varianty[0].data.cenik.popisy = { 'Starý návrh': 'Novější text bez návrhu.' };
  zs2.varianty[0].upraveno = '2099-01-01T00:00:00.000Z';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zs2 }, cObch);
  const ns = ((await (await get(popisy, 'http://x/api/popisy?sber=1', cAdmin)).json()).nalez || {})['Starý návrh'] || [];
  test('D6: starší návrh jde napřed před novějším textem bez návrhu',
    ns.length === 2 && ns[0].navrh === true && ns[0].text === 'Navrženo dávno.' && ns[1].kdy > ns[0].kdy, ns);
  test('D6: text, který se od návrhu změnil, návrhem není',
    Array.isArray(nz['Jiný text']) && nz['Jiný text'][0].navrh === undefined, nz['Jiný text']);
}

console.log('\n===== AUDIT B13: RAZÍTKA PŘI ZALOŽENÍ =====\n');
{
  const cizi = zakazkaCislo('2026 - OPR - CN - 0970');
  cizi.autor = UCTY['Vedoucí'].email;
  await post(zakazky, 'http://x/api/zakazky', { zakazka: cizi }, cObch);
  const ul = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0970.json', cAdmin)).json()).zakazka;
  test('B13: obchodník nemůže založit zakázku „za" vedoucího — autor je z relace',
    ul.autor === UCTY['Obchodník'].email, ul.autor);
  const obnova = zakazkaCislo('2026 - OPR - CN - 0971');
  obnova.autor = UCTY['Vedoucí'].email;
  await post(zakazky, 'http://x/api/zakazky', { zakazka: obnova }, cAdmin);
  const ul2 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0971.json', cAdmin)).json()).zakazka;
  test('B13: administrátor smí při obnově ponechat cizího autora', ul2.autor === UCTY['Vedoucí'].email, ul2.autor);
  const zam2 = zakazkaCislo('2026 - OPR - CN - 0972');
  zamkniJakoAplikace(zam2, zam2.varianty[0], { typ: 'nabidka', kdy: new Date().toISOString(), kdo: 'Podvržený Odesílatel' });
  await post(zakazky, 'http://x/api/zakazky', { zakazka: zam2 }, cObch);
  const ul3 = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0972.json', cAdmin)).json()).zakazka;
  test('B13: razítko nového zámku píše server z relace',
    ul3.varianty[0].zamek.kdo !== 'Podvržený Odesílatel' && ul3.varianty[0].zamek.kdo.includes(UCTY['Obchodník'].email),
    ul3.varianty[0].zamek.kdo);
  test('B13: existující zámek se při dalším uložení nepřepisuje',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: ul3 }, cAdmin)).status === 200
    && (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0972.json', cAdmin)).json())
         .zakazka.varianty[0].zamek.kdo === ul3.varianty[0].zamek.kdo);
}

/* ============================================================
 * BEZPEČNOSTNÍ AUDIT 22. 8. 2026 — 3. dávka: B10, B14, B15, B16, B17
 * ============================================================ */

console.log('\n===== AUDIT B10: RAZÍTKO VERZE =====\n');
{
  const z = zakazkaCislo('2026 - OPR - CN - 0980');
  const prvni = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z, ocekavaneRazitko: '' }, cObch)).json();
  test('B10: nová zakázka s prázdným razítkem projde', prvni.ok === true && !!prvni.razitko, JSON.stringify(prvni));
  const cizi = zakazkaCislo('2026 - OPR - CN - 0980');
  const kol = await post(zakazky, 'http://x/api/zakazky', { zakazka: cizi, ocekavaneRazitko: '' }, UCTY['Vedoucí'].cookie);
  test('B10: stejné číslo bez razítka (cizí zakázka) → 409 s příznakem kolize',
    kol.status === 409 && (await kol.clone().json()).kolize === true, kol.status);
  const nactena = (await (await get(zakazky, 'http://x/api/zakazky?soubor=2026-OPR-CN-0980.json', cObch)).json()).zakazka;
  const ok2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko }, cObch)).json();
  test('B10: uložení se správným razítkem projde a vrátí nové', ok2.ok === true && ok2.razitko !== prvni.razitko);
  const stare = await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko }, cObch);
  test('B10: uložení se zastaralým razítkem (kolega mezitím uložil) → 409', stare.status === 409);
  test('B10: vědomé přepsání (prepsat:true) projde',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena, ocekavaneRazitko: prvni.razitko, prepsat: true }, cObch)).status === 200);
  test('B10: starší klient bez pole ocekavaneRazitko se nezastaví',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: nactena }, cObch)).status === 200);
}
{
  /* P7 (K16-N87, 25. 9. 2026): kolize verzí jmenuje, KDO zakázku mezitím
   * uložil — jménem z účtu, ne e-mailem. Týž účet (jiné okno, jiná
   * záložka) se pozná zvlášť. */
  const cVed = UCTY['Vedoucí'].cookie;
  const nova = await (await post(zakazky, 'http://x/api/zakazky',
    { zakazka: zakazkaCislo('2026 - OPR - CN - 0981'), ocekavaneRazitko: '' }, cObch)).json();
  const soubor = 'http://x/api/zakazky?soubor=2026-OPR-CN-0981.json';
  const zVed = (await (await get(zakazky, soubor, cVed)).json()).zakazka;
  zVed.nazevAkce = 'Změna od vedoucího';
  const ulozVed = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: zVed, ocekavaneRazitko: nova.razitko }, cVed)).json();
  test('K16-N87: příprava — vedoucí uložil novější verzi', ulozVed.ok === true, JSON.stringify(ulozVed));
  const zObch = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  test('K16-N87: server si ke „kdo naposledy uložil" píše jméno z relace',
    zObch.upravilJmeno === 'Matice Vedoucí', zObch.upravilJmeno);
  const kol = await post(zakazky, 'http://x/api/zakazky', { zakazka: zObch, ocekavaneRazitko: nova.razitko }, cObch);
  const k = await kol.json();
  test('K16-N87: kolize jmenuje kolegu jménem, e-mail nese zvlášť',
    kol.status === 409 && k.kdo === 'Matice Vedoucí' && k.kdoEmail === UCTY['Vedoucí'].email && k.kdoVy === false, JSON.stringify(k));
  test('K16-N87: a hláška serveru mluví jménem, ne e-mailem',
    /Matice Vedoucí/.test(k.chyba) && !/@/.test(k.chyba), k.chyba);
  /* Týž účet ve dvou oknech. */
  const ted = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  const okno1 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cObch)).json();
  const k2 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cObch)).json();
  test('K16-N87: kolize s vlastním jiným oknem se pozná (kdoVy)',
    okno1.ok === true && k2.kolize === true && k2.kdoVy === true && k2.kdo === 'Matice Obchodník', JSON.stringify(k2));
  /* Starší zakázka bez `upravilJmeno` (uložená před opravou): jméno se dohledá
   * v účtech. Simulace: jméno z uložené verze se smaže přímo v úložišti. */
  const s = await uloziste('zakazky');
  const surova = await s.cti('z/2026-OPR-CN-0981.json');
  delete surova.upravilJmeno; await s.zapis('z/2026-OPR-CN-0981.json', surova);
  const k3 = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: ted, ocekavaneRazitko: ulozVed.razitko }, cVed)).json();
  test('K16-N87: u starší zakázky bez jména se jméno dohledá v účtech',
    k3.kolize === true && k3.kdo === 'Matice Obchodník' && k3.kdoVy === false, JSON.stringify(k3));
  /* Jméno do razítka píše server z relace — klient ho nepodvrhne. */
  const podvrh = (await (await get(zakazky, soubor, cObch)).json()).zakazka;
  podvrh.upravilJmeno = 'Podvržené Jméno';
  await post(zakazky, 'http://x/api/zakazky', { zakazka: podvrh }, cObch);
  test('K16-N87: jméno „kdo naposledy uložil" nejde podvrhnout z klienta',
    (await (await get(zakazky, soubor, cObch)).json()).zakazka.upravilJmeno === 'Matice Obchodník');
  /* Stejné číslo, cizí zakázka (bez razítka): autor jménem. */
  const cizi = await (await post(zakazky, 'http://x/api/zakazky',
    { zakazka: zakazkaCislo('2026 - OPR - CN - 0981'), ocekavaneRazitko: '' }, cVed)).json();
  test('K16-N87: „stejné číslo už používá…" jmenuje autora jménem',
    cizi.kolize === true && /Matice Obchodník/.test(cizi.chyba) && !/@/.test(cizi.chyba), cizi.chyba);
}

console.log('\n===== AUDIT B14: VELIKOST ZAKÁZKY =====\n');
{
  const obr = zakazkaCislo('2026 - OPR - CN - 0981');
  obr.prilohy = [{ id: 'pr1', nazev: 'a', data: 'A'.repeat(4 * 1024 * 1024 + 10) }];
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: obr }, cObch);
  test('B14: zakázka nad 4 MB se odmítne (413)', r.status === 413, r.status);
  /* K4-N18 (O9): hláška řekne, z čeho se velikost skládá, a poradí podle
   * největší části. Pojistka: před opravou jen „Zmenšete přílohy." (2 FAIL). */
  const rj = await r.json();
  test('K4-N18: přílohy přes strop → rozpis velikosti a rada zmenšit přílohy',
    /přílohy a fotky \d+ kB/.test(rj.chyba) && /strop 4096 kB/.test(rj.chyba) && /Zmenšete nebo odeberte přílohy/.test(rj.chyba), rj.chyba);
  const zamc = zakazkaCislo('2026 - OPR - CN - 0982');
  const v0 = zamc.varianty[0];
  zamc.varianty = Array.from({ length: 9 }, (_, i) => { const v = JSON.parse(JSON.stringify(v0)); v.id = 'v' + i;
    v.zamek = { zamceno: true, kdy: '2026-10-20T10:00:00Z', vysledek: { text: 'B'.repeat(200 * 1024) } };
    v.data.kryci = Object.assign({}, v.data.kryci, { zmrazenoPodminky: { vety: { text: 'P'.repeat(300 * 1024) } } }); return v; });
  const r2 = await post(zakazky, 'http://x/api/zakazky', { zakazka: zamc }, cObch);
  const r2j = await r2.json();
  test('K4-N18: mnoho zamčených variant se snímky podmínek → 413 s počtem odeslaných variant a radou založit novou zakázku',
    r2.status === 413 && /zmrazené údaje 9 odeslaných variant \d+ kB/.test(r2j.chyba) && /novou zakázku/.test(r2j.chyba)
    && !/Zmenšete nebo odeberte přílohy/.test(r2j.chyba), [r2.status, r2j.chyba]);
  const hl = await zakazky(new Request('http://x/api/zakazky', { method: 'POST', headers: { cookie: cObch, 'content-length': String(9 * 1024 * 1024) }, body: '{}' }));
  test('K4-N18: hlášená délka nad dvojnásobek stropu → 413 bez čtení těla', hl.status === 413 && /strop 4096 kB/.test((await hl.json()).chyba));
  const dlouhe = zakazkaCislo('2026 - OPR - CN - ' + '9'.repeat(70));
  test('B14: číslo nabídky nad 60 znaků se odmítne (400)',
    (await post(zakazky, 'http://x/api/zakazky', { zakazka: dlouhe }, cObch)).status === 400);
}

console.log('\n===== AUDIT L27: NEPLATNÝ STAV PIPEDRIVE =====\n');
{
  /* Od B80 čte seznam jen role s právem crm.pipedrive; administrátor ho má
   * vždy, ať výsledek nezávisí na matici, kterou sada jinde mění. */
  const spatny = await get(pdDealy, 'http://x/api/pd/dealy?stav=cokoli', cAdmin);
  test('L27: neplatný stav vrátí 400 (i bez napojení na Pipedrive)', spatny.status === 400, spatny.status);
  const platny = await get(pdDealy, 'http://x/api/pd/dealy?stav=won', cAdmin);
  test('L27: platný stav projde (bez napojení nastaveno:false)', platny.status === 200, platny.status);
}

console.log('\n===== AUDIT L29: AUTOR KARTY ZÁKAZNÍKA =====\n');
{
  await post(zakazniciFn, 'http://x/api/zakaznici',
    { zakaznik: { nazev: 'L29 s.r.o.', ico: '27074358', autor: 'kolega@example.com' } }, cObch);
  const list = await (await get(zakazniciFn, 'http://x/api/zakaznici', cAdmin)).json();
  const k = (list.zakaznici || []).find(z => z.ico === '27074358');
  test('L29: autor nové karty je z relace, ne z těla požadavku',
    !!k && k.autor === UCTY['Obchodník'].email, k && k.autor);
  /* B234 (dávka BZ, J. V. 21. 11. 2026): cizí kartu mění jen autor a administrátor;
   * jiná role (i Vedoucí) ji nepřepíše — úprava se uloží jako návrh změny. */
  const klic = '27074358';
  const zmen = async (c, ucet) => (await post(zakazniciFn, 'http://x/api/zakaznici',
    { zakaznik: Object.assign({}, k, { ucet }) }, c)).json();
  const cti = async () => (await (await get(zakazniciFn, 'http://x/api/zakaznici?klic=' + klic, cAdmin)).json()).zakaznik;
  const rv = await zmen(UCTY['Vedoucí'].cookie, '1-VEDOUCI/0100');
  test('B234: Vedoucí cizí kartu nepřepíše — návrh změny', rv.ok && rv.navrh === true && (await cti()).ucet !== '1-VEDOUCI/0100', JSON.stringify(rv).slice(0, 160));
  const ro = await zmen(UCTY['Obchodník'].cookie, '2-AUTOR/0100');
  test('B234: autor (Obchodník) svou kartu změní', ro.ok && !ro.navrh && (await cti()).ucet === '2-AUTOR/0100', JSON.stringify(ro).slice(0, 160));
  const ra = await zmen(cAdmin, '3-SPRAVCE/0100');
  test('B234: Administrátor cizí kartu změní', ra.ok && !ra.navrh && (await cti()).ucet === '3-SPRAVCE/0100', JSON.stringify(ra).slice(0, 160));
  const nv = (await cti()).navrhy || [];
  const rp = await (await post(zakazniciFn, 'http://x/api/zakaznici', { akce: 'navrhPrijmout', klic, id: (nv[0] || {}).id }, UCTY['Vedoucí'].cookie)).json();
  test('B234: návrh nepřevezme ten, kdo kartu nesmí měnit', rp.ok === false, JSON.stringify(rp));
}

console.log('\n===== AUDIT B77: CITLIVÉ AKCE SPRÁVCE S VLASTNÍM HESLEM =====\n');
/* Rozhodnutí J. V. 13. 10. 2026 („Ano"). Kdo má cookie správce, nesmí bez
 * jeho hesla založit správce, povýšit účet na správce ani resetovat cizí
 * heslo. Brzda je táž jako u 'mojeheslo' (#92: správné heslo projde vždy).
 * Před opravou: všechny „bez hesla" a „špatné heslo" řádky vracely 200. */
{
  const EM = 'b77.spravce@example.com', HS = 'B77Spravce.Heslo1';
  const zal = await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'zaloz', email: EM, jmeno: 'B77 správce', role: 'Administrátor', heslo: HS, hesloSpravce: HESLO_ADMIN }, cAdmin);
  test('B77: správce se založí s heslem zakládajícího (200)', zal.status === 200, zal.status);
  const cS = await prihlas(EM, HS);
  const akce = (telo) => post(uzivatele, 'http://x/api/uzivatele', telo, cS);
  const ucty = globalThis.__TEST_ULOZISTE('uzivatele');

  /* (a) založení účtu s rolí Administrátor */
  const aBez = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123' });
  const aBezT = await aBez.json();
  test('B77 (a): založení správce bez hesla správce → 401 s kódem hesloSpravce',
    aBez.status === 401 && aBezT.kod === 'hesloSpravce', aBez.status + ' ' + JSON.stringify(aBezT));
  const aSpatne = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (a): se špatným heslem → 401', aSpatne.status === 401, aSpatne.status);
  test('B77 (a): účet po odmítnutí nevznikl', !(await ucty.cti('b77.novy@example.com')));
  test('B77 (a): odmítnutí heslem správce neodhlásí (relace platí)', (await get(ja, 'http://x/api/ja', cS)).status === 200);
  const aOk = await akce({ akce: 'zaloz', email: 'b77.novy@example.com', jmeno: 'x', role: 'Administrátor', heslo: 'NovyHeslo123', hesloSpravce: HS });
  test('B77 (a): se správným heslem → 200 a účet je správce', aOk.status === 200
    && ((await ucty.cti('b77.novy@example.com')) || {}).role === 'Administrátor', aOk.status);
  const aObch = await akce({ akce: 'zaloz', email: 'b77.obch@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'NovyHeslo123' });
  test('B77 (a): obchodníka správce založí i bez hesla (200)', aObch.status === 200, aObch.status);

  /* (b) změna role na Administrátora */
  const bBez = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor' });
  test('B77 (b): povýšení na správce bez hesla → 401', bBez.status === 401, bBez.status);
  const bSpatne = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (b): se špatným heslem → 401 a role zůstala', bSpatne.status === 401
    && ((await ucty.cti('b77.obch@example.com')) || {}).role === 'Obchodník', bSpatne.status);
  const bVed = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Vedoucí' });
  test('B77 (b): role pod správcem jde bez hesla (200)', bVed.status === 200, bVed.status);
  const bOk = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor', hesloSpravce: HS });
  test('B77 (b): se správným heslem → 200 a účet je správce', bOk.status === 200
    && ((await ucty.cti('b77.obch@example.com')) || {}).role === 'Administrátor', bOk.status);
  const bZnovu = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Administrátor' });
  test('B77 (b): správce zůstává správcem i bez hesla (nic se nezvyšuje, 200)', bZnovu.status === 200, bZnovu.status);
  /* Od SEC-I7 (#517, J. V. 26. 10. 2026) chce snížení role SPRÁVCE heslo. */
  const bDoluBez = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Obchodník' });
  test('SEC-I7: snížení role jiného správce bez hesla → 401', bDoluBez.status === 401, bDoluBez.status);
  const bDolu = await akce({ akce: 'role', email: 'b77.obch@example.com', role: 'Obchodník', hesloSpravce: HS });
  test('B77 (b): snížení role s heslem správce projde (200)', bDolu.status === 200, bDolu.status);

  /* (c) reset cizího hesla */
  const cBez = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7' });
  test('B77 (c): reset cizího hesla bez hesla správce → 401', cBez.status === 401, cBez.status);
  const cSpatne = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7', hesloSpravce: 'Urcite.Spatne1' });
  test('B77 (c): se špatným heslem → 401', cSpatne.status === 401, cSpatne.status);
  test('B77 (c): heslo kolegy se nezměnilo', (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'b77.obch@example.com', heslo: 'NovyHeslo123' })).status === 200);
  const cOk = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7', hesloSpravce: HS });
  test('B77 (c): se správným heslem → 200 a nové heslo platí', cOk.status === 200
    && (await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'b77.obch@example.com', heslo: 'PrevzateHeslo7' })).status === 200, cOk.status);
  /* reset JINÉHO správce — přesně ten případ ze zadání */
  const cSpr = await akce({ akce: 'heslo', email: 'b77.novy@example.com', heslo: 'PrevzateHeslo8' });
  test('B77 (c): reset jiného správce bez hesla → 401', cSpr.status === 401, cSpr.status);

  /* Brzda (#92): POKUSY_MAX špatných → 401, další → 429; správné projde
   * i nad limitem a počítadlo vynuluje. */
  await pokusyReset(EM);
  const stavyB = [];
  for (let i = 0; i < POKUSY_MAX; i++)
    stavyB.push((await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.' + i })).status);
  test('B77 brzda: prvních ' + POKUSY_MAX + ' špatných hesel → 401', stavyB.every(x => x === 401), stavyB.join(','));
  const nad = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.nad' });
  test('B77 brzda: nad limitem → 429', nad.status === 429, nad.status);
  const nadOk = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: HS });
  test('B77 brzda: správné heslo projde i nad limitem (#92)', nadOk.status === 200, nadOk.status);
  const poUspechu = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.po' });
  test('B77 brzda: úspěch počítadlo vynuluje (další špatné je zase 401)', poUspechu.status === 401, poUspechu.status);
  /* Chybějící pole se nepočítá jako pokus — nic se nehádá. */
  await pokusyReset(EM);
  for (let i = 0; i <= POKUSY_MAX + 1; i++) await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9' });
  const poBez = await akce({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: 'Spatne.x' });
  test('B77 brzda: požadavky bez pole hesla limit nevyčerpají', poBez.status === 401, poBez.status);
  await pokusyReset(EM);
  /* Limit ADRESY (B75) jako u 'mojeheslo': z adresy, odkud přišlo přes
   * POKUSY_IP_MAX špatných hesel, se 429 vrací hned — i správnému heslu
   * (není to zámek účtu, majitel to zkusí odjinud). */
  const zIp = (heslo) => uzivatele(new Request('http://x/api/uzivatele', { method: 'POST',
    headers: { cookie: cS, 'x-nf-client-connection-ip': '198.51.100.77' },
    body: JSON.stringify({ akce: 'heslo', email: 'b77.obch@example.com', heslo: 'PrevzateHeslo9', hesloSpravce: heslo }) }));
  for (let i = 0; i < POKUSY_IP_MAX; i++) { await zIp('Spatne.ip' + i); await pokusyReset(EM); }
  const ipNad = await zIp(HS);
  test('B77 brzda: nad limitem adresy → 429 i se správným heslem', ipNad.status === 429, ipNad.status);
  await pokusyReset(EM);
  await (await uloziste('pokusy')).zapis('ip:198.51.100.77', { n: 0, posledni: 0 });
}

console.log('\n===== AUDIT B15: SEBEUZAMČENÍ A ARCHIV =====\n');
{
  const cA = UCTY['Administrátor'].cookie, eA = UCTY['Administrátor'].email;
  test('B15: správce si nesníží vlastní roli',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'role', email: eA, role: 'Obchodník' }, cA)).status === 400);
  test('B15: správce si nevypne vlastní účet',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: eA, aktivni: false }, cA)).status === 400);
  /* B74 (hloubkový test 24. 9. 2026): pojistky hlídaly `=== false`, zápis
   * bral `!!aktivni` — nula nebo prázdný řetězec účet vypnuly. */
  for (const hod of [0, '', null, 'false']) {
    test('B74: aktivni=' + JSON.stringify(hod) + ' vlastního účtu → 400',
      (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: eA, aktivni: hod }, cA)).status === 400);
    test('B74: aktivni=' + JSON.stringify(hod) + ' hlavního účtu → 400',
      (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: hod }, cA)).status === 400);
  }
  test('B74: archiv=1 → 400 (jen true/false)',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'terc@example.com', archiv: 1 }, cAdmin)).status === 400);
  test('B74: hlavní účet se po pokusech pořád přihlásí', (await get(ja, 'http://x/api/ja', cAdmin)).status === 200);
  test('B15: správce je po obou pokusech pořád správce', (await get(ja, 'http://x/api/ja', cA)).status === 200);
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'archiv@example.com', jmeno: 'Archiv', role: 'Obchodník', heslo: 'ArchivHeslo1' }, cAdmin);
  await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: 'archiv@example.com', archiv: true }, cAdmin);
  test('B15: archivovaný účet nejde zapnout bez zrušení archivu',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'aktivni', email: 'archiv@example.com', aktivni: true }, cAdmin)).status === 400);
  const pokus = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'archiv@example.com', heslo: 'ArchivHeslo1' });
  test('B15: archivovaný účet se nepřihlásí', pokus.status === 401);
  /* L31 (23. 8. 2026): vlastní účet si správce nearchivuje (archiv = vypnutí). */
  test('L31: správce si nearchivuje vlastní účet',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'archiv', email: eA, archiv: true }, cA)).status === 400);
  test('L31: správce po pokusu dál funguje', (await get(ja, 'http://x/api/ja', cA)).status === 200);
}

console.log('\n===== AUDIT B16: DÉLKY A TVAR =====\n');
{
  test('B16: e-mail bez @ se při založení odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'bez-zavinace', jmeno: 'x', role: 'Obchodník', heslo: 'HesloHeslo1' }, cAdmin)).status === 400);
  test('B16: e-mail s mezerou/lomítkem se odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'a b/c@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'HesloHeslo1' }, cAdmin)).status === 400);
  test('B16: heslo nad 200 znaků se odmítne',
    (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email: 'dlouhe@example.com', jmeno: 'x', role: 'Obchodník', heslo: 'H'.repeat(201) }, cAdmin)).status === 400);
  const p = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'x'.repeat(300) + '@example.com', heslo: 'abc12345' });
  test('B16: přihlášení s obřím e-mailem vrátí obyčejné 401 (nic nezakládá)', p.status === 401);
  const sPokusy = await uloziste('pokusy');
  test('B16: obří e-mail nezaložil klíč v počítadle pokusů',
    !(await sPokusy.seznam()).some(k => k.length > 260));
  /* Obří HESLO u platného e-mailu (29. 9. 2026): strop délky ho odmítne dřív,
   * než se pokus započítá — počítadlo e-mailu nevznikne. Od B97 obří e-mail
   * nezaloží počítadlo ani bez stropu (neplatný tvar), takže jen tahle
   * kontrola pozná, že zmizel strop délky (mutace „B16: délky bez stropu"). */
  const ph = await post(prihlaseni, 'http://x/api/prihlaseni', { email: 'obri.heslo@example.com', heslo: 'H'.repeat(201) });
  test('B16: obří heslo vrátí 401 a nezaloží počítadlo e-mailu (strop délky je před počítáním pokusů)',
    ph.status === 401 && !(await sPokusy.seznam()).some(k => /obri\.heslo@example\.com/.test(k)));
}

console.log('\n===== AUDIT B17: PŮVOD POŽADAVKU =====\n');
{
  const cizi = await zakazky(new Request('http://x/api/zakazky', { method: 'POST',
    headers: { cookie: cObch, origin: 'https://utocnik.example', host: 'kalkulator.example',
      'content-type': 'application/json' },   // JSON: hlídá původ, ne typ těla (B159)
    body: JSON.stringify({ zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }) }));
  test('B17: POST s cizím Origin se odmítne jako nepřihlášený (401)', cizi.status === 401, cizi.status);
  const vlastni = await zakazky(new Request('http://x/api/zakazky', { method: 'POST',
    headers: { cookie: cObch, origin: 'https://kalkulator.example', host: 'kalkulator.example',
      'content-type': 'application/json' },
    body: JSON.stringify({ zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }) }));
  test('B17: POST s vlastním Origin projde', vlastni.status === 200, vlastni.status);
  const ctení = await zakazky(new Request('http://x/api/zakazky', {
    headers: { cookie: cObch, origin: 'https://utocnik.example', host: 'kalkulator.example' } }));
  test('B17: GET se na Origin neptá (čtení cizí stránce stejně nevydá — CORS)', ctení.status === 200);
  test('B17: odhlášení na GET vrátí 405',
    (await odhlaseni(new Request('http://x/api/odhlaseni', { headers: { cookie: cObch } }))).status === 405);

  /* B159 (audit 25, 15. 10. 2026): `Origin: null` (sandboxovaný rámec, data:
   * stránka) a tělo `text/plain` (jednoduchý požadavek bez preflightu) prošly
   * u zápisových bodů — bránilo jen SameSite=Lax. Prohlížeč posílá Origin
   * u každého POST/DELETE; aplikace posílá JSON (onlineApi). Bez Origin
   * (curl, testy) se dál nic neodmítá. */
  const H = { origin: 'https://kalkulator.example', host: 'kalkulator.example' };
  const zapis = (fn, url, hlavicky, telo, cookie) => fn(new Request(url, { method: 'POST',
    headers: { cookie, ...hlavicky }, body: JSON.stringify(telo) }));
  const profil = { akce: 'profil', telefon: '+420 000 000 159' };
  const slovnik = { hesla: {}, poznamka: 'B159' };
  const nulZ = await zapis(zakazky, 'http://x/api/zakazky', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, { zakazka: zakazkaCislo('2026 - OPR - CN - 0982') }, cObch);
  test('B159: zakázka z Origin „null" → 401', nulZ.status === 401, nulZ.status);
  const nulP = await zapis(uzivatele, 'http://x/api/uzivatele', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, profil, cObch);
  test('B159: profil z Origin „null" → 401', nulP.status === 401, nulP.status);
  const nulS = await zapis(slovnikFn, 'http://x/api/slovnik', { origin: 'null', host: 'kalkulator.example',
    'content-type': 'application/json' }, slovnik, cAdmin);
  test('B159: slovník z Origin „null" → 401', nulS.status === 401, nulS.status);
  const txtP = await zapis(uzivatele, 'http://x/api/uzivatele', { ...H, 'content-type': 'text/plain' }, profil, cObch);
  test('B159: profil s tělem text/plain z vlastního původu → 401', txtP.status === 401, txtP.status);
  const txtS = await zapis(slovnikFn, 'http://x/api/slovnik', { ...H, 'content-type': 'text/plain;charset=UTF-8' },
    slovnik, cAdmin);
  test('B159: slovník s tělem text/plain → 401', txtS.status === 401, txtS.status);
  const formP = await zapis(uzivatele, 'http://x/api/uzivatele',
    { ...H, 'content-type': 'application/x-www-form-urlencoded' }, profil, cObch);
  test('B159: profil s formulářovým tělem → 401', formP.status === 401, formP.status);
  const jsonP = await zapis(uzivatele, 'http://x/api/uzivatele',
    { ...H, 'content-type': 'application/json; charset=utf-8' }, profil, cObch);
  test('B159: profil s JSON z vlastního původu projde (jako onlineApi)', jsonP.status === 200, jsonP.status);
  const bezOrigin = await zapis(uzivatele, 'http://x/api/uzivatele', { 'content-type': 'text/plain' }, profil, cObch);
  test('B159: bez Origin (curl, testy) se na typ těla neptá', bezOrigin.status === 200, bezOrigin.status);
  const smazBezTela = await zakazniciFn(new Request('http://x/api/zakaznici?klic=neexistuje-b159',
    { method: 'DELETE', headers: { cookie: cObch, ...H } }));
  test('B159: DELETE bez těla z vlastního původu se neodmítne jako nepřihlášený (mazání karty zákazníka)',
    smazBezTela.status !== 401, smazBezTela.status);
  const getNul = await zakazky(new Request('http://x/api/zakazky', { headers: { cookie: cObch, origin: 'null' } }));
  test('B159: GET z Origin „null" dál projde (čtení CORS nevydá)', getNul.status === 200, getNul.status);
}

/* B78 (hloubkový test 24. 9. 2026): přihlášení relaci teprve zakládá, takže
 * ho `prihlaseny()` nechránil — cizí stránka mohla prohlížeč přihlásit do
 * účtu útočníka. */
{
  const U = UCTY['Obchodník'];
  const prihl = (hlavicky, telo) => prihlaseni(new Request('http://x/api/prihlaseni', { method: 'POST',
    headers: hlavicky, body: telo === undefined ? JSON.stringify({ email: U.email, heslo: U.heslo }) : telo }));
  const cizi = await prihl({ origin: 'https://utocnik.example', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení s cizím Origin → 403 bez cookie', cizi.status === 403 && !cizi.headers.get('set-cookie'), cizi.status);
  const nul = await prihl({ origin: 'null', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení z Origin „null" (sandbox) → 403', nul.status === 403, nul.status);
  const form = await prihl({ 'content-type': 'application/x-www-form-urlencoded' }, 'email=a&heslo=b');
  test('B78: formulářové tělo → 403', form.status === 403, form.status);
  const multi = await prihl({ 'content-type': 'multipart/form-data; boundary=x' }, '--x--');
  test('B78: multipart tělo → 403', multi.status === 403, multi.status);
  const vlastni = await prihl({ origin: 'https://kalkulator.example', host: 'kalkulator.example', 'content-type': 'application/json' });
  test('B78: přihlášení z vlastní adresy projde', vlastni.status === 200 && !!vlastni.headers.get('set-cookie'), vlastni.status);
  const bez = await prihl({});
  test('B78: bez Origin (curl, testy) projde', bez.status === 200, bez.status);
}

/* B82 (hloubkový test 24. 9. 2026): příloha s `javascript:` obsahem se neuloží. */
{
  const z = zakazkaCislo('2026 - OPR - CN - 0983');
  z.prilohy = [{ id: 'pr1', nazev: 'smlouva.pdf', velikost: 10, data: 'javascript:alert(document.cookie)' }];
  const r = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch);
  const t = await r.json();
  test('B82: zakázka s přílohou javascript: → 400', r.status === 400 && /nepovoleným obsahem/.test(t.chyba || ''), t);
  z.prilohy[0].data = 'data:application/pdf;base64,JVBERi0=';
  test('B82: s platnou přílohou se uloží', (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cObch)).status === 200);
}


konec();
