/* ============================================================
 * KLP — KL-N1 (#844): Prodáno u víc zákazníků na zakázce otevřené JEN KE ČTENÍ
 * (rozhodnutí J. V. 1. 12. 2026). Prodáno je povolená akce nad odeslanou
 * nabídkou — u jednoho zákazníka (prodejUiProdej → prodUiUloz s výjimkou
 * onlineJenProdej) projde bez dialogu klonu. U víc zákazníků karta Zákazníci
 * (vzProdejOtevri → vzProdejPotvrd) i krycí list (vzProdejZKryciho) dřív
 * volaly vzStop → zamekCteniStop → zamekUpozorni („pokračovat v klonu
 * varianty“) a prodej se neprovedl.
 *
 * Harness: skutečné jádro (src/*.js) + skutečné ui/vice_zakazniku_ui.js;
 * aplikace jen ve stubech. prodUiUloz napodobuje skutečnou podmínku zámku
 * čtení (sod_ui.js): v režimu čtení projde jen jediná změna = záznam prodeje
 * (skutečná prodJedinaZmena nad uloženou verzí).
 *  A) zámek čtení, 2 zákazníci, Prodáno B z karty → prodáno B, výměna řídícího,
 *     žádný dialog klonu, žádná nová varianta, uložení jako jen-prodej;
 *  B) totéž z krycího listu (vzProdejZKryciho);
 *  C) náhled za jiného uživatele dál zastaví (nahledStop);
 *  D) vypnutá funkce víc zákazníků dál zastaví s větou;
 *  E) Odemknout prodej (prodOdemkni) po prodeji B v režimu čtení = jediná změna;
 *  F) prodej B + jiná neuložená změna v režimu čtení → neuloží se, vrátí se
 *     zakázka (vzObnov), žádný klon;
 *  G) revize poradce U1.1: prodej B + změna KL / jiná varianta / hlavička /
 *     další zákazník / přepnutí řídící varianty → skutečná prodJedinaZmena = ne.
 * Pojistka: před opravou (vzProdejOtevri / vzProdejPotvrd volaly vzStop)
 * A, B selžou — zavolá se zamekCteniStop a VZ_UI.prodej zůstane null.
 * Spuštění: node src/test_klp_n1_prodej_cteni.js
 * ============================================================ */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const CORE = ['build_info.js', 'nazvy_souboru.js', 'preklad.js', 'format.js', 'engine.js', 'vice_sachet.js', 'engine_proj.js', 'techspec.js',
  'zakazka.js', 'uloziste.js', 'retence_zaloh.js', 'zamek.js', 'vice_zakazniku.js', 'seznam.js', 'archiv.js', 'docxgen.js', 'xlsx.js', 'dokumenty.js',
  'sleva.js', 'schvalovani.js', 'zaokrouhleni.js', 'marze.js', 'kontroly.js', 'ares.js', 'poznamky.js', 'protokol.js', 'firma.js',
  'zpracovatel.js', 'podminky.js', 'plan_plateb.js', 'nabidka.js', 'nabidka_proj.js', 'sod.js', 'kryci.js', 'kryci_proj.js',
  'objednane.js', 'controlling.js'];
CORE.forEach(f => { const m = require(path.join(__dirname, f)); if (m && typeof m === 'object') Object.assign(global, m); });
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const J = JSON.parse(fs.readFileSync(path.join(__dirname, 'jekly.json'), 'utf8'));

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n + (info === undefined ? '' : '  ' + JSON.stringify(info).slice(0, 500))); } };

