/* #897 OBJP (J. V. 9. 12. 2026): šablona tisku objednávky PROJ podle úprav J. V.
 *   1) sloupec Označení zrušen, zkratka v nadpisu činnosti („ZA – ZAMĚŘENÍ");
 *      nadpis se zkratkou (DPZ, IČ, ST) a činnosti bez zkratky se nemění;
 *   2) náhled: tabulka má 8 sloupců (bez Označení a bez „C. cena bez DPH“,
 *      J. V. 9. 12.; 2. sloupec = mezera, čísla sevřená vpravo u Celkem s DPH)
 *      a každý řádek je vyplní celý, popis hned vedle čísla
 *      položky (úzký první sloupec); Místo určení = jen adresa stavby;
 *   3) náhled: rámeček Celkem Kč odsazený VÝPLNÍ (padding přežije začátek
 *      strany, margin ne), vzdušnější odstupy; název firmy černě ve všech
 *      tiscích (společné dokHlavickaCss, volba J. V. na kartě);
 *   4) Word: totéž (8 sloupců, nadpis se zkratkou, Místo určení jen adresa);
 *   5) termín zaměření malými písmeny v nabídce i objednávce (volba J. V.),
 *      překlad slovníku platí dál.
 * Pojistka: před úpravou (3da983ce, větev #893) sada selže (13 FAIL, 3 OK), po ní projde.
 * Spuštění: cd src && node test_897_objednavka_tisk.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const nacti = (f) => { const m = require(f); Object.keys(m).forEach(k => { if (global[k] === undefined) global[k] = m[k]; }); return m; };
const ZC = require('./zkusebni_cenik.js');
nacti('./format.js');
const PR = nacti('./preklad.js');
const DG = nacti('./docxgen.js');
nacti('./engine.js');
global.DEFAULT_CENIK = ZC.zkusebniCenik();
const EP = nacti('./engine_proj.js');
global.DEFAULT_CENIK_PROJ = ZC.zkusebniCenikProj();
nacti('./techspec.js'); nacti('./sleva.js'); nacti('./zaokrouhleni.js'); nacti('./firma.js');
nacti('./plan_plateb.js'); nacti('./podminky.js');
const LH = nacti('./lhuty_proj.js');
nacti('./nabidka_proj.js');
const zk = nacti('./zakazka.js');
nacti('./zamek.js'); nacti('./vice_zakazniku.js'); nacti('./kryci.js'); nacti('./kryci_proj.js'); nacti('./nazvy_souboru.js');
const O = nacti('./objednavka_proj.js');

let ok = 0, fail = 0;
const test = (n, cond, info) => { if (cond) { ok++; console.log('OK   ' + n); } else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info).slice(0, 500)); } };

/* Smyšlená zakázka TEST: zaměření, DPZ, IČ (jako běžná objednávka projekce). */
const kopie = o => JSON.parse(JSON.stringify(o));
const zak = zk.novaZakazka();
zak.cislo = '2026 - OVP - CN - 0897'; zak.nazevAkce = 'TEST akce 897'; zak.adresa = 'Zkušební 1, Praha';
zak.objednatel = 'TEST zákazník s.r.o.'; zak.adresaObjednatele = 'Vzorová 2, 100 00 Praha'; zak.ico = '00000001';
const v = zak.varianty[0];
v.data.proj.cenik = kopie(ZC.zkusebniCenikProj());
const z = kopie(EP.DEFAULT_ZADANI_PROJ);
z.sekce.forEach(s => s.polozky.forEach(p => { p.vyrazeno = ['zamereni', 'dpz', 'ic'].indexOf(s.key) < 0; }));
v.data.proj.zadani = z;
kryciProjZmrazPodminky(zak, v); kryciProjZmrazPlan(zak, v);
zamkniVariantu(v, { kdy: '2026-12-09T08:00:00Z', typ: 'nabidkaProjTisk', vysledek: { proj: EP.vypocetProj(z, v.data.proj.cenik) } });
const o = O.objednavkaProjData(zak, v, { dnes: new Date(2026, 11, 9) });
test('objednávka vznikla (ZA, DPZ, IČ)', !o.chyba && o.radky.map(x => x.sekce).join() === 'zamereni,dpz,ic', o.chyba || o.radky.map(x => x.sekce));

