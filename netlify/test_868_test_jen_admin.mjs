/* ============================================================
 * #868 (J. V. 3. 12. 2026) — KALKULACE TEST JEN PRO ADMINISTRÁTORA
 *
 * Kalkulace TEST (číslo „TEST-…“, z dealu TEST) se na OSTRÉM webu v přehledech
 * (rejstřík z GET /api/zakazky: Přehled cenových nabídek, Načíst zakázku /
 * Zakázky online, nabídka zákazníků) ukáže jen administrátorovi; přímý odkaz
 * (?soubor=) otevře jen on, ostatní 403 testJenAdmin. Testovací web vidí každý.
 * Skutečné funkce nad PAMĚŤOVÝM úložištěm a SIMULÁTOREM Pipedrive, síť zakázaná.
 * Smyšlené kontakty …@priklad.cz. Spouští se `node netlify/test_868_test_jen_admin.mjs`.
 * M2/M3 (revize FABLE 4): zápis do kalkulace TEST, funkce Pipedrive nad souborem, „nepřeneseno“ a zrcadla.
 * Pojistka: bez filtru v functions/zakazky.mjs selže (doloženo v commitu).
 * ============================================================ */
process.env.TAJEMSTVI_RELACE = 'testovaci-tajemstvi-jen-pro-lokalni-beh';
process.env.ADMIN_INIT_HESLO = 'Docasne.Heslo.123';
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'spravce@priklad.cz';
for (const k of ['PIPEDRIVE_SIMULATOR_SCENAR', 'PIPEDRIVE_TOKEN', 'PIPEDRIVE_DOMENA', 'PROSTREDI', 'PIPEDRIVE_WEBHOOK_KLIC', 'PIPEDRIVE_ZAPIS',
  'PIPEDRIVE_FAZE_PRODANO', 'NETLIFY', 'SITE_ID', 'SITE_NAME', 'DEPLOY_ID', 'CONTEXT', 'BRANCH', 'HEAD', 'URL', 'DEPLOY_URL', 'DEPLOY_PRIME_URL']) delete process.env[k];
process.env.PIPEDRIVE_SIMULATOR = '1';

const pamet = new Map();
globalThis.__TEST_ULOZISTE = (nazev) => ({
  async cti(k) { return pamet.has(nazev + '/' + k) ? JSON.parse(pamet.get(nazev + '/' + k)) : null; },
  async zapis(k, v) { pamet.set(nazev + '/' + k, JSON.stringify(v)); },
  async seznam(prefix) { return [...pamet.keys()].filter(x => x.startsWith(nazev + '/' + (prefix || ''))).map(x => x.slice(nazev.length + 1)); },
  async smaz(k) { pamet.delete(nazev + '/' + k); },
});
const venku = [];
globalThis.fetch = async (url) => { venku.push(String(url)); throw new Error('síť je v testu zakázaná: ' + url); };
(await import('./lib/ares_server.mjs')).ARES_SIT.fetch = async () => new Response('{}', { status: 404 });

const { default: prihlaseni } = await import('./functions/prihlaseni.mjs');
const { default: program } = await import('./functions/program.mjs');
const { default: zakazky } = await import('./functions/zakazky.mjs');
const { default: uzivatele } = await import('./functions/uzivatele.mjs');
const { default: pdVazba } = await import('./functions/pd_vazba.mjs');
const { default: pdStav } = await import('./functions/pd_stav.mjs');
const { default: pdOdeslani } = await import('./functions/pd_odeslani.mjs');
const { default: pdProdej } = await import('./functions/pd_prodej.mjs');
const { default: pdOrganizace } = await import('./functions/pd_organizace.mjs');
const { default: pdNeprenes } = await import('./functions/pd_neprenes.mjs');
const { default: pripominky } = await import('./functions/pripominky.mjs');
const { default: schvalovani } = await import('./functions/schvalovani.mjs');
const { pdNeprenesZrcadlaSrovnej } = await import('./lib/pd_neprenes.mjs');
const { ADMIN_EMAIL } = await import('./lib/sdilene.mjs');
const SIM = await import('./lib/pipedrive_simulator.mjs');
const { jadro } = await import('./lib/jadro.mjs');
await jadro();
const { createRequire } = await import('node:module');
const require = createRequire(import.meta.url);
const zk = require('../src/zakazka.js');
const ZC = require('../src/zkusebni_cenik.js');
const CD = require('../src/cislo_deal.js');
const NP = require('./lib/pd_neprenes_modul.cjs');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); }
};
const post = (fn, url, telo, cookie) => fn(new Request(url, { method: 'POST', headers: cookie ? { cookie } : {}, body: JSON.stringify(telo) }));
const get = async (url, cookie) => { const r = await zakazky(new Request(url, { headers: { cookie } })); return { status: r.status, ...(await r.json()) }; };
const login = async (e, h) => ((await post(prihlaseni, 'http://x/api/prihlaseni', { email: e, heslo: h })).headers.get('set-cookie') || '').split(';')[0];

