/* Vazba kalkulace na deal z webhooku — V pořádku / Zrušit vazbu / Vazba je
 * chybná (K40c #581, rozhodnutí J. V. 11. 11. 2026, oddíl PW #553).
 *
 * POST /api/pd/vazba  { soubor, akce: 'potvrdit' | 'zrusit' | 'chybna', razitko? }
 * POST /api/pd/vazba  { soubor, akce: 'navazat-nahled', deal }          (NAV-A #835 krok A)
 *   → 200 { ok, rezim, deal: { id, nazev, stav, organizace }, cn: { dnes, nove, sedi, chybi },
 *           odkaz: { dnes: 'prazdne' | 'nas', nove }, odmitnuty, otisk, zapisPovolen, varovani }
 * POST /api/pd/vazba  { soubor, akce: 'navazat', deal, otisk, prepisCn, odmitnutyPresto?, prepojitZ? }
 *   → 200 { ok, akce, soubor, razitko, deal, zapsano: { odkaz, cn }, varovani, stary? }
 *   NAV-B (#835 krok B): zakázka s jiným dealem nebo živou vazbou = PŘEPOJENÍ — náhled
 *   vrátí typ 'prepojeni', stary { id, stav, odkaz, nove } a zakazka { odeslana, prodana,
 *   sod }; potvrzení musí nést echo prepojitZ = starý deal (jinak 409 'prepojeni').
 *   Prodanou (i po tisku SoD, s odemčeným prodejem) přepojí administrátor i vedoucí
 *   obchodu (J. V. 1. 12. 2026); náhled upozorní, že prodej je třeba zapsat znovu.
 *   403 jiná role než administrátor / vedoucí obchodu, vyhraný deal jiný než administrátor,
 *   409 zakázka má jiný deal nebo živou vazbu, deal obsazený, ztracený / smazaný, odmítnutý
 *   bez výslovného souhlasu, změna od náhledu (kod 'zmeneno'), 429 strop,
 *   503 napojení nenastavené / PIPEDRIVE_ZAPIS vypnutý (navázání se pak NEPOVOLÍ),
 *   502/504 chyba Pipedrive (nic se nezapsalo, jde opakovat).
 *   → 200 { ok, akce, soubor, razitko, odkazVDealu?: 'smazano' | 'cizi' | 'prazdne' | 'nezjisteno', varovani: [...] }
 *   400 neplatný požadavek, 401 nepřihlášen, 403 cizí původ / „V pořádku“ jiný
 *   než administrátor / „Zrušit vazbu“ bez práva, 404 zakázka neexistuje, 409 vazba už neplatí / razítko nesedí.
 *
 *   potvrdit  JEN ADMINISTRÁTOR NEBO VEDOUCÍ OBCHODU (RA #723, J. V. 23. 11.;
 *             vedoucí od NAV-A #835, J. V. 30. 11. 2026; ostatním 403 — i autorovi
 *             zakázky), jen stav „ceka“,
 *   chybna    každý přihlášený: příznak `nahlaseno = { kdo, kdy }` z relace,
 *             autor a administrátor ho vidí v upozornění a v Přehledu nabídek,
 *   zrusit    jen AUTOR ZAKÁZKY (autor z ULOŽENÉ verze = e-mail relace) nebo
 *             ADMINISTRÁTOR — pojistka proti cizímu dealu (překlep v čísle
 *             nabídky): smaže pdDealId, pdStav, pdZadani a index
 *             pd_webhook/deal:<id>, deal přidá do pdDealyOdmitnute (strop 50;
 *             další webhook dostane 409), z dealu smaže NÁŠ odkaz na kalkulaci
 *             (cizí hodnota zůstane). Doplněné údaje hlavičky a krycího listu
 *             se NEVRACEJÍ (rozhodnutí J. V. 11. 11.). Chyba Pipedrive zrušení
 *             nezastaví — vrátí varování a zapíše se do protokolu.
 * Vše se zapisuje do protokolu zakázky. Zamčené varianty se nemění (vazba je
 * v hlavičce zakázky, mimo data variant). */
import { pdDealNazevZapis } from '../lib/pd_overeni.mjs';   // KLP3 D1
import { uloziste, json, vyhradne } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import {
  pdPristup, pdNastaveno, pdZavolej, PdChyba, pdStropCerstvych, PD_CACHE_ULOZISTE, pdRezim, pdZapisPovolen, PD_ZAPIS_VYPNUTY, PD_DEAL_MAX,
} from '../lib/pipedrive.mjs';
import { pdHodnota } from '../lib/pd_mapa.mjs';
import { pdPoleMapa } from './pd_pole.mjs';
import { pdWebhookOdkaz, pdWebhookHlavicka, PD_WEBHOOK_ULOZISTE } from '../lib/pd_webhook.mjs';
import {
  pdVazbaNorm, pdVazbaZiva, pdVazbaSmiMenit, pdVazbaSmiPotvrdit, pdVazbaSmiNavazat, pdOdmitnuteNorm, pdRejstrikZapis, pdProtokol, pdPoleText,
  PD_ODMITNUTE_MAX,
} from '../lib/pd_vazba.mjs';
import {
  pdNavazaniKontrolaZakazky, pdNavazaniKontrolaDealu, pdNavazaniObsazeno, pdNavazaniCn, pdNavazaniPatch, pdNavazaniOtisk,
  pdNavazaniOdmitnuty, pdNavazaniProtokol, pdNavazaniKontrolaPoZapisu, PD_NAVAZANI_STROP_DEAL, PD_NAVAZANI_DEAL_TVAR, PD_NAVAZANI_CELKEM_MS,
  pdPrepojeniPosud, pdPrepojeniOdkazStary, pdPrepojeniVycisti, pdPrepojeniProtokol, PD_PREPOJENI_STARY_TEXT,
  pdOdpojeniKandidat, pdOdpojeniPrazdna, pdOdpojeniNedotcena, pdOdpojeniProtokol,
} from '../lib/pd_navazani.mjs';
import { pdNeprenesZapisUdalosti } from '../lib/pd_neprenes.mjs';   // #857 PN1 (U4)
import { cdTestSkryto, cdTestOdmitni } from '../lib/cd_viditelnost.mjs';   // #868 (M3): kalkulace TEST jen administrátorovi

const SOUBOR_TVAR = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const AKCE = ['potvrdit', 'zrusit', 'chybna'];
const AKCE_NAVAZANI = ['navazat-nahled', 'navazat'];
const AKCE_ODSTRANENI = 'odstraneni-zrusit';
const OTISK_TVAR = /^[0-9a-f]{32}$/;
/* Zrušení sahá do Pipedrive (čtení dealu + PATCH): strop na uživatele (B80 vzor). */
export const PD_VAZBA_MAX = 20;
/* Tvrdý limit jednoho volání Pipedrive (VSD N2 `casLimitMs`): akce z prohlížeče nesmí viset. */
export const PD_VAZBA_CAS_MS = 2500;

