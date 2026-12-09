/* ============================================================
 * #894 UA1 — ÚKOLY ADMINISTRÁTORA V LIŠTĚ (src/ukoly_admin.js, src/ui/ukoly_ui.js)
 *   1. počty: jen „čeká na schválení“ (sleva i výjimka), připomínky
 *      nepřečtené správcem bez zrcadel Pipedrive, PN jako pnUiPocet
 *      (záznamy + smazané), zálohy (kopie na Disk, retence, chyba otisku);
 *   2. barva odznaku: červená se schválením, oranžová bez něj, šedá s nulou;
 *   3. štítky slev (nad strop / pod mezí / ztráta), strop řádků na skupinu;
 *   4. lišta: tlačítko jen administrátor, ne v náhledu; u administrátora
 *      nahrazuje Připomínky a PN, vedoucímu zůstávají; kopie na Disk zůstává;
 *   5. panel: escapování textu ze serveru, prázdný stav, prokliky;
 *   6. rejstřík s neznámým klíčem se nevykreslí (pojistka bez částek).
 * Pojistka: před #894 sada padá (moduly neexistují, háček v online_ui chybí).
 * Spuštění: node src/test_ukoly_admin.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const cti = f => { try { return fs.readFileSync(__dirname + '/' + f, 'utf8'); } catch (e) { return ''; } };
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const escJs = t => String(t == null ? '' : t).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\x22').replace(/</g, '\\x3c').replace(/\n/g, '\\n');

const jadro = cti('ukoly_admin.js'), ui = cti('ui/ukoly_ui.js'), build = cti('../build.py');
test('moduly existují a jsou v sestavení', !!jadro && !!ui && /'ukoly_admin\.js'/.test(build) && /'ui\/ukoly_ui\.js'/.test(build));
if (!jadro || !ui) { console.log('\n' + ok + ' prošlo, ' + (fail) + ' selhalo'); process.exit(1); }
const U = require('./ukoly_admin.js');

/* ---------- 1. a 3. počty a štítky ---------- */
const CEKA = 'čeká na schválení';
const zadosti = [
  { klic: 'a', cislo: 'CN-1', nazevAkce: 'Lipová', variantaNazev: 'Var 2', sleva: { procenta: 18, stav: CEKA } },
  { klic: 'b', cislo: 'CN-2', nazevAkce: 'Sadová', sleva: { procenta: 9, stav: CEKA, podMezi: true, ztrata: true } },
  { klic: 'c', cislo: 'CN-3', sleva: { procenta: 6, stav: CEKA, podMezi: true } },
  { klic: 'd', cislo: 'CN-4', vyjimka: { stav: CEKA, polozek: 4, pasu: 0, pozadal: 'Petra' } },
  { klic: 'e', cislo: 'CN-5', sleva: { procenta: 3, stav: 'schváleno' } },
  { klic: 'f', cislo: 'CN-6', vyjimka: { stav: 'zamítnuto' } },
  null, 'x',
];
const sch = U.ukolySchvalovani(zadosti);
test('schvalování: jen „čeká“ (4 ze 6, nesmysly přeskočí)', sch.length === 4, sch);
test('schvalování: štítky nad strop / ztráta / pod mezí / výjimka', sch.map(r => r.stitek).join('|') === 'nad strop|ztráta|pod mezí marže|výjimka', sch.map(r => r.stitek));
test('schvalování: proklik na zakázku s klíčem', sch[0].akce.co === 'zakazka' && sch[0].akce.klic === 'a' && /CN-1 · Lipová, Var 2/.test(sch[0].nadpis), sch[0]);
test('schvalování: výjimka nese počet položek a kdo požádal', /4 položek/.test(sch[3].popis) && /Petra/.test(sch[3].popis), sch[3].popis);
test('schvalování: v řádku není částka (jen procento)', !sch.some(r => /Kč/.test(r.popis + r.nadpis)), sch);

