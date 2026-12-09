/* ===== KONTAKT ZÁKAZNÍKA PO TISKU CENOVÉ NABÍDKY (KK896, #896, J. V. 9. 12. 2026) =====
 *
 * „Umožni měnit kontakt i e-mail a tel po tisku cenové nabídky." Kontaktní osoba
 * zákazníka (jméno, telefon, e-mail v krycím listu OCK i PROJ) se do cenové
 * nabídky netiskne a podle Z1-3 / KL-N2 je po tisku volná. Zamrzala ale v chvíli,
 * kdy zámek nabídky ještě neležel na serveru (K7-K2 zmrazí celý krycí list) —
 * a když se uložení po tisku nepovedlo, zůstala zmrazená dlouho.
 *
 * Hlídá se:
 *  1) před uložením zámku je kontakt volný, firma, IČO a podmínky dál zmrazené;
 *  2) změna kontaktu se před odesláním NEVRÁTÍ — opíše se do snímku a server
 *     snímek přijme (shoda s přepočtem z dat); bez hlášky o vrácení;
 *  3) změna kontaktu spolu s podmínkou nabídky: vrátí se vše jako dřív (snímek
 *     z tisku je pravda, K7-K2) — kontakt žádnou díru do zámku neotevře;
 *  4) víc zákazníků: kontakt v hodnotách po zákaznících a značka vlastníka;
 *  5) po uložení beze změny: kontakt volný, firma a IČO volné do SoD.
 *
 * Pojistka: před opravou (v9.12.1) selže 1) „kontakt volný před uložením"
 * a 2) „kontakt se nevrátil" (zamekSnimkyVrat vracel celý krycí list).
 *
 * Spuštění: cd src && node test_kk896_kontakt_po_tisku.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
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
nacti('./podminky.js');
const FM = nacti('./firma.js');
nacti('./plan_plateb.js');
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');
const K = nacti('./kryci.js');
const KP = nacti('./kryci_proj.js');
const ULO = nacti('./uloziste.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };
const JEKLY = JSON.parse(fs.readFileSync(path.join(__dirname, 'jekly.json'), 'utf8'));
global.JEKLY = JEKLY;
global.NAST = { firma: FM.firmaDefault() };

/* Prohlížečová část (ui/zamek_ui.js): blok snímku a zamekPoTisku. */
const ui = fs.readFileSync(path.join(__dirname, 'ui', 'zamek_ui.js'), 'utf8');
const vyrez = (jm) => { const i = ui.indexOf('function ' + jm + '('); if (i < 0) return ''; const j = ui.indexOf('\n}\n', i); return ui.slice(i, j + 2); };
const blokOd = ui.indexOf('const ZAMEK_SNIMEK_NEULOZENY');
const blokDo = ui.indexOf('\n}\n', ui.indexOf('function zamekSnimkyUlozeno(')) + 3;
global.ONLINE_STAV = { ja: { email: 'obchodnik@priklad.cz' }, posledni: '' };   // přihlášeně (K8-K4)
global.ONLINE_MOZNE = true;
global.onlineMozne = () => global.ONLINE_MOZNE;
global.render = () => {};
global.porovnaniData = () => null;
global.zamekKdo = () => 'Zkušební obchodník';
global.zamekSlovnikTed = () => null;
global.buildVerze = () => 'test';
const cekaOd = ui.indexOf('const ZAMEK_POLE_CEKA');   // K8-K4: text hlášky u zmrazeného pole
const cekaText = cekaOd >= 0 ? ui.slice(cekaOd, ui.indexOf(';\n', cekaOd) + 2) : '';
vm.runInThisContext(cekaText + ui.slice(blokOd, blokDo) + vyrez('zamekPoTisku') + vyrez('zamekPoTiskuUloz'));
test('prohlížečová část snímku je v ui/zamek_ui.js', typeof global.zamekPoTisku === 'function');
const vrat = () => (typeof zamekSnimkyVrat === 'function') ? zamekSnimkyVrat() : zamekSnimkyObnov();   // eslint-disable-line no-undef
const ceka = (v) => (typeof zamekSnimekCekaNaServer === 'function') && zamekSnimekCekaNaServer(v);    // eslint-disable-line no-undef

