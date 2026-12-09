/* Zápis ODESLÁNÍ nabídky do dealu v Pipedrive (PO #116 CRM-17, J. V. 24. 11. 2026).
 *
 * POST /api/pd/odeslani { soubor, varianta, zamekKdy, akce: 'nahled', zdroje? }
 *   → 200 { ok, rezim, deal, radky, poznamka, soubor, stav, otisk, zapisPovolen, nicKZapisu, zastaveno, varovani }
 * POST … { akce: 'zapis', otisk }            → 200 { ok, stav: 'zapsano', zapsano, poznamka, razitko, varovani }
 * POST … { akce: 'soubor', obsah: base64 }   → 200 { ok, stav: 'zapsano', nazev, uz?, razitko }
 * POST … { akce: 'odmitnout' } (#857 PN1, O4) → 200 { ok, stav: 'odmitnuto', razitko } — „Nezapisovat“:
 *   jen stopa kdo/kdy v zak.pdNeprenes (záznam nevznikne, odvozený spouštěč „nerozhodnuto“ taky ne).
 * POST … { akce: 'overeni' }   (FO #842, vzor #826) → 200 { ok, faze: 'overuje', dalsiZaMs }
 *   | { ok, faze: 'overena' | 'vracena', upozorneni?, razitko }; 409 zápis fázi neposouval,
 *   409 kod 'jinyDeal' vazba se od zápisu změnila; jen čtení dealu, nic do Pipedrive.
 *   400 neplatný požadavek / soubor není docx, 401/403 přihlášení / původ / právo crm.pipedrive / kdo nesmí,
 *   404 zakázka, 409 zámek ještě není uložený (kod 'zamekNeulozen'), nejde o cenovou nabídku, bez dealu,
 *   vazba neověřená, zastaveno (ztracený deal, cizí CN), změna od náhledu (kod 'zmeneno'),
 *   413 soubor nad limit, 429 strop, 502/504 Pipedrive, 503 napojení nenastavené / zápis vypnutý.
 *
 * Pravidla (vzor zápisu prodeje #597, functions/pd_prodej.mjs):
 *   · zapisuje jen ODESLANÁ varianta — zamčená poprvé cenovou nabídkou, zámek
 *     uložený na serveru (zamekKdy z prohlížeče se musí shodovat);
 *   · kdo smí: administrátor, vedoucí, autor zakázky, kdo nabídku odeslal
 *     (zamek.zpracovatel — snímek serveru z relace, #665); k tomu crm.pipedrive;
 *   · deal jen z uložené zakázky a s platnou vazbou (pd_overeni.mjs);
 *   · pole, hodnotu, fázi a poznámku skládá server z uložené zakázky;
 *     od klienta jen popisky zdroje a soubor Wordu (ověří se tvar a velikost,
 *     název skládá server);
 *   · souběh: otisk náhledu (deal, update_time, PATCH, zámek, poznámka);
 *   · fáze jen dopředu, stav dealu nikdy; cizí číslo nabídky v dealu zastaví
 *     (převzetí dealu zůstává jen u prodeje);
 *   · výsledek kroků do zak.pdOdeslani (pole / poznámka / soubor) a protokolu —
 *     tisk nabídky to nikdy neblokuje, kroky jde opakovat. */
import { uloziste, json, vyhradne } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import {
  pdPristup, pdNastaveno, pdRezim, pdZavolej, PdChyba, pdStropCerstvych, pdZapisPovolen, PD_ZAPIS_VYPNUTY, PD_DEAL_MAX, PD_CACHE_ULOZISTE,
} from '../lib/pipedrive.mjs';
import { POLE_DEALU, pdHodnota } from '../lib/pd_mapa.mjs';
import { pdZamyslenyZapis, pdFazeNajdi, pdDnesPraha } from '../lib/pd_prevod.mjs';
import { pdDohledej } from '../lib/pd_dohledani.mjs';
import { pdDealPatriZakazce, pdParTestZapis, pdDealNazevZapis } from '../lib/pd_overeni.mjs';
import { pdWebhookOdkaz, pdWebhookCisloVariantaChybi, pdWebhookVariantaChybiText } from '../lib/pd_webhook.mjs';
import { pdRejstrikZapis, pdProtokol } from '../lib/pd_vazba.mjs';
import { pdPoznamkaObsah, pdPoznamkaZnackaOdeslani, pdPoznamkaOtisk, pdPoznamkaZapisDruhu, PD_POZNAMKA_DRUH_ODESLANI } from '../lib/pd_poznamka.mjs';
import { pdPoleMapa } from './pd_pole.mjs';
import { pdNanecistoStrana } from './pd_nanecisto.mjs';
import {
  pdProdejZmeny, pdProdejCnSedi, pdProdejOznacRadky, pdProdejChybaVeta,
  pdProdejFazeCil, pdProdejFazeVerdikt, pdProdejFazeDalsi, PD_PRODEJ_FAZE_VRACENA, PD_PRODEJ_OVERENI_MS, PD_PRODEJ_OVERENI_PRVNI_MS, PD_PRODEJ_HODINY,
} from '../lib/pd_prodej.mjs';
import { pdMenaZmena, pdMenaRadky, pdMenaPotvrzeno, pdMenaChyba, PD_MENA_KOD } from '../lib/pd_mena.mjs';
import {
  PD_ODESLANI_POLE, PD_ODESLANI_TYPY, PD_ODESLANI_STROP, PD_ODESLANI_VOLANI_MS, PD_ODESLANI_CELKEM_MS, PD_ODESLANI_SOUBOR_MS,
  pdOdeslaniDefinice, pdOdeslaniVarianta, pdOdeslaniStrany, pdOdeslaniFazeKonfigurace, pdOdeslaniFaze, pdOdeslaniPoznamkaText,
  pdOdeslaniOtisk, pdOdeslaniDocx, pdOdeslaniNazevSouboru, pdOdeslaniZaznam, pdOdeslaniKrok, pdOdeslaniVariantaStav,
  pdOdeslaniZastaveni, pdOdeslaniJinyZakaznik, pdOdeslaniNorm, pdOdeslaniFazeOciste,
  pdOdeslaniPredchoziOciste, pdOdeslaniPredchoziPosud, pdOdeslaniOp30Odemcen, pdOdeslaniPredchoziKSmazani,
} from '../lib/pd_odeslani.mjs';
import { pdNeprenesKontext, pdNeprenesUdalost, pdNeprenesZrcadla } from '../lib/pd_neprenes.mjs';   // #857 PN1
import NP from '../lib/pd_neprenes_modul.cjs';
import { cdTestSkryto, cdTestOdmitni } from '../lib/cd_viditelnost.mjs';   // #868 (M3): kalkulace TEST jen administrátorovi

const SOUBOR_TVAR = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const VARIANTA_TVAR = /^[A-Za-z0-9._:-]{1,80}$/;
const TELO_MAX = 512 * 1024;
const TELO_SOUBOR_MAX = 6 * 1024 * 1024;
const OTISK_TVAR = /^[0-9a-f]{32}$/;
const ROLE_VZDY = ['Administrátor', 'Vedoucí'];

