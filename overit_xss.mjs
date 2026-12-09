/* Ověření v prohlížeči: uložená zakázka nespustí cizí skript (B69, B70, B87).
 *
 * PROČ TAHLE SADA. Hloubkový test 24. 9. 2026 našel dvě cesty, kudy uložená
 * zakázka spustila JavaScript každému, kdo ji otevřel — i administrátorovi:
 *   B69 — „číselná" pole zakázky (sazba DPH, typ portálu, zasklení,
 *         světlíky, čistý vstup, šířka rámu, rohové sloupky, název skla,
 *         hodiny a rezerva PROJ) šla do HTML bez escapování;
 *   B70 — typ pásu opláštění se stal cestou `cenaPath` v obsluze `onchange`
 *         bez escJs, a cesta `C.__proto__.x` znečistila Object.prototype.
 * test_escape.js je neviděl, protože hlídá seznam jmen proměnných ve
 * zdrojáku (B87). Tahle sada se na zdroják nedívá: vloží neškodný payload do
 * dat zakázky, načte ji stejnou cestou jako ze serveru (importZakazka),
 * vykreslí záložky pro obchodníka i administrátora a zkontroluje, že se nic
 * nespustilo. Payload jen zapíše značku do window.__XSS.
 *
 * B82 — příloha zakázky s `javascript:` adresou se kliknutím na Stáhnout
 *       spustila (hloubkový test 24. 9. 2026).
 *
 * B166 — audit 25 (15. 10. 2026): sada nehlídala cenovou výjimku varianty
 *        (data.cenovaVyjimka), lištu zámku u AKTIVNÍ zamčené varianty
 *        a žlutou lištu #404 se zálohou z localStorage (doplněno 16. 10.).
 *
 * VZ-E1 #600 (16. 11. 2026): další zákazník na zakázce — název, IČO, kontakt
 *        a sídlo v přepínači, kartě Zákazníci zakázky (OCK i Přehled),
 *        v hlavičce s otevřeným zákazníkem, ve formuláři „Nový zákazník",
 *        v potvrzení odstranění a ve sloupci Zákazník seznamu variant.
 *
 * Spuštění: NODE_PATH=$(npm root -g) node overit_xss.mjs  (KNG_DIST = jiný dist)
 */
import { createRequire } from 'module';
import path from 'path';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) {
  console.error('Playwright není k dispozici. NODE_PATH=$(npm root -g) node overit_xss.mjs');
  process.exit(2);
}

const KDE = pathToFileURL(path.resolve(process.env.KNG_DIST || 'dist/kalkulacka.html')).href;
let ok = 0, fail = 0;
const zkus = (popis, podminka, detail) => {
  if (podminka) { ok++; console.log('  ✓ ' + popis); }
  else { fail++; console.log('  ✕ ' + popis + (detail === undefined ? '' : '  → ' + detail)); }
};

const b = await chromium.launch({ args: ['--no-sandbox'] });

/* ZT (8. 12. 2026): POKUSY BĚŽÍ SOUBĚŽNĚ. Každý pokus má dál vlastní čerstvou
 * stránku ve vlastním kontextu prohlížeče (b.newPage = nový kontext, tedy i
 * vlastní localStorage) a stejná čekání jako dřív — mění se jen to, že se
 * nečeká jeden na druhý. Výsledky se vypíšou v původním pořadí, takže výpis
 * i počet kontrol (402) zůstávají stejné. Počet souběžných stránek:
 * KNG_XSS_SOUBEH (výchozí = počet jader, nejvýš 4; 1 = postaru za sebou).
 * Strop 4 s na tiskový náhled zůstává — při souběhu na pomalém stroji je
 * proto souběh omezený počtem jader. */
const SOUBEH = Math.max(1, Math.min(4, Number(process.env.KNG_XSS_SOUBEH) || (await import('os')).cpus().length || 1));
/* ulohy: pole funkcí async (zk) => …; zk(popis, podminka, detail) sbírá
 * kontroly do výsledku úlohy. Vrací se po úlohách v zadaném pořadí. */
async function soubezne(ulohy) {
  const vysledky = new Array(ulohy.length);
  let dalsi = 0;
  async function pracovnik() {
    while (dalsi < ulohy.length) {
      const i = dalsi++;
      const out = [];
      try { await ulohy[i]((popis, podminka, detail) => out.push([popis, podminka, detail])); }
      catch (e) { out.push(['úloha ' + (i + 1) + ' doběhla bez výjimky', false, String(e && e.stack || e).slice(0, 400)]); }
      vysledky[i] = out;
    }
  }
  await Promise.all(Array.from({ length: Math.min(SOUBEH, ulohy.length) }, pracovnik));
  return vysledky;
}
const vypis = (vysledky) => { for (const out of vysledky) for (const [popis, podminka, detail] of out) zkus(popis, podminka, detail); };

/* Jeden pokus = čerstvá stránka, zakázka s payloadem, import, vykreslení
 * zadaných záložek, případně akce uživatele (změna ceny). */
async function pokus(nastav, { admin, zalozky, akce }) {
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  await p.goto(KDE);
  await p.waitForTimeout(400);
  const r = await p.evaluate(async ({ nastavSrc, admin, zalozky, akceSrc }) => {
    window.__XSS = [];
    const PAY = (z) => `"><img src=x onerror="window.__XSS.push('${z}')">`;
    const PAYJS = (z) => `1');window.__XSS.push('${z}');//`;
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0999'; z.nazevAkce = 'Zkušební';
    const d = z.varianty[0].data;
    if (typeof zkusebniCenik === 'function') d.cenik = zkusebniCenik();
    (new Function('z', 'd', 'PAY', 'PAYJS', nastavSrc))(z, d, PAY, PAYJS);
    NAST.jeAdmin = admin; NAST.nahledRole = admin ? '' : 'Obchodník';
    ZAK = importZakazka(JSON.parse(JSON.stringify(z)));
    syncVarianta();
    const chyby = [];
    for (const t of zalozky) {
      try { prepniTab(t); render(); } catch (e) { chyby.push(t + ': ' + e.message); }
      await new Promise(res => setTimeout(res, 120));
    }
    if (akceSrc) { try { await (new Function(akceSrc))(); } catch (e) { chyby.push('akce: ' + e.message); } }
    await new Promise(res => setTimeout(res, 250));
    return { xss: window.__XSS.slice(), proto: ({}).znecisteno, chyby };
  }, { nastavSrc: nastav, admin, zalozky, akceSrc: akce || '' });
  await p.close();
  return r;
}

const VSE = ['kalk', 'detail', 'spec', 'proj', 'detailproj', 'cenik'];
const POLE = [
  ['sazba DPH OCK (C.dph)', "d.cenik.dph = PAY('C.dph');"],
  ['sazba DPH PROJ (PC.dph)', "d.proj.cenik.dph = PAY('PC.dph');"],
  ...['typPortalu', 'zaskleni', 'svetlikyBoky', 'nadDvermi', 'bokyDveri', 'cistyVstupMm', 'sirkaRamuMm', 'rohoveSloupky']
    .map(k => ['zadání Z.' + k, `d.ock.zadani.${k} = PAY('Z.${k}');`]),
  /* #375: počet bočních světlíků se kreslí, jen když boky nejsou „bez". */
  ['zadání Z.svetlikyBokyKs (boky sklo)', "d.ock.zadani.bokyDveri = 'sklo'; d.ock.zadani.svetlikyBokyKs = PAY('Z.svetlikyBokyKs');"],
  /* #381: šířka bočního světlíku se kreslí jen v Modelu 2 při ručním počtu. */
  ['zadání Z.svetlikyBokySirkaMm (Model 2, ruční počet)', "d.ock.fixes = true; d.ock.zadani.bokyDveri = 'sklo'; d.ock.zadani.svetlikyBokyKs = 5; d.ock.zadani.svetlikyBokySirkaMm = PAY('Z.svetlikyBokySirkaMm');"],
  ['název skla v ceníku zakázky', "d.ock.zadani.typSachty='exteriérová'; d.cenik.skloBokyNazev = '<img src=x onerror=window.__XSS.push`sklo`>';"],
  ['hodiny položky PROJ', "const s=d.proj.zadani.sekce.find(x=>x.polozky&&x.polozky.some(p=>p.typ==='hod'&&!p.vyrazeno)); s.polozky.find(p=>p.typ==='hod'&&!p.vyrazeno).hodiny = PAY('PJ.hodiny');"],
  ['rezerva položky PROJ', "const s=d.proj.zadani.sekce.find(x=>x.polozky&&x.polozky.some(p=>p.typ==='hod'&&!p.vyrazeno)); s.polozky.find(p=>p.typ==='hod'&&!p.vyrazeno).rezerva = PAY('PJ.rezerva');"],
];

