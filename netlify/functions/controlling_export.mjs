/* Controlling — hromadný export předkalkulace za období (#447, dávka C3,
 * 21. 10. 2026; rozhodnutí J. V. 21. 10. 2026, bod 2).
 *
 * GET /api/controlling/export?od=RRRR-MM-DD&do=RRRR-MM-DD&oblast=obe|ock|proj&rada=obe|cr|zahr&podle=zamceni|prodej
 *     &pd=won|open|lost|deleted|bez|vse   (#504: poslední známý stav Pipedrive, výchozí won)
 *   (podle=prodej — C6: datum prodeje z objednaných příplatků místo data zamčení)
 *   #508: místo od/do &vse=1 = celá databáze (bez omezení obdobím; mez délky období zrušena)
 *   → { ok, exporty: [ export jedné zakázky (ctrlExportVarianty) ], data, verzeMapovani,
 *       preskoceno: [ { soubor, cislo, duvod } ], kdy, kdo, filtr }
 *   #504: odpověď nese i { export: id, dalsi: soubor | null, kandidatu, zpracovano };
 *   je-li `dalsi`, prohlížeč pošle další dávku s &export=<id>&po=<dalsi>
 *   (ctrlHromadnyStahni) a dávky složí do jednoho souboru.
 * GET /api/controlling/export?protokol=1
 *   → { ok, zaznamy: [ { kdy, kdo, role, od, do, oblast, rada, zakazek, radku } ] }
 *   (vedoucí jen záznamy vedoucích, administrátor vše — SA7, J. V. 21. 12. 2026)
 *
 * ADMINISTRÁTOR A VEDOUCÍ (J7; vedoucí od #923, J. V. 16. 12. 2026) — export
 * nese nákupní ceny a marže celé firmy za období; hranici drží tahle funkce,
 * ne skrytí tlačítka. Obchodník 403. Kalkulace TEST jen podle #868 (#925). Heslo správce se
 * nežádá (bod 4 rozhodnutí: nastavení controllingu dál bez hesla; export
 * nic nemění).
 *
 * Vybírá se podle DATA ZAMČENÍ řídící varianty (odeslání nabídky) v českém
 * čase, jen zamčené řídící varianty; částky ze zmrazeného výsledku tisku
 * (vypocetZ / vypocetProjZ přes ctrlExportVarianty). Mapování = platná
 * uložená verze. Soubor (XLSX / CSV) skládá prohlížeč týmž kódem jako
 * export jedné varianty (ctrlExportListy) — xlsx.js na server nepatří
 * (lib/jadro_moduly.cjs: moduly skládající dokumenty jsou jen v klientu).
 *
 * Každý export se zapíše do protokolu (úložiště `program`, klíč
 * `controlling_exporty`): kdo a kdy z relace a hodin serveru, rozsah
 * z ověřeného filtru; export po dávkách má jeden záznam (stav probiha →
 * hotovo). Strop počtu zakázek není (#504) — meze CTRL_HROMADNY (src/controlling.js) — při
 * překročení 413 s výzvou zúžit období, nikdy potichu oříznutý soubor. */
import { uloziste, vyzadujRoli, json, vyhradne, JSON_HLAVICKY, cizihoPuvodu } from '../lib/sdilene.mjs';
import { jadro, jadroChyba } from '../lib/jadro.mjs';
import { pdStavPripoj } from '../lib/pd_stav.mjs';
import { cdTestVidi } from '../lib/cd_viditelnost.mjs';   // #925 (#928 SA6): kalkulace TEST jen tomu, kdo je smí vidět (#868)
import { randomUUID } from 'node:crypto';

