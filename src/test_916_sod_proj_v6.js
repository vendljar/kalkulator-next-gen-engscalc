/* #916 SOD1 — SoD PROJ v6: rozsah odkazem na nabídku, termíny všech činností
 * a test shody sekcí nabídka × objednávka × smlouva (J. V. 16. 12. 2026).
 *
 * Podnět D. Sikory (e-maily 9.–10. 12.): smlouva PROJ znala jen 5 z 9 sekcí
 * kalkulace (studie, projednání s OPP, kolaudace a geodet do ní nešly), ale
 * plán plateb je znal — platby tak visely bez rozsahu. Šablona v6 má bloky
 * CIN_STUDIE, CIN_PROJEDNANI, CIN_KOLAUDACE, CIN_GEODET v čl. III a termín DPZ
 * „do 12 týdnů od {{SODP_DPZ_OD}}". Hlídá:
 *  1) shodu sekcí: každá sekce nabídky PROJ (NABIDKA_PROJ_SEKCE) i plánu plateb
 *     (PLAN_PROJ_SEKCE) má činnost smlouvy; nabídka, objednávka i smlouva
 *     (šablona v6) nesou pro zakázku se všemi sekcemi tytéž činnosti,
 *  2) builder: u šablony v6 jdou do `blokyPryc` jen nenabízené bloky, nové
 *     činnosti jsou ve výčtu rozsahu; u šablony v5 (bez nových bloků) je
 *     výstup beze změny (žádný cizí blok — ten by dokument zastavil),
 *  3) SODP_DPZ_OD: s projednáním od stanoviska OPP, jinak od výstupů ze
 *     zaměření, bez zaměření od předání podkladů; bez DPZ se neplní,
 *  4) vygenerovaná SoD PROJ ze syntetické v6: čl. III nese jen nabízené
 *     činnosti, termín DPZ vyplněný, žádné {{…}} ani tečky.
 * Pojistka: před opravou selže 1) (studie, projednání, kolaudace, geodet
 * nemají činnost), 2) (nové bloky nejdou pryč → zůstanou v dokumentu)
 * a 3) (SODP_DPZ_OD se neplní → tečky).
 *
 * Spuštění: cd src && node test_916_sod_proj_v6.js */
const fs = require('fs');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
nacti('./preklad.js');
const dg = nacti('./docxgen.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
['./techspec.js', './sleva.js', './zaokrouhleni.js', './firma.js', './zpracovatel.js', './plan_plateb.js', './podminky.js'].forEach(nacti);
const NP = nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
nacti('./zamek.js'); nacti('./kryci.js'); nacti('./kryci_proj.js'); nacti('./nazvy_souboru.js'); nacti('./kontroly.js');
const DK = nacti('./dokumenty.js');
nacti('./nabidka.js');
const O = nacti('./objednavka_proj.js');
const sod = nacti('./sod.js');
const JEKLY = JSON.parse(fs.readFileSync(__dirname + '/jekly.json', 'utf8'));

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : (typeof info === 'string' ? info.slice(0, 600) : JSON.stringify(info))); } };

global.NAST = { firma: global.firmaDefault() };
const zakazka = (sekce) => {
  const z = zk.novaZakazka(); z.cislo = '2026 - OVP - CN - 0916';
  Object.assign(z.projHlavicka, { cislo: '2026 OVP CN 0916', objednatel: 'SVJ Zkušební 916', adresa: 'Zkušební 916, Zkušebín', nazevAkce: 'Zkušební projekce — SoD v6' });
  const v = z.varianty[0];
  v.data.proj.cenik = ZC.zkusebniCenikProj();
  /* zkušební ceník projednání ani geodeta neoceňuje — smyšlené ceny v ceníku varianty */
  v.data.proj.cenik.fixy = Object.assign({}, v.data.proj.cenik.fixy, { pamatkari: 5000, geodet: 5000 });
  v.data.proj.zadani.sekce.forEach(s => (s.polozky || []).forEach(p => { p.vyrazeno = sekce.indexOf(s.key) < 0; }));
  v.data.kryciProj = { hodnoty: { cisloSod: '2026 OVP SOD 0916' } };
  return z;
};
/* objednávka jde jen z odeslané nabídky (jako test_objednavka_proj.js) */
const odesli = (zak, v) => { kryciProjZmrazPodminky(zak, v); kryciProjZmrazPlan(zak, v);
  zamkniVariantu(v, { kdy: '2026-12-16T08:00:00Z', typ: 'nabidkaProjTisk', vysledek: { proj: vypocetProj(v.data.proj.zadani, v.data.proj.cenik) } }); return v; };
