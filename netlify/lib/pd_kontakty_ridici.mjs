/* ============================================================
 * KONTAKTY ZÁKAZNÍKA DEALU DO PIPEDRIVE (#885 KO885, rozhodnutí J. V.
 * 9. 12. 2026; návrh podklady/navrhy/NAVRH_885_KONTAKT_PD_2026-12-09.md,
 * mez B288 — doplněk „řídící zákazník“)
 *
 * Režim „ridici“ akce POST /api/pd/zakaznik (lib/pd_zakaznik.mjs): obchodník
 * u zákazníka DEALU (např. Schindler) přepíše v krycím listu kontaktní osobu
 * nebo zástupce a kalkulátor po náhledu a POTVRZENÍ:
 *   · chybějící osobu (podle e-mailu) založí POD ORGANIZACÍ DEALU (organizace
 *     se tu nikdy nezakládá ani nemění; deal bez organizace = nic);
 *   · proti duplicitám hledá i JMÉNO u organizace dealu: jedna shoda = „možná
 *     už v Pipedrive je“ a obchodník vybere použít existující / založit novou;
 *     víc shod = nic se nezakládá;
 *   · osoby krycího listu přidá jako ÚČASTNÍKY dealu (POST /api/v1/deals/{id}/
 *     participants), hlavní osoba dealu zůstává;
 *   · HLAVNÍ osobu dealu (`person_id`) vymění jen zaškrtnutím a jen za osobu
 *     s e-mailem I telefonem (automatizace „Povinný kontakt v5“ by jinak vrátila
 *     fázi); původní osoba se nemaže, zůstane účastníkem dealu;
 *   · pole Kontakt smluvní / obchodní / technický: prázdné doplní, vyplněné
 *     jinou osobou přepíše jen zaškrtnutím u řádku;
 *   · vyhraný deal: jen založit a přidat účastníka (hlavní osobu a pole mění
 *     zápis prodeje, B287); ztracený / smazaný: nic (řeší pd_zakaznik).
 *   · #908 (J. V. 16. 12. 2026, audit v16.12.2, mez B288): osoba nalezená podle
 *     e-mailu u JINÉ organizace nebo bez organizace (PD_KO_CIZI) se do dealu
 *     nepřidá jako účastník, nedoplní do pole kontaktu ani nenastaví jako hlavní
 *     osoba, dokud ji obchodník v náhledu u řádku výslovně nezvolí (volby.cizi).
 * Existující osoby se nikdy nemění ani nemažou. Tento modul skládá jen plán
 * (čtení) a kroky zápisu dealu; zakládání osob, otisk, stav a protokol dělá
 * pd_zakaznik.mjs.
 * ============================================================ */
import { PdChyba, pdZavolej } from './pipedrive.mjs';
import { aresIcoNorm } from './ares_server.mjs';

/* Role krycího listu → pole dealu (mapa polí pd_mapa.mjs). Kontakt zákazníka pole nemá. */
export const PD_KO_ROLE_POLE = Object.freeze({ smluvni: 'kontaktSmluvni', obchodni: 'kontaktObchodni', technicky: 'kontaktTechnicky' });
export const PD_KO_POLE_NAZEV = Object.freeze({ kontaktSmluvni: 'Kontakt – ve věcech smluvních', kontaktObchodni: 'Kontakt – ve věcech obchodních',
  kontaktTechnicky: 'Kontakt – ve věcech technických' });
export const PD_KO_UCASTNICI_MAX = 100;
/* #908: stavy osoby „mimo organizaci dealu“ — do dealu jen po výslovné volbě u řádku. */
export const PD_KO_CIZI = Object.freeze(['jina-org', 'bez-org']);
export const pdKoCizi = (o) => !!o && PD_KO_CIZI.includes(o.stav);

