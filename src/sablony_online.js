/* ============================================================
 * CENTRÁLNÍ ŠABLONY DOKUMENTŮ (#139, 13. 8. 2026)
 *
 * Šablony cenových nabídek (.docx) bydlí na serveru vedle platného ceníku
 * a řídí se stejnými pravidly: ZVEŘEJNIT smí jen administrátor, verze se
 * číslují po typech, historie se drží a každá verze nese otisk obsahu,
 * jméno souboru, kdo ji zveřejnil a kdy. Obchodník po přihlášení dostane
 * platnou šablonu automaticky — nikdo netiskne ze staré verze, protože
 * žádnou „svoji" verzi nemá.
 *
 * Proč vlastní modul a ne přílepek k programu (ceníku): ceník je JSON
 * s čísly a rozdílovým porovnáním; šablona je binární soubor, který se
 * porovnává otiskem. Sdílejí myšlenku, ne kód.
 *
 * REJSTŘÍK vs. SOUBORY. Rejstřík (jeden malý JSON) nese jen metadata —
 * verze, otisky, jména. Soubory leží v úložišti zvlášť pod klíčem
 * `data/<typ>/<verze>` a nikdy se nepřepisují: zveřejnění nové verze starou
 * nechává na místě, takže se dá kdykoli doložit, ze které šablony která
 * nabídka vznikla, a případně se k ní vrátit.
 *
 * REŽIM. `prisny` (výchozí): bez serverové šablony dokument nevznikne —
 * stejné pravidlo jako „bez platného ceníku není nabídka". `mekky`: výběr
 * souboru z disku je povolen jako nouzová cesta při výpadku; přepnout smí
 * jen administrátor a rejstřík si pamatuje kdo a kdy, aby tisk mimo
 * centrální šablonu nešel zapřít.
 * ============================================================ */

/* Základní typy drží krok s registrem dokumentů (dokumenty.js) a s obrazovkou
 * Nastavení → Šablony. Jazykové mutace se ukládají jako `typ_jazyk`. */
const SABLONY_ONLINE_TYPY = ['nabidka', 'nabidkaProj', 'sod', 'sodProj', 'plnaMoc'];
const SABLONY_ONLINE_JAZYKY = ['en', 'de', 'fr'];

/* Strop velikosti souboru v base64. Buffered požadavek Netlify unese 6 MB
 * a binární data cestou bobtnají o ~třetinu; 5 MB base64 (≈ 3,7 MB souboru)
 * nechává rezervu na obal JSONu. Šablona OCK má 82 kB, PROJ po zmenšení
 * fotek 550 kB — strop je tu proti omylu (nahrání souboru plného fotek
 * v plném rozlišení), ne proti běžné práci. */
const SABLONA_MAX_B64 = 5 * 1000 * 1000;

function sablonaTypPlatny(typ) {
  if (typeof typ !== 'string' || !typ) return false;
  if (SABLONY_ONLINE_TYPY.includes(typ)) return true;
  const m = /^([a-zA-Z]+)_([a-z]{2})$/.exec(typ);
  return !!(m && SABLONY_ONLINE_TYPY.includes(m[1]) && SABLONY_ONLINE_JAZYKY.includes(m[2]));
}

/* .docx je ZIP a base64 ZIPu začíná „UEsDB" (PK\x03\x04). Kontrola tady,
 * při zveřejnění — kdyby se pustilo dál třeba PDF, spadlo by generování až
 * obchodníkovi při tisku, v nejhorší možné chvíli. */
function sablonaJeDocxB64(b64) {
  return typeof b64 === 'string' && b64.indexOf('UEsDB') === 0;
}

/* Otisk obsahu (FNV-1a nad base64 textem). Není to podpis, jen rozpoznání
 * změny: stejná data = stejný otisk, a to musí platit v prohlížeči i na
 * serveru bez jediné závislosti. */
