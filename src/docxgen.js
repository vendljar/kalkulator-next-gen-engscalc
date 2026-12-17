/* ============================================================
 * DOCXGEN – vyplnění šablony .docx přímo v prohlížeči
 * Bez externích knihoven (podmínka: jednosouborová aplikace bez CDN).
 * DOCX je ZIP archiv: čteme přes DecompressionStream('deflate-raw')
 * (vestavěné API prohlížeče), zapisujeme bez komprese (STORE) –
 * Word i Google Docs takový soubor běžně otevřou.
 * Zástupné symboly {{KLÍČ}} nahrazuje i tehdy, když je Word rozdělí
 * mezi více runů (typicky po ruční editaci šablony).
 * ============================================================ */

/* ---------- CRC32 (pro zápis ZIP) ---------- */
const CRC_TAB = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < u8.length; i++) c = CRC_TAB[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

/* ---------- čtení ZIP ---------- */
/* STROP ROZBALENÍ (#395, 8. 10. 2026). Šablona má zabalená nejvýš ~3,7 MB
 * (SABLONA_MAX_B64), deflate ale umí ze 100 kB udělat stovky megabajtů
 * („ZIP bomba") — server by je při zveřejnění nebo obnově rozbaloval do
 * paměti. Rozbaluje se proto po kouscích a nad strop se čtení zastaví.
 * Firemní šablony i ceníky v Excelu jsou rozbalené v jednotkách MB. */
const ZIP_ROZBALENO_MAX = 64 * 1024 * 1024;
async function zipRozbal(komprimovana, zbyva, zprava) {
  const ds = new DecompressionStream('deflate-raw');
  const ctecka = new Blob([komprimovana]).stream().pipeThrough(ds).getReader();
  const kusy = [];
  let n = 0;
  for (;;) {
    const { done, value } = await ctecka.read();
    if (done) break;
    n += value.length;
    if (n > zbyva) {
      try { await ctecka.cancel(); } catch (e) { /* nic */ }
      throw new Error(zprava || ('ZIP se rozbalí na víc než ' + Math.round(ZIP_ROZBALENO_MAX / 1024 / 1024) + ' MB.'));
    }
    kusy.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const k of kusy) { out.set(k, o); o += k.length; }
  return out;
}
/* KONEC ADRESÁŘE (EOCD) MUSÍ BÝT JEDNOZNAČNÝ (#395, 8. 10. 2026). Hledal se
 * první podpis PK\x05\x06 od konce — i uvnitř komentáře archivu. Podvržený
 * konec v komentáři ukázal kontrole jiný adresář (a jiné soubory) než
 * programu, který bere skutečný. Věrohodný konec = podpis, jehož komentář se
 * do souboru vejde a adresář leží před ním; víc takových = nejednoznačný
 * archiv. Bajty za koncem (některé nástroje je přidávají) nevadí.
 * B142 (audit 12. 10. 2026): nevěrohodný podpis se tiše přeskočil. Čistý
 * archiv + za ním škodlivý, jehož konec má komentář o 1 B delší než zbytek
 * souboru: kontrola četla čistý, Python zipfile i unzip škodlivý. Podpis
 * konce, který věrohodnosti nevyhoví a leží ZA věrohodným koncem (tam ho
 * jiné programy hledají), proto archiv odmítne. Podpis uvnitř dat před ním
 * (4 bajty náhodou v obrázku) nevadí — revize 12. 10. 2026, R1. */
/* STROP JEDNÉ XML ČÁSTI (B272, audit 20. 11. 2026): volby.xmlCastMax (kontrola
 * šablony, sablona_obsah.js SABLONA_XML_CAST_MAX) zastaví rozbalení položky
 * .xml / .rels nad strop hned — ne až po rozbalení celých 64 MB. */
function zipStejneBajty(u8, a, na, b, nb) {
  if (na !== nb) return false;
  for (let i = 0; i < na; i++) if (u8[a + i] !== u8[b + i]) return false;
  return true;
}
/* Úsek [od, eocd) je prázdný, nebo přesně konec adresáře ZIP64 (PK\x06\x06,
 * délka = 12 + uint64 na +4) a za ním lokátor ZIP64 (PK\x06\x07, 20 B). */
function zipMezeraZip64(u8, dv, od, eocd) {
  if (od === eocd) return true;
  if (od + 56 + 20 > eocd || dv.getUint32(od, true) !== 0x06064b50) return false;
  const delka = 12 + dv.getUint32(od + 4, true) + dv.getUint32(od + 8, true) * 4294967296;
  const lok = od + delka;
  return lok + 20 === eocd && dv.getUint32(lok, true) === 0x07064b50;
}
async function zipPrecti(u8, volby) {
  const xmlMax = volby && volby.xmlCastMax > 0 ? volby.xmlCastMax : 0;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  // najdi End of Central Directory (PK\x05\x06) od konce
  const kandidati = [], neverohodne = [];
  for (let i = u8.length - 4; i >= Math.max(0, u8.length - 22 - 65535); i--) {
    if (dv.getUint32(i, true) !== 0x06054b50) continue;
    if (i + 22 <= u8.length && i + 22 + dv.getUint16(i + 20, true) <= u8.length
        && dv.getUint32(i + 16, true) + dv.getUint32(i + 12, true) <= i) kandidati.push(i);
    else neverohodne.push(i);
  }
  if (!kandidati.length) throw new Error('Soubor není platný .docx (ZIP).');
  if (neverohodne.some(i => i > kandidati[0]))
    throw new Error('Nevěrohodný konec ZIP adresáře (za archivem je připojený jiný).');
  const eocd = kandidati[0];
  const pocet = dv.getUint16(eocd + 10, true);
  /* Revize SA R6 (G1 #753): počet „na disku" a „celkem" se musí shodovat —
   * jinak jiný program čte jiný počet položek než kontrola. */
  if (dv.getUint16(eocd + 8, true) !== pocet) throw new Error('Nejednoznačný počet položek ZIP adresáře.');
  const cdZac = dv.getUint32(eocd + 16, true), cdVel = dv.getUint32(eocd + 12, true);
  let off = cdZac;
  const dekoder = new TextDecoder();
  const polozky = [];
  let zbyva = ZIP_ROZBALENO_MAX;
  const rozsahy = [];                                   // data položek (R1)
  for (let n = 0; n < pocet; n++) {
    if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('Poškozený ZIP adresář.');
    const metoda = dv.getUint16(off + 10, true);
    const velKomp = dv.getUint32(off + 20, true);
    const delkaNazvu = dv.getUint16(off + 28, true);
    const delkaExtra = dv.getUint16(off + 30, true);
    const delkaKom = dv.getUint16(off + 32, true);
    const lokalOff = dv.getUint32(off + 42, true);
    const nazev = dekoder.decode(u8.subarray(off + 46, off + 46 + delkaNazvu));
    // lokální hlavička – vlastní délky názvu/extra
    if (lokalOff + 30 > u8.length || dv.getUint32(lokalOff, true) !== 0x04034b50) throw new Error('Poškozená lokální hlavička ZIP.');
    const lN = dv.getUint16(lokalOff + 26, true), lE = dv.getUint16(lokalOff + 28, true);
    /* R6: jméno v lokální hlavičce = jméno v adresáři (programy, které čtou
     * lokální hlavičky, by jinak rozbalily jiné jméno, třeba ../x.xml). */
    /* Revize G1 F2: porovnávají se bajty, ne dekódovaný text (dva různé
     * neplatné bajty UTF-8 by se oba dekódovaly na U+FFFD a prošly). */
    if (lokalOff + 30 + lN > u8.length || !zipStejneBajty(u8, lokalOff + 30, lN, off + 46, delkaNazvu))
      throw new Error('Jméno položky v lokální hlavičce ZIP nesouhlasí s adresářem (' + nazev + ').');
    const dataZac = lokalOff + 30 + lN + lE;
    const komprimovana = u8.subarray(dataZac, dataZac + velKomp);
    rozsahy.push([dataZac, dataZac + velKomp]);
    let data;
    let mez = zbyva, zprava = '';
    if (xmlMax && xmlMax < zbyva && /\.(xml|rels)$/i.test(nazev)) {
      mez = xmlMax;
      zprava = 'XML část větší než ' + Math.round(xmlMax / 1024 / 1024) + ' MB (' + nazev + ').';
    }
    if (metoda === 0) {
      if (komprimovana.length > mez) throw new Error(zprava || ('ZIP se rozbalí na víc než ' + Math.round(ZIP_ROZBALENO_MAX / 1024 / 1024) + ' MB.'));
      data = new Uint8Array(komprimovana);
    }
    else if (metoda === 8) data = await zipRozbal(komprimovana, mez, zprava);
    else throw new Error('Nepodporovaná komprese v ZIP: ' + metoda);
    zbyva -= data.length;
    polozky.push({ nazev, data });
    off += 46 + delkaNazvu + delkaExtra + delkaKom;
  }
  /* R6: adresář musí skončit přesně tam, kam ukazuje jeho velikost. Počet
   * v koncovém záznamu o 1 menší skryl další položku (druhý document.xml),
   * kterou Python zipfile i unzip vidí, kontrola ne. */
  if (off !== cdZac + cdVel) throw new Error('ZIP adresář má víc položek, než udává jeho konec (skrytá položka).');
  /* Revize G1 F1: adresář musí končit těsně před koncovým záznamem (tam ho
   * hledají Python zipfile i unzip). Mezi nimi smí být jen záznamy ZIP64
   * (konec adresáře ZIP64 + lokátor), které píše např. `zip` ze vstupu. */
  if (!zipMezeraZip64(u8, dv, cdZac + cdVel, eocd))
    throw new Error('Mezi ZIP adresářem a jeho koncem jsou cizí data (podvržený adresář).');
  /* Další věrohodný konec = nejednoznačný archiv (#395) — kromě podpisu
   * uvnitř dat položky (obrázek), který žádný program za konec nebere (R1). */
  if (kandidati.slice(1).some(i => !rozsahy.some(([a, b]) => i >= a && i + 4 <= b)))
    throw new Error('Nejednoznačný konec ZIP adresáře (podvržený v komentáři archivu).');
  return polozky;
}

/* ---------- zápis ZIP (STORE, bez komprese) ---------- */
function zipZapis(polozky, mime) {
  const enkoder = new TextEncoder();
  const casti = [], centrala = [];
  let offset = 0;
  const u16 = v => new Uint8Array([v & 255, (v >> 8) & 255]);
  const u32 = v => new Uint8Array([v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]);
  for (const p of polozky) {
    const jmeno = enkoder.encode(p.nazev);
    const crc = crc32(p.data);
    const hl = [u32(0x04034b50), u16(20), u16(0x0800 /*UTF-8*/), u16(0), u16(0), u16(0),
      u32(crc), u32(p.data.length), u32(p.data.length), u16(jmeno.length), u16(0)];
    casti.push(...hl, jmeno, p.data);
    centrala.push({ jmeno, crc, delka: p.data.length, offset });
    offset += hl.reduce((a, b) => a + b.length, 0) + jmeno.length + p.data.length;
  }
  const cdZac = offset;
  for (const c of centrala) {
    const zaznam = [u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0),
      u32(c.crc), u32(c.delka), u32(c.delka), u16(c.jmeno.length), u16(0), u16(0), u16(0), u16(0),
      u32(0), u32(c.offset)];
    casti.push(...zaznam, c.jmeno);
    offset += zaznam.reduce((a, b) => a + b.length, 0) + c.jmeno.length;
  }
  casti.push(u32(0x06054b50), u16(0), u16(0), u16(centrala.length), u16(centrala.length),
    u32(offset - cdZac), u32(cdZac), u16(0));
  return new Blob(casti, { type: mime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

/* ---------- náhrada {{...}} v XML ---------- */
/* Řídicí znaky (kromě tabulátoru a konců řádků) XML 1.0 nepovoluje — Word
 * takový dokument odmítne otevřít. Přijdou z poznámky nebo z CRM; odstraní
 * se tady, na jediném místě, kudy text do XML vstupuje (audit 22. 8., B20). */
/* U+FFFE a U+FFFF nejsou v XML 1.0 povolené taky (revize #401, 12. 10. 2026). */
const XML_RIDICI = /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g;
function xmlEsc(s) {
  return String(s).replace(XML_RIDICI, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
/* VÍCEŘÁDKOVÁ HODNOTA (17. 9. 2026). Konec řádku `\n` projde `xmlEsc()` bez
 * úhony — v seznamu řídicích znaků není — jenže Word ho ve své XML vykreslí
 * jako obyčejnou MEZERU. Dvouřádková patička by tak ve wordové nabídce
 * skončila na jednom řádku a nikdo by nepoznal proč.
 *
 * ZALOMENÍ PATŘÍ VEDLE TEXTU, NE DO NĚJ (P14 / K16-N81, 25. 9. 2026).
 * Do té doby se řádky spojovaly holou značkou `<w:br/>` — jenže symbol leží
 * uvnitř `<w:t>…</w:t>` a `w:t` smí podle OOXML nést jen text. Zalomení je
 * samostatný prvek běhu (`w:r`), takže Word značku uvnitř textu nevykreslil
 * a víceřádkové kapitoly, patička i dodatkové texty dál skončily na jednom
 * řádku. Text se proto před zalomením uzavře a za ním otevře znovu
 * (`xml:space="preserve"`, ať nezmizí mezery na začátku řádku).
 * `\r` se zahazuje, aby se ze souboru s CRLF nedělaly prázdné řádky. */
const DOCX_ZALOMENI = '</w:t><w:br/><w:t xml:space="preserve">';
function xmlEscRadky(s, vTextu) {
  const radky = String(s).replace(/\r/g, '').split('\n').map(xmlEsc);
  /* Mimo `<w:t>` (atribut, alternativní text tvaru) by značka rozbila XML —
   * tam se konec řádku stane mezerou. */
  return radky.join(vTextu === false ? ' ' : DOCX_ZALOMENI);
}
/* Leží místo `pos` uvnitř prvku textu `<w:t …>…</w:t>`? */
function docxUvnitrTextu(xml, pos) {
  const konec = xml.lastIndexOf('</w:t>', pos);
  const zacatek = Math.max(xml.lastIndexOf('<w:t>', pos), xml.lastIndexOf('<w:t ', pos));
  return zacatek > konec;
}
/* DVOJÍ PROCENTO (1. 10. 2026, rozbor šablon SoD). Symboly PODM_*_PROC nesou
 * procento i se znakem („0,05 %") — tak je chtějí šablony nabídek. Šablona
 * smlouvy o dílo ale píše znak sama („ve výši {{PODM_POKUTA_SPLATNOST_PROC}} %
 * z dlužné částky"), takže smlouva tiskla „0,05 % %". Když hodnota končí
 * znakem % a text šablony za symbolem (do konce odstavce, bez značek) začíná
 * týmž znakem, znak z hodnoty se vypustí. Jinak se nemění nic. */
function docxZaSymbolemProcento(xml, konec) {
  const kp = xml.indexOf('</w:p>', konec);
  const usek = xml.slice(konec, kp < 0 ? konec + 400 : Math.min(kp, konec + 400)).replace(/<[^>]+>/g, '');
  return /^[\s\u00a0]*%/.test(usek);
}
function nahradPlaceholdery(xml, ph) {
  // {{KLÍČ}} i rozdělené mezi runy: {{ / KLÍČ / }} mohou být proloženy XML tagy
  return xml.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cely, vnitrek, pos) => {
    const klic = vnitrek.replace(/<[^>]+>/g, '');
    if (ph[klic] == null) return cely;
    let hodnota = String(ph[klic]);
    if (/%\s*$/.test(hodnota) && docxZaSymbolemProcento(xml, pos + cely.length))
      hodnota = hodnota.replace(/[\s\u00a0]*%\s*$/, '');
    /* HODNOTA SE NEROZVINE PODRUHÉ (B122, audit 2. 10. 2026). Řádky
     * seznamu plateb (vlastní milník, katalog milníků, volné znění
     * splátky) se vkládají PŘED hlavním průchodem — `{{SYMBOL}}` napsaný
     * uživatelem by se v něm rozvinul jako symbol šablony. Složená závorka
     * z hodnoty proto jde do XML jako znaková entita `&#123;`: Word ji
     * vykreslí doslova, další průchod ji za symbol nepovažuje. */
    return xmlEscRadky(hodnota, /\n/.test(hodnota) ? docxUvnitrTextu(xml, pos) : true).replace(/\{/g, '&#123;');
  });
}

/* ---------- odstranění prázdných řádků/sekcí technické specifikace ----------
 * Do nabídky se propíší jen vyplněné a platné řádky. Řádek tabulky, který
 * obsahuje aspoň jeden placeholder TS_* a všechny jeho TS_* placeholdery se
 * plní prázdnou hodnotou (po trim jedno z '', '-', '–', '—'), se z dokumentu
 * odstraní i s popiskem. Víceplaceholderový řádek (rozměr š×h, počet stanic)
 * zůstává, je-li aspoň jedna hodnota vyplněná. Hlavičkové symboly (OBJEDNATEL…)
 * řádky nikdy neodstraňují. Pak se odstraní i sekční pruhy, které po vyčištění
 * nemají jediný datový řádek (následuje přímo další sekce nebo konec tabulky). */
const TS_SEKCE_NAZVY = ['ZÁKLADNÍ PARAMETRY ŠACHTY', 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY',
  'OPLÁŠTĚNÍ ŠACHTY', 'DOPLŇKOVÉ KONSTRUKCE', 'STAVEBNÍ A PŘÍPRAVNÉ PRÁCE',
  'PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE', 'SOUČÁSTÍ DODÁVKY NENÍ', 'MŮSTKY MEZI BUDOVOU A OCK',
  /* pruh vlastních řádků (docxRadkyNavic, obchodník 15. 10. 2026): sekce nad ním,
   * které nezbyl řádek, se pozná jako prázdná a zmizí */
  'DALŠÍ UJEDNÁNÍ'];
/* #682 (19. 11. 2026): šablona EN/DE/FR nese pruhy PŘELOŽENÉ („BRIDGES BETWEEN
 * THE BUILDING…“), takže porovnání jen s českými názvy prázdný pruh nepoznalo
 * a ve Wordu zůstal. Pruh se pozná i podle překladu ze slovníku (živý PREKLAD
 * i zabudovaný, všechny jazyky), bez ohledu na velikost písmen a mezery. */
function tsSekceNorm(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().toUpperCase(); }
function tsSekceNazvy() {
  let pr = null;
  if (typeof PREKLAD === 'object' && PREKLAD) pr = { PREKLAD, PREKLAD_ZABUDOVANY: (typeof PREKLAD_ZABUDOVANY === 'object' ? PREKLAD_ZABUDOVANY : null) };
  else if (typeof require === 'function') { try { pr = require('./preklad.js'); } catch (e) { pr = null; } }
  const mn = new Set();
  TS_SEKCE_NAZVY.forEach(cz => {
    mn.add(tsSekceNorm(cz));
    if (!pr) return;
    [pr.PREKLAD, pr.PREKLAD_ZABUDOVANY].forEach(sl => {
      const v = sl && Object.prototype.hasOwnProperty.call(sl, cz) ? sl[cz] : null;
      if (Array.isArray(v)) v.forEach(x => { if (tsSekceNorm(x)) mn.add(tsSekceNorm(x)); });
    });
  });
  return mn;
}

const DOCX_SLEVA_KLICE = ['CENA_PRED_SLEVOU', 'SLEVA_PROC', 'SLEVA_KC'];
/* #560: cenové řádky šablony CN v16 — viz odstranPrazdneTsRadky. */
const DOCX_CENA_CASTI = ['CENA_SACHTA_BEZ_DPH', 'CENA_MUSTKY_BEZ_DPH', 'CENA_BEZ_DPH_SACHTA', 'CENA_BEZ_DPH_CELKEM'];
/* Totéž pro nabídku PROJ (P4 / K15-N66): řádky „Cena před slevou" a „Sleva"
 * zmizí, když projekce slevu nemá (prázdný PROJ_SLEVA_KC). */
const DOCX_SLEVA_PROJ_KLICE = ['PROJ_CENA_PRED_SLEVOU', 'PROJ_SLEVA_PROC', 'PROJ_SLEVA_KC'];
function jePrazdnaHodnota(v) {
  const t = String(v == null ? '' : v).trim();
  return t === '' || t === '-' || t === '–' || t === '—';
}
/* klíče {{...}} ve fragmentu (i rozdělené mezi runy) */
function klicePlaceholderu(fragment) {
  const klice = [];
  fragment.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (_c, vnitrek) => {
    klice.push(vnitrek.replace(/<[^>]+>/g, '')); return _c;
  });
  return klice;
}
/* ZNAČKY BLOKŮ: PRÁZDNÁ KAPITOLA ZMIZÍ I S NADPISEM (P8 varianta A,
 * K16-N78 / K9-N32; rozhodnutí J. V. 29. 9. 2026).
 *
 * Word nabídky nechával u prázdné kapitoly IV.–VI. nadpis i prázdný
 * orámovaný rámeček (u VI. i osiřelou větu o předávacím protokolu), náhled
 * a PDF kapitolu vypustily. Šablona (CN v13) proto obalí každý blok
 * odstavci se značkami {{JMENO_ZAC}} … {{JMENO_KON}}. Když jsou VŠECHNY
 * symboly uvnitř bloku prázdné, zmizí celý blok i se značkami; jinak zmizí
 * jen značky. Symbol, který aplikace nezná (není v `ph`), blok drží —
 * zůstane vidět a někdo si ho všimne. Značky, které nejsou ve stejné úrovni
 * dokumentu (tělo × buňka tabulky), obsah nemažou: vypadne jen značka
 * (v buňce se nahradí prázdným odstavcem, buňka bez odstavce by byla vada).
 * Šablona bez značek se chová jako dřív. */
const DOCX_ZNACKA_BLOKU_RE = /^\s*\{\{([A-Z0-9_]+?)_(ZAC|KON)\}\}\s*$/;
/* K3-N10 (20. 10. 2026): značka se nerozpoznává z entity. Text uživatele
 * (vlastní řádky TS) nese „{" jako `&#123;` (B122) a `odstavecText` ho
 * dekóduje zpět — odstavec „{{X_KON}}" napsaný obchodníkem by jinak
 * rozpároval skutečný blok kapitoly. Word sám složené závorky entitou
 * nepíše, takže šablony to nezasáhne. */
const DOCX_ZAVORKA_ENTITOU_RE = /&#(?:123|125|x7[bd]);/i;
function docxZnackyBloku(xml) {
  return odstavcoveSpany(xml).map(sp => {
    const odst = xml.slice(sp.zac, sp.kon);
    if (DOCX_ZAVORKA_ENTITOU_RE.test(odst)) return null;
    const m = odstavecText(odst).match(DOCX_ZNACKA_BLOKU_RE);
    return m ? { zac: sp.zac, kon: sp.kon, jmeno: m[1], typ: m[2] } : null;
  }).filter(Boolean);
}
/* ODSTAVEC ZA KAŽDÝ ŘÁDEK (etapa B plánu plateb, 30. 9. 2026). Seznam
 * plateb smlouvy o dílo PROJ stojí v šabloně jako JEDEN odstavec (odrážka)
 * se symbolem; každá platba má být vlastní odrážkou, jako bylo osm pevných
 * řádků. Pro symboly z tohoto seznamu se proto odstavec zopakuje za každý
 * neprázdný řádek hodnoty (i s číslováním a stylem). Ostatní víceřádkové
 * symboly se dál lámou uvnitř odstavce (<w:br/>, viz xmlEscRadky). */
/* {{PODM_PLATEBNI_KALENDAR}} (věty o dílčích dokladech nabídky OCK, šablona
 * CN v14) je tu pro šablonu, která by ho nesla v obyčejném odstavci; v CN v14
 * stojí v řádku tabulky a rozvine ho rozvinRadkyZaRadek níž (ta běží dřív). */
/* {{SOD_PLATEBNI_KALENDAR}} — splátky smlouvy o dílo realizace z krycího
 * listu OCK (šablona SoD realizace v2, K18-N100, 1. 10. 2026). */
const DOCX_ODSTAVCE_ZA_RADEK = ['SODP_PLATEBNI_KALENDAR', 'PODM_PLATEBNI_KALENDAR', 'SOD_PLATEBNI_KALENDAR'];
function rozvinOdstavceZaRadek(xml, ph) {
  DOCX_ODSTAVCE_ZA_RADEK.forEach(klic => {
    if (!ph || ph[klic] == null) return;
    const radky = String(ph[klic]).replace(/\r/g, '').split('\n').filter(r => r.trim() !== '');
    if (radky.length < 2) return;
    xml = xml.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, (p) => {
      if (klicePlaceholderu(p).indexOf(klic) < 0) return p;
      return radky.map(r => nahradPlaceholdery(p, { [klic]: r })).join('');
    });
  });
  return xml;
}
/* ROZPIS CENY DÍLA VE SMLOUVĚ (SF #556, hlášení J. V. 3. 11. 2026).
 * Šablona SoD realizace v4 nese pod celkovou cenou tři odstavce rozpisu
 * (SOD_CENA_NABIDKY, SOD_PRIPLATKY_OBJEDNANE, SOD_PRIPLATKY_KC). Nástroj
 * šablony je naklonoval z odrážky s cenou: styl „Normal (Web)" (Normlnweb)
 * má v šabloně VLASTNÍ číslování (numId 7, upperRoman „I.") a mezery
 * before 100 auto / after 240, odrážka ho přebíjela přímým numPr — nové
 * odstavce ho jen smazaly, takže Word je očísloval I./II./III. A zarovnání
 * do bloku (jc both) roztáhlo řádky ukončené ručním zalomením přes celou
 * šířku. Oprava v generátoru platí pro jakoukoli šablonu (i už nahranou
 * v4 CZ/EN/DE/FR): odstavec se symbolem rozpisu
 *   – nemá číslování (numPr s numId 0 přebije i číslování stylu),
 *   – je zarovnaný vlevo (jc left),
 *   – má odsazení textu odrážky (přímé w:ind zůstane; bez prvního řádku
 *     z něj hanging 0, ať prvek stylu „hanging 426" řádek neposune),
 *   – víceřádková hodnota = odstavec na řádek (rozdělí se i u zalomení
 *     z šablony, tj. popisek „objednané příplatky:" zvlášť),
 *   – uvnitř souvislého bloku bez mezer (before 0 všude, after 0 kromě
 *     posledního odstavce bloku, který si mezeru za sebou nechá).
 * Symboly se nahradí tady (pak už je hlavní průchod nenajde). Odstavce
 * z odstavcePryc jsou v té chvíli pryč. Symbol bez hodnoty (builder o něm
 * nic neřekl) se nechá být — zůstane vidět. */
/* C2 #583: i rozpis šachet SoD realizace v5 (řádek na variantu = odstavec). */
const DOCX_ROZPIS_KLICE = ['SOD_CENA_NABIDKY', 'SOD_PRIPLATKY_OBJEDNANE', 'SOD_PRIPLATKY_KC', 'SACHTY_SOD_ROZPIS'];
/* pořadí prvků w:pPr ve schématu OOXML (CT_PPrBase + rPr, sectPr, pPrChange) */
const DOCX_PPR_PORADI = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers',
  'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN',
  'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc',
  'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];
/* Přímé potomky fragmentu XML: [{ jmeno: 'w:r', xml }]. Text mezi prvky
 * (u w:p a w:r jen bílé znaky) se zahodí. */
function docxDeti(xml) {
  const deti = [], re = /<(\/?)([A-Za-z0-9]+:[A-Za-z0-9]+)\b[^>]*?(\/?)>/g;
  let hl = 0, zac = 0, jm = '', m;
  while ((m = re.exec(xml))) {
    if (m[1]) { hl--; if (hl === 0) deti.push({ jmeno: jm, xml: xml.slice(zac, re.lastIndex) }); continue; }
    if (hl === 0) { zac = m.index; jm = m[2]; }
    if (m[3]) { if (hl === 0) deti.push({ jmeno: jm, xml: xml.slice(zac, re.lastIndex) }); } else hl++;
  }
  return deti;
}
/* Nastaví (nahradí / vloží na místo podle schématu) prvek w:<jmeno> v w:pPr. */
function docxPPrNastav(deti, jmeno, prvek) {
  const i = deti.findIndex(d => d.jmeno === 'w:' + jmeno);
  if (i >= 0) { deti[i] = { jmeno: 'w:' + jmeno, xml: prvek }; return deti; }
  const cil = DOCX_PPR_PORADI.indexOf(jmeno);
  const j = deti.findIndex(d => DOCX_PPR_PORADI.indexOf(String(d.jmeno).replace(/^w:/, '')) > cil);
  deti.splice(j < 0 ? deti.length : j, 0, { jmeno: 'w:' + jmeno, xml: prvek });
  return deti;
}
/* atributy prvku → upravené atributy (null = pryč) → prvek */
function docxAtributy(prvek, jmeno, zmeny) {
  const a = [];
  String(prvek || '').replace(/\s([A-Za-z0-9]+:[A-Za-z0-9]+)="([^"]*)"/g, (_m, k, v) => { a.push([k, v]); return _m; });
  Object.keys(zmeny).forEach(k => {
    const i = a.findIndex(x => x[0] === k);
    if (zmeny[k] === null) { if (i >= 0) a.splice(i, 1); } else if (i >= 0) a[i][1] = zmeny[k]; else a.push([k, zmeny[k]]);
  });
  return '<w:' + jmeno + a.map(x => ' ' + x[0] + '="' + x[1] + '"').join('') + '/>';
}
/* Odstavec → { otevreni, pPr (vnitřek, '' bez pPr), deti (bez pPr) } */
function docxRozlozOdstavec(p) {
  const m = p.match(/^(<w:p\b[^>]*?)(\/?)>([\s\S]*?)(?:<\/w:p>)?$/);
  if (!m) return null;
  const deti = docxDeti(m[2] ? '' : m[3]);
  const ppr = deti.find(d => d.jmeno === 'w:pPr');
  return { otevreni: m[1] + '>', pPr: ppr ? ppr.xml.replace(/^<w:pPr\b[^>]*>/, '').replace(/<\/w:pPr>$/, '').replace(/^<w:pPr\b[^>]*\/>$/, '') : '',
    deti: deti.filter(d => d.jmeno !== 'w:pPr') };
}
/* Rozdělí odstavec na odstavce v místech ručního zalomení řádku (<w:br/>
 * přímo v běhu; zalomení stránky / sloupce zůstává). Klony nemají w14:paraId
 * ani w14:textId (musí být v dokumentu jedinečné). */
function docxRozdelOdstavecNaRadky(p) {
  const o = docxRozlozOdstavec(p);
  if (!o) return [p];
  const radky = [[]];
  o.deti.forEach(d => {
    const rm = d.jmeno === 'w:r' && d.xml.match(/^(<w:r\b[^>]*>)([\s\S]*)<\/w:r>$/);
    if (!rm) { radky[radky.length - 1].push(d.xml); return; }
    const casti = docxDeti(rm[2]);
    const rPr = casti.filter(c => c.jmeno === 'w:rPr').map(c => c.xml).join('');
    let cur = [];
    const vypust = () => { if (cur.length) radky[radky.length - 1].push(rm[1] + rPr + cur.join('') + '</w:r>'); cur = []; };
    casti.forEach(c => {
      if (c.jmeno === 'w:rPr') return;
      if ((c.jmeno === 'w:br' || c.jmeno === 'w:cr') && !/w:type="(?:page|column)"/.test(c.xml)) { vypust(); radky.push([]); return; }
      cur.push(c.xml);
    });
    vypust();
  });
  if (radky.length < 2) return [p];
  const pPr = o.pPr ? '<w:pPr>' + o.pPr + '</w:pPr>' : '';
  const klon = o.otevreni.replace(/\sw14:(?:paraId|textId)="[^"]*"/g, '');
  return radky.map((r, i) => (i ? klon : o.otevreni) + pPr + r.join('') + '</w:p>');
}
/* Vlastnosti odstavce rozpisu: bez číslování, vlevo, odsazení textu, bez mezer v bloku. */
function docxRozpisPPr(p, posledni) {
  const o = docxRozlozOdstavec(p);
  if (!o) return p;
  let deti = docxDeti(o.pPr);
  deti = docxPPrNastav(deti, 'numPr', '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="0"/></w:numPr>');
  const sp = (deti.find(d => d.jmeno === 'w:spacing') || {}).xml;
  deti = docxPPrNastav(deti, 'spacing', docxAtributy(sp, 'spacing', Object.assign({ 'w:before': '0', 'w:beforeAutospacing': '0', 'w:beforeLines': null },
    posledni ? {} : { 'w:after': '0', 'w:afterAutospacing': '0', 'w:afterLines': null })));
  const ind = (deti.find(d => d.jmeno === 'w:ind') || {}).xml;
  if (ind && !/\sw:(?:hanging|firstLine|hangingChars|firstLineChars)="/.test(ind)) deti = docxPPrNastav(deti, 'ind', docxAtributy(ind, 'ind', { 'w:hanging': '0' }));
  deti = docxPPrNastav(deti, 'jc', '<w:jc w:val="left"/>');
  return o.otevreni + '<w:pPr>' + deti.map(d => d.xml).join('') + '</w:pPr>' + o.deti.map(d => d.xml).join('') + '</w:p>';
}
function docxRozpisOdstavce(xml, ph) {
  if (!ph) return xml;
  const re = /<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, nalez = [];
  let m;
  while ((m = re.exec(xml))) {
    if (klicePlaceholderu(m[0]).some(k => DOCX_ROZPIS_KLICE.indexOf(k) >= 0 && ph[k] != null)) nalez.push({ zac: m.index, kon: m.index + m[0].length });
  }
  for (let i = nalez.length - 1; i >= 0; i--) {
    const { zac, kon } = nalez[i];
    const posledni = !(i + 1 < nalez.length && /^\s*$/.test(xml.slice(kon, nalez[i + 1].zac)));
    const radky = docxRozdelOdstavecNaRadky(nahradPlaceholdery(xml.slice(zac, kon), ph));
    xml = xml.slice(0, zac) + radky.map((r, j) => docxRozpisPPr(r, posledni && j === radky.length - 1)).join('') + xml.slice(kon);
  }
  return xml;
}
/* ŘÁDEK TABULKY ZA KAŽDÝ ŘÁDEK HODNOTY (etapa A platebních podmínek OCK,
 * 30. 9. 2026). V šabloně CN v13 stojí každá věta o dílčím daňovém dokladu
 * ve vlastním orámovaném řádku tabulky s písmenem a), b), c). Šablona v14 má
 * místo tří pevných řádků jeden se symbolem {{PODM_PLATEBNI_KALENDAR}}
 * a aplikace ho zopakuje za každou větu (i s rámečkem a číslováním) — bez
 * zálohy tedy dva řádky, výchozích 50 / 40 / 10 tři jako dřív. Rozvíjí se
 * nejvnitřnější řádek se symbolem; bez neprázdného řádku hodnoty zůstane
 * řádek, jak je (prázdnou tabulku odstraní značky bloku, které běží dřív). */
/* Texty nabídky PROJ z Nastavení → Firma (šablona PROJ v6, W1 19. 10. 2026):
 * odrážka = vlastní orámovaný řádek, jako byly pevné řádky v5. Termíny mají
 * dva sloupce — skupina symbolů se rozvíjí SPOLEČNĚ: i-tý řádek tabulky
 * dostane i-tý řádek každé hodnoty (činnost vlevo, termín vpravo). Řádek
 * tabulky, který z dvojice nese jen jeden symbol, se rozvine sám. */
const DOCX_RADKY_ZA_RADEK = ['PODM_PLATEBNI_KALENDAR', 'PROJ_CENA_NEZAHRNUJE', 'PROJ_POZADOVANO_OD_INVESTORA', 'PROJ_DOLOZKY',
  ['PROJ_TERMINY_CINNOST', 'PROJ_TERMINY_TERMIN'],
  /* DALŠÍ UJEDNÁNÍ nabídky PROJ (PG #3, šablona PROJ v9): popisek | text */
  ['PROJ_DALSI_UJEDNANI_NAZEV', 'PROJ_DALSI_UJEDNANI_TEXT']];
function rozvinRadkyZaRadek(xml, ph) {
  DOCX_RADKY_ZA_RADEK.forEach(skupina => {
    const klice = (Array.isArray(skupina) ? skupina : [skupina]).filter(k => ph && ph[k] != null);
    if (!klice.length) return;
    const hodnoty = klice.map(k => String(ph[k]).replace(/\r/g, '').split('\n'));
    const pocet = Math.max(...hodnoty.map(h => h.length));
    /* řádek (index), který má aspoň v jedné hodnotě text — sloupce zůstanou zarovnané */
    const indexy = [...Array(pocet).keys()].filter(i => hodnoty.some(h => String(h[i] || '').trim() !== ''));
    if (!indexy.length) return;
    radkoveSpany(xml)
      .filter(sp => klicePlaceholderu(vlastniObsahRadku(xml.slice(sp.zac, sp.kon))).some(k => klice.indexOf(k) >= 0))
      .sort((a, b) => b.zac - a.zac)                               // odzadu, ať sedí pozice
      .forEach(sp => {
        const radek = xml.slice(sp.zac, sp.kon);
        xml = xml.slice(0, sp.zac) + indexy.map(i => nahradPlaceholdery(radek,
          klice.reduce((o, k, j) => { o[k] = hodnoty[j][i] || ''; return o; }, {}))).join('') + xml.slice(sp.kon);
      });
  });
  return xml;
}
/* ODSTAVEC S VĚTOU, KTERÁ DO DOKUMENTU NEPATŘÍ (K18-N101, 1. 10. 2026).
 * Stará šablona SoD PROJ má osm pevných vět „Platba ve výši
 * {{SODP_PLATBAn_KC}} + DPH proběhne …" s milníky napsanými v šabloně.
 * Platba, kterou plán plateb nemá (činnost se nenabízí, nebo předvolba
 * u ní neplatí), tam do v30.9.4 zůstávala jako {{…}} ve větě o činnosti,
 * kterou zakázka nemá („… při předání 2D výstupů ze zaměření" u projekce
 * bez zaměření). Builder proto může říct, které symboly v dokumentu NEMAJÍ
 * BÝT (`odstavcePryc`) — odstavec s takovým symbolem zmizí celý. Je to
 * výslovný seznam od builderu, ne pravidlo „prázdný symbol = pryč": symbol,
 * o kterém builder nic neví, zůstává dál viditelný k doplnění. */
function odstranOdstavceSeSymboly(xml, klice) {
  const k = Array.isArray(klice) ? klice.filter(Boolean) : [];
  if (!k.length) return xml;
  /* v buňce tabulky zůstane prázdný odstavec — buňka bez odstavce je vada */
  return xml.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, (p, pos) =>
    (klicePlaceholderu(p).some(x => k.indexOf(x) >= 0) ? (docxVBunce(xml, pos) ? '<w:p/>' : '') : p));
}
/* PRÁZDNÝ POPISEK PRYČ (PD2 #771, posudek CN-432 V1, V2). Volba
 * `odstavceTextPryc` = texty, jejichž odstavec se smaže, když je jeho CELÝ
 * text (po dosazení symbolů, bez okrajových mezer) právě tímhle popiskem —
 * nadpis „Pohled na objekt z ulice:“ bez fotky, „Tel:“ bez čísla. Odstavec
 * s jiným obsahem (Tel a Email v jednom odstavci, nadpis s textem) zůstane.
 * Odstavec s obrázkem nebo tvarem se nemaže nikdy. */
function docxTextNorm(t) { return String(t == null ? '' : t).replace(/[\u00a0\u202f\t]/g, ' ').replace(/\s+/g, ' ').trim(); }
function odstranOdstavceSTextem(xml, texty) {
  const k = new Set((Array.isArray(texty) ? texty : []).map(docxTextNorm).filter(Boolean));
  if (!k.size) return xml;
  /* TX #814 (K65-N2): popisek v TEXTOVÉM POLI (rámeček fotky šablony PROJ v9, `w:txbxContent`
   * ve `wps:txbx` i ve `v:textbox` náhradní podoby) — odstavec pole s celým textem popisku se
   * vyprázdní (`<w:p/>`; textové pole musí mít aspoň jeden odstavec, rámeček zůstane). Vnější
   * odstavec s kresbou průchod níž nemaže (nese `<w:drawing>`), takže pole by jinak zůstalo. */
  xml = xml.replace(/(<w:txbxContent[^>]*>)([\s\S]*?)(<\/w:txbxContent>)/g, (cele, zac, telo, kon) =>
    zac + telo.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, p =>
      (!/<w:drawing|<w:pict|<v:shape|<w:object/.test(p) && k.has(docxTextNorm(odstavecText(p))) ? '<w:p/>' : p)) + kon);
  return xml.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, (p, pos) =>
    (!/<w:drawing|<w:pict|<v:shape|<w:object/.test(p) && k.has(docxTextNorm(odstavecText(p)))
      ? (docxVBunce(xml, pos) ? '<w:p/>' : '') : p));
}
/* Texty odstavců „popisek bez hodnoty“ pro nabídku OCK i PROJ (V1, V2):
 * `foto` = je úvodní fotka, `tel` = telefon zpracovatele, P = překlad slovníkem.
 * Popisky jsou v češtině i v jazyce dokumentu (šablona se překládá po úsecích:
 * „Tel: {{ZPRAC_TEL}}“ → „Phone: …“). */
