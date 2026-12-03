/* ============================================================
 * PŘIPOMÍNKY Z APLIKACE (dávka PR, zadání J. V. 21. 11. 2026)
 *
 * Obchodník nahlásí přímo z aplikace chybu, nesedící cenu, návrh nebo dotaz;
 * správce je v Nastavení → Připomínky třídí a odpovídá, koordinace vývoje
 * čte frontu oprav vlastním klíčem a vrací stav a číslo roadmapy.
 *
 * TENHLE SOUBOR JE ČISTÁ LOGIKA (jako zakaznici.js): žádný DOM, žádné
 * fetch. Běží v prohlížeči, v Node testech i na serveru
 * (netlify/lib/pripominky_modul.cjs). Očistu vstupu dělá server TÍMTO
 * kódem — nikdy neuloží, co mu kdo pošle.
 *
 * ZÁSADY
 *  1. Odesláním se v zakázce nic nemění. Připomínka je samostatný záznam.
 *  2. Autor vidí jen svoje připomínky a jen to, co se ho týká (stav,
 *     odpověď, průběh). Kontext a snímek obrazovky vidí jen správce.
 *  3. Koordinace (klíč) dostane jen to, co potřebuje k opravě: číslo, typ,
 *     text, stav, obrazovku, označené místo a verzi. Ne autora, ne zakázku,
 *     ne snímek, ne hodnoty polí (B257).
 *  4. Odložení a zamítnutí bez zdůvodnění neexistuje — autor ho vidí vždy
 *     (rozhodnutí J. V. 21. 11. 2026).
 * ============================================================ */

const PRIPOMINKA_TYPY = [
  { id: 'chyba', ikona: '🐞', nazev: 'Chyba', popis: 'něco nefunguje',
    placeholder: 'Co jste dělali a co se stalo? Např. „Po kliknutí na Uložit zakázku se nic nestalo."' },
  { id: 'cena', ikona: '💰', nazev: 'Cena', popis: 'cena nesedí',
    placeholder: 'Která položka nebo součet nesedí a jakou hodnotu jste čekali?' },
  { id: 'navrh', ikona: '💡', nazev: 'Návrh', popis: 'šlo by to líp',
    placeholder: 'Co by vám ušetřilo práci? Popište, jak by to mělo fungovat.' },
  { id: 'dotaz', ikona: '❓', nazev: 'Dotaz', popis: 'nevím, jak na to',
    placeholder: 'Na co se chcete zeptat? Např. „Jak přidám druhou šachtu do nabídky?"' },
];

/* Stavy. `krok` = kam ukazuje průběh autorovi (0 Přijato … 3 Hotovo),
 * `uzavreno` = vyřízeno (týká se uchovávání), `oranzove` = odpověď je
 * zdůvodnění odložení/zamítnutí. */
const PRIPOMINKA_STAVY = [
  { id: 'nova', nazev: 'Nová', krok: 0 },
  { id: 'fronta', nazev: 'Ve frontě oprav', krok: 0 },
  { id: 'resi', nazev: 'Řeší se', krok: 1 },
  { id: 'test', nazev: 'Na testu', krok: 2 },
  { id: 'hotovo', nazev: 'Hotovo', krok: 3, uzavreno: true },
  { id: 'odlozeno', nazev: 'Odloženo', krok: 0, oranzove: true },
  { id: 'zamitnuto', nazev: 'Zamítnuto', krok: 0, oranzove: true, uzavreno: true },
  { id: 'duplicitni', nazev: 'Duplicitní', krok: 0, oranzove: true, uzavreno: true },
];
const PRIPOMINKA_KROKY = ['Přijato', 'Řeší se', 'Testuje se', 'Hotovo'];

/* Filtry správce (čipy). */
const PRIPOMINKA_FILTRY = [
  { id: 'nove', nazev: 'Nové', stavy: ['nova'] },
  { id: 'fronta', nazev: 'Ve frontě oprav', stavy: ['fronta'] },
  { id: 'resi', nazev: 'Řeší se', stavy: ['resi'] },
  { id: 'test', nazev: 'Na testu', stavy: ['test'] },
  { id: 'hotovo', nazev: 'Hotové', stavy: ['hotovo'] },
  { id: 'odlozene', nazev: 'Odložené / zamítnuté', stavy: ['odlozeno', 'zamitnuto', 'duplicitni'] },
  { id: 'vse', nazev: 'Vše', stavy: null },
];
const PRIPOMINKA_ZDROJE = [
  { id: 'oba', nazev: 'ostrý web i test' },
  { id: 'ostry', nazev: 'jen ostrý' },
  { id: 'test', nazev: 'jen test' },
];
const PRIPOMINKA_ROLE = ['Obchodník', 'Vedoucí', 'Administrátor'];

/* Meze (B257). Snímek je datový zápis JPEG/PNG v base64. */
const PRIPOMINKA_TEXT_MIN = 10;
const PRIPOMINKA_TEXT_MAX = 4000;
const PRIPOMINKA_ODPOVED_MAX = 4000;
const PRIPOMINKA_SNIMEK_MAX = 700000;
const PRIPOMINKA_KONTEXT_MAX = 8000;
const PRIPOMINKA_LIMIT_DEN = 20;
const PRIPOMINKA_LIMIT_DEN_MAX = 200;
const PRIPOMINKA_UCHOVAT_DNI = 365;
const PRIPOMINKA_PRUBEH_MAX = 50;
const PRIPOMINKA_ID_TVAR = /^P-\d{4,6}$/;
const PRIPOMINKA_ROADMAPA_TVAR = /^#?\d{1,5}$/;

