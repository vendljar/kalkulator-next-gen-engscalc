/* ============================================================
 * OBJEDNANÉ PŘÍPLATKY (#447 C6, rozhodnutí J. V. 21. 10. 2026 ~13:00)
 *
 * Při vystavení SoD realizace obchodník zaškrtne, které příplatky
 * z ODESLANÉ (zamčené) nabídky zákazník objednal. Odeslaná nabídka se tím
 * NEMĚNÍ — záznam leží v zakázce mimo variantu (`zak.objednane`), tedy mimo
 * otisk zámku:
 *
 *   zak.objednane = { varianta: <id zamčené varianty>, klice: [klíče příplatků],
 *                     datum: 'RRRR-MM-DD' (prodej = podpis SoD), kdo, kdy }
 *
 * `kdo` a `kdy` píše SERVER z relace a hodin (zakazka_kontrola.mjs), klient
 * je jen předvyplní. Prázdný seznam = nic objednáno → záznam se smaže.
 *
 * Pravidla (server, objKontrola):
 *   – klíč musí být příplatek NABÍDNUTÝ v té variantě (zmrazený výsledek
 *     tisku, mimo priplatkyVynechat) a varianta musí být zamčená;
 *   – datum platné a ne v budoucnosti (hromadný export podle data prodeje
 *     se o to opírá);
 *   – zapisuje obchodník, který zakázku založil, vedoucí a administrátor;
 *   – PO PODPISU SoD mění už jen administrátor (rozhodnutí J. V. 21. 10.,
 *     Q3: „po podpisu" = v krycím listu RUČNĚ vyplněné Datum podpisu smlouvy
 *     ≤ dnes; předvyplněný dnešek se nepočítá). Rozhoduje uložená verze,
 *     takže datum podpisu a změnu objednaných nejde obejít jedním zápisem.
 *
 * Modul nekreslí; obrazovka je v ui/sod_ui.js, krycí list v kryci.js,
 * export v controlling.js. Běží v prohlížeči i na serveru (jadro_moduly).
 * ============================================================ */

const OBJ_DATUM_TVAR = /^\d{4}-\d{2}-\d{2}$/;
/* Klíč příplatku jádra, nebo vlastní příplatek varianty `vlastni:<pořadí>`
 * (engine.js; K6-K1: dvojtečku jinde nepustí). */
const OBJ_KLIC_TVAR = /^(?:[A-Za-z][A-Za-z0-9_.-]{0,79}|vlastni:\d{1,4})$/;
const OBJ_MAX_KLICU = 200;

