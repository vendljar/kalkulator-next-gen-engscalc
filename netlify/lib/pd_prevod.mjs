/* ============================================================
 * PŘEVOD HODNOT KRYCÍHO LISTU NA HODNOTY PIPEDRIVE (21. 10. 2026, #114)
 *
 * Krycí list drží všechno jako text, jak ho obchodník vidí („50 % – po
 * podpisu smlouvy", „Uplatněn limit 10 %", „2 měsíce"). Pipedrive chce
 * podle typu pole číslo, datum ISO, ID volby, pole ID voleb, nebo částku
 * s měnou. Tenhle modul je jediné místo, kde se jedno mění na druhé; zápis
 * (#115) ho jen volá. Je to čistá logika bez sítě — testuje se celý
 * (netlify/test_pd_prevod.mjs).
 *
 * Tři zásady, které platí pro každé pole:
 *   1. Prázdné se NEPOSÍLÁ. Zápis z kalkulace nikdy nemaže, co je v CRM —
 *      prázdné pole v krycím listu znamená „nevím", ne „smazat".
 *   2. Co nejde převést jednoznačně, se NEPOSÍLÁ a vrátí se důvod. Z textu
 *      se nebere „první číslo" (kryciCisloZTextu to tak dělá pro dokumenty):
 *      „NEUPLATNĚN limit 10 %" by se zapsalo jako limit 10 % — přesný opak.
 *      Hodnota se nikdy nezkracuje ani neodhaduje.
 *   3. Volba se hledá podle textu, ne podle pořadí. Pořadí voleb v Pipedrive
 *      může integrátor kdykoli změnit, ID volby se čte z definice pole.
 *
 * Výsledek převodu jednoho pole: { hodnota } (poslat), { prazdne: true }
 * (není co poslat) nebo { duvod } (nejde převést — ukázat obchodníkovi).
 * ============================================================ */

/* Zapisují se jen pole, jejichž vlastníkem je kalkulace (pd_mapa.mjs,
 * `smer: 'zapis'`). Pole, jejichž zdrojem je CRM, kalkulátor nikdy nepřepíše. */
export const PD_SMER_ZAPIS = ['zapis'];

/* Text volby pro porovnání: bez diakritiky a velikosti písmen, interpunkce
 * a pomlčky jako mezera, procento bez mezery („10 %" = „10%"). Krycí list
 * píše „nevýhradní, pro účel…", Pipedrive „Nevýhradní – pro účel…" — po
 * srovnání je to totéž. */
export function pdNorm(t) {
  return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/(\d)\s+%/g, '$1%').replace(/[^a-z0-9%]+/g, ' ').trim();
}

/* Všechna čísla v textu. Mezera mezi trojicemi je oddělovač tisíců
 * („125 000" = 125000), čárka i tečka desetinná („0,05"). */