const nova = () => {
  const z = zk.novaZakazka(); z.cislo = '2026 - OPR - CN - 5071'; z.nazevAkce = 'Ukázková akce'; z.adresa = 'Ukázková 1';
  Object.assign(z.varianty[0].data.ock.zadani, { sirka: 1.6, hloubka: 1.8, zdvih: 9, prejezd: 3.2, prohluben: 1.2, nastupiste: 4 });
  z.varianty[0].data.cenik.dph = 0.21;
  return z;
};
/* Tisk CN tak, jak ho dělá prohlížeč (zamekPoTisku). */
const tiskni = (typ) => { const v = global.ZAK.varianty[0]; global.zamekPoTisku(typ, v.id); return v; };


const KONTAKT = ['jmenoPrijmeni', 'kontaktZakaznikTel', 'kontaktZakaznikEmail'];

/* ---- 1) + 2) tisk → zámek čeká na server → změna kontaktu → odeslání ---- */
for (const [list, typ] of [['kryci', 'nabidka'], ['kryciProj', 'nabidkaProjTisk']]) {
  global.ZAK = nova(); global.ONLINE_STAV.posledni = ''; global.ONLINE_MOZNE = true;
  const v = tiskni(typ);
  test(list + ': tisk zamkl variantu se snímkem a zámek čeká na server', ZM.variantaUzamcena(v) && !!v.zamek.snimek && ceka(v));
  KONTAKT.forEach(id => test(list + ': ' + id + ' je volné i před uložením zámku', ZM.zamekKryciPoleStav(v, list, id) === 'editovatelne',
    ZM.zamekKryciPoleStav(v, list, id)));
  ['zakaznik', 'ico', 'sazbaDph'].forEach(id => test(list + ': ' + id + ' zůstává před uložením zmrazené', ZM.zamekKryciPoleStav(v, list, id) === 'zmrazeno'));
  v.data[list] = v.data[list] || { hodnoty: {} };
  v.data[list].hodnoty = v.data[list].hodnoty || {};
  v.data[list].hodnoty.kontaktZakaznikTel = '+420 000 000 111';
  v.data[list].hodnoty.kontaktZakaznikEmail = 'novy.kontakt@priklad.cz';
  v.data[list].hodnoty.jmenoPrijmeni = 'Nový Kontakt';
  const zpravy = []; global.onlineZprava = (t) => zpravy.push(String(t));
  const ids = vrat();
  delete global.onlineZprava;
  test(list + ': čekající varianta se před odesláním ohlásí', Array.isArray(ids) && ids.indexOf(v.id) >= 0);
  test(list + ': kontakt se nevrátil', v.data[list].hodnoty.kontaktZakaznikTel === '+420 000 000 111'
    && v.data[list].hodnoty.kontaktZakaznikEmail === 'novy.kontakt@priklad.cz' && v.data[list].hodnoty.jmenoPrijmeni === 'Nový Kontakt', v.data[list].hodnoty);
  test(list + ': bez hlášky o vrácení krycího listu', !zpravy.some(t => /vrátily/.test(t)), zpravy);
  test(list + ': server snímek přijme (shoda s přepočtem z dat)', JSON.stringify(ZM.zamekSnimekSpocti(v)) === JSON.stringify(v.zamek.snimek));
  test(list + ': DPH ve snímku zůstává z tisku', v.zamek.snimek.dph === 0.21);
}

