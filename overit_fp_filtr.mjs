/* FP #854 (J. V. 1. 12. 2026): filtr porovnání variant v prohlížeči.
 *
 * Smyšlená zakázka TEST se čtyřmi variantami (dvě odeslané = se zámkem).
 * Hlídá:
 *   – výchozí stav: dvě naposledy vytvořené, základ = starší, souhrn v nadpisu
 *   – překreslení tabulky i detailu po kliknutí na štítek, volbě základu,
 *     „Vybrat všechny", „Jen odeslané", „Výchozí"
 *   – základ nejde odškrtnout, minimum 2 s hláškou, řídící nese štítek i mimo základ
 *   – výběr se nepromítne do zakázky (ZAK beze změny) a pamatuje si ho prohlížeč;
 *     zakázané úložiště nic nerozbije
 *   – tisk porovnání i detailu tiskne jen výběr, tlačítko nese „(N z M)"
 *   – náklad a marže jen s právem
 *   – šířka 390 px: stránka nepřetéká do strany
 * Volitelně snímky: KNG_FP_SNIMKY=<složka> (deviceScaleFactor 2). */
import { chromium } from 'playwright';
import path from 'path';
const soubor = 'file://' + path.resolve(process.env.KNG_FP_HTML || 'dist/kalkulacka.html');
const SNIMKY = process.env.KNG_FP_SNIMKY || '';
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d ? '  → ' + (typeof d === 'string' ? d : JSON.stringify(d)) : '')); } };
const b = await chromium.launch();
const s = await b.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: SNIMKY ? 2 : 1 });
const chyby = [];
s.on('pageerror', e => chyby.push(String(e)));
await s.goto(soubor); await s.waitForTimeout(400);

/* zkušební ceník (src/zkusebni_cenik.js, smyšlené sazby) — sestavení nese nuly a rozdíl by nebyl vidět */
{ const { createRequire } = await import('module');
  const ZC = createRequire(import.meta.url)(path.resolve('src/zkusebni_cenik.js'));
  await s.evaluate(([c, cp]) => {
    Object.assign(DEFAULT_CENIK, c); delete DEFAULT_CENIK.prazdny;
    Object.assign(DEFAULT_CENIK_PROJ, cp); delete DEFAULT_CENIK_PROJ.prazdny;
    NAST.jeAdmin = true; ZAK = novaZakazka(); syncVarianta(); render();
  }, [ZC.zkusebniCenik(), ZC.zkusebniCenikProj()]); }
/* smyšlená zakázka TEST: W1 řídící (nejstarší), W2 odeslaná, W3 odeslaná, W4 nejnovější */
await s.evaluate(() => {
  try { window.localStorage.clear(); } catch (e) {}
  ZAK.cislo = '2026 - OPR - CN - 9854';
  ZAK.nazevAkce = 'TEST filtr porovnání';
  ZAK.objednatel = 'TEST s.r.o.';
  const v1 = ZAK.varianty[0];
  v1.nazev = 'W1 základní';
  const kopie = (n) => { const v = novaVarianta(n, JSON.parse(JSON.stringify(v1.data))); ZAK.varianty.push(v); return v; };
  const v2 = kopie('W2 s opláštěním'), v3 = kopie('W3 levnější'), v4 = kopie('W4 nejnovější');
  v1.vytvoreno = '2026-11-01T08:00:00.000Z';
  v2.vytvoreno = '2026-11-10T08:00:00.000Z';
  v3.vytvoreno = '2026-11-20T08:00:00.000Z';
  v4.vytvoreno = '2026-11-25T08:00:00.000Z';
  /* odlišné ceny: přirážka / sleva v zadání se tu nehodí, stačí jiné množství
   * v ručním čísle — bezpečně přes zdvih šachty */
  const z = v => v.data.ock && v.data.ock.zadani;
  if (z(v2)) z(v2).zdvih = (+z(v1).zdvih || 9) + 3;
  if (z(v3)) z(v3).zdvih = Math.max(3, (+z(v1).zdvih || 9) - 2);
  if (z(v4)) z(v4).zdvih = (+z(v1).zdvih || 9) + 1;
  v2.zamek = { zamceno: true, typ: 'nabidkaTisk', kdy: '2026-11-11T08:00:00.000Z' };
  v3.zamek = { zamceno: true, typ: 'nabidkaTisk', kdy: '2026-11-21T08:00:00.000Z' };
  nastavRidici(ZAK, v1.id);
  ZAK.aktivni = v1.id;
  prepniTab('zakazka'); render();
});
await s.waitForTimeout(200);