/* Den v českém čase (shodně s controllingem). */
function objDnes(ted) {
  const d = ted ? new Date(ted) : new Date();
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}
function objDatumPlatne(x) {
  if (typeof x !== 'string' || !OBJ_DATUM_TVAR.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === x;
}

/* Záznam zakázky, nebo null (žádný / prázdný). Neočišťuje — jen čte. */
function objStav(zak) {
  const o = zak && zak.objednane;
  if (!o || typeof o !== 'object' || !Array.isArray(o.klice) || !o.klice.length) return null;
  return o;
}

/* Datum podpisu SoD z krycího listu varianty — jen RUČNĚ vyplněné (prefill
 * pole je dnešek, ten podpis neznamená). '' = nevyplněno. */
function objDatumPodpisu(v) {
  const h = v && v.data && v.data.kryci && v.data.kryci.hodnoty;
  const x = h ? h.sodDatumPodpisu : '';
  return objDatumPlatne(x) ? x : '';
}
/* Je smlouva podepsaná (Q3)? Vyplněné datum podpisu ≤ dnes. */
function objPodepsano(v, ted) {
  const d = objDatumPodpisu(v);
  return !!d && d <= objDnes(ted);
}
/* Příplatky NABÍDNUTÉ v zamčené variantě: [{ key, nazev, sMarzi, naklad }].
 * Ze zmrazeného výsledku (vypocetZ) a ze zadání varianty, které je zamčené. */
function objNabidnute(v, jekly) {
  if (!v || !v.zamek || !v.zamek.zamceno) return [];
  let r = null;
  try { r = (typeof vypocetZ === 'function') ? vypocetZ(v, jekly) : null; } catch (e) { r = null; }
  if (!r || !Array.isArray(r.priplatky)) return [];
  /* VS-E5 (#595, R13): víc šachet — příplatek je jedna volba pro všechny
   * šachty, které ho mají ve sloupci Nabídka (výběr je po šachtách); cena
   * a náklad = Σ ks × šachta. Objednává se po klíči, stejně jako u jedné šachty.
   * #767: týž výběr jako nabídka a krycí list (vsPriplatkyVyber), engineering
   * jednou za variantu (#757). */
  const vyberFn = (typeof vsPriplatkyVyber === 'function') ? vsPriplatkyVyber : require('./vice_sachet.js').vsPriplatkyVyber;
  /* #813: odeslaná před PD2 drží pořadí, v jakém odešla (vsPriplatkyPoradiCeniku). */
  const poradiFn = (typeof vsPriplatkyPoradiCeniku === 'function') ? vsPriplatkyPoradiCeniku : require('./vice_sachet.js').vsPriplatkyPoradiCeniku;
  const vyber = vyberFn(r, v.data && v.data.ock, { poradiCeniku: poradiFn(v) });
  if (vyber) {
    const mapa = new Map();
    vyber.forEach(x => {
      if (!x.key) return;
      if (!mapa.has(x.key)) mapa.set(x.key, { key: x.key, nazev: String(x.radek.nazev || x.key), sMarzi: 0, naklad: 0 });
      const o = mapa.get(x.key);
      o.sMarzi += (+x.radek.sMarzi || 0); o.naklad += (+x.radek.naklad || 0);
    });
    return Array.from(mapa.values());
  }
  const zad = (v.data && v.data.ock && v.data.ock.zadani) || {};
  const vynech = Array.isArray(zad.priplatkyVynechat) ? zad.priplatkyVynechat : [];
  return r.priplatky.filter(p => p && p.key && !vynech.includes(p.key))
    .map(p => ({ key: String(p.key), nazev: String(p.nazev || p.key), sMarzi: +p.sMarzi || 0, naklad: +p.naklad || 0 }));
}

/* DVOJICE, KTEROU NABÍDKA TISKNE JEDNOU POLOŽKOU (K6-K3, rozhodnutí J. V.
 * 22. 10. 2026). Přechodové plechy jsou v kalkulaci materiál a montáž zvlášť,
 * nabídka je ale tiskne jedním řádkem „Přechodové plechy" s cenou součtu
 * (nabidka.js, PLECHY). Karta objednaných i SoD je proto berou stejně: jedna
 * položka, v eurech se zaokrouhluje nahoru SOUČET (jako v nabídce), objednat
 * jde jen celá. Je-li v nabídce jen jedna půlka, zůstane sama a beze změny
 * názvu — stejně jako v nabídce. V záznamu zakázky zůstávají oba klíče jádra
 * (export pro controlling páruje řádky po klíčích). */
const OBJ_SKUPINY = [{ klice: ['prechMat', 'prechMont'], nazev: 'Přechodové plechy' }];

/* Nabídnuté příplatky jako POLOŽKY dokumentu: [{ key, klice, nazev, sMarzi,
 * naklad }] — dvojice z OBJ_SKUPINY nabídnutá celá je jedna položka (key =
 * první klíč, klice = oba), ostatní jedna položka na klíč (klice = [key]). */
function objPolozky(nab) {
  const out = [];
  (nab || []).forEach(p => {
    const sk = OBJ_SKUPINY.find(g => g.klice.includes(p.key));
    const cleny = sk ? nab.filter(x => sk.klice.includes(x.key)) : [];
    if (!sk || cleny.length < sk.klice.length) { out.push(Object.assign({}, p, { klice: [p.key] })); return; }
    if (p.key !== cleny[0].key) return;                 // druhá půlka dvojice je už v položce
    out.push({ key: cleny[0].key, klice: cleny.map(x => x.key), nazev: sk.nazev,
      sMarzi: cleny.reduce((a, x) => a + x.sMarzi, 0), naklad: cleny.reduce((a, x) => a + x.naklad, 0) });
  });
  return out;
}

/* Objednané příplatky varianty s cenami (POLOŽKY, dvojice sloučené):
 * [{ key, klice, nazev, sMarzi, naklad }] — jen ty, které záznam zakázky
 * uvádí PRO TUTO variantu. */
function objObjednaneVarianty(zak, v, jekly) {
  const o = objStav(zak);
  if (!o || !v || o.varianta !== v.id) return [];
  return objPolozky(objNabidnute(v, jekly)).filter(p => p.klice.some(k => o.klice.includes(k)));
}

/* Položky (dvojice sloučené) podle seznamu klíčů — dotisk SoD z otisku tisku. */
function objPolozkyKlicu(v, jekly, klice) {
  const k = Array.isArray(klice) ? klice : [];
  return objPolozky(objNabidnute(v, jekly)).filter(p => p.klice.some(x => k.includes(x)));
}

/* CENA DÍLA SoD (K6-K4, rozhodnutí J. V. 22. 10. 2026): cena nabídky po slevě
 * a zaokrouhlení + objednané příplatky v ceně nabídky — v měně dokumentu
 * (`L` ≠ cz = eura kurzem odeslané nabídky, celá eura nahoru po položkách,
 * jako sodObjednaneSymboly) a vždy i v Kč (export pro controlling je v Kč).
 * `klice` = objednané klíče (bez nich ze záznamu zakázky). Bez výsledku
 * výpočtu nebo kurzu vrací null — nic se nedopočítává odhadem. */
function objCenaDila(zak, v, jekly, L, klice) {
  if (!v || typeof vypocetZ !== 'function' || typeof cenaNabidkyOck !== 'function') return null;
  let r = null, mena = null;
  try {
    r = vypocetZ(v, jekly);
    const d = v.data || {};
    const kurz = (typeof kurzEurZ === 'function') ? kurzEurZ(v, d.cenik && d.cenik.kurzEurKc) : (d.cenik && d.cenik.kurzEurKc);
    mena = (typeof menaDokumentu === 'function') ? menaDokumentu(L || 'cz', kurz) : { eur: false, na: n => n };
  } catch (e) { return null; }
  const cn = r ? cenaNabidkyOck(r, (v.data || {}).sleva, (v.data || {}).zaokr) : null;
  if (!cn) return null;
  const obj = klice ? objPolozkyKlicu(v, jekly, klice) : objObjednaneVarianty(zak, v, jekly);
  const nabidka = mena.na(cn.cena), priplatky = obj.reduce((a, p) => a + mena.na(p.sMarzi), 0);
  return { mena: mena.eur ? 'EUR' : 'CZK', nabidka, priplatky, bezDph: nabidka + priplatky,
    bezDphKc: cn.cena + obj.reduce((a, p) => a + p.sMarzi, 0),
    klice: obj.reduce((a, p) => a.concat(p.klice), []) };
}

/* ZÁZNAM TISKU SoD (K6-K4): poslední tisk `sod` varianty s otiskem
 * objednaných a cenou díla (`t.sod`), nebo null (SoD netištěna nebo
 * vytištěna před v22.10.4 — tehdy se dotisk řídí záznamem zakázky). */
function objSodZaznam(v) {
  const t = (v && v.zamek && Array.isArray(v.zamek.tisky)) ? v.zamek.tisky : [];
  for (let i = t.length - 1; i >= 0; i--)
    if (t[i] && t[i].typ === 'sod' && t[i].sod && typeof t[i].sod === 'object' && Array.isArray(t[i].sod.klice)) return t[i].sod;
  return null;
}
/* Otisk objednaných a cena díla do záznamu tisku SoD. Prohlížeč ho zapisuje
 * při tisku, server ho u NOVĚ připsaného tisku spočítá znovu (objSodZaznamyServer).
 * `pred` = záznam předchozího tisku SoD: dotisk nese jeho objednané (jako
 * dokument, sodObjednaneSymboly), cenu díla v měně tohoto tisku. */
function objSodSnimek(zak, v, jekly, L, pred) {
  const o = objStav(zak);
  const moje = pred ? { varianta: v && v.id, klice: pred.klice.filter(k => typeof k === 'string'), datum: pred.datum }
    : (o && v && o.varianta === v.id ? o : null);
  const c = objCenaDila(zak, v, jekly, L, moje ? moje.klice : []);
  return { objOtisk: pred ? String(pred.objOtisk || '') : (moje ? objOtisk(moje) : ''), klice: moje ? moje.klice.slice() : [],
    datum: moje ? String(moje.datum || '') : '',
    mena: c ? c.mena : '', nabidka: c ? c.nabidka : null, priplatky: c ? c.priplatky : null,
    bezDph: c ? c.bezDph : null, bezDphKc: c ? c.bezDphKc : null };
}
/* SERVER: u tisků `sod` připsaných v tomto požadavku (za uloženým začátkem
 * `tisky[]`) přepíše záznam `sod` vlastním výpočtem — klient smí říct jen
 * měnu dokumentu. Vrací počet přepsaných. */
function objSodZaznamyServer(stara, zak, jekly) {
  let n = 0;
  ((zak && zak.varianty) || []).forEach(v => {
    if (!v || !v.zamek || !v.zamek.zamceno || !Array.isArray(v.zamek.tisky)) return;
    const sv = stara && Array.isArray(stara.varianty) ? stara.varianty.find(x => x && x.id === v.id) : null;
    const pocet = sv && sv.zamek && sv.zamek.zamceno && Array.isArray(sv.zamek.tisky) ? sv.zamek.tisky.length : 0;
    let pred = objSodZaznam(sv && sv.zamek && sv.zamek.zamceno ? sv : null);
    v.zamek.tisky.slice(pocet).forEach(t => {
      if (!t || typeof t !== 'object' || t.typ !== 'sod') return;
      const eur = !!(t.sod && typeof t.sod === 'object' && t.sod.mena === 'EUR');
      t.sod = objSodSnimek(zak, v, jekly, eur ? 'en' : 'cz', pred);
      pred = t.sod;
      n++;
    });
  });
  return n;
}
/* Změnily se objednané varianty od posledního tisku SoD? → záznam tisku,
 * jinak null. */
function objZmenenoPoSod(zak, v) {
  const z = objSodZaznam(v);
  if (!z) return null;
  const o = objStav(zak);
  const ted = o && v && o.varianta === v.id ? objOtisk(o) : '';
  return ted === String(z.objOtisk || '') ? null : z;
}

/* HISTORIE ZMĚN PO TISKU SoD (K6-K4): `zak.objednaneZmeny` = [{ varianta,
 * klice, datum, kdo, kdy }] drží SERVER — začátek bere z uložené verze
 * (klient ho nepřepíše ani neubere) a připíše záznam, když se objednané
 * změní u varianty, ke které už byla vytištěná SoD se záznamem. */
const OBJ_ZMENY_MAX = 50;
function objZmenyServer(stara, zak, relace, kdy) {
  const stare = stara && Array.isArray(stara.objednaneZmeny) ? JSON.parse(JSON.stringify(stara.objednaneZmeny)) : [];
  const so = stara ? objStav(stara) : null, no = objStav(zak);
  let zmeny = stare;
  if (objOtisk(so) !== objOtisk(no)) {
    const vari = (z, id) => (z && Array.isArray(z.varianty)) ? z.varianty.find(x => x && x.id === id) : null;
    const ids = [so && so.varianta, no && no.varianta].filter(Boolean);
    const poSod = ids.some(id => objSodZaznam(vari(stara, id)));
    if (poSod) zmeny = stare.concat([{ varianta: String((no || so).varianta || ''), klice: no ? no.klice.slice() : [],
      datum: no ? String(no.datum || '') : '', kdo: String((relace && relace.email) || ''), kdy: kdy || new Date().toISOString() }])
      .slice(-OBJ_ZMENY_MAX);
  }
  if (zmeny.length) zak.objednaneZmeny = zmeny; else delete zak.objednaneZmeny;
  return zmeny;
}
/* Obnova ze serverového otisku: historie ze zálohy, jen povolená pole a tvar. */
function objZmenyOciste(seznam) {
  const t = x => (typeof x === 'string' ? x.slice(0, 200) : '');
  return (Array.isArray(seznam) ? seznam : []).filter(z => z && typeof z === 'object' && !Array.isArray(z))
    .slice(-OBJ_ZMENY_MAX).map(z => ({ varianta: t(z.varianta), klice: Array.isArray(z.klice) ? z.klice.filter(k => typeof k === 'string').slice(0, OBJ_MAX_KLICU) : [],
      datum: t(z.datum), kdo: t(z.kdo), kdy: t(z.kdy) }));
}

/* Neúplná dvojice v klíčích (K6-K3): seznam názvů položek, ze kterých je
 * objednaná jen část, ačkoli nabídka nabízela celou. */
function objNeuplne(klice, nab) {
  return objPolozky(nab).filter(p => p.klice.length > 1)
    .filter(p => { const n = p.klice.filter(k => klice.includes(k)).length; return n > 0 && n < p.klice.length; })
    .map(p => p.nazev);
}

/* Text do krycího listu: „2 – Název, Název (21. 10. 2026)" / „nic". */
function objText(zak, v, jekly) {
  const o = objStav(zak);
  if (!o || !v || o.varianta !== v.id) return 'nic objednáno';
  const p = objObjednaneVarianty(zak, v, jekly);
  if (!p.length) return 'nic objednáno';
  const dat = objDatumPlatne(o.datum) ? ' (' + o.datum.split('-').reverse().map(x => String(+x)).join('. ') + ')' : '';
  return p.length + ' – ' + p.map(x => x.nazev).join(', ') + dat;
}

/* Klient: nastaví záznam (prázdný seznam = smazat). Vrací chybu nebo ''. */
function objNastav(zak, v, klice, datum, ctx) {
  if (!zak) return 'Není otevřená zakázka.';
  const k = Array.from(new Set((klice || []).map(String)));
  if (!k.length) { delete zak.objednane; return ''; }
  if (!v || !v.zamek || !v.zamek.zamceno) return 'Objednané příplatky jdou zapsat jen k odeslané (zamčené) nabídce.';
  const c = ctx || {};
  /* Výchozí datum prodeje = datum podpisu z krycího listu (je-li vyplněné
   * a ne v budoucnosti), jinak dnešek. */
  const podpis = objDatumPodpisu(v);
  const vychozi = podpis && podpis <= objDnes(c.ted) ? podpis : objDnes(c.ted);
  zak.objednane = { varianta: v.id, klice: k, datum: objDatumPlatne(datum) ? datum : vychozi,
    kdo: String(c.kdo || ''), kdy: c.kdy || new Date().toISOString() };
  return '';
}

/* Porovnání bez razítek kdo/kdy — změnou je jen jiná varianta, klíče nebo datum.
 * Objekt v poli nepřevádí přes String (K6-S1: {"toString":1} vyhodí TypeError). */
function objOtisk(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.klice) || !o.klice.length) return '';
  const t = x => (x !== null && typeof x === 'object') ? JSON.stringify(x) : String(x);
  return JSON.stringify({ v: t(o.varianta || ''), k: o.klice.map(t).slice().sort(), d: t(o.datum || '') });
}
/* Tvar záznamu z požadavku (K6-S1, K6-S3): varianta a datum řetězec, klíče
 * pole řetězců do stropu. Chybějící pole posoudí až pravidla níž. */