/* --- čisté funkce --- */
test('cdZakazkaTest: číslo OCK „TEST-…“ i číslo PROJ „TEST-…“; ostré ne', CD.cdZakazkaTest({ cislo: 'TEST-OPR-CN-5' })
  && CD.cdZakazkaTest({ cislo: '', projHlavicka: { cislo: 'test-OVP-CN-5' } }) && !CD.cdZakazkaTest({ cislo: 'OPR-CN-5' })
  && !CD.cdZakazkaTest({ cislo: '2026 - OPR - CN - 0991 - TEST' }));
test('cdRejstrikTest: podle čísla i jména souboru', CD.cdRejstrikTest({ cislo: 'TEST-OPR-CN-5', soubor: 'x.json' })
  && CD.cdRejstrikTest({ cislo: '', soubor: 'TEST-OVP-CN-5.json' }) && !CD.cdRejstrikTest({ cislo: 'OPR-CN-5', soubor: 'OPR-CN-5.json' }));
test('cdTestViditelne: administrátor ano, ostatní jen na testovacím webu', CD.cdTestViditelne('Administrátor', false)
  && !CD.cdTestViditelne('Vedoucí', false) && !CD.cdTestViditelne('Obchodník', false) && CD.cdTestViditelne('Obchodník', true));

/* --- server --- */
SIM.pdSimReset();
const cA = await login(ADMIN_EMAIL, 'Docasne.Heslo.123');
await post(program, 'http://x/api/program', { cenik: ZC.zkusebniCenik(), cenikProj: ZC.zkusebniCenikProj(),
  slevy: { minMarze: 0, maxGlobalni: 0.3, stropy: {} }, poznamka: '868' }, cA);
for (const [email, jmeno, role] of [['t868.obch@priklad.cz', 'Obch 868', 'Obchodník'], ['t868.ved@priklad.cz', 'Ved 868', 'Vedoucí']]) {
  const x = await (await post(uzivatele, 'http://x/api/uzivatele', { akce: 'zaloz', email, jmeno, role, heslo: 'Heslo12345x' }, cA)).json();
  if (!x.ok) throw new Error('účet ' + JSON.stringify(x));
}
const cO = await login('t868.obch@priklad.cz', 'Heslo12345x');
const cV = await login('t868.ved@priklad.cz', 'Heslo12345x');

async function uloz(cislo, deal, cookie) {
  const z = zk.novaZakazka(); z.cislo = cislo; z.nazevAkce = 'TEST 868'; z.objednatel = 'TEST – TESTOVACÍ ODBĚRATEL s.r.o.';
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  v.data.cenik = ZC.zkusebniCenik(); v.data.proj.cenik = ZC.zkusebniCenikProj();
  if (deal) z.pdDealId = String(deal);
  const r = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cookie)).json();
  if (!r.ok) throw new Error('uložení ' + JSON.stringify(r));
  return r.soubor;
}
const DT = SIM.pdSimStav().data.dealy.find((d) => d.status === 'open'); DT.title = 'TEST ' + DT.title;
const sTest = await uloz('TEST-OPR-CN-' + DT.id, DT.id, cA);
const sOstra = await uloz('2026 - OPR - CN - 0868', null, cO);
const souboryRejstriku = async (c) => ((await get('http://x/api/zakazky', c)).rejstrik.zakazky || []).map((z) => z.soubor);