const stav = () => s.evaluate(() => {
  const k = document.getElementById('kartaPorovnani'), d = document.getElementById('kartaPorovnaniPolozky');
  if (!k || !d) return { chybiKarta: true };
  const tab = k.querySelector('table.portbl');
  const hlav = tab ? [...tab.rows[0].cells].filter(c => !c.classList.contains('rozdil') && !c.classList.contains('lbl')) : [];
  const tlac = [...document.querySelectorAll('button')].map(x => x.textContent.trim());
  return {
    souhrn: (k.querySelector('.fp-souhrn') || {}).textContent || '',
    detSouhrn: (d.querySelector('.fp-souhrn') || {}).textContent || '',
    sloupce: hlav.map(c => c.childNodes[0].textContent.trim()),
    zvyraznen: hlav.filter(c => c.classList.contains('ridici')).map(c => c.childNodes[0].textContent.trim()),
    ridiciTag: hlav.filter(c => /řídící/.test(c.textContent)).map(c => c.childNodes[0].textContent.trim()),
    rozdilu: tab ? tab.rows[0].querySelectorAll('th.rozdil').length : -1,
    zapnute: [...k.querySelectorAll('.fp-chip[aria-pressed="true"]')].map(c => c.dataset.id),
    vypnuty: [...k.querySelectorAll('.fp-chip:disabled')].map(c => c.dataset.id),
    stitkyText: [...k.querySelectorAll('.fp-chip')].map(c => c.textContent.replace(/\s+/g, ' ').trim()),
    zaklad: (k.querySelector('.fp-zaklad') || {}).value,
    moznosti: [...k.querySelectorAll('.fp-zaklad option')].map(o => o.value),
    pozn: (k.querySelector('.fp-pozn') || {}).textContent || '',
    detail: [...d.querySelectorAll('details.pordet > summary')].map(x => x.textContent.replace(/\s+/g, ' ').trim()),
    tiskPor: tlac.find(t => /Tisk \/ PDF porovnání/.test(t)) || '',
    tiskDet: tlac.find(t => /Tisk \/ PDF detailu položek/.test(t)) || '',
    radkyNaklad: tab ? [...tab.querySelectorAll('th.lbl')].some(th => /Náklad OCK/.test(th.textContent)) : null,
    ids: ZAK.varianty.map(v => v.id),
  };
});
const klik = sel => s.evaluate(sel => { const e = document.querySelector(sel); if (!e) return false; e.click(); return true; }, sel);

const zakPred = await s.evaluate(() => JSON.stringify(ZAK));
let st = await stav();
zkus('obě karty mají id a filtr', !st.chybiKarta && st.zapnute.length > 0, st);
if (st.chybiKarta) { await b.close(); console.log(`\n${ok} prošlo, ${fail} selhalo (karty filtru chybí — dál se netestuje)`); process.exit(1); }
const [W1, W2, W3, W4] = st.ids;
zkus('výchozí: dvě nejnověji vytvořené (W3, W4)', JSON.stringify(st.zapnute) === JSON.stringify([W3, W4]), st.zapnute);
zkus('výchozí: základ = starší z nich (W3), zvýrazněný sloupec patří základu',
  st.zaklad === W3 && JSON.stringify(st.zvyraznen) === JSON.stringify(['W3 levnější']), st);