function sablonaOtisk(b64) {
  const s = String(b64 || '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  /* dvě kola s posunutým začátkem – 32 bitů málo, 64 se skládá ze dvou */
  let h2 = 0x811c9dc5;
  for (let i = s.length - 1; i >= 0; i--) {
    h2 ^= s.charCodeAt(i);
    h2 = Math.imul(h2, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

function sablonyNovyRejstrik() {
  return { verze: 1, rezim: 'prisny', rezimZmenil: '', rezimKdy: '', typy: {} };
}

/* Klíč souboru v úložišti. Verze je vždy číslo z rejstříku, typ prošel
 * sablonaTypPlatny — do klíče se tedy nedostane nic, co by cestu rozbilo. */
function sablonaKlicSouboru(typ, verze) {
  return 'data/' + typ + '/' + (+verze || 0);
}

/* Zveřejnění nové verze. Vrací NOVÝ rejstřík, nebo null, když vstup nedává
 * smysl — volající pak nic nezapíše a starý rejstřík zůstává netknutý. */
function sablonyZverejni(rej, info) {
  if (!rej || !info || !sablonaTypPlatny(info.typ)) return null;
  const nazev = String(info.nazev || '').trim();
  if (!nazev || !info.otisk) return null;
  const out = JSON.parse(JSON.stringify(rej));
  const t = out.typy[info.typ] || { platna: null, historie: [] };
  const verze = (t.platna ? t.platna.verze : 0) + 1;
  if (t.platna) t.historie.unshift(t.platna);
  t.platna = {
    verze,
    nazev,
    otisk: String(info.otisk),
    velikost: +info.velikost || 0,
    zverejnil: String(info.kdo || ''),
    kdy: String(info.kdy || ''),
    poznamka: String(info.poznamka || ''),
  };
  /* ZE KTERÉ ČESKÉ VERZE MUTACE VZNIKLA (#348, 24. 9. 2026). Otisk české
   * šablony, ze které se jazyková verze vyrobila (nebo ke které se ručně
   * doladila). Podle něj se pozná zastaralá mutace — obsahem, ne časem
   * zveřejnění. Jen u jazykových typů a jen v platném tvaru. */
  if (/_[a-z]{2}$/.test(info.typ) && sablonaOtiskPlatny(info.zdrojOtisk))
    t.platna.zdrojOtisk = info.zdrojOtisk;
  if (+info.vracenoZ > 0) t.platna.vracenoZ = +info.vracenoZ;
  out.typy[info.typ] = t;
  return out;
}

function sablonaOtiskPlatny(o) {
  return typeof o === 'string' && /^[0-9a-f]{16}$/.test(o);
}

function sablonaPlatna(rej, typ) {
  const t = rej && rej.typy && rej.typy[typ];
  return (t && t.platna) || null;
}

/* BINÁRNÍ SOUBOR → BASE64 (#474, O12, 21. 10. 2026). Tentýž převod, jakým
 * klient posílá soubor na server (onlineSablonaZverejni) — otisk spočítaný
 * z výsledku je proto shodný s otiskem, který si spočítá server. */
function sablonaAbNaB64(arrayBuffer) {
  const u8 = new Uint8Array(arrayBuffer || new ArrayBuffer(0));
  let bin = '';
  const KROK = 32768;   // String.fromCharCode má strop na počet argumentů
  for (let i = 0; i < u8.length; i += KROK)
    bin += String.fromCharCode.apply(null, u8.subarray(i, i + KROK));
  return btoa(bin);
}

/* ČEŠTINA SHODNÁ S PLATNOU (#474, O12, 21. 10. 2026). J. V. spustil průvodce
 * znovu se STEJNÝM českým souborem, jen aby k platné češtině přidal vlastní
 * EN/DE/FR — server stejný soubor podruhé nezveřejní (400 „už je zveřejněná")
 * a průvodce skončil dřív, než zveřejnil jazyky. Vrací meta platné české
 * verze, když má nahraný soubor (base64) stejný otisk; jinak null. Průvodce
 * pak češtinu nezveřejňuje a jazykové verze pošle se `zdrojOtisk` platné. */
function sablonaCestinaShodna(rej, typ, b64) {
  const cz = sablonaPlatna(rej, typ);
  if (!cz || !b64) return null;
  return sablonaOtisk(b64) === cz.otisk ? cz : null;
}

/* Všechny známé verze typu (platná + historie), od nejnovější. */
function sablonaVerze(rej, typ) {
  const t = rej && rej.typy && rej.typy[typ];
  if (!t) return [];
  return [t.platna].concat(t.historie || []).filter(Boolean);
}

/* STEJNÉ JMÉNO SOUBORU (SJ, J. V. 30. 11. 2026). Číslo „v7" v tabulce šablon
 * je pořadí zveřejnění na serveru; jméno souboru („…_v9") je věc toho, kdo
 * soubor uložil. Když se nová verze nahraje pod stejným jménem jako platná
 * (nebo jako kterákoli verze v historii téhož typu a jazyka), nejde
 * v tabulce poznat, která oprava je nasazená. Průvodce proto jen UPOZORNÍ
 * (nahrání neblokuje). Jména se porovnávají bez přípony .docx, bez mezer
 * na okrajích a bez ohledu na velikost písmen. */
function sablonaJmenoKlic(nazev) {
  return String(nazev || '').trim().replace(/\.docx$/i, '').trim().toLowerCase();
}
/* Vrací { verze, platna } verze se stejným jménem (přednost má platná),
 * jinak null. `typ` je i jazykový (`nabidka_en`). */
function sablonaJmenoShoda(rej, typ, nazev) {
  const klic = sablonaJmenoKlic(nazev);
  if (!klic) return null;
  const vse = sablonaVerze(rej, typ);
  const v = vse.find(x => sablonaJmenoKlic(x.nazev) === klic);
  if (!v) return null;
  const pl = sablonaPlatna(rej, typ);
  return { verze: v.verze, platna: !!pl && pl.verze === v.verze };
}
/* Návrh nového jména: číslo na konci jména („_v9", „v9", „_9") o jedna vyšší
 * než nejvyšší číslo téhož jména v historii; jméno bez čísla dostane „_v2". */
function sablonaJmenoNavrh(rej, typ, nazev) {
  const jm = String(nazev || '').trim().replace(/\.docx$/i, '').trim();
  const RE = /^(.*?)([_\- ]?[vV]?)(\d+)$/;
  const m = RE.exec(jm);
  const zaklad = m ? m[1] : jm;
  const predpona = m ? (m[2] || '_v') : '_v';
  let max = m ? +m[3] : 1;
  sablonaVerze(rej, typ).forEach(v => {
    const mv = RE.exec(String(v.nazev || '').trim().replace(/\.docx$/i, '').trim());
    if (mv && mv[1].toLowerCase() === zaklad.toLowerCase() && +mv[3] > max) max = +mv[3];
  });
  return zaklad + predpona + (max + 1) + '.docx';
}
/* Text upozornění pro průvodce, nebo '' když jméno nekoliduje. */
function sablonaJmenoUpozorneni(rej, typ, nazev) {
  const s = sablonaJmenoShoda(rej, typ, nazev);
  if (!s) return '';
  return 'Soubor má stejné jméno jako ' + (s.platna ? 'platná verze' : 'starší verze v historii') + ' (v' + s.verze + '). '
    + 'Doporučujeme soubor přejmenovat s vyšším číslem, např. ' + sablonaJmenoNavrh(rej, typ, nazev) + '.';
}

/* STAV JAZYKOVÉ VERZE (#348, 24. 9. 2026).
 *
 * Do 24. 9. se zastaralost poznávala jen podle času: mutace zveřejněná dřív
 * než platná čeština = zastaralá. Jenže server stejný soubor podruhé
 * nezveřejní, takže mutace vyrobená ze stejné češtiny zůstala po novém
 * zveřejnění češtiny „starší" natrvalo — hláška „zastaralá" nešla odstranit.
 * Mutace teď nese otisk české verze, ze které vznikla (`zdrojOtisk`);
 * starší záznamy bez něj se posuzují postaru podle času.
 *
 * Vrací { stav: 'chybi' | 'aktualni' | 'zastarala' | 'bezZdroje',
 *         meta, zVerze, podleCasu }. */
function sablonaMutaceStav(rej, typ, lang) {
  const m = sablonaPlatna(rej, typ + '_' + lang);
  if (!m) return { stav: 'chybi', meta: null };
  const cz = sablonaPlatna(rej, typ);
  if (!cz) return { stav: 'bezZdroje', meta: m };
  if (m.zdrojOtisk) {
    const zdroj = sablonaVerze(rej, typ).find(v => v.otisk === m.zdrojOtisk);
    return { stav: m.zdrojOtisk === cz.otisk ? 'aktualni' : 'zastarala', meta: m,
             zVerze: zdroj ? zdroj.verze : null, podleCasu: false };
  }
  const a = Date.parse(cz.kdy || ''), b = Date.parse(m.kdy || '');
  return { stav: (isFinite(a) && isFinite(b) && b < a) ? 'zastarala' : 'aktualni', meta: m,
           zVerze: null, podleCasu: true };
}

/* JAZYK SOUBORU ŠABLONY (#348, 24. 9. 2026).
 *
 * 24. 9. se jako ČESKÁ šablona nabídky zveřejnil soubor „…_v11_DE.docx"
 * a aplikace nic nenamítla. Odhad jazyka z odstavců: každý odstavec dostane
 * body za typická slova a znaky každého jazyka; rozhoduje většina odstavců,
 * které se daly zařadit. Odstavce jen se symboly, čísly nebo adresou se
 * nezařadí (nemají žádný znak jazyka). Stačí to na rozlišení čeština ×
 * němčina × angličtina × francouzština v obchodním textu; nejde o obecný
 * detektor. */
const SABLONA_JAZYK_ZNAKY = {
  cz: /[ěřůťďň]/gi, de: /[äöüß]/gi, fr: /[àâçèêëîïôûœ]/gi, en: null,
};
const SABLONA_JAZYK_SLOVA = {
  cz: ['se', 'na', 'je', 've', 'pro', 'ze', 'od', 'jsou', 'nebo', 'bude', 'dle', 'při', 'této', 'není',
       'cena', 'šachty', 'dveří', 'objednatel', 'zhotovitel', 'nabídka', 'dodávka', 'montáž', 'včetně'],
  en: ['the', 'and', 'of', 'for', 'with', 'is', 'are', 'by', 'be', 'shall', 'price', 'shaft', 'offer',
       'delivery', 'including', 'customer', 'contractor', 'this', 'will'],
  de: ['und', 'der', 'die', 'das', 'mit', 'für', 'ist', 'von', 'zu', 'auf', 'den', 'dem', 'wird', 'nicht',
       'preis', 'schacht', 'angebot', 'lieferung', 'inklusive', 'auftraggeber', 'auftragnehmer'],
  fr: ['le', 'la', 'les', 'des', 'et', 'pour', 'avec', 'est', 'du', 'une', 'sur', 'sont', 'prix', 'gaine',
       'offre', 'livraison', 'compris', 'client', 'entrepreneur'],
};
function sablonaJazykOdhad(odstavce) {
  const pocty = { cz: 0, en: 0, de: 0, fr: 0 };
  let zarazeno = 0;
  (Array.isArray(odstavce) ? odstavce : []).forEach(t => {
    const text = String(t || '').replace(/\{\{[^}]*\}\}/g, ' ').toLowerCase();
    const slova = text.split(/[^a-zà-ÿěščřžýáíéůúťďňœß]+/i).filter(Boolean);
    if (!slova.length) return;
    const body = {};
    Object.keys(pocty).forEach(j => {
      const mn = new Set(SABLONA_JAZYK_SLOVA[j]);
      let b = slova.filter(w => mn.has(w)).length;
      const zn = SABLONA_JAZYK_ZNAKY[j];
      if (zn) b += 2 * ((text.match(zn) || []).length);
      body[j] = b;
    });
    const max = Math.max.apply(null, Object.values(body));
    if (max <= 0) return;
    const viteze = Object.keys(body).filter(j => body[j] === max);
    if (viteze.length !== 1) return;
    pocty[viteze[0]]++;
    zarazeno++;
  });
  let jazyk = null, podil = 0;
  Object.keys(pocty).forEach(j => { if (zarazeno && pocty[j] / zarazeno > podil) { podil = pocty[j] / zarazeno; jazyk = j; } });
  return { jazyk, podil, pocty, zarazeno };
}

/* KONTROLA ČEŠTINY V JAZYKOVÉ VERZI (C7, K48-N1 — rozhodnutí J. V.
 * 18. 11. 2026). Tlačítko „vyrobit z české verze" je pryč: cizí jazyk se
 * nahrává jen jako vlastní soubor. Pojistka navíc hlídá, aby jako jazyková
 * verze nevyšel soubor, který je ve skutečnosti z velké části česky
 * (strojová „DE" smlouva z české verze měla 110 ze 143 řádků česky).
 *
 * sablonaJazykPodil(text, L) vrátí podíl odstavců, které jsou ZJEVNĚ česky:
 * odstavec má českou diakritiku ěščřžůú nebo česká slova ze slovníku
 * a českých znaků je víc než znaků cílového jazyka L. Adresa „Praha,
 * Českomoravská" uvnitř německé věty tak větu českou neudělá. Do
 * jmenovatele jdou jen odstavce se slovem (symboly {{…}} a čísla se
 * nepočítají). `text` = pole odstavců, nebo text s odstavci po řádcích. */
const SABLONA_CESTINA_ZNAKY = /[ěščřžůú]/gi;
const SABLONA_CESTINA_SLOVA = new Set(['se', 'na', 'je', 've', 'ze', 'že', 'nebo', 'pro', 'jsou', 'není', 'bude',
  'také', 'podle', 'dle', 'pouze', 'pokud', 'tato', 'této', 'tohoto', 'které', 'který', 'která', 'mezi', 'při',
  'před', 'až', 'ani', 'jeho', 'její', 'smlouva', 'smlouvy', 'smlouvě', 'objednatel', 'objednatele', 'zhotovitel',
  'zhotovitele', 'díla', 'dílo', 'cena', 'ceny', 'včetně', 'dodávka', 'montáž', 'nabídka', 'nabídky', 'strany']);
/* Mez podílu češtiny: smlouvu nad ní nejde zveřejnit ani vytisknout,
 * u nabídky a ostatních dokumentů jen upozornění. */
const SABLONA_CESTINA_MEZ = 0.2;
const SABLONA_CESTINA_SMLOUVY = ['sod', 'sodProj', 'plnaMoc'];
function sablonaJazykPodil(text, L) {
  const odstavce = Array.isArray(text) ? text : String(text == null ? '' : text).split(/\r?\n/);
  const cil = String(L || '').toLowerCase();
  const cilZnaky = cil !== 'cz' ? SABLONA_JAZYK_ZNAKY[cil] : null;
  const cilSlova = cil !== 'cz' ? new Set(SABLONA_JAZYK_SLOVA[cil] || []) : new Set();
  let celkem = 0, cesky = 0;
  odstavce.forEach(t => {
    const txt = String(t || '').replace(/\{\{[^}]*\}\}/g, ' ').toLowerCase();
    const slova = txt.split(/[^a-zà-ÿěščřžýáíéůúťďňœß]+/i).filter(w => /[a-zà-ÿěščřžýáíéůúťďňœß]/i.test(w));
    if (!slova.length) return;
    celkem++;
    const cz = 2 * ((txt.match(SABLONA_CESTINA_ZNAKY) || []).length) + slova.filter(w => SABLONA_CESTINA_SLOVA.has(w)).length;
    const jiny = (cilZnaky ? 2 * ((txt.match(cilZnaky) || []).length) : 0) + slova.filter(w => cilSlova.has(w)).length;
    if (cz >= 2 && cz > jiny) cesky++;
  });
  return celkem ? cesky / celkem : 0;
}
/* Verdikt pro jazykovou verzi `typ_xx` (nebo typ + jazyk zvlášť):
 * { podil, mez, smlouva, zabrana, varovani } — zabrana jen u smluv. */
function sablonaCestinaKontrola(typ, odstavce, L) {
  const m = /^([a-zA-Z]+)_([a-z]{2})$/.exec(String(typ || ''));
  const zaklad = m ? m[1] : String(typ || '');
  const jazyk = String(L || (m ? m[2] : 'cz')).toLowerCase();
  const out = { podil: 0, mez: SABLONA_CESTINA_MEZ, smlouva: SABLONA_CESTINA_SMLOUVY.includes(zaklad), zabrana: '', varovani: '' };
  if (jazyk === 'cz') return out;
  out.podil = sablonaJazykPodil(odstavce, jazyk);
  if (!(out.podil > out.mez)) return out;
  const proc = Math.round(out.podil * 100);
  const veta = 'Jazyková verze ' + jazyk.toUpperCase() + ' je z velké části česky (' + proc + ' % odstavců, povoleno nejvýš '
    + Math.round(out.mez * 100) + ' %) — nejspíš vznikla z české šablony, ne překladem.';
  if (out.smlouva)
    out.zabrana = veta + ' Smlouvu ani plnou moc z ní nejde zveřejnit ani vytisknout: nahrajte přeložený soubor '
      + '(Nastavení → Šablony dokumentů → dokument → ' + jazyk.toUpperCase() + ' → „Nahrát přeložený soubor").';
  else out.varovani = veta + ' Dokument z ní vyjde zčásti česky; nahrajte přeložený soubor.';
  return out;
}

/* Symboly {{…}} z odstavců šablony — seřazené, bez opakování. */
function sablonaSymboly(odstavce) {
  const mn = new Set();
  (Array.isArray(odstavce) ? odstavce : []).forEach(t => {
    String(t || '').replace(/\{\{\s*([A-Z0-9_]+)\s*\}\}/g, (_m, k) => { mn.add(k); return _m; });
  });
  return Array.from(mn).sort();
}
/* ZÁMĚRNĚ VYŘAZENÉ SYMBOLY (#932 SOD7, J. V. 17. 12. 2026): symbol, který
 * nová verze šablony vynechala podle rozhodnutí, nemá při nahrání svítit jako
 * „chybí — údaje se nedosadí". Klíč = typ šablony bez jazyka; hodnota = proč.
 * Kontrola ho ukáže jen jako informaci (vyrazeno). */
const SABLONA_SYMBOLY_VYRAZENE = {
  nabidkaProj: {
    PROJ_TITUL_STUDIE: 'titul pod názvem akce je od šablony v11 pryč — hlavička ukazuje jen název akce (#935, J. V. 21. 12. 2026)',
    PROJ_TITUL_CINNOSTI: 'titul pod názvem akce je od šablony v11 pryč — hlavička ukazuje jen název akce (#935, J. V. 21. 12. 2026)',
  },
  sodProj: {
    SODP_POKUTA_DENNI: 'pokuta za součinnost je od šablony v6 napevno 500 Kč bez DPH (J. V. 16. 12. 2026)',
    SODP_SPRAVNI_POPLATKY: 'správní poplatky jsou od šablony v6 bez částky — přefakturují se (J. V. 16. 12. 2026)',
  },
};
function sablonaSymbolyRozdil(stare, nove, typ) {
  const a = new Set(stare || []), b = new Set(nove || []);
  const vyr = SABLONA_SYMBOLY_VYRAZENE[String(typ || '').replace(/_[a-z]{2}$/, '')] || {};
  const ubylo = Array.from(a).filter(k => !b.has(k)).sort();
  return { pribylo: Array.from(b).filter(k => !a.has(k)).sort(),
           ubylo: ubylo.filter(k => !Object.prototype.hasOwnProperty.call(vyr, k)),
           vyrazeno: ubylo.filter(k => Object.prototype.hasOwnProperty.call(vyr, k)),
           duvod: ubylo.filter(k => Object.prototype.hasOwnProperty.call(vyr, k)).map(k => vyr[k]) };
}

/* Přepnutí režimu. Neznámá hodnota se tiše nezapíše — vrací se rejstřík
 * beze změny, aby překlep nevypnul přísný režim. */
function sablonyRezimNastav(rej, rezim, kdo, kdy) {
  if (!rej || (rezim !== 'prisny' && rezim !== 'mekky')) return rej;
  const out = JSON.parse(JSON.stringify(rej));
  out.rezim = rezim;
  out.rezimZmenil = String(kdo || '');
  out.rezimKdy = String(kdy || '');
  return out;
}

if (typeof module !== 'undefined')
  module.exports = { sablonaOtiskPlatny, sablonaVerze, sablonaMutaceStav, sablonaJazykOdhad, sablonaSymboly,
                     sablonaSymbolyRozdil, SABLONA_SYMBOLY_VYRAZENE, SABLONA_JAZYK_SLOVA,
                     SABLONY_ONLINE_TYPY, SABLONY_ONLINE_JAZYKY, SABLONA_MAX_B64,
                     sablonaTypPlatny, sablonaJeDocxB64, sablonaOtisk,
                     sablonyNovyRejstrik, sablonaKlicSouboru, sablonyZverejni,
                     sablonaPlatna, sablonyRezimNastav, sablonaAbNaB64, sablonaCestinaShodna,
                     sablonaJmenoKlic, sablonaJmenoShoda, sablonaJmenoNavrh, sablonaJmenoUpozorneni,
                     sablonaJazykPodil, sablonaCestinaKontrola, SABLONA_CESTINA_MEZ, SABLONA_CESTINA_SMLOUVY };
