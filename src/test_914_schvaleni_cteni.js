/* #914 SCHV1 (16. 12. 2026) — rozhodnutí o slevě nad zakázkou jen ke čtení se uloží.
 *
 * Hlášeno J. V. (ostrý web v16.12.2): administrátor schválil slevu 14 %
 * obchodníka (2026-OVP-CN-0376), okno ukázalo „schváleno", po znovuotevření
 * sleva zase čekala a odznak Úkoly zůstal 1. Zakázka otevřená z Úkolů je jen
 * ke čtení (#404) a rozhodnutí jen změnilo okno — autosave v režimu čtení
 * mlčí a strážce v onlineUloz() zápis odmítl.
 *
 *  A) model schvalovaniJedinaZmena: jen pole rozhodnutí v nezamčené variantě
 *     (i slevaProj, i příznaky přepočtu, i přepnutá otevřená varianta) = ano;
 *     beze změny, jiné pole slevy (procenta, role), jiná data varianty,
 *     hlavička, rozhodnutí v zamčené variantě, nečitelný vstup = ne;
 *  B) strážce zámku čtení v onlineUloz() pouští onlineJenSchvaleni;
 *  C) schvRozhodni (skutečné ui/schvalovani_ui.js v pískovišti): po rozhodnutí
 *     hned onlineUloz, po úspěchu obnova Úkolů a přehledu napříč zakázkami;
 *     neuložené rozhodnutí se v okně vrátí a hláška řekne proč (selhání
 *     zápisu, okno bez uloženého záznamu, jiná změna nad zakázkou jen ke
 *     čtení); složka / offline a vlastní neuložená zakázka beze změny.
 *  A17–A24 (#931 SCHV2): řádky protokolu připojené po uložení (razítka ze serveru)
 *     u polí rozhodnutí se nepočítají; jiné pole, zamčená varianta, přepsaný protokol ano.
 * Pojistka: A17 a A18 na v17.12.2 (main 5e150d6) selžou. Na 3f9b2fb (před opravou) chybí model i volání uložení — sada
 * padá v A (funkce chybí), B a C (onlineUloz se nezavolá, nic se nevrátí).
 * Spuštění: cd src && node test_914_schvaleni_cteni.js */
'use strict';
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const S = require('./schvalovani.js');

let ok = 0, fail = 0;
const test = (n, c, info) => { if (c) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 600)); } };
const kop = x => JSON.parse(JSON.stringify(x));