function _ptxt(v, max) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return '';
  /* Řídicí znaky pryč (kromě konce řádku a tabulátoru) — text jde do
   * tabulky správce, do e-mailu i ke koordinaci. Escapuje se až při
   * vykreslení (esc), tady jen ořez a očista. */
  const s = String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/g, '').trim();
  return max ? s.slice(0, max) : s;
}
function pripominkaTyp(id) { return PRIPOMINKA_TYPY.find(t => t.id === id) || null; }
function pripominkaStav(id) { return PRIPOMINKA_STAVY.find(s => s.id === id) || null; }
function pripominkaCislo(n) { return 'P-' + String(Math.max(1, Math.floor(+n) || 1)).padStart(4, '0'); }
function pripominkaIdPlatne(id) { return typeof id === 'string' && PRIPOMINKA_ID_TVAR.test(id); }
/* Text „stačí aspoň krátká věta": po očistě nejmíň 10 znaků. */
function pripominkaTextStaci(text) { return _ptxt(text, PRIPOMINKA_TEXT_MAX).length >= PRIPOMINKA_TEXT_MIN; }
function pripominkaLzeOdeslat(typ, text) { return !!pripominkaTyp(typ) && pripominkaTextStaci(text); }

/* ---------- nastavení (záznam `nastaveni` v úložišti pripominky) ---------- */
function pripominkyNastaveniVychozi() {
  return { zapnuto: false, role: PRIPOMINKA_ROLE.slice(), snimekVychozi: true, emailSpravci: false,
    zdrojFronty: 'oba', intervalKoordinace: 'každou hodinu 7–19 h', limitDen: PRIPOMINKA_LIMIT_DEN,
    uchovatDni: PRIPOMINKA_UCHOVAT_DNI };
}
/* Očista nastavení od správce. Klíč koordinace (hash) se sem NIKDY nepíše
 * — drží ho server zvlášť a nastavuje jen akcí „klic". */
function pripominkyNastaveniOciste(v) {
  const z = pripominkyNastaveniVychozi();
  const x = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  if (typeof x.zapnuto === 'boolean') z.zapnuto = x.zapnuto;
  if (Array.isArray(x.role)) z.role = PRIPOMINKA_ROLE.filter(r => x.role.includes(r));
  if (typeof x.snimekVychozi === 'boolean') z.snimekVychozi = x.snimekVychozi;
  if (typeof x.emailSpravci === 'boolean') z.emailSpravci = x.emailSpravci;
  if (PRIPOMINKA_ZDROJE.some(q => q.id === x.zdrojFronty)) z.zdrojFronty = x.zdrojFronty;
  if (typeof x.intervalKoordinace === 'string' && _ptxt(x.intervalKoordinace, 120)) z.intervalKoordinace = _ptxt(x.intervalKoordinace, 120);
  const lim = Math.floor(+x.limitDen);
  if (Number.isFinite(lim) && lim >= 1) z.limitDen = Math.min(PRIPOMINKA_LIMIT_DEN_MAX, lim);
  const dni = Math.floor(+x.uchovatDni);
  if (Number.isFinite(dni) && dni >= 0) z.uchovatDni = Math.min(3650, dni);
  return z;
}
function pripominkySmiOdesilat(nastaveni, role) {
  const n = pripominkyNastaveniOciste(nastaveni);
  return !!n.zapnuto && n.role.includes(role);
}

/* ---------- snímek obrazovky ---------- */
/* Jen JPEG nebo PNG jako datový zápis — žádné SVG (umí nést skript), žádný
 * odkaz. Prázdno = bez snímku. Vrací { ok, obrazek } nebo { ok:false, chyba }. */
function pripominkaSnimekZkontroluj(obrazek) {
  const s = typeof obrazek === 'string' ? obrazek.trim() : '';
  if (!s) return { ok: true, obrazek: '' };
  if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(s))
    return { ok: false, chyba: 'Snímek obrazovky musí být obrázek JPEG nebo PNG.' };
  if (s.length > PRIPOMINKA_SNIMEK_MAX)
    return { ok: false, chyba: 'Snímek obrazovky je příliš velký (' + Math.round(s.length / 1024) + ' kB, nejvýš '
      + Math.round(PRIPOMINKA_SNIMEK_MAX / 1024) + ' kB).' };
  return { ok: true, obrazek: s };
}

/* ---------- značky na snímku (#781, J. V. 25. 11. 2026) ----------
 * Obchodník na snímku vyznačí, kde je problém: rámeček nebo kroužek tažením
 * myši, víc značek. Značka je VEKTOR (ne domalovaný obrázek): tvar a obdélník
 * v promilích snímku (celá čísla 0–1000, počátek vlevo nahoře), takže sedí
 * na miniatuře, v detailu správce i ve zvětšení. Ukládá se SE SNÍMKEM
 * (úložiště pripominky_snimky) — do zálohy ani ke koordinaci nejde (B257).
 * Server vstup ověří a nic neopravuje: jiný tvar, pole navíc, souřadnice
 * mimo snímek, příliš malá značka nebo víc než 20 značek = 400. */
