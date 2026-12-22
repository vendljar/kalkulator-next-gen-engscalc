/* Test schvalovani.js – žádosti o schválení slevy, kdo o nich smí rozhodnout
 * a jak se rozhodnutí drží při dalším přepočtu.
 *
 * Proč vlastní sada a ne rozšíření test_sleva.js: sleva.js počítá DOPAD slevy
 * (kolik Kč, jaká marže, jaký strop). Schvalování je něco jiného – je to
 * rozhodovací proces nad hotovým výpočtem: kdo smí odklepnout, co se stane
 * s rozhodnutím, když obchodník potom procento změní, a jak se z variant
 * zakázky složí seznam žádostí pro novou záložku. Míchat obojí do jedné sady
 * by znamenalo, že po každé změně schvalování musím znovu číst i testy
 * výpočtu, abych našel, co vlastně selhalo. */
const fs = require('fs');
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
global.vypocet = eng.vypocet; global.DEFAULT_ZADANI = eng.DEFAULT_ZADANI; global.DEFAULT_CENIK = ZC.zkusebniCenik();
const ep = require('./engine_proj.js');
global.DEFAULT_ZADANI_PROJ = ep.DEFAULT_ZADANI_PROJ; global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
const tsm = require('./techspec.js');
global.TECHSPEC_DEF = tsm.TECHSPEC_DEF; global.tsHodnota = tsm.tsHodnota; global.DEFAULT_TECHSPEC = tsm.DEFAULT_TECHSPEC;
const sl = require('./sleva.js');
Object.assign(global, sl);
const zk = require('./zakazka.js');
const sch = require('./schvalovani.js');
Object.assign(global, sch);

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK  ' + n); } else { fail++; console.log('FAIL ' + n, info || ''); } };
const JEKLY = JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8'));

/* UKÁZKOVÁ slevová politika – stejný důvod jako v test_sleva.js: skutečné
 * stropy a minimální marže jsou obchodní tajemství a leží v _DB/_program.json,
 * do repozitáře nepatří ani jako testovací vzorek. */
const STROP_OBCH = 3;      // %
const STROP_VED = 10;      // %
/* Minimální marže je tu záměrně nízká (2 %). Zkušební ceník dává marži jen
 * 16,7 %, takže při realistických 10 % by se pod minimum propadla už sleva
 * 8 % — a všechny testy schvalování by místo stavu „čeká na schválení"
 * dostávaly „zamítnuto kvůli marži". Vzorek se tu volí tak, aby zůstal prostor
 * mezi stropem role a hranicí marže; obojí zvlášť prověřuje test_sleva.js. */
const NAST = {
  minMarze: 0.02,
  stropy: { 'Obchodník': STROP_OBCH / 100, 'Vedoucí': STROP_VED / 100, 'Administrátor': 1 },
};
const DO_STROPU = STROP_OBCH;            // přesně na stropu obchodníka → projde samo
const NAD_STROP = STROP_OBCH + 3;        // nad obchodníkem, pod vedoucím → žádost
const NAD_VEDOUCIHO = STROP_VED + 5;     // nad vedoucím → rozhodne jen administrátor

/* Zakázka s jednou variantou a spočtenou cenou OCK – z ní se berou základy
 * pro slevaVyhodnot(). */
const zak = zk.novaZakazka();
zak.cislo = '2026-OPR-CN-9101';
zak.varianty[0].data.ock.fixes = true;
const v1 = zak.varianty[0];
const r1 = eng.vypocet(v1.data.ock.zadani, v1.data.cenik, JEKLY, true);
const ZAKLAD = r1.souhrn.zakladCena, NAKLAD = r1.souhrn.zakladNaklad;
const VYP = {};
VYP[v1.id] = { zakladCena: ZAKLAD, zakladNaklad: NAKLAD };

/* Procento, které srazí marži pod minimum – dopočítá se z ceny a nákladu,
 * aby test nezávisel na konkrétním ceníku. */
function podMarziPct() {
  for (let p = 1; p <= 95; p++) {
    const d = slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: p, role: 'Administrátor' }, NAST);
    if (d.podMarzi) return p;
  }
  return 90;
}
const POD_MARZI = podMarziPct();
/* Procento, po kterém cena klesne pod náklady (ztráta, SM8 #864). */
function ztrataPct() {
  for (let p = 1; p <= 95; p++) {
    if (slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: p, role: 'Administrátor' }, NAST).ztrata) return p;
  }
  return 95;
}
const ZTRATA = ztrataPct();

function slevaVar(varianta, procenta, role) {
  varianta.data.sleva = Object.assign(slevaDefault(), { procenta, role: role || 'Obchodník' });
  return varianta.data.sleva;
}
function prepocti(varianta) {
  const s = varianta.data.sleva;
  return schvalovaniPrepocti(s, slevaVyhodnot(ZAKLAD, NAKLAD, s, NAST));
}

/* ---------- 1) kategorie žádosti ---------- */

test('bez slevy není co schvalovat', schvalovaniKategorie(slevaDefault()) === 'bez');
test('chybějící záznam slevy nespadne', schvalovaniKategorie(null) === 'bez');

slevaVar(v1, DO_STROPU); prepocti(v1);
test('sleva do stropu role projde sama',
  schvalovaniKategorie(v1.data.sleva) === 'auto', JSON.stringify(v1.data.sleva));

slevaVar(v1, NAD_STROP); prepocti(v1);
test('sleva nad strop role čeká na rozhodnutí',
  schvalovaniKategorie(v1.data.sleva) === 'ceka', JSON.stringify(v1.data.sleva));

/* SM8 #864: pod mezí marže už ne „zamítnuto", ale čeká na vedení. */
slevaVar(v1, POD_MARZI, 'Obchodník'); prepocti(v1);
test('SM8: sleva obchodníka pod mezí marže čeká s příznakem (kategorie podMarzi), nezamítne se',
  v1.data.sleva.stav === SCHV_CEKA && v1.data.sleva.podMezi === true
  && schvalovaniKategorie(v1.data.sleva) === 'podMarzi', JSON.stringify(v1.data.sleva));
slevaVar(v1, POD_MARZI, 'Administrátor'); prepocti(v1);
test('SM8: administrátor pod mezí ve svém stropu → schváleno automaticky',
  schvalovaniKategorie(v1.data.sleva) === 'auto', JSON.stringify(v1.data.sleva));
/* Ztráta (J. V. 3. 12. přes koordinaci): zamítnuto obchodníkovi i vedoucímu,
 * administrátor ji smí zadat i schválit. */
slevaVar(v1, ZTRATA, 'Obchodník'); prepocti(v1);
test('SM8: ztráta od obchodníka je zamítnutá výpočtem',
  v1.data.sleva.stav === SCHV_ZAMITNUTO && schvalovaniKategorie(v1.data.sleva) === 'ztrata', JSON.stringify(v1.data.sleva));
slevaVar(v1, ZTRATA, 'Vedoucí'); prepocti(v1);
test('SM8: ztráta od vedoucího je zamítnutá výpočtem',
  v1.data.sleva.stav === SCHV_ZAMITNUTO && schvalovaniKategorie(v1.data.sleva) === 'ztrata', JSON.stringify(v1.data.sleva));
slevaVar(v1, ZTRATA, 'Administrátor'); prepocti(v1);
test('SM8: ztrátu zadanou administrátorem ve stropu → automaticky, s příznakem ztráty',
  v1.data.sleva.stav === SCHV_AUTO && v1.data.sleva.ztrata === true, JSON.stringify(v1.data.sleva));

/* ---------- 2) kdo smí rozhodnout ---------- */

test('obchodník nerozhoduje o slevě nad svým stropem',
  schvalovaniSmiRozhodnout('Obchodník', NAD_STROP, NAST) === false);
test('obchodník rozhodne o slevě do svého stropu',
  schvalovaniSmiRozhodnout('Obchodník', DO_STROPU, NAST) === true);
test('vedoucí rozhodne o slevě do svého stropu',
  schvalovaniSmiRozhodnout('Vedoucí', NAD_STROP, NAST) === true);
test('vedoucí nerozhoduje nad svým stropem',
  schvalovaniSmiRozhodnout('Vedoucí', NAD_VEDOUCIHO, NAST) === false);
/* Administrátor nesmí zůstat viset na konfiguraci: kdyby se mu někdo pokusil
 * strop v _program.json snížit, přestala by být zakázka schvalitelná vůbec
 * kýmkoli a nešlo by to odkud spravit. */
test('administrátor rozhodne vždy, i bez stropu v konfiguraci',
  schvalovaniSmiRozhodnout('Administrátor', NAD_VEDOUCIHO, { stropy: {} }) === true);
test('bez role nerozhoduje nikdo', schvalovaniSmiRozhodnout('', 1, NAST) === false);

const kdo = schvalovaniKdoMuze(NAD_STROP, NAST, ['Obchodník', 'Vedoucí', 'Administrátor']);
test('seznam rozhodujících vynechá roli s nízkým stropem',
  kdo.join(',') === 'Vedoucí,Administrátor', kdo.join(','));
test('nad stropem vedoucího zbude administrátor',
  schvalovaniKdoMuze(NAD_VEDOUCIHO, NAST, ['Obchodník', 'Vedoucí', 'Administrátor']).join(',') === 'Administrátor');