export const PD_KO_VETY = Object.freeze({
  bezOrgDealu: 'Deal nemá organizaci — osoby zákazníka dealu se nezakládají. Doplňte organizaci dealu v Pipedrive.',
  icoNesedi: 'Organizace dealu má v Pipedrive jiné IČO než zákazník v krycím listu — osoby se nezakládají. Zkontrolujte organizaci dealu.',
  orgCteni: 'Organizaci dealu se nepodařilo přečíst — nic se nezakládá (zkuste znovu).',
  ucastniciCteni: 'Účastníky dealu se nepodařilo přečíst — nic se nezapisuje (zkuste znovu).',
  vyhrany: 'Deal je vyhraný — osoby se jen založí a přidají jako účastníci; hlavní osobu a pole kontaktů mění zápis prodeje.',
  volbaHlavni: 'Hlavní osobou dealu může být jen osoba z náhledu, která má e-mail i telefon.',
  volbaPole: 'Přepsat jde jen pole, které náhled ukázal jako vyplněné jinou osobou.',
  volbaMozna: 'U osoby „možná už v Pipedrive je“ vyberte použít existující, nebo založit novou.',
  volbaCizi: 'Osobu mimo organizaci dealu jde použít jen u řádku, který ji náhled ukázal, a jen výslovnou volbou.',
});
export const PD_KO_DUVODY = Object.freeze({
  mozna: 'u organizace dealu je osoba se stejným jménem (jiný nebo žádný e-mail) — vyberte, zda ji použít, nebo založit novou',
  viceJmeno: 'u organizace dealu je víc osob se stejným jménem — nic se nezakládá, sjednoťte je ručně',
  existujici: 'použita existující osoba se stejným jménem',
  hlavniVyhrany: 'deal je vyhraný — hlavní osobu mění zápis prodeje',
  hlavniUz: 'už je hlavní osobou dealu',
  hlavniTel: 'nemá e-mail i telefon — automatizace by vrátila fázi dealu',
  hlavniBez: 'osobu nejde použít',
  ciziJinaOrg: 'osoba s tímto e-mailem je v Pipedrive u JINÉ organizace — do dealu se zapíše, jen když ji u řádku výslovně zvolíte',
  ciziBezOrg: 'osoba s tímto e-mailem je v Pipedrive bez organizace — do dealu se zapíše, jen když ji u řádku výslovně zvolíte',
});

const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const idCislo = (x) => { const n = Number(obj(x) ? (x.value !== undefined ? x.value : x.id) : x); return Number.isInteger(n) && n > 0 ? n : 0; };
const ROLE_OK = ['smluvni', 'obchodni', 'technicky', 'kontakt'];
export const pdKoJmenoNorm = (s) => String(s == null ? '' : s).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/* Osoba je použitelná (má id nebo se založí) → id, nebo 0 = založí se / nic. */
const pouzitelna = (o) => ['zalozi', 'nalezena', 'jina-org', 'bez-org', 'mozna', 'existujici'].includes(o.stav);

/* Jména účastníků dealu: GET /api/v1/deals/{id}/participants → Map(id → jméno).
 * Tvar položky v1: { id, person_id: { value, name } | číslo, person?: { id, name } }. */
export function pdKoUcastniciZOdpovedi(data) {
  const m = new Map();
  for (const x of Array.isArray(data) ? data : []) {
    if (!obj(x)) continue;
    const id = idCislo(x.person_id) || idCislo(x.person);
    if (!id) continue;
    const jm = (obj(x.person_id) && x.person_id.name) || (obj(x.person) && x.person.name) || '';
    m.set(id, String(jm).slice(0, 120));
  }
  return m;
}

/* Organizace dealu pro režim řídícího: id a kontrola IČO (zákazník s platným IČO
 * × IČ organizace v Pipedrive; obě známá a různá = zastavit). */
export async function pdKoOrganizace({ dealData, ico, mapaOrg, zavolej }) {
  const id = idCislo(dealData && dealData.org_id);
  if (!id) return { zastaveno: PD_KO_VETY.bezOrgDealu };
  const out = { stav: 'deal', id, nazev: '', ico: '', duvod: 'organizace dealu — nezakládá se ani nemění' };
  if (!ico || !mapaOrg || !mapaOrg.ico) return out;
  let o;
  try { o = await zavolej('/api/v2/organizations/' + id); } catch (e) {
    if (!(e instanceof PdChyba) || e.stav === 504) throw e;
    return { zastaveno: PD_KO_VETY.orgCteni };
  }
  out.nazev = String((o && o.name) || '').slice(0, 200);
  const icoOrg = aresIcoNorm(o && obj(o.custom_fields) ? o.custom_fields[mapaOrg.ico] : '');
  if (icoOrg && icoOrg !== ico) return { zastaveno: PD_KO_VETY.icoNesedi };
  out.ico = icoOrg;
  if (!icoOrg) out.duvod = 'organizace dealu (IČ v Pipedrive nevyplněné) — nezakládá se ani nemění';
  return out;
}

