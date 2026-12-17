/* /api/pd/neprenes — SEZNAM A ZRUŠENÍ záznamů „Pipedrive – nepřeneseno“ (#857 PN1,
 * návrh podklady/navrhy/NAVRH_PN_NEPRENESENO_2026-12-02.md § 4–6, mez PN1/PN2 v BEZPECNOST_MEZE.md; „B???“ opraveno #911 bod 5).
 *
 * GET  /api/pd/neprenes
 *   → 200 { ok, ted, polozky: [ { soubor, cisloZakazky, autor, zaznamy: [ { id?, druh, druhText, duvod,
 *            duvodText, varianta, cislo, deal, kdo, kdy, pocet, posledni, pole, odvozeny? } ] } ],
 *           smazane: [ { soubor, id, pripominka } ], zrcadla: { otevrenych, strop } }
 *   Jen ČTENÍ (P2): odvozené spouštěče (nerozhodnuto, ověření fáze nedoběhlo) se
 *   spočítají, nic se nezapíše. Obchodník vidí jen zakázky, jejichž je autorem,
 *   vedoucí a administrátor všechny (P6, role z relace na serveru).
 * POST { akce: 'zrusit', soubor, id | odvozeny: { druh, varianta, zamekKdy }, duvod }
 *   → 200 { ok, id, razitko } · 400 tvar / důvod 10–300 znaků · 403 role ·
 *   404 zakázka / záznam · 409 záznam už uzavřený (dohráno / zrušeno mezitím).
 *   Smí administrátor a vedoucí; do Pipedrive se nesahá, právo crm.pipedrive netřeba.
 *   Zrušený záznam se znovu neotevře; odvozený se zruší tak, že se založí a hned
 *   uzavře (stopa, aby se po lhůtě neobjevil znovu).
 *
 * „Dohrát do Pipedrive“ je PN2 (náhled dnešní branou místa, uzavírá server po
 * úspěšném kroku — P5). */
import { uloziste, vyzadujRoli, json, vyhradne, klicZAdresyPlatny, hloubkaChyba } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import { pdRejstrikZapis, pdProtokol } from '../lib/pd_vazba.mjs';
import { pdNeprenesKontext, pdNeprenesZrcadla, PN_HODINY, PN_INDEX, PN_LIMIT_OTEVRENE, PN_ZRCADEL_OTEVRENYCH } from '../lib/pd_neprenes.mjs';
import NP from '../lib/pd_neprenes_modul.cjs';
import P from '../lib/pripominky_modul.cjs';
import { cdTestVidi, cdTestSkryto, cdTestZrcadlo, cdTestOdmitni } from '../lib/cd_viditelnost.mjs';   // #868 (M3)

export const PN_ROLE_SPRAVCE = ['Administrátor', 'Vedoucí', 'Vedoucí obchodu'];
export const PN_ZRUSENI_MIN = 10;
export const PN_ZRUSENI_MAX = 300;
const PN_SEZNAM_MAX = 300;   // zakázek v jednom výpisu (pojistka času funkce)

const cisty = (x, max) => String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const jeSpravce = (relace) => PN_ROLE_SPRAVCE.includes(relace && relace.role);

function polozkaZaznamu(z, odvozeny) {
  return { ...(z.id ? { id: z.id } : {}), druh: z.druh, druhText: NP.pdNeprenesDruhText(z.druh), duvod: z.duvod,
    duvodText: NP.pdNeprenesDuvodText(z.duvod), varianta: z.varianta || '', zamekKdy: z.zamekKdy || '', cislo: z.cislo || '',
    deal: z.deal || '', kdo: z.kdo || { email: '', jmeno: '' }, kdy: z.kdy || '', pocet: z.pocet || 1,
    posledni: z.posledni || { kdy: '', veta: z.veta || '' }, pole: z.pole || [], ...(odvozeny ? { odvozeny: true } : {}) };
}

const PD_NEPRENES_TELO_MAX = 8192;   // #911 bod 3 (#928 SA6)

