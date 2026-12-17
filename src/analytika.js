/* ============================================================
 * ANALYTIKA UŽÍVÁNÍ (#25 čas kalkulací, #26 heat mapa, #27 čísla provozu)
 * 17. 8. 2026, rozhodnutí J. V.
 *
 * ZÁSADY (neporušovat):
 *  1. Ukládají se VÝHRADNĚ AGREGÁTY — součty za všechny uživatele za den.
 *     Nikdy se neukládá, KDO co udělal; z dat nejde zpětně dohledat chování
 *     jednotlivce. Jediná výjimka je čas u zakázky (#25) — váže se
 *     k ZAKÁZCE, ne ke jménu, a vidí ho jen administrátor.
 *  2. Klíč prvku nesmí nést data zakázky: argumenty volání (identifikátory
 *     variant, jména zákazníků) se zahazují — viz analytikaKlic.
 *  3. Čas = jen aktivní práce. Mezera delší než ANALYTIKA_NECINNOST_MS
 *     (2 minuty, rozhodnutí 17. 8.) se nepočítá — otevřené okno není práce.
 *  4. Retence 24 měsíců (rozhodnutí 17. 8.); starší dny server maže.
 *  5. Analytika NEJDE do záloh (rozhodnutí 17. 8.) — statistika není
 *     obchodní dílo a zálohy mají zůstat malé.
 *  6. Vidí a ovládá jen Administrátor; vypínač je globální.
 *
 * Tenhle soubor je ČISTÁ LOGIKA (běží v prohlížeči, v Node testech i na
 * serveru přes jadro_moduly.cjs) — žádný DOM. Sběr událostí z rozhraní
 * dělá ui/analytika_ui.js, server netlify/functions/analytika.mjs.
 * ============================================================ */

/* GDPR text ČEKÁ NA PRÁVNÍKA (rozhodnutí 17. 8. 2026). Dokud je konstanta
 * prázdná, aplikace nikde nic nezobrazuje (žádná lišta, žádný odkaz).
 * Po odsouhlasení právníkem se sem vloží schválené znění — nic víc. */
const ANALYTIKA_GDPR_TEXT = '';

const ANALYTIKA_NECINNOST_MS = 2 * 60 * 1000;   // 2 minuty bez interakce = pauza
const ANALYTIKA_MAX_KLICU = 400;                // strop mapy na den (ochrana úložiště)
const ANALYTIKA_RETENCE_MESICU = 24;            // denní agregáty se drží 24 měsíců

/* ---------- klíč prvku ----------
 * „zalozka|TAG|popis". Popis je onclick/oninput prvku NEBO text tlačítka;
 * všechno od první „(“ do konce se nahrazuje „(…)“ — argumenty volání nesou
 * identifikátory variant a jména, a ta do analytiky NESMÍ.
 * B89 (hloubkový test 24. 9. 2026, #347): do 15. 10. 2026 se nahrazoval jen
 * úsek do PRVNÍ „)“ — závorka uvnitř řetězce („Bytový dům (Praha) Novák“)
 * nebo vnořené volání nechaly zbytek argumentu v klíči. */