function docxPopiskyBezHodnoty(o) {
  const P = (o && typeof o.P === 'function') ? o.P : (x => x);
  const out = [];
  if (!(o && o.foto)) out.push('Pohled na objekt z ulice:', P('Pohled na objekt z ulice:'));
  /* TX #814: nadpis rámečku fotky (textové pole šablony PROJ v9) — jen když o to volající
   * požádá (`ramecek`: nabídka PROJ neodeslaná / odeslaná po TX). */
  if (!(o && o.foto) && o && o.ramecek) out.push('POHLED NA OBJEKT', P('POHLED NA OBJEKT'));
  if (!(o && String(o.tel == null ? '' : o.tel).trim())) {
    const t = P('Tel');
    out.push('Tel:', 'Tel.:', t + ':', t + ' :');
  }
  return Array.from(new Set(out.map(docxTextNorm).filter(Boolean)));
}
/* POPISEK ÚVODNÍ FOTKY MÍSTO NADPISU (RYCHLÁ #863, L2; J. V. 3. 12. 2026).
 * Šablony CN v19 a PROJ v9 symbol {{UVODNI_FOTO_POPIS}} nemají — nadpis nad
 * fotkou je pevný text („Pohled na objekt z ulice:“, v rámečku PROJ v9
 * „POHLED NA OBJEKT“). Vyplněný popisek obchodníka proto nahradí ten nadpis
 * přímo generátorem; šablony se nemění. Popisek se nepřekládá (text
 * obchodníka), tiskne se nejvýš DOCX_POPISEK_FOTKY_MAX znaků (delší starý
 * popisek se ořízne jen v tisku, data zůstanou). Prázdný popisek nebo nabídka
 * bez fotky → null (nadpis zůstane / zmizí podle PD2 #771 V1). */
