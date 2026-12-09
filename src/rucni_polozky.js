/* ============================================================================
 * RUČNÍ POLOŽKY KALKULACE OCK V NABÍDCE A KRYCÍM LISTU (dávka RP, #736 prac.;
 * rozhodnutí J. V. 23. 11. 2026, podnět CN-431).
 *
 * Ruční položka (řádek „+ přidat položku" v sekci kalkulace OCK, bez `kid`
 * — trvalé položky z ceníku sem nepatří) se do 23. 11. 2026 započítala do
 * ceny, ale nikde se nevytiskla. Od dávky RP:
 *   1. tiskne se VŽDY, do sekce technické specifikace, kterou určuje sekce
 *      kalkulace (RP_SEKCE_TS — pevný převod, žádná volba obchodníka);
 *   2. má jednotku (RP_JEDNOTKY, výchozí ks; starý soubor bez jednotky = ks)
 *      a nepovinný dodatkový text do cenové nabídky;
 *   3. řádek specifikace: NÁZEV VELKÝMI PÍSMENY | „množství jednotka"
 *      a pod tím dodatkový text (Word: klon řádku kotvy cílové sekce přes
 *      docxRadkyNavic; online náhled: řádek v sekci);
 *   4. cena: samostatný řádek v cenovém bloku (vzor můstků #560), součet
 *      řádků = cena před slevou na korunu i na euro — viz rpRozpisCeny;
 *   5. krycí list OCK: řádek „Ruční položky v ceně";
 *   6. překlad: název a dodatkový text volitelně EN/DE/FR (`jazyky`, vzor
 *      #379); chybí-li, kontrola před tiskem „rucniPolozkaCesky" upozorní.
 *
 * ŽÁDNÝ DRUHÝ VÝPOČET: cena položky je `sMarzi` řádku z výsledku výpočtu
 * (u odeslané nabídky ze zmrazeného výsledku), zadání dodá jen jednotku,
 * dodatkový text a překlady. Modul je čistý (žádné DOM, žádné ZAK).
 * ========================================================================== */

/* Jednotky ruční položky (J. V. 23. 11. 2026). */
const RP_JEDNOTKY = ['ks', 'bm', 'm²', 'kpl'];

/* Sekce kalkulace → sekce technické specifikace (J. V. 23. 11. 2026, bod 1).
 * Můstky v rozhodnutí nejsou — ruční řádek sekce MŮSTKY (jen skladebný
 * model) jde do sekce MŮSTKY MEZI BUDOVOU A OCK (návrh dávky, k potvrzení). */
const RP_SEKCE_TS = {
  hrubaOck: 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY', atyp: 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY',
  spojovaci: 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY', lakovani: 'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY',
  oplasteni: 'OPLÁŠTĚNÍ ŠACHTY',
  volitelne: 'DOPLŇKOVÉ KONSTRUKCE',
  mustky: 'MŮSTKY MEZI BUDOVOU A OCK',
  rezie: 'PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE',
};
/* Popisky sekcí kalkulace (krycí list, obrazovka). */
const RP_SEKCE_KALK = {
  hrubaOck: 'Hrubá OCK', atyp: 'ATYP', spojovaci: 'Spojovací materiál', lakovani: 'Lakování',
  oplasteni: 'Opláštění', volitelne: 'Volitelné', mustky: 'Můstky', rezie: 'Režie',
};
const RP_PORADI = ['hrubaOck', 'atyp', 'spojovaci', 'lakovani', 'oplasteni', 'volitelne', 'mustky', 'rezie'];
/* Sekce specifikace, které jsou u víc šachet za každou šachtu (smyčka
 * {#sachty} šablony v17/v18); PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE je společná. */
const RP_SEKCE_SACHTY = ['KONSTRUKČNÍ ŘEŠENÍ ŠACHTY', 'OPLÁŠTĚNÍ ŠACHTY', 'DOPLŇKOVÉ KONSTRUKCE', 'MŮSTKY MEZI BUDOVOU A OCK'];

/* KOTVA VE WORDU: řádek, ZA který se ruční řádek naklonuje — poslední řádek
 * cílové sekce šablony CN (v18), pak náhradní kotvy pro starší šablony
 * (docxRadkyNavic bez kotvy řádek nevloží; rpKotva vybere první, kterou
 * šablona má). Kotva, která sama zmizí jako prázdná, klon nezruší. */