/* ---------- 3) rozhodnutí: schválení ---------- */

slevaVar(v1, NAD_STROP); prepocti(v1);
schvalovaniSchval(v1.data.sleva, 'Jana Nová (Vedoucí)', '2026-08-05T09:00:00.000Z');
test('schválení zapíše kdo a kdy',
  v1.data.sleva.stav === 'schváleno' && v1.data.sleva.schvalil === 'Jana Nová (Vedoucí)'
  && v1.data.sleva.schvalilKdy === '2026-08-05T09:00:00.000Z', JSON.stringify(v1.data.sleva));
test('schválená sleva se propíše do nabídky', slevaPlati(v1.data.sleva) === true);
prepocti(v1);
test('schválení přežije přepočet na stejném procentu',
  v1.data.sleva.stav === 'schváleno', JSON.stringify(v1.data.sleva));

/* Tohle je jádro celé záložky: odklepnutá sleva platí pro ODKLEPNUTÉ procento.
 * Kdyby obchodník mohl po schválení procento zvednout a razítko zůstalo,
 * schvalování by nic neznamenalo. */
v1.data.sleva.procenta = NAD_STROP + 2; prepocti(v1);
test('po zvýšení procenta padá schválení zpět do žádosti',
  schvalovaniKategorie(v1.data.sleva) === 'ceka', JSON.stringify(v1.data.sleva));
/* A stopa po starém razítku musí zmizet i ze zakázky, ne jen ze stavu:
 * jinak by u žádosti čekající na rozhodnutí zůstalo viset jméno člověka,
 * který schválil něco jiného, a v souboru zakázky by to tak i zůstalo. */
test('a jméno schvalovatele u ní nezůstane viset',
  !v1.data.sleva.schvalil && v1.data.sleva.schvalenoProc === undefined,
  JSON.stringify(v1.data.sleva));

/* ---------- 4) rozhodnutí: zamítnutí ---------- */

slevaVar(v1, NAD_STROP); prepocti(v1);
schvalovaniZamitni(v1.data.sleva, 'Jana Nová (Vedoucí)', '2026-08-05T09:30:00.000Z', 'marže na téhle akci nedává prostor');
test('zamítnutí zapíše kdo, kdy a důvod',
  v1.data.sleva.stav === 'zamítnuto' && v1.data.sleva.zamitl === 'Jana Nová (Vedoucí)'
  && v1.data.sleva.zamitnutoDuvod === 'marže na téhle akci nedává prostor', JSON.stringify(v1.data.sleva));
test('zamítnutá sleva se do nabídky nepropíše', slevaPlati(v1.data.sleva) === false);
prepocti(v1);
/* Bez téhle pojistky by přepočet zamítnutou žádost vrátil do stavu „čeká na
 * schválení" a vedoucí by ji odmítal donekonečna. */
test('zamítnutí přežije přepočet na stejném procentu',
  schvalovaniKategorie(v1.data.sleva) === 'zamitnuto', JSON.stringify(v1.data.sleva));
test('ruční zamítnutí se pozná od zamítnutí kvůli marži',
  v1.data.sleva.zamitnutoProc === NAD_STROP, JSON.stringify(v1.data.sleva));

v1.data.sleva.procenta = DO_STROPU; prepocti(v1);
test('po snížení pod strop se zamítnutí neuplatní',
  schvalovaniKategorie(v1.data.sleva) === 'auto', JSON.stringify(v1.data.sleva));

/* ---------- 5) vrácení rozhodnutí ---------- */

slevaVar(v1, NAD_STROP); prepocti(v1);
schvalovaniSchval(v1.data.sleva, 'Kdo (Vedoucí)', '2026-08-05T10:00:00.000Z');
schvalovaniVrat(v1.data.sleva); prepocti(v1);
test('vrácení rozhodnutí uvolní žádost zpět ke schválení',
  schvalovaniKategorie(v1.data.sleva) === 'ceka'
  && !v1.data.sleva.schvalil && v1.data.sleva.schvalenoProc === undefined, JSON.stringify(v1.data.sleva));

/* Zamítnutí a schválení se nesmí ve stopě potkat – jinak by karta ukazovala
 * „schválil X" u zamítnuté slevy. */
slevaVar(v1, NAD_STROP); prepocti(v1);
schvalovaniSchval(v1.data.sleva, 'Vedoucí A', '2026-08-05T10:00:00.000Z');
schvalovaniZamitni(v1.data.sleva, 'Vedoucí B', '2026-08-05T11:00:00.000Z', '');
test('zamítnutí smaže stopu předchozího schválení',
  !v1.data.sleva.schvalil && v1.data.sleva.schvalenoProc === undefined
  && v1.data.sleva.zamitl === 'Vedoucí B', JSON.stringify(v1.data.sleva));
schvalovaniSchval(v1.data.sleva, 'Vedoucí C', '2026-08-05T12:00:00.000Z');
test('schválení smaže stopu předchozího zamítnutí',
  !v1.data.sleva.zamitl && v1.data.sleva.zamitnutoProc === undefined
  && v1.data.sleva.schvalil === 'Vedoucí C', JSON.stringify(v1.data.sleva));

/* ---------- 6) seznam žádostí za zakázku ---------- */

/* Klonování variant bydlí v zamek.js (kvůli příponám čísel nabídky); tady
 * stačí druhá varianta složená ručně, testuje se seznam, ne klonování. */
const varB = zk.novaVarianta('Varianta 2', JSON.parse(JSON.stringify(v1.data)));
zak.varianty.push(varB);
VYP[varB.id] = { zakladCena: ZAKLAD, zakladNaklad: NAKLAD };

slevaVar(v1, NAD_STROP); prepocti(v1);
slevaVar(varB, 0); prepocti(varB);

let seznam = schvalovaniSeznam(zak, VYP, NAST);
test('seznam vynechá varianty bez slevy', seznam.length === 1 && seznam[0].id === v1.id,
  JSON.stringify(seznam.map(z => z.id)));
test('žádost nese název varianty i procento',
  seznam[0].nazev === v1.nazev && seznam[0].procenta === NAD_STROP, JSON.stringify(seznam[0]));
test('žádost nese dopad slevy v Kč',
  seznam[0].spocteno === true && seznam[0].slevaKc > 0 && seznam[0].cenaPoSleve < ZAKLAD,
  JSON.stringify(seznam[0]));
test('žádost říká, kdo o ní smí rozhodnout',
  seznam[0].kdoMuze.indexOf('Vedoucí') >= 0 && seznam[0].kdoMuze.indexOf('Obchodník') < 0,
  JSON.stringify(seznam[0].kdoMuze));

slevaVar(varB, DO_STROPU); prepocti(varB);
seznam = schvalovaniSeznam(zak, VYP, NAST);
test('seznam zahrne i slevu schválenou automaticky', seznam.length === 2, JSON.stringify(seznam.map(z => z.kategorie)));
/* Čekající patří nahoru – záložka je pracovní seznam, ne archiv. */
test('čekající žádost stojí v seznamu první', seznam[0].kategorie === 'ceka',
  JSON.stringify(seznam.map(z => z.kategorie)));

const souhrn = schvalovaniSouhrn(seznam);
test('souhrn spočítá čekající i automatické',
  souhrn.ceka === 1 && souhrn.auto === 1 && souhrn.celkem === 2, JSON.stringify(souhrn));

/* Bez výsledku výpočtu (rozbité zadání OCK) se žádost nesmí ztratit – jen se
 * u ní neukáží koruny. Kdyby zmizela, vedoucí by o slevě vůbec nevěděl. */
const bezVypoctu = schvalovaniSeznam(zak, {}, NAST);
test('bez výpočtu žádost zůstane, jen bez korun',
  bezVypoctu.length === 2 && bezVypoctu.every(z => z.spocteno === false && z.slevaKc === null),
  JSON.stringify(bezVypoctu.map(z => z.spocteno)));
test('bez výpočtu se stav slevy nepřepisuje',
  bezVypoctu[0].procenta > 0 && typeof bezVypoctu[0].stav === 'string', JSON.stringify(bezVypoctu[0]));

/* Uzamčená varianta je doklad o tom, co odešlo zákazníkovi – rozhodovat
 * o její slevě už nejde a seznam to musí říct, aby UI mělo co skrýt. */
varB.zamek = { zamceno: true, kdy: '2026-08-01T00:00:00.000Z', typ: 'nabidka' };
const seZamkem = schvalovaniSeznam(zak, VYP, NAST);
test('žádost z uzamčené varianty je označená jako neměnná',
  seZamkem.some(z => z.id === varB.id && z.zamceno === true),
  JSON.stringify(seZamkem.map(z => [z.id, z.zamceno])));

/* ---------- 7) prázdná a poškozená vstupní data ---------- */

test('zakázka bez variant dá prázdný seznam', schvalovaniSeznam({}, VYP, NAST).length === 0);
test('null místo zakázky dá prázdný seznam', schvalovaniSeznam(null, VYP, NAST).length === 0);
test('souhrn prázdného seznamu je samé nuly',
  schvalovaniSouhrn([]).celkem === 0 && schvalovaniSouhrn([]).ceka === 0);


