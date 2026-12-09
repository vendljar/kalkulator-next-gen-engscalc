/* ===== TÁŽ POLOŽKA VE VOLITELNÝCH I V PŘÍPLATCÍCH =====
 * (16. 9. 2026, zadání J. V.: „z volitelných položek do základní ceny přidej
 *  do příplatkových položek i ty zbývající a ať se chovají stejně jako lešení",
 *  a nález „volitelné položky nám zřejmě také stále nefungují podle
 *  zaškrtávátek")
 *
 * Některé položky žijí na DVOU místech: ve VOLITELNÝCH jsou součástí základní
 * ceny, v PŘÍPLATCÍCH si je zákazník doobjedná. Zaškrtnutím ve volitelných se
 * z příplatků vypustí, aby se nepočítaly dvakrát.
 *
 * Hlídají se tři věci a každá z nich už jednou selhala:
 *
 *  1) ÚPLNOST. Do 16. 9. 2026 byly dvojdomé jen lešení a přechodové plechy.
 *     Háky, zábradlí a sokl šly ve volitelných odškrtnout a tím zmizely
 *     nadobro — zákazník si je nemohl doobjednat a obchodník neměl kam sáhnout.
 *
 *  2) STEJNÁ CENA NA OBOU STRANÁCH. Pravidlo z 11. 8. 2026 (viz test_leseni.js):
 *     předloha vedla lešení dvakrát, pokaždé s jinou fixní částkou, takže
 *     přesun mezi základní cenou a příplatkem tiše měnil cenu o tisíce korun.
 *     Množství i náklad proto musí na obou stranách vyjít stejně. Cena
 *     S MARŽÍ se lišit SMÍ — příplatky se zaokrouhlují nahoru na tisíce,
 *     a to platí pro lešení odjakživa, takže to není tichá změna, ale pravidlo.
 *
 *  3) ŽÁDNÉ DVOJÍ ZAPOČTENÍ. Položka nesmí být zároveň v základní ceně
 *     a v příplatcích.
 *
 * Testy se ptají na PRAVIDLA, ne na částky ze zkušebního ceníku — tenhle
 * soubor je veřejný.
 */
const fs = require('fs');
const eng = require('./engine.js');
const ZC = require('./zkusebni_cenik.js');
const JEKLY = require('./jekly.json');

let ok = 0, fail = 0;
const test = (n, cond, info) => {
  if (cond) { ok++; console.log('OK  ' + n); }
  else { fail++; console.log('FAIL ' + n, info === undefined ? '' : JSON.stringify(info)); }
};

const C = ZC.zkusebniCenik();
const EXT = 'exteriérová', INT = 'interiérová';
function vypocti(typ, vol, fixes, zaklad) {
  const Z = JSON.parse(JSON.stringify(eng.DEFAULT_ZADANI));
  Z.typSachty = typ;
  /* `zaklad` přepisuje pole ZADÁNÍ ŠACHTY (ne volitelné). Je to kvůli
   * oddílu 6: DEFAULT_ZADANI má `prechodovePlechy: true`, ale nová zakázka
   * začíná s `false` — a přesně v tom stavu se 16. 9. 2026 ukázala chyba. */
  Object.assign(Z, zaklad || {});
  Z.volitelne = Object.assign({}, Z.volitelne, vol || {});
  return eng.vypocet(Z, C, JEKLY, fixes === undefined ? false : fixes);
}
const klice = (r) => (r.priplatky || []).map(p => p.key);
const vlastni = (k) => String(k).indexOf('vlastni:') === 0;

/* ---------- 1) každá volitelná položka má protějšek v příplatcích ---------- */

[EXT, INT].forEach(typ => {
  const kat = vypocti(typ).volitelneKatalog.filter(x => !vlastni(x.key));
  const bez = kat.filter(x => !x.prip).map(x => x.key);
  /* Nová volitelná položka bez protějšku propadne tímhle testem. Je to
   * záměr: po 16. 9. 2026 je dvojdomost pravidlo, ne výjimka, a rozhodnutí
   * ji neudělat má být vědomé, ne opomenutí. */
  test(typ + ': každá volitelná položka ví, který příplatek ji zastupuje',
    bez.length === 0, bez);
  test(typ + ': katalog není prázdný', kat.length > 0, kat.length);
});