function objTvarPlatny(o) {
  if (o === undefined || o === null) return true;
  if (typeof o !== 'object' || Array.isArray(o)) return false;
  if (o.varianta !== undefined && typeof o.varianta !== 'string') return false;
  if (o.datum !== undefined && typeof o.datum !== 'string') return false;
  if (o.klice !== undefined && (!Array.isArray(o.klice) || o.klice.length > OBJ_MAX_KLICU
    || !o.klice.every(k => typeof k === 'string'))) return false;
  return true;
}

/* SERVER: null = v pořádku, jinak { status, chyba }. `relace` = { email, role }.
 * ctx = { jekly, ted } (ted jen pro testy). */
function objKontrola(stara, zak, relace, ctx) {
  const c = ctx || {};
  const nova = zak ? zak.objednane : undefined;
  if (!objTvarPlatny(nova)) return { status: 400, chyba: 'Objednané příplatky mají neplatný tvar' };
  const otNova = objOtisk(nova), otStara = objOtisk(stara && stara.objednane);
  if (otNova === otStara) return null;                              // beze změny (i razítek) projde každému
  const role = String((relace && relace.role) || '');
  const admin = role === 'Administrátor';
  const autor = !!stara && String(stara.autor || '').toLowerCase() === String((relace && relace.email) || '').toLowerCase();
  if (!admin && role !== 'Vedoucí' && !(autor || !stara))
    return { status: 403, chyba: 'Objednané příplatky zapisuje obchodník zakázky, vedoucí nebo administrátor' };
  /* Po podpisu SoD (Q3) jen administrátor — podle ULOŽENÉ verze, u varianty
   * starého i nového záznamu. */
  const vari = (z, id) => (z && Array.isArray(z.varianty)) ? z.varianty.find(x => x && x.id === id) : null;
  const staraVar = stara && stara.objednane ? vari(stara, stara.objednane.varianta) : null;
  if (!admin && staraVar && objPodepsano(staraVar, c.ted))
    return { status: 403, chyba: 'Smlouva o dílo je podepsaná — objednané příplatky mění jen administrátor' };
  if (!otNova) return null;                                          // smazání (před SoD) smí, kdo smí zapisovat
  if (!nova.klice.every(k => OBJ_KLIC_TVAR.test(k)) || new Set(nova.klice).size !== nova.klice.length)
    return { status: 400, chyba: 'Objednané příplatky nesou neplatný nebo zdvojený klíč' };
  if (!objDatumPlatne(nova.datum)) return { status: 400, chyba: 'Datum prodeje (podpisu SoD) chybí nebo je neplatné' };
  if (nova.datum > objDnes(c.ted)) return { status: 400, chyba: 'Datum prodeje (podpisu SoD) nesmí být v budoucnosti' };
  const v = vari(zak, nova.varianta || '');
  if (!v || !v.zamek || !v.zamek.zamceno)
    return { status: 400, chyba: 'Objednané příplatky patří k odeslané (zamčené) variantě' };
  const novaUlozena = vari(stara, v.id);
  if (!admin && novaUlozena && objPodepsano(novaUlozena, c.ted))
    return { status: 403, chyba: 'Smlouva o dílo je podepsaná — objednané příplatky mění jen administrátor' };
  const nab = objNabidnute(v, c.jekly), nabidnute = nab.map(p => p.key);
  const cizi = nova.klice.filter(k => !nabidnute.includes(k));
  if (cizi.length) return { status: 400, chyba: 'Příplatek ' + cizi.join(', ') + ' nebyl v odeslané nabídce nabídnut' };
  const pul = objNeuplne(nova.klice, nab);
  if (pul.length) return { status: 400, chyba: pul.join(', ') + ' jdou objednat jen celé (materiál i montáž) — v nabídce jsou jednou položkou' };
  return null;
}

