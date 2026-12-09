/* #887 — posouvání v seznamu okna „Zakázky online" (J. V. 9. 12. 2026:
 * „potřeboval bych mít možnost scrolovat v nabídkách").
 *
 * Seznam se roloval uvnitř rámečku s max-height 58vh, ale nebylo to poznat:
 * posuvník se ukázal jen nad tabulkou, hlavička sloupců odjela s prvním
 * řádkem a celé okno přetékalo dolů, takže kolečko mimo tabulku hýbalo
 * stránkou pod oknem. Harness hlídá chování, ne pixely:
 *   – okno se vejde na obrazovku (nepřetéká ani na 1280 × 720),
 *   – seznam má vlastní, vždy viditelný svislý posuvník a kolečko ho posune,
 *   – hlavička sloupců zůstane po posunutí nahoře,
 *   – na seznam jde kliknout a rolovat klávesnicí (tabindex),
 *   – při málo řádcích je okno nízké (rámeček neroste naprázdno).
 * Data jsou smyšlená (80 řádků rejstříku), žádný server se nevolá.
 *
 * Spuštění:  node overit_887_zakazky_online_posun.mjs  (nad dist/kalkulacka.html)
 */
import { chromium } from 'playwright';
import path from 'path';
const soubor = 'file://' + path.resolve(process.env.KNG_DIST || 'dist/kalkulacka.html');
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d ? '  → ' + d : '')); } };

const b = await chromium.launch();
const chyby = [];

async function otevri(s, pocet) {
  await s.evaluate((n) => {
    const r = [];
    for (let i = 0; i < n; i++) r.push({ soubor: 'TEST-887-' + i + '.json', cislo: 'TEST - 2026 - OPR - CN - ' + (9000 + i),
      nazevAkce: 'Zkušební akce ' + i, adresa: 'Zkušební ' + i + ', Praha', objednatel: 'TEST Zákazník ' + i + ' s.r.o.',
      datum: '2026-12-0' + (1 + i % 9), variant: 1, upraveno: '2026-12-09T10:00:00Z' });
    ONLINE_STAV.rejstrik = r; ONLINE_STAV.hledat = '';
    renderOnlinePanel();
    document.getElementById('online-overlay').style.display = 'flex';
  }, pocet);
  await s.waitForTimeout(150);
}

const zmer = (s) => s.evaluate(() => {
  const o = document.getElementById('online-overlay');
  const ts = document.querySelector('#online-panel .tab-scroll');
  const th = ts && ts.querySelector('tr:first-child th');
  const cs = ts && getComputedStyle(ts);
  return { ovH: o.clientHeight, ovSH: o.scrollHeight, h: ts && ts.clientHeight, sh: ts && ts.scrollHeight,
    ovY: cs && cs.overflowY, tab: ts && ts.getAttribute('tabindex'),
    thTop: th ? Math.round(th.getBoundingClientRect().top - ts.getBoundingClientRect().top) : null,
    radku: ts ? ts.querySelectorAll('tr').length - 1 : 0 };
});

for (const [w, h] of [[1280, 720], [1920, 1080], [1366, 600]]) {
  const s = await b.newPage({ viewport: { width: w, height: h } });
  s.on('pageerror', (e) => chyby.push(String(e)));
  await s.goto(soubor); await s.waitForTimeout(400);
  await otevri(s, 80);
  const m = await zmer(s);
  zkus(`${w}×${h}: seznam vykreslil 80 řádků`, m.radku === 80, String(m.radku));
  zkus(`${w}×${h}: okno Zakázky online se vejde na obrazovku (nepřetéká)`, m.ovSH <= m.ovH + 1, JSON.stringify(m));
  zkus(`${w}×${h}: seznam má vlastní posuvník (obsah delší než rámeček)`, m.sh > m.h + 50 && m.h >= 200, JSON.stringify(m));
  zkus(`${w}×${h}: svislý posuvník je vidět vždy (overflow-y: scroll)`, m.ovY === 'scroll', m.ovY);
  zkus(`${w}×${h}: na seznam jde kliknout a rolovat klávesnicí (tabindex)`, m.tab === '0', String(m.tab));
  const box = await s.locator('#online-panel .tab-scroll').boundingBox();
  await s.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await s.mouse.wheel(0, 700); await s.waitForTimeout(300);
  const po = await s.evaluate(() => document.querySelector('#online-panel .tab-scroll').scrollTop);
  zkus(`${w}×${h}: kolečko myši seznam posune`, po > 300, String(po));
  const m2 = await zmer(s);
  zkus(`${w}×${h}: hlavička sloupců po posunutí zůstane nahoře`, m2.thTop !== null && Math.abs(m2.thTop) <= 2, String(m2.thTop));
  await s.close();
}

/* Málo řádků: rámeček neroste naprázdno (max-height, ne height). */
{
  const s = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  s.on('pageerror', (e) => chyby.push(String(e)));
  await s.goto(soubor); await s.waitForTimeout(400);
  await otevri(s, 3);
  const m = await zmer(s);
  zkus('3 řádky: rámeček je nízký, bez prázdného místa', m.h < 250 && m.sh <= m.h + 1, JSON.stringify(m));
  await s.close();
}

zkus('žádná chyba JavaScriptu', chyby.length === 0, chyby.slice(0, 2).join(' | '));
await b.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