function analytikaKlic(zalozka, tag, popis) {
  let p = String(popis == null ? '' : popis)
    .replace(/\([\s\S]*$/, '(…)')               // zahodit argumenty volání (vč. zbytku)
    .replace(/\s+/g, ' ').trim();
  if (!p) p = '?';
  if (p.length > 80) p = p.slice(0, 80);
  return String(zalozka) + '|' + String(tag) + '|' + p;
}

/* ---------- denní agregát ---------- */
function analytikaNovyDen() {
  return {
    kliky: {},          // klíč prvku → počet kliknutí
    zdrz: {},           // klíč prvku → sekundy soustředění (focus) na prvku
    zalozky: {},        // záložka → počet otevření
    pocty: { zakazky: 0, kalkulace: 0, tiskyWord: 0, tiskyNahled: 0, prihlaseni: 0, chyby: 0 },
    /* Počty PO UŽIVATELÍCH (20. 8. 2026, zadání J. V.: „přidej možnost
     * filtrování užívání dle uživatele"). Mapa e-mail → tytéž počty.
     *
     * POZOR — tohle je vědomý ústup od zásady 1 v hlavičce souboru.
     * Do 20. 8. platilo, že z dat nejde dohledat chování jednotlivce; teď
     * u ŠESTI POČÍTADEL jde (kolik kdo založil zakázek, kolik vytiskl,
     * kolikrát se přihlásil). Rozsah je schválně co nejmenší:
     *   • klíče prvků (kliky), zdržení a otevřené záložky zůstávají
     *     ANONYMNÍ — heat mapa ani „nejpoužívanější prvky" se k člověku
     *     nepřiřazují,
     *   • atribuci dělá SERVER z přihlášené relace; klient svůj e-mail
     *     do dávky neposílá a nemůže ho tedy ani podvrhnout,
     *   • vypínač sběru platí i na tohle.
     * Než se to zapne pro celou firmu, patří to do informačního textu
     * pro zaměstnance (ANALYTIKA_GDPR_TEXT, pořád čeká na právníka):
     * anonymní souhrn a jmenný přehled jsou dvě různé věci. */
    poUzivateli: {},
  };
}

/* Prázdná sada počítadel pro jednoho uživatele.
 *
 * Od 31. 8. 2026 nese uživatel i ZÁLOŽKY a PRVKY (zadání J. V.: „analytika na
 * uživatele nefunguje, zobrazují se souhrnné informace"). Do té doby byly
 * obojí jen v anonymním souhrnu, takže filtr uživatele u nich nic nezměnil.
 * Je to vědomé rozšíření toho, co se o zaměstnancích ukládá — patří k němu
 * informační text pro zaměstnance (#160). */
function analytikaNovePocty() {
  return { zakazky: 0, kalkulace: 0, tiskyWord: 0, tiskyNahled: 0, prihlaseni: 0, chyby: 0,
           zalozky: {}, kliky: {} };
}

/* Přičtení mapy klíč→počet (záložky, prvky) do cílové mapy uživatele. */
/* PROTOTYPOVÉ KLÍČE (B81, audit 9. 9. 2026; opraveno 13. 10. 2026). Klíče
 * map (prvek, záložka, e-mail, číslo zakázky) posílá klient. „constructor"
 * našel v prázdné mapě funkci Object — počítadlo se slilo do textu
 * „function Object()…1" a `pocty.constructor` prošlo jako známé počítadlo;
 * „__proto__" zapisoval do prototypu místo do mapy. Takové klíče se
 * zahazují a existence se ptá jen na vlastní vlastnosti. */
const ANALYTIKA_PROTO = ['__proto__', 'constructor', 'prototype'];
/* Strop počtu zakázek s měřeným časem (`cas/<číslo>`, B35). Firma založí
 * pár set zakázek ročně; 5 000 je rezerva na roky a ještě se vejde do
 * jednoho souhrnu. */
const ANALYTIKA_MAX_CASU = 5000;
function analytikaKlicPovolen(k) { return ANALYTIKA_PROTO.indexOf(String(k)) < 0; }

/* ---------- čas nad kalkulacemi po uživatelích (#922 AN1) ----------
 * Rozhodnutí J. V. 16. 12. 2026 (karta „Po uživatelích od teď, bez textu"):
 * k času zakázky `cas/<číslo>` = { ock, proj } se od nasazení přičítá i rozpad
 * `poUzivateli` = { e-mail: { ock, proj } }. E-mail bere SERVER z přihlášené
 * relace (klient ho neposílá, nejde podvrhnout). Čas z doby před nasazením
 * rozpad nemá — zůstane „nepřiřazený" (jen v souhrnu zakázky). Vidí jen
 * administrátor (GET souhrn). Strop počtu účtů u jedné zakázky je pojistka. */
const ANALYTIKA_MAX_UZIV_CAS = 100;
/* #926 bod 2 (#927 SA6, J. V. kartou 17. 12. 2026 „12 měsíců"): čas účtu
 * u zakázky nese `den` posledního přičtení; rozpad účtu se smaže 12 měsíců
 * po něm. Součet zakázky { ock, proj } zůstává. Záznamy z doby před retencí
 * (bez `den`) se počítají ode dne nasazení #922 (16. 12. 2026). */
const ANALYTIKA_RETENCE_UZIV_MESICU = 12;
const ANALYTIKA_UZIV_CAS_OD = '2026-12-16';
const _analytikaDen = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) ? d : '';
/* Hranice „před N měsíci" ke dni RRRR-MM-DD ('' = neplatný den). */
function analytikaHranice(dnesIso, mesicu) {
  const [r, m, d] = String(dnesIso).split('-').map(Number);
  if (!r || !m) return '';
  let hranR = r, hranM = m - mesicu;
  while (hranM <= 0) { hranM += 12; hranR--; }
  return hranR + '-' + String(hranM).padStart(2, '0') + '-' + String(d || 1).padStart(2, '0');
}
/* `dnes` (RRRR-MM-DD, volitelný): den přičtení a zároveň retence rozpadu. */
function analytikaCasPricti(stary, ock, proj, email, dnes) {
  const s = (stary && typeof stary === 'object') ? stary : {};
  const ven = { ock: (+s.ock || 0) + (+ock || 0), proj: (+s.proj || 0) + (+proj || 0) };
  const pu = {};
  const stUz = (s.poUzivateli && typeof s.poUzivateli === 'object' && !Array.isArray(s.poUzivateli)) ? s.poUzivateli : {};
  Object.keys(stUz).forEach(e => {
    if (!analytikaKlicPovolen(e)) return;
    const c = stUz[e] || {};
    const den = _analytikaDen(c.den) || ANALYTIKA_UZIV_CAS_OD;
    pu[e] = { ock: +c.ock || 0, proj: +c.proj || 0, den };
  });
  const dnesD = _analytikaDen(dnes);
  const hranice = dnesD ? analytikaHranice(dnesD, ANALYTIKA_RETENCE_UZIV_MESICU) : '';
  if (hranice) Object.keys(pu).forEach(k => { if (pu[k].den < hranice) delete pu[k]; });
  const e = String(email || '').trim().toLowerCase();
  if (e && analytikaKlicPovolen(e) && (Object.prototype.hasOwnProperty.call(pu, e) || Object.keys(pu).length < ANALYTIKA_MAX_UZIV_CAS)) {
    const c = pu[e] || (pu[e] = { ock: 0, proj: 0, den: dnesD || ANALYTIKA_UZIV_CAS_OD });
    c.ock += (+ock || 0); c.proj += (+proj || 0);
    if (dnesD) c.den = dnesD;
  }
  if (Object.keys(pu).length) ven.poUzivateli = pu;
  return ven;
}
/* Mapa číslo zakázky → { ock, proj } pro tabulku času: bez výběru součty za
 * všechny, s vybraným uživatelem jen jeho čas a jen zakázky, kde nějaký má. */
