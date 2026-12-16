/* #899 UIX1 — JEDNA REZERVA PRO ZÁKLAD I PŘÍPLATKY (J. V. 9. 12. 2026)
 *
 * Sekce Práce a režie má jedno pole REZERVA; v datech zůstávají dvě pole
 * (engine, controlling, zámky a otisky je čtou beze změny) a pole je plní
 * stejnou hodnotou. Rozhodnutí J. V. na kartách 9. 12.:
 *   - „Ceny se samy nemění“: uložená zakázka s různými rezervami (na ostrém
 *     webu ATYP 10 % / 20 %) je drží, dokud obchodník pole nepřepíše —
 *     ani přepočet na platný ceník (zadaniZCeniku) jí příplatky nesrovná;
 *   - ceník má jednu sazbu „ATYP: rezerva“ (C.atypRezervaZakladPct, 10 %),
 *     C.atypRezervaPriplatkyPct se už nečte.
 */
const fs = require('fs');
const path = require('path');
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
global.vypocet = eng.vypocet; global.DEFAULT_ZADANI = eng.DEFAULT_ZADANI; global.DEFAULT_CENIK = ZC.zkusebniCenik();
const ep = require('./engine_proj.js');
global.DEFAULT_ZADANI_PROJ = ep.DEFAULT_ZADANI_PROJ; global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const tsm = require('./techspec.js');
global.TECHSPEC_DEF = tsm.TECHSPEC_DEF; global.tsHodnota = tsm.tsHodnota; global.DEFAULT_TECHSPEC = tsm.DEFAULT_TECHSPEC;
const sl = require('./sleva.js');
global.slevaPodil = sl.slevaPodil; global.slevaDefault = sl.slevaDefault;
const ck = require('./cenik.js');
global.CENIK_DEF = ck.CENIK_DEF; global.CENIK_DEF_PROJ = ck.CENIK_DEF_PROJ;
global.cenikGet = ck.cenikGet; global.cenikSet = ck.cenikSet; global.cenikVychozi = ck.cenikVychozi;
const zk = require('./zakazka.js');
global.novaVarianta = zk.novaVarianta; global.novaVariantaData = zk.novaVariantaData;
global.zadaniRucniZnac = zk.zadaniRucniZnac; global.zadaniRucniZrus = zk.zadaniRucniZrus; global.zadaniRucniJe = zk.zadaniRucniJe;
global.aktivniVarianta = zk.aktivniVarianta; global.ridiciVarianta = zk.ridiciVarianta;
global.hlavickaVyplneno = zk.hlavickaVyplneno; global.ZAK_CISLO_PREDLOHA = zk.ZAK_CISLO_PREDLOHA;
const { novaZakazka, zadaniZCeniku, zadaniRucniZnac } = zk;

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

const atypData = (zaklad, prip) => {
  const d = novaZakazka().varianty[0].data;
  Object.assign(d.ock.zadani, { atyp: true, rezervaZakladPct: zaklad, rezervaPriplatkyPct: prip });
  d.cenik.atypRezervaZakladPct = 0.10;
  d.cenik.atypRezervaPriplatkyPct = 0.20;   // stará druhá sazba — nesmí se číst
  return d;
};

/* 1) Stejné rezervy: obě jdou z jedné sazby ceníku. */
{
  const d = atypData(0, 0);
  zadaniZCeniku(d);
  test('stejné rezervy: základ ze sazby ATYP: rezerva', d.ock.zadani.rezervaZakladPct === 0.10, d.ock.zadani);
  test('stejné rezervy: příplatky ze STEJNÉ sazby (ne z atypRezervaPriplatkyPct)',
    d.ock.zadani.rezervaPriplatkyPct === 0.10, d.ock.zadani.rezervaPriplatkyPct);
  d.cenik.atypRezervaZakladPct = 0.15;
  zadaniZCeniku(d);
  test('změna sazby v ceníku posune obě rezervy',
    d.ock.zadani.rezervaZakladPct === 0.15 && d.ock.zadani.rezervaPriplatkyPct === 0.15, d.ock.zadani);
}

/* 2) Uložené dvě různé rezervy (ostrý web: 10 % / 20 %) se samy nemění. */
{
  const d = atypData(0.10, 0.20);
  const r = zadaniZCeniku(d);
  test('dvě rezervy: příplatky zůstávají 20 %', d.ock.zadani.rezervaPriplatkyPct === 0.20, d.ock.zadani.rezervaPriplatkyPct);
  test('dvě rezervy: základ 10 % beze změny', d.ock.zadani.rezervaZakladPct === 0.10);
  test('dvě rezervy: přepočet nehlásí žádnou změnu', r.zmen === 0, r.pole);
  d.cenik.atypRezervaZakladPct = 0.12;
  zadaniZCeniku(d);
  test('dvě rezervy + nová sazba: základ jde za ceníkem, příplatky drží 20 %',
    d.ock.zadani.rezervaZakladPct === 0.12 && d.ock.zadani.rezervaPriplatkyPct === 0.20, d.ock.zadani);
}

/* 3) Ruční přepis obou (pole REZERVA) ceník nepřebije. */
{
  const d = atypData(0.05, 0.05);
  zadaniRucniZnac(d, 'rezervaZakladPct'); zadaniRucniZnac(d, 'rezervaPriplatkyPct');
  zadaniZCeniku(d);
  test('ruční jedna rezerva zůstává', d.ock.zadani.rezervaZakladPct === 0.05 && d.ock.zadani.rezervaPriplatkyPct === 0.05);
}

/* 4) Obrazovka (zdroj UI; chování v prohlížeči hlídá overit_atyp.mjs). */
{
  const ui = fs.readFileSync(path.join(__dirname, 'ui', 'kalk_ock.js'), 'utf8');
  test('popis „Engineering — v příplatkových položkách“ zmizel', !ui.includes('v příplatkových položkách (sloupec Nabídka)'));
  test('sekce nemá dvě pole rezerv', !/inp\('Z\.rezervaPriplatkyPct'/.test(ui) && !/inp\('Z\.rezervaZakladPct'/.test(ui));
  test('jedno pole REZERVA zapisuje obě rezervy',
    /function rezervaJednaNastav[\s\S]{0,200}Z\.rezervaZakladPct[\s\S]{0,120}Z\.rezervaPriplatkyPct/.test(ui));
  test('ATYP předvyplní příplatky ze sazby základu', /rezervaPriplatkyPct: S\('atypRezervaZakladPct'\)/.test(ui));
  const radky = ck.CENIK_DEF.flatMap(s => s[1]).map(r => r[0]);
  test('ceník má řádek ATYP: rezerva', radky.includes('C.atypRezervaZakladPct'));
  test('řádek ATYP: rezerva příplatky v definici zůstává (otisk uložených ceníků)', radky.includes('C.atypRezervaPriplatkyPct'));
  test('ale na obrazovce ceníku je skrytý', (ck.CENIK_SKRYTE_RADKY || []).includes('C.atypRezervaPriplatkyPct'));
  const cui = fs.readFileSync(path.join(__dirname, 'ui', 'cenik_ui.js'), 'utf8');
  test('ceník skryté řádky opravdu vynechá', /items\.filter\(it => skryte\.indexOf\(it\[0\]\) < 0\)/.test(cui));
}

console.log(`\n#899 jedna rezerva: ${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
