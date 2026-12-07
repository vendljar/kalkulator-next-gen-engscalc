/* ============================================================
 * K70-N3 (TESTOVÁNÍ 4, STAV_KOLO70A; J. V. 30. 11. 2026): klik na
 * „⚠ Zkopírovat zálohu na Disk teď" v liště nahoře a „nic se nestalo".
 * onlineKopieDiskTed hlásila výsledek jen do ONLINE_STAV.hlaska, kterou
 * lišta nekreslí; při selhání zůstal žlutý pruh beze změny.
 *
 * Tady (vm nad úsekem src/ui/online_ui.js, rychlá sada pro mutace):
 *   - mimo otevřenou kartu Nastavení → Databáze jde výsledek (chyba
 *     i úspěch) do modálu hlaska();
 *   - v kartě Databáze modál nevyskočí (hláška v kartě, bez zdvojení);
 *   - selhání zapíše ONLINE_STAV.kopieDiskCeka = { duvod: 'chyba', text };
 *   - zamítnuté právo → složka zapomenuta, hláška s návodem; druhý klik
 *     nabídne výběr složky;
 *   - lišta nese důvod v bublině tlačítka (title z kopieDiskCeka.text);
 *   - doplněk koordinace (J. V. 30. 11. ~13:00, tlačítka záloh šedá): krok,
 *     který nikdy neodpoví (načtení složky, sonda Disku, žádost o právo,
 *     výběr složky, kopie), do limitu skončí hláškou „Kopie se nedokončila —
 *     …" a ONLINE_STAV.pracuje se vrátí na false;
 *   - onlineUloz: synchronní výjimka při odeslání nenechá pracuje = true.
 * Prohlížečový průchod: overit_k70n3_kopie_lista.mjs.
 *
 *   - MD2 (#836 N1): opuštěná kopie běží dál; druhý klik se odmítne, dokud
 *     původní slib neskončí (KOPIE_DISK.bezi, nezávislé na limitu).
 * Pojistka: na 86a30c1 (integrace před opravou; funkce shodná s main
 * 4e69c27) 6 OK / 27 FAIL; na e7bd9bd (první část opravy bez limitů)
 * 18 OK / 15 FAIL; po opravě 33 / 0.
 * MD2: na aa847d7 (před MD2) 38 OK / 7 FAIL; po opravě 45 / 0.
 * Revize FABLE 2 (N1 strop 2× limit + rada F5, N2 kontrola před kopií): na 94265b4 45 OK / 6 FAIL; po 53 / 0 (s kontrolou „odmítnutí hned na začátku“).
 * Spuštění: node src/test_k70n3_kopie_lista.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const zdroj = fs.readFileSync(__dirname + '/ui/online_ui.js', 'utf8');
const usek = (od, po) => { const a = zdroj.indexOf(od), b = zdroj.indexOf(po, a + 1); return a > 0 && b > a ? zdroj.slice(a, b) : ''; };
const pomocne = usek('const KOPIE_DISK_NENALEZENA_CHYBY', 'async function kopieDiskSha256(');
const ted = usek('async function onlineKopieDiskTed(', '/* SAMOČINNÁ KOPIE PO PŘIHLÁŠENÍ');
const lista = usek('  const kc = jeAdminOnline() && !nahled && ONLINE_STAV.kopieDiskCeka;', '  const pripTl =');
const uloz = usek('function onlineUloz(opts) {', '/* K54-N1 (N5): text pro okno, jehož kalkulaci');
const LIMIT = 40;   // ms — místo minut v aplikaci
const NIKDY = () => new Promise(() => {});

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const SL = '_Zaloha Netlify DB';

function slozka(o = {}) {
  const st = { pravo: o.pravo || 'granted', odpoved: o.odpoved || 'granted', visi: o.visi || '' };
  return { kind: 'directory', name: SL, __st: st,
    queryPermission: async () => st.pravo,
    requestPermission: () => st.visi === 'pravo' ? NIKDY() : Promise.resolve(st.pravo === 'prompt' ? (st.pravo = st.odpoved) : st.pravo),
    values() { return { [Symbol.asyncIterator]() { return this; },
      next() { if (st.visi === 'sonda') return NIKDY(); return this.dal(); },
      async dal() { if (st.pravo !== 'granted') throw new DOMException('Permission was denied.', 'NotAllowedError'); return { done: true }; },
      async return() { return { done: true }; } }; } };
}

function kontext(o = {}) {
  const c = { Promise, String, Error, Object, DOMException, setTimeout, clearTimeout, zpravy: [], modaly: [], vyber: 0, provedeno: 0,
    ULO_KOPIE_DISK_SLOZKA: SL,
    ONLINE_STAV: { pracuje: false, kopieDiskCeka: { duvod: 'slozka', text: 'čeká' } },
    jeAdminOnline: () => true, render: () => {},
    onlineZprava: (t, typ) => { c.zpravy.push([String(t), typ || '']); },
    hlaska: (t, opts) => { c.modaly.push([String(t), (opts && opts.nadpis) || '']); return Promise.resolve(); },
    nastOtevreno: () => !!o.databaze, nastPanelAktivni: () => ({ id: o.databaze ? 'databaze' : 'obecne' }),
    kopieDiskIdb: () => Promise.resolve(true),
    uloPravo: async (h, tiche) => { const s = await h.queryPermission(); if (s === 'granted') return true; if (tiche) return false; return (await h.requestPermission()) === 'granted'; },
    kopieDiskVelikost: (b) => b + ' B', kopieDiskUklidText: () => '',
    kopieDiskProved: async () => { c.provedeno++; if (o.visi === 'kopie') return NIKDY();
      if (o.rucne) return new Promise((res, rej) => { c.dobehni = () => res({ soubor: 'otisk_main_2026-11-30_0300.json.gz', velikostB: 2048, puvod: 'nocni-otisk', otisk: '2026-11-30' }); c.selzi = () => rej(new Error('zápis selhal')); }); if (o.provedChyba) throw new Error(o.provedChyba); return { soubor: 'otisk_main_2026-11-30_0300.json.gz', velikostB: 2048, puvod: 'nocni-otisk', otisk: '2026-11-30' }; },
    window: {} };
  c.KOPIE_DISK = { slozka: o.slozka || null, nacteno: true, pravoPredem: null };
  if (o.limit) c.KOPIE_DISK.limitMs = { slozka: LIMIT, sonda: LIMIT, pravo: LIMIT, vyber: LIMIT, kopie: o.limitKopie || LIMIT };
  c.nacteni = 0;
  c.kopieDiskSlozka = () => { c.nacteni++; return o.visi === 'slozka' ? NIKDY() : Promise.resolve(c.KOPIE_DISK.slozka); };
  if (o.picker !== false) c.window.showDirectoryPicker = async () => {
    c.vyber++;
    if (o.visi === 'vyber') return NIKDY();
    if (o.beziPriVyberu) c.KOPIE_DISK.bezi = NIKDY();   // FABLE 2 N2: mezitím začala kopie po přihlášení
    if (o.picker) throw new DOMException(o.picker[1], o.picker[0]);
    return slozka(o.pickerSlozka || {}); };
  vm.createContext(c);
  vm.runInContext(pomocne + ted + '\nthis.ted = onlineKopieDiskTed;', c);
  return c;
}
const modal = (c) => (c.modaly[c.modaly.length - 1] || ['', ''])[0];

(async () => {
  test('K70-N3: úseky zdroje nalezeny', !!pomocne && !!ted && !!lista);
  /* ---- zamítnuté právo → modál s návodem, ceka = chyba, složka zapomenuta; druhý klik → výběr ---- */
  {
    const c = kontext({ slozka: slozka({ pravo: 'prompt', odpoved: 'denied' }) });
    const v = await c.ted();
    test('K70-N3: zamítnuté právo → modál hlaska() s důvodem',
      v === false && c.modaly.length === 1 && /nepovolil zápis do složky „_Zaloha Netlify DB"/.test(modal(c)), c.modaly);
    test('K70-N3: modál má nadpis o nepořízené kopii', /nepořídila/.test((c.modaly[0] || [])[1]), c.modaly);
    test('K70-N3: návod — vyberte „_Zaloha Netlify DB" na Disku Google a zápis povolte',
      /vyberte složku „_Zaloha Netlify DB" na Disku Google a zápis povolte/.test(modal(c)), modal(c));
    test('K70-N3: kopieDiskCeka = { duvod: chyba, text: důvod }',
      !!c.ONLINE_STAV.kopieDiskCeka && c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba'
      && /nepovolil zápis/.test(c.ONLINE_STAV.kopieDiskCeka.text), c.ONLINE_STAV.kopieDiskCeka);
    test('K70-N3: složka zapomenuta (#571)', c.KOPIE_DISK.slozka === null);
    const v2 = await c.ted();
    test('K70-N3: druhý klik → výběr složky → kopie, modál s potvrzením',
      v2 === true && c.vyber === 1 && /^Záloha zkopírována na Disk/.test(modal(c)), [c.vyber, modal(c)]);
    test('K70-N3: po úspěchu výzva zhasne', c.ONLINE_STAV.kopieDiskCeka === null);
  }
  /* ---- zrušený výběr ---- */
  {
    const c = kontext({ picker: ['AbortError', 'The user aborted a request.'] });
    const v = await c.ted();
    test('K70-N3: zrušený výběr složky → modál „složka nebyla vybrána" s návodem',
      v === false && /složka nebyla vybrána/.test(modal(c)) && /na Disku Google/.test(modal(c)), c.modaly);
    test('K70-N3: zrušený výběr → kopieDiskCeka chyba', c.ONLINE_STAV.kopieDiskCeka && c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba'
      && /nebyla vybrána/.test(c.ONLINE_STAV.kopieDiskCeka.text), c.ONLINE_STAV.kopieDiskCeka);
  }
  /* ---- bez pickeru ---- */
  {
    const c = kontext({ picker: false });
    await c.ted();
    test('K70-N3: prohlížeč bez showDirectoryPicker → modál „neumí zapisovat do složky"',
      /neumí zapisovat do složky/.test(modal(c)) && c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba', c.modaly);
  }
  /* ---- User activation is required ---- */
  {
    const c = kontext({ picker: ['SecurityError', 'User activation is required to request permissions.'] });
    await c.ted();
    test('K70-N3: „User activation is required" → modál „Kopii zálohy na Disk se nepodařilo pořídit"',
      /^Kopii zálohy na Disk se nepodařilo pořídit/.test(modal(c)) && c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba', c.modaly);
  }
  /* ---- chyba kopie ---- */
  {
    const c = kontext({ slozka: slozka(), provedChyba: 'server zálohu nevydal' });
    await c.ted();
    test('K70-N3: chyba kopie → modál s důvodem a ceka', /server zálohu nevydal/.test(modal(c))
      && /server zálohu nevydal/.test(c.ONLINE_STAV.kopieDiskCeka.text), c.modaly);
  }
  /* ---- v kartě Databáze bez modálu ---- */
  {
    const c = kontext({ databaze: true, picker: ['AbortError', 'x'] });
    await c.ted();
    test('K70-N3: v kartě Databáze modál nevyskočí, hláška jde do karty',
      c.modaly.length === 0 && /složka nebyla vybrána/.test((c.zpravy[c.zpravy.length - 1] || [''])[0]), [c.modaly, c.zpravy]);
    test('K70-N3: v kartě Databáze se důvod i tak poznamená', c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba');
    const u = kontext({ databaze: true, slozka: slozka() });
    await u.ted();
    test('K70-N3: úspěch v kartě Databáze bez modálu', u.modaly.length === 0 && /Záloha zkopírována/.test(u.zpravy[u.zpravy.length - 1][0]));
  }
  /* ---- visící kroky → do limitu hláška a pracuje = false ---- */
  const visi = async (nazev, o, vzor) => {
    const c = kontext(Object.assign({ limit: true }, o));
    const t0 = Date.now();
    const v = await Promise.race([c.ted(), new Promise(r => setTimeout(() => r('VISÍ'), 2000))]);
    test('K70-N3 limit: ' + nazev + ' → do limitu „Kopie se nedokončila — …", pracuje = false',
      v === false && c.ONLINE_STAV.pracuje === false && /^Kopie se nedokončila — /.test(modal(c)) && vzor.test(modal(c))
      && Date.now() - t0 < 1500, [v, c.ONLINE_STAV.pracuje, modal(c)]);
    test('K70-N3 limit: ' + nazev + ' → kopieDiskCeka chyba s důvodem a radou',
      !!c.ONLINE_STAV.kopieDiskCeka && c.ONLINE_STAV.kopieDiskCeka.duvod === 'chyba'
      && /nedokončila/.test(c.ONLINE_STAV.kopieDiskCeka.text) && /znovu volná/.test(c.ONLINE_STAV.kopieDiskCeka.text), c.ONLINE_STAV.kopieDiskCeka);
  };
  await visi('žádost o právo zápisu nikdy neodpoví', { slozka: slozka({ pravo: 'prompt', visi: 'pravo' }) }, /právo zápisu/);
  await visi('sonda složky na Disku nikdy neodpoví', { slozka: slozka({ visi: 'sonda' }) }, /neodpověděla do 30 s/);
  await visi('žádost o právo po výběru složky nikdy neodpoví', { pickerSlozka: { pravo: 'prompt', visi: 'pravo' } }, /právo zápisu/);
  await visi('výběr složky nikdy neskončí', { visi: 'vyber' }, /výběr složky se nedokončil/);
  await visi('načtení zapamatované složky nikdy neskončí', { visi: 'slozka' }, /nepodařilo načíst z prohlížeče/);
  await visi('stažení a zápis zálohy nikdy neskončí', { slozka: slozka(), visi: 'kopie' }, /stažení a zápis zálohy/);
  {
    const c = kontext({ limit: true, slozka: slozka() });
    test('K70-N3 limit: rychlý průchod limit nepřeruší', (await c.ted()) === true && /^Záloha zkopírována/.test(modal(c)));
  }
  test('K70-N3 limit: aplikace má výchozí limity všech kroků',
    /limitMs: \{ slozka: \d+, sonda: \d+, pravo: \d+, vyber: \d+, kopie: \d+ \}/.test(zdroj), '');
  /* ---- MD2 (#836 N1, revize Fable): opuštěná kopie běží dál → druhý klik odmítnut ---- */
  const mdBezi = async (konec, nazev) => {
    const c = kontext({ limit: true, slozka: slozka(), rucne: true });
    const v1 = await c.ted();
    test('MD2 ' + nazev + ': první klik — kopie po limitu opuštěna, pracuje = false',
      v1 === false && /^Kopie se nedokončila — /.test(modal(c)) && c.ONLINE_STAV.pracuje === false && c.provedeno === 1, [v1, modal(c)]);
    const ceka = c.ONLINE_STAV.kopieDiskCeka;
    const v2 = await c.ted();
    test('MD2 ' + nazev + ': druhý klik, dokud původní slib běží → odmítnut hláškou „Předchozí kopie ještě dobíhá…“, druhá kopie se nespustí',
      v2 === false && c.provedeno === 1 && /^Předchozí kopie ještě dobíhá/.test(modal(c)) && c.ONLINE_STAV.pracuje === false,
      [v2, c.provedeno, modal(c)]);
    test('MD2 ' + nazev + ': odmítnutí nepřepíše důvod v liště (kopieDiskCeka) ani nesáhne na výběr složky',
      c.ONLINE_STAV.kopieDiskCeka === ceka && c.vyber === 0);
    test('MD2 ' + nazev + ': odmítnutí hned na začátku — složka se ani nenačítá (jen první klik)', c.nacteni === 1, c.nacteni);
    konec(c);
    await new Promise(r => setTimeout(r, 5));
    test('MD2 ' + nazev + ': po skončení původního slibu příznak zhasne', !c.KOPIE_DISK.bezi);
    const v3 = await Promise.race([c.ted(), new Promise(r => setTimeout(() => r('VISÍ'), 50))]);
    test('MD2 ' + nazev + ': třetí klik po doběhnutí → nová kopie se spustí', c.provedeno === 2, [v3, c.provedeno]);
  };
  await mdBezi(c => c.dobehni(), 'doběhnutí');
  await mdBezi(c => c.selzi(), 'selhání');
  {
    const c = kontext({ slozka: slozka() });
    const v = await c.ted();
    test('MD2: běžná kopie bez limitu příznak po sobě uvolní', v === true && !c.KOPIE_DISK.bezi);
  }
  /* ---- revize FABLE 2 N1: uvízlá kopie — strop 2× limit kroku, rada F5 ---- */
  {
    const L = 100;   // limit kopie v testu; strop = 2 × L
    const c = kontext({ limit: true, limitKopie: L, slozka: slozka(), visi: 'kopie' });
    const t0 = Date.now();
    await c.ted();
    const v2 = await c.ted();
    test('MD2 N1: uvízlá kopie — druhý klik odmítnut s radou „obnovte stránku (F5) a zkuste to znovu“',
      v2 === false && c.provedeno === 1 && /^Předchozí kopie ještě dobíhá/.test(modal(c)) && /obnovte stránku \(F5\) a zkuste to znovu/.test(modal(c)), modal(c));
    await new Promise(r => setTimeout(r, Math.max(0, t0 + 1.5 * L - Date.now())));
    test('MD2 N1: po 1,5× limitu příznak pořád drží (strop není 1× limit)', !!c.KOPIE_DISK.bezi, Date.now() - t0);
    await new Promise(r => setTimeout(r, Math.max(0, t0 + 2 * L + 80 - Date.now())));
    test('MD2 N1: po stropu 2× limit se příznak uvolní, i když slib nikdy neskončí', !c.KOPIE_DISK.bezi, Date.now() - t0);
    await c.ted();
    test('MD2 N1: po stropu další klik kopii spustí', c.provedeno === 2, c.provedeno);
    test('MD2 N1: aplikace — strop 2× limit kroku kopie', /if \(ms > 0\) t = setTimeout\(konec, 2 \* ms\);/.test(zdroj));
  }
  /* ---- revize FABLE 2 N2: kopie po přihlášení začala během výběru složky ---- */
  {
    const c = kontext({ beziPriVyberu: true });
    const v = await c.ted();
    test('MD2 N2: kopie začala během výběru složky → ruční kopie se nespustí, hláška „Předchozí kopie ještě dobíhá…“',
      v === false && c.vyber === 1 && c.provedeno === 0 && /^Předchozí kopie ještě dobíhá/.test(modal(c)) && c.ONLINE_STAV.pracuje === false,
      [v, c.vyber, c.provedeno, modal(c)]);
  }
  {
    const auto = usek('async function onlineKopieDiskAuto(', '/* #571 DZ: žádost o právo zápisu');
    test('MD2: kopie po přihlášení drží týž příznak a při běžící kopii nezačne',
      /if \(KOPIE_DISK\.bezi\) return kopieDiskCeka\(/.test(auto) && /obnovte stránku \(F5\) a zkuste to znovu/.test(auto) && /await kopieDiskBezi\(kopieDiskProved\(h, hesloPrihlaseni\)\)/.test(auto), '');
  }
  /* ---- onlineUloz: synchronní výjimka při odeslání ---- */
  {
    const i = uloz.indexOf('  ONLINE_STAV.pracuje = true;\n  let odeslani;');
    test('K70-N3 uložení: pracuje = true až za synchronní přípravou (slevy, snímky, tělo)',
      i > 0 && uloz.indexOf('onlineSlevyOtisk(ZAK)') < i && uloz.indexOf('zamekSnimkyVrat()') < i, i);
    test('K70-N3 uložení: synchronní výjimka onlineApi → odmítnutý slib (vrátí pracuje přes .then)',
      /* PN2 N1: volitelné volby (keepalive) za tělem nevadí — rozhoduje try/catch kolem volání. */
      /try \{ odeslani = onlineApi\('\/api\/zakazky', telo[^;]*\); \} catch \(e\) \{ odeslani = Promise\.reject\(e\); \}/.test(uloz)
      && /const beh = odeslani\.then\(/.test(uloz), '');
  }
  /* ---- lišta: bublina tlačítka nese důvod ---- */
  test('K70-N3: tlačítko v liště nese důvod v bublině (title z kopieDiskCeka.text)',
    /id="online-lista-kopie-disk"/.test(lista) && /title="\$\{esc\(kc\.text\)\}"/.test(lista), lista);

  console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
  process.exit(fail ? 1 : 0);
})();
