/* ============================================================
 * KONTAKTY DEALU PO PRODEJI JINÉMU ZÁKAZNÍKOVI (KL-I2 #847, J. V. 1. 12. 2026;
 * revize poradce FABLE 2 U4.1–U4.5; mez B226 doplněná o přepis kontaktů)
 *
 * Po prodeji jinému zákazníkovi (víc zákazníků) přepojí pd_org_vitez organizaci
 * dealu na vítěze; kontakty dealu ale zůstávaly osobám původního zákazníka
 * (zápis „jen do prázdného“). Zápis PRODEJE (functions/pd_prodej.mjs, náhled
 * „dnes / nově“ + otisk) v REŽIMU PŘEPISU KONTAKTŮ:
 *   · režim platí jen u víc zákazníků, prodané zakázky, kde server sám zapsal
 *     organizaci vítěze (`pdOrgVitez` stav „zapsano“ pro TENTO deal) a deal má
 *     pořád tuto organizaci (`org_id`); prodej řídícímu („shoda“) = beze změny;
 *   · pole Kontakt smluvní / obchodní / technický (osoba podle e-mailu z KL
 *     vítěze) a Druhý podepisující + Zmocnitel (osoba podle jména) se zapíší
 *     i do vyplněného pole — jen osoba ORGANIZACE VÍTĚZE (organizace dealu);
 *     nenalezená nebo víc shod = pole se VYMAŽE s větou (osoby se nezakládají);
 *     hledání, které nedoběhlo (čas, chyba, limit) = pole beze změny;
 *   · kontaktní osoba dealu (`person_id`) = smluvní kontakt vítěze; když ho
 *     Pipedrive nemá, osoba dealu se NEMAŽE (smazání spustí automatizaci, která
 *     vrátí fázi dealu — K70-B-I1) a náhled varuje (otázka C, k potvrzení J. V.);
 *   · prodej jinému zákazníkovi bez zapsané organizace vítěze (vice, chyba…)
 *     = kontakty beze změny a náhled řekne proč (U4.2).
 * Rozsah polí a mazání osoby dealu jsou konstanty níže (J. V. 1. 12. 2026: D = ano,
 * C = osobu dealu zatím nemazat; mez B287). pd_org_vitez dál osoby nečte ani nemění.
 * ============================================================ */

/* Otázka D (J. V. 1. 12.: ANO): Druhý podepisující a Zmocnitel stejným režimem; firma v podpisu ne. */
export const PD_KONTAKTY_VITEZ_POLE = ['kontaktSmluvni', 'kontaktObchodni', 'kontaktTechnicky', 'podpis2', 'zmocnitel'];
/* Otázka C (J. V. 1. 12.: zatím NEMAZAT, jen varovat; osobu vítěze má časem zakládat #849). */
export const PD_OSOBA_DEALU_MAZAT = false;

export const PD_OSOBA_DEALU_PONECHANA = 'kontaktní osoba dealu patří původnímu zákazníkovi a smluvní kontakt vítěze v Pipedrive není — '
  + 'osoba dealu se nemaže (automatizace by vrátila fázi dealu); doplňte osobu vítěze v Pipedrive ručně';
export const PD_KONTAKTY_ORG_NENI_VITEZ = 'organizace dealu ještě není vítěz (přepojení organizace se nepovedlo nebo neproběhlo) — '
  + 'kontakty se nemění; nejdřív přepojte organizaci dealu na vítěze';

const ID = /^[1-9][0-9]{0,11}$/;
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/* Režim pro ULOŽENOU zakázku a deal z Pipedrive:
 * { aktivni: bool, org: číslo organizace vítěze, duvod: '' | věta pro náhled }. */
