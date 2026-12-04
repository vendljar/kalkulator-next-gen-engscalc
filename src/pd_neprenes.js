/* ============================================================================
 * PIPEDRIVE – NEPŘENESENO (#857 PN1, rozhodnutí J. V. 2. 12. 2026 O1–O8,
 * návrh podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md, revize FABLE 2
 * P1–P8 a upřesnění U1–U4)
 *
 * Čistá logika (žádný DOM, žádná síť, žádné hodiny — čas `ted` v ms dodá
 * volající, na serveru je to čas serveru, U3). Čte ji server (jadro_moduly.cjs)
 * i prohlížeč (build.py, CORE). Záznam píše JEN server.
 *
 * zak.pdNeprenes = {
 *   n,                                   // pořadí posledního PN-<n> v zakázce
 *   zaznamy: [ { id: 'PN-<n>', druh, duvod, varianta, zamekKdy, cislo, deal,
 *                kdo: { email, jmeno }, kdy, pocet, posledni: { kdy, veta },
 *                pole: [klíče], stav: 'otevreny'|'dohran'|'zrusen',
 *                uzavrel?: { kdo, kdy, pozn } } ],
 *   stopy:   [ { druh: 'nezapisovat'|'bezDealuNikdy'|'bezDealuPozdeji',
 *                varianta, zamekKdy, kdo, kdy, ceka? } ], // jen stopa, ne záznam
 *                // ceka: true (PN2 D2) = „deal doplním později“ zvolené, když kontext
 *                // PN nedoběhl — záznam založí nejbližší zápis zakázky s aktivním PN
 *   prepojeno?: { deal, kdy },           // U4: od kdy běží lhůta po přepojení
 *   znacka?: { otevrene, kandidat }      // pro rejstřík (Přehled, seznam)
 * }
 *
 * Zásady:
 *   · záznam vzniká jen se zapnutým zápisem a napojením (O2) — o tom rozhoduje
 *     volající (`ctx.aktivni`); odvozené spouštěče jen pro zámky / prodeje
 *     od nasazení PN (O3, `ctx.od`);
 *   · na zakázka × druh × varianta × zámek je nejvýš jeden OTEVŘENÝ záznam,
 *     další selhání zvýší `pocet` a přepíše poslední větu;
 *   · odvozené spouštěče (nerozhodnuto, ověření fáze nedoběhlo) se počítají,
 *     při čtení se nic nezapisuje (P2) — záznamem se stanou až při uložení;
 *   · u odvozeného záznamu je „kdo“ ten, kdo tiskl / prodal (U2), ne ten, kdo
 *     zrovna ukládal;
 *   · bez hodnot polí, cen, osob a údajů z Pipedrive — jen klíče polí a pevné
 *     věty (do zrcadla v připomínkách jde pevná šablona).
 * ============================================================================ */

const PN_POLE = 'pdNeprenes';
const PN_LHUTA_MS = 30 * 60 * 1000;          // O1 / O8: 30 min
const PN_MAX_ZAKAZKA = 20;                   // záznamů na zakázku
const PN_STOPY_MAX = 50;
const PN_VETA_MAX = 300;
const PN_POLE_MAX = 40;
const PN_DRUHY = ['odeslani', 'prodej', 'organizace', 'kontakty', 'faze', 'odkaz', 'zakaznik'];   // zakaznik = #849 (rezervováno)
const PN_DUVODY = ['bezDealu', 'spojeni', 'casLimit', 'pipedrive', 'odmitnuto', 'nerozhodnuto', 'castecne', 'bezPrava',
  'vracena', 'neovereno', 'chyba', 'vice', 'bez-ico'];
const PN_STAVY = ['otevreny', 'dohran', 'zrusen'];
const PN_STOPY = ['nezapisovat', 'bezDealuNikdy', 'bezDealuPozdeji'];
const PN_ODESLANI_TYPY = ['nabidka', 'nabidkaTisk', 'nabidkaProj', 'nabidkaProjTisk'];
const PN_ID_TVAR = /^PN-[1-9]\d{0,5}$/;
const PN_DEAL_TVAR = /^[1-9][0-9]{0,11}$/;
const PN_VAR_TVAR = /^[A-Za-z0-9._:-]{1,80}$/;
const PN_KLIC_POLE_TVAR = /^[A-Za-z][A-Za-z0-9_]{0,40}$/;
const PN_EMAIL_TVAR = /^[^\s@<>]{1,200}@[^\s@<>]{1,200}$/;
/* Pevné důvody automatického zrušení (P4, U4). */
const PN_ZRUSENO_ZASTARALE = 'zastaralý — zámek varianty se změnil';
const PN_ZRUSENO_VARIANTA = 'zastaralý — varianta už v zakázce není';
const PN_ZRUSENO_PREPOJENO = 'zastaralý — zakázka je přepojená na jiný deal';
const PN_ZRUSENO_PRODEJ = 'zastaralý — prodej varianty byl odemčen';
const PN_ZRUSENO_BEZ_DEALU = 'zastaralý — vazba na deal byla zrušena';   // N7: zrušení vazby (ne přepojení)

