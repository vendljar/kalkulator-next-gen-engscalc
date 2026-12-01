/* HL #841 (J. V. 1. 12. 2026, jen vzhled obrazovky):
 *  1) řádek „číslo nabídky + název akce“ v souhrnném pruhu nad Kalkulací
 *     (nad dlaždicí „Základní cena bez DPH“) je aspoň o 2 body větší než dřív
 *     (název 15 px, číslo 12,5 px; 2 pt ≈ 2,67 px) a obojí tučně;
 *  2) v kartě „Zakázka a varianta“ se do pole Číslo nabídky (CN) vejde celé
 *     nejdelší číslo včetně přípony varianty a písmene zákazníka
 *     („TEST - 2026 - OPR - CN - 9991.12-C“), první sloupec polí má jednotnou
 *     šířku (Název akce, Adresa stavby, Datum vytvoření);
 *  3) totéž v OCK i PROJ a na úzké obrazovce (nic nepřetéká vodorovně).
 * Tisk se měnit nemá: pravidla jsou jen pro obrazovku (@media screen), harness
 * to ověří emulací tisku (velikost písma v pruhu zůstává původní).
 *
 * Spuštění: node overit_hl_hlavicka.mjs   (nad dist/kalkulacka.html)
 * Snímky: KNG_HL_SNIMKY=<složka> node overit_hl_hlavicka.mjs
 */
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';