/* ---------- serverová pojistka rozhodnutí (bezpečnostní audit 22. 8. 2026, B2) ---- */
console.log('\n--- schvalovaniServerKontrola (B2) ---');
function zakSe(sleva, slevaProj) {
  return { varianty: [{ id: 'v1', data: { sleva: sleva || slevaDefault(), slevaProj: slevaProj || slevaDefault() } }] };
}
function podvrh(p) {
  return { ...slevaDefault(), procenta: p, stav: SCHV_SCHVALENO, schvalenoProc: p,
           schvalil: 'Vedoucí Podvržený', schvalilKdy: '2026-08-22T00:00:00Z' };
}
const OBCH = { email: 'o@x.cz', jmeno: 'Obchodník Ondřej', role: 'Obchodník' };
const VED = { email: 'v@x.cz', jmeno: 'Vedoucí Věra', role: 'Vedoucí' };
const ADM = { email: 'a@x.cz', jmeno: 'Admin Alois', role: 'Administrátor' };

let r = schvalovaniServerKontrola(null, zakSe(podvrh(NAD_STROP)), OBCH, NAST);
test('obchodník nemůže poslat slevu jako schválenou', r.ok === false, JSON.stringify(r));
r = schvalovaniServerKontrola(null, zakSe(null, podvrh(NAD_STROP)), OBCH, NAST);
test('totéž platí pro slevu PROJ', r.ok === false);
const zv = zakSe(podvrh(NAD_STROP));
r = schvalovaniServerKontrola(null, zv, VED, NAST);
test('vedoucí schválí slevu pod svým stropem', r.ok === true, JSON.stringify(r));
test('razítko schvalovatele píše server z relace, ne z těla požadavku',
  zv.varianty[0].data.sleva.schvalil === 'Vedoucí Věra (Vedoucí)'
  && zv.varianty[0].data.sleva.schvalilEmail === 'v@x.cz', JSON.stringify(zv.varianty[0].data.sleva));
r = schvalovaniServerKontrola(null, zakSe(podvrh(NAD_VEDOUCIHO)), VED, NAST);
test('vedoucí nemůže schválit slevu nad svůj strop', r.ok === false);
r = schvalovaniServerKontrola(null, zakSe(podvrh(NAD_VEDOUCIHO)), ADM, NAST);
test('administrátor schválí cokoli', r.ok === true);
/* obchodník ukládá zakázku, kde už schválení JE (beze změny) */
const ulozena = JSON.parse(JSON.stringify(zv));
r = schvalovaniServerKontrola(ulozena, JSON.parse(JSON.stringify(ulozena)), OBCH, NAST);
test('obchodník smí uložit zakázku s už uloženým (nezměněným) schválením', r.ok === true, JSON.stringify(r));
const zmenena = JSON.parse(JSON.stringify(ulozena)); zmenena.varianty[0].data.sleva.procenta = NAD_STROP + 1;
r = schvalovaniServerKontrola(ulozena, zmenena, OBCH, NAST);
test('změna procenta pod cizím schválením obchodníkovi neprojde', r.ok === false);
/* „schváleno automaticky" je tvrzení o stropu */
const auto = { ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_AUTO };
r = schvalovaniServerKontrola(null, zakSe(auto), OBCH, NAST);
test('obchodník nemůže označit slevu nad stropem jako schválenou automaticky', r.ok === false);
r = schvalovaniServerKontrola(null, zakSe({ ...slevaDefault(), procenta: DO_STROPU, stav: SCHV_AUTO }), OBCH, NAST);
test('sleva do stropu obchodníka projde automaticky', r.ok === true, JSON.stringify(r));
const autoUlozena = zakSe({ ...auto });
r = schvalovaniServerKontrola(autoUlozena, JSON.parse(JSON.stringify(autoUlozena)), OBCH, NAST);
test('už uložené automatické schválení (např. od admina) obchodník uloží beze změny', r.ok === true);
/* zamítnutí */
const zam = { ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_ZAMITNUTO, zamitnutoProc: NAD_STROP, zamitl: 'někdo' };
r = schvalovaniServerKontrola(null, zakSe(zam), OBCH, NAST);
test('lidské zamítnutí od obchodníka neprojde', r.ok === false);
const zamAuto = { ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_ZAMITNUTO, zamitl: '' };
r = schvalovaniServerKontrola(null, zakSe(zamAuto), OBCH, NAST);
test('automatické zamítnutí (pod marží, bez jména) projde — do ceny se stejně nepropíše',
  r.ok === true && !slevaPlati(zamAuto));
r = schvalovaniServerKontrola(null, zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_CEKA }), OBCH, NAST);
test('žádost „čeká na schválení" obchodník uloží', r.ok === true);
r = schvalovaniServerKontrola(null, { varianty: [{ id: 'v1' }, null, { id: 'v2', data: {} }] }, OBCH, NAST);
test('varianty bez dat nepadají', r.ok === true);

console.log('\n--- schvalovaniServerMarze (#341, B71) ---');
global.vypocetProj = ep.vypocetProj;
/* Skutečná varianta se spočitatelnými daty: server marži přepočítá sám. */
function zakMarze(slOck, slProj, zamek) {
  const z = zk.novaZakazka();
  const v = z.varianty[0];
  v.data.ock.fixes = true;
  if (slOck) v.data.sleva = Object.assign(slevaDefault(), slOck);
  if (slProj) v.data.slevaProj = Object.assign(slevaDefault(), slProj);
  if (zamek) v.zamek = { zamceno: true };
  return z;
}
/* SM8 #864: pod mezí smí „automaticky" jen vedení — obchodník je tu vzorek, který neprojde. */
const AUTO = (p, role) => ({ procenta: p, role: role || 'Obchodník', stav: SCHV_AUTO });
let m = schvalovaniServerMarze(null, zakMarze(AUTO(POD_MARZI)), JEKLY, NAST);
test('#341: podmaržová sleva OCK obchodníka „schváleno automaticky" neprojde', m.ok === false, JSON.stringify(m));
test('#341: hláška neprozradí číslo minimální marže (jediné % je sleva)', m.ok === false && (m.chyba.match(/%/g) || []).length === 1, m.chyba);
m = schvalovaniServerMarze(null, zakMarze({ ...AUTO(POD_MARZI), stav: SCHV_SCHVALENO, schvalenoProc: POD_MARZI }), JEKLY, NAST);
test('#341/SM8: lidsky „schválená" podmaržová sleva bez schvalovatele z vedení neprojde', m.ok === false);
m = schvalovaniServerMarze(null, zakMarze(AUTO(DO_STROPU)), JEKLY, NAST);
test('#341: sleva nad minimem projde', m.ok === true, JSON.stringify(m));
m = schvalovaniServerMarze(null, zakMarze({ procenta: POD_MARZI, stav: SCHV_ZAMITNUTO }), JEKLY, NAST);
test('#341: zamítnutá podmaržová sleva se uloží (do ceny se nepropíše)', m.ok === true);
m = schvalovaniServerMarze(null, zakMarze({ procenta: POD_MARZI, stav: SCHV_CEKA }), JEKLY, NAST);
test('#341: čekající žádost se uloží', m.ok === true);
const vpr = zakMarze().varianty[0];
const rp = ep.vypocetProj(vpr.data.proj.zadani, vpr.data.proj.cenik);
let podProj = 90;
for (let p = 1; p <= 95; p++) {
  if (slevaVyhodnot(rp.souhrn.celkem, rp.souhrn.naklad + (rp.souhrn.doprava || 0), { procenta: p }, NAST).podMarzi) { podProj = p; break; }
}
m = schvalovaniServerMarze(null, zakMarze(null, AUTO(podProj)), JEKLY, NAST);
test('#341: podmaržová sleva PROJ neprojde (základ projekce vč. dopravy)', m.ok === false && /projekční/.test(m.chyba), JSON.stringify(m));
m = schvalovaniServerMarze(null, zakMarze(null, AUTO(Math.max(1, podProj - 1))), JEKLY, NAST);
test('#341: sleva PROJ těsně nad hranicí projde', m.ok === true, JSON.stringify(m));
const doklad = zakMarze(AUTO(POD_MARZI), null, true);
m = schvalovaniServerMarze(JSON.parse(JSON.stringify(doklad)), doklad, JEKLY, NAST);
test('#341: varianta zamčená už v uložené verzi se nepřepočítává (doklad)', m.ok === true);
m = schvalovaniServerMarze(zakMarze(), doklad, JEKLY, NAST);
test('#341: NOVĚ zamčená podmaržová varianta neprojde', m.ok === false);
m = schvalovaniServerMarze(null, zakMarze(AUTO(POD_MARZI)), JEKLY, { ...NAST, minMarze: 0 });
test('#341: bez nastaveného minima se nehlídá', m.ok === true);
const rozbita = zakMarze(AUTO(POD_MARZI)); rozbita.varianty[0].data.ock = null;
m = schvalovaniServerMarze(null, rozbita, JEKLY, NAST);
test('#341: nespočitatelná varianta uložení neshodí', m.ok === true);
test('#341: prázdné vstupy nepadají',
  schvalovaniServerMarze(null, null, JEKLY, NAST).ok && schvalovaniServerMarze(null, { varianty: [null, {}] }, JEKLY, NAST).ok);

