/* #929 UIX5 — křížek vlevo na informačních lištách (J. V. 17. 12. 2026:
 * „přidej na levou stranu informativních lišt křížek k jejich zavírání —
 * někdy nepotřebuji žádnou volbu a chci je prostě jen zhasnout").
 *
 * SKUTEČNÝ klient (dist/kalkulacka.html), nic se neukládá, data smyšlená (TEST-…).
 * Ověřuje:
 *   A oranžová lišta odeslané nabídky i modrá „odemknout" mají křížek vlevo (první prvek);
 *   B křížek zavře jen svou lištu; zakázka (JSON) ani zámek se nezmění;
 *   C zavřená lišta zůstane zavřená po překreslení a přepnutí záložky;
 *   D jiná varianta / nový tisk / jiná zakázka = lišta se ukáže znovu;
 *   E žlutá lišta rozpracované zakázky a lišta stáří sestavení mají křížek a zavřou se;
 *   F varovné lišty (zápis selhal, ukázková data) křížek nemají.
 *
 * Pojistka: nad dist z origin/test (5e150d6, před #929) 12 OK / 9 FAIL
 * (A3, A4, B1, B5, C1, E1–E4 — křížek neexistuje); po úpravě 21 / 0.
 * Spuštění:  node overit_929_krizek_listy.mjs   (nad dist/kalkulacka.html)
 * Snímek pro J. V.:  KNG_SNIMEK=<adresář> node overit_929_krizek_listy.mjs
 */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
const soubor = 'file://' + path.resolve(process.env.KNG_DIST || 'dist/kalkulacka.html');
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d ? '  → ' + d : '')); } };

const b = await chromium.launch();
const chyby = [];
const s = await b.newPage({ viewport: { width: 1660, height: 520 }, deviceScaleFactor: process.env.KNG_SNIMEK ? 2 : 1 });
s.on('pageerror', (e) => chyby.push(String(e)));
await s.goto(soubor); await s.waitForTimeout(400);

/* Zamčená zakázka TEST s modrou lištou (správce smí odemknout). */
async function zamcena(cislo) {
  await s.evaluate((c) => {
    ONLINE_STAV.ja = { email: 'spravce@priklad.cz', role: 'Administrátor', jmeno: 'Zkušební Správce' };
    NAST.jeAdmin = true;
    ZAK = novaZakazka(); ZAK.cislo = c; syncVarianta();
    const v = aktivniVarianta(ZAK);
    zamkniVariantu(v, { cislo: variantaCislo(ZAK, v), typ: 'nabidka', kdo: 'harness', kdy: '2026-12-17T08:00:00Z' });
    render();
  }, cislo);
  await s.waitForTimeout(150);
}
/* Klik jen na existující prvek — nad starým sestavením (bez křížku) kontrola selže, harness nespadne. */
const klik = async (sel) => { if (await s.locator(sel).count()) await s.locator(sel).first().click(); };
const pocet = (sel) => s.locator(sel).count();
const viditelnaOranzova = () => pocet('#zamekLista .zamek-lista:not(.zamek-cteni):not(.zamek-odeslpd)');
const viditelnaModra = () => pocet('#zamekLista .zamek-odemknout');

await zamcena('TEST - 2026 - OVP - CN - 9291');
zkus('A1 oranžová lišta odeslané nabídky je vidět', await viditelnaOranzova() === 1);
zkus('A2 modrá lišta „odemknout" je vidět', await viditelnaModra() === 1);
const prvni = await s.evaluate(() => [...document.querySelectorAll('#zamekLista .zamek-lista')]
  .map((e) => e.firstElementChild && e.firstElementChild.classList.contains('lista-krizek')));
zkus('A3 obě lišty mají křížek jako první prvek (vlevo)', prvni.length === 2 && prvni.every(Boolean), JSON.stringify(prvni));
const x = await s.evaluate(() => { const k = document.querySelector('#zamekLista .lista-krizek'); if (!k) return { k: 999, l: 0, t: '' }; const r = k.getBoundingClientRect();
  const l = k.parentElement.getBoundingClientRect(); return { k: r.left, l: l.left, t: k.textContent.trim() }; });
zkus('A4 křížek stojí u levého okraje lišty a je to ✕', x.t === '✕' && x.k - x.l < 40, JSON.stringify(x));

if (process.env.KNG_SNIMEK) await s.screenshot({ path: path.join(process.env.KNG_SNIMEK, 'UIX5_929_A_listy_s_krizkem.png'), clip: { x: 0, y: 0, width: 1660, height: 250 } });

const pred = await s.evaluate(() => JSON.stringify(ZAK));
await klik('#zamekLista .zamek-lista:not(.zamek-cteni) .lista-krizek');
await s.waitForTimeout(100);
zkus('B1 klik na křížek zavřel oranžovou lištu', await viditelnaOranzova() === 0);
zkus('B2 modrá lišta zůstala', await viditelnaModra() === 1);
zkus('B3 zakázka se nezměnila (JSON shodný)', await s.evaluate((p) => JSON.stringify(ZAK) === p, pred));
zkus('B4 varianta je dál zamčená', await s.evaluate(() => !!aktivniVarianta(ZAK).zamek));
if (process.env.KNG_SNIMEK) await s.screenshot({ path: path.join(process.env.KNG_SNIMEK, 'UIX5_929_B_oranzova_zavrena.png'), clip: { x: 0, y: 0, width: 1660, height: 250 } });

