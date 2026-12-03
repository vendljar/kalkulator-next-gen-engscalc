/* ============================================================================
 * ČÍSLO NABÍDKY Z ČÍSLA DEALU PIPEDRIVE (#850, rozhodnutí J. V. 1. a 2. 12. 2026,
 * návrh podklady/navrhy/NAVRH_CISLOVANI_Z_DEALU_2026-12-01.md, revize FABLE 2)
 *
 * Jedno místo pro tvar čísla — čte ho prohlížeč (build.py, CORE) i server
 * (netlify/lib/jadro_moduly.cjs). Pravidla:
 *   · nová kalkulace navázaná na deal = <ŘADA>-CN-<id dealu>: OPR-CN-444
 *     (OCK, realizace), OVP-CN-445 (PROJ, projekce); bez roku a bez mezer;
 *     deal je vždy jen OPR, nebo jen OVP (kombinovaná zakázka = dva dealy);
 *   · varianta 2+ = „.N“ (OPR-CN-445.2); varianta 1 bez přípony;
 *   · další zákazník = TEČKA + písmeno a u písmene se číslo varianty píše
 *     VŽDY, i u varianty 1: OPR-CN-445.1.B, OPR-CN-445.2.B;
 *   · SoD = předpona SOD- před celým číslem nabídky (SOD-OPR-CN-445.2),
 *     objednávka PROJ = předpona OBJ- (OBJ-OVP-CN-445);
 *   · na testovacím webu předpona TEST- (TEST-OPR-CN-444; u smlouvy
 *     TEST-SOD-OPR-CN-444) — volí ji server podle prostředí, ne člověk;
 *   · STARÉ ZAKÁZKY SE NEPŘEČÍSLOVÁVAJÍ: ruční řada „2026 - OPR - CN - …“
 *     zůstává natrvalo pro zakázky bez dealu (O1, J. V. 2. 12. 2026) a staré
 *     tvary s pomlčkou (…-B) dál platí; tady se jich nic netýká;
 *   · invariant: tvar ŘADA-CN-n smí nést jen kalkulace s pdDealId = n —
 *     kontroluje se JEN při vzniku čísla a jeho změně (P1).
 * ============================================================================ */

const CD_RADY = { ock: 'OPR', proj: 'OVP' };
const CD_TEST = 'TEST-';
/* Rozpoznání (tolerantní): mezery se nepočítají, velikost písmen nerozhoduje,
 * písmeno zákazníka i se starou pomlčkou. Skupiny: TEST-, řada, deal,
 * přípona varianty, oddělovač a písmeno. */
const CD_TVAR = /^(TEST-)?(OPR|OVP)-CN-0*([1-9]\d{0,9})(?:\.([1-9]\d{0,5}))?(?:([.-])([B-Z]))?$/i;
const CD_ID = /^[1-9]\d{0,9}$/;

function _cdText(x) { return String(x == null ? '' : x); }

/* Řada podle strany zakázky. */
function cdRada(strana) { return strana === 'proj' ? CD_RADY.proj : CD_RADY.ock; }

/* Číslo nové kalkulace z id dealu (bez varianty a písmene). Neplatné id → ''. */
function cdCislo(dealId, strana, test) {
  const d = _cdText(dealId).trim();
  if (!CD_ID.test(d)) return '';
  return (test ? CD_TEST : '') + cdRada(strana) + '-CN-' + d;
}

/* Rozklad čísla z dealu → { test, rada, deal, pripona, pismeno, zaklad } nebo
 * null (číslo jiné řady, stará ruční řada, prázdno). `zaklad` = číslo bez
 * varianty a písmene v kanonickém tvaru. */
function cdRozloz(cislo) {
  const c = _cdText(cislo).replace(/\s+/g, '');
  const m = CD_TVAR.exec(c);
  if (!m) return null;
  const test = !!m[1];
  const rada = m[2].toUpperCase();
  return { test, rada, deal: m[3], pripona: m[4] ? Number(m[4]) : 0,
    pismeno: m[6] ? m[6].toUpperCase() : '', zaklad: (test ? CD_TEST : '') + rada + '-CN-' + m[3] };
}

function cdJeZDealu(cislo) { return !!cdRozloz(cislo); }

/* Číslo z dealu s písmenem dalšího zákazníka: „.N.X“, u varianty 1 „.1.X“.
 * Vrací null, když číslo není z dealu (volající použije starý tvar „-X“). */
