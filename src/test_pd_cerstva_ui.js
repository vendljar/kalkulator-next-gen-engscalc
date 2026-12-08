/* PD #728 / #733 (J. V. 23. 11. 2026) — otevření kalkulace založené webhookem
 * Pipedrive v prohlížeči (src/ui/online_ui.js, funkce vyňaté do pískoviště):
 *   – #733: u čerstvé kalkulace (příznak pdCerstva) se platný online ceník
 *     nasadí HNED (progPouzij) — dřív než import, který z něj doplní ceník —
 *     a pak se kalkulace připraví jako Nová zakázka (pdCerstvaPriprav
 *     s výchozím zaškrtnutím z NAST.zobrazeni); bez platného ceníku se
 *     nepřipravuje; u ostatních zakázek se nic z toho neděje;
 *   – #728: z odkazu v dealu (?zakazka=) se čerstvá kalkulace otevře
 *     ODEMČENÁ — jen pokud ji uživatel smí odemknout; jinak (jiná cesta
 *     otevření, nečerstvá zakázka, cizí obchodník) jen ke čtení jako dřív.
 * Jádro přípravy a server hlídá netlify/test_pd_cerstva.mjs, celou cestu
 * v prohlížeči overit_pd_cerstva.mjs.
 * Pojistka: na 173ab6a (před opravou) sada padá (odkaz otevře zamčeně,
 * ceník se nenasadí, příprava se nevolá).
 * Spuštění: cd src && node test_pd_cerstva_ui.js */
const fs = require('fs');
const vm = require('vm');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const zdroj = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
/* Funkce na nejvyšší úrovni souboru: od hlavičky po první „}“ na začátku řádku. */
const vyjmi = (jmeno) => {
  const m = new RegExp('^(async )?function ' + jmeno + '\\(', 'm').exec(zdroj);
  if (!m) return '';
  const konec = zdroj.indexOf('\n}\n', m.index);
  return zdroj.slice(m.index, konec + 2);
};
const KOD = ['onlineCenikNasadHned', 'onlineCerstvaDopriprav', 'onlineObnovPosledni', 'onlineOtevri'].map(vyjmi);
test('funkce jsou v online_ui.js', KOD.every(Boolean), KOD.map(k => k.length));

function pripravit(volby) {
  const log = [];
  const ctx = {
    console, log, JSON, Promise, Object, Array, String,
    UKAZKOVE_CEKANI: { overujeOd: 1 },
    historieOznacUlozeno: () => log.push('oznacUlozeno'),
    ONLINE_STAV: { ja: volby.ja, db: volby.platny === false ? { platny: null } : { platny: { verze: 9 } }, rejstrik: [{ soubor: 'CN-1.json' }] },
    PROG_STAV: { pouzita: volby.nasazeno ? { verze: 9 } : null },
    NAST: { zobrazeni: { mat: 'M' } },
    ZAK: null,
    progJede: () => false,
    nahledJakykoli: () => !!volby.nahled,
    progPouzij: (p) => { log.push('progPouzij:' + p.verze); ctx.PROG_STAV.pouzita = { verze: p.verze }; },
    onlineApi: () => Promise.resolve({ zakazka: JSON.parse(JSON.stringify(volby.zakazka)) }),
    importZakazka: (z) => { log.push('import'); return z; },
    pdCerstvaPriprav: (z, o) => { log.push('priprav'); o.vychozi('OCK', 'PROJ'); delete z.pdCerstva; return 1; },
    zobrazeniVychoziAplikuj: (m, a, b) => log.push('vychozi:' + m.mat + ':' + a + ':' + b),
    zamekCteniSmiOdemknout: (z, ja) => !!ja && (ja.role === 'Administrátor' || ja.email === z.autor),
    zamekCteniZapni: () => { ctx.__zamceno = true; log.push('zamek:zapni'); },
    zamekCteniVypni: () => { ctx.__zamceno = false; log.push('zamek:vypni'); },
    zamekCteniJe: () => !!ctx.__zamceno,
    syncVarianta: () => {}, onlinePoslednizapamatuj: () => {}, onlinePodpisZamkuPriprav: () => {},
    onlineZprava: (t) => log.push('zprava:' + t), renderOnlinePanel: () => {}, zavriOnline: () => {}, render: () => {},
    onlinePosledniZapamatovana: () => '', onlineOdkazZakazka: () => (volby.odkaz ? 'CN-1.json' : ''),
    uloSrovnejSPlatnymCenikem: () => { log.push('srovnej'); return null; },
  };
  vm.createContext(ctx);
  vm.runInContext(KOD.join('\n'), ctx, { filename: 'online_ui.js (výňatek)' });
  return ctx;
}
const ADMIN = { email: 'spravce@priklad.cz', role: 'Administrátor' };
const CIZI = { email: 'cizi@priklad.cz', role: 'Obchodník' };
const CERSTVA = { cislo: 'CN-1', autor: 'pipedrive-webhook', pdCerstva: true, varianty: [] };
const BEZNA = { cislo: 'CN-1', autor: 'pipedrive-webhook', varianty: [] };
const zamek = (log) => log.filter(x => x.startsWith('zamek:')).join();

