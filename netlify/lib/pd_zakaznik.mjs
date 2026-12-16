/* ============================================================
 * DALŠÍ ZÁKAZNÍK V PIPEDRIVE — ORGANIZACE A OSOBY (#849, rozhodnutí J. V.
 * 1. 12. 2026, nová mez B288; návrh podklady/navrhy/NAVRH_849_2026-12-08.md)
 *
 * POST /api/pd/zakaznik { soubor, zakaznik, akce: 'nahled' | 'zapis', otisk? }
 * (functions/pd_zakaznik.mjs)
 *
 * Při odeslání nabídky DALŠÍMU zákazníkovi (víc zákazníků; deal vede řídící
 * a nemění se) server po náhledu „co se v Pipedrive založí“ a POTVRZENÍ:
 *   · organizace zákazníka podle IČO (najde jednu → použije; žádnou → založí
 *     z ARES, při výpadku ARES z hlavičky zákazníka; víc → nic a věta),
 *     bez platného IČO se organizace nezakládá a osoby vzniknou bez ní;
 *   · osoby krycího listu zákazníka — kontakt, ve věcech smluvních,
 *     obchodních a technických — JEN s platným e-mailem a jménem (osoba
 *     podle e-mailu: žádná → založí, jedna → použije beze změny; patří-li
 *     jiné organizaci nebo žádné, náhled upozorní; víc shod → nic a věta).
 * „Záchranně znovu při prodeji“: táž akce pro VÍTĚZE po prodeji jinému
 * zákazníkovi, když server přepojil organizaci dealu na vítěze (`pdOrgVitez`
 * „zapsano“, nebo „shoda“ u zákazníka, který nebyl původní) — organizace
 * se nezakládá (je to organizace dealu), jen chybějící osoby u ní.
 *
 * CO TO NEDĚLÁ (mez B288): deal nemění (žádný PATCH dealu, kontaktní osobu
 * mění až zápis prodeje B287), existující osoby a organizace nemění,
 * neslučuje duplicity, nic nemaže, nespouští se samo (jen tlačítkem po
 * náhledu), ze webhooku ne. E-maily, telefony a jména osob nejdou do stavu
 * zakázky ani do protokolu — jen role a id záznamů Pipedrive.
 * VÝJIMKA #885 (režim „ridici“, lib/pd_kontakty_ridici.mjs): u zákazníka DEALU
 * se osoby zakládají pod organizací dealu a deal se mění jen takto — účastníci,
 * hlavní osoba (jen zaškrtnutím, jen s e-mailem i telefonem) a pole kontaktů
 * (prázdné doplní, vyplněné jen zaškrtnutím). Vypínač „Víc zákazníků“ nepotřebuje.
 * Zbytkové riziko jako B226: souběh dvou instancí a zpožděný index hledání
 * mohou osobu / organizaci založit dvakrát; id založených se pamatují
 * a opakování je nejdřív ověří (GET), aby nevznikla druhá.
 * ============================================================ */
import { createHash } from 'node:crypto';
import { pdZavolej, PdChyba, pdStropCerstvych, pdZapisPovolen, PD_ZAPIS_VYPNUTY } from './pipedrive.mjs';
import { pdDealPatriZakazce, pdParTestZapis } from './pd_overeni.mjs';
import { pdWebhookOdkaz } from './pd_webhook.mjs';
import { aresIcoNorm, aresIcoPlatne, aresText, ARES_SIT } from './ares_server.mjs';
import { pdProtokol, pdRejstrikZapis } from './pd_vazba.mjs';
import { pdPoznamkaSmi } from './pd_poznamka.mjs';
import { najdiPodleIco, udajeNove, pdOrgVitezNorm } from './pd_org_vitez.mjs';
import { PD_ODESLANI_TYPY, pdOdeslaniStrany } from './pd_odeslani.mjs';
import { pdEmailNorm } from './pd_dohledani.mjs';
import { pdNeprenesKontext, pdNeprenesUdalost, pdNeprenesZrcadla } from './pd_neprenes.mjs';   // #857 PN1
import { pdKoOrganizace, pdKoDoplnPlan, pdKoOtiskCast, pdKoVolby, pdKoZapisDeal, pdKoCizi, PD_KO_VETY, PD_KO_DUVODY } from './pd_kontakty_ridici.mjs';   // #885

export const PD_ZAK_POLE = 'pdZakaznici';
/* Osoby krycího listu zákazníka (rozhodnutí J. V. 1. 12.: „všechny 4 osoby KL
 * (kontakt + zástupci) s e-mailem“). Id polí jsou společná KL OCK i PROJ. Pořadí = přednost
 * při stejném e-mailu (smluvní zástupce podepisuje a stane se osobou dealu po prodeji). */
export const PD_ZAK_ROLE = Object.freeze([
  { role: 'smluvni', nazev: 'Ve věcech smluvních', jmeno: 'zastSmluvniJmeno', email: 'zastSmluvniEmail', tel: 'zastSmluvniTel' },
  { role: 'obchodni', nazev: 'Ve věcech obchodních', jmeno: 'zastObchodniJmeno', email: 'zastObchodniEmail', tel: 'zastObchodniTel' },
  { role: 'technicky', nazev: 'Ve věcech technických', jmeno: 'zastTechnickyJmeno', email: 'zastTechnickyEmail', tel: 'zastTechnickyTel' },
  { role: 'kontakt', nazev: 'Kontakt zákazníka', jmeno: 'jmenoPrijmeni', email: 'kontaktZakaznikEmail', tel: 'kontaktZakaznikTel' },
]);
const ROLE = PD_ZAK_ROLE.map((r) => r.role);
/* Původní zákazník zakázky (VZ_RIDICI_ID v src/vice_zakazniku.js). */
export const PD_ZAK_PUVODNI = 'z1';
export const PD_ZAK_VOLANI_MS = 2500;
export const PD_ZAK_CELKEM_MS = 7000;   // revize N3: rezerva na zápis stavu do limitu funkce
export const PD_ZAK_STROP_NAHLED = 30;   // náhledů za hodinu na uživatele
export const PD_ZAK_STROP_ZAPIS = 10;    // zápisů za hodinu na deal
export const PD_ZAK_ZAKAZNIKU_MAX = 10;  // záznamů ve stavu zakázky (strop VZ je 9 dalších)
export const PD_ZAK_JMENO_MAX = 255;
export const PD_ZAK_TEL_MAX = 40;

