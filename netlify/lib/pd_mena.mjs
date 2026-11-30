/* ============================================================
 * ZMĚNA MĚNY DEALU JEN PO POTVRZENÍ (PDE #830, J. V. 30. 11. 2026)
 *
 * Nabídka odeslaná v EN/DE/FR je v eurech a zápis do Pipedrive (odeslání
 * i prodej) posílá hodnotu dealu v eurech (`value` + `currency` v témže
 * PATCH). Má-li deal dnes JINOU měnu a vyplněnou (nenulovou) hodnotu,
 * přepsání by v CRM tiše změnilo měnu obchodu — náhled „dnes / nově“ proto
 * změnu měny ukáže a zápis proběhne, jen když uživatel změnu VĚDOMĚ potvrdí
 * (`potvrzeniMeny` = cílová měna v těle zápisu). Bez potvrzení se nezapíše
 * NIC (ani pole, ani fáze, ani poznámka). Deal bez hodnoty (0 / prázdná)
 * měnu změní bez ptaní — nic se nepřepisuje. Pravidlo je obecné (i EUR → CZK).
 * Čistá logika bez sítě; volají functions/pd_odeslani.mjs a pd_prodej.mjs.
 * ============================================================ */

export const PD_MENA_KOD = 'menaNepotvrzena';

/* { z, na } když `patch` (jen změny proti dealu, pdProdejZmeny) mění měnu
 * dealu s vyplněnou hodnotou; jinak null. */
export function pdMenaZmena(deal, patch) {
  if (!deal || !patch || patch.currency === undefined || patch.currency === null) return null;
  const z = String(deal.currency || '').trim().toUpperCase();
  const na = String(patch.currency || '').trim().toUpperCase();
  const v = deal.value;
  const maHodnotu = v !== null && v !== undefined && v !== '' && isFinite(+v) && +v !== 0;
  if (!z || !na || z === na || !maHodnotu) return null;
  return { z, na };
}

/* Řádek „Hodnota dealu“ v náhledu dostane kolizi se změnou měny (nový objekt,
 * vstup se nemění). */
export function pdMenaRadky(radky, zmena) {
  if (!zmena || !Array.isArray(radky)) return radky;
  return radky.map((r) => (r && r.klic === 'hodnotaDealu'
    ? Object.assign({}, r, { kolize: (r.kolize || []).concat(['změna měny dealu ' + zmena.z + ' → ' + zmena.na
      + ' — zapíše se až po potvrzení změny měny']) })
    : r));
}

/* Potvrdil uživatel změnu měny? Bez změny vždy ano. */
export function pdMenaPotvrzeno(telo, zmena) {
  if (!zmena) return true;
  return !!(telo && typeof telo.potvrzeniMeny === 'string' && telo.potvrzeniMeny.trim().toUpperCase() === zmena.na);
}

export function pdMenaChyba(zmena) {
  return 'Deal v Pipedrive je dnes v ' + zmena.z + ' s vyplněnou hodnotou a nabídka je v ' + zmena.na
    + ' — změnu měny dealu ' + zmena.z + ' → ' + zmena.na + ' je třeba v náhledu potvrdit. Nic se nezapsalo.';
}
