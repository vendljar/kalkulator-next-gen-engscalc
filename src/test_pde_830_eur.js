/* PDE #830 (J. V. 30. 11. 2026) — NABÍDKA V EUR DO PIPEDRIVE V EURECH (jádro).
 *
 * Hlídá se:
 *   – zámek nese jazyk PRVNÍHO tisku cenové nabídky a měnu z něj (cz = CZK,
 *     en/de/fr = EUR); jiný dokument (SoD), neplatný jazyk = bez údaje;
 *   – zamekMenaOdeslani: nezamčená, starý zámek bez údaje, podvržená
 *     dvojice jazyk/měna = CZK jako dosud;
 *   – zamekJazykServer (server, nový zámek): měna vždy z jazyka, eura bez
 *     kurzu = bez údaje, jazyk u jiného dokumentu se zahodí;
 *   – podklad pro Pipedrive (pdnPodklad): CZ zámek = PŘESNĚ týž podklad jako
 *     starý zámek (CZ beze změny); DE OCK = cena bez DPH v eurech jako na
 *     papíře (celá eura nahoru, kurz zámku); EN PROJ = celkem bez DPH jako
 *     nabídka PROJ (souhrn.bezDph) a Platba 1–8 v eurech z eurového plánu;
 *   – kurz je ze zámku: změna kurzu v ceníku po odeslání eura nemění;
 *   – převod (pdZapisDealu) pošle hodnotu dealu i Platby s měnou EUR;
 *   – pdnPlatby: eurový plán do korunového zápisu (a naopak) nepustí.
 * Pojistka: před PDE sada selže (zámek jazyk nenese, podklad má mena 'CZK'
 * napevno a částky v Kč). Spuštění: cd src && node test_pde_830_eur.js */
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
nacti('./preklad.js');
nacti('./docxgen.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./techspec.js');
nacti('./sleva.js');
nacti('./zaokrouhleni.js');
nacti('./firma.js');
const PP = nacti('./plan_plateb.js');
const NP = nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
const zam = nacti('./zamek.js');
nacti('./kryci.js');
nacti('./kryci_proj.js');
nacti('./kontroly.js');
nacti('./dokumenty.js');
nacti('./sod.js');
nacti('./vice_sachet.js');
const PDN = nacti('./pd_nanecisto.js');
const NO = nacti('./nabidka.js');   // N1 (revize Fable): kontrola papíru nepodmíněně
const G = global;
const JEKLY = require('./jekly.json');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info.slice(0, 700) : JSON.stringify(info).slice(0, 700))); } };
const kopie = (x) => JSON.parse(JSON.stringify(x));
global.NAST = { firma: global.firmaDefault() };
const KURZ = 25;   // smyšlený kurz Kč/EUR