export function pdCisla(t) {
  const s = String(t == null ? '' : t).replace(/\u00a0|\u202f/g, ' ');
  return (s.match(/\d{1,3}(?: \d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g) || [])
    .map((x) => Number(x.replace(/ /g, '').replace(',', '.')));
}

/* ID volby podle textu. Pořadí: přesná shoda → synonymum z mapy → vzor
 * synonyma (věta s proměnným číslem, `synonymaVzor` = [[RegExp, volba]]) →
 * (jen kde to mapa dovolí) shoda prvního slova. Víc kandidátů = žádný. */
export function pdVolba(text, volby, def = {}) {
  const n = pdNorm(text);
  const vs = Array.isArray(volby) ? volby : [];
  if (!n || !vs.length) return null;
  const najdi = (cil) => vs.filter((o) => pdNorm(o.label) === pdNorm(cil));
  let hit = najdi(n);
  if (!hit.length && def.synonyma && def.synonyma[n]) hit = najdi(def.synonyma[n]);
  if (!hit.length && Array.isArray(def.synonymaVzor)) {
    const vzor = def.synonymaVzor.find(([re]) => re.test(n));
    if (vzor) hit = najdi(vzor[1]);
  }
  if (!hit.length && def.podleZacatku) {
    const slovo = n.split(' ')[0];
    hit = vs.filter((o) => pdNorm(o.label).split(' ')[0] === slovo);
  }
  return hit.length === 1 ? hit[0].id : null;
}

const nabidka = (volby) => (volby || []).map((o) => '„' + o.label + '"').join(', ');

/* Právě jedno číslo, jinak důvod. Text v závorce se nepočítá — „16 týdnů
 * (vč. 4 týdnů za ATYP)" je šestnáct týdnů, ne dvě čísla. */
/* Závorky pryč LINEÁRNĚ (K8-S2, #514, audit K8 24. 10. 2026). Regulár
 * `/\([^)]*\)/g` byl u textu s mnoha „(" bez „)" kvadratický (200 000× „("
 * = 18 s CPU v jednom požadavku). Průchod dává TÝŽ výsledek jako regulár:
 * od „(" k nejbližší „)" se nahradí mezerou, „(" bez „)" za sebou zůstane. */
export function pdBezZavorek(text) {
  const t = String(text);
  let out = '', i = 0;
  while (i < t.length) {
    const z = t.indexOf('(', i);
    if (z < 0) { out += t.slice(i); break; }
    const k = t.indexOf(')', z + 1);
    if (k < 0) { out += t.slice(i); break; }
    out += t.slice(i, z) + ' ';
    i = k + 1;
  }
  return out;
}

function jedno(text, bezZavorek) {
  const t = bezZavorek ? pdBezZavorek(text) : String(text);
  const c = pdCisla(t);
  if (c.length === 1) return { hodnota: c[0] };
  return { duvod: c.length ? 'v hodnotě „' + text + '" je víc čísel' : 'v hodnotě „' + text + '" není číslo' };
}

function cislo(def, text) {
  const n = pdNorm(text);
  if (def.prevod === 'limit' && /\bneuplatn/.test(n)) return { hodnota: 0 };
  if (/^bez zalohy\b/.test(n)) return { hodnota: 0 };
  if (def.jednotka === 'mesic') {
    if (/\b(tyd|den|dni|dnu|dny)/.test(n)) return { duvod: 'platnost „' + text + '" není v měsících' };
    return jedno(text, true);
  }
  if (def.jednotka === 'tyden') {
    if (/\b(mesic|den|dni|dnu|dny)/.test(n)) return { duvod: 'termín „' + text + '" není v týdnech' };
    return jedno(text, true);
  }
  return jedno(text, false);
}

/* Datum: pole typu date dává ISO (2026-11-30); ručně psané „30. 11. 2026"
 * se převede. Neexistující den (31. 2.) se nepošle. */
function datum(text) {
  const t = String(text).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const iso = m ? [m[1], m[2], m[3]] : null;
  m = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(t);
  const cz = m ? [m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')] : null;
  const d = iso || cz;
  if (!d) return { duvod: 'datum „' + t + '" není ve tvaru 30. 11. 2026' };
  const s = d.join('-');
  const kontrola = new Date(s + 'T00:00:00Z');
  if (isNaN(kontrola) || kontrola.toISOString().slice(0, 10) !== s) return { duvod: 'datum „' + t + '" neexistuje' };
  return { hodnota: s };
}

/* Částka: Pipedrive chce { value, currency }. Procento do peněz nepatří —
 * „0,05 % z ceny díla" není částka a nic se z něj nedopočítává. */
/* K58-N2 (kolo 58, J. V. 25. 11. 2026): částka = číslo s nepovinnou měnou
 * a doplňky „bez DPH“, „za den“ / „/ den“, „,-“. Jiný text kolem čísla
 * („TEST K57 – Správní poplatky…“ → dřív 57 CZK, „cca 2 týdny“ → 2 CZK) není
 * částka — nepošle se a tabulka „dnes / nově“ řekne proč. */
const MENA_SLOVA = ['kc', 'czk', 'eur', 'bez', 'dph', 'za', 'den'];
function menaJenCastka(text) {
  const zbytek = pdNorm(text).replace(/\d+/g, ' ').split(' ').filter((w) => w && !MENA_SLOVA.includes(w));
  return zbytek.length === 0;
}
/* #777 (revize MD S2, J. V. 25. 11. 2026): „5.000 Kč“ (tečka jako oddělovač
 * tisíců) by se četlo jako 5 CZK a „-500 Kč“ jako 500 — obojí se NEPOŠLE
 * a tabulka „dnes / nově“ řekne proč. Desetinná tečka s jednou či dvěma
 * číslicemi („12.5“) zůstává. Jen řádek „nelze“ — zápis ostatních polí běží. */
const MENA_TECKA_TISICE = /\d\.\d{3}(?!\d)/;
const MENA_ZAPORNA = /^\s*(?:(?:kč|czk|eur|€)\s*)?[-\u2212\u2013]\s*\d/i;
function mena(text, spolecne) {
  if (/%/.test(text)) return { duvod: '„' + text + '" je procento, pole čeká částku' };
  if (MENA_ZAPORNA.test(String(text))) return { duvod: 'částka je záporná — do pole se nezapíše' };
  if (MENA_TECKA_TISICE.test(String(text)))
    return { duvod: 'částka má tečku jako oddělovač tisíců (např. „5.000“) — nejde poznat, jestli jde o tisíce; napište „5 000 Kč“' };
  if (!menaJenCastka(text)) return { duvod: '„' + text + '" není částka (čeká se číslo, případně s Kč / EUR / bez DPH)' };
  const j = jedno(text, false);
  if (j.duvod) return j;
  const n = pdNorm(text);
  const kod = /\beur\b|€/.test(String(text).toLowerCase()) ? 'EUR'
    : /\bkc\b|\bczk\b/.test(n) ? 'CZK' : (spolecne.mena || 'CZK');
  return { hodnota: { value: j.hodnota, currency: kod } };
}

/* Uživatel Pipedrive podle e-mailu (přesně), jinak podle jména bez titulů
 * a bez všeho za čárkou („Ing. Jan Vzorový, ČKAIT 0001234" → „jan vzorovy").
 * Seznam uživatelů dodá zápis (GET /users, oprávnění users:read). */
const TITULY = /\b(ing|arch|mgr|bc|judr|phdr|rndr|doc|prof|ph ?d|csc|mba|dis)\b/g;
function uzivatel(text, spolecne) {
  const lide = spolecne.uzivatele;
  if (!Array.isArray(lide)) return { duvod: 'seznam uživatelů Pipedrive není k dispozici' };
  const t = String(text).trim();
  /* PD bod 4 (náhled CN-432, J. V. 23. 11. 2026): krycí list nese „jméno[,
   * telefon], e-mail“ (kryciObchodnikKontakt) — celý text se s e-mailem
   * uživatele nikdy neshodoval. E-mail = první slovo se „@“; nesedí-li nebo
   * chybí, rozhodne jméno před první čárkou (bez titulů). */
  const email = (t.match(/[^\s,;<>()]+@[^\s,;<>()]+/) || [''])[0].toLowerCase();
  let hit = email ? lide.filter((u) => String(u.email || '').trim().toLowerCase() === email) : [];
  if (!hit.length) {
    const jmeno = (s) => pdNorm(String(s).split(',')[0]).replace(TITULY, ' ').replace(/\s+/g, ' ').trim();
    const j = jmeno(t);
    hit = j && !/@/.test(j) ? lide.filter((u) => jmeno(u.name || '') === j) : [];
  }
  if (hit.length === 1) return { hodnota: hit[0].id };
  return { duvod: hit.length ? '„' + t + '" odpovídá víc uživatelům Pipedrive' : '„' + t + '" mezi uživateli Pipedrive není' };
}

/* PD2 (#782, J. V. 25. 11. 2026): pole, která kalkulace doplní JEN DO
 * PRÁZDNÉHO pole dealu (`jenPrazdne` v mapě: kontakty, podpisy, zmocnitel,
 * Informováno). Vyplněné v Pipedrive se nepřepisuje — rozhoduje server
 * z dealu čteného ve výhradní sekci zápisu; rozdíl proti náhledu chytí otisk.
 * „Prázdné“ podle typu pole (revize Fable U1): null / undefined, '' a jen
 * mezery, číslo 0 (osoba, organizace, uživatel bez záznamu), prázdné pole,
 * objekt bez id / value (people, org: { value: null }, částka bez value). */
export function pdPrazdne(x) {
  if (x === null || x === undefined) return true;
  if (typeof x === 'number') return !isFinite(x) || x === 0;
  if (typeof x === 'string') return x.trim() === '' || /^0+(?:\.0+)?$/.test(x.trim());
  if (typeof x === 'boolean') return false;
  if (Array.isArray(x)) return x.every(pdPrazdne);
  if (typeof x === 'object') {
    if (x.id !== undefined) return pdPrazdne(x.id);
    if (x.value !== undefined) return pdPrazdne(x.value);
    if (x.label !== undefined) return pdPrazdne(x.label);
    return Object.keys(x).length === 0;
  }
  return false;
}
/* Dnešek v Europe/Prague jako RRRR-MM-DD (datum zápisu pro Informováno). */
export function pdDnesPraha(d = new Date()) {
  try { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague' }).format(d); }
  catch (e) { return d.toISOString().slice(0, 10); }
}
export const PD_JEN_PRAZDNE_DUVOD = 'v Pipedrive je pole vyplněné — kalkulátor doplňuje jen prázdné pole, nepřepisuje se';
export const PD_JEN_PRAZDNE_BEZ_DEALU = 'deal se nenačetl — pole se doplňuje jen do prázdného, bez dealu nic';
/* Platba 1–8 (PD2, U7e; rozhodnutí J. V. 25. 11. 2026): pole Platba u PROJ
 * platí JEN podle kalkulačky — pole, pro které nový plán platbu nemá a které
 * v Pipedrive hodnotu má, se při zápisu VYMAŽE (výjimka ze zásady „zápis
 * nikdy nemaže“). Jen když kalkulace Platby má (nový plán, sedící součet);
 * plán z doby před plánem / nesedící součet = nic se nemaže ani nepíše. */
export const PD_PLATBY_MAZAT = true;
export const PD_PLATBA_BEZ_MILNIKU = 'nový plán plateb tento milník nemá — pole v Pipedrive se vymaže (Platby platí jen podle kalkulačky)';
/* Má strana platby z nového plánu (pdnPlatby)? Jen pak se Platby píšou / mažou. */
const maPlatby = (z) => !!(z && z.platby && typeof z.platby === 'object' && !Array.isArray(z.platby));
const platbaVymazat = (def, strana, zdroj, surova) => PD_PLATBY_MAZAT && def.prevod === 'platba' && strana === 'proj'
  && maPlatby(zdroj) && !pdPrazdne(surova);
export const PD_KONTAKT_VITEZ_PREPIS_TEXT = 'organizace dealu je vítěz — kontakt se přepíše na osobu vítěze';
/* SPLÁTKY U ZAKÁZKY JEN PROJ (KL-I1 #846, J. V. 1. 12. 2026): pole s `mazatProj`
 * (První / Druhá / Třetí splátka) se u zakázky BEZ strany OCK vymažou, má-li je
 * deal vyplněné — platby PROJ nesou Platba 1–8 a Platební kalendář. Strana se
 * pozná stejně jako u zápisu (strany.ock chybí = OCK se nepočítá / je vyřazená);
 * kombinovaná zakázka beze změny (rozhoduje OCK), prázdné pole = žádný PATCH. */
export const PD_SPLATKY_PROJ_DUVOD = 'zakázka PROJ splátky nemá (platby nesou Platba 1–8 a Platební kalendář) — '
  + 'hodnotu nejspíš vyplnila automatizace při založení dealu, vymaže se';
export function pdSplatkaProjVymazat(def, strany, surova) {
  return !!(def && def.mazatProj && strany && !strany.ock && strany.proj && !pdPrazdne(surova));
}
/* Je pole dealu `def` u zápisu jen do prázdného obsazené? → důvod, nebo ''. */
export function pdJenPrazdneDuvod(def, pole, deal) {
  if (!def || !def.jenPrazdne) return '';
  if (!deal || typeof deal !== 'object') return PD_JEN_PRAZDNE_BEZ_DEALU;
  const hash = pole && pole.mapa && pole.mapa[def.klic];
  if (!hash) return '';
  const cf = (deal.custom_fields && typeof deal.custom_fields === 'object') ? deal.custom_fields : {};
  return pdPrazdne(cf[hash]) ? '' : PD_JEN_PRAZDNE_DUVOD;
}

function rucne(zdroj, id) {
  const r = zdroj && zdroj.rucne;
  return !!(r && Object.prototype.hasOwnProperty.call(r, id) && String(r[id] == null ? '' : r[id]).trim() !== '');
}

/* Převod jednoho pole. `zdroj` = jedna strana zakázky:
 *   hodnoty    platné hodnoty krycího listu (id → text, jak je ukazuje
 *              kryciHodnota / kryciProjHodnota),
 *   rucne      ruční přepisy (data.kryci.hodnoty) — kvůli `jenRucne`,
 *   atyp       true/false z kalkulace OCK (pole „ATYP"),
 *   kalendar   PROJ: seznam plateb smlouvy o dílo (planPdKalendar, #512),
 *   datumNabidky  datum odeslané nabídky RRRR-MM-DD (jen odeslání, #763),
 *   cena, mena cena řídící varianty bez DPH a měna (hodnota dealu, #512).
 * `popis` = popisy[klic] z mapy polí (typ, volby, zapisovatelnost).
 * `spolecne` = { uzivatele, mena } pro celou zakázku. */
export function pdDoPd(def, strana, zdroj, popis, spolecne = {}) {
  if (!def || !PD_SMER_ZAPIS.includes(def.smer)) return { prazdne: true };
  const kl = def.kl && def.kl[strana];
  if (!kl) return { prazdne: true };
  /* KL-I2 S1: v režimu přepisu kontaktů vítěze rozhodlo dohledání o vymazání i u prázdného KL. */
  if (def.orgVitez && def.prevod === 'dohledani') {
    const dv = spolecne.dohledano && spolecne.dohledano[def.klic];
    if (dv && dv.vymazat === true && dv.duvod) return { hodnota: null, pozn: String(dv.duvod) };
  }
  if (def.jenRucne && def.jenRucne.includes(strana) && !rucne(zdroj, kl)) return { prazdne: true };

  const ids = [].concat(kl);
  const cti = (id) => {
    if (id === '@atyp') return (zdroj && zdroj.atyp === true) ? 'Ano' : (zdroj && zdroj.atyp === false) ? 'Ne' : '';
    if (id === '@kalendar') return String((zdroj && typeof zdroj.kalendar === 'string') ? zdroj.kalendar : '').trim();
    if (id === '@datumNabidky') return String((zdroj && typeof zdroj.datumNabidky === 'string') ? zdroj.datumNabidky : '').trim();
    const mp = /^@platba([1-8])$/.exec(id);
    if (mp) { const c = zdroj && zdroj.platby && zdroj.platby[mp[1]]; return typeof c === 'number' && isFinite(c) ? String(c) : ''; }
    const h = zdroj && zdroj.hodnoty;
    return String(h && h[id] != null ? h[id] : '').trim();
  };
  const v = ids.map(cti);
  if (v.every((x) => x === '')) return { prazdne: true };
  if (!popis) return { duvod: 'pole „' + def.nazev + '" v Pipedrive chybí nebo má jiný typ' };
  if (popis.zapisovatelne === false) return { duvod: 'pole „' + def.nazev + '" je v Pipedrive jen ke čtení' };
  const volby = popis.volby || [];
  const volbou = (text) => {
    const id = pdVolba(text, volby, def);
    return id === null ? { duvod: '„' + text + '" není mezi volbami Pipedrive (' + nabidka(volby) + ')' } : { hodnota: id };
  };

  /* PD2 Platba 1–8: částka z dopočtu plánu plateb (planSodStareSymboly — tytéž
   * částky jako text Platebního kalendáře), měna strany. */
  if (def.prevod === 'platba') {
    const c = Number(v[0]);
    /* Revize Fable N1: 0 Kč = milník bez platby — jako chybějící milník (U7e: vymaže se). */
    if (c === 0) return { prazdne: true };
    if (!isFinite(c) || c < 0) return { duvod: 'platba plánu není kladná částka' };
    return { hodnota: { value: Math.round(c * 100) / 100, currency: String((zdroj && zdroj.mena) || spolecne.mena || 'CZK').toUpperCase() } };
  }
  /* PD2 Informováno BO / Tech (J. V. 25. 11. 2026): krycí list drží, KDO byl
   * informován; pole Pipedrive je datum → datum zápisu (Praha, `spolecne.dnes`). */
  if (def.prevod === 'informovano') {
    const d = String(spolecne.dnes || '');
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? { hodnota: d } : { duvod: 'datum zápisu není k dispozici' };
  }
  /* PD2 osoba / organizace: ID dohledá server v Pipedrive (lib/pd_dohledani.mjs)
   * a předá v `spolecne.dohledano[klic]` = { id, text } | { duvod } | { neovereno }.
   * Bez dohledání (suchý běh, náhled bez napojení) = „dohledá zápis“. Důvod
   * nikdy neopakuje hledaný e-mail ani jméno (U4). */
  if (def.prevod === 'dohledani') {
    const d = spolecne.dohledano && spolecne.dohledano[def.klic];
    if (d && Number.isInteger(d.id) && d.id > 0) return { hodnota: d.id };
    /* KL-I2 (#847): „vymazat“ (osoba vítěze nenalezena) vyřídil už začátek funkce (režim orgVitez). */
    if (d && d.duvod) return { duvod: String(d.duvod) };
    return { duvod: 'osobu / organizaci dohledá v Pipedrive až zápis', neovereno: true };
  }
  if (def.prevod === 'zadrzne') {
    const [ano, proc] = v;
    const n = pdNorm(ano);
    if (n === 'ne') return volbou('Ne');
    if (n !== 'ano') return { duvod: 'zádržné „' + ano + '" není Ano ani Ne' };
    if (!proc) return { duvod: 'zádržné je „Ano", ale bez procenta' };
    const j = jedno(proc, false);
    return j.duvod ? j : volbou(String(j.hodnota).replace('.', ',') + ' %');
  }
  if (def.prevod === 'dph') {
    const [sazba, rezim] = v;
    if (/\bprenesen|\breverse charge\b/.test(pdNorm(rezim))) {
      const nula = volby.filter((o) => /^0%/.test(pdNorm(o.label)));
      return nula.length === 1 ? { hodnota: nula[0].id } : { duvod: 'Pipedrive nemá volbu 0 % pro přenesenou daňovou povinnost' };
    }
    if (!sazba) return { prazdne: true };
    const j = jedno(sazba, false);
    return j.duvod ? j : volbou(j.hodnota + ' %');
  }
  if (def.prevod === 'dokumentace') {
    const [dsp, prov] = v.map(pdNorm);
    const vyber = [];
    for (const [ano, nazev] of [[dsp, 'DSP'], [prov, 'Prováděcí dokumentace']]) {
      if (ano === 'ano') {
        const id = pdVolba(nazev, volby);
        if (id === null) return { duvod: 'Pipedrive nemá volbu „' + nazev + '"' };
        vyber.push(id);
      } else if (ano && ano !== 'ne') return { duvod: '„' + ano + '" není Ano ani Ne' };
    }
    /* Obojí „Ne" je vědomá odpověď, ne prázdno: vícevýběr se v API v2
     * vyprazdňuje hodnotou null (prázdné pole [] Pipedrive nepřijme). */
    return { hodnota: vyber.length ? vyber : null };
  }

  const text = v[0];
  switch (def.druh) {
    case 'text':
      if (popis.typ === 'varchar' && text.length > 255)
        return { duvod: 'text má ' + text.length + ' znaků, pole „' + def.nazev + '" jich pojme 255' };
      return { hodnota: text };
    case 'cislo':
    case 'procento': return cislo(def, text);
    case 'datum': return datum(text);
    case 'volba': return volbou(text);
    case 'mena': return mena(text, spolecne);
    case 'uzivatel': return uzivatel(text, spolecne);
    default: return { duvod: 'údaj typu „' + def.druh + '" kalkulátor do Pipedrive nezapisuje' };
  }
}

/* HODNOTA DEALU (#512, rozhodnutí J. V. 23. 10. 2026). Nativní pole dealu
 * `value` + `currency`, ne vlastní pole: cena řídící varianty BEZ DPH
 * v měně zakázky, u kombinované zakázky součet OCK a PROJ. Cena je vždy
 * výsledek kalkulace (`zdroj.cena`), nikdy převzaté ani odhadnuté číslo:
 * chybí-li u kterékoli strany, nebo mají strany různou měnu, hodnota se
 * NEPOŠLE vůbec — poloviční součet by v CRM vypadal jako celá zakázka.
 * `stara` = { value, currency } dealu před zápisem (pro „stará → nová"). */
export function pdKcText(h) {
  if (!h || typeof h.value !== 'number' || !isFinite(h.value)) return '(prázdná)';
  const [cele, des] = Math.abs(h.value).toFixed(2).split('.');
  const t = cele.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (des === '00' ? '' : ',' + des);
  return (h.value < 0 ? '−' : '') + t + ' ' + (h.currency || '');
}
export function pdHodnotaDealu(strany, stara) {
  const casti = ['ock', 'proj'].filter((k) => strany && strany[k]);
  if (!casti.length) return { prazdne: true };
  let soucet = 0, mena = null;
  for (const k of casti) {
    const c = strany[k].cena;
    if (typeof c !== 'number' || !isFinite(c) || c <= 0)
      return { duvod: 'cena ' + k.toUpperCase() + ' bez DPH z kalkulace chybí — hodnota dealu se nezapíše' };
    const m = String(strany[k].mena || 'CZK').toUpperCase();
    if (mena && m !== mena) return { duvod: 'OCK a PROJ mají různou měnu (' + mena + ' / ' + m + ') — hodnota dealu se nezapíše' };
    mena = m; soucet += c;
  }
  const nova = { value: Math.round(soucet * 100) / 100, currency: mena };
  const s = (stara && typeof stara.value === 'number') ? { value: stara.value, currency: stara.currency || '' } : null;
  return { hodnota: nova, stara: s,
    zmena: !s || s.value !== nova.value || s.currency !== nova.currency,
    text: pdKcText(s) + ' → ' + pdKcText(nova) };
}

/* Celý zápis jedné zakázky do `custom_fields` dealu — jeden PATCH (5 tokenů)
 * bez ohledu na počet polí. `strany` = { ock?: zdroj, proj?: zdroj },
 * `pole` = mapa z pdPoleMapa() ({ mapa, popisy }). Hodnota dealu jde do
 * `deal` (value + currency vedle custom_fields v témže PATCH) a do
 * `potvrzeni` jako „stará → nová"; `spolecne.deal` = deal před zápisem.
 *
 * Kombinovaná zakázka: u polí, která mají OCK i PROJ, rozhoduje OCK
 * (realizace je smluvně nosná část). PROJ se použije, jen když OCK pro to
 * pole nic nemá. Když hodnotu OCK převést nejde, PROJ ji NENAHRADÍ —
 * do CRM by tiše odešla hodnota druhé smlouvy. */
export function pdZapisDealu(definice, strany, pole, spolecne = {}) {
  const custom_fields = {}, duvody = [], zapsano = [];
  const mapa = (pole && pole.mapa) || {}, popisy = (pole && pole.popisy) || {};
  for (const def of definice || []) {
    if (!PD_SMER_ZAPIS.includes(def.smer)) continue;
    /* KL-I1: splátky u zakázky jen PROJ → vymazat (null), jen když je deal má. */
    if (def.mazatProj && mapa[def.klic] && pdSplatkaProjVymazat(def, strany, ((spolecne.deal && spolecne.deal.custom_fields) || {})[mapa[def.klic]])) {
      custom_fields[mapa[def.klic]] = null; zapsano.push(def.klic); continue;
    }
    for (const strana of ['ock', 'proj']) {
      if (!strany || !strany[strana]) continue;
      const r = pdDoPd(def, strana, strany[strana], mapa[def.klic] ? popisy[def.klic] : null, spolecne);
      if (r.prazdne) {
        /* U7e: Platba bez milníku v plánu, v dealu hodnota → vymazat (null). */
        const cfD = (spolecne.deal && spolecne.deal.custom_fields) || {};
        if (mapa[def.klic] && platbaVymazat(def, strana, strany[strana], cfD[mapa[def.klic]])) {
          custom_fields[mapa[def.klic]] = null; zapsano.push(def.klic);
        }
        continue;
      }
      /* PD2: jen do prázdného pole — obsazené (nebo deal neznámý) se neposílá. */
      const obsazeno = pdJenPrazdneDuvod(def, pole, spolecne.deal);
      if (obsazeno) break;
      if (r.duvod) duvody.push({ klic: def.klic, nazev: def.nazev, strana, duvod: r.duvod });
      else { custom_fields[mapa[def.klic]] = r.hodnota; zapsano.push(def.klic); }
      break;
    }
  }
  const deal = {}, potvrzeni = [];
  const hd = pdHodnotaDealu(strany, spolecne.deal);
  if (hd.duvod) duvody.push({ klic: 'hodnotaDealu', nazev: 'Hodnota dealu', strana: '', duvod: hd.duvod });
  else if (hd.hodnota) {
    Object.assign(deal, hd.hodnota);
    potvrzeni.push({ klic: 'hodnotaDealu', nazev: 'Hodnota dealu', text: hd.text, zmena: hd.zmena });
  }
  return { custom_fields, deal, duvody, zapsano, potvrzeni };
}

/* ============================================================
 * SUCHÝ BĚH ZÁPISU (#536, 27. 10. 2026)
 *
 * „Co by se zapsalo do Pipedrive" — tabulka pole v Pipedrive → hodnota →
 * zdroj v kalkulaci, s upozorněním na nedopsaná pole, hodnoty, které nejde
 * převést, a kolize. NIC SE NEODESÍLÁ. Rozhoduje TÁŽ logika jako zápis
 * (pdDoPd po stranách, OCK má přednost, PROJ nenahrazuje nepřevoditelnou
 * hodnotu OCK) — test hlídá, že řádky „zapíše" jsou přesně custom_fields
 * z pdZapisDealu. Náhled tak nemůže slibovat něco jiného, než pak odejde.
 *
 * Stav řádku:
 *   zapise      hodnota se převedla a odešla by,
 *   nelze       hodnota je vyplněná, ale převést ji nejde (důvod),
 *   chybiPole   pole v Pipedrive chybí / má jiný typ — nic by se nezapsalo,
 *   neovereno   uživatel Pipedrive se dohledá až při zápisu (bez seznamu
 *               uživatelů, tedy bez napojení),
 *   prazdne     v kalkulaci nevyplněno — do CRM nic (zápis nikdy nemaže).
 * Kolize (seznam vět u řádku):
 *   · OCK a PROJ mají pro totéž pole různé hodnoty — zapíše se OCK,
 *   · v CRM je dnes jiná hodnota — zápis ji přepíše (jen když je deal znám).
 * `zdroje` = { ock: { id → popis pole v kalkulaci }, proj: {…} } — popisky
 * posílá klient (zná krycí list), server je jen opisuje.
 * ============================================================ */
export const PD_NANECISTO_STAVY = ['zapise', 'nelze', 'chybiPole', 'neovereno', 'prazdne', 'ponechano'];

/* Hodnota pole Pipedrive jako text pro člověka: volba podle ID → text,
 * částka → „12 300 CZK", uživatel → jméno. Rozumí hodnotě k zápisu
 * (ID, pole ID, { value, currency }) i hodnotě z dealu v API v2. */
export function pdZobraz(hodnota, popis, spolecne = {}) {
  if (hodnota === null || hodnota === undefined || hodnota === '') return '';
  const volby = (popis && popis.volby) || [];
  const typ = popis && popis.typ;
  if (Array.isArray(hodnota)) return hodnota.map((h) => pdZobraz(h, popis, spolecne)).filter(Boolean).join(', ');
  if (typeof hodnota === 'object') {
    if (hodnota.label !== undefined) return String(hodnota.label);
    if (typeof hodnota.value === 'number' && hodnota.currency !== undefined) return pdKcText(hodnota);
    if (hodnota.name !== undefined) return String(hodnota.name);
    if (hodnota.value !== undefined) return pdZobraz(hodnota.value, popis, spolecne);
    if (hodnota.id !== undefined) return pdZobraz(hodnota.id, popis, spolecne);
    return '';
  }
  if ((typ === 'enum' || typ === 'set') && volby.length) {
    const o = volby.find((x) => String(x.id) === String(hodnota));
    if (o) return String(o.label);
  }
  if (typ === 'user' && Array.isArray(spolecne.uzivatele)) {
    const u = spolecne.uzivatele.find((x) => String(x.id) === String(hodnota));
    if (u) return String(u.name || u.email || hodnota);
  }
  return String(hodnota);
}

/* Hodnota osoby / organizace v dealu pro sloupec „dnes v Pipedrive“: API v2
 * vrací u vlastního pole typu people / org číslo, u v1 objekt { name, value }.
 * Bez jména se ukáže „vyplněno (záznam N)“ — jméno se kvůli tomu nedohledává. */
function pdZobrazDohledane(surova, popis, spolecne) {
  const t = popis && popis.typ;
  if (t !== 'people' && t !== 'org') return pdZobraz(surova, popis, spolecne);
  if (surova && typeof surova === 'object' && surova.name) return String(surova.name);
  const id = surova && typeof surova === 'object' ? (surova.value !== undefined ? surova.value : surova.id) : surova;
  return 'vyplněno (záznam ' + String(id) + ')';
}

function pdZdrojText(def, strana, zdroj, zdroje) {
  const popisky = (zdroje && zdroje[strana]) || {};
  return [].concat(def.kl[strana]).map((id) => {
    const p = popisky[id] || (id === '@atyp' ? 'Kalkulace OCK › ATYP'
      : id === '@kalendar' ? 'Plán plateb PROJ › platební kalendář smlouvy'
      : id === '@datumNabidky' ? 'Odeslaná nabídka › datum nabídky'
      : /^@platba[1-8]$/.test(id) ? 'Plán plateb PROJ › platba „' + def.nazev.replace(/^Platba \d – /, '') + '“' : id);
    return strana.toUpperCase() + ': ' + p;
  }).join(' + ');
}

function pdHodnotaText(def, strana, zdroj) {
  return [].concat(def.kl[strana]).map((id) => {
    if (id === '@atyp') return (zdroj && zdroj.atyp === true) ? 'Ano' : (zdroj && zdroj.atyp === false) ? 'Ne' : '';
    if (id === '@kalendar') return String((zdroj && zdroj.kalendar) || '').trim();
    if (id === '@datumNabidky') return String((zdroj && zdroj.datumNabidky) || '').trim();
    const mp = /^@platba([1-8])$/.exec(id);
    if (mp) { const c = zdroj && zdroj.platby && zdroj.platby[mp[1]]; return typeof c === 'number' && isFinite(c) ? pdKcText({ value: c, currency: (zdroj && zdroj.mena) || 'CZK' }) : ''; }
    const h = zdroj && zdroj.hodnoty;
    return String(h && h[id] != null ? h[id] : '').trim();
  }).filter(Boolean).join(' / ');
}

export function pdNanecisto(definice, strany, pole, spolecne = {}, zdroje = {}) {
  const mapa = (pole && pole.mapa) || {}, popisy = (pole && pole.popisy) || {};
  const cf = (spolecne.deal && spolecne.deal.custom_fields) || null;
  const s = strany || {};
  const pritomne = ['ock', 'proj'].filter((k) => s[k]);
  const radky = [];
  for (const def of definice || []) {
    if (!PD_SMER_ZAPIS.includes(def.smer) || !def.kl) continue;
    /* KL-I1: splátky u zakázky jen PROJ — řádek „(vymaže se)“ (jen s hodnotou v dealu). */
    if (def.mazatProj && mapa[def.klic] && cf && pdSplatkaProjVymazat(def, s, cf[mapa[def.klic]])) {
      const popis = popisy[def.klic];
      radky.push({ klic: def.klic, nazev: def.nazev, typ: popis ? popis.typ : (def.typ || []).join(' / '), strana: 'proj',
        zdroj: 'PROJ: splátky nemá (Plán plateb PROJ)', hodnotaKalkulace: '', hodnota: null, hodnotaText: '(vymaže se)',
        stav: 'zapise', duvod: PD_SPLATKY_PROJ_DUVOD, kolize: [], vCrm: pdZobraz(cf[mapa[def.klic]], popis, spolecne) });
      continue;
    }
    const tykaSe = pritomne.filter((k) => def.kl[k]);
    if (!tykaSe.length) continue;
    const popis = mapa[def.klic] ? popisy[def.klic] : null;
    const r = { klic: def.klic, nazev: def.nazev, typ: popis ? popis.typ : (def.typ || []).join(' / '),
      strana: '', zdroj: pdZdrojText(def, tykaSe[0], s[tykaSe[0]], zdroje), hodnotaKalkulace: '',
      hodnota: null, hodnotaText: '', stav: 'prazdne', duvod: '', kolize: [], vCrm: '' };
    const texty = {};
    let vybrano = null;
    for (const strana of tykaSe) {
      texty[strana] = pdHodnotaText(def, strana, s[strana]);
      if (vybrano) continue;
      const v = pdDoPd(def, strana, s[strana], popis, spolecne);
      if (v.prazdne) continue;
      vybrano = { strana, v };
    }
    if (vybrano) {
      r.strana = vybrano.strana;
      r.zdroj = pdZdrojText(def, vybrano.strana, s[vybrano.strana], zdroje);
      r.hodnotaKalkulace = texty[vybrano.strana];
      if (vybrano.v.duvod) {
        r.duvod = vybrano.v.duvod;
        r.stav = !popis ? 'chybiPole'
          : (def.druh === 'uzivatel' && !Array.isArray(spolecne.uzivatele)) ? 'neovereno' : 'nelze';
      } else {
        r.stav = 'zapise';
        r.hodnota = vybrano.v.hodnota;
        const dohl = def.prevod === 'dohledani' && spolecne.dohledano && spolecne.dohledano[def.klic];
        r.hodnotaText = vybrano.v.hodnota === null ? (vybrano.v.pozn ? '(vymaže se)' : '(vyprázdnit výběr)')
          : (dohl && dohl.text) ? String(dohl.text) : pdZobraz(vybrano.v.hodnota, popis, spolecne);
        if (vybrano.v.pozn) r.duvod = vybrano.v.pozn;
        else if (def.orgVitez && def.prevod === 'dohledani') r.duvod = PD_KONTAKT_VITEZ_PREPIS_TEXT;
      }
      if (def.prevod === 'dohledani' && vybrano.v.neovereno && popis) r.stav = 'neovereno';
    } else if (!mapa[def.klic]) {
      r.duvod = 'pole „' + def.nazev + '" v Pipedrive chybí nebo má jiný typ';
    }
    /* Kolize OCK × PROJ: obě strany vyplněné a jiné. Obě strany přijdou jen
     * u zakázky bez čísla OPR / OVP (#895) — ta se nezapisuje vůbec. */
    if (texty.ock && texty.proj && pdNorm(texty.ock) !== pdNorm(texty.proj))
      r.kolize.push('OCK „' + texty.ock + '" × PROJ „' + texty.proj + '" — ' + PD_BEZ_CISLA_KOLIZE);
    /* Kolize s CRM: v dealu je dnes něco jiného, zápis by to přepsal. */
    if (cf && mapa[def.klic]) {
      const surova = cf[mapa[def.klic]];
      r.vCrm = def.jenPrazdne && !pdPrazdne(surova) ? pdZobrazDohledane(surova, popis, spolecne) : pdZobraz(surova, popis, spolecne);
      /* PD2 Platba 1–8 (U7e): milník v novém plánu není, v dealu hodnota je — nemaže se. */
      if (def.prevod === 'platba' && r.stav === 'prazdne' && !pdPrazdne(surova) && s.proj && maPlatby(s.proj)) {
        if (PD_PLATBY_MAZAT) { r.stav = 'zapise'; r.strana = 'proj'; r.hodnota = null; r.hodnotaText = '(vymaže se)'; r.duvod = PD_PLATBA_BEZ_MILNIKU; }
        else { r.stav = 'ponechano'; r.duvod = PD_PLATBA_BEZ_MILNIKU; }
      }
      if (r.stav === 'zapise' && !def.jenPrazdne && r.vCrm && pdNorm(r.vCrm) !== pdNorm(r.hodnotaText))
        r.kolize.push('v Pipedrive je dnes „' + r.vCrm + '" — zápis ji ' + (r.hodnota === null && def.prevod === 'platba' ? 'vymaže' : 'přepíše'));
    }
    /* PD2: jen do prázdného pole (U1) — vyplněné v dealu zůstává, bez dealu nic. */
    if (def.jenPrazdne && r.stav !== 'prazdne' && r.stav !== 'chybiPole') {
      const obsazeno = pdJenPrazdneDuvod(def, pole, spolecne.deal);
      if (obsazeno) { r.stav = 'ponechano'; r.duvod = obsazeno; r.hodnota = null; r.hodnotaText = ''; }
    }
    radky.push(r);
  }
  /* Hodnota dealu (nativní pole value + currency, #512). */
  const hd = pdHodnotaDealu(s, spolecne.deal ? { value: spolecne.deal.value, currency: spolecne.deal.currency } : null);
  if (!hd.prazdne) {
    const r = { klic: 'hodnotaDealu', nazev: 'Hodnota dealu', typ: 'monetary', strana: pritomne.join('+'),
      zdroj: pritomne.map((k) => k.toUpperCase() + ': cena řídící varianty bez DPH').join(' + '),
      hodnotaKalkulace: '', hodnota: null, hodnotaText: '', stav: 'zapise', duvod: '', kolize: [], vCrm: '' };
    if (hd.duvod) { r.stav = 'nelze'; r.duvod = hd.duvod; }
    else {
      r.hodnota = hd.hodnota; r.hodnotaText = pdKcText(hd.hodnota); r.hodnotaKalkulace = r.hodnotaText;
      if (hd.stara) { r.vCrm = pdKcText(hd.stara); if (hd.zmena) r.kolize.push('v Pipedrive je dnes „' + r.vCrm + '" — zápis ji přepíše'); }
    }
    radky.push(r);
  }
  /* PD2 Platba 1–8 (U7d): platby plánu, které žádnému poli Platba 1–8
   * neodpovídají (studie, památkáři, podání na úřad, kolaudace, geodet,
   * vlastní milník) — zůstanou jen v textu Platebního kalendáře SoD PROJ. */
  const mimo = s.proj && Array.isArray(s.proj.platbyMimo) ? s.proj.platbyMimo : [];
  if (mimo.length && (definice || []).some((d) => d && d.prevod === 'platba')) {
    const t = mimo.length + (mimo.length === 1 ? ' platba' : mimo.length < 5 ? ' platby' : ' plateb') + ' ('
      + mimo.map((x) => String(x.text || 'milník') + ' ' + pdKcText({ value: x.castka, currency: s.proj.mena || 'CZK' })).join('; ') + ')';
    radky.push({ klic: 'platbyMimo', nazev: 'Mimo pole Platba 1–8', typ: 'info', strana: 'proj',
      zdroj: 'PROJ: Plán plateb PROJ › platby bez pole Platba 1–8', hodnotaKalkulace: t, hodnota: null, hodnotaText: '',
      stav: 'ponechano', duvod: 'žádné pole Platba 1–8 jim neodpovídá — jsou jen v textu „Platební kalendář SoD PROJ“', kolize: [], vCrm: '' });
  }
  /* VÍC ŠACHET (VS-E5 #595, R6): seznam šachet do POZNÁMKY dealu. J. V.
   * 11. 11. 2026: jde jako poznámka (Note) u dealu, ne jako pole — píše ji
   * uložení zakázky (lib/pd_poznamka.mjs, jen se zapnutým vypínačem víc
   * šachet), NE zápis dealu: patch pdZapisDealu se nemění. Jedna šachta =
   * žádný řádek. */
  const vsZ = s.ock && typeof s.ock.sachty === 'string' ? s.ock.sachty.trim() : '';
  if (vsZ) radky.push({ klic: 'poznamkaSachty', nazev: 'Poznámka dealu — šachty v nabídce', typ: 'poznámka', strana: 'ock',
    zdroj: 'OCK: Kalkulace OCK › šachty varianty (název, ks)', hodnotaKalkulace: vsZ, hodnota: vsZ, hodnotaText: vsZ,
    stav: 'zapise', duvod: 'poznámka u dealu (jedna na deal a zakázku) — zapíše ji uložení zakázky se zapnutým víc šachet; zápis dealu ji neposílá',
    kolize: [], vCrm: '' });
  /* VÍC ZÁKAZNÍKŮ (VZ-E5 #604, bod 5): seznam dalších zákazníků do POZNÁMKY
   * dealu — TÝŽ text, jaký zapíše uložení zakázky se zapnutým víc zákazníků
   * (lib/pd_poznamka.mjs pdPoznamkaZakText; prohlížeč ho skládá týmž kódem
   * src/vz_poznamka.js a posílá jako `spolecne.poznamkaZakaznici`). Není to
   * pole dealu: pdZapisDealu ho nečte, patch se nemění. Prázdný = žádný řádek. */
  const vzZ = typeof spolecne.poznamkaZakaznici === 'string' ? spolecne.poznamkaZakaznici.trim() : '';
  if (vzZ) radky.push({ klic: 'poznamkaZakaznici', nazev: 'Poznámka dealu — další zákazníci', typ: 'poznámka', strana: '',
    zdroj: 'Zakázka › další zákazníci (název, odeslaná nabídka)', hodnotaKalkulace: vzZ, hodnota: vzZ, hodnotaText: vzZ,
    stav: 'zapise', duvod: 'poznámka u dealu (jedna na deal a zakázku) — zapíše ji uložení zakázky se zapnutým víc zákazníků; zápis dealu ji neposílá',
    kolize: [], vCrm: '' });
  const souhrn = { celkem: radky.length, kolize: radky.filter((r) => r.kolize.length).length };
  for (const st of PD_NANECISTO_STAVY) souhrn[st] = radky.filter((r) => r.stav === st).length;
  return { radky, souhrn };
}

/* ============================================================
 * ZAMÝŠLENÝ ZÁPIS PRODÁNO — FÁZE DEALU, NE STAV (#545, 2. 11. 2026)
 *
 * Tlačítko „Prodáno" na konci krycího listu (C4 #540) zamkne krycí list
 * a připraví zápis = data z krycího listu + přesun dealu do FÁZE
 * „Vyhrané k podpisu SoD". Do 2. 11. 2026 (#536/#540) přepínalo STAV dealu
 * na won — pokyn J. V. 2. 11. 2026: stav „Vyhrané" spouští v Pipedrive další
 * obchodně administrativní proces, který má čekat až na doručení podepsané
 * SoD. Prodáno proto `status` NIKDY neposílá (deal zůstává otevřený), mění
 * jen `stage_id`; stav přepne až člověk v Pipedrive po podpisu SoD.
 *
 * Kterou fázi: výchozí je fáze s NÁZVEM „Vyhrané k podpisu SoD" v pipeline
 * dealu (porovnání bez diakritiky a velikosti písmen). Proměnná prostředí
 * PIPEDRIVE_FAZE_PRODANO ji přenastaví — číslo = id fáze, text = jiný název
 * (pdFazeKonfigurace). ID se natvrdo nepíše: v účtu je dnes 26 v pipeline
 * „Obchod", ale fáze se dá přejmenovat či přesunout. Když se fáze nenajde
 * (deal v jiné pipeline, přejmenovaná fáze, id z jiné pipeline) nebo deal
 * není otevřený, zápis se NEPROVEDE vůbec (patch = null) a řádek „Fáze
 * dealu" řekne proč — data krycího listu bez přesunu fáze by v CRM vypadala
 * jako neprodaná zakázka.
 *
 *   pdZamyslenyZapis(definice, strany, pole, spolecne, { faze: 'prodano', fazeSeznam, fazeKonfigurace, dealNenacten })
 *     → { patch: { custom_fields, value?, currency?, stage_id } | null, radky, souhrn, duvody, zastaveno }
 * `fazeSeznam` = fáze z Pipedrive ([{ id, name, pipeline_id }], GET
 * /api/v2/stages); bez něj (napojení není nastavené) se fáze neověří
 * a zápis se nepřipraví. Nic neodesílá.
 * ============================================================ */
export const PD_FAZE_PRODANO_NAZEV = 'Vyhrané k podpisu SoD';
export const PD_FAZE_PROMENNA = 'PIPEDRIVE_FAZE_PRODANO';
export const PD_FAZE_UCELY = { prodano: 'Prodáno' };
export const PD_STAVY_DEALU = { open: 'Otevřeno', won: 'Vyhráno', lost: 'Prohráno', deleted: 'Smazáno' };

/* Cílová fáze z proměnné prostředí: číslo → id fáze, jiný text → název. */
export function pdFazeKonfigurace(env = process.env) {
  const t = String((env || {})[PD_FAZE_PROMENNA] || '').trim();
  if (/^[0-9]{1,10}$/.test(t) && +t > 0) return { id: +t, nazev: '' };
  return { id: null, nazev: t.slice(0, 120) || PD_FAZE_PRODANO_NAZEV };
}

const fazeText = (f) => (f ? String(f.name || '') + ' (' + f.id + ')' : '');

/* Najde cílovou fázi → { faze } nebo { duvod }. Pipeline určuje deal;
 * bez dealu musí být fáze toho názvu v účtu jediná. */
export function pdFazeNajdi(fazeSeznam, deal, konf = {}) {
  const seznam = (Array.isArray(fazeSeznam) ? fazeSeznam : [])
    .filter((f) => f && Number.isFinite(+f.id) && +f.id > 0)
    .map((f) => ({ id: +f.id, name: String(f.name || ''), pipeline_id: f.pipeline_id == null ? null : +f.pipeline_id }));
  const pipeline = deal && deal.pipeline_id != null && deal.pipeline_id !== '' ? +deal.pipeline_id : null;
  if (konf.id) {
    const f = seznam.find((x) => x.id === +konf.id);
    if (!f) return { duvod: 'fáze nenalezena: fáze id ' + konf.id + ' (' + (konf.promenna || PD_FAZE_PROMENNA) + ') v Pipedrive není' };
    if (pipeline !== null && f.pipeline_id !== pipeline)
      return { duvod: 'fáze nenalezena: fáze „' + f.name + '" (' + f.id + ') patří do jiné pipeline než deal' };
    return { faze: f };
  }
  const nazev = konf.nazev || PD_FAZE_PRODANO_NAZEV;
  const shoda = seznam.filter((x) => pdNorm(x.name) === pdNorm(nazev));
  if (pipeline !== null) {
    const f = shoda.find((x) => x.pipeline_id === pipeline);
    return f ? { faze: f } : { duvod: 'fáze nenalezena: pipeline dealu nemá fázi „' + nazev + '"' };
  }
  if (shoda.length === 1) return { faze: shoda[0] };
  if (!shoda.length) return { duvod: 'fáze nenalezena: Pipedrive nemá fázi „' + nazev + '"' };
  return { duvod: 'fáze nenalezena: fázi „' + nazev + '" má víc pipeline a zakázka nemá deal, podle kterého by se vybrala' };
}

/* ZAKÁZKA BEZ ČÍSLA OPR / OVP (#895, J. V. 9. 12. 2026): deal patří vždy jen
 * k jedné řadě (OPR = realizace OCK, OVP = projekce PROJ; #850). Stranu určuje
 * číslo zakázky (zakazkaVedouciStrana), podklad pak nese JEN tu stranu. Obě
 * strany = zakázka bez čísla — nejde určit, do kterého dealu patří, proto se
 * nezapíše nic (náhled ukáže hodnoty obou stran jen pro informaci). */
export const PD_BEZ_CISLA_TEXT = 'zakázka nemá číslo OPR (realizace) ani OVP (projekce), proto se do Pipedrive nezapíše nic. '
  + 'Deal patří vždy jen k jedné řadě: zakázku nejdřív navažte na deal nebo jí doplňte číslo.';
export const PD_BEZ_CISLA_RADEK = 'nezapíše se — zakázka nemá číslo OPR ani OVP';
export const PD_BEZ_CISLA_KOLIZE = 'bez čísla OPR / OVP nejde určit, která platí';
export function pdBezCisla(strany) { return !!(strany && strany.ock && strany.proj); }

export function pdZamyslenyZapis(definice, strany, pole, spolecne = {}, volby = {}, zdroje = {}) {
  const z = pdZapisDealu(definice, strany, pole, spolecne);
  const n = pdNanecisto(definice, strany, pole, spolecne, zdroje);
  let patch = Object.assign({ custom_fields: z.custom_fields }, z.deal);
  let zastaveno = '';
  const ucel = volby && volby.faze;
  if (ucel !== undefined && ucel !== null && ucel !== '') {
    if (!Object.prototype.hasOwnProperty.call(PD_FAZE_UCELY, ucel))
      throw new Error('Neznámý přesun fáze dealu: ' + ucel);
    const konf = volby.fazeKonfigurace || pdFazeKonfigurace({});
    const cil = konf.id ? 'fáze id ' + konf.id : (konf.nazev || PD_FAZE_PRODANO_NAZEV);
    const deal = spolecne.deal || null;
    const dnes = deal ? String(deal.status || '') : '';
    const seznam = Array.isArray(volby.fazeSeznam) ? volby.fazeSeznam : null;
    const aktualni = deal && seznam ? seznam.find((f) => f && +f.id === +deal.stage_id) : null;
    const r = { klic: 'fazeDealu', nazev: 'Fáze dealu', typ: 'stage', strana: '',
      zdroj: volby.zdroj || 'Krycí list › Prodáno', hodnotaKalkulace: cil,
      hodnota: null, hodnotaText: '', stav: 'zapise', duvod: '', kolize: [],
      vCrm: deal ? (aktualni ? fazeText(aktualni) : (deal.stage_id ? 'fáze ' + deal.stage_id : '')) : '' };
    if (dnes && dnes !== 'open') {
      r.stav = 'nelze';
      r.duvod = 'nelze, deal je ' + (dnes === 'won' ? 'už vyhraný' : dnes === 'lost' ? 'ztracený (prohraný)'
        : dnes === 'deleted' ? 'smazaný' : 've stavu ' + dnes) + ' — Prodáno přesouvá jen otevřený deal';
    } else if (!deal && volby.dealNenacten) {
      r.stav = 'nelze';
      r.duvod = 'nelze, deal ' + volby.dealNenacten + ' se z Pipedrive nenačetl (smazaný nebo neznámý)';
    } else if (!seznam) {
      r.stav = 'neovereno';
      r.hodnotaText = cil;
      r.duvod = 'fáze se ověří až s napojením na Pipedrive — bez ověřené fáze se nezapíše nic';
    } else {
      const f = pdFazeNajdi(seznam, deal, konf);
      if (f.duvod) { r.stav = 'nelze'; r.duvod = f.duvod; }
      else {
        r.hodnota = f.faze.id; r.hodnotaText = fazeText(f.faze);
        if (aktualni && aktualni.id === f.faze.id) r.kolize.push('deal už v této fázi je');
      }
    }
    if (r.stav === 'zapise') patch.stage_id = r.hodnota;
    else { zastaveno = 'Fáze dealu: ' + r.duvod; patch = null; }
    n.radky.push(r);
    n.souhrn.celkem++; n.souhrn[r.stav]++;
    if (r.kolize.length) n.souhrn.kolize++;
  }
  /* #895 (J. V. 9. 12. 2026): bez čísla OPR / OVP nezapisovat nic. */
  if (pdBezCisla(strany)) {
    for (const r of n.radky) {
      if (r.stav !== 'zapise') continue;
      n.souhrn.zapise--; n.souhrn.nelze++;
      r.stav = 'nelze'; r.hodnota = null; r.hodnotaText = '';
      r.duvod = PD_BEZ_CISLA_RADEK;
    }
    patch = null; zastaveno = PD_BEZ_CISLA_TEXT;
  }
  return { patch, radky: n.radky, souhrn: n.souhrn, duvody: z.duvody, zastaveno };
}