/* ---------- A) model ---------- */
console.log('--- A) schvalovaniJedinaZmena ---');
const jz = S.schvalovaniJedinaZmena;
test('A0 model je exportovaný', typeof jz === 'function');
if (typeof jz !== 'function') { console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(1); }
const zak = () => ({
  cislo: '2026 - OVP - CN - 0376', nazevAkce: 'Akce', aktivni: 'v2',
  varianty: [
    { id: 'v1', nazev: 'Varianta 1', ridici: true, data: {
      ock: { zdvih: 12 }, sleva: { procenta: 0, stav: '' },
      slevaProj: { procenta: 14, role: 'Obchodník', schema: 'Mimořádná sleva', stav: 'čeká na schválení', schvalil: '', schvalilKdy: '', zamitl: '', zamitlKdy: '', zamitnutoDuvod: '' } } },
    { id: 'v2', nazev: 'Varianta 2', zamek: { zamceno: true, kdy: '2026-10-09' }, data: {
      ock: { zdvih: 12 }, slevaProj: { procenta: 10, role: 'Obchodník', stav: 'čeká na schválení' } } },
  ],
});
const ulozeno = JSON.stringify(zak());
const schval = (z, cesta) => { S.schvalovaniSchval(cesta(z), 'Jaroslav (Administrátor)', '2026-12-16T13:31:33.000Z', 'Administrátor'); return z; };
let z = schval(zak(), x => x.varianty[0].data.slevaProj);
test('A1 schválení slevy PROJ v nezamčené variantě = jediná změna', jz(JSON.stringify(z), ulozeno) === true);
z = zak(); S.schvalovaniZamitni(z.varianty[0].data.slevaProj, 'Admin', '2026-12-16T13:31:33.000Z', 'moc');
test('A2 zamítnutí s důvodem = jediná změna', jz(z, ulozeno) === true);
z = schval(zak(), x => x.varianty[0].data.slevaProj); const poSchvaleni = JSON.stringify(z);
S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A3 vrácení rozhodnutí proti uloženému schválení = jediná změna', jz(z, poSchvaleni) === true);
z = schval(zak(), x => x.varianty[0].data.slevaProj); z.aktivni = 'v1'; z.varianty[0].data.slevaProj.podMezi = true;
test('A4 + přepnutá otevřená varianta a příznak přepočtu podMezi = jediná změna', jz(z, ulozeno) === true);
z = zak(); z.varianty[0].data.sleva = { procenta: 8, role: 'Obchodník', stav: 'čeká na schválení' };
const ulOck = JSON.stringify(z); S.schvalovaniSchval(z.varianty[0].data.sleva, 'A', null, 'Administrátor');
test('A5 schválení slevy OCK = jediná změna', jz(z, ulOck) === true);
test('A6 beze změny = ne (nic k uložení)', jz(ulozeno, ulozeno) === false);
z = zak(); z.aktivni = 'v1';
test('A7 jen přepnutá otevřená varianta = ne', jz(z, ulozeno) === false);
z = schval(zak(), x => x.varianty[0].data.slevaProj); z.varianty[0].data.slevaProj.procenta = 20;
test('A8 schválení + změna procent = ne', jz(z, ulozeno) === false);
z = schval(zak(), x => x.varianty[0].data.slevaProj); z.varianty[0].data.slevaProj.role = 'Administrátor';
test('A9 schválení + změna role zadavatele = ne', jz(z, ulozeno) === false);
z = schval(zak(), x => x.varianty[0].data.slevaProj); z.varianty[0].data.ock.zdvih = 13;
test('A10 schválení + jiná data varianty (přepočet ceníku) = ne', jz(z, ulozeno) === false);
z = schval(zak(), x => x.varianty[0].data.slevaProj); z.nazevAkce = 'Jiná akce';
test('A11 schválení + hlavička zakázky = ne', jz(z, ulozeno) === false);
z = schval(zak(), x => x.varianty[1].data.slevaProj);
test('A12 rozhodnutí v ZAMČENÉ variantě (odeslaná nabídka) = ne', jz(z, ulozeno) === false);
test('A13 nečitelný / chybějící vstup = ne', jz('{', ulozeno) === false && jz(ulozeno, '') === false && jz(null, ulozeno) === false);
z = zak(); z.varianty[0].data.slevaProj.schvalil = 'Admin';
const u14 = zak(); delete u14.varianty[0].data.slevaProj.schvalil;
test('A14 pole rozhodnutí bez změny stavu (chybějící × prázdné jméno) = jediná změna', jz(z, u14) === true);
z = zak(); z.varianty[1].zamek.prijato = '2026-12-16';
test('A15 razítko přijetí zámku (píše server) není změna', jz(z, ulozeno) === false);
/* #931 SCHV2: po uložení schválení zapíše protokol řádky za razítka ze serveru. */
const radek = (co, varianta, kde) => ({ id: 'p' + co, kdy: '2026-12-17T09:33:29.069Z', kdo: 'Admin', kde: kde || 'Sleva PROJ', co, po: 'x', varianta: varianta || 'v1' });
const ulP = zak(); ulP.protokol = [radek('procenta')]; S.schvalovaniSchval(ulP.varianty[0].data.slevaProj, 'Admin', '2026-12-17T09:30:17.000Z', 'Administrátor');
const ulPText = JSON.stringify(ulP);
z = JSON.parse(ulPText); z.protokol.push(radek('schvalilRole'), radek('schvalilEmail')); S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A17 #931 vrácení po uložení + řádky protokolu o razítkách = jediná změna', jz(z, ulPText) === true);
z = JSON.parse(ulPText); z.protokol.push(radek('schvalilEmail')); S.schvalovaniZamitni(z.varianty[0].data.slevaProj, 'Admin', null, 'ne');
test('A18 #931 zamítnutí po uložení + řádek protokolu = jediná změna', jz(z, ulPText) === true);
z = JSON.parse(ulPText); z.protokol.push(radek('zdvih', 'v1', 'Zadání šachty')); S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A19 #931 řádek protokolu o jiném poli = ne', jz(z, ulPText) === false);
z = JSON.parse(ulPText); z.protokol.push(radek('poznamka')); S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A23 #931 řádek protokolu slevy o jiném poli než rozhodnutí (poznámka) = ne', jz(z, ulPText) === false);
z = JSON.parse(ulPText); z.protokol.push(radek('schvalil', 'v2')); S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A20 #931 řádek protokolu v zamčené variantě = ne', jz(z, ulPText) === false);
z = JSON.parse(ulPText); z.protokol = [radek('schvalil')]; S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A21 #931 přepsaný (ne připojený) protokol = ne', jz(z, ulPText) === false);
z = JSON.parse(ulPText); z.protokol[0].po = 'přepsáno'; z.protokol.push(radek('schvalilEmail')); S.schvalovaniVrat(z.varianty[0].data.slevaProj);
test('A24 #931 přepsaný starší řádek + připojený řádek rozhodnutí = ne', jz(z, ulPText) === false);
z = JSON.parse(ulPText); z.protokol.push(radek('schvalilEmail'));
test('A22 #931 jen řádek protokolu bez rozhodnutí = ne (nic k uložení)', jz(z, ulPText) === false);
const vstup = zak(); const vstupText = JSON.stringify(vstup); jz(vstup, ulozeno);
test('A16 model vstupy nemění', JSON.stringify(vstup) === vstupText);