const BLOKY_V6 = ['CIN_ZAMERENI', 'CIN_STUDIE', 'CIN_PROJEDNANI', 'CIN_DPZ', 'CIN_IC_DOSS', 'CIN_POVOLENI', 'CIN_DPS', 'CIN_EZC', 'CIN_VYBER', 'CIN_KOLAUDACE', 'CIN_GEODET'];
const BLOKY_V5 = BLOKY_V6.filter(b => ['CIN_STUDIE', 'CIN_PROJEDNANI', 'CIN_KOLAUDACE', 'CIN_GEODET'].indexOf(b) < 0);
const sab = (bloky, ...k) => ({ symboly: new Set(bloky.reduce((a, b) => a.concat([b + '_ZAC', b + '_KON']), k)) });
const V6 = sab(BLOKY_V6, 'SODP_PLATEBNI_KALENDAR', 'SODP_ROZSAH_DILA', 'SODP_DPZ_OD');
const V5 = sab(BLOKY_V5, 'SODP_PLATEBNI_KALENDAR', 'SODP_ROZSAH_DILA');
const VSE = NP.NABIDKA_PROJ_SEKCE.slice();

/* ---- 1) shoda sekcí ---- */
{
  const sekceSod = sod.SODP_CINNOSTI.map(c => c.sekce);
  test('1) každá sekce nabídky PROJ má činnost ve smlouvě', VSE.every(k => sekceSod.indexOf(k) >= 0), VSE.filter(k => sekceSod.indexOf(k) < 0));
  test('1) každá sekce plánu plateb má činnost ve smlouvě', PLAN_PROJ_SEKCE.every(k => sekceSod.indexOf(k) >= 0), PLAN_PROJ_SEKCE.filter(k => sekceSod.indexOf(k) < 0));
  test('1) smlouva nezná sekci, kterou nabídka nemá', sekceSod.every(k => VSE.indexOf(k) >= 0), sekceSod.filter(k => VSE.indexOf(k) < 0));
  const z = zakazka(VSE);
  const nab = NP.nabidkaProjData(z, z.varianty[0], 'cz').nabizeneSekce;
  const obj = O.objednavkaProjData(z, odesli(z, z.varianty[0]), { dnes: '2026-12-16' });
  const objSekce = (obj.radky || []).map(r => r.sekce);
  const d = sod.sodProjData(z, z.varianty[0], 'cz', V6);
  const sodSekce = sod.sodProjCinnosti(V6).filter(c => (d.blokyPryc || []).indexOf(c.blok) < 0).map(c => c.sekce)
    .filter((k, i, a) => a.indexOf(k) === i);
  test('1) zakázka se všemi sekcemi: nabídka nabízí všech 9', nab.length === 9, nab);
  test('1) objednávka nese tytéž sekce jako nabídka', JSON.stringify(objSekce) === JSON.stringify(nab), [objSekce, nab]);
  test('1) smlouva v6 nese tytéž sekce jako nabídka (žádný blok pryč)', JSON.stringify(sodSekce) === JSON.stringify(nab) && !(d.blokyPryc || []).length, [sodSekce, d.blokyPryc]);
}