const PN_DRUH_TEXT = {
  odeslani: 'odeslání nabídky', prodej: 'zápis prodeje', organizace: 'organizace vítěze', kontakty: 'kontakty vítěze',
  faze: 'fáze dealu', odkaz: 'odkaz na kalkulaci v dealu', zakaznik: 'organizace a osoba dalšího zákazníka',
};
const PN_DUVOD_TEXT = {
  bezDealu: 'zakázka není navázaná na deal', spojeni: 'spojení s Pipedrive se nepodařilo',
  casLimit: 'Pipedrive neodpověděl včas', pipedrive: 'Pipedrive zápis odmítl', odmitnuto: 'server zápis odmítl',
  nerozhodnuto: 'zápis do Pipedrive se do 30 minut nepotvrdil ani neodmítl', castecne: 'zápis proběhl jen zčásti',
  bezPrava: 'tiskař nemá právo zapisovat do Pipedrive', vracena: 'Pipedrive vrátil fázi dealu',
  neovereno: 'ověření fáze dealu nedoběhlo', chyba: 'zápis se nepovedl', vice: 'organizaci nejde jednoznačně určit',
  'bez-ico': 'zákazník nemá IČO',
};

function _pnTxt(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max || 200);
}
function _pnIso(v) {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? new Date(t).toISOString() : '';
}
function _pnKdo(k) {
  if (!k || typeof k !== 'object' || Array.isArray(k)) return { email: '', jmeno: '' };
  const email = _pnTxt(k.email, 254).toLowerCase();
  return { email: PN_EMAIL_TVAR.test(email) ? email : '', jmeno: _pnTxt(k.jmeno, 120) };
}
function _pnVar(v) { return typeof v === 'string' && PN_VAR_TVAR.test(v) ? v : ''; }
function _pnDeal(d) { const s = String(d == null ? '' : d).trim(); return PN_DEAL_TVAR.test(s) ? s : ''; }

/* Klíč deduplikace: druh × varianta × zámek. */
function pdNeprenesKlic(x) {
  return [x && x.druh, x && x.varianta || '', x && x.zamekKdy || ''].join('|');
}