/* ---- 1) nadpis se zkratkou ---- */
const nt = typeof O.objednavkaProjNazevTisk === 'function' ? O.objednavkaProjNazevTisk : () => null;
test('ZAMĚŘENÍ → „ZA – ZAMĚŘENÍ"', nt('zamereni', 'ZAMĚŘENÍ') === 'ZA – ZAMĚŘENÍ' && (o.radky[0] || {}).nazevTisk === 'ZA – ZAMĚŘENÍ', o.radky[0]);
test('nadpis se zkratkou beze změny (DPZ, IČ, SP)', nt('dpz', 'DPZ – DOKUMENTACE PRO POVOLENÍ ZÁMĚRU') === 'DPZ – DOKUMENTACE PRO POVOLENÍ ZÁMĚRU'
  && nt('ic', 'IČ – INŽENÝRSKÁ ČINNOST') === 'IČ – INŽENÝRSKÁ ČINNOST' && nt('studie', 'SP – STUDIE') === 'SP – STUDIE');
/* #935 HPR1: kalkulace z doby před #935 nese „ST – STUDIE" — tisk ukáže SP */
test('#935: starý název sekce „ST – STUDIE" se tiskne jako „SP – STUDIE"', nt('studie', 'ST – STUDIE') === 'SP – STUDIE'
  && nt('dpz', 'ST – NĚCO') === 'ST – NĚCO');
test('činnost bez zkratky beze změny (Projednání, Kolaudace, Geodet)', nt('projednani', 'PROJEDNÁNÍ STUDIE') === 'PROJEDNÁNÍ STUDIE'
  && nt('kolaudace', 'KOLAUDACE (pro 1 ks výtahu)') === 'KOLAUDACE (pro 1 ks výtahu)' && nt('geodet', 'GEODETICKÉ ZAMĚŘENÍ') === 'GEODETICKÉ ZAMĚŘENÍ');

/* ---- 2) a 3) náhled ---- */
const ui = fs.readFileSync(path.join(__dirname, 'ui/objednavka_proj_ui.js'), 'utf8');
global.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
global.dokLogoHtml = () => '<div class="logo-text">TEST firma</div>';
global.dokHlavickaCss = () => '.logo-text{color:#1d4ed8}';
global.tiskListaCss = () => '';
vm.runInThisContext(ui);
const h = objednavkaProjHtml(o);
const tab = (h.match(/<table class="polozky">[\s\S]*?<\/table>/) || [''])[0];
const cols = (tab.match(/<col /g) || []).length;
const radky = tab.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) || [];
const sirka = r => (r.match(/<t[hd][^>]*>/g) || []).reduce((a, c) => a + (+((/colspan="(\d+)"/.exec(c) || [])[1] || 1)), 0);
test('náhled: bez sloupce Označení', h.indexOf('Označení') < 0 && h.indexOf('>ZA<') < 0);
test('náhled: bez sloupce „C. cena bez DPH“ (J. V. 9. 12.)', h.indexOf('C. cena') < 0);
{ /* číselné sloupce sevřené vpravo u Celkem s DPH: mezera pod popisem ≥ 25 %, „Celkem s DPH“ ≤ 16 % */
  const w = (tab.match(/<col style="width:([\d.]+)%"/g) || []).map(c => parseFloat(/([\d.]+)%/.exec(c)[1]));
  test('náhled: Množ.…DPH % zarovnané vpravo k Celkem s DPH (J. V. 9. 12.)', w.length === 8 && w[1] >= 25 && w[7] <= 16
    && /<tr class="radek-cisla"><td><\/td><td><\/td><td class="c">/.test(h), w);
}
test('náhled: Místo určení = jen adresa stavby, bez názvu akce', h.indexOf('Místo určení: Zkušební 1, Praha') >= 0 && h.indexOf('TEST akce 897') < 0);
test('náhled: nadpis „ZA – ZAMĚŘENÍ"', h.indexOf('<b>ZA – ZAMĚŘENÍ</b>') >= 0);
test('náhled: 8 sloupců (bez Označení a C. ceny, 2. = mezera) a každý řádek tabulky je vyplní', cols === 8 && radky.length > 0 && radky.every(r => sirka(r) === 8), { cols, sirky: radky.map(sirka) });
const sir1 = parseFloat((/<colgroup><col style="width:([\d.]+)%"/.exec(tab) || [])[1]);
test('náhled: popis hned vedle čísla položky (první sloupec ≤ 5 %)', sir1 > 0 && sir1 <= 5, sir1);
const css = objednavkaProjCss();
const pravidlo = sel => (new RegExp('(^|[}\\s])' + sel.replace(/\./g, '\\.') + '\\{([^}]*)\\}').exec(css) || [])[2] || '';
const pt = pravidlo('.pod-tabulkou');
test('rámeček Celkem Kč: odstup výplní ≥ 10 mm, bez margin-top (na začátku strany nezmizí)',
  /padding-top:(1\d|[2-9]\d)mm/.test(pt) && !/margin-top/.test(pt), pt);
{ /* název firmy černě ve VŠECH tiscích (J. V. 9. 12., karta): společné CSS hlavičky dokumentů */
  const common = fs.readFileSync(path.join(__dirname, 'ui/common.js'), 'utf8');
  const hl = (/function dokHlavickaCss\(\) \{[\s\S]*?\n\}/.exec(common) || [''])[0];
  const lt = (/\.logo-text\{([^}]*)\}/.exec(hl) || [])[1] || '';
  test('název firmy černě ve všech tiscích (dokHlavickaCss), žádný tisk ho nepřebarvuje', /color:#000[;}]?/.test(lt) && !/1d4ed8/.test(lt)
    && !/\.logo-text\{[^}]*color/.test(ui), lt);
}
test('víc místa na podpis (≥ 80 px) a odstupy bloků', parseInt((/margin:(\d+)px/.exec(pravidlo('.podpis')) || [])[1], 10) >= 80
  && /margin-top:\d+mm/.test(pravidlo('.pozn')) && parseInt((/margin:(\d+)px/.exec(pravidlo('.datum')) || [])[1], 10) >= 20, [pravidlo('.podpis'), pravidlo('.pozn'), pravidlo('.datum')]);

