/* ============================================================
 * ÚKOLY ADMINISTRÁTORA V LIŠTĚ (#894 UA1, J. V. 9. 12. 2026: „potřeboval
 * bych mít v horní liště nějakou informativní ikonu s počtem úkolů, které na
 * mě jako administrátora čekají na schválení nebo zpracování"; varianta A
 * návrhu podklady/navrhy/NAVRH_894_UKOLY_ADMIN_2026-12-09.md).
 *
 * Čistá logika (žádný DOM, žádná síť): z dat, která prohlížeč administrátora
 * už má nebo si načte, složí skupiny úkolů, jejich počty a barvu odznaku.
 * Počítá se jen to, co v aplikaci opravdu má stav „čeká":
 *   1. schválení slev a cenových výjimek — rejstřík /api/schvalovani, stav
 *      „čeká na schválení" (administrátor smí rozhodnout vždy, schvalovani.js);
 *      blokují tisk nabídky obchodníkovi → odznak červený;
 *   2. připomínky nepřečtené správcem (bez zrcadel Pipedrive, ta posílá server
 *      zvlášť a do „Nové" se nepočítají);
 *   3. „Pipedrive – nepřeneseno" (záznamy a smazané zakázky, jako pnUiPocet);
 *   4. databáze a zálohy: denní kopie na Disk čeká, nepotvrzené varování
 *      retence, poslední pokus o noční zálohu skončil chybou.
 * Nepočítá se (není to fronta): odemčení odeslané nabídky / prodeje, nové
 * účty, zveřejnění ceníku a šablon.
 *
 * Výstup nese jen texty a odkazy na místo (klíč zakázky, index záznamu),
 * žádnou částku: rejstřík schvalování je bez částek a tak to má zůstat.
 * ============================================================ */

const UKOLY_SKUPINY = [
  { id: 'schvalovani', nazev: 'Schválení slev a výjimek', proc: 'blokují odeslání nabídky', blokuje: true },
  { id: 'pripominky', nazev: 'Připomínky', proc: 'nepřečtené' },
  { id: 'pipedrive', nazev: 'Pipedrive – nepřeneseno', proc: 'zápis neproběhl' },
  { id: 'databaze', nazev: 'Databáze a zálohy', proc: 'údržba' },
];
const UKOLY_CEKA = 'čeká na schválení';
const UKOLY_MAX_RADKU = 8;          // v panelu nejvýš tolik řádků na skupinu, zbytek „a další N"
const UKOLY_OBNOVA_MS = 5 * 60 * 1000;
const UKOLY_PRIP_TYP = { chyba: 'Chyba', cena: 'Cena', navrh: 'Návrh', dotaz: 'Dotaz' };