/* ---------- očista (server drží jen tento tvar) ---------- */
function pdNeprenesZaznamNorm(z) {
  if (!z || typeof z !== 'object' || Array.isArray(z)) return null;
  if (!PN_ID_TVAR.test(String(z.id || '')) || !PN_DRUHY.includes(z.druh) || !PN_DUVODY.includes(z.duvod)
    || !PN_STAVY.includes(z.stav)) return null;
  const o = {
    id: z.id, druh: z.druh, duvod: z.duvod, varianta: _pnVar(z.varianta), zamekKdy: _pnIso(z.zamekKdy),
    cislo: _pnTxt(z.cislo, 120), deal: _pnDeal(z.deal), kdo: _pnKdo(z.kdo), kdy: _pnIso(z.kdy),
    pocet: Math.max(1, Math.min(9999, Math.floor(+z.pocet) || 1)),
    posledni: { kdy: _pnIso(z.posledni && z.posledni.kdy), veta: _pnTxt(z.posledni && z.posledni.veta, PN_VETA_MAX) },
    pole: (Array.isArray(z.pole) ? z.pole : []).filter(k => typeof k === 'string' && PN_KLIC_POLE_TVAR.test(k)).slice(0, PN_POLE_MAX),
    stav: z.stav,
  };
  if (!o.kdy) return null;
  if (o.stav !== 'otevreny') {
    const u = z.uzavrel && typeof z.uzavrel === 'object' ? z.uzavrel : {};
    o.uzavrel = { kdo: _pnKdo(u.kdo), kdy: _pnIso(u.kdy) || o.kdy, pozn: _pnTxt(u.pozn, PN_VETA_MAX) };
  }
  return o;
}
function pdNeprenesStopaNorm(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s) || !PN_STOPY.includes(s.druh)) return null;
  const kdy = _pnIso(s.kdy);
  if (!kdy) return null;
  const o = { druh: s.druh, varianta: _pnVar(s.varianta), zamekKdy: _pnIso(s.zamekKdy), kdo: _pnKdo(s.kdo), kdy };
  if (s.ceka === true && s.druh === 'bezDealuPozdeji') o.ceka = true;   // PN2 D2
  return o;
}
function pdNeprenesNorm(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const zaznamy = (Array.isArray(x.zaznamy) ? x.zaznamy : []).map(pdNeprenesZaznamNorm).filter(Boolean);
  const videno = new Set();
  const jedinecne = zaznamy.filter(z => (videno.has(z.id) ? false : (videno.add(z.id), true))).slice(-PN_MAX_ZAKAZKA);
  const stopy = (Array.isArray(x.stopy) ? x.stopy : []).map(pdNeprenesStopaNorm).filter(Boolean).slice(-PN_STOPY_MAX);
  const nMax = jedinecne.reduce((m, z) => Math.max(m, +z.id.slice(3)), 0);
  const o = { n: Math.max(nMax, Math.min(999999, Math.floor(+x.n) || 0)), zaznamy: jedinecne, stopy };
  const p = x.prepojeno;
  if (p && typeof p === 'object' && _pnDeal(p.deal) && _pnIso(p.kdy)) o.prepojeno = { deal: _pnDeal(p.deal), kdy: _pnIso(p.kdy) };
  const zn = x.znacka;
  if (zn && typeof zn === 'object') {
    const ot = Math.max(0, Math.min(PN_MAX_ZAKAZKA, Math.floor(+zn.otevrene) || 0));
    const ka = _pnIso(zn.kandidat);
    if (ot || ka) o.znacka = Object.assign({ otevrene: ot }, ka ? { kandidat: ka } : {});
  }
  if (!o.zaznamy.length && !o.stopy.length && !o.prepojeno && !o.znacka && !o.n) return null;
  return o;
}
function _pnKontejner(zak) {
  const c = pdNeprenesNorm(zak && zak[PN_POLE]) || { n: 0, zaznamy: [], stopy: [] };
  return c;
}
function _pnUloz(zak, c) {
  if (!c.zaznamy.length && !c.stopy.length && !c.prepojeno && !c.znacka && !c.n) delete zak[PN_POLE];
  else {
    const o = { n: c.n, zaznamy: c.zaznamy, stopy: c.stopy };
    if (c.prepojeno) o.prepojeno = c.prepojeno;
    if (c.znacka) o.znacka = c.znacka;
    zak[PN_POLE] = o;
  }
}

/* ---------- založení / uzavření ---------- */
/* udaj = { druh, duvod, varianta, zamekKdy, cislo, deal, kdo, veta, pole }.
 * Vrací { zaznam, novy } nebo { strop: true } (21. otevřený) / { chyba } (tvar). */
function pdNeprenesZaloz(zak, udaj, ted) {
  if (!zak || typeof zak !== 'object') return { chyba: 'zakázka chybí' };
  const u = udaj && typeof udaj === 'object' ? udaj : {};
  if (!PN_DRUHY.includes(u.druh) || !PN_DUVODY.includes(u.duvod)) return { chyba: 'neznámý druh nebo důvod' };
  const kdy = new Date(Number.isFinite(+ted) ? +ted : 0).toISOString();
  const c = _pnKontejner(zak);
  const klic = pdNeprenesKlic({ druh: u.druh, varianta: _pnVar(u.varianta), zamekKdy: _pnIso(u.zamekKdy) });
  const veta = _pnTxt(u.veta || pdNeprenesDuvodText(u.duvod), PN_VETA_MAX);
  const pole = (Array.isArray(u.pole) ? u.pole : []).filter(k => typeof k === 'string' && PN_KLIC_POLE_TVAR.test(k)).slice(0, PN_POLE_MAX);
  const otevreny = c.zaznamy.find(z => z.stav === 'otevreny' && pdNeprenesKlic(z) === klic);
  if (otevreny) {
    otevreny.pocet = Math.min(9999, otevreny.pocet + 1);
    otevreny.duvod = u.duvod;
    otevreny.posledni = { kdy, veta };
    if (pole.length) otevreny.pole = pole;
    if (_pnDeal(u.deal)) otevreny.deal = _pnDeal(u.deal);
    _pnUloz(zak, c);
    return { zaznam: otevreny, novy: false };
  }
  if (c.zaznamy.filter(z => z.stav === 'otevreny').length >= PN_MAX_ZAKAZKA) return { strop: true };
  /* Strop 20: uzavřené vypadávají od nejstaršího, otevřené nikdy. */
  while (c.zaznamy.length >= PN_MAX_ZAKAZKA) {
    const i = c.zaznamy.findIndex(z => z.stav !== 'otevreny');
    if (i < 0) break;
    c.zaznamy.splice(i, 1);
  }
  c.n = Math.min(999999, c.n + 1);
  const z = pdNeprenesZaznamNorm({ id: 'PN-' + c.n, druh: u.druh, duvod: u.duvod, varianta: u.varianta, zamekKdy: u.zamekKdy,
    cislo: u.cislo, deal: u.deal, kdo: u.kdo, kdy, pocet: 1, posledni: { kdy, veta }, pole, stav: 'otevreny' });
  c.zaznamy.push(z);
  _pnUloz(zak, c);
  return { zaznam: z, novy: true };
}

