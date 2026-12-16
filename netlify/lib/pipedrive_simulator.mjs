/* ============================================================
 * SIMULÁTOR API PIPEDRIVE (#536, 27. 10. 2026)
 *
 * Proč: napojení na Pipedrive (#16, #113, #115) čeká na token a odpovědi
 * integrátora. Aby se dal výběr zakázky z CRM (#113) i zápis (#115) vyvíjet
 * a zkoušet bez tokenu a bez rizika, že se něco dostane do skutečného CRM,
 * stojí tady náhradní Pipedrive: odpovídá na tytéž adresy API v2 (a v1
 * u uživatelů) ve stejném tvaru, se SMYŠLENÝMI dealy, organizacemi,
 * osobami a uživateli, se stránkováním přes kurzor a s chybami, které na
 * živém účtu nejdou vyrobit na povel (401, 404, 429, 500).
 *
 * KDY SE ZAPNE. Jen proměnnou prostředí `PIPEDRIVE_SIMULATOR=1` — a NIKDY
 * na ostrém webu (pdSimulatorStav níž). Zapnutý simulátor má přednost i před
 * nastaveným tokenem: na testovacím webu tak nic neodejde do skutečného CRM,
 * ani když tam token omylem zůstane.
 *
 * JAK SE ZAPOJÍ. lib/pipedrive.mjs má jediné místo, kde se sahá na síť
 * (pdZavolej). Se zapnutým simulátorem tam místo `fetch` volá pdSimFetch —
 * odpověď je skutečný `Response`, takže překlad chyb, opakování u 429
 * i stránkování běží TOUTÉŽ cestou jako proti Pipedrive. Nic jiného
 * o simulátoru neví.
 *
 * Data žijí v paměti instance funkce: zápis (PATCH) se drží, dokud funkce
 * běží, a po studeném startu se vrátí výchozí stav. Nic se neukládá.
 *
 * Scénáře chyb (proměnná `PIPEDRIVE_SIMULATOR_SCENAR`, nebo pdSimNastav):
 *   token      každý požadavek 401 (odmítnutý token),
 *   limit      každý požadavek 429 (vyčerpaný limit),
 *   limitN     dalších N požadavků 429, pak zase normálně (zkouška opakování),
 *   vypadek    každý požadavek 500,
 * a k tomu denní rozpočet tokenů (`PIPEDRIVE_SIMULATOR_ROZPOCET`, výchozí
 * 30 000; ceny jako x-token-cost ve specifikaci v2) — po vyčerpání 429.
 * Neznámé id dealu, organizace či osoby vrací 404 jako skutečné API.
 *
 * Kontakty jsou smyšlené (doména priklad.cz z povoleného seznamu
 * nastroje/povolene_kontakty.txt, telefony +420 000 … nejsou přidělené čísla);
 * částky jsou smyšlená kulatá čísla, žádná cena z ceníku.
 * ============================================================ */
import { POLE_DEALU, pdPoleDohodnuta } from './pd_mapa.mjs';

export const PD_SIM_PROMENNA = 'PIPEDRIVE_SIMULATOR';
export const PD_SIM_SCENAR_PROMENNA = 'PIPEDRIVE_SIMULATOR_SCENAR';
export const PD_SIM_ROZPOCET_PROMENNA = 'PIPEDRIVE_SIMULATOR_ROZPOCET';
/* Doména `.invalid` (RFC 2606) se nikdy nepřeloží — odkaz na deal ze
 * simulátoru nikam nevede a nikdo si ho nesplete se skutečným CRM. */
export const PD_SIM_ZAKLAD = 'https://simulator.pipedrive.invalid';
/* PO #116: strop velikosti souboru k dealu v simulátoru (bajty). */
export const PD_SIM_SOUBOR_MAX = 50 * 1024 * 1024;
export const PD_SIM_POCET_DEALU = 230;   // víc než stránka PD_STRANKA (200) → dvě stránky

/* ============================================================
 * POJISTKA: NA OSTRÉM WEBU SE SIMULÁTOR NEZAPNE
 *
 * Simulátor by na ostrém webu ukázal obchodníkům smyšlené zakázky, jako by
 * byly z CRM. Zapne se proto jen tam, kde je jisté, že nejde o ostrý provoz:
 *   · lokálně (bez známek Netlify — testy, server/server.js),
 *   · na Netlify jen s `PROSTREDI=test` (testovací web testengscalc).
 * Odmítne se vždy, když nasazení pochází z větve `main` nebo jde o ostrý web
 * (schaftscalc, engscalc — pdSimulatorOstryWeb) — i kdyby tam PROSTREDI=test
 * omylem stálo. Odmítnutí se hlásí
 * (`duvod`) a správce ho vidí v Nastavení → Mapa polí CRM.
 * ============================================================ */
const ZAPNUTO = ['1', 'ano', 'true', 'zapnuto'];
const TEST = ['test', 'sandbox', 'testovaci'];

/* OSTRÝ WEB engscalc (K37-N7, kolo 37, 2. 11. 2026). Pojistka hlídala jen
 * podřetězec „schaftscalc", ostrý web je ale i engscalc.netlify.app. Tady se
 * porovnává PŘESNĚ — podřetězec „engscalc" by zasáhl i testovací web
 * testengscalc: jméno webu (SITE_NAME) a host adres URL / DEPLOY_PRIME_URL /
 * DEPLOY_URL (i tvar „<nasazení>--engscalc.netlify.app"). Za běhu funkce
 * nemusí být BRANCH/HEAD/URL vůbec nastavené — SITE_NAME tam je (Netlify ho
 * předává i funkcím), proto se nespoléhá jen na větev. Vrací jméno ostrého
 * webu, nebo ''. */
const OSTRE_WEBY = ['engscalc'];   // schaftscalc hlídá podřetězec výš (jméno nemá testovací dvojče)
export function pdSimulatorOstryWeb(env) {
  const e = env || {};
  const jmeno = String(e.SITE_NAME || '').trim().toLowerCase();
  if (OSTRE_WEBY.includes(jmeno)) return jmeno;
  for (const adresa of [e.URL, e.DEPLOY_PRIME_URL, e.DEPLOY_URL]) {
    let host = '';
    try { host = new URL(String(adresa || '').trim()).hostname.toLowerCase(); } catch (err) { continue; }
    for (const w of OSTRE_WEBY) {
      if (host === w + '.netlify.app' || host.endsWith('--' + w + '.netlify.app')) return w;
    }
  }
  return '';
}