/* ---------- B) strážce v onlineUloz ---------- */
console.log('\n--- B) strážce zámku čtení ---');
const online = fs.readFileSync(path.join(__dirname, 'ui/online_ui.js'), 'utf8');
const ulozFn = online.slice(online.indexOf('function onlineUloz('), online.indexOf('\n}\n', online.indexOf('function onlineUloz(')));
test('B1 onlineJenSchvaleni existuje a volá model nad uloženou verzí',
  /function onlineJenSchvaleni\(\)\s*\{[^}]*schvalovaniJedinaZmena\(JSON\.stringify\(ZAK\), ONLINE_STAV\.posledni\)/.test(online));
test('B2 strážce v onlineUloz pouští rozhodnutí o slevě',
  /zamekCteniJe\(\) && !onlineJenZapisnik\(\) && !onlineJenProdej\(\) && !onlineJenDotisk\(\) && !onlineJenSchvaleni\(\)/.test(ulozFn));

/* ---------- C) schvRozhodni ---------- */
console.log('\n--- C) schvRozhodni ukládá hned ---');
const uiZdroj = fs.readFileSync(path.join(__dirname, 'ui/schvalovani_ui.js'), 'utf8');
function pripravit(o) {
  o = o || {};
  const log = [];
  const ctx = {
    console, JSON, Object, String, Promise, Math, Date, Array, Error,
    log,
    ZAK: o.zak || zak(),
    NAST: { slevy: S.SCHV_ROLE_VYCHOZI ? { stropy: {} } : {}, role: [] },
    ONLINE_STAV: Object.assign({ soubor: '2026-OVP-CN-0376.json', posledni: ulozeno, hlaska: '', ja: { email: 'spravce@priklad.cz', role: 'Administrátor' } }, o.online || {}),
    SCHV_DUVODY: {},
    render: () => log.push('render'),
    hlaska: t => { log.push('hlaska:' + t); return Promise.resolve(); },
    smiZobrazit: () => true,
    variantaUzamcena: v => !!(v && v.zamek && v.zamek.zamceno),
    zobrazeniRole: () => 'Administrátor',
    zakKanal: () => (o.kanal || 'online'),
    zamekCteniJe: () => o.cteni !== false,
    onlineUloz: () => { log.push('uloz'); return o.uloz ? o.uloz(ctx) : Promise.resolve(true); },
    ukolyNacti: () => { log.push('ukoly'); return Promise.resolve(true); },
    escJs: s => String(s), esc: s => String(s),
  };
  Object.keys(S).forEach(k => { ctx[k] = S[k]; });
  ctx.schvalovaniSmiRozhodnout = () => true;
  ctx.onlineJenSchvaleni = () => S.schvalovaniJedinaZmena(JSON.stringify(ctx.ZAK), ctx.ONLINE_STAV.posledni);
  vm.createContext(ctx);
  vm.runInContext(uiZdroj, ctx, { filename: 'schvalovani_ui.js' });
  vm.runInContext('globalThis.__CIZI = SCHV_CIZI;', ctx);
  ctx.__CIZI.stav = o.cizi || 'nic';
  ctx.schvNactiCizi = () => log.push('cizi');
  vm.runInContext('schvNactiCizi = globalThis.schvNactiCizi;', ctx);
  return ctx;
}
const slProj = c => c.ZAK.varianty[0].data.slevaProj;