let PD_JADRO = null;
function jadroPd() {
  if (!PD_JADRO) PD_JADRO = import('../lib/jadro_pd.cjs');
  return PD_JADRO;
}

/* Kdo smí zapsat odeslání: administrátor, vedoucí, autor zakázky, kdo nabídku odeslal. */
export function pdOdeslaniSmi(zak, v, relace) {
  const r = relace || {};
  if (ROLE_VZDY.includes(r.role)) return true;
  const ja = String(r.email || '').trim().toLowerCase();
  if (!ja) return false;
  const odeslal = v && v.zamek && v.zamek.zpracovatel && v.zamek.zpracovatel.email;
  return String((zak && zak.autor) || '').trim().toLowerCase() === ja
    || String(odeslal || '').trim().toLowerCase() === ja;
}

function volani(celkemMs = PD_ODESLANI_CELKEM_MS) {
  const konec = Date.now() + celkemMs;
  return (cesta, volby = {}, mezMs = PD_ODESLANI_VOLANI_MS) => {
    const zbyva = konec - Date.now();
    if (zbyva < 200) throw new PdChyba('Pipedrive neodpověděl včas — zápis se nedokončil (časový limit).', 504);
    return pdZavolej(cesta, { ...volby, casLimitMs: Math.min(mezMs, zbyva), pokusu: 1 });
  };
}
const chybaPd = (e) => json({ ok: false, chyba: e.message }, (e.stav >= 500 || e.stav === 401) ? 502 : e.stav);

