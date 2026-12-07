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
 * Čte se jen na cestě ZÁPISU (P2); `zapsat` false = jen čtení (seznam).
 * N4 (revize FABLE 4): hodnota se po prvním zápisu nemění — drží se v paměti
 * instance; čtení z úložiště závodí s mezí PN_OD_MEZ_MS, po vypršení je PN
 * pro toto volání neaktivní (uložení kvůli tomu nečeká). */
export const PN_OD_MEZ_MS = 300;
let PN_OD_PAMET = null;   // ms, jen platná hodnota z úložiště nebo vlastního zápisu
export function pdNeprenesOdZapomen() { PN_OD_PAMET = null; }   // pro testy (obnova úložiště)
async function pdNeprenesOdCti(zapsat) {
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
export async function pdNeprenesOd(zapsat = true, mezMs = PN_OD_MEZ_MS) {
  if (PN_OD_PAMET !== null) return PN_OD_PAMET;
  let casovac;
  const prace = pdNeprenesOdCti(zapsat).catch(() => null);
  const v = await Promise.race([prace, new Promise((r) => { casovac = setTimeout(() => r('cas'), mezMs); })]);
  clearTimeout(casovac);
  if (v === 'cas') { console.log('pd_neprenes: čas nasazení PN se nenačetl v mezi — PN pro toto volání neaktivní'); return null; }
  if (v === null) return null;
  if (Number.isFinite(v)) PN_OD_PAMET = v;
  return v;
}
/* Kontext PN pro zápis: O2 (zápis zapnutý a napojení nastavené), O3, čas serveru.
 * Chyba nebo vypršení čtení = PN neaktivní (P1 — uložení kvůli tomu nespadne ani nečeká). */
export async function pdNeprenesKontext({ zapsat = true } = {}) {
  try {
    const aktivni = pdNastaveno() && pdZapisPovolen();
    const od = aktivni ? await pdNeprenesOd(zapsat) : Infinity;
    /* PN2 D2: `nedobehl` = zápis zapnutý a napojení nastavené (O2 platí), jen čas nasazení
     * se nenačetl v mezi — uložení si pak u nového zámku bez dealu nechá čekající stopu. */
    if (od === null) return { aktivni: false, nedobehl: true, od: Infinity, ted: PN_HODINY.ted() };
    return { aktivni, od, ted: PN_HODINY.ted() };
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
    /* PN2 D2: kontext nedoběhl v mezi — u nového zámku jen stopa (volba O5); „deal doplním
     * později“ jako ČEKAJÍCÍ stopa, ze které záznam založí nejbližší zápis s aktivním PN. */
    if (!ctx.aktivni && ctx.nedobehl === true && !deal) {
      for (const v of (Array.isArray(zak.varianty) ? zak.varianty : [])) {
        const z = v && v.zamek;
        if (!z || z.zamceno !== true || !NP.PN_ODESLANI_TYPY.includes(z.typ) || !jeNovyZamek(stara, v)) continue;
        if (pdOdeslaniJinyZakaznik(zak, v, G)) continue;
        if (prodana || (ridici && ridici.id !== v.id)) continue;
        const vo = volba.find((x) => x.varianta === v.id && x.zamekKdy === z.kdy);
        const stopa = { varianta: v.id, zamekKdy: z.kdy, kdo: kdoZRelace(relace) };
        NP.pdNeprenesStopa(zak, Object.assign(vo && vo.volba === 'nikdy' ? { druh: 'bezDealuNikdy' } : { druh: 'bezDealuPozdeji', ceka: true }, stopa), ted);
      }
    }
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
 * JEDEN INDEXOVÝ DOKUMENT NA ZAKÁZKU (N1, revize FABLE 4): `pn/<soubor>` →
 * { zaznamy: { 'PN-n': { id: 'P-…' | '', o: otisk } } } v úložišti připomínek.
 * `o` je otisk toho, co zrcadlo má nést (stav, počet, důvod, deal, čísla,
 * vlastník). Dorovnání přečte jen index; připomínku čte a píše JEN u záznamu,
 * jehož otisk se od indexu liší. Běžné uložení beze změny PN = 1 čtení.
 * N2: při zakládání se index (rezervace čísla připomínky) zapíše DŘÍV než
 * připomínka — pád mezi zápisy nechá index ukazovat na chybějící připomínku
 * a další dorovnání ji založí POD TÝMŽ číslem. Osiřelé zrcadlo (připomínka bez
 * indexu) tak vzniknout nemůže; druhé zrcadlo téhož záznamu taky ne.
 * N3: počítadlo otevřených se mění v témž výhradním úseku jako zrcadlo a na
 * stropu se přepočítá ze seznamu připomínek (rozchod se tím srovná).
 * Stropy: PN_ZRCADEL_DEN nových za den, PN_ZRCADEL_OTEVRENYCH otevřených —
 * nad stropem platí jen záznam a značka. */
const cilStav = (z) => P.PRIPOMINKA_PN_STAV[z.stav];
function udajZrcadla(soubor, zak, z) {
  const cisloZak = String((zak && zak.cislo) || soubor);
  return { pn: { id: z.id, soubor, cisloZakazky: cisloZak, druh: z.druh, duvod: z.duvod, varianta: z.varianta, cislo: z.cislo,
    deal: z.deal, pocet: z.pocet, kdy: z.kdy }, text: NP.pdNeprenesPripominkaText(z, cisloZak), vlastnik: String((zak && zak.autor) || '') };
}
const otiskZrcadla = (z, u) => [cilStav(z), u.pn.pocet, u.pn.duvod, u.pn.deal, u.pn.cislo, u.pn.cisloZakazky, u.vlastnik.toLowerCase(), u.text].join('|');
export const pnIndexKlic = (soubor) => PN_INDEX + soubor;
function indexNorm(x) {
  const o = { zaznamy: {} };
  const z = x && typeof x === 'object' && x.zaznamy && typeof x.zaznamy === 'object' ? x.zaznamy : {};
  for (const k of Object.keys(z)) {
    if (!NP.PN_ID_TVAR.test(k) || !z[k] || typeof z[k] !== 'object') continue;
    o.zaznamy[k] = { id: P.pripominkaIdPlatne(z[k].id) ? z[k].id : '', o: typeof z[k].o === 'string' ? z[k].o : '' };
  }
  return o;
}
/* N3: skutečný počet otevřených zrcadel ze seznamu připomínek (jen na stropu). */
/* PN2 D1 (dorevize PN1 FABLE 4): přepočet čte celý seznam připomínek — na stropu nejvýš
 * jednou za PN_PREPOCET_MS (čas posledního přepočtu nese týž dokument jako `prepocet`). */
export const PN_PREPOCET_MS = 10 * 60 * 1000;
const otevrenychDok = (x) => ({ n: (x && Number.isFinite(+x.n)) ? Math.max(0, Math.floor(+x.n)) : 0,
  ...(x && typeof x.prepocet === 'string' && Number.isFinite(Date.parse(x.prepocet)) ? { prepocet: x.prepocet } : {}) });
export async function pdNeprenesOtevrenychPrepocti(s, sl) {
  let n = 0;
  for (const k of await s.seznam('p/')) { const p = await s.cti(k); if (p && P.pripominkaJePipedrive(p) && p.stav === 'nova') n++; }
  await sl.zapis(PN_LIMIT_OTEVRENE, { n, prepocet: new Date(PN_HODINY.ted()).toISOString() });
  return n;
}
/* Na stropu: přepočítat, jen když poslední přepočet je starší než PN_PREPOCET_MS. */
export function pdNeprenesPrepocetNaRade(dok, ted) {
  const t = Date.parse(dok && dok.prepocet);
  return !Number.isFinite(t) || ted - t >= PN_PREPOCET_MS || t > ted;
}
async function otevrenychPosun(sl, o) {
  await vyhradne('pripominky-pn-otevrenych', async () => {
    const d = otevrenychDok(await sl.cti(PN_LIMIT_OTEVRENE));
    await sl.zapis(PN_LIMIT_OTEVRENE, Object.assign({}, d, { n: Math.max(0, d.n + o) }));
  });
}
export async function pdNeprenesZrcadlaSrovnej(soubor, zak) {
  const c = NP.pdNeprenesNorm(zak && zak[NP.PN_POLE]);
  const vysl = { zalozeno: 0, zmeneno: 0, nadStropem: 0, cteni: 0 };
  if (!c || !c.zaznamy.length) return vysl;
  const s = await uloziste('pripominky');
  const ik = pnIndexKlic(soubor);
  return vyhradne('pripominky-pn/' + soubor, async () => {
    const idx = indexNorm(await s.cti(ik));
    vysl.cteni++;
    const prace = c.zaznamy.map((z) => { const u = udajZrcadla(soubor, zak, z); return { z, u, o: otiskZrcadla(z, u) }; })
      .filter((x) => { const e = idx.zaznamy[x.z.id]; return !e || e.o !== x.o; });
    if (!prace.length) return vysl;   // N1: nic se neliší — žádné další čtení ani zápis
    const sl = await uloziste('pripominky_limit');
    const ted = () => new Date(PN_HODINY.ted()).toISOString();
    let indexZmenen = false;
    for (const x of prace) {
      const e = idx.zaznamy[x.z.id];
      if (!e || !e.id) {
        if (x.z.stav !== 'otevreny') { idx.zaznamy[x.z.id] = { id: '', o: x.o }; indexZmenen = true; continue; }   // uzavřený bez zrcadla: nic nezakládat
        const den = ted().slice(0, 10);
        const zal = await vyhradne('pripominky-nova', async () => {
          const dok = otevrenychDok(await sl.cti(PN_LIMIT_OTEVRENE));
          const lim = { den: ((await sl.cti(PN_LIMIT_DEN + den)) || {}).n || 0, otevrenych: dok.n };
          /* D1: denní strop dřív než přepočet; přepočet (N3) nejvýš jednou za PN_PREPOCET_MS. */
          if (lim.den >= PN_ZRCADEL_DEN) return 'strop';
          if (lim.otevrenych >= PN_ZRCADEL_OTEVRENYCH && pdNeprenesPrepocetNaRade(dok, PN_HODINY.ted())) {
            lim.otevrenych = await pdNeprenesOtevrenychPrepocti(s, sl);   // N3
            dok.prepocet = new Date(PN_HODINY.ted()).toISOString();
          }
          if (lim.otevrenych >= PN_ZRCADEL_OTEVRENYCH) return 'strop';
          let cislo = (((await s.cti('citac')) || {}).n || 0) + 1;
          while (await s.cti('p/' + P.pripominkaCislo(cislo))) cislo++;
          const r = P.pripominkaSystemova(x.u, ted(), zdrojWebu(), cislo);
          if (!r.ok) return 'tvar';
          await s.zapis('citac', { n: cislo });
          /* N2: index (rezervace čísla) PŘED připomínkou. */
          idx.zaznamy[x.z.id] = { id: r.pripominka.id, o: '' };
          await s.zapis(ik, idx);
          await s.zapis('p/' + r.pripominka.id, r.pripominka);
          idx.zaznamy[x.z.id].o = x.o;
          indexZmenen = true;
          await sl.zapis(PN_LIMIT_DEN + den, { n: lim.den + 1 });
          await sl.zapis(PN_LIMIT_OTEVRENE, Object.assign({}, dok, { n: lim.otevrenych + 1 }));
          return 'ok';
        });
        if (zal === 'ok') vysl.zalozeno++;
        if (zal === 'strop') vysl.nadStropem++;
        continue;
      }
      const zmena = await vyhradne('pripominka-' + e.id, async () => {
        const p = await s.cti('p/' + e.id);
        vysl.cteni++;
        if (!p) {
          /* Index ukazuje na chybějící připomínku (pád mezi zápisy, N2): založit pod TÝMŽ číslem. */
          if (x.z.stav !== 'otevreny') { e.o = x.o; return 0; }
          const r = P.pripominkaSystemova(x.u, ted(), zdrojWebu(), +e.id.slice(2));
          if (!r.ok) return 0;
          await s.zapis('p/' + e.id, r.pripominka);
          e.o = x.o;
          return 1;
        }
        if (!P.pripominkaJePipedrive(p)) { e.o = x.o; return 0; }   // index ukazuje na cizí připomínku — nesahat
        const n = P.pripominkaSystemovaSrovnej(p, x.z.stav, x.u, ted());
        e.o = x.o;
        if (!n) return 0;
        await s.zapis('p/' + e.id, n);
        return p.stav === 'nova' && n.stav !== 'nova' ? -1 : (p.stav !== 'nova' && n.stav === 'nova' ? 1 : 2);
      });
      indexZmenen = true;
      if (zmena) { vysl.zmeneno++; if (zmena === -1 || zmena === 1) await otevrenychPosun(sl, zmena); }
    }
    if (indexZmenen) await s.zapis(ik, idx);
    return vysl;
  });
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