function analytikaCasyUzivatele(casy, email) {
  const ven = {};
  const e = String(email || '').trim().toLowerCase();
  Object.keys(casy || {}).forEach(z => {
    const c = casy[z] || {};
    if (!e) { ven[z] = { ock: +c.ock || 0, proj: +c.proj || 0 }; return; }
    const u = c.poUzivateli && Object.prototype.hasOwnProperty.call(c.poUzivateli, e) ? c.poUzivateli[e] : null;
    if (u && ((+u.ock || 0) + (+u.proj || 0)) > 0) ven[z] = { ock: +u.ock || 0, proj: +u.proj || 0 };
  });
  return ven;
}
/* E-maily, které mají změřený čas (doplní rozbalovací filtr). */
function analytikaCasUcty(casy) {
  const m = {};
  Object.keys(casy || {}).forEach(z => Object.keys((casy[z] && casy[z].poUzivateli) || {}).forEach(e => { m[e] = 1; }));
  return Object.keys(m).sort();
}
const analytikaMa = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function analytikaPrictiMapu(cil, zdroj) {
  if (!cil || !zdroj || typeof zdroj !== 'object') return cil;
  Object.entries(zdroj).forEach(([k, n]) => {
    const klic = analytikaKlicOrez(k);             // B175: i prvky po uživatelích
    if (!klic || !analytikaKlicPovolen(klic)) return;
    cil[klic] = (analytikaMa(cil, klic) ? (+cil[klic] || 0) : 0) + analytikaCislo(n);
  });
  return cil;
}