console.log('B69 — hodnoty ze zakázky v HTML');
/* Pozitivní kontrola (revize ZT N3, 8. 12. 2026): v souběhu se pokusy opírají
 * o onerror a pevná čekání. Jedna úloha mezi nimi proto payload do stránky
 * vloží NEBEZPEČNĚ (innerHTML) a musí ho zachytit — kdyby zátěž souběhu
 * zpozdila onerror za konec pokusu, ostatní kontroly by mlčky prošly. */
const POZITIVNI = async (zk) => {
  const r = await pokus('', { admin: true, zalozky: VSE,
    akce: "document.body.insertAdjacentHTML('beforeend', '<img src=x onerror=\"window.__XSS.push(\\'kontrola\\')\">');" });
  zk('pozitivní kontrola: nebezpečně vložený payload se v souběhu zachytí', r.xss.indexOf('kontrola') >= 0, JSON.stringify(r));
};
vypis(await soubezne([POZITIVNI].concat([false, true].flatMap(admin => POLE.map(([popis, nastav]) => async (zk) => {
  const r = await pokus(nastav, { admin, zalozky: VSE });
  zk(`${admin ? 'administrátor' : 'obchodník'}: ${popis} se nespustí`, r.xss.length === 0, JSON.stringify(r));
})))));

console.log('\nB70 — typ pásu opláštění');
const OPL = (typ) => `d.ock.fixes = false; Object.assign(d.ock.zadani, { zdvih: 17, prejezd: 2.7, sirka: 1.5, hloubka: 1.5, prohluben: 1 });
  d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: ${JSON.stringify(typ)}, doM: null }] } } };`;
/* Změna ceny u řádku opláštění — přesně to, co spustilo obsluhu onchange. */
const ZMEN = `for (const inp of document.querySelectorAll('#page-kalk input[onchange^="set("]')) {
  inp.value = '7'; inp.dispatchEvent(new Event('change', { bubbles: true })); }`;
vypis(await soubezne([['JavaScript v typu pásu', "C.x');window.__XSS.push('B70');//"],
                      ['cesta C.__proto__.znecisteno', 'C.__proto__.znecisteno']].map(([popis, typ]) => async (zk) => {
  const r = await pokus(OPL(typ), { admin: true, zalozky: ['kalk'], akce: ZMEN });
  zk('administrátor: ' + popis + ' se nespustí a prototyp zůstane čistý',
    r.xss.length === 0 && r.proto === undefined, JSON.stringify(r));
})));

console.log('\nB82 — příloha s javascript: adresou');
{
  const PRIL = `z.prilohy = [{ id: 'pr1', nazev: 'smlouva.pdf', velikost: 10, kdy: '2026-09-01',
    data: "javascript:window.__XSS.push('B82')" }];`;
  const KLIK = `const b = [...document.querySelectorAll('button')].find(x => /prilohyStahni/.test(x.getAttribute('onclick') || ''));
    if (!b) throw new Error('tlačítko Stáhnout nenalezeno'); b.click();`;
  vypis(await soubezne([false, true].map(admin => async (zk) => {
    const r = await pokus(PRIL, { admin, zalozky: ['kalk'], akce: KLIK });
    zk(`${admin ? 'administrátor' : 'obchodník'}: Stáhnout přílohu s javascript: nic nespustí`,
      r.xss.length === 0 && !r.chyby.length, JSON.stringify(r));
  })));
}

/* ================================================================
 * A2 — VŠECHNA POLE, OBĚ ROLE, VŠECHNY ZÁLOŽKY I PANELY NASTAVENÍ (25. 9. 2026)
 * ================================================================
 * Oddíly výš zkoušejí VYJMENOVANÁ pole — a seznam se rozejde s aplikací
 * stejně jistě, jako se rozešel seznam jmen v test_escape.js (B87). Tenhle
 * oddíl nevyjmenovává nic: projde všechny textové i číselné listy zakázky
 * (hlavička, zástupci, varianty i zámek, zadání OCK včetně pásů opláštění
 * a vlastních položek, ceník OCK i PROJ, sekce a položky PROJ, technická
 * specifikace, krycí listy, slevy, zaokrouhlení, poznámky, přílohy,
 * protokol) a dalších zdrojů dat, které aplikace kreslí (firemní údaje,
 * profil, seznam účtů, rejstřík zakázek, kartotéka zákazníků, zálohy,
 * kolize, žádosti o schválení, standard OCK, schémata slev). Do každého
 * listu vloží payload se ZNAČKOU CESTY a vykreslí všechny záložky i všechny
 * panely Nastavení — pro obchodníka i administrátora.
 *
 * Payload umí obojí naráz: v HTML vloží <img onerror>, v argumentu
 * onclick="fn('…')" uzavře řetězec. Kdekoli hodnota projde bez esc()/escJs(),
 * skončí značka cesty ve window.__XSS a výpis řekne, KTERÉ pole to bylo.
 *
 * Kontroluje se: 1) nic se nespustilo; 2) v DOM není žádný nezpracovaný
 * <img src=x> z payloadu; 3) žádný atribut on*="…" nenese payload
 * neescapovaný (spustil by se až kliknutím — esc() tam nechrání, B26);
 * 4) žádný odkaz javascript:; 5) vykreslení se nezhroutilo — spadlá
 * záložka by zbytek nevykreslila a díra by zůstala schovaná.
 *
 * Řídicí hodnoty (schéma, typ položky, stav slevy, směr zaokrouhlení…) se
 * schválně neotravují: nejsou to texty do stránky, ale přepínače větví
 * kódu, a jejich rozbití by jen zakrylo, co se v té větvi kreslí. */
console.log('\nA2 — všechna pole zakázky i ostatní zdroje dat, obě role, všechny záložky a panely');