/* ---- 3) kontakt + podmínka nabídky: vrátí se vše (snímek z tisku je pravda) ---- */
{
  global.ZAK = nova(); global.ONLINE_STAV.posledni = ''; global.ONLINE_MOZNE = true;
  const v = tiskni('nabidka');
  const puvodni = JSON.stringify(v.zamek.snimek);
  v.data.kryci = v.data.kryci || { hodnoty: {} };
  v.data.kryci.hodnoty = v.data.kryci.hodnoty || {};
  v.data.kryci.hodnoty.kontaktZakaznikTel = '+420 000 000 122';
  v.data.kryci.hodnoty.platebniPodminkyText = 'nové podmínky po tisku';
  const zpravy = []; global.onlineZprava = (t) => zpravy.push(String(t));
  vrat();
  delete global.onlineZprava;
  test('kontakt + podmínka: snímek se nezměnil', JSON.stringify(v.zamek.snimek) === puvodni);
  test('kontakt + podmínka: podmínka se vrátila podle snímku', v.data.kryci.hodnoty.platebniPodminkyText !== 'nové podmínky po tisku');
  test('kontakt + podmínka: srovnání se ohlásí', zpravy.some(t => /vrátily/.test(t)), zpravy);
  test('kontakt + podmínka: server snímek přijme', JSON.stringify(ZM.zamekSnimekSpocti(v)) === JSON.stringify(v.zamek.snimek));
}

/* ---- 4) víc zákazníků: hodnoty po zákaznících a značka vlastníka ---- */
{
  const a = { kryci: { hodnoty: { zaloha1: 'x', jmenoPrijmeni: 'A' }, hodnotyZakaznika: { z2: { kontaktZakaznikTel: '1' } }, vzVlastnik: { jmenoPrijmeni: 'z1' } }, dph: 0.21 };
  const b = { kryci: { vzVlastnik: {}, hodnoty: { zaloha1: 'x' } }, dph: 0.21 };
  test('VZ: snímky lišící se jen kontaktem dají týž otisk', ZM.zamekSnimekBezKontaktu(a) === ZM.zamekSnimekBezKontaktu(b),
    [ZM.zamekSnimekBezKontaktu(a), ZM.zamekSnimekBezKontaktu(b)]);
  const c = { kryci: { hodnoty: { zaloha1: 'y', jmenoPrijmeni: 'A' } }, dph: 0.21 };
  test('VZ: jiná podmínka dá jiný otisk', ZM.zamekSnimekBezKontaktu(a) !== ZM.zamekSnimekBezKontaktu(c));
  const d = { kryci: { hodnoty: { zaloha1: 'x' }, hodnotyZakaznika: { z2: { zakaznik: 'Jiná firma' } } }, dph: 0.21 };
  test('VZ: jiná firma dalšího zákazníka dá jiný otisk', ZM.zamekSnimekBezKontaktu(a) !== ZM.zamekSnimekBezKontaktu(d));
  test('VZ: jiné DPH dá jiný otisk', ZM.zamekSnimekBezKontaktu(b) !== ZM.zamekSnimekBezKontaktu(Object.assign({}, b, { dph: 0.12 })));
  test('kontaktní pole jen v krycích listech', ZM.zamekKryciKontaktPole('kryci', 'kontaktZakaznikTel')
    && ZM.zamekKryciKontaktPole('kryciProj', 'jmenoPrijmeni') && !ZM.zamekKryciKontaktPole('jiny', 'jmenoPrijmeni')
    && !ZM.zamekKryciKontaktPole('kryci', 'zakaznik') && !ZM.zamekKryciKontaktPole('kryci', 'ico'));
}

/* ---- 5) po uložení zámku: kontakt, firma i IČO volné (do SoD), podmínky ne ---- */
{
  global.ZAK = nova(); global.ONLINE_MOZNE = true;
  const v = tiskni('nabidka');
  if (typeof zamekSnimkyUlozeno === 'function') zamekSnimkyUlozeno([v.id]);   // eslint-disable-line no-undef
  global.ONLINE_STAV.posledni = JSON.stringify(global.ZAK);
  test('po uložení nic nečeká', !ceka(v));
  KONTAKT.concat(['zakaznik', 'ico']).forEach(id => test('po uložení: ' + id + ' volné', ZM.zamekKryciPoleStav(v, 'kryci', id) === 'editovatelne'));
  test('server: kontakt volný i bez prohlížeče (beze změny pravidel serveru)', ZM.zamekKryciPoleStav(v, 'kryci', 'kontaktZakaznikTel') === 'editovatelne');
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