(async () => {
  /* odkaz z dealu → onlineObnovPosledni → onlineOtevri(…, { zOdkazu: true }) */
  let c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('#728 odkaz z dealu + čerstvá kalkulace + smí odemknout → otevřena k úpravám', zamek(c.log) === 'zamek:vypni', c.log);
  test('#733 platný ceník nasazen PŘED importem, příprava po něm a před srovnáním s ceníkem',
    c.log.indexOf('progPouzij:9') >= 0 && c.log.indexOf('progPouzij:9') < c.log.indexOf('import')
    && c.log.indexOf('import') < c.log.indexOf('priprav') && c.log.indexOf('priprav') < c.log.indexOf('srovnej'), c.log);
  test('#733 výchozí zaškrtnutí z matice zobrazení (NAST.zobrazeni) na zadání OCK i PROJ', c.log.includes('vychozi:M:OCK:PROJ'), c.log);
  test('#733 věta v liště o přípravě', c.log.some(x => /připravena jako nová zakázka/.test(x)), c.log);

  c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true, nasazeno: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('#733 už nasazená verze ceníku se znovu nenasazuje, příprava proběhne', !c.log.some(x => x.startsWith('progPouzij')) && c.log.includes('priprav'), c.log);

  c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('revize N3: nasazení HNED označí ceník jako nasazený (onlineTik ho nenasadí podruhé)',
    c.ONLINE_STAV.cenikPouzit === true && c.UKAZKOVE_CEKANI.overujeOd === null);

  c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true, platny: false });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('#733 bez platného online ceníku se nepřipravuje (příznak zůstane)', !c.log.includes('priprav') && !c.log.some(x => x.startsWith('progPouzij'))
    && c.ZAK.pdCerstva === true, c.log);
  test('revize N1: nepřipravená čerstvá kalkulace zůstane jen ke čtení (i z odkazu)', zamek(c.log) === 'zamek:zapni', c.log);
  test('revize N1: … a lišta řekne proč', c.log.some(x => /čeká na platný ceník/.test(x)), c.log);
  /* Dopříprava po odloženém nasazení ceníku (onlineTik → onlineCerstvaDopriprav).
   * Dorevize N2: rozhoduje zámek čtení, ne srovnání s otiskem (to po překreslení
   * nikdy neplatí) — otisk se tu schválně NEsrovnává. N3: jen nad nasazenou verzí. */
  c.ONLINE_STAV.posledni = '{"po prekresleni":"jine"}';
  c.log.length = 0;
  c.ONLINE_STAV.db = { platny: { verze: 9 } };   // ceník dorazil, onlineTik ho ještě nenasadil
  test('dorevize N3: bez nasazené platné verze (ceník ze sestavení) se nedopřipravuje', vm.runInContext('onlineCerstvaDopriprav()', c) === 0
    && !c.log.includes('priprav'), c.log);
  c.PROG_STAV.pouzita = { verze: 9 };   // progPouzij(platny) v onlineTik
  test('dorevize N2: po nasazení ceníku se zamčená čerstvá kalkulace dopřipraví (i když se okno od otisku liší)',
    vm.runInContext('onlineCerstvaDopriprav()', c) === 1 && c.log.includes('priprav') && c.log.includes('srovnej')
    && c.ONLINE_STAV.posledni === JSON.stringify(c.ZAK) && c.log.includes('oznacUlozeno'), c.log);
  test('revize N1: dopříprava kalkulaci neodemkne', !c.log.some(x => x.startsWith('zamek:')) && c.__zamceno === true, c.log);
  c.log.length = 0;
  test('revize N1: podruhé (příznak pryč) už nic', vm.runInContext('onlineCerstvaDopriprav()', c) === 0 && !c.log.includes('priprav'));
  c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true, platny: false });
  await vm.runInContext('onlineObnovPosledni()', c);
  c.ONLINE_STAV.db = { platny: { verze: 9 } }; c.PROG_STAV.pouzita = { verze: 9 };
  c.__zamceno = false; c.log.length = 0;
  test('dorevize N2: odemčené okno (práce uživatele) dopříprava nepřepíše', vm.runInContext('onlineCerstvaDopriprav()', c) === 0 && !c.log.includes('priprav'), c.log);
  test('revize N1: onlineTik volá dopřípravu hned po nasazení ceníku',
    /progPouzij\(ONLINE_STAV\.db\.platny\);\s*onlineCerstvaDopriprav\(\);/.test(zdroj));

  c = pripravit({ ja: ADMIN, zakazka: CERSTVA, odkaz: true, nahled: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('revize N4: v náhledu role / účtu se z odkazu neodemyká', zamek(c.log) === 'zamek:zapni', c.log);

  c = pripravit({ ja: ADMIN, zakazka: CERSTVA });
  await vm.runInContext("onlineOtevri('CN-1.json')", c);
  test('#728 jiná cesta otevření (Přehled, seznam) → jen ke čtení jako dřív', zamek(c.log) === 'zamek:zapni', c.log);
  test('#733 … příprava jako Nová zakázka proběhne i tak', c.log.includes('priprav'), c.log);

  c = pripravit({ ja: ADMIN, zakazka: BEZNA, odkaz: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('#728 odkaz z dealu na kalkulaci, kterou už někdo uložil → jen ke čtení', zamek(c.log) === 'zamek:zapni', c.log);
  test('#733 … a nic se nepřipravuje', !c.log.includes('priprav'), c.log);
  /* K77-N1 (8. 12. 2026): platný ceník se HNED nasadí i rozpracované zakázce —
   * dřív tu stálo „nic se nenasazuje“, a právě to byla vada (srovnání nad
   * ceníkem ze sestavení). Podrobně src/test_k77n1_odkaz_cenik_ui.js. */
  test('K77-N1 … ale platný ceník se nasadí před srovnáním', c.log.indexOf('progPouzij:9') >= 0
    && c.log.indexOf('progPouzij:9') < c.log.indexOf('srovnej'), c.log);

  c = pripravit({ ja: CIZI, zakazka: CERSTVA, odkaz: true });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('#728 kdo odemknout nesmí, dostane i čerstvou kalkulaci jen ke čtení', zamek(c.log) === 'zamek:zapni', c.log);

  /* Dorevize N1: ruční odemčení nepřipravené kalkulace (src/ui/common.js). */
  const common = fs.readFileSync(__dirname + '/ui/common.js', 'utf8');
  const vyjmiZ = (z, jmeno) => { const m = new RegExp('^function ' + jmeno + '\\(', 'm').exec(z); return m ? z.slice(m.index, z.indexOf('\n}\n', m.index) + 2) : ''; };
  const KODC = ['zamekCteniJe', 'zamekCteniCerstvaDuvod', 'zamekCteniStop', 'zamekCteniOdemkniUI'].map(f => vyjmiZ(common, f));
  test('dorevize N1: funkce zámku čtení jsou v common.js', KODC.every(Boolean), KODC.map(x => x.length));
  const cc = { ZAMEK_CTENI: { zamceno: true }, ZAK: { pdCerstva: true, autor: 'pipedrive-webhook' }, ONLINE_STAV: { ja: ADMIN }, hlasky: [], dotazy: [],
    hlaska: (t) => { cc.hlasky.push(t); return Promise.resolve(); }, potvrd: (t) => { cc.dotazy.push(t); return Promise.resolve(true); },
    zamekCteniSmiOdemknout: () => true, zamekCteniVypni: () => { cc.ZAMEK_CTENI.zamceno = false; }, nahledStop: () => false,
    onlineZprava: () => {}, render: () => {}, listaPokracujUI: () => { cc.ZAMEK_CTENI.zamceno = false; }, Promise };
  vm.createContext(cc);
  vm.runInContext(KODC.join('\n'), cc, { filename: 'common.js (výňatek)' });
  vm.runInContext('zamekCteniOdemkniUI()', cc);
  test('dorevize N1: „Odemknout“ nepřipravenou kalkulaci z Pipedrive neodemkne a řekne proč',
    cc.ZAMEK_CTENI.zamceno === true && cc.hlasky.some(t => /není připravená/.test(t)), cc.hlasky);
  cc.hlasky.length = 0;
  const stop = vm.runInContext('zamekCteniStop()', cc);
  await new Promise(r => setTimeout(r, 0));
  test('dorevize N1: zápis do zamčené nepřipravené kalkulace nenabídne „Pokračovat“ (odemčení)',
    stop === true && cc.dotazy.length === 0 && cc.hlasky.some(t => /není připravená/.test(t)) && cc.ZAMEK_CTENI.zamceno === true, [cc.dotazy, cc.hlasky]);
  delete cc.ZAK.pdCerstva; cc.hlasky.length = 0;
  vm.runInContext('zamekCteniOdemkniUI()', cc);
  test('dorevize N1: připravenou (bez příznaku) odemknout jde jako dřív', cc.ZAMEK_CTENI.zamceno === false && !cc.hlasky.length, cc.hlasky);

  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
