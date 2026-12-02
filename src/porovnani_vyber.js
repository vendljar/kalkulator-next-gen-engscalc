/* ============================================================
 * FP #854 – FILTR POROVNÁNÍ VARIANT (J. V. 1. 12. 2026)
 *
 * Karty „Porovnání variant vedle sebe" a „Detail položek" mají jeden
 * společný filtr: KTERÉ varianty se porovnávají a VŮČI KTERÉ se počítá
 * rozdíl (základ). Tady je jen čistá logika výběru — nic nepočítá, nic
 * nemění na zakázce ani na serveru. Výběr je jen zobrazení; prohlížeč si
 * ho pamatuje pro zakázku (localStorage, ui/zakazka_ui.js).
 *
 * Výběr = { ids: [id variant v pořadí zakázky], zakladId }.
 *
 * Pravidla:
 *   – VÝCHOZÍ STAV: dvě NEJNOVĚJI VYTVOŘENÉ varianty (pole `vytvoreno`;
 *     bez data rozhoduje pořadí v zakázce — později přidaná = novější).
 *     Základ rozdílu je STARŠÍ z nich, rozdíl tedy ukazuje, čím se novější
 *     liší.
 *   – Porovnávají se vždy aspoň 2 varianty. Odškrtnutí, po kterém by
 *     zbyla jedna, se nepovede a vrátí hlášku POR_VYBER_MIN_HLASKA.
 *   – Základ nejde odškrtnout (je vždy mezi vybranými).
 *   – Smazaná varianta se z uloženého výběru tiše vynechá; zbudou-li méně
 *     než 2, platí výchozí stav. Smazaný základ nahradí nejstarší
 *     z vybraných.
 *   – „Jen odeslané" = varianty se zámkem cenové nabídky (variantaUzamcena).
 * ============================================================ */

const POR_VYBER_MIN_HLASKA = 'Porovnávají se aspoň dvě varianty — nejdřív zaškrtněte jinou.';
const POR_VYBER_ZAKLAD_HLASKA = 'Základ rozdílu nejde odškrtnout — nejdřív zvolte jiný základ.';
const POR_VYBER_ODESLANE_HLASKA = 'Odeslané nabídky (se zámkem) jsou méně než dvě — výběr zůstává.';
const POR_VYBER_KLIC = 'kng_fp_vyber_v1:';

/* pořadí stáří: [ {id, i, t} ] od nejstarší po nejnovější */
function porVyberStari(varianty) {
  return (varianty || []).map((v, i) => {
    const t = v && v.vytvoreno ? Date.parse(v.vytvoreno) : NaN;
    return { id: v.id, i, t: isFinite(t) ? t : null };
  }).sort((a, b) => {
    if (a.t != null && b.t != null && a.t !== b.t) return a.t - b.t;
    return a.i - b.i;
  });
}

/* ids v pořadí zakázky (tabulka drží pořadí variant, jak je obchodník zná) */
function porVyberPoradi(varianty, ids) {
  const m = new Set(ids);
  return (varianty || []).map(v => v.id).filter(id => m.has(id));
}

/* nejstarší z daných ids */
function porVyberNejstarsi(varianty, ids) {
  const m = new Set(ids);
  const s = porVyberStari(varianty).find(x => m.has(x.id));
  return s ? s.id : (ids[0] || null);
}

function porovnaniVyberVychozi(varianty) {
  const vs = varianty || [];
  if (vs.length < 2) return { ids: vs.map(v => v.id), zakladId: vs[0] ? vs[0].id : null };
  const st = porVyberStari(vs);
  const dve = st.slice(-2);              // dvě nejnovější
  return { ids: porVyberPoradi(vs, dve.map(x => x.id)), zakladId: dve[0].id };   // starší = základ
}

/* Uložený (nebo jakýkoli) výběr srovná s aktuálními variantami. */
function porovnaniVyberPlatny(varianty, vyber) {
  const vs = varianty || [];
  const ids0 = vyber && Array.isArray(vyber.ids) ? vyber.ids : null;
  if (!ids0 || vs.length < 2) return porovnaniVyberVychozi(vs);
  const ids = porVyberPoradi(vs, ids0);
  if (ids.length < 2) return porovnaniVyberVychozi(vs);
  const zakladId = ids.indexOf(vyber.zakladId) >= 0 ? vyber.zakladId : porVyberNejstarsi(vs, ids);
  return { ids, zakladId };
}