/* ============================================================
 * PRODÁNO (#540, rozhodnutí J. V. 27. 10. 2026)
 *
 * Tlačítko „Prodáno" na konci krycího listu OCK i PROJ. Stisk:
 *   – zapíše u ODESLANÉ (zamčené) varianty `v.prodano = { datum, kdo, kdy,
 *     pipedrive: { stav: 'ceka', kdy } }` — datum prodeje a tím i prodanou
 *     variantu (v zakázce smí být prodaná jen jedna);
 *   – definitivně zmrazí krycí list varianty i hlavičku (zamek.js,
 *     variantaProdana — hlídá i server porovnáním s uloženou verzí);
 *   – připraví zápis do Pipedrive (data krycího listu + fáze dealu „Vyhrané k podpisu SoD“; stav se nemění, #545).
 *     Bez tokenu se jen uloží stav „čeká na odeslání" a obrazovka ukáže,
 *     co by se zapsalo (prodPdZapis); do Pipedrive se nevolá nic (#510).
 * Odemknout smí jen vedoucí a administrátor, s důvodem; stopa je
 * v `zak.prodejHistorie` = [{ akce: 'prodano' | 'odemceno', varianta, cislo,
 * datum, duvod, kdo, kdy }] — historii i razítka píše SERVER (prodServer),
 * klient posílá jen žádost `zak.prodejOdemknout = { varianta, duvod }`.
 * Controlling bere prodej odsud (ctrlHromadnyZakazka, ctrlRejstrikDny);
 * objednané příplatky jen doplní, co zákazník přiobjednal, a staré zakázky
 * jen se záznamem objednaných platí jako prodej dál.
 * ============================================================ */
const PROD_ROLE_ODEMKNOUT = ['Vedoucí', 'Administrátor'];
/* PV #597: stav zápisu prodeje do dealu píše JEN server (functions/pd_prodej.mjs):
 * { stav: 'zapsano', kdy } po zápisu, { stav: 'chyba', kdy, duvod } po neúspěchu
 * (prodej platí dál, zápis jde zopakovat). 'odeslano' = starší tvar. */
const PROD_PD_STAVY = ['ceka', 'odeslano', 'zapsano', 'chyba'];
const PROD_PD_STAV_TEXT = { ceka: 'čeká na zápis', odeslano: 'odesláno', zapsano: 'zapsáno', chyba: 'zápis selhal' };
const PROD_PD_DUVOD_MAX = 300;
const PROD_DUVOD_MIN = 3, PROD_DUVOD_MAX = 500, PROD_HISTORIE_MAX = 50;
const prodProdana = (v) => (typeof variantaProdana === 'function') ? variantaProdana(v)
  : !!(v && v.prodano && typeof v.prodano === 'object' && !Array.isArray(v.prodano) && v.zamek && v.zamek.zamceno);

/* Prodaná varianta zakázky → { v, prodano } | null (první, víc jich server nepustí). */
function prodStav(zak) {
  const v = ((zak && Array.isArray(zak.varianty)) ? zak.varianty : []).find(x => x && prodProdana(x));
  return v ? { v, prodano: v.prodano } : null;
}
/* Proč variantu prodat nejde ('' = jde). */
function prodNelzeProdat(zak, v) {
  if (!zak || !v) return 'Není otevřená zakázka.';
  if (!v.zamek || !v.zamek.zamceno) return 'Prodat jde jen odeslanou (zamčenou) nabídku — nejdřív ji vytiskněte.';
  const p = prodStav(zak);
  if (p && p.v.id === v.id) return 'Varianta je už prodaná.';
  if (p) return 'Zakázka je už prodaná jinou variantou (' + (typeof variantaCislo === 'function' ? variantaCislo(zak, p.v) : p.v.id)
    + ') — prodat jde jen jedna varianta; nejdřív ji musí vedoucí nebo administrátor odemknout.';
  return '';
}
/* DOLNÍ MEZ DATA PRODEJE (K37-N4 / K10-S1, rozhodnutí J. V. 2. 11. 2026):
 * prodat nejde dřív, než nabídka odešla — datum prodeje je ≥ den zámku
 * (odeslání) prodávané varianty (pražský den času zámku) a ≤ dnes. Do v2.11.3
 * prošlo i 2001-01-01 a controlling by zakázku vzal do dávno uzavřeného
 * období. Zámek bez platného času (starší data) dolní mez nemá.
 *
 * RAZÍTKO PŘIJETÍ SERVEREM (K40-S1, rozhodnutí J. V. 4. 11. 2026, #580):
 * čas zámku `kdy` píše prohlížeč a server ho u nového zámku připustí až
 * 400 dní zpět (K7-S5) — stačily špatné hodiny počítače a prodej šel zapsat
 * do uzavřeného období. Server proto při PRVNÍM přijetí nového zámku zapíše
 * vlastní čas `zamek.prijato` (ISO UTC; píše ho jen server, mimo klíč zámku —
 * uloZamekKlic, drží ho uloZamekRazitkaDrz). Mez je
 *   max(den(kdy), den(prijato − PROD_PRIJATO_TOLERANCE_DNI)),
 * tolerance 7 dní je na tisk bez sítě uložený později. Zámek bez `prijato`
 * (uložený před opravou, obnovený ze souboru) má mez z `kdy` jako dřív.
 * K40-N3: mez nejvýš dnes (Praha) — zámek těsně před půlnocí s hodinami
 * napřed (server připustí 10 min) dával den zámku = zítřek a prodat nešlo.
 * Datum mezi dnem odeslání (`tvrda`) a mezí smí zapsat jen vedoucí nebo
 * administrátor s důvodem (výjimka, zapíše se do prodejHistorie); pod den
 * odeslání nikdo. Jedna funkce pro prohlížeč (pole data v kartě Prodáno)
 * i server (prodServer). Vrací { od, tvrda } jako 'RRRR-MM-DD' nebo ''. */
const PROD_PRIJATO_TOLERANCE_DNI = 7;
function prodCasPlatny(x) {
  return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(x) && !isNaN(Date.parse(x));
}
function prodDatumMez(v, ted) {
  const z = v && v.zamek && v.zamek.zamceno ? v.zamek : null;
  if (!z) return { od: '', tvrda: '' };
  const dnes = objDnes(ted);
  let tvrda = prodCasPlatny(z.kdy) ? objDnes(z.kdy) : '';
  let od = tvrda;
  if (prodCasPlatny(z.prijato)) {
    const p = objDnes(Date.parse(z.prijato) - PROD_PRIJATO_TOLERANCE_DNI * 86400000);
    if (p > od) od = p;
  }
  if (od > dnes) od = dnes;          // K40-N3
  if (tvrda > dnes) tvrda = dnes;
  return { od, tvrda };
}
function prodDatumOd(v, ted) { return prodDatumMez(v, ted).od; }
/* Důvod výjimky z dolní meze: text bez řídicích znaků, s délkovým stropem. */
function prodVyjimkaText(x) {
  return typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, PROD_DUVOD_MAX) : '';
}
const prodDatumUiText = d => d.split('-').reverse().map(x => String(+x)).join('. ');
/* Proč datum prodeje neplatí ('' = platí); `v` = varianta, jejíž zámek dává
 * dolní mez; `vyj` = { role, duvod } — výjimka z meze (K40-S1). */