const DOCX_POPISEK_FOTKY_MAX = 120;
function docxPopisekFotky(s) {
  const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length > DOCX_POPISEK_FOTKY_MAX ? t.slice(0, DOCX_POPISEK_FOTKY_MAX).trim() : t;
}
function docxNadpisFotkyNahrada(o) {
  const P = (o && typeof o.P === 'function') ? o.P : (x => x);
  const text = docxPopisekFotky(o && o.popisek);
  if (!(o && o.foto) || !text) return null;
  const texty = ['Pohled na objekt z ulice:', P('Pohled na objekt z ulice:')];
  if (o.ramecek) texty.push('POHLED NA OBJEKT', P('POHLED NA OBJEKT'));
  return { texty: Array.from(new Set(texty.map(docxTextNorm).filter(Boolean))), text };
}
/* Odstavec, jehož CELÝ text je jeden z `nahrada.texty`, dostane text
 * `nahrada.text`: první běh s textem ho nese (jeho formát zůstane), ostatní
 * texty odstavce se vyprázdní. I v textovém poli (rámeček fotky PROJ v9).
 * Odstavec s obrázkem nebo tvarem a odstavec s jiným textem zůstanou. */
function nahradOdstavceSTextem(xml, nahrada) {
  if (!nahrada || !Array.isArray(nahrada.texty) || !nahrada.texty.length) return xml;
  const k = new Set(nahrada.texty.map(docxTextNorm).filter(Boolean));
  const novy = xmlEsc(String(nahrada.text == null ? '' : nahrada.text));
  const uprav = p => {
    if (/<w:drawing|<w:pict|<v:shape|<w:object/.test(p) || !k.has(docxTextNorm(odstavecText(p)))) return p;
    let prvni = true;
    return p.replace(/<w:t(\s[^>]*)?>[^<]*<\/w:t>/g, () => {
      const r = prvni ? '<w:t xml:space="preserve">' + novy + '</w:t>' : '<w:t></w:t>';
      prvni = false;
      return r;
    });
  };
  /* textové pole (rámeček fotky PROJ v9): jen jeho vnitřní odstavce */
  xml = xml.replace(/(<w:txbxContent\b[^>]*>)([\s\S]*?)(<\/w:txbxContent>)/g, (cele, zac, telo, kon) =>
    zac + telo.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, uprav) + kon);
  return xml.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, uprav);
}
/* #902 PZ1 (J. V. 16. 12. 2026): POPIS ZÁMĚRU NABÍDKY OCK Z JEDNOHO POLE. Šablona CN
 * (v20) nese odstavec {{POPIS_ZAMERU_OCK}} (černý), pevný odstavec „Naše nabídka
 * obsahuje…“ (modrý, smíšené formátování), odstavec {{OPLASTENI_VETA}} (modrý)
 * a pevný „Nabídka se skládá…“. Volba `popis` = { odstavce: [{ text, modry,
 * sablona? }], sablona: { nase: [texty], skladba: [texty] } }: na místo odstavce
 * {{POPIS_ZAMERU_OCK}} přijdou odstavce pole v jejich pořadí —
 *   – neupravený pevný odstavec (sablona 'nase' / 'skladba') = odstavec šablony
 *     beze změny (i s formátováním; texty jsou česky i přeložené),
 *   – jiný modrý = kopie vzoru {{OPLASTENI_VETA}}, jiný černý = kopie
 *     {{POPIS_ZAMERU_OCK}};
 * původní pevné odstavce a vzor {{OPLASTENI_VETA}} na svém místě zmizí. Neupravené
 * pole tak dá týž dokument jako dřív. Šablona bez {{POPIS_ZAMERU_OCK}} zůstane
 * beze změny. Šablonu není nutné měnit. */
function docxPopisOck(xml, popis) {
  if (!popis || !Array.isArray(popis.odstavce)) return xml;
  const RE = /<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g;
  const sab = popis.sablona || {};
  const mn = k => new Set((sab[k] || []).map(docxTextNorm).filter(Boolean));
  const textyNase = mn('nase'), textySkladba = mn('skladba');
  const pevny = p => !/<w:drawing|<w:pict|<v:shape|<w:object/.test(p) && klicePlaceholderu(p).length === 0;
  let vzorC = null, vzorM = null, pNase = null, pSkladba = null;
  (xml.match(RE) || []).forEach(p => {
    const k = klicePlaceholderu(p);
    if (!vzorC && k.indexOf('POPIS_ZAMERU_OCK') >= 0) vzorC = p;
    if (!vzorM && k.indexOf('OPLASTENI_VETA') >= 0) vzorM = p;
    const t = docxTextNorm(odstavecText(p));
    if (!pNase && pevny(p) && textyNase.has(t)) pNase = p;
    if (!pSkladba && pevny(p) && textySkladba.has(t)) pSkladba = p;
  });
  if (!vzorC) return xml;
  const vzorModry = vzorM || vzorC;
  const odst = popis.odstavce.filter(o => o && docxTextNorm(o.text));
  const jeden = o => {
    if (o.sablona === 'nase' && pNase) return pNase;
    if (o.sablona === 'skladba' && pSkladba) return pSkladba;
    return o.modry ? nahradPlaceholdery(vzorModry, { OPLASTENI_VETA: o.text, POPIS_ZAMERU_OCK: o.text })
      : nahradPlaceholdery(vzorC, { POPIS_ZAMERU_OCK: o.text });
  };
  /* bez odstavců zůstane prázdný černý odstavec (buňka tabulky nesmí zůstat bez odstavce) */
  const nove = odst.length ? odst.map(jeden).join('') : nahradPlaceholdery(vzorC, { POPIS_ZAMERU_OCK: '' });
  let vlozeno = false;
  return xml.replace(RE, p => {
    if (p === vzorC && !vlozeno) { vlozeno = true; return nove; }
    if (vzorM && p === vzorM && vzorM !== vzorC) return '';
    if (p === pNase || p === pSkladba) return '';
    return p;
  });
}
function docxVBunce(xml, pos) {
  const pred = xml.slice(0, pos);
  return (pred.match(/<w:tc[\s>]/g) || []).length > (pred.match(/<\/w:tc>/g) || []).length;
}
/* K3-N11 (20. 10. 2026): zásobník, ne jen počty — „</w:tc><w:tc>" (blok od
 * buňky 1 do buňky 2 téhož řádku) má počty stejné, ale vyvážený není;
 * jeho odstranění by buňky sloučilo. Prázdné `<w:p/>` se nepočítá. */
function docxVyvazene(fr) {
  const zas = [];
  const re = /<(\/?)w:(tbl|tr|tc|p)(?=[\s>\/])([^>]*)>/g;
  let m;
  while ((m = re.exec(fr))) {
    if (!m[1] && /\/$/.test(m[3])) continue;                     // <w:p/>, <w:p …/>
    if (!m[1]) zas.push(m[2]);
    else if (zas.pop() !== m[2]) return false;
  }
  return zas.length === 0;
}
/* BLOK, KTERÝ DO DOKUMENTU NEPATŘÍ (#380 Q7, rozhodnutí J. V. 17. 10. 2026).
 * Činnost v předmětu díla a v termínech SoD PROJ v4 je pevný text bez
 * symbolu — prázdnou hodnotou se zmizet nedá. Builder proto dodá výslovný
 * seznam jmen bloků (`blokyPryc`, např. CIN_EZC), které zmizí celé i s obsahem
 * (jako `odstavcePryc` u vět, K18-N101). Blok, o kterém builder nic neřekl,
 * se řídí obsahem jako dřív.
 * NEVYVÁŽENÝ BLOK ZE SEZNAMU (B191, audit kola 28; dávka H2 19. 10. 2026):
 * blok z `blokyPryc`, který nejde odstranit (značky bez páru, zkřížené,
 * nebo začátek v buňce tabulky a konec mimo ni — šablona upravená ve
 * Wordu), dřív v dokumentu tiše zůstal a zmizely jen značky — smlouva by
 * vyjmenovala nenabízenou činnost. Teď generátor hází (fail-closed,
 * dokument nevznikne); blok mimo seznam se řídí obsahem jako dřív. */
/* CHYBĚJÍCÍ BLOK ZE SEZNAMU (K3-N3, audit K3; dávka O5 20. 10. 2026):
 * šablona SoD PROJ v4 (nese {{SODP_ROZSAH_DILA}} nebo značku CIN_*), ze
 * které někdo ve Wordu smazal OBA odstavce se značkami bloku ze seznamu,
 * by se vytiskla s nenabízenou činností bez varování — B191 hlídal jen
 * značku, která v dokumentu je. Teď musí mít taková šablona blok každého
 * jména z `blokyPryc`, jinak dokument nevznikne. Šablona bez symbolu
 * rozsahu i bez značek CIN_* (v3, záhlaví, zápatí) se chová jako dřív. */
/* K4-N6 (audit K4; dávka O9 21. 10. 2026): totéž pro nabídku PROJ v7 — šablona
 * se symbolem {{PROJ_DPZ_UVOD}} nebo {{PROJ_TITUL_CINNOSTI}} musí mít bloky
 * BLOK_STUDIE_* ze seznamu, jinak by nabídka bez studie tiskla rozsah a cenu
 * studie. Nabídka v6 a starší (bez těch symbolů) se chová jako dřív. */
function docxBlokyPrycChybi(xml, pryc) {
  if (!pryc.length) return null;
  const klice = klicePlaceholderu(xml);
  if (!klice.some(k => k === 'SODP_ROZSAH_DILA' || k === 'PROJ_DPZ_UVOD' || k === 'PROJ_TITUL_CINNOSTI'
    || /^CIN_[A-Z0-9_]+_(?:ZAC|KON)$/.test(k))) return null;
  const jmena = new Set(docxZnackyBloku(xml).map(z => z.jmeno));
  return pryc.find(j => !jmena.has(j)) || null;
}
function odstranPrazdneBloky(xml, ph, blokyPryc) {
  const pryc = Array.isArray(blokyPryc) ? blokyPryc : [];
  const chybi = docxBlokyPrycChybi(xml, pryc);
  if (chybi) throw new Error(docxBlokChybiText(chybi));
  if (!/_(?:ZAC|KON)(?:<[^>]+>)*\}/.test(xml)) return xml;       // šablona bez značek
  const bezZnacky = (x, z) => (docxVBunce(x, z.zac) ? '<w:p/>' : '');
  for (let kolo = 0; kolo < 500; kolo++) {
    const zn = docxZnackyBloku(xml);
    let par = null;                          // nejvnitřnější pár: ZAC hned následovaný svým KON
    for (let i = 0; i < zn.length - 1 && !par; i++)
      if (zn[i].typ === 'ZAC' && zn[i + 1].typ === 'KON' && zn[i + 1].jmeno === zn[i].jmeno) par = [zn[i], zn[i + 1]];
    if (!par) break;
    const [a, b] = par;
    const uvnitr = xml.slice(a.kon, b.zac);
    const klice = klicePlaceholderu(uvnitr);
    if (pryc.indexOf(a.jmeno) >= 0 && !docxVyvazene(uvnitr)) throw new Error(docxBlokNejdeText(a.jmeno));
    const prazdny = docxVyvazene(uvnitr) && (pryc.indexOf(a.jmeno) >= 0
      || (klice.length > 0 && klice.every(k => ph && ph[k] != null && jePrazdnaHodnota(ph[k]))));
    xml = prazdny ? xml.slice(0, a.zac) + xml.slice(b.kon)
      : xml.slice(0, a.zac) + bezZnacky(xml, a) + uvnitr + bezZnacky(xml, b) + xml.slice(b.kon);
  }
  /* značky bez páru nebo zkřížené: jen pryč, obsah zůstává — kromě bloku
   * ze seznamu pryč (B191: ten by v dokumentu zůstal) */
  const zbyle = docxZnackyBloku(xml).find(z => pryc.indexOf(z.jmeno) >= 0);
  if (zbyle) throw new Error(docxBlokNejdeText(zbyle.jmeno));
  docxZnackyBloku(xml).sort((p, q) => q.zac - p.zac)
    .forEach(z => { xml = xml.slice(0, z.zac) + bezZnacky(xml, z) + xml.slice(z.kon); });
  return xml;
}

/* STUDIE PROVEDITELNOSTI BEZ SEKCE ZAMĚŘENÍ VE WORDU (#569, e-mail
 * D. Sikory 2. 11. 2026). Šablona nabídky PROJ (v7, v8) má rozsah studie
 * natvrdo: tabulku ST v bloku BLOK_STUDIE_ROZSAH a ceny částí 1–3 v bloku
 * BLOK_STUDIE_CENA. Novou šablonu kvůli tomu nevyrábíme — builder nabídky
 * PROJ pošle `studieBezZamereni` a tady se při plnění:
 *   1. z tabulky ST vyjmou řádky od nadpisu „Studie proveditelnosti – část 1"
 *      (zaměření 3D skenerem, výstupy ze zaměření …) po nadpis „… – část 2",
 *   2. z cen studie vyjme řádek se symbolem {{PROJ_CENA_SP1}} (část 1 =
 *      odkaz na cenu zaměření),
 *   3. části se v obou blocích přečíslují (2 → 1, 3 → 2),
 *   4. řádek PŮVODNÍ STAV dostane neutrální znění („z podkladů a prohlídky").
 * Rozpoznává se podle textu ve všech čtyřech jazycích šablony (CZ/EN/DE/FR)
 * a text smí být rozdělený do více běhů (<w:t>). Šablona bez bloků studie
 * (v6 a starší) nebo bez nadpisu části 1 zůstane, jak je — nic se nehádá.
 * Odeslaná nabídka z doby před #569 příznak nemá (dotisk = původní text). */
const DOCX_STUDIE_CAST_RE = /^(?:Studie proveditelnosti|Feasibility study|Machbarkeitsstudie|Étude de faisabilité)\s*[–-]\s*(?:část|part|Teil|partie)\s*(\d)\s*:?$/i;
const DOCX_STUDIE_CISLO_RE = /(?:část|části|parts?|Teile?|parties?)\s*([23])(?!\d)/gi;
const DOCX_STUDIE_PUVODNI = [
  ['grafický výstup ze zaměření', 'grafický výstup z podkladů a prohlídky'],
  ['graphic output of the survey', 'graphic output from the documents and the inspection'],
  ['grafische Auswertung des Aufmaßes', 'grafische Darstellung aus den Unterlagen und der Besichtigung'],
  ['restitution graphique du relevé', 'restitution graphique à partir des documents et de la visite'],
];
/* Běhy textu řádku: [{ zac, kon (vnitřek <w:t>), text }] */
function docxRadekBehy(radek) {
  const out = [];
  const re = /(<w:t(?:\s[^>]*)?>)([\s\S]*?)<\/w:t>/g;
  let m;
  while ((m = re.exec(radek))) {
    const zac = m.index + m[1].length;
    out.push({ zac, kon: zac + m[2].length, otevreni: m[1], text: xmlUnesc(m[2]) });
  }
  return out;
}
/* Nahradí úsek [a, b) spojeného textu řádku textem `novy` — první dotčený
 * běh dostane náhradu, z ostatních dotčených se úsek vypustí (formát běhů
 * zůstane). */