export const PD_ZAK_VETY = Object.freeze({
  jeden: 'Zakázka má jednoho zákazníka — zákazníka dealu kalkulátor v Pipedrive nezakládá.',
  neniZakaznik: 'Zákazník v zakázce není.',
  neodeslano: 'Zákazníkovi zatím neodešla žádná cenová nabídka — organizace a osoby se v Pipedrive zakládají až po jejím odeslání (tisku).',
  ridici: 'Řídící zákazník je zákazník dealu — kalkulátor ho v Pipedrive nezakládá (organizaci a osoby dealu spravuje Pipedrive).',
  orgNeniVitez: 'Organizace dealu ještě není vítěz (přepojení organizace po prodeji se nepovedlo nebo neproběhlo) — osoby vítěze se zatím nezakládají; nejdřív přepojte organizaci dealu.',
  kdo: 'Organizaci a osoby dalšího zákazníka v Pipedrive zakládá autor zakázky, kdo nabídku odeslal nebo zakázku prodal, vedoucí nebo administrátor.',
  bezPrava: 'Zápis do Pipedrive vám administrátor nepřidělil (právo „Pipedrive: čtení a zápis do vlastních obchodních případů“).',
  bezDealu: 'Zakázka není navázaná na deal v Pipedrive — zákazník se nezakládá.',
  dealKonec: 'Deal je ztracený nebo smazaný — v Pipedrive se pro něj nic nezakládá.',
  vice: 'V Pipedrive je víc organizací s IČO zákazníka — sjednoťte je; do té doby se nezakládá nic (ani osoby).',
  bezPoleIco: 'Účet Pipedrive nemá pole IČ organizace — organizaci nejde podle IČO najít, nic se nezakládá.',
  bezIco: 'zákazník nemá platné IČO — organizace se nezakládá, osoby vzniknou bez organizace',
  zmeneno: 'Pipedrive nebo údaje zákazníka se od náhledu změnily — nic se nezaložilo. Zobrazte náhled znovu.',
  strop: 'Zakládání zákazníka v Pipedrive bylo za poslední hodinu zkoušeno příliš často — zkuste to později.',
  stropNahled: 'Náhled zakládání zákazníka jste za poslední hodinu spustili příliš často — zkuste to později.',
});
export const PD_ZAK_OSOBA_DUVODY = Object.freeze({
  bezEmailu: 'v krycím listu chybí e-mail — osoba se nezakládá',
  spatnyEmail: 'e-mail v krycím listu nemá platný tvar — osoba se nezakládá',
  bezJmena: 'v krycím listu chybí jméno — osoba se nezakládá',
  stejna: 'stejný e-mail jako jiná osoba zákazníka — zakládá se jednou',
  nalezena: 'osoba s tímto e-mailem už v Pipedrive je u organizace zákazníka — nic se nemění',
  jinaOrg: 'osoba s tímto e-mailem už v Pipedrive je u JINÉ organizace — použije se beze změny, zkontrolujte ji',
  bezOrg: 'osoba s tímto e-mailem už v Pipedrive je bez organizace — použije se beze změny, zkontrolujte ji',
  vice: 'e-mail odpovídá víc osobám v Pipedrive — nic se nezakládá, sjednoťte je ručně',
  zalozi: 'osoba v Pipedrive není — založí se',
  zalozena: 'osoba založena',
  chyba: 'hledání osoby v Pipedrive se nepovedlo — nic se nezakládá (zkuste znovu)',
});

const EMAIL_TVAR = /^[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]+$/;
const ID = /^[1-9][0-9]{0,11}$/;
const ZAK_ID = /^z[1-9][0-9]{0,2}$/;
const KDY = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const txt = (x, max) => aresText(typeof x === 'string' ? x : (x == null ? '' : String(x)), max);
const idCislo = (x) => { const n = Number(obj(x) ? (x.value !== undefined ? x.value : x.id) : x); return Number.isInteger(n) && n > 0 ? n : 0; };

/* ---------- osoby z krycího listu zákazníka ----------
 * `strany` = pdOdeslaniStrany nad tiskovým pohledem zákazníka ({ ock?, proj? });
 * hodnota pole OCK má přednost (jako pdZapisDealu). Vrací seznam rolí
 * { role, nazev, jmeno, email, tel, duvod } — `duvod` = osoba se nezakládá. */
export function pdZakaznikOsobyKl(strany) {
  const hodnota = (id) => {
    for (const s of ['ock', 'proj']) {
      const h = strany && strany[s] && strany[s].hodnoty;
      const v = h && h[id] != null ? String(h[id]).trim() : '';
      if (v) return v;
    }
    return '';
  };
  const videno = new Map();
  return PD_ZAK_ROLE.map((r) => {
    const o = { role: r.role, nazev: r.nazev, jmeno: txt(hodnota(r.jmeno), PD_ZAK_JMENO_MAX), email: pdEmailNorm(hodnota(r.email)).slice(0, 254),
      tel: txt(hodnota(r.tel), PD_ZAK_TEL_MAX), duvod: '' };
    if (!o.email) o.duvod = PD_ZAK_OSOBA_DUVODY.bezEmailu;
    else if (!EMAIL_TVAR.test(o.email)) o.duvod = PD_ZAK_OSOBA_DUVODY.spatnyEmail;
    else if (!o.jmeno) o.duvod = PD_ZAK_OSOBA_DUVODY.bezJmena;
    else if (videno.has(o.email)) { o.duvod = PD_ZAK_OSOBA_DUVODY.stejna; o.stejnaJako = videno.get(o.email); }
    else videno.set(o.email, r.role);
    return o;
  });
}

