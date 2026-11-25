/* Kolo 59 – VARIANTY VÍC ZÁKAZNÍKŮ (VZ) nad TEST zakázkami, totéž nad testem i main.
 * node hvz2.mjs <dist.html> <export.json> <sablony_dir> <vystup.json> [od] [do] [word_kazda_n]
 * Scénáře na každé zakázce (jen v paměti, nic se neukládá):
 *  T3  tři zákazníci: B sdílená varianta, C vlastní (klon) — dokumenty každého pohledu
 *      (CN CZ+DE, SoD, krycí list BO, plná moc), únik údajů mezi všemi třemi, cena, písmeno,
 *      podklad Pipedrive (#673) = podklad bez dalších zákazníků, kulatá cesta JSON
 *  VY  výměna řídícího na B: B tiskne svoje údaje, z1 svoje, žádný únik; Pipedrive za B
 *  OD  odstranění C (se smazáním vlastní varianty) a B → zakázka jako před přidáním
 *  IC  IČO s úvodní nulou = duplicita (#674) — přidání odmítnuto
 *  MX  10 dalších zákazníků — desátý odmítnut (strop 9)
 *  VC  vlastní varianta C se změnou marže: cena C jiná, z1 a B beze změny
 *  ZT  sdílený název varianty nese jméno B → zábrana tisku pro z1; PROJ pro B zábrana; SoD pro B před odesláním zábrana
 *  VS  víc šachet + víc zákazníků: cena B = cena z1, rozpis šachet stejný, bez úniku
 *  W   Word CN CZ/DE/EN a plná moc z pohledu B a C (každá n-tá zakázka): vady, únik v textu dokumentu */
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [, , DIST, EXP, SABD, VYSTUP, OD, DO, WN] = process.argv;
const exp = JSON.parse(fs.readFileSync(EXP, 'utf8'));
const klice = Object.keys(exp.zak).sort().slice(+(OD || 0), +(DO || 9999));
const zak = {}; klice.forEach(k => { zak[k] = exp.zak[k]; });
const rd = f => fs.readFileSync(SABD + '/' + f + '.docx').toString('base64');
const SAB = { cz: rd('nabidka'), de: rd('nabidka_de'), en: rd('nabidka_en'), pm: rd('plnaMoc') };
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
const chyby = [];
p.on('pageerror', e => chyby.push('pageerror: ' + e.message)); p.on('crash', () => { console.log('RENDERER CRASH'); process.exit(3); });
await p.goto('file://' + DIST);
await p.waitForFunction(() => typeof NAST !== 'undefined' && typeof render === 'function' && typeof vzPridej === 'function', null, { timeout: 30000 });
await p.waitForTimeout(500);
await p.evaluate((g) => {
  window.potvrd = () => Promise.resolve(true); window.hlaska = () => Promise.resolve(); window.dotaz = (t, v) => Promise.resolve(v == null ? '' : v);
  const N = g.glob.NAST; Object.keys(N).forEach(k => { NAST[k] = JSON.parse(JSON.stringify(N[k])); });
  NAST.jeAdmin = true; NAST.nahledRole = '';
  Object.keys(DEFAULT_CENIK).forEach(k => delete DEFAULT_CENIK[k]); Object.assign(DEFAULT_CENIK, g.glob.DEFAULT_CENIK);
  CENIK_ZAHR.ceny = g.glob.CENIK_ZAHR.ceny || {}; CENIK_ZAHR.jenZahr = g.glob.CENIK_ZAHR.jenZahr || {};
  Object.assign(KATALOG, g.glob.KATALOG);
  Object.keys(JEKLY).forEach(k => delete JEKLY[k]); Object.assign(JEKLY, g.glob.JEKLY);
  try { const s = g.api['/api/slovnik']; if (s && s.db && s.db.platny) onlineSlovnikPoloz(s.db.platny.hesla); } catch (e) { }
  if (typeof ONLINE_STAV !== 'undefined') ONLINE_STAV.funkce = { viceSachet: true, viceZakazniku: true };
}, { glob: exp.glob, api: exp.api });

