/* #868 (MD5, revize FABLE 4 M2/M3, J. V. 3. 12. 2026): KALKULACE TEST JEN ADMINISTRÁTOROVI.
 * Na ostrém webu kalkulaci s číslem „TEST-…“ (cdCisloTest, i jen v hlavičce PROJ)
 * čte, zapisuje a obsluhuje přes funkce Pipedrive jen administrátor; testovací web
 * (PROSTREDI=test) ji ukazuje všem. Jedno místo pro /api/zakazky (GET i POST),
 * /api/pd/vazba, /api/pd/odeslani, /api/pd/prodej, /api/pd/organizace, /api/pd/stav,
 * /api/pd/neprenes a zrcadla v /api/pripominky. Pravidlo samo je v src/cislo_deal.js
 * (cdTestViditelne, cdZakazkaTest, cdRejstrikTest), načte ho jádro. */
import { jadro } from './jadro.mjs';
import { json } from './sdilene.mjs';

export const cdTestWeb = () => String(process.env.PROSTREDI || '').trim().toLowerCase() === 'test';

/* Vidí role kalkulace TEST? (načte jádro; chyba jádra = nevidí, fail-closed). */
export async function cdTestVidi(relace) {
  try { await jadro(); } catch (e) { return false; }
  return globalThis.cdTestViditelne(relace && relace.role, cdTestWeb());
}

/* Je zakázka (jméno souboru a/nebo obsah) pro tuto relaci skrytá? */
export async function cdTestSkryto(relace, soubor, zak) {
  if (await cdTestVidi(relace)) return false;
  const G = globalThis;
  return G.cdCisloTest(String(soubor || '')) || (!!zak && typeof zak === 'object' && G.cdZakazkaTest(zak));
}

/* Zrcadlo „Pipedrive – nepřeneseno“ (pn: soubor, cisloZakazky, cislo) patří kalkulaci TEST? */
export function cdTestZrcadlo(p) {
  const G = globalThis;
  const pn = (p && p.pn) || {};
  return [pn.soubor, pn.cisloZakazky, pn.cislo].some((c) => G.cdCisloTest(String(c || '')));
}

export function cdTestOdmitni() {
  return json({ ok: false, kod: 'testJenAdmin', chyba: globalThis.CD_TEST_JEN_ADMIN_TEXT }, 403);
}