/* Posudek osoby z výsledku hledání podle e-mailu (výsledku se nevěří: přesná
 * shoda normalizovaného e-mailu). `org` = cílová organizace (0 = bez).
 * → { stav: 'zalozi'|'nalezena'|'jina-org'|'bez-org'|'vice', id?, text? } */
export function pdZakaznikOsobaPosud(items, email, org) {
  const hit = (Array.isArray(items) ? items : []).filter((it) => idCislo(it)
    && (Array.isArray(it.emails) ? it.emails : []).some((e) => pdEmailNorm(obj(e) ? e.value : e) === email));
  if (!hit.length) return { stav: 'zalozi' };
  if (hit.length > 1) return { stav: 'vice' };
  const it = hit[0];
  const o = idCislo(it.organization) || idCislo(it.org_id);
  const text = txt(it.name, 120) + (it.organization && it.organization.name ? ' (' + txt(it.organization.name, 120) + ')' : '');
  /* #885: telefon v Pipedrive (hlavní osoba dealu jen s e-mailem i telefonem). */
  const telPd = (Array.isArray(it.phones) ? it.phones : []).some((p) => !!(obj(p) ? p.value : p));
  if (!o) return { stav: org ? 'bez-org' : 'nalezena', id: idCislo(it), text, telPd };
  return { stav: org && o === org ? 'nalezena' : 'jina-org', id: idCislo(it), text, telPd };
}

/* Tělo POST /api/v2/persons (B288): jméno, e-mail, telefon, organizace, vlastník. */
export function pdZakaznikOsobaTelo(o, org, vlastnik) {
  const t = { name: o.jmeno.slice(0, PD_ZAK_JMENO_MAX), emails: [{ value: o.email, primary: true, label: 'work' }] };
  if (o.tel) t.phones = [{ value: o.tel, primary: true, label: 'work' }];
  if (Number.isInteger(org) && org > 0) t.org_id = org;
  if (Number.isInteger(vlastnik) && vlastnik > 0) t.owner_id = vlastnik;
  return t;
}

/* Otisk náhledu: plán zakládání (deal, zákazník, organizace, osoby i s údaji). */
export function pdZakaznikOtisk(deal, zakId, plan) {
  const t = JSON.stringify({ d: String(deal), z: String(zakId), o: plan.org, p: plan.osoby.map((o) => [o.role, o.stav, o.id || 0, o.jmeno, o.email, o.tel]),
    ...(plan.ridici ? { r: pdKoOtiskCast(plan) } : {}) });
  return createHash('sha256').update(t).digest('hex').slice(0, 32);
}

/* ---------- stav v zakázce (`zak.pdZakaznici`, píše jen server) ----------
 * { <id zákazníka>: { deal, stav: 'zapsano'|'castecne'|'chyba', kdy, kdo,
 *   org: { id, zdroj: 'nalezena'|'zalozena'|'deal'|'' }, osoby: { <role>: { id, stav } },
 *   duvod? } } — jen id a stavy, žádné e-maily, telefony ani jména osob. */
const STAVY = ['zapsano', 'castecne', 'chyba'];
const OSOBA_STAVY = ['zalozena', 'nalezena', 'jina-org', 'bez-org', 'vice', 'chyba', 'bez', 'existujici', 'mozna', 'vice-jmeno'];
const ORG_ZDROJE = ['nalezena', 'zalozena', 'deal', ''];
export function pdZakaznikZaznamNorm(x) {
  if (!obj(x) || !STAVY.includes(x.stav)) return null;
  const deal = String(x.deal == null ? '' : x.deal);
  if (!ID.test(deal)) return null;
  const o = { deal, stav: x.stav, kdy: KDY.test(String(x.kdy || '')) ? x.kdy : '', kdo: txt(x.kdo, 200) };
  const org = obj(x.org) ? x.org : {};
  o.org = { id: Number.isInteger(org.id) && org.id > 0 ? org.id : 0, zdroj: ORG_ZDROJE.includes(org.zdroj) ? org.zdroj : '' };
  o.osoby = {};
  if (obj(x.osoby)) for (const r of ROLE) {
    const e = x.osoby[r];
    if (!obj(e) || !OSOBA_STAVY.includes(e.stav)) continue;
    o.osoby[r] = { id: Number.isInteger(e.id) && e.id > 0 ? e.id : 0, stav: e.stav };
  }
  const duvod = txt(x.duvod, 400);
  if (duvod) o.duvod = duvod;
  /* #885 řídící: role nové hlavní osoby, přepsaná / doplněná pole kontaktů, počet přidaných účastníků. */
  if (ROLE.includes(x.hlavni)) o.hlavni = x.hlavni;
  const pole = Array.isArray(x.pole) ? [...new Set(x.pole.filter((k) => PD_ZAK_POLE_KONTAKTU.includes(k)))] : [];
  if (pole.length) o.pole = pole;
  if (Number.isInteger(x.ucastnici) && x.ucastnici > 0 && x.ucastnici <= 100) o.ucastnici = x.ucastnici;
  if (x.rezim === 'ridici') o.rezim = 'ridici';
  return o;
}
const PD_ZAK_POLE_KONTAKTU = ['kontaktSmluvni', 'kontaktObchodni', 'kontaktTechnicky'];
export function pdZakaznikNorm(x) {
  if (!obj(x)) return null;
  const o = {};
  for (const k of Object.keys(x).filter((k) => ZAK_ID.test(k)).slice(0, PD_ZAK_ZAKAZNIKU_MAX)) {
    const z = pdZakaznikZaznamNorm(x[k]);
    if (z) o[k] = z;
  }
  return Object.keys(o).length ? o : null;
}
/* Při uložení z prohlížeče z ULOŽENÉ verze (vzor pdOrgVitezDrz); obnova ze
 * souboru ho nepřebírá, obnova z otisku ano. */