function docxRadekNahrad(radek, a, b, novy) {
  const behy = docxRadekBehy(radek);
  let poz = 0, vlozeno = false;
  const zmeny = [];
  behy.forEach(beh => {
    const z = poz, k = poz + beh.text.length;
    poz = k;
    if (k <= a || z >= b) return;
    const pred = beh.text.slice(0, Math.max(0, a - z));
    const za = beh.text.slice(Math.min(beh.text.length, b - z));
    const t = pred + (vlozeno ? '' : novy) + za;
    vlozeno = true;
    zmeny.push({ beh, t });
  });
  zmeny.reverse().forEach(({ beh, t }) => {
    const otevreni = /xml:space=/.test(beh.otevreni) ? beh.otevreni : beh.otevreni.replace(/^<w:t/, '<w:t xml:space="preserve"');
    radek = radek.slice(0, beh.zac - beh.otevreni.length) + otevreni + xmlEsc(t) + radek.slice(beh.kon);
  });
  return radek;
}
function docxRadekText(radek) { return docxRadekBehy(radek).map(b => b.text).join(''); }
/* Přečíslování a PŮVODNÍ STAV v jednom řádku. */
function docxStudieRadekUprav(radek) {
  for (let kolo = 0; kolo < 20; kolo++) {
    const text = docxRadekText(radek);
    let hotovo = true;
    for (const [stary, novy] of DOCX_STUDIE_PUVODNI) {
      const i = text.indexOf(stary);
      if (i >= 0) { radek = docxRadekNahrad(radek, i, i + stary.length, novy); hotovo = false; break; }
    }
    if (!hotovo) continue;
    break;
  }
  const text = docxRadekText(radek);
  const cisla = [];
  let m;
  DOCX_STUDIE_CISLO_RE.lastIndex = 0;
  while ((m = DOCX_STUDIE_CISLO_RE.exec(text))) {
    const i = m.index + m[0].length - 1;
    cisla.push([i, String(+m[1] - 1)]);
  }
  cisla.reverse().forEach(([i, c]) => { radek = docxRadekNahrad(radek, i, i + 1, c); });
  return radek;
}
function docxStudieBlok(xml, jmeno) {
  const zn = docxZnackyBloku(xml);
  const a = zn.find(z => z.jmeno === jmeno && z.typ === 'ZAC');
  const b = a && zn.find(z => z.jmeno === jmeno && z.typ === 'KON' && z.zac > a.kon);
  return (a && b) ? { zac: a.kon, kon: b.zac } : null;
}
/* Nejvyšší řádky (hloubka nejmenší) uvnitř úseku. */
function docxRadkyVUseku(xml, u) {
  const sp = radkoveSpany(xml).filter(s => s.zac >= u.zac && s.kon <= u.kon);
  const min = sp.reduce((a, s) => Math.min(a, s.hloubka), Infinity);
  return sp.filter(s => s.hloubka === min);
}
function docxStudieBezZamereni(xml) {
  /* 1 + 3 + 4: tabulka ST */
  let u = docxStudieBlok(xml, 'BLOK_STUDIE_ROZSAH');
  if (u) {
    const radky = docxRadkyVUseku(xml, u);
    const cast = sp => { const m = docxRadekText(xml.slice(sp.zac, sp.kon)).replace(/\s+/g, ' ').trim().match(DOCX_STUDIE_CAST_RE); return m ? +m[1] : 0; };
    const i1 = radky.findIndex(sp => cast(sp) === 1);
    const i2 = radky.findIndex((sp, i) => i > i1 && cast(sp) === 2);
    if (i1 >= 0 && i2 > i1) {
      const zac = radky[i1].zac, kon = radky[i2].zac;
      /* mezi řádky stejné tabulky nesmí být konec tabulky */
      if (!/<\/w:tbl>/.test(xml.slice(zac, kon))) {
        xml = xml.slice(0, zac) + xml.slice(kon);
        u = docxStudieBlok(xml, 'BLOK_STUDIE_ROZSAH');
        docxRadkyVUseku(xml, u).reverse().forEach(sp => {
          xml = xml.slice(0, sp.zac) + docxStudieRadekUprav(xml.slice(sp.zac, sp.kon)) + xml.slice(sp.kon);
        });
      }
    }
  }
  /* 2 + 3: ceny studie */
  u = docxStudieBlok(xml, 'BLOK_STUDIE_CENA');
  if (u) {
    const radky = docxRadkyVUseku(xml, u);
    const sp1 = radky.find(sp => klicePlaceholderu(xml.slice(sp.zac, sp.kon)).indexOf('PROJ_CENA_SP1') >= 0);
    if (sp1) {
      xml = xml.slice(0, sp1.zac) + xml.slice(sp1.kon);
      u = docxStudieBlok(xml, 'BLOK_STUDIE_CENA');
      docxRadkyVUseku(xml, u).reverse().forEach(sp => {
        const r = xml.slice(sp.zac, sp.kon);
        if (!klicePlaceholderu(r).some(k => k === 'PROJ_CENA_SP2' || k === 'PROJ_CENA_SP3')) return;
        xml = xml.slice(0, sp.zac) + docxStudieRadekUprav(r) + xml.slice(sp.kon);
      });
    }
  }
  return xml;
}

/* DPZ BEZ NAŠEHO ZAMĚŘENÍ VE WORDU (#573, rozhodnutí J. V. 6. 11. 2026).
 * Šablona nabídky PROJ (v8) má rozsah DPZ natvrdo a v části 1 větu
 * „dokumentace stávajícího stavu – stav vycházející ze zaměření a původní
 * dokumentace". Novou šablonu nevyrábíme — builder pošle `dpzBezZamereni`
 * a tady se ve všech odstavcích dokumentu nahradí věta (CZ/EN/DE/FR, text
 * smí být rozdělený do více běhů) neutrálním zněním. Termín hrubopisu DPZ
 * jde symbolem {{PROJ_TERMINY_TERMIN}} a řeší ho builder. Šablona bez té
 * věty zůstane, jak je; odeslaná nabídka z doby před #573 příznak nemá. */
const DOCX_DPZ_STAVAJICI = [
  ['stav vycházející ze zaměření a původní dokumentace', 'stav vycházející z původní dokumentace a prohlídky'],
  ['state based on the survey and the original documentation', 'state based on the original documentation and the inspection'],
  ['Zustand auf Grundlage des Aufmaßes und der ursprünglichen Unterlagen', 'Zustand auf Grundlage der ursprünglichen Unterlagen und der Besichtigung'],
  ["état établi à partir du relevé et du dossier d'origine", "état établi à partir du dossier d'origine et de la visite"],
  ['état établi à partir du relevé et du dossier d’origine', 'état établi à partir du dossier d’origine et de la visite'],
];
function docxDpzBezZamereni(xml) {
  return String(xml).replace(/<w:p[\s>][\s\S]*?<\/w:p>/g, odst => {
    for (let kolo = 0; kolo < 20; kolo++) {
      const text = docxRadekText(odst);
      const nalez = DOCX_DPZ_STAVAJICI.find(([stary]) => text.indexOf(stary) >= 0);
      if (!nalez) break;
      const i = text.indexOf(nalez[0]);
      odst = docxRadekNahrad(odst, i, i + nalez[0].length, nalez[1]);
    }
    return odst;
  });
}

function docxBlokChybiText(jmeno) {
  if (/^BLOK_STUDIE_/.test(jmeno))
    return 'Šablona nabídky PROJ (v7) nemá blok ' + jmeno + ' (značky {{' + jmeno + '_ZAC}} a {{' + jmeno
      + '_KON}}) — text o studii, která se nenabízí, by v nabídce zůstal. Dokument proto nevznikne. Opravte šablonu.';
  return 'Šablona smlouvy má rozsah díla po činnostech, ale chybí v ní blok ' + jmeno + ' (značky {{' + jmeno
    + '_ZAC}} a {{' + jmeno + '_KON}}) — činnost, která do dokumentu nepatří, by v něm zůstala. '
    + 'Dokument proto nevznikne. Opravte šablonu.';
}
function docxBlokNejdeText(jmeno) {
  return 'Šablona má blok ' + jmeno + ', který do dokumentu nepatří, ale jeho značky {{' + jmeno
    + '_ZAC}} a {{' + jmeno + '_KON}} nejsou správně spárované (např. začátek v tabulce a konec za ní) — '
    + 'blok nejde odstranit, dokument proto nevznikne. Opravte šablonu.';
}
/* páry <w:tr>…</w:tr> se správným párováním (počítání vnoření – tabulka v tabulce) */
function radkoveSpany(xml) {
  const ev = [];
  let m;
  const reO = /<w:tr[\s>]/g, reC = /<\/w:tr>/g;
  while ((m = reO.exec(xml))) ev.push([m.index, 1]);
  while ((m = reC.exec(xml))) ev.push([m.index, -1]);
  ev.sort((a, b) => a[0] - b[0]);
  const zas = [], spany = [];
  for (const [idx, typ] of ev) {
    if (typ === 1) zas.push(idx);
    else { const z = zas.pop(); if (z != null) spany.push({ zac: z, kon: idx + 7, hloubka: zas.length }); }
  }
  spany.sort((a, b) => a.zac - b.zac);   // '</w:tr>'.length === 7
  return spany;
}
/* vlastní obsah řádku bez vnořených řádků (aby vnořený neovlivnil nadřazený) */
function vlastniObsahRadku(radek) {
  return radek.replace(/^<w:tr[\s>][^>]*>/, '').replace(/<\/w:tr>\s*$/, '')
    .replace(/<w:tr[\s>][\s\S]*?<\/w:tr>/g, '');
}
/* text řádku (spojení <w:t>) – pro rozpoznání sekčního pruhu */
function textRadku(fragment) {
  const casti = fragment.match(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g) || [];
  return casti.map(t => t.replace(/<[^>]*>/g, '')).join('').replace(/\s+/g, ' ').trim();
}
function odstranPrazdneTsRadky(xml, ph) {
  ph = ph || {};
  // fáze A – prázdné datové řádky s TS_ placeholdery
  const kOdstr = [];
  for (const sp of radkoveSpany(xml)) {
    const obsah = vlastniObsahRadku(xml.slice(sp.zac, sp.kon));
    const klice = klicePlaceholderu(obsah);
    const tsKlice = klice.filter(k => k.startsWith('TS_'));
    if (tsKlice.length && tsKlice.every(k => (k in ph) && jePrazdnaHodnota(ph[k]))) kOdstr.push(sp);
    /* ŘÁDKY SLEVY (P5 / K13-N56, 25. 9. 2026): „Cena před slevou" a „Sleva"
     * zmizí, když nabídka slevu nemá (prázdný SLEVA_KC). Cena před slevou
     * se plní vždy, proto rozhoduje SLEVA_KC, ne hodnota v řádku. */
    else if (klice.some(k => DOCX_SLEVA_KLICE.includes(k)) && ('SLEVA_KC' in ph) && jePrazdnaHodnota(ph.SLEVA_KC))
      kOdstr.push(sp);
    else if (klice.some(k => DOCX_SLEVA_PROJ_KLICE.includes(k)) && ('PROJ_SLEVA_KC' in ph) && jePrazdnaHodnota(ph.PROJ_SLEVA_KC))
      kOdstr.push(sp);
    /* ŘÁDKY CENY ŠACHTY A MŮSTKŮ (#560, šablona CN v16): řádek, jehož
     * všechny cenové symboly šachty/můstků jsou v datech prázdné, zmizí —
     * bez můstků zůstane „VÝTAHOVÁ ŠACHTA" jako dosud, s můstky šachta,
     * můstky a „CENA CELKEM". */
    else if (klice.some(k => DOCX_CENA_CASTI.includes(k))
      && klice.filter(k => DOCX_CENA_CASTI.includes(k)).every(k => (k in ph) && jePrazdnaHodnota(ph[k])))
      kOdstr.push(sp);
  }
  // neodstraňuj nadřazený řádek kvůli vnořenému – ponech jen vnější z překrývajících
  const vyber = kOdstr.filter(sp => !kOdstr.some(o => o !== sp && o.zac <= sp.zac && sp.kon <= o.kon && o.hloubka < sp.hloubka));
  vyber.sort((a, b) => b.zac - a.zac);
  for (const sp of vyber) xml = xml.slice(0, sp.zac) + xml.slice(sp.kon);

  // fáze B – prázdné sekční pruhy (řádek = jen název sekce, po něm přímo další sekce/konec tabulky)
  const nazvy = tsSekceNazvy();
  const jeSekce = fr => nazvy.has(tsSekceNorm(textRadku(vlastniObsahRadku(fr))));
  const spany = radkoveSpany(xml).filter(sp => sp.hloubka === 0);
  const sekOdstr = [];
  for (let i = 0; i < spany.length; i++) {
    const radek = xml.slice(spany[i].zac, spany[i].kon);
    if (klicePlaceholderu(radek).length) continue;
    if (!jeSekce(radek)) continue;
    const dalsi = spany[i + 1];
    let prazdna;
    if (!dalsi) prazdna = true;                                   // konec dokumentu
    else if (/<\/w:tbl>/.test(xml.slice(spany[i].kon, dalsi.zac))) prazdna = true;   // konec tabulky
    else {
      const dR = xml.slice(dalsi.zac, dalsi.kon);
      prazdna = !klicePlaceholderu(dR).length && jeSekce(dR);
    }
    if (prazdna) sekOdstr.push(spany[i]);
  }
  sekOdstr.sort((a, b) => b.zac - a.zac);
  for (const sp of sekOdstr) xml = xml.slice(0, sp.zac) + xml.slice(sp.kon);
  return xml;
}

/* ŘÁDKY TABULKY NAVÍC (obchodník 15. 10. 2026, v16.10.2). Technická specifikace
 * umí řádky, pro které šablona CN symbol nemá (vnitřní lešení, vlastní řádky
 * DALŠÍ UJEDNÁNÍ). Builder je pošle jako `volby.radkyNavic`:
 *   { kotva, pred?, symbol?, nazev, hodnota, pruh? }
 * Řádek se NAKLONUJE z nejvnitřnějšího řádku se symbolem `kotva` (formát,
 * rámečky i šířky zůstanou), první buňka dostane `nazev`, symbol kotvy se
 * nahradí `hodnota`. `pruh` = sekční pruh: klonuje se nejbližší řádek BEZ
 * symbolu nad kotvou (nadpis sekce) a vepíše se do něj `nazev`. Vkládá se
 * za kotvu (v pořadí seznamu), s `pred` před ni. Nevkládá se, když šablona
 * `symbol` už nese (dostane hodnotu do svého řádku), když je hodnota prázdná
 * (bez `vzdy` — vlastní řádek s popiskem a bez hodnoty se vloží) nebo kotva v šabloně chybí. Běží PŘED odstraněním prázdných TS řádků, takže
 * kotva, která sama zmizí, klon nezruší. Text jde přes xmlEsc a `{` jako
 * entita (B122) — vlastní text uživatele se nerozvine jako symbol. */