function cdSPismenem(cislo, pismeno) {
  const r = cdRozloz(cislo);
  if (!r || typeof pismeno !== 'string' || !/^[B-Z]$/.test(pismeno)) return null;
  if (r.pismeno) return _cdText(cislo).trim();
  return r.zaklad + '.' + (r.pripona || 1) + '.' + pismeno;
}

/* Kanonický tvar varianty a písmene (pro porovnání čísel): bez písmene
 * „.1“ odpadá; s písmenem „.N.X“. */
function cdKanon(cislo) {
  const r = cdRozloz(cislo);
  if (!r) return '';
  if (r.pismeno) return r.zaklad + '.' + (r.pripona || 1) + '.' + r.pismeno;
  return r.pripona > 1 ? r.zaklad + '.' + r.pripona : r.zaklad;
}

/* Číslo smlouvy / objednávky: předpona před celým číslem nabídky, TEST-
 * zůstává vpředu. Číslo nabídky, které není z dealu → null. */
function _cdPredpona(cislo, predpona) {
  const r = cdRozloz(cislo);
  if (!r) return null;
  const k = cdKanon(cislo);
  return r.test ? CD_TEST + predpona + k.slice(CD_TEST.length) : predpona + k;
}
function cdSodCislo(cislo) { return _cdPredpona(cislo, 'SOD-'); }
function cdObjCislo(cislo) { return _cdPredpona(cislo, 'OBJ-'); }

/* „CN-<id téhož dealu>“ od automatizace pojmenování dealu (mezery a velikost
 * písmen nerozhodují, vedoucí nuly ano jako číslo). Webhook ho smí přepsat
 * číslem kalkulace (KL-I1, mez B289). */
function cdCnVychoziDealu(cn, dealId) {
  const d = _cdText(dealId).trim();
  const m = /^CN-0*([1-9]\d{0,9})$/i.exec(_cdText(cn).replace(/\s+/g, ''));
  return !!m && CD_ID.test(d) && m[1] === d;
}

/* Id dealu zakázky jako text ('' = žádný). */
function _cdDeal(zak) {
  const x = zak && zak.pdDealId;
  const s = _cdText(x).trim();
  return CD_ID.test(s) ? s : '';
}

/* INVARIANT (O7 / P1): číslo z dealu n smí nést jen kalkulace s pdDealId = n.
 * Vrací '' (v pořádku), nebo větu odmítnutí. */
function cdInvariantText(cislo, pdDealId) {
  const r = cdRozloz(cislo);
  if (!r) return '';
  const d = _cdText(pdDealId).trim();
  if (d === r.deal) return '';
  return 'Číslo nabídky „' + _cdText(cislo).trim() + '“ má tvar čísla z dealu ' + r.deal
    + ' v Pipedrive. Takové číslo smí nést jen kalkulace navázaná na deal ' + r.deal
    + (d ? ' (tato je navázaná na deal ' + d + ')' : ' (tato na deal navázaná není)')
    + '. Číslo z dealu dává kalkulaci jen Pipedrive (tlačítko „Vygenerovat nabídku“); zvolte jiné číslo.';
}

/* Čísla nabídky zakázky (OCK i hlavička PROJ — webhook zakládá kalkulaci PROJ
 * s číslem v projHlavicka). */
function _cdCislaZakazky(zak) {
  const out = [];
  if (zak && typeof zak.cislo === 'string') out.push(zak.cislo);
  const p = zak && zak.projHlavicka;
  if (p && typeof p === 'object' && !Array.isArray(p) && typeof p.cislo === 'string') out.push(p.cislo);
  return out;
}

/* Kontrola při VZNIKU a ZMĚNĚ čísla (P1): `stara` = uložená verze pod týmž
 * jménem (null = nová zakázka nebo přečíslování — jiné jméno souboru).
 * Kontroluje se jen číslo, které v uložené verzi nebylo. → '' | věta. */
function cdInvariantZmena(stara, zak) {
  const pred = new Set(_cdCislaZakazky(stara).map(c => c.replace(/\s+/g, '').toUpperCase()));
  for (const c of _cdCislaZakazky(zak)) {
    if (pred.has(c.replace(/\s+/g, '').toUpperCase())) continue;
    const t = cdInvariantText(c, _cdDeal(zak));
    if (t) return t;
  }
  return '';
}