const KOD_STRANKY = `
  window.__XSS = [];
  const PAY = (c) => "');window.__XSS.push('" + c + "');//\\"><img src=x onerror=\\"window.__XSS.push('" + c + "')\\">";
  const SKIP = new Set(['schema', 'priponySchema', 'aktivni', 'cenikRada', 'typ', 'sazba', 'fixKey', 'rezim',
                        'smer', 'stav', 'druh', 'role', 'ridici', 'varianta', 'zapnuto', 'jazyk', 'cast', 'zamceno']);
  /* Projde strom a každý textový i číselný list nahradí payloadem se značkou
   * své cesty. Parametr jen omezuje cesty, jenText vynechá čísla (tam, kde je
   * počítá server a klient je jen vypisuje). */
  function otrav(o, cesta, jen, jenText) {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) {
      const c = cesta ? cesta + '.' + k : k;
      const v = o[k];
      if (v && typeof v === 'object') { otrav(v, c, jen, jenText); continue; }
      if (typeof v !== 'string' && (jenText || typeof v !== 'number')) continue;
      if (SKIP.has(k)) continue;
      if (jen && !jen(c)) continue;
      o[k] = PAY(c);
    }
  }
  /* Zakázka s NAPLNĚNÝMI větvemi: dva pásy opláštění, vlastní položky OCK,
   * vlastní položka PROJ, ruční pole krycích listů, extra řádek specifikace,
   * poznámka, příloha, záznam protokolu a druhá, ODESLANÁ varianta. Prázdná
   * větev se nekreslí, takže by se v ní díra neukázala. */
  function zakazkaPlna() {
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0999'; z.nazevAkce = 'Zkušební';
    z.objednatel = 'Zákazník'; z.kontakt = 'Kontakt'; z.ico = '12345678'; z.adresa = 'Stavba 1';
    for (const k of Object.keys(z.zastupci)) z.zastupci[k] = 'x';
    z.autor = 'obchodnik@priklad.cz'; z.autorJmeno = 'Obchodník Zkušební';
    const d = z.varianty[0].data;
    if (typeof zkusebniCenik === 'function') d.cenik = zkusebniCenik();
    Object.assign(d.ock.zadani, { zdvih: 17, prejezd: 2.7, sirka: 1.5, hloubka: 1.5, prohluben: 1, patra: 5,
      typSachty: 'exteriérová' });
    d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: 'plech', doM: 3 }, { typ: 'sklo', doM: null }] } } };
    if (!d.ock.zadani.vlastniPolozky) d.ock.zadani.vlastniPolozky = {};
    for (const s of ['hrubaOck', 'atyp', 'oplasteni', 'volitelne', 'rezie'])
      d.ock.zadani.vlastniPolozky[s] = [{ nazev: 'Vlastní ' + s, mnozstvi: 1, cena: 10, jednotka: 'ks' }];
    d.proj.zadani.sekce[0].polozky.push({ nazev: 'Vlastní PROJ', typ: 'hod', sazba: 'projektant', hodiny: 1, rezerva: 0, kid: 'pk1' });
    d.techspec.hodnoty = { nazevAkce: 'x' }; d.techspec.extra = [{ label: 'Extra', hodnota: 'h' }];
    d.kryci.hodnoty = {}; d.kryciProj.hodnoty = {};
    if (typeof KRYCI_SEKCE !== 'undefined') KRYCI_SEKCE.forEach(s => (s.pole || []).forEach(p => { d.kryci.hodnoty[p.id] = 'x'; }));
    if (typeof KRYCI_PROJ_SEKCE !== 'undefined') KRYCI_PROJ_SEKCE.forEach(s => (s.pole || []).forEach(p => { d.kryciProj.hodnoty[p.id] = 'x'; }));
    Object.assign(d.sleva, { procenta: 3, schema: 'Standardní obchodní sleva', poznamka: 'p', kdo: 'x' });
    Object.assign(d.slevaProj, { procenta: 2, schema: 'Standardní obchodní sleva', poznamka: 'p', kdo: 'x' });
    d.cenikRucni = { marze: 0.2 }; d.zadaniRucni = { zdvih: 17 };
    if (typeof poznamkyPridej === 'function') poznamkyPridej(z, 'Poznámka', { kdo: 'x', druh: 'interni' });
    if (typeof prilohyPridej === 'function')
      prilohyPridej(z, { nazev: 'smlouva.pdf', data: 'data:application/pdf;base64,AAAA', velikost: 10, typ: 'application/pdf', popis: 'p' }, { kdo: 'x' });
    if (typeof protokolZapis === 'function') protokolZapis(z, { co: 'změna', kdo: 'x', kde: 'Zakázka', pred: 'a', po: 'b' });
    const v2 = novaVarianta('Varianta 2', JSON.parse(JSON.stringify(d)));
    v2.zakaznik = 'z'; v2.pozn = 'p'; z.varianty.push(v2);
    if (typeof zamkniVariantu === 'function') zamkniVariantu(v2, { kdo: 'x', cislo: '2026 - OPR - CN - 0999.2', typ: 'CN', popis: 'tisk' });
    return z;
  }
  const ucet = (n) => ({ email: n + '@priklad.cz', jmeno: 'Účet ' + n, titul: 'Ing.', funkce: 'f', telefon: '+420 111 222 333',
                         role: 'Obchodník', aktivni: true, zalozen: '2026-09-01T00:00:00.000Z', posledniPrihlaseni: '2026-09-02T00:00:00.000Z' });
  const OBLASTI = {
    'hlavička, zástupci, foto, autor': (z) => otrav(z, '', c => !/^(varianty|poznamky|prilohy|prilohySmazane|protokol)\\b/.test(c)),
    'varianty: název, zákazník, pozn., id, zámek': (z) => z.varianty.forEach((v, i) => otrav(v, 'varianty.' + i, c => !/\\.data\\./.test(c))),
    'zadání OCK (všechna pole)': (z, d) => otrav(d.ock.zadani, 'ock.zadani', c => !/oplasteni|vlastniPolozky/.test(c)),
    'pásy opláštění a vlastní položky OCK': (z, d) => { otrav(d.ock.zadani.oplasteni, 'ock.zadani.oplasteni'); otrav(d.ock.zadani.vlastniPolozky, 'ock.zadani.vlastniPolozky'); },
    'ceník OCK (sazby, názvy, popisy)': (z, d) => otrav(d.cenik, 'cenik'),
    'zadání PROJ (sekce a položky)': (z, d) => otrav(d.proj.zadani, 'proj.zadani'),
    'ceník PROJ': (z, d) => otrav(d.proj.cenik, 'proj.cenik'),
    'technická specifikace': (z, d) => otrav(d.techspec, 'techspec'),
    'krycí listy OCK a PROJ': (z, d) => { otrav(d.kryci, 'kryci'); otrav(d.kryciProj, 'kryciProj'); },
    'slevy, zaokrouhlení, ruční hodnoty': (z, d) => { otrav(d.sleva, 'sleva'); otrav(d.slevaProj, 'slevaProj'); otrav(d.zaokr, 'zaokr');
      otrav(d.zaokrProj, 'zaokrProj'); otrav(d.cenikRucni, 'cenikRucni'); otrav(d.zadaniRucni, 'zadaniRucni'); },
    'poznámky, přílohy, protokol': (z) => { otrav(z.poznamky, 'poznamky'); otrav(z.prilohy, 'prilohy'); otrav(z.protokol, 'protokol'); },
    /* B124 (audit 2. 10. 2026): data období od 29. 9. — plán plateb PROJ
     * v zakázce (vlastní milník = volné znění splátky) a materiál „jiné"
     * v opláštění po stěnách (ruční název). */
    'B124: plán plateb v zakázce (vlastní milník, volné znění)': (z, d) => {
      /* P6 (zámek strany, 13. 10. 2026): plán plateb PROJ jen u zakázky projekce (číslo OVP). */
      z.cislo = '2026 - OVP - CN - 0999';
      /* plán se kreslí jen u činností s cenou — v sestavení bez ceníku dostanou sazby a paušály PROJ nenulovou hodnotu */
      ['sazby', 'fixy'].forEach(k => { const o = d.proj.cenik[k]; if (o) Object.keys(o).forEach(q => { if (typeof o[q] === 'number') o[q] = 1000; }); });
      d.kryciProj.planPlateb = { v: 1, predvolba: 'vlastni', prepis: {},
        cinnosti: { zamereni: [{ p: 50, m: 'vlastni', t: 'x' }, { p: 50, m: 'podpis' }], studie: [{ p: 100, m: 'vlastni', t: 'y' }],
          dps: [{ p: 50, m: 'vlastni', t: 'x' }, { p: 50, m: 'podpis' }], ic: [{ p: 100, m: 'vlastni', t: 'y' }] } };
      otrav(d.kryciProj.planPlateb, 'kryciProj.planPlateb', c => /\.t$/.test(c)); },
    'B124: materiál „jiné" v opláštění (ruční název)': (z, d) => {
      d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: 'jine', nazev: 'x', naklad: 100, doM: 3 }, { typ: 'sklo', doM: null }] },
        B: { odM: 0, pasy: [{ typ: 'jine', nazev: 'y', naklad: 120, doM: null }] } } };
      otrav(d.ock.zadani.oplasteni, 'ock.zadani.oplasteni', c => /nazev$/.test(c)); },
    /* B150 (audit 12. 10. 2026): usazení OCK na levé a pravé boční stěně
     * (#396) jde z technické specifikace do nabídky — dosud neotrávené. */
    'B150: usazení OCK v nabídce (levá a pravá boční stěna)': (z, d) => {
      d.techspec.hodnoty = Object.assign(d.techspec.hodnoty || {}, { usazeniLeva: 'x', usazeniPrava: 'y' });
      otrav(d.techspec.hodnoty, 'techspec.hodnoty', c => /usazeni(Leva|Prava)$/.test(c)); },
    /* B166 (audit 25, 16. 10. 2026): cenová výjimka varianty — kdo požádal,
     * kdo rozhodl a důvod zamítnutí jdou do záložky Schvalování a do lišt. */
    'B166: cenová výjimka (data.cenovaVyjimka)': (z, d) => {
      /* karta výjimky se kreslí, jen když se varianta od ceníku liší — pás „jiné" pod sazbou */
      /* sestavení bez ceníku má sazby opláštění nulové — nejnižší sazba by nebyla */
      Object.assign(d.cenik, { skloBokyKc: 1000, skloCelniKc: 1000, cetrisKc: 1000 });
      d.ock.zadani.oplasteni = { rezim: 'poStenach', steny: { A: { odM: 0, pasy: [{ typ: 'jine', nazev: 'Pás pod sazbou', naklad: 1, doM: null }] } } };
      d.cenovaVyjimka = { stav: (typeof VYJ_ZAMITNUTO !== 'undefined' ? VYJ_ZAMITNUTO : 'zamítnuto'), obsah: 'x', polozek: 1, pasu: 1,
        pozadal: 'x', pozadalKdy: 'x', schvalil: 'x', schvalilKdy: 'x', zamitl: 'x', zamitlKdy: 'x', zamitnutoDuvod: 'x' };
      otrav(d.cenovaVyjimka, 'cenovaVyjimka', c => !/\.(obsah|polozek|pasu)$/.test(c)); },
    /* B187 (audit 18. 10. 2026, dávka H1): karta výjimky v pohledu toho, kdo
     * smí rozhodnout — sazby (použitá / ceníková), dopad na cenu a světlíky
     * „jiné" u dveří se kreslí jen jemu. Payload v názvu pásu stěn B–D
     * (z něj se jmenuje i světlík nad dveřmi z materiálu stěn). */
    'B187: karta výjimky schvalovatele (sazby, dopad, světlíky)': (z, d) => {
      Object.assign(d.cenik, { skloBokyKc: 1000, skloCelniKc: 1000, cetrisKc: 1000 });
      const zd = d.ock.zadani; zd.nadDvermi = 'material'; zd.nastupiste = 2;
      zd.prejezd = 2.7; zd.zdvih = 9; zd.prohluben = 1.05; zd.sirka = 2; zd.hloubka = 2.2;
      const jine = (st) => ({ odM: 0, pasy: [{ typ: 'jine', nazev: PAY('vyj.pas.' + st), naklad: 1, doM: null }] });
      zd.oplasteni = { rezim: 'poStenach', steny: { B: jine('B'), C: jine('C'), D: jine('D') } }; },
    /* B166: lišta zámku se kreslí jen u AKTIVNÍ zamčené varianty — oblast
     * „varianty" výš otravuje zámek varianty, která aktivní není. */
    'B166: lišta zámku u aktivní zamčené varianty': (z) => {
      const v2 = z.varianty[1];
      otrav(v2, 'varianty.1', c => /^varianty\.1\.(nazev|zakaznik|pozn|zamek\.(kdo|popis|cislo|kdy)|zamek\.tisky\.\d+\.(kdo|popis|kdy))$/.test(c));
      z.__aktivni = v2.id; },
  };
  /* Oblast, která se kreslí jen v jednom místě, musí doložit, že se
   * opravdu vykreslila (jinak by obecná pojistka „payload ve stránce"
   * prošla díky jiným polím). Volá se po každé záložce, panelu a na konci. */
  const OVERENI = {
    'B150: usazení OCK v nabídce (levá a pravá boční stěna)': (ramy) => ramy.some(f => f.contentDocument && f.contentDocument.documentElement
      && /techspec\.hodnoty\.usazeniLeva/.test(f.contentDocument.documentElement.innerHTML)
      && /techspec\.hodnoty\.usazeniPrava/.test(f.contentDocument.documentElement.innerHTML)),
    'B187: karta výjimky schvalovatele (sazby, dopad, světlíky)': () => {
      const el = document.getElementById('page-schvalovani'); const h = el ? el.innerHTML : '';
      return /vyj\.pas\.B/.test(h) && /ceníková/.test(h) && /Dopad celkem proti ceníku/.test(h)
        && /Světlíky „jiné" u dveří[^<]*vyj\.pas\./.test(h); },
    'B166: lišta zámku u aktivní zamčené varianty': () => {
      const el = document.getElementById('zamekLista');
      return !!el && /varianty\.1\.nazev/.test(el.innerHTML) && /varianty\.1\.zamek\.popis/.test(el.innerHTML); },
    'B150 + UE: dialog Upravit… (dřív Kontakt…, úprava cizího účtu)': () => ['onlineUzKTitul', 'onlineUzKJmeno', 'onlineUzKFunkce', 'onlineUzKTelefon', 'onlineUzKEmail']
      .every(id => { const el = document.getElementById(id); return !!el && /__XSS\.push/.test(el.value); }),
  };
  const DALSI = {
    'firemní údaje (NAST.firma)': () => otrav(NAST.firma, 'NAST.firma'),
    'profil, seznam účtů': () => { otrav(ONLINE_STAV.ja, 'ja', c => !/email/.test(c));
      ONLINE_STAV.uzivatele = [ucet('u1'), ucet('u2')]; ONLINE_STAV.uzivateleNacteno = true; otrav(ONLINE_STAV.uzivatele, 'uzivatele', null, true);
      NAST.uzivatele = [ucet('u3')]; otrav(NAST.uzivatele, 'NAST.uzivatele', null, true); },
    'B150 + UE: dialog Upravit… (dřív Kontakt…, úprava cizího účtu)': () => {
      /* Správa účtů se kreslí jen online (stránka ze souboru = nouzový
       * režim). Online se tu jen předstírá; dotazy na server zůstanou
       * viset, aby nic nepřepsalo připravená data. */
      window.onlineMozne = () => true; window.fetch = () => new Promise(() => {});
      otrav(ONLINE_STAV.ja, 'ja', c => !/email|role/.test(c));
      ONLINE_STAV.uzivatele = [ucet('u1'), ucet('u2')]; ONLINE_STAV.uzivateleNacteno = true; otrav(ONLINE_STAV.uzivatele, 'uzivatele', null, true);
      ONLINE_STAV.kontaktPro = ONLINE_STAV.uzivatele[0].email; },
    'rejstřík zakázek': () => { ONLINE_STAV.rejstrik = [1, 2].map(i => Object.assign(uloRejstrikZaznam(ZAK, { soubor: 'zak' + i }), { autor: 'a@priklad.cz' }));
      otrav(ONLINE_STAV.rejstrik, 'rejstrik', null, true); },
    'kartotéka zákazníků': () => { const k = zakaznikNovy(); for (const q of Object.keys(k)) if (typeof k[q] === 'string') k[q] = 'x';
      k.ico = '12345678'; ZAK_DB.seznam = [k]; ZAK_DB.nacteno = true; ZAK_DB.hledat = 'x'; otrav(ZAK_DB.seznam, 'zakaznici'); otrav(ZAK_DB, 'ZAK_DB', c => /hledat|hlaska/.test(c)); },
    'zálohy, kolize, hlášky, verze serveru': () => { ONLINE_STAV.otisky = [{ den: '2026-09-01', porizena: '2026-09-01T01:00:00.000Z', zdroj: 'nocni', pocetZakazek: 3, pocetUctu: 2, kdo: 'x' }];
      ONLINE_STAV.otiskyNacteno = true; otrav(ONLINE_STAV.otisky, 'otisky', null, true);
      ONLINE_STAV.kolize = { soubor: 'x', kdo: 'x', naDisku: 'x', kdy: 'x' }; otrav(ONLINE_STAV.kolize, 'kolize');
      ONLINE_STAV.hlaska = PAY('hlaska'); ONLINE_STAV.soubor = PAY('soubor'); ONLINE_STAV.serverVerze = PAY('serverVerze');
      ONLINE_STAV.prostrediPopis = PAY('prostrediPopis'); ONLINE_STAV.razitko = PAY('razitko'); },
    'žádosti o schválení (cizí zakázky)': () => { SCHV_CIZI.stav = 'hotovo'; SCHV_CIZI.rozsah = 'vse';
      SCHV_CIZI.zadosti = [{ klic: 'z1', cast: 'ock', cislo: 'c', nazevAkce: 'n', variantaId: 'v1', variantaNazev: 'V', ridici: true, zamceno: false,
        upraveno: '2026-09-01T00:00:00.000Z', sleva: { procenta: 5, role: 'Obchodník', schema: 's', poznamka: 'p', stav: 'čeká na schválení',
        schvalil: 's', schvalilKdy: 'k', schvalenoProc: 0, zamitl: 'z', zamitlKdy: 'k', zamitnutoProc: 0, zamitnutoDuvod: 'd' } }];
      otrav(SCHV_CIZI.zadosti, 'schvalovani', null, true); },
    'standard OCK a schémata slev': () => { otrav(NAST.standard, 'standard', null, true); otrav(NAST.slevy.schemata, 'slevy.schemata'); },
    /* B124: firemní plán plateb (texty milníků katalogu) a číselník
     * dodatkových textů s jazykovými variantami (#379) — klíč i texty. */
    'B124: firemní plán plateb (katalog milníků)': () => {
      ZAK.cislo = '2026 - OVP - CN - 0999';   // P6: plán plateb PROJ jen u zakázky projekce
      const pc = ZAK.varianty[0].data.proj.cenik;
      ['sazby', 'fixy'].forEach(k => { const o = pc[k]; if (o) Object.keys(o).forEach(q => { if (typeof o[q] === 'number') o[q] = 1000; }); });
      NAST.firma.planPlatebProj = JSON.parse(JSON.stringify(PLAN_PROJ_VYCHOZI));
      otrav(NAST.firma.planPlatebProj.milniky, 'firma.planPlatebProj.milniky', c => /\.cz$/.test(c), true); },
    /* #401 (12. 10. 2026): zveřejněný slovník ze serveru. Překlady jdou do
     * HTML náhledů i do Wordu, razítko verze (kdo, poznámka, historie) do
     * Nastavení → Slovník. Otráví se VŠECHNY překlady i jedno heslo samo
     * a položí se TOUŽ cestou jako po přihlášení (onlineSlovnikPoloz → kontrola
     * tvaru → prekladImport); jazyk aplikace EN, aby se překládalo. */
    '#401: zveřejněný slovník (překlady a razítko verze)': () => {
      const hesla = {};
      Object.keys(PREKLAD).forEach((k, i) => { hesla[k] = [PAY('slovnik.en.' + i), PAY('slovnik.de.' + i), PAY('slovnik.fr.' + i)]; });
      hesla[PAY('slovnik.klic')] = [PAY('slovnik.klic.en'), '', ''];
      ONLINE_STAV.slovnik = { schema: 1, platny: { verze: 2, kdy: PAY('slovnik.kdy'), kdo: PAY('slovnik.kdo'),
        poznamka: PAY('slovnik.poznamka'), pocet: Object.keys(hesla).length, hesla },
        historie: [{ verze: 1, kdy: PAY('slovnik.h.kdy'), kdo: PAY('slovnik.h.kdo'), poznamka: PAY('slovnik.h.poznamka') }] };
      if (!onlineSlovnikPoloz(hesla)) throw new Error('otrávený slovník neprošel kontrolou tvaru — test by nic neověřil');
      /* cizojazyčná nabídka se tiskne v eurech — bez kurzu by se náhled nevytvořil */
      ZAK.varianty.forEach(v => { v.data.cenik.kurzEurKc = 25; if (v.data.proj && v.data.proj.cenik) v.data.proj.cenik.kurzEurKc = 25; });
      NAST.jazyk = 'en'; },
    'B124: číselník dodatků a jejich překlady': () => {
      const k1 = 'Sklo VSG s mléčnou fólií', k2 = PAY('popisy.klic');
      ONLINE_STAV.popisy = { texty: { [k1]: 'x', [k2]: 'y' }, jazyky: { [k1]: { en: 'e', de: 'd', fr: 'f' }, [k2]: { en: 'e' } },
        kdo: 'x', kdy: '2026-10-06T00:00:00.000Z' };
      otrav(ONLINE_STAV.popisy, 'popisy', c => !/^popisy\.(kdy)$/.test(c), true);
      if (typeof DEFAULT_CENIK !== 'undefined') { DEFAULT_CENIK.popisy = Object.assign({}, ONLINE_STAV.popisy.texty);
        DEFAULT_CENIK.popisyJazyky = JSON.parse(JSON.stringify(ONLINE_STAV.popisy.jazyky)); } },
  };
  async function pokus(oblast, admin) {
    window.__XSS = [];
    const chyby = [];
    const z = zakazkaPlna(); const d = z.varianty[0].data;
    NAST.jeAdmin = admin; NAST.nahledRole = admin ? '' : 'Obchodník';
    ONLINE_STAV.bezi = true; ONLINE_STAV.sondaHotova = true;
    ONLINE_STAV.ja = { email: 'tester@priklad.cz', jmeno: 'Tester', titul: '', funkce: 'f', telefon: '', podpis: '',
                       role: admin ? 'Administrátor' : 'Obchodník' };
    if (OBLASTI[oblast]) OBLASTI[oblast](z, d);
    z.aktivni = z.__aktivni || z.varianty[0].id; delete z.__aktivni;
    try { ZAK = importZakazka(JSON.parse(JSON.stringify(z))); } catch (e) { chyby.push('importZakazka: ' + e.message); ZAK = z; }
    try { syncVarianta(); } catch (e) { chyby.push('syncVarianta: ' + e.message); }
    if (DALSI[oblast]) { try { DALSI[oblast](); } catch (e) { chyby.push('příprava dat: ' + e.message); } }
    /* render() výjimku sám chytá: vypíše pruh #render-chyba a znovu ji hodí
     * až ze setTimeout. try/catch kolem render() by ji tedy neviděl — čte se
     * pruh a zvenku (Playwright) se sbírají i chyby stránky. */
    const pruh = (kde) => { const el = document.getElementById('render-chyba');
      if (el && el.style.display !== 'none' && el.textContent.trim()) { chyby.push(kde + ': ' + el.textContent.trim().slice(0, 160)); el.style.display = 'none'; el.textContent = ''; } };
    let overeno = OVERENI[oblast] ? false : null;
    const over = (ramy) => { if (overeno === false) { try { overeno = !!OVERENI[oblast](ramy || []); } catch (e) { overeno = false; } } };
    for (const t of TABY) {
      try { prepniTab(t); render(); } catch (e) { chyby.push('záložka ' + t + ': ' + e.message); }
      pruh('záložka ' + t); over();
      await new Promise(r => setTimeout(r, 60));
    }
    try { otevriNastaveni(); } catch (e) { chyby.push('nastavení: ' + e.message); }
    for (const p of nastPanelyViditelne()) {
      try { nastPanel(p.id); } catch (e) { chyby.push('panel ' + p.id + ': ' + e.message); }
      pruh('panel ' + p.id); over();
      await new Promise(r => setTimeout(r, 40));
    }
    /* B124: TISKOVÉ NÁHLEDY (nabídka OCK a PROJ, krycí listy, detail
     * výpočtu, porovnání variant). Otevírají se do nového okna — tady do
     * rámu v téže stránce, který sdílí window.__XSS, takže payload spuštěný
     * v náhledu se počítá stejně. Dialogy se odpovídají samy (potvrd → ano,
     * volba → první možnost), každý náhled má strop 4 s: zaseknutý náhled
     * je chyba vykreslení, ne nekonečné čekání (past overit_dialogy). */
    const ramy = [];
    const puvOpen = window.open, puv = { potvrd: window.potvrd, volba: window.volba, dotaz: window.dotaz, hlaska: window.hlaska };
    window.open = () => { const f = document.createElement('iframe'); f.style.display = 'none'; document.body.appendChild(f);
      f.contentWindow.__XSS = window.__XSS; f.__fn = window.__nahledFn; ramy.push(f); return f.contentWindow; };
    window.potvrd = async () => true; window.volba = async (t, m) => (m && m[0] && m[0].kod) || null;
    window.dotaz = async () => ''; window.hlaska = async () => undefined;
    /* Zábrany dokumentů (#377) se tu vypínají: zkouší se escapování, ne
     * kontrola zakázky — zakázka s payloadem by jinak náhled zastavila. */
    const puvZabrana = window.dokumentZabrana; window.dokumentZabrana = () => '';
    const NAHLEDY = [['nabidkaNahled'], ['nabidkaProjNahled'], ['kryciTiskPohled', 'bo'], ['kryciTiskPohled', 'techdata'],
      ['kryciProjTiskPohled', 'bo'], ['kryciProjTiskPohled', 'techdata'], ['detailTisk'], ['porovnaniTisk'], ['porovnaniPolozkyTisk']];
    for (const [fn, arg] of NAHLEDY) {
      if (typeof window[fn] !== 'function') { chyby.push('náhled ' + fn + ' neexistuje'); continue; }
      window.__nahledFn = fn + (arg ? '(' + arg + ')' : '');
      try {
        await Promise.race([Promise.resolve().then(() => window[fn](arg)),
          new Promise((_, ne) => setTimeout(() => ne(new Error('náhled se do 4 s nedokončil')), 4000))]);
      } catch (e) { chyby.push('náhled ' + fn + ': ' + e.message); }
    }
    window.open = puvOpen; Object.assign(window, puv); window.dokumentZabrana = puvZabrana;
    await new Promise(r => setTimeout(r, 300));
    over(ramy);
    let imgNahled = 0, hrefJsNahled = 0, vyskytuNahled = 0;
    for (const f of ramy) { const dd = f.contentDocument; if (!dd || !dd.documentElement) continue;
      imgNahled += dd.querySelectorAll('img[src="x"]').length;
      hrefJsNahled += dd.querySelectorAll('a[href^="javascript:"], [src^="javascript:"]').length;
      vyskytuNahled += (dd.documentElement.innerHTML.match(/__XSS\.push/g) || []).length; }
    const img = document.querySelectorAll('img[src="x"]').length + imgNahled;
    const handlers = [];
    for (const el of [document, ...ramy.map(f => f.contentDocument).filter(Boolean)].flatMap(dd => [...dd.querySelectorAll('*')]))
      for (const a of el.attributes)
        if (/^on/i.test(a.name) && /(^|[^\\\\])'\\);window\\.__XSS\\.push\\(/.test(a.value))
          handlers.push(el.tagName.toLowerCase() + ' ' + a.name + '="' + a.value.slice(0, 100) + '…"');
    const hrefJs = document.querySelectorAll('a[href^="javascript:"], [src^="javascript:"]').length + hrefJsNahled;
    /* Kolikrát se payload (escapovaný) ve stránce vůbec objevil. Nula by
     * znamenala, že se oblast nikde nekreslí — a kontrola by byla prázdná. */
    const vyskytu = (document.documentElement.innerHTML.match(/__XSS\.push/g) || []).length;
    return { xss: [...new Set(window.__XSS)], img, handlers: handlers.slice(0, 5), hrefJs, chyby, vyskytu, vyskytuNahled, nahledu: ramy.length, nahledy: ramy.map(f => f.__fn), overeno };
  }
  return { OBLASTI: Object.keys(OBLASTI), DALSI: Object.keys(DALSI), pokus };
`;
async function a2Pokus(oblast, admin) {
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const chybyStranky = [];
  p.on('pageerror', e => chybyStranky.push(String(e && e.message || e).slice(0, 160)));
  await p.goto(KDE);
  await p.waitForTimeout(400);
  const r = await p.evaluate(async ({ kod, oblast, admin }) => {
    const { pokus } = (new Function(kod))();
    return pokus(oblast, admin);
  }, { kod: KOD_STRANKY, oblast, admin });
  await p.waitForTimeout(100);
  await p.close();
  r.chyby.push(...chybyStranky.map(x => 'chyba stránky: ' + x));
  return r;
}
{
  const p = await b.newPage(); await p.goto(KDE); await p.waitForTimeout(300);
  const seznamy = await p.evaluate((kod) => { const o = (new Function(kod))(); return { OBLASTI: o.OBLASTI, DALSI: o.DALSI }; }, KOD_STRANKY);
  await p.close();
  vypis(await soubezne([false, true].flatMap(admin => [...seznamy.OBLASTI, ...seznamy.DALSI].map(oblast => async (zkus) => {
      const r = await a2Pokus(oblast, admin);
      const role = admin ? 'administrátor' : 'obchodník';
      zkus(`${role}: ${oblast} — nic se nespustilo`, r.xss.length === 0, 'spustilo se: ' + r.xss.join(', '));
      zkus(`${role}: ${oblast} — v DOM není nezpracovaný <img> z payloadu ani javascript: odkaz`, r.img === 0 && r.hrefJs === 0,
        `img=${r.img}, javascript:=${r.hrefJs}`);
      zkus(`${role}: ${oblast} — žádný on*="…" s neescapovaným payloadem`, r.handlers.length === 0, r.handlers.join(' | '));
      zkus(`${role}: ${oblast} — vykreslení nespadlo`, r.chyby.length === 0, r.chyby.join(' | '));
      /* Pojistka proti prázdnému testu: payload z oblasti se ve stránce musí
       * objevit (escapovaný), jinak se ta oblast nikde nekreslí a kontroly
       * výš neověřily nic. */
      zkus(`${role}: ${oblast} — payload se do stránky dostal (escapovaný; ${r.vyskytu}×, v náhledech ${r.vyskytuNahled}×)`, r.vyskytu > 0, r.vyskytu);
      /* B124: tiskové náhledy se opravdu otevřely (jinak by kontrola náhledů byla prázdná). */
      zkus(`${role}: ${oblast} — tiskové náhledy se otevřely (${r.nahledu})`, r.nahledu === (/^B124: .*plán plateb/.test(oblast) ? 8 : 9), r.nahledy.join(', '));
      /* P6 (13. 10. 2026): u plánu plateb je zakázka projekce (číslo OVP) — podklady nabídky OCK
       * (nabidkaNahled) zablokuje zámek strany, otevře se 8 náhledů. */
      /* B150: oblast kreslená na jediném místě doloží, že se tam opravdu
       * vykreslila (dialog Kontakt… jen administrátorovi). */
      /* B187: sazby, dopad a světlíky vidí jen ten, kdo smí rozhodnout (administrátor). */
      if (r.overeno !== null && (admin || !/Kontakt|B187/.test(oblast)))
        zkus(`${role}: ${oblast} — otrávená pole se opravdu vykreslila`, r.overeno === true, r.overeno);
  }))));
}