const RP_KOTVY = {
  'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY': ['TS_POZARNI', 'TS_STRECHA', 'TS_HAKY'],
  'OPLÁŠTĚNÍ ŠACHTY': ['TS_NAPOJENI_DVERI', 'TS_PARAMETRY_KOTVY', 'TS_KOTVENI_OPLASTENI'],
  'DOPLŇKOVÉ KONSTRUKCE': ['TS_SOKL', 'TS_PRECHODOVE_PLECHY'],
  'MŮSTKY MEZI BUDOVOU A OCK': ['TS_MUSTKY_SLOUPY', 'TS_SOKL', 'TS_PRECHODOVE_PLECHY'],
  'PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE': ['TS_STATIKA', 'TS_DILENSKA_DOK'],
  /* #889: jen vlastní řádky specifikace (ruční položky kalkulace sem nemíří) */
  'ZÁKLADNÍ PARAMETRY ŠACHTY': ['TS_USAZENI_ZADNI', 'TS_USAZENI_PRAVA', 'TS_USAZENI_CELNI', 'TS_PUDORYS'],
  'STAVEBNÍ A PŘÍPRAVNÉ PRÁCE': ['TS_ZABRANY_VSTUPY', 'TS_LESENI_VNE'],
};
function rpKotva(sekceTs, symboly) {
  const k = RP_KOTVY[sekceTs] || [];
  if (!symboly) return k[0] || null;
  return k.find(s => symboly.has(s)) || null;
}

/* NZ #869 (J. V. 3. 12. 2026, bod 2): ŘÁDKY SPECIFIKACE, do kterých smí ruční
 * položka zapsat svůj text („zapsat do řádku specifikace"). Jen řádky, které
 * nabídka tiskne: id pole technické specifikace → symbol Wordu. Sekce MŮSTKY
 * jen ve skladebném modelu, PROJEKČNÍ… jen u jedné šachty (rozhoduje
 * rpRozdelDoRadku podle kontextu). */