export default async (req) => {
  const { chyba, relace } = await pdPristup(req);
  if (chyba) return chyba;
  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte POST.' }, 405);
  let telo;
  try {
    const text = await req.text();
    if (text.length > TELO_SOUBOR_MAX) return json({ ok: false, chyba: 'Soubor nabídky je pro přiložení příliš velký — přiložte ho k dealu ručně.' }, 413);
    telo = JSON.parse(text || 'null');
    if (telo && telo.akce !== 'soubor' && text.length > TELO_MAX) return json({ ok: false, chyba: 'Podklad zápisu je příliš velký.' }, 413);
  } catch (e) { return json({ ok: false, chyba: 'Neplatný JSON.' }, 400); }
  if (!telo || typeof telo !== 'object' || Array.isArray(telo)) return json({ ok: false, chyba: 'Neplatný požadavek.' }, 400);
  const soubor = typeof telo.soubor === 'string' ? telo.soubor : '';
  const varId = typeof telo.varianta === 'string' ? telo.varianta : '';
  const zamekKdy = typeof telo.zamekKdy === 'string' ? telo.zamekKdy.slice(0, 40) : '';
  const akce = ['nahled', 'zapis', 'soubor', 'overeni', 'odmitnout'].includes(telo.akce) ? telo.akce : '';
  if (!SOUBOR_TVAR.test(soubor) || !VARIANTA_TVAR.test(varId) || !zamekKdy || !akce)
    return json({ ok: false, chyba: 'Chybí zakázka, varianta, zámek nebo akce.' }, 400);
  /* #868 (MD5, revize FABLE 4 M3): kalkulaci TEST na ostrém webu obsluhuje jen administrátor. */
  if (await cdTestSkryto(relace, soubor, await (await uloziste('zakazky')).cti('z/' + soubor))) return cdTestOdmitni();
  if (telo.stav !== undefined || telo.status !== undefined)
    return json({ ok: false, chyba: 'Odeslání nabídky stav dealu nemění.' }, 400);
  const otiskKlienta = typeof telo.otisk === 'string' ? telo.otisk : '';
  if (akce === 'zapis' && !OTISK_TVAR.test(otiskKlienta))
    return json({ ok: false, chyba: 'Chybí potvrzení náhledu — nejdřív zobrazte, co se zapíše.' }, 400);
  const zdroje = {};
  for (const k of ['ock', 'proj']) zdroje[k] = (pdNanecistoStrana({ hodnoty: telo.zdroje && telo.zdroje[k] }) || {}).hodnoty || {};

  let ULO, JEKLY;
  try { ({ ULO, JEKLY } = await jadro()); await jadroPd(); } catch (e) { PD_JADRO = null; return jadroChyba(e); }
  /* Word se rozbalí až v zpracuj — po právech k zakázce a stropu pokusů (dorevize D3). */
  const obsah = akce === 'soubor' ? telo.obsah : null;
  if (akce === 'soubor' && (typeof obsah !== 'string' || !obsah)) return json({ ok: false, chyba: 'Soubor nabídky chybí nebo není v pořádku.' }, 400);
  const G = globalThis;
  const s = await uloziste('zakazky');
  const prvni = await s.cti('z/' + soubor);
  if (!prvni || typeof prvni !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  const dealPredem = G.ctrlPdDealIdNorm(prvni.pdDealId) || '';
  /* PDE #830: vědomé potvrzení změny měny dealu (jen tvar, význam ověří zpracuj). */
  const potvrzeniMeny = typeof telo.potvrzeniMeny === 'string' ? telo.potvrzeniMeny.slice(0, 3) : '';
  const ctx = { req, relace, s, soubor, varId, zamekKdy, akce, otiskKlienta, obsah, zdroje, ULO, JEKLY, G, potvrzeniMeny };
  /* Zápis do téhož dealu jeden po druhém (vzor PV S2); ověření fáze jen čte (vzor #826). */
  if (akce !== 'nahled' && akce !== 'overeni' && akce !== 'odmitnout' && dealPredem) return vyhradne('pd_odeslani/deal:' + dealPredem, () => zpracuj(ctx));
  return zpracuj(ctx);
};

async function zpracuj({ req, relace, s, soubor, varId, zamekKdy, akce, otiskKlienta, obsah, zdroje, ULO, JEKLY, G, potvrzeniMeny }) {
  const ulozena = await s.cti('z/' + soubor);
  if (!ulozena || typeof ulozena !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  const vv = pdOdeslaniVarianta(ulozena, varId, zamekKdy);
  if (vv.chyba) return json({ ok: false, kod: vv.kod, chyba: vv.chyba }, vv.status);
  const v = vv.v;
  if (!pdOdeslaniSmi(ulozena, v, relace))
    return json({ ok: false, chyba: 'Odeslání nabídky do Pipedrive zapisuje autor zakázky, kdo nabídku odeslal, vedoucí nebo administrátor.' }, 403);
  const deal = G.ctrlPdDealIdNorm(ulozena.pdDealId) || '';
  /* #857 PN1 (O4): „Nezapisovat“ — jen stopa kdo/kdy, do Pipedrive nic, záznam nevznikne. */
  if (akce === 'odmitnout') return odmitniZapis({ relace, s, soubor, varId, zamekKdy, v, ULO, G });
  if (!deal) return json({ ok: false, kod: 'bezDealu', chyba: 'Zakázka není navázaná na deal v Pipedrive — do Pipedrive se nic nezapsalo (nabídka platí).' }, 409);
  if (!pdNastaveno()) return json({ ok: false, chyba: 'Napojení na Pipedrive není nastavené — zápis nejde připravit.' }, 503);
  const kdo = String(relace.jmeno || relace.email || '');
  /* K58-N1: číslo z papíru; starý zámek PROJ s číslem OCK ukáže číslo PROJ (zamekCisloZobraz). */
  const cisloPapir = String((typeof G.zamekCisloZobraz === 'function' ? G.zamekCisloZobraz(ulozena, v) : v.zamek.cislo)
    || (typeof G.variantaCislo === 'function' ? G.variantaCislo(ulozena, v) : '') || '');

  /* Výsledek kroku do zak.pdOdeslani (po variantách, R2) a protokolu.
   * Vrací nové razítko, nebo '' = nic se nezapsalo (zámek mezitím odemčen). */
  /* #857 PN1: kontext záznamu „Pipedrive – nepřeneseno“ (O2, O3, čas serveru). */
  const pn = akce === 'nahled' ? null : await pdNeprenesKontext();
  /* `pnInfo` (#857 PN1): { status, pole } u selhání, {} u úspěchu, false = PN se
   * nevyhodnocuje (rozpracovaný krok). Záznam se zakládá / uzavírá podle stavu
   * kroků PO zápisu — v témž výhradním úseku nad čerstvou kopií (P5, P6). */
  /* KLP3 P2 (MT5): název dealu přečtený v tomto požadavku (null = deal se nečetl). */
  let dealNazevCteny = null;
  const zaznamenej = async (zmena, veta, pnInfo = {}) => {
    const r = await vyhradne('zakazky/z/' + soubor, async () => {
      const zak = await s.cti('z/' + soubor);
      const x = zak && (zak.varianty || []).find((y) => y && y.id === varId);
      if (!x || !x.zamek || x.zamek.kdy !== zamekKdy) return {};   // zámek mezitím odemčen — nic se nepřipisuje
      const rec = pdOdeslaniZaznam(zak[PD_ODESLANI_POLE], deal);
      const e = pdOdeslaniVariantaStav(rec, varId, zamekKdy, true);
      zmena(rec, e);
      /* KLP3 P2: poslední známý název dealu — jen server, jen pro deal, na který zakázka pořád ukazuje. */
      if (dealNazevCteny !== null && G.ctrlPdDealIdNorm(zak.pdDealId) === String(deal)) pdDealNazevZapis(zak, deal, dealNazevCteny);
      zak[PD_ODESLANI_POLE] = rec;
      if (veta) pdProtokol(zak, kdo, veta);
      if (pnInfo && pn) pdNeprenesUdalost(zak, pdNeprenesOdeslaniUdalost(rec, e, varId, zamekKdy, deal, pnInfo), pn, relace);
      const razitko = ULO.uloRazitkoNove();
      zak.uloRazitko = razitko;
      await s.zapis('z/' + soubor, zak);
      return { zak, razitko };
    });
    if (r.zak) await pdRejstrikZapis(s, ULO, vyhradne, r.zak, soubor, r.razitko, String(relace.email || ''));
    if (r.zak) await pdNeprenesZrcadla(soubor, r.zak);   // #857 PN1 (P1: nikdy nehází)
    return r.razitko || '';
  };
  const krokKlic = akce === 'soubor' ? 'soubor' : 'pole';
  if (akce === 'overeni') return overFazi({ relace, s, soubor, varId, zamekKdy, ulozena, deal, kdo, cisloPapir, ULO });

  const strop = akce === 'nahled'
    ? await pdStropCerstvych(relace.email, 'odeslani', PD_DEAL_MAX)
    : await pdStropCerstvych('deal:' + deal, 'odeslani-zapis', PD_ODESLANI_STROP);
  if (!strop) return json({ ok: false, chyba: akce === 'nahled' ? 'Náhled zápisu jste za poslední hodinu spustili příliš často. Zkuste to později.'
    : 'Zápis odeslání do tohoto dealu byl za poslední hodinu zkoušen příliš často.' }, 429);
  /* B235/B236: bez PIPEDRIVE_ZAPIS = ano se do skutečného Pipedrive nic nezapíše. */
  if (akce !== 'nahled' && !pdZapisPovolen()) {
    const razitko = await zaznamenej((rec, e) => { e[krokKlic] = pdOdeslaniKrok('chyba', PD_ZAPIS_VYPNUTY); },
      'Zápis odeslání nabídky do dealu ' + deal + ' se neprovedl: ' + PD_ZAPIS_VYPNUTY);
    return json({ ok: false, stav: 'chyba', chyba: PD_ZAPIS_VYPNUTY, razitko }, 503);
  }
  /* Word: rozbalení a kontrola obsahu až tady — po právech a stropu (dorevize D3), před sítí. */
  let docx = null;
  if (akce === 'soubor') {
    docx = await pdOdeslaniDocx(obsah, G);
    if (docx.chyba) return json({ ok: false, chyba: docx.chyba, ...(docx.vady ? { vady: docx.vady } : {}) }, docx.status);
  }

  const zavolej = volani();
  const varovani = [];
  if (pdRezim() === 'simulator') varovani.push('Odpovídá SIMULÁTOR Pipedrive se smyšlenými daty — nic z toho není skutečné CRM.');
  const selhani = async (status, klic, text, podrobnost = '', extra = {}) => {
    const razitko = await zaznamenej((rec, e) => { e[klic] = pdOdeslaniKrok('chyba', text); },
      'Zápis odeslání nabídky do dealu ' + deal + ' se nepovedl (' + ({ pole: 'údaje dealu', soubor: 'soubor' }[klic]) + '): ' + text,
      /* PN2 #870 (revize Fable 3 N2): odmítnutí kvůli křížení TEST (deal × kalkulace) záznam „nepřeneseno“
       * nezakládá — dohrát by ho nešlo nikdy, dvojici musí opravit člověk (vazba / číslo). */
      extra.pnNe === true ? false : { status, pole: extra.pnPole, jinyZakaznik: extra.pnJiny === true, veta: extra.pnVeta });
    delete extra.pnPole; delete extra.pnJiny; delete extra.pnVeta; delete extra.pnNe;
    return json({ ok: false, stav: 'chyba', chyba: text, ...(podrobnost && podrobnost !== text ? { podrobnost } : {}), razitko, ...extra }, status);
  };

  let pole, dealData;
  try {
    pole = await pdPoleMapa(false, (c, o) => zavolej(c, o));   // PV N2: v časovém rozpočtu
    const ov = await pdDealPatriZakazce(ulozena, deal, { zavolej: (c) => zavolej(c), poleMapa: async () => pole,
      odkaz: pdWebhookOdkaz(soubor, req) }, G);
    if (!ov.ok) return akce === 'nahled' ? json({ ok: false, stav: 'neovereno', chyba: ov.duvod }, 409)
      : selhani(409, krokKlic, ov.duvod, '', { kod: 'neovereno' });
    dealData = ov.deal || await zavolej('/api/v2/deals/' + Number(deal));   // PV N3: deal z ověření odkazem
    if (!dealData || typeof dealData !== 'object') throw new PdChyba('Pipedrive deal zakázky nezná.', 404);
    dealNazevCteny = String(dealData.title == null ? '' : dealData.title);   // KLP3 P2
  } catch (e) {
    if (e instanceof PdChyba) return akce === 'nahled' ? chybaPd(e) : selhani(e.stav === 404 ? 404 : 502, krokKlic, pdProdejChybaVeta(e), e.message);
    throw e;
  }
  /* KLP3 D1: pravidlo TEST i pro odeslání (deal × kalkulace) — před PATCH i souborem. */
  const parTest = pdParTestZapis(ulozena, dealData, G);
  if (parTest) return akce === 'nahled' ? json({ ok: false, stav: 'parTest', kod: 'parTest', chyba: parTest }, 409)
    : selhani(409, krokKlic, parTest, '', { kod: 'parTest', pnNe: true });

  /* Zastavení platí pro zápis I soubor (revize PO R1): ztracený / smazaný deal,
   * cizí číslo nabídky, první tisk dalšímu zákazníkovi (R4). */
  const mapa = (pole && pole.mapa) || {};
  const cnDealu = mapa.cisloNabidky ? pdHodnota(((dealData.custom_fields || {})[mapa.cisloNabidky])).trim() : '';
  const cisloZak = String((typeof G.zakazkaCisloVedouci === 'function' ? G.zakazkaCisloVedouci(ulozena) : ulozena.cislo) || '');
  /* #832 (K70-B3): CN „<naše číslo>.N“ bez varianty N — zastavit s jasnou větou. */
  const chybi = cnDealu ? pdWebhookCisloVariantaChybi(cisloZak, cnDealu, ulozena) : 0;
  const cizi = cnDealu && !chybi && !pdProdejCnSedi(cisloZak, cnDealu, ulozena) ? cnDealu : '';
  const jinyZakaznik = pdOdeslaniJinyZakaznik(ulozena, v, G);
  let zastaveno = pdOdeslaniZastaveni(dealData, cizi, jinyZakaznik) || (chybi ? pdWebhookVariantaChybiText(cnDealu, chybi, cisloZak) : '');
  const rec = ulozena[PD_ODESLANI_POLE] && ulozena[PD_ODESLANI_POLE].deal === deal ? ulozena[PD_ODESLANI_POLE] : null;
  const recTento = rec ? pdOdeslaniVariantaStav(rec, varId, zamekKdy) : null;

  if (akce === 'soubor') {
    if (zastaveno) return selhani(409, 'soubor', zastaveno, '', { kod: 'zastaveno', pnJiny: !!jinyZakaznik, pnVeta: PN_VETA_ZASTAVENO });
    /* R5: Word jde k dealu až po potvrzeném a zapsaném náhledu (údaje dealu). */
    if (!(recTento && recTento.pole && recTento.pole.stav === 'zapsano'))
      return json({ ok: false, kod: 'nejdrivZapis', chyba: 'Word se k dealu přikládá až po potvrzení a zápisu odeslání do Pipedrive.' }, 409);
    return souborKrok({ ulozena, v, deal, cisloPapir, docx, zavolej, zaznamenej, selhani, recTento, G });
  }

  let uzivatele, fazeSeznam;
  try {
    const u = await zavolej('/api/v1/users');
    /* PD2 U6 (a PV N1): uživatel Pipedrive jen aktivní (active_flag). */
    uzivatele = Array.isArray(u) ? u.filter((x) => x && x.active_flag !== false)
      .map((x) => ({ id: x.id, name: String(x.name || '') || ('uživatel Pipedrive ' + x.id), email: x.email })) : undefined;
    const f = await zavolej('/api/v2/stages', { dotaz: { limit: 500 } });
    fazeSeznam = Array.isArray(f) ? f.map((x) => ({ id: x.id, name: x.name, pipeline_id: x.pipeline_id, order_nr: x.order_nr })) : [];
  } catch (e) {
    if (e instanceof PdChyba) return akce === 'zapis' ? selhani(e.stav === 404 ? 404 : 502, 'pole', pdProdejChybaVeta(e), e.message) : chybaPd(e);
    throw e;
  }

  /* Datum nabídky = datum zámku (nabidkaDatum, DT #745): poznámka i pole „Datum nabídky“ (#763). */
  const datum = typeof G.nabidkaDatum === 'function' ? G.nabidkaDatum(ulozena, v) : String(v.zamek.datumNabidky || '');
  const podklad = pdOdeslaniStrany(ulozena, v, G, JEKLY, datum);
  if (podklad.chyba) return json({ ok: false, chyba: podklad.chyba }, 409);
  /* PD2: kontakty zákazníka jen do prázdných polí — osoby dohledá server (U1, U2). */
  const definice = pdOdeslaniDefinice(POLE_DEALU);
  const dohl = await pdDohledej(definice, podklad.strany, pole, dealData, (c, o) => zavolej(c, o));
  const z = pdZamyslenyZapis(definice, podklad.strany, pole,
    { uzivatele, mena: 'CZK', deal: dealData, dohledano: dohl.dohledano, dnes: pdDnesPraha() }, {}, zdroje);
  /* #895: zakázka bez čísla OPR / OVP — nezapíše se nic (ani poznámka a Word). */
  if (!zastaveno && z.zastaveno) zastaveno = 'Z' + z.zastaveno.slice(1);
  const faze = pdOdeslaniFaze(fazeSeznam, dealData, pdOdeslaniFazeKonfigurace(), pdFazeNajdi);
  /* R3 (doporučení revize, rozhodne J. V. #765): prodaná zakázka nebo vyhraný
   * deal — hodnotu ani pole krycího listu NEPOSÍLAT (deal nese prodej / SoD),
   * jen poznámka a Word. */
  const prodana = typeof G.prodStav === 'function' && !!G.prodStav(ulozena);
  /* #833 (K70-B4, J. V. 30. 11. 2026): deal ukazuje VŽDY řídící variantu. Odeslaná
   * ne-řídící varianta zapíše jen poznámku (hodnota, číslo nabídky a krycí list
   * zůstávají z řídící). Řídící se bere z ULOŽENÉ zakázky — prohlížeč ji přepne
   * běžným uložením (volba „Nastavit jako řídící a zapsat“), serveru nic neříká. */
  const ridici = pdOdeslaniRidici(ulozena, G);
  const neRidici = !!ridici && ridici.id !== v.id;
  const ridiciCislo = neRidici ? pdOdeslaniCisloVarianty(ulozena, ridici, G) : '';
  const jenPoznamka = prodana || String(dealData.status || '') === 'won'
    ? (prodana ? 'zakázka je prodaná' : 'deal je vyhraný') + ' — údaje dealu se nemění, zapíše se jen poznámka (a Word)'
    : neRidici ? 'odeslaná varianta není řídící — hodnota, číslo nabídky a krycí list v dealu zůstávají z řídící varianty '
      + ridiciCislo + ', zapíše se jen poznámka (a Word)' : '';
  let patch = z.patch && !jenPoznamka ? JSON.parse(JSON.stringify(z.patch)) : null;
  if (patch && faze.stageId) patch.stage_id = faze.stageId;
  const zmeny = patch ? pdProdejZmeny(patch, dealData) : { patch: null, klice: [], hodnota: false, faze: false };
  if (zmeny.patch && zmeny.patch.status !== undefined) delete zmeny.patch.status;   // stav dealu nikdy (pojistka)
  const radkyVse = z.radky.concat([faze.radek]).map((r) => (jenPoznamka && r.stav === 'zapise'
    ? Object.assign({}, r, { stav: 'ponechano', duvod: jenPoznamka }) : r));
  /* PDE #830: změna měny dealu s vyplněnou hodnotou jen po potvrzení. */
  const zmenaMeny = pdMenaZmena(dealData, zmeny.patch);
  const radky = pdMenaRadky(pdProdejOznacRadky(radkyVse, mapa, zmeny), zmenaMeny);

  /* Poznámka: všechny odeslané varianty s cenou, šachty, zpracovatel, odkaz. */
  const odeslane = (ulozena.varianty || []).filter((x) => x && x.zamek && x.zamek.zamceno === true && PD_ODESLANI_TYPY.includes(x.zamek.typ));
  const varianty = odeslane.map((x) => {
    const p = x.id === v.id ? podklad : pdOdeslaniStrany(ulozena, x, G, JEKLY);
    return { nazev: x.nazev || '', cislo: (typeof G.zamekCisloZobraz === 'function' ? G.zamekCisloZobraz(ulozena, x) : x.zamek.cislo) || '', ridici: x.id === v.id,
      ock: p.strany && p.strany.ock ? p.strany.ock.cena : undefined, proj: p.strany && p.strany.proj ? p.strany.proj.cena : undefined,
      mena: p.strany && (p.strany.ock || p.strany.proj) ? (p.strany.ock || p.strany.proj).mena : 'CZK' };   // PDE #830
  });
  const zpr = v.zamek.zpracovatel && typeof v.zamek.zpracovatel === 'object' ? v.zamek.zpracovatel : null;
  /* OP30 #853: zámku předchází oprava v lhůtě 30 min (záznam odemčení od serveru). */
  const opraveno = typeof G.op30Posledni === 'function' && !!G.op30Posledni(v);
  const poznamkaText = pdOdeslaniPoznamkaText({ cislo: cisloPapir, datum, varianty, sachty: podklad.sachty,
    vypracoval: zpr ? [zpr.titul, zpr.jmeno].filter(Boolean).join(' ') : '', odkaz: pdWebhookOdkaz(soubor, req), znacka: pdPoznamkaZnackaOdeslani(ulozena, G), opraveno });
  const otisk = pdOdeslaniOtisk(deal, dealData.update_time, zmeny.patch, zamekKdy, poznamkaText);
  const zapsanoNazvy = radky.filter((r) => r.posle).map((r) => r.nazev);

  if (akce === 'nahled') {
    /* OP30 #853: který starý Word kalkulátoru se po přiložení nového smaže (jen náhled, nic se nezapisuje). */
    const kopieRec = rec ? pdOdeslaniNorm(rec) : null;
    const eNahled = kopieRec ? pdOdeslaniVariantaStav(kopieRec, varId, zamekKdy, true) : null;
    const smazatWord = (eNahled && eNahled.predchozi ? eNahled.predchozi : [])
      .filter((p) => pdOdeslaniPredchoziKSmazani(p) && pdOdeslaniOp30Odemcen(v, p.zamekKdy)).map((p) => p.nazev);   // revize R5
    return json({ ok: true, op30: opraveno || smazatWord.length ? { opraveno, smazatWord } : null, rezim: pdRezim(), deal: { id: dealData.id, nazev: dealData.title || '', stav: dealData.status || '', faze: dealData.stage_id || null },
      radky, poznamka: poznamkaText, datum, cislo: cisloPapir, otisk, zapisPovolen: pdZapisPovolen(), nicKZapisu: !zmeny.patch, zmenaMeny,
      zastaveno, jenPoznamka, cizi: cizi ? { cislo: cizi } : null,
      neRidici: neRidici ? { ridici: { id: ridici.id, nazev: String(ridici.nazev || ''), cislo: ridiciCislo }, prodana } : null, stav: recTento, poznamkaStav: rec && rec.poznamka ? rec.poznamka : null, varovani });
  }

  /* ---------- ZÁPIS (pole + hodnota + fáze, pak poznámka) ---------- */
  if (zastaveno) return selhani(409, 'pole', zastaveno, '', { kod: 'zastaveno', pnJiny: !!jinyZakaznik, pnVeta: PN_VETA_ZASTAVENO });
  if (otiskKlienta !== otisk)
    return json({ ok: false, kod: 'zmeneno', chyba: 'Deal v Pipedrive nebo podklad zápisu se od náhledu změnil — nic se nezapsalo. '
      + 'Zobrazte náhled znovu a potvrďte nové hodnoty.' }, 409);
  /* PDE #830: bez potvrzení změny měny se nezapíše nic (ani poznámka). */
  if (!pdMenaPotvrzeno({ potvrzeniMeny }, zmenaMeny)) return json({ ok: false, kod: PD_MENA_KOD, zmenaMeny, chyba: pdMenaChyba(zmenaMeny) }, 409);
  try {
    if (zmeny.patch) await zavolej('/api/v2/deals/' + Number(deal), { metoda: 'PATCH', telo: zmeny.patch });
  } catch (e) {
    if (e instanceof PdChyba) return selhani(e.stav === 504 ? 504 : 502, 'pole', pdProdejChybaVeta(e), e.message, { pnPole: zmeny.klice });
    throw e;
  }
  try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + deal); } catch (e) { /* cache detailu jen zestárne */ }
  const kdyPole = new Date(PD_PRODEJ_HODINY.ted()).toISOString();   // FO: od něj běží lhůta ověření fáze
  /* Poznámka: shodný otisk u téže poznámky = nic; jinak úprava / založení. */
  const notaOtisk = pdPoznamkaOtisk(poznamkaText);
  const notaStara = rec && rec.poznamka ? rec.poznamka : null;
  let nota;
  if (notaStara && notaStara.stav === 'zapsano' && notaStara.id && notaStara.otisk === notaOtisk) nota = { id: notaStara.id, akce: 'beze-zmeny' };
  else {
    try {
      nota = await pdPoznamkaZapisDruhu(deal, notaStara && notaStara.id ? notaStara.id : null, pdPoznamkaObsah(poznamkaText), ulozena,
        (c, o) => zavolej(c, o), PD_POZNAMKA_DRUH_ODESLANI);
    } catch (e) {
      if (!(e instanceof PdChyba)) throw e;
      nota = { chyba: pdProdejChybaVeta(e) };
    }
  }
  /* FO #842 (vzor #826): fáze posunutá DOPŘEDU se ověří čtením dealu (automatizace
   * ji může vrátit) — do hlášení „zapsáno“ nejde, dokud ověření neskončí. */
  const fazeCil = zmeny.patch && zmeny.faze ? pdProdejFazeCil(zmeny.patch.stage_id, fazeSeznam) : null;
  if (fazeCil) fazeCil.deal = String(deal);
  const fazeNazev = faze.radek.nazev;
  const hlaseno = fazeCil ? zapsanoNazvy.filter((n) => n !== fazeNazev) : zapsanoNazvy;
  const veta = 'Zápis odeslání nabídky ' + cisloPapir + ' do dealu ' + deal + ': '
    + (zapsanoNazvy.length ? 'zapsáno — ' + zapsanoNazvy.map((n) => (fazeCil && n === fazeNazev ? n + ' (ověří se čtením dealu)' : n)).join(', ') : jenPoznamka ? 'údaje dealu beze změny (' + jenPoznamka.split(' — ')[0] + ')' : 'deal už měl všechny hodnoty, nic se neměnilo')
    + (nota.chyba ? '; poznámka se nezapsala: ' + nota.chyba : nota.akce === 'beze-zmeny' ? '' : '; poznámka ' + (nota.akce === 'upraveno' ? 'upravena' : 'založena'));
  const razitko = await zaznamenej((rec2, e) => {
    e.pole = pdOdeslaniKrok('zapsano', '', {}, kdyPole);
    if (fazeCil) e.faze = fazeCil; else delete e.faze;
    rec2.poznamka = nota.chyba ? pdOdeslaniKrok('chyba', nota.chyba, notaStara && notaStara.id ? { id: notaStara.id } : {})
      : pdOdeslaniKrok('zapsano', '', { id: nota.id, otisk: notaOtisk });
  }, veta);
  if (nota.chyba) varovani.push('Poznámka se k dealu nezapsala (' + nota.chyba + ') — údaje dealu zapsané jsou, poznámku jde zkusit znovu.');
  return json({ ok: true, stav: 'zapsano', zapsano: hlaseno, poznamka: nota.chyba ? 'chyba' : nota.akce, razitko, varovani,
    ...(fazeCil ? { faze: 'overuje', overeniZaMs: PD_PRODEJ_OVERENI_PRVNI_MS } : {}) });
}