{
  const extK = vypocti(EXT).volitelneKatalog.map(x => x.key);
  const intK = vypocti(INT).volitelneKatalog.map(x => x.key);
  /* Dostupnost se drží stejného dělení na obou stranách. Nabízet
   * v příplatcích něco, co volitelné pro tuhle šachtu vůbec neukazují,
   * by byl nový nesoulad. */
  test('háky a sokl jsou jen na exteriérové šachtě',
    extK.indexOf('haky') >= 0 && extK.indexOf('sokl') >= 0
    && intK.indexOf('haky') < 0 && intK.indexOf('sokl') < 0);
  /* VNĚJŠÍ LEŠENÍ TAKY (nález K1, 22. 9. 2026). Dělení podle typu šachty tu
   * bylo od začátku, jen vnější lešení do něj nikdo nedopsal — interiérová
   * šachta proto v základní ceně platila lešení, které se u ní nestaví.
   * Hlídá se tu VOLITELNÝ katalog, tedy základní cena; mezi příplatky se
   * u interiérové šachty od 22. 9. večer nabízí (viz níž). */
  test('vnější lešení je v základní ceně jen na exteriérové šachtě',
    extK.indexOf('leseniVnejsi') >= 0 && intK.indexOf('leseniVnejsi') < 0,
    { ext: extK.indexOf('leseniVnejsi') >= 0, int: intK.indexOf('leseniVnejsi') >= 0 });
  test('vnitřní lešení zůstává na obou', extK.indexOf('leseniVnitrni') >= 0
    && intK.indexOf('leseniVnitrni') >= 0);
  test('zábradlí jen na interiérové',
    intK.indexOf('zabradli') >= 0 && extK.indexOf('zabradli') < 0);
  const pI = klice(vypocti(INT, { haky: false, sokl: false, leseniVnejsi: false }));
  test('a v příplatcích to platí taky — na interiérové se háky ani sokl nenabízejí',
    pI.indexOf('haky') < 0 && pI.indexOf('sokl') < 0, pI);
  /* VÝJIMKA Z TOHO DĚLENÍ — vnější lešení (22. 9. 2026 večer, J. V.:
   * „vnější lešení vrať do příplatkových položek"). Háky a sokl u interiérové
   * šachty opravdu nedávají smysl; vnější lešení ano, jen ne v základní ceně.
   * Oprava K1 z odpoledne ho vyřadila i odsud a šla tím dál, než znělo
   * rozhodnutí („primárně nenabízet"). */
  test('vnější lešení se ale na interiérové šachtě nabízí jako příplatek',
    pI.indexOf('leseniVnejsi') >= 0, pI);
  /* Protějšek: na exteriérové se po odškrtnutí nabídnout MUSÍ, jinak by
   * oprava položku zrušila úplně. */
  test('na exteriérové se vnější lešení po odškrtnutí nabídne',
    klice(vypocti(EXT, { leseniVnejsi: false })).indexOf('leseniVnejsi') >= 0);
  const pE = klice(vypocti(EXT, { zabradli: false }));
  test('ani zábradlí na exteriérové', pE.indexOf('zabradli') < 0, pE);
}

/* ---------- 2) zaškrtávátko opravdu přesouvá mezi místy ----------
 *
 * Invariant se ptá katalogu, ne mého seznamu klíčů: odškrtnutím smí
 * v příplatcích PŘIBÝT právě to, co položka slibuje v `prip`, a nesmí nic
 * ubýt. Kdyby `prip` lhal (ukazoval na jiný příplatek nebo na žádný),
 * chytí to tohle, i kdyby položek přibylo deset dalších. */