/* KLP2 (#850 N1/N2, J. V. 3. 12. 2026): KDO SMÍ ČÍSLO Z DEALU ZALOŽIT přes
 * ukládání zakázky (/api/zakazky). Číslo z dealu vzniká přes webhook
 * „Vygenerovat nabídku“ (ten /api/zakazky nepoužívá) nebo při navázání na deal
 * správcem vazby (administrátor, vedoucí — PD_VAZBA_ROLE_SPRAVCE, B284):
 *   · kopie nebo přejmenování na číslo s příponou varianty / písmenem
 *     („….N“, „….N.X“) jako NOVÉ číslo = odmítnuto pro všechny role — kopie
 *     číslo z dealu nepřevezme (varianty a zákazníci jsou uvnitř kalkulace);
 *   · základní tvar ŘADA-CN-n jako nové číslo jen správce vazby (invariant
 *     pdDealId = n hlídá cdInvariantZmena zvlášť);
 *   · uložená kalkulace, která číslo z dealu už nese, se ukládá dál
 *     (kontroluje se jen číslo, které uložená verze nenesla — P1).
 * `spravce` = relace je správce vazby. → '' | věta odmítnutí. */
const CD_KOPIE_TEXT = (c) => 'Číslo nabídky „' + c + '“ je číslo z dealu Pipedrive s příponou varianty nebo zákazníka. '
  + 'Kopie ani přejmenovaná kalkulace číslo z dealu nepřevezme — další variantu nebo zákazníka přidejte v téže kalkulaci; '
  + 'pro jinou nabídku zvolte jiné číslo, nebo založte kalkulaci tlačítkem „Vygenerovat nabídku“ v dealu.';
const CD_NESPRAVCE_TEXT = (c, d) => 'Číslo nabídky „' + c + '“ je číslo z dealu ' + d + ' v Pipedrive. Takové číslo dává kalkulaci '
  + 'jen Pipedrive (tlačítko „Vygenerovat nabídku“ v dealu), nebo navázání na deal administrátorem či vedoucím obchodu. '
  + 'Uložením kalkulace ho založit ani přejmenovat nejde — zvolte jiné číslo.';
/* R4 (revize FABLE 3 KLP2): i správce založí číslo z dealu jen v KANONICKÉM
 * tvaru — velká písmena, bez mezer a úvodních nul, řada podle hlavičky
 * (OCK → OPR, PROJ → OVP) a předpona TEST- jen na testovacím webu. Jinak by
 * k témuž dealu vznikla druhá kalkulace pod jiným jménem souboru (kolize B10
 * ji nechytí). `test` = prostředí serveru: true (testovací web) → vždy TEST-;
 * false (ostrý web) → TEST- smí, jen k dealu TEST (to hlídá pravidlo TEST,
 * cdParTestText — J. V. 3. 12. 2026); neznámé (undefined, prohlížeč) → jen
 * zápis (písmena, mezery, nuly), řadu a předponu hlídá server. */
const CD_KANON_TEXT = (c, k) => 'Číslo nabídky „' + c + '“ je číslo z dealu Pipedrive v jiném zápisu, než jaký dává Pipedrive („'
  + k + '“). K jednomu dealu patří jedna kalkulace s jedním zápisem čísla — použijte „' + k + '“, nebo zvolte jiné číslo.';
function cdVznikText(stara, zak, spravce, test) {
  const pred = new Set(_cdCislaZakazky(stara).map(c => c.replace(/\s+/g, '').toUpperCase()));
  const pole = _cdCislaZakazky(zak);
  for (let i = 0; i < pole.length; i++) {
    const c = pole[i];
    if (pred.has(c.replace(/\s+/g, '').toUpperCase())) continue;
    const r = cdRozloz(c);
    if (!r) continue;
    if (r.pripona || r.pismeno) return CD_KOPIE_TEXT(c.trim());
    if (!spravce) return CD_NESPRAVCE_TEXT(c.trim(), r.deal);
    const strana = (zak && typeof zak.cislo === 'string' && i === 0) ? 'ock' : 'proj';
    const k = typeof test === 'boolean' ? cdCislo(r.deal, strana, test || r.test) : r.zaklad;
    if (c !== k) return CD_KANON_TEXT(c.trim(), k);
  }
  return '';
}

/* PRAVIDLO TEST (J. V. 3. 12. 2026, KLP2): deal TEST = název dealu začíná
 * SLOVEM „TEST“ (velikost písmen nerozhoduje, po ořezání mezer a po volitelné
 * předponě automatizace „CN-<číslo> “ nebo „CN-<číslo>-“; KLP3 D2: skutečný deal
 * TEST se jmenuje „CN-458 TEST …“; „Testcom“ TEST není); kalkulace TEST =
 * číslo „TEST-…“. Na OBOU webech platí jen dvojice deal TEST ↔ kalkulace TEST
 * a ostrý deal ↔ ostrá kalkulace (ta jen na ostrém webu); testovací web pracuje
 * jen s dealem TEST. Křížení = 409 s krátkou neutrální větou bez čísel, do dealu
 * se nic nezapíše. Hlídá webhook, pd_vazba i /api/zakazky na serveru. */
