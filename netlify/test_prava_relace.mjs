/* ============================================================
 * MATICE OPRÁVNĚNÍ — relace, změna účtu během relace, únik údajů,
 * pojistky správy účtů
 *
 * ZT (8. 12. 2026): část rozdělené sady test_prava.mjs (řádky 791–1045
 * původního souboru). Společná příprava je v netlify/pomoc_prava.mjs.
 * Spouští se `node netlify/test_prava_relace.mjs`.
 * ============================================================ */

import {
  konec, ADMIN_EMAIL, FIRMA, HESLO_ADMIN, UCTY, aktivitaDobehni, cAdmin, cenikJinak, createHmac, get, ja, pamet, post, prihlas, prihlaseni, program, test, uzivatele, zakazky, zaloha, zdravi,
} from './pomoc_prava.mjs';
/* Cookie role (v původní sadě definovaná v oddílu MATICE). */
const cookieRole = (r) => (r === 'nepřihlášený' ? null : UCTY[r].cookie);

/* ============================================================
 * RELACE: co všechno se NESMÍ dát vydávat za přihlášení
 * ============================================================ */

console.log('\n===== RELACE A PODVRŽENÍ =====\n');

const cObch = UCTY['Obchodník'].cookie;
const telo64 = cObch.replace('relace=', '').split('.')[0];
const podpis64 = cObch.split('.')[1];

test('podvržená relace s cizím podpisem neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=' + telo64 + '.' + 'x'.repeat(podpis64.length))).status === 401);

const telaAdmin = Buffer.from(JSON.stringify({
  email: UCTY['Obchodník'].email, role: 'Administrátor', exp: Date.now() + 3600000 })).toString('base64url');
test('přepsaná role v těle relace bez platného podpisu neprojde',
  (await get(zaloha, 'http://x/api/zaloha', 'relace=' + telaAdmin + '.' + podpis64)).status === 401);

const podpisJinym = (t) => createHmac('sha256', 'uplne-jine-tajemstvi-nez-server').update(t).digest('base64url');
test('relace podepsaná jiným tajemstvím neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=' + telaAdmin + '.' + podpisJinym(telaAdmin))).status === 401);

const podpisSpravnym = (t) => createHmac('sha256', process.env.TAJEMSTVI_RELACE).update(t).digest('base64url');
/* Hlavní účet: jeho heslo se v sadě nemění, takže verze hesla (B6) sedí
 * a jediný důvod k odmítnutí zůstává prošlé `exp`. Od B107 (13. 10. 2026)
 * má bootstrapovaný účet verzi = čas založení, ne 0 — bere se z úložiště,
 * jinak by cookie neprošla kvůli verzi a mutace „platnost relace se
 * neověřuje" zůstala nechycená (kolo 13. 10.). */
const hvHlavni = (JSON.parse(pamet.get('uzivatele/' + ADMIN_EMAIL) || '{}').hesloVerze) || 0;
const teloProsle = Buffer.from(JSON.stringify({
  email: ADMIN_EMAIL, role: 'Administrátor', hv: hvHlavni, exp: Date.now() - 1000 })).toString('base64url');
test('prošlá relace neprojde, i když je podepsaná správně',
  (await get(ja, 'http://x/api/ja', 'relace=' + teloProsle + '.' + podpisSpravnym(teloProsle))).status === 401);

test('nesmyslný obsah cookie neshodí server (vrátí 401)',
  (await get(ja, 'http://x/api/ja', 'relace=tohle.neni.relace')).status === 401);
test('prázdná cookie relace neprojde',
  (await get(ja, 'http://x/api/ja', 'relace=')).status === 401);

/* Role se bere VÝHRADNĚ z podepsané relace. Kdyby ji šlo poslat v těle nebo
 * v hlavičce, stačilo by k převzetí aplikace přepsat jeden řádek požadavku. */
test('role poslaná v těle požadavku roli nepovýší',
  (await post(program, 'http://x/api/program',
    { role: 'Administrátor', cenik: cenikJinak() }, cObch)).status === 403);
test('role poslaná v hlavičce roli nepovýší',
  (await zaloha(new Request('http://x/api/zaloha',
    { headers: { cookie: cObch, 'x-role': 'Administrátor', role: 'Administrátor' } }))).status === 403);

const prihlaseniOdpoved = await post(prihlaseni, 'http://x/api/prihlaseni',
  { email: UCTY['Obchodník'].email, heslo: UCTY['Obchodník'].heslo, role: 'Administrátor' });
test('role vnucená při přihlášení se ignoruje (platí role účtu)',
  (await prihlaseniOdpoved.json()).role === 'Obchodník');