/* FO #842 (K71-I1, J. V. 1. 12. 2026): ověření fáze dealu po zápisu odeslání —
 * týž mechanismus jako po zápisu prodeje (#826, functions/pd_prodej.mjs overFazi):
 * jen čtení dealu ze záznamu zápisu, verdikt pdProdejFazeVerdikt (lhůta 8 s od
 * zápisu podle času serveru), text J. V., strop, po změně vazby 409 jinyDeal.
 * Změna verdiktu jde do stavu varianty (zak.pdOdeslani) a protokolu; stejný
 * verdikt podruhé se nepíše. */
async function overFazi({ relace, s, soubor, varId, zamekKdy, ulozena, deal, kdo, cisloPapir, ULO }) {
  const pn = await pdNeprenesKontext();   // #857 PN1
  const rec = pdOdeslaniNorm(ulozena[PD_ODESLANI_POLE]);
  const e = rec ? pdOdeslaniVariantaStav(rec, varId, zamekKdy) : null;
  /* faze drží očista (pdOdeslaniNorm) jen u zapsaných údajů dealu — chyba zápisu ji zahodí. */
  const fz = e ? pdOdeslaniFazeOciste(e.faze) : null;
  if (!fz) return json({ ok: false, chyba: 'Fáze dealu se neověřuje — zápis odeslání do Pipedrive fázi nepřesouval.' }, 409);
  /* Vazba na deal se od zápisu změnila — verdikt o jiném dealu se nevynáší (vzor revize Fable N1). */
  if (fz.deal !== String(deal) || rec.deal !== String(deal))
    return json({ ok: false, kod: 'jinyDeal', chyba: 'Zakázka je od zápisu odeslání navázaná na jiný deal — fázi původního dealu už kalkulátor neověřuje. Zapište odeslání znovu.' }, 409);
  if (!await pdStropCerstvych(relace.email, 'odeslani-overeni', PD_DEAL_MAX))
    return json({ ok: false, chyba: 'Ověření fáze jste za poslední hodinu spustili příliš často. Zkuste to později.' }, 429);
  let dealNyni;
  try { dealNyni = await volani()('/api/v2/deals/' + Number(deal)); }
  catch (x) { if (x instanceof PdChyba) return chybaPd(x); throw x; }
  const zapsano = Date.parse(e.pole.kdy || '');
  const uplynulo = Number.isFinite(zapsano) ? PD_PRODEJ_HODINY.ted() - zapsano : PD_PRODEJ_OVERENI_MS;
  const verdikt = pdProdejFazeVerdikt(fz, dealNyni, uplynulo);
  if (verdikt === 'overuje') return json({ ok: true, faze: 'overuje', dalsiZaMs: pdProdejFazeDalsi(uplynulo) });
  const odpoved = (razitko) => json({ ok: true, faze: verdikt, razitko: razitko || '',
    ...(verdikt === 'vracena' ? { upozorneni: PD_PRODEJ_FAZE_VRACENA } : {}) });
  if (verdikt === fz.stav) return odpoved('');
  const fazeVDealu = dealNyni && dealNyni.stage_id != null ? String(Number(dealNyni.stage_id)) : '?';
  const veta = 'Ověření fáze dealu ' + deal + ' po zápisu odeslání nabídky ' + cisloPapir + ': ' + (verdikt === 'vracena'
    ? PD_PRODEJ_FAZE_VRACENA + ' (fáze v dealu ' + fazeVDealu + ', zapsaná ' + fz.cil + ').'
    : 'fáze zůstala (' + fazeVDealu + ').');
  const r = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    const x = zak && (zak.varianty || []).find((y) => y && y.id === varId);
    if (!x || !x.zamek || x.zamek.kdy !== zamekKdy) return {};   // zámek mezitím odemčen
    const rec2 = pdOdeslaniNorm(zak[PD_ODESLANI_POLE]);
    const e2 = rec2 && rec2.deal === String(deal) ? pdOdeslaniVariantaStav(rec2, varId, zamekKdy) : null;
    /* Mezitím nový zápis (jiný čas / cíl) nebo zápis bez fáze — nic se nepřipisuje. */
    if (!e2 || !e2.pole || e2.pole.stav !== 'zapsano' || e2.pole.kdy !== e.pole.kdy || !e2.faze || Number(e2.faze.cil) !== fz.cil) return {};
    e2.faze = Object.assign(pdOdeslaniFazeOciste(e2.faze) || fz, { stav: verdikt, kdy: new Date(PD_PRODEJ_HODINY.ted()).toISOString() });
    zak[PD_ODESLANI_POLE] = rec2;
    pdProtokol(zak, kdo, veta);
    /* #857 PN1 (P3): fáze vrácená = záznam „faze / vracena“; ověřená uzavře záznam fáze. */
    pdNeprenesUdalost(zak, verdikt === 'vracena'
      ? { zaloz: { druh: 'faze', duvod: 'vracena', varianta: varId, zamekKdy, deal: String(deal), veta: PD_PRODEJ_FAZE_VRACENA } }
      : { uzavri: [{ druh: 'faze', varianta: varId, zamekKdy }] }, pn, relace);
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko };
  });
  if (r.zak) await pdRejstrikZapis(s, ULO, vyhradne, r.zak, soubor, r.razitko, String(relace.email || ''));
  if (r.zak) await pdNeprenesZrcadla(soubor, r.zak);   // #857 PN1
  return odpoved(r.razitko);
}

