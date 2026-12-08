/* RYCHLÁ K77-N1 (kolo 77, 8. 12. 2026) — otevření rozpracované zakázky
 * odkazem ?zakazka= (src/ui/online_ui.js, funkce vyňaté do pískoviště).
 *
 * Vada: po přihlášení s odkazem se zakázka otevřela dřív, než onlineTik
 * odloženě (setTimeout) nasadil platný online ceník. onlineOtevri ho předem
 * nasazovalo jen čerstvé kalkulaci z webhooku (#733), takže srovnání
 * uloSrovnejSPlatnymCenikem() u běžné rozpracované zakázky počítalo z ceníku
 * ze sestavení (ULO_PREPOCET.verze = null) a dialog hlásil „Ceník se změnil…
 * ~100 cen, cena snížena“ s primárním tlačítkem, které přepočet přijímá.
 *
 * Kontroly (zpoždění onlineTik se tu řídí tím, co je v PROG_STAV.pouzita):
 *   – platný ceník stažený, ale nenasazený → nasadí se (progPouzij) PŘED
 *     importem i srovnáním; srovnání vidí v DEFAULT_CENIK platný ceník;
 *   – už nasazená verze → nenasazuje se znovu, srovnání proběhne;
 *   – platný ceník chybí (výpadek /api/program) → srovnání ani dialog vůbec;
 *   – vládne složka (progJede) → srovnání nad jejím ceníkem jako dřív;
 *   – totéž pro otevření z Přehledu (bez odkazu).
 * Pojistka: na 0460b86e (před opravou) padá 10 kontrol z 21 (srovnání nad ceníkem
 * ze sestavení, srovnání i bez platného ceníku).
 * Spuštění: cd src && node test_k77n1_odkaz_cenik_ui.js */
const fs = require('fs');
const vm = require('vm');
let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };

const zdroj = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
const vyjmi = (jmeno) => {
  const m = new RegExp('^(async )?function ' + jmeno + '\\(', 'm').exec(zdroj);
  if (!m) return '';
  const konec = zdroj.indexOf('\n}\n', m.index);
  return zdroj.slice(m.index, konec + 2);
};
const KOD = ['onlineCenikNasadHned', 'onlineObnovPosledni', 'onlineOtevri'].map(vyjmi);
test('funkce jsou v online_ui.js', KOD.every(Boolean), KOD.map(k => k.length));