/* Přičte počty jedné dávky konkrétnímu uživateli. Volá SERVER, který jediný
 * ví, kdo je přihlášený (viz poznámka výše). E-mail se ořízne, ať do klíče
 * nemůže proniknout nic dlouhého. */
function analytikaPrictiUzivateli(den, email, pocty, davka) {
  const e = String(email || '').trim().toLowerCase().slice(0, 120);
  if (!e || !den) return den;
  if (!den.poUzivateli || typeof den.poUzivateli !== 'object') den.poUzivateli = {};
  const cil = den.poUzivateli[e] || (den.poUzivateli[e] = analytikaNovePocty());
  if (!cil.zalozky || typeof cil.zalozky !== 'object') cil.zalozky = {};   // starší záznamy
  if (!cil.kliky || typeof cil.kliky !== 'object') cil.kliky = {};
  Object.entries(pocty || {}).forEach(([k, n]) => {
    if (typeof cil[k] === 'number') cil[k] += analytikaCislo(n);   // B8: nezáporné, se stropem
  });
  /* Záložky a prvky z TÉŽE dávky. Bere se očištěná dávka (B8), ne to, co
   * poslal klient v `poUzivateli` — atribuci dělá pořád jen server. */
  if (davka && typeof davka === 'object') {
    analytikaPrictiMapu(cil.zalozky, davka.zalozky);
    analytikaPrictiMapu(cil.kliky, davka.kliky);
  }
  return den;
}

/* Souhrn pro jednoho uživatele (nebo pro všechny, když je e-mail prázdný). */
function analytikaPoctyUzivatele(den, email) {
  if (!email) {
    const p = (den && den.pocty) || analytikaNovePocty();
    /* Bez filtru se ukazuje souhrn — záložky a prvky má den vlastní. */
    return Object.assign({}, analytikaNovePocty(), p,
      { zalozky: (den && den.zalozky) || {}, kliky: (den && den.kliky) || {} });
  }
  const u = den && den.poUzivateli && den.poUzivateli[String(email).toLowerCase()];
  return u ? Object.assign(analytikaNovePocty(), u) : analytikaNovePocty();
}

/* Řada po měsících pro tabulku „Vývoj po měsících" (#922 AN1, 16. 12. 2026):
 * s vybraným uživatelem počty z jeho rozpadu `poUzivateli` v každém měsíci,
 * bez výběru souhrn. Dřív tabulka brala vždy souhrn za všechny, takže se
 * filtrem neměnila a s přehledem nahoře si odporovala (hlášeno J. V.). */
function analytikaMesiceUzivatele(poMesicich, email) {
  const ven = {};
  Object.keys(poMesicich || {}).sort().forEach(m => {
    const p = analytikaPoctyUzivatele(poMesicich[m], email);
    ven[m] = { zakazky: p.zakazky, kalkulace: p.kalkulace, tiskyWord: p.tiskyWord,
               tiskyNahled: p.tiskyNahled, prihlaseni: p.prihlaseni, chyby: p.chyby };
  });
  return ven;
}

/* Seznam e-mailů, které v datech vůbec figurují (pro rozbalovací filtr). */
function analytikaUzivatele(den) {
  return Object.keys((den && den.poUzivateli) || {}).sort();
}