/* Zaškrtnutí / odškrtnutí varianty → { vyber, hlaska } */
function porovnaniVyberPrepni(varianty, vyber, id) {
  const v = porovnaniVyberPlatny(varianty, vyber);
  if (!(varianty || []).some(x => x.id === id)) return { vyber: v, hlaska: '' };
  if (v.ids.indexOf(id) < 0)
    return { vyber: { ids: porVyberPoradi(varianty, v.ids.concat([id])), zakladId: v.zakladId }, hlaska: '' };
  if (id === v.zakladId) return { vyber: v, hlaska: POR_VYBER_ZAKLAD_HLASKA };
  if (v.ids.length <= 2) return { vyber: v, hlaska: POR_VYBER_MIN_HLASKA };
  return { vyber: { ids: v.ids.filter(x => x !== id), zakladId: v.zakladId }, hlaska: '' };
}

/* Volba základu rozdílu — jen z vybraných variant. */
function porovnaniVyberZaklad(varianty, vyber, id) {
  const v = porovnaniVyberPlatny(varianty, vyber);
  if (v.ids.indexOf(id) < 0) return v;
  return { ids: v.ids, zakladId: id };
}

function porovnaniVyberVse(varianty, vyber) {
  const v = porovnaniVyberPlatny(varianty, vyber);
  return { ids: (varianty || []).map(x => x.id), zakladId: v.zakladId };
}

/* „Jen odeslané": varianty, pro které jeOdeslana(v) platí → { vyber, hlaska } */
function porovnaniVyberOdeslane(varianty, vyber, jeOdeslana) {
  const v = porovnaniVyberPlatny(varianty, vyber);
  const ids = (varianty || []).filter(x => jeOdeslana(x)).map(x => x.id);
  if (ids.length < 2) return { vyber: v, hlaska: POR_VYBER_ODESLANE_HLASKA };
  const zakladId = ids.indexOf(v.zakladId) >= 0 ? v.zakladId : porVyberNejstarsi(varianty, ids);
  return { vyber: { ids, zakladId }, hlaska: '' };
}

/* Je výběr právě výchozí? (odkaz „Výchozí" se pak netlačí) */
function porovnaniVyberJeVychozi(varianty, vyber) {
  const a = porovnaniVyberPlatny(varianty, vyber), b = porovnaniVyberVychozi(varianty);
  return a.zakladId === b.zakladId && a.ids.join('|') === b.ids.join('|');
}

/* Pohled na zakázku jen s vybranými variantami (mělká kopie, ZAK se nemění)
 * a id základu pro porovnaniVariant / porovnaniPolozek (opts.zakladId). */
function porovnaniVyberPouzij(zak, vyber) {
  const v = porovnaniVyberPlatny(zak.varianty, vyber);
  const m = new Set(v.ids);
  return { zak: Object.assign({}, zak, { varianty: zak.varianty.filter(x => m.has(x.id)) }),
           zakladId: v.zakladId, vyber: v };
}

/* Klíč v úložišti prohlížeče: číslo zakázky; zakázka bez čísla (předloha)
 * se pozná podle id své první varianty. */
function porovnaniVyberKlic(zak) {
  const c = String((zak && zak.cislo) || '').trim();
  const predloha = typeof ZAK_CISLO_PREDLOHA === 'string' ? ZAK_CISLO_PREDLOHA.trim() : '';
  if (c && c !== predloha) return POR_VYBER_KLIC + c;
  const v0 = zak && Array.isArray(zak.varianty) && zak.varianty[0];
  return POR_VYBER_KLIC + 'v:' + (v0 ? v0.id : '');
}

if (typeof module !== 'undefined')
  module.exports = { POR_VYBER_MIN_HLASKA, POR_VYBER_ZAKLAD_HLASKA, POR_VYBER_ODESLANE_HLASKA, POR_VYBER_KLIC,
    porovnaniVyberVychozi, porovnaniVyberPlatny, porovnaniVyberPrepni, porovnaniVyberZaklad,
    porovnaniVyberVse, porovnaniVyberOdeslane, porovnaniVyberJeVychozi, porovnaniVyberPouzij,
    porovnaniVyberKlic };