/* ---- 4) Word ---- */
(async () => {
  const doc = new TextDecoder().decode((await DG.zipPrecti(new Uint8Array(await O.objednavkaProjDocxBlob(o).arrayBuffer())))
    .find(p => p.nazev === 'word/document.xml').data);
  const text = doc.replace(/<[^>]+>/g, ' ');
  test('Word: bez sloupce Označení, nadpis „ZA – ZAMĚŘENÍ"', text.indexOf('Označení') < 0 && text.indexOf('ZA – ZAMĚŘENÍ') >= 0);
  const grids = (doc.match(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/g) || []).map(g => (g.match(/<w:gridCol /g) || []).length);
  test('Word: tabulka položek má 8 sloupců (2. = mezera), bez C. ceny', grids.indexOf(8) >= 0 && grids.indexOf(7) < 0 && grids.indexOf(9) < 0 && text.indexOf('C. cena') < 0, grids);
  test('Word: Místo určení = jen adresa stavby', text.indexOf('Místo určení: Zkušební 1, Praha') >= 0 && text.indexOf('TEST akce 897') < 0);

  /* ---- 5) termín zaměření malými písmeny ---- */
  const tz = o.terminy.map(x => x.join(' – ')).join('\n');
  test('objednávka: „zaměření na stavbě … zpracování výstupů" malými písmeny', /zaměření na stavbě/.test(tz) && /zpracování výstupů/.test(tz)
    && !/ZAMĚŘENÍ na stavbě|VÝSTUPŮ/.test(tz), tz);
  const lz = (LH.LHUTY_PROJ_TEXTY || []).find(x => x.sekce === 'zamereni');
  test('výchozí znění lhůt (nabídka) malými písmeny', !!lz && /^zaměření na stavbě/.test(lz.cz) && /zpracování výstupů/.test(lz.cz), lz && lz.cz);
  const t = 'zaměření na stavbě do 4 týdnů od objednání a předání plné moci; zpracování výstupů do 4–6 týdnů od zaměření';
  const tr = PR.tr(t, 'en');
  test('překlad: nové znění má anglický překlad ve slovníku', !!tr && /On-site SURVEY/.test(tr), tr);

  console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL výjimka', e && e.stack); process.exit(1); });
