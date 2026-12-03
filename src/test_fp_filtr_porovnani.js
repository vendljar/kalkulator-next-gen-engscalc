/* FP #854 (J. V. 1. 12. 2026): filtr porovnání variant.
 *
 * Hlídá čistou logiku výběru (porovnani_vyber.js) a základ rozdílu
 * v porovnaniVariant / porovnaniPolozek (zakazka.js, opts.zakladId):
 *   – výchozí stav: dvě nejnověji vytvořené varianty, základ = starší z nich
 *   – základ nejde odškrtnout, vždy zůstanou aspoň 2 varianty (hláška)
 *   – „Jen odeslané" = varianty se zámkem nabídky, „Vybrat všechny"
 *   – smazaná varianta se z výběru tiše vynechá, pod 2 platí výchozí stav
 *   – rozdíl proti NEŘÍDÍCÍ variantě: sloupce i položky, řídící dál nese štítek
 *   – bez opts beze změny (otisk zámku a služba dál proti řídící)
 *   – UI: tisk i karty berou výběr (fpVyber), otisk zámku ne. */
const fs = require('fs');
const path = require('path');
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
global.vypocet = eng.vypocet; global.DEFAULT_ZADANI = eng.DEFAULT_ZADANI; global.DEFAULT_CENIK = ZC.zkusebniCenik();
const ep = require('./engine_proj.js');
global.DEFAULT_ZADANI_PROJ = ep.DEFAULT_ZADANI_PROJ; global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const tsm = require('./techspec.js');
global.TECHSPEC_DEF = tsm.TECHSPEC_DEF; global.tsHodnota = tsm.tsHodnota; global.DEFAULT_TECHSPEC = tsm.DEFAULT_TECHSPEC;
const sl = require('./sleva.js');
global.slevaPodil = sl.slevaPodil; global.slevaDefault = sl.slevaDefault;
const zk = require('./zakazka.js');
global.ZAK_CISLO_PREDLOHA = zk.ZAK_CISLO_PREDLOHA;
const fp = require('./porovnani_vyber.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); } };
const J = x => JSON.stringify(x);

/* ---------- varianty s datem vytvoření (pořadí v zakázce ≠ stáří) ---------- */
const mkV = (id, nazev, vytvoreno, extra) => Object.assign({ id, nazev, vytvoreno }, extra || {});
const V = [
  mkV('a', 'A', '2026-11-01T08:00:00.000Z', { ridici: true }),
  mkV('b', 'B', '2026-11-20T08:00:00.000Z', { zamek: { zamceno: true } }),
  mkV('c', 'C', '2026-11-05T08:00:00.000Z', { zamek: { zamceno: true } }),
  mkV('d', 'D', '2026-11-10T08:00:00.000Z'),
];

/* 1) výchozí stav */
const v0 = fp.porovnaniVyberVychozi(V);
test('výchozí: dvě nejnověji vytvořené (B 20. 11., D 10. 11.) v pořadí zakázky', J(v0.ids) === J(['b', 'd']), v0);
test('výchozí: základ = starší z nich (D)', v0.zakladId === 'd', v0);
test('výchozí bez data: rozhoduje pořadí (později přidaná = novější)',
  J(fp.porovnaniVyberVychozi([{ id: 'x' }, { id: 'y' }, { id: 'z' }])) === J({ ids: ['y', 'z'], zakladId: 'y' }));
test('platný bez uloženého = výchozí', J(fp.porovnaniVyberPlatny(V, null)) === J(v0));
test('je výchozí', fp.porovnaniVyberJeVychozi(V, null) && !fp.porovnaniVyberJeVychozi(V, { ids: ['a', 'b'], zakladId: 'a' }));

/* 2) přepínání, minimum 2, základ nejde odškrtnout */
let r = fp.porovnaniVyberPrepni(V, v0, 'a');
test('zaškrtnutí A přidá v pořadí zakázky', J(r.vyber.ids) === J(['a', 'b', 'd']) && r.vyber.zakladId === 'd' && !r.hlaska, r);
r = fp.porovnaniVyberPrepni(V, r.vyber, 'b');
test('odškrtnutí B (3 → 2)', J(r.vyber.ids) === J(['a', 'd']) && !r.hlaska, r);
r = fp.porovnaniVyberPrepni(V, r.vyber, 'a');
test('minimum 2: odškrtnutí A se nepovede', J(r.vyber.ids) === J(['a', 'd']), r);
test('minimum 2: hláška pro uživatele', r.hlaska === 'Porovnávají se aspoň dvě varianty — nejdřív zaškrtněte jinou.', r.hlaska);
r = fp.porovnaniVyberPrepni(V, { ids: ['a', 'b', 'd'], zakladId: 'd' }, 'd');
test('základ nejde odškrtnout (ani při 3 vybraných)', J(r.vyber.ids) === J(['a', 'b', 'd']) && r.hlaska === fp.POR_VYBER_ZAKLAD_HLASKA, r);
r = fp.porovnaniVyberPrepni(V, v0, 'neni');
test('neznámé id nic nemění', J(r.vyber) === J(v0) && !r.hlaska);

/* 3) volba základu */
let z = fp.porovnaniVyberZaklad(V, { ids: ['a', 'b', 'd'], zakladId: 'd' }, 'a');
test('základ jde zvolit z vybraných', z.zakladId === 'a' && J(z.ids) === J(['a', 'b', 'd']), z);
z = fp.porovnaniVyberZaklad(V, { ids: ['a', 'b'], zakladId: 'a' }, 'c');
test('základ mimo výběr se nepřijme', z.zakladId === 'a', z);

/* 4) Vybrat všechny, Jen odeslané */
const vse = fp.porovnaniVyberVse(V, v0);
test('Vybrat všechny: všechny varianty, základ zůstává', J(vse.ids) === J(['a', 'b', 'c', 'd']) && vse.zakladId === 'd', vse);
const odesl = v => !!(v.zamek && v.zamek.zamceno);
let o = fp.porovnaniVyberOdeslane(V, v0, odesl);
test('Jen odeslané: B a C (zámek nabídky)', J(o.vyber.ids) === J(['b', 'c']) && !o.hlaska, o);
test('Jen odeslané: základ mimo → nejstarší z odeslaných (C)', o.vyber.zakladId === 'c', o);
o = fp.porovnaniVyberOdeslane(V, { ids: ['a', 'b', 'c'], zakladId: 'b' }, odesl);
test('Jen odeslané: základ mezi odeslanými zůstává', o.vyber.zakladId === 'b', o);
o = fp.porovnaniVyberOdeslane(V, v0, v => v.id === 'b');
test('Jen odeslané: méně než 2 → výběr zůstává + hláška', J(o.vyber) === J(v0) && o.hlaska === fp.POR_VYBER_ODESLANE_HLASKA, o);

/* 5) smazaná varianta */
const ulozeny = { ids: ['a', 'c', 'd'], zakladId: 'c' };
const bezC = V.filter(v => v.id !== 'c');
let pl = fp.porovnaniVyberPlatny(bezC, ulozeny);
test('smazaný základ: tiše vynechán, nový základ = nejstarší z vybraných (A)', J(pl) === J({ ids: ['a', 'd'], zakladId: 'a' }), pl);
pl = fp.porovnaniVyberPlatny(V.filter(v => v.id !== 'd'), { ids: ['a', 'c', 'd'], zakladId: 'a' });
test('smazaná nezákladní: tiše vynechána, základ zůstává', J(pl) === J({ ids: ['a', 'c'], zakladId: 'a' }), pl);
pl = fp.porovnaniVyberPlatny(V.filter(v => v.id !== 'd'), { ids: ['a', 'd'], zakladId: 'a' });
test('zbude méně než 2 → výchozí stav', J(pl) === J(fp.porovnaniVyberVychozi(V.filter(v => v.id !== 'd'))), pl);
pl = fp.porovnaniVyberPlatny(V, { ids: 'rozbite', zakladId: 7 });
test('rozbitý uložený výběr → výchozí', J(pl) === J(v0), pl);
pl = fp.porovnaniVyberPlatny(V, { ids: ['d', 'a', 'a', 'x'], zakladId: 'a' });
test('pořadí podle zakázky, duplicity a cizí id pryč', J(pl.ids) === J(['a', 'd']), pl);

/* 6) pohled na zakázku + klíč úložiště */
const zakP = { cislo: '2026 - OPR - CN - 9901', varianty: V, aktivni: 'a' };
const u = fp.porovnaniVyberPouzij(zakP, { ids: ['c', 'a'], zakladId: 'c' });
test('pohled: jen vybrané varianty, ZAK nezměněná', J(u.zak.varianty.map(v => v.id)) === J(['a', 'c']) && zakP.varianty.length === 4 && u.zakladId === 'c');
test('klíč úložiště podle čísla zakázky', fp.porovnaniVyberKlic(zakP) === 'kng_fp_vyber_v1:2026 - OPR - CN - 9901');
test('klíč předlohy podle první varianty', fp.porovnaniVyberKlic({ cislo: zk.ZAK_CISLO_PREDLOHA, varianty: V }) === 'kng_fp_vyber_v1:v:a');

/* ---------- 7) rozdíl proti NEŘÍDÍCÍ variantě ---------- */
const mkOck = (zaklad, naklad) => ({ souhrn: {
  zakladCena: zaklad, zakladNaklad: naklad, zakladMarze: zaklad - naklad,
  zakladDph: zaklad * 0.21, zakladSDph: zaklad * 1.21,
  priplatkyCena: 0, priplatkyDph: 0, priplatkySDph: 0 } });
const mkProj = celkem => ({ souhrn: { naklad: 0, marze: 0, doprava: 0, cena: celkem, sleva: 0, celkem } });
const zak = zk.novaZakazka();
zak.cislo = zk.ZAK_CISLO_PREDLOHA;
const w1 = zak.varianty[0]; w1.nazev = 'W1';
const w2 = zk.novaVarianta('W2'); zak.varianty.push(w2);
const w3 = zk.novaVarianta('W3'); zak.varianty.push(w3);
[w1, w2, w3].forEach(v => { v.data.cenik.dph = 0.21; v.data.proj.cenik.dph = 0.12; v.data.sleva = sl.slevaDefault(); });
zk.nastavRidici(zak, w1.id);
const vyp = [
  { id: w1.id, ock: mkOck(1000000, 800000), proj: mkProj(100000) },
  { id: w2.id, ock: mkOck(1200000, 900000), proj: mkProj(100000) },
  { id: w3.id, ock: mkOck(900000, 750000), proj: mkProj(100000) },
];
const celk = (p, i) => p.metriky.find(m => m.klic === 'celkemBezDph').rozdily[i];
const p0 = zk.porovnaniVariant(zak, vyp);
test('bez opts: základ = řídící (W1), rozdíl W2 = +200 000', p0.zakladId === w1.id && p0.ridiciId === w1.id && celk(p0, 1) === 200000, [p0.zakladId, celk(p0, 1)]);
test('bez opts: ridici i zaklad na téže variantě', p0.varianty[0].ridici && p0.varianty[0].zaklad && !p0.varianty[1].zaklad);
const p2 = zk.porovnaniVariant(zak, vyp, { zakladId: w2.id });
test('základ W2: rozdíl W1 = −200 000, W3 = −300 000, W2 bez rozdílu', celk(p2, 0) === -200000 && celk(p2, 2) === -300000 && celk(p2, 1) === null, [celk(p2, 0), celk(p2, 1), celk(p2, 2)]);
test('základ W2: řídící W1 dál nese štítek ridici, základ nese zaklad', p2.varianty[0].ridici && !p2.varianty[0].zaklad && p2.varianty[1].zaklad && !p2.varianty[1].ridici);
test('základ W2: zakladNazev W2, ridiciNazev W1', p2.zakladNazev === 'W2' && p2.ridiciNazev === 'W1', [p2.zakladNazev, p2.ridiciNazev]);
/* pohled bez řídící: ridiciId z celé zakázky, první vybraná se neoznačí jako řídící */
const uw = fp.porovnaniVyberPouzij(zak, { ids: [w2.id, w3.id], zakladId: w3.id });
const p3 = zk.porovnaniVariant(uw.zak, vyp.slice(1), { zakladId: uw.zakladId, ridiciId: w1.id });
test('výběr bez řídící: 2 sloupce, žádný není řídící, rozdíl W2 vůči W3 = +300 000',
  p3.varianty.length === 2 && !p3.varianty.some(x => x.ridici) && celk(p3, 0) === 300000 && p3.varianty[1].zaklad, p3.varianty.map(x => [x.nazev, x.ridici, x.zaklad]));
test('výběr bez řídící: ridiciId zůstává W1 (tisk pozná, že základ není řídící)', p3.ridiciId === w1.id && p3.zakladId === w3.id, [p3.ridiciId, p3.zakladId]);
const p3n = zk.porovnaniVariant(uw.zak, vyp.slice(1), { zakladId: uw.zakladId, ridiciId: w1.id, ridiciNazev: 'W1' });
test('výběr bez řídící: název řídící z opts', p3n.ridiciNazev === 'W1', p3n.ridiciNazev);
const pp3 = zk.porovnaniPolozek(uw.zak, [], { zakladId: uw.zakladId, ridiciId: w1.id, ridiciNazev: 'W1' });
test('položky bez řídící ve výběru: ridiciId W1, základ W3', pp3.ridiciId === w1.id && pp3.ridiciNazev === 'W1' && pp3.zakladId === w3.id, [pp3.ridiciId, pp3.zakladId]);

/* položky proti neřídící variantě */
const pol = (nazev, mn, cena) => ({ nazev, origNazev: nazev, mnozstvi: mn, jednotka: 'ks', cenaJednotka: cena, sMarzi: mn * cena, naklad: mn * cena * 0.8 });
const mkOckP = polozky => ({ souhrn: mkOck(1, 1).souhrn, sekce: { hrubaOck: polozky }, volitelneKatalog: [], priplatky: [] });
const vypP = [
  { id: w1.id, ock: mkOckP([pol('Sloup', 4, 1000)]) },
  { id: w2.id, ock: mkOckP([pol('Sloup', 4, 1000), pol('Kotva', 2, 500)]) },
  { id: w3.id, ock: mkOckP([pol('Sloup', 6, 1000), pol('Kotva', 2, 500)]) },
];
const pp = zk.porovnaniPolozek(zak, vypP, { zakladId: w2.id });
const sW = id => pp.souhrn.find(s => s.id === id);
test('položky vůči W2: W1 má odebranou kotvu (−1 000)', sW(w1.id).pocty.odebrano === 1 && sW(w1.id).rozdilKc === -1000, sW(w1.id));
test('položky vůči W2: W3 má změněný sloup (+2 000)', sW(w3.id).pocty.zmeneno === 1 && sW(w3.id).rozdilKc === 2000, sW(w3.id));
test('položky vůči W2: W2 je základ, řídící dál W1', sW(w2.id).zaklad && !sW(w2.id).ridici && sW(w1.id).ridici && pp.zakladNazev === 'W2' && pp.ridiciNazev === 'W1');
const pp0 = zk.porovnaniPolozek(zak, vypP);
test('položky bez opts: dál proti řídící W1 (W2 +1 kotva)', pp0.zakladId === w1.id && pp0.souhrn[1].pocty.pridano === 1 && pp0.souhrn[1].rozdilKc === 1000, pp0.souhrn[1]);

/* ---------- 8) UI: karty a tisky berou výběr, otisk zámku ne ---------- */
const ui = fs.readFileSync(path.join(__dirname, 'ui/zakazka_ui.js'), 'utf8');
const telo = jm => { const i = ui.indexOf('\nfunction ' + jm + '('); if (i < 0) return ''; const k = ui.indexOf('\n}\n', i); return ui.slice(i, k); };
test('tisk porovnání tiskne jen výběr (porovnaniData(TZ, fpVyber()))', /porovnaniData\(TZ, fpVyber\(\)\)/.test(telo('porovnaniTisk')));
test('tisk detailu tiskne jen výběr', /porovnaniPolozkyData\(TZ, fpVyber\(\)\)/.test(telo('porovnaniPolozkyTisk')));
test('karta porovnání bere výběr', /porovnaniData\(ZAK, vyb\)/.test(telo('porovnaniKarta')) && /fpPruh\(vyb\)/.test(telo('porovnaniKarta')));
test('karta detailu bere výběr', /porovnaniPolozkyData\(ZAK, vyb\)/.test(telo('porovnaniPolozkyKarta')));
test('tlačítka tisku nesou „(N z M)"', /Tisk \/ PDF porovnání\$\{fpTiskPocet\(vyb\)\}/.test(ui) && /detailu položek\$\{fpTiskPocet\(vyb\)\}/.test(ui));
test('úložiště prohlížeče jen v try/catch', (ui.match(/window\.localStorage/g) || []).length === 3
  && /try \{ const t = window\.localStorage\.getItem/.test(ui) && /try \{\n\s+if \(FP_STAV\.vyber\) window\.localStorage\.setItem/.test(ui));
test('náklad a marže dál jen s právem (porovnaniMetriky)', /return p\.metriky\.filter\(m => !m\.admin \|\| smiZobrazit\('porovnani\.naklad'\)\)/.test(ui)
  && /const met = porovnaniMetriky\(p\)/.test(telo('porovnaniKarta')));
const zui = fs.readFileSync(path.join(__dirname, 'ui/zamek_ui.js'), 'utf8');
test('otisk zámku dál z celé zakázky proti řídící (porovnaniData() bez výběru)', /zamekOtiskZPorovnani\(porovnaniData\(\), v\.id\)/.test(zui));
/* překlady nových textů tisku */
const pr = require('./preklad.js');
const tx = ['základ porovnání', 'Rozdíl je počítán proti základu porovnání.', 'Varianta je položkově shodná se základem porovnání.'];
const PR = pr.PREKLAD || pr.PREKLADY || null;
const prTxt = fs.readFileSync(path.join(__dirname, 'preklad.js'), 'utf8');
test('nové texty tisku mají EN/DE/FR', tx.every(t => new RegExp('"' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\["[^"]+","[^"]+","[^"]+"\\]').test(prTxt)) && (!PR || true));
test('build: porovnani_vyber.js je v jádru sestavení hned po zakazka.js',
  /'zakazka\.js', 'porovnani_vyber\.js'/.test(fs.readFileSync(path.join(__dirname, '../build.py'), 'utf8')));

/* ---------- 9) slovník: nová hesla tisku nevyvolají dialog dotisku (K70-N1) ---------- */
{
  const S = require('./slovnik.js');
  const ZAB = pr.PREKLAD_ZABUDOVANY || pr.PREKLAD;
  /* stav před FP = dnes bez FP i bez skupin přidaných po FP (RYCHLÁ #862, NZ #869) */
  const poFp = [].concat(...S.SLOVNIK_PRIDANA_HESLA.slice(S.SLOVNIK_PRIDANA_HESLA.findIndex(x => x.id === 'FP #854') + 1).map(x => x.hesla.map(h => h.klic)));
  const tehdy = Object.assign({}, ZAB); tx.concat(poFp).forEach(k => { delete tehdy[k]; });
  const rT = S.slovnikRazitko(tehdy, 1);
  const g = S.SLOVNIK_PRIDANA_HESLA.find(x => x.id === 'FP #854');
  test('skupina FP #854 v přidaných heslech = tři texty tisku', !!g && JSON.stringify(g.hesla.map(h => h.klic)) === JSON.stringify(tx)
    && g.hesla.every(h => h.kdyz === 'tiskPorovnani'));
  test('zámek před FP × dnešní slovník (bez dat) → shoda, bez dialogu', S.slovnikRazitkoShoda(rT, ZAB, 1) === true);
  test('zámek před FP × dnešní slovník (data bez těch textů) → shoda', S.slovnikRazitkoShoda(rT, ZAB, 1, { ock: { pozn: 'nic' } }) === true);
  test('data nesou text hesla → neshoda (dialog se ukáže)', S.slovnikRazitkoShoda(rT, ZAB, 1, { pozn: 'základ porovnání' }) === false);
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