function prodDatumProblem(d, v, ted, vyj) {
  if (!objDatumPlatne(d)) return 'Datum prodeje chybí nebo je neplatné.';
  if (d > objDnes(ted)) return 'Datum prodeje nesmí být v budoucnosti.';
  const m = prodDatumMez(v, ted);
  if (m.tvrda && d < m.tvrda) return 'Datum prodeje nesmí být dřív než odeslání nabídky (' + prodDatumUiText(m.tvrda) + ').';
  if (m.od && d < m.od) {
    if (vyj && PROD_ROLE_ODEMKNOUT.includes(String(vyj.role || '')) && prodVyjimkaText(vyj.duvod).length >= PROD_DUVOD_MIN) return '';
    return 'Datum prodeje nesmí být dřív než ' + prodDatumUiText(m.od) + ' (nejvýš ' + PROD_PRIJATO_TOLERANCE_DNI
      + ' dní před přijetím odeslané nabídky serverem). Starší datum smí s důvodem zapsat vedoucí nebo administrátor.';
  }
  return '';
}
/* Klient: zapíše prodej (razítka jen předvyplní, přepíše je server). Vrací chybu nebo ''. */
function prodNastav(zak, v, datum, ctx) {
  const c = ctx || {};
  const proc = prodNelzeProdat(zak, v);
  if (proc) return proc;
  const d = objDatumPlatne(datum) ? datum : objDnes(c.ted);
  const zle = prodDatumProblem(d, v, c.ted, { role: c.role, duvod: c.duvod });
  if (zle) return zle;
  const kdy = c.kdy || new Date().toISOString();
  v.prodano = { datum: d, kdo: String(c.kdo || ''), kdy, pipedrive: { stav: 'ceka', kdy } };
  /* Výjimka z dolní meze (K40-S1): důvod jde serveru, ten ho zapíše do historie. */
  const od = prodDatumOd(v, c.ted);
  if (od && d < od) v.prodano.vyjimka = prodVyjimkaText(c.duvod);
  /* D8 (J. V. 19. 11. 2026): lhůty PROJ z Firmy se při prodeji zamrazí do
   * varianty — termíny krycího listu PROJ se počítají z nich, změna tabulky
   * v Nastavení prodanou zakázku nemění. */
  if (typeof lhutyProjZmraz === 'function')
    lhutyProjZmraz(v, c.firma || ((typeof firmaAktualni === 'function') ? firmaAktualni() : null));
  return '';
}
/* PRODANÁ VARIANTA JE VŽDY ŘÍDÍCÍ (PR #563, J. V. 4. 11. 2026: „Ve chvíli,
 * kdy je kalkulace prodána, je tato vždy řídící. Nastav tedy automaticky
 * prodanou kalkulaci jako řídící, kdyby náhodou do té doby nebyla.")
 *
 * Řídící je u prodané zakázky odvozený údaj: srovná ho klient při stisku
 * Prodáno (téže uložení), a SERVER při každém uložení (prodServer) — server
 * nesoulad neodmítá, ale opraví: přepnutí řídící nemění data ani zámek žádné
 * varianty (jen příznak `ridici` a stopu `zamek.hlavicka`, K7-S2 #508),
 * starší klient v otevřeném okně by jinak prodej vůbec neuložil a starší
 * zakázka s prodanou neřídící variantou se tak srovná při dalším uložení.
 * Ruční přepnutí řídící jinam po prodeji tím server vrátí; prohlížeč ho
 * proto nenabízí (prodRidiciZamceno) — uvolní ho až odemčení prodeje.
 * Stopu „hlavička zmrazená" přepnutí neuvolní (jako nastavRidici).
 * Vrací id nové řídící, nebo '' (nic se neměnilo). */
function prodRidiciSrovnej(zak) {
  const p = prodStav(zak);
  if (!p || p.v.ridici === true) return '';
  const oznac = () => { if (typeof zamekZakHlavickaOznac === 'function') zamekZakHlavickaOznac(zak); };
  oznac();
  zak.varianty.forEach(x => { if (x && typeof x === 'object') x.ridici = x.id === p.v.id; });
  oznac();
  return p.v.id;
}
/* Proč řídící nejde přepnout na variantu `id` ('' = jde): u prodané zakázky
 * je řídící prodaná varianta, dokud prodej neodemkne vedoucí nebo administrátor. */
function prodRidiciZamceno(zak, id) {
  const p = prodStav(zak);
  if (!p || p.v.id === id) return '';
  const c = (typeof variantaCislo === 'function') ? String(variantaCislo(zak, p.v) || '') : '';
  return 'Zakázka je prodaná variantou „' + String(p.v.nazev || p.v.id) + '"' + (c ? ' (' + c + ')' : '')
    + ' a prodaná varianta je vždy řídící. Přepnout řídící jinam jde až po odemčení prodeje '
    + '(vedoucí nebo administrátor).';
}
/* Klient: žádost o odemčení (vedoucí, administrátor) — prodej zmizí, důvod
 * jde serveru, který zapíše stopu. Vrací chybu nebo ''. */
function prodOdemkni(zak, v, duvod) {
  if (!zak || !v || !prodProdana(v)) return 'Varianta není prodaná.';
  const t = String(duvod == null ? '' : duvod).trim();
  if (t.length < PROD_DUVOD_MIN) return 'Napište důvod odemčení prodeje.';
  delete v.prodano;
  zak.prodejOdemknout = { varianta: v.id, duvod: t.slice(0, PROD_DUVOD_MAX) };
  return '';
}
/* PRODÁNO NAD ODESLANOU NABÍDKOU OTEVŘENOU JEN KE ČTENÍ (PB #547, J. V.
 * 2. 11. 2026: „Změna stavu na prodáno je legitimní další krok prodejního
 * procesu odeslané cenové nabídky" — žádný klon). Zakázka s odeslanou
 * nabídkou se online otevírá jen ke čtení (#404) a zápis z ní hlídá zámek
 * čtení; do v2.11.2 proto stisk Prodáno skončil dialogem klonu a prodej se
 * neuložil. Zápis prodeje (a odemčení prodeje) je povolená akce nad zamčenou
 * variantou — stejně jako zápisník (poznamkyJedinaZmena): zámek čtení ho
 * pustí, když je JEDINOU změnou proti naposledy uložené verzi záznam prodeje
 * (`v.prodano`, žádost `prodejOdemknout`; `prodejHistorie` píše server).
 * Cokoli jiného (cena, obsah varianty, krycí list) zápis zastaví dál.
 * `ted`, `ulozeno` = zakázka nebo její JSON. */