/* B166 (audit 25, 16. 10. 2026): ŽLUTÁ LIŠTA #404 SE ZÁLOHOU Z LOCALSTORAGE.
 * Záloha rozpracované kalkulace leží v prohlížeči (kng_rozpracovano_v1)
 * a lišta z ní kreslí číslo a název akce dřív, než se cokoli načte ze
 * serveru. Záloha se nasype před načtením stránky (addInitScript, vzor
 * overit_zaloha_lista.mjs); pak se v liště klikne „Pokračovat", takže se
 * otrávená zakázka ze zálohy i obnoví a vykreslí. */
console.log('\nB166 — žlutá lišta #404 se zálohou z localStorage');
{
  const PAYL = (c) => `');window.__XSS.push('${c}');//"><img src=x onerror="window.__XSS.push('${c}')">`;
  /* Zakázka zálohy se vyrobí v aplikaci (novaZakazka), ať jde obnovit. */
  const p0 = await b.newPage(); await p0.goto(KDE); await p0.waitForTimeout(300);
  const zak = await p0.evaluate(() => { const z = novaZakazka(); if (typeof zkusebniCenik === 'function') z.varianty[0].data.cenik = zkusebniCenik(); return z; });
  await p0.close();
  Object.assign(zak, { cislo: PAYL('zaloha.zakazka.cislo'), nazevAkce: PAYL('zaloha.zakazka.nazevAkce'), objednatel: PAYL('zaloha.zakazka.objednatel') });
  zak.varianty[0].nazev = PAYL('zaloha.zakazka.varianta');
  const zaloha = { verze: 1, kdy: new Date(Date.now() - 3600 * 1000).toISOString(), cislo: PAYL('zaloha.cislo'),
    nazevAkce: PAYL('zaloha.nazevAkce'), zakazka: JSON.stringify(zak) };
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const chybyStranky = [];
  p.on('pageerror', e => chybyStranky.push(String(e && e.message || e).slice(0, 160)));
  await p.addInitScript((zal) => { window.__XSS = []; try { localStorage.setItem('kng_rozpracovano_v1', zal); } catch (e) {} }, JSON.stringify(zaloha));
  await p.goto(KDE);
  await p.waitForTimeout(600);
  const lista = await p.evaluate(() => {
    const el = document.getElementById('obnovaLista');
    return { vidno: !!el && el.classList.contains('zobraz'), html: el ? el.innerHTML : '',
      xss: [...new Set(window.__XSS || [])], img: document.querySelectorAll('img[src="x"]').length };
  });
  zkus('lišta #404 se zálohou se ukázala (jinak by kontrola nic neověřila)', lista.vidno && /__XSS\.push/.test(lista.html), lista.html.slice(0, 160));
  zkus('lišta #404: nic se nespustilo', lista.xss.length === 0, lista.xss.join(', '));
  zkus('lišta #404: v DOM není nezpracovaný <img> z payloadu', lista.img === 0, lista.img);
  const po = await p.evaluate(async () => {
    try { listaPokracujUI(); } catch (e) { return { chyba: e.message }; }
    await new Promise(r => setTimeout(r, 400));
    for (const t of ['kalk', 'detail', 'spec']) { try { prepniTab(t); render(); } catch (e) {} await new Promise(r => setTimeout(r, 60)); }
    return { xss: [...new Set(window.__XSS || [])], img: document.querySelectorAll('img[src="x"]').length,
      obnoveno: /zaloha\.zakazka\.nazevAkce/.test(String(ZAK && ZAK.nazevAkce)) };
  });
  zkus('lišta #404: „Pokračovat" obnovil otrávenou zálohu', po.obnoveno === true, JSON.stringify(po).slice(0, 160));
  zkus('lišta #404: po obnově zálohy se nic nespustilo', (po.xss || []).length === 0 && po.img === 0, JSON.stringify(po).slice(0, 160));
  zkus('lišta #404: stránka nespadla', chybyStranky.length === 0, chybyStranky.join(' | '));
  await p.close();
}