[EXT, INT].forEach(typ => {
  const kat = vypocti(typ).volitelneKatalog.filter(x => !vlastni(x.key));
  const vsechnyPrip = kat.map(y => y.prip).filter(Boolean);
  kat.forEach(x => {
    const zap = klice(vypocti(typ, { [x.key]: true }));
    const vyp = klice(vypocti(typ, { [x.key]: false }));
    const pribylo = vyp.filter(k => zap.indexOf(k) < 0);
    const ubylo = zap.filter(k => vyp.indexOf(k) < 0);
    test(typ + '/' + x.key + ': odškrtnutím se z příplatků nic neztratí',
      ubylo.length === 0, ubylo);
    /* `prechMont` je jmenovitá výjimka: od 16. 9. 2026 se montáž řídí
     * materiálem, takže jejím vlastním přepínačem nehne nic a slib z `prip`
     * plní přepínač MATERIÁLU (kontroluje se hned pod smyčkou — test
     * „odškrtnutím přechodových plechů spadne do příplatků i jejich montáž").
     * Výjimka je psaná jménem schválně: kdyby se napsala jako „položky bez
     * vlastního účinku se přeskakují", proklouzla by tudy každá nová položka
     * s mrtvým zaškrtávátkem, a přesně to tahle sada hledá. */
    const rozhodujeMaterial = (x.key === 'prechMont');
    test(typ + '/' + x.key + ': odškrtnutím se objeví slíbený příplatek',
      !x.prip || rozhodujeMaterial || pribylo.indexOf(x.prip) >= 0,
      { pribylo, prip: x.prip });
    /* Přibýt smí i protějšek JINÉ volitelné položky — přechodové plechy
     * táhnou s sebou montáž (níž). Co ale přibýt nesmí, je příplatek, který
     * žádné volitelné položce nepatří: to by znamenalo, že zaškrtávátko
     * hýbe něčím, o čem tabulka volitelných vůbec neví. */
    test(typ + '/' + x.key + ': a nic, co by nebylo protějškem volitelné položky',
      pribylo.every(k => vsechnyPrip.indexOf(k) >= 0), pribylo);
    test(typ + '/' + x.key + ': zaškrtnuté ve volitelných v příplatcích není',
      zap.indexOf(x.prip) < 0, x.prip);
  });
});

{
  /* PŘECHODOVÉ PLECHY JSOU VŽDY DVĚ POLOŽKY (rozhodnutí J. V. 16. 9. 2026:
   * „Plechy mají vždy 2 položky."). Montáž se řídí výhradně materiálem, takže
   * odškrtnutím materiálu spadnou do příplatků obě naráz a zaškrtnutím se
   * obě vrátí. Montovat plechy, které nejsou v dodávce, nedává smysl — a to
   * je zároveň nález 5. kola, kvůli kterému vlastní přepínač montáže z 11. 8.
   * skončil: uměl nechat montáž v základní ceně bez jediného plechu. */
  const oba = klice(vypocti(EXT, { prechodove: false }));
  test('odškrtnutím přechodových plechů spadne do příplatků i jejich montáž',
    oba.indexOf('prechMat') >= 0 && oba.indexOf('prechMont') >= 0, oba);
  /* Ve STARŠÍ zakázce, která má `prechMont` vyplněné z dob vlastního
   * přepínače, se cena nemění (J. V. 16. 9. 2026: „zpětně neřeš"). Montáž
   * tam tedy zůstane zapnutá i bez materiálu a mezi příplatky spadne jen
   * chybějící materiál. */
  const stara = klice(vypocti(EXT, { prechodove: false, prechMont: true }));
  test('starší zakázka si své ruční nastavení montáže podrží',
    stara.indexOf('prechMat') >= 0 && stara.indexOf('prechMont') < 0, stara);
  /* Háky, zábradlí a sokl žádnou takovou vazbu nemají — každý sám za sebe.
   * Ptát se, jestli v příplatcích NENÍ sokl, by bylo špatně: tam už ve
   * výchozím stavu je, a ne kvůli hákům. Rozhoduje ROZDÍL mezi oběma stavy. */
  const sHaky = klice(vypocti(EXT, { haky: true }));
  const bezHaku = klice(vypocti(EXT, { haky: false }));
  const rozdil = bezHaku.filter(k => sHaky.indexOf(k) < 0);
  test('háky nikoho dalšího netáhnou', rozdil.join(',') === 'haky', rozdil);
}

/* ŽÁDNÉ DVOJÍ ZAPOČTENÍ: zaškrtnutá položka je v základní ceně a zároveň
 * nesmí být mezi příplatky. Tohle je ta chyba, kvůli které se položky
 * z příplatků vůbec vypouštějí. */
[EXT, INT].forEach(typ => {
  const r = vypocti(typ);
  const vZakladu = r.volitelneKatalog.filter(x => x.zahrnuto && x.prip).map(x => x.prip);
  const dvakrat = vZakladu.filter(p => klice(r).indexOf(p) >= 0);
  test(typ + ': nic není zároveň v základní ceně i v příplatcích',
    dvakrat.length === 0, dvakrat);
});

