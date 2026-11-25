/* Kolo 59 — nová kalkulace (ER) × víc šachet, jádro v Node nad TEST zakázkami a ceníkem testu.
 * node er_vs.js <src> <export.json> → JSON na stdout (bez cen: jen počty a příznaky).
 *  E1 engineering: u nové kalkulace jeden řádek příplatků s množstvím 1 bez ohledu na počet šachet a ks (#757)
 *  E2 výstup ze zaměření: množství = Σ ks šachet (K58-I1)
 *  E3 šachta bez opláštění (K58-I2): v její samostatné kalkulaci chybí plastové kotvy, cestovné a čištění opláštění;
 *     šachta s opláštěním je má
 *  E4 #767: příplatek zaškrtnutý jen v šachtě 2 je v nabídce a jeho částka = jen šachty, které ho mají
 *  E5 stará kalkulace se stejnými šachtami: engineering v Režii, beze změny proti ceně z jednotlivých šachet */
'use strict';
const path = require('path'), fs = require('fs');
const [SRC, EXP] = process.argv.slice(2);
const ZV = require(path.join(__dirname, '..', 'zlata_vs.js'));
ZV.pevneHodiny();
for (const f of ZV.CORE) { const p = path.join(SRC, f); if (!fs.existsSync(p)) continue; const m = require(p); if (m && typeof m === 'object') Object.assign(global, m); }
const E = JSON.parse(fs.readFileSync(EXP, 'utf8'));
const J = E.glob.JEKLY;
global.DEFAULT_CENIK = E.glob.DEFAULT_CENIK; global.DEFAULT_CENIK_PROJ = E.glob.DEFAULT_CENIK_PROJ;
const kop = x => JSON.parse(JSON.stringify(x));
const C = Object.keys(E.zak).filter(k => / - K28-C\d+$/.test(k)).sort();
const radky = r => { const out = []; Object.keys(r.sekce || {}).forEach(s => (r.sekce[s] || []).forEach(x => out.push(Object.assign({ sekce: s }, x)))); return out; };
const pripl = r => (r.priplatky || []);
const nova = z => { z.kalkVerze = 2; z.priplatkyVynechat = ['vsgFolie', 'skn', 'engineering']; return z; };
const bezOpl = (z, c) => { const st = oplasteniStenyVychozi(z, c); Object.keys(st).forEach(k => { st[k] = { odM: 0, pasy: [{ typ: 'bez', doM: null }] }; }); z.oplasteni = { rezim: 'poStenach', steny: st }; Object.assign(z, { nadDvermi: 'bez', bokyDveri: 'bez', svetlikNadDvermi: false, svetlikyBoky: 0 }); return z; };
const out = { E1: {}, E2: {}, E3: {}, E4: {}, E5: {}, chyby: [] };
const inc = (o, k) => { o[k] = (o[k] || 0) + 1; };
for (let i = 0; i < 40; i++) {
  try {
    const zak = importZakazka(kop(E.zak[C[(i * 7) % C.length]].z));
    const v = zak.varianty.find(x => x.id === zak.aktivni) || zak.varianty[0]; const d = v.data;
    const z2 = kop(E.zak[C[(i * 7 + 3) % C.length]].z); const zad2 = (z2.varianty.find(x => x.id === z2.aktivni) || z2.varianty[0]).data.ock.zadani;
    const ks1 = 1 + (i % 3), ks2 = 1 + (i % 4), nNova = i % 2 === 0;
    d.ock.fixes = true; d.ock.ks = ks1;
    const zA = kop(d.ock.zadani), zB = kop(zad2);
    if (nNova) { nova(zA); nova(zB); }
    if (i % 5 === 0) bezOpl(zB, d.cenik);
    d.ock.zadani = zA; d.ock.dalsi = [{ id: 's2', nazev: 'Šachta 2', ks: ks2, zadani: zB }];
    const r = vypocetZ(v, J);
    const eng = pripl(r).filter(p => p.key === 'engineering');
    const vz = radky(r).filter(x => /VÝSTUP ZE ZAMĚŘENÍ/i.test(x.nazev || ''));
    if (nNova) {
      inc(out.E1, eng.length === 1 && +eng[0].mnozstvi === 1 ? 'OK' : 'CHYBA ' + eng.length + '×/' + (eng[0] && eng[0].mnozstvi));
      inc(out.E2, vz.length === 1 && Math.abs(+vz[0].mnozstvi - (ks1 + ks2)) < 1e-9 ? 'OK' : 'CHYBA ' + vz.map(x => x.mnozstvi).join('+') + ' vs ' + (ks1 + ks2));
      if (i % 5 === 0) {
        const s2 = vypocet(zB, d.cenik, J, true), s1 = vypocet(zA, d.cenik, J, true);
        const mn = (rr, re) => (rr.sekce.oplasteni || []).filter(x => re.test(x.origNazev || x.nazev || '')).reduce((a, x) => a + (+x.mnozstvi || 0), 0);
        const tri = rr => mn(rr, /PLASTOVÉ KOTVY/) + mn(rr, /CESTOVNÍ NÁKLADY/) + mn(rr, /^ČIŠTĚNÍ/);
        inc(out.E3, ((+s2.oplasteni.plochaCelkem || 0) === 0 ? 'plocha 0' : 'plocha>0') + (tri(s2) === 0 ? ', bez kotev/cestovného/čištění' : ', MÁ kotvy/cestovné/čištění') + (tri(s1) > 0 ? '; šachta s opl. je má' : '; šachta s opl. NEMÁ'));
      }
    } else {
      inc(out.E5, eng.length === 0 ? 'OK (engineering ne v příplatcích)' : 'CHYBA');
    }
    /* E4 #767: šachta 1 bez příplatků, šachta 2 jen s jedním příplatkem (priplatkyVynechat) */
    const vsech = pripl(vypocet(zB, d.cenik, J, true)).map(p => p.key).filter(k => k && k !== 'engineering');
    if (vsech.length) {
      const klic = vsech[i % vsech.length];
      const v2 = kop(v); v2.data.ock.zadani.priplatkyVynechat = vsech.concat(nNova ? ['engineering'] : []); v2.data.ock.dalsi[0].zadani.priplatkyVynechat = vsech.filter(k => k !== klic).concat(nNova ? ['engineering'] : []);
      const r2 = vypocetZ(v2, J);
      const radek = (r2.priplatky || []).find(p => p.key === klic);
      const ns = (nabidkaData(zak, v2, J, 'cz').priplatky || []);
      const castka = t => +String(t).replace(/[^0-9,]/g, '').replace(',', '.');
      const vNab = radek && ns.find(x => String(x.nazev).toUpperCase() === String(radek.nazev).toUpperCase());
      const s2r = (vypocet(v2.data.ock.dalsi[0].zadani, d.cenik, J, true).priplatky || []).find(p => p.key === klic);
      const ocek = s2r ? s2r.sMarzi * ks2 : null;
      const zaokr = x => Math.ceil(x / 1000 - 1e-9) * 1000;
      const sedi = vNab && ocek != null && (Math.abs(castka(vNab.cena) - ocek) <= 1 || castka(vNab.cena) === zaokr(ocek));
      inc(out.E4, (vNab ? 'v nabídce' : 'NENÍ v nabídce') + (vNab ? (sedi ? ', částka = šachta 2 × ks' : ', částka JINÁ') : ''));
    }
  } catch (e) { out.chyby.push(i + ': ' + e.message.slice(0, 160)); }
}
console.log(JSON.stringify(out));
