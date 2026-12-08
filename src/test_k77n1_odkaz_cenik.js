/* K77-N1 (kolo 77, 8. 12. 2026) — zakázka otevřená odkazem ?zakazka= (nebo
 * návratem k poslední) se přepočítala VESTAVĚNÝM ceníkem místo platného.
 *
 * Příčina: po přihlášení se `onlineObnovPosledni` → `onlineOtevri` spouští hned
 * po načtení programu, ale platný online ceník nasazuje až `onlineTik`
 * odloženě (setTimeout). Kdo vyhrál závod, rozhodoval o ceně: v 5 z 6 běhů
 * proběhl `uloSrovnejSPlatnymCenikem` nad ceníkem ze sestavení
 * (`progPlatnaVerzeInfo().verze === null`) a dialog nabídl „Počítat
 * s dnešním ceníkem“ s cenou nižší o čtyři pětiny.
 *
 * Oprava (dvě pojistky):
 *   1. `onlineOtevri` nasadí platný online ceník HNED u každé zakázky
 *      (dřív jen u čerstvé kalkulace z webhooku, #733);
 *   2. `uloSrovnejSPlatnymCenikem` po přihlášení bez nasazené platné verze
 *      ceny nepřepočítává (žádná záloha, žádný dialog) — přepočet obstará
 *      `progPouzij` → `progSrovnejNedotcene`, až se platný ceník nasadí.
 *      Bez přihlášení (složka, soubor) beze změny.
 *
 * Pojistka: na 0460b86e (před opravou) sada padá — u běžné zakázky se ceník
 * před srovnáním nenasadí a srovnání přepočítá i bez platné verze.
 * Spuštění: cd src && node test_k77n1_odkaz_cenik.js */
const fs = require('fs');
const vm = require('vm');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const vyjmiZ = (zdroj, jmeno) => {
  const m = new RegExp('^(async )?function ' + jmeno + '\\(', 'm').exec(zdroj);
  if (!m) return '';
  return zdroj.slice(m.index, zdroj.indexOf('\n}\n', m.index) + 2);
};

/* ---------- 1. onlineOtevri nasadí platný ceník před srovnáním ---------- */
const online = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
const KOD = ['onlineCenikNasadHned', 'onlineObnovPosledni', 'onlineOtevri'].map(f => vyjmiZ(online, f));
test('funkce jsou v online_ui.js', KOD.every(Boolean), KOD.map(k => k.length));

