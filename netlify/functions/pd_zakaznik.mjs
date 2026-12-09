/* Další zákazník v Pipedrive — organizace a osoby (#849, rozhodnutí J. V.
 * 1. 12. 2026, mez B288). Logika, kroky a meze v lib/pd_zakaznik.mjs.
 *
 * POST /api/pd/zakaznik { soubor, zakaznik: 'z2', akce: 'nahled' }
 *   → 200 { ok, zakaznik, deal, organizace, osoby: [...], zastaveno, nicKZalozeni, otisk, zapisPovolen, stav }
 * POST … { akce: 'zapis', otisk }
 *   → 200 { ok, stav: 'zapsano', zalozeno: [...], varovani, organizace, razitko }
 *   400 neplatný požadavek, 401/403 přihlášení / právo crm.pipedrive / kdo nesmí,
 *   404 zakázka / zákazník, 409 jeden zákazník, neodesláno, řídící bez prodeje,
 *   organizace dealu není vítěz, bez dealu, vazba neověřená, pravidlo TEST,
 *   ztracený deal, víc organizací s IČO, změna od náhledu (kod 'zmeneno'),
 *   429 strop, 502/504 Pipedrive, 503 napojení / zápis vypnutý.
 * Klientovi se nevěří nic kromě jména souboru, id zákazníka a otisku náhledu:
 * údaje zákazníka bere server z ULOŽENÉ zakázky (tiskový pohled zákazníka),
 * vše ostatní z Pipedrive. Vypínač „Víc zákazníků“ musí být zapnutý. */
import { uloziste, json, vyhradne } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import { pdPristup, pdNastaveno, PdChyba } from '../lib/pipedrive.mjs';
import { pdPoleMapa } from './pd_pole.mjs';
import { funkceCti } from '../lib/funkce.mjs';
import { cdTestSkryto, cdTestOdmitni } from '../lib/cd_viditelnost.mjs';
import { pdZakaznikAkce } from '../lib/pd_zakaznik.mjs';

const SOUBOR_TVAR = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;
const ZAKAZNIK_TVAR = /^z[1-9][0-9]{0,2}$/;
const OTISK_TVAR = /^[0-9a-f]{32}$/;

let PD_JADRO = null;
function jadroPd() {
  if (!PD_JADRO) PD_JADRO = import('../lib/jadro_pd.cjs');
  return PD_JADRO;
}

export default async (req) => {
  const { chyba, relace } = await pdPristup(req);
  if (chyba) return chyba;
  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte POST.' }, 405);
  let telo;
  try {
    const text = await req.text();
    if (text.length > 4096) return json({ ok: false, chyba: 'Požadavek je příliš velký.' }, 413);
    telo = JSON.parse(text || 'null');
  } catch (e) { return json({ ok: false, chyba: 'Neplatný JSON.' }, 400); }
  if (!telo || typeof telo !== 'object' || Array.isArray(telo)) return json({ ok: false, chyba: 'Neplatný požadavek.' }, 400);
  const soubor = typeof telo.soubor === 'string' ? telo.soubor : '';
  const zakaznik = typeof telo.zakaznik === 'string' ? telo.zakaznik : '';
  const akce = ['nahled', 'zapis'].includes(telo.akce) ? telo.akce : '';
  if (!SOUBOR_TVAR.test(soubor) || !ZAKAZNIK_TVAR.test(zakaznik) || !akce)
    return json({ ok: false, chyba: 'Chybí zakázka, zákazník nebo akce.' }, 400);
  const otisk = typeof telo.otisk === 'string' ? telo.otisk : '';
  if (akce === 'zapis' && !OTISK_TVAR.test(otisk))
    return json({ ok: false, chyba: 'Chybí potvrzení náhledu — nejdřív zobrazte, co se v Pipedrive založí.' }, 400);
  if (await cdTestSkryto(relace, soubor, await (await uloziste('zakazky')).cti('z/' + soubor))) return cdTestOdmitni();
  let ULO, JEKLY;
  try { ({ ULO, JEKLY } = await jadro()); await jadroPd(); } catch (e) { PD_JADRO = null; return jadroChyba(e); }
  const sProg = await uloziste('program');
  const { viceZakazniku } = await funkceCti(sProg);
  if (viceZakazniku !== true) return json({ ok: false, chyba: 'Zkušební funkce „Víc zákazníků na zakázce“ je vypnutá.' }, 409);
  const zobr = relace.role === 'Administrátor' ? null : await sProg.cti('zobrazeni');
  try {
    const v = await pdZakaznikAkce({ soubor, zakaznik, akce, otisk, relace, matice: (zobr && zobr.matice) || null,
      s: await uloziste('zakazky'), ULO, JEKLY, vyhradne, G: globalThis, nastaveno: pdNastaveno(), poleMapa: () => pdPoleMapa(), req });
    return json(v.telo, v.status);
  } catch (e) {
    if (e instanceof PdChyba) return json({ ok: false, chyba: e.message }, (e.stav >= 500 || e.stav === 401) ? 502 : e.stav);
    throw e;
  }
};

export const config = { path: '/api/pd/zakaznik' };