const RP_RADKY_TS = {
  'KONSTRUKČNÍ ŘEŠENÍ ŠACHTY': [['typKonstrukce', 'TS_TYP_KONSTRUKCE'], ['svisleNosne', 'TS_SVISLE_NOSNE'],
    ['profilSloupku', 'TS_PROFIL_SLOUPKU'], ['vodorovneNosne', 'TS_VODOROVNE_NOSNE'], ['roztecPricniku', 'TS_ROZTEC'],
    ['profilPricniku', 'TS_PROFIL_PRICNIKU'], ['kotveniPoloha', 'TS_KOTVENI_POLOHA'], ['kotveniTyp', 'TS_KOTVENI_TYP'],
    ['portalyProstor', 'TS_PORTALY_PROSTOR'], ['portalyCleneni', 'TS_PORTALY_CLENENI'], ['povrchovaUprava', 'TS_POVRCH_UPRAVA'],
    ['haky', 'TS_HAKY'], ['strecha', 'TS_STRECHA'], ['pozarni', 'TS_POZARNI']],
  'OPLÁŠTĚNÍ ŠACHTY': [['typOplasteni', 'TS_TYP_OPLASTENI'], ['materialOplasteni', 'TS_MATERIAL_OPLASTENI'],
    ['povrchOplasteni', 'TS_POVRCH_OPLASTENI'], ['oplasteniCela', 'TS_OPLASTENI_CELA'], ['rozsahOplasteni', 'TS_ROZSAH_OPLASTENI'],
    ['oplasteniNadsvetliku', 'TS_OPLASTENI_NADSVETLIKU'], ['umisteniOplasteni', 'TS_UMISTENI_OPLASTENI'],
    ['kotveniOplasteni', 'TS_KOTVENI_OPLASTENI'], ['parametryKotvy', 'TS_PARAMETRY_KOTVY'], ['napojeniDveri', 'TS_NAPOJENI_DVERI']],
  'DOPLŇKOVÉ KONSTRUKCE': [['montazniNosnik', 'TS_MONTAZNI_NOSNIK'], ['pripravaKotveni', 'TS_PRIPRAVA_KOTVENI'],
    ['prosklenaPricka', 'TS_PROSKLENA_PRICKA'], ['odvetrani', 'TS_ODVETRANI'], ['prosklenaStriska', 'TS_PROSKLENA_STRISKA'],
    ['podchoziOck', 'TS_PODCHOZI_OCK'], ['mustky', 'TS_MUSTKY'], ['prechodovePlechy', 'TS_PRECHODOVE_PLECHY']],
  'MŮSTKY MEZI BUDOVOU A OCK': [['mustkyRozmer', 'TS_MUSTKY_ROZMER'], ['mustkyPodlaha', 'TS_MUSTKY_PODLAHA'],
    ['mustkyZabradli', 'TS_MUSTKY_ZABRADLI'], ['mustkyKotveni', 'TS_MUSTKY_KOTVENI'], ['mustkySloupy', 'TS_MUSTKY_SLOUPY']],
  'PROJEKČNÍ A PŘÍPRAVNÉ PRÁCE': [['sken3d', 'TS_SKEN3D'], ['vystupZamereni', 'TS_VYSTUP_ZAMERENI'],
    ['dilenskaDok', 'TS_DILENSKA_DOK'], ['statika', 'TS_STATIKA']],
};
/* symbol Wordu řádku `id` cílové sekce (null = řádek do sekce nepatří) */
function rpRadekSymbol(sekceTs, id) {
  const x = (RP_RADKY_TS[sekceTs] || []).find(a => a[0] === id);
  return x ? x[1] : null;
}
/* Text ruční položky do cizího řádku: „množství jednotka, dodatek" (vzor CN-0457). */
function rpTextDoRadku(p, L, P) {
  const tr_ = typeof P === 'function' ? P : (t => t);
  const dod = p.dodatek ? rpText(p, 'dodatek', L, P) : '';
  return rpCislo(p.mnozstvi) + ' ' + tr_(p.jednotka) + (dod ? ', ' + dod : '');
}
/* ROZDĚLENÍ RUČNÍCH POLOŽEK (NZ #869, bod 2) jedné šachty:
 *   doRadku  { id: [položky] } — text se propíše do řádku specifikace;
 *   prepsane [položky] — cílový řádek má RUČNÍ text ve specifikaci: ten má
 *            přednost, text položky se netiskne a vlastní řádek nevznikne;
 *   vlastni  [položky] — vlastní řádek jako dosud (bez volby, nebo řádek,
 *            který šablona Wordu nemá / kontext nepovoluje).
 * `hodnoty` = ruční hodnoty specifikace šachty (TS.hodnoty), `symboly` =
 * symboly šablony Wordu (bez šablony = online, všechny řádky), `o.sekce` =
 * povolené sekce (víc šachet: jen sekce šachty), `o.mustkySekce` = tiskne se
 * sekce MŮSTKY (skladebný model). */
/* Revize Fable 3 R1: ŘÁDKY, KTERÉ SE U ŠACHTY NETISKNOU — souhrnný řádek MŮSTKY
 * v Doplňkových konstrukcích u skladebných můstků (má vlastní sekci) a celý blok
 * OPLÁŠTĚNÍ ŠACHTY u šachty bez opláštění (#800: jen „bez opláštění“). Položka
 * s takovým řádkem dostane vlastní řádek. `k` = { mustkySk, bezOpl }. */
function rpRadkyNetisknute(k) {
  k = k || {};
  const out = [];
  if (k.mustkySk) out.push('mustky');
  if (k.bezOpl) (RP_RADKY_TS['OPLÁŠTĚNÍ ŠACHTY'] || []).forEach(a => out.push(a[0]));
  return out;
}
/* Kontrola po sestavení symbolů (R1, pojistka): položka zapsaná do řádku, jehož
 * hodnota v symbolech `ph` její text nenese (řádek se vyprázdnil nebo přepsal),
 * se vrátí do `vlastni` — v dokumentu tak je vždy právě jednou. */
