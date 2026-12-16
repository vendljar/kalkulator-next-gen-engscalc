/* ============================================================
 * #883 (K878-I1, ověření #878 na testu 8. 12. 2026) — správce nevidí
 * varování „Platný ceník se zatím nenačetl".
 *
 * Bez platného ceníku se zakázka otevřená odkazem nebo návratem správně
 * nepřepočítá a lišta to řekne (K77-N1). U správce ale po přihlášení doběhne
 * samočinná záloha (onlineZalohaAuto) a její souhrnná hláška („Denní kopie
 * zálohy na Disk čeká…") varování o ceníku přepsala — na stránce nebylo vůbec.
 *
 * Oprava: onlineOtevri si větu o čekání na ceník pamatuje
 * (ONLINE_STAV.cenikCeka) a onlineCenikCekaPredrad ji na konci souhrnu záloh
 * předřadí — vidět jsou obě. Platný ceník mezitím nasazený nebo jiná
 * otevřená zakázka → nic se nepřidává. Cena beze změny.
 *
 * Tady (jádro, vm nad úseky src/ui/online_ui.js):
 *   - souhrn záloh s důvodem kopie: varování o ceníku vepředu, důvod kopie
 *     zůstane, typ „varovani";
 *   - souhrn bez varování (jen „záloha se pořídila sama"): ceník vepředu;
 *   - platný ceník už je / jiná zakázka / žádné čekání → hláška beze změny;
 *   - věta se nezdvojí, když v hlášce už je;
 *   - onlineOtevri větu zapamatuje a text lišty po otevření je stejný jako dřív.
 *
 * Pojistka: na 2f23477f (v16.12.2, před opravou) padá — úsek
 * onlineCenikCekaPredrad neexistuje a souhrn záloh varování o ceníku
 * přepíše (3 FAIL a výjimka); po opravě 12 / 0.
 * Spuštění: node src/test_883_cenik_varovani_spravce.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const zdroj = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
const usek = (od, po) => { const a = zdroj.indexOf(od), b = zdroj.indexOf(po, a + 1); return a > 0 && b > a ? zdroj.slice(a, b) : ''; };

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };

const CENIK = 'Platný ceník se zatím nenačetl — ceny rozpracovaných variant se nepřepočítaly (obnovte stránku F5).';
const predrad = usek('function onlineCenikCekaPredrad(', 'function jeAdminOnline(');
const zaloha = usek('function onlineZalohaAuto(', '/* DOPOŘÍZENÍ OTISKU PO KROCÍCH');
test('#883: úsek onlineCenikCekaPredrad v online_ui.js je', predrad.length > 0);

/* Souhrn záloh po přihlášení správce nad stavem `st`; vrací konečnou hlášku. */
async function souhrn(st, volby) {
  volby = volby || {};
  const ctx = { Promise, String, Date, Array,
    ONLINE_STAV: Object.assign({ otisky: [{ den: new Date().toISOString().slice(0, 10), zdroj: 'nocni-otisk' }], rozpracovane: [],
      hlaska: 'Otevřena kalkulace z odkazu Pipedrive: Z.json. Otevřeno online: Z.json. ' + CENIK, hlaskaTyp: 'varovani',
      soubor: 'Z.json', cenikCeka: { soubor: 'Z.json', text: CENIK } }, st),
    jeAdminOnline: () => true, onlineOtiskyNacti: () => Promise.resolve(true),
    onlineZalohaDoSlozkyAuto: () => Promise.resolve(false),
    onlineVerzeInfo: () => ({ verze: volby.verze === undefined ? null : volby.verze, platnoOd: '' }),
    onlineKopieDiskAuto: async () => {
      if (volby.bezKopie) { ctx.onlineZprava('Denní kopie zálohy se sama uložila na Disk: _Zaloha Netlify DB/x.json.gz (4 kB).'); return true; }
      ctx.ONLINE_STAV.kopieDiskCeka = { duvod: 'slozka', text: 'Denní kopie zálohy na Disk čeká: DŮVOD.' };
      ctx.onlineZprava('Denní kopie zálohy na Disk čeká: DŮVOD.', 'varovani'); return false;
    },
    uloZalohaHlidka: () => null, uloKopieDiskStav: () => null, uloRetenceVarovani: () => null, render: () => {},
    onlineZprava: (t, typ) => { ctx.ONLINE_STAV.hlaska = t || ''; ctx.ONLINE_STAV.hlaskaTyp = typ || ''; } };
  vm.createContext(ctx);
  vm.runInContext(predrad + '\n' + zaloha + '\nthis.f = onlineZalohaAuto;', ctx);
  await ctx.f('Heslo.883');
  return ctx.ONLINE_STAV;
}