/* ---------- očista dávky od klienta (bezpečnostní audit 22. 8. 2026, B8) ----
 *
 * Dávka analytiky přichází z prohlížeče a server ji do té doby přičítal, jak
 * přišla: záporné číslo ubíralo, řetězec „otrávil" součet (0 + 'AAA' je
 * řetězec a další sčítání už nic nespočítá), klíč mohl mít stovky kilobajtů
 * a mapa záložek neměla strop. Tady se každé číslo ořízne na nezáporné celé
 * číslo s rozumným stropem za dávku a každý klíč na ANALYTIKA_MAX_KLIC_ZNAKU
 * znaků; strop počtu klíčů (ANALYTIKA_MAX_KLICU) platí pro všechny tři mapy.
 * Rozpad po uživatelích (`poUzivateli`) z dávky klienta server ZAHAZUJE —
 * atribuci dělá sám z relace (analytikaPrictiUzivateli), viz analytika.mjs. */
const ANALYTIKA_MAX_KLIC_ZNAKU = 120;
const ANALYTIKA_MAX_HODNOTA = 1e6;                // za dávku; víc není měření, ale útok
function analytikaCislo(n) {
  /* NN B243: jen číslo nebo text — objekt (`{"valueOf":1,"toString":1}`) dřív
   * shodil převod `+n` výjimkou a funkce vrátila 500. */
  if (typeof n !== 'number' && typeof n !== 'string') return 0;
  const x = Math.round(+n);
  if (!isFinite(x) || x <= 0) return 0;
  return Math.min(x, ANALYTIKA_MAX_HODNOTA);
}
/* Klíč prvku od klienta se očistí TÍMŽ pravidlem jako v analytikaKlic
 * (B175, audit 15. 10. 2026, dávka H1): vše od první „(“ se nahradí „(…)“.
 * Do v15.10.2 klient nechával v klíči zbytek argumentu (B89) a server ho
 * jen ořízl na délku — jména zákazníků z té doby by se jinak slévala dál
 * (souhrny za období, nový zápis dne). Klíč, který už očištěný je, se
 * nezmění (idempotentní), záložky závorky nenesou. */
