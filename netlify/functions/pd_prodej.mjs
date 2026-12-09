/* Zápis prodeje do dealu v Pipedrive (PV #597, rozsah J. V. — PIPEDRIVE_SPUSTENI.md B1).
 *
 * POST /api/pd/prodej { soubor, akce: 'nahled', strany?, zdroje? }
 *   → 200 { ok, rezim, deal: { id, nazev, stav, faze }, radky: [...], souhrn, duvody, zastaveno,
 *           cizi: { cislo } | null, otisk, zapisPovolen, nicKZapisu, hodnotaZdroj, varovani }
 * POST /api/pd/prodej { soubor, akce: 'zapis', strany?, zdroje?, otisk, prevzit? }
 *   → 200 { ok, stav: 'zapsano', zapsano: [názvy polí], razitko, varovani }
 *   400 neplatný požadavek, 401/403 přihlášení / původ / právo crm.pipedrive / kdo nesmí,
 *   404 zakázka, 409 neprodaná, bez dealu, vazba neověřená, zápis zastaven (fáze, stav dealu),
 *   změna od náhledu (kod 'zmeneno'), cizí číslo nabídky (kod 'ciziCislo'), 429 strop,
 *   502/504 Pipedrive, 503 napojení nenastavené / zápis vypnutý (PIPEDRIVE_ZAPIS).
 * POST /api/pd/prodej { soubor, akce: 'overeni' }   (#826, K70-B-I1)
 *   → 200 { ok, faze: 'overuje', dalsiZaMs } | { ok, faze: 'overena' | 'vracena', upozorneni?, razitko }
 *   409 zápis bez přesunu fáze (není co ověřit); jen čtení dealu, nic do Pipedrive.
 *
 * Pravidla (zadání dávky PV, B1, #115, #545, #704-7, K8-S3, #588/K40c):
 *   · jen PRODANÁ zakázka (v.prodano), jen kdo prodej smí zapsat: administrátor,
 *     vedoucí, autor zakázky nebo ten, kdo prodal; k tomu právo crm.pipedrive;
 *   · deal id jen z ULOŽENÉ zakázky; zápis jen s platnou vazbou deal ↔ zakázka
 *     (pd_overeni.mjs: vazba z webhooku, nebo odkaz na kalkulaci v dealu);
 *   · hodnotu dealu, kalendář PROJ, ATYP a strany počítá server z uložené
 *     zakázky (lib/pd_prodej.mjs); klient dodává jen texty krycího listu;
 *   · vlastník dealu podle „Čísla nabídky (CN)“ v dealu (#115 B): jiné číslo
 *     zastaví zápis; převzetí jen vědomým `prevzit: true` (tlačítko s
 *     potvrzením) + poznámka k dealu + protokol;
 *   · souběh: otisk (deal, update_time, přesné tělo PATCH, cizí CN) z náhledu
 *     musí sedět při zápisu — jinak 409 a nový náhled;
 *   · jen změněná pole jedním PATCH; stav dealu (status) nikdy;
 *   · časový limit volání a celku, strop pokusů na deal (čerpají i neúspěšné);
 *   · výsledek do záznamu prodeje v.prodano.pipedrive = { stav: 'zapsano', kdy }
 *     nebo { stav: 'chyba', kdy, duvod } a do protokolu zakázky; selhání zápisu
 *     prodej NEZASTAVÍ (prodej je uložený dřív, zápis jde zopakovat).
 * E-maily uživatelů Pipedrive se klientovi nevracejí (jen jména). */