/* #857 PN1 (U4, P4): po změně vazby záznamy „Pipedrive – nepřeneseno“ starého dealu
 * zrušit s pevným důvodem; pro nový deal běží lhůta 30 min znovu (od teď, čas
 * serveru) — záznam vznikne až odvozeně. Zapíše jen při skutečné změně záznamu. */
async function pnPoVazbe(s, ULO, soubor, relace) {
  return pdNeprenesZapisUdalosti({ s, ULO, soubor, relace,
    rejstrik: (zak, razitko) => pdRejstrikZapis(s, ULO, vyhradne, zak, soubor, razitko, String(relace.email || '')) }, () => ({}));
}

const PD_VAZBA_TELO_MAX = 16384;   // #911 bod 3 (#928 SA6)

export default async (req) => {
  const { chyba, relace } = await pdPristup(req, { bezPrava: true });
  if (chyba) return chyba;
  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte POST.' }, 405);
  let telo;
  /* #911 bod 3 (#928 SA6): vlastní strop těla jako pd_zakaznik — tělo nese jen
   * pár krátkých polí; dřív drželo jen limit Netlify (6 MB). */
  if (Number(req.headers.get('content-length') || 0) > PD_VAZBA_TELO_MAX) return json({ ok: false, chyba: 'Požadavek je příliš velký.' }, 413);
  try {
    const text = await req.text();
    if (Buffer.byteLength(text) > PD_VAZBA_TELO_MAX) return json({ ok: false, chyba: 'Požadavek je příliš velký.' }, 413);
    telo = JSON.parse(text || 'null');
  } catch (e) { return json({ ok: false, chyba: 'Neplatný JSON.' }, 400); }
  if (!telo || typeof telo !== 'object' || Array.isArray(telo)) return json({ ok: false, chyba: 'Neplatný požadavek.' }, 400);
  const soubor = typeof telo.soubor === 'string' ? telo.soubor : '';
  const akce = typeof telo.akce === 'string' ? telo.akce : '';
  if (!SOUBOR_TVAR.test(soubor) || !(AKCE.includes(akce) || AKCE_NAVAZANI.includes(akce) || akce === AKCE_ODSTRANENI))
    return json({ ok: false, chyba: 'Chybí zakázka nebo akce.' }, 400);
  /* #868 (MD5, revize FABLE 4 M3): kalkulaci TEST na ostrém webu obsluhuje jen administrátor. */
  if (await cdTestSkryto(relace, soubor, await (await uloziste('zakazky')).cti('z/' + soubor))) return cdTestOdmitni();
  if (AKCE_NAVAZANI.includes(akce)) return navazani(req, relace, telo, soubor, akce);
  if (akce === AKCE_ODSTRANENI) return odstraneniZrus(relace, soubor);
  let ULO;
  try { ({ ULO } = await jadro()); } catch (e) { return jadroChyba(e); }
  const G = globalThis;
  const norm = (x) => G.ctrlPdDealIdNorm(x) || '';
  const s = await uloziste('zakazky');
  const ulozena = await s.cti('z/' + soubor);
  if (!ulozena || typeof ulozena !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  if (typeof telo.razitko === 'string' && telo.razitko && telo.razitko !== ULO.uloRazitko(ulozena))
    return json({ ok: false, chyba: 'Zakázku mezitím někdo uložil — otevřete ji znovu.' }, 409);
  const vazba = pdVazbaZiva(ulozena, norm);
  if (!vazba) return json({ ok: false, chyba: 'Zakázka nemá živou vazbu na deal z webhooku.' }, 409);
  if (akce === 'potvrdit' && vazba.stav !== 'ceka') return json({ ok: false, chyba: 'Vazba už je potvrzená.' }, 409);
  if (akce === 'potvrdit' && !pdVazbaSmiPotvrdit(relace))
    return json({ ok: false, chyba: 'Vazbu na deal potvrzuje jen administrátor nebo vedoucí obchodu. Je-li vazba chybná, použijte „Vazba je chybná“.' }, 403);
  if (akce === 'zrusit' && !pdVazbaSmiMenit(ulozena, relace))
    return json({ ok: false, chyba: 'Vazbu na deal smí zrušit jen autor zakázky nebo administrátor. Použijte „Vazba je chybná“.' }, 403);
  /* #850 (O9): odeslaná kalkulace s číslem z dealu se od dealu odpojí jen administrátorem. */
  const cdZrus = akce === 'zrusit' && typeof G.cdZtrataDealu === 'function' ? G.cdZtrataDealu(ulozena, '') : { tyka: false };
  if (cdZrus.tyka && cdZrus.jenAdmin && relace.role !== 'Administrátor')
    return json({ ok: false, chyba: 'Kalkulace nese číslo z dealu ' + cdZrus.deal + ' a nabídka z ní už odešla — vazbu zruší jen administrátor.' }, 403);

  const kdo = String(relace.jmeno || relace.email || '');
  const varovani = [];
  let odkazVDealu = '';
  const deal = vazba.deal;
  const v = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    const ziva = zak && pdVazbaZiva(zak, norm);
    if (!ziva || ziva.deal !== deal) return { odpoved: json({ ok: false, chyba: 'Vazba se mezitím změnila — otevřete zakázku znovu.' }, 409) };
    const nova = pdVazbaNorm(ziva);
    const ted = new Date().toISOString();
    const cislo = String(pdWebhookHlavicka(JSON.parse(JSON.stringify(zak)), nova.strana).cislo || nova.cislo || '');
    if (akce === 'potvrdit') {
      nova.stav = 'potvrzeno';
      pdProtokol(zak, kdo, 'Vazbu na deal ' + deal + ' (číslo nabídky ' + cislo + ') potvrdil („V pořádku“)');
    } else if (akce === 'chybna') {
      /* Revize K40c N4: nahlášenou vazbu nejde nahlásit znovu (protokol by šlo plnit
       * donekonečna) — kontrola ve výhradním úseku, nad čerstvě přečtenou zakázkou. */
      if (nova.nahlaseno) return { odpoved: json({ ok: false, chyba: 'Vazba už je nahlášená jako chybná.' }, 409) };
      nova.nahlaseno = { kdo: String(relace.email || ''), kdy: ted };
      pdProtokol(zak, kdo, 'Vazbu na deal ' + deal + ' nahlásil jako chybnou — rozhodne autor zakázky nebo administrátor');
    } else {
      nova.stav = 'zruseno';
      delete nova.nahlaseno;
      /* #850 (O9): neodeslaná kalkulace s číslem z dealu → štítek „k odstranění“ (číslo se uvolní smazáním). */
      const cdZ = typeof G.cdZtrataDealu === 'function' ? G.cdZtrataDealu(zak, '') : { tyka: false };
      delete zak.pdDealId; delete zak.pdStav; delete zak.pdZadani;
      zak.pdDealyOdmitnute = pdOdmitnuteNorm((zak.pdDealyOdmitnute || []).concat([deal])).slice(-PD_ODMITNUTE_MAX);
      if (cdZ.tyka && cdZ.kOdstraneni)
        zak.kOdstraneni = { kdo: String(relace.email || ''), kdy: ted, deal: cdZ.deal, duvod: 'číslo z dealu ' + cdZ.deal + ', vazba zrušena' };
      pdProtokol(zak, kdo, 'Vazbu na deal ' + deal + ' zrušil; deal je u kalkulace odmítnutý (webhook ho znovu nenaváže); '
        + 'náš odkaz v dealu se maže po zápisu; údaje doplněné webhookem zůstaly: ' + (pdPoleText(nova.doplneno) || 'žádné')
        + (cdZ.tyka ? (cdZ.kOdstraneni ? '; kalkulace nese číslo z dealu ' + cdZ.deal + ' — označena „k odstranění“ (číslo se uvolní smazáním)'
          : '; kalkulace nese číslo z dealu ' + cdZ.deal + ' a nabídka z ní odešla — číslo na papíře zůstává') : ''));
    }
    zak.pdVazbaWebhook = nova;
    zak.upravil = String(relace.email || '');
    if (relace.jmeno) zak.upravilJmeno = String(relace.jmeno); else delete zak.upravilJmeno;
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko };
  });
  if (v.odpoved) return v.odpoved;
  await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
  /* ODKAZ V DEALU (jen zrušení): AŽ PO úspěšném zápisu zakázky (revize K40c N3)
   * a jen když v něm je odkaz na TUTO kalkulaci. Chyba Pipedrive zrušení
   * nezastaví — varování a dodatečný záznam v protokolu. */
  if (akce === 'zrusit') {
    odkazVDealu = 'nezjisteno';
    try {
      if (!pdNastaveno()) throw new PdChyba('Napojení na Pipedrive není nastavené.', 503);
      if (!(await pdStropCerstvych(relace.email, 'vazba', PD_VAZBA_MAX))) throw new PdChyba('Strop volání Pipedrive za hodinu.', 429);
      const pole = await pdPoleMapa();
      const hash = pole.mapa.odkazKalkulace;
      if (!hash) throw new PdChyba('V Pipedrive chybí pole „Odkaz na kalkulaci“.', 404);
      const d = await pdZavolej('/api/v2/deals/' + Number(deal), { casLimitMs: PD_VAZBA_CAS_MS });
      const ted = d ? pdHodnota((d.custom_fields || {})[hash]).trim() : '';
      if (!d) odkazVDealu = 'prazdne';
      else if (!ted) odkazVDealu = 'prazdne';
      else if (ted !== pdWebhookOdkaz(soubor, req)) odkazVDealu = 'cizi';
      else {
        await pdZavolej('/api/v2/deals/' + Number(deal), { metoda: 'PATCH', telo: { custom_fields: { [hash]: null } }, casLimitMs: PD_VAZBA_CAS_MS });
        odkazVDealu = 'smazano';
        try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + deal); } catch (e) { /* cache jen zestárne */ }
      }
    } catch (e) {
      varovani.push('Odkaz v dealu se nepodařilo ověřit ani smazat: ' + ((e instanceof PdChyba) ? e.message : 'chyba spojení')
        + ' Vazba je přesto zrušená — odkaz v Pipedrive případně smažte ručně.');
    }
  }
  if (odkazVDealu === 'nezjisteno' || odkazVDealu === 'cizi') {
    const d2 = await vyhradne('zakazky/z/' + soubor, async () => {
      const zak = await s.cti('z/' + soubor);
      if (!zak) return {};
      pdProtokol(zak, kdo, 'Odkaz v dealu ' + deal + ' ' + (odkazVDealu === 'cizi' ? 'nese jinou hodnotu — ponechán'
        : 'se nepodařilo smazat (chyba Pipedrive) — smažte ho v Pipedrive ručně'));
      const razitko = ULO.uloRazitkoNove();
      zak.uloRazitko = razitko;
      await s.zapis('z/' + soubor, zak);
      return { zak, razitko };
    });
    if (d2.zak) { v.zak = d2.zak; v.razitko = d2.razitko; await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || '')); }
  }
  if (akce === 'zrusit') {
    const sw = await uloziste(PD_WEBHOOK_ULOZISTE);
    const idx = await sw.cti('deal:' + deal);
    if (idx && idx.soubor === soubor) await sw.smaz('deal:' + deal);
  }
  { const r = await pnPoVazbe(s, ULO, soubor, relace); if (r) v.razitko = r; }   // #857 PN1 (U4)
  return json({ ok: true, akce, soubor, razitko: v.razitko, ...(akce === 'zrusit' ? { odkazVDealu } : {}), varovani });
};

