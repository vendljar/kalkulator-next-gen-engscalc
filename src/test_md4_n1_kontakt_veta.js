/* MD4 N1 (Fable 2 po KLP, 2. 12. 2026) — texty o kontaktech dealu vítěze si
 * po KLP odporovaly: potvrzení prodeje (vice_zakazniku_ui.js) říká, že kontakty
 * dealu přepíše zápis prodeje na osoby vítěze (KL-I2), ale blok po zápisu
 * organizace vítěze (VZ_ORG_KONTAKT) a věta protokolu zakázky
 * (PD_VITEZ_KONTAKT_VETA, netlify/lib/pd_org_vitez.mjs) dál žádaly ruční
 * doplnění osoby „před posunem dealu na Vyhráno“. Teď obě říkají totéž:
 *   „Kontakty dealu přepíše zápis prodeje na osoby vítěze; chybí-li osoba
 *    v Pipedrive, doplňte ji ručně.“
 * Kontroly: obrazovka a protokol mají přesně tuto větu a jsou shodné; stará
 * výzva nikde v kódu aplikace; potvrzení prodeje s nimi souhlasí.
 * Pojistka: nad 9ef2d01 (před N1) 3 OK / 3 FAIL; po opravě 6 / 0.
 * Spuštění: node src/test_md4_n1_kontakt_veta.js */
const fs = require('fs');
const path = require('path');
const KOREN = path.join(__dirname, '..');
const cti = (f) => fs.readFileSync(path.join(KOREN, f), 'utf8');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };

const VETA = 'Kontakty dealu přepíše zápis prodeje na osoby vítěze; chybí-li osoba v Pipedrive, doplňte ji ručně.';
const STARA = /před posunem dealu na Vyhráno/;
const ui = cti('src/ui/vice_zakazniku_ui.js');
const srv = cti('netlify/lib/pd_org_vitez.mjs');
const konst = (txt, jmeno) => { const m = txt.match(new RegExp(jmeno + " = '([^']*)'")); return m ? m[1] : null; };

const obrazovka = konst(ui, 'const VZ_ORG_KONTAKT');
const protokol = konst(srv, 'export const PD_VITEZ_KONTAKT_VETA');
test('obrazovka (VZ_ORG_KONTAKT) = sjednocená věta', obrazovka === VETA, obrazovka);
test('protokol zakázky (PD_VITEZ_KONTAKT_VETA) = sjednocená věta', protokol === VETA, protokol);
test('obrazovka a protokol říkají totéž', !!obrazovka && obrazovka === protokol, [obrazovka, protokol]);
test('stará výzva „před posunem dealu na Vyhráno“ v kódu obrazovky ani serveru není', !STARA.test(ui) && !STARA.test(srv));
test('potvrzení prodeje dál říká, že kontakty přepíše zápis prodeje (KL-I2)',
  /kontakty dealu se přepíší na osoby vítěze v zápisu prodeje/.test(ui));
test('blok po zápisu organizace bere větu přes esc(VZ_ORG_KONTAKT)', /esc\(VZ_ORG_KONTAKT\)/.test(ui));

console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
if (fail) process.exit(1);