export function pdSimulatorStav(env = process.env) {
  const e = env || {};
  const pozadovano = ZAPNUTO.includes(String(e[PD_SIM_PROMENNA] || '').trim().toLowerCase());
  if (!pozadovano) return { zapnuto: false, pozadovano: false, duvod: '' };
  const odmitni = (duvod) => ({ zapnuto: false, pozadovano: true,
    duvod: 'Simulátor Pipedrive se nezapnul: ' + duvod + '.' });
  if ([e.BRANCH, e.HEAD].some((v) => String(v || '').trim().toLowerCase() === 'main'))
    return odmitni('nasazení z větve main');
  const web = [e.URL, e.DEPLOY_PRIME_URL, e.DEPLOY_URL, e.SITE_NAME].map((v) => String(v || '')).join(' ').toLowerCase();
  if (web.includes('schaftscalc')) return odmitni('jde o ostrý web schaftscalc');
  const ostry = pdSimulatorOstryWeb(e);
  if (ostry) return odmitni('jde o ostrý web ' + ostry);
  const prostredi = String(e.PROSTREDI || '').trim().toLowerCase();
  const naNetlify = !!(e.NETLIFY || e.SITE_ID || e.SITE_NAME || e.DEPLOY_ID || e.CONTEXT
    || e.NETLIFY_BLOBS_CONTEXT || e.AWS_LAMBDA_FUNCTION_NAME);
  if ((naNetlify || prostredi) && !TEST.includes(prostredi))
    return odmitni('prostředí není testovací (PROSTREDI musí být „test")');
  return { zapnuto: true, pozadovano: true, duvod: '' };
}

/* ---------- smyšlená data ----------
 * Skládají se deterministicky (pevné semínko), takže test i vývojář vidí
 * pokaždé tytéž dealy. */