const KOREN = fileURLToPath(new URL('.', import.meta.url));
const KDE = new URL('dist/kalkulacka.html', import.meta.url).href;
const SNIMKY = process.env.KNG_HL_SNIMKY || '';
const NEJDELSI = 'TEST - 2026 - OPR - CN - 9991.12-C';
const NAZEV = 'TEST KL1 – OCK základní (KL → Pipedrive)';
let ok = 0, fail = 0;
const test = (n, podm, info) => {
  if (podm) { ok++; console.log('  ✓ ' + n); }
  else { fail++; console.log('  ✗ ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

const ZC = createRequire(import.meta.url)(KOREN + 'src/zkusebni_cenik.js');
const b = await chromium.launch();
const chyby = [];

async function stranka(sirka, dsf) {
  const p = await b.newPage({ viewport: { width: sirka, height: 1000 }, deviceScaleFactor: dsf || 1 });
  p.on('pageerror', e => chyby.push(e.message));
  await p.goto(KDE);
  await p.waitForTimeout(600);
  await p.evaluate(([c, cp, cislo, nazev]) => {
    Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
    Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
    ZAK = novaZakazka(); syncVarianta();
    ZAK.cislo = cislo; ZAK.nazevAkce = nazev; ZAK.adresa = 'Testovací 1, Praha (TEST)';
  }, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj(), NEJDELSI, NAZEV]);
  return p;
}

async function otevri(p, tab) {
  await p.evaluate(t => { prepniTab(t); render(); }, tab);
  await p.waitForTimeout(250);
}

async function mer(p, tab) {
  return p.evaluate(t => {
    const pg = document.getElementById('page-' + t);
    const bar = pg && pg.querySelector('.zak-bar');
    const col = bar && bar.querySelector('.zak-head-col');
    const vstupy = col ? [...col.querySelectorAll('.row input[type=text], .row input[type=date]')] : [];
    const cn = vstupy.find(i => (i.getAttribute('onchange') || '').includes("'ZAK.cislo'")
      || (i.getAttribute('oninput') || '').includes("'ZAK.cislo'")) || vstupy[0];
    /* Šířka textu nezávisle na scrollWidth: canvas se stejným písmem + vnitřní okraje. */
    let potreba = 0;
    if (cn) {
      const st = getComputedStyle(cn);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
      potreba = Math.ceil(ctx.measureText(cn.value).width);
    }
    const sirkaObsahu = cn ? cn.clientWidth - parseFloat(getComputedStyle(cn).paddingLeft) - parseFloat(getComputedStyle(cn).paddingRight) : 0;
    const titul = pg && pg.querySelector('.kalk-title');
    const cislo = titul && titul.querySelector('.kt-cislo');
    const f = el => el ? { px: parseFloat(getComputedStyle(el).fontSize), w: +getComputedStyle(el).fontWeight } : null;
    const doc = document.documentElement;
    return {
      cnHodnota: cn ? cn.value : null,
      cnScroll: cn ? cn.scrollWidth : 0, cnClient: cn ? cn.clientWidth : 0,
      potreba, sirkaObsahu,
      sirky: vstupy.map(i => Math.round(i.getBoundingClientRect().width)),
      pravo: vstupy.map(i => Math.round(i.getBoundingClientRect().right)),
      barPreteka: bar ? bar.scrollWidth > bar.clientWidth + 1 : true,
      stranaPreteka: doc.scrollWidth > doc.clientWidth + 1,
      vstupMimo: vstupy.some(i => i.getBoundingClientRect().right > (bar ? bar.getBoundingClientRect().right : 0) + 0.5),
      titul: f(titul), cislo: f(cislo),
      cisloBarva: cislo ? getComputedStyle(cislo).color : null,
      titulBarva: titul ? getComputedStyle(titul).color : null,
    };
  }, tab);
}

for (const sirka of [1500, 1024, 390]) {
  const p = await stranka(sirka);
  for (const tab of ['kalk', 'proj']) {
    await otevri(p, tab);
    const m = await mer(p, tab);
    const k = `${tab === 'kalk' ? 'OCK' : 'PROJ'} ${sirka} px`;
    test(`${k}: pole CN nese nejdelší číslo`, m.cnHodnota === NEJDELSI, m.cnHodnota);
    test(`${k}: celé číslo se vejde do pole CN (scrollWidth ≤ clientWidth)`, m.cnClient > 0 && m.cnScroll <= m.cnClient, m);
    test(`${k}: text čísla je užší než vnitřek pole (měřeno písmem)`, m.potreba > 0 && m.potreba <= m.sirkaObsahu, { potreba: m.potreba, vnitrek: m.sirkaObsahu });
    test(`${k}: pole prvního sloupce mají jednotnou šířku a zarovnaný pravý okraj`,
      m.sirky.length >= 4 && new Set(m.sirky).size === 1 && new Set(m.pravo).size === 1, { sirky: m.sirky, pravo: m.pravo });
    test(`${k}: karta Zakázka a varianta vodorovně nepřetéká`, !m.barPreteka && !m.vstupMimo, m);
    test(`${k}: stránka vodorovně nepřetéká`, !m.stranaPreteka);
    test(`${k}: název v pruhu ≥ 15 px + 2 pt a tučně`, m.titul && m.titul.px >= 17.6 && m.titul.w >= 700, m.titul);
    test(`${k}: číslo v pruhu ≥ 12,5 px + 2 pt a tučně`, m.cislo && m.cislo.px >= 15.1 && m.cislo.w >= 700, m.cislo);
    test(`${k}: číslo v pruhu už není šedé (barva jako název)`, m.cisloBarva === m.titulBarva, [m.cisloBarva, m.titulBarva]);
  }
  await p.close();
}

/* Tisk se nemění: v tiskovém médiu má pruh dál původní velikosti a pole CN
 * původní šířku 200 px (pokud se karta v tisku vůbec kreslí). */
{
  const p = await stranka(1500);
  await otevri(p, 'kalk');
  await p.emulateMedia({ media: 'print' });
  const m = await mer(p, 'kalk');
  test('tisk: název v pruhu zůstává 15 px', m.titul && m.titul.px === 15, m.titul);
  test('tisk: číslo v pruhu zůstává 12,5 px / 600', m.cislo && m.cislo.px === 12.5 && m.cislo.w === 600, m.cislo);
  /* Karta „Zakázka a varianta" se v tisku obvykle nekreslí (0 px); když ano,
   * musí mít pole původních 200 px. */
  test('tisk: pole CN beze změny (200 px, nebo karta v tisku skrytá)', m.sirky[0] === 200 || m.sirky[0] === 0, m.sirky);
  await p.close();
}

/* Snímky pro J. V. (deviceScaleFactor 2): hlavička + pruh, OCK i PROJ, široká a úzká. */
if (SNIMKY) {
  for (const [sirka, nazev] of [[1500, 'siroka'], [390, 'uzka']]) {
    const p = await stranka(sirka, 2);
    for (const tab of ['kalk', 'proj']) {
      await otevri(p, tab);
      const bar = p.locator(`#page-${tab} .zak-bar`).first();
      await bar.screenshot({ path: path.join(SNIMKY, `${tab === 'kalk' ? 'ock' : 'proj'}_${nazev}_hlavicka.png`) });
      const pruh = p.locator(`#page-${tab} .kalk-title`).first();
      const karta = pruh.locator('xpath=ancestor::div[contains(@class,"card")][1]');
      await karta.screenshot({ path: path.join(SNIMKY, `${tab === 'kalk' ? 'ock' : 'proj'}_${nazev}_pruh.png`) });
    }
    await p.close();
  }
  console.log('  snímky → ' + SNIMKY);
}

test('bez chyb stránky', chyby.length === 0, chyby.slice(0, 3));
await b.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