/* B105 (13. 10. 2026): čas rozhodnutí razí server, ne prohlížeč. */
{
  const z = zakSe(podvrh(NAD_STROP));                 // schvalilKdy z prohlížeče: 2026-08-22
  const pred = Date.now();
  const r1 = schvalovaniServerKontrola(null, z, VED, NAST);
  const kdy = z.varianty[0].data.sleva.schvalilKdy;
  test('B105: čas schválení je čas serveru, ne podvržený z prohlížeče',
    r1.ok === true && kdy !== '2026-08-22T00:00:00Z' && Date.parse(kdy) >= pred - 1000, kdy);
  const ulozenaB = JSON.parse(JSON.stringify(z));
  const znovu = JSON.parse(JSON.stringify(z)); znovu.varianty[0].data.sleva.schvalilKdy = '2026-01-01T00:00:00Z';
  const r2 = schvalovaniServerKontrola(ulozenaB, znovu, OBCH, NAST);
  test('B105: obchodník uloží zakázku se schválením i s jiným časem v prohlížeči (200) a čas zůstane serverový',
    r2.ok === true && znovu.varianty[0].data.sleva.schvalilKdy === kdy, JSON.stringify([r2, znovu.varianty[0].data.sleva.schvalilKdy]));
  const zamZ = zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_ZAMITNUTO, zamitnutoProc: NAD_STROP,
    zamitl: 'x', zamitlKdy: '2020-01-01T00:00:00Z' });
  schvalovaniServerKontrola(null, zamZ, VED, NAST);
  test('B105: čas zamítnutí taky ze serveru', zamZ.varianty[0].data.sleva.zamitlKdy !== '2020-01-01T00:00:00Z');
}
/* B101 (13. 10. 2026): rozhodnutí zpět na „čeká" jen s právem rozhodnout. */
{
  const ul = zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_ZAMITNUTO, zamitnutoProc: NAD_STROP,
    zamitl: 'Vedoucí Věra (Vedoucí)', zamitlKdy: '2026-10-01T00:00:00Z', role: 'Obchodník' });
  const vrat = JSON.parse(JSON.stringify(ul)); schvalovaniVrat(vrat.varianty[0].data.sleva);
  const r1 = schvalovaniServerKontrola(ul, vrat, OBCH, NAST);
  test('B101: obchodník zamítnutí uložením na „čeká" nevrátí (uložené rozhodnutí zůstane)',
    r1.ok === true && vrat.varianty[0].data.sleva.stav === SCHV_ZAMITNUTO && vrat.varianty[0].data.sleva.zamitl === 'Vedoucí Věra (Vedoucí)',
    JSON.stringify(vrat.varianty[0].data.sleva));
  const vrat2 = JSON.parse(JSON.stringify(ul)); schvalovaniVrat(vrat2.varianty[0].data.sleva);
  const r2 = schvalovaniServerKontrola(ul, vrat2, VED, NAST);
  test('B101: vedoucí rozhodnutí vzít zpět smí', r2.ok === true && vrat2.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(vrat2.varianty[0].data.sleva));
  const zvys = JSON.parse(JSON.stringify(ul)); zvys.varianty[0].data.sleva.procenta = NAD_STROP + 1;
  schvalovaniVrat(zvys.varianty[0].data.sleva);
  test('B101: nová žádost (jiná procenta) se obchodníkovi do fronty vrátit smí',
    schvalovaniServerKontrola(ul, zvys, OBCH, NAST).ok === true && zvys.varianty[0].data.sleva.stav === SCHV_CEKA);
}

/* Revize 13. 10. 2026 (audit dávky): obchvaty B101 a B105, regrese 409. */
{
  const ul = zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_ZAMITNUTO, zamitnutoProc: NAD_STROP,
    zamitl: 'Vedoucí Věra (Vedoucí)', zamitlEmail: 'v@x.cz', zamitlKdy: '2026-10-01T00:00:00Z', zamitnutoDuvod: 'pod cenou' });
  for (const stav of ['', SCHV_AUTO]) {
    const z = JSON.parse(JSON.stringify(ul)); const s = z.varianty[0].data.sleva;
    s.stav = stav; delete s.zamitl; delete s.zamitlKdy; delete s.zamitnutoProc;
    const r = schvalovaniServerKontrola(ul, z, OBCH, NAST);
    test('revize B101: stav ' + JSON.stringify(stav) + ' zamítnutí nesmaže (vrátí se uložené)',
      (r.ok === true && z.varianty[0].data.sleva.stav === SCHV_ZAMITNUTO && z.varianty[0].data.sleva.zamitl === 'Vedoucí Věra (Vedoucí)') || r.ok === false,
      JSON.stringify([r, z.varianty[0].data.sleva]));
  }
  const xyz = JSON.parse(JSON.stringify(ul)); xyz.varianty[0].data.sleva.stav = 'xyz';
  test('revize B101: neznámý stav slevy se odmítne', schvalovaniServerKontrola(ul, xyz, OBCH, NAST).ok === false);
  const podvrh2 = JSON.parse(JSON.stringify(ul)); Object.assign(podvrh2.varianty[0].data.sleva, { zamitlEmail: 'jiny@x.cz', zamitnutoDuvod: 'jiný důvod' });
  schvalovaniServerKontrola(ul, podvrh2, OBCH, NAST);
  test('revize B105: u nezměněného rozhodnutí se e-mail ani důvod nepodvrhnou',
    podvrh2.varianty[0].data.sleva.zamitlEmail === 'v@x.cz' && podvrh2.varianty[0].data.sleva.zamitnutoDuvod === 'pod cenou', JSON.stringify(podvrh2.varianty[0].data.sleva));
  const blizko = new Date(Date.now() - 60 * 1000).toISOString();
  const zb = zakSe({ ...podvrh(NAD_STROP), schvalilKdy: blizko });
  schvalovaniServerKontrola(null, zb, VED, NAST);
  test('revize B105: čas kliknutí blízko serveru se ponechá (prohlížeč a server drží týž čas)', zb.varianty[0].data.sleva.schvalilKdy === blizko, zb.varianty[0].data.sleva.schvalilKdy);
  const sch = zakSe({ ...podvrh(NAD_STROP) }); schvalovaniServerKontrola(null, sch, VED, NAST);
  const pm = JSON.parse(JSON.stringify(sch)); const s2 = pm.varianty[0].data.sleva;
  s2.stav = SCHV_ZAMITNUTO; delete s2.schvalil; delete s2.schvalilKdy; delete s2.schvalenoProc; s2.zamitl = '';
  test('revize B101: schválená sleva přepnutá prohlížečem pod marží na zamítnutí (bez jména) se uloží',
    schvalovaniServerKontrola(sch, pm, OBCH, NAST).ok === true && pm.varianty[0].data.sleva.stav === SCHV_ZAMITNUTO);
}