function _ut(x, max) { const s = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return max && s.length > max ? s.slice(0, max - 1) + '…' : s; }
function _uDatum(iso) {
  const t = Date.parse(typeof iso === 'string' ? iso : '');
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  return d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
function _uZakazka(z) { return [_ut(z && z.cislo), _ut(z && z.nazevAkce, 60)].filter(Boolean).join(' · ') || 'zakázka bez čísla'; }

/* 1. schvalování: řádky rejstříku ve stavu „čeká". */
function ukolySchvalovani(zadosti) {
  return (Array.isArray(zadosti) ? zadosti : []).filter(z => z && typeof z === 'object'
    && ((z.sleva && z.sleva.stav === UKOLY_CEKA) || (z.vyjimka && z.vyjimka.stav === UKOLY_CEKA)))
    .map(z => {
      const v = _ut(z.variantaNazev || z.variantaId, 40);
      const nadpis = _uZakazka(z) + (v ? ', ' + v : '') + (z.cast === 'proj' ? ' (PROJ)' : '');
      if (z.sleva && z.sleva.stav === UKOLY_CEKA) {
        const sl = z.sleva;
        const stitek = sl.ztrata ? 'ztráta' : (sl.podMezi ? 'pod mezí marže' : 'nad strop');
        const proc = (+sl.procenta || 0).toLocaleString('cs-CZ');
        const popis = ['sleva ' + proc + ' %', sl.ztrata ? 'nabídka ve ztrátě, rozhoduje jen administrátor' : (sl.podMezi ? 'pod mezí marže' : ''),
          _ut(sl.poznamka, 80)].filter(Boolean).join(' · ');
        return { stitek, typ: sl.ztrata || !sl.podMezi ? 'r' : 'o', nadpis, popis, akce: { co: 'zakazka', klic: String(z.klic || '') } };
      }
      const vy = z.vyjimka;
      const co = [+vy.polozek ? (+vy.polozek) + ' položek ceníku' : '', +vy.pasu ? (+vy.pasu) + ' pásů „jiné"' : ''].filter(Boolean).join(', ');
      const popis = ['cenová výjimka' + (co ? ': ' + co : ''), vy.pozadal ? 'požádal(a) ' + _ut(vy.pozadal, 60) : '', _uDatum(vy.pozadalKdy)].filter(Boolean).join(' · ');
      return { stitek: 'výjimka', typ: 'o', nadpis, popis, akce: { co: 'zakazka', klic: String(z.klic || '') } };
    });
}
/* 2. připomínky: nepřečtené správcem, bez zrcadel Pipedrive. */
function ukolyPripominky(seznam) {
  return (Array.isArray(seznam) ? seznam : []).filter(p => p && typeof p === 'object' && !p.prectenoSpravcem && p.typ !== 'pipedrive')
    .sort((a, b) => String(b.kdy || '').localeCompare(String(a.kdy || '')))
    .map(p => ({ stitek: UKOLY_PRIP_TYP[p.typ] || 'Připomínka', typ: p.typ === 'chyba' ? 'r' : (p.typ === 'cena' ? 'o' : 'b'),
      nadpis: _ut(p.text, 90) || _ut(p.id),
      popis: [_ut(p.id), _ut(p.autorJmeno || p.autor, 60), p.zdroj === 'test' ? 'test' : '', _uDatum(p.kdy)].filter(Boolean).join(' · '),
      akce: { co: 'pripominka', id: String(p.id || '') } }));
}
/* 3. Pipedrive – nepřeneseno: stejné počítání jako pnUiPocet. */
function ukolyPipedrive(polozky, smazane) {
  const out = [];
  (Array.isArray(polozky) ? polozky : []).forEach((p, i) => ((p && Array.isArray(p.zaznamy)) ? p.zaznamy : []).forEach(z => {
    if (!z || typeof z !== 'object') return;
    out.push({ stitek: _ut(z.id, 12) || 'PN', typ: 'o', nadpis: _ut(p.cisloZakazky || p.soubor, 60) + ' · ' + _ut(z.druhText || z.druh, 40),
      popis: [_ut(z.duvodText || z.duvod, 80), +z.pocet > 1 ? 'pokusů ' + (+z.pocet) : '', z.odvozeny ? 'po 30 min' : _uDatum(z.kdy)].filter(Boolean).join(' · '),
      akce: { co: 'pn', i } });
  }));
  (Array.isArray(smazane) ? smazane : []).forEach(s => {
    if (!s || typeof s !== 'object') return;
    out.push({ stitek: _ut(s.id, 12) || 'PN', typ: 'g', nadpis: _ut(s.cisloZakazky || s.soubor, 60), popis: 'zakázka je smazaná — záznam jen ke zrušení',
      akce: { co: 'pn', i: -1 } });
  });
  return out;
}
/* 4. databáze a zálohy. z = { kopieDiskCeka, retence (výsledek uloRetenceVarovani), otiskChyba (text) } */
function ukolyDatabaze(z) {
  const x = z && typeof z === 'object' ? z : {};
  const out = [];
  if (x.kopieDiskCeka && typeof x.kopieDiskCeka === 'object')
    out.push({ stitek: 'Disk', typ: 'o', nadpis: 'Denní kopie zálohy na Disk čeká', popis: _ut(x.kopieDiskCeka.text, 160), akce: { co: 'kopieDisk' } });
  if (x.retence && typeof x.retence === 'object')
    out.push({ stitek: 'retence', typ: 'r', nadpis: x.retence.poskozeny ? 'Záznam varování pojistky záloh je poškozený' : 'Úbytek dat v noční záloze čeká na potvrzení',
      popis: 'mazání starých záloh stojí' + (+x.retence.dnu ? ' ' + (+x.retence.dnu) + ' dní' : ''), akce: { co: 'databaze' } });
  if (x.otiskChyba) out.push({ stitek: 'záloha', typ: 'r', nadpis: 'Poslední pokus o zálohu selhal', popis: _ut(x.otiskChyba, 160), akce: { co: 'databaze' } });
  return out;
}

/* Souhrn pro lištu a panel. vstup = { schvalovani: zadosti | null, pripominky: seznam | null,
 * pn: { polozky, smazane } | null, databaze: {…} | null, chyby: { schvalovani?, pripominky?, pn? } }.
 * null = zdroj se nenačetl (nepočítá se, v panelu věta). */
function ukolySestav(vstup) {
  const v = vstup && typeof vstup === 'object' ? vstup : {};
  const radky = {
    schvalovani: v.schvalovani ? ukolySchvalovani(v.schvalovani) : [],
    pripominky: v.pripominky ? ukolyPripominky(v.pripominky) : [],
    pipedrive: v.pn ? ukolyPipedrive(v.pn.polozky, v.pn.smazane) : [],
    databaze: ukolyDatabaze(v.databaze),
  };
  const chyby = v.chyby && typeof v.chyby === 'object' ? v.chyby : {};
  const skupiny = UKOLY_SKUPINY.map(s => ({ id: s.id, nazev: s.nazev, proc: s.proc, blokuje: !!s.blokuje,
    pocet: radky[s.id].length, polozky: radky[s.id].slice(0, UKOLY_MAX_RADKU),
    dalsich: Math.max(0, radky[s.id].length - UKOLY_MAX_RADKU), chyba: _ut(chyby[s.id], 200) }));
  const celkem = skupiny.reduce((n, s) => n + s.pocet, 0);
  const blokuje = skupiny.some(s => s.blokuje && s.pocet > 0);
  return { celkem, blokuje, barva: !celkem ? 'sedy' : (blokuje ? 'cerveny' : 'oranzovy'), skupiny };
}

if (typeof module !== 'undefined') module.exports = {
  UKOLY_SKUPINY, UKOLY_CEKA, UKOLY_MAX_RADKU, UKOLY_OBNOVA_MS, ukolySchvalovani, ukolyPripominky, ukolyPipedrive, ukolyDatabaze, ukolySestav,
};