function novaOck() {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 830'; z.jenOck = true;
  const v = z.varianty[0];
  v.data.cenik = ZC.zkusebniCenik(); v.data.cenik.kurzEurKc = KURZ;
  Object.assign(v.data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  return z;
}
function novaProj() {
  const z = zk.novaZakazka(); z.cislo = '2026 - OVP - CN - 830'; z.jenProj = true;
  const v = z.varianty[0];
  v.data.proj.cenik = ZC.zkusebniCenikProj(); v.data.proj.cenik.kurzEurKc = KURZ;
  v.data.cenik = ZC.zkusebniCenik(); v.data.cenik.kurzEurKc = KURZ;
  return z;
}
function zamkni(z, typ, jazyk) {
  const v = z.varianty[0];
  /* Jako zamekPoTisku: s nabídkou zamrznou podmínky krycích listů (i plán plateb PROJ). */
  try { global.kryciZmrazPodminky(z, v, JEKLY); } catch (e) { /* OCK bez podmínek */ }
  try { global.kryciProjZmrazPodminky(z, v); } catch (e) { /* PROJ bez podmínek */ }
  const info = { typ, kdy: new Date().toISOString(), kdo: 'Test PDE', cislo: zam.variantaCislo(z, v),
    vysledek: zam.zamekVysledekSpocti(v, JEKLY, 'v-pde'), snimek: zam.zamekSnimekSpocti(v) };
  if (jazyk !== undefined) info.jazyk = jazyk;
  zam.zamkniVariantu(v, info);
  return v;
}
const strana = (z, s) => PDN.pdnPodklad(z, JEKLY, {}).strany[s];

/* ---------- 1. ZÁMEK ---------- */
console.log('\n== 1. zámek nese jazyk a měnu ==');
{
  for (const [typ, j, mena] of [['nabidka', 'de', 'EUR'], ['nabidkaTisk', 'en', 'EUR'], ['nabidkaProj', 'fr', 'EUR'], ['nabidkaProjTisk', 'cz', 'CZK']]) {
    const z = novaOck(); const v = zamkni(z, typ, j);
    test('zámek ' + typ + ' / ' + j + ' → jazyk ' + j + ', měna ' + mena, v.zamek.jazyk === j && v.zamek.mena === mena, v.zamek);
  }
  let v = zamkni(novaOck(), 'nabidka');
  test('zámek bez jazyka (starý klient) → bez údaje', !('jazyk' in v.zamek) && !('mena' in v.zamek), v.zamek);
  v = zamkni(novaOck(), 'sod', 'en');
  test('první zámek smlouvou o dílo → jazyk se nezapíše', !('jazyk' in v.zamek), v.zamek);
  v = zamkni(novaOck(), 'nabidka', 'xx');
  test('neplatný jazyk → bez údaje', !('jazyk' in v.zamek), v.zamek);
  /* Další tisk (dotisk v jiném jazyce) jazyk prvního tisku nepřepíše. */
  const z = novaOck(); v = zamkni(z, 'nabidka', 'de');
  zam.zamkniVariantu(v, { typ: 'nabidkaTisk', kdy: new Date().toISOString(), jazyk: 'cz' });
  test('dotisk v jiném jazyce jazyk odeslané nabídky nemění', v.zamek.jazyk === 'de' && v.zamek.mena === 'EUR', v.zamek);
}
console.log('\n== 2. zamekMenaOdeslani ==');
{
  const cz = { jazyk: 'cz', mena: 'CZK' };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  test('nezamčená varianta = CZK', same(zam.zamekMenaOdeslani(novaOck().varianty[0]), cz));
  test('starý zámek bez údaje = CZK', same(zam.zamekMenaOdeslani(zamkni(novaOck(), 'nabidka')), cz));
  const v = zamkni(novaOck(), 'nabidka', 'en');
  test('zámek EN = EUR', same(zam.zamekMenaOdeslani(v), { jazyk: 'en', mena: 'EUR' }));
  v.zamek.mena = 'CZK';
  test('podvržená dvojice (en + CZK) = CZK', same(zam.zamekMenaOdeslani(v), cz));
  v.zamek.mena = 'EUR'; v.zamek.zamceno = false;
  test('odemčená varianta = CZK', same(zam.zamekMenaOdeslani(v), cz));
}
console.log('\n== 3. zamekJazykServer (nový zámek na serveru) ==');
{
  let v = zamkni(novaOck(), 'nabidka', 'de'); v.zamek.mena = 'CZK';
  test('měna vždy z jazyka (de + CZK → EUR)', zam.zamekJazykServer(v) === true && v.zamek.mena === 'EUR');
  v = zamkni(novaOck(), 'nabidka'); v.zamek.jazyk = 'EN'; v.zamek.mena = 'USD';
  zam.zamekJazykServer(v);
  test('jazyk velkými písmeny → en / EUR', v.zamek.jazyk === 'en' && v.zamek.mena === 'EUR', v.zamek);
  v = zamkni(novaOck(), 'nabidka'); v.zamek.jazyk = '<script>';
  zam.zamekJazykServer(v);
  test('neplatný jazyk se zahodí', !('jazyk' in v.zamek) && !('mena' in v.zamek), v.zamek);
  v = zamkni(novaOck(), 'sod'); v.zamek.jazyk = 'en'; v.zamek.mena = 'EUR';
  zam.zamekJazykServer(v);
  test('jazyk u zámku smlouvou se zahodí', !('jazyk' in v.zamek), v.zamek);
  const z = novaOck(); z.varianty[0].data.cenik.kurzEurKc = 0;
  v = zamkni(z, 'nabidka', 'fr');
  zam.zamekJazykServer(v);
  test('eura bez kurzu zámku se zahodí (bez kurzu eurová nabídka nevznikne)', !('jazyk' in v.zamek), v.zamek);
  v = zamkni(novaOck(), 'nabidka', 'cz');
  test('platný český zámek beze změny', zam.zamekJazykServer(v) === false && v.zamek.mena === 'CZK');
}

/* ---------- 4. PODKLAD OCK ---------- */
console.log('\n== 4. podklad OCK ==');
{
  const zStary = novaOck(); zamkni(zStary, 'nabidka');
  const zCz = novaOck(); zamkni(zCz, 'nabidka', 'cz');
  const a = strana(zStary, 'ock'), b = strana(zCz, 'ock');
  test('CZ beze změny: podklad českého zámku = podklad starého zámku (na znak)', JSON.stringify(a) === JSON.stringify(b) && a.mena === 'CZK', [a.cena, b.cena]);
  const v = zStary.varianty[0];
  const cenaKc = G.cenaNabidkyOck(G.vypocetZ(v, JEKLY), v.data.sleva, v.data.zaokr).cena;
  test('CZ: cena v Kč = cena nabídky (cenaNabidkyOck)', a.cena === cenaKc && cenaKc > 0, [a.cena, cenaKc]);

  const zDe = novaOck(); zamkni(zDe, 'nabidka', 'de');
  const d = strana(zDe, 'ock');
  const eur = Math.ceil(cenaKc / KURZ);
  test('DE OCK: měna EUR', d.mena === 'EUR', d);
  test('DE OCK: cena bez DPH v eurech = celá eura nahoru z ceny po slevě (kurz zámku)', d.cena === eur, [d.cena, eur]);
  const papir = NO.nabidkaData(zDe, zDe.varianty[0], JEKLY, 'de').placeholders;
  test('DE OCK: cena = {{CENA_BEZ_DPH}} na papíře (nepodmíněně, revize N1)', /€/.test(papir.CENA_BEZ_DPH)
    && String(papir.CENA_BEZ_DPH).replace(/\D/g, '') === String(eur), [papir.CENA_BEZ_DPH, eur]);
  /* Kurz ze zámku: dnešní ceník s jiným kurzem eura nezmění. */
  zDe.varianty[0].data.cenik.kurzEurKc = 50;
  test('DE OCK: změna kurzu v ceníku po odeslání eura nemění (kurz zámku)', strana(zDe, 'ock').cena === eur);
  /* Ostatní údaje podkladu (krycí list, ATYP) beze změny proti CZ. */
  const bezCeny = (x) => { const k = kopie(x); delete k.cena; delete k.mena; return JSON.stringify(k); };
  test('DE OCK: pole krycího listu a ATYP jako u CZ (mění se jen cena a měna)', bezCeny(d) === bezCeny(a));
}

/* ---------- 4b. VÍC ŠACHET + SLEVA (revize Fable N1) ---------- */
console.log('\n== 4b. víc šachet + sleva ==');
{
  const E = require('./engine.js');
  const zVs = (jazyk) => {
    const z = novaOck();
    const v = z.varianty[0];
    v.data.ock.nazev = 'Výtah A';
    const zB = Object.assign(kopie(E.DEFAULT_ZADANI), { prejezd: 3.3, zdvih: 17.325, prohluben: 1.2, sirka: 2.4, hloubka: 2.1, nastupiste: 6,
      typSachty: 'interiérová', profily: kopie(E.PROFILY_VYCHOZI['interiérová']) });
    v.data.ock.dalsi = [{ id: 's_b', nazev: 'Výtah B', ks: 2, zadani: zB }];
    v.data.sleva = { procenta: 5, stav: 'schváleno automaticky', role: 'Obchodník' };
    zamkni(z, 'nabidka', jazyk);
    return z;
  };
  const zCz = zVs('cz'), zDe = zVs('de');
  const c = strana(zCz, 'ock'), d = strana(zDe, 'ock');
  const pCz = NO.nabidkaData(zCz, zCz.varianty[0], JEKLY, 'cz').placeholders;
  const pDe = NO.nabidkaData(zDe, zDe.varianty[0], JEKLY, 'de').placeholders;
  const naPapire = (p) => String(p.CENA_BEZ_DPH_CELKEM || p.CENA_BEZ_DPH);
  const cislo = (t) => +String(t).replace(/[^\d,]/g, '').replace(',', '.');
  const dDe = NO.nabidkaData(zDe, zDe.varianty[0], JEKLY, 'de');
  test('VS + sleva: opravdu víc šachet (2 typy) a platná sleva 5 %', Array.isArray(dDe.sachty) && dDe.sachty.length === 2
    && G.slevaPodil(zDe.varianty[0].data.sleva) === 0.05, [dDe.sachty && dDe.sachty.length]);
  test('VS + sleva CZ: cena v Kč = CENA CELKEM na papíře', c.mena === 'CZK' && Math.abs(c.cena - cislo(naPapire(pCz))) < 0.01, [c.cena, naPapire(pCz)]);
  test('VS + sleva DE: cena v EUR = CENA CELKEM na papíře (€)', d.mena === 'EUR' && /€/.test(naPapire(pDe)) && d.cena === cislo(naPapire(pDe)), [d.cena, naPapire(pDe)]);
  test('VS + sleva DE: eura = celá eura nahoru z ceny po slevě v Kč', d.cena === Math.ceil(c.cena / KURZ), [d.cena, c.cena]);
}

/* ---------- 5. PODKLAD PROJ ---------- */
console.log('\n== 5. podklad PROJ ==');
{
  const zStary = novaProj(); zamkni(zStary, 'nabidkaProj');
  const zCz = novaProj(); zamkni(zCz, 'nabidkaProj', 'cz');
  const a = strana(zStary, 'proj'), b = strana(zCz, 'proj');
  test('CZ PROJ beze změny: podklad českého zámku = starého (na znak)', JSON.stringify(a) === JSON.stringify(b) && a.mena === 'CZK' && a.cena > 0, a);
  test('CZ PROJ: Platby v Kč (pojistka platby)', !!a.platby && Object.keys(a.platby).length > 0, a.platby);

  const zEn = novaProj(); zamkni(zEn, 'nabidkaProj', 'en');
  const e = strana(zEn, 'proj');
  const v = zEn.varianty[0];
  const papir = NP.nabidkaProjData(zEn, v, 'en');
  test('EN PROJ: měna EUR', e.mena === 'EUR', e);
  test('EN PROJ: cena = celkem bez DPH nabídky v eurech (souhrn.bezDph)', e.cena === papir.souhrn.bezDph && e.cena > 0, [e.cena, papir.souhrn.bezDph]);
  test('EN PROJ: cena v eurech ≈ cena v Kč / kurz (ne koruny)', Math.abs(e.cena - a.cena / KURZ) <= 9 && e.cena < a.cena / 2, [e.cena, a.cena]);
  const pl = NP.nabidkaProjPlatby(zEn, v, 'en');
  const ocek = PDN.pdnPlatby(pl, true);
  test('EN PROJ: Platby 1–8 v eurech = dopočet eurového plánu', !!e.platby && JSON.stringify(e.platby) === JSON.stringify(ocek.platby), [e.platby, ocek && ocek.platby]);
  const soucet = Object.values(e.platby).reduce((x, y) => x + y, 0) + (e.platbyMimo || []).reduce((x, y) => x + y.castka, 0);
  test('EN PROJ: součet Plateb + mimo = celkem bez DPH v eurech', Math.round(soucet * 100) === Math.round(e.cena * 100), [soucet, e.cena]);
  test('EN PROJ: text kalendáře v eurech', /€/.test(e.kalendar) && !/Kč/.test(e.kalendar), e.kalendar);
  test('pdnPlatby: eurový plán do korunového zápisu nepustí', PDN.pdnPlatby(pl) === null && PDN.pdnPlatby(pl, false) === null);
  const plCz = NP.nabidkaProjPlatby(zStary, zStary.varianty[0], 'cz');
  test('pdnPlatby: korunový plán do eurového zápisu nepustí', PDN.pdnPlatby(plCz, true) === null && !!PDN.pdnPlatby(plCz));
  v.data.proj.cenik.kurzEurKc = 50;
  test('EN PROJ: změna kurzu v ceníku po odeslání eura nemění', strana(zEn, 'proj').cena === e.cena);
}

/* ---------- 6. PŘEVOD ---------- */
console.log('\n== 6. převod do těla PATCH ==');
(async () => {
  const PRE = await import('../netlify/lib/pd_prevod.mjs');
  const { POLE_DEALU, pdHashZNazvu } = await import('../netlify/lib/pd_mapa.mjs');
  const zEn = novaProj(); zamkni(zEn, 'nabidkaProj', 'en');
  const e = strana(zEn, 'proj');
  const defs = POLE_DEALU.filter((d) => d.prevod === 'platba');
  const mapa = Object.fromEntries(defs.map((d) => [d.klic, pdHashZNazvu(d.nazev)]));
  const popisy = Object.fromEntries(defs.map((d) => [d.klic, { typ: 'monetary', volby: null, zapisovatelne: true }]));
  const z = PRE.pdZapisDealu(defs, { proj: e }, { mapa, popisy }, { mena: 'CZK' });
  const castky = Object.values(z.custom_fields);
  test('převod: hodnota dealu v EUR', z.deal.currency === 'EUR' && z.deal.value === e.cena, z.deal);
  test('převod: Platby jako částky v EUR', castky.length > 0 && castky.every((c) => c && c.currency === 'EUR'), castky);
  const zCz = novaProj(); zamkni(zCz, 'nabidkaProj', 'cz');
  const c = PRE.pdZapisDealu(defs, { proj: strana(zCz, 'proj') }, { mapa, popisy }, { mena: 'CZK' });
  test('převod CZ: hodnota dealu i Platby v CZK (beze změny)', c.deal.currency === 'CZK' && Object.values(c.custom_fields).every((x) => x.currency === 'CZK'), c);
  /* ---------- 7. UI: potvrzení změny měny ---------- */
  console.log('\n== 7. UI karty odeslání / prodeje ==');
  global.esc = global.esc || ((x) => String(x).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'));
  const UI = require('./ui/odeslani_pd_ui.js');
  const d = { zmenaMeny: { z: 'CZK', na: 'EUR' } };
  test('UI: bez změny měny žádné zaškrtávátko, nic neblokuje', UI.pdMenaPotvrzeniHtml({}, 'x', 'f') === '' && !UI.pdMenaBlokuje({})
    && JSON.stringify(UI.pdMenaTelo({})) === '{}');
  test('UI: změna měny → zaškrtávátko „CZK → EUR“, zápis blokovaný, tělo bez potvrzení',
    /Potvrzuji změnu měny dealu CZK → EUR/.test(UI.pdMenaPotvrzeniHtml(d, 'odeslPdMena', 'odeslPdMena')) && UI.pdMenaBlokuje(d)
    && JSON.stringify(UI.pdMenaTelo(d)) === '{}');
  d.menaPotvrzena = true;
  test('UI: po zaškrtnutí zápis povolen a tělo nese potvrzeniMeny: EUR', !UI.pdMenaBlokuje(d) && UI.pdMenaTelo(d).potvrzeniMeny === 'EUR'
    && /Volba" checked\s/.test(UI.pdMenaPotvrzeniHtml(d, 'odeslPdMena', 'odeslPdMena')));
  console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL výjimka', e && e.stack); process.exit(1); });
