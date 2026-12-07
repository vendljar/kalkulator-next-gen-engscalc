/* ZK2 #877 (7. 12. 2026) — DIALOG „ULOŽIT I DO KARTY ZÁKAZNÍKA“, KLIENT.
 * Logika zakaznikNabidniAktualizaci (src/ui/zakaznici_ui.js) ve vm se stuby.
 *
 *  – po „Ano“ vrátí server návrh (navrh + zprava) → zpráva se ukáže jednou,
 *    další uložení se stejnými rozdíly dialog NEukáže;
 *  – po „Ne“ další uložení dialog NEukáže; jiná hodnota v zakázce → zeptá se;
 *  – odpověď se pamatuje v zakázce (zakaznikKartaOdpoved), ne jinde;
 *  – serveru jde jméno uložené zakázky (zakazka);
 *  – chyba sítě → krátká hláška, odpověď zapomenutá (zeptá se příště);
 *  – souběžné uložení během otevřeného dotazu nezařadí druhý dialog.
 * Pojistka: se zakaznici_ui.js z acd650e 3 OK / 8 FAIL a výjimka (běh nedoběhne); po opravě 13 OK / 0 FAIL;
 * Z2 (otisk ≤ 4 kB): s otiskem z 509f58a (celý JSON) 1 FAIL, po opravě 15 OK / 0 FAIL.
 * Spuštění: cd src && node test_zk2_karta_dialog.js */
const vm = require('vm');
const fs = require('fs');
const path = require('path');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 300)); } };

const zdroj = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const KARTA = { nazev: 'Smyšlená Karta s.r.o.', ico: '12345678', kontaktOsoba: 'Stará Osoba', autor: 'jiny@priklad.cz' };

function prostredi({ odpovedi = [], server } = {}) {
  const st = { potvrd: [], hlaska: [], api: [], render: 0 };
  const zast = {};
  const ctx = vm.createContext({
    console, JSON, Math, String, Set, Map, Array, Object, Date, Number, RegExp, Promise, Error,
    esc: s => String(s), escJs: s => String(s), setTimeout: () => 0,
    document: { getElementById: () => null },
    potvrd: (t) => { st.potvrd.push(t); return Promise.resolve(odpovedi.length ? odpovedi.shift() : false); },
    hlaska: (t) => { st.hlaska.push(t); return Promise.resolve(); },
    onlineApi: (url, telo) => { st.api.push({ url, telo: JSON.parse(JSON.stringify(telo)) }); return server ? server(telo) : Promise.resolve({ ok: true, klic: '12345678', zakaznik: telo.zakaznik }); },
    render: () => { st.render++; },
    zakazniciMozne: () => true,
    ONLINE_STAV: { bezi: true, soubor: 'ulozena-zakazka', ja: { email: 'ja@priklad.cz', role: 'Obchodník' } },
  });
  vm.runInContext(zdroj('zakaznici.js'), ctx, { filename: 'zakaznici.js' });
  vm.runInContext(zdroj('ui/zakaznici_ui.js'), ctx, { filename: 'ui/zakaznici_ui.js' });
  vm.runInContext('var ZAK = ' + JSON.stringify({ objednatel: KARTA.nazev, ico: KARTA.ico, kontakt: 'Nová Osoba', zakaznikId: '12345678', zastupci: zast }) + ';'
    + 'ZAK_DB.seznam = [' + JSON.stringify(KARTA) + '];', ctx);
  return { ctx, st, ulozeni: (soubor) => vm.runInContext('zakaznikNabidniAktualizaci(' + JSON.stringify(soubor) + ')', ctx) };
}
const navrh = (telo) => Promise.resolve({ ok: true, klic: '12345678', navrh: true,
  zprava: 'Kartu mění jen její autor (jiny@priklad.cz) a administrátor. Vaše úprava se uložila jako návrh změny.',
  zakaznik: Object.assign({}, KARTA, { navrhy: [{ id: 'a', kdo: 'ja@priklad.cz', zmeny: { kontaktOsoba: 'Nová Osoba' } }] }) });