function analytikaKlicOrez(k) {
  return String(k == null ? '' : k).replace(/\([\s\S]*$/, '(…)').slice(0, ANALYTIKA_MAX_KLIC_ZNAKU);
}
/* Co smí z dávky klienta do slití: jmenovitě, bez `poUzivateli`. */
function analytikaDavkaOcisti(den) {
  const d = (den && typeof den === 'object') ? den : {};
  const jenObjekt = (o) => (o && typeof o === 'object' && !Array.isArray(o)) ? o : {};
  return { kliky: jenObjekt(d.kliky), zdrz: jenObjekt(d.zdrz),
           zalozky: jenObjekt(d.zalozky), pocty: jenObjekt(d.pocty) };
}

/* přičtení do mapy se stropem — přeteklé klíče se slévají do „…ostatní",
 * aby rozbitý klient nemohl denní záznam nafouknout do nekonečna */
function analytikaDoMapy(mapa, klic, kolik) {
  if (!analytikaKlicPovolen(klic)) return;
  const k = (!analytikaMa(mapa, klic) && Object.keys(mapa).length >= ANALYTIKA_MAX_KLICU)
    ? '…ostatni' : klic;
  mapa[k] = (analytikaMa(mapa, k) ? (mapa[k] || 0) : 0) + kolik;
}

function analytikaPridej(den, u) {
  if (!u) return den;
  if (u.typ === 'klik' && u.klic) analytikaDoMapy(den.kliky, u.klic, u.n || 1);
  else if (u.typ === 'zdrz' && u.klic) analytikaDoMapy(den.zdrz, u.klic, +u.sek || 0);
  else if (u.typ === 'zalozka' && u.tab) analytikaDoMapy(den.zalozky, u.tab, 1);
  else if (u.typ === 'pocet' && u.co && analytikaMa(den.pocty, u.co)) den.pocty[u.co]++;
  return den;                                    // neznámý typ se tiše ignoruje
}

/* slití dvou denních agregátů (server přičítá dávku klienta k uloženému dni);
 * snese chybějící části — starší záznamy nemusí znát novější počítadla */
function analytikaSlij(a, b) {
  const v = analytikaNovyDen();
  [a || {}, b || {}].forEach(d => {
    Object.entries(d.kliky || {}).forEach(([k, n]) => analytikaDoMapy(v.kliky, analytikaKlicOrez(k), analytikaCislo(n)));
    Object.entries(d.zdrz || {}).forEach(([k, n]) => analytikaDoMapy(v.zdrz, analytikaKlicOrez(k), analytikaCislo(n)));
    Object.entries(d.zalozky || {}).forEach(([k, n]) => analytikaDoMapy(v.zalozky, analytikaKlicOrez(k), analytikaCislo(n)));
    Object.entries(d.pocty || {}).forEach(([k, n]) => {
      if (analytikaMa(v.pocty, k)) v.pocty[k] += analytikaCislo(n);
    });
    /* starší dny klíč `poUzivateli` nemají — slití to snese */
    Object.entries(d.poUzivateli || {}).forEach(([e, p]) => {
      if (!analytikaKlicPovolen(e)) return;
      const cil = (analytikaMa(v.poUzivateli, e) && v.poUzivateli[e]) || (v.poUzivateli[e] = analytikaNovePocty());
      analytikaPrictiMapu(cil.zalozky, p && p.zalozky);
      analytikaPrictiMapu(cil.kliky, p && p.kliky);
      Object.entries(p || {}).forEach(([k, n]) => {
        /* jen čísla — mapy záložek a prvků se slily o dva řádky výš */
        if (analytikaMa(cil, k) && typeof cil[k] === 'number') cil[k] += analytikaCislo(n);
      });
    });
  });
  return v;
}

/* ---------- počty odvozené z kliků ----------
 * Jedna pravda pro „co je založená zakázka / tisk": odvozuje se z klíče
 * kliknutí, žádné ruční háčky ve dvaceti funkcích rozhraní. */
function analytikaPocetZKliku(klic) {
  const p = String(klic || '');
  if (p.includes('novaZakazkaUI(…)')) return 'zakazky';
  if (p.includes('varNova(…)')) return 'kalkulace';
  if (p.includes('nabidkaWord(…)') || p.includes('nabidkaProjWord(…)') || p.includes('sodWord(…)'))
    return 'tiskyWord';
  if (p.includes('nabidkaOckDokument(…)') || p.includes('nabidkaProjNahled(…)')) return 'tiskyNahled';
  return null;
}

/* ---------- měření času (#25) ----------
 * Krokovací automat: každá interakce přinese čas „ted" (ms) a část, ve které
 * uživatel právě je ('ock' | 'proj' | null). Mezera od minulé interakce se
 * přičte části, kde běžela PŘEDCHOZÍ aktivita (tam se pracovalo) — ale jen
 * když je kratší než limit nečinnosti. Výstupy jsou v celých sekundách. */
function casNovy() { return { posledni: 0, cast: null, ock: 0, proj: 0 }; }

function casKrok(stav, ted, cast) {
  const s = stav || casNovy();
  if (s.posledni > 0) {
    const mezera = ted - s.posledni;
    if (mezera > 0 && mezera <= ANALYTIKA_NECINNOST_MS && s.cast)
      s[s.cast] += Math.round(mezera / 1000);
  }
  s.posledni = ted;
  s.cast = cast || null;
  return s;
}

/* Která záložka patří které kalkulaci. Ceníky, přehled nabídek, schvalování
 * a nastavení se neměří — nejsou to práce NAD zakázkou, a přehled nabídek
 * míchá OCK i PROJ, takže by číslo jen kalilo. */
function analytikaCastZTabu(tab) {
  if (['kalk', 'detail', 'spec', 'specdata', 'kryci'].includes(tab)) return 'ock';
  if (['proj', 'detailproj', 'kryciproj'].includes(tab)) return 'proj';
  return null;
}

/* ---------- jednorázová očista uložených dnů (B175) ----------
 * Vrací očištěný den, když některý klíč prvku (souhrn i po uživatelích) nese
 * zbytek argumentu z doby před v15.10.2; jinak null (den se nepřepisuje).
 * Očistu dělá analytikaSlij — slévá klíče týmž pravidlem a součty sečte. */
function analytikaDenPotrebujeOcistu(den) {
  if (!den || typeof den !== 'object') return false;
  const spatna = (m) => !!m && typeof m === 'object' && Object.keys(m).some(k => analytikaKlicOrez(k) !== k);
  if (spatna(den.kliky) || spatna(den.zdrz)) return true;
  return Object.values((den.poUzivateli && typeof den.poUzivateli === 'object') ? den.poUzivateli : {})
    .some(u => u && spatna(u.kliky));
}
function analytikaDenOcisti(den) {
  return analytikaDenPotrebujeOcistu(den) ? analytikaSlij(den, null) : null;
}

/* ---------- retence ----------
 * Vrací klíče „den/RRRR-MM-DD" starší než 24 měsíců od `dnes`. Cizí prefixy
 * a vadná data se nechávají být — mazat se smí jen to, čemu rozumíme. */
function analytikaRetence(klice, dnesIso) {
  const hranice = analytikaHranice(dnesIso, ANALYTIKA_RETENCE_MESICU);
  if (!hranice) return [];
  return (klice || []).filter(k => {
    const mch = /^den\/(\d{4}-\d{2}-\d{2})$/.exec(String(k));
    return !!mch && mch[1] < hranice;
  });
}

/* ---------- součty za období ----------
 * Vstup: dvojice [klíč 'den/RRRR-MM-DD', denní agregát]. Výstup: celkový
 * součet + řada po měsících ('RRRR-MM') pro srovnání měsíc/měsíc a rok/rok. */
function analytikaObdobi(dvojice) {
  let celkem = analytikaNovyDen();
  const poMesicich = {};
  (dvojice || []).forEach(([klic, den]) => {
    const mch = /^den\/(\d{4}-\d{2})-\d{2}$/.exec(String(klic));
    if (!mch || !den) return;
    celkem = analytikaSlij(celkem, den);
    poMesicich[mch[1]] = analytikaSlij(poMesicich[mch[1]] || null, den);
  });
  return { celkem, poMesicich };
}

/* ---------- režim sběru (globální vypínač, jen administrátor) ---------- */
function analytikaRezimNovy() { return { sber: true, kdo: '', kdy: '' }; }

function analytikaRezimNastav(rezim, sber, kdo, kdy) {
  if (typeof sber !== 'boolean') return null;
  return { sber, kdo: String(kdo || ''), kdy: String(kdy || '') };
}

if (typeof module !== 'undefined')
  module.exports = { analytikaMesiceUzivatele, ANALYTIKA_MAX_UZIV_CAS, ANALYTIKA_RETENCE_UZIV_MESICU, ANALYTIKA_UZIV_CAS_OD, analytikaHranice, analytikaCasPricti, analytikaCasyUzivatele, analytikaCasUcty, ANALYTIKA_GDPR_TEXT, ANALYTIKA_NECINNOST_MS, ANALYTIKA_MAX_KLICU,
                     ANALYTIKA_MAX_KLIC_ZNAKU, ANALYTIKA_MAX_HODNOTA,
                     analytikaCislo, analytikaKlicOrez, analytikaDavkaOcisti, analytikaKlicPovolen, ANALYTIKA_MAX_CASU,
    ANALYTIKA_RETENCE_MESICU, analytikaKlic, analytikaNovyDen, analytikaPridej,
    analytikaSlij, analytikaPocetZKliku, casNovy, casKrok, analytikaCastZTabu,
    analytikaRetence, analytikaObdobi, analytikaRezimNovy, analytikaRezimNastav,
    analytikaNovePocty, analytikaPrictiUzivateli, analytikaPoctyUzivatele, analytikaUzivatele,
    analytikaPrictiMapu, analytikaDenPotrebujeOcistu, analytikaDenOcisti };