/* Volání Pipedrive v časovém rozpočtu požadavku (vzor prodeje; zápis jde přes
 * pdZavolej — vypínač PIPEDRIVE_ZAPIS, statická pojistka test_bz_pipedrive). */
function volani(konec) {
  return (cesta, volby = {}) => {
    const zbyva = konec - Date.now();
    if (zbyva < 200) throw new PdChyba('Pipedrive neodpověděl včas (časový limit).', 504);
    return pdZavolej(cesta, { ...volby, casLimitMs: Math.min(PD_VAZBA_CAS_MS, zbyva), pokusu: 1 });
  };
}

/* ---------- RUČNÍ NAVÁZÁNÍ NA DEAL (NAV-A #835 krok A) A PŘEPOJENÍ (NAV-B, krok B) ----------
 * Náhled jen ČTE (deal, organizace — jen název; u přepojení i starý deal). Potvrzení:
 * výhradně na deal(y) (týž klíč jako webhook; nový i starý deal vzestupně podle čísla)
 * a pak na zakázku, znovu přečte obojí, porovná otisk, pak JEDEN PATCH nového dealu
 * (odkaz, případně CN) a AŽ PO NĚM zápis vazby do zakázky — chyba Pipedrive tak
 * nenechá vazbu bez odkazu v dealu (riziko R4). Přepojení (revize Fable P1): kontrolní
 * čtení nového dealu a smazání odkazu ve starém dealu jdou AŽ PO zápisu zakázky
 * a rejstříku — obojí jen varování, výsledek se dopíše do protokolu druhým zápisem. */