/* #857 PN1: záznam „Pipedrive – nepřeneseno“ podle stavu kroků odeslání PO zápisu.
 *   · údaje dealu „chyba“ → záznam (důvod podle HTTP stavu: 502 spojení, 504 časový
 *     limit, 409 odmítnuto serverem — zastaveno, neověřená vazba);
 *   · údaje dealu „zapsano“, ale poznámka nebo Word „chyba“ / „zahajeno“ → „castecne“ (P3);
 *   · jinak (vše, co se zapisovalo, je zapsané) → uzavře otevřený záznam odeslání
 *     téže varianty × zámku (P5: rozhoduje server, klient nic neposílá).
 * Vypnutý zápis (O2) záznam nezaloží — kontext PN je pak neaktivní. */
/* N5: věta záznamu při zastavení serverem — pevná, bez názvu zákazníka a cizího čísla. */
export const PN_VETA_ZASTAVENO = 'Server zápis zastavil (ztracený nebo smazaný deal, cizí číslo nabídky v dealu nebo chybějící varianta).';
export function pdNeprenesOdeslaniUdalost(rec, e, varId, zamekKdy, deal, info = {}) {
  /* N5: nabídka jen pro dalšího zákazníka — deal vede řídící, záznam nevzniká. */
  if (info.jinyZakaznik) return {};
  const zaklad = { druh: 'odeslani', varianta: varId, zamekKdy, deal: String(deal || '') };
  if (e && e.pole && e.pole.stav === 'chyba')
    return { zaloz: Object.assign({}, zaklad, { duvod: NP.pdNeprenesDuvodZeStavu(info.status), veta: info.veta || e.pole.duvod || '',
      pole: Array.isArray(info.pole) ? info.pole : [] }) };
  if (e && e.pole && e.pole.stav === 'zapsano') {
    const nota = rec && rec.poznamka && rec.poznamka.stav === 'chyba' ? rec.poznamka : null;
    const word = e.soubor && (e.soubor.stav === 'chyba' || e.soubor.stav === 'zahajeno') ? e.soubor : null;
    if (nota || word) return { zaloz: Object.assign({}, zaklad, { duvod: 'castecne',
      veta: nota ? 'Údaje dealu jsou zapsané, poznámka k dealu ne: ' + (nota.duvod || 'zápis se nepovedl')
        : 'Údaje dealu jsou zapsané, Word se k dealu nepřiložil' + (info.veta ? ': ' + info.veta : word.duvod ? ': ' + word.duvod : '.') }) };
    return { uzavri: [{ druh: 'odeslani', varianta: varId, zamekKdy }] };
  }
  return {};
}