/* Uzavře OTEVŘENÉ záznamy, které odpovídají filtru { druh (řetězec nebo pole),
 * varianta?, zamekKdy?, deal? }. stav 'dohran' | 'zrusen'. Vrací uzavřené. */
function pdNeprenesUzavri(zak, filtr, stav, uzavrel, ted) {
  if (!zak || typeof zak !== 'object' || !['dohran', 'zrusen'].includes(stav)) return [];
  const c = _pnKontejner(zak);
  const f = filtr && typeof filtr === 'object' ? filtr : {};
  const druhy = Array.isArray(f.druh) ? f.druh : (f.druh ? [f.druh] : null);
  const kdy = new Date(Number.isFinite(+ted) ? +ted : 0).toISOString();
  const out = [];
  for (const z of c.zaznamy) {
    if (z.stav !== 'otevreny') continue;
    if (f.id && z.id !== f.id) continue;
    if (druhy && !druhy.includes(z.druh)) continue;
    if (f.varianta !== undefined && z.varianta !== (f.varianta || '')) continue;
    if (f.zamekKdy !== undefined && z.zamekKdy !== (_pnIso(f.zamekKdy) || '')) continue;
    if (f.deal !== undefined && z.deal !== _pnDeal(f.deal)) continue;
    z.stav = stav;
    const u = uzavrel && typeof uzavrel === 'object' ? uzavrel : {};
    z.uzavrel = { kdo: _pnKdo(u.kdo), kdy, pozn: _pnTxt(u.pozn, PN_VETA_MAX) };
    out.push(z);
  }
  if (out.length) _pnUloz(zak, c);
  return out;
}

function pdNeprenesStopa(zak, stopa, ted) {
  if (!zak || typeof zak !== 'object') return null;
  const c = _pnKontejner(zak);
  const s = pdNeprenesStopaNorm(Object.assign({}, stopa, { kdy: new Date(Number.isFinite(+ted) ? +ted : 0).toISOString() }));
  if (!s) return null;
  if (!c.stopy.some(x => x.druh === s.druh && x.varianta === s.varianta && x.zamekKdy === s.zamekKdy)) {
    c.stopy.push(s);
    c.stopy = c.stopy.slice(-PN_STOPY_MAX);
  }
  _pnUloz(zak, c);
  return s;
}
function pdNeprenesMaStopu(zak, druh, varianta, zamekKdy) {
  const c = pdNeprenesNorm(zak && zak[PN_POLE]);
  if (!c) return false;
  return c.stopy.some(s => s.druh === druh && (varianta === undefined || s.varianta === (varianta || ''))
    && (zamekKdy === undefined || s.zamekKdy === (_pnIso(zamekKdy) || '')));
}

/* PN2 D2 (dorevize PN1 FABLE 4): stopa „deal doplním později“ uložená v době, kdy kontext PN
 * nedoběhl (čtení času nasazení přes mez) — záznam „tisk bez dealu“ nezanikne natrvalo, založí
 * ho nejbližší zápis zakázky serverem s AKTIVNÍM PN. „Kdo“ je tiskař ze stopy (U2). Stopa přestane
 * čekat, když: záznam vznikl; zakázka mezitím dostala deal (pak platí „nerozhodnuto“); zámek
 * varianty se změnil nebo varianta zmizela (zastaralé); záznam téhož klíče už existuje.
 * Vrací { zalozene: [záznam…], strop }. Volá jen server při zápisu (P2). */