function docxTextDoRadku(radek, text) {
  let prvni = true;
  return radek.replace(/<w:t(\s[^>]*)?>[\s\S]*?<\/w:t>/g, () => {
    if (!prvni) return '<w:t></w:t>';
    prvni = false;
    return '<w:t xml:space="preserve">' + xmlEsc(text).replace(/\{/g, '&#123;') + '</w:t>';
  });
}
function docxRadkyNavic(xml, radky) {
  const seznam = (Array.isArray(radky) ? radky : []).filter(x => x && x.kotva
    && (x.pruh || x.vzdy || x.prejmenuj || !jePrazdnaHodnota(x.hodnota))
    && !(x.symbol && klicePlaceholderu(xml).indexOf(x.symbol) >= 0));
  if (!seznam.length) return xml;
  const spany = radkoveSpany(xml);
  /* nejvnitřnější řádek se symbolem */
  const radekSe = sym => {
    const k = spany.filter(sp => klicePlaceholderu(vlastniObsahRadku(xml.slice(sp.zac, sp.kon))).indexOf(sym) >= 0);
    return k.length ? k.reduce((a, b) => (b.hloubka > a.hloubka ? b : a)) : null;
  };
  const prvniBunka = (r, text) => {
    const m = r.match(/<w:tc[\s>][\s\S]*?<\/w:tc>/);
    return m ? r.replace(m[0], docxTextDoRadku(m[0], text)) : r;
  };
  /* operace nad řádky: { sp, pred, za, nahrad } — klíč = začátek řádku */
  const ops = new Map();
  const op = sp => { if (!ops.has(sp.zac)) ops.set(sp.zac, { sp, pred: '', za: '', nahrad: null }); return ops.get(sp.zac); };
  seznam.forEach(x => {
    const sp = radekSe(x.kotva);
    if (!sp) return;
    const radek = xml.slice(sp.zac, sp.kon);
    /* `prejmenuj` (#560): řádek kotvy zůstane, jen dostane jiný popisek
     * (symbol a formát beze změny) — „CENA CELKEM" místo „VÝTAHOVÁ ŠACHTA". */
    if (x.prejmenuj) { const o = op(sp); o.nahrad = prvniBunka(o.nahrad || radek, String(x.nazev == null ? '' : x.nazev)); return; }
    let novy;
    if (x.pruh) {
      /* sekční pruh: nejbližší řádek téže hloubky nad kotvou bez symbolu, ve stejné tabulce */
      const pred = spany.filter(o => o.hloubka === sp.hloubka && o.kon <= sp.zac).sort((a, b) => b.zac - a.zac);
      let v = null;
      for (const o of pred) {
        if (/<\/w:tbl>|<w:tbl[\s>]/.test(xml.slice(o.kon, sp.zac).replace(/<w:tr[\s>][\s\S]*?<\/w:tr>/g, ''))) break;
        const r = xml.slice(o.zac, o.kon);
        if (!klicePlaceholderu(r).length) { v = r; break; }
      }
      if (!v) return;
      novy = docxTextDoRadku(v, x.nazev);
    } else novy = nahradPlaceholdery(prvniBunka(radek, String(x.nazev == null ? '' : x.nazev)),
      { [x.kotva]: String(x.hodnota == null ? '' : x.hodnota) });
    /* `predSymbolem` (#560): vložit před řádek s tímto symbolem (je-li
     * v šabloně), jinak podle `pred` vůči kotvě. */
    const cil = x.predSymbolem ? radekSe(x.predSymbolem) : null;
    if (cil) op(cil).pred += novy;
    else if (x.pred) op(sp).pred += novy; else op(sp).za += novy;
  });
  Array.from(ops.values()).sort((a, b) => b.sp.zac - a.sp.zac).forEach(o => {
    xml = xml.slice(0, o.sp.zac) + o.pred + (o.nahrad != null ? o.nahrad : xml.slice(o.sp.zac, o.sp.kon)) + o.za + xml.slice(o.sp.kon);
  });
  return xml;
}


/* ============================================================
 * SMYČKA ŠACHET {#sachty} … {/sachty} (VS-E4 #570, šablona CN v17).
 *
 * Nabídka s víc variantami šachet má v obchodní části řádek za každou
 * šachtu (R4) a v technické části oddíl za každou šachtu. Šablona v17
 * označí ŘÁDKY TABULKY, které se opakují: řádek se značkou {#sachty},
 * řádky za ním a řádek se značkou {/sachty} (značky stojí ve vlastních
 * řádcích — v dokumentu nikdy nezůstanou). Pro každou šachtu se úsek
 * naklonuje a dosadí se do něj symboly šachty (`volby.sachty.polozky[i]`:
 * SACHTA_NAZEV, SACHTA_POPIS, SACHTA_CENA_BEZ_DPH, SACHTA_TS_NAZEV
 * a symboly technické části šachty TS_*), předem se z klonu vyhodí:
 *   – řádek se symboly SACHTA_*, které má šachta všechny prázdné,
 *   – prázdné řádky a sekce technické části podle hodnot šachty
 *     (odstranPrazdneTsRadky nad klonem).
 * JEDNA ŠACHTA (žádné `volby.sachty`) = jedna položka s prázdnými SACHTA_*:
 * řádek ceny šachty i nadpis šachty zmizí, technická část zůstane se
 * symboly pro hlavní průchod — dokument je stejný jako ze šablony v16 (R15).
 * Odstavec se symbolem SACHTY_* (součet „šachet celkem: N ks" v řádku CENA
 * CELKEM) zmizí, když je hodnota prázdná; jinak se dosadí (`spolecne`).
 * Text šachty (název od obchodníka) jde do XML se složenou závorkou jako
 * entitou (B86) — nerozvine se jako symbol. Značky jinde než v řádku
 * tabulky nebo bez páru = chyba (šablona je vadná, nic se nehádá). */
const DOCX_SMYCKA_TEXT_RE = /\{[#/]sachty\}/g;
const docxRePresTagy = t => new RegExp(t.split('').map(c => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('(?:<[^>]+>)*'), 'g');
const DOCX_SMYCKA_ZAC = docxRePresTagy('{#sachty}'), DOCX_SMYCKA_KON = docxRePresTagy('{/sachty}');
const DOCX_SMYCKA_PRAZDNA = { SACHTA_NAZEV: '', SACHTA_KS: '', SACHTA_POPIS: '', SACHTA_CENA_BEZ_DPH: '', SACHTA_TS_NAZEV: '' };
function docxSmyckaChyba(t) { return new Error('Šablona cenové nabídky má vadnou smyčku šachet ({#sachty} … {/sachty}): ' + t + '.'); }
/* značka pryč, tagy mezi jejími znaky zůstanou */
function docxBezZnackySmycky(xml) {
  const pryc = m => m.replace(/(<[^>]+>)|[^<]+/g, (t, tag) => tag || '');
  return xml.replace(DOCX_SMYCKA_ZAC, pryc).replace(DOCX_SMYCKA_KON, pryc);
}
function docxSmyckaSachet(xml, sachty) {
  const polozky = (sachty && Array.isArray(sachty.polozky) && sachty.polozky.length) ? sachty.polozky : [DOCX_SMYCKA_PRAZDNA];
  const spolecne = (sachty && sachty.spolecne) || { SACHTY_CELKEM_POPIS: '' };
  const bezSymbolu = (v) => (v == null ? v : String(v).replace(/\{/g, '\uE000'));
  for (let kolo = 0; kolo < 50; kolo++) {
    DOCX_SMYCKA_ZAC.lastIndex = 0; DOCX_SMYCKA_KON.lastIndex = 0;
    const mz = DOCX_SMYCKA_ZAC.exec(xml);
    const mk = DOCX_SMYCKA_KON.exec(xml);
    if (!mz && !mk) break;
    if (!mz || !mk || mk.index < mz.index) throw docxSmyckaChyba('značka bez páru');
    DOCX_SMYCKA_ZAC.lastIndex = mz.index + 1;
    const dalsiZac = DOCX_SMYCKA_ZAC.exec(xml);
    if (dalsiZac && dalsiZac.index < mk.index) throw docxSmyckaChyba('vnořená smyčka');
    const spany = radkoveSpany(xml);
    const radekS = pos => { const k = spany.filter(sp => sp.zac <= pos && pos < sp.kon); return k.length ? k.reduce((a, b) => (b.hloubka > a.hloubka ? b : a)) : null; };
    const rz = radekS(mz.index), rk = radekS(mk.index);
    /* Úsek smí přejít přes víc tabulek téže úrovně (sekce technické části
     * jako samostatné tabulky): klon pak nese i jejich hranice. */
    if (!rz || !rk || rz.hloubka !== rk.hloubka || rk.zac < rz.zac) throw docxSmyckaChyba('značky musí stát v řádcích tabulek téže úrovně');
    /* úsek bez značek; řádek, kterému po značce nezbyl text ani symbol, pryč */
    let usek = docxBezZnackySmycky(xml.slice(rz.zac, rk.kon));
    const prazdnyRadek = r => !textRadku(vlastniObsahRadku(r)) && !klicePlaceholderu(r).length;
    const rUseku = radkoveSpany(usek).filter(sp => sp.hloubka === 0);
    const prvni = rUseku[0], posledni = rUseku[rUseku.length - 1];
    [posledni, prvni].filter((sp, i, a) => sp && a.indexOf(sp) === i).forEach(sp => {
      if (prazdnyRadek(usek.slice(sp.zac, sp.kon))) usek = usek.slice(0, sp.zac) + usek.slice(sp.kon);
    });
    const kopie = polozky.map((ph, i) => {
      let f = usek;
      /* řádky se symboly šachty, které má šachta všechny prázdné */
      const odstr = radkoveSpany(f).filter(sp => {
        const k = klicePlaceholderu(vlastniObsahRadku(f.slice(sp.zac, sp.kon))).filter(x => /^SACHTA_/.test(x));
        return k.length && k.every(x => jePrazdnaHodnota(ph[x]));
      }).sort((a, b) => b.zac - a.zac);
      odstr.forEach(sp => { f = f.slice(0, sp.zac) + f.slice(sp.kon); });
      /* RP (ruční položky, 23. 11. 2026): řádky šachty bez symbolu v šabloně
       * se naklonují uvnitř jejího úseku, dřív než zmizí prázdné řádky. */
      if (Array.isArray(ph.__radkyNavic) && ph.__radkyNavic.length) f = docxRadkyNavic(f, ph.__radkyNavic);
      f = odstranPrazdneTsRadky(f, ph);
      const hodnoty = {};
      Object.keys(ph).forEach(k => { if (k !== '__radkyNavic') hodnoty[k] = bezSymbolu(ph[k]); });
      f = nahradPlaceholdery(f, hodnoty).replace(/\uE000/g, '&#123;');
      return i ? f.replace(/\sw14:(?:paraId|textId)="[^"]*"/g, '') : f;   // klon bez dvojích id odstavců
    });
    xml = xml.slice(0, rz.zac) + kopie.join('') + xml.slice(rk.kon);
  }
  /* SACHTY_*: odstavec s prázdnou hodnotou pryč (v buňce zůstane aspoň jeden).
   * C2 #583: jen symboly smyčky CN (`spolecne`, SACHTY_CELKEM_POPIS) — do v11.11
   * filtr /^SACHTY_/ smazal i odstavce {{SACHTY_SOD_PREDMET}} / {{SACHTY_SOD_ROZPIS}}
   * smlouvy (generátor jde přes smyčku u každého dokumentu), takže by se šachty
   * do Wordu SoD nedostaly nikdy. Symboly smlouvy řídí builder (odstavcePryc). */
  const smyckove = Object.keys(spolecne).concat(['SACHTY_CELKEM_POPIS']);
  return xml.replace(/<w:p[\s>](?:(?!<\/w:p>)[\s\S])*?<\/w:p>/g, (p) => {
    const k = klicePlaceholderu(p).filter(x => /^SACHTY_/.test(x) && smyckove.indexOf(x) >= 0);
    if (!k.length) return p;
    if (k.every(x => jePrazdnaHodnota(spolecne[x]))) return '\uE001';
    const hodnoty = {};
    k.forEach(x => { hodnoty[x] = bezSymbolu(spolecne[x]); });
    return nahradPlaceholdery(p, hodnoty).replace(/\uE000/g, '&#123;');
  }).replace(/<w:tc[\s>](?:(?!<\/w:tc>)[\s\S])*?<\/w:tc>/g, tc => (tc.indexOf('\uE001') < 0 ? tc
    : (/<w:p[\s>]/.test(tc.replace(/\uE001/g, '')) ? tc.replace(/\uE001/g, '') : tc.replace(/\uE001/g, '<w:p/>'))))
    .replace(/\uE001/g, '');
}

/* ---------- dynamické bloky: tabulka s {{PRIP_NAZEV}} se naklonuje pro každý příplatek ---------- */
function najdiTabulku(xml, pozice) {
  const udalosti = [];
  let m;
  const reO = /<w:tbl[ >]/g, reC = /<\/w:tbl>/g;
  while ((m = reO.exec(xml))) udalosti.push([m.index, 1]);
  while ((m = reC.exec(xml))) udalosti.push([m.index, -1]);
  udalosti.sort((a, b) => a[0] - b[0]);
  const zasobnik = [];
  for (const [idx, typ] of udalosti) {
    if (typ === 1) zasobnik.push(idx);
    else {
      const zac = zasobnik.pop();
      const kon = idx + '</w:tbl>'.length;
      if (zac != null && zac <= pozice && pozice < kon) return { zac, kon };
    }
  }
  return null;
}
function expandujPriplatky(xml, priplatky) {
  const marker = xml.search(/\{(?:<[^>]+>)*\{(?:<[^>]+>|[A-Z0-9_])*PRIP_NAZEV/);
  if (marker < 0) return xml;                    // šablona bez prototypového bloku
  const t = najdiTabulku(xml, marker);
  if (!t) return xml;
  const proto = xml.slice(t.zac, t.kon);
  /* Složená závorka z NÁZVU příplatku se nesmí stát symbolem (B86, hloubkový
   * test 24. 9. 2026): celý dokument se po rozvinutí tabulky plní ještě
   * jednou, takže příplatek pojmenovaný „{{FIRMA_ICO}}" by se ve Wordu
   * rozvinul. Závorka z hodnot se proto vloží jako znaková entita &#123; —
   * Word ukáže „{", ale symbol z ní nevznikne. Značka \uE000 (soukromá
   * oblast Unicode) jen přečká escapování. */
  const bezSymbolu = (v) => (v == null ? v : String(v).replace(/\{/g, '\uE000'));
  const kopie = (priplatky || []).map(p =>
    nahradPlaceholdery(proto, { PRIP_NAZEV: bezSymbolu(p.nazev), PRIP_POPIS: bezSymbolu(p.popis),
                                PRIP_CENA: bezSymbolu(p.cena) }).replace(/\uE000/g, '&#123;'));
  return xml.slice(0, t.zac) + (kopie.length ? kopie.join('<w:p/>') : '<w:p/>') + xml.slice(t.kon);
}

/* ============================================================
 * OBRÁZKY V ŠABLONĚ (#146) – podpis a razítko zpracovatele nabídky
 *
 * Text se do dokumentu dostane symbolem {{...}}, obrázek ale ne – ten musí
 * do souboru vstoupit jako bajty a musí na něj vést relace. Řešíme to tak,
 * že se obrázek NEVKLÁDÁ nově: v šabloně zůstane původní plovoucí tvar
 * (VML <v:shape>) i s pozicí, obtékáním a velikostí, jak si ho uživatel ve
 * Wordu nastavil. Označí se alternativním textem, tedy ve Wordu
 * Formát obrázku → Alternativní text → Název: {{ZPRAC_PODPIS}}.
 *
 * Proč zrovna takhle:
 *  – vzhled nabídky se nezmění ani o milimetr a uživatel si může tvar ve
 *    Wordu chytit myší, posunout ho nebo zvětšit; kód to bude respektovat,
 *  – odpadá starost se jmennými prostory (kořen šablony nemá xmlns:a ani
 *    xmlns:pic, takže moderní <w:drawing> by se do ní musel doplňovat),
 *  – je to podstatně méně kódu než vlastní generátor obrázkových částí.
 *
 * Když přihlášený obchodní technik podpis nahraný nemá, celý tvar
 * z dokumentu zmizí. V nabídce nesmí zůstat cizí podpis ani prázdný rámeček.
 * ============================================================ */

/* Přípony podle typu obsahu. Držíme se jen rastrových formátů, které Word
 * spolehlivě vykreslí; SVG je XML, které umí nést skript, a do dokumentu
 * odcházejícího zákazníkovi nepatří (stejné pravidlo hlídá i server). */
const OBRAZEK_TYPY = { 'image/png': 'png', 'image/jpeg': 'jpeg' };

/* Rozbor data URL („data:image/png;base64,iVBOR…“) na typ a bajty.
 * Podpis přichází z profilu uživatele právě v této podobě – prohlížeč ho tak
 * vyrobí při nahrání i uloží na server, takže se nikde nemusí překlápět. */
function dataUrlNaBajty(dataUrl) {
  const s = String(dataUrl || '');
  const m = /^data:([a-z/+.-]+);base64,([\s\S]+)$/i.exec(s);
  if (!m) return null;
  const mime = m[1].toLowerCase();
  const pripona = OBRAZEK_TYPY[mime];
  if (!pripona) return null;
  let bin;
  try {
    bin = typeof atob === 'function' ? atob(m[2].replace(/\s+/g, ''))
      : Buffer.from(m[2], 'base64').toString('binary');
  } catch (e) { return null; }
  const data = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) data[i] = bin.charCodeAt(i) & 255;
  if (!data.length) return null;
  return { mime, pripona, data };
}

/* Rozměry v bodech obrázku (pixelech) přímo z hlavičky souboru.
 * Potřebujeme je jen kvůli poměru stran – bez něj by se podpis v rámečku
 * roztáhl a razítko by bylo oválné. Vrací null, když formát nepoznáme;
 * volající pak velikost tvaru nechá tak, jak je v šabloně. */
function rozmeryObrazku(u8) {
  if (!u8 || u8.length < 24) return null;
  // PNG: signatura + chunk IHDR, šířka a výška jsou na pevných pozicích
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47) {
    const cti = i => (u8[i] << 24 | u8[i + 1] << 16 | u8[i + 2] << 8 | u8[i + 3]) >>> 0;
    const s = cti(16), v = cti(20);
    return s && v ? { sirka: s, vyska: v } : null;
  }
  // JPEG: procházíme značky, dokud nenarazíme na hlavičku rámce (SOFn)
  if (u8[0] === 0xFF && u8[1] === 0xD8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xFF) { i++; continue; }
      const znacka = u8[i + 1];
      if (znacka === 0xFF || znacka === 0x01 || (znacka >= 0xD0 && znacka <= 0xD9)) { i += 2; continue; }
      const delka = (u8[i + 2] << 8) | u8[i + 3];
      const jeRamec = (znacka >= 0xC0 && znacka <= 0xCF)
        && znacka !== 0xC4 && znacka !== 0xC8 && znacka !== 0xCC;
      if (jeRamec) {
        const v = (u8[i + 5] << 8) | u8[i + 6], s = (u8[i + 7] << 8) | u8[i + 8];
        return s && v ? { sirka: s, vyska: v } : null;
      }
      if (delka < 2) return null;
      i += 2 + delka;
    }
  }
  return null;
}

/* Najde tag (<…>), uvnitř kterého leží zadaná pozice. */
function obalTagu(xml, poz) {
  const zac = xml.lastIndexOf('<', poz);
  const kon = xml.indexOf('>', poz);
  return zac < 0 || kon < 0 ? null : { zac, kon: kon + 1, text: xml.slice(zac, kon + 1) };
}
/* Odstraní celý <w:r>…</w:r>, ve kterém tvar leží. Kdybychom smazali jen
 * <w:pict>, zůstal by v dokumentu prázdný run – Word ho sice snese, ale
 * v nabídce by po něm mohla zůstat mezera navíc. */
function odstranRunSTvarem(xml, poz) {
  const zacR = Math.max(xml.lastIndexOf('<w:r>', poz), xml.lastIndexOf('<w:r ', poz));
  const konR = xml.indexOf('</w:r>', poz);
  if (zacR >= 0 && konR > zacR) return xml.slice(0, zacR) + xml.slice(konR + 6);
  const zacP = xml.lastIndexOf('<w:pict', poz), konP = xml.indexOf('</w:pict>', poz);
  if (zacP >= 0 && konP > zacP) return xml.slice(0, zacP) + xml.slice(konP + 9);
  return xml;
}

/* Přepočet velikosti tvaru tak, aby se obrázek vešel do PŮVODNÍHO rámečku
 * a zachoval poměr stran. Rámeček zůstává tím, co uživatel nastavil ve
 * Wordu – měníme jen to, kolik z něj obrázek zabere. */
function upravRozmeryTvaru(tag, rozmery) {
  if (!rozmery) return tag;
  const m = /style="([^"]*)"/.exec(tag);
  if (!m) return tag;
  const styl = m[1];
  const ms = /width:\s*([\d.]+)pt/.exec(styl), mv = /height:\s*([\d.]+)pt/.exec(styl);
  if (!ms || !mv) return tag;
  const ramS = Number(ms[1]), ramV = Number(mv[1]);
  if (!(ramS > 0 && ramV > 0)) return tag;
  const pomer = rozmery.sirka / rozmery.vyska;
  let s = ramS, v = ramS / pomer;
  if (v > ramV) { v = ramV; s = ramV * pomer; }
  const zaokr = x => String(Math.round(x * 100) / 100);
  const novy = styl.replace(/width:\s*[\d.]+pt/, 'width:' + zaokr(s) + 'pt')
                   .replace(/height:\s*[\d.]+pt/, 'height:' + zaokr(v) + 'pt');
  return tag.slice(0, m.index) + 'style="' + novy + '"' + tag.slice(m.index + m[0].length);
}

/* Totéž pro novější způsob vložení obrázku (DrawingML). Rámeček tu není
 * ve stylu, ale v atributech `cx`/`cy` (EMU – 914 400 na palec): `<wp:extent>`
 * je velikost, kterou Word vykreslí, `<a:ext>` uvnitř tvaru totéž. Word
 * obrázek do rámečku SÁM nevepíše — nakreslí ho přesně na zadané rozměry —
 * takže fotka na výšku vložená do rámečku na šířku by se roztáhla. Proto se
 * rozměry dopočítávají stejně jako u VML: obrázek se do původního rámečku
 * vepíše se zachovaným poměrem stran.
 *
 * `poz` ukazuje na alternativní text uvnitř `<wp:docPr>`, hledá se tedy
 * odtud nahoru začátek `<wp:inline>` / `<wp:anchor>` a dolů jeho konec —
 * mimo tenhle rozsah se nesahá, aby se nepřepsal jiný obrázek na stránce. */
function upravRozmeryDrawing(xml, poz, rozmery) {
  if (!rozmery || !(rozmery.sirka > 0 && rozmery.vyska > 0)) return xml;
  const zac = Math.max(xml.lastIndexOf('<wp:inline', poz), xml.lastIndexOf('<wp:anchor', poz));
  if (zac < 0) return xml;
  const konI = xml.indexOf('</wp:inline>', poz), konA = xml.indexOf('</wp:anchor>', poz);
  const kon = Math.min(konI < 0 ? Infinity : konI, konA < 0 ? Infinity : konA);
  if (!isFinite(kon)) return xml;

  const usek = xml.slice(zac, kon);
  const ram = /<wp:extent\b[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(usek);
  if (!ram) return xml;
  const ramS = Number(ram[1]), ramV = Number(ram[2]);
  if (!(ramS > 0 && ramV > 0)) return xml;

  const pomer = rozmery.sirka / rozmery.vyska;
  let s = ramS, v = Math.round(ramS / pomer);
  if (v > ramV) { v = ramV; s = Math.round(ramV * pomer); }
  const nahrad = (t, tag) => t.replace(new RegExp('<' + tag + '\\b[^>]*>', 'g'), m2 =>
    m2.replace(/\bcx="\d+"/, 'cx="' + s + '"').replace(/\bcy="\d+"/, 'cy="' + v + '"'));
  /* `a:ext` je uvnitř tvaru (pic:spPr → a:xfrm) a musí jít s rámečkem –
   * jinak Word vykreslí obrázek v jedné velikosti a ořízne ho podle druhé. */
  return xml.slice(0, zac) + nahrad(nahrad(usek, 'wp:extent'), 'a:ext') + xml.slice(kon);
}

/* Vymění obrázky označené alternativním textem {{KLÍČ}} za obrázky z mapy
 * `obrazky` ({ KLÍČ: 'data:image/png;base64,…' }). Mění položky archivu na
 * místě a vrací počet zásahů (aby volající poznal, že se šablona změnila,
 * i když v ní žádný textový symbol nebyl). */
function docxVlozObrazky(polozky, obrazky) {
  const dekoder = new TextDecoder(), enkoder = new TextEncoder();
  const najdi = n => polozky.find(p => p.nazev === n);
  let zasahu = 0;

  for (const p of polozky) {
    const m = /^word\/((document|header\d*|footer\d*)\.xml)$/.exec(p.nazev);
    if (!m) continue;
    let xml = dekoder.decode(p.data);
    /* DVA ZPŮSOBY, JAK JE OBRÁZEK V DOKUMENTU (12. 8. 2026).
     *
     * Starší Word ukládá plovoucí obrázky jako VML (`<v:shape>` s
     * `<v:imagedata o:title="…">`), novější jako DrawingML (`<w:drawing>`
     * s `<wp:docPr descr="…">` a `<a:blip r:embed="…">`). Alternativní text,
     * kterým se v šabloně označuje místo pro fotku, sedí pokaždé v jiném
     * atributu — a šablona nabídky PROJ je celá v tom novějším způsobu.
     *
     * Hledají se proto obě značky najednou; zbytek postupu (dohledat cíl
     * v .rels, přepsat bajty média, dorovnat rozměry) je společný. */
    if (xml.indexOf('o:title="{{') < 0 && !/(?:descr|title)="\{\{/.test(xml)) continue;
    const relsNazev = 'word/_rels/' + m[1] + '.rels';

    // od konce, aby se pozice dřívějších výskytů nerozházely mazáním
    const pozice = [];
    const re = /(?:o:title|descr|title)="\{\{([A-Z0-9_]+)\}\}"/g;
    let x;
    while ((x = re.exec(xml))) pozice.push({ poz: x.index, klic: x[1], cely: x[0],
                                             vml: x[0].indexOf('o:title=') === 0 });

    for (let i = pozice.length - 1; i >= 0; i--) {
      const { poz, klic, cely } = pozice[i];
      const obr = dataUrlNaBajty(obrazky ? obrazky[klic] : null);
      if (!obr) { xml = odstranRunSTvarem(xml, poz); zasahu++; continue; }

      const tag = obalTagu(xml, poz);
      /* VML nese odkaz na médium přímo v tomtéž tagu (`r:id`), DrawingML ho má
       * až v `<a:blip r:embed="…">` o kus dál — proto se u něj hledá dopředu.
       * Rozsah je omezený, aby se nechytil obrázek z úplně jiného odstavce. */
      const mId = pozice[i].vml
        ? (tag && /r:id="([^"]+)"/.exec(tag.text))
        : /<a:blip[^>]*r:embed="([^"]+)"/.exec(xml.slice(poz, poz + 4000));
      const rels = najdi(relsNazev);
      let relsXml = rels ? dekoder.decode(rels.data) : '';
      /* B273 (audit 20. 11., #909 / #927 SA6): r:id ze šablony se escapuje — „rId7(“
       * dřív shodil generování s podpisem výjimkou neplatného regulárního výrazu. */
      const mRel = mId && new RegExp('<Relationship[^>]*Id="' + mId[1].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '"[^>]*>').exec(relsXml);
      const mCil = mRel && /Target="([^"]+)"/.exec(mRel[0]);
      const cast = mCil && najdi('word/' + mCil[1].replace(/^\/+/, ''));
      /* Šablona, ve které tvar na nic neukazuje (třeba po ruční editaci),
       * nesmí shodit celé generování – nabídka je důležitější než podpis. */
      if (!cast) { xml = odstranRunSTvarem(xml, poz); zasahu++; continue; }

      cast.data = obr.data;
      const puvodniPripona = (/\.([a-z0-9]+)$/i.exec(cast.nazev) || [, ''])[1].toLowerCase();
      if (puvodniPripona !== obr.pripona) {
        const novyNazev = cast.nazev.replace(/\.[a-z0-9]+$/i, '.' + obr.pripona);
        const novyCil = mCil[1].replace(/\.[a-z0-9]+$/i, '.' + obr.pripona);
        cast.nazev = novyNazev;
        relsXml = relsXml.slice(0, mRel.index)
          + mRel[0].replace('Target="' + mCil[1] + '"', 'Target="' + novyCil + '"')
          + relsXml.slice(mRel.index + mRel[0].length);
        rels.data = enkoder.encode(relsXml);
        // typ obsahu pro novou příponu – bez něj Word soubor odmítne otevřít
        const ct = najdi('[Content_Types].xml');
        if (ct) {
          let ctXml = dekoder.decode(ct.data);
          if (!new RegExp('Extension="' + obr.pripona + '"', 'i').test(ctXml)) {
            ctXml = ctXml.replace(/<Types([^>]*)>/,
              '<Types$1><Default Extension="' + obr.pripona + '" ContentType="' + obr.mime + '"/>');
            ct.data = enkoder.encode(ctXml);
          }
        }
      }

      /* Úklid značky (aby v odeslaném souboru nezůstal {{…}}) děláme dřív než
       * velikost: tvar začíná před značkou, takže se jeho pozice tímhle
       * zásahem neposune a nemusíme nic přepočítávat. */
      const prazdna = pozice[i].vml ? 'o:title=""' : cely.replace(/"\{\{[A-Z0-9_]+\}\}"/, '""');
      xml = xml.slice(0, poz) + prazdna + xml.slice(poz + cely.length);
      if (pozice[i].vml) {
        const shp = xml.lastIndexOf('<v:shape', poz);
        if (shp >= 0) {
          const konShp = xml.indexOf('>', shp) + 1;
          const upraveny = upravRozmeryTvaru(xml.slice(shp, konShp), rozmeryObrazku(obr.data));
          xml = xml.slice(0, shp) + upraveny + xml.slice(konShp);
        }
      } else {
        xml = upravRozmeryDrawing(xml, poz, rozmeryObrazku(obr.data));
      }
      zasahu++;
    }
    p.data = enkoder.encode(xml);
  }
  return zasahu;
}