await klik('#zamekLista .zamek-odemknout .lista-krizek');
await s.waitForTimeout(100);
zkus('B5 křížek zavřel i modrou lištu, varianta dál zamčená', await viditelnaModra() === 0 && await s.evaluate(() => !!aktivniVarianta(ZAK).zamek));

await s.evaluate(() => { render(); prepniTab('detail'); prepniTab('kalk'); });
await s.waitForTimeout(100);
zkus('C1 po překreslení a přepnutí záložky zůstávají zavřené', await viditelnaOranzova() === 0 && await viditelnaModra() === 0);

/* D: jiná varianta (zamčená) — její lišta je vidět. */
await s.evaluate(() => {
  const v2 = novaVarianta('Varianta 2');
  if (v2) { ZAK.varianty.push(v2); ZAK.aktivni = v2.id; syncVarianta();
    zamkniVariantu(v2, { cislo: variantaCislo(ZAK, v2), typ: 'nabidka', kdo: 'harness', kdy: '2026-12-17T08:30:00Z' }); }
  render();
}).catch(() => {});
const maV2 = await s.evaluate(() => ZAK.varianty.length > 1);
if (maV2) zkus('D1 jiná varianta: lišta se ukáže', await viditelnaOranzova() === 1);
/* D2: nový tisk téže varianty (víc výtisků) — lišta znovu. */
await zamcena('TEST - 2026 - OVP - CN - 9292');
await klik('#zamekLista .zamek-lista:not(.zamek-cteni) .lista-krizek');
await s.waitForTimeout(80);
await s.evaluate(() => { const v = aktivniVarianta(ZAK);
  zamkniVariantu(v, { cislo: variantaCislo(ZAK, v), typ: 'nabidka', kdo: 'harness', kdy: '2026-12-17T09:00:00Z' }); render(); });
await s.waitForTimeout(80);
zkus('D2 nový tisk téže varianty: lišta se ukáže znovu', await viditelnaOranzova() === 1,
  await s.evaluate(() => JSON.stringify((aktivniVarianta(ZAK).zamek || {}).tisky || null)));
/* D3: jiná zakázka. */
await klik('#zamekLista .zamek-lista:not(.zamek-cteni) .lista-krizek');
await s.waitForTimeout(80);
await zamcena('TEST - 2026 - OVP - CN - 9293');
zkus('D3 jiná zakázka: oranžová i modrá lišta jsou znovu vidět', await viditelnaOranzova() === 1 && await viditelnaModra() === 1);

/* E: lišta stáří sestavení a žlutá lišta rozpracované zakázky. */
await s.evaluate(() => {
  BUILD_LISTA_SKRYTA = false;
  globalThis.buildStari = () => ({ stupen: 'stare', dni: 40 });
  globalThis.buildStariText = () => 'Sestavení je staré 40 dní (zkouška #929).';
  renderBuildLista();
});
zkus('E1 lišta stáří sestavení má křížek vlevo', await s.evaluate(() => {
  const l = document.querySelector('#buildLista .build-lista'); return !!l && l.firstElementChild.classList.contains('lista-krizek'); }));
await klik('#buildLista .lista-krizek');
zkus('E2 křížek ji zavřel', await pocet('#buildLista .build-lista') === 0);

await s.evaluate(() => {
  ZAK = novaZakazka(); ZAK.cislo = 'TEST - 2026 - OPR - CN - 9294'; syncVarianta();
  globalThis.listaZakazkyStav = () => ({ lista: 'rozpracovana', co: 'TEST - 2026 - OPR - CN - 9294', kdy: '2026-12-17T09:10:00Z', pokracovat: true, zahodit: true });
  renderListaZakazky();
});
zkus('E3 žlutá lišta rozpracované zakázky je vidět a má křížek vlevo', await s.evaluate(() => {
  const l = document.getElementById('obnovaLista'); return l.classList.contains('zobraz') && l.firstElementChild && l.firstElementChild.classList.contains('lista-krizek'); }));
await klik('#obnovaLista .lista-krizek');
await s.waitForTimeout(80);
zkus('E4 křížek žlutou lištu zavřel', await s.evaluate(() => !document.getElementById('obnovaLista').classList.contains('zobraz')));
await s.evaluate(() => { globalThis.listaZakazkyStav = () => ({ lista: 'rozpracovana', co: 'TEST - 2026 - OPR - CN - 9294', kdy: '2026-12-17T09:20:00Z', pokracovat: true }); renderListaZakazky(); });
zkus('E5 novější záloha: žlutá lišta se ukáže znovu', await s.evaluate(() => document.getElementById('obnovaLista').classList.contains('zobraz')));

/* F: varovné lišty křížek nemají (záměrně) — kontrola zdroje sestavení
 * (jejich stav se v harnessu nevyvolá bez složky / chyby zápisu). */
const html = fs.readFileSync(path.resolve(process.env.KNG_DIST || 'dist/kalkulacka.html'), 'utf8');
const telo = (jm) => { const i = html.indexOf('function ' + jm + '('); if (i < 0) return null; const j = html.indexOf('\nfunction ', i + 10); return html.slice(i, j); };
const fUk = telo('ukazkoveLista'), fZap = telo('zapisLista');
zkus('F1 lišta ukázkových dat křížek nemá', fUk !== null && fUk.includes('ukazkove-lista') && !fUk.includes('lista-krizek'));
zkus('F2 lišta selhaného zápisu křížek nemá', fZap !== null && fZap.includes('zapis-lista') && !fZap.includes('lista-krizek'));

zkus('bez chyb na stránce', chyby.length === 0, chyby.join(' | '));
await b.close();
console.log(`\n${ok} OK, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