function pdNeprenesZeStop(zak, ted, ctx) {
  const vysl = { zalozene: [], strop: 0 };
  if (!zak || typeof zak !== 'object' || !ctx || ctx.aktivni !== true) return vysl;
  const c0 = pdNeprenesNorm(zak[PN_POLE]);
  if (!c0 || !c0.stopy.some(s => s.ceka)) return vysl;
  const deal = _pnDeal(zak.pdDealId);
  for (const st of c0.stopy.filter(s => s.ceka)) {
    const v = (Array.isArray(zak.varianty) ? zak.varianty : []).find(x => x && x.id === st.varianta);
    const platny = !deal && v && v.zamek && v.zamek.zamceno === true && _pnIso(v.zamek.kdy) === st.zamekKdy;
    const klic = pdNeprenesKlic({ druh: 'odeslani', varianta: st.varianta, zamekKdy: st.zamekKdy });
    const c = _pnKontejner(zak);
    let hotovo = !platny || c.zaznamy.some(z => pdNeprenesKlic(z) === klic);
    if (!hotovo) {
      const r = pdNeprenesZaloz(zak, { druh: 'odeslani', duvod: 'bezDealu', varianta: st.varianta, zamekKdy: st.zamekKdy, deal: '',
        cislo: pdNeprenesCisloVarianty(zak, v), kdo: st.kdo, veta: 'Nabídka vytištěná bez dealu — deal doplní obchodník později.' }, ted);
      if (r.strop) vysl.strop++;
      else { hotovo = true; if (r.zaznam && r.novy) vysl.zalozene.push(r.zaznam); }
    }
    if (hotovo) {
      const cc = _pnKontejner(zak);
      for (const s of cc.stopy) if (s.ceka && s.druh === st.druh && s.varianta === st.varianta && s.zamekKdy === st.zamekKdy) delete s.ceka;
      _pnUloz(zak, cc);
    }
  }
  return vysl;
}

/* ---------- pomocné čtení zakázky ---------- */
function _pnZamekCas(z) {
  /* U3: rozhoduje čas serveru — `prijato` zapisuje server u nového zámku. */
  const p = Date.parse(z && z.prijato), k = Date.parse(z && z.kdy);
  return Number.isFinite(p) ? p : (Number.isFinite(k) ? k : NaN);
}
function _pnRidici(zak) {
  const vs = (zak && Array.isArray(zak.varianty) ? zak.varianty : []).filter(x => x && typeof x === 'object');
  if (!vs.length) return null;
  return typeof ridiciVarianta === 'function' ? ridiciVarianta({ varianty: vs }) : (vs.find(x => x.ridici) || vs[0]);
}
function _pnProdej(zak) {
  if (typeof prodStav === 'function') return prodStav(zak);
  const v = (zak && Array.isArray(zak.varianty) ? zak.varianty : []).find(x => x && x.prodano && typeof x.prodano === 'object' && x.prodano.datum);
  return v ? { v, prodano: v.prodano } : null;
}
function pdNeprenesCisloVarianty(zak, v) {
  const z = v && v.zamek;
  const c = (typeof zamekCisloZobraz === 'function' && z ? zamekCisloZobraz(zak, v) : '') || (z && z.cislo)
    || (typeof variantaCislo === 'function' ? variantaCislo(zak, v) : '') || '';
  return _pnTxt(c, 120);
}
/* N5 (revize FABLE 4): první tisk šel DALŠÍMU zákazníkovi (VZ-E3 razítko „komu“
 * v zamek.tisky[0]) — deal vede řídící, odeslání se do Pipedrive nezapisuje,
 * záznam nevzniká (návrh § 2). Stejné pravidlo jako pdOdeslaniJinyZakaznik. */
function pdNeprenesJenDalsiZakaznik(zak, v) {
  const t = v && v.zamek && Array.isArray(v.zamek.tisky) ? v.zamek.tisky[0] : null;
  const k = t && t.zakaznik && typeof t.zakaznik === 'object' ? t.zakaznik : null;
  if (!k || !k.id) return false;
  const rid = typeof vzRidiciId === 'function' ? vzRidiciId(zak) : '';
  return !(rid && String(k.id) === String(rid));
}
function _pnKdoZamku(z) {
  const zp = z && z.zpracovatel && typeof z.zpracovatel === 'object' ? z.zpracovatel : null;
  if (zp && zp.email) return _pnKdo({ email: zp.email, jmeno: zp.jmeno });
  /* zamek.kdo = razítko serveru (B95): „Jméno <email>“ nebo e-mail. */
  const t = String((z && z.kdo) || '');
  const m = /([^\s<>]+@[^\s<>]+)/.exec(t);
  return _pnKdo({ email: m ? m[1] : '', jmeno: t.replace(/<[^>]*>|\S+@\S+/g, '').trim() });
}
function _pnKdoProdeje(p) {
  const t = String((p && p.kdo) || '');
  const m = /([^\s<>()]+@[^\s<>()]+)/.exec(t);
  return _pnKdo({ email: m ? m[1] : '', jmeno: t.replace(/[<(][^>)]*[>)]|\S+@\S+/g, '').trim() });
}