/* OBRANA DO HLOUBKY (B99, 29. 9. 2026): generátor i překlad kopírují zbytek
 * ZIPu (vztahy, settings.xml.rels, vložené objekty) beze změny. Šablona
 * s vnějším attachedTemplate, makry nebo poli INCLUDE… a DDE se proto odmítne
 * i tady — ne tiše vyčistí: zveřejněná šablona má takové prvky odmítnout
 * už server a průvodce (src/sablona_obsah.js). */
function docxObsahZkontroluj(polozky) {
  let so = null;
  if (typeof sablonaObsahVadyZipu === 'function') so = { sablonaObsahVadyZipu, sablonaObsahVadyText: (typeof sablonaObsahVadyText === 'function') ? sablonaObsahVadyText : null };
  else if (typeof require === 'function') { try { so = require('./sablona_obsah.js'); } catch (e) { so = null; } }
  if (!so) return;
  const vady = so.sablonaObsahVadyZipu(polozky);
  if (vady.length) throw new Error(so.sablonaObsahVadyText ? so.sablonaObsahVadyText(vady) : 'Šablona obsahuje nepovolené prvky: ' + vady.join('; '));
}

/* TEČKY MÍSTO NEVYPLNĚNÝCH SYMBOLŮ (C3 #584, rozhodnutí J. V. 11. 11. 2026).
 * Volba `nevyplnene` = seznam symbolů, které builder smlouvy (sod.js,
 * sodNevyplnene) nevyplnil. Výchozí vypnuto — ostatní dokumenty beze změny.
 * Běží jako POSLEDNÍ krok: odstavce z `odstavcePryc`, bloky a rozpisy jsou
 * v té chvíli pryč (podle původních, prázdných hodnot), tečky dostane jen to,
 * co by jinak zůstalo vidět jako {{…}}. Jen uvnitř textu (`w:t`) — alternativní
 * text obrázku ani značky bloků (…_ZAC/_KON) se nemění. Prázdná hodnota ze
 * seznamu se v hlavním průchodu nedosadí (zůstane symbol) a tady dostane
 * tečky. `nevyplneneVDokumentu` (pole) — kam zapsat symboly, které tečky
 * opravdu dostaly. */
const DOCX_TECKY = '\u2026\u2026';
function docxTeckySada(volby) {
  const n = volby && Array.isArray(volby.nevyplnene) ? volby.nevyplnene.filter(k => k && !/_(?:ZAC|KON)$/.test(k)) : [];
  return n.length ? new Set(n) : null;
}
function docxBezPrazdnych(ph, sada) {
  const o = Object.assign({}, ph || {});
  sada.forEach(k => { if (o[k] != null && String(o[k]).trim() === '') delete o[k]; });
  return o;
}
/* PODBARVENÍ VE SMLOUVĚ: ŽLUTÉ JSOU PRÁVĚ TEČKY (SL, rozhodnutí J. V. 16. 11.
 * 2026; revize poradce 18. 11. L1, L2). Šablony smluv podbarvují žlutě
 * symboly — SoD realizace v6 každý zvlášť, SoD projekce v4 a plná moc celé
 * běhy, část symbolů a i pevný text („Objednatel:", „zmocnitel"). Do v18.11
 * generátor podbarvení nechával: žlutě svítily i vyplněné údaje. Teď u
 * dokumentů s tečkami (volba `nevyplnene`, i prázdná — L1: nic nechybí →
 * žádná žlutá) projde dokument PO dosazení hodnot (symboly, které zůstaly, jsou
 * právě nevyplněná místa ze sady teček) a:
 *   – běh bez nevyplněného symbolu podbarvení ztratí (vyplněné údaje, rozpisy,
 *     pevný text),
 *   – běh s nevyplněným symbolem a jedním <w:t> se rozdělí: symbol (pak „……")
 *     dostane vlastní žlutý běh, okolní text a další symboly bez podbarvení
 *     (L2 — běh s vyplněným i nevyplněným symbolem),
 *   – symbol rozdělený mezi běhy: všechny jeho běhy žluté.
 * Podbarvení teček je vždy `<w:highlight w:val="yellow"/>` na místě podle
 * schématu w:rPr, ať ho šablona u symbolu měla, nebo ne. Nabídky (bez volby
 * `nevyplnene`) beze změny. */
const DOCX_BEH_RE = /<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g;
const DOCX_ZLUTA = '<w:highlight w:val="yellow"/>';
/* Prvky w:rPr, které ve schématu stojí ZA w:highlight — i rozšíření jiných
 * jmenných prostorů (w14:*, w15:*…), ta jsou vždy na konci (M3). */
const DOCX_RPR_ZA_HIGHLIGHT = /<w:(?:u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|eastAsianLayout|specVanish|oMath|rPrChange)\b|<(?!w:)[A-Za-z][A-Za-z0-9]*:/;
function docxRPrZluta(rPr, zluta) {
  let v = (rPr || '').replace(/<w:rPr\/>/, '').replace(/^\s*<w:rPr>([\s\S]*?)<\/w:rPr>\s*$/, '$1').replace(/<w:highlight\b[^>]*\/>/g, '');
  if (zluta) { const z = v.search(DOCX_RPR_ZA_HIGHLIGHT); v = z >= 0 ? v.slice(0, z) + DOCX_ZLUTA + v.slice(z) : v + DOCX_ZLUTA; }
  return v ? '<w:rPr>' + v + '</w:rPr>' : '';
}
/* ROZDĚLENÍ BĚHU PO SYMBOLECH (M1, dorevize poradce 18. 11.). Běh, jehož
 * obsah tvoří jen texty <w:t> a prázdné prvky (tabulátor, zalomení…), se
 * rozloží na běhy: každý celý symbol {{X}} vlastní běh (vlastnosti
 * `rPrSym(X)`), pevný text a každý prázdný prvek běh s vlastnostmi `rPrText`;
 * pořadí obsahu zůstane. Symbol rozdělený mezi <w:t> nebo běhy, nebo jiný
 * obsah (obrázek, pole, vnořené prvky) → null (nedělí se). Používá ho
 * generátor (žluté tečky) i nástroj šablony SoD realizace v6. */
const DOCX_BEH_PRAZDNE = /^<w:(?:tab|br|cr|noBreakHyphen|softHyphen|lastRenderedPageBreak)(?:\s[^>]*)?\/>$/;
function docxBehRozdel(beh, rPrText, rPrSym) {
  const ot = beh.match(/^<w:r(?:\s[^>]*)?>/)[0];
  const zb = beh.slice(ot.length, -'</w:r>'.length);
  const rm = zb.match(/^\s*(?:<w:rPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/);
  let zbytek = zb.slice(rm ? rm[0].length : 0);
  const casti = [];
  const re = /^\s*(<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:t\/>|<w:[A-Za-z]+(?:\s[^>]*)?\/>)/;
  while (zbytek.trim()) {
    const m = zbytek.match(re);
    if (!m) return null;
    zbytek = zbytek.slice(m[0].length);
    if (m[2] !== undefined) {
      const t = m[2];
      const kusy = t.split(/(\{\{[A-Z0-9_]+\}\})/);
      if (kusy.some((k, i) => i % 2 === 0 && /\{\{|\}\}/.test(k))) return null;   // kus symbolu
      kusy.forEach((k, i) => { if (k !== '') casti.push(i % 2 ? { sym: k.slice(2, -2), xml: '<w:t xml:space="preserve">' + k + '</w:t>' } : { xml: '<w:t xml:space="preserve">' + k + '</w:t>' }); });
    } else if (/^<w:t\/>$/.test(m[1])) continue;
    else if (DOCX_BEH_PRAZDNE.test(m[1])) casti.push({ xml: m[1] });
    else return null;
  }
  return casti.map(c => ot + (c.sym ? rPrSym(c.sym) : rPrText) + c.xml + '</w:r>').join('');
}
function docxPodbarveniTecek(xml, sada) {
  const nevypl = [];
  if (sada && sada.size) xml.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cely, vnitrek, pos) => {
    if (sada.has(vnitrek.replace(/<[^>]+>/g, '')) && docxUvnitrTextu(xml, pos)) nevypl.push([pos, pos + cely.length]);
    return cely;
  });
  return xml.replace(DOCX_BEH_RE, (beh, pos) => {
    const kon = pos + beh.length;
    const tu = nevypl.filter(u => u[0] < kon && u[1] > pos);
    const ot = beh.match(/^<w:r(?:\s[^>]*)?>/)[0];
    const zb = beh.slice(ot.length, -'</w:r>'.length);
    const rm = zb.match(/^\s*(?:<w:rPr\/>|<w:rPr>[\s\S]*?<\/w:rPr>)/);
    const rPr = rm ? rm[0] : '', zbytek = zb.slice(rPr.length);
    if (!tu.length) return /<w:highlight\b/.test(rPr) ? ot + docxRPrZluta(rPr, false) + zbytek + '</w:r>' : beh;
    const roz = tu.some(u => u[0] < pos || u[1] > kon) ? null
      : docxBehRozdel(beh, docxRPrZluta(rPr, false), k => docxRPrZluta(rPr, sada.has(k)));
    return roz || (ot + docxRPrZluta(rPr, true) + zbytek + '</w:r>');   // symbol přes víc běhů / jiný obsah: běh žlutý celý
  });
}
function docxTecky(xml, sada, zapis) {
  return xml.replace(/\{(?:<[^>]+>)*\{((?:<[^>]+>|[A-Z0-9_])+)\}(?:<[^>]+>)*\}/g, (cely, vnitrek, pos) => {
    const klic = vnitrek.replace(/<[^>]+>/g, '');
    if (!sada.has(klic) || !docxUvnitrTextu(xml, pos)) return cely;
    if (Array.isArray(zapis) && zapis.indexOf(klic) < 0) zapis.push(klic);
    /* značky běhů uvnitř rozděleného symbolu zůstanou (vyvážené XML) */
    return DOCX_TECKY + (cely.match(/<[^>]+>/g) || []).join('');
  });
}

/* ---------- hlavní funkce: vyplní šablonu a vrátí Blob .docx ---------- */
async function docxVyplnSablonu(arrayBuffer, placeholders, priplatky, obrazky, volby) {
  const polozky = await zipPrecti(new Uint8Array(arrayBuffer));
  docxObsahZkontroluj(polozky);                                      // B99
  const dekoder = new TextDecoder(), enkoder = new TextEncoder();
  /* Obrázky nejdřív: pracují s alternativním textem {{…}}, který by textová
   * náhrada mohla považovat za neznámý symbol a nechat v dokumentu. */
  const obrazku = docxVlozObrazky(polozky, obrazky || {});
  let nahrad = 0;
  for (const p of polozky) {
    if (/^word\/(document|header\d*|footer\d*)\.xml$/.test(p.nazev)) {
      const pred = dekoder.decode(p.data);
      let po = pred;
      if (p.nazev === 'word/document.xml') {
        po = docxSmyckaSachet(po, volby && volby.sachty);   // VS-E4: šablona CN v17 (bez značek beze změny)
        po = expandujPriplatky(po, priplatky);
        po = docxRadkyNavic(po, volby && volby.radkyNavic);   // řádky bez symbolu v šabloně (obchodník 15. 10. 2026)
        po = odstranPrazdneTsRadky(po, placeholders);   // prázdné/„-“ řádky TS pryč
        po = docxPopisOck(po, volby && volby.popisOck);   // #902 PZ1: Popis záměru OCK z pole (odstavce, modré věty)
      }
      if (p.nazev === 'word/document.xml' && volby && volby.studieBezZamereni) po = docxStudieBezZamereni(po);   // #569: studie bez zaměření
      if (p.nazev === 'word/document.xml' && volby && volby.dpzBezZamereni) po = docxDpzBezZamereni(po);   // #573: DPZ bez zaměření
      po = odstranOdstavceSeSymboly(po, volby && volby.odstavcePryc);   // věty, které do dokumentu nepatří (K18-N101)
      po = odstranPrazdneBloky(po, placeholders, volby && volby.blokyPryc);   // prázdné kapitoly (P8A) a nenabízené činnosti SoD PROJ (#380)
      po = rozvinRadkyZaRadek(po, placeholders);        // věty o dílčích dokladech OCK: řádek tabulky za větu (etapa A)
      po = rozvinOdstavceZaRadek(po, placeholders);     // seznam plateb: odstavec za platbu (etapa B)
      po = docxRozpisOdstavce(po, placeholders);       // rozpis ceny díla SoD: bez číslování, vlevo, odstavec na řádek (SF #556)
      const tecky = docxTeckySada(volby);
      po = nahradPlaceholdery(po, tecky ? docxBezPrazdnych(placeholders, tecky) : placeholders);
      /* SL (L1, L2): v dokumentu s tečkami je žluté PRÁVĚ nevyplněné místo — i když nic nechybí */
      if (volby && Array.isArray(volby.nevyplnene)) po = docxPodbarveniTecek(po, tecky);
      if (tecky) po = docxTecky(po, tecky, volby.nevyplneneVDokumentu);   // C3 #584: nevyplněná místa smlouvy → „……" (až po všech mazáních)
      if (volby && volby.odstavceTextPryc) po = odstranOdstavceSTextem(po, volby.odstavceTextPryc);   // PD2 #771 V1, V2: popisek bez hodnoty
      if (volby && volby.odstavceTextNahrad) po = nahradOdstavceSTextem(po, volby.odstavceTextNahrad);   // RYCHLÁ #863: popisek fotky místo nadpisu
      if (po !== pred) nahrad++;
      p.data = enkoder.encode(po);
    }
  }
  if (!nahrad && !obrazku) throw new Error('V šabloně nebyly nalezeny žádné symboly {{...}} – je to správný soubor šablony?');
  docxVlastnostiAutor(polozky);                                      // #754: autor ve Vlastnostech souboru = firma
  return zipZapis(polozky);
}
/* VLASTNOSTI DOKUMENTU (#754, G1, J. V. 25. 11. 2026). docProps/core.xml
 * šablony nese autora a kdo naposledy uložil (dc:creator, cp:lastModifiedBy)
 * — jméno zaměstnance, který šablonu upravoval. Šlo beze změny do každé
 * nabídky u zákazníka. Generátor obě hodnoty přepíše na firmu; prvek, který
 * šablona nemá, nepřidává. Text dokumentu se nemění.
 * #794 (J. V. 25. 11. 2026, revize G1 N1): Company (docProps/app.xml
 * a vlastní vlastnost „Company“ v docProps/custom.xml) = firma, název
 * dokumentu (dc:title) prázdný — šablony nesly „Notebook“, „MHMP“ a názvy
 * po původních dokumentech. */