export default async (req) => {
  let ULO;
  try { ({ ULO } = await jadro()); } catch (e) { return jadroChyba(e); }
  const { chyba, relace } = await vyzadujRoli(req);
  if (chyba) return chyba;
  const s = await uloziste('zakazky');
  const email = String(relace.email || '').toLowerCase();

  if (req.method === 'GET') {
    /* P2: kontext jen ke čtení — čas nasazení PN se tu nezapisuje. */
    const pn = await pdNeprenesKontext({ zapsat: false });
    const ted = PN_HODINY.ted();
    const rej = (await s.cti('_rejstrik')) || { zakazky: [] };
    const vsechny = ULO.uloRejstrikNormalizuj(rej);
    const soubory = new Set(vsechny.map((z) => z.soubor));
    const kandidati = vsechny.filter((z) => z.pn && (z.pn.otevrene > 0 || NP.pdNeprenesKandidatPoLhute(z.pn.kandidat, ted)))
      .filter((z) => jeSpravce(relace) || String(z.autor || '').toLowerCase() === email).slice(0, PN_SEZNAM_MAX);
    const polozky = [];
    for (const r of kandidati) {
      const zak = await s.cti('z/' + r.soubor);
      if (!zak || typeof zak !== 'object') continue;
      if (!jeSpravce(relace) && String(zak.autor || '').toLowerCase() !== email) continue;
      if (await cdTestSkryto(relace, r.soubor, zak)) continue;   // #868 (M3): kalkulace TEST jen administrátorovi
      const c = NP.pdNeprenesNorm(zak[NP.PN_POLE]);
      const zaznamy = (c ? c.zaznamy.filter((z) => z.stav === 'otevreny') : []).map((z) => polozkaZaznamu(z, false));
      for (const u of NP.pdNeprenesKandidati(zak, ted, pn).kandidati) zaznamy.push(polozkaZaznamu(Object.assign({ kdy: '', pocet: 1 }, u), true));
      if (zaznamy.length) polozky.push({ soubor: r.soubor, cisloZakazky: String(zak.cislo || r.cislo || ''), autor: String(zak.autor || ''),
        autorJmeno: String(zak.autorJmeno || ''), zaznamy });
    }
    /* Smazaná zakázka: zrcadlo zůstane, seznam ho označí (dohrát nejde). */
    const smazane = [];
    const testVidi = await cdTestVidi(relace);
    const sp = await uloziste('pripominky');
    for (const k of (await sp.seznam(PN_INDEX)).slice(0, 2000)) {
      const soub = k.slice(PN_INDEX.length);
      if (!soub || soub.includes('/') || soubory.has(soub)) continue;
      const idx = await sp.cti(k);
      const zaz = idx && idx.zaznamy && typeof idx.zaznamy === 'object' ? idx.zaznamy : {};
      for (const pnId of Object.keys(zaz).filter((x) => NP.PN_ID_TVAR.test(x))) {
        const pid = zaz[pnId] && zaz[pnId].id;
        const p = P.pripominkaIdPlatne(pid) ? await sp.cti('p/' + pid) : null;
        if (!p || !P.pripominkaJePipedrive(p) || p.stav !== 'nova' || !P.pripominkaPnVidi(p, relace)) continue;
        if (!testVidi && (globalThis.cdCisloTest(soub) || cdTestZrcadlo(p))) continue;   // #868 (M3)
        smazane.push({ soubor: soub, id: pnId, pripominka: p.id, cisloZakazky: (p.pn && p.pn.cisloZakazky) || '' });
      }
    }
    const otevrenych = (((await (await uloziste('pripominky_limit')).cti(PN_LIMIT_OTEVRENE)) || {}).n) || 0;
    return json({ ok: true, ted: new Date(ted).toISOString(), aktivni: !!pn.aktivni, polozky, smazane,
      zrcadla: { otevrenych, strop: PN_ZRCADEL_OTEVRENYCH } });
  }

  if (req.method !== 'POST') return json({ ok: false, chyba: 'Použijte GET nebo POST.' }, 405);
  let t;
  /* #911 bod 3 (#928 SA6): vlastní strop těla (akce, soubor, id, důvod). */
  if (Number(req.headers.get('content-length') || 0) > PD_NEPRENES_TELO_MAX) return json({ ok: false, chyba: 'Požadavek je příliš velký.' }, 413);
  try {
    const text = await req.text();
    if (Buffer.byteLength(text) > PD_NEPRENES_TELO_MAX) return json({ ok: false, chyba: 'Požadavek je příliš velký.' }, 413);
    t = JSON.parse(text);
  } catch (e) { return json({ ok: false, chyba: 'Vstup není platný JSON.' }, 400); }
  { const stop = hloubkaChyba(t); if (stop) return stop; }
  if (!t || typeof t !== 'object' || Array.isArray(t) || t.akce !== 'zrusit') return json({ ok: false, chyba: 'Neznámá akce.' }, 400);
  if (!jeSpravce(relace)) return json({ ok: false, chyba: 'Záznam „Pipedrive – nepřeneseno“ zruší jen vedoucí nebo administrátor.' }, 403);
  const soubor = typeof t.soubor === 'string' ? t.soubor : '';
  if (!soubor || !klicZAdresyPlatny(soubor)) return json({ ok: false, chyba: 'Neplatné jméno zakázky.' }, 400);
  const duvod = cisty(t.duvod, PN_ZRUSENI_MAX + 1);
  if (duvod.length < PN_ZRUSENI_MIN || duvod.length > PN_ZRUSENI_MAX)
    return json({ ok: false, chyba: 'Napište důvod zrušení (' + PN_ZRUSENI_MIN + '–' + PN_ZRUSENI_MAX + ' znaků).' }, 400);
  const id = typeof t.id === 'string' && NP.PN_ID_TVAR.test(t.id) ? t.id : '';
  const od = t.odvozeny && typeof t.odvozeny === 'object' && !Array.isArray(t.odvozeny) ? t.odvozeny : null;
  if (!id && !od) return json({ ok: false, chyba: 'Chybí číslo záznamu.' }, 400);
  const pn = await pdNeprenesKontext();
  const kdo = String(relace.jmeno || relace.email || '');
  const r = await vyhradne('zakazky/z/' + soubor, async () => {
    const zak = await s.cti('z/' + soubor);   // čerstvá kopie uvnitř úseku (P6)
    if (!zak || typeof zak !== 'object') return { status: 404, chyba: 'Zakázka nenalezena.' };
    if (await cdTestSkryto(relace, soubor, zak)) return { odpoved: cdTestOdmitni() };   // #868 (M3)
    const ted = PN_HODINY.ted();
    let cil = id;
    if (!cil) {
      const k = NP.pdNeprenesKandidati(zak, ted, pn).kandidati.find((u) => u.druh === od.druh && u.varianta === String(od.varianta || '')
        && u.zamekKdy === String(od.zamekKdy || ''));
      if (!k) return { status: 404, chyba: 'Odvozený záznam už neplatí (zápis mezitím proběhl nebo se zakázka změnila).' };
      const z = NP.pdNeprenesZaloz(zak, k, ted);
      if (!z.zaznam) return { status: 409, chyba: 'Záznam nejde založit (zakázka má plný seznam otevřených záznamů).' };
      cil = z.zaznam.id;
    }
    const c = NP.pdNeprenesNorm(zak[NP.PN_POLE]);
    const z = c && c.zaznamy.find((x) => x.id === cil);
    if (!z) return { status: 404, chyba: 'Záznam ' + cil + ' u zakázky není.' };
    if (z.stav !== 'otevreny') return { status: 409, chyba: 'Záznam ' + cil + ' je už ' + (z.stav === 'dohran' ? 'dohraný' : 'zrušený') + '.' };
    NP.pdNeprenesUzavri(zak, { id: cil }, 'zrusen', { kdo: { email: relace.email, jmeno: relace.jmeno }, pozn: duvod }, ted);
    NP.pdNeprenesSrovnej(zak, ted, pn);
    pdProtokol(zak, kdo, 'Pipedrive – nepřeneseno ' + cil + ' zrušen: ' + duvod);
    const razitko = ULO.uloRazitkoNove();
    zak.uloRazitko = razitko;
    await s.zapis('z/' + soubor, zak);
    return { zak, razitko, id: cil };
  });
  if (r.odpoved) return r.odpoved;
  if (!r.zak) return json({ ok: false, chyba: r.chyba }, r.status);
  await pdRejstrikZapis(s, ULO, vyhradne, r.zak, soubor, r.razitko, String(relace.email || ''));
  await pdNeprenesZrcadla(soubor, r.zak);
  return json({ ok: true, id: r.id, razitko: r.razitko });
};

export const config = { path: '/api/pd/neprenes' };