const CD_PAR_TEST_TEXT = 'Deal a kalkulace k sobě nepatří: deal TEST jde jen s kalkulací TEST (číslo TEST-…), ostatní deal jen s kalkulací bez TEST. Nic se nezměnilo.';
const CD_PAR_TEST_WEB_TEXT = 'Tady jde pracovat jen s dealem TEST (v názvu na začátku slovo TEST) a kalkulací TEST (číslo TEST-…). Nic se nezměnilo.';
function cdDealTest(nazev) {
  const t = _cdText(nazev).trim().replace(/^CN-\d+(?:\s+|-)\s*/i, '');
  return /^TEST(?![\p{L}\p{N}_])/iu.test(t);
}
function cdCisloTest(cislo) { return /^TEST-/i.test(_cdText(cislo).replace(/\s+/g, '')); }
/* `dealNazev` = název dealu z Pipedrive, `zak` = kalkulace (čísla OCK i PROJ;
 * prázdné se nepočítají), `testWeb` = server běží jako testovací web. → '' | věta. */
function cdParTestText(dealNazev, zak, testWeb) {
  const dt = cdDealTest(dealNazev);
  if (testWeb && !dt) return CD_PAR_TEST_WEB_TEXT;
  const G = (typeof globalThis !== 'undefined') ? globalThis : {};
  for (const c of _cdCislaZakazky(zak)) {
    /* Prázdné a nevyplněná předloha („2026 - OPR - CN - “) se nepočítají. */
    if (!_cdText(c).trim() || (typeof G.hlavickaVyplneno === 'function' && !G.hlavickaVyplneno(c))) continue;
    if (cdCisloTest(c) !== dt) return testWeb ? CD_PAR_TEST_WEB_TEXT : CD_PAR_TEST_TEXT;
  }
  return '';
}

/* #868 (J. V. 3. 12. 2026): kalkulace TEST (číslo „TEST-…“ v hlavičce OCK nebo PROJ)
 * vidí v přehledech a otevře přímým odkazem jen administrátor — na OSTRÉM webu.
 * Testovací web pracuje jen s dealy TEST, tam je vidí každý (jinak by testovací
 * web pro ostatní role zůstal prázdný). Hlídá server: GET /api/zakazky (rejstřík
 * i ?soubor=). Záznam rejstříku nese jen `cislo` OCK — proto i jméno souboru. */
function cdZakazkaTest(zak) { return _cdCislaZakazky(zak).some(cdCisloTest); }
function cdRejstrikTest(z) { return !!z && (cdCisloTest(z.cislo) || cdCisloTest(z.soubor)); }
function cdTestViditelne(role, testWeb) { return testWeb === true || role === 'Administrátor'; }
const CD_TEST_JEN_ADMIN_TEXT = 'Kalkulaci TEST (číslo TEST-…) otevře jen administrátor.';

/* Číslo z dealu, které zakázka nese (první nalezené) → rozklad nebo null. */
function cdZakazkaRozklad(zak) {
  for (const c of _cdCislaZakazky(zak)) { const r = cdRozloz(c); if (r) return r; }
  return null;
}

/* Odeslaná = některá varianta zamčená (tisk / odeslání nabídky). */
function _cdOdeslana(zak) {
  const G = (typeof globalThis !== 'undefined') ? globalThis : {};
  return ((zak && Array.isArray(zak.varianty)) ? zak.varianty : []).some(v => v && typeof v === 'object'
    && (typeof G.variantaUzamcena === 'function' ? G.variantaUzamcena(v) : !!(v.zamek && v.zamek.zamceno)));
}

/* O9 (J. V. 1. 12. 2026): kalkulace s číslem z dealu n, která o deal n
 * přichází (zrušení vazby, odpojení, přepojení, ruční změna pdDealId):
 *   · neodeslaná bez nového dealu → štítek „k odstranění“ (číslo se uvolní
 *     až smazáním); neodeslaná na JINÝ deal → odmítnout (KLP2, NAV-B),
 *   · odeslaná → jen administrátor, s upozorněním (výjimka z NAV-B).
 * `novyDeal` = deal po akci ('' = bez dealu). Vrací
 *   { tyka: false } — kalkulace číslo z dealu n nenese nebo deal zůstává n,
 *   { tyka: true, odeslana, deal, kOdstraneni, jenAdmin, odmitnout, upozorneni }. */