import { uloziste, json, vyhradne } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import {
  pdPristup, pdNastaveno, pdRezim, pdZavolej, PdChyba, pdStropCerstvych, pdZapisPovolen, PD_ZAPIS_VYPNUTY, PD_DEAL_MAX, PD_CACHE_ULOZISTE,
} from '../lib/pipedrive.mjs';
import { POLE_DEALU, pdHodnota } from '../lib/pd_mapa.mjs';
import { pdZamyslenyZapis, pdFazeKonfigurace, pdDnesPraha } from '../lib/pd_prevod.mjs';
import { pdDohledej, PD_DOHLEDANI_DUVODY } from '../lib/pd_dohledani.mjs';
import { pdDealPatriZakazce, pdParTestZapis, pdDealNazevZapis } from '../lib/pd_overeni.mjs';
import { pdWebhookOdkaz, pdWebhookCisloVariantaChybi, pdWebhookVariantaChybiText } from '../lib/pd_webhook.mjs';
import { pdRejstrikZapis, pdProtokol } from '../lib/pd_vazba.mjs';
import { pdPoznamkaObsah } from '../lib/pd_poznamka.mjs';
import { pdPoleMapa } from './pd_pole.mjs';
import { pdNanecistoStrana } from './pd_nanecisto.mjs';
import {
  pdProdejStrany, pdProdejZmeny, pdProdejCnSedi, pdProdejOtisk, pdProdejPodkladOtisk, pdProdejOznacRadky, pdProdejStavZaznam, pdProdejPrevzetiText,
  pdProdejPrevzetiCeka, pdProdejChybaVeta, PD_PRODEJ_SOD_KC_TEXT, PD_PRODEJ_STROP, PD_PRODEJ_VOLANI_MS, PD_PRODEJ_CELKEM_MS,
  pdProdejFazeCil, pdProdejFazeVerdikt, pdProdejFazeDalsi, PD_PRODEJ_FAZE_VRACENA, PD_PRODEJ_OVERENI_MS, PD_PRODEJ_OVERENI_PRVNI_MS,
  PD_PRODEJ_HODINY, pdProdejCisloVarianty,
} from '../lib/pd_prodej.mjs';
import { pdNeprenesKontext, pdNeprenesUdalost, pdNeprenesZrcadla } from '../lib/pd_neprenes.mjs';   // #857 PN1
import NP from '../lib/pd_neprenes_modul.cjs';
import { pdKontaktyVitezRezim, pdKontaktyVitezDefinice, pdKontaktyVitezOsoba, pdKontaktyVitezShoda, pdKontaktyVitezZalozit } from '../lib/pd_kontakty_vitez.mjs';
import { pdMenaZmena, pdMenaRadky, pdMenaPotvrzeno, pdMenaChyba, PD_MENA_KOD } from '../lib/pd_mena.mjs';
import { cdTestSkryto, cdTestOdmitni } from '../lib/cd_viditelnost.mjs';   // #868 (M3): kalkulace TEST jen administrátorovi

const SOUBOR_TVAR = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const TELO_MAX = 512 * 1024;
const OTISK_TVAR = /^[0-9a-f]{32}$/;
const ROLE_VZDY = ['Administrátor', 'Vedoucí'];

/* Moduly náhledu (pdnPodklad, plán plateb, nabídka PROJ) až při prvním
 * použití, s doslovnou cestou (bundler ji vystopuje — jadro_moduly.cjs). */
let PD_JADRO = null;
function jadroPd() {
  if (!PD_JADRO) PD_JADRO = import('../lib/jadro_pd.cjs');
  return PD_JADRO;
}

/* Kdo smí zapsat prodej: administrátor, vedoucí, autor zakázky, kdo prodal. */
export function pdProdejSmi(zak, prodano, relace) {
  const r = relace || {};
  if (ROLE_VZDY.includes(r.role)) return true;
  const ja = String(r.email || '').trim().toLowerCase();
  if (!ja) return false;
  return String((zak && zak.autor) || '').trim().toLowerCase() === ja
    || String((prodano && prodano.kdo) || '').trim().toLowerCase() === ja;
}

/* Časový rozpočet celého požadavku: každé volání nejvýš PD_PRODEJ_VOLANI_MS
 * a dohromady PD_PRODEJ_CELKEM_MS (pod limitem funkce Netlify 10 s). */
function volani() {
  const konec = Date.now() + PD_PRODEJ_CELKEM_MS;
  return (cesta, volby = {}) => {
    const zbyva = konec - Date.now();
    if (zbyva < 200) throw new PdChyba('Pipedrive neodpověděl včas — zápis se nedokončil (časový limit).', 504);
    return pdZavolej(cesta, { ...volby, casLimitMs: Math.min(PD_PRODEJ_VOLANI_MS, zbyva), pokusu: 1 });
  };
}

/* PV N5 (#752): jeden řádek logu funkce na požadavek — bez jmen, e-mailů a hodnot. */
export function pdProdejLog(dealId, akce, stav, pocetPoli, prevzato = false) {
  try { console.log('pd_prodej: ' + JSON.stringify({ dealId: String(dealId || ''), akce, stav, pocetPoli: Number(pocetPoli) || 0, prevzato: !!prevzato })); }
  catch (e) { /* log nesmí shodit zápis */ }
}

const chybaPd = (e) => json({ ok: false, chyba: e.message }, (e.stav >= 500 || e.stav === 401) ? 502 : e.stav);

