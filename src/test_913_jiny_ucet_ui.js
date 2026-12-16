/* #913 PRIH1 (16. 12. 2026) — stav okna patří účtu, ne počítači.
 * Skutečné funkce vyňaté z src/ui/online_ui.js a src/ui/historie.js do
 * pískoviště (celou cestu v prohlížeči hlídá overit_913_jiny_ucet.mjs):
 *   – onlineJinyUcet: jiný účet jen při známém předchozím (velikost písmen nerozhoduje);
 *   – onlinePracovniStavZapomen: Nová zakázka (karta Kalkulace OCK), zrušený
 *     autosave i značka „uživatel něco udělal“, vyprázdněné přehledy
 *     (Schvalování napříč zakázkami, Zákazníci, controlling, mapa Pipedrive);
 *   – historieZapomenUcet: kroky Zpět/Znovu pryč; záloha jiného účtu (i bez
 *     značky = předchozího) se při přihlášení smaže, záloha téhož účtu
 *     a záloha při odhlášení zůstane; odložený zápis zálohy se zruší;
 *   – historieZalohaZapis: záloha nese účet (přihlášený, jinak předchozí v okně);
 *   – onlinePredchoziUcet / onlineUcetZapamatuj: účet se pamatuje i v úložišti.
 * Pojistka: na c4447a0 (před opravou) funkce chybí a sada padá hned prvním
 * testem; mutace [#913] v netlify/mutace.mjs ji chytají.
 * Spuštění: cd src && node test_913_jiny_ucet_ui.js */