(async () => {
  /* 1) Ano → server vrátí návrh. */
  {
    const p = prostredi({ odpovedi: [true, true], server: navrh });
    await p.ulozeni('ulozena-zakazka');
    test('Ano: dialog jednou, POST karty odešel', p.st.potvrd.length === 1 && p.st.api.length === 1, p.st);
    test('Ano: serveru jde jméno uložené zakázky', p.st.api[0] && p.st.api[0].telo.zakazka === 'ulozena-zakazka', p.st.api[0]);
    test('Ano + návrh: zpráva serveru se ukáže', p.st.hlaska.length === 1 && /návrh změny/.test(p.st.hlaska[0]), p.st.hlaska);
    for (let i = 0; i < 5; i++) await p.ulozeni('ulozena-zakazka');   // autosave ×5
    test('Ano: další uložení se stejnými rozdíly dialog NEukáže', p.st.potvrd.length === 1, p.st.potvrd.length);
    test('Ano: zpráva o návrhu jen jednou (žádný další POST)', p.st.hlaska.length === 1 && p.st.api.length === 1, p.st);
    const odp = vm.runInContext('ZAK.zakaznikKartaOdpoved', p.ctx);
    test('odpověď je uložená v zakázce (pole zakaznikKartaOdpoved)', odp && odp.odpoved === 'ano' && typeof odp.otisk === 'string', odp);
  }
  /* 2) Ne → nepamatovalo se. */
  {
    const p = prostredi({ odpovedi: [false, false] });
    await p.ulozeni('z1');
    for (let i = 0; i < 3; i++) await p.ulozeni('z1');
    test('Ne: další uložení dialog NEukáže a nic neodešle', p.st.potvrd.length === 1 && p.st.api.length === 0, p.st);
    vm.runInContext("ZAK.kontakt = 'Úplně Jiná Osoba'", p.ctx);
    await p.ulozeni('z1');
    test('Ne: jiná hodnota v zakázce → zeptá se znovu', p.st.potvrd.length === 2, p.st.potvrd.length);
  }
  /* 3) Chyba sítě. */
  {
    const p = prostredi({ odpovedi: [true, true], server: () => Promise.reject(new Error('síť nedostupná')) });
    const v = await p.ulozeni('z1');
    test('chyba sítě: krátká hláška, výsledek false', v === false && p.st.hlaska.length === 1 && /nepodařilo/.test(p.st.hlaska[0]), p.st.hlaska);
    test('chyba sítě: odpověď zapomenutá', vm.runInContext('ZAK.zakaznikKartaOdpoved', p.ctx) === undefined);
    await p.ulozeni('z1');
    test('chyba sítě: příště se zeptá znovu', p.st.potvrd.length === 2, p.st.potvrd.length);
  }
  /* 4) Souběžné uložení během otevřeného dotazu. */
  {
    let pust;
    const p = prostredi();
    p.ctx.potvrd = (t) => { p.st.potvrd.push(t); return new Promise(r => { pust = r; }); };
    const prvni = p.ulozeni('z1');
    await p.ulozeni('z1');
    test('autosave během otevřeného dotazu druhý dialog nezařadí', p.st.potvrd.length === 1, p.st.potvrd.length);
    pust(false); await prvni;
    await p.ulozeni('z1');
    test('… a po odpovědi se už neptá', p.st.potvrd.length === 1, p.st.potvrd.length);
  }
  /* 5) Z2: otisk je krátký i u 20 polí po 300 znacích (server drží nejvýš 4 kB). */
  {
    const p = prostredi();
    const rozdily = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + i, zakazka: 'ž'.repeat(300) }));
    const o1 = vm.runInContext('zakaznikOdpovedOtisk', p.ctx)('12345678', rozdily);
    const o2 = vm.runInContext('zakaznikOdpovedOtisk', p.ctx)('12345678', rozdily.map((r, i) => i === 19 ? { id: r.id, zakazka: r.zakazka + 'x' } : r));
    test('Z2: otisk ≤ 4 kB i u dlouhých hodnot', typeof o1 === 'string' && Buffer.byteLength(o1, 'utf8') <= 4096 && o1.length < 80, o1);
    test('Z2: jiná hodnota = jiný otisk', o1 !== o2, [o1, o2]);
  }
  console.log('\nZK2 klient: ' + ok + ' OK, ' + fail + ' FAIL');
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log('FAIL výjimka', e && e.stack); process.exitCode = 1; });