export default async (req) => {
  const { chyba, relace } = await pdPristup(req);
  if (chyba) return chyba;
  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte POST.' }, 405);
  let telo;
  try {
    const text = await req.text();
    if (text.length > TELO_MAX) return json({ ok: false, chyba: 'Podklad zápisu je příliš velký.' }, 413);
    telo = JSON.parse(text || 'null');
  } catch (e) { return json({ ok: false, chyba: 'Neplatný JSON.' }, 400); }
  if (!telo || typeof telo !== 'object' || Array.isArray(telo)) return json({ ok: false, chyba: 'Neplatný požadavek.' }, 400);
  const soubor = typeof telo.soubor === 'string' ? telo.soubor : '';
  const akce = ['nahled', 'zapis', 'overeni'].includes(telo.akce) ? telo.akce : '';
  if (!SOUBOR_TVAR.test(soubor) || !akce) return json({ ok: false, chyba: 'Chybí zakázka nebo akce.' }, 400);
  /* #868 (MD5, revize FABLE 4 M3): kalkulaci TEST na ostrém webu obsluhuje jen administrátor. */
  if (await cdTestSkryto(relace, soubor, await (await uloziste('zakazky')).cti('z/' + soubor))) return cdTestOdmitni();
  if (telo.stav !== undefined || telo.status !== undefined)
    return json({ ok: false, chyba: 'Prodáno mění fázi dealu, ne jeho stav (#545).' }, 400);
  const otiskKlienta = typeof telo.otisk === 'string' ? telo.otisk : '';
  if (akce === 'zapis' && !OTISK_TVAR.test(otiskKlienta))
    return json({ ok: false, chyba: 'Chybí potvrzení náhledu — nejdřív zobrazte, co se zapíše.' }, 400);
  const prevzit = telo.prevzit === true;
  /* Revize PV V1: texty krycího listu (`strany`) se z požadavku NEČTOU — skládá
   * je server z uložené zakázky; z těla jen popisky zdroje pro tabulku. */
  const zdroje = {};
  for (const k of ['ock', 'proj']) zdroje[k] = (pdNanecistoStrana({ hodnoty: telo.zdroje && telo.zdroje[k] }) || {}).hodnoty || {};

  let ULO, JEKLY;
  try { ({ ULO, JEKLY } = await jadro()); await jadroPd(); } catch (e) { PD_JADRO = null; return jadroChyba(e); }
  const G = globalThis;
  const s = await uloziste('zakazky');
  const prvni = await s.cti('z/' + soubor);
  if (!prvni || typeof prvni !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  const dealPredem = G.ctrlPdDealIdNorm(prvni.pdDealId) || '';
  /* Revize PV S2: zápis do téhož dealu jeden po druhém (v instanci funkce) —
   * druhý souběžný požadavek přečte deal znovu, uvidí nový update_time → 409. */
  if (akce === 'zapis' && dealPredem) return vyhradne('pd_prodej/deal:' + dealPredem, () => zpracuj(req, relace, s, soubor, akce, otiskKlienta, prevzit, zdroje, ULO, JEKLY, G, telo));
  return zpracuj(req, relace, s, soubor, akce, otiskKlienta, prevzit, zdroje, ULO, JEKLY, G, telo);
};

async function zpracuj(req, relace, s, soubor, akce, otiskKlienta, prevzit, zdroje, ULO, JEKLY, G, telo) {
  const ulozena = await s.cti('z/' + soubor);
  if (!ulozena || typeof ulozena !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  const prod = G.prodStav(ulozena);
  if (!prod) return json({ ok: false, chyba: 'Zakázka není prodaná — zápis prodeje do Pipedrive jde až po stisku Prodáno.' }, 409);
  if (!pdProdejSmi(ulozena, prod.prodano, relace))
    return json({ ok: false, chyba: 'Prodej do Pipedrive zapisuje autor zakázky, kdo prodal, vedoucí nebo administrátor.' }, 403);
  const deal = G.ctrlPdDealIdNorm(ulozena.pdDealId) || '';
  if (!deal) return json({ ok: false, chyba: 'Zakázka není navázaná na deal v Pipedrive (číslo obchodního případu v Controllingu).' }, 409);
  if (!pdNastaveno()) return json({ ok: false, chyba: 'Napojení na Pipedrive není nastavené — zápis nejde připravit.' }, 503);
  const kdo = String(relace.jmeno || relace.email || '');
  const variantaId = prod.v.id;

  /* Výsledek pokusu o zápis do záznamu prodeje a protokolu (jen akce „zapis“).
   * Zahájené převzetí (S1) se drží, dokud zápis neskončí „zapsano“. */
  /* #857 PN1: kontext záznamu „Pipedrive – nepřeneseno“ (O2, O3, čas serveru). */
  const pn = akce === 'nahled' ? null : await pdNeprenesKontext();
  /* `pnU` (#857 PN1) = událost PN v témž výhradním úseku (založit / uzavřít), null = nic. */
  /* KLP3 P2 (MT5): název dealu přečtený v tomto požadavku (null = deal se nečetl). */
  let dealNazevCteny = null;
  const zaznamenej = async (stav, duvod, veta, prevzetiNove = null, faze = null, podkladOtisk = '', pnU = null) => {
    const v = await vyhradne('zakazky/z/' + soubor, async () => {
      const zak = await s.cti('z/' + soubor);
      const p = zak ? G.prodStav(zak) : null;
      if (!p || p.v.id !== variantaId) return {};   // prodej mezitím odemčen — nic se nepřipisuje
      /* KLP3 P2: poslední známý název dealu — jen server, jen pro deal, na který zakázka pořád ukazuje. */
      if (dealNazevCteny !== null && G.ctrlPdDealIdNorm(zak.pdDealId) === String(deal)) pdDealNazevZapis(zak, deal, dealNazevCteny);
      p.v.prodano.pipedrive = pdProdejStavZaznam(stav, duvod, new Date(PD_PRODEJ_HODINY.ted()).toISOString(),
        prevzetiNove || pdProdejPrevzetiCeka(p.v.prodano), faze, podkladOtisk);
      pdProtokol(zak, kdo, veta);
      if (pnU && pn) pdNeprenesUdalost(zak, pnU, pn, relace);
      const razitko = ULO.uloRazitkoNove();
      zak.uloRazitko = razitko;
      await s.zapis('z/' + soubor, zak);
      return { zak, razitko };
    });
    if (v.zak) await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
    if (v.zak) await pdNeprenesZrcadla(soubor, v.zak);   // #857 PN1 (P1: nikdy nehází)
    return v.razitko || '';
  };
  const pnZaklad = { varianta: variantaId, zamekKdy: (prod.v.zamek && prod.v.zamek.kdy) || '', deal: String(deal) };
  /* `text` = vlastní pevná věta (do záznamu a protokolu); `podrobnost` = surový
   * text chyby Pipedrive jen do odpovědi (revize PV S4). */
  const selhani = async (status, text, extra = {}, podrobnost = '') => {
    pdProdejLog(deal, akce, 'chyba', 0);
    const razitko = await zaznamenej('chyba', text, 'Zápis prodeje do dealu ' + deal + ' se nepovedl: ' + text, null, null, '',
      { zaloz: Object.assign({ druh: 'prodej', duvod: NP.pdNeprenesDuvodZeStavu(status), veta: text, pole: extra.pnPole || [] }, pnZaklad) });
    delete extra.pnPole;
    return json({ ok: false, stav: 'chyba', chyba: text, ...(podrobnost && podrobnost !== text ? { podrobnost } : {}), razitko, ...extra }, status);
  };
  const selhaniPd = (status, e) => selhani(status, pdProdejChybaVeta(e), {}, e && e.message);
  /* PV N4 (#752): vypnutý zápis a neověřená vazba nejsou pokus o zápis — jen
   * odpověď, bez zápisu do zakázky a protokolu (stav „zapsano“ se nepřepíše). */
  const jenOdpoved = (status, text, extra = {}) => { pdProdejLog(deal, akce, 'odmitnuto', 0); return json({ ok: false, stav: 'chyba', chyba: text, ...extra }, status); };

  if (akce === 'overeni') return overFazi(relace, s, soubor, prod, deal, kdo, variantaId, G, ULO);

  const strop = akce === 'zapis'
    ? await pdStropCerstvych('deal:' + deal, 'prodej-zapis', PD_PRODEJ_STROP)
    : await pdStropCerstvych(relace.email, 'prodej', PD_DEAL_MAX);
  if (!strop) return json({ ok: false, chyba: akce === 'zapis' ? 'Zápis prodeje do tohoto dealu byl za poslední hodinu zkoušen příliš často.'
    : 'Náhled zápisu jste za poslední hodinu spustili příliš často. Zkuste to později.' }, 429);
  /* B235/B236: bez PIPEDRIVE_ZAPIS = ano se do skutečného Pipedrive nic nezapíše (náhled jen čte). */
  if (akce === 'zapis' && !pdZapisPovolen()) return jenOdpoved(503, PD_ZAPIS_VYPNUTY);

  const zavolej = volani();
  const varovani = [];
  if (pdRezim() === 'simulator') varovani.push('Odpovídá SIMULÁTOR Pipedrive se smyšlenými daty — nic z toho není skutečné CRM.');
  let pole, dealData, uzivatele, fazeSeznam;
  try {
    pole = await pdPoleMapa(false, (c, o) => zavolej(c, o));   // PV N2: v časovém rozpočtu
    /* Platná vazba deal ↔ zakázka (#704-7): vazba z webhooku nebo odkaz v dealu. */
    const ov = await pdDealPatriZakazce(ulozena, deal, { zavolej: (c) => zavolej(c), poleMapa: async () => pole,
      odkaz: pdWebhookOdkaz(soubor, req) }, G);
    if (!ov.ok) return akce === 'zapis' ? jenOdpoved(409, ov.duvod, { kod: 'neovereno' })
      : json({ ok: false, stav: 'neovereno', chyba: ov.duvod }, 409);
    dealData = ov.deal || await zavolej('/api/v2/deals/' + Number(deal));   // PV N3: deal z ověření odkazem
    if (!dealData || typeof dealData !== 'object') throw new PdChyba('Pipedrive deal zakázky nezná.', 404);
    dealNazevCteny = String(dealData.title == null ? '' : dealData.title);   // KLP3 P2
    /* KLP3 D1: pravidlo TEST i pro zápis prodeje (deal × kalkulace) — před PATCH. */
    const parTest = pdParTestZapis(ulozena, dealData, G);
    if (parTest) return akce === 'zapis' ? jenOdpoved(409, parTest, { kod: 'parTest' })
      : json({ ok: false, stav: 'parTest', kod: 'parTest', chyba: parTest }, 409);
    const u = await zavolej('/api/v1/users');
    /* PD2 U6 (a PV N1): uživatel Pipedrive jen aktivní (active_flag). */
    uzivatele = Array.isArray(u) ? u.filter((x) => x && x.active_flag !== false)
      .map((x) => ({ id: x.id, name: String(x.name || '') || ('uživatel Pipedrive ' + x.id), email: x.email })) : undefined;
    const f = await zavolej('/api/v2/stages', { dotaz: { limit: 500 } });
    fazeSeznam = Array.isArray(f) ? f.map((x) => ({ id: x.id, name: x.name, pipeline_id: x.pipeline_id, order_nr: x.order_nr })) : [];
  } catch (e) {
    if (e instanceof PdChyba) return akce === 'zapis' ? selhaniPd(e.stav === 404 ? 404 : 502, e) : chybaPd(e);
    throw e;
  }

  const podklad = pdProdejStrany(ulozena, G, JEKLY);
  if (podklad.chyba) return json({ ok: false, chyba: podklad.chyba }, 409);
  /* PD2: osoby / organizace pro pole „jen do prázdného“ (souběžně, pod lhůtou;
   * při zápisu z dealu čteného ve výhradní sekci — ID jdou do PATCH a otisku). */
  /* KL-I2 (#847): po prodeji jinému zákazníkovi (organizace dealu = vítěz, zapsal
   * ji server) se kontakty přepíší na osoby vítěze — i vyplněná pole. */
  let kontakty = pdKontaktyVitezRezim(ulozena, dealData, deal, G);
  /* K73-N1 (#858): „shoda“ — přepis, když osoby dealu patří jiné organizaci než vítěz. */
  if (kontakty.overit) kontakty = await pdKontaktyVitezShoda(kontakty, dealData, (pole && pole.mapa) || {},
    async (id) => { try { return await zavolej('/api/v2/persons/' + Number(id)); }
      catch (e) { if (e instanceof PdChyba && e.stav === 404) return null; throw e; } });
  const definice = kontakty.aktivni ? pdKontaktyVitezDefinice(POLE_DEALU, kontakty.org) : POLE_DEALU;
  const dohl = await pdDohledej(definice, podklad.strany, pole, dealData, (c, o) => zavolej(c, o));
  const v = pdZamyslenyZapis(definice, podklad.strany, pole,
    { uzivatele, mena: 'CZK', deal: dealData, dohledano: dohl.dohledano, dnes: pdDnesPraha() },
    { faze: 'prodano', fazeSeznam, fazeKonfigurace: pdFazeKonfigurace() }, zdroje);
  const osobaRadek = pdKontaktyVitezOsoba(kontakty, dohl.dohledano, dealData, v.patch);
  if (osobaRadek) v.radky.push(osobaRadek);
  if ((!osobaRadek || kontakty.shoda) && kontakty.duvod) v.radky.push({ klic: 'kontaktyVitez', nazev: 'Kontakty dealu (vítěz)', typ: 'info', strana: '', zdroj: 'Prodáno jinému zákazníkovi',
    hodnotaKalkulace: '', hodnota: null, hodnotaText: '', stav: 'ponechano', duvod: kontakty.duvod, kolize: [], vCrm: '' });
  const zmeny = v.patch ? pdProdejZmeny(v.patch, dealData) : { patch: null, klice: [], hodnota: false, faze: false };
  if (zmeny.patch && zmeny.patch.status !== undefined) delete zmeny.patch.status;   // #545: stav nikdy (pojistka)
  const mapa = (pole && pole.mapa) || {};
  const cnDealu = mapa.cisloNabidky ? pdHodnota(((dealData.custom_fields || {})[mapa.cisloNabidky])).trim() : '';
  const cisloZak = String((typeof G.zakazkaCisloVedouci === 'function' ? G.zakazkaCisloVedouci(ulozena) : ulozena.cislo) || '');
  /* #832 (K70-B3): CN „<naše číslo>.N“ bez varianty N — zápis se zastaví s jasnou
   * větou (ani převzetí: číslo v dealu opraví obchodník v Pipedrive). */
  const chybi = cnDealu ? pdWebhookCisloVariantaChybi(cisloZak, cnDealu, ulozena) : 0;
  const chybiText = chybi ? pdWebhookVariantaChybiText(cnDealu, chybi, cisloZak) : '';
  const cizi = cnDealu && !chybi && !pdProdejCnSedi(cisloZak, cnDealu, ulozena) ? cnDealu : '';
  const zastaveno = v.zastaveno || chybiText;
  const otisk = pdProdejOtisk(deal, dealData.update_time, zmeny.patch, cizi);
  /* PDE #830: změna měny dealu s vyplněnou hodnotou jen po potvrzení. */
  const zmenaMeny = pdMenaZmena(dealData, zmeny.patch);
  const radky = pdMenaRadky(pdProdejOznacRadky(v.radky, mapa, zmeny), zmenaMeny);
  /* PDE revize N2: jen informační řádek náhledu (do Pipedrive nic, otisk se nemění). */
  if (podklad.sodVKc) radky.push({ klic: 'hodnotaSodKc', nazev: 'Hodnota dealu — SoD v Kč', typ: 'info', strana: 'ock',
    zdroj: 'OCK: tisk smlouvy o dílo v Kč', hodnotaKalkulace: '', hodnota: null, hodnotaText: '', stav: 'ponechano',
    duvod: PD_PRODEJ_SOD_KC_TEXT, kolize: [], vCrm: '', posle: false });
  const zapsanoNazvy = radky.filter((r) => r.posle).map((r) => r.nazev);
  /* KL-N2 (#845, U2.1): podklad (krycí list) se od posledního zápisu změnil? */
  const podkladOtisk = pdProdejPodkladOtisk(podklad.strany);
  const pdUlozeny = (prod.prodano && prod.prodano.pipedrive) || {};
  const podkladZmenen = pdUlozeny.stav === 'zapsano' && !!pdUlozeny.podklad && pdUlozeny.podklad !== podkladOtisk;

  if (akce === 'nahled') {
    pdProdejLog(deal, akce, 'nahled', zapsanoNazvy.length);
    return json({ ok: true, rezim: pdRezim(), deal: { id: dealData.id, nazev: dealData.title || '', stav: dealData.status || '',
      faze: dealData.stage_id || null }, radky, souhrn: v.souhrn, duvody: v.duvody, zastaveno: zastaveno || '',
    cizi: cizi ? { cislo: cizi } : null, otisk, zapisPovolen: pdZapisPovolen(), nicKZapisu: !zmeny.patch, zmenaMeny,
    hodnotaZdroj: podklad.zdrojCeny.ock === 'sod' ? 'sod' : 'nabidka', podkladZmenen, varovani,
    /* #849: osoba vítěze v Pipedrive chybí → náhled nabídne její založení (jen informace). */
    zakaznikZalozit: pdKontaktyVitezZalozit(kontakty, dohl.dohledano, ulozena, PD_DOHLEDANI_DUVODY.nenalezenaVitez, G) || null });
  }

  /* ---------- ZÁPIS ---------- */
  if (zastaveno) return selhani(409, zastaveno, { kod: 'zastaveno' });
  if (otiskKlienta !== otisk)
    return json({ ok: false, kod: 'zmeneno', chyba: 'Deal v Pipedrive nebo podklad zápisu se od náhledu změnil — nic se nezapsalo. '
      + 'Zobrazte náhled znovu a potvrďte nové hodnoty.' }, 409);
  if (cizi && !prevzit)
    return json({ ok: false, kod: 'ciziCislo', cislo: cizi, chyba: 'Deal patří nabídce ' + cizi + ' (Číslo nabídky v dealu) — nic se nezapsalo. '
      + 'Převzít deal pro tuto nabídku jde jen vědomým tlačítkem „Převzít deal“.' }, 409);
  /* PDE #830: bez potvrzení změny měny se nezapíše nic. */
  if (!pdMenaPotvrzeno(telo, zmenaMeny)) return json({ ok: false, kod: PD_MENA_KOD, zmenaMeny, chyba: pdMenaChyba(zmenaMeny) }, 409);
  /* PŘEVZETÍ (revize PV S1): úmysl do protokolu a záznamu prodeje PŘED PATCH.
   * Proběhne-li PATCH v Pipedrive, ale odpověď nedorazí, další pokus už cizí CN
   * neuvidí — poznámku k dealu a větu „PŘEVZAT“ pak dopíše podle záznamu. */
  const ceka = pdProdejPrevzetiCeka(prod.prodano);
  const prevzetiOd = cizi || (ceka ? ceka.od : '');
  if (cizi) await zaznamenej('chyba', 'Převzetí dealu zahájeno — výsledek zápisu zatím nepotvrzen.',
    'Převzetí dealu ' + deal + ' od nabídky ' + cizi + ' — zahájeno (zápis prodeje)', { od: cizi, kdy: new Date().toISOString() });
  try {
    if (zmeny.patch) await zavolej('/api/v2/deals/' + Number(deal), { metoda: 'PATCH', telo: zmeny.patch });
  } catch (e) {
    if (e instanceof PdChyba) return selhani(e.stav === 504 ? 504 : 502, pdProdejChybaVeta(e), { pnPole: zmeny.klice }, e && e.message);
    throw e;
  }
  try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + deal); } catch (e) { /* cache detailu jen zestárne */ }
  const ted = new Date().toISOString();
  if (prevzetiOd) {
    /* Převzetí (#115 bod 4): poznámka k dealu — kdo, kdy, z jaké zakázky. Chyba poznámky zápis nevrací. */
    try {
      await zavolej('/api/v1/notes', { metoda: 'POST', telo: { deal_id: Number(deal),
        content: pdPoznamkaObsah(pdProdejPrevzetiText(cisloZak, prevzetiOd, relace.jmeno || '', ted)) } });
    } catch (e) {
      varovani.push('Poznámka o převzetí se k dealu nezapsala (' + pdProdejChybaVeta(e) + ') Zápis prodeje proběhl.');
    }
  }
  /* #826: přesunutá fáze se ověří čtením dealu (automatizace ji může vrátit) —
   * do hlášení „zapsáno“ nejde, dokud ověření neskončí. */
  const fazeCil = zmeny.faze ? pdProdejFazeCil(zmeny.patch.stage_id, fazeSeznam) : null;
  if (fazeCil) fazeCil.deal = String(deal);   // revize Fable N1: ověřuje se jen týž deal
  const fazeNazev = (radky.find((r) => r.klic === 'fazeDealu') || {}).nazev || '';
  const hlaseno = fazeCil ? zapsanoNazvy.filter((n) => n !== fazeNazev) : zapsanoNazvy;
  const veta = 'Zápis prodeje do dealu ' + deal + ' (varianta ' + (pdProdejCisloVarianty(ulozena, prod.v, G) || String(variantaId || ''))
    + '): '
    /* PD2: převzetí PŘED výčtem polí — protokol drží 600 znaků a dlouhý výčet
     * (víc zapsaných polí) by větu o převzetí uřízl. */
    + (prevzetiOd ? 'deal PŘEVZAT od nabídky ' + prevzetiOd + (cizi ? '' : ' (dokončeno po nepotvrzeném pokusu)') + '; ' : '')
    + (zapsanoNazvy.length ? 'zapsáno — ' + zapsanoNazvy.map((n) => (fazeCil && n === fazeNazev ? n + ' (ověří se čtením dealu)' : n)).join(', ')
      : 'deal už měl všechny hodnoty, nic se neměnilo');
  /* #857 PN1 (O7, P3): kontakty vítěze — pole vymazané (osoba nenalezena / víc shod)
   * nebo nevyměněné (hledání nedoběhlo) = záznam „kontakty“; jinak se uzavře. Úspěšný
   * zápis prodeje uzavře otevřený záznam prodeje téže varianty × zámku (P5). */
  const kontaktyChybi = kontakty.aktivni ? Object.keys(dohl.dohledano || {}).filter((k) => {
    const d = dohl.dohledano[k]; return d && !(Number.isInteger(d.id) && d.id > 0) && (d.vymazat === true || !!d.duvod); }) : [];
  const pnU = { uzavri: [Object.assign({ druh: 'prodej' }, { varianta: pnZaklad.varianta, zamekKdy: pnZaklad.zamekKdy })]
    .concat(kontakty.aktivni && !kontaktyChybi.length ? [{ druh: 'kontakty', varianta: pnZaklad.varianta, zamekKdy: pnZaklad.zamekKdy }] : []),
  ...(kontaktyChybi.length ? { zaloz: Object.assign({ druh: 'kontakty', duvod: 'castecne', pole: kontaktyChybi,
    veta: 'Kontakty vítěze se do dealu nezapsaly celé (osoba nenalezena, víc shod nebo hledání nedoběhlo).' }, pnZaklad) } : {}) };
  const razitko = await zaznamenej('zapsano', '', veta, null, fazeCil, podkladOtisk, pnU);
  pdProdejLog(deal, akce, 'zapsano', zapsanoNazvy.length, !!prevzetiOd);
  return json({ ok: true, stav: 'zapsano', zapsano: hlaseno, prevzato: !!prevzetiOd, razitko, varovani,
    ...(fazeCil ? { faze: 'overuje', overeniZaMs: PD_PRODEJ_OVERENI_PRVNI_MS } : {}) });
}

