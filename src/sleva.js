/* ============================================================
 * SLEVY (ZAK-10) – výpočet dopadu slevy + stav schválení.
 * Sleva se zadává na úrovni varianty (nabídky) jako % z ceny bez DPH.
 * Vrstvy: pojistka ztráty (tvrdá) → mez marže (pod ní rozhoduje jen vedení,
 * SM8 #864) → strop dle role (bez schválení) → schvalování nad strop. Konfigurace (stropy, minMarže)
 * je v NAST.slevy (session); tady je čistý výpočet, testovatelný bez UI.
 * ============================================================ */

function slevaDefault() {
  return { procenta: 0, schema: '', role: 'Obchodník', poznamka: '',
           stav: '', schvalil: '', schvalilKdy: '' };
}

/* MEZ MARŽE JAKO HRANICE SCHVALOVÁNÍ (SM8 #864, J. V. 3. 12. 2026).
 * „Minimální marže po slevě" (NAST.slevy.minMarze) do 3. 12. 2026 byla tvrdá
 * mez pro všechny: sleva pod ní skončila „zamítnuto" a schválit ji nešlo.
 * Nově je to hranice, pod kterou o slevě rozhoduje jen vedení (role níže).
 * Tvrdá pojistka zůstává jen pro ztrátu — cena po slevě pod náklady. */
const SLEVA_ROLE_POD_MEZI = ['Vedoucí', 'Administrátor'];
/* Marže po slevě pod touto hranicí = ztráta (cena po slevě pod náklady).
 * Mění se jedním řádkem. */
const SLEVA_MEZ_ZTRATY = 0;
/* Ztrátovou slevu smí zadat i schválit jen tyto role (J. V. 3. 12. 2026,
 * upřesnění přes koordinaci); ostatním je „zamítnuto". */
const SLEVA_ROLE_ZTRATA = ['Administrátor'];

function slevaRolePodMezi(role) { return SLEVA_ROLE_POD_MEZI.indexOf(role) >= 0; }
function slevaRoleZtrata(role) { return SLEVA_ROLE_ZTRATA.indexOf(role) >= 0; }

/* Nejvyšší sleva (podíl 0..1), při které marže po slevě vyjde přesně `marze`:
 *   p = 1 − náklad / (cena před slevou × (1 − marze)).
 * Marže = (cena po slevě − náklad) / cena po slevě — stejný základ jako
 * slevaVyhodnot. Bez ceny (≤ 0) nebo s marží ≥ 100 % se nedá dát nic. */
function slevaMaxProMarzi(zaklad, naklad, marze) {
  const c = +zaklad, n = +naklad, m = +marze || 0;
  if (!(c > 0) || !isFinite(n) || !(m < 1)) return 0;
  const p = 1 - n / (c * (1 - m));
  return Math.min(1, Math.max(0, p));
}

/* Vyhodnotí slevu. Vrací dopad + navržený stav.
 *  zaklad  = cena bez DPH (s přirážkou)      naklad = náklad bez přirážky
 *  sleva   = {procenta (v %), role}          nast   = {minMarze, stropy{role:podíl}}
 * stav: '' (bez slevy)
 *     | 'zamítnuto'          … ztráta (marže pod SLEVA_MEZ_ZTRATY) — pro všechny
 *                              kromě SLEVA_ROLE_ZTRATA (administrátor: jako pod mezí)
 *     | 'čeká na schválení'  … nad strop role, nebo pod mezí marže a zadavatel
 *                              není vedení (pak `podMarzi` = rozhodne jen vedení)
 *     | 'schváleno automaticky' … do stropu role a nad mezí marže; pod mezí
 *                              jen když slevu zadalo vedení ve svém stropu. */
function slevaVyhodnot(zaklad, naklad, sleva, nast) {
  nast = nast || {};
  sleva = sleva || {};
  const p = Math.max(0, +sleva.procenta || 0) / 100;
  const slevaKc = zaklad * p;
  const cenaPoSleve = zaklad - slevaKc;
  const marzePoSleve = cenaPoSleve > 0 ? (cenaPoSleve - naklad) / cenaPoSleve : -1;
  const strop = (nast.stropy && nast.stropy[sleva.role] != null) ? nast.stropy[sleva.role] : 0;
  const minMarze = nast.minMarze || 0;
  const podMarzi = p > 0 && marzePoSleve < minMarze - 1e-9;
  /* Ztráta = cena po slevě pod náklady (marže pod SLEVA_MEZ_ZTRATY). Bez ceny
   * i bez nákladu (prázdná kalkulace, 0 / 0) to ztráta není — sleva nic nestojí. */
  const ztrata = p > 0 && (cenaPoSleve > 0 ? marzePoSleve < SLEVA_MEZ_ZTRATY - 1e-9 : naklad > 0);
  const nadStrop = p > strop + 1e-9;
  const smiPodMez = slevaRolePodMezi(sleva.role);
  const smiZtratu = slevaRoleZtrata(sleva.role);
  const pMez = slevaMaxProMarzi(zaklad, naklad, minMarze);
  const pZtrata = slevaMaxProMarzi(zaklad, naklad, SLEVA_MEZ_ZTRATY);
  let stav = '';
  if (p > 0) {
    if (ztrata && !smiZtratu) stav = 'zamítnuto';
    else if (nadStrop || (podMarzi && !smiPodMez)) stav = 'čeká na schválení';
    else stav = 'schváleno automaticky';
  }
  return { procenta: p, slevaKc, cenaPoSleve, marzePoSleve, strop, minMarze, podMarzi, nadStrop,
           ztrata, smiPodMez, smiZtratu, pMez, pZtrata, stav };
}