const setCookie = prihlaseniOdpoved.headers.get('set-cookie') || '';
test('cookie relace je HttpOnly (nepřečte ji JavaScript stránky)', /HttpOnly/i.test(setCookie), setCookie);
test('cookie relace je Secure (nejde po nešifrovaném spojení)', /Secure/i.test(setCookie), setCookie);
test('cookie relace je SameSite=Lax (brání cizí stránce poslat požadavek za uživatele)',
  /SameSite=Lax/i.test(setCookie), setCookie);
test('cookie relace má omezenou platnost', /Max-Age=\d+/.test(setCookie), setCookie);

/* ============================================================
 * ÚČET SE MEZITÍM ZMĚNIL — relace platí 12 hodin, stav účtu se ale mění hned
 *
 * Tohle je jádro auditu. Role i příznak „aktivní" jsou zapečené v cookie
 * v okamžiku přihlášení. Kdyby se práva odvozovala JEN z cookie, znamenalo by
 * to: vypnutý účet pracuje dál až 12 hodin a snížená role si až 12 hodin drží
 * stará práva. Pro firmu je to přesně ten okamžik, kdy na právech záleží —
 * kolega odchází a jeho účet se vypíná.
 * ============================================================ */

console.log('\n===== ZMĚNA ÚČTU BĚHEM PLATNÉ RELACE =====\n');

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'degradovany@example.com', jmeno: 'Bývalý správce',
    role: 'Administrátor', heslo: 'DegradHeslo1', hesloSpravce: HESLO_ADMIN }, cAdmin);
const cDegrad = await prihlas('degradovany@example.com', 'DegradHeslo1');
test('správce zálohu stáhne, dokud správcem je',
  (await get(zaloha, 'http://x/api/zaloha', cDegrad)).status === 200);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'degradovany@example.com', role: 'Obchodník', hesloSpravce: HESLO_ADMIN }, cAdmin);   // SEC-I7
test('po snížení role stará relace na zálohu už nesmí',
  (await get(zaloha, 'http://x/api/zaloha', cDegrad)).status === 403);
test('po snížení role stará relace nesmí ani zveřejnit ceník',
  (await post(program, 'http://x/api/program', { cenik: cenikJinak() }, cDegrad)).status === 403);

await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vypnuty@example.com', jmeno: 'Odešel',
    role: 'Obchodník', heslo: 'VypnutyHeslo1' }, cAdmin);
const cVypnuty = await prihlas('vypnuty@example.com', 'VypnutyHeslo1');
test('účet před vypnutím normálně pracuje',
  (await get(zakazky, 'http://x/api/zakazky', cVypnuty)).status === 200);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'aktivni', email: 'vypnuty@example.com', aktivni: false }, cAdmin);
test('vypnutý účet se znovu nepřihlásí',
  (await post(prihlaseni, 'http://x/api/prihlaseni',
    { email: 'vypnuty@example.com', heslo: 'VypnutyHeslo1' })).status === 401);
test('vypnutý účet nepracuje dál ani s už vydanou relací',
  (await get(zakazky, 'http://x/api/zakazky', cVypnuty)).status === 401);
test('vypnutý účet se nedozví ani, kdo je přihlášen',
  (await get(ja, 'http://x/api/ja', cVypnuty)).status === 401);

/* DVĚ NEZÁVISLÉ POJISTKY, DVA TESTY (26. 9. 2026). Vypnutí přes /api/uzivatele
 * od B76 zvedá i verzi hesla, takže tři testy výš by prošly i bez kontroly
 * příznaku `aktivni` — relaci by odmítla verze. Mutace „vypnutý účet se
 * nepozná" (if (false) místo if (ucet.aktivni === false)) proto v prvním kole
 * 26. 9. 2026 přežila (186 z 187). Tady se účet vypne PŘÍMO V ÚLOŽIŠTI bez
 * změny verze — tak vypadá záznam upravený ručně, obnovený ze zálohy nebo
 * vypnutý starší cestou — a relace musí skončit jen na tom příznaku. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vypnuty.primo@example.com', jmeno: 'Vypnutý v úložišti',
    role: 'Obchodník', heslo: 'VypnutyHeslo2' }, cAdmin);
const cVypnutyPrimo = await prihlas('vypnuty.primo@example.com', 'VypnutyHeslo2');
test('účet vypnutý přímo v úložišti: před vypnutím pracuje',
  (await get(ja, 'http://x/api/ja', cVypnutyPrimo)).status === 200);
{
  const u = globalThis.__TEST_ULOZISTE('uzivatele');
  const ucet = await u.cti('vypnuty.primo@example.com');
  ucet.aktivni = false;                       // verze hesla zůstává — jediná pojistka je příznak
  await u.zapis('vypnuty.primo@example.com', ucet);
}
test('účet vypnutý přímo v úložišti (verze hesla beze změny) nepracuje dál s vydanou relací',
  (await get(zakazky, 'http://x/api/zakazky', cVypnutyPrimo)).status === 401);
test('účet vypnutý přímo v úložišti se nedozví ani, kdo je přihlášen',
  (await get(ja, 'http://x/api/ja', cVypnutyPrimo)).status === 401);

/* Opačný směr: povýšení se má projevit hned, jinak by správce musel kolegu
 * posílat, ať se odhlásí a přihlásí — a to nikdo neudělá. */
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'povyseny@example.com', jmeno: 'Nový správce',
    role: 'Obchodník', heslo: 'PovysenyHeslo1' }, cAdmin);