export function pdZakaznikDrz(stara, zak, volby = {}) {
  if (!zak || typeof zak !== 'object') return;
  const zOtisku = volby.obnova === true && volby.zeSouboru !== true;
  const zdroj = zOtisku ? zak : stara;
  const v = pdZakaznikNorm(zdroj && zdroj[PD_ZAK_POLE]);
  if (v) zak[PD_ZAK_POLE] = v; else delete zak[PD_ZAK_POLE];
}

/* ---------- komu a z čeho se zakládá ----------
 * → { rezim: 'odeslani'|'prodej', z, v, org? } nebo { chyba, status }. */
function odeslanaZakaznikovi(zak, zid) {
  let nej = null;
  for (const v of Array.isArray(zak.varianty) ? zak.varianty : []) {
    const z = v && v.zamek;
    if (!z || z.zamceno !== true || !PD_ODESLANI_TYPY.includes(z.typ) || !Array.isArray(z.tisky)) continue;
    if (!z.tisky.some((t) => t && obj(t.zakaznik) && String(t.zakaznik.id) === zid)) continue;
    if (!nej || String(z.kdy || '') > String(nej.zamek.kdy || '')) nej = v;
  }
  return nej;
}
/* #885: varianta, z jejíhož krycího listu se berou osoby zákazníka dealu —
 * zvolená v prohlížeči (otevřená), jinak aktivní, jinak první. */
function variantaRidici(zak, varId) {
  const vs = Array.isArray(zak.varianty) ? zak.varianty.filter(obj) : [];
  return vs.find((x) => varId && x.id === varId) || vs.find((x) => x.id === zak.aktivni) || vs[0] || null;
}
/* `volby` = { vice: vypínač Víc zákazníků (výchozí zapnuto), varianta: id varianty pro řídícího (#885) }. */
export function pdZakaznikCil(zak, zakId, G = globalThis, volby = {}) {
  const ne = (chyba, status = 409) => ({ chyba, status });
  const vice = volby.vice !== false && obj(zak) && obj(zak.vzRidici) && Array.isArray(zak.dalsiZakaznici) && zak.dalsiZakaznici.length > 0;
  const z = obj(zak) && typeof G.vzZakaznik === 'function' ? G.vzZakaznik(zak, zakId) : null;
  /* #885 KO885: zákazník DEALU (řídící; u zakázky s jedním zákazníkem jediný) —
   * osoby krycího listu pod organizací dealu, účastníci, hlavní osoba, pole kontaktů. */
  const ridici = (extra = {}) => {
    const v = variantaRidici(zak, volby.varianta);
    return v ? Object.assign({ rezim: 'ridici', z, v }, extra) : ne('Zakázka nemá variantu.', 404);
  };
  if (!vice) return z && z.ridici ? ridici() : ne(PD_ZAK_VETY.neniZakaznik, 404);
  if (!z) return ne(PD_ZAK_VETY.neniZakaznik, 404);
  if (!z.ridici) {
    const v = odeslanaZakaznikovi(zak, z.id);
    return v ? { rezim: 'odeslani', z, v } : ne(PD_ZAK_VETY.neodeslano);
  }
  /* Řídící po prodeji jinému zákazníkovi = záchrana pro vítěze (rozhodnutí 1. 12.);
   * jinak režim řídícího (#885) — organizaci dealu hlídá i shoda IČO. */
  const p = typeof G.prodStav === 'function' ? G.prodStav(zak) : null;
  if (!p || !obj(p.prodano)) return ridici();
  const deal = typeof G.ctrlPdDealIdNorm === 'function' ? (G.ctrlPdDealIdNorm(zak.pdDealId) || '') : '';
  const ov = pdOrgVitezNorm(zak.pdOrgVitez);
  if (!ov || ov.deal !== deal) return ridici();
  if (ov.stav === 'shoda' && z.id === PD_ZAK_PUVODNI) return ridici();
  if (!ov.org || (ov.stav !== 'zapsano' && ov.stav !== 'shoda')) return ne(PD_ZAK_VETY.orgNeniVitez);
  return { rezim: 'prodej', z, v: p.v, org: ov.org };
}

/* Kdo smí: administrátor, vedoucí, autor zakázky, kdo nabídku odeslal
 * (zpracovatel zámku), u záchrany i kdo prodal. Právo crm.pipedrive zvlášť. */
export function pdZakaznikKdoSmi(zak, cil, relace) {
  const r = relace || {};
  if (r.role === 'Administrátor' || r.role === 'Vedoucí') return true;
  const ja = String(r.email || '').trim().toLowerCase();
  if (!ja) return false;
  const m = (x) => String(x || '').trim().toLowerCase() === ja;
  const v = cil && cil.v;
  if (m(zak && zak.autor) || m(v && v.zamek && v.zamek.zpracovatel && v.zamek.zpracovatel.email)) return true;
  return !!(cil && cil.rezim === 'prodej' && v && v.prodano && m(v.prodano.kdo));
}

/* Osoby z krycího listu zákazníka: tiskový pohled zákazníka (jeho hlavička,
 * zástupci a ruční hodnoty KL) nad odeslanou / prodanou variantou. */
export function pdZakaznikPodklad(zak, cil, G, jekly) {
  if (cil.rezim === 'ridici') {   // #885: krycí list zakázky (řídící) nad zvolenou variantou
    const pod = pdOdeslaniStrany(zak, cil.v, G, jekly);
    if (pod.chyba) return { chyba: pod.chyba };
    return { osoby: pdZakaznikOsobyKl(pod.strany), hlavicka: cil.z.hlavicka || {} };
  }
  const pohled = typeof G.vzTiskPohled === 'function' ? G.vzTiskPohled(zak, cil.z.id, cil.v.id) : null;
  const vp = pohled && typeof G.vzTiskVarianta === 'function' ? G.vzTiskVarianta(pohled, cil.v.id) : null;
  if (!pohled || !vp) return { chyba: 'Údaje zákazníka pro Pipedrive nejde složit.' };
  const pod = pdOdeslaniStrany(pohled, vp, G, jekly);
  if (pod.chyba) return { chyba: pod.chyba };
  return { osoby: pdZakaznikOsobyKl(pod.strany), hlavicka: cil.z.hlavicka || {} };
}