const PROD_POLE_ZAKAZKY = ['prodejOdemknout', 'prodejHistorie'];
function prodBezProdeje(z) {
  const k = JSON.parse(JSON.stringify(z));
  PROD_POLE_ZAKAZKY.forEach(p => { delete k[p]; });
  /* PR #563: výběr otevřené varianty (`aktivni`) není obsah nabídky — prodej
   * klonu po přepnutí „Otevřená varianta" v okně jen ke čtení se uložit musí. */
  delete k.aktivni;
  (Array.isArray(k.varianty) ? k.varianty : []).forEach(v => { if (v && typeof v === 'object') delete v.prodano; });
  return JSON.stringify(k);
}
function prodJedinaZmena(ted, ulozeno) {
  const rozbal = (x) => {
    if (typeof x === 'string') { try { return JSON.parse(x); } catch (e) { return null; } }
    return (x && typeof x === 'object' && !Array.isArray(x)) ? JSON.parse(JSON.stringify(x)) : null;   // kopie — srovnává se níž
  };
  const a = rozbal(ted), b = rozbal(ulozeno);
  if (!a || !b) return false;
  /* K40-S1: razítko přijetí zámku (`zamek.prijato`) píše jen server a klient
   * ho dostane až v odpovědi uložení — jeho chybění v okně není změna. */
  [a, b].forEach(z => (Array.isArray(z.varianty) ? z.varianty : []).forEach(v => {
    if (v && v.zamek && typeof v.zamek === 'object') delete v.zamek.prijato;
  }));
  const bezAkt = z => { const k = Object.assign({}, z); delete k.aktivni; return JSON.stringify(k); };
  if (bezAkt(a) === bezAkt(b)) return false;   // nic se nezměnilo (jen výběr otevřené varianty, PR #563)
  /* PR #563: Prodáno přepne řídící na prodanou variantu (prodRidiciSrovnej)
   * — uložená verze se pro porovnání srovná stejně, jako by se prodala táž
   * varianta (a příchozí taky — přepnutí udělá server i za starší okno).
   * Jiné přepnutí řídící (bez prodeje, nebo na neprodanou) zůstane rozdílem
   * a zámek čtení ho zastaví. */
  const p = prodStav(a);
  const bp = p && Array.isArray(b.varianty) ? b.varianty.find(x => x && x.id === p.v.id) : null;
  if (bp && bp.zamek && bp.zamek.zamceno) {
    if (bp.prodano == null) bp.prodano = p.prodano;
    /* D8: snímek lhůt PROJ, který Prodáno zapíše do varianty, patří k prodeji. */
    const pd = p.v.data && p.v.data.kryciProj;
    if (pd && pd.lhutyProj !== undefined && bp.data && typeof bp.data === 'object') {
      if (!bp.data.kryciProj || typeof bp.data.kryciProj !== 'object') bp.data.kryciProj = { hodnoty: {} };
      bp.data.kryciProj.lhutyProj = pd.lhutyProj;
    }
    /* VZ-E4 (#603): prodej u zákazníka vymění řídícího zákazníka — uložená
     * verze se srovná stejně (vzVymenRidiciho), jinak by zámek čtení prodej
     * jinému zákazníkovi zastavil. */
    const vitez = p.prodano && typeof p.prodano.zakaznik === 'string' ? p.prodano.zakaznik : '';
    if (vitez && typeof vzVymenRidiciho === 'function' && typeof vzRidiciId === 'function'
        && vzRidiciId(a) === vitez && vzRidiciId(b) !== vitez) vzVymenRidiciho(b, vitez);
    prodRidiciSrovnej(b);
    prodRidiciSrovnej(a);   // okno staršího klientu řídící nepřepnulo — přepne ji server
    if (typeof vzSrovnej === 'function') { vzSrovnej(b); vzSrovnej(a); }
  }
  return prodBezProdeje(a) === prodBezProdeje(b);
}
/* Hláška neuloženého prodeje / odemčení se SKUTEČNOU příčinou (PB #547:
 * do v2.11.2 se za dvojtečku lepila poslední stavová zpráva databáze, typicky
 * „Otevřeno online: ….json"). `duvod` = věta odmítnutí (server, zámek, síť);
 * předpona „Neuloženo…" se odřízne, ať se neopakuje. */
function prodNeulozenoText(akce, duvod) {
  const d = String(duvod == null ? '' : duvod).trim()
    .replace(/^Neuloženo( online)?:\s*/i, '').trim();
  const proc = d || 'uložení do databáze neproběhlo a důvod se nepodařilo zjistit. Zkuste to znovu; '
    + 'nepomůže-li to, zkontrolujte přihlášení a připojení (karta Nastavení → Databáze a zálohy).';
  return akce === 'odemceni'
    ? 'Odemčení prodeje se neuložilo: ' + proc + '\n\nZakázka zůstává prodaná.'
    : 'Prodej se neuložil: ' + proc + '\n\nZakázka zůstává neprodaná.';
}
function prodPdStavText(p) {
  const s = p && p.pipedrive && p.pipedrive.stav;
  return PROD_PD_STAV_TEXT[s] || '';
}
/* #826 (K70-B-I1): ověření fáze dealu po zápisu prodeje. Automatizace v účtu
 * Pipedrive vrací deal bez kontaktní osoby s telefonem a e-mailem z fáze
 * „Vyhrané k podpisu SoD“ zpět; server po zápisu deal znovu přečte
 * (netlify/lib/pd_prodej.mjs) a výsledek drží tady. Text upozornění doslova
 * podle J. V. 30. 11. 2026. */
const PROD_PD_FAZE_STAVY = ['overuje', 'overena', 'vracena'];
const PROD_PD_FAZE_VRACENA = 'Pipedrive vrátil fázi — doplňte kontaktní osobu s telefonem a e-mailem';
function prodPdFazeOciste(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f) || !PROD_PD_FAZE_STAVY.includes(f.stav)) return null;
  const cil = Number(f.cil);
  if (!Number.isInteger(cil) || cil <= 0) return null;
  const dal = (Array.isArray(f.dal) ? f.dal : []).map(Number).filter(x => Number.isInteger(x) && x > 0).slice(0, 50);
  const o = { stav: f.stav, cil, dal };
  if (typeof f.kdy === 'string' && f.kdy) o.kdy = f.kdy.slice(0, 40);
  /* revize Fable N1: deal, do kterého se zapisovalo (po změně vazby se neověřuje). */
  if (typeof f.deal === 'string' && /^[1-9][0-9]{0,14}$/.test(f.deal)) o.deal = f.deal;
  return o;
}
/* Věta o fázi pro kartu prodeje: '' (nic se neověřuje / ověřeno) nebo text. */
function prodPdFazeText(p) {
  const pd = p && p.pipedrive;
  const f = pd && pd.stav === 'zapsano' ? prodPdFazeOciste(pd.faze) : null;
  if (!f) return '';
  if (f.stav === 'vracena') return PROD_PD_FAZE_VRACENA;
  if (f.stav === 'overuje') return 'fáze dealu se ověřuje';
  return 'fáze dealu ověřena';
}
/* Tvar záznamu prodeje z požadavku (vzor objTvarPlatny). */
function prodTvarPlatny(p) {
  if (p === undefined || p === null) return true;
  if (typeof p !== 'object' || Array.isArray(p)) return false;
  return typeof p.datum === 'string';
}
/* Očista záznamu a historie (obnova z otisku, jen povolená pole). */
function prodOciste(p) {
  const t = x => (typeof x === 'string' ? x.slice(0, 200) : '');
  if (!p || typeof p !== 'object' || Array.isArray(p) || !objDatumPlatne(p.datum)) return null;
  const pd = p.pipedrive && typeof p.pipedrive === 'object' && PROD_PD_STAVY.includes(p.pipedrive.stav)
    ? { stav: p.pipedrive.stav, kdy: t(p.pipedrive.kdy) } : { stav: 'ceka', kdy: t(p.kdy) };
  /* PV #597: důvod neúspěšného zápisu (text serveru, bez řídicích znaků, se stropem). */
  if (pd.stav === 'chyba' && typeof p.pipedrive.duvod === 'string' && p.pipedrive.duvod)
    pd.duvod = p.pipedrive.duvod.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, PROD_PD_DUVOD_MAX);
  /* Revize PV S1: zahájené, nepotvrzené převzetí dealu { od, kdy } (píše jen server). */
  const pv = p.pipedrive && p.pipedrive.prevzeti;
  if (pd.stav !== 'zapsano' && pv && typeof pv === 'object' && typeof pv.od === 'string' && pv.od)
    pd.prevzeti = { od: pv.od.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 120), kdy: t(pv.kdy) };
  /* #826: ověření fáze dealu po zápisu { stav, cil, dal, kdy } (píše jen server). */
  const fz = pd.stav === 'zapsano' ? prodPdFazeOciste(p.pipedrive && p.pipedrive.faze) : null;
  if (fz) pd.faze = fz;
  /* KL-N2 (#845): otisk podkladu zapsaného prodeje (16 hex, píše jen server). */
  if (pd.stav === 'zapsano' && typeof p.pipedrive.podklad === 'string' && /^[0-9a-f]{16}$/.test(p.pipedrive.podklad)) pd.podklad = p.pipedrive.podklad;
  const o = { datum: p.datum, kdo: t(p.kdo), kdy: t(p.kdy), pipedrive: pd };
  /* VZ-E4 (#603, doplněk 2): komu se prodalo (id zákazníka) — bez něj by se
   * po obnově z otisku prodej přepojil na řídícího (E5b pojistka P1). */
  if (typeof p.zakaznik === 'string' && /^z[1-9][0-9]{0,2}$/.test(p.zakaznik)) o.zakaznik = p.zakaznik;
  return o;
}
function prodHistorieOciste(seznam) {
  const t = (x, n) => (typeof x === 'string' ? x.slice(0, n || 200) : '');
  return (Array.isArray(seznam) ? seznam : []).filter(z => z && typeof z === 'object' && !Array.isArray(z)
    && (z.akce === 'prodano' || z.akce === 'odemceno')).slice(-PROD_HISTORIE_MAX)
    .map(z => ({ akce: z.akce, varianta: t(z.varianta), cislo: t(z.cislo), datum: t(z.datum),
      duvod: t(z.duvod, PROD_DUVOD_MAX), kdo: t(z.kdo), kdy: t(z.kdy) }));
}

