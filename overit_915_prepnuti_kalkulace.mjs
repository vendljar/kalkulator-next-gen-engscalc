/* #915 ZL3 — po načtení zakázky z okna „Zakázky online" přepnout na její
 * kalkulaci (J. V. 16. 12. 2026; karta „Načíst + Pokračovat mimo zakázku").
 *
 * SKUTEČNÝ klient (dist/kalkulacka.html), server nahrazený v okně: onlineApi
 * vrací smyšlenou zakázku (OPR nebo OVP), nic se neukládá. Případy:
 *   A Zákazníci → okno Zakázky online → Otevřít OVP → Kalkulace PROJ;
 *   B Zákazníci → okno → Otevřít OPR → Kalkulace OCK;
 *   C Krycí list OCK → okno → Otevřít OVP → Kalkulace PROJ;
 *   D Přehled cenových nabídek, klik na řádek (okno zavřené) → záložka zůstává;
 *   D2 Přehled, tlačítko Otevřít → kalkulace zakázky (J. V. 21. 12.);
 *   E onlineOtevri bez okna (návrat k poslední, Pipedrive) → záložka zůstává;
 *   F Pokračovat v rozpracované zakázce ze Zákazníků → kalkulace zakázky,
 *     z krycího listu → zůstává.
 * Data jsou smyšlená (TEST-…), žádný skutečný server se nevolá.
 *
 * Pojistka: nad dist z c467fa5d (integrace před #915) 8 OK / 5 FAIL (A, B, C,
 * F1 zůstanou na původní záložce); po úpravě (f0864c0e) 13 / 0.
 * D2 (21. 12.): nad dist z 4ad95b8e (v17.12.8) 14 / 2 FAIL, po úpravě 16 / 0.
 * Spuštění:  node overit_915_prepnuti_kalkulace.mjs  (nad dist/kalkulacka.html)
 */
import { chromium } from 'playwright';
import path from 'path';
const soubor = 'file://' + path.resolve(process.env.KNG_DIST || 'dist/kalkulacka.html');
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d ? '  → ' + d : '')); } };

const b = await chromium.launch();
const chyby = [];

async function stranka() {
  const s = await b.newPage({ viewport: { width: 1600, height: 900 } });
  s.on('pageerror', (e) => chyby.push(String(e)));
  await s.goto(soubor); await s.waitForTimeout(400);
  await s.evaluate(() => {
    const zak = (cislo) => { const z = novaZakazka(); z.cislo = cislo; return z; };
    window.__ZAKAZKY = {
      'TEST-915-OPR.json': zak('TEST - 2026 - OPR - CN - 9151'),
      'TEST-915-OVP.json': zak('TEST - 2026 - OVP - CN - 9152'),
    };
    ONLINE_STAV.ja = { email: 'obchodnik@priklad.cz', role: 'Obchodník', jmeno: 'Zkušební Obchodník' };
    ONLINE_STAV.rejstrik = Object.keys(window.__ZAKAZKY).map((soubor) => ({ soubor, cislo: window.__ZAKAZKY[soubor].cislo,
      nazevAkce: 'Zkušební akce', adresa: 'Zkušební 1, Praha', objednatel: 'TEST Zákazník s.r.o.', datum: '2026-12-16', variant: 1,
      upraveno: '2026-12-16T10:00:00Z' }));
    window.onlineApi = async (url) => {
      const m = /soubor=([^&]+)/.exec(url);
      if (m && /^\/api\/zakazky\?/.test(url)) return { zakazka: JSON.parse(JSON.stringify(window.__ZAKAZKY[decodeURIComponent(m[1])])) };
      return { ok: false };
    };
    window.onlineNactiRejstrik = async () => {};
    window.pdStavObnovUI = () => Promise.resolve(false);
  });
  return s;
}
const tab = (s) => s.evaluate(() => TAB);
const viditelna = (s) => s.evaluate(() => [...document.querySelectorAll('[id^="page-"]')].filter((e) => e.style.display !== 'none').map((e) => e.id));

async function zOkna(s, odkud, souborZak) {
  await s.evaluate((t) => prepniTab(t), odkud);
  await s.evaluate(() => otevriOnline());
  await s.waitForTimeout(150);
  await s.locator(`#online-panel tr.radek-klik:has-text("${souborZak.includes('OVP') ? '9152' : '9151'}") button:has-text("Otevřít")`).click();
  await s.waitForTimeout(400);
}

