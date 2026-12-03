/* ============================================================================
 * #850 — UPOZORNĚNÍ „NABÍDKA NEMÁ ČÍSLO Z DEALU“ (O1, J. V. 2. 12. 2026)
 *
 * Bez dealu se nabídka tiskne VŽDY se starou ruční řadou („2026 - OPR - CN - …“);
 * tisk se nikdy neblokuje, jen se nad tlačítky a v liště náhledu ukáže věta
 * (cdBezDealuUpozorneni v src/cislo_deal.js). Lišta je `noprint` — na papír
 * nejde. Záznam „Pipedrive – nepřeneseno“ doplní #857 (CD_NEPRENESENO).
 * ============================================================================ */
function cdCisloStrany(strana) {
  if (typeof ZAK === 'undefined' || !ZAK) return '';
  if (strana === 'proj') return typeof projCisloNabidky === 'function' ? projCisloNabidky(ZAK) : String((ZAK.projHlavicka && ZAK.projHlavicka.cislo) || '');
  return String(ZAK.cislo || '');
}
function cdBezDealuText(strana) {
  if (typeof cdBezDealuUpozorneni !== 'function') return '';
  return cdBezDealuUpozorneni(cdCisloStrany(strana));
}
function cdBezDealuLista(strana) {
  const t = cdBezDealuText(strana);
  return t ? `<div class="cd-bez-dealu noprint" data-cd="bez-dealu" style="background:#eff6ff;border:1px solid #93c5fd;color:#1e3a8a;border-radius:6px;padding:7px 11px;margin:8px 0;font-size:12px;line-height:1.5">ℹ️ ${esc(t)}</div>` : '';
}

if (typeof module !== 'undefined') module.exports = { cdCisloStrany, cdBezDealuText, cdBezDealuLista };
