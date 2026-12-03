/* PIPEDRIVE – NEPŘENESENO, SERVEROVÁ ČÁST (#857 PN1; návrh
 * podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md § 2–4, revize FABLE 2
 * P1–P8 a U1–U4, rozhodnutí J. V. 2. 12. 2026 O1–O8).
 *
 *   · pdNeprenesDrz — `zak.pdNeprenes` píše jen server: hodnota z prohlížeče se
 *     zahodí, obnova z OTISKU ji převezme, ze SOUBORU ne (vzor pdOdeslaniDrz).
 *     Zároveň vyjme volbu O5 z těla (`pdNeprenesVolba`, U1: MIMO zámek).
 *   · pdNeprenesPriUlozeni — při uložení zakázky: tisk CN bez dealu (O5),
 *     prodej bez dealu, zastaralé (P4/U4), odvozené spouštěče (O1, O8, P3 —
 *     P2: jen při zápisu), značka pro rejstřík.
 *   · pdNeprenesUdalost — spouštěče a uzavření z funkcí zápisu do Pipedrive
 *     (uvnitř jejich výhradního úseku zakázky, nad čerstvou kopií — P6).
 *   · pdNeprenesZrcadla — zrcadla v připomínkách po zápisu zakázky: pevná
 *     časová mez, dorovnání při každém dalším zápisu (P1).
 *
 * P1: NIC Z TOHO NIKDY NEZASTAVÍ ULOŽENÍ, TISK, PRODEJ ANI ZÁPIS DO PIPEDRIVE.
 * Každá výjimka skončí větou v protokolu zakázky (nebo v logu funkce u zrcadla)
 * a stav záznamu se vrátí, jak byl před pokusem. */
import { uloziste, vyhradne } from './sdilene.mjs';
import { pdNastaveno, pdZapisPovolen } from './pipedrive.mjs';
import { pdProtokol } from './pd_vazba.mjs';
import { pdOdeslaniJinyZakaznik } from './pd_odeslani.mjs';
import NP from './pd_neprenes_modul.cjs';
import P from './pripominky_modul.cjs';

export const PN_VOLBA_POLE = 'pdNeprenesVolba';
export const PN_ZRCADLO_MS = 300;
export const PN_ZRCADEL_DEN = 200;
export const PN_ZRCADEL_OTEVRENYCH = 500;
export const PN_OD_KLIC = 'pn_od';
export const PN_INDEX = 'pn/';
export const PN_LIMIT_DEN = 'pn/den/';
export const PN_LIMIT_OTEVRENE = 'pn/otevrenych';
/* Hodiny serveru (U3) — testy je posouvají (vzor PD_PRODEJ_HODINY). */
export const PN_HODINY = { ted: () => Date.now() };
const VOLBY = ['pozdeji', 'nikdy'];
const KDE = 'Pipedrive';