/* Kolik smí `role` zadat bez schválení (revize SM8 R4): menší ze stropu
 * role a slevy, při které marže klesne na mez (u vedení na hranici ztráty,
 * u administrátora jen strop). `duvod` říká, co limit určuje:
 * 'strop' | 'mez' | 'ztrata'. */
function slevaMaxBezSchvaleni(zaklad, naklad, role, nast) {
  nast = nast || {};
  const strop = (nast.stropy && nast.stropy[role] != null) ? +nast.stropy[role] || 0 : 0;
  let max = strop, duvod = 'strop';
  if (!slevaRolePodMezi(role)) {
    const m = slevaMaxProMarzi(zaklad, naklad, nast.minMarze || 0);
    if (m < max - 1e-9) { max = m; duvod = 'mez'; }
  }
  if (!slevaRoleZtrata(role)) {
    const z = slevaMaxProMarzi(zaklad, naklad, SLEVA_MEZ_ZTRATY);
    if (z < max - 1e-9) { max = z; duvod = 'ztrata'; }
  }
  return { max: Math.max(0, max), duvod };
}

/* Je sleva k propsání do nabídky (tj. schválená)? */
function slevaPlati(sleva) {
  return !!sleva && +sleva.procenta > 0 && (sleva.stav === 'schváleno automaticky' || sleva.stav === 'schváleno');
}
/* Podíl slevy (0..1) k použití v nabídce – jen je-li schválená. */
function slevaPodil(sleva) { return slevaPlati(sleva) ? Math.max(0, +sleva.procenta || 0) / 100 : 0; }


/* ---------- role (zjednodušení 2. 8. 2026) ----------------------------
 * „Zatím bych role zjednodušil na obchodník, vedoucí a administrátor."
 * Tři role jsou příprava na online přihlašování (#24): obchodník zadává,
 * vedoucí schvaluje slevy nad strop, administrátor vidí náklady a spravuje
 * ceník. Starší data (uložené zakázky, _nastaveni.json, _program.json)
 * nesou čtyři původní role — migrace je převádí na nové a při sloučení
 * dvou starých rolí do jedné bere VYŠŠÍ strop: potichu snížit oprávnění,
 * které někdo už měl, by znamenalo, že se rozpracovaná sleva po otevření
 * zakázky začne tvářit jako neschválená. */
const ROLE_VYCHOZI = ['Obchodník', 'Vedoucí', 'Administrátor'];
const ROLE_MIGRACE = {
  'Vedoucí obchodu': 'Vedoucí',
  'Obchodní ředitel': 'Vedoucí',
  'Jednatel': 'Administrátor',
};
function roleMigruj(nazev) {
  return ROLE_MIGRACE[nazev] || nazev;
}
function roleMigrujSeznam(pole) {
  const out = [];
  (Array.isArray(pole) ? pole : []).forEach(r => {
    const n = roleMigruj(r);
    if (!out.includes(n)) out.push(n);
  });
  return out;
}
function stropyMigruj(stropy) {
  const out = {};
  Object.keys(stropy || {}).forEach(k => {
    const n = roleMigruj(k);
    const v = +stropy[k] || 0;
    out[n] = Math.max(out[n] || 0, v);
  });
  return out;
}

if (typeof module !== 'undefined')
  module.exports = { slevaDefault, slevaVyhodnot, slevaMaxProMarzi, slevaMaxBezSchvaleni, slevaRolePodMezi,
                   SLEVA_ROLE_POD_MEZI, SLEVA_MEZ_ZTRATY, SLEVA_ROLE_ZTRATA, slevaRoleZtrata, slevaPlati, slevaPodil,
                   ROLE_VYCHOZI, ROLE_MIGRACE, roleMigruj, roleMigrujSeznam, stropyMigruj };