/* SERVER (uložení i obnova): kontrola, razítka a stopa. Mění `zak`
 * (prodano každé varianty, prodejHistorie, smaže prodejOdemknout).
 * null = v pořádku, jinak { status, chyba }. ctx = { obnova, zeSouboru, ted }.
 * Pravidla:
 *   – tvar; prodat jde jen zamčenou variantu a jen jednu v zakázce;
 *   – nový prodej zapíše, kdo smí ukládat (obchodník zakázky, vedoucí,
 *     administrátor); datum platné a ne v budoucnosti; kdo/kdy a stav
 *     Pipedrive „čeká" dosadí server;
 *   – uložený prodej se nemění — razítka i stav Pipedrive z uložené verze;
 *   – zmizení prodeje (i se smazáním varianty) = odemčení: jen vedoucí
 *     a administrátor, s důvodem v `zak.prodejOdemknout`;
 *   – obnova z OTISKU bere prodej i historii ze zálohy (doklad, jen očista);
 *     obnova ze SOUBORU jde cestou uložení (B98 — soubor jde upravit). */
function prodServer(stara, zak, relace, ctx) {
  const c = ctx || {};
  const vs = (zak && Array.isArray(zak.varianty)) ? zak.varianty : [];
  const zadost = zak ? zak.prodejOdemknout : undefined;
  if (zak) delete zak.prodejOdemknout;
  for (const v of vs) if (v && !prodTvarPlatny(v.prodano)) return { status: 400, chyba: 'Záznam prodeje má neplatný tvar' };
  for (const v of vs) if (v && v.prodano != null && !(v.zamek && v.zamek.zamceno))
    return { status: 400, chyba: 'Prodaná varianta musí být odeslaná (zamčená) — nejdřív odemkněte prodej' };
  if (vs.filter(v => v && v.prodano != null).length > 1)
    return { status: 400, chyba: 'Prodat jde jen jednu variantu zakázky' };
  if (c.obnova && !c.zeSouboru) {
    vs.forEach(v => { if (!v || v.prodano == null) return; const p = prodOciste(v.prodano); if (p) v.prodano = p; else delete v.prodano; });
    const h = prodHistorieOciste(zak && zak.prodejHistorie);
    if (h.length) zak.prodejHistorie = h; else if (zak) delete zak.prodejHistorie;
    return null;
  }
  const role = String((relace && relace.role) || '');
  const email = String((relace && relace.email) || '');
  const ted = c.kdy || (c.ted != null && !isNaN(new Date(c.ted)) ? new Date(c.ted).toISOString() : new Date().toISOString());
  const autor = !!stara && String(stara.autor || '').toLowerCase() === email.toLowerCase();
  const sVar = (id) => (stara && Array.isArray(stara.varianty)) ? stara.varianty.find(x => x && x.id === id) : null;
  /* MD2 (#839): číslo z papíru podle dokumentu zámku (K58-N1 / #772, poznámka
   * dealu #779) — u zakázky jen PROJ (zámek PROJ) číslo PROJ, ne předloha OCK.
   * Kombinovaná zakázka s číslem OCK vyjde beze změny. Stará historie se nepřepisuje. */
  const cislo = (z, v) => {
    const typ = v && v.zamek && v.zamek.zamceno ? v.zamek.typ : '';
    const p = (typ && typeof zamekCisloPapir === 'function') ? zamekCisloPapir(z, v, typ) : '';
    return p ? String(p) : ((typeof variantaCislo === 'function') ? String(variantaCislo(z, v) || '') : '');
  };
  const historie = prodHistorieOciste(stara && stara.prodejHistorie);
  const pridej = (z) => historie.push(Object.assign({ kdo: email, kdy: ted }, z));
  /* odemčení: uložený prodej, který v příchozí verzi není */
  for (const sv of ((stara && stara.varianty) || [])) {
    if (!sv || sv.prodano == null) continue;
    const nv = vs.find(x => x && x.id === sv.id);
    if (nv && nv.prodano != null) continue;
    if (!PROD_ROLE_ODEMKNOUT.includes(role))
      return { status: 403, chyba: 'Prodanou zakázku odemyká jen vedoucí nebo administrátor' };
    const duvod = zadost && typeof zadost === 'object' && zadost.varianta === sv.id && typeof zadost.duvod === 'string'
      ? zadost.duvod.trim() : '';
    if (duvod.length < PROD_DUVOD_MIN) return { status: 400, chyba: 'Odemčení prodeje potřebuje důvod' };
    pridej({ akce: 'odemceno', varianta: sv.id, cislo: cislo(stara, sv), datum: String(sv.prodano.datum || ''),
      duvod: duvod.slice(0, PROD_DUVOD_MAX) });
  }
  for (const v of vs) {
    if (!v || v.prodano == null) continue;
    const sv = sVar(v.id);
    if (sv && sv.prodano != null) {                                // uložený prodej se nemění
      const p = prodOciste(sv.prodano);
      if (p) { v.prodano = p; continue; }
    }
    if (!(PROD_ROLE_ODEMKNOUT.includes(role) || autor || !stara))
      return { status: 403, chyba: 'Prodej zapisuje obchodník zakázky, vedoucí nebo administrátor' };
    const d = v.prodano.datum;
    /* Dolní mez z ULOŽENÉHO zámku (klient si čas odeslání neposune); nová
     * zakázka nebo varianta bez uložené verze → zámek z příchozích dat.
     * Razítko přijetí (K40-S1) NIKDY z příchozích dat: u uloženého zámku
     * z uložené verze (prodServer běží dřív než uloZamekRazitkaDrz), u nového
     * zámku v témže požadavku čas serveru — ten mu server níž zapíše
     * (zakazka_kontrola.mjs). Obnova ze souboru razítko nepřebírá (otázka 3a):
     * nový zámek z ní se chová jako starší (mez z `kdy`). */
    const ulozenyZamek = !!(sv && sv.zamek && sv.zamek.zamceno);
    const zamekMez = ulozenyZamek ? sv : { zamek: Object.assign({}, v.zamek, { prijato: c.obnova ? undefined : ted }) };
    const vyjimka = prodVyjimkaText(v.prodano.vyjimka);
    const zleD = prodDatumProblem(d, zamekMez, c.ted, { role, duvod: vyjimka });
    if (zleD) return { status: 400, chyba: zleD.replace(/\.$/, '') };
    const od = prodDatumOd(zamekMez, c.ted);
    const zadanyZakaznik = v.prodano.zakaznik;
    v.prodano = { datum: d, kdo: email, kdy: ted, pipedrive: { stav: 'ceka', kdy: ted } };
    /* VZ-E4 (#603): prodej u zákazníka — komu (odešla mu ta varianta?), výměna řídícího na vítěze. */
    if (typeof vzProdejServer === 'function') {
      const e = vzProdejServer(stara, zak, v, zadanyZakaznik);
      if (e) return e;
    }
    pridej({ akce: 'prodano', varianta: v.id, cislo: cislo(zak, v), datum: d, duvod: (od && d < od) ? vyjimka : '' });
  }
  const h = historie.slice(-PROD_HISTORIE_MAX);
  if (h.length) zak.prodejHistorie = h; else delete zak.prodejHistorie;
  /* PR #563: prodaná varianta je vždy řídící — server srovná (neodmítá), viz prodRidiciSrovnej. */
  prodRidiciSrovnej(zak);
  if (typeof vzSrovnej === 'function') vzSrovnej(zak);   // VZ-E4: invariant řídícího zákazníka po prodeji
  return null;
}