/* ---------- odvozené spouštěče (P2: jen výpočet, nic se nezapisuje) ----------
 * ctx = { aktivni (O2), od (ms; O3 — dřívější zámek / prodej se nepočítá),
 *         stavOdeslani (zak.pdOdeslani v normalizovaném tvaru, ze serveru) }.
 * Vrací { kandidati: [udaj…] (lhůta uplynula), cekaji: [ms základu…] }. */
function pdNeprenesKandidati(zak, ted, ctx) {
  const out = { kandidati: [], cekaji: [] };
  const x = ctx || {};
  if (!zak || typeof zak !== 'object' || x.aktivni !== true) return out;
  const od = Number.isFinite(+x.od) ? +x.od : Infinity;
  const deal = _pnDeal(zak.pdDealId);
  const c = _pnKontejner(zak);
  /* Záznam téhož klíče (i uzavřený) odvozený spouštěč nezopakuje — ale jen pro
   * TENTÝŽ deal (nebo záznam bez dealu): po přepojení (U4) platí nový deal. */
  /* N6: záznam uzavřený DŘÍV, než vznikl základ kandidáta (např. odeslání dohrané zápisem
   * údajů, Word zahájený až potom), kandidáta nezastaví. */
  const existuje = (klic, t) => c.zaznamy.some(z => pdNeprenesKlic(z) === klic && (!z.deal || z.deal === deal)
    && !(z.stav !== 'otevreny' && z.uzavrel && Date.parse(z.uzavrel.kdy) < t));
  const prepojeno = c.prepojeno && c.prepojeno.deal === deal ? Date.parse(c.prepojeno.kdy) : NaN;
  const zaklad = (t) => (Number.isFinite(prepojeno) ? Math.max(t, prepojeno) : t);
  const posud = (t, udaj) => {
    if (!Number.isFinite(t) || t < od) return;
    if (existuje(pdNeprenesKlic(udaj), t)) return;
    if (ted - t >= PN_LHUTA_MS) out.kandidati.push(udaj); else out.cekaji.push(t);
  };
  const rec = zak.pdOdeslani && typeof zak.pdOdeslani === 'object' && zak.pdOdeslani.deal === deal ? zak.pdOdeslani : null;
  const prod = _pnProdej(zak);
  const ridici = _pnRidici(zak);
  for (const v of (Array.isArray(zak.varianty) ? zak.varianty : [])) {
    const z = v && v.zamek;
    if (!z || z.zamceno !== true || !PN_ODESLANI_TYPY.includes(z.typ) || !_pnVar(v.id)) continue;
    const zamekKdy = _pnIso(z.kdy);
    const tZ = _pnZamekCas(z);
    const e = rec && rec.varianty && rec.varianty[v.id] && rec.varianty[v.id].zamekKdy === z.kdy ? rec.varianty[v.id] : null;
    /* O1: zámek CN s dealem bez kroku zápisu a bez „Nezapisovat“ (O4).
     * „Jen poznámka“ (ne-řídící varianta, prodaná zakázka) záznam nezakládá. */
    if (deal && !(e && e.pole) && !pdNeprenesMaStopu(zak, 'nezapisovat', v.id, z.kdy)
      && !prod && (!ridici || ridici.id === v.id) && !pdNeprenesJenDalsiZakaznik(zak, v))
      posud(zaklad(tZ), { druh: 'odeslani', duvod: 'nerozhodnuto', varianta: v.id, zamekKdy, deal,
        cislo: pdNeprenesCisloVarianty(zak, v), kdo: _pnKdoZamku(z), veta: PN_DUVOD_TEXT.nerozhodnuto });
    /* N6 (revize FABLE 4, P3): Word se začal přikládat a do 30 min nedoběhl (pád funkce
     * při nahrávání) = částečný zápis. Word, který se přikládat nezačal, se neeviduje. */
    if (deal && e && e.pole && e.pole.stav === 'zapsano' && e.soubor && e.soubor.stav === 'zahajeno')
      posud(Date.parse(e.soubor.kdy), { druh: 'odeslani', duvod: 'castecne', varianta: v.id, zamekKdy, deal,
        cislo: pdNeprenesCisloVarianty(zak, v), kdo: _pnKdoZamku(z), veta: 'Údaje dealu jsou zapsané, Word se k dealu začal přikládat a nedokončil.' });
    /* P3: ověření fáze po zápisu odeslání nedoběhlo do 30 min. */
    if (deal && e && e.pole && e.pole.stav === 'zapsano' && e.faze && e.faze.stav === 'overuje' && e.faze.deal === deal)
      posud(Date.parse(e.pole.kdy), { druh: 'faze', duvod: 'neovereno', varianta: v.id, zamekKdy, deal,
        cislo: pdNeprenesCisloVarianty(zak, v), kdo: _pnKdoZamku(z), veta: PN_DUVOD_TEXT.neovereno });
  }
  /* O8: prodej s dealem, zápis prodeje chybí nebo čeká (i po přepojení — U4: lhůta od přepojení). */
  if (prod && deal && _pnVar(prod.v.id)) {
    const p = prod.prodano || {};
    const pd = p.pipedrive && typeof p.pipedrive === 'object' ? p.pipedrive : null;
    const z = prod.v.zamek || {};
    const zamekKdy = _pnIso(z.kdy);
    const tP = Date.parse(p.kdy);
    if (!pd || pd.stav === 'ceka')
      posud(zaklad(tP), { druh: 'prodej', duvod: 'nerozhodnuto', varianta: prod.v.id, zamekKdy, deal,
        cislo: pdNeprenesCisloVarianty(zak, prod.v), kdo: _pnKdoProdeje(p), veta: PN_DUVOD_TEXT.nerozhodnuto });
    else if (pd.stav === 'zapsano' && pd.faze && pd.faze.stav === 'overuje' && (!pd.faze.deal || pd.faze.deal === deal))
      posud(Date.parse(pd.kdy), { druh: 'faze', duvod: 'neovereno', varianta: prod.v.id, zamekKdy, deal,
        cislo: pdNeprenesCisloVarianty(zak, prod.v), kdo: _pnKdoProdeje(p), veta: PN_DUVOD_TEXT.neovereno });
  }
  return out;
}