/* ---------- 3) přesun nesmí změnit cenu ---------- */

/* KTERÝM ZAŠKRTÁVÁTKEM SE POLOŽKA PŘEPÍNÁ. Obvykle vlastním — montáž plechů
 * se ale od 16. 9. 2026 řídí materiálem (J. V.: „Plechy mají vždy 2 položky"),
 * takže zapsat `{ prechMont: true }` neudělá nic a porovnávaly by se dva
 * náhodné stavy místo dvou stran téhož přesunu. */
const prepinac = (key) => (key === 'prechMont') ? 'prechodove' : key;

[false, true].forEach(fixes => {
  const model = fixes ? 'model 2' : 'model 1';
  [EXT, INT].forEach(typ => {
    vypocti(typ).volitelneKatalog.filter(x => !vlastni(x.key) && x.prip).forEach(x => {
      const p = prepinac(x.key);
      const vol = vypocti(typ, { [p]: true }, fixes).volitelneKatalog.find(y => y.key === x.key);
      const pri = (vypocti(typ, { [p]: false }, fixes).priplatky || []).find(q => q.key === x.prip);
      if (!vol || !pri) { test(model + ' ' + x.key + ': obě strany existují', false); return; }
      test(model + ' ' + x.key + ': množství je na obou stranách stejné',
        Math.abs(vol.mnozstvi - pri.mnozstvi) < 1e-9, { vol: vol.mnozstvi, pri: pri.mnozstvi });
      /* Náklad, ne cena s marží: příplatky se zaokrouhlují nahoru na tisíce.
       * Kdyby se lišil NÁKLAD, znamenalo by to dva různé zdroje sazby —
       * přesně ta chyba, kterou předloha měla u lešení. */
      test(model + ' ' + x.key + ': náklad se přesunem nemění',
        Math.abs(vol.naklad - pri.naklad) < 0.01, { vol: vol.naklad, pri: pri.naklad });
    });
  });
});

{
  /* Jeden zdroj sazby prakticky: změna ceníku se musí projevit na obou
   * stranách stejně. Kdyby příplatek četl vlastní sazbu, zůstal by stát. */
  const C2 = ZC.zkusebniCenik();
  C2.hakyKc = C2.hakyKc * 2;
  const Z = JSON.parse(JSON.stringify(eng.DEFAULT_ZADANI));
  Z.typSachty = EXT;
  const puvVol = vypocti(EXT, { haky: true }).volitelneKatalog.find(x => x.key === 'haky');
  const puvPri = (vypocti(EXT, { haky: false }).priplatky || []).find(p => p.key === 'haky');
  Z.volitelne = Object.assign({}, Z.volitelne, { haky: true });
  const novVol = eng.vypocet(Z, C2, JEKLY, false).volitelneKatalog.find(x => x.key === 'haky');
  Z.volitelne = Object.assign({}, Z.volitelne, { haky: false });
  const novPri = (eng.vypocet(Z, C2, JEKLY, false).priplatky || []).find(p => p.key === 'haky');
  test('zdvojnásobení sazby v ceníku zvedne náklad ve volitelných',
    Math.abs(novVol.naklad - puvVol.naklad * 2) < 0.01);
  test('a úplně stejně i v příplatcích — jeden zdroj sazby',
    Math.abs(novPri.naklad - puvPri.naklad * 2) < 0.01);
}