/* K40c #581: UPOZORNĚNÍ NA VAZBU Z WEBHOOKU A DIALOG „OPRAVIT FIRMU V PIPEDRIVE".
 * Otrávené číslo nabídky ve vazbě, kdo nahlásil, zákazník z ARES v hlavičce
 * a názvy firmy z Pipedrive i z ARES v dialogu opravy (odpověď serveru je
 * podvržená — onlineApi se nahradí). Tlačítka podle role: autor a správce
 * „Zrušit vazbu", ostatní „Vazba je chybná"; oprava zhasnutá bez shody IČO. */
console.log('\nK40c — upozornění na vazbu z webhooku a dialog opravy firmy');
{
  const PAYL = (c) => `');window.__XSS.push('${c}');//"><img src=x onerror="window.__XSS.push('${c}')">`;
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const chybyStranky = [];
  p.on('pageerror', e => chybyStranky.push(String(e && e.message || e).slice(0, 160)));
  await p.goto(KDE); await p.waitForTimeout(400);
  const r = await p.evaluate(async (PAYS) => {
    const PAYL = new Function('c', 'return ' + PAYS)();
    window.__XSS = [];
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0998'; z.autor = 'autor@priklad.cz';
    if (typeof zkusebniCenik === 'function') z.varianty[0].data.cenik = zkusebniCenik();
    z.objednatel = PAYL('ares.objednatel'); z.adresaObjednatele = PAYL('ares.sidlo'); z.dic = PAYL('ares.dic');
    z.pdDealId = '4711';
    z.pdVazbaWebhook = { deal: '4711', kdy: '2026-11-12T08:00:00.000Z', cislo: PAYL('vazba.cislo'), strana: 'ock', stav: 'ceka',
      ares: 'ok', icoOtisk: '', aresRozdily: ['nazev', 'adresa'], doplneno: ['objednatel', PAYL('vazba.doplneno')],
      nahlaseno: { kdo: PAYL('vazba.nahlaseno'), kdy: '2026-11-12T09:00:00.000Z' } };
    ZAK = importZakazka(JSON.parse(JSON.stringify(z)));
    const stav = {};
    const kresli = async (ja) => {
      ONLINE_STAV.ja = ja; ONLINE_STAV.soubor = 'x.json';
      NAST.jeAdmin = ja.role === 'Administrátor';
      try { prepniTab('kalk'); } catch (e) {}
      render(); await new Promise(res => setTimeout(res, 80));
      const el = document.querySelector('.pd-vazba-upoz');
      const tl = el ? [...el.querySelectorAll('button')].map(b => b.dataset.pdVazba + (b.disabled ? ':off' : '')) : [];
      return { vidno: !!el, tl, text: el ? el.textContent : '' };
    };
    stav.autor = await kresli({ email: 'autor@priklad.cz', role: 'Obchodník', jmeno: 'Autor' });
    stav.cizi = await kresli({ email: 'cizi@priklad.cz', role: 'Obchodník', jmeno: 'Cizí' });
    stav.admin = await kresli({ email: 'spravce@priklad.cz', role: 'Administrátor', jmeno: 'Správce' });
    ZAK.pdVazbaWebhook.icoShoda = true;
    stav.adminShoda = await kresli({ email: 'spravce@priklad.cz', role: 'Administrátor', jmeno: 'Správce' });
    /* Dialog opravy s podvrženou odpovědí serveru (názvy z Pipedrive i z ARES). */
    const puvodni = window.onlineApi, puvHist = window.historieNeulozeno;
    window.historieNeulozeno = () => false;   // zakázka „uložená“ — jinak by se akce zastavila na dialogu
    window.onlineApi = async (cesta, telo) => (telo && telo.akce === 'nahled')
      ? { ok: true, organizace: 5, rozdily: [{ klic: 'nazev', label: PAYL('dialog.label'), ted: PAYL('pipedrive.nazev'), nove: PAYL('ares.nazev') }],
          dicChybi: true, dicVeta: 'DIČ se do Pipedrive nezapíše — organizace takové pole nemá.' }
      : { ok: true, zapsano: [] };
    const hotovo = pdOrganizaceOpravUI();
    await new Promise(res => setTimeout(res, 200));
    const dlg = document.querySelector('.dlg-text');
    stav.dialog = dlg ? dlg.textContent : '';
    const ne = [...document.querySelectorAll('[data-dlg]')].find(b => /Nezapisovat/.test(b.textContent));
    if (ne) ne.click();
    else [...document.querySelectorAll('[data-dlg]')].forEach(b => { if (/ne|zrušit|ok/i.test(b.dataset.dlg)) b.click(); });
    await Promise.race([hotovo.catch(() => {}), new Promise(res => setTimeout(res, 1500))]);
    window.onlineApi = puvodni; window.historieNeulozeno = puvHist;
    /* Štítek v Přehledu nabídek. */
    ONLINE_STAV.ja = { email: 'autor@priklad.cz', role: 'Obchodník' };
    stav.stitekAutor = pdVazbaRejstrikStitek({ pdNahlaseno: true, autor: 'autor@priklad.cz' });
    ONLINE_STAV.ja = { email: 'cizi@priklad.cz', role: 'Obchodník' };
    stav.stitekCizi = pdVazbaRejstrikStitek({ pdNahlaseno: true, autor: 'autor@priklad.cz' });
    await new Promise(res => setTimeout(res, 200));
    return { ...stav, xss: [...new Set(window.__XSS || [])], img: document.querySelectorAll('img[src="x"]').length };
  }, PAYL.toString());
  zkus('K40c: upozornění se ukázalo s otráveným číslem jako textem', r.autor.vidno && /__XSS\.push\('vazba\.cislo'\)/.test(r.autor.text), r.autor.text.slice(0, 160));
  /* RA #723 (J. V. 23. 11. 2026): „V pořádku“ jen administrátor; ostatní vidí „čeká na potvrzení správcem“. */
  zkus('RA #723: autor vidí „Zrušit vazbu" a opravu firmy (bez shody IČO zhasnutou), „V pořádku" ne', r.autor.tl.join() === 'zrusit,organizace:off', r.autor.tl.join());
  zkus('RA #723: autor vidí „čeká na potvrzení správcem"', /čeká na potvrzení správcem/.test(r.autor.text), r.autor.text.slice(-200));
  zkus('RA #723: cizí obchodník vidí jen „Vazba je chybná" (už nahlášená = zhasnutá) a „čeká na potvrzení správcem"',
    r.cizi.tl.join() === 'chybna:off' && /čeká na potvrzení správcem/.test(r.cizi.text), r.cizi.tl.join());
  zkus('RA #723: administrátor „čeká na potvrzení správcem" nevidí', !/čeká na potvrzení správcem/.test(r.admin.text), r.admin.text.slice(-200));
  zkus('K40c: administrátor bez shody IČO — oprava firmy zhasnutá', r.admin.tl.join() === 'potvrdit,zrusit,organizace:off', r.admin.tl.join());
  zkus('K40c: administrátor se shodou IČO — oprava firmy aktivní', r.adminShoda.tl.join() === 'potvrdit,zrusit,organizace', r.adminShoda.tl.join());
  zkus('K40c: dialog opravy ukázal názvy z Pipedrive i ARES jako text a větu o DIČ', /pipedrive\.nazev/.test(r.dialog) && /ares\.nazev/.test(r.dialog)
    && /DIČ se do Pipedrive nezapíše/.test(r.dialog), r.dialog.slice(0, 200));
  zkus('K40c: štítek „vazba nahlášena" vidí autor, cizí obchodník ne', /vazba nahlášena/.test(r.stitekAutor) && r.stitekCizi === '');
  zkus('K40c: nic se nespustilo', r.xss.length === 0 && r.img === 0, JSON.stringify([r.xss, r.img]));
  zkus('K40c: stránka nespadla', chybyStranky.length === 0, chybyStranky.join(' | '));
  await p.close();
}