/* DEFAULT_CENIK: 'build' = ceník ze sestavení, 'v38' = nasazený platný. */
function pripravit(volby) {
  const log = [];
  const ctx = {
    console, log, JSON, Promise, Object, Array, String,
    UKAZKOVE_CEKANI: { overujeOd: 1 },
    DEFAULT_CENIK: { zdroj: 'build' },
    historieOznacUlozeno: () => log.push('oznacUlozeno'),
    ONLINE_STAV: { ja: { email: 'o@priklad.cz', role: 'Obchodník' },
      db: volby.platny === false ? { platny: null } : { platny: { verze: 38 } }, rejstrik: [{ soubor: 'CN-1.json' }] },
    PROG_STAV: { pouzita: volby.nasazeno ? { verze: 38 } : null },
    NAST: { zobrazeni: {} },
    ZAK: null,
    progJede: () => !!volby.slozka,
    nahledJakykoli: () => false,
    progPouzij: (p) => { log.push('progPouzij:' + p.verze); ctx.PROG_STAV.pouzita = { verze: p.verze }; ctx.DEFAULT_CENIK.zdroj = 'v' + p.verze; },
    onlineApi: () => Promise.resolve({ zakazka: { cislo: 'CN-1', autor: 'o@priklad.cz', varianty: [{ id: 1, data: {} }] } }),
    importZakazka: (z) => { log.push('import'); return z; },
    pdCerstvaPriprav: () => { log.push('priprav'); return 1; },
    zamekCteniSmiOdemknout: () => true,
    zamekCteniZapni: () => log.push('zamek:zapni'), zamekCteniVypni: () => log.push('zamek:vypni'),
    zamekCteniJe: () => true,
    syncVarianta: () => {}, onlinePoslednizapamatuj: () => {}, onlinePodpisZamkuPriprav: () => {},
    onlineZprava: (t) => log.push('zprava:' + t), renderOnlinePanel: () => {}, zavriOnline: () => {}, render: () => {},
    onlinePosledniZapamatovana: () => 'CN-1.json', onlineOdkazZakazka: () => (volby.odkaz ? 'CN-1.json' : ''),
    /* Srovnání si zapíše, z jakého ceníku by počítalo (jinak se ve skutečnosti
     * počítá z DEFAULT_CENIK přes cenikDnesniData). */
    uloSrovnejSPlatnymCenikem: () => { log.push('srovnej:' + (volby.slozka ? 'slozka' : ctx.DEFAULT_CENIK.zdroj)); return { prepocteno: 0 }; },
    uloPrepocetDialog: (prep) => log.push('dialog:' + (prep ? 'prep' : 'null')),
    pdStavObnovUI: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(KOD.join('\n'), ctx, { filename: 'online_ui.js (výňatek)' });
  return ctx;
}
const srovnani = (log) => log.filter(x => x.startsWith('srovnej:'));

(async () => {
  for (const odkaz of [true, false]) {
    const kde = odkaz ? 'odkaz ?zakazka=' : 'Přehled (bez odkazu)';
    const spust = (c) => vm.runInContext(odkaz ? 'onlineObnovPosledni()' : "onlineOtevri('CN-1.json')", c);

    /* ZÁVOD z provozu: /api/program doběhl, onlineTik ceník ještě nenasadil. */
    let c = pripravit({ odkaz });
    await spust(c);
    test(kde + ': otevřeno', c.ONLINE_STAV.soubor === 'CN-1.json', c.log);
    test(kde + ': platný ceník nenasazený → nasadí se PŘED importem', c.log.indexOf('progPouzij:38') >= 0
      && c.log.indexOf('progPouzij:38') < c.log.indexOf('import'), c.log);
    test(kde + ': srovnání s ceníkem běží nad platným v38, nikdy nad ceníkem ze sestavení',
      JSON.stringify(srovnani(c.log)) === '["srovnej:v38"]', c.log);
    test(kde + ': onlineTik ho podruhé nenasadí (cenikPouzit)', c.ONLINE_STAV.cenikPouzit === true);
    test(kde + ': rozpracovaná zakázka se nepřipravuje jako čerstvá', !c.log.includes('priprav'), c.log);

    c = pripravit({ odkaz, nasazeno: true });
    c.DEFAULT_CENIK.zdroj = 'v38';
    await spust(c);
    test(kde + ': už nasazená verze se znovu nenasazuje, srovnání nad v38', !c.log.some(x => x.startsWith('progPouzij'))
      && JSON.stringify(srovnani(c.log)) === '["srovnej:v38"]', c.log);

    c = pripravit({ odkaz, platny: false });
    await spust(c);
    test(kde + ': bez platného ceníku (výpadek) se srovnání vůbec nespustí', srovnani(c.log).length === 0
      && !c.log.some(x => x.startsWith('progPouzij')), c.log);
    test(kde + ': … dialog o přepočtu nedostane nic', c.log.includes('dialog:null'), c.log);
    test(kde + ': … zakázka se přesto otevře (jen ke čtení)', c.ONLINE_STAV.soubor === 'CN-1.json' && c.log.includes('zamek:zapni'), c.log);

    c = pripravit({ odkaz, slozka: true });
    await spust(c);
    test(kde + ': vládne složka → srovnání nad jejím ceníkem, online se nenasazuje', !c.log.some(x => x.startsWith('progPouzij'))
      && JSON.stringify(srovnani(c.log)) === '["srovnej:slozka"]', c.log);
  }

  console.log(`\n${ok} prošlo, ${fail} selhalo`);
  process.exit(fail ? 1 : 0);
})();