const cPovyseny = await prihlas('povyseny@example.com', 'PovysenyHeslo1');
test('obchodník na zálohu nesmí', (await get(zaloha, 'http://x/api/zaloha', cPovyseny)).status === 403);
await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'povyseny@example.com', role: 'Administrátor', hesloSpravce: HESLO_ADMIN }, cAdmin);
test('po povýšení platí nová role hned, bez odhlášení',
  (await get(zaloha, 'http://x/api/zaloha', cPovyseny)).status === 200);

/* Relace na účet, který v databázi není (smazaný nebo z jiné instalace). */
const teloDuch = Buffer.from(JSON.stringify({
  email: 'duch@example.com', role: 'Administrátor', exp: Date.now() + 3600000 })).toString('base64url');
test('relace na neexistující účet neprojde',
  (await get(zaloha, 'http://x/api/zaloha', 'relace=' + teloDuch + '.' + podpisSpravnym(teloDuch))).status === 401);

/* ============================================================
 * CO SE NESMÍ DOSTAT VEN
 * ============================================================ */

console.log('\n===== ÚNIK ÚDAJŮ =====\n');

const seznamUctu = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
test('seznam účtů nenese otisky hesel',
  !JSON.stringify(seznamUctu).includes('heslo'), JSON.stringify(seznamUctu).slice(0, 200));

const jaObch = await (await get(ja, 'http://x/api/ja', cObch)).json();
test('/api/ja nenese otisk hesla ani cizí účty',
  jaObch.heslo === undefined && JSON.stringify(jaObch).indexOf(ADMIN_EMAIL) === -1,
  JSON.stringify(jaObch));

const zdraviTelo = await (await get(zdravi, 'http://x/api/zdravi')).json();
const zdraviText = JSON.stringify(zdraviTelo);
test('/api/zdravi neprozradí tajemství relace', !zdraviText.includes(process.env.TAJEMSTVI_RELACE));
test('/api/zdravi neprozradí zaváděcí heslo administrátora', !zdraviText.includes(process.env.ADMIN_INIT_HESLO));
/* B57 + #278 (23. 9. 2026): příznak „hlavní správce nastaven" nesmí jít
 * anonymně ze /api/zdravi; dostane ho jen administrátor v /api/ja. */
test('B57: /api/zdravi anonymně nehlásí, jestli je nastavený hlavní správce',
  zdraviTelo.spravceNastaven === undefined && !/spravce/i.test(zdraviText), zdraviText);
test('B57: obchodník v /api/ja příznak nedostane', jaObch.spravceNastaven === undefined, JSON.stringify(jaObch));
{
  const jaAdm = await (await get(ja, 'http://x/api/ja', cAdmin)).json();
  test('#278: administrátor v /api/ja příznak dostane (tady nastaveno)', jaAdm.spravceNastaven === true, JSON.stringify(jaAdm));
}
/* #ON (J. V. 19. 11. 2026): čas poslední aktivity a „online" vidí jen
 * Administrátor ve výpisu účtů. Obchodník a Vedoucí ho nedostanou nikudy:
 * výpis účtů 403, /api/ja bez údaje. Pojistka: správce ho ve výpisu má. */
{
  await aktivitaDobehni();
  const POLE_ON = ['posledniAktivita', 'odhlaseni', 'online'];
  const sAdm = await (await get(uzivatele, 'http://x/api/uzivatele', cAdmin)).json();
  const rAdm = (sAdm.uzivatele || []).find(u => u.email === ADMIN_EMAIL);
  test('#ON: Administrátor ve výpisu účtů vidí poslední aktivitu a online',
    !!rAdm && POLE_ON.every(p => p in rAdm) && rAdm.online === true && !!rAdm.posledniAktivita, JSON.stringify(rAdm));
  for (const role of ['Obchodník', 'Vedoucí']) {
    const r = await get(uzivatele, 'http://x/api/uzivatele', cookieRole(role));
    const t = await r.text();
    test('#ON: ' + role + ' výpis účtů s aktivitou nedostane (403, bez údaje)',
      r.status === 403 && !POLE_ON.some(p => t.includes('"' + p + '"')), r.status + ' ' + t.slice(0, 200));
    const tJa = await (await get(ja, 'http://x/api/ja', cookieRole(role))).text();
    test('#ON: ' + role + ' v /api/ja údaj o aktivitě nedostane',
      !POLE_ON.some(p => tJa.includes('"' + p + '"')) && !tJa.includes(rAdm ? rAdm.posledniAktivita : 'x'), tJa.slice(0, 200));
  }
}
test('/api/zdravi nenese data z databáze',
  !zdraviText.includes('Matice práv') && !zdraviText.includes(FIRMA.ico), zdraviText);