const fs = require('fs');
const vm = require('vm');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const vyjmiZ = (zdroj) => (jmeno) => {
  const m = new RegExp('^(async )?function ' + jmeno + '\\(', 'm').exec(zdroj);
  if (!m) return '';
  const konec = zdroj.indexOf('\n}\n', m.index);
  return zdroj.slice(m.index, konec + 2);
};
const ON = vyjmiZ(fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8'));
const HI = vyjmiZ(fs.readFileSync(__dirname + '/ui/historie.js', 'utf8'));
const JMENA_ON = ['onlineUcetNorm', 'onlinePredchoziUcet', 'onlineUcetZapamatuj', 'onlineJinyUcet', 'onlinePracovniStavZapomen'];
const JMENA_HI = ['historieUcetPrihlaseny', 'historieUcet', 'historieZapomenUcet', 'historieZalohaZapis', 'historieZalohaCti'];
const KOD = [].concat(JMENA_ON.map(ON), JMENA_HI.map(HI));
const chybi = [].concat(JMENA_ON, JMENA_HI).filter((j, i) => !KOD[i]);
test('funkce jsou ve zdrojích (online_ui, historie)', chybi.length === 0, chybi);
if (chybi.length) { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }

const SPRAVCE = 'spravce@priklad.cz', VEDOUCI = 'vedouci.913@priklad.cz';
function pripravit(v) {
  v = v || {};
  const log = [], sklad = Object.assign({}, v.sklad || {});
  const ctx = {
    console, log, sklad, JSON, Object, String, Date, setTimeout, clearTimeout,
    HIST: { posledni: 'x', zpet: ['a', 'b'], znovu: ['c'], probihaKrok: false, ulozenoJako: null,
      autoTimer: v.timer ? setTimeout(() => log.push('ZAPSANO-POZDE'), 5) : null, autoStav: 'zálohováno', nabidka: v.nabidka || null },
    HIST_KLIC: 'kng_rozpracovano_v1', HIST_ODLOZENO_KLIC: 'kng_rozpracovano_odlozeno_v1', ONLINE_UCET_KLIC: 'kng_posledni_ucet_v1',
    Uloziste: { kDispozici: () => true, cti: k => (k in sklad ? sklad[k] : null), zapis: (k, x) => { sklad[k] = x; return true; },
      smaz: k => { delete sklad[k]; } },
    ONLINE_STAV: Object.assign({ ja: null, timer: v.onlineTimer ? setTimeout(() => log.push('AUTOSAVE-POZDE'), 5) : null,
      zmenaUzivatele: true, predchoziUcet: '' }, v.online || {}),
    ZAK: { cislo: '2026 - OVP - CN - 0376', nazevAkce: 'Akce' },
    SCHV_CIZI: { rozsah: 'vse', stav: 'hotovo', zadosti: [{ id: 1 }], chyba: '', vse: true },
    ZAK_DB: { seznam: [{ k: 1 }], nacteno: true, otevreny: { k: 1 }, novy: false, historie: [], hledat: 'x', hlaska: 'y' },
    CTRL_STAV: { nacteno: true, db: {}, data: {}, puvodni: 'p', protokol: [], import: {} },
    PDM_STAV: { nacteno: true, data: {}, chyba: '' },
    PDN_UI: { data: {}, zak: {}, podklad: {}, otisk: 'o' },
    PROD_UI: { data: {}, zak: {}, info: 'i', infoZak: {} },
    zakNovaZakazkaProved: () => { log.push('nova'); ctx.ZAK = { cislo: '', nazevAkce: '' }; log.push('tab:kalk'); },
    prepniTab: (t) => log.push('tab:' + t),
    historieListaPrekresli: () => {}, historieTlacitka: () => {},
    zamekCteniJe: () => false, uloZalohaSmiPrepsat: () => true,
  };
  vm.createContext(ctx);
  vm.runInContext(KOD.join('\n'), ctx);
  return ctx;
}
const zaloha = (ucet) => JSON.stringify(Object.assign({ verze: 1, kdy: '2026-12-16T10:00:00Z', cislo: 'CN-1', nazevAkce: 'A', zakazka: '{}' },
  ucet ? { ucet } : {}));

console.log('1) jiný účet');
{
  const c = pripravit();
  test('jiný účet: známý předchozí a jiný e-mail', c.onlineJinyUcet(SPRAVCE, VEDOUCI) === true);
  test('týž účet (velikost písmen, mezery) není jiný', c.onlineJinyUcet(SPRAVCE, ' Spravce@Priklad.CZ ') === false);
  test('neznámý předchozí není jiný účet', c.onlineJinyUcet('', VEDOUCI) === false);
  test('prázdný nový není jiný účet', c.onlineJinyUcet(SPRAVCE, '') === false);
}

console.log('\n2) zapomenutí stavu okna při přihlášení jiného účtu');
{
  const c = pripravit({ sklad: { kng_rozpracovano_v1: zaloha(SPRAVCE), kng_rozpracovano_odlozeno_v1: 'x' }, onlineTimer: true, timer: true });
  c.onlinePracovniStavZapomen(SPRAVCE, VEDOUCI);
  test('Nová zakázka a karta Kalkulace OCK', c.log.includes('nova') && c.log.includes('tab:kalk'), c.log);
  test('značka „uživatel něco udělal“ shozená', c.ONLINE_STAV.zmenaUzivatele === false);
  test('naplánovaný autosave předchozího zrušen', c.ONLINE_STAV.timer === null);
  test('kroky Zpět/Znovu zahozeny', c.HIST.zpet.length === 0 && c.HIST.znovu.length === 0, c.HIST);
  test('záloha předchozího účtu smazaná', !('kng_rozpracovano_v1' in c.sklad) && !('kng_rozpracovano_odlozeno_v1' in c.sklad), c.sklad);
  test('nabídka zálohy shozená', c.HIST.nabidka === null);
  test('Schvalování napříč zakázkami vyprázdněno', c.SCHV_CIZI.stav === 'nic' && c.SCHV_CIZI.zadosti.length === 0
    && c.SCHV_CIZI.rozsah === 'zakazka' && c.SCHV_CIZI.vse === false, c.SCHV_CIZI);
  test('Zákazníci vyprázdněni', c.ZAK_DB.seznam.length === 0 && c.ZAK_DB.nacteno === false && c.ZAK_DB.otevreny === null, c.ZAK_DB);
  test('controlling a mapa Pipedrive vyprázdněny', c.CTRL_STAV.data === null && c.CTRL_STAV.nacteno === false
    && c.PDM_STAV.data === null && c.PDN_UI.data === null && c.PROD_UI.data === null);
  return new Promise(r => setTimeout(r, 20)).then(() => {
    test('odložený zápis zálohy ani autosave už nedoběhnou', !c.log.includes('ZAPSANO-POZDE') && !c.log.includes('AUTOSAVE-POZDE'), c.log);
    pokracuj();
  });
}
function pokracuj() {
  console.log('\n3) záloha bez značky a záloha téhož účtu');
  {
    const c = pripravit({ sklad: { kng_rozpracovano_v1: zaloha('') } });
    c.historieZapomenUcet(SPRAVCE, VEDOUCI);
    test('záloha bez značky patří předchozímu → smazaná', !('kng_rozpracovano_v1' in c.sklad));
  }
  {
    const c = pripravit({ sklad: { kng_rozpracovano_v1: zaloha(VEDOUCI) } });
    c.historieZapomenUcet(SPRAVCE, VEDOUCI);
    test('záloha přihlašovaného účtu zůstane', 'kng_rozpracovano_v1' in c.sklad);
  }
  {
    const c = pripravit({ sklad: { kng_rozpracovano_v1: zaloha(SPRAVCE) }, nabidka: { kdy: 'x' } });
    c.onlinePracovniStavZapomen(SPRAVCE, '');
    test('odhlášení: záloha odhlášeného zůstane', 'kng_rozpracovano_v1' in c.sklad);
    test('odhlášení: záloha se nenabízí, kroky Zpět pryč, Nová zakázka', c.HIST.nabidka === null && c.HIST.zpet.length === 0
      && c.log.includes('nova'), c.log);
  }

  console.log('\n4) záloha nese účet');
  {
    const c = pripravit({ online: { ja: { email: ' Spravce@Priklad.cz ' } } });
    c.HIST.posledni = '{"cislo":"CN-1"}'; c.ZAK = { cislo: 'CN-1', nazevAkce: 'A' };
    c.historieZalohaZapis();
    const z = JSON.parse(c.sklad.kng_rozpracovano_v1 || 'null');
    test('přihlášený: záloha označená jeho účtem', z && z.ucet === SPRAVCE, z);
  }
  {
    const c = pripravit({ online: { ja: null, predchoziUcet: SPRAVCE } });
    c.HIST.posledni = '{"cislo":"CN-1"}'; c.ZAK = { cislo: 'CN-1', nazevAkce: 'A' };
    c.historieZalohaZapis();
    const z = JSON.parse(c.sklad.kng_rozpracovano_v1 || 'null');
    test('relace vypršela: záloha označená účtem, který v okně pracoval', z && z.ucet === SPRAVCE, z);
  }
  {
    const c = pripravit({ online: { ja: null, predchoziUcet: '' } });
    c.HIST.posledni = '{"cislo":"CN-1"}'; c.ZAK = { cislo: 'CN-1', nazevAkce: 'A' };
    c.historieZalohaZapis();
    const z = JSON.parse(c.sklad.kng_rozpracovano_v1 || 'null');
    test('bez přihlášení v okně: záloha bez značky účtu', z && !('ucet' in z), z);
  }

  console.log('\n5) účet se pamatuje v úložišti prohlížeče');
  {
    const c = pripravit();
    c.onlineUcetZapamatuj(' Vedouci.913@Priklad.cz');
    test('zapamatováno v okně i v úložišti (malými písmeny)', c.ONLINE_STAV.predchoziUcet === VEDOUCI
      && c.sklad.kng_posledni_ucet_v1 === VEDOUCI, c.sklad);
    const d = pripravit({ sklad: { kng_posledni_ucet_v1: VEDOUCI } });
    test('nové okno (F5) zná předchozí účet z úložiště', d.onlinePredchoziUcet() === VEDOUCI);
    const e = pripravit({ sklad: { kng_posledni_ucet_v1: VEDOUCI }, online: { predchoziUcet: SPRAVCE } });
    test('paměť okna má přednost před úložištěm', e.onlinePredchoziUcet() === SPRAVCE);
  }
  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
}