function pripravit(volby) {
  const log = [];
  const ctx = {
    console, log, JSON, Promise, Object, Array, String,
    UKAZKOVE_CEKANI: { overujeOd: 1 },
    historieOznacUlozeno: () => {},
    ONLINE_STAV: { ja: { email: 'obchodnik@priklad.cz', role: 'Obchodník' },
      db: volby.platny === false ? { platny: null } : { platny: { verze: 38 } },
      rejstrik: [{ soubor: 'CN-1.json' }], cenikPouzit: !!volby.tikNaplanoval },
    PROG_STAV: { pouzita: volby.nasazeno ? { verze: 38 } : null },
    NAST: { zobrazeni: {} },
    ZAK: null,
    progJede: () => !!volby.slozka,
    nahledJakykoli: () => false,
    progPouzij: (p) => { log.push('progPouzij:' + p.verze); ctx.PROG_STAV.pouzita = { verze: p.verze }; },
    onlineApi: () => Promise.resolve({ zakazka: { cislo: 'CN-1', autor: 'kolega@priklad.cz', varianty: [] } }),
    importZakazka: (z) => { log.push('import'); return z; },
    pdCerstvaPriprav: () => { log.push('priprav'); return 1; },
    zamekCteniSmiOdemknout: () => false,
    zamekCteniZapni: () => {}, zamekCteniVypni: () => {}, zamekCteniJe: () => true,
    syncVarianta: () => {}, onlinePoslednizapamatuj: () => {}, onlinePodpisZamkuPriprav: () => {},
    onlineZprava: (t, typ) => { log.push('zprava:' + t); ctx.ONLINE_STAV.hlaska = t || ''; ctx.ONLINE_STAV.hlaskaTyp = typ || ''; }, renderOnlinePanel: () => {}, zavriOnline: () => {}, render: () => {},
    onlinePosledniZapamatovana: () => '', onlineOdkazZakazka: () => 'CN-1.json', pdStavObnovUI: () => {},
    uloSrovnejSPlatnymCenikem: () => {
      log.push('srovnej:' + (ctx.PROG_STAV.pouzita ? ctx.PROG_STAV.pouzita.verze : 'sestaveni'));
      /* jako skutečná funkce: přihlášený bez nasazené verze nepřepočítává */
      return ctx.PROG_STAV.pouzita ? null : { prepocteno: 0, cekaNaCenik: true, svetlikyStavba: 0, svetlikyMaterialBez: 0 };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(KOD.join('\n'), ctx, { filename: 'online_ui.js (výňatek)' });
  return ctx;
}

(async () => {
  let c = pripravit({});
  await vm.runInContext('onlineObnovPosledni()', c);
  test('K77-N1: odkaz ?zakazka= na běžnou (ne čerstvou) zakázku — platný ceník nasazen PŘED srovnáním',
    c.log.includes('progPouzij:38') && c.log.indexOf('progPouzij:38') < c.log.findIndex(x => x.startsWith('srovnej')), c.log);
  test('K77-N1: … srovnání běží nad platnou verzí 38, ne nad ceníkem ze sestavení', c.log.includes('srovnej:38'), c.log);
  test('K77-N1: … nasazení označí ceník jako nasazený (onlineTik ho podruhé nenasadí)', c.ONLINE_STAV.cenikPouzit === true, c.ONLINE_STAV);
  test('#733 nečerstvá zakázka se dál nepřipravuje jako Nová', !c.log.includes('priprav'), c.log);

  c = pripravit({ tikNaplanoval: true });
  await vm.runInContext("onlineOtevri('CN-1.json')", c);
  test('K77-N1: souběh — onlineTik nasazení jen naplánoval (cenikPouzit), otevření z Přehledu ceník i tak nasadí hned',
    c.log.includes('srovnej:38'), c.log);

  c = pripravit({ nasazeno: true });
  await vm.runInContext("onlineOtevri('CN-1.json')", c);
  test('už nasazená platná verze se znovu nenasazuje', !c.log.some(x => x.startsWith('progPouzij')) && c.log.includes('srovnej:38'), c.log);

  c = pripravit({ slozka: true });
  await vm.runInContext("onlineOtevri('CN-1.json')", c);
  test('vládne-li složka, online ceník se nenasazuje', !c.log.some(x => x.startsWith('progPouzij')), c.log);

  /* Revize #878 N1: bez platného ceníku (výpadek /api/program, nic nezveřejněno)
   * musí věta o čekání na ceník v liště ZŮSTAT i po úvodní větě onlineObnovPosledni. */
  c = pripravit({ platny: false });
  await vm.runInContext('onlineObnovPosledni()', c);
  test('revize N1: odkaz bez platného ceníku — v liště zůstane věta, že ceny čekají na platný ceník',
    /Otevřena kalkulace z odkazu Pipedrive/.test(c.ONLINE_STAV.hlaska) && /nepřepočítaly/.test(c.ONLINE_STAV.hlaska), c.ONLINE_STAV.hlaska);
  test('revize N1: … jako varování', c.ONLINE_STAV.hlaskaTyp === 'varovani', c.ONLINE_STAV.hlaskaTyp);
  c = pripravit({});
  await vm.runInContext('onlineObnovPosledni()', c);
  test('revize N1: s platným ceníkem obyčejná hláška bez varování', c.ONLINE_STAV.hlaskaTyp === ''
    && !/nepřepočítaly/.test(c.ONLINE_STAV.hlaska), [c.ONLINE_STAV.hlaska, c.ONLINE_STAV.hlaskaTyp]);

  /* ---------- 2. uloSrovnejSPlatnymCenikem bez platné verze nepřepočítává ---------- */
  const ulo = fs.readFileSync(__dirname + '/ui/uloziste_ui.js', 'utf8');
  const radekStav = (/^const ULO_PREPOCET = .*$/m.exec(ulo) || [''])[0];
  const srovnej = vyjmiZ(ulo, 'uloSrovnejSPlatnymCenikem');
  test('uloSrovnejSPlatnymCenikem a ULO_PREPOCET jsou v uloziste_ui.js', !!radekStav && !!srovnej);

  function srovnejCtx(volby) {
    const log = [];
    const s = {
      log, JSON, Object,
      ZAK: { varianty: [{ id: 1 }] }, JEKLY: {},
      progPlatnaVerzeInfo: () => ({ verze: volby.verze, platnoOd: '' }),
      svetlikyStavbaPrevod: () => volby.stavba || 0, oplasteniBezPrevod: () => 0,
      svetlikyMaterialBezPocet: () => 0,
      syncVarianta: () => log.push('sync'),
      cenikDnesniData: () => ({ cenik: {} }),
      cenikCenaRozpracovanych: () => 100,
      cenikPrepoctiRozpracovane: () => { log.push('prepocet'); return { prepocteno: 1, zmen: 100 }; },
      buildVerze: () => 'b',
    };
    if (volby.online !== undefined) s.ONLINE_STAV = { ja: volby.online };
    vm.createContext(s);
    vm.runInContext(radekStav + '\n' + srovnej + '\nthis.ULO_PREPOCET = ULO_PREPOCET;', s, { filename: 'uloziste_ui.js (výňatek)' });
    return s;
  }
  const JA = { email: 'obchodnik@priklad.cz' };

  let s = srovnejCtx({ online: JA, verze: null });
  s.ULO_PREPOCET.zaloha = { stara: true };
  let r = vm.runInContext('uloSrovnejSPlatnymCenikem()', s);
  test('K77-N1: přihlášený bez nasazené platné verze — přepočet se NEspustí', !s.log.includes('prepocet'), s.log);
  test('K77-N1: … nic k dialogu (prepocteno 0, záloha zahozena)', r && r.prepocteno === 0 && s.ULO_PREPOCET.zaloha === null, [r, s.ULO_PREPOCET]);
  test('K77-N1: … výsledek nese značku čekání na ceník', r && r.cekaNaCenik === true, r);

  s = srovnejCtx({ online: JA, verze: null, stavba: 2 });
  r = vm.runInContext('uloSrovnejSPlatnymCenikem()', s);
  test('K77-N1: převod zrušeného světlíku (#560) proběhne i bez ceníku a vrátí se k větě', r && r.svetlikyStavba === 2 && !s.log.includes('prepocet'), [r, s.log]);

  s = srovnejCtx({ online: JA, verze: 38 });
  r = vm.runInContext('uloSrovnejSPlatnymCenikem()', s);
  test('přihlášený s platnou verzí 38 — přepočet běží jako dřív (a dialog má zálohu)',
    s.log.includes('prepocet') && r.prepocteno === 1 && s.ULO_PREPOCET.zaloha !== null && s.ULO_PREPOCET.verze === 38, [s.log, r]);

  s = srovnejCtx({ online: null, verze: null });
  r = vm.runInContext('uloSrovnejSPlatnymCenikem()', s);
  test('nepřihlášený (složka / soubor) bez verze — chování beze změny, přepočet běží', s.log.includes('prepocet'), s.log);

  s = srovnejCtx({ verze: null });
  r = vm.runInContext('uloSrovnejSPlatnymCenikem()', s);
  test('bez online modulu (offline sestavení) — přepočet běží', s.log.includes('prepocet'), s.log);

  /* ---------- 3. věta v liště, když se čeká na ceník ---------- */
  test('onlineOtevri řekne v liště, že ceny čekají na platný ceník',
    /cekaNaCenik[\s\S]{0,300}nepřepočítaly/.test(vyjmiZ(online, 'onlineOtevri')));

  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