(async () => {
  let c = pripravit({ cizi: 'hotovo' });
  let r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C1 schválení: hned onlineUloz', c.log.includes('uloz'), c.log);
  test('C2 schválení uloženo: okno „schváleno", výsledek true', slProj(c).stav === 'schváleno' && r === true, [slProj(c), r]);
  test('C3 po uložení obnova Úkolů i přehledu napříč zakázkami', c.log.includes('ukoly') && c.log.includes('cizi'), c.log);
  test('C4 po uložení žádná hláška', !c.log.some(x => /^hlaska:/.test(x)), c.log);

  c = pripravit();
  r = await c.schvRozhodni('v1', 'zamitnout', 'proj');
  test('C5 zamítnutí: hned onlineUloz, stav zamítnuto', c.log.includes('uloz') && slProj(c).stav === 'zamítnuto' && r === true, [c.log, slProj(c)]);

  c = pripravit({ uloz: (ctx) => { ctx.ONLINE_STAV.hlaska = 'Zakázku nelze uložit: stejné číslo nabídky…'; return Promise.resolve(false); } });
  const pred = JSON.stringify(slProj(c));
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C6 zápis selhal: rozhodnutí se v okně vrátí', JSON.stringify(slProj(c)) === pred && r === false, slProj(c));
  test('C7 zápis selhal: hláška „NEULOŽILO" s důvodem ze serveru',
    c.log.some(x => /^hlaska:.*NEULOŽILO.*stejné číslo nabídky/s.test(x)) && !c.log.includes('ukoly'), c.log);

  c = pripravit({ uloz: () => Promise.reject(new Error('Failed to fetch')) });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C8 výpadek sítě: vrácení a hláška', slProj(c).stav === 'čeká na schválení' && c.log.some(x => /NEULOŽILO.*Failed to fetch/s.test(x)), c.log);

  c = pripravit({ online: { soubor: '' } });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C9 okno bez uloženého záznamu (jen ke čtení): neukládá se, vrátí se, hláška',
    !c.log.includes('uloz') && slProj(c).stav === 'čeká na schválení' && c.log.some(x => /NEULOŽILO.*není spojená/s.test(x)), c.log);

  const jina = zak(); jina.varianty[0].data.ock.zdvih = 99;
  c = pripravit({ zak: jina });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C10 jiná změna nad zakázkou jen ke čtení: neukládá se, vrátí se, hláška',
    !c.log.includes('uloz') && slProj(c).stav === 'čeká na schválení' && c.log.some(x => /NEULOŽILO.*jen ke čtení/s.test(x)), c.log);

  c = pripravit({ cteni: false, zak: jina });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C11 odemčená zakázka s jinou změnou: uloží se (běžné uložení)', c.log.includes('uloz') && slProj(c).stav === 'schváleno', c.log);

  c = pripravit({ kanal: 'slozka' });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C12 složka / offline: bez online uložení, rozhodnutí v okně zůstane', !c.log.includes('uloz') && slProj(c).stav === 'schváleno' && r === null, c.log);

  c = pripravit({ cteni: false, online: { soubor: '' } });
  r = await c.schvRozhodni('v1', 'schvalit', 'proj');
  test('C13 vlastní neuložená zakázka: nechá se autosave, nic se nevrací', !c.log.includes('uloz') && slProj(c).stav === 'schváleno' && r === null, c.log);

  c = pripravit();
  r = await c.schvRozhodni('v2', 'schvalit', 'proj');
  test('C14 zamčená varianta: beze změny, bez uložení', !c.log.includes('uloz') && c.ZAK.varianty[1].data.slevaProj.stav === 'čeká na schválení', c.log);

  console.log(`\n${ok} OK, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
})();