zkus('tabulka: dva sloupce variant, jeden sloupec rozdílu', st.sloupce.length === 2 && st.rozdilu === 1, st.sloupce);
zkus('souhrn v nadpisu: „Zobrazeno 2 z 4 variant · rozdíl vůči W3 levnější"', st.souhrn === 'Zobrazeno 2 z 4 variant · rozdíl vůči W3 levnější', st.souhrn);
zkus('základ nejde odškrtnout (štítek W3 je vypnutý)', JSON.stringify(st.vypnuty) === JSON.stringify([W3]), st.vypnuty);
zkus('štítky: „řídící" u W1, „neodeslaná" u W1 a W4, ne u odeslaných',
  /W1 základní řídící · neodeslaná/.test(st.stitkyText[0]) && !/neodeslaná/.test(st.stitkyText[1]) && !/neodeslaná/.test(st.stitkyText[2])
  && /neodeslaná/.test(st.stitkyText[3]), st.stitkyText);
zkus('detail: jen W4 proti W3', st.detail.length <= 1 && (st.detail.length === 0 || /^W4 nejnovější proti „W3 levnější"/.test(st.detail[0])) && /1 varianta proti „W3 levnější"/.test(st.detSouhrn), [st.detail, st.detSouhrn]);
zkus('tlačítka tisku nesou (2 z 4)', /\(2 z 4\)$/.test(st.tiskPor) && /\(2 z 4\)$/.test(st.tiskDet), [st.tiskPor, st.tiskDet]);
if (SNIMKY) {
  await s.evaluate(() => document.getElementById('kartaPorovnani').scrollIntoView());
  await s.locator('#kartaPorovnani').screenshot({ path: path.join(SNIMKY, 'po_1_vychozi_karta_porovnani.png') });
}

/* minimum 2: odškrtnutí W4 se nepovede, ukáže se hláška */
await klik(`#kartaPorovnani .fp-chip[data-id="${W4}"]`);
st = await stav();
zkus('minimum 2: W4 zůstává, hláška se ukáže', JSON.stringify(st.zapnute) === JSON.stringify([W3, W4])
  && st.pozn === 'Porovnávají se aspoň dvě varianty — nejdřív zaškrtněte jinou.', st.pozn);

/* zaškrtnutí W1 → tabulka i detail se překreslí */
await klik(`#kartaPorovnani .fp-chip[data-id="${W1}"]`);
st = await stav();
zkus('zaškrtnutí W1: tři sloupce v pořadí zakázky', JSON.stringify(st.sloupce) === JSON.stringify(['W1 základní', 'W3 levnější', 'W4 nejnovější']), st.sloupce);
zkus('řídící W1 nese štítek „řídící", i když není základem', JSON.stringify(st.ridiciTag) === JSON.stringify(['W1 základní']) && st.zaklad === W3, st);
zkus('detail: W1 a W4 proti W3', st.detail.length === 2 || /2 varianty proti „W3 levnější"/.test(st.detSouhrn), [st.detail, st.detSouhrn]);
zkus('souhrn 3 z 4, tisk (3 z 4)', /^Zobrazeno 3 z 4 variant/.test(st.souhrn) && /\(3 z 4\)$/.test(st.tiskPor), [st.souhrn, st.tiskPor]);

/* volba základu W1 */
await s.evaluate(id => { const e = document.querySelector('#kartaPorovnani .fp-zaklad'); e.value = id; e.dispatchEvent(new Event('change')); }, W1);
st = await stav();
zkus('základ W1: zvýrazněný W1, rozdíl u W3 a W4', st.zaklad === W1 && JSON.stringify(st.zvyraznen) === JSON.stringify(['W1 základní']) && st.rozdilu === 2, st);
zkus('základ W1: souhrn „rozdíl vůči W1 základní"', /rozdíl vůči W1 základní$/.test(st.souhrn), st.souhrn);
zkus('základ W1: detail proti W1', /proti „W1 základní"/.test(st.detSouhrn), st.detSouhrn);
zkus('volba základu jen z vybraných', JSON.stringify(st.moznosti) === JSON.stringify([W1, W3, W4]), st.moznosti);

/* tisk porovnání a detailu: jen výběr */
const tisk = await s.evaluate(([W2]) => {
  const okna = [];
  const open = window.open;
  window.open = function () { const w = open.apply(window, arguments); if (w) okna.push(w); return w; };
  try {
    porovnaniTisk(); porovnaniPolozkyTisk();
  } finally { window.open = open; }
  const html = okna.map(w => w.document.documentElement.outerHTML);
  okna.forEach(w => w.close());
  return html.map(h => ({ w1: h.includes('W1 základní'), w2: h.includes('W2 s opláštěním'), w3: h.includes('W3 levnější'),
    w4: h.includes('W4 nejnovější'), protiRid: h.includes('Rozdíl je počítán proti řídící variantě.'),
    protiZakl: h.includes('Rozdíl je počítán proti základu porovnání.') }));
}, [W2]);
zkus('tisk porovnání: W1, W3, W4 ano, W2 ne', tisk[0] && tisk[0].w1 && tisk[0].w3 && tisk[0].w4 && !tisk[0].w2, tisk[0]);
zkus('tisk porovnání: základ = řídící → původní věta', tisk[0] && tisk[0].protiRid && !tisk[0].protiZakl, tisk[0]);
zkus('tisk detailu: jen vybrané (bez W2)', tisk[1] && tisk[1].w3 && tisk[1].w4 && !tisk[1].w2, tisk[1]);

/* „Jen odeslané" → W2 a W3; základ mimo → nejstarší z nich (W2) */
await klik('#kartaPorovnani .fp-lnk:nth-of-type(2)');
st = await stav();
zkus('Jen odeslané: W2 a W3, základ W2', JSON.stringify(st.zapnute) === JSON.stringify([W2, W3]) && st.zaklad === W2, st);
const tisk2 = await s.evaluate(() => {
  const okna = []; const open = window.open;
  window.open = function () { const w = open.apply(window, arguments); if (w) okna.push(w); return w; };
  try { porovnaniTisk(); } finally { window.open = open; }
  const h = okna[0].document.documentElement.outerHTML; okna[0].close();
  return { w1: h.includes('W1 základní'), protiZakl: h.includes('Rozdíl je počítán proti základu porovnání.'), zakladTag: h.includes('základ porovnání') };
});
zkus('tisk: základ ≠ řídící → „proti základu porovnání", řídící W1 v tisku není', !tisk2.w1 && tisk2.protiZakl && tisk2.zakladTag, tisk2);

/* paměť prohlížeče: po „zapomenutí" stavu se výběr načte z úložiště */
const pamet = await s.evaluate(() => {
  const klic = porovnaniVyberKlic(ZAK);
  const ulozeno = window.localStorage.getItem(klic);
  FP_STAV.klic = ''; render();
  return { ulozeno, vyber: fpVyber() };
});
st = await stav();
zkus('výběr je v úložišti prohlížeče pod číslem zakázky', !!pamet.ulozeno && JSON.parse(pamet.ulozeno).zakladId === W2, pamet);
zkus('po překreslení z úložiště: týž výběr', JSON.stringify(st.zapnute) === JSON.stringify([W2, W3]) && st.zaklad === W2, st.zapnute);

/* Vybrat všechny, Výchozí */
await klik('#kartaPorovnani .fp-lnk:nth-of-type(1)');
st = await stav();
zkus('Vybrat všechny: 4 z 4, tlačítko tisku bez (N z M)', st.zapnute.length === 4 && /^Zobrazeno 4 z 4/.test(st.souhrn) && /porovnání$/.test(st.tiskPor), [st.souhrn, st.tiskPor]);
if (SNIMKY) {
  await s.evaluate(() => document.getElementById('kartaPorovnani').scrollIntoView());
  await s.locator('#kartaPorovnani').screenshot({ path: path.join(SNIMKY, 'po_2_vsechny_karta_porovnani.png') });
  await s.locator('#kartaPorovnaniPolozky').screenshot({ path: path.join(SNIMKY, 'po_3_vsechny_detail_polozek.png') });
}
await klik('#kartaPorovnani .fp-lnk:nth-of-type(3)');
st = await stav();
const smazano = await s.evaluate(() => { try { return window.localStorage.getItem(porovnaniVyberKlic(ZAK)); } catch (e) { return 'chyba'; } });
zkus('Výchozí: zpět W3 + W4, základ W3, úložiště smazané', JSON.stringify(st.zapnute) === JSON.stringify([W3, W4]) && st.zaklad === W3 && smazano === null, [st.zapnute, smazano]);

/* smazaná varianta: uložený výběr s W4 → po smazání W4 platí W2+W3 jen s W3?
 * uložíme W1 + W4, smažeme W4 → zbude 1 → výchozí */
const smaz = await s.evaluate(([W1, W4]) => {
  window.localStorage.setItem(porovnaniVyberKlic(ZAK), JSON.stringify({ ids: [W1, W4], zakladId: W4 }));
  FP_STAV.klic = '';
  const zaloha = ZAK.varianty.slice();
  ZAK.varianty = ZAK.varianty.filter(v => v.id !== W4);
  const v = fpVyber();
  ZAK.varianty = zaloha; FP_STAV.klic = ''; window.localStorage.removeItem(porovnaniVyberKlic(ZAK));
  return v;
}, [W1, W4]);
zkus('smazaná varianta: zbude 1 → výchozí stav (W2 + W3, základ W2)', JSON.stringify(smaz) === JSON.stringify({ ids: [W2, W3], zakladId: W2 }), smaz);

/* výběr se do zakázky nepromítl */
const zakPo = await s.evaluate(() => JSON.stringify(ZAK));
zkus('zakázka (ZAK) se filtrem nezměnila', zakPred === zakPo);

/* zakázané úložiště prohlížeče (sandbox): nic nespadne, platí výchozí */
const bezUl = await s.evaluate(() => {
  const d = Object.getOwnPropertyDescriptor(window, 'localStorage');
  Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  let out;
  try { FP_STAV.klic = ''; render(); fpVse(); out = { ok: true, n: fpVyber().ids.length }; }
  catch (e) { out = { ok: false, e: String(e) }; }
  finally { Object.defineProperty(window, 'localStorage', d); FP_STAV.klic = ''; render(); }
  return out;
});
zkus('zakázané úložiště: filtr funguje do překreslení, nic nespadne', bezUl.ok && bezUl.n === 4, bezUl);

/* náklad a marže jen s právem */
const pravo = await s.evaluate(() => {
  const orig = window.smiZobrazit;
  window.smiZobrazit = (k) => k === 'porovnani.naklad' ? false : orig(k);
  try { fpVse(); return { bez: /Náklad OCK/.test(document.getElementById('kartaPorovnani').innerHTML) }; }
  finally { window.smiZobrazit = orig; fpVychozi(); }
});
zkus('role bez práva: řádek Náklad OCK v tabulce není', pravo.bez === false, pravo);

/* šířka 390 px: stránka nepřetéká do strany */
if (SNIMKY) await s.evaluate(() => fpVse());
await s.setViewportSize({ width: 390, height: 844 });
await s.waitForTimeout(250);
const uzke = await s.evaluate(() => {
  const k = document.getElementById('kartaPorovnani');
  const r = k.getBoundingClientRect();
  const filtr = k.querySelector('.fp-filtr').getBoundingClientRect();
  return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    karta: Math.round(r.right), filtr: Math.round(filtr.right) };
});
zkus('390 px: stránka nepřetéká do strany', uzke.sw <= uzke.cw + 1, uzke);
zkus('390 px: karta i filtr se vejdou do okna', uzke.karta <= 391 && uzke.filtr <= 391, uzke);
if (SNIMKY) {
  await s.evaluate(() => document.getElementById('kartaPorovnani').scrollIntoView());
  await s.screenshot({ path: path.join(SNIMKY, 'po_4_telefon_390.png') });
}
zkus('žádná chyba stránky', chyby.length === 0, chyby.join(' | '));

await b.close();
console.log(`\n${ok} prošlo, ${fail} selhalo`);
process.exit(fail ? 1 : 0);