const vysledky = await p.evaluate(async ({ zak, SAB, WN }) => {
  const ZAK_B = { objednatel: 'Kanárek Druhý s.r.o.', adresaObjednatele: 'Kanárkova 77, 199 99 Kanárkov', ico: '99887766', dic: 'CZ99887766', kontakt: 'kanarek.druhy@priklad.cz',
    zastupci: { smluvniJmeno: 'Karel Kanárek', smluvniEmail: 'karel.kanarek@priklad.cz', smluvniTel: '+420 999 888 777' } };
  const ZAK_C = { objednatel: 'Sýkora Třetí a.s.', adresaObjednatele: 'Sýkorova 3, 288 88 Sýkorov', ico: '88776655', dic: 'CZ88776655', kontakt: 'sykora.treti@priklad.cz',
    zastupci: { smluvniJmeno: 'Simona Sýkorová', smluvniEmail: 'simona.sykorova@priklad.cz', smluvniTel: '+420 888 777 666' } };
  const TXT_B = ['Kanárek Druhý', 'Kanárkova 77', '99887766', 'kanarek.druhy@', 'Karel Kanárek', '999 888 777'];
  const TXT_C = ['Sýkora Třetí', 'Sýkorova 3', '88776655', 'sykora.treti@', 'Simona Sýkorová', '888 777 666'];
  const PEVNE = { kdo: 'sonda@priklad.cz', kdy: '2026-11-25T10:00:00.000Z' };
  const kop = x => JSON.parse(JSON.stringify(x));
  const vady = t => (String(t).match(/NaN|undefined|Infinity|\[object/g) || []).length;
  const b64 = s => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  const nb = s => String(s == null ? '' : s).replace(/[  ]/g, ' ');
  const najdi = (s, seznam) => seznam.filter(t => s.indexOf(t) >= 0);
  const dok = (z, v) => {
    const o = {}; const proj = !!z.jenProj;
    try { o.cz = proj ? nabidkaProjData(z, v, 'cz').placeholders : nabidkaData(z, v, JEKLY, 'cz').placeholders; } catch (e) { o.chyba = 'CN ' + e.message; }
    if (!proj) { try { o.de = nabidkaData(z, v, JEKLY, 'de').placeholders; } catch (e) { o.chybaDe = e.message; } }
    try { o.sod = (proj ? DOKUMENTY.sodProj : DOKUMENTY.sod).builder(z, v, JEKLY, 'cz').placeholders; } catch (e) { o.chybaSod = e.message; }
    try { o.kd = proj ? kryciProjData(z, v, JEKLY, 'bo') : kryciData(z, v, JEKLY, 'bo'); } catch (e) { o.chybaKd = e.message; }
    try { o.pm = plnaMocData(z, v).placeholders; } catch (e) { o.chybaPm = e.message; }
    return o;
  };
  const cena = (d, proj) => d.cz ? String(proj ? d.cz.PROJ_CELKEM_BEZ_DPH : d.cz.CENA_BEZ_DPH) : '';
  const cislo = d => d.cz ? String(d.cz.CISLO_NABIDKY || d.cz.CISLO || '') : '';
  const ridiciTexty = z0 => [z0.objednatel, z0.adresaObjednatele, z0.ico, z0.dic, z0.kontakt].concat(Object.values(z0.zastupci || {}))
    .map(x => String(x || '').trim()).filter(x => x.length >= 5 && !/^(—|-|\.+|…+)$/.test(x) && JSON.stringify(NAST.firma || {}).indexOf(x) < 0);
  const pdn = z => { try { const r = pdnPodklad(z, JEKLY, { viceZakazniku: true }); return JSON.stringify(r.strany); } catch (e) { return 'CHYBA ' + e.message; } };
  const docText = async (key, typ, z, v, L) => { tiskJazykNastav(L); const zz = ZAK; ZAK = z; try { const res = await dokumentVygeneruj(typ, b64(SAB[key]), z, v, JEKLY, L); const zip = await zipPrecti(new Uint8Array(await res.blob.arrayBuffer())); const xml = new TextDecoder().decode(zip.find(x => x.nazev === 'word/document.xml').data); return nb(xml.replace(/<w:tab\/>/g, ' ').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')); } finally { tiskJazykNastav(''); ZAK = zz; } };
  const pohledDok = (k, id, varId) => { const pp = vzTiskPohled(k, id, varId); const vv = vzTiskVarianta(pp, varId); return { pp, vv, d: vv ? dok(pp, vv) : null }; };
  const out = {};
  let poradi = 0;
  for (const c of Object.keys(zak)) {
    const o = { c }; poradi++;
    try {
      const z0 = importZakazka(kop(zak[c].z)); ZAK = z0; syncVarianta();
      const proj = !!z0.jenProj; o.proj = proj ? 1 : 0;
      const v0 = aktivniVarianta(z0);
      const d0 = dok(z0, v0); const s0 = JSON.stringify(d0);
      o.cena0 = cena(d0, proj); o.cislo0 = cislo(d0); o.vady0 = vady(s0);
      const RID = ridiciTexty(z0); o.ridiciN = RID.length;
      const pdn0 = pdn(z0);
      /* ---------- T3 ---------- */
      const k = kop(z0);
      const pB = vzPridej(k, ZAK_B, Object.assign({ vlastni: false }, PEVNE));
      const pC = vzPridej(k, ZAK_C, Object.assign({ vlastni: true }, PEVNE));
      const t3 = {};
      if (!pB.ok || !pC.ok) t3.chyba = (pB.chyba || '') + ' | ' + (pC.chyba || '');
      else {
        const idB = pB.zakaznik.id, idC = pC.zakaznik.id, varC = pC.zakaznik.varianta;
        t3.pismena = pB.zakaznik.pismeno + pC.zakaznik.pismeno;
        const P1 = pohledDok(k, vzRidiciId(k), v0.id), PB = pohledDok(k, idB, v0.id), PC = pohledDok(k, idC, varC);
        const s1 = JSON.stringify(P1.d), sB = JSON.stringify(PB.d), sC = JSON.stringify(PC.d);
        t3.z1Shoda = s1 === s0 ? 1 : 0;
        if (!t3.z1Shoda) t3.z1Rozdil = Object.keys(Object.assign({}, d0.cz, P1.d.cz)).filter(x => JSON.stringify(d0.cz[x]) !== JSON.stringify(P1.d.cz[x])).slice(0, 6);
        t3.z1Unik = najdi(s1, TXT_B.concat(TXT_C));
        t3.cenaB = cena(PB.d, proj) === o.cena0 ? 1 : 0; t3.cenaC = cena(PC.d, proj) === o.cena0 ? 1 : 0;
        t3.cisloB = cislo(PB.d).indexOf('-' + pB.zakaznik.pismeno) >= 0 ? 1 : 0; t3.cisloC = cislo(PC.d).indexOf('-' + pC.zakaznik.pismeno) >= 0 ? 1 : 0;
        t3.maB = TXT_B.slice(0, 3).every(t => sB.indexOf(t) >= 0) ? 1 : 0; t3.maC = TXT_C.slice(0, 3).every(t => sC.indexOf(t) >= 0) ? 1 : 0;
        t3.unikB = najdi(sB, RID.concat(TXT_C)); t3.unikC = najdi(sC, RID.concat(TXT_B));
        t3.vady = vady(sB) + vady(sC);
        t3.chybyDok = [PB.d, PC.d].map(d => [d.chyba, d.chybaDe, d.chybaSod, d.chybaKd, d.chybaPm].filter(Boolean).join(';')).filter(Boolean);
        t3.pdn = pdn(k) === pdn0 ? 1 : 0;
        try { const kk = importZakazka(kop(k)); t3.kolo = vzZakaznici(kk).length === 3 && JSON.stringify(pohledDok(kk, idC, varC).d) === sC && JSON.stringify(pohledDok(kk, idB, v0.id).d) === sB ? 1 : 0; } catch (e) { t3.kolo = 'CHYBA ' + e.message.slice(0, 80); }
        try { t3.tvar = (vzTvarProblemy(k) || []).length; } catch (e) { t3.tvar = 'CHYBA ' + e.message.slice(0, 80); }
        /* ---------- W: Word z pohledu B a C ---------- */
        if (!proj && WN && (poradi - 1) % WN === 0) {
          const w = {};
          for (const [kdo, P, cizi] of [['B', PB, RID.concat(TXT_C)], ['C', PC, RID.concat(TXT_B)]]) {
            for (const L of ['cz', 'de', 'en']) {
              try { const t = await docText(L, 'nabidka', P.pp, P.vv, L); w[kdo + L] = { vady: vady(t) + (t.match(/\{\{[A-Z_0-9#/]+\}\}/g) || []).length, unik: najdi(t, cizi), ma: (kdo === 'B' ? TXT_B : TXT_C).slice(0, 1).every(x => t.indexOf(x) >= 0) ? 1 : 0, len: t.length }; }
              catch (e) { w[kdo + L] = { chyba: e.message.slice(0, 120) }; }
            }
            try { const t = await docText('pm', 'plnaMoc', P.pp, P.vv, 'cz'); w[kdo + 'pm'] = { vady: vady(t), unik: najdi(t, cizi), ma: (kdo === 'B' ? TXT_B : TXT_C).slice(0, 1).every(x => t.indexOf(x) >= 0) ? 1 : 0 }; }
            catch (e) { w[kdo + 'pm'] = { chyba: e.message.slice(0, 120) }; }
          }
          o.W = w;
        }
        /* ---------- VY: výměna řídícího ---------- */
        const ky = kop(k); const vy = {};
        const rv = vzVymenRidiciho(ky, idB);
        if (!rv.ok) vy.chyba = rv.chyba;
        else {
          vy.ridici = vzRidiciId(ky) === idB ? 1 : 0;
          const NB = pohledDok(ky, idB, v0.id), N1 = pohledDok(ky, 'z1', v0.id);
          const sNB = JSON.stringify(NB.d), sN1 = N1.d ? JSON.stringify(N1.d) : '';
          vy.maB = TXT_B.slice(0, 3).every(t => sNB.indexOf(t) >= 0) ? 1 : 0;
          vy.unikVB = najdi(sNB, RID.concat(TXT_C)); vy.unikVz1 = najdi(sN1, TXT_B.concat(TXT_C));
          vy.z1Data = RID.length ? (RID.slice(0, 2).every(t => sN1.indexOf(t) >= 0) ? 1 : 0) : '-';
          vy.cena = cena(NB.d, proj) === o.cena0 && cena(N1.d || {}, proj) === o.cena0 ? 1 : 0;
          const pv = pdn(ky); vy.pdnB = TXT_B.slice(0, 1).every(t => pv.indexOf(t) >= 0) || proj ? 1 : 0; vy.pdnUnik = najdi(pv, RID.concat(TXT_C));
          vy.pismena = vzZakaznici(ky).map(z => z.id + ':' + (z.pismeno || '-')).join(',');
        }
        o.VY = vy;
        /* ---------- OD: odstranění ---------- */
        const ko = kop(k); const od = {};
        const r1 = vzOdstran(ko, idC, { smazatVariantu: true }); const r2 = r1.ok ? vzOdstran(ko, idB, {}) : r1;
        od.ok = r1.ok && r2.ok ? 1 : 0; od.smazana = r1.smazanaVarianta ? 1 : 0;
        const bezP = x => { const y = kop(x); delete y.priponaMax; return JSON.stringify(y); }; od.zpet = bezP(ko) === bezP(z0) ? 1 : 0; od.priponaMax = ko.priponaMax !== z0.priponaMax ? 1 : 0;
        if (!od.zpet) od.rozdil = Object.keys(Object.assign({}, ko, z0)).filter(x => JSON.stringify(ko[x]) !== JSON.stringify(z0[x])).slice(0, 6);
        if (!od.ok) od.chyba = (r1.chyba || '') + (r2.chyba || '');
        o.OD = od;
        /* ---------- VC: vlastní varianta s jinou marží ---------- */
        const kv = kop(k); const vc = {};
        const vC = kv.varianty.find(v => String(v.id) === String(varC));
        if (vC && !proj && vC.data && vC.data.cenik) {
          vC.data.cenik.marze = (+vC.data.cenik.marze || 0) + 0.05;
          const PC2 = pohledDok(kv, idC, varC), P12 = pohledDok(kv, 'z1', v0.id), PB2 = pohledDok(kv, idB, v0.id);
          vc.cenaCJina = cena(PC2.d, proj) !== o.cena0 ? 1 : 0; vc.z1 = cena(P12.d, proj) === o.cena0 ? 1 : 0; vc.B = cena(PB2.d, proj) === o.cena0 ? 1 : 0;
        } else vc.preskoceno = 1;
        o.VC = vc;
        /* ---------- ZT: zábrany tisku ---------- */
        const zt = {};
        const kz = kop(k); const vz = kz.varianty.find(v => String(v.id) === String(v0.id));
        zt.z1Pred = vzTiskZabrana(kz, 'z1', v0.id, 'nabidka') ? 1 : 0;
        vz.nazev = 'Varianta pro Kanárek Druhý';
        zt.z1Nazev = vzTiskZabrana(kz, 'z1', v0.id, 'nabidka') ? 1 : 0;
        zt.projB = vzTiskZabrana(k, idB, v0.id, 'nabidkaProj') ? 1 : 0;
        zt.projZ1 = vzTiskZabrana(k, 'z1', v0.id, 'nabidkaProj') ? 1 : 0;
        zt.sodB = vzTiskZabrana(k, idB, v0.id, 'sod') ? 1 : 0;
        zt.cizVar = vzTiskZabrana(k, idB, varC, 'nabidka') ? 1 : 0;
        o.ZT = zt;
      }
      o.T3 = t3;
      /* ---------- IC: IČO s úvodní nulou ---------- */
      { const ki = kop(z0); const ico = /^\d{8}$/.test(String(ki.ico || '').replace(/\s/g, '')) ? String(ki.ico).replace(/\s/g, '') : (ki.ico = '27182818');
        const r = vzPridej(ki, Object.assign({}, ZAK_B, { ico: '0' + ico, dic: '' }), PEVNE); const r2 = vzPridej(kop(ki), Object.assign({}, ZAK_B, { ico: ico.slice(0, 2) + ' ' + ico.slice(2), dic: '' }), PEVNE);
        o.IC = (r.ok ? 'PŘIJATO' : 'odmítnuto') + '/' + (r2.ok ? 'PŘIJATO' : 'odmítnuto'); }
      /* ---------- MX: strop ---------- */
      const km = kop(z0); let ok = 0, posledni = '';
      for (let i = 0; i < 10; i++) { const r = vzPridej(km, { objednatel: 'Zákazník ' + i + ' s.r.o.', ico: String(70000000 + i * 11) }, Object.assign({ vlastni: false }, PEVNE)); if (r.ok) ok++; else posledni = r.chyba; }
      o.MX = ok + (posledni ? '/odmítnut' : '/bez stropu');
      /* ---------- VS: víc šachet + víc zákazníků ---------- */
      if (!proj) {
        const ks = kop(z0); const vs = {};
        const vv = ks.varianty.find(v => String(v.id) === String(v0.id));
        vv.data.ock.fixes = true;
        vv.data.ock.dalsi = [{ id: 's2', nazev: 'Šachta 2', ks: 2, zadani: kop(vv.data.ock.zadani) }];
        vv.data.ock.dalsi[0].zadani.zdvih = (+vv.data.ock.dalsi[0].zadani.zdvih || 10) + 3;
        const d1 = dok(ks, vv); const cena1 = cena(d1, false);
        const r = vzPridej(ks, ZAK_B, Object.assign({ vlastni: false }, PEVNE));
        if (r.ok) {
          const PB = pohledDok(ks, r.zakaznik.id, vv.id); const sB = JSON.stringify(PB.d);
          vs.cena = cena(PB.d, false) === cena1 ? 1 : 0; vs.jinaNezJedna = cena1 !== o.cena0 ? 1 : 0;
          vs.sachty = PB.d.cz && d1.cz && PB.d.cz.POCET_SACHET_CELKEM === d1.cz.POCET_SACHET_CELKEM ? 1 : 0;
          vs.unik = najdi(sB, RID); vs.vady = vady(sB);
        } else vs.chyba = r.chyba;
        o.VS = vs;
      }
    } catch (e) { o.chyba = e.message + ' @ ' + (e.stack || '').split('\n')[1]; }
    out[c] = o;
  }
  return out;
}, { zak, SAB, WN: +(WN || 0) });
fs.writeFileSync(VYSTUP, JSON.stringify({ chyby: chyby.slice(0, 30), vysledky }));
console.log(JSON.stringify({ chyby: chyby.length, n: Object.keys(vysledky).length }));
await b.close();