/* ---------- 4) tabulka neukazuje částku u toho, co se nepočítá ---------- */
{
  const ui = fs.readFileSync(__dirname + '/ui/kalk_ock.js', 'utf8');
  /* Nález J. V. 16. 9. 2026. Jádro spočítá každou položku katalogu bez
   * ohledu na zaškrtnutí; do součtu pustí jen zaškrtnuté, ale řádek si svou
   * částku nesl pořád. U většiny položek to nebylo vidět náhodou (množství
   * 0 → vypsala se nula), ale lešení má FIXNÍ část, takže u odškrtnutého
   * řádku svítilo 20 000 Kč. Vypadalo to, že zaškrtávátko nefunguje. */
  test('nezaškrtnutý volitelný řádek neukazuje částku',
    ui.indexOf("const castka = (x) => r.zahrnuto ? fmt(x) : '—';") >= 0);
  test('a pomlčka platí i pro nákladové sloupce správce',
    ui.indexOf('castka(r.naklad)') >= 0 && ui.indexOf('castka(r.marze)') >= 0
    && ui.indexOf('castka(r.sMarzi)') >= 0);
  /* Nula by tvrdila „tahle položka nic nestojí". To není pravda — jen se
   * nepočítá SEM; kolik stojí, se dozvíte v příplatcích.
   *
   * Hledá se jen uvnitř tblVolitelne: `fmt(r.sMarzi)` je správně v ostatních
   * sekcích, kde se nic nezaškrtává. Kontrola nad celým souborem by padala
   * na cizí kód — to se mi napoprvé stalo. */
  const zac = ui.indexOf('function tblVolitelne(');
  const kon = ui.indexOf('\nfunction ', zac + 10);
  const volFn = ui.slice(zac, kon > 0 ? kon : ui.length);
  test('tblVolitelne se v souboru našla', zac >= 0 && volFn.length > 500);
  test('nekreslí se místo toho nula', volFn.indexOf('fmt(r.sMarzi)') < 0);
  test('množství v řádku zůstává, je z čeho odhadnout dopad',
    volFn.indexOf('bunkaMnozstvi(r)') >= 0 && volFn.indexOf('num(r.mnozstvi, 3)') >= 0);

  /* Obě pomocné tabulky se ptají příznaku `prip`, ne názvu položky. Do
   * 16. 9. 2026 se tu hledalo „LEŠENÍ" v názvu, takže věta pod tabulkou
   * mlčela o přechodových plechách — ty jsou dvojdomé úplně stejně. */
  test('věta „kde je lešení" se řídí příznakem, ne názvem položky',
    ui.indexOf('/LEŠENÍ/i.test(x.nazev') < 0);
  test('a bere ho z katalogu volitelných',
    ui.indexOf('x.zahrnuto && x.prip') >= 0 && ui.indexOf('r.volitelneKatalog') >= 0);
  /* #900 UIX2: věta pod tabulkou zmizela, příznak `prip` drží už jen výpis
   * řádků, které správce vidí v příplatcích (priplatkyZakladniCena). */
  test('totéž platí pro řádky, které správce vidí v příplatcích',
    ui.split('x.zahrnuto && x.prip').length - 1 === 1);
}

/* ---------- 5) příznak v jádře ---------- */
{
  const src = fs.readFileSync(__dirname + '/engine.js', 'utf8');
  test('katalog nese klíč zastupujícího příplatku',
    src.indexOf('prip: x.d.prip || null') >= 0);
  test('háky, zábradlí i sokl se mezi příplatky nabízejí',
    src.indexOf("mkPrip('haky'") >= 0 && src.indexOf("mkPrip('zabradli'") >= 0
    && src.indexOf("mkPrip('sokl'") >= 0);
  /* Sazba i množství se berou z týchž výrazů jako ve volitelných — jeden
   * zdroj. Vlastní číslo v příplatku je přesně ta chyba z předlohy. */
  test('a čtou sazbu z téhož místa ceníku jako volitelné',
    src.indexOf("mkPrip('haky', 'HÁKY NA MYTÍ ŠACHTY (EXT)', 3, c.hakyKc") >= 0
    && src.indexOf("c.soklBmKc") >= 0 && src.indexOf("c.zabradliKc") >= 0);
  test('dostupnost podle typu šachty je i u příplatků',
    src.indexOf('(ext && !v.haky)') >= 0 && src.indexOf('(!ext && !v.zabradli)') >= 0
    && src.indexOf('(ext && !v.sokl)') >= 0);
  /* Vnější lešení má opačný tvar než háky a sokl: na interiérové šachtě je
   * příplatkem VŽDY (do základní ceny se tam dostat nemůže), na exteriérové
   * jen když není zaškrtnuté. Chování hlídá blok 2) výš; tady se hlídá, že
   * se podmínka nevrátila k tvaru z odpoledne 22. 9. */
  test('vnější lešení je v příplatcích na interiérové vždy, na exteriérové po odškrtnutí',
    src.indexOf('(!ext || !v.leseniVnejsi)') >= 0 && src.indexOf('(ext && !v.leseniVnejsi)') < 0);
}