/* Doplní plán řídícího: hledání jménem u organizace (jen u „založí se“), účastníky,
 * pole kontaktů a možnost stát se hlavní osobou. Jen čtení Pipedrive.
 * `plan.osoby[i]` má { role, jmeno, email, tel, stav, id, telPd } z pd_zakaznik. */
export async function pdKoDoplnPlan(plan, { dealData, mapaDeal, zavolej, minule }) {
  const deal = idCislo(dealData && dealData.id);
  const org = plan.org.id;
  const vyhrany = String((dealData && dealData.status) || '') === 'won';
  const hlavniDnes = idCislo(dealData && dealData.person_id);
  /* Hledání jménem (proti duplicitám) — jen osoby, které by se zakládaly. */
  for (const o of plan.osoby) {
    if (o.stav !== 'zalozi') continue;
    try {
      const data = await zavolej('/api/v2/persons/search', { dotaz: { term: o.jmeno, fields: 'name', exact_match: 'true', organization_id: org, limit: 10 } });
      const jm = pdKoJmenoNorm(o.jmeno);
      const hit = (data && Array.isArray(data.items) ? data.items : []).map((x) => (x && x.item) || null)
        .filter((it) => it && idCislo(it) && pdKoJmenoNorm(it.name) === jm && idCislo(it.organization) === org);
      if (hit.length === 1) {
        const it = hit[0];
        const em = (Array.isArray(it.emails) ? it.emails : []).map((e) => (obj(e) ? e.value : e)).filter(Boolean);
        const tel = (Array.isArray(it.phones) ? it.phones : []).map((e) => (obj(e) ? e.value : e)).filter(Boolean);
        /* Minule obchodník zvolil „použít existující“ právě tuto osobu → neptat se znovu. */
        const m = minule && obj(minule.osoby) ? minule.osoby[o.role] : null;
        if (m && m.stav === 'existujici' && m.id === idCislo(it)) {
          o.stav = 'existujici'; o.id = m.id; o.telPd = tel.length > 0 && em.length > 0; o.duvod = PD_KO_DUVODY.existujici;
          o.text = String(it.name || '').slice(0, 120);
          continue;
        }
        o.stav = 'mozna'; o.duvod = PD_KO_DUVODY.mozna;
        o.kandidat = { id: idCislo(it), text: String(it.name || '').slice(0, 120) + (em.length ? ' (' + String(em[0]).slice(0, 120) + ')' : ' (bez e-mailu)'),
          maEmail: em.length > 0, maTel: tel.length > 0 };
      } else if (hit.length > 1) { o.stav = 'vice-jmeno'; o.duvod = PD_KO_DUVODY.viceJmeno; }
    } catch (e) {
      if (!(e instanceof PdChyba) || e.stav === 504) throw e;
      o.stav = 'chyba'; o.duvod = 'hledání osoby v Pipedrive se nepovedlo — nic se nezakládá (zkuste znovu)';
    }
  }
  /* Účastníci dealu (hlavní osoba je v Pipedrive účastníkem vždy). */
  let ucastnici;
  try {
    ucastnici = pdKoUcastniciZOdpovedi(await zavolej('/api/v1/deals/' + deal + '/participants', { dotaz: { start: 0, limit: PD_KO_UCASTNICI_MAX } }));
  } catch (e) {
    if (!(e instanceof PdChyba) || e.stav === 504) throw e;
    plan.zastaveno = PD_KO_VETY.ucastniciCteni;
    return plan;
  }
  const cf = obj(dealData && dealData.custom_fields) ? dealData.custom_fields : {};
  const jmeno = (id) => (id ? (ucastnici.get(id) || 'osoba č. ' + id) : '');
  plan.ridici = { vyhrany, hlavniDnes, hlavniText: jmeno(hlavniDnes), ucastnici: [...ucastnici.keys()].sort((a, b) => a - b) };
  for (const o of plan.osoby) {
    if (pdKoCizi(o)) { o.cizi = true; o.duvod = o.stav === 'jina-org' ? PD_KO_DUVODY.ciziJinaOrg : PD_KO_DUVODY.ciziBezOrg; }
    const id = o.stav === 'mozna' ? 0 : (o.id || 0);
    o.ucastnik = !pouzitelna(o) ? '' : id && id === hlavniDnes ? 'hlavni' : id && ucastnici.has(id) ? 'uz' : 'pridat';
    const klic = PD_KO_ROLE_POLE[o.role];
    if (klic && pouzitelna(o)) {
      const k = mapaDeal && mapaDeal[klic];
      const dnes = k ? idCislo(cf[k]) : 0;
      o.pole = { klic, nazev: PD_KO_POLE_NAZEV[klic], dnes, dnesText: jmeno(dnes),
        stav: !k ? 'bez-pole' : vyhrany ? 'vyhrany' : !dnes ? 'doplni' : (id && dnes === id) ? 'shoda' : 'jine' };
      if (o.stav === 'mozna' && dnes && dnes === o.kandidat.id) o.pole.stav = 'shoda-kandidat';
    }
    const maTel = o.stav === 'zalozi' ? !!o.tel : o.stav === 'mozna' ? false : !!o.telPd;
    o.hlavni = !pouzitelna(o) ? PD_KO_DUVODY.hlavniBez : vyhrany ? PD_KO_DUVODY.hlavniVyhrany : o.ucastnik === 'hlavni' ? PD_KO_DUVODY.hlavniUz
      : o.stav === 'mozna' ? '' : !maTel ? PD_KO_DUVODY.hlavniTel : '';
  }
  return plan;
}