const chybaNeplatnyJson = await uzivatele(new Request('http://x/api/uzivatele',
  { method: 'POST', headers: { cookie: cAdmin }, body: 'tohle{není}json' }));
test('neplatný JSON vrátí 400, ne pád serveru', chybaNeplatnyJson.status === 400);
test('chybová hláška neprozrazuje vnitřek serveru',
  !/at \/|node:internal|\.mjs:\d+/.test(JSON.stringify(await chybaNeplatnyJson.json())));

/* Klíč zakázky se skládá jako 'z/' + jméno souboru. Kdyby se dal podvrhnout,
 * šlo by číst rejstřík nebo klíče jiného úložiště. */
for (const podvrh of ['../_rejstrik', '_rejstrik', '../../uzivatele/' + ADMIN_EMAIL, 'z/../_rejstrik']) {
  const o = await get(zakazky, 'http://x/api/zakazky?soubor=' + encodeURIComponent(podvrh), cObch);
  const t = await o.json();
  test('podvržené jméno souboru nic nevydá: ' + podvrh,
    /* 400 = klíč z adresy odmítnutý už tvarem (SEC-I4, #514) — taky nic nevydá. */
    o.status === 404 || (o.status === 400 && !t.zakazka) || (t.ok === true && t.zakazka === null), JSON.stringify(t).slice(0, 160));
}

/* ============================================================
 * POJISTKY SPRÁVY ÚČTŮ
 *
 * Doplněno po mutačním testu 5. 8. 2026: schválně rozbité pojistky
 * („hlavní administrátor jde vypnout", „jde mu snížit role", „účet
 * s vymyšlenou rolí projde") tehdy prošly zeleně — tyhle zábrany
 * nikdo nehlídal. Nejsou to zábrany proti útočníkovi zvenčí, ale proti
 * omylu administrátora, který si jinak zamkne dveře od vlastní databáze.
 * ============================================================ */

console.log('\n===== POJISTKY SPRÁVY ÚČTŮ =====\n');

const vypniHlavniho = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: false }, cAdmin)).json();
test('hlavní administrátorský účet nejde vypnout',
  vypniHlavniho.ok === false, JSON.stringify(vypniHlavniho));

const snizHlavniho = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: ADMIN_EMAIL, role: 'Obchodník' }, cAdmin)).json();
test('hlavnímu administrátorovi nejde snížit role',
  snizHlavniho.ok === false, JSON.stringify(snizHlavniho));

/* Od B15 (22. 8. 2026) chrání vlastní účet i obecný guard „sám sebe ne";
 * pojistka hlavního účtu se proto musí zkoušet z CIZÍHO správcovského účtu. */
test('hlavní administrátorský účet nevypne ani jiný správce',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'aktivni', email: ADMIN_EMAIL, aktivni: false }, UCTY['Administrátor'].cookie)).status === 400);
test('hlavnímu administrátorovi nesníží roli ani jiný správce',
  (await post(uzivatele, 'http://x/api/uzivatele',
    { akce: 'role', email: ADMIN_EMAIL, role: 'Obchodník' }, UCTY['Administrátor'].cookie)).status === 400);

test('hlavní administrátor po obou pokusech dál funguje',
  (await get(zaloha, 'http://x/api/zaloha', cAdmin)).status === 200);

const vymyslenaRole = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'zaloz', email: 'vymyslena.role@example.com', jmeno: 'Kdosi',
    role: 'Ředitel vesmíru', heslo: 'NejakeHeslo1' }, cAdmin)).json();
test('účet s neznámou rolí se nezaloží',
  vymyslenaRole.ok === false, JSON.stringify(vymyslenaRole));

const zmenaNaVymyslenou = await (await post(uzivatele, 'http://x/api/uzivatele',
  { akce: 'role', email: 'terc@example.com', role: 'Ředitel vesmíru' }, cAdmin)).json();
test('role se nedá přepsat na neznámou',
  zmenaNaVymyslenou.ok === false, JSON.stringify(zmenaNaVymyslenou));


konec();
