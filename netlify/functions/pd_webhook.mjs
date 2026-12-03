/* Webhook „Vygenerovat nabídku“ z Pipedrive (#553, varianta A, J. V. 3. 11. 2026).
 *
 * POST /api/pd/webhook   hlavička x-kalkulator-klic: <PIPEDRIVE_WEBHOOK_KLIC>
 *                        tělo { "dealId": 123 }
 *   → 200 { ok, akce: 'zalozeno' | 'aktualizovano' | 'bezeZmeny', dealId, soubor, odkaz,
 *           zmeneno: [pole], ponechano: [pole], zamceno, odkazDoDealu: 'zapsano' | 'beze-zmeny' | 'nezapsano',
 *           cislo, cnDoDealu: 'zapsano' | 'beze-zmeny' | 'nezapsano' | 'prepsano' (#850, mez B289),
 *           varovani: [...] }
 *   401 bez klíče / špatný klíč (do Pipedrive se nesáhne), 400 neplatné tělo
 *   nebo ID dealu, 404 deal neexistuje, 409 deal patří jiné nabídce / číslo
 *   nabídky má zakázka jiného dealu / deal je smazaný / číslo z dealu drží
 *   odpojená kalkulace / CN dealu nese číslo, které žádná kalkulace nemá (#850),
 *   413 velké tělo, 429 strop volání, 502 Pipedrive nedostupný,
 *   503 webhook nebo napojení na Pipedrive nenastavené.
 *
 * CO SE DĚJE (varianta A, roadmapa #553):
 *   1. Z těla se bere JEN ID dealu. Cokoli dalšího (cena, název, adresa…)
 *      se ignoruje — kalkulátor si deal načte z Pipedrive sám, stejnou cestou
 *      jako /api/pd/deal (mapa polí podle názvu, organizace a osoba dealu).
 *   2. Kalkulace se najde podle `pdDealId` (rejstřík webhooku deal → soubor),
 *      jinak podle čísla nabídky („Číslo nabídky (CN)“ v dealu, jinak z názvu
 *      dealu). Vlastník dealu podle CN (PIPEDRIVE_ROZHODNUTI_115.md, 27. 10.):
 *      jiné CN v dealu než číslo navázané kalkulace → 409, nic se nemění.
 *      Opakované doručení téhož dealu nezaloží druhou kalkulaci.
 *   3. Zadání z dealu (lib/pd_webhook.mjs) se přenese podle pravidla #113:
 *      přepíše se jen prázdné pole nebo hodnota z minulého webhooku. Zamčené
 *      (odeslané) varianty se nemění nikdy, se zamčenou variantou ani hlavička.
 *   4. Do dealu se vrátí odkaz na kalkulaci (pole „Odkaz na kalkulaci“) —
 *      JEDINÝ zápis do Pipedrive (vzor #115: PATCH jen změněného pole). Stejný
 *      odkaz už v dealu = žádný zápis (update_time se neposune).
 *   CENA SE Z CRM ANI Z WEBHOOKU NIKDY NEBERE a dokument na serveru nevzniká:
 *   nabídku vygeneruje obchodník v prohlížeči po dopočítání kalkulace.
 *
 * SMYČKA (#117): zápis odkazu posune update_time dealu. Automatizace v Pipedrive
 * se proto smí spouštět JEN změnou pole „Vygenerovat nabídku“, nikdy „deal
 * aktualizován“ (podklady/PIPEDRIVE_WEBHOOK_553.md). Pojistkou je strop volání.
 *
 * Bez přihlášení do aplikace: Pipedrive cookie nemá. Místo relace chrání
 * webhook tajný klíč (PIPEDRIVE_WEBHOOK_KLIC v Netlify, nastavuje J. V.; do
 * repozitáře ani klientovi nejde). Odpověď nenese e-maily, telefony, jména
 * ani token — jen názvy polí a odkaz (K8-S3, SEC-PD). */
import { pdDealNazevZapis } from '../lib/pd_overeni.mjs';   // KLP3 D1
import { uloziste, json, vyhradne } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import { pdNastaveno, pdRezim, pdZavolej, PdChyba, pdStropCerstvych, PD_CACHE_ULOZISTE } from '../lib/pipedrive.mjs';
import { pdDealNaNase, pdHodnota } from '../lib/pd_mapa.mjs';
import { aresNacti, aresIcoNorm, aresPoleHlavicky, ARES_SIT } from '../lib/ares_server.mjs';
import {
  pdVazbaNorm, pdOdmitnuto, pdRejstrikZapis, pdProtokol, pdPoleText, pdOrgText, pdOrgHodnoty, pdOrgRozdily, pdIcoShoda,
} from '../lib/pd_vazba.mjs';
import { zakazkaPrijmi } from '../lib/zakazka_kontrola.mjs';
import { pdPoleMapa } from './pd_pole.mjs';
import {
  pdWebhookKlic, pdWebhookKlicZPozadavku, pdWebhookKlicSedi, pdWebhookDealId, pdWebhookZadani,
  pdWebhookHlavicka, pdWebhookPouzij, pdWebhookVzFirmaCizi, pdWebhookVolbaText, pdWebhookZamkyPoruseny, pdWebhookCisloKlic, pdWebhookOdkaz,
  pdWebhookCisloZaklad, pdWebhookPismeno, pdWebhookCisloSedi, pdWebhookCisloVarianta, pdWebhookVariantaPripona,
  pdWebhookCisloVariantaChybi, pdWebhookVariantaChybiText, pdWebhookCnZapis,
  pdWebhookOtisk, PD_WEBHOOK_POLE_ARES,
  PD_WEBHOOK_MAX, PD_WEBHOOK_TELO_MAX, PD_WEBHOOK_AUTOR, PD_WEBHOOK_AUTOR_JMENO, PD_WEBHOOK_ULOZISTE,
  PD_WEBHOOK_KLIC_PROMENNA, pdWebhookLogRadek, pdWebhookAutor, PD_WEBHOOK_AUTOR_VAROVANI,
} from '../lib/pd_webhook.mjs';
import { pdNeprenesZapisUdalosti } from '../lib/pd_neprenes.mjs';   // #857 PN1 (O6)