/* CO BY SE ZAPSALO DO PIPEDRIVE (náhled; odeslání až s tokenem, #510).
 * Deal zakázky → fáze „Vyhrané k podpisu SoD" (#545, J. V. 2. 11. 2026 —
 * stav dealu se NEMĚNÍ, won až po doručení podepsané SoD), hodnota = cena nabídky prodané
 * varianty bez DPH (Kč, u kombinované zakázky obě strany) a data krycích
 * listů (verze Backoffice) — z odeslané nabídky a zmrazeného krycího listu,
 * takže náhled je stejný dnes i při pozdějším odeslání. Převod na pole
 * Pipedrive dělá až zápis (netlify/lib/pd_prevod.mjs, pdZapisDealu). */
function prodPdZapis(zak, v, jekly) {
  if (!zak || !v) return null;
  const vyr = (typeof zakazkaVyrazenaStrana === 'function') ? zakazkaVyrazenaStrana(zak) : '';
  const d = v.data || {};
  const hodnota = [], kryci = [];
  if (vyr !== 'ock') {
    try {
      const r = typeof vypocetZ === 'function' ? vypocetZ(v, jekly) : null;
      const cn = r && typeof cenaNabidkyOck === 'function' ? cenaNabidkyOck(r, d.sleva, d.zaokr) : null;
      if (cn) hodnota.push({ oblast: 'OCK', bezDphKc: Math.round(cn.cena * 100) / 100 });
    } catch (e) { /* bez výsledku se cena neuvádí — nic se neodhaduje */ }
    /* VZ-E2 (revize U3): krycí list do dealu = řídící zákazník (pohled řídícího;
     * jeden zákazník = táž zakázka) — kryciData z celé zakázky s víc zákazníky hodí. */
    const zakKl = (typeof vzTiskPohled === 'function' ? vzTiskPohled(zak, '') : null) || zak;
    try { if (typeof kryciData === 'function') kryci.push(Object.assign({ list: 'OCK' }, kryciData(zakKl, v, jekly, 'bo'))); } catch (e) {}
  }
  if (vyr !== 'proj') {
    try {
      const r = typeof vypocetProjZ === 'function' ? vypocetProjZ(v) : null;
      const cn = r && typeof cenaNabidkyProj === 'function' ? cenaNabidkyProj(r, d.slevaProj, d.zaokrProj) : null;
      if (cn && cn.cena > 0) hodnota.push({ oblast: 'PROJ', bezDphKc: Math.round(cn.cena * 100) / 100 });
    } catch (e) {}
    try { if (typeof kryciProjData === 'function') kryci.push(Object.assign({ list: 'PROJ' }, kryciProjData((typeof vzTiskPohled === 'function' ? vzTiskPohled(zak, '') : null) || zak, v, jekly, 'bo'))); } catch (e) {}
  }
  const p = v.prodano || {};
  return { dealId: String(zak.pdDealId || ''), fazeDealu: 'Vyhrané k podpisu SoD',
    fazeDealuText: 'Vyhrané k podpisu SoD (stav dealu zůstává otevřený)',
    varianta: typeof variantaCislo === 'function' ? String(variantaCislo(zak, v) || '') : String(v.id),
    datumProdeje: String(p.datum || ''), hodnota,
    hodnotaKc: hodnota.reduce((a, h) => a + h.bezDphKc, 0),
    kryci: kryci.map(k => ({ list: k.list, sekce: (k.sekce || []).map(s => ({ sekce: s.sekce,
      /* Sekce s víc sloupci hodnot (VS-E5: šachty — počet a cena) jde jednou buňkou „2 ks · 2 082 502 Kč". */
      radky: (s.radky || []).filter(r => r && r[1] !== '' && r[1] != null)
        .map(r => [String(r[0]), (Array.isArray(s.sloupce) && s.sloupce.length > 2) ? r.slice(1).map(String).join(' · ') : String(r[1])]) }))
      .filter(s => s.radky.length) })),
    stav: prodPdStavText(p) || 'připraveno po stisku Prodáno' };
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = { OBJ_DATUM_TVAR, OBJ_MAX_KLICU, OBJ_SKUPINY, OBJ_ZMENY_MAX, objPolozky, objPolozkyKlicu, objNeuplne, objCenaDila, objSodZaznam,
    objSodSnimek, objSodZaznamyServer, objZmenenoPoSod, objZmenyServer, objZmenyOciste, objDnes, objDatumPlatne, objStav, objDatumPodpisu, objPodepsano, objNabidnute,
    objObjednaneVarianty, objText, objNastav, objOtisk, objTvarPlatny, objKontrola,
    PROD_ROLE_ODEMKNOUT, PROD_PD_STAVY, PROD_PD_STAV_TEXT, PROD_DUVOD_MIN, PROD_HISTORIE_MAX, prodStav, prodNelzeProdat, prodNastav,
    prodOdemkni, prodRidiciSrovnej, prodRidiciZamceno, PROD_PRIJATO_TOLERANCE_DNI, prodDatumMez, prodVyjimkaText, prodDatumOd, prodDatumProblem, prodJedinaZmena, prodNeulozenoText, prodPdStavText, PROD_PD_FAZE_STAVY, PROD_PD_FAZE_VRACENA, prodPdFazeOciste, prodPdFazeText, prodTvarPlatny, prodOciste, prodHistorieOciste, prodServer, prodPdZapis };