/* ---- 2) builder: šablona v6 × v5 ---- */
{
  const z = zakazka(['studie', 'projednani', 'dpz', 'ic']);
  const d6 = sod.sodProjData(z, z.varianty[0], 'cz', V6);
  test('2) v6: pryč jdou jen nenabízené bloky (zaměření, DPS, EZČ, výběr, kolaudace, geodet)',
    JSON.stringify((d6.blokyPryc || []).slice().sort()) === JSON.stringify(['CIN_DPS', 'CIN_EZC', 'CIN_GEODET', 'CIN_KOLAUDACE', 'CIN_VYBER', 'CIN_ZAMERENI']), d6.blokyPryc);
  test('2) v6: výčet rozsahu začíná studií a projednáním',
    /^studie proveditelnosti, projednání s odborem památkové péče HMP, dokumentace pro povolení záměru, /.test(d6.placeholders.SODP_ROZSAH_DILA), d6.placeholders.SODP_ROZSAH_DILA);
  const d5 = sod.sodProjData(z, z.varianty[0], 'cz', V5);
  test('2) v5: v seznamu pryč není blok, který šablona nemá (dokument by nevznikl)',
    (d5.blokyPryc || []).every(b => BLOKY_V5.indexOf(b) >= 0), d5.blokyPryc);
  test('2) v5: výčet rozsahu beze změny (bez studie a projednání)',
    d5.placeholders.SODP_ROZSAH_DILA === 'dokumentace pro povolení záměru, inženýrská činnost DOSS a podání žádosti na příslušný stavební úřad a vyřízení povolení záměru',
    d5.placeholders.SODP_ROZSAH_DILA);
  const dn = sod.sodProjData(z, z.varianty[0], 'cz', null);
  test('2) bez šablony (náhled): nové činnosti se nepočítají', (dn.blokyPryc || []).every(b => BLOKY_V5.indexOf(b) >= 0), dn.blokyPryc);
}

/* ---- 3) počátek lhůty DPZ ---- */
{
  const dpz = (sekce, L) => { const z = zakazka(sekce); return sod.sodProjData(z, z.varianty[0], L || 'cz', V6).placeholders.SODP_DPZ_OD; };
  test('3) s projednáním: od závazného stanoviska OPP', dpz(['zamereni', 'studie', 'projednani', 'dpz']) === 'obdržení závazného stanoviska Odboru památkové péče HMP', dpz(['zamereni', 'studie', 'projednani', 'dpz']));
  test('3) bez projednání se zaměřením: od výstupů ze zaměření', dpz(['zamereni', 'dpz', 'ic']) === 'dokončení výstupů ze zaměření', dpz(['zamereni', 'dpz', 'ic']));
  test('3) bez zaměření i projednání: od předání podkladů', dpz(['dpz', 'ic', 'dps']) === 'předání podkladů objednatelem', dpz(['dpz', 'ic', 'dps']));
  test('3) bez DPZ se symbol neplní', dpz(['studie', 'dps']) === undefined, dpz(['studie', 'dps']));
  { const z = zakazka(['studie', 'dps']); const d = sod.sodProjData(z, z.varianty[0], 'cz', V6);
    test('3) bez DPZ: kontrola před tiskem nehlásí začátek lhůty DPZ (věta zmizí s blokem)', (d.blokyPryc || []).indexOf('CIN_DPZ') >= 0 && (d.nevyplnene || []).indexOf('SODP_DPZ_OD') < 0, d.nevyplnene); }
  { const z = zakazka(['zamereni', 'dpz']);
    test('3) šablona v5 a náhled: SODP_DPZ_OD se neplní (otisk dokumentu beze změny)', !('SODP_DPZ_OD' in sod.sodProjData(z, z.varianty[0], 'cz', V5).placeholders)
      && !('SODP_DPZ_OD' in sod.sodProjData(z, z.varianty[0], 'cz', null).placeholders)); }
  test('3) EN: anglický text', sod.sodProjDpzOd(['zamereni', 'dpz'], 'en') === 'completion of the survey outputs', sod.sodProjDpzOd(['zamereni', 'dpz'], 'en'));
}