/* ---------- zastaralé (P4, U4) ---------- */
/* Vrací [{ id, pozn }] otevřených záznamů, které už neplatí. */
function pdNeprenesZastarale(zak) {
  const c = pdNeprenesNorm(zak && zak[PN_POLE]);
  if (!c) return [];
  const deal = _pnDeal(zak.pdDealId);
  const prod = _pnProdej(zak);
  const out = [];
  for (const z of c.zaznamy) {
    if (z.stav !== 'otevreny') continue;
    if (z.deal && z.deal !== deal) { out.push({ id: z.id, pozn: deal ? PN_ZRUSENO_PREPOJENO : PN_ZRUSENO_BEZ_DEALU }); continue; }
    if (!z.varianta) continue;
    const v = (Array.isArray(zak.varianty) ? zak.varianty : []).find(x => x && x.id === z.varianta);
    if (!v) { out.push({ id: z.id, pozn: PN_ZRUSENO_VARIANTA }); continue; }
    if (z.zamekKdy && (!v.zamek || v.zamek.zamceno !== true || _pnIso(v.zamek.kdy) !== z.zamekKdy)) {
      out.push({ id: z.id, pozn: PN_ZRUSENO_ZASTARALE }); continue;
    }
    if (z.druh === 'prodej' && (!prod || prod.v.id !== z.varianta)) out.push({ id: z.id, pozn: PN_ZRUSENO_PRODEJ });
  }
  return out;
}

/* ---------- srovnání při zápisu zakázky serverem ----------
 * Zastaralé → zrušit (pevný důvod), U4 → stopa přepojení, odvozené kandidáty →
 * záznam, značka pro rejstřík. Vrací { zalozene, zrusene, strop } (věty do
 * protokolu skládá volající). Volat jen při ZÁPISU zakázky (P2). */
function pdNeprenesSrovnej(zak, ted, ctx) {
  const vysl = { zalozene: [], zrusene: [], strop: 0 };
  if (!zak || typeof zak !== 'object') return vysl;
  const x = ctx || {};
  const deal = _pnDeal(zak.pdDealId);
  for (const s of pdNeprenesZastarale(zak)) {
    const r = pdNeprenesUzavri(zak, { id: s.id }, 'zrusen', { kdo: { email: '', jmeno: 'server' }, pozn: s.pozn }, ted);
    vysl.zrusene.push(...r);
    /* U4: po přepojení běží lhůta pro nový deal znovu — od času serveru. */
    if (s.pozn === PN_ZRUSENO_PREPOJENO && deal) {
      const c = _pnKontejner(zak);
      c.prepojeno = { deal, kdy: new Date(ted).toISOString() };
      _pnUloz(zak, c);
    }
  }
  /* PN2 D2: čekající stopy „deal doplním později“ → záznam (jen s aktivním PN). */
  const zs = pdNeprenesZeStop(zak, ted, x);
  vysl.zalozene.push(...zs.zalozene); vysl.strop += zs.strop;
  const k = pdNeprenesKandidati(zak, ted, x);
  for (const u of k.kandidati) {
    const r = pdNeprenesZaloz(zak, u, ted);
    if (r.strop) vysl.strop++;
    else if (r.zaznam && r.novy) vysl.zalozene.push(r.zaznam);
  }
  pdNeprenesZnackaNastav(zak, k.cekaji);
  return vysl;
}
function pdNeprenesZnackaNastav(zak, cekaji) {
  if (!zak || typeof zak !== 'object') return;
  const c = pdNeprenesNorm(zak[PN_POLE]);
  const otevrene = c ? c.zaznamy.filter(z => z.stav === 'otevreny').length : 0;
  const t = (Array.isArray(cekaji) ? cekaji : []).filter(Number.isFinite);
  const kandidat = t.length ? new Date(Math.min(...t)).toISOString() : '';
  if (!c && !otevrene && !kandidat) return;
  const cc = c || { n: 0, zaznamy: [], stopy: [] };
  if (otevrene || kandidat) cc.znacka = Object.assign({ otevrene }, kandidat ? { kandidat } : {});
  else delete cc.znacka;
  _pnUloz(zak, cc);
}
/* Značka pro rejstřík (uloRejstrikZaznam): jen u zakázky s otevřeným nebo
 * čekajícím záznamem — jinak klíč chybí a rejstřík je beze změny. */