const DOCX_AUTOR_FIRMA = 'ENGINEERS CZ s.r.o.';
/* Obsah prvků s místním jménem z `jmena` (libovolný prefix) → `hodnota`
 * (už escapovaná); prázdný prvek <x/> dostane hodnotu, je-li neprázdná. */
/* UK F3 (revize Fable G1, 26. 11. 2026): atribut v uvozovkách smí nést „>“
 * a obsah prvku CDATA s „</…>“ — obojí se přeskočí celé. Vnořený prvek
 * téhož jména regulární výraz správně neuzavře; to chytí kontrola struktury
 * v docxVlastnostiAutor (část pak zůstane původní). */
function docxPrvkyNahrad(xml, jmena, hodnota) {
  const re = new RegExp('<((?:[^\\s<>\\/=:]+:)?(' + jmena + '))((?:\\s(?:[^>"\']|"[^"]*"|\'[^\']*\')*?)?)'
    + '(?:\\/>|>(?:<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|<!--[\\s\\S]*?-->|[\\s\\S])*?<\\/\\1\\s*>)', 'g');
  return String(xml).replace(re, (cely, jmeno, _mistni, attr) => (!hodnota && /\/>$/.test(cely)) ? cely
    : '<' + jmeno + attr.replace(/\s+$/, '') + '>' + hodnota + '</' + jmeno + '>');
}
function docxVlastnostiAutorXml(xml, autor) {
  const firma = xmlEsc(autor == null ? DOCX_AUTOR_FIRMA : autor);
  return docxPrvkyNahrad(docxPrvkyNahrad(xml, 'creator|lastModifiedBy', firma), 'title', '');
}
/* #794: docProps/app.xml — Company. */
/* UK F4 (revize Fable G1): i Manager (vedoucí ze šablony) → prázdný. */
function docxVlastnostiAppXml(xml, firma) {
  return docxPrvkyNahrad(docxPrvkyNahrad(xml, 'Company', xmlEsc(firma == null ? DOCX_AUTOR_FIRMA : firma)), 'Manager', '');
}
/* #794: docProps/custom.xml — vlastnost name="Company" (bez ohledu na velikost
 * písmen); hodnota jako text (vt:lpwstr s prefixem, který část používá). */
function docxVlastnostiCustomXml(xml, firma) {
  const hodnota = xmlEsc(firma == null ? DOCX_AUTOR_FIRMA : firma);
  return String(xml).replace(/<((?:[^\s<>\/=:]+:)?property)(\s[^>]*?)(\/>|>([\s\S]*?)<\/\1\s*>)/g, (cely, jmeno, attr, _k, obsah) => {
    const m = /\sname\s*=\s*("([^"]*)"|'([^']*)')/.exec(attr);
    const nazev = m ? (m[2] != null ? m[2] : m[3]) : '';
    if (nazev.trim().toLowerCase() !== 'company') return cely;
    const vt = /<([^\s<>\/=:]+):[A-Za-z0-9]+\b/.exec(obsah || '');
    const pref = vt ? vt[1] : 'vt';
    return '<' + jmeno + attr.replace(/\s+$/, '') + '><' + pref + ':lpwstr>' + hodnota + '</' + pref + ':lpwstr></' + jmeno + '>';
  });
}
/* Revize koordinace S1 (25. 11. 2026): šablona CN v18 nese vedle
 * docProps/core.xml ještě docProps/core0.xml (druhý vztah core-properties
 * v _rels/.rels, druhý záznam v [Content_Types].xml) se jmény osob. Přepisuje
 * se proto KAŽDÁ část vlastností: typ obsahu v [Content_Types].xml (Override
 * PartName), cíl vztahu v _rels/.rels a výchozí jméno části. Vrací
 * Map(jméno části malými → 'core' | 'app' | 'custom'). */
const DOCX_VLASTNOSTI_DRUHY = [
  { druh: 'core', vychozi: 'docprops/core.xml',
    typ: /^application\/vnd\.openxmlformats-package\.core-properties\+xml$/i, vztah: /\/metadata\/core-properties$/i },
  { druh: 'app', vychozi: 'docprops/app.xml',
    typ: /^application\/vnd\.openxmlformats-officedocument\.extended-properties\+xml$/i, vztah: /\/relationships\/extended-properties$/i },
  { druh: 'custom', vychozi: 'docprops/custom.xml',
    typ: /^application\/vnd\.openxmlformats-officedocument\.custom-properties\+xml$/i, vztah: /\/relationships\/custom-properties$/i },
];
function docxCastiVlastnosti(polozky) {
  const dek = new TextDecoder();
  const casti = new Map(DOCX_VLASTNOSTI_DRUHY.map(d => [d.vychozi, d.druh]));
  const norm = c => String(c).trim().replace(/^\/+/, '').toLowerCase();
  const atr = (znacka, jm) => { const m = new RegExp('\\s' + jm + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')').exec(znacka); return m ? (m[2] != null ? m[2] : m[3]) : null; };
  for (const p of polozky) {
    const n = p.nazev.toLowerCase();
    if (n !== '[content_types].xml' && n !== '_rels/.rels') continue;
    const xml = dek.decode(p.data);
    if (n === '[content_types].xml') {
      (xml.match(/<(?:[^\s<>\/=:]+:)?Override\b[^>]*>/g) || []).forEach(z => {
        const typ = atr(z, 'ContentType'), cast = atr(z, 'PartName');
        const d = typ && cast && DOCX_VLASTNOSTI_DRUHY.find(x => x.typ.test(typ.trim()));
        if (d) casti.set(norm(cast), d.druh);
      });
    } else {
      (xml.match(/<(?:[^\s<>\/=:]+:)?Relationship\b[^>]*>/g) || []).forEach(z => {
        const typ = atr(z, 'Type'), cil = atr(z, 'Target');
        const d = typ && cil && !/^[a-z][a-z0-9+.-]*:/i.test(cil.trim()) && DOCX_VLASTNOSTI_DRUHY.find(x => x.vztah.test(typ.trim()));
        if (d) casti.set(norm(cil), d.druh);
      });
    }
  }
  return casti;
}
/* UK F4 (revize Fable G1, 26. 11. 2026): komentáře a sledované změny ze
 * šablony nesou jméno a iniciály toho, kdo je psal (w:author, w:initials
 * u w:comment, w:ins, w:del, w:rPrChange…; w15:author a přihlášení
 * w15:userId v word/people.xml). Hodnoty atributů → firma; jen uvnitř
 * značek, text dokumentu se nemění. Část bez těch atributů zůstane, jak je. */
const DOCX_AUTOR_ATRIBUTY = /(\s(?:w:author|w:initials|w15:author|w15:userId)\s*=\s*)("[^"]*"|'[^']*')/g;
function docxAutorRevizi(xml, autor) {
  const s = String(xml);
  if (!/\s(?:w:author|w:initials|w15:author|w15:userId)\s*=/.test(s)) return s;
  const firma = xmlEsc(autor == null ? DOCX_AUTOR_FIRMA : autor);
  return s.replace(/<[A-Za-z_][^<>"']*(?:(?:"[^"]*"|'[^']*')[^<>"']*)*>/g, z => z.replace(DOCX_AUTOR_ATRIBUTY,
    (_c, pred, hod) => pred + hod.charAt(0) + firma + hod.charAt(0)));
}
function docxVlastnostiAutor(polozky, autor) {
  const dek = new TextDecoder(), enk = new TextEncoder();
  const casti = docxCastiVlastnosti(polozky);
  const uprav = { core: docxVlastnostiAutorXml, app: docxVlastnostiAppXml, custom: docxVlastnostiCustomXml };
  for (const p of polozky) {
    const druh = casti.get(p.nazev.toLowerCase());
    const fn = druh ? uprav[druh] : (/^word\/.+\.xml$/i.test(p.nazev) ? docxAutorRevizi : null);
    if (!fn) continue;
    const pred = dek.decode(p.data);
    const po = fn(pred, autor);
    /* UK F3: náhrada nesmí rozbít strukturu části — při vadě zůstane původní. */
    if (po !== pred && !xmlStrukturaVada(po)) p.data = enk.encode(po);
  }
}

/* ============================================================
 * GENEROVÁNÍ .docx OD NULY (bez šablony) – pro krycí list apod.
 * Sestaví minimální validní .docx z nadpisu a sekcí (label → hodnota).
 * Word i Google Docs takový soubor otevřou. Sdílí ZIP zápis (zipZapis).
 * ============================================================ */
function docxEsc(s) {
  return String(s == null ? '' : s).replace(XML_RIDICI, '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
/* odstavec; o = {b:bold, sz:half-points, color:'RRGGBB', fill:'RRGGBB', after:twips} */
function docxPar(text, o) {
  o = o || {};
  const rpr = (o.b ? '<w:b/>' : '') + (o.color ? `<w:color w:val="${o.color}"/>` : '')
    + (o.sz ? `<w:sz w:val="${o.sz}"/><w:szCs w:val="${o.sz}"/>` : '');
  const ppr = `<w:pPr>${o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : ''}`
    + `<w:spacing w:after="${o.after != null ? o.after : 40}" w:line="240" w:lineRule="auto"/>`
    + (rpr ? `<w:rPr>${rpr}</w:rPr>` : '') + '</w:pPr>';
  /* Víceřádková hodnota se zalomí i v dokumentu od nuly (P14 / K16-N81). */
  const radky = String(text == null ? '' : text).replace(/\r/g, '').split('\n').map(docxEsc).join(DOCX_ZALOMENI);
  return `<w:p>${ppr}<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${radky}</w:t></w:r></w:p>`;
}
function docxCell(inner, w, o) {
  o = o || {};
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>`
    + (o.span ? `<w:gridSpan w:val="${o.span}"/>` : '')
    + (o.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${o.fill}"/>` : '')
    + '<w:tcMar><w:top w:w="40" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/>'
    + '<w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar>'
    + '</w:tcPr>' + inner + '</w:tc>';
}
/* Sestaví tělo dokumentu: nadpis + sekce s dvousloupcovou tabulkou (popis → hodnota). */
function docxTeloZeSekci(nadpis, sekce) {
  const W1 = 3400, W2 = 5600, WFULL = W1 + W2;
  let body = docxPar(nadpis, { b: true, sz: 32, after: 160 });
  (sekce || []).forEach(s => {
    /* Sekce se sloupci (hodiny z kalkulace v krycím listu BO, 14. 10. 2026):
     * záhlaví sloupců a řádky [popis, …hodnoty]; šířka hodnot se dělí rovným dílem.
     * Od 15. 10. má tabulka hodin jen jeden sloupec hodnot (OCK nebo PROJ) —
     * záhlaví se vypíše i tak, proto stačí dva sloupce. */
    if (Array.isArray(s.sloupce) && s.sloupce.length >= 2) {
      const n = s.sloupce.length - 1, WV = Math.floor(W2 / n), WT = W1 + WV * n;
      const bunky = (r, opt) => `<w:tr>${docxCell(docxPar(r[0], { b: true, sz: 18, after: 0 }), W1, { fill: 'EEF2F8' })}`
        + r.slice(1, n + 1).map(v => docxCell(docxPar(v == null ? '' : v, Object.assign({ sz: 18, after: 0 }, opt || {})), WV)).join('') + '</w:tr>';
      body += `<w:tbl><w:tblPr><w:tblW w:w="${WT}" w:type="dxa"/>`
        + '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="C7D0DB"/><w:left w:val="single" w:sz="4" w:color="C7D0DB"/>'
        + '<w:bottom w:val="single" w:sz="4" w:color="C7D0DB"/><w:right w:val="single" w:sz="4" w:color="C7D0DB"/>'
        + '<w:insideH w:val="single" w:sz="4" w:color="C7D0DB"/><w:insideV w:val="single" w:sz="4" w:color="C7D0DB"/></w:tblBorders>'
        + `</w:tblPr><w:tblGrid><w:gridCol w:w="${W1}"/>` + Array(n).fill(`<w:gridCol w:w="${WV}"/>`).join('') + '</w:tblGrid>'
        + `<w:tr>${docxCell(docxPar(s.sekce, { b: true, sz: 20, color: 'FFFFFF', after: 0 }), WT, { span: n + 1, fill: '2B3850' })}</w:tr>`
        + bunky(s.sloupce, { b: true })
        + (s.radky || []).map(r => bunky(r)).join('') + '</w:tbl>' + docxPar('', { after: 80 });
      return;
    }
    const hlava = `<w:tr>${docxCell(docxPar(s.sekce, { b: true, sz: 20, color: 'FFFFFF', after: 0 }), WFULL, { span: 2, fill: '2B3850' })}</w:tr>`;
    /* Sekce s volným textem místo řádků (`{ sekce, text }`, krycí list IK
     * 4. 11. 2026): jeden odstavec přes celou šířku, zalomení řádků zůstane. */
    if (typeof s.text === 'string') {
      body += `<w:tbl><w:tblPr><w:tblW w:w="${WFULL}" w:type="dxa"/>`
        + '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="C7D0DB"/><w:left w:val="single" w:sz="4" w:color="C7D0DB"/>'
        + '<w:bottom w:val="single" w:sz="4" w:color="C7D0DB"/><w:right w:val="single" w:sz="4" w:color="C7D0DB"/>'
        + '<w:insideH w:val="single" w:sz="4" w:color="C7D0DB"/><w:insideV w:val="single" w:sz="4" w:color="C7D0DB"/></w:tblBorders>'
        + `</w:tblPr><w:tblGrid><w:gridCol w:w="${W1}"/><w:gridCol w:w="${W2}"/></w:tblGrid>`
        + hlava + `<w:tr>${docxCell(docxPar(s.text, { sz: 18, after: 0 }), WFULL, { span: 2 })}</w:tr>`
        + '</w:tbl>' + docxPar('', { after: 80 });
      return;
    }
    const radky = (s.radky || []).map(([l, v]) =>
      `<w:tr>${docxCell(docxPar(l, { b: true, sz: 18, after: 0 }), W1, { fill: 'EEF2F8' })}`
      + `${docxCell(docxPar(v, { sz: 18, after: 0 }), W2)}</w:tr>`).join('');
    body += `<w:tbl><w:tblPr><w:tblW w:w="${WFULL}" w:type="dxa"/>`
      + '<w:tblBorders><w:top w:val="single" w:sz="4" w:color="C7D0DB"/><w:left w:val="single" w:sz="4" w:color="C7D0DB"/>'
      + '<w:bottom w:val="single" w:sz="4" w:color="C7D0DB"/><w:right w:val="single" w:sz="4" w:color="C7D0DB"/>'
      + '<w:insideH w:val="single" w:sz="4" w:color="C7D0DB"/><w:insideV w:val="single" w:sz="4" w:color="C7D0DB"/></w:tblBorders>'
      + `</w:tblPr><w:tblGrid><w:gridCol w:w="${W1}"/><w:gridCol w:w="${W2}"/></w:tblGrid>`
      + hlava + radky + '</w:tbl>' + docxPar('', { after: 80 });
  });
  return body;
}
/* Zabalí tělo do minimálního .docx a vrátí Blob. */
function docxSestavBlob(bodyXml) {
  const enc = new TextEncoder();
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '</Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '</Relationships>';
  const doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
    + bodyXml
    + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'
    + '</w:body></w:document>';
  return zipZapis([
    { nazev: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { nazev: '_rels/.rels', data: enc.encode(rels) },
    { nazev: 'word/document.xml', data: enc.encode(doc) },
  ]);
}
/* Vysokoúrovňové: nadpis + sekce → Blob .docx */
function docxDokumentBlob(nadpis, sekce) { return docxSestavBlob(docxTeloZeSekci(nadpis, sekce)); }

/* ============================================================
 * JAZYKOVÉ MUTACE ŠABLONY (N1) – z české .docx šablony vyrobí EN/DE/FR
 * Pevný (napsaný) text šablony se přeloží slovníkem z preklad.js,
 * zástupné symboly {{...}} zůstávají netknuté – vyplní se až při
 * generování dokumentu (docxVyplnSablonu) hodnotami v témže jazyce.
 *
 * Jednotkou překladu je ODSTAVEC, ne jednotlivý <w:t>: Word běžně
 * rozseká i krátkou větu do několika runů (kontrola pravopisu, revize),
 * takže po jednotlivých runech by se ve slovníku nic nenašlo. Text
 * celého odstavce se proto spojí, přeloží a vloží zpět do prvního runu;
 * ostatní runy odstavce se vyprázdní (formát prvního runu se zachová).
 * ============================================================ */
function xmlUnesc(s) {
  return String(s == null ? '' : s).replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#\d+;/g, m =>
      String.fromCharCode(+m.slice(2, -1))).replace(/&amp;/g, '&');
}
/* spány odstavců <w:p …> … </w:p> (samostatné <w:p/> se ignorují) */
function odstavcoveSpany(xml) {
  const ev = [];
  let m;
  const reO = /<w:p(?:\s[^>]*[^/])?>/g, reC = /<\/w:p>/g;
  while ((m = reO.exec(xml))) ev.push([m.index, 1]);
  while ((m = reC.exec(xml))) ev.push([m.index, -1]);
  ev.sort((a, b) => a[0] - b[0]);
  const zas = [], spany = [];
  for (const [idx, typ] of ev) {
    if (typ === 1) zas.push(idx);
    else { const z = zas.pop(); if (z != null) spany.push({ zac: z, kon: idx + 6 }); } // '</w:p>'.length === 6
  }
  return spany.sort((a, b) => a.zac - b.zac);
}
/* text odstavce ze spojených runů (bez XML entit) */
function odstavecText(odst) {
  const casti = odst.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g) || [];
  return casti.map(t => xmlUnesc(t.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, ''))).join('');
}
/* PŘEKLAD PO ÚSECÍCH MEZI SYMBOLY (P3 / K14-N63, K16-N84, 25. 9. 2026).
 *
 * Odstavec se symbolem {{…}}, který slovník nezná celý („Číslo nabídky:
 * {{CISLO_NABIDKY}}", „{{CENA_S_DPH}} včetně DPH"), zůstával v cizojazyčné
 * šabloně česky, i když slovník znal každý jeho kus. A v šablonách dělí text
 * a symbol TABULÁTORY a ZALOMENÍ (`<w:tab/>`, `<w:br/>`) — překlad celého
 * odstavce do prvního `<w:t>` by text přestěhoval přes ně a rozbil rozvržení.
 *
 * Proto se odstavec rozloží na ÚSEKY mezi symboly a oddělovači, přeloží se
 * jejich jádra (bez okrajových mezer a znamének) a každé jádro se vrátí do
 * běhu, kde začínalo. Symboly, tabulátory, zalomení i formátování běhů zůstávají
 * na místě. Všechno, nebo nic: když některý úsek slovník nezná, zůstane česky
 * celý odstavec (půlka věty v cizím jazyce je horší) a vypíše se.
 * Dvojtečka a tečka na konci se srovnají podle originálu (francouzsky „ :").
 * Vrací { ok, xml } nebo { ok: true, prazdne: true } (není co překládat —
 * jen symboly, čísla a znaménka). */