function volani(termin) {
  return (cesta, volby = {}) => {
    const zbyva = termin - Date.now();
    if (zbyva <= 0) throw new PdChyba('Pipedrive neodpověděl včas.', 504);
    return pdZavolej(cesta, { ...volby, pokusu: 1, casLimitMs: Math.min(PD_ZAK_VOLANI_MS, zbyva) });
  };
}

/* Plán: organizace a osoby (jen čtení Pipedrive). `minule` = uložený záznam
 * zákazníka (id založených minule se ověří přímo — zpožděný index hledání).
 * → { org: { stav, id, nazev, ico, duvod }, osoby: [...], zastaveno }. */
async function planuj({ cil, pod, mapaOrg, mapaDeal, dealData, zavolej, minule }) {
  const plan = { org: { stav: '', id: 0, nazev: '', ico: '', duvod: '' }, osoby: [], zastaveno: '' };
  if (cil.rezim === 'ridici') {
    const ico = aresIcoNorm(pod.hlavicka.ico);
    const o = await pdKoOrganizace({ dealData, ico: ico && aresIcoPlatne(ico) ? ico : '', mapaOrg, zavolej });
    if (o.zastaveno) { plan.zastaveno = o.zastaveno; return plan; }
    plan.org = o;
  } else if (cil.rezim === 'prodej') {
    plan.org = { stav: 'deal', id: cil.org, nazev: '', ico: '', duvod: 'organizace dealu (vítěz) — nezakládá se' };
  } else {
    const ico = aresIcoNorm(pod.hlavicka.ico);
    plan.org.nazev = txt(pod.hlavicka.objednatel, 200);
    if (!ico || !aresIcoPlatne(ico)) plan.org = { stav: 'bez-ico', id: 0, nazev: plan.org.nazev, ico: '', duvod: PD_ZAK_VETY.bezIco };
    else if (!mapaOrg.ico) { plan.zastaveno = PD_ZAK_VETY.bezPoleIco; return plan; }
    else {
      plan.org.ico = ico;
      const puvodni = idCislo(dealData && dealData.org_id);
      const pamet = minule && minule.org && minule.org.id ? minule.org.id : 0;
      const nalez = await najdiPodleIco(zavolej, ico, mapaOrg.ico, pamet && pamet !== puvodni ? pamet : 0);
      if (nalez.length > 1) { plan.org.stav = 'vice'; plan.org.duvod = PD_ZAK_VETY.vice; plan.zastaveno = PD_ZAK_VETY.vice; return plan; }
      if (nalez.length === 1) Object.assign(plan.org, { stav: 'nalezena', id: Number(nalez[0].id), nazev: txt(nalez[0].name, 200),
        duvod: Number(nalez[0].id) === puvodni ? 'organizace dealu má IČO zákazníka — nezakládá se' : 'organizace s IČO zákazníka v Pipedrive je — nezakládá se' });
      else Object.assign(plan.org, { stav: 'zalozi', duvod: 'organizace s IČO zákazníka v Pipedrive není — založí se (název a adresa z ARES)' });
    }
  }
  const org = plan.org.id || 0;
  for (const o of pod.osoby) {
    const r = { role: o.role, nazev: o.nazev, jmeno: o.jmeno, email: o.email, tel: o.tel, stav: 'bez', id: 0, text: '', duvod: o.duvod };
    if (o.duvod) { if (o.stejnaJako) r.stejnaJako = o.stejnaJako; plan.osoby.push(r); continue; }
    try {
      /* Osoba založená minule pro tuto roli: ověřit přímo (index hledání se může zpozdit). */
      const pametId = minule && minule.osoby && minule.osoby[o.role] && minule.osoby[o.role].stav === 'zalozena' ? minule.osoby[o.role].id : 0;
      let items = [];
      if (pametId) {
        let p = null;
        try { p = await zavolej('/api/v2/persons/' + pametId); } catch (e) { if (!(e instanceof PdChyba) || e.stav !== 404) throw e; }
        if (p && p.active_flag !== false) items = [Object.assign({}, p, { emails: (p.emails || []).map((e) => (obj(e) ? e.value : e)),
          organization: idCislo(p.org_id) ? { id: idCislo(p.org_id), name: '' } : null })];
      }
      if (items.length) items[0].phones = (items[0].phones || []).map((e) => (obj(e) ? e.value : e));
      if (!items.length || !items.some((it) => (it.emails || []).some((e) => pdEmailNorm(e) === o.email))) {
        const data = await zavolej('/api/v2/persons/search', { dotaz: { term: o.email, fields: 'email', exact_match: 'true', limit: 10 } });
        items = (data && Array.isArray(data.items) ? data.items : []).map((x) => (x && x.item) || null).filter(Boolean);
      }
      const pos = pdZakaznikOsobaPosud(items, o.email, org);
      r.stav = pos.stav; r.id = pos.id || 0; r.text = pos.text || ''; r.telPd = !!pos.telPd;
      r.duvod = { zalozi: PD_ZAK_OSOBA_DUVODY.zalozi, nalezena: PD_ZAK_OSOBA_DUVODY.nalezena, 'jina-org': PD_ZAK_OSOBA_DUVODY.jinaOrg,
        'bez-org': PD_ZAK_OSOBA_DUVODY.bezOrg, vice: PD_ZAK_OSOBA_DUVODY.vice }[pos.stav];
      /* Bez organizace zákazníka (bez IČO) je shoda e-mailem prostě nalezená osoba. */
      if (!org && pos.stav === 'nalezena') r.duvod = 'osoba s tímto e-mailem už v Pipedrive je — nic se nemění';
    } catch (e) {
      if (!(e instanceof PdChyba)) throw e;
      if (e.stav === 504) throw e;   // časový limit = celý náhled / zápis znovu
      r.stav = 'chyba'; r.duvod = PD_ZAK_OSOBA_DUVODY.chyba;
    }
    plan.osoby.push(r);
  }
  if (cil.rezim === 'ridici') await pdKoDoplnPlan(plan, { dealData, mapaDeal, zavolej, minule });
  return plan;
}