/* KLP2 (NAV-B, J. V. 3. 12. 2026): PŘEPOJENÍ neodeslané kalkulace s číslem
 * z dealu na JINÝ deal se odmítá (pro všechny role) s radou založit kalkulaci
 * v novém dealu — žádný štítek „k odstranění“. Štítek zůstává jen pro ztrátu
 * dealu bez náhrady (zrušení vazby, odpojení). Odeslanou přepojí dál jen
 * administrátor (beze změny). `odmitnout` = věta odmítnutí, jinak ''. */
const CD_PREPOJENI_TEXT = (d) => 'Kalkulace nese číslo dealu ' + d + '. Pro jiný deal založte kalkulaci tlačítkem '
  + 'Vygenerovat nabídku v novém dealu.';
function cdZtrataDealu(zak, novyDeal) {
  const r = cdZakazkaRozklad(zak);
  const n = _cdText(novyDeal).trim();
  if (!r || n === r.deal) return { tyka: false };
  const odeslana = _cdOdeslana(zak);
  if (n && !odeslana) return { tyka: true, odeslana, deal: r.deal, kOdstraneni: false, jenAdmin: false,
    odmitnout: CD_PREPOJENI_TEXT(r.deal), upozorneni: CD_PREPOJENI_TEXT(r.deal) };
  return { tyka: true, odeslana, deal: r.deal, kOdstraneni: !odeslana, jenAdmin: odeslana, odmitnout: '',
    upozorneni: odeslana
      ? 'Kalkulace nese číslo z dealu ' + r.deal + ' a nabídka z ní už odešla. Přepojit ji smí jen administrátor; '
        + 'číslo na vytištěné nabídce zůstane (deal ' + r.deal + ').'
      : 'Kalkulace nese číslo z dealu ' + r.deal + ' a nic z ní neodešlo — po odpojení od dealu ' + r.deal
        + ' dostane štítek „k odstranění“. Číslo se uvolní až jejím smazáním.' };
}

/* Štítek „k odstranění“ smí zrušit jen kalkulace, která svůj deal zase má. */
function cdKOdstraneniDrzi(zak) {
  const r = cdZakazkaRozklad(zak);
  return !!r && _cdDeal(zak) !== r.deal;
}

/* UPOZORNĚNÍ BEZ DEALU (O1, J. V. 2. 12. 2026): nabídka se starou ruční řadou
 * (bez čísla z dealu) se tiskne VŽDY — tisk se nikdy neblokuje, jen se ukáže
 * věta. Prázdné / nedopsané číslo nemá upozornění (to hlídají jiné kontroly).
 * #857 sem přidá záznam „Pipedrive – nepřeneseno“ (CD_NEPRENESENO). */
const CD_BEZ_DEALU_TEXT = 'Nabídka nemá číslo z dealu Pipedrive (tvar OPR-CN-<deal> / OVP-CN-<deal>). '
  + 'Tisk funguje, ale nabídka se s dealem nespáruje — výchozí cesta je „Vygenerovat nabídku“ v dealu.';
function cdBezDealuUpozorneni(cislo) {
  const c = _cdText(cislo).trim();
  if (!c) return '';
  const G = (typeof globalThis !== 'undefined') ? globalThis : {};
  if (typeof G.hlavickaVyplneno === 'function' && !G.hlavickaVyplneno(c)) return '';
  return cdRozloz(c) ? '' : CD_BEZ_DEALU_TEXT;
}
/* #857: místo pro záznam „Pipedrive – nepřeneseno“ u tisku bez dealu.
 * Do #857 nic nezapisuje (jen upozornění výš). */
const CD_NEPRENESENO = null;

if (typeof module !== 'undefined') module.exports = {
  CD_RADY, CD_TVAR, CD_BEZ_DEALU_TEXT, CD_NEPRENESENO,
  cdRada, cdCislo, cdRozloz, cdJeZDealu, cdSPismenem, cdKanon, cdSodCislo, cdObjCislo, cdCnVychoziDealu,
  CD_PAR_TEST_TEXT, CD_PAR_TEST_WEB_TEXT, cdDealTest, cdCisloTest, cdParTestText,
  cdZakazkaTest, cdRejstrikTest, cdTestViditelne, CD_TEST_JEN_ADMIN_TEXT,
  cdInvariantText, cdInvariantZmena, cdVznikText, cdZakazkaRozklad, cdZtrataDealu, cdKOdstraneniDrzi, cdBezDealuUpozorneni,
};
