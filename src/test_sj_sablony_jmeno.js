/* Test SJ (J. V. 30. 11. 2026): jméno souboru šablony se nesmí plést s číslem verze.
 *
 * Nastavení → Smlouvy / Šablony ukazovalo pod „✓ v7" šedě jméno nahraného
 * souboru („Sablona_NABIDKA_PROJ_v9") a J. V. ho četl jako číslo verze. Nově:
 *  1) jméno souboru má popisek „soubor:" (menší písmo) — sablSouborPopis/sablChip;
 *  2) průvodce nahrání upozorní, když má soubor stejné jméno jako platná
 *     verze nebo kterákoli verze v historii téhož typu a jazyka
 *     (sablonaJmenoUpozorneni), a navrhne jméno s vyšším číslem. Neblokuje.
 */
const nacti = f => { const m = require(f); Object.keys(m).forEach(k => { global[k] = m[k]; }); };
nacti('./sablony_online.js');
global.esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
nacti('./ui/sablony_sprava_ui.js');

let fails = 0, passes = 0;
function test(name, cond, info) {
  if (cond) { passes++; console.log('  ok  ' + name); }
  else { fails++; console.log('  FAIL ' + name + (info !== undefined ? '  -> ' + JSON.stringify(info) : '')); }
}

/* Rejstřík: PROJ v7 platná „…_v9", v historii v6 „…_v8" a v5 „…_v9" (stejné jméno dvakrát),
 * angličtina v2 platná „Sablona_NABIDKA_PROJ_EN_v3", v1 „…_EN_v2". */
const otisk = i => String(i).padStart(16, '0');
let rej = sablonyNovyRejstrik();
[['nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'], ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v8.docx'],
 ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'], ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'],
 ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v7.docx'], ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v8.docx'],
 ['nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'],
 ['nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v2.docx'], ['nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v3.docx'],
].forEach(([typ, nazev], i) => { rej = sablonyZverejni(rej, { typ, nazev, otisk: otisk(i + 1), kdo: 'admin', kdy: '2026-11-2' + (i % 9) + 'T10:00:00Z' }); });
test('příprava: PROJ platná v7', sablonaPlatna(rej, 'nabidkaProj').verze === 7);
test('příprava: EN platná v2', sablonaPlatna(rej, 'nabidkaProj_en').verze === 2);

// ---- porovnání jmen -------------------------------------------------------
test('klíč: bez .docx, mezer a velikosti písmen', sablonaJmenoKlic('  Sablona_X_v9.DOCX ') === 'sablona_x_v9');
test('klíč: prázdné jméno', sablonaJmenoKlic('') === '' && sablonaJmenoKlic(null) === '');
const sp = sablonaJmenoShoda(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx');
test('shoda s platnou verzí: v7, platná', sp && sp.verze === 7 && sp.platna === true, sp);
const sp2 = sablonaJmenoShoda(rej, 'nabidkaProj', 'sablona_nabidka_proj_v9');
test('shoda bez přípony a bez ohledu na velikost písmen', sp2 && sp2.verze === 7, sp2);
const sh = sablonaJmenoShoda(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v8.docx');
test('shoda se starší verzí v historii: nejnovější z nich (v6), ne platná', sh && sh.verze === 6 && sh.platna === false, sh);
test('jiné jméno: žádná shoda', sablonaJmenoShoda(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v10.docx') === null);
test('prázdné jméno: žádná shoda', sablonaJmenoShoda(rej, 'nabidkaProj', '') === null);
test('jiný typ se nepočítá (OCK nemá PROJ jména)', sablonaJmenoShoda(rej, 'nabidka', 'Sablona_NABIDKA_PROJ_v9.docx') === null);
test('čeština × jazyk se nemíchají', sablonaJmenoShoda(rej, 'nabidkaProj_en', 'Sablona_NABIDKA_PROJ_v9.docx') === null
  && sablonaJmenoShoda(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_EN_v3.docx') === null);
const se = sablonaJmenoShoda(rej, 'nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v3.docx');
test('jazyková verze: shoda s platnou EN v2', se && se.verze === 2 && se.platna, se);
const se1 = sablonaJmenoShoda(rej, 'nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v2.docx');
test('jazyková verze: shoda s EN v1 v historii', se1 && se1.verze === 1 && !se1.platna, se1);

// ---- návrh jména ----------------------------------------------------------
test('návrh: …_v9 → …_v10', sablonaJmenoNavrh(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx') === 'Sablona_NABIDKA_PROJ_v10.docx',
  sablonaJmenoNavrh(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx'));
test('návrh: …_v8 → nad nejvyšším číslem v historii (…_v10)',
  sablonaJmenoNavrh(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v8.docx') === 'Sablona_NABIDKA_PROJ_v10.docx');
test('návrh: jméno bez čísla → _v2', sablonaJmenoNavrh(sablonyNovyRejstrik(), 'sod', 'SoD.docx') === 'SoD_v2.docx');
test('návrh: EN …_v3 → …_v4', sablonaJmenoNavrh(rej, 'nabidkaProj_en', 'Sablona_NABIDKA_PROJ_EN_v3.docx') === 'Sablona_NABIDKA_PROJ_EN_v4.docx');

// ---- text upozornění -------------------------------------------------------
const u = sablonaJmenoUpozorneni(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v9.docx');
test('upozornění: platná verze (v7) a návrh …_v10',
  u === 'Soubor má stejné jméno jako platná verze (v7). Doporučujeme soubor přejmenovat s vyšším číslem, např. Sablona_NABIDKA_PROJ_v10.docx.', u);
const uh = sablonaJmenoUpozorneni(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v7.docx');
test('upozornění: verze v historii', /stejné jméno jako starší verze v historii \(v5\)/.test(uh), uh);
test('upozornění: jiné jméno = prázdné', sablonaJmenoUpozorneni(rej, 'nabidkaProj', 'Sablona_NABIDKA_PROJ_v10.docx') === '');
test('upozornění: bez rejstříku = prázdné', sablonaJmenoUpozorneni(null, 'nabidkaProj', 'X.docx') === '');

// ---- zobrazení jména souboru ------------------------------------------------
const chip = sablChip(sablBunkaCz(rej, 'nabidkaProj'));
test('tabulka: hlavní údaj je číslo verze ✓ v7 a datum zveřejnění', /sabl-chip ok">✓ v7</.test(chip) && /zveřejněno \d/.test(chip), chip);
test('tabulka: jméno souboru s popiskem „soubor:"', /<span class="sabl-soubor-popis">soubor:<\/span> Sablona_NABIDKA_PROJ_v9</.test(chip), chip);
test('tabulka: jméno souboru až za verzí a datem', chip.indexOf('✓ v7') < chip.indexOf('zveřejněno') && chip.indexOf('zveřejněno') < chip.indexOf('soubor:'), chip);
const chipEn = sablChip(sablBunkaJazyk(rej, 'nabidkaProj', 'en'));
test('jazyková buňka: i jméno souboru má popisek „soubor:"', /soubor:<\/span> Sablona_NABIDKA_PROJ_EN_v3</.test(chipEn), chipEn);
test('popis souboru escapuje jméno', sablSouborPopis('a<b>"x.docx').indexOf('<b>') < 0);
test('bez jména se nic nekreslí', sablSouborPopis('') === '');

console.log(`\n${passes} ok, ${fails} FAIL`);
if (fails) process.exit(1);