const zdrojWebu = () => (String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test' ? 'test' : 'ostry');
const kdoZRelace = (relace) => ({ email: String((relace && relace.email) || ''), jmeno: String((relace && relace.jmeno) || '') });
const kdoText = (relace) => String((relace && (relace.jmeno || relace.email)) || 'server');

/* O3: PN platí jen od nasazení. Čas prvního zápisu se zapnutým PN se uloží
 * (program/pn_od) — zámky a prodeje před ním odvozený záznam nezaloží.
 * Čte se jen na cestě ZÁPISU (P2); `zapsat` false = jen čtení (seznam). */
export async function pdNeprenesOd(zapsat = true) {
  const s = await uloziste('program');
  let z = await s.cti(PN_OD_KLIC);
  if (z && Number.isFinite(Date.parse(z.kdy))) return Date.parse(z.kdy);
  if (!zapsat) return Infinity;
  return vyhradne('program/' + PN_OD_KLIC, async () => {
    z = await s.cti(PN_OD_KLIC);
    if (z && Number.isFinite(Date.parse(z.kdy))) return Date.parse(z.kdy);
    const kdy = new Date(PN_HODINY.ted()).toISOString();
    await s.zapis(PN_OD_KLIC, { kdy });
    return Date.parse(kdy);
  });
}
/* Kontext PN pro zápis: O2 (zápis zapnutý a napojení nastavené), O3, čas serveru.
 * Chyba čtení = PN neaktivní (P1 — uložení kvůli tomu nespadne). */
export async function pdNeprenesKontext({ zapsat = true } = {}) {
  try {
    const aktivni = pdNastaveno() && pdZapisPovolen();
    return { aktivni, od: aktivni ? await pdNeprenesOd(zapsat) : Infinity, ted: PN_HODINY.ted() };
  } catch (e) {
    console.log('pd_neprenes: kontext se nenačetl — ' + String(e && e.message || e).slice(0, 120));
    return { aktivni: false, od: Infinity, ted: PN_HODINY.ted() };
  }
}

/* ---------- držení záznamu (zdroj pravdy, P7) ---------- */
function volbaOciste(x) {
  const pole = Array.isArray(x) ? x : (x && typeof x === 'object' ? [x] : []);
  return pole.slice(0, 10).map((v) => (v && typeof v === 'object' && !Array.isArray(v) && typeof v.varianta === 'string'
    && typeof v.zamekKdy === 'string' && VOLBY.includes(v.volba) ? { varianta: v.varianta.slice(0, 80), zamekKdy: v.zamekKdy.slice(0, 40), volba: v.volba } : null))
    .filter(Boolean);
}
export function pdNeprenesDrz(stara, zak, volby = {}) {
  if (!zak || typeof zak !== 'object') return [];
  const volba = Object.prototype.hasOwnProperty.call(zak, PN_VOLBA_POLE) ? volbaOciste(zak[PN_VOLBA_POLE]) : [];
  delete zak[PN_VOLBA_POLE];
  const zOtisku = volby.obnova === true && volby.zeSouboru !== true;
  const zdroj = zOtisku ? zak : stara;
  const c = NP.pdNeprenesNorm(zdroj && zdroj[NP.PN_POLE]);
  if (c) zak[NP.PN_POLE] = c; else delete zak[NP.PN_POLE];
  return volby.obnova === true ? [] : volba;
}

/* Provede `fn(zak)` nad záznamem PN; výjimka = záznam jako před pokusem + věta
 * do protokolu (P1). Vrací výsledek fn nebo null. */
function bezpecne(zak, kdo, fn) {
  const pred = zak && zak[NP.PN_POLE] !== undefined ? JSON.stringify(zak[NP.PN_POLE]) : undefined;
  try { return fn(); } catch (e) {
    if (pred === undefined) delete zak[NP.PN_POLE]; else zak[NP.PN_POLE] = JSON.parse(pred);
    try { pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno: záznam se nezaložil ani nezměnil (vnitřní chyba) — dorovná se při dalším uložení.'); } catch (x) { /* P1 */ }
    console.log('pd_neprenes: chyba — ' + String(e && e.message || e).slice(0, 160));
    return null;
  }
}
function protokolujVysledek(zak, kdo, vysl) {
  for (const z of vysl.zalozene || []) pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno ' + z.id + ' založen: '
    + NP.pdNeprenesDruhText(z.druh) + (z.cislo ? ' ' + z.cislo : '') + ' — ' + NP.pdNeprenesDuvodText(z.duvod) + '.');
  for (const z of vysl.zrusene || []) pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno ' + z.id + ' zrušen automaticky: ' + z.uzavrel.pozn + '.');
  for (const z of vysl.dohrane || []) pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno ' + z.id + ' dohrán (' + NP.pdNeprenesDruhText(z.druh) + ').');
  if (vysl.strop) pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno: záznam se nezaložil — zakázka má už ' + NP.PN_MAX_ZAKAZKA + ' otevřených záznamů.');
}

/* ---------- uložení zakázky (functions/zakazky.mjs přes zakazka_kontrola) ---------- */
const jeNovyZamek = (stara, v) => {
  const sv = stara && Array.isArray(stara.varianty) ? stara.varianty.find((x) => x && x.id === v.id) : null;
  return !(sv && sv.zamek && sv.zamek.zamceno === true && sv.zamek.kdy === v.zamek.kdy);
};
export function pdNeprenesPriUlozeni(stara, zak, relace, pn, volba, G = globalThis) {
  if (!zak || typeof zak !== 'object') return null;
  const ctx = pn || { aktivni: false, od: Infinity, ted: PN_HODINY.ted() };
  const kdo = kdoText(relace);
  return bezpecne(zak, kdo, () => {
    const ted = ctx.ted;
    const vysl = { zalozene: [], zrusene: [], dohrane: [], strop: 0 };
    const deal = typeof G.ctrlPdDealIdNorm === 'function' ? (G.ctrlPdDealIdNorm(zak.pdDealId) || '') : String(zak.pdDealId || '').trim();
    const prodana = typeof G.prodStav === 'function' ? G.prodStav(zak) : null;
    const ridici = typeof G.ridiciVarianta === 'function' && Array.isArray(zak.varianty) && zak.varianty.length ? G.ridiciVarianta(zak) : null;
    if (ctx.aktivni && !deal) {
      /* O5 (U1): tisk cenové nabídky bez dealu — volbu převezme server JEN u nového
       * zámku (pak ji drží záznam / stopa); chybí-li volba = „deal doplním později“. */
      for (const v of (Array.isArray(zak.varianty) ? zak.varianty : [])) {
        const z = v && v.zamek;
        if (!z || z.zamceno !== true || !NP.PN_ODESLANI_TYPY.includes(z.typ) || !jeNovyZamek(stara, v)) continue;
        if (pdOdeslaniJinyZakaznik(zak, v, G)) continue;          // nabídka jen pro dalšího zákazníka
        if (prodana || (ridici && ridici.id !== v.id)) continue;   // „jen poznámka“ záznam nezakládá
        const vo = volba.find((x) => x.varianta === v.id && x.zamekKdy === z.kdy);
        const stopa = { varianta: v.id, zamekKdy: z.kdy, kdo: kdoZRelace(relace) };
        if (vo && vo.volba === 'nikdy') { NP.pdNeprenesStopa(zak, Object.assign({ druh: 'bezDealuNikdy' }, stopa), ted); continue; }
        NP.pdNeprenesStopa(zak, Object.assign({ druh: 'bezDealuPozdeji' }, stopa), ted);
        const r = NP.pdNeprenesZaloz(zak, { druh: 'odeslani', duvod: 'bezDealu', varianta: v.id, zamekKdy: z.kdy, deal: '',
          cislo: NP.pdNeprenesCisloVarianty(zak, v), kdo: kdoZRelace(relace),
          veta: 'Nabídka vytištěná bez dealu — deal doplní obchodník později.' }, ted);
        if (r.strop) vysl.strop++; else if (r.zaznam && r.novy) vysl.zalozene.push(r.zaznam);
      }
      /* Prodej bez dealu (návrh § 2) — „zakázka deal mít nebude“ (O5) platí i pro prodej. */
      const sp = stara && typeof G.prodStav === 'function' ? G.prodStav(stara) : null;
      if (prodana && !(sp && sp.v.id === prodana.v.id && sp.prodano && sp.prodano.kdy === prodana.prodano.kdy)
        && !NP.pdNeprenesMaStopu(zak, 'bezDealuNikdy')) {
        const r = NP.pdNeprenesZaloz(zak, { druh: 'prodej', duvod: 'bezDealu', varianta: prodana.v.id,
          zamekKdy: prodana.v.zamek && prodana.v.zamek.kdy, deal: '', cislo: NP.pdNeprenesCisloVarianty(zak, prodana.v),
          kdo: kdoZRelace(relace), veta: 'Zakázka prodaná bez dealu — prodej se do Pipedrive nezapsal.' }, ted);
        if (r.strop) vysl.strop++; else if (r.zaznam && r.novy) vysl.zalozene.push(r.zaznam);
      }
    }
    const s = NP.pdNeprenesSrovnej(zak, ted, ctx);
    vysl.zalozene.push(...s.zalozene); vysl.zrusene.push(...s.zrusene); vysl.strop += s.strop;
    protokolujVysledek(zak, kdo, vysl);
    return vysl;
  });
}

/* ---------- spouštěče z funkcí zápisu do Pipedrive ----------
 * Volá se UVNITŘ výhradního úseku zakázky nad čerstvě přečtenou kopií (P6).
 * u = { zaloz?: udaj, uzavri?: [filtr…], stopa?: {…} }. Uzavření jen po
 * ÚSPĚŠNÉM kroku a jen svého druhu × varianty × zámku (P5 — klient nic neposílá). */
export function pdNeprenesUdalost(zak, u, pn, relace, G = globalThis) {
  if (!zak || typeof zak !== 'object') return null;
  const ctx = pn || { aktivni: false, od: Infinity, ted: PN_HODINY.ted() };
  const kdo = kdoText(relace);
  return bezpecne(zak, kdo, () => {
    const ted = ctx.ted;
    const vysl = { zalozene: [], zrusene: [], dohrane: [], strop: 0 };
    for (const f of (u && u.uzavri) || []) vysl.dohrane.push(...NP.pdNeprenesUzavri(zak, f, 'dohran', { kdo: kdoZRelace(relace) }, ted));
    if (u && u.stopa) NP.pdNeprenesStopa(zak, Object.assign({ kdo: kdoZRelace(relace) }, u.stopa), ted);
    if (u && u.zaloz && ctx.aktivni) {
      const udaj = Object.assign({ kdo: kdoZRelace(relace) }, u.zaloz);
      if (!udaj.cislo && udaj.varianta) {
        const v = (zak.varianty || []).find((x) => x && x.id === udaj.varianta);
        if (v) udaj.cislo = NP.pdNeprenesCisloVarianty(zak, v);
      }
      const r = NP.pdNeprenesZaloz(zak, udaj, ted);
      if (r.strop) vysl.strop++; else if (r.zaznam && r.novy) vysl.zalozene.push(r.zaznam);
    }
    const s = NP.pdNeprenesSrovnej(zak, ted, ctx);
    vysl.zalozene.push(...s.zalozene); vysl.zrusene.push(...s.zrusene); vysl.strop += s.strop;
    protokolujVysledek(zak, kdo, vysl);
    return vysl;
  });
}

/* ---------- zrcadla v připomínkách (P1, P7, P8) ----------
 * Index `pn/<soubor>/<PN-n>` → { id: 'P-…' } v úložišti připomínek: zrcadlo se
 * dá kdykoli znovu najít a dorovnat, zakázka si číslo připomínky nepamatuje
 * (žádný další zápis zakázky). Stropy: PN_ZRCADEL_DEN nových za den,
 * PN_ZRCADEL_OTEVRENYCH otevřených — nad stropem platí jen záznam a značka. */
const cilStav = (z) => P.PRIPOMINKA_PN_STAV[z.stav];
function udajZrcadla(soubor, zak, z) {
  const cisloZak = String((zak && zak.cislo) || soubor);
  return { pn: { id: z.id, soubor, cisloZakazky: cisloZak, druh: z.druh, duvod: z.duvod, varianta: z.varianta, cislo: z.cislo,
    deal: z.deal, pocet: z.pocet, kdy: z.kdy }, text: NP.pdNeprenesPripominkaText(z, cisloZak), vlastnik: String((zak && zak.autor) || '') };
}
async function limitStav(sl, den) {
  return { den: ((await sl.cti(PN_LIMIT_DEN + den)) || {}).n || 0, otevrenych: ((await sl.cti(PN_LIMIT_OTEVRENE)) || {}).n || 0 };
}
async function otevrenychPosun(sl, o) {
  await vyhradne('pripominky-pn-otevrenych', async () => {
    const n = ((await sl.cti(PN_LIMIT_OTEVRENE)) || {}).n || 0;
    await sl.zapis(PN_LIMIT_OTEVRENE, { n: Math.max(0, n + o) });
  });
}
export async function pdNeprenesZrcadlaSrovnej(soubor, zak) {
  const c = NP.pdNeprenesNorm(zak && zak[NP.PN_POLE]);
  if (!c || !c.zaznamy.length) return { zalozeno: 0, zmeneno: 0, nadStropem: 0 };
  const s = await uloziste('pripominky');
  const sl = await uloziste('pripominky_limit');
  const vysl = { zalozeno: 0, zmeneno: 0, nadStropem: 0 };
  for (const z of c.zaznamy) {
    const ik = PN_INDEX + soubor + '/' + z.id;
    const idx = await s.cti(ik);
    const p = idx && P.pripominkaIdPlatne(idx.id) ? await s.cti('p/' + idx.id) : null;
    const udaj = udajZrcadla(soubor, zak, z);
    if (!p) {
      if (z.stav !== 'otevreny') continue;
      const den = new Date(PN_HODINY.ted()).toISOString().slice(0, 10);
      const zal = await vyhradne('pripominky-nova', async () => {
        const znovu = await s.cti(ik);
        if (znovu && P.pripominkaIdPlatne(znovu.id) && await s.cti('p/' + znovu.id)) return 'uz';
        const lim = await limitStav(sl, den);
        if (lim.den >= PN_ZRCADEL_DEN || lim.otevrenych >= PN_ZRCADEL_OTEVRENYCH) return 'strop';
        let cislo = (((await s.cti('citac')) || {}).n || 0) + 1;
        while (await s.cti('p/' + P.pripominkaCislo(cislo))) cislo++;
        const r = P.pripominkaSystemova(udaj, new Date(PN_HODINY.ted()).toISOString(), zdrojWebu(), cislo);
        if (!r.ok) return 'tvar';
        await s.zapis('citac', { n: cislo });
        await s.zapis('p/' + r.pripominka.id, r.pripominka);
        await s.zapis(ik, { id: r.pripominka.id });
        await sl.zapis(PN_LIMIT_DEN + den, { n: lim.den + 1 });
        return 'ok';
      });
      if (zal === 'ok') { vysl.zalozeno++; await otevrenychPosun(sl, 1); }
      if (zal === 'strop') vysl.nadStropem++;
      continue;
    }
    if (!P.pripominkaJePipedrive(p)) continue;   // index ukazuje na cizí připomínku — nesahat
    const zmena = await vyhradne('pripominka-' + p.id, async () => {
      const ted = await s.cti('p/' + p.id);
      const n = P.pripominkaSystemovaSrovnej(ted, z.stav, udaj, new Date(PN_HODINY.ted()).toISOString());
      if (!n) return 0;
      await s.zapis('p/' + p.id, n);
      return ted.stav === 'nova' && n.stav !== 'nova' ? -1 : (ted.stav !== 'nova' && n.stav === 'nova' ? 1 : 2);
    });
    if (zmena) { vysl.zmeneno++; if (zmena === -1 || zmena === 1) await otevrenychPosun(sl, zmena); }
  }
  return vysl;
}
/* P1: pevná časová mez; po ní se zrcadlo dorovná při dalším zápisu zakázky.
 * Nikdy nehází. Vrací výsledek, 'cas' nebo 'chyba'. */
export async function pdNeprenesZrcadla(soubor, zak, mezMs = PN_ZRCADLO_MS) {
  if (!zak || !zak[NP.PN_POLE]) return 'nic';
  let casovac;
  try {
    const prace = pdNeprenesZrcadlaSrovnej(soubor, zak).catch((e) => {
      console.log('pd_neprenes: zrcadlo ' + soubor + ' se nedorovnalo — ' + String(e && e.message || e).slice(0, 120));
      return 'chyba';
    });
    const vysl = await Promise.race([prace, new Promise((r) => { casovac = setTimeout(() => r('cas'), mezMs); })]);
    if (vysl === 'cas') console.log('pd_neprenes: zrcadlo ' + soubor + ' nad časovou mez — dorovná se při dalším uložení');
    return vysl;
  } catch (e) {
    console.log('pd_neprenes: zrcadlo ' + soubor + ' — ' + String(e && e.message || e).slice(0, 120));
    return 'chyba';
  } finally { clearTimeout(casovac); }
}

/* ---------- samostatný zápis události (webhook, změna vazby) ----------
 * Pro místa, kde se zakázka v okamžiku výsledku už nezapisuje (webhook zapisuje
 * zakázku PŘED zápisem do Pipedrive). Výhradní úsek zakázky, čerstvá kopie;
 * zakázka se zapíše jen tehdy, když se záznam PN skutečně změnil. Nikdy nehází (P1).
 * `udalost(zak)` vrací událost pro pdNeprenesUdalost (nebo null = nic). */
export async function pdNeprenesZapisUdalosti({ s, ULO, soubor, relace, rejstrik }, udalost) {
  try {
    const pn = await pdNeprenesKontext();
    const r = await vyhradne('zakazky/z/' + soubor, async () => {
      const zak = await s.cti('z/' + soubor);
      if (!zak || typeof zak !== 'object') return {};
      const pred = JSON.stringify(zak[NP.PN_POLE] || null);
      const u = udalost(zak);
      if (!u) return {};
      pdNeprenesUdalost(zak, u, pn, relace);
      if (JSON.stringify(zak[NP.PN_POLE] || null) === pred) return {};
      const razitko = ULO.uloRazitkoNove();
      zak.uloRazitko = razitko;
      await s.zapis('z/' + soubor, zak);
      return { zak, razitko };
    });
    if (!r.zak) return null;
    if (typeof rejstrik === 'function') await rejstrik(r.zak, r.razitko);
    await pdNeprenesZrcadla(soubor, r.zak);
    return r.razitko;
  } catch (e) {
    console.log('pd_neprenes: zápis události ' + soubor + ' se nepovedl — ' + String(e && e.message || e).slice(0, 120));
    return null;
  }
}
