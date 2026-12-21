/* ============================================================
 * #939 K84-N1 — zkratka studie SP i v krycím listu PROJ (pole
 * „Činnosti mimo nabídku" → Pipedrive mimoNabidku, ceny sekcí)
 * a v názvu řádku objednávky PROJ.
 *
 * Kalkulace dál nesou název výchozí sekce „ST – STUDIE" (zlaté sady
 * VS/VZ, #935) — výstupy ho mají ukázat jako „SP – STUDIE".
 * Pojistka: před opravou selžou testy 1, 2 a 4 (ověřeno stash).
 * ============================================================ */
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js'); nacti('./preklad.js'); nacti('./docxgen.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
const EP = nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./techspec.js'); nacti('./sleva.js'); nacti('./zaokrouhleni.js'); nacti('./firma.js');
nacti('./plan_plateb.js'); nacti('./podminky.js'); nacti('./lhuty_proj.js');
nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
nacti('./zamek.js'); nacti('./vice_zakazniku.js'); nacti('./kryci.js');
const kp = nacti('./kryci_proj.js'); nacti('./nazvy_souboru.js');
const O = nacti('./objednavka_proj.js');
global.NAST = { firma: global.firmaDefault() };

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); } };
const kopie = o => JSON.parse(JSON.stringify(o));

const studie = EP.DEFAULT_ZADANI_PROJ.sekce.find(s => s.key === 'studie');
test('předpoklad: výchozí sekce studie se v kalkulaci jmenuje „ST – STUDIE"', studie && /^ST – /.test(studie.nazev), studie && studie.nazev);

/* Zakázka se studií NEoceněnou → studie patří do „Činnosti mimo nabídku" */
const zak = zk.novaZakazka();
zak.cislo = '2026 - OVP - CN - 0939'; zak.nazevAkce = 'TEST akce 939'; zak.adresa = 'Zkušební 1, Praha';
zak.objednatel = 'TEST zákazník s.r.o.'; zak.ico = '00000001';
const v = zak.varianty[0];
v.data.proj.cenik = kopie(ZC.zkusebniCenikProj());
const z = kopie(EP.DEFAULT_ZADANI_PROJ);
z.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = ['zamereni', 'dpz'].indexOf(s.key) < 0; }));
v.data.proj.zadani = z;
const c = kp.kryciProjCtx(zak, v);
test('1) „Činnosti mimo nabídku" nesou SP, ne ST', /SP – STUDIE/.test(c.neocenene) && !/ST – STUDIE/.test(c.neocenene), c.neocenene);
test('2) název sekce studie v krycím listu je SP', c.sekce.studie && c.sekce.studie.nazev === 'SP – STUDIE', c.sekce.studie);
test('3) ostatní sekce beze změny', c.sekce.zamereni && c.sekce.zamereni.nazev === z.sekce.find(s => s.key === 'zamereni').nazev, c.sekce.zamereni);
const pole = [].concat(...kp.KRYCI_PROJ_SEKCE.map(s => s.pole)).find(p => p.id === 'mimoNabidku');
test('3b) prefill pole mimoNabidku (→ Pipedrive) nese SP', pole && /SP – STUDIE/.test(pole.prefill(c)) && !/ST – /.test(pole.prefill(c)), pole && pole.prefill(c));

/* Objednávka: studie oceněná */
const zak2 = zk.novaZakazka();
zak2.cislo = '2026 - OVP - CN - 0940'; zak2.nazevAkce = 'TEST akce 940'; zak2.adresa = 'Zkušební 1, Praha';
zak2.objednatel = 'TEST zákazník s.r.o.'; zak2.adresaObjednatele = 'Vzorová 2, 100 00 Praha'; zak2.ico = '00000001';
const v2 = zak2.varianty[0];
v2.data.proj.cenik = kopie(ZC.zkusebniCenikProj());
const z2 = kopie(EP.DEFAULT_ZADANI_PROJ);
z2.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = ['zamereni', 'studie'].indexOf(s.key) < 0; }));
v2.data.proj.zadani = z2;
kryciProjZmrazPodminky(zak2, v2); kryciProjZmrazPlan(zak2, v2);
zamkniVariantu(v2, { kdy: '2026-12-21T08:00:00Z', typ: 'nabidkaProjTisk', vysledek: { proj: EP.vypocetProj(z2, v2.data.proj.cenik) } });
const o = O.objednavkaProjData(zak2, v2, { dnes: new Date(2026, 11, 21) });
const rs = (o.radky || []).find(x => x.sekce === 'studie');
test('4) objednávka: název řádku studie je SP', rs && rs.nazev === 'SP – STUDIE' && rs.nazevTisk === 'SP – STUDIE', o.chyba || rs);
const rz = (o.radky || []).find(x => x.sekce === 'zamereni');
test('5) objednávka: ostatní řádky beze změny', rz && rz.nazev === z2.sekce.find(s => s.key === 'zamereni').nazev, rz);

console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