/* Mapa polí bez „Odkazu na kalkulaci“ se obnoví nejvýš jednou za 15 min
 * (pole mohl integrátor právě založit; obnova stojí 20 tokenů). */
const MAPA_OBNOVA_MS = 15 * 60 * 1000;
/* #734 / revize PV S3: časový limit dotazu na uživatele Pipedrive (autor kalkulace). */
export const PD_WEBHOOK_UZIVATELE_MS = 2500;

async function bezpecne(cesta) {
  try { return await pdZavolej(cesta); } catch (e) { return null; }
}

const rejstrikZapis = (s, ULO, zak, jmeno, razitko) => pdRejstrikZapis(s, ULO, vyhradne, zak, jmeno, razitko, PD_WEBHOOK_AUTOR);

/* Hlavička strany je zmrazená (zamčená varianta, nebo po tisku SoD / odeslané
 * CN podle zamekZakCestaZmrazena) — webhook ji nemění a ARES se pak nevolá. */
function hlavickaZmrazena(zak, strana) {
  if (!zak) return false;
  const zam = (v) => !!(globalThis.variantaUzamcena ? globalThis.variantaUzamcena(v) : (v && v.zamek && v.zamek.zamceno));
  if ((zak.varianty || []).some(zam)) return true;
  const f = globalThis.zamekZakCestaZmrazena;
  if (strana === 'proj' || typeof f !== 'function') return false;
  return ['nazevAkce', 'adresa', 'objednatel', 'adresaObjednatele', 'ico', 'dic', 'kontakt'].some((k) => !!f(zak, 'ZAK.' + k));
}

export default async (req) => {
  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte POST.' }, 405);

  /* 1) KLÍČ — před čímkoli dalším, bez dotazu do Pipedrive a bez čtení těla. */
  const klic = pdWebhookKlic();
  if (!klic) return json({ ok: false, chyba: 'Webhook není nastavený (' + PD_WEBHOOK_KLIC_PROMENNA
    + ' v Netlify chybí nebo je kratší než 32 znaků).' }, 503);
  if (!pdWebhookKlicSedi(pdWebhookKlicZPozadavku(req), klic))
    return json({ ok: false, chyba: 'Neplatný nebo chybějící klíč webhooku.' }, 401);

  /* 2) TĚLO — jen ID dealu. */
  const delka = +req.headers.get('content-length') || 0;
  if (delka > PD_WEBHOOK_TELO_MAX) return json({ ok: false, chyba: 'Tělo webhooku je příliš velké.' }, 413);
  let telo;
  try {
    const text = await req.text();
    if (text.length > PD_WEBHOOK_TELO_MAX) return json({ ok: false, chyba: 'Tělo webhooku je příliš velké.' }, 413);
    telo = JSON.parse(text || 'null');
  } catch (e) { return json({ ok: false, chyba: 'Tělo webhooku není platný JSON.' }, 400); }
  const dealId = pdWebhookDealId(telo);
  if (!dealId) return json({ ok: false, chyba: 'Chybí platné ID dealu (pole „dealId“, kladné celé číslo).' }, 400);

  if (!pdNastaveno()) return json({ ok: false, chyba: 'Napojení na Pipedrive není nastavené.' }, 503);

  /* 3) STROP VOLÁNÍ (B158 vzor) — společný pro celý webhook. */
  if (!(await pdStropCerstvych(PD_WEBHOOK_AUTOR, 'webhook', PD_WEBHOOK_MAX)))
    return json({ ok: false, chyba: 'Webhook byl za poslední hodinu volán příliš často (strop ' + PD_WEBHOOK_MAX
      + '). Zkontrolujte, že automatizaci spouští jen změna pole „Vygenerovat nabídku“.' }, 429);

  let ULO;
  try { ({ ULO } = await jadro()); } catch (e) { return jadroChyba(e); }
  const G = globalThis;

  try {
    /* Doručení téhož dealu se řadí za sebe (v instanci funkce). */
    return await vyhradne(PD_WEBHOOK_ULOZISTE + '/deal:' + dealId, () => zpracuj(req, dealId, ULO, G));
  } catch (e) {
    if (e instanceof PdChyba)
      return json({ ok: false, chyba: e.message }, (e.stav >= 500 || e.stav === 401) ? 502 : e.stav);
    throw e;
  }
};