const DOCX_ODDELOVAC_RE = /<w:(?:tab|br|cr)(?:\s[^>]*)?\/>/;
function docxMaOddelovace(odst) {
  const zac = odst.search(/<w:t(?:\s[^>]*)?>/), kon = odst.lastIndexOf('</w:t>');
  return zac >= 0 && kon > zac && DOCX_ODDELOVAC_RE.test(odst.slice(zac, kon));
}
/* „)" hned za jádrem, nebo až za symboly {{…}} (mezery smí, oddělovač \u0001 ne). */
const DOCX_ZAVORKA_ZA_RE = /^[^\S\u0001]*(?:\{\{[^{}]*\}\}[^\S\u0001]*)*\)/;
function docxPrelozUseky(odst, lang, prelozit) {
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:(?:tab|br|cr)(?:\s[^>]*)?\/>/g;
  const uzly = [];                 // prvky textu: { zac, kon, pozice v T, text }
  let T = '', m;                   // spojený text; oddělovač = \u0001
  while ((m = re.exec(odst))) {
    if (m[1] !== undefined) {                              // <w:t>…</w:t>
      const text = xmlUnesc(m[1]);
      uzly.push({ zac: m.index, kon: m.index + m[0].length, t: T.length, text });
      T += text;
    } else if (T.length) T += '\u0001';
  }
  const hranice = [];
  const reSym = /\{\{[^{}]*\}\}/g;
  while ((m = reSym.exec(T))) hranice.push([m.index, m.index + m[0].length]);
  const useky = [];
  const rozdel = (a, b) => {
    let s = a;
    for (let k = a; k <= b; k++) if (k === b || T[k] === '\u0001') { if (k > s) useky.push([s, k]); s = k + 1; }
  };
  let a = 0;
  hranice.forEach(([s, e]) => { rozdel(a, s); a = e; });
  rozdel(a, T.length);
  const upravy = [];
  for (const [s, e] of useky) {
    const u = T.slice(s, e);
    if (!/\p{L}/u.test(u)) continue;
    const pred = u.match(/^[^\p{L}\p{N}]*/u)[0];
    const za = u.slice(pred.length).match(/[^\p{L}\p{N}:.!?*]*$/u)[0];
    const jadro = u.slice(pred.length, u.length - za.length);
    if (!jadro) continue;
    let st = prelozit(jadro, lang);
    /* ZÁVORKA PŘED SYMBOLEM (O13, přeneseno z nástroje šablon — S10):
     * „CENA ZA … (DPZ){{PROJ_DPZ_HVEZDICKA_ZNACKA}}:" — „)" spadne do `za`
     * a slovník „… (DPZ" nezná. Jádro s jednou neuzavřenou „(", za nímž
     * v dokumentu „)" opravdu stojí, se zkusí i se „)" a z překladu se
     * koncová „)" vezme (v dokumentu zůstává za přeloženým jádrem).
     * ZÁVORKA AŽ ZA SYMBOLEM (#485, D5 22. 10. 2026): „Splatnost faktur
     * (dní{{X}})" — „)" stojí za symbolem (symboly mezi jádrem a „)" se
     * přeskočí, tabulátor ani zalomení ne). Do D5 to uměl jen obal nástroje
     * šablon (trStavSeZavorkou); teď aplikace sama a obal zanikl. */
    if ((!st || !st.prelozeno) && DOCX_ZAVORKA_ZA_RE.test(T.slice(s + pred.length + jadro.length))
        && (jadro.match(/\(/g) || []).length === (jadro.match(/\)/g) || []).length + 1) {
      const z = prelozit(jadro + ')', lang);
      if (z && z.prelozeno && z.zdroj !== 'neutrální' && /\)\s*$/.test(z.text))
        st = Object.assign({}, z, { text: String(z.text).replace(/\)\s*$/, '') });
    }
    if (st && st.zdroj === 'neutrální') continue;
    if (!st || !st.prelozeno) return { ok: false };
    let pr = String(st.text);
    const dvojtecka = /:\s*$/.test(jadro), maDvojtecku = /\s?:\s*$/.test(pr);
    if (dvojtecka && !maDvojtecku) pr = pr.replace(/\s+$/, '') + (lang === 'fr' ? ' :' : ':');
    else if (!dvojtecka && maDvojtecku) pr = pr.replace(/\s?:\s*$/, '');
    if (/\.\s*$/.test(jadro) && !/[.!?…]\s*$/.test(pr)) pr += '.';
    upravy.push({ s: s + pred.length, e: e - za.length, text: pr });
  }
  if (!upravy.length) return { ok: true, prazdne: true };
  let novy = odst;
  for (let i = uzly.length - 1; i >= 0; i--) {             // odzadu, ať sedí pozice
    const n = uzly[i];
    let t = '';
    for (let k = 0; k < n.text.length; k++) {
      const p = n.t + k;
      const up = upravy.find(x => p >= x.s && p < x.e);
      if (up) { if (p === up.s) t += up.text; continue; }
      t += n.text[k];
    }
    if (t === n.text) continue;
    novy = novy.slice(0, n.zac) + '<w:t xml:space="preserve">' + xmlEsc(t) + '</w:t>' + novy.slice(n.kon);
  }
  return { ok: true, xml: novy };
}
/* přeloží pevný text v jednom XML dílu dokumentu */
function docxPrelozXml(xml, lang, stat) {
  const prelozit = typeof trStav === 'function' ? trStav : null;
  if (!prelozit) throw new Error('Slovník překladů (preklad.js) není k dispozici.');
  const spany = odstavcoveSpany(xml).filter(sp => {
    const vnitrek = xml.slice(sp.zac, sp.kon).replace(/^<w:p(?:\s[^>]*)?>/, '');
    return !/<w:p(?:\s[^>]*[^/])?>/.test(vnitrek);          // jen nejvnitřnější odstavce
  });
  for (let i = spany.length - 1; i >= 0; i--) {             // odzadu, ať sedí offsety
    const sp = spany[i], cely = xml.slice(sp.zac, sp.kon);
    const text = odstavecText(cely);
    if (!text.trim()) continue;
    if (!text.replace(DOCX_SMYCKA_TEXT_RE, '').trim()) continue;   // VS-E4: značka smyčky šachet se nepřekládá
    /* ODSTAVEC SE SYMBOLEM {{…}} (#350, 25. 9. 2026). Do té doby se takový
     * odstavec přeskakoval celý — u nabídek nevadilo, ve smlouvě o dílo jsou
     * to ale právě články s cenou, platbami a pokutami („Celková cena díla
     * byla dohodnuta na {{…}}"), takže by cizojazyčná smlouva měla klíčové
     * věty česky. Teď se přeloží, když ho slovník zná celý (i se symboly)
     * a překlad nese PŘESNĚ tytéž symboly — ztracený nebo přidaný symbol by
     * v dokumentu tiše chyběl. Neznámý odstavec se symbolem se dál nechá
     * být a do pokrytí se nepočítá; průvodce ho vypíše zvlášť (stat.symbolove),
     * ať je vidět, co zůstane česky. */
    if (/\{\{|\}\}/.test(text)) {
      const sym = (t) => (String(t).match(/\{\{[^{}]*\}\}/g) || []).sort().join('|');
      const ss = prelozit(text, lang);
      /* Celý odstavec do prvního běhu jen tehdy, když text nedělí tabulátor
       * ani zalomení — jinak by se přestěhoval přes ně (P3). */
      if (ss && ss.prelozeno && ss.zdroj !== 'neutrální' && sym(ss.text) === sym(text) && !docxMaOddelovace(cely)) {
        stat.celkem++; stat.prelozeno++;
        let n = 0;
        const novy = cely.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () =>
          '<w:t xml:space="preserve">' + (n++ === 0 ? xmlEsc(ss.text) : '') + '</w:t>');
        xml = xml.slice(0, sp.zac) + novy + xml.slice(sp.kon);
        continue;
      }
      const u = docxPrelozUseky(cely, lang, prelozit);
      if (u.ok && u.prazdne) continue;                      // jen symboly a znaménka
      if (u.ok && sym(odstavecText(u.xml)) === sym(text)) {
        stat.celkem++; stat.prelozeno++;
        xml = xml.slice(0, sp.zac) + u.xml + xml.slice(sp.kon);
        continue;
      }
      (stat.symbolove = stat.symbolove || []).push(text);
      continue;
    }
    const st = prelozit(text, lang);
    stat.celkem++;
    if (st.zdroj === 'neutrální') { stat.neutralni++; continue; }
    if (!st.prelozeno) { stat.chybi.push(text); continue; }
    stat.prelozeno++;
    let n = 0;
    const novy = cely.replace(/<w:t(?:\s[^>]*)?>[\s\S]*?<\/w:t>/g, () =>
      '<w:t xml:space="preserve">' + (n++ === 0 ? xmlEsc(st.text) : '') + '</w:t>');
    xml = xml.slice(0, sp.zac) + novy + xml.slice(sp.kon);
  }
  return xml;
}
/* Hlavní funkce: česká šablona (ArrayBuffer) → přeložená šablona (Blob .docx).
 * stat (volitelně) se naplní statistikou: celkem/prelozeno/neutralni/chybi[]. */
async function docxPrelozSablonu(arrayBuffer, lang, stat) {
  stat = stat || {};
  stat.celkem = 0; stat.prelozeno = 0; stat.neutralni = 0; stat.chybi = []; stat.symbolove = [];
  if (!lang || lang === 'cz') throw new Error('Zvolte cílový jazyk šablony (EN / DE / FR).');
  const polozky = await zipPrecti(new Uint8Array(arrayBuffer));
  docxObsahZkontroluj(polozky);                                      // B99
  const dekoder = new TextDecoder(), enkoder = new TextEncoder();
  let dotceno = 0;
  for (const p of polozky) {
    if (!/^word\/(document|header\d*|footer\d*)\.xml$/.test(p.nazev)) continue;
    const pred = dekoder.decode(p.data);
    const po = docxPrelozXml(pred, lang, stat);
    if (po !== pred) dotceno++;
    p.data = enkoder.encode(po);
  }
  if (!stat.celkem) throw new Error('V šabloně nebyl nalezen žádný text k překladu – je to správný soubor .docx?');
  stat.dotceno = dotceno;
  stat.procenta = stat.celkem ? Math.round(stat.prelozeno / (stat.celkem - stat.neutralni || 1) * 100) : 0;
  return zipZapis(polozky);
}

/* TEXT ŠABLONY PRO KONTROLY (#348, 24. 9. 2026): odstavce z těla, záhlaví
 * a zápatí (jen nejvnitřnější, stejně jako překlad) plus symboly z popisků
 * obrázků (`descr="{{…}}"`). Nic se nemění — slouží ke kontrole jazyka
 * a symbolů před zveřejněním. */
async function docxTextSablony(arrayBuffer) {
  const polozky = await zipPrecti(new Uint8Array(arrayBuffer));
  const dekoder = new TextDecoder();
  const odstavce = [];
  for (const p of polozky) {
    if (!/^word\/(document|header\d*|footer\d*)\.xml$/.test(p.nazev)) continue;
    const xml = dekoder.decode(p.data);
    odstavcoveSpany(xml).forEach(sp => {
      const cely = xml.slice(sp.zac, sp.kon);
      if (/<w:p(?:\s[^>]*[^/])?>/.test(cely.replace(/^<w:p(?:\s[^>]*)?>/, ''))) return;
      const t = odstavecText(cely);
      if (t.trim()) odstavce.push(t);
    });
    xml.replace(/descr="(\{\{[A-Z0-9_]+\}\})"/g, (_m, sym) => { odstavce.push(sym); return _m; });
  }
  return odstavce;
}

/* KONTROLA STRUKTURY XML (25. 9. 2026). Šablona PROJ v2 vyšla ze skriptu
 * s rozbitým document.xml — nenasytný regex smazal kus odstavce s textovým
 * polem a nechal neuzavřené značky. Aplikace z ní přesto tiskla (dosazování
 * jde přes text, ne přes strom), jenže Word takový soubor otevře jen
 * s opravou. Tahle kontrola to pozná dřív, než se šablona zveřejní: projde
 * značky dílů těla, záhlaví a zápatí a hlídá, že se párují. Vrací seznam
 * vadných dílů s popisem (prázdný = v pořádku). */
function xmlStrukturaVada(xml) {
  const zas = [];
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m;
  const bez = String(xml).replace(/<\?[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  while ((m = re.exec(bez))) {
    if (m[4] === '/') continue;
    if (m[1] === '/') {
      const top = zas.pop();
      if (top !== m[2]) return 'značka </' + m[2] + '> uzavírá <' + (top || '—') + '> (pozice ' + m.index + ')';
    } else zas.push(m[2]);
  }
  return zas.length ? 'neuzavřená značka <' + zas[zas.length - 1] + '>' : '';
}
async function docxXmlVady(arrayBuffer) {
  const polozky = await zipPrecti(new Uint8Array(arrayBuffer));
  const dekoder = new TextDecoder();
  const vady = [];
  for (const p of polozky) {
    if (!/^word\/(document|header\d*|footer\d*|styles|numbering)\.xml$/.test(p.nazev)) continue;
    const v = xmlStrukturaVada(dekoder.decode(p.data));
    if (v) vady.push(p.nazev + ': ' + v);
  }
  return vady;
}

/* ČÍSLO STRÁNKY V ZÁHLAVÍ / ZÁPATÍ (PG #4, J. V. 19. 11. 2026). Šablony CN OCK
 * v9–v17 nesly v záhlaví (textové pole) číslo stránky jako PEVNÝ TEXT „1"
 * místo pole PAGE — každá vytištěná stránka měla „1". Vrací
 *   { pole: v záhlaví nebo zápatí je pole PAGE (složené i fldSimple),
 *     pevne: texty běhů v záhlaví, které jsou jen číslice (mimo výsledek pole) }.
 * Upozornění (ne zábranu) z toho skládá průvodce šablon (sablKontrolaSouboru). */
const DOCX_POLE_PAGE_RE = /<w:instrText\b[^>]*>\s*PAGE\b[^<]*<\/w:instrText>|<w:fldSimple\b[^>]*w:instr="\s*PAGE\b/;
function docxCisloStrankyXml(dily) {
  const out = { pole: false, pevne: [] };
  (dily || []).forEach(d => {
    if (DOCX_POLE_PAGE_RE.test(d.xml)) out.pole = true;
    if (!/^word\/header\d*\.xml$/.test(d.nazev)) return;
    /* výsledky složených polí (separate … end) a obsah fldSimple se nepočítají */
    const bezPoli = d.xml.replace(/<w:fldChar\b[^>]*w:fldCharType="separate"[^>]*\/>[\s\S]*?<w:fldChar\b[^>]*w:fldCharType="end"[^>]*\/>/g, '')
      .replace(/<w:fldSimple\b[\s\S]*?<\/w:fldSimple>/g, '');
    (bezPoli.match(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g) || []).forEach(t => {
      const x = xmlUnesc(t.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, '')).trim();
      if (/^\d+$/.test(x)) out.pevne.push(x);
    });
  });
  return out;
}
async function docxCisloStranky(arrayBuffer) {
  const polozky = await zipPrecti(new Uint8Array(arrayBuffer));
  const dek = new TextDecoder();
  return docxCisloStrankyXml(polozky.filter(p => /^word\/(header|footer)\d*\.xml$/.test(p.nazev))
    .map(p => ({ nazev: p.nazev, xml: dek.decode(p.data) })));
}
/* Text upozornění průvodce, nebo '' (pole je, nebo v záhlaví není pevná číslice). */
function docxCisloStrankyVarovani(c) {
  if (!c || c.pole || !c.pevne.length) return '';
  return 'Číslo stránky je pevný text („' + c.pevne[0] + '" v záhlaví), ne pole PAGE — každá vytištěná stránka bude mít „'
    + c.pevne[0] + '". Opravte šablonu (nastroje/vyrob_sablony.js --cn-v18, nebo ve Wordu Vložit → Číslo stránky).';
}

if (typeof module !== 'undefined')
  module.exports = { docxPopisOck, nahradOdstavceSTextem, docxNadpisFotkyNahrada, docxPopisekFotky, DOCX_POPISEK_FOTKY_MAX, odstranOdstavceSTextem, docxPopiskyBezHodnoty, DOCX_AUTOR_FIRMA, docxVlastnostiAutorXml, docxVlastnostiAppXml, docxVlastnostiCustomXml, docxVlastnostiAutor, docxCastiVlastnosti, docxAutorRevizi, docxPrvkyNahrad, docxCisloStranky, docxCisloStrankyXml, docxCisloStrankyVarovani, docxPodbarveniTecek, docxBehRozdel, docxRPrZluta, docxStudieBezZamereni, docxDpzBezZamereni, DOCX_DPZ_STAVAJICI, docxZnackyBloku, docxVyvazene, docxVBunce, docxRadkyNavic, docxObsahZkontroluj, rozvinOdstavceZaRadek, DOCX_ODSTAVCE_ZA_RADEK, rozvinRadkyZaRadek, DOCX_RADKY_ZA_RADEK, docxTextSablony, docxXmlVady, xmlStrukturaVada, docxVyplnSablonu, nahradPlaceholdery, expandujPriplatky, zipPrecti, zipZapis, crc32,
    odstranPrazdneTsRadky, docxSmyckaSachet, DOCX_CENA_CASTI, DOCX_TECKY, docxTecky, docxTeckySada, jePrazdnaHodnota, klicePlaceholderu, odstranPrazdneBloky, odstranOdstavceSeSymboly, docxZnackyBloku,
    docxVlozObrazky, rozmeryObrazku, dataUrlNaBajty,
    docxDokumentBlob, docxTeloZeSekci, docxSestavBlob, docxPar, docxEsc,
    docxPrelozSablonu, docxPrelozXml, odstavcoveSpany, odstavecText, xmlUnesc,
    docxRozpisOdstavce, DOCX_ROZPIS_KLICE, docxRozdelOdstavecNaRadky, docxRozpisPPr, docxDeti };