export function pdKontaktyVitezRezim(zak, dealData, dealId, G = globalThis) {
  const ne = (duvod = '') => ({ aktivni: false, org: 0, duvod });
  if (!obj(zak) || !obj(zak.vzRidici) || !Array.isArray(zak.dalsiZakaznici) || !zak.dalsiZakaznici.length) return ne();
  const p = typeof G.prodStav === 'function' ? G.prodStav(zak) : null;
  if (!p || !obj(p.prodano)) return ne();
  const deal = String(dealId == null ? '' : dealId);
  if (!ID.test(deal) || !obj(dealData)) return ne();
  const ov = obj(zak.pdOrgVitez) && String(zak.pdOrgVitez.deal) === deal ? zak.pdOrgVitez : null;
  const orgDealu = Number(obj(dealData.org_id) ? dealData.org_id.value : dealData.org_id) || 0;
  if (ov && ov.stav === 'zapsano' && Number.isInteger(ov.org) && ov.org > 0 && ov.org === orgDealu) return { aktivni: true, org: ov.org, duvod: '' };
  /* Prodej řídícímu (organizace už vítěz byla, „shoda“) nebo bez pokusu o přepojení:
   * kontakty jako dřív (jen do prázdného). Pokus o přepojení, který organizaci
   * vítěze nezapsal (vice, chyba, bez-ico, neovereno…), nebo deal mezitím přepojený
   * jinam: kontakty beze změny a náhled řekne proč (U4.2). */
  if (!ov || ov.stav === 'shoda') return ne();
  return ne(PD_KONTAKTY_ORG_NENI_VITEZ);
}

/* Definice polí pro zápis v režimu přepisu: vybraná pole bez „jen do prázdného“
 * a s organizací vítěze (dohledání ověří příslušnost osoby). */
export function pdKontaktyVitezDefinice(definice, org) {
  return (definice || []).map((d) => (d && PD_KONTAKTY_VITEZ_POLE.includes(d.klic) && d.prevod === 'dohledani'
    ? Object.assign({}, d, { jenPrazdne: false, orgVitez: org }) : d));
}

/* Kontaktní osoba dealu (`person_id`) v režimu přepisu: smluvní kontakt vítěze
 * (dohledaný v organizaci vítěze) → do PATCH (`patch` z pdZamyslenyZapis, na
 * místě) a řádek náhledu; nenalezený → osoba dealu se NEmaže (PD_OSOBA_DEALU_MAZAT)
 * a řádek varuje; hledání nedoběhlo → beze změny s důvodem. Mimo režim null. */
export function pdKontaktyVitezOsoba(kontakty, dohledano, dealData, patch) {
  if (!kontakty || !kontakty.aktivni) return null;
  const d = dohledano && dohledano.kontaktSmluvni;
  const dnes = Number(obj(dealData && dealData.person_id) ? dealData.person_id.value : dealData && dealData.person_id) || 0;
  const r = { klic: 'osobaDealu', nazev: 'Kontaktní osoba dealu', typ: 'person', strana: '', zdroj: 'Krycí list › ve věcech smluvních (vítěz)',
    hodnotaKalkulace: '', hodnota: null, hodnotaText: '', stav: 'ponechano', duvod: '', kolize: [], vCrm: dnes ? 'osoba ' + dnes : '' };
  if (d && Number.isInteger(d.id) && d.id > 0) {
    r.stav = 'zapise'; r.hodnota = d.id; r.hodnotaText = String(d.text || ('osoba ' + d.id)); r.duvod = 'organizace dealu je vítěz — kontaktní osoba dealu = smluvní kontakt vítěze';
    if (patch) patch.person_id = d.id;
    return r;
  }
  if (d && d.vymazat === true && PD_OSOBA_DEALU_MAZAT) {
    r.stav = 'zapise'; r.hodnotaText = '(vymaže se)'; r.duvod = String(d.duvod || '');
    if (patch) patch.person_id = null;
    return r;
  }
  r.duvod = d && d.vymazat === true ? PD_OSOBA_DEALU_PONECHANA : (d && d.duvod ? String(d.duvod) + ' — kontaktní osoba dealu beze změny'
    : 'smluvní kontakt vítěze v krycím listu chybí — kontaktní osoba dealu beze změny');
  return r;
}
