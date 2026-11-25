/* Kolo 59 – VARIANTY VÍC ŠACHET nad testem i main (z hvs.mjs kola 47).
 * node hvs2.mjs <dist.html> <export.json> <ulohy.json> <vystup.json> <sablony v18 dir>
 * ulohy = [{ id, typ, zaklad, ks, dalsi: [{ zaklad, ks, nazev, kopie, nova, bezOpl }], fixes, nova, bezOpl }]
 * nova = příznak nové kalkulace (kalkVerze 2 + vynechané příplatky ZADANI_NOVA) na šachtě;
 * bezOpl = všechny stěny „bez opláštění" (K58-I2). Navíc proti hvs: Word CN v18 CZ/DE/EN,
 * SoD v6 CZ/DE/EN, krycí list BO + techdata, Kompletní náhled podkladů, klon varianty. */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [, , DIST, EXP, ULOHY, VYSTUP, S18] = process.argv;
const exp = JSON.parse(fs.readFileSync(EXP, 'utf8'));
const ulohy = JSON.parse(fs.readFileSync(ULOHY, 'utf8'));
const rd = (d, f) => fs.readFileSync(d + '/' + f).toString('base64');
const SAB = { cz: rd(S18, 'nabidka.docx'), de: rd(S18, 'nabidka_de.docx'), en: rd(S18, 'nabidka_en.docx'),
  sod_cz: rd(S18, 'sod.docx'), sod_de: rd(S18, 'sod_de.docx'), sod_en: rd(S18, 'sod_en.docx') };

const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await (await b.newContext()).newPage();
const chyby = [];
p.on('pageerror', e => chyby.push('pageerror: ' + e.message)); p.on('crash', () => { console.log('RENDERER CRASH'); process.exit(3); });
p.on('console', m => { if (m.type() === 'error') chyby.push('console: ' + m.text().slice(0, 200)); });
await p.goto('file://' + DIST);
await p.waitForFunction(() => typeof NAST !== 'undefined' && typeof render === 'function', null, { timeout: 30000 });
await p.waitForTimeout(500);
await p.evaluate(x => { window.__KOLO_PREFIX = x; }, process.env.KOLO_PREFIX || 'K50');
await p.evaluate((g) => {
  window.potvrd = () => Promise.resolve(true); window.hlaska = () => Promise.resolve(); window.dotaz = (t, v) => Promise.resolve(v == null ? '' : v);
  window.volba = () => Promise.resolve('vrat');
  Object.keys(g.glob.NAST).forEach(k => { NAST[k] = JSON.parse(JSON.stringify(g.glob.NAST[k])); }); NAST.jeAdmin = true; NAST.nahledRole = '';
  Object.keys(DEFAULT_CENIK).forEach(k => delete DEFAULT_CENIK[k]); Object.assign(DEFAULT_CENIK, g.glob.DEFAULT_CENIK);
  CENIK_ZAHR.ceny = g.glob.CENIK_ZAHR.ceny || {}; CENIK_ZAHR.jenZahr = g.glob.CENIK_ZAHR.jenZahr || {};
  Object.assign(KATALOG, g.glob.KATALOG); Object.keys(JEKLY).forEach(k => delete JEKLY[k]); Object.assign(JEKLY, g.glob.JEKLY);
  try { onlineSlovnikPoloz(g.api['/api/slovnik'].db.platny.hesla); } catch (e) { }
  if (typeof ONLINE_STAV !== 'undefined') ONLINE_STAV.funkce = { viceSachet: true };
}, { glob: exp.glob, api: exp.api });