/* #826 (K70-B-I1): ověření fáze dealu po zápisu prodeje — jen čtení dealu.
 * Verdikt (pdProdejFazeVerdikt): fáze jinde = „vracena“ hned; fáze na místě =
 * „overena“ až po PD_PRODEJ_OVERENI_MS od zápisu (čas ze záznamu serveru),
 * dřív „overuje“ s `dalsiZaMs` a bez zápisu. Změna verdiktu jde do záznamu
 * prodeje a protokolu; stejný verdikt podruhé se nepíše (protokol bez opakování). */
async function overFazi(relace, s, soubor, prod, deal, kdo, variantaId, G, ULO) {
  const pn = await pdNeprenesKontext();   // #857 PN1
  const pdz = (prod.prodano && prod.prodano.pipedrive) || {};
  const fz = pdz.stav === 'zapsano' && typeof G.prodPdFazeOciste === 'function' ? G.prodPdFazeOciste(pdz.faze) : null;
  if (!fz) return json({ ok: false, chyba: 'Fáze dealu se neověřuje — zápis prodeje do Pipedrive fázi nepřesouval.' }, 409);
  /* Revize Fable N1: vazba na deal se od zápisu změnila — verdikt o jiném dealu se nevynáší. */
  if (fz.deal && fz.deal !== String(deal))
    return json({ ok: false, kod: 'jinyDeal', chyba: 'Zakázka je od zápisu prodeje navázaná na jiný deal — fázi původního dealu už kalkulátor neověřuje. Zapište prodej znovu.' }, 409);
  if (!await pdStropCerstvych(relace.email, 'prodej-overeni', PD_DEAL_MAX))
    return json({ ok: false, chyba: 'Ověření fáze jste za poslední hodinu spustili příliš často. Zkuste to později.' }, 429);
  let dealNyni;
  try { dealNyni = await volani()('/api/v2/deals/' + Number(deal)); }
  catch (e) { if (e instanceof PdChyba) { pdProdejLog(deal, 'overeni', 'chyba', 0); return chybaPd(e); } throw e; }
  const zapsano = Date.parse(pdz.kdy || '');
  const uplynulo = Number.isFinite(zapsano) ? PD_PRODEJ_HODINY.ted() - zapsano : PD_PRODEJ_OVERENI_MS;
  const verdikt = pdProdejFazeVerdikt(fz, dealNyni, uplynulo);
  pdProdejLog(deal, 'overeni', verdikt, 0);
  if (verdikt === 'overuje') return json({ ok: true, faze: 'overuje', dalsiZaMs: pdProdejFazeDalsi(uplynulo) });
  const odpoved = (razitko) => json({ ok: true, faze: verdikt, razitko: razitko || '',
    ...(verdikt === 'vracena' ? { upozorneni: PD_PRODEJ_FAZE_VRACENA } : {}) });
  if (verdikt === fz.stav) return odpoved('');
  const fazeVDealu = dealNyni && dealNyni.stage_id != null ? String(Number(dealNyni.stage_id)) : '?';
  const veta = 'Ověření fáze dealu ' + deal + ' po zápisu prodeje: ' + (verdikt === 'vracena'
    ? PD_PRODEJ_FAZE_VRACENA + ' (fáze v dealu ' + fazeVDealu + ', zapsaná ' + fz.cil + ').'
    : 'fáze zůstala (' + fazeVDealu + ').');
  const v = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    const p = zak ? G.prodStav(zak) : null;
    const pd = p && p.v.id === variantaId ? p.v.prodano.pipedrive : null;
    /* Mezitím odemčený prodej nebo nový zápis (jiný čas / cíl) — nic se nepřipisuje. */
    if (!pd || pd.stav !== 'zapsano' || pd.kdy !== pdz.kdy || !pd.faze || Number(pd.faze.cil) !== fz.cil) return {};
    pd.faze = Object.assign(G.prodPdFazeOciste(pd.faze) || fz, { stav: verdikt, kdy: new Date(PD_PRODEJ_HODINY.ted()).toISOString() });
    pdProtokol(zak, kdo, veta);
    /* #857 PN1 (P3): vrácená fáze = záznam „faze / vracena“; ověřená uzavře záznam fáze. */
    const zk = (p.v.zamek && p.v.zamek.kdy) || '';
    pdNeprenesUdalost(zak, verdikt === 'vracena'
      ? { zaloz: { druh: 'faze', duvod: 'vracena', varianta: variantaId, zamekKdy: zk, deal: String(deal), veta: PD_PRODEJ_FAZE_VRACENA } }
      : { uzavri: [{ druh: 'faze', varianta: variantaId, zamekKdy: zk }] }, pn, relace);
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko };
  });
  if (v.zak) await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
  if (v.zak) await pdNeprenesZrcadla(soubor, v.zak);   // #857 PN1
  return odpoved(v.razitko);
}

export const config = { path: '/api/pd/prodej' };