/* #857 PN1 (O4): „Nezapisovat“ — stopa kdo/kdy u zakázky a věta do protokolu.
 * Do Pipedrive nic, záznam nevznikne; odvozený spouštěč „nerozhodnuto“ se pak
 * pro tento zámek nepočítá. Smí, kdo smí zapsat odeslání. */
async function odmitniZapis({ relace, s, soubor, varId, zamekKdy, v, ULO, G }) {
  const kdo = String(relace.jmeno || relace.email || '');
  const pn = await pdNeprenesKontext();
  const cislo = String((typeof G.zamekCisloZobraz === 'function' ? G.zamekCisloZobraz({ varianty: [v] }, v) : v.zamek.cislo) || '');
  const r = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    const x = zak && (zak.varianty || []).find((y) => y && y.id === varId);
    if (!x || !x.zamek || x.zamek.kdy !== zamekKdy) return {};
    pdNeprenesUdalost(zak, { stopa: { druh: 'nezapisovat', varianta: varId, zamekKdy } }, pn, relace);
    pdProtokol(zak, kdo, 'Odeslání nabídky ' + (cislo || '') + ' se do Pipedrive nezapisuje — zvoleno „Nezapisovat“.');
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko };
  });
  if (!r.zak) return json({ ok: false, kod: 'zamekNeulozen', chyba: 'Odeslaná nabídka se mezitím změnila (odemčení) — nic se nezapsalo.' }, 409);
  await pdRejstrikZapis(s, ULO, vyhradne, r.zak, soubor, r.razitko, String(relace.email || ''));
  await pdNeprenesZrcadla(soubor, r.zak);
  return json({ ok: true, stav: 'odmitnuto', razitko: r.razitko });
}