const PRIPOMINKA_ZNACKA_TVARY = ['ramecek', 'kruh'];
const PRIPOMINKA_ZNACKY_MAX = 20;
const PRIPOMINKA_ZNACKA_MIN = 5;          // ‰ — kratší tah je kliknutí, ne značka
const _PZ_POLE = ['tvar', 'x', 'y', 'w', 'h'];
function pripominkaZnackyZkontroluj(z) {
  if (z === undefined || z === null) return { ok: true, znacky: [] };
  const chyba = (t) => ({ ok: false, chyba: 'Značky na snímku: ' + t });
  if (!Array.isArray(z)) return chyba('musí to být seznam.');
  if (z.length > PRIPOMINKA_ZNACKY_MAX) return chyba('nejvýš ' + PRIPOMINKA_ZNACKY_MAX + ' značek.');
  const out = [];
  for (const x of z) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return chyba('každá značka je objekt.');
    if (Object.keys(x).some(k => !_PZ_POLE.includes(k))) return chyba('neznámé pole značky.');
    if (!PRIPOMINKA_ZNACKA_TVARY.includes(x.tvar)) return chyba('tvar je rámeček nebo kroužek.');
    for (const k of ['x', 'y', 'w', 'h'])
      if (!Number.isInteger(x[k]) || x[k] < 0 || x[k] > 1000) return chyba('souřadnice jsou celá čísla 0–1000.');
    if (x.w < PRIPOMINKA_ZNACKA_MIN || x.h < PRIPOMINKA_ZNACKA_MIN) return chyba('značka je příliš malá.');
    if (x.x + x.w > 1000 || x.y + x.h > 1000) return chyba('značka přesahuje snímek.');
    out.push({ tvar: x.tvar, x: x.x, y: x.y, w: x.w, h: x.h });
  }
  return { ok: true, znacky: out };
}
/* Tah myši → značka. Vstup jsou podíly snímku (0–1) začátku a konce tahu
 * v libovolném směru; mimo snímek se ořízne. Krátký tah (kliknutí) = null. */
function pripominkaZnackaZTahu(x0, y0, x1, y1, tvar) {
  const p = v => Math.min(1000, Math.max(0, Math.round((Number.isFinite(+v) ? +v : 0) * 1000)));
  const a = p(x0), b = p(y0), c = p(x1), d = p(y1);
  const z = { tvar: PRIPOMINKA_ZNACKA_TVARY.includes(tvar) ? tvar : 'ramecek',
    x: Math.min(a, c), y: Math.min(b, d), w: Math.abs(c - a), h: Math.abs(d - b) };
  return z.w >= PRIPOMINKA_ZNACKA_MIN && z.h >= PRIPOMINKA_ZNACKA_MIN ? z : null;
}
/* Značky jako SVG přes snímek (viewBox v promilích, roztáhne se na obrázek;
 * tah má stálou šířku i ve zvětšení). Jen čísla a tvar ze seznamu — nic
 * z textu, escapovat není co. Neplatný vstup = žádné značky. */
function pripominkaZnackySvg(znacky, trida) {
  const z = pripominkaZnackyZkontroluj(znacky);
  if (!z.ok || !z.znacky.length) return '';
  const tvar = (m, styl) => m.tvar === 'kruh'
    ? `<ellipse cx="${m.x + m.w / 2}" cy="${m.y + m.h / 2}" rx="${m.w / 2}" ry="${m.h / 2}" ${styl}/>`
    : `<rect x="${m.x}" y="${m.y}" width="${m.w}" height="${m.h}" rx="4" ${styl}/>`;
  const obrys = 'fill="none" stroke="#fff" stroke-width="6" stroke-opacity=".85" vector-effect="non-scaling-stroke"';
  const cara = 'fill="rgba(225,29,72,.10)" stroke="#e11d48" stroke-width="3" vector-effect="non-scaling-stroke"';
  return `<svg class="${trida || 'prip-znacky'}" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">`
    + z.znacky.map(m => tvar(m, obrys) + tvar(m, cara)).join('') + '</svg>';
}
function pripominkaZnackyText(n) {
  n = Math.max(0, Math.floor(+n) || 0);
  return n === 1 ? '1 vyznačené místo' : (n >= 2 && n <= 4 ? n + ' vyznačená místa' : n + ' vyznačených míst');
}

