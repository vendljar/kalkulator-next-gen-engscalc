/* Vložka do kopie manual/snimky_auto.mjs (nahrazuje blok „kap. 34“).
 * Snímky návodu Připomínka: paměťový server, zkušební ceník, nic z webu.
 * Sestavení: python3 podklady/navody/pripominka/sestav_snimky.py (viz README.md). */
/* ---- NÁVOD PŘIPOMÍNKA: skutečné snímky obrazovky (page.screenshot) ---- */
krok('návod: připomínky');
const OUT = process.env.NAV_OUT;
pamet.set('pripominky/nastaveni', JSON.stringify({ zapnuto: true, role: ['Obchodník', 'Vedoucí', 'Administrátor'],
  snimekVychozi: true, limitDen: 20, uchovatDni: 365 }));
await page.evaluate(() => { if (ONLINE_STAV.ja) ONLINE_STAV.ja.pripominky = { zapnuto: true }; return pripominkyPoPrihlaseni(); });
await page.evaluate(() => { prepniTab('kalk'); render(); window.scrollTo(0, 0); });
await cekej(800);
const foto = async (jm, opt = {}) => { await page.screenshot({ path: OUT + '/' + jm + '.png', ...opt }); console.log('  📷 ' + jm); };
/* 1: celá obrazovka s tlačítkem vpravo dole */
await page.evaluate(() => { const f = document.getElementById('prip-fab'); if (f) f.style.outline = '3px solid #e11d48'; });
await foto('n1_obrazovka_tlacitko');
await page.evaluate(() => { const f = document.getElementById('prip-fab'); if (f) f.style.outline = ''; });
await foto('n1b_tlacitko_detail', { clip: { x: 1060, y: 780, width: 300, height: 120 } });
/* 2: panel – typ + text */
await page.evaluate(() => pripPanelOtevri('nova'));
await page.waitForFunction(() => !PRIP.nahledBezi, null, { timeout: 8000 }).catch(() => {});
await cekej(500);
await foto('n2_panel_prazdny');
await page.evaluate(() => { pripTyp('cena');
  const t = document.getElementById('prip-text'); t.value = 'Základní cena mi vychází vyšší, než jsem čekal podle podobné zakázky. Je správně sazba montáže?'; pripTextZmena(t); t.blur(); });
await cekej(400);
await foto('n3_panel_vyplneny');
/* 3: editor značek s rámečkem */
await page.evaluate(() => pripZnackyOtevri());
await cekej(400);
const obr = await page.$('#prip-zn-obraz');
const b = await obr.boundingBox();
await page.mouse.move(b.x + b.width * 0.018, b.y + b.height * 0.845);
await page.mouse.down();
await page.mouse.move(b.x + b.width * 0.27, b.y + b.height * 0.958, { steps: 8 });
await page.mouse.up();
await cekej(300);
await foto('n4_editor_znacky');
await page.evaluate(() => pripZnackyKonec(true));
await cekej(300);
/* 4: kliknout na prvek */
await page.evaluate(() => pripMistoZacni());
await cekej(300);
const cil = await page.evaluateHandle(() => [...document.querySelectorAll('body *')].find(e => e.offsetParent && !e.children.length && e.textContent.trim() === 'Cenová kalkulace' && e.getBoundingClientRect().top > 400) );
const cb = await cil.asElement().boundingBox();
await page.mouse.move(cb.x + 5, cb.y + 5);
await cekej(300);
await foto('n5_klik_na_prvek');
await page.mouse.click(cb.x + 5, cb.y + 5);
await page.waitForFunction(() => !PRIP.nahledBezi, null, { timeout: 8000 }).catch(() => {});
await cekej(600);
await foto('n6_panel_oznaceno');
/* 5: odeslat */
await page.evaluate(() => pripOdeslat());
await page.waitForFunction(() => !!PRIP.odeslano || !!PRIP.hlaska, null, { timeout: 15000 });
await cekej(400);
console.log('  odeslano: ' + JSON.stringify(await page.evaluate(() => [PRIP.odeslano, PRIP.hlaska])));
await foto('n7_odeslano');
/* 6: moje připomínky – odpověď správce (ilustrace: stav a odpověď doplněny do stavu panelu) */
await page.evaluate(() => {
  const p = PRIP.moje[0];
  if (p) Object.assign(p, { stav: 'resi', odpoved: 'Děkujeme, sazbu montáže prověřujeme. Výsledek vám napíšeme sem.',
    odpovedKdy: new Date().toISOString(), odpovedNova: true });
  const s = JSON.parse(JSON.stringify(p));
  PRIP.moje.push(Object.assign(s, { id: 'P-0003', typ: 'dotaz', stav: 'hotovo',
    text: 'Kde najdu přehled všech svých nabídek?', odpoved: 'Najdete ho v záložce Přehled cenových nabídek.',
    kdy: new Date(Date.now() - 3 * 864e5).toISOString(), odpovedKdy: new Date(Date.now() - 2 * 864e5).toISOString(), odpovedNova: false }));
  PRIP.novych = 1; pripPanelZavri(); pripFabKresli();
});
await cekej(300);
await foto('n8_tlacitko_cislo', { clip: { x: 1060, y: 780, width: 300, height: 120 } });
await page.evaluate(() => pripPanelOtevri('moje'));
await cekej(500);
await foto('n9_moje_pripominky');
pamet.delete('pripominky/nastaveni');