async function navazani(req, relace, telo, soubor, akce) {
  if (!pdVazbaSmiNavazat(relace))
    return json({ ok: false, chyba: 'Zakázku na deal v Pipedrive ručně navazuje jen administrátor nebo vedoucí obchodu.' }, 403);
  const deal = typeof telo.deal === 'string' || typeof telo.deal === 'number' ? String(telo.deal).trim() : '';
  if (!PD_NAVAZANI_DEAL_TVAR.test(deal)) return json({ ok: false, chyba: 'Číslo dealu musí být kladné celé číslo (jen číslice).' }, 400);
  const otiskKlienta = typeof telo.otisk === 'string' ? telo.otisk : '';
  if (akce === 'navazat' && !OTISK_TVAR.test(otiskKlienta))
    return json({ ok: false, chyba: 'Chybí potvrzení náhledu — nejdřív zobrazte, co se zapíše.' }, 400);
  if (!pdNastaveno()) return json({ ok: false, chyba: 'Napojení na Pipedrive není nastavené — navázat nejde.' }, 503);
  /* Bez PIPEDRIVE_ZAPIS = ano se navázání nepovolí (vazba bez odkazu v dealu = R4). */
  if (akce === 'navazat' && !pdZapisPovolen()) return json({ ok: false, chyba: PD_ZAPIS_VYPNUTY + ' Navázání se proto neprovedlo.' }, 503);
  let ULO;
  try { ({ ULO } = await jadro()); } catch (e) { return jadroChyba(e); }
  const G = globalThis;
  const norm = (x) => G.ctrlPdDealIdNorm(x) || '';
  const s = await uloziste('zakazky');
  const prvni = await s.cti('z/' + soubor);
  if (!prvni || typeof prvni !== 'object') return json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404);
  const pos0 = pdPrepojeniPosud(prvni, deal, relace, norm, G);
  const k0 = pos0.odmitnuti || null;
  if (k0 && k0.kod === 'uzNavazano') {
    /* N1: už navázaná zakázka bez rejstříku deal → soubor (pád zápisu rejstříku) —
     * doplnit, ať ji webhook najde podle dealu. Jen když je rejstřík prázdný. */
    try {
      const sw0 = await uloziste(PD_WEBHOOK_ULOZISTE);
      await vyhradne(PD_WEBHOOK_ULOZISTE + '/deal:' + deal, async () => {
        if (!(await sw0.cti('deal:' + deal))) {
          await sw0.zapis('deal:' + deal, { soubor, kdy: new Date().toISOString() });
          k0.chyba += ' Chybějící rejstřík deal → kalkulace byl doplněn.';
        }
      });
    } catch (e) { /* rejstřík zůstane chybět — hláška beze změny */ }
  }
  if (k0) return json({ ok: false, chyba: k0.chyba, ...(k0.kod ? { kod: k0.kod } : {}) }, k0.status);
  const stary0 = pos0.rezim === 'prepojeni' ? pos0.stary : '';
  if (!(await pdStropCerstvych(relace.email, 'navazani', PD_VAZBA_MAX)))
    return json({ ok: false, chyba: 'Navázání na deal jste za poslední hodinu zkoušeli příliš často. Zkuste to později.' }, 429);
  if (akce === 'navazat' && !(await pdStropCerstvych('deal:' + deal, 'navazani-zapis', PD_NAVAZANI_STROP_DEAL)))
    return json({ ok: false, chyba: 'Navázání na tento deal bylo za poslední hodinu zkoušeno příliš často.' }, 429);
  if (akce === 'navazat' && stary0 && !(await pdStropCerstvych('deal:' + stary0, 'navazani-zapis', PD_NAVAZANI_STROP_DEAL)))
    return json({ ok: false, chyba: 'Přepojení ze starého dealu ' + stary0 + ' bylo za poslední hodinu zkoušeno příliš často.' }, 429);
  if (akce === 'navazat-nahled' && !(await pdStropCerstvych('deal:' + deal, 'navazani-nahled', PD_DEAL_MAX)))
    return json({ ok: false, chyba: 'Náhled navázání tohoto dealu byl za poslední hodinu zobrazen příliš často.' }, 429);
  /* Časový rozpočet celého požadavku (vzor prodeje): každé volání nejvýš
   * PD_VAZBA_CAS_MS, dohromady PD_NAVAZANI_CELKEM_MS (pod limitem funkce 10 s). */
  const zavolej = volani(Date.now() + PD_NAVAZANI_CELKEM_MS);
  const nasOdkaz = pdWebhookOdkaz(soubor, req);
  const sw = await uloziste(PD_WEBHOOK_ULOZISTE);
  const kdo = String(relace.jmeno || relace.email || '');

  /* Společné čtení a kontroly (náhled i potvrzení ve výhradní sekci). Starý deal
   * se tu NEčte (P1, P5): u potvrzení až po zápisu zakázky, u náhledu zvlášť. */
  const priprav = async (zak) => {
    const pos = pdPrepojeniPosud(zak, deal, relace, norm, G);
    if (pos.odmitnuti) return { odmitnuti: pos.odmitnuti };
    const pole = await pdPoleMapa(false, (c, o) => zavolej(c, o));
    const mapa = (pole && pole.mapa) || {};
    if (!mapa.odkazKalkulace) return { odmitnuti: { status: 409, chyba: 'V Pipedrive chybí pole „Odkaz na kalkulaci“ — navázání by v dealu nezanechalo stopu, neprovádí se.' } };
    const d = await zavolej('/api/v2/deals/' + Number(deal));
    const kd = pdNavazaniKontrolaDealu(d, relace);
    if (kd) return { odmitnuti: kd };
    /* PRAVIDLO TEST (J. V. 3. 12. 2026, KLP2): deal TEST ↔ kalkulace TEST-…, ostrý deal ↔
     * ostrá kalkulace jen na ostrém webu; křížení 409 s neutrální větou, do dealu nic. */
    const parTest = G.cdParTestText(d.title, zak, String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test');
    if (parTest) return { odmitnuti: { status: 409, chyba: parTest, kod: 'parTest' } };
    const cf = (d.custom_fields && typeof d.custom_fields === 'object') ? d.custom_fields : {};
    const odkazDealu = pdHodnota(cf[mapa.odkazKalkulace]).trim();
    const idx = await sw.cti('deal:' + deal);
    let indexSoubor = '', indexPdDeal = '';
    if (idx && typeof idx.soubor === 'string' && idx.soubor !== soubor) {
      const jina = SOUBOR_TVAR.test(idx.soubor) ? await s.cti('z/' + idx.soubor) : null;
      indexSoubor = idx.soubor; indexPdDeal = jina ? norm(jina.pdDealId) : '';
    }
    let ko = pdNavazaniObsazeno({ deal, soubor, indexSoubor, indexPdDeal, odkazDealu, nasOdkaz });
    /* NAV-C: deal drží jiná kalkulace — je-li PRÁZDNÁ z webhooku, nabídne se odpojit
     * v témže potvrzení; jinak odmítnutí s důvodem. */
    let odpojit = null;
    if (ko && ko.kod === 'obsazeno') {
      const kand = pdOdpojeniKandidat({ deal, soubor, indexSoubor, indexPdDeal, odkazDealu, nasOdkaz });
      if (kand) {
        const e = await s.cti('z/' + kand);
        const pr = pdOdpojeniPrazdna(e, deal, norm, G);
        if (pr.ok) { odpojit = { soubor: kand, zak: e, razitko: ULO.uloRazitko(e) }; ko = null; }
        else if (pr.zastaraly) ko = { ...ko, chyba: 'Odkaz na kalkulaci v dealu ' + deal + ' je zastaralý (míří na kalkulaci '
          + String((e && (e.cislo || (e.projHlavicka && e.projHlavicka.cislo))) || kand) + ', která ' + pr.duvod + ') — smažte pole „Odkaz na kalkulaci“ '
          + 'v dealu v Pipedrive a navázání opakujte. Nic se nezměnilo.' };
        else ko = { ...ko, chyba: 'Deal ' + deal + ' drží kalkulace ' + String((e && (e.cislo || (e.projHlavicka && e.projHlavicka.cislo))) || kand)
          + ', kterou nejde odpojit: ' + pr.duvod + '. Odpojte ji ručně („Zrušit vazbu“), pak navázání opakujte. Nic se nezměnilo.' };
      }
    }
    if (ko) return { odmitnuti: ko };
    const cnDealu = mapa.cisloNabidky ? pdHodnota(cf[mapa.cisloNabidky]).trim() : '';
    const cn = pdNavazaniCn(zak, cnDealu, G);
    const zaklad = { hashOdkaz: mapa.odkazKalkulace, hashCn: mapa.cisloNabidky, odkazDealu, nasOdkaz, cnNove: cn.cnNove };
    const patchBezCn = pdNavazaniPatch({ ...zaklad, prepisCn: false });
    const patchSCn = pdNavazaniPatch({ ...zaklad, prepisCn: true });
    const odmitnuty = pdNavazaniOdmitnuty(zak, deal);
    const stary = pos.rezim === 'prepojeni' ? pos.stary : '';
    const otisk = pdNavazaniOtisk({ deal, updateTime: d.update_time, patchBezCn, patchSCn, razitko: ULO.uloRazitko(zak), odmitnuty, stary, odpojit });
    return { pos, stary, d, mapa, odkazDealu, cn, patchBezCn, patchSCn, odmitnuty, otisk, odpojit };
  };
  const odmitniJson = (k) => json({ ok: false, chyba: k.chyba, ...(k.kod ? { kod: k.kod } : {}) }, k.status);
  const chybaPd = (e) => json({ ok: false, chyba: 'Pipedrive: ' + e.message + ' Nic se nezměnilo.' }, e.stav === 504 ? 504 : (e.stav === 404 ? 404 : (e.stav === 429 ? 429 : 502)));

  if (akce === 'navazat-nahled') {
    let p;
    try { p = await priprav(prvni); } catch (e) { if (e instanceof PdChyba) return chybaPd(e); throw e; }
    if (p.odmitnuti) return odmitniJson(p.odmitnuti);
    /* Organizace jen NÁZEV (R8: žádné osoby ani kontakty). Chyba nevadí. */
    let organizace = '';
    if (p.d.org_id) {
      try { const o = await zavolej('/api/v2/organizations/' + Number(p.d.org_id)); organizace = String((o && o.name) || ''); }
      catch (e) { organizace = ''; }
    }
    const varovani = [];
    if (pdRezim() === 'simulator') varovani.push('Odpovídá SIMULÁTOR Pipedrive se smyšlenými daty — nic z toho není skutečné CRM.');
    if (p.cn.chybi) varovani.push('Číslo nabídky v dealu ukazuje na variantu .' + p.cn.chybi + ', kterou zakázka nemá.');
    if (p.d.status === 'won') varovani.push('Deal je v Pipedrive vyhraný.');
    /* PŘEPOJENÍ: starý deal jen číslo, stav a náš / cizí odkaz (R8 — nic dalšího). */
    let stary = null;
    if (p.stary) {
      let odkaz = 'nezjisteno', stav = '';
      try {
        const ds = await zavolej('/api/v2/deals/' + Number(p.stary));
        odkaz = pdPrepojeniOdkazStary(ds, p.mapa.odkazKalkulace, nasOdkaz, pdHodnota);
        stav = ds && typeof ds.status === 'string' ? ds.status : '';
      } catch (e) { odkaz = (e instanceof PdChyba && e.stav === 404) ? 'nenalezen' : 'nezjisteno'; }
      stary = { id: Number(p.stary), stav, odkaz, nove: odkaz === 'nas' ? 'smazat' : 'ponechat' };
      const st = p.pos.stav;
      if (st.prodana) varovani.push('Zakázka je prodaná: prodej zapsaný do dealu ' + p.stary + ' tam zůstává (hodnota, fáze, číslo nabídky) — '
        + 'do nového dealu se nepřenáší, zapište ho znovu. Starý i nový deal pak mohou nést totéž číslo nabídky.');
      if (st.sod) varovani.push('Ze zakázky už odešla smlouva o dílo — přepojení ji nemění; smlouva i údaje ve starém dealu zůstávají.');
      if (!st.prodana && st.odeslana) varovani.push('Zakázka má odeslanou nabídku — údaje zapsané do dealu ' + p.stary + ' tam zůstávají, '
        + 'starý i nový deal pak mohou nést totéž číslo nabídky.');
      if (odkaz === 'nezjisteno') varovani.push('Starý deal ' + p.stary + ' se nepodařilo přečíst — odkaz v něm se ověří znovu při přepojení.');
    }
    /* NAV-C: prázdná kalkulace k odpojení — číslo, počet variant, kdo ji naposledy uložil
     * (účet aplikace, jméno), výchozí „k odstranění“ jen u nedotčené (P4). */
    let odpojit = null;
    if (p.odpojit) {
      const e = p.odpojit.zak;
      const nedotcena = pdOdpojeniNedotcena(e);
      /* #850 (O9): kalkulace s číslem z dealu je po odpojení „k odstranění“ vždy. */
      const povinne = typeof G.cdZtrataDealu === 'function' && G.cdZtrataDealu(e, '').tyka;
      odpojit = { soubor: p.odpojit.soubor, cislo: String(e.cislo || (e.projHlavicka && e.projHlavicka.cislo) || ''),
        variant: Array.isArray(e.varianty) ? e.varianty.length : 0, nedotcena, kOdstraneniVychozi: nedotcena || povinne,
        ...(povinne ? { kOdstraneniPovinne: true } : {}),
        upravil: nedotcena ? '' : String(e.upravilJmeno || e.upravil || ''), upravilKdy: nedotcena ? '' : String(ULO.uloRazitko(e) || '') };
      varovani.push('Deal drží prázdná kalkulace ' + (odpojit.cislo || odpojit.soubor) + ' založená webhookem — v témže kroku se od dealu odpojí'
        + (nedotcena ? ' (od založení ji nikdo neuložil).' : ' — POZOR: naposledy ji uložil ' + (odpojit.upravil || '?') + ' (' + odpojit.upravilKdy.slice(0, 10) + ').'));
    }
    /* #850 (O9): číslo z jiného dealu — štítek „k odstranění“, nebo upozornění pro administrátora. */
    if (p.pos.cisloZDealu) varovani.push(p.pos.cisloZDealu.upozorneni);
    if (!pdZapisPovolen()) varovani.push(PD_ZAPIS_VYPNUTY + ' Navázání proto nejde potvrdit.');
    return json({ ok: true, rezim: pdRezim(), typ: p.pos.rezim,
      deal: { id: Number(deal), nazev: String(p.d.title || ''), stav: String(p.d.status || ''), organizace },
      cn: { dnes: p.cn.cnDnes, nove: p.cn.cnNove, sedi: p.cn.sedi, chybi: p.cn.chybi, cisloZakazky: p.cn.cisloZak },
      odkaz: { dnes: !p.odkazDealu ? 'prazdne' : (p.odkazDealu === nasOdkaz ? 'nas' : 'odpojovana'), nove: nasOdkaz }, odmitnuty: p.odmitnuty, otisk: p.otisk,
      ...(stary ? { stary, zakazka: p.pos.stav } : {}),
      ...(odpojit ? { odpojit } : {}),
      ...(p.pos.cisloZDealu ? { cisloZDealu: { deal: p.pos.cisloZDealu.deal, odeslana: p.pos.cisloZDealu.odeslana, kOdstraneni: p.pos.cisloZDealu.kOdstraneni } } : {}),
      zapisPovolen: pdZapisPovolen(), varovani });
  }

  /* ---------- POTVRZENÍ ---------- */
  const prepisCn = telo.prepisCn === true;
  const odmitnutyPresto = telo.odmitnutyPresto === true;
  const prepojitZ = typeof telo.prepojitZ === 'string' || typeof telo.prepojitZ === 'number' ? String(telo.prepojitZ).trim() : '';
  /* NAV-C: echo odpojované kalkulace z náhledu (zámek se bere i na ni) a volba „k odstranění“. */
  const odpojitE = typeof telo.odpojit === 'string' ? telo.odpojit : '';
  if (odpojitE && (!SOUBOR_TVAR.test(odpojitE) || odpojitE === soubor)) return json({ ok: false, chyba: 'Neplatná kalkulace k odpojení.' }, 400);
  const kOdstraneni = telo.kOdstraneni === true;
  /* Zámky: dealy vzestupně podle čísla, pak zakázka (P7 — webhook, prodej,
   * odeslání i organizace berou deal → zakázka, nikdy obráceně). */
  const dealy = [deal].concat(stary0 ? [stary0] : []).sort((a, b) => Number(a) - Number(b));
  const souboryZ = [soubor].concat(odpojitE ? [odpojitE] : []).sort();
  const zamkni = (fn) => dealy.map((d) => PD_WEBHOOK_ULOZISTE + '/deal:' + d).concat(souboryZ.map((x) => 'zakazky/z/' + x))
    .reduceRight((dal, klic) => () => vyhradne(klic, dal), fn)();
  const zmeneno = () => ({ odpoved: json({ ok: false, kod: 'zmeneno', chyba: 'Deal v Pipedrive nebo zakázka se od náhledu změnily — nic se nezapsalo. '
    + 'Zobrazte náhled znovu.' }, 409) });
  let v;
  try {
    v = await zamkni(async () => {
      const zak = await s.cti('z/' + soubor);
      if (!zak || typeof zak !== 'object') return { odpoved: json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404) };
      const p = await priprav(zak);
      if (p.odmitnuti) return { odpoved: odmitniJson(p.odmitnuti) };
      if (p.otisk !== otiskKlienta || p.stary !== stary0) return zmeneno();
      /* Přepojení se potvrzuje výslovně: echo starého dealu z náhledu. */
      if (p.stary !== prepojitZ)
        return { odpoved: json({ ok: false, kod: p.stary ? 'prepojeni' : 'zmeneno', chyba: p.stary
          ? 'Zakázka je navázaná na deal ' + p.stary + ' — přepojení na deal ' + deal + ' potvrďte v náhledu. Nic se nezměnilo.'
          : 'Zakázka už není navázaná na jiný deal — zobrazte náhled znovu. Nic se nezměnilo.' }, 409) };
      /* NAV-C: odpojení prázdné kalkulace jen výslovně — echo musí sedět s náhledem. */
      if ((p.odpojit ? p.odpojit.soubor : '') !== odpojitE)
        return { odpoved: json({ ok: false, kod: p.odpojit ? 'odpojit' : 'zmeneno', chyba: p.odpojit
          ? 'Deal ' + deal + ' drží prázdná kalkulace — její odpojení potvrďte v náhledu. Nic se nezměnilo.'
          : 'Kalkulace k odpojení už deal nedrží — zobrazte náhled znovu. Nic se nezměnilo.' }, 409) };
      if (p.odmitnuty && !odmitnutyPresto)
        return { odpoved: json({ ok: false, kod: 'odmitnuty', chyba: 'Deal ' + deal + ' byl u této kalkulace odmítnutý (vazbu někdo zrušil). '
          + 'Navázat ho jde jen výslovným potvrzením „přesto navázat“ — nic se nezměnilo.' }, 409) };
      /* P2 (revize Fable): těsně před zápisem do Pipedrive zakázku přečíst znovu —
       * uložení během čtení dealu = nic se nezapíše. */
      const tesne = await s.cti('z/' + soubor);
      if (!tesne || ULO.uloRazitko(tesne) !== ULO.uloRazitko(zak)) return zmeneno();
      if (p.odpojit) {
        const tesneE = await s.cti('z/' + p.odpojit.soubor);
        if (!tesneE || ULO.uloRazitko(tesneE) !== p.odpojit.razitko) return zmeneno();
      }
      const patch = prepisCn ? p.patchSCn : p.patchBezCn;
      /* JEDINÝ zápis do nového dealu — před zápisem vazby (chyba = nic se nezměnilo). */
      if (patch) {
        await zavolej('/api/v2/deals/' + Number(deal), { metoda: 'PATCH', telo: patch });
        try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + deal); } catch (e) { /* cache jen zestárne */ }
      }
      const ted = new Date().toISOString();
      const cf = (patch && patch.custom_fields) || {};
      const cnPrepsano = !!(p.mapa.cisloNabidky && cf[p.mapa.cisloNabidky]);
      const varovani = [];
      const poPatch = patch ? 'Odkaz v dealu ' + deal + ' už míří na tuto zakázku, ale ' : '';
      /* S1 (revize Fable): výhradní úsek řadí jen v instanci funkce — běžné uložení
       * zakázky (zakazky.mjs, autosave) mohlo mezi čtením a zápisem proběhnout jinde.
       * Těsně před zápisem se zakázka přečte znovu; změnilo-li se razítko, vazba se
       * nasadí na ČERSTVOU kopii (pole píše jen server), cizí uložení se neztratí.
       * P2 (NAV-B): čerstvá kopie se znovu POSOUDÍ (role × prodaná / SoD, starý deal). */
      let cil = zak;
      try {
        const cerstva = await s.cti('z/' + soubor);
        if (!cerstva || typeof cerstva !== 'object') throw new Error('zakázka mezitím smazána');
        if (ULO.uloRazitko(cerstva) !== ULO.uloRazitko(zak)) cil = cerstva;
      } catch (e) {
        return { odpoved: json({ ok: false, kod: 'vazbaNeulozena', chyba: (patch ? 'Odkaz v dealu ' + deal + ' je zapsaný, ale zakázku se nepodařilo znovu načíst ('
          + e.message + '). ' : 'Zakázku se nepodařilo znovu načíst. ') + 'Zkontrolujte ji a navázání případně opakujte.' }, 500) };
      }
      if (cil !== zak) {
        const pos2 = pdPrepojeniPosud(cil, deal, relace, norm, G);
        if (pos2.odmitnuti || pos2.rezim !== p.pos.rezim || (pos2.rezim === 'prepojeni' && pos2.stary !== p.stary))
          return { odpoved: json({ ok: false, kod: 'vazbaNeulozena', chyba: poPatch + 'zakázka se mezitím změnila'
            + (pos2.odmitnuti ? ' (' + pos2.odmitnuti.chyba + ')' : '') + ' — vazba se nezapsala. Otevřete zakázku a navázání opakujte.' }, 409) };
      }
      /* NAV-C: ODPOJENÍ E — PŘED zápisem Z (pád mezi nimi = opakování najde deal volný,
       * E už deal nedrží). E se čte znovu a ZNOVU posoudí (P2): změnila-li se (tisk,
       * zámek…), nic dalšího se nezapisuje. */
      let odpojenaZak = null;
      if (p.odpojit) {
        const E = p.odpojit.soubor;
        let e;
        try { e = await s.cti('z/' + E); } catch (x) { e = null; }
        const pr = pdOdpojeniPrazdna(e, deal, norm, G);
        if (!pr.ok)
          return { odpoved: json({ ok: false, kod: 'vazbaNeulozena', chyba: poPatch + 'kalkulace ' + E + ' se mezitím změnila (' + pr.duvod
            + ') — vazbu na ní zrušte ručně („Zrušit vazbu“) a navázání opakujte.' }, 409) };
        const nedotcenaE = pdOdpojeniNedotcena(e);   // K72-I1 #852: před přepsáním `upravil`
        const ve = pdVazbaNorm(e.pdVazbaWebhook);
        ve.stav = 'zruseno'; delete ve.nahlaseno;
        e.pdVazbaWebhook = ve;
        delete e.pdDealId; delete e.pdStav; delete e.pdZadani;
        e.pdDealyOdmitnute = pdOdmitnuteNorm((e.pdDealyOdmitnute || []).concat([deal])).slice(-PD_ODMITNUTE_MAX);
        /* #850 (O9): odpojená kalkulace s číslem z dealu je „k odstranění“ vždy (číslo se uvolní smazáním). */
        const kOdE = kOdstraneni || (typeof G.cdZtrataDealu === 'function' && G.cdZtrataDealu(Object.assign({}, e, { pdDealId: deal }), '').tyka);
        if (kOdE) e.kOdstraneni = { kdo: String(relace.email || ''), kdy: ted, deal, duvod: 'odpojená prázdná kalkulace z webhooku' };
        pdProtokol(e, kdo, pdOdpojeniProtokol(deal, String((cil.cislo || (cil.projHlavicka && cil.projHlavicka.cislo)) || soubor), kOdE, nedotcenaE));
        e.upravil = String(relace.email || '');
        if (relace.jmeno) e.upravilJmeno = String(relace.jmeno); else delete e.upravilJmeno;
        e.uloRazitko = ULO.uloRazitkoNove();
        try { await s.zapis('z/' + E, e); }
        catch (x) {
          return { odpoved: json({ ok: false, kod: 'vazbaNeulozena', chyba: poPatch + 'kalkulaci ' + E + ' se nepodařilo odpojit (úložiště). '
            + 'Zobrazte náhled znovu a navázání opakujte — do dealu se podruhé nic nezapíše.' }, 500) };
        }
        odpojenaZak = { soubor: E, zak: e, kOd: !!kOdE };
      }
      const strana = typeof G.zakazkaVedouciStrana === 'function' && G.zakazkaVedouciStrana(cil) === 'proj' ? 'proj' : 'ock';
      cil.pdDealId = deal;
      pdDealNazevZapis(cil, deal, p.d.title);   // KLP3 D1: poslední známý název dealu (poznámky při uložení)
      delete cil.kOdstraneni;   // NAV-C: nové navázání označení „k odstranění“ ruší
      /* #850 (O9) + KLP2 (J. V. 3. 12. 2026): kalkulace s číslem z JINÉHO dealu sem projde
       * jen odeslaná a jen u administrátora (pdPrepojeniPosud); neodeslanou posudek odmítl. */
      const cdCil = typeof G.cdZtrataDealu === 'function' ? G.cdZtrataDealu(cil, deal) : { tyka: false };
      if (cdCil.tyka) pdProtokol(cil, kdo, 'Kalkulace nese číslo z dealu ' + cdCil.deal
        + ' a nabídka z ní odešla — přepojil administrátor na deal ' + deal + ' (číslo na papíře zůstává)');
      cil.pdVazbaWebhook = pdVazbaNorm({ deal, kdy: ted, cislo: cnPrepsano ? p.cn.cnNove : (p.cn.cnDnes || p.cn.cisloZak), strana,
        stav: 'potvrzeno', zdroj: 'rucne', aresRozdily: [], doplneno: [] });
      const odm = pdOdmitnuteNorm(cil.pdDealyOdmitnute).filter((x) => x !== deal).concat(p.stary ? [p.stary] : []);
      if (odm.length) cil.pdDealyOdmitnute = pdOdmitnuteNorm(odm).slice(-PD_ODMITNUTE_MAX); else delete cil.pdDealyOdmitnute;
      const vycisteno = p.stary ? pdPrepojeniVycisti(cil, deal, ted) : [];
      pdProtokol(cil, kdo, p.stary
        ? pdPrepojeniProtokol(p.stary, deal, patch, p.mapa.odkazKalkulace, p.mapa.cisloNabidky, p.cn.cnDnes, p.cn.cnNove, p.odmitnuty, vycisteno)
        : pdNavazaniProtokol(deal, patch, p.mapa.odkazKalkulace, p.mapa.cisloNabidky, p.cn.cnDnes, p.cn.cnNove, p.odmitnuty));
      cil.upravil = String(relace.email || '');
      if (relace.jmeno) cil.upravilJmeno = String(relace.jmeno); else delete cil.upravilJmeno;
      let razitko = ULO.uloRazitkoNove();
      cil.uloRazitko = razitko;
      /* P2: PATCH už proběhl — pád zápisu zakázky se hlásí výslovně. Opakování je
       * idempotentní: odkaz v dealu míří sem (deal není „obsazený“), PATCH se
       * podruhé nepošle (nebo jen CN, které se mezitím nezměnilo), dopíše se vazba. */
      try {
        await s.zapis('z/' + soubor, cil);
      } catch (e) {
        return { odpoved: json({ ok: false, kod: 'vazbaNeulozena', chyba: (patch ? 'Odkaz v dealu ' + deal + ' je zapsaný, ale vazbu v zakázce se nepodařilo uložit. '
          : 'Vazbu v zakázce se nepodařilo uložit. ') + 'Zobrazte náhled znovu a navázání opakujte — do dealu se podruhé nic nezapíše.' }, 500) };
      }
      /* N1: pád rejstříku deal → soubor vazbu nezruší — úspěch s varováním; další
       * pokus („už navázáno“) rejstřík doplní. Starý deal: záznam pryč, míří-li sem. */
      try { await sw.zapis('deal:' + deal, { soubor, kdy: ted }); }
      catch (e) { varovani.push('Rejstřík deal → kalkulace se nepodařilo zapsat — zopakujte „Navázat na deal…“ se stejným číslem, rejstřík se doplní.'); }
      if (p.stary) {
        try { const ix = await sw.cti('deal:' + p.stary); if (ix && ix.soubor === soubor) await sw.smaz('deal:' + p.stary); }
        catch (e) { varovani.push('Rejstřík starého dealu ' + p.stary + ' se nepodařilo uklidit — webhook z něj kalkulaci stejně nenaváže (deal je odmítnutý).'); }
      }
      /* P1: AŽ PO zápisech — kontrolní čtení nového dealu (P6) a smazání NAŠEHO odkazu
       * ve starém dealu; obojí jen varování. Dojde-li čas, PATCH starého se nepošle. */
      const dodatek = [];
      if (patch) {
        let po = null;
        try { po = await zavolej('/api/v2/deals/' + Number(deal)); } catch (e) { po = null; }
        const k = pdNavazaniKontrolaPoZapisu(po, p.mapa.odkazKalkulace, p.mapa.cisloNabidky, nasOdkaz, cnPrepsano ? p.cn.cnNove : '');
        if (k) { varovani.push(k); dodatek.push(k); }
      }
      let staryOdkaz = '';
      if (p.stary) {
        try {
          const ds = await zavolej('/api/v2/deals/' + Number(p.stary));
          staryOdkaz = pdPrepojeniOdkazStary(ds, p.mapa.odkazKalkulace, nasOdkaz, pdHodnota);
          if (staryOdkaz === 'nas') {
            await zavolej('/api/v2/deals/' + Number(p.stary), { metoda: 'PATCH', telo: { custom_fields: { [p.mapa.odkazKalkulace]: null } } });
            staryOdkaz = 'smazano';
            try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + p.stary); } catch (e) { /* cache jen zestárne */ }
          }
        } catch (e) { staryOdkaz = (e instanceof PdChyba && e.stav === 404) ? 'nenalezen' : 'nezjisteno'; }
        const veta = 'Starý deal ' + p.stary + ': ' + PD_PREPOJENI_STARY_TEXT[staryOdkaz];
        dodatek.push(veta);
        if (staryOdkaz === 'nezjisteno' || staryOdkaz === 'cizi') varovani.push(veta + '.');
      }
      /* Výsledek do protokolu DRUHÝM zápisem (vzor „Zrušit vazbu“) na čerstvou kopii. */
      if (dodatek.length) {
        try {
          const z2 = await s.cti('z/' + soubor);
          if (!z2 || typeof z2 !== 'object') throw new Error('zakázka chybí');
          pdProtokol(z2, kdo, dodatek.join('; '));
          razitko = ULO.uloRazitkoNove();
          z2.uloRazitko = razitko;
          await s.zapis('z/' + soubor, z2);
          cil = z2;
        } catch (e) { varovani.push('Výsledek kontroly dealu se nepodařilo dopsat do protokolu zakázky.'); razitko = ULO.uloRazitko(cil); }
      }
      return { zak: cil, razitko, varovani, stary: p.stary, staryOdkaz, odpojenaZak, zapsano: { odkaz: !!cf[p.mapa.odkazKalkulace], cn: cnPrepsano } };
    });
  } catch (e) {
    if (e instanceof PdChyba) return chybaPd(e);
    throw e;
  }
  if (v.odpoved) return v.odpoved;
  await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
  if (v.odpojenaZak) await pdRejstrikZapis(s, ULO, vyhradne, v.odpojenaZak.zak, v.odpojenaZak.soubor, v.odpojenaZak.zak.uloRazitko, String(relace.email || ''));
  { const r = await pnPoVazbe(s, ULO, soubor, relace); if (r) v.razitko = r; }   // #857 PN1 (U4)
  if (v.odpojenaZak) await pnPoVazbe(s, ULO, v.odpojenaZak.soubor, relace);
  try { console.log('pd_vazba: ' + JSON.stringify({ dealId: deal, akce: v.stary ? 'prepojit' : 'navazat', ...(v.stary ? { stary: v.stary, staryOdkaz: v.staryOdkaz } : {}),
    ...(v.odpojenaZak ? { odpojena: true, kOdstraneni: v.odpojenaZak.kOd } : {}), odkaz: v.zapsano.odkaz, cn: v.zapsano.cn })); } catch (e) { /* log nesmí shodit */ }
  return json({ ok: true, akce, soubor, razitko: v.razitko, deal: Number(deal), zapsano: v.zapsano, varovani: v.varovani,
    ...(v.stary ? { stary: { id: Number(v.stary), odkaz: v.staryOdkaz } } : {}),
    ...(v.odpojenaZak ? { odpojeno: { soubor: v.odpojenaZak.soubor, kOdstraneni: v.odpojenaZak.kOd } } : {}) });
}