{
  const s = await stranka();
  await zOkna(s, 'zakaznici', 'TEST-915-OVP.json');
  zkus('A Zákazníci → okno → OVP: Kalkulace PROJ', await tab(s) === 'proj', await tab(s));
  zkus('A vidět je jen stránka Kalkulace PROJ', JSON.stringify(await viditelna(s)) === '["page-proj"]', JSON.stringify(await viditelna(s)));
  zkus('A okno Zakázky online se zavřelo', await s.evaluate(() => document.getElementById('online-overlay').style.display) === 'none');
  zkus('A zakázka otevřená', await s.evaluate(() => ONLINE_STAV.soubor) === 'TEST-915-OVP.json');
  await zOkna(s, 'zakaznici', 'TEST-915-OPR.json');
  zkus('B Zákazníci → okno → OPR: Kalkulace OCK', await tab(s) === 'kalk', await tab(s));
  await zOkna(s, 'kryci', 'TEST-915-OVP.json');
  zkus('C Krycí list OCK → okno → OVP: Kalkulace PROJ', await tab(s) === 'proj', await tab(s));
  await s.close();
}
{
  const s = await stranka();
  await s.evaluate(() => prepniTab('zakazka'));
  await s.evaluate(() => prehledRadekOtevri({ target: { tagName: 'TD' } }, 'TEST-915-OVP.json'));
  await s.waitForTimeout(400);
  zkus('D Přehled: klik na řádek otevře zakázku', await s.evaluate(() => ONLINE_STAV.soubor) === 'TEST-915-OVP.json');
  zkus('D Přehled: záložka zůstává (detail se ukazuje níž)', await tab(s) === 'zakazka', await tab(s));
  /* J. V. 21. 12.: tlačítko Otevřít v seznamu Přehledu přepne na kalkulaci. */
  await s.evaluate(() => { ONLINE_STAV.hledat = ''; prepniTab('zakazka'); render(); if (typeof renderPrehledHledaniTelo === 'function') renderPrehledHledaniTelo(); });
  await s.waitForTimeout(200);
  const tlP = s.locator('#page-zakazka tr.radek-klik:has-text("9151") button:has-text("Otevřít")');
  zkus('D2 Přehled: řádek zakázky OPR s tlačítkem Otevřít je vidět', await tlP.count() > 0, String(await tlP.count()));
  if (await tlP.count()) { await tlP.first().click(); await s.waitForTimeout(400); }
  zkus('D2 Přehled: tlačítko Otevřít → Kalkulace OCK', await tab(s) === 'kalk', await tab(s));
  await s.evaluate(() => { prepniTab('zakazka'); render(); if (typeof renderPrehledHledaniTelo === 'function') renderPrehledHledaniTelo(); });
  await s.waitForTimeout(200);
  const tlP2 = s.locator('#page-zakazka tr.radek-klik:has-text("9152") button:has-text("Otevřít")');
  if (await tlP2.count()) { await tlP2.first().click(); await s.waitForTimeout(400); }
  zkus('D2 Přehled: tlačítko Otevřít u OVP → Kalkulace PROJ', await tab(s) === 'proj', await tab(s));
  await s.evaluate(() => prepniTab('schvalovani'));
  const sch = await tab(s);
  await s.evaluate(() => onlineOtevri('TEST-915-OPR.json'));
  await s.waitForTimeout(300);
  zkus('E onlineOtevri bez okna (návrat k poslední, Pipedrive): záložka zůstává', await tab(s) === sch, `${sch} → ${await tab(s)}`);
  await s.close();
}
{
  const s = await stranka();
  await zOkna(s, 'zakaznici', 'TEST-915-OVP.json');
  /* Zakázka je po otevření jen ke čtení → lišta nabízí Pokračovat. */
  await s.evaluate(() => { prepniTab('zakaznici'); render(); });
  const tl = s.locator('#obnovaLista button:has-text("Pokračovat v rozpracované zakázce")');
  const je = await tl.count();
  zkus('F lišta nabízí Pokračovat v rozpracované zakázce', je > 0, String(je));
  if (je) {
    await tl.first().click(); await s.waitForTimeout(300);
    zkus('F1 Pokračovat ze Zákazníků → Kalkulace PROJ', await tab(s) === 'proj', await tab(s));
    await s.evaluate(() => { zamekCteniZapni(); prepniTab('kryciproj'); render(); });
    const tl2 = s.locator('#obnovaLista button:has-text("Pokračovat v rozpracované zakázce")');
    if (await tl2.count()) { await tl2.first().click(); await s.waitForTimeout(300); }
    zkus('F2 Pokračovat na krycím listu PROJ → zůstává', await tab(s) === 'kryciproj', await tab(s));
  }
  await s.close();
}

zkus('žádná chyba JavaScriptu', chyby.length === 0, chyby.slice(0, 2).join(' | '));
await b.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