function rpOverDoRadku(rozdel, ph, L, P) {
  const out = { doRadku: {}, prepsane: rozdel.prepsane, vlastni: rozdel.vlastni.slice() };
  Object.keys(rozdel.doRadku || {}).forEach(id => rozdel.doRadku[id].forEach(p => {
    const sym = rpRadekSymbol(p.sekceTs, id);
    if (sym && String((ph || {})[sym] == null ? '' : ph[sym]).indexOf(rpTextDoRadku(p, L, P)) >= 0)
      (out.doRadku[id] = out.doRadku[id] || []).push(p);
    else out.vlastni.push(p);
  }));
  return out;
}
function rpRadekPrazdny(t) { return /^\s*[-–—]?\s*$/.test(String(t == null ? '' : t)); }
function rpRozdelDoRadku(polozky, hodnoty, symboly, o) {
  o = o || {};
  const h = hodnoty || {};
  const out = { doRadku: {}, prepsane: [], vlastni: [] };
  const netiskne = Array.isArray(o.netiskne) ? o.netiskne : [];
  (polozky || []).forEach(p => {
    const sym = p.radekTs ? rpRadekSymbol(p.sekceTs, p.radekTs) : null;
    const lze = !!sym && netiskne.indexOf(p.radekTs) < 0 && (!o.sekce || o.sekce.indexOf(p.sekceTs) >= 0)
      && (p.sekceTs !== 'MŮSTKY MEZI BUDOVOU A OCK' || !!o.mustkySekce)
      && (!symboly || !symboly.size || symboly.has(sym));
    if (!lze) { out.vlastni.push(p); return; }
    /* #886 N1 (J. V. 9. 12. 2026): prázdný ruční řádek („— nevyplněno —“ = pomlčka,
     * i starší ruční „-“) položce nebrání — její text se do řádku propíše. */
    if (h[p.radekTs] != null && !rpRadekPrazdny(h[p.radekTs])) { out.prepsane.push(p); return; }
    (out.doRadku[p.radekTs] = out.doRadku[p.radekTs] || []).push(p);
  });
  return out;
}
/* Hodnota řádku s propsanými položkami: předvyplnění (je-li) + „; " + texty. */
function rpHodnotaRadku(zaklad, polozky, L, P) {
  const t = (polozky || []).map(p => rpTextDoRadku(p, L, P)).join('; ');
  const z = String(zaklad == null ? '' : zaklad);
  return /^\s*[-–—]?\s*$/.test(z) ? t : z + '; ' + t;
}

function rpJednotka(p) { return (p && RP_JEDNOTKY.indexOf(p.jednotka) >= 0) ? p.jednotka : 'ks'; }

/* zdrojový záznam ruční položky v zadání (starší soubory: volitelneVlastni) */
function rpZdroj(Z, sekce, idx) {
  const z = Z || {};
  let a = (z.vlastniPolozky && Array.isArray(z.vlastniPolozky[sekce])) ? z.vlastniPolozky[sekce] : [];
  if (sekce === 'volitelne' && !a.length && Array.isArray(z.volitelneVlastni)) a = z.volitelneVlastni;
  return a[idx] || null;
}

/* Ruční položky z VÝSLEDKU výpočtu (jen počítané řádky — volitelné ruční
 * jsou zahrnuté vždy). Řádek: { sekce, sekceKalk, sekceTs, idx, nazev,
 * mnozstvi, jednotka, dodatek, jazyky, sMarzi }. Prázdný název nebo nulové
 * množství = řádek „vypnutý", netiskne se. Pořadí: sekce kalkulace, pak
 * pořadí v sekci. */
/* Řádek Hrubé OCK, uvnitř kterého jádro vede náklad sekce spojovacího
 * materiálu / lakování (revize N2). */