const prip = U.ukolyPripominky([
  { id: 'P-1', typ: 'chyba', text: 'Nefunguje uložení', autorJmeno: 'Petra', kdy: '2026-12-09T09:00:00Z', prectenoSpravcem: false },
  { id: 'P-2', typ: 'navrh', text: 'Filtr', kdy: '2026-12-09T10:00:00Z', prectenoSpravcem: false, zdroj: 'test' },
  { id: 'P-3', typ: 'dotaz', text: 'Přečtená', prectenoSpravcem: true },
  { id: 'P-4', typ: 'pipedrive', text: 'zrcadlo PN', prectenoSpravcem: false },
]);
test('připomínky: nepřečtené bez zrcadel Pipedrive, nejnovější první', prip.length === 2 && prip[0].akce.id === 'P-2' && prip[1].stitek === 'Chyba', prip);
test('připomínky: zdroj test je v popisu', /test/.test(prip[0].popis), prip[0].popis);

const pn = U.ukolyPipedrive([{ soubor: 's1', cisloZakazky: 'CN-9', zaznamy: [{ id: 'PN-1', druhText: 'odeslání', duvodText: 'spojení', pocet: 3 }, { id: 'PN-2', druh: 'prodej', odvozeny: true }] }],
  [{ id: 'PN-7', soubor: 's2' }]);
test('Pipedrive: záznamy + smazané (jako pnUiPocet)', pn.length === 3 && pn[0].akce.co === 'pn' && /pokusů 3/.test(pn[0].popis) && /po 30 min/.test(pn[1].popis), pn);

const db0 = U.ukolyDatabaze(null);
const db = U.ukolyDatabaze({ kopieDiskCeka: { text: 'není vybraná složka' }, retence: { dnu: 3, text: 'x' }, otiskChyba: 'Poslední pokus selhal' });
test('zálohy: nic → 0; kopie, retence a chyba otisku → 3 řádky', db0.length === 0 && db.length === 3 && db[0].akce.co === 'kopieDisk' && db[1].akce.co === 'databaze', db);

/* ---------- 2. souhrn a barva ---------- */
const nic = U.ukolySestav({});
test('souhrn: nic → 0, šedý odznak', nic.celkem === 0 && nic.barva === 'sedy' && !nic.blokuje, nic);
const bezSch = U.ukolySestav({ pripominky: [{ id: 'P-1', typ: 'dotaz', text: 'x' }] });
test('souhrn: jen připomínka → oranžový', bezSch.celkem === 1 && bezSch.barva === 'oranzovy', bezSch.barva);
const plno = U.ukolySestav({ schvalovani: zadosti, pripominky: [{ id: 'P-1', typ: 'dotaz', text: 'x' }],
  pn: { polozky: [{ soubor: 's', zaznamy: [{ id: 'PN-1' }] }], smazane: [] }, databaze: { kopieDiskCeka: { text: 't' } } });
test('souhrn: 4 + 1 + 1 + 1 = 7, červený (schválení blokuje)', plno.celkem === 7 && plno.barva === 'cerveny' && plno.blokuje, plno.skupiny.map(s => s.pocet));
const mnoho = U.ukolySestav({ pripominky: Array.from({ length: 12 }, (_, i) => ({ id: 'P-' + i, typ: 'dotaz', text: 't' + i })) });
const gp = mnoho.skupiny.find(s => s.id === 'pripominky');
test('souhrn: strop řádků na skupinu, počet zůstává celý', gp.pocet === 12 && gp.polozky.length === U.UKOLY_MAX_RADKU && gp.dalsich === 12 - U.UKOLY_MAX_RADKU, gp);
test('souhrn: nenačtený zdroj (null) se nepočítá, chyba se nese', U.ukolySestav({ schvalovani: null, chyby: { schvalovani: 'spadlo' } }).skupiny[0].chyba === 'spadlo');