/* Otisk části řídícího (vstupuje do pdZakaznikOtisk). */
export function pdKoOtiskCast(plan) {
  const r = plan.ridici || {};
  return [r.vyhrany ? 1 : 0, r.hlavniDnes || 0, (r.ucastnici || []).join(','),
    plan.osoby.map((o) => [o.role, o.ucastnik || '', o.pole ? o.pole.dnes + ':' + o.pole.stav : '', o.hlavni || '',
      o.kandidat ? [o.kandidat.id, o.kandidat.maEmail ? 1 : 0, o.kandidat.maTel ? 1 : 0].join(':') : ''])];
}

/* Volby obchodníka z náhledu (prohlížeč) proti plánu → { hlavni, prepsat: Set, mozna: {}, cizi: Set } nebo { chyba }.
 * `volby` = { hlavni: role|'', prepsat: [role], mozna: { role: 'existujici'|'nova' }, cizi: [role] }. */
export function pdKoVolby(plan, volby) {
  const v = obj(volby) ? volby : {};
  const role = (r) => plan.osoby.find((o) => o.role === r);
  const out = { hlavni: '', prepsat: new Set(), mozna: {}, cizi: new Set() };
  /* #908: osoba mimo organizaci dealu jen výslovně a jen u řádku, který ji náhled ukázal. */
  for (const r of Array.isArray(v.cizi) ? v.cizi : []) {
    const o = ROLE_OK.includes(r) ? role(r) : null;
    if (!o || !pdKoCizi(o)) return { chyba: PD_KO_VETY.volbaCizi };
    out.cizi.add(r);
  }
  for (const o of plan.osoby) if (o.stav === 'mozna') {
    const x = obj(v.mozna) ? v.mozna[o.role] : undefined;
    if (x !== 'existujici' && x !== 'nova') return { chyba: PD_KO_VETY.volbaMozna };
    out.mozna[o.role] = x;
  }
  if (v.hlavni) {
    const o = ROLE_OK.includes(v.hlavni) ? role(v.hlavni) : null;
    let smi = !!o && o.hlavni === '' && (!pdKoCizi(o) || out.cizi.has(o.role));
    if (o && o.stav === 'mozna') smi = out.mozna[o.role] === 'nova' ? !!o.tel
      : (o.kandidat.maEmail && o.kandidat.maTel && o.kandidat.id !== (plan.ridici && plan.ridici.hlavniDnes));
    if (!smi) return { chyba: PD_KO_VETY.volbaHlavni };
    out.hlavni = o.role;
  }
  for (const r of Array.isArray(v.prepsat) ? v.prepsat : []) {
    const o = ROLE_OK.includes(r) ? role(r) : null;
    const st = o && o.pole ? o.pole.stav : '';
    const jine = (st === 'jine' && (!pdKoCizi(o) || out.cizi.has(o.role)))
      || (o && o.stav === 'mozna' && st === 'shoda-kandidat' && out.mozna[o.role] === 'nova');
    if (!jine) return { chyba: PD_KO_VETY.volbaPole };
    out.prepsat.add(r);
  }
  return out;
}