const RP_RADEK_HRUBE = {
  spojovaci: 'SPOJOVACÍ MATERIÁL',
  lakovani: 'LAKOVÁNÍ (ŠACHTA, PLECHY, ZASKLENÍ, OPLECHOVÁNÍ)',
};
function rpRadekHrube(r, nazev) {
  let x = null;
  if (!r || !r.sekce) return x;
  Object.keys(r.sekce).forEach(k => (Array.isArray(r.sekce[k]) ? r.sekce[k] : []).forEach(row => {
    if (row && (row.origNazev || row.nazev) === nazev) x = row;
  }));
  return x;
}
function rucniPolozkyVysledku(r, Z) {
  if (!r || !r.sekce) return [];
  const out = [];
  const pridej = (sekce, idx, row, src, sMarzi) => {
    const nazev = String(row.nazev == null ? '' : row.nazev).trim();
    const mn = +(row.mnozstvi != null ? row.mnozstvi : row.ks) || 0;
    if (!nazev || !(mn > 0)) return;
    out.push({
      sekce, sekceKalk: RP_SEKCE_KALK[sekce], sekceTs: RP_SEKCE_TS[sekce], idx,
      nazev, mnozstvi: mn, jednotka: rpJednotka(src),
      dodatek: String(src.dodatek == null ? '' : src.dodatek).trim(),
      jazyky: (src.jazyky && typeof src.jazyky === 'object' && !Array.isArray(src.jazyky)) ? src.jazyky : {},
      sMarzi: +sMarzi || 0,
      /* NZ #869 (J. V. 3. 12. 2026): volby položky — cena samostatně v nabídce
       * (výchozí ne) a řádek specifikace, do kterého se text propíše. */
      cenaSamostatne: src.cenaSamostatne === true,
      radekTs: (typeof src.radekTs === 'string' && rpRadekSymbol(RP_SEKCE_TS[sekce], src.radekTs)) ? src.radekTs : '',
    });
  };
  Object.keys(r.sekce).forEach(k => {
    (Array.isArray(r.sekce[k]) ? r.sekce[k] : []).forEach(row => {
      if (!row || !row.vlastni || !row.sekce || !RP_SEKCE_TS[row.sekce]) return;
      const src = rpZdroj(Z, row.sekce, row.idx) || {};
      /* trvalá položka z ceníku: `kid` ve výsledku, pojistka i v zadání (revize N5) */
      if (row.kid || src.kid) return;
      pridej(row.sekce, row.idx, row, src, row.sMarzi);
    });
  });
  /* SPOJOVACÍ MATERIÁL A LAKOVÁNÍ (revize N2). Jádro vede vlastní položky těchto
   * sekcí mimo r.sekce — jako náklad uvnitř jednoho řádku Hrubé OCK. V UI ruční
   * položka (bez kid) do nich nejde, jen u importovaného souboru; nesmí ale zvednout
   * cenu bez tisku. Cena s marží = náklad × poměr cena/náklad jejich řádku Hrubé OCK
   * (táž marže, žádný druhý výpočet). Pořadí řádků = pořadí v zadání. */
  [['spojovaci', r.spojovaci && r.spojovaci.rows],
   ['lakovani', r.lakovani && r.lakovani.vlastniRows]].forEach(([sek, rows]) => {
    const vl = (Array.isArray(rows) ? rows : []).filter(x => x && x.vlastni);
    if (!vl.length) return;
    const rs = rpRadekHrube(r, RP_RADEK_HRUBE[sek]);
    const pomer = (rs && +rs.naklad > 0) ? (+rs.sMarzi || 0) / (+rs.naklad) : 0;
    vl.forEach((row, i) => {
      const src = rpZdroj(Z, sek, i) || {};
      if (src.kid) return;
      pridej(sek, i, row, src, (+row.celkem || 0) * pomer);
    });
  });
  return out.sort((a, b) => (RP_PORADI.indexOf(a.sekce) - RP_PORADI.indexOf(b.sekce)) || (a.idx - b.idx));
}

/* Text položky v jazyce dokumentu: jazyková varianta (`jazyky[L][pole]`),
 * jinak slovník (P), jinak česky — jako dodatkové texty (#379). */
function rpText(p, pole, L, P) {
  const cz = String(p[pole] || '');
  if (!L || L === 'cz') return cz;
  const j = p.jazyky && p.jazyky[L] && p.jazyky[L][pole];
  if (typeof j === 'string' && j.trim()) return j.trim();
  return typeof P === 'function' ? P(cz) : cz;
}
function rpCislo(n) {
  return (typeof formatCislo === 'function') ? formatCislo(n, 3)
    : (+n).toLocaleString('cs-CZ', { maximumFractionDigits: 3 });
}
/* Řádek specifikace: [NÁZEV VELKÝMI, „množství jednotka" + \n dodatkový text] */
function rpRadekTs(p, L, P) {
  const tr_ = typeof P === 'function' ? P : (t => t);
  const nazev = rpText(p, 'nazev', L, P).toLocaleUpperCase(L === 'cz' || !L ? 'cs-CZ' : undefined);
  const dod = p.dodatek ? rpText(p, 'dodatek', L, P) : '';
  return { sekceTs: p.sekceTs, nazev, hodnota: rpCislo(p.mnozstvi) + ' ' + tr_(p.jednotka) + (dod ? '\n' + dod : '') };
}

/* Řádky pro docxRadkyNavic (Word) z hotových řádků specifikace (rpRadekTs).
 * `symboly` = Set symbolů šablony (bez šablony první kotva). `jenSekce` =
 * omezení na sekce (víc šachet). Ruční řádek se vloží i bez hodnoty (`vzdy`). */