(async () => {
  {
    const s = await souhrn({});
    test('#883: souhrn záloh správce varování o ceníku nepřepíše (je vepředu)', s.hlaska.indexOf(CENIK) === 0, s.hlaska);
    test('#883: důvod kopie na Disk zůstane vidět vedle ceníku', /Denní kopie zálohy na Disk čeká: DŮVOD\./.test(s.hlaska), s.hlaska);
    test('#883: lišta zůstane varováním', s.hlaskaTyp === 'varovani', s.hlaskaTyp);
  }
  {
    const s = await souhrn({}, { bezKopie: true });
    test('#883: i bez varování záloh (kopie se pořídila) zůstane ceník vepředu, hláška o kopii za ním',
      s.hlaska.indexOf(CENIK) === 0 && /sama uložila na Disk/.test(s.hlaska) && s.hlaskaTyp === 'varovani', s);
  }
  {
    const s = await souhrn({}, { verze: 12 });
    test('#883: platný ceník mezitím nasazený → věta o čekání se nepřidá', s.hlaska.indexOf(CENIK) < 0, s.hlaska);
    const j = await souhrn({ soubor: 'Jina.json' });
    test('#883: otevřená jiná zakázka → věta o čekání se nepřidá', j.hlaska.indexOf(CENIK) < 0, j.hlaska);
    const n = await souhrn({ cenikCeka: null });
    test('#883: bez čekání na ceník souhrn záloh beze změny', n.hlaska === 'Denní kopie zálohy na Disk čeká: DŮVOD.', n.hlaska);
  }
  {
    /* věta už v hlášce je → nezdvojí se */
    const ctx = { ONLINE_STAV: { hlaska: 'Úvod. ' + CENIK, hlaskaTyp: 'varovani', soubor: 'Z.json', cenikCeka: { soubor: 'Z.json', text: CENIK } },
      onlineVerzeInfo: () => ({ verze: null }), onlineZprava: (t, typ) => { ctx.ONLINE_STAV.hlaska = t; ctx.ONLINE_STAV.hlaskaTyp = typ; } };
    vm.createContext(ctx);
    vm.runInContext(predrad + '\nthis.f = onlineCenikCekaPredrad;', ctx);
    test('#883: věta, která v hlášce už je, se nezdvojí', ctx.f() === false && ctx.ONLINE_STAV.hlaska === 'Úvod. ' + CENIK);
  }
  {
    /* onlineOtevri: věta se zapamatuje, text lišty jako dřív (K77-N1) */
    const otevri = usek('async function onlineOtevri(', '\nfunction ');
    test('#883: onlineOtevri zapamatuje větu o čekání na ceník (ONLINE_STAV.cenikCeka)',
      /ONLINE_STAV\.cenikCeka = cenikVeta \? \{ soubor, text: cenikVeta \} : null;/.test(otevri));
    test('#883: věta K77-N1 v onlineOtevri beze změny textu',
      otevri.indexOf("'" + CENIK + "'") > 0
      && otevri.indexOf("'Kalkulace z Pipedrive čeká na platný ceník — zůstává jen ke čtení; připraví se, jakmile se ceník načte (jinak obnovte stránku F5).'") > 0);
    test('#883: odhlášení čekání na ceník zapomene', /ONLINE_STAV\.cenikCeka = null;/.test(usek('function onlineOdhlas(', '/* ---------- platný ceník ze serveru')));
  }
  console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka', e && e.stack); process.exit(1); });
