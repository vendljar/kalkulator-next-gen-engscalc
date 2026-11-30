/* SJ (J. V. 30. 11. 2026): Nastavení → Smlouvy / Šablony — jméno souboru
 * s popiskem „soubor:" a upozornění průvodce na stejné jméno souboru.
 *
 * Harness nepotřebuje server ani firemní šablony (běží v kole vždy, glob
 * overit_*.mjs): rejstřík šablon se podstrčí do ONLINE_STAV, kontrola obsahu
 * souboru (sablKontrolaSouboru), stažení platné šablony a dialogy se nahradí
 * náhradami. Hlídá skutečné UI funkce: tabulku, detail s historií, průvodce
 * novou českou verzí, průvodce vlastním jazykovým souborem a nahrání
 * přeloženého souboru přímo k jazyku. Upozornění nahrání NEBLOKUJE.
 *
 * Spuštění: node overit_sj_sablony_jmeno.mjs (po python3 build.py) */
import path from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const soubor = 'file://' + path.resolve('dist/kalkulacka.html');
let ok = 0, fail = 0;
const zkus = (p, c, d) => { if (c) { ok++; console.log('  ✓ ' + p); } else { fail++; console.log('  ✕ ' + p + (d !== undefined ? '  → ' + JSON.stringify(d) : '')); } };
const b = await chromium.launch();
const s = await b.newPage({ viewport: { width: 1500, height: 1000 } });
const chyby = [];
s.on('pageerror', e => chyby.push(String(e)));
await s.goto(soubor); await s.waitForTimeout(400);