let r = await souboryRejstriku(cA);
test('ostrý web: administrátor vidí v rejstříku kalkulaci TEST i ostrou', r.includes(sTest) && r.includes(sOstra), r);
for (const [kdo, c] of [['obchodník', cO], ['vedoucí', cV]]) {
  r = await souboryRejstriku(c);
  test('ostrý web: ' + kdo + ' kalkulaci TEST v rejstříku nevidí, ostrou ano', !r.includes(sTest) && r.includes(sOstra), r);
  const g = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), c);
  test('ostrý web: ' + kdo + ' — přímý odkaz na kalkulaci TEST → 403 testJenAdmin bez dat', g.status === 403 && g.kod === 'testJenAdmin' && !g.zakazka, g);
  const g2 = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sOstra), c);
  test('ostrý web: ' + kdo + ' — ostrá kalkulace se otevře', g2.status === 200 && g2.zakazka && g2.zakazka.cislo === '2026 - OPR - CN - 0868', g2.status);
}
const ga = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), cA);
test('ostrý web: administrátor otevře kalkulaci TEST', ga.status === 200 && ga.zakazka && ga.zakazka.cislo === 'TEST-OPR-CN-' + DT.id, ga.status);
/* Kalkulace TEST s číslem jen v hlavičce PROJ (záznam rejstříku nese číslo OCK prázdné) — pozná se podle souboru. */
const zp = JSON.parse(pamet.get('zakazky/z/' + sTest)); const sProj = 'TEST-OVP-CN-' + DT.id + '.json';
zp.cislo = ''; zp.projHlavicka = Object.assign({}, zp.projHlavicka, { cislo: 'TEST-OVP-CN-' + DT.id });
pamet.set('zakazky/z/' + sProj, JSON.stringify(zp));
const rej = JSON.parse(pamet.get('zakazky/_rejstrik')); rej.zakazky.push({ soubor: sProj, cislo: '', nazevAkce: 'TEST 868 PROJ' });
pamet.set('zakazky/_rejstrik', JSON.stringify(rej));
r = await souboryRejstriku(cO);
test('ostrý web: obchodník nevidí ani kalkulaci TEST s číslem jen v PROJ', !r.includes(sProj), r);
const gp = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sProj), cO);
test('ostrý web: obchodník — přímý odkaz na kalkulaci TEST (PROJ) → 403', gp.status === 403 && gp.kod === 'testJenAdmin', gp);

/* M2 (revize FABLE 4): ZÁPIS do kalkulace TEST na ostrém webu jen administrátor — 403 dřív
 * než odpověď o kolizi (ta by prozradila razítko verze, jméno a e-mail toho, kdo ukládal). */