/* ---------- 6) dva přepínače na jednu položku ----------
 *
 * Nález J. V. 16. 9. 2026: „stále nám nefunguje zaškrtávání výchozích
 * položek". Přechodové plechy mají přepínač v ZADÁNÍ ŠACHTY („jsou tam
 * vůbec?") a druhý ve VOLITELNÝCH („v základní ceně, nebo za příplatek?").
 * O zahrnutí rozhodoval ten druhý, o MNOŽSTVÍ pořád ten první — zaškrtnutá
 * položka se tedy započetla s množstvím 0 a zároveň vypadla z příplatků,
 * protože zaškrtnuté se odtamtud vypouštějí. Zákazník ji tak nedostal
 * nabídnutou ANI ji nezaplatil v základní ceně.
 *
 * PROČ TO PŘEDCHOZÍ ODDÍLY NECHYTILY: běží nad DEFAULT_ZADANI, kde je
 * `prechodovePlechy: true`. Nová zakázka (zakazka.js) ho má ale `false` —
 * a to je stav, ve kterém obchodník začíná. Celá baterie se proto pouští
 * nad OBĚMA základy; nad jedním by se chyba schovala i podruhé.
 */
const ZAKLADY = [
  ['zadání s plechy zapnutými', { prechodovePlechy: true }],
  ['nová zakázka (plechy vypnuté)', { prechodovePlechy: false }],
];

ZAKLADY.forEach(([popis, zaklad]) => {
  [EXT, INT].forEach(typ => {
    vypocti(typ, {}, false, zaklad).volitelneKatalog
      .filter(x => !vlastni(x.key) && x.prip).forEach(x => {
        const jm = popis + ' / ' + typ + ' / ' + x.key;
        const p = prepinac(x.key);
        const vol = vypocti(typ, { [p]: true }, false, zaklad)
          .volitelneKatalog.find(y => y.key === x.key);
        const pri = (vypocti(typ, { [p]: false }, false, zaklad).priplatky || [])
          .find(q => q.key === x.prip);
        if (!vol || !pri) { test(jm + ': obě strany existují', false); return; }
        /* Nula sama o sobě chyba není — rozměr může být nulový. Chyba je,
         * když se obě strany LIŠÍ: táž položka, dvě různá množství. */
        test(jm + ': zahrnutá položka nese totéž množství jako její příplatek',
          Math.abs(vol.mnozstvi - pri.mnozstvi) < 1e-9, { vol: vol.mnozstvi, pri: pri.mnozstvi });
        test(jm + ': a týž náklad',
          Math.abs(vol.naklad - pri.naklad) < 0.01, { vol: vol.naklad, pri: pri.naklad });
        /* Tohle je ta chyba doslova: zaškrtnuto, ale za nic — a z příplatků
         * přitom vypadlo, takže si to zákazník nemůže ani doobjednat. */
        test(jm + ': zaškrtnutím nezmizí z nabídky úplně',
          !(vol.zahrnuto && vol.sMarzi === 0 && pri.sMarzi > 0),
          { volSMarzi: vol.sMarzi, priSMarzi: pri.sMarzi });
      });
  });
});

