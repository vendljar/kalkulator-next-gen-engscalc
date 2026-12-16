/* ============================================================
 * PATŘÍ DEAL ZAKÁZCE? (B235/B236, audit 20. 11. 2026; J. V. 21. 11. 2026)
 *
 * Deal, do kterého server zapisuje (poznámka šachet / zákazníků, organizace
 * vítěze), určuje pole `pdDealId` zakázky — a to smí zadat autor zakázky.
 * Do BZ server nic neověřoval: obchodník zapsal poznámku do libovolného
 * dealu firmy (B235) a akcí `vitez` přepojil organizaci cizího dealu (B236).
 *
 * Teď se před ZÁPISEM ověří, že deal opravdu patří zakázce, jedním z pravidel,
 * která už aplikace zná (návrh čočky IN):
 *   1. vazba z webhooku (pdVazbaWebhook) právě na tento deal — POTVRZENÁ
 *      („V pořádku“), nebo u zakázky, kterou webhook sám založil (RJ N1:
 *      „ceka“ nestačí; pd_vazba.mjs pdVazbaDokladaZapis);
 *   2. pole „Odkaz na kalkulaci" v dealu míří na tuto zakázku (pdWebhookOdkaz) —
 *      ale ne u nepotvrzené vazby „ceka“ na týž deal (odkaz zapsal webhook sám)
 *      ani u dealu odmítnutého / se zrušenou vazbou (RJ R2);
 *   (3. číslo nabídky v dealu — ZRUŠENO v RJ, rozhodnutí J. V. 22. 11. 2026, #704-7:
 *      novou zakázkou s klíčem = číslem cizího dealu šlo zapsat do cizího dealu;
 *      číslo nabídky si autor zakázky volí sám, vazbu tedy nedokládá.)
 * Jinak se nezapisuje nic (stav „neověřeno"). Čte se jen deal (GET).
 * ============================================================ */
import { pdHodnota } from './pd_mapa.mjs';
import { pdVazbaDokladaZapis, pdVazbaZiva, pdVazbaNorm, pdOdmitnuto } from './pd_vazba.mjs';

export const PD_DEAL_NEPATRI = 'Deal v Pipedrive nepatří této zakázce (zakázka nemá vazbu z Pipedrive na tento deal '
  + 'a pole „Odkaz na kalkulaci" v dealu nemíří na tuto zakázku) — do dealu se nic nezapsalo. '
  + 'Zkontrolujte číslo obchodního případu v Controllingu, nebo v dealu vyplňte odkaz na kalkulaci.';

export const PD_DEAL_CEKA = 'Vazba zakázky na deal v Pipedrive čeká na potvrzení „V pořádku“ (navázal ji webhook) — '
  + 'do dealu se nic nezapsalo. Vazbu potvrďte v liště zakázky, nebo ji označte jako chybnou.';

export const PD_DEAL_ZRUSENO = 'Vazba zakázky na tento deal v Pipedrive byla zrušena (deal je u kalkulace odmítnutý) — '
  + 'odkaz v dealu ji nedokládá, do dealu se nic nezapsalo.';

/* KLP3 D1 (dorevize FABLE 3, koordinace 3. 12. 2026): PRAVIDLO TEST platí i pro
 * zápisy do dealu — volající deal před zápisem stejně čte (žádný dotaz navíc)
 * a před PATCH / POST ověří dvojici deal × kalkulace (cdParTestText, jádro).
 * Křížení (např. deal TEST po navázání přejmenovaný na ostrý název, nebo dvojice
 * navázaná na testovacím webu před KLP2) = nic se nezapíše. → '' | věta bez čísel. */
export function pdParTestZapis(zak, deal, G = globalThis) {
  if (typeof G.cdParTestText !== 'function') return '';
  const testWeb = String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test';
  return G.cdParTestText(String((deal && deal.title) || ''), zak, testWeb) || '';
}

/* KLP3 D1: POSLEDNÍ ZNÁMÝ NÁZEV DEALU `zak.pdDealNazev = { deal, nazev, kdy }` —
 * píše JEN server, když deal stejně čte (navázání webhookem a v pd_vazba,
 * uložení se změnou dealu, ověření odkazem u poznámky); při uložení z prohlížeče
 * ho drží z uložené verze (pdDealNazevDrz). Poznámky při uložení deal nečtou —
 * pravidlo TEST ověří podle tohoto názvu (pdParTestPoznamka). */
export const PD_DEAL_NAZEV_NEZNAMY = 'Název dealu aplikace nezná (deal se navázal dřív) — pravidlo TEST nejde ověřit. '
  + 'Deal znovu navažte (Navázat deal v Pipedrive).';
