/* ============================================================
 * #885 KO885 (J. V. 9. 12. 2026, mez B288) — karta „Kontakty do Pipedrive“
 * (src/ui/odeslani_pd_ui.js koPd*, krycí list OCK i PROJ):
 *   1. náhled posílá jen soubor, id řídícího, akci a variantu (POST /api/pd/zakaznik);
 *   2. tabulka osob: stavy, escapování, volby jen tam, kde je server dovolí
 *      (hlavní osoba, přepis pole, „možná už je“ s výchozím „použít existující“);
 *   3. zápis až po potvrzení, s otiskem a volbami; Ne = nic; volba hlavní osoby
 *      u „možná“ přepnutého na existující bez telefonu se zahodí;
 *   4. po zapsaném odeslání nabídky se karta nabídne jen, je-li co dělat;
 *   5. krycí list OCK i PROJ kartu vkládá;
 *   6. #908 (J. V. 16. 12.): osoba JINÉ organizace / bez organizace — bez zaškrtnutí
 *      u řádku se nenabízí účastník, pole ani hlavní osoba a zápis ji neposílá;
 *      zaškrtnutím se nabídne vše a zápis pošle volby.cizi; odškrtnutí zruší i hlavní osobu.
 * Server testuje netlify/test_885_kontakty.mjs.
 * Pojistka: před #885 koPdHtml / koPdNahled nejsou → sada padá v bodě 0.
 * Pojistka #908: před opravou chybí zaškrtnutí data-kopd-cizi a volby.cizi → padá bod 3 a 6.
 * Spuštění: node src/test_885_kontakty_ui.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const cekej = ms => new Promise(h => setTimeout(h, ms));
const KOD = fs.readFileSync(__dirname + '/ui/odeslani_pd_ui.js', 'utf8');
const escHtml = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const NAHLED = {
  ok: true, zakaznik: { id: 'z1', pismeno: '', nazev: 'Zákazník', rezim: 'ridici' }, deal: { id: 1234, nazev: 'D' },
  organizace: { stav: 'deal', id: 7, nazev: 'Org <i>X</i>', ico: '', duvod: '' },
  osoby: [
    { role: 'kontakt', nazev: 'Kontakt zákazníka', jmeno: '<img src=x onerror=alert(1)>', email: 'a@priklad.cz', tel: '+420 000 000 001', stav: 'zalozi',
      duvod: 'založí se', ucastnik: 'pridat', pole: null, hlavni: '', kandidat: null },
    { role: 'smluvni', nazev: 'Ve věcech smluvních', jmeno: 'Smluvní', email: 's@priklad.cz', tel: '', stav: 'nalezena', id: 5, text: 'Smluvní (Org)', duvod: 'je',
      ucastnik: 'uz', pole: { klic: 'kontaktSmluvni', nazev: 'Kontakt – ve věcech smluvních', dnes: 9, dnesText: 'Lucie', stav: 'jine' }, hlavni: 'nemá e-mail i telefon', kandidat: null },
    { role: 'obchodni', nazev: 'Ve věcech obchodních', jmeno: 'Tomáš', email: 't@priklad.cz', tel: '', stav: 'mozna', id: null, duvod: 'možná',
      ucastnik: 'pridat', pole: { klic: 'kontaktObchodni', nazev: 'Kontakt – ve věcech obchodních', dnes: 0, dnesText: '', stav: 'doplni' }, hlavni: '',
      kandidat: { id: 8, text: 'Tomáš (jiny@priklad.cz)', maEmail: true, maTel: false } },
  ],
  zastaveno: '', nicKZalozeni: false, volitelne: true, otisk: 'b'.repeat(32), zapisPovolen: true, stav: null,
  ridici: { vyhrany: false, hlavniDnes: 3, hlavniText: 'Původní', varianta: 'v1', poznamka: '' },
};

function prostredi(volby = {}) {
  const volani = [], otazky = [], hlasky = [];
  const zak = zk.novaZakazka();
  zak.cislo = '2026 - OPR - CN - 0885'; zak.pdDealId = '1234';
  zak.varianty[0].id = 'v1';
  const ctx = {
    ZAK: zak, aktivniVarianta: z => z.varianty[0], ridiciVarianta: zk.ridiciVarianta, vzRidiciId: () => 'z1',
    prodStav: () => null, potvrd: t => { otazky.push(t); return Promise.resolve(!!volby.ano); },
    hlaska: t => { hlasky.push(t); return Promise.resolve(); },
    pdVazbaPripraveno: () => Promise.resolve(true),
    ONLINE_STAV: { soubor: 'Z-0885.json', ja: { email: 'a@priklad.cz' } },
    pdnUiOnline: () => true, pdnUiSmi: () => true, pdnPodklad: () => ({ ok: true, zdroje: {} }),
    render: () => {}, esc: escHtml, escJs: s => escHtml(String(s ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")), JEKLY: null, PDN_REZIM: {},
    card: (t, inner) => '<div class="card"><h2>' + t + '</h2>' + inner + '</div>',
    onlineOtevri: () => Promise.resolve(true),
    onlineApi: (cesta, telo) => { volani.push([cesta, JSON.parse(JSON.stringify(telo))]);
      if (telo.akce === 'zapis') return Promise.resolve({ ok: true, stav: 'zapsano', zalozeno: ['osoba kontakt zákazníka', 'účastníci dealu: 2'], varovani: [] });
      return Promise.resolve(Object.assign({}, NAHLED, volby.nahled || {})); },
    setTimeout: (f) => setTimeout(f, 1), Promise, Object, Array, String, JSON, Uint8Array,
  };
  vm.createContext(ctx);
  vm.runInContext(KOD + '\n;this.KO_PD = KO_PD;', ctx);
  return { ctx, zak, volani, otazky, hlasky };
}

(async () => {
  test('0 funkce #885 jsou ve zdroji', /function koPdHtml\(/.test(KOD) && /function koPdNahled\(/.test(KOD) && /function koPdKarta\(/.test(KOD));
  if (fail) { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }

  /* 1 */
  let p = prostredi();
  await p.ctx.koPdNahledUI();
  test('1 náhled: jen soubor, řídící z1, akce a otevřená varianta', p.volani.length === 1 && p.volani[0][0] === '/api/pd/zakaznik'
    && JSON.stringify(p.volani[0][1]) === JSON.stringify({ soubor: 'Z-0885.json', zakaznik: 'z1', akce: 'nahled', varianta: 'v1' }), p.volani);

  /* 2 */
  let html = p.ctx.koPdKarta();
  test('2 karta s tabulkou a stavy', /id="koPdKarta"/.test(html) && /id="koPdTabulka"/.test(html) && /data-kopd-stav="zalozi"/.test(html)
    && /data-kopd-stav="mozna"/.test(html) && /možná už v Pipedrive je/.test(html), html.slice(0, 300));
  test('2 jméno a organizace s HTML jsou escapované', !/<img src=x/.test(html) && /&lt;img src=x/.test(html) && !/<i>X<\/i>/.test(html));
  test('2 hlavní osoba jen u kontaktu (smí) a u „možná“ ne (kandidát bez telefonu)', /data-kopd-hlavni="kontakt"/.test(html)
    && !/data-kopd-hlavni="smluvni"/.test(html) && !/data-kopd-hlavni="obchodni"/.test(html));
  test('2 přepis pole jen u smluvního (vyplněné jinou osobou)', /data-kopd-prepsat="smluvni"/.test(html) && !/data-kopd-prepsat="obchodni"/.test(html)
    && /v dealu je Lucie/.test(html));
  test('2 „možná už je“: výchozí použít existující', /value="existujici" checked/.test(html) && !/value="nova" checked/.test(html));
  test('2 tlačítko Potvrdit zapnuté', /id="koPdZapsat" onclick="koPdZapis\(\)" >/.test(html), (html.match(/id="koPdZapsat"[^>]*>/) || [])[0]);

  /* 3 */
  p = prostredi({ ano: false });
  await p.ctx.koPdNahled(false);
  p.ctx.koPdVolba('hlavni', 'kontakt', true);
  await p.ctx.koPdZapis();
  test('3 Ne → zápis se neposílá; otázka vyjmenuje kroky', p.otazky.length === 1 && /založit osobu .*kontakt zákazníka/.test(p.otazky[0])
    && /hlavní kontaktní osoba dealu: Původní → /.test(p.otazky[0]) && /původní zůstane účastníkem/.test(p.otazky[0])
    && /pole „Kontakt – ve věcech obchodních“: \(prázdné\) → Tomáš/.test(p.otazky[0]) && !p.volani.some(x => x[1].akce === 'zapis'), p.otazky);
  p = prostredi({ ano: true });
  await p.ctx.koPdNahled(false);
  p.ctx.koPdVolba('hlavni', 'kontakt', true);
  p.ctx.koPdVolba('prepsat', 'smluvni', true);
  p.ctx.koPdVolba('mozna', 'obchodni', 'nova');
  await p.ctx.koPdZapis();
  const zap = p.volani.find(x => x[1].akce === 'zapis');
  test('3 Ano → zápis s otiskem, variantou a volbami', !!zap && JSON.stringify(zap[1]) === JSON.stringify({ soubor: 'Z-0885.json', zakaznik: 'z1', akce: 'zapis',
    varianta: 'v1', otisk: 'b'.repeat(32), volby: { hlavni: 'kontakt', prepsat: ['smluvni'], mozna: { obchodni: 'nova' }, cizi: [] } }), zap);
  test('3 po zápisu hlášení v kartě', /Zapsáno do Pipedrive: osoba kontakt zákazníka, účastníci dealu: 2/.test(p.ctx.KO_PD.info), p.ctx.KO_PD.info);
  p = prostredi({ ano: true, nahled: { osoby: [Object.assign({}, NAHLED.osoby[2], { tel: '+420 000 000 001' })] } });
  await p.ctx.koPdNahled(false);
  p.ctx.koPdVolba('mozna', 'obchodni', 'nova');
  p.ctx.koPdVolba('hlavni', 'obchodni', true);
  p.ctx.koPdVolba('mozna', 'obchodni', 'existujici');   // kandidát bez telefonu → hlavní volba padá
  await p.ctx.koPdZapis();
  const zap2 = p.volani.find(x => x[1].akce === 'zapis');
  test('3 hlavní osoba u „možná“ přepnutého na existující bez telefonu se neposílá', !!zap2 && zap2[1].volby.hlavni === '', zap2);

  /* 4 */
  p = prostredi({ nahled: { nicKZalozeni: true } });
  await p.ctx.koPdNahled(true);
  test('4 po odeslání, nic k zápisu → v kartě odeslání nic', p.ctx.koPdHtml(true) === '');
  p = prostredi();
  await p.ctx.koPdNahled(true);
  test('4 po odeslání, je co dělat → blok se nabídne', /id="koPdTabulka"/.test(p.ctx.koPdHtml(true)));
  test('4 zápis odeslání spouští kontrolu kontaktů jen bez chyby a ne pro dalšího zákazníka',
    /if \(!chyba && !odeslPdJinyZakaznik\(v\)\) koPdNahled\(true\);/.test(KOD));
  p = prostredi({ nahled: { zastaveno: 'Deal nemá organizaci.' } });
  await p.ctx.koPdNahled(false);
  const hz = p.ctx.koPdHtml(false);
  test('4 zastaveno → věta, bez tabulky, tlačítko vypnuté', /Nic se nezapíše: Deal nemá organizaci/.test(hz) && !/koPdTabulka/.test(hz)
    && /id="koPdZapsat"[^>]*disabled/.test(hz));

  /* 5 */
  const KL = fs.readFileSync(__dirname + '/ui/kryci_ui.js', 'utf8'), KLP = fs.readFileSync(__dirname + '/ui/kryci_proj_ui.js', 'utf8');
  test('5 krycí list OCK i PROJ vkládá kartu', /koPdKarta\(\)/.test(KL) && /koPdKarta\(\)/.test(KLP));
  p = prostredi(); p.zak.pdDealId = '';
  test('5 bez dealu karta není', p.ctx.koPdKarta() === '');

  /* 6 #908 */
  const CIZI = { role: 'technicky', nazev: 'Ve věcech technických', jmeno: 'Eva <b>Jinde</b>', email: 'eva@priklad.cz', tel: '+420 000 000 002', stav: 'jina-org',
    id: 11, text: 'Eva Jinde (Jiná firma)', duvod: 'osoba je u JINÉ organizace', cizi: true, ucastnik: 'pridat',
    pole: { klic: 'kontaktTechnicky', nazev: 'Kontakt – ve věcech technických', dnes: 0, dnesText: '', stav: 'doplni' }, hlavni: '', kandidat: null };
  p = prostredi({ ano: true, nahled: { osoby: [CIZI], nicKZalozeni: true } });
  await p.ctx.koPdNahled(false);
  let h6 = p.ctx.koPdHtml(false);
  test('6 bez volby: zaškrtnutí „přesto použít“, ale ne účastník, pole ani hlavní osoba', /data-kopd-cizi="technicky"/.test(h6) && !/data-kopd-cizi="technicky" checked/.test(h6)
    && !/přidá se jako účastník/.test(h6) && !/doplní se do prázdného pole/.test(h6) && !/data-kopd-hlavni="technicky"/.test(h6), h6.slice(0, 2000));
  test('6 bez volby: plán prázdný, tlačítko vypnuté s větou o zaškrtnutí', p.ctx.koPdPlan(p.ctx.KO_PD.data).length === 0
    && /Samo se nic nezapíše/.test(h6) && /id="koPdZapsat"[^>]*disabled/.test(h6));
  test('6 jméno osoby mimo organizaci escapované', !/<b>Jinde<\/b>/.test(h6));
  p.ctx.koPdVolba('cizi', 'technicky', true);
  h6 = p.ctx.koPdHtml(false);
  test('6 se zaškrtnutím: nabídne účastníka, pole i hlavní osobu', /data-kopd-cizi="technicky" checked/.test(h6) && /přidá se jako účastník/.test(h6)
    && /doplní se do prázdného pole/.test(h6) && /data-kopd-hlavni="technicky"/.test(h6), h6.slice(0, 2000));
  p.ctx.koPdVolba('hlavni', 'technicky', true);
  await p.ctx.koPdZapis();
  const zap6 = p.volani.find(x => x[1].akce === 'zapis');
  test('6 zápis pošle volby.cizi a hlavní osobu; otázka ji jmenuje', !!zap6 && JSON.stringify(zap6[1].volby.cizi) === '["technicky"]' && zap6[1].volby.hlavni === 'technicky'
    && /použít osobu Eva Jinde \(Jiná firma\) \(je u jiné organizace\)/.test(p.otazky[0] || ''), [zap6, p.otazky]);
  p = prostredi({ ano: true, nahled: { osoby: [CIZI] } });
  await p.ctx.koPdNahled(false);
  p.ctx.koPdVolba('cizi', 'technicky', true); p.ctx.koPdVolba('hlavni', 'technicky', true); p.ctx.koPdVolba('cizi', 'technicky', false);
  test('6 odškrtnutí zruší i hlavní osobu; nic k zápisu', p.ctx.KO_PD.volby.hlavni === '' && p.ctx.koPdPlan(p.ctx.KO_PD.data).length === 0
    && JSON.stringify(p.ctx.koPdTelo(p.ctx.KO_PD.data, 'zapis').volby.cizi) === '[]', p.ctx.KO_PD.volby);

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