/* VZ-E1 #600: DALŠÍ ZÁKAZNÍK NA ZAKÁZCE. Název, IČO, kontakt, sídlo a DIČ
 * dalšího zákazníka (i řídícího a název vlastní varianty) nesou payload
 * s uvozovkami i apostrofy. Zákazník se přidá formulářem (vzFormPridej) i jádrem
 * (vzPridej), zakázka projde importZakazka (cesta ze serveru), zákazník se
 * otevře klikem v přepínači, vykreslí se karta v Kalkulaci OCK i v Přehledu,
 * formulář s otráveným obsahem a potvrzení odstranění — zapnuto i vypnuto. */
console.log('\nVZ-E1 — další zákazník na zakázce');
for (const zap of [true, false]) {
  const PAYL = (c) => `');window.__XSS.push('${c}');//"><img src=x onerror="window.__XSS.push('${c}')">`;
  const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
  const chybyStranky = [];
  p.on('pageerror', e => chybyStranky.push(String(e && e.message || e).slice(0, 160)));
  await p.goto(KDE); await p.waitForTimeout(400);
  const r = await p.evaluate(async ([PAYS, zap]) => {
    const PAYL = new Function('c', 'return ' + PAYS)();
    const IMG = (c) => `<img src=x onerror=window.__XSS.push('${c}')>`;
    const APO = (c) => `x' onmouseover='window.__XSS.push("${c}")' a='`;
    window.__XSS = [];
    window.hlaska = () => Promise.resolve();
    window.fetch = async () => { throw new TypeError('Failed to fetch'); };   // síť se nevolá
    window.viceZakaznikuZapnuto = () => true;
    const z = novaZakazka(); z.cislo = '2026 - OPR - CN - 0997';
    if (typeof zkusebniCenik === 'function') z.varianty[0].data.cenik = zkusebniCenik();
    z.objednatel = PAYL('vz.ridici.objednatel');
    ZAK = importZakazka(JSON.parse(JSON.stringify(z)));
    syncVarianta(); prepniTab('kalk'); render();
    /* 1) formulářem, s otrávenými poli formuláře */
    vzFormOtevri('ock');
    Object.assign(VZ_UI.form.h, { objednatel: PAYL('vz.form.objednatel'), ico: IMG('vz.form.ico'), kontakt: APO('vz.form.kontakt'),
      adresaObjednatele: PAYL('vz.form.sidlo'), dic: APO('vz.form.dic') });
    VZ_UI.form.zdroj = PAYL('vz.form.zdroj');
    render(); await new Promise(res => setTimeout(res, 80));
    const formular = !!document.getElementById('vzFormular');
    VZ_UI.form.nova = 'vlastni';
    vzFormPridej();
    /* 2) jádrem — další dva zákazníci */
    vzPridej(ZAK, { objednatel: IMG('vz.b.objednatel'), ico: PAYL('vz.b.ico'), kontakt: PAYL('vz.b.kontakt'), adresaObjednatele: APO('vz.b.sidlo') }, {});
    vzPridej(ZAK, { objednatel: APO('vz.c.objednatel'), ico: APO('vz.c.ico'), kontakt: IMG('vz.c.kontakt') }, { vlastni: true });
    ZAK.varianty.forEach((v, i) => { if (i) v.nazev = PAYL('vz.varianta.' + i); });
    /* cesta ze serveru */
    ZAK = importZakazka(JSON.parse(JSON.stringify(ZAK)));
    syncVarianta();
    if (!zap) window.viceZakaznikuZapnuto = () => false;
    prepniTab('kalk'); render(); await new Promise(res => setTimeout(res, 80));
    const pocet = (ZAK.dalsiZakaznici || []).length;
    const karta = !!document.getElementById('vzKarta_ock');
    /* otevření v přepínači (klik na chip) */
    const chipy = [...document.querySelectorAll('[id^="vzPrepinac_"] .vz-chip:not(.vz-chip-plus)')];
    for (const c of chipy) { c.click(); await new Promise(res => setTimeout(res, 60)); }
    const hlavickaDalsi = zap ? String((ZAK.dalsiZakaznici || []).some(d => d.id === VZ_UI.otevreny)) : 'vyp';
    /* potvrzení odstranění, formulář znovu, Přehled */
    if (zap) { vzOdstranit('z3'); await new Promise(res => setTimeout(res, 60)); }
    const potvrzeni = !!document.getElementById('vzOdstranPotvrzeni');
    if (zap) { vzOdstranitPotvrd(false); vzFormOtevri('ock'); VZ_UI.form.h.objednatel = PAYL('vz.form2'); render(); }
    for (const t of ['kalk', 'zakazka', 'proj', 'spec', 'detail']) {
      try { prepniTab(t); render(); } catch (e) {}
      await new Promise(res => setTimeout(res, 80));
    }
    const prehled = !!document.getElementById('vzKarta_zakazka') && !!document.querySelector('#page-zakazka .vz-odvozeno');
    await new Promise(res => setTimeout(res, 250));
    return { formular, pocet, karta, chipy: chipy.length, hlavickaDalsi, potvrzeni, prehled,
      xss: [...new Set(window.__XSS || [])], img: document.querySelectorAll('img[src="x"]').length,
      atr: document.querySelectorAll('[onmouseover]').length };
  }, [PAYL.toString(), zap]);
  const kdo = zap ? 'ZAP' : 'VYP';
  zkus(`VZ ${kdo}: formulář, 3 další zákazníci, karta v OCK i v Přehledu (jinak by kontrola nic neověřila)`,
    r.formular && r.pocet === 3 && r.karta && r.prehled && r.chipy >= 4 && (zap ? r.hlavickaDalsi === 'true' && r.potvrzeni : true), JSON.stringify(r));
  zkus(`VZ ${kdo}: nic se nespustilo`, r.xss.length === 0, r.xss.join(', '));
  zkus(`VZ ${kdo}: v DOM není vložený <img> ani atribut onmouseover z payloadu`, r.img === 0 && r.atr === 0, JSON.stringify([r.img, r.atr]));
  zkus(`VZ ${kdo}: stránka nespadla`, chybyStranky.length === 0, chybyStranky.join(' | '));
  await p.close();
}

/* Sonda na sobě: kdyby payload neuměl spustit nic, všechny kontroly výš by
 * prošly vždycky. Vloží se přímo do stránky syrovým innerHTML. */
{
  const p = await b.newPage();
  await p.goto(KDE); await p.waitForTimeout(300);
  const n = await p.evaluate(async () => {
    window.__XSS = [];
    const d = document.createElement('div');
    d.innerHTML = `"><img src=x onerror="window.__XSS.push('sonda')">`;
    document.body.appendChild(d);
    await new Promise(res => setTimeout(res, 200));
    return window.__XSS.length;
  });
  await p.close();
  zkus('(sonda) payload opravdu umí spustit značku, když se vloží syrově', n === 1, n);
}

await b.close();
console.log('\n' + ok + ' OK, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