function pdNeprenesRejstrik(zak) {
  const c = pdNeprenesNorm(zak && zak[PN_POLE]);
  if (!c || !c.znacka) return {};
  return { pn: Object.assign({ otevrene: c.znacka.otevrene }, c.znacka.kandidat ? { kandidat: c.znacka.kandidat } : {}) };
}
/* Je kandidát ze značky rejstříku už po lhůtě? (Přehled, seznam — U3: hrana 30 min.) */
function pdNeprenesKandidatPoLhute(kandidat, ted) {
  const t = Date.parse(kandidat);
  return Number.isFinite(t) && ted - t >= PN_LHUTA_MS;
}

/* ---------- texty ---------- */
function pdNeprenesDuvodText(duvod) { return PN_DUVOD_TEXT[duvod] || 'zápis se nepovedl'; }
function pdNeprenesDruhText(druh) { return PN_DRUH_TEXT[druh] || 'zápis do Pipedrive'; }
/* Důvod podle HTTP stavu selhání (502 spojení / 504 časový limit / jiné). */
function pdNeprenesDuvodZeStavu(status) {
  const s = Number(status);
  if (s === 504) return 'casLimit';
  if (s === 502 || s === 503) return 'spojeni';
  if (s === 409 || s === 403) return 'odmitnuto';
  return 'pipedrive';
}
/* Text zrcadla v připomínkách — PEVNÁ ŠABLONA: bez cen, hodnot polí, osob
 * a údajů z Pipedrive. Číslo zakázky / nabídky a číslo dealu jsou naše údaje. */
function pdNeprenesPripominkaText(z, cisloZakazky) {
  const r = z || {};
  return 'Pipedrive – nepřeneseno ' + _pnTxt(r.id, 12) + ': ' + pdNeprenesDruhText(r.druh)
    + (r.cislo ? ' (' + _pnTxt(r.cislo, 120) + ')' : '') + ', zakázka ' + _pnTxt(cisloZakazky, 120)
    + (r.deal ? ', deal ' + _pnDeal(r.deal) : ', bez dealu') + '. Důvod: ' + pdNeprenesDuvodText(r.duvod) + '.';
}

if (typeof module !== 'undefined') module.exports = {
  PN_POLE, PN_LHUTA_MS, PN_MAX_ZAKAZKA, PN_STOPY_MAX, PN_VETA_MAX, PN_DRUHY, PN_DUVODY, PN_STAVY, PN_STOPY, PN_ODESLANI_TYPY,
  PN_ZRUSENO_ZASTARALE, PN_ZRUSENO_VARIANTA, PN_ZRUSENO_PREPOJENO, PN_ZRUSENO_PRODEJ, PN_ZRUSENO_BEZ_DEALU, PN_ID_TVAR,
  pdNeprenesKlic, pdNeprenesZaznamNorm, pdNeprenesStopaNorm, pdNeprenesNorm, pdNeprenesZaloz, pdNeprenesUzavri,
  pdNeprenesStopa, pdNeprenesMaStopu, pdNeprenesZeStop, pdNeprenesCisloVarianty, pdNeprenesJenDalsiZakaznik, pdNeprenesKandidati, pdNeprenesZastarale,
  pdNeprenesSrovnej, pdNeprenesZnackaNastav, pdNeprenesRejstrik, pdNeprenesKandidatPoLhute,
  pdNeprenesDuvodText, pdNeprenesDruhText, pdNeprenesDuvodZeStavu, pdNeprenesPripominkaText,
};