function rpRadkyWord(radkyTs, symboly, jenSekce) {
  return (radkyTs || []).filter(t => !jenSekce || jenSekce.indexOf(t.sekceTs) >= 0).map(t => {
    const kotva = rpKotva(t.sekceTs, symboly);
    return kotva ? { kotva, vzdy: true, nazev: t.nazev, hodnota: t.hodnota, sekceTs: t.sekceTs } : null;
  }).filter(Boolean);
}

/* ROZPIS CENY (bod 4). `cenaPredSlevou` a `mustky` už v měně dokumentu,
 * `na` převod Kč → měna dokumentu (celá eura nahoru; v Kč identita).
 * Vrací { radky: [{ nazev, cena }], sachta } — řádky ruční položky jsou
 * jejich cena s marží (v haléřích / eurech zaokrouhlená), šachta je zbytek
 * do ceny před slevou, takže součet řádků sedí na korunu i na euro. Ruční
 * položky sekce Můstky se odečtou od řádku můstků. Bez položky s cenou null. */
function rpRozpisCeny(polozky, cenaPredSlevou, mustky, na, L, P) {
  const sCenou = (polozky || []).filter(p => p.sMarzi > 0);
  if (!sCenou.length) return null;
  const prevod = typeof na === 'function' ? na : (n => n);
  const hal = n => Math.round((+n || 0) * 100);
  const radky = sCenou.map(p => ({ nazev: rpText(p, 'nazev', L, P).toLocaleUpperCase(L === 'cz' || !L ? 'cs-CZ' : undefined),
    cenaH: hal(prevod(p.sMarzi)), mustky: p.sekce === 'mustky' }));
  const soucet = radky.reduce((a, x) => a + x.cenaH, 0);
  /* ruční řádky Můstků jsou uvnitř ceny můstků (bez řádku můstků ne) */
  const vMustcich = mustky ? Math.min(hal(mustky), radky.filter(x => x.mustky).reduce((a, x) => a + x.cenaH, 0)) : 0;
  const mustkyH = mustky ? hal(mustky) - vMustcich : 0;
  const sachtaH = hal(cenaPredSlevou) - soucet - mustkyH;   // šachta + můstky + ruční = cena před slevou
  return { radky: radky.map(x => ({ nazev: x.nazev, cena: x.cenaH / 100 })),
           sachta: sachtaH / 100, mustky: mustky ? mustkyH / 100 : 0 };
}

/* Krycí list (bod 5): „počet – název, množství jednotka, cena (sekce); …" */
function rpKryciText(polozky, kc) {
  const f = typeof kc === 'function' ? kc : (n => String(n));
  const a = polozky || [];
  if (!a.length) return 'bez ručních položek';
  /* N1 (J. V. 24. 11. 2026): u šachty s víc kusy cena za kus × kusy = celkem
   * („12 000 Kč/ks × 2 ks = 24 000 Kč"); u 1 ks jen cena. `ks` nese položka
   * (krycí list víc šachet), výsledek šachty je za jeden kus. */
  const cena = p => { const ks = Math.max(1, Math.round(+p.ks || 1));
    return ks > 1 ? f(p.sMarzi) + '/ks × ' + ks + ' ks = ' + f(p.sMarzi * ks) : f(p.sMarzi); };
  return a.length + ' – ' + a.map(p => p.nazev + ', ' + rpCislo(p.mnozstvi) + ' ' + p.jednotka + ', '
    + cena(p) + ' (' + p.sekceKalk + ')').join('; ');
}

/* Kontrola před tiskem (revize S1): ruční řádky, které šablona Wordu nemá kam
 * vložit (žádná kotva cílové sekce), a cenový blok bez řádku pro klon
 * ({{CENA_MUSTKY_BEZ_DPH}} v16+, ani {{CENA_BEZ_DPH}} ve starší). `symboly` =
 * pole nebo Set symbolů šablony. Vrací { specifikace: [položky], cena: bool }. */
function rpChybiVeWordu(polozky, symboly) {
  const sym = Array.isArray(symboly) ? new Set(symboly) : symboly;
  if (!sym || !sym.size) return { specifikace: [], cena: false };
  const a = polozky || [];
  return {
    specifikace: a.filter(p => !rpKotva(p.sekceTs, sym)),
    cena: a.some(p => p.sMarzi > 0) && !sym.has('CENA_MUSTKY_BEZ_DPH') && !sym.has('CENA_BEZ_DPH'),
  };
}

/* Kontrola před tiskem (bod 6): názvy položek, které v nabídce jazyka L
 * zůstanou česky — chybí jazyková varianta a slovník text nezná (název
 * i dodatkový text). Česká nabídka nic. */