/* ---------- 4.–6. UI ve vm ---------- */
function prostredi(o = {}) {
  const prvky = {};
  const doc = {
    visibilityState: 'visible',
    getElementById: id => prvky[id] || null,
    createElement: () => ({ style: {}, setAttribute() {}, addEventListener() {}, innerHTML: '' }),
    body: { appendChild: el => { prvky[el.id] = el; } },
  };
  const zaznam = { api: [], volano: [] };
  const ctx = {
    console, Promise, Date, JSON, Math, String, Array, Object, Number, document: doc, esc, escJs,
    setInterval: () => 1, clearInterval: () => {},
    ONLINE_STAV: { ja: { role: o.role || 'Administrátor', email: 'a@priklad.cz' }, kopieDiskCeka: o.kopie || null, retenceVarovani: null, otiskStav: null },
    PRIP: { sp: { nacteno: true, seznam: o.prip || [], filtr: 'nove' } },
    PN_UI: { nacteno: true, polozky: o.pn || [], smazane: [], chyba: '' },
    NAST: { nahledUzivatel: o.nahled ? { email: 'x@priklad.cz' } : null, nahledRole: '' },
    jeAdminOnline: () => (o.role || 'Administrátor') === 'Administrátor',
    onlineMozne: () => true,
    nahledJakykoli: () => !!o.nahled,
    onlineApi: url => { zaznam.api.push(url); return Promise.resolve(o.api || { zadosti: [] }); },
    renderOnlineLista: () => {},
    prepniTab: t => zaznam.volano.push('tab:' + t),
    schvOtevriZakazku: k => zaznam.volano.push('zak:' + k),
    schvPrepniRozsah: r => zaznam.volano.push('rozsah:' + r),
    pripominkySpravceOtevri: () => zaznam.volano.push('prip'),
    pripSpVyber: id => zaznam.volano.push('vyber:' + id),
    pnUiPanelOtevri: () => zaznam.volano.push('pn'),
    onlineKopieDiskTed: () => zaznam.volano.push('kopie'),
    otevriNastaveni: () => zaznam.volano.push('nast'),
    nastPanel: p => zaznam.volano.push('panel:' + p),
  };
  vm.createContext(ctx);
  vm.runInContext(cti('schvalovani.js'), ctx);
  vm.runInContext(jadro + '\n' + ui + '\nglobalThis.UKOLY = UKOLY;', ctx);
  return { ctx, zaznam, prvky };
}
const cekej = ms => new Promise(h => setTimeout(h, ms));
(async () => {
  {
    const r = prostredi({ prip: [{ id: 'P-1', typ: 'chyba', text: '<img src=x onerror=alert(1)>', prectenoSpravcem: false }] });
    const tl = r.ctx.ukolyListaTlacitko();
    test('lišta: administrátor má „Úkoly“ s počtem 1, oranžový', /id="ukoly-lista-btn"/.test(tl) && /data-ukoly-pocet="1"/.test(tl) && /ukoly-oranzovy/.test(tl), tl);
    test('lišta: vedoucí tlačítko nemá', prostredi({ role: 'Vedoucí' }).ctx.ukolyListaTlacitko() === '');
    test('lišta: v náhledu cizího pohledu nic', prostredi({ nahled: true }).ctx.ukolyListaTlacitko() === '');
    r.ctx.ukolyPanelOtevri();
    await cekej(20);
    const el = r.prvky['ukoly-panel'];
    test('panel: otevření načte rejstřík schvalování', r.zaznam.api.includes('/api/schvalovani'), r.zaznam.api);
    test('panel: text ze serveru je escapovaný', el && /&lt;img src=x/.test(el.innerHTML) && !/<img src=x/.test(el.innerHTML), el && el.innerHTML.slice(0, 400));
    test('panel: řádek připomínky a „Otevřít vše“', /data-ukoly-akce="pripominka"/.test(el.innerHTML) && /ukolySkupinaOtevri\('pripominky'\)/.test(el.innerHTML));
    r.ctx.ukolyOtevri('pripominky', 0);
    test('proklik připomínky: Nastavení → Připomínky a výběr P-1', r.zaznam.volano.join(',') === 'prip,vyber:P-1' && !r.ctx.UKOLY.panel, r.zaznam.volano);
  }
  {
    const r = prostredi({ api: { zadosti: [{ klic: 'z1', cislo: 'CN-1', sleva: { procenta: 20, stav: CEKA } }] }, kopie: { text: 'čeká' } });
    await r.ctx.ukolyNacti(false);
    const tl = r.ctx.ukolyListaTlacitko();
    test('schválení → červený odznak 2 (sleva + kopie na Disk)', /data-ukoly-pocet="2"/.test(tl) && /ukoly-cerveny/.test(tl), tl);
    r.ctx.ukolyPanelOtevri(); await cekej(20);
    r.ctx.ukolyOtevri('schvalovani', 0);
    test('proklik slevy: záložka Schvalování a zakázka', r.zaznam.volano.join(',') === 'tab:schvalovani,zak:z1', r.zaznam.volano);
    r.zaznam.volano.length = 0;
    r.ctx.ukolyOtevri('databaze', 0);
    test('proklik kopie na Disk: spustí kopii (klik)', r.zaznam.volano.join(',') === 'kopie', r.zaznam.volano);
    r.zaznam.volano.length = 0;
    r.ctx.ukolySkupinaOtevri('schvalovani');
    test('Otevřít vše schvalování: všechny zakázky', r.zaznam.volano.join(',') === 'tab:schvalovani,rozsah:vse', r.zaznam.volano);
  }
  {
    const r = prostredi({ api: { zadosti: [{ klic: 'z1', cislo: 'CN-1', cena: 1000, sleva: { procenta: 20, stav: CEKA } }] } });
    await r.ctx.ukolyNacti(false);
    test('rejstřík s neznámým klíčem (cena) se nepočítá a hlásí chybu', /data-ukoly-pocet="0"/.test(r.ctx.ukolyListaTlacitko()) && /neznámé údaje/.test(r.ctx.UKOLY.schvChyba), r.ctx.UKOLY.schvChyba);
  }
  {
    const r = prostredi({});
    r.ctx.ukolyPanelOtevri(); await cekej(20);
    test('prázdný stav: „Nic nečeká“ a šedá nula', /Nic nečeká/.test(r.prvky['ukoly-panel'].innerHTML) && /ukoly-sedy/.test(r.ctx.ukolyListaTlacitko()));
    r.ctx.ukolyReset();
    test('odhlášení: panel zavřený, stav prázdný', !r.ctx.UKOLY.panel && r.ctx.UKOLY.schv === null && r.prvky['ukoly-panel'].style.display === 'none');
  }
  /* ---------- háčky v online_ui a schvalovani_ui ---------- */
  const onl = cti('ui/online_ui.js'), sui = cti('ui/schvalovani_ui.js');
  test('online_ui: tlačítko Úkoly nahrazuje Připomínky a PN, kopie na Disk zůstává',
    /const pripTl = !ukolyTl && /.test(onl) && /const pnTl = !ukolyTl && /.test(onl) && /jmenoHtml \+ nahledMenuHtml\(\) \+ ukolyTl \+ kopieTl \+ pripTl \+ pnTl/.test(onl));
  {
    let pust;
    const r = prostredi({});
    r.ctx.onlineApi = () => new Promise(h => { pust = h; });
    const vysl = await Promise.race([r.ctx.ukolyPoPrihlaseni().then(() => 'hotovo'), cekej(50).then(() => 'ceka')]);
    test('přihlášení nečeká na rejstřík schvalování (pomalý server)', vysl === 'hotovo' && !!r.ctx.UKOLY.nacita, vysl);
    pust({ zadosti: [] });
  }
  test('online_ui: načtení po přihlášení a úklid při odhlášení', /ukolyPoPrihlaseni\(\)\.catch/.test(onl) && /ukolyReset\(\)/.test(onl));
  test('schvalovani_ui: přehled srovná počet v liště', /ukolySchvalovaniPrevezmi\(d\.zadosti/.test(sui));

  console.log('\n' + ok + ' prošlo, ' + fail + ' selhalo');
  process.exit(fail ? 1 : 0);
})();
