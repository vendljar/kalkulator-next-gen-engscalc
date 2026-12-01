/* MD2 (#839, nález dávky PD3 30. 11. 2026) — historie prodeje (prodServer,
 * záznam prodejHistorie, pole `cislo`) u zakázky jen PROJ zapisovala předlohu
 * čísla OCK (ZAK.cislo, „2026 - OPR - CN - “) místo čísla PROJ. Sjednoceno se
 * zámkem PROJ (#772, K58-N1: zamekCisloPapir) a poznámkou dealu PROJ (#779):
 *   1. prodej varianty se zámkem PROJ → číslo PROJ (i s příponou varianty);
 *   2. odemčení prodeje (zámek PROJ) → číslo PROJ;
 *   3. kombinovaná zakázka s číslem OCK (zámek PROJ i OCK) → beze změny;
 *   4. zakázka OCK → číslo OCK beze změny;
 *   5. stará historie s předlohou se nepřepisuje.
 * Pojistka: na aa847d7 (před MD2) 5 OK / 5 FAIL; po opravě 10 / 0.
 * Smyšlené údaje. Spuštění: node src/test_md2_prod_cislo_proj.js */
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
['./format.js', './preklad.js', './cenik.js', './engine.js'].forEach(f => { try { nacti(f); } catch (e) {} });
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
['./techspec.js', './sleva.js', './zaokrouhleni.js', './podminky.js', './firma.js', './zakazka.js', './zamek.js', './kryci.js', './kryci_proj.js', './vice_zakazniku.js']
  .forEach(f => { try { nacti(f); } catch (e) { /* v Node nemusí jít */ } });
const O = nacti('./objednane.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 400)); }
};
const kopie = x => JSON.parse(JSON.stringify(x));
const TED = { ted: '2026-11-30T10:00:00Z', kdy: '2026-11-30T10:00:00Z' };
const VED = { email: 'vedouci@priklad.cz', role: 'Vedoucí' };

/* Kalkulace PROJ z webhooku: OCK jen předloha, PROJ CN-437; zámek nabídky PROJ. */
const zakazka = (typ, cisloOck) => {
  const z = novaZakazka();
  if (cisloOck) z.cislo = cisloOck;
  z.projHlavicka.cislo = 'CN-437';
  zamkniVariantu(z.varianty[0], { typ, kdy: '2026-11-27T10:00:00.000Z', kdo: 'Test' });
  return z;
};
const prodej = (z, i) => { const a = kopie(z); a.varianty[i || 0].prodano = { datum: '2026-11-28' }; return a; };
const posledni = z => (z.prodejHistorie || [])[(z.prodejHistorie || []).length - 1] || {};

console.log('— 1. prodej u zakázky jen PROJ —');
for (const typ of ['nabidkaProj', 'nabidkaProjTisk']) {
  const z = zakazka(typ), a = prodej(z);
  const e = O.prodServer(z, a, VED, TED);
  test('zámek ' + typ + ': prodServer projde', e === null, e);
  test('zámek ' + typ + ': historie „prodano“ nese číslo PROJ CN-437', posledni(a).akce === 'prodano' && posledni(a).cislo === 'CN-437', posledni(a));
}
{
  const z = zakazka('nabidkaProj');
  z.varianty.push(Object.assign(kopie(z.varianty[0]), { id: 'v2', nazev: 'B', pripona: 2 }));
  const a = prodej(z, 1);
  O.prodServer(z, a, VED, TED);
  test('druhá varianta → číslo PROJ s příponou varianty (jako zámek, zamekCisloPapir)',
    posledni(a).cislo === zamekCisloPapir(a, a.varianty[1], 'nabidkaProj') && /^CN-437\.\d$/.test(posledni(a).cislo), posledni(a));
}

console.log('— 2. odemčení prodeje u zakázky jen PROJ —');
{
  const z = zakazka('nabidkaProj'), s = prodej(z);
  O.prodServer(z, s, VED, TED);
  const a = kopie(s); delete a.varianty[0].prodano;
  a.prodejOdemknout = { varianta: a.varianty[0].id, duvod: 'Zákazník odstoupil od objednávky' };
  const e = O.prodServer(s, a, VED, TED);
  test('odemčení → historie „odemceno“ nese číslo PROJ', e === null && posledni(a).akce === 'odemceno' && posledni(a).cislo === 'CN-437', [e, posledni(a)]);
}

console.log('— 3.–4. beze změny —');
{
  const z = zakazka('nabidkaProj', '2026 - OPR - CN - 0496'), a = prodej(z);
  O.prodServer(z, a, VED, TED);
  test('kombinovaná s číslem OCK, zámek PROJ → číslo OCK (beze změny)', posledni(a).cislo === variantaCislo(a, a.varianty[0]), posledni(a));
  const k = zakazka('nabidkaTisk', '2026 - OPR - CN - 0497'), b = prodej(k);
  O.prodServer(k, b, VED, TED);
  test('zakázka OCK (zámek nabídky OCK) → číslo OCK (beze změny)', posledni(b).cislo === variantaCislo(b, b.varianty[0]), posledni(b));
  const m = zakazka('nabidkaTisk'), c = prodej(m);
  O.prodServer(m, c, VED, TED);
  test('zámek nabídky OCK bez čísla OCK → číslo podle OCK (typ zámku rozhoduje, ne číslo PROJ)',
    posledni(c).cislo === variantaCislo(c, c.varianty[0]) && posledni(c).cislo !== 'CN-437', posledni(c));
}

console.log('— 5. stará data se nepřepisují —');
{
  const z = zakazka('nabidkaProj');
  const stary = { akce: 'prodano', varianta: 'vX', cislo: '2026 - OPR - CN - ', datum: '2026-11-20', duvod: '', kdo: 'a@priklad.cz', kdy: '2026-11-20T10:00:00.000Z' };
  z.prodejHistorie = [stary];
  const a = prodej(z);
  O.prodServer(z, a, VED, TED);
  test('starý záznam s předlohou zůstane, nový nese CN-437',
    a.prodejHistorie.length === 2 && a.prodejHistorie[0].cislo === stary.cislo && a.prodejHistorie[1].cislo === 'CN-437', a.prodejHistorie);
}

console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