/* RUČNÍ POLOŽKA SPOJOVACÍHO MATERIÁLU / LAKOVÁNÍ U PŘEPSANÉHO ŘÁDKU HRUBÉ OCK
 * (#756, dorevize RP D1, G1 25. 11. 2026). Cena takové položky = náklad ×
 * poměr cena/náklad řádku Hrubé OCK. Je-li ten řádek ručně přepsaný (množství
 * nebo jednotková cena), poměr už nepatří jen ruční položce a cena v rozpisu
 * je jen orientační (součet rozpisu dál sedí). Cenu ani tisk to nemění —
 * vrací tištěné položky, na které má kontrola „rucniPolozkaPomer" upozornit. */
function rpPomerPrepsany(r, Z) {
  return rucniPolozkyVysledku(r, Z).filter(p => {
    if (!RP_RADEK_HRUBE[p.sekce]) return false;
    const rs = rpRadekHrube(r, RP_RADEK_HRUBE[p.sekce]);
    return !!(rs && (rs.prepsano || rs.cenaPrepsana));
  });
}
function rpCeskeVCiziNabidce(polozky, L, trStavFn) {
  if (!L || L === 'cz') return [];
  const zna = t => (typeof trStavFn === 'function') ? trStavFn(t, L).prelozeno : false;
  const ma = (p, pole) => { const j = p.jazyky && p.jazyky[L] && p.jazyky[L][pole]; return typeof j === 'string' && !!j.trim(); };
  return (polozky || []).filter(p => (!ma(p, 'nazev') && !zna(p.nazev)) || (p.dodatek && !ma(p, 'dodatek') && !zna(p.dodatek)))
    .map(p => p.nazev);
}

/* #871 (MT5, 4. 12. 2026): ruční položky sekce Můstky u zakázky BEZ skladebných
 * můstků (starý ceník, Model 1 nebo bez můstků). Jádro sekci MŮSTKY nepočítá,
 * takže položka není v ceně ani v žádném dokumentu. Cena se nemění — jen se
 * to řekne (kontrola před tiskem „rucniPolozkaMustky" a poznámka v kalkulaci).
 * Vrací názvy (prázdný = „bez názvu"); bez výsledku nebo se skladebnými
 * můstky prázdné pole. Řádek bez názvu i množství (vypnutý) se nehlásí. */
function rpMustkyOsirele(Z, r) {
  if (!r || (r.mustky && r.mustky.skladebny)) return [];
  const a = (Z && Z.vlastniPolozky && Array.isArray(Z.vlastniPolozky.mustky)) ? Z.vlastniPolozky.mustky : [];
  return a.filter(p => p && typeof p === 'object' && (String(p.nazev || '').trim() || (+p.mnozstvi || 0) !== 0))
    .map(p => String(p.nazev || '').trim() || 'bez názvu');
}
/* Věta pro kontrolu i poznámku v kalkulaci (#871). */
function rpMustkyOsireleVeta(nazvy) {
  if (!nazvy || !nazvy.length) return '';
  const vic = nazvy.length > 1;
  const seznam = nazvy.map(n => '„' + n + '"');
  const vycet = seznam.length > 1 ? seznam.slice(0, -1).join(', ') + ' a ' + seznam[seznam.length - 1] : seznam[0];
  return (vic ? 'Ruční položky ' : 'Ruční položka ') + vycet + ' sekce Můstky se '
    + (vic ? 'nepočítají' : 'nepočítá') + ' — zakázka nemá skladebné můstky.';
}

if (typeof module !== 'undefined')
  module.exports = { rpRadekPrazdny, rpMustkyOsirele, rpMustkyOsireleVeta, RP_RADKY_TS, rpRadekSymbol, rpRadkyNetisknute, rpOverDoRadku, rpTextDoRadku, rpRozdelDoRadku, rpHodnotaRadku, RP_RADEK_HRUBE, rpRadekHrube, rpPomerPrepsany, RP_JEDNOTKY, RP_SEKCE_TS, RP_SEKCE_KALK, RP_SEKCE_SACHTY, RP_KOTVY, rpKotva, rpJednotka, rpZdroj,
    rucniPolozkyVysledku, rpText, rpRadekTs, rpRadkyWord, rpRozpisCeny, rpKryciText, rpCeskeVCiziNabidce, rpChybiVeWordu };
