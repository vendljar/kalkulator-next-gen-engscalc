/* ============================================================
 * OP30 #853 — OPRAVA VYTIŠTĚNÉ NABÍDKY DO 30 MIN, JÁDRO A OBRAZOVKA
 *   1. op30Posud: autor v lhůtě smí; cizí, vedoucí, po lhůtě, bez prijato,
 *      prodaná (varianta i zakázka), SoD (i v historii) ne; začátek lhůty
 *      = nejstarší prijato (tisk lhůtu neprodlouží); zbývající čas;
 *   2. odemkniVariantu s op30 (záznam op30, bez práva správce), bez op30 dál
 *      jen správce;
 *   3. op30CisloZmena: číslo varianty odemčené k opravě se nemění;
 *   4. obrazovka: pruh „Opravit nabídku — zbývá N min“ a varování; zamekOpravUI
 *      po odmítnutí serverem vrátí zámek; karta Pipedrive hlásí starý Word.
 * Spuštění: node src/test_op30_zamek.js
 * ============================================================ */
const fs = require('fs');
const vm = require('vm');
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
nacti('./preklad.js'); nacti('./format.js'); nacti('./engine.js'); nacti('./engine_proj.js'); nacti('./techspec.js');
const ZC = require('./zkusebni_cenik.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik(); global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const zk = nacti('./zakazka.js');
const ZM = nacti('./zamek.js');
nacti('./objednane.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const UI = f => fs.readFileSync(__dirname + '/ui/' + f, 'utf8');
const vyrizni = (zdroj, zacatek) => { const i = zdroj.indexOf(zacatek); return i < 0 ? '' : zdroj.slice(i, zdroj.indexOf('\n}\n', i) + 2); };
const MIN = 60000;
const T0 = Date.parse('2026-12-03T10:00:00.000Z');
const iso = ms => new Date(ms).toISOString();
const PETRA = { email: 'petra@priklad.cz', role: 'Obchodník' };

function zakazka(prijato = iso(T0)) {
  const z = zk.novaZakazka();
  z.autor = 'Petra@Priklad.cz ';
  const v = z.varianty[0];
  ZM.zamkniVariantu(v, { typ: 'nabidka', kdy: iso(T0), cislo: ZM.variantaCislo(z, v) });
  if (prijato) v.zamek.prijato = prijato;
  return { z, v };
}

/* ---------- 1. op30Posud ---------- */
{
  let { z, v } = zakazka();
  let p = ZM.op30Posud(z, v, PETRA, T0 + 10 * MIN);
  test('autor 10 min po prvním tisku → smí, zbývá 20 min, lhutaOd = prijato', p.smi && p.zbyvaMs === 20 * MIN && p.lhutaOd === iso(T0), p);
  test('zbývající čas na obrazovce: „20 min“, pod minutu „méně než minuta“', ZM.op30ZbyvaText(p.zbyvaMs) === '20 min' && ZM.op30ZbyvaText(30000) === 'méně než minuta');
  test('přesně 30 min → nesmí (lhůta uplynula)', !ZM.op30Posud(z, v, PETRA, T0 + 30 * MIN).smi && /uplynula/.test(ZM.op30Posud(z, v, PETRA, T0 + 30 * MIN).duvod));
  test('cizí obchodník → nesmí', !ZM.op30Posud(z, v, { email: 'cizi@priklad.cz', role: 'Obchodník' }, T0).smi);
  test('vedoucí (není autor) → nesmí', !ZM.op30Posud(z, v, { email: 'vedouci@priklad.cz', role: 'Vedoucí' }, T0).smi);
  test('bez přihlášení → nesmí', !ZM.op30Posud(z, v, null, T0).smi);
  test('zakázka bez autora → nesmí', !ZM.op30Posud(Object.assign({}, z, { autor: '' }), v, PETRA, T0).smi);
  ({ z, v } = zakazka(null));
  test('zámek bez prijato → nesmí (čas prvního tisku server nezná)', /nezná/.test(ZM.op30Posud(z, v, PETRA, T0).duvod));
  ({ z, v } = zakazka());
  v.zamek.tisky.push({ typ: 'sod' });
  test('po tisku SoD → nesmí', /smlouvy o dílo/.test(ZM.op30Posud(z, v, PETRA, T0).duvod));
  ({ z, v } = zakazka());
  v.prodano = { datum: '2026-12-03' };
  test('prodaná varianta → nesmí', /prodaná/.test(ZM.op30Posud(z, v, PETRA, T0).duvod));
  ({ z, v } = zakazka());
  const druha = { id: 'v2', zamek: { zamceno: true, typ: 'nabidka', prijato: iso(T0) }, prodano: { datum: '2026-12-03' } };
  z.varianty.push(druha);
  test('prodaná jiná varianta zakázky → nesmí', /prodaná/.test(ZM.op30Posud(z, v, PETRA, T0).duvod));
  /* Historie: první tisk T0, oprava, nový tisk T0+25 → začátek dál T0. */
  ({ z, v } = zakazka());
  ZM.odemkniVariantu(v, { op30: true, duvod: 'překlep', kdy: iso(T0 + 5 * MIN) });
  ZM.zamkniVariantu(v, { typ: 'nabidka', kdy: iso(T0 + 25 * MIN), cislo: ZM.variantaCislo(z, v) });
  v.zamek.prijato = iso(T0 + 25 * MIN);
  p = ZM.op30Posud(z, v, PETRA, T0 + 28 * MIN);
  test('nový tisk lhůtu neprodlouží: zbývá 2 min od PRVNÍHO tisku', p.smi && p.zbyvaMs === 2 * MIN && p.lhutaOd === iso(T0), p);
  test('nový tisk lhůtu neprodlouží: v 31. minutě nesmí', !ZM.op30Posud(z, v, PETRA, T0 + 31 * MIN).smi);
  v.odemceni[0].zamek.tisky = [{ typ: 'sodProj' }];
  test('SoD v zámku z historie odemčení → nesmí', /smlouvy o dílo/.test(ZM.op30Posud(z, v, PETRA, T0 + 26 * MIN).duvod));
  delete v.odemceni[0].zamek.prijato;
  delete v.odemceni[0].zamek.tisky;
  test('zámek v historii bez prijato → nesmí (začátek nejde doložit)', !ZM.op30Posud(z, v, PETRA, T0 + 26 * MIN).smi);
}

/* ---------- 2. odemkniVariantu ---------- */
{
  let { v } = zakazka();
  test('bez op30 a bez správce → odmítnuto', !ZM.odemkniVariantu(v, { duvod: 'x' }).ok && ZM.variantaUzamcena(v));
  test('op30 bez důvodu → odmítnuto', !ZM.odemkniVariantu(v, { op30: true, duvod: ' ' }).ok && ZM.variantaUzamcena(v));
  const r = ZM.odemkniVariantu(v, { op30: true, duvod: 'překlep' });
  test('op30 s důvodem → odemčeno, záznam op30 se zámkem', r.ok && !ZM.variantaUzamcena(v) && v.odemceni[0].op30 === true && v.odemceni[0].zamek.zamceno === true);
  ({ v } = zakazka());
  ZM.odemkniVariantu(v, { jeAdmin: true, duvod: 'správce' });
  test('odemčení správcem nemá příznak op30', v.odemceni[0].op30 === undefined && ZM.op30Posledni(v) === null);
}

/* ---------- 3. op30CisloZmena ---------- */
{
  const { z, v } = zakazka();
  ZM.odemkniVariantu(v, { op30: true, duvod: 'překlep' });
  test('odemčená k opravě, číslo stejné → v pořádku', ZM.op30CisloZmena(z, v) === '');
  v.pripona = 4;
  test('odemčená k opravě, jiné číslo → věta „číslo nabídky zůstává“', /číslo nabídky zůstává/.test(ZM.op30CisloZmena(z, v)), ZM.op30CisloZmena(z, v));
  const b = zakazka();
  ZM.odemkniVariantu(b.v, { jeAdmin: true, duvod: 'správce' });
  b.v.pripona = 4;
  test('po odemčení správcem se číslo nehlídá (B56 beze změny)', ZM.op30CisloZmena(b.z, b.v) === '');
}

/* ---------- 4. obrazovka ---------- */
(async () => {
  const zdroj = UI('zamek_ui.js');
  const lista = vyrizni(zdroj, 'function zamekLista(');
  test('lišta zámku: pruh „Opravit nabídku — zbývá …“ s varováním a tlačítkem', /Opravit nabídku — zbývá \$\{esc\(op30ZbyvaText\(op30\.zbyvaMs\)\)\}/.test(lista)
    && /esc\(OP30_VAROVANI\)/.test(lista) && /zamekOpravUI\(/.test(lista)
    /* UIX5 #929: pruh se kreslí, když op30.smi a uživatel ho křížkem nezavřel. */
    && (/op30\.smi \?/.test(lista) || (/ukazOp30 = op30\.smi && !listaZavrena\(/.test(lista) && /ukazOp30 \?/.test(lista))));
  test('varování J. V. doslova', ZM.OP30_VAROVANI === 'Pokud už nabídka odešla zákazníkovi, vytvořte novou variantu.');
  const kod = vyrizni(zdroj, 'function zamekOp30Posud(') + '\n' + vyrizni(zdroj, 'async function zamekOpravUI(');
  const spust = async (ulozeno, odpoved = 'opraveno') => {
    const { z, v } = zakazka(iso(Date.now() - 5 * MIN));
    z.autor = PETRA.email;
    const hlasky = [], dotazy = [];
    const ctx = Object.assign({}, ZM, { ZAK: z, ONLINE_STAV: { ja: PETRA }, prodStav: global.prodStav,
      hlaska: t => hlasky.push(t), dotaz: async t => { dotazy.push(t); return odpoved; }, render: () => {}, zamekKdo: () => 'Petra',
      onlineUloz: async () => ulozeno, Date, JSON, Object, Array, String, Math });
    vm.createContext(ctx); vm.runInContext(kod, ctx);
    await ctx.zamekOpravUI(v.id);
    return { v, hlasky, dotazy };
  };
  let r = await spust(true);
  test('oprava: dotaz nese varování, zbývající čas a stejné číslo', r.dotazy.length === 1 && r.dotazy[0].includes(ZM.OP30_VAROVANI)
    && /zbývá asi \d+ min/.test(r.dotazy[0]) && /STEJNÝM číslem/.test(r.dotazy[0]), r.dotazy);
  test('oprava uložena → varianta odemčená, záznam op30', !ZM.variantaUzamcena(r.v) && r.v.odemceni[0].op30 === true && !r.hlasky.length, r.hlasky);
  r = await spust(false);
  test('server opravu odmítl → zámek v prohlížeči zpět, hláška', ZM.variantaUzamcena(r.v) && !r.v.odemceni && /zůstala odeslaná/.test(r.hlasky[0] || ''), r.hlasky);
  r = await spust(true, '   ');
  test('prázdný důvod → nic se neodemkne', ZM.variantaUzamcena(r.v) && /Bez uvedení důvodu/.test(r.hlasky[0] || ''), r.hlasky);
  r = await spust(true, null);
  test('zrušení dotazu → nic se neodemkne', ZM.variantaUzamcena(r.v) && !r.hlasky.length);

  global.ZAK = null;
  const OP = require('./ui/odeslani_pd_ui.js');
  test('karta Pipedrive: hlášení smazaného a ponechaného starého Wordu', /Starý Word smazán z dealu \(CN_1\.docx\)/.test(OP.odeslPdStareText({ smazano: ['CN_1.docx'], nesmazano: [] }))
    && /zůstal u dealu: jiný název/.test(OP.odeslPdStareText({ smazano: [], nesmazano: [{ nazev: 'CN_2.docx', duvod: 'jiný název' }] })) && OP.odeslPdStareText(null) === '');
  global.esc = s => String(s);
  test('karta Pipedrive: řádek o opravě a starém Wordu v náhledu', /opravená v lhůtě 30 min/.test(OP.odeslPdOp30Html({ op30: { opraveno: true, smazatWord: ['CN_1.docx'] } }))
    && /CN_1\.docx/.test(OP.odeslPdOp30Html({ op30: { opraveno: true, smazatWord: ['CN_1.docx'] } })) && OP.odeslPdOp30Html({}) === '');

  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka', e && e.stack); process.exit(1); });