/* ---------- kontext (přikládá se automaticky) ---------- */
function _pcislo(v, min, max) { const n = Math.round(+v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; }
function pripominkaKontextOciste(v) {
  const x = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const zak = x.zakazka && typeof x.zakazka === 'object' ? x.zakazka : {};
  const m = x.misto && typeof x.misto === 'object' ? x.misto : null;
  const k = {
    obrazovka: _ptxt(x.obrazovka, 120),
    zalozka: _ptxt(x.zalozka, 40).replace(/[^a-z0-9_-]/gi, ''),
    zakazka: { cislo: _ptxt(zak.cislo, 120), varianta: _ptxt(zak.varianta, 80), soubor: _ptxt(zak.soubor, 200) },
    misto: null,
    verze: _ptxt(x.verze, 40),
    prohlizec: _ptxt(x.prohlizec, 300),
    okno: { w: _pcislo(x.okno && x.okno.w, 0, 20000), h: _pcislo(x.okno && x.okno.h, 0, 20000) },
    /* Hodnoty vybraných polí BEZ CEN (klient posílá jen popisky a text
     * z polí, která nejsou cenová; server jen ořezává). */
    pole: Array.isArray(x.pole) ? x.pole.slice(0, 30).map(p => ({
      popisek: _ptxt(p && p.popisek, 80), hodnota: _ptxt(p && p.hodnota, 120) })).filter(p => p.popisek) : [],
  };
  if (m) {
    const r = m.rect && typeof m.rect === 'object' ? m.rect : {};
    /* `zdroj` popisku (N1 revize 22. 11. 2026): 'popis' = z popisu prvku
     * (label, aria-label, title, placeholder), 'obsah' = z obsahu stránky
     * (text prvku, první buňka řádku — může nést cenu nebo jméno). Neznámé
     * = 'obsah' (bezpečná strana). Ke koordinaci jde jen 'stitek' (NN). */
    /* NN (zbytek N1, 22. 11. 2026): 'stitek' = viditelný štítek pole (label,
     * placeholder) — jen ten jde ke koordinaci; 'popis' = title / aria-label
     * (může nést jméno zákazníka bez číslic, např. tlačítka víc zákazníků). */
    k.misto = { sekce: _ptxt(m.sekce, 120), popisek: _ptxt(m.popisek, 160),
      zdroj: m.zdroj === 'stitek' || m.zdroj === 'popis' ? m.zdroj : 'obsah',
      selektor: _ptxt(m.selektor, 300),
      rect: { x: _pcislo(r.x, -20000, 20000), y: _pcislo(r.y, -20000, 20000), w: _pcislo(r.w, 0, 20000), h: _pcislo(r.h, 0, 20000),
        vw: _pcislo(r.vw, 0, 20000), vh: _pcislo(r.vh, 0, 20000) } };
    if (!k.misto.sekce && !k.misto.popisek) k.misto = null;
  }
  /* Strop velikosti: přebytečná pole se zahodí, ne celý kontext. */
  while (JSON.stringify(k).length > PRIPOMINKA_KONTEXT_MAX && k.pole.length) k.pole.pop();
  return k;
}
function pripominkaMistoPopis(misto) {
  if (!misto) return '';
  return [misto.sekce, misto.popisek].filter(Boolean).join(' › ');
}

/* ---------- nová připomínka (server) ---------- */
/* `relace` = { email, jmeno }, `ted` ISO, `zdroj` 'ostry'|'test'. Vrací
 * { ok, pripominka } nebo { ok:false, chyba }. Číslo přidělí server. */
function pripominkaNova(vstup, relace, ted, zdroj, cislo) {
  const v = vstup && typeof vstup === 'object' && !Array.isArray(vstup) ? vstup : {};
  if (!pripominkaTyp(v.typ)) return { ok: false, chyba: 'Zvolte, co chcete nahlásit (chyba, cena, návrh nebo dotaz).' };
  if (typeof v.text !== 'string') return { ok: false, chyba: 'Popište připomínku vlastními slovy.' };
  const text = _ptxt(v.text);
  if (text.length > PRIPOMINKA_TEXT_MAX) return { ok: false, chyba: 'Text je příliš dlouhý (nejvýš ' + PRIPOMINKA_TEXT_MAX + ' znaků).' };
  if (text.length < PRIPOMINKA_TEXT_MIN) return { ok: false, chyba: 'Napište aspoň krátkou větu (nejméně ' + PRIPOMINKA_TEXT_MIN + ' znaků).' };
  const r = relace || {};
  const kdy = _ptxt(ted, 40);
  const p = {
    id: pripominkaCislo(cislo), cislo: Math.max(1, Math.floor(+cislo) || 1),
    typ: v.typ, text, autor: _ptxt(r.email, 254).toLowerCase(), autorJmeno: _ptxt(r.jmeno, 120).replace(/[<>]/g, ''),
    kdy, zmeneno: kdy, zdroj: zdroj === 'test' ? 'test' : 'ostry',
    stav: 'nova', roadmapa: '', odpoved: '', odpovedKdy: '', odpovedKdo: '', duplicitniS: '',
    odpovedNova: false, prectenoSpravcem: false, snimek: false,
    kontext: pripominkaKontextOciste(v.kontext),
    prubeh: [{ kdy, stav: 'nova', kdo: 'autor', text: '' }],
  };
  return { ok: true, pripominka: p };
}

/* ---------- změna stavu (správce nebo koordinace) ---------- */
/* Akce správce: fronta | uzavrit | odlozit | zamitnout | duplicitni | odpovedet | stav.
 * Koordinace: jen akce 'stav' se stavem resi/test/hotovo/odlozeno/zamitnuto
 * a/nebo roadmapa a odpověď — a jen u připomínky, kterou správce pustil do
 * fronty (stav ≠ nova). Vrací { ok, pripominka } nebo { ok:false, chyba, kod }. */
const PRIPOMINKA_STAVY_KOORDINACE = ['fronta', 'resi', 'test', 'hotovo', 'odlozeno', 'zamitnuto'];
/* RJ (#710-4 / N5, J. V. 22. 11. 2026; mez B257): připomínka UZAVŘENÁ SPRÁVCEM.
 * Uzavřené stavy: hotovo, zamítnuto, duplicitní. Uzavřeno správcem = poslední
 * souvislý úsek průběhu s dnešním stavem nese aspoň jeden záznam správce (RJ N2).
 * Záznam bez průběhu (starší data) = správce (bezpečná výchozí). */
const PRIPOMINKA_UZAVRENE = ['hotovo', 'zamitnuto', 'duplicitni'];
function pripominkaUzavrelSpravce(p) {
  if (!p || !PRIPOMINKA_UZAVRENE.includes(p.stav)) return false;
  const pr = Array.isArray(p.prubeh) ? p.prubeh : [];
  let i = pr.length - 1;
  if (i < 0 || !pr[i] || pr[i].stav !== p.stav) return true;
  /* RJ N2 (revize koordinace): celý poslední úsek s dnešním stavem — stačí jediný
   * záznam správce (uzavřel, nebo potvrdil / odpověděl po uzavření koordinací). */
  for (; i >= 0 && pr[i] && pr[i].stav === p.stav; i--) if (pr[i].kdo !== 'koordinace') return true;
  return false;
}

function pripominkaZmen(stara, zmena, kdo, ted, existujeId) {
  if (!stara || typeof stara !== 'object') return { ok: false, chyba: 'Připomínka nenalezena.', kod: 404 };
  const z = zmena && typeof zmena === 'object' && !Array.isArray(zmena) ? zmena : {};
  const koord = kdo === 'koordinace';
  const p = JSON.parse(JSON.stringify(stara));
  const odpoved = z.odpoved === undefined ? undefined : _ptxt(z.odpoved, PRIPOMINKA_ODPOVED_MAX + 1);
  if (odpoved !== undefined && odpoved.length > PRIPOMINKA_ODPOVED_MAX)
    return { ok: false, chyba: 'Odpověď je příliš dlouhá (nejvýš ' + PRIPOMINKA_ODPOVED_MAX + ' znaků).', kod: 400 };
  let novyStav = null;
  const akce = _ptxt(z.akce, 20);
  if (koord) {
    if (p.stav === 'nova') return { ok: false, chyba: 'Připomínku ještě nepustil správce do fronty oprav.', kod: 403 };
    if (akce && akce !== 'stav') return { ok: false, chyba: 'Klíč koordinace smí měnit jen stav, odpověď a číslo roadmapy.', kod: 403 };
    if (pripominkaUzavrelSpravce(p) && (z.stav !== undefined || z.odpoved !== undefined))
      return { ok: false, chyba: 'Připomínku uzavřel správce — klíč koordinace nemění její stav ani odpověď (jen číslo roadmapy).', kod: 403 };
    if (z.stav !== undefined) {
      if (!PRIPOMINKA_STAVY_KOORDINACE.includes(z.stav)) return { ok: false, chyba: 'Neznámý nebo nepovolený stav.', kod: 400 };
      novyStav = z.stav;
    }
  } else {
    const mapa = { fronta: 'fronta', uzavrit: 'hotovo', odlozit: 'odlozeno', zamitnout: 'zamitnuto', duplicitni: 'duplicitni' };
    if (mapa[akce]) novyStav = mapa[akce];
    else if (akce === 'stav') {
      if (!pripominkaStav(z.stav)) return { ok: false, chyba: 'Neznámý stav.', kod: 400 };
      novyStav = z.stav;
    } else if (akce !== 'odpovedet' && akce !== 'roadmapa') return { ok: false, chyba: 'Neznámá akce.', kod: 400 };
    if (akce === 'uzavrit' && !(odpoved || p.odpoved))
      return { ok: false, chyba: 'Napište odpověď, se kterou připomínku uzavíráte.', kod: 400 };
    if (akce === 'odpovedet' && !odpoved) return { ok: false, chyba: 'Odpověď je prázdná.', kod: 400 };
  }
  /* Rozhodnutí J. V.: odložení a zamítnutí jen se zdůvodněním. Platí pro
   * správce i koordinaci a zdůvodnění musí přijít s tímto krokem. */
  if ((novyStav === 'odlozeno' || novyStav === 'zamitnuto') && novyStav !== p.stav && !odpoved)
    return { ok: false, chyba: 'U odložení a zamítnutí je zdůvodnění povinné — autor ho uvidí.', kod: 400 };
  if (novyStav === 'duplicitni') {
    const s = _ptxt(z.duplicitniS, 12).toUpperCase();
    if (!pripominkaIdPlatne(s) || s === p.id) return { ok: false, chyba: 'Uveďte číslo připomínky, se kterou je duplicitní (P-0000).', kod: 400 };
    if (typeof existujeId === 'function' && !existujeId(s)) return { ok: false, chyba: 'Připomínka ' + s + ' neexistuje.', kod: 400 };
    p.duplicitniS = s;
  }
  if (z.roadmapa !== undefined) {
    const r = _ptxt(z.roadmapa, 8);
    if (r && !PRIPOMINKA_ROADMAPA_TVAR.test(r)) return { ok: false, chyba: 'Číslo roadmapy má tvar #123.', kod: 400 };
    p.roadmapa = r ? '#' + r.replace(/^#/, '') : '';
  }
  const kdy = _ptxt(ted, 40);
  const zmenaStavu = novyStav && novyStav !== p.stav;
  if (zmenaStavu) p.stav = novyStav;
  if (odpoved) {
    p.odpoved = odpoved; p.odpovedKdy = kdy; p.odpovedKdo = koord ? 'koordinace' : 'správce';
  }
  /* Autor dostane upozornění na novou odpověď i na posun stavu. */
  if (odpoved || zmenaStavu) p.odpovedNova = true;
  if (zmenaStavu || odpoved || z.roadmapa !== undefined) {
    p.zmeneno = kdy;
    p.prubeh = (Array.isArray(p.prubeh) ? p.prubeh : []).concat([{ kdy, stav: p.stav,
      kdo: koord ? 'koordinace' : 'správce', text: odpoved ? odpoved.slice(0, 300) : '' }]).slice(-PRIPOMINKA_PRUBEH_MAX);
  }
  return { ok: true, pripominka: p };
}

/* ---------- pohledy ---------- */
/* Co smí vidět autor: bez kontextu, snímku, interních příznaků a roadmapy. */
function pripominkaProAutora(p) {
  if (!p) return null;
  return { id: p.id, typ: p.typ, text: p.text, kdy: p.kdy, zmeneno: p.zmeneno, stav: p.stav,
    odpoved: p.odpoved || '', odpovedKdy: p.odpovedKdy || '', odpovedNova: !!p.odpovedNova,
    duplicitniS: p.duplicitniS || '',
    prubeh: (p.prubeh || []).map(x => ({ kdy: x.kdy, stav: x.stav })) };
}
/* Označené místo pro koordinaci (N1 revize 22. 11. 2026): nadpis okna ani
 * obsah prvku ne (cena, jméno zákazníka) — jen popisek ze ŠTÍTKU pole (label,
 * placeholder; NN: ne title ani aria-label, ty mohou nést jméno zákazníka bez
 * číslic) a jen bez číslic a zavináče. Jinak prázdno; zbývá obrazovka a selektor.
 * Záznamy z doby před NN (zdroj 'popis' = i title / aria) ke koordinaci nejdou. */
function pripominkaMistoProKoordinaci(m) {
  if (!m || m.zdroj !== 'stitek') return '';
  const t = _ptxt(m.popisek, 160);
  return /[0-9@]/.test(t) ? '' : t;
}
/* Selektor pro koordinaci (NN, zbytek N1): jen STRUKTURA — značky
 * a pořadí (`div > td:nth-of-type(2)`); články s id (`#…`) vypadnou, protože
 * id bývá odvozené z dat (klíč zákazníka, číslo zakázky). Cokoli jiného než
 * holá značka s nepovinným `:nth-of-type(n)` se zahodí. */
function pripominkaSelektorProKoordinaci(sel) {
  return String(sel || '').split('>').map(x => x.trim())
    .filter(x => /^[a-z][a-z0-9]{0,15}(:nth-of-type\([0-9]{1,4}\))?$/.test(x)).join(' > ').slice(0, 300);
}
/* Co smí vidět koordinace (B257): žádný autor, zakázka, pole ani snímek. */
function pripominkaProKoordinaci(p) {
  if (!p) return null;
  const k = p.kontext || {};
  return { id: p.id, typ: p.typ, text: p.text, kdy: p.kdy, zmeneno: p.zmeneno, zdroj: p.zdroj, stav: p.stav,
    roadmapa: p.roadmapa || '', odpoved: p.odpoved || '', duplicitniS: p.duplicitniS || '',
    kontext: { obrazovka: k.obrazovka || '', misto: pripominkaMistoProKoordinaci(k.misto),
      selektor: pripominkaSelektorProKoordinaci(k.misto && k.misto.selektor), verze: k.verze || '' },
    prubeh: (p.prubeh || []).map(x => ({ kdy: x.kdy, stav: x.stav })) };
}
function pripominkaKrok(stav) { const s = pripominkaStav(stav); return s ? s.krok : 0; }
function pripominkaOranzove(stav) { const s = pripominkaStav(stav); return !!(s && s.oranzove); }
function pripominkyNovychOdpovedi(seznam) { return (seznam || []).filter(p => p && p.odpovedNova).length; }
function pripominkyNeprectenych(seznam) { return (seznam || []).filter(p => p && !p.prectenoSpravcem).length; }

function _pnorm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function pripominkyFiltruj(seznam, filtr, zdroj, hledej) {
  const f = PRIPOMINKA_FILTRY.find(x => x.id === filtr) || PRIPOMINKA_FILTRY.find(x => x.id === 'vse');
  const slova = _pnorm(hledej).split(/\s+/).filter(Boolean);
  return (seznam || []).filter(p => {
    if (!p) return false;
    if (f.stavy && !f.stavy.includes(p.stav)) return false;
    if (zdroj === 'ostry' && p.zdroj !== 'ostry') return false;
    if (zdroj === 'test' && p.zdroj !== 'test') return false;
    if (slova.length) {
      const t = _pnorm([p.id, p.text, p.autor, p.autorJmeno, p.roadmapa, p.odpoved,
        p.kontext && p.kontext.obrazovka, p.kontext && p.kontext.zakazka && p.kontext.zakazka.cislo].join(' '));
      if (!slova.every(s => t.includes(s))) return false;
    }
    return true;
  }).sort((a, b) => String(b.kdy).localeCompare(String(a.kdy)));
}
function pripominkyPocty(seznam, zdroj) {
  const o = {};
  PRIPOMINKA_FILTRY.forEach(f => { o[f.id] = pripominkyFiltruj(seznam, f.id, zdroj, '').length; });
  return o;
}
/* Uchovávání vyřízených: vrací id záznamů ke smazání (uzavřené a neměněné
 * déle než `dni`). 0 = uchovávat navždy. */
function pripominkyKSmazani(seznam, dni, tedMs) {
  const d = Math.floor(+dni);
  if (!Number.isFinite(d) || d <= 0) return [];
  const mez = tedMs - d * 86400000;
  return (seznam || []).filter(p => {
    const s = pripominkaStav(p && p.stav);
    const t = Date.parse(p && (p.zmeneno || p.kdy));
    if (p && p.typ === 'pipedrive' && !(s && s.uzavreno)) return false;   // #857 P8: otevřené zrcadlo nikdy
    return s && s.uzavreno && Number.isFinite(t) && t < mez;
  }).map(p => p.id);
}
/* Obnova ze zálohy: záznam projde tvarovou kontrolou a očistou. */
function pripominkaObnovaOciste(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  if (v.typ === 'pipedrive') return pripominkaSystemovaObnova(v);   // #857 PN1: jen se zrcadlem 'system'
  if (!pripominkaIdPlatne(v.id) || !pripominkaTyp(v.typ) || !pripominkaStav(v.stav)) return null;
  const r = pripominkaNova({ typ: v.typ, text: typeof v.text === 'string' && v.text.length >= PRIPOMINKA_TEXT_MIN ? v.text : String(v.text || '') + ' (obnoveno)',
    kontext: v.kontext }, { email: v.autor, jmeno: v.autorJmeno }, v.kdy, v.zdroj, +String(v.id).slice(2));
  if (!r.ok) return null;
  const p = r.pripominka;
  p.stav = v.stav; p.zmeneno = _ptxt(v.zmeneno, 40) || p.kdy;
  const rm = _ptxt(v.roadmapa, 8); p.roadmapa = PRIPOMINKA_ROADMAPA_TVAR.test(rm) ? '#' + rm.replace(/^#/, '') : '';
  p.odpoved = _ptxt(v.odpoved, PRIPOMINKA_ODPOVED_MAX); p.odpovedKdy = _ptxt(v.odpovedKdy, 40);
  p.odpovedKdo = v.odpovedKdo === 'koordinace' ? 'koordinace' : (p.odpoved ? 'správce' : '');
  p.duplicitniS = pripominkaIdPlatne(v.duplicitniS) ? v.duplicitniS : '';
  p.odpovedNova = !!v.odpovedNova; p.prectenoSpravcem = !!v.prectenoSpravcem; p.snimek = false;
  p.prubeh = (Array.isArray(v.prubeh) ? v.prubeh : []).slice(-PRIPOMINKA_PRUBEH_MAX).map(x => ({
    kdy: _ptxt(x && x.kdy, 40), stav: pripominkaStav(x && x.stav) ? x.stav : p.stav,
    kdo: ['autor', 'správce', 'koordinace'].includes(x && x.kdo) ? x.kdo : 'správce', text: _ptxt(x && x.text, 300) }));
  return p;
}
/* ---------- ZRCADLO „Pipedrive – nepřeneseno“ (#857 PN1, návrh § 4) ----------
 * Systémová připomínka typu `pipedrive` je jen ZRCADLO záznamu u zakázky
 * (zak.pdNeprenes, zdroj pravdy) — zakládá a mění ji JEN server
 * (netlify/lib/pd_neprenes.mjs). Typ není v PRIPOMINKA_TYPY: z aplikace ho
 * poslat nejde (pripominkaNova → 400), správce ani koordinace jeho stav nemění.
 * Autor je pevně 'system' (mimo tvar e-mailu — účet s tímto jménem založit nejde),
 * `vlastnik` = autor zakázky (obchodník vidí svoje, vedoucí a administrátor
 * všechny). Text je pevná šablona bez cen, hodnot polí, osob a údajů z Pipedrive. */
const PRIPOMINKA_TYP_PIPEDRIVE = { id: 'pipedrive', ikona: '⇄', nazev: 'Pipedrive – nepřeneseno', popis: 'zápis do Pipedrive neproběhl', system: true };
const PRIPOMINKA_AUTOR_SYSTEM = 'system';
const PRIPOMINKA_PN_STAV = { otevreny: 'nova', dohran: 'hotovo', zrusen: 'zamitnuto' };
const _PN_DRUHY = ['odeslani', 'prodej', 'organizace', 'kontakty', 'faze', 'odkaz', 'zakaznik'];
function pripominkaJePipedrive(p) { return !!(p && p.typ === 'pipedrive' && p.autor === PRIPOMINKA_AUTOR_SYSTEM); }
function _pnZrcadloPn(u) {
  const x = u && typeof u === 'object' ? u : {};
  return {
    id: /^PN-\d{1,6}$/.test(String(x.id || '')) ? String(x.id) : '',
    soubor: _ptxt(x.soubor, 200), cisloZakazky: _ptxt(x.cisloZakazky, 120),
    druh: _PN_DRUHY.includes(x.druh) ? x.druh : '', duvod: _ptxt(x.duvod, 20).replace(/[^A-Za-z-]/g, ''),
    varianta: _ptxt(x.varianta, 80), cislo: _ptxt(x.cislo, 120), deal: /^[1-9]\d{0,11}$/.test(String(x.deal || '')) ? String(x.deal) : '',
    pocet: Math.max(1, Math.min(9999, Math.floor(+x.pocet) || 1)), kdy: _ptxt(x.kdy, 40),
  };
}
/* Nové zrcadlo. udaj = { pn: {…}, text, vlastnik }. */
function pripominkaSystemova(udaj, ted, zdroj, cislo) {
  const u = udaj && typeof udaj === 'object' ? udaj : {};
  const pn = _pnZrcadloPn(u.pn);
  if (!pn.id || !pn.druh || !pn.soubor) return { ok: false, chyba: 'Zrcadlo nemá číslo záznamu, druh nebo zakázku.' };
  const text = _ptxt(u.text, 600);
  if (text.length < PRIPOMINKA_TEXT_MIN) return { ok: false, chyba: 'Zrcadlo nemá text.' };
  const kdy = _ptxt(ted, 40);
  const vl = _ptxt(u.vlastnik, 254).toLowerCase();
  return { ok: true, pripominka: {
    id: pripominkaCislo(cislo), cislo: Math.max(1, Math.floor(+cislo) || 1),
    typ: 'pipedrive', text, autor: PRIPOMINKA_AUTOR_SYSTEM, autorJmeno: 'Kalkulátor', vlastnik: /@/.test(vl) ? vl : '',
    kdy, zmeneno: kdy, zdroj: zdroj === 'test' ? 'test' : 'ostry',
    roadmapa: '', stav: 'nova', odpoved: '', odpovedKdy: '', odpovedKdo: '', duplicitniS: '',
    odpovedNova: false, prectenoSpravcem: false, snimek: false, kontext: pripominkaKontextOciste({}), pn,
    prubeh: [{ kdy, stav: 'nova', kdo: 'system', text: '' }],
  } };
}
/* Srovnání zrcadla se záznamem (stav, počet, text). Vrací null = beze změny. */
function pripominkaSystemovaSrovnej(p, stavZaznamu, udaj, ted) {
  if (!pripominkaJePipedrive(p)) return null;
  const cil = PRIPOMINKA_PN_STAV[stavZaznamu];
  if (!cil) return null;
  const u = udaj && typeof udaj === 'object' ? udaj : {};
  const pn = Object.assign({}, p.pn || {}, _pnZrcadloPn(Object.assign({}, p.pn || {}, u.pn || {})));
  const text = u.text ? _ptxt(u.text, 600) : p.text;
  const vl = u.vlastnik !== undefined ? (/@/.test(String(u.vlastnik)) ? _ptxt(u.vlastnik, 254).toLowerCase() : '') : p.vlastnik;
  if (p.stav === cil && JSON.stringify(p.pn) === JSON.stringify(pn) && p.text === text && p.vlastnik === vl) return null;
  const n = JSON.parse(JSON.stringify(p));
  const kdy = _ptxt(ted, 40);
  if (n.stav !== cil) n.prubeh = (Array.isArray(n.prubeh) ? n.prubeh : []).concat([{ kdy, stav: cil, kdo: 'system', text: '' }]).slice(-PRIPOMINKA_PRUBEH_MAX);
  n.stav = cil; n.pn = pn; n.text = text; n.vlastnik = vl; n.zmeneno = kdy;
  return n;
}
/* Kdo zrcadlo vidí (návrh § 4, P6): obchodník jen podle `vlastnik`, vedoucí
 * a administrátor všechna. Ostatní typy připomínek se tím nemění. */
function pripominkaPnVidi(p, relace) {
  if (!pripominkaJePipedrive(p)) return false;
  const r = relace || {};
  if (r.role === 'Administrátor' || r.role === 'Vedoucí' || r.role === 'Vedoucí obchodu') return true;
  const e = String(r.email || '').trim().toLowerCase();
  return !!e && p.vlastnik === e;
}
/* Pohled na zrcadlo pro obchodníka a vedoucího — bez kontextu a snímku. */
function pripominkaPnPohled(p) {
  if (!pripominkaJePipedrive(p)) return null;
  return { id: p.id, typ: p.typ, text: p.text, kdy: p.kdy, zmeneno: p.zmeneno, vlastnik: p.vlastnik || '', stav: p.stav,
    pn: Object.assign({}, p.pn || {}), prubeh: (p.prubeh || []).map(x => ({ kdy: x.kdy, stav: x.stav })) };
}
function pripominkaSystemovaObnova(v) {
  if (!v || typeof v !== 'object' || v.typ !== 'pipedrive' || v.autor !== PRIPOMINKA_AUTOR_SYSTEM || !pripominkaIdPlatne(v.id)
    || !pripominkaStav(v.stav)) return null;
  const r = pripominkaSystemova({ pn: v.pn, text: v.text, vlastnik: v.vlastnik }, _ptxt(v.kdy, 40), v.zdroj, +String(v.id).slice(2));
  if (!r.ok) return null;
  const p = r.pripominka;
  p.stav = ['nova', 'hotovo', 'zamitnuto'].includes(v.stav) ? v.stav : 'nova';
  p.zmeneno = _ptxt(v.zmeneno, 40) || p.kdy; p.prectenoSpravcem = !!v.prectenoSpravcem;
  p.prubeh = (Array.isArray(v.prubeh) ? v.prubeh : []).slice(-PRIPOMINKA_PRUBEH_MAX).map(x => ({
    kdy: _ptxt(x && x.kdy, 40), stav: pripominkaStav(x && x.stav) ? x.stav : p.stav, kdo: 'system', text: '' }));
  return p;
}

/* Text e-mailu správci (připravený; aplikace e-maily zatím neodesílá). */
function pripominkaEmailText(p) {
  const t = pripominkaTyp(p.typ);
  return { predmet: 'Nová připomínka ' + p.id + ' (' + (t ? t.nazev : p.typ) + ')',
    telo: 'Nová připomínka ' + p.id + ' od ' + (p.autorJmeno || p.autor) + '.\n\n' + p.text
      + '\n\nOtevřete Nastavení → Připomínky.' };
}

if (typeof module !== 'undefined')
  module.exports = { PRIPOMINKA_TYPY, PRIPOMINKA_STAVY, PRIPOMINKA_KROKY, PRIPOMINKA_FILTRY, PRIPOMINKA_ZDROJE,
    PRIPOMINKA_ROLE, PRIPOMINKA_TEXT_MIN, PRIPOMINKA_TEXT_MAX, PRIPOMINKA_ODPOVED_MAX, PRIPOMINKA_SNIMEK_MAX,
    PRIPOMINKA_KONTEXT_MAX, PRIPOMINKA_LIMIT_DEN, PRIPOMINKA_LIMIT_DEN_MAX, PRIPOMINKA_UCHOVAT_DNI,
    PRIPOMINKA_ID_TVAR, PRIPOMINKA_STAVY_KOORDINACE, PRIPOMINKA_ZNACKA_TVARY, PRIPOMINKA_ZNACKY_MAX, PRIPOMINKA_ZNACKA_MIN,
    pripominkaZnackyZkontroluj, pripominkaZnackaZTahu, pripominkaZnackySvg, pripominkaZnackyText, PRIPOMINKA_UZAVRENE, pripominkaUzavrelSpravce,
    pripominkaTyp, pripominkaStav, pripominkaCislo, pripominkaIdPlatne, pripominkaTextStaci, pripominkaLzeOdeslat,
    pripominkyNastaveniVychozi, pripominkyNastaveniOciste, pripominkySmiOdesilat, pripominkaSnimekZkontroluj,
    pripominkaKontextOciste, pripominkaMistoPopis, pripominkaMistoProKoordinaci, pripominkaSelektorProKoordinaci, pripominkaNova, pripominkaZmen, pripominkaProAutora,
    pripominkaProKoordinaci, pripominkaKrok, pripominkaOranzove, pripominkyNovychOdpovedi, pripominkyNeprectenych,
    pripominkyFiltruj, pripominkyPocty, pripominkyKSmazani, pripominkaObnovaOciste, pripominkaEmailText,
    PRIPOMINKA_TYP_PIPEDRIVE, PRIPOMINKA_AUTOR_SYSTEM, PRIPOMINKA_PN_STAV, pripominkaJePipedrive, pripominkaSystemova,
    pripominkaSystemovaSrovnej, pripominkaPnVidi, pripominkaPnPohled, pripominkaSystemovaObnova };