/* Řádky pro prohlížeč (bez interních klíčů). */
function radkyOsob(plan) {
  return plan.osoby.map((o) => ({ role: o.role, nazev: o.nazev, jmeno: o.jmeno, email: o.email, tel: o.tel, stav: o.stav,
    id: o.id || null, text: o.text || '', duvod: o.duvod || '',
    ...(plan.ridici ? { ucastnik: o.ucastnik || '', pole: o.pole || null, hlavni: o.hlavni == null ? PD_KO_DUVODY.hlavniBez : o.hlavni,
      kandidat: o.kandidat || null, cizi: !!o.cizi } : {}) }));
}
/* #885: u řídícího je co dělat i bez zakládání — účastník, prázdné pole kontaktu,
 * volba u „možná už je“. Výměna hlavní osoby a přepis pole jsou jen volitelné
 * (`pdZakaznikVolitelne`) — samy náhled po odeslání nenabízejí. #908: osoba mimo
 * organizaci dealu (jiná / žádná) je celá jen volitelná. */
export const pdZakaznikNicKZalozeni = (plan) => (plan.ridici
  ? !plan.osoby.some((o) => ['zalozi', 'mozna'].includes(o.stav) || (!pdKoCizi(o) && (o.ucastnik === 'pridat' || (o.pole && o.pole.stav === 'doplni'))))
  : plan.org.stav !== 'zalozi' && !plan.osoby.some((o) => o.stav === 'zalozi'));
export const pdZakaznikVolitelne = (plan) => !!plan.ridici && plan.osoby.some((o) => o.hlavni === '' || (o.pole && o.pole.stav === 'jine')
  || (pdKoCizi(o) && (o.ucastnik === 'pridat' || (o.pole && o.pole.stav === 'doplni'))));

/* Záznam stavu do zakázky: výhradní úsek, druhé čtení, protokol (bez osobních údajů), rejstřík, PN. */
async function zapisStav(ctx, zakId, zaznam, veta, pnUdalost) {
  const { s, ULO, vyhradne, soubor, relace } = ctx;
  const G = ctx.G || globalThis;
  const kdo = String(relace.jmeno || relace.email || '');
  const pn = await pdNeprenesKontext();
  const v = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    if (!zak || typeof zak !== 'object') return {};
    if ((G.ctrlPdDealIdNorm(zak.pdDealId) || '') !== zaznam.deal) return { nezapsano: true };   // vazba se mezitím změnila
    const h = pdZakaznikZaznamNorm(Object.assign({}, zaznam, { kdy: new Date().toISOString(), kdo }));
    if (!h) return {};
    const vse = pdZakaznikNorm(zak[PD_ZAK_POLE]) || {};
    vse[zakId] = h;
    zak[PD_ZAK_POLE] = vse;
    if (veta) pdProtokol(zak, kdo, veta);
    if (pnUdalost && pn) pdNeprenesUdalost(zak, pnUdalost, pn, relace, G);
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko, hodnota: h };
  });
  if (v.zak) await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
  if (v.zak) await pdNeprenesZrcadla(soubor, v.zak);
  return v;
}

const ROLE_TEXT = Object.fromEntries(PD_ZAK_ROLE.map((r) => [r.role, r.nazev.toLowerCase()]));
const PD_KO_POLE_TEXT = { kontaktSmluvni: 'kontakt smluvní', kontaktObchodni: 'kontakt obchodní', kontaktTechnicky: 'kontakt technický' };

/* Hlavní akce. ctx = { soubor, zakaznik, akce, otisk, relace, matice, s, ULO, vyhradne, G, JEKLY,
 * poleMapa, req?, aresFetch?, nastaveno }. Vrací { status, telo }. */