/* #833: řídící varianta uložené zakázky (ridiciVarianta z jádra) a číslo varianty
 * jako v dialozích (variantaCisloDialog, #825). */
export function pdOdeslaniRidici(zak, G = globalThis) {
  const vs = zak && Array.isArray(zak.varianty) ? zak.varianty.filter((x) => x && typeof x === 'object') : [];
  if (!vs.length) return null;
  return typeof G.ridiciVarianta === 'function' ? G.ridiciVarianta({ varianty: vs }) : (vs.find((x) => x.ridici) || vs[0]);
}
export function pdOdeslaniCisloVarianty(zak, x, G = globalThis) {
  return String((typeof G.variantaCisloDialog === 'function' ? G.variantaCisloDialog(zak, x)
    : typeof G.variantaCislo === 'function' ? G.variantaCislo(zak, x) : '') || '');
}

/* ---------- SOUBOR NABÍDKY K DEALU ---------- */
async function souborKrok({ ulozena, v, deal, cisloPapir, docx, zavolej, zaznamenej, selhani, recTento, G }) {
  const datum = typeof G.nabidkaDatum === 'function' ? G.nabidkaDatum(ulozena, v) : String(v.zamek.datumNabidky || '');
  const nazev = pdOdeslaniNazevSouboru(cisloPapir, datum);
  const velikost = docx.data.length;
  const tento = recTento ? recTento.soubor : null;
  if (tento && tento.stav === 'zapsano') {
    /* Revize OP30 R4: starý Word, jehož smazání se nepovedlo (chyba), jde zkusit znovu. */
    const sm = pdOdeslaniPredchoziOciste(recTento && recTento.predchozi).some(pdOdeslaniPredchoziKSmazani)
      ? await smazPredchozi({ v, deal, zaznamenej, recTento }) : { odpoved: {} };
    return json({ ok: true, stav: 'zapsano', uz: true, nazev: tento.nazev || nazev, ...(sm.razitko ? { razitko: sm.razitko } : {}), ...sm.odpoved });
  }
  try {
    /* Revize PO R2: shodu názvu a velikosti u dealu hledat VŽDY před nahráním
     * (nepotvrzený pokus, jiná varianta téhož čísla, nové odeslání po odemčení) —
     * Pipedrive nemá klíč idempotence. Čte se prvních 100 souborů dealu (B280). */
    const seznam = await zavolej('/api/v1/deals/' + Number(deal) + '/files', { dotaz: { limit: 100 } });
    /* OP30 #853: starý Word téhož čísla a dne (stejný název, případně velikost) za nový nepovažovat. */
    const stare = new Set(pdOdeslaniPredchoziOciste(recTento && recTento.predchozi).map((p) => p.id));
    const shoda = (Array.isArray(seznam) ? seznam : []).find((f) => f && !stare.has(Number(f.id))
      && String(f.name || f.file_name || '') === nazev && Number(f.file_size) === velikost);
    if (shoda) {
      const razitko = await zaznamenej((r, e) => { e.soubor = pdOdeslaniKrok('zapsano', '', { id: Number(shoda.id) || undefined, nazev, velikost }); },
        'Soubor nabídky ' + nazev + ' u dealu ' + deal + ' už je — označeno jako přiložené');
      const sm = await smazPredchozi({ v, deal, zaznamenej, recTento });
      return json({ ok: true, stav: 'zapsano', uz: true, nazev, razitko: sm.razitko || razitko, ...sm.odpoved });
    }
  } catch (e) {
    if (e instanceof PdChyba) return selhani(e.stav === 504 ? 504 : 502, 'soubor', pdProdejChybaVeta(e), e.message);
    throw e;
  }
  /* R9: bez zapsaného stavu „zahájeno“ se nenahrává (zámek mezitím odemčen). */
  const zahajeno = await zaznamenej((r, e) => { e.soubor = pdOdeslaniKrok('zahajeno', '', { nazev, velikost }); }, '', false);
  if (!zahajeno) return json({ ok: false, kod: 'zamekNeulozen', chyba: 'Odeslaná nabídka se mezitím změnila (odemčení) — Word se nepřiložil.' }, 409);
  let vysl;
  try {
    const f = new FormData();
    f.append('file', new Blob([docx.data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), nazev);
    f.append('deal_id', String(Number(deal)));
    vysl = await zavolej('/api/v1/files', { metoda: 'POST', formular: f }, PD_ODESLANI_SOUBOR_MS);
  } catch (e) {
    if (e instanceof PdChyba) return selhani(e.stav === 504 ? 504 : 502, 'soubor', e.stav === 413 ? 'Pipedrive soubor odmítl jako příliš velký — přiložte ho k dealu ručně.' : pdProdejChybaVeta(e), e.message);
    throw e;
  }
  const id = vysl && Number(vysl.id);
  const razitko = await zaznamenej((r, e) => { e.soubor = pdOdeslaniKrok('zapsano', '', { id: Number.isInteger(id) && id > 0 ? id : undefined, nazev, velikost, nahrano: true }); },
    'Soubor nabídky ' + nazev + ' přiložen k dealu ' + deal);
  const sm = await smazPredchozi({ v, deal, zaznamenej, recTento });
  return json({ ok: true, stav: 'zapsano', nazev, razitko: sm.razitko || razitko, ...sm.odpoved });
}

/* ---------- STARÝ WORD PO OPRAVĚ V LHŮTĚ (OP30 #853, J. V. 1. 12. 2026; mez B290) ----------
 * Až PO přiložení nového Wordu: smaže se JEN soubor, který kalkulátor sám nahrál
 * k předchozímu zámku téže varianty (uložené id v `predchozi[]`, `nahrano`),
 * a jen když ten zámek skončil opravou v lhůtě (odemceni[].op30). Před smazáním
 * se detail souboru přečte a musí sedět deal, název, velikost a aktivní stav
 * (pdOdeslaniPredchoziPosud); cizí ani změněný soubor se nemaže. Chyba mazání
 * nový Word nevrací — jen se zapíše (stav „chyba“, protokol) a ohlásí. */
async function smazPredchozi({ v, deal, zaznamenej, recTento }) {
  const cekaji = pdOdeslaniPredchoziOciste(recTento && recTento.predchozi).filter(pdOdeslaniPredchoziKSmazani);
  if (!cekaji.length) return { odpoved: {} };
  const zavolej = volani();
  const vysledky = [];
  for (const p of cekaji) {
    let stav = 'ponechano', duvod = '';
    try {
      let f = null;
      try { f = await zavolej('/api/v1/files/' + Number(p.id)); }
      catch (e) { if (!(e instanceof PdChyba && e.stav === 404)) throw e; }
      duvod = f ? pdOdeslaniPredchoziPosud(p, f, deal, v) : 'soubor v Pipedrive už není';
      if (!duvod) {
        try { await zavolej('/api/v1/files/' + Number(p.id), { metoda: 'DELETE' }); stav = 'smazano'; }
        /* Revize R4: 404 / 410 = soubor mezitím zmizel (souběh, ruční smazání) — „už není“, ne chyba. */
        catch (e) { if (!(e instanceof PdChyba && (e.stav === 404 || e.stav === 410))) throw e; duvod = 'soubor v Pipedrive už není'; }
      }
    } catch (e) {
      if (!(e instanceof PdChyba)) throw e;
      stav = 'chyba'; duvod = pdProdejChybaVeta(e);
    }
    vysledky.push({ id: p.id, nazev: p.nazev, stav, duvod });
  }
  const kdy = new Date().toISOString();
  const veta = vysledky.map((x) => 'Starý Word ' + x.nazev + ' (soubor ' + x.id + ') u dealu ' + deal + ': '
    + (x.stav === 'smazano' ? 'smazán (oprava v lhůtě 30 min)' : x.stav === 'chyba' ? 'smazání se nepovedlo — ' + x.duvod : 'ponechán — ' + x.duvod)).join('; ');
  const razitko = await zaznamenej((r, e) => {
    e.predchozi = pdOdeslaniPredchoziOciste(e.predchozi).map((p) => {
      const x = vysledky.find((y) => y.id === p.id);
      /* Revize R4: zapsané „smazano“ (souběžný krok) se nepřepisuje. */
      return x && p.stav !== 'smazano' ? Object.assign({}, p, { stav: x.stav, kdy, ...(x.duvod ? { duvod: x.duvod } : {}) }) : p;
    });
  }, veta);
  const smazano = vysledky.filter((x) => x.stav === 'smazano').map((x) => x.nazev);
  const nesmazano = vysledky.filter((x) => x.stav !== 'smazano').map((x) => ({ nazev: x.nazev, duvod: x.duvod }));
  return { razitko, odpoved: { stareWordy: { smazano, nesmazano } } };
}

export const config = { path: '/api/pd/odeslani' };