/* ---------- SM8 #864: mez marže jako hranice schvalování ---------- */
console.log('\n--- SM8 #864: mez marže ---');
{
  const PM = POD_MARZI;
  /* kdo smí rozhodnout pod mezí */
  test('SM8: pod mezí nerozhodne obchodník ani s dostatečným stropem',
    schvalovaniSmiRozhodnout('Obchodník', DO_STROPU, NAST, true) === false
    && schvalovaniSmiRozhodnout('Obchodník', DO_STROPU, NAST, false) === true);
  test('SM8: pod mezí rozhodne vedoucí ve svém stropu',
    schvalovaniSmiRozhodnout('Vedoucí', NAD_STROP, NAST, true) === true);
  test('SM8: pod mezí nad stropem vedoucího rozhodne jen administrátor',
    schvalovaniKdoMuze(NAD_VEDOUCIHO, NAST, ['Obchodník', 'Vedoucí', 'Administrátor'], true).join(',') === 'Administrátor');
  const stropyVse = { ...NAST, stropy: { 'Obchodník': 1, 'Vedoucí': 1, 'Administrátor': 1 } };
  test('SM8: kdoMuze pod mezí vynechá obchodníka i s neomezeným stropem',
    schvalovaniKdoMuze(PM, stropyVse, ['Obchodník', 'Vedoucí', 'Administrátor'], true).join(',') === 'Vedoucí,Administrátor');

  /* jádro: p8 a stavy podle role */
  const d = slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: 1, role: 'Obchodník' }, NAST);
  const p8 = 1 - NAKLAD / (ZAKLAD * (1 - NAST.minMarze));
  test('SM8: pMez = 1 − náklad / (cena × (1 − minMarže))', Math.abs(d.pMez - p8) < 1e-12, d.pMez + ' vs ' + p8);
  const naHrane = slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: d.pMez * 100, role: 'Obchodník' }, stropyVse);
  test('SM8: při slevě pMez vyjde marže přesně na mezi (není pod ní)',
    Math.abs(naHrane.marzePoSleve - NAST.minMarze) < 1e-9 && !naHrane.podMarzi, JSON.stringify(naHrane));
  test('SM8: obchodník pod mezí i ve svém stropu → čeká',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: PM, role: 'Obchodník' }, stropyVse).stav === SCHV_CEKA);
  test('SM8: vedoucí pod mezí ve stropu → automaticky',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: PM, role: 'Vedoucí' }, stropyVse).stav === SCHV_AUTO);
  test('SM8: vedoucí pod mezí nad svým stropem → čeká',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: PM, role: 'Vedoucí' }, NAST).stav === SCHV_CEKA);
  test('SM8: ztráta → zamítnuto obchodníkovi i vedoucímu (i s neomezeným stropem)',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: ZTRATA, role: 'Obchodník' }, stropyVse).stav === SCHV_ZAMITNUTO
    && slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: ZTRATA, role: 'Vedoucí' }, stropyVse).stav === SCHV_ZAMITNUTO);
  test('SM8: ztráta administrátora ve stropu → automaticky',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: ZTRATA, role: 'Administrátor' }, NAST).stav === SCHV_AUTO);
  const admStrop = { ...NAST, stropy: { ...NAST.stropy, 'Administrátor': 0.01 } };
  test('SM8: ztráta administrátora nad jeho stropem → čeká',
    slevaVyhodnot(ZAKLAD, NAKLAD, { procenta: ZTRATA, role: 'Administrátor' }, admStrop).stav === SCHV_CEKA);
  test('SM8: o ztrátě rozhodne jen administrátor (kdoMuze)',
    schvalovaniKdoMuze(ZTRATA, stropyVse, ['Obchodník', 'Vedoucí', 'Administrátor'], true, true).join(',') === 'Administrátor'
    && schvalovaniSmiRozhodnout('Vedoucí', ZTRATA, stropyVse, true, true) === false);
  /* schválení ztráty drží jen od administrátora */
  const sz = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO,
    schvalenoProc: ZTRATA, schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true, schvalenoZtrata: true });
  schvalovaniPrepocti(sz, slevaVyhodnot(ZAKLAD, NAKLAD, sz, NAST));
  test('SM8: schválení ztráty administrátorem přežije přepočet a platí',
    sz.stav === SCHV_SCHVALENO && slevaPlati(sz) && sz.ztrata === true, JSON.stringify(sz));
  const szv = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO,
    schvalenoProc: ZTRATA, schvalil: 'V', schvalilRole: 'Vedoucí' });
  schvalovaniPrepocti(szv, slevaVyhodnot(ZAKLAD, NAKLAD, szv, NAST));
  test('SM8: schválení ztráty vedoucím (marže klesla) neplatí → zamítnuto výpočtem',
    szv.stav === SCHV_ZAMITNUTO && !slevaPlati(szv) && schvalovaniKategorie(szv) === 'ztrata', JSON.stringify(szv));
  /* R1: schválení administrátora dané NAD mezí pozdější ztrátu nekryje */
  const szn = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO,
    schvalenoProc: ZTRATA, schvalil: 'A', schvalilRole: 'Administrátor' });
  schvalovaniPrepocti(szn, slevaVyhodnot(ZAKLAD, NAKLAD, szn, NAST), 'Obchodník');
  test('revize SM8 R1: schválení administrátora dané nad mezí ztrátu po změně zadání nekryje',
    szn.stav === SCHV_ZAMITNUTO && !slevaPlati(szn), JSON.stringify(szn));
  const szp = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO,
    schvalenoProc: ZTRATA, schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true });
  schvalovaniPrepocti(szp, slevaVyhodnot(ZAKLAD, NAKLAD, szp, NAST), 'Obchodník');
  test('revize SM8 R1: schválení administrátora dané pod mezí (ne ve ztrátě) ztrátu nekryje',
    szp.stav === SCHV_ZAMITNUTO && !slevaPlati(szp), JSON.stringify(szp));
  /* R2: ztrátová žádost obchodníka nese příznaky a administrátor ji schválí */
  test('revize SM8 R2: zamítnutí výpočtem (ztráta) nese příznaky pro záložku',
    szv.ztrata === true && szv.podMezi === true, JSON.stringify(szv));
  const szr = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Obchodník' });
  schvalovaniPrepocti(szr, slevaVyhodnot(ZAKLAD, NAKLAD, szr, NAST), 'Obchodník');
  schvalovaniSchval(szr, 'Admin', '2026-12-03T10:00:00.000Z', 'Administrátor');
  schvalovaniPrepocti(szr, slevaVyhodnot(ZAKLAD, NAKLAD, szr, NAST), 'Obchodník');
  test('revize SM8 R2: administrátor schválí ztrátovou žádost obchodníka a schválení drží',
    szr.stav === SCHV_SCHVALENO && slevaPlati(szr) && szr.schvalenoZtrata === true, JSON.stringify(szr));
  const sza = Object.assign(slevaDefault(), { procenta: ZTRATA, role: 'Administrátor' });
  schvalovaniPrepocti(sza, slevaVyhodnot(ZAKLAD, NAKLAD, sza, admStrop));
  test('SM8: ztráta administrátora nad stropem čeká s příznaky ztráty (kategorie podMarzi)',
    sza.stav === SCHV_CEKA && sza.ztrata === true && schvalovaniKategorie(sza) === 'podMarzi', JSON.stringify(sza));

  /* schválení pod mezí drží jen od vedení */
  const s1 = Object.assign(slevaDefault(), { procenta: PM, role: 'Obchodník' });
  schvalovaniPrepocti(s1, slevaVyhodnot(ZAKLAD, NAKLAD, s1, NAST));
  schvalovaniSchval(s1, 'Admin', '2026-12-03T10:00:00.000Z', 'Administrátor');
  schvalovaniPrepocti(s1, slevaVyhodnot(ZAKLAD, NAKLAD, s1, NAST));
  test('SM8: schválení administrátorem pod mezí přežije přepočet a platí',
    s1.stav === SCHV_SCHVALENO && s1.schvalilRole === 'Administrátor' && slevaPlati(s1), JSON.stringify(s1));
  const s2 = Object.assign(slevaDefault(), { procenta: PM, role: 'Obchodník', stav: SCHV_SCHVALENO,
    schvalenoProc: PM, schvalil: 'Starší schválení' });
  schvalovaniPrepocti(s2, slevaVyhodnot(ZAKLAD, NAKLAD, s2, NAST));
  test('SM8: schválení bez role vedení (marže mezitím klesla pod mez) → znovu čeká, kategorie podMarzi',
    s2.stav === SCHV_CEKA && !s2.schvalil && schvalovaniKategorie(s2) === 'podMarzi', JSON.stringify(s2));

  /* R1: schválení vedoucího dané NAD mezí; změna zadání stáhne marži pod mez */
  const nizsiNaklad = NAKLAD * 0.5;   // stejná sleva, levnější kalkulace → nad mezí
  const s6 = Object.assign(slevaDefault(), { procenta: PM, role: 'Obchodník' });
  schvalovaniPrepocti(s6, slevaVyhodnot(ZAKLAD, nizsiNaklad, s6, NAST), 'Obchodník');
  schvalovaniSchval(s6, 'Vedoucí', '2026-12-03T10:00:00.000Z', 'Vedoucí');
  const s6nad = s6.stav === SCHV_SCHVALENO && !s6.podMezi && !s6.schvalenoPodMezi;
  schvalovaniPrepocti(s6, slevaVyhodnot(ZAKLAD, NAKLAD, s6, NAST), 'Obchodník');
  test('revize SM8 R1: schválení vedoucího dané nad mezí pokles pod mez nekryje → čeká',
    s6nad && s6.stav === SCHV_CEKA && !slevaPlati(s6) && schvalovaniKategorie(s6) === 'podMarzi', JSON.stringify(s6));
  /* R1: „schváleno automaticky" od vedoucího, pokles pod mez změnou zadání */
  const stropyVed = { ...NAST, stropy: { ...NAST.stropy, 'Vedoucí': 1 } };
  const s7 = Object.assign(slevaDefault(), { procenta: PM, role: 'Vedoucí' });
  schvalovaniPrepocti(s7, slevaVyhodnot(ZAKLAD, nizsiNaklad, s7, stropyVed), 'Vedoucí');
  const s7b = JSON.parse(JSON.stringify(s7));
  schvalovaniPrepocti(s7, slevaVyhodnot(ZAKLAD, NAKLAD, s7, stropyVed), 'Obchodník');
  test('revize SM8 R1: automatické schválení vedoucího spadne pod mez změnou obchodníka → čeká',
    s7b.stav === SCHV_AUTO && s7.stav === SCHV_CEKA && !slevaPlati(s7), JSON.stringify([s7b, s7]));
  schvalovaniPrepocti(s7b, slevaVyhodnot(ZAKLAD, NAKLAD, s7b, stropyVed), 'Vedoucí');
  test('revize SM8 R1: tentýž pokles uložený vedoucím automatické schválení drží',
    s7b.stav === SCHV_AUTO && s7b.podMezi === true, JSON.stringify(s7b));
  schvalovaniPrepocti(s7b, slevaVyhodnot(ZAKLAD, NAKLAD, s7b, stropyVed), 'Obchodník');
  test('revize SM8 R1: auto, které už pod mezí bylo (rozhodl vedoucí), další přepočet nezmění',
    s7b.stav === SCHV_AUTO, JSON.stringify(s7b));

  /* bod 5: dřív „zamítnuto pod marží" se samo neschválí */
  const s3 = Object.assign(slevaDefault(), { procenta: PM, role: 'Administrátor', stav: SCHV_ZAMITNUTO, zamitl: '' });
  schvalovaniPrepocti(s3, slevaVyhodnot(ZAKLAD, NAKLAD, s3, NAST));
  test('SM8 bod 5: sleva dřív zamítnutá pod marží se přepočte na „čeká", ne na automatické schválení',
    s3.stav === SCHV_CEKA && !slevaPlati(s3), JSON.stringify(s3));
  const s4 = Object.assign(slevaDefault(), { procenta: NAD_STROP, role: 'Obchodník', stav: SCHV_ZAMITNUTO, zamitl: '' });
  schvalovaniPrepocti(s4, slevaVyhodnot(ZAKLAD, NAKLAD, s4, NAST));
  test('SM8 bod 5: dřív zamítnutá sleva nad stropem → čeká', s4.stav === SCHV_CEKA, JSON.stringify(s4));
  const s5 = Object.assign(slevaDefault(), { procenta: NAD_STROP, role: 'Obchodník', stav: SCHV_ZAMITNUTO,
    zamitl: 'Vedoucí', zamitnutoProc: NAD_STROP });
  s5.procenta = DO_STROPU;
  schvalovaniPrepocti(s5, slevaVyhodnot(ZAKLAD, NAKLAD, s5, NAST));
  test('SM8: ruční zamítnutí a snížení slevy do stropu → automaticky (beze změny proti dnešku)',
    s5.stav === SCHV_AUTO, JSON.stringify(s5));

  /* server: rozhodnutí pod mezí jen vedení */
  const pod = () => true, nad = () => false;
  const stropyObch = { ...NAST, stropy: { ...NAST.stropy, 'Obchodník': 1 } };
  let r = schvalovaniServerKontrola(null, zakSe(podvrh(PM)), OBCH, stropyObch, pod);
  test('SM8 server: obchodník s neomezeným stropem pod mezí neschválí', r.ok === false && /vedoucí nebo administrátor/.test(r.chyba), JSON.stringify(r));
  r = schvalovaniServerKontrola(null, zakSe(podvrh(PM)), OBCH, stropyObch, nad);
  test('SM8 server: tentýž obchodník nad mezí schválí (běžné pravidlo stropu)', r.ok === true, JSON.stringify(r));
  const zv2 = zakSe(podvrh(NAD_STROP));
  r = schvalovaniServerKontrola(null, zv2, VED, NAST, pod);
  test('SM8 server: vedoucí pod mezí ve stropu schválí a server orazítkuje roli',
    r.ok === true && zv2.varianty[0].data.sleva.schvalilRole === 'Vedoucí', JSON.stringify(zv2.varianty[0].data.sleva));
  const zf = zakSe({ ...podvrh(NAD_STROP), schvalilRole: 'Administrátor' });
  schvalovaniServerKontrola(null, zf, VED, NAST, pod);
  test('SM8 server: roli schvalovatele z prohlížeče server přepíše relací', zf.varianty[0].data.sleva.schvalilRole === 'Vedoucí');
  const ulz = JSON.parse(JSON.stringify(zv2)); const nz = JSON.parse(JSON.stringify(zv2));
  nz.varianty[0].data.sleva.schvalilRole = 'Administrátor';
  schvalovaniServerKontrola(ulz, nz, OBCH, NAST, pod);
  test('SM8 server: u nezměněného schválení se role schvalovatele nepodvrhne', nz.varianty[0].data.sleva.schvalilRole === 'Vedoucí');

  /* schválení bez role vedení → prohlížeč vrátí na čeká po poklesu marže */
  const sch0 = zakSe(podvrh(NAD_STROP)); schvalovaniServerKontrola(null, sch0, { ...OBCH, role: 'Vedoucí' }, NAST, nad);
  delete sch0.varianty[0].data.sleva.schvalilRole;   // schválení z doby před SM8
  const pad = JSON.parse(JSON.stringify(sch0)); schvalovaniVrat(pad.varianty[0].data.sleva); pad.varianty[0].data.sleva.podMezi = true;
  r = schvalovaniServerKontrola(sch0, pad, OBCH, NAST, pod);
  test('SM8 server: schválení, které nekryje pokles pod mez, prohlížeč vrátí na „čeká" a uloží se',
    r.ok === true && pad.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify([r, pad.varianty[0].data.sleva]));
  const pad2 = JSON.parse(JSON.stringify(sch0)); schvalovaniVrat(pad2.varianty[0].data.sleva);
  schvalovaniServerKontrola(sch0, pad2, OBCH, NAST, nad);
  test('SM8 server: bez poklesu pod mez obchodník schválení nevrátí (B101 drží)',
    pad2.varianty[0].data.sleva.stav === SCHV_SCHVALENO, JSON.stringify(pad2.varianty[0].data.sleva));

  /* server bod 5 */
  const zamV = zakSe({ ...slevaDefault(), procenta: PM, role: 'Vedoucí', stav: SCHV_ZAMITNUTO, zamitl: '' });
  const auto5 = JSON.parse(JSON.stringify(zamV)); auto5.varianty[0].data.sleva.stav = SCHV_AUTO;
  r = schvalovaniServerKontrola(zamV, auto5, VED, NAST, pod);
  test('SM8 server bod 5: dřív zamítnutá sleva se bez změny procent uložením neschválí (→ čeká)',
    r.ok === true && auto5.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(auto5.varianty[0].data.sleva));

  /* server marže: ztráta, auto vedení, schválení vedením */
  m = schvalovaniServerMarze(null, zakMarze(AUTO(PM, 'Vedoucí')), JEKLY, stropyVse);
  test('SM8 server: vedoucí pod mezí ve stropu „automaticky" projde', m.ok === true, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze(AUTO(PM, 'Vedoucí')), JEKLY, NAST);
  test('SM8 server: vedoucí pod mezí nad svým stropem „automaticky" neprojde', m.ok === false, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze({ procenta: PM, role: 'Obchodník', stav: SCHV_SCHVALENO, schvalenoProc: PM,
    schvalil: 'V', schvalilRole: 'Vedoucí', schvalenoPodMezi: true }), JEKLY, NAST);
  test('SM8 server: schválení vedoucím pod mezí projde', m.ok === true, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze({ procenta: PM, role: 'Obchodník', stav: SCHV_SCHVALENO, schvalenoProc: PM,
    schvalil: 'V', schvalilRole: 'Vedoucí' }), JEKLY, NAST);
  test('revize SM8 R1 server: schválení vedoucího dané nad mezí pod mezí neplatí', m.ok === false, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze(AUTO(ZTRATA, 'Administrátor')), JEKLY, NAST);
  test('SM8 server: ztrátu „automaticky" administrátor ve stropu uloží', m.ok === true, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze(AUTO(ZTRATA, 'Vedoucí')), JEKLY, stropyVse);
  test('SM8 server: ztrátu „automaticky" vedoucí neuloží ani s neomezeným stropem', m.ok === false && /náklady/.test(m.chyba), JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze(AUTO(ZTRATA, 'Obchodník')), JEKLY, stropyVse);
  test('SM8 server: ztrátu „automaticky" obchodník neuloží', m.ok === false && /náklady/.test(m.chyba), JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze({ procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO, schvalenoProc: ZTRATA,
    schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true, schvalenoZtrata: true }), JEKLY, NAST);
  test('SM8 server: ztráta schválená administrátorem projde', m.ok === true, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze({ procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO, schvalenoProc: ZTRATA,
    schvalil: 'A', schvalilRole: 'Administrátor', schvalenoPodMezi: true }), JEKLY, NAST);
  test('revize SM8 R1 server: schválení administrátora dané mimo ztrátu ztrátu nekryje', m.ok === false, JSON.stringify(m));
  m = schvalovaniServerMarze(null, zakMarze({ procenta: ZTRATA, role: 'Obchodník', stav: SCHV_SCHVALENO, schvalenoProc: ZTRATA,
    schvalil: 'V', schvalilRole: 'Vedoucí' }), JEKLY, { ...NAST, minMarze: 0 });
  test('SM8 server: ztráta schválená vedoucím neprojde (i bez nastavené meze marže)', m.ok === false, JSON.stringify(m));
  /* rozhodnutí o ztrátě na serveru jen administrátor */
  const ztr = () => ({ pod: true, ztrata: true });
  r = schvalovaniServerKontrola(null, zakSe(podvrh(ZTRATA)), VED, stropyVse, ztr);
  test('SM8 server: vedoucí ztrátovou slevu neschválí (403)', r.ok === false && /administrátor/.test(r.chyba), JSON.stringify(r));
  r = schvalovaniServerKontrola(null, zakSe(podvrh(ZTRATA)), OBCH, stropyVse, ztr);
  test('SM8 server: obchodník ztrátovou slevu neschválí (403)', r.ok === false, JSON.stringify(r));
  const zza = zakSe(podvrh(ZTRATA));
  r = schvalovaniServerKontrola(null, zza, ADM, NAST, ztr);
  test('SM8 server: administrátor ztrátovou slevu schválí, role razítka z relace',
    r.ok === true && zza.varianty[0].data.sleva.schvalilRole === 'Administrátor', JSON.stringify(r));
  /* revize SM8 R1/R3: razítko „co schválení kryje", přechod pod mez a příznaky ze serveru */
  const zs = zakSe(podvrh(NAD_STROP));
  schvalovaniServerKontrola(null, zs, VED, NAST, pod);
  test('revize SM8 R1 server: schválení pod mezí dostane razítko schvalenoPodMezi',
    zs.varianty[0].data.sleva.schvalenoPodMezi === true && !zs.varianty[0].data.sleva.schvalenoZtrata, JSON.stringify(zs.varianty[0].data.sleva));
  const zsz = zakSe(podvrh(ZTRATA));
  schvalovaniServerKontrola(null, zsz, ADM, NAST, ztr);
  test('revize SM8 R1 server: schválení ve ztrátě dostane razítko schvalenoZtrata',
    zsz.varianty[0].data.sleva.schvalenoZtrata === true, JSON.stringify(zsz.varianty[0].data.sleva));
  const zp = zakSe(podvrh(NAD_STROP)); zp.varianty[0].data.sleva.schvalenoPodMezi = true;
  schvalovaniServerKontrola(null, zp, VED, NAST, nad);
  test('revize SM8 R1 server: razítko z prohlížeče se nepřevezme (nad mezí ho server smaže)',
    !zp.varianty[0].data.sleva.schvalenoPodMezi, JSON.stringify(zp.varianty[0].data.sleva));
  /* sonda z revize: vedoucí schválí nad mezí, obchodník pak změní zadání (marže 1,97 %) */
  const ulN = zakSe(podvrh(NAD_STROP)); schvalovaniServerKontrola(null, ulN, VED, NAST, nad);
  const noN = JSON.parse(JSON.stringify(ulN));
  r = schvalovaniServerKontrola(ulN, noN, OBCH, NAST, pod);
  test('revize SM8 R1 server: nezměněné schválení dané nad mezí po poklesu pod mez → čeká (uloží se, neplatí)',
    r.ok === true && noN.varianty[0].data.sleva.stav === SCHV_CEKA && !noN.varianty[0].data.sleva.schvalil
    && !slevaPlati(noN.varianty[0].data.sleva), JSON.stringify([r, noN.varianty[0].data.sleva]));
  const ulP = zakSe(podvrh(NAD_STROP)); schvalovaniServerKontrola(null, ulP, VED, NAST, pod);
  const noP = JSON.parse(JSON.stringify(ulP));
  r = schvalovaniServerKontrola(ulP, noP, OBCH, NAST, pod);
  test('revize SM8 R1 server: schválení dané pod mezí pod mezí drží',
    r.ok === true && noP.varianty[0].data.sleva.stav === SCHV_SCHVALENO, JSON.stringify(noP.varianty[0].data.sleva));
  const noZ = JSON.parse(JSON.stringify(ulP));
  schvalovaniServerKontrola(ulP, noZ, OBCH, NAST, ztr);
  test('revize SM8 R1 server: schválení vedoucího pod mezí ztrátu nekryje → čeká',
    noZ.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(noZ.varianty[0].data.sleva));
  const ulZam = JSON.parse(JSON.stringify(ulN)); ulZam.varianty[0].zamek = { zamceno: true };
  const noZam = JSON.parse(JSON.stringify(ulZam));
  schvalovaniServerKontrola(ulZam, noZam, OBCH, NAST, pod);
  test('revize SM8 R1 server: zamčená (odeslaná) varianta se nepřepočítává',
    noZam.varianty[0].data.sleva.stav === SCHV_SCHVALENO, JSON.stringify(noZam.varianty[0].data.sleva));
  /* auto: přechod nad mezí → pod mez */
  const ulA = zakSe({ ...slevaDefault(), procenta: NAD_STROP, role: 'Vedoucí', stav: SCHV_AUTO });
  schvalovaniServerKontrola(null, ulA, VED, NAST, nad);
  const noA = JSON.parse(JSON.stringify(ulA));
  r = schvalovaniServerKontrola(ulA, noA, OBCH, NAST, pod);
  test('revize SM8 R1 server: auto vedoucího spadlé pod mez uložené obchodníkem → čeká',
    r.ok === true && noA.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(noA.varianty[0].data.sleva));
  const noA2 = JSON.parse(JSON.stringify(ulA));
  r = schvalovaniServerKontrola(ulA, noA2, VED, NAST, pod);
  test('revize SM8 R1 server: tentýž přechod uložený vedoucím zůstane automaticky',
    r.ok === true && noA2.varianty[0].data.sleva.stav === SCHV_AUTO && noA2.varianty[0].data.sleva.podMezi === true,
    JSON.stringify(noA2.varianty[0].data.sleva));
  const noA3 = JSON.parse(JSON.stringify(noA2));
  schvalovaniServerKontrola(noA2, noA3, OBCH, NAST, pod);
  test('revize SM8 R1 server: auto, které už pod mezí bylo, obchodník uložením nezmění',
    noA3.varianty[0].data.sleva.stav === SCHV_AUTO, JSON.stringify(noA3.varianty[0].data.sleva));
  /* D1: nový zámek (tisk) se slevou, kterou by server vrátil na „čeká“ → 409 */
  const noNZ = JSON.parse(JSON.stringify(ulN)); noNZ.varianty[0].zamek = { zamceno: true };
  r = schvalovaniServerKontrola(ulN, noNZ, OBCH, NAST, pod);
  test('revize SM8 D1 server: tisk se schválením, které pokles nekryje → 409',
    r.ok === false && r.status === 409 && /klesla pod mez/.test(r.chyba), JSON.stringify(r));
  const noAZ = JSON.parse(JSON.stringify(ulA)); noAZ.varianty[0].zamek = { zamceno: true };
  r = schvalovaniServerKontrola(ulA, noAZ, OBCH, NAST, pod);
  test('revize SM8 D1 server: tisk s auto vedoucího spadlým pod mez → 409', r.ok === false && r.status === 409, JSON.stringify(r));
  const noOb = JSON.parse(JSON.stringify(ulN)); noOb.varianty[0].zamek = { zamceno: true };
  r = schvalovaniServerKontrola(ulN, noOb, OBCH, NAST, pod, { obnova: true });
  test('revize SM8 D1 server: obnova ze zálohy se zámkem 409 nedostane (posuzuje se kopie)', r.ok === true, JSON.stringify(r));
  /* R3: příznaky razí server */
  const zr3 = zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_CEKA });
  schvalovaniServerKontrola(null, zr3, OBCH, NAST, pod);
  test('revize SM8 R3 server: žádost pod mezí bez příznaku dostane podMezi od serveru',
    zr3.varianty[0].data.sleva.podMezi === true, JSON.stringify(zr3.varianty[0].data.sleva));
  const zr3b = zakSe({ ...slevaDefault(), procenta: NAD_STROP, stav: SCHV_CEKA, podMezi: true, ztrata: true });
  schvalovaniServerKontrola(null, zr3b, OBCH, NAST, nad);
  test('revize SM8 R3 server: podvržené příznaky nad mezí server smaže',
    !zr3b.varianty[0].data.sleva.podMezi && !zr3b.varianty[0].data.sleva.ztrata, JSON.stringify(zr3b.varianty[0].data.sleva));
  const zm = zakMarze(AUTO(PM));
  test('SM8 server: schvalovaniPodMezi pozná slevu pod mezí',
    schvalovaniPodMezi(zm.varianty[0], JEKLY, 'ock', NAST) === true
    && schvalovaniPodMezi(zakMarze(AUTO(DO_STROPU)).varianty[0], JEKLY, 'ock', NAST) === false);
}