{
  /* Případ přímo z obrázku: v zadání šachty vypnuto, obchodník zaškrtne ve
   * Volitelných. Do 16. 9. 2026 se započetlo 0 Kč a nic se nestalo. */
  const nova = { prechodovePlechy: false };
  const r = vypocti(EXT, { prechodove: true }, false, nova);
  const k = r.volitelneKatalog.find(x => x.key === 'prechodove');
  test('zaškrtnutím plechů ve Volitelných se opravdu něco započte',
    k.zahrnuto && k.mnozstvi > 0 && k.sMarzi > 0, { mn: k.mnozstvi, sMarzi: k.sMarzi });
  const m = r.volitelneKatalog.find(x => x.key === 'prechMont');
  test('a montáž jde s nimi, taky s nenulovým množstvím',
    m.zahrnuto && m.mnozstvi > 0, { mn: m.mnozstvi });

  /* V NOVÉ ZAKÁZCE UŽ MONTÁŽ SAMOSTATNĚ OBJEDNAT NEJDE (16. 9. 2026).
   * Vlastní přepínač z 11. 8. 2026 uměl obojí rozpojit a v 5. kole se
   * ukázalo, k čemu to vede: odškrtnuté plechy a montáž dál účtovaná za
   * nástupiště. Rozhodnutí J. V.: „Plechy mají vždy 2 položky."
   *
   * Nová zakázka pozná podle toho, že `prechMont` je prázdné — a přesně to
   * se tu zkouší. Kdyby se do nové zakázky ta hodnota odněkud dostala
   * (třeba z matice Výchozí), vypadla by z pravidla hned při založení. */
  const jenMont = vypocti(EXT, { prechodove: false }, false, nova);
  const mm = jenMont.volitelneKatalog.find(x => x.key === 'prechMont');
  const mat = jenMont.volitelneKatalog.find(x => x.key === 'prechodove');
  test('v nové zakázce se montáž bez materiálu objednat nedá',
    !mm.zahrnuto && !mat.zahrnuto, { mont: mm.zahrnuto, mat: mat.zahrnuto });
  test('a v příplatcích se pak nabídnou obě strany dodávky',
    klice(jenMont).indexOf('prechMat') >= 0 && klice(jenMont).indexOf('prechMont') >= 0,
    klice(jenMont));

  const jenMat = vypocti(EXT, { prechodove: true }, false, nova);
  const m2 = jenMat.volitelneKatalog.find(x => x.key === 'prechMont');
  const mat2 = jenMat.volitelneKatalog.find(x => x.key === 'prechodove');
  test('a zaškrtnutý materiál si montáž přitáhne, obojí s množstvím',
    mat2.zahrnuto && mat2.mnozstvi > 0 && m2.zahrnuto && m2.mnozstvi > 0,
    { mat: mat2.mnozstvi, mont: m2.mnozstvi });
  test('takže do příplatků nespadne ani jedna',
    klice(jenMat).indexOf('prechMont') < 0 && klice(jenMat).indexOf('prechMat') < 0,
    klice(jenMat));
  /* A naopak starší zakázka si ruční vypnutí montáže podrží. */
  const starsi = vypocti(EXT, { prechodove: true, prechMont: false }, false, nova);
  const m3 = starsi.volitelneKatalog.find(x => x.key === 'prechMont');
  test('starší zakázka s ručně vypnutou montáží ji zapnutou nedostane',
    !m3.zahrnuto && klice(starsi).indexOf('prechMont') >= 0, m3.zahrnuto);

  const vyp = vypocti(EXT, { prechodove: false }, false, nova);
  test('vypnuté plechy se v nové zakázce nabízejí jako příplatek',
    klice(vyp).indexOf('prechMat') >= 0, klice(vyp));
  test('a nejsou přitom v základní ceně — nikdy obojí naráz',
    !vyp.volitelneKatalog.find(x => x.key === 'prechodove').zahrnuto);
}

/* ---------- 7) zaškrtávátko přežije matici Výchozí ----------
 *
 * Nález J. V. 16. 9. 2026: „stále nám nefunguje zaškrtávání výchozích položek."
 *
 * Plechy mají jednotný zdroj pravdy `Z.prechodovePlechy` — zaškrtávátko píše
 * tam (volitelneToggle v ui/kalk_ock.js). Jádro ale dá přednost poli
 * `Z.volitelne.prechodove`, kdykoli není null; null znamená „řiď se zadáním
 * šachty". Matice Výchozí zapisovala TOTÉŽ rozhodnutí na obě místa a to druhé
 * tu zálohu umlčelo: od té chvíle mělo `volitelne.prechodove` přednost
 * a zaškrtávátko psalo do pole, které už nikdo nečetl. Bylo mrtvé.
 *
 * Proto se tu nezkouší jen výsledek, ale celá CESTA: nová zakázka → matice →
 * kliknutí. Chyba se objevila až ve třetím kroku a každý z nich sám o sobě
 * vypadal v pořádku.
 */