const out = await p.evaluate(async ({ zak, ulohy, SAB }) => {
  const b64 = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const nb = s => String(s == null ? '' : s).replace(/[  ]/g, ' ');
  const vady = t => (String(t).match(/NaN|undefined|Infinity|\[object/g) || []).length + (String(t).match(/\{\{[A-Z_0-9#/]+\}\}|\{[#/]sachty\}/g) || []).length;
  const kcNum = s => { const t = nb(s).replace(/\s/g, '').replace('Kč', '').replace('EUR', '').replace('€', '').replace(',', '.'); const x = parseFloat(t); return isFinite(x) ? x : null; };
  const aktZad = c => { const z = zak[c].z; const v = z.varianty.find(x => x.id === z.aktivni) || z.varianty[0]; return JSON.parse(JSON.stringify(v.data.ock.zadani)); };
  const docText = async (typ, key, v, L) => { tiskJazykNastav(L); try { const res = await dokumentVygeneruj(typ, b64(SAB[key]), ZAK, v, JEKLY, L); const zip = await zipPrecti(new Uint8Array(await res.blob.arrayBuffer())); const xml = new TextDecoder().decode(zip.find(x => x.nazev === 'word/document.xml').data); return nb(xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')); } finally { tiskJazykNastav(''); } };
  const res = {};
  for (const u of ulohy) {
    const o = { id: u.id, typ: u.typ };
    try {
      ZAK = importZakazka(JSON.parse(JSON.stringify(zak[u.zaklad].z)));
      ZAK = zakazkaDuplikuj(JSON.parse(JSON.stringify(ZAK)), 'TEST - 2026 - OPR - CN - 0000 - ' + (window.__KOLO_PREFIX || 'K50') + '-' + u.id);
      if (typeof zakOdpojUlozeni === 'function') zakOdpojUlozeni(); syncVarianta();
      const v = aktivniVarianta(ZAK), d = v.data;
      if (u.fixes === false) d.ock.fixes = false;
      if (u.ks) d.ock.ks = u.ks;
      if (u.nazev) d.ock.nazev = u.nazev;
      const upravZad = (z, x) => { if (x.nova) { z.kalkVerze = 2; z.priplatkyVynechat = ['vsgFolie', 'skn', 'engineering']; }
        if (x.bezOpl) { const st = {}; ['A', 'B', 'C', 'D'].forEach(k => { st[k] = { odM: 0, pasy: [{ typ: 'bez', doM: null }] }; }); z.oplasteni = { rezim: 'poStenach', steny: st }; Object.assign(z, { nadDvermi: 'bez', bokyDveri: 'bez', svetlikNadDvermi: false, svetlikyBoky: 0 }); }
        return z; };
      upravZad(d.ock.zadani, u);
      if (u.dalsi && u.dalsi.length) d.ock.dalsi = u.dalsi.map((s, i) => ({ id: 's' + (i + 2), nazev: s.nazev || '', ks: s.ks || 1, zadani: upravZad(s.kopie ? JSON.parse(JSON.stringify(d.ock.zadani)) : aktZad(s.zaklad), s) }));
      syncVarianta(); try { render(); } catch (e) { o.render = e.message.slice(0, 100); }
      const r = vypocetZ(v, JEKLY);
      const l = sachtyZ(d.ock);
      const singles = l.map(s => vypocet(s.zadani, d.cenik, JEKLY, d.ock.fixes));
      const U = singles.map(x => typeof x.souhrn.zakladCenaPredZaokr === 'number' ? x.souhrn.zakladCenaPredZaokr : x.souhrn.zakladNaklad + x.souhrn.zakladMarze);
      o.n = l.length; o.ks = l.map(s => s.ks); o.rezim = rezimViceSachet(d.ock);
      o.U = U.map(x => Math.round(x)); o.single1 = Math.round(singles[0].souhrn.zakladCena);
      o.zaklad = r.souhrn.zakladCena; o.priplatky = r.souhrn.priplatkyCena; o.naklad = Math.round(r.souhrn.zakladNaklad);
      const sumU = U.reduce((a, x, i) => a + x * l[i].ks, 0);
      o.ocek = d.ock.fixes === false || !o.rezim ? o.single1 : Math.ceil(sumU / 1000 - 1e-9) * 1000;
      o.ocekNaklad = Math.round(d.ock.fixes === false || !o.rezim ? singles[0].souhrn.zakladNaklad : singles.reduce((a, x, i) => a + x.souhrn.zakladNaklad * l[i].ks, 0));
      o.rozpis = r.sachty ? r.sachty.map(s => s.cenaRozpis) : null;
      o.rozpisSum = o.rozpis ? o.rozpis.reduce((a, x) => a + x, 0) : null;
      /* součet řádků sekcí = souhrnný náklad základu? (kontrola slučování) */
      let sek = 0; Object.keys(r.sekce || {}).forEach(k => (r.sekce[k] || []).forEach(x => { sek += +x.naklad || 0; }));
      let sek1 = 0; singles.forEach((x, i) => Object.keys(x.sekce || {}).forEach(k => (x.sekce[k] || []).forEach(y => { sek1 += (+y.naklad || 0) * (d.ock.fixes === false || !o.rezim ? (i === 0 ? 1 : 0) : l[i].ks); })));
      o.sekceSum = Math.round(sek); o.sekceOcek = Math.round(sek1);
      const cz = cenaNabidkyOck(r, d.sleva || {}, d.zaokr); o.cena = cz && cz.cena;
      /* dokumenty */
      try {
        const nd = nabidkaData(ZAK, v, JEKLY, 'cz'); const ph = nd.placeholders; const s = JSON.stringify(ph);
        o.ph_vady = vady(s); o.ph_celkem = kcNum(ph.CENA_BEZ_DPH_CELKEM); o.ph_cena = kcNum(ph.CENA_BEZ_DPH); o.ph_pred = kcNum(ph.CENA_PRED_SLEVOU);
        o.ph_pocet = ph.POCET_SACHET_CELKEM || ''; o.ph_variant = ph.POCET_VARIANT || '';
        const sa = nd.sachty || (nd.data && nd.data.sachty);
        o.sachty = sa ? sa.map(x => ({ n: x.nazevTisk, ks: x.ks, c: kcNum(x.cena) })) : null;
        o.sachtySum = sa ? sa.reduce((a, x) => a + (kcNum(x.cena) || 0), 0) : null;
      } catch (e) { o.ph_chyba = e.message.slice(0, 150); }
      try { const k = kontrolyProved(Object.assign({ jenProj: false, nast: NAST, jazyk: 'cz' }, kontrolyCtxAkt())); o.kon = Array.from(new Set((k.nalezy || []).map(n => n.kod))).filter(x => x !== 'kapitoly').sort().join(','); o.brani = k.brani ? 1 : 0; } catch (e) { o.kon = 'CHYBA ' + e.message.slice(0, 80); }
      try { o.zabrana = dokumentZabrana('nabidka', v) || ''; } catch (e) { o.zabrana = 'CHYBA ' + e.message; }
      try { const kd = kryciData(ZAK, v, JEKLY, 'bo'); const kt = kryciData(ZAK, v, JEKLY, 'techdata'); o.kryci_vady = vady(JSON.stringify(kd)) + vady(JSON.stringify(kt));
        o.kryci_radku = (kd.sekce || []).reduce((a, s) => a + ((s.radky || []).length), 0); } catch (e) { o.kryci_vady = 'CHYBA ' + e.message.slice(0, 100); }
      try { const nd2 = nabidkaData(ZAK, v, JEKLY, 'cz'); const nw = nwBloky(nd2, 'cz', { foto: '' }); o.nahled_vady = vady(JSON.stringify(nw)); } catch (e) { o.nahled_vady = 'CHYBA ' + e.message.slice(0, 100); }
      try { const ph = nabidkaData(ZAK, v, JEKLY, 'cz').placeholders; o.priplatkyText = String(ph.PRIPLATKY_TEXT || ph.PRIPLATKY || '').length; o.engineering = /ENGINEERING|Engineering/.test(JSON.stringify(r.priplatky || r.sekce || '')) ? 1 : 0; } catch (e) { }
      try { const kl = klonujVariantu(ZAK, v.id, { aktivovat: false }); const rk = kl ? vypocetZ(kl, JEKLY) : null; o.klon = rk && rk.souhrn.zakladCena === r.souhrn.zakladCena && JSON.stringify(sachtyZ(kl.data.ock).map(s => s.ks)) === JSON.stringify(o.ks) ? 1 : 0; if (kl) ZAK.varianty = ZAK.varianty.filter(x => x !== kl); } catch (e) { o.klon = 'CHYBA ' + e.message.slice(0, 80); }
      /* Word */
      for (const [key, L] of [['cz', 'cz'], ['de', 'de'], ['en', 'en']]) {
        try {
          const t = await docText('nabidka', key, v, L);
          const cel = o.ph_celkem != null ? o.ph_celkem : o.ph_cena;
          const nazvy = (o.sachty || []).map(x => x.n.split(',')[0]);
          o['w_' + key] = { ok: 1, vady: vady(t), len: t.length, nazvy: nazvy.length ? nazvy.filter(n => L === 'cz' ? t.indexOf(n) >= 0 : true).length + '/' + nazvy.length : '-', celkem: cel != null && t.replace(/[\s.\u00a0]/g, '').indexOf(String(Math.round(cel)) + ',') >= 0 ? 1 : 0, ks: o.ph_pocet ? (new RegExp(o.ph_pocet + ' (ks|Stk|pcs|pce)').test(t) ? 1 : 0) : '-', ukazka: (t.match(/[^\n]*(celkem|insgesamt|Gesamt)[^\n]*/i) || [''])[0].slice(0, 120) };
        } catch (e) { o['w_' + key] = { ok: 0, chyba: e.message.slice(0, 160) }; }
      }
      for (const L of ['cz', 'de', 'en']) { try { const t = await docText('sod', 'sod_' + L, v, L); const nazvy = (o.sachty || []).map(x => x.n.split(',')[0]); o['w_sod_' + L] = { vady: vady(t), len: t.length, tecky: (t.match(/……/g) || []).length, sachta: /Šachta \d/.test(t) && L !== 'cz' ? 1 : 0, nazvy: L === 'cz' && nazvy.length ? nazvy.filter(n => t.indexOf(n) >= 0).length + '/' + nazvy.length : '-' }; } catch (e) { o['w_sod_' + L] = { chyba: e.message.slice(0, 150) }; } }
      /* zámek a kulatá cesta */
      try {
        const zm = zamekPoTisku('nabidka', v.id, { zdroj: 'server', typ: 'nabidka', verze: 15, otisk: 'x', nazev: 'Sablona_NABIDKA_CN_v18.docx' }); o.zamek = zm && zm.cislo ? 1 : 0;
        const ex = JSON.parse(JSON.stringify(ZAK)); const vid = v.id;
        ZAK = importZakazka(ex); syncVarianta(); const v2 = ZAK.varianty.find(x => x.id === vid);
        const ov = zamekOvereni(v2, JEKLY, 'cloud'); o.overeni = ov ? ov.stav + '/' + ov.rozdilu : '-';
        const r2 = vypocetZ(v2, JEKLY); o.kolo = r2.souhrn.zakladCena === o.zaklad ? 1 : 0;
      } catch (e) { o.zamek = 'CHYBA ' + e.message.slice(0, 120); }
    } catch (e) { o.chyba = e.message + ' @ ' + (e.stack || '').split('\n')[1]; }
    res[u.id] = o;
  }
  return res;
}, { zak: exp.zak, ulohy, SAB });
fs.writeFileSync(VYSTUP, JSON.stringify({ chyby: chyby.slice(0, 50), vysledky: out }, null, 0));
console.log(JSON.stringify({ chyby: chyby.length, n: Object.keys(out).length }));
await b.close();