/* Volání Pipedrive pro zápis: předané `zavolej` (pd_zakaznik.mjs = volani() nad
 * pdZavolej s časovým limitem), jinak přímo pdZavolej — v obou případech přes
 * vypínač PIPEDRIVE_ZAPIS (statická pojistka test_bz_pipedrive.mjs). */
function volani(zavolej) {
  return typeof zavolej === 'function' ? zavolej : (cesta, volby = {}) => pdZavolej(cesta, volby);
}

/* Kroky na dealu po založení osob: `ids` = role → id osoby (0 = žádná).
 * Účastníci (POST v1), pak jeden PATCH dealu (person_id, pole kontaktů).
 * → { ucastnici: [id], hlavni: id|0, pole: [klic] }; chyba Pipedrive se vyhodí
 * (zapsané kroky jsou v `hotovo`, které volající předá). */
export async function pdKoZapisDeal({ plan, volby, ids, dealId, mapaDeal, zavolej: predane, hotovo }) {
  const zavolej = volani(predane);
  const r = plan.ridici || {};
  /* #908: osoba mimo organizaci dealu bez výslovné volby = jako by nebyla (ani účastník, ani pole, ani hlavní). */
  const cizi = volby && volby.cizi instanceof Set ? volby.cizi : new Set();
  ids = Object.assign({}, ids);
  for (const o of plan.osoby) if (pdKoCizi(o) && !cizi.has(o.role)) ids[o.role] = 0;
  const ucast = new Set(r.ucastnici || []);
  if (r.hlavniDnes) ucast.add(r.hlavniDnes);
  const pridat = [];
  for (const o of plan.osoby) { const id = ids[o.role] || 0; if (id && !ucast.has(id) && !pridat.includes(id)) pridat.push(id); }
  const novaHlavni = volby.hlavni ? (ids[volby.hlavni] || 0) : 0;
  for (const id of pridat) {
    await zavolej('/api/v1/deals/' + dealId + '/participants', { metoda: 'POST', telo: { person_id: id } });
    hotovo.ucastnici.push(id);
  }
  if (r.vyhrany) return hotovo;
  const patch = {};
  if (novaHlavni && novaHlavni !== r.hlavniDnes) patch.person_id = novaHlavni;
  const cf = {};
  for (const o of plan.osoby) {
    if (!o.pole || !mapaDeal || !mapaDeal[o.pole.klic]) continue;
    const id = ids[o.role] || 0;
    if (!id) continue;
    const st = o.pole.stav;
    if (st === 'doplni' || (volby.prepsat.has(o.role) && id !== o.pole.dnes)) { cf[mapaDeal[o.pole.klic]] = id; hotovo.pole.push(o.pole.klic); }
  }
  if (Object.keys(cf).length) patch.custom_fields = cf;
  if (Object.keys(patch).length) {
    await zavolej('/api/v2/deals/' + dealId, { metoda: 'PATCH', telo: patch });
    if (patch.person_id) hotovo.hlavni = patch.person_id;
  } else hotovo.pole.length = 0;
  /* Původní hlavní osoba zůstane účastníkem dealu: po výměně ji Pipedrive mezi účastníky
   * nemusí nechat (účastníkem byla jako hlavní) — přečíst znovu a případně přidat. */
  if (patch.person_id && r.hlavniDnes) {
    const po = pdKoUcastniciZOdpovedi(await zavolej('/api/v1/deals/' + dealId + '/participants', { dotaz: { start: 0, limit: PD_KO_UCASTNICI_MAX } }));
    if (!po.has(r.hlavniDnes)) {
      await zavolej('/api/v1/deals/' + dealId + '/participants', { metoda: 'POST', telo: { person_id: r.hlavniDnes } });
      hotovo.ucastnici.push(r.hlavniDnes);
    }
  }
  return hotovo;
}