const ZOB = require('./zobrazeni.js');
{
  const novaZad = () => {
    const Z = JSON.parse(JSON.stringify(eng.DEFAULT_ZADANI));
    Z.typSachty = EXT;
    Z.prechodovePlechy = false;   // tak začíná nová zakázka (zakazka.js)
    return Z;
  };
  const zahrnuto = (Z) => eng.vypocet(JSON.parse(JSON.stringify(Z)), C, JEKLY, false)
    .volitelneKatalog.find(x => x.key === 'prechodove').zahrnuto;
  /* Přesně to, co dělá volitelneToggle('prechodove', v). */
  const toggle = (Z, v) => { Z.volitelne.prechodove = null; Z.prechodovePlechy = v; };

  const Z = novaZad();
  test('nová zakázka má zálohu volnou (null = řiď se zadáním)',
    Z.volitelne.prechodove === null, Z.volitelne.prechodove);
  ZOB.zobrazeniVychoziAplikuj({ vychozi: { 'ock.prechodove': true } }, Z, null);
  test('matice Výchozí plechy zapne', Z.prechodovePlechy === true && zahrnuto(Z) === true);
  test('a NEUMLČÍ přitom zálohu', Z.volitelne.prechodove === null, Z.volitelne.prechodove);
  toggle(Z, false);
  test('po matici jde položka odškrtnout', zahrnuto(Z) === false);
  toggle(Z, true);
  test('a zase zaškrtnout', zahrnuto(Z) === true);

  const Z2 = novaZad();
  Z2.prechodovePlechy = true;
  ZOB.zobrazeniVychoziAplikuj({ vychozi: { 'ock.prechodove': false } }, Z2, null);
  test('matice umí plechy i vypnout', Z2.prechodovePlechy === false && zahrnuto(Z2) === false);
  test('a ani přitom zálohu neumlčí', Z2.volitelne.prechodove === null);

  /* Vyjmutí z cyklu se týká JEN přechodových plechů — ty mají vlastní pole.
   * Ostatní volitelné položky musí matice dál ovládat, jinak bych opravou
   * jedné věci rozbil celou matici. */
  const Z3 = novaZad();
  const puvHaky = Z3.volitelne.haky;
  ZOB.zobrazeniVychoziAplikuj({ vychozi: { 'ock.haky': !puvHaky } }, Z3, null);
  test('matice ostatní volitelné položky dál ovládá', Z3.volitelne.haky === !puvHaky);
  const Z3b = novaZad();
  const puvSokl = Z3b.volitelne.sokl;
  ZOB.zobrazeniVychoziAplikuj({ vychozi: { 'ock.sokl': !puvSokl } }, Z3b, null);
  test('a to i u soklu', Z3b.volitelne.sokl === !puvSokl);

  /* UZDRAVENÍ. Zakázka uložená před opravou má zálohu nenulovou a zaškrtávátko
   * v ní bylo mrtvé. Oprava příčiny takovým zakázkám nepomůže — musí je
   * uvolnit první kliknutí. */
  const Z4 = novaZad();
  Z4.volitelne.prechodove = true;
  Z4.prechodovePlechy = false;
  test('stará poškozená zakázka: zadání říká ne, ale položka se počítá',
    zahrnuto(Z4) === true);
  toggle(Z4, false);
  test('první kliknutí ji uzdraví',
    Z4.volitelne.prechodove === null && zahrnuto(Z4) === false);
}

{
  const ui = fs.readFileSync(__dirname + '/ui/kalk_ock.js', 'utf8');
  const zob = fs.readFileSync(__dirname + '/zobrazeni.js', 'utf8');
  test('zaškrtávátko plechů uvolní zálohu, než zapíše',
    ui.indexOf("set('Z.volitelne.prechodove', null);") >= 0
    && ui.indexOf("set('Z.prechodovePlechy', v);") >= 0);
  /* Přes set(), ne napřímo: set() hlídá zámek varianty, takže na uzamčené
   * zakázce neprojde ani jedno volání. Vynulovat pole natvrdo by zámek obešlo
   * a uzamčená nabídka by se tiše změnila. */
  test('a dělá to přes set(), takže zámek varianty platí',
    ui.indexOf('Z.volitelne.prechodove = null;\n') < 0);
  /* Pořadí není kosmetika: uvolnit zálohu až PO zápisu by na zakázce, kde
   * záloha přebíjí, znamenalo, že první kliknutí zase nic neudělá. */
  test('a v tomhle pořadí — nejdřív uvolnit zálohu, pak zapsat',
    ui.indexOf("set('Z.volitelne.prechodove', null);") < ui.indexOf("set('Z.prechodovePlechy', v);"));
  test('matice Výchozí přechodové plechy v cyklu přeskakuje',
    zob.indexOf("if (k === 'prechodove') return;") >= 0);
  test('ale vlastní pole jim pořád nastavuje',
    zob.indexOf("zobrazeniPolozkaVychozi(mat, 'ock.prechodove'") >= 0);
}

console.log('\n' + (fail ? 'SELHALO ' + fail + ' z ' + (ok + fail) : 'OK ' + ok));
if (fail) process.exit(1);