export default async (req) => {
  let J;
  try { J = await jadro(); } catch (e) { return jadroChyba(e); }
  if (req.method !== 'GET') return json({ ok: false, chyba: 'Použijte GET.' }, 405);
  const { chyba, relace } = await vyzadujRoli(req, 'Vedoucí', 'Administrátor');
  if (chyba) return chyba;
  /* PŮVOD I U GET (SEC-M5, #542, security test SEC-M 28. 10. 2026). Export
   * zapisuje protokol (a čerpá limity) — GET s vedlejším účinkem. Cizí stránka
   * odpověď nepřečte (bez CORS) a cookie SameSite=Lax pustí jen navigace
   * nejvyšší úrovně, ale zápis do protokolu by vznikl. Stejně jako `pd/*`
   * (pdPristup): cizí Origin → 403, bez Origin (navigace, curl, testy) projde. */
  if (cizihoPuvodu(req))
    return json({ ok: false, chyba: 'Požadavek z cizí stránky se odmítá.' }, 403);
  const G = globalThis;
  const M = G.CTRL_HROMADNY;
  const sProg = await uloziste('program');
  const url = new URL(req.url);

  if (url.searchParams.get('protokol')) {
    const p = await sProg.cti('controlling_exporty');
    /* SA7 (J. V. kartou 21. 12. 2026, „Ne, jen své“): vedoucí vidí jen exporty vedoucích
     * (záznam nese roli autora); administrátor vše. Záznam bez role vznikl před #923,
     * kdy exportoval jen administrátor — vedoucímu se neukáže. */
    const vse = (p && Array.isArray(p.zaznamy)) ? p.zaznamy : [];
    const viditelne = relace.role === 'Administrátor' ? vse : vse.filter((z) => z && z.role === 'Vedoucí');
    return json({ ok: true, zaznamy: viditelne.slice(0, 50) });
  }

  const f = G.ctrlHromadnyFiltr({ od: url.searchParams.get('od'), do: url.searchParams.get('do'),
    oblast: url.searchParams.get('oblast'), rada: url.searchParams.get('rada'), podle: url.searchParams.get('podle'),
    pd: url.searchParams.get('pd'), vse: url.searchParams.get('vse') });
  if (!f.ok) return json({ ok: false, chyba: f.chyba }, 400);
  const filtr = f.filtr;

  /* Navazující dávka (#504): `export` = id záznamu protokolu z první dávky,
   * `po` = jméno posledního zpracovaného souboru. */
  const exportId = url.searchParams.get('export') || '';
  const po = url.searchParams.get('po') || '';
  if ((exportId && !G.CTRL_EXPORT_ID.test(exportId)) || po.length > 300 || (po && !exportId))
    return json({ ok: false, chyba: 'Navazující dávka exportu má neplatný tvar — spusťte export znovu.' }, 400);

  const db = await sProg.cti('controlling');
  const platny = db && db.platny ? db.platny : null;
  const data = platny ? platny.data : null;
  const verzeMapovani = platny ? platny.verze : null;

  const navaz = exportId ? G.ctrlProtokolNavaz(await sProg.cti('controlling_exporty'), exportId, filtr, relace.email) : null;
  if (exportId && !navaz)
    return json({ ok: false, chyba: 'Navazující dávka nepatří k žádnému rozběhnutému exportu — spusťte export znovu.' }, 409);
  if (navaz && (navaz.verzeMapovani == null ? null : navaz.verzeMapovani) !== verzeMapovani)
    return json({ ok: false, chyba: 'Mapování controllingu se během exportu změnilo — spusťte export znovu.' }, 409);

  const s = await uloziste('zakazky');
  /* Bez stropu počtu (#504, J. V. 22. 10.): počet čtení na jeden dotaz drží dávka. */
  /* Samooprava (K7-S1): zakázky, které v rejstříku chybí (ztracený zápis
   * při souběžném uložení), se doplní ze seznamu úložiště a čtou se vždy. */
  /* #925 (#928 SA6, revize FABLE 4 N1): kalkulace TEST podle jména / čísla pryč už
   * z kandidátů — jinak by kurzor `dalsi` a počet `kandidatu` prozradily jejich čísla. */
  const testVidi = await cdTestVidi(relace);
  const jeTestJmeno = (k) => G.cdCisloTest(String((k && k.soubor) || '')) || G.cdCisloTest(String((k && k.cislo) || ''));
  const kandidati = G.ctrlHromadnyKandidati(await s.cti('_rejstrik'), filtr, await s.seznam('z/'))
    .filter((k) => testVidi || !jeTestJmeno(k));
  const zbyva = G.ctrlHromadnyZa(kandidati, po);

  /* Čas exportu je jeden pro všechny dávky (z první dávky v protokolu). */
  const kdy = navaz ? navaz.kdy : new Date().toISOString();
  const opts = { jekly: J.JEKLY, data, verzeMapovani, kdo: relace.email, kdy };

  /* Jedna zakázka → { exp } | { preskoc } | { pd } (vyřazená filtrem stavu) | {} (mimo výběr). */
  let bajty = 0;
  /* #925 (#928 SA6, audit #924 SA5 17. 12. 2026): kalkulace TEST (#868) vidí na ostrém
   * webu jen administrátor — od #923 export smí i vedoucí. Skrytá kalkulace TEST je
   * „mimo výběr“ (ne mezi přeskočenými); jméno a číslo vyřadí už výběr kandidátů
   * (výše), obsah (číslo TEST jen v hlavičce PROJ) se kontroluje po čtení. */
  const zpracuj = async (k) => {
    let zak = null;
    try {
      const raw = await s.cti('z/' + k.soubor);
      zak = raw ? G.importZakazka(raw) : null;
    } catch (e) { zak = null; }
    if (!zak) return { preskoc: { soubor: k.soubor, cislo: k.cislo, duvod: 'zakázku se nepodařilo přečíst' } };
    if (!testVidi && G.cdZakazkaTest(zak)) return {};
    /* Sloupec „Stav Pipedrive" (P1): poslední známý stav dealu z úložiště pd_stav. */
    await pdStavPripoj(zak);
    /* Nečekaný tvar uložené zakázky shodí jen ji, ne celý export (K6-S6). */
    let v;
    try { v = G.ctrlHromadnyZakazka(zak, filtr, opts); }
    catch (e) { v = { ok: false, duvod: 'zakázku se nepodařilo zpracovat' }; }
    if (v.ok) { bajty += G.ctrlBajty(JSON.stringify(v.exp)); return { exp: v.exp }; }
    if (v.mimo) return v.pdVyrazeno ? { pd: v.pdVyrazeno } : {};
    return { preskoc: { soubor: k.soubor, cislo: k.cislo, duvod: v.duvod } };
  };
  /* Souběžné čtení (#504): M.soubeh pracovníků bere kandidáty v pořadí;
   * nový se nebere po vyčerpání časového rozpočtu, velikosti nebo počtu
   * dávky. Rozebrané doběhnou, takže zpracovaný je vždy souvislý začátek
   * seznamu a kurzor `dalsi` nic nepřeskočí. Aspoň jeden se vezme vždy. */
  const zacatek = Date.now();
  const vysledky = [];
  let vzato = 0;
  const dost = () => vzato >= zbyva.length || vzato >= M.davkaMax || bajty > M.davkaBajty
    || (vzato > 0 && Date.now() - zacatek > M.casMs);
  const pracovnik = async () => { while (!dost()) { const i = vzato++; vysledky[i] = await zpracuj(zbyva[i]); } };
  await Promise.all(Array.from({ length: Math.max(1, M.soubeh) }, pracovnik));
  const exporty = [];
  const preskoceno = [];
  const vyrazenoPd = { jiny: 0, bez: 0 };
  vysledky.forEach(r => { if (r.exp) exporty.push(r.exp); else if (r.preskoc) preskoceno.push(r.preskoc);
    else if (r.pd) vyrazenoPd[r.pd === 'bez' ? 'bez' : 'jiny']++; });
  const hotovo = vzato >= zbyva.length;

  const id = navaz ? navaz.id : randomUUID().replace(/-/g, '');
  const odpoved = { ok: true, exporty, data, verzeMapovani, preskoceno, vyrazenoPd, kdy, kdo: relace.email, filtr,
    export: id, dalsi: hotovo ? null : zbyva[vzato - 1].soubor,
    kandidatu: kandidati.length, zpracovano: kandidati.length - zbyva.length + vzato,
    mimoRejstrik: kandidati.filter(k => k.mimoRejstrik).length };
  const telo = JSON.stringify(odpoved);
  if (G.ctrlBajty(telo) > M.odpoved)
    return json({ ok: false, chyba: 'Export za zvolené období je příliš velký (' + Math.round(G.ctrlBajty(telo) / 1048576)
      + ' MB) — rozdělte ho na kratší období.' }, 413);

  /* Protokol (#504): první dávka založí záznam, další do něj přičítají. */
  const davka = { zakazek: exporty.length, radku: exporty.reduce((a, e) => a + e.radky.length, 0), preskoceno: preskoceno.length,
    vyrazenoPd: vyrazenoPd.jiny, vyrazenoBez: vyrazenoPd.bez };
  const stav = hotovo ? 'hotovo' : 'probiha';
  /* Čtení–změna–zápis protokolu ve výhradním úseku (K7-S3, audit 23. 10. 2026):
   * dva souběžné exporty dřív zapsaly jen jeden záznam — export nákupních cen
   * bez stopy, navazující dávka ztraceného 409. Mez mezi instancemi: B158. */
  await vyhradne('program/controlling_exporty', async () => {
    const prot = await sProg.cti('controlling_exporty');
    await sProg.zapis('controlling_exporty', navaz ? G.ctrlProtokolDavka(prot, id, davka, stav)
      : G.ctrlProtokolPridej(prot, { id, kdy, kdo: relace.email, role: relace.role,
        od: filtr.od, do: filtr.do, ...(filtr.vse ? { vse: true } : {}), oblast: filtr.oblast, rada: filtr.rada, podle: filtr.podle, pd: filtr.pd,
        zakazek: davka.zakazek, radku: davka.radku, preskoceno: davka.preskoceno,
        vyrazenoPd: davka.vyrazenoPd, vyrazenoBez: davka.vyrazenoBez, davek: 1, stav, verzeMapovani }));
  });
  return new Response(telo, { status: 200, headers: JSON_HLAVICKY });   // + nosniff, CSP, Referrer (SEC-Z2, #521)
};
export const config = { path: '/api/controlling/export' };