/* ---------- B257 (#930, J. V. 21. 12. 2026): schválení kryje slevu jen do schválené částky v Kč ---------- */
{
  const S = require('./schvalovani.js');
  const sl = { procenta: 10, stav: SCHV_SCHVALENO, schvalenoProc: 10, schvalil: 'Ved', schvalilRole: 'Vedoucí', schvalenoKc: 1000 };
  test('B257: stejná částka schválení kryje', S.schvalovaniSchvaleniKryje(sl, false, false, 1000) === true);
  test('B257: menší částka schválení kryje', S.schvalovaniSchvaleniKryje(sl, false, false, 400) === true);
  test('B257: zaokrouhlení do tolerance kryje', S.schvalovaniSchvaleniKryje(sl, false, false, 1000 + S.SCHV_KC_TOLERANCE) === true);
  test('B257: vyšší částka schválení nekryje', S.schvalovaniSchvaleniKryje(sl, false, false, 1001.5) === false);
  test('B257: bez dnešní částky se neposuzuje', S.schvalovaniSchvaleniKryje(sl, false, false, undefined) === true);
  const stare = { ...sl }; delete stare.schvalenoKc;
  test('B257: schválení bez razítka (před #930) drží', S.schvalovaniSchvaleniKryje(stare, false, false, 1e9) === true);
  test('B257: razítko zaokrouhlí na haléře, nesmysl zahodí',
    S.schvalovaniKcRazitko(1234.5678) === 1234.57 && S.schvalovaniKcRazitko(NaN) === undefined
    && S.schvalovaniKcRazitko(-1) === undefined && S.schvalovaniKcRazitko('5') === undefined);
  const p1 = { ...sl };
  S.schvalovaniPrepocti(p1, { stav: SCHV_AUTO, slevaKc: 3000, podMarzi: false, ztrata: false }, 'Obchodník');
  test('B257 prohlížeč: sleva v Kč vzrostla → čeká, razítka pryč', p1.stav === SCHV_CEKA && !p1.schvalil
    && p1.schvalenoKc === undefined, JSON.stringify(p1));
  const p2 = { ...sl };
  S.schvalovaniPrepocti(p2, { stav: SCHV_AUTO, slevaKc: 900, podMarzi: false, ztrata: false }, 'Obchodník');
  test('B257 prohlížeč: sleva v Kč klesla → schválení drží', p2.stav === SCHV_SCHVALENO && p2.schvalenoKc === 1000, JSON.stringify(p2));
  /* Server: podMez vrací i slevaKc; nové schválení razí, beze změny obnoví uložené, růst → čeká. */
  const zak = (sleva) => ({ varianty: [{ id: 'a', data: { sleva } }] });
  const VEDR = { email: 'ved@priklad.cz', jmeno: 'Ved', role: 'Vedoucí' };
  const OBR = { email: 'obch@priklad.cz', jmeno: 'Obch', role: 'Obchodník' };
  const NS = { stropy: { 'Obchodník': 0.03, 'Vedoucí': 0.12, 'Administrátor': 1 } };
  const kc = (x) => () => ({ pod: false, ztrata: false, spocteno: true, slevaKc: x });
  const ul = zak({ procenta: 10, stav: SCHV_CEKA, role: 'Obchodník' });
  const no = zak({ procenta: 10, stav: SCHV_SCHVALENO, schvalenoProc: 10, schvalil: 'x', schvalenoKc: 1e9 });
  let r = S.schvalovaniServerKontrola(ul, no, VEDR, NS, kc(1234.567));
  test('B257 server: schválení orazí schvalenoKc z výpočtu serveru, ne z těla',
    r.ok && no.varianty[0].data.sleva.schvalenoKc === 1234.57, JSON.stringify(no.varianty[0].data.sleva));
  const ul2 = JSON.parse(JSON.stringify(no)), no2 = JSON.parse(JSON.stringify(no));
  no2.varianty[0].data.sleva.schvalenoKc = 1e9;
  r = S.schvalovaniServerKontrola(ul2, no2, OBR, NS, kc(5000));
  test('B257 server: růst částky beze změny procent → čeká, podvrh razítka nepomůže',
    r.ok && no2.varianty[0].data.sleva.stav === SCHV_CEKA && no2.varianty[0].data.sleva.schvalenoKc === undefined,
    JSON.stringify(no2.varianty[0].data.sleva));
  const no3 = JSON.parse(JSON.stringify(ul2)); no3.varianty[0].data.sleva.schvalenoKc = 1e9;
  r = S.schvalovaniServerKontrola(ul2, no3, OBR, NS, kc(1000));
  test('B257 server: menší částka → schváleno drží s uloženým razítkem',
    r.ok && no3.varianty[0].data.sleva.stav === SCHV_SCHVALENO && no3.varianty[0].data.sleva.schvalenoKc === 1234.57,
    JSON.stringify(no3.varianty[0].data.sleva));
  const no4 = JSON.parse(JSON.stringify(ul2)); no4.varianty[0].zamek = { zamceno: true };
  r = S.schvalovaniServerKontrola(ul2, no4, OBR, NS, kc(5000));
  test('B257 server: tisk se slevou nad schválenou částkou → 409', r.ok === false && r.status === 409, JSON.stringify(r));
  const no5 = JSON.parse(JSON.stringify(ul2)); no5.varianty[0].data.sleva.stav = SCHV_CEKA;
  r = S.schvalovaniServerKontrola(ul2, no5, OBR, NS, kc(5000));
  test('B257 server: prohlížeč sám vrátil na „čeká" (růst částky) → bezpečný směr přijat',
    r.ok && no5.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(no5.varianty[0].data.sleva));
  const no6 = JSON.parse(JSON.stringify(ul2)); no6.varianty[0].data.sleva.stav = SCHV_CEKA;
  r = S.schvalovaniServerKontrola(ul2, no6, OBR, NS, kc(1000));
  test('B257 server: „čeká" od obchodníka bez růstu částky schválení nesmaže (B101)',
    r.ok && no6.varianty[0].data.sleva.stav === SCHV_SCHVALENO, JSON.stringify(no6.varianty[0].data.sleva));
  /* Revize poradce N1: jiný stav (auto / prázdný) se zvětšením → server vrátí uložené schválení, ale to nekryje. */
  for (const st of [SCHV_AUTO, '']) {
    const n7 = JSON.parse(JSON.stringify(ul2)); n7.varianty[0].data.sleva.stav = st;
    r = S.schvalovaniServerKontrola(ul2, n7, OBR, NS, kc(5000));
    test('B257 server N1: stav „' + st + '" + růst částky → čeká', r.ok && n7.varianty[0].data.sleva.stav === SCHV_CEKA
      && n7.varianty[0].data.sleva.schvalenoKc === undefined, JSON.stringify(n7.varianty[0].data.sleva));
    const n8 = JSON.parse(JSON.stringify(ul2)); n8.varianty[0].data.sleva.stav = st; n8.varianty[0].zamek = { zamceno: true };
    r = S.schvalovaniServerKontrola(ul2, n8, OBR, NS, kc(5000));
    test('B257 server N1: stav „' + st + '" + růst částky + tisk → 409', r.ok === false && r.status === 409, JSON.stringify(r));
    const n9 = JSON.parse(JSON.stringify(ul2)); n9.varianty[0].data.sleva.stav = st;
    r = S.schvalovaniServerKontrola(ul2, n9, OBR, NS, kc(1000));
    test('B257 server N1: stav „' + st + '" bez růstu částky → uložené schválení drží', r.ok
      && n9.varianty[0].data.sleva.stav === SCHV_SCHVALENO, JSON.stringify(n9.varianty[0].data.sleva));
  }
  /* Kontrolní revize M1: vedoucí (smí rozhodnout) pošle „schváleno automaticky“ u cizí žádosti při růstu částky → čeká. */
  const nV = JSON.parse(JSON.stringify(ul2)); nV.varianty[0].data.sleva.stav = SCHV_AUTO;
  r = S.schvalovaniServerKontrola(ul2, nV, VEDR, NS, kc(5000));
  test('B257 server: vedoucí „auto“ u cizí žádosti při růstu částky → čeká', r.ok
    && nV.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(nV.varianty[0].data.sleva));
  /* Kontrolní revize M1: obchodník sám vrátí na „čeká“ při růstu částky a tiskne → projde, sleva neplatí (bezpečný směr). */
  const nT = JSON.parse(JSON.stringify(ul2)); nT.varianty[0].data.sleva.stav = SCHV_CEKA; nT.varianty[0].zamek = { zamceno: true };
  r = S.schvalovaniServerKontrola(ul2, nT, OBR, NS, kc(5000));
  test('B257 server: „čeká“ z prohlížeče při růstu částky + tisk → projde jako čeká', r.ok === true
    && nT.varianty[0].data.sleva.stav === SCHV_CEKA, JSON.stringify(r));
  /* N4: strana PROJ (slevaProj) stejně. */
  const zp = (sleva) => ({ varianty: [{ id: 'a', data: { slevaProj: sleva } }] });
  const ulP = zp({ procenta: 10, stav: SCHV_CEKA, role: 'Obchodník' });
  const noP = zp({ procenta: 10, stav: SCHV_SCHVALENO, schvalenoProc: 10, schvalil: 'x' });
  r = S.schvalovaniServerKontrola(ulP, noP, VEDR, NS, kc(800));
  test('B257 server PROJ: schválení slevaProj orazí částku', r.ok && noP.varianty[0].data.slevaProj.schvalenoKc === 800,
    JSON.stringify(noP.varianty[0].data.slevaProj));
  const ulP2 = JSON.parse(JSON.stringify(noP)), noP2 = JSON.parse(JSON.stringify(noP));
  r = S.schvalovaniServerKontrola(ulP2, noP2, OBR, NS, kc(2000));
  test('B257 server PROJ: růst částky slevaProj → čeká', r.ok && noP2.varianty[0].data.slevaProj.stav === SCHV_CEKA,
    JSON.stringify(noP2.varianty[0].data.slevaProj));
  /* N3: schvalovaniMarzeCasti a ztráta v prohlížeči berou částku v úvahu. */
  const pz = { ...sl, schvalilRole: 'Administrátor', schvalenoPodMezi: true, schvalenoZtrata: true };
  S.schvalovaniPrepocti(pz, { stav: SCHV_AUTO, slevaKc: 3000, podMarzi: true, ztrata: true, smiZtratu: false }, 'Obchodník');
  test('B257 prohlížeč: ztrátové schválení administrátora při růstu částky nedrží (ztráta → zamítnuto)', pz.stav === SCHV_ZAMITNUTO, JSON.stringify(pz));
}

console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