/* ---- 4) vygenerovaná SoD PROJ ze syntetické v6 ---- */
const beh = t => '<w:r><w:t xml:space="preserve">' + t + '</w:t></w:r>';
const odst = t => '<w:p>' + (t ? beh(t) : '') + '</w:p>';
const zn = k => odst('{{' + k + '}}');
const RADKY = {
  CIN_ZAMERENI: 'Zaměření a zpracování výstupů – do 12 týdnů od podpisu.',
  CIN_STUDIE: 'Studie proveditelnosti – do 12 týdnů od dokončení výstupů ze zaměření.',
  CIN_PROJEDNANI: 'Projednání s Odborem památkové péče HMP – do 3 měsíců od podání žádosti.',
  CIN_DPZ: 'Dokumentace pro povolení záměru – do 12 týdnů od {{SODP_DPZ_OD}}.',
  CIN_IC_DOSS: 'Inženýrská činnost DOSS – 12 týdnů.', CIN_POVOLENI: 'Vyřízení povolení záměru – do 10 týdnů.',
  CIN_DPS: 'Dokumentace pro provedení stavby – do 6 týdnů.', CIN_EZC: 'Ekonomická zadávací část – do 2 týdnů.',
  CIN_VYBER: 'Výběr dodavatele – max. 6 týdnů.', CIN_KOLAUDACE: 'Zajištění kolaudačního řízení – na výzvu objednatele.',
  CIN_GEODET: 'Geodetické zaměření – do 4 týdnů od výzvy.' };
const xmlV6 = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
  + odst('II. Předmět Díla') + odst('Dílo v rozsahu dle cenové nabídky {{CISLO_NABIDKY}} ze dne {{DATUM}}.')
  + odst('III. Termíny plnění') + BLOKY_V6.map(b => zn(b + '_ZAC') + odst(RADKY[b]) + zn(b + '_KON')).join('')
  + odst('IV. Cena díla') + odst('Příloha: {{SODP_ROZSAH_DILA}}') + '</w:body></w:document>';
const enc = new TextEncoder(), dec = new TextDecoder();
(async () => {
  const ab = await (await dg.zipZapis([{ nazev: 'word/document.xml', data: enc.encode(xmlV6) }])).arrayBuffer();
  const z = zakazka(['zamereni', 'studie', 'projednani', 'dpz', 'kolaudace']);
  const res = await DK.dokumentVygeneruj('sodProj', ab, z, z.varianty[0], JEKLY, 'cz');
  const casti = await dg.zipPrecti(new Uint8Array(await res.blob.arrayBuffer()));
  const xml = dec.decode(casti.find(p => p.nazev === 'word/document.xml').data);
  const t = (xml.match(/<w:p[\s>][\s\S]*?<\/w:p>|<w:p\/>/g) || []).map(p => dg.odstavecText(p)).filter(Boolean);
  const iii = t.slice(t.indexOf('III. Termíny plnění') + 1, t.indexOf('IV. Cena díla'));
  test('4) čl. III: zaměření, studie, projednání, DPZ a kolaudace v pořadí šablony, nic jiného',
    iii.length === 5 && /^Zaměření/.test(iii[0]) && /^Studie/.test(iii[1]) && /^Projednání/.test(iii[2]) && /^Dokumentace pro povolení/.test(iii[3]) && /^Zajištění kolaudačního/.test(iii[4]), iii);
  test('4) termín DPZ vyplněný podle projednání', iii[3] === 'Dokumentace pro povolení záměru – do 12 týdnů od obdržení závazného stanoviska Odboru památkové péče HMP.', iii[3]);
  test('4) žádné {{…}} ani tečky v dokumentu', !/\{\{|\}\}|……/.test(t.join('\n')), t.filter(x => /\{\{|……/.test(x)));
  test('4) věta přílohy vyjmenuje i studii, projednání a kolaudaci',
    /studie proveditelnosti, projednání s odborem památkové péče HMP, dokumentace pro povolení záměru a zajištění kolaudačního řízení$/.test(t.find(x => /^Příloha:/.test(x)) || ''), t.find(x => /^Příloha:/.test(x)));
  console.log(`\n${ok} prošlo, ${fail} selhalo`); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka: ' + (e.stack || e)); process.exit(1); });
