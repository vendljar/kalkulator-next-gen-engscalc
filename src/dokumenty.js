/* ============================================================
 * DOKUMENTY – jednotný registr generovaných dokumentů
 * Staví nad společným engine docxgen.js (šablona .docx → vyplněný .docx).
 * Každý typ dokumentu se ZAREGISTRUJE: název + builder(zak, varianta, jekly)
 * → { placeholders, priplatky?, nazevSouboru }.
 * Nové typy (krycí list BO/Techdata, objednávka, smlouva o dílo) se přidávají
 * pouhou registrací, bez zásahu do engine. Tím je generování všech dokumentů
 * sjednocené: jedna cesta kód → šablona → .docx.
 * ============================================================ */

const DOKUMENTY = {};

function dokumentRegistruj(typ, def) { DOKUMENTY[typ] = def; }
function dokumentDef(typ) { return DOKUMENTY[typ] || null; }
function dokumentTypy() { return Object.keys(DOKUMENTY); }

/* Vyplní šablonu daty daného typu a vrátí { blob, nazevSouboru, data }.
 * templateArrayBuffer = obsah .docx šablony (ArrayBuffer).
 * lang (volitelně) = jazyk dosazovaných hodnot: 'cz' (výchozí) | 'en' | 'de' | 'fr';
 * builder si ho převezme jako 4. parametr (viz nabidka.js). Pro jazykovou mutaci
 * se předává i přeložená šablona – tu vyrobí docxPrelozSablonu (docxgen.js). */
async function dokumentVygeneruj(typ, templateArrayBuffer, zak, varianta, jekly, lang) {
  /* Poslední pojistka před nulovou nabídkou (30. 7. 2026). Tlačítka jsou
   * zhasnutá už v UI, ale sem vede jediná cesta ke každému dokumentu –
   * tudíž je to jediné místo, kde stačí hlídat jednou. Zábrana žije v UI
   * vrstvě (ui/ukazkove_ui.js), protože potřebuje stav běžící aplikace;
   * v Node testech funkce neexistuje a podmínka je tím pádem neškodná.
   * Varianta jde s sebou: dokument může vznikat z řídící varianty, ne
   * z otevřené (nabidkaVarianta; plán plateb — revize etapy B 30. 9. 2026). */
  /* VZ-E2 (#601, R1): zakázka s víc zákazníky jen z pohledu zákazníka
   * (vzTiskPohled) — z celé zakázky dokument nevznikne. */
  if (typeof vzTiskHlidej === 'function') vzTiskHlidej(zak);
  if (typeof dokumentZabrana === 'function') {
    const duvod = dokumentZabrana(typ, varianta);
    if (duvod) throw new Error(duvod);
  }
  /* Zámek strany (P6 / K19-N114, vzor #377): dokument vyřazené strany
   * nevznikne ani mimo UI (Node, cizí volající) — rozhoduje zakázka,
   * ze které dokument vzniká. */
  if (typeof kontrolyStranaZabrana === 'function') {
    const duvod = kontrolyStranaZabrana(zak, typ);
    if (duvod) throw new Error(duvod);
  }
  const def = DOKUMENTY[typ];
  if (!def) throw new Error('Neznámý typ dokumentu: ' + typ);
  // Režim A – dokument generovaný od nuly (bez šablony): def.generate → {blob, nazevSouboru}
  if (typeof def.generate === 'function') {
    const g = await def.generate(zak, varianta, jekly, lang);
    return { blob: g.blob, nazevSouboru: g.nazevSouboru, data: g.data };
  }
  // Režim B – vyplnění existující .docx šablony placeholdery {{...}}
  if (typeof def.builder !== 'function') throw new Error('Dokument „' + typ + '" nemá builder ani generate.');
  /* Builder, který potřebuje vědět, co šablona umí (def.sablonaSymboly —
   * např. nabídka PROJ: má šablona řádek slevy?), dostane její symboly. */
  const sablona = def.sablonaSymboly && templateArrayBuffer
    ? { symboly: await dokumentSymbolySablony(templateArrayBuffer) } : null;
  const data = def.builder(zak, varianta, jekly, lang, sablona);
  /* data.obrazky = { SYMBOL: 'data:image/…' } – obrázky, které se v šabloně
   * vymění za tvar označený alternativním textem {{SYMBOL}} (#146: sken
   * podpisu a razítka zpracovatele). Builder, který žádné nedodá, se chová
   * jako dřív. */
  /* C3 #584: smlouvy a plná moc — nevyplněná místa dostanou tečky „……";
   * které opravdu dostaly, zapíše generátor do data.nevyplneneVDokumentu. */
  const nevyplneneVDokumentu = [];
  const blob = await docxVyplnSablonu(templateArrayBuffer, data.placeholders,
    data.priplatky || [], data.obrazky || {}, { odstavcePryc: data.odstavcePryc || [], blokyPryc: data.blokyPryc || [], radkyNavic: data.tsRadkyNavic || [],
      studieBezZamereni: data.studieBezZamereni === true,   // #569: Word nabídky PROJ bez zaměření ve studii
      dpzBezZamereni: data.dpzBezZamereni === true,         // #573: Word nabídky PROJ — DPZ bez zaměření
      sachty: data.sachtyWord || null,                       // VS-E4 #570: smyčka šachet šablony CN v17 (null = jedna šachta)
      odstavceTextPryc: data.odstavceTextPryc || null,       // PD2 #771 V1, V2: popisek bez hodnoty (nadpis fotky, „Tel:“)
      odstavceTextNahrad: data.odstavceTextNahrad || null,   // RYCHLÁ #863: popisek úvodní fotky místo nadpisu nad ní
      popisOck: data.popisOck ? { odstavce: data.popisOck.odstavce, sablona: data.popisOck.sablona || {} } : null,   // #902 PZ1: Popis záměru OCK z pole
      nevyplnene: Array.isArray(data.nevyplnene) ? data.nevyplnene : null, nevyplneneVDokumentu });
  if (Array.isArray(data.nevyplnene)) data.nevyplneneVDokumentu = nevyplneneVDokumentu;
  return { blob, nazevSouboru: data.nazevSouboru, data };
}
/* Symboly {{…}} šablony (tělo, záhlaví, zápatí) — i rozdělené mezi běhy. */
async function dokumentSymbolySablony(templateArrayBuffer) {
  const polozky = await zipPrecti(new Uint8Array(templateArrayBuffer.slice(0)));
  const dekoder = new TextDecoder();
  const mn = new Set();
  polozky.filter(p => /^word\/(document|header\d*|footer\d*)\.xml$/.test(p.nazev))
    .forEach(p => klicePlaceholderu(dekoder.decode(p.data)).forEach(k => mn.add(k)));
  return mn;
}
/* seznam typů daného „druhu" (např. všechny krycí listy) dle prefixu */
function dokumentTypyPrefix(prefix) { return Object.keys(DOKUMENTY).filter(t => t.indexOf(prefix) === 0); }

if (typeof module !== 'undefined')
  module.exports = { DOKUMENTY, dokumentRegistruj, dokumentDef, dokumentTypy, dokumentTypyPrefix, dokumentVygeneruj, dokumentSymbolySablony };