export async function pdZakaznikAkce(ctx) {
  const { soubor, relace, s } = ctx;
  const G = ctx.G || globalThis;
  const odpoved = (status, telo) => ({ status, telo });
  const ulozena = await s.cti('z/' + soubor);
  if (!ulozena || typeof ulozena !== 'object') return odpoved(404, { ok: false, chyba: 'Zakázka nenalezena.' });
  const cil = pdZakaznikCil(ulozena, ctx.zakaznik, G, { vice: ctx.vice !== false, varianta: ctx.varianta || '' });
  if (cil.chyba) return odpoved(cil.status, { ok: false, chyba: cil.chyba });
  if (!pdZakaznikKdoSmi(ulozena, cil, relace)) return odpoved(403, { ok: false, chyba: PD_ZAK_VETY.kdo });
  if (!pdPoznamkaSmi(relace, ctx.matice, G)) return odpoved(403, { ok: false, chyba: PD_ZAK_VETY.bezPrava });
  const deal = G.ctrlPdDealIdNorm(ulozena.pdDealId) || '';
  if (!deal) return odpoved(409, { ok: false, kod: 'bezDealu', chyba: PD_ZAK_VETY.bezDealu });
  if (!ctx.nastaveno) return odpoved(503, { ok: false, chyba: 'Napojení na Pipedrive není nastavené.' });
  const zapis = ctx.akce === 'zapis';
  const strop = zapis ? await pdStropCerstvych('deal:' + deal, 'zakaznik-zapis', PD_ZAK_STROP_ZAPIS)
    : await pdStropCerstvych(relace.email, 'zakaznik', PD_ZAK_STROP_NAHLED);
  if (!strop) return odpoved(429, { ok: false, chyba: zapis ? PD_ZAK_VETY.strop : PD_ZAK_VETY.stropNahled });
  if (zapis && !pdZapisPovolen()) return odpoved(503, { ok: false, chyba: PD_ZAPIS_VYPNUTY });
  const pod = pdZakaznikPodklad(ulozena, cil, G, ctx.JEKLY);
  if (pod.chyba) return odpoved(409, { ok: false, chyba: pod.chyba });
  const minule = (pdZakaznikNorm(ulozena[PD_ZAK_POLE]) || {})[cil.z.id];
  const minuleDeal = minule && minule.deal === deal ? minule : null;
  const pnZaklad = { varianta: cil.v.id, zamekKdy: (cil.v.zamek && cil.v.zamek.kdy) || '', deal };
  const termin = Date.now() + PD_ZAK_CELKEM_MS;
  const zavolej = volani(termin);

  const prace = async () => {
    let plan, dealData, mapaOrg, mapaDeal;
    try {
      const pm = (await ctx.poleMapa()) || {};
      mapaOrg = pm.mapaOrganizace || {};
      mapaDeal = pm.mapa || {};
      const ov = await pdDealPatriZakazce(ulozena, deal, { zavolej, poleMapa: ctx.poleMapa, odkaz: ctx.req ? pdWebhookOdkaz(soubor, ctx.req) : '' }, G);
      if (!ov.ok) return odpoved(409, { ok: false, kod: 'neovereno', chyba: ov.duvod });
      dealData = ov.deal || await zavolej('/api/v2/deals/' + Number(deal));
      if (!dealData) throw new PdChyba('Pipedrive deal zakázky nezná.', 404);
      const parTest = pdParTestZapis(ulozena, dealData, G);
      if (parTest) return odpoved(409, { ok: false, kod: 'parTest', chyba: parTest });
      const st = String(dealData.status || '');
      if (st === 'lost' || st === 'deleted') return odpoved(409, { ok: false, kod: 'zastaveno', chyba: PD_ZAK_VETY.dealKonec });
      if (cil.rezim === 'prodej' && idCislo(dealData.org_id) !== cil.org) return odpoved(409, { ok: false, kod: 'orgNeniVitez', chyba: PD_ZAK_VETY.orgNeniVitez });
      /* Revize N1: zápis plánuje s `minule` přečteným ZNOVU uvnitř zámku dealu — druhý
       * zápis (jiná karta, kolega), který čekal na zámek, tak vidí id založená prvním
       * a při zpožděném indexu hledání je nezaloží podruhé. */
      let minuleTed = minuleDeal;
      if (zapis) {
        const znovu = await s.cti('z/' + soubor);
        const m = (pdZakaznikNorm(znovu && znovu[PD_ZAK_POLE]) || {})[cil.z.id];
        minuleTed = m && m.deal === deal ? m : null;
      }
      plan = await planuj({ cil, pod, mapaOrg, mapaDeal, dealData, zavolej, minule: minuleTed });
    } catch (e) {
      if (!(e instanceof PdChyba)) throw e;
      return odpoved(e.stav === 504 ? 504 : e.stav === 404 ? 404 : 502, { ok: false, chyba: 'Pipedrive: ' + e.message });
    }
    const otisk = pdZakaznikOtisk(deal, cil.z.id, plan);
    const zakaznikInfo = { id: cil.z.id, pismeno: cil.z.pismeno || '', nazev: txt(cil.z.hlavicka && cil.z.hlavicka.objednatel, 200), rezim: cil.rezim };
    if (!zapis) {
      return odpoved(200, { ok: true, zakaznik: zakaznikInfo, deal: { id: dealData.id, nazev: String(dealData.title || '') },
        organizace: plan.org, osoby: radkyOsob(plan), zastaveno: plan.zastaveno, nicKZalozeni: pdZakaznikNicKZalozeni(plan),
        ...(plan.ridici ? { volitelne: pdZakaznikVolitelne(plan) } : {}),
        otisk, zapisPovolen: pdZapisPovolen(), stav: minuleDeal || null,
        ...(plan.ridici ? { ridici: { vyhrany: plan.ridici.vyhrany, hlavniDnes: plan.ridici.hlavniDnes || null, hlavniText: plan.ridici.hlavniText || '',
          varianta: cil.v.id, poznamka: plan.ridici.vyhrany ? PD_KO_VETY.vyhrany : '' } } : {}) });
    }
    if (plan.zastaveno) return odpoved(409, { ok: false, kod: 'zastaveno', chyba: plan.zastaveno });
    if (ctx.otisk !== otisk) return odpoved(409, { ok: false, kod: 'zmeneno', chyba: PD_ZAK_VETY.zmeneno });
    /* #885: volby obchodníka (hlavní osoba, přepis polí, „možná už je“) proti plánu. */
    const volby = plan.ridici ? pdKoVolby(plan, ctx.volby) : { mozna: {}, prepsat: new Set(), hlavni: '', cizi: new Set() };
    if (volby.chyba) return odpoved(409, { ok: false, kod: 'volby', chyba: volby.chyba });
    const zakladat = (o) => o.stav === 'zalozi' || (o.stav === 'mozna' && volby.mozna[o.role] === 'nova');

    /* ---------- ZÁPIS: organizace, pak osoby ---------- */
    const vlastnik = Number(dealData.owner_id || dealData.user_id) || 0;
    const zaznam = { deal, stav: 'zapsano', org: { id: plan.org.id || 0, zdroj: plan.org.stav === 'deal' ? 'deal' : plan.org.stav === 'nalezena' ? 'nalezena' : '' }, osoby: {} };
    for (const o of plan.osoby) zaznam.osoby[o.role] = o.stav === 'mozna' && volby.mozna[o.role] === 'existujici'
      ? { id: o.kandidat.id, stav: 'existujici' } : { id: o.stav === 'mozna' ? 0 : (o.id || 0), stav: zakladat(o) ? 'bez' : o.stav };
    if (plan.ridici) zaznam.rezim = 'ridici';
    const zalozeno = [];
    const hotovo = { ucastnici: [], hlavni: 0, pole: [] };
    let chyba = '', chybaObecna = '';
    const vlastni = (zprava, stav) => Object.assign(new PdChyba(zprava, stav), { vlastni: true });
    try {
      if (plan.org.stav === 'zalozi') {
        const u = await udajeNove(pod.hlavicka, plan.org.ico, termin, ctx.aresFetch || ARES_SIT.fetch);
        if (!u.nazev) throw vlastni('Zákazník nemá název (ARES neodpověděl, hlavička je prázdná) — organizaci nejde založit.', 409);
        const cf = { [mapaOrg.ico]: Number(plan.org.ico) };
        if (mapaOrg.dic && u.dic) cf[mapaOrg.dic] = u.dic;
        const telo = { name: u.nazev, custom_fields: cf };
        if (vlastnik) telo.owner_id = vlastnik;
        if (u.adresa) telo.address = { value: u.adresa };
        const o = await zavolej('/api/v2/organizations', { metoda: 'POST', telo });
        if (!o || !(Number(o.id) > 0)) throw vlastni('Pipedrive nevrátil id nové organizace.', 502);
        zaznam.org = { id: Number(o.id), zdroj: 'zalozena' };
        zalozeno.push('organizace „' + txt(o.name || u.nazev, 200) + '“');
      }
      for (const o of plan.osoby) {
        if (!zakladat(o)) continue;
        const p = await zavolej('/api/v2/persons', { metoda: 'POST', telo: pdZakaznikOsobaTelo(o, zaznam.org.id, vlastnik) });
        if (!p || !(Number(p.id) > 0)) throw vlastni('Pipedrive nevrátil id nové osoby.', 502);
        zaznam.osoby[o.role] = { id: Number(p.id), stav: 'zalozena' };
        zalozeno.push('osoba ' + ROLE_TEXT[o.role]);
      }
      if (plan.ridici) {   // #885: účastníci, hlavní osoba, pole kontaktů
        const ids = {};
        for (const o of plan.osoby) {
          const z = zaznam.osoby[o.role];
          ids[o.role] = z && ['zalozena', 'nalezena', 'jina-org', 'bez-org', 'existujici'].includes(z.stav) ? z.id : 0;
        }
        await pdKoZapisDeal({ plan, volby, ids, dealId: Number(deal), mapaDeal, zavolej, hotovo });
      }
    } catch (e) {
      if (!(e instanceof PdChyba)) throw e;
      chyba = e.message;
      /* Revize N2: text odpovědi Pipedrive (u 400 může nést e-mail nebo jméno) jde jen
       * do odpovědi prohlížeči; do stavu, protokolu a PN jen obecná věta podle kódu. */
      chybaObecna = e.vlastni ? e.message : 'Pipedrive zápis odmítl' + (e.stav ? ' (kód ' + e.stav + ')' : '') + '.';
    }
    const chybi = plan.osoby.filter((o) => zakladat(o) && !(zaznam.osoby[o.role] && zaznam.osoby[o.role].stav === 'zalozena'));
    for (const o of chybi) zaznam.osoby[o.role] = { id: 0, stav: 'chyba' };
    if (plan.ridici) {
      if (hotovo.ucastnici.length) { zaznam.ucastnici = hotovo.ucastnici.length; zalozeno.push('účastníci dealu: ' + hotovo.ucastnici.length); }
      const hl = hotovo.hlavni ? plan.osoby.find((o) => (zaznam.osoby[o.role] || {}).id === hotovo.hlavni) : null;
      if (hl) { zaznam.hlavni = hl.role; zalozeno.push('hlavní osoba dealu = ' + ROLE_TEXT[hl.role]); }
      if (hotovo.pole.length) { zaznam.pole = hotovo.pole.slice(); zalozeno.push('pole dealu: ' + hotovo.pole.map((k) => PD_KO_POLE_TEXT[k] || k).join(', ')); }
    }
    if (chyba) { zaznam.stav = zalozeno.length ? 'castecne' : 'chyba'; zaznam.duvod = chybaObecna; }
    const varovani = plan.osoby.filter((o) => ['jina-org', 'bez-org', 'vice', 'chyba', 'vice-jmeno'].includes(o.stav)
      && !(plan.ridici && pdKoCizi(o) && volby.cizi.has(o.role)))   // #908: zvolená osoba mimo organizaci = vědomá volba
      .map((o) => o.nazev + ': ' + o.duvod);
    const kdoZak = 'dalšího zákazníka ' + (cil.z.pismeno || cil.z.id);
    const veta = cil.rezim === 'prodej' ? 'V Pipedrive u organizace vítěze (deal ' + deal + ') '
      : cil.rezim === 'ridici' ? 'Kontakty zákazníka dealu v Pipedrive (deal ' + deal + ') ' : 'V Pipedrive pro ' + kdoZak + ' (deal ' + deal + ') ';
    const text = veta + (zalozeno.length ? (cil.rezim === 'ridici' ? 'zapsáno: ' : 'založeno: ') + zalozeno.join(', ') : cil.rezim === 'ridici' ? 'nebylo co zapisovat' : 'nebylo co zakládat') + (chyba ? '; nepovedlo se: ' + chybaObecna : '') + '.';
    const pnU = chyba ? { zaloz: Object.assign({ druh: 'zakaznik', duvod: zalozeno.length ? 'castecne' : 'pipedrive', veta: chybaObecna }, pnZaklad) }
      : { uzavri: [{ druh: 'zakaznik', varianta: pnZaklad.varianta, zamekKdy: pnZaklad.zamekKdy }] };
    const ul = await zapisStav(ctx, cil.z.id, zaznam, text, pnU);
    if (chyba) return odpoved(502, { ok: false, stav: zaznam.stav, chyba: 'Zakládání v Pipedrive se nedokončilo: ' + chyba
      + (zalozeno.length ? ' Založeno: ' + zalozeno.join(', ') + ' — opakování je použije, druhé nezaloží.' : ''), zalozeno, razitko: ul.razitko || '' });
    return odpoved(200, { ok: true, stav: 'zapsano', zalozeno, varovani, organizace: zaznam.org, razitko: ul.razitko || '',
      ...(ul.nezapsano ? { nezapsano: true } : {}) });
  };
  /* Zápis do téhož dealu jeden po druhém (vzor pd_org_vitez). */
  return zapis ? ctx.vyhradne('pd-zakaznik/deal:' + deal, prace) : prace();
}