export function pdDealNazevNorm(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const deal = String(x.deal || '');
  if (!/^[1-9][0-9]{0,11}$/.test(deal)) return null;
  return { deal, nazev: String(x.nazev == null ? '' : x.nazev).slice(0, 300), kdy: /^\d{4}-\d\d-\d\dT/.test(String(x.kdy || '')) ? String(x.kdy) : '' };
}
export function pdDealNazevZapis(zak, dealId, nazev) {
  if (!zak || typeof zak !== 'object' || !/^[1-9][0-9]{0,11}$/.test(String(dealId || ''))) return;
  zak.pdDealNazev = { deal: String(dealId), nazev: String(nazev == null ? '' : nazev).slice(0, 300), kdy: new Date().toISOString() };
}
export function pdDealNazevDrz(stara, zak, volby = {}) {
  if (!zak || typeof zak !== 'object') return;
  const zdroj = volby.obnova === true && volby.zeSouboru !== true ? zak : stara;
  const v = pdDealNazevNorm(zdroj && zdroj.pdDealNazev);
  if (v) zak.pdDealNazev = v; else delete zak.pdDealNazev;
}
/* #907 (J. V. 16. 12. 2026, audit v16.12.2): název dealu je JEN pro server (pravidlo TEST
 * u poznámek) — prohlížeči se nevrací. Autor nové zakázky smí zadat číslo libovolného
 * dealu a uložení ten deal kvůli pravidlu TEST přečte; kdyby GET zakázky vracel
 * `pdDealNazev`, obchodník by tak četl názvy cizích dealů (i bez práva crm.pipedrive).
 * Prohlížeč pole nepotřebuje: uložení ho drží z uložené verze (pdDealNazevDrz). */
export function pdDealNazevSkryj(zak) {
  if (zak && typeof zak === 'object') delete zak.pdDealNazev;
  return zak;
}
/* Poznámka při uložení: známý název dealu → pravidlo TEST; neznámý → ostrá kalkulace
 * na ostrém webu jako dřív, kalkulace TEST-… a testovací web nic nezapíšou. → '' | věta. */
export function pdParTestPoznamka(zak, dealId, G = globalThis) {
  if (typeof G.cdParTestText !== 'function') return '';
  const testWeb = String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test';
  const z = pdDealNazevNorm(zak && zak.pdDealNazev);
  if (z && z.deal === String(dealId)) return G.cdParTestText(z.nazev, zak, testWeb) || '';
  const cisla = [zak && zak.cislo, zak && zak.projHlavicka && zak.projHlavicka.cislo];
  const testCislo = typeof G.cdCisloTest === 'function' && cisla.some((c) => typeof c === 'string' && G.cdCisloTest(c));
  return testWeb || testCislo ? PD_DEAL_NAZEV_NEZNAMY : '';
}

/* Vrací { ok: true, zdroj: 'vazba'|'odkaz' } nebo { ok: false, duvod }.
 * `zavolej(cesta)` = čtení Pipedrive (s časovou mezí volajícího),
 * `poleMapa()` = mapa polí (pd_pole.mjs), `odkaz` = odkaz na tuto kalkulaci
 * (pdWebhookOdkaz(soubor, req)) nebo ''. Chyba čtení (PdChyba) se propouští. */
export async function pdDealPatriZakazce(zak, dealId, { zavolej, poleMapa, odkaz = '' } = {}, G = globalThis) {
  const id = String(dealId || '');
  if (!/^[1-9][0-9]{0,11}$/.test(id) || !zak || typeof zak !== 'object') return { ok: false, duvod: PD_DEAL_NEPATRI };
  const norm = (x) => (typeof G.ctrlPdDealIdNorm === 'function' ? G.ctrlPdDealIdNorm(x) : String(x || '')) || '';
  const vazba = pdVazbaDokladaZapis(zak, norm);   // RJ N1: „ceka“ nestačí
  if (vazba && String(vazba.deal) === id) return { ok: true, zdroj: 'vazba' };
  /* RJ N1: nepotvrzená vazba z webhooku na TENTO deal zastaví zápis i s odkazem
   * v dealu — odkaz tam zapsal sám webhook při navázání, vazbu tedy nedokládá. */
  const ziva = pdVazbaZiva(zak, norm);
  if (ziva && String(ziva.deal) === id && ziva.stav === 'ceka') return { ok: false, duvod: PD_DEAL_CEKA };
  /* RJ R2 (revize Fable 22. 11. 2026): deal, jehož vazbu u zakázky někdo zrušil
   * (pdDealyOdmitnute / vazba „zruseno“), odkaz v dealu nedoloží — mazání odkazu
   * při zrušení může selhat (chyba, časová mez, strop) a odkaz od webhooku by pak
   * po novém připojení dealu pustil zápis. */
  const vz = pdVazbaNorm(zak.pdVazbaWebhook);
  if (pdOdmitnuto(zak, id) || (vz && vz.deal === id && vz.stav === 'zruseno')) return { ok: false, duvod: PD_DEAL_ZRUSENO };
  if (typeof zavolej !== 'function' || typeof poleMapa !== 'function') return { ok: false, duvod: PD_DEAL_NEPATRI };
  const pole = await poleMapa();
  const mapa = (pole && pole.mapa) || {};
  const d = await zavolej('/api/v2/deals/' + Number(id));
  if (!d || typeof d !== 'object') return { ok: false, duvod: PD_DEAL_NEPATRI };
  const cf = (d.custom_fields && typeof d.custom_fields === 'object') ? d.custom_fields : {};
  /* PV N3 (#752): přečtený deal se vrací — volající ho nečte podruhé. */
  if (odkaz && mapa.odkazKalkulace && pdHodnota(cf[mapa.odkazKalkulace]).trim() === odkaz) return { ok: true, zdroj: 'odkaz', deal: d };
  return { ok: false, duvod: PD_DEAL_NEPATRI };
}