const zTest = () => { const z = JSON.parse(pamet.get('zakazky/z/' + sTest)); z.nazevAkce = 'PŘEPSÁNO'; return z; };
const textPred = pamet.get('zakazky/z/' + sTest);
for (const [kdo, c] of [['obchodník', cO], ['vedoucí', cV]]) {
  const bez = { ...zTest() }; delete bez.uloRazitko;
  let w = await post(zakazky, 'http://x/api/zakazky', { zakazka: bez }, c); let wj = await w.json();
  test('M2 ostrý web: ' + kdo + ' — uložení kalkulace TEST bez razítka → 403 testJenAdmin, bez razítka a jména v odpovědi', w.status === 403
    && wj.kod === 'testJenAdmin' && !('naDisku' in wj) && !('kdoEmail' in wj) && !('kdo' in wj), wj);
  w = await post(zakazky, 'http://x/api/zakazky', { zakazka: zTest(), ocekavaneRazitko: JSON.parse(textPred).uloRazitko }, c); wj = await w.json();
  test('M2 ostrý web: ' + kdo + ' — uložení se správným razítkem → 403, kalkulace TEST beze změny', w.status === 403 && wj.kod === 'testJenAdmin'
    && pamet.get('zakazky/z/' + sTest) === textPred, wj);
}
{
  const z = zk.novaZakazka(); z.cislo = 'TEST-OPR-CN-0869'; z.nazevAkce = 'TEST 868 nová';
  const pred = [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).length;
  const w = await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cV); const wj = await w.json();
  test('M2 ostrý web: vedoucí — nová kalkulace s číslem TEST- → 403, nic nevzniklo', w.status === 403 && wj.kod === 'testJenAdmin'
    && [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).length === pred, wj);
  const z2 = JSON.parse(pamet.get('zakazky/z/' + sOstra)); z2.projHlavicka = Object.assign({}, z2.projHlavicka, { cislo: 'TEST-OVP-CN-0869' });
  const w2 = await post(zakazky, 'http://x/api/zakazky', { zakazka: z2, ocekavaneRazitko: z2.uloRazitko }, cO);
  test('M2 ostrý web: obchodník — z ostré kalkulace TEST- v hlavičce PROJ neudělá (403), uložená beze změny', w2.status === 403
    && !/^TEST-/.test(String((JSON.parse(pamet.get('zakazky/z/' + sOstra)).projHlavicka || {}).cislo || '')), await w2.json());
}
{
  /* Uložená kalkulace TEST (TEST- jen v hlavičce PROJ, soubor s ostrým jménem): kopie s ostrou hlavičkou ji nepřepíše. */
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 0870'; z.nazevAkce = 'TEST 868 PROJ uložená';
  z.projHlavicka = Object.assign({}, z.projHlavicka, { cislo: 'TEST - 2026 - OVP - CN - 0870' });
  Object.assign(z.varianty[0].data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  z.varianty[0].data.cenik = ZC.zkusebniCenik(); z.varianty[0].data.proj.cenik = ZC.zkusebniCenikProj();
  const ra = await (await post(zakazky, 'http://x/api/zakazky', { zakazka: z }, cA)).json();
  const pred = pamet.get('zakazky/z/' + ra.soubor);
  if (!pred) throw new Error('uložení PROJ ' + JSON.stringify(ra));
  const k = JSON.parse(pred); k.projHlavicka = Object.assign({}, k.projHlavicka, { cislo: '' }); k.nazevAkce = 'PŘEPSÁNO';
  const w = await post(zakazky, 'http://x/api/zakazky', { zakazka: k, ocekavaneRazitko: k.uloRazitko }, cO); const wj = await w.json();
  test('M2 ostrý web: obchodník — uložená kalkulace TEST (PROJ) se ostrou kopií nepřepíše (403), beze změny', ra.ok === true && !/^TEST/.test(ra.soubor)
    && w.status === 403 && wj.kod === 'testJenAdmin' && pamet.get('zakazky/z/' + ra.soubor) === pred, { ra, wj });
}
{
  const za = zTest(); za.nazevAkce = 'TEST 868 admin';
  const w = await post(zakazky, 'http://x/api/zakazky', { zakazka: za, ocekavaneRazitko: za.uloRazitko }, cA); const wj = await w.json();
  test('M2 ostrý web: administrátor kalkulaci TEST uloží', w.status === 200 && wj.ok === true
    && JSON.parse(pamet.get('zakazky/z/' + sTest)).nazevAkce === 'TEST 868 admin', wj);
}

/* M3: funkce Pipedrive nad souborem kalkulace TEST — ostatním 403 testJenAdmin (dřív než práva akce). */
{
  const volani = [
    ['pd_vazba navazat-nahled', () => post(pdVazba, 'http://x/api/pd/vazba', { soubor: sTest, akce: 'navazat-nahled', deal: String(DT.id) }, cV)],
    ['pd_vazba chybna', () => post(pdVazba, 'http://x/api/pd/vazba', { soubor: sTest, akce: 'chybna' }, cO)],
    ['pd_stav', () => pdStav(new Request('http://x/api/pd/stav?soubor=' + encodeURIComponent(sTest), { headers: { cookie: cV } }))],
    ['pd_odeslani nahled', () => post(pdOdeslani, 'http://x/api/pd/odeslani', { soubor: sTest, varianta: 'v1', zamekKdy: '2026-12-03T10:00:00.000Z', akce: 'nahled' }, cV)],
    ['pd_prodej', () => post(pdProdej, 'http://x/api/pd/prodej', { soubor: sTest, akce: 'nahled' }, cV)],
    ['pd_organizace', () => post(pdOrganizace, 'http://x/api/pd/organizace', { soubor: sTest, akce: 'vitez' }, cV)],
  ];
  for (const [nazev, f] of volani) {
    const w = await f(); const wj = await w.json();
    test('M3 ostrý web: ' + nazev + ' nad kalkulací TEST (vedoucí / obchodník) → 403 testJenAdmin', w.status === 403 && wj.kod === 'testJenAdmin', { s: w.status, wj });
  }
  const wa = await post(pdVazba, 'http://x/api/pd/vazba', { soubor: sTest, akce: 'navazat-nahled', deal: String(DT.id) }, cA);
  test('M3 ostrý web: administrátor náhled navázání kalkulace TEST dostane (ne testJenAdmin)', (await wa.json()).kod !== 'testJenAdmin', wa.status);
}
/* M3: seznam „Pipedrive – nepřeneseno“ a zrcadla v připomínkách. Záznam se založí přímo (jako ho zakládá server). */
{
  await post(pripominky, 'http://x/api/pripominky', { akce: 'nastaveni', nastaveni: { zapnuto: true, role: ['Obchodník', 'Vedoucí', 'Administrátor'] } }, cA);
  const pnZaloz = async (soubor) => {
    const z = JSON.parse(pamet.get('zakazky/z/' + soubor));
    const zal = NP.pdNeprenesZaloz(z, { druh: 'odeslani', duvod: 'spojeni', varianta: z.varianty[0].id, cislo: z.cislo, deal: String(z.pdDealId || '') }, Date.now());
    if (!zal.zaznam) throw new Error('PN záznam ' + JSON.stringify(zal));
    pamet.set('zakazky/z/' + soubor, JSON.stringify(z));
    const rj = JSON.parse(pamet.get('zakazky/_rejstrik'));
    for (const e of rj.zakazky) if (e.soubor === soubor) e.pn = { otevrene: 1 };
    pamet.set('zakazky/_rejstrik', JSON.stringify(rj));
    await pdNeprenesZrcadlaSrovnej(soubor, z);
  };
  await pnZaloz(sTest); await pnZaloz(sOstra);
  const seznamPn = async (c) => (await (await pdNeprenes(new Request('http://x/api/pd/neprenes', { headers: { cookie: c } }))).json());
  const sa = await seznamPn(cA);
  test('M3 ostrý web: administrátor vidí v „nepřeneseno“ kalkulaci TEST i ostrou', sa.ok && sa.polozky.some((x) => x.soubor === sTest)
    && sa.polozky.some((x) => x.soubor === sOstra), sa.polozky && sa.polozky.map((x) => x.soubor));
  const sv = await seznamPn(cV);
  test('M3 ostrý web: vedoucí v „nepřeneseno“ kalkulaci TEST nevidí, ostrou ano', sv.ok && !sv.polozky.some((x) => x.soubor === sTest)
    && sv.polozky.some((x) => x.soubor === sOstra), sv.polozky && sv.polozky.map((x) => x.soubor));
  const idTest = NP.pdNeprenesNorm(JSON.parse(pamet.get('zakazky/z/' + sTest))[NP.PN_POLE]).zaznamy[0].id;
  const wz = await post(pdNeprenes, 'http://x/api/pd/neprenes', { akce: 'zrusit', soubor: sTest, id: idTest, duvod: 'zkouška zrušení M3' }, cV);
  test('M3 ostrý web: vedoucí záznam kalkulace TEST nezruší → 403 testJenAdmin', wz.status === 403 && (await wz.json()).kod === 'testJenAdmin', wz.status);
  const zrc = async (c) => ((await (await pripominky(new Request('http://x/api/pripominky', { headers: { cookie: c } }))).json()).nepreneseno || [])
    .map((p) => (p.pn || {}).soubor);
  const zv = await zrc(cV);
  test('M3 ostrý web: vedoucí v připomínkách nevidí zrcadlo kalkulace TEST, ostré ano', !zv.includes(sTest) && zv.includes(sOstra), zv);
  const za = await zrc(cA);
  test('M3 ostrý web: administrátor zrcadlo kalkulace TEST vidí', za.includes(sTest), za);
}

/* MD5 D1 (MT5): rejstřík žádostí o schválení (GET /api/schvalovani) — žádost kalkulace TEST
 * na ostrém webu jen administrátorovi, stejnou podmínkou jako přehled zakázek (cdTestSkryto). */
/* + kalkulace TEST s ostrým jménem souboru (TEST jen v hlavičce PROJ, blok M2 výše). */
const sProjOstry = [...pamet.keys()].filter((k) => k.startsWith('zakazky/z/')).map((k) => k.slice('zakazky/z/'.length))
  .find((k) => !/^TEST/.test(k) && /^TEST/.test(String((JSON.parse(pamet.get('zakazky/z/' + k)).projHlavicka || {}).cislo || '')));
for (const sb of [sTest, sProj, sProjOstry, sOstra]) {
  const z = JSON.parse(pamet.get('zakazky/z/' + sb));
  z.varianty[0].data.sleva = { procenta: 5, stav: 'čeká na schválení', zadal: 'Obch 868' };
  pamet.set('zakazky/z/' + sb, JSON.stringify(z));
}
const schvSoubory = async (c, vse) => {
  const w = await schvalovani(new Request('http://x/api/schvalovani' + (vse ? '?vse=1' : ''), { headers: { cookie: c } }));
  const j = await w.json(); return { status: w.status, klice: (j.zadosti || []).map((x) => x.klic), j };
};
{
  const a = await schvSoubory(cA);
  test('MD5 D1 ostrý web: administrátor vidí žádosti kalkulací TEST (OCK i jen PROJ) i ostré', a.status === 200
    && !!sProjOstry && a.klice.includes(sTest) && a.klice.includes(sProj) && a.klice.includes(sProjOstry) && a.klice.includes(sOstra), a.klice);
  for (const [kdo, c] of [['obchodník', cO], ['vedoucí', cV]]) {
    for (const vse of [false, true]) {
      const x = await schvSoubory(c, vse);
      test('MD5 D1 ostrý web: ' + kdo + (vse ? ' (?vse=1)' : '') + ' žádosti kalkulací TEST nevidí, ostrou ano', x.status === 200
        && !x.klice.includes(sTest) && !x.klice.includes(sProj) && !x.klice.includes(sProjOstry) && x.klice.includes(sOstra)
        && !JSON.stringify(x.j).includes('TEST-OPR-CN-') && !JSON.stringify(x.j).includes('TEST-OVP-CN-'), x.klice);
    }
  }
}

/* Testovací web: všechny kalkulace jsou TEST — vidí je každý. */
process.env.PROSTREDI = 'test';
const cOt = await login('t868.obch@priklad.cz', 'Heslo12345x');   // relace testovacího webu se podepisuje jinak
r = await souboryRejstriku(cOt);
test('testovací web: obchodník kalkulaci TEST vidí', r.includes(sTest), r);
const gt = await get('http://x/api/zakazky?soubor=' + encodeURIComponent(sTest), cOt);
test('testovací web: obchodník kalkulaci TEST otevře', gt.status === 200 && !!gt.zakazka, gt.status);
{
  const x = await schvSoubory(cOt);
  test('MD5 D1 testovací web: obchodník žádost kalkulace TEST vidí', x.status === 200 && x.klice.includes(sTest), x.klice);
}
delete process.env.PROSTREDI;

console.log('\n#868 kalkulace TEST jen administrátorovi: ' + ok + ' OK, ' + fail + ' FAIL');
if (venku.length) { console.log('síť: ' + venku.join(', ')); process.exit(1); }
if (fail) process.exit(1);