function nahoda(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const JMENA = ['Adam', 'Bára', 'Cyril', 'Dana', 'Emil', 'Fanda', 'Gita', 'Hana', 'Ivo', 'Jana'];
const PRIJMENI = [['Vzorek', 'Vzorková'], ['Příklad', 'Příkladová'], ['Zkouška', 'Zkoušková'],
  ['Ukázka', 'Ukázková'], ['Modelář', 'Modelářová']];
const FIRMY = ['Vzorová výtahová s.r.o.', 'Ukázkové stavby a.s.', 'Zkušební správa domů s.r.o.',
  'Modelový developer s.r.o.', 'Smyšlený investor a.s.', 'SVJ Zkušební 12', 'Příkladné projekty s.r.o.',
  'Výtahy Ukázka s.r.o.', 'Stavby Vzorek a.s.', 'Bytové družstvo Modelová'];
const AKCE = ['Bytový dům', 'Administrativní budova', 'Polyfunkční dům', 'Rodinný dům', 'Hotel', 'Škola'];
const ULICE = ['Ukázková', 'Vzorová', 'Zkušební', 'Modelová', 'Smyšlená'];
const bezDiakritiky = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function datum(den) {   // den 0 = 1. 1. 2026
  return new Date(Date.UTC(2026, 0, 1) + den * 86400000).toISOString().slice(0, 10);
}

export function pdSimVychoziData() {
  const r = nahoda(536);
  const vyber = (pole) => pole[Math.floor(r() * pole.length)];
  const pole = pdPoleDohodnuta();
  const hash = Object.fromEntries(pole.deal.map((p) => [p.field_name, p]));
  const hashOrg = Object.fromEntries(pole.organizace.map((p) => [p.field_name, p]));
  const def = Object.fromEntries(POLE_DEALU.map((d) => [d.klic, d]));
  const volba = (klic, label) => {
    const p = hash[def[klic].nazev];
    const o = p && (p.options || []).find((x) => x.label === label);
    return o ? o.id : null;
  };

  const uzivatele = [
    ['Jan Vzorový', 'jan.vzorovy@priklad.cz'], ['Petra Ukázková', 'petra.ukazkova@priklad.cz'],
    ['Tomáš Zkušební', 'tomas.zkusebni@priklad.cz'], ['Eva Smyšlená', 'eva.smyslena@priklad.cz'],
  ].map(([name, email], i) => ({ id: i + 1, name, email, active_flag: true, is_admin: i === 0 ? 1 : 0 }));

  const organizace = FIRMY.map((name, i) => ({
    id: i + 1, name, owner_id: uzivatele[i % uzivatele.length].id,
    address: { value: ULICE[i % ULICE.length] + ' ' + (10 + i) + ', Zkušebnice' },
    custom_fields: {
      /* IČ je v účtu číselné pole — „IČO" s nulami na začátku drží jako
       * kratší číslo (pdIco doplní nuly). Smyšlená čísla. */
      [hashOrg['IČ'].field_code]: 1000 + i * 37,
      [hashOrg['Role'].field_code]: hashOrg['Role'].options[i % hashOrg['Role'].options.length].id,
    },
  }));

  const osoby = [];
  for (let i = 0; i < 30; i++) {
    const jmeno = JMENA[i % JMENA.length];
    const zena = /a$/.test(jmeno);
    const prijmeni = PRIJMENI[Math.floor(i / 2) % PRIJMENI.length][zena ? 1 : 0];
    osoby.push({
      id: i + 1, first_name: jmeno, last_name: prijmeni, name: jmeno + ' ' + prijmeni,
      org_id: (i % FIRMY.length) + 1,
      emails: [{ value: bezDiakritiky(jmeno + '.' + prijmeni) + (i + 1) + '@priklad.cz', primary: true, label: 'work' }],
      phones: i % 3 === 2 ? [] : [{ value: '+420 000 000 ' + String(100 + i), primary: true, label: 'work' }],
    });
  }

  /* Pipeline a fáze (#545, 2. 11. 2026): „Obchod" má fáze jako účet
   * (metadata přečtená koordinací 2. 11. 2026, nic se nezapisovalo) včetně
   * „Vyhrané k podpisu SoD", kam deal přesouvá Prodáno. Druhá pipeline je
   * smyšlená a tu fázi záměrně nemá — zkouška „fáze nenalezena". */
  const pipeline = [{ id: 1, name: 'Obchod', active: true }, { id: 2, name: 'Servis (smyšlená)', active: true }];
  const faze = [[22, 'Zkontaktováno'], [23, 'Nabídka odeslána'], [24, 'Vyjednávání'], [25, 'Před podpisem'],
    [26, 'Vyhrané k podpisu SoD']].map(([id, name], i) => ({ id, name, pipeline_id: 1, order_nr: i + 1 }))
    .concat([[31, 'Poptávka servisu'], [32, 'Servis objednán']].map(([id, name], i) => ({ id, name, pipeline_id: 2, order_nr: i + 1 })));

  const dealy = [];
  for (let i = 0; i < PD_SIM_POCET_DEALU; i++) {
    const id = 1001 + i;
    const x = r();
    const status = x < 0.6 ? 'open' : x < 0.85 ? 'won' : x < 0.95 ? 'lost' : 'deleted';
    const projekce = r() < 0.3;
    const prefix = i % 23 === 7 ? '' : i % 19 === 5 ? 'OPR' : projekce ? 'OVP-CN' : 'CN';
    const cislo = prefix === 'OPR' ? 'OPR' + (10 + i) + '-2026' : prefix ? prefix + '-' + (100 + i) : '';
    const akce = vyber(AKCE) + ' ' + vyber(ULICE) + ' ' + (1 + (i % 40));
    const org = i % 17 === 3 ? null : (i % FIRMY.length) + 1;
    const osoba = i % 13 === 4 ? null : (i % osoby.length) + 1;
    const cf = {};
    cf[hash['Typ zakázky'].field_code] = volba('typZakazky', projekce ? 'Projekce' : 'Realizace');
    if (i % 11 !== 2) cf[hash['Adresa realizace'].field_code] = vyber(ULICE) + ' ' + (1 + i) + ', Zkušebnice';
    if (status === 'won') cf[hash['Předpokládané datum ukončení realizace'].field_code] = datum(120 + i);
    /* Podmínky, které už v CRM jsou (stav 21. 10. 2026: trojice splatnost /
     * první / druhá splátka skoro u všech) — suchý běh na nich ukáže, co by
     * zápis z kalkulace přepsal. */
    if (i % 9 !== 0) {
      cf[hash['Splatnost faktur (dny)'].field_code] = i % 5 === 0 ? 30 : 14;
      cf[hash['První splátka (%)'].field_code] = 50;
      cf[hash['Druhá splátka (%)'].field_code] = 40;
    }
    dealy.push({
      id, title: (cislo ? cislo + ' ' : 'Poptávka ') + akce, status,
      value: 50000 + (i % 40) * 25000, currency: 'CZK',
      ...(i % 10 === 9 ? { stage_id: 31 + (i % 2), pipeline_id: 2 } : { stage_id: 22 + (i % 5), pipeline_id: 1 }), user_id: uzivatele[i % uzivatele.length].id,
      /* Vlastník dealu (API v2 `owner_id`, #734 — autor kalkulace z webhooku). */
      owner_id: uzivatele[i % uzivatele.length].id,
      org_id: org, person_id: osoba,
      add_time: datum(i) + 'T08:00:00Z', update_time: datum(60 + (i * 7) % 240) + 'T10:' + String(i % 60).padStart(2, '0') + ':00Z',
      custom_fields: cf,
    });
  }
  return { uzivatele, organizace, osoby, dealy, pole, pipeline, faze };
}

/* ---------- stav simulátoru (paměť instance) ---------- */
let STAV = null;
function stav() {
  if (!STAV) STAV = { data: pdSimVychoziData(), tokeny: 0, scenar: null, limitZbyva: 0, pozadavky: [], tela: [] };
  return STAV;
}
/* Vrátí výchozí data a vynuluje počitadla (pro testy). */
export function pdSimReset() { STAV = null; }
/* Přepne scénář bez proměnné prostředí: { scenar: 'token' | 'limit' | 'limit2' | 'vypadek' | '' }. */
export function pdSimNastav(volby = {}) {
  const s = stav();
  if (volby.scenar !== undefined) { s.scenar = String(volby.scenar || ''); s.limitZbyva = scenarLimit(s.scenar); }
  if (volby.poPozadavku !== undefined) s.poPozadavku = typeof volby.poPozadavku === 'function' ? volby.poPozadavku : null;
  /* #826: automatizace účtu (vzor „Povinný kontakt v5“) — po PATCH, který deal
   * přesune do fáze `zFaze`, ho za `poMs` vrátí do `naFazi`, když `kdyz(deal, data)`
   * (výchozí: kontaktní osoba dealu nemá telefon i e-mail). Běží ASYNCHRONNĚ jako
   * v Pipedrive: projeví se až v požadavku po uplynutí lhůty. null = vypnuto.
   * FO #842: `zFaze` může být i seznam fází; `priVyhre` = spustí ji i PATCH stavu
   * „won“; `stavOtevreny` = vrátí i stav na „open“; `poznamka` = přidá k dealu
   * poznámku. Celý tvar skutečné automatizace: PD_SIM_POVINNY_KONTAKT_V5. */
  if (volby.automatizace !== undefined) {
    const a = volby.automatizace;
    const zFazi = (Array.isArray(a && a.zFaze) ? a.zFaze : [a && a.zFaze]).map(Number).filter((x) => Number.isInteger(x) && x > 0);
    s.automatizace = a && typeof a === 'object' ? { zFaze: zFazi[0] || 26, zFazi: zFazi.length ? zFazi : [26], naFazi: +a.naFazi || 22,
      poMs: Math.max(0, +a.poMs || 0), priVyhre: a.priVyhre === true, stavOtevreny: a.stavOtevreny === true,
      poznamka: typeof a.poznamka === 'string' ? a.poznamka : '',
      kdyz: typeof a.kdyz === 'function' ? a.kdyz : pdSimBezKontaktu } : null;
    s.automatCeka = [];
  }
  /* Hodiny simulátoru (test posouvá čas, nečeká). */
  if (volby.hodiny !== undefined) s.hodiny = typeof volby.hodiny === 'function' ? volby.hodiny : null;
}
/* FO #842: automatizace účtu „Povinný kontakt v5“ podle snímků J. V. (1. 12. 2026):
 * spouštěč = změna fáze dealu; podmínka = fáze Nabídka odeslána (23), Vyjednávání
 * (24), Před podpisem (25) nebo Vyhrané k podpisu SoD (26), NEBO stav vyhraný;
 * kontaktní osoba bez telefonu a e-mailu → fáze Zkontaktováno (22), stav otevřený
 * a poznámka. Prodleva v kole 70B ~4 s. */
export const PD_SIM_POVINNY_KONTAKT_V5 = Object.freeze({ zFaze: [23, 24, 25, 26], naFazi: 22, poMs: 4000, priVyhre: true, stavOtevreny: true,
  poznamka: 'UPOZORNĚNÍ PIPEDRIVE: Pro posun do další obchodní fáze prosím vyplň telefon a e-mail kontaktní osoby.' });
const simTed = (s) => (typeof s.hodiny === 'function' ? s.hodiny() : Date.now());
/* Výchozí podmínka automatizace: deal bez kontaktní osoby s telefonem a e-mailem. */
export function pdSimBezKontaktu(deal, D) {
  const o = deal && deal.person_id ? (D.osoby || []).find((x) => x.id === deal.person_id) : null;
  const ma = (pole) => Array.isArray(pole) ? pole.some((x) => x && String(x.value || '').trim()) : !!String(pole || '').trim();
  return !(o && ma(o.phone || o.phones) && ma(o.email || o.emails));
}
/* Doběhnou automatizace, jejichž lhůta uplynula (volá se na začátku požadavku). */
function automatDobehni(s) {
  if (!Array.isArray(s.automatCeka) || !s.automatCeka.length) return;
  const ted = simTed(s);
  s.automatCeka = s.automatCeka.filter((c) => {
    if (c.kdy > ted) return true;
    const deal = s.data.dealy.find((d) => d.id === c.deal);
    const f = s.data.faze.find((x) => x.id === c.na);
    if (deal && f && (deal.stage_id === c.z || c.vyhra)) {
      deal.stage_id = f.id; deal.pipeline_id = f.pipeline_id;
      if (c.stavOtevreny) deal.status = 'open';
      deal.update_time = new Date(ted).toISOString().slice(0, 19) + 'Z';
      if (c.poznamka) {
        if (!s.data.poznamky) s.data.poznamky = [];
        s.data.poznamky.push({ id: 9000 + s.data.poznamky.length + 1, deal_id: deal.id, content: c.poznamka, active_flag: true,
          add_time: new Date(ted).toISOString().slice(0, 19).replace('T', ' ') });
      }
    }
    return false;
  });
}
/* Pohled do simulátoru: data, spotřebované tokeny a seznam požadavků. */
/* Smazání poznámky „v Pipedrive" (test: poznámka mezitím zmizela). */
export function pdSimSmazPoznamku(id) {
  const p = (stav().data.poznamky || []).find((x) => x.id === +id);
  if (p) p.active_flag = false;
  return !!p;
}
export function pdSimStav() { const s = stav(); return { data: s.data, tokeny: s.tokeny, pozadavky: s.pozadavky.slice(), tela: s.tela.slice() }; }

function scenarLimit(sc) { const m = /^limit(\d+)$/.exec(sc || ''); return m ? +m[1] : 0; }
function aktualniScenar(s) {
  if (s.scenar !== null) return s.scenar;
  const sc = String(process.env[PD_SIM_SCENAR_PROMENNA] || '').trim().toLowerCase();
  /* Proměnná se čte při každém požadavku; limitN se odpočítává jen jednou
   * pro každou novou hodnotu proměnné. */
  if (s.scenarEnv !== sc) { s.scenarEnv = sc; s.limitZbyva = scenarLimit(sc); }
  return sc;
}

/* Ceny požadavků (x-token-cost ve specifikaci v2, ověřeno 22. 9. 2026). */
function cena(metoda, cesta) {
  if (/^\/api\/v2\/(deals|dealFields|organizationFields)$/.test(cesta) && metoda === 'GET') return 10;
  if (metoda === 'PATCH') return 5;
  if (cesta === '/api/v1/users') return 2;
  return 1;
}

const ODPOVED_HLAVICKY = { 'Content-Type': 'application/json' };
const odpoved = (stavKod, telo) => new Response(JSON.stringify(telo), { status: stavKod, headers: ODPOVED_HLAVICKY });
const chyba = (stavKod, text) => odpoved(stavKod, { success: false, error: text, errorCode: stavKod });
const data = (d, navic) => odpoved(200, Object.assign({ success: true, data: d }, navic || {}));

/* Stránkování API v2: `limit` (max 500) a neprůhledný `cursor`. */
function strankuj(seznam, dotaz) {
  const limit = Math.min(Math.max(parseInt(dotaz.get('limit'), 10) || 100, 1), 500);
  let od = 0;
  const kurzor = dotaz.get('cursor');
  if (kurzor) {
    const m = /^sim:(\d+)$/.exec(Buffer.from(kurzor, 'base64').toString('utf8'));
    if (!m) return { chyba: chyba(400, 'Invalid cursor') };
    od = +m[1];
  }
  const kus = seznam.slice(od, od + limit);
  const dalsi = od + limit < seznam.length ? Buffer.from('sim:' + (od + limit)).toString('base64') : null;
  return { odpoved: data(kus, { additional_data: { next_cursor: dalsi } }) };
}

const kopie = (x) => JSON.parse(JSON.stringify(x));

/* Náhrada `fetch` pro pdZavolej. Vrací Promise<Response>.
 * Scénář `zapisVisi` (revize PV S1): zápis (ne GET) se PROVEDE, ale odpověď
 * nedorazí nikdy — jen zrušení požadavku ho ukončí (Pipedrive zapsal, my nevíme).
 * Scénář `odmitnuti` (revize PV S4): zápis odmítne 400 s textem, který opakuje
 * hodnotu (smyšlený e-mail) — do záznamu prodeje se nesmí dostat.
 * Scénář `odmitnutiCteni` (MT5, PV S4): totéž pro čtení (GET) — chyba při čtení
 * dealu, polí či uživatelů před zápisem prodeje. */
export async function pdSimFetch(url, init = {}) {
  const s = stav();
  const sc0 = aktualniScenar(s);
  const zapis = String(init.method || 'GET').toUpperCase() !== 'GET';
  if (zapis && sc0 === 'odmitnuti') {
    s.pozadavky.push(String(init.method).toUpperCase() + ' ' + new URL(String(url)).pathname);
    return chyba(400, 'Invalid value for field: uzivatel.odmitnuty@priklad.cz');
  }
  if (!zapis && sc0 === 'odmitnutiCteni') {
    s.pozadavky.push('GET ' + new URL(String(url)).pathname);
    return chyba(400, 'Invalid value for field: uzivatel.odmitnuty@priklad.cz');
  }
  if (zapis && sc0 === 'zapisVisi') {
    const puv = s.scenar;
    s.scenar = '';
    try { await pdSimFetchVnitrni(url, init); } finally { s.scenar = puv; }
    return new Promise((_, ne) => {
      if (init.signal) init.signal.addEventListener('abort', () => ne(new Error('aborted')), { once: true });
    });
  }
  return pdSimFetchVnitrni(url, init);
}
async function pdSimFetchVnitrni(url, init = {}) {
  const s = stav();
  const u = new URL(String(url));
  const metoda = String(init.method || 'GET').toUpperCase();
  const cesta = u.pathname.replace(/\/+$/, '');
  s.pozadavky.push(metoda + ' ' + cesta + (u.search || ''));
  automatDobehni(s);
  /* Těla zápisů (VZ-E5b): test ověří, co přesně odešlo (např. PATCH dealu jen { org_id }). */
  if (metoda !== 'GET' && typeof init.body === 'string') s.tela.push({ pozadavek: metoda + ' ' + cesta, telo: init.body.slice(0, 20000) });
  /* Háček testu (VSD N1): po zapsání požadavku, např. souběžné uložení zakázky. */
  if (typeof s.poPozadavku === 'function') await s.poPozadavku(metoda + ' ' + cesta);

  const hlavicky = init.headers || {};
  if (!hlavicky['x-api-token']) return chyba(401, 'Unauthorized');
  const sc = aktualniScenar(s);
  if (sc === 'token') return chyba(401, 'Unauthorized');
  if (sc === 'vypadek') return chyba(500, 'Internal server error');
  if (sc === 'limit') return chyba(429, 'Rate limit exceeded');
  /* visi (VSD N2): odpověď nepřijde nikdy — jen zrušení požadavku (signal) ho ukončí. */
  if (sc === 'visi') return new Promise((_, ne) => {
    if (init.signal) init.signal.addEventListener('abort', () => ne(new Error('aborted')), { once: true });
  });
  if (s.limitZbyva > 0) { s.limitZbyva--; return chyba(429, 'Rate limit exceeded'); }

  const rozpocet = Number(process.env[PD_SIM_ROZPOCET_PROMENNA]) > 0 ? Number(process.env[PD_SIM_ROZPOCET_PROMENNA]) : 30000;
  const stoji = cena(metoda, cesta);
  if (s.tokeny + stoji > rozpocet) return chyba(429, 'Daily token budget exceeded');
  s.tokeny += stoji;

  const D = s.data;
  let m;
  if (metoda === 'GET' && cesta === '/api/v2/dealFields') return strankuj(D.pole.deal, u.searchParams).odpoved;
  if (metoda === 'GET' && cesta === '/api/v2/organizationFields') return strankuj(D.pole.organizace, u.searchParams).odpoved;
  if (metoda === 'GET' && cesta === '/api/v1/users') return data(kopie(D.uzivatele));
  if (metoda === 'GET' && cesta === '/api/v2/pipelines') return strankuj(kopie(D.pipeline), u.searchParams).odpoved;
  if (metoda === 'GET' && cesta === '/api/v2/stages') {
    const pip = parseInt(u.searchParams.get('pipeline_id'), 10);
    return strankuj(kopie(D.faze.filter((f) => !(pip > 0) || f.pipeline_id === pip)), u.searchParams).odpoved;
  }

  if (metoda === 'GET' && cesta === '/api/v2/deals') {
    const status = u.searchParams.get('status');
    const ids = (u.searchParams.get('ids') || '').split(',').map((x) => parseInt(x, 10)).filter((x) => x > 0);
    /* Jako v API: bez `status` jen nesmazané dealy; smazané jen na výslovný dotaz. */
    let seznam = D.dealy.filter((d) => (status ? d.status === status : d.status !== 'deleted'));
    if (ids.length) seznam = seznam.filter((d) => ids.includes(d.id));
    const v = strankuj(kopie(seznam), u.searchParams);
    return v.chyba || v.odpoved;
  }
  if ((m = /^\/api\/v2\/deals\/(\d+)$/.exec(cesta))) {
    const deal = D.dealy.find((d) => d.id === +m[1] && d.status !== 'deleted');
    if (!deal) return chyba(404, 'Deal not found');
    if (metoda === 'GET') return data(kopie(deal));
    if (metoda === 'PATCH') {
      let telo;
      try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
      const zname = new Set(D.pole.deal.map((p) => p.field_code));
      const nezname = Object.keys((telo && telo.custom_fields) || {}).filter((k) => !zname.has(k));
      if (nezname.length) return chyba(400, 'Unknown custom field: ' + nezname[0]);
      if (telo.status !== undefined && !['open', 'won', 'lost'].includes(telo.status)) return chyba(400, 'Invalid status');
      /* Fáze (#545): jen existující; deal se přesune i do její pipeline jako v API.
       * Kontroluje se PŘED zápisem — odmítnutý PATCH nezmění nic. */
      const fazeNova = telo.stage_id === undefined ? null : D.faze.find((x) => x.id === telo.stage_id);
      if (telo.stage_id !== undefined && !fazeNova) return chyba(400, 'Invalid stage_id');
      /* Organizace dealu (VZ-E5b #605): jen existující nesmazaná, kontrola PŘED zápisem. */
      const orgNova = telo.org_id === undefined ? null : D.organizace.find((o) => o.id === telo.org_id && o.is_deleted !== true);
      if (telo.org_id !== undefined && !orgNova) return chyba(400, 'Invalid org_id');
      /* Kontaktní osoba dealu (KLP #847): jen existující aktivní osoba, null = bez osoby (jako v API). */
      const osobaNova = telo.person_id === undefined || telo.person_id === null ? null
        : (D.osoby || []).find((o) => o.id === telo.person_id && o.active_flag !== false);
      if (telo.person_id !== undefined && telo.person_id !== null && !osobaNova) return chyba(400, 'Invalid person_id');
      Object.assign(deal.custom_fields, telo.custom_fields || {});
      if (telo.person_id !== undefined) deal.person_id = osobaNova ? osobaNova.id : null;
      if (fazeNova) { deal.stage_id = fazeNova.id; deal.pipeline_id = fazeNova.pipeline_id; }
      for (const k of ['value', 'currency', 'title', 'status']) if (telo[k] !== undefined) deal[k] = telo[k];
      if (orgNova) deal.org_id = orgNova.id;
      deal.update_time = new Date().toISOString().slice(0, 19) + 'Z';
      /* #826: automatizace účtu naplánuje vrácení fáze (doběhne v pozdějším požadavku). */
      const a = s.automatizace;
      const vyhra = !!(a && a.priVyhre && telo.status === 'won');
      if (a && ((fazeNova && a.zFazi.includes(fazeNova.id)) || vyhra) && a.kdyz(deal, D))
        s.automatCeka.push({ deal: deal.id, z: deal.stage_id, na: a.naFazi, kdy: simTed(s) + a.poMs, vyhra,
          stavOtevreny: a.stavOtevreny, poznamka: a.poznamka });
      return data(kopie(deal));
    }
    return chyba(405, 'Method not allowed');
  }
  /* POZNÁMKY v1 (VSD, 11. 11. 2026): poznámka dealu se seznamem šachet.
   * Založení jen k existujícímu nesmazanému dealu, obsah text do 100 000
   * znaků (jako API); smazaná poznámka (pdSimSmazPoznamku) vrací 404. */
  if (!D.poznamky) D.poznamky = [];
  if (cesta === '/api/v1/notes' && metoda === 'GET') {
    const deal = parseInt(u.searchParams.get('deal_id'), 10);
    const seznam = D.poznamky.filter((p) => p.active_flag !== false && (!(deal > 0) || p.deal_id === deal)).slice().reverse();
    const limit = Math.min(Math.max(parseInt(u.searchParams.get('limit'), 10) || 100, 1), 500);
    return data(kopie(seznam.slice(0, limit)));
  }
  if (cesta === '/api/v1/notes' && metoda === 'POST') {
    let telo;
    try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
    if (typeof telo.content !== 'string' || !telo.content || telo.content.length > 100000) return chyba(400, 'Invalid content');
    if (!D.dealy.some((d) => d.id === telo.deal_id && d.status !== 'deleted')) return chyba(400, 'Deal not found');
    const p = { id: 9000 + D.poznamky.length + 1, deal_id: telo.deal_id, content: telo.content, active_flag: true,
      add_time: new Date().toISOString().slice(0, 19).replace('T', ' ') };
    D.poznamky.push(p);
    return data(kopie(p));
  }
  if ((m = /^\/api\/v1\/notes\/(\d+)$/.exec(cesta))) {
    const p = D.poznamky.find((x) => x.id === +m[1] && x.active_flag !== false);
    if (!p) return chyba(404, 'Note not found');
    if (metoda === 'GET') return data(kopie(p));
    if (metoda === 'PUT') {
      let telo;
      try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
      if (typeof telo.content !== 'string' || !telo.content || telo.content.length > 100000) return chyba(400, 'Invalid content');
      if (telo.deal_id !== undefined && telo.deal_id !== p.deal_id) return chyba(400, 'Note cannot move to another deal');
      p.content = telo.content;
      p.update_time = new Date().toISOString().slice(0, 19).replace('T', ' ');
      return data(kopie(p));
    }
    return chyba(405, 'Method not allowed');
  }
  /* HLEDÁNÍ A ZALOŽENÍ ORGANIZACE (VZ-E5b #605, organizace dealu = vítězný
   * zákazník). GET /api/v2/organizations/search: `term` (min. 2 znaky, 1 s
   * exact_match), `fields` (address, custom_fields, notes, name), `exact_match`,
   * `limit` (max 100); odpověď { items: [{ result_score, item: { id, type, name,
   * address, owner: { id }, custom_fields: [hodnoty] } }] } — smazané organizace
   * nevrací. Test smí přimíchat „kandidáty", které hledání tvrdí, ale IČ nemají
   * (D.hledaniNavic = [id…]) — server musí každého ověřit znovu — a skrýt
   * organizace jako při zpožděném indexu (D.hledaniSkryt = [id…]).
   * POST /api/v2/organizations: `name` povinně, `owner_id`, `address.value`,
   * `custom_fields` jen známá pole (neznámé → 400, pole se nezakládá). */
  /* HLEDÁNÍ OSOB (PD2 #782): GET /api/v2/persons/search — `term`, `fields`
   * (email, name, phone, notes, custom_fields), `exact_match`, `organization_id`,
   * `limit` (max 100); odpověď { items: [{ result_score, item: { id, type, name,
   * emails: [text], phones, organization: { id, name } } }] }. Test smí přimíchat
   * kandidáty, kteří hledání „tvrdí“, ale nesedí (D.hledaniOsobNavic = [id…]) —
   * server je musí ověřit znovu. D.hledaniVisi = true: hledání (osob i
   * organizací) neodpoví nikdy, jen zrušení ho ukončí (časová mez U5). */
  if (metoda === 'GET' && (cesta === '/api/v2/persons/search' || cesta === '/api/v2/organizations/search') && D.hledaniVisi) {
    return new Promise((_, ne) => {
      if (init.signal) init.signal.addEventListener('abort', () => ne(new Error('aborted')), { once: true });
    });
  }
  if (metoda === 'GET' && cesta === '/api/v2/persons/search') {
    const term = String(u.searchParams.get('term') || '');
    const presne = u.searchParams.get('exact_match') === 'true';
    if (term.length < (presne ? 1 : 2)) return chyba(400, 'Invalid term');
    const pole = String(u.searchParams.get('fields') || 'custom_fields,email,notes,phone,name').split(',');
    const org = parseInt(u.searchParams.get('organization_id'), 10);
    const limit = Math.min(Math.max(parseInt(u.searchParams.get('limit'), 10) || 100, 1), 100);
    const sedi = (v) => { const t = String(v == null ? '' : v).toLowerCase(); const q = term.toLowerCase(); return presne ? t === q : t.includes(q); };
    const skrytO = Array.isArray(D.hledaniOsobSkryt) ? D.hledaniOsobSkryt : [];   // #849: zpožděný index hledání osob (test)
    const skrytOd = Number(D.hledaniOsobSkrytOd) || 0;   // #849 revize N1: index nevidí osoby od tohoto id
    const nalez = D.osoby.filter((o) => o.active_flag !== false && !skrytO.includes(o.id) && !(skrytOd && o.id >= skrytOd) && (!(org > 0) || o.org_id === org)
      && ((pole.includes('name') && sedi(o.name)) || (pole.includes('email') && (o.emails || []).some((e) => sedi(e.value)))));
    const navic = (Array.isArray(D.hledaniOsobNavic) ? D.hledaniOsobNavic : []).map((id) => D.osoby.find((o) => o.id === id))
      .filter((o) => o && !nalez.includes(o));
    const items = nalez.concat(navic).slice(0, limit).map((o) => {
      const f = D.organizace.find((x) => x.id === o.org_id);
      return { result_score: 1, item: { id: o.id, type: 'person', name: o.name, phones: (o.phones || []).map((x) => x.value),
        emails: (o.emails || []).map((x) => x.value), visible_to: 3, owner: { id: 1 },
        organization: f ? { id: f.id, name: f.name, address: null } : null, custom_fields: [], notes: [] } };
    });
    return data({ items }, { additional_data: { next_cursor: null } });
  }
  if (metoda === 'GET' && cesta === '/api/v2/organizations/search') {
    const term = String(u.searchParams.get('term') || '');
    const presne = u.searchParams.get('exact_match') === 'true';
    if (term.length < (presne ? 1 : 2)) return chyba(400, 'Invalid term');
    const pole = String(u.searchParams.get('fields') || 'address,custom_fields,notes,name').split(',');
    const limit = Math.min(Math.max(parseInt(u.searchParams.get('limit'), 10) || 100, 1), 100);
    const sedi = (v) => { const t = String(v == null ? '' : v).toLowerCase(); const q = term.toLowerCase(); return presne ? t === q : t.includes(q); };
    const skryt = Array.isArray(D.hledaniSkryt) ? D.hledaniSkryt : [];   // zpožděný index hledání (test)
    const nalez = D.organizace.filter((o) => o.is_deleted !== true && !skryt.includes(o.id) && ((pole.includes('name') && sedi(o.name))
      || (pole.includes('address') && sedi(o.address && o.address.value))
      || (pole.includes('custom_fields') && Object.values(o.custom_fields || {}).some(sedi))));
    const navic = (Array.isArray(D.hledaniNavic) ? D.hledaniNavic : []).map((id) => D.organizace.find((o) => o.id === id))
      .filter((o) => o && !nalez.includes(o));
    const items = nalez.concat(navic).slice(0, limit).map((o) => ({ result_score: 1, item: { id: o.id, type: 'organization', name: o.name,
      address: (o.address && o.address.value) || null, visible_to: 3, owner: { id: o.owner_id },
      custom_fields: Object.values(o.custom_fields || {}).map(String), notes: [] } }));
    return data({ items }, { additional_data: { next_cursor: null } });
  }
  if (metoda === 'POST' && cesta === '/api/v2/organizations') {
    let telo;
    try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
    if (typeof telo.name !== 'string' || !telo.name.trim() || telo.name.length > 255) return chyba(400, 'Invalid name');
    const zname = new Set(D.pole.organizace.map((p) => p.field_code));
    const nezname = Object.keys((telo && telo.custom_fields) || {}).filter((k) => !zname.has(k));
    if (nezname.length) return chyba(400, 'Unknown custom field: ' + nezname[0]);
    if (telo.owner_id !== undefined && !D.uzivatele.some((x) => x.id === telo.owner_id)) return chyba(400, 'Invalid owner_id');
    const o = { id: Math.max(0, ...D.organizace.map((x) => x.id)) + 1, name: telo.name, owner_id: telo.owner_id || D.uzivatele[0].id,
      address: { value: String((telo.address && telo.address.value) || '') }, custom_fields: Object.assign({}, telo.custom_fields || {}),
      add_time: new Date().toISOString().slice(0, 19) + 'Z' };
    D.organizace.push(o);
    return data(kopie(o));
  }
  if ((m = /^\/api\/v2\/organizations\/(\d+)$/.exec(cesta))) {
    const o = D.organizace.find((x) => x.id === +m[1]);
    if (!o) return chyba(404, 'Organization not found');
    if (metoda === 'GET') return data(kopie(o));
    /* Oprava firmy podle ARES (K40c #581): název, adresa a známá vlastní pole.
     * Neznámé vlastní pole → 400 PŘED zápisem (pole se nikdy nezakládá). */
    if (metoda === 'PATCH') {
      let telo;
      try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
      const zname = new Set(D.pole.organizace.map((p) => p.field_code));
      const nezname = Object.keys((telo && telo.custom_fields) || {}).filter((k) => !zname.has(k));
      if (nezname.length) return chyba(400, 'Unknown custom field: ' + nezname[0]);
      if (telo.name !== undefined && (typeof telo.name !== 'string' || !telo.name.trim())) return chyba(400, 'Invalid name');
      if (telo.name !== undefined) o.name = telo.name;
      if (telo.address !== undefined) o.address = { value: String((telo.address && telo.address.value) || '') };
      Object.assign(o.custom_fields, telo.custom_fields || {});
      o.update_time = new Date().toISOString().slice(0, 19) + 'Z';
      return data(kopie(o));
    }
    return chyba(405, 'Method not allowed');
  }
  /* SOUBORY v1 (PO #116): POST /api/v1/files (multipart: file, deal_id) jen
   * k existujícímu nesmazanému dealu, strop velikosti PD_SIM_SOUBOR_MAX
   * (skutečný strop Pipedrive dokumentace neuvádí — ověřit na testu);
   * GET /api/v1/deals/{id}/files = soubory dealu (nejnovější první). */
  if (!D.soubory) D.soubory = [];
  if (cesta === '/api/v1/files' && metoda === 'POST') {
    const f = init.body;
    if (!f || typeof f.get !== 'function') return chyba(400, 'Multipart body expected');
    const soubor = f.get('file');
    const dealId = parseInt(String(f.get('deal_id') || ''), 10);
    if (!soubor || typeof soubor.arrayBuffer !== 'function') return chyba(400, 'File missing');
    if (!D.dealy.some((d) => d.id === dealId && d.status !== 'deleted')) return chyba(400, 'Deal not found');
    if (soubor.size > PD_SIM_SOUBOR_MAX) return chyba(413, 'File too large');
    const obsah = Buffer.from(await soubor.arrayBuffer());
    const z = { id: 7000 + D.soubory.length + 1, deal_id: dealId, name: String(soubor.name || 'soubor'), file_name: String(soubor.name || 'soubor'),
      file_size: soubor.size, file_type: String(soubor.type || ''), active_flag: true, obsahOtisk: obsah.slice(0, 4).toString('hex'),
      add_time: new Date().toISOString().slice(0, 19).replace('T', ' ') };
    D.soubory.push(z);
    s.tela.push({ pozadavek: 'POST /api/v1/files', telo: JSON.stringify({ deal_id: dealId, name: z.name, size: z.file_size, type: z.file_type }) });
    return data(kopie(z));
  }
  /* OP30 #853: detail souboru (GET /api/v1/files/{id}: deal_id, name, file_size,
   * active_flag) a smazání (DELETE /api/v1/files/{id} → { id }; smazaný soubor
   * má active_flag false, ze seznamu dealu zmizí, detail vrací 404 jako API). */
  if ((m = /^\/api\/v1\/files\/(\d+)$/.exec(cesta)) && (metoda === 'GET' || metoda === 'DELETE')) {
    const f = D.soubory.find((x) => x.id === +m[1] && x.active_flag !== false);
    if (!f) return chyba(404, 'File not found');
    if (metoda === 'GET') return data(kopie(f));
    f.active_flag = false;
    s.tela.push({ pozadavek: 'DELETE /api/v1/files/' + f.id, telo: '' });
    return data({ id: f.id });
  }
  if (metoda === 'GET' && (m = /^\/api\/v1\/deals\/(\d+)\/files$/.exec(cesta))) {
    if (!D.dealy.some((d) => d.id === +m[1] && d.status !== 'deleted')) return chyba(404, 'Deal not found');
    return data(kopie(D.soubory.filter((x) => x.deal_id === +m[1] && x.active_flag !== false).slice().reverse()));
  }
  /* ZALOŽENÍ OSOBY (#849, mez B288): POST /api/v2/persons — `name` povinně
   * (do 255 znaků), `owner_id` (existující uživatel), `org_id` (existující
   * nesmazaná organizace), `emails` / `phones` = [{ value, primary, label }];
   * neznámé `custom_fields` → 400 (pole se nezakládá). Tvar podle API v2
   * (ověřit na testu proti skutečnému Pipedrive). */
  if (metoda === 'POST' && cesta === '/api/v2/persons') {
    let telo;
    try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
    if (typeof D.chybaOsoby === 'string') return chyba(400, D.chybaOsoby);   // #849 revize N2: odmítnutí s textem (test)
    if (typeof telo.name !== 'string' || !telo.name.trim() || telo.name.length > 255) return chyba(400, 'Invalid name');
    if (telo.owner_id !== undefined && !D.uzivatele.some((x) => x.id === telo.owner_id)) return chyba(400, 'Invalid owner_id');
    if (telo.org_id !== undefined && telo.org_id !== null && !D.organizace.some((o) => o.id === telo.org_id && o.is_deleted !== true)) return chyba(400, 'Invalid org_id');
    if (Object.keys((telo && telo.custom_fields) || {}).length) return chyba(400, 'Unknown custom field');
    const seznam = (x) => (Array.isArray(x) ? x : []).filter((e) => e && typeof e.value === 'string' && e.value)
      .map((e) => ({ value: e.value, primary: e.primary === true, label: String(e.label || 'work') }));
    const o = { id: Math.max(0, ...D.osoby.map((x) => x.id)) + 1, name: telo.name, first_name: '', last_name: '',
      org_id: telo.org_id || null, owner_id: telo.owner_id || D.uzivatele[0].id, emails: seznam(telo.emails), phones: seznam(telo.phones),
      active_flag: true, add_time: new Date().toISOString().slice(0, 19) + 'Z' };
    D.osoby.push(o);
    return data(kopie(o));
  }
  /* ÚČASTNÍCI DEALU v1 (#885 KO885): GET /api/v1/deals/{id}/participants =
   * hlavní osoba dealu (v Pipedrive je účastníkem vždy) + přidaní účastníci,
   * položka { id, person_id: { value, name }, person: { id, name } };
   * POST { person_id } = existující aktivní osoba, jinak 400; táž osoba dvakrát = 400
   * (ověřit na testu proti skutečnému Pipedrive). */
  if ((m = /^\/api\/v1\/deals\/(\d+)\/participants$/.exec(cesta))) {
    if (!D.ucastnici) D.ucastnici = [];
    const deal = D.dealy.find((d) => d.id === +m[1] && d.status !== 'deleted');
    if (!deal) return chyba(404, 'Deal not found');
    const polozka = (pid, id) => { const o = (D.osoby || []).find((x) => x.id === pid); const jm = o ? o.name : '';
      return { id, person_id: { value: pid, name: jm }, person: { id: pid, name: jm }, active_flag: true }; };
    if (metoda === 'GET') {
      if (D.ucastniciChyba) return chyba(500, 'Internal server error');
      const ids = D.ucastnici.filter((x) => x.deal_id === deal.id).map((x) => x.person_id);
      const hl = Number(deal.person_id) || 0;
      const vse = (hl && !ids.includes(hl) ? [hl] : []).concat(ids);
      return data(vse.map((pid, i) => polozka(pid, 9000 + i)));
    }
    if (metoda === 'POST') {
      let telo;
      try { telo = JSON.parse(init.body || '{}'); } catch (e) { return chyba(400, 'Invalid JSON'); }
      const pid = telo && telo.person_id;
      if (!(D.osoby || []).some((o) => o.id === pid && o.active_flag !== false)) return chyba(400, 'Invalid person_id');
      if (D.ucastnici.some((x) => x.deal_id === deal.id && x.person_id === pid) || Number(deal.person_id) === pid) return chyba(400, 'Person is already a participant');
      const z = { id: 9500 + D.ucastnici.length + 1, deal_id: deal.id, person_id: pid };
      D.ucastnici.push(z);
      return data(polozka(pid, z.id));
    }
    return chyba(405, 'Method not allowed');
  }
  if (metoda === 'GET' && (m = /^\/api\/v2\/persons\/(\d+)$/.exec(cesta))) {
    const o = D.osoby.find((x) => x.id === +m[1]);
    return o ? data(kopie(o)) : chyba(404, 'Person not found');
  }
  return chyba(404, 'Not found');
}