async function zpracuj(req, dealId, ULO, G) {
  const varovani = [];
  if (pdRezim() === 'simulator') varovani.push('Odpovídá SIMULÁTOR Pipedrive se smyšlenými daty.');

  /* 4) DEAL Z PIPEDRIVE — tatáž cesta jako /api/pd/deal. */
  let pole = await pdPoleMapa();
  const deal = await pdZavolej('/api/v2/deals/' + Number(dealId), { dotaz: { include_option_labels: true } });
  if (!deal) return json({ ok: false, chyba: 'Pipedrive takový deal nezná.' }, 404);
  if (deal.is_deleted === true || deal.status === 'deleted')
    return json({ ok: false, chyba: 'Deal je v Pipedrive smazaný — kalkulace se nezakládá.' }, 409);
  const [organizace, osoba] = await Promise.all([
    deal.org_id ? bezpecne('/api/v2/organizations/' + Number(deal.org_id)) : null,
    deal.person_id ? bezpecne('/api/v2/persons/' + Number(deal.person_id)) : null,
  ]);
  const nase = pdDealNaNase(deal, pole.mapa, { organizace, osoba, mapaOrganizace: pole.mapaOrganizace });
  nase.typZakazky = pdWebhookVolbaText(nase.typZakazky, (pole.popisy || {}).typZakazky);
  const cf = deal.custom_fields || {};
  const cnDealu = pole.mapa.cisloNabidky ? pdHodnota(cf[pole.mapa.cisloNabidky]).trim() : '';
  const zadani = pdWebhookZadani(nase, cnDealu);
  /* #850 (J. V. 1. 12. 2026): NOVÁ kalkulace dostane číslo z id dealu —
   * <ŘADA>-CN-<id> (OPR podle Typu zakázky realizace, OVP projekce), na
   * testovacím webu s předponou TEST-. Číslo z pole CN / názvu dealu
   * (zadani.cislo) slouží už jen k nalezení STARÉ kalkulace (nepřečíslovává se). */
  const testWeb = String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test';
  /* PRAVIDLO TEST (J. V. 3. 12. 2026, KLP2): deal TEST (název začíná „TEST“) ↔
   * kalkulace TEST-…, ostrý deal ↔ ostrá kalkulace jen na ostrém webu; testovací
   * web jen deal TEST. Křížení = 409 s neutrální větou, nic se nezapíše.
   * Předpona TEST- nové kalkulace se řídí dealem, ne webem. */
  const dealTest = G.cdDealTest(deal.title);
  if (testWeb && !dealTest) return json({ ok: false, kod: 'parTest', chyba: G.CD_PAR_TEST_WEB_TEXT }, 409);
  const cisloNove = G.cdCislo(dealId, zadani.strana, dealTest);
  const cnZDealu = zadani.cislo;
  const vlastniCislo = (x) => !!x && !G.cdCnVychoziDealu(x, dealId) && !(!!G.cdKanon(x) && G.cdKanon(x) === G.cdKanon(cisloNove));
  /* Staré číslo (pole CN, jinak název dealu) → nejdřív hledat starou kalkulaci. */
  const hledatStare = vlastniCislo(cnZDealu);
  if (!organizace) varovani.push('K dealu není navázaná organizace — zákazník zůstal prázdný.');

  /* 5) KTERÁ KALKULACE — podle pdDealId, pak podle čísla nabídky. */
  const s = await uloziste('zakazky');
  const sw = await uloziste(PD_WEBHOOK_ULOZISTE);
  const norm = (x) => (typeof G.ctrlPdDealIdNorm === 'function' ? G.ctrlPdDealIdNorm(x) : String(x || '')) || '';
  let jmeno = '', stara = null;
  const idx = await sw.cti('deal:' + dealId);
  if (idx && typeof idx.soubor === 'string' && /^[A-Za-z0-9._-]{1,200}$/.test(idx.soubor)) {
    const z = await s.cti('z/' + idx.soubor);
    if (z && norm(z.pdDealId) === dealId) { jmeno = idx.soubor; stara = z; }
  }
  if (!stara && hledatStare) {
    const vzor = G.novaZakazka();
    pdWebhookHlavicka(vzor, zadani.strana).cislo = zadani.cislo;
    jmeno = ULO.uloJmenoSouboru(vzor);
    let z = await s.cti('z/' + jmeno);
    /* VZ-E2 (#601): CN dalšího zákazníka („…9940-B") — kalkulace pod přesným
     * číslem není → zakázka podle základu („…9940"), ale JEN když toho
     * zákazníka (písmeno) opravdu nese. Jinak jako dřív (nová kalkulace). */
    const rozklad = pdWebhookCisloZaklad(zadani.cislo);
    if (!z && zadani.strana === 'ock' && rozklad.pismeno) {
      const vzorZ = G.novaZakazka();
      vzorZ.cislo = rozklad.zaklad;
      const jmenoZ = ULO.uloJmenoSouboru(vzorZ);
      const zz = await s.cti('z/' + jmenoZ);
      if (zz && pdWebhookPismeno(zz, rozklad.pismeno)) { z = zz; jmeno = jmenoZ; }
    }
    /* U4 (revize): CN varianty dalšího zákazníka („…9940.2-B") — ani základ
     * „…9940.2" není → zakázka „…9940", ale JEN když nese písmeno I variantu
     * s příponou 2. Číslo bez písmene („…9940.2") se takhle nehledá (jako dřív). */
    const varianta = rozklad.pismeno ? pdWebhookCisloVarianta(rozklad.zaklad) : { pripona: 0 };
    if (!z && zadani.strana === 'ock' && varianta.pripona > 0) {
      const vzorV = G.novaZakazka();
      vzorV.cislo = varianta.zaklad;
      const jmenoV = ULO.uloJmenoSouboru(vzorV);
      const zv = await s.cti('z/' + jmenoV);
      if (zv && pdWebhookPismeno(zv, rozklad.pismeno) && pdWebhookVariantaPripona(zv, varianta.pripona)) { z = zv; jmeno = jmenoV; }
    }
    if (z) {
      const jiny = norm(z.pdDealId);
      if (jiny && jiny !== dealId)
        return json({ ok: false, chyba: 'Číslo nabídky ' + zadani.cislo + ' už má kalkulace navázaná na jiný deal ('
          + jiny + '). Nic se nezměnilo — opravte číslo nabídky v Pipedrive, nebo vazbu v kalkulátoru (administrátor).' }, 409);
      stara = z;
    }
    /* #850: CN v dealu nese vlastní číslo, které žádná kalkulace nemá —
     * nová kalkulace dostane číslo jen z id dealu a do pole CN se nesmí
     * zapsat (mez B289), deal by zůstal s cizím číslem. Nic se nezakládá. */
    if (!stara && vlastniCislo(cnDealu))
      return json({ ok: false, chyba: 'V dealu je číslo nabídky ' + cnZDealu + ', které žádná kalkulace nemá. Kalkulace se nezaložila: '
        + 'nová kalkulace dostane číslo z dealu (' + cisloNove + ') a pole „Číslo nabídky (CN)“ se přepisuje jen prázdné nebo „CN-'
        + dealId + '“. Vymažte pole v Pipedrive (nebo vraťte CN-' + dealId + ') a změňte „Vygenerovat nabídku“ znovu.' }, 409);
  }
  if (!stara) {
    /* #850: deal bez vlastního čísla (prázdné pole, „CN-<id>“, nebo už naše
     * číslo z dealu) → kalkulace s číslem z dealu. Leží-li pod ním kalkulace,
     * která deal nemá (zrušená vazba, odpojení, přepojení — O9: štítek
     * „k odstranění“), číslo je obsazené, dokud ji někdo nesmaže. */
    const vzor = G.novaZakazka();
    pdWebhookHlavicka(vzor, zadani.strana).cislo = cisloNove;
    jmeno = ULO.uloJmenoSouboru(vzor);
    const z = await s.cti('z/' + jmeno);
    if (z) {
      const jiny = norm(z.pdDealId);
      if (jiny !== dealId || z.kOdstraneni)
        return json({ ok: false, chyba: 'Číslo ' + cisloNove + ' (z tohoto dealu) drží kalkulace, která už na deal ' + dealId
          + ' navázaná není' + (jiny ? ' (přepojena na deal ' + jiny + ')' : '') + (z.kOdstraneni ? ' a je označená „k odstranění“' : '')
          + '. Kalkulace se nezaložila a číslo se do dealu nezapsalo — číslo se uvolní, až administrátor tu kalkulaci smaže.' }, 409);
      stara = z;
    }
    zadani.cislo = cisloNove;
  }
  /* PRAVIDLO TEST: nalezená kalkulace musí k dealu patřit (TEST ↔ TEST). Před zápisem. */
  if (stara) {
    const par = G.cdParTestText(deal.title, stara, testWeb);
    if (par) return json({ ok: false, kod: 'parTest', chyba: par }, 409);
  }
  /* ODMÍTNUTÝ DEAL (K40c #581): vazbu na tento deal autor nebo administrátor
   * u kalkulace zrušil (překlep v čísle nabídky) — PŘED jakýmkoli zápisem
   * (zakázka, index, odkaz v dealu) i před dotazem do ARES. */
  if (stara && pdOdmitnuto(stara, dealId))
    return json({ ok: false, chyba: 'Deal ' + dealId + ' byl u kalkulace ' + String(pdWebhookHlavicka(JSON.parse(JSON.stringify(stara)), zadani.strana).cislo || jmeno)
      + ' odmítnut (vazbu zrušil autor nebo administrátor). Nic se nezměnilo — opravte číslo nabídky v Pipedrive.' }, 409);
  /* Vlastník dealu (#115 B): CN v dealu musí sedět s číslem navázané kalkulace. */
  if (stara && cnDealu) {
    const h = pdWebhookHlavicka(JSON.parse(JSON.stringify(stara)), zadani.strana);
    const chybi = pdWebhookCisloVariantaChybi(h.cislo, cnDealu, stara);   // #832: „….7“ bez varianty .7
    if (chybi) return json({ ok: false, chyba: pdWebhookVariantaChybiText(cnDealu, chybi, h.cislo) }, 409);
    if (!pdWebhookCisloSedi(h.cislo, cnDealu, stara))   // VZ-E2: „…9940-B" sedí na „…9940" se zákazníkem B
      return json({ ok: false, chyba: 'Deal patří jiné nabídce: v Pipedrive je číslo nabídky ' + cnDealu
        + ', navázaná kalkulace má ' + String(h.cislo || '') + '. Nic se nezměnilo.' }, 409);
  }

  /* 5b) ARES (K40c #581, B208): firma podle IČO organizace dealu — jen při
   * nové vazbě nebo změně IČO proti otisku, nikdy u zmrazené hlavičky.
   * Výpadek nic neshodí: zůstanou údaje z dealu a varování. */
  const kdy = new Date().toISOString();
  const vazbaStara = stara ? pdVazbaNorm(stara.pdVazbaWebhook) : null;
  const novaVazba = !stara || norm(stara.pdDealId) !== dealId;
  const vazbaPlati = !novaVazba && vazbaStara && vazbaStara.deal === dealId && vazbaStara.stav !== 'zruseno' ? vazbaStara : null;
  const icoSurove = String(nase.ico || '').trim();
  const icoOtisk = icoSurove ? pdWebhookOtisk(aresIcoNorm(icoSurove) || icoSurove) : '';
  const zmrazena = hlavickaZmrazena(stara, zadani.strana);
  /* VZ-E4 (#603): víc zákazníků a IČO dealu ≠ IČO hlavičky (řídící vyměněn bez
   * prodeje) — firmu v hlavičce webhook nemění a ARES se nevolá. */
  const vzFirmaCizi = pdWebhookVzFirmaCizi(stara, icoSurove, zadani.strana);
  let ares = vazbaPlati ? vazbaPlati.ares : '';
  let aresVolano = false, subjekt = null;
  if (!zmrazena && !vzFirmaCizi && icoSurove && (!vazbaPlati || vazbaPlati.icoOtisk !== icoOtisk)) {
    const r = await aresNacti(icoSurove, { fetch: ARES_SIT.fetch });
    aresVolano = true; ares = r.stav; subjekt = r.subjekt || null;
  }
  if (aresVolano && subjekt) Object.assign(zadani.pole, aresPoleHlavicky(subjekt));
  else if (!aresVolano && ares === 'ok') for (const k of PD_WEBHOOK_POLE_ARES) zadani.pole[k] = '';   // firmu drží ARES, deal ji nepřepíše
  let aresRozdily = vazbaPlati ? vazbaPlati.aresRozdily : [];
  if (aresVolano) aresRozdily = subjekt ? pdOrgRozdily(pdOrgHodnoty(organizace, pole.mapaOrganizace, pdHodnota), subjekt).rozdily.map((x) => x.klic) : [];
  if (aresVolano && ares === 'neplatne') varovani.push('IČO organizace dealu neprojde kontrolní číslicí — do ARES se neposlalo, firma je z dealu.');
  else if (aresVolano && ares === 'nenalezeno') varovani.push('ARES subjekt s IČO organizace dealu nevede — firma je z dealu, ověřte ji v kalkulaci.');
  else if (aresVolano && ares === 'vypadek') varovani.push('ARES neodpověděl včas — firma je z dealu, ověřte ji v kalkulaci tlačítkem „Najít firmu v ARES“.');
  if (subjekt && subjekt.zanikla) varovani.push('Subjekt je v ARES zaniklý' + (subjekt.datumZaniku ? ' (' + subjekt.datumZaniku + ')' : '') + ' — údaje převzaty, zkontrolujte zákazníka.');
  if (aresRozdily.length && aresVolano) varovani.push('Organizace v Pipedrive se liší od ARES: ' + pdOrgText(aresRozdily) + '.');

  /* 5c) AUTOR NOVÉ KALKULACE = VLASTNÍK DEALU (#734). Jen při založení —
   * opakované doručení autora nemění. Nejasný výsledek = technický účet
   * (bez rozšíření práv) + varování a log; e-mail se nikam nevrací. */
  let autorVysledek = null;
  if (!stara) {
    autorVysledek = await pdWebhookAutor(deal, {
      /* Revize PV S3: pomocný dotaz s vlastním limitem a bez opakování — výpadek
       * = technický autor, webhook kvůli němu nesmí spadnout. */
      nactiUzivatele: () => pdZavolej('/api/v1/users', { casLimitMs: PD_WEBHOOK_UZIVATELE_MS, pokusu: 1 }),
      ucet: async (email) => (await uloziste('uzivatele')).cti(email),
    });
    if (autorVysledek.stav !== 'vlastnik')
      varovani.push((PD_WEBHOOK_AUTOR_VAROVANI[autorVysledek.stav] || 'Vlastníka dealu nejde určit')
        + ' — autorem kalkulace zůstal technický účet; odemkne ji administrátor nebo vedoucí.');
  }

  /* 6) ZÁPIS KALKULACE — ve výhradním úseku zakázky (vzor SEC-S1). */
  const vysledek = await vyhradne('zakazky/z/' + jmeno, async () => {
    const tesne = await s.cti('z/' + jmeno);
    if (!!tesne !== !!stara || ULO.uloRazitko(tesne) !== ULO.uloRazitko(stara))
      return { odpoved: json({ ok: false, chyba: 'Kalkulaci právě někdo uložil — pošlete webhook znovu.' }, 409) };
    let zak, akce;
    if (!stara) {
      zak = G.novaZakazka();
      pdWebhookHlavicka(zak, zadani.strana).cislo = zadani.cislo;
      /* #733 (K53-N2, J. V. 23. 11. 2026): čerstvá kalkulace z dealu, dosud
       * neotevřená člověkem. Server ceník nevolí (P12) a výchozí zaškrtnutí
       * z matice zobrazení nezná — prohlížeč ji při otevření připraví jako
       * „Novou zakázku“ (pdCerstvaPriprav v src/zakazka.js) a příznak zahodí.
       * Píše ho jen server: od klienta se nebere nikdy (pdVazbaDrz). */
      zak.pdCerstva = true;
      akce = 'zalozeno';
    } else {
      zak = JSON.parse(JSON.stringify(stara));
      akce = 'aktualizovano';
    }
    const zmena = pdWebhookPouzij(zak, zadani, dealId, kdy, { hlavickaZmrazena: zmrazena, bezFirmy: vzFirmaCizi });
    const bezVazby = norm(zak.pdDealId) !== dealId;
    if (bezVazby) zak.pdDealId = dealId;
    /* VAZBA Z WEBHOOKU (K40c): navázání EXISTUJÍCÍ kalkulace čeká na „V pořádku“
     * (upozornění při otevření); kalkulace založená webhookem ne. */
    const doplneno = zmena.zmeneno.slice();
    const vazba = { deal: dealId, kdy: vazbaPlati && vazbaPlati.kdy ? vazbaPlati.kdy : kdy, cislo: zadani.cislo, strana: zadani.strana,
      /* Revize K40c N2: „ceka“ u nové vazby existující kalkulace. RJ N1 (revize
       * 22. 11. 2026): „webhook“ jen kalkulaci, kterou webhook právě ZAKLÁDÁ —
       * existující kalkulace s pdDealId bez vazby (pdDealId zadal obchodník,
       * třeba předem s číslem cizího dealu) dostane taky „ceka“. */
      stav: vazbaPlati ? vazbaPlati.stav : (stara ? 'ceka' : 'webhook'), ares,
      /* #734: kalkulaci založil webhook — vazba dokládá zápis (pdVazbaDokladaZapis)
       * i když autorem je vlastník dealu, ne technický účet. Píše jen server. */
      ...((!stara || (vazbaPlati && vazbaPlati.zalozil)) ? { zalozil: true } : {}),
      /* NAV-A #835: ručně navázaná vazba zůstane ručně navázaná (píše jen server). */
      ...(vazbaPlati && vazbaPlati.zdroj ? { zdroj: vazbaPlati.zdroj } : {}),
      /* Revize K40c N1: po výpadku ARES se otisk IČO NEUKLÁDÁ — další doručení
       * se stejným IČO se zeptá znovu (u 'neplatne' / 'nenalezeno' ne). */
      icoOtisk: aresVolano && ares !== 'vypadek' ? icoOtisk : (vazbaPlati ? vazbaPlati.icoOtisk : ''),
      aresRozdily, doplneno: vazbaPlati ? [...new Set(vazbaPlati.doplneno.concat(doplneno))] : doplneno };
    if (subjekt ? subjekt.zanikla : (vazbaPlati && vazbaPlati.zanikla && !aresVolano)) vazba.zanikla = true;
    if (vazbaPlati && vazbaPlati.nahlaseno) vazba.nahlaseno = vazbaPlati.nahlaseno;
    if (pdIcoShoda(icoSurove, pdWebhookHlavicka(zak, zadani.strana).ico).ok) vazba.icoShoda = true;
    zak.pdVazbaWebhook = pdVazbaNorm(vazba);
    pdDealNazevZapis(zak, dealId, deal.title);   // KLP3 D1: poslední známý název dealu (poznámky při uložení)
    if (stara && !bezVazby && !zmena.zmeneno.length && JSON.stringify(zak.pdZadani) === JSON.stringify(stara.pdZadani)
        && JSON.stringify(zak.pdVazbaWebhook) === JSON.stringify(pdVazbaNorm(stara.pdVazbaWebhook)))
      return { akce: 'bezeZmeny', zmena };   // opakované doručení: nic se nezapisuje, razítko zůstává
    /* PROTOKOL ZAKÁZKY (K40c): kdo pipedrive-webhook, deal, číslo, doplněná
     * pole a výsledek ARES — jen názvy polí, žádné kontakty ani hodnoty. */
    const aresVeta = !aresVolano ? '' : ({ ok: 'firma ověřena v ARES' + (aresRozdily.length ? ' (v Pipedrive se liší: ' + pdOrgText(aresRozdily) + ')' : ''),
      neplatne: 'IČO neprojde kontrolní číslicí — firma z dealu', nenalezeno: 'IČO v ARES není — firma z dealu',
      vypadek: 'ARES neodpověděl — firma z dealu' }[ares] || '');
    pdProtokol(zak, PD_WEBHOOK_AUTOR, (bezVazby ? (stara ? 'Navázáno na deal ' + dealId + ' podle čísla nabídky ' + zadani.cislo
      : 'Založeno z dealu ' + dealId + ' (číslo nabídky ' + zadani.cislo + ')'
        + (autorVysledek ? (autorVysledek.stav === 'vlastnik' ? '; autor: vlastník dealu' + (autorVysledek.autorJmeno ? ' ' + autorVysledek.autorJmeno : '')
          : '; autor: technický účet (' + (PD_WEBHOOK_AUTOR_VAROVANI[autorVysledek.stav] || autorVysledek.stav).toLowerCase() + ')') : ''))
      : 'Aktualizace z dealu ' + dealId)
      + '; doplněno: ' + (pdPoleText(zmena.zmeneno) || 'nic')
      + (zmena.ponechano.length ? '; ponecháno (kalkulace má jinou hodnotu): ' + pdPoleText(zmena.ponechano) : '')
      + (aresVeta ? '; ' + aresVeta : ''));
    if (stara) {
      const spatne = pdWebhookZamkyPoruseny(stara, zak);
      if (spatne.length)   // nemá nastat — pojistka „zamčenou variantu webhook nikdy nemění“
        return { odpoved: json({ ok: false, chyba: 'Zamčená varianta by se změnila — nic se neuložilo.' }, 500) };
    } else {
      /* Kontrola tvaru stejnou funkcí jako uložení z prohlížeče (jméno, id). */
      const prijem = zakazkaPrijmi(JSON.parse(JSON.stringify(zak)), ULO);
      if (!prijem.ok) return { odpoved: json({ ok: false, chyba: prijem.chyba }, prijem.status) };
      if (prijem.jmeno !== jmeno) return { odpoved: json({ ok: false, chyba: 'Číslo nabídky dává jiné jméno kalkulace.' }, 500) };
      /* #734: autorem je vlastník dealu (účet kalkulátoru podle e-mailu), jinak technický účet. */
      if (autorVysledek && autorVysledek.stav === 'vlastnik') {
        zak.autor = autorVysledek.autor;
        if (autorVysledek.autorJmeno) zak.autorJmeno = autorVysledek.autorJmeno; else delete zak.autorJmeno;
      } else {
        zak.autor = PD_WEBHOOK_AUTOR;
        zak.autorJmeno = PD_WEBHOOK_AUTOR_JMENO;
      }
      /* BEZ CENÍKU (P12): ceník doplní prohlížeč z platného při otevření —
       * server ceník nevolí a cena z CRM do kalkulace nejde. */
      zak = G.zakazkaBezCeniku(zak, (v) => ({ cenik: v.data.cenik, proj: { cenik: v.data.proj && v.data.proj.cenik } }));
    }
    zak.upravil = PD_WEBHOOK_AUTOR;
    zak.upravilJmeno = PD_WEBHOOK_AUTOR_JMENO;
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + jmeno, zak);
    return { akce, zmena, zak, razitko };
  });
  if (vysledek.odpoved) return vysledek.odpoved;
  if (vysledek.zak) await rejstrikZapis(s, ULO, vysledek.zak, jmeno, vysledek.razitko);
  await sw.zapis('deal:' + dealId, { soubor: jmeno, kdy });

  /* 7) ODKAZ A ČÍSLO NABÍDKY DO DEALU — jediný zápis do Pipedrive (PATCH
   * jen změněných polí). #850 (O6, KL-I1): číslo kalkulace jde do pole CN
   * hned, ale jen do prázdného pole nebo přes „CN-<id téhož dealu>“ (mez B289,
   * pdWebhookCnZapis); co se nezapsalo, řekne varování jasnou větou. */
  const odkaz = pdWebhookOdkaz(jmeno, req);
  let odkazDoDealu = 'nezapsano', cnDoDealu = 'nezapsano';
  if (!pole.mapa.odkazKalkulace && (Date.now() - (pole.poridano || 0)) > MAPA_OBNOVA_MS)
    pole = await pdPoleMapa(true);
  const hash = pole.mapa.odkazKalkulace;
  const hashCn = pole.mapa.cisloNabidky;
  const zakPo = vysledek.zak || stara;
  const cisloKalk = zakPo ? String(pdWebhookHlavicka(JSON.parse(JSON.stringify(zakPo)), zadani.strana).cislo || '') : '';
  const cnPlan = hashCn ? pdWebhookCnZapis(cnDealu, dealId, cisloKalk) : { zapsat: false, hodnota: '', duvod: '' };
  if (cnPlan.duvod) varovani.push(cnPlan.duvod);
  if (hashCn && !cnPlan.zapsat && !cnPlan.duvod && cnPlan.hodnota) cnDoDealu = 'beze-zmeny';
  const patchCf = {};
  if (!hash) varovani.push('V Pipedrive chybí pole „Odkaz na kalkulaci“ (text) — odkaz se do dealu nezapsal.');
  else if (pdHodnota(cf[hash]).trim() === odkaz) odkazDoDealu = 'beze-zmeny';
  else patchCf[hash] = odkaz;
  if (cnPlan.zapsat) patchCf[hashCn] = cnPlan.hodnota;
  if (Object.keys(patchCf).length) {
    try {
      await pdZavolej('/api/v2/deals/' + Number(dealId), { metoda: 'PATCH', telo: { custom_fields: patchCf } });
      if (patchCf[hash]) odkazDoDealu = 'zapsano';
      if (cnPlan.zapsat) cnDoDealu = 'zapsano';
      try { await (await uloziste(PD_CACHE_ULOZISTE)).smaz('deal:' + dealId); } catch (e) { /* cache detailu jen zestárne */ }
    } catch (e) {
      varovani.push((cnPlan.zapsat ? 'Odkaz ani číslo nabídky se do dealu nezapsaly: ' : 'Odkaz se do dealu nezapsal: ')
        + ((e instanceof PdChyba) ? e.message : 'chyba spojení') + ' Kalkulace je uložená.');
    }
    /* P3 (revize FABLE 2): po zápisu čísla deal znovu přečíst — automatizace
     * v účtu mohla pole hned přepsat (jméno dealu „CN-<id>“). */
    if (cnDoDealu === 'zapsano') {
      let po = null;
      try { po = await pdZavolej('/api/v2/deals/' + Number(dealId)); } catch (e) { po = null; }
      const cnPo = po ? pdHodnota(((po.custom_fields || {})[hashCn])).trim() : null;
      if (cnPo === null) varovani.push('Číslo nabídky ' + cnPlan.hodnota + ' odešlo do dealu, ale deal se nepodařilo znovu přečíst — ověřte pole „Číslo nabídky (CN)“ v Pipedrive.');
      else if (cnPo !== cnPlan.hodnota) {
        cnDoDealu = 'prepsano';
        varovani.push('Číslo nabídky ' + cnPlan.hodnota + ' se do dealu zapsalo, ale pole teď nese ' + (cnPo || '(prázdné)')
          + ' — nejspíš ho přepsala automatizace v účtu Pipedrive. Opravte ji, nebo pole vraťte ručně.');
      }
    }
  }
  /* #857 PN1 (O6): odkaz na kalkulaci se do dealu nezapsal = záznam „odkaz“ u zakázky;
   * zapsaný / beze změny uzavře otevřený. Nikdy nezastaví odpověď webhooku (P1). */
  await pdNeprenesZapisUdalosti({ s, ULO, soubor: jmeno, relace: { email: '', jmeno: PD_WEBHOOK_AUTOR },
    rejstrik: (zak, razitko) => rejstrikZapis(s, ULO, zak, jmeno, razitko) }, (zak) => (odkazDoDealu === 'nezapsano'
    ? { zaloz: { druh: 'odkaz', duvod: hash ? 'spojeni' : 'pipedrive', varianta: '', zamekKdy: '', deal: String(dealId),
      veta: hash ? 'Odkaz na kalkulaci se do dealu nezapsal (Pipedrive neodpověděl nebo zápis odmítl).' : 'V Pipedrive chybí pole „Odkaz na kalkulaci“ — odkaz se nezapsal.' } }
    : ((zak.pdNeprenes && (zak.pdNeprenes.zaznamy || []).some((x) => x && x.druh === 'odkaz' && x.stav === 'otevreny'))
      ? { uzavri: [{ druh: 'odkaz', varianta: '', zamekKdy: '' }] } : null)));
  /* RA (J. V. 23. 11. 2026): jeden řádek do logu funkce — proč se odkaz (ne)zapsal. */
  const autorStav = vysledek.akce === 'zalozeno' && autorVysledek ? autorVysledek.stav : '';
  console.log(pdWebhookLogRadek(dealId, vysledek.akce, odkazDoDealu, varovani, autorStav));
  const z = vysledek.zmena;
  return json({ ok: true, akce: vysledek.akce, dealId, soubor: jmeno, odkaz,
    zmeneno: z.zmeneno, ponechano: z.ponechano, zamceno: z.zamceno, odkazDoDealu, cislo: cisloKalk, cnDoDealu, varovani,
    ...(autorStav ? { autor: autorStav === 'vlastnik' ? 'vlastnik' : 'technicky' } : {}),
    ares, aresDotaz: aresVolano, aresRozdily,
    pozn: 'Cena se z Pipedrive nepřebírá — nabídku vygeneruje obchodník v kalkulaci.' });
}

export const config = { path: '/api/pd/webhook' };