/* ---------- stuby aplikace (globální, UI soubor je čte přes typeof) ---------- */
const ST = { hl: [], klon: 0, cteniStop: 0, uloz: [], render: 0, nahled: false, zap: true };
global.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
global.escJs = s => global.esc(String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"));
global.render = () => { ST.render++; };
global.hlaska = t => { ST.hl.push(String(t)); return Promise.resolve(); };
global.potvrd = () => Promise.resolve(true);
global.dotaz = () => Promise.resolve('');
global.viceZakaznikuZapnuto = () => ST.zap;
global.jeAdminOnline = () => false;
global.nahledAktivni = () => ST.nahled;
global.nahledStop = () => { if (ST.nahled) { ST.hl.push('náhled'); return true; } return false; };
global.ZAMEK_CTENI = { zamceno: false };
global.zamekCteniJe = () => !!global.ZAMEK_CTENI.zamceno;
global.zamekCteniZapni = () => { global.ZAMEK_CTENI.zamceno = true; };
/* Skutečný zamekCteniStop u zamčené varianty otevře dialog klonu — tady jen počítadlo. */
global.zamekCteniStop = () => { if (!global.zamekCteniJe()) return false; ST.cteniStop++; ST.klon++; return true; };
global.zamekUpozorni = () => { ST.klon++; return Promise.resolve(); };
global.zamekKlonUI = () => { ST.klon++; };
global.prepniTab = () => {};
global.TAB = 'kalk';
global.setTimeout = (f) => 0;
global.document = { getElementById: () => null };
global.syncVarianta = () => {};
global.onlineZmenaUzivatele = () => {};
global.progZprava = () => {};
global.prodUiRole = () => 'Obchodník';
global.prodUiSmiOdemknout = () => false;
global.PROD_UI = { info: '', infoZak: null };
global.ONLINE_STAV = { ja: { email: 'obchodnik@priklad.cz', role: 'Obchodník' }, soubor: '', posledni: '' };
/* Skutečná podmínka prodUiUloz (sod_ui.js): v režimu čtení jen jediná změna = prodej. */
global.onlineJenProdej = () => !!global.ONLINE_STAV.posledni && prodJedinaZmena(JSON.stringify(global.ZAK), global.ONLINE_STAV.posledni);
global.prodUiUloz = async () => {
  const jen = global.onlineJenProdej();
  ST.uloz.push({ cteni: global.zamekCteniJe(), jenProdej: jen });
  if (global.zamekCteniJe() && !jen) return { ok: false, duvod: 'jiné neuložené změny' };
  global.ONLINE_STAV.posledni = JSON.stringify(global.ZAK);
  return { ok: true, duvod: '' };
};
global.ZAK = null;
global.aktivniVarianta = z => (z.varianty || []).find(v => String(v.id) === String(z.aktivni)) || z.varianty[0];
vm.runInThisContext(fs.readFileSync(path.join(__dirname, 'ui/vice_zakazniku_ui.js'), 'utf8'), { filename: 'ui/vice_zakazniku_ui.js' });
/* Háček po prodeji (Pipedrive) je mimo rozsah — offline nic. */
global.vzPoProdeji = async () => null;

const UD = { B: { objednatel: 'Zkušební Beta s.r.o.', adresaObjednatele: 'Betová 2, Kdesi', ico: '11112222', dic: '', kontakt: 'Osoba Beta' } };
const ZAD = { prejezd: 3.3, zdvih: 12, prohluben: 1.2, sirka: 1.6, hloubka: 2.1, nastupiste: 4 };
const TED = new Date().toISOString();
let cisloN = 9840;
function zakazka(vlastniB) {
  const z = novaZakazka();
  Object.assign(z, { cislo: '2026 - OPR - CN - ' + (cisloN++), nazevAkce: 'Zkušební akce KLP', adresa: 'Stavba 1, Kdesi',
    objednatel: 'Zkušební Alfa s.r.o.', adresaObjednatele: 'Alfová 1, Kdesi', ico: '55556666', kontakt: 'Osoba Alfa', autor: 'obchodnik@priklad.cz' });
  const v = z.varianty[0];
  Object.assign(v.data.ock.zadani, ZAD);
  v.data.ock.fixes = true;
  const r = vzPridej(z, UD.B, { kdo: 'test', kdy: TED, vlastni: !!vlastniB });
  if (!r.ok) throw new Error(r.chyba);
  return z;
}
function tiskni(z, v, id) {
  const prvni = !variantaUzamcena(v);
  const info = { typ: 'nabidka', kdo: 'obchodnik@priklad.cz', kdy: TED, cislo: variantaCislo(z, v) };
  if (prvni) { info.vysledek = zamekVysledekSpocti(v, J, 'klp'); info.snimek = zamekSnimekSpocti(v); }
  info.zakaznik = vzRazitkoSnimek(z, id, v);
  return zamkniVariantu(v, info);
}
/* Uložená (odeslaná oběma) zakázka otevřená z přehledu jen ke čtení. */
function otevri(vlastniB) {
  const z = zakazka(vlastniB);
  const v1 = z.varianty[0];
  tiskni(z, v1, 'z1');
  if (vlastniB) tiskni(z, z.varianty.find(v => v.id === vzZakaznik(z, 'z2').varianta), 'z2');
  else tiskni(z, v1, 'z2');
  global.ZAK = z;
  global.ONLINE_STAV.posledni = JSON.stringify(z);
  global.ZAMEK_CTENI.zamceno = true;
  Object.assign(ST, { hl: [], klon: 0, cteniStop: 0, uloz: [], nahled: false, zap: true });
  return z;
}
const nic = (s) => s.klon === 0 && s.cteniStop === 0;

(async () => {
  /* ---------- A) karta Zákazníci, sdílená varianta ---------- */
  {
    const z = otevri(false);
    const pocet = z.varianty.length;
    vzProdejOtevri('z2');
    test('A vzProdejOtevri v režimu čtení: otevře potvrzení (žádný dialog klonu)', VZ_UI.prodej && VZ_UI.prodej.id === 'z2' && nic(ST), { p: VZ_UI.prodej, ST });
    await vzProdejPotvrd(true);
    const p = prodStav(z);
    test('A Prodáno B: prodaná varianta, prodano.zakaznik = z2, řídící = B', !!p && p.prodano.zakaznik === 'z2' && vzRidiciId(z) === 'z2', p && p.prodano);
    test('A žádný klon, žádná nová varianta', nic(ST) && z.varianty.length === pocet, { ST, n: z.varianty.length });
    test('A uloženo v režimu čtení jako jediná změna = prodej (onlineJenProdej)', ST.uloz.length === 1 && ST.uloz[0].cteni && ST.uloz[0].jenProdej, ST.uloz);
    test('A zakázka zůstává jen ke čtení (zámek čtení prodej neodemyká)', zamekCteniJe() === true);
  }
  /* ---------- A2) vlastní varianta B ---------- */
  {
    const z = otevri(true);
    vzProdejOtevri('z2');
    await vzProdejPotvrd(true);
    const p = prodStav(z);
    test('A2 vlastní varianta B: prodáno B, bez klonu, uloženo jako jen-prodej',
      !!p && p.prodano.zakaznik === 'z2' && nic(ST) && ST.uloz.length === 1 && ST.uloz[0].jenProdej, { p: p && p.prodano, ST });
  }
  /* ---------- B) z krycího listu ---------- */
  {
    const z = otevri(false);
    vzOtevrenyId();   // naváže VZ_UI na otevřenou zakázku
    VZ_UI.otevreny = 'z2';
    const vzal = vzProdejZKryciho(aktivniVarianta(z));
    test('B vzProdejZKryciho v režimu čtení: karta převzala prodej, potvrzení otevřené, bez klonu',
      vzal === true && VZ_UI.prodej && VZ_UI.prodej.id === 'z2' && nic(ST), { p: VZ_UI.prodej, ST });
    await vzProdejPotvrd(true);
    test('B prodáno B z krycího listu', !!prodStav(z) && prodStav(z).prodano.zakaznik === 'z2' && nic(ST));
  }
  /* ---------- C) náhled za jiného uživatele ---------- */
  {
    const z = otevri(false);
    ST.nahled = true;
    vzProdejOtevri('z2');
    test('C náhled: potvrzení se neotevře, hláška náhledu', !VZ_UI.prodej && ST.hl.includes('náhled'));
    VZ_UI.prodej = { id: 'z2', varianta: z.varianty[0].id };
    await vzProdejPotvrd(true);
    test('C náhled: Prodáno nic neprodá', !prodStav(z) && ST.uloz.length === 0);
  }
  /* ---------- D) vypnutá funkce ---------- */
  {
    const z = otevri(false);
    ST.zap = false;
    vzProdejOtevri('z2');
    test('D VYP: potvrzení se neotevře, věta o vypnuté funkci', !VZ_UI.prodej && ST.hl.some(t => /vypnut/i.test(t)) && nic(ST), ST.hl);
    VZ_UI.prodej = { id: 'z2', varianta: z.varianty[0].id };
    await vzProdejPotvrd(true);
    test('D VYP: nic neprodáno', !prodStav(z));
  }
  /* ---------- E) odemčení prodeje po prodeji B, jen ke čtení ---------- */
  {
    const z = otevri(false);
    vzProdejOtevri('z2');
    await vzProdejPotvrd(true);
    const p = prodStav(z);
    const chyba = prodOdemkni(z, p.v, 'Zkušební důvod odemčení', { kdo: 'vedouci@priklad.cz', role: 'Vedoucí' });
    test('E odemčení prodeje (model) bez chyby', !chyba, chyba);
    test('E odemčení prodeje v režimu čtení = jediná změna (prodUiUloz ho uloží bez klonu)', onlineJenProdej() === true);
  }
  /* ---------- F) prodej + jiná změna v režimu čtení ---------- */
  {
    const z = otevri(false);
    z.nazevAkce = 'Jiná neuložená změna';
    vzProdejOtevri('z2');
    await vzProdejPotvrd(true);
    test('F prodej s jinou neuloženou změnou: neuloží se, prodej vrácen, bez klonu',
      !prodStav(z) && vzRidiciId(z) === 'z1' && nic(ST) && ST.hl.some(t => /Prodej se neuložil/.test(t)), { hl: ST.hl, ST });
  }
  /* ---------- G) U1.1 poradce: jiné změny spolu s prodejem B (skutečná prodJedinaZmena) ---------- */
  for (const [popis, zmen] of [
    ['pole krycího listu prodávané varianty', z => { const v = z.varianty[0]; v.data.kryci = v.data.kryci || { hodnoty: {} };
      v.data.kryci.hodnoty = v.data.kryci.hodnoty || {}; v.data.kryci.hodnoty.zaloha1 = '99 % – podstrčeno'; }],
    ['jiná varianta (nová neodeslaná)', z => { z.varianty.push(Object.assign(JSON.parse(JSON.stringify(z.varianty[0])), { id: 'vjina', nazev: 'Jiná', zamek: null, ridici: false, prodano: undefined })); }],
    ['hlavička — kontakt řídícího', z => { z.kontakt = 'Podstrčený kontakt'; }],
    ['údaje dalšího zákazníka', z => { const d = (z.dalsiZakaznici || [])[0]; if (d && d.hlavicka) d.hlavicka.kontakt = 'Podstrčený'; }],
  ]) {
    const z = otevri(true);
    zmen(z);
    vzProdejOtevri('z2');
    await vzProdejPotvrd(true);
    test('G prodej B + ' + popis + ' v režimu čtení: neuloží se, bez klonu',
      !prodStav(z) && nic(ST) && ST.uloz.length === 1 && !ST.uloz[0].jenProdej && ST.hl.some(t => /Prodej se neuložil/.test(t)), { hl: ST.hl, uloz: ST.uloz });
  }
  {
    /* přepnutí řídící varianty na neprodanou spolu s prodejem — model přímo */
    const z = otevri(true);
    const ulozeno = ONLINE_STAV.posledni;
    const r = vzProdej(z, 'z2', objDnes(), { kdo: 'obchodnik@priklad.cz', role: 'Obchodník' });
    const jina = z.varianty.find(v => !v.prodano);
    z.varianty.forEach(v => { v.ridici = v === jina; });
    /* Přepnutí řídící na neprodanou se neprosadí: prodaná varianta je vždy
     * řídící (PR #563) — srovnání i server (prodRidiciSrovnej) ji vrátí. */
    const k = JSON.parse(JSON.stringify(z)); prodRidiciSrovnej(k);
    test('G prodej B + přepnutí řídící varianty na neprodanou: srovná se zpět na prodanou (nic jiného se neuloží)',
      r.ok && k.varianty.find(v => v.ridici).prodano && prodJedinaZmena(JSON.stringify(k), ulozeno) === true);
  }
  /* ---------- H) KL-N2: prázdné SoD údaje vítěze v potvrzení ---------- */
  {
    const z = otevri(true);
    const vB = z.varianty.find(v => v.id === vzZakaznik(z, 'z2').varianta);
    vB.data.kryci = { hodnoty: { objKopie1: 'kopie.alfa@priklad.cz' }, vzVlastnik: { objKopie1: 'z1' } };
    const p1 = vzProdejSodPrazdna(z, 'z2');
    test('H vítěz B: prázdné SoD údaje včetně Faktur v kopii 1 (hodnota patří A)', p1.includes('Faktury v kopii na (1)') && p1.includes('Druhý podepisující za zákazníka — jméno'), p1);
    vzKlZapisRucni(vB.data.kryci, z, 'z2', 'objKopie1', 'kopie.beta@priklad.cz');
    test('H po doplnění u B se Faktury v kopii 1 nehlásí', !vzProdejSodPrazdna(z, 'z2').includes('Faktury v kopii na (1)'), [vB.data.kryci, vzProdejSodPrazdna(z, 'z2')]);
    test('H nesmyslný zákazník = []', vzProdejSodPrazdna(z, 'z9').length === 0);
    /* KLP2 (#859, K73-N2): sdílené pole (místo plnění, denní pokuta) zapsané za řídícího A
     * platí pro všechny zákazníky varianty — potvrzení ho vítězi B nehlásí jako prázdné
     * (dřív ho četlo pravidlem polí zákazníka). */
    vB.data.kryci.hodnoty.sodMistoPlneni = 'bytový dům'; vB.data.kryci.hodnoty.sodPokutaDenni = '1 000 Kč';
    const p2 = vzProdejSodPrazdna(z, 'z2');
    test('KLP2 H sdílená pole vyplněná za A: potvrzení B je nehlásí jako prázdná', !p2.includes('Místo plnění — druh stavby')
      && !p2.some(x => /^Pokuta za prodlení zákazníka/.test(x)), p2);
    delete vB.data.kryci.hodnoty.sodMistoPlneni;
    vB.data.kryci.zmrazeno = { sodMistoPlneni: 'rodinný dům' };
    test('KLP2 H sdílené pole ze snímku zámku: nehlásí se', !vzProdejSodPrazdna(z, 'z2').includes('Místo plnění — druh stavby'));
    delete vB.data.kryci.zmrazeno; delete vB.data.kryci.hodnoty.sodPokutaDenni;
    test('KLP2 H prázdné sdílené pole se dál hlásí', vzProdejSodPrazdna(z, 'z2').includes('Místo plnění — druh stavby'));
    /* KLP2 (J. V. 3. 12., varianta a): režim DPH ve smlouvě je pole zákazníka, ostatní smluvní podmínky sdílené. */
    const pole = (id) => KRYCI_SEKCE.reduce((a, s) => a || s.pole.find(x => x && x.id === id), null);
    test('KLP2 sodDphRezim je pole zákazníka; místo plnění, pokuta a splatnost ne', pole('sodDphRezim').zakaznikPole === true
      && !pole('sodMistoPlneni').zakaznikPole && !pole('sodPokutaDenni').zakaznikPole && !pole('splatnostDni').zakaznikPole);
    /* KLP2 R1 (J. V. 3. 12. 2026, varianta a): režim DPH BEZ značky vlastníka (stará data) platí
     * jako sdílený pro všechny zákazníky; po zákaznících se čte jen hodnota se značkou. */
    const kd = { hodnoty: { sodDphRezim: 'česká DPH v zákonné sazbě' } };
    test('KLP2 R1 ruční režim DPH bez značky vlastníka platí pro A i B (sdílený, stará data)', vzKlRucni(kd, 'z1', 'sodDphRezim') === 'česká DPH v zákonné sazbě'
      && vzKlRucni(kd, 'z2', 'sodDphRezim') === 'česká DPH v zákonné sazbě');
    const kz = { hodnoty: { sodDphRezim: 'česká DPH v zákonné sazbě' }, vzVlastnik: { sodDphRezim: 'z1' } };
    test('KLP2 R1 se značkou z1 patří jen A', vzKlRucni(kz, 'z1', 'sodDphRezim') === 'česká DPH v zákonné sazbě' && vzKlRucni(kz, 'z2', 'sodDphRezim') === undefined);
    test('KLP2 R1 tiskový pohled B sdílenou hodnotu bez značky nesmaže, hodnotu se značkou z1 ano',
      vzKlJenZakaznika(kd, 'kryci', 'z2').hodnoty.sodDphRezim === 'česká DPH v zákonné sazbě'
      && (vzKlJenZakaznika(kz, 'kryci', 'z2').hodnoty || {}).sodDphRezim === undefined);
    /* KLP3 D5 (dorevize FABLE 3): úklid po odebrání zákazníků (zbude z2) sdílený režim DPH bez značky nesmaže;
     * jiné pole zákazníka bez značky (patří z1) a režim DPH se značkou z1 ano. */
    const jinePole = Array.from(vzKlPoleZakaznika('kryci')).find((k) => k !== 'sodDphRezim');
    const uklid = (kl) => { const zz = { varianty: [{ data: { kryci: kl } }] }; vzKlUklid(zz, 'z2'); return zz.varianty[0].data.kryci.hodnoty || {}; };
    const hd = uklid({ hodnoty: { sodDphRezim: 'česká DPH v zákonné sazbě', [jinePole]: 'hodnota A' } });
    test('KLP3 D5 vzKlUklid (zbude z2): sdílený režim DPH bez značky zůstane, jiné pole zákazníka bez značky se smaže',
      hd.sodDphRezim === 'česká DPH v zákonné sazbě' && hd[jinePole] === undefined, [jinePole, hd]);
    const hz = uklid({ hodnoty: { sodDphRezim: 'česká DPH v zákonné sazbě' }, vzVlastnik: { sodDphRezim: 'z1' } });
    test('KLP3 D5 vzKlUklid (zbude z2): režim DPH se značkou z1 se smaže', hz.sodDphRezim === undefined, hz);
  }
  /* ---------- H2) KLP2 R1 scénář revize FABLE 3: prodáno B, stará hodnota bez vlastníka ---------- */
  {
    const z = otevri(false);
    vzProdejOtevri('z2');
    await vzProdejPotvrd(true);
    const v = z.varianty.find(x => x && x.prodano && x.prodano.zakaznik === 'z2');
    test('H2 příprava: prodáno B, řídící B, varianta zamčená', !!v && vzRidiciId(z) === 'z2' && variantaUzamcena(v), v && v.prodano);
    const ceska = KRYCI_DPH_REZIMY.find(x => /česk/i.test(x));
    /* Data jako ze sestavení před KLP2: volba vítěze B po prodeji uložená bez značky vlastníka. */
    v.data.kryci = v.data.kryci || { hodnoty: {} };
    v.data.kryci.hodnoty = v.data.kryci.hodnoty || {};
    v.data.kryci.hodnoty.sodDphRezim = ceska;
    if (v.data.kryci.vzVlastnik) delete v.data.kryci.vzVlastnik.sodDphRezim;
    if (v.data.kryci.zmrazeno) delete v.data.kryci.zmrazeno.sodDphRezim;
    const pohledB = vzTiskPohled(z, 'z2', v);
    const rezimB = kryciPoleHodnota(pohledB, v, 'sodDphRezim');
    const ph = sodDphSymboly({}, rezimB, '', 'cz');
    test('H2 dotisk SoD B: režim DPH = česká DPH (jako před KLP2), věta o české DPH', rezimB === ceska
      && ph.SOD_DPH_REZIM === SOD_DPH_VETY.ceska, [rezimB, ph.SOD_DPH_REZIM]);
    test('H2 dotisk SoD B nehází „není zvolený režim DPH“', sodDphZabrana(pohledB, v) === '', sodDphZabrana(pohledB, v));
    /* vzKlZafixuj: zamčená varianta zůstává beze značky (doklad), nezamčená dostane značku z1. */
    vzKlZafixuj(z);
    test('H2 vzKlZafixuj zamčenou variantu nemění (hodnota dál sdílená)', !(v.data.kryci.vzVlastnik && v.data.kryci.vzVlastnik.sodDphRezim));
    const zn = { varianty: [{ id: 'vx', data: { kryci: { hodnoty: { sodDphRezim: ceska } } } }] };
    vzKlZafixuj(zn);
    test('H2 vzKlZafixuj nezamčené variantě připíše značku z1', zn.varianty[0].data.kryci.vzVlastnik && zn.varianty[0].data.kryci.vzVlastnik.sodDphRezim === 'z1', zn.varianty[0].data.kryci);
  }
  /* ---------- I) N1 revize Fable: ruční hodnoty KL jen existujících zákazníků (server) ---------- */
  {
    const z = otevri(true);
    const stara = JSON.parse(JSON.stringify(z));
    const k = JSON.parse(JSON.stringify(z)); const kv = k.varianty[0];
    kv.data.kryci = kv.data.kryci || { hodnoty: {} }; kv.data.kryci.hodnotyZakaznika = { z9: { objKopie1: 'nikdo@priklad.cz' } };
    const r = vzServerKlHodnoty(stara, k, {});
    test('I server: ruční hodnota KL pod neexistujícím zákazníkem z9 → 400', !!r && r.status === 400 && /z9/.test(r.chyba), r);
    const k2 = JSON.parse(JSON.stringify(z)); const kv2 = k2.varianty[0];
    kv2.data.kryci = kv2.data.kryci || { hodnoty: {} }; kv2.data.kryci.hodnotyZakaznika = { z2: { objKopie1: 'beta@priklad.cz' } };
    test('I server: ruční hodnota KL existujícího zákazníka z2 projde', vzServerKlHodnoty(stara, k2, {}) === null);
    const st2 = JSON.parse(JSON.stringify(k)); const k3 = JSON.parse(JSON.stringify(k));
    test('I server: hodnoty odstraněného zákazníka beze změny proti uložené verzi projdou (doklad)', vzServerKlHodnoty(st2, k3, {}) === null);
    k3.varianty[0].data.kryci.hodnotyZakaznika.z9.objKopie1 = 'zmena@priklad.cz';
    test('I server: jejich změna → 400', !!vzServerKlHodnoty(st2, k3, {}));
    test('I obnova: kontrola se neuplatní', vzServerKlHodnoty(stara, k, { obnova: true }) === null);
  }
  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