const r = await s.evaluate(async () => {
  const out = { funkce: typeof sablonySpravaHtml === 'function' && typeof sablPruvodceStart === 'function'
    && typeof sablonaJmenoUpozorneni === 'function' };
  if (!out.funkce) return out;
  /* rejstřík: PROJ platná v7 „…_v9", historie v6 „…_v8"; EN platná v1 „…_EN_v3" */
  let rej = sablonyNovyRejstrik();
  [['nabidkaProj', 'Sablona_NABIDKA_PROJ_v8.docx'], ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'],
   ['nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v3.docx']].forEach(([typ, nazev], i) => {
    rej = sablonyZverejni(rej, { typ, nazev, otisk: String(i + 1).padStart(16, '0'), kdo: 'admin', kdy: '2026-11-22T10:00:00Z' });
  });
  const pred = { rej: ONLINE_STAV.sablonyRejstrik, admin: NAST.jeAdmin, vybrany: SABL_UI.vybrany,
    kontrola: window.sablKontrolaSouboru, stahni: window.onlineSablonaStahni, potvrd: window.potvrd,
    hlaska: window.hlaska, refresh: window.nastRefresh, text: window.docxTextSablony, vse: NAST.sablonyVse };
  try {
    ONLINE_STAV.sablonyRejstrik = rej; NAST.jeAdmin = true; NAST.sablonyVse = true;   // filtr OCK | PROJ: všechny šablony
    SABL_UI.vybrany = 'nabidkaProj'; SABL_UI.pruvodce = null;
    window.nastRefresh = () => {};
    window.sablKontrolaSouboru = async () => ({ chyby: [], varovani: [], symboly: ['A'], jaz: {} });
    window.onlineSablonaStahni = async () => ({ data: new ArrayBuffer(4), nazev: 'x.docx' });
    window.docxTextSablony = async () => '';
    const potvrzeni = [];
    window.potvrd = async t => { potvrzeni.push(String(t)); return false; };
    window.hlaska = async t => { potvrzeni.push('HLASKA:' + t); };

    /* 1) tabulka a detail */
    const h = sablonySpravaHtml();
    const radek = (h.match(/data-sabl-typ="nabidkaProj"[\s\S]*?<\/tr>/) || [''])[0];
    out.tabVerze = /✓ v2/.test(radek) && /zveřejněno 22\. 11\. 2026/.test(radek);
    out.tabSoubor = /<span class="sabl-soubor-popis">soubor:<\/span> Sablona_NABIDKA_PROJ_v9</.test(radek);
    out.tabSouborEn = /soubor:<\/span> Sablona_NABIDKA_PROJ_EN_v3</.test(radek);
    out.tabBezHolehoJmena = !/sabl-sub sabl-soubor/.test(radek);
    const detail = h.slice(h.indexOf('Vybraný dokument'));
    out.detailPlatna = /Platná česká verze <b>v2<\/b> · zveřejněno 22\. 11\. 2026/.test(detail)
      && /soubor:<\/span> Sablona_NABIDKA_PROJ_v9/.test(detail);
    const hist = detail.slice(detail.indexOf('<b>Historie</b>'));
    out.historie = /soubor:<\/span> Sablona_NABIDKA_PROJ_v9/.test(hist) && /soubor:<\/span> Sablona_NABIDKA_PROJ_v8/.test(hist);

    /* 2) průvodce novou češtinou — stejné jméno jako platná verze */
    await sablPruvodceStart('nabidkaProj', { nazev: 'Sablona_NABIDKA_PROJ_v9.docx', data: new Uint8Array([1, 2, 3]).buffer });
    const p = SABL_UI.pruvodce;
    out.pruvVarovani = p && p.kontrola && p.kontrola.varovani.slice();
    const ph = sablPruvodceHtml();
    out.pruvHtml = ph.indexOf('Soubor má stejné jméno jako platná verze (v2). Doporučujeme soubor přejmenovat s vyšším číslem, např. Sablona_NABIDKA_PROJ_v10.docx.') >= 0;
    out.pruvNeblokuje = /<button class="primary"  onclick="sablPruvodceDal\(\)">Pokračovat<\/button>/.test(ph);
    out.pruvHlavicka = /soubor:<\/span> Sablona_NABIDKA_PROJ_v9/.test(ph);

    /* 3) vlastní jazykový soubor v průvodci — stejné jméno jako EN v1 */
    await sablPruvodceDal();
    await sablPruvodceVlastni('en', { nazev: 'Sablona_NABIDKA_PROJ_EN_v3.docx', data: new ArrayBuffer(4) });
    const m = SABL_UI.pruvodce && SABL_UI.pruvodce.mutace.en;
    out.vlastniVarovani = m && m.varovani.slice();
    out.vlastniVybrano = !!(SABL_UI.pruvodce && SABL_UI.pruvodce.vybrane.en);
    out.vlastniHtml = sablPruvodceHtml().indexOf('Soubor má stejné jméno jako platná verze (v1). Doporučujeme soubor přejmenovat s vyšším číslem, např. Sablona_NABIDKA_PROJ_EN_v4.docx.') >= 0;
    sablPruvodceZrus();

    /* 4) jiné jméno — bez upozornění */
    await sablPruvodceStart('nabidkaProj', { nazev: 'Sablona_NABIDKA_PROJ_v10.docx', data: new Uint8Array([4, 5]).buffer });
    out.jineJmeno = SABL_UI.pruvodce.kontrola.varovani.slice();
    sablPruvodceZrus();

    /* 5) stejné jméno jako verze v historii */
    await sablPruvodceStart('nabidkaProj', { nazev: 'sablona_nabidka_proj_v8.DOCX', data: new Uint8Array([6]).buffer });
    out.historieVarovani = SABL_UI.pruvodce.kontrola.varovani.slice();
    sablPruvodceZrus();

    /* 6) přeložený soubor přímo k jazyku — upozornění v potvrzení */
    await sablNahrajJazyk('nabidkaProj', 'en', { nazev: 'Sablona_NABIDKA_PROJ_EN_v3.docx', data: new ArrayBuffer(4) });
    out.jazykPotvrzeni = potvrzeni.slice();
  } finally {
    ONLINE_STAV.sablonyRejstrik = pred.rej; NAST.jeAdmin = pred.admin; NAST.sablonyVse = pred.vse; SABL_UI.vybrany = pred.vybrany; SABL_UI.pruvodce = null;
    SABL_UI.prace = '';
    Object.assign(window, { sablKontrolaSouboru: pred.kontrola, onlineSablonaStahni: pred.stahni, potvrd: pred.potvrd,
      hlaska: pred.hlaska, nastRefresh: pred.refresh, docxTextSablony: pred.text });
  }
  return out;
});
zkus('UI funkce šablon existují', r.funkce, r);
zkus('tabulka: hlavní údaj ✓ v2 a datum zveřejnění', r.tabVerze);
zkus('tabulka: jméno souboru s popiskem „soubor:" (čeština)', r.tabSoubor);
zkus('tabulka: jméno souboru s popiskem „soubor:" (angličtina)', r.tabSouborEn);
zkus('tabulka: holé šedé jméno pod verzí už není', r.tabBezHolehoJmena);
zkus('detail: platná verze v2 + datum, soubor s popiskem', r.detailPlatna);
zkus('historie: jména souborů s popiskem „soubor:"', r.historie);
zkus('průvodce čeština: upozornění na stejné jméno jako platná verze', (r.pruvVarovani || []).length === 1, r.pruvVarovani);
zkus('průvodce čeština: text upozornění s návrhem …_v10', r.pruvHtml);
zkus('průvodce čeština: Pokračovat zůstává povolené (neblokuje)', r.pruvNeblokuje);
zkus('průvodce čeština: hlavička s popiskem „soubor:"', r.pruvHlavicka);
zkus('průvodce jazyk: upozornění na stejné jméno jako EN v1', (r.vlastniVarovani || []).some(t => /stejné jméno jako platná verze \(v1\)/.test(t)), r.vlastniVarovani);
zkus('průvodce jazyk: soubor se přesto vybral (neblokuje)', r.vlastniVybrano);
zkus('průvodce jazyk: upozornění je vidět na kartě jazyka', r.vlastniHtml);
zkus('jiné jméno: bez upozornění', (r.jineJmeno || [1]).length === 0, r.jineJmeno);
zkus('jméno ze starší verze v historii: upozornění', (r.historieVarovani || []).some(t => /starší verze v historii \(v1\)/.test(t)), r.historieVarovani);
zkus('nahrání k jazyku: upozornění v potvrzovacím dotazu (neblokuje)', (r.jazykPotvrzeni || []).length === 1
  && /Zveřejnit „Sablona_NABIDKA_PROJ_EN_v3\.docx"[\s\S]*stejné jméno jako platná verze \(v1\)[\s\S]*_EN_v4\.docx/.test(r.jazykPotvrzeni[0]), r.jazykPotvrzeni);
zkus('bez chyb stránky', !chyby.length, chyby);
await b.close();
console.log(`\nSJ šablony — jméno souboru: ${ok} ✓, ${fail} ✕`);
process.exit(fail ? 1 : 0);