/* NAV-C (revize Fable P4): zrušení označení „k odstranění“ — jen administrátor. */
async function odstraneniZrus(relace, soubor) {
  if (!relace || relace.role !== 'Administrátor')
    return json({ ok: false, chyba: 'Označení „k odstranění“ ruší jen administrátor.' }, 403);
  let ULO;
  try { ({ ULO } = await jadro()); } catch (e) { return jadroChyba(e); }
  const s = await uloziste('zakazky');
  const v = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);
    if (!zak || typeof zak !== 'object') return { odpoved: json({ ok: false, chyba: 'Zakázka nenalezena.' }, 404) };
    if (!zak.kOdstraneni) return { odpoved: json({ ok: false, chyba: 'Kalkulace není označená k odstranění.' }, 409) };
    /* #850 (O9): číslo z dealu, na který kalkulace už navázaná není — označení drží, číslo se uvolní smazáním. */
    if (typeof globalThis.cdKOdstraneniDrzi === 'function' && globalThis.cdKOdstraneniDrzi(zak))
      return { odpoved: json({ ok: false, chyba: 'Kalkulace nese číslo z dealu, na který už navázaná není — označení „k odstranění“ zůstává; číslo se uvolní jejím smazáním.' }, 409) };
    delete zak.kOdstraneni;
    pdProtokol(zak, String(relace.jmeno || relace.email || ''), 'Zrušil označení „k odstranění“');
    zak.upravil = String(relace.email || '');
    if (relace.jmeno) zak.upravilJmeno = String(relace.jmeno); else delete zak.upravilJmeno;
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko };
  });
  if (v.odpoved) return v.odpoved;
  await pdRejstrikZapis(s, ULO, vyhradne, v.zak, soubor, v.razitko, String(relace.email || ''));
  return json({ ok: true, akce: AKCE_ODSTRANENI, soubor, razitko: v.razitko });
}

export const config = { path: '/api/pd/vazba' };
